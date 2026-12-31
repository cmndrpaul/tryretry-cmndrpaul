import { useEffect, useMemo, useRef, useState } from 'react'
import { files, hasFiles, mainFile, readFiles } from '../content/files.ts'
import { isPage, langs } from '../content/langs.ts'
import type { Reply, Step } from '../content/types.ts'
import { sameReply, statusText } from '../engine/grade-js.ts'
import { gather, explain, mark, runStep, type Done, type Mark } from '../engine/mark.ts'
import type { Verdict } from '../engine/grade.ts'
import { tools } from '../engine/lab.ts'
import { Icon, Inline, Printed, Rich } from './bits.tsx'
import { Editor } from './Editor.tsx'
import { modeOf } from './modes.ts'
import { Preview } from './Preview.tsx'
import { Body, Peek, Tray, useKit, useStuck, type StepProps } from './Step.tsx'
import './code.css'

type P<T extends Step['t']> = StepProps & { step: Extract<Step, { t: T }> }

/** Pages, JavaScript programs and servers. Loaded when a lesson needs it. */
export default function CodeStep(p: StepProps) {
  const { step } = p
  if (step.t === 'read') return <Example {...p} step={step} />
  if (step.t === 'write' || step.t === 'fix' || step.t === 'build') return <Work {...p} step={step} />
  return null
}
/** What a finished blank, order or output step looks like. */
export function Shown({ step, code }: { step: Step; code: string }) { const { lang } = useKit(step); return isPage(lang) ? <Preview step={step} code={code} lang={lang} runs={0} label="The page" /> : null }

/** The files of a step: what the learner writes, and what is only there to read. */
function useFiles(step: Step, start: string, solution = start) {
  const { lang } = useKit(step), main = mainFile(step as { file?: string; start?: string }, langs[lang].main)
  const first = useMemo(() => { const own = readFiles(start, main); for (const n of Object.keys(readFiles(solution, main))) own[n] ??= ''; if (Object.keys(own).length > 1 && !own[main]?.trim() && !readFiles(solution, main)[main]) delete own[main]; return own }, [step])
  const given = useMemo(() => Object.fromEntries(Object.entries(gather(step, '', lang).all).filter(([n, t]) => !(n in first) && t.trim())), [step])
  const [own, setOwn] = useState(first), [n, setN] = useState(0), names = Object.keys(own), many = hasFiles(start) || hasFiles(solution) || names.length > 1
  return { own, given, n, main: names[0], text: many ? files(own) : own[names[0]], change: (name: string, t: string) => setOwn((o) => ({ ...o, [name]: t })), reset: () => { setOwn(first); setN(n + 1) } }
}
type Desk = ReturnType<typeof useFiles>
function Desktop({ d, step, busy, onRun, onReset, label }: { d: Desk; step: Step; busy: boolean; onRun: () => void; onReset: () => void; label: string }) {
  const { lang } = useKit(step), [tab, setTab] = useState(d.main), names = [...Object.keys(d.own), ...Object.keys(d.given)], locked = tab in d.given
  return <Editor key={d.n} value={locked ? d.given[tab] : d.own[tab]} name={tab} mode={modeOf(tab)} locked={locked} onChange={(t) => d.change(tab, t)} onRun={onRun} busy={busy} lang={lang} schema={{}} label={names.length > 1 ? `${label}, ${tab}${locked ? ', for reading only' : ''}` : label}
    onReset={() => { setTab(d.main); onReset() }} tabs={names.length > 1 || tab !== langs[lang].main ? names.map((n) => ({ name: n, locked: n in d.given })) : undefined} onTab={setTab} />
}

function Example({ step, onNext, nextLabel }: P<'read'>) {
  const code = step.code
  return <><Body step={step} wide={!!code && isPage(useKit(step).lang)}><div className="prose"><Rich text={step.body} /></div>{code && <Try step={step} code={code} />}</Body><Tray onNext={onNext} nextLabel={nextLabel} /></>
}
function Try({ step, code }: { step: Step; code: string }) {
  const { lang, db: { seed, tables } } = useKit(step), d = useFiles(step, code)
  const [busy, setBusy] = useState(false), [runs, setRuns] = useState(0), [out, setOut] = useState<Done & { v?: Verdict }>()
  const go = async () => {
    if (isPage(lang)) { setRuns(runs + 1); return }
    if (busy) return
    setBusy(true); const r = await runStep(step, d.text, lang, tools, seed); setBusy(false)
    setOut({ ...r, v: r.error ? explain(r.error, step, d.text, lang, tables) : r.out || r.replies?.length ? undefined : { ok: false, title: 'Nothing was printed', why: 'It ran, but there is nothing to show. Add a `console.log(...)`.' } })
  }
  return <>
    <Desktop d={d} step={step} busy={busy} onRun={go} onReset={() => { d.reset(); setOut(undefined) }} label="Example code, you can edit it" />
    {isPage(lang) && <Preview step={step} code={d.text} lang={lang} runs={runs} />}
    {out && <Outcome done={out} step={step} code={d.text} />}
    {out?.v && <div className="note bad" role="status"><strong>{out.v.title}</strong><Rich text={out.v.why} /></div>}
  </>
}

