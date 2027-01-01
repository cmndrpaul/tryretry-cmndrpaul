import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readAll, readCourse } from '../src/content/all.ts'
import { cards, careers, courses, languages, lessonsOf, needs } from '../src/content/catalog.ts'
import { scriptOf } from '../src/content/script.ts'
import { library } from '../src/content/sql-1/library.ts'
import { seed, tables } from '../src/content/sql-1/schema.ts'
import { explainError, grade } from '../src/engine/grade.ts'
import { gradePython } from '../src/engine/grade-python.ts'
import { runMysql } from '../src/engine/mysql.ts'
import { runPython } from '../src/engine/python.ts'
import { missing, type Progress } from '../src/lib/progress.ts'
import { agrees, my, python, runIn, tableOf } from './harness.ts'
import { cases } from './mysql-cases.ts'
import { bank, programs, refused } from './mysql-programs.ts'

const sql1 = await readCourse('sql-1')
const run = (sql: string, from = seed) => runIn('postgres', from, sql)
const table = async (sql: string, from = seed) => tableOf(await run(sql, from), sql)

it('the list of courses is up to date', async () => {
  const all = await readAll()
  expect(Object.keys(courses).sort()).toEqual(Object.keys(all).sort())
  for (const c of Object.values(all)) expect(lessonsOf(courses[c.id]).map((l) => [l.id, l.title, l.steps.length]), 'run: node scripts/outline.mjs').toEqual(lessonsOf(c).map((l) => [l.id, l.title, l.steps.length]))
})

it('the matching exercise agrees with the data', async () => {
  const m = lessonsOf(sql1).flatMap((l) => l.steps).find((s) => s.t === 'match')!
  if (m.t === 'match') for (const r of m.rows) expect((await table(`SELECT p.name FROM orders o JOIN customers c ON c.id = o.customer_id JOIN products p ON p.id = o.product_id WHERE o.id IN (1, 2) AND c.name = '${r.label}'`)).rows).toEqual([[r.answer]])
})

it('order totals match price times quantity', async () => {
  expect((await table('SELECT o.id FROM orders o JOIN products p ON p.id = o.product_id WHERE o.total <> p.price * o.quantity')).rows).toEqual([])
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
    ['open("no.csv")', /no file called no\.csv/], ['import json\njson.loads("")', /not valid JSON/], ['open("a", "w").read()', /opened for something else/], ['with open("a", "w") as f:\n    pass\nf.write("x")', /already closed/], ['open("a", "w", encoding="cp1252").write("ñ!")\nopen("a", encoding="utf-8").read()', /letters do not fit/],
    ['assert 1 == 2', /test failed/], ['import nothere', /no module called nothere/], ['from math import nothere', /nothere is not in math/], ['from decimal import Decimal\nDecimal("abc")', /not a number/], ['from decimal import Decimal\nDecimal("1") + 0.5', /Decimal and float/], ['a, b = 1, 2, 3', /number of names/],
    ['def f(a):\n    pass\nf(b=1)', /does not take b/], ['def f(a):\n    pass\nf()', /value is missing/], ['print({[1]: 2})', /cannot be a key/], ['import json\njson.dumps({1, 2})', /JSON cannot store/], ['"3" * "4"', /cannot be multiplied/], ['from datetime import date\ndate(2026, 3, 5) + 1', /work with dates/], ['sorted([{}, {}])', /in order/], ['next(iter([]))', /nothing left/],
    ['from dataclasses import dataclass\n@dataclass(frozen=True)\nclass A:\n    x: int\nA(1).x = 2', /x cannot be changed/], ['class A:\n    @property\n    def t(self):\n        return 1\nA().t = 2', /t is worked out/], ['def f():\n    pass\nf() + 1', /no value here/],
    ['from abc import ABC, abstractmethod\nclass A(ABC):\n    @abstractmethod\n    def f(self): ...\nclass B(A): pass\nB()', /method is still missing/], ['g = (x for x in [1])\nprint(g[0])', /no length and no positions/], ['len(x for x in [1])', /no length and no positions/], ['def f():\n    nonlocal total\n    total = 1', /no total around/],
    ['A = 1\nmatch 2:\n    case A:\n        pass\n    case _:\n        pass', /case A fits everything/], ['import re\nre.compile("(a")', /pattern cannot be read/],
  ])('%s', async (code, title) => { const v = gradePython(step, code, runPython(await python(), '', code), 'Hi\n3\n'); expect(v.ok).toBe(false); expect(v.title).toMatch(title) })
})

