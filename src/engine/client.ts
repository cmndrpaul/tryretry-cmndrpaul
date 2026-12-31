import type { Lang } from '../content/types.ts'
import { getPackages } from './packages.ts'
import type { Package, RunResult } from './run.ts'

/** Start-up files, packed by scripts/pack.mjs. Kept so a restart is quick. */
const files: Record<string, Promise<Blob> | undefined> = {}
async function load(name: string) {
  const r = await fetch(`./${name}`)
  if (!r.ok) throw new Error(`The start-up files did not load (${r.status}).`)
  const raw = Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0))
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).blob()
}
const getFiles = (name: string) => files[name] ??= load(name).catch((e) => { files[name] = undefined; throw e })
type Heavy = 'postgres' | 'mysql' | 'python'
const make: Record<Heavy, () => Worker> = {
  postgres: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'postgres' }),
  mysql: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'mysql' }),
  python: () => new Worker(new URL('./pyworker.ts', import.meta.url), { type: 'module' }),
}

const LIMIT = 8000
type Engine = { lang: Heavy; worker: Worker; booted: Promise<string | undefined>; waiting: Map<number, (r: RunResult) => void>; started: Map<number, () => void>
  /** Python packages: what is in place, and how to add more. */ has: Set<string>; adding: Map<number, (failed?: string) => void> }
/** One engine at a time, to keep memory low on phones. */
let now: Engine | undefined
let n = 0

function stop(e: Engine, error: { code: string; message: string }) {
  e.worker.terminate()
  if (now === e) now = undefined
  for (const done of e.waiting.values()) done({ ok: false, error })
  e.waiting.clear()
  for (const done of e.adding.values()) done(error.message)
  e.adding.clear()
}

/** Loads the engine in the background as soon as a lesson opens. Resolves to an error message if it fails. */
export function boot(lang: Lang) {
  if (lang === 'postgres' || lang === 'mysql' || lang === 'python') return start(lang)
  // A server program needs the database too. Pages and plain JavaScript do not.
  if (lang === 'api') start('postgres'); else if (now) stop(now, { code: 'ENGINE', message: 'Another course was opened.' })
  import('./lab.ts').then((m) => m.warm(lang)).catch(() => {})
}
function start(lang: Heavy) {
  if (now?.lang === lang) return now
  if (now) stop(now, { code: 'ENGINE', message: 'Another course was opened.' })
  const e: Engine = now = { lang, worker: make[lang](), waiting: new Map(), started: new Map(), has: new Set(), adding: new Map(), booted: Promise.resolve(undefined) }
  e.booted = new Promise((resolve) => {
    const fail = (m: string) => { stop(e, { code: 'ENGINE', message: m }); resolve(m) }
    getFiles(lang === 'python' ? 'python.txt' : 'database.txt').then((f) => e.worker.postMessage({ files: f }), (x) => fail(x.message))
    e.worker.onerror = (x) => fail(x.message || 'It could not start.')
    e.worker.onmessage = ({ data }) => {
      if (data.ready) resolve(undefined)
      else if (data.fatal) fail(data.fatal)
      else if (data.started) e.started.get(data.started)?.()
      else if (data.added) { e.adding.get(data.added)?.(data.failed); e.adding.delete(data.added) }
      else { e.waiting.get(data.id)?.(data.result); e.waiting.delete(data.id) }
    }
  })
  return e
}

/** Starts the engine and puts the packages of a course in place, in the background. Resolves to an error message if it fails. Asking again tries again. */
export async function ready(lang: Lang, names: readonly Package[] = []): Promise<string | undefined> {
  const e = boot(lang)
  // Pages and JavaScript programs start on their own.
  if (!e || !names.length) return e?.booted
  return getPackages(e, names, () => now === e, (wheels) => new Promise((resolve) => {
    const id = ++n
    e.adding.set(id, resolve)
    e.worker.postMessage({ add: id, wheels, names })
  }))
}

export type Run = (seed: string, code: string, inputs?: string[]) => Promise<RunResult>
/** `files` are written into the program's folder before it starts. */
export const runner = (lang: Lang, names: readonly Package[] = [], files?: Record<string, string>): Run => (seed, sql, inputs) => send(lang as Heavy, { seed, sql, inputs, own: files }, names)
/** Sends one job to an engine. After 8 seconds the engine is stopped and started again. */
async function send(lang: Heavy, job: object, names: readonly Package[] = []): Promise<RunResult> {
  const e = start(lang), failed = await ready(lang, names)
  if (failed || now !== e) return { ok: false, error: { code: 'ENGINE', message: failed ?? 'It was closed.' } }
  const id = ++n
  return new Promise((resolve) => {
    let timer = 0
    const over = () => { stop(e, { code: 'TIMEOUT', message: 'Stopped after 8 seconds.' }); void ready(lang, names) }
    // The clock starts when the program does. Python imports large packages before that.
    const begin = () => { clearTimeout(timer); e.started.delete(id); timer = window.setTimeout(over, LIMIT) }
    if (lang === 'python') { timer = window.setTimeout(over, 60000); e.started.set(id, begin) } else begin()
    e.waiting.set(id, (r) => { clearTimeout(timer); e.started.delete(id); resolve(r) })
    e.worker.postMessage({ id, ...job })
  })
}
/** For server programs: a fresh database, then one call after the other. */
export const askData = async (what: 'reset' | 'query' | 'exec', args: unknown[]): Promise<{ value?: unknown; error?: Record<string, unknown> }> => { const r = await send('postgres', { what, args }) as unknown as { value?: unknown; error?: Record<string, unknown> }; return r }
