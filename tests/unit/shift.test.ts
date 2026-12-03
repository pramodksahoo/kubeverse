import { describe, expect, it } from 'vitest'
import { endpoints, finalState, freshShift, hint, needsCall, nextEndpoint, run, type Effect, type Shift } from '../../src/game/shift'

function play(s: Shift, cmds: string[]) {
  const fx: Effect[] = []
  const log: string[] = []
  for (const c of cmds) {
    const frames = run(s, c, needsCall(s) ? nextEndpoint(s)?.id : undefined)
    frames.forEach(f => { fx.push(...f.fx); log.push(...f.log.map(l => l.t)) })
    s = finalState(s, frames)
  }
  return { s, fx, log }
}

const WIN = ['kubectl get pods -o wide', 'curl http://web', 'curl http://web', 'kubectl scale deployment web --replicas=4', 'curl http://web', 'curl http://web', 'kubectl get nodes', 'kubectl drain worker-01', 'curl http://web', 'curl http://web', 'curl http://web']

describe('night shift reducer', () => {
  it('plays the full shift to a three-star win', () => {
    const { s, fx } = play(freshShift(), WIN)
    expect(s.done).toBe(true)
    expect(s.stars).toBe(3)
    expect(s.pods.every(p => p.node === 'w2' && p.phase === 'Running')).toBe(true)
    const kinds = fx.map(e => e.k)
    expect(kinds).toContain('incident')
    expect(kinds).toContain('win')
    const badges = fx.flatMap(e => (e.k === 'badge' ? [e.id] : []))
    expect(badges).toEqual(expect.arrayContaining(['first', 'oracle', 'fire', 'flawless', 'stars']))
  })

  it('starts the incident after scaling and fails only requests to worker-01', () => {
    const { s, fx } = play(freshShift(), WIN.slice(0, 4))
    expect(s.incident).toBe(true)
    expect(s.nodes.w1.hb).toBe(false)
    expect(fx.some(e => e.k === 'pause' && e.ms === 1400)).toBe(true)
    const results = endpoints(s).map((_, i) => { const r = play(s, Array(i + 1).fill('curl http://web')); return r.s.recent.at(-1) })
    expect(results).toContain(false)
    expect(results).toContain(true)
    const { log } = play(s, ['kubectl get pods'])
    expect(log.join('\n')).toContain('Running')
  })

  it('costs a heart for draining the healthy worker and refuses scale to zero', () => {
    const mid = play(freshShift(), WIN.slice(0, 4)).s
    const a = play(mid, ['kubectl drain worker-02']).s
    expect(a.hearts).toBe(2)
    expect(a.nodes.w2.cordoned).toBe(false)
    const b = play(a, ['kubectl scale deployment web --replicas=0']).s
    expect(b.hearts).toBe(1)
    expect(b.pods.length).toBe(4)
    const c = play(b, ['kubectl drain worker-02'])
    expect(c.s.over).toBe(true)
    expect(c.fx.some(e => e.k === 'lose')).toBe(true)
  })

  it('rewards a correct call and explains a wrong one', () => {
    const s1 = play(freshShift(), WIN.slice(0, 2)).s
    expect(needsCall(s1)).toBe(true)
    const right = run(s1, 'curl http://web', nextEndpoint(s1)!.id).flatMap(f => f.fx)
    expect(right).toContainEqual({ k: 'badge', id: 'oracle' })
    const wrongId = endpoints(s1).find(p => p.id !== nextEndpoint(s1)!.id)!.id
    const wrong = run(s1, 'curl http://web', wrongId).flatMap(f => f.fx)
    expect(wrong.some(e => e.k === 'reveal' && !e.good)).toBe(true)
    expect(wrong.some(e => e.k === 'badge' && e.id === 'oracle')).toBe(false)
  })

  it('drops a star for hints and lights the right card', () => {
    let s = freshShift()
    s = finalState(s, hint(s)); s = finalState(s, hint(s))
    expect(s.glow).toBe('pods')
    expect(s.combo).toBe(1)
    expect(play(s, WIN).s.stars).toBe(2)
  })

  it('cordon alone does not finish the evacuation', () => {
    const mid = play(freshShift(), WIN.slice(0, 7)).s
    const c = play(mid, ['kubectl cordon worker-01']).s
    expect(c.f.drained).toBe(false)
    expect(c.pods.some(p => p.node === 'w1')).toBe(true)
  })

  it('rejects unknown input explicitly and is deterministic', () => {
    expect(play(freshShift(), ['rm -rf /']).log.at(-1)).toContain('command not found')
    expect(play(freshShift(), ['kubectl apply -f x.yaml']).log.at(-1)).toContain('does not support')
    expect(JSON.stringify(play(freshShift(), WIN).s)).toBe(JSON.stringify(play(freshShift(), WIN).s))
  })
})
