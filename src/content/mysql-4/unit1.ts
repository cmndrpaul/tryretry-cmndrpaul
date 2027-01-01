import { ask, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { but } from './data.ts'

const entry = '# Query_time: 0.063957  Lock_time: 0.000004\n# Rows_sent: 20  Rows_examined: 496020\nSELECT id, placed_at FROM orders\nORDER BY placed_at, id LIMIT 20 OFFSET 196000;'
const total = 'SELECT query_text, runs, total_ms\nFROM query_stats\nORDER BY total_ms DESC\nLIMIT 3;'
const waste = 'SELECT query_text, ROUND(rows_examined / rows_sent) AS per_row\nFROM query_stats\nORDER BY per_row DESC;'
const byShape = 'SELECT query_text, COUNT(*) AS times, MAX(query_time) AS slowest\nFROM slow_log\nGROUP BY query_text\nORDER BY SUM(query_time) DESC;'
const newTree = '-> Limit: 20 row(s)  (actual time=62.3..62.3 rows=20)\n  -> Sort: orders.placed_at  (actual time=62.3..62.3 rows=20)\n    -> Filter: (orders.status = \'new\')\n       (rows=299520) (actual time=0.891..61.9 rows=3000)\n      -> Table scan on orders\n         (rows=299520) (actual time=0.874..45.5 rows=300000)'
const fastTree = '-> Limit: 20 row(s)  (actual time=0.592..0.595 rows=20)\n  -> Index lookup on orders using by_status_placed\n     (status=\'new\')  (rows=3000)\n     (actual time=0.591..0.593 rows=20)'
const loopTree = '-> Nested loop inner join  (actual time=0.03..0.758 rows=722 loops=1)\n  -> Covering index range scan on o using by_placed\n     (actual time=0.0201..0.0753 rows=481 loops=1)\n  -> Index lookup on l using PRIMARY (order_id=o.id)\n     (actual time=0.0009..0.0012 rows=1.5 loops=481)'

export const unit1: Unit = { title: 'Find the slow ones', lessons: [
  { id: 'mysql-4-1', title: 'The slow query log', summary: 'Let the server write it down', steps: [
    read('A shop that feels slow', 'Woolly Heron sells yarn on the web. During the sale, pages take seconds, and everyone has a guess why.\n\nDo not guess. MySQL can write every slow statement into the **slow query log**. Turn on `slow_query_log`, and set `long_query_time`, the limit in seconds. It is 10 unless you change it, which is far too high for a shop page.', 'SELECT id, name, stock\nFROM products\nWHERE stock < 10\nORDER BY stock;'),
    ask('This is a real entry from the log of the shop. What is the warning sign?', [
      ['It read 496,020 rows to send 20', 'Right. About 25,000 rows were read for each row that reached the customer.'],
      ['It waited a long time for a lock', 'Lock_time is 0.000004 seconds, so it hardly waited at all.'],
      ['0.06 seconds is longer than the default limit of 10', 'It is much shorter than 10 seconds. It is here only because the limit was lowered to 0.05.'],
      ['It sends too many rows', 'It sends 20 rows, which is one page. The problem is what it reads first.'] ], { code: entry }),
    gap('Record every statement that takes more than half a second. These are the two lines that you send to a real server; here you complete them as text in a query.', "SELECT 'SET GLOBAL ___ = 1;' AS first,\n  'SET GLOBAL ___ = 0.5;' AS second;", 'Both settings work while the server runs. Put them in the configuration file too, or a restart forgets them.', [
      [['slow_query_log', 'This is the switch that turns the log on and off.'], ['general_log', 'The general log writes **every** statement, fast ones too. On a busy shop it grows very quickly.'], ['long_query_time', 'This is the limit, not the switch.']],
      [['long_query_time', 'The limit in seconds, and it may have decimals.'], ['max_execution_time', 'That one stops a SELECT that runs too long. It records nothing.'], ['lock_wait_timeout', 'That is how long a statement waits for a lock before it gives up.']] ]),
    read('Read the log like data', 'One slow statement that runs once a week is not your problem. Look for the shapes that come back again and again.\n\nThe table `slow_log` holds seven entries from the log of the shop. Now you can group and sort them like any other data.', 'SELECT query_time, rows_examined, query_text\nFROM slow_log\nORDER BY query_time DESC\nLIMIT 3;', { db: 'stats' }),
    write('Which entry read the most rows? Show `query_text` and `rows_examined` of that one entry.', { db: 'stats', solution: 'SELECT query_text, rows_examined\nFROM slow_log\nORDER BY rows_examined DESC\nLIMIT 1;', hint: 'Sort by the number of rows read, largest first, and keep one row.', done: 'The deeper the page, the more rows MySQL reads. You fix that in the next unit.', mistakes: [
      [/order by query_time/i, 'That gives the entry that took longest. Here you look for the most rows read.', 'SELECT query_text, rows_examined FROM slow_log ORDER BY query_time LIMIT 1;'],
      [/^(?!.*desc)/i, 'This sorts from small to large, so you get the entry that read the fewest rows. Add DESC.', 'SELECT query_text, rows_examined FROM slow_log ORDER BY rows_examined LIMIT 1;'] ] }),
    write('Group the log by `query_text`. Show `query_text`, the number of entries as `times` and the largest `query_time` as `slowest`. Put the group with the largest **sum** of time first.', { db: 'stats', ordered: true, names: true, solution: byShape, hint: 'GROUP BY the text. You may sort by a total that you do not show.', done: 'The pages with a large OFFSET cost far more time than the best sellers report.', mistakes: [
      [/order by (max|slowest)/i, 'That sorts by the single slowest run. A query that runs often can cost more in total: use SUM(query_time).', but(byShape, 'SUM(query_time)', 'slowest')],
      [/order by (count|times)/i, 'That sorts by how often it happened. Sort by the total time, SUM(query_time).', but(byShape, 'SUM(query_time)', 'times')] ] }),
    ask('The log is on, with a limit of 1 second. A query takes 0.04 seconds and runs 50 times for each page view. Will the log show it?', [
      ['No, every single run is under the limit', 'Right. The log looks at one run at a time. The next lesson shows a tool that adds them up.'],
      ['Yes, because 50 runs make 2 seconds', 'The log never adds runs together. Each one is compared with the limit on its own.'],
      ['Yes, the log records every SELECT', 'Only statements over the limit are written, unless you turn on other settings.'] ]) ] },
  { id: 'mysql-4-2', title: 'Which query costs most?', summary: 'Add up every shape of query', steps: [
    read('Every shape, added up', 'MySQL keeps a running total for each **shape** of statement in `performance_schema`, in the table `events_statements_summary_by_digest`.\n\nValues become `?`, so `id = 7` and `id = 12` count as one shape. It records the number of runs, the total time and the rows read. The table `query_stats` is a short copy of it.', 'SELECT query_text, runs, avg_ms\nFROM query_stats\nORDER BY avg_ms DESC;', { db: 'stats' }),
    write('Find the three shapes that cost the most time **in total**. Show `query_text`, `runs` and `total_ms`, most expensive first.', { db: 'stats', ordered: true, solution: total, hint: 'Sort by the column with all the time added up, and keep three rows.', done: 'Start your work at the top of this list. Making the product lookup faster would win almost nothing.', mistakes: [
      [/order by avg_ms/i, 'That sorts by the time of one run. The server spends its day on the total: sort by total_ms.', but(total, 'ORDER BY total_ms', 'ORDER BY avg_ms')],
      [/order by runs/i, 'The shapes that run most often are cheap here. Sort by total_ms.', but(total, 'ORDER BY total_ms', 'ORDER BY runs')] ] }),
    ask('`products WHERE id = ?` runs 900 times at 0.07 ms. `orders WHERE status = ?` runs 60 times at 40 ms. Where do you start?', [
      ['With the orders query: 2,411 ms in total against 59 ms', 'Right. Runs times average gives the cost, and the orders query wins by far.'],
      ['With the product query, because it runs 15 times as often', 'Even if it took no time at all, you would save only 59 ms.'],
      ['With neither, because both take under a tenth of a second', 'Sixty runs of 40 ms already keep a processor busy for over 2 seconds, and a sale brings many more.'] ]),
    read('Rows read for each row sent', 'Time changes with the load of the server. The rows that a query reads for each row that it sends say more about the query itself.\n\nA number near 1 means that an index takes MySQL straight there. A number in the thousands means that MySQL reads much and throws it away.', 'SELECT ROUND(18001200 / 1200) AS read_for_each_row_sent;'),
    write('For every shape, show `query_text` and how many rows it read for each row sent, as `per_row`. Round to a whole number. Worst first.', { db: 'stats', ordered: true, names: true, solution: waste, hint: 'Divide the rows read by the rows sent, and give the result the name `per_row`.', done: 'Four shapes waste thousands of rows or more. Those are the ones that an index or a new query can help.', mistakes: [
      [/rows_sent ?\/ ?rows_examined/i, 'The division is the wrong way round. Rows examined go first.', but(waste, 'rows_examined / rows_sent', 'rows_sent / rows_examined')],
      [/^(?!.*round)/i, 'These are the right shares, with decimals. Put ROUND around the division, as asked.', but(waste, 'ROUND(rows_examined / rows_sent)', 'rows_examined / rows_sent')] ] }),
    write('Show `query_text` of the shapes that are **both**: more than 100 ms in total, and more than 20,000 rows read for each row sent. Sort by `total_ms`, largest first.', { db: 'stats', ordered: true, solution: 'SELECT query_text\nFROM query_stats\nWHERE total_ms > 100 AND rows_examined / rows_sent > 20000\nORDER BY total_ms DESC;', hint: 'Two conditions in WHERE, joined with AND.', done: 'This is your work list for the shop.', mistakes: [
      [/ or /i, 'OR keeps a shape that passes only one test. Both must be true.', 'SELECT query_text FROM query_stats WHERE total_ms > 100 OR rows_examined / rows_sent > 20000 ORDER BY total_ms DESC;'] ] }),
    ask('The real column `SUM_TIMER_WAIT` shows 2411000000000 for one shape. What unit is it?', [
      ['Picoseconds, so divide by 1,000,000,000 to get milliseconds', 'Right. performance_schema measures time in picoseconds, and this is 2,411 ms.'],
      ['Milliseconds', 'Then it would be 76 years. performance_schema uses a far smaller unit.'],
      ['Rows', 'The word TIMER tells you that it is time. Rows have their own columns, such as SUM_ROWS_EXAMINED.'] ]) ] },
  { id: 'mysql-4-3', title: 'Read the tree', summary: 'What EXPLAIN ANALYZE measured', steps: [
    read('A plan that ran', '`EXPLAIN` shows what MySQL intends to do. `EXPLAIN ANALYZE` **runs** the query and shows what happened, as a tree.\n\nRead it from the inside out: the deepest line starts, and passes rows up. Each line has the time in milliseconds until the first and the last row, and the rows it gave.\n\nThe practice database cannot do this. The trees here come from a real MySQL 8.', "SELECT id, customer_id, placed_at\nFROM orders\nWHERE status = 'new'\nORDER BY placed_at\nLIMIT 20;"),
    ask('This is that query on 300,000 orders, shortened. Where does the work happen?', [
      ['All 300,000 rows are read, and 297,000 are thrown away by the filter', 'Right. The scan gives 300,000 rows and the filter keeps 3,000. No index helps with `status`.'],
      ['In the Limit, which takes 62.3 ms', 'The times of a line include everything under it. The limit itself does almost nothing.'],
      ['In the sort, because sorting 300,000 rows is slow', 'The sort gets only the 3,000 rows that passed the filter. Its time is mostly the time of the lines under it.'] ], { code: newTree }),
    ask('After `CREATE INDEX by_status_placed ON orders (status, placed_at)`, the tree looks like this. Why is there no Sort line any more?', [
      ['The index already holds the new orders in the order of `placed_at`', 'Right. Inside one status, the entries are sorted by time, so MySQL reads 20 and stops.'],
      ['MySQL stopped sorting because of LIMIT', 'LIMIT alone does not remove a sort. Without a fitting order, all rows must be seen first.'],
      ['The sort happens but is not shown', 'EXPLAIN ANALYZE shows every step that ran. There was no sort.'] ], { code: fastTree }),
    read('Times are for one loop', 'A line can run many times. `loops=481` means 481 times, and then `actual time` and `rows` are the **average of one run**.\n\nMultiply them. A line that looks tiny can be the most expensive one in the tree.', 'SELECT ROUND(481 * 0.0012, 2) AS ms,\n  ROUND(481 * 1.5) AS rows_found;'),
    says('In this tree from the real server, about how many rows does the lookup on `l` give altogether?', 'SELECT ROUND(481 * 1.5) AS rows_found;', [
      ['722', 'Right. 481 loops of 1.5 rows on average, and the join line above shows the same 722.'],
      ['2', 'That is one loop, rounded. The lookup ran 481 times.'],
      ['481', 'That is the number of loops, one for each order. Each order has 1.5 lines on average.'] ], { probe: loopTree }),
    ask('Which warning belongs to `EXPLAIN ANALYZE`?', [
      ['It really runs the query, so a slow query takes just as long', 'Right. On a busy server, think before you run it on a query that takes minutes.'],
      ['It changes the plan that other people get', 'It only looks. Other connections are planned as always.'],
      ['It works only after `ANALYZE TABLE`', 'The two share a word but nothing else. EXPLAIN ANALYZE works at any time.'] ]),
    order('Put the four steps of tuning one query in a good order.', 'Measure, look, change one thing, measure again. Without the second measurement you only hope.', [
      ["SELECT 'Find the query that costs most in total' AS step1;", 'First choose what is worth your time.'], ["SELECT 'Run EXPLAIN ANALYZE and find the expensive line' AS step2;", 'Look before you change anything.'], ["SELECT 'Add one index or rewrite one part' AS step3;", 'Change one thing, so that you know what helped.'], ["SELECT 'Compare the time and the results with before' AS step4;", 'A faster query with other results is a bug.'] ]) ] },
  { id: 'mysql-4-4', title: 'How MySQL guesses', summary: 'Statistics and histograms', steps: [
    read('A plan rests on a guess', 'Before it runs a query, MySQL has to guess how many rows each step will give. It uses **statistics** about the tables and indexes, taken from a sample.\n\n`ANALYZE TABLE orders` takes a fresh sample. It is worth running after a large load or delete, when the old numbers no longer fit.', 'SELECT status, COUNT(*) AS orders_now\nFROM orders\nGROUP BY status\nORDER BY orders_now DESC;'),
    ask('On the real server, 3,000 of 300,000 orders are new. The column has no index. What did MySQL guess for `WHERE status = \'new\'`?', [
      ['74,880 rows, a quarter of the table', 'Right. `status` is an ENUM with four words, and without anything better MySQL assumes that each word is equally common.'],
      ['3,000 rows, because it counts them first', 'It never counts first, because counting would cost as much as the query.'],
      ['300,000 rows, because there is no index', 'The scan reads 300,000, but the guess for the filter is lower.'] ], { code: "-> Filter: (orders.status = 'new')  (rows=74880)\n  -> Table scan on orders  (rows=299520)" }),
    read('A histogram', 'A **histogram** tells MySQL how often each value of a column appears, even without an index:\n\n`ANALYZE TABLE orders UPDATE HISTOGRAM ON status;`\n\nOn the real server the guess then became 2,995. It does not update itself when the data changes, and it does not make reading any faster. It only helps MySQL choose.'),
    ask('After the histogram, what does the same query do?', [
      ['It still reads the whole table, and MySQL now knows that few rows will pass', 'Right. A histogram is knowledge, not a way to find rows. The better guess matters when a join follows.'],
      ['It reads only 3,000 rows', 'Only an index can take MySQL to those rows. A histogram holds no pointers to them.'],
      ['It gives other results', 'Statistics change how MySQL works, never what a query returns.'] ], { code: "-> Filter: (orders.status = 'new')  (rows=2995)\n  -> Table scan on orders  (rows=299520)" }),
    write('A histogram stores shares like these. Show each `status` with its share of all orders as a percentage, as `percent`, rounded to 1 decimal. Largest share first.', { ordered: true, names: true, solution: 'SELECT status,\n  ROUND(100 * COUNT(*) / (SELECT COUNT(*) FROM orders), 1) AS percent\nFROM orders\nGROUP BY status\nORDER BY percent DESC;', hint: 'Divide the count of each group by a subquery that counts all orders.', done: 'In the shop almost every third order is not sent. A real shop has far fewer, and that is what a histogram records.', mistakes: [
      [/\/ count\(\*\)/i, 'Inside a group, COUNT(*) counts only that group. Get the total with a subquery.', 'SELECT status, ROUND(100 * COUNT(*) / COUNT(*), 1) AS percent FROM orders GROUP BY status ORDER BY percent DESC;'] ] }),
    write('An index helps most when a value is rare. Show the `status` values that fewer than 5 orders have, with their count as `orders_in_it`, sorted by `status`.', { names: true, ordered: true, solution: 'SELECT status, COUNT(*) AS orders_in_it\nFROM orders\nGROUP BY status\nHAVING COUNT(*) < 5\nORDER BY status;', hint: 'The condition is about a group, so it comes after GROUP BY.', done: 'Both are rare values, and a query for one of them gains a lot from an index.', mistakes: [
      [/where count/i, 'WHERE looks at single rows, before they are grouped. A condition on a count goes in HAVING.', 'SELECT status, COUNT(*) AS orders_in_it FROM orders WHERE COUNT(*) < 5 GROUP BY status;'] ] }),
    ask('A query was fast for a year. This morning someone loaded ten million old orders, and now it is slow with the same code. What do you try first?', [
      ['`ANALYZE TABLE`, then look at the plan again', 'Right. The statistics may still describe the small table. It is cheap and changes no data.'],
      ['Restart the server', 'A restart empties the cache, which makes things worse at first, and it does not look at your table.'],
      ['Delete every index and create them again', 'That is slow and risky. First find out what MySQL thinks now.'] ]) ] } ] }
