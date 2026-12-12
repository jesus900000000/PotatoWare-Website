/**
 * PotatoWare static site generator (Phase 3 premium redesign).
 *
 * Usage:  node site/build.mjs        (from the repository root)
 * Output: dist/  — deploy this folder to Cloudflare Pages.
 *
 * All pages share one layout; copy lives in this file so the whole site can
 * be reviewed and updated in a single place. No build dependencies.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const DOMAIN = "https://potatoware.com";
const SUPPORT_EMAIL = "potatochipsdeveloper@gmail.com";
const TURNSTILE_SITEKEY = process.env.PW_TURNSTILE_SITEKEY || "";

/* ------------------------------------------------------------------ layout */

// Unified navigation (Phase 5.1): Products is the single catalog + download hub.
const NAV = [
  ["Products", "/products/"],
  ["Docs", "/docs/"],
  ["Support", "/support/"],
  ["About", "/about/"],
];

// Content-hashed asset filenames: browsers/CDNs can cache aggressively without
// ever serving stale CSS/JS after a deploy (the Phase 3 brown/orange report was
// traced to cached legacy assets — hashed names make that impossible).
import crypto from "node:crypto";
function hashFile(rel) {
  const buf = fs.readFileSync(path.join(__dirname, rel));
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
}
const CSS_H = hashFile("site.css");
const JS_H = hashFile("site.js");

// Google AdSense publisher (issued 2026-12-12). The ca-pub ID is public by design:
// it appears in the verification meta tag and ads.txt. Ads stay DISABLED until
// Google approves the site — adsEnabled below is the master gate.
const ADSENSE_PUB = "ca-pub-3782229077625019";

// Runtime config (contact email + optional Turnstile site key baked at build time)
const configJs = `window.POTATOWARE_CONFIG = {
  adsEnabled: false,          // master feature flag — keep false until AdSense approval
  adsenseClient: "${ADSENSE_PUB}", // configured; inert while adsEnabled is false
  analyticsEnabled: false,    // no analytics before privacy review
  contactEmail: "${SUPPORT_EMAIL}",
  turnstileSiteKey: "${TURNSTILE_SITEKEY}",
  releasesRepo: "https://github.com/jesus900000000/PotatoWare-Releases",
};
`;
const CFG_H = crypto.createHash("sha256").update(configJs).digest("hex").slice(0, 8);

function layout({ title, desc, active = "", body, jsonLd = "" }) {
  const navLinks = NAV.map(([label, href]) =>
    `<a href="${href}"${active === label ? ' class="active"' : ""}>${label}</a>`).join("\n      ");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${DOMAIN}${active === "" ? "/" : ""}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="${DOMAIN}${active === "" ? "/" : ""}">
<meta property="og:image" content="${DOMAIN}/assets/img/brand/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/brand/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/img/brand/favicon-180.png">
<meta name="google-adsense-account" content="${ADSENSE_PUB}">
${process.env.PW_GOOGLE_VERIFY ? `<meta name="google-site-verification" content="${process.env.PW_GOOGLE_VERIFY}">\n` : ""}<link rel="stylesheet" href="/assets/css/site-${CSS_H}.css">
<script src="/assets/js/config-${CFG_H}.js"></script>
${jsonLd}
</head>
<body>
<nav class="nav"><div class="nav-inner">
  <a class="brand" href="/">
    <img src="/assets/img/brand/favicon-64.png" alt="PotatoWare logo" width="24" height="24">
    PotatoWare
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
  <p class="small muted" style="margin:6px 0 10px">PotatoWare uses essential local storage only. With your consent we may show relevant advertisements via Google AdSense.</p>
  <div class="row">
    <button class="btn primary sm" data-consent-accept>Accept</button>
    <button class="btn secondary sm" data-consent-decline>Decline</button>
    <a class="faint" href="/cookies/">Cookie preferences</a>
  </div>
</div>

<footer class="site-footer"><div class="wrap">
  <div class="footer-grid">
    <div>
      <h4>PotatoWare</h4>
      <p class="small muted" style="margin:0">Software, thoughtfully built. Free tools for gamers and tinkerers.</p>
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
  <div class="footer-note">
    PotatoWare is an independent project. Not affiliated with, endorsed by, or associated with Hypixel Inc., Mojang Studios, or Microsoft.
    “Minecraft” is a trademark of Mojang Synergies AB. HypixelStatTracker uses only the official public Hypixel API in accordance with its policies.
    © ${new Date().getFullYear()} PotatoWare.
  </div>
</div></footer>

<script src="/assets/js/site-${JS_H}.js"></script>
</body>
</html>
`;
}

const adSlot = (slot) =>
  `<div class="wrap"><div class="ad-slot" data-ad-slot="${slot}"><div class="ad-label">Advertisement</div><ins class="adsbygoogle" style="display:block" data-ad-client="ca-placeholder" data-ad-slot="${slot}" data-full-width-responsive="true"></ins></div></div>`;

const pageHead = (title, sub) => `
<div class="wrap"><header class="page-head">
  <h1>${title}</h1>
  ${sub ? `<p class="sub">${sub}</p>` : ""}
</header></div>`;

/* ------------------------------------------------------------------- pages */

const home = layout({
  title: "PotatoWare — Software, thoughtfully built.",
  desc: "PotatoWare builds free, lightweight, privacy-respecting software. Home of HypixelStatTracker — a desktop and web companion for Hypixel statistics.",
  jsonLd: `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"PotatoWare","url":"${DOMAIN}/","logo":"${DOMAIN}/assets/img/brand/favicon-512.png","email":"${SUPPORT_EMAIL}"}</script>`,
  body: `
