# Copilot instructions: KubeVerse

KubeVerse is a static, client-only DevOps learning simulator built with React 19, Vite 8 and strict TypeScript, using npm and Node 24 (`.nvmrc`). It is published to GitHub Pages at `/kubeverse/` (the `base` in `vite.config.ts`). Learners explore three connected worlds, Kubernetes City, GitOps Railway and Helm Factory, all running on one deterministic simulation. The simulation is the product. A learner must be able to predict, operate, observe, diagnose and recover infrastructure.

Read `docs/PRODUCT_BRIEF.md` (scope), `docs/PRD.md` and the other specs in `docs/` before larger changes. Record each phase, its decisions and the *actual* command output in `docs/IMPLEMENTATION_STATUS.md`. `examples/` and `templates/` are historical contracts, not app source.

## Mission

You are a senior frontend engineer and design engineer. Rebuild the frontend of https://github.com/pramodksahoo/kubeverse (live at https://pramodksahoo.github.io/kubeverse/) so it matches the reference page `design-reference/kubeverse-night-shift.html`. Keep every existing lesson, page and working feature. Add four things:

- A new color palette with a **Light mode and a Dark mode** and a seamless switch.
- A **game-based learning experience** (campaign, play board, packet trace, drills, XP).
- A complete **interactive Kubernetes architecture simulator** that animates every kubectl command from the control plane to a Pod.
- A properly designed **KubeVerse logo** and brand assets.

You deliver only when the full end-to-end test suite passes. Partial delivery is not delivery.

## Non-negotiable rules

- **Never break anything.** Delete nothing until its replacement is verified. Existing content and routes must still work, including under the GitHub Pages base path `/kubeverse/`.
- **The reference is the source of truth** for look, motion and scenario data. Reimplement it cleanly in the repo's own stack and structure. Do not paste the prototype file in as the app.
- **No invented Kubernetes facts.** Use the facts in this prompt and in the reference. If you are unsure, mark it `TODO(verify)` and list it in the final report.
- **No secrets, no tracking, no runtime network calls** except fonts if you choose not to self-host them. Prefer self-hosting fonts. Add a dependency only when it does real work, pin its version, and justify it in `DECISIONS.md`.
- **Do not ask questions mid-way.** Pick the safest option, record it in `DECISIONS.md`, and keep going.
- **Stop condition.** If a phase gate fails, fix it before starting the next phase. Never skip a failing test, never weaken a test to make it pass, never claim something works that you did not run.

## Working protocol (so nothing is forgotten or broken)

1. **Create `PROGRESS.md` first.** List every phase and task below as a checklist. Update it after every task. Mark a task done only with evidence: paste the command and its output (test counts, build result) under the task.
2. **Commit after every task** with the message `phase-N: task name`. After each phase passes its gate, tag it `checkpoint/phase-N`.
3. **Keep the tree green.** If a change breaks the build or a test, fix it or revert that commit before doing anything else.
4. **Resume protocol.** At the start of every session, and any time you lose context: read `PROGRESS.md`, `DECISIONS.md` and `git log -20`, run the baseline test command, then continue with the first unchecked task. Never redo a finished task. Never restart the plan.
5. **Keep three living files:** `PROGRESS.md` (what is done and the evidence), `DECISIONS.md` (every choice you made and why), `docs/INVENTORY.md` (what existed before, and where each piece went).
6. **Gate every phase.** Run the full test suite before closing a phase. A phase is closed only when its gate lines below are all true.
7. **Work in small steps.** One component or one scenario at a time. Run it in a real browser after each step, not only in unit tests.

## Phase 0: Discover and lock a baseline

1. Inspect the repo: framework, bundler, router, package manager, build and test commands, deploy workflow, base path, assets, content sources.
2. Write `docs/INVENTORY.md`: a table of every page, lesson, quiz, diagram and asset with its route, its file, and what happens to it (**keep**, **restyle**, **merge into a mission**, **replace**). Nothing may be left unlisted.
3. Open the reference page in a browser. List every screen and interaction in `docs/REFERENCE-MAP.md`: Campaign, Play, Trace Lab, Architecture, Pager Rush, theme toggle, profile, badges.
4. Install, build and run the existing tests. If there are no tests, add Playwright smoke tests that load every existing route, assert HTTP 200 and zero console errors, and save screenshots at 1440x900 and 390x844 to `tests/baseline/`.

**Gate:** the baseline build and tests pass, the inventory covers every existing route, and both are committed.

