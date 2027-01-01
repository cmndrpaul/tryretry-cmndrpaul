import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { findLesson, type LessonInfo } from '../content/catalog.ts'
import { isPage, isWeb, langOf, langs } from '../content/langs.ts'
import { loaded } from '../content/load.ts'
import type { CodeStep, Course, Option, Step } from '../content/types.ts'
import type { Db } from '../content/db.ts'
import { dbOf, filesIn, filesOf } from '../content/dbs.ts'
import { ready, runner } from '../engine/client.ts'
import { gradePython } from '../engine/grade-python.ts'
import { RAW } from '../engine/mysql.ts'
import { explainError, grade, gradeBuild, type Marked, type Verdict } from '../engine/grade.ts'
import type { RunImage, RunResult, Table } from '../engine/run.ts'
import { Icon, Inline, Printed, Result, Rich } from './bits.tsx'
import { Charts, Folder } from './Data.tsx'
import { Editor } from './Editor.tsx'
import { Picture } from './Picture.tsx'

export type StepProps = {
  id: string; step: Step
  /** `sql` is the learner's own code, when the step has any. */
  onAnswer: (ok: boolean, sql?: string) => void
  onNext: () => void; nextLabel: string
  /** Counts presses of the Stuck button. Each one gives a little more help. */
  stuck: number
}

// Pages and JavaScript bring a compiler and more editor languages, so they are loaded only when a lesson needs them.
const CodeStep = lazy(() => import('./CodeStep.tsx')), Shown = lazy(() => import('./CodeStep.tsx').then((m) => ({ default: m.Shown })))
const Here = createContext<{ course: Course; lesson?: LessonInfo }>(null!)
export function useKit(step: Step) {
  const { course, lesson } = useContext(Here), lang = langOf(course, lesson, step), packages = lang === 'python' ? course.packages : undefined
  return { lang, py: langs[lang].text, run: useMemo(() => runner(lang, packages, filesOf(course, step)), [course, step]), db: dbOf(course, step), packages,
    /** False when the Python packages did not arrive. The editor says so, and it does not count as a try. */
    here: async () => !packages?.length || !(await ready(lang, packages)) }
}
/** Tables keep their columns in line and scroll. Other text wraps. */
const wide = (packages: unknown, text: string) => !!packages && /\S {2,}\S/.test(text)
function Folders({ step }: { step: Step }) { const files = filesIn(useContext(Here).course, step); return Object.keys(files).length ? <Folder files={files} /> : null }

/** Same shuffle every time for the same question, so answers do not jump around. */
function shuffled<T>(items: T[], key: string): T[] {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) + i; const j = (h >>> 0) % (i + 1);[a[i], a[j]] = [a[j], a[i]] }
  return a
}
/** Runs `help` once per press, never on first render. */
export function useStuck(stuck: number, help: () => void) {
  const was = useRef(0)
  useEffect(() => { for (let i = was.current; i < stuck; i++) help(); was.current = stuck }, [stuck])
}

type TrayProps = { children?: ReactNode; verdict?: Verdict; check?: { label?: string; busy?: boolean; disabled?: boolean; on: () => void }; onRetry?: () => void; onNext: () => void; nextLabel: string }
/** The answer area at the bottom: tiles and Check first, then what happened and why. */
export function Tray({ children, verdict: v, check, onRetry, onNext, nextLabel }: TrayProps) {
  const main = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (v) main.current?.focus({ preventScroll: true }) }, [v])
  return <div className={`tray ${v ? (v.ok ? 'good' : 'bad') : ''}`}><div>
    {!v && children}
    {v && <div className="verdict" role="status"><span className="badge"><Icon name={v.ok ? 'check' : 'close'} /></span><div><strong>{v.title}</strong><Rich text={v.why} /></div></div>}
    {v ? <button ref={main} className="btn big" onClick={v.ok ? onNext : onRetry}>{v.ok ? nextLabel : 'Try again'}</button>
      : check ? <button className="btn big" disabled={check.disabled || check.busy} onClick={check.on}>{check.busy ? 'Checking' : check.label ?? 'Check'}</button>
        : <button className="btn big" onClick={onNext}>{nextLabel}</button>}
  </div></div>
}

