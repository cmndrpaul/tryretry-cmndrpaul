import type { Course } from '../types.ts'
import { bank, ledger, night } from './data.ts'
import { unit1 } from './unit1.ts'
import { project } from './project.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'mysql-3', title: 'Advanced MySQL', lang: 'mysql', dbs: { main: bank, night, ledger },
  blurb: 'Look after the money of a small bank. You make slow queries fast, keep transfers safe when things break or happen twice, put rules and programs into the database, and build a transfer system of your own. Know joins, subqueries, views and keys before you start, as in Intermediate MySQL.',
  outcomes: ['Read a query plan and make slow queries fast', 'Keep money safe with transactions and locks', 'Let triggers keep history and refuse bad changes', 'Write procedures and functions that handle errors', 'Give each program only the rights it needs', 'Build bank transfers that never lose money'],
  units: [unit1, { ...unit2, lessons: [...unit2.lessons, project] }, unit3, unit4, unit5, unit6],
}
export default course
