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
The reference loads Google Fonts. The app self-hosts Unbounded, Figtree and JetBrains Mono (all SIL Open Font License 1.1) as WOFF2 files under `public/fonts/`, with `font-display: swap` and fallback stacks. No runtime third-party requests.

## D5. Baseline tests live in `tests/baseline/` and run in the main Playwright config
`playwright.config.ts` now uses `testDir: ./tests` with a `testMatch` for `e2e/` and `baseline/` specs so one command runs both.
