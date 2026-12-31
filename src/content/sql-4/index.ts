import type { Course } from '../types.ts'
import { finished } from './build.ts'
import { ads, broken, cash, digits, feed, habits, main, moves, network, reviewed, summary, time } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'sql-4', title: 'Expert SQL', lang: 'postgres', dbs: { main, summary, broken, feed, time, cash, ads, habits, moves, network, digits, reviewed, finished },
  blurb: 'Make slow queries quick, and answer questions that most people give up on. You work with the payments of a wallet app: read how the database plans its work, build the right indexes, rewrite queries and prove they still give the same answer, then find fraud. Know window functions, recursive queries and table design before you start.',
  outcomes: ['Read a query plan and find the step that costs the time', 'Build indexes that fit, and drop those that do not help', 'Rewrite a slow query and prove that the answer is the same', 'Keep summary tables fresh, also when data arrives late', 'Answer hard questions about overlapping times, peaks and balances', 'Build a fraud report over a million payments and measure how good it is'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