<section class="hero">
  <span class="hero-eyebrow">PotatoWare</span>
  <h1>Software, thoughtfully built.</h1>
  <p class="sub">Free, lightweight applications that respect your privacy. No accounts. No bloat. No ads inside our apps.</p>
  <div class="hero-cta">
    <a class="btn primary" href="/products/hypixelstattracker/">Get HypixelStatTracker</a>
    <a class="btn secondary" href="/products/">Explore products</a>
  </div>
  <div class="hero-img reveal">
    <div class="frame">
      <div class="frame-bar"><i></i><i></i><i></i></div>
      <img src="/assets/img/hst-dashboard-dark.png" alt="HypixelStatTracker — player dashboard with 3D model, SkyBlock progression and market analytics" width="1296" height="808">
    </div>
  </div>
</section>

<section class="band band-gray showcase">
  <div class="wrap reveal">
    <h2>HypixelStatTracker.</h2>
    <p class="sub">Every player statistic. Every SkyBlock profile. Live market prices — on one dashboard.</p>
    <div class="actions">
      <a class="btn primary sm" href="/products/hypixelstattracker/">Learn more</a>
      <a class="link-arrow" href="https://hypixel.potatoware.com">Open web app ›</a>
      <a class="link-arrow" href="/download/">Download for Windows ›</a>
    </div>
  </div>
  <div class="showcase-img reveal">
    <img src="/assets/img/hst-dashboard-light.png" alt="HypixelStatTracker light-mode dashboard" width="1296" height="808">
  </div>
</section>

${adSlot("home-mid")}

<section class="band band-black showcase">
  <div class="wrap-wide reveal">
    <h2>Stays with you in&nbsp;game.</h2>
    <p class="sub">A transparent companion overlay — player stats and market prices, one keypress away. Click-through. Never touches the game itself.</p>
    <div class="overlay-showcase">
      <div class="frame">
        <div class="frame-bar"><i></i><i></i><i></i></div>
        <img src="/assets/img/hst-overlay.png" alt="HypixelStatTracker companion overlay — player lookup and Bazaar widgets at full transparency" width="400" height="600">
      </div>
      <div class="overlay-copy">
        <h3>True transparency. Zero interference.</h3>
        <p>Adjustable background transparency, compact gaming mode, customizable widgets and a global hotkey — designed to idle quietly beside your game.</p>
        <div class="actions" style="justify-content:flex-start">
          <a class="link-arrow" href="/products/hypixelstattracker/">Learn more ›</a>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="band band-gray showcase">
  <div class="wrap reveal">
    <h2>Market intelligence.</h2>
    <p class="sub">Live Bazaar and Auction House analytics with tracked price history, watchlists and net-worth estimates.</p>
    <div class="actions">
      <a class="link-arrow" href="/products/hypixelstattracker/">Learn more ›</a>
    </div>
  </div>
  <div class="showcase-img reveal">
    <img src="/assets/img/hst-market.png" alt="HypixelStatTracker market analytics — Bazaar price charts and watchlist">
  </div>
</section>

<section class="band band-tight">
  <div class="wrap reveal">
    <div class="principles">
      <div class="principle">
        <h3>Free means free.</h3>
        <p>Core functionality is never paywalled — and never carries ads inside the apps.</p>
      </div>
      <div class="principle">
        <h3>Privacy by default.</h3>
        <p>No accounts, no tracking. Your data stays on your device.</p>
      </div>
      <div class="principle">
        <h3>Runs alongside you.</h3>
        <p>Built to idle quietly next to your games, not compete with them.</p>
      </div>
    </div>
  </div>
</section>

<section class="final-cta reveal">
  <h2>Get started.</h2>
  <p>HypixelStatTracker is free — on desktop and in your browser.</p>
  <div class="hero-cta">
    <a class="btn primary" href="/download/">Download</a>
    <a class="btn secondary" style="color:#f5f5f7;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,0.3)" href="https://hypixel.potatoware.com">Open web app</a>
  </div>
