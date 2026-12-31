import type { Course } from '../types.ts'
import { data, seed, tables } from './schema.ts'
import { library } from './library.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { project } from './project.ts'
import { practice } from './practice.ts'

const course: Course = {
  id: 'sql-1',
  title: 'Introduction to SQL',
  blurb: 'Read, filter, total and join real tables. You answer real questions for a small café chain, then design and build your own library database.',
  outcomes: ['Explore a database you have never seen', 'Filter, sort, group and total real records', 'Join tables to put names next to numbers', 'Fix broken queries, including the ones that give no error', 'Design and build a relational database of your own'],
  lang: 'postgres',
  dbs: { main: { data, seed, tables }, library },
  units: [unit1, unit2, unit3, unit4, project, unit5].map((u) => ({ ...u, lessons: u.lessons.map((l) => ({ ...l, steps: [...l.steps, ...(practice[l.id] ?? [])] })) })),
}
export default course
