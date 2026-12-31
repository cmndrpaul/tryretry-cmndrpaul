import type { Course } from '../types.ts'
import { finished } from './build.ts'
import { app, desk, ferry, network } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'
import { history, loading, mart, prices, raw, sheet } from './mart.ts'

const course: Course = {
  id: 'sql-3', title: 'Advanced SQL', lang: 'postgres', dbs: { main: ferry, app, desk, network, sheet, prices, mart, history, raw, loading, finished },
  blurb: 'Answer the questions that simple totals cannot. You are the analyst of a ferry company: rank, compare and follow customers over time, then design tables that stay right and build a small data warehouse. Know joins, GROUP BY, subqueries and WITH before you start.',
  outcomes: ['Rank, compare and add up rows with window functions', 'Find streaks, visits, funnels and returning customers', 'Walk through trees and networks with recursive queries', 'Design tables in which facts cannot contradict each other', 'Keep the history of data that changes', 'Build a data warehouse that can be loaded again and again'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
