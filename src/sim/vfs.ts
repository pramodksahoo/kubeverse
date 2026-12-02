import { workspace, type World } from './model'
import { fail } from './util'

export function resolvePath(w: World, path: string): string {
  if (path.length > 200) fail('Path too long')
  const raw = path.startsWith('/') ? path : w.cwd + '/' + path
  const parts: string[] = []
  for (const part of raw.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') { if (!parts.length) fail('Path escapes the virtual root'); parts.pop() } else parts.push(part)
  }
  const out = '/' + parts.join('/')
  if (out !== workspace && !out.startsWith(workspace + '/')) fail(path + ': outside the /workspace sandbox')
  return out
}

export const isDir = (w: World, path: string) => path === workspace || Object.keys(w.files).some(f => f.startsWith(path + '/'))

export function readFile(w: World, path: string): string {
  const abs = resolvePath(w, path)
  if (abs in w.files) return w.files[abs]
  fail((isDir(w, abs) ? path + ': is a directory' : path + ': No such file'))
}

export function list(w: World, path: string): string[] {
  const abs = resolvePath(w, path)
  if (abs in w.files) return [abs.split('/').pop()!]
  if (!isDir(w, abs)) fail('ls: ' + path + ': No such file or directory')
  const names = new Set<string>()
  for (const f of Object.keys(w.files)) if (f.startsWith(abs + '/')) {
    const rest = f.slice(abs.length + 1).split('/')
    names.add(rest.length > 1 ? rest[0] + '/' : rest[0])
  }
  return [...names].sort()
}

export function writeFile(w: World, path: string, text: string) {
  const abs = resolvePath(w, path)
  if (text.length > 16000) fail('File exceeds 16000 characters')
  if (!(abs in w.files) && Object.keys(w.files).length >= 60) fail('Workspace file limit reached')
  if (isDir(w, abs) && !(abs in w.files)) fail(path + ': is a directory')
  w.files[abs] = text
  return abs
}
