import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { unaccent } from '@electric-sql/pglite/contrib/unaccent'
import { loadPyodide } from 'pyodide'
import { Lite4MariaDB } from 'lite4mariadb'
import { readCourse } from '../src/content/all.ts'
import { cards, lessonsOf } from '../src/content/catalog.ts'
import { dbOf, filesOf } from '../src/content/dbs.ts'
import { isPage, isWeb, langOf, langs } from '../src/content/langs.ts'
import { parts } from '../src/content/files.ts'
import { scriptOf } from '../src/content/script.ts'
import type { BuildStep, CodeStep, Course, Files, Lang, Package, Step } from '../src/content/types.ts'
import { explainError, grade, gradeBuild } from '../src/engine/grade.ts'
import { closeBrowser, webExplain, webMark, webRun } from './browser.ts'
import { engineText, runJs } from './sandbox.ts'
import { pictureFile, tryFile } from './finished.ts'
import { takeHome } from '../src/engine/takehome.ts'
import { explain, mark as markWeb, runStep, type Done, type Mark, type Tools } from '../src/engine/mark.ts'
import { lines } from '../src/engine/grade-js.ts'
import { gradePython } from '../src/engine/grade-python.ts'
import { runMysql } from '../src/engine/mysql.ts'
import { install, prepare, runPython, warm as ready } from '../src/engine/python.ts'
import { closure, packages } from '../src/engine/wheels.ts'
import { parsers, resetSql, runSql, type RunResult } from '../src/engine/run.ts'

/** Each engine starts when a test first needs it. */
const once = <T,>(f: () => Promise<T>) => { let p: Promise<T> | undefined; return () => p ??= f() }
export const pg = once(() => PGlite.create({ parsers, extensions: { pg_trgm, unaccent } })), my = once(() => PGlite.create({ parsers })), python = once(() => loadPyodide()), maria = once(() => Lite4MariaDB.create())
export const runIn = async (lang: Lang, from: string, code: string, inputs?: string[], files?: Files): Promise<RunResult> => lang === 'python' ? python().then((py) => { prepare(py, `${from}\n${code}`); return runPython(py, from, code, inputs, files) }) : lang === 'mysql' ? runMysql(await my(), from, code) : runSql(await pg(), from, code)
/** JavaScript runs in the very file the browser uses, and server programs get a fresh PostgreSQL. */
export const jsTools: Tools = { js: async (kind, job, seed) => { const db = kind === 'api' ? await pg() : undefined; if (db) await resetSql(db, seed); return runJs(kind, job, db) }, page: async () => { throw new Error('Pages run in the browser') } }
let line: Promise<unknown> = Promise.resolve()
/** Marks one answer of the web languages, as the app does. Programs with a database wait for each other. */
export const markIn = (lang: Lang, s: CodeStep | BuildStep, code: string, db: { seed: string; tables: Record<string, string[]> }): Promise<Mark> => (isPage(lang) ? webMark(s as Step, code, lang) : (line = line.then(() => markWeb(s, code, lang, inLine, db))) as Promise<Mark>)
const inLine: Tools = { ...jsTools, js: (() => { let last: Promise<unknown> = Promise.resolve(); return (kind, job, seed) => { const r = last.then(() => jsTools.js(kind, job, seed)); last = r.catch(() => {}); return r } })() }
export const runWeb = (lang: Lang, s: Step, code: string, seed: string, more?: object): Promise<Done> => (isPage(lang) ? webRun(s, code, lang, more) : runStep(s, code, lang, inLine, seed, more))
/** The same packages as in the browser, and only the ones that are asked for. */
const have = new Set<string>()
export async function need(names: readonly Package[] = []) {
  const py = await python()
  for (const n of closure(names)) if (!have.has(n)) { install(py, new Uint8Array(readFileSync(new URL(`../public/py/${packages[n].file}`, import.meta.url))).buffer); have.add(n) }
  if (names.length) ready(py, names)
}
/** Starts what a course needs, so the first test is not the slow one. */
const warm = async (lang: Lang, names?: Package[]) => isPage(lang) ? webRun({ t: 'read', title: '', body: '' }, lang === 'web' ? '<p>a</p>' : 'export default () => <p>a</p>', lang) : isWeb(lang) ? jsTools.js(lang, { before: '', code: 'console.log(1)' }, '') : lang === 'python' && names?.length ? need(names) : Promise.all([runIn(lang, '', lang === 'python' ? 'print(1)' : 'SELECT 1'), lang === 'mysql' && maria()])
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
export async function agrees(from: string, sql: string) {
  if (/^\s*(SHOW|DESCRIBE)|DESCRIBE/i.test(sql)) return
  // MariaDB goes its own way with these. test/real-mysql.mjs compares them with MySQL itself.
  if (/DELIMITER|SHOW |CREATE (TRIGGER|PROCEDURE|FUNCTION|USER)|@@|FOR SHARE|DROP INDEX|ROW_COUNT|->|ALGORITHM|LOCK=/i.test(`${from} ${sql}`)) return
  const [a, b] = [await runMysql(await my(), from, sql), await real(from, sql)]
  if ('error' in b) expect(a.ok, `MariaDB refuses: ${sql}\n${b.error}`).toBe(false)
  else { expect(a.ok, `MariaDB accepts: ${sql}\n${JSON.stringify(a)}`).toBe(true); if (a.ok && a.table) { const f = /order by/i.test(sql) ? (x?: (string | null)[][]) => x : sorted; expect(f(loose(a.table.rows)), sql).toEqual(f(loose(b.rows))) } }
}


/** Plays every step of one course with right and wrong answers. */
export async function testCourse(id: string) { play(await readCourse(id), true) }
/** `listed` is false for the small sample courses in test/samples, which are not in the app. */
export function play(course: Course, listed = false) { const { id } = course; describe(course.title, () => {
  beforeAll(async () => { await Promise.all([...new Set(lessonsOf(course).flatMap((l) => l.steps.map((s) => langOf(course, l, s))))].map((l) => warm(l, course.packages))) }, 180000)
  afterAll(closeBrowser)
  if (listed) it('is on the list of courses, with the same name', () => { expect(course.id).toBe(id); expect(cards[id]?.title).toBe(course.title); for (const l of lessonsOf(course)) expect(l.id.startsWith(`${id}-`), l.id).toBe(true); expect(new Set(lessonsOf(course).map((l) => l.id)).size).toBe(lessonsOf(course).length) })
  for (const lesson of lessonsOf(course)) lesson.steps.forEach((s, i) => it(`${lesson.title} ${i + 1} ${s.t}`, async () => {
    const { data, seed, tables } = dbOf(course, s), lang = langOf(course, lesson, s), isPy = langs[lang].text
    if (isWeb(lang) && s.t !== 'match') { await testWeb(course, s, lang); return }
    const run = (from: string, code: string, inputs?: string[]) => runIn(lang, from, code, inputs, filesOf(course, s))
    const go = (code: string) => run(seed, code, s.inputs)
    const shown = async (code: string) => { const r = await go(code); if (isPy) { expect(r.ok, `${code}\n${JSON.stringify(r)}`).toBe(true); expect(r.out || (r.ok && r.images), code).toBeTruthy(); return r.out!.trimEnd().split('\n').join(', ') } return tableOf(r, code).rows.map((x) => x.map((v) => v ?? 'NULL').join(' | ')).join(', ') }
    const same = async (code: string) => { if (lang === 'mysql') await agrees(seed, code) }
    if (s.show?.k === 'tables') for (const t of s.show.tables) {
      const ids = data[t.of].rows.map((r) => r[0])
      for (const c of [...t.cols, ...(t.hi ?? [])]) expect(data[t.of].cols).toContain(c)
      for (const r of [...t.rows, ...(t.keep ?? [])]) expect(ids).toContain(r)
    }
    if (s.t === 'match') { expect(new Set(s.rows.map((r) => r.answer)).size, 'each answer can be used once').toBe(s.rows.length); for (const r of s.rows) expect(s.bank).toContain(r.answer); return }
    if (s.t === 'read') {
      if (s.code && s.fails) { const r = await go(s.code); expect(r.ok).toBe(false); if (!r.ok) expect(explainError(r.error, s.code, tables, lang).title).not.toMatch(/reported an error/) }
      else if (s.code) await shown(s.code)
      if (s.code) await same(s.code)
      return
    }
    if (s.t === 'build') {
      const mark = (code: string) => gradeBuild(s, code, run, tables, lang)
      expect((await mark(s.solution)).passed, 'model answer passes').toEqual(s.checks.map(() => true))
      expect((await mark(s.start)).verdict.ok, 'starting code does not pass').toBe(false)
      for (const [k, c] of s.checks.entries()) { const m = await mark(c.example); expect(m.passed[k], c.label).toBe(false); expect(m.verdict.why, c.label).toBe(c.why); if (lang === 'mysql') await agrees(s.setup, `${s.solution.replace(/;\s*$/, '')};\n${c.probe}`) }
      if (s.demo) { const r = await run(`${s.setup}\n${s.solution}`, s.demo, s.inputs); expect(r.ok, JSON.stringify(r)).toBe(true) }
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
      const extra = got.ok && s.probe ? { mine: await run(code, s.probe.code, s.inputs), want: await run(s.solution, s.probe.code, s.inputs) } : undefined
      return gradePython(s, code, got, model, extra)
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
  if (listed) it('has a project to download', () => { expect(lessonsOf(course).some((l) => l.file)).toBe(true) })
  for (const lesson of lessonsOf(course).filter((l) => l.file)) it(`the finished ${lesson.built} can be downloaded and runs from nothing`, async () => {
    expect(lesson.built).toBeTruthy()
    const lang = langOf(course, lesson), isPy = langs[lang].text, work = Object.fromEntries(lesson.steps.flatMap((s, i) => 'solution' in s ? [[`${lesson.id}:${i}`, s.solution]] : []))
    if (isWeb(lang)) { const file = await takeHome(lesson, work, lang, dbOf(course, lesson.steps.find((s) => s.t === 'build')!).seed, { picture: async (p) => `data:image/webp;base64,${readFileSync(pictureFile(p)).toString('base64')}`, react: async () => engineText('react-small') }), flat = (t: string) => t.replace(/<\\\//g, '</').replace(/\s+/g, '')
      for (const s of lesson.steps) if (s.t === 'build') for (const p of parts(s.solution, 'main')) if (!/images\//.test(p.text)) expect(flat(file), 'the file holds every answer').toContain(flat(p.text))
      await tryFile(lesson, lang, file); return }
    const script = scriptOf(lesson, work, course)
    const r = await runIn(lang, '', script, lesson.proof?.inputs)
    expect(r.ok, JSON.stringify(r)).toBe(true)
    if (isPy && /pyplot/.test(script)) expect(script, 'on a real computer, a chart only appears with plt.show() or a saved picture').toMatch(/\.show\(|savefig\(/)
    if (isPy) expect(r.out).toContain(lesson.proof!.has)
    // MariaDB cannot read DELIMITER. Such a file is run on MySQL by hand.
    if (lang === 'mysql' && !/DELIMITER/.test(script)) expect(await real('', script)).toHaveProperty('rows')
  }, 90000)
}) }

/** The same promises as for every other language: right answers pass, wrong ones fail, and each reason really shows up. */
async function testWeb(course: Course, s: Exclude<Step, { t: 'match' }>, lang: Lang) {
  const db = dbOf(course, s), run = (code: string, more?: object) => runWeb(lang, s, code, db.seed, more)
  const explained = async (r: Done, code: string) => (isPage(lang) ? webExplain(r.error!, s, code, lang) : explain(r.error!, s, code, lang, db.tables))
  const fine = async (code: string, more?: object) => { const r = await run(code, more); expect(r.error, `${code}\n${JSON.stringify(r.error)}`).toBeUndefined(); return r }
  /** What an example shows: printed lines, answers of the server, or the text on the page. */
  const shown = (r: Done) => (isPage(lang) ? r.text!.trim() : r.replies?.length ? r.replies.map((x) => `${x.status} ${x.text}`).join(', ') : lines(r.out).split('\n').join(', '))
  if (s.t === 'read') {
    if (!s.code) return
    if (!s.fails) { const r = await fine(s.code); if (!isPage(lang)) expect(shown(r), s.code).toBeTruthy(); return }
    const r = await run(s.code); expect(r.error, 'the example shows an error').toBeTruthy(); expect((await explained(r, s.code)).why).not.toMatch(/JavaScript says/); return
  }
  if (s.t === 'choice' || s.t === 'output') {
    expect(s.options.filter((o) => o.ok)).toHaveLength(1); expect(new Set(s.options.map((o) => o.text)).size).toBe(s.options.length)
    for (const o of s.options) expect(o.why.length).toBeGreaterThan(15)
    if (s.t !== 'output') return
    const r = await fine(s.code, s.probe ? { probe: s.probe } : undefined), value = r.value && JSON.parse(r.value)
    expect(s.probe ? String(value) : shown(r).replace(/\s*\n\s*/g, ', ')).toBe(s.options.find((o) => o.ok)!.text); return
  }
  if (s.t === 'blank') {
    expect(s.code.split('___')).toHaveLength(s.blanks.length + 1); for (const b of s.blanks) expect(b.filter((o) => o.ok)).toHaveLength(1)
    let n = 0; await fine(s.code.replace(/___/g, () => s.blanks[n++].find((o) => o.ok)!.text)); return
  }
  if (s.t === 'order') { await fine(s.lines.map((l) => l.code).join('\n')); return }
  const mark = (code: string) => markIn(lang, s, code, db), m = await mark(s.solution)
  expect(m.passed, `model answer passes: ${m.verdict.title}. ${m.verdict.why}`).toEqual((s.checks ?? []).map(() => true)); expect(m.verdict.ok, `model answer passes: ${m.verdict.why}`).toBe(true)
  expect((await mark(s.start)).verdict.ok, 'starting code does not pass').toBe(false)
  for (const [k, c] of (s.checks ?? []).entries()) { const m = await mark(c.example); expect(m.passed[k], c.label).toBe(false); expect(m.verdict.why, c.label).toBe(c.why) }
  if (s.t === 'build') { if (s.demo && !isPage(lang)) await fine(s.solution, { plain: true }); return }
  for (const x of s.mistakes ?? []) { const m = await mark(x.example); expect(m.verdict.ok, x.example).toBe(false); expect(m.verdict.why, x.example).toBe(x.why) }
}
