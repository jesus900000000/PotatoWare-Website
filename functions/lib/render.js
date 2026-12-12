/**
 * Server-side renderer for CMS-managed pages. Produces the SAME premium
 * design system as the static build (shared stylesheet, nav, footer) so
 * content changes never alter the approved visual identity.
 */

const DOMAIN = "https://potatoware.com";

export function esc(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const DEFAULT_NAV = [["Products", "/products/"], ["Download", "/download/"], ["Docs", "/docs/"], ["Support", "/support/"], ["About", "/about/"]];

export function layout({ title, desc, path = "/", body, settings = {}, noindex = false }) {
  const nav = Array.isArray(settings.nav) && settings.nav.length ? settings.nav : DEFAULT_NAV;
  const siteName = esc(settings.siteName || "PotatoWare");
  const contactEmail = esc(settings.contactEmail || "");
  const footerNote = settings.footerNote ||
    `PotatoWare is an independent project. Not affiliated with, endorsed by, or associated with Hypixel Inc., Mojang Studios, or Microsoft. “Minecraft” is a trademark of Mojang Synergies AB. HypixelStatTracker uses only the official public Hypixel API in accordance with its policies. © ${new Date().getFullYear()} PotatoWare.`;
  const navLinks = nav.map(([label, href]) =>
    `<a href="${esc(href)}"${path === href || (href !== "/" && path.startsWith(href.replace(/\/$/, ""))) ? ' class="active"' : ""}>${esc(label)}</a>`).join("\n      ");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${DOMAIN}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${DOMAIN}${path}">
<meta property="og:image" content="${DOMAIN}/assets/img/brand/og-image.png">
<meta name="twitter:card" content="summary_large_image">
${noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ""}<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/brand/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/img/brand/favicon-180.png">
<link rel="stylesheet" href="/assets/css/site.css">
<script src="/assets/js/config.js"></script>
</head>
<body>
<nav class="nav"><div class="nav-inner">
  <a class="brand" href="/">
    <img src="/assets/img/brand/favicon-64.png" alt="${siteName} logo" width="24" height="24">
    ${siteName}
  </a>
  <button class="nav-toggle" aria-label="Menu">☰</button>
  <div class="nav-links">
      ${navLinks}
    <button class="theme-btn" title="Toggle light/dark theme" aria-label="Toggle theme">🌙</button>
  </div>
</div></nav>

<main>
${body}
</main>

<div id="cookie-banner" class="cookie-banner" role="dialog" aria-label="Cookie preferences">
  <strong>We value your privacy.</strong>
  <p class="small muted" style="margin:6px 0 10px">${siteName} uses essential local storage only. With your consent we may show relevant advertisements via Google AdSense.</p>
  <div class="row">
    <button class="btn primary sm" data-consent-accept>Accept</button>
    <button class="btn secondary sm" data-consent-decline>Decline</button>
    <a class="faint" href="/cookies/">Cookie preferences</a>
  </div>
</div>

<footer class="site-footer"><div class="wrap">
  <div class="footer-grid">
    <div>
      <h4>${siteName}</h4>
      <p class="small muted" style="margin:0">${esc(settings.footerTagline || "Software, thoughtfully built. Free tools for gamers and tinkerers.")}</p>
    </div>
    <div>
      <h4>Products</h4>
      <a href="/products/">Catalog</a>
      <a href="/products/hypixelstattracker/">HypixelStatTracker</a>
      <a href="/download/">Download</a>
    </div>
    <div>
      <h4>Resources</h4>
      <a href="/docs/">Documentation</a>
      <a href="/faq/">FAQ</a>
      <a href="/release-notes/">Release notes</a>
      <a href="/support/">Support</a>
    </div>
    <div>
      <h4>Legal</h4>
      <a href="/privacy/">Privacy policy</a>
      <a href="/terms/">Terms of use</a>
      <a href="/cookies/">Cookie preferences</a>
    </div>
  </div>
  ${contactEmail ? `<div class="footer-note" style="border:none;padding-top:8px;margin-top:12px">Contact: <a href="mailto:${contactEmail}" style="color:inherit">${contactEmail}</a></div>` : ""}
  <div class="footer-note">${esc(footerNote)}</div>
</div></footer>

<script src="/assets/js/site.js"></script>
<script src="/assets/js/showcase.js"></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------- media URLs */

export function mediaSrc(ref) {
  // Media library references are "media:<id>"; anything else is a static path.
  const s = String(ref || "");
  if (s.startsWith("media:")) return `/media/${s.slice(6)}`;
  return s; // static asset path (validated by caller allowlist in admin UI)
}

/* --------------------------------------------------------- section renderers */

function btn(label, href, style = "primary", sm = false) {
  const cls = `btn ${style}${sm ? " sm" : ""}`;
  return `<a class="${cls}" href="${esc(href)}">${esc(label)}</a>`;
}

const sectionRenderers = {
  hero(s) {
    const d = s.data || {};
    return `<section class="hero">
  ${d.eyebrow !== false ? '<span class="hero-eyebrow">' + esc(d.eyebrow || "PotatoWare") + "</span>" : ""}
  <h1>${esc(d.headline || "Software, thoughtfully built.")}</h1>
  ${d.sub ? `<p class="sub">${esc(d.sub)}</p>` : ""}
  <div class="hero-cta">
    ${btn(d.ctaPrimaryLabel || "Download", d.ctaPrimaryHref || "/download/", "primary")}
    ${d.ctaSecondaryLabel ? btn(d.ctaSecondaryLabel, d.ctaSecondaryHref || "/products/", "secondary") : ""}
  </div>
  ${d.image ? `<div class="hero-img reveal"><div class="frame"><div class="frame-bar"><i></i><i></i><i></i></div><img src="${esc(mediaSrc(d.image))}" alt="${esc(d.imageAlt || "Product screenshot")}" width="1600" height="780"></div></div>` : ""}
</section>`;
  },

  featured(s) {
    const d = s.data || {};
    return `<section class="band band-gray showcase">
  <div class="wrap reveal">
    ${d.label ? `<span class="badge">${esc(d.label)}</span>` : ""}
    <h2 style="${d.label ? "margin-top:16px" : ""}">${esc(d.heading || "HypixelStatTracker.")}</h2>
    ${d.sub ? `<p class="sub">${esc(d.sub)}</p>` : ""}
    <div class="actions">
      ${btn(d.ctaLabel || "Learn more", d.ctaHref || "/products/hypixelstattracker/", "primary", true)}
      ${d.link2Label ? `<a class="link-arrow" href="${esc(d.link2Href || "#")}">${esc(d.link2Label)} ›</a>` : ""}
    </div>
  </div>
  ${d.image ? `<div class="showcase-img reveal"><img src="${esc(mediaSrc(d.image))}" alt="${esc(d.imageAlt || "Product screenshot")}" loading="lazy"></div>` : ""}
</section>`;
  },

  slideshow(s) {
    const d = s.data || {};
    const slides = Array.isArray(d.slides) ? d.slides.filter((x) => x && (x.src || x.mediaId)) : [];
    if (!slides.length) return "";
    const interval = Math.max(2000, Number(d.intervalMs) || 5000);
    const fade = Math.max(150, Number(d.fadeMs) || 900);
    const figs = slides.map((sl, i) => `
      <figure class="pw-slide${i === 0 ? " active" : ""}" data-i="${i}"${sl.caption ? ` data-caption="${esc(sl.caption)}"` : ""}>
        <img src="${esc(mediaSrc(sl.mediaId ? "media:" + sl.mediaId : sl.src))}" alt="${esc(sl.alt || "")}" ${i === 0 ? "" : 'loading="lazy"'}>
        ${sl.caption ? `<figcaption>${esc(sl.caption)}</figcaption>` : ""}
      </figure>`).join("");
    const dots = slides.map((_, i) => `<button class="pw-dot${i === 0 ? " active" : ""}" data-i="${i}" aria-label="Slide ${i + 1}"></button>`).join("");
    return `<section class="band band-gray showcase">
  <div class="wrap reveal">
    ${d.heading ? `<h2>${esc(d.heading)}</h2>` : ""}
    ${d.sub ? `<p class="sub">${esc(d.sub)}</p>` : ""}
    ${d.linkLabel ? `<div class="actions"><a class="link-arrow" href="${esc(d.linkHref || "#")}">${esc(d.linkLabel)} ›</a></div>` : ""}
  </div>
  <div class="showcase-img reveal">
    <div class="pw-slideshow" data-interval="${interval}" data-fade="${fade}" role="region" aria-label="${esc(d.heading || "Screenshot slideshow")}">
      <div class="pw-slides">${figs}</div>
      <button class="pw-nav pw-prev" aria-label="Previous slide">‹</button>
      <button class="pw-nav pw-next" aria-label="Next slide">›</button>
      <div class="pw-controls">
        <div class="pw-dots">${dots}</div>
        <button class="pw-pause" aria-label="Pause slideshow">⏸</button>
      </div>
    </div>
  </div>
</section>`;
  },

  demo(s) {
    const d = s.data || {};
    return `<section class="band band-black showcase" id="overlay-demo">
  <div class="wrap-wide reveal">
    ${d.heading ? `<h2>${esc(d.heading)}</h2>` : ""}
    ${d.sub ? `<p class="sub">${esc(d.sub)}</p>` : ""}
    <div class="pw-demo" data-bg="${esc(mediaSrc(d.background || ""))}" data-theme="${esc(d.overlayTheme || "dark")}">
      <div class="pw-demo-stage">
        <div class="pw-demo-backdrop"${d.background ? ` style="background-image:url('${esc(mediaSrc(d.background))}')"` : ""}>
          ${d.background ? "" : '<span class="pw-demo-note">Illustrative backdrop — not a live game</span>'}
        </div>
        <div class="pw-demo-overlay" role="group" aria-label="Interactive overlay transparency demonstration">
          <div class="pdo-head"><img src="/assets/img/brand/favicon-64.png" alt="" width="18" height="18"><strong>PotatoWare</strong><span class="pdo-badge">Demo — not connected to a game</span></div>
          <div class="pdo-stats">
            <div><span>Player</span><strong>PPotatoChipss</strong></div>
            <div><span>SkyBlock level</span><strong>⭐ 487</strong></div>
            <div><span>Purse</span><strong>1,284,553,201 coins</strong></div>
            <div><span>Status</span><strong class="pdo-online">● Online — SkyBlock</strong></div>
          </div>
          <div class="pdo-bazaar"><span>ENCHANTED_GHAST_TEAR</span><strong>▲ 12,431 coins</strong></div>
        </div>
      </div>
      <div class="pw-demo-controls">
        <label for="pdo-slider">Transparency</label>
        <input type="range" id="pdo-slider" min="0" max="100" value="95" aria-label="Overlay transparency percentage">
        <span class="pdo-pct" id="pdo-pct">95%</span>
        <button class="pdo-theme" id="pdo-theme" aria-label="Toggle overlay theme">🌙</button>
        <button class="pdo-reset" id="pdo-reset" aria-label="Replay scroll animation">↺ Replay</button>
      </div>
    </div>
  </div>
</section>`;
  },

  principles(s) {
    const items = Array.isArray(s.data?.items) && s.data.items.length ? s.data.items : [
      { title: "Free means free.", text: "Core functionality is never paywalled — and never carries ads inside the apps." },
      { title: "Privacy by default.", text: "No accounts, no tracking. Your data stays on your device." },
      { title: "Runs alongside you.", text: "Built to idle quietly next to your games, not compete with them." },
    ];
    return `<section class="band band-tight"><div class="wrap reveal">
  <div class="principles">${items.map((p) => `<div class="principle"><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div>`).join("")}</div>
</div></section>`;
  },

  announcement(s) {
    const d = s.data || {};
    if (!d.text) return "";
    return `<div class="wrap" style="padding-top:20px"><div class="notice reveal">${esc(d.text)}${d.href ? ` <a href="${esc(d.href)}">Learn more ›</a>` : ""}</div></div>`;
  },

  imageText(s) {
    const d = s.data || {};
    return `<section class="band"><div class="wrap reveal" style="display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center">
  <div>${d.heading ? `<h2 style="font-size:clamp(1.6rem,3.5vw,2.4rem)">${esc(d.heading)}</h2>` : ""}${d.text ? `<p class="muted" style="margin-top:14px">${esc(d.text)}</p>` : ""}${d.linkLabel ? `<div class="actions" style="justify-content:flex-start"><a class="link-arrow" href="${esc(d.linkHref || "#")}">${esc(d.linkLabel)} ›</a></div>` : ""}</div>
  ${d.image ? `<img src="${esc(mediaSrc(d.image))}" alt="${esc(d.imageAlt || "")}" loading="lazy" style="border-radius:14px">` : "<div></div>"}
</section>`;
  },

  cta(s) {
    const d = s.data || {};
    return `<section class="final-cta reveal">
  <h2>${esc(d.heading || "Get started.")}</h2>
  ${d.sub ? `<p>${esc(d.sub)}</p>` : ""}
  <div class="hero-cta">
    ${btn(d.ctaPrimaryLabel || "Download", d.ctaPrimaryHref || "/download/", "primary")}
    ${d.ctaSecondaryLabel ? btn(d.ctaSecondaryLabel, d.ctaSecondaryHref || "/", "secondary") : ""}
  </div>
</section>`;
  },
};

// Settings are stored under the "site" key; flatten for renderer convenience.
function siteSettings(content) {
  const s = content?.settings || {};
  return (s.site && typeof s.site === "object") ? s.site : s;
}

export function renderHomepage(content) {
  const st = siteSettings(content);
  const sections = content.homepage
    .map((s) => sectionRenderers[s.type]?.(s) ?? "")
    .filter(Boolean)
    .join("\n");
  return layout({
    title: `${st.siteName || "PotatoWare"} — Software, thoughtfully built.`,
    desc: st.homeDescription || "PotatoWare builds free, lightweight, privacy-respecting software.",
    path: "/",
    body: sections,
    settings: st,
  });
}

/* ------------------------------------------------------------- product page */

export function renderProduct(product, releases = [], content) {
  const st = siteSettings(content);
  const d = product.data || {};
  const features = Array.isArray(d.featureGroups) ? d.featureGroups : [];
  const shots = Array.isArray(d.screenshots) ? d.screenshots.filter(Boolean) : [];
  const reqs = Array.isArray(d.requirements) ? d.requirements : [];
  const relRows = releases.map((r) => `<tr><td><strong>${esc(r.version)}</strong></td><td>${esc(r.released_on)}</td><td>${esc(r.platform || "")}</td><td class="muted small">${esc(String(r.notes || "").slice(0, 160))}</td></tr>`).join("");
  const body = `
<div class="wrap"><div class="row page-head" style="flex-wrap:wrap;gap:32px">
  <div style="flex:1;min-width:300px">
    ${d.versionBadge ? `<span class="badge">${esc(d.versionBadge)}</span>` : ""}
    <h1 style="margin-top:14px">${esc(product.name)}</h1>
    <p class="muted" style="max-width:52ch">${esc(d.shortDescription || "")}</p>
    <div class="row mt-3">
      ${d.downloadHref ? btn("Download for Windows", d.downloadHref, "primary") : ""}
      ${d.webAppHref ? btn("Open web app", d.webAppHref, "secondary") : ""}
      ${d.docsHref ? `<a class="link-arrow" href="${esc(d.docsHref)}">Documentation ›</a>` : ""}
    </div>
  </div>
  ${shots[0] ? `<img class="shot" src="${esc(mediaSrc(shots[0]))}" alt="${esc(product.name)} screenshot" style="max-width:320px">` : ""}
</div></div>

${features.length ? `<section class="band band-tight"><div class="wrap">
  <div class="grid cols-2">${features.map((g) => `
    <div class="card reveal"><h3>${esc(g.title)}</h3><ul class="features small">
      ${(Array.isArray(g.items) ? g.items : []).map((i) => `<li>${esc(i)}</li>`).join("")}
    </ul></div>`).join("")}
  </div>
</div></section>` : ""}

${shots.length > 1 ? `<section class="band band-tight"><div class="wrap">
  <h2 style="margin-bottom:24px">Screenshots</h2>
  <div class="shots-grid">${shots.slice(1).map((s) => `<img class="shot" src="${esc(mediaSrc(s))}" alt="${esc(product.name)} screenshot" loading="lazy">`).join("")}</div>
</div></section>` : ""}

${relRows ? `<section class="band band-tight"><div class="wrap-narrow">
  <h2 style="font-size:1.4rem;margin-bottom:16px">Releases</h2>
  <table><tr><th>Version</th><th>Date</th><th>Platform</th><th>Notes</th></tr>${relRows}</table>
</div></section>` : ""}

${(d.longDescription || reqs.length) ? `<section class="band band-tight"><div class="wrap-narrow">
  ${d.longDescription ? `<h2 style="font-size:1.4rem">About this product</h2><p class="muted">${esc(d.longDescription)}</p>` : ""}
  ${reqs.length ? `<h2 style="font-size:1.4rem;margin-top:28px">Requirements &amp; privacy</h2><div class="card small muted mt-2"><ul class="features" style="margin-bottom:0">${reqs.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>` : ""}
</div></section>` : ""}

${d.disclaimer ? `<div class="wrap"><div class="notice mt-3">${esc(d.disclaimer)}</div></div>` : ""}
<div style="height:64px"></div>`;

  return layout({
    title: d.seoTitle || `${product.name} — ${st.siteName || "PotatoWare"}`,
    desc: d.seoDescription || d.shortDescription || "",
    path: `/products/${product.slug}/`,
    body,
    settings: st,
  });
}

/* ------------------------------------------------------------- custom pages */

export function renderCmsPage(page, content) {
  const st = siteSettings(content);
  const d = page.data || {};
  const body = `
<div class="wrap"><header class="page-head">
  <h1>${esc(page.title)}</h1>
</header></div>
<div class="wrap-narrow"><div class="cms-prose">${d.html || ""}</div></div>
<div style="height:64px"></div>`;
  return layout({
    title: d.seoTitle || `${page.title} — ${st.siteName || "PotatoWare"}`,
    desc: d.seoDescription || "",
    path: `/${page.slug}/`,
    body,
    settings: st,
  });
}