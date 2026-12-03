# KubeVerse brand

## The mark

The mark is a **K drawn as a metro line**. The curriculum is a metro map with four lines, and each one has a station on the K:

| Station | Position (48 grid) | Line | Token |
| --- | --- | --- | --- |
| Stem top | (14, 8) | Helm Factory | `--helm` |
| Junction | (14, 24) | Junction | `--junc` |
| Upper arm end | (34, 8) | Kubernetes City | `--k8s` |
| Lower arm end | (34, 40) | GitOps Railway | `--argo` |

The stem runs from (14, 8) to (14, 40), and the arms leave the junction at (14, 24). Strokes are 5 units with round caps and joins in `--ink`. Stations are rings with radius 3.8 and a 2.6 stroke, filled with `--panel`. The stem bottom is a plain round cap.

The brief started from a stem of 10–38, a 4.5 stroke and 4.5 rings with a 3 stroke. At 24 and 32 px the top and junction rings almost touched, so the K read as a cluster of circles. Lengthening the stem to 8–40 and making the rings slightly smaller fixed this while keeping the drawing centred in the 48 box.

Below 20 px the mark drops the rings (they turn to mush). It keeps a thicker K (6.5 stroke) and a solid `--junc` junction dot, and is cropped to `4 4 40 40` so it fills a 16 px favicon.

Geometry lives in `src/brand/mark.ts`. SVG markup is built in `src/brand/svg.ts`, which both `<Logo>` and the asset exporter use, so the inline logo and the files cannot drift apart.

## Wordmark

"KubeVerse" is set in Unbounded 700 with -0.02em tracking in one colour (`--ink`). `scripts/brand/outline-wordmark.mjs` converts it to outlines in `src/brand/wordmark.ts`, so the logo never depends on font loading. In the horizontal lockup the wordmark cap height is 40% of the mark height and sits 11 units to its right. In the stacked lockup it is centred 9 units below the mark.

## Files

All files are written by `node scripts/brand/export.mjs` from the token values in `src/styles/tokens.css`.

| File | Use |
| --- | --- |
| `public/brand/logo-mark.svg` | the K alone; follows the viewer's colour scheme |
| `public/brand/logo-lockup-horizontal.svg` | header and inline use |
| `public/brand/logo-lockup-stacked.svg` | splash and README |
| `public/brand/logo-mono.svg` | single colour through `currentColor` |
| `public/brand/favicon.svg` | small mark; adapts with `prefers-color-scheme` |
| `public/brand/favicon.ico` | 16, 32 and 48 px PNGs in an ICO container |
| `public/brand/apple-touch-icon.png` | 180 × 180 on a solid night tile |
| `public/brand/icon-192.png`, `icon-512.png` | manifest icons |
| `public/brand/icon-maskable-512.png` | maskable icon, mark inside the 80% safe zone |
| `public/brand/og-image.png` | 1200 × 630 social card |

In the app, use `<Logo variant="mark" | "lockup" | "stacked" | "mono" size={px} />` from `src/brand/Logo.tsx`. It inlines the SVG with token colours, so it follows the theme. Give the surrounding link an accessible name (the header uses `aria-label="KubeVerse home"`).

## Motion

With `animated`, the three terminal stations (Helm, Kubernetes, GitOps) light up once in sequence over 600 ms on load. Hovering the logo or its link sends a gold packet once along Helm → junction → Kubernetes. Nothing loops. Reduced motion (the system setting or the in-app toggle) shows the static mark.

## Rules

- **Clear space:** on every side, keep at least the junction ring's outer diameter (10.2 units, about a fifth of the mark height).
- **Minimum size:** mark 16 px tall, lockup 96 px wide.
- **Approved pairings:** the colour mark on `--bg`, `--bg2` or `--panel` in either theme. Use the mono mark in `--ink` or white on any solid colour that gives at least 3:1 contrast. Raster icons always use the night tile (`--bg`, dark).
- **Don't:** stretch or skew the mark. Don't recolour, reorder or remove stations (except in the documented 16 px form). Don't add shadows, glows, outlines or gradients. Don't set the wordmark in live text in exported files. Don't place the colour mark on busy imagery.
