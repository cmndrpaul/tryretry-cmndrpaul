import { useState } from 'react'
import { scriptOf } from '../content/script.ts'
import type { Lang, Lesson } from '../content/types.ts'
import { save } from '../lib/cert.ts'
import { useProgress } from '../lib/progress.ts'

/** Lets a learner keep what they built, as one file made of their own SQL. */
export function TakeHome({ lesson, lang }: { lesson: Lesson; lang: Lang }) {
  const { work } = useProgress(), [msg, setMsg] = useState('')
  const get = async () => { try { await save(new Blob([scriptOf(lesson, work, lang)], { type: 'text/plain' }), lesson.file!); setMsg('') } catch (e) { setMsg(`The file was not saved. ${(e as Error)?.message ?? ''}`) } }
  return <div className="takehome"><div><b>Your {lesson.built}</b><p>{lang === 'python' ? 'One file with the program you wrote. Run it on any computer with Python 3, and show it to an employer.' : `One file with the SQL you wrote. Paste it into any empty ${lang === 'mysql' ? 'MySQL' : 'PostgreSQL'} database to run it, and show it to an employer.`}</p><small role="status">{msg}</small></div><button className="btn" onClick={get}>Download it</button></div>
}
