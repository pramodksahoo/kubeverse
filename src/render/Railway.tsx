import type { World } from '../sim/model'
import { compare } from '../sim/argocd'
import { gitState } from '../ui/entities'
import { Block, Hit, Label, Viewport, type Layout, type RendererProps } from './svg'

const W = 1000, H = 640
const ROW = 150

const syncColor = (s: string) => s === 'Synced' ? '#7fdcb0' : s === 'OutOfSync' ? '#e9a23b' : '#9aa59f'
const healthColor = (h: string) => h === 'Healthy' ? '#7fdcb0' : h === 'Progressing' ? '#7fb0d8' : h === 'Degraded' || h === 'Missing' ? '#e0645a' : '#9aa59f'

export function railwayLayout(w: World): Layout {
  const l: Layout = new Map()
  l.set('git/local', { x: 24, y: 24, w: 300, h: 120 })
  l.set('git/remote', { x: 676, y: 24, w: 300, h: 120 })
  l.set('repo-server', { x: 24, y: 200, w: 150, h: 96 })
  w.apps.slice(0, 3).forEach((a, i) => {
    const y = 190 + i * ROW
    l.set('argocd/' + a.name, { x: 210, y, w: 220, h: 120 })
    const c = compare(w, a)
    const waves = [...new Set(c.resources.map(r => r.wave))].sort((x, z) => x - z)
    const colW = Math.min(180, (W - 24 - 470) / Math.max(1, waves.length))
    c.resources.forEach(r => {
      const col = waves.indexOf(r.wave), row = c.resources.filter(x => x.wave === r.wave).indexOf(r)
      l.set((r.kind === 'Deployment' ? 'deploy/' : 'svc/') + r.namespace + '/' + r.name, { x: 470 + col * colW, y: y + 22 + row * 34, w: colW - 14, h: 28 })
    })
  })
  return l
}

