import { useEffect, useRef, useState } from 'react'
import { readFiles, type Files } from '../content/files.ts'
import type { Step } from '../content/types.ts'
import type { Verdict } from '../engine/grade.ts'
import { explain, gather } from '../engine/mark.ts'
import type { FromFrame } from '../engine/web/frame.ts'
import { openFrame, readyPage, type Open } from '../engine/web/page.ts'
import { Icon, Rich } from './bits.tsx'

type Props = { step: Step; code: string; lang: 'web' | 'react'; /** Counts presses of Run. */ runs: number; /** The model answer, to compare with. */ goal?: string; label?: string }
const PHONE = 375, COMPUTER = 1280

/** The learner's page, live and at any width. It runs in a frame that cannot reach this app. */
export function Preview({ step, code, lang, runs, goal, label = 'Your page' }: Props) {
  const box = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), now = useRef<Open>(undefined), saved = useRef<Record<string, string>>({}), turn = useRef(0)
  const [room, setRoom] = useState(0), [size, setSize] = useState<number>(), [tall, setTall] = useState(140), [aim, setAim] = useState(false)
  const [logs, setLogs] = useState<{ t: string; bad?: boolean }[]>([]), [note, setNote] = useState<Verdict>(), [said, setSaid] = useState('')
  const width = size ?? (room || PHONE), scale = Math.min(1, (room || width) / width), text = aim ? goal! : code

  useEffect(() => { const o = new ResizeObserver(([e]) => setRoom(Math.floor(e.contentRect.width))); o.observe(box.current!); return () => o.disconnect() }, [])
  const show = async (asked: boolean) => {
    const mine = ++turn.current, all: Files = gather(step, text, lang).all, r = await readyPage({ files: all, lang, server: step.server, inputs: step.inputs, demo: step.t === 'build' && lang === 'react' ? step.demo : undefined }, saved.current)
    if (mine !== turn.current || !stage.current) return
    if ('error' in r) { if (asked) { setNote(explain(r.error, step, text, lang)); setSaid('The page could not be shown') } return }
    // Before anything is written, an error would only blame the learner for the empty editor.
    const blank = goal !== undefined && !aim && !Object.values(readFiles(text, 'main')).join('').trim()
    const lines: typeof logs = []; let first: Verdict | undefined, ready = false
    const late = setTimeout(() => { if (!ready) { next.close(); if (mine === turn.current) setNote(explain({ code: 'TIMEOUT', message: '' }, step, text, lang)) } }, 6000)
    const next: Open = openFrame(r.srcdoc, (m: FromFrame) => {
      if (mine !== turn.current) { if (next !== now.current) { clearTimeout(late); next.close() } return }
      if ('log' in m) { lines.push({ t: m.log, bad: m.bad }); if (ready) setLogs([...lines]) }
      else if ('error' in m) { if (blank) return; first ??= explain(m.error, step, text, lang); if (ready) setNote(first) }
      else if ('saved' in m) saved.current = m.saved
      else if ('left' in m) setNote(m.left === 'form' ? { ok: false, title: 'The form was sent', why: 'A real page would load again here, and lose what it shows. To handle the form yourself, listen for `submit` and call `event.preventDefault()`.' } : { ok: false, title: 'The link works', why: `It leads to \`${m.left}\`. The preview stays on your page.` })
      else if ('gone' in m) { clearTimeout(late); setNote(explain({ code: 'LEFT', message: '' }, step, text, lang)) }
      else if ('height' in m) setTall(m.height)
      else if ('ready' in m) {
        clearTimeout(late); ready = true
        // The old page stays until the new one is drawn, so nothing flickers.
        now.current?.close(); now.current = next; next.el.classList.add('on')
        setTall(m.ready.height); setLogs([...lines])
        setNote(first ?? (!blank && m.ready.noApp && !m.ready.text.trim() ? explain({ code: 'NOROOT', message: '' }, step, text, lang) : undefined))
        if (asked) setSaid(`The preview was updated${lines.length ? `, with ${lines.length} console ${lines.length === 1 ? 'line' : 'lines'}` : ''}`)
      }
    }, (el) => { el.title = `Preview: ${aim ? 'the goal' : label.toLowerCase()}`; stage.current!.append(el) })
  }
  const last = useRef({ runs, aim })
  useEffect(() => {
    const asked = last.current.runs !== runs, at = !now.current || asked || last.current.aim !== aim ? 0 : 700
    last.current = { runs, aim }
    if (asked) setSaid('')
    const t = setTimeout(() => show(asked || !now.current), at); return () => clearTimeout(t)
  }, [text, runs, aim])
  useEffect(() => () => { turn.current++; stage.current?.querySelectorAll('iframe').forEach((e) => e.remove()); now.current?.close() }, [])

  const high = Math.min(Math.max(tall, 120), width >= 900 ? 800 : 560)
  return <section className="preview" aria-label="Preview">
    <header>
      {goal !== undefined ? <div role="group" aria-label="What to show">{[label, 'The goal'].map((t, i) => <button key={t} aria-pressed={aim === !!i} onClick={() => setAim(!!i)}>{t}</button>)}</div> : <b>{label}</b>}
      <div role="group" aria-label="Screen size"><button aria-pressed={size === PHONE} onClick={() => setSize(size === PHONE ? undefined : PHONE)}>Phone</button><button aria-pressed={size === COMPUTER} onClick={() => setSize(size === COMPUTER ? undefined : COMPUTER)}>Computer</button></div>
      <button className="again" aria-label="Load the page again" title="Load the page again" onClick={() => show(true)}><Icon name="reset" size={17} /></button>
    </header>
    {note && <div className="note bad"><strong>{note.title}</strong><Rich text={note.why} /></div>}
    <div className="screen" ref={box} style={{ height: Math.ceil(high * scale) }}><div ref={stage} style={{ width, height: high, transform: scale < 1 ? `scale(${scale})` : undefined, marginInline: scale < 1 ? undefined : 'auto' }} /></div>
    <label className="ruler"><span className="sr">Width of the page in pixels</span><input type="range" min={320} max={COMPUTER} step={5} value={width} onChange={(e) => setSize(+e.target.value)} /><output>{width} px{scale < 1 ? `, shown at ${Math.round(scale * 100)}%` : ''}</output></label>
    {logs.length > 0 && <figure className="result printed"><figcaption>Console</figcaption><pre tabIndex={0}>{logs.slice(-200).map((l, i) => <span key={i} className={l.bad ? 'warn' : ''}>{l.t}{'\n'}</span>)}</pre></figure>}
    <span className="sr" role="status">{said}</span>
  </section>
}
