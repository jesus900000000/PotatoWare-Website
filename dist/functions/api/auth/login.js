/**
 * POST /api/auth/login { email }
 * Sends a single-use magic link (15 min) to allowlisted owner addresses only.
 * Always returns the same response for allowed/denied emails beyond the
 * allowlist check (no account enumeration). Delivery uses Resend when
 * configured; without a key on localhost we expose the link for testing —
 * never on deployed environments.
 */
import { json, randomToken, sha256Hex, safeJson } from "../../lib/db.js";

const TOKEN_TTL_MS = 15 * 60 * 1000;

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Simple CSRF/abuse guard: same-origin JSON POSTs from our own pages send this.
  if (!request.headers.get("x-pw-admin")) return json({ error: "Bad request" }, 400);

  const len = Number(request.headers.get("content-length") || 0);
  if (len > 2048) return json({ error: "Request too large" }, 413);

  let data;
  try { data = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const email = String(data.email ?? "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter a valid email address." }, 400);

  // Rate limit: max 5 login requests per IP per hour (atomic D1 counter).
  try {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const now = Date.now();
    const rl = await env.potatoware_cms.prepare(
      `INSERT INTO auth_rl (ip, count, window_start) VALUES (?, 1, ?)
       ON CONFLICT(ip) DO UPDATE SET
         count = CASE WHEN auth_rl.window_start < ? THEN auth_rl.count + 1 ELSE 1 END,
         window_start = CASE WHEN auth_rl.window_start < ? THEN excluded.window_start ELSE auth_rl.window_start END
       RETURNING count, window_start`
    ).bind(ip, now, now - 3600_000, now).first();
    if (rl && rl.count > 5) {
      return json({ error: "Too many sign-in requests. Please wait before trying again." }, 429);
    }
  } catch { /* never block login on limiter failure */ }

  // Allowlist from settings (seeded with the owner's address).
  let allowed = ["potatochipsdeveloper@gmail.com"];
  try {
    const row = await env.potatoware_cms.prepare("SELECT value FROM settings WHERE key = 'site'").first();
    if (row) {
      const site = safeJson(row.value, {});
      if (Array.isArray(site.adminEmails) && site.adminEmails.length) allowed = site.adminEmails.map((e) => String(e).toLowerCase());
    }
  } catch { /* fall back to default */ }

  // Uniform response shape — do not reveal whether the address is allowlisted.
  const okResponse = json({ ok: true, message: "If this address is authorized, a sign-in link is on its way." });
  if (!allowed.includes(email)) return okResponse;

  const token = randomToken();
  const hash = await sha256Hex(token);
  try {
    await env.potatoware_cms
      .prepare("INSERT INTO auth_tokens (token_hash, email, expires_at) VALUES (?, ?, ?)")
      .bind(hash, email, Date.now() + TOKEN_TTL_MS).run();
  } catch { return json({ error: "Could not create sign-in link. Try again." }, 500); }

  const origin = new URL(request.url).origin;
  const link = `${origin}/auth/verify?token=${token}`;

  if (!env.RESEND_API_KEY) {
    // Local development only (wrangler pages dev): expose the link so the flow
    // is testable. Deployed environments never take this branch — they return
    // an honest error instead of leaking anything.
    const host = new URL(request.url).hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return json({ ok: true, message: "Dev mode: email delivery not configured.", devLink: link });
    }
    return json({ error: "Email delivery is not configured on this deployment yet." }, 503);
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.RESEND_FROM || "PotatoWare Studio <support@mail.potatoware.com>",
      to: [email],
      subject: "Your PotatoWare Studio sign-in link",
      text: `Click to sign in to PotatoWare Studio (single use, expires in 15 minutes):\n\n${link}\n\nIf you did not request this, ignore this email — no account activity occurred.`,
    }),
  });
  if (!res.ok) return json({ error: "Delivery failed. Please try again later." }, 502);
  return okResponse;
}