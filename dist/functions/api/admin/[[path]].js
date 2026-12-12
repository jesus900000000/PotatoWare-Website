/**
 * PotatoWare Studio admin API — catch-all router.
 * All routes require an authenticated owner session (middleware gate + this
 * file re-checks: defense in depth). Mutations require the X-PW-Admin header
 * and a same-origin Origin check (CSRF), are input-validated, and audited.
 */
import { json, sessionEmail, audit, invalidate, randomToken, safeJson } from "../../lib/db.js";
import { sanitizeHtml, sanitizeSvg, cleanText, cleanSlug, detectImageType } from "../../lib/sanitize.js";

const MAX_MEDIA_BYTES = 3 * 1024 * 1024;
const SECTION_TYPES = new Set(["hero", "featured", "slideshow", "demo", "principles", "announcement", "imageText", "cta"]);
const PRODUCT_STATUSES = new Set(["draft", "published", "archived"]);

export async function onRequest(context) {
  const { request, env } = context;
  const email = await sessionEmail(env, request);
  if (!email) return json({ error: "Unauthorized" }, 401);

  // CSRF: mutations must come from our own pages with the custom header.
  if (request.method !== "GET") {
    if (!request.headers.get("x-pw-admin")) return json({ error: "Bad request" }, 400);
    const origin = request.headers.get("origin");
    if (origin && new URL(request.url).origin !== origin) return json({ error: "Cross-origin request blocked" }, 403);
  }

  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/admin\//, "").split("/").filter(Boolean);
  const [resource, id] = parts;
  const method = request.method;

  try {
    if (resource === "overview") return await overview(env);
    if (resource === "categories") return await categories(context, email, method, id);
    if (resource === "products") return await products(context, email, method, id);
    if (resource === "sections") return await sections(context, email, method, id);
    if (resource === "pages") return await pages(context, email, method, id);
    if (resource === "media") return await media(context, email, method, id);
    if (resource === "settings") return await settings(context, email, method);
    if (resource === "releases") return await releases(context, email, method, id);
    if (resource === "audit") return await auditList(env);
    return json({ error: "Not found" }, 404);
  } catch (err) {
    console.error("[admin]", err?.message || err);
    return json({ error: "Server error" }, 500);
  }
}

async function readJson(request, maxBytes = 262_144) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > maxBytes) throw Object.assign(new Error("too large"), { status: 413 });
  if (!len) return {}; // bodyless methods (DELETE etc.) carry no JSON payload
  try { return await request.json(); } catch { throw Object.assign(new Error("bad json"), { status: 400 }); }
}

/* ------------------------------------------------------------- overview */

async function overview(env) {
  const db = env.potatoware_cms;
  const [p, s, pg, m, a] = await Promise.all([
    db.prepare("SELECT status, COUNT(*) n FROM products GROUP BY status").all(),
    db.prepare("SELECT COUNT(*) n FROM homepage_sections").first(),
    db.prepare("SELECT status, COUNT(*) n FROM pages GROUP BY status").all(),
    db.prepare("SELECT COUNT(*) n, COALESCE(SUM(size),0) bytes FROM media").first(),
    db.prepare("SELECT ts, actor, action, target FROM audit_log ORDER BY id DESC LIMIT 12").all(),
  ]);
  return json({ products: p.results, sections: s.n, pages: pg.results, media: m, recentAudit: a.results });
}

/* ----------------------------------------------------------- categories */

