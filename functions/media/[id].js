/**
 * GET /media/<id> — serves an uploaded image from KV.
 * Media IDs are immutable (replacement = new ID), so responses can be cached
 * aggressively at the edge. Content type comes from server-side validation at
 * upload time; nosniff prevents MIME confusion attacks.
 */
export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405 });
  }
  const id = String(params.id || "");
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response("Not found", { status: 404 });

  const obj = await env.MEDIA_KV.getWithMetadata(`media:${id}`, { type: "stream" });
  if (!obj || !obj.value) return new Response("Not found", { status: 404 });

  const contentType = obj.metadata?.contentType || "application/octet-stream";
  return new Response(obj.value, {
    headers: {
      "content-type": contentType,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-disposition": `inline; filename="${id}"`,
    },
  });
}