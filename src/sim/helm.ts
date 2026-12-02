import { parse as parseYaml, stringify } from 'yaml'
import { event, type Provenance, type Release, type RenderRecord, type World } from './model'
import { parseManifests, type ResourceSpec } from './manifest'
import { applySpec, deleteResource, findDeployment, findService } from './k8s'
import { isDir, readFile, resolvePath } from './vfs'
import { fail, nameRule, SimError } from './util'

type Values = Record<string, unknown>
type Pipe = { commands: string[][]; line: number }
type TNode = { t: 'text'; v: string } | { t: 'out'; pipe: Pipe } | { t: 'if'; cond: Pipe; then: TNode[]; else: TNode[] }

const unavailable = new Set(['lookup', 'include', 'tpl', 'toYaml', 'fromYaml', 'randAlphaNum', 'randAlpha', 'now', 'date', 'uuidv4', 'genCA', 'genPrivateKey', 'env', 'expandenv', 'getHostByName', 'files'])

function tokenize(src: string, line: number): string[] {
  const out: string[] = []
  const re = /"(?:[^"\\]|\\.)*"|[^\s"]+/g
  for (const m of src.matchAll(re)) out.push(m[0])
  if (out.join('').replace(/\s/g, '') !== src.replace(/\s/g, '')) throw new SimError('line ' + line + ': unterminated string')
  return out
}

function parsePipe(src: string, line: number): Pipe {
  if (/[()]/.test(src)) throw new SimError('line ' + line + ': parenthesized expressions are unavailable in the KubeVerse renderer')
  if (/:=|\$/.test(src)) throw new SimError('line ' + line + ': template variables are unavailable in the KubeVerse renderer')
  const parts: string[] = []
  let current = '', quoted = false
  for (const ch of src) {
    if (ch === '"') quoted = !quoted
    if (ch === '|' && !quoted) { parts.push(current); current = '' } else current += ch
  }
  parts.push(current)
  const commands = parts.map(p => tokenize(p.trim(), line))
  if (commands.some(c => !c.length)) throw new SimError('line ' + line + ': empty pipeline segment')
  return { commands, line }
}

export function compile(source: string): TNode[] {
  if (source.length > 16000) throw new SimError('template exceeds 16000 characters')
  const root: TNode[] = []
  const stack: { node: Extract<TNode, { t: 'if' }>; inElse: boolean }[] = []
  const push = (n: TNode) => {
    const top = stack.at(-1)
    ;(top ? (top.inElse ? top.node.else : top.node.then) : root).push(n)
  }
  const re = /\{\{(-?)\s*([\s\S]*?)\s*(-?)\}\}/g
  let last = 0, trimNext = false, m: RegExpExecArray | null
  const lineAt = (i: number) => source.slice(0, i).split('\n').length
  const text = (v: string, trimLeft: boolean) => {
    let s = trimNext ? v.replace(/^\s+/, '') : v
    if (trimLeft) s = s.replace(/\s+$/, '')
    if (s) push({ t: 'text', v: s })
  }
  let count = 0
  while ((m = re.exec(source))) {
    if (++count > 400) throw new SimError('too many template actions')
    const line = lineAt(m.index)
    text(source.slice(last, m.index), m[1] === '-')
    last = re.lastIndex
    trimNext = m[3] === '-'
    const body = m[2]
    if (body.startsWith('/*')) { if (!body.endsWith('*/')) throw new SimError('line ' + line + ': unclosed comment'); continue }
    const [word, ...rest] = body.split(/\s+/)
    if (word === 'if') {
      if (stack.length >= 4) throw new SimError('line ' + line + ': conditionals nested too deeply')
      const node: Extract<TNode, { t: 'if' }> = { t: 'if', cond: parsePipe(rest.join(' '), line), then: [], else: [] }
      push(node)
      stack.push({ node, inElse: false })
    } else if (word === 'else') {
      if (rest.length) throw new SimError('line ' + line + ': "else if" is unavailable; use nested if blocks')
      const top = stack.at(-1)
      if (!top || top.inElse) throw new SimError('line ' + line + ': unexpected else')
      top.inElse = true
    } else if (word === 'end') {
      if (!stack.pop()) throw new SimError('line ' + line + ': unexpected end')
    } else if (['range', 'with', 'define', 'template', 'block', 'break', 'continue'].includes(word)) {
      throw new SimError('line ' + line + ': action "' + word + '" is unavailable in the KubeVerse renderer')
    } else {
      push({ t: 'out', pipe: parsePipe(body, line) })
    }
  }
  if (source.indexOf('{{', last) >= 0) throw new SimError('line ' + lineAt(last) + ': unclosed action')
  text(source.slice(last), false)
  if (stack.length) throw new SimError('unexpected EOF: missing {{ end }}')
  return root
}

