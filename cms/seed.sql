-- PotatoWare Studio — initial content migration (Phase 5)
-- Mirrors the approved Phase 4 static site so the CMS takes over without visual change.
-- Apply: npx wrangler d1 execute potatoware-cms --remote --file=cms/seed.sql
-- WARNING: this is a one-time migration. Re-running it resets homepage sections
-- and seeded pages/releases back to their initial state.

-- ---------------------------------------------------------------- settings
INSERT OR REPLACE INTO settings (key, value) VALUES ('site', '{
  "siteName": "PotatoWare",
  "contactEmail": "potatochipsdeveloper@gmail.com",
  "adminEmails": ["potatochipsdeveloper@gmail.com"],
  "homeDescription": "PotatoWare builds free, lightweight, privacy-respecting software. Home of HypixelStatTracker — a desktop and web companion for Hypixel statistics.",
  "catalogDescription": "The PotatoWare software catalog: free, independently built applications with downloads, screenshots and requirements.",
  "footerTagline": "Software, thoughtfully built. Free tools for gamers and tinkerers.",
  "nav": [["Products","/products/"],["Docs","/docs/"],["Support","/support/"],["About","/about/"]]
}');

-- ---------------------------------------------------------------- categories
INSERT OR REPLACE INTO categories (slug, name, description, sort_order) VALUES ('gaming', 'Gaming', 'Games, gaming tools and companions.', 0);

-- ------------------------------------------------------- homepage sections
DELETE FROM homepage_sections; -- deterministic ordering on every seed run

INSERT INTO homepage_sections (type, data, sort_order, visible) VALUES
('hero', '{
  "eyebrow": "PotatoWare",
  "headline": "Software, thoughtfully built.",
  "sub": "Free, lightweight applications that respect your privacy. No accounts. No bloat. No ads inside our apps.",
  "ctaPrimaryLabel": "Get HypixelStatTracker",
  "ctaPrimaryHref": "/products/hypixelstattracker/",
  "ctaSecondaryLabel": "Explore products",
  "ctaSecondaryHref": "/products/",
  "image": "/assets/img/hst-dashboard-dark.png",
  "imageAlt": "HypixelStatTracker — player dashboard with 3D model, SkyBlock progression and market analytics"
}', 0, 1),

('featured', '{
  "heading": "HypixelStatTracker.",
  "sub": "Every player statistic. Every SkyBlock profile. Live market prices — on one dashboard.",
  "ctaLabel": "Learn more",
  "ctaHref": "/products/hypixelstattracker/",
  "link2Label": "Open web app",
  "link2Href": "https://hypixel.potatoware.com",
  "image": "/assets/img/hst-dashboard-light.png",
  "imageAlt": "HypixelStatTracker light-mode dashboard"
}', 1, 1),

('demo', '{
  "heading": "Stays with you in game.",
  "sub": "A transparent companion overlay — player stats and market prices, one keypress away. Drag the slider, or just keep scrolling.",
  "overlayTheme": "dark"
}', 2, 1),

('slideshow', '{
  "heading": "Every angle. Every stat.",
  "sub": "Dashboard, SkyBlock analytics and live market intelligence.",
  "linkLabel": "See the full product tour",
  "linkHref": "/products/hypixelstattracker/",
  "intervalMs": 6000,
  "fadeMs": 900,
  "slides": [
    {"src": "/assets/img/hst-dashboard-light.png", "caption": "Player-centric dashboard — light"},
    {"src": "/assets/img/hst-market.png", "caption": "Live Bazaar and market analytics"},
    {"src": "/assets/img/hst-compact.png", "caption": "Compact gaming mode overlay"},
    {"src": "/assets/img/hst-dashboard-dark.png", "caption": "Dashboard — dark"}
  ]
}', 3, 1),

('principles', '{}', 4, 1),

('cta', '{
  "heading": "Get started.",
  "sub": "HypixelStatTracker is free — on desktop and in your browser.",
  "ctaPrimaryLabel": "Download",
  "ctaPrimaryHref": "/download/",
  "ctaSecondaryLabel": "Open web app",
  "ctaSecondaryHref": "https://hypixel.potatoware.com"
}', 5, 1);

