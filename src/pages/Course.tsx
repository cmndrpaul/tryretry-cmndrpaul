import { courses } from '../content/catalog.ts'
import { courseProgress, startCourse, useProgress } from '../lib/progress.ts'
import { Bar, Icon } from '../ui/bits.tsx'

export function CoursePage({ id }: { id: string }) {
  const p = useProgress(), course = courses[id], c = courseProgress(p, id)
  const steps = course.units.flatMap((u) => u.lessons).flatMap((l) => l.steps)
  let n = 0
  return <main className="wrap course">
    <aside><div>
      <h1>{course.title}</h1><p>{course.blurb}</p>
      <ul>{course.outcomes.map((o) => <li key={o}><Icon name="check" size={18} />{o}</li>)}</ul>
      <p className="where"><Bar done={c.done} total={c.total} /><span>{c.done} of {c.total} lessons</span></p>
      <a className="btn" onClick={() => startCourse(id)} href={c.next ? `#${c.next.id}` : '#certificates'}>{!c.next ? 'See your certificate' : c.done ? 'Continue' : 'Start lesson 1'}</a>
      <small>{steps.filter((s) => s.t !== 'read').length} exercises, {steps.filter((s) => s.t === 'write' || s.t === 'fix' || s.t === 'build').length} of them written by you and run {{ postgres: 'on a real PostgreSQL database', mysql: 'on a practice database that behaves like MySQL', python: 'with real Python' }[course.lang]}</small></div></aside>
    <div>{course.units.map((u) => <section key={u.title}><h2>{u.title}</h2>
      <ol className="path">{u.lessons.map((l) => { if (!l.project) n++; const done = !!p.lessons[l.id]
        return <li key={l.id} className={done ? 'done' : l === c.next ? 'next' : ''}><a href={`#${l.id}`}><span className="node">{done ? <Icon name="check" size={18} /> : l.project ? <Icon name="up" size={18} /> : n}</span>
          <span><b>{l.title}</b><small>{l.summary}</small></span><i>{done ? 'Done' : `${l.steps.length} steps`}</i></a></li> })}</ol></section>)}</div>
  </main>
}
