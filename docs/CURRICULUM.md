# Curriculum | 130 proposed missions

MVP = 33 named lessons (15 Kubernetes, 8 Argo CD, 7 Helm, 3 integrated). Remaining entries are roadmap, not implemented. Each lesson must have original narrative, official references, supported profile, step/inspect interactions, objective predicates, golden trace and accessible fallback. A lesson title is not completed content. Mark available only after acceptance tests.

| World | Full | MVP |
|---|---:|---:|
| Kubernetes | 60 | 15 |
| Argo CD | 30 | 8 |
| Helm | 25 | 7 |
| Integrated | 15 | 3 |

## Mission inventory

### K01 · Kubernetes — Foundations (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K01-01 | Containers and orchestration | MVP | Inspect the modeled containers and orchestration behavior; predict a change, execute a supported action and verify the resulting state. |
| K01-02 | Control plane and worker nodes | MVP | Inspect the modeled control plane and worker nodes behavior; predict a change, execute a supported action and verify the resulting state. |
| K01-03 | API server and etcd | Expansion | Inspect the modeled api server and etcd behavior; predict a change, execute a supported action and verify the resulting state. |
| K01-04 | Controllers and reconciliation | MVP | Inspect the modeled controllers and reconciliation behavior; predict a change, execute a supported action and verify the resulting state. |
| K01-05 | Scheduler and kubelet | Expansion | Inspect the modeled scheduler and kubelet behavior; predict a change, execute a supported action and verify the resulting state. |

### K02 · Kubernetes — Workloads (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K02-01 | Pod lifecycle | MVP | Step through Pending, scheduling, image pull and readiness; inspect Pod conditions. |
| K02-02 | ReplicaSets and Deployments | MVP | Inspect the modeled replicasets and deployments behavior; predict a change, execute a supported action and verify the resulting state. |
| K02-03 | Scaling and self-healing | MVP | Inspect the modeled scaling and self-healing behavior; predict a change, execute a supported action and verify the resulting state. |
| K02-04 | Jobs and CronJobs | Expansion | Inspect the modeled jobs and cronjobs behavior; predict a change, execute a supported action and verify the resulting state. |
| K02-05 | DaemonSets | Expansion | Inspect the modeled daemonsets behavior; predict a change, execute a supported action and verify the resulting state. |
| K02-06 | Multi-container Pods | Expansion | Inspect the modeled multi-container pods behavior; predict a change, execute a supported action and verify the resulting state. |

### K03 · Kubernetes — Configuration (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K03-01 | YAML and kubectl apply | MVP | Inspect the modeled yaml and kubectl apply behavior; predict a change, execute a supported action and verify the resulting state. |
| K03-02 | Namespaces and contexts | MVP | Inspect the modeled namespaces and contexts behavior; predict a change, execute a supported action and verify the resulting state. |
| K03-03 | Labels and selectors | MVP | Inspect the modeled labels and selectors behavior; predict a change, execute a supported action and verify the resulting state. |
| K03-04 | ConfigMaps | Expansion | Inspect the modeled configmaps behavior; predict a change, execute a supported action and verify the resulting state. |
| K03-05 | Secrets and safe handling | Expansion | Inspect the modeled secrets and safe handling behavior; predict a change, execute a supported action and verify the resulting state. |

### K04 · Kubernetes — Networking (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K04-01 | Service and EndpointSlices | MVP | Change selector and trace a request to ready EndpointSlice backends. |
| K04-02 | ClusterIP and DNS | MVP | Inspect the modeled clusterip and dns behavior; predict a change, execute a supported action and verify the resulting state. |
| K04-03 | NodePort and LoadBalancer | Expansion | Inspect the modeled nodeport and loadbalancer behavior; predict a change, execute a supported action and verify the resulting state. |
| K04-04 | Ingress routing | Expansion | Inspect the modeled ingress routing behavior; predict a change, execute a supported action and verify the resulting state. |
| K04-05 | Gateway API | Expansion | Inspect the modeled gateway api behavior; predict a change, execute a supported action and verify the resulting state. |
| K04-06 | NetworkPolicy | Expansion | Inspect the modeled networkpolicy behavior; predict a change, execute a supported action and verify the resulting state. |
| K04-07 | Packet tracing and DNS failures | Expansion | Inspect the modeled packet tracing and dns failures behavior; predict a change, execute a supported action and verify the resulting state. |

