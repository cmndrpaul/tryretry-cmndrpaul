import { useEffect, useState } from 'react'
import { findLesson } from '../content/catalog.ts'
import { boot } from '../engine/client.ts'
import { answer, reviewIds, useProgress } from '../lib/progress.ts'
import { Player } from '../ui/Player.tsx'

export function Review() {
  const p = useProgress()
  const [queue] = useState(() => reviewIds(p))
  const [i, setI] = useState(0)
  const id = queue[i], lang = id && findLesson(id.split(':')[0])!.course.lang
  useEffect(() => { if (lang) boot(lang) }, [lang])
  if (!id) return <main className="wrap empty"><h1>{queue.length ? 'Review finished' : 'Nothing to review yet'}</h1>
    <p>{queue.length ? 'You went through every question on your list.' : 'When you get a question wrong, it is saved here so you can try it again later.'}</p>
    <a className="btn" href="#my-courses">Back to my courses</a></main>
  const { lesson } = findLesson(id.split(':')[0])!
  return <Player title={`Review: ${lesson.title}`} close="#my-courses" xp={p.xp} at={i} total={queue.length} id={id} step={lesson.steps[+id.split(':')[1]]}
    onAnswer={(ok) => answer(id, ok, true)} onNext={() => setI(i + 1)} nextLabel={i === queue.length - 1 ? 'Finish review' : 'Next question'} />
}
