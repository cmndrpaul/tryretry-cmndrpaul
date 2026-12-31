import type { Db } from './db.ts'
import type { Course, Step } from './types.ts'

/** The practice database behind a step. Python steps have none. */
export const dbOf = (c: Course, s: Step): Db => c.dbs[s.db ?? 'main'] ?? { data: {}, tables: {}, seed: '' }
