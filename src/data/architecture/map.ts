/** Map geometry and components: one SVG, viewBox 1190 x 680. */
import type { Comp, Edge, NodeNo, Pt, Rect } from './types'

export const AR = { W: 1190, H: 680 } as const
export const NODES: Record<NodeNo, { x: number; y: number; name: string }> = { 1: { x: 780, y: 20, name: 'worker-01' }, 2: { x: 780, y: 345, name: 'worker-02' } }
export const NODE_NOS: NodeNo[] = [1, 2]
export const SLOTS = 3
const POD_X = [842, 935, 1028]
export const podXY = (n: NodeNo, s: number): Pt => [POD_X[s], NODES[n].y + 254]

const R = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h })
export const RECTS: Record<string, Rect> = { kubectl: R(30, 60, 170, 92), user: R(30, 576, 170, 64), lb: R(30, 440, 170, 76), api: R(375, 170, 210, 92), etcd: R(385, 330, 190, 84), sched: R(256, 56, 160, 76), cm: R(534, 56, 160, 76) }
for (const n of NODE_NOS) {
  const { x, y } = NODES[n]
  RECTS['kubelet' + n] = R(x + 15, y + 64, 125, 52)
  RECTS['kproxy' + n] = R(x + 170, y + 64, 125, 52)
  RECTS['runtime' + n] = R(x + 15, y + 148, 125, 52)
  RECTS['cni' + n] = R(x + 170, y + 148, 125, 52)
  RECTS['tray' + n] = R(x + 15, y + 226, 280, 76)
}

export const COMP: Record<string, Comp> = {
  kubectl: { t: 'kubectl', n: 'kubectl', sub: 'your laptop', ic: 'monitor', g: 'ext' },
  user: { t: 'user', n: 'Internet user', sub: 'browser', ic: 'globe', g: 'ext' },
  lb: { t: 'lb', n: 'Load balancer', sub: 'cloud · public IP', ic: 'lb', g: 'ext' },
  api: { t: 'api', n: 'kube-apiserver', sub: ':6443 HTTPS', ic: 'hub', g: 'cp' },
  etcd: { t: 'etcd', n: 'etcd', sub: ':2379 database', ic: 'db', g: 'cp' },
  sched: { t: 'sched', n: 'Scheduler', sub: ':10259', ic: 'cal', g: 'cp' },
  cm: { t: 'cm', n: 'Controller Mgr', sub: ':10257', ic: 'loop', g: 'cp' },
}
for (const n of NODE_NOS) {
  COMP['kubelet' + n] = { t: 'kubelet', n: 'kubelet', sub: ':10250', ic: 'pulse', g: 'wk', node: n }
  COMP['kproxy' + n] = { t: 'kproxy', n: 'kube-proxy', sub: 'iptables rules', ic: 'shuffle', g: 'wk', node: n }
  COMP['runtime' + n] = { t: 'runtime', n: 'containerd', sub: 'CRI runtime', ic: 'box', g: 'wk', node: n }
  COMP['cni' + n] = { t: 'cni', n: 'CNI plugin', sub: 'pod network', ic: 'net', g: 'wk', node: n }
}
export const compName = (id: string) => { const c = COMP[id]; return c ? c.n + (c.node ? ` (${NODES[c.node].name})` : '') : id }

/** Anchor on a side of a component: right, left, top, bottom, with an offset along that side. */
const A = (c: string, s: 'r' | 'l' | 't' | 'b', o = 0): Pt => {
  const r = RECTS[c]
  return s === 'r' ? [r.x + r.w, r.y + r.h / 2 + o] : s === 'l' ? [r.x, r.y + r.h / 2 + o] : s === 't' ? [r.x + r.w / 2 + o, r.y] : [r.x + r.w / 2 + o, r.y + r.h]
}

