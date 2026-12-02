# KubeVerse

KubeVerse is a browser-based Kubernetes simulation game. Deploy a workload in an isometric city, follow a Service request to the Pod that answered it, and see what happens when its worker goes offline. The virtual terminal, YAML editor, and city all read from the same simulated cluster. Everything runs in the browser with locally bundled assets.

![Packet patrol showing a Service request reaching a Pod on the surviving worker](tests/e2e/screenshots/chromium-packet-patrol.png)

## Run locally

Use Node.js 24.23.0 (pinned in `.nvmrc`) and npm 11.21.3. From the repository root, build and serve the static app:

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

Open the [local world atlas](http://127.0.0.1:4174/kubeverse/). For development with hot reload, run `npm run dev` and open the project URL printed by Vite.

## Choose a mission

| Mission | What you can do |
| --- | --- |
| Living cluster | Create a Deployment using kubectl or YAML, expose it as a Service, disconnect a worker, and recover three ready replicas. |
| Scale the web tier | Scale a live Deployment from one replica to four. Watch desired, created, and ready counts converge, then verify traffic. |
| Packet patrol | Send requests through a Service with two backends. Predict which Pod will answer, disconnect a worker, and trace traffic after failure detection. |

The atlas also includes an independent sandbox and one scored readiness question. GitOps Railway, Helm Factory, and the larger assessment catalog are planned. [Roadmap](docs/ROADMAP.md)

### Try the scaling lab

Open **Scale the web tier**, select **Terminal**, and run:

```sh
kubectl get pod
kubectl scale deployment web --replicas=4
kubectl get pod
```

Scaling updates the desired count immediately. A Pod query shows the cluster at that instant. Watch the city reach four ready replicas, then run `kubectl get pod` again. Use **Pause** and **Step** to inspect individual transitions. Run `curl http://web` or choose **Send packet** to trace a virtual request. The isometric view draws the path to the chosen backend.

Each mission keeps its own replayable timeline in tab-scoped session storage. Refreshing resumes the mission. Closing the tab normally ends the session, and browser restore or tab duplication can retain a copy. Core missions work in the keyboard-accessible isometric view, with optional WebGL rendering. [Supported commands](docs/CLI_SPEC.md) · [Session behavior](docs/SESSION_SECURITY.md)

## Verify a change

```sh
npm run lint
npm run typecheck
npm test
npm run validate:content
npm run build
npx --no-install playwright install chromium firefox webkit
npm run test:e2e
```

Playwright exercises the production build under `/kubeverse/` in Chromium, Firefox, WebKit, and mobile emulation. See the [QA guide](docs/QA.md) and [implementation checkpoint](docs/IMPLEMENTATION_STATUS.md) for coverage and known limits.

## Architecture and publishing

A deterministic Web Worker owns cluster state. React renders its projections, and both terminal commands and visual controls submit operations to the worker. The Vite build produces a static `dist/` directory configured for the GitHub Pages project path. Pushes to `master` run CI checks. Publishing requires a separate manual workflow run with the publish option enabled. [Architecture](docs/ARCHITECTURE.md) · [Mission authoring](docs/CONTENT_SCHEMA.md) · [Deployment guide](docs/DEPLOYMENT.md)

## License

KubeVerse carries the [MIT License](LICENSE). Bundled dependency and asset credits are documented in [third-party notices](THIRD_PARTY_NOTICES.md).
