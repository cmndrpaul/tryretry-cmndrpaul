import type { Course } from '../types.ts'
import { unit1 } from './unit1.ts'
import { unit2, unit3 } from './unit2.ts'
import { unit4, unit5 } from './unit4.ts'

const course: Course = {
  id: 'python-1', title: 'Introduction to Python', lang: 'python', dbs: {},
  blurb: 'Write real programs from the first lesson. You make decisions, repeat work and organize code, then build a cashier that applies discount rules.',
  outcomes: ['Write and run your own Python programs', 'Make decisions with if, and, or, not', 'Work through lists and dictionaries with loops', 'Write functions that you can test', 'Read error messages and fix bugs', 'Build a cashier program with real rules'],
  units: [unit1, unit2, unit3, unit4, unit5],
}
export default course
