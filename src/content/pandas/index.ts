import type { Course } from '../types.ts'
import { survey } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'pandas', title: 'pandas', lang: 'python', dbs: {}, packages: ['pandas'], files: { 'survey.csv': survey },
  blurb: 'Work with whole tables in Python: load them, find what is wrong, repair it honestly, and answer real questions. You work for the travel office of a city and turn messy survey answers into a clean dataset. Know lists, dictionaries, functions and simple errors in Python before you start.',
  outcomes: ['Load a file and see quickly what is in it and what is missing', 'Choose rows and columns, and change them without surprises', 'Clean text, numbers, dates and doubles, and write down each decision', 'Group, compare and rank people in a few lines', 'Join tables without losing or multiplying rows', 'Build a cleaned survey dataset with checks and a log'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
