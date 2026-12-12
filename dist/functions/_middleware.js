/**
 * Global Pages middleware:
 *  1. Auth gate — /admin/* and /api/admin/* require a valid owner session.
 *  2. CMS rendering — homepage, product pages and custom pages are rendered
 *     server-side from D1 content (full HTML for SEO; no client shell).
 *     Anything without CMS content falls through to the static build.
 *  3. Draft preview — ?pw_preview=1 renders unpublished content for
 *     authenticated sessions only (noindex, never cached).
 */
import { getContent, sessionEmail, json } from "./lib/db.js";
import { renderHomepage, renderProduct, renderCatalog, renderCmsPage, layout, esc } from "./lib/render.js";

const LOGIN_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>PotatoWare Studio — Sign in</title>
<style>
body{margin:0;background:#000;color:#f5f5f7;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
.box{width:min(380px,100%);text-align:center;margin:0 auto}
.logo-wrap{display:flex;justify-content:center;margin-bottom:6px}
.logo-wrap img{width:min(168px,52vw);height:auto;display:block}
h1{font-size:1.3rem;margin:14px 0 6px}
p{color:#a1a1a6;font-size:.92rem;margin:0 0 22px;line-height:1.5}
form{display:flex;flex-direction:column;gap:12px;width:100%}
input{width:100%;box-sizing:border-box;padding:13px 15px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:#101012;color:#f5f5f7;font-size:1rem}
button{width:100%;box-sizing:border-box;padding:13px;border-radius:999px;border:none;background:#f5f5f7;color:#000;font-weight:600;font-size:1rem;cursor:pointer}
.msg{margin-top:2px;font-size:.88rem;min-height:1.3em;color:#a1a1a6}
</style></head><body>
<div class="box">
<div class="logo-wrap"><img src="/assets/img/brand/potato-logo-288.png" alt="PotatoWare logo"></div>
<h1>PotatoWare Studio</h1>
<p>We'll email you a single-use sign-in link.<br>Only the allowlisted owner address can sign in.</p>
<form id="f"><input type="email" id="e" placeholder="you@example.com" required autocomplete="email">
<button type="submit">Send magic link</button></form>
<div class="msg" id="m"></div>
</div>
<script>
document.getElementById('f').addEventListener('submit',async(e)=>{
  e.preventDefault();
  const m=document.getElementById('m');
  m.textContent='Sending…';
  try{
    const r=await fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json','x-pw-admin':'1'},body:JSON.stringify({email:document.getElementById('e').value})});
    const b=await r.json();
    m.textContent=b.ok?'Check your inbox for the sign-in link.':(b.error||'Something went wrong.');
  }catch{m.textContent='Network error — try again.';}
});
</script></body></html>`;

// Known-but-unpublished CMS content must be a real 404 — never fall through
// to the static build (which would soft-404 as the homepage with status 200).
function notFound() {
  return new Response("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex, nofollow\"><title>Not found — PotatoWare</title></head><body style=\"font-family:sans-serif;background:#000;color:#f5f5f7;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0\"><div style=\"text-align:center\"><h1 style=\"font-weight:700\">404</h1><p style=\"color:#a1a1a6\">This page does not exist or is not published.</p><a href=/ style=\"color:#f5f5f7\">← Back to PotatoWare</a></div></body></html>", {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });
}

function htmlResponse(html, { preview = false } = {}) {
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": preview ? "no-store" : "public, max-age=60, stale-while-revalidate=300",
      ...(preview ? { "x-robots-tag": "noindex, nofollow" } : {}),
    },
  });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  /* --- Legacy URL compatibility: /downloads/ folds into the unified catalog -- */
  if (path === "/downloads" || path === "/downloads/") {
    return new Response(null, { status: 301, headers: { location: "/products/" } });
  }

  /* --- 0. Static files never need CMS logic --------------------------------- */
  if (/\.(css|js|mjs|map|png|jpe?g|webp|gif|svg|ico|txt|xml|json|woff2?|ttf|mp4|webm)$/i.test(path)) {
    return next();
  }

  /* --- 1. Admin auth gate -------------------------------------------------- */
  if (path.startsWith("/api/admin") || path === "/admin" || path.startsWith("/admin/")) {
    if (path === "/admin") return new Response(null, { status: 301, headers: { location: "/admin/" } });
    const email = await sessionEmail(env, request);
    if (!email) {
      if (path.startsWith("/api/")) return json({ error: "Unauthorized" }, 401);
      return new Response(LOGIN_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
    }
    // Authenticated: let the request continue to the static/function layer.
    return next();
  }

  /* --- 2. CMS public rendering --------------------------------------------- */
  const content = await getContent(env);
  const preview = url.searchParams.has("pw_preview") && Boolean(await sessionEmail(env, request));

  // Homepage
  if (path === "/" || path === "/index.html") {
    if (!content.homepage.length) return next();
    return htmlResponse(renderHomepage(content), { preview });
  }

  // Products catalog — CMS-driven when any product is published
  if (path === "/products" || path === "/products/") {
    const html = renderCatalog(content);
    if (html) return htmlResponse(html, { preview });
    return next();
  }

  // Product pages (+ slug-alias redirects)
  const pm = path.match(/^\/products\/([a-z0-9-]+)\/?$/);
  if (pm) {
    const slug = pm[1];
    let product = content.products[slug];
    if (!product) {
      for (const p of Object.values(content.products)) {
        if ((p.oldSlugs || []).includes(slug)) {
          return new Response(null, { status: 301, headers: { location: `/products/${p.slug}/` } });
        }
      }
      return next(); // unknown → static /products/ hub or 404
    }
    if (product.status !== "published" && !preview) return notFound();
    let releases = [];
    try {
      const r = await env.potatoware_cms
        .prepare("SELECT version, released_on, platform, notes FROM releases WHERE product_slug = ? AND status = 'published' ORDER BY id DESC LIMIT 12")
        .bind(slug).all();
      releases = r.results || [];
    } catch { /* releases are optional */ }
    return htmlResponse(renderProduct(product, releases, content), { preview });
  }

  // Custom CMS pages (/<slug>/)
  const cm = path.match(/^\/([a-z0-9-]+)\/?$/);
  if (cm && content.pages[cm[1]]) {
    const page = content.pages[cm[1]];
    if (page.status !== "published" && !preview) return notFound();
    return htmlResponse(renderCmsPage(page, content), { preview });
  }

  /* --- 3. Fall through to static assets ------------------------------------ */
  return next();
}