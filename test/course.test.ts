import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { sql1 } from '../src/content/sql-1/index.ts'
import { seed, tables } from '../src/content/sql-1/schema.ts'
import { lessonsOf } from '../src/content/catalog.ts'
import { parsers, runSql, type RunResult } from '../src/engine/run.ts'
import { grade } from '../src/engine/grade.ts'

let db: PGlite
beforeAll(async () => { db = await PGlite.create({ parsers }) }, 60000)
const run = (sql: string): Promise<RunResult> => runSql(db, seed, sql)
const table = async (sql: string) => {
  const r = await run(sql)
  if (!r.ok || !r.table) throw new Error(`${sql}\n${JSON.stringify(r)}`)
  return r.table
}

it('order totals match price times quantity', async () => {
  expect((await table('SELECT o.id FROM orders o JOIN products p ON p.id = o.product_id WHERE o.total <> p.price * o.quantity')).rows).toEqual([])
})

for (const lesson of lessonsOf(sql1)) describe(lesson.title, () => {
  lesson.steps.forEach((s, i) => it(`${i + 1} ${s.t}`, async () => {
    if (s.t === 'read') { if (s.code) await table(s.code); return }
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
      await table(s.code.replace(/___/g, () => s.blanks[n++].find((o) => o.ok)!.text))
      return
    }
    if (s.t === 'order') { await table(s.lines.map((l) => l.code).join('\n')); return }
    const want = await table(s.solution)
    const verdict = async (sql: string) => grade(s, sql, await run(sql), want, tables)
    expect((await verdict(s.solution)).ok, 'model answer passes').toBe(true)
    expect((await verdict(s.start)).ok, 'starting code does not pass').toBe(false)
    for (const m of s.mistakes ?? []) {
      const v = await verdict(m.example)
      expect(v.ok, m.example).toBe(false)
      expect(v.why, m.example).toBe(m.why)
    }
  }))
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
    ['SELECT city FROM products', /No column called city here/],
  ])('%s', async (sql, title) => { const v = await check(sql); expect(v.ok).toBe(false); expect(v.title).toMatch(title) })
  it('accepts another way of writing it', async () => expect((await check('select products.name, products.price from products order by 2 asc -- done')).ok).toBe(true))
  it('recovers after a learner drops a table', async () => {
    await run('COMMIT; DROP TABLE orders CASCADE; DROP TABLE products CASCADE;')
    expect((await check(step.solution)).ok).toBe(true)
  })
})
