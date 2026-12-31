# NOVA Tools brand identity

## The mark

The NOVA symbol is a geometric **N monogram** drawn as one continuous stroke (left stem → rising diagonal → right stem) with a four-point **nova spark** breaking out at the top right.

- **N** — NOVA, and the idea of a connected path from input to output.
- **Rising diagonal** — progress and speed; the diagonal climbs left to right.
- **Four-point spark** — a *nova*, a new star; four points also stand for the four everyday jobs NOVA covers: images, documents, data and code.
- **Hollow centre dot** — the spark's core, a quiet nod to local, in-browser processing (no data leaves the device for most tools).

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| Indigo | `#5B5FEF` | Tile start, primary actions |
| Violet | `#8B5CF6` | Tile end, accents |
| Sky | `#38A6E8` | Tile glow, spark highlight |
| Ink | `#171923` | Wordmark "NOVA" on light surfaces |
| Muted | `#687083` | Wordmark "TOOLS" on light surfaces |
| Canvas | `#F5F7FB` | Light backgrounds |

The tile is a light-to-mid indigo–violet gradient; there is no dark/black tile in the family. `nova-primary-reversed.svg` is the exception, drawn for placement on a dark or photographic surface.

## Files

| File | Purpose |
| --- | --- |
| `public/nova-brand.svg` | Canonical app icon source (512 × 512). Every raster icon, favicon and PWA asset is generated from it. |
| `public/favicon.svg` | Copy of the canonical source used as the SVG favicon. |
| `public/brand/nova-symbol.svg` | Symbol only, transparent-safe square presentation. |
| `public/brand/nova-symbol-mono.svg` | Single-colour symbol for light backgrounds and print. |
| `public/brand/nova-wordmark.svg` | Wordmark only ("NOVA TOOLS"). |
| `public/brand/nova-primary.svg` | Horizontal lockup for light surfaces. |
| `public/brand/nova-primary-reversed.svg` | Horizontal lockup for dark/coloured surfaces. |
| `public/og-image.png` | 1200 × 630 social preview, generated from the canonical source. |

## Usage

- Use `NovaLogo` (renders the canonical tile plus live text wordmark) in the app so the wordmark inherits the surrounding font.
- Clear space around the symbol is at least 25% of the tile width on all sides.
- Minimum sizes: 24 px for the full tile, 16 px for favicon use. The spark is tuned to stay visible at 16 px because it sits outside the N's mass.
- Do not recolour, outline, add shadows inside the tile, place the wordmark over a busy photo, or rotate the symbol.
- Tool logos in the catalogue are separate from the NOVA brand. Lucide icons are used for tools; no third-party brand logos are invented or implied.

## Regenerating assets

```bash
node scripts/generate-favicons.mjs
```

This reads `public/nova-brand.svg` and writes the favicons, Apple touch icon, PWA icons, `og-image.png` and `favicon.ico`.
