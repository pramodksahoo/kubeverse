// Dev-only: writes public/brand/* from src/brand/svg.ts and the colours in src/styles/tokens.css.
// Run with: node scripts/brand/export.mjs   (needs the Playwright chromium browser)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { logoBody } from '../../src/brand/svg.ts'

const OUT = 'public/brand'
mkdirSync(OUT, { recursive: true })
const css = readFileSync('src/styles/tokens.css', 'utf8')
const KEYS = ['ink', 'panel', 'bg', 'edge', 'muted', 'k8s', 'argo', 'helm', 'junc', 'gold']
const pick = block => Object.fromEntries(KEYS.map(k => [k, block.match(new RegExp(`--${k}:(#[0-9A-Fa-f]{6})`))[1]]))
const dark = pick(css.slice(css.indexOf(':root,[data-theme="dark"]{'), css.indexOf('@media (prefers-color-scheme:light)')))
const light = pick(css.slice(css.indexOf('\n[data-theme="light"]{')))
const vars = p => KEYS.map(k => `--${k}:${p[k]}`).join(';')
/** Standalone files follow the viewer's colour scheme, defaulting to light. */
const schemeStyle = `<style>svg{${vars(light)}}@media (prefers-color-scheme:dark){svg{${vars(dark)}}}.kv-packet{display:none}</style>`
const file = (variant, opts = {}, style = schemeStyle) => {
  const { viewBox, width, height, body } = logoBody(variant, { id: 'kv', ...opts })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}" role="img" aria-label="KubeVerse">${style}<title>KubeVerse</title>${body}</svg>\n`
}
const files = {
  'logo-mark.svg': file('mark'),
  'logo-lockup-horizontal.svg': file('lockup'),
  'logo-lockup-stacked.svg': file('stacked'),
  'logo-mono.svg': file('mono', {}, ''),
  'favicon.svg': file('mark', { small: true }),
}
for (const [name, svg] of Object.entries(files)) writeFileSync(`${OUT}/${name}`, svg)

// Raster icons sit on a solid night tile so they read on any launcher or tab strip.
const tile = (px, { pad = 0.16, small = false, radius = 0.22 } = {}) => {
  const { body, viewBox } = logoBody('mark', { id: 'kv', small })
  const inner = px * (1 - pad * 2)
  return `<div style="width:${px}px;height:${px}px;background:${dark.bg};border-radius:${radius * px}px;display:grid;place-items:center">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${inner}" height="${inner}" style="${vars(dark)}"><style>.kv-packet{display:none}</style>${body}</svg></div>`
}
const fontFace = (family, path) => `@font-face{font-family:"${family}";src:url("data:font/woff2;base64,${readFileSync('node_modules/' + path).toString('base64')}") format("woff2");font-weight:100 900}`
const og = () => {
  const { viewBox, body } = logoBody('stacked', { id: 'kv' })
  return `<style>${fontFace('Figtree', '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2')}</style>
  <div style="width:1200px;height:630px;box-sizing:border-box;padding:70px 90px;display:flex;flex-direction:column;justify-content:center;gap:34px;
    background:radial-gradient(900px 500px at 85% -10%,${dark.helm}22,transparent 60%),radial-gradient(800px 500px at -5% 20%,${dark.k8s}18,transparent 60%),${dark.bg};${vars(dark)}">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" height="300" style="align-self:flex-start"><style>.kv-packet{display:none}</style>${body}</svg>
    <p style="margin:0;font:600 40px/1.25 Figtree;color:${dark.ink};max-width:960px">Learn Kubernetes, GitOps and Helm by running a living simulated cluster.</p>
    <p style="margin:0;font:500 26px Figtree;color:${dark.muted}">Night Shift · no account, no backend, runs in your browser</p></div>`
}

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
async function shot(html, w, h, path, transparent = false) {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`)
  await page.evaluate(() => document.fonts.ready)
  return page.screenshot({ path, omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } })
}
await shot(tile(180, { radius: 0 }), 180, 180, `${OUT}/apple-touch-icon.png`)
await shot(tile(192), 192, 192, `${OUT}/icon-192.png`, true)
await shot(tile(512), 512, 512, `${OUT}/icon-512.png`, true)
// Maskable: full-bleed background, mark inside the 80% safe zone.
await shot(tile(512, { pad: 0.24, radius: 0 }), 512, 512, `${OUT}/icon-maskable-512.png`)
await shot(og(), 1200, 630, `${OUT}/og-image.png`)
const icoPngs = []
for (const px of [16, 32, 48]) icoPngs.push(await shot(tile(px, { pad: 0.08, small: px < 32, radius: 0.18 }), px, px, undefined, true))
// Review snapshots of the inline logo at every size in both themes (committed, see docs/BRAND.md).
const SNAP = 'tests/brand/snapshots'
mkdirSync(SNAP, { recursive: true })
for (const [theme, palette] of [['dark', dark], ['light', light]]) {
  for (const px of [16, 24, 32, 64, 256]) {
    const { body, viewBox } = logoBody('mark', { id: 'kv', small: px < 20 })
    const box = px + 16
    await shot(`<div style="width:${box}px;height:${box}px;background:${palette.bg};display:grid;place-items:center"><svg viewBox="${viewBox}" width="${px}" height="${px}" style="${vars(palette)}"><style>.kv-packet{display:none}</style>${body}</svg></div>`, box, box, `${SNAP}/mark-${px}-${theme}.png`)
  }
  for (const variant of ['lockup', 'stacked']) {
    const { body, viewBox, width, height } = logoBody(variant, { id: 'kv' })
    const h = variant === 'lockup' ? 40 : 120, w = Math.ceil(h * width / height) + 24
    await shot(`<div style="width:${w}px;height:${h + 24}px;background:${palette.bg};display:grid;place-items:center"><svg viewBox="${viewBox}" height="${h}" style="${vars(palette)}"><style>.kv-packet{display:none}</style>${body}</svg></div>`, w, h + 24, `${SNAP}/${variant}-${theme}.png`)
  }
}
await browser.close()

// ICO container with embedded PNG images (supported by every browser that reads .ico).
const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(icoPngs.length, 4)
let offset = 6 + 16 * icoPngs.length
const entries = icoPngs.map((png, i) => {
  const px = [16, 32, 48][i], e = Buffer.alloc(16)
  e.writeUInt8(px, 0); e.writeUInt8(px, 1); e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12)
  offset += png.length
  return e
})
writeFileSync(`${OUT}/favicon.ico`, Buffer.concat([header, ...entries, ...icoPngs]))

writeFileSync('public/manifest.webmanifest', JSON.stringify({
  name: 'KubeVerse · Night Shift', short_name: 'KubeVerse', start_url: './', scope: './', display: 'standalone',
  background_color: dark.bg, theme_color: dark.bg,
  icons: [
    { src: 'brand/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: 'brand/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
  ],
}, null, 2) + '\n')
console.log('wrote', Object.keys(files).length + 6, 'brand files and the manifest')
