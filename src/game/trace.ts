/** Request path shared by the Play board and Trace Lab: six stations from the client to the reply. */
export type NodeId = 'w1' | 'w2'
export const NODE_NAME: Record<NodeId, string> = { w1: 'worker-01', w2: 'worker-02' }

export interface Trace {
  id: number
  pod: string
  node: NodeId
  nodeName: string
  ip: string
  ok: boolean
  podMs: number
  total: number
  sample?: boolean
}

export const HOPS = [
  { name: 'Client', sub: 'curl', icon: 'monitor' },
  { name: 'CoreDNS', sub: '→ 10.96.0.12', icon: 'book' },
  { name: 'Service', sub: 'ClusterIP :80', icon: 'hub' },
  { name: 'kube-proxy', sub: 'round-robin', icon: 'shuffle' },
  { name: 'Pod', sub: 'on a worker', icon: 'box' },
  { name: 'Reply', sub: 'status back', icon: 'reply' },
] as const

export const STATION_INFO = [
  { what: 'The caller. In a real cluster this is usually another Pod. Here it is curl, and it only knows a name: web.', cmd: 'kubectl run tmp --rm -it --image=curlimages/curl -- curl -sv http://web', fail: 'A typo or the wrong namespace and DNS cannot resolve the name at all.' },
  { what: "CoreDNS turns the Service name into the Service's ClusterIP. The full name is web.default.svc.cluster.local.", cmd: 'kubectl exec tmp -- nslookup web', fail: 'NXDOMAIN means no Service with that name exists in the namespace you are in.' },
  { what: 'A Service is a stable virtual IP plus a selector. Nothing listens on that IP. It is only a promise that kube-proxy keeps.', cmd: 'kubectl get svc web -o wide', fail: 'A selector that matches no Pod leaves the Service with zero endpoints and every request fails.' },
  { what: "kube-proxy on every node programs iptables (or IPVS) rules. They rewrite the destination from the Service IP to one endpoint's Pod IP (DNAT) and rotate through the endpoints.", cmd: 'kubectl get endpointslices -l kubernetes.io/service-name=web', fail: 'Endpoints keep listing Pods on a dead node until the node controller marks the node NotReady and evicts them.' },
  { what: 'The container does the work and answers with a status code. A Pod being Running only means its process started.', cmd: 'kubectl get pods -o wide\nkubectl logs deploy/web --tail=5', fail: 'No reply at all: the node is unreachable, the process hangs or readiness is lying.' },
  { what: 'The response travels back along the same connection, so the client believes the Service answered. That is why the source address stays the Service IP.', cmd: "curl -w '%{http_code} %{time_total}s\\n' -s -o /dev/null http://web", fail: 'A timeout means nothing came back. A 503 means something answered with an error. They point at different layers.' },
] as const

/** Pod latency is a deterministic function of the request number so replays always match. */
export function makeTrace(id: number, pod: { name: string; node: NodeId; ip: string }, ok: boolean, jitter = 0): Trace {
  const podMs = 6 + ((id * 7 + jitter) % 9)
  return { id, pod: pod.name, node: pod.node, nodeName: NODE_NAME[pod.node], ip: pod.ip, ok, podMs, total: Math.round(5.4 + podMs) }
}

export const SAMPLE_TRACES: Trace[] = ([
  [1, 'web-4glq', 'w1', '10.244.1.7', true], [2, 'web-x7m2', 'w1', '10.244.1.8', true], [3, 'web-k9d3', 'w2', '10.244.2.4', true],
  [4, 'web-4glq', 'w1', '10.244.1.7', false], [5, 'web-p2wz', 'w2', '10.244.2.9', true], [6, 'web-x7m2', 'w1', '10.244.1.8', false],
] as const).map(([id, name, node, ip, ok]) => ({ ...makeTrace(id, { name, node, ip }, ok, 3), sample: true }))

/** Timing label for each station once the packet has reached it. */
export function hopTime(t: Trace | null, i: number) {
  if (!t) return ''
  return ['0 ms', '2 ms', '<1 ms', '1 ms', t.ok ? t.podMs + ' ms' : 'no reply', t.ok ? t.total + ' ms total' : '504 · 5000 ms'][i]
}

export function hopLabel(t: Trace | null, i: number) {
  const h = HOPS[i]
  return {
    name: i === 4 && t ? t.pod : h.name,
    sub: i === 4 && t ? t.nodeName + ' :8080' : i === 5 && t ? (t.ok ? '200 OK' : '504 Gateway Timeout') : h.sub,
  }
}

/** Packet passport at progress p (0 = client, 5 = reply received). */
export function passport(t: Trace | null, p: number) {
  const f = Math.floor(p + 1e-6), done = p >= 5 - 1e-6
  return {
    id: t ? '#' + t.id : '',
    src: '10.244.0.5',
    dst: !t || f < 1 ? 'web' : f < 3 ? '10.96.0.12:80' : t.ip + ':8080',
    via: !t || f < 3 ? '—' : f < 4 ? 'kube-proxy' : t.nodeName,
    ttl: t ? String(64 - f) : '—',
    state: !t ? '—' : done ? (t.ok ? '200 OK' : 'timeout 504') : 'in transit',
    tone: !t || !done ? '' : t.ok ? 'ok' : 'bad',
    dnat: !!t && f === 3,
  }
}

/** Where the time went, for the Trace Lab waterfall. */
export function waterfall(t: Trace) {
  const parts: [string, number][] = t.ok
    ? [['DNS lookup', 2], ['Service lookup', 0.4], ['kube-proxy rule', 1], [t.pod, t.podMs], ['Return path', 2]]
    : [['DNS lookup', 2], ['Service lookup', 0.4], ['kube-proxy rule', 1], [t.pod, 5000]]
  const total = parts.reduce((a, [, v]) => a + v, 0)
  let off = 0
  return parts.map(([name, ms], i) => { const o = off; off += ms; return { name, ms, left: o / total * 100, width: Math.max(1.5, ms / total * 100), fail: !t.ok && i === 3 } })
}