</section>
`,
});

const products = layout({
  title: "Products — PotatoWare",
  desc: "The PotatoWare software catalog: HypixelStatTracker and upcoming independent applications.",
  active: "Products",
  body: `
${pageHead("Product catalog", "Free, independently built software. Every product page lists requirements, screenshots and download links.")}
<div class="wrap"><div class="grid cols-2 mt-3">
  <div class="card reveal">
    <span class="badge">Available now</span>
    <h3 style="margin-top:12px;font-size:1.2rem">HypixelStatTracker</h3>
    <p class="muted small">Hypixel statistics &amp; SkyBlock analytics for Windows desktop and the web, with a transparent gaming companion overlay.</p>
    <img class="shot mt-1" src="/assets/img/hst-dashboard-dark.png" alt="HypixelStatTracker dark dashboard">
    <div class="row mt-2">
      <a class="btn primary sm" href="/products/hypixelstattracker/">Product page</a>
      <a class="btn secondary sm" href="/download/">Download</a>
    </div>
  </div>
  <div class="card reveal" style="opacity:0.75">
    <span class="badge soon">In development</span>
    <h3 style="margin-top:12px;font-size:1.2rem">More PotatoWare tools</h3>
    <p class="muted small">We are working on additional lightweight utilities. Nothing is announced until it is ready — no vaporware, no fake timelines.</p>
    <div class="notice mt-2 small">Want a specific tool? <a href="/support/">Tell us</a> what would earn a spot in the catalog.</div>
  </div>
</div></div>

${adSlot("products-mid")}
`,
});

const hstProduct = layout({
  title: "HypixelStatTracker — PotatoWare",
  desc: "HypixelStatTracker: free Hypixel statistics and SkyBlock analytics for Windows and web, with a lightweight companion overlay. Unofficial project.",
  active: "Products",
  jsonLd: `<script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"HypixelStatTracker","applicationCategory":"GameApplication","operatingSystem":"Windows 10, Windows 11","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"url":"${DOMAIN}/products/hypixelstattracker/","downloadUrl":"https://downloads.potatoware.com/"}</script>`,
  body: `
<div class="wrap"><div class="row page-head" style="flex-wrap:wrap;gap:32px">
  <div style="flex:1;min-width:300px">
    <span class="badge">v1.7.0 · Windows &amp; Web · Free</span>
    <h1 style="margin-top:14px">HypixelStatTracker</h1>
    <p class="muted" style="max-width:52ch">Look up any player's Hypixel statistics, explore a full SkyBlock progression dashboard, analyze live Bazaar prices with tracked history — and keep a transparent companion overlay one keypress away while you play.</p>
    <div class="row mt-3">
      <a class="btn primary" href="/download/">Download for Windows</a>
      <a class="btn secondary" href="https://hypixel.potatoware.com">Open web app</a>
    </div>
  </div>
  <img class="shot" src="/assets/img/hst-overlay.png" alt="Companion overlay at full transparency over the desktop" style="max-width:300px">
</div></div>

<section class="band band-tight"><div class="wrap">
  <div class="grid cols-2">
    <div class="card reveal"><h3>📊 Deep analytics</h3><ul class="features small">
      <li>19 routes, 14 dedicated SkyBlock sections</li>
      <li>Skills, Dungeons, Slayer, Mining, Farming, Fishing</li>
      <li>Inventory NBT decoding with item inspection</li>
      <li>Pets, collections, minions, museum, accessories</li>
    </ul></div>
    <div class="card reveal"><h3>🛒 Market intelligence</h3><ul class="features small">
      <li>Live Bazaar analytics with historical charts</li>
      <li>Auction House data &amp; fire sales</li>
      <li>Watchlists, favorites, net-worth estimates</li>
    </ul></div>
    <div class="card reveal"><h3>🎮 Companion overlay</h3><ul class="features small">
      <li>True per-pixel transparency gaming overlay</li>
      <li>Global hotkey (default F8), click-through, compact mode</li>
      <li>Customizable widgets; never touches the game itself</li>
    </ul></div>
    <div class="card reveal"><h3>🖥️ Desktop + web parity</h3><ul class="features small">
      <li>Standalone Windows app — no Node.js needed</li>
      <li>Automatic updates, portable executable option</li>
      <li>Responsive web version with the same design</li>
    </ul></div>
  </div>
</div></section>

<section class="band band-tight"><div class="wrap">
  <h2 style="margin-bottom:24px">Screenshots</h2>
  <div class="shots-grid">
    <img class="shot" src="/assets/img/hst-dashboard-light.png" alt="Player-centric dashboard (light)">
    <img class="shot" src="/assets/img/hst-market.png" alt="Market analytics">
    <img class="shot" src="/assets/img/hst-compact.png" alt="Compact overlay mode">
    <img class="shot" src="/assets/img/hst-dashboard-dark.png" alt="Dashboard (dark)">
  </div>
</div></section>

${adSlot("product-mid")}

<section class="band band-tight"><div class="wrap-narrow">
  <h2>Requirements &amp; privacy</h2>
  <div class="card small muted mt-2">
    <p style="margin-top:0"><strong>Windows:</strong> Windows 10/11 x64. The installer is self-contained; the app runs its local data service automatically and stores everything under %APPDATA%.</p>
    <p><strong>Web:</strong> any modern browser.</p>
    <p style="margin-bottom:0"><strong>Privacy:</strong> no accounts, no tracking. Player lookups go through official public APIs; the desktop app keeps all personal data (favorites, watchlists, settings) on your device.</p>
  </div>
  <div class="notice mt-3">HypixelStatTracker is an unofficial project, not affiliated with Hypixel Inc., Mojang Studios or Microsoft. It uses only the official public Hypixel API and respects its policies, rate limits and player privacy settings.</div>
</div></section>
`,
});

