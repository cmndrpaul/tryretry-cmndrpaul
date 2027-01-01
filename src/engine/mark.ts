import type { Db } from '../content/db.ts'
import { join, mainFile, parts, readFiles, type Files } from '../content/files.ts'
import { isPage, langs } from '../content/langs.ts'
import type { BuildStep, Check, CodeStep, Lang, Step } from '../content/types.ts'
import { explainError, type Marked, type Verdict } from './grade.ts'
import { compareOut, compareReplies, equal, explainJs, lines } from './grade-js.ts'
import { bareJs } from './js/compile.ts'
import type { JsDone, JsJob } from './js/program.ts'
import type { RunError } from './run.ts'
import { lint } from './web/lint.ts'
import type { PageDone, PageJob } from './web/page.ts'

/** The two places where code runs. The app and the tests bring their own, and everything else is shared. */
export type Tools = { js: (kind: 'js' | 'api', job: JsJob, seed: string) => Promise<JsDone>; page: (job: PageJob) => Promise<PageDone> }
export type Done = JsDone & Partial<PageDone>
export type Mark = Marked & { mine?: Done; want?: Done }

const mainOf = (s: Step, lang: Lang) => mainFile(s as { file?: string; start?: string }, langs[lang].main)
/** Everything that belongs to one try: the files that are there, and the learner's own. */
export function gather(step: Step, code: string, lang: Lang) {
  const main = mainOf(step, lang), given = readFiles(step.page ?? '', main), setup = step.t === 'build' ? readFiles(step.setup, main) : {}, mine = parts(code, main), all: Files = { ...given }
  Object.assign(all, Object.fromEntries(Object.entries(setup).filter(([, t]) => t.trim())))
  const fresh = new Set<string>()
  for (const p of mine) { const more = !!all[p.name]?.trim() && (step.t === 'build' || fresh.has(p.name)); all[p.name] = more ? join(p.name, all[p.name], p.text) : p.text; fresh.add(p.name) }
  return { main, all, mine, setup }
}

/** Finds the line in the learner's own code, when the mistake was found in a whole file. */
function place(e: RunError, g: ReturnType<typeof gather>): { e: RunError; text: string } {
  const file = e.file ?? g.main, p = g.mine.find((x) => x.name === file), many = g.mine.length > 1
  if (!p) return { e, text: g.all[file] ?? '' }
  const text = p.text, whole = g.all[file] ?? '', core = text.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd(), at = whole.lastIndexOf(core), lead = text.slice(0, text.indexOf(core)).split('\n').length - 1
  if (!e.position || at < 0) return { e: { ...e, file: many ? file : undefined }, text }
  const line = e.position - (whole.slice(0, at).split('\n').length - 1), count = core.split('\n').length
  // An unfinished bracket is often noticed far below, in code that was there before.
  if (line < 1 && whole.trim() !== core.trim()) return { e: { ...e, file: many ? file : undefined, position: undefined }, text }
  return { e: { ...e, position: Math.min(Math.max(1, line), count) + lead, file: many ? file : undefined }, text }
}
export function explain(e: RunError, step: Step, code: string, lang: Lang, tables: Record<string, string[]> = {}): Verdict {
  if (/^[0-9A-Z]{5}$/.test(e.code) && !/^(STUCK|NOEND|NOAPP)$/.test(e.code)) { const v = explainError(e, '', tables), at = e.position && !e.file ? `Line ${e.position}: ` : ''; return { ...v, why: at + v.why } }
  const g = gather(step, code, lang), p = isPage(lang) || e.file ? place(e, g) : { e, text: code }
  return explainJs(p.e, p.text, isPage(lang) ? 'page' : lang === 'api' ? 'server' : 'program')
}

/** One run without any checks, for examples and for the first look at an answer. */
export async function runStep(step: Step, code: string, lang: Lang, tools: Tools, seed: string, more: { probe?: string; reload?: string; plain?: boolean } = {}): Promise<Done> {
  const g = gather(step, code, lang), { inputs, server } = step
  if (isPage(lang)) {
    const demo = step.t === 'build' && lang === 'react' ? step.demo : undefined, r = await tools.page({ files: g.all, lang, server, inputs, demo, probe: more.probe, reload: more.reload })
    if (r.noApp && !r.error && !r.text.trim() && !more.probe) r.error = { code: 'NOROOT', message: '' }
    return { out: '', ...r }
  }
  const { [g.main]: _, ...files } = g.all, before = step.t === 'build' ? g.setup[g.main] ?? '' : ''
  const main = g.mine.filter((p) => p.name === g.main).map((p) => p.text).join('\n')
  if (step.t === 'build' && step.demo && more.plain) return tools.js(lang as 'js' | 'api', { before: `${before}\n${main}`, code: step.demo, files, inputs, server }, seed)
  return tools.js(lang as 'js' | 'api', { before, code: main, files, inputs, server, requests: lang === 'api' && !more.probe ? step.requests ?? (/export default|\bapp\b/.test(g.all[g.main] ?? '') ? [] : undefined) : undefined, probe: more.probe }, seed)
}

const known = new WeakMap<object, Map<string, Done>>()
/** What the model answer gives. It is the same on every try, so it runs once. */
async function model(step: Step & { solution: string }, lang: Lang, tools: Tools, seed: string, c?: Pick<Check, 'probe' | 'reload'>): Promise<Done> {
  const all = known.get(step) ?? new Map<string, Done>(), key = JSON.stringify([c?.probe, c?.reload]); known.set(step, all)
  const done = all.get(key) ?? await runStep(step, step.solution, lang, tools, seed, c)
  if (!done.error) all.set(key, done)
  return done
}
/** Something outside the learner's code went wrong, such as a picture that the connection lost. Then nothing is judged. */
class Stopped extends Error {}
const sure = (d: Done) => { if (d.error?.code === 'ENGINE') throw new Stopped(d.error.message); return d }
/** Whether one check is met. A probe says so itself with true or false. Any other value, or what it prints, must be the same as for the model answer. */
async function meets(step: Step & { solution: string }, code: string, lang: Lang, tools: Tools, seed: string, c: Pick<Check, 'probe' | 'reload'>): Promise<boolean> {
  const mine = sure(await runStep(step, code, lang, tools, seed, c))
  if (mine.error || mine.bad !== undefined) return false
  if (mine.value === 'true' || mine.value === 'false') return mine.value === 'true'
  if (isPage(lang) && mine.value === undefined) throw new Error(`The check gives nothing back: ${c.probe}`)
  const want = sure(await model(step, lang, tools, seed, c))
  if (want.error || want.bad !== undefined) return false
  return mine.value === undefined && want.value === undefined ? lines(mine.out) === lines(want.out) : equal(mine.value && JSON.parse(mine.value), want.value && JSON.parse(want.value))
}

const uncomment = (code: string, lang: Lang) => (lang === 'web' ? code.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '') : lang === 'react' ? code.replace(/\/\*[\s\S]*?\*\//g, '') : bareJs(code))
/** Marks a write, fix or build step. The app and the tests use the same rules. */
export async function mark(...a: Parameters<typeof judge>): Promise<Mark> {
  try { return await judge(...a) } catch (e) {
    if (!(e instanceof Stopped)) throw e
    return { passed: (a[0].checks ?? []).map(() => false), verdict: { ok: false, title: 'We could not check your answer', why: `${e.message} Look at your connection and try again. Your code stays here.` } }
  }
}
async function judge(step: CodeStep | BuildStep, code: string, lang: Lang, tools: Tools, db: Pick<Db, 'seed' | 'tables'>): Promise<Mark> {
  const checks = step.checks ?? [], none = checks.map(() => false), no = (title: string, why: string): Verdict => ({ ok: false, title, why }), { seed, tables } = db
  const g = gather(step, code, lang)
  if (!g.mine.some((p) => (lang === 'js' || lang === 'api' ? bareJs(p.text) : p.text).trim())) return { passed: none, verdict: no('Nothing to run yet', checks.length ? 'Write your code first. The checklist shows what it needs.' : 'Write your code first, then press Run.') }
  const known = step.t === 'build' ? undefined : step.mistakes?.find((m) => m.when.test(code)), wrong = known && no('Not quite', known.why)
  const mine = await runStep(step, code, lang, tools, seed), hard = mine.error && /^(TIMEOUT|ENGINE)$/.test(mine.error.code)
  // Without an App, a check may still show a single component.
  if (mine.error && !(mine.error.code === 'NOROOT' && checks.some((c) => c.probe.includes('show(')))) return { passed: none, verdict: !hard && wrong ? wrong : explain(mine.error, step, code, lang, tables), mine }
  let want: Done | undefined, miss: Verdict | undefined
  if (!checks.length) {
    want = await model(step, lang, tools, seed)
    if (want.error) return { passed: none, verdict: no('The practice space is not ready', `${want.error.message} Try again, or reload the page. Your progress is saved.`), mine }
    miss = isPage(lang) ? undefined : step.requests ? compareReplies(mine.replies ?? [], want.replies ?? [], mine.crash && explain(mine.crash, step, code, lang, tables)) : compareOut(mine.out, want.out)
    if (miss) return { passed: [], verdict: wrong ?? miss, mine, want }
  }
  const passed: boolean[] = []
  // One after the other: only one page at a time can have the cursor.
  for (const c of checks) passed.push(await meets(step, code, lang, tools, seed, c))
  const lost = checks[passed.indexOf(false)]
  if (lost) {
    const found = wrong ?? (isPage(lang) ? lintMine(g) : undefined)
    return { passed, verdict: found ?? no(`Not yet: ${lost.label[0].toLowerCase()}${lost.label.slice(1)}`, lost.why), mine, want }
  }
  if (step.t !== 'build') {
    const route = step.must?.find((m) => !m.has.test(uncomment(code, lang)))
    if (route) return { passed, verdict: no('Right result, wrong route', route.why), mine, want }
    if (step.probe && !await meets(step, code, lang, tools, seed, { probe: step.probe.code })) return { passed, verdict: no('It works here, but not with other values', step.probe.why), mine, want }
  }
  return { passed, verdict: { ok: true, title: step.t === 'build' ? 'It works' : 'Correct', why: step.done }, mine, want }
}
function lintMine(g: ReturnType<typeof gather>): Verdict | undefined {
  for (const p of g.mine) { const v = lint({ [p.name]: p.text }, g.all); if (v) return v }
}
