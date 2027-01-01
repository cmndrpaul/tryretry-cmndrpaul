import { ask, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { perRow } from './plans.ts'

const db = 'tuned'

export const unit2: Unit = { title: 'Slow queries, written again', lessons: [
  { id: 'postgresql-4-5', title: 'Conditions that cost too much', summary: 'OR across tables, EXISTS and the NOT IN trap', steps: [
    read('OR across two tables', 'The tables have their indexes now. At the desk, people search by ticket number **or** by email. Each search alone is quick.\n\nTogether, they read both tables completely. A ticket can only be left out when **both** conditions are false, and one of them is in the other table. So everything is joined first and compared later.', `EXPLAIN (COSTS OFF)
SELECT t.id, b.name
FROM tickets t
JOIN buyers b ON b.id = t.buyer_id
WHERE t.id = 7777
   OR b.email = 'buyer77@example.com';`, { db }),
    write('Split it into two quick queries, one for each condition, and join their results with `UNION`. Show `id` of the ticket and `name` of the buyer, for the ticket **7777** or the email `buyer77@example.com`.', { db, solution: `SELECT t.id, b.name
FROM tickets t
JOIN buyers b ON b.id = t.buyer_id
WHERE t.id = 7777
UNION
SELECT t.id, b.name
FROM tickets t
JOIN buyers b ON b.id = t.buyer_id
WHERE b.email = 'buyer77@example.com';`, names: true, hint: 'Write the whole query twice, each time with one condition, and UNION in between.', done: 'Each half uses its own index. UNION also removes doubles, in case the ticket belongs to that buyer. With `UNION ALL`, it would be listed twice.', must: [{ has: /union/i, why: 'The rows are right, but this still reads both tables completely. Split the OR into two queries with UNION.' }], mistakes: [
      [/where[^;]* and /i, 'AND asks for a ticket that fits both conditions. Here one of them is enough.', "SELECT t.id, b.name FROM tickets t JOIN buyers b ON b.id = t.buyer_id WHERE t.id = 7777 AND b.email = 'buyer77@example.com';"] ] }),
    ask('What about OR inside **one** table, such as `WHERE event_id = 12 OR buyer_id = 77`? Both columns have an index.', [
      ['That is fine, PostgreSQL combines both indexes', 'Right. The plan shows a `BitmapOr`: it collects the places from both indexes, and then reads the rows once. Look at the plan before you rewrite anything.'],
      ['It is as bad as the OR across tables', 'Here every row can be judged alone, and each half has an index. So both lists of places can be put together.'],
      ['Only the first index can be used', 'PostgreSQL can use several indexes for one table.'] ], { db, code: `EXPLAIN (COSTS OFF)
SELECT id FROM tickets
WHERE event_id = 12 OR buyer_id = 77;` }),
    read('Is there at least one?', 'Which buyers have a ticket for event 12? A join gives a buyer with three tickets three times, and `DISTINCT` has to clean up.\n\n`EXISTS (...)` asks the real question: is there at least one row? Nobody is doubled, and the search may stop at the first hit. What you select inside does not matter, so people write `1`.', `SELECT b.id, b.name
FROM buyers b
WHERE EXISTS (
  SELECT 1 FROM tickets t
  WHERE t.buyer_id = b.id AND t.event_id = 12
)
ORDER BY b.id
LIMIT 5;`, { db }),
    write('Which events have at least one ticket with the status `held`? Show `id` and `title`, each event once. Use EXISTS.', { db, solution: `SELECT e.id, e.title
FROM events e
WHERE EXISTS (
  SELECT 1 FROM tickets t
  WHERE t.event_id = e.id AND t.status = 'held'
);`, names: true, hint: 'The query in brackets must be tied to the event outside: `t.event_id = e.id`.', done: 'The plan calls this a `Semi Join`: half a join, because it only asks whether a partner is there.', must: [{ has: /exists/i, why: 'The right events. Try it with EXISTS, so there is nothing to clean up.' }], mistakes: [
      [/^(?!.*(event_id = e\.id|e\.id = (t\.)?event_id|event_id = events\.id|events\.id = ))/i, 'The inner query does not know which event is meant. It is true for every event, as soon as any ticket is held. Add `t.event_id = e.id`.', "SELECT e.id, e.title FROM events e WHERE EXISTS (SELECT 1 FROM tickets t WHERE t.status = 'held');"] ] }),
    read('NOT IN and the empty value', 'Now the other way round: what is **not** there? `NOT IN` looks natural, but it has a trap.\n\nIf the list holds a single NULL, the answer is never true. "Is 5 different from an unknown value?" Nobody can say, so no row passes. There is no error, only an empty result.', `CREATE TABLE blocked (email text, buyer_id int);
INSERT INTO blocked VALUES
  ('buyer3@example.com', 3), ('stranger@example.com', NULL);

SELECT COUNT(*) FROM buyers
WHERE id NOT IN (SELECT buyer_id FROM blocked);`, { db }),
    says('Two of these four numbers are in the list. How many are counted?', `SELECT COUNT(*)
FROM (VALUES (1), (2), (3), (4)) AS v (n)
WHERE n NOT IN (2, 3, NULL);`, [
      ['0', 'Right. For 1 and 4, the comparison with NULL is unknown. WHERE only keeps what is true.'],
      ['2', 'That would be the answer without the NULL in the list.'],
      ['4', '2 and 3 are in the list, so they are left out in any case.'] ], { db }),
    write('`NOT EXISTS` has no such trap. Count the events that did not sell a single ticket. Call the column `events`.', { db, solution: `SELECT COUNT(*) AS events
FROM events e
WHERE NOT EXISTS (
  SELECT 1 FROM tickets t
  WHERE t.event_id = e.id
);`, names: true, hint: 'The same as EXISTS, with NOT in front.', done: '60 events need help. NOT EXISTS is safe with NULL, and can use the quick `Anti Join`. For `NOT IN`, version 16 for example does not use it.', must: [{ has: /not exists/i, why: 'The number is right. Write it with NOT EXISTS, which stays right when a NULL gets into the column.' }], mistakes: [
      [/where exists/i, 'These are the events that did sell something. Put NOT in front of EXISTS.', 'SELECT COUNT(*) AS events FROM events e WHERE EXISTS (SELECT 1 FROM tickets t WHERE t.event_id = e.id);'] ] }),
    { t: 'match', q: 'A review of old code. What is the cure for each condition?', bank: ['EXISTS', 'NOT EXISTS', 'UNION', 'index on the expression'], done: 'Every cure keeps the answer the same. Only the way to it gets shorter.', rows: [
      { label: "WHERE lower(email) = 'buyer77@example.com'", answer: 'index on the expression', why: 'The index holds the emails as they are. An index on `lower(email)` fits the question.' },
      { label: 'WHERE (SELECT COUNT(*) FROM tickets ...) > 0', answer: 'EXISTS', why: 'It counts all tickets, only to know whether there is one.' },
      { label: 'WHERE id NOT IN (SELECT buyer_id ...)', answer: 'NOT EXISTS', why: 'One NULL in the list, and the result is empty.' },
      { label: 'WHERE t.id = 7777 OR b.email = ...', answer: 'UNION', why: 'The two conditions are in different tables, so no index can answer them together.' } ] } ] },

  { id: 'postgresql-4-6', title: 'Once for every row', summary: 'Work that repeats, and how to do it once', steps: [
    read('A query inside a query', 'This list shows the number of sold tickets for each event of one hall. The query in brackets uses `e.id`, so it is run again for each event.\n\nWithout an index, you saw it read 2.2 million rows. With the index, each turn is quick, but it is still 75 turns.', `${perRow}
ORDER BY sold DESC, e.id
LIMIT 5;`, { db }),
    write('Do it in one go. Join `events` with `tickets`, and group. Show the `title` and the number of tickets as `sold` for every event in the hall `Little Stage`, also for events with 0 tickets. Group by the `id` of the event.', { db, solution: `SELECT e.title, COUNT(t.id) AS sold
FROM events e
LEFT JOIN tickets t ON t.event_id = e.id
WHERE e.hall = 'Little Stage'
GROUP BY e.id;`, names: true, hint: 'Events without tickets must stay, so which join is it? And what does COUNT count for them?', done: 'All tickets are read once, and counted on the way. When you want all events, this wins. For three events, the first form with its index is as good.', must: [{ has: /join/i, why: 'The numbers are right, but the inner query still runs once for each event. Use a join and GROUP BY.' }], mistakes: [
      [/count ?\( ?\* ?\)/i, 'An event without tickets still has one row after the LEFT JOIN, so it shows 1. Count a column of `tickets`: `COUNT(t.id)`.', "SELECT e.title, COUNT(*) AS sold FROM events e LEFT JOIN tickets t ON t.event_id = e.id WHERE e.hall = 'Little Stage' GROUP BY e.id;"],
      [/^(?!.*(left|right) )/i, 'Events without any ticket are missing. Use a LEFT JOIN.', "SELECT e.title, COUNT(t.id) AS sold FROM events e JOIN tickets t ON t.event_id = e.id WHERE e.hall = 'Little Stage' GROUP BY e.id;"],
      [/group by (e\.)?title/i, 'Some titles occur twice, on different days. Then their tickets are added together. Group by `e.id`.', "SELECT e.title, COUNT(t.id) AS sold FROM events e LEFT JOIN tickets t ON t.event_id = e.id WHERE e.hall = 'Little Stage' GROUP BY e.title;"] ] }),
    read('Add up first, join later', 'Here 30,000 tickets get a title and a hall, and only then are they added up into 240 lines. It works, but it carries text around for nothing.\n\nTurn it around: add up the narrow table first, keep the few rows you want, and join the names to those.', `SELECT e.title, s.sold
FROM (
  SELECT event_id, COUNT(*) AS sold
  FROM tickets
  GROUP BY event_id
  ORDER BY sold DESC, event_id
  LIMIT 3
) s
JOIN events e ON e.id = s.event_id
ORDER BY s.sold DESC, e.id;`, { db }),
    write('Which **4** buyers got the most money back? Only tickets with the status `refunded` count. Add up `price` per buyer first, keep four, and then join the `name`.\n\nShow `name` and `refunds`, the largest first. If two have the same sum, the smaller buyer id comes first.', { db, solution: `SELECT b.name, s.refunds
FROM (
  SELECT buyer_id, SUM(price) AS refunds
  FROM tickets
  WHERE status = 'refunded'
  GROUP BY buyer_id
  ORDER BY refunds DESC, buyer_id
  LIMIT 4
) s
JOIN buyers b ON b.id = s.buyer_id
ORDER BY s.refunds DESC, b.id;`, ordered: true, names: true, hint: 'The LIMIT and its ORDER BY stand in the brackets. Outside, sort again, because a join does not keep an order.', done: 'The names of four buyers are looked up, not of 4,000.', must: [{ has: /from ?\(|with /i, why: 'The four buyers are right, but all tickets got a name first. Add up in brackets, then join.' }], mistakes: [
      [/^(?!.*status)/i, 'Paid and held tickets are in the sum as well. Only count the status `refunded`.', 'SELECT b.name, s.refunds FROM (SELECT buyer_id, SUM(price) AS refunds FROM tickets GROUP BY buyer_id ORDER BY refunds DESC, buyer_id LIMIT 4) s JOIN buyers b ON b.id = s.buyer_id ORDER BY s.refunds DESC, b.id;'],
      [/group by (b\.)?name/i, 'Several buyers have the same name, and their money is added together. Group by the id.', "SELECT b.name, SUM(t.price) AS refunds FROM tickets t JOIN buyers b ON b.id = t.buyer_id WHERE t.status = 'refunded' GROUP BY b.name ORDER BY refunds DESC LIMIT 4;"] ] }),
    read('The loop outside the database', 'The same mistake is often made in a program. It reads 50 events, and then asks for the tickets of each one, in 50 more queries. This has a name: the **N+1** problem.\n\nEach question travels over the network. At 1 millisecond each, waiting takes longer than the work.\n\nSend all ids at once, as one list. `= ANY` compares with each element.', `SELECT event_id, COUNT(*) AS sold
FROM tickets
WHERE event_id = ANY ('{3,8,12}')
GROUP BY event_id
ORDER BY event_id;`, { db }),
    ask('In the list of the slowest queries, a query on the primary key takes 0.02 milliseconds. It ran 9 million times yesterday. What is probably going on?', [
      ['A program asks in a loop, one id at a time', 'Right. The query itself cannot get faster. The cure is in the program: one question with a list of ids, or a join.'],
      ['An index is missing', 'With 0.02 milliseconds, it uses the index already.'],
      ['The table needs a partition', 'The size of the table is no problem here. The number of questions is.'] ]),
    read('A few rows for each', '"The two newest tickets of each event" is hard with GROUP BY, which gives one row per group. `CROSS JOIN LATERAL` runs the query in brackets once for each row before it, and may use its columns.\n\nThis is a good loop: few turns, and with an index on `(event_id, sold_at)`, two entries per turn.', `SELECT e.id, n.id AS ticket, n.sold_at
FROM events e
CROSS JOIN LATERAL (
  SELECT t.id, t.sold_at FROM tickets t
  WHERE t.event_id = e.id
  ORDER BY t.sold_at DESC
  LIMIT 2
) n
WHERE e.id IN (3, 8)
ORDER BY e.id, n.sold_at DESC;`, { db }),
    write('For each event in `Little Stage` with an `id` below **30**, show the **3** latest tickets that are `paid`. Show `event_id`, the ticket `id` and `sold_at`.\n\nSort the result by `event_id`, then `sold_at`, the latest first.', { db, solution: `SELECT e.id AS event_id, n.id, n.sold_at
FROM events e
CROSS JOIN LATERAL (
  SELECT t.id, t.sold_at FROM tickets t
  WHERE t.event_id = e.id AND t.status = 'paid'
  ORDER BY t.sold_at DESC
  LIMIT 3
) n
WHERE e.hall = 'Little Stage' AND e.id < 30
ORDER BY e.id, n.sold_at DESC;`, ordered: true, names: true, hint: 'The condition on the event and the LIMIT 3 belong inside the brackets. The hall and the id belong outside.', done: 'Events without tickets are missing here, as in any normal join. `LEFT JOIN LATERAL ... ON true` would keep them.', mistakes: [
      [/^(?!.*lateral)/i, 'A normal LIMIT counts the rows of the whole result. For "3 of each", put the limited query behind `CROSS JOIN LATERAL`.', "SELECT e.id AS event_id, t.id, t.sold_at FROM events e JOIN tickets t ON t.event_id = e.id WHERE e.hall = 'Little Stage' AND e.id < 30 AND t.status = 'paid' ORDER BY e.id, t.sold_at DESC LIMIT 3;"],
      [/^(?!.*'paid')/i, 'Held and refunded tickets are in the list. Add the status inside the brackets.', "SELECT e.id AS event_id, n.id, n.sold_at FROM events e CROSS JOIN LATERAL (SELECT t.id, t.sold_at FROM tickets t WHERE t.event_id = e.id ORDER BY t.sold_at DESC LIMIT 3) n WHERE e.hall = 'Little Stage' AND e.id < 30 ORDER BY e.id, n.sold_at DESC;"] ] }),
    ask('When is "once for every row" the right way?', [
      ['For few rows outside, with an index inside', 'Right. Ten turns with an index are nothing. 100,000 turns, or turns without an index, are the problem. `loops` in the plan tells you which one you have.'],
      ['Never, a join is always better', 'For the first 20 rows of a page, a loop with an index often beats a join that reads everything.'],
      ['Always, it keeps the query readable', 'Readable is good, but the number of turns grows with your data. Look at `loops`.'] ]) ] },

  { id: 'postgresql-4-7', title: 'Which query first?', summary: 'Find the one that costs the most, and prove your repair', steps: [
    read('A list of everything that ran', 'The extension `pg_stat_statements` counts every query on a server: how often it ran, and how long it took. Values are replaced by `$1`, so the same question with other numbers is one line.\n\nIt must be loaded when the server starts, so it is not in this practice engine. The table here is a saved copy of one day at Northlight, with the real column names. Times are in milliseconds.', `SELECT query, calls,
  total_exec_time, mean_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 3;`, { db: 'stats' }),
    write('The slowest single query is rarely the one to begin with. What counts is the time that all calls took **together**.\n\nShow the top **3** by `total_exec_time`: `query`, `calls`, and the total time in seconds as `seconds`, rounded to whole numbers.', { db: 'stats', solution: `SELECT query, calls,
  ROUND(total_exec_time / 1000) AS seconds
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 3;`, ordered: true, names: true, hint: '1,000 milliseconds are one second.', done: 'The first query takes 46 milliseconds, and nobody complained about it. But it runs 212,000 times a day, and keeps the server busy for almost three hours.', mistakes: [
      [/order by (mean_exec_time)/i, 'That is the slowest single run. A query that runs once a night hardly matters. Sort by `total_exec_time`.', 'SELECT query, calls, ROUND(total_exec_time / 1000) AS seconds FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 3;'],
      [/total_exec_time ?\/ ?60/i, 'The time is in milliseconds, so divide by 1,000 to get seconds.', 'SELECT query, calls, ROUND(total_exec_time / 60000) AS seconds FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 3;'] ] }),
    write('A missing index shows itself in another way: a query that touches many pages for a small answer. All pages of all calls are in `shared_blks_hit + shared_blks_read`.\n\nShow the `query` and the pages for **one** call as `pages`, for the one query with the most. Leave out queries that ran fewer than **1000** times, because the nightly report has to read everything.', { db: 'stats', solution: `SELECT query,
  (shared_blks_hit + shared_blks_read) / calls AS pages
FROM pg_stat_statements
WHERE calls >= 1000
ORDER BY pages DESC
LIMIT 1;`, names: true, hint: 'Add the two columns in brackets, and divide by `calls`.', done: '5,120 pages are 40 MB, for the few seats of one order. An index on `order_id` is missing.', mistakes: [
      [/^(?!.*\/ ?calls as pages)/i, 'These are the pages of all calls together. Divide the sum by `calls`, with brackets around the sum.', 'SELECT query, shared_blks_hit + shared_blks_read AS pages FROM pg_stat_statements WHERE calls >= 1000 ORDER BY pages DESC LIMIT 1;'],
      [/^(?!.*where)/i, 'The nightly report reads everything, and that is its job. Keep only queries with at least 1000 calls.', 'SELECT query, (shared_blks_hit + shared_blks_read) / calls AS pages FROM pg_stat_statements ORDER BY pages DESC LIMIT 1;'] ] }),
    ask('The report at night takes 95 seconds, once. The query for free seats takes 46 milliseconds, 212,000 times a day. You have time for one of them today. Which one?', [
      ['The free seats: 9,752 seconds a day against 95', 'Right. Half the time there gives the server back more than an hour each day, and every buyer feels it in the rush.'],
      ['The report, it is the slowest query', 'Nobody waits for it at night, and it costs 95 seconds a day. The other one costs 100 times as much.'],
      ['Neither, 46 milliseconds are fine', 'For one person, yes. But a server has a limited number of processors, and in a rush, everyone stands in line.'] ], { db: 'stats' }),
    read('The same answer?', 'A faster query that gives another answer is a new bug. So prove it. `EXCEPT` keeps the rows of the first query that are missing in the second.\n\nNo rows means: nothing is missing, as in this example. Do it in both directions, because the second query could also have rows too many.', `SELECT DISTINCT event_id FROM tickets
WHERE status = 'held'
EXCEPT
SELECT e.id FROM events e
WHERE EXISTS (
  SELECT 1 FROM tickets t
  WHERE t.event_id = e.id AND t.status = 'held'
);`, { db }),
    write('A colleague made this query quicker:\n\n`SELECT event_id, SUM(price) AS total FROM tickets WHERE sold_at >= \'2026-07-01\' GROUP BY event_id`\n\nThe old one had `WHERE sold_at > \'2026-07-01\'`. Is the answer the same? Show the rows of the **new** query that are **not** in the old one.', { db, solution: `SELECT event_id, SUM(price) AS total
FROM tickets
WHERE sold_at >= '2026-07-01'
GROUP BY event_id
EXCEPT
SELECT event_id, SUM(price) AS total
FROM tickets
WHERE sold_at > '2026-07-01'
GROUP BY event_id;`, hint: 'The new query comes first, then EXCEPT, then the old one.', done: 'One event differs, by one ticket sold at midnight sharp. Such a small difference is hard to see with your eyes. EXCEPT finds it.', mistakes: [
      [/sold_at > .*except.*sold_at >= /i, 'This shows rows of the old query that the new one does not have. Turn the two around.', "SELECT event_id, SUM(price) AS total FROM tickets WHERE sold_at > '2026-07-01' GROUP BY event_id EXCEPT SELECT event_id, SUM(price) AS total FROM tickets WHERE sold_at >= '2026-07-01' GROUP BY event_id;"] ] }),
    ask('EXCEPT shows no rows in both directions. What could still be different?', [
      ['How often the same row comes', 'Right. EXCEPT removes doubles before it compares. So compare the `COUNT(*)` of both queries as well, or use `EXCEPT ALL`.'],
      ['The values in the last column', 'EXCEPT compares complete rows, with every column.'],
      ['Nothing, the two are proven equal', 'Nearly. A row that comes twice in one result and once in the other is not noticed.'] ]),
    { t: 'match', q: 'Which tool answers which question on a real server?', bank: ['pg_stat_statements', 'EXPLAIN ANALYZE', 'log_min_duration_statement', 'auto_explain'], done: 'First find the query, then read its plan, then change one thing, and measure again.', rows: [
      { label: 'Which queries cost the most time in total?', answer: 'pg_stat_statements', why: 'It adds up all calls of the same query.' },
      { label: 'Why is this one query slow?', answer: 'EXPLAIN ANALYZE', why: 'It shows each step with guess and truth.' },
      { label: 'Write every query that took over a second into the log', answer: 'log_min_duration_statement', why: 'This setting logs single slow runs, with their real values.' },
      { label: 'Log the plan of slow queries by itself', answer: 'auto_explain', why: 'It is for slowness that comes only at some moments, when nobody is looking.' } ] } ] },
] }
