# Implementation status

## Phase

This is a local, playable checkpoint with all three worlds and 12 missions. It is not published; the owner controls push and the Pages settings.

## Demonstrated behavior

- **Engine:** a single deterministic Web Worker owns world state (protocol v2). Every mutation is a typed operation in a bounded journal (2000 ops, about 500 KB). State is rebuilt by replay, and an FNV state hash makes replay equality visible. The worker models Deployments, ReplicaSets, Pods, scheduling, readiness, Services, EndpointSlices, node faults, Git, Argo CD and Helm.
- **Kubernetes City (SVG):**
  - The control-plane hall, worker islands and Pod buildings with phase and readiness.
  - Service roads and packet traces built from the recorded hops.
  - An X-ray layer that shows node heartbeat, Pod IPs, container state and Service ClusterIP:port→targetPort.
  - An optional 3D node-level view with a WebGL fallback.
- **GitOps Railway:** Git commits and the remote, the repo server, the Argo CD comparison with Synced/OutOfSync/Unknown status and separate health, sync waves, self-heal, and prune as an explicit opt-in.
- **Helm Factory:** values streams with precedence and provenance, chart templates, rendered manifests and release revisions with rollback.
- **Stage:**
  - A canvas-first layout with a mission card (narrative, sequential objectives, predictions).
  - Event-linked camera focus and an inspector that shows the equivalent `kubectl describe` view.
  - A shared resource table.
  - A timeline with play, pause, step, seek and rewind, and confirmation before branching.
  - Fault injection and a what-if comparison that runs in a separate worker frame.
  - Terminal and editor drawers.
- **Missions:** 12 across the City (5), Railway (3), Factory (2) and Integrated (2, including the Sandbox). Each one has a walkthrough unit test.
- **Practice:** an untimed, locally scored assessment that is saved in the tab session.
- **Session:** `sessionStorage` key `kubeverse:v2:session`. Missions resume after a refresh. Blocked storage is reported with a warning, and corrupt records are preserved rather than overwritten.
- **Access:** keyboard selection, readable labels, reduced motion, mobile mission mode with a fixed timeline and dock, and axe-clean atlas, mission and practice pages.

## Decisions (ADRs)

1. **Terminal:** a DOM log instead of xterm.js. It is lighter, accessible and searchable, and the worker formats all output anyway.
2. **Worlds:** rendered with SVG by default, so every core mission works without WebGL. 3D is optional and lazy-loaded.
3. **Typed commands:** all actions are typed commands to one worker, and the UI only projects worker snapshots. What-if runs on a cloned frame and never touches the live journal.
4. **Session v2:** a new key and schema. A v1 record cannot be replayed, so it is removed with a visible warning and a fresh session starts.
5. **Editor:** CodeMirror, lazy-loaded. Missions are validated with Zod, and ajv and ajv-formats were removed.
6. **Codex conversion:** AGENTS.md and CODEX_MASTER_PROMPT.md were merged into `.github/copilot-instructions.md` and `docs/PRODUCT_BRIEF.md`, and the original files were deleted.

## Verification (actual output)

| Command | Result |
|---|---|
| `npm run lint` · `npm run typecheck` | pass |
| `npm test` | 24 passed (12 mission walkthroughs plus 12 engine tests) |
| `npm run validate:content` | 14 passed |
| `npm run build` | pass. 2.3 MB `dist`. Gzipped sizes: main 198 kB, editor 139 kB, optional 3D 243 kB. Harmless "use client" directive warnings from react-router and lucide. |
| `npm run test:e2e` | 68 passed (Chromium, Firefox, WebKit, iPhone 13) |

## Limitations

- The model is a teaching subset. Detection and eviction use fixed ticks, and only four images are available.
- The Helm template language is a subset (no `include`, `tpl` or `toYaml`). The Argo CD model has one source per Application and no ApplicationSets.
- No `drain`, `exec`, `patch`, `edit` or kubectl contexts. Unsupported commands fail explicitly.
- The 3D view is node-level only. Packet animation in 3D is not implemented.
- The curriculum is far smaller than the PRD's 130-lesson target. There are no timed, multi-task exams and no human usability study yet.
- The cold-start benchmark in `tests/e2e/measure.mjs` was not re-run for this build.

## Next

Add more City missions (ConfigMaps, probes, storage, NetworkPolicy), timed assessments, 3D packet traces, a native conformance fixture for each mission, and Pages publication once the owner approves it.