export interface RenderContext {
  layers: { source: string; values: Values }[]
  release: { Name: string; Namespace: string; Revision: number; IsInstall: boolean; IsUpgrade: boolean }
  chart: { Name: string; Version: string; AppVersion: string }
  provenance: Map<string, Provenance>
}

const empty = (v: unknown) => v === undefined || v === null || v === '' || v === 0 || v === false || (Array.isArray(v) && !v.length) || (typeof v === 'object' && v !== null && !Array.isArray(v) && !Object.keys(v).length)

function dig(obj: unknown, path: string[]): unknown {
  let cur = obj
  for (const p of path) {
    if (cur === null || typeof cur !== 'object' || Array.isArray(cur) || !Object.hasOwn(cur, p)) return undefined
    cur = (cur as Values)[p]
  }
  return cur
}

export function merged(layers: RenderContext['layers']): Values {
  const merge = (a: Values, b: Values): Values => {
    const out: Values = { ...a }
    for (const [k, v] of Object.entries(b)) {
      const prev = out[k]
      out[k] = v && typeof v === 'object' && !Array.isArray(v) && prev && typeof prev === 'object' && !Array.isArray(prev) ? merge(prev as Values, v as Values) : v
    }
    return out
  }
  return layers.reduce((acc, l) => merge(acc, l.values), {} as Values)
}

function term(token: string, ctx: RenderContext, line: number): unknown {
  if (/^".*"$/.test(token)) return JSON.parse(token)
  if (/^-?\d+$/.test(token)) return Number(token)
  if (token === 'true' || token === 'false') return token === 'true'
  if (token === 'nil') return null
  if (!token.startsWith('.')) throw new SimError('line ' + line + ': unexpected "' + token + '"')
  const path = token.slice(1).split('.')
  const [scope, ...rest] = path
  if (scope === 'Values') {
    const values = merged(ctx.layers)
    const value = dig(values, rest)
    const winner = [...ctx.layers].reverse().find(l => dig(l.values, rest) !== undefined)
    const k = rest.join('.')
    if (k && !ctx.provenance.has(k)) ctx.provenance.set(k, { key: k, value: value === undefined ? '<missing>' : typeof value === 'object' ? '<map>' : String(value), source: winner?.source ?? 'missing' })
    return value
  }
  if (scope === 'Release' && rest.length === 1 && rest[0] in ctx.release) return ctx.release[rest[0] as keyof RenderContext['release']]
  if (scope === 'Chart' && rest.length === 1 && rest[0] in ctx.chart) return ctx.chart[rest[0] as keyof RenderContext['chart']]
  if (scope === 'Capabilities' || scope === 'Files' || scope === 'Template') throw new SimError('line ' + line + ': .' + scope + ' is unavailable in the KubeVerse renderer')
  throw new SimError('line ' + line + ': unknown field ' + token)
}

const str = (v: unknown, line: number): string => {
  if (v === undefined || v === null) return ''
  if (typeof v === 'object') throw new SimError('line ' + line + ': cannot print a map or list (toYaml is unavailable)')
  return String(v)
}

