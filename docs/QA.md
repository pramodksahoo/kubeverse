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

Pull requests and pushes to master run checks. In the KubeVerse repository, the owner can choose Actions → KubeVerse checks and Pages → Run workflow, select master, and enable “Publish the tested build to GitHub Pages”. The deploy job uses the artifact uploaded by the successful verification job. Set Pages publishing source to GitHub Actions before running the publishing job.

## Verification results

Production run on 2 December 2026 under the project base: 49 passed and 3 skipped in 45.2 seconds. Chromium exercised WebGL context loss; the other three projects skipped that browser-specific test. The four projects passed the atlas accessibility scan and exercised automatic scaling, packet delivery, request failure before detection, successful rerouting, outage recovery, refresh and practice grading. See [implementation status](IMPLEMENTATION_STATUS.md) for coverage and remaining work.

Use `KUBEVERSE_PREVIEW_URL=http://127.0.0.1:4174/kubeverse/ node tests/e2e/measure.mjs` to benchmark a separately running local preview.
