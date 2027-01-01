import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const db = 'big', st = 'stats'
/** Counts the updates of one transaction, and how many of them needed no index entry. */
const hot = (t: string) => `SELECT n_tup_upd, n_tup_hot_upd
FROM pg_stat_xact_user_tables
WHERE relname = '${t}';`
const live = (extra: string) => `CREATE TABLE prices (
  id int PRIMARY KEY,
  price int NOT NULL
)${extra};`
const change = `INSERT INTO prices
SELECT n, 300 FROM generate_series(1, 1000) AS n;

UPDATE prices SET price = 250
WHERE id % 10 = 0;

${hot('prices')}`

export const unit3: Unit = { title: 'Rows that leave traces', lessons: [
  { id: 'postgresql-4-8', title: 'An update writes a new row', summary: 'Versions of a row, and why readers never wait', steps: [
    read('Nothing is overwritten', 'An UPDATE does not change a row in its place. It writes a **new version** of the row, and marks the old one as out of date.\n\nYou can see it. Every table has the hidden column `ctid`: the page, and the place in that page. The five events lie at the places 1 to 5. After the update, event 3 lives at place 6.', `UPDATE events SET sold = sold - 1
WHERE id = 3;

SELECT ctid, id, sold
FROM events
ORDER BY id;`),
    says('Five events lie at the places 1 to 5. Event 5 is updated two times. Where does it live now?', `UPDATE events SET sold = sold + 1 WHERE id = 5;
UPDATE events SET sold = sold + 1 WHERE id = 5;

SELECT ctid FROM events WHERE id = 5;`, [
      ['(0,7)', 'Right. The first update wrote place 6, the second one place 7. The old versions at 5 and 6 still take up room.'],
      ['(0,5)', 'That is where the first version lies. An update never writes over it.'],
      ['(0,6)', 'That was the version after the first update. The second update wrote one more.'] ]),
    read('Readers never wait', 'Old versions are the reason why reading and writing do not disturb each other. A query sees what was committed when it began. If someone changes a row meanwhile, the query reads the old version.\n\nThis is called **MVCC**: many versions at the same time. A writer only waits for another writer of the **same row**.', undefined, { show: { k: 'sessions', who: ['Selma', 'Oskar'], steps: [
      { by: 0, code: 'BEGIN; UPDATE events SET sold = 397 WHERE id = 1;', note: 'not committed yet' }, { by: 1, code: 'SELECT sold ... id = 1', note: 'sees 396 at once' },
      { by: 0, code: 'COMMIT;' }, { by: 1, code: 'SELECT sold ... id = 1', note: 'sees 397' } ] } }),
    ask('A report reads all tickets for ten minutes. Meanwhile, 5,000 tickets are sold. What does the report show, with one single SELECT?', [
      ['The state at the moment when it began', 'Right. One statement has one fixed view of the data, however long it runs. The sales did not have to wait for it either.'],
      ['Some of the new tickets, depending on where it is reading', 'The new rows are there, but the query knows that they came after its start, and skips them.'],
      ['Nothing, because the sales block it', 'Changes never block a plain SELECT. The old versions are there to be read.'] ]),
    read('The price: tables grow', 'Changing all 30,000 tickets writes 30,000 new versions. The table had 223 pages before. Now it has 445, and half of them hold rows that nobody needs any more. These are called **dead rows**.\n\nA full scan has to walk through them too.', `UPDATE tickets SET price = price + 10;

SELECT pg_relation_size('tickets') / 8192 AS pages
FROM tickets
LIMIT 1;`, { db }),
    write('Does a DELETE give the room back? Delete all tickets with an `id` above **100**. Then show the number of tickets as `tickets`, and the pages of the table as `pages`, in one row.', { db, solution: `DELETE FROM tickets WHERE id > 100;

SELECT COUNT(*) AS tickets,
  pg_relation_size('tickets') / 8192 AS pages
FROM tickets;`, names: true, hint: 'A total and a function that does not depend on the rows can stand side by side.', done: '100 tickets, in 223 pages. A deleted row is only marked. Somebody has to clean up, and that is the next lesson.', mistakes: [
      [/truncate/i, 'TRUNCATE throws away all rows and all pages at once. Here, 100 tickets should stay.', "TRUNCATE tickets; SELECT COUNT(*) AS tickets, pg_relation_size('tickets') / 8192 AS pages FROM tickets;"],
      [/^(?!.*8192)/i, 'The function gives bytes. Divide by 8192 to get pages.', "DELETE FROM tickets WHERE id > 100; SELECT COUNT(*) AS tickets, pg_relation_size('tickets') AS pages FROM tickets;"] ] }),
    fix('Every night, a job copies the price list into the tickets. Event 12 costs 190, as it always did, and still each of its 100 tickets gets a new version. Change the UPDATE, so that it only touches rows that really change.', { db, start: `UPDATE tickets SET price = 190
WHERE event_id = 12
RETURNING id;`, solution: `UPDATE tickets SET price = 190
WHERE event_id = 12 AND price <> 190
RETURNING id;`, hint: 'Add a condition for the old price.', done: 'No row was written, because all 100 were right already. PostgreSQL does not check this for you: "changing" a value to itself costs as much as a real change.', mistakes: [
      [/and price = 190/i, 'These are the rows that are right already. You want the others, so compare with `<>`.', 'UPDATE tickets SET price = 190 WHERE event_id = 12 AND price = 190 RETURNING id;'] ] }),
    write('A colleague raises all ticket prices by mistake, inside a transaction, and takes it back.\n\nTry it: open a transaction, add 10 to every `price` in `tickets`, and undo it with ROLLBACK. Then show the sum of all prices as `total`, and the pages of the table as `pages`, in one row.', { db, solution: `BEGIN;

UPDATE tickets SET price = price + 10;

ROLLBACK;

SELECT SUM(price) AS total,
  pg_relation_size('tickets') / 8192 AS pages
FROM tickets;`, names: true, hint: 'BEGIN, the UPDATE, ROLLBACK, and the SELECT from the exercise before, with SUM.', done: 'The prices are the old ones, but the table has 445 pages. The ROLLBACK itself takes only a moment, because the old versions are all still there. The new versions stay behind as dead rows.', must: [{ has: /update tickets set price[^;]*;.*rollback/i, why: 'Nothing was changed and undone yet. Run the UPDATE in a transaction, and end it with ROLLBACK.' }], mistakes: [
      [/commit/i, 'COMMIT keeps the new prices. Write ROLLBACK to undo them.', "BEGIN; UPDATE tickets SET price = price + 10; COMMIT; SELECT SUM(price) AS total, pg_relation_size('tickets') / 8192 AS pages FROM tickets;"] ] }) ] },

  { id: 'postgresql-4-9', title: 'Dead rows and VACUUM', summary: 'Who cleans up, and what stops the cleaning', steps: [
    read('Room that can be used again', '`VACUUM` walks through a table and finds the dead rows that nobody can see any more. It marks their room as free, so new rows can go there.\n\nThe file normally stays as large as it was. That is fine: the next sales fill the holes. **Autovacuum** does this in the background, table by table.\n\nThis saved copy from a busy server shows living and dead rows.', `SELECT relname, n_live_tup, n_dead_tup
FROM table_stats
ORDER BY n_dead_tup DESC;`, { db: st }),
    write('On a real server, these numbers are in the view `pg_stat_user_tables`. Here, read them from `table_stats`.\n\nShow `relname` and `dead_percent`, the share of dead rows among **all** rows (living and dead) in percent, rounded to whole numbers. Only tables with more than **20** percent.', { db: st, solution: `SELECT relname,
  ROUND(100.0 * n_dead_tup
    / (n_live_tup + n_dead_tup)) AS dead_percent
FROM table_stats
WHERE 100.0 * n_dead_tup
  / (n_live_tup + n_dead_tup) > 20;`, names: true, hint: 'Multiply by 100.0 first, because whole numbers would lose everything after the point.', done: 'Two tables carry more dead rows than living ones. That is called **bloat**: every scan reads mostly rubbish.', mistakes: [
      [/n_dead_tup ?\/ ?n_live_tup/i, 'This compares dead rows with living ones. The question is about the share of all rows, so divide by both together.', 'SELECT relname, ROUND(100.0 * n_dead_tup / n_live_tup) AS dead_percent FROM table_stats WHERE 100.0 * n_dead_tup / n_live_tup > 20;'],
      [/^(?!.*(100\.0|numeric|float))/i, 'Two whole numbers give a whole number, and the part after the point is cut off. Multiply by `100.0` first.', 'SELECT relname, n_dead_tup / (n_live_tup + n_dead_tup) * 100 AS dead_percent FROM table_stats WHERE n_dead_tup / (n_live_tup + n_dead_tup) * 100 > 20;'] ] }),
    read('Somebody still looks at the old version', 'VACUUM may only remove a version that **nobody** can still need. One open transaction is enough to stop it, even if it never touched this table.\n\nWe tried this timeline on a real server. In step 3, VACUUM reported "1000 are dead but not yet removable".', undefined, { show: { k: 'sessions', who: ['Report', 'Server'], steps: [
      { by: 0, code: 'BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT ...', note: 'stays open for hours' }, { by: 1, code: 'UPDATE seats ...', note: '1,000 dead rows' },
      { by: 1, code: 'VACUUM seats;', note: 'removes 0 of them', bad: true }, { by: 0, code: 'COMMIT;' }, { by: 1, code: 'VACUUM seats;', note: 'removes all 1,000' } ] } }),
    ask('Tables grow every day, although autovacuum runs often and reports no error. What do you look for first?', [
      ['A transaction that has been open for a very long time', 'Right. It may be a forgotten window with BEGIN, a stuck program, or a report. `pg_stat_activity` shows when each transaction began, as you will see later.'],
      ['A missing index', 'An index changes how rows are found. It does not keep dead rows alive.'],
      ['Too little memory', 'VACUUM may take longer then, but it would still remove the rows.'] ]),
    read('Earlier for busy tables', 'Autovacuum cleans a table when the dead rows reach about 20 percent of it. For the 310 events, that is soon. For 50 million tickets, it waits for 10 million dead rows, and then has a lot to do.\n\nLarge or busy tables get their own value. Here it starts at 1 percent.', `ALTER TABLE tickets
SET (autovacuum_vacuum_scale_factor = 0.01);

SELECT relname, reloptions
FROM pg_class
WHERE relname = 'tickets';`, { db }),
    write('In a rush, every seat is changed several times: held, released, held again, sold. Let autovacuum start at **2** percent of dead rows for the table `seats`. Then show `reloptions` of this table from `pg_class`.', { solution: `ALTER TABLE seats
SET (autovacuum_vacuum_scale_factor = 0.02);

SELECT reloptions
FROM pg_class
WHERE relname = 'seats';`, hint: 'The same as the example. 2 percent is 0.02.', done: 'More often, but less each time. Many people switch autovacuum off because "it disturbs". That is the wrong way: it disturbs most when it comes too late.', mistakes: [
      [/scale_factor ?= ?(2|0\.2) ?\)/i, 'The value is a share: 1 means 100 percent, so 2 percent is 0.02.', "ALTER TABLE seats SET (autovacuum_vacuum_scale_factor = 0.2); SELECT reloptions FROM pg_class WHERE relname = 'seats';"],
      [/autovacuum_enabled ?= ?(false|off)/i, 'This switches the cleaning off for the table. It should come more often.', "ALTER TABLE seats SET (autovacuum_enabled = off); SELECT reloptions FROM pg_class WHERE relname = 'seats';"] ] }),
    { t: 'match', q: 'Four commands around tidying up. What does each one do?', bank: ['makes room free for new rows', 'rewrites the table, and blocks it', 'counts for the planner', 'throws all rows away'], done: 'VACUUM and VACUUM FULL cannot run inside a transaction. On this page, run VACUUM alone, without other statements.', rows: [
      { label: 'VACUUM tickets', answer: 'makes room free for new rows', why: 'People can go on reading and writing meanwhile.' },
      { label: 'VACUUM FULL tickets', answer: 'rewrites the table, and blocks it', why: 'The file gets small, but nobody can even read the table until it is done.' },
      { label: 'ANALYZE tickets', answer: 'counts for the planner', why: 'It collects the statistics from the first unit. It removes nothing.' },
      { label: 'TRUNCATE tickets', answer: 'throws all rows away', why: 'All pages are given back at once. Good for a table that should be empty.' } ] },
    ask('The table `seats` is 55 percent dead rows. It is Friday noon, and tickets for Aurora go on sale at one. A colleague wants to run `VACUUM FULL seats`. What do you say?', [
      ['Run a plain VACUUM now, and look for the cause', 'Right. It blocks nobody, and the holes are filled in the rush. VACUUM FULL would lock the table until it is done. If a file must really shrink, tools such as `pg_repack` do it with short locks.'],
      ['Good idea, a small table is quicker in the rush', 'Until it is done, not even a SELECT gets through. If it takes longer than planned, the sale starts with a dead website.'],
      ['Leave it, dead rows do no harm', 'More than half of each scan is wasted, exactly when every page counts.'] ]),
    ask('Autovacuum has a second job: it marks very old rows as "frozen". Why must that never be stopped for good?', [
      ['Transactions are counted with a number that runs out, and freezing makes old numbers free', 'Right. There are about four billion numbers, used in a circle. Near the end, the server refuses new changes to protect the data. With autovacuum on, you never get there.'],
      ['Frozen rows cannot be deleted by mistake', 'They can be changed and deleted like any others. Frozen only means: old enough for everyone to see.'],
      ['Without it, backups do not work', 'Backups do not depend on it. The danger is that the server stops taking changes.'] ]) ] },

  { id: 'postgresql-4-10', title: 'Updates that stay cheap', summary: 'HOT updates, fillfactor and useless indexes', steps: [
    read('A new version, and new signposts', 'An index entry points at the place of a row. A new version has a new place, so normally **every** index of the table gets a new entry, also those on columns that did not change.\n\nThere is a short cut, called a **HOT** update. If no indexed column changed, and the new version fits into the **same page**, the old entries stay valid. Nothing is written into any index.', `BEGIN;

UPDATE events SET sold = sold + 1 WHERE id = 1;
UPDATE events SET hall = 'Little Stage' WHERE id = 2;

${hot('events')}

COMMIT;`),
    ask('In the example, both updates were HOT: `n_tup_hot_upd` is 2. The view counts what the current transaction did. Now someone creates an index on `events (sold)`. What changes?', [
      ['Each sold ticket has to write into every index of the table', 'Right. The indexed column `sold` changes, so the short cut is gone. In our test, 1 of the 2 updates was still HOT: the one that changed the hall.'],
      ['Nothing, `events` is a small table', 'The size does not matter. What matters is whether an indexed column changes.'],
      ['Updates get faster, because the row is found quickly', 'The row is found by its id. The new index only adds work to each update.'] ]),
    fix('Someone wanted a list sorted by `sold`, and added an index for it. Since then, no sale is a HOT update any more. The list has 5 rows, so it needs no index. Drop `events_sold_idx` before the sale, so that the numbers show a HOT update.', { start: `CREATE INDEX events_sold_idx ON events (sold);


BEGIN;

UPDATE events SET sold = sold + 1 WHERE id = 1;

${hot('events')}

COMMIT;`, solution: `CREATE INDEX events_sold_idx ON events (sold);

DROP INDEX events_sold_idx;

BEGIN;

UPDATE events SET sold = sold + 1 WHERE id = 1;

${hot('events')}

COMMIT;`, hint: 'One line, between the CREATE INDEX and the BEGIN.', done: 'One update, and it is HOT. A number that changes all day is a bad column for an index.', mistakes: [
      [/set hall/i, 'The sale has to change `sold`. Remove the index, and leave the UPDATE as it is.', `CREATE INDEX events_sold_idx ON events (sold); BEGIN; UPDATE events SET hall = 'Little Stage' WHERE id < 3; ${hot('events')} COMMIT;`] ] }),
    read('Room to move', 'The second condition is room. A freshly filled table has none: its pages are packed. Here 100 of 1,000 rows change, and only 10 updates are HOT. The first new versions went into the last page, which had space left.\n\n`fillfactor` leaves room on purpose.', `${live('')}

BEGIN;

${change}

COMMIT;`),
    write('Create the table again, but let INSERT fill each page to only **80** percent: put `WITH (fillfactor = 80)` after the closing bracket.', { start: `${live('')}

BEGIN;

${change}

COMMIT;`, solution: `${live(' WITH (fillfactor = 80)')}

BEGIN;

${change}

COMMIT;`, hint: 'It stands between the closing bracket and the semicolon of CREATE TABLE.', done: 'All 100 are HOT now. The price is a table that is about a quarter larger. Use it for tables whose rows change often, such as seats, and not for a log. For an existing table, `ALTER TABLE ... SET` counts only for rows that come later.', mistakes: [
      [/fillfactor ?= ?0\.8/i, 'The fillfactor is written in percent, from 10 to 100.', `${live(' WITH (fillfactor = 0.8)')} BEGIN; ${change} COMMIT;`] ] }),
    ask('For which table is a low fillfactor a waste?', [
      ['A log that is only added to', 'Right. Its rows never change, so the free room would stay empty forever, and every scan would read more pages.'],
      ['Seats that are held, released and sold', 'These rows change several times in a few minutes. The room is used at once.'],
      ['A counter for each event', 'It changes all the time, so it needs room in its page more than any other table.'] ]),
    write('Every index costs something with each new row. Which ones are never used? A real server has the view `pg_stat_user_indexes`, and `index_stats` is a copy of it.\n\nShow `indexrelname` and `size_mb` of the indexes with an `idx_scan` of **0**, the largest first.', { db: st, solution: `SELECT indexrelname, size_mb
FROM index_stats
WHERE idx_scan = 0
ORDER BY size_mb DESC;`, ordered: true, names: true, hint: 'A WHERE and an ORDER BY.', done: 'Three indexes. But do not drop them yet, and read the next question.' }),
    ask('One of the three is `orders_request_key_key`. It belongs to a UNIQUE rule and was never used for a search. May it go?', [
      ['No, it makes sure that no request key comes twice', 'Right. A unique index works at every INSERT, and that is not counted as a scan. Only drop indexes that hold no rule. Also check copies of the server, which count for themselves.'],
      ['Yes, it was never used', 'It is used for every new order, to look for doubles. The number only counts searches by queries.'],
      ['Yes, the rule stays without the index', 'In PostgreSQL, a UNIQUE rule **is** its index. One does not exist without the other.'] ], { db: st }),
    gap('An index gets bloated too. Build it again without blocking the sales, and look for indexes that were left unfinished.', `-- on a real server, alone, outside a transaction:
-- REINDEX INDEX CONCURRENTLY tickets_event_idx;

SELECT indexrelid::regclass AS index_name
FROM ___
WHERE NOT ___;`, 'No rows is good news. If a command with CONCURRENTLY is stopped halfway, an index stays behind that costs work and helps nobody. Drop it and try again.', [
      [['pg_index', 'The list of all indexes, with their state.'], ['pg_stats', 'That view holds the statistics of columns.'], ['pg_stat_activity', 'That view shows what each connection is doing.']],
      [['indisvalid', 'It is false while an index is unfinished.'], ['indisunique', 'That tells you whether doubles are refused. Most indexes are not unique, and that is fine.'], ['indisprimary', 'That marks the index of a primary key.']] ], { db: 'tuned' }) ] },
] }
