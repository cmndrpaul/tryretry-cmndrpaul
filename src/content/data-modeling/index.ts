import type { Course } from '../types.ts'
import { archive, big, blank, clean, dropoff, legacy, main, moves, office, pairs, reasons, rounds, sheet, signups, totals, track, tree } from './data.ts'
import { finished } from './model.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'data-modeling', title: 'Data modeling', lang: 'postgres', dbs: { main, blank, rounds, signups, sheet, pairs, clean, totals, reasons, track, moves, tree, dropoff, archive, big, legacy, office, finished },
  blurb: 'Design tables that stay correct and quick as a company grows. You work for a delivery company, turn sentences into tables, repair a broken spreadsheet, and build a database that refuses mistakes. Know joins, GROUP BY, WITH and CREATE TABLE before you start.',
  outcomes: ['Turn the sentences of a business into tables and links', 'Write rules that make wrong data impossible', 'Take a messy spreadsheet apart without losing a fact', 'Keep the history of statuses, addresses and prices', 'Change a model while people are using it', 'Build the complete database of a delivery company'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
