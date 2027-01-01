import type { Course } from '../types.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'javascript', title: 'JavaScript', lang: 'js', dbs: {},
  blurb: 'Learn the language of the web from the first line, then make real pages react to people. A little HTML and CSS helps. In the end you build a to-do app that you can use every day, and it is yours to keep.',
  outcomes: ['Write clear, modern JavaScript', 'Work with lists and objects without surprises', 'Load data from a server and deal with errors', 'Make pages react to clicks, typing and forms', 'Save data in the browser and load it safely', 'Build a to-do app that works for everybody'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
