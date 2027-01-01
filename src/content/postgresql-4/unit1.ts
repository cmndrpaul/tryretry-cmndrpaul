import { ask, fix, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { bergen, joinWrong, nestedWrong, perRow, subplan } from './plans.ts'

const db = 'big'
/** The plan with the guess and the truth, without times, so that it is the same on every computer. */
const both = `EXPLAIN (ANALYZE, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)`

export const unit1: Unit = { title: 'What the plan really says', lessons: [
  { id: 'postgresql-4-1', title: 'Guess and truth', summary: 'Read the numbers in a plan', steps: [
    read('Northlight sells tickets', 'You now work for Northlight, a ticket office in Bergen. It sells tickets for four halls. Most days are quiet. When a famous act comes home, thousands of people press "Buy" in the same minute.\n\nFirst you learn to see where the time goes. The table `tickets` has 30,000 rows here. You see the first ones above.', `SELECT COUNT(*) AS tickets,
  COUNT(*) FILTER (WHERE event_id = 7) AS aurora
FROM tickets;`, { db }),
    read('The numbers after each step', 'You know `EXPLAIN` with `(COSTS OFF)`. Now leave the numbers on.\n\n`cost` is how much work PostgreSQL expects. It is not a time. Reading one page of the table counts as about 1. The second number is the cost until the last row.\n\n`rows` is how many rows it expects. Both are **guesses**, made before anything runs.', `EXPLAIN
SELECT * FROM tickets
WHERE event_id = 12;`, { db }),
    ask('For one query, PostgreSQL found two possible plans. One has the cost 598, the other 185. What does it do?', [
      ['It takes the plan with 185', 'Right. It compares the expected work of many plans and runs the cheapest. If the guesses are wrong, it can choose badly, and then you have to find the wrong guess.'],
      ['It runs both and keeps the faster one', 'Only one plan is run. The choice is made before that, from guesses alone.'],
      ['It takes the plan with 598, because it is more exact', 'The cost does not say how exact a plan is. It says how much work is expected, so less is better.'] ]),
    read('Put the truth next to it', '`EXPLAIN ANALYZE` runs the query and adds what really happened. The first brackets are the guess, the second ones the truth.\n\n`TIMING OFF`, `SUMMARY OFF` and `BUFFERS OFF` hide what differs from run to run, so you can compare. Since version 18, rows are shown with decimals.', `${both}
SELECT * FROM tickets
WHERE event_id = 12;`, { db }),
    fix('This looks for tickets that cost 430. The plan expects 150 rows, and 2,000 come. The database knows how often each price occurs, but nothing about "price times 2". Write the condition so that the guess is right.', { db, start: `${both}
SELECT * FROM tickets
WHERE price * 2 = 860;`, solution: `${both}
SELECT * FROM tickets
WHERE price = 430;`, hint: 'Leave the column alone on its side, and do the calculation on the other one.', done: 'Guess 2,000, truth 2,000. A calculation on a column hides it from an index, and from the statistics too.', mistakes: [
      [/price ?\* ?2/i, 'The column is still inside a calculation, so the guess stays at 150. Compare the plain `price`.', `${both} SELECT * FROM tickets WHERE price * 2 = 430 * 2;`] ] }),
    read('Some steps run many times', 'This query counts the tickets of each event in one hall. Under `SubPlan`, look at `loops=75`. That step ran 75 times, once for each event.\n\nThe rows in such a line are the average for **one** loop. To get the total, multiply by the loops. The same is true for the time.', `${both}
${perRow};`, { db }),
    ask('This is the plan of the last example, shortened. How many rows of `tickets` did the lowest step read in total?', [
      ['About 2.2 million', 'Right. In each loop it read 80 + 29,920 = 30,000 rows, and it ran 75 times. The answer has 75 rows. This is what makes a page slow.'],
      ['80', 'That is what one loop gave on average. And the rows that were removed by the filter had to be read too.'],
      ['30,000', 'That is one loop: 80 kept and 29,920 thrown away. It ran 75 times.'] ], { db, code: subplan.text }),
    ask('Read a plan from the inside out, and look for the first place where guess and truth are far apart. Where does the trouble begin here?', [
      ['At the Seq Scan on `tickets`: 150 expected, 2,000 came', 'Right. The Hash Join above it only passed the wrong number on. Repair the lowest wrong guess, and the ones above often become right too.'],
      ['At the Hash Join: 150 expected, 2,000 came', 'The numbers are wrong there too, but they come from below. Look at the step that delivers the rows.'],
      ['At the Seq Scan on `events`: 300 rows', 'Guess and truth are both 300 there. Reading 300 rows is nothing.'] ], { db, code: joinWrong.text }),
    write('EXPLAIN ANALYZE really runs a change. Measure one without keeping it.\n\nOpen a transaction, show the plan with `EXPLAIN ANALYZE` of an UPDATE that sets the `status` of all `held` tickets to `paid`, and undo it. Then count the tickets that are still `held`.', { db, solution: `BEGIN;

EXPLAIN ANALYZE
UPDATE tickets SET status = 'paid'
WHERE status = 'held';

ROLLBACK;

SELECT COUNT(*) FROM tickets
WHERE status = 'held';`, hint: 'BEGIN, the EXPLAIN with the UPDATE, and then the word that throws everything away.', done: 'All 30 are still held. This page shows only the last result, but in a normal program such as `psql` you see the plan as well.', must: [{ has: /explain ?(analyze|\([^)]*analyze)/i, why: 'The count is right, but nothing was measured. Put `EXPLAIN ANALYZE` in front of the UPDATE.' }, { has: /analyze[^;]*update tickets/i, why: 'The count is right, but the UPDATE was not measured. Put `EXPLAIN ANALYZE` directly in front of it.' }], mistakes: [
      [/commit|^(?!.*rollback)/i, 'The UPDATE was kept, and the held tickets are gone. End with ROLLBACK before you count.', "BEGIN; EXPLAIN ANALYZE UPDATE tickets SET status = 'paid' WHERE status = 'held'; COMMIT; SELECT COUNT(*) FROM tickets WHERE status = 'held';"] ] }) ] },

  { id: 'postgresql-4-2', title: 'Three ways to join', summary: 'Nested Loop, Hash Join and Merge Join', steps: [
    read('Nested Loop: look up, one by one', 'A join can be done in three ways. The first is the **Nested Loop**. For each row of the upper table, it looks for the partners in the lower one.\n\nWith one buyer and an index, that is perfect: one row above, and a few quick looks below.', `CREATE INDEX tickets_buyer_idx ON tickets (buyer_id);

EXPLAIN (COSTS OFF)
SELECT b.name, t.event_id
FROM buyers b
JOIN tickets t ON t.buyer_id = b.id
WHERE b.email = 'buyer77@example.com';`, { db }),
    write('The page of one event shows its title and the price of each ticket. The plan reads all 30,000 tickets to find 100. Create the index `tickets_event_idx` that lets the Nested Loop go straight to them.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT e.title, t.price
FROM events e
JOIN tickets t ON t.event_id = e.id
WHERE e.id = 12;`, solution: `CREATE INDEX tickets_event_idx ON tickets (event_id);

EXPLAIN (COSTS OFF)
SELECT e.title, t.price
FROM events e
JOIN tickets t ON t.event_id = e.id
WHERE e.id = 12;`, hint: 'Which column of `tickets` does the join compare?', done: 'A column that points at another table is the first candidate for an index. PostgreSQL does not create it for you.', mistakes: [
      [/on events/i, 'The table `events` is small, and its id has an index already. The work is in `tickets`.', 'CREATE INDEX tickets_event_idx ON events (hall); EXPLAIN (COSTS OFF) SELECT e.title, t.price FROM events e JOIN tickets t ON t.event_id = e.id WHERE e.id = 12;'],
      [/on tickets ?\( ?(?!event_id)/i, 'The join compares `event_id`, so the index must start with that column.', 'CREATE INDEX tickets_event_idx ON tickets (price); EXPLAIN (COSTS OFF) SELECT e.title, t.price FROM events e JOIN tickets t ON t.event_id = e.id WHERE e.id = 12;'] ] }),
    read('Hash Join: a table in memory', 'For many rows, looking up one by one takes too long. The **Hash Join** reads the smaller table once and keeps it in memory, sorted into small boxes by the join column. Then it reads the larger table once, and finds each partner in its box.\n\nIt needs `=` in the join condition.', `EXPLAIN (COSTS OFF)
SELECT e.title, t.price
FROM tickets t
JOIN events e ON e.id = t.event_id;`, { db }),
    ask('The report above shows all 30,000 tickets with their title. You add an index on `tickets (event_id)`. Will the plan change?', [
      ['No, every ticket is needed anyway', 'Right. When you need the whole table, reading it once from start to end is the fastest way. A Seq Scan is not a mistake in itself.'],
      ['Yes, an index is always faster than a Seq Scan', 'An index helps to find **few** rows. Here all of them are wanted.'],
      ['Yes, a Hash Join is only used when an index is missing', 'It is used when many rows are joined, with or without an index.'] ]),
    read('Merge Join: two sorted lists', 'If both sides are sorted by the join column, they can be read side by side, like closing a zip. That is a **Merge Join**.\n\nIt is good for large results, above all when two indexes deliver the order for free. If a side has to be sorted first, a Hash Join is often cheaper.', `CREATE INDEX tickets_buyer_idx ON tickets (buyer_id);

EXPLAIN (COSTS OFF)
SELECT b.name, t.price
FROM buyers b
JOIN tickets t ON t.buyer_id = b.id
ORDER BY b.id;`, { db }),
    { t: 'match', q: 'Which join fits which job?', bank: ['Nested Loop', 'Hash Join', 'Merge Join'], done: 'You do not choose the join yourself. But you should know which one you expect, and wonder when you see another.', rows: [
      { label: 'One order and its three seats, with an index', answer: 'Nested Loop', why: 'One row above, and one quick look into the index below.' },
      { label: 'A year of tickets with the names of 300 events, in any order', answer: 'Hash Join', why: 'The 300 events fit into memory, and the tickets are read once.' },
      { label: 'Two large tables, both read from an index in the order of the join', answer: 'Merge Join', why: 'Both lists arrive sorted, so they only have to be read side by side.' } ] },
    ask('An index on `tickets (buyer_id)` is there, and the desk asks for all tickets of buyers in Bergen. Why did PostgreSQL choose a Nested Loop here?', [
      ['It expected 1 buyer, and 1,333 came', 'Right. For one buyer, the loop would be perfect. Now the lower step runs 1,333 times. A Nested Loop on a wrong guess is the most common reason for a query that suddenly takes minutes.'],
      ['A Nested Loop is best for many rows', 'It is best for few rows. With many, the lower step repeats again and again.'],
      ['There was no memory for a Hash Join', 'A Hash Join with 1,333 buyers needs very little memory. PostgreSQL did not consider it worth it, because it expected one row.'] ], { db: 'tuned', code: nestedWrong.text }),
    write('To see the second choice, you can switch one kind of join off for a test. Run `SET enable_hashjoin = off;`, then show the plan (`COSTS OFF`) of the same report: `title` and `price` of all tickets, joined with their events.', { db, start: `SELECT e.title, t.price
FROM tickets t
JOIN events e ON e.id = t.event_id;`, solution: `SET enable_hashjoin = off;

EXPLAIN (COSTS OFF)
SELECT e.title, t.price
FROM tickets t
JOIN events e ON e.id = t.event_id;`, hint: 'Two statements: the SET, then the EXPLAIN.', done: 'A Nested Loop with `Memoize`: it remembers events it has already looked up, so 30,000 looks become 240. Use these switches to ask questions, and never leave them off on a real server.', mistakes: [
      [/^(?!.*enable_hashjoin)/i, 'This is the first choice of PostgreSQL. Switch the Hash Join off before it.', 'EXPLAIN (COSTS OFF) SELECT e.title, t.price FROM tickets t JOIN events e ON e.id = t.event_id;'],
      [/^(?!.*explain)/i, 'This runs the query. Put `EXPLAIN (COSTS OFF)` in front of it to see the plan.', 'SET enable_hashjoin = off; SELECT e.title, t.price FROM tickets t JOIN events e ON e.id = t.event_id;'] ] }) ] },

  { id: 'postgresql-4-3', title: 'Pages and memory', summary: 'What a query really reads, and where it sorts', steps: [
    read('Eight kilobytes at a time', 'PostgreSQL never reads a single row from the disk. It reads a **page** of 8 kilobytes, with all rows that live in it.\n\nSo the honest question about a query is not "how many rows?" but "how many pages?". `pg_relation_size` gives the size in bytes, and one page has 8,192.', `SELECT pg_relation_size('tickets') / 8192 AS pages,
  COUNT(*) / (pg_relation_size('tickets') / 8192) AS rows_per_page
FROM tickets;`, { db }),
    write('Do the same for `buyers`: show the number of `pages`, and the `rows_per_page`.', { db, solution: `SELECT pg_relation_size('buyers') / 8192 AS pages,
  COUNT(*) / (pg_relation_size('buyers') / 8192) AS rows_per_page
FROM buyers;`, names: true, hint: 'The name of the table stands in quotes, because the function wants a text.', done: 'Fewer rows fit into a page here, because a buyer has a name, an email and a city. Wide rows make every full scan slower.', mistakes: [
      [/pg_relation_size ?\( ?buyers/i, 'Without quotes, the database looks for a column. The function wants the name as text: `\'buyers\'`.', 'SELECT pg_relation_size(buyers) / 8192 AS pages, COUNT(*) AS rows_per_page FROM buyers;'] ] }),
    read('BUFFERS counts the pages', 'With `BUFFERS`, each step says how many pages it touched. `hit` was found in the memory that PostgreSQL shares between everyone. `read` had to be fetched.\n\nTimes change when the server is busy. The number of pages hardly does, so it is the best number to compare. From version 18, ANALYZE shows it without being asked.', `CREATE INDEX tickets_buyer_idx ON tickets (buyer_id);

EXPLAIN (ANALYZE, BUFFERS, COSTS OFF,
  TIMING OFF, SUMMARY OFF)
SELECT * FROM tickets
WHERE buyer_id = 77;`, { db }),
    ask('Two versions of a query give the same rows. On a quiet server, both take 2 milliseconds. One line of each plan is shown. Which version do you choose?', [
      ['Version B, it touches far fewer pages', 'Right. Now all pages are in memory, so both look quick. In the rush, when pages fall out of memory and many people ask at once, A does 25 times the work.'],
      ['Either one, the time is the same', 'It is the same now, with everything in memory and nobody else around. The pages show what will happen when it gets busy.'],
      ['Version A, it has more hits', 'A hit is a page that had to be looked at. Fewer is better. A hit is only better than a `read`.'] ], { code: 'A:  Buffers: shared hit=223\nB:  Buffers: shared hit=9' }),
    read('When a sort does not fit', 'Each sort may use `work_mem` of memory, 4 MB by default. If the rows need more, they are written to files on the disk and sorted in pieces.\n\nThe plan says so: `external merge  Disk`. Here we made `work_mem` very small to show it.', `SET work_mem = '256kB';

EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)
SELECT * FROM tickets
ORDER BY price;`, { db }),
    fix('The nightly report sorts all tickets, and spills to the disk. Give it `8MB`, but only inside its own transaction: put `SET LOCAL work_mem` after BEGIN. The first line belongs to the server, so leave it as it is.', { db, start: `SET work_mem = '256kB';

BEGIN;

EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)
SELECT * FROM tickets
ORDER BY price;

COMMIT;`, solution: `SET work_mem = '256kB';

BEGIN;

SET LOCAL work_mem = '8MB';

EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)
SELECT * FROM tickets
ORDER BY price;

COMMIT;`, hint: 'One new line between BEGIN and EXPLAIN. The size stands in quotes.', done: '`quicksort  Memory`: the disk is not needed any more. After COMMIT, the old value is back by itself.', must: [{ has: /set local work_mem/i, why: 'The sort fits now, but the new value stays for everything this connection does later. Write `SET LOCAL`, inside the transaction.' }, { has: /begin ?;.*set local work_mem/i, why: 'SET LOCAL ends with its transaction, and it stands before BEGIN here. On a normal server, it would have no effect. Move it behind BEGIN.' }] }),
    ask('A colleague sets `work_mem` to 256 MB for the whole server, because one report was slow. 200 connections are allowed. What can happen?', [
      ['In a rush, the server runs out of memory', 'Right. The limit counts for each sort and each hash, in every connection. Some queries have several. Keep the general value small, and raise it for the one report.'],
      ['Nothing, 256 MB are shared by all connections', '`work_mem` is not shared. Every sort step of every query may use that much.'],
      ['Small queries get slower, because they reserve 256 MB', 'Memory is taken only when it is needed. The danger is many large sorts at the same moment.'] ]),
    read('The cheapest sort', 'With a LIMIT, the database does not sort everything. `top-N heapsort` keeps only the best five while it reads, and needs 25 kB in place of about 2 MB.\n\nThe best sort is no sort at all: an index in the right order, as you built it in the Advanced course.', `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)
SELECT * FROM tickets
ORDER BY price
LIMIT 5;`, { db }),
    ask('In a plan you find `Batches: 8` at a Hash step. In another plan of the same query it says `Batches: 1`. What does the 8 mean?', [
      ['The hash table did not fit into memory, and was split into 8 parts', 'Right. All but one of the parts go to the disk for a while. More `work_mem` for this query, or fewer rows and columns before the join, brings it back to 1.'],
      ['The query was run 8 times', 'That would be `loops=8`. Batches are parts of one hash table.'],
      ['8 processes worked on it', 'That would be shown as workers of a parallel plan. Batches are about memory.'] ]) ] },

  { id: 'postgresql-4-4', title: 'When the guess is wrong', summary: 'Statistics, and how to improve them', steps: [
    read('Where the guesses come from', 'PostgreSQL does not count before each query. It keeps **statistics** about every column: how many different values there are, the most common ones, and their share. You can read them in the view `pg_stats`.\n\n0.20333 for event 7 means: about one ticket in five belongs to Aurora.', `SELECT attname, n_distinct,
  (most_common_vals::text::text[])[1:3] AS common,
  most_common_freqs[1:3] AS share
FROM pg_stats
WHERE tablename = 'tickets'
  AND attname IN ('event_id', 'status');`, { db }),
    write('How many different values does each column of `tickets` have, as far as PostgreSQL knows? Show `attname` and `n_distinct` from `pg_stats`.', { db, solution: `SELECT attname, n_distinct
FROM pg_stats
WHERE tablename = 'tickets';`, names: true, hint: 'The name of the table is a text in the column `tablename`.', done: 'A negative number is a share of the rows. -1 means that every row has its own value, as in `id`. So the statistics stay right when the table grows.', mistakes: [
      [/^(?!.*tablename)/i, 'This lists the columns of every table, also those of the system. Filter with `tablename`.', "SELECT attname, n_distinct FROM pg_stats WHERE schemaname = 'public';"] ] }),
    read('A new table is a blank page', 'Statistics are collected by `ANALYZE`. A background job does it when enough rows have changed, but it needs a minute or more to notice.\n\nA table that was filled a moment ago has none. Then PostgreSQL uses fixed rules of thumb: here it expects 31 rows, and 1,017 come.', `CREATE TABLE new_sales AS
SELECT * FROM tickets WHERE id <= 5000;

${both}
SELECT * FROM new_sales WHERE event_id = 7;`, { db }),
    write('A script loads new sales every night and runs a report right after. Add one statement, so that the report starts with good statistics.', { db, start: `CREATE TABLE new_sales AS
SELECT * FROM tickets WHERE id <= 5000;


${both}
SELECT * FROM new_sales WHERE event_id = 7;`, solution: `CREATE TABLE new_sales AS
SELECT * FROM tickets WHERE id <= 5000;

ANALYZE new_sales;

${both}
SELECT * FROM new_sales WHERE event_id = 7;`, hint: 'The word alone, and the name of the table.', done: 'After every large load, run ANALYZE yourself. It is one line, takes seconds, and prevents a very bad night.', mistakes: [
      [/analyze tickets/i, 'The statistics of `tickets` are fine. The new table has none.', `CREATE TABLE new_sales AS SELECT * FROM tickets WHERE id <= 5000; ANALYZE tickets; ${both} SELECT * FROM new_sales WHERE event_id = 7;`],
      [/^(?!.*analyze new_sales)/i, 'The guess is still 31. The new table needs `ANALYZE new_sales;` before the report.', `CREATE TABLE new_sales AS SELECT * FROM tickets WHERE id <= 5000; ${both} SELECT * FROM new_sales WHERE event_id = 7;`] ] }),
    read('Two columns that say the same', 'One third of the buyers live in Bergen, and 42 percent in the region Vestland. For both together, PostgreSQL multiplies the shares and expects 556.\n\nBut everyone in Bergen lives in Vestland. The two columns depend on each other, and the single statistics do not know it. Really there are 1,333.', `${both}
SELECT * FROM buyers
WHERE city = 'Bergen' AND region = 'Vestland';`, { db }),
    write('`CREATE STATISTICS name ON columns FROM table` tells PostgreSQL to look at columns together. Create `buyers_place_stats` for `city` and `region`, collect it with ANALYZE, and look at the guess again.', { db, start: `


EXPLAIN
SELECT * FROM buyers
WHERE city = 'Bergen' AND region = 'Vestland';`, solution: `CREATE STATISTICS buyers_place_stats
  ON city, region FROM buyers;

ANALYZE buyers;

EXPLAIN
SELECT * FROM buyers
WHERE city = 'Bergen' AND region = 'Vestland';`, hint: 'Two statements. The columns stand without brackets.', done: 'Exactly 1,333. Typical pairs are city and country, brand and model, or status and "paid on".', mistakes: [
      [/^(?!.*analyze)/i, 'The statistics exist now, but they are still empty. Run `ANALYZE buyers` after creating them.', "CREATE STATISTICS buyers_place_stats ON city, region FROM buyers; EXPLAIN SELECT * FROM buyers WHERE city = 'Bergen' AND region = 'Vestland';"],
      [/create index/i, 'An index on both columns does not teach the planner that they belong together. Use `CREATE STATISTICS`.', "CREATE INDEX buyers_place_idx ON buyers (city, region); ANALYZE buyers; EXPLAIN SELECT * FROM buyers WHERE city = 'Bergen' AND region = 'Vestland';"] ] }),
    ask('What does `CREATE STATISTICS` not do?', [
      ['It does not find rows faster by itself', 'Right. It is not an index. It only helps PostgreSQL to choose a better plan. If the plan is already good, nothing changes.'],
      ['It does not stay correct when the data changes', 'The background job that runs ANALYZE keeps it up to date, like all other statistics.'],
      ['It does not work with more than two columns', 'Up to eight are possible. But only add it where you saw a wrong guess.'] ]),
    write('Back to the desk that asked for tickets of buyers in Bergen. It got a Nested Loop with 1,333 turns, because nothing is known about `lower(city)`. Statistics can also look at expressions.\n\nCreate `buyers_lower_stats` on `lower(city)` and `lower(region)`, run ANALYZE, and see which join is chosen now.', { db: 'tuned', start: `


EXPLAIN (COSTS OFF)
${bergen};`, solution: `CREATE STATISTICS buyers_lower_stats
  ON lower(city), lower(region) FROM buyers;

ANALYZE buyers;

EXPLAIN (COSTS OFF)
${bergen};`, hint: 'The same as before, with the two expressions in place of the columns.', done: 'A Hash Join. The query did not change, and no index was added. PostgreSQL only learned what to expect.', mistakes: [
      [/statistics \w+ on city ?, ?region/i, 'These statistics are about the plain columns. The query asks for `lower(city)`, which is another value.', `CREATE STATISTICS buyers_lower_stats ON city, region FROM buyers; ANALYZE buyers; EXPLAIN (COSTS OFF) ${bergen};`],
      [/^(?!.*analyze)/i, 'The plan is still the old one, because nothing was collected yet. Run `ANALYZE buyers`.', `CREATE STATISTICS buyers_lower_stats ON lower(city), lower(region) FROM buyers; EXPLAIN (COSTS OFF) ${bergen};`] ] }),
    ask('A query was quick for months and is slow since this morning. Nobody changed it. What do you check first?', [
      ['Compare guess and truth in its plan', 'Right. The data grew or changed, so the guess may be wrong now, or another plan looks cheaper. If the numbers are far apart, start with ANALYZE on that table.'],
      ['Restart the server', 'That empties the memory and makes everything slower for a while. You would also lose the chance to see what is wrong.'],
      ['Create an index on every column in the WHERE', 'Without the plan, you do not know whether an index is missing at all. And each index slows down every sale.'] ]) ] },
] }