export default function Railway({ world: w, ...p }: RendererProps & { world: World }) {
  const l = railwayLayout(w)
  const g = gitState(w)
  const down = w.faults.some(f => f.kind === 'repo-unavailable')
  const chain: string[] = []
  for (let id = w.git.head; id && chain.length < 6; id = w.git.commits.find(c => c.id === id)?.parent ?? null) chain.unshift(id)
  const local = l.get('git/local')!, remote = l.get('git/remote')!
  const remoteCommit = w.git.commits.find(c => c.id === w.git.remote)
  return <Viewport width={W} height={H} layout={l} focus={p.focus} reduced={p.reduced} title="GitOps Railway map">
    <rect width={W} height={H} fill="var(--map-bg)" />
    {/* main line from local repository to origin */}
    <path d={`M${local.x + local.w} 84 H ${remote.x}`} stroke="var(--map-rail)" strokeWidth={6} />
    <path d={`M${local.x + local.w} 84 H ${remote.x}`} stroke="var(--map-bg)" strokeWidth={2} strokeDasharray="2 10" />
    {chain.map((id, i) => {
      const x = local.x + local.w + 26 + i * ((remote.x - local.x - local.w - 52) / Math.max(1, 5))
      const c = w.git.commits.find(k => k.id === id)!
      const pushed = isAncestor(w, id, w.git.remote)
      return <g key={id}>
        <circle cx={x} cy={84} r={9} fill={pushed ? '#7fdcb0' : '#e6b84f'} stroke="var(--map-bg)" strokeWidth={3} />
        <Label x={x} y={66} size={10} anchor="middle" mono fill="var(--map-muted)">{id}</Label>
        {p.xray && <Label x={x} y={110} size={9} anchor="middle" fill="var(--map-muted)">{c.message.slice(0, 18)}</Label>}
      </g>
    })}
    <Hit id="git/local" label={`Local repository: HEAD ${w.git.head ?? 'none'}, ${g.modified} modified, ${g.staged} staged, ${g.ahead} commits not pushed`} {...p}>
      <Block r={local} depth={12} top="#f2d9a6" front="#8f7442" side="#735d35" />
      <Label x={local.x + 14} y={local.y + 26} size={15} weight={700} fill="#2b2110">Workspace station</Label>
      <Label x={local.x + 14} y={local.y + 50} size={11} mono fill="#3d3018">HEAD {w.git.head ?? '—'}</Label>
      <Label x={local.x + 14} y={local.y + 70} size={11} mono fill="#3d3018">{g.modified} modified · {g.staged} staged</Label>
      <Label x={local.x + 14} y={local.y + 90} size={11} mono fill={g.ahead ? '#8a3c10' : '#3d3018'}>{g.ahead ? g.ahead + ' commit(s) waiting to push' : 'in step with origin'}</Label>
    </Hit>
    <Hit id="git/remote" label={`Git remote origin/main at ${w.git.remote ?? 'nothing'}${down ? ', unreachable' : ''}`} {...p}>
      <Block r={remote} depth={12} top={down ? '#7b7f7c' : '#f2c58a'} front="#8f6a3a" side="#735530" dashed={down} />
      <Label x={remote.x + 14} y={remote.y + 26} size={15} weight={700} fill="#2b2110">origin/main</Label>
      <Label x={remote.x + 14} y={remote.y + 50} size={11} mono fill="#3d3018">{w.git.remote ?? 'no commits pushed'}</Label>
      <Label x={remote.x + 14} y={remote.y + 70} size={11} fill="#3d3018">{remoteCommit ? remoteCommit.message.slice(0, 34) : ''}</Label>
      {down && <Label x={remote.x + 14} y={remote.y + 94} size={11} weight={700} fill="#5a0f0a">UNREACHABLE (fault)</Label>}
    </Hit>
    <g>
      <path d={`M${remote.x + remote.w / 2} ${remote.y + remote.h} V 170 H 99 V 200`} fill="none" stroke={down ? '#e0645a' : 'var(--map-rail)'} strokeWidth={3} strokeDasharray={down ? '6 6' : undefined} />
      <Block r={l.get('repo-server')!} depth={8} top={down ? '#6b706d' : '#b9c7d6'} front="#566577" side="#45515f" />
      <Label x={36} y={226} size={13} weight={700} fill="#152030">repo-server</Label>
      <Label x={36} y={246} size={10} fill="#152030">{down ? 'cannot fetch Git' : 'fetches + renders'}</Label>
      <Label x={36} y={264} size={10} mono fill="#152030">{w.apps.length} app(s)</Label>
    </g>
    {w.apps.length === 0 && <Label x={210} y={240} size={13} fill="var(--map-muted)">No Argo CD Application in this mission. Git commands still work on the local repository.</Label>}
    {w.apps.slice(0, 3).map(a => {
      const id = 'argocd/' + a.name, r = l.get(id)!, c = compare(w, a)
      const op = a.operation
      return <g key={id}>
        <path d={`M174 248 H 190 V ${r.y + r.h / 2} H ${r.x}`} fill="none" stroke="var(--map-rail)" strokeWidth={3} />
        <path d={`M${r.x + r.w} ${r.y + r.h / 2} H 470`} stroke="var(--map-rail)" strokeWidth={3} />
        <Hit id={id} label={`Argo CD Application ${a.name}: ${c.sync}, ${c.health}${c.error ? ', ' + c.error : ''}`} {...p}>
          <Block r={r} depth={10} top="var(--map-card)" front="var(--map-cliff)" side="var(--map-cliff-side)" />
          <rect x={r.x} y={r.y} width={6} height={r.h} fill={syncColor(c.sync)} />
          <Label x={r.x + 16} y={r.y + 22} size={14} weight={700}>app/{a.name}</Label>
          <Label x={r.x + 16} y={r.y + 42} size={11} mono fill={syncColor(c.sync)}>{c.sync}</Label>
          <Label x={r.x + 110} y={r.y + 42} size={11} mono fill={healthColor(c.health)}>{c.health}</Label>
          <Label x={r.x + 16} y={r.y + 60} size={10} mono fill="var(--map-muted)">observed {a.observedRevision ?? '—'} · synced {a.syncedRevision ?? '—'}</Label>
          <Label x={r.x + 16} y={r.y + 78} size={10} mono fill="var(--map-muted)">{a.automated ? 'auto' : 'manual'}{a.selfHeal ? ' · self-heal' : ''}{a.prune ? ' · prune' : ''} · {a.source}:{a.path}</Label>
          <Label x={r.x + 16} y={r.y + 98} size={10} fill={op?.phase === 'Failed' || c.error ? '#f0948c' : 'var(--map-muted)'}>{(c.error || op?.message || 'No sync operation yet').slice(0, 40)}</Label>
        </Hit>
        {c.resources.map(res => {
          const rid = (res.kind === 'Deployment' ? 'deploy/' : 'svc/') + res.namespace + '/' + res.name, rr = l.get(rid)!
          const running = op?.phase === 'Running' && op.waves[op.wave] === res.wave
          return <Hit key={rid} id={rid} label={`${res.kind} ${res.name}, wave ${res.wave}: ${res.status}, ${res.health}${res.prune ? ', requires pruning' : ''}${res.diff.length ? ', ' + res.diff.join('; ') : ''}`} {...p}>
            <Block r={rr} depth={6} top={res.prune ? 'var(--map-lot)' : syncColor(res.status)} front="#33403a" side="#28322e" dashed={res.prune} />
            <circle cx={rr.x + rr.w - 10} cy={rr.y + 14} r={5} fill={healthColor(res.health)} stroke="#0f1a15" />
            <Label x={rr.x + 8} y={rr.y + 18} size={10} weight={700} fill="#0f1a15" mono>{res.kind === 'Deployment' ? 'deploy' : 'svc'}/{res.name}</Label>
            {running && <g><rect x={rr.x - 4} y={rr.y - 4} width={rr.w + 8} height={rr.h + 8} rx={6} fill="none" stroke="#bef580" strokeWidth={2} />
              {!p.reduced && <rect x={rr.x - 4} y={rr.y - 4} width={rr.w + 8} height={rr.h + 8} rx={6} fill="none" stroke="#bef580" strokeWidth={2}><animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite" /></rect>}</g>}
            {p.xray && res.diff[0] && <Label x={rr.x} y={rr.y + rr.h + 11} size={9} mono fill="#e9a23b">{res.diff[0].slice(0, 34)}</Label>}
          </Hit>
        })}
        {[...new Set(c.resources.map(x => x.wave))].sort((x, z) => x - z).map(wave => {
          const first = c.resources.find(x => x.wave === wave)!
          const rr = l.get((first.kind === 'Deployment' ? 'deploy/' : 'svc/') + first.namespace + '/' + first.name)!
          return <Label key={wave} x={rr.x} y={r.y + 12} size={10} mono fill="var(--map-muted)">wave {wave}{op?.phase === 'Running' && op.waves[op.wave] === wave ? ' ◀ syncing' : ''}</Label>
        })}
      </g>
    })}
  </Viewport>
}

function isAncestor(w: World, id: string, of: string | null) {
  for (let c = w.git.commits.find(k => k.id === of); c; c = w.git.commits.find(k => k.id === c!.parent)) if (c.id === id) return true
  return false
}
