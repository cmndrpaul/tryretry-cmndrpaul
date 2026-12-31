import { ask, fix, gap, read, write } from '../make.ts'
import type { Unit } from '../types.ts'

const db = 'big', mk = 'market'

export const unit3: Unit = { title: 'Fast on large tables', lessons: [
  { id: 'postgresql-3-9', title: 'How the database finds a row', summary: 'EXPLAIN, and your first index', steps: [
    read('Read 20,000 rows to find one', 'The table `sales` has 20,000 rows. Without help, the database must look at each of them to find one receipt.\n\n`EXPLAIN` in front of a query shows the **plan**, and does not run it. `Seq Scan` means: read the whole table from the start to the end. `(COSTS OFF)` hides the estimates, so the plan is short.', `EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE receipt = 'R-110000';`, { db }),
    read('A sorted copy', 'An **index** is a sorted copy of a column, with the place of each row. In a sorted list you find a value in a few steps, however long the list is. That is why a phone book is sorted.\n\nThe plan changes to `Index Scan`. `Index Cond` is the condition that was answered by the index.', `CREATE INDEX sales_receipt_idx ON sales (receipt);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE receipt = 'R-110000';`, { db }),
    write('Support looks up customers by email all day. Create the index `sales_email_idx` on the column `email`. The plan below shows whether it is used.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE email = 'buyer77@example.com';`, solution: `CREATE INDEX sales_email_idx ON sales (email);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE email = 'buyer77@example.com';`, hint: 'CREATE INDEX, a name, ON the table, and the column in brackets.', done: 'A **bitmap** scan. The index names several places, and the table is then read in the order in which the rows lie on the disk. For a handful of rows, that is normal and good.', mistakes: [
      [/create index (?!sales_email_idx)\w+/i, 'The plan shows the name of the index, and the task asks for `sales_email_idx`.', "CREATE INDEX email_idx ON sales (email); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE email = 'buyer77@example.com';"],
      [/on sales ?\((?!email)/i, 'The index is on another column, so it does not help this query. The plan still says Seq Scan.', "CREATE INDEX sales_email_idx ON sales (receipt); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE email = 'buyer77@example.com';"] ] }),
    { t: 'match', q: 'You will meet these words in every plan. What do they mean?', bank: ['read the whole table', 'find rows with the index', 'answered by the index', 'checked row by row', 'answered without the table'], done: 'Look for these five first. A plan is read from the inside out: the line that is furthest to the right happens first.', rows: [
      { label: 'Seq Scan', answer: 'read the whole table', why: 'Seq is short for sequential, one row after the other.' },
      { label: 'Index Scan', answer: 'find rows with the index', why: 'It goes through the sorted copy, and then fetches the rows from the table.' },
      { label: 'Index Cond', answer: 'answered by the index', why: 'Only the matching part of the index is read. This is what you want to see.' },
      { label: 'Filter', answer: 'checked row by row', why: 'The row was already read, and only then compared. Many rows may be read for nothing.' },
      { label: 'Index Only Scan', answer: 'answered without the table', why: 'All needed columns are in the index itself, so the table is hardly touched.' } ] },
    ask('You search with `WHERE id = 500`, and never created an index on `id`. What will the plan say?', [
      ['Index Scan, on the index of the primary key', 'Right. PostgreSQL creates an index for every PRIMARY KEY and UNIQUE. A foreign key does **not** get one, so you often add that yourself.'],
      ['Seq Scan, because no index was created', 'A primary key must be checked at every insert, so it always comes with an index.'],
      ['An error', 'A query never fails because an index is missing. It is only slower.'] ], { db, code: `EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE id = 500;` }),
    read('Sorted already', 'An index also helps with ORDER BY. For "the three largest sales", the database has to read and sort all rows, or it takes the last three entries of an index on `amount`.\n\nHere it is without the index. The plan has a `Sort`, and under it a `Seq Scan`.', `EXPLAIN (COSTS OFF)
SELECT * FROM sales
ORDER BY amount DESC
LIMIT 3;`, { db }),
    write('Make the Sort disappear. Create the index `sales_amount_idx`, so that the three largest sales are read from the end of the index.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT * FROM sales
ORDER BY amount DESC
LIMIT 3;`, solution: `CREATE INDEX sales_amount_idx ON sales (amount);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
ORDER BY amount DESC
LIMIT 3;`, hint: 'A normal index on `amount` is enough. It can be read in both directions.', done: '`Index Scan Backward`: from the largest to the smallest, and it stops after three.', mistakes: [
      [/\( ?amount desc ?\)/i, 'That works, but it is not needed. A normal index can be read backward too, and the plan expects that.', 'CREATE INDEX sales_amount_idx ON sales (amount DESC); EXPLAIN (COSTS OFF) SELECT * FROM sales ORDER BY amount DESC LIMIT 3;'],
      [/^(?!.*create index)/i, 'The plan still sorts. Create the index above it first.', 'EXPLAIN (COSTS OFF) SELECT * FROM sales ORDER BY amount DESC LIMIT 2;'] ] }),
    read('What really happened', 'EXPLAIN shows what the database **plans**. `EXPLAIN ANALYZE` runs the query and adds what happened: real row counts, and by default also times.\n\nHere 19,999 rows were read for nothing. Be careful: with a DELETE, the rows are really deleted. In that case, put it between BEGIN and ROLLBACK.', `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)
SELECT * FROM sales
WHERE receipt = 'R-110000';`, { db }),
    write('The dashboard shows how many sales there were on one day. Show the plan (with `COSTS OFF`) of a query that counts the rows with `sold_on` equal to `2025-03-01`, after creating the index `sales_sold_on_idx` for it.', { db, solution: `CREATE INDEX sales_sold_on_idx ON sales (sold_on);

EXPLAIN (COSTS OFF)
SELECT COUNT(*) FROM sales
WHERE sold_on = '2025-03-01';`, hint: 'First the index on `sold_on`, then `EXPLAIN (COSTS OFF)` in front of the query.', done: '`Index Only Scan`. To count, the database needs nothing but the index.', mistakes: [
      [/^(?!.*explain)/i, 'This runs the query. Put `EXPLAIN (COSTS OFF)` in front of it to see the plan.', "CREATE INDEX sales_sold_on_idx ON sales (sold_on); SELECT COUNT(*) FROM sales WHERE sold_on = '2025-03-01';"],
      [/explain select/i, 'Without `(COSTS OFF)`, the plan also shows estimated numbers. Hide them here.', "CREATE INDEX sales_sold_on_idx ON sales (sold_on); EXPLAIN SELECT COUNT(*) FROM sales WHERE sold_on = '2025-03-01';"] ] }) ] },

  { id: 'postgresql-3-10', title: 'Two columns, one index', summary: 'Why the order of the columns matters', steps: [
    read('Sorted by the first, then by the second', 'An index can hold several columns. It is sorted by the first one, and only rows with the same first value are sorted by the second. A phone book does this with last name and first name.\n\nHere both conditions are answered by one index.', `CREATE INDEX sales_email_day_idx
  ON sales (email, sold_on);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE email = 'buyer77@example.com'
  AND sold_on >= '2025-01-01';`, { db }),
    ask('The index is on `(email, sold_on)`. Which search does it help **least**?', [
      ["`WHERE sold_on = '2025-03-01'`", 'Right. The days are spread over all emails, like first names in a phone book. In this table the plan falls back to a Seq Scan.'],
      ["`WHERE email = 'buyer77@example.com'`", 'This works very well. All rows of one email stand together, so a separate index on `email` is not needed any more.'],
      ["`WHERE email = 'buyer77@example.com' ORDER BY sold_on`", 'This is the best case: the rows of one email are together, and already sorted by day.'] ]),
    read('See it fail', 'The same index, but only the second column in the search. The database reads the whole table, because that is cheaper than walking through every email.\n\nPostgreSQL 18 and newer can sometimes jump through such an index, when the first column has only a few different values. Do not build on it.', `CREATE INDEX sales_email_day_idx
  ON sales (email, sold_on);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE sold_on = '2025-03-01';`, { db }),
    gap('The shop page shows the latest sales of one shop. Choose the index.', `CREATE INDEX sales_shop_day_idx
  ON sales (___, ___);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE shop = 'Cebu'
ORDER BY sold_on DESC
LIMIT 5;`, 'First the column with `=`, then the one you sort by. The entries for Cebu are together, and the newest is at the end.', [
      [['shop', 'The column that you compare with `=` comes first.'], ['sold_on', 'Then the sales of all shops are mixed, and the database must skip the other shops on the way.'], ['id', 'The query does not ask for an id.']],
      [['sold_on', 'Inside one shop, the rows are sorted by day. No Sort is needed.'], ['shop', 'The shop is needed first, to bring the rows of one shop together.'], ['amount', 'The query does not sort by amount.']] ], { db }),
    write('A new report: the three largest sales of the shop `Davao`. Create the index `sales_shop_amount_idx` that fits this query best.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE shop = 'Davao'
ORDER BY amount DESC
LIMIT 3;`, solution: `CREATE INDEX sales_shop_amount_idx ON sales (shop, amount);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE shop = 'Davao'
ORDER BY amount DESC
LIMIT 3;`, hint: 'Which column has the `=`, and which one is sorted?', done: 'No Sort in the plan. It reads three entries, and stops.', must: [{ has: /on (public\.)?sales( using btree)? ?\( ?shop/i, why: 'The plan looks good, but this index is sorted by amount first. The database walks past the sales of the other shops on the way. Put the column with `=` first.' }], mistakes: [
      [/\( ?shop ?\)/i, 'This finds the shop, but the plan still has a `Sort`. Add the column that is sorted.', "CREATE INDEX sales_shop_amount_idx ON sales (shop); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE shop = 'Davao' ORDER BY amount DESC LIMIT 3;"] ] }),
    ask('For `WHERE shop = \'Cebu\' AND sold_on >= \'2025-12-01\'`, which index is better?', [
      ['`(shop, sold_on)`', 'Right. First `=`, then the range. All matching rows stand next to each other, from the first of December to the end of Cebu.'],
      ['`(sold_on, shop)`', 'The range comes first here, so all shops of these days are read, and three of four entries are thrown away.'],
      ['Two indexes, one for each column', 'PostgreSQL can combine them, but it reads more, and both have to be kept up to date. One fitting index is better.'] ]),
    fix('Someone created three indexes. Two queries need them: all sales of one email, and the latest sales of one email. **One** index is enough for both. Remove the others from this script, and keep the names as they are.', { db, start: `CREATE INDEX sales_email_idx ON sales (email);
CREATE INDEX sales_email_day_idx ON sales (email, sold_on);
CREATE INDEX sales_day_email_idx ON sales (sold_on, email);

SELECT indexname FROM pg_indexes
WHERE tablename = 'sales';`, solution: `CREATE INDEX sales_email_day_idx ON sales (email, sold_on);

SELECT indexname FROM pg_indexes
WHERE tablename = 'sales';`, hint: 'An index on two columns can do everything that an index on its first column can do.', done: 'The view `pg_indexes` lists all indexes. Each one you do not need costs space, and slows down every INSERT.', mistakes: [
      [/create index sales_email_idx/i, 'This one finds the email, but does not help with the latest sales. The one with two columns does both.', "CREATE INDEX sales_email_idx ON sales (email); SELECT indexname FROM pg_indexes WHERE tablename = 'sales';"],
      [/create index sales_day_email_idx/i, 'This one starts with the day, so the rows of one email are spread all over it.', "CREATE INDEX sales_day_email_idx ON sales (sold_on, email); SELECT indexname FROM pg_indexes WHERE tablename = 'sales';"] ] }) ] },

  { id: 'postgresql-3-11', title: 'When the index is ignored', summary: 'Four reasons, and what to do', steps: [
    read('A function hides the column', 'The index holds the emails exactly as they are. If you search for `lower(email)`, that is another value, and it is not in the index. The plan falls back to a Seq Scan.\n\nThis happens a lot, and nothing warns you. The query is right, only slow.', `CREATE INDEX sales_email_idx ON sales (email);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE lower(email) = 'buyer77@example.com';`, { db }),
    write('An index can store the result of an expression. Change the index, so that a search with `lower(email)` uses it. Call it `sales_email_lower_idx`.', { db, start: `CREATE INDEX sales_email_lower_idx ON sales (email);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE lower(email) = 'buyer77@example.com';`, solution: `CREATE INDEX sales_email_lower_idx ON sales (lower(email));

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE lower(email) = 'buyer77@example.com';`, hint: 'Write the same expression into the brackets of the index.', done: 'An **expression index**. The query must use the same expression, otherwise the index does not fit.', mistakes: [
      [/where email ?=/i, 'This changes the question. Someone who signed up as `Buyer77@...` would not be found. Keep `lower(email)` in the query and change the index.', "CREATE INDEX sales_email_lower_idx ON sales (email); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE email = 'buyer77@example.com';"] ] }),
    fix('This report counts the sales of March 2025. The index on `sold_on` is ignored, because the column is inside a function. Write the condition with two dates instead: from the first of March, up to but not including the first of April.', { db, start: `CREATE INDEX sales_sold_on_idx ON sales (sold_on);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE to_char(sold_on, 'YYYY-MM') = '2025-03';`, solution: `CREATE INDEX sales_sold_on_idx ON sales (sold_on);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE sold_on >= '2025-03-01' AND sold_on < '2025-04-01';`, hint: '`sold_on >= ...` AND `sold_on < ...`, with the plain column on the left.', done: 'Keep the column alone on one side, and do the calculation on the other side. That is the most useful habit for fast queries.', mistakes: [
      [/between/i, 'The index is used, and for a date it even gives the same rows. But with a time in the column, the last day would be cut off, so use `>=` and `<`.', "CREATE INDEX sales_sold_on_idx ON sales (sold_on); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE sold_on BETWEEN '2025-03-01' AND '2025-03-31';"],
      [/(date_trunc|extract|to_char) ?\(/i, 'The column is still inside a function, so the index is not used.', "CREATE INDEX sales_sold_on_idx ON sales (sold_on); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE date_trunc('month', sold_on) = '2025-03-01';"] ] }),
    read('Nearly everything matches', 'Nearly all sales have the status `done`. Going through an index and then fetching almost every row is slower than reading the table once. So PostgreSQL ignores the index, and that is **right**.\n\nThe same index is used for `waiting`, which only 100 rows have. The database knows this from statistics that it collects about each column.', `CREATE INDEX sales_status_idx ON sales (status);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE status = 'done';`, { db }),
    { t: 'match', q: 'There is a normal index on each of these columns. Which searches can use it well?', bank: ['uses the index', 'function on the column', 'open start', 'too many rows'], done: 'Before you add an index, ask whether the query could use it at all.', rows: [
      { label: "sold_on >= '2025-12-01'", answer: 'uses the index', why: 'The column stands alone, and only a small part of the table matches.' },
      { label: 'sold_on + 30 >= CURRENT_DATE', answer: 'function on the column', why: 'You calculate with the column. Write `sold_on >= CURRENT_DATE - 30` instead.' },
      { label: "receipt LIKE '%0777'", answer: 'open start', why: 'The index is sorted by the first letters, and these are not known.' },
      { label: "status = 'done'", answer: 'too many rows', why: 'More than nine of ten rows match, so reading the table is faster.' } ] },
    read('Searching for a beginning', "`LIKE 'R-1077%'` has a known beginning, so a sorted list can help. On most real servers, a normal index is **not** used for it, because it is sorted by the rules of a language.\n\nAdd `text_pattern_ops` after the column, and the index is sorted letter by letter. That works everywhere.", `CREATE INDEX sales_receipt_start_idx
  ON sales (receipt text_pattern_ops);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE receipt LIKE 'R-1077%';`, { db }),
    write('Staff type the beginning of an email to find a customer. Create the index `sales_email_start_idx`, which also works on a normal server for `LIKE \'buyer39%\'`. Then show the plan of `SELECT * FROM sales WHERE email LIKE \'buyer39%\'`, with `COSTS OFF`.', { db, solution: `CREATE INDEX sales_email_start_idx
  ON sales (email text_pattern_ops);

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE email LIKE 'buyer39%';`, hint: 'Two words inside the brackets of the index: the column, and how it is sorted.', done: 'For an ending or a part in the middle, you need another kind of index. It comes in the unit about typing mistakes.', must: [{ has: /text_pattern_ops|collate "c"/i, why: 'It works in this practice database, which sorts by plain letters. On most servers it would not. Add `text_pattern_ops` after the column.' }], mistakes: [
      [/like '%/i, 'With `%` at the start, the beginning is unknown, and no sorted list can help.', "CREATE INDEX sales_email_start_idx ON sales (email text_pattern_ops); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE email LIKE '%buyer39%';"] ] }),
    ask('A query on a table with 40 rows does not use your new index. What is the most likely reason?', [
      ['The table is so small that reading it whole is faster', 'Right. All 40 rows are read in one go. Test indexes with as many rows as you will have in real life.'],
      ['The index is broken', 'Indexes are kept up to date with every change. A broken one is very rare.'],
      ['EXPLAIN must be run twice', 'The plan does not depend on how often you ask. It depends on the size and the statistics of the table.'] ]) ] },

  { id: 'postgresql-3-12', title: 'Small, exact indexes', summary: 'Partial, covering, and what an index costs', steps: [
    read('Every index has a price', 'With each INSERT, every index of the table gets a new entry, and most updates cost extra too. Indexes also take space.\n\n`pg_relation_size` gives the size, and `pg_size_pretty` makes it readable. Here one index on a short text is already almost a third of the table.', `CREATE INDEX sales_receipt_idx ON sales (receipt);
CREATE INDEX sales_day_idx ON sales (sold_on);

SELECT
  pg_size_pretty(pg_relation_size('sales')) AS the_table,
  pg_size_pretty(pg_relation_size('sales_receipt_idx')) AS receipt,
  pg_size_pretty(pg_relation_size('sales_day_idx')) AS day;`, { db }),
    read('Index only what you search', 'You know the partial index as a way to say "unique, but only for these rows". It is good for speed too. With WHERE, the index holds only the rows that matter.\n\nThe office looks at waiting sales, 100 of 20,000. The index has only 100 entries, so it is tiny.', `CREATE INDEX sales_waiting_idx ON sales (sold_on)
WHERE status = 'waiting';

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE status = 'waiting'
ORDER BY sold_on
LIMIT 3;`, { db }),
    write('The office also checks **returned** sales, always by the newest day. Create the partial index `sales_returned_idx` on `sold_on` for them.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE status = 'returned'
ORDER BY sold_on DESC
LIMIT 5;`, solution: `CREATE INDEX sales_returned_idx ON sales (sold_on)
WHERE status = 'returned';

EXPLAIN (COSTS OFF)
SELECT * FROM sales
WHERE status = 'returned'
ORDER BY sold_on DESC
LIMIT 5;`, hint: 'The same as the example, with another status after WHERE.', done: 'The plan shows no `Filter`. Every entry of this index is a returned sale.', mistakes: [
      [/on sales ?\( ?status ?, ?sold_on ?\)/i, 'That works, but it holds all 20,000 rows. The task asks for an index with only the returned ones: add `WHERE status = \'returned\'`.', "CREATE INDEX sales_returned_idx ON sales (status, sold_on); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE status = 'returned' ORDER BY sold_on DESC LIMIT 5;"],
      [/on sales ?\( ?sold_on ?\) ?;/i, 'This holds all sales, and the plan has a `Filter` that throws most of them away. Add a WHERE to the index.', "CREATE INDEX sales_returned_idx ON sales (sold_on); EXPLAIN (COSTS OFF) SELECT * FROM sales WHERE status = 'returned' ORDER BY sold_on DESC LIMIT 5;"] ] }),
    ask('The partial index `sales_waiting_idx` exists. Which query can use it?', [
      ["`WHERE status = 'waiting' AND sold_on < '2024-02-01'`", 'Right. The query itself says that only waiting sales are wanted, so the index has every row it needs.'],
      ["`WHERE sold_on < '2024-02-01'`", 'This asks for all sales of January 2024. The index knows only the waiting ones, so it would give a wrong answer.'],
      ["`WHERE status <> 'done'`", 'Returned sales belong to this answer too, and they are not in the index.'] ]),
    read('Take a column along', 'An index scan normally visits the table too, to fetch the other columns. With `INCLUDE`, the index carries extra columns that are not sorted, only stored.\n\nIf everything the query needs is in the index, you get an `Index Only Scan`.', `CREATE INDEX sales_receipt_idx
  ON sales (receipt) INCLUDE (amount);

EXPLAIN (COSTS OFF)
SELECT amount FROM sales
WHERE receipt = 'R-110000';`, { db }),
    write('The checkout reads the `status` of a receipt thousands of times a day. Create the index `sales_receipt_status_idx`, sorted by `receipt`, that takes the status along.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT status FROM sales
WHERE receipt = 'R-110000';`, solution: `CREATE INDEX sales_receipt_status_idx
  ON sales (receipt) INCLUDE (status);

EXPLAIN (COSTS OFF)
SELECT status FROM sales
WHERE receipt = 'R-110000';`, hint: 'The sorted column in the first brackets, and the other one after INCLUDE.', done: 'With INCLUDE you may also use `UNIQUE`: the receipt stays unique, and the status only rides along.', mistakes: [
      [/on sales ?\( ?receipt ?\) ?;/i, 'The plan is a normal `Index Scan`: the status still comes from the table. Add `INCLUDE (status)`.', "CREATE INDEX sales_receipt_status_idx ON sales (receipt); EXPLAIN (COSTS OFF) SELECT status FROM sales WHERE receipt = 'R-110000';"],
      [/include ?\( ?receipt/i, 'It is the wrong way round. You search by receipt, so that is the sorted column.', "CREATE INDEX sales_receipt_status_idx ON sales (status) INCLUDE (receipt); EXPLAIN (COSTS OFF) SELECT status FROM sales WHERE receipt = 'R-110000';"] ] }),
    read('A tiny index for data that arrives in order', 'Sales are added day after day, so rows of one day lie together on the disk. A `BRIN` index notes only the smallest and largest value for each block of pages. It is very small.\n\nIt is made for huge tables that only grow, such as logs. For mixed-up values, like emails, it is useless.', `CREATE INDEX sales_day_brin ON sales USING brin (sold_on);
CREATE INDEX sales_day_idx ON sales (sold_on);

SELECT
  pg_size_pretty(pg_relation_size('sales_day_brin')) AS brin,
  pg_size_pretty(pg_relation_size('sales_day_idx')) AS normal;`, { db }),
    { t: 'match', q: 'Which index fits which job?', bank: ['partial index', 'INCLUDE', 'BRIN', 'no index'], done: 'Start with a normal index. Use the special ones when you have a clear reason.', rows: [
      { label: 'Show the few unpaid bills among millions of paid ones', answer: 'partial index', why: 'The index holds only the unpaid ones, and stays small.' },
      { label: 'A log with a billion rows, always read by day', answer: 'BRIN', why: 'The rows arrive in the order of time, so a note per block is enough.' },
      { label: 'Look up one price by its code, very often', answer: 'INCLUDE', why: 'With the price in the index, the table is not needed.' },
      { label: 'A list of 30 countries', answer: 'no index', why: 'So few rows are read at once. An index would never be used.' } ] },
    ask('You add an index to a table that a busy shop is using right now. What should you know?', [
      ['A normal CREATE INDEX blocks all writing until it is done', 'Right. Reading goes on, but every sale waits. `CREATE INDEX CONCURRENTLY` takes longer and does not block. It cannot run inside a transaction, so you cannot try it in this practice engine.'],
      ['Nothing, it happens in the background', 'Only with the word CONCURRENTLY. Without it, INSERT and UPDATE have to wait.'],
      ['The shop must be closed first', 'That is not needed. There is a form of the command for exactly this case.'] ]) ] },

  { id: 'postgresql-3-13', title: 'Indexes for JSON and lists', summary: 'GIN, and when you do not need it', steps: [
    read('One row, many entries', 'The shop also runs a marketplace: 8,000 used instruments in the table `listings`. A normal index has one entry per row. But a document has many keys, and a list has many words.\n\n`GIN` makes an entry for **each part**, with a list of the rows that contain it. The index at the end of a book works like this.', `CREATE INDEX listings_attrs_idx
  ON listings USING gin (attrs);

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE attrs @> '{"left_handed": true}';`, { db: mk }),
    write('Buyers filter by tags. Create the GIN index `listings_tags_idx` on the list `tags`, and look at the plan.', { db: mk, start: `

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE tags @> '{rare}';`, solution: `CREATE INDEX listings_tags_idx ON listings USING gin (tags);

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE tags @> '{rare}';`, hint: 'The kind of the index stands after the table: `USING gin`.', done: 'GIN always gives a bitmap scan, also when only one row matches.', mistakes: [
      [/on listings ?\( ?tags/i, 'Without `USING gin` you get a normal index. It can compare whole lists, but not look for one word in them.', "CREATE INDEX listings_tags_idx ON listings (tags); EXPLAIN (COSTS OFF) SELECT * FROM listings WHERE tags @> '{rare}';"] ] }),
    fix('The GIN index is there, but this search reads the whole table. GIN on a list knows `@>`, `&&` and `<@`, and not `= ANY`. Fix the condition.', { db: mk, start: `CREATE INDEX listings_tags_idx ON listings USING gin (tags);

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE 'rare' = ANY (tags);`, solution: `CREATE INDEX listings_tags_idx ON listings USING gin (tags);

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE tags @> '{rare}';`, hint: 'Ask whether the list contains a list with this one word.', done: 'The rows are the same, but the plan is very different. An index supports certain **operators**, not certain questions.', mistakes: [
      [/&& ?('\{|array)/i, 'With one word, `&&` finds the same rows, and it uses the index too. Here, please write it with `@>`.', "CREATE INDEX listings_tags_idx ON listings USING gin (tags); EXPLAIN (COSTS OFF) SELECT * FROM listings WHERE tags && '{rare}';"] ] }),
    ask('There is a GIN index on `attrs`. Which condition uses it?', [
      [`\`attrs @> '{"color": "red"}'\``, 'Right. That is why this course prefers `@>` for searching in JSON.'],
      ["`attrs->>'color' = 'red'`", 'The arrow gives a text, and a text is not in the GIN index. The table is read from start to end.'],
      ["`(attrs->>'year')::int >= 2015`", 'GIN cannot answer "more than". A normal index on this expression can.'] ]),
    read('Smaller, if you only ask with @>', 'With `jsonb_path_ops`, the index stores one entry per path and value, and not every key on its own. It is clearly smaller, and often faster.\n\nThe price: it does not know `?`, `?|` and `?&`. It works for `@>` and for JSON paths.', `CREATE INDEX all_ops ON listings USING gin (attrs);
CREATE INDEX path_ops
  ON listings USING gin (attrs jsonb_path_ops);

SELECT
  pg_size_pretty(pg_relation_size('all_ops')) AS all_ops,
  pg_size_pretty(pg_relation_size('path_ops')) AS path_ops;`, { db: mk }),
    write('The filter on the website only uses `@>`. Create the small GIN index `listings_attrs_idx` for it. Then show the plan (`COSTS OFF`) of `SELECT * FROM listings` for **red** instruments from the year **1981**, in one condition.', { db: mk, solution: `CREATE INDEX listings_attrs_idx
  ON listings USING gin (attrs jsonb_path_ops);

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE attrs @> '{"color": "red", "year": 1981}';`, hint: '`jsonb_path_ops` stands inside the brackets, after the column.', done: 'One index for all filters, also for keys that you will add next year.', must: [{ has: /jsonb_path_ops/i, why: 'The plan is right, but this is the large kind. Add `jsonb_path_ops` after the column.' }], mistakes: [
      [/"1981"/, 'The year is a number in the document. With quotes, nothing matches.', `CREATE INDEX listings_attrs_idx ON listings USING gin (attrs jsonb_path_ops); EXPLAIN (COSTS OFF) SELECT * FROM listings WHERE attrs @> '{"color": "red", "year": "1981"}';`],
      [/attrs ?@>.*attrs ?@>/i, 'Two conditions give the same rows. Here, put both keys into **one** document.', `CREATE INDEX listings_attrs_idx ON listings USING gin (attrs jsonb_path_ops); EXPLAIN (COSTS OFF) SELECT * FROM listings WHERE attrs @> '{"color": "red"}' AND attrs @> '{"year": 1981}';`],
      [/->>/, 'The arrow does not use a GIN index. Ask with `@>`.', `CREATE INDEX listings_attrs_idx ON listings USING gin (attrs jsonb_path_ops); EXPLAIN (COSTS OFF) SELECT * FROM listings WHERE attrs->>'color' = 'red' AND attrs->>'year' = '1981';`] ] }),
    read('One key, with more and less', 'For ranges and sorting on one key, use a normal index on an expression. You know this kind from `lower(email)`.\n\nThe brackets pile up here: one pair for the index, one for the expression, and one for the arrow before the cast.', `CREATE INDEX listings_year_idx
  ON listings (((attrs->>'year')::int));

EXPLAIN (COSTS OFF)
SELECT * FROM listings
WHERE (attrs->>'year')::int >= 2022;`, { db: mk }),
    write('Collectors want the **oldest** instruments first. Create the index `listings_year_idx`, so that this list needs no Sort.', { db: mk, start: `

EXPLAIN (COSTS OFF)
SELECT id, title FROM listings
ORDER BY (attrs->>'year')::int
LIMIT 3;`, solution: `CREATE INDEX listings_year_idx
  ON listings (((attrs->>'year')::int));

EXPLAIN (COSTS OFF)
SELECT id, title FROM listings
ORDER BY (attrs->>'year')::int
LIMIT 3;`, hint: 'The expression of the index must be exactly the one after ORDER BY.', done: 'If you do this for the third key, think again: a generated column is easier to read, and can be indexed like any other.', mistakes: [
      [/on listings ?\( ?\( ?attrs ?->> ?'year' ?\) ?\)/i, 'This index is sorted by the year as **text**. The query sorts by a number, so the two do not fit together. Add `::int`.', "CREATE INDEX listings_year_idx ON listings ((attrs->>'year')); EXPLAIN (COSTS OFF) SELECT id, title FROM listings ORDER BY (attrs->>'year')::int LIMIT 3;"],
      [/using gin/i, 'GIN knows no order, so it cannot replace a Sort. Use a normal index on the expression.', "CREATE INDEX listings_year_idx ON listings USING gin (attrs); EXPLAIN (COSTS OFF) SELECT id, title FROM listings ORDER BY (attrs->>'year')::int LIMIT 3;"] ] }) ] },

  { id: 'postgresql-3-14', title: 'The next page', summary: 'Why OFFSET gets slow, and what replaces it', steps: [
    read('OFFSET counts everything it skips', 'A list with pages is often made with `LIMIT 5 OFFSET 15000`. The database has to produce the 15,000 rows before, and then throws them away. Page 1 is fast, page 3,000 is slow.\n\nThe plan below was really run. Look at the number of rows in the second line.', `CREATE INDEX sales_day_id_idx ON sales (sold_on, id);

EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF,
  SUMMARY OFF, BUFFERS OFF)
SELECT id, sold_on, amount FROM sales
ORDER BY sold_on DESC, id DESC
LIMIT 5 OFFSET 15000;`, { db }),
    ask('There is a second problem. A buyer reads page 1, sorted from new to old. Before they click on page 2, three new listings come in. What do they see on page 2, with OFFSET?', [
      ['Some listings from page 1 again', 'Right. Everything moved down by three places, and OFFSET only counts places. When rows are deleted, others are skipped, and nobody sees them.'],
      ['The new listings', 'New ones come at the top, so they are on page 1. Page 2 starts too early, and repeats.'],
      ['Exactly the right rows', 'Only if nothing changes in between. OFFSET knows a number, not the last row that was shown.'] ]),
    read('Start after the last row', 'Remember the last row of the page, and ask for the rows **after** it. This is called keyset pagination.\n\nSeveral sales share a day, so the id must decide between them. PostgreSQL compares pairs: `(sold_on, id) < (...)` means an earlier day, or the same day and a smaller id.', `SELECT id, sold_on, amount FROM sales
WHERE (sold_on, id) < ('2025-12-15', 19996)
ORDER BY sold_on DESC, id DESC
LIMIT 5;`, { db }),
    write('The page of the sales in `Cebu` ended with the row `sold_on` **2025-12-14** and `id` **19982**. Show the next **5**: `id`, `sold_on` and `amount`, the newest first, and the larger id first on the same day.', { db, solution: `SELECT id, sold_on, amount FROM sales
WHERE shop = 'Cebu'
  AND (sold_on, id) < ('2025-12-14', 19982)
ORDER BY sold_on DESC, id DESC
LIMIT 5;`, ordered: true, names: true, hint: 'The filter for the shop stays, and the pair is one more condition.', done: 'Page 2 or page 2,000: it always reads 5 rows. New sales at the top change nothing.', mistakes: [
      [/where shop = 'cebu' and sold_on < '/i, 'The other sales of December 14 are skipped. Compare the pair `(sold_on, id)`.', "SELECT id, sold_on, amount FROM sales WHERE shop = 'Cebu' AND sold_on < '2025-12-14' ORDER BY sold_on DESC, id DESC LIMIT 5;"],
      [/sold_on <= '[^']+' and id </i, 'This works only because the ids grow with the days here. An older sale with a larger id would be lost. Compare the pair.', "SELECT id, sold_on, amount FROM sales WHERE shop = 'Cebu' AND sold_on <= '2025-12-14' AND id < 19982 ORDER BY sold_on DESC, id DESC LIMIT 4;"],
      [/^(?!.*shop)/i, 'Sales of other shops are mixed in. Keep the filter for Cebu.', "SELECT id, sold_on, amount FROM sales WHERE (sold_on, id) < ('2025-12-14', 19982) ORDER BY sold_on DESC, id DESC LIMIT 5;"] ] }),
    write('Now make it fast. Create the index `sales_shop_page_idx` that fits this query completely, with **three** columns.', { db, start: `

EXPLAIN (COSTS OFF)
SELECT id, sold_on, amount FROM sales
WHERE shop = 'Cebu'
  AND (sold_on, id) < ('2025-12-14', 19982)
ORDER BY sold_on DESC, id DESC
LIMIT 5;`, solution: `CREATE INDEX sales_shop_page_idx ON sales (shop, sold_on, id);

EXPLAIN (COSTS OFF)
SELECT id, sold_on, amount FROM sales
WHERE shop = 'Cebu'
  AND (sold_on, id) < ('2025-12-14', 19982)
ORDER BY sold_on DESC, id DESC
LIMIT 5;`, hint: 'First the column with `=`, then the two in the order of ORDER BY.', done: 'The whole condition is in the `Index Cond`, and there is no Sort. It jumps to the right place and reads five entries.', mistakes: [
      [/on sales ?\( ?sold_on/i, 'The shop has the `=`, so it comes first. This index makes the database walk through the sales of all shops.', "CREATE INDEX sales_shop_page_idx ON sales (sold_on, id, shop); EXPLAIN (COSTS OFF) SELECT id, sold_on, amount FROM sales WHERE shop = 'Cebu' AND (sold_on, id) < ('2025-12-14', 19982) ORDER BY sold_on DESC, id DESC LIMIT 5;"],
      [/\( ?shop ?, ?sold_on ?\)/i, 'Close. The id decides between sales of the same day, so it belongs into the index too.', "CREATE INDEX sales_shop_page_idx ON sales (shop, sold_on); EXPLAIN (COSTS OFF) SELECT id, sold_on, amount FROM sales WHERE shop = 'Cebu' AND (sold_on, id) < ('2025-12-14', 19982) ORDER BY sold_on DESC, id DESC LIMIT 5;"] ] }),
    fix('On the marketplace, listings are sorted by price, the cheapest first. The last one shown was the listing with the price 500 and the id 4000. This page skips many listings, because 16 of them cost 500. Fix it, and make the order complete.', { db: mk, start: `SELECT id, title, price FROM listings
WHERE price > 500
ORDER BY price
LIMIT 5;`, solution: `SELECT id, title, price FROM listings
WHERE (price, id) > (500, 4000)
ORDER BY price, id
LIMIT 5;`, ordered: true, names: true, hint: 'The order goes up this time. Which sign asks for the rows after the last one?', done: 'Every order for pages needs a last column that is unique. The id is perfect for that.', mistakes: [
      [/\(price, ?id\) ?</i, 'With the smallest first, the next page has **larger** pairs. Use `>`.', 'SELECT id, title, price FROM listings WHERE (price, id) < (500, 4000) ORDER BY price, id LIMIT 5;'],
      [/price >= 500 and id > 4000/i, 'This skips every listing with a smaller id, also the more expensive ones. Compare the pair.', 'SELECT id, title, price FROM listings WHERE price >= 550 AND id > 4000 OR price >= 500 AND id > 4000 ORDER BY price DESC, id LIMIT 5;'] ] }),
    ask('What can keyset pagination **not** do?', [
      ['Jump straight to page 87', 'Right. It only knows "after this row". For "next" buttons and endless lists that is enough. For a small table with page numbers, OFFSET is fine.'],
      ['Go back to the page before', 'It can. Turn the comparison and the ORDER BY around, and flip the rows at the end.'],
      ['Work together with filters', 'You combined it with the shop yourself. Every filter is one more condition.'] ]) ] },
] }
