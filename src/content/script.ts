import type { Lesson } from './types.ts'

const comment = (t: string) => t.replace(/`|\*\*/g, '').replace(/(.{1,88})(\s|$)/g, '-- $1\n').trimEnd()
/** One runnable file made of the learner's own accepted SQL, in order. */
export function scriptOf(lesson: Lesson, work: Record<string, string>) {
  const parts = [`-- ${lesson.title}\n-- Run this file in an empty PostgreSQL database.`]
  lesson.steps.forEach((s, i) => {
    const mine = work[`${lesson.id}:${i}`]?.trim()
    if (!mine || (s.t !== 'build' && s.t !== 'write')) return
    if (s.t === 'build' && s.given) parts.push(`-- Members and loans from the notebook\n${s.given}`)
    parts.push(`${comment(s.q)}\n${mine.replace(/;\s*$/, '')}${/--.*$/.test(mine) ? '\n;' : ';'}`)
  })
  return parts.join('\n\n') + '\n'
}
