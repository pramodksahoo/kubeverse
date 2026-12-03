# Decisions

Every choice made during the Night Shift redesign, with the reason. Newest last.

## D1. Work on a branch, not master
A push to `master` deploys to GitHub Pages (`.github/workflows/pages.yml`). All redesign work happens on `redesign/night-shift`, committed per task and tagged per phase. The branch is pushed and a pull request opened at the end; the owner merges.

## D2. localStorage for theme and profile only
`AGENTS.md` and the older brief say "no persistent progress in localStorage by default". The redesign brief explicitly asks for `kv-theme` and `kv-profile-v1` in localStorage. The newer, explicit instruction wins, scoped narrowly:
- `kv-theme`: `light` or `dark` only.
- `kv-profile-v1`: XP, streak, badges, mission stars and daily quest counters. No identity, no tracking, never sent anywhere.
- Mission simulation journals stay in tab-lifetime `sessionStorage` (`kubeverse:v2:session`) as before.
Both keys are read and written inside try/catch; blocked storage falls back to memory. "Reset progress" clears the profile.

## D3. Station order is a recommendation, not a hard lock
The brief says "finishing a station unlocks the next"; `AGENTS.md` forbids mandatory lesson locks. Stations show the reference's locked state (lock icon, "Finish X first") as the recommended order, but the briefing always offers "Play anyway". Nothing is unreachable.

## D4. Self-hosted fonts
The reference loads Google Fonts. The app self-hosts Unbounded, Figtree and JetBrains Mono (all SIL Open Font License 1.1) through the pinned Fontsource npm packages `@fontsource-variable/unbounded`, `figtree` and `jetbrains-mono` (5.3.0). Vite bundles the WOFF2 subsets into `dist/assets/`, so they are still served from `/kubeverse/` with `font-display: swap` and fallback stacks. No runtime third-party requests. The packages are easier to update and audit than hand-copied files.

## D5. Baseline tests live in `tests/baseline/` and run in the main Playwright config
`playwright.config.ts` now uses `testDir: ./tests` with a `testMatch` for `e2e/` and `baseline/` specs so one command runs both.

## D6. Baseline screenshots are opt-in
Writing PNGs on every Playwright run dirtied the tree. The baseline spec still checks HTTP 200 and console errors on every run, but only writes screenshots when `KUBEVERSE_BASELINE_SHOTS=1`.

## D7. Token layering and legacy styles
`src/styles/tokens.css` is the only file with literal colours (guarded by `tests/unit/tokens.test.ts`). `night.css` is the ported reference component sheet. The old mission-stage sheet became `classic.css` with every rule scoped under `.classic`, so its global `button`/`h1`/`kbd` rules cannot leak into the new screens. Reference classes that clashed with legacy names were renamed in the port: `.row` → `.tr-row` (Trace Lab), `.keys` → `.ar-keys` (Architecture), `.skip` → `.mascot` (Campaign mascot); the skip link is `.skip-link`. Reference `--on-gold` was used but never defined, so it is defined as a dark ink.

## D8. World and WebGL palettes
City, Railway and Factory blocks use `--w-*` tokens. Block tops stay pastel in both themes so their dark labels (`--w-on-block*`) keep contrast; map surfaces switch with the theme. three.js cannot parse `var()`, so `Scene3D` reads the `--w3-*` tokens with `getComputedStyle` and re-reads them when the theme changes.

## D9. Logo build pipeline
The mark is defined once in `src/brand/mark.ts` and rendered by `src/brand/svg.ts` for both the React `<Logo>` and the exported files, so the header and `public/brand/` cannot drift. The spec geometry was tuned by eye (stroke 5, rings r 3.8) so the junction stays readable; below 20px a small variant drops the rings and thickens the stroke. The wordmark is outlined from Unbounded 700 at build time with `opentype.js` (dev only) so exported SVGs need no font. `favicon.ico` is written by hand as PNG entries (16/32/48) to avoid another dependency. Assets are regenerated with `node scripts/brand/export.mjs`, which reads colours from `tokens.css`.