export const Body = ({ step, children, wide }: { step: Step; children?: ReactNode; /** Room for a preview beside the code. */ wide?: boolean }) => <div className={wide ? 'stage wide' : 'stage'}><div>
  {step.show && <Picture show={step.show} data={dbOf(useContext(Here).course, step).data} />}
  <h1>{step.t === 'read' ? step.title : <Inline text={step.q.split('\n\n')[0]} />}</h1>{step.t !== 'read' && step.q.includes('\n\n') && <div className="rules"><Rich text={step.q.split('\n\n').slice(1).join('\n\n')} /></div>}{step.t !== 'read' && <Folders step={step} />}{children}</div></div>

const hereOf = (id: string) => { const l = findLesson(id.split(':')[0])!; return { course: loaded(l.course.id)!, lesson: l.lesson } }
export function StepView(p: StepProps) {
  // Presses count from the moment the step opens, so one made while the step still loads is not lost.
  const [from] = useState(p.stuck)
  return <Here value={hereOf(p.id)}><Kind {...p} stuck={p.stuck - from} /></Here>
}
function Kind(p: StepProps) {
  const { step } = p, { lang } = useKit(step)
  if (isWeb(lang) && /read|write|fix|build/.test(step.t)) return <Suspense fallback={<div className="stage"><span className="sr" role="status">Loading the practice space</span></div>}><CodeStep {...p} /></Suspense>
  if (step.t === 'read') return <Read {...p} step={step} />
  if (step.t === 'choice' || step.t === 'output') return <Choice {...p} step={step} />
  if (step.t === 'blank') return <Blank {...p} step={step} />
  if (step.t === 'match') return <Match {...p} step={step} />
  if (step.t === 'build') return <Build {...p} step={step} />
  if (step.t === 'order') return <Order {...p} step={step} />
  return <Code {...p} step={step} />
}
type P<T extends Step['t']> = StepProps & { step: Extract<Step, { t: T }> }

function Read({ step, onNext, nextLabel }: P<'read'>) {
  return <><Body step={step}><div className="prose"><Rich text={step.body} /></div><Folders step={step} />{step.code && <Sandbox step={step} code={step.code} />}</Body><Tray onNext={onNext} nextLabel={nextLabel} /></>
}

function Sandbox({ step, code }: { step: Step; code: string }) {
  const { lang, py, run, db: { seed, tables }, packages, here } = useKit(step)
  const [text, setText] = useState(code)
  const [n, setN] = useState(0)
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState<{ table?: Table; text?: string; images?: RunImage[]; v?: Verdict }>({}), box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (out.images) box.current?.scrollIntoView({ block: 'nearest' }) }, [out])
  const go = async () => {
    if (busy) return
    setBusy(true)
    const r = await here() ? await run(seed, text, step.inputs) : undefined
    setBusy(false)
    if (!r) return
    if (!r.ok) setOut({ text: r.out, v: explainError(r.error, text, tables, lang) })
    else if (py) setOut(r.out || r.images ? { text: r.out, images: r.images } : { v: { ok: false, title: 'Nothing was printed', why: 'It ran, but there is nothing to show. Add a `print(...)`.' } })
    else setOut(r.table?.cols.length ? { table: r.table } : { v: { ok: false, title: 'No result came back', why: 'That ran, but there are no rows to show. Try a SELECT.' } })
  }
  return <>
    <Editor key={n} value={code} onChange={setText} onRun={go} onReset={() => { setN(n + 1); setText(code); setOut({}) }} busy={busy} lang={lang} schema={tables} packages={packages} label="Example code, you can edit it" />
    {out.text && <Printed text={out.text} label="Output" wide={wide(packages, out.text)} />}
    {out.images && <div className="drawn" ref={box}><Charts images={out.images} label="Chart" /></div>}
    {out.table && <Result table={out.table} label="Result" />}
    {out.v && <div className="note bad" role="status"><strong>{out.v.title}</strong><Rich text={out.v.why} /></div>}
  </>
}

