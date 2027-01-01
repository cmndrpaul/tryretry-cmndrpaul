import type { Course } from '../types.ts'
import { files } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'de-project', title: 'Build a daily sales pipeline', lang: 'python', dbs: {}, files,
  blurb: 'Your first real project as a data engineer. Harvest Lane, a chain of four grocery shops, needs a correct report every morning from messy till files. You read the request, look at the files, build the pipeline and hand it over. Finish the Python, SQL, PostgreSQL, data modeling, pipelines and warehousing courses before you start.',
  outcomes: ['Turn a manager\'s wishes into rules that a program can check', 'Find the mess in real files before writing the code', 'Load two till formats into one database without losing a line', 'Keep bad lines apart with their reason, and still count them', 'Warn about missing files and totals that do not match', 'Hand over one program that builds the morning report'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
