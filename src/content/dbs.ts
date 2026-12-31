import type { Db } from './db.ts'
import type { Course, Files, Step } from './types.ts'

/** The practice database behind a step. Python steps have none. */
export const dbOf = (c: Course, s: Step): Db => c.dbs[s.db ?? 'main'] ?? { data: {}, tables: {}, seed: '' }
/** The files that a step's program finds in its folder. */
export const filesOf = (c: Pick<Course, 'files'>, s?: Step): Files => ({ ...c.files, ...s?.files })
/** Only the files that a step talks about, so that nobody has to look through all of them. */
export function filesIn(c: Pick<Course, 'files'>, s: Step): Files {
  const { show: _, ...rest } = s, text = JSON.stringify({ ...rest, files: undefined })
  return Object.fromEntries(Object.entries(filesOf(c, s)).filter(([name]) => name in (s.files ?? {}) || text.includes(name)))
}
