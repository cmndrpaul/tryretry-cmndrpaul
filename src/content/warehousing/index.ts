import type { Course } from '../types.ts'
import { app, blank, catalogue, doubtful, feed, fees, flags, gaps, history, main, members, moves, nights, offers, parts, repairs, requests, stock, waste } from './data.ts'
import { finished } from './model.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'warehousing', title: 'Warehousing', lang: 'postgres', dbs: { main, blank, app, fees, gaps, flags, stock, repairs, offers, waste, history, moves, feed, nights, catalogue, doubtful, parts, members, requests, finished },
  blurb: 'Keep years of data ready for reports. You work for a company with snack machines, turn messy files into facts and dimensions, remember every move of a machine, and build a warehouse whose load can run twice. Know joins, GROUP BY, WITH, CREATE TABLE and primary keys before you start, as Data modeling teaches them.',
  outcomes: ['Turn the tables of an app into facts and dimensions', 'Keep the history of things that change', 'Load new, late and corrected data without doubling it', 'Prove with checks that the numbers are right', 'Keep reports quick with summaries and partitions', 'Build a warehouse with three years of sales'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