// Download hub — kept as a stable URL (footer + legacy links) but no longer a
// primary nav item. Honest availability: the first public desktop release has
// not been published yet, so no direct installer links are shown.
const download = layout({
  title: "Download — PotatoWare",
  desc: "Get HypixelStatTracker — Windows desktop application and web app. Free, no account required.",
  active: "Products",
  body: `
${pageHead("Download", 'HypixelStatTracker <strong>v1.7.0</strong> — free, no account required.')}
<div class="wrap"><div class="grid cols-2 mt-3">
  <div class="card reveal">
    <h3 style="margin-top:0">Windows desktop</h3>
    <p class="small muted">Installer + portable executable for Windows 10/11 (x64), with checksums and automatic updates.</p>
    <span class="badge soon" title="First public release pending — no download link is published yet">First public release coming soon</span>
    <p class="small muted mt-2" style="margin-bottom:0">The first public desktop release is awaiting final approval. No broken links are posted while that is pending.</p>
  </div>
  <div class="card reveal">
    <h3 style="margin-top:0">Web app — available now</h3>
    <p class="small muted">The same dashboard in your browser. No install, no account.</p>
    <a class="btn primary" href="https://hypixel.potatoware.com">Open the web app</a>
  </div>
</div></div>

<div class="wrap"><div class="notice mt-3 small">
  <strong>Integrity:</strong> every release publishes SHA-256 checksums alongside the files, and the desktop app verifies updates automatically.
  Builds are currently unsigned — Windows SmartScreen may ask for confirmation on first run. Code signing is under evaluation.
</div></div>

<section class="band band-tight"><div class="wrap-narrow">
  <h2 style="font-size:1.3rem">Automatic updates</h2>
  <p class="muted small">The installed app checks for updates and offers them in <em>Settings → About</em>. Your favorites, watchlists, goals and settings survive every upgrade.</p>
  <h2 style="font-size:1.3rem;margin-top:32px">Release feed</h2>
  <p class="small"><a href="https://github.com/jesus900000000/PotatoWare-Releases/releases">Browse the release history on GitHub →</a></p>
</div></section>

${adSlot("download-mid")}
`,
});

const releaseNotes = layout({
  title: "Release notes — PotatoWare",
  desc: "HypixelStatTracker release history and changelog.",
  active: "Download",
  body: `
${pageHead("Release notes", "HypixelStatTracker version history. Full details live in the repository's development report.")}
<div class="wrap-narrow">
  <div class="card mt-2 reveal">
    <span class="badge">v1.7.0 · latest</span>
    <h3 style="margin-top:10px">Production deployment &amp; automatic updates</h3>
    <ul class="features small muted">
      <li>Hosted backend at api.potatoware.com with server-side caching and rate limiting</li>
      <li>Automatic desktop updates via a public, checksum-verified release channel</li>
      <li>PotatoWare brand website and download infrastructure</li>
    </ul>
  </div>
  <div class="card mt-2 reveal">
    <span class="badge soon">v1.6.0</span>
    <h3 style="margin-top:10px">Dynamic gaming companion</h3>
    <ul class="features small muted">
      <li>True per-pixel overlay transparency (0% solid → 100% background-free)</li>
      <li>Reliable global hotkey: F8 default, honest registration status, in-overlay Test</li>
      <li>Honest player presence — online / offline / unavailable, never guessed</li>
      <li>Customizable overlay widgets and compact gaming mode</li>
    </ul>
  </div>
  <div class="card mt-2 reveal">
    <span class="badge soon">v1.5.x</span>
    <h3 style="margin-top:10px">Refinement series</h3>
    <ul class="features small muted">
      <li>v1.5.3 — visual polish, overlay settings popover &amp; theme control</li>
      <li>v1.5.2 — player-centric dashboard redesign</li>
      <li>v1.5.1 — frameless themed window, in-overlay transparency slider</li>
      <li>v1.5.0 — top-bar player selector, overlay minimize/shortcut, persistence fixes</li>
    </ul>
  </div>
  <p class="mt-2"><a href="https://github.com/jesus900000000/PotatoWare-Releases/releases">Full release feed →</a></p>
</div>
`,
});

