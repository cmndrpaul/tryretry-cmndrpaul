import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vitest'
import { finished, warehouse } from '../../src/content/sql-3/build.ts'
import { loading } from '../../src/content/sql-3/mart.ts'

const same = async (seed: string, data: typeof warehouse) => {
  const db = new PGlite(); await db.exec(seed)
  for (const [table, d] of Object.entries(data)) {
    const r = await db.query<unknown[]>(`SELECT ${d.cols.map((c) => `${c}::text`).join(', ')} FROM ${table} ORDER BY 1, 2`, [], { rowMode: 'array' })
    expect(r.rows, table).toEqual(d.rows.map((row) => row.map((v) => v === null ? null : String(v))).sort((a, b) => a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : a[1]! < b[1]! ? -1 : 1))
  }
}
test('the finished warehouse shows what the load really makes', () => same(finished.seed, warehouse), 60_000)
test('the clean trips shown in the loading lesson are the real ones', () => same(loading.seed, { clean_trips: loading.data.clean_trips }), 60_000)
