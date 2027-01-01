import { chain } from '../chain.ts'
import { ask, check, fix, order, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { claim, jobsTable, main, swap } from './data.ts'

const fill = "INSERT INTO jobs (kind, order_id) VALUES ('email', 1), ('email', 3), ('refund', 4);"
const take = `UPDATE seats SET order_id = 2
WHERE event_id = 1 AND label IN (
  SELECT label FROM seats
  WHERE event_id = 1 AND order_id IS NULL
  ORDER BY label
  LIMIT 2
  FOR UPDATE SKIP LOCKED
)
RETURNING label;`

export const unit5: Unit = { title: 'Locks', lessons: [
  { id: 'postgresql-4-14', title: 'How strong is a lock?', summary: 'Four kinds of row locks, and locks on tables', steps: [
    read('Locks that nobody asked for', 'Every new order points at its event. While it is saved, PostgreSQL makes sure that the event cannot disappear: it takes the weakest row lock on it, `FOR KEY SHARE`.\n\n`FOR UPDATE` is the strongest one. It says: "I may delete this row, or change its key." So it stops **every** new order for this event, until you commit.', undefined, { show: { k: 'sessions', who: ['Office', 'Website'], steps: [
      { by: 0, code: 'BEGIN; SELECT ... FROM events WHERE id = 1 FOR UPDATE;' }, { by: 1, code: 'INSERT INTO orders (event_id, ...) VALUES (1, ...);', note: 'waits for the office', bad: true }, { by: 0, code: 'COMMIT;' } ] } }),
    read('One step weaker is enough', '`FOR NO KEY UPDATE` says: "I change this row, but not its key." New orders go on. Two people who both ask for this lock still wait for each other, so your count stays safe.\n\nA normal UPDATE takes this lock by itself, if it does not touch the columns of a key. So take it when you want to change a parent row.', `BEGIN;

SELECT sold, capacity FROM events
WHERE id = 1
FOR NO KEY UPDATE;

UPDATE events SET capacity = 420 WHERE id = 1
RETURNING capacity;

COMMIT;`),
    { t: 'match', q: 'One session holds a lock on the row of the event. What do the others notice?', bank: ['even new orders for the event wait', 'new orders go on, but nobody else can lock the row to change it', 'several sessions can hold it, and changes of the row wait', 'only deleting the event or changing its key waits'], done: 'From top to bottom, the locks get weaker. Take the weakest one that is enough.', rows: [
      { label: 'FOR UPDATE', answer: 'even new orders for the event wait', why: 'The event could be deleted, so a new order has to wait to know.' },
      { label: 'FOR NO KEY UPDATE', answer: 'new orders go on, but nobody else can lock the row to change it', why: 'The key of the event stays, and nothing else matters to the order.' },
      { label: 'FOR SHARE', answer: 'several sessions can hold it, and changes of the row wait', why: 'It says: I need this row to stay as it is.' },
      { label: 'FOR KEY SHARE', answer: 'only deleting the event or changing its key waits', why: 'Each new order takes this one by itself, because of the foreign key.' } ] },
    fix('The office sets the capacity while tickets are on sale. During that time, no order comes in. Weaken the lock, so that orders go on, and two people in the office still cannot change it at the same moment.', { start: `BEGIN;

SELECT sold, capacity FROM events
WHERE id = 4
FOR UPDATE;`, solution: `BEGIN;

SELECT sold, capacity FROM events
WHERE id = 4
FOR NO KEY UPDATE;`, hint: 'The capacity is no key.', done: 'The same protection for the numbers, and the sale goes on.', must: [{ has: /for no key update|for share/i, why: 'The row is right, but the lock is not the one that fits. You want to change the row, but not its key.' }, { has: /for no key update/i, why: 'Two people in the office can both hold this lock. Then both want to change the row, and each waits for the other: a deadlock.' }] }),
    ask('Two sessions both read the event with `FOR SHARE`, and then both want to UPDATE it. What happens?', [
      ['A deadlock, and one of them is stopped', 'Right. Each one waits until the other gives up its share. Whoever will change a row should take the strong lock at the first look.'],
      ['The second one waits, then both succeed', 'Both hold a share that blocks the other. Nobody can go first.'],
      ['Both succeed at once', 'Two sessions can never change the same row at the same time.'] ], { show: { k: 'sessions', who: ['Selma', 'Oskar'], steps: [
      { by: 0, code: 'BEGIN; SELECT ... FOR SHARE;' }, { by: 1, code: 'BEGIN; SELECT ... FOR SHARE;', note: 'works, a share can be shared' }, { by: 0, code: 'UPDATE events ...', note: 'waits for Oskar' }, { by: 1, code: 'UPDATE events ...', note: '?' } ] } }),
    write('With a join, `FOR UPDATE` locks the rows of **all** tables in it. `FOR UPDATE OF s` locks only those of the table with the short name `s`.\n\nShow the `title` of the event, and `label` and `price` of all **free** seats of event **5**, sorted by `label`. Lock the seats, but not the event.', { solution: `BEGIN;

SELECT e.title, s.label, s.price
FROM seats s
JOIN events e ON e.id = s.event_id
WHERE s.event_id = 5 AND s.order_id IS NULL
ORDER BY s.label
FOR UPDATE OF s;`, ordered: true, hint: 'A normal join, and the lock with OF at the end.', done: 'New orders for this event go on, because its row is not locked. In a join, always ask yourself which rows you really want to change.', must: [{ has: /for (no key )?update of (s|seats)( (nowait|skip locked))? ?;/i, why: 'The seats are right. But the lock is missing, or it also holds the event, and every new order would wait. End with `FOR UPDATE OF` and the short name of the seats.' }, { has: /begin|start transaction/i, why: 'Without BEGIN, the locks are gone as soon as the SELECT ends.' }] }),
    read('Tables have locks too', 'Every statement also locks its **table**, most of them very lightly. The view `pg_locks` shows what is held right now. Here you see the locks of your own transaction.\n\nThere are eight strengths. Remember the strongest one: `AccessExclusiveLock`. It stops everyone, even a plain SELECT.', `ALTER TABLE events ADD COLUMN note text;

SELECT mode FROM pg_locks
WHERE relation = 'events'::regclass;`),
    write('How strong is a CREATE INDEX? Create the index `events_hall_idx` on the column `hall` of `events`. Then show the `mode` of the lock on `events`, as in the example.', { solution: `CREATE INDEX events_hall_idx ON events (hall);

SELECT mode FROM pg_locks
WHERE relation = 'events'::regclass;`, hint: 'The second statement is the one from the example.', done: '`ShareLock`: others can read, but nobody can write until the index is ready. For a large table in a rush, that is far too long. `CREATE INDEX CONCURRENTLY` takes a weaker one, as you will see.', mistakes: [
      [/concurrently/i, 'CONCURRENTLY cannot run together with other statements, because it needs several transactions of its own. Here, use the normal form.', "CREATE INDEX CONCURRENTLY events_hall_idx ON events (hall); SELECT mode FROM pg_locks WHERE relation = 'events'::regclass;"] ] }),
    { t: 'match', q: 'What can others still do with the table meanwhile?', bank: ['read and write', 'only read', 'nothing'], done: 'These three answers decide what you may run on a Friday at one o\'clock.', rows: [
      { label: 'UPDATE seats SET price = 700 WHERE label = \'A4\'', answer: 'read and write', why: 'Only this row is locked for others who want to change it.' },
      { label: 'CREATE INDEX ON seats (price)', answer: 'only read', why: 'Every INSERT, UPDATE and DELETE waits.' },
      { label: 'ALTER TABLE seats ADD COLUMN note text', answer: 'nothing', why: 'It is short, but strict. How to make it safe comes in the next unit.' } ] } ] },

  { id: 'postgresql-4-15', title: 'Do not wait', summary: 'NOWAIT, SKIP LOCKED and time limits', steps: [
    read('Say no at once', 'A buyer clicks on seat A4. Someone else holds it at this moment. Should the page hang until the other one is done?\n\nWith `NOWAIT`, the SELECT gives up immediately, with the error `55P03`: "could not obtain lock on row". The page can say "This seat is being bought right now". Nobody else is here now, so you get the row.', `BEGIN;

SELECT label, price FROM seats
WHERE event_id = 1 AND label = 'A4'
  AND order_id IS NULL
FOR UPDATE NOWAIT;`),
    ask('The SELECT with NOWAIT returns **no row**, and no error. What does that tell you?', [
      ['The seat has already been sold or held', 'Right. No row fits `order_id IS NULL`. An error would mean that someone is busy with it, and might still change their mind.'],
      ['Someone holds a lock on the seat', 'That gives the error 55P03. Then the seat may become free again.'],
      ['The transaction has ended', 'It is still open, and other seats can be tried.'] ]),
    read('Take what is free', 'Often it does not matter **which** row you get. "Two seats together with the others who are buying now" should not mean waiting in line for A4.\n\n`SKIP LOCKED` leaves out rows that someone else has locked. Two sessions ask for the first two free seats at the same moment, and nobody waits. A third one gets no rows, because the four free seats are all locked.', undefined, { show: { k: 'sessions', who: ['Selma', 'Oskar'], steps: [
      { by: 0, code: 'SELECT ... LIMIT 2 FOR UPDATE SKIP LOCKED', note: 'gets A4 and A5' }, { by: 1, code: 'SELECT ... LIMIT 2 FOR UPDATE SKIP LOCKED', note: 'gets A6 and B4' } ] } }),
    write('Give order **2** the first two free seats of event **1**, sorted by `label`. Do it in one UPDATE: the subquery picks the seats, locks them, and leaves out seats that others have locked. Return the `label` of each seat.', { solution: take, hint: 'UPDATE seats ... WHERE event_id = 1 AND label IN (SELECT ... ORDER BY ... LIMIT 2 FOR UPDATE SKIP LOCKED).', done: 'This statement is the heart of the ticket sale. A thousand people can run it at the same moment, and no seat is given away twice.', must: [{ has: /for (no key )?update skip locked/i, why: 'Alone, this works. In a rush, a second buyer would pick the same seats, or wait for them. End the subquery with `FOR UPDATE SKIP LOCKED`.' }, { has: /event_id = 1.*event_id = 1|event_id, label|\w\.event_id = \w+\.event_id/i, why: 'Other events have seats with the same labels. The outer part has to name the event as well: `event_id = 1 AND label IN (...)`.' }], mistakes: [
      [/^(?!.*order_id is null)/i, 'These seats include sold ones. Only take seats where `order_id IS NULL`.', 'UPDATE seats SET order_id = 2 WHERE event_id = 1 AND label IN (SELECT label FROM seats WHERE event_id = 1 ORDER BY label LIMIT 2 FOR UPDATE SKIP LOCKED) RETURNING label;'] ] }),
    ask('What happens without any lock, when two sessions run `UPDATE seats SET order_id = ... WHERE event_id = 1 AND label = (SELECT ... LIMIT 1)` at the same moment?', [
      ['Both pick A4. The second one waits, and then writes over the first one', 'Right, and we saw exactly this with two sessions: A4 belonged to the second order, and the first buyer had been told that it was theirs. The outer WHERE did not ask again whether the seat was still free.'],
      ['The second one gets A5, because the first one was faster', 'Its subquery had already chosen A4 before the first one committed, and is not run again.'],
      ['The second one gets an error', 'At the default level there is no error. That makes it so dangerous.'] ]),
    ask('A colleague likes SKIP LOCKED, and uses it for the report "tickets sold today" too. Is that a good idea?', [
      ['No, rows that are locked at this moment would be missing', 'Right. SKIP LOCKED knowingly gives an incomplete answer. It is made for handing out work or stock. A plain SELECT never waits for row locks anyway.'],
      ['Yes, the report does not block anybody then', 'It would block others, because it locks every row that it reads. And its number would be too small.'],
      ['Yes, but only with ORDER BY', 'The order does not bring back the rows that were left out.'] ]),
    read('A limit for waiting', 'By default, a session waits for a lock **forever**. In a rush, waiting sessions pile up until none are left for new buyers. So set limits:\n\n`lock_timeout`: how long to wait for one lock\n\n`statement_timeout`: how long one statement may run\n\n`idle_in_transaction_session_timeout`: how long an open transaction may do nothing\n\n`SET LOCAL` counts only until the end of the transaction.', `BEGIN;
SET LOCAL lock_timeout = '2s';

UPDATE events SET sold = sold + 1 WHERE id = 1
RETURNING sold;

COMMIT;`),
    { t: 'match', q: 'Which limit helps in each case?', bank: ['lock_timeout', 'statement_timeout', 'idle_in_transaction_session_timeout'], done: 'Many teams set all three for the role of the website with `ALTER ROLE ... SET`, and longer ones for reports.', rows: [
      { label: 'A program opened a transaction, and then crashed without closing it', answer: 'idle_in_transaction_session_timeout', why: 'No statement is running, so the other two limits never count. This one ends the session, and its locks are gone.' },
      { label: 'Someone forgot the join condition, and the query runs for hours', answer: 'statement_timeout', why: 'It waits for nobody. It works too much.' },
      { label: 'An ALTER TABLE stands behind a long report', answer: 'lock_timeout', why: 'It waits for its lock on the table, and everyone else stands behind it.' } ] },
    write('The website must never hang for long. For one transaction only, let it wait at most **500** milliseconds for a lock. Then sell one ticket for event **5**: add 1 to `sold`, if there is room, and return `sold`. Commit.', { solution: `BEGIN;
SET LOCAL lock_timeout = '500ms';

UPDATE events SET sold = sold + 1
WHERE id = 5 AND sold < capacity
RETURNING sold;

COMMIT;`, hint: "SET LOCAL lock_timeout = '500ms'; stands right after BEGIN.", done: 'If the row stays locked for too long, the buyer gets a friendly "please try again" after half a second, and the connection is free for the next one.', must: [{ has: /begin ?;.*set local lock_timeout (=|to) ?'?(500 ?(ms)?|0\.5 ?s)'?/i, why: "The ticket is sold, but the waiting has no limit, or one that lasts longer than this transaction. After BEGIN, write `SET LOCAL lock_timeout = '500ms';`." }, { has: /sold (< ?|\+ ?1 ?<= ?)capacity|capacity ?> ?sold/i, why: 'Event 5 has room, but the next one may not. Put `sold < capacity` into the WHERE.' }] }) ] },

  { id: 'postgresql-4-16', title: 'A queue of work', summary: 'Jobs that survive a crash', steps: chain(main.seed, [
    read('Not while the buyer waits', 'After a payment, the buyer gets an e-mail with the tickets. If the sale sends it right away, everyone waits for the mail server. And if the sale is rolled back later, the mail is out already.\n\nSo the sale only writes a **job** into a table, in the same transaction. Either both are saved, or neither. Other programs, the **workers**, do the jobs later.'),
    { t: 'build', q: 'Create the table `jobs`:\n\n`id` numbers itself and is the key\n\n`kind`, a text that must be there, such as `email`\n\n`order_id`, a whole number that must be there and points at `orders`\n\n`attempts`, a whole number that must be there and starts at 0\n\n`taken_at` and `done_at`, two moments that may be empty', start: 'CREATE TABLE jobs (\n\n);', solution: jobsTable, hint: 'Moments are `timestamptz`. Without NOT NULL, they may be empty.', done: 'A job without `taken_at` is waiting. One with `done_at` is finished. No column for the state is needed.', checks: [
      check('A new job is waiting', 'We added a job with only a kind and an order. The attempts should be 0, and both moments empty.', "INSERT INTO jobs (kind, order_id) VALUES ('email', 1); SELECT id, kind, order_id, attempts, taken_at, done_at FROM jobs", swap(jobsTable, 'taken_at timestamptz', 'taken_at timestamptz DEFAULT now()')),
      check('Only for real orders', 'A job for order 99 was accepted, and there is no such order. Add the reference.', "INSERT INTO jobs (kind, order_id) VALUES ('email', 99)", swap(jobsTable, ' REFERENCES orders', ''), '23503') ] },
    read('Taking the next job', 'Several workers ask for the next job at the same time. Each one should get a different job, and nobody should wait. You know the tool: `SKIP LOCKED`.\n\nThe worker marks the job as taken and commits **at once**. Then it sends the mail, without any open transaction. At the end, it sets `done_at`.', undefined, { show: { k: 'sessions', who: ['Worker 1', 'Worker 2'], steps: [
      { by: 0, code: 'UPDATE jobs SET taken_at = now() ... SKIP LOCKED', note: 'gets job 1' }, { by: 1, code: 'UPDATE jobs SET taken_at = now() ... SKIP LOCKED', note: 'gets job 2 at once' }, { by: 0, code: 'sends the mail' }, { by: 0, code: 'UPDATE jobs SET done_at = now() WHERE id = 1' } ] } }),
    ask('Why should the worker not keep its transaction open while it sends the mail?', [
      ['The open transaction holds a connection and a lock, and keeps VACUUM from cleaning', 'Right. A slow mail server would then slow down your database. Work outside belongs outside the transaction.'],
      ['A mail cannot be sent inside a transaction', 'The program could do it. PostgreSQL would not notice. It is slow and risky, but not forbidden.'],
      ['Another worker could take the same job otherwise', 'While the row is locked, SKIP LOCKED would leave it out. That part would even work.'] ]),
    read('When a worker dies', 'A worker takes job 7, and then its computer is switched off. The job stays "taken" forever, and nobody gets a ticket.\n\nSo a job is only **lent**. If it was taken more than five minutes ago and is not done, someone else may take it. And after three attempts, it is left for a person to look at. Something is wrong with it.', `SELECT now() - interval '5 minutes' < now() AS earlier;`),
    { t: 'build', q: 'Write `claim_job()`. It takes the next job and returns its row, or no row if there is none.\n\nIt takes the job with the smallest `id` that is not done, was never taken or was taken more than 5 minutes ago, and has fewer than 3 attempts.\n\nIt sets `taken_at` to `now()`, and adds 1 to `attempts`.\n\nJobs that another worker is taking at this moment are left out.', start: `CREATE FUNCTION claim_job() RETURNS SETOF jobs
LANGUAGE sql AS $$
  UPDATE jobs


  RETURNING *;
$$;`, given: fill, solution: claim, hint: 'UPDATE jobs SET ... WHERE id = (SELECT id FROM jobs WHERE ... ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED).', done: 'With this one function, your database is a reliable queue. For most teams, that is enough, and one more server is not needed.', checks: [
      check('Takes the first job', 'The first call should return job 1, with 1 attempt and the time in `taken_at`.', 'SELECT id, kind, attempts, taken_at = now() FROM claim_job()', swap(claim, 'ORDER BY id', 'ORDER BY id DESC')),
      check('Each call gives another job', 'We asked four times. The jobs 1, 2 and 3 should come, and then nothing.', 'CREATE TEMP TABLE got AS SELECT id FROM claim_job(); INSERT INTO got SELECT id FROM claim_job(); INSERT INTO got SELECT id FROM claim_job(); INSERT INTO got SELECT id FROM claim_job(); SELECT id FROM got ORDER BY id', swap(claim, "(taken_at IS NULL\n        OR taken_at < now() - interval '5 minutes')", 'true')),
      check('A lost job comes back', 'Job 1 was taken 6 minutes ago and never finished. It should be handed out again.', "UPDATE jobs SET taken_at = now() - interval '6 minutes', attempts = 1 WHERE id = 1; SELECT id, attempts FROM claim_job()", swap(claim, "\n        OR taken_at < now() - interval '5 minutes'", '')),
      check('A job in work stays', 'Job 1 was taken 4 minutes ago. The next worker should get job 2.', "UPDATE jobs SET taken_at = now() - interval '4 minutes', attempts = 1 WHERE id = 1; SELECT id FROM claim_job()", swap(claim, '5 minutes', '3 minutes')),
      check('Finished jobs stay finished', 'Job 1 was done an hour ago. It must not be handed out again, or the buyer gets a second mail.', "UPDATE jobs SET taken_at = now() - interval '1 hour', done_at = now() - interval '1 hour', attempts = 1 WHERE id = 1; SELECT id FROM claim_job()", swap(claim, 'done_at IS NULL\n      AND ', '')),
      check('After three attempts it is left alone', 'Job 1 has failed three times. The next worker should get job 2.', "UPDATE jobs SET taken_at = now() - interval '1 hour', attempts = 3 WHERE id = 1; SELECT id FROM claim_job()", swap(claim, '\n      AND attempts < 3', '')),
      check('Safe with many workers', 'Alone, it works. But two workers at the same moment would wait for each other. End the subquery with `FOR UPDATE SKIP LOCKED`.', "SELECT prosrc ~* 'for\\s+(no\\s+key\\s+)?update\\s+skip\\s+locked' FROM pg_proc WHERE proname = 'claim_job'", swap(claim, '\n    FOR UPDATE SKIP LOCKED', '')) ] },
    ask('A worker sends the mail. Before it can write `done_at`, it crashes. What will happen?', [
      ['After five minutes another worker sends the mail again', 'Right. A queue gives you **at least once**, never exactly once. For a mail, that is fine. For a refund, send a key along, such as the number of the job, so that the bank recognizes the second one.'],
      ['Nothing, the mail was sent', 'The database cannot know that. For it, the job is still not done.'],
      ['The mail is taken back with a ROLLBACK', 'A ROLLBACK only undoes changes in the database. A mail is out.'] ]),
    order('Put the life of one job in the right order.', 'The two short transactions are at the beginning and at the end. The slow work is between them.', [
      ["INSERT INTO jobs (kind, order_id) VALUES ('email', 2);", 'The sale writes the job, in its own transaction.'],
      ['SELECT * FROM claim_job();', 'A worker borrows it. This is committed at once.'],
      ['-- the worker sends the mail', 'Outside the database, with no transaction open.'],
      ['UPDATE jobs SET done_at = now() WHERE id = 1;', 'Only now is the job finished.'] ], { db: 'queue' }) ]) },

  { id: 'postgresql-4-17', title: 'Locks with a name', summary: 'Advisory locks for work without a row', steps: [
    read('A lock on an idea', 'Every minute, two servers start the same cleaning job. Only one should do it. Which row should they lock? There is none.\n\nAn **advisory lock** is a lock on a number that you choose. `pg_try_advisory_xact_lock(42)` gives `true` if you got it, and `false` if someone else has it. PostgreSQL does not know what the 42 means. All your programs have to agree on it.', `BEGIN;

SELECT pg_try_advisory_xact_lock(42) AS got_it;

COMMIT;`, { show: { k: 'sessions', who: ['Server 1', 'Server 2'], steps: [
      { by: 0, code: 'BEGIN; SELECT pg_try_advisory_xact_lock(42);', note: 'true, it cleans' }, { by: 1, code: 'BEGIN; SELECT pg_try_advisory_xact_lock(42);', note: 'false, it goes home' }, { by: 0, code: 'COMMIT;', note: 'the lock is free again' } ] } }),
    read('A number from a name', 'Who remembers what 42 means? `hashtext` turns a text into a number. The same text always gives the same number on this server.\n\nThere is also a form with two numbers: one for the kind of work, one for the row.\n\n`pg_locks` shows advisory locks too.', `BEGIN;

SELECT pg_try_advisory_xact_lock(
  hashtext('release seats'), 1
) AS got_it;

SELECT locktype, mode FROM pg_locks
WHERE locktype = 'advisory';

COMMIT;`),
    write('Two servers want to write the daily report for event **5**. In a transaction, try to get the advisory lock made of `hashtext(\'daily report\')` and the number 5, without waiting. Name the result `got_it`. Leave the transaction open, because the report is written now.', { solution: `BEGIN;

SELECT pg_try_advisory_xact_lock(
  hashtext('daily report'), 5
) AS got_it;`, names: true, hint: 'BEGIN, then the function with two numbers.', done: 'The second server gets `false` and can stop. When the first one commits, or crashes, the lock is free by itself.', must: [{ has: /begin|start transaction/i, why: 'Without BEGIN, the transaction ends with the SELECT, and the lock is gone at once.' }, { has: /hashtext ?\( ?'daily report' ?\) ?, ?5/i, why: 'Every server must ask for the same lock. Use `hashtext(\'daily report\')` and `5`.' }], mistakes: [
      [/pg_advisory_xact_lock/i, 'Without `try`, the second server waits until the first is done, and then writes the report again.', "BEGIN; SELECT pg_advisory_xact_lock(hashtext('daily report'), 5) AS got_it;"] ] }),
    ask('There is also `pg_advisory_lock`, without `xact`. It holds the lock until you free it or the connection ends. Why is it risky?', [
      ['If the program forgets to free it, the lock stays, even after COMMIT', 'Right. With shared connections, the next program gets a connection that still holds the lock of someone else. The form with `xact` cleans up after itself.'],
      ['It is not strong enough', 'It is as strong. The only difference is when it ends.'],
      ['It locks a whole table', 'It locks nothing but the number.'] ]),
    ask('Someone holds the advisory lock for event 5. Another program, written by someone else, runs `UPDATE events SET sold = 0 WHERE id = 5`. What happens?', [
      ['The UPDATE goes through', 'Right. The lock is only advice. It protects against programs that ask for it, and no others. For the data itself, use row locks and constraints.'],
      ['It waits for the advisory lock', 'PostgreSQL does not connect the number 5 with this row.'],
      ['It stops with an error', 'No rule is broken. Nobody told the UPDATE about the lock.'] ]),
    read('Waiting can be right', 'Without `try`, the function waits. That is useful if something must happen one after the other, and there is no row yet to lock.\n\nExample: at most 6 tickets per buyer, for buyers who may have no row anywhere. Lock the pair of event and e-mail address, count, then insert. Only two orders of the **same** buyer wait for each other. All others go on.', `BEGIN;

SELECT pg_advisory_xact_lock(
  1, hashtext('kari@example.com')
);

SELECT COUNT(*) FROM orders
WHERE event_id = 1 AND buyer = 'Kari Ruud';

COMMIT;`),
    write('Each buyer may have at most **2** orders for an event. In one transaction, wait for the advisory lock made of the number **1** (the event) and `hashtext(\'Jonas Haugen\')`. Then add an order for Jonas for event 1, with the total 690, held until `2026-12-01 10:20+00`, but only if he has fewer than 2 orders for this event. Return its `id`, and commit.', { solution: `BEGIN;

SELECT pg_advisory_xact_lock(
  1, hashtext('Jonas Haugen')
);

INSERT INTO orders (event_id, buyer, total, held_until)
SELECT 1, 'Jonas Haugen', 690, '2026-12-01 10:20+00'
WHERE (
  SELECT COUNT(*) FROM orders
  WHERE event_id = 1 AND buyer = 'Jonas Haugen'
) < 2
RETURNING id;

COMMIT;`, hint: 'First the lock, then INSERT ... SELECT ... WHERE (SELECT COUNT(*) ...) < 2.', done: 'In the lesson about rules over several rows, all buyers met at the row of the event, and stood in one line. Here, only two requests of Jonas would wait for each other.', must: [{ has: /pg_advisory_xact_lock ?\( ?1 ?, ?hashtext ?\( ?'jonas haugen' ?\) ?\).*insert/i, why: 'The order is there. But two requests at the same moment could both count 1. Take the lock with `pg_advisory_xact_lock(1, hashtext(\'Jonas Haugen\'))` before you count.' }, { has: /begin|start transaction/i, why: 'Without BEGIN, the lock is gone before the INSERT starts.' }, { has: /count ?\(/i, why: 'The order was added without counting. Add the condition with `COUNT(*)`.' }] }),
    { t: 'match', q: 'What do you use?', bank: ['FOR UPDATE SKIP LOCKED', 'unique key', 'advisory lock'], done: 'Reach for the advisory lock last: only when there is no row and no rule that could do the work.', rows: [
      { label: 'Only one server at a time runs the nightly cleaning', answer: 'advisory lock', why: 'There is no row that stands for "cleaning".' },
      { label: 'Ten workers take jobs from a table', answer: 'FOR UPDATE SKIP LOCKED', why: 'The jobs are rows. Lock the row itself.' },
      { label: 'The same payment must not be saved twice', answer: 'unique key', why: 'The key works for every program, also for one that knows nothing about your locks.' } ] } ] },

  { id: 'postgresql-4-18', title: 'Who blocks whom?', summary: 'Find the session that everyone waits for', steps: [
    read('The website hangs', 'At five past one, no order comes through. Now you need `pg_stat_activity`: one row for each connection, with its state and its latest query. The function `pg_blocking_pids(pid)` lists the sessions that a session is waiting for.\n\nThe table `activity` is a copy from such a minute. The list from the function is in the column `blocked_by`.', `SELECT pid, program, state, blocked_by
FROM activity
ORDER BY pid;`, { db: 'busy' }),
    { t: 'match', q: 'What does each state mean?', bank: ['a statement is running or waiting', 'connected, with nothing open', 'a transaction is open, and nothing is running'], done: 'The third one is the dangerous one. It does no work, and still holds its locks.', rows: [
      { label: 'active', answer: 'a statement is running or waiting', why: 'Also a statement that waits for a lock counts as active.' },
      { label: 'idle', answer: 'connected, with nothing open', why: 'Harmless. A pool of connections always has some of these.' },
      { label: 'idle in transaction', answer: 'a transaction is open, and nothing is running', why: 'Someone wrote BEGIN, changed something, and then went for a coffee.' } ] },
    write('Who is waiting? Show `pid`, `program` and `xact_start` of every session that is blocked by at least one other, the longest open transaction first. `cardinality(list)` gives the number of values in a list.', { db: 'busy', solution: `SELECT pid, program, xact_start
FROM activity
WHERE cardinality(blocked_by) > 0
ORDER BY xact_start;`, ordered: true, hint: 'The list of a session that waits for nobody is empty, so its cardinality is 0.', done: 'Three sessions wait. In a real rush, it would be 300 a minute later. But these are the victims, not the cause.', mistakes: [
      [/blocked_by is not null/i, 'The list is never NULL. For a session that waits for nobody, it is an empty list. Look at its `cardinality`.', 'SELECT pid, program, xact_start FROM activity WHERE blocked_by IS NOT NULL ORDER BY xact_start;'],
      [/state = 'active'/i, 'Active sessions can also be working normally, such as the SELECT of 4133. Look at `blocked_by`.', "SELECT pid, program, xact_start FROM activity WHERE state = 'active' ORDER BY xact_start;"] ] }),
    read('Join the table with itself', 'Next to each waiting session, you want to see the one it waits for. `value = ANY(list)` is true if the value is in the list. So the table joins itself: `w` for waiting, `b` for blocking.\n\nOn a real server, write `pg_stat_activity` for both, and `pg_blocking_pids(w.pid)` for the list.', `SELECT w.pid AS waiting, b.pid AS blocking,
  b.state
FROM activity w
JOIN activity b ON b.pid = ANY(w.blocked_by)
ORDER BY w.pid;`, { db: 'busy' }),
    write('Stopping 4077 would help little, because it waits too. Find the **beginning** of the chain: sessions that block somebody, but wait for nobody. Show `pid`, `program`, `state` and `query`.', { db: 'busy', solution: `SELECT b.pid, b.program, b.state, b.query
FROM activity b
WHERE cardinality(b.blocked_by) = 0
  AND EXISTS (
    SELECT 1 FROM activity w
    WHERE b.pid = ANY(w.blocked_by)
  );`, hint: 'An empty list of its own, and EXISTS a session with this pid in its list.', done: 'Number 3990, a report program. It changed the event at 12:31, and never committed. Everyone else is waiting for it, directly or through others.', mistakes: [
      [/^(?!.*(cardinality|= '\{\}'))/i, 'This also finds 4077, which is waiting itself. Its own list must be empty.', 'SELECT DISTINCT b.pid, b.program, b.state, b.query FROM activity b JOIN activity w ON b.pid = ANY(w.blocked_by);'],
      [/^(?!.*(exists|join|any ?\(| in ?\())/i, 'These sessions wait for nobody, but most of them do not block anybody either. Check that someone has this pid in the list.', 'SELECT pid, program, state, query FROM activity WHERE cardinality(blocked_by) = 0;'] ] }),
    ask('`pg_cancel_backend(3990)` stops the running statement of a session. `pg_terminate_backend(3990)` ends the whole session. Which one helps here?', [
      ['`pg_terminate_backend`, because no statement is running', 'Right. The session is idle in its transaction, so there is nothing to cancel. Ending it rolls back its change, and all locks are gone. For a query that runs too long, try cancel first.'],
      ['`pg_cancel_backend`, because it is gentler', 'It is gentler, but it had no effect when we tried it: the transaction stayed open.'],
      ['Neither, only a restart of the server helps', 'A restart would throw out all buyers. It is enough to end one session.'] ], { db: 'busy' }),
    read('Deadlocks from a list', 'You know the rule: take locks in a fixed order. But one UPDATE of many rows locks them in the order in which it **finds** them, and that can differ from query to query. Two such updates can meet head on.\n\nSo lock first, sorted, and change afterwards. A CTE with `ORDER BY ... FOR UPDATE` does both in one statement.', `WITH mine AS (
  SELECT event_id, label FROM seats
  WHERE event_id = 1 AND label IN ('B4', 'A6')
  ORDER BY label
  FOR UPDATE
)
UPDATE seats s SET price = 500
FROM mine
WHERE s.event_id = mine.event_id
  AND s.label = mine.label
RETURNING s.label, s.price;`),
    fix('This job gives back the seats of orders **2** and **5**. In a rush, it sometimes ends in a deadlock with a buyer who changes seats. Lock the seats in the order of `event_id` and `label` first, in the CTE.', { start: `WITH mine AS (
  SELECT event_id, label FROM seats
  WHERE order_id IN (2, 5)
)
UPDATE seats s SET order_id = NULL
FROM mine
WHERE s.event_id = mine.event_id
  AND s.label = mine.label
RETURNING s.event_id, s.label;`, solution: `WITH mine AS (
  SELECT event_id, label FROM seats
  WHERE order_id IN (2, 5)
  ORDER BY event_id, label
  FOR UPDATE
)
UPDATE seats s SET order_id = NULL
FROM mine
WHERE s.event_id = mine.event_id
  AND s.label = mine.label
RETURNING s.event_id, s.label;`, hint: 'Two lines at the end of the CTE.', done: 'If all programs lock seats in this order, no circle can form. If one still does, PostgreSQL notices it after about a second, and stops one of the two. That is when you try again.', must: [{ has: /order by event_id, label for (no key )?update/i, why: 'The seats are free again, but nothing decides the order of the locks. End the CTE with `ORDER BY event_id, label` and `FOR UPDATE`.' }] }) ] },
] }