const about = layout({
  title: "About — PotatoWare",
  desc: "PotatoWare is an independent software project building free, lightweight, privacy-respecting applications.",
  active: "About",
  body: `
${pageHead("About PotatoWare")}
<div class="wrap-narrow">
  <div class="card mt-2" style="max-width:720px">
    <p>PotatoWare is an independent software publishing project. We build small, fast, free applications that solve real problems for gamers and tinkerers — without accounts, tracking, or enshittification.</p>
    <p>Our first product, <a href="/products/hypixelstattracker/">HypixelStatTracker</a>, started as a personal tool for tracking Hypixel statistics and grew into a full desktop + web platform with a gaming companion overlay.</p>
    <h3 style="margin-top:24px">Principles</h3>
    <ul class="features small">
      <li><strong>Free means free.</strong> Core functionality is never paywalled or gated behind ads inside the apps.</li>
      <li><strong>Privacy by default.</strong> No accounts. Personal data stays on your device.</li>
      <li><strong>Policy-respecting.</strong> We use official public APIs and follow every platform's rules — including Hypixel's.</li>
      <li><strong>Lightweight.</strong> Software should run alongside what you already run, not instead of it.</li>
    </ul>
    <p class="faint" style="margin-bottom:0">PotatoWare is an independent project and is not affiliated with Hypixel Inc., Mojang Studios, or Microsoft. “Minecraft” is a trademark of Mojang Synergies AB.</p>
  </div>
</div>
`,
});

const docs = layout({
  title: "Documentation — PotatoWare",
  desc: "Documentation for HypixelStatTracker: setup, the companion overlay, API configuration, and troubleshooting.",
  active: "Docs",
  body: `
${pageHead("Documentation", "Guides for HypixelStatTracker. The authoritative versions live in the project repository and ship with every release.")}
<div class="wrap"><div class="grid cols-2 mt-3">
  <div class="card reveal"><h3 style="margin-top:0">Getting started</h3>
    <ul class="features small">
      <li><a href="/download/">Install the desktop app</a> or use the web version</li>
      <li>Select a player from the top bar — that's it</li>
      <li>Demo mode works without any configuration</li>
    </ul>
  </div>
  <div class="card reveal"><h3 style="margin-top:0">Companion overlay</h3>
    <ul class="features small">
      <li>Enable it in Settings → Companion Overlay (off by default)</li>
      <li>Toggle with the global hotkey (default F8) — testable in ⚙ → Test</li>
      <li>Adjust transparency, theme, widgets and compact mode live</li>
    </ul>
  </div>
  <div class="card reveal"><h3 style="margin-top:0">Live data &amp; API keys</h3>
    <ul class="features small">
      <li>The desktop app works out of the box in demo/preview mode</li>
      <li>Site operators configure the Hypixel API key server-side only</li>
      <li>See the repository's HYPIXEL_API_SETUP.md for details</li>
    </ul>
  </div>
  <div class="card reveal"><h3 style="margin-top:0">Troubleshooting</h3>
    <ul class="features small">
      <li>Shortcut not working? Use ⚙ → Test and pick another combo</li>
      <li>Overlay invisible in exclusive fullscreen — use windowed/borderless (OS limitation)</li>
      <li>Data lives in %APPDATA%\\HypixelStatTracker and survives upgrades</li>
    </ul>
  </div>
</div></div>

<div class="wrap"><p class="small muted mt-3">README, overlay guide, security &amp; compliance notes, and the competitive analysis are maintained alongside the source. Ask on <a href="/support/">support</a> if you want a topic documented here.</p></div>

${adSlot("docs-mid")}
`,
});

