import { chain } from '../chain.ts'
import { ask, check, read } from '../make.ts'
import type { Unit } from '../types.ts'
import { but } from './data.ts'

const wrap = (...programs: string[]) => `DELIMITER //\n${programs.map((p) => `${p} //\n`).join('\n')}DELIMITER ;`
const accounts = `CREATE TABLE accounts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner VARCHAR(60) NOT NULL,
  kind ENUM('bank', 'customer') NOT NULL DEFAULT 'customer',
  balance DECIMAL(12,2) NOT NULL DEFAULT 0,
  CONSTRAINT no_debt CHECK (kind = 'bank' OR balance >= 0)
);

INSERT INTO accounts (owner, kind) VALUES
  ('Lantern cash desk', 'bank'),
  ('Mara Lindqvist', 'customer'),
  ('Idris Bello', 'customer'),
  ('Kite Repair Shop', 'customer'),
  ('Yara Costa', 'customer');`
const books = `CREATE TABLE transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id VARCHAR(40) NOT NULL,
  booked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note VARCHAR(80) NOT NULL,
  UNIQUE KEY one_request (request_id)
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
const index = 'CREATE INDEX by_account_amount ON entries (account_id, amount);'
const locked = wrap(`CREATE TRIGGER entries_stay
BEFORE UPDATE ON entries
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Entries are never changed';
END`, `CREATE TRIGGER entries_are_kept
BEFORE DELETE ON entries
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Entries are never deleted';
END`)
const history = `CREATE TABLE balance_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_id INT NOT NULL,
  old_balance DECIMAL(12,2) NOT NULL,
  new_balance DECIMAL(12,2) NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

${wrap(`CREATE TRIGGER remember_balance
AFTER UPDATE ON accounts
FOR EACH ROW
BEGIN
  IF NEW.balance <> OLD.balance THEN
    INSERT INTO balance_log (account_id, old_balance, new_balance)
    VALUES (OLD.id, OLD.balance, NEW.balance);
  END IF;
END`)}`
const transfer = wrap(`CREATE PROCEDURE make_transfer(
  IN p_request VARCHAR(40),
  IN p_from INT,
  IN p_to INT,
  IN p_amount DECIMAL(12,2),
  IN p_note VARCHAR(80),
  OUT p_result VARCHAR(20)
)
BEGIN
  DECLARE v_first INT;
  DECLARE v_second INT;
  DECLARE v_done INT;
  DECLARE v_transfer INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_amount <= 0 OR p_from = p_to THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'This transfer makes no sense';
  END IF;

  START TRANSACTION;

  SELECT id INTO v_first
  FROM accounts WHERE id = LEAST(p_from, p_to) FOR UPDATE;

  SELECT id INTO v_second
  FROM accounts WHERE id = GREATEST(p_from, p_to) FOR UPDATE;

  IF v_first IS NULL OR v_second IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'No such account';
  END IF;

  SELECT id INTO v_done
  FROM transfers WHERE request_id = p_request;

  IF v_done IS NOT NULL THEN
    SET p_result = 'already done';
  ELSE
    UPDATE accounts
    SET balance = balance - p_amount
    WHERE id = p_from AND (kind = 'bank' OR balance >= p_amount);

    IF ROW_COUNT() = 0 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Not enough money';
    END IF;

    UPDATE accounts SET balance = balance + p_amount WHERE id = p_to;

    INSERT INTO transfers (request_id, note) VALUES (p_request, p_note);
    SET v_transfer = LAST_INSERT_ID();

    INSERT INTO entries (transfer_id, account_id, amount) VALUES
      (v_transfer, p_from, -p_amount),
      (v_transfer, p_to, p_amount);

    SET p_result = 'done';
  END IF;

  COMMIT;
END`)
const reverse = wrap(`CREATE PROCEDURE reverse_transfer(
  IN p_transfer INT,
  OUT p_result VARCHAR(20)
)
BEGIN
  DECLARE v_from INT;
  DECLARE v_to INT;
  DECLARE v_amount DECIMAL(12,2);

  SELECT account_id, amount INTO v_to, v_amount
  FROM entries
  WHERE transfer_id = p_transfer AND amount > 0;

  SELECT account_id INTO v_from
  FROM entries
  WHERE transfer_id = p_transfer AND amount < 0;

  IF v_to IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'No such transfer';
  END IF;

  CALL make_transfer(
    CONCAT('reversal-', p_transfer), v_to, v_from, v_amount,
    CONCAT('Reversal of transfer ', p_transfer), p_result);
END`)
const statement = `CREATE VIEW account_statement AS
SELECT e.account_id, t.id AS transfer_id, t.booked_at, t.note, e.amount,
       SUM(e.amount) OVER (PARTITION BY e.account_id ORDER BY e.id)
         AS balance
FROM entries e
JOIN transfers t ON t.id = e.transfer_id;`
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
      HAVING COUNT(e.id) <> 2 OR SUM(e.amount) <> 0) broken
UNION ALL
SELECT 'Each balance fits its entries',
       COUNT(*)
FROM (SELECT a.id, a.balance
      FROM accounts a
      LEFT JOIN entries e ON e.account_id = a.id
      GROUP BY a.id
      HAVING a.balance <> IFNULL(SUM(e.amount), 0)) wrong;`
const app = `CREATE USER 'lantern_mobile'@'localhost'
  IDENTIFIED BY 'Blue-window-9';

GRANT EXECUTE ON PROCEDURE make_transfer
TO 'lantern_mobile'@'localhost';
GRANT EXECUTE ON PROCEDURE reverse_transfer
TO 'lantern_mobile'@'localhost';
GRANT SELECT ON account_statement
TO 'lantern_mobile'@'localhost';`
const ending = `-- See the bank at work
CALL make_transfer('a-1', 1, 2, 500, 'Cash deposit', @result);
CALL make_transfer('a-2', 1, 3, 200, 'Cash deposit', @result);
CALL make_transfer('a-3', 2, 4, 120.50, 'New brakes', @result);

-- The app sends the same payment again
CALL make_transfer('a-3', 2, 4, 120.50, 'New brakes', @result);
SELECT @result AS second_try;

CALL make_transfer('a-4', 3, 2, 64, 'Concert tickets', @result);
CALL reverse_transfer(4, @result);

SELECT id, owner, balance FROM accounts ORDER BY id;

SELECT transfer_id, note, amount, balance
FROM account_statement WHERE account_id = 2 ORDER BY transfer_id;

SELECT rule, problems FROM daily_check;`

const call = (request: string, from: number, to: number, amount: number) => `CALL make_transfer('${request}', ${from}, ${to}, ${amount}, 'Test', @r);`
const funded = `${call('t-1', 1, 2, 100)}`
/** An app that ignores every error and sends COMMIT. It shows what a procedure leaves open. */
const careless = (inside: string) => `DELIMITER //\nCREATE PROCEDURE careless_app() BEGIN DECLARE CONTINUE HANDLER FOR SQLEXCEPTION SET @heard = 1; ${inside} COMMIT; END //\nDELIMITER ;\nCALL careless_app();`

