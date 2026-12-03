import { useMemo } from 'react'
import type { WorldId } from '../content/summaries'
import { startFrame } from '../sim/kernel'
import City from '../render/City'
import Railway from '../render/Railway'
import Factory from '../render/Factory'

const preview: Record<WorldId, string> = { kubernetes: 'living-cluster', gitops: 'drift-self-heal', helm: 'upgrade-rollback', integrated: 'chart-to-cluster' }
const noop = () => {}

/** Static previews are the real starting state of a mission, rendered by the same renderer used in play. */
export default function WorldPreview({ world }: { world: WorldId }) {
  const w = useMemo(() => startFrame(preview[world]).world, [world])
  const p = { selected: '', onSelect: noop, xray: false, trace: false, focus: '', reduced: true }
  return <div className="preview" aria-hidden="true" inert>
    {world === 'gitops' ? <Railway world={w} {...p} /> : world === 'helm' ? <Factory world={w} {...p} /> : <City world={w} request={null} {...p} />}
  </div>
}
