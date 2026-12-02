export class SimError extends Error {}

export function fail(message: string): never {
  throw new SimError(message)
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']'
  const record = value as Record<string, unknown>
  return '{' + Object.keys(record).sort().filter(k => record[k] !== undefined)
    .map(k => JSON.stringify(k) + ':' + stableStringify(record[k])).join(',') + '}'
}

export function fnv(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

export const hex = (text: string, length = 8) => fnv(text).toString(16).padStart(8, '0').slice(0, length)

// Kubernetes generated names use a vowel-free alphabet to avoid accidental words.
const alphabet = 'bcdfghjklmnpqrstvwxz2456789'
export function kubeSuffix(seed: string, length: number): string {
  let n = fnv(seed), out = ''
  for (let i = 0; i < length; i++) {
    out += alphabet[n % alphabet.length]
    n = Math.floor(n / alphabet.length) || fnv(seed + i)
  }
  return out
}

export const nameRule = /^[a-z](?:[a-z0-9-]{0,38}[a-z0-9])?$/
