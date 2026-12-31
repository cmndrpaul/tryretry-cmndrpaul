import type { Course } from '../types.ts'
import { finished } from './company.ts'
import { desk, main, week } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'

const course: Course = {
  id: 'postgresql-2', title: 'Intermediate PostgreSQL', lang: 'postgres', dbs: { main, desk, week, finished },
  blurb: 'Make the database do more than store rows. You work for a coworking space, tie changes together so they cannot stop halfway, and put the rules where no program can go around them. Know SELECT, JOIN, GROUP BY, CREATE TABLE and a first transaction before you start.',
  outcomes: ['Give each team a view that shows only what it needs', 'Tie changes together so they happen completely or not at all', 'Refuse overlaps, doubles and impossible values', 'Write functions that check, change and explain', 'Keep a history of every change with triggers', 'Build a stock system that refuses bad data'],
  units: [unit1, unit2, unit3, unit4, unit5, unit6],
}
export default course
