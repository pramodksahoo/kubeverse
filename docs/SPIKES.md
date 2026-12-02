# Foundation feasibility checks

## Orthographic renderer

The optional scene in `src/render/Scene3D.tsx` consumes worker names, connectivity, and assigned Pod counts. A raised chassis represents each assigned Pod up to nine visible per worker. The antenna changes shape with connectivity. Clicking any worker surface selects its resource name. The camera fits its container, and demand rendering redraws when state or size changes. No simulation tick originates in this component. R3F 9.8.2 supports the React 19 series used here. [React Three Fiber introduction](https://r3f.docs.pmnd.rs/getting-started/introduction) and [Canvas reference](https://r3f.docs.pmnd.rs/api/canvas).

A standalone production-entry probe rendered two workers with two and one assigned Pods. Strict TypeScript passed. Vite 8.4.0 under Node 24.23.0 built its combined JavaScript entry at 1,141.88 kB uncompressed and 311.89 kB gzip, including React. The app can defer this cost with a dynamic import.

Playwright drove Chrome 158.0.8127.37 using SwiftShader at 900 × 520 on an Apple M3 Pro with 18 GiB RAM. Both named workers responded to clicks. Calling `WEBGL_lose_context.loseContext()` switched the host to its fallback with zero page exceptions. Starting a separate browser with WebGL disabled also selected the fallback. Visual inspection showed separate worker platforms, countable Pod buildings and a distinct rear control-plane tower.

Ten loopback trials measured elapsed time from navigation to a successful worker click reflected in the DOM. Each trial used a fresh browser context in the same running browser, a software renderer and unthrottled loopback, polling the target until pickable. Samples in milliseconds were 1934, 312, 236, 213, 243, 227, 247, 254, 236 and 247. Median was 245 ms and nearest-rank P95 was 1934 ms. These measurements cover this miniature scene. Whole-app navigation, larger worlds, mobile hardware and sustained frame rates require separate measurements.

## Helm rendering

The development probe uses the constrained-renderer option in the architecture. The fixture includes one Deployment template, chart defaults, one values override and an integer command-line override. A small compiler accepts literal text, three named scalar fields and an optional quote operation. Unsupported functions, malformed delimiters, and unknown expressions fail during parsing. The experiment covers the single curated fixture; Phase 4 still needs validated inputs, full supported value precedence, releases, chart dependencies and manifest provenance. [Helm template functions and pipelines](https://helm.sh/docs/chart_template_guide/functions_and_pipelines/).

Run `node scripts/spikes/helm/check.mjs` for an offline comparison against the committed golden output. Add `--native` with Helm v3.17.1 on PATH to compare the full native output, including whitespace and the source header. Both comparisons passed locally, and five unsupported or malformed expressions were rejected. The native command was `helm template station scripts/spikes/helm/chart -f scripts/spikes/helm/override.yaml --set replicas=3`. It rendered three replicas, the overridden nginx image, the named release in the selector, and no release history. This spike is development tooling only.

## Kubernetes client profile

Run `node scripts/spikes/kubernetes/check.mjs` with kubectl v1.34.5 on PATH. Client-only dry-run for `kubectl create deployment web --image=nginx:1.27 --replicas=3` matched the committed JSON fixture. Both the selector and template label are `app=web`, the container name is `nginx`, and the native request has empty resource requirements. Scenarios supplying simulated resource requests must account for that difference. Server-side validation, controller timing, allocation and eviction are outside this client fixture.
