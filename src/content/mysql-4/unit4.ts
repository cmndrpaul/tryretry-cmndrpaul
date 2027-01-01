import { ask, fix, order, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { but, scene } from './data.ts'

const pack = "START TRANSACTION;\n\nSELECT id FROM orders\nWHERE status = 'paid' AND id <= 24\nORDER BY id\nFOR UPDATE;\n\nUPDATE orders SET status = 'sent'\nWHERE status = 'paid' AND id <= 24;\n\nCOMMIT;\n\nSELECT id, status FROM orders\nWHERE id IN (23, 24, 25)\nORDER BY id;"
const wishes = 'CREATE TABLE wishes (\n  customer_id INT NOT NULL,\n  product_id INT NOT NULL,\n  PRIMARY KEY (customer_id, product_id));\nINSERT INTO wishes VALUES (1, 5);\n'
const addWish = 'INSERT IGNORE INTO wishes VALUES (1, 5);\nINSERT IGNORE INTO wishes VALUES (2, 5);\n\nSELECT customer_id, product_id\nFROM wishes\nORDER BY customer_id;'
const take3 = "START TRANSACTION;\n\nSELECT id FROM orders\nWHERE status = 'new'\nORDER BY id\nLIMIT 3\nFOR UPDATE SKIP LOCKED;"
const jobs = "CREATE TABLE jobs (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  order_id INT NOT NULL UNIQUE,\n  state ENUM('waiting', 'busy', 'done')\n    NOT NULL DEFAULT 'waiting',\n  claimed_at DATETIME,\n  KEY by_state (state, id));"
const fill = "INSERT INTO jobs (order_id)\nSELECT id FROM orders\nWHERE status = 'new'\nORDER BY id;"
const ready = `${jobs}\n${fill}\n`
const made = `${jobs}\n\n${fill}\n\nSELECT id, order_id, state FROM jobs\nORDER BY id;`
const claim = "DELIMITER //\nCREATE PROCEDURE claim_job(OUT p_job INT)\nBEGIN\n  DECLARE v INT DEFAULT NULL;\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v = NULL;\n  START TRANSACTION;\n  SELECT id INTO v FROM jobs\n  WHERE state = 'waiting'\n  ORDER BY id\n  LIMIT 1\n  FOR UPDATE SKIP LOCKED;\n  UPDATE jobs\n  SET state = 'busy', claimed_at = NOW()\n  WHERE id = v;\n  COMMIT;\n  SET p_job = v;\nEND //\nDELIMITER ;"
const callTwice = 'CALL claim_job(@first);\nCALL claim_job(@second);\nSELECT @first, @second;'
const stuck = "UPDATE jobs\nSET state = 'busy', claimed_at = '2025-10-07 11:30:00'\nWHERE id = 1;\nUPDATE jobs\nSET state = 'busy', claimed_at = '2025-10-07 11:58:00'\nWHERE id = 2;\n"
const requeue = "UPDATE jobs\nSET state = 'waiting', claimed_at = NULL\nWHERE state = 'busy'\n  AND claimed_at < '2025-10-07 12:00:00' - INTERVAL 10 MINUTE;\n\nSELECT id, state FROM jobs\nWHERE id <= 2\nORDER BY id;"
const who: [string, string] = ['Packing', 'The shop']

export const unit4: Unit = { title: 'Many buyers at once', lessons: [
  { id: 'mysql-4-13', title: 'Locks on the gaps', summary: 'Why a new row has to wait', steps: [
    read('More than the rows', 'MySQL locks **index entries**. With its normal setting, REPEATABLE READ, a locking query over a range also locks the **gaps** between them, so no new row can slip in.\n\nA lock on an entry and the gap before it is a **next key lock**. The practice database has one connection, so it cannot show a wait. The scenes are from a real MySQL 8.', "SELECT id, placed_at\nFROM orders\nWHERE placed_at >= '2025-10-05'\n  AND placed_at < '2025-10-07'\nFOR UPDATE;"),
    ask('The index on `placed_at` has orders on 3, 6, 9 and 12 October. Packing locked the range from 5 to 8 October. Why did the insert for **4** October wait?', [
      ['The lock on the entry of 6 October covers the gap before it, which starts at 3 October', 'Right. The locks follow the entries that exist, not the dates that you wrote. The locked space is wider than the WHERE.'],
      ['The whole table is locked', 'No: the insert for 10 October went straight through.'],
      ['Every insert waits while any row is locked', 'Only inserts into a locked gap wait.'] ], scene(who,
      [0, 'START TRANSACTION;'], [0, "SELECT id FROM orders\nWHERE placed_at >= '2025-10-05'\n  AND placed_at < '2025-10-08'\nFOR UPDATE;", 'finds order 3, placed on 6 October'],
      [1, "INSERT ... '2025-10-07 00:00:00' ...;", 'waits', true], [1, "INSERT ... '2025-10-04 00:00:00' ...;", 'waits too', true], [1, "INSERT ... '2025-10-10 00:00:00' ...;", 'done at once'], [0, 'COMMIT;'])),
    ask('The same query was run with `SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED`. What was different on the real server?', [
      ['Only the found row was locked, and the insert for 7 October went through', 'Right. This level locks no gaps for such queries. In return, the same query can find new rows the second time.'],
      ['Nothing at all was locked', 'The found row is still locked, or two packers could take it.'],
      ['More gaps were locked', 'It is the other way round: it locks less.'] ]),
    write('Pack the paid orders up to id 24. In one transaction: lock them with `FOR UPDATE` (show their `id`), set their `status` to `sent`, and commit. Then show `id` and `status` of the orders 23, 24 and 25.', { ordered: true, solution: pack, hint: 'START TRANSACTION, SELECT ... FOR UPDATE, UPDATE, COMMIT.', done: 'Keep such a transaction short: everything it locked waits until COMMIT.', must: [{ has: /start transaction[\s\S]*for update[\s\S]*update[\s\S]*commit/i, why: 'Start a transaction, lock with FOR UPDATE, change, and COMMIT.' }], mistakes: [
      [/set status = 'sent'\s*(where status = 'paid')?\s*;/i, 'This also packs order 25 and later ones. Both statements need `id <= 24`.', but(pack, "SET status = 'sent'\nWHERE status = 'paid' AND id <= 24;", "SET status = 'sent'\nWHERE status = 'paid';")] ] }),
    read('Locking a row that is not there', 'A program asks "is this wish there?" with `FOR UPDATE`, finds nothing, and inserts it.\n\nTwo programs can both lock the **same gap**, because gap locks do not block each other. Then each insert waits for the other gap lock: a **deadlock**.', "SELECT 'check, then insert' AS a_risky_pattern;"),
    ask('How did this end on the real server?', [
      ['MySQL found the deadlock and rolled back one of the two with error 1213', 'Right. A unique key and one statement avoid the problem, as the next exercise shows.'],
      ['Both rows were stored', 'One transaction was rolled back, so its row is not there.'],
      ['The second SELECT waited for the first', 'Both SELECTs returned at once, each with its own lock on the gap.'] ], scene(['Phone', 'Laptop'],
      [0, 'START TRANSACTION;'], [1, 'START TRANSACTION;'], [0, 'SELECT * FROM wishes\nWHERE customer_id = 5\n  AND product_id = 1 FOR UPDATE;', 'no row'], [1, 'SELECT * FROM wishes\nWHERE customer_id = 6\n  AND product_id = 1 FOR UPDATE;', 'no row'],
      [0, 'INSERT INTO wishes VALUES (5, 1);', 'waits'], [1, 'INSERT INTO wishes VALUES (6, 1);', 'error 1213', true])),
    write('The table `wishes` has its primary key on both columns, and holds the wish (1, 5). Add the wishes (1, 5) and (2, 5) **without** checking first, so that a wish that is there already does no harm. Then show both columns, by customer.', { ordered: true, start: wishes, solution: `${wishes}\n${addWish}`, hint: 'INSERT IGNORE, or ON DUPLICATE KEY UPDATE.', done: 'One statement, no check before it, and no gap to fight over.', must: [{ has: /ignore|on duplicate key/i, why: 'Use `INSERT IGNORE` or `ON DUPLICATE KEY UPDATE`, so the database itself handles the double.' }] }),
    ask('Which advice makes lock waits **shorter** for everyone?', [
      ['Give locking queries an index that fits, so they touch few entries, and commit soon', 'Right. Without a fitting index, MySQL locks every entry that it reads, not only the rows that match.'],
      ['Use one large transaction for the whole day', 'Then locks are held for the whole day.'],
      ['Set a longer lock timeout', 'Waits get longer, not shorter.'] ]) ] },
  { id: 'mysql-4-14', title: 'Do not wait', summary: 'NOWAIT and SKIP LOCKED', steps: [
    read('Three ways to meet a lock', 'A locking query normally **waits**, up to `innodb_lock_wait_timeout` seconds, normally 50.\n\n`FOR UPDATE NOWAIT` gives an error at once. `FOR UPDATE SKIP LOCKED` leaves out the locked rows and takes others.', 'SELECT id, stock\nFROM products\nWHERE id = 5\nFOR UPDATE NOWAIT;'),
    ask('Packing holds order 3. The shop page asks for order 3 with `NOWAIT`. What did the real server answer?', [
      ['Error 3572: lock could not be acquired, and NOWAIT is set', 'Right. The program can tell the user at once that someone else is working on it.'],
      ['The row, as it was before the lock', 'A plain SELECT reads an older version. A locking read does not.'],
      ['Nothing, with no error', 'That is what SKIP LOCKED does.'] ], scene(who,
      [0, 'START TRANSACTION;'], [0, 'SELECT id FROM orders\nWHERE id = 3 FOR UPDATE;'], [1, 'SELECT id FROM orders\nWHERE id = 3\nFOR UPDATE NOWAIT;', 'what comes back?'])),
    ask('Two packers each run: the first new order, `FOR UPDATE SKIP LOCKED`, `LIMIT 1`. The first holds order 3. What does the second get?', [
      ['Order 4, at once', 'Right. Each packer gets a different order, and nobody waits.'],
      ['Order 3, after waiting', 'SKIP LOCKED never waits for a row lock.'],
      ['No rows', 'Only the locked rows are left out. Order 4 is free.'] ], scene(['Packer 1', 'Packer 2'],
      [0, 'START TRANSACTION;'], [0, "SELECT id FROM orders\nWHERE status = 'new'\nORDER BY id LIMIT 1\nFOR UPDATE SKIP LOCKED;", 'order 3'], [1, "SELECT id FROM orders\nWHERE status = 'new'\nORDER BY id LIMIT 1\nFOR UPDATE SKIP LOCKED;", 'what comes back?'])),
    write('Start a transaction and take the ids of the first 3 new orders by `id`, skipping any that another packer holds.', { ordered: true, solution: take3, hint: 'LIMIT comes before FOR UPDATE.', done: 'With one connection nothing is locked by others, so you get the first three.', must: [{ has: /skip\s+locked/i, why: 'Add `FOR UPDATE SKIP LOCKED`, so packers do not wait for each other.' }, { has: /start transaction|begin/i, why: 'Start a transaction. Without one, the lock ends with the statement.' }] }),
    read('Lock only what you need', 'Without a fitting index, MySQL reads and locks rows that do not even match.\n\nOn the real server, the search for the first new order locked orders 1, 2 and 3 until there was an index on `(status, id)`. With the index, only order 3 was locked.'),
    ask('Where is SKIP LOCKED the **wrong** choice?', [
      ['A report that adds up the money of all orders', 'Right. It would leave out locked orders without a word, and the sum would be too small.'],
      ['A queue where any free job will do', 'That is exactly what it is for.'],
      ['Packers who each take the next free order', 'Here it keeps them out of each other\'s way.'] ]),
    fix("A customer buys the last shawl kit (product 11). This code waits up to 50 seconds when someone else holds the row. Make it fail at once instead.", { ordered: true, start: 'START TRANSACTION;\n\nSELECT stock FROM products\nWHERE id = 11\nFOR UPDATE;', solution: 'START TRANSACTION;\n\nSELECT stock FROM products\nWHERE id = 11\nFOR UPDATE NOWAIT;', hint: 'One word after FOR UPDATE.', done: 'The page can now say "someone is buying this one, try again".', must: [{ has: /^(?![\s\S]*skip\s+locked)/i, why: 'SKIP LOCKED would give no row, and the program might say that the kit does not exist. Use NOWAIT.' }, { has: /nowait/i, why: 'Add NOWAIT, so the statement gives an error at once.' }] }) ] },
  { id: 'mysql-4-15', title: 'A queue of jobs', summary: 'Work that happens later', steps: [
    read('Do it after the click', 'Sending a receipt takes seconds. The customer should not wait for it.\n\nThe shop writes a **job** into a table, and a **worker** program picks it up later. A table makes a good queue for a small shop, because the order and its job can be saved in one transaction.', ready + 'SELECT id, order_id, state FROM jobs;'),
    write("Create `jobs`: `id` (counts by itself), `order_id` (not empty, unique), `state` (`waiting`, `busy` or `done`, normally `waiting`), `claimed_at` (DATETIME) and the index `by_state` on `(state, id)`. Add a job for every new order, by id. Then show `id`, `order_id`, `state`.", { ordered: true, solution: made, hint: 'INSERT INTO jobs (order_id) SELECT ... lets the other columns take their defaults.', done: 'The unique key makes sure that an order never gets two receipts.', mistakes: [
      [/^(?![\s\S]*where status)/i, 'This adds a job for every order. Only the new ones need one.', but(made, "WHERE status = 'new'\n", '')] ] }),
    read('Claim, then work', 'A worker takes a job in a **short** transaction: lock one waiting job with SKIP LOCKED, mark it `busy`, and commit.\n\nThen it does the slow work with no lock held, and marks the job `done`.'),
    order('Put the life of one job in order.', 'Short transactions at both ends, and the slow part in between.', [
      ["SELECT 'lock one waiting job, skipping locked ones' AS step1;", 'Nobody else gets the same job.'], ["SELECT 'mark it busy and commit' AS step2;", 'The lock is gone, and others see it is taken.'], ["SELECT 'send the email' AS step3;", 'The slow part holds no lock.'], ["SELECT 'mark it done' AS step4;", 'A second short change.'] ]),
    write('Write the procedure `claim_job(OUT p_job INT)`. In a transaction, select the id of the first waiting job into a variable with `FOR UPDATE SKIP LOCKED`, set it `busy` with `claimed_at = NOW()`, commit, and give the id back. No job gives NULL. Then call it twice and show both numbers.', { ordered: true, start: `${ready}\n-- your procedure here\n\n${callTwice}`, solution: `${ready}\n${claim}\n\n${callTwice}`, hint: 'DECLARE v INT DEFAULT NULL, and a CONTINUE HANDLER FOR NOT FOUND.', done: 'Two calls, two different jobs. Ten workers can run this at the same time.', must: [{ has: /skip\s+locked/i, why: 'Use `FOR UPDATE SKIP LOCKED`, or all workers wait for the same job.' }, { has: /create procedure[\s\S]*commit/i, why: 'The procedure has to COMMIT, so that the job stays claimed.' }], mistakes: [
      [/^(?![\s\S]*set\s+state\s*=\s*'busy')/i, 'The job is never marked, so both calls get the same one. Set it to busy before COMMIT.', `${ready}\n${but(claim, "SET state = 'busy', claimed_at = NOW()", 'SET claimed_at = NOW()')}\n${callTwice}`] ] }),
    ask('A worker claims a job and then crashes. What happens to the job?', [
      ['It stays busy for ever, unless something puts it back', 'Right. The claim was committed. That is why `claimed_at` is there.'],
      ['The database unlocks it and it is waiting again', 'There is no lock any more. `busy` is ordinary data.'],
      ['It is deleted', 'Nothing deletes a row by itself.'] ]),
    write("It is `2025-10-07 12:00:00`. Put every busy job that was claimed more than 10 minutes before that back to `waiting`, with `claimed_at` NULL. Then show `id` and `state` of the jobs 1 and 2.", { ordered: true, start: `${ready}${stuck}\n`, solution: `${ready}${stuck}\n${requeue}`, hint: "claimed_at < '2025-10-07 12:00:00' - INTERVAL 10 MINUTE", done: 'Job 1 is free again. Since a job can now run twice, sending it must be safe to repeat.', mistakes: [
      [/^(?![\s\S]*interval|[\s\S]*11:50)/i, 'This frees every busy job, also the one that started 2 minutes ago. Compare with the time 10 minutes back.', `${ready}${stuck}\n${but(requeue, "\n  AND claimed_at < '2025-10-07 12:00:00' - INTERVAL 10 MINUTE", '')}`] ] }) ] } ] }
