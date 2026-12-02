# Engineering roadmap and phase gates

No fixed delivery estimate. Each phase ships a tested vertical slice; incomplete features remain clearly labeled. Prioritize depth and visual polish over catalog size.

| Phase | Work packages | Exit gate |
|---|---|---|
| 0 Foundation | Inspect repo/master; scaffold strict Vite; hash routes/base; design tokens; worker protocol; snapshot codec; schema; basic CI; 3D and Helm feasibility spikes | Static dist works at /kubeverse/; no runtime external calls; unit/e2e baseline; fallback proof; ADRs recorded |
| 1 Flagship | Universe/atlas; Kubernetes living city; actual create/scale/expose; controller/scheduler/readiness; packet trace; fail node/recover; terminal/editor; guided objectives; rewind and refresh | Full demo trace and alternate YAML solution; real state/CLI/visual agreement; stable replay; fail and recover capacity-dependent; 3D/fallback screenshot reviewed; keyboard/mobile test |
| 2 Kubernetes | Workloads/config/services/DNS/storage/scheduling/rollout; curated faults; 15 initial lessons | Every shipped scenario solvable, conformance fixtures, no placeholder content; unsupported CLI flags explicit |
| 3 GitOps | Virtual Git, repository/controller, desired/live diff, sync and health, policies, wave gates; 8 missions | Manual sync, new commit, drift with self-heal off/on, prune guard, render error, health independent; same world state |
| 4 Helm | Renderer proof; values/dependencies/source mapping supported scope; releases; 7 lessons; integrated 3 missions | Native golden comparisons; malformed templates errors; install/upgrade/rollback; Argo render no release; chart→Git→sync→repair |
| 5 Arena | Three tiers, task isolation, objective rubric, time deadline, flag/submit/results; 90 items, 15 labs/5 incidents | Score reproducibility, reload/expiry, alternate solutions, content checks; no accredited claims |
| 6 Beta | Visual polish, accessibility, performance, license review, documentation, Pages workflow | All quality gates pass; 33 working missions; actual screenshots; production base URL test; deployment user-authorized |
| 7 Expansion | 130 lessons, 75+ labs, 600+ items, additional advanced models | Each capability tested and versioned; no fake parity |

## Initial implementation backlog
FND-01 repo inspection/README; FND-02 Vite config and CI; FND-03 typed schema and worker; FND-04 session codec; UX-01 canvas and fallback; UX-02 atlas; SIM-01 resources; SIM-02 clock/queue; SIM-03 controllers; CLI-01 parser/registry; CLI-02 get/create/apply; SIM-04 service routing; SIM-05 node fault; SIM-06 replay; UX-03 event animations; UX-04 terminal/editor; EDU-01 mission and rubric; QA-01 native fixtures and E2E; ARGO-01 Git; ARGO-02 reconciliation; HELM-01 renderer; HELM-02 releases; EXAM-01 grading; EXAM-02 deadline/results; RELEASE-01 Pages.

## First demo acceptance script
Open /kubeverse/#/world/kubernetes/mission/living-cluster; no login. Run `kubectl get nodes`; create deployment web with three replicas; observe Pending/Scheduled/Running/Ready via step controls; expose service; run virtual curl; inspect packet path. Inject worker-01 failure; see connectivity loss then detection/eviction/replacement, healthy node capacity permits recovery; verify three Ready. Rewind before fault, confirm identical replay hash; branch with reduced capacity and see pending. Reload page and confirm state restored, navigate away and back. Switch fallback and repeat key controls. Complete objective, take one practice assessment. Screenshot actual states. No network except project assets. Every claim in report linked to test/actual screenshot, not aspirational.
