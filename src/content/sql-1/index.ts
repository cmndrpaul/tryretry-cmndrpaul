import type { Course } from '../types.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { project } from './project.ts'

export const sql1: Course = {
  id: 'sql-1',
  title: 'Introduction to SQL',
  blurb: 'Read, filter, sort and total real tables. You work with the data of a small café chain and finish by answering its owner\'s questions.',
  schema: 'sql-1',
  units: [unit1, unit2, unit3, project],
}
