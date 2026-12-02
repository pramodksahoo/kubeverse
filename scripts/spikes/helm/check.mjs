// Offline development probe. No template expression is evaluated as code.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const directory = fileURLToPath(new URL('.', import.meta.url))
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const source = read('chart/templates/deployment.yaml')

// This grammar accepts only the three field paths in the bundled chart.
function compile(template) {
  if (template.length > 16384) throw Error('Template exceeds probe limit')
  const tokens = []
  let cursor = 0
  while (cursor < template.length) {
    const start = template.indexOf('{{', cursor)
    const literal = template.slice(cursor, start < 0 ? template.length : start)
    if (literal.includes('}}')) throw Error('Unexpected closing delimiter')
    tokens.push({ literal })
    if (start < 0) break
    const end = template.indexOf('}}', start + 2)
    if (end < 0) throw Error('Unclosed expression')
    const expression = template.slice(start + 2, end).trim()
    const match = /^\.(Release\.Name|Values\.replicas|Values\.image)(?:\s*\|\s*(quote))?$/.exec(expression)
    if (!match) throw Error('Unsupported template expression')
    tokens.push({ field: match[1], quoted: Boolean(match[2]) })
    cursor = end + 2
  }
  return tokens
}

function render(tokens, release, values) {
  const fields = new Map([
    ['Release.Name', release],
    ['Values.replicas', values.replicas],
    ['Values.image', values.image],
  ])
  return tokens.map(token => {
    if ('literal' in token) return token.literal
    const value = fields.get(token.field)
    return token.quoted ? JSON.stringify(String(value)) : String(value)
  }).join('')
}

const values = { ...parse(read('chart/values.yaml')), ...parse(read('override.yaml')), replicas: 3 }
const expected = read('expected.yaml')
assert.deepEqual(parse(render(compile(source), 'station', values)), parse(expected))
for (const expression of ['{{ lookup "v1" "Pod" "" "" }}', '{{ .Values.image', '{{ now }}', '}}', '{{ .Values.image | upper }}']) {
  assert.throws(() => compile(expression))
}
if (process.argv.includes('--native')) {
  const version = execFileSync('helm', ['version', '--template', '{{ .Version }}'], { encoding: 'utf8' })
  assert.equal(version, 'v3.17.1', 'Golden fixture was generated with Helm v3.17.1')
  const actual = execFileSync('helm', ['template', 'station', 'chart', '-f', 'override.yaml', '--set', 'replicas=3'], { cwd: directory, encoding: 'utf8' })
  assert.equal(actual, expected)
}
console.log('Helm render fixture matched. Five unsupported or malformed expressions rejected.')
