# Inventory: what existed before the Night Shift redesign

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
Baseline commit: `889b24f` (master, deployed to https://pramodksahoo.github.io/kubeverse/).
Router: `HashRouter` (react-router-dom 7), so every route below is served at `/kubeverse/#<route>`.

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
Fate legend: **keep** (unchanged behaviour), **restyle** (same behaviour, new tokens and shell), **merge** (content moves into a new screen), **replace** (superseded; removed only after the replacement is verified).

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Routes and pages

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Route | File | What it is | Fate | Where it goes |
| --- | --- | --- | --- | --- |
| `/` | `src/ui/Atlas.tsx` (`Atlas`) | World atlas: 4 world cards with live SVG previews, link to practice | **replace** as the home page | `/` now renders the Campaign metro map. The atlas stays reachable at `/atlas` (restyled) and is linked from Campaign |
| `/missions` | `src/ui/Atlas.tsx` (`MissionIndex`) | Searchable list of all 12 missions | **restyle** | Same route, linked from Campaign ("All missions") |
| `/world/:world` | `src/ui/Atlas.tsx` (`WorldIndex`) | World hero + mission cards for `kubernetes`, `gitops`, `helm`, `integrated` | **restyle** | Same route; each metro line header links to it |
| `/mission/:id` | `src/ui/Stage.tsx` (`StageRoute`) | Canvas-first mission stage: world SVG, X-ray/Trace/Follow lenses, timeline (pause, step, rewind, seek), drawers (terminal, files, events, faults, what-if, inspector, resources), mission card with predictions, 3D view | **restyle** | Same route; every Campaign station opens it. Completing all objectives writes stars to the profile |
| `/practice` | `src/ui/Exam.tsx` | Practice readiness check: concept questions with partial credit plus practical scores from simulation state | **restyle** | Same route, linked from Campaign sidebar |
| `*` | `src/main.tsx` | Unknown location page | **restyle** | Same |
| (new) `/campaign`, `/play`, `/trace`, `/architecture`, `/rush` | new | Night Shift tabs | new | Phase 3 and 4 |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Missions (lessons) — `src/content/missions.ts`

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
Every mission becomes a Campaign station on its metro line. None is dropped.

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Mission id | Title | World | Fate | Campaign line / extra |
| --- | --- | --- | --- | --- |
| `living-cluster` | Living Cluster | kubernetes | **keep** + **merge** | Kubernetes City, stop 1. Also "Tonight's shift" on the Play board (game version), with a link to the full engine mission |
| `scale-out` | Scale-out Sprint | kubernetes | **keep** | Kubernetes City, stop 2; `kubectl scale` is also a Play deck card |
| `packet-patrol` | Packet Patrol | kubernetes | **keep** | Kubernetes City, stop 3; its hop model also feeds Trace Lab |
| `rolling-update` | Rolling Update Bridge | kubernetes | **keep** | Kubernetes City, stop 4; "Bad rollout" Pager Rush alert |
| `selector-mismatch` | Incident: Dark Storefront | kubernetes | **keep** | Kubernetes City, stop 5 (incident stop); "Service with no endpoints" Pager Rush alert |
| `namespaces` | Namespace Neighbourhoods | kubernetes | **new** | Kubernetes City, stop 6 |
| `image-pull-backoff` | Incident: Stuck Delivery | kubernetes | **new** | Kubernetes City, stop 7 (incident) |
| `port-mismatch` | Incident: Wrong Door | kubernetes | **new** | Kubernetes City, stop 8 (incident) |
| `pending-pods` | Incident: Pods Without a Home | kubernetes | **new** | Kubernetes City, stop 9 (incident) |
| `cordon-maintenance` | Maintenance Window | kubernetes | **new** | Kubernetes City, stop 10 |
| `self-healing-pods` | (see catalog) | kubernetes | **new** | Kubernetes City, stop 11 |
| `frozen-container` | (see catalog) | kubernetes | **new** | Kubernetes City, stop 12 |
| `liveness-guard` | (see catalog) | kubernetes | **new** | Kubernetes City, stop 13 |
| `quota-wall` | (see catalog) | kubernetes | **new** | Kubernetes City, stop 14 |
| `drain-island` | (see catalog) | kubernetes | **new** | Kubernetes City, stop 15 |
| `first-sync` | First Train to Production | gitops | **keep** | GitOps Railway, stop 1 |
| `drift-self-heal` | Drift Patrol | gitops | **keep** | GitOps Railway, stop 2; "Argo CD says OutOfSync" Pager Rush alert |
| `git-change-prune` | Timetable Change | gitops | **keep** | GitOps Railway, stop 3 |
| `render-values` | Values Assembly Line | helm | **keep** | Helm Factory, stop 1 |
| `upgrade-rollback` | Release Line Recall | helm | **keep** | Helm Factory, stop 2 |
| `chart-to-cluster` | Chart to Cluster | integrated | **keep** | Junction, stop 1 |
| `sandbox` | Open Sandbox | integrated | **keep** | Junction, stop 2 (free exploration, no stars required) |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Quizzes and assessments

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Item | File | Fate | Where it goes |
| --- | --- | --- | --- |
| Concept questions (`questions`) | `src/ui/Exam.tsx` | **restyle** | `/practice`, unchanged scoring |
| Practical grading from mission progress | `src/ui/Exam.tsx` | **keep** | `/practice` |
| Mission predictions (predict-first) | `src/ui/MissionCard.tsx`, `src/session.ts` | **keep** | Mission stage; answers also count toward mission stars |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Diagrams and visual components

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Item | File | Fate | Notes |
| --- | --- | --- | --- |
| Kubernetes City SVG world | `src/render/City.tsx` | **restyle** | Colours move to tokens |
| GitOps Railway SVG world | `src/render/Railway.tsx` | **restyle** | Colours move to tokens |
| Helm Factory SVG world | `src/render/Factory.tsx` | **restyle** | Colours move to tokens |
| Shared SVG helpers (`Hit`, iso geometry) | `src/render/svg.tsx` | **keep** | |
| Optional WebGL 3D view | `src/render/Scene3D.tsx` | **keep** | Lazy-loaded; WebGL materials keep numeric colours (canvas, not CSS) |
| Mission stage chrome | `src/ui/Stage.tsx` | **restyle** | |
| Terminal drawer | `src/ui/Terminal.tsx` | **restyle** | |
| Editor drawer (CodeMirror) | `src/ui/Editor.tsx` | **restyle** | |
| Inspector drawer | `src/ui/Inspector.tsx` | **restyle** | |
| Resources drawer | `src/ui/Resources.tsx` | **restyle** | |
| What-if drawer | `src/ui/WhatIf.tsx` | **restyle** | |
| Mission card | `src/ui/MissionCard.tsx` | **restyle** | |
| Entity labels | `src/ui/entities.ts` | **keep** | |
| Preferences (reduced motion, light flag in sessionStorage) | `src/ui/prefs.ts` | **replace** | Theme moves to `kv-theme` in localStorage with an inline head script; reduced-motion toggle kept |
| Global stylesheet | `src/style.css` | **restyle** | Literal colours replaced by tokens from `src/styles/tokens.css` |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Engine, content and session (not visual; kept intact)

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Item | File | Fate |
| --- | --- | --- |
| World model, controllers, scheduler, Git, VFS, Helm, Argo CD, CLI, rules, kernel | `src/sim/*.ts` | **keep** |
| Simulation worker | `src/sim/worker.ts` | **keep** |
| Mission schema, catalog, fixtures | `src/content/*.ts` | **keep** |
| Tab session store (`kubeverse:v2:session`) | `src/session.ts` | **keep** |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Assets

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Asset | File | Fate | Replacement |
| --- | --- | --- | --- |
| Project mark (generic glyph) | `public/mark.svg` | **replaced** | `public/brand/*` (Phase 2); `mark.svg` deleted |
| `index.html` head (single favicon, fixed theme colour, inline body colour) | `index.html` | **replace** | Inline theme script, favicon set, manifest, Open Graph tags |
| Baseline screenshots | `tests/e2e/screenshots/*.png` | **keep** | Regenerated by the e2e run |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Tests and tooling

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
| Item | File | Fate |
| --- | --- | --- |
| Engine unit tests | `tests/unit/engine.test.ts` | **keep** |
| Mission walkthroughs | `tests/unit/missions.test.ts` | **keep** |
| Content validation | `tests/content/catalog.test.ts` | **keep** |
| Mission e2e | `tests/e2e/mission.spec.ts` | **keep** (selectors updated only if the shell changes them; reasons in `DECISIONS.md`) |
| Runtime e2e (assets, axe, storage, keyboard, WebGL fallback) | `tests/e2e/runtime.spec.ts` | **keep** |
| Route smoke baseline | `tests/baseline/baseline.spec.ts` | new in Phase 0 |
| CI + Pages deploy | `.github/workflows/pages.yml` | **keep**; already runs on pull requests |
| Spikes | `scripts/spikes/*` | **keep** (historical) |
| Historical contracts | `examples/`, `templates/` | **keep** (not app source) |

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
## Documentation

| README gallery | `docs/screenshots/*.png` | **keep** | Captured from the production preview for the README |
`README.md`, `docs/*.md` (ARCHITECTURE, ASSESSMENTS, CLI_SPEC, CONTENT_SCHEMA, CURRICULUM, DEPLOYMENT, IMPLEMENTATION_STATUS, PRD, PRODUCT_BRIEF, QA, REFERENCE_AND_LICENSES, ROADMAP, SESSION_SECURITY, SIMULATION_ENGINE, SPIKES, TEST_STRATEGY, UX_DESIGN), `THIRD_PARTY_NOTICES.md`, `LICENSE`: **keep**, updated where the redesign changes behaviour.
