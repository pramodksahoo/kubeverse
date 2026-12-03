import type { Pod, Request, World } from '../sim/model'
import { deploymentStatus, endpoints, isReady } from '../sim/k8s'
import { Block, center, Hit, Label, Viewport, type Layout, type Rect, type RendererProps } from './svg'
import { short } from '../ui/entities'

const W = 1000, H = 640
const POD_W = 62, POD_H = 40

export function cityLayout(w: World): Layout {
  const l: Layout = new Map()
  l.set('control-plane', { x: 380, y: 24, w: 240, h: 96 })
  l.set('client', { x: 24, y: 176, w: 110, h: 46 })
  w.deployments.slice(0, 4).forEach((d, i) => l.set('deploy/' + d.namespace + '/' + d.name, { x: 24 + (i % 2) * 172, y: 24 + Math.floor(i / 2) * 52, w: 160, h: 42 }))
  w.services.slice(0, 4).forEach((s, i) => l.set('svc/' + s.namespace + '/' + s.name, { x: 200 + i * 190, y: 176, w: 160, h: 46 }))
  const pending = w.pods.filter(p => !p.node)
  l.set('pending', { x: 660, y: 24, w: 316, h: 96 })
  pending.slice(0, 8).forEach((p, i) => l.set('pod/' + p.namespace + '/' + p.name, { x: 672 + (i % 4) * 74, y: 52 + Math.floor(i / 4) * 32, w: 66, h: 26 }))
  const n = Math.max(1, w.nodes.length), gap = 22, iw = (W - 48 - gap * (n - 1)) / n
  w.nodes.forEach((node, i) => {
    const r = { x: 24 + i * (iw + gap), y: 290, w: iw, h: 320 }
    l.set('node/' + node.name, r)
    const cols = Math.max(1, Math.floor((iw - 24) / (POD_W + 10)))
    w.pods.filter(p => p.node === node.name).slice(0, 18).forEach((p, j) => {
      l.set('pod/' + p.namespace + '/' + p.name, { x: r.x + 14 + (j % cols) * (POD_W + 10), y: r.y + 80 + Math.floor(j / cols) * (POD_H + 22), w: POD_W, h: POD_H })
    })
  })
  return l
}

function podColors(w: World, p: Pod) {
  const node = w.nodes.find(n => n.name === p.node)
  if (node?.disconnected != null) return { top: 'var(--w-pod-off-top)', front: 'var(--w-pod-off-front)', side: 'var(--w-pod-off-side)', state: 'unreachable' }
  if (p.phase === 'ImagePullBackOff') return { top: 'var(--w-pod-err-top)', front: 'var(--w-pod-err-front)', side: 'var(--w-pod-err-side)', state: 'ImagePullBackOff' }
  if (p.phase === 'Pending') return { top: 'var(--w-pod-pend-top)', front: 'var(--w-pod-pend-front)', side: 'var(--w-pod-pend-side)', state: 'Pending' }
  if (p.phase === 'ContainerCreating') return { top: 'var(--w-pod-new-top)', front: 'var(--w-pod-new-front)', side: 'var(--w-pod-new-side)', state: 'ContainerCreating' }
  if (!isReady(w, p)) return { top: 'var(--w-pod-warn-top)', front: 'var(--w-pod-warn-front)', side: 'var(--w-pod-warn-side)', state: 'Running, not Ready' }
  return { top: 'var(--w-pod-ok-top)', front: 'var(--w-pod-ok-front)', side: 'var(--w-pod-ok-side)', state: 'Running, Ready' }
}

