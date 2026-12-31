import { useState } from 'react'
import { findLesson } from '../content/catalog.ts'
import { answer, reviewIds, useProgress } from '../lib/progress.ts'
import { Art, Bar } from '../ui/bits.tsx'
import { StepView } from '../ui/Step.tsx'

export function Review() {
  const p = useProgress()
  const [queue] = useState(() => reviewIds(p))
  const [i, setI] = useState(0)
  const id = queue[i]
  if (!id) return <main className="wrap lesson"><div className="single finish"><Art>{`   (-_-)\n  +-------+\n  | clear |\n  +-------+`}</Art>
    <h1>{queue.length ? 'Review finished' : 'Nothing to review'}</h1>
    <p>{queue.length ? 'You went through every question on your list.' : 'Questions you get wrong in a lesson are saved here, so you can try them again later.'}</p>
    <div className="actions"><a className="btn" href="#course-sql-1">Back to lessons</a></div></div></main>
  const { lesson } = findLesson(id.split(':')[0])!
  return <main className="wrap lesson">
    <header><a href="#home" aria-label="Close review">[x]</a><span>Review: {lesson.title}</span><Bar done={i} total={queue.length} cells={14} /></header>
    <StepView key={id} id={id} step={lesson.steps[+id.split(':')[1]]} onAnswer={(ok) => answer(id, ok, true)} next={<button className="btn" onClick={() => setI(i + 1)}>{i === queue.length - 1 ? 'Finish review' : 'Next question'}</button>} />
  </main>
}
