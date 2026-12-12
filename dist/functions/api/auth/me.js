/** GET /api/auth/me — session status for the admin UI. */
import { json, sessionEmail } from "../../lib/db.js";

export async function onRequest(context) {
  const email = await sessionEmail(context.env, context.request);
  if (!email) return json({ authenticated: false }, 401);
  return json({ authenticated: true, email });
}