function Choice({ id, step, onAnswer, onNext, nextLabel, stuck }: P<'choice' | 'output'>) {
  const options = useMemo(() => shuffled(step.options, id), [step, id])
  const [pick, setPick] = useState<Option>()
  const [gone, setGone] = useState<Option[]>([])
  const [v, setV] = useState<Verdict>()
  const done = !!v?.ok
  useStuck(stuck, () => { const o = options.find((x) => !x.ok && !gone.includes(x)); if (o && !done) { setGone([...gone, o]); if (pick === o) setPick(undefined) } })
  const check = () => {
    onAnswer(!!pick!.ok)
    setV({ ok: !!pick!.ok, title: pick!.ok ? 'Correct' : 'Not quite', why: pick!.why })
  }
  return <><Body step={step}>
    {step.code && <pre className="code"><code>{step.code}</code></pre>}
    <div className="options" role="radiogroup" aria-label="Answers">{options.map((o) => {
      const out = gone.includes(o), state = done && o.ok ? 'good' : (v && !v.ok && pick === o) || out ? 'bad' : ''
      return <div key={o.text} className={`option ${state} ${pick === o ? 'on' : ''}`}>
        <button role="radio" aria-checked={pick === o} disabled={!!v || out} onClick={() => setPick(o)}><span className="dot">{state && <Icon name={state === 'good' ? 'check' : 'close'} size={15} />}</span><span><Inline text={o.text} /></span></button>
        {(out || (done && !o.ok)) && <p><Inline text={o.why} /></p>}</div>
    })}</div>{done && step.t === 'output' && <After step={step} code={step.code} />}</Body>
    <Tray verdict={v} check={{ disabled: !pick, on: check }} onRetry={() => { setGone([...gone, pick!]); setPick(undefined); setV(undefined) }} onNext={onNext} nextLabel={nextLabel} /></>
}

/** Once the answer is right, a page can be seen for real. */
function After({ step, code }: { step: Step; code: string }) { return isPage(useKit(step).lang) ? <Suspense><Shown step={step} code={code} /></Suspense> : null }

const Tile = ({ text, used, on }: { text: string; used?: boolean; on: () => void }) => <button className="tile" disabled={used} onClick={on}>{text}</button>

function Blank({ id, step, onAnswer, onNext, nextLabel, stuck }: P<'blank'>) {
  const sets = useMemo(() => step.blanks.map((b, i) => shuffled(b, id + i)), [step, id])
  const [fill, setFill] = useState<(Option | undefined)[]>(step.blanks.map(() => undefined))
  const [at, setAt] = useState(0)
  const [v, setV] = useState<Verdict>()
  const parts = step.code.split('___')
  const put = (i: number, o: Option) => {
    const f = fill.map((x, j) => (j === i ? o : x)); setFill(f); setV(undefined)
    const next = f.findIndex((x) => !x); setAt(next < 0 ? i : next)
  }
  useStuck(stuck, () => { const i = fill.findIndex((o) => !o?.ok); if (i >= 0) put(i, step.blanks[i].find((o) => o.ok)!) })
  const check = () => {
    const wrong = fill.filter((o) => !o!.ok), ok = !wrong.length
    onAnswer(ok)
    setV(ok ? { ok, title: 'Correct', why: step.done } : { ok, title: 'Not quite', why: wrong.map((o) => `\`${o!.text}\` does not fit. ${o!.why}`).join('\n\n') })
  }
  return <><Body step={step}><pre className="code blanks"><code>{parts.map((t, i) => <span key={i}>{t}{i < parts.length - 1 &&
    <button className={`slot ${fill[i] ? 'full' : ''} ${v ? (fill[i]?.ok ? 'good' : 'bad') : at === i ? 'on' : ''}`} disabled={!!v} aria-label={`Blank ${i + 1}: ${fill[i]?.text ?? 'empty'}`} onClick={() => { setAt(i); setFill(fill.map((x, j) => (j === i ? undefined : x))) }}>{fill[i]?.text ?? ' '}</button>}</span>)}</code></pre>{v?.ok && <After step={step} code={parts.map((t, i) => t + (fill[i]?.text ?? '')).join('')} />}</Body>
    <Tray verdict={v} check={{ disabled: fill.some((f) => !f), on: check }} onRetry={() => { setAt(fill.findIndex((o) => !o!.ok)); setFill(fill.map((o) => (o!.ok ? o : undefined))); setV(undefined) }} onNext={onNext} nextLabel={nextLabel}>
      <div className="tiles" role="group" aria-label={`Choices for blank ${at + 1}`}>{sets[at].map((o) => <Tile key={o.text} text={o.text} used={fill[at] === o} on={() => put(at, o)} />)}</div>
    </Tray></>
}

