import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { unaccent } from '@electric-sql/pglite/contrib/unaccent'
import { loadPyodide } from 'pyodide'
import { Lite4MariaDB } from 'lite4mariadb'
import { readCourse } from '../src/content/all.ts'
import { cards, lessonsOf } from '../src/content/catalog.ts'
import { dbOf } from '../src/content/dbs.ts'
import { langs } from '../src/content/langs.ts'
import { scriptOf } from '../src/content/script.ts'
import type { Lang } from '../src/content/types.ts'
import { explainError, grade, gradeBuild } from '../src/engine/grade.ts'
import { gradePython } from '../src/engine/grade-python.ts'
import { runMysql } from '../src/engine/mysql.ts'
import { runPython } from '../src/engine/python.ts'
import { parsers, runSql, type RunResult } from '../src/engine/run.ts'

/** Each engine starts when a test first needs it. */
const once = <T,>(f: () => Promise<T>) => { let p: Promise<T> | undefined; return () => p ??= f() }
export const pg = once(() => PGlite.create({ parsers, extensions: { pg_trgm, unaccent } })), my = once(() => PGlite.create({ parsers })), python = once(() => loadPyodide()), maria = once(() => Lite4MariaDB.create())
export const runIn = async (lang: Lang, from: string, code: string, inputs?: string[]): Promise<RunResult> => lang === 'python' ? runPython(await python(), from, code, inputs) : lang === 'mysql' ? runMysql(await my(), from, code) : runSql(await pg(), from, code)
/** Starts what a course needs, so the first test is not the slow one. */
const warm = (lang: Lang) => Promise.all([runIn(lang, '', lang === 'python' ? 'print(1)' : 'SELECT 1'), lang === 'mysql' && maria()])
export const tableOf = (r: RunResult, sql: string) => { if (!r.ok || !r.table) throw new Error(`${sql}\n${JSON.stringify(r)}`); return r.table }
/** The same SQL on real MariaDB. Returns rows as text, or the error. */
async function real(from: string, sql: string): Promise<{ rows: (string | null)[][] } | { error: string }> {
  const db = await maria()
  db.execMulti('ROLLBACK; DROP DATABASE IF EXISTS shop; CREATE DATABASE shop; USE shop; ' + from.replace(/;(\s*;)+/g, ';'))
  try {
    const out = db.execMulti(sql) as { rows: Record<string, unknown>[]; fields?: string[] }[]
    const last = [...out].reverse().find((r) => r.fields?.length)
    return { rows: (last?.rows ?? []).map((r) => Object.values(r).map((v) => (v === null ? null : String(v)))) }
  } catch (e) { return { error: (e as Error).message } }
}
const loose = (rows?: (string | null)[][]) => rows?.map((r) => r.map((v) => (v !== null && /^-?\d+(\.\d+)?$/.test(v) ? String(Math.round(+v * 1e4) / 1e4) : v)))
const sorted = (rows?: (string | null)[][]) => rows && [...rows].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
/** Our practice engine must answer like the real thing. */
async function agrees(from: string, sql: string) {
  if (/^\s*(SHOW|DESCRIBE)|DESCRIBE/i.test(sql)) return
  const [a, b] = [await runMysql(await my(), from, sql), await real(from, sql)]
  if ('error' in b) expect(a.ok, `MariaDB refuses: ${sql}\n${b.error}`).toBe(false)
  else { expect(a.ok, `MariaDB accepts: ${sql}\n${JSON.stringify(a)}`).toBe(true); if (a.ok && a.table) { const f = /order by/i.test(sql) ? (x?: (string | null)[][]) => x : sorted; expect(f(loose(a.table.rows)), sql).toEqual(f(loose(b.rows))) } }
}


/** Plays every step of one course with right and wrong answers. */
export async function testCourse(id: string) { const course = await readCourse(id); describe(course.title, () => {
  const { lang } = course, isPy = langs[lang].text
  beforeAll(() => warm(lang), 90000)
  it('is on the list of courses, with the same name', () => { expect(course.id).toBe(id); expect(cards[id]?.title).toBe(course.title); for (const l of lessonsOf(course)) expect(l.id.startsWith(`${id}-`), l.id).toBe(true); expect(new Set(lessonsOf(course).map((l) => l.id)).size).toBe(lessonsOf(course).length) })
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
      const extra = got.ok && s.probe ? { mine: await runIn(lang, seed + code, s.probe.code, s.inputs), want: await runIn(lang, seed + s.solution, s.probe.code, s.inputs) } : undefined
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
    const r = await runIn(lang, '', script, lesson.proof?.inputs)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    if (isPy) expect(r.out).toContain(lesson.proof!.has)
    if (lang === 'mysql') expect(await real('', script)).toHaveProperty('rows')
  })
}) }
