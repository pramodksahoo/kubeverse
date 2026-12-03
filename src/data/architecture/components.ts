/** What each component does inside, and what the inspector says about it. */
import type { CompType } from './types'

export const INTERNALS: Record<CompType, [name: string, detail: string][]> = {
  kubectl: [['Parse the command and flags', ''], ['Read ~/.kube/config: cluster, user, context', ''], ['Build the REST request: verb, path, body', ''], ['Send over HTTPS with client certificate or token', ''], ['Print the response', '']],
  api: [['Authentication', 'Who are you? Client certificate, bearer token or OIDC.'], ['Authorization (RBAC)', 'May this user create Deployments in this namespace?'], ['Mutating admission', 'Defaults and webhooks may change the object, for example inject a sidecar.'], ['Schema validation', 'Is the object well formed for this API version?'], ['Validating admission', 'Policy checks such as quotas and Pod Security. They can only accept or reject.'], ['Persist to etcd', 'Write the object. Only the API server talks to etcd.']],
  etcd: [['Leader receives the write', 'Clients only write through the leader.'], ['Replicate with Raft', 'The leader sends the entry to the followers.'], ['Majority has it', 'A quorum stored the entry, so it is durable.'], ['Acknowledge', 'Return the new revision to the API server.']],
  sched: [['Watch for unscheduled Pods', 'Pods whose spec.nodeName is empty.'], ['Filter', 'Drop nodes that cannot run the Pod: CPU and memory, taints, affinity.'], ['Score', 'Rank the remaining nodes: spreading, image locality, balance.'], ['Bind', 'Write the winner back as a Binding via the API server.']],
  cm: [['Watch objects', 'Informers keep a local cache of Deployments, ReplicaSets, Nodes and more.'], ['Compare desired and actual', 'Reconcile: spec says 3 replicas, how many Pods exist?'], ['Act', 'Create or delete objects through the API server.'], ['Repeat forever', 'This loop is what people call self-healing.']],
  kubelet: [['Watch Pods for this node', 'Filter on spec.nodeName equal to this node.'], ['Sync loop', 'Compare wanted Pods with what the runtime reports.'], ['Call the runtime over CRI', 'Create the sandbox, pull images, start and stop containers.'], ['Probe and report', 'Run probes, then PATCH Pod status through the API server.']],
  kproxy: [['Watch Services and EndpointSlices', 'Learn which Pod IPs sit behind each Service.'], ['Program the kernel', 'Write iptables or IPVS rules on this node.'], ['Kernel rewrites packets', 'DNAT from Service IP to a Pod IP. kube-proxy is not in the data path.']],
  runtime: [['Create the sandbox', 'The pause container holds the Pod network namespace.'], ['Pull the image', 'Fetch layers from the registry if not cached.'], ['Call the CNI plugin', 'The network plugin assigns the Pod IP and wires it up.'], ['Start containers', 'runc starts the processes inside namespaces and cgroups.']],
  cni: [['Assign an IP', "Take an address from the node's Pod CIDR."], ['Create a veth pair', 'One end in the Pod, one end on the node bridge.'], ['Route or encapsulate', 'Overlay (VXLAN) or routed network carries packets between nodes.']],
  lb: [['Health-check the nodes', 'Only healthy nodes receive traffic.'], ['Pick a node', 'Forward to a NodePort on any healthy node.']],
  user: [['Resolve the name', "DNS returns the load balancer's public IP."], ['Send the request', 'HTTPS to the public address.']],
}

export const INFO: Record<CompType, { role: string; port: string; fail: string }> = {
  kubectl: { role: 'Command-line client. Turns each command into one or more API requests.', port: 'none (client)', fail: 'The cluster is unaffected. You can still call the API with curl or CI.' },
  api: { role: 'The front door. Validates every request and is the only component that reads and writes etcd.', port: '6443 HTTPS', fail: 'No changes are possible. Running Pods keep running and traffic keeps flowing.' },
  etcd: { role: 'Consistent key-value database that holds all cluster state.', port: '2379 clients, 2380 peers', fail: 'The API server cannot read or write state. Back it up.' },
  sched: { role: 'Chooses a node for each Pod that has none.', port: '10259', fail: 'New Pods stay Pending. Existing Pods are unaffected.' },
  cm: { role: 'Runs the controllers (Deployment, ReplicaSet, Node, EndpointSlice and more) that push actual state toward desired state.', port: '10257', fail: 'Nothing self-heals and no new Pods are created.' },
  kubelet: { role: 'Node agent. Makes the Pods assigned to its node real and reports their status.', port: '10250', fail: 'Pods keep running, but status stops updating and after about 40 s the node is marked Unknown.' },
  kproxy: { role: 'Programs Service routing rules (iptables or IPVS) on its node.', port: '10256 health', fail: 'Existing rules keep working. Service changes stop reaching that node.' },
  runtime: { role: 'containerd or CRI-O. Pulls images and runs containers on behalf of the kubelet.', port: 'unix socket (CRI)', fail: 'The kubelet cannot start or stop containers.' },
  cni: { role: 'Network plugin. Gives Pods IP addresses and connects the nodes.', port: 'e.g. VXLAN UDP 8472', fail: 'New Pods get no IP and cross-node traffic fails.' },
  lb: { role: 'Cloud load balancer in front of the nodes (Service type LoadBalancer or an Ingress).', port: '80 and 443 public', fail: 'Outside users cannot reach the cluster. In-cluster traffic is unaffected.' },
  user: { role: 'Someone outside the cluster.', port: 'none', fail: 'Nothing in the cluster changes.' },
}