## Phase 1: Design system, palette and themes

Copy **every** token value from the reference file's `:root`, its `@media (prefers-color-scheme: light)` block and its `:root[data-theme="light"]` block. These are the anchor values:

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#0A1220` | `#F2F6FC` | page ground |
| `--panel` | `#132039` | `#FFFFFF` | cards and panels |
| `--ink` | `#EAF1FB` | `#0E1A33` | main text |
| `--k8s` | `#58A6FF` | `#1D63D6` | Kubernetes line, primary accent |
| `--argo` | `#FF9F57` | reference value | GitOps line, external things |
| `--helm` | `#A98BFF` | reference value | Helm line |
| `--junc` | `#F472B6` | reference value | Junction line |
| `--gold` | `#F5C451` | `#E8A317` (text on it: `--gold-ink #8F5A00`) | selection, rewards |
| `--go` / `--on-go` | `#6BB0FF` / `#06142B` | `#1F5FD6` / `#FFFFFF` | primary buttons |

Also carry over the flow-kind colors (`--c-req`, `--c-write`, `--c-watch`, `--c-resp`, `--c-data`, `--c-health`), the pod and node tile tokens, `--board-bg`, and the status tokens (`--ok`, `--warn`, `--bad` with their tints).

**Theme behavior**

- Define every color as a token on bare `:root`. Light values live under the light selectors above. Components never use a literal color. Add a test that fails when a hex color appears outside the token files.
- With no saved choice, follow the system setting. The toggle (sun and moon icon, top bar) saves `light` or `dark` to `localStorage` under `kv-theme`, inside try/catch, and the app must work when storage is blocked.
- Set `data-theme` from an inline script in `<head>` **before first paint** so reload never flashes the wrong theme. Set `color-scheme` per theme.
- On switch, add a `theming` class for 500 ms that transitions background, border and text color over 0.4 s. Remove it afterwards so normal interactions stay snappy.
- Contrast: text 4.5:1 or better, UI parts and icons 3:1 or better, in **both** themes. Verify with axe, not by eye.

**Type and motion**

- Fonts: Unbounded (display headings), Figtree (UI and body), JetBrains Mono (commands, ports, data). Self-host with `font-display: swap` and real fallback stacks.
- Keep one type scale and one spacing scale. Body line length stays under 70 characters.
- Animate `transform` and `opacity` only. Packet travel uses `requestAnimationFrame`. Pause animation when the tab is hidden. Under `prefers-reduced-motion`, replace travel and pulses with short fades and instant state changes.

**Gate:** a token page or Storybook story shows every token in both themes. The theme toggle works on every route. axe reports zero serious or critical issues in both themes.

## Phase 2: The KubeVerse logo and brand assets

The current logo is a small generic glyph. Replace it with a designed mark that carries the product idea: the curriculum is a **metro map** with four lines (Kubernetes City in blue, GitOps Railway in orange, Helm Factory in purple, Junction in pink).

**Concept: a K drawn as a metro line.**

- On a 48 x 48 grid, draw a vertical stem from (14, 10) to (14, 38). Two arms leave it at a junction at (14, 24): one to (34, 10), one to (34, 38).
- Stroke 4.5, round caps and joins, in `--ink`.
- Stations: a ring (panel fill, 3-unit stroke, radius 4.5) at the junction in `--junc`, at the upper arm end in `--k8s`, at the lower arm end in `--argo`, and at the stem top in `--helm`. The stem bottom is a plain round cap.
- Refine the geometry by eye. The K must read as a K at 16 px, with optical balance between the arms and even station spacing. Render it at 16, 24, 32, 64 and 256 px in both themes and iterate until it is crisp. At 16 px drop the rings and keep one accent.

**Wordmark.** "KubeVerse" in Unbounded 700, letter-spacing -0.02em, one color (`--ink`). Convert the text to outlined paths in the exported SVGs so it never depends on font loading.

**Deliverables** (in `public/brand/` and referenced from the HTML head and the web manifest):

| File | Purpose |
| --- | --- |
| `logo-mark.svg` | the K alone, token colors |
| `logo-lockup-horizontal.svg` | mark and wordmark side by side (header) |
| `logo-lockup-stacked.svg` | mark above wordmark (splash, README) |
| `logo-mono.svg` | single color via `currentColor` |
| `favicon.svg` | adapts to light and dark with `prefers-color-scheme` inside the SVG |
| `favicon.ico` | 16, 32 and 48 px for old browsers |
| `apple-touch-icon.png` | 180 x 180, solid background |
| `icon-192.png`, `icon-512.png` | manifest icons, plus a maskable 512 |
| `og-image.png` | 1200 x 630 social card with lockup and tagline |

