import { PGlite } from '@electric-sql/pglite'
import { runMysql } from './mysql.ts'
import { askDb, plainError } from './js/db.ts'
import { parsers, resetSql, runSql } from './run.ts'

type Msg = { files: Blob; extra: Record<string, Blob> } | { id: number; seed: string; sql: string } | { id: number; what: string; args: unknown[] }
const run = self.name === 'mysql' ? runMysql : runSql
let db: Promise<PGlite>
// One at a time: runs share a single database.
let queue: Promise<unknown>
onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data
  if ('files' in m) {
    queue = db = PGlite.create({ parsers, fsBundle: m.files, extensions: Object.fromEntries(Object.entries(m.extra).map(([k, b]) => [k, new URL(URL.createObjectURL(b))])) })
    db.then(() => postMessage({ ready: true }), (err) => postMessage({ fatal: String(err?.message ?? err) }))
    return
  }
  if ('what' in m) {
    queue = queue.then(async () => { const d = await db; if (m.what === 'reset') await resetSql(d, m.args[0] as string); return { value: m.what === 'reset' ? undefined : await askDb(d, m.what, m.args) } })
      .catch((err) => ({ error: plainError(err) })).then((result) => postMessage({ id: m.id, result }))
    return
  }
  queue = queue.then(async () => postMessage({ id: m.id, result: await run(await db, m.seed, m.sql) }))
    .catch((err) => postMessage({ id: m.id, result: { ok: false, error: { code: 'ENGINE', message: String(err?.message ?? err) } } }))
}
