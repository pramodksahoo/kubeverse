# Browser verification

Build the static artifact and run the browser suite from the repository root using the Node version in `.nvmrc`.

```sh
npm ci
npx --no-install playwright install chromium firefox webkit
npm run build
npm run test:e2e
```

Playwright starts Vite preview on port 4173 and opens the project under `/kubeverse/`. The suite runs desktop Chromium, Firefox and WebKit plus iPhone 13 emulation with reduced motion. Mobile emulation runs on WebKit and uses a 390 × 844 viewport.

To capture current Chromium and mobile screenshots, set `KUBEVERSE_SCREENSHOTS=tests/e2e/screenshots` before running the suite. To run the cold entry benchmark, start the production preview on port 4173 and run `node tests/e2e/measure.mjs`. The benchmark opens ten fresh browser contexts, applies 10 Mbps throughput and 100 ms latency, and measures navigation to the first rendered heading plus two animation frames. It includes local automation overhead.

## Pages workflow

Pull requests run checks only. Every push to master (or a manual **Run workflow** on master) runs the full suite and, if it passes, deploys the uploaded `dist/` artifact to https://pramodksahoo.github.io/kubeverse/. The Pages source must be set to GitHub Actions (Settings → Pages). On failure, the Playwright `test-results/` are uploaded as an artifact.

## Verification results

Local production run on macOS, Node 24.23.0: **68 passed** in 54.7 s across Chromium, Firefox, WebKit and iPhone 13 emulation (17 tests × 4 projects, none skipped). Coverage:

- Living Cluster end to end. Fault, delayed detection and recovery, all 8 objectives, and an identical state hash after reload.
- An alternate command satisfies an objective. An unsupported command fails and leaves the hash unchanged.
- Rewinding and then acting asks for confirmation (cancel keeps the timeline, accept branches). What-if leaves the live hash unchanged.
- In the editor, save, then **Apply with kubectl**, then Enter changes the world, and `cat` shows the edit.
- Railway drift shows OutOfSync, and self-heal converges back to Synced. Factory value provenance.
- Practice scoring persists across reload, and retry starts fresh.
- Only project assets are requested. No horizontal overflow on mobile.
- axe scans of the atlas, mission and practice pages.
- Storage edge cases: blocked storage shows a warning, and a corrupt record is preserved.
- Keyboard node inspection, and the WebGL-unavailable fallback.

Screenshots: `tests/e2e/screenshots/{chromium,mobile}-{atlas,mission,ready,recovered,railway,factory,practice}.png`.
