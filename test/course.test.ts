import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { sql1 } from '../src/content/sql-1/index.ts'
import { seed, tables } from '../src/content/sql-1/schema.ts'
import { library } from '../src/content/sql-1/library.ts'
import { dbOf } from '../src/content/dbs.ts'
import { scriptOf } from '../src/content/script.ts'
import { lessonsOf } from '../src/content/catalog.ts'
import { parsers, runSql, type RunResult } from '../src/engine/run.ts'
import { explainError, grade, gradeBuild } from '../src/engine/grade.ts'

let db: PGlite
beforeAll(async () => { db = await PGlite.create({ parsers }) }, 60000)
const run = (sql: string, from = seed): Promise<RunResult> => runSql(db, from, sql)
const table = async (sql: string, from = seed) => {
  const r = await run(sql, from)
  if (!r.ok || !r.table) throw new Error(`${sql}\n${JSON.stringify(r)}`)
  return r.table
}

it('the matching exercise agrees with the data', async () => {
  const m = lessonsOf(sql1).flatMap((l) => l.steps).find((s) => s.t === 'match')!
  if (m.t === 'match') for (const r of m.rows) expect((await table(`SELECT p.name FROM orders o JOIN customers c ON c.id = o.customer_id JOIN products p ON p.id = o.product_id WHERE o.id IN (1, 2) AND c.name = '${r.label}'`)).rows).toEqual([[r.answer]])
})

it('order totals match price times quantity', async () => {
  expect((await table('SELECT o.id FROM orders o JOIN products p ON p.id = o.product_id WHERE o.total <> p.price * o.quantity')).rows).toEqual([])
})

for (const lesson of lessonsOf(sql1)) describe(lesson.title, () => {
  lesson.steps.forEach((s, i) => it(`${i + 1} ${s.t}`, async () => {
    const { data, seed, tables } = dbOf(s)
    if (s.show?.k === 'tables') for (const t of s.show.tables) {
      const ids = data[t.of].rows.map((r) => r[0])
      for (const c of [...t.cols, ...(t.hi ?? [])]) expect(data[t.of].cols).toContain(c)
      for (const r of [...t.rows, ...(t.keep ?? [])]) expect(ids).toContain(r)
    }
    if (s.t === 'match') { for (const r of s.rows) expect(s.bank).toContain(r.answer); return }
    if (s.t === 'read') {
      if (s.code && s.fails) { const r = await run(s.code); expect(r.ok).toBe(false); if (!r.ok) expect(explainError(r.error, s.code, tables).title).not.toMatch(/reported an error/) }
      else if (s.code) await table(s.code)
      return
    }
    if (s.t === 'build') {
      const mark = (sql: string) => gradeBuild(s, sql, (from, q) => runSql(db, from, q), tables)
      expect((await mark(s.solution)).passed, 'model answer passes').toEqual(s.checks.map(() => true))
      expect((await mark(s.start)).verdict.ok, 'starting code does not pass').toBe(false)
      for (const [k, c] of s.checks.entries()) { const m = await mark(c.example); expect(m.passed[k], c.label).toBe(false); expect(m.verdict.why, c.label).toBe(c.why) }
      return
    }
    if (s.t === 'choice' || s.t === 'output') {
      expect(s.options.filter((o) => o.ok)).toHaveLength(1)
      for (const o of s.options) expect(o.why.length).toBeGreaterThan(15)
      if (s.t === 'output') expect((await table(s.code)).rows.map((r) => r.map((v) => v ?? 'NULL').join(' | ')).join(', ')).toBe(s.options.find((o) => o.ok)!.text)
      return
    }
    if (s.t === 'blank') {
      expect(s.code.split('___')).toHaveLength(s.blanks.length + 1)
      for (const b of s.blanks) expect(b.filter((o) => o.ok)).toHaveLength(1)
      let n = 0
      expect((await run(s.code.replace(/___/g, () => s.blanks[n++].find((o) => o.ok)!.text))).ok).toBe(true)
      return
    }
    if (s.t === 'order') { await table(s.lines.map((l) => l.code).join('\n')); return }
    const want = await table(s.solution, seed)
    const verdict = async (sql: string) => grade(s, sql, await run(sql, seed), want, tables)
    expect((await verdict(s.solution)).ok, 'model answer passes').toBe(true)
    expect((await verdict(s.start)).ok, 'starting code does not pass').toBe(false)
    for (const m of s.mistakes ?? []) {
      const v = await verdict(m.example)
      expect(v.ok, m.example).toBe(false)
      expect(v.why, m.example).toBe(m.why)
    }
  }))
})

it('the downloaded library script builds the same database from nothing', async () => {
  const lesson = lessonsOf(sql1).find((l) => l.file)!
  const script = scriptOf(lesson, Object.fromEntries(lesson.steps.flatMap((s, i) => 'solution' in s ? [[`${lesson.id}:${i}`, s.solution]] : [])))
  for (const t of Object.keys(library.data)) {
    const q = `SELECT * FROM ${t} ORDER BY id`
    expect((await table(`${script}\n${q}`, '')).rows, t).toEqual((await table(q, library.seed)).rows)
  }
  expect((await table(`${script}\nSELECT COUNT(*) FROM open_loans`, '')).rows).toEqual([['3']])
})

describe('grader', () => {
  const step = { t: 'write', q: '', start: '', solution: 'SELECT name, price FROM products ORDER BY price', done: 'ok', hint: '', ordered: true, names: true } as const
  const check = async (sql: string) => grade(step, sql, await run(sql), await table(step.solution), tables)
  it.each([
    ['', /Nothing to run/], ['SELECT nmae, price FROM products', /No column/], ['SELECT name FROM product', /No table/],
    ['SELECT name, price, FROM products', /Extra comma/], ['SELECT name, price FROM products ORDER BY price DESC', /wrong order/],
    ['SELECT name FROM products', /1 column instead/], ['SELECT price, name FROM products ORDER BY price', /different order/],
    ['SELECT name, price FROM products LIMIT 2', /Too few/], ['SELECT name AS n, price FROM products ORDER BY price', /wrong column name/],
    ['SELECT name, price FROM products WHERE category = “Tea”', /Curly/], ['SELECT name, SUM(price) FROM products', /Mixing/],
    ["SELECT name, price FROM products WHERE price > 'abc'", /number belongs/], ['SELECT name, price FROM products WHERE', /too early/],
    ["SELECT name, price FROM products WHERE category = 'Tea", /quote is not closed/], ['DELETE FROM orders', /No result/],
    ['SELECT city FROM products', /No column called city here/], ['SELECT name, price FROM products WHERE SUM(price) > 1', /Totals cannot go there/],
    ['SELECT id FROM orders JOIN customers ON customers.id = orders.customer_id', /Which id do you mean/], ['SELECT customers.name, price FROM products', /not part of this query/],
    ['SELECT products.name, price FROM products p', /not part of this query/], ['SELECT p.nmae, p.price FROM products p', /No column called nmae/],
  ])('%s', async (sql, title) => { const v = await check(sql); expect(v.ok).toBe(false); expect(v.title).toMatch(title) })
  it('accepts another way of writing it', async () => expect((await check('select products.name, products.price from products order by 2 asc -- done')).ok).toBe(true))
  it('recovers after a learner drops a table', async () => {
    await run('COMMIT; DROP TABLE orders CASCADE; DROP TABLE products CASCADE;')
    expect((await check(step.solution)).ok).toBe(true)
  })
})
