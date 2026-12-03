import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const TOKENS = join('src', 'styles', 'tokens.css')
// Per-element properties that components set inline (progress widths, line colours, pod shading).
const LOCAL = new Set(['--ca', '--d', '--fill', '--kc', '--lc', '--p1', '--p2', '--p3', '--r', '--run', '--t', '--top-h', '--w', '--x'])
const COLOUR = /(?<![\w&/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|\b(?:rgba?|hsla?)\(/g

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx|css)$/.test(name) ? [path] : []
  })
}

describe('design tokens', () => {
  it('keeps literal colours inside tokens.css only', () => {
    const offenders = files('src').filter(f => f !== TOKENS).flatMap(f =>
      readFileSync(f, 'utf8').split('\n').flatMap((line, i) => [...line.matchAll(COLOUR)].map(m => `${f}:${i + 1} ${m[0]}`)))
    expect(offenders).toEqual([])
  })

  it('defines every custom property that the stylesheets and renders reference', () => {
    const tokens = readFileSync(TOKENS, 'utf8')
    const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))
    const local = new Set(files('src').flatMap(f => [...readFileSync(f, 'utf8').matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1])))
    const missing = files('src').flatMap(f => [...readFileSync(f, 'utf8').matchAll(/var\((--[\w-]+)/g)].map(m => m[1]))
      .filter(name => !defined.has(name) && !local.has(name) && !LOCAL.has(name))
    expect([...new Set(missing)]).toEqual([])
  })

  it('gives both themes the same core palette keys', () => {
    const tokens = readFileSync(TOKENS, 'utf8')
    const block = (re: RegExp) => new Set([...(tokens.match(re)?.[1] ?? '').matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))
    const system = block(/prefers-color-scheme:light\)\{:root:not\(\[data-theme="dark"\]\)\{([^}]*)\}/)
    const forced = block(/\n\[data-theme="light"\]\{([^}]*)\}/)
    expect(system.size).toBeGreaterThan(40)
    expect([...forced].sort()).toEqual([...system].sort())
  })
})
