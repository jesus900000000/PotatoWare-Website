/**
 * Conservative HTML sanitizer + input validation for CMS content.
 * Allowlist-based: anything not explicitly permitted is stripped.
 * Prevents stored XSS (scripts, event handlers, javascript: URLs, iframes...).
 */

const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote",
  "strong", "b", "em", "i", "u", "s", "code", "pre", "span", "div",
  "a", "img", "table", "thead", "tbody", "tr", "th", "td",
  "figure", "figcaption", "section",
]);

const ALLOWED_ATTRS = {
  a: new Set(["href", "title"]),
  img: new Set(["src", "alt", "title", "width", "height", "loading"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan"]),
};

const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;

/** Strip all markup except the allowlist. Returns sanitized HTML string. */
export function sanitizeHtml(input, maxLen = 60_000) {
  const src = String(input ?? "").slice(0, maxLen);
  // Remove dangerous elements entirely (with contents for script/style).
  let out = src
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|link|meta)[^>]*\/?>/gi, "");

  // Walk tags: keep allowed ones (filtered attrs), drop the rest.
  out = out.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g,
    (whole, rawName, attrStr) => {
      const name = rawName.toLowerCase();
      if (!ALLOWED_TAGS.has(name)) return "";
      const isClose = whole.startsWith("</");
      if (isClose) return `</${name}>`;
      const allowed = ALLOWED_ATTRS[name];
      let attrs = "";
      if (allowed) {
        const attrRe = /([^\s"'>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
        let m;
        while ((m = attrRe.exec(attrStr)) !== null) {
          const an = m[1].toLowerCase();
          const av = m[2] ?? m[3] ?? m[4] ?? "";
          if (!allowed.has(an)) continue;
          if (/^(href|src)$/.test(an)) {
            const clean = av.replace(/[\u0000-\u001f]/g, "").trim();
            if (!SAFE_URL.test(clean) || /^javascript:/i.test(clean)) continue;
            attrs += ` ${an}="${av.replace(/"/g, "&quot;")}"`;
          } else {
            attrs += ` ${an}="${av.replace(/[<>"&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", '"': "&quot;", "&": "&amp;" }[c]))}"`;
          }
        }
      }
      return `<${name}${attrs}>`;
    });

  // Final safety: no event-handler attributes or protocol tricks can survive.
  return out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

/** SVG hardening for media uploads: reject anything with scripts, handlers,
 *  external references, or foreign content. */
export function sanitizeSvg(text) {
  const s = String(text);
  if (/<script|<foreignObject|<animate\s+[^>]*on\w+/i.test(s)) return null;
  if (/\son\w+\s*=/i.test(s)) return null;
  if (/xlink:href\s*=\s*["']\s*(https?:|javascript:)/i.test(s) || /href\s*=\s*["']\s*(https?:|javascript:)/i.test(s)) return null;
  if (/@import|<style[^>]*>@/i.test(s)) return null;
  return s;
}

export function cleanText(value, maxLen) {
  return String(value ?? "").replace(/[\r\n\u0000-\u0008\u000b\u000c\u000e-\u001f]+/g, " ").trim().slice(0, maxLen);
}

export function cleanSlug(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function isEmail(v) { return EMAIL_RE.test(String(v ?? "")); }

/** Magic-byte content validation for uploads. */
export function detectImageType(bytes) {
  const b = new Uint8Array(bytes);
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  const head = new TextDecoder().decode(b.slice(0, 600)).trimStart();
  if (head.startsWith("<?xml") || head.startsWith("<svg")) return "image/svg+xml";
  return null;
}