/** What a program printed, and what a server answered. */
function Outcome({ done, want, step, code, title = 'Output' }: { done: Done; want?: Done; step: Step; code: string; title?: string }) {
  const { lang, db: { tables } } = useKit(step), crash = done.crash && explain(done.crash, step, code, lang, tables)
  return <>
    {done.replies && done.replies.length > 0 && <Replies mine={done.replies} want={want?.replies} />}
    {(done.out || want?.out) && !done.replies?.length && <div className="compare">{done.out && <Printed text={done.out} label={title} />}{want?.out && <Printed text={want.out} label="Expected output" />}</div>}
    {done.out && !!done.replies?.length && <Printed text={done.out} label="Printed on the server" />}
    {crash && done.replies?.some((r) => r.status === 500) && <div className="note bad"><strong>{crash.title}</strong><Rich text={crash.why} /></div>}
  </>
}
const pretty = (r: Reply) => { try { return JSON.stringify(JSON.parse(r.text), null, 2) } catch { return r.text } }
/** Short JSON stays on one line. */
const body = (r: Reply) => { const p = pretty(r); return p.length < 70 ? p.replace(/\n\s*/g, ' ') : p }
function Replies({ mine, want }: { mine: Reply[]; want?: Reply[] }) {
  return <section className="replies" aria-label="Requests and answers"><h2>Requests and answers</h2><ol>{mine.map((r, i) => {
    const [method, path] = r.send.split(' '), aim = want?.[i], off = aim && !sameReply(r, aim)
    return <li key={i} className={off ? 'bad' : ''}>
      <div><b>{method}</b><code>{path}</code><Status r={r} /></div>
      {r.sent && <p><small>Sent</small><code>{r.sent}</code></p>}
      {r.extra.map(([k, v]) => <p key={k}><small>{k}</small><code>{v}</code></p>)}
      {r.text ? <pre tabIndex={0}>{body(r)}</pre> : <p><small>No content</small></p>}
      {off && <><div className="aim"><span>Expected</span><Status r={aim} /></div>{aim.text ? <pre tabIndex={0}>{body(aim)}</pre> : <p><small>No content</small></p>}</>}
    </li> })}</ol></section>
}
const Status = ({ r }: { r: Reply }) => <span className={`status s${String(r.status)[0]}`}><b>{r.status}</b>{statusText(r.status) && <small>{statusText(r.status)}</small>}</span>

function Work({ step, onAnswer, onNext, nextLabel, stuck }: P<'write' | 'fix' | 'build'>) {
  const { lang, db } = useKit(step), page = isPage(lang), d = useFiles(step, step.start, step.solution)
  const [busy, setBusy] = useState(false), [help, setHelp] = useState(0), [runs, setRuns] = useState(0), [out, setOut] = useState<Mark>(), [seen, setSeen] = useState(false), [tried, setTried] = useState<Done>()
  const alive = useRef(true), box = useRef<HTMLDivElement>(null), checks = step.checks ?? []
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => { if (out) box.current?.scrollIntoView({ block: 'nearest' }) }, [out])
  useStuck(stuck, () => setHelp((h) => Math.min(2, h + 1)))
  const check = async () => {
    if (busy) return
    setBusy(true); setRuns(runs + 1)
    const text = d.text, m = await mark(step, text, lang, tools, db), more = step.t === 'build' && step.demo && !page && !m.mine?.error && m.mine ? await runStep(step, text, lang, tools, db.seed, { plain: true }) : undefined
    if (!alive.current) return
    setBusy(false); setSeen(false); setOut(m); setTried(more)
    if (Object.values(d.own).join('').trim()) onAnswer(m.verdict.ok, text)
  }
  const edit = () => { if (out && !out.verdict.ok) setSeen(true) }, desk: Desk = { ...d, change: (n, t) => { d.change(n, t); edit() } }
  const before = step.t === 'build' ? gather(step, '', lang).setup[d.main]?.trim() : ''
  const bad = out && !out.verdict.ok
  return <><Body step={step} wide={page}>
    <div className="desk">
      {lang === 'api' && Object.keys(db.data).length > 0 && <Peek data={db.data} first={/from (\w+)/i.exec(step.solution)?.[1]} />}
      {checks.length > 0 && <ul className="checks" aria-label="What it needs">{checks.map((c, i) => { const s = !out ? undefined : out.passed[i]; return <li key={c.label} className={s === undefined ? '' : s ? 'good' : 'bad'}><span className="dot">{s !== undefined && <Icon name={s ? 'check' : 'close'} size={14} />}</span><span>{c.label}{s !== undefined && <span className="sr">{s ? ', done' : ', not yet'}</span>}</span></li> })}</ul>}
      {step.inputs && <p className="typed">When your program asks, it gets: {step.inputs.map((x) => <code key={x}>{x}</code>)}</p>}
      {help > 0 && <div className="note"><strong>Hint</strong><p><Inline text={step.hint} /></p>{help > 1 && <><p>One way to write it. Try typing it yourself:</p><pre>{changed(step.solution)}</pre></>}</div>}
      {before && <details className="sofar"><summary>{page ? `${d.main} so far` : 'Your program so far'}</summary><pre className="code">{before}</pre></details>}
      <Desktop d={desk} step={step} busy={busy} onRun={check} onReset={() => { d.reset(); setSeen(true) }} label="Your code" />
    </div>
    {page && <Preview step={step} code={d.text} lang={lang} runs={runs} goal={step.solution} />}
    {!page && out?.mine && <div ref={box}><Outcome done={tried && !tried.error ? tried : out.mine} want={bad ? out.want : undefined} step={step} code={d.text} title={tried ? 'Your program, tried out' : 'Your output'} /></div>}
  </Body><Tray verdict={out && (!seen || out.verdict.ok) ? out.verdict : undefined} check={{ label: 'Continue', disabled: true, on: check }} onRetry={() => { setSeen(true); document.querySelector<HTMLElement>('.cm-content')?.focus() }} onNext={onNext} nextLabel={nextLabel}><small role="status">{busy ? 'Checking your code' : 'Press Run to check your code'}</small></Tray></>
}
const changed = (t: string) => (hasFiles(t) && Object.keys(readFiles(t, '')).length === 1 ? Object.values(readFiles(t, ''))[0] : t)
