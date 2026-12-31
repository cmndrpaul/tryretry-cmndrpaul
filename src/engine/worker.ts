import { PGlite } from '@electric-sql/pglite'
import { runMysql } from './mysql.ts'
import { parsers, runSql } from './run.ts'

type Msg = { files: Blob; extra: Record<string, Blob> } | { id: number; seed: string; sql: string }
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
  queue = queue.then(async () => postMessage({ id: m.id, result: await run(await db, m.seed, m.sql) }))
    .catch((err) => postMessage({ id: m.id, result: { ok: false, error: { code: 'ENGINE', message: String(err?.message ?? err) } } }))
}