### K05 · Kubernetes — Storage (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K05-01 | Volumes and mounts | Expansion | Inspect the modeled volumes and mounts behavior; predict a change, execute a supported action and verify the resulting state. |
| K05-02 | PV and PVC | Expansion | Inspect the modeled pv and pvc behavior; predict a change, execute a supported action and verify the resulting state. |
| K05-03 | StorageClass and dynamic provisioning | Expansion | Inspect the modeled storageclass and dynamic provisioning behavior; predict a change, execute a supported action and verify the resulting state. |
| K05-04 | StatefulSets | Expansion | Inspect the modeled statefulsets behavior; predict a change, execute a supported action and verify the resulting state. |
| K05-05 | CSI and reclaim policies | Expansion | Inspect the modeled csi and reclaim policies behavior; predict a change, execute a supported action and verify the resulting state. |

### K06 · Kubernetes — Scheduling (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K06-01 | Requests and limits | MVP | Inspect the modeled requests and limits behavior; predict a change, execute a supported action and verify the resulting state. |
| K06-02 | Node selectors and affinity | Expansion | Inspect the modeled node selectors and affinity behavior; predict a change, execute a supported action and verify the resulting state. |
| K06-03 | Taints and tolerations | Expansion | Inspect the modeled taints and tolerations behavior; predict a change, execute a supported action and verify the resulting state. |
| K06-04 | Topology spread | Expansion | Inspect the modeled topology spread behavior; predict a change, execute a supported action and verify the resulting state. |
| K06-05 | Priority and preemption | Expansion | Inspect the modeled priority and preemption behavior; predict a change, execute a supported action and verify the resulting state. |

### K07 · Kubernetes — Reliability (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K07-01 | Readiness liveness startup probes | Expansion | Inspect the modeled readiness liveness startup probes behavior; predict a change, execute a supported action and verify the resulting state. |
| K07-02 | Rolling updates | MVP | Inspect the modeled rolling updates behavior; predict a change, execute a supported action and verify the resulting state. |
| K07-03 | Rollback and revision history | Expansion | Inspect the modeled rollback and revision history behavior; predict a change, execute a supported action and verify the resulting state. |
| K07-04 | Graceful termination | Expansion | Inspect the modeled graceful termination behavior; predict a change, execute a supported action and verify the resulting state. |
| K07-05 | Disruption budgets and drain | Expansion | Inspect the modeled disruption budgets and drain behavior; predict a change, execute a supported action and verify the resulting state. |

### K08 · Kubernetes — Autoscaling (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K08-01 | Metrics and resource pressure | Expansion | Inspect the modeled metrics and resource pressure behavior; predict a change, execute a supported action and verify the resulting state. |
| K08-02 | HPA behavior | Expansion | Inspect the modeled hpa behavior behavior; predict a change, execute a supported action and verify the resulting state. |
| K08-03 | VPA concepts | Expansion | Inspect the modeled vpa concepts behavior; predict a change, execute a supported action and verify the resulting state. |
| K08-04 | Node autoscaling and pending Pods | Expansion | Inspect the modeled node autoscaling and pending pods behavior; predict a change, execute a supported action and verify the resulting state. |

