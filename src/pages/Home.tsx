import { useEffect, useRef, useState } from 'react'
import { careers, courses, languages, levels } from '../content/catalog.ts'
import { drawCert } from '../lib/cert.ts'
import { courseProgress, useProgress } from '../lib/progress.ts'
import { Bar, Icon, Inline } from '../ui/bits.tsx'
import { Shelf } from '../ui/Shelf.tsx'

export function Home() {
  const p = useProgress(), c = courseProgress(p, 'sql-1'), started = c.done > 0 || !!p.last
  return <main>
    <section className="wrap hero">
      <div><h1>Learn to code by trying things</h1>
        <p>Free courses where you build real things. Get it wrong as often as you like: every mistake is explained.</p>
        <div className="actions"><a className="btn big" href={c.next ? `#${c.next.id}` : '#certificates'}>{!c.next ? 'See your certificate' : started ? 'Continue learning' : 'Start with SQL'}</a><a className="link" href="#course-sql-1">See all lessons</a></div>
        {started && <p className="where"><Bar done={c.done} total={c.total} /><span>{c.done} of {c.total} lessons done</span></p>}
      </div><Shelf />
    </section>
    <Mistake />
    <section className="wrap langs"><h2>Every course ends with something you built</h2>
      <div>{languages.map((l) => <article key={l.id}><h3>{l.name}</h3><ol>{levels.map((lv, i) => {
        const id = `${l.id}-${i + 1}`, inner = <><b>{lv}</b><span>{l.topics[i]}</span><em>Build: {l.builds[i][0].toLowerCase() + l.builds[i].slice(1)}</em></>
        return <li key={lv}>{courses[id] ? <a href={`#course-${id}`}>{inner}<Icon name="right" size={18} /></a> : <div>{inner}</div>}</li>
      })}</ol></article>)}</div>
      <p>Introduction to SQL is open now. The outlined courses are being written, and the build at the end of each is already chosen.</p>
    </section>
    <section className="jobs"><div className="wrap"><h2>Heading for a job? Follow its path</h2>
      <p>Paths share courses. Finish Introduction to SQL once and it counts in all three.</p>
      {careers.map((k) => <article key={k.id}><div><h3>{k.name}</h3><p>{k.does}</p></div>
        <ol>{k.path.map((s) => <li key={s.title} className={s.course ? 'open' : ''}>{s.course ? <a href={`#course-${s.course}`}>{s.title}</a> : <span>{s.title}</span>}</li>)}</ol></article>)}
    </div></section>
    <section className="wrap proof"><div><h2>Leave with proof, and with the work itself</h2><p>In Introduction to SQL you design and build a library database. Download it as a file, together with a certificate in your name.</p><a className="btn" href="#certificates">Your certificates</a></div><Sample /></section>
  </main>
}

const tries = [
  { text: "WHERE city = 'Cebu City'", ok: true, why: 'Right. Text values go in single quotes.' },
  { text: 'WHERE city = "Cebu City"', why: 'Double quotes mean a column name, so the database looks for a column called Cebu City. Text needs single quotes.' },
  { text: "WHERE city = 'cebu city'", why: 'It runs, but finds nobody. The table says `Cebu City`, and capital letters count.' },
]
function Mistake() {
  const [at, setAt] = useState(1), t = tries[at]
  return <section className="wrap mistake"><div><h2>Pick a wrong one on purpose</h2><p>You learn more from a mistake when someone tells you what happened. That is how every exercise here works, with no lives to lose.</p></div>
    <div><p>Which line finds customers in Cebu City?</p>{tries.map((x, i) => <button key={x.text} aria-pressed={i === at} className={i === at ? (x.ok ? 'good' : 'bad') : ''} onClick={() => setAt(i)}><code>{x.text}</code></button>)}
      <div className={`note ${t.ok ? 'good' : 'bad'}`} role="status"><Icon name={t.ok ? 'check' : 'close'} /><span><Inline text={t.why} /></span></div></div></section>
}

function Sample() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    drawCert({ id: 'SAMPLE', course: 'sql-1', name: 'Your Name Here', date: '' }).then((cv) => { if (live) box.current?.replaceChildren(cv) })
    return () => { live = false }
  }, [])
  return <div className="paper" ref={box} role="img" aria-label="Sample certificate for Introduction to SQL" />
}
