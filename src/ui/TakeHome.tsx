import { useState } from 'react'
import { scriptOf } from '../content/script.ts'
import { findLesson, lessonsOf, type LessonInfo } from '../content/catalog.ts'
import { isWeb, langOf, langs } from '../content/langs.ts'
import { loadCourse } from '../content/load.ts'
import { dbOf } from '../content/dbs.ts'
import { save } from '../lib/cert.ts'
import { useProgress } from '../lib/progress.ts'
import { Inline } from './bits.tsx'
/** A picture as text, so it can live inside the finished file. */
async function picture(path: string) {
  const r = await fetch(`./${path}`)
  if (!r.ok) throw new Error(`The picture ${path} did not load.`)
  const b = await r.blob()
  return new Promise<string>((yes, no) => { const f = new FileReader(); f.onload = () => yes(f.result as string); f.onerror = () => no(f.error); f.readAsDataURL(b) })
}

/** Lets a learner keep what they built, as one file made of their own SQL. */
export function TakeHome({ lesson }: { lesson: LessonInfo }) {
  const { work } = useProgress(), [msg, setMsg] = useState(''), { course } = findLesson(lesson.id)!, lang = langOf(course, lesson)
  const make = async () => {
    const all = await loadCourse(course.id), full = lessonsOf(all).find((l) => l.id === lesson.id)!
    if (!isWeb(lang)) return scriptOf(full, work, lang)
    return (await import('../engine/takehome.ts')).takeHome(full, work, lang, dbOf(all, full.steps.find((s) => s.t === 'build') ?? full.steps[0]).seed, { picture, react: async () => (await import('../engine/gen/react-small.txt?raw')).default })
  }
  const get = async () => { try { await save(new Blob([await make()], { type: /\.html$/.test(lesson.file!) ? 'text/html' : 'text/plain' }), lesson.file!); setMsg('') } catch (e) { setMsg(`The file was not saved. ${(e as Error)?.message ?? ''}`) } }
  return <div className="takehome"><div><b>Your {lesson.built}</b><p><Inline text={langs[lang].take.replace(/FILE/g, lesson.file!)} /></p><small role="status">{msg}</small></div><button className="btn" onClick={get}>Download it</button></div>
}