function Match({ step, onAnswer, onNext, nextLabel, stuck }: P<'match'>) {
  const [fill, setFill] = useState<(string | undefined)[]>(step.rows.map(() => undefined))
  const [at, setAt] = useState(0)
  const [v, setV] = useState<Verdict>()
  const put = (i: number, s: string) => {
    const f = fill.map((x, j) => (j === i ? s : x === s ? undefined : x)); setFill(f); setV(undefined)
    const next = f.findIndex((x) => !x); setAt(next < 0 ? i : next)
  }
  useStuck(stuck, () => { const i = step.rows.findIndex((r, j) => fill[j] !== r.answer); if (i >= 0) put(i, step.rows[i].answer) })
  const check = () => {
    const wrong = step.rows.filter((r, i) => fill[i] !== r.answer), ok = !wrong.length
    onAnswer(ok); setV(ok ? { ok, title: 'Correct', why: step.done } : { ok, title: 'Not quite', why: wrong.map((r) => r.why).join('\n\n') })
  }
  return <><Body step={step}><div className="match">{step.rows.map((r, i) => <div key={r.label}><span>{r.label}</span>
    <button className={`slot ${fill[i] ? 'full' : ''} ${v ? (fill[i] === r.answer ? 'good' : 'bad') : at === i ? 'on' : ''}`} disabled={!!v} aria-label={`${r.label}: ${fill[i] ?? 'empty'}`} onClick={() => { setAt(i); setFill(fill.map((x, j) => (j === i ? undefined : x))) }}>{fill[i] ?? ' '}</button></div>)}</div></Body>
    <Tray verdict={v} check={{ disabled: fill.some((f) => !f), on: check }} onRetry={() => { setAt(step.rows.findIndex((r, i) => fill[i] !== r.answer)); setFill(fill.map((x, i) => (x === step.rows[i].answer ? x : undefined))); setV(undefined) }} onNext={onNext} nextLabel={nextLabel}>
      <div className="tiles" role="group" aria-label="Choices">{step.bank.map((s) => <Tile key={s} text={s} used={fill.includes(s)} on={() => put(at, s)} />)}</div>
    </Tray></>
}

function Order({ id, step, onAnswer, onNext, nextLabel, stuck }: P<'order'>) {
  const bank = useMemo(() => { const s = shuffled(step.lines, id); return s.every((l, i) => l === step.lines[i]) ? [...s].reverse() : s }, [step, id])
  const [lines, setLines] = useState<typeof step.lines>([])
  const [v, setV] = useState<Verdict>()
  const firstBad = (l: typeof step.lines) => l.findIndex((x, k) => x !== step.lines[k])
  useStuck(stuck, () => { const i = firstBad(lines), good = i < 0 ? lines : lines.slice(0, i); if (good.length < step.lines.length) { setLines([...good, step.lines[good.length]]); setV(undefined) } })
  const check = () => {
    const i = firstBad(lines); onAnswer(i < 0)
    setV(i < 0 ? { ok: true, title: 'Correct', why: step.done } : { ok: false, title: `Line ${i + 1} is out of place`, why: `\`${lines[i].code}\` does not go there. ${step.lines[i].why}` })
  }
  const bad = v && !v.ok ? firstBad(lines) : -1
  return <><Body step={step}><ol className="code build">{step.lines.map((_, i) => <li key={i} className={v?.ok ? 'good' : i === bad ? 'bad' : ''}>{lines[i]
    ? <button disabled={!!v} aria-label={`Take back ${lines[i].code}`} onClick={() => setLines(lines.filter((_, k) => k !== i))}>{lines[i].code}</button> : <span />}</li>)}</ol>{v?.ok && <After step={step} code={step.lines.map((l) => l.code).join('\n')} />}</Body>
    <Tray verdict={v} check={{ disabled: lines.length < step.lines.length, on: check }} onRetry={() => { setLines(lines.slice(0, bad)); setV(undefined) }} onNext={onNext} nextLabel={nextLabel}>
      <div className="tiles" role="group" aria-label="Lines to place">{bank.map((l) => <Tile key={l.code} text={l.code} used={lines.includes(l)} on={() => setLines([...lines, l])} />)}</div>
    </Tray></>
}

