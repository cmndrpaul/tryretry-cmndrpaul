import { useEffect, useState } from 'react'
import { findLesson, lessonsOf, stepId } from '../content/catalog.ts'
import { langOf } from '../content/langs.ts'
import { useCourse } from '../content/load.ts'
import type { Course } from '../content/types.ts'
import { boot } from '../engine/client.ts'
import { answer, finishLesson, getProgress, missing, saveWork, useProgress, visit } from '../lib/progress.ts'
import { Bar, Empty, Icon } from '../ui/bits.tsx'
import { Locked } from '../ui/Cards.tsx'
import { TakeHome } from '../ui/TakeHome.tsx'
import { Player } from '../ui/Player.tsx'

export function LessonPage({ id }: { id: string }) {
  // Checked once, when the page opens, so a lesson never closes while somebody is in it.
  const { course } = findLesson(id)!, [open] = useState(() => !missing(getProgress(), course.id).length)
  return open ? <Ready id={id} /> : <main className="wrap empty"><Empty page icon="lock" title={`${course.title} is still locked`} text=""><Locked id={course.id} /></Empty></main>
}
function Ready({ id }: { id: string }) {
  const { course: info, lesson } = findLesson(id)!, name = info.id, lang = langOf(info, lesson), course = useCourse(name)
  useEffect(() => { boot(lang) }, [])
  return isCourse(course) ? <Open id={id} course={course} /> : <Waiting close={`#course-${name}`} error={course} />
}
const isCourse = (c?: Course | Error): c is Course => !!c && !(c instanceof Error)
/** Shown for a moment while the lessons of a course load, or longer when they cannot. */
export function Waiting({ close, error }: { close: string; error?: Course | Error }) {
  return <main className="wrap empty">{error ? <Empty page icon="book" title="This course did not load" text="Check your internet connection, then try again. Your progress is saved."><div className="actions"><button className="btn" onClick={() => location.reload()}>Try again</button><a className="link" href={close}>Go back</a></div></Empty> : <span className="sr" role="status">Loading the lesson</span>}</main>
}
function Open({ id, course }: { id: string; course: Course }) {
  const { index } = findLesson(id)!, lesson = lessonsOf(course)[index]
  const [i, setI] = useState(() => { const l = getProgress().at[course.id]; return l?.lesson === id && l.step < lesson.steps.length && !getProgress().lessons[id] ? l.step : 0 })
  const [end, setEnd] = useState(false)
  const p = useProgress()
  useEffect(() => { if (!end) visit(course.id, id, i) }, [id, i, end])
  const all = lessonsOf(course), after = all[index + 1], last = i === lesson.steps.length - 1
  const ok = (k: number) => lesson.steps[k].t === 'read' || !!p.steps[stepId(lesson, k)]?.ok
  // Finishing needs every question answered correctly.
  const open = lesson.steps.findIndex((_, k) => !ok(k))
  const next = () => {
    if (!last) return setI(i + 1)
    if (open >= 0) return setI(open)
    finishLesson(id); setEnd(true)
  }
  if (end) {
    const done = all.filter((l) => p.lessons[l.id]).length, complete = done === all.length
    const asked = lesson.steps.map((s, k) => ({ s, r: p.steps[stepId(lesson, k)] })).filter((x) => x.s.t !== 'read')
    const first = asked.filter((x) => x.r?.tries === 1).length
    return <main className="player finish"><div className="stage"><div>
      <span className="seal"><Icon name="check" size={52} /></span>
      <h1>{lesson.project ? 'Project finished' : `You finished ${lesson.title}`}</h1>
      <p>{first === asked.length ? `All ${asked.length} questions right on the first try.` : `${first} of ${asked.length} right on the first try. The others are waiting in Review.`}</p>
      {lesson.file && <TakeHome lesson={lesson} />}
      <p className="where"><Bar done={done} total={all.length} /><span>{done} of {all.length} lessons in {course.title}</span></p>
      {!complete && after && <a className="upnext" href={`#${after.id}`}><span>Up next</span><b>{after.title}</b><small>{after.summary}</small></a>}
    </div></div><div className="tray"><div>{complete ? <a className="btn big" href="#certificates">Get your certificate</a> : after ? <a className="btn big" href={`#${after.id}`}>Start next lesson</a> : <a className="btn big" href={`#course-${course.id}`}>Finish the other lessons</a>}<a className="link" href={`#course-${course.id}`}>All lessons</a></div></div></main>
  }
  return <Player title={lesson.title} close={`#course-${course.id}`} xp={p.xp} at={i} total={lesson.steps.length} id={stepId(lesson, i)} step={lesson.steps[i]}
    onAnswer={(right, sql) => { answer(stepId(lesson, i), right); if (right && sql && lesson.file) saveWork(stepId(lesson, i), sql) }} onNext={next} nextLabel={last && open < 0 ? 'Finish lesson' : last ? 'Go to the question you missed' : 'Continue'}
    onBack={i ? () => setI(i - 1) : undefined} onForward={!last && ok(i) ? () => setI(i + 1) : undefined} />
}
