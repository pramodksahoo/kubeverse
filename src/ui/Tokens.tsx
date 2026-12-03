import raw from '../styles/tokens.css?raw'

const names = [...new Set([...raw.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))]
const isType = (n: string) => n.startsWith('--t-') || n.startsWith('--f-')
const isSpace = (n: string) => n.startsWith('--s-') || n === '--measure'
const colours = names.filter(n => !isType(n) && !isSpace(n))

const groups: [string, (n: string) => boolean][] = [
  ['Surfaces and ink', n => /^--(bg|bg2|panel|panel2|edge|edge2|ink|muted|faint|scrim|glow|white|black|shadow|board-bg|bg-glow)/.test(n)],
  ['Lines and status', n => /^--(k8s|argo|helm|junc|gold|ok|bad|warn|go|on-|focus|confetti)/.test(n)],
  ['Board, packets and pods', n => /^--(tile|pk-|pod|unk|bad\d|c-)/.test(n)],
  ['World maps', n => n.startsWith('--map-') || n.startsWith('--w-') || n.startsWith('--rail') || n.startsWith('--wm-')],
  ['WebGL materials', n => n.startsWith('--w3-')],
  ['Legacy aliases', n => /^--(surface|line|accent|danger)/.test(n)],
]

function Swatches({ theme }: { theme: 'dark' | 'light' }) {
  const placed = new Set<string>()
  return <section className="tok-col night" data-theme={theme} aria-label={theme + ' theme tokens'}>
    <h2>{theme === 'dark' ? 'Dark' : 'Light'}</h2>
    {groups.map(([title, match]) => {
      const list = colours.filter(n => !placed.has(n) && match(n))
      list.forEach(n => placed.add(n))
      return <div key={title}><h3>{title}</h3><ul className="tok-list">
        {list.map(n => <li key={n}><i style={n === '--shadow' ? { boxShadow: `var(${n})` } : { background: `var(${n})` }} /><code>{n}</code></li>)}
      </ul></div>
    })}
    <h3>Type</h3>
    <p style={{ font: '700 var(--t-2xl)/1.1 var(--f-display)' }}>Unbounded display</p>
    <p style={{ font: '500 var(--t-md)/1.5 var(--f-ui)' }}>Figtree interface text at --t-md</p>
    <p style={{ font: '500 var(--t-sm)/1.5 var(--f-mono)' }}>kubectl get pods -o wide # JetBrains Mono</p>
    <ul className="tok-list">{names.filter(n => n.startsWith('--t-')).map(n => <li key={n}><span style={{ fontSize: `var(${n})` }}>Aa</span><code>{n}</code></li>)}</ul>
    <h3>Spacing</h3>
    <ul className="tok-list">{names.filter(n => n.startsWith('--s-')).map(n => <li key={n}><b className="tok-space" style={{ width: `var(${n})` }} /><code>{n}</code></li>)}</ul>
  </section>
}

/** Every design token, rendered in both themes at once for review. */
export default function Tokens() {
  return <main className="wrap screen tokens" id="main" tabIndex={-1}>
    <h1>Design tokens</h1>
    <p className="muted">All colours come from <code>src/styles/tokens.css</code>. Each column forces one theme.</p>
    <div className="tok-grid"><Swatches theme="dark" /><Swatches theme="light" /></div>
  </main>
}
