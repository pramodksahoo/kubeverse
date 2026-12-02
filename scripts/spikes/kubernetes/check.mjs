import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const expected = JSON.parse(readFileSync(new URL('./create-deployment.json', import.meta.url), 'utf8'))
const run = args => JSON.parse(execFileSync('kubectl', args, { encoding: 'utf8' }))
const { clientVersion } = run(['version', '--client', '-o', 'json'])
assert.equal(clientVersion.gitVersion, 'v1.34.5', 'Golden fixture requires the recorded kubectl version')
const actual = run(['create', 'deployment', 'web', '--image=nginx:1.27', '--replicas=3', '--dry-run=client', '-o', 'json'])
assert.deepEqual(actual, expected)
console.log('kubectl client-only Deployment fixture matched.')
