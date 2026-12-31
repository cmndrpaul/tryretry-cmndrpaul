import { careers, courses, languages, levels } from '../content/catalog.ts'
import { courseProgress, useProgress } from '../lib/progress.ts'
import { Art, Bar } from '../ui/bits.tsx'
import { Database } from '../ui/Database.tsx'

export function Home() {
  const p = useProgress()
  const c = courseProgress(p, 'sql-1')
  const started = c.done > 0 || !!p.last
  const go = c.next ? `#${c.next.id}` : '#certificates'
  return <>
    <section className="hero"><div className="wrap">
      <div>
        <h1>Learn to code by writing code</h1>
        <p>Free courses from beginner to expert. Try as often as you like. When an answer is wrong, you find out why.</p>
        <div className="actions"><a className="btn" href={go}>{!c.next ? 'See your certificate' : started ? 'Continue learning' : 'Start with SQL'}</a><a className="btn quiet" href="#course-sql-1">See the lessons</a></div>
        <p className="now"><span>{courses['sql-1'].title}</span><Bar done={c.done} total={c.total} cells={16} /><span>{c.done}/{c.total}</span></p>
      </div>
      <Database />
    </div></section>

    <section className="wrap" id="languages">
      <h2>Pick a language</h2>
      <div className="matrix">{languages.map((l) => <div className="lang" key={l.id}>
        <header><Art>{l.art}</Art><h3>{l.name}</h3></header>
        <ol>{levels.map((lv, i) => {
          const id = `${l.id}-${i + 1}`, open = courses[id]
          const inner = <><b>{lv}</b><span>{l.topics[i]}</span></>
          return <li key={lv}>{open ? <a href={`#course-${id}`}>{inner}<i>{courseProgress(p, id).done}/{courseProgress(p, id).total} lessons</i></a> : <div>{inner}<i>Planned</i></div>}</li>
        })}</ol>
      </div>)}</div>
    </section>

    <section className="wrap" id="careers">
      <h2>Or train for a job</h2>
      <div className="careers">{careers.map((k) => <article key={k.id}>
        <h3>{k.name}</h3><p>{k.does}</p>
        <ol className="tree">{k.path.map((s, i) => <li key={s.title}><span aria-hidden="true">{i === k.path.length - 1 ? '`-- ' : '|-- '}</span>{s.course ? <a href={`#course-${s.course}`}>{s.title}</a> : s.title}{s.course && <i>open now</i>}</li>)}</ol>
      </article>)}</div>
      <p className="note">Courses count everywhere. Finish Introduction to SQL once and it is done in all three job paths.</p>
    </section>
  </>
}
