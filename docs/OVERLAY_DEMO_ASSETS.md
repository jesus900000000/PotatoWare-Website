# Overlay Demonstration Assets — Capture Guide

The homepage "Stays with you in game" section demonstrates the HypixelStatTracker
companion overlay's true transparency. It is a **visual demonstration**, not an
embedded live overlay. Everything it shows is CMS-driven: replace the assets and
the demo updates without any code changes or redeployment.

## How the demonstration works

Three compositing modes (choose in Studio → Homepage → the demo section):

| Mode | Assets needed | Accuracy | Effort |
|---|---|---|---|
| **Built-in replica** (default) | none | illustrative only | zero |
| **Crossfade captures** | 2 screenshots per theme: overlay at 100% transparency + at 0% | highest — pixel-identical to the real app | low |
| **Separated layers** | 2 PNGs per theme: panel background surface + transparent foreground (text/widgets) | high, but assets must be produced separately | medium |

The slider never fades a flattened screenshot as a whole. In crossfade mode the
transparent-state capture stays fully visible at all times (its text remains
readable), while the solid-state capture fades in on top as transparency decreases —
exactly mirroring how the real overlay keeps foreground content opaque while its
background surface becomes transparent.

## Recommended workflow: crossfade captures

1. Launch HypixelStatTracker and open the companion overlay (default hotkey F8).
2. Set the overlay to a neutral background you can screenshot against — e.g. any
   window, or Minecraft in windowed/borderless mode.
3. **Capture A (transparent state):** set overlay transparency to 100% in the
   overlay settings. Screenshot just the overlay panel region (Win+Shift+S).
4. **Capture B (solid state):** set transparency to 0%. Screenshot the exact same
   screen region without moving anything (same position, same size).
5. Repeat steps 3–4 with the overlay's **light theme** if you want a distinct light
   asset pair (optional — light falls back to dark when unset).
6. Crop both captures to identical dimensions (the panel bounds). PNG recommended;
   JPEG/WebP also work. Keep each under 3 MB.

> Tip: capture on a solid-color desktop background so the transparent-state shot
> has minimal distractions behind the text.

## Workflow: separated layers (optional)

1. Capture the overlay at 0% transparency → this is your **foreground** candidate,
   but it must have a *transparent* background: re-capture using a tool that
   preserves alpha (e.g. screenshot with transparency), or export from the app's
   rendering if a future build provides an asset-export utility.
2. The **background** layer is just the panel surface: rounded rectangle, border and
   shading without any text — can be produced by clearing all widgets in overlay
   settings (if available) and capturing at 0% transparency.

Because producing true-alpha captures manually is fiddly, crossfade mode is the
recommended default for owner-maintained assets.

## Uploading through PotatoWare Studio

1. Open https://potatoware.com/admin/ and sign in with your allowlisted email.
2. **Media library** → upload Capture A and Capture B (and optionally the gameplay
   POV screenshot you want behind them).
3. **Homepage** → expand the *demo* section:
   - Mode → "Crossfade captures".
   - Assign dark-theme transparent/solid captures (light theme optional).
   - Optionally set the **Gameplay POV background** and its position — this is
     Layer A behind everything.
   - Adjust overlay width/position, default transparency and behavior toggles.
4. Use **Preview on site ↗** to check it, then **Save section**.
5. The change is live within ~1 minute — no rebuild or redeploy.

## Rules

- Never present illustrative imagery as actual captured gameplay; the demo labels
  its built-in backdrop accordingly and you should only use real captures for the
  background field.
- Assets are immutable once uploaded (replacing = upload a new file), so the edge
  cache stays valid forever.
- If all assets are removed, the section automatically falls back to the built-in
  replica — it can never render blank.