### K09 · Kubernetes — Security (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K09-01 | ServiceAccounts and tokens | Expansion | Inspect the modeled serviceaccounts and tokens behavior; predict a change, execute a supported action and verify the resulting state. |
| K09-02 | RBAC | Expansion | Inspect the modeled rbac behavior; predict a change, execute a supported action and verify the resulting state. |
| K09-03 | Pod Security admission | Expansion | Inspect the modeled pod security admission behavior; predict a change, execute a supported action and verify the resulting state. |
| K09-04 | Network isolation | Expansion | Inspect the modeled network isolation behavior; predict a change, execute a supported action and verify the resulting state. |
| K09-05 | Image and runtime security | Expansion | Inspect the modeled image and runtime security behavior; predict a change, execute a supported action and verify the resulting state. |

### K10 · Kubernetes — Administration (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K10-01 | etcd backups and restore | Expansion | Inspect the modeled etcd backups and restore behavior; predict a change, execute a supported action and verify the resulting state. |
| K10-02 | Certificates and authentication | Expansion | Inspect the modeled certificates and authentication behavior; predict a change, execute a supported action and verify the resulting state. |
| K10-03 | kubeadm concepts | Expansion | Inspect the modeled kubeadm concepts behavior; predict a change, execute a supported action and verify the resulting state. |
| K10-04 | Cluster upgrades | Expansion | Inspect the modeled cluster upgrades behavior; predict a change, execute a supported action and verify the resulting state. |
| K10-05 | HA control plane | Expansion | Inspect the modeled ha control plane behavior; predict a change, execute a supported action and verify the resulting state. |

### K11 · Kubernetes — Incidents (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K11-01 | ImagePullBackOff | MVP | Inspect the modeled imagepullbackoff behavior; predict a change, execute a supported action and verify the resulting state. |
| K11-02 | CrashLoopBackOff | Expansion | Inspect the modeled crashloopbackoff behavior; predict a change, execute a supported action and verify the resulting state. |
| K11-03 | Pending Pod diagnosis | Expansion | Inspect the modeled pending pod diagnosis behavior; predict a change, execute a supported action and verify the resulting state. |
| K11-04 | Node failure and recovery | MVP | Disconnect worker, observe delayed detection and evictions, then validate eligible replacement Pods. |
| K11-05 | Multi-layer service outage | Expansion | Inspect the modeled multi-layer service outage behavior; predict a change, execute a supported action and verify the resulting state. |

### K12 · Kubernetes — Extensions (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| K12-01 | Admission webhooks | Expansion | Inspect the modeled admission webhooks behavior; predict a change, execute a supported action and verify the resulting state. |
| K12-02 | CRDs and operators | Expansion | Inspect the modeled crds and operators behavior; predict a change, execute a supported action and verify the resulting state. |
| K12-03 | Runtime security investigation | Expansion | Inspect the modeled runtime security investigation behavior; predict a change, execute a supported action and verify the resulting state. |

### A01 · Argo CD — Foundations (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A01-01 | GitOps principles | MVP | Inspect the modeled gitops principles behavior; predict a change, execute a supported action and verify the resulting state. |
| A01-02 | Pull-based reconciliation | Expansion | Inspect the modeled pull-based reconciliation behavior; predict a change, execute a supported action and verify the resulting state. |
| A01-03 | Argo CD architecture | Expansion | Inspect the modeled argo cd architecture behavior; predict a change, execute a supported action and verify the resulting state. |
| A01-04 | Desired vs live state | MVP | Inspect the modeled desired vs live state behavior; predict a change, execute a supported action and verify the resulting state. |

### A02 · Argo CD — Applications (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A02-01 | Application manifest | MVP | Inspect the modeled application manifest behavior; predict a change, execute a supported action and verify the resulting state. |
| A02-02 | Repository and revision | Expansion | Inspect the modeled repository and revision behavior; predict a change, execute a supported action and verify the resulting state. |
| A02-03 | Destination cluster and namespace | Expansion | Inspect the modeled destination cluster and namespace behavior; predict a change, execute a supported action and verify the resulting state. |
| A02-04 | AppProjects | Expansion | Inspect the modeled appprojects behavior; predict a change, execute a supported action and verify the resulting state. |

