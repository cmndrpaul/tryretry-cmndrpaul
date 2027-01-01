import { expect, test } from 'vitest'
import * as data from '../../src/content/postgresql-4/data.ts'
import { joinWrong, nestedWrong, shorten, subplan } from '../../src/content/postgresql-4/plans.ts'
import { all, ending } from '../../src/content/postgresql-4/sale.ts'
import { explainError } from '../../src/engine/grade.ts'
import { runIn, tableOf } from '../harness.ts'

const rows = async (seed: string, sql: string) => tableOf(await runIn('postgres', seed, sql), sql).rows

test('the tables a learner sees hold what the database holds', async () => {
  for (const db of [data.big, data.main, data.crew, data.stats, data.busy, data.logs]) for (const [t, d] of Object.entries(db.data)) {
    const seen = (await rows(db.seed, `SELECT ${d.cols.join(', ')} FROM ${t} ORDER BY 1, 2 LIMIT ${d.rows.length}`)).map((r) => r.join('|')).sort()
    expect(seen, t).toEqual(d.rows.map((r) => r.map((v) => (v === null ? '' : String(v))).join('|')).sort())
  }
}, 60_000)

test('the plans in the questions are what the engine shows', async () => {
  for (const p of [joinWrong, nestedWrong, subplan]) {
    const plan = (await rows(p.db.seed, p.sql)).map((r) => String(r[0]))
    expect(shorten(plan)).toBe(p.text)
  }
}, 60_000)

test('the downloaded sale runs with its demo, and the helpers of the rush keep their promise', async () => {
  const file = `${all.join('\n')}\n${ending}`
  const crowd = Array.from({ length: 260 }, (_, i) => `SELECT rush_pay(rush_hold(${1 + i * 7 % 200}, ${1 + i % 4}), ${1 + i * 37 % 100}); SELECT release_expired(); SELECT finish_job(id) FROM claim_job();`).join('\n')
  expect(await rows('', `${file}\n${crowd}\nSELECT * FROM problems`)).toEqual([])
  const [[sold, twice, open]] = await rows('', `${file}\n${crowd}\nSELECT (SELECT COUNT(*) FROM tickets), (SELECT COUNT(*) - COUNT(DISTINCT label) FROM tickets), (SELECT COUNT(*) FROM jobs WHERE done_at IS NULL)`)
  expect(Number(sold)).toBeGreaterThan(100); expect([twice, open].map(Number)).toEqual([0, 0])
}, 120_000)

test('old months are dropped, and the others stay', async () => {
  const old = "CREATE TABLE sales_log_2020_01 PARTITION OF sales_log FOR VALUES FROM ('2020-01-01') TO ('2020-02-01');"
  expect(await rows('', `${all.join('\n')}\n${old}\nCREATE TEMP TABLE a AS SELECT drop_old_months(12) AS gone;\nSELECT gone::int, (SELECT COUNT(*)::int FROM pg_inherits WHERE inhparent = 'sales_log'::regclass) FROM a`).then((r) => r[0].map(Number))).toEqual([1, 4])
}, 60_000)

test('errors with partitions, policies and commands that stand alone are explained', async () => {
  for (const [db, sql, title] of [
    ['logs', "INSERT INTO sales_log VALUES (1, '2030-01-01', 1, 'paid', 1)", /No partition takes/], ['logs', "CREATE TABLE p PARTITION OF sales_log FOR VALUES FROM ('2026-12-15') TO ('2027-01-15')", /Two partitions overlap/],
    ['logs', "CREATE TABLE rest PARTITION OF sales_log DEFAULT; INSERT INTO sales_log VALUES (1, '2030-01-01', 1, 'paid', 1); CREATE TABLE p PARTITION OF sales_log FOR VALUES FROM ('2030-01-01') TO ('2030-02-01')", /default partition/],
    ['logs', 'CREATE UNIQUE INDEX u ON sales_log (id)', /key needs the partition column/], ['main', 'SELECT 1; VACUUM events', /must stand alone/], ['main', 'SELECT 1; CREATE INDEX CONCURRENTLY i ON seats (price)', /must stand alone/],
    ['site', "ALTER TABLE orders ENABLE ROW LEVEL SECURITY; SET ROLE website; INSERT INTO orders (event_id, buyer, total, held_until) VALUES (1, 'x', 1, now())", /A policy refused/],
  ] as const) { const r = await runIn('postgres', data[db].seed, sql); expect(r.ok, sql).toBe(false); if (!r.ok) expect(explainError(r.error, sql, data[db].tables).title, sql).toMatch(title) }
}, 60_000)
