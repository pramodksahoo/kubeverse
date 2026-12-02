# Local preview checkpoint · 2 December 2026

The static Kubernetes City preview runs under `/kubeverse/` on the existing master branch. The checkout already contained the specification kit and much of the flagship implementation. The MIT license remains in place. The atlas exposes three missions, a sandbox and one untimed practice item.

## Demonstrated behavior

- **Living cluster** accepts CLI creation or the saved Deployment manifest. The worker reconciles the ReplicaSet and Pods, schedules by capacity, checks readiness, populates backends and serves virtual requests. Disconnecting worker-01 interrupts traffic to its Pods before the control plane detects the loss. Replacement depends on surviving capacity. The timeline can seek and branch. [Recovered world](../tests/e2e/screenshots/chromium-recovered.png)
- **Scale the web tier** starts with a running single-replica Service. Scale to four using the virtual CLI or YAML, advance the clock and verify traffic. The lab stores its own journal. Seek, reset and reload rebuild from the same running cluster. [Mobile completion](../tests/e2e/screenshots/mobile-scale-out.png)
- **Packet patrol** sends modeled requests through a two-backend Service. Learners reach both workers, disconnect one, and verify a successful request after detection. Each request records the actual chosen Pod, worker and result. A dashed route runs to the selected Pod on the isometric map. Both renderers show the request path below the scene. Reduced-motion mode keeps a static path. [Desktop](../tests/e2e/screenshots/chromium-packet-patrol.png) · [Mobile](../tests/e2e/screenshots/mobile-packet-patrol.png)
- **Automatic reconciliation** advances bounded worker ticks while the model can progress. Desired, created and ready counts update independently. A read command takes a snapshot. Explicit pause, step and seek remain available, and an unschedulable Pod can remain Pending without consuming idle journal entries.
- **Rendering and access** include worker inspection by keyboard, an isometric view, optional 3D and fallback on context loss. Visible worker status is included in each island's accessible name. The terminal fits its columns to the drawer. [Atlas](../tests/e2e/screenshots/chromium-entry.png) · [3D scene](../tests/e2e/screenshots/chromium-mission-3d.png)
- **Practice** scores a single readiness question, saves the result in the tab session and supports retry. [Practice result](../tests/e2e/screenshots/chromium-practice.png)

## Decisions

1. Serve the production build at the project base using hash routes. Worker and lazy chunks are local static files. User preview uses port 4174 so Playwright can own port 4173.
2. Use a worker-owned command journal with bounded entries and deterministic state reconstruction. Identify the initial scenario separately for each journal. Existing mission and sandbox records keep their former initial state.
3. Use the SVG city as the default. Load WebGL, the terminal and the editor on demand. The current 3D view depicts workers and assigned Pods. The resource drawer remains available in both views.
4. Keep physical connectivity separate from the control plane's last observation. The trace records the chosen backend, tick, worker and request result. Disconnected endpoints can still be advertised until detection.
5. Use the constrained Helm rendering proof for the fixture. The experiment and native client profile are described in [SPIKES.md](SPIKES.md).

## Verification

| Command | Local result |
|---|---|
| npm ci | 200 packages installed using Node 24.23.0 and npm 11.21.3 |
| npm run lint · npm run typecheck | Both passed |
| npm test | 20 unit tests passed, including deterministic replay, delayed detection, failed requests and capacity-limited recovery |
| npm run validate:content | 5 tests passed, including alternate scaling solutions and initial-state replay |
| npm run build | Passed. 2.3 MiB dist on disk. Main entry 135.76 kB gzip. Optional 3D chunk 243.34 kB gzip triggers Vite's uncompressed size advisory. Bundled license report included. |
| npm run test:e2e | 49 passed, 3 skipped in 45.2 s. Chromium, Firefox, WebKit and iPhone emulation. Only Chromium runs the deliberate WebGL context-loss test. |
| Native fixtures | Both the client-only kubectl Deployment fixture and Helm render comparison passed. Five malformed or unsupported Helm expressions rejected. |
| Browser benchmark | Chromium 159.0.8154.6 on loopback at 10 Mbps and 100 ms latency. Earlier two-mission build, ten fresh contexts. Shell heading plus two frames median 417 ms, P95 452 ms. |

Full-resolution screenshots are under `tests/e2e/screenshots/`. Desktop and mobile inspection prompted a responsive atlas grid and terminal wrapping. Automated accessibility coverage currently checks the entry screen. The browser suite covers refresh, independent tabs, blocked/corrupt storage, alternate sandbox creation, keyboard selection, branching, local asset requests and mission completion.

## Remaining roadmap

Foundation and flagship have a playable local checkpoint. Phase 2 has scaling and Service routing labs. The next flagship work includes a visible replay hash and comparison, richer packet and controller visualization, command latency and sustained frame-rate measurements, and accessibility review beyond the entry screen. The node-failure model uses fixed teaching ticks and one available container image. The supported command matrix is in [CLI_SPEC.md](CLI_SPEC.md).

Further Kubernetes missions, rollout/configuration/networking/storage models and their conformance fixtures remain open. GitOps Railway, Helm Factory, integrated missions, timed multi-task assessments, the release curriculum counts and human usability gates remain pending. Public Pages publication requires owner authorization.
