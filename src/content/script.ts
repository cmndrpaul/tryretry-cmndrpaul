import type { Lang, Lesson } from './types.ts'

const HEAD: Record<Lang, string> = { postgres: 'Run this file in an empty PostgreSQL database.', mysql: 'Run this file in an empty MySQL database.', python: 'Run it with Python 3.' }
/** One runnable file made of the learner's own accepted code, in order. */
export function scriptOf(lesson: Lesson, work: Record<string, string>, lang: Lang) {
  const py = lang === 'python', mark = py ? '#' : '--'
  const comment = (t: string) => t.replace(/`|\*\*/g, '').replace(/\s+/g, ' ').replace(/(.{1,88})(\s|$)/g, `${mark} $1\n`).trimEnd()
  const parts = [`${mark} ${lesson.title}\n${mark} ${HEAD[lang]}`]
  lesson.steps.forEach((s, i) => {
    const mine = work[`${lesson.id}:${i}`]?.trim()
    if (!mine || (s.t !== 'build' && s.t !== 'write')) return
    if (s.t === 'build' && s.given) parts.push(`${mark} Typed for you\n${s.given}`)
    parts.push(`${comment(s.q)}\n${py ? mine : `${mine.replace(/;\s*$/, '')}${/--.*$/.test(mine) ? '\n;' : ';'}`}`)
  })
  if (lesson.ending) parts.push(lesson.ending)
  return parts.join('\n\n') + '\n'
}
