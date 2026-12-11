# PotatoWare Website

Source for [potatoware.com](https://potatoware.com) — the public home of independent
software by PotatoWare, including **HypixelStatTracker**.

## Architecture

Zero-dependency static site. `site/build.mjs` generates every page from a single
template module (copy lives in that file), then assembles `dist/`:

```
site/
  build.mjs   — generator + all page copy (edit here)
  site.css    — brand stylesheet (light/dark, glass design)
  site.js     — theme toggle, mobile nav, cookie consent, ad gating
  config.js   — runtime flags (adsEnabled, adsenseClient, contactEmail…)
assets/img/   — brand + product screenshots
dist/         — generated output; deploy THIS folder to Cloudflare Pages
```

## Build & deploy

```sh
node site/build.mjs                                  # regenerate dist/
npx wrangler pages deploy dist --project-name=potatoware-website
```

Custom domains (`potatoware.com`, `www.potatoware.com`) are attached to the Pages
project in Cloudflare; DNS records are managed by Cloudflare automatically.

## Advertising policy

Advertising is **disabled** (`config.js → adsEnabled: false`) until Google AdSense
approval, a real publisher ID in `ads.txt`, and consent management are all in place.
No third-party scripts load otherwise. Ads never appear inside desktop applications.

## Legal pages

`privacy/` and `terms/` are clearly-marked DRAFTS pending owner review before public
enforcement. Do not treat them as operative legal documents yet.

> PotatoWare is an independent project, not affiliated with Hypixel Inc., Mojang
> Studios, or Microsoft.