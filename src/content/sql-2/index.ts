import type { Course } from '../types.ts'
import { company, finished } from './company.ts'
import { shop } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'

const course: Course = {
  id: 'sql-2', title: 'Intermediate SQL', lang: 'postgres', dbs: { main: shop, company, finished },
  blurb: 'Answer the questions that need more than one table. You work for an outdoor shop, learn to spot numbers that are quietly wrong, and build a dashboard from three databases. Know SELECT, WHERE, GROUP BY and a first JOIN before you start.',
  outcomes: ['Pick the right join, and find what is missing', 'Catch joins that double your totals', 'Use CASE, dates and stacked results in reports', 'Ask questions inside questions with subqueries', 'Split big queries into clear steps with CTEs', 'Build a dashboard that joins three databases'],
  units: [unit1, unit2, unit3, unit4, unit5],
}
export default course
