import type { Db } from './db.ts'
import type { Course, Step } from './types.ts'

/** Python that writes the files of a step, without leaving a name behind. */
const write = (files: Record<string, string> = {}) => Object.entries(files).map(([name, text]) => `__import__('pathlib').Path(${JSON.stringify(name)}).write_text(${JSON.stringify(text)}, encoding='utf-8', newline='')\n`).join('')
/** The practice database behind a step. Python steps have none, but may start with files. */
export const dbOf = (c: Course, s: Step): Db => c.dbs[s.db ?? 'main'] ?? { data: {}, tables: {}, seed: write(s.files) }
