import type { Course } from '../types.ts'
import { days, months, rooms, stays } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'charts', title: 'Charts', lang: 'python', dbs: {}, packages: ['pandas', 'matplotlib'],
  files: { 'rooms.csv': rooms, 'months.csv': months, 'days.csv': days, 'stays.csv': stays },
  blurb: 'Draw charts that answer a question, tell the truth and are quick to read. You work for a museum about the sea and turn its numbers into a one-page visual report. Know Python functions and lists, and pandas tables with groupby, before you start. You need no statistics.',
  outcomes: ['Start from a question and pick the chart that answers it', 'Show groups, change, connections and spread with matplotlib', 'Write titles, labels and notes that say what a chart means', 'See when a chart misleads, and draw the honest one', 'Use color so that everybody can read it, on paper too', 'Build a one-page visual report and save it as a picture and a PDF'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