### A03 · Argo CD — Sync policies (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A03-01 | Manual sync | MVP | Inspect the modeled manual sync behavior; predict a change, execute a supported action and verify the resulting state. |
| A03-02 | Automated sync | MVP | Inspect the modeled automated sync behavior; predict a change, execute a supported action and verify the resulting state. |
| A03-03 | Live drift and self-heal | MVP | Change live replica count, compare self-heal off/on and observe convergence. |
| A03-04 | Prune and allow-empty | MVP | Remove a desired manifest; compare prune disabled/enabled and empty guard. |
| A03-05 | Sync vs health | MVP | Inspect the modeled sync vs health behavior; predict a change, execute a supported action and verify the resulting state. |

### A04 · Argo CD — Ordering (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A04-01 | Sync phases | Expansion | Inspect the modeled sync phases behavior; predict a change, execute a supported action and verify the resulting state. |
| A04-02 | Sync waves | Expansion | Inspect the modeled sync waves behavior; predict a change, execute a supported action and verify the resulting state. |
| A04-03 | Hooks and migration Jobs | Expansion | Inspect the modeled hooks and migration jobs behavior; predict a change, execute a supported action and verify the resulting state. |
| A04-04 | Health gates and failed sync | Expansion | Inspect the modeled health gates and failed sync behavior; predict a change, execute a supported action and verify the resulting state. |

### A05 · Argo CD — Sources (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A05-01 | Helm sources | Expansion | Inspect the modeled helm sources behavior; predict a change, execute a supported action and verify the resulting state. |
| A05-02 | Kustomize concepts | Expansion | Inspect the modeled kustomize concepts behavior; predict a change, execute a supported action and verify the resulting state. |
| A05-03 | Values overrides | Expansion | Inspect the modeled values overrides behavior; predict a change, execute a supported action and verify the resulting state. |
| A05-04 | Multiple sources | Expansion | Inspect the modeled multiple sources behavior; predict a change, execute a supported action and verify the resulting state. |

### A06 · Argo CD — Scale (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A06-01 | ApplicationSet list generator | Expansion | Inspect the modeled applicationset list generator behavior; predict a change, execute a supported action and verify the resulting state. |
| A06-02 | Cluster generator | Expansion | Inspect the modeled cluster generator behavior; predict a change, execute a supported action and verify the resulting state. |
| A06-03 | Git generator | Expansion | Inspect the modeled git generator behavior; predict a change, execute a supported action and verify the resulting state. |
| A06-04 | Multi-cluster rollout | Expansion | Inspect the modeled multi-cluster rollout behavior; predict a change, execute a supported action and verify the resulting state. |

### A07 · Argo CD — Security (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A07-01 | Project isolation and repository restrictions | Expansion | Inspect the modeled project isolation and repository restrictions behavior; predict a change, execute a supported action and verify the resulting state. |
| A07-02 | RBAC and SSO concepts (simulated) | Expansion | Inspect the modeled rbac and sso concepts (simulated) behavior; predict a change, execute a supported action and verify the resulting state. |

### A08 · Argo CD — Incidents (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| A08-01 | Repository/render failures | Expansion | Inspect the modeled repository/render failures behavior; predict a change, execute a supported action and verify the resulting state. |
| A08-02 | Git revert and rollback | Expansion | Inspect the modeled git revert and rollback behavior; predict a change, execute a supported action and verify the resulting state. |
| A08-03 | HA and controller observability | Expansion | Inspect the modeled ha and controller observability behavior; predict a change, execute a supported action and verify the resulting state. |

