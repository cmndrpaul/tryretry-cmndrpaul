import type { Course } from '../types.ts'
import { cinema } from './data.ts'
import { unit1, unit2 } from './unit1.ts'
import { unit3, unit4 } from './unit3.ts'

const course: Course = {
  id: 'mysql-1', title: 'Introduction to MySQL', lang: 'mysql', dbs: { main: cinema },
  blurb: 'Learn the database behind many websites. You question the data of a small cinema, then build the complete database of an online shop.',
  outcomes: ['Explore a database you have never seen', 'Filter, sort, group and join data', 'Work with text, dates and empty values', 'Design linked tables with rules', 'Change data safely with transactions', 'Build an online shop database'],
  units: [unit1, unit2, unit3, unit4],
}
export default course