Build a `<Logo variant size />` component that inlines the SVG with token colors, so the logo follows the theme. Give the header link `aria-label="KubeVerse home"`.

**Motion.** On first load the three terminal stations light up once in sequence over 600 ms. On hover a small packet dot runs along the K path once. No looping animation. Reduced motion shows the static mark.

**Brand rules.** Write `docs/BRAND.md` with clear space (the junction ring diameter on every side), minimum sizes (mark 16 px, lockup 96 px wide), approved color pairings, and don'ts (no stretching, no recoloring stations, no shadows).

**Gate:** visual snapshots of the logo at all sizes in both themes are committed. The head contains the favicon, apple-touch-icon, manifest and Open Graph tags. No page still references the old logo.

## Phase 3: App shell and the game experience

**Shell.** A top bar with the logo, five tabs (Campaign, Play, Trace Lab, Architecture, Pager Rush), the rank and XP bar, the streak, the theme toggle and a sound toggle. Sound is **off by default** and plays only after the user turns it on. Each tab is a route that survives reload and the back button.

**Campaign.** A metro map with four lines: Kubernetes City, GitOps Railway, Helm Factory, Junction. Each mission is a station. Finishing a station unlocks the next and awards up to three stars. Show "Tonight's shift" as the featured mission and a daily quest card. Every lesson in `docs/INVENTORY.md` becomes a mission, a Trace Lab station or a card in the command deck. No lesson is dropped.

**Play board.** A night-city board: control plane, client, DNS, a `svc/web` service, and two worker nodes with Pod slots.

- A command box and a command deck of cards (reads and changes). Typing a command or tapping a card runs it.
- A request leaves the client as a packet, follows the real path, and leaves a trail on a **packet trace line** (a metro line of stations with a clickable hop list and a packet passport showing source, destination and result).
- Error budget as three hearts, availability as a bar, a combo counter, a hint button that costs XP, and a predict card that rewards calling the Pod before the request flies.
- Landscape layout for wide screens and a portrait layout for phones. Layout changes must not overlap any text or control.

**Trace Lab.** Pick a scenario and replay a request station by station with an explanation of each hop.

**Pager Rush.** Timed drill, 12 seconds per question, three hearts, streak bonus.

**Progress.** XP and ranks (Deckhand 0, Operator 200, Navigator 500, Helmsman 1000), eight badges (First packet, Oracle, Trace reader, Frame by frame, Firefighter, Flawless, Rush hour, Three stars), stars per mission. The reference keeps these in memory for the demo. In the real app persist them to `localStorage` under a versioned key (`kv-profile-v1`) with try/catch, add a "Reset progress" button, and migrate safely if the shape changes.

**Gate:** a person can start from Campaign, play a mission to the end, earn XP and a badge, reload, and still have their progress. No overlap or horizontal scroll at 1440, 1024, 768 and 390 px wide.

## Phase 4: The architecture simulator

Port the reference's **Architecture** tab. Its data (components, edges, internals, scenarios) is in the reference file, in the blocks named `COMP`, `EDG`, `INTERNALS`, `INFO` and `SCEN`. Move that data into typed files (for example `src/data/architecture/*.ts`) and keep the engine separate from the data.

**The map** is one SVG, viewBox 1190 x 680, with four zones: *Your machine* (kubectl), *Control plane*, *Worker node 1* and *Worker node 2*, and *Outside the cluster* (load balancer, internet user).

| Zone | Components |
| --- | --- |
| Control plane | kube-apiserver (center), etcd, Scheduler, Controller Manager |
| Each worker node | kubelet, kube-proxy, containerd, CNI plugin, a tray with 3 Pod slots |
| Outside | kubectl, load balancer, internet user |

The control plane is hub and spoke: etcd, the scheduler and the controller manager talk **only** to the API server, never to each other. Every connection is drawn as a path with a port chip.

| Connection | Label |
| --- | --- |
| kubectl to API server | HTTPS :6443 |
| scheduler, controller manager to API server | HTTPS :6443 (watch and write) |
| API server to etcd | gRPC :2379 |
| API server to kubelet | :10250 (logs, exec) |
| kubelet to API server | watch, status and Lease heartbeat |
| kubelet to containerd | CRI |
| node to node | VXLAN UDP :8472 |
| load balancer to node | NodePort :30080 |
| internet user to load balancer | HTTPS :443 |