const faq = layout({
  title: "FAQ — PotatoWare",
  desc: "Frequently asked questions about PotatoWare and HypixelStatTracker.",
  body: `
${pageHead("FAQ")}
<div class="wrap-narrow">
  <div class="card mt-2">
    <h3 style="margin-top:0">Is HypixelStatTracker affiliated with Hypixel?</h3>
    <p class="muted small">No. It is an independent, unofficial project. It uses only the official public Hypixel API and respects its policies, rate limits, and player privacy settings.</p>
    <h3>Does it cost anything?</h3>
    <p class="muted small">No. All core functionality is free — on desktop and web. We never gate raw API information behind a paywall.</p>
    <h3>Do I need an account or an API key?</h3>
    <p class="muted small">No accounts, ever. The desktop app runs in demo/preview mode out of the box; live data is provided through our configured backend where available.</p>
    <h3>What data do you collect?</h3>
    <p class="muted small">By default: none. The apps store favorites, watchlists and settings locally on your device. See the <a href="/privacy/">privacy policy</a>.</p>
    <h3>Are there ads?</h3>
    <p class="muted small">Never inside the desktop application or gaming overlay. Website advertising is planned but disabled until provider approvals and consent requirements are met.</p>
    <h3>Will the overlay get me banned?</h3>
    <p class="muted small">The overlay is a separate informational window — it never injects into, reads, or modifies Minecraft, which keeps it within Hypixel's allowed-modification rules. As always, nothing is officially endorsed by Hypixel.</p>
    <h3 style="margin-bottom:0">Which platforms are supported?</h3>
    <p class="muted small" style="margin-bottom:0">Windows 10/11 for the desktop app (installer + portable), and any modern browser for the web version. Linux/macOS support is not currently available.</p>
  </div>
</div>
`,
});

const contactForm = `
<form class="contact-form" id="contact-form" novalidate>
  <div>
    <label for="cf-name">Name</label>
    <input id="cf-name" name="name" type="text" maxlength="80" required autocomplete="name">
  </div>
  <div>
    <label for="cf-email">Email</label>
    <input id="cf-email" name="email" type="email" maxlength="120" required autocomplete="email">
  </div>
  <div class="row" style="gap:14px;flex-wrap:wrap">
    <div style="flex:1;min-width:200px">
      <label for="cf-subject">Subject</label>
      <input id="cf-subject" name="subject" type="text" maxlength="120" required>
    </div>
    <div style="flex:1;min-width:200px">
      <label for="cf-product">Product</label>
      <select id="cf-product" name="product">
        <option value="general">General</option>
        <option value="hypixelstattracker">HypixelStatTracker</option>
        <option value="website">Website</option>
      </select>
    </div>
  </div>
  <div>
    <label for="cf-message">Message</label>
    <textarea id="cf-message" name="message" maxlength="2000" required></textarea>
  </div>
  <div class="hp-field" aria-hidden="true">
    <label for="cf-website">Leave this field empty</label>
    <input id="cf-website" name="website" type="text" tabindex="-1" autocomplete="off">
  </div>
  <div id="cf-turnstile"></div>
  <div class="row">
    <button class="btn primary sm" type="submit">Send message</button>
    <span class="form-status" id="cf-status" role="status" aria-live="polite"></span>
  </div>
</form>`;

const support = layout({
  title: "Support — PotatoWare",
  desc: "Get help with PotatoWare products: documentation, known limitations, GitHub issues, and contact.",
  active: "Support",
  body: `
${pageHead("Support", "Two ways to reach us — pick whichever fits.")}
<div class="wrap"><div class="grid cols-2 mt-3">
  <div class="card reveal">
    <h3 style="margin-top:0">GitHub Issues</h3>
    <p class="small muted">Bug reports, feature requests, technical problems and public troubleshooting.</p>
    <p><a href="https://github.com/jesus900000000/PotatoWare-Releases/issues">Open an issue on GitHub →</a></p>
    <h3 style="margin-top:24px">Before you ask</h3>
    <ul class="features small">
      <li>Check the <a href="/faq/">FAQ</a> and <a href="/docs/">documentation</a></li>
      <li>Overlay/shortcut issues: use ⚙ → Test in the overlay</li>
      <li>Exclusive fullscreen blocks overlays — a Windows limitation, not a bug</li>
    </ul>
  </div>
  <div class="card reveal">
    <h3 style="margin-top:0">Email us</h3>
    <p class="small muted">Private inquiries, general questions and anything sensitive. We reply within a few days.</p>
    <p class="small"><a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>
  </div>
</div></div>

<section class="band band-tight"><div class="wrap">
  <h2 style="font-size:1.4rem;margin-bottom:20px">Send a message</h2>
  ${contactForm}
</div></section>

<section class="band band-tight"><div class="wrap-narrow">
  <h2 style="font-size:1.4rem;margin-bottom:20px">Known limitations</h2>
  <div class="card small muted">
    <ul class="features" style="margin-bottom:0">
      <li>Global hotkeys and overlays do not work in exclusive-fullscreen games (OS limitation) — use windowed or borderless mode.</li>
      <li>Desktop builds are currently unsigned; SmartScreen may prompt on first run.</li>
      <li>Some player data is unavailable when players restrict their Hypixel privacy settings — the app says so explicitly instead of guessing.</li>
    </ul>
  </div>
</div></section>
`,
});

