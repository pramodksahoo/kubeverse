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

## D10. Night shift as a pure frames reducer
`src/game/shift.ts` is a pure function `run(state, command, call?) → Frame[]`; each frame carries the next state snapshot, effects (request, control-plane flight, incident, heart, XP, badge…) and terminal lines. Play persists the final state first, then animates frame by frame, so a reload mid-animation resumes from the true model state and every animation is a projection of a real effect. The `$ cmd` echo is its own frame so it prints before the animation. Award effects (XP, badges, daily quest) still apply when the screen unmounts mid-animation; only the visuals are skipped. Draining or cordoning any healthy node during the incident costs a heart (the reference only checked worker-02).

## D11. Shift in sessionStorage, profile in localStorage
The shift (`kubeverse:v2:shift`) is tab-lifetime state like mission journals (AGENTS.md). The profile (`kv-profile-v1`: XP, stars, badges, streak, daily quest) is the one localStorage exception named by the brief (D2); Settings offers "Reset progress" for it and "Reset tab session" for the rest. When storage is blocked the game keeps running and says a reload starts over.

## D12. Shell and routes
`/` is the Campaign (alias `/campaign`); `/play`, `/trace`, `/rush` are the new screens. The previous Atlas moved to `/atlas`; `/missions`, `/world/:world`, `/mission/:id`, `/practice`, `/tokens` are unchanged and wrapped in `.classic`. The Architecture tab is added with its screen in Phase 4 rather than shown as a dead tab. Header height is measured into `--top-h` so the legacy stage still fills the viewport. Theme button labels ("Use light theme" / "Use dark theme") and the "KubeVerse home" logo link are kept for existing tests and screen readers.

## D13. Light-theme contrast adjustments
axe on the new screens found light-theme text slightly under 4.5:1 on `--bg2` and tinted surfaces. Light `--faint` #5C6F90 → #566A8B, `--k8s` #1D63D6 → #1856BE, `--bad` #CF2A4A → #C42645. Dark theme unchanged.

## D14. Pager Rush timer
The reference animates the 12-second bar with WAAPI. The port shows a once-per-second countdown (bar plus "Ns" text) driven by the same timer that ends the question, so it stays truthful with reduced motion and for screen readers. Keys 1–3 answer; they are ignored while focus is in a text field.

## D15. Architecture steps as serializable ops
The reference mutates state with a `do()` function per step. Here each step carries `ops: Op[]` (desired, addKeys, touchKeys, addPods, bind, phase, ips, removePod, nodeDown, evict). `stateAt(scenario, n)` replays the first n steps on a fresh state, so stepping back, jumping to any step and rewinding are exact, and `validate()` checks every edge, component, internal stage and op in unit tests. `applyOp` throws on unknown Pods, keys, taken slots or binding to a down node rather than drawing an impossible state.

## D16. Architecture content adjustments
Kept the reference's map and seven scenarios. Changes for accuracy: scheduler and controller-manager edges are labelled "watch, write" and the worker kubelet edge "watch · status · Lease"; Pod IPs are set in the CNI step, not before; a Pod on a silent node shows phase Unknown until eviction; the replacement Pod in the delete scenario is created and then bound by the scheduler. Typed commands map to the nearest scenario (`matchCommand`) and say how the simulation differs (e.g. `--replicas=7` → "scales web from 3 to 5"); anything else is refused with a message, and nothing changes.

## D17. Architecture motion and placement
With reduced motion, packets are shown as a static label at the midpoint of their connection for the same dwell time instead of travelling. All timers and frames share one AbortController that is aborted on scenario change, step jump and unmount. The tab sits between Trace Lab and Pager Rush as in the reference, and the screen is lazy-loaded. Components are SVG buttons named by their visible text, described by location and node status.