function call(name: string, args: unknown[], line: number): unknown {
  const need = (n: number) => { if (args.length !== n) throw new SimError('line ' + line + ': wrong number of args for ' + name + ': want ' + n + ' got ' + args.length) }
  switch (name) {
    case 'quote': need(1); return '"' + str(args[0], line).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
    case 'squote': need(1); return "'" + str(args[0], line) + "'"
    case 'upper': need(1); return str(args[0], line).toUpperCase()
    case 'lower': need(1); return str(args[0], line).toLowerCase()
    case 'toString': need(1); return str(args[0], line)
    case 'int': need(1); { const n = parseInt(str(args[0], line), 10); return Number.isFinite(n) ? n : 0 }
    case 'default': need(2); return empty(args[1]) ? args[0] : args[1]
    case 'required': need(2); if (empty(args[1])) throw new SimError('line ' + line + ': execution error: ' + str(args[0], line)); return args[1]
    case 'trunc': need(2); return str(args[1], line).slice(0, Number(args[0]))
    case 'eq': need(2); return args[0] === args[1]
    case 'not': need(1); return empty(args[0])
    default:
      if (unavailable.has(name)) throw new SimError('line ' + line + ': function "' + name + '" is unavailable in the KubeVerse renderer (no cluster lookups, randomness, time or file access)')
      throw new SimError('line ' + line + ': function "' + name + '" not defined')
  }
}

function evalPipe(pipe: Pipe, ctx: RenderContext): unknown {
  let value: unknown, first = true
  for (const cmd of pipe.commands) {
    const [head, ...rest] = cmd
    if (head.startsWith('.') || /^(".*"|-?\d+|true|false|nil)$/.test(head)) {
      if (rest.length || !first) throw new SimError('line ' + pipe.line + ': unexpected argument after ' + head)
      value = term(head, ctx, pipe.line)
    } else {
      const args = rest.map(t => term(t, ctx, pipe.line))
      if (!first) args.push(value)
      value = call(head, args, pipe.line)
    }
    first = false
  }
  return value
}

function run(nodes: TNode[], ctx: RenderContext): string {
  return nodes.map(n => n.t === 'text' ? n.v : n.t === 'out' ? str(evalPipe(n.pipe, ctx), n.pipe.line) : run(empty(evalPipe(n.cond, ctx)) ? n.else : n.then, ctx)).join('')
}

export function parseSet(expr: string): Values {
  const out: Values = {}
  for (const pair of expr.split(',')) {
    const eq = pair.indexOf('=')
    if (eq <= 0) fail('Error: failed parsing --set data: key "' + pair + '" has no value')
    const path = pair.slice(0, eq).split('.')
    if (path.some(p => !/^[A-Za-z_][\w-]*$/.test(p))) fail('Error: unsupported --set key ' + pair.slice(0, eq) + ' (list indexes are unavailable)')
    const raw = pair.slice(eq + 1)
    const value: unknown = /^-?\d+$/.test(raw) ? Number(raw) : raw === 'true' || raw === 'false' ? raw === 'true' : raw === 'null' ? null : raw
    let cur = out
    path.forEach((p, i) => { if (i === path.length - 1) cur[p] = value; else cur = (cur[p] ??= {}) as Values })
  }
  return out
}

function yamlMap(text: string, source: string): Values {
  let v: unknown
  try { v = parseYaml(text, { schema: 'core', uniqueKeys: true, maxAliasCount: 0 }) } catch (e) { fail('Error: ' + source + ': ' + (e instanceof Error ? e.message.split('\n')[0] : 'invalid YAML')) }
  if (v === null || v === undefined) return {}
  if (typeof v !== 'object' || Array.isArray(v)) fail('Error: ' + source + ' must contain a YAML map')
  return v as Values
}

export interface RenderInput { release: string; chart: string; namespace: string; valueFiles: string[]; sets: string[]; revision: number; isUpgrade: boolean }
export interface RenderResult { manifest: string; resources: ResourceSpec[]; record: RenderRecord; userValues: Values; chartLabel: string }

export class RenderError extends SimError {
  constructor(message: string, readonly record: RenderRecord) { super(message) }
}

