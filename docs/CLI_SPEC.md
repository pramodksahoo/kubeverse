# Virtual terminal and editor

## Rules

- The terminal is an accessible DOM log (`role="log"`) with a text input. Commands are typed `command` operations sent to the simulation worker; output is whatever the worker's model produced.
- Input is tokenized with shell-like quoting only. There is no real shell, JavaScript evaluation, command substitution, pipes, redirection or network access.
- Unsupported tools, verbs and flags fail with an explicit error and do not change state. They are journaled, but the state hash is unchanged. Modeled-but-unavailable verbs (`edit`, `exec`, `patch`, `port-forward`, `top`, …) explain that they are not modeled.
- `curl` reaches virtual Services only and returns a hop-by-hop trace.
- Keys: ↑/↓ history, Tab completion from the same registry as `help`, Ctrl+L clear. `k` is an alias for `kubectl`.
- Logical time does not advance during a command; use the timeline (play/step) to let controllers reconcile.

## Supported matrix (source of truth: `helpTopics` in `src/sim/cli.ts`)

| Tool | Commands |
|---|---|
| shell | `pwd`, `ls [PATH]`, `cd PATH`, `cat FILE`, `curl http://SERVICE[.NAMESPACE][:PORT]`, `help [kubectl\|git\|helm\|argocd]`, `clear` |
| kubectl | `get nodes\|pods\|deployments\|replicasets\|services\|endpointslices\|events\|namespaces\|all [NAME] [-n NS\|-A] [-o wide\|yaml\|json\|name] [-l app=NAME]` |
| | `describe node\|pod\|deployment\|service NAME` |
| | `create namespace NAME`, `create deployment NAME --image=IMAGE [--replicas=N] [--port=N]` |
| | `apply -f FILE\|DIR`, `delete deployment\|service\|pod NAME \| -f FILE` |
| | `expose deployment NAME --port=N [--target-port=N] [--name=SVC]`, `scale deployment NAME --replicas=N` |
| | `set image deployment/NAME CONTAINER=IMAGE`, `rollout status\|history\|undo deployment/NAME [--to-revision=N]`, `rollout restart deployment/NAME`, `drain NODE [--ignore-daemonsets --delete-emptydir-data --force]`, `create quota NAME --hard=pods=N,requests.cpu=Nm`, `get\|describe\|delete resourcequota` |
| | `logs POD`, `cordon\|uncordon NODE` |
| git | `status`, `add PATH\|.\|-A`, `rm PATH`, `commit -m MSG`, `push [origin main]`, `log [--oneline]`, `diff [--staged]`, `show [COMMIT]`, `revert COMMIT` |
| helm | `template RELEASE CHART [-f FILE] [--set K=V]`, `lint CHART`, `install RELEASE CHART [-f] [--set] [-n NS]`, `upgrade [--install] RELEASE CHART [-f] [--set]`, `rollback RELEASE [REV]`, `uninstall RELEASE`, `list\|history\|status RELEASE`, `get values\|manifest RELEASE` |
| argocd | `app list`, `app get\|diff\|history\|wait\|refresh APP`, `app sync APP [--prune]`, `app set APP --sync-policy automated\|none [--self-heal] [--auto-prune]`, `app rollback APP [ID]` |

## Model scope

- **Images:** `nginx:1.27`, `nginx:1.28`, `postgres:16` and `redis:7.4` exist in the virtual registry. Any other image enters ImagePullBackOff.
- **Supported resources:** Namespaces, Deployments (with ReplicaSets and Pods), Services, EndpointSlices, Nodes and Events. Multi-document YAML is parsed with a safe schema and validated strictly.
- **Scheduling:** CPU and memory requests against node allocatable. Detection and eviction use fixed teaching ticks, not real timings.
- **Helm:** a constrained template subset: `.Values`/`.Release`/`.Chart` lookups, `if`/`else`, pipelines with `default`, `quote`, `squote`, `upper`, `lower`, `trunc`, `int`, `toString`, `eq`, `not`, `required`. Value precedence is chart defaults < `-f` files < `--set`, with provenance. `include`, `tpl`, `toYaml`, `lookup`, random and date functions, and other unsupported expressions fail during rendering. Releases are stored per revision.
- **Argo CD:** Applications compare the Git revision with live state. They support sync waves, manual or automated sync, self-heal, opt-in prune and `Unknown` status when the repo server is down.

## Filesystem and editor

The workspace root is `/workspace`. Paths are normalized, traversal outside the root is rejected, and the workspace is capped at 60 files. The CodeMirror editor keeps a draft buffer separate from the saved file. Save dispatches a typed write. **Apply with kubectl** pre-fills `kubectl apply -f FILE` in the terminal, and the learner presses Enter to run it. Git and chart files live in the same virtual filesystem.