## D18. Route code splitting
Campaign is the only eager route; Play, Trace Lab, Pager Rush, Architecture and every classic route load lazily behind one Suspense fallback. Campaign reads `content/summaries.ts` (six fields straight from the mission data), so the landing page no longer pulls zod and the simulator through the validated catalog; a unit test keeps the summaries equal to the catalog. "Reset tab session" imports the session module on demand because it reloads the page anyway.

## D19. Classic route performance
Phase 5 measured Atlas, Missions and Practice at 87–89 because they imported `session.ts`, which builds worlds with the kernel before first paint. Phase 6 split the tab-session storage into `sessionStore.ts` (no simulator), moved list fields (`concepts`, objective count, `worlds`) into `content/summaries.ts`, gave Mission Index its own module, and made Atlas fetch its live world previews after the first paint (the previews are still the real start state of a mission). Missions and Practice now score 93, Atlas 92 and World 91. Known limit: the mission stage (`#/mission/:id`) scores 88 because the stage itself is the running simulation and needs the kernel to draw anything; deferring that would mean showing a stage that is not the model.

## D20. Phase 6 test matrix
`tests/e2e/matrix.spec.ts` runs every route at 1440×900, 1024×768 and 390×844 in both themes on chromium, firefox and webkit. It fails on horizontal overflow or any serious/critical axe result, and saves a full-page screenshot per cell to `test-results/matrix/` for review. The `mobile` project (iPhone 13, reduced motion) skips the matrix because it already runs every other spec at 390 px. The stricter "zero violations of any impact" axe check on the game routes in `game.spec.ts` stays. A Play test that typed into "Command" right after leaving Architecture was flaky because the non-exact name also matched Architecture's "kubectl command" field while Play was still loading; the test now uses an exact name. It was not an app bug.

## D21. Architecture controls stay put during playback
Two real bugs surfaced only under repeated cross-browser runs. (1) Pressing Pause before the delayed first autoplay step still let that step run; the pending start now checks that play is still on. (2) The explanation panel's height changes by up to 400 px between steps. When the page was scrolled near the bottom and a step made the page shorter, the browser clamped the scroll and the step dots moved about 23 px under the pointer, so a click could miss. The panel now keeps the tallest height it has reached in the current scenario and resets when the scenario changes. Dots keep a fixed width (the current one is taller rather than wider), and the Play/Pause/Replay button has a fixed minimum width.

## D22. Phase 7: one design across every route
The Kubernetes City, GitOps Railway, Helm Factory and Junction line pages, the atlas, mission index, practice, tokens and every mission stage moved off `classic.css` (now deleted) onto the Night Shift primitives. Choices:
- **One line model.** `src/game/lines.ts` owns line ids, names, colours, lock state and stop state. The campaign metro map, line pages, atlas cards, mission tickets and the stage HUD all read it, so a line looks and behaves the same everywhere. Line titles on the campaign link to the line page.
- **Stage as a game screen.** The mission stage is a HUD (line tile, title, objective count, view tabs, lenses), a board canvas with an event ticker, a timeline bar and a tools dock, with the mission card and packet trace in a side column. Drawers (terminal, editor, events, faults, what-if, keys) open over the canvas only, so the timeline and dock stay usable while the terminal is open. Every role and label the e2e suite relies on is unchanged.
- **Mobile mission mode.** At ≤820 px the objective card moves above the map, the timeline and dock are pinned to the bottom, and drawers become bottom sheets.
- **Maps use board tiles.** The City, Railway and Factory SVGs draw slabs from the same tile tokens as Play. Structural blocks are tinted with their line colour through `color-mix`, so no world map hex colours remain outside `tokens.css`. The old grid backdrop and the separate terminal palette (`--term-*`) were removed.
- **Line tags** mix the line colour 80% toward ink so they pass AA contrast on their tinted chips in both themes.
- **Atlas preview timing.** React 19 holds a Suspense fallback for about 300 ms, and text briefly waits on web fonts. A single frame of deferral let the simulator chunk load before the page text painted, and Lighthouse then counted the kernel against LCP (Atlas 86). The live previews now wait two frames plus 400 ms; they are still the real start state of a mission.