export const unit6: Unit = { title: 'Your project', lessons: [
  { id: 'mysql-3-build', title: 'Build a bank that loses nothing', summary: 'Safe transfers, history, checks and rights', project: true, built: 'bank transfer system', file: 'my-safe-bank.sql', ending, steps: chain('', [
    read('Your own bank', 'Now you build the core of Lantern from an empty database. It must keep money safe when a program crashes, when a request comes twice, and when two people pay at once.\n\nThere is little help here. Each step is a piece of one script, and you can download it at the end.'),
    { t: 'build', q: "Create `accounts`: `id` (counts by itself), `owner` (60 characters), `kind` (`bank` or `customer`, normally `customer`) and `balance` (2 decimals, normally 0). All are required.\n\nOnly a `bank` account may go below 0. Call this rule `no_debt`.\n\nThen add `Lantern cash desk` (the bank), and the customers `Mara Lindqvist`, `Idris Bello`, `Kite Repair Shop` and `Yara Costa`, in this order.", start: 'CREATE TABLE accounts (\n  \n);\n\nINSERT INTO accounts (owner, kind) VALUES\n  ', solution: accounts, hint: "`CONSTRAINT no_debt CHECK (...)` can look at two columns: the kind is `bank`, or the balance is at least 0.", done: 'Five accounts with 0.00. The cash desk is where money comes in from outside.', checks: [
      check('Five accounts, all empty', 'We listed them. Check the names, the kinds, their order, and the DEFAULT values.', 'SELECT id, owner, kind, balance FROM accounts ORDER BY id', but(accounts, "('Lantern cash desk', 'bank')", "('Lantern cash desk', 'customer')")),
      check('A customer cannot owe money', 'We set the balance of Mara to -1, and it worked. Add the CHECK called `no_debt`.', 'UPDATE accounts SET balance = -1 WHERE id = 2', but(accounts, ",\n  CONSTRAINT no_debt CHECK (kind = 'bank' OR balance >= 0)", ''), '23514'),
      check('The cash desk may go below 0', 'The account of the bank must be able to go below zero.', "UPDATE accounts SET balance = -500 WHERE id = 1; SELECT balance FROM accounts WHERE id = 1", but(accounts, "kind = 'bank' OR balance >= 0", 'balance >= 0')) ] },
    { t: 'build', q: 'Now the books. `transfers`: `id`, `request_id` (40 characters), `booked_at` (filled in by itself) and `note` (80 characters). No request id is there twice: rule `one_request`.\n\n`entries`: `id`, `transfer_id`, `account_id` and `amount`. An amount is never 0, both links are real, and an account is only once in each transfer: rule `one_side`.\n\nEverything is required.', start: '', solution: books, hint: '`transfers` first, because `entries` points to it.', done: 'Every movement of money will leave two entries here that add up to zero.', checks: [
      check('A transfer is saved', 'We saved a transfer and two entries. Check the names and types of the columns, and the DEFAULT for the time.', "INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, -3.80), (1, 3, 3.80); SELECT t.request_id, t.note, e.account_id, e.amount, t.booked_at IS NOT NULL FROM transfers t JOIN entries e ON e.transfer_id = t.id ORDER BY e.id", but(books, 'amount DECIMAL(12,2)', 'amount INT')),
      check('A request is used once', 'Two transfers have the same request id.', "INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'), ('x', 'Tea')", but(books, ',\n  UNIQUE KEY one_request (request_id)', ''), '23505'),
      check('An amount of 0 is refused', 'An entry with 0.00 was accepted.', "INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, 0)", but(books, ' CHECK (amount <> 0)', ''), '23514'),
      check('An account is there only once', 'One account had two entries in the same transfer.', "INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, -5), (1, 2, 5)", but(books, '\n  UNIQUE KEY one_side (transfer_id, account_id),', ''), '23505'),
      check('A transfer must exist', 'Transfer 99 does not exist.', 'INSERT INTO entries (transfer_id, account_id, amount) VALUES (99, 2, 5)', but(books, '\n  FOREIGN KEY (transfer_id) REFERENCES transfers (id),', ''), '23503'),
      check('An account must exist', 'Account 99 does not exist.', "INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 99, 5)", but(books, ',\n  FOREIGN KEY (account_id) REFERENCES accounts (id)', ''), '23503') ] },
    { t: 'build', q: 'Statements and checks will add up `amount` for one account, over a very large table. Create the index `by_account_amount` so that MySQL can answer this from the index alone:\n\n`SELECT SUM(amount) FROM entries WHERE account_id = 2`', start: '', solution: index, hint: 'First the column with `=`, then the column that is only read.', done: 'A covering index. The index that MySQL made for the foreign key is not needed any more, so MySQL drops it by itself.', checks: [
      check('The index covers the query', '`SHOW INDEX FROM entries` should list `by_account_amount` with `account_id` first and `amount` second.', 'SHOW INDEX FROM entries', but(index, '(account_id, amount)', '(amount, account_id)')) ] },
    { t: 'build', q: 'Entries are history. Create two triggers: `entries_stay` refuses every UPDATE of `entries` with `Entries are never changed`, and `entries_are_kept` refuses every DELETE with `Entries are never deleted`.', start: '', solution: locked, hint: 'Both are BEFORE triggers with a SIGNAL. Set the DELIMITER, because each body has its own `;`.', done: 'A mistake is now corrected with a new transfer, and never by changing the past.', checks: [
      check('An entry cannot be changed', 'We changed an entry, and it worked.', `INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, 5); UPDATE entries SET amount = 6`, locked.replace(/CREATE TRIGGER entries_stay[\s\S]*?\/\/\n\n/, ''), '45000'),
      check('An entry cannot be deleted', 'We deleted an entry, and it worked.', `INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, 5); DELETE FROM entries`, locked.replace(/\nCREATE TRIGGER entries_are_kept[\s\S]*\/\/\n/, ''), '45000') ] },
    { t: 'build', q: 'Keep a history of balances. Create the table `balance_log` (`id`, `account_id`, `old_balance`, `new_balance`, `changed_at`, which fills in by itself). Then create the trigger `remember_balance`: after an UPDATE on `accounts`, it writes a line, but only when the balance changed.', start: '', solution: history, hint: 'AFTER UPDATE ON accounts, and IF with `<>` inside BEGIN and END.', done: 'Now every change of a balance leaves a trace, no matter which program made it.', checks: [
      check('A new balance is remembered', 'We changed the balance of account 2. The log should have one line with the old and the new number.', 'UPDATE accounts SET balance = 50 WHERE id = 2; SELECT account_id, old_balance, new_balance, changed_at IS NOT NULL FROM balance_log', but(history, 'OLD.balance, NEW.balance)', 'NEW.balance, OLD.balance)')),
      check('Other changes are not', 'We changed only a name, and the log got a line.', "UPDATE accounts SET owner = 'Yara C.' WHERE id = 5; SELECT COUNT(*) FROM balance_log", but(history, 'NEW.balance <> OLD.balance', '1 = 1')) ] },
    { t: 'build', q: "The heart of the bank. Create `make_transfer(p_request, p_from, p_to, p_amount, p_note, OUT p_result)`. Texts have 40, 80 and (for the result) 20 characters.\n\n**1.** An amount of 0 or less, or the same account twice, stops with `This transfer makes no sense`.\n\n**2.** In a transaction, lock both accounts, the smaller id first. A missing account stops with `No such account`.\n\n**3.** If the request id is in `transfers`, the result is `already done`.\n\n**4.** Else take the money with one safe UPDATE (the bank may go below 0). No row changed: `Not enough money`. Add the money to the other account, save the transfer and its two entries, and answer `done`.\n\nAll or nothing, and every error reaches the caller.", start: 'DELIMITER //\nCREATE PROCEDURE make_transfer(\n  \n)\nBEGIN\n  \nEND //\nDELIMITER ;', solution: transfer, hint: 'DECLARE the variables, then the handler. `LEAST(a, b)` gives the smaller of two values and `GREATEST` the larger. Lock `LEAST(p_from, p_to)` first, then the other one, each with `FOR UPDATE`. Keep `LAST_INSERT_ID()` in a variable.', done: 'Locks in one order, a request id, one safe UPDATE and a handler. This procedure is what the course was about.', checks: [
      check('A transfer moves the money', 'The cash desk gave Mara 100.00. Check both balances, both entries, and the note.', `${funded} SELECT a.id, a.balance, e.amount, t.note, @r FROM accounts a LEFT JOIN entries e ON e.account_id = a.id LEFT JOIN transfers t ON t.id = e.transfer_id ORDER BY a.id`, but(transfer, "(v_transfer, p_from, -p_amount),", "(v_transfer, p_from, p_amount),")),
      check('It is final', 'After a ROLLBACK, the transfer was gone. End with COMMIT.', `${funded} ROLLBACK; SELECT COUNT(*), (SELECT balance FROM accounts WHERE id = 2) FROM entries`, but(transfer, '\n  COMMIT;', '')),
      check('The same request counts once', 'We sent the same request twice. Mara should have 100.00, and the second result is `already done`.', `${funded} ${funded} SELECT @r, balance FROM accounts WHERE id = 2`, but(transfer, "SET p_result = 'already done';", "SET p_result = 'done';")),
      check('The last cent can be sent', 'Mara has 100.00 and sent 100.00. That is allowed.', `${funded} ${call('t-2', 2, 3, 100)} SELECT balance FROM accounts WHERE id = 3`, but(transfer, 'balance >= p_amount', 'balance > p_amount')),
      check('Too little money is refused', 'Mara has 100.00 and sent 100.01. Test `ROW_COUNT()` directly after the UPDATE.', `${funded} ${call('t-2', 2, 3, 100.01)}`, but(transfer, "IF ROW_COUNT() = 0 THEN\n      SIGNAL SQLSTATE '45000'\n        SET MESSAGE_TEXT = 'Not enough money';\n    END IF;", 'IF ROW_COUNT() = 0 THEN\n      SET @short = 1;\n    END IF;'), '45000'),
      check('A negative amount is refused', 'A transfer of -50.00 would pull money the other way.', call('t-2', 1, 2, -50), but(transfer, 'p_amount <= 0 OR', 'p_amount = 0 OR'), '45000'),
      check('Both accounts must exist', 'We sent money to account 99.', call('t-2', 1, 99, 5), but(transfer, "IF v_first IS NULL OR v_second IS NULL THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'No such account';\n  END IF;", ''), '45000'),
      check('A failed transfer leaves no trace', 'A transfer without a note failed after the money had moved. It stayed in the open transaction, and a COMMIT saved it. Your handler needs ROLLBACK.', `${funded}\n${careless("CALL make_transfer('t-2', 2, 3, 40, NULL, @r);")} SELECT balance FROM accounts WHERE id = 2`, but(transfer, '    ROLLBACK;\n', '')) ] },
    { t: 'build', q: "Create `reverse_transfer(p_transfer, OUT p_result)`. It reads the two entries of the transfer and books the money back with `make_transfer`. The request id is `reversal-` and the number, so that a transfer can be reversed only once. The note is `Reversal of transfer ` and the number.\n\nAn unknown transfer stops with `No such transfer`.", start: '', solution: reverse, hint: 'One SELECT ... INTO for the entry above 0, and one for the entry below 0. Money goes back from the first account to the second. Pass `p_result` on to the CALL.', done: 'You reused your own procedure, so the reversal follows all its rules. If the money is spent already, it says `Not enough money`.', checks: [
      check('The money goes back', 'We sent 30.00 from Mara to Idris and reversed it. Check the balances and the note.', `${funded} ${call('t-2', 2, 3, 30)} CALL reverse_transfer(2, @r); SELECT a.id, a.balance, (SELECT note FROM transfers ORDER BY id DESC LIMIT 1) AS note, @r FROM accounts a ORDER BY a.id`, but(reverse, "CONCAT('Reversal of transfer ', p_transfer)", "'Reversal'")),
      check('Only once', 'We reversed the same transfer twice. Use `reversal-` and the number as the request id.', `${funded} ${call('t-2', 2, 3, 30)} ${call('t-3', 1, 3, 100)} CALL reverse_transfer(2, @r); CALL reverse_transfer(2, @r); SELECT @r, balance FROM accounts WHERE id = 2`, but(reverse, "CONCAT('reversal-', p_transfer)", 'UUID()')),
      check('An unknown transfer is refused', 'We reversed transfer 99. Stop with your own error.', 'CALL reverse_transfer(99, @r)', but(but(reverse, "SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'No such transfer';\n  END IF;\n\n  CALL", "SET p_result = 'unknown';\n  ELSE\n  CALL"), "p_result);\n", "p_result);\n  END IF;\n"), '45000') ] },
    { t: 'build', q: 'Customers want to see what happened. Create the view `account_statement` with `account_id`, `transfer_id`, `booked_at`, `note`, `amount`, and `balance`: the sum of the entries of this account up to this line, in the order of the entry ids.', start: 'CREATE VIEW account_statement AS\n', solution: statement, hint: 'A running sum: `SUM(...) OVER (PARTITION BY ... ORDER BY ...)`.', done: 'Every line shows how the balance came to be.', checks: [
      check('Each account has its own sum', 'We made two transfers. The balance of each account should start again from its own first entry.', `${funded} ${call('t-2', 2, 3, 30)} SELECT account_id, transfer_id, note, amount, balance FROM account_statement ORDER BY account_id, transfer_id`, but(statement, 'PARTITION BY e.account_id ', '')) ] },
    { t: 'build', q: 'Create the view `daily_check` with `rule` and `problems`, three lines:\n\n`All entries add up to zero`: 0 or 1.\n\n`Each transfer has two sides`: the number of transfers without exactly two entries that add up to zero.\n\n`Each balance fits its entries`: the number of accounts whose balance is not the sum of their entries.', start: 'CREATE VIEW daily_check AS\n', solution: checkView, hint: 'Three SELECTs with UNION ALL. For the last two, find the broken rows in a subquery with LEFT JOIN and HAVING, and count them outside. On MySQL, HAVING can use a plain column only if the SELECT list has it, so select `a.balance` there too.', done: 'Three zeros. If one of them is ever different, someone has to look at once. Our practice database is less strict here: at home, HAVING cannot see a column that you did not select or group by.', checks: [
      check('A healthy bank has no problems', 'After some transfers, all three lines should show 0. An account without entries has the sum 0.', `${funded} ${call('t-2', 2, 3, 30)} SELECT rule, problems FROM daily_check ORDER BY rule`, but(checkView, 'IFNULL(SUM(e.amount), 0)) wrong', '100) wrong')),
      check('A wrong balance is found', 'Someone changed a balance by hand. The third line should show 1.', `${funded} UPDATE accounts SET balance = 7 WHERE id = 5; SELECT rule, problems FROM daily_check ORDER BY rule`, but(checkView, 'HAVING a.balance <> IFNULL(SUM(e.amount), 0)) wrong', 'HAVING a.balance <> SUM(e.amount)) wrong')),
      check('A lost side is found', 'Someone added a transfer with no entries. The second line should show 1.', "INSERT INTO transfers (request_id, note) VALUES ('lost', 'Lost'); SELECT rule, problems FROM daily_check ORDER BY rule", but(checkView, 'LEFT JOIN entries e ON e.transfer_id', 'JOIN entries e ON e.transfer_id')),
      check('Money from nowhere is found', 'An entry has no other side. The first line should show 1.', "INSERT INTO transfers (request_id, note) VALUES ('x', 'Tea'); INSERT INTO entries (transfer_id, account_id, amount) VALUES (1, 2, 5); SELECT rule, problems FROM daily_check ORDER BY rule", but(checkView, '0, 0, 1) AS problems', '0, 0, 0) AS problems')) ] },
    { t: 'build', q: "Last, the app gets its own user: `'lantern_mobile'@'localhost'` with the password `Blue-window-9`. It may execute `make_transfer` and `reverse_transfer` and read `account_statement`, and nothing else.", start: '', solution: app, hint: 'One GRANT for each of the three. For a procedure, write `ON PROCEDURE name`.', done: 'The app cannot touch a balance by hand. Run the file on a MySQL 8 server in an empty database, as a user who may create users, and show it to an employer.', checks: [
      check('Three rights, and no more', '`SHOW GRANTS` should list EXECUTE on both procedures and SELECT on the view, with no right on a table.', "SHOW GRANTS FOR 'lantern_mobile'@'localhost'", `${app}\nGRANT SELECT ON accounts TO 'lantern_mobile'@'localhost';`) ] },
    ask('Your practice database has one connection, so you could not test two payments at the same moment. On a real server, the app still gets error 1213 or 1205 one day. What should it do?', [
      ['Call `make_transfer` again with the same request id', 'Right. Your handler undid everything, and the request id makes sure that the money moves only once.'],
      ['Call it again with a new request id', 'For an error that undid everything, it would work. But if the first try did succeed and only the answer got lost, the money would move twice.'],
      ['Change the two balances by hand', 'That goes around the entries, the locks and the rules, and `daily_check` would report it.'] ]) ]) },
] }
