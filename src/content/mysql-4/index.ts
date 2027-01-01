import type { Course } from '../types.ts'
import { ops, shop, stats } from './data.ts'
import { unit1 } from './unit1.ts'
import { unit2 } from './unit2.ts'
import { unit3 } from './unit3.ts'
import { unit4 } from './unit4.ts'
import { unit5 } from './unit5.ts'
import { unit6 } from './unit6.ts'
import { project } from './project.ts'

const course: Course = {
  id: 'mysql-4', title: 'Expert MySQL', lang: 'mysql', dbs: { main: shop, stats, ops },
  blurb: 'Make a slow yarn shop fast. You find the queries that cost most, read what MySQL really did, rewrite them, keep answers ready, handle many buyers at once, and change and protect a live database. Know indexes, EXPLAIN, transactions and procedures first, as in Advanced MySQL.',
  outcomes: ['Find the queries that cost a server the most', 'Read EXPLAIN ANALYZE and rewrite slow queries', 'Keep totals and search values ready with indexes', 'Handle many buyers with locks and a job queue', 'Change a live table without stopping the shop', 'Explain replication, failover and recovery'],
  units: [unit1, unit2, { ...unit3, lessons: [...unit3.lessons, project] }, unit4, unit5, unit6],
}
export default course
