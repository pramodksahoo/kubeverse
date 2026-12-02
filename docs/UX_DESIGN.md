# UX design | The cloud-native universe

## Art direction
A playable miniature world with orthographic/isometric camera, carefully lit low-poly infrastructure, clean information design, subtle depth and motion. Avoid generic dark dashboard cards, neon overload, walls of text and meaningless animated particles. Default dark midnight (#0B1220) and accessible light mode; cyan #38BDF8 Kubernetes, warm orange #F59E0B Argo CD, violet #A78BFA Helm; semantic healthy teal, warning amber, critical red plus shapes/text. Inter/Geist or system sans, monospace terminal; local assets. Use labels and real resource names. World canvas is hero, not a small chart. Aim at 70% of usable desktop space before opening drawers.

## Screen A: Universe map
```
┌ KUBEVERSE  Explore | Missions | Challenge Arena     Theme  GitHub ┐
│       Infrastructure is no longer invisible.                    │
│      [Kubernetes City]──[GitOps Railway]──[Helm Factory]         │
│       rotating miniature worlds / integrated corridor           │
│   Resume mission (if any)    Search all missions                │
│   No signup • Open source • Simulated environment               │
└─────────────────────────────────────────────────────────────────┘
```
Each world preview shows a short state-based animation (pauseable); selecting enters mission atlas. Search topic/difficulty/duration. Progress based on current session only. Direct deep links never require visiting home. Blog link optional, separate navigation. Do not use remote stock art as runtime assets.

## Screen B: Mission atlas
World has districts grouped by learning objectives; small miniature props preview concept. Path markers show available, current, completed, challenge; no hard locks. List equivalent with filtering and keyboard focus. Select opens mission briefing: problem, goals, tool profile, estimated time, controls, simulated warning. Continue resumes saved mission, restart confirms reset.

## Screen C: Flagship mission stage
```
┌ ← Atlas     KUBERNETES CITY / Mission 04       2/4 objectives  ⋯ ┐
│ [Brief: Restore service]     [Follow event • X-ray • Technical] │
│                                                                  │
│       Control-plane island / API / scheduler / etcd               │
│           dotted control signals                                 │
│   Client ─ Ingress ─ Service ─── Worker island A                  │
│       packet trace             Pod v1   Pod v2                   │
│                               Worker island B                    │
│       [Selected Pod popover: Ready | Node | Inspect]              │
│   [Inject fault] [Traffic lens]                 [Zoom / focus]    │
│  ──●─────●──────○────  Pause | Step | 1× | Rewind | Branch         │
│ [Terminal ▴] [Files ▴] [Events ▴] [Objectives ▴] [Inspector ▴]    │
└──────────────────────────────────────────────────────────────────┘
```
Canvas full bleed under contextual HUD. Drawers start closed except guided mission instruction and current action. Bottom terminal opens 30–45% height, resizable/maximizable, canvas remains visible unless explicitly maximized. Inspector opens on selection, shows spec/status/owners/events/logs and command shortcut. Click shortcut inserts text, never silently executes. Escape closes overlay; keyboard focus restored. Drawers use same selection and worker state. Overlay explanations appear at event anchor, readable, dismissible, not covering interactive targets.

### Cinematic event choreography (not prerecorded)
Create Deployment: terminal command accepted → brief API pulse → etcd desired spec tile updates → controller highlights ReplicaSet → scheduler beams to eligible node → Pod construction → image pull → readiness probe → EndpointSlice update → traffic packets traverse only eligible paths. Camera follows event if opted in; learner can pause and inspect any step. If command fails, no success animation. Show exact error and affected resource. Animations derive from event IDs and logical progress; pause stops logical time and motion; reduced motion swaps instant states and captions. No forced autoplay sound.

### Signature lenses
X-ray: Pod cross-section shows containers/volumes, control plane details. Packet lens: trace request hop-by-hop (DNS optional, Service/EndpointSlice, policy), mark simulated, highlight failure reason. Scheduler lens: compare candidate capacity and constraints, explain rejected nodes. Time machine: scrub event sequence, snapshot branch when editing past; compare metrics and outcomes. Disaster mode: confirm failure target, show immediate vs delayed effects. Mission objective drawer gives evidence, not command answer unless hint chosen. Use explicit pause/step and keyboard shortcuts with visible labels; avoid conflicts with terminal focus.

## Screen D: GitOps Railway
Railway is a metaphor for control flow, not literal pushing from Git. Git station has revision cards; repo server generates manifests; controller watches desired and live; sync gate applies resources; return telemetry loop. Manual sync button changes world only via adapter. Drift creates visible diverging tracks; policy switches separate auto, self-heal, prune. Two distinct labels for sync and health. Wave schedule shows hooks/health gates; failed job halts applicable stage. Click revision to see YAML diff, Git editor and commit workflow. Technical view uses actual Application resource tree.

## Screen E: Helm Factory
Three feeder belts (chart, values, dependencies) flow into render machine; show override provenance, expression source, output manifest. Dependency graph supports enable/disable and missing/version-conflict errors. Split source/output drawer, highlighted mapping for supported expressions; no source map claim for unsupported constructs. Release history belt shows revisions; install/upgrade/rollback update shared Kubernetes state; render-only never creates release. Failure stops specific render station with real diagnostic.

## Screen F: Challenge Arena / exam
Choose world or integrated, difficulty and untimed/timed. Clear simulated practice label. During exam use compact mission stage and terminal, task navigator, visible deadline, flag/submit, no hints/time travel/fault controls unless task explicitly allows. Confirm submit, automatic submit on deadline, accessible timer not constantly announced. Results show score by objective, explanations, replay of completed attempt after grading, and relevant mission links; no misleading certificate. Practice retry with different seed if supported.

## Responsive/accessibility
Desktop 1440×900, 1280×800; tablet landscape with inspector bottom sheet; phone 390×844 with SVG/list mode and tabbed canvas/terminal/editor. Do not scale tiny desktop screenshot. Keyboard: tab/enter for interactive resource list, arrows for timeline, Space play only outside inputs, Escape close. Provide textual event log, resource table, captions, focus indicator, no color-only statuses; WCAG 2.2 AA target. Reduced motion respected by default from system; user can override. Provide pause for ongoing animation, no flashing. WebGL unavailable/context lost → seamless SVG with same controls/state. No unnecessary audio; if introduced, opt-in/mute.

## Visual review gate
Contributors (and Copilot) must capture actual screenshots of map, mission before/after command, failed/recovered state, railway, factory, exam and mobile fallback when implemented. Inspect at actual resolution; correct clipping, contrast, focus, readable labels, loading and empty/error states. Core world should feel explorable even without game metaphors. Do not generate a static screenshot instead of functional visualization.
