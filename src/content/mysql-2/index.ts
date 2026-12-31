import type { Course } from '../types.ts'
import { invoices, ratings, school } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'mysql-2', title: 'Intermediate MySQL', lang: 'mysql', dbs: { main: school, ratings, invoices },
  blurb: 'Run the data of an evening school like a professional. You question many tables at once, learn what is special about MySQL, and build an enrolment system that refuses bad data. Know SELECT, a first JOIN and CREATE TABLE before you start, as in Introduction to MySQL.',
  outcomes: ['Join many tables, and find what is missing', 'Catch totals that are quietly too high', 'Ask hard questions with subqueries, steps and rankings', 'Know what MySQL does its own way with dates and text', 'Design tables whose rules cannot be broken', 'Build a school enrolment system'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
