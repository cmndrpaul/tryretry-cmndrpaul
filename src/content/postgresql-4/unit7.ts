import { chain } from '../chain.ts'
import { ask, check, read, write } from '../make.ts'
import type { Lesson, Unit } from '../types.ts'
import { swap } from './data.ts'
import * as m from './sale.ts'

const project: Lesson = { id: 'postgresql-4-project', title: 'The week before the rush', summary: 'Seven real jobs, with little help', project: true, steps: [
  read('Friday, one o\'clock', 'On Friday at one, tickets for Aurora go on sale. You have the week to get ready, and everyone wants something from you.\n\nNobody tells you which tool to use. Look at the tables first, then decide. You have used everything you need in the lessons before.', `SELECT id, title, capacity, sold
FROM events
ORDER BY id;`),
  write('**Monday.** Where does the server spend its time? From `pg_stat_statements`, show the **three** queries that cost the most time in total: `query`, and `percent`, their share of the time of **all** queries, rounded to whole numbers. The largest first.', { db: 'stats', solution: `SELECT query,
  ROUND(100 * total_exec_time
    / (SELECT SUM(total_exec_time)
       FROM pg_stat_statements)) AS percent
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 3;`, ordered: true, names: true, hint: 'A subquery gives the sum over all rows.', done: 'One query takes 86 percent of all the time. The question for Friday is clear.', mistakes: [
    [/mean_exec_time/i, 'The time of one call says little. A slow query that runs once is no problem. Take the total.', 'SELECT query, ROUND(100 * mean_exec_time / (SELECT SUM(mean_exec_time) FROM pg_stat_statements)) AS percent FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 3;'] ] }),
  write('**Tuesday.** The box office wants the **two latest** tickets of each event in the hall `Kongen Arena` with an `id` of at most **40**. Events without tickets do not matter.\n\nShow `event_id`, `ticket_id` and `sold_at`, sorted by `event_id`, the latest first.', { db: 'tuned', solution: `SELECT e.id AS event_id, t.id AS ticket_id, t.sold_at
FROM events e
CROSS JOIN LATERAL (
  SELECT id, sold_at FROM tickets
  WHERE event_id = e.id
  ORDER BY sold_at DESC
  LIMIT 2
) t
WHERE e.hall = 'Kongen Arena' AND e.id <= 40
ORDER BY event_id, t.sold_at DESC;`, ordered: true, names: true, hint: 'A subquery that runs once for each event, and may use its id.', done: 'With the index on `event_id`, PostgreSQL only looks at the tickets of these events.', mistakes: [
    [/^(?!.*(limit 2|<= ?2|< ?3))/i, 'These are all tickets of the events. Keep only the two latest for each one.', "SELECT e.id AS event_id, t.id AS ticket_id, t.sold_at FROM events e JOIN tickets t ON t.event_id = e.id WHERE e.hall = 'Kongen Arena' AND e.id <= 40 ORDER BY event_id, t.sold_at DESC;"] ] }),
  write('**Wednesday.** Events without numbered seats only count their tickets. Write the statement that sells **3** tickets for event **1**: it adds 3 to `sold`, but never goes above `capacity`, however many buyers come at once. Return `sold`. No row means that there was not enough room.', { solution: `UPDATE events SET sold = sold + 3
WHERE id = 1 AND sold + 3 <= capacity
RETURNING sold;`, hint: 'One statement, with the check inside.', done: 'We ran it in two sessions at the same moment. The second one waited, looked at the new number 399, and got no row.', must: [{ has: /sold ?\+ ?3 ?<= ?capacity|capacity ?>= ?sold ?\+ ?3|capacity ?- ?sold ?>= ?3|sold ?<= ?capacity ?- ?3|3 ?<= ?capacity ?- ?sold/i, why: 'The number is right today. But nothing keeps the next buyer from going above the capacity. Put the check for 3 tickets into the WHERE.' }, { has: /set sold = (sold ?\+ ?3|3 ?\+ ?sold)/i, why: 'A finished number was worked out before, and may be old by now. Let the database add: `sold = sold + 3`.' }], mistakes: [
    [/sold ?< ?capacity/i, 'With one ticket left, this would still sell three. Check that all 3 fit.', 'UPDATE events SET sold = sold + 3 WHERE id = 1 AND sold < capacity;'] ] }),
  write('**Thursday, morning.** Order **2** has seat A3 of event **1**, and wants B4 instead. Someone else may want A3 or B4 at the same moment.\n\nWork in one transaction. First lock both seats, in the order of `label`. Then give B4 to order 2, but only if it is free, and make A3 free. At the end, commit, and show `label` and `order_id` of both seats, sorted by `label`.', { solution: `BEGIN;

SELECT label, order_id FROM seats
WHERE event_id = 1 AND label IN ('A3', 'B4')
ORDER BY label
FOR UPDATE;

UPDATE seats SET order_id = 2
WHERE event_id = 1 AND label = 'B4'
  AND order_id IS NULL;

UPDATE seats SET order_id = NULL
WHERE event_id = 1 AND label = 'A3'
  AND order_id = 2;

COMMIT;

SELECT label, order_id FROM seats
WHERE event_id = 1 AND label IN ('A3', 'B4')
ORDER BY label;`, ordered: true, hint: 'A SELECT with ORDER BY and FOR UPDATE, two UPDATEs, COMMIT, and a last SELECT.', done: 'Two people who swap the same two seats in opposite directions now stand in line, instead of ending in a deadlock. A real program looks at the first UPDATE: if no row changed, it rolls back.', must: [{ has: /order by label for (no key )?update/i, why: 'The seats are right. But nothing locks both of them in a fixed order first, so two swaps at once can end in a deadlock.' }, { has: /begin|start transaction/i, why: 'Without a transaction, the lock ends with its SELECT. Start with BEGIN.' }, { has: /set order_id = 2 where[^;]*order_id is null/i, why: 'It worked, because B4 was free. If it is sold, you would take it away from someone. Add `order_id IS NULL` to that UPDATE.' }] }),
  write('**Thursday, evening.** A rehearsal, and the site hangs. From `activity`, show for every session that blocks others directly: `pid`, `state` and `waiting`, the number of sessions that wait for it. The largest number first, then by `pid`.', { db: 'busy', solution: `SELECT b.pid, b.state, COUNT(*) AS waiting
FROM activity b
JOIN activity w ON b.pid = ANY(w.blocked_by)
GROUP BY b.pid, b.state
ORDER BY waiting DESC, b.pid;`, ordered: true, names: true, hint: 'The table with itself, and a group for each blocking session.', done: 'Number 4077 blocks more sessions, but it waits for 3990 itself. The longest line is not always the beginning.' }),
  write('**Friday, after the sale.** How many holds ran out in December? From `sales_log`, show for December **2026** each `event_id` with `expired`, the number of lines with this action, and `percent`: their share of all `held` lines of the event in that month, rounded to whole numbers. Sort by `event_id`. Only the part for December should be read.', { db: 'logs', solution: `SELECT event_id,
  COUNT(*) FILTER (WHERE action = 'expired') AS expired,
  ROUND(100.0 * COUNT(*) FILTER (WHERE action = 'expired')
    / COUNT(*) FILTER (WHERE action = 'held')) AS percent
FROM sales_log
WHERE at >= '2026-12-01' AND at < '2027-01-01'
GROUP BY event_id
ORDER BY event_id;`, ordered: true, names: true, hint: 'Two counts with FILTER, and two borders for `at`.', done: 'About a third of the holds run out. So releasing seats quickly is worth the work.', must: [{ has: /^(?!.*(date_trunc|extract|to_char|date_part|at ?::|cast ?\())/i, why: 'The numbers are right. But a calculation with `at` makes the planner read all months. Compare `at` with two borders.' }], mistakes: [
    [/^(?!.*(at >|at <|at between))/i, 'These are the numbers of all three months. Take December only.', "SELECT event_id, COUNT(*) FILTER (WHERE action = 'expired') AS expired, ROUND(100.0 * COUNT(*) FILTER (WHERE action = 'expired') / COUNT(*) FILTER (WHERE action = 'held')) AS percent FROM sales_log GROUP BY event_id ORDER BY event_id;"] ] }),
  ask('Friday, five to one. The manager asks for one last index on `seats`, "to be safe". Which answer is right?', [
    ['Not now. After the sale we look at what was slow', 'Right. CREATE INDEX would block every purchase while it runs. Even with CONCURRENTLY, each change of a seat would have to do more work, exactly during the rush.'],
    ['Yes, a normal CREATE INDEX, the table is small', 'Until it is ready, nobody can hold a seat. And afterwards, every hold is a bit slower.'],
    ['Yes, more indexes make everything quicker', 'They make some searches quicker, and every change slower. In a rush, seats are mostly changed.'] ]) ] }

const K = ['5b0c1f6e-8a43-4d1c-9c2e-7f1d2a90b311', '6c0c1f6e-8a43-4d1c-9c2e-7f1d2a90b312', '7d0c1f6e-8a43-4d1c-9c2e-7f1d2a90b313']
const held = (n: number, i = 0) => `SELECT hold_seats('${K[i]}', 1, 'Astrid Berg', ${n})`
/** Keeps the answer of a call, so that the last SELECT can show it next to the tables. */
const keep = (call: string) => `CREATE TEMP TABLE answer AS SELECT ${call} AS said`
const late = "UPDATE orders SET held_until = now() - interval '1 minute' WHERE id = 1"
const seatsOf = "SELECT label, order_id FROM seats WHERE order_id IS NOT NULL ORDER BY label"
const line = (at: string) => `INSERT INTO sales_log (at, event_id, order_id, action, amount) VALUES (${at}, 1, 1, 'paid', 690)`
const partOf = "SELECT tableoid::regclass::text = 'sales_log_' || to_char(at AT TIME ZONE 'UTC', 'YYYY_MM') AS in_its_month FROM sales_log"
const idx = (columns: string) => `SELECT COUNT(*) FROM pg_indexes WHERE tablename IN ('seats', 'orders') AND indexdef LIKE '%${columns}'`

const build: Lesson = { id: 'postgresql-4-build', title: 'Build ticket sales for a rush', summary: 'Holds, payments, jobs, a log, and a proof', project: true, built: 'ticket sales', file: 'my-ticket-sales.sql', ending: m.ending, steps: chain('', [
  read('400 seats, and everyone at once', 'Now you build the sale for Aurora. Buyers hold seats for ten minutes, then they pay. Some click twice. Some never pay. The bank sends messages twice.\n\nYour promise: no seat is sold twice, and no money is lost.\n\nHere, you test every piece alone. At the end you download the file, with a script that sends 50 buyers at once to your own PostgreSQL.'),
  { t: 'build', q: 'Two tables to start with.\n\n`events`: `id` (counts by itself, the key), `title`, and `starts_at`, a moment with time zone. All required.\n\n`orders`: `id` (the same), `request_key` (uuid, no double), `event_id` (an event), `buyer`, `total` (a whole number, 0 at first), `status` (`held` at first, only `held`, `paid` or `expired`), and `held_until`, a moment. All required.', start: 'CREATE TABLE events (\n\n);\n\nCREATE TABLE orders (\n\n);', solution: m.base, hint: "The status needs a DEFAULT and `CHECK (status IN ('held', 'paid', 'expired'))`.", done: 'The `status` is the only truth about an order. `held_until` only says when it may be released.', checks: [
    check('An order starts as held', 'We gave an order only its key, event, buyer and `held_until`. The status should be `held` and the total 0.', `INSERT INTO events (title, starts_at) VALUES ('Aurora', '2027-02-19 19:30+01'); INSERT INTO orders (request_key, event_id, buyer, held_until) VALUES ('${K[0]}', 1, 'Astrid Berg', '2026-12-01 10:10+00'); SELECT id, request_key, event_id, buyer, total, status, held_until FROM orders`, swap(m.base, "DEFAULT 'held'", "DEFAULT 'paid'")),
    check('The same key twice is refused', 'Two orders had the same `request_key`. Add UNIQUE.', `INSERT INTO events (title, starts_at) VALUES ('Aurora', '2027-02-19 19:30+01'); INSERT INTO orders (request_key, event_id, buyer, held_until) VALUES ('${K[0]}', 1, 'Astrid Berg', now()), ('${K[0]}', 1, 'Astrid Berg', now())`, swap(m.base, ' UNIQUE', ''), '23505'),
    check('Only three states', 'The status `maybe` was accepted. Add the CHECK.', `INSERT INTO events (title, starts_at) VALUES ('Aurora', '2027-02-19 19:30+01'); INSERT INTO orders (request_key, event_id, buyer, held_until, status) VALUES ('${K[0]}', 1, 'Astrid Berg', now(), 'maybe')`, swap(m.base, "\n    CHECK (status IN ('held', 'paid', 'expired'))", ''), '23514'),
    check('Only for real events', 'An order for event 99 was accepted. Add the reference.', `INSERT INTO orders (request_key, event_id, buyer, held_until) VALUES ('${K[0]}', 99, 'Astrid Berg', now())`, swap(m.base, ' REFERENCES events', ''), '23503') ] },
  { t: 'build', q: 'The table `seats`: `event_id` (an event), `label` such as `A01`, `price` (a whole number above 0), and `order_id`, which points at an order and is empty as long as the seat is free. The key is the pair of event and label.\n\nEach seat will change several times in a few minutes. So let INSERT fill the pages to only **70** percent.', start: 'CREATE TABLE seats (\n\n);', solution: m.seats, hint: '`WITH (fillfactor = 70)` stands after the closing bracket.', done: 'One seat is one row, with room for one order. That alone makes many mistakes impossible.', checks: [
    check('A seat is free at first', 'We added a seat without an order. Check the names of the columns, and that `order_id` may be empty.', "INSERT INTO events (title, starts_at) VALUES ('Aurora', now()); INSERT INTO seats (event_id, label, price) VALUES (1, 'A01', 690); SELECT event_id, label, price, order_id FROM seats", swap(m.seats, 'order_id int REFERENCES', 'order_id int DEFAULT 1 REFERENCES')),
    check('Each seat exists once', 'Seat A01 was there two times for the same event. Make the pair the primary key.', "INSERT INTO events (title, starts_at) VALUES ('Aurora', now()); INSERT INTO seats (event_id, label, price) VALUES (1, 'A01', 690), (1, 'A01', 690)", swap(m.seats, 'PRIMARY KEY (event_id, label)', 'UNIQUE (event_id, label, order_id)'), '23505'),
    check('Other events have an A01 too', 'Two events could not both have a seat A01. The key needs both columns.', "INSERT INTO events (title, starts_at) VALUES ('Aurora', now()), ('Nora Lind', now()); INSERT INTO seats (event_id, label, price) VALUES (1, 'A01', 690), (2, 'A01', 350); SELECT COUNT(*) FROM seats", swap(m.seats, 'PRIMARY KEY (event_id, label)', 'PRIMARY KEY (label)')),
    check('No seat for free', 'A price of 0 was accepted. Add the CHECK.', "INSERT INTO events (title, starts_at) VALUES ('Aurora', now()); INSERT INTO seats (event_id, label, price) VALUES (1, 'A01', 0)", swap(m.seats, ' CHECK (price > 0)', ''), '23514'),
    check('Room for changes', 'The pages are filled to the top. Add `WITH (fillfactor = 70)`.', "SELECT reloptions FROM pg_class WHERE relname = 'seats'", swap(m.seats, ' WITH (fillfactor = 70)', '')) ] },
  { t: 'build', given: m.hall, q: 'We typed the hall: 20 rows with 20 seats. Now three indexes, for three questions that come all the time:\n\nWhich seats of an event are free, sorted by label? Only free seats belong into this one.\n\nWhich seats belong to an order?\n\nWhich orders with the status `held` have run out, by `held_until`? Only held ones belong into this one.', start: '', solution: m.indexes, hint: 'Two of the three are partial indexes: they end with a WHERE.', done: 'In a rush, the first one gets smaller with every sale. There is no index on `price` or `total`, because nobody searches for them.', checks: [
    check('Free seats', 'There is no index on `event_id` and `label` that holds only seats without an order.', idx('(event_id, label) WHERE (order_id IS NULL)'), swap(m.indexes, '\n  WHERE order_id IS NULL', '')),
    check('Seats of an order', 'There is no index on `order_id` of `seats`. A foreign key does not create one.', idx('(order_id)'), swap(m.indexes, 'CREATE INDEX seats_of_order ON seats (order_id);\n', '')),
    check('Holds that ran out', 'There is no index on `held_until` that holds only orders with the status `held`.', idx("(held_until) WHERE (status = ''held''::text)"), swap(m.indexes, "\n  WHERE status = 'held'", '')) ] },
  read('The heart of the sale', 'Now `hold_seats`. It has to do several things in one call: keep the order once per key, take the first free seats that nobody else is taking, and undo everything if there are too few.\n\nThe last part is free. If a function ends with RAISE EXCEPTION, everything it did is undone, also the new order. You used own error codes in the course before.'),
  { t: 'build', q: 'Write `hold_seats(p_key, p_event, p_buyer, p_count)`. It returns the `id` of the order.\n\n1. Add the order, held for 10 minutes from now. If the key was used before, return the `id` of that order, and do nothing else.\n\n2. Give the order the first `p_count` free seats of the event, by `label`. Leave out seats that others have locked.\n\n3. If there are fewer than `p_count`, raise an error with the code `NS001`.\n\n4. Save the sum of the prices as `total` of the order.', start: `CREATE FUNCTION hold_seats(
  p_key uuid, p_event int, p_buyer text, p_count int
) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_id int;
  v_found int;
  v_total int;
BEGIN
  -- 1. the order

  -- 2. the seats

  -- 3. too few?

  -- 4. the total

  RETURN v_id;
END;
$$;`, solution: m.hold, hint: 'For part 2: WITH pick AS (SELECT ... LIMIT p_count FOR UPDATE SKIP LOCKED), taken AS (UPDATE ... FROM pick ... RETURNING s.price) SELECT COUNT(*), SUM(price) INTO v_found, v_total FROM taken;', done: 'We called it from two sessions with the same key at the same moment: the second one waited, and got the same order.', checks: [
    check('Holds the first free seats', 'After a call for 2 seats, order 1 should have A01 and A02, and a total of 1380.', `${held(2)}; SELECT s.label, o.id, o.event_id, o.buyer, o.total, o.status FROM seats s JOIN orders o ON o.id = s.order_id ORDER BY s.label`, swap(m.hold, 'ORDER BY label\n', 'ORDER BY label DESC\n')),
    check('Held for ten minutes', '`held_until` should be 10 minutes from now.', `${held(2)}; SELECT held_until = now() + interval '10 minutes' FROM orders`, swap(m.hold, '10 minutes', '1 hour')),
    check('The next buyer gets other seats', 'Two buyers with two keys asked for 2 seats each. Four seats should be held, for two orders.', `${held(2)}; ${held(2, 1)}; ${seatsOf}`, swap(m.hold, 'AND order_id IS NULL', 'AND price > 0')),
    check('A second click changes nothing', 'The same key came twice. The second call should return the first order, and hold no more seats.', `${held(2)}; ${keep(`hold_seats('${K[0]}', 1, 'Astrid Berg', 2)`)}; SELECT said, label, order_id FROM answer CROSS JOIN seats WHERE order_id IS NOT NULL ORDER BY label`, swap(m.hold, '    RETURN v_id;\n  END IF;', '  END IF;')),
    check('Too few seats is an error', 'We asked for 500 seats in a hall with 400. Raise an error with `USING ERRCODE = \'NS001\'`.', held(500), swap(m.hold, "\n      USING ERRCODE = 'NS001'", ''), 'NS001'),
    check('Safe in a rush', 'Alone, it works. But two buyers at the same moment could pick the same seats, or wait for each other. End the part that picks with `FOR UPDATE SKIP LOCKED`.', "SELECT prosrc ~* 'for\\s+(no\\s+key\\s+)?update\\s+skip\\s+locked' FROM pg_proc WHERE proname = 'hold_seats'", swap(m.hold, '\n    FOR UPDATE SKIP LOCKED', '')) ] },
  ask('Three seats are left. Kari asks for 3, while another buyer is taking one of them. Kari gets "Only 2 seats are free". A second later, the other buyer gives up. What does this mean for the website?', [
    ['It should say "try again", not "sold out"', 'Right. SKIP LOCKED leaves out seats that are only locked for a moment. The answer is quick, but it is about this moment. Seats can also come back when a hold runs out.'],
    ['The function has a mistake', 'It did what it should: it did not wait. With 5,000 buyers, waiting would be much worse.'],
    ['Kari has the 2 seats now', 'The error undid everything, also the order. Nothing is half done.'] ]),
  { t: 'build', q: 'Now the money. The table `payments`: `ref`, a text and the key, `order_id` (an order), `amount`, and `outcome`, which is `accepted` or `refund`. All required. An order can have only **one** payment with the outcome `accepted`.\n\nThe table `tickets`: `event_id`, `label` and `order_id` (an order), all required. A seat can have only one ticket: the key is `event_id` with `label`, and this pair must be a real seat.', start: 'CREATE TABLE payments (\n\n);\n\n\nCREATE TABLE tickets (\n\n);', solution: m.money, hint: 'For the one accepted payment, use a unique index with a WHERE. The pair needs `FOREIGN KEY (event_id, label) REFERENCES seats`.', done: 'Two rules that hold even if a function has a mistake: one ticket for each seat, and one accepted payment for each order.', checks: [
    check('A payment is saved', 'We saved a payment for order 1. Check the names of the columns.', `${held(1)}; INSERT INTO payments (ref, order_id, amount, outcome) VALUES ('bank-1', 1, 690, 'accepted'); SELECT ref, order_id, amount, outcome FROM payments`, 'CREATE TABLE payments (ref text PRIMARY KEY, order_id int, amount int); CREATE TABLE tickets (event_id int, label text, order_id int);'),
    check('Each reference once', 'The same `ref` was saved twice. Make it the primary key.', `${held(1)}; INSERT INTO payments (ref, order_id, amount, outcome) VALUES ('bank-1', 1, 690, 'refund'), ('bank-1', 1, 690, 'refund')`, swap(m.money, 'ref text PRIMARY KEY', 'ref text NOT NULL'), '23505'),
    check('Paid only once', 'One order had two payments with the outcome `accepted`. Create a unique index for them.', `${held(1)}; INSERT INTO payments (ref, order_id, amount, outcome) VALUES ('bank-1', 1, 690, 'accepted'), ('bank-2', 1, 690, 'accepted')`, swap(m.money, 'CREATE UNIQUE INDEX paid_once', 'CREATE INDEX paid_once'), '23505'),
    check('Several refunds are fine', 'An order could not have two refunds. The unique index should only count accepted payments.', `${held(1)}; INSERT INTO payments (ref, order_id, amount, outcome) VALUES ('bank-1', 1, 690, 'refund'), ('bank-2', 1, 690, 'refund'); SELECT COUNT(*) FROM payments`, swap(m.money, "\n  WHERE outcome = 'accepted'", '')),
    check('One ticket for each seat', 'Seat A01 had two tickets. The key of `tickets` is `event_id` with `label`.', `${held(1)}; ${held(1, 1)}; INSERT INTO tickets (event_id, label, order_id) VALUES (1, 'A01', 1), (1, 'A01', 2)`, swap(m.money, 'PRIMARY KEY (event_id, label),', 'PRIMARY KEY (event_id, label, order_id),'), '23505'),
    check('Only for real seats', 'A ticket for seat Z99 was accepted. Let the pair point at `seats`.', `${held(1)}; INSERT INTO tickets (event_id, label, order_id) VALUES (1, 'Z99', 1)`, swap(m.money, ',\n  FOREIGN KEY (event_id, label) REFERENCES seats', ''), '23503') ] },
  { t: 'build', given: m.jobs, q: `We typed the table \`jobs\`. You find its columns under "Your database now". Each job has a \`kind\` and the \`ref\` of a payment.

Write \`take_payment(p_ref, p_order, p_amount)\`. It returns the outcome.

1. Look at the order, and lock its row, so that no other payment can decide at the same moment.

2. If its status is \`held\` and the amount is equal to its total, the outcome is \`accepted\`. In all other cases, it is \`refund\`.

3. Save the payment. If the \`ref\` is there already, return the outcome from the first time, and do nothing else.

4. If accepted: set the order to \`paid\`, add a ticket for each of its seats, and add a job of the kind \`email\`. If not: add a job of the kind \`refund\`.`, start: `CREATE FUNCTION take_payment(
  p_ref text, p_order int, p_amount int
) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_status text;
  v_total int;
  v_outcome text := 'refund';
BEGIN


  RETURN v_outcome;
END;
$$;`, solution: m.pay, hint: 'SELECT status, total INTO ... FOR NO KEY UPDATE. Then the IF for the outcome. Then INSERT ... ON CONFLICT (ref) DO NOTHING, and `IF NOT FOUND THEN`.', done: 'Every payment that points at an order is saved, and becomes either tickets or a refund. We sent two payments for one order at the same moment: one was accepted, the other got its refund.', checks: [
    check('The right payment is accepted', 'Order 1 holds 2 seats for 1380. After the payment, the function should return `accepted`, and the order should be paid.', `${held(2)}; ${keep("take_payment('bank-1', 1, 1380)")}; SELECT said, p.ref, p.order_id, p.amount, p.outcome, o.status FROM answer CROSS JOIN payments p JOIN orders o ON o.id = p.order_id`, swap(m.pay, "UPDATE orders SET status = 'paid' WHERE id = p_order;", '')),
    check('The tickets are there', 'After the payment, there should be tickets for A01 and A02.', `${held(2)}; ${held(1, 1)}; SELECT take_payment('bank-1', 1, 1380); SELECT event_id, label, order_id FROM tickets ORDER BY label`, swap(m.pay, '\n    WHERE order_id = p_order;\n\n    INSERT INTO jobs', '\n    WHERE order_id IS NOT NULL;\n\n    INSERT INTO jobs')),
    check('A mail is waiting', 'There should be one job of the kind `email` for this payment.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); SELECT kind, ref, done_at FROM jobs`, swap(m.pay, "\n    INSERT INTO jobs (kind, ref) VALUES ('email', p_ref);", '')),
    check('A wrong amount is refunded', 'Someone paid 1000 for an order of 1380. The answer should be `refund`, with a job of this kind, and the order stays held.', `${held(2)}; ${keep("take_payment('bank-1', 1, 1000)")}; SELECT said, p.outcome, p.amount, o.status, j.kind FROM answer CROSS JOIN payments p JOIN orders o ON o.id = p.order_id LEFT JOIN jobs j ON j.ref = p.ref`, swap(m.pay, ' AND v_total = p_amount', '')),
    check('The same message twice', 'The bank sent `bank-1` two times. The second answer should again be `accepted`, and nothing should be there twice.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); ${keep("take_payment('bank-1', 1, 1380)")}; SELECT said, (SELECT COUNT(*) FROM payments) AS payments, (SELECT COUNT(*) FROM jobs) AS jobs, (SELECT COUNT(*) FROM tickets) AS tickets FROM answer`, swap(m.pay, "    SELECT outcome INTO v_outcome FROM payments\n    WHERE ref = p_ref;\n", '')),
    check('Money that comes too late', 'The order had expired before the payment came. The money must go back.', `${held(2)}; UPDATE orders SET status = 'expired' WHERE id = 1; SELECT take_payment('bank-1', 1, 1380); SELECT p.outcome, j.kind, (SELECT COUNT(*) FROM tickets) AS tickets FROM payments p LEFT JOIN jobs j ON j.ref = p.ref`, swap(m.pay, "v_status = 'held'", "v_status <> 'paid'")),
    check('Paid twice with two numbers', 'Order 1 was paid with `bank-1`, and then again with `bank-2`. The second payment should be a refund.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); SELECT take_payment('bank-2', 1, 1380); SELECT ref, outcome FROM payments ORDER BY ref`, swap(m.pay, "  IF v_status = 'held' AND v_total", "  IF v_status IN ('held', 'paid') AND v_total")),
    check('One decision at a time', 'Alone, it works. But two payments for one order could both see `held`. Lock the order when you look at it, with `FOR NO KEY UPDATE` or `FOR UPDATE`.', "SELECT prosrc ~* 'from\\s+orders[^;]*for\\s+(no\\s+key\\s+)?update' FROM pg_proc WHERE proname = 'take_payment'", swap(m.pay, '\n  FOR NO KEY UPDATE', '')) ] },
  ask('Why does the function lock the order **before** it saves the payment, and not after?', [
    ['So that the look, the decision and the saving are one piece', 'Right. The outcome is written with the payment, so it must be sure by then. Every function that touches an order starts with this lock. One fixed order also avoids deadlocks.'],
    ['Because an INSERT cannot come before a SELECT', 'It can. The result would only be wrong when two payments meet.'],
    ['Because the lock makes the INSERT quicker', 'A lock never makes anything quicker. It makes others wait.'] ]),
  { t: 'build', q: 'Write `release_expired()`. Orders with the status `held` whose `held_until` is over become `expired`, and their seats become free. It returns the number of freed **seats**.\n\nTake at most 100 orders in one call, and leave out orders that someone else has locked: they are being paid at this moment.', start: `CREATE FUNCTION release_expired() RETURNS bigint
LANGUAGE sql AS $$
  WITH late AS (

  ), gone AS (

  ), freed AS (

  )
  SELECT COUNT(*) FROM freed;
$$;`, solution: m.release, hint: 'late picks and locks the orders. gone sets their status and returns their ids. freed empties `order_id` of the seats.', done: 'The payment locks the order, and this function leaves locked orders out. So an order is either paid or expired, never both.', checks: [
    check('Late seats become free', 'Order 1 ran out a minute ago. The function should return 2, and no seat should be held.', `${held(2)}; ${late}; SELECT release_expired(); SELECT o.status, (SELECT COUNT(*) FROM seats WHERE order_id IS NOT NULL) AS taken FROM orders o`, swap(m.release, "SET status = 'expired'", "SET status = 'held'")),
    check('It counts the seats', 'Two seats became free, so the answer should be 2.', `${held(2)}; ${late}; SELECT release_expired()`, swap(m.release, 'COUNT(*) FROM freed', 'COUNT(*) FROM gone')),
    check('Holds with time left stay', 'Order 1 has nine minutes left. Its seats must stay.', `${held(2)}; SELECT release_expired(); ${seatsOf}`, swap(m.release, ' AND held_until < now()', '')),
    check('Paid orders stay', 'Order 1 is paid, and its ten minutes are over. The seats still belong to the buyer.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); ${late}; SELECT release_expired(); ${seatsOf}`, swap(m.release, "status = 'held' AND ", '')),
    check('Leaves out what is being paid', 'Alone, it works. But a payment may hold the order at this moment. End the first part with `FOR NO KEY UPDATE SKIP LOCKED` or `FOR UPDATE SKIP LOCKED`.', "SELECT prosrc ~* 'for\\s+(no\\s+key\\s+)?update\\s+skip\\s+locked' FROM pg_proc WHERE proname = 'release_expired'", swap(m.release, '\n    FOR NO KEY UPDATE SKIP LOCKED', '')) ] },
  { t: 'build', q: 'The workers need two functions.\n\n`claim_job()` returns the next job as a row, or no row. It takes the smallest `id` that is not done, was never taken or was taken more than 5 minutes ago, and has fewer than **5** attempts. It sets `taken_at` to now, and adds 1 to `attempts`. Several workers never wait for each other.\n\n`finish_job(p_id)` sets `done_at` to now, if the job is not done yet.', start: `CREATE FUNCTION claim_job() RETURNS SETOF jobs
LANGUAGE sql AS $$

$$;

CREATE FUNCTION finish_job(p_id int) RETURNS void
LANGUAGE sql AS $$

$$;`, solution: m.work, hint: 'You wrote nearly the same function in the lesson about the queue.', done: 'Mails and refunds now survive a crash. If one fails five times, a person has to look at it.', checks: [
    check('Takes the oldest job', 'Two payments made two jobs. The first call should return job 1, with 1 attempt.', `${held(1)}; ${held(1, 1)}; SELECT take_payment('bank-1', 1, 690); SELECT take_payment('bank-2', 2, 690); SELECT id, kind, ref, attempts, taken_at = now() AS now FROM claim_job()`, swap(m.work, 'ORDER BY id', 'ORDER BY id DESC')),
    check('Each job goes to one worker', 'We asked twice, and there is one job. The second call should return nothing.', `${held(1)}; SELECT take_payment('bank-1', 1, 690); SELECT id FROM claim_job(); SELECT id FROM claim_job()`, swap(m.work, "(taken_at IS NULL\n        OR taken_at < now() - interval '5 minutes')", 'true')),
    check('A lost job comes back', 'A job was taken 6 minutes ago, and never finished. It should be handed out again.', `${held(1)}; SELECT take_payment('bank-1', 1, 690); UPDATE jobs SET taken_at = now() - interval '6 minutes', attempts = 1; SELECT id, attempts FROM claim_job()`, swap(m.work, "\n        OR taken_at < now() - interval '5 minutes'", '')),
    check('Five attempts are enough', 'A job has failed five times. It should be left alone.', `${held(1)}; SELECT take_payment('bank-1', 1, 690); UPDATE jobs SET taken_at = now() - interval '6 minutes', attempts = 5; SELECT id FROM claim_job()`, swap(m.work, '\n      AND attempts < 5', '')),
    check('A finished job stays finished', 'We finished job 1. `done_at` should be set, and an hour later nobody should get this job again.', `${held(1)}; SELECT take_payment('bank-1', 1, 690); SELECT finish_job(1); UPDATE jobs SET taken_at = now() - interval '1 hour'; SELECT id FROM claim_job(); SELECT id, done_at = now() AS done, attempts FROM jobs`, swap(m.work, 'done_at IS NULL\n      AND (', '(')),
    check('Safe with many workers', 'Alone, it works. But two workers would wait for each other. End the subquery with `FOR UPDATE SKIP LOCKED`.', "SELECT prosrc ~* 'for\\s+(no\\s+key\\s+)?update\\s+skip\\s+locked' FROM pg_proc WHERE proname = 'claim_job'", swap(m.work, '\n    FOR UPDATE SKIP LOCKED', '')) ] },
  read('A log that never stops the sale', 'Every change of an order gets a line in `sales_log`, split by month. The line is written in the same transaction as the sale. So a missing month would stop the sale.\n\nThat is why this log has a `DEFAULT` part as a net.\n\nYour server at home may live in another time zone. So the function that makes the months has the line `SET timezone = \'UTC\'`. It counts for this function only, and keeps the borders the same.'),
  { t: 'build', given: m.log, q: 'We typed the log and its default part. Write `prepare_months(p_ahead)`. It creates the parts for the current month and for the next `p_ahead` months, with names such as `sales_log_2027_01`. Months that are there already are left alone. It returns the number of new parts.\n\nThen call it for 2 months ahead.', start: `CREATE FUNCTION prepare_months(p_ahead int) RETURNS int
LANGUAGE plpgsql SET timezone = 'UTC' AS $$
DECLARE
  v_from date;
  v_name text;
  v_made int := 0;
BEGIN
  FOR i IN 0..p_ahead LOOP
    v_from := date_trunc('month', now())
      + i * interval '1 month';
    v_name := 'sales_log_' || to_char(v_from, 'YYYY_MM');

  END LOOP;
  RETURN v_made;
END;
$$;

`, solution: m.months, hint: "Inside the loop: IF to_regclass(v_name) IS NULL THEN EXECUTE format('CREATE TABLE %I PARTITION OF sales_log FOR VALUES FROM (%L) TO (%L)', ...).", done: 'Run it every night. It always looks two months ahead, and does nothing on most days.', checks: [
    check('Three months are ready', 'After your code, there should be parts for this month and the next two, and the default part.', "SELECT COUNT(*) FROM pg_inherits WHERE inhparent = 'sales_log'::regclass", swap(m.months, 'SELECT prepare_months(2);', '')),
    check('Lines go into their month', 'We saved a line for now, and one for next month. Each should be in the part of its month.', `${line('now()')}; ${line("date_trunc('month', now()) + interval '1 month'")}; ${partOf}`, swap(m.months, "v_from + interval '1 month'", "v_from + interval '1 hour'")),
    check('A second call makes nothing new', 'We called it again for 2 months, and then for 3. The answers should be 0 and 1.', `${keep('prepare_months(2)')}; CREATE TEMP TABLE later AS SELECT prepare_months(3) AS more; SELECT said, more FROM answer CROSS JOIN later`, swap(m.months, 'RETURN v_made;', 'RETURN p_ahead + 1;')) ] },
  { t: 'build', given: m.oldMonths, q: 'We typed `drop_old_months`, which throws away old parts. Now the log should fill itself.\n\nWrite the trigger function `log_order()`: it adds a line to `sales_log` with the event, the `id`, the `status` and the `total` of the changed order. The status goes into `action`, and the total into `amount`. The time fills itself.\n\nLet a trigger call it after each UPDATE of `status` or `total` in `orders`.', start: `CREATE FUNCTION log_order() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN

  RETURN NEW;
END;
$$;

CREATE TRIGGER log_order
`, solution: m.trigger, hint: 'AFTER UPDATE OF status, total ON orders FOR EACH ROW EXECUTE FUNCTION log_order();', done: 'A new order gets its line when `hold_seats` writes the total. No function has to remember the log.', checks: [
    check('A hold and a payment are logged', 'After a hold and a payment, there should be two lines: `held` and `paid`, both with 1380.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); SELECT event_id, order_id, action, amount FROM sales_log ORDER BY action`, swap(m.trigger, 'NEW.status, NEW.total', "'paid', NEW.total")),
    check('Only when something changes', 'We changed only the name of the buyer. That needs no line in the log. Write `UPDATE OF status, total`.', `${held(1)}; UPDATE orders SET buyer = 'Astrid B.' WHERE id = 1; SELECT COUNT(*) FROM sales_log`, swap(m.trigger, 'UPDATE OF status, total ON', 'UPDATE ON')),
    check('Expired orders too', 'An order ran out, and there should be a line with `expired`.', `${held(1)}; ${late}; SELECT release_expired(); SELECT action FROM sales_log ORDER BY action`, swap(m.trigger, 'RETURN NEW', "DELETE FROM sales_log WHERE action = 'expired';\n  RETURN NEW")) ] },
  { t: 'build', q: 'The office wants to see the income at any time, without disturbing the sale.\n\nWrite `takings(p_from, p_to)`. For lines of the log with the action `paid`, from `p_from` and before `p_to`, it returns the columns `title` of the event, `orders` (how many) and `amount` (the sum), the largest amount first.\n\nBefore that, create an index on `at` of `sales_log`, only for lines with the action `paid`, which also carries `event_id` and `amount`.', start: `CREATE INDEX paid_lines


CREATE FUNCTION takings(
  p_from timestamptz, p_to timestamptz
) RETURNS TABLE (title text, orders bigint, amount bigint)
LANGUAGE sql STABLE AS $$

$$;`, solution: m.report, hint: 'INCLUDE (event_id, amount) comes before the WHERE of the index. In the function, group by the event.', done: 'Only the months in question are read, and the index has all the numbers. The report does not touch `orders` or `seats`, where the rush happens.', checks: [
    check('The sum is right', 'Two orders were paid, 1380 and 690, and one is only held. The report should show 2 orders and 2070.', `${held(2)}; ${held(1, 1)}; ${held(1, 2)}; SELECT take_payment('bank-1', 1, 1380); SELECT take_payment('bank-2', 2, 690); SELECT title, orders, amount FROM takings(now() - interval '1 hour', now() + interval '1 hour')`, swap(m.report, "l.action = 'paid'\n    AND ", '')),
    check('The end does not count', 'We asked for the time up to exactly the moment of the sale. Nothing should come. Use `<` for the end.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); SELECT COUNT(*) FROM takings(now() - interval '1 hour', now())`, swap(m.report, 'l.at < p_to', 'l.at <= p_to')),
    check('The start counts', 'We asked from exactly the moment of the sale. It should be there. Use `>=` for the start.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); SELECT COUNT(*) FROM takings(now(), now() + interval '1 hour')`, swap(m.report, 'l.at >= p_from', 'l.at > p_from')),
    check('The largest first', 'We added a second event with more income. It should come first.', `INSERT INTO events (title, starts_at) VALUES ('Fjell Brass', now()); INSERT INTO sales_log (event_id, order_id, action, amount) VALUES (1, 1, 'paid', 500), (2, 2, 'paid', 900); SELECT title, amount FROM takings(now() - interval '1 hour', now() + interval '1 hour')`, swap(m.report, 'ORDER BY SUM(l.amount) DESC', 'ORDER BY SUM(l.amount)')),
    check('The index has all it needs', 'There is no index on `at` of `sales_log` that includes `event_id` and `amount`, only for the action `paid`.', "SELECT COUNT(*) FROM pg_indexes WHERE tablename = 'sales_log' AND indexdef LIKE '%(at) INCLUDE (event_id, amount) WHERE (action = ''paid''::text)'", swap(m.report, ' INCLUDE (event_id, amount)', '')) ] },
  read('Trust, and look', 'The last piece is the one that professionals never leave out: a view that finds mistakes. It compares things that must fit together, and shows every order where they do not.\n\nIf it is empty after the rush, your promise holds. It is also useful every night on a real server. A mistake that is found on the same day is cheap.'),
  { t: 'build', q: `Create the view \`problems\` with the columns \`problem\` and \`order_id\`, one row for each mistake. Four queries, joined with UNION ALL:

\`wrong tickets\`: the prices of the seats of its tickets do not add up to what the order should have. That is its \`total\` if it is paid, and 0 if not. Count only seats that still belong to this order.

\`wrong money\`: the same comparison with its payments that were \`accepted\`.

\`seats not free\`: it is \`expired\`, and still has seats.

\`forgotten refund\`: it has a payment with the outcome \`refund\`, and no job of the kind \`refund\` for it.

The first one is typed for you.`, start: `CREATE VIEW problems AS
SELECT 'wrong tickets' AS problem, o.id AS order_id
FROM orders o
WHERE CASE WHEN o.status = 'paid' THEN o.total ELSE 0 END
  <> (SELECT COALESCE(SUM(s.price), 0)
      FROM tickets t
      JOIN seats s ON s.event_id = t.event_id
        AND s.label = t.label
        AND s.order_id = t.order_id
      WHERE t.order_id = o.id)
UNION ALL
`, solution: m.audit, hint: 'The second one looks like the first one, with SUM(p.amount) from payments. The others use EXISTS and NOT EXISTS.', done: 'Your ticket sale is complete. Now download it, and send in the crowd.', checks: [
    check('A clean sale has no problems', 'We sold seats, sent a payment twice, refunded a wrong amount, and let a hold run out. All of that is right, so the view should be empty.', `${held(2)}; ${held(1, 1)}; ${held(1, 2)}; SELECT take_payment('bank-1', 1, 1380); SELECT take_payment('bank-1', 1, 1380); SELECT take_payment('bank-2', 2, 5); UPDATE orders SET held_until = now() - interval '1 minute' WHERE id = 3; SELECT release_expired(); SELECT problem, order_id FROM problems`, swap(m.audit, "p.order_id = o.id AND p.outcome = 'accepted'", 'p.order_id = o.id')),
    check('Finds a seat that was given away', 'We took a paid seat, and gave it to someone else. The view should show `wrong tickets` for order 1.', `${held(2)}; ${held(1, 1)}; SELECT take_payment('bank-1', 1, 1380); UPDATE seats SET order_id = 2 WHERE label = 'A01'; SELECT problem, order_id FROM problems`, swap(m.audit, '\n        AND s.order_id = t.order_id', '')),
    check('Finds missing money', 'We deleted the payment of a paid order. The view should show `wrong money` for order 1.', `${held(2)}; SELECT take_payment('bank-1', 1, 1380); DELETE FROM jobs; DELETE FROM payments; SELECT problem, order_id FROM problems`, swap(m.audit, "SELECT 'wrong money'", "SELECT 'money'")),
    check('Finds seats that are stuck', 'We set an order to `expired` by hand, and forgot its seats. The view should show `seats not free`.', `${held(2)}; UPDATE orders SET status = 'expired'; SELECT problem, order_id FROM problems`, swap(m.audit, "WHERE o.status = 'expired'", "WHERE o.status = 'expired' AND o.total = 0")),
    check('Finds a forgotten refund', 'We deleted the job for a refund. The view should show `forgotten refund`.', `${held(2)}; SELECT take_payment('bank-1', 1, 5); DELETE FROM jobs; SELECT problem, order_id FROM problems`, swap(m.audit, "WHERE p.outcome = 'refund'", "WHERE p.outcome = 'refunded'")) ] },
  read('Send in the crowd', 'Download your file. A comment at its end has four steps: load it, save a short script, start `pgbench` with 50 buyers at once, and ask the view `problems`. `pgbench` comes with PostgreSQL.\n\nIn our runs, 10,000 clicks sold the 400 seats, and the view stayed empty.\n\nThen break it on purpose: in a second database, leave out `FOR UPDATE SKIP LOCKED` in `hold_seats`. When we did that, the view filled up.'),
]) }

export const unit7: Unit = { title: 'Your project', lessons: [project, build] }
