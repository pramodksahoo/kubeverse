import type { World } from '../sim/model'
import { compare } from '../sim/argocd'
import { Block, Hit, Label, Viewport, type Layout, type RendererProps } from './svg'

const W = 1000, H = 640
const palette = ['var(--w-val-1)', 'var(--w-val-2)', 'var(--w-val-3)', 'var(--w-val-4)', 'var(--w-val-5)', 'var(--w-val-6)']

export function factoryLayout(w: World): Layout {
  const l: Layout = new Map()
  l.set('helm/render', { x: 360, y: 70, w: 260, h: 170 })
  const sources = w.render?.sources ?? []
  sources.slice(0, 6).forEach((_, i) => l.set('source/' + i, { x: 24, y: 40 + i * 44, w: 280, h: 34 }))
  w.render?.documents.slice(0, 6).forEach((d, i) => l.set('doc/' + i, { x: 680, y: 60 + i * 42, w: 290, h: 34 }))
  w.releases.slice(0, 3).forEach((r, i) => l.set('helm/release/' + r.name, { x: 24 + i * 324, y: 440, w: 300, h: 170 }))
  return l
}

export default function Factory({ world: w, ...p }: RendererProps & { world: World }) {
  const l = factoryLayout(w)
  const r = w.render
  const machine = l.get('helm/render')!
  const winners = new Map<string, number>()
  r?.provenance.forEach(pv => winners.set(pv.source, (winners.get(pv.source) ?? 0) + 1))
  const helmApps = w.apps.filter(a => a.source === 'helm')
  return <Viewport width={W} height={H} layout={l} focus={p.focus} reduced={p.reduced} title="Helm Factory map">
    <rect width={W} height={H} fill="var(--map-bg)" />
    <Label x={24} y={26} size={12} weight={700} fill="var(--map-muted)">VALUE STREAMS (later overrides earlier)</Label>
    {!r && <Label x={24} y={62} size={12} fill="var(--map-muted)">No values have flowed yet: run helm template or install.</Label>}
    {r?.sources.slice(0, 6).map((s, i) => {
      const b = l.get('source/' + i)!, color = palette[i % palette.length]
      return <g key={s}>
        <path d={`M${b.x + b.w} ${b.y + b.h / 2} C ${b.x + b.w + 30} ${b.y + b.h / 2}, ${machine.x - 30} ${machine.y + 40 + i * 18}, ${machine.x} ${machine.y + 40 + i * 18}`} fill="none" stroke={color} strokeWidth={winners.get(s) ? 5 : 2} opacity={.85} />
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={17} fill="var(--map-card)" stroke={color} strokeWidth={2} />
        <Label x={b.x + 14} y={b.y + 22} size={11} mono>{i + 1}. {s.length > 22 ? s.slice(0, 21) + '…' : s}</Label>
        <Label x={b.x + b.w - 12} y={b.y + 22} size={10} anchor="end" mono fill={color}>{winners.get(s) ? winners.get(s) + ' win' : 'unused'}</Label>
      </g>
    })}
    <Hit id="helm/render" label={r ? `Template renderer: chart ${r.chart}, ${r.error ? 'failed: ' + r.error : r.documents.length + ' documents rendered'}` : 'Template renderer: idle'} {...p}>
      <Block r={machine} depth={16} top={r?.error ? 'var(--w-pod-err-top)' : 'var(--w-mach-top)'} front="var(--w-mach-front)" side="var(--w-mach-side)" />
      <Label x={machine.x + 16} y={machine.y + 28} size={15} weight={700} fill="var(--w-on-block)">Template press</Label>
      <Label x={machine.x + 16} y={machine.y + 50} size={11} mono fill="var(--w-on-block)">{r ? r.chart : 'idle'}</Label>
      <Label x={machine.x + 16} y={machine.y + 70} size={11} fill="var(--w-on-block)">{r ? r.mode + ' · release ' + r.release + ' · tick ' + r.tick : 'waiting for a render'}</Label>
      {r?.error && <foreignObject x={machine.x + 12} y={machine.y + 82} width={machine.w - 24} height={80}><p className="svg-note error">{r.error}</p></foreignObject>}
      {r && !r.error && <Label x={machine.x + 16} y={machine.y + 96} size={11} fill="var(--w-on-block)">{r.documents.length} manifest(s) pressed</Label>}
    </Hit>
    {r && !r.error && r.documents.slice(0, 6).map((d, i) => {
      const b = l.get('doc/' + i)!
      return <g key={i}>
        <path d={`M${machine.x + machine.w} ${machine.y + 50 + i * 16} C ${b.x - 30} ${machine.y + 50 + i * 16}, ${b.x - 30} ${b.y + b.h / 2}, ${b.x} ${b.y + b.h / 2}`} fill="none" stroke="var(--map-rail)" strokeWidth={2} />
        <Block r={b} depth={6} top="var(--w-doc-top)" front="var(--w-doc-front)" side="var(--w-doc-side)" />
        <Label x={b.x + 10} y={b.y + 21} size={11} weight={700} fill="var(--w-on-block)" mono>{d.kind}/{d.name}</Label>
        {p.xray && <Label x={b.x + b.w - 8} y={b.y + 21} size={9} anchor="end" fill="var(--w-on-block-2)" mono>{d.source.split('/').pop()}</Label>}
      </g>
    })}
    {r && <g>
      <Label x={360} y={276} size={12} weight={700} fill="var(--map-muted)">VALUE PROVENANCE (key = value ← source)</Label>
      {r.provenance.slice(0, p.xray ? 8 : 5).map((pv, i) => {
        const color = palette[r.sources.indexOf(pv.source) % palette.length] ?? 'var(--map-ink)'
        return <Label key={pv.key} x={360} y={298 + i * 18} size={11} mono><tspan>{pv.key} = {pv.value.slice(0, 20)} </tspan><tspan fill={color}>← {pv.source.slice(0, 28)}</tspan></Label>
      })}
    </g>}
    {helmApps.map((a, i) => {
      const c = compare(w, a)
      return <g key={a.name}>
        <rect x={680} y={330 + i * 46} width={290} height={38} rx={6} fill="var(--map-card)" stroke="var(--w-git-top)" strokeDasharray="4 3" />
        <Label x={692} y={346 + i * 46} size={11} weight={700}>Argo CD renders {a.path} for app/{a.name}</Label>
        <Label x={692} y={362 + i * 46} size={10} mono fill="var(--map-muted)">{c.error ? c.error.slice(0, 44) : c.desired.length + ' manifests · no Helm release record'}</Label>
      </g>
    })}
    <Label x={24} y={428} size={12} weight={700} fill="var(--map-muted)">RELEASE SHELVES</Label>
    {w.releases.length === 0 && <Label x={24} y={460} size={12} fill="var(--map-muted)">No Helm releases installed in this cluster.</Label>}
    {w.releases.slice(0, 3).map(rel => {
      const id = 'helm/release/' + rel.name, b = l.get(id)!
      const top = rel.revisions.at(-1)!
      return <Hit key={id} id={id} label={`Helm release ${rel.name} in ${rel.namespace}: revision ${top.revision} ${top.status}`} {...p}>
        <Block r={b} depth={12} top="var(--map-card)" front="var(--map-cliff)" side="var(--map-cliff-side)" />
        <Label x={b.x + 14} y={b.y + 24} size={14} weight={700}>release/{rel.name}</Label>
        <Label x={b.x + b.w - 14} y={b.y + 24} size={10} anchor="end" mono fill="var(--map-muted)">ns {rel.namespace}</Label>
        {rel.revisions.slice(-5).map((rv, i) => {
          const color = rv.status === 'deployed' ? 'var(--w-pod-ok-top)' : rv.status === 'failed' ? 'var(--w-pod-err-top)' : rv.status === 'uninstalled' ? 'var(--w-down-top)' : 'var(--w-pod-pend-top)'
          return <g key={rv.revision}>
            <rect x={b.x + 14 + i * 56} y={b.y + 44} width={48} height={54} rx={4} fill={color} />
            <Label x={b.x + 38 + i * 56} y={b.y + 68} size={15} weight={700} anchor="middle" fill="var(--w-on-block)">{rv.revision}</Label>
            <Label x={b.x + 38 + i * 56} y={b.y + 86} size={8} anchor="middle" fill="var(--w-on-block)" mono>{rv.status.slice(0, 10)}</Label>
          </g>
        })}
        <Label x={b.x + 14} y={b.y + 122} size={10} mono fill="var(--map-muted)">{top.chart} · {top.description.slice(0, 32)}</Label>
        {p.xray && <Label x={b.x + 14} y={b.y + 142} size={10} mono fill="var(--map-muted)">values {JSON.stringify(top.values).slice(0, 40)}</Label>}
      </Hit>
    })}
  </Viewport>
}
