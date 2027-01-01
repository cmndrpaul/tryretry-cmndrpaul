import type { Course } from '../types.ts'
import { files } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'pipelines', title: 'Pipelines', lang: 'python', dbs: {}, files,
  blurb: 'Fetch, clean and load data on a schedule, and recover when a step fails. You work for a company with charging stations for electric cars, and build the program that brings its data together every night. Know Python files, errors and dataclasses, and SQL joins and totals before you start.',
  outcomes: ['Read imperfect files and web APIs without losing a row', 'Retry what is worth a retry, and stop at the rest', 'Load into a database so that a second run changes nothing', 'Keep bad rows apart, with the reason', 'Recover at the step that failed, and repeat old days', 'Build a pipeline that checks itself and logs every run'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
