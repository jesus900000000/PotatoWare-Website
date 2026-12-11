/**
 * Public runtime configuration for the static site.
 * Exposes only non-secret values (the Turnstile SITE key is public by design;
 * the secret never leaves the server). Cached briefly at the edge.
 */
export function onRequest({ env }) {
  return new Response(JSON.stringify({
    turnstileSiteKey: env.TURNSTILE_SITE_KEY || "",
  }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=300",
    },
  });
}