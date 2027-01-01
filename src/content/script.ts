import { filesIn } from './dbs.ts'
import { langOf, langs } from './langs.ts'
import type { Course, Files, Lesson } from './types.ts'

/** A finished program must run on a computer that has none of our files, so it writes the sample files itself. */
function samples(files: Files) {
  const names = Object.keys(files)
  if (!names.length) return []
  const quote = (t: string) => `"""\\\n${t.replace(/\\/g, '\\\\').replace(/"""/g, '\\"\\"\\"').replace(/"$/, '\\"').replace(/\r/g, '\\r')}"""`
  return [`# Sample data. A file is only written when it is not there yet,\n# so you can put your own ${names.length === 1 ? `${names[0]}` : 'files'} next to this program.\nimport os as _os\nfrom pathlib import Path as _Path\n\nif "__file__" in globals():\n    _os.chdir(_Path(__file__).resolve().parent)\n${names.map((n) => `if not _Path(${JSON.stringify(n)}).exists():\n${n.includes('/') ? `    _Path(${JSON.stringify(n)}).parent.mkdir(parents=True, exist_ok=True)\n` : ''}    _Path(${JSON.stringify(n)}).write_text(${quote(files[n])}, encoding="utf-8")`).join('\n')}`]
}

/** Course text as comment lines. */
export const note = (t: string, mark: string) => t.replace(/`|\*\*/g, '').replace(/\s+/g, ' ').replace(/(.{1,88})(\s|$)/g, `${mark} $1\n`).trimEnd()

/** One runnable file made of the learner's own accepted code, in order. */
export function scriptOf(lesson: Lesson, work: Record<string, string>, course: Pick<Course, 'lang' | 'packages' | 'files'> & Partial<Pick<Course, 'units'>>) {
  const { text: py, comment: mark, head } = langs[langOf(course, lesson)], comment = (t: string) => note(t, mark)
  const need = course.packages?.length ? `\n${mark} Install what it needs first: pip install ${course.packages.join(' ')}` : ''
  const earlier = (lesson.uses ?? []).map((id) => course.units!.flatMap((u) => u.lessons).find((l) => l.id === id)!), all = [...earlier, lesson]
  const files = Object.assign({}, ...all.flatMap((l) => l.steps).map((s) => filesIn(course, s)))
  const parts = [`${mark} ${lesson.title}\n${mark} ${head}${need}`, ...samples(files)]
  for (const l of all) l.steps.forEach((s, i) => {
    // A missing piece of an earlier lesson would break everything after it, so the model answer takes its place.
    const mine = work[`${l.id}:${i}`]?.trim() || (l !== lesson && s.t === 'build' ? s.solution : undefined)
    if (!mine || (s.t !== 'build' && s.t !== 'write')) return
    if (s.t === 'build' && s.given) parts.push(`${mark} Typed for you\n${s.given}`)
    parts.push(`${comment(s.q)}\n${py ? mine : `${mine.replace(/;\s*$/, '')}${/--.*$/.test(mine) ? '\n;' : ';'}`}`)
  })
  if (lesson.ending) parts.push(lesson.ending)
  return parts.join('\n\n') + '\n'
}
