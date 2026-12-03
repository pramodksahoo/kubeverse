/** Feedback for real game events: sound (off by default), toasts, floating XP and confetti. Nothing here runs on its own. */
import { create } from 'zustand'
import { usePrefs } from '../ui/prefs'

export const useSound = create<{ on: boolean }>(() => ({ on: false }))
let ctx: AudioContext | null = null

function tone(f: number, d = 0.12, type: OscillatorType = 'sine', v = 0.07, at = 0) {
  if (!useSound.getState().on) return
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
    o.type = type
    o.frequency.setValueAtTime(f, t)
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g); g.connect(ctx.destination)
    o.start(t); o.stop(t + d + 0.02)
  } catch { /* audio unavailable */ }
}

export type Sfx = 'click' | 'hop' | 'ok' | 'bad' | 'alarm' | 'win' | 'pop'
export function sfx(k: Sfx, i = 0) {
  if (k === 'click') tone(520, 0.06, 'triangle')
  else if (k === 'hop') tone(330 + i * 70, 0.09, 'triangle')
  else if (k === 'ok') { tone(660, 0.1); tone(880, 0.14, 'sine', 0.07, 0.09) }
  else if (k === 'bad') { tone(180, 0.25, 'sawtooth', 0.05); tone(130, 0.3, 'sawtooth', 0.05, 0.12) }
  else if (k === 'alarm') [0, 0.22, 0.44].forEach(t => { tone(880, 0.12, 'square', 0.04, t); tone(660, 0.12, 'square', 0.04, t + 0.11) })
  else if (k === 'win') [523, 659, 784, 1046].forEach((f, j) => tone(f, 0.2, 'triangle', 0.07, j * 0.1))
  else tone(440, 0.1, 'sine', 0.06)
}
export function setSound(on: boolean) { useSound.setState({ on }); if (on) sfx('ok') }

export const reducedMotion = () => usePrefs.getState().reduced || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)

function attach(el: HTMLElement, ms: number) { document.body.appendChild(el); setTimeout(() => el.remove(), ms) }

export function toast(msg: string) {
  const t = document.createElement('div')
  t.className = 'toast'
  t.setAttribute('role', 'status')
  t.textContent = msg
  attach(t, 3500)
}

/** Floating "+N XP" near the element that earned it. */
export function floatText(text: string, at?: Element | null) {
  if (reducedMotion()) return
  let x = innerWidth / 2, y = 140
  if (at) { const b = at.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top + b.height / 2 }
  const e = document.createElement('div')
  e.className = 'fx'
  e.setAttribute('aria-hidden', 'true')
  e.textContent = text
  e.style.left = x - 30 + 'px'
  e.style.top = y + 'px'
  attach(e, 1400)
}

export function confetti(n = 70) {
  if (reducedMotion()) return
  const cols = ['var(--gold)', 'var(--k8s)', 'var(--argo)', 'var(--helm)', 'var(--junc)', 'var(--ok)']
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span')
    s.className = 'cf'
    s.setAttribute('aria-hidden', 'true')
    s.style.left = Math.random() * 100 + 'vw'
    s.style.background = cols[i % cols.length]
    s.style.setProperty('--x', Math.random() * 240 - 120 + 'px')
    s.style.setProperty('--r', Math.random() * 900 - 300 + 'deg')
    s.style.setProperty('--t', 1.8 + Math.random() * 1.6 + 's')
    s.style.animationDelay = Math.random() * 0.4 + 's'
    attach(s, 4200)
  }
}
