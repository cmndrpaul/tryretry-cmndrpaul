import type { Course } from '../types.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'python-3', title: 'Advanced Python', lang: 'python', dbs: {},
  blurb: 'Write code that other people can build on: rules that register themselves, data that flows through pipelines, and tests that prove it. You work for a savings cooperative and build the engine that helps to decide about loans. Know functions, files, errors, classes and simple tests before you start.',
  outcomes: ['Write decorators and closures without falling into their traps', 'Process large files with generators and constant memory', 'Read messy text with regular expressions and match', 'Describe data with Enum, TypedDict and Protocol', 'Test with unittest, stand-ins and tables of cases', 'Build a rule engine that explains every loan decision'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
