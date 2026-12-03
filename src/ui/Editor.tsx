import { useEffect, useRef, useState } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { yaml } from '@codemirror/lang-yaml'
import { act, useWorld } from '../session'

/** Multi-file editor over the virtual workspace. Saving is a journaled `save` op; applying is a normal terminal command. */
export default function Editor({ onRun }: { onRun: (cmd: string) => void }) {
  const files = useWorld(s => s.frame.world.files)
  const paths = Object.keys(files).sort()
  const [path, setPath] = useState(paths[0] ?? '')
  const saved = files[path] ?? ''
  const [draft, setDraft] = useState(saved)
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!host.current || !path) return
    const view = new EditorView({ doc: saved, parent: host.current, extensions: [basicSetup, yaml(), EditorView.contentAttributes.of({ 'aria-label': 'Editing ' + path }), EditorView.updateListener.of(u => { if (u.docChanged) setDraft(u.state.doc.toString()) })] })
    setDraft(saved)
    return () => view.destroy()
  }, [saved, path])
  if (!paths.length) return <p className="muted">This mission has no files in the virtual workspace.</p>
  const rel = path.replace('/workspace/', '')
  const inRepo = rel.startsWith('repo/')
  const chart = /\/(templates\/|Chart\.yaml|values)/.test(rel) && !inRepo
  return <div className="editor-panel">
    <div className="row">
      <label>File <select value={path} onChange={e => setPath(e.target.value)}>{paths.map(p => <option key={p} value={p}>{p.replace('/workspace/', '')}</option>)}</select></label>
      <span className="muted" aria-live="polite">{draft === saved ? 'Saved' : 'Unsaved changes'}</span>
    </div>
    <div className="editor" ref={host} />
    <div className="row">
      <button className="btn sm go" disabled={draft === saved || draft.length > 16000} onClick={() => act({ type: 'save', path, text: draft })}>Save file</button>
      {!inRepo && !chart && <button className="btn sm" disabled={draft !== saved} onClick={() => onRun('kubectl apply -f ' + rel)}>Apply with kubectl</button>}
      {inRepo && <button className="btn sm" disabled={draft !== saved} onClick={() => onRun('git status')}>Review in terminal (git status)</button>}
      <span className="muted">{inRepo ? 'Repository file: commit and push so Argo CD can see it.' : chart ? 'Chart file: render with helm template.' : 'Saving changes only the file. Nothing is applied until you run a command.'}</span>
    </div>
  </div>
}
