import { ask, fix, order, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { but, scene } from './data.ts'

const note = 'ALTER TABLE orders\n  ADD COLUMN gift_note VARCHAR(100),\n  ALGORITHM=INSTANT;'
const index = 'ALTER TABLE orders\n  ADD INDEX by_status_placed (status, placed_at),\n  ALGORITHM=INPLACE, LOCK=NONE;'
const old = 'CREATE TABLE old_orders LIKE orders;\n'
const move = "START TRANSACTION;\n\nINSERT INTO old_orders\nSELECT * FROM orders\nWHERE id <= 10;\n\nDELETE FROM order_lines WHERE order_id <= 10;\nDELETE FROM orders WHERE id <= 10;\n\nCOMMIT;\n\nSELECT (SELECT COUNT(*) FROM old_orders) AS moved,\n  (SELECT COUNT(*) FROM orders) AS kept;"
const empty = 'ALTER TABLE customers ADD COLUMN town_code VARCHAR(3);\n'
const fill1 = 'UPDATE customers\nSET town_code = UPPER(LEFT(town, 3))\nWHERE town_code IS NULL AND id <= 5;'
const fill2 = 'UPDATE customers\nSET town_code = UPPER(LEFT(town, 3))\nWHERE town_code IS NULL AND id > 5 AND id <= 10;'
const batch = 'DELETE FROM order_lines\nWHERE order_id <= 10\nORDER BY order_id, product_id\nLIMIT 5;'
const rate = 'SELECT test,\n  ROUND(100 - 100 * disk_reads / page_requests, 1) AS hit_percent\nFROM pool_tests\nORDER BY id;'
const plans = "EXPLAIN SELECT SUM(total) FROM sales\nWHERE sold_at >= '2025-03-01'\n  AND sold_at < '2025-04-01';\n\n  partitions: p2025\n\nEXPLAIN SELECT * FROM sales WHERE id = 5;\n\n  partitions: p2024,p2025,pmax"

export const unit5: Unit = { title: 'Change a live shop', lessons: [
  { id: 'mysql-4-16', title: 'Change a table that is in use', summary: 'ALGORITHM and LOCK', steps: [
    read('How will MySQL do it?', 'You can say how a change must happen, and MySQL refuses if it cannot.\n\n`ALGORITHM=INSTANT` only notes the change, for example a new column. `INPLACE` works inside the table and can allow writes with `LOCK=NONE`. `COPY` builds a whole new table, and writes must wait.', `${note}\nSHOW COLUMNS FROM orders;`),
    write('Add the column `gift_note` (VARCHAR(100)) to `orders`, and demand that MySQL does it instantly. Then show `id` and `gift_note` of order 1.', { ordered: true, solution: `${note}\n\nSELECT id, gift_note FROM orders WHERE id = 1;`, hint: 'ADD COLUMN ..., ALGORITHM=INSTANT', done: 'Existing rows show NULL, and no row was rewritten.', must: [{ has: /algorithm\s*=\s*instant/i, why: 'Add `ALGORITHM=INSTANT`, so MySQL stops you if the change would be heavy.' }] }),
    fix('This statement is refused, because an index cannot be added instantly. Add the index while the shop keeps writing.', { ordered: true, start: 'ALTER TABLE orders\n  ADD INDEX by_status_placed (status, placed_at),\n  ALGORITHM=INSTANT;', solution: `${index}\n\nSHOW INDEX FROM orders;`, hint: 'INPLACE, with LOCK=NONE.', done: 'MySQL builds the index while orders keep coming in.', must: [{ has: /lock\s*=\s*none/i, why: 'Add `LOCK=NONE`, so that MySQL stops you if writes would have to wait.' }, { has: /show index from orders/i, why: 'End with `SHOW INDEX FROM orders;` to see the new index.' }] }),
    ask('`ALTER TABLE orders MODIFY total DECIMAL(10,2) NOT NULL, LOCK=NONE;` is refused with error 1846. Why?', [
      ['Changing the type copies the table, and a copy cannot let writes in', 'Right. The refusal is a gift: you now know that this needs a quiet hour or an online change tool.'],
      ['The column is used by an index', 'No index is on `total` here. The new type is the problem.'],
      ['DECIMAL cannot be made larger', 'It can, by copying the table.'] ]),
    read('The line behind the ALTER', 'Even an instant change needs a short **metadata lock** on the table. It waits for every open transaction that used the table.\n\nWorse: new queries then wait **behind** the ALTER. Set `lock_wait_timeout` low before a change. Its default is one year.', "SELECT 'end old transactions, then ALTER' AS rule_of_thumb;"),
    ask('A report transaction is open and has read `orders`. Then the ALTER runs. Why does the shop page hang?', [
      ['Its SELECT stands in the line behind the waiting ALTER', 'Right. On the real server the third connection gave up after 2 seconds, and the ALTER showed "Waiting for table metadata lock".'],
      ['The report locks every row of `orders`', 'A plain SELECT locks no rows.'],
      ['The ALTER already copies the table', 'It has not started yet. It is waiting for the report to finish.'] ], scene(['Report', 'Deploy'],
      [0, 'START TRANSACTION;'], [0, 'SELECT COUNT(*) FROM orders;'], [1, 'ALTER TABLE orders\n  ADD COLUMN note VARCHAR(40),\n  ALGORITHM=INSTANT;', 'waits', true])),
    order('A column must be renamed in a busy shop, without a moment where old code breaks. Put the steps in order.', 'Add, copy, switch, remove. Each step can be undone until the last one.', [
      ["SELECT 'add the new column, empty' AS step1;", 'Old code does not care about it.'], ["SELECT 'write both columns, and fill old rows in batches' AS step2;", 'Now the new one becomes complete.'], ["SELECT 'switch the code to read the new column' AS step3;", 'It already holds everything.'], ["SELECT 'drop the old column, days later' AS step4;", 'Only when no code uses it.'] ]) ] },
  { id: 'mysql-4-17', title: 'Change in small batches', summary: 'Large deletes without stopping', steps: [
    read('One big statement hurts', 'Deleting five million rows in one statement holds its locks until the end, and a replica falls behind. If it fails, everything is rolled back, which takes long too.\n\nDelete a **batch** at a time: `ORDER BY` a key, `LIMIT`, commit. Your program repeats until `ROW_COUNT()` is 0.', `${batch}\nSELECT ROW_COUNT() AS deleted_in_this_batch;`),
    write('Delete **5** of the lines of the orders 1 to 10, in the order of `order_id, product_id`. Then show how many rows went, as `deleted`.', { names: true, ordered: true, solution: `${batch}\n\nSELECT ROW_COUNT() AS deleted;`, hint: 'DELETE ... WHERE ... ORDER BY ... LIMIT 5, then ROW_COUNT().', done: 'Run it again and the next 5 go. At 0, the work is done.', must: [{ has: /delete[\s\S]*order by[\s\S]*limit\s+5/i, why: 'A batch needs an order and a limit: `ORDER BY order_id, product_id LIMIT 5`.' }] }),
    ask('Why does a batch delete use `ORDER BY` on a key?', [
      ['So that each batch takes a clear, predictable set of rows, on the replica too', 'Right. With LIMIT and no order, MySQL may pick any rows.'],
      ['So that the deleted rows are sorted', 'Deleted rows are gone. The order decides which go first.'],
      ['LIMIT does not work without it', 'It works, and that is the risk: which rows go is then not promised.'] ]),
    write('Move the orders 1 to 10 into `old_orders` in one transaction: copy them, delete their lines, delete them. Then show the rows of `old_orders` as `moved` and of `orders` as `kept`.', { ordered: true, names: true, start: old, solution: `${old}\n${move}`, hint: 'The lines point at the orders, so they have to go first.', done: 'A crash in the middle would leave every order in exactly one place.', must: [{ has: /start transaction[\s\S]*insert[\s\S]*delete[\s\S]*commit/i, why: 'Copy and delete inside one transaction, so that no order is lost or doubled.' }] }),
    write('A new column `town_code` is empty. Fill it with the first three letters of `town` in capitals, in **two** batches: ids 1 to 5, then 6 to 10. Change only rows where it is still empty. Then show `id` and `town_code`.', { ordered: true, start: empty, solution: `${empty}\n${fill1}\n${fill2}\n\nSELECT id, town_code FROM customers\nORDER BY id;`, hint: 'UPPER(LEFT(town, 3)), and WHERE town_code IS NULL AND id ...', done: 'Each batch is short, and running one again changes nothing.', must: [{ has: /(update[\s\S]*){2}/i, why: 'Use two UPDATE statements, one for each range of ids.' }, { has: /is null/i, why: 'Change only rows where `town_code IS NULL`, so that a batch can be run again.' }] }),
    ask('How large should a batch be?', [
      ['Small enough that one batch ends in well under a second. Measure it', 'Right. Often that is some thousands of rows, and it depends on the rows and the server.'],
      ['One row, to be safe', 'Millions of tiny transactions take far too long.'],
      ['As large as possible', 'Then you are back at one big statement.'] ]) ] },
  { id: 'mysql-4-18', title: 'Partitions', summary: 'One table in many parts', steps: [
    read('A table in parts', 'A **partitioned** table is stored in parts, here one for each year:\n\n`PARTITION BY RANGE COLUMNS (sold_at) (PARTITION p2024 VALUES LESS THAN (\'2025-01-01\'), ...)`\n\nTo you it stays one table. The practice database has no partitions, so this lesson shows what a real server did with 300,000 sales.'),
    ask('These are lines of two real plans on the table `sales`, partitioned by `sold_at`. What is **partition pruning**?', [
      ['MySQL opens only the partitions that can hold the rows', 'Right. The range on `sold_at` led to p2025 alone. The search by `id` had to look into all three.'],
      ['MySQL deletes old partitions by itself', 'Nothing is deleted without a statement from you.'],
      ['MySQL removes columns that the query does not use', 'It is about parts of the rows, not columns.'] ], { code: plans }),
    write('On a table partitioned by date, MySQL can skip parts only with a condition on the date column. Write such a range for `orders`: show `SUM(total)` as `sales` for September 2025.', { names: true, ordered: true, solution: "SELECT SUM(total) AS sales\nFROM orders\nWHERE placed_at >= '2025-09-01'\n  AND placed_at < '2025-10-01';", hint: 'From the first of September, and before the first of October.', done: 'A condition like this can use an index, and on a partitioned table it can skip whole parts.', must: [{ has: /^(?![\s\S]*(month|date_format|year|date)\s*\()/i, why: 'A function on `placed_at` hides the range from MySQL. Compare the column with two dates.' }] }),
    read('Old data leaves at once', '`ALTER TABLE sales DROP PARTITION p2024` removed 150,582 rows of the test table without deleting them one by one.\n\nThe price: the partition column must be part of **every** unique key, and partitioned tables cannot have foreign keys.', "SELECT 'drop a partition, not ten million rows' AS why;"),
    ask('You try to partition `orders` by `placed_at`. The primary key is `id`, and `order_lines` points at it. What happens on a real server?', [
      ['It is refused, because of the primary key and the foreign key', 'Right. The real errors were 1503 about the key, and 1506 about foreign keys.'],
      ['It works, and gets faster', 'Both rules stop it. You would have to change the key and give up the foreign key.'],
      ['It works, but the foreign key is ignored', 'MySQL does not drop a rule without telling you.'] ]),
    ask('Which query gets faster **because of** partitions by year?', [
      ['A total over one year that has no fitting index', 'Right. It reads one part instead of the whole table.'],
      ['A lookup of one sale by `id`', 'That now has to search in every partition.'],
      ['Every query on the table', 'Queries without the partition column must visit all parts.'] ]),
    fix('This deletes one old month in one statement. Make it a batch of at most 3 orders, oldest first, and return the count as `deleted`. Only cancelled orders without lines may go.', { names: true, ordered: true, start: "DELETE FROM order_lines WHERE order_id IN (7, 15);\n\nDELETE FROM orders\nWHERE status = 'cancelled';\n\nSELECT ROW_COUNT() AS deleted;", solution: "DELETE FROM order_lines WHERE order_id IN (7, 15);\n\nDELETE FROM orders\nWHERE status = 'cancelled'\nORDER BY placed_at, id\nLIMIT 3;\n\nSELECT ROW_COUNT() AS deleted;", hint: 'ORDER BY and LIMIT after WHERE.', done: 'Where partitions are not possible, batches do the same job.', must: [{ has: /order by[\s\S]*limit\s+3/i, why: 'Add `ORDER BY placed_at, id LIMIT 3`, so that one run stays small.' }] }) ] },
  { id: 'mysql-4-19', title: 'Memory and connections', summary: 'The buffer pool and the pool', steps: [
    read('The buffer pool', 'MySQL keeps pages of tables and indexes in memory, in the **buffer pool**. A page found there costs far less than one from disk.\n\nIts size is `innodb_buffer_pool_size`, 128 MB unless you change it. On a server that only runs MySQL, people often give it more than half of the memory.', 'SELECT * FROM pool_tests;', { db: 'ops' }),
    write('`pool_tests` holds two tests on a real server with a 60 MB table. Show `test` and the share of page requests that did **not** need the disk, as `hit_percent`, rounded to 1 decimal.', { db: 'ops', names: true, ordered: true, solution: rate, hint: '100 minus 100 times disk_reads divided by page_requests.', done: 'With the small pool, about 1 page in 10 came from disk. With the large pool, none did.', mistakes: [
      [/round\(\s*100\s*\*\s*disk_reads/i, 'That is the share that **did** need the disk. Take it away from 100.', but(rate, '100 - 100 * disk_reads', '100 * disk_reads')] ] }),
    ask('A query reads 300,000 rows. Run twice, the second run is much faster. Why?', [
      ['The pages are now in the buffer pool', 'Right. Test a change with both runs in mind. The second time still costs processor work for every row.'],
      ['MySQL 8 saved the result', 'The query cache was removed in MySQL 8.0. Results are not saved.'],
      ['The first run created an index', 'A query never creates an index.'] ]),
    write('How many more pages came from disk with the small pool? Show `pool_mb` and `disk_reads` of both tests, the most disk reads first.', { db: 'ops', ordered: true, solution: 'SELECT pool_mb, disk_reads\nFROM pool_tests\nORDER BY disk_reads DESC;', hint: 'Sort by disk_reads, from large to small.', done: 'Data that fits in the pool is read from disk once, and then from memory.', mistakes: [
      [/^(?![\s\S]*desc)/i, 'This puts the smallest number first. Add DESC.', 'SELECT pool_mb, disk_reads FROM pool_tests ORDER BY disk_reads;'] ] }),
    read('Connections are not free', 'Opening a connection costs time, and each open one costs memory. The server takes at most `max_connections`, 151 unless you change it, and then answers error 1040, **Too many connections**.\n\nA **connection pool** in the program keeps a few open, and lends them out.', 'SELECT 10 * 20 AS connections_wanted_by_10_programs;'),
    ask('Ten copies of the shop program each keep a pool of 20 connections. The server allows 151. What happens?', [
      ['Some programs get "Too many connections" when they fill their pools', 'Right. Add up the pools of all programs, and leave room for yourself.'],
      ['The server shares 151 connections fairly', 'It does not share. It refuses the ones beyond the limit.'],
      ['Nothing, because pools use no connections until a sale', 'A pool holds real connections, idle or not.'] ]),
    ask('A program takes a connection, starts a transaction, then waits 3 seconds for a payment company. What is wrong?', [
      ['It holds a connection and locks while doing nothing in the database', 'Right. Call outside services first or afterwards, and keep the transaction short.'],
      ['Nothing, as long as the pool is large', 'A larger pool only hides the wait, and the locks stay.'],
      ['The connection is closed after 1 second', 'The server waits hours before it closes an idle connection.'] ]) ] } ] }
