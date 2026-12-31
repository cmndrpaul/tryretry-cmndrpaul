import { useEffect, useState } from 'react'
import { findLesson, lessonsOf } from '../content/catalog.ts'
import { useCourse } from '../content/load.ts'
import { boot, ready } from '../engine/client.ts'
import { answer, reviewIds, useProgress } from '../lib/progress.ts'
import { Empty } from '../ui/bits.tsx'
import { Player } from '../ui/Player.tsx'
import { Waiting } from '../ui/Waiting.tsx'

export function Review() {
  const p = useProgress()
  const [queue] = useState(() => reviewIds(p))
  const [i, setI] = useState(0)
  const id = queue[i], info = id ? findLesson(id.split(':')[0])!.course : undefined, lang = info?.lang, course = useCourse(info?.id ?? '')
  useEffect(() => { if (lang) boot(lang) }, [lang])
  useEffect(() => { if (course && !(course instanceof Error)) void ready(course.lang, course.packages) }, [course])
  if (!id) return <main className="wrap empty"><Empty page icon="check" title={queue.length ? 'Review finished' : 'Nothing to review yet'}
    text={queue.length ? 'You went through every question on your list.' : 'When you get a question wrong, it is saved here so you can try it again later.'}><a className="btn" href="#my-courses">Back to my courses</a></Empty></main>
  if (!course || course instanceof Error) return <Waiting close="#my-courses" error={course} />
  const lesson = lessonsOf(course)[findLesson(id.split(':')[0])!.index]
  return <Player title={`Review: ${lesson.title}`} close="#my-courses" xp={p.xp} at={i} total={queue.length} id={id} step={lesson.steps[+id.split(':')[1]]}
    onAnswer={(ok) => answer(id, ok, true)} onNext={() => setI(i + 1)} nextLabel={i === queue.length - 1 ? 'Finish review' : 'Next question'} />
}
