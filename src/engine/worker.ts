import { PGlite } from '@electric-sql/pglite'
import { parsers, runSql } from './run.ts'

const db = PGlite.create({ parsers })
db.then(() => postMessage({ ready: true }), (e) => postMessage({ fatal: String(e?.message ?? e) }))
// One at a time: runs share a single database.
let queue: Promise<unknown> = db
onmessage = (e: MessageEvent<{ id: number; seed: string; sql: string }>) => {
  const { id, seed, sql } = e.data
  queue = queue.then(async () => postMessage({ id, result: await runSql(await db, seed, sql) }))
    .catch((err) => postMessage({ id, result: { ok: false, error: { code: 'ENGINE', message: String(err?.message ?? err) } } }))
}