-- ---------------------------------------------------------------- product
INSERT OR REPLACE INTO products (slug, name, status, data, old_slugs, created_at, updated_at) VALUES (
'hypixelstattracker', 'HypixelStatTracker', 'published', '{
  "platforms": ["windows", "web"],
  "category": "gaming",
  "downloadStatus": "coming-soon",
  "downloadHref": "https://downloads.potatoware.com/",
  "shortDescription": "Look up any player''s Hypixel statistics, explore a full SkyBlock progression dashboard, analyze live Bazaar prices with tracked history — and keep a transparent companion overlay one keypress away while you play.",
  "longDescription": "HypixelStatTracker started as a personal tool for tracking Hypixel statistics and grew into a full desktop + web platform. It combines deep player analytics, SkyBlock progression tracking, market intelligence and a lightweight gaming companion overlay — with no accounts, no tracking, and no ads inside the apps.",
  "versionBadge": "v1.7.0 · Windows desktop + web · Free",
  "installInstructions": "Windows: run the installer (per-user, no admin rights needed) or use the portable executable — data is kept in %APPDATA% and survives upgrades. Web: open the web app in any modern browser; nothing to install.",
  "supportHref": "/support/",
  "webAppHref": "https://hypixel.potatoware.com",
  "docsHref": "/docs/",
  "screenshots": [
    "/assets/img/hst-dashboard-dark.png",
    "/assets/img/hst-dashboard-light.png",
    "/assets/img/hst-market.png",
    "/assets/img/hst-compact.png"
  ],
  "featureGroups": [
    {"title": "📊 Deep analytics", "items": ["19 routes, 14 dedicated SkyBlock sections","Skills, Dungeons, Slayer, Mining, Farming, Fishing","Inventory NBT decoding with item inspection","Pets, collections, minions, museum, accessories"]},
    {"title": "🛒 Market intelligence", "items": ["Live Bazaar analytics with historical charts","Auction House data & fire sales","Watchlists, favorites, net-worth estimates"]},
    {"title": "🎮 Companion overlay", "items": ["True per-pixel transparency gaming overlay","Global hotkey (default F8), click-through, compact mode","Customizable widgets; never touches the game itself"]},
    {"title": "🖥️ Desktop + web parity", "items": ["Standalone Windows app — no Node.js needed","Automatic updates, portable executable option","Responsive web version with the same design"]}
  ],
  "requirements": [
    "Windows: Windows 10/11 x64. The installer is self-contained; the app runs its local data service automatically and stores everything under %APPDATA%.",
    "Web: any modern browser.",
    "Privacy: no accounts, no tracking. Player lookups go through official public APIs; the desktop app keeps all personal data (favorites, watchlists, settings) on your device."
  ],
  "disclaimer": "HypixelStatTracker is an unofficial project, not affiliated with Hypixel Inc., Mojang Studios or Microsoft. It uses only the official public Hypixel API and respects its policies, rate limits and player privacy settings.",
  "seoTitle": "HypixelStatTracker — PotatoWare",
  "seoDescription": "HypixelStatTracker: free Hypixel statistics and SkyBlock analytics for Windows and web, with a lightweight companion overlay. Unofficial project."
}', '[]', strftime('%s','now')*1000, strftime('%s','now')*1000);

-- ---------------------------------------------------------------- releases
INSERT OR REPLACE INTO releases (id, product_slug, version, released_on, platform, notes, installer_url, portable_url, checksums, is_latest, status) VALUES
(1, 'hypixelstattracker', '1.7.0', '2026-12-10', 'Windows',
 'Production deployment & automatic updates: hosted backend at api.potatoware.com with server-side caching and rate limiting; automatic desktop updates via a public, checksum-verified release channel.',
 'https://downloads.potatoware.com/',
 'https://github.com/jesus900000000/PotatoWare-Releases/releases/latest/download/HypixelStatTracker-Portable-1.7.0.exe',
 'SHA-256 checksums published with every release asset.', 1, 'published'),
(2, 'hypixelstattracker', '1.6.0', '2026-12-08', 'Windows',
 'Dynamic gaming companion: true per-pixel overlay transparency; reliable global hotkey (F8 default) with honest registration status; accurate player presence; customizable widgets and compact mode.',
 '', '', '', 0, 'published');

-- ---------------------------------------------------------------- pages
INSERT OR REPLACE INTO pages (slug, title, status, data, created_at, updated_at) VALUES
('about', 'About PotatoWare', 'published', '{
  "seoTitle": "About — PotatoWare",
  "seoDescription": "PotatoWare is an independent software project building free, lightweight, privacy-respecting applications.",
  "html": "<p>PotatoWare is an independent software publishing project. We build small, fast, free applications that solve real problems for gamers and tinkerers — without accounts, tracking, or enshittification.</p><p>Our first product, <a href=\"/products/hypixelstattracker/\">HypixelStatTracker</a>, started as a personal tool for tracking Hypixel statistics and grew into a full desktop + web platform with a gaming companion overlay.</p><h3>Principles</h3><ul><li><strong>Free means free.</strong> Core functionality is never paywalled or gated behind ads inside the apps.</li><li><strong>Privacy by default.</strong> No accounts. Personal data stays on your device.</li><li><strong>Policy-respecting.</strong> We use official public APIs and follow every platform''s rules — including Hypixel''s.</li><li><strong>Lightweight.</strong> Software should run alongside what you already run, not instead of it.</li></ul><p class=\"faint\">PotatoWare is an independent project and is not affiliated with Hypixel Inc., Mojang Studios, or Microsoft. “Minecraft” is a trademark of Mojang Synergies AB.</p>"
}', strftime('%s','now')*1000, strftime('%s','now')*1000),