/** Connections. A path runs from the first-named end to the second. The control plane is hub and spoke around the API server. */
export const EDGES: Record<string, Edge> = {}
const add = (id: string, from: string, to: string, pts: Pt[], g: Edge['g'], lab: string | null = null) => { EDGES[id] = { id, from, to, pts, g, lab } }
{
  const ka = A('kubectl', 'r', 15), ay = A('api', 'l', 20)
  add('kc_api', 'kubectl', 'api', [ka, [220, ka[1]], [220, ay[1]], ay], 'c', 'HTTPS :6443')
  add('api_etcd', 'api', 'etcd', [A('api', 'b'), A('etcd', 't')], 'c', 'gRPC :2379')
  const sl = A('api', 'l', -20), sb = A('sched', 'b')
  add('api_sched', 'api', 'sched', [sl, [sb[0], sl[1]], sb], 'c', 'watch, write')
  const cr = A('api', 'r', -30), cb = A('cm', 'b')
  add('api_cm', 'api', 'cm', [cr, [cb[0], cr[1]], cb], 'c', 'watch, write')
  const tx: Record<string, number> = { kp1: 722, kl1: 734, kl2: 746, kp2: 758 }, oy: Record<string, number> = { kp1: -12, kl1: 6, kl2: 22, kp2: 38 }
  for (const n of NODE_NOS) {
    const nd = NODES[n], kl = A('kubelet' + n, 'l'), kp = A('kproxy' + n, 't')
    const s1 = A('api', 'r', oy['kl' + n])
    add('api_kl' + n, 'api', 'kubelet' + n, [s1, [tx['kl' + n], s1[1]], [tx['kl' + n], kl[1]], kl], 'c', n === 1 ? 'kubelet :10250' : 'watch · status · Lease')
    const s2 = A('api', 'r', oy['kp' + n])
    add('api_kp' + n, 'api', 'kproxy' + n, [s2, [tx['kp' + n], s2[1]], [tx['kp' + n], nd.y + 44], [kp[0], nd.y + 44], kp], 'c')
    add('kl_rt' + n, 'kubelet' + n, 'runtime' + n, [A('kubelet' + n, 'b'), A('runtime' + n, 't')], 'c', 'CRI')
    add('rt_cni' + n, 'runtime' + n, 'cni' + n, [A('runtime' + n, 'r'), A('cni' + n, 'l')], 'n')
    add('kp_cni' + n, 'kproxy' + n, 'cni' + n, [A('kproxy' + n, 'b', 25), A('cni' + n, 't', 25)], 'n')
    for (let s = 0; s < SLOTS; s++) {
      const rb = A('runtime' + n, 'b'), cb2 = A('cni' + n, 'b', -22), px = POD_X[s]
      add(`rp${n}_${s}`, 'runtime' + n, 'tray' + n, [rb, [rb[0], nd.y + 211], [px, nd.y + 211], [px, nd.y + 232]], 'c')
      add(`cp${n}_${s}`, 'cni' + n, 'tray' + n, [cb2, [cb2[0], nd.y + 219], [px + 8, nd.y + 219], [px + 8, nd.y + 232]], 'n')
    }
  }
  const o1 = A('cni1', 'r'), o2 = A('cni2', 'r')
  add('cni_ovl', 'cni1', 'cni2', [o1, [1115, o1[1]], [1115, o2[1]], o2], 'n', 'VXLAN UDP :8472')
  const lbr = A('lb', 'r'), kp2 = A('kproxy2', 'b', -27)
  add('lb_kp2', 'lb', 'kproxy2', [lbr, [kp2[0], lbr[1]], kp2], 'n', 'NodePort :30080')
  add('user_lb', 'user', 'lb', [A('user', 't'), A('lb', 'b')], 'n', 'HTTPS :443')
}

export const KINDS = [['req', 'Request (kubectl, controllers)'], ['write', 'Write to etcd'], ['watch', 'Watch event pushed to a component'], ['resp', 'Response'], ['data', 'Packet on the pod network'], ['health', 'Heartbeat']] as const