describe('MySQL like the real one', async () => {
  const { seed } = (await readCourse('mysql-2')).dbs.main
  it.each(cases)('%s', (sql) => agrees(seed, sql), 20000)
  it.each([
    ['SELECT class_id, enrolled_on FROM enrolments GROUP BY class_id', /Which value/, '1055'],
    ["INSERT INTO courses VALUES (8, 'pho-1', 'x', 10)", /already taken/, '1062'],
    ["INSERT INTO students (id, name, city) VALUES (15, 'Ann Lee', 'Oldport')", /born_on is missing/, '1364'],
    ["INSERT INTO enrolments VALUES (28, 99, 1, 'enrolled', '2025-12-10', NULL)", /does not exist/, '1452'],
    ['DELETE FROM students WHERE id = 1', /still point at this one/, '1451'],
    ["INSERT INTO enrolments VALUES (28, 14, 1, 'maybe', '2025-12-10', NULL)", /refused a value/, '1265'],
    ['ALTER TABLE classes ADD CONSTRAINT small CHECK (places < 10)', /CHECK rule/, '3819'],
    ["INSERT INTO courses VALUES (8, 'TOO-LONG-CODE', 'x', 10)", /too long/, '1406'],
    ["INSERT INTO students VALUES (15, 'Ann', NULL, 'x', '2000-02-30')", /real date/, '1292'],
    ['UPDATE courses SET fee = 1 WHERE fee < (SELECT AVG(fee) FROM courses)', /read the table you are changing/, '1093'],
    ['INSERT INTO courses (id, code) VALUES (1)', /do not fit the columns/, '1136'],
    ['SELECT * FROM teachers FULL JOIN classes ON 1 = 1', /no FULL JOIN/, ''],
    ['SELECT id FROM classes WHERE id IN (SELECT id FROM courses LIMIT 2)', /LIMIT does not work/, ''],
    ['SELECT COUNT(*) FROM (SELECT id FROM courses)', /needs a name/, ''],
    ['DELETE FROM payments WHERE', /stops too early/, ''],
  ])('explains %s', async (sql, title, number) => {
    const r = await runMysql(await my(), seed, sql)
    expect(r.ok).toBe(false); if (r.ok) return
    const v = explainError(r.error, sql, {}, 'mysql'); expect(v.title).toMatch(title); expect(v.why).toContain(number)
  })
  it('ignores a link written next to the column, as MySQL 8 does', async () => { expect(tableOf(await runMysql(await my(), seed, 'CREATE TABLE k (t INT REFERENCES teachers (id)); INSERT INTO k VALUES (99); SELECT t FROM k'), 'k').rows).toEqual([['99']]) })
  it('shows the text of a calculation above its column', async () => { expect(tableOf(await runMysql(await my(), seed, 'SELECT id, COUNT(*) AS n, MAX(fee), MAX(fee) + 1 x FROM courses GROUP BY id'), 'names').cols).toEqual(['id', 'n', 'MAX(fee)', 'x']) })
})

describe('MySQL explanations', () => {
  it.each([["SELECT name || city FROM members", /not how MySQL joins/], ['CREATE TABLE a (n VARCHAR)', /needs a length/], ['CREATE TABLE a (n INT AUTO_INCREMENT)', /needs a key/], ["SELECT name FROM members WHERE name ILIKE 'a%'", /does not know that/], ["CREATE TABLE a (n ENUM('x')); INSERT INTO a VALUES ('y')", /refused a value/], ["CREATE TABLE a (n VARCHAR(2)); INSERT INTO a VALUES ('abc')", /too long/]])('%s', async (sql, title) => {
    const c = await readCourse('mysql-1'), { seed, tables } = c.dbs.main, r = await runMysql(await my(), seed, sql)
    expect(r.ok).toBe(false); if (!r.ok) expect(explainError(r.error, sql, tables, 'mysql').title).toMatch(title)
  })
})

it('the downloaded library script builds the same database from nothing', async () => {
  const lesson = lessonsOf(sql1).find((l) => l.file)!
  const script = scriptOf(lesson, Object.fromEntries(lesson.steps.flatMap((s, i) => 'solution' in s ? [[`${lesson.id}:${i}`, s.solution]] : [])), { lang: 'postgres' })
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
    ['INSERT INTO products (id, name) VALUES (1)', /Values and columns do not match/], ['CREATE INDEX a ON products price', /Syntax error near price/], ['UPDATE products p SET p.price = 1', /Only the column name after SET/], ["SELECT id FROM products WHERE (price, id) < ('5')", /different lengths/],
    ["SELECT COUNT(*) OVER (ORDER BY id RANGE BETWEEN INTERVAL '1 day' PRECEDING AND CURRENT ROW) FROM products", /window and its order do not fit/], ['SELECT ROUND(price::float, 2) FROM products', /ROUND wants a numeric/],
  ])('%s', async (sql, title) => { const v = await check(sql); expect(v.ok).toBe(false); expect(v.title).toMatch(title) })
  it('shows the shape of CREATE INDEX', async () => expect((await check('CREATE INDEX a ON products price')).why).toMatch(/CREATE INDEX name ON table/))
  it('accepts another way of writing it', async () => expect((await check('select products.name, products.price from products order by 2 asc -- done')).ok).toBe(true))
  it('recovers after a learner drops a table', async () => {
    await run('COMMIT; DROP TABLE orders CASCADE; DROP TABLE products CASCADE;')
    expect((await check(step.solution)).ok).toBe(true)
  })
})

