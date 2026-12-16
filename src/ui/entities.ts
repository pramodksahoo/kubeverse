import { command } from '../sim/cli'
import { worktree, headTree, remoteTree, commitById } from '../sim/git'
import type { World } from '../sim/model'
import type { FaultOffer } from '../content/schema'
import type { FaultKind } from '../sim/kernel'

/**
 * Entity ids share the event `target` format emitted by the engine
 * (node/NAME, pod/NS/NAME, deploy/NS/NAME, svc/NS/NAME, argocd/APP, helm/release/NAME, git/local, git/remote, helm/render, control-plane)
 * so camera focus can follow events without a translation table.
 */
export type EntityId = string

/** Maps an event target to the entity a renderer draws (ReplicaSets are drawn as part of their Deployment). */
export function focusTarget(w: World, target: string): EntityId {
  if (target.startsWith('rs/')) {
    const [, ns, name] = target.split('/')
    const rs = w.replicaSets.find(r => r.namespace === ns && r.name === name)
    return rs ? 'deploy/' + ns + '/' + rs.deployment : 'control-plane'
  }
  if (target.startsWith('file/')) return target.includes('/workspace/repo/') ? 'git/local' : 'control-plane'
  return target
}

export function entityLabel(id: EntityId) {
  const parts = id.split('/')
  const kinds: Record<string, string> = { node: 'Node', pod: 'Pod', deploy: 'Deployment', svc: 'Service', argocd: 'Argo CD Application', git: 'Git', helm: 'Helm' }
  if (id === 'control-plane') return 'Control plane'
  if (id === 'helm/render') return 'Template renderer'
  if (id.startsWith('helm/release/')) return 'Helm release ' + parts[2]
  if (id === 'git/local') return 'Local repository'
  if (id === 'git/remote') return 'Git remote (origin)'
  return (kinds[parts[0]] ?? parts[0]) + ' ' + parts.at(-1)
}

/** Inspector text is produced by the same virtual CLI on a throwaway clone, so it can never disagree with the terminal. */
export function inspect(w: World, id: EntityId): { command: string; output: string } {
  const parts = id.split('/')
  let cmd = ''
  if (id === 'control-plane') cmd = 'kubectl get events -A'
  else if (parts[0] === 'node') cmd = 'kubectl describe node ' + parts[1]
  else if (parts[0] === 'pod') cmd = 'kubectl describe pod ' + parts[2] + ' -n ' + parts[1]
  else if (parts[0] === 'deploy') cmd = 'kubectl describe deployment ' + parts[2] + ' -n ' + parts[1]
  else if (parts[0] === 'svc') cmd = 'kubectl describe service ' + parts[2] + ' -n ' + parts[1]
  else if (parts[0] === 'argocd') cmd = 'argocd app get ' + parts[1]
  else if (id.startsWith('helm/release/')) cmd = 'helm history ' + parts[2] + ' -n ' + (w.releases.find(r => r.name === parts[2])?.namespace ?? 'default')
  else if (id === 'git/local') cmd = 'git status'
  else if (id === 'git/remote') cmd = 'git log --oneline'
  if (id === 'helm/render') return { command: '(last render record)', output: renderSummary(w) }
  if (!cmd) return { command: '', output: 'No inspector for ' + id }
  const clone = structuredClone(w)
  if (id.startsWith('git/')) clone.cwd = '/workspace/repo'
  try { return { command: cmd, output: command(clone, cmd) } } catch (e) { return { command: cmd, output: e instanceof Error ? e.message : 'failed' } }
}

export function renderSummary(w: World) {
  const r = w.render
  if (!r) return 'Nothing has been rendered yet. Run helm template, helm install or helm upgrade.'
  return [
    'Chart ' + r.chart + ' · release ' + r.release + ' · ' + r.mode + ' at tick ' + r.tick,
    'Value sources (later wins): ' + r.sources.join(' → '),
    ...r.provenance.map(p => '  ' + p.key + ' = ' + p.value + '   ← ' + p.source),
    r.error ? 'ERROR ' + r.error : 'Documents: ' + r.documents.map(d => d.kind + '/' + d.name + ' (' + d.source + ')').join(', '),
  ].join('\n')
}

export function gitState(w: World) {
  const tree = worktree(w), head = headTree(w), remote = remoteTree(w)
  const paths = new Set([...Object.keys(tree), ...Object.keys(head), ...Object.keys(w.git.index)])
  let modified = 0, staged = 0
  for (const p of paths) {
    if (tree[p] !== w.git.index[p]) modified++
    if (w.git.index[p] !== head[p]) staged++
  }
  const ahead: string[] = []
  for (let c = commitById(w, w.git.head); c && c.id !== w.git.remote; c = commitById(w, c.parent)) ahead.push(c.id)
  return { modified, staged, ahead: ahead.length, hasRemote: !!remote }
}

export const clearKind: Record<FaultOffer['kind'], FaultKind> = { disconnect: 'reconnect', readiness: 'readiness-clear', 'repo-down': 'repo-up', capacity: 'capacity-restore', hang: 'hang' }

export function faultActive(w: World, f: FaultOffer) {
  if (f.kind === 'repo-down') return w.faults.some(x => x.kind === 'repo-unavailable')
  const target = f.kind === 'readiness' && !f.target.includes('/') ? 'default/' + f.target : f.target
  return w.faults.some(x => x.kind === f.kind && x.target === target)
}

export const short = (pod: string) => pod.split('-').slice(-2).join('-')
