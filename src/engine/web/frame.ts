import type { RunError } from '../run.ts'
import { makeClock, turn } from '../js/clock.ts'
import { format } from '../js/inspect.ts'
import { makeFetch, type Handler } from '../js/net.ts'
import { makeTools, type Tools } from './tools.ts'

/** What the app hands to the page inside the sandbox. All code in it is compiled already. */
export type Setup = { live: boolean; server?: string; inputs: string[]; saved: Record<string, string>; source: Record<string, string>; /** React files. */ modules?: Record<string, string> }
export type FromFrame = { ready: { height: number; text: string; noApp: boolean; /** Addresses of pictures that did not load. */ lost: string[] } } | { log: string; bad?: boolean } | { error: RunError } | { height: number } | { saved: Record<string, string> } | { left: string } | { value?: string; bad?: string; id: number } | { width: number; id: number } | { gone: true }
export type ToFrame = { probe: string; id: number } | { ok: number }

(() => {
  const W = window as unknown as Record<string, any>, setup = W.__setup as Setup, react = W.__react as Record<string, any> | undefined
  delete W.__setup; delete W.__react
  // A private line to the app. It is made here, before any other code runs, and never given away.
  const line = new MessageChannel(), port = line.port1, post = port.postMessage.bind(port) as (m: FromFrame) => void
  parent.postMessage('hello', '*', [line.port2])
  document.querySelectorAll('script,meta').forEach((e) => e.remove())

  addEventListener('pagehide', () => post({ gone: true }))

  const clock = makeClock(), real = { now: performance.now.bind(performance), later: setTimeout.bind(window) as (f: () => void, ms: number) => number, frame: requestAnimationFrame.bind(window), stop: clearTimeout.bind(window) }; let loaded = false
  const logs: string[] = [], warnings: string[] = [], alerts: string[] = [], left: string[] = []
  let busy = 0, changes = 0, dead = false, steps = 0, until = 0, failed = false, dent = '', n = 0
  const waiting = new Map<number, () => void>()
  const clip = (s: string) => (s.length > 5000 ? `${s.slice(0, 5000)}...` : s)
  const print = (s: string, bad?: boolean) => { const t = clip(dent ? s.replace(/^/gm, dent) : s); if (logs.length > 1000) return; logs.push(t); post({ log: t, bad }) }

  const spot = (e: { stack?: string } | undefined, file = '', at = 0) => {
    const own = Object.keys(setup.source), all = [...String(e?.stack ?? '').matchAll(/(?:name=)?([\w./-]+\.(?:m?jsx?|html))(?:;base64,[\w+/=]+)?:(\d+)/g)].map((m) => ({ file: m[1], line: +m[2] }))
    const f = /(?:name=|^|\/)([\w.-]+\.(?:m?jsx?|html))(?:;base64|$)/.exec(file)?.[1]
    return all.find((x) => own.includes(x.file)) ?? (f && own.includes(f) ? { file: f, line: at } : undefined)
  }
  const fail = (e: unknown, message = '', file?: string, at?: number) => {
    const x = e as Error & { code?: string }, where = spot(e instanceof Error ? x : undefined, file, at)
    const err: RunError = e instanceof Error ? { code: x.code ?? x.name ?? 'Error', message: String(x.message) } : e === undefined || e === null ? { code: /^(?:Uncaught )?(\w+Error)/.exec(message)?.[1] ?? 'Error', message: message.replace(/^(Uncaught )?(\w+Error: )?/, '') } : { code: 'Thrown', message: format([e]) }
    if (failed) { print(`${err.code}: ${err.message}`, true); return }
    failed = true; post({ error: { ...err, message: clip(err.message), position: where?.line, file: where?.file } })
  }
  addEventListener('error', (e: Event) => {
    if (e instanceof ErrorEvent) { e.preventDefault(); fail(e.error, e.message, e.filename, e.lineno); return }
    const t = e.target as HTMLImageElement; const src = t?.getAttribute?.('src') ?? t?.getAttribute?.('href'); if (src && !src.startsWith('data:')) print(`${t.tagName === 'IMG' ? 'The picture' : 'The file'} ${src.length > 80 ? `${src.slice(0, 80)}...` : src} did not load. Check the name and your connection.`, true)
  }, true)
  addEventListener('unhandledrejection', (e) => { e.preventDefault(); fail(e.reason) })

  // Loops that never end are stopped. Every loop and function of the learner calls this.
  const reset = new MessageChannel(); reset.port1.onmessage = () => { until = 0 }
  W.__turn = () => {
    if (!dead && ++steps & 255) return
    const t = real.now()
    if (!until) { until = t + 1500; reset.port2.postMessage(0) }
    if (dead || t > until) { const first = !dead; dead = true; const e = Object.assign(new Error('Stopped because it never ended.'), { code: 'TIMEOUT' }); if (first) fail(e); throw e }
  }
  Object.defineProperty(W, '__turn', { writable: false, configurable: false, enumerable: false })

  // The console, dialogs, saved data and network, without leaving the sandbox.
  const noisy = /React DevTools|error boundary|above error occurred/, log = (...a: unknown[]) => { const s = format(a).replace(/\n\s+at .*/g, '').trimEnd(); if (!noisy.test(s)) print(s) }
  const warn = (...a: unknown[]) => { const s = format(a).replace(/\n\s+at [\s\S]*$/, '').replace(/\s*See https:\/\/react\.dev\/link\S* for more information\.?/, '').replace(/%[so]/g, '').trimEnd(); if (noisy.test(s)) return; warnings.push(s); print(s, true) }
  Object.assign(console, { log, info: log, debug: log, dir: log, table: log, warn, error: warn, group: (...a: unknown[]) => { if (a.length) log(...a); dent += '  ' }, groupCollapsed: (...a: unknown[]) => { if (a.length) log(...a); dent += '  ' }, groupEnd: () => { dent = dent.slice(2) }, clear: () => {}, assert: (ok: unknown, ...a: unknown[]) => { if (!ok) warn('Assertion failed:', ...a) } })
  const answers = [...setup.inputs]
  W.alert = (s: unknown = '') => { alerts.push(String(s)); print(`alert: ${s}`) }
  W.confirm = (s: unknown = '') => { alerts.push(String(s)); const a = answers.shift() !== 'no'; print(`confirm: ${s} ${a ? 'OK' : 'Cancel'}`); return a }
  W.prompt = (s: unknown = '') => { alerts.push(String(s)); const a = answers.shift() ?? null; print(`prompt: ${s} ${a ?? ''}`.trimEnd()); return a }
  // The history is shared with the app, so a page here may not walk through it.
  for (const k of ['back', 'forward', 'go'] as const) History.prototype[k] = () => { leave(`history.${k}()`) }
  for (const k of ['pushState', 'replaceState'] as const) History.prototype[k] = () => { print(`history.${k} does nothing in the practice space.`, true) }
  // The content rules stop every request, but not direct lines between browsers. A frame inside this one would bring them back.
  const cut = (w: object) => { for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection']) Object.defineProperty(w, k, { value: undefined, writable: false, configurable: false }) }
  cut(W)
  for (const [C, k] of [[HTMLIFrameElement, 'contentWindow'], [HTMLIFrameElement, 'contentDocument'], [HTMLObjectElement, 'contentWindow'], [HTMLObjectElement, 'contentDocument'], [HTMLEmbedElement, 'getSVGDocument'], [HTMLIFrameElement, 'getSVGDocument'], [HTMLObjectElement, 'getSVGDocument']] as const) if (k in C.prototype) Object.defineProperty(C.prototype, k, k === 'getSVGDocument' ? { value: () => null } : { get: () => null })
  Object.defineProperty(W, 'length', { value: 0 })
  W.open = (to: unknown) => { leave(String(to)); return null }
  const store = (keep: boolean) => {
    const m = new Map(Object.entries(keep ? setup.saved : {})), save = () => { if (keep) post({ saved: Object.fromEntries(m) }) }
    return { getItem: (k: string) => m.get(String(k)) ?? null, setItem: (k: string, v: unknown) => { if (String(v).length > 5e6) throw new DOMException('The storage is full', 'QuotaExceededError'); m.set(String(k), String(v)); save() }, removeItem: (k: string) => { m.delete(String(k)); save() }, clear: () => { m.clear(); save() }, key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size } }
  }
  Object.defineProperty(W, 'localStorage', { value: store(true) }); Object.defineProperty(W, 'sessionStorage', { value: store(false) })
  let handler: Handler | undefined
  if (setup.server) { const out: { default?: Handler } = {}; (0, eval)(`(function (__need, __out, __turn) {"use strict"; ${setup.server}\n})`)(() => ({}), out, W.__turn); handler = out.default }
  const get = makeFetch(handler, 'http://localhost:3000/')
  W.fetch = async (...a: Parameters<typeof fetch>) => { busy++; try { return await get(...a) } finally { busy-- } }

  // Links and forms would open another page. Links inside the page work, everything else is reported.
  const leave = (to: string) => { left.push(to); post({ left: clip(to) }) }
  addEventListener('click', (e) => {
    const a = (e.target as Element)?.closest?.('a[href]'), to = a?.getAttribute('href')
    if (!a || to === null || to === undefined || e.defaultPrevented) return
    e.preventDefault()
    if (!to.startsWith('#')) { leave(to); return }
    if (to === '#' || to === '#top' && !document.getElementById('top')) scrollTo({ top: 0 }); else { location.replace(`about:srcdoc${to}`); const t = document.getElementById(decodeURIComponent(to.slice(1))); if (t && document.getElementById('root')?.contains(t)) t.scrollIntoView() }
  })
  addEventListener('submit', (e) => { if (e.defaultPrevented) return; e.preventDefault(); leave('form') })

  // While somebody types in the editor, the page may not pull the cursor away.
  const focus = HTMLElement.prototype.focus
  // `current` is acted out, `last` had the real cursor, which another frame of the app may have taken since.
  let current: Element | undefined, last: Element | undefined
  const active = Object.getOwnPropertyDescriptor(Document.prototype, 'activeElement')!.get!
  HTMLElement.prototype.focus = function (o) {
    if (setup.live) { if (navigator.userActivation?.hasBeenActive ?? true) focus.call(this, o); return }
    focus.call(this, o); last = this
    if (active.call(document) === this) { current = undefined; return }
    // This browser does not let a hidden page have the cursor, so it is acted out.
    const from = current; if (from === this || this.matches(':disabled') || this.tabIndex < 0 && !this.hasAttribute('tabindex')) return
    current = undefined; if (from) for (const t of ['blur', 'focusout']) from.dispatchEvent(new FocusEvent(t, { bubbles: t === 'focusout', relatedTarget: this }))
    current = this; for (const t of ['focus', 'focusin']) this.dispatchEvent(new FocusEvent(t, { bubbles: t === 'focusin', relatedTarget: from }))
  }
  if (!setup.live) {
    Object.defineProperty(document, 'activeElement', { get: () => { const e = active.call(document); return current?.isConnected ? current : e === document.body && last?.isConnected ? last : e } })
    const blur = HTMLElement.prototype.blur
    HTMLElement.prototype.blur = function () { const acted = document.activeElement === this && active.call(document) !== this; if (last === this) last = undefined; if (current === this) current = undefined; blur.call(this); if (acted) for (const t of ['blur', 'focusout']) this.dispatchEvent(new FocusEvent(t, { bubbles: t === 'focusout' })) }
    for (const t of ['blur', 'focusout']) addEventListener(t, (e) => { if (e.isTrusted && !document.hasFocus()) e.stopImmediatePropagation() }, true)
    // Checks do not wait. Time jumps ahead when they ask for it.
    Object.assign(W, clock.globals, { requestAnimationFrame: (f: (t: number) => void) => clock.globals.setTimeout(() => f(clock.now()), 16), cancelAnimationFrame: clock.globals.clearTimeout })
    performance.now = clock.now
  }

  const seen = new MutationObserver((l) => { changes += l.length })
  seen.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
  const idle = async () => {
    for (let quiet = 0, i = 0; quiet < 4 && i < 400; i++) { const was = changes; await turn(); quiet = busy || changes !== was ? 0 : quiet + 1 }
    if (!setup.live) for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) try { a.finish() } catch { /* it cannot end */ }
  }
  const frameDone = () => new Promise<void>((r) => { const t = real.later(r, 60); real.frame(() => { real.stop(t); r() }) })
  /** Waits until the browser has drawn the page and has stopped scrolling. */
  const drawn = async () => { await frameDone(); for (let y = NaN, i = 0; y !== scrollY && i < 90; i++) { y = scrollY; await frameDone() } }
  const width = async (px: number) => { await new Promise<void>((r) => { waiting.set(++n, r); post({ width: px, id: n }) }); for (let i = 0; innerWidth !== px && i < 60; i++) await frameDone(); await drawn() }

  // React
  let root: { render(e: unknown): void } | undefined, noApp = false, inside: (code: string) => any = (c) => (0, eval)(c)
  if (react && setup.modules) {
    const dom = react['react-dom/client'], ready: Record<string, any> = {}, mount = () => { const box = document.getElementById('root') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' })); return dom.createRoot(box) }
    const packages: Record<string, any> = { ...react, 'react-dom/client': { ...dom, createRoot: (...a: unknown[]) => (root = dom.createRoot(...a)) } }
    const need = (name: string): any => {
      if (packages[name]) return packages[name]
      const file = Object.keys(setup.modules!).find((f) => [f, f.replace(/\.jsx?$/, '')].includes(name.replace(/^\.\//, '')))
      if (!file) { if (/\.css$/.test(name)) return {}; throw Object.assign(new Error(name), { code: 'MODULE' }) }
      if (ready[file]) return ready[file]
      const exports = ready[file] = {} as Record<string, unknown>
      ;(0, eval)(`(function (require, exports, __in) { __in((__c) => eval(__c)); ${setup.modules![file]}\n})\n//# sourceURL=${file}`)(need, exports, (f: typeof inside) => { if (file === 'App.jsx') inside = f })
      return exports
    }
    document.addEventListener('DOMContentLoaded', () => {
      try {
        if (setup.modules!['main.jsx']) { need('./main.jsx'); return }
        const main = need('./App.jsx'), App = main.__demo ?? main.default ?? inside('typeof App === "undefined" ? undefined : App')
        if (root) return
        noApp = !App; root = mount(); if (App) root!.render(react.react.createElement(App))
      } catch (e) { fail(e) }
    })
  }
  const tools: Tools = makeTools({ clock, idle, drawn, width, logs, warnings, alerts, left, source: setup.source, show: (el) => root?.render(el) })

  port.onmessage = async ({ data }: MessageEvent<ToFrame>) => {
    if ('ok' in data) { waiting.get(data.ok)?.(); waiting.delete(data.ok); return }
    try { const v = await inside(data.probe)(tools), s = JSON.stringify(v); post({ id: data.id, value: s && clip(s) }) } catch (e) { post({ id: data.id, bad: clip(String((e as Error)?.message ?? e)) }) }
  }
  const height = () => { const d = document.documentElement, b = document.body; return Math.ceil(Math.max(b ? b.getBoundingClientRect().bottom + scrollY + (parseFloat(getComputedStyle(b).marginBottom) || 0) : 0, d.getBoundingClientRect().height, d.scrollHeight > d.clientHeight ? d.scrollHeight : 0)) }
  addEventListener('load', async () => {
    if (loaded) return
    loaded = true
    if (setup.live) { for (let i = 0; i < 6; i++) await turn() } else { await idle(); while (clock.step(clock.time + 1)) await idle() }
    post({ ready: { height: height(), text: clip(document.body?.innerText ?? ''), noApp, lost: [...document.images].filter((i) => i.complete && !i.naturalWidth && /^https?:/.test(i.currentSrc)).map((i) => i.currentSrc) } })
    if (setup.live && document.body) { let was = 0; new ResizeObserver(() => { const h = height(); if (Math.abs(h - was) > 1) { was = h; post({ height: h }) } }).observe(document.body) }
  })
})()
