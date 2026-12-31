import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { sql1 } from '../src/content/sql-1/index.ts'
import { seed, tables } from '../src/content/sql-1/schema.ts'
import { library } from '../src/content/sql-1/library.ts'
import { dbOf } from '../src/content/dbs.ts'
import { scriptOf } from '../src/content/script.ts'
import { careers, courses, lessonsOf } from '../src/content/catalog.ts'
import type { Lang } from '../src/content/types.ts'
import { loadPyodide, type PyodideAPI } from 'pyodide'
import { Lite4MariaDB } from 'lite4mariadb'
import { runMysql } from '../src/engine/mysql.ts'
import { runPython } from '../src/engine/python.ts'
import { gradePython } from '../src/engine/grade-python.ts'
import { parsers, runSql, type RunResult } from '../src/engine/run.ts'
import { explainError, grade, gradeBuild } from '../src/engine/grade.ts'

let db: PGlite, my: PGlite, py: PyodideAPI, maria: Awaited<ReturnType<typeof Lite4MariaDB.create>>
beforeAll(async () => { [db, my, py, maria] = await Promise.all([PGlite.create({ parsers }), PGlite.create({ parsers }), loadPyodide(), Lite4MariaDB.create()]) }, 90000)
const runIn = (lang: Lang, from: string, code: string, inputs?: string[]) => lang === 'python' ? Promise.resolve(runPython(py, from, code, inputs)) : lang === 'mysql' ? runMysql(my, from, code) : runSql(db, from, code)
const run = (sql: string, from = seed): Promise<RunResult> => runSql(db, from, sql)
const tableOf = (r: RunResult, sql: string) => { if (!r.ok || !r.table) throw new Error(`${sql}\n${JSON.stringify(r)}`); return r.table }
const table = async (sql: string, from = seed) => tableOf(await run(sql, from), sql)
/** The same SQL on real MariaDB. Returns rows as text, or the error. */
async function real(from: string, sql: string): Promise<{ rows: (string | null)[][] } | { error: string }> {
  maria.execMulti('ROLLBACK; DROP DATABASE IF EXISTS shop; CREATE DATABASE shop; USE shop; ' + from.replace(/;(\s*;)+/g, ';'))
  try {
    const out = maria.execMulti(sql) as { rows: Record<string, unknown>[]; fields?: string[] }[]
    const last = [...out].reverse().find((r) => r.fields?.length)
    return { rows: (last?.rows ?? []).map((r) => Object.values(r).map((v) => (v === null ? null : String(v)))) }
  } catch (e) { return { error: (e as Error).message } }
}
const loose = (rows?: (string | null)[][]) => rows?.map((r) => r.map((v) => (v !== null && /^-?\d+(\.\d+)?$/.test(v) ? String(Math.round(+v * 1e4) / 1e4) : v)))
const sorted = (rows?: (string | null)[][]) => rows && [...rows].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
/** Our practice engine must answer like the real thing. */
async function agrees(from: string, sql: string) {
  if (/^\s*(SHOW|DESCRIBE)|DESCRIBE/i.test(sql)) return
  const [a, b] = [await runMysql(my, from, sql), await real(from, sql)]
  if ('error' in b) expect(a.ok, `MariaDB refuses: ${sql}\n${b.error}`).toBe(false)
  else { expect(a.ok, `MariaDB accepts: ${sql}\n${JSON.stringify(a)}`).toBe(true); if (a.ok && a.table) { const f = /order by/i.test(sql) ? (x?: (string | null)[][]) => x : sorted; expect(f(loose(a.table.rows)), sql).toEqual(f(loose(b.rows))) } }
}

it('the matching exercise agrees with the data', async () => {
  const m = lessonsOf(sql1).flatMap((l) => l.steps).find((s) => s.t === 'match')!
  if (m.t === 'match') for (const r of m.rows) expect((await table(`SELECT p.name FROM orders o JOIN customers c ON c.id = o.customer_id JOIN products p ON p.id = o.product_id WHERE o.id IN (1, 2) AND c.name = '${r.label}'`)).rows).toEqual([[r.answer]])
})

it('order totals match price times quantity', async () => {
  expect((await table('SELECT o.id FROM orders o JOIN products p ON p.id = o.product_id WHERE o.total <> p.price * o.quantity')).rows).toEqual([])
})

