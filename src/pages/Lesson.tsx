import { useEffect, useRef, useState } from 'react'
import { findLesson, lessonsOf, stepId } from '../content/catalog.ts'
import { boot } from '../engine/client.ts'
import { answer, finishLesson, getProgress, useProgress, visit } from '../lib/progress.ts'
import { Art, Bar } from '../ui/bits.tsx'
import { StepView } from '../ui/Step.tsx'

export function LessonPage({ id }: { id: string }) {
  const { course, lesson, index } = findLesson(id)!
  const [i, setI] = useState(() => { const l = getProgress().last; return l?.lesson === id && l.step < lesson.steps.length && !getProgress().lessons[id] ? l.step : 0 })
  const [end, setEnd] = useState(false)
  const top = useRef<HTMLElement>(null)
  const p = useProgress()
  useEffect(() => { boot() }, [])
  useEffect(() => { if (!end) visit(id, i); scrollTo(0, 0); top.current?.focus({ preventScroll: true }) }, [id, i, end])
  const all = lessonsOf(course), after = all[index + 1]
  const last = i === lesson.steps.length - 1
  // Finishing needs every question answered correctly, including ones that were skipped back to.
  const open = lesson.steps.findIndex((s, k) => s.t !== 'read' && !p.steps[stepId(lesson, k)]?.ok)
  const go = () => {
    if (!last) return setI(i + 1)
    if (open >= 0) return setI(open)
    finishLesson(id); setEnd(true)
  }
  const complete = all.every((l) => p.lessons[l.id])
  return <main className="wrap lesson" ref={top} tabIndex={-1}>
    <header><a href={`#course-${course.id}`} aria-label="Close lesson">[x]</a><span>{lesson.title}</span><Bar done={end ? lesson.steps.length : i} total={lesson.steps.length} cells={14} />
      <button className="btn quiet small" disabled={i === 0 || end} onClick={() => setI(i - 1)}>Back</button></header>
    {end ? <div className="single finish">
      <Art>{lesson.project ? `   \\(^_^)/\n  +---------+\n  | shipped |\n  +---------+` : `   (^_^)b\n  +--------+\n  |  done  |\n  +--------+`}</Art>
      <h1>{lesson.project ? 'Project finished' : `${lesson.title}: done`}</h1>
      <p>{complete ? `That was the last piece. Your ${course.title} certificate is ready.` : after ? `Up next: ${after.title}. ${after.summary}.` : 'Finish the remaining lessons to earn your certificate.'}</p>
      <div className="actions">{complete ? <a className="btn" href="#certificates">Get your certificate</a> : after ? <a className="btn" href={`#${after.id}`}>Next lesson</a> : null}<a className="btn quiet" href={`#course-${course.id}`}>All lessons</a></div>
    </div> : <StepView key={`${id}:${i}`} id={stepId(lesson, i)} step={lesson.steps[i]} onAnswer={(ok) => answer(stepId(lesson, i), ok)}
      next={<button className="btn" onClick={go}>{last && open < 0 ? 'Finish lesson' : last ? 'Go to the question you missed' : 'Next'}</button>} />}
  </main>
}
