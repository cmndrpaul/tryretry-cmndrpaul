import type { Lang } from '../content/types.ts'
import type { RunResult } from './run.ts'

/** Start-up files, packed by scripts/pack.mjs. Kept so a restart is quick. */
const files: Record<string, Promise<Blob> | undefined> = {}
async function load(name: string) {
  const r = await fetch(`./${name}`)
  if (!r.ok) throw new Error(`The start-up files did not load (${r.status}).`)
  const raw = Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0))
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).blob()
}
const getFiles = (name: string) => files[name] ??= load(name).catch((e) => { files[name] = undefined; throw e })
const make: Record<Lang, () => Worker> = {
  postgres: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'postgres' }),
  mysql: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'mysql' }),
  python: () => new Worker(new URL('./pyworker.ts', import.meta.url), { type: 'module' }),
}

/** Extra parts of PostgreSQL. Each is small, and only fetched when some SQL names it. */
export const extras = ['pg_trgm', 'unaccent'] as const
const extrasIn = (lang: Lang, sql: string) => (lang === 'postgres' ? extras.filter((x) => new RegExp(`create\\s+extension[^;]*\\b${x}\\b`, 'i').test(sql)) : [])
async function getExtra(name: string) {
  const r = await fetch(`./${name}.txt`)
  if (!r.ok) throw new Error(`The extension ${name} did not load (${r.status}).`)
  return new Blob([Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0))])
}

const LIMIT = 8000
type Engine = { lang: Lang; extra: readonly string[]; worker: Worker; booted: Promise<string | undefined>; waiting: Map<number, (r: RunResult) => void> }
/** One engine at a time, to keep memory low on phones. */
let now: Engine | undefined
let n = 0

function stop(e: Engine, error: { code: string; message: string }) {
  e.worker.terminate()
  if (now === e) now = undefined
  for (const done of e.waiting.values()) done({ ok: false, error })
  e.waiting.clear()
}

/** Loads the engine in the background as soon as a lesson opens. Resolves to an error message if it fails. An engine cannot take an extension later, so it starts again when one is missing. */
export function boot(lang: Lang, extra: readonly string[] = []) {
  if (now?.lang === lang && extra.every((x) => now!.extra.includes(x))) return now
  if (now?.lang === lang) extra = [...new Set([...now.extra, ...extra])]
  if (now) stop(now, { code: 'ENGINE', message: 'Another course was opened.' })
  const e: Engine = now = { lang, extra, worker: make[lang](), waiting: new Map(), booted: Promise.resolve(undefined) }
  e.booted = new Promise((resolve) => {
    const fail = (m: string) => { stop(e, { code: 'ENGINE', message: m }); resolve(m) }
    Promise.all([getFiles(lang === 'python' ? 'python.txt' : 'database.txt'), ...extra.map(async (x) => [x, await getExtra(x)] as const)])
      .then(([files, ...more]) => e.worker.postMessage({ files, extra: Object.fromEntries(more) }), (x) => fail(x.message))
    e.worker.onerror = (x) => fail(x.message || 'It could not start.')
    e.worker.onmessage = ({ data }) => {
      if (data.ready) resolve(undefined)
      else if (data.fatal) fail(data.fatal)
      else { e.waiting.get(data.id)?.(data.result); e.waiting.delete(data.id) }
    }
  })
  return e
}

export type Run = (seed: string, code: string, inputs?: string[]) => Promise<RunResult>
export const runner = (lang: Lang): Run => async (seed, sql, inputs) => {
  const e = boot(lang, extrasIn(lang, seed + sql)), failed = await e.booted
  if (failed || now !== e) return { ok: false, error: { code: 'ENGINE', message: failed ?? 'It was closed.' } }
  const id = ++n
  return new Promise((resolve) => {
    const timer = setTimeout(() => { stop(e, { code: 'TIMEOUT', message: 'Stopped after 8 seconds.' }); boot(lang, e.extra) }, LIMIT)
    e.waiting.set(id, (r) => { clearTimeout(timer); resolve(r) })
    e.worker.postMessage({ id, seed, sql, inputs })
  })
}
