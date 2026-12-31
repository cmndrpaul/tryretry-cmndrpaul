import { expect, test } from 'vitest'
import { finished, shown } from '../../src/content/postgresql-2/company.ts'
import { desk, main } from '../../src/content/postgresql-2/data.ts'
import { runIn, tableOf } from '../harness.ts'

test('the finished stock system shows what its tables hold', async () => {
  for (const [t, d] of Object.entries(shown)) {
    const q = `SELECT ${d.cols.join(', ')} FROM ${t}`, rows = tableOf(await runIn('postgres', finished.seed, q), q).rows, by = (a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b))
    expect(rows.map((r) => r.map((v) => (v !== null && /^\d+\.\d+$/.test(v) ? String(+v) : v))).sort(by), t).toEqual(d.rows.map((r) => r.map((v) => (v === null ? null : String(v)))).sort(by))
  }
}, 60_000)

test('every balance equals its log, and the tables listed are the real ones', async () => {
  const q = 'SELECT m.id FROM members m LEFT JOIN credit_log l ON l.member_id = m.id GROUP BY m.id HAVING m.credits <> COALESCE(SUM(l.change), 0)'
  expect(tableOf(await runIn('postgres', main.seed, q), q).rows).toEqual([])
  for (const db of [desk, finished]) for (const [t, cols] of Object.entries(db.tables)) { const s = `SELECT ${cols.join(', ')} FROM ${t} LIMIT 1`; expect(tableOf(await runIn('postgres', db.seed, s), s).cols, t).toEqual(cols) }
}, 60_000)

test('one run cannot leave roles or settings behind for the next', async () => {
  const sql = "CREATE ROLE clerk; SET search_path = pg_catalog; SET ROLE clerk; SELECT current_user"
  for (let i = 0; i < 2; i++) expect(tableOf(await runIn('postgres', main.seed, sql), sql).rows).toEqual([['clerk']])
  const q = "SELECT current_user, current_setting('search_path') LIKE '%public%', (SELECT COUNT(*) FROM pg_roles WHERE rolname = 'clerk'), (SELECT COUNT(*) FROM members)"
  expect(tableOf(await runIn('postgres', main.seed, q), q).rows).toEqual([['postgres', 'true', '0', '7']])
}, 60_000)