describe('Python in the browser', () => {
  it('forgets log settings and environment variables after each run', async () => {
    const py = await python()
    runPython(py, '', 'import logging, os, sys\nlogging.basicConfig(level=logging.INFO, stream=sys.stdout)\nlogging.getLogger("a").setLevel(logging.ERROR)\nlogging.disable(logging.WARNING)\nos.environ["LIMIT"] = "5"')
    expect(runPython(py, '', 'import logging, os\nprint(logging.root.handlers, logging.root.level, logging.getLogger("a").level, logging.root.manager.disable, os.environ.get("LIMIT"))')).toMatchObject({ ok: true, out: '[] 30 0 0 None\n' })
  })
  const says = async (code: string, before = '') => { const r = runPython(await python(), before, code); expect(r, JSON.stringify(r)).toHaveProperty('ok', true); return r.out }
  it('waits without waiting', async () => {
    const t = Date.now()
    expect(await says("import asyncio, time\nasync def job(n, s):\n    await asyncio.sleep(s)\n    print(n)\n    return n\nasync def main():\n    t = time.perf_counter()\n    print(await asyncio.gather(job('slow', 3), job('quick', 1)))\n    print(round(time.perf_counter() - t))\nasyncio.run(main())\ntime.sleep(20)")).toBe("quick\nslow\n['slow', 'quick']\n3\n")
    expect(Date.now() - t).toBeLessThan(8000)
  })
  it('handles groups, timeouts, queues and errors in tasks', async () => {
    expect(await says("import asyncio\nasync def bad():\n    raise ValueError('x')\nasync def main():\n    try:\n        async with asyncio.timeout(1):\n            await asyncio.sleep(9)\n    except TimeoutError:\n        print('late')\n    try:\n        async with asyncio.TaskGroup() as g:\n            g.create_task(bad())\n    except* ValueError as e:\n        print(len(e.exceptions))\n    q = asyncio.Queue()\n    asyncio.create_task(q.put(5))\n    print(await q.get())\nasyncio.run(main())")).toBe('late\n1\n5\n')
  })
  it('starts every run in an empty folder, and keeps files between the parts of one run', async () => {
    await says("open('a.txt', 'w').write('hi')")
    expect(await says("import os\nprint(os.listdir())")).toBe('[]\n')
    expect(await says("print(open('a.txt').read())", "with open('a.txt', 'w') as f:\n    f.write('kept')")).toBe('kept\n')
  })
  it('reads the modules of the learner again on every run, and leaves nothing extra in the folder', async () => {
    for (const n of [1, 2]) expect(await says('import os, prices\nprint(prices.x, os.listdir())', `open('prices.py', 'w').write('x = ${n}')`)).toBe(`${n} ['prices.py']\n`)
  })
  it('knows classes by name', async () => expect(await says("import pickle\nfrom dataclasses import dataclass\n@dataclass\nclass A:\n    x: int\nprint(pickle.loads(pickle.dumps(A(2))))")).toBe('A(x=2)\n'))
})

describe('what has to be finished first', () => {
  const nobody = { v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: {}, certs: {}, started: {}, paths: {} } as unknown as Progress
  const after = (n: number) => ({ ...nobody, lessons: Object.fromEntries(lessonsOf(courses['sql-1']).slice(0, n).map((l) => [l.id, '2026-01-02'])) })
  it('opens Beginner courses to everybody, and every other level after the one before', () => { for (const l of languages) { expect(missing(nobody, `${l.id}-1`)).toEqual([]); for (const n of [2, 3, 4]) expect(missing(nobody, `${l.id}-${n}`)).toEqual([`${l.id}-${n - 1}`]) } })
  it('opens only after the last lesson and project', () => { const all = lessonsOf(courses['sql-1']).length; for (let n = 0; n < all; n++) expect(missing(after(n), 'sql-2'), `${n} lessons`).toEqual(['sql-1']); expect(missing(after(all), 'sql-2')).toEqual([]) })
  it('names real courses and never goes in a circle', () => { const walk = (id: string, seen: string[]): void => { expect(cards[id], id).toBeTruthy(); expect(seen).not.toContain(id); needs(id).forEach((x) => walk(x, [...seen, id])) }; Object.keys(cards).forEach((id) => walk(id, [])) })
  it('never asks a job path for something its steps do not lead to', () => { for (const k of careers) k.path.forEach((c, i) => { const have = new Set<string>(); const add = (id: string) => { have.add(id); needs(id).forEach(add) }; k.path.slice(0, i).forEach((x) => add(x.id)); const lang = /^(.+)-\d$/.exec(c.id)?.[1]; for (const n of needs(c.id)) if (!lang || !n.startsWith(lang)) expect([...have], `${k.id}: ${c.id}`).toContain(n) }) })
})

