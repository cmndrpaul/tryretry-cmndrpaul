import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CodeStep, Option, Step } from '../content/types.ts'
import { seed, tables } from '../content/sql-1/schema.ts'
import { run } from '../engine/client.ts'
import { explainError, grade, type Verdict } from '../engine/grade.ts'
import type { Table } from '../engine/run.ts'
import { Art, Inline, Result, Rich } from './bits.tsx'
import { Editor } from './Editor.tsx'

type Props = { id: string; step: Step; onAnswer: (ok: boolean) => void; next: ReactNode }

/** Same shuffle every time for the same question, so options do not jump around. */
function shuffled<T>(items: T[], key: string): T[] {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) + i; const j = (h >>> 0) % (i + 1);[a[i], a[j]] = [a[j], a[i]] }
  return a
}

function Feedback({ v, children }: { v: Verdict; children?: ReactNode }) {
  return <div className={`feedback ${v.ok ? 'good' : 'bad'}`} role="status">
    <span className="face" aria-hidden="true">{v.ok ? '(^_^)' : '(o_o)'}</span>
    <div><strong>{v.title}</strong><Rich text={v.why} />{children}</div>
  </div>
}

export function StepView(p: Props) {
  const { step } = p
  if (step.t === 'read') return <Read {...p} step={step} />
  if (step.t === 'choice' || step.t === 'output') return <Choice {...p} step={step} />
  if (step.t === 'blank') return <Blank {...p} step={step} />
  if (step.t === 'order') return <Order {...p} step={step} />
  return <Code {...p} step={step} />
}

function Read({ step, next }: Props & { step: Extract<Step, { t: 'read' }> }) {
  return <div className={step.code ? 'split' : 'single'}>
    <section className="prose"><h1>{step.title}</h1><Rich text={step.body} />{step.art && <Art className="boxed">{step.art}</Art>}{!step.code && <div className="actions">{next}</div>}</section>
    {step.code && <section><Sandbox code={step.code} /><div className="actions">{next}</div></section>}
  </div>
}

function Sandbox({ code }: { code: string }) {
  const [text, setText] = useState(code)
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState<{ table?: Table; v?: Verdict }>({})
  const go = async () => {
    if (busy) return
    setBusy(true)
    const r = await run(seed, text)
    setBusy(false)
    if (!r.ok) setOut({ v: explainError(r.error, text, tables) })
    else setOut(r.table?.cols.length ? { table: r.table } : { v: { ok: false, title: 'No result came back', why: 'That ran, but there are no rows to show. Try a SELECT.' } })
  }
  return <>
    <Editor value={code} onChange={setText} onRun={go} schema={tables} label="Example query, you can edit it" />
    <div className="actions"><button className="btn" onClick={go} disabled={busy}>{busy ? 'Running...' : 'Run'}</button><small>Change it and run it again. Nothing can break.</small></div>
    {out.table && <Result table={out.table} label="Result" />}
    {out.v && <Feedback v={out.v} />}
  </>
}

function Choice({ id, step, onAnswer, next }: Props & { step: Extract<Step, { t: 'choice' | 'output' }> }) {
  const options = useMemo(() => shuffled(step.options, id), [step, id])
  const [picked, setPicked] = useState<Option[]>([])
  const done = picked.some((o) => o.ok)
  return <div className="single">
    <h1><Inline text={step.q} /></h1>
    {step.code && <pre className="code"><code>{step.code}</code></pre>}
    <ul className="options">{options.map((o, i) => {
      const seen = picked.includes(o)
      return <li key={i} className={seen ? (o.ok ? 'good' : 'bad') : ''}>
        <button disabled={done || seen} onClick={() => { setPicked([...picked, o]); onAnswer(!!o.ok) }}>
          <span aria-hidden="true">{seen ? (o.ok ? '[x]' : '[!]') : '[ ]'}</span><span><Inline text={o.text} /></span></button>
        {(seen || done) && <p role={seen ? 'status' : undefined}>{seen && !o.ok && <strong>Not this one. </strong>}<Inline text={o.why} /></p>}
      </li>
    })}</ul>
    <div className="actions">{done ? next : picked.length > 0 && <small>Pick again. You have unlimited tries.</small>}</div>
  </div>
}

