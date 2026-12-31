import type { Db } from './db.ts'
import type { Step } from './types.ts'
import { data, seed, tables } from './sql-1/schema.ts'
import { library } from './sql-1/library.ts'

const cafe: Db = { data, seed, tables }
/** The practice database behind a step. */
export const dbOf = (s: Step): Db => (s.db === 'library' ? library : cafe)
