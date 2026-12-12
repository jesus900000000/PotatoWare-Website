/**
 * GET /admin/ — serves the PotatoWare Studio SPA shell.
 * Authentication is enforced by functions/_middleware.js before this runs;
 * every API call re-checks the session server-side (defense in depth).
 * The HTML itself is generated at build time from site/admin.html.
 */
import { ADMIN_HTML } from "./shell.js";

export function onRequest() {
  return new Response(ADMIN_HTML, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}