for (const course of Object.values(courses)) describe(course.title, () => {
  const { lang } = course, isPy = lang === 'python'
  for (const lesson of lessonsOf(course)) lesson.steps.forEach((s, i) => it(`${lesson.title} ${i + 1} ${s.t}`, async () => {
    const { data, seed, tables } = dbOf(course, s)
    const go = (code: string) => runIn(lang, seed, code, s.inputs)
    const shown = async (code: string) => { const r = await go(code); if (isPy) { expect(r.ok, `${code}\n${JSON.stringify(r)}`).toBe(true); expect(r.out, code).toBeTruthy(); return r.out!.trimEnd().split('\n').join(', ') } return tableOf(r, code).rows.map((x) => x.map((v) => v ?? 'NULL').join(' | ')).join(', ') }
    const same = async (code: string) => { if (lang === 'mysql') await agrees(seed, code) }
    if (s.show?.k === 'tables') for (const t of s.show.tables) {
      const ids = data[t.of].rows.map((r) => r[0])
      for (const c of [...t.cols, ...(t.hi ?? [])]) expect(data[t.of].cols).toContain(c)
      for (const r of [...t.rows, ...(t.keep ?? [])]) expect(ids).toContain(r)
    }
    if (s.t === 'match') { for (const r of s.rows) expect(s.bank).toContain(r.answer); return }
    if (s.t === 'read') {
      if (s.code && s.fails) { const r = await go(s.code); expect(r.ok).toBe(false); if (!r.ok) expect(explainError(r.error, s.code, tables, lang).title).not.toMatch(/reported an error/) }
      else if (s.code) await shown(s.code)
      if (s.code) await same(s.code)
      return
    }
    if (s.t === 'build') {
      const mark = (code: string) => gradeBuild(s, code, (from, q, inputs) => runIn(lang, from, q, inputs), tables, lang)
      expect((await mark(s.solution)).passed, 'model answer passes').toEqual(s.checks.map(() => true))
      expect((await mark(s.start)).verdict.ok, 'starting code does not pass').toBe(false)
      for (const [k, c] of s.checks.entries()) { const m = await mark(c.example); expect(m.passed[k], c.label).toBe(false); expect(m.verdict.why, c.label).toBe(c.why); if (lang === 'mysql') await agrees(s.setup, `${s.solution.replace(/;\s*$/, '')};\n${c.probe}`) }
      if (s.demo) { const r = await runIn(lang, `${s.setup}\n${s.solution}`, s.demo, s.inputs); expect(r.ok, JSON.stringify(r)).toBe(true) }
      return
    }
    if (s.t === 'choice' || s.t === 'output') {
      expect(s.options.filter((o) => o.ok)).toHaveLength(1)
      expect(new Set(s.options.map((o) => o.text)).size).toBe(s.options.length)
      for (const o of s.options) expect(o.why.length).toBeGreaterThan(15)
      if (s.t === 'output') { expect(await shown(s.code)).toBe(s.options.find((o) => o.ok)!.text); await same(s.code) }
      return
    }
    if (s.t === 'blank') {
      expect(s.code.split('___')).toHaveLength(s.blanks.length + 1)
      for (const b of s.blanks) expect(b.filter((o) => o.ok)).toHaveLength(1)
      let n = 0
      const full = s.code.replace(/___/g, () => s.blanks[n++].find((o) => o.ok)!.text)
      expect((await go(full)).ok, full).toBe(true); await same(full)
      return
    }
    if (s.t === 'order') { await shown(s.lines.map((l) => l.code).join('\n')); await same(s.lines.map((l) => l.code).join('\n')); return }
    const model = await go(s.solution), want = isPy ? undefined : tableOf(model, s.solution)
    const verdict = async (code: string) => {
      const got = await go(code)
      if (!isPy) return grade(s, code, got, want!, tables, lang)
      const extra = got.ok && s.probe ? { mine: await runIn(lang, code, s.probe.code, s.inputs), want: await runIn(lang, s.solution, s.probe.code, s.inputs) } : undefined
      return gradePython(s, code, got, model.out!, extra)
    }
    const v = await verdict(s.solution)
    expect(v.ok, `model answer passes: ${v.why}`).toBe(true); await same(s.solution)
    expect((await verdict(s.start)).ok, 'starting code does not pass').toBe(false)
    for (const m of s.mistakes ?? []) {
      const v = await verdict(m.example)
      expect(v.ok, m.example).toBe(false)
      expect(v.why, m.example).toBe(m.why)
    }
  }), 20000)
  it('the finished project can be downloaded and runs from nothing', async () => {
    const lesson = lessonsOf(course).find((l) => l.file)!
    expect(lesson.built).toBeTruthy()
    const script = scriptOf(lesson, Object.fromEntries(lesson.steps.flatMap((s, i) => 'solution' in s ? [[`${lesson.id}:${i}`, s.solution]] : [])), lang)
    const r = await runIn(lang, '', script, ['tea', '2', 'done'])
    expect(r.ok, JSON.stringify(r)).toBe(true)
    if (isPy) expect(r.out).toContain('To pay: 171.00')
    if (lang === 'mysql') expect(await real('', script)).toHaveProperty('rows')
  })
})

it('every path starts with an open course, and ids are unique', () => {
  for (const k of careers) { expect(courses[k.path[0].id], k.name).toBeTruthy(); expect(new Set(k.path.map((c) => c.id)).size).toBe(k.path.length) }
  const ids = Object.values(courses).flatMap(lessonsOf).map((l) => l.id)
  expect(new Set(ids).size).toBe(ids.length)
})

describe('Python explanations', () => {
  const step = { t: 'write', q: '', start: '', solution: 'print("Hi")\nprint(3)', done: 'ok', hint: '' } as const
  it.each([
    ['', /Nothing to run/], ['x = 1', /Nothing was printed/], ['print("hi")\nprint(3)', /capital letters/], ['print("Hi")', /missing/], ['print("Hi")\nprint(3)\nprint(4)', /too many/], ['print("Hi")\nprint(4)', /Line 2 is different/],
    ['print("Hi)', /quote is not closed/], ['print("Hi"', /bracket is not closed/], ['Print("Hi")', /does not know Print/], ['if True\n    print(1)', /colon is missing/], ['if True:\nprint(1)', /must be indented/], ['  print(1)', /Too many spaces/],
    ['print("a" + 1)', /do not mix/], ['print(1 + "a")', /do not mix/], ['x = [1]\nprint(x[3])', /position does not exist/], ['x = {}\nprint(x["a"])', /No key/], ['print(1/0)', /Division by zero/], ['int("abc")', /not a number/], ['x = 5\nif x = 5:\n    print(1)', /One = or two/],
    ['"a".push("b")', /It has no push/], ['print(“Hi”)', /Curly/], ['input()', /more input/], ['while True:\n    print("spam spam spam")', /without end/], ['print "Hi"', /needs brackets/], ['print("5" > 3)', /cannot be compared/],
  ])('%s', (code, title) => { const v = gradePython(step, code, runPython(py, '', code), 'Hi\n3\n'); expect(v.ok).toBe(false); expect(v.title).toMatch(title) })
})

describe('MySQL explanations', () => {
  it.each([["SELECT name || city FROM members", /not how MySQL joins/], ['CREATE TABLE a (n VARCHAR)', /needs a length/], ['CREATE TABLE a (n INT AUTO_INCREMENT)', /needs a key/], ["SELECT name FROM members WHERE name ILIKE 'a%'", /does not know that/], ["CREATE TABLE a (n ENUM('x')); INSERT INTO a VALUES ('y')", /refused a value/], ["CREATE TABLE a (n VARCHAR(2)); INSERT INTO a VALUES ('abc')", /too long/]])('%s', async (sql, title) => {
    const c = courses['mysql-1'], { seed, tables } = c.dbs.main, r = await runMysql(my, seed, sql)
    expect(r.ok).toBe(false); if (!r.ok) expect(explainError(r.error, sql, tables, 'mysql').title).toMatch(title)
  })
})

it('the downloaded library script builds the same database from nothing', async () => {
  const lesson = lessonsOf(sql1).find((l) => l.file)!
  const script = scriptOf(lesson, Object.fromEntries(lesson.steps.flatMap((s, i) => 'solution' in s ? [[`${lesson.id}:${i}`, s.solution]] : [])), 'postgres')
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
