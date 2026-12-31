import type { RunResult } from './run.ts'

/** Start-up files, packed by scripts/pack-db.mjs. Kept so a restart is quick. */
let files: Promise<Blob> | undefined
async function loadFiles() {
  const r = await fetch('./database.txt')
  if (!r.ok) throw new Error(`The database files did not load (${r.status}).`)
  const raw = Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0))
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).blob()
}
const getFiles = () => files ??= loadFiles().catch((e) => { files = undefined; throw e })

const LIMIT = 8000
type State = 'off' | 'loading' | 'ready' | 'failed'
let worker: Worker | null = null
let state: State = 'off'
let n = 0
let booted: Promise<void> = Promise.resolve()
const waiting = new Map<number, (r: RunResult) => void>()
const subs = new Set<() => void>()
const set = (s: State) => { state = s; subs.forEach((f) => f()) }

export const engine = {
  get: () => state,
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
}

function stop(error: { code: string; message: string }) {
  worker?.terminate()
  worker = null
  for (const done of waiting.values()) done({ ok: false, error })
  waiting.clear()
}

/** Loads PostgreSQL in the background the first time a lesson needs it. */
export function boot() {
  if (worker) return booted
  set('loading')
  const w = worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  booted = new Promise((resolve) => {
    const fail = (m: string) => { stop({ code: 'ENGINE', message: m }); set('failed'); resolve() }
    getFiles().then((f) => w.postMessage({ files: f }), (e) => { if (worker === w) fail(e.message) })
    w.onerror = (e) => fail(e.message || 'The database could not start.')
    w.onmessage = ({ data }) => {
      if (data.ready) { set('ready'); resolve() }
      else if (data.fatal) fail(data.fatal)
      else { waiting.get(data.id)?.(data.result); waiting.delete(data.id) }
    }
  })
  return booted
}

export async function run(seed: string, sql: string): Promise<RunResult> {
  await boot()
  if (!worker) return { ok: false, error: { code: 'ENGINE', message: 'The database could not start.' } }
  const id = ++n
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      stop({ code: 'TIMEOUT', message: 'Stopped after 8 seconds.' })
      boot()
    }, LIMIT)
    waiting.set(id, (r) => { clearTimeout(timer); resolve(r) })
    worker!.postMessage({ id, seed, sql })
  })
}