describe('MySQL programs, transactions, indexes and rights', () => {
  const real = JSON.parse(readFileSync(new URL('mysql-programs.json', import.meta.url), 'utf8')) as { error?: string; rows?: string[][] }[]
  const loose = (rows: (string | null)[][]) => rows.map((r) => r.map((v, i) => (r.length === 15 && i === 6 ? 'an estimate' : (v === null ? 'NULL' : /^-?\d+\.\d+$/.test(v) ? String(+v) : v.replaceAll('bank', 'DB')))))
  it('has an answer of the real server for every script', () => { expect(real).toHaveLength(programs.length) })
  programs.forEach((sql, i) => it(`${i} ${sql.replace(/\s+/g, ' ').slice(0, 90)}`, async () => {
    const r = await runMysql(await my(), bank, sql.replaceAll('DB.', 'bank.')), { error, rows = [] } = real[i]
    if (error) { expect(r.ok, sql).toBe(false); if (!r.ok) { expect(r.error.hint?.split(':')[0], `${sql}\n${r.error.code} ${r.error.message}`).toBe(error); expect(explainError(r.error, sql, {}, 'mysql').title).not.toMatch(/reported an error/) } return }
    expect(r, sql).toMatchObject({ ok: true })
    if (r.ok) { const mine = loose(r.table?.rows ?? []); expect(mine, sql).toEqual(loose(rows.slice(rows.length - mine.length))); expect(mine.length > 0).toBe(rows.length > 0) }
  }))
  refused.forEach((sql) => it(`says no to ${sql.replace(/\s+/g, ' ').slice(0, 90)}`, async () => {
    const r = await runMysql(await my(), bank, sql); expect(r.ok, sql).toBe(false)
    if (!r.ok) expect(r.error.code, `${r.error.message} ${sql}`).toMatch(/^MY0/)
  }))
})

describe('MySQL JSON paths and the words of an online change', () => {
  const seed = `CREATE TABLE t (id INT PRIMARY KEY, name VARCHAR(20) NOT NULL, info JSON);
INSERT INTO t VALUES (1, 'a', '{"color":"red","n":2}'), (2, 'b', NULL);`
  const go = async (sql: string) => runMysql(await my(), seed, sql)
  const rows = async (sql: string) => tableOf(await go(sql), sql).rows
  it('reads a key, and compares its text exactly', async () => {
    expect(await rows("SELECT info->'$.color', info->>'$.color', JSON_UNQUOTE(JSON_EXTRACT(info, '$.n')) FROM t ORDER BY id")).toEqual([['"red"', 'red', '2'], [null, null, null]])
    expect(await rows("SELECT id FROM t WHERE info->>'$.color' = 'Red'")).toEqual([])
    expect(await rows("ALTER TABLE t ADD COLUMN color VARCHAR(20) AS (info->>'$.color') STORED; SELECT id FROM t WHERE color = 'Red'")).toEqual([['1']])
  })
  it('takes ALGORITHM and LOCK, and refuses what MySQL refuses', async () => {
    expect((await go('ALTER TABLE t ADD COLUMN x INT, ALGORITHM=INSTANT')).ok).toBe(true)
    expect((await go('CREATE INDEX i ON t (name) ALGORITHM=INPLACE LOCK=NONE')).ok).toBe(true)
    for (const [sql, number] of [['ALTER TABLE t ADD INDEX i (name), ALGORITHM=INSTANT', '1846'], ['ALTER TABLE t ADD COLUMN x INT, ALGORITHM=INSTANT, LOCK=NONE', '1221'], ['ALTER TABLE t MODIFY name VARCHAR(100) NOT NULL, LOCK=NONE', '1846']]) {
      const r = await go(sql); expect(r.ok ? '' : r.error.hint, sql).toMatch(new RegExp(`^${number}`))
    }
  })
  it.each(["SELECT id FROM t WHERE info->'$.n' > 1", "SELECT JSON_OBJECT('a', id) FROM t", "SELECT info->>'$[0]' FROM t", 'CREATE TABLE p (id INT) PARTITION BY HASH (id) PARTITIONS 4'])('says no to %s', async (sql) => {
    const r = await go(sql); expect(r.ok ? '' : r.error.code).toMatch(/^MY0/)
  })
})