### H01 · Helm — Foundations (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H01-01 | Charts and releases | MVP | Inspect the modeled charts and releases behavior; predict a change, execute a supported action and verify the resulting state. |
| H01-02 | Chart repositories | Expansion | Inspect the modeled chart repositories behavior; predict a change, execute a supported action and verify the resulting state. |
| H01-03 | OCI chart registry | Expansion | Inspect the modeled oci chart registry behavior; predict a change, execute a supported action and verify the resulting state. |
| H01-04 | Chart installation | Expansion | Inspect the modeled chart installation behavior; predict a change, execute a supported action and verify the resulting state. |

### H02 · Helm — Chart structure (Beginner)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H02-01 | Chart.yaml | MVP | Inspect the modeled chart.yaml behavior; predict a change, execute a supported action and verify the resulting state. |
| H02-02 | values.yaml | MVP | Inspect the modeled values.yaml behavior; predict a change, execute a supported action and verify the resulting state. |
| H02-03 | Templates and helpers | Expansion | Inspect the modeled templates and helpers behavior; predict a change, execute a supported action and verify the resulting state. |
| H02-04 | Chart packaging | Expansion | Inspect the modeled chart packaging behavior; predict a change, execute a supported action and verify the resulting state. |

### H03 · Helm — Templates (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H03-01 | Go template expressions | MVP | Inspect the modeled go template expressions behavior; predict a change, execute a supported action and verify the resulting state. |
| H03-02 | Functions and pipelines | Expansion | Inspect the modeled functions and pipelines behavior; predict a change, execute a supported action and verify the resulting state. |
| H03-03 | if conditions | Expansion | Inspect the modeled if conditions behavior; predict a change, execute a supported action and verify the resulting state. |
| H03-04 | range and with | Expansion | Inspect the modeled range and with behavior; predict a change, execute a supported action and verify the resulting state. |
| H03-05 | include and named templates | Expansion | Inspect the modeled include and named templates behavior; predict a change, execute a supported action and verify the resulting state. |

### H04 · Helm — Values (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H04-01 | Override precedence | MVP | Change ordered values files and --set; identify winning source per rendered field. |
| H04-02 | Environment values | Expansion | Inspect the modeled environment values behavior; predict a change, execute a supported action and verify the resulting state. |
| H04-03 | JSON Schema and validation | Expansion | Inspect the modeled json schema and validation behavior; predict a change, execute a supported action and verify the resulting state. |

### H05 · Helm — Dependencies (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H05-01 | Subcharts and conditions | MVP | Inspect the modeled subcharts and conditions behavior; predict a change, execute a supported action and verify the resulting state. |
| H05-02 | Dependency versions and lock | Expansion | Inspect the modeled dependency versions and lock behavior; predict a change, execute a supported action and verify the resulting state. |
| H05-03 | Library charts | Expansion | Inspect the modeled library charts behavior; predict a change, execute a supported action and verify the resulting state. |

### H06 · Helm — Releases (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H06-01 | Release revision history | Expansion | Inspect the modeled release revision history behavior; predict a change, execute a supported action and verify the resulting state. |
| H06-02 | Upgrade and failure | Expansion | Inspect the modeled upgrade and failure behavior; predict a change, execute a supported action and verify the resulting state. |
| H06-03 | Rollback and uninstall | MVP | Inspect the modeled rollback and uninstall behavior; predict a change, execute a supported action and verify the resulting state. |
| H06-04 | Hooks and tests | Expansion | Inspect the modeled hooks and tests behavior; predict a change, execute a supported action and verify the resulting state. |

### H07 · Helm — Distribution (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| H07-01 | Chart provenance and security | Expansion | Inspect the modeled chart provenance and security behavior; predict a change, execute a supported action and verify the resulting state. |
| H07-02 | Helm rendering with Argo CD | Expansion | Inspect the modeled helm rendering with argo cd behavior; predict a change, execute a supported action and verify the resulting state. |