const legalDraft = (name, bodyHtml) => layout({
  title: `${name} — PotatoWare`,
  desc: `PotatoWare ${name.toLowerCase()}.`,
  body: `<div class="wrap-narrow">${pageHead(name)}<span class="draft-flag" style="margin-left:24px">DRAFT — pending owner review before public enforcement</span>${bodyHtml}</div>`,
});

const privacy = legalDraft("Privacy Policy", `
<div class="card mt-2" style="max-width:760px">
  <p class="small muted"><em>This is a draft describing current and planned data practices. It will be reviewed by the project owner before being treated as the operative policy.</em></p>
  <h3>Who we are</h3>
  <p class="small muted">PotatoWare (“we”) builds independent software including HypixelStatTracker. Contact: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
  <h3>Desktop application</h3>
  <p class="small muted">The desktop app stores favorites, watchlists, goals, settings and cached market history locally on your device (%APPDATA%). It contains no advertising and sends no analytics. Player lookups are proxied through the configured backend, which caches public API responses and does not store personal profiles beyond short-lived cache entries.</p>
  <h3>Website</h3>
  <p class="small muted">The website uses essential local storage (theme preference) only. No analytics or advertising scripts run unless explicitly enabled after the required approvals — and, for advertising, your consent via the cookie banner. The contact form transmits the information you type (name, email, message) solely to deliver your message; submissions are rate-limited and not used for any other purpose.</p>
  <h3>Advertising (planned)</h3>
  <p class="small muted">If website advertising is ever enabled, it may involve Google AdSense, which uses cookies for ad delivery and measurement. A consent mechanism will gate this where required, and ads.txt will list authorized sellers. Advertising will never run inside the desktop application or overlay.</p>
  <h3>Your rights</h3>
  <p class="small muted">Because we collect no personal data by default, there is typically nothing to export or delete server-side. Contact-form submissions are deleted once your inquiry is resolved. Local app data can be cleared anytime from Settings or by deleting the app's data folder.</p>
  <h3 style="margin-bottom:0">Changes</h3>
  <p class="small muted" style="margin-bottom:0">Material changes to this policy will be announced on the site and in release notes.</p>
</div>
`);

const terms = legalDraft("Terms of Use", `
<div class="card mt-2" style="max-width:760px">
  <p class="small muted"><em>Draft — pending owner review before public enforcement.</em></p>
  <h3>The software</h3>
  <p class="small muted">PotatoWare applications are provided free of charge, “as is”, without warranties of any kind. They are independent tools and are not affiliated with, endorsed by, or associated with Hypixel Inc., Mojang Studios, or Microsoft.</p>
  <h3>Fair use</h3>
  <p class="small muted">Do not abuse hosted services (no scraping, no circumventing rate limits, no reselling API access). Automated access that exceeds reasonable personal-use volumes may be blocked. The contact form is for legitimate inquiries only; abusive submissions are rate-limited and refused.</p>
  <h3>Third-party data</h3>
  <p class="small muted">Statistics shown belong to their respective owners and come from public APIs subject to those providers' terms. Player privacy settings are respected: unavailable data is reported as unavailable.</p>
  <h3 style="margin-bottom:0">Liability</h3>
  <p class="small muted" style="margin-bottom:0">To the maximum extent permitted by law, the project owner is not liable for damages arising from use of the software or website.</p>
</div>
`);

const cookies = layout({
  title: "Cookie preferences — PotatoWare",
  desc: "Manage cookie and consent preferences for the PotatoWare website.",
  body: `
${pageHead("Cookie preferences")}
<div class="wrap-narrow">
  <div class="card mt-2" style="max-width:640px">
    <h3 style="margin-top:0">What we store</h3>
    <table>
      <tr><th>Purpose</th><th>Storage</th><th>Required?</th></tr>
      <tr><td>Theme (light/dark)</td><td><code>pw-theme</code> (local storage, your device)</td><td>Essential</td></tr>
      <tr><td>Consent choice</td><td><code>pw-consent</code> (local storage, your device)</td><td>Essential</td></tr>
      <tr><td>Advertising</td><td>Google AdSense cookies — only after approval + your consent</td><td>Optional</td></tr>
    </table>
    <h3 style="margin-top:24px">Your choice</h3>
    <div class="col">
      <label class="row small"><input type="radio" name="pw-consent-choice" value="accepted"> Accept advertising cookies (once advertising is enabled)</label>
      <label class="row small"><input type="radio" name="pw-consent-choice" value="declined"> Decline advertising cookies</label>
      <div class="row"><button class="btn primary sm" data-pref-save>Save preference</button><span id="pref-saved" class="faint small"></span></div>
    </div>
    <p class="faint small" style="margin-bottom:0">Advertising is currently disabled site-wide. See the <a href="/privacy/">privacy policy</a>.</p>
  </div>
</div>
`,
});