function Code({ step, onAnswer, onNext, nextLabel, stuck }: StepProps & { step: CodeStep & Step }) {
  const { lang, py, run, db, packages, here } = useKit(step), { seed, tables } = db, model = useRef<RunResult>(undefined)
  const [text, setText] = useState(step.start)
  const [reset, setReset] = useState({ n: 0, value: step.start })
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(0)
  const [out, setOut] = useState<{ v: Verdict; got?: Table; want?: Table; said?: string; aim?: string; mine?: RunImage[]; goal?: RunImage[] }>()
  const [seen, setSeen] = useState(false)
  const alive = useRef(true), box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest' }) }, [out])
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useStuck(stuck, () => setHelp((h) => Math.min(2, h + 1)))
  const check = async () => {
    if (busy) return
    setBusy(true)
    if (!await here()) { if (alive.current) setBusy(false); return }
    // The model answer to a Python task is the same every time.
    const got = await run(seed, text, step.inputs), want = model.current ?? await run(seed, step.solution, step.inputs)
    if (py && want.ok) model.current = want
    const extra = py && got.ok && step.probe ? { mine: await run(text, step.probe.code, step.inputs), want: await run(step.solution, step.probe.code, step.inputs) } : undefined
    if (!alive.current) return
    setBusy(false); setSeen(false)
    if (py && want.ok) {
      const v = gradePython(step, text, got, want, extra)
      if (text.trim()) onAnswer(v.ok, text)
      setOut({ v, said: got.out, aim: v.ok ? undefined : want.out, mine: got.ok ? got.images : undefined, goal: v.ok ? undefined : want.images }); return
    }
    if (!want.ok || !want.table) { setOut({ v: { ok: false, title: py ? 'Python is not ready' : 'The database is not ready', why: want.ok ? 'Try again.' : `${want.error.message} Try again, or reload the page. Your progress is saved.` } }); return }
    const v = grade(step, text, got, want.table, tables, lang)
    if (text.trim()) onAnswer(v.ok, text)
    setOut({ v, got: got.ok && got.table?.cols.length ? got.table : undefined, want: v.ok ? undefined : want.table })
  }
  const retry = () => { setSeen(true); document.querySelector<HTMLElement>('.cm-content')?.focus() }
  return <><Body step={step}>
    {!py && <Peek data={db.data} first={/from (\w+)/i.exec(step.solution)?.[1]} />}
    {step.inputs && <p className="typed">When your program asks, it gets: {step.inputs.map((x) => <code key={x}>{x}</code>)}</p>}
    {help > 0 && <div className="note"><strong>Hint</strong><p><Inline text={step.hint} /></p>{help > 1 && <><p>One way to write it. Try typing it yourself:</p><pre>{py || step.solution.includes('\n') ? step.solution : step.solution.replace(/ (FROM|JOIN|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT) /g, '\n$1 ')}</pre></>}</div>}
    <Editor key={reset.n} value={reset.value} onChange={(t) => { setText(t); if (out && !out.v.ok) setSeen(true) }} onRun={check} busy={busy} lang={lang} schema={tables} packages={packages} label={py ? 'Your code' : 'Your query'}
      onReset={() => { setReset({ n: reset.n + 1, value: step.start }); setText(step.start); setSeen(true) }} />
    {out && (out.said || out.aim || out.mine || out.goal) && <div className="compare" ref={box}>
      {(out.said || out.mine) && <div>{out.said && <Printed text={out.said} label="Your output" wide={wide(packages, out.said)} />}<Charts images={out.mine} label="Your chart" /></div>}
      {(out.aim || out.goal) && <div>{out.aim && <Printed text={out.aim} label="Expected output" wide={wide(packages, out.aim)} />}<Charts images={out.goal} label="Expected chart" /></div>}</div>}
    {out && (out.got || out.want) && <div className="compare" ref={box}>{out.got && <Result table={out.got} label="Your result" />}{out.want && <Result table={out.want} label="Expected result" />}</div>}
  </Body><Tray verdict={out && (!seen || out.v.ok) ? out.v : undefined} check={{ label: 'Continue', disabled: true, on: check }} onRetry={retry} onNext={onNext} nextLabel={nextLabel}><small>{busy ? 'Checking your code' : 'Press Run to check your code'}</small></Tray></>
}

