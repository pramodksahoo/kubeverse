# Simulation kernel specification

## World model and invariants
```
World = { schemaVersion, engineVersion, scenarioId, contentVersion, seed, rngState,
  logicalTick, sequence, clusters, gitRepos, applications, charts, releases,
  virtualFiles, contexts, faults, queue, events }
Cluster = { id, namespaces, nodes, resources, endpointSlices, metrics, network }
Resource = { uid, apiVersion, kind, namespace?, name, generation, spec, status,
  labels, annotations, ownerReferences, resourceVersion }
Event = { id, sequence, tick, type, source, targetUid?, correlationId, data }
ScheduledEvent = { dueTick, priority, enqueueSequence, operation }
```
Resource identity: cluster + kind/API group + namespace + name, stable uid through changes; delete/recreate gets a new deterministic uid. All IDs, generated names and randomness use seeded state. Reject unknown kind, missing namespace, illegal fields, conflicting references, capacity errors. Separate desired spec and observed status. No UI state in world. Canonical ordering and stable serialization, no wall clock inside simulation. Event queue order `(dueTick, priority, enqueueSequence)`; use integer ticks; cap operations and events per advance. Time is simulated, never actual Kubernetes performance. All inputs validated before mutation; unsupported or failed commands yield nonzero code without unintended mutation. Some valid native-style operations can partially succeed only when explicitly modeled and tested.

## Core algorithm
1. INIT loads immutable fixtures, validates runtime/profile and initializes seeded world.
2. COMMAND parse tokens and resolve context; map to typed action; validate; apply atomic initial state changes; enqueue controller work; emit command result and state projection.
3. ADVANCE processes due events in deterministic order; controller reconciles idempotently, enqueues follow-up work if needed; emit structured events and state hash. A bounded event loop prevents infinite reconcile. Reject stale resource generation events or re-evaluate latest state.
4. Projections drive scene animations, inspectors, terminal reads and objective rules; UI events never directly create resources.
5. PAUSE stops advancing logical ticks; STEP consumes next event or specified tick. No background catch-up for lessons. Exam timer is a separate wall-clock deadline.
6. Save canonical snapshots after meaningful actions and at bounded checkpoints. Snapshot includes queue/RNG/virtual files/controller state. SEEK restores nearest checkpoint and replays logged actions, checks hash. A mutation at earlier position creates a new branch or discards future with confirmation. Cap branches and history; show earliest retained point; never silently lose active state.

## Kubernetes MVP controller model
| Operation | Required modeled semantics | Event examples |
|---|---|---|
| Deployment create/update | API validation then desired spec, ReplicaSet creation/adoption for matching template, scale existing RS for replica change | ApiAccepted, DeploymentReconciled, ReplicaSetScaled |
| ReplicaSet | Create/delete Pods with correct owner and labels; no immediate Ready | PodCreated, PodTerminating |
| Scheduler | Nodes ready/schedulable, requests <= allocatable, constraints supported by profile, deterministic tie break | PodScheduled, SchedulingFailed |
| Kubelet | Pending → container waiting → Running; readiness separate; bad image → ImagePullBackOff with bounded retry | ImagePullStarted, ImagePullFailed, ContainerStarted, ReadinessChanged |
| Service | Selector and namespace determine candidate Pods; update EndpointSlice readiness; eligible endpoints for modeled requests | EndpointsChanged, RequestRouted, RequestFailed |
| Rolling update | Distinct RS for template changes; respect modeled maxSurge/maxUnavailable; wait readiness; stalled progress and undo | RolloutStarted, RolloutProgress, RolloutStalled |
| Node outage | Immediate simulated connectivity loss; delayed detection/NotReady; taint/eviction modeled with explicit timings; replacement only if scheduler capacity permits | NodeDisconnected, NodeNotReady, EvictionDue, PodReplaced |
| Cordon/drain | No new scheduling after cordon; drain voluntary evictions and respect supported PDB semantics; PDB not guarantee against involuntary outages | NodeCordoned, EvictionBlocked |
| Network | Explicit source/destination/port, DNS, service backend selection, policy isolation with additive allowed rules in supported model; no universal CNI claim | DnsResolved, PolicyDenied, PacketDelivered |

Default demo fixtures: 2 ready workers, capacity for 3 replicas on remaining worker; nginx demo image fixtures; service `web` selector `app=web`. Initial failure at worker-01 leaves two Pods on disconnected node, one on healthy worker. Do not instantly remove Pods; show desired/live/ready counts separately. After detection, endpoint exclusion, eviction and replacement scheduling, 3 ready on worker-02 if eligible. Scenario can intentionally leave pending due to capacity. Timings configurable and labeled illustrative. Node restoration should not magically rebalance existing Pods.

## Argo CD model
Virtual Git has working tree, index, commit graph, branch refs and separate virtual remote. Commit not visible to Argo until push to virtual remote (or explicit scenario action equivalent). Repo server resolves tracked revision and generates manifests; errors preserve live state. Controller compares normalized desired and live fields with supported ignore rules, tracks revision and managed resource identity. Sync status (Synced/OutOfSync/Unknown) separate from health (Healthy/Progressing/Degraded/Missing/Unknown). Manual sync applies allowed resources; automated sync policy checks revision, retry state and drift. Self-heal only with auto-sync enabled and supported drift conditions; auto-prune separate and allow-empty guard. No reverse live-to-Git update. Implement ordered phases/waves, hooks and health gates for supported fixtures; on failure stop applicable wave and surface reason. Git revert adds new commit. Argo rollback unavailable with automated sync enabled in modeled profile; prefer Git revert. Helm source renders manifests but doesn't create a Helm release. Model differences/limitations in scenario help.

## Helm model
Versioned virtual charts with Chart.yaml, values, templates, dependency fixtures, lock metadata. Precedence: chart defaults, parent overrides for subcharts where applicable, ordered -f files, --set supported flags; document type coercion. Renderer emits manifests/errors and optional provenance. Template without install must not mutate cluster or release. Install creates named namespace-scoped release and revision only on supported lifecycle path; upgrade creates revision, preserves history, failed status as modeled; rollback creates new revision based on target history (not just decrement). Uninstall removes managed resources, with documented supported exceptions. Hooks/dependencies/CRDs/atomic rollback require explicit tests before exposing. Curated registry, no real network. Native Helm fixtures generated in CI; supported subset or WASM gate in ARCHITECTURE.

## Faults and metrics
Fault object `{ id, type, target, startTick, endTick?, params }`; typed inject/remove actions. MVP faults: invalid image, disconnected node, readiness failure, service selector mismatch, repository unavailable, render failure. Additional: network deny, DNS, scheduling capacity, sync hook. Metrics synthetic deterministic counts/latency samples, not measured production values. Avoid huge packet simulations: aggregate requests, animate sampled representative packets. Trace returns reason and hop sequence, not invented success.

## Worker limits and tests
Bound max nodes/resources/commands, action queue, output bytes, file bytes, trace sample count, history size, simulation ticks per request. Initial target 200 resource entities typical maximum, configurable documented. Snapshot schema version check; deterministic tests replay same action stream and compare hash; golden traces for create/scale/fail/recover, drift/prune, Helm render/install/rollback. Controller idempotence and stale event tests. Fuzz parser and schema; all supported behavior tested against native fixtures or documented simplification.