/** Pure render over an explicit file map. Used by helm commands (working tree) and Argo CD (pushed Git tree). */
export function renderFiles(files: Record<string, string>, root: string, input: RenderInput, mode: RenderRecord['mode'], tick: number): RenderResult {
  if (!nameRule.test(input.release) || input.release.length > 30) fail('Error: release name "' + input.release + '" is invalid')
  if (!Object.keys(files).some(f => f.startsWith(root + '/'))) fail('Error: path "' + input.chart + '" not found (only local virtual charts are available; remote repositories are disabled)')
  const read = (path: string) => files[path] ?? fail('Error: ' + path.split('/').pop() + ' not found')
  const meta = yamlMap(read(root + '/Chart.yaml'), 'Chart.yaml')
  if (meta.apiVersion !== 'v2' || typeof meta.name !== 'string' || typeof meta.version !== 'string') fail('Error: Chart.yaml requires apiVersion v2, name and version')
  if (meta.dependencies) fail('Error: chart dependencies are not modeled in this profile')
  const layers = [{ source: 'values.yaml (chart default)', values: root + '/values.yaml' in files ? yamlMap(files[root + '/values.yaml'], 'values.yaml') : {} }]
  for (const f of input.valueFiles) layers.push({ source: '-f ' + f.split('/').pop(), values: yamlMap(read(f), f) })
  for (const s of input.sets) layers.push({ source: '--set ' + s, values: parseSet(s) })
  const ctx: RenderContext = {
    layers,
    release: { Name: input.release, Namespace: input.namespace, Revision: input.revision, IsInstall: !input.isUpgrade, IsUpgrade: input.isUpgrade },
    chart: { Name: meta.name, Version: meta.version, AppVersion: String(meta.appVersion ?? '') },
    provenance: new Map(),
  }
  const templates = Object.keys(files).filter(f => f.startsWith(root + '/templates/') && f.endsWith('.yaml')).sort()
  if (!templates.length) fail('Error: chart ' + meta.name + ' has no templates')
  const record: RenderRecord = { release: input.release, chart: meta.name + '-' + meta.version, sources: layers.map(l => l.source), provenance: [], documents: [], error: '', tick, mode }
  const docs: string[] = []
  for (const file of templates) {
    const rel = meta.name + '/templates/' + file.slice(root.length + 11)
    try {
      const out = run(compile(files[file]), ctx).trim()
      if (out) docs.push('---\n# Source: ' + rel + '\n' + out + '\n')
    } catch (e) {
      record.error = 'template: ' + rel + ':' + (e instanceof Error ? e.message : 'render failed')
      record.provenance = [...ctx.provenance.values()]
      throw new RenderError('Error: ' + record.error, record)
    }
  }
  const manifest = docs.join('')
  record.provenance = [...ctx.provenance.values()]
  let resources: ResourceSpec[]
  try { resources = parseManifests(manifest, 'rendered manifest') } catch (e) {
    record.error = e instanceof Error ? e.message : 'invalid output'
    throw new RenderError('Error: ' + record.error, record)
  }
  const sources = manifest.match(/# Source: .+/g) ?? []
  record.documents = resources.map((r, i) => ({ source: sources[i]?.slice(10) ?? '', kind: r.kind, name: r.name }))
  return { manifest, resources, record, userValues: merged(layers.slice(1)), chartLabel: record.chart }
}

export function renderChart(w: World, input: RenderInput, mode: RenderRecord['mode']): RenderResult {
  const root = resolvePath(w, input.chart)
  if (!isDir(w, root)) fail('Error: path "' + input.chart + '" not found (only local virtual charts are available; remote repositories are disabled)')
  const valueFiles = input.valueFiles.map(f => { const abs = resolvePath(w, f); readFile(w, f); return abs })
  try {
    const out = renderFiles(w.files, root, { ...input, valueFiles }, mode, w.tick)
    w.render = out.record
    w.evidence.renders++
    event(w, 'helm', 'Rendered', 'helm/render', 'Rendered ' + out.record.documents.length + ' manifests from ' + out.record.chart + ' using ' + out.record.sources.length + ' value source' + (out.record.sources.length === 1 ? '' : 's'))
    return out
  } catch (e) {
    if (e instanceof RenderError) {
      w.render = e.record
      event(w, 'helm', 'RenderFailed', 'helm/render', 'Render stopped: ' + e.record.error)
    }
    throw e
  }
}

const findRelease = (w: World, ns: string, name: string) => w.releases.find(r => r.namespace === ns && r.name === name && r.revisions.at(-1)?.status !== 'uninstalled')

function applyRelease(w: World, release: Release, resources: ResourceSpec[], previous: ResourceSpec[]) {
  const owner = 'helm:' + release.name
  for (const r of resources) {
    if (r.kind === 'Namespace') continue
    const ns = r.namespace ?? release.namespace
    const live = r.kind === 'Deployment' ? findDeployment(w, ns, r.name) : findService(w, ns, r.name)
    if (live && live.managedBy !== owner) fail('Error: ' + r.kind + ' "' + r.name + '" exists and is not managed by release ' + release.name + ' (ownership conflict)')
  }
  for (const r of resources) applySpec(w, r, release.namespace, owner)
  for (const old of previous) {
    if (old.kind === 'Namespace' || resources.some(r => r.kind === old.kind && r.name === old.name)) continue
    const ns = old.namespace ?? release.namespace
    if ((old.kind === 'Deployment' ? findDeployment(w, ns, old.name) : findService(w, ns, old.name))?.managedBy === owner) deleteResource(w, old.kind, ns, old.name)
  }
}

function releaseTable(r: Release) {
  const top = r.revisions.at(-1)!
  return ['NAME: ' + r.name, 'LAST DEPLOYED: tick ' + top.tick, 'NAMESPACE: ' + r.namespace, 'STATUS: ' + top.status, 'REVISION: ' + top.revision, 'NOTES: Helm does not wait for Pods to become ready unless --wait is used (not modeled).'].join('\n')
}

export function helm(w: World, pos: string[], flags: Map<string, string>, multi: Map<string, string[]>, defaultNs: string): string {
  const [verb, ...args] = pos
  const ns = flags.get('-n') ?? defaultNs
  const input = (release: string, chart: string, revision: number, isUpgrade: boolean): RenderInput => ({ release, chart, namespace: ns, valueFiles: multi.get('-f') ?? [], sets: multi.get('--set') ?? [], revision, isUpgrade })
  switch (verb) {
    case 'template': {
      if (args.length !== 2) fail('usage: helm template RELEASE CHART [-f FILE] [--set KEY=VALUE] [-n NS]')
      return renderChart(w, input(args[0], args[1], 1, false), 'template').manifest.trimEnd()
    }
    case 'lint': {
      if (args.length !== 1) fail('usage: helm lint CHART')
      try { renderChart(w, input('lint', args[0], 1, false), 'template') } catch (e) { fail('==> Linting ' + args[0] + '\n[ERROR] ' + (e instanceof Error ? e.message : '') + '\n\nError: 1 chart(s) linted, 1 chart(s) failed') }
      return '==> Linting ' + args[0] + '\n[INFO] Chart.yaml: icon is recommended\n\n1 chart(s) linted, 0 chart(s) failed'
    }
    case 'install': {
      if (args.length !== 2) fail('usage: helm install RELEASE CHART [-f FILE] [--set KEY=VALUE] [-n NS]')
      if (!w.namespaces.includes(ns)) fail('Error: create: failed to create: namespaces "' + ns + '" not found')
      if (findRelease(w, ns, args[0])) fail('Error: INSTALLATION FAILED: cannot re-use a name that is still in use')
      const out = renderChart(w, input(args[0], args[1], 1, false), 'install')
      const release: Release = { name: args[0], namespace: ns, revisions: [] }
      applyRelease(w, release, out.resources, [])
      w.releases = w.releases.filter(r => !(r.name === args[0] && r.namespace === ns))
      release.revisions.push({ revision: 1, status: 'deployed', chart: out.chartLabel, values: out.userValues, manifest: out.manifest, description: 'Install complete', tick: w.tick })
      w.releases.push(release)
      event(w, 'helm', 'ReleaseInstalled', 'helm/release/' + release.name, 'Release ' + release.name + ' revision 1 deployed (' + out.chartLabel + ')')
      return releaseTable(release)
    }
    case 'upgrade': {
      if (args.length !== 2) fail('usage: helm upgrade RELEASE CHART [--install] [-f FILE] [--set KEY=VALUE]')
      const release = findRelease(w, ns, args[0])
      if (!release) {
        if (!flags.has('--install')) fail('Error: UPGRADE FAILED: "' + args[0] + '" has no deployed releases')
        return helm(w, ['install', ...args], flags, multi, defaultNs)
      }
      const top = release.revisions.at(-1)!
      const out = renderChart(w, input(args[0], args[1], top.revision + 1, true), 'upgrade')
      applyRelease(w, release, out.resources, parseManifests(top.manifest, 'previous release'))
      top.status = 'superseded'
      release.revisions.push({ revision: top.revision + 1, status: 'deployed', chart: out.chartLabel, values: out.userValues, manifest: out.manifest, description: 'Upgrade complete', tick: w.tick })
      if (release.revisions.length > 10) release.revisions.shift()
      event(w, 'helm', 'ReleaseUpgraded', 'helm/release/' + release.name, 'Release ' + release.name + ' upgraded to revision ' + (top.revision + 1) + '. Kubernetes now rolls out any template changes.')
      return 'Release "' + release.name + '" has been upgraded. Happy Helming!\n' + releaseTable(release)
    }
    case 'rollback': {
      if (args.length < 1 || args.length > 2) fail('usage: helm rollback RELEASE [REVISION]')
      const release = findRelease(w, ns, args[0]) ?? fail('Error: release: not found')
      const top = release.revisions.at(-1)!
      const wanted = args[1] ? Number(args[1]) : top.revision - 1
      const target = release.revisions.find(r => r.revision === wanted && wanted !== top.revision) ?? fail('Error: release has no ' + wanted + ' version')
      applyRelease(w, release, parseManifests(target.manifest, 'release revision ' + wanted), parseManifests(top.manifest, 'current release'))
      top.status = 'superseded'
      release.revisions.push({ ...target, revision: top.revision + 1, status: 'deployed', description: 'Rollback to ' + wanted, tick: w.tick })
      event(w, 'helm', 'ReleaseRolledBack', 'helm/release/' + release.name, 'Rollback created revision ' + (top.revision + 1) + ' from revision ' + wanted + '. History is preserved.')
      return 'Rollback was a success! Happy Helming!'
    }
    case 'uninstall': {
      if (args.length !== 1) fail('usage: helm uninstall RELEASE')
      const release = findRelease(w, ns, args[0]) ?? fail('Error: uninstall: Release not loaded: ' + args[0] + ': release: not found')
      applyRelease(w, release, [], parseManifests(release.revisions.at(-1)!.manifest, 'release'))
      w.releases = w.releases.filter(r => r !== release)
      event(w, 'helm', 'ReleaseUninstalled', 'helm/release/' + release.name, 'Release ' + release.name + ' uninstalled and its resources deleted')
      return 'release "' + release.name + '" uninstalled'
    }
    case 'list': case 'ls': {
      const list = w.releases.filter(r => flags.has('-A') || r.namespace === ns)
      return [['NAME', 'NAMESPACE', 'REVISION', 'STATUS', 'CHART'], ...list.map(r => { const t = r.revisions.at(-1)!; return [r.name, r.namespace, String(t.revision), t.status, t.chart] })].map(r => r.join('\t')).join('\n')
    }
    case 'history': {
      const release = findRelease(w, ns, args[0] ?? '') ?? fail('Error: release: not found')
      return [['REVISION', 'STATUS', 'CHART', 'DESCRIPTION'], ...release.revisions.map(r => [String(r.revision), r.status, r.chart, r.description])].map(r => r.join('\t')).join('\n')
    }
    case 'status': {
      const release = findRelease(w, ns, args[0] ?? '') ?? fail('Error: release: not found')
      return releaseTable(release)
    }
    case 'get': {
      const [what, name] = args
      const release = findRelease(w, ns, name ?? '') ?? fail('Error: release: not found')
      const top = release.revisions.at(-1)!
      if (what === 'values') return 'USER-SUPPLIED VALUES:\n' + (Object.keys(top.values).length ? stringify(top.values).trimEnd() : 'null')
      if (what === 'manifest') return top.manifest.trimEnd()
      return fail('usage: helm get values|manifest RELEASE')
    }
    default:
      return fail('helm: unsupported command ' + (verb ?? '') + '. Supported: template, lint, install, upgrade, rollback, uninstall, list, history, status, get values|manifest')
  }
}
