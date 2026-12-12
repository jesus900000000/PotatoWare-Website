/**
 * Shared D1 helpers + a short-lived isolate cache for public content.
 * The cache keeps rendered pages fast without a purge API: published changes
 * propagate within CACHE_TTL seconds (documented behaviour).
 */

export const CACHE_TTL_MS = 60_000;

let contentCache = null; // { at, homepage, products, pages }
let authCache = new Map(); // tokenHash -> { email, exp } (30s grace)

export function invalidate() { contentCache = null; }

export async function getContent(env) {
  if (contentCache && Date.now() - contentCache.at < CACHE_TTL_MS) return contentCache;
  const db = env.potatoware_cms;
  const [sections, products, pages, settings, categories] = await Promise.all([
    db.prepare("SELECT type, data, visible FROM homepage_sections WHERE visible = 1 ORDER BY sort_order").all(),
    db.prepare("SELECT slug, name, status, data, old_slugs FROM products").all(),
    db.prepare("SELECT slug, title, status, data FROM pages").all(),
    db.prepare("SELECT key, value FROM settings").all(),
    db.prepare("SELECT slug, name FROM categories ORDER BY sort_order").all().catch(() => ({ results: [] })),
  ]);
  const productMap = {};
  for (const p of products.results) {
    let data; try { data = JSON.parse(p.data); } catch { data = {}; }
    productMap[p.slug] = { slug: p.slug, name: p.name, status: p.status, data, oldSlugs: safeJson(p.old_slugs, []) };
  }
  const pageMap = {};
  for (const pg of pages.results) {
    let data; try { data = JSON.parse(pg.data); } catch { data = {}; }
    pageMap[pg.slug] = { slug: pg.slug, title: pg.title, status: pg.status, data };
  }
  const settingsMap = {};
  for (const s of settings.results) settingsMap[s.key] = safeJson(s.value, null);

  contentCache = {
    at: Date.now(),
    homepage: sections.results.map((s) => ({ type: s.type, data: safeJson(s.data, {}) })),
    products: productMap,
    pages: pageMap,
    settings: settingsMap,
    categories: (categories.results || []).map((c) => ({ slug: c.slug, name: c.name })),
  };
  return contentCache;
}

export function safeJson(text, fallback) {
  try { const v = JSON.parse(text); return v ?? fallback; } catch { return fallback; }
}

/* ------------------------------------------------------------------ auth */

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/** Returns the session email or null. Cached per token hash for 30s. */
export async function sessionEmail(env, request) {
  const cookies = parseCookies(request.headers.get("cookie"));
  const token = cookies.pw_session;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = await sha256Hex(token);
  const cached = authCache.get(hash);
  if (cached && cached.exp > Date.now()) return cached.email;
  const row = await env.potatoware_cms
    .prepare("SELECT email, expires_at FROM sessions WHERE token_hash = ?")
    .bind(hash).first();
  if (!row || row.expires_at < Date.now()) { authCache.delete(hash); return null; }
  authCache.set(hash, { email: row.email, exp: Math.min(row.expires_at, Date.now() + 30_000) });
  return row.email;
}

export async function audit(env, actor, action, target = "", detail = "") {
  try {
    await env.potatoware_cms
      .prepare("INSERT INTO audit_log (ts, actor, action, target, detail) VALUES (?, ?, ?, ?, ?)")
      .bind(Date.now(), actor, action, String(target).slice(0, 200), String(detail).slice(0, 500)).run();
  } catch { /* never block a mutation on logging */ }
}

export function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...extraHeaders },
  });
}