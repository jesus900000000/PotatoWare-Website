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

const DEFAULT_NAV = [["Products", "/products/"], ["Docs", "/docs/"], ["Support", "/support/"], ["About", "/about/"]];

// Supported platforms — only platforms explicitly configured on a product are shown.
const PLATFORM_META = {
  windows: { label: "Windows desktop", glyph: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.4 10.6 4.3v7.2H3V5.4zm0 13.2 7.6 1.1v-7.2H3v6.1zM11.5 4.2 21 2.9v8.6h-9.5V4.2zm0 15.6L21 21.1v-8.6h-9.5v7.3z"/></svg>' },
  web: { label: "Web app", glyph: "" },
  macos: { label: "macOS", glyph: "" },
  linux: { label: "Linux", glyph: "" },
  android: { label: "Android", glyph: "" },
  ios: { label: "iOS", glyph: "" },
};

function platformChips(platforms, cls = "") {
  const list = Array.isArray(platforms) ? platforms.filter((p) => PLATFORM_META[p]) : [];
  if (!list.length) return "";
  return `<span class="platforms ${cls}">${list.map((p) =>
    `<span class="plat" title="${esc(PLATFORM_META[p].label)}">${PLATFORM_META[p].glyph ? PLATFORM_META[p].glyph + " " : ""}${esc(PLATFORM_META[p].label)}</span>`).join("")}</span>`;
}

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
<meta name="google-adsense-account" content="ca-pub-3782229077625019">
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
    ${btn(d.ctaPrimaryLabel || "Download", d.ctaPrimaryHref || "/products/", "primary")}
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
    const autoplay = d.autoplay === false ? "false" : "true";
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
    <div class="pw-slideshow" data-interval="${interval}" data-fade="${fade}" data-autoplay="${autoplay}" role="region" aria-label="${esc(d.heading || "Screenshot slideshow")}">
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

  /**
   * Interactive overlay transparency demonstration.
   * Modes:
   *  - "replica" (default fallback): built-in CSS replica, works with zero assets.
   *  - "crossfade": matched transparent/solid overlay captures per theme — the
   *    most accurate representation and the easiest to produce (two screenshots).
   *  - "layers": separate panel-background + transparent-foreground PNGs per theme.
   * All positioning/behavior is CMS-configurable; see docs/OVERLAY_DEMO_ASSETS.md.
   */
  demo(s) {
    const d = s.data || {};
    const mode = ["replica", "crossfade", "layers"].includes(d.mode) ? d.mode : "replica";
    const A = d.assets && typeof d.assets === "object" ? d.assets : {};
    // Asset values may be bare media IDs (from Studio) or full references.
    const asUrl = (v) => v ? mediaSrc(String(v).startsWith("media:") ? v : "media:" + v) : "";
    const pick = (theme, key) => {
      const t = A[theme] && A[theme][key];
      if (t) return asUrl(t);
      // light falls back to dark so a single asset set still works with the toggle
      if (theme === "light") return asUrl(A.dark && A.dark[key]);
      return "";
    };
    const attrs = [
      `data-mode="${mode}"`,
      d.background ? `data-bg="${esc(mediaSrc(d.background))}"` : "",
      `data-bgpos="${esc(d.bgPosition || "center")}"`,
      `data-theme="${esc(d.overlayTheme === "light" ? "light" : "dark")}"`,
      `data-width="${Math.max(160, Math.min(560, Number(d.overlayWidth) || 300))}"`,
      `data-align="${d.overlayAlign === "left" ? "left" : "right"}"`,
      `data-valign="${["top", "middle", "bottom"].includes(d.overlayValign) ? d.overlayValign : "top"}"`,
      `data-ox="${Math.max(0, Math.min(200, Number(d.offsetX ?? 18)))}"`,
      `data-oy="${Math.max(0, Math.min(200, Number(d.offsetY ?? 18)))}"`,
      `data-default="${Math.max(0, Math.min(100, d.defaultTransparency !== undefined ? Number(d.defaultTransparency) : 95))}"`,
      `data-scrollanim="${d.scrollAnim === false ? "0" : "1"}"`,
      `data-manual="${d.manualSlider === false ? "0" : "1"}"`,
      `data-replaybtn="${d.replayBtn === false ? "0" : "1"}"`,
      `data-themetoggle="${d.themeToggle === false ? "0" : "1"}"`,
      d.a11yText ? `aria-label="${esc(d.a11yText)}"` : `aria-label="Interactive overlay transparency demonstration"`,
    ];
    if (mode !== "replica") {
      const keys = mode === "crossfade" ? ["transparent", "solid"] : ["bg", "fg"];
      for (const theme of ["dark", "light"]) {
        for (const k of keys) {
          const url = pick(theme, k);
          if (url) attrs.push(`data-${theme}-${k}="${esc(url)}"`);
        }
      }
    }

    let stageInner;
    if (mode === "replica") {
      stageInner = `<div class="pw-demo-backdrop"${d.background ? ` style="background-image:url('${esc(mediaSrc(d.background))}');background-position:${esc(d.bgPosition || "center")}"` : ""}>
          ${d.background ? "" : '<span class="pw-demo-note">Illustrative backdrop — not a live game</span>'}
        </div>
        <div class="pw-demo-overlay" role="group" aria-label="${esc(d.a11yText || "Interactive overlay transparency demonstration")}">
          <div class="pdo-head"><img src="/assets/img/brand/favicon-64.png" alt="" width="18" height="18"><strong>PotatoWare</strong><span class="pdo-badge">Demo — not connected to a game</span></div>
          <div class="pdo-stats">
            <div><span>Player</span><strong>PPotatoChipss</strong></div>
            <div><span>SkyBlock level</span><strong>⭐ 487</strong></div>
            <div><span>Purse</span><strong>1,284,553,201 coins</strong></div>
            <div><span>Status</span><strong class="pdo-online">● Online — SkyBlock</strong></div>
          </div>
          <div class="pdo-bazaar"><span>ENCHANTED_GHAST_TEAR</span><strong>▲ 12,431 coins</strong></div>
        </div>`;
    } else {
      // Asset-driven: panel images are swapped by showcase.js on theme toggle.
      const keys = mode === "crossfade" ? ["transparent", "solid"] : ["bg", "fg"];
      const imgs = keys.map((k) => {
        const url = pick("dark", k);
        if (!url) return "";
        const cls = mode === "crossfade"
          ? (k === "solid" ? "pdp-img pdp-solid" : "pdp-img pdp-base")
          : (k === "bg" ? "pdp-img pdp-bgimg" : "pdp-img pdp-fgimg");
        return `<img class="${cls}" src="${esc(url)}" alt="" draggable="false">`;
      }).join("");
      stageInner = `<div class="pw-demo-backdrop"${d.background ? ` style="background-image:url('${esc(mediaSrc(d.background))}');background-position:${esc(d.bgPosition || "center")}"` : ""}>
          ${d.background ? "" : '<span class="pw-demo-note">Illustrative backdrop — not a live game</span>'}
        </div>
        <div class="pw-demo-panel" role="img" aria-label="${esc(d.a11yText || "Overlay demonstration")}">${imgs}</div>`;
    }

    return `<section class="band band-black showcase" id="overlay-demo">
  <div class="wrap-wide reveal">
    ${d.heading ? `<h2>${esc(d.heading)}</h2>` : ""}
    ${d.sub ? `<p class="sub">${esc(d.sub)}</p>` : ""}
    <div class="pw-demo" ${attrs.join(" ")}>
      <div class="pw-demo-stage">
        ${stageInner}
      </div>
      <div class="pw-demo-controls">
        ${d.manualSlider === false ? "" : `<label for="pdo-slider">Transparency</label>
        <input type="range" id="pdo-slider" min="0" max="100" value="${Math.max(0, Math.min(100, d.defaultTransparency !== undefined ? Number(d.defaultTransparency) : 95))}" aria-label="Overlay transparency percentage">
        <span class="pdo-pct" id="pdo-pct">${Math.max(0, Math.min(100, d.defaultTransparency !== undefined ? Number(d.defaultTransparency) : 95))}%</span>`}
        ${d.themeToggle === false ? "" : `<button class="pdo-theme" id="pdo-theme" aria-label="Toggle overlay theme">🌙</button>`}
        ${d.replayBtn === false ? "" : `<button class="pdo-reset" id="pdo-reset" aria-label="Replay scroll animation">↺ Replay</button>`}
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
    ${btn(d.ctaPrimaryLabel || "Download", d.ctaPrimaryHref || "/products/", "primary")}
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

/* ------------------------------------------------------- products catalog */

function categoryNames(content) {
  const map = {};
  for (const c of content.categories || []) map[c.slug] = c.name;
  return map;
}

export function renderCatalog(content) {
  const st = siteSettings(content);
  const catNames = categoryNames(content);
  const products = Object.values(content.products)
    .filter((p) => p.status === "published")
    .sort((a, b) => (b.data?.featuredOrder ?? 0) - (a.data?.featuredOrder ?? 0) || a.name.localeCompare(b.name));
  if (!products.length) return null; // no published products → static fallback

  const cats = [...new Set(products.map((p) => p.data.category).filter(Boolean))];
  const showFilters = cats.length >= 2;

  const cards = products.map((p) => {
    const d = p.data || {};
    const cover = d.icon ? mediaSrc(d.icon) : (Array.isArray(d.screenshots) && d.screenshots[0] ? mediaSrc(d.screenshots[0]) : "");
    const comingSoon = d.downloadStatus === "coming-soon";
    return `<div class="card cat-card reveal"${p.data.category ? ` data-cat="${esc(p.data.category)}"` : ""}>
      ${cover ? `<img class="cat-cover" src="${esc(cover)}" alt="${esc(p.name)}" loading="lazy">` : ""}
      <div class="row" style="margin-top:16px;gap:8px">
        ${d.label ? `<span class="badge">${esc(d.label)}</span>` : ""}
        ${p.data.category && catNames[p.data.category] ? `<span class="badge">${esc(catNames[p.data.category])}</span>` : ""}
      </div>
      <h3 style="margin-top:12px;font-size:1.25rem">${esc(p.name)}</h3>
      ${platformChips(d.platforms)}
      <p class="muted small" style="margin:10px 0 0">${esc(d.shortDescription || "")}</p>
      ${d.versionBadge ? `<p class="faint small" style="margin:8px 0 0">${esc(d.versionBadge)}</p>` : ""}
      <div class="row mt-2">
        <a class="btn primary sm" href="/products/${esc(p.slug)}/">View product</a>
        ${comingSoon
          ? `<span class="badge soon" title="First public release pending owner approval">Desktop — coming soon</span>`
          : (d.downloadHref ? `<a class="btn secondary sm" href="${esc(d.downloadHref)}">Download</a>` : "")}
      </div>
    </div>`;
  }).join("");

  const filters = showFilters ? `<div class="row cat-filters mt-3">
    <button class="badge cat-filter active" data-cat="">All</button>
    ${cats.map((c) => `<button class="badge cat-filter" data-cat="${esc(c)}">${esc(catNames[c] || c)}</button>`).join("")}
  </div>` : "";

  const body = `
${`<div class="wrap"><header class="page-head">
  <h1>Products</h1>
  <p class="sub">Free, independently built software. Every product page lists requirements, screenshots and download options.</p>
</header></div>`}
${filters ? `<div class="wrap">${filters}</div>` : ""}
<div class="wrap"><div class="grid cols-2 mt-3" id="cat-grid">
  ${cards}
</div></div>
<div style="height:64px"></div>
${showFilters ? `<script>(function(){document.querySelectorAll(".cat-filter").forEach(function(b){b.addEventListener("click",function(){document.querySelectorAll(".cat-filter").forEach(function(x){x.classList.toggle("active",x===b)});var c=b.dataset.cat;document.querySelectorAll("#cat-grid .cat-card").forEach(function(card){card.style.display=(!c||card.dataset.cat===c)?"":"none";});});});})();</script>` : ""}`;

  return layout({
    title: `Products — ${st.siteName || "PotatoWare"}`,
    desc: st.catalogDescription || "The PotatoWare software catalog: free, independently built applications.",
    path: "/products/",
    body,
    settings: st,
  });
}

/* ------------------------------------------------------------- product page */

export function renderProduct(product, releases = [], content) {
  const st = siteSettings(content);
  const d = product.data || {};
  const features = Array.isArray(d.featureGroups) ? d.featureGroups : [];
  const shots = (Array.isArray(d.screenshots) ? d.screenshots : []).filter(Boolean);
  const reqs = Array.isArray(d.requirements) ? d.requirements : [];
  const comingSoon = d.downloadStatus === "coming-soon";
  const catNames = categoryNames(content);

  // Screenshot gallery: animated slideshow when there are several shots.
  let galleryHtml = "";
  if (shots.length >= 3) {
    const interval = Math.max(2000, Number(d.galleryIntervalMs) || 5500);
    const fade = Math.max(150, Number(d.galleryFadeMs) || 900);
    galleryHtml = `<section class="band band-tight"><div class="wrap">
      <h2 style="margin-bottom:24px">Screenshots</h2>
      <div class="pw-slideshow" data-interval="${interval}" data-fade="${fade}" role="region" aria-label="${esc(product.name)} screenshots">
        <div class="pw-slides">${shots.map((s, i) => `
          <figure class="pw-slide${i === 0 ? " active" : ""}" data-i="${i}"><img src="${esc(mediaSrc(s))}" alt="${esc(product.name)} screenshot ${i + 1}" ${i === 0 ? "" : 'loading="lazy"'}></figure>`).join("")}</div>
        <button class="pw-nav pw-prev" aria-label="Previous slide">‹</button>
        <button class="pw-nav pw-next" aria-label="Next slide">›</button>
        <div class="pw-controls"><div class="pw-dots">${shots.map((_, i) => `<button class="pw-dot${i === 0 ? " active" : ""}" data-i="${i}" aria-label="Slide ${i + 1}"></button>`).join("")}</div><button class="pw-pause" aria-label="Pause slideshow">⏸</button></div>
      </div>
    </div></section>`;
  } else if (shots.length > 1) {
    galleryHtml = `<section class="band band-tight"><div class="wrap">
      <h2 style="margin-bottom:24px">Screenshots</h2>
      <div class="shots-grid">${shots.slice(1).map((s) => `<img class="shot" src="${esc(mediaSrc(s))}" alt="${esc(product.name)} screenshot" loading="lazy">`).join("")}</div>
    </div></section>`;
  }

  const relRows = releases.map((r) => `<tr><td><strong>${esc(r.version)}</strong></td><td>${esc(r.released_on)}</td><td>${esc(r.platform || "")}</td><td class="muted small">${esc(String(r.notes || "").slice(0, 160))}</td></tr>`).join("");

  const body = `
<div class="wrap"><div class="row page-head" style="flex-wrap:wrap;gap:32px">
  <div style="flex:1;min-width:300px">
    ${d.versionBadge ? `<span class="badge">${esc(d.versionBadge)}</span>` : ""}
    ${d.label ? `<span class="badge" style="margin-left:8px">${esc(d.label)}</span>` : ""}
    <h1 style="margin-top:14px;display:flex;align-items:center;gap:14px">
      ${d.icon ? `<img src="${esc(mediaSrc(d.icon))}" alt="" width="52" height="52" style="border-radius:12px">` : ""}
      ${esc(product.name)}
    </h1>
    ${d.promoHeadline ? `<p class="muted" style="margin-top:6px;font-size:1.05rem">${esc(d.promoHeadline)}</p>` : ""}
    <p class="muted" style="max-width:52ch">${esc(d.shortDescription || "")}</p>
    ${platformChips(d.platforms, "mt-1")}
    <div class="row mt-3">
      ${comingSoon
        ? `<span class="badge soon" title="First public release pending — no download link is published yet">Windows desktop — coming soon</span>`
        : (d.downloadHref ? btn(`Download for Windows`, d.downloadHref, "primary") : "")}
      ${(Array.isArray(d.platforms) && d.platforms.includes("web")) || d.webAppHref
        ? btn("Open web app", d.webAppHref || "#", "secondary") : ""}
      ${d.docsHref ? `<a class="link-arrow" href="${esc(d.docsHref)}">Documentation ›</a>` : ""}
    </div>
  </div>
  ${shots[0] && shots.length < 3 ? `<img class="shot" src="${esc(mediaSrc(shots[0]))}" alt="${esc(product.name)} screenshot" style="max-width:320px">` : ""}
</div></div>

${features.length ? `<section class="band band-tight"><div class="wrap">
  <div class="grid cols-2">${features.map((g) => `
    <div class="card reveal"><h3>${esc(g.title)}</h3><ul class="features small">
      ${(Array.isArray(g.items) ? g.items : []).map((i) => `<li>${esc(i)}</li>`).join("")}
    </ul></div>`).join("")}
  </div>
</div></section>` : ""}

${galleryHtml}

${relRows ? `<section class="band band-tight"><div class="wrap-narrow" id="releases">
  <h2 style="font-size:1.4rem;margin-bottom:16px">Releases</h2>
  <table><tr><th>Version</th><th>Date</th><th>Platform</th><th>Notes</th></tr>${relRows}</table>
</div></section>` : ""}

${(d.longDescription || reqs.length || d.installInstructions) ? `<section class="band band-tight"><div class="wrap-narrow">
  ${d.longDescription ? `<h2 style="font-size:1.4rem">About this product</h2><p class="muted">${esc(d.longDescription)}</p>` : ""}
  ${reqs.length ? `<h2 style="font-size:1.4rem;margin-top:28px">Requirements &amp; privacy</h2><div class="card small muted mt-2"><ul class="features" style="margin-bottom:0">${reqs.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>` : ""}
  ${d.installInstructions ? `<h2 style="font-size:1.4rem;margin-top:28px">Installation</h2><p class="muted small" style="white-space:pre-line">${esc(d.installInstructions)}</p>` : ""}
</div></section>` : ""}

${(d.supportHref || d.webAppHref) ? `<div class="wrap-narrow"><div class="notice mt-3 small">
  ${d.supportHref ? `Need help? <a href="${esc(d.supportHref)}">Support &amp; contact ›</a>` : ""}
  ${(Array.isArray(d.platforms) && d.platforms.includes("web")) || d.webAppHref ? `${d.supportHref ? "<br>" : ""}Prefer your browser? The web app runs the same dashboard with no install.` : ""}
</div></div>` : ""}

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