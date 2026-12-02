import type { World } from '../sim/model'
import { command } from '../sim/cli'

/** Shared technical view: every table is produced by the virtual CLI on a copy of the world, identical to terminal output. */
export default function Resources({ world }: { world: World }) {
  const run = (cmd: string, cwd?: string) => {
    const clone = structuredClone(world)
    if (cwd) clone.cwd = cwd
    try { return command(clone, cmd) } catch (e) { return e instanceof Error ? e.message : 'failed' }
  }
  const sections: [string, string, string?][] = [
    ['Nodes', 'kubectl get nodes -o wide'], ['Deployments', 'kubectl get deployments -A'], ['ReplicaSets', 'kubectl get replicasets -A'],
    ['Pods', 'kubectl get pods -A -o wide'], ['Services', 'kubectl get services -A'], ['EndpointSlices', 'kubectl get endpointslices -A'],
  ]
  if (world.apps.length) sections.push(['Argo CD Applications', 'argocd app list'])
  if (world.git.commits.length) sections.push(['Git history', 'git log --oneline', '/workspace/repo'])
  sections.push(['Helm releases', 'helm list -A'])
  return <div className="resources" aria-label="Technical resource view">
    {sections.map(([title, cmd, cwd]) => <section key={title}><h3>{title} <code>{cmd}</code></h3><pre tabIndex={0}>{run(cmd, cwd)}</pre></section>)}
  </div>
}
