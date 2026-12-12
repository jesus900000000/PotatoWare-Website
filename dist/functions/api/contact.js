/**
 * PotatoWare contact form — Cloudflare Pages Function.
 *
 * POST /api/contact  { name, email, subject, product, message, website?, turnstileToken? }
 *
 * Protections (defense in depth):
 *  - Honeypot field ("website") — bots that fill it get a fake success.
 *  - Strict input validation + length limits; header-injection sanitization.
 *  - Per-IP rate limit: 5 submissions / rolling 24h (KV binding CONTACT_RL if
 *    present, in-memory fallback otherwise — the fallback resets on restart).
 *  - Global send cap: 40 emails/day across all submitters (same store).
 *  - Duplicate-submission guard: identical content from same email within 10 min.
 *  - Cloudflare Turnstile verification when TURNSTILE_SECRET is configured.
 *  - Body size limit enforced before parsing.
 *
 * Delivery: Resend API (free tier) when RESEND_API_KEY is set; otherwise the
 * endpoint returns 503 "email delivery not configured" — it never silently
 * drops messages or pretends success.
 *
 * Required Pages project bindings/secrets (set in Cloudflare dashboard):
 *   CONTACT_RL          KV namespace (durable rate limiting)
 *   RESEND_API_KEY      secret — Resend API key
 *   TURNSTILE_SECRET_KEY secret — bot protection (TURNSTILE_SECRET also accepted)
 *
 * Rate-limit note: KV is eventually consistent, so a burst of truly simultaneous
 * submissions from one IP could slightly exceed the limit before counters sync.
 * Pages Functions do not support Durable Objects; for a 5-per-24h contact form
 * this race window is acceptable and documented rather than worked around.
 */

const PER_IP_LIMIT = 5;          // submissions per IP per rolling 24h
const GLOBAL_DAILY_CAP = 40;     // total emails/day
const DUP_WINDOW_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 8 * 1024; // request body limit

// In-memory fallback store (per isolate; resets on restart — KV preferred).
const memStore = new Map();

async function kvGet(env, key) {
  if (env.CONTACT_RL?.get) return await env.CONTACT_RL.get(key);
  const e = memStore.get(key);
  if (!e) return null;
  if (Date.now() > e.expires) { memStore.delete(key); return null; }
  return e.value;
}

async function kvPut(env, key, value, ttlSeconds) {
  if (env.CONTACT_RL?.put) { await env.CONTACT_RL.put(key, value, { expirationTtl: ttlSeconds }); return; }
  memStore.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function clean(value, maxLen) {
  // Strip control characters (prevents email header injection via subject etc.)
  return String(value ?? "").replace(/[\r\n\u0000-\u001f]+/g, " ").trim().slice(0, maxLen);
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Body size guard
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY_BYTES) return json({ error: "Message too large" }, 413);

  let data;
  try { data = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }

  const name = clean(data.name, 80);
  const email = clean(data.email, 120).toLowerCase();
  const subject = clean(data.subject, 120);
  const product = clean(data.product, 40) || "general";
  const message = String(data.message ?? "").replace(/\r/g, "").trim().slice(0, 2000);
  const honeypot = String(data.website ?? "");

  // Honeypot: bots fill hidden fields — pretend success, send nothing.
  if (honeypot) return json({ ok: true });

  if (!name || !subject || message.length < 5) return json({ error: "Please fill in all required fields." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Please enter a valid email address." }, 400);

  // Turnstile (only enforced when a secret is configured)
  const turnstileSecret = env.TURNSTILE_SECRET_KEY || env.TURNSTILE_SECRET;
  if (turnstileSecret) {
    const token = String(data.turnstileToken ?? "");
    if (!token) return json({ error: "Bot verification required. Please complete the challenge." }, 400);
    const ip = request.headers.get("cf-connecting-ip") || "";
    const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: turnstileSecret, response: token, remoteip: ip }),
    }).then((r) => r.json()).catch(() => ({ success: false }));
    if (!v.success) return json({ error: "Bot verification failed. Please try again." }, 403);
  }

  // Per-IP rolling rate limit (5 / 24h) — ATOMIC via D1.
  // A single SQLite UPSERT ... RETURNING statement is concurrency-safe: the
  // database serializes writes, so truly simultaneous submissions from one IP
  // can no longer slip past the counter (the old KV approach was eventually
  // consistent and allowed small bursts through). IP is not a perfect identity;
  // the limit stays generous enough for shared/NAT households.
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const WINDOW_MS = 24 * 3600 * 1000;
  let rlRow;
  try {
    rlRow = await env.potatoware_cms.prepare(
      `INSERT INTO contact_rl (ip, count, window_start) VALUES (?, 1, ?)
       ON CONFLICT(ip) DO UPDATE SET
         count = CASE WHEN ? - window_start >= ? THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN ? - window_start >= ? THEN excluded.window_start ELSE window_start END
       RETURNING count`
    ).bind(ip, now, now, WINDOW_MS, now, WINDOW_MS).first();
  } catch {
    return json({ error: "Submission service temporarily unavailable. Please use GitHub Issues." }, 503);
  }
  if ((rlRow?.count ?? 1) > PER_IP_LIMIT) {
    return json({ error: "Too many messages from your network. Please try again tomorrow, or email us directly." }, 429);
  }

  // Duplicate guard: same email + same message within 10 minutes (atomic insert).
  const cryptoKey = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email + "|" + message));
  const hash = [...new Uint8Array(cryptoKey)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    await env.potatoware_cms.batch([
      env.potatoware_cms.prepare("DELETE FROM contact_dup WHERE created_at < ?").bind(now - DUP_WINDOW_MS),
      env.potatoware_cms.prepare("INSERT INTO contact_dup (hash, created_at) VALUES (?, ?)").bind(hash, now),
    ]);
  } catch {
    return json({ error: "This message was already received — no need to send it twice." }, 429);
  }

  // Global daily cap (atomic UPSERT + check).
  const day = new Date().toISOString().slice(0, 10);
  let gRow;
  try {
    gRow = await env.potatoware_cms.prepare(
      `INSERT INTO contact_global (day, count) VALUES (?, 1)
       ON CONFLICT(day) DO UPDATE SET count = count + 1 RETURNING count`
    ).bind(day).first();
  } catch {
    return json({ error: "Submission service temporarily unavailable. Please use GitHub Issues." }, 503);
  }
  if ((gRow?.count ?? 1) > GLOBAL_DAILY_CAP) {
    return json({ error: "We're temporarily unable to accept messages. Please email us directly." }, 429);
  }

  // Delivery — Resend (free tier). Never fake success.
  if (!env.RESEND_API_KEY) {
    return json({ error: "Email delivery is not configured on this server yet. Please use GitHub Issues or try again later." }, 503);
  }
  const from = env.RESEND_FROM || "PotatoWare Support <support@mail.potatoware.com>";
  const to = env.CONTACT_TO || "potatochipsdeveloper@gmail.com";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: email,
      subject: `[PotatoWare] ${subject} (${product})`,
      text: `From: ${name} <${email}>\nProduct: ${product}\n\n${message}\n`,
    }),
  });
  if (!res.ok) {
    return json({ error: "Delivery failed. Please try again later or use GitHub Issues." }, 502);
  }

  // Note: counters were already incremented atomically before delivery so a
  // failed send still consumes quota — this prevents retry-storm abuse while
  // keeping enforcement strict under concurrency.
  return json({ ok: true });
}

export async function onRequestGet() {
  return json({ error: "Method not allowed" }, 405);
}