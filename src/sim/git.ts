import { event, repoRoot, type Commit, type World } from './model'
import { fail, hex, stableStringify } from './util'

export function worktree(w: World): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [path, text] of Object.entries(w.files)) if (path.startsWith(repoRoot + '/')) out[path.slice(repoRoot.length + 1)] = text
  return out
}

export const commitById = (w: World, id: string | null) => (id ? w.git.commits.find(c => c.id === id) : undefined)
export const headTree = (w: World) => commitById(w, w.git.head)?.tree ?? {}
export const remoteTree = (w: World) => commitById(w, w.git.remote)?.tree

export function seedRepository(w: World, files: Record<string, string>, message: string) {
  for (const [path, text] of Object.entries(files)) w.files[repoRoot + '/' + path] = text
  const commit = makeCommit(w, message, worktree(w))
  w.git.remote = commit.id
}

function makeCommit(w: World, message: string, tree: Record<string, string>): Commit {
  const parent = w.git.head
  const id = hex(stableStringify({ parent, message, tree, n: w.git.commits.length }), 7)
  const commit = { id, parent, message, tick: w.tick, tree: { ...tree } }
  w.git.commits.push(commit)
  w.git.head = id
  w.git.index = { ...tree }
  return commit
}

function changes(from: Record<string, string>, to: Record<string, string>) {
  const paths = [...new Set([...Object.keys(from), ...Object.keys(to)])].sort()
  return paths.flatMap(p => (from[p] === to[p] ? [] : [{ path: p, kind: !(p in from) ? 'new file' : !(p in to) ? 'deleted' : 'modified' }]))
}

function ancestry(w: World, id: string | null) {
  const out: Commit[] = []
  for (let c = commitById(w, id); c; c = commitById(w, c.parent)) out.push(c)
  return out
}

function repoPath(w: World, arg: string) {
  const cwd = w.cwd.startsWith(repoRoot) ? w.cwd.slice(repoRoot.length).replace(/^\//, '') : null
  if (cwd === null) fail('fatal: not a git repository (cd /workspace/repo first)')
  if (arg === '.' || arg === '-A' || arg === '--all') return cwd
  const joined = (cwd ? cwd + '/' : '') + arg.replace(/^\.\//, '')
  if (joined.split('/').includes('..')) fail('fatal: ' + arg + ' is outside repository')
  return joined.replace(/\/$/, '')
}

export function lineDiff(a: string, b: string, path: string) {
  const x = a.split('\n'), y = b.split('\n')
  if (x.length > 400 || y.length > 400) return ['diff omitted for ' + path + ': file too large for the virtual diff']
  const lcs = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0))
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  const out = ['--- a/' + path, '+++ b/' + path]
  let i = 0, j = 0
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { i++; j++ }
    else if (j < y.length && (i >= x.length || lcs[i][j + 1] >= lcs[i + 1][j])) out.push('+' + y[j++])
    else out.push('-' + x[i++])
  }
  return out
}

function needRepo(w: World) {
  if (!w.git.commits.length) fail('fatal: not a git repository (this mission has no virtual repository)')
}

