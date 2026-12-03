# Progress: Night Shift redesign

Branch `redesign/night-shift`. Resume protocol: read this file, `DECISIONS.md`, `git log -20`, run the baseline command, continue with the first unchecked task.

Baseline command:

```
npm run lint && npm run typecheck && npm test && npm run validate:content && npm run build && npx playwright test
```

## Phase 0: Discover and lock a baseline
- [x] 0.1 Inspect repo (React 19, Vite 8, HashRouter, npm, Node 24, Pages workflow, base `/kubeverse/`)
- [x] 0.2 `docs/INVENTORY.md`
- [x] 0.3 `docs/REFERENCE-MAP.md` (reference opened in Chromium at 1440 and 390, both themes, zero console errors)
- [x] 0.4 Baseline smoke tests `tests/baseline/baseline.spec.ts` (19 routes, HTTP 200, zero console errors, screenshots 1440×900 and 390×844 in `tests/baseline/screenshots/`)

Evidence (phase 0 gate):
```
npm run lint        -> clean
npm run typecheck   -> clean
npm test            -> Test Files 2 passed (2), Tests 24 passed (24)
npm run validate:content -> Tests 14 passed (14)
npm run build       -> built in 311ms
npx playwright test -> 144 passed (1.6m)   [68 existing e2e + 76 baseline across chromium, firefox, webkit, mobile]
```

## Phase 1: Design system, palette and themes
- [x] 1.1 Token file with every reference token (dark, system-light, forced light): `src/styles/tokens.css`, plus world (`--w-*`), WebGL (`--w3-*`), terminal, type and spacing scales. Any element with `data-theme` re-themes its subtree (D7).
- [x] 1.2 Self-hosted fonts via pinned Fontsource packages, bundled by Vite (D4)
- [x] 1.3 Theme logic in `src/theme.ts` (`kv-theme`, inline head script, `theming` class); `tests/unit/theme.test.ts` covers system default, saved choice, unknown value and blocked storage
- [x] 1.4 Literal colours replaced in the renders, Scene3D (runtime token read, D8) and the legacy sheet (now `classic.css`, scoped under `.classic`); `tests/unit/tokens.test.ts` guards hex/rgb literals and undefined `var()` names
- [x] 1.5 Token page at `#/tokens` with both themes side by side
- [x] 1.6 Gate: axe WCAG A/AA runs for atlas, mission stage and practice in dark and light (0 violations); toggle e2e checks override and reload

Phase 1 gate evidence: `npm run lint` and `npm run typecheck` clean; unit 31 passed; content 14 passed; build OK; `npx playwright test` 160 passed (1.7m, chromium + mobile). Fixed during the gate: active nav link contrast in light (accent text on accent tint was below 4.5:1), and Railway sync labels now use ink tokens instead of pastel block tokens.

## Phase 2: Logo and brand assets
- [ ] 2.1 K metro mark geometry + `<Logo variant size />`
- [ ] 2.2 SVG files in `public/brand/` (mark, lockups, mono, favicon) with outlined wordmark
- [ ] 2.3 Raster assets (ico, apple-touch, 192, 512, maskable, og-image) + manifest + head tags
- [ ] 2.4 Logo motion (station sequence, hover packet, reduced motion static)
- [ ] 2.5 `docs/BRAND.md`
- [ ] 2.6 Gate: logo snapshots at 16/24/32/64/256 in both themes; old `mark.svg` removed

## Phase 3: App shell and the game experience
- [ ] 3.1 Profile store (`kv-profile-v1`, XP, ranks, badges, stars, migration, reset) + unit tests
- [ ] 3.2 Shell (top bar, five tabs, rank/XP, streak, theme, sound) + restyled existing routes
- [ ] 3.3 Campaign metro map (four lines, all 12 missions, tonight's shift, daily quest, badges, ranks)
- [ ] 3.4 Play board game model + board, deck, terminal, HUD, predict, win/lose
- [ ] 3.5 Packet trace line + passport
- [ ] 3.6 Trace Lab
- [ ] 3.7 Pager Rush
- [ ] 3.8 Mission stage completion awards stars to the profile
- [ ] 3.9 Gate: Campaign → play to end → XP + badge → reload keeps progress; no overlap/h-scroll at 1440/1024/768/390

## Phase 4: Architecture simulator
- [ ] 4.1 Typed data `src/data/architecture/*.ts`
- [ ] 4.2 Pure engine (`stateAt`, command matcher) + unit tests (replay, schema, parser)
- [ ] 4.3 SVG map, packets, player controls, side panels, lens, port toggle, keyboard
- [ ] 4.4 Gate: schema test; all seven scenarios play to the expected final state

## Phase 5: Quality bar
- [ ] 5.1 Responsive pass at 1440/1024/768/390
- [ ] 5.2 Accessibility pass (focus, aria-pressed, live regions, SVG titles)
- [ ] 5.3 Performance (lazy routes, cleanup) and Lighthouse
- [ ] 5.4 Cleanliness (dead code, unused assets, console clean)

## Phase 6: Testing
- [ ] 6.1 E2E matrix (chromium/firefox/webkit × 1440/1024/390 × dark/light)
- [ ] 6.2 Feature e2e (theme, navigation, campaign/play, trace lab, rush, architecture, brand, reduced motion, resilience, network)
- [ ] 6.3 axe on every route, both themes, desktop and phone
- [ ] 6.4 Visual review of screenshot set
- [ ] 6.5 Lighthouse ≥ 90/95/95/90
- [ ] 6.6 Three consecutive green runs
- [ ] 6.7 Push branch, open PR with report