async function categories(context, email, method, id) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET") {
    const r = await db.prepare("SELECT * FROM categories ORDER BY sort_order").all();
    return json({ categories: r.results });
  }

  const body = await readJson(request);

  if (method === "POST") {
    const slug = cleanSlug(body.slug || body.name);
    if (!slug) return json({ error: "A URL slug is required" }, 400);
    const exists = await db.prepare("SELECT id FROM categories WHERE slug = ?").bind(slug).first();
    if (exists) return json({ error: "That category slug already exists" }, 409);
    const maxRow = await db.prepare("SELECT COALESCE(MAX(sort_order), -1) m FROM categories").first();
    await db.prepare("INSERT INTO categories (slug, name, description, sort_order) VALUES (?, ?, ?, ?)")
      .bind(slug, cleanText(body.name || slug, 80), cleanText(body.description, 300), Number(maxRow.m) + 1).run();
    await audit(env, email, "category.create", slug);
    invalidate();
    return json({ ok: true, slug });
  }

  if (method === "PUT" && id) {
    const sets = []; const vals = [];
    if (body.name !== undefined) { sets.push("name = ?"); vals.push(cleanText(body.name, 80)); }
    if (body.description !== undefined) { sets.push("description = ?"); vals.push(cleanText(body.description, 300)); }
    if (!sets.length) return json({ error: "Nothing to update" }, 400);
    await db.prepare(`UPDATE categories SET ${sets.join(", ")} WHERE slug = ?`).bind(...vals, id).run();
    await audit(env, email, "category.update", id);
    invalidate();
    return json({ ok: true });
  }

  if (method === "DELETE" && id) {
    // Refuse when a published product still uses the category.
    const refs = await db.prepare("SELECT COUNT(*) n FROM products WHERE status='published' AND json_extract(data, '$.category') = ?").bind(id).first();
    if (refs && refs.n > 0) return json({ error: "A published product still uses this category." }, 409);
    await db.prepare("DELETE FROM categories WHERE slug = ?").bind(id).run();
    await audit(env, email, "category.delete", id);
    invalidate();
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

/* ------------------------------------------------------------- products */

async function products(context, email, method, id) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET" && !id) {
    const r = await db.prepare("SELECT slug, name, status, updated_at FROM products ORDER BY updated_at DESC").all();
    return json({ products: r.results });
  }
  if (method === "GET" && id) {
    const r = await db.prepare("SELECT * FROM products WHERE slug = ?").bind(id).first();
    if (!r) return json({ error: "Not found" }, 404);
    return json({ product: { ...r, data: safeJson(r.data, {}), oldSlugs: safeJson(r.old_slugs, []) } });
  }

  const body = await readJson(request);

  if (method === "POST") { // create or duplicate (body.duplicateOf)
    const slug = cleanSlug(body.slug || body.name);
    if (!slug) return json({ error: "A URL slug is required" }, 400);
    const exists = await db.prepare("SELECT id FROM products WHERE slug = ?").bind(slug).first();
    if (exists) return json({ error: "That slug is already in use" }, 409);
    let data = body.data && typeof body.data === "object" ? body.data : {};
    if (body.duplicateOf) {
      const src = await db.prepare("SELECT data FROM products WHERE slug = ?").bind(String(body.duplicateOf)).first();
      if (src) data = safeJson(src.data, {});
    }
    const now = Date.now();
    await db.prepare(
      "INSERT INTO products (slug, name, status, data, old_slugs, created_at, updated_at) VALUES (?, ?, 'draft', ?, '[]', ?, ?)"
    ).bind(slug, cleanText(body.name || slug, 120), JSON.stringify(data), now, now).run();
    await audit(env, email, body.duplicateOf ? "product.duplicate" : "product.create", slug);
    invalidate();
    return json({ ok: true, slug });
  }

  if (method === "PUT" && id) { // update fields / status
    const cur = await db.prepare("SELECT * FROM products WHERE slug = ?").bind(id).first();
    if (!cur) return json({ error: "Not found" }, 404);
    const sets = [];
    const vals = [];
    if (body.name !== undefined) { sets.push("name = ?"); vals.push(cleanText(body.name, 120)); }
    if (body.status !== undefined) {
      if (!PRODUCT_STATUSES.has(body.status)) return json({ error: "Invalid status" }, 400);
      sets.push("status = ?"); vals.push(body.status);
    }
    if (body.data !== undefined && body.data && typeof body.data === "object") {
      // Slug changes are recorded as aliases so old URLs keep working.
      const curData = safeJson(cur.data, {});
      let oldSlugs = safeJson(cur.old_slugs, []);
      if (typeof body.data.slug === "string") {
        const newSlug = cleanSlug(body.data.slug);
        if (newSlug && newSlug !== id) {
          const taken = await db.prepare("SELECT id FROM products WHERE slug = ?").bind(newSlug).first();
          if (taken) return json({ error: "Target slug already in use" }, 409);
          oldSlugs = [...new Set([...oldSlugs, id])];
          sets.push("slug = ?"); vals.push(newSlug);
        }
      }
      const { slug: _s, ...rest } = body.data;
      sets.push("data = ?"); vals.push(JSON.stringify({ ...curData, ...rest }));
      sets.push("old_slugs = ?"); vals.push(JSON.stringify(oldSlugs));
    }
    if (!sets.length) return json({ error: "Nothing to update" }, 400);
    sets.push("updated_at = ?"); vals.push(Date.now());
    await db.prepare(`UPDATE products SET ${sets.join(", ")} WHERE slug = ?`).bind(...vals, id).run();
    await audit(env, email, body.status ? `product.${body.status}` : "product.update", id);
    invalidate();
    return json({ ok: true });
  }

  if (method === "DELETE" && id) { // archive is preferred; delete is hard remove
    const action = url0(context).searchParams.get("hard") === "1" ? "product.delete" : "product.archive";
    if (action === "product.archive") {
      await db.prepare("UPDATE products SET status = 'archived', updated_at = ? WHERE slug = ?").bind(Date.now(), id).run();
    } else {
      await db.prepare("DELETE FROM products WHERE slug = ?").bind(id).run();
    }
    await audit(env, email, action, id);
    invalidate();
    return json({ ok: true });
  }

  if (method === "POST" && id === "restore") {
    const body2 = await readJson(request);
    await db.prepare("UPDATE products SET status = 'draft', updated_at = ? WHERE slug = ?").bind(Date.now(), cleanSlug(body2.slug)).run();
    await audit(env, email, "product.restore", body2.slug);
    invalidate();
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

function url0(context) { return new URL(context.request.url); }

/* ------------------------------------------------------------- sections */

async function sections(context, email, method, id) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET") {
    const r = await db.prepare("SELECT * FROM homepage_sections ORDER BY sort_order").all();
    return json({ sections: r.results.map((s) => ({ ...s, data: safeJson(s.data, {}) })) });
  }

  const body = await readJson(request);

  if (method === "POST") { // create or reorder (body.order array)
    if (Array.isArray(body.order)) {
      for (const [i, sid] of body.order.entries()) {
        await db.prepare("UPDATE homepage_sections SET sort_order = ? WHERE id = ?").bind(i, Number(sid)).run();
      }
      await audit(env, email, "sections.reorder");
      invalidate();
      return json({ ok: true });
    }
    if (!SECTION_TYPES.has(body.type)) return json({ error: "Unknown section type" }, 400);
    const maxRow = await db.prepare("SELECT COALESCE(MAX(sort_order), -1) m FROM homepage_sections").first();
    await db.prepare("INSERT INTO homepage_sections (type, data, sort_order, visible) VALUES (?, ?, ?, ?)")
      .bind(body.type, JSON.stringify(body.data && typeof body.data === "object" ? body.data : {}), Number(maxRow.m) + 1, body.visible === false ? 0 : 1).run();
    await audit(env, email, "section.create", body.type);
    invalidate();
    return json({ ok: true });
  }

  if (method === "PUT" && id) {
    const sets = []; const vals = [];
    if (body.data !== undefined) { sets.push("data = ?"); vals.push(JSON.stringify(body.data)); }
    if (body.visible !== undefined) { sets.push("visible = ?"); vals.push(body.visible ? 1 : 0); }
    if (body.type !== undefined && SECTION_TYPES.has(body.type)) { sets.push("type = ?"); vals.push(body.type); }
    if (!sets.length) return json({ error: "Nothing to update" }, 400);
    await db.prepare(`UPDATE homepage_sections SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, Number(id)).run();
    await audit(env, email, "section.update", String(id));
    invalidate();
    return json({ ok: true });
  }

  if (method === "DELETE" && id) {
    await db.prepare("DELETE FROM homepage_sections WHERE id = ?").bind(Number(id)).run();
    await audit(env, email, "section.delete", String(id));
    invalidate();
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

/* ------------------------------------------------------------- pages */

async function pages(context, email, method, id) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET" && !id) {
    const r = await db.prepare("SELECT slug, title, status, updated_at FROM pages ORDER BY slug").all();
    return json({ pages: r.results });
  }
  if (method === "GET" && id) {
    const r = await db.prepare("SELECT * FROM pages WHERE slug = ?").bind(id).first();
    if (!r) return json({ error: "Not found" }, 404);
    const revs = await db.prepare("SELECT id, title, created_at FROM page_revisions WHERE page_id = ? ORDER BY id DESC LIMIT 10").bind(r.id).all();
    return json({ page: { ...r, data: safeJson(r.data, {}) }, revisions: revs.results });
  }

  const body = await readJson(request, 524_288);

  if (method === "POST") {
    const slug = cleanSlug(body.slug || body.title);
    if (!slug) return json({ error: "A URL slug is required" }, 400);
    const exists = await db.prepare("SELECT id FROM pages WHERE slug = ?").bind(slug).first();
    if (exists) return json({ error: "That slug is already in use" }, 409);
    const html = sanitizeHtml(body.html || "");
    const now = Date.now();
    await db.prepare("INSERT INTO pages (slug, title, status, data, created_at, updated_at) VALUES (?, ?, 'draft', ?, ?, ?)")
      .bind(slug, cleanText(body.title || slug, 120), JSON.stringify({ html, seoTitle: cleanText(body.seoTitle, 160), seoDescription: cleanText(body.seoDescription, 300) }), now, now).run();
    await audit(env, email, "page.create", slug);
    invalidate();
    return json({ ok: true, slug });
  }

  if (method === "PUT" && id) {
    const cur = await db.prepare("SELECT * FROM pages WHERE slug = ?").bind(id).first();
    if (!cur) return json({ error: "Not found" }, 404);
    // Keep a revision before overwriting published content.
    if (cur.status === "published") {
      await db.prepare("INSERT INTO page_revisions (page_id, title, data, created_at) VALUES (?, ?, ?, ?)")
        .bind(cur.id, cur.title, cur.data, Date.now()).run();
    }
    const sets = []; const vals = [];
    if (body.title !== undefined) { sets.push("title = ?"); vals.push(cleanText(body.title, 120)); }
    if (body.html !== undefined) {
      const curData = safeJson(cur.data, {});
      sets.push("data = ?"); vals.push(JSON.stringify({ ...curData, html: sanitizeHtml(body.html), seoTitle: cleanText(body.seoTitle ?? curData.seoTitle, 160), seoDescription: cleanText(body.seoDescription ?? curData.seoDescription, 300) }));
    } else if (body.seoTitle !== undefined || body.seoDescription !== undefined) {
      const curData = safeJson(cur.data, {});
      sets.push("data = ?"); vals.push(JSON.stringify({ ...curData, seoTitle: cleanText(body.seoTitle ?? curData.seoTitle, 160), seoDescription: cleanText(body.seoDescription ?? curData.seoDescription, 300) }));
    }
    if (body.status !== undefined) {
      if (!["draft", "published"].includes(body.status)) return json({ error: "Invalid status" }, 400);
      sets.push("status = ?"); vals.push(body.status);
    }
    if (!sets.length) return json({ error: "Nothing to update" }, 400);
    sets.push("updated_at = ?"); vals.push(Date.now());
    await db.prepare(`UPDATE pages SET ${sets.join(", ")} WHERE slug = ?`).bind(...vals, id).run();
    await audit(env, email, body.status === "published" ? "page.publish" : "page.update", id);
    invalidate();
    return json({ ok: true });
  }

  if (method === "DELETE" && id) {
    await db.prepare("DELETE FROM pages WHERE slug = ?").bind(id).run();
    await audit(env, email, "page.delete", id);
    invalidate();
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

/* ------------------------------------------------------------- media */

async function media(context, email, method, id) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET" && !id) {
    const r = await db.prepare("SELECT * FROM media ORDER BY created_at DESC LIMIT 200").all();
    return json({ media: r.results });
  }

  if (method === "POST") { // multipart upload(s)
    let form;
    try { form = await request.formData(); } catch { return json({ error: "Expected multipart form data" }, 400); }
    const files = form.getAll("files").filter((f) => f && typeof f.arrayBuffer === "function");
    if (!files.length) return json({ error: "No files provided" }, 400);
    if (files.length > 10) return json({ error: "Max 10 files per upload" }, 400);

    const saved = [];
    for (const file of files) {
      if (file.size > MAX_MEDIA_BYTES) return json({ error: `File exceeds ${MAX_MEDIA_BYTES / 1024 / 1024}MB limit` }, 413);
      const buf = await file.arrayBuffer();
      const detected = detectImageType(buf);
      if (!detected) return json({ error: "Only PNG, JPEG, WebP and sanitized SVG images are allowed" }, 415);

      let value = buf;
      let contentType = detected;
      if (detected === "image/svg+xml") {
        const text = new TextDecoder().decode(buf);
        const clean = sanitizeSvg(text);
        if (!clean) return json({ error: "SVG contained unsafe content and was rejected" }, 415);
        value = new TextEncoder().encode(clean);
      }

      const mid = randomToken().slice(0, 24);
      await env.MEDIA_KV.put(`media:${mid}`, value, {
        metadata: { contentType, filename: String(file.name || "image").slice(0, 120) },
      });
      await db.prepare(
        "INSERT INTO media (id, filename, content_type, size, alt, caption, product_slug, created_at) VALUES (?, ?, ?, ?, '', '', ?, ?)"
      ).bind(mid, cleanText(file.name || "image", 120), contentType, value.byteLength, cleanText(form.get("product") || "", 80), Date.now()).run();
      saved.push(mid);
    }
    await audit(env, email, "media.upload", saved.join(","));
    return json({ ok: true, ids: saved });
  }

  if (method === "PUT" && id) { // metadata update (alt/caption/product/rename)
    const body = await readJson(request);
    const sets = []; const vals = [];
    if (body.alt !== undefined) { sets.push("alt = ?"); vals.push(cleanText(body.alt, 300)); }
    if (body.caption !== undefined) { sets.push("caption = ?"); vals.push(cleanText(body.caption, 300)); }
    if (body.product_slug !== undefined) { sets.push("product_slug = ?"); vals.push(cleanText(body.product_slug, 80)); }
    if (body.filename !== undefined) { sets.push("filename = ?"); vals.push(cleanText(body.filename, 120)); }
    if (!sets.length) return json({ error: "Nothing to update" }, 400);
    await db.prepare(`UPDATE media SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, id).run();
    return json({ ok: true });
  }

  if (method === "DELETE" && id) {
    // Refuse deletion when published content references the asset.
    const like = `%${id}%`;
    const refs = await db.prepare(
      "SELECT (SELECT COUNT(*) FROM products WHERE status='published' AND (data LIKE ? OR old_slugs LIKE ?)) + (SELECT COUNT(*) FROM pages WHERE status='published' AND data LIKE ?) + (SELECT COUNT(*) FROM homepage_sections WHERE visible=1 AND data LIKE ?) n"
    ).bind(like, like, like, like).first();
    if (refs && refs.n > 0) return json({ error: "This image is used by published content — remove those references first." }, 409);
    await env.MEDIA_KV.delete(`media:${id}`);
    await db.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
    await audit(env, email, "media.delete", id);
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

/* ------------------------------------------------------------- settings */

async function settings(context, email, method) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET") {
    const r = await db.prepare("SELECT key, value FROM settings").all();
    const out = {};
    for (const row of r.results) out[row.key] = safeJson(row.value, null);
    return json({ settings: out });
  }

  if (method === "PUT") {
    const body = await readJson(request);
    // Only whitelisted, non-sensitive keys are CMS-editable. Infrastructure
    // secrets live in Pages environment variables and are never exposed here.
    const allowedKeys = new Set(["site", "seo"]);
    for (const [key, value] of Object.entries(body)) {
      if (!allowedKeys.has(key)) continue;
      await db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
        .bind(key, JSON.stringify(value)).run();
    }
    await audit(env, email, "settings.update", Object.keys(body).join(","));
    invalidate();
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

/* ------------------------------------------------------------- releases */

async function releases(context, email, method, id) {
  const { env, request } = context;
  const db = env.potatoware_cms;

  if (method === "GET") {
    const q = id ? await db.prepare("SELECT * FROM releases WHERE product_slug = ? ORDER BY id DESC").bind(id).all()
                  : await db.prepare("SELECT * FROM releases ORDER BY id DESC LIMIT 100").all();
    return json({ releases: q.results });
  }

  const body = await readJson(request);

  if (method === "POST") {
    if (!body.product_slug || !body.version) return json({ error: "Product and version are required" }, 400);
    if (body.is_latest) {
      await db.prepare("UPDATE releases SET is_latest = 0 WHERE product_slug = ?").bind(String(body.product_slug)).run();
    }
    await db.prepare(
      "INSERT INTO releases (product_slug, version, released_on, platform, notes, installer_url, portable_url, checksums, is_latest, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')"
    ).bind(cleanText(body.product_slug, 80), cleanText(body.version, 40), cleanText(body.released_on, 40), cleanText(body.platform, 60),
      cleanText(body.notes, 2000), cleanText(body.installer_url, 500), cleanText(body.portable_url, 500), cleanText(body.checksums, 1000),
      body.is_latest ? 1 : 0).run();
    await audit(env, email, "release.create", `${body.product_slug}@${body.version}`);
    invalidate();
    return json({ ok: true });
  }

  if (method === "PUT" && id) {
    const sets = []; const vals = [];
    for (const f of ["released_on", "platform", "notes", "installer_url", "portable_url", "checksums"]) {
      if (body[f] !== undefined) { sets.push(`${f} = ?`); vals.push(cleanText(body[f], 2000)); }
    }
    if (body.status !== undefined) {
      if (!["draft", "published"].includes(body.status)) return json({ error: "Invalid status" }, 400);
      sets.push("status = ?"); vals.push(body.status);
    }
    if (!sets.length) return json({ error: "Nothing to update" }, 400);
    await db.prepare(`UPDATE releases SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, Number(id)).run();
    await audit(env, email, body.status === "published" ? "release.publish" : "release.update", String(id));
    invalidate();
    return json({ ok: true });
  }

  if (method === "DELETE" && id) {
    await db.prepare("DELETE FROM releases WHERE id = ?").bind(Number(id)).run();
    await audit(env, email, "release.delete", String(id));
    invalidate();
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}

/* ------------------------------------------------------------- audit */

async function auditList(env) {
  const r = await env.potatoware_cms.prepare("SELECT ts, actor, action, target FROM audit_log ORDER BY id DESC LIMIT 100").all();
  return json({ audit: r.results });
}