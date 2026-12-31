import type { Course } from '../types.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { build } from './build.ts'
import { project } from './project.ts'

const course: Course = {
  id: 'html-css', title: 'HTML and CSS', lang: 'web', dbs: {},
  blurb: 'Your first web page, from an empty file to a finished site. No experience needed. You work for a small company that rents out cabins by a lake, and build the landing page they need: clear for guests, good on phones, and open to people who use a keyboard or a screen reader.',
  outcomes: ['Structure a page so that people, search engines and screen readers understand it', 'Style text, colors and space with modern CSS', 'Build layouts with flexbox and grid', 'Make one page work on phones and large screens', 'Write forms that are easy to fill in, with a keyboard too', 'Find out why a style does not work'],
  units: [unit1, unit2, unit3, unit4, unit5, { title: 'Your own website', lessons: [project, build] }],
}
export default course