export default function City({ world: w, request, ...p }: RendererProps & { world: World; request: Request | null }) {
  const l = cityLayout(w)
  const at = (id: string) => l.get(id)
  const cp = at('control-plane')!
  const tracePath = (() => {
    if (!p.trace || !request) return null
    const pts: [number, number][] = [center(at('client')!)]
    const svc = at('svc/' + request.namespace + '/' + request.service)
    if (svc) pts.push(center(svc))
    const pod = request.pod ? at('pod/' + request.namespace + '/' + request.pod) : undefined
    if (pod) pts.push(center(pod))
    return pts
  })()
  return <Viewport width={W} height={H} layout={l} focus={p.focus} reduced={p.reduced} title="Kubernetes City map">
    <defs>
      <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="var(--map-grid)" strokeWidth=".6" /></pattern>
    </defs>
    <rect width={W} height={H} fill="url(#grid)" />
    {/* heartbeats: control plane ↔ kubelet; broken when the node is physically disconnected */}
    {w.nodes.map(n => {
      const r = at('node/' + n.name)!
      const off = n.disconnected !== null
      return <g key={'hb' + n.name}>
        <path d={`M${r.x + r.w / 2} ${r.y} C ${r.x + r.w / 2} ${r.y - 90}, ${cp.x + cp.w / 2} ${cp.y + cp.h + 60}, ${cp.x + cp.w / 2} ${cp.y + cp.h}`} fill="none" stroke={off ? 'var(--bad)' : 'var(--map-line)'} strokeWidth={1.5} strokeDasharray={off ? '3 9' : '2 4'} />
        {p.xray && <Label x={r.x + r.w / 2 + 6} y={r.y - 12} size={11} mono fill={off ? 'var(--bad)' : 'var(--map-muted)'}>{off ? 'no heartbeat since T' + n.disconnected : 'heartbeat ok'}</Label>}
      </g>
    })}
    <Hit id="control-plane" label={`Control plane: API server · etcd · scheduler, controllers: deploy, rs, node, ${w.namespaces.length} namespaces · tick ${w.tick}`} {...p}>
      <Block r={cp} depth={14} top="var(--w-cp-top)" front="var(--w-cp-front)" side="var(--w-cp-side)" />
      <Label x={cp.x + 14} y={cp.y + 26} size={15} weight={700} fill="var(--w-on-block)">Control plane</Label>
      <Label x={cp.x + 14} y={cp.y + 48} size={11} fill="var(--w-on-block-2)">API server · etcd · scheduler</Label>
      <Label x={cp.x + 14} y={cp.y + 66} size={11} fill="var(--w-on-block-2)">controllers: deploy, rs, node</Label>
      <Label x={cp.x + 14} y={cp.y + 86} size={10} mono fill="var(--w-on-block-2)">{w.namespaces.length} namespaces · tick {w.tick}</Label>
    </Hit>
    {w.deployments.slice(0, 4).map(d => {
      const id = 'deploy/' + d.namespace + '/' + d.name, r = at(id)!, s = deploymentStatus(w, d)
      const color = s.failing ? 'var(--bad)' : s.complete ? 'var(--ok)' : 'var(--warn)'
      return <Hit key={id} id={id} label={`Deployment ${d.name}: ${s.ready} of ${d.replicas} ready, image ${d.template.image}`} {...p}>
        <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={6} fill="var(--map-card)" stroke={color} strokeWidth={2} />
        <Label x={r.x + 10} y={r.y + 17} size={12} weight={700}>{d.name}</Label>
        <Label x={r.x + r.w - 10} y={r.y + 17} size={11} anchor="end" mono fill={color}>{s.ready}/{d.replicas}</Label>
        <Label x={r.x + 10} y={r.y + 33} size={10} mono fill="var(--map-muted)">{d.template.image}{d.managedBy ? ' · ' + d.managedBy.split(':')[0] : ''}</Label>
      </Hit>
    })}
    {w.deployments.length > 4 && <Label x={24} y={136} size={11} fill="var(--map-muted)">+{w.deployments.length - 4} more Deployments (see Resources)</Label>}
    <g>
      <Block r={at('pending')!} depth={6} top="var(--map-lot)" front="var(--map-lot-edge)" side="var(--map-lot-edge)" />
      <Label x={672} y={42} size={12} weight={700}>Scheduling queue</Label>
      <Label x={964} y={42} size={11} anchor="end" mono fill="var(--map-muted)">{w.pods.filter(x => !x.node).length} Pending</Label>
      {w.pods.filter(x => !x.node).length === 0 && <Label x={672} y={80} size={11} fill="var(--map-muted)">empty: every Pod is bound to a node</Label>}
    </g>
    <g>
      <rect {...rect(at('client')!)} rx={23} fill="var(--map-card)" stroke="var(--map-line)" />
      <Label x={79} y={204} size={12} anchor="middle" weight={600}>Client (curl)</Label>
    </g>
    {w.services.slice(0, 4).map(s => {
      const id = 'svc/' + s.namespace + '/' + s.name, r = at(id)!, eps = endpoints(w, s)
      return <g key={id}>
        {eps.map(pod => {
          const pr = at('pod/' + pod.namespace + '/' + pod.name)
          if (!pr) return null
          const unreachable = w.nodes.find(n => n.name === pod.node)?.disconnected != null
          return <path key={pod.name} d={`M${r.x + r.w / 2} ${r.y + r.h} L ${pr.x + pr.w / 2} ${pr.y}`} stroke={unreachable ? 'var(--bad)' : 'var(--map-road)'} strokeWidth={unreachable ? 1.5 : 3} strokeDasharray={unreachable ? '6 5' : undefined} opacity={.75}>
            <title>{unreachable ? 'Still advertised in EndpointSlice but node unreachable' : 'Ready endpoint ' + pod.ip}</title>
          </path>
        })}
        <Hit id={id} label={`Service ${s.name}: ClusterIP ${s.clusterIP}, port ${s.port}, ${eps.length} ready endpoints`} {...p}>
          <Block r={r} depth={8} top="var(--w-svc-top)" front="var(--w-svc-front)" side="var(--w-svc-side)" />
          <Label x={r.x + 10} y={r.y + 19} size={12} weight={700} fill="var(--w-on-block)">svc/{s.name}</Label>
          <Label x={r.x + 10} y={r.y + 36} size={10} mono fill="var(--w-on-block-2)">{p.xray ? s.clusterIP + ':' + s.port + '→' + s.targetPort : eps.length + ' endpoints'}</Label>
        </Hit>
      </g>
    })}
    {w.nodes.map(n => {
      const id = 'node/' + n.name, r = at(id)!
      const pods = w.pods.filter(x => x.node === n.name)
      const used = pods.reduce((sum, x) => sum + (w.replicaSets.find(rs => rs.name === x.replicaSet)?.template.cpu ?? 0), 0)
      const status = n.notReady ? 'NotReady' : n.cordoned ? 'Ready,SchedulingDisabled' : 'Ready'
      const off = n.disconnected !== null
      return <g key={id}>
        <Hit id={id} label={`Node ${n.name} ${status}, cpu ${used}/${n.cpu}m${off ? ' · UNREACHABLE' : ''} requested, ${pods.length} Pods`} {...p}>
          <Block r={r} depth={18} top={off ? 'var(--map-island-off)' : 'var(--map-island)'} front="var(--map-cliff)" side="var(--map-cliff-side)" dashed={n.cordoned} />
          <Label x={r.x + 14} y={r.y + 26} size={15} weight={700}>{n.name}</Label>
          <Label x={r.x + r.w - 14} y={r.y + 26} size={11} anchor="end" mono fill={n.notReady ? 'var(--bad)' : 'var(--map-ok)'}>{status}</Label>
          <rect x={r.x + 14} y={r.y + 40} width={r.w - 28} height={8} rx={4} fill="var(--map-bar)" />
          <rect x={r.x + 14} y={r.y + 40} width={Math.min(1, used / n.cpu) * (r.w - 28)} height={8} rx={4} fill={used > n.cpu ? 'var(--bad)' : 'var(--map-ok)'} />
          <Label x={r.x + 14} y={r.y + 64} size={10} mono fill="var(--map-muted)">cpu {used}/{n.cpu}m{off ? ' · UNREACHABLE' : ''}</Label>
        </Hit>
      </g>
    })}
    {w.pods.map(pod => {
      const id = 'pod/' + pod.namespace + '/' + pod.name, r = at(id)
      if (!r) return null
      const c = podColors(w, pod)
      const hidden = pod.node === null
      return <Hit key={id} id={id} label={`Pod ${pod.name}: ${c.state}, image ${pod.image}${pod.node ? ', on ' + pod.node : ', not scheduled'}`} {...p}>
        {hidden ? <rect {...rect(r)} rx={4} fill={c.top} opacity={.85} /> : <Block r={r} depth={9} top={c.top} front={c.front} side={c.side} />}
        <Label x={r.x + 6} y={r.y + 15} size={10} weight={700} fill="var(--w-on-block)" mono>{short(pod.name)}</Label>
        {!hidden && <Label x={r.x + 6} y={r.y + 30} size={9} fill="var(--w-on-block)" mono>{p.xray ? pod.ip || 'no IP' : pod.image.split(':')[1] ?? pod.image}</Label>}
        {p.xray && !hidden && <Label x={r.x} y={r.y + r.h + 13} size={9} mono fill="var(--map-muted)">{c.state}</Label>}
      </Hit>
    })}
    {tracePath && request && <g pointerEvents="none">
      <polyline points={tracePath.map(x => x.join(',')).join(' ')} fill="none" stroke={request.ok ? 'var(--pk-ok)' : 'var(--pk-bad)'} strokeWidth={5} strokeLinejoin="round" opacity={.9} />
      {!request.ok && <g transform={`translate(${tracePath.at(-1)![0]} ${tracePath.at(-1)![1]})`}><circle r={13} fill="var(--pk-bad)" /><path d="M-5-5L5 5M5-5L-5 5" stroke="var(--on-bad)" strokeWidth={3} /></g>}
      {!p.reduced && request.tick === w.tick && <circle r={7} fill="var(--pk-req)"><animateMotion dur="1.2s" repeatCount="1" fill="freeze" path={'M' + tracePath.map(x => x.join(' ')).join(' L ')} /></circle>}
    </g>}
  </Viewport>
}

const rect = (r: Rect) => ({ x: r.x, y: r.y, width: r.w, height: r.h })
