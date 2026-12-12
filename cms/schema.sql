-- PotatoWare Studio CMS schema (Cloudflare D1 / SQLite)
-- Apply: npx wrangler d1 execute potatoware-cms --remote --file=cms/schema.sql

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',        -- draft | published | archived
  data JSON NOT NULL DEFAULT '{}',             -- flexible fields (descriptions, images, features, links...)
  old_slugs JSON NOT NULL DEFAULT '[]',        -- slug history for safe redirects
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,                          -- hero | featured | slideshow | demo | imageText | grid | announcement | cta | principles
  data JSON NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,                   -- e.g. "about" → /about/
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data JSON NOT NULL DEFAULT '{}',             -- { html, seoTitle, seoDesc }
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS page_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  data JSON NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,                         -- random hex; immutable → long edge caching
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  alt TEXT DEFAULT '',
  caption TEXT DEFAULT '',
  product_slug TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSON NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS releases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_slug TEXT NOT NULL,
  version TEXT NOT NULL,
  released_on TEXT DEFAULT '',
  platform TEXT DEFAULT 'Windows',
  notes TEXT DEFAULT '',
  installer_url TEXT DEFAULT '',
  portable_url TEXT DEFAULT '',
  checksums TEXT DEFAULT '',
  is_latest INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft'         -- draft | published (website content only; never triggers exe publishing)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT DEFAULT '',
  detail TEXT DEFAULT ''
);

-- Auth: single-use magic-link tokens and sessions (hashed — a DB leak yields nothing usable)
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Admin login requests: atomic per-IP counter (same pattern as contact_rl)
CREATE TABLE IF NOT EXISTS auth_rl (
  ip TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);

-- Contact form: atomic per-IP counter (single SQLite statement = concurrency-safe)
CREATE TABLE IF NOT EXISTS contact_rl (
  ip TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_dup (
  hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_global (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sections_order ON homepage_sections(sort_order);
CREATE INDEX IF NOT EXISTS idx_releases_product ON releases(product_slug);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_log(ts DESC);