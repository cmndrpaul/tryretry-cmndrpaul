import type { Ask, Reply } from '../../content/types.ts'
import type { RunError } from '../run.ts'
import { makeClock, turn } from './clock.ts'
import { compile } from './compile.ts'
import { format, settle, table } from './inspect.ts'
import { makeFetch, showCookies, type Handler } from './net.ts'

/** One run of a learner's program. `before` runs first and prints nothing. `probe` tries the program afterwards. */
export type JsJob = { before: string; code: string; /** Other files it can import. */ files?: Record<string, string>; inputs?: string[]; server?: string; requests?: Ask[]; probe?: string }
export type JsDone = { error?: RunError; out: string; replies?: Reply[]; /** What the probe returned, as JSON. */ value?: string; /** The last error a server program caught by itself. */ crash?: RunError }
/** Things the program asks for that live outside it. Only the practice database and signing keys. */
export type Outside = (what: 'query' | 'exec' | 'crypto', args: unknown[]) => Promise<unknown>
type Packages = Record<string, Record<string, unknown>>

const G = globalThis as unknown as Record<string, any>
class Stop extends Error { code: string; constructor(code: string, message: string) { super(message); this.name = 'Stop'; this.code = code } }
const LIMIT = 3000, sleep = ((real) => (ms: number) => new Promise<void>((r) => { real(r, ms) }))(setTimeout)
const now = performance.now.bind(performance)

/** Runs once in a worker that is thrown away afterwards, so nothing can leak from one try to the next. */
export async function runProgram(job: JsJob, packages: Packages, outside?: Outside): Promise<JsDone> {
  const clock = makeClock(), out: string[] = []
  let size = 0, dent = '', busy = 0, bad: { e: unknown } | undefined, crash: unknown, until = now() + LIMIT, steps = 0, dead = false
  const own = [...Object.keys(job.files ?? {}), 'main.js']
  const track = async <T>(f: () => Promise<T>) => { busy++; try { return await f() } finally { busy-- } }

  // Printing
  const print = (s: string) => { const t = dent ? s.replace(/^/gm, dent) : s; size += t.length + 1; out.push(t); if (size > 200000) { size = 0; throw new Stop('OUTPUT', 'too much output') } }
  const log = (...a: unknown[]) => {
    print(format(a)); const at = out.length - 1, list = out
    const hidden = a.flatMap((x) => (Array.isArray(x) ? x : [x])).filter((x) => x instanceof Promise)
    if (hidden.length) settle(hidden).then(() => { if (list[at]?.includes('<pending>')) list[at] = format(a) })
  }
  const counts: Record<string, number> = {}, timers: Record<string, number> = {}
  const group = (...a: unknown[]) => { if (a.length) log(...a); dent += '  ' }
  G.console = {
    log, info: log, debug: log, warn: log, dir: (x: unknown) => log(x), group, groupCollapsed: group, groupEnd: () => { dent = dent.slice(2) },
    error: (...a: unknown[]) => { const e = a.find((x) => x instanceof Error); if (e) crash = e; log(...a) },
    table: (x: unknown, only?: string[]) => { const t = table(x, only); if (t === undefined) log(x); else print(t) },
    assert: (ok: unknown, ...a: unknown[]) => { if (!ok) log(a.length ? 'Assertion failed:' : 'Assertion failed', ...a) },
    count: (l = 'default') => print(`${l}: ${counts[l] = (counts[l] ?? 0) + 1}`), countReset: (l = 'default') => { counts[l] = 0 },
    time: (l = 'default') => { timers[l] = clock.time }, timeLog: (l = 'default') => print(`${l}: ${clock.time - (timers[l] ?? 0)}ms`), timeEnd: (l = 'default') => { print(`${l}: ${clock.time - (timers[l] ?? 0)}ms`); delete timers[l] },
    trace: (...a: unknown[]) => log('Trace:', ...a),
  }

  // The world the program sees. Waiting takes no time, chance is the same on every run, and nothing leads outside.
  showCookies()
  Object.assign(G, clock.globals)
  let seed = 7
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  try { performance.now = clock.now } catch { /* read only here */ }
  AbortSignal.timeout = (ms) => { const c = new AbortController(); clock.globals.setTimeout(() => c.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms); return c.signal }
  const left = [...(job.inputs ?? [])]
  G.prompt = (q?: unknown) => { if (!left.length) throw new Stop('EOF', 'no more input'); const a = left.shift()!; print(`${q === undefined ? '' : `${q}`}${q === undefined || /\s$/.test(String(q)) ? '' : ' '}${a}`); return a }
  for (const C of [Request, Response]) for (const m of ['json', 'text', 'arrayBuffer', 'blob', 'formData'] as const) { const real = C.prototype[m] as (this: Body) => Promise<unknown>; Object.defineProperty(C.prototype, m, { configurable: true, writable: true, value(this: Body) { return track(() => real.call(this)) } }) }
  if (outside) { G.db = database((what, ...a) => track(() => outside(what, a))); realCrypto(track, outside) }
  for (const k of ['postMessage', 'close', 'importScripts', 'onmessage', 'onmessageerror', 'indexedDB', 'caches', 'cookieStore', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'XMLHttpRequest', 'BroadcastChannel', 'Worker', 'SharedWorker', 'Notification', 'process', 'require', 'module', 'exports', 'global', 'setImmediate', 'clearImmediate', '__filename', '__dirname', '__port', 'name'])
    if (!delete G[k] || k in G) try { Object.defineProperty(G, k, { value: undefined, configurable: true, writable: true }) } catch { /* stays, and still leads nowhere */ }

  const fail = (e: unknown) => { bad ??= { e } }
  const rejected = (e: any) => { e.preventDefault?.(); fail('reason' in e ? e.reason : e) }
  // Node.js itself needs this one, so only the learner's code cannot see it.
  if (G.Buffer) { const real = G.Buffer; Object.defineProperty(G, 'Buffer', { configurable: true, get() { if (/\bmain\.js/.test(new Error().stack?.split('\n')[2] ?? '')) throw new ReferenceError('Buffer is not defined'); return real } }) }
  G.addEventListener?.('unhandledrejection', rejected);
  lost = fail
  const turnGuard = () => { if (!dead && ++steps & 255) return; if (dead || now() > until) { const e = new Stop('TIMEOUT', 'Stopped because it never ended.'); dead = true; fail(e); throw e } }

  /** Runs everything that is waiting, in order, until `done` says so. */
  async function drive(done: () => boolean) {
    for (let idle = 0; ;) {
      until = now() + LIMIT
      await turn()
      if (bad) throw bad.e
      if (done()) return
      if (busy) { idle = 0; for (let i = 0; busy && i < 20; i++) await turn(); if (busy) await sleep(1); continue }
      if (clock.waiting) { idle = 0; if (clock.fired > 10000) throw new Stop('NOEND', 'timer without end'); clock.step(); continue }
      // The browser may still be reading something for us.
      if (++idle > 40) throw new Stop('STUCK', 'waiting for something that never comes')
      if (idle > 10) await sleep(2)
    }
  }
  const finish = async <T>(p: Promise<T>): Promise<T> => { let r: { v: T } | { e: unknown } | undefined; p.then((v) => { r = { v } }, (e) => { r = { e } }); await drive(() => !!r); if ('e' in r!) throw r.e; return r!.v }

  const loaded: Packages = {}
  const need = (name: string): Record<string, unknown> => {
    if (packages[name]) return packages[name]
    const file = own.find((f) => f === name.replace(/^\.\//, ''))
    if (!file || file === 'main.js' || !job.files?.[file]) throw new Stop('MODULE', name)
    if (loaded[file]) return loaded[file]
    const to = loaded[file] = {}, c = compile(job.files[file])
    if ('error' in c) throw Object.assign(new SyntaxError(c.error.message), { at: { file, ...c.error } })
    ;(0, eval)(`(function (__need, __out, __turn) {"use strict"; ${c.code}\n})\n//# sourceURL=${file}`)(need, to, turnGuard)
    return to
  }

  const done: JsDone = { out: '' }, exported: Record<string, any> = {}
  const skip = job.before.trim() ? job.before.split('\n').length + 1 : 0
  const explain = (e: unknown): RunError => {
    const x = e as { name?: string; message?: string; code?: unknown; stack?: string; at?: { file: string; line: number; near: string }; hint?: string }
    if (!(e instanceof Error)) return { code: 'Thrown', message: format([e]) }
    const all = [...String(x.stack ?? '').matchAll(/([\w.-]+\.m?js):(\d+)(?::\d+)?/g)].map((m) => ({ file: m[1], line: +m[2] - (m[1] === 'main.js' ? skip : 0) })), spot = x.at ? { file: x.at.file, line: x.at.line } : all.find((p) => own.includes(p.file) && p.line > 0)
    return { code: x.name === 'Stop' || x.name === 'error' || x.at ? String(x.at ? 'SyntaxError' : x.code) : x.name ?? 'Error', message: x.at ? `${x.message}\n${x.at.near}` : String(x.message ?? ''), hint: x.hint, position: spot?.line, file: spot && spot.file !== 'main.js' ? spot.file : undefined }
  }
  try {
    const whole = skip ? `${job.before}\n;__show();\n${job.code}` : job.code, c = compile(whole)
    if ('error' in c) throw Object.assign(new SyntaxError(c.error.message), { at: { file: 'main.js', near: c.error.near, line: c.error.line - skip } })
    const server = job.server && compile(job.server)
    if (server) { if ('error' in server) throw new Error(`Practice server: ${server.error.message}`); const to: { default?: Handler } = {}; (0, eval)(`(function (__need, __out, __turn) {"use strict"; ${server.code}\n})`)(need, to, turnGuard); G.fetch = makeFetch(to.default, 'http://localhost:3000/') } else G.fetch = makeFetch(undefined, 'http://localhost:3000/')
    const show = () => { out.length = size = 0; dent = '' }
    let inside: ((code: string) => any) | undefined
    const main = (0, eval)(`(async (__need, __out, __turn, __show, __in) => {"use strict"; __in((__c) => eval(__c)); ${c.code}\n})\n//# sourceURL=main.js`) as (...a: unknown[]) => Promise<void>
    await finish(main(need, exported, turnGuard, show, (f: typeof inside) => { inside = f }))
    const app = exported.default ?? inside!('typeof app === "undefined" ? undefined : app')
    const send = sender(() => app)
    if (job.requests && !job.probe) {
      done.replies = []
      const kept: Record<string, string> = {}, put = <T>(v: T): T => (Object.keys(kept).length && v !== undefined ? JSON.parse(JSON.stringify(v).replace(/\{(\w+)\}/g, (m, k) => (k in kept ? JSON.stringify(kept[k]).slice(1, -1) : m))) : v)
      for (const ask of job.requests) {
        const a = readAsk(ask), r = await finish(send(put(a.send), put(a.body), { headers: put(a.headers) }))
        if (a.keep && r.json && typeof r.json === 'object' && a.keep in r.json) kept[a.keep] = String((r.json as Record<string, unknown>)[a.keep])
        done.replies.push({ send: put(a.send), sent: r.sent, status: r.status, type: r.headers.get('content-type') ?? '', text: r.text.slice(0, 20000), extra: ['location', 'set-cookie', 'www-authenticate', 'retry-after'].flatMap((k) => (r.headers.has(k) ? [[k, r.headers.get(k)!] as [string, string]] : [])) })
      }
    }
    // A server keeps running, so its timers are not waited for.
    if (!job.requests) await drive(() => !clock.waiting && !busy)
    if (job.probe) {
      show(); bad = undefined
      const p = compile(`(__h) => { const { send, wait, printed } = __h; return (async () => {${job.probe}\n})() }`)
      if ('error' in p) throw new Error(`The check cannot be read: ${p.error.message}, line ${p.error.line}`)
      const wait = (ms: number) => new Promise<void>((r) => { clock.globals.setTimeout(r as never, ms) })
      done.value = JSON.stringify(await finish(inside!(p.code)({ send, wait, printed: () => out.join('\n') })))
    }
    await turn(); await turn()
    if (bad) throw (bad as { e: unknown }).e
  } catch (e) { done.error = explain(e) }
  if (crash) done.crash = explain(crash)
  done.out = out.map((s) => `${s}\n`).join('')
  if (done.error?.code === 'OUTPUT') done.out = `${done.out.slice(0, 1000)}...\n`
  return done
}

let lost: (e: unknown) => void = () => {}
/** For Node.js, which reports a promise nobody caught in its own way. */
export const lostPromise = (e: unknown) => lost(e)

export function readAsk(a: Ask) {
  const o = typeof a === 'string' ? { send: a } : a, m = /^(\S+)\s+(\S+)\s*([\s\S]*)$/.exec(o.send)!
  return { headers: undefined, keep: undefined, body: undefined, ...o, send: `${m[1]} ${m[2]}`, ...(m[3] ? { body: JSON.parse(m[3]) as unknown } : {}) } as { send: string; body?: unknown; headers?: Record<string, string>; keep?: string }
}

/** Sends requests to the learner's app. Cookies are kept between them, as a browser does. */
function sender(find: () => any) {
  const jar = new Map<string, string>()
  return async (line: string, body?: unknown, more: { headers?: Record<string, string> } = {}) => {
    const app = find(), go = typeof app === 'function' ? app : app?.fetch?.bind(app)
    if (!go) throw new Stop('NOAPP', 'no app')
    const [method, path] = line.trim().split(/\s+/), headers = new Headers(more.headers)
    const sent = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
    if (sent !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
    const all: Record<string, string> = {}; headers.forEach((v, k) => { all[k] = v })
    if (jar.size && !all.cookie) all.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
    const res: Response = await go(new Request(`http://localhost:3000${path}`, { method, headers: all, body: sent }))
    if (!(res instanceof Response)) throw new Stop('NOANSWER', format([res]))
    for (const c of res.headers.getSetCookie()) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c) ?? []; if (k) { if (/max-age=0\b|expires=Thu, 01 Jan 1970/i.test(c) || !v) jar.delete(k); else jar.set(k, v) } }
    const text = await res.text()
    let json: unknown; try { json = JSON.parse(text) } catch { /* not JSON */ }
    return { status: res.status, headers: res.headers, text, json, sent }
  }
}

type AskDb = (what: 'query' | 'exec', ...a: unknown[]) => Promise<unknown>
/** The same functions as the `db` of PGlite, which is what a finished project uses. */
function database(ask: AskDb) {
  let last: Promise<unknown> = Promise.resolve()
  const lock = <T>(f: () => Promise<T>) => { const r = last.then(f, f); last = r.catch(() => {}); return r }
  // Errors come back from outside, so the line of the call is remembered here.
  const tools = (ask: AskDb) => { const go: AskDb = (...a) => { const at = new Error().stack; return ask(...a).catch((e: Error) => { e.stack = at; throw e }) }; return {
    query: (sql: string, params?: unknown[]) => go('query', String(sql), params), exec: (sql: string) => go('exec', String(sql)),
    sql: (t: TemplateStringsArray, ...v: unknown[]) => go('query', t.reduce((a, s, i) => `${a}$${i}${s}`), v),
  } }
  return { ...tools((...a) => lock(() => ask(...a))), transaction: <T>(f: (tx: unknown) => Promise<T>) => lock(async () => {
    let closed = false
    await ask('exec', 'BEGIN')
    try { const r = await f({ ...tools((...a) => { if (closed) throw new Error('Transaction is closed'); return ask(...a) }), rollback: async () => { closed = true; await ask('exec', 'ROLLBACK') } }); if (!closed) await ask('exec', 'COMMIT'); return r }
    catch (e) { if (!closed) await ask('exec', 'ROLLBACK'); throw e } finally { closed = true }
  }) }
}

/** Browsers give the signing functions only to pages, not to our kind of worker. The page then does the work and keeps the keys. */
function realCrypto(track: <T>(f: () => Promise<T>) => Promise<T>, outside: Outside) {
  const C = crypto as unknown as Record<string, any>
  if (!C.randomUUID) C.randomUUID = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` }
  const names = ['importKey', 'exportKey', 'generateKey', 'deriveKey', 'deriveBits', 'sign', 'verify', 'encrypt', 'decrypt', 'digest', 'wrapKey', 'unwrapKey']
  if (C.subtle) { const real = C.subtle; Object.defineProperty(C, 'subtle', { configurable: true, value: Object.fromEntries(names.map((n) => [n, (...a: unknown[]) => track(() => real[n](...a))])) }); return }
  G.CryptoKey = class CryptoKey { constructor(k: object) { Object.assign(this, k) } }
  const wrap = (v: any): unknown => (v?.isKey ? new G.CryptoKey(v) : v?.publicKey?.isKey ? { publicKey: wrap(v.publicKey), privateKey: wrap(v.privateKey) } : v)
  const plain = (v: any): unknown => (v instanceof G.CryptoKey ? { ...v } : v?.public instanceof G.CryptoKey ? { ...v, public: { ...v.public } } : v)
  Object.defineProperty(C, 'subtle', { configurable: true, value: Object.fromEntries(names.map((n) => [n, (...a: unknown[]) => track(async () => wrap(await outside('crypto', [n, a.map(plain)])))])) })
}
