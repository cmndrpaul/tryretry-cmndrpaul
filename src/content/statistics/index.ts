import type { Course } from '../types.ts'
import { visits } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'statistics', title: 'Statistics', lang: 'python', dbs: {}, packages: ['pandas', 'scipy'], files: { 'visits.csv': visits },
  blurb: 'Find out if a difference is real or only luck. You work for a science museum, and you let the computer repeat an experiment thousands of times, so you see what luck can do. Know lists, dictionaries and functions in Python, and the pandas course, before you start.',
  outcomes: ['Choose the right average, and say how far the values spread', 'Compare groups fairly, and notice when a total misleads', 'Work out chances by simulation and with simple rules', 'Say how exact a number from a sample is', 'Test if a difference is real, and explain what the p-value says', 'Build an honest report about an experiment, from the raw file to the advice'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