**Seven scenarios**, each a list of steps with narration, a plain-language "Under the hood" note, the packets that travel, the internals that light up, and a state change.

1. `kubectl apply -f deployment.yaml` (17 steps): REST call, the API server pipeline, etcd write, watch events, ReplicaSet controller, scheduler filter, score and bind, kubelet pulls and starts containers through CRI, the CNI assigns IPs, status goes back, desired state equals actual state.
2. `kubectl scale deployment web --replicas=5`: change a number, add two Pods.
3. `kubectl delete pod web-x7m2`: the Pod terminates and the controller replaces it.
4. `kubectl get pods`: the read path only.
5. `kubectl logs web-x7m2`: the control plane reaches a worker through kubelet :10250.
6. `curl https://shop.example.com`: load balancer, NodePort, kube-proxy iptables DNAT, CNI, VXLAN, the Pod, and back.
7. Heartbeats and node failure: Lease every 10 s, node monitor grace 40 s, taint, eviction after the 300 s toleration, replacement Pods land on the healthy node.

**Kubernetes facts that must stay accurate.**

- The API server runs requests through authentication, authorization, mutating admission, schema validation, validating admission, then persists to etcd. Only the API server talks to etcd.
- etcd replicates writes with Raft and commits on a majority.
- Controllers and the scheduler use watches and informers on the API server. They do not poll etcd.
- The scheduler filters nodes, scores the rest, then **binds** by writing `spec.nodeName` through the API server. It starts nothing.
- The kubelet watches for Pods bound to its node and creates containers through the CRI runtime. The CNI plugin assigns the Pod IP.
- A Service is backed by EndpointSlices. kube-proxy turns them into iptables rules (DNAT to a Pod IP).

**Engine behavior to reproduce.**

- Player controls: Play and Pause, next and previous step, jump by clicking a step dot, speed Slow, 1x and 2x, and keyboard (right and left arrows to step, space to play or pause).
- Cluster state is **pure and replayable**: the state at step N is computed by replaying steps 0 to N on a fresh copy of the initial state. Stepping backward and forward must always show the same state for the same step.
- Each step: highlight the active components, send labeled packets along the named connections (several can travel in parallel), light up the component's internal stages in order, then apply the state change. Pod cubes appear as pending (dashed), become Running, turn red when Terminating, and show unknown when their node is down.
- A cancellation token stops all animation and timers when the user changes scenario, steps manually or leaves the route. Nothing may keep running in the background.
- Side panels: narrator, "Inside the component" (numbered stages that light up), cluster state (etcd keys and a Pod table with phase chips), and an inspector (click a component to see its role, port, what breaks if it fails, and its connections, which turn gold on the map).
- Lens filter: Everything, Control plane, Network. A toggle hides or shows the port chips.
- A typed command is matched to the nearest scenario. If it differs from the simulated one (for example another replica count), show a short message saying what the simulation actually does.
- On narrow screens the map scrolls sideways inside its own container and follows the active component.

**Gate:** a schema test proves every step references existing connections and valid internal stage indexes. All seven scenarios play start to finish and end in the expected state.

## Phase 5: Quality bar

- **Responsive.** Test at 1440, 1024, 768 and 390 px wide. The page never scrolls sideways. Only the architecture map and code blocks scroll inside their own containers. Keep a 16 px side gutter and respect device safe areas.
- **Accessibility.** Everything works from the keyboard with a visible focus ring. Buttons that toggle use `aria-pressed`. The narration panel is an `aria-live="polite"` region. Each SVG has a title and a text description, and every component is focusable with a meaningful label. Color is never the only signal: Pod state also shows an icon and a word. Honor `prefers-reduced-motion`.
- **Performance.** Largest Contentful Paint under 2.5 s and Cumulative Layout Shift under 0.1 on a mid-range phone profile. Lazy-load the Architecture and Trace Lab code. Remove every timer, listener and animation frame when a route unmounts.
- **Content integrity.** Copy is plain language, sentence case, active voice. Buttons say what happens ("Start the shift", "Run"). Errors say what went wrong and how to fix it.
- **Cleanliness.** No console errors or warnings, no dead code from the old design, no unused assets, lint and type checks pass.