function Blank({ id, step, onAnswer, next }: Props & { step: Extract<Step, { t: 'blank' }> }) {
  const sets = useMemo(() => step.blanks.map((b, i) => shuffled(b, id + i)), [step, id])
  const [fill, setFill] = useState<(Option | undefined)[]>(step.blanks.map(() => undefined))
  const [checked, setChecked] = useState(false)
  const done = checked && fill.every((o) => o?.ok)
  const parts = step.code.split('___')
  return <div className="single">
    <h1><Inline text={step.q} /></h1>
    <pre className="code"><code>{parts.map((t, i) => <span key={i}>{t}{i < parts.length - 1 && <mark className={checked ? (fill[i]?.ok ? 'good' : 'bad') : ''}>{fill[i]?.text ?? '____'}</mark>}</span>)}</code></pre>
    {sets.map((set, i) => <div className="chips" key={i} role="group" aria-label={`Blank ${i + 1}`}>
      {sets.length > 1 && <small>Blank {i + 1}</small>}
      {set.map((o) => <button key={o.text} aria-pressed={fill[i] === o} disabled={done} onClick={() => { setFill(fill.map((f, j) => (j === i ? o : f))); setChecked(false) }}>{o.text}</button>)}
    </div>)}
    {checked && (done ? <Feedback v={{ ok: true, title: 'Correct', why: step.done }} /> :
      fill.map((o, i) => o && !o.ok && <Feedback key={i} v={{ ok: false, title: `\`${o.text}\` does not fit here`.replace(/`/g, ''), why: o.why }} />))}
    <div className="actions">{done ? next : <button className="btn" disabled={checked || fill.some((f) => !f)} onClick={() => { setChecked(true); onAnswer(fill.every((o) => o!.ok)) }}>Check</button>}{checked && !done && <small>Change your pick, then check again.</small>}</div>
  </div>
}

function Order({ id, step, onAnswer, next }: Props & { step: Extract<Step, { t: 'order' }> }) {
  const [lines, setLines] = useState(() => { const s = shuffled(step.lines, id); return s.every((l, i) => l === step.lines[i]) ? [...s].reverse() : s })
  const [v, setV] = useState<Verdict>()
  const move = (i: number, d: number) => {
    const a = [...lines];[a[i], a[i + d]] = [a[i + d], a[i]]
    setLines(a); setV(undefined)
  }
  const check = () => {
    const i = lines.findIndex((l, k) => l !== step.lines[k])
    onAnswer(i < 0)
    setV(i < 0 ? { ok: true, title: 'Correct', why: step.done } : { ok: false, title: `Line ${i + 1} is the first one out of place`, why: `\`${lines[i].code}\` does not go there yet. ${step.lines[i].why}` })
  }
  return <div className="single">
    <h1><Inline text={step.q} /></h1>
    <ol className="sorter">{lines.map((l, i) => <li key={l.code}>
      <code>{l.code}</code>
      <button aria-label={`Move ${l.code} up`} disabled={i === 0 || v?.ok} onClick={() => move(i, -1)}>[^]</button>
      <button aria-label={`Move ${l.code} down`} disabled={i === lines.length - 1 || v?.ok} onClick={() => move(i, 1)}>[v]</button>
    </li>)}</ol>
    {v && <Feedback v={v} />}
    <div className="actions">{v?.ok ? next : <button className="btn" disabled={!!v} onClick={check}>Check</button>}{v && !v.ok && <small>Move a line, then check again.</small>}</div>
  </div>
}

function Code({ step, onAnswer, next }: Props & { step: CodeStep }) {
  const [text, setText] = useState(step.start)
  const [reset, setReset] = useState({ n: 0, value: step.start })
  const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0)
  const [hint, setHint] = useState(false)
  const [answer, setAnswer] = useState(false)
  const [out, setOut] = useState<{ v: Verdict; got?: Table; want?: Table }>()
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const check = async () => {
    if (busy) return
    setBusy(true)
    const [got, want] = [await run(seed, text), await run(seed, step.solution)]
    if (!alive.current) return
    setBusy(false)
    if (!want.ok || !want.table) { setOut({ v: { ok: false, title: 'The database is not ready', why: want.ok ? 'Try again.' : `${want.error.message} Try again, or reload the page. Your progress is saved.` } }); return }
    const v = grade(step, text, got, want.table, tables)
    // Checking an empty editor is not a wrong answer.
    if (text.trim()) { setTries(tries + 1); onAnswer(v.ok) }
    setOut({ v, got: got.ok && got.table?.cols.length ? got.table : undefined, want: v.ok ? undefined : want.table })
  }
  const put = (value: string) => { setReset({ n: reset.n + 1, value }); setText(value) }
  return <div className="split">
    <section className="prose">
      <h1><Inline text={step.q} /></h1>
      <Schema />
      {hint && <p className="hint"><strong>Hint.</strong> <Inline text={step.hint} /></p>}
      {answer && <><p>One way to write it. Read it, then try typing it yourself:</p><pre className="code"><code>{step.solution.replace(/ (FROM|WHERE|ORDER BY|LIMIT) /g, '\n$1 ')}</code></pre></>}
    </section>
    <section>
      <Editor key={reset.n} value={reset.value} onChange={setText} onRun={check} schema={tables} label="Your query" />
      <div className="actions">
        <button className={out?.v.ok ? 'btn quiet' : 'btn'} onClick={check} disabled={busy}>{busy ? 'Running...' : 'Run and check'}</button>
        {out?.v.ok ? next : <>
          <button className="btn quiet" onClick={() => put(step.start)}>Start over</button>
          {!hint && <button className="btn quiet" onClick={() => setHint(true)}>Hint</button>}
          {tries >= 2 && !answer && <button className="btn quiet" onClick={() => setAnswer(true)}>Show an answer</button>}
        </>}
      </div>
      {out && <Feedback v={out.v} />}
      {out && (out.got || out.want) && <div className="compare">{out.got && <Result table={out.got} label="Your result" />}{out.want && <Result table={out.want} label="Expected result" />}</div>}
    </section>
  </div>
}

function Schema() {
  return <details className="schema" open><summary>Tables you can use</summary>
    <ul>{Object.entries(tables).map(([t, cols]) => <li key={t}><b>{t}</b><span>{cols.join(', ')}</span></li>)}</ul></details>
}