('faq', 'FAQ', 'published', '{
  "seoTitle": "FAQ — PotatoWare",
  "seoDescription": "Frequently asked questions about PotatoWare and HypixelStatTracker.",
  "html": "<h3>Is HypixelStatTracker affiliated with Hypixel?</h3><p class=\"muted small\">No. It is an independent, unofficial project. It uses only the official public Hypixel API and respects its policies, rate limits, and player privacy settings.</p><h3>Does it cost anything?</h3><p class=\"muted small\">No. All core functionality is free — on desktop and web. We never gate raw API information behind a paywall.</p><h3>Do I need an account or an API key?</h3><p class=\"muted small\">No accounts, ever. The desktop app runs in demo/preview mode out of the box; live data is provided through our configured backend where available.</p><h3>What data do you collect?</h3><p class=\"muted small\">By default: none. The apps store favorites, watchlists and settings locally on your device. See the <a href=\"/privacy/\">privacy policy</a>.</p><h3>Are there ads?</h3><p class=\"muted small\">Never inside the desktop application or gaming overlay. Website advertising is planned but disabled until provider approvals and consent requirements are met.</p><h3>Will the overlay get me banned?</h3><p class=\"muted small\">The overlay is a separate informational window — it never injects into, reads, or modifies Minecraft, which keeps it within Hypixel''s allowed-modification rules. As always, nothing is officially endorsed by Hypixel.</p><h3>Which platforms are supported?</h3><p class=\"muted small\">Windows 10/11 for the desktop app (installer + portable), and any modern browser for the web version. Linux/macOS support is not currently available.</p>"
}', strftime('%s','now')*1000, strftime('%s','now')*1000),

('privacy', 'Privacy Policy', 'published', '{
  "seoTitle": "Privacy Policy — PotatoWare",
  "seoDescription": "PotatoWare privacy policy.",
  "html": "<p class=\"draft-flag\">DRAFT — pending owner review before public enforcement</p><h3>Who we are</h3><p class=\"muted small\">PotatoWare (“we”) builds independent software including HypixelStatTracker. Contact: <a href=\"mailto:potatochipsdeveloper@gmail.com\">potatochipsdeveloper@gmail.com</a>.</p><h3>Desktop application</h3><p class=\"muted small\">The desktop app stores favorites, watchlists, goals, settings and cached market history locally on your device (%APPDATA%). It contains no advertising and sends no analytics. Player lookups are proxied through the configured backend, which caches public API responses and does not store personal profiles beyond short-lived cache entries.</p><h3>Website</h3><p class=\"muted small\">The website uses essential local storage (theme preference) only. No analytics or advertising scripts run unless explicitly enabled after the required approvals — and, for advertising, your consent via the cookie banner. The contact form transmits the information you type (name, email, message) solely to deliver your message; submissions are rate-limited and not used for any other purpose.</p><h3>Advertising (planned)</h3><p class=\"muted small\">If website advertising is ever enabled, it may involve Google AdSense, which uses cookies for ad delivery and measurement. A consent mechanism will gate this where required, and ads.txt will list authorized sellers. Advertising will never run inside the desktop application or overlay.</p><h3>Your rights</h3><p class=\"muted small\">Because we collect no personal data by default, there is typically nothing to export or delete server-side. Contact-form submissions are deleted once your inquiry is resolved. Local app data can be cleared anytime from Settings or by deleting the app''s data folder.</p><h3>Changes</h3><p class=\"muted small\">Material changes to this policy will be announced on the site and in release notes.</p>"
}', strftime('%s','now')*1000, strftime('%s','now')*1000),

('terms', 'Terms of Use', 'published', '{
  "seoTitle": "Terms of Use — PotatoWare",
  "seoDescription": "PotatoWare terms of use.",
  "html": "<p class=\"draft-flag\">DRAFT — pending owner review before public enforcement</p><h3>The software</h3><p class=\"muted small\">PotatoWare applications are provided free of charge, “as is”, without warranties of any kind. They are independent tools and are not affiliated with, endorsed by, or associated with Hypixel Inc., Mojang Studios, or Microsoft.</p><h3>Fair use</h3><p class=\"muted small\">Do not abuse hosted services (no scraping, no circumventing rate limits, no reselling API access). Automated access that exceeds reasonable personal-use volumes may be blocked. The contact form is for legitimate inquiries only; abusive submissions are rate-limited and refused.</p><h3>Third-party data</h3><p class=\"muted small\">Statistics shown belong to their respective owners and come from public APIs subject to those providers'' terms. Player privacy settings are respected: unavailable data is reported as unavailable.</p><h3>Liability</h3><p class=\"muted small\">To the maximum extent permitted by law, the project owner is not liable for damages arising from use of the software or website.</p>"
}', strftime('%s','now')*1000, strftime('%s','now')*1000);