import { ask, check, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { swap } from './data.ts'

const big = 'big', logs = 'logs', site = 'site'
const logTable = `CREATE TABLE sales_log (
  at timestamptz NOT NULL,
  action text NOT NULL,
  amount int NOT NULL
) PARTITION BY RANGE (at);

CREATE TABLE sales_log_2026_12 PARTITION OF sales_log
FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE TABLE sales_log_2027_01 PARTITION OF sales_log
FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');`
const makeMonth = `CREATE FUNCTION make_month(p_month date) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_name text := 'sales_log_' || to_char(p_month, 'YYYY_MM');
BEGIN
  IF to_regclass(v_name) IS NOT NULL THEN
    RETURN 'there already';
  END IF;

  EXECUTE format(
    'CREATE TABLE %I PARTITION OF sales_log
     FOR VALUES FROM (%L) TO (%L)',
    v_name, p_month, p_month + interval '1 month'
  );
  RETURN 'created';
END;
$$;`
const parts = "SELECT inhrelid::regclass::text AS part FROM pg_inherits WHERE inhparent = 'sales_log'::regclass ORDER BY part"
const own = `ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_orders ON orders
TO website
USING (buyer = current_setting('app.buyer', true));`
const asBuyer = (name: string) => `SET ROLE website;
SET LOCAL app.buyer = '${name}';`
const logsDb = `CREATE TABLE sales_log (at timestamptz NOT NULL, action text NOT NULL, amount int NOT NULL) PARTITION BY RANGE (at);
CREATE TABLE sales_log_2026_12 PARTITION OF sales_log FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');`

export const unit6: Unit = { title: 'Live and large', lessons: [
  { id: 'postgresql-4-19', title: 'Changes on a live table', summary: 'New columns, indexes and rules while people buy', steps: [
    read('Three milliseconds that stop everything', 'Adding a column takes a few milliseconds. But it needs the strongest table lock, so it must wait for everyone who is still reading. And everyone who comes **later** stands in line behind it.\n\nSo one slow report plus one quick ALTER TABLE equals a dead website.', undefined, { show: { k: 'sessions', who: ['Report', 'Others'], steps: [
      { by: 0, code: 'BEGIN; SELECT ... FROM seats;', note: 'runs for minutes' }, { by: 1, code: 'ALTER TABLE seats ADD COLUMN note text;', note: 'waits for the report' }, { by: 1, code: 'SELECT ... FROM seats;', note: 'a buyer waits behind the ALTER', bad: true }, { by: 0, code: 'COMMIT;', note: 'now all go on' } ] } }),
    write('Put a limit on the waiting. In a transaction, allow at most **2** seconds for a lock. Then add the column `note` of the type `text` to `seats`, and commit.\n\nThe last line shows the new column.', { start: `


SELECT column_name FROM information_schema.columns
WHERE table_name = 'seats' AND column_name = 'note';`, solution: `BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE seats ADD COLUMN note text;
COMMIT;

SELECT column_name FROM information_schema.columns
WHERE table_name = 'seats' AND column_name = 'note';`, hint: 'The limit belongs between BEGIN and ALTER TABLE.', done: 'If a report is in the way, the change gives up after two seconds, and the buyers go on. Try again later. We checked it: with the limit, the SELECT behind it only waited until the ALTER gave up.', must: [{ has: /begin ?;.*set local lock_timeout (=|to) ?'?(2 ?s|2000 ?(ms)?)'? ?;.*alter table/i, why: "The column is there. But on a busy server, this change could stop everyone. After BEGIN, and before the ALTER, write `SET LOCAL lock_timeout = '2s';`." }] }),
    { t: 'match', q: 'How long does each change lock a table with 50 million rows?', bank: ['a moment, the value is noted once for all rows', 'long, every row is written again', 'a moment, the column is only hidden', 'long, every row is read and checked'], done: 'Look at whether the existing rows must be touched. That decides.', rows: [
      { label: 'ADD COLUMN gate int NOT NULL DEFAULT 1', answer: 'a moment, the value is noted once for all rows', why: 'The old rows are not written. Whoever reads them gets the 1.' },
      { label: 'ALTER COLUMN id TYPE bigint', answer: 'long, every row is written again', why: 'An int has 4 bytes and a bigint has 8, so no row can stay as it is.' },
      { label: 'DROP COLUMN note', answer: 'a moment, the column is only hidden', why: 'The room comes back later, when rows are written again.' },
      { label: 'ADD CHECK (price >= 0)', answer: 'long, every row is read and checked', why: 'Nobody can use the table meanwhile. There is a better way, as you will see.' } ] },
    read('An index without a pause', 'CREATE INDEX lets others read, but not write. `CREATE INDEX CONCURRENTLY` lets them do both. It takes longer, because it goes through the table twice.\n\nThree things to know: it cannot run inside a transaction, it waits for old transactions to end, and if it fails, an **invalid** index stays behind. Drop that one, and start again.', `-- on a real server, alone, outside a transaction:
-- CREATE INDEX CONCURRENTLY tickets_sold_idx
--   ON tickets (sold_at);

SELECT indexrelid::regclass AS index_name, indisvalid
FROM pg_index
WHERE indrelid = 'tickets'::regclass;`, { db: 'tuned' }),
    ask('A team runs all changes of a release in one transaction. One of them is CREATE INDEX CONCURRENTLY. What happens?', [
      ['An error, because it needs several transactions of its own', 'Right. Put it into a separate step, outside BEGIN and COMMIT. Tools for releases have a setting for it.'],
      ['It works, but blocks like a normal index', 'PostgreSQL does not change it silently. It refuses.'],
      ['It works, and the index is ready after COMMIT', 'It must see that others have committed in between, and that is not possible inside one transaction.'] ]),
    read('A rule in two steps', 'You know `NOT VALID` from the course before: the rule counts for new rows, and `VALIDATE CONSTRAINT` checks the old ones later. Here is why it matters.\n\nThe first step holds the strong lock for a moment. The second one reads all rows, but with a **weak** lock. In our test, others changed seats during the whole check.', `ALTER TABLE events ADD CONSTRAINT room_left
  CHECK (sold <= capacity) NOT VALID;

ALTER TABLE events VALIDATE CONSTRAINT room_left;

SELECT conname, convalidated FROM pg_constraint
WHERE conname = 'room_left';`),
    write('Every seat must cost something. Add the rule `price_above_zero` to `seats`, first without checking the old rows, and then check them in a second statement. The last lines show the result.', { start: `


SELECT conname, convalidated FROM pg_constraint
WHERE conname = 'price_above_zero';`, solution: `ALTER TABLE seats ADD CONSTRAINT price_above_zero
  CHECK (price > 0) NOT VALID;

ALTER TABLE seats VALIDATE CONSTRAINT price_above_zero;

SELECT conname, convalidated FROM pg_constraint
WHERE conname = 'price_above_zero';`, hint: 'The same two statements as in the example, with another table and another condition.', done: 'On a real server, commit between the two steps. Otherwise the strong lock of the first one is held until the second one is done.', must: [{ has: /not valid ?;/i, why: 'The rule is there. But all rows were checked under the strongest lock. Add it with `NOT VALID`, and check it in a second statement.' }] }),
    read('Millions of rows in small steps', 'A single UPDATE of 50 million rows holds all their locks until the end, and leaves 50 million dead rows at once.\n\nWork in **batches** instead: change 1,000 rows, commit, and repeat until nothing is left. Each batch takes only rows that are still to do, so you can stop at any time and go on tomorrow.', `UPDATE tickets SET status = 'open'
WHERE id IN (
  SELECT id FROM tickets
  WHERE status = 'held'
  ORDER BY id
  LIMIT 3
)
RETURNING id, status;`, { db: big }),
    write('The status `refunded` gets the new name `returned`. Write **one batch**: it changes the **500** tickets with the smallest `id` that still have the old name, and locks them without waiting for others. Return the `id`.\n\nA program would run it again and again, until no row comes back.', { db: big, solution: `UPDATE tickets SET status = 'returned'
WHERE id IN (
  SELECT id FROM tickets
  WHERE status = 'refunded'
  ORDER BY id
  LIMIT 500
  FOR UPDATE SKIP LOCKED
)
RETURNING id;`, hint: 'The same shape as the example, with a lock at the end of the subquery.', done: 'Three runs, and all 1,250 are done. A ticket that someone is changing right now is left out, and comes in the next round.', must: [{ has: /for (no key )?update skip locked/i, why: 'The batch is right, but it would wait for every ticket that someone else is changing. End the subquery with `FOR UPDATE SKIP LOCKED`.' }], mistakes: [
      [/offset/i, 'The rows that are done no longer have the old name, so the next batch starts at the beginning by itself. With OFFSET, you would jump over tickets.', "UPDATE tickets SET status = 'returned' WHERE id IN (SELECT id FROM tickets WHERE status = 'refunded' ORDER BY id LIMIT 500 OFFSET 500) RETURNING id;"],
      [/^(?!.*limit)/i, 'This changes all of them at once. Take 500 with LIMIT in the subquery.', "UPDATE tickets SET status = 'returned' WHERE status = 'refunded' RETURNING id;"] ] }) ] },

  { id: 'postgresql-4-20', title: 'One table, many parts', summary: 'Partitions by month, and how queries use them', steps: [
    read('A table made of tables', 'The log of all sales grows by millions of lines a month. Nearly every question is about the last few days, and lines older than a year are thrown away.\n\nA **partitioned** table fits this. It holds no rows itself. Each row goes into the part for its month. For your queries, it is still one table. The hidden column `tableoid` shows the part.', `SELECT tableoid::regclass AS part, COUNT(*)
FROM sales_log
GROUP BY part
ORDER BY part;`, { db: logs }),
    { t: 'build', q: 'Create the partitioned table `sales_log` with three columns that must be there: `at` (timestamptz), `action` (text) and `amount` (int). It is split by ranges of `at`.\n\nThen create the parts `sales_log_2026_12` for December 2026, and `sales_log_2027_01` for January 2027.', start: `CREATE TABLE sales_log (

) PARTITION BY RANGE (at);

CREATE TABLE sales_log_2026_12 PARTITION OF sales_log
FOR VALUES FROM ('2026-12-01') TO ('');`, setup: '', solution: logTable, hint: 'The end of a range does not belong to it. So December goes from the first of December to the first of January.', done: 'The end of one month is the start of the next, so there is no gap, not even for the last second of the year.', checks: [
      check('Rows find their part', 'We saved one line for each month. The first belongs into `sales_log_2026_12`, the second into `sales_log_2027_01`.', "INSERT INTO sales_log (at, action, amount) VALUES ('2026-12-24 18:00+00', 'paid', 690), ('2027-01-05 09:00+00', 'held', 350); SELECT tableoid::regclass::text AS part, action, amount FROM sales_log ORDER BY at", swap(logTable, "'2027-01-01') TO ('2027-02-01')", "'2027-01-02') TO ('2027-01-03')")),
      check('The last second of the year', 'A line from 31 December at 23:59 found no place. The end of the range is not part of it, so write the first of January.', "INSERT INTO sales_log (at, action, amount) VALUES ('2026-12-31 23:59:59+00', 'paid', 690); SELECT tableoid::regclass::text AS part FROM sales_log", swap(logTable, "TO ('2027-01-01')", "TO ('2026-12-31')")),
      check('Nothing beyond', 'A line for February was accepted. There should be parts for December and January only.', "INSERT INTO sales_log (at, action, amount) VALUES ('2027-02-01 00:00+00', 'paid', 690)", `${logTable}\nCREATE TABLE rest PARTITION OF sales_log DEFAULT;`, '23514') ] },
    read('Only the parts that count', 'The planner compares your condition with the borders of the parts, and leaves out all others. This is called **pruning**. Here, the plan names only one of the three parts.\n\nThat is the first big gain: a question about December does not read October, even without an index.', `EXPLAIN (COSTS OFF)
SELECT COUNT(*) FROM sales_log
WHERE at >= '2026-12-20';`, { db: logs }),
    fix('This query adds up the paid amount of November. The number is right, but the plan reads all three parts, because the condition calculates with `at`. Write the condition with two borders, so that only November is read.', { db: logs, start: `SELECT SUM(amount) FROM sales_log
WHERE date_trunc('month', at) = '2026-11-01'
  AND action = 'paid';`, solution: `SELECT SUM(amount) FROM sales_log
WHERE at >= '2026-11-01' AND at < '2026-12-01'
  AND action = 'paid';`, hint: 'From the first of November, and before the first of December. The function goes away.', done: 'The same number, and a third of the work. Write `EXPLAIN (COSTS OFF)` in front, and you see that only `sales_log_2026_11` is left. The same habit helped indexes: leave the column alone on its side.', must: [{ has: /^(?!.*(date_trunc|extract|to_char|date_part|at::|cast ?\())/i, why: 'The number is right. But the planner cannot see through a calculation with `at`, so it still reads all parts. Compare `at` itself with two borders.' }], mistakes: [
      [/<= ?'2026-12-01|between/i, 'The first moment of December is included here, so its sale is counted, and that part is read too. Use `<` for the end.', "SELECT SUM(amount) FROM sales_log WHERE at >= '2026-11-01' AND at <= '2026-12-01' AND action = 'paid';"] ] }),
    ask('A colleague searches the log with `WHERE event_id = 3`, without any date. What do the partitions do for this query?', [
      ['Nothing, all parts are read', 'Right. With 36 months, it even asks 36 indexes instead of one. Partitions help only when the queries contain the column that splits them.'],
      ['Only the parts with event 3 are read', 'The borders are about `at`. They say nothing about events.'],
      ['The query fails without a date', 'It works, only without the short cut.'] ], { db: logs }),
    read('A key needs the column that splits', 'Each part has its own index, and checks only its own rows. So PostgreSQL can only promise "unique" if equal rows would always land in the same part. That is why every primary key must contain the column that splits.\n\nThe key `(id, at)` works. The key `(id)` alone is refused.', `CREATE TABLE visits (
  id bigint PRIMARY KEY,
  at timestamptz NOT NULL
) PARTITION BY RANGE (at);`, { fails: true }),
    ask('You want each payment reference to be unique, forever. The table of payments is split by month. Can a UNIQUE rule on `ref` do that?', [
      ['No, so keep the references in a table that is not split', 'Right. A rule on `(ref, paid_at)` would accept the same payment again a moment later. This is why the project keeps `payments` as a normal table, and splits only the log.'],
      ['Yes, UNIQUE works on every table', 'On a split table, it must contain the column that splits. Then it means something else.'],
      ['Yes, if every part has its own index on ref', 'Then a reference is unique within each month. The same one could come again next month.'] ]),
    write('An index on the parent is created on every part, and on parts that come later too. Create the index `sales_log_event_idx` on `event_id` and `at` of `sales_log`. Then show `tablename` and `indexname` from `pg_indexes` for all indexes whose name contains `event_id`, sorted by `tablename`.', { db: logs, solution: `CREATE INDEX sales_log_event_idx
  ON sales_log (event_id, at);

SELECT tablename, indexname FROM pg_indexes
WHERE indexname LIKE '%event_id%'
ORDER BY tablename;`, ordered: true, names: true, hint: "LIKE '%event_id%' finds the names that PostgreSQL made up for the parts.", done: 'One statement, and every part has its index. On a live table, use CONCURRENTLY on each part first, because the parent does not accept that word.' }),
    { t: 'match', q: 'There are three ways to split. Which one fits?', bank: ['RANGE', 'LIST', 'HASH'], done: 'In practice, nearly all split tables use RANGE with a date.', rows: [
      { label: 'By month, and old months are thrown away', answer: 'RANGE', why: 'FROM and TO. Each part covers a stretch of time.' },
      { label: 'By country: NO, SE and DK each get a part', answer: 'LIST', why: "FOR VALUES IN ('NO'). Each part names its values." },
      { label: 'Evenly over 8 parts by buyer, only to share the load', answer: 'HASH', why: 'WITH (MODULUS 8, REMAINDER 0), and so on. The rows are spread by a calculation.' } ] },
    ask('A table has 200,000 rows and is a bit slow. Should you split it?', [
      ['No, look at the plan and the indexes first', 'Right. Splitting makes many things harder: keys, foreign keys, and one more job every month. It pays off for tables that are larger than the memory, or when old data has to go regularly.'],
      ['Yes, smaller tables are always quicker', 'With an index, finding one row takes 3 or 4 pages in both cases. Splitting does not beat that.'],
      ['Yes, with one part for each day', 'Hundreds of tiny parts make even the planning slow.'] ]) ] },

  { id: 'postgresql-4-21', title: 'Old months leave', summary: 'New parts, old parts, and doing it by itself', steps: [
    read('Throwing away a month', 'With a normal table, you delete millions of old lines. That takes hours, and leaves millions of dead rows.\n\nWith parts, you drop **one table**. It takes a moment, the room is free at once, and there is nothing to clean up. If you want to keep the month somewhere else, take it out first with `DETACH`. It then goes on as a normal table.', `ALTER TABLE sales_log
DETACH PARTITION sales_log_2026_10;

SELECT
  (SELECT COUNT(*) FROM sales_log) AS in_the_log,
  (SELECT COUNT(*) FROM sales_log_2026_10) AS taken_out;`, { db: logs }),
    ask('Both `DROP TABLE` of a part and a plain `DETACH` need the strongest lock on the whole log, for a moment. How do you do it on a live server?', [
      ['`DETACH PARTITION ... CONCURRENTLY`, and then DROP TABLE', 'Right. It waits for old readers, but others can go on reading and writing. After that, the part stands alone, and dropping it disturbs nobody. We tried it with three sessions. One limit: it refuses while the log has a DEFAULT part.'],
      ['With DELETE, because it needs no table lock', 'It would not block the table. But it takes hours, and leaves everything to VACUUM.'],
      ['At night, without any limit', 'A nightly report could be in the way, and everything stands in line again. At least set a `lock_timeout`.'] ]),
    write('Keep November apart: take `sales_log_2026_11` out of `sales_log`. Then show how many lines are left in the log as `lines`, and the first moment in it as `since`.', { db: logs, solution: `ALTER TABLE sales_log
DETACH PARTITION sales_log_2026_11;

SELECT COUNT(*) AS lines, MIN(at) AS since
FROM sales_log;`, names: true, hint: 'Here everything runs in one transaction, so use DETACH without CONCURRENTLY.', done: 'October and December are left: 5,952 lines. A hole in the middle is no problem, until someone tries to add a line for November.', mistakes: [
      [/drop table|delete/i, 'This throws the lines away. They should stay in their own table, outside the log.', 'DROP TABLE sales_log_2026_11; SELECT COUNT(*) AS total, MIN(at) AS since FROM sales_log;'],
      [/concurrently/i, 'On a live server, that is right. But here all statements run in one transaction, and CONCURRENTLY refuses that.', 'ALTER TABLE sales_log DETACH PARTITION sales_log_2026_11 CONCURRENTLY; SELECT COUNT(*) AS lines, MIN(at) AS since FROM sales_log;'] ] }),
    read('The month that nobody created', 'On the first of January, the first line of the new year finds no part, and the sale fails. Every year, this wakes up someone on some team.\n\nSo create parts **early**, for example two months ahead. A part for everything else, `PARTITION OF sales_log DEFAULT`, catches forgotten lines. But look into it often: once it holds lines of January, the real part for January cannot be created.', `INSERT INTO sales_log
VALUES (9001, '2027-01-01 00:00+00', 1, 'paid', 690);`, { db: logs, fails: true }),
    write('It has happened: two lines of January lie in the default part `sales_log_rest`, so the part for January cannot be created.\n\nRepair it. Take the default part out of the log. Create the part `sales_log_2027_01` for January 2027. Copy all lines from `sales_log_rest` into `sales_log`. The last lines show where they are.', { db: logs, start: `CREATE TABLE sales_log_rest PARTITION OF sales_log DEFAULT;
INSERT INTO sales_log VALUES
  (9001, '2027-01-01 00:00+00', 1, 'paid', 690),
  (9002, '2027-01-01 00:05+00', 1, 'held', 490);
-- your repair:


SELECT tableoid::regclass AS part, id
FROM sales_log WHERE id > 9000
ORDER BY id;`, solution: `CREATE TABLE sales_log_rest PARTITION OF sales_log DEFAULT;
INSERT INTO sales_log VALUES
  (9001, '2027-01-01 00:00+00', 1, 'paid', 690),
  (9002, '2027-01-01 00:05+00', 1, 'held', 490);
-- your repair:
ALTER TABLE sales_log DETACH PARTITION sales_log_rest;

CREATE TABLE sales_log_2027_01 PARTITION OF sales_log
FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');

INSERT INTO sales_log SELECT * FROM sales_log_rest;

SELECT tableoid::regclass AS part, id
FROM sales_log WHERE id > 9000
ORDER BY id;`, ordered: true, hint: 'DETACH, CREATE TABLE ... PARTITION OF, and INSERT ... SELECT, in this order.', done: 'On a live server, do this in one transaction, so that no line is lost or seen twice. After that, empty the old default part, and put it back.', mistakes: [
      [/drop table/i, 'With DROP, the lines of January are gone. Take the part out with DETACH, and copy its lines.', "CREATE TABLE sales_log_rest PARTITION OF sales_log DEFAULT; INSERT INTO sales_log VALUES (9001, '2027-01-01 00:00+00', 1, 'paid', 690); DROP TABLE sales_log_rest; CREATE TABLE sales_log_2027_01 PARTITION OF sales_log FOR VALUES FROM ('2027-01-01') TO ('2027-02-01'); SELECT tableoid::regclass AS part, id FROM sales_log WHERE id > 9000 ORDER BY id;"] ] }),
    read('Make it first, attach it later', 'CREATE TABLE ... PARTITION OF needs the strongest lock on the log, for a moment. There is a gentler way: make a normal table with the same columns, and `ATTACH` it. While one session was writing into the log, we could attach a part without waiting.\n\nThis also brings old data back. ATTACH reads all rows of the new part, to check that they fit its borders.', `CREATE TABLE sales_log_2027_01 (LIKE sales_log INCLUDING ALL);

ALTER TABLE sales_log
ATTACH PARTITION sales_log_2027_01
FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');

SELECT COUNT(*) AS parts FROM pg_inherits
WHERE inhparent = 'sales_log'::regclass;`, { db: logs }),
    write('The office needs September again. The first lines put it back as a normal table with two rows. Attach `sales_log_2026_09` to `sales_log` with the right borders. The last lines count per part.', { db: logs, start: `CREATE TABLE sales_log_2026_09 (LIKE sales_log INCLUDING ALL);
INSERT INTO sales_log_2026_09 VALUES
  (1, '2026-09-01 00:00+00', 2, 'paid', 390),
  (2, '2026-09-30 23:45+00', 2, 'paid', 390);


SELECT tableoid::regclass AS part, COUNT(*)
FROM sales_log
GROUP BY part ORDER BY part;`, solution: `CREATE TABLE sales_log_2026_09 (LIKE sales_log INCLUDING ALL);
INSERT INTO sales_log_2026_09 VALUES
  (1, '2026-09-01 00:00+00', 2, 'paid', 390),
  (2, '2026-09-30 23:45+00', 2, 'paid', 390);

ALTER TABLE sales_log
ATTACH PARTITION sales_log_2026_09
FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');

SELECT tableoid::regclass AS part, COUNT(*)
FROM sales_log
GROUP BY part ORDER BY part;`, ordered: true, hint: 'From the first of September to the first of October.', done: 'September is back, and no line was copied. The table only got a new parent.', mistakes: [
      [/to \( ?'2026-09-30/i, 'The end does not belong to the range, so the line of the last evening does not fit. Write the first of October.', "CREATE TABLE sales_log_2026_09 (LIKE sales_log INCLUDING ALL); INSERT INTO sales_log_2026_09 VALUES (1, '2026-09-01 00:00+00', 2, 'paid', 390); ALTER TABLE sales_log ATTACH PARTITION sales_log_2026_09 FOR VALUES FROM ('2026-09-01') TO ('2026-09-30'); SELECT tableoid::regclass AS part, COUNT(*) FROM sales_log GROUP BY part ORDER BY part;"] ] }),
    read('Names that are made up on the way', 'A function should create the next month by itself. But a table name cannot be a variable. PL/pgSQL can build a statement as text, and run it with `EXECUTE`.\n\n`format` puts the values in safely: `%I` for a name, `%L` for a value in quotes. Never glue the parts together with `||`, because a strange value could then become a command.\n\n`to_regclass` gives NULL if no table has this name.', `SELECT format('DROP TABLE %I', 'sales log') AS command,
  format('SELECT %L', 'Rock ''n'' Roll') AS value,
  to_regclass('no_such_table') AS found;`),
    { t: 'build', q: `Write \`make_month(p_month date)\`. It gets the first day of a month and creates the part of \`sales_log\` for it. For \`2027-01-01\` it is called \`sales_log_2027_01\`.

It returns \`created\`. If a table with this name is there already, it changes nothing and returns \`there already\`.

The name is prepared for you. \`p_month + interval '1 month'\` is the first day of the next month.`, setup: logsDb, start: `CREATE FUNCTION make_month(p_month date) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_name text := 'sales_log_' || to_char(p_month, 'YYYY_MM');
BEGIN

  RETURN 'created';
END;
$$;`, solution: makeMonth, hint: "First `IF to_regclass(v_name) IS NOT NULL THEN RETURN ...`. Then EXECUTE format('CREATE TABLE %I PARTITION OF sales_log FOR VALUES FROM (%L) TO (%L)', ...).", done: 'Let it run every night for the next two months. Most nights it answers `there already`, and that is exactly what it should do.', checks: [
      check('The part is created', "`make_month('2027-01-01')` should return `created`, and `sales_log_2027_01` should be a part of the log.", `CREATE TEMP TABLE answer AS SELECT make_month('2027-01-01') AS said; SELECT said, part FROM answer CROSS JOIN (${parts}) p`, swap(makeMonth, 'CREATE TABLE %I PARTITION OF sales_log\n     FOR VALUES FROM (%L) TO (%L)', 'CREATE TABLE %I (at timestamptz) -- %L %L')),
      check('With the right borders', 'We created February 2027 and saved a line for its first and its last day. Both should land in the new part.', "SELECT make_month('2027-02-01'); INSERT INTO sales_log VALUES ('2027-02-01 00:00+00', 'paid', 690), ('2027-02-28 23:30+00', 'held', 350); SELECT tableoid::regclass::text AS part, action FROM sales_log ORDER BY at", swap(makeMonth, "interval '1 month'", "interval '27 days'")),
      check('A second call does no harm', 'December is there already. The function should return `there already`, without an error.', `CREATE TEMP TABLE answer AS SELECT make_month('2026-12-01') AS said; SELECT said, part FROM answer CROSS JOIN (${parts}) p`, swap(makeMonth, "  IF to_regclass(v_name) IS NOT NULL THEN\n    RETURN 'there already';\n  END IF;\n\n", '')),
      check('Not a day too much', 'We created January, and then a line for the first of February was accepted. The part should end before it.', "SELECT make_month('2027-01-01'); INSERT INTO sales_log VALUES ('2027-02-01 00:00+00', 'paid', 690)", swap(makeMonth, "interval '1 month'", "interval '2 months'"), '23514') ] },
    ask('Who calls `make_month` every night?', [
      ['A timer outside or an extension such as `pg_cron`', 'Right. PostgreSQL itself has no calendar for jobs. Many use `cron` on the server with `psql`, or `pg_cron`. There is also `pg_partman`, an extension that looks after parts completely.'],
      ['Autovacuum', 'It cleans tables and collects statistics. It does not call your functions.'],
      ['A trigger on the log', 'It would run for every line, and a new part would be made in the middle of a sale, with the strongest lock on the log.'] ]) ] },

  { id: 'postgresql-4-22', title: 'Everyone sees their own rows', summary: 'Row level security', steps: [
    read('Rights on rows', 'With GRANT, a role may read a table or not. But the website should show Jonas **his** orders only. Until now, every query needs `WHERE buyer = ...`, and one forgotten WHERE shows everything to everyone.\n\n**Row level security** moves this rule into the database. When you switch it on, a role that has no policy sees no rows at all.', `ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

SET ROLE website;

SELECT COUNT(*) FROM orders;`, { db: site }),
    read('A policy opens a door', 'A **policy** is a condition that PostgreSQL adds to every query of a role. `USING` decides which rows exist for this role.\n\nHow does the database know who is asking? The website sets a value of its own, here `app.buyer`, and `current_setting` reads it. The `true` means: give NULL instead of an error if nothing was set.', `${own}

${asBuyer('Jonas Haugen')}

SELECT id, buyer, total FROM orders;`, { db: site }),
    says('The website is working for Jonas, who has order 2. Order 1 belongs to Astrid. How many rows does the UPDATE change?', `${own}

${asBuyer('Jonas Haugen')}

WITH changed AS (
  UPDATE orders SET total = 0
  WHERE id IN (1, 2) RETURNING id
)
SELECT COUNT(*) FROM changed;`, [
      ['1', 'Right. Order 1 does not exist for this role, so there is nothing to change. No error comes either.'],
      ['2', 'The policy is added to the UPDATE too, like one more condition in the WHERE.'],
      ['0', 'Order 2 belongs to Jonas, and the policy lets it through.'] ], { db: site }),
    write('Row level security is still switched off. Switch it on for `orders`. Create the policy `own_orders` for the role `website`: only rows whose `buyer` is equal to the setting `app.buyer`.\n\nThe lines below then ask as Hedda.', { db: site, start: `


${asBuyer('Hedda Moen')}

SELECT id, buyer, total FROM orders;`, solution: `${own}

${asBuyer('Hedda Moen')}

SELECT id, buyer, total FROM orders;`, hint: 'ALTER TABLE ... ENABLE ROW LEVEL SECURITY, then CREATE POLICY ... ON ... TO ... USING (...).', done: 'The SELECT has no WHERE, and still shows only one order. A forgotten condition in the program is harmless now.', must: [{ has: /enable row level security/i, why: 'A policy does nothing until row level security is switched on for the table. Add `ALTER TABLE orders ENABLE ROW LEVEL SECURITY;`.' }], mistakes: [
      [/^(?!.*enable row level security)/i, 'The policy is there, but it is asleep. Switch it on with `ALTER TABLE orders ENABLE ROW LEVEL SECURITY;`.', `CREATE POLICY own_orders ON orders TO website USING (buyer = current_setting('app.buyer', true)); ${asBuyer('Hedda Moen')} SELECT id, buyer, total FROM orders;`],
      [/'hedda moen'\s?\)/i, 'Now the policy is made for Hedda alone. Compare with `current_setting(\'app.buyer\', true)`, so that it fits whoever is asking.', `ALTER TABLE orders ENABLE ROW LEVEL SECURITY; CREATE POLICY own_orders ON orders TO website USING (buyer = 'Hedda Moen'); ${asBuyer('Hedda Moen')} SELECT COUNT(*) FROM orders;`] ] }),
    read('Writing for someone else', 'May Jonas add an order in the name of Kari? For new and changed rows, a policy has a second condition, `WITH CHECK`. If you leave it out, `USING` counts for both.\n\nSo here the answer is no. And unlike hidden rows, a forbidden new row gives an error.', `${own}

${asBuyer('Jonas Haugen')}

INSERT INTO orders (event_id, buyer, total, held_until)
VALUES (1, 'Kari Ruud', 690, now());`, { db: site, fails: true }),
    { t: 'match', q: 'Who is held back by the policies of a table?', bank: ['always held back', 'held back only with FORCE', 'never held back'], done: 'So the website must never sign in as the owner of the tables. Many leaks begin exactly there.', rows: [
      { label: 'A role with rights from GRANT', answer: 'always held back', why: 'This is the normal case, and the reason for policies.' },
      { label: 'The owner of the table', answer: 'held back only with FORCE', why: 'Write `ALTER TABLE ... FORCE ROW LEVEL SECURITY` if the policies should count for the owner too.' },
      { label: 'A superuser such as postgres', answer: 'never held back', why: 'Not even FORCE holds a superuser back.' } ] },
    ask('The view `open_orders` belongs to the owner of the tables, and reads `orders`. The website gets the right to read the view. Which orders does it see?', [
      ['All of them, because the view reads with the rights of its owner', 'Right, and this surprises many. We tried it: the role saw no rows in the table, and all 5 through the view. Create such views `WITH (security_invoker = true)`, and they read with the rights of whoever asks.'],
      ['Only its own, because of the policy', 'The policy looks at the role that reads the table. For a normal view, that is the owner of the view.'],
      ['None', 'It has the right to read the view, and the view may read the table.'] ], { db: site }),
    write('Create the view `open_orders` with `id`, `buyer` and `total` of all orders with the status `held`, so that it reads with the rights of whoever asks. The website may read it.\n\nThe first lines set up the policy, and the last ones ask as Jonas.', { db: site, start: `${own}



GRANT SELECT ON open_orders TO website;
${asBuyer('Jonas Haugen')}
SELECT id, buyer, total FROM open_orders;`, solution: `${own}

CREATE VIEW open_orders
WITH (security_invoker = true) AS
SELECT id, buyer, total FROM orders
WHERE status = 'held';

GRANT SELECT ON open_orders TO website;
${asBuyer('Jonas Haugen')}
SELECT id, buyer, total FROM open_orders;`, hint: 'WITH (security_invoker = true) stands between the name and AS.', done: 'Only the order of Jonas. Without the option, the order of Hedda would be there too.', mistakes: [
      [/^(?!.*security_invoker)/i, 'Now Jonas also sees the order of Hedda, because the view reads with the rights of its owner. Add `WITH (security_invoker = true)`.', `${own} CREATE VIEW open_orders AS SELECT id, buyer, total FROM orders WHERE status = 'held'; GRANT SELECT ON open_orders TO website; ${asBuyer('Jonas Haugen')} SELECT id, buyer, total FROM open_orders;`] ] }),
    fix('The website keeps its connections open, and buyers share them. This program sets the buyer for the whole **connection**. The next visitor could inherit it. Let the setting end by itself with the transaction.', { db: site, start: `BEGIN;
SET app.buyer = 'Leila Eide';

SELECT id, total FROM orders
WHERE buyer = current_setting('app.buyer', true);

COMMIT;`, solution: `BEGIN;
SET LOCAL app.buyer = 'Leila Eide';

SELECT id, total FROM orders
WHERE buyer = current_setting('app.buyer', true);

COMMIT;`, hint: 'One word, as with `lock_timeout`.', done: 'After COMMIT the value is gone. In a program, use `set_config(\'app.buyer\', $1, true)`: it does the same, and takes the name as a parameter.', must: [{ has: /set local app\.buyer|set_config ?\([^)]*true ?\)/i, why: 'The value still stays after the transaction. Write `SET LOCAL`.' }] }) ] },

  { id: 'postgresql-4-23', title: 'When the server is gone', summary: 'Backups, copies and shared connections', steps: [
    read('Two kinds of backup', '**`pg_dump`** writes one database into a file of SQL, as it was at one moment. It also loads into a newer PostgreSQL. For large databases, it is slow.\n\nA **base backup** copies all files of the server. Together with the **WAL**, the diary of every change, you can go back to any moment. Large systems use this.\n\nAll this happens outside of SQL, so here you read and decide.'),
    ask('Friday, 14:07. Someone runs `DELETE FROM payments` without a WHERE, and commits. You have a `pg_dump` from 03:00, and a base backup with all WAL since then. How do you get the most back?', [
      ['Restore the base backup to a second server, up to 14:06', 'Right. This is called **point-in-time recovery**. Then copy the payments from there. With the dump alone, all payments since 03:00 would be gone.'],
      ['Load the dump', 'That gives you the state of 03:00. Eleven hours of payments are missing.'],
      ['Run ROLLBACK', 'The change is committed. ROLLBACK only helps before that.'] ]),
    ask('A team makes a dump every night. The program reports success, and nobody has ever loaded one. What do they really have?', [
      ['A hope, until a restore has been tried', 'Right. Load it into an empty database once a month, count some rows, and measure the time. Then you know that it works, and how long you would be offline.'],
      ['A safe backup, because there was no error', 'The disk could be full, the wrong database could be saved, or a password could be missing on the day you need it. All of this has happened.'],
      ['Nothing, dumps are useless', 'A dump that was tested is a good backup for a small database.'] ]),
    read('A second server that listens', 'With **streaming replication**, a second server, the **replica**, receives the WAL and repeats every change. It can answer SELECTs, and it can take over if the first one, the **primary**, breaks.\n\nNormally the primary does not wait for the replica, so the replica is a little behind. This delay is called **lag**: often milliseconds, but seconds in a rush.'),
    { t: 'match', q: 'Where may each query go?', bank: ['replica, a second of delay does no harm', 'primary, a decision follows at once', 'primary, people look for what they changed a moment ago'], done: 'Every decision that changes something belongs on the primary, together with the reading that leads to it.', rows: [
      { label: 'Sales of the last month, for a chart', answer: 'replica, a second of delay does no harm', why: 'And the heavy work does not slow down the sales.' },
      { label: 'Is seat A4 still free, for a purchase?', answer: 'primary, a decision follows at once', why: 'The replica may still show a seat that was sold a moment ago.' },
      { label: 'The page "Thank you, here are your tickets"', answer: 'primary, people look for what they changed a moment ago', why: 'With some lag, the buyer would see no tickets, and pay again.' } ] },
    ask('A replica follows within one second. Does the team still need backups?', [
      ['Yes, the replica repeats a wrong DELETE too', 'Right. A replica protects against a broken machine. Against a mistake, only an older state helps, and that is a backup.'],
      ['No, the data exists twice', 'It exists twice in the **same** state, one second later also after a mistake.'],
      ['No, the replica can go back to an earlier moment', 'A normal replica only goes forward.'] ]),
    ask('The primary breaks, and the replica takes over. It was 0.3 seconds behind. What about the orders from these 0.3 seconds?', [
      ['They may be lost, although the buyers saw "paid"', 'Right. With `synchronous_commit` and a synchronous replica, each COMMIT waits until the replica has it. Then nothing is lost, but every sale takes a little longer. The team has to choose.'],
      ['The buyers get an error', 'They got their answer already. That is the nasty part.'],
      ['The replica fetches them from the primary', 'The primary is broken. What did not arrive is not there.'] ]),
    read('Many buyers, few connections', 'Each connection to PostgreSQL is a process with its own memory. A few hundred are fine. Ten thousand are not. And with 8 processor cores, 500 busy connections only get in each other\'s way.\n\nA **pool**, for example PgBouncer, takes in thousands of visitors and shares a few dozen connections. In its usual mode, a visitor gets a connection for one **transaction**, and then it goes to the next one.', 'SHOW max_connections;'),
    { t: 'match', q: 'The pool gives a connection to someone new after each transaction. What happens with these?', bank: ['works, it ends with the transaction', 'goes wrong, the next visitor gets the value too', 'goes wrong, you may never free it'], done: 'Everything that ends with the transaction is safe, also `pg_advisory_xact_lock`. You used exactly these forms in this course.', rows: [
      { label: 'SET LOCAL lock_timeout', answer: 'works, it ends with the transaction', why: 'After COMMIT, the connection is as clean as before.' },
      { label: 'SET app.buyer', answer: 'goes wrong, the next visitor gets the value too', why: 'Without LOCAL, the value stays with the connection.' },
      { label: 'pg_advisory_lock', answer: 'goes wrong, you may never free it', why: 'The lock belongs to the connection, and next time you may get another one.' } ] } ] },
] }
