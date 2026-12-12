/** POST /api/auth/logout — revoke the current session and clear the cookie. */
import { json, sha256Hex, parseCookies } from "../../lib/db.js";

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const cookies = parseCookies(request.headers.get("cookie"));
  const token = cookies.pw_session;
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    try {
      await env.potatoware_cms.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    } catch { /* best effort */ }
  }
  return json({ ok: true }, 200, { "set-cookie": "pw_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" });
}