import type { Course } from '../types.ts'
import { rental } from './data.ts'
import { unit1, unit2 } from './unit1.ts'
import { unit3, unit4 } from './unit3.ts'

const course: Course = {
  id: 'postgresql-1', title: 'Introduction to PostgreSQL', lang: 'postgres', dbs: { main: rental },
  blurb: 'Learn the free database behind many modern apps. You question the data of a bike rental, then design a clinic database that makes double bookings impossible.',
  outcomes: ['Find, sort, count and join data', 'Use dates, booleans and other PostgreSQL types', 'Design tables with rules that refuse bad data', 'Change data safely with transactions', 'Insert or update in one step with ON CONFLICT', 'Build a clinic booking database'],
  units: [unit1, unit2, unit3, unit4],
}
export default course
