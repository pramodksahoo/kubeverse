# Product requirements | KubeVerse v1

## Vision
Infrastructure is no longer invisible. Build a free, open-source, browser-only simulation game for learning real cloud-native engineering. The learner explores three interconnected worlds and sees the consequences of real command syntax and configuration changes. Target: students, junior DevOps engineers, SRE/platform engineers, advanced practitioners and certification candidates. No onboarding gate, signup, accounts, telemetry or cross-device sync.

## Experience principles
A mission begins with a concrete engineering problem, not a lecture. Teach via predict → act → observe → explain → repair → reflect. Reward proven technical outcomes, not clicks, time spent, streaks or random loot. Learners can jump to any topic, repeat safely, pause or use a technical view. Keep real resource names and accurate technical explanations alongside metaphors. No external runtime AI. Browser-only, free hosting on existing GitHub Pages project.

## Personas and stories
| Persona | Story | Acceptance |
|---|---|---|
| New learner | Build a cluster by deploying an app | Can see API/controller/scheduler/kubelet stages and identify them |
| Developer | Change a chart and values | Rendered YAML changes only according to supported semantics; errors explained |
| GitOps engineer | Observe and repair drift | Desired/live differences and self-heal policy determine result |
| SRE | Diagnose an outage | Inspect logs/events/traffic, fix root cause, validate availability |
| Candidate | Practice timed tasks | Score by state, review gaps, restart an equivalent attempt |
| Instructor | Add a scenario | Schema validation and golden solution pass CI without engine changes |

## Functional requirements
| ID | Priority | Requirement / acceptance |
|---|---|---|
| P01 | P0 | World selection and searchable mission map; direct hash routes, no login |
| P02 | P0 | Guided mission with objective cards, explanation, prediction checkpoints and free exploration |
| P03 | P0 | Canvas-first 3D isometric world; select/inspect, pan/zoom, focus, fallback; all commands reflected in canvas |
| P04 | P0 | Real simulated kubectl/argocd/helm/git terminal with history, completion, clear supported-command errors |
| P05 | P0 | Virtual file editor, YAML parse diagnostics and chart diff; explicit apply/save actions |
| P06 | P0 | Shared world with deterministic event scheduling and immutable event log |
| P07 | P0 | Play/pause/step/replay/rewind, bounded branches; replay stable state hash |
| P08 | P0 | Kubernetes workloads, service traffic, readiness, scheduling and fault recovery |
| P09 | P0 | Argo CD Git comparison, manual and auto sync, self-heal, prune, health, wave gates |
| P10 | P0 | Helm supported rendering, values, chart dependency graph and simulated releases |
| P11 | P0 | Integrated chart → Git → Argo CD → Kubernetes pipeline, recovery via Git |
| P12 | P0 | Tiered assessments including visual, knowledge and practical tasks with partial credit |
| P13 | P0 | Anonymous tab session; no idle expiry; refresh/route restoration; explicit reset/export optional |
| P14 | P0 | Accessible keyboard and reduced motion; same learning objectives on 2.5D fallback |
| P15 | P0 | GitHub Pages static deployment; no runtime remote compute, no tracking, no secrets |
| P16 | P1 | Advanced networking/security/storage, multi-cluster, ApplicationSets, chart hooks and OCI model |
| P17 | P1 | Incident arena, side-by-side what-if branch compare, full curriculum expansion |
| P18 | P2 | Community scenario contributions with review; optional downloadable portable progress (explicit only) |

Out of scope: actual cluster access, cloud credentials, actual Helm installs or Git pushes, accredited exams, proctoring, payments, user management, live backend, collaborative sessions, public leaderboards. No claim of full CLI compatibility or complete certification coverage. No need to run Kubernetes to host KubeVerse.

## Learning loops
Guided mode: enter mission → prediction → watch event → operate with terminal/editor → inspect → outcome checks → short debrief → next/try another. Sandbox: choose preset → modify world → inject fault → replay → reset. Incident: observe symptoms (not answer) → investigate → fix → report evidence. Exam: choose world/tier → rules → timed tasks → submit → score and remediation. Each mode retains its own state; entering another mission must not erase prior work.

## Content targets
Public MVP: 15 Kubernetes + 8 Argo CD + 7 Helm + 3 integrated missions = 33; at least 15 practical labs within missions, 5 incidents, 90 original assessment items across tiers. Full roadmap: 60+30+25+15=130 lessons, 75+ labs, 600+ items. Do not show future items as playable. All curriculum items carry version/profile, objectives, support status, citations, duration estimate and accessible alternative.

## Success and quality
No analytics by default; evaluate via local tests and opt-in usability studies. Initial target: 4/5 pilot users can complete first mission unassisted in 10 minutes; 4/5 correctly explain controller reconciliation afterward. Test target: every shipped scenario solvable, every advertised CLI flag tested; zero known critical educational inaccuracies; no backend calls; static build budget and performance gates in TEST_STRATEGY. Proposed targets, not observed measurements.

## Release decision
Phase 1 proof of concept is approved only when a real learner can run commands, see state transitions, fail/recover, rewind, refresh and complete an objective. All later features expand this proven loop, not merely create more screens.
