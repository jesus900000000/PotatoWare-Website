/**
 * GET /auth/verify?token=...
 * Validates a single-use magic-link token, creates a 7-day session cookie
 * (HttpOnly, Secure, SameSite=Lax) and redirects into the admin dashboard.
 */
import { json, randomToken, sha256Hex } from "../lib/db.js";

const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const token = url.searchParams.get("token") || "";
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "Invalid link." }, 400);

  const hash = await sha256Hex(token);
  const row = await env.potatoware_cms
    .prepare("SELECT email, expires_at, used FROM auth_tokens WHERE token_hash = ?")
    .bind(hash).first();

  if (!row || row.used || row.expires_at < Date.now()) {
    return new Response(errorPage("This sign-in link is invalid or has expired.", "Request a new one from the sign-in page."), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  // Consume the token (single use) and create a session.
  const session = randomToken();
  const sessionHash = await sha256Hex(session);
  await env.potatoware_cms.batch([
    env.potatoware_cms.prepare("UPDATE auth_tokens SET used = 1 WHERE token_hash = ?").bind(hash),
    env.potatoware_cms.prepare("INSERT INTO sessions (token_hash, email, expires_at) VALUES (?, ?, ?)")
      .bind(sessionHash, row.email, Date.now() + SESSION_TTL_MS),
    // Opportunistic cleanup of expired rows.
    env.potatoware_cms.prepare("DELETE FROM auth_tokens WHERE expires_at < ?").bind(Date.now()),
    env.potatoware_cms.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(Date.now()),
  ]);

  return new Response(null, {
    status: 302,
    headers: {
      location: "/admin/",
      "set-cookie": `pw_session=${session}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`,
    },
  });
}

function errorPage(title, sub) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;background:#000;color:#f5f5f7;font-family:-apple-system,"Segoe UI",sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center}
h1{font-size:1.2rem}p{color:#a1a1a6}a{color:#f5f5f7}</style></head>
<body><div><h1>${title}</h1><p>${sub}</p><p><a href="/admin/">Back to sign-in →</a></p></div></body></html>`;
}