# Virtual terminal and editor contract

## Rules
xterm.js is presentation only. Parse shell-like quoting/escaping into tokens, no real shell, no JS evaluation, command substitution, arbitrary pipelines or redirection initially. Implement explicit supported options, positional args, equals forms where documented, short aliases. Error for malformed input, unsupported flags, missing file/resource, duplicate object, invalid namespace. Output resembles pinned native tool for supported fixtures, exit code 0 success, nonzero error; stdout/stderr separated. Do not fake success. Provide `help`, `tool --help`, tab completion from same registry and contextual resource/file names. Ctrl+C cancels watch/wait, not an arbitrary host process. Ctrl+L clears terminal view only. `kubectl get -w`, rollout status/wait can be modeled as bounded subscriptions with cancellation and logical-time progress; implement only once tested. Use explicit working directory and context. All outputs text-sanitized; xterm control sequences limited to trusted formatting.

## Initial supported matrix (implementation target; publish actual coverage)
| Tool | Operation | Options / behavior |
|---|---|---|
| kubectl | get pods,deploy,rs,svc,nodes,ns,events,endpointslices | -n, -A where namespaced, -o wide/yaml/json, name, -l equality labels |
| kubectl | describe pod/deploy/node/svc | -n, current state and events |
| kubectl | create namespace NAME | validate and create |
| kubectl | create deployment NAME --image=IMAGE --replicas=N | -n; controller events |
| kubectl | apply -f PATH | -n, safe multi-document YAML; supported resources only; documented simplified apply semantics |
| kubectl | expose deployment NAME --port=N --target-port=N --name=NAME | -n; Service selectors |
| kubectl | scale deployment NAME --replicas=N | -n; desired replicas |
| kubectl | set image deployment/NAME CONTAINER=IMAGE | -n; new rollout |
| kubectl | delete pod NAME / deployment NAME / service NAME | -n; owner/controller behavior; supported cascading policy |
| kubectl | logs POD | -n, -c if supported; virtual logs |
| kubectl | rollout status/history/undo deployment/NAME | -n, --to-revision if supported; bounded watch |
| kubectl | cordon/uncordon NODE | scheduling flag |
| kubectl | config current-context/use-context/get-contexts/set-context --current --namespace | virtual contexts |
| kubectl | drain / auth can-i / exec | later; limited modeled commands only, never host execution |
| git | status/diff/log | local branch, working/index/commits |
| git | add PATH or . | stage virtual files |
| git | commit -m MESSAGE | deterministic commit ID; reject no changes |
| git | push | publish virtual branch to remote; no network |
| git | revert REV | new inverse commit for supported simple histories |
| argocd | app list/get/diff/history NAME | state from app model; -o yaml/json where implemented |
| argocd | app sync NAME | revision and prune flags when supported; queue operation |
| argocd | app set NAME --sync-policy automated/none | auto-sync policy |
| argocd | app set NAME --self-heal / --auto-prune | profile-specific flags; document disable form |
| argocd | app wait NAME | bounded wait with logical clock; status and health independent |
| argocd | app rollback NAME ID | only when supported and auto-sync disabled |
| helm | list -A / -n NS | release status/history |
| helm | lint CHART / template RELEASE CHART | -f PATH, --set KEY=VALUE, -n NS; supported subset |
| helm | dependency list/update CHART | virtual curated dependency resolution |
| helm | install RELEASE CHART / upgrade RELEASE CHART --install | -f, --set, -n; lifecycle model |
| helm | get values/manifest RELEASE / history RELEASE | -n; stored revision data |
| helm | rollback RELEASE REV / uninstall RELEASE | -n; modeled lifecycle |
| shell | pwd, ls, cd, cat, mkdir, touch, clear, help | virtual sandboxed paths |
| shell | curl URL | virtual hosts only; simulated HTTP response/trace; deny external URLs |

Phase 1 must support get nodes, create deployment, get pods, expose, scale, describe, logs, apply, virtual curl and help. Remaining operations unlock with tests. `kubectl exec`, `helm create`, `grep`, `kubectl patch`, piping etc are future coverage until explicitly implemented. No UI promises for unavailable flags. Namespace aliases and resource aliases are registry data. No `sudo`, `ssh`, filesystem escape, real Git or remote registry requests.

## Filesystem/editor
Root `/workspace` with scenario files, Git worktree and chart directories. Normalize paths, reject traversal outside virtual root; max file size and aggregate limit. Monaco/CodeMirror edit buffer separate from saved virtual file. Save dispatches typed write; apply parses saved file, not unsaved draft; dirty indicator and explicit save+apply command. YAML safe parse, reject duplicate keys, dangerous tags, excessive aliases/depth; errors include line/column if possible. Document supported Kubernetes schema fields. Editor diagnostics are informative, not actual cluster validation. Copy command button inserts into terminal; learner executes explicitly.

## Example learner session
```
kubectl get nodes
kubectl create deployment web --image=nginx:1.27 --replicas=3
kubectl get pods -o wide
kubectl expose deployment web --port=80 --target-port=80
curl http://web
kubectl scale deployment web --replicas=4
kubectl get endpointslices
```
Scenario must make these commands solvable with fixture image and virtual DNS. Response before readiness differs from after readiness. Failure injection via world action shares same state. Tests cover alternate valid YAML apply solution, errors and state consistency. Do not present unsupported commands as valid production equivalents without explaining model scope.

## Implemented Kubernetes City profile

| Virtual operation | Supported input |
|---|---|
| Inspect | `kubectl get RESOURCE [NAME]`, `kubectl describe RESOURCE NAME`. Inventory covers nodes, Deployments, ReplicaSets, Pods, Services, EndpointSlices and events. Only the Pod inventory accepts `-o wide`. |
| Deploy | `kubectl create deployment NAME --image=IMAGE [--replicas=N]`. The available image is nginx:1.27. Other image references can enter ImagePullBackOff. |
| Resize | `kubectl scale deployment NAME --replicas=N`, from zero to twenty. |
| Route traffic | `kubectl expose deployment NAME --port=N [--name=SERVICE] [--target-port=N]`, followed by virtual `curl http://SERVICE` (include the Service port when it differs from 80). |
| Inspect container | `kubectl logs POD` reads the modeled running container's startup message. |
| Edit | Save the Deployment YAML in Files and apply it with `kubectl apply -f deployment.yaml`. One Deployment, one container, the default namespace and app labels matching the Deployment name are supported. Changing a running Pod template requires future rollout support. |
| Workspace | `pwd`, `ls`, `cat deployment.yaml`, `help`. |

Scheduling uses profile defaults of 200m CPU and 128 MiB per container when requests are omitted. An exposed Service selects this workload by its app label. Backend selection rotates deterministically. Detection and eviction delays use teaching ticks. The transcript, resource tables, trace and objective predicates share the same worker state.