/* ------------------------------------------------------------------ output */

const PAGES = {
  "index.html": home,
  "products/index.html": products,
  "products/hypixelstattracker/index.html": hstProduct,
  "download/index.html": download,
  "release-notes/index.html": releaseNotes,
  "about/index.html": about,
  "docs/index.html": docs,
  "faq/index.html": faq,
  "support/index.html": support,
  "privacy/index.html": privacy,
  "terms/index.html": terms,
  "cookies/index.html": cookies,
};

fs.rmSync(DIST, { recursive: true, force: true });
for (const [rel, html] of Object.entries(PAGES)) {
  const out = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

// Static assets
fs.cpSync(path.join(ROOT, "assets", "img"), path.join(DIST, "assets", "img"), { recursive: true });
fs.mkdirSync(path.join(DIST, "assets", "css"), { recursive: true });
fs.mkdirSync(path.join(DIST, "assets", "js"), { recursive: true });
fs.copyFileSync(path.join(__dirname, "site.css"), path.join(DIST, "assets", "css", `site-${CSS_H}.css`));
fs.copyFileSync(path.join(__dirname, "site.js"), path.join(DIST, "assets", "js", `site-${JS_H}.js`));

// Stable (unhashed) aliases — the CMS renderer in functions/lib/render.js links
// these fixed URLs so server-rendered pages never depend on build-time hashes.
// They are served with a short cache TTL (_headers below), so updates propagate
// within a minute while still being edge-cached.
fs.copyFileSync(path.join(__dirname, "site.css"), path.join(DIST, "assets", "css", "site.css"));
fs.copyFileSync(path.join(__dirname, "site.js"), path.join(DIST, "assets", "js", "site.js"));
fs.copyFileSync(path.join(__dirname, "showcase.js"), path.join(DIST, "assets", "js", "showcase.js"));

fs.writeFileSync(path.join(DIST, "assets", "js", `config-${CFG_H}.js`), configJs);
fs.writeFileSync(path.join(DIST, "assets", "js", "config.js"), configJs);

// Cloudflare Pages Functions (contact form, auth, admin API, CMS middleware)
const fnSrc = path.join(ROOT, "functions");
if (fs.existsSync(fnSrc)) {
  fs.cpSync(fnSrc, path.join(DIST, "functions"), { recursive: true });
}

// PotatoWare Studio admin shell — the SPA source lives in site/admin.html and is
// embedded as a JS module so functions/admin/index.js can serve it. Generated
// into BOTH the source functions dir (for local dev builds) and dist.
const adminHtmlPath = path.join(__dirname, "admin.html");
if (fs.existsSync(adminHtmlPath)) {
  const adminHtml = fs.readFileSync(adminHtmlPath, "utf8");
  const moduleSrc = `export const ADMIN_HTML = ${JSON.stringify(adminHtml)};\n`;
  for (const dir of [path.join(ROOT, "functions", "admin"), path.join(DIST, "functions", "admin")]) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "shell.js"), moduleSrc);
  }
}

// Legacy URL compatibility: /downloads/ (and a couple of common variants) fold
// into the unified Products catalog. downloads.potatoware.com and all direct
// release/update-feed URLs are untouched.
fs.writeFileSync(path.join(DIST, "_redirects"),
  `/downloads/ /products/ 301!\n`);

// ads.txt — authorized-sellers declaration for the issued publisher ID.
// Listing the entry does NOT enable ads; ad delivery stays gated by adsEnabled.
fs.writeFileSync(path.join(DIST, "ads.txt"),
  `# PotatoWare ads.txt — authorized sellers only.\ngoogle.com, ${ADSENSE_PUB.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`);

// robots + sitemap
const urls = Object.keys(PAGES).map((p) => (p === "index.html" ? "/" : "/" + p));
fs.writeFileSync(path.join(DIST, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${DOMAIN}/sitemap.xml\n`);
fs.writeFileSync(path.join(DIST, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${DOMAIN}${u}</loc></url>`).join("\n") + `\n</urlset>\n`);

// Cloudflare Pages security headers (moderate — documented in the deployment guide;
// revisit CSP when AdSense is enabled, since it requires additional script origins).
fs.writeFileSync(path.join(DIST, "_headers"), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: SAMEORIGIN

/assets/css/site.css
  Cache-Control: public, max-age=60, stale-while-revalidate=300

/assets/js/site.js
  Cache-Control: public, max-age=60, stale-while-revalidate=300

/assets/js/showcase.js
  Cache-Control: public, max-age=60, stale-while-revalidate=300

/assets/js/config.js
  Cache-Control: public, max-age=60, stale-while-revalidate=300

/admin/*
  X-Robots-Tag: noindex, nofollow
`);

console.log(`Built ${Object.keys(PAGES).length} pages + assets into dist/`);