/** The real tables, one tab each, so nobody has to guess a column name. */
export function Peek({ data, first }: { data: Db['data']; first?: string }) {
  const [tab, setTab] = useState(first && data[first] ? first : Object.keys(data)[0]), d = data[tab]
  return <div className="peek"><div role="tablist" aria-label="Tables you can use">{Object.keys(data).map((t) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div className="scroll" tabIndex={0}><table className="data"><thead><tr>{d.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{d.rows.map((r, n) => <tr key={n}>{r.map((v, i) => <td key={i} className={typeof v === 'number' ? 'num' : ''}>{v ?? <em>NULL</em>}</td>)}</tr>)}</tbody></table></div>{d.note && <p>{d.note}</p>}</div>
}

const SHAPE = `SELECT CASE n.nspname WHEN 'public' THEN '' ELSE n.nspname || '.' END || c.relname, a.attname, COALESCE(NULLIF(split_part(col_description(c.oid, a.attnum), '|', 1), ''), format_type(a.atttypid, a.atttypmod)), a.attnotnull::text,
  EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'p' AND a.attnum = ANY (k.conkey))::text,
  (SELECT f.relname FROM pg_constraint k JOIN pg_class f ON f.oid = k.confrelid WHERE k.conrelid = c.oid AND k.contype = 'f' AND a.attnum = ANY (k.conkey) LIMIT 1), c.relkind
  FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND c.relkind IN ('r', 'v', 'm', 'p') AND a.attnum > 0 AND NOT a.attisdropped ORDER BY c.oid, a.attnum`
/** Functions and triggers, for the picture of the database, without those that an extension brought. They have no columns, so they stay out of the editor's suggestions. */
const PARTS = `SELECT p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), 'f' FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  UNION ALL SELECT t.tgname, c.relname, p.proname, 't' FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid WHERE NOT t.tgisinternal ORDER BY 4, 1`

/** A build: the learner's SQL makes a database, and each requirement is tested on it. */
function Build({ step, onAnswer, onNext, nextLabel, stuck }: P<'build'>) {
  const { lang, py, run, packages, here } = useKit(step)
  const [said, setSaid] = useState<string>(), [drawn, setDrawn] = useState<RunImage[]>(), box = useRef<HTMLDivElement>(null)
  const [text, setText] = useState(step.start)
  const [reset, setReset] = useState(0)
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(0)
  const [out, setOut] = useState<Marked>()
  const [seen, setSeen] = useState(false)
  const [shape, setShape] = useState<Table['rows']>([]), [parts, setParts] = useState<Table['rows']>([])
  const alive = useRef(true), tables = useMemo(() => shape.reduce<Record<string, string[]>>((t, r) => ({ ...t, [r[0]!]: [...(t[r[0]!] ?? []), r[1]!] }), {}), [shape])
  const isOld = (t: string) => step.setup.includes(`TABLE ${t} `) || step.setup.includes(`VIEW ${t} `) || step.setup.includes(`FUNCTION ${t}(`) || step.setup.includes(`TRIGGER ${t}\n`) || step.setup.includes(`TRIGGER ${t} `)
  const look = async (sql: string) => {
    if (py) { if (sql.trim()) { const r = step.demo ? await run(`${step.setup}\n${sql}`, step.demo, step.inputs) : await run(step.setup, sql); if (alive.current) { setSaid(r.out); setDrawn(r.ok ? r.images : undefined) } } return }
    const r = await run(step.setup, `${sql}\n;${lang === 'mysql' ? RAW : ''}${SHAPE}`); if (alive.current && r.ok && r.table) setShape(r.table.rows)
    if (lang === 'postgres' && /create\s+(or\s+replace\s+)?(function|trigger)/i.test(step.setup + sql)) { const p = await run(step.setup, `${sql}\n;${PARTS}`); if (alive.current && p.ok && p.table) setParts(p.table.rows) } }
  useEffect(() => { alive.current = true; look(''); return () => { alive.current = false } }, [])
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest' }) }, [out])
  useStuck(stuck, () => setHelp((h) => Math.min(2, h + 1)))
  const check = async () => {
    if (busy) return
    setBusy(true)
    if (!await here()) { if (alive.current) setBusy(false); return }
    const m = await gradeBuild(step, text, run, tables, lang)
    if (!alive.current) return
    await look(text)
    if (!alive.current) return
    setBusy(false); setSeen(false); setOut(m)
    if (text.trim()) onAnswer(m.verdict.ok, text)
  }
  return <><Body step={step}>
    <ul className="checks" aria-label="What it needs">{step.checks.map((c, i) => <li key={c.label} className={!out ? '' : out.passed[i] ? 'good' : out.passed.length > i ? 'bad' : ''}><span className="dot">{out && out.passed.length > i && <Icon name={out.passed[i] ? 'check' : 'close'} size={14} />}</span>{c.label}</li>)}</ul>
    {help > 0 && <div className="note"><strong>Hint</strong><p><Inline text={step.hint} /></p>{help > 1 && <><p>One way to write it. Try typing it yourself:</p><pre>{step.solution}</pre></>}</div>}
    {py && step.setup.trim() && <details className="sofar"><summary>Your program so far</summary><pre className="code">{step.setup.trim()}</pre></details>}
    <Editor key={reset} value={step.start} onChange={(t) => { setText(t); if (out && !out.verdict.ok) setSeen(true) }} onRun={check} busy={busy} lang={lang} schema={tables} packages={packages} label="Your code"
      onReset={() => { setReset(reset + 1); setText(step.start); setSeen(true) }} />
    {(said || drawn) && <div className="compare" ref={box}>{said && <Printed text={said} label={step.demo ? 'Your program, tried out' : 'Your output'} wide={wide(packages, said)} />}{drawn && <div><Charts images={drawn} label="Your chart" /></div>}</div>}
    {shape.length > 0 && <section className="blueprint"><h2>Your database now</h2><div>{Object.keys(tables).sort((a, b) => +isOld(a) - +isOld(b)).map((t) => { const mine = shape.filter((r) => r[0] === t)
      return <article key={t} className={isOld(t) ? '' : 'new'}><b>{t}{mine[0][6] !== 'r' && <small> {mine[0][6] === 'm' ? 'materialized view' : 'view'}</small>}</b><ul>{mine.map((r) => <li key={r[1]}><span>{r[1]}</span><i>{r[5] ? `points at ${r[5]}` : r[4] === 'true' ? `${r[2]}, key` : `${r[2]}${r[3] === 'true' ? ', required' : ''}`}</i></li>)}</ul></article> })}{parts.map((p) => <article key={p.join()} className={isOld(p[0]!) ? '' : 'new'}><b>{p[0]}<small> {p[3] === 't' ? 'trigger' : 'function'}</small></b><ul>{(p[3] === 't' ? [['on', p[1]], ['calls', p[2]]] : [['takes', p[1] || 'nothing'], ['returns', p[2]]]).map(([a, x]) => <li key={a}><span>{a}</span><i>{x}</i></li>)}</ul></article>)}</div></section>}
  </Body><Tray verdict={out && (!seen || out.verdict.ok) ? out.verdict : undefined} check={{ label: 'Continue', disabled: true, on: check }} onRetry={() => { setSeen(true); document.querySelector<HTMLElement>('.cm-content')?.focus() }} onNext={onNext} nextLabel={nextLabel}><small>{busy ? py ? 'Testing your program' : 'Testing your database' : 'Press Run to build and test it'}</small></Tray></>
}