**Gate:** lint, type check and production build pass. Lighthouse meets the thresholds in Phase 6.

## Phase 6: Testing (full end-to-end, before delivery)

Run the **production build** served under the real base path (`/kubeverse/`), not the dev server. Use Playwright for end-to-end tests. Run the whole suite three times in a row. Any flaky test counts as a failure and must be fixed, not retried.

**Matrix:** Chromium, Firefox and WebKit, at 1440 x 900, 1024 x 768 and 390 x 844, in dark and light.

**Unit and component tests**

- Cluster state replay: the state at step N equals the replay of steps 0 to N, for all seven scenarios.
- Scenario schema: every step references existing connections, valid internal stage indexes and valid state operations.
- Command parser: each supported command maps to the right scenario, unsupported input shows the message.
- Theme logic: system default, saved choice, blocked storage.
- XP, ranks, badges, stars and profile migration.

**End-to-end tests**

| Area | What must pass |
| --- | --- |
| Baseline parity | Every Phase 0 baseline test still passes, or is updated with the reason written in `DECISIONS.md` |
| Theme | Toggle works on every route, choice survives reload, no flash of the wrong theme, system change is followed when nothing is saved |
| Navigation | All routes load, deep links and back button work under `/kubeverse/` |
| Campaign and Play | Start a mission, run commands, send requests, packet trace shows each hop, win and lose paths, XP and badges awarded, progress survives reload |
| Trace Lab | Pick a scenario, replay, open a station |
| Pager Rush | Correct answer, wrong answer, timeout, game over |
| Architecture | All seven scenarios play to the end and the final state is correct (for example, apply ends with 3 Running Pods and the right etcd keys). Step forward and back gives identical state. Click a step dot to jump. Speed, lens and port-chip toggles work. Inspector shows the right ports and neighbors. Typed commands run the right scenario. Keyboard shortcuts work. Changing scenario mid-animation leaves no stray packets or timers |
| Logo and brand | Logo renders in both themes and at every size, favicon and manifest are served, no old logo remains |
| Reduced motion | With reduced motion on, no packet travel runs longer than a fade |
| Resilience | App works with `localStorage` blocked and with JavaScript errors absent from the console |
| Network | No failed requests and no requests to third parties (fonts excepted only if not self-hosted) |

**Quality checks**

- axe-core: zero serious or critical issues on every route, in both themes, at desktop and phone size.
- Visual regression: a screenshot for every route, theme and viewport. Review each image yourself for overlap, clipping and low contrast. Fix what you see.
- Lighthouse on the production build: performance 90 or higher, accessibility 95 or higher, best practices 95 or higher, SEO 90 or higher.
- CI: add a GitHub Actions workflow that runs lint, type check, unit tests, build and the Playwright suite on every pull request.

**Gate:** everything above is green three runs in a row. Attach the test report, the Lighthouse report and the screenshot set to the PR.

## Definition of done and delivery

Deliver only when every line is true:

- [ ] `PROGRESS.md` shows every task checked, each with evidence.
- [ ] `docs/INVENTORY.md` shows every old page and lesson mapped and working.
- [ ] Light and Dark mode work everywhere and the theme never flashes.
- [ ] The new logo and all brand assets are in place and the old logo is gone.
- [ ] Campaign, Play, Trace Lab, Pager Rush and Architecture all work end to end.
- [ ] All seven architecture scenarios play to the correct final state.
- [ ] The full Phase 6 suite passed three runs in a row on the production build under `/kubeverse/

**Final report** (in the PR description and in chat), in this order:

1. What changed, in five lines or fewer.
2. A table of test results: suite, tests passed, tests failed, runs.
3. Lighthouse scores and axe results per route.
4. Screenshots: each route, both themes, desktop and phone.
5. Decisions made (from `DECISIONS.md`) and every `TODO(verify)`.
6. Known limits, stated plainly. If something is not finished or not verified, say so. Never report a feature as working unless you ran it.
7. How to run the app, the tests and the deploy.

Then stop and wait for the owner's review.

## Commands

```
npm ci
npm run dev                  # Vite dev server
npm run lint                 # eslint src tests
npm run typecheck            # tsc --noEmit
npm test                     # vitest run tests/unit (engine + mission walkthroughs)
npm run validate:content     # vitest run tests/content (catalog/schema checks)
npm run build                # build before e2e; Playwright serves `vite preview` on :4173
npm run test:e2e             # Playwright: chromium, firefox, webkit, iPhone 13 (reduced motion)
```

Single tests:
- `npx vitest run tests/unit/engine.test.ts -t "replays"`
- `npx playwright test tests/e2e/mission.spec.ts --project=chromium -g "living cluster"`
- Set `KUBEVERSE_SCREENSHOTS=tests/e2e/screenshots` to make the e2e tests write chromium and mobile screenshots.

CI (`.github/workflows/pages.yml`) runs lint, typecheck, test, validate:content, build and e2e. A passing push to `master` deploys to https://pramodksahoo.github.io/kubeverse/ (pull requests only run checks), so don't push to master without the owner's authorization.

## Architecture

- **The engine is pure and deterministic.** It lives in `src/sim/`:
  - `model.ts` holds the World types.
  - `k8s.ts` holds the controllers, scheduler, node lifecycle, endpoints and requests.
  - `git.ts` and `vfs.ts` model the virtual Git repo and filesystem.
  - `helm.ts` is a safe Go-template subset with value provenance.
  - `argocd.ts` handles compare, sync waves, self-heal and prune.
  - `cli.ts` is the virtual terminal.
  - `rules.ts` evaluates objectives.
  - `kernel.ts` provides `apply`, `replay`, `whatIf`, `stateHash` and fault injection.
- **One Web Worker owns world state** (`src/sim/worker.ts`). Every mutation is a zod-validated `Op`: `command`, `step`, `save` or `fault`. Requests carry `{protocol: 2, session, epoch, id}`, and the worker rejects stale or foreign messages. The UI and terminal are projections only.
- **Journal and replay.** State is `ops.reduce(apply, startFrame(mission))`. Seek, reset, reload and what-if all rebuild from the journal, which is bounded at 2000 ops and 500 KB. Never fake terminal output or animate a state the model doesn't hold.
- **Session.** `src/session.ts` keeps an anonymous, tab-lifetime store in `sessionStorage` under `kubeverse:v2:session`. Nothing goes to localStorage or IndexedDB. A corrupt record is protected until the user resets. Blocked or oversized storage shows a visible warning.
- **Content.** Missions live in `src/content/missions.ts`. Strict zod schemas in `schema.ts` parse them through `catalog.ts`, and fixtures are in `fixtures.ts`. Objectives are declarative rule types that `rules.ts` evaluates against real state, so alternate valid commands or YAML pass too. Every mission needs an engine walkthrough in `tests/unit/missions.test.ts`.
- **UI.**
  - `src/ui/Stage.tsx` is the canvas-first mission stage. It provides world tabs, the X-ray, Trace and Follow lenses, the timeline (pause, step, rewind and seek), drawers (terminal, files, events, faults, what-if, inspector) and keyboard shortcuts.
  - `src/render/{City,Railway,Factory}.tsx` are SVG worlds drawn purely from World state. Their entity ids match event targets, which is how event-linked camera focus works.
  - The Inspector and Resources views run real CLI commands against a `structuredClone`, so they always agree with the terminal.
  - The WebGL view (`Scene3D`) is optional and lazy-loaded. Every mission works in the 2.5D SVG view.
- Physical state and control-plane observation are modeled separately. For example, a disconnected node keeps advertising endpoints until the node controller detects it. Preserve these semantics: control vs. data plane, readiness vs. liveness, Git desired vs. live, Helm render vs. release.

## Non-negotiable constraints

- Static only. No backend, runtime API, remote CDN, accounts, auth cookies, tracking or runtime AI. No real shell, `eval`, real network/curl, credentials or arbitrary remote chart imports. Unsupported commands and features must fail explicitly; the supported matrix is in `docs/CLI_SPEC.md`.
- Accessibility. Provide keyboard access to every map object (`Hit` in `src/render/svg.tsx`), readable labels, reduced motion (jump instead of animating), a WebGL fallback and a mobile mission mode at ≤820px. No mandatory lesson locks, manipulative gamification, filler animation or inert buttons.
- Use original or licensed assets only. Preserve the MIT `LICENSE` and `THIRD_PARTY_NOTICES.md`. Don't copy text or assets from the kubernetes-visual reference.
- Pin exact dependency versions and keep `package-lock.json` in sync. Avoid unnecessary libraries.
- Add tests for new behavior: engine unit tests, content tests, and e2e tests under the `/kubeverse/` base covering refresh, blocked storage, keyboard and mobile. Inspect desktop and mobile screenshots after UI changes. Never claim results that weren't run.