export function git(w: World, args: string[], flags: Map<string, string>): string {
  needRepo(w)
  const [verb, ...pos] = args
  const tree = worktree(w), head = headTree(w)
  switch (verb) {
    case 'status': {
      const staged = changes(head, w.git.index), unstaged = changes(w.git.index, tree).filter(c => c.kind !== 'new file'), untracked = changes(w.git.index, tree).filter(c => c.kind === 'new file')
      const ahead = ancestry(w, w.git.head).findIndex(c => c.id === w.git.remote)
      const lines = ['On branch main', ahead > 0 ? "Your branch is ahead of 'origin/main' by " + ahead + ' commit' + (ahead === 1 ? '' : 's') + '.' : "Your branch is up to date with 'origin/main'."]
      if (staged.length) lines.push('', 'Changes to be committed:', ...staged.map(c => '\t' + c.kind + ':   ' + c.path))
      if (unstaged.length) lines.push('', 'Changes not staged for commit:', ...unstaged.map(c => '\t' + c.kind + ':   ' + c.path))
      if (untracked.length) lines.push('', 'Untracked files:', ...untracked.map(c => '\t' + c.path))
      if (!staged.length && !unstaged.length && !untracked.length) lines.push('', 'nothing to commit, working tree clean')
      return lines.join('\n')
    }
    case 'add': {
      if (pos.length !== 1 && !flags.has('-A')) fail('usage: git add PATH | git add . | git add -A')
      const prefix = repoPath(w, flags.has('-A') ? '-A' : pos[0])
      const match = (p: string) => !prefix || p === prefix || p.startsWith(prefix + '/')
      const paths = [...new Set([...Object.keys(tree), ...Object.keys(w.git.index)])].filter(match)
      if (!paths.length) fail("fatal: pathspec '" + pos[0] + "' did not match any files")
      for (const p of paths) { if (p in tree) w.git.index[p] = tree[p]; else delete w.git.index[p] }
      return ''
    }
    case 'rm': {
      if (pos.length !== 1) fail('usage: git rm PATH')
      const path = repoPath(w, pos[0])
      if (!(path in w.git.index)) fail("fatal: pathspec '" + pos[0] + "' did not match any files")
      delete w.git.index[path]
      delete w.files[repoRoot + '/' + path]
      return "rm '" + path + "'"
    }
    case 'commit': {
      const message = flags.get('-m') ?? fail('error: switch `m` requires a message (git commit -m "MESSAGE")')
      if (pos.length) fail('Unsupported commit arguments')
      if (!changes(head, w.git.index).length) fail('On branch main\nnothing to commit (use "git add" to stage changes)')
      const count = changes(head, w.git.index).length
      const c = makeCommit(w, message.slice(0, 120), w.git.index)
      w.git.index = { ...c.tree }
      event(w, 'gitops', 'GitCommit', 'git/local', 'Committed ' + c.id + ' "' + c.message + '" on local main (not yet visible to Argo CD)')
      return '[main ' + c.id + '] ' + c.message + '\n ' + count + ' file' + (count === 1 ? '' : 's') + ' changed'
    }
    case 'push': {
      if (pos.length && (pos[0] !== 'origin' || (pos[1] && pos[1] !== 'main') || pos.length > 2)) fail('This virtual remote supports: git push [origin main]')
      if (w.faults.some(f => f.kind === 'repo-unavailable')) fail("fatal: unable to access 'virtual://git.kubeverse.local/platform.git/': repository unavailable (fault injected)")
      if (w.git.remote === w.git.head) return 'Everything up-to-date'
      const before = w.git.remote
      w.git.remote = w.git.head
      event(w, 'gitops', 'GitPush', 'git/remote', 'Pushed ' + before + '..' + w.git.head + ' to origin/main')
      return 'To virtual://git.kubeverse.local/platform.git\n   ' + before + '..' + w.git.head + '  main -> main'
    }
    case 'log': {
      const list = ancestry(w, w.git.head).slice(0, 20)
      if (flags.has('--oneline')) return list.map(c => c.id + (c.id === w.git.head ? ' (HEAD -> main' + (c.id === w.git.remote ? ', origin/main)' : ')') : c.id === w.git.remote ? ' (origin/main)' : '') + ' ' + c.message).join('\n')
      return list.map(c => 'commit ' + c.id + (c.id === w.git.remote ? ' (origin/main)' : '') + '\nTick:   ' + c.tick + '\n\n    ' + c.message).join('\n\n')
    }
    case 'diff': {
      const staged = flags.has('--staged') || flags.has('--cached')
      const from = staged ? head : w.git.index, to = staged ? w.git.index : tree
      const list = changes(from, to).filter(c => staged || c.kind !== 'new file')
      return list.flatMap(c => lineDiff(from[c.path] ?? '', to[c.path] ?? '', c.path)).join('\n')
    }
    case 'revert': {
      const ref = pos[0] ?? fail('usage: git revert COMMIT')
      if (changes(head, tree).length || changes(head, w.git.index).length) fail('error: your local changes would be overwritten by revert. Commit or discard them first.')
      const target = ref === 'HEAD' ? commitById(w, w.git.head) : w.git.commits.find(c => c.id.startsWith(ref) && ref.length >= 4)
      if (!target) fail('fatal: bad revision ' + ref)
      const parent = commitById(w, target.parent)
      if (!parent) fail('error: cannot revert the root commit in this profile')
      const next = { ...head }
      for (const c of changes(parent.tree, target.tree)) {
        if (head[c.path] !== target.tree[c.path]) fail('error: could not revert ' + target.id + ' (conflict in ' + c.path + '). Conflict resolution is not modeled.')
        if (c.path in parent.tree) next[c.path] = parent.tree[c.path]; else delete next[c.path]
      }
      for (const p of Object.keys(tree)) if (!(p in next)) delete w.files[repoRoot + '/' + p]
      for (const [p, text] of Object.entries(next)) w.files[repoRoot + '/' + p] = text
      const c = makeCommit(w, 'Revert "' + target.message + '"', next)
      event(w, 'gitops', 'GitCommit', 'git/local', 'Created revert commit ' + c.id + '. History is preserved; push to publish it.')
      return '[main ' + c.id + '] ' + c.message
    }
    case 'show': {
      const target = pos[0] && pos[0] !== 'HEAD' ? w.git.commits.find(c => c.id.startsWith(pos[0])) : commitById(w, w.git.head)
      if (!target) fail('fatal: bad revision ' + pos[0])
      const parent = commitById(w, target.parent)?.tree ?? {}
      return ['commit ' + target.id, '', '    ' + target.message, '', ...changes(parent, target.tree).flatMap(c => lineDiff(parent[c.path] ?? '', target.tree[c.path] ?? '', c.path))].join('\n')
    }
    default:
      return fail('git: unsupported subcommand ' + (verb ?? '') + '. Supported: status, add, rm, commit, push, log, diff, show, revert')
  }
}

export function gitSummary(w: World) {
  const tree = worktree(w), head = headTree(w)
  const ahead = ancestry(w, w.git.head).findIndex(c => c.id === w.git.remote)
  return {
    dirty: changes(w.git.index, tree).length,
    staged: changes(head, w.git.index).length,
    ahead: Math.max(0, ahead),
    local: ancestry(w, w.git.head).slice(0, 6),
    remote: w.git.remote,
  }
}
