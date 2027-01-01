import type { Db } from '../db.ts'
import { big, tuned } from './data.ts'

/** Plans that a question shows. They are shortened to the numbers that matter, and test/courses/postgresql-4-rush.test.ts compares them with the engine. */
export type Plan = { db: Db; sql: string; text: string }
const numbers = 'EXPLAIN (ANALYZE, TIMING OFF, SUMMARY OFF, BUFFERS OFF) '
/** Keeps the steps, the guess and the truth, and leaves out costs and small print. */
export const shorten = (lines: string[]) => lines.filter((l) => !/^\s*(Heap Blocks|Index Searches|Buckets|Recheck Cond|Planning|Buffers|Batches)/.test(l)).map((l) => l.replace(/cost=\S+ (rows=\d+) width=\d+/, '$1').replace(/->  /, '-> ')).join('\n')

export const joinWrong: Plan = { db: big, sql: `${numbers}SELECT e.title, t.id FROM tickets t JOIN events e ON e.id = t.event_id WHERE t.price * 2 = 860`, text: `Hash Join  (rows=150) (actual rows=2000.00 loops=1)
  Hash Cond: (t.event_id = e.id)
  -> Seq Scan on tickets t  (rows=150) (actual rows=2000.00 loops=1)
        Filter: ((price * 2) = 860)
        Rows Removed by Filter: 28000
  -> Hash  (rows=300) (actual rows=300.00 loops=1)
        -> Seq Scan on events e  (rows=300) (actual rows=300.00 loops=1)` }

export const bergen = `SELECT t.id
FROM buyers b
JOIN tickets t ON t.buyer_id = b.id
WHERE lower(b.city) = 'bergen'
  AND lower(b.region) = 'vestland'`
export const nestedWrong: Plan = { db: tuned, sql: numbers + bergen, text: `Nested Loop  (rows=8) (actual rows=9987.00 loops=1)
  -> Seq Scan on buyers b  (rows=1) (actual rows=1333.00 loops=1)
        Filter: ((lower(city) = 'bergen'::text) AND (lower(region) = 'vestland'::text))
        Rows Removed by Filter: 2667
  -> Bitmap Heap Scan on tickets t  (rows=8) (actual rows=7.49 loops=1333)
        -> Bitmap Index Scan on tickets_buyer_idx  (rows=8) (actual rows=7.49 loops=1333)
              Index Cond: (buyer_id = b.id)` }

export const perRow = `SELECT e.title,
  (SELECT COUNT(*) FROM tickets t
   WHERE t.event_id = e.id) AS sold
FROM events e
WHERE e.hall = 'Little Stage'`
export const subplan: Plan = { db: big, sql: numbers + perRow, text: `Seq Scan on events e  (rows=75) (actual rows=75.00 loops=1)
  Filter: (hall = 'Little Stage'::text)
  Rows Removed by Filter: 225
  SubPlan expr_1
    -> Aggregate  (rows=1) (actual rows=1.00 loops=75)
          -> Seq Scan on tickets t  (rows=125) (actual rows=80.00 loops=75)
                Filter: (event_id = e.id)
                Rows Removed by Filter: 29920` }