### D01 · Integrated — Application stack (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| D01-01 | Design three-tier application | Expansion | Inspect the modeled design three-tier application behavior; predict a change, execute a supported action and verify the resulting state. |
| D01-02 | Chart and service configuration | Expansion | Inspect the modeled chart and service configuration behavior; predict a change, execute a supported action and verify the resulting state. |
| D01-03 | Install and validate traffic | MVP | Inspect the modeled install and validate traffic behavior; predict a change, execute a supported action and verify the resulting state. |

### D02 · Integrated — GitOps pipeline (Intermediate)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| D02-01 | Virtual Git delivery | Expansion | Inspect the modeled virtual git delivery behavior; predict a change, execute a supported action and verify the resulting state. |
| D02-02 | Argo sync and rollout | MVP | Inspect the modeled argo sync and rollout behavior; predict a change, execute a supported action and verify the resulting state. |
| D02-03 | Observe and validate release | Expansion | Inspect the modeled observe and validate release behavior; predict a change, execute a supported action and verify the resulting state. |

### D03 · Integrated — Environments (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| D03-01 | Dev staging prod values | Expansion | Inspect the modeled dev staging prod values behavior; predict a change, execute a supported action and verify the resulting state. |
| D03-02 | Promotion via Git | Expansion | Inspect the modeled promotion via git behavior; predict a change, execute a supported action and verify the resulting state. |
| D03-03 | Compare environment drift | Expansion | Inspect the modeled compare environment drift behavior; predict a change, execute a supported action and verify the resulting state. |

### D04 · Integrated — Multiple clusters (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| D04-01 | ApplicationSet deployment | Expansion | Inspect the modeled applicationset deployment behavior; predict a change, execute a supported action and verify the resulting state. |
| D04-02 | Cluster-specific failures | Expansion | Inspect the modeled cluster-specific failures behavior; predict a change, execute a supported action and verify the resulting state. |
| D04-03 | Recovery and reconciliation | Expansion | Inspect the modeled recovery and reconciliation behavior; predict a change, execute a supported action and verify the resulting state. |

### D05 · Integrated — Capstone (Advanced)

| ID | Mission | Release | Practical learning activity |
|---|---|---|---|
| D05-01 | Production incident triage | Expansion | Inspect the modeled production incident triage behavior; predict a change, execute a supported action and verify the resulting state. |
| D05-02 | Restore via Git correction | MVP | Fix a broken image in chart values, commit/push, sync and restore availability without manual live-only changes. |
| D05-03 | Post-incident review and replay | Expansion | Inspect the modeled post-incident review and replay behavior; predict a change, execute a supported action and verify the resulting state. |

## MVP hands-on labs (at least 15)

K02-01 Pod creation; K02-02 Deployment; K02-03 scaling; K03-01 apply manifest; K03-03 selectors; K04-01 Service endpoints; K04-02 virtual DNS; K06-01 resource capacity; K07-02 rolling update; K11-01 image repair; K11-04 node recovery; A03-01 manual sync; A03-03 drift; H04-01 values precedence; D05-02 integrated recovery. Additional labs can be attached to other missions.

## Initial incident arena (5)

| Incident | Starting symptoms | Outcome |
|---|---|---|
| Bad image | Pods waiting/ImagePullBackOff | Correct image and Ready replicas |
| Selector mismatch | Service no eligible endpoints | Correct labels/selectors and successful request |
| Node disconnected | Traffic failure then NotReady | Restore application on eligible capacity |
| GitOps drift | Live differs from Git | Reconcile with appropriate policy or Git correction |
| Bad Helm values | Render failure or broken rollout | Fix values, render, commit/sync and recover |

## Certification and assessments

KCNA/CKA/CKAD/KCSA/CKS topic mapping only when validated against pinned official CNCF curriculum. Argo CD lessons provide partial CAPA alignment; CAPA also covers other Argo projects. Helm has internal skills track. 90 original assessment items initial, 600+ future; do not imply official questions or complete coverage. See ASSESSMENTS.md.
