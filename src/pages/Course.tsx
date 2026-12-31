import { courses } from '../content/catalog.ts'
import { courseProgress, useProgress } from '../lib/progress.ts'
import { Bar } from '../ui/bits.tsx'

export function CoursePage({ id }: { id: string }) {
  const p = useProgress(), course = courses[id], c = courseProgress(p, id)
  return <div className="wrap course">
    <header>
      <div><h1>{course.title}</h1><p>{course.blurb}</p></div>
      <aside><p><Bar done={c.done} total={c.total} /> {c.done} of {c.total}</p>
        <a className="btn" href={c.next ? `#${c.next.id}` : '#certificates'}>{!c.next ? 'See your certificate' : c.done ? 'Continue' : 'Start lesson 1'}</a></aside>
    </header>
    <div className="units">{course.units.map((u) => <section key={u.title}>
      <h2>{u.title}</h2>
      <ol className="lessons">{u.lessons.map((l) => <li key={l.id}><a href={`#${l.id}`} className={p.lessons[l.id] ? 'done' : l === c.next ? 'next' : ''}>
        <span aria-label={p.lessons[l.id] ? 'Done' : 'Not done'}>{p.lessons[l.id] ? '[x]' : l === c.next ? '[>]' : '[ ]'}</span>
        <span><b>{l.title}</b><small>{l.summary}</small></span><i>{l.steps.length} steps</i></a></li>)}</ol>
    </section>)}</div>
  </div>
}
