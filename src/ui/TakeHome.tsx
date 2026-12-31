import { useState } from 'react'
import { scriptOf } from '../content/script.ts'
import { findLesson, lessonsOf, type LessonInfo } from '../content/catalog.ts'
import { langs } from '../content/langs.ts'
import { loadCourse } from '../content/load.ts'
import { save } from '../lib/cert.ts'
import { useProgress } from '../lib/progress.ts'

/** Lets a learner keep what they built, as one file made of their own SQL. */
export function TakeHome({ lesson }: { lesson: LessonInfo }) {
  const { work } = useProgress(), [msg, setMsg] = useState(''), { id, lang } = findLesson(lesson.id)!.course
  const get = async () => { try { const course = await loadCourse(id), full = lessonsOf(course).find((l) => l.id === lesson.id)!; await save(new Blob([scriptOf(full, work, course)], { type: 'text/plain' }), lesson.file!); setMsg('') } catch (e) { setMsg(`The file was not saved. ${(e as Error)?.message ?? ''}`) } }
  return <div className="takehome"><div><b>Your {lesson.built}</b><p>{langs[lang].take}</p><small role="status">{msg}</small></div><button className="btn" onClick={get}>Download it</button></div>
}
