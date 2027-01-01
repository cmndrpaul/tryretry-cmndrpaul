import type { Course } from '../types.ts'
import { big, busy, crew, logs, main, queue, site, stats, tuned } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'
import { unit7 } from './unit7.ts'

const course: Course = {
  id: 'postgresql-4', title: 'Expert PostgreSQL', lang: 'postgres', dbs: { main, big, tuned, stats, crew, busy, queue, logs, site },
  blurb: 'Make slow queries quick, and keep data right when thousands of people press the same button. You work for a ticket office, and at the end you build ticket sales that survive a rush. Take this after Advanced PostgreSQL: you should know transactions, functions, triggers and indexes.',
  outcomes: [
    'Find in a plan where the time goes, and repair the cause',
    'Rewrite slow queries, and prove that the answer stays the same',
    'Keep tables slim while they change all day',
    'Choose locks and isolation levels that keep data right in a rush',
    'Change and split large tables without stopping the sales',
    'Build ticket sales that never sell a seat twice',
  ],
  units: [unit1, unit2, unit3, unit4, unit5, unit6, unit7],
}
export default course
