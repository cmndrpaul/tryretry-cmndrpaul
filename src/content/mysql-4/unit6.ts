import { chain } from '../chain.ts'
import { ask, check, order, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { but, scene } from './data.ts'

const healthy = "SELECT name\nFROM replicas\nWHERE io_running = 'Yes'\n  AND sql_running = 'Yes'\n  AND seconds_behind <= 5\nORDER BY name;"
const broken = "SELECT name, io_running, sql_running\nFROM replicas\nWHERE io_running = 'No' OR sql_running = 'No';"
const stop = "SELECT MAX(end_pos) AS stop_position\nFROM binlog_events\nWHERE end_pos < (SELECT MIN(end_pos)\n  FROM binlog_events\n  WHERE event = 'Delete_rows');"
const compare = "SELECT COUNT(*) AS orders_made,\n  SUM(total) AS sales, MAX(id) AS last_id\nFROM orders;"

/* ------------------------------------------------------------ the build */

const data = `CREATE TABLE customers (
  id INT PRIMARY KEY,
  name VARCHAR(60) NOT NULL);
CREATE TABLE products (
  id INT PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  price DECIMAL(6,2) NOT NULL,
  details JSON NOT NULL);
CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  placed_at DATETIME NOT NULL,
  status ENUM('new', 'paid', 'sent', 'cancelled') NOT NULL,
  total DECIMAL(8,2) NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers (id));
CREATE TABLE order_lines (
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  qty INT NOT NULL,
  price DECIMAL(6,2) NOT NULL,
  PRIMARY KEY (order_id, product_id),
  FOREIGN KEY (order_id) REFERENCES orders (id),
  FOREIGN KEY (product_id) REFERENCES products (id));

-- Numbers 0 to 9, to make many rows from few lines.
CREATE TABLE digits (d INT PRIMARY KEY);
INSERT INTO digits VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9);

INSERT INTO customers
SELECT 1 + a.d + 10 * b.d, CONCAT('Customer ', 1 + a.d + 10 * b.d)
FROM digits a CROSS JOIN digits b;

INSERT INTO products
SELECT 1 + a.d + 10 * b.d, CONCAT('Yarn ', 1 + a.d + 10 * b.d),
  5 + a.d,
  CONCAT('{"fiber":"', CASE (a.d + b.d) % 4 WHEN 0 THEN 'merino'
    WHEN 1 THEN 'cotton' WHEN 2 THEN 'alpaca' ELSE 'linen' END, '"}')
FROM digits a CROSS JOIN digits b
WHERE b.d < 2;

INSERT INTO orders
SELECT n, 1 + (n * 7) % 99,
  CAST('2025-09-01 00:00:00' AS DATETIME) + INTERVAL n * 51 MINUTE,
  CASE WHEN n % 50 = 0 THEN 'new' WHEN n % 50 = 1 THEN 'paid'
    WHEN n % 31 = 0 THEN 'cancelled' ELSE 'sent' END, 0
FROM (SELECT 1 + a.d + 10 * b.d + 100 * c.d AS n
  FROM digits a CROSS JOIN digits b CROSS JOIN digits c) x;

INSERT INTO order_lines
SELECT o.id, p.id, 1 + o.id % 3, p.price
FROM orders o JOIN products p ON p.id = 1 + (o.id * 3) % 20;

UPDATE orders o
JOIN (SELECT order_id, SUM(qty * price) AS s
  FROM order_lines GROUP BY order_id) l ON l.order_id = o.id
SET o.total = l.s;`

const before = `CREATE TABLE before_customers AS
SELECT c.id AS customer_id,
  (SELECT COUNT(*) FROM orders o
    WHERE o.customer_id = c.id AND o.status <> 'cancelled')
    AS orders_made,
  (SELECT COALESCE(SUM(o.total), 0) FROM orders o
    WHERE o.customer_id = c.id AND o.status <> 'cancelled')
    AS spent
FROM customers c;

CREATE TABLE before_days AS
SELECT DATE(placed_at) AS day, COUNT(*) AS orders_made,
  SUM(total) AS sales
FROM orders
WHERE status <> 'cancelled'
GROUP BY DATE(placed_at);`

const indexes = `ALTER TABLE orders
  ADD INDEX by_status_placed (status, placed_at),
  ADD INDEX by_customer_placed (customer_id, placed_at),
  ADD INDEX by_placed (placed_at),
  ALGORITHM=INPLACE, LOCK=NONE;`

const page = `DELIMITER //
CREATE PROCEDURE packing_page(IN p_after DATETIME, IN p_id INT)
BEGIN
  SELECT id, customer_id, placed_at
  FROM orders
  WHERE status = 'new'
    AND (placed_at > p_after
      OR (placed_at = p_after AND id > p_id))
  ORDER BY placed_at, id
  LIMIT 5;
END //
DELIMITER ;`

const totals = `CREATE VIEW customer_totals AS
SELECT c.id AS customer_id, COUNT(o.id) AS orders_made,
  COALESCE(SUM(o.total), 0) AS spent
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.id AND o.status <> 'cancelled'
GROUP BY c.id;`

const daily = `CREATE TABLE daily_sales (
  day DATE PRIMARY KEY,
  orders_made INT NOT NULL,
  sales DECIMAL(10,2) NOT NULL);

INSERT INTO daily_sales
SELECT DATE(placed_at), COUNT(*), SUM(total)
FROM orders
WHERE status <> 'cancelled'
GROUP BY DATE(placed_at);`

const triggers = `DELIMITER //
CREATE TRIGGER count_new AFTER INSERT ON orders
FOR EACH ROW
BEGIN
  IF NEW.status <> 'cancelled' THEN
    INSERT INTO daily_sales
    VALUES (DATE(NEW.placed_at), 1, NEW.total)
    ON DUPLICATE KEY UPDATE
      orders_made = orders_made + 1,
      sales = sales + NEW.total;
  END IF;
END //

CREATE TRIGGER count_cancelled AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
  IF OLD.status <> 'cancelled' AND NEW.status = 'cancelled' THEN
    UPDATE daily_sales
    SET orders_made = orders_made - 1, sales = sales - OLD.total
    WHERE day = DATE(OLD.placed_at);
  END IF;
END //
DELIMITER ;`

const fiber = `ALTER TABLE products
  ADD COLUMN fiber VARCHAR(20)
    AS (details->>'$.fiber') STORED,
  ADD INDEX by_fiber (fiber);`

const sellers = `CREATE VIEW best_sellers AS
SELECT p.id AS product_id, p.name, t.sold
FROM (SELECT l.product_id, SUM(l.qty) AS sold
  FROM orders o
  JOIN order_lines l ON l.order_id = o.id
  WHERE o.placed_at >= '2025-10-01' AND o.status <> 'cancelled'
  GROUP BY l.product_id) t
JOIN products p ON p.id = t.product_id;`

const queue = `CREATE TABLE jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL UNIQUE,
  state ENUM('waiting', 'busy', 'done') NOT NULL DEFAULT 'waiting',
  claimed_at DATETIME,
  KEY by_state (state, id));

INSERT INTO jobs (order_id)
SELECT id FROM orders WHERE status = 'new' ORDER BY placed_at, id;

DELIMITER //
CREATE PROCEDURE claim_job(OUT p_job INT)
BEGIN
  DECLARE v INT DEFAULT NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v = NULL;
  START TRANSACTION;
  SELECT id INTO v FROM jobs
  WHERE state = 'waiting'
  ORDER BY id
  LIMIT 1
  FOR UPDATE SKIP LOCKED;
  UPDATE jobs SET state = 'busy', claimed_at = NOW() WHERE id = v;
  COMMIT;
  SET p_job = v;
END //
DELIMITER ;`

const same = (label: string, a: string, b: string) => `SELECT '${label}' AS rule_checked,
  (SELECT COUNT(*) FROM ${a}) = (SELECT COUNT(*) FROM ${b})
  AND (SELECT COUNT(*) FROM ${b}) = (SELECT COUNT(*) FROM (
    SELECT * FROM ${a} UNION SELECT * FROM ${b}) u) AS same_result`
const proof = `CREATE VIEW proof AS
${same('Customer report', 'before_customers', 'customer_totals')}
UNION ALL
${same('Daily sales', 'before_days', 'daily_sales')};`

const ending = `SELECT rule_checked, same_result FROM proof;
CALL packing_page('2025-09-01 00:00:00', 0);`

const newOrder = "INSERT INTO orders (customer_id, placed_at, status, total)\nVALUES (3, '2025-10-20 12:00:00', 'new', 30.00)"

export const unit6: Unit = { title: 'More than one server', lessons: [
  { id: 'mysql-4-20', title: 'The log and the replica', summary: 'A second copy that follows', steps: [
    read('The binary log', 'MySQL writes every change to the **binary log**, in the order of the commits. It is on by default in MySQL 8, and normally records the changed **rows**.\n\nA **replica** is a second server that reads this log and does the same changes. It can answer reads, and stand in when the first one, the **source**, is gone.', "SELECT end_pos, gtid_no, event, table_name\nFROM binlog_events\nORDER BY end_pos;", { db: 'ops' }),
    order('Put the setup of a new replica in order.', 'These are the MySQL 8 words: CHANGE REPLICATION SOURCE TO, START REPLICA and SHOW REPLICA STATUS.', [
      ["SELECT 'load a backup of the source into the new server' AS step1;", 'The log alone does not hold the old data for ever.'], ["SELECT 'CHANGE REPLICATION SOURCE TO SOURCE_HOST = ...' AS step2;", 'Tell it whom to follow.'], ["SELECT 'START REPLICA' AS step3;", 'It begins to fetch and apply changes.'], ["SELECT 'SHOW REPLICA STATUS' AS step4;", 'Check that both threads run.'] ]),
    read('Two threads to watch', 'One thread of the replica **fetches** the log, and another **applies** it. `SHOW REPLICA STATUS` shows `Replica_IO_Running` and `Replica_SQL_Running`.\n\nIf the apply thread stops on an error, the replica stays behind until a person acts. The table `replicas` is a made up summary of three of them.', 'SELECT * FROM replicas;', { db: 'ops' }),
    write('Show `name`, `io_running` and `sql_running` of every replica where one of the two threads is not running.', { db: 'ops', solution: broken, hint: 'Two conditions with OR.', done: 'A monitor should wake somebody when this query returns a row.', mistakes: [
      [/\band\b/i, 'AND asks for both threads to be down. One stopped thread is already a problem.', "SELECT name, io_running, sql_running FROM replicas WHERE io_running = 'No' AND sql_running = 'No';"] ] }),
    write('`binlog_events` lists changes by their GTID number. Count them for each kind of event: `event` and `times`, sorted by `event`.', { db: 'ops', names: true, ordered: true, solution: 'SELECT event, COUNT(*) AS times\nFROM binlog_events\nGROUP BY event\nORDER BY event;', hint: 'GROUP BY event.', done: 'Rows are what the log records: written, changed and deleted ones.' }),
    ask('On a test replica with `read_only=ON`, the administrator ran an INSERT by mistake. What happened on the real server?', [
      ['It went through, and later the replica stopped with a duplicate key error', 'Right. `read_only` does not stop an administrator. `super_read_only=ON` refused the same INSERT with error 1290.'],
      ['It was refused', 'An account with administrator rights may write in spite of `read_only`.'],
      ['The source got the row too', 'Changes travel from the source to the replica, never the other way.'] ], scene(['Admin', 'Replication'],
      [0, 'INSERT INTO shop.orders ...;', 'on the replica: done'], [1, 'apply the same id from the source', 'error 1062, thread stops', true])),
    ask('Is a replica a **backup**?', [
      ['No. A wrong DELETE on the source is copied to it within moments', 'Right. A replica protects against a dead machine, not against a wrong statement.'],
      ['Yes, it holds all the data', 'It holds the data as it is now, mistakes included.'],
      ['Yes, if it is in another building', 'Distance helps against fire, and does nothing against a DELETE.'] ]) ] },
  { id: 'mysql-4-21', title: 'Lag and failover', summary: 'Behind, and taking over', steps: [
    read('A replica is a bit behind', 'Replication is normally **asynchronous**: the source does not wait. So a replica can be behind, and `Seconds_Behind_Source` says roughly how far.\n\nNULL means that it does not know, for example because the apply thread has stopped. That is **worse** than a large number.', 'SELECT name, seconds_behind FROM replicas;', { db: 'ops' }),
    write('Which replicas may answer shop pages now? Show `name` where both threads run and the replica is at most 5 seconds behind.', { db: 'ops', ordered: true, solution: healthy, hint: 'Three conditions with AND.', done: 'A NULL lag never passes `<= 5`, so a stopped replica is left out.', mistakes: [
      [/coalesce|ifnull/i, 'Turning NULL into 0 makes a stopped replica look perfect. Let NULL fail the test.', "SELECT name FROM replicas WHERE io_running = 'Yes' AND COALESCE(seconds_behind, 0) <= 5 ORDER BY name;"] ] }),
    ask('A customer saves a new address, and the next page, read from a replica, shows the old one. What is a good fix?', [
      ['Read what this customer just changed from the source', 'Right. This is called reading your own writes. Other pages can still use the replica.'],
      ['Reload the page until it is right', 'The customer sees the old address and may type it again.'],
      ['Turn the replica off', 'Then you lose its help for every other page.'] ]),
    write('Monitoring wants one line for each replica: `name` and `health`, which is `stopped` when a thread is not running, `behind` when the lag is over 5 seconds, and else `ok`. Sort by name.', { db: 'ops', names: true, ordered: true, solution: "SELECT name,\n  CASE\n    WHEN io_running = 'No' OR sql_running = 'No' THEN 'stopped'\n    WHEN seconds_behind > 5 THEN 'behind'\n    ELSE 'ok'\n  END AS health\nFROM replicas\nORDER BY name;", hint: 'A CASE with two WHEN lines. Test the threads first.', done: 'The order of the WHEN lines matters: the worst state is tested first.', mistakes: [
      [/seconds_behind > 5[\s\S]*'No'/i, 'A stopped replica can have any lag, or none. Test the threads first.', "SELECT name, CASE WHEN seconds_behind > 5 THEN 'behind' WHEN seconds_behind IS NULL THEN 'ok' WHEN io_running = 'No' OR sql_running = 'No' THEN 'stopped' ELSE 'ok' END AS health FROM replicas ORDER BY name;"] ] }),
    read('GTID', 'With **GTIDs**, every committed transaction has a name made of the server\'s id and a number. A replica knows which ones it has.\n\n`WAIT_FOR_EXECUTED_GTID_SET(set, seconds)` gives 0 when the replica has them, and 1 when the time runs out.', "SELECT 'source-uuid:1-7' AS a_gtid_set;"),
    ask('On the real replica, the apply thread was stopped, and the source added a row. What did the wait for that GTID with 2 seconds give?', [
      ['1, and 0 after the thread was started again', 'Right. So the program can wait a moment, and read from the source when the replica is not there yet.'],
      ['0 at once', '0 means the transaction has arrived, and it could not be applied with the thread stopped.'],
      ['An error', 'Running out of time is a normal answer here.'] ], scene(['Program', 'Replica'],
      [1, 'STOP REPLICA SQL_THREAD;'], [0, 'INSERT ... on the source;'], [1, "SELECT WAIT_FOR_EXECUTED_GTID_SET(\n  'uuid:1-9', 2);", 'what comes back?'])),
    order('The source is dead. Put a careful **failover** in order.', 'Tools such as InnoDB Cluster do these steps by themselves.', [
      ["SELECT 'make sure the old source cannot come back and take writes' AS step1;", 'Two sources that both take writes split the data.'], ["SELECT 'pick the replica with the most transactions' AS step2;", 'It loses the least.'], ["SELECT 'turn off super_read_only and read_only on it' AS step3;", 'It becomes the source.'], ["SELECT 'point the other replicas and the programs to it' AS step4;", 'With GTIDs, each replica finds its place by itself.'] ]),
    ask('With asynchronous replication, what can be lost in a failover?', [
      ['The last transactions that no replica had received yet', 'Right. Semisynchronous replication makes the source wait until a replica has the change, at the price of slower commits.'],
      ['Nothing, MySQL always waits for a replica', 'By default it does not wait.'],
      ['All data since the last backup', 'The replica holds everything that reached it.'] ]) ] },
  { id: 'mysql-4-22', title: 'Back to any moment', summary: 'Backups and recovery', steps: [
    read('A backup and the log', '`mysqldump --single-transaction --source-data=2` writes a consistent copy while an InnoDB shop keeps working, and notes the position in the binary log.\n\n**Point in time recovery** loads that copy, and then replays the log from there with `mysqlbinlog`, up to just **before** the mistake.', "SELECT 'backup + binary log = any moment in between' AS idea;"),
    write('At night someone ran a wrong DELETE. `binlog_events` lists the changes after the backup. Which position should the replay stop at? Show the largest `end_pos` before the first `Delete_rows`, as `stop_position`.', { db: 'ops', names: true, solution: stop, hint: 'A subquery finds where the first Delete_rows ends. You want the largest end_pos below it.', done: 'On the real server, `--stop-position=3252` brought back every row, without the DELETE.', mistakes: [
      [/where event\s*=\s*'Delete_rows';?\s*$/i, 'That is the position of the DELETE itself. Replaying up to it would delete the rows again.', "SELECT end_pos AS stop_position FROM binlog_events WHERE event = 'Delete_rows';"] ] }),
    ask('On the real server, the replay into a copy on the **same** server changed nothing, and showed no error. Why?', [
      ['The server had these GTIDs already, so it skipped the transactions', 'Right. `mysqlbinlog --skip-gtids` removes the names, and then the changes are applied. Always count the rows after a restore.'],
      ['The log was empty', 'The same log file worked with one more option.'],
      ['A dump cannot be loaded twice', 'The dump loaded fine. The replay of the log did nothing.'] ], { code: 'mysqlbinlog --start-position=2967 \\\n  --stop-position=3252 binlog.000001 | mysql\n\n-- 3 orders before, 3 orders after\n\nmysqlbinlog --skip-gtids ... | mysql\n\n-- 4 orders' }),
    write('Before you switch the shop to a restored copy, compare it with what you know. Show the number of orders as `orders_made`, the sum of `total` as `sales` and the highest id as `last_id`.', { names: true, solution: compare, hint: 'Three totals over orders.', done: 'Run the same query on both sides. Different numbers mean that something is missing.' }),
    write('Which orders were placed after the backup was made, at `2025-10-06 00:00:00`? These are the ones you would lose with the backup alone. Show `id` and `placed_at`, by id.', { ordered: true, solution: "SELECT id, placed_at\nFROM orders\nWHERE placed_at >= '2025-10-06 00:00:00'\nORDER BY id;", hint: 'A condition on placed_at.', done: 'The binary log is what brings these back.' }),
    ask('The binary log is kept for 30 days by default. Your oldest backup that works is 45 days old. What can you restore?', [
      ['Only the state of that old backup, with no replay', 'Right. The log between the backup and 30 days ago is gone. Backups must be more frequent than the log expires.'],
      ['Any moment of the 45 days', 'The first 15 days of log are deleted.'],
      ['Nothing at all', 'The old backup itself still loads.'] ]),
    ask('When do you know that your backups work?', [
      ['When you have restored one and checked it, regularly', 'Right. A backup that was never restored is a hope.'],
      ['When the job reports no error', 'A job can succeed and write an empty or broken file.'],
      ['When the file is large', 'Size says little about what is inside.'] ]) ] },
  { id: 'mysql-4-build', title: 'A slow shop made fast', summary: 'Indexes, ready answers, proof', project: true, built: 'fast yarn shop database', file: 'my-fast-shop.sql', ending, steps: chain('', [
    read('A slow shop', 'Here is a shop with 100 customers and 1,000 orders, and no help for any query. The same work pays off far more with millions of rows.\n\nFirst you **write down the results**, then make things fast, and last prove that nothing changed. The file you get runs on a real MySQL 8.', "SELECT 'measure, change, compare' AS plan;"),
    { t: 'build', q: 'Step 1 keeps the old results. We typed the tables and the data. Create `before_customers` from the slow report (`customer_id`, `orders_made`, `spent` with 0 for nothing, cancelled orders left out, one row for **every** customer), and `before_days` (`day`, `orders_made`, `sales` of orders not cancelled).', given: data, start: '', solution: before, hint: 'CREATE TABLE name AS SELECT ... For the customers, two subqueries in SELECT are fine here: this is the old, slow way.', done: 'Now every later change has something to be compared with.', checks: [
      check('The customer report is kept', 'One row for every customer, with `customer_id`, `orders_made` and `spent`, and cancelled orders left out.', 'SELECT * FROM before_customers ORDER BY customer_id', but(before, "AS customer_id,\n  (SELECT COUNT(*) FROM orders o\n    WHERE o.customer_id = c.id AND o.status <> 'cancelled')", "AS customer_id,\n  (SELECT COUNT(*) FROM orders o\n    WHERE o.customer_id = c.id)")),
      check('The daily report is kept', 'One row for every day, with `day`, `orders_made` and `sales`, without cancelled orders.', 'SELECT * FROM before_days ORDER BY day', but(before, "FROM orders\nWHERE status <> 'cancelled'\nGROUP BY", 'FROM orders\nGROUP BY')) ] },
    { t: 'build', q: 'Step 2: indexes, while the shop keeps writing. In one ALTER on `orders`: `by_status_placed` (status, placed_at), `by_customer_placed` (customer_id, placed_at) and `by_placed` (placed_at), with `ALGORITHM=INPLACE, LOCK=NONE`.', start: '', solution: indexes, hint: 'Three ADD INDEX parts, then the two words, all separated by commas.', done: 'Pages for packing, for a customer and for a day can now jump to their rows.', checks: [
      check('The three indexes are there', '`SHOW INDEX FROM orders` should list all three, with the columns in the order of the task.', 'SHOW INDEX FROM orders', but(indexes, '(status, placed_at)', '(placed_at, status)')) ] },
    { t: 'build', q: 'Step 3: the packing page by key. Create the procedure `packing_page(p_after DATETIME, p_id INT)`. It shows `id`, `customer_id`, `placed_at` of the next 5 **new** orders after that point, by `placed_at, id`.', start: '', solution: page, hint: 'No OFFSET. Keep brackets round the OR.', done: 'Page 100 now costs the same as page 1.', checks: [
      check('The first page', 'The five oldest new orders, called with an early date and id 0.', "CALL packing_page('2025-01-01', 0)", but(page, "ORDER BY placed_at, id\n", 'ORDER BY placed_at DESC, id\n')),
      check('The next page starts after the last row', 'We called it with the time and id of order 100. Only new orders after it may come.', "CALL packing_page('2025-09-04 13:00:00', 100)", but(page, 'AND (placed_at > p_after\n      OR (placed_at = p_after AND id > p_id))', 'AND placed_at >= p_after')) ] },
    { t: 'build', q: 'Step 4: the customer report without subqueries. Create the view `customer_totals` with `customer_id`, `orders_made`, `spent`, the same numbers as `before_customers`, with one join and GROUP BY.', start: '', solution: totals, hint: 'LEFT JOIN, with the status condition in ON.', done: 'One pass over the orders in place of two lookups for each customer.', checks: [
      check('Every customer, also without an order', 'Customer 100 has no orders and must show 0 and 0.', 'SELECT * FROM customer_totals ORDER BY customer_id', but(totals, "LEFT JOIN orders o\n  ON o.customer_id = c.id AND o.status <> 'cancelled'", "JOIN orders o\n  ON o.customer_id = c.id AND o.status <> 'cancelled'")) ] },
    { t: 'build', q: 'Step 5: a summary table. Create `daily_sales` with `day` (DATE, primary key), `orders_made` (INT) and `sales` (DECIMAL(10,2)), and fill it from the orders that are not cancelled.', start: '', solution: daily, hint: 'CREATE TABLE, then INSERT INTO ... SELECT ... GROUP BY DATE(placed_at).', done: 'The sales page now reads one row for each day.', checks: [
      check('The totals are right', 'Each day with its number of orders and sales, without cancelled orders.', 'SELECT * FROM daily_sales ORDER BY day', but(daily, "WHERE status <> 'cancelled'\n", '')) ] },
    { t: 'build', q: 'Step 6: keep it fresh. Write the trigger `count_new` (AFTER INSERT on `orders`) that adds an order that is not cancelled to its day, and `count_cancelled` (AFTER UPDATE) that takes an order out when its status **becomes** `cancelled`.', start: '', solution: triggers, hint: 'ON DUPLICATE KEY UPDATE for the insert. In the update trigger, compare OLD.status and NEW.status.', done: 'New and cancelled orders now reach the totals in the same transaction. A job that checks them is still wise.', checks: [
      check('A new order is counted', 'We added an order on a new day.', `${newOrder}; SELECT * FROM daily_sales WHERE day = '2025-10-20'`, but(triggers, "VALUES (DATE(NEW.placed_at), 1, NEW.total)", "VALUES (DATE(NEW.placed_at), 0, NEW.total)")),
      check('A cancelled order is taken out once', 'We cancelled order 2, and then updated it again. The day must lose it one time.', "UPDATE orders SET status = 'cancelled' WHERE id = 2; UPDATE orders SET total = total WHERE id = 2; SELECT * FROM daily_sales WHERE day = '2025-09-01'", but(triggers, "OLD.status <> 'cancelled' AND NEW.status = 'cancelled'", "NEW.status = 'cancelled'")) ] },
    { t: 'build', q: 'Step 7: search by fiber. Add the STORED column `fiber` (VARCHAR(20)) to `products`, made from `$.fiber` of `details`, with the index `by_fiber`.', start: '', solution: fiber, hint: "AS (details->>'$.fiber') STORED", done: 'A filter by fiber is now a normal indexed search.', checks: [
      check('The column and its index', '`fiber` should hold the text of the key `fiber`. Keys in a path are compared with their capitals.', 'SELECT fiber, COUNT(*) FROM products GROUP BY fiber ORDER BY fiber', but(fiber, "'$.fiber'", "'$.Fiber'")),
      check('The index is there', '`SHOW INDEX FROM products` should list `by_fiber`.', 'SHOW INDEX FROM products', but(fiber, ',\n  ADD INDEX by_fiber (fiber)', '')) ] },
    { t: 'build', q: 'Step 8: best sellers, shrink first. Create the view `best_sellers` with `product_id`, `name`, `sold`: a derived table adds up `qty` per product for orders from `2025-10-01` on that are not cancelled, and then `products` is joined.', start: '', solution: sellers, hint: 'Group by product_id inside, join the names outside.', done: 'Only 20 rows meet the product names.', checks: [
      check('Right quantities', 'Only orders from 1 October, and no cancelled ones.', 'SELECT * FROM best_sellers ORDER BY sold DESC, product_id LIMIT 5', but(sellers, " AND o.status <> 'cancelled'", '')) ] },
    { t: 'build', q: "Step 9: a queue for packing. Create `jobs` (`id`, `order_id` unique, `state` waiting/busy/done with default waiting, `claimed_at`, index `by_state` on state and id), add one job for every new order, oldest first, and write `claim_job(OUT p_job INT)` with SKIP LOCKED.", start: '', solution: queue, hint: 'The same procedure as in the lesson on queues.', done: 'Any number of packers can work at the same time.', checks: [
      check('A job for every new order', 'One waiting job per new order, oldest first.', 'SELECT id, order_id, state FROM jobs ORDER BY id', but(queue, "WHERE status = 'new' ORDER BY", "WHERE status IN ('new', 'paid') ORDER BY")),
      check('Two packers, two jobs', 'We claimed twice. The two numbers must differ.', 'CALL claim_job(@a); CALL claim_job(@b); SELECT @a, @b', but(queue, "SET state = 'busy', claimed_at", 'SET claimed_at')) ] },
    { t: 'build', q: 'Step 10: prove it. Create the view `proof` with `rule_checked` and `same_result` (1 or 0), two lines: `Customer report` compares `before_customers` with `customer_totals`, and `Daily sales` compares `before_days` with `daily_sales`. Same means: equal row counts, and the UNION of both has no more rows.', start: '', solution: proof, hint: 'Each line is a SELECT of a text and one long condition. Join the two lines with UNION ALL.', done: 'Both lines show 1. Your shop is faster and says exactly what it said before.', checks: [
      check('Both reports match', 'Both lines should show 1.', 'SELECT * FROM proof ORDER BY rule_checked', but(proof, "'Daily sales' AS", "'Sales per day' AS")),
      check('A difference is seen', 'We changed one daily total. The line for daily sales must turn 0.', "UPDATE daily_sales SET sales = sales + 1 WHERE day = '2025-09-02'; SELECT * FROM proof ORDER BY rule_checked", but(proof, same('Daily sales', 'before_days', 'daily_sales'), same('Daily sales', 'before_days', 'before_days'))) ] },
    ask('Your practice database has no plans and no second connection. What do you still do on a real server before you call this shop fast?', [
      ['Run EXPLAIN ANALYZE on each slow query, and time it with real amounts of data', 'Right. Same results is half of the proof. The other half is the plan and the time.'],
      ['Nothing, the indexes are there', 'MySQL may not use an index. Only the plan tells you.'],
      ['Add more indexes until every column has one', 'Each one costs on every write.'] ]) ]) } ] }
