# KubeVerse

KubeVerse is a browser-based DevOps simulation game with a "Night Shift" look: you are the on-call engineer, and the campaign is a metro map. Each line is a world, and every stop is a mission. Every building, train and conveyor belt is drawn from a deterministic model of real infrastructure:

- **Kubernetes City line**: a control-plane hall, worker-node islands, Pod buildings and Service packet roads.
- **GitOps Railway line**: Git revisions, the repo server, Argo CD comparison, sync waves, drift and self-heal.
- **Helm Factory line**: values streams, chart templates, rendered manifests with value provenance, and release history.
- **Junction**: where the three lines meet. A chart in Git is rendered by Argo CD and run by Kubernetes.

The terminal and editor open as drawers over the map, and the commands you run change the same simulated world the map shows. Everything runs in the browser from locally bundled assets. There is no backend, account, network call or real cluster.

![Campaign metro map with the four lines and tonight's shift](docs/screenshots/campaign.png)

### Screens

All screenshots are 1440 × 900, dark theme. The light theme is available from the top bar.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/campaign.png" alt="Campaign" width="100%"><br><b>Campaign</b><br>The metro map with four lines and tonight's shift</td>
<td width="50%"><img src="docs/screenshots/line-kubernetes.png" alt="Kubernetes City line" width="100%"><br><b>Kubernetes City line</b><br>All 15 stops, from Living Cluster to Drain the Island</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/mission-city.png" alt="Mission stage" width="100%"><br><b>Mission stage</b><br>Objective card, live cluster map and timeline</td>
<td width="50%"><img src="docs/screenshots/mission-quota-wall.png" alt="Quota Wall" width="100%"><br><b>Quota Wall</b><br>A ResourceQuota blocks Pod creation at 3 of 5</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/mission-liveness.png" alt="Liveness Guard" width="100%"><br><b>Liveness Guard</b><br>The kubelet restarts frozen containers on its own</td>
<td width="50%"><img src="docs/screenshots/mission-railway.png" alt="GitOps Railway" width="100%"><br><b>GitOps Railway</b><br>Git, repo server and the Argo CD application</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/mission-factory.png" alt="Helm Factory" width="100%"><br><b>Helm Factory</b><br>Values streams, provenance and release shelves</td>
<td width="50%"><img src="docs/screenshots/play.png" alt="Play" width="100%"><br><b>Play</b><br>An on-call shift with error budget and packet trace</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/architecture.png" alt="Architecture" width="100%"><br><b>Architecture</b><br>Watch each control-plane and node component work</td>
<td width="50%"><img src="docs/screenshots/atlas.png" alt="World atlas" width="100%"><br><b>World atlas</b><br>All four lines with live previews</td>
</tr>
</table>

On phones the stage switches to a mission mode: the objective card sits above the map, and the timeline and tools are pinned to the bottom, with drawers opening as bottom sheets.

<img src="docs/screenshots/mobile-mission.png" alt="Mobile mission mode" width="260">

## Run locally

Use Node.js 24.23.0 (pinned in `.nvmrc`) and npm 11.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

Open <http://127.0.0.1:4174/kubeverse/>. Use `npm run dev` for hot reload.

## Missions

| World | Mission | You will |
| --- | --- | --- |
| City | Living Cluster | Apply a Deployment, expose it, disconnect a worker, watch detection, eviction and rescheduling |
| City | Scale-out Sprint | Scale 1 → 4 replicas and prove traffic reaches both workers |
| City | Packet Patrol | Trace DNS → Service → EndpointSlice → Pod; break readiness and watch endpoints drain |
| City | Rolling Update Bridge | Roll an image, ship a bad one, observe the stalled rollout, undo |
| City | Incident: Dark Storefront | Diagnose a Service selector mismatch from evidence and fix it |
| Railway | First Train to Production | Diff Git against live state, sync with ordered waves, verify health separately from sync |
| Railway | Drift Patrol | Cause drift with kubectl, compare manual and self-heal policies, survive a repo outage |
| Railway | Timetable Change | Change desired state through Git and learn why prune is a separate decision |
| Factory | Values Assembly Line | Render a chart, layer values files and `--set`, trace provenance, install |
| Factory | Release Line Recall | Upgrade, ship a bad image, read history, roll back |
| Integrated | Chart to Cluster | Follow a Git-stored chart through Argo CD and see why no Helm release exists |
| Integrated | Open Sandbox | Free exploration with three nodes, manifests, a chart and a manual Argo CD app |

Each mission has a narrative card, sequential objectives, prediction prompts and suggested commands. Alternate valid commands also count. The stage provides:

- object inspection, an X-ray view and packet traces
- a pause / step / rewind timeline with a state hash
- fault injection and a non-mutating what-if comparison
- a shared resource table
- an optional 3D view with an SVG fallback

The campaign also offers **Play**, **Trace Lab**, **Architecture** and **Pager Rush** modes. The **Practice** page has an untimed, locally scored assessment. Dark and light themes, reduced motion and full keyboard control are supported.

Progress lives in tab-scoped `sessionStorage`. A refresh resumes where you left off, and closing the tab ends the session. See the [supported commands](docs/CLI_SPEC.md) and [session behavior](docs/SESSION_SECURITY.md).

## Verify a change

```sh
npm run lint && npm run typecheck && npm test && npm run validate:content && npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

Playwright exercises the production build under `/kubeverse/` in Chromium, Firefox, WebKit and iPhone emulation. See [QA](docs/QA.md) and [implementation status](docs/IMPLEMENTATION_STATUS.md).

## Architecture and publishing

A single deterministic Web Worker owns world state, and the UI sends typed commands to it. The terminal, map, inspector and resource table are all projections of the same snapshot. Vite produces static `dist/` output for the GitHub Pages project path. Every push to `master` that passes all checks deploys to <https://pramodksahoo.github.io/kubeverse/>. See [Architecture](docs/ARCHITECTURE.md), [Mission authoring](docs/CONTENT_SCHEMA.md) and [Deployment](docs/DEPLOYMENT.md).

## License

[MIT](LICENSE). Dependency credits are in [third-party notices](THIRD_PARTY_NOTICES.md).
