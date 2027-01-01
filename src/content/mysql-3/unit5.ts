import { chain } from '../chain.ts'
import { ask, check, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { bank, but, ledger } from './data.ts'

const wrap = (...programs: string[]) => `DELIMITER //\n${programs.map((p) => `${p} //\n`).join('\n')}DELIMITER ;`
/** The books without the two broken transfers. */
const good = `${ledger.seed}\nDELETE FROM entries WHERE transfer_id IN (6, 8);\nDELETE FROM transfers WHERE id IN (6, 8);`
const back = `START TRANSACTION;

INSERT INTO transfers (booked_at, note)
VALUES ('2025-10-12 09:00:00', 'Reversal of transfer 4');

INSERT INTO entries (transfer_id, account_id, amount) VALUES
  (LAST_INSERT_ID(), 3, 64),
  (LAST_INSERT_ID(), 2, -64);

COMMIT;`
const tables = `CREATE TABLE transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note VARCHAR(80) NOT NULL
);

CREATE TABLE entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transfer_id INT NOT NULL,
  account_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount <> 0),
  UNIQUE KEY one_side (transfer_id, account_id),
  FOREIGN KEY (transfer_id) REFERENCES transfers (id),
  FOREIGN KEY (account_id) REFERENCES accounts (id)
);`
const checkView = `CREATE VIEW daily_check AS
SELECT 'All entries add up to zero' AS rule,
       IF(IFNULL(SUM(amount), 0) = 0, 0, 1) AS problems
FROM entries
UNION ALL
SELECT 'Each transfer has two sides',
       COUNT(*)
FROM (SELECT t.id
      FROM transfers t
      LEFT JOIN entries e ON e.transfer_id = t.id
      GROUP BY t.id
      HAVING COUNT(e.id) <> 2 OR SUM(e.amount) <> 0) broken;`
const results = `CREATE TABLE check_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  rule VARCHAR(60) NOT NULL,
  problems INT NOT NULL
);`
const runCheck = wrap(`CREATE PROCEDURE run_daily_check()
BEGIN
  INSERT INTO check_results (rule, problems)
  SELECT rule, problems FROM daily_check;
END`)
const requests = `ALTER TABLE payments
  ADD COLUMN request_id VARCHAR(40),
  ADD CONSTRAINT one_request UNIQUE (request_id);`
const pay = wrap(`CREATE PROCEDURE pay_once(
  IN p_request VARCHAR(40),
  IN p_account INT,
  IN p_amount DECIMAL(12,2),
  OUT p_result VARCHAR(20)
)
BEGIN
  DECLARE v_balance DECIMAL(12,2);
  DECLARE v_payment INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT balance INTO v_balance
  FROM accounts WHERE id = p_account FOR UPDATE;

  SELECT id INTO v_payment
  FROM payments WHERE request_id = p_request;

  IF v_payment IS NOT NULL THEN
    SET p_result = 'already done';
  ELSE
    INSERT INTO payments
      (account_id, booked_at, amount, kind, reference, request_id)
    VALUES (p_account, NOW(), -p_amount, 'app', 'APP', p_request);

    UPDATE accounts
    SET balance = balance - p_amount
    WHERE id = p_account;

    SET p_result = 'done';
  END IF;

  COMMIT;
END`)

export const unit5: Unit = { title: 'A bank you can trust', lessons: [
  { id: 'mysql-3-21', title: 'Both sides of a payment', summary: 'Double-entry bookkeeping', steps: chain(good, [
    read('Money never appears', 'Banks have used one idea for more than 500 years: **double-entry** bookkeeping. Every transfer has two entries. One account loses an amount, and another one gets it. Together they are **zero**.\n\nThis makes mistakes visible. If the sum of all entries is not zero, something is wrong.', 'SELECT e.transfer_id, a.owner, e.amount\nFROM entries e\nJOIN accounts a ON a.id = e.account_id\nWHERE e.transfer_id IN (3, 4)\nORDER BY e.id;', { db: 'ledger' }),
    { t: 'build', q: 'Mara (account **2**) brings 500.00 in cash. The cash desk of the bank is account **1**, and it may go below zero: it shows how much money came in from outside.\n\nIn one transaction, add a transfer with the time `2025-10-12 08:00:00` and the note `Cash deposit`, and its two entries.', start: 'START TRANSACTION;\n\n', solution: "START TRANSACTION;\n\nINSERT INTO transfers (booked_at, note)\nVALUES ('2025-10-12 08:00:00', 'Cash deposit');\n\nINSERT INTO entries (transfer_id, account_id, amount) VALUES\n  (LAST_INSERT_ID(), 1, -500),\n  (LAST_INSERT_ID(), 2, 500);\n\nCOMMIT;", hint: 'First the row in `transfers`, then **one** INSERT with both entries and `LAST_INSERT_ID()`. The two amounts add up to zero.', done: 'Money does not appear from nowhere: the cash desk has -500, and Mara has +500.', checks: [
      check('Both sides are there', 'We looked at the entries of your transfer: -500 for account 1 and +500 for account 2.', "SELECT t.note, e.account_id, e.amount FROM entries e JOIN transfers t ON t.id = e.transfer_id WHERE t.booked_at = '2025-10-12 08:00:00' ORDER BY e.account_id", "START TRANSACTION;\nINSERT INTO transfers (booked_at, note) VALUES ('2025-10-12 08:00:00', 'Cash deposit');\nINSERT INTO entries (transfer_id, account_id, amount) VALUES (LAST_INSERT_ID(), 2, 500);\nCOMMIT;"),
      check('It is final', 'After a ROLLBACK, the deposit was gone. End with COMMIT.', "ROLLBACK; SELECT COUNT(*) FROM transfers", "START TRANSACTION;\nINSERT INTO transfers (booked_at, note) VALUES ('2025-10-12 08:00:00', 'Cash deposit');\nINSERT INTO entries (transfer_id, account_id, amount) VALUES (LAST_INSERT_ID(), 1, -500), (LAST_INSERT_ID(), 2, 500);") ] },
    write('Find the broken transfers: those whose entries do not add up to zero. Show `transfer_id` and the sum as `difference`.', { db: 'ledger', solution: 'SELECT transfer_id, SUM(amount) AS difference\nFROM entries\nGROUP BY transfer_id\nHAVING SUM(amount) <> 0;', names: true, hint: 'One group for each transfer, and HAVING keeps the sums that are not 0.', done: 'Transfer 6 has 45 on one side and 54 on the other: two digits were swapped. Transfer 8 has only one side.', mistakes: [
      [/^(?!.*having)/i, 'This shows every transfer. Keep the broken ones with HAVING.', 'SELECT transfer_id, SUM(amount) AS difference FROM entries GROUP BY transfer_id;'],
      [/having count/i, 'The number of entries finds transfer 8, but transfer 6 has two entries that do not fit. Test the sum.', 'SELECT transfer_id, SUM(amount) AS difference FROM entries GROUP BY transfer_id HAVING COUNT(*) <> 2;'] ] }),
    { t: 'build', given: 'DROP TABLE entries;\nDROP TABLE transfers;', q: 'Build the two tables yourself. `accounts` is there.\n\n`transfers`: `id`, `booked_at` (filled in by itself) and `note` (80 characters).\n\n`entries`: `id`, `transfer_id`, `account_id` and `amount`. An amount is never 0. Both links must be real. An account can be only **once** in each transfer: call this rule `one_side`.\n\nEverything is required.', start: 'CREATE TABLE transfers (\n  \n);\n\nCREATE TABLE entries (\n  \n);', solution: tables, hint: '`DEFAULT CURRENT_TIMESTAMP` for the time, and `UNIQUE KEY one_side (transfer_id, account_id)`.', done: 'There is no balance in these tables. The entries are the truth, and every balance is a sum of them.', checks: [
      check('A transfer with two entries is saved', 'We saved a transfer and its two sides. Check the names and types of the columns.', "INSERT INTO transfers (note) VALUES ('Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, -3.80), (1, 3, 3.80); SELECT t.id, t.note, e.id AS entry, e.account_id, e.amount FROM transfers t JOIN entries e ON e.transfer_id = t.id ORDER BY e.id", but(tables, 'amount DECIMAL(12,2)', 'amount INT')),
      check('The time fills in by itself', '`booked_at` was empty. Give it a DEFAULT.', "INSERT INTO transfers (note) VALUES ('Tea'); SELECT COUNT(booked_at) FROM transfers", but(tables, 'booked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP', 'booked_at DATETIME')),
      check('An amount of 0 is refused', 'An entry with 0.00 was accepted. Add a CHECK.', "INSERT INTO transfers (note) VALUES ('Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, 0)", but(tables, ' CHECK (amount <> 0)', ''), '23514'),
      check('An account is there only once', 'One account had two entries in the same transfer. Add UNIQUE over `transfer_id` and `account_id`.', "INSERT INTO transfers (note) VALUES ('Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, -5), (1, 2, 5)", but(tables, '\n  UNIQUE KEY one_side (transfer_id, account_id),', ''), '23505'),
      check('A transfer must exist', 'Transfer 99 does not exist. Add a FOREIGN KEY line for `transfer_id`.', 'INSERT INTO entries (transfer_id, account_id, amount) VALUES (99, 2, 5)', but(tables, '\n  FOREIGN KEY (transfer_id) REFERENCES transfers (id),', ''), '23503'),
      check('An account must exist', 'Account 99 does not exist. Add a FOREIGN KEY line for `account_id`.', "INSERT INTO transfers (note) VALUES ('Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 99, 5)", but(tables, ',\n  FOREIGN KEY (account_id) REFERENCES accounts (id)', ''), '23503') ] },
    says('Three friends share 100.00, and the app rounds each part to cents. What is left over?', 'SELECT 100 - 3 * ROUND(100 / 3, 2);', [
      ['0.01', 'Right. Each part is 33.33, and together they are 99.99. A careful program gives the last cent to one of them, so that both sides stay equal.'],
      ['0.00', 'It would be, if you could write a third of 100 exactly. In cents, you cannot.'],
      ['0.10', 'Each part is only 0.0033 too small. Three times that is one cent.'] ]),
    ask('Someone sent 64.00 to the wrong person yesterday. How do you repair it?', [
      ['Add a new transfer with the same amount in the other direction', 'Right. This is called a **reversal**. Both transfers stay in the books, and everyone can see what happened.'],
      ['Delete the two entries', 'The sum would still be zero. But yesterday\'s report no longer fits, and nobody can explain why.'],
      ['Change the account in the old entry', 'The old statement of the wrong person showed this money. If you change the past, people stop trusting the bank.'] ]) ]) },

  { id: 'mysql-3-22', title: 'The nightly check', summary: 'Reversals, a check view, and events', steps: chain(good, [
    { t: 'build', q: 'Transfer **4** sent 64.00 from Idris (account 3) to Mara (account 2), and it was a mistake. In one transaction, add a new transfer with the time `2025-10-12 09:00:00` and the note `Reversal of transfer 4`, and its two entries.', start: 'START TRANSACTION;\n\n', solution: back, hint: 'INSERT into `transfers`, then both entries in **one** INSERT with `LAST_INSERT_ID()` as the transfer. Now Idris gets the money.', done: 'Both entries are in one INSERT for a good reason: a second INSERT into `entries` would change `LAST_INSERT_ID()`.', checks: [
      check('The transfer has its note and time', 'Look at the note and the time of the new transfer.', "SELECT booked_at, note FROM transfers WHERE id > 7", but(back, 'Reversal of transfer 4', 'Reversal')),
      check('The money went back', 'The new transfer should have +64.00 for account 3 and -64.00 for account 2.', 'SELECT e.account_id, e.amount FROM entries e JOIN transfers t ON t.id = e.transfer_id WHERE t.id > 7 ORDER BY e.account_id', but(back, '3, 64),\n  (LAST_INSERT_ID(), 2, -64)', '3, -64),\n  (LAST_INSERT_ID(), 2, 64)')),
      check('The old transfer is still there', 'Transfer 4 should not change. Only add rows.', 'SELECT COUNT(*) FROM entries WHERE transfer_id = 4', `DELETE FROM entries WHERE transfer_id = 4;\n${back}`),
      check('It is final', 'After a ROLLBACK, the reversal was gone. End with COMMIT.', 'ROLLBACK; SELECT COUNT(*) FROM transfers', but(back, '\n\nCOMMIT;', '')) ] },
    write('Show the account statement of Mara (account **2**): `transfer_id`, `amount`, and the balance after each entry as `balance`. Sort by the `id` of the entries.', { db: 'ledger', solution: 'SELECT transfer_id, amount,\n       SUM(amount) OVER (ORDER BY id) AS balance\nFROM entries\nWHERE account_id = 2\nORDER BY id;', ordered: true, names: true, hint: 'A running sum is a window function: `SUM(amount) OVER (ORDER BY id)`.', done: 'The last line is the balance of today. You could ask for the balance on any day in the past, because nothing was ever overwritten.', mistakes: [
      [/over ?\( ?\)/i, 'Without ORDER BY inside OVER, each line shows the total of all entries.', 'SELECT transfer_id, amount, SUM(amount) OVER () AS balance FROM entries WHERE account_id = 2 ORDER BY id;'],
      [/^(?!.*where)/i, 'This mixes the entries of all accounts. Keep only account 2.', 'SELECT transfer_id, amount, SUM(amount) OVER (ORDER BY id) AS balance FROM entries ORDER BY id;'] ] }),
    { t: 'build', q: 'Create the view `daily_check` with the columns `rule` and `problems`, one line for each rule:\n\n`All entries add up to zero`: 0 when the sum is zero, and otherwise 1.\n\n`Each transfer has two sides`: how many transfers do **not** have exactly two entries that add up to zero. A transfer without any entry counts too.', start: "CREATE VIEW daily_check AS\nSELECT 'All entries add up to zero' AS rule,\n       \nFROM entries\nUNION ALL\nSELECT 'Each transfer has two sides',\n       ", solution: checkView, hint: 'For the second rule, LEFT JOIN from `transfers`, group, and keep the broken ones with HAVING. Then count them from outside.', done: 'Two zeros mean: sleep well. A check like this finds mistakes that nobody thought of.', checks: [
      check('Good books have no problems', 'The books are in order, so both lines should show 0.', 'SELECT rule, problems FROM daily_check ORDER BY rule', but(checkView, 'COUNT(e.id) <> 2', 'COUNT(e.id) <> 3')),
      check('A wrong amount is found', 'We changed one side of a transfer. Both rules should show 1.', 'UPDATE entries SET amount = 121 WHERE id = 6; SELECT rule, problems FROM daily_check ORDER BY rule', but(checkView, ' OR SUM(e.amount) <> 0', '')),
      check('An empty transfer is found', 'A transfer without entries should count as 1 problem. Use LEFT JOIN from `transfers`.', "INSERT INTO transfers (booked_at, note) VALUES ('2025-10-13 08:00:00', 'Lost'); SELECT rule, problems FROM daily_check ORDER BY rule", but(checkView, 'LEFT JOIN', 'JOIN')),
      check('Two mistakes that hide each other are found', 'Two transfers are wrong, but the total is still zero. The second rule should count 2.', 'UPDATE entries SET amount = 121 WHERE id = 6; UPDATE entries SET amount = 63.5 WHERE id = 8; SELECT rule, problems FROM daily_check ORDER BY rule', but(checkView, 'COUNT(*)\nFROM (SELECT t.id', 'IF(COUNT(*) > 0, 1, 0)\nFROM (SELECT t.id')) ] },
    { t: 'build', given: results, q: 'The table `check_results` has the columns `rule` and `problems`, and a time that fills in by itself. Create the procedure `run_daily_check()`. Each call copies the lines of `daily_check` into this table.', start: 'DELIMITER //\n\nDELIMITER ;', solution: runCheck, hint: 'A procedure without parameters still needs the brackets. Inside: INSERT INTO ... SELECT ... FROM daily_check.', done: 'With a history, you can say later: "until Tuesday night, everything was right".', checks: [
      check('One call, two lines', 'After one call, the table should have both rules with 0 problems.', 'CALL run_daily_check(); SELECT rule, problems FROM check_results ORDER BY rule', but(runCheck, 'SELECT rule, problems FROM daily_check', 'SELECT rule, problems FROM daily_check LIMIT 1')),
      check('Each call adds to the history', 'After two calls, there should be four lines.', 'CALL run_daily_check(); CALL run_daily_check(); SELECT COUNT(*) FROM check_results', but(runCheck, 'BEGIN\n', 'BEGIN\n  DELETE FROM check_results;\n')) ] },
    ask('An **event** is a statement that the server starts by itself at a certain time. What does this one do?', [
      ['It runs the check every night at 2, also when nobody is connected', 'Right. The server has its own clock for events. `SHOW EVENTS;` lists them, and `DROP EVENT nightly_check;` removes this one.'],
      ['It runs the check once, on October 13', 'That would be `ON SCHEDULE AT ...`. With EVERY, October 13 is only the first time.'],
      ['It runs whenever someone changes a table', 'That is a trigger. An event looks at the clock, and not at the data.'] ], { code: "CREATE EVENT nightly_check\nON SCHEDULE EVERY 1 DAY\nSTARTS '2025-10-13 02:00:00'\nDO CALL run_daily_check();" }),
    ask('On another server, the event was created without an error, but it never runs. What do you look at first?', [
      ['The setting `event_scheduler`, which must be ON', 'Right. `SELECT @@event_scheduler;` shows it. In MySQL 8 it is on unless someone turned it off, and then every event sleeps.'],
      ['Whether a user is logged in at night', 'Events need nobody. They run inside the server.'],
      ['Whether the event has an index', 'Only tables have indexes. An event is a statement with a time.'] ]),
    ask('Our practice database has no clock of its own, so you cannot try events here. The nightly check found one problem. What should happen next?', [
      ['Someone gets a message and looks at the broken transfer', 'Right. A check that writes into a table nobody reads is worth nothing. The app or a monitoring tool should read the last lines every morning.'],
      ['The event deletes the broken transfer', 'Then the trace is gone, and one customer has the wrong money. A program cannot know which side is right.'],
      ['Nothing, because one problem in thousands is normal', 'With these rules, zero is the only normal number.'] ]) ]) },

  { id: 'mysql-3-23', title: 'Never twice', summary: 'The same request can come again', steps: chain(bank.seed, [
    read('Did it arrive?', 'Mara presses "Pay". The payment is saved, but the answer gets lost in a tunnel. The app sees no answer and sends again. Now she has paid twice.\n\nThe app cannot know what happened. So it sends a **request id** with each payment, and it repeats the same id when it tries again. `UUID()` makes such an id: a long text that will practically never come twice.', 'SELECT CHAR_LENGTH(UUID()) AS characters;'),
    ask('When should the app make a new request id?', [
      ['When the customer starts a new payment, and not for each try', 'Right. The id means "this one payment". All tries of it carry the same id.'],
      ['Before each try', 'Then the second try looks like a new payment, and Mara pays twice.'],
      ['Once for each customer', 'Then the second payment of a customer would look like a repeat, and would never be booked.'] ]),
    { t: 'build', q: 'Add a column `request_id` with 40 characters to `payments`. Old payments have none, so it may be empty. Then add the rule `one_request`: no request id is there twice.', start: 'ALTER TABLE payments\n  ', solution: requests, hint: 'ADD COLUMN and ADD CONSTRAINT ... UNIQUE can stand in one ALTER TABLE, with a comma.', done: 'UNIQUE does not mind the empty ones. From now on, the database itself refuses a double payment, even when a program forgets to check.', checks: [
      check('Old payments have no request', 'All 15 old payments should have an empty `request_id`.', 'SELECT COUNT(*), COUNT(request_id) FROM payments', but(requests, 'VARCHAR(40)', "VARCHAR(40) DEFAULT 'old'").replace(',\n  ADD CONSTRAINT one_request UNIQUE (request_id)', '')),
      check('The same request is refused', 'Two payments have the same request id. Add UNIQUE.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference, request_id) VALUES (1, NOW(), -5, 'app', 'APP', 'a-1'), (1, NOW(), -5, 'app', 'APP', 'a-1')", but(requests, ',\n  ADD CONSTRAINT one_request UNIQUE (request_id)', ''), '23505'),
      check('The rule has its name', '`SHOW INDEX FROM payments` should list `one_request`.', 'SHOW INDEX FROM payments', but(requests, 'one_request', 'once')) ] },
    read('Answer the same way again', 'The second try should not be an error for the customer. The payment is done, and that is what the app must hear. An action that you can repeat without a second effect is called **idempotent**.\n\nSo the procedure first locks the account, and then looks for the request. If it is there, it changes nothing and says `already done`.\n\nThe order matters: with the lock first, two tries at the same moment come one after the other.'),
    { t: 'build', q: "Complete `pay_once`. After the lock, look for `p_request` in `payments`.\n\nIf it is there, set `p_result` to `already done` and change nothing.\n\nIf not, add the payment (time `NOW()`, the amount **negative**, kind `app`, reference `APP`, and the request id), take the money from the balance, and set `p_result` to `done`.", start: pay.slice(0, pay.indexOf('  SELECT id INTO v_payment')) + '  \n\n  COMMIT;\nEND //\nDELIMITER ;', solution: pay, hint: '`SELECT id INTO v_payment ... WHERE request_id = p_request`. If nothing is found, `v_payment` stays NULL.', done: 'The app can now repeat a payment as often as it likes. That also makes error 1213 harmless: call again with the same id.', checks: [
      check('A payment works', 'We paid 20.00 from account 1. The result should be `done`, and the balance 400.00.', "CALL pay_once('a-1', 1, 20, @r); ROLLBACK; SELECT @r, balance FROM accounts WHERE id = 1", but(pay, "SET p_result = 'done'", "SET p_result = 'ok'")),
      check('The payment is on the list', 'There should be a new payment with -20.00, the kind `app` and the request id.', "CALL pay_once('a-1', 1, 20, @r); SELECT account_id, amount, kind, reference, request_id FROM payments WHERE id > 15", but(pay, '-p_amount,', 'p_amount,')),
      check('A repeat costs nothing', 'We sent the same request three times. The money should be gone only once.', "CALL pay_once('a-1', 1, 20, @r); CALL pay_once('a-1', 1, 20, @r); CALL pay_once('a-1', 1, 20, @r); SELECT balance FROM accounts WHERE id = 1", but(pay, "    SET p_result = 'already done';", "    SET p_result = 'already done';\n    UPDATE accounts SET balance = balance - p_amount WHERE id = p_account;")),
      check('A repeat is not an error', 'The second try should give `already done`.', "CALL pay_once('a-1', 1, 20, @r); CALL pay_once('a-1', 1, 20, @r); SELECT @r", but(pay, "'already done'", "'done'")),
      check('Another request is another payment', 'Two payments with different ids should both count.', "CALL pay_once('a-1', 1, 20, @r); CALL pay_once('a-2', 1, 20, @r); SELECT @r, balance FROM accounts WHERE id = 1", but(pay, 'WHERE request_id = p_request', 'WHERE request_id = p_request OR (account_id = p_account AND amount = -p_amount)')) ] },
    ask('Someone moves the search for the request **before** the lock. Two tries come at the same moment. What happens?', [
      ['Both find nothing. The second one then gets error 1062', 'Right. The UNIQUE rule still saves the money, but the app gets an error for a payment that worked. With the lock first, the second try waits, and then reads `already done`.'],
      ['Mara pays twice', 'The UNIQUE rule stops that. This is why you want both: the clean order, and the rule in the table.'],
      ['Both answer `already done`', 'One of them must be the first. It finds nothing and books the payment.'] ]),
    ask('Which of these can you repeat without any request id?', [
      ["`UPDATE accounts SET owner = 'Mara Berg' WHERE id = 1`", 'Right. The second time, it sets the same name again. An action that says "make it so" is already idempotent.'],
      ['`UPDATE accounts SET balance = balance + 50 WHERE id = 1`', 'Each time, 50 more. An action that says "do it once more" needs protection.'],
      ["`INSERT INTO payments ...` without a request id", 'Each time, there is one more payment.'] ]) ]) },
] }
