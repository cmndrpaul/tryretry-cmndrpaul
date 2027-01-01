import { chain } from '../chain.ts'
import { ask, check, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { main, swap } from './data.ts'

const paySafe = `CREATE FUNCTION take_payment(
  p_ref text, p_order int, p_amount int
) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO payments (ref, order_id, amount)
  VALUES (p_ref, p_order, p_amount)
  ON CONFLICT (ref) DO NOTHING;

  IF NOT FOUND THEN
    RETURN 'seen before';
  END IF;

  UPDATE orders SET status = 'paid'
  WHERE id = p_order;
  RETURN 'paid';
END;
$$;`
const keyColumn = `ALTER TABLE orders ADD COLUMN request_key uuid UNIQUE;`
const placeOnce = `CREATE FUNCTION place_order(
  p_key uuid, p_event int, p_buyer text, p_total int
) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_id int;
BEGIN
  INSERT INTO orders (request_key, event_id, buyer, total, held_until)
  VALUES (p_key, p_event, p_buyer, p_total,
    now() + interval '10 minutes')
  ON CONFLICT (request_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM orders
    WHERE request_key = p_key;
  END IF;
  RETURN v_id;
END;
$$;`
const key = '5b0c1f6e-8a43-4d1c-9c2e-7f1d2a90b311'

export const unit4: Unit = { title: 'At the same moment', lessons: [
  { id: 'postgresql-4-11', title: 'What a transaction sees', summary: 'Read Committed and Repeatable Read', steps: [
    read('A new look for every statement', 'You know lost updates and FOR UPDATE. Now look at **reading**. By default, each statement sees what is committed at the moment when it starts. This level is called **Read Committed**.\n\nSo two statements in one transaction can disagree. Your practice engine has one connection, so such moments are pictures here. We ran every one of them on a real PostgreSQL server.', undefined, { show: { k: 'sessions', who: ['Report', 'Website'], steps: [
      { by: 0, code: 'BEGIN; SELECT SUM(total) ... paid', note: 'shows 3150' }, { by: 1, code: "UPDATE orders SET status = 'paid' WHERE id = 2;", note: '690 more' },
      { by: 0, code: 'SELECT SUM(total) ... paid', note: 'shows 3840', bad: true }, { by: 0, code: 'COMMIT;' } ] } }),
    ask('The daily report shows the total on page 1, and a list of all paid orders on page 2. On some days, the list adds up to more than the total. What is the reason?', [
      ['An order was paid between the two queries', 'Right. Each query is right by itself. Together they show two different moments. Nobody made a mistake in the numbers, so this is hard to find.'],
      ['The SUM forgets some rows', 'SUM counts every row that its statement can see. The second statement could see more.'],
      ['The report has to lock the table', 'A lock would stop the sales while the report runs. There is a better way.'] ]),
    read('One fixed picture', 'With `REPEATABLE READ`, the whole transaction sees one moment: the one of its first query. Whatever others commit, the picture stays.\n\nIt costs nothing extra, because the old versions are there anyway. For a report with several queries, this is what you want. `READ ONLY` adds a promise that nothing is changed.', `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;

SHOW transaction_isolation;`, { show: { k: 'sessions', who: ['Report', 'Website'], steps: [
      { by: 0, code: 'BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT SUM(total) ... paid', note: 'shows 3150' }, { by: 1, code: "UPDATE orders SET status = 'paid' WHERE id = 2;" },
      { by: 0, code: 'SELECT SUM(total) ... paid', note: 'still shows 3150' }, { by: 0, code: 'COMMIT;' } ] } }),
    write('Write the daily report so that its two parts always agree. Open a transaction that sees one fixed picture. First show the sum of `total` of all `paid` orders. Then list `id` and `total` of these orders, sorted by `id`. End the transaction.', { solution: `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;

SELECT SUM(total) FROM orders
WHERE status = 'paid';

SELECT id, total FROM orders
WHERE status = 'paid'
ORDER BY id;

COMMIT;`, ordered: true, hint: 'The level stands behind BEGIN, in the same line.', done: 'Both parts come from the same moment, even if a hundred orders are paid in between.', must: [{ has: /isolation level (repeatable read|serializable)/i, why: 'The list is right, but with a plain BEGIN each query still looks at its own moment. Add `ISOLATION LEVEL REPEATABLE READ`.' }, { has: /sum ?\(.*select id/i, why: 'The first part is missing. Show the sum before the list, in the same transaction.' }, { has: /commit|end ?;?$/i, why: 'The transaction is still open. A forgotten one keeps VACUUM from cleaning, so end it with COMMIT.' }] }),
    write('There is a second way, without a special level: one single statement always has one picture.\n\nWrite the report as **one** SELECT. Show `id` and `total` of each `paid` order, and next to it `of_all`, the sum of all paid orders, which is the same in each row. Sort by `id`.', { solution: `SELECT id, total,
  (SELECT SUM(total) FROM orders
   WHERE status = 'paid') AS of_all
FROM orders
WHERE status = 'paid'
ORDER BY id;`, ordered: true, names: true, hint: 'A subquery in the list of columns gives the sum.', done: 'Both parts come from the same moment, with the default level. For two numbers, this is the shortest solution. For a report with twelve queries, take the fixed picture.', mistakes: [
      [/group by/i, 'With GROUP BY id, each sum covers one order only. Work out the sum in a subquery of its own.', "SELECT id, total, SUM(total) AS of_all FROM orders WHERE status = 'paid' GROUP BY id, total ORDER BY id;"] ] }),
    read('The picture and the change', 'A fixed picture has a consequence. If you want to change a row that someone else has changed since your picture was taken, PostgreSQL cannot do both: keep the picture, and use the new value.\n\nSo it stops you with the error `40001`. Nothing is lost. The program starts the whole transaction again, with a new picture.', undefined, { show: { k: 'sessions', who: ['Selma', 'Oskar'], steps: [
      { by: 0, code: 'BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT sold ... id = 1', note: 'sees 396' }, { by: 1, code: 'UPDATE events SET sold = sold + 1 WHERE id = 1;', note: 'commits 397' },
      { by: 0, code: 'UPDATE events SET sold = sold + 2 WHERE id = 1;', note: 'could not serialize access due to concurrent update', bad: true } ] } }),
    ask('The same timeline with the default level, Read Committed. What does the last UPDATE of Selma do?', [
      ['It adds 2 to the 397, and the result is 399', 'Right. Before it changes the row, it takes the newest committed version. `sold = sold + 2` is safe that way. A number that Selma had calculated from the 396 would not be.'],
      ['It adds 2 to the 396, and the result is 398', 'That would be a lost update. It happens when the program sends a finished number, such as `sold = 398`.'],
      ['It stops with an error', 'The default level never gives this error. It goes on with the newest version.'] ]),
    { t: 'match', q: 'Which level is enough for each job?', bank: ['Read Committed', 'Repeatable Read'], done: 'Stay with the default for sales, and take a fixed picture for reports. A third level comes in the next lesson.', rows: [
      { label: 'One UPDATE that takes a seat, if it is still free', answer: 'Read Committed', why: 'One statement with its condition inside always looks at the newest version of the row.' },
      { label: 'A PDF with twelve queries that must fit together', answer: 'Repeatable Read', why: 'Twelve statements with one picture.' } ] } ] },

  { id: 'postgresql-4-12', title: 'Rules over several rows', summary: 'Write skew, and three ways to stop it', steps: [
    read('Both were right, together they were wrong', 'At a hockey game, at least **one** first-aider must be on duty. Maja and Pawel are. Both want to go home, and each program checks first: "Are there two? Then one may go."\n\nThey change **different** rows, so no lock and no conflict stops them. In the end, nobody is there. This is called **write skew**. Even Repeatable Read lets it happen.', undefined, { db: 'crew', show: { k: 'sessions', who: ['Maja', 'Pawel'], steps: [
      { by: 0, code: 'SELECT COUNT(*) ... on_duty', note: 'sees 2, so one may go' }, { by: 1, code: 'SELECT COUNT(*) ... on_duty', note: 'sees 2, so one may go' },
      { by: 0, code: "UPDATE crew SET on_duty = false ... 'Maja Lunde'; COMMIT;" }, { by: 1, code: "UPDATE crew SET on_duty = false ... 'Pawel Nowak'; COMMIT;", note: 'nobody is left', bad: true } ] } }),
    ask('Why did the lock that every UPDATE takes not help here?', [
      ['The two changed different rows', 'Right. A lock on a row protects this one row. The rule was about several rows together, and nobody locked those.'],
      ['The locks were released too early', 'They were held until COMMIT, as always. But they were on two different rows.'],
      ['The transactions were too short', 'Longer ones would make it worse. The time between looking and changing is where it goes wrong.'] ], { db: 'crew' }),
    write('First cure: lock **everything you base your decision on**. In a transaction, lock the rows of all first-aiders (`job` is `first aid`) of event **4** who are on duty, in the order of `person`. Show their `person`.\n\nLeave the transaction open. The program now looks at the answer.', { db: 'crew', solution: `BEGIN;

SELECT person FROM crew
WHERE event_id = 4
  AND job = 'first aid'
  AND on_duty
ORDER BY person
FOR UPDATE;`, ordered: true, hint: 'A normal SELECT with three conditions, an ORDER BY, and the lock at the end.', done: 'Pawel now waits at this same SELECT. When Maja has committed, he gets only his own name back, and knows that he has to stay. We tried it with two real sessions.', must: [{ has: /for (no key )?update/i, why: 'The names are right, but nothing is locked. End the SELECT with `FOR UPDATE`.' }, { has: /begin|start transaction/i, why: 'Without a transaction, the locks are gone as soon as the SELECT ends. Start with BEGIN.' }], mistakes: [
      [/count ?\(/i, 'FOR UPDATE does not work with a total, because a total has no rows to lock. Fetch the names, and let the program count them.', "BEGIN; SELECT COUNT(*) FROM crew WHERE event_id = 4 AND job = 'first aid' AND on_duty FOR UPDATE;"] ] }),
    read('You cannot lock a row that is not there', 'Another rule: one buyer may have only one open order per event. Both programs look for an open order of Kari and find **none**. There is nothing to lock. Both insert one.\n\nEven one clever INSERT with the check inside does not help. Its check cannot see what the other one has not committed.', undefined, { show: { k: 'sessions', who: ['Phone', 'Laptop'], steps: [
      { by: 0, code: 'BEGIN; INSERT ... WHERE (SELECT COUNT(*) ...) < 1', note: 'counts 0, inserts' }, { by: 1, code: 'INSERT ... WHERE (SELECT COUNT(*) ...) < 1', note: 'counts 0, inserts too', bad: true },
      { by: 0, code: 'COMMIT;', note: 'Kari has 2 orders' } ] } }),
    write('Second cure: let everyone meet at a row that **does** exist. For orders, that is the event.\n\nIn one transaction, lock the row of event **1**. Then add the order for `Kari Ruud` with the total **690**, held until `2026-12-01 10:20+00`, but only if she has no order with the status `held` for this event. Return the `id` of the order, and commit.', { solution: `BEGIN;

SELECT id FROM events WHERE id = 1 FOR UPDATE;

INSERT INTO orders (event_id, buyer, total, held_until)
SELECT 1, 'Kari Ruud', 690, '2026-12-01 10:20+00'
WHERE NOT EXISTS (
  SELECT 1 FROM orders
  WHERE event_id = 1 AND buyer = 'Kari Ruud'
    AND status = 'held'
)
RETURNING id;

COMMIT;`, hint: 'First the SELECT with the lock. Then `INSERT ... SELECT values WHERE NOT EXISTS (...)`.', done: 'The second program waits at the event. When it goes on, its INSERT is a new statement, sees the first order, and adds nothing. The price: all orders for this event stand in one line.', must: [{ has: /from events[^;]*for (no key )?update/i, why: 'The order is there, but two programs could do this at the same moment. Lock the event first, with FOR UPDATE.' }, { has: /for (no key )?update.*insert/i, why: 'The lock comes too late. Take it before you look and insert.' }, { has: /begin|start transaction/i, why: 'Without a transaction, the lock ends before the INSERT begins. Start with BEGIN.' }, { has: /not exists|count ?\(/i, why: 'The order was added without looking for an open one. Add `WHERE NOT EXISTS (...)`.' }] }),
    read('Third cure: SERIALIZABLE', 'The strictest level promises: the result is as if all transactions had run **one after the other**. PostgreSQL watches who read what. If no such order is possible, it stops one of them with the error `40001`.\n\nIn our test, Maja could go, and Pawel got "could not serialize access". On the second try, his program saw that he was alone, and he stayed.', `BEGIN ISOLATION LEVEL SERIALIZABLE;

SELECT COUNT(*) FROM crew
WHERE event_id = 4 AND job = 'first aid' AND on_duty;`, { db: 'crew' }),
    ask('What must be true for SERIALIZABLE to protect a rule?', [
      ['Every transaction that touches these rows uses it, and every program can try again', 'Right. A transaction with a lower level is not watched, so it can still break the rule. And without a second try, the buyer sees an error for nothing.'],
      ['The tables need no other constraints any more', 'Keys and checks stay useful. They are quicker, and they hold for every level and every program.'],
      ['The server must have only one connection', 'It works with any number of them. That is the point of it.'] ]),
    write('Often the best cure is none of the three. If a rule can be written as a constraint, the database keeps it for everyone, without waiting and without a second try.\n\nCreate the unique index `one_open_order`: only one order with the status `held` for each `event_id` and `buyer`. The lines below try to add a second one for Jonas Haugen.', { start: `

INSERT INTO orders (event_id, buyer, total, held_until)
VALUES (1, 'Jonas Haugen', 690, '2026-12-01 10:20+00')
ON CONFLICT DO NOTHING;

SELECT COUNT(*) FROM orders
WHERE buyer = 'Jonas Haugen';`, solution: `CREATE UNIQUE INDEX one_open_order
  ON orders (event_id, buyer)
  WHERE status = 'held';

INSERT INTO orders (event_id, buyer, total, held_until)
VALUES (1, 'Jonas Haugen', 690, '2026-12-01 10:20+00')
ON CONFLICT DO NOTHING;

SELECT COUNT(*) FROM orders
WHERE buyer = 'Jonas Haugen';`, hint: 'A partial index: two columns, and a WHERE for the status.', done: 'Still 1. If two programs insert at the same moment, the second one waits for the first, and is then refused.', must: [{ has: /where status = 'held'/i, why: 'Now a buyer can never order again for the same event, not even after an order expired. Add `WHERE status = \'held\'` to the index.' }, { has: /create unique index/i, why: 'The count is right, but nothing keeps the rule for the next program. Create the unique index.' }], mistakes: [
      [/create index/i, 'A normal index does not refuse anything. It needs the word UNIQUE.', "CREATE INDEX one_open_order ON orders (event_id, buyer) WHERE status = 'held'; INSERT INTO orders (event_id, buyer, total, held_until) VALUES (1, 'Jonas Haugen', 690, '2026-12-01 10:20+00') ON CONFLICT DO NOTHING; SELECT COUNT(*) FROM orders WHERE buyer = 'Jonas Haugen';"],
      [/unique index[^;]*\( ?buyer ?\)/i, 'With only the buyer, Jonas could not hold seats for two different events. Take both columns.', "CREATE UNIQUE INDEX one_open_order ON orders (buyer) WHERE status = 'held'; SELECT COUNT(*) FROM orders WHERE status = 'held';"] ] }),
    { t: 'match', q: 'Choose the cheapest guard that is enough.', bank: ['CHECK', 'unique index', 'lock the event', 'SERIALIZABLE'], done: 'A constraint costs nearly nothing. A lock makes people wait, and SERIALIZABLE needs second tries. Go on to those only when the rule does not fit into a constraint.', rows: [
      { label: 'The number of sold tickets is never above the capacity, both in one row', answer: 'CHECK', why: 'Both numbers are in the same row, so the row can judge itself.' },
      { label: 'A seat number exists once per event', answer: 'unique index', why: 'Two rows may not be equal. That is exactly what it does.' },
      { label: 'At most 6 tickets per buyer for one event, counted over several orders', answer: 'lock the event', why: 'A count over rows does not fit into a constraint. All orders of an event can meet at its row.' },
      { label: 'Many rules over many tables, and no row where all meet', answer: 'SERIALIZABLE', why: 'Then let the database watch, and try again when it says so.' } ] } ] },

  { id: 'postgresql-4-13', title: 'Do it again, safely', summary: 'Second tries, and payments that arrive twice', steps: chain(main.seed, [
    read('Errors that mean "try again"', 'Some errors are no mistake in your code. Two transactions met, and one had to give way: `40001` (could not serialize) and `40P01` (deadlock).\n\nThe answer is always the same: ROLLBACK, wait a few milliseconds, and run the **whole** transaction again, from its first SELECT. After a few tries, give up and tell the person.\n\nThis is the job of the program. A function in the database lives inside the transaction that has failed.'),
    { t: 'match', q: 'The program gets one of these errors. What should it do?', bank: ['try again, and it will probably work', 'try again, and check the order of the locks', 'tell the person which value is wrong', 'nothing, a programmer has to repair it'], done: 'A second try only helps when the first one failed because of somebody else.', rows: [
      { label: '40001 could not serialize access', answer: 'try again, and it will probably work', why: 'The other transaction is done, and the new try starts with a new picture.' },
      { label: '40P01 deadlock detected', answer: 'try again, and check the order of the locks', why: 'The way is free now. But if it happens often, two programs lock the same rows in a different order.' },
      { label: '23514 new row violates check constraint', answer: 'tell the person which value is wrong', why: 'The value breaks a rule. It will break it again.' },
      { label: '42703 column does not exist', answer: 'nothing, a programmer has to repair it', why: 'That is a mistake in the query. No second try will find the column.' } ] },
    read('When the answer gets lost', 'The bank sends "690 paid" to your server. You save it, but the network breaks before your "OK" arrives. So the bank sends it again. Banks do this on purpose: **at least once**.\n\nEach payment carries its own number, here `ref`. If that column is a key, the second copy finds its place taken. `ON CONFLICT DO NOTHING` turns this into silence, and `RETURNING` tells you whether a row was new.', `INSERT INTO payments (ref, order_id, amount)
VALUES ('pay-7101', 1, 1380), ('pay-7103', 2, 690)
ON CONFLICT (ref) DO NOTHING
RETURNING ref;`),
    says('Payment `pay-7101` was saved long ago. Now it arrives again. The table had 2 payments before. What does this return?', `INSERT INTO payments (ref, order_id, amount)
VALUES ('pay-7101', 1, 1380)
ON CONFLICT (ref) DO NOTHING;

SELECT COUNT(*), SUM(amount) FROM payments;`, [
      ['2 | 3150', 'Right. Nothing was added, and no error came. The bank can be told "OK" again.'],
      ['3 | 4530', 'That would be money that nobody paid. The key stops the second copy.'],
      ['An error', 'Without ON CONFLICT there would be a duplicate key error. DO NOTHING skips the row.'] ]),
    ask('Both copies arrive in the same millisecond, on two connections. What does the second INSERT do?', [
      ['It waits until the first one has committed, and then adds nothing', 'Right. And if the first one is rolled back, the second one goes in. Either way, exactly one stays. This is why a key is better than looking first with SELECT.'],
      ['Both go in, because neither can see the other', 'For a normal look with SELECT, that is true. A unique key also checks rows that are not committed yet, and waits.'],
      ['It fails with a deadlock', 'Only one of them waits here. A deadlock needs a circle.'] ], { show: { k: 'sessions', who: ['Copy 1', 'Copy 2'], steps: [
      { by: 0, code: "BEGIN; INSERT ... 'pay-7103' ON CONFLICT DO NOTHING" }, { by: 1, code: "INSERT ... 'pay-7103' ON CONFLICT DO NOTHING", note: 'waits' }, { by: 0, code: 'COMMIT;' } ] } }),
    { t: 'build', q: 'Write the function `take_payment(p_ref, p_order, p_amount)`. It saves the payment. If its `ref` is there already, it returns `seen before` and changes nothing else. If it is new, it sets the `status` of the order to `paid` and returns `paid`.\n\nAfter an INSERT, `FOUND` tells you whether a row went in.', start: `CREATE FUNCTION take_payment(
  p_ref text, p_order int, p_amount int
) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN

END;
$$;`, solution: paySafe, hint: 'INSERT with ON CONFLICT DO NOTHING first, then `IF NOT FOUND THEN RETURN ...`, and only after that the UPDATE.', done: 'The function can now be called ten times with the same payment. An action that you can repeat without harm is called **idempotent**.', checks: [
      check('A new payment pays the order', "`take_payment('pay-7103', 2, 690)` should return `paid`, and order 2 should be paid.", "CREATE TEMP TABLE answer AS SELECT take_payment('pay-7103', 2, 690) AS said; SELECT said, id, status FROM answer CROSS JOIN orders ORDER BY id", swap(paySafe, "\n  UPDATE orders SET status = 'paid'\n  WHERE id = p_order;", '')),
      check('The second copy changes no money', 'We sent the same payment twice, and the sum of all payments was wrong. Use the key `ref`, and `ON CONFLICT (ref) DO NOTHING`.', "SELECT take_payment('pay-7103', 2, 690); SELECT take_payment('pay-7103', 2, 690); SELECT COUNT(*), SUM(amount) FROM payments", swap(paySafe, 'DO NOTHING;', 'DO UPDATE SET amount = payments.amount + EXCLUDED.amount;')),
      check('The second copy says so', 'The second call should return `seen before`. Look at `FOUND` right after the INSERT.', "SELECT take_payment('pay-7103', 2, 690); SELECT take_payment('pay-7103', 2, 690)", swap(paySafe, "RETURN 'seen before'", "RETURN 'paid'")),
      check('An old copy does not touch the order again', 'Order 2 was paid and later cancelled. Then an old copy of the payment came, and the order was paid again. Leave the function before the UPDATE.', "SELECT take_payment('pay-7103', 2, 690); UPDATE orders SET status = 'expired' WHERE id = 2; SELECT take_payment('pay-7103', 2, 690); SELECT status FROM orders WHERE id = 2", swap(swap(swap(paySafe, "  IF NOT FOUND THEN\n    RETURN 'seen before';\n  END IF;\n\n", '  v_new := FOUND;\n'), 'BEGIN', 'DECLARE\n  v_new boolean;\nBEGIN'), "RETURN 'paid';", "RETURN CASE WHEN v_new THEN 'paid' ELSE 'seen before' END;")) ] },
    read('A key for the button', 'Payments bring their own number. A click on "Buy" does not. If the page hangs, people press again, and get two orders.\n\nSo the page makes up a number when it opens, and sends it with every click. A `uuid` is made for this: 128 bits, so large that nobody ever makes the same one twice. The function `gen_random_uuid()` creates one.', 'SELECT gen_random_uuid() AS request_key;'),
    ask('Who has to create the key?', [
      ['The page of the buyer, once for each order they want', 'Right. All clicks on this page carry the same key, so the server recognizes them. A new order starts with a new page, and with a new key.'],
      ['The server, whenever a request arrives', 'Then the second click gets another key, and looks like a new order. Nothing would be gained.'],
      ['The database, with a DEFAULT on the column', 'The default would make a new key for each INSERT. The two clicks would again be two orders.'] ]),
    { t: 'build', q: 'Add the column `request_key` with the type `uuid` to `orders`. No key may come twice. Old orders have none, and that is allowed.', start: 'ALTER TABLE orders ', solution: keyColumn, hint: 'One word after the type makes it unique.', done: 'In a UNIQUE column, several NULL values are fine. So the old orders do not disturb.', checks: [
      check('A key can be saved', 'We saved an order with a key. Check the name and the type of the column.', `UPDATE orders SET request_key = '${key}' WHERE id = 2; SELECT id, request_key FROM orders ORDER BY id`, "ALTER TABLE orders ADD COLUMN request_key uuid UNIQUE DEFAULT gen_random_uuid();"),
      check('The same key twice is refused', 'Two orders got the same key. Add UNIQUE.', `UPDATE orders SET request_key = '${key}' WHERE id IN (2, 5)`, 'ALTER TABLE orders ADD COLUMN request_key uuid;', '23505') ] },
    { t: 'build', q: `Write \`place_order(p_key, p_event, p_buyer, p_total)\`. It adds an order that is held for 10 minutes from now, and returns its \`id\`. If the key was used before, it returns the \`id\` of **that** order, and adds nothing.

\`now() + interval '10 minutes'\` gives the time. An \`interval\` is a length of time, and you can add it to a moment.`, start: `CREATE FUNCTION place_order(
  p_key uuid, p_event int, p_buyer text, p_total int
) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_id int;
BEGIN

  RETURN v_id;
END;
$$;`, solution: placeOnce, hint: 'INSERT ... ON CONFLICT (request_key) DO NOTHING RETURNING id INTO v_id. If `v_id` is NULL after that, fetch the id with a SELECT.', done: 'The buyer can press ten times, and gets the same order ten times. In the final project, you build this into the sale of the seats.', checks: [
      check('A new order', 'A call with a new key should return the id 6, and save event, buyer, total and the status `held`.', `CREATE TEMP TABLE answer AS SELECT place_order('${key}', 1, 'Kari Ruud', 690) AS said; SELECT said, id, event_id, buyer, total, status, request_key FROM answer CROSS JOIN orders WHERE id > 5`, swap(placeOnce, 'VALUES (p_key,', 'VALUES (NULL,')),
      check('The second click gives the same order', 'We called it twice with the same key. The second answer should be the id of the first order.', `SELECT place_order('${key}', 1, 'Kari Ruud', 690); SELECT place_order('${key}', 1, 'Kari Ruud', 690)`, swap(placeOnce, "\n  IF v_id IS NULL THEN\n    SELECT id INTO v_id FROM orders\n    WHERE request_key = p_key;\n  END IF;", '')),
      check('It is held for ten minutes', '`held_until` should be 10 minutes from now.', `SELECT place_order('${key}', 1, 'Kari Ruud', 690); SELECT held_until = now() + interval '10 minutes' FROM orders WHERE buyer = 'Kari Ruud'`, swap(placeOnce, "interval '10 minutes'", "interval '10 hours'")),
      check('Another key is another order', 'Two calls with two keys should make two orders, also for the same buyer.', `SELECT place_order('${key}', 1, 'Kari Ruud', 690); SELECT place_order('${key.replace('5b', '6c')}', 1, 'Kari Ruud', 690); SELECT COUNT(*) FROM orders WHERE buyer = 'Kari Ruud'`, swap(placeOnce, 'BEGIN\n', "BEGIN\n  SELECT id INTO v_id FROM orders WHERE buyer = p_buyer;\n  IF FOUND THEN RETURN v_id; END IF;\n")) ] },
    gap('A program sends the same order twice, because the first answer got lost. Put together what makes this harmless.', `ALTER TABLE orders ADD COLUMN request_key uuid ___;

INSERT INTO orders (request_key, event_id, buyer, total, held_until)
VALUES ('${key}', 2, 'Per Eide', 390, now())
ON CONFLICT (___) DO ___;

SELECT COUNT(*) FROM orders WHERE buyer = 'Per Eide';`, 'A unique key that the sender chose, and an INSERT that accepts "already there".', [
      [['UNIQUE', 'The database itself refuses a second row with the same key.'], ['NOT NULL', 'That forces everyone to send a key, but the same key could come twice. And old orders have none.'], ['DEFAULT gen_random_uuid()', 'That makes a new key for every attempt, so no double is ever found.']],
      [['request_key', 'This is the column that recognizes the second attempt.'], ['id', 'The id is new for each row, so it never collides.'], ['buyer', 'A buyer may order more than once.']],
      [['NOTHING', 'The first order stays as it is.'], ['UPDATE', 'DO UPDATE needs a SET, and would write over the first order.'], ['DELETE', 'There is no such form. A second click should not remove the order either.']] ]) ]) },
] }
