import type { Course } from '../types.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'python-4', title: 'Expert Python', lang: 'python', dbs: {},
  blurb: 'Make many things happen at the same time, and stay in control when some of them fail. You work for a small mountain weather service and build the scheduler that runs its jobs at night. Know decorators, generators, Protocol, logging and testing with stand-ins from Advanced Python before you start.',
  outcomes: ['Run many async tasks with limits, timeouts and clean cancelling', 'Choose between asyncio, threads and processes, and explain the GIL', 'Measure slow code, read a profile and pick the right container', 'Use design patterns where they help, and leave them out elsewhere', 'Repeat failed work safely, stop calmly and log for machines', 'Build a tested scheduler with priorities, needs and retries'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
