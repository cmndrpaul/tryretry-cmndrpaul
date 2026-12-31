import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vitest'
import { dashboard, finished } from '../../src/content/sql-2/company.ts'

test('the finished dashboard shows what its views return', async () => {
  const db = new PGlite(); await db.exec(finished.seed)
  for (const [view, d] of Object.entries(dashboard)) {
    const r = await db.query<unknown[]>(`SELECT ${d.cols.map((c) => `${c}::text`).join(', ')} FROM ${view} ORDER BY 1`, [], { rowMode: 'array' })
    expect(r.rows, view).toEqual(d.rows.map((row) => row.map((v) => v === null ? null : String(v))))
  }
}, 60_000)
