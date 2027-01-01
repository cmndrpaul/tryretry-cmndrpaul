import { chain } from '../chain.ts'
import { ask, check, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { bank, but } from './data.ts'

const wrap = (...programs: string[]) => `DELIMITER //\n${programs.map((p) => `${p} //\n`).join('\n')}DELIMITER ;`
const latest = wrap(`CREATE PROCEDURE latest_payments(IN p_account INT)
BEGIN
  SELECT booked_at, amount, reference
  FROM payments
  WHERE account_id = p_account
  ORDER BY booked_at DESC
  LIMIT 3;
END`)
const search = wrap(`CREATE PROCEDURE find_payments(
  IN p_account INT,
  IN p_least DECIMAL(12,2)
)
BEGIN
  SELECT id, amount
  FROM payments
  WHERE account_id = p_account AND amount >= p_least
  ORDER BY id;
END`)
const shadow = wrap(`CREATE PROCEDURE owner_of(IN id INT)
BEGIN
  SELECT owner FROM accounts WHERE id = id;
END`)
const owner = `DROP PROCEDURE owner_of;

${wrap(`CREATE PROCEDURE owner_of(IN p_id INT)
BEGIN
  SELECT owner FROM accounts WHERE id = p_id;
END`)}`
const totals = wrap(`CREATE PROCEDURE account_totals(
  IN p_account INT,
  OUT p_in DECIMAL(12,2),
  OUT p_out DECIMAL(12,2)
)
BEGIN
  SELECT IFNULL(SUM(IF(amount > 0, amount, 0)), 0),
         IFNULL(SUM(IF(amount < 0, amount, 0)), 0)
  INTO p_in, p_out
  FROM payments
  WHERE account_id = p_account;
END`)
const level = wrap(`CREATE PROCEDURE customer_level(
  IN p_account INT,
  OUT p_level VARCHAR(10)
)
BEGIN
  DECLARE v_balance DECIMAL(12,2);

  SELECT balance INTO v_balance
  FROM accounts
  WHERE id = p_account;

  IF v_balance IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'No such account';
  ELSEIF v_balance >= 1000 THEN
    SET p_level = 'gold';
  ELSEIF v_balance >= 100 THEN
    SET p_level = 'silver';
  ELSE
    SET p_level = 'basic';
  END IF;
END`)
const plain = wrap(`CREATE PROCEDURE move_money(
  IN p_from INT, IN p_to INT, IN p_amount DECIMAL(12,2)
)
BEGIN
  START TRANSACTION;
  UPDATE accounts SET balance = balance + p_amount WHERE id = p_to;
  UPDATE accounts SET balance = balance - p_amount WHERE id = p_from;
  COMMIT;
END`)
const HANDLER = `  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;
`
const safe = wrap(`CREATE PROCEDURE move_money(
  IN p_from INT, IN p_to INT, IN p_amount DECIMAL(12,2)
)
BEGIN
${HANDLER}
  START TRANSACTION;
  UPDATE accounts SET balance = balance + p_amount WHERE id = p_to;
  UPDATE accounts SET balance = balance - p_amount WHERE id = p_from;
  COMMIT;
END`)
const card = wrap(`CREATE PROCEDURE pay_by_card(
  IN p_account INT,
  IN p_amount DECIMAL(12,2),
  IN p_reference VARCHAR(20)
)
BEGIN
${HANDLER}
  IF p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'The amount must be more than zero';
  END IF;

  START TRANSACTION;

  UPDATE accounts
  SET balance = balance - p_amount
  WHERE id = p_account AND balance >= p_amount;

  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Not enough money';
  END IF;

  INSERT INTO payments
    (account_id, booked_at, amount, kind, reference)
  VALUES (p_account, NOW(), -p_amount, 'card', p_reference);

  COMMIT;
END`)
const fee = wrap(`CREATE FUNCTION fee_for(p_amount DECIMAL(12,2))
RETURNS DECIMAL(12,2)
DETERMINISTIC
BEGIN
  DECLARE v_fee DECIMAL(12,2) DEFAULT ROUND(p_amount * 0.015, 2);

  IF v_fee < 0.50 THEN
    RETURN 0.50;
  ELSEIF v_fee > 10 THEN
    RETURN 10;
  END IF;
  RETURN v_fee;
END`)
const booked = wrap(`CREATE FUNCTION booked_balance(p_account INT)
RETURNS DECIMAL(12,2)
READS SQL DATA
BEGIN
  DECLARE v_sum DECIMAL(12,2);

  SELECT IFNULL(SUM(amount), 0) INTO v_sum
  FROM payments
  WHERE account_id = p_account;

  RETURN v_sum;
END`)
const user = "CREATE USER 'lantern_app'@'localhost' IDENTIFIED BY 'Quiet-river-7';"
const app = `${user}

GRANT EXECUTE ON PROCEDURE move_money
TO 'lantern_app'@'localhost';`
const clerk = `CREATE USER 'lantern_reports'@'localhost'
  IDENTIFIED BY 'Green-stairs-4';

GRANT SELECT ON accounts TO 'lantern_reports'@'localhost';
GRANT SELECT ON payments TO 'lantern_reports'@'localhost';`
const less = "REVOKE INSERT, UPDATE, DELETE ON accounts\nFROM 'lantern_app'@'localhost';"

export const unit4: Unit = { title: 'Programs in the database', lessons: [
  { id: 'mysql-3-16', title: 'Your first procedure', summary: 'CREATE PROCEDURE and CALL', steps: chain(bank.seed, [
    read('A name for several statements', 'A **procedure** is a small program that lives in the database. You run it with `CALL`, and you can give it values, its **parameters**.\n\nThe app, the website and the person at the desk all call the same procedure. So a rule is written once, in one place.', `${latest}\n\nCALL latest_payments(1);`),
    gap('Complete the procedure that lists all accounts of one kind.', "___ //\nCREATE PROCEDURE accounts_of(IN p_kind VARCHAR(10))\nBEGIN\n  SELECT owner, balance\n  FROM accounts\n  WHERE kind = ___\n  ORDER BY id;\nEND //\nDELIMITER ;\n\n___ accounts_of('shop');", 'The two shops are listed. With `private`, the same procedure lists the people.', [
      [['DELIMITER', 'The body contains `;`, so the program needs another sign for the end.'], ['BEGIN', 'BEGIN belongs inside, after the name and the parameters.'], ['CREATE', 'CREATE comes on the next line. First, the sign must change.']],
      [['p_kind', 'The value that comes with the CALL.'], ["'p_kind'", 'In quotes, it is a text and not the parameter.'], ['@p_kind', 'With @, it is a variable of the connection. It is empty here.']],
      [['CALL', 'CALL runs a procedure.'], ['SELECT', 'SELECT is for functions. A procedure is called.'], ['RUN', 'MySQL does not know RUN.']] ]),
    { t: 'build', q: 'Create `find_payments` with two parameters: `p_account`, and `p_least` with 2 decimals. It shows `id` and `amount` of all payments of this account with at least this amount, sorted by `id`.', start: 'DELIMITER //\nCREATE PROCEDURE find_payments(\n  \n)\nBEGIN\n  \nEND //\nDELIMITER ;', solution: search, hint: 'Write the parameters as `IN name type`, with a comma between them, and use them in the WHERE.', done: 'The types matter. MySQL turned 35.5 into 35.50 before your query saw it.', checks: [
      check('It finds the right payments', 'We called it for account 1 with 35.50. The payments 1 and 12 fit, because 35.50 itself counts too.', 'CALL find_payments(1, 35.50)', but(search, 'amount >= p_least', 'amount > p_least')),
      check('It uses both parameters', 'We called it for account 7 with 0. There should be two payments, and only from this account.', 'CALL find_payments(7, 0)', but(search, 'account_id = p_account', 'account_id = 1')) ] },
    says('This parameter has the same name as a column. What does the procedure return for account 2?', `${shadow}\n\nCALL owner_of(2);`, [
      ['Mara Lindqvist, Idris Bello, Kite Repair Shop, Noor Rahimi, Tomas Vrba, Yara Costa, Blue Door Candles', 'Right. Inside a program, the parameter wins against the column. MySQL reads `2 = 2`, which is true for every row. There is no error, only a wrong result.'],
      ['Idris Bello', 'That was the plan. But both names mean the parameter, so the condition compares 2 with 2.'],
      ['Mara Lindqvist', 'Nothing here points at account 1. The condition is true for all rows.'] ]),
    { t: 'build', given: shadow, q: 'Repair `owner_of`. MySQL cannot change the body of a procedure, so drop it and create it again. Call the parameter `p_id`, and keep the rest.', start: 'DROP PROCEDURE owner_of;\n\nDELIMITER //\n\nDELIMITER ;', solution: owner, hint: 'Only the parameter gets a new name. In the WHERE, the column stands on the left and the parameter on the right.', done: 'Put `p_` before every parameter and `v_` before every variable. Then this mistake cannot happen.', checks: [
      check('One account, one owner', 'We called it for account 2, and only Idris Bello should come back.', 'CALL owner_of(2)', but(owner, 'WHERE id = p_id', 'WHERE p_id = p_id')),
      check('It works for others too', 'We called it for account 7.', 'CALL owner_of(7)', but(owner, 'WHERE id = p_id', 'WHERE id = 2')) ] },
    ask('You create a procedure that reads a table with a typing mistake: `paymnts`. When do you find out?', [
      ['When the procedure is called for the first time', 'Right. MySQL checks the grammar at CREATE, but it looks for the tables only when the procedure runs. So call every new procedure once.'],
      ['At once, because CREATE PROCEDURE checks the tables', 'The procedure is created without a word. The error 1146 comes later, with the first CALL.'],
      ['Never, because the procedure returns an empty list', 'A missing table is always an error, and never an empty list.'] ]),
    ask('Five programs write to the bank, in three languages. Why put the transfer into a procedure?', [
      ['There is one version of the rules, and nobody can leave out a step', 'Right. When the rule changes, you change one place. The price: this code lives in the database, so keep its script with your other code.'],
      ['A procedure is always faster than a query', 'The queries inside run as fast as before. You save some traffic between the program and the server, and no more.'],
      ['Procedures do not need transactions', 'They need them just as much. A procedure is not a transaction by itself.'] ]) ]) },

  { id: 'mysql-3-17', title: 'Variables and decisions', summary: 'DECLARE, SELECT ... INTO, OUT', steps: chain(bank.seed, [
    read('Remember a value', '`DECLARE` makes a variable that lives until `END`. All DECLARE lines stand at the **top** of the block, and a variable without a DEFAULT begins as NULL.\n\n`SELECT ... INTO` puts one row into variables, one value into each.', wrap(`CREATE PROCEDURE greet(IN p_id INT)
BEGIN
  DECLARE v_owner VARCHAR(60);
  DECLARE v_balance DECIMAL(12,2);

  SELECT owner, balance INTO v_owner, v_balance
  FROM accounts
  WHERE id = p_id;

  SELECT CONCAT(v_owner, ' has ', v_balance) AS line;
END`) + '\n\nCALL greet(2);'),
    says('There is no account 99. What does this procedure show?', wrap(`CREATE PROCEDURE show_balance(IN p_id INT)
BEGIN
  DECLARE v_balance DECIMAL(12,2) DEFAULT 7.00;

  SELECT balance INTO v_balance FROM accounts WHERE id = p_id;

  SELECT v_balance;
END`) + '\n\nCALL show_balance(99);', [
      ['7.00', 'Right. When no row comes back, the variable keeps its **old** value. Leave out the DEFAULT, and test for NULL after the SELECT.'],
      ['NULL', 'SELECT INTO writes only when it finds a row. Here the 7.00 stays.'],
      ['0.00', 'Nothing in this program writes a 0.'] ]),
    ask('And if `SELECT ... INTO` finds **several** rows?', [
      ['MySQL stops with error 1172', 'Right. `Result consisted of more than one row`. So search by a key, or use a total such as SUM or MAX.'],
      ['The variable gets the first row', 'MySQL does not guess which one you mean. It refuses.'],
      ['The variable gets a list', 'A variable holds one single value.'] ]),
    read('Give a value back', 'An `OUT` parameter goes the other way: the procedure fills it, and the caller reads it. The caller gives a variable with `@`.\n\nA variable with `@` belongs to your connection and needs no DECLARE. A declared one lives only inside its block. Do not mix them up in a program: another part may use the same `@name`.', wrap(`CREATE PROCEDURE count_accounts(IN p_kind VARCHAR(10), OUT p_number INT)
BEGIN
  SELECT COUNT(*) INTO p_number FROM accounts WHERE kind = p_kind;
END`) + "\n\nCALL count_accounts('shop', @shops);\n\nSELECT @shops;"),
    { t: 'build', q: 'Create `account_totals` with the parameter `p_account` and two OUT parameters. `p_in` is the sum of all amounts above 0, and `p_out` is the sum of all amounts below 0. Without payments, both are 0.', start: 'DELIMITER //\nCREATE PROCEDURE account_totals(\n  IN p_account INT,\n  \n)\nBEGIN\n  \nEND //\nDELIMITER ;', solution: totals, hint: '`SUM(IF(amount > 0, amount, 0))`, with IFNULL around it. One SELECT can fill both: `INTO p_in, p_out`.', done: 'One pass over the table for two answers.', checks: [
      check('Money in and money out', 'Account 1 has 535.50 in and -115.50 out.', 'CALL account_totals(1, @a, @b); SELECT @a, @b', but(totals, 'INTO p_in, p_out', 'INTO p_out, p_in')),
      check('An empty account has zeros', 'Account 6 has no payments. SUM gives NULL there, so use IFNULL.', 'CALL account_totals(6, @a, @b); SELECT @a, @b', but(totals, 'IFNULL(SUM(IF(amount > 0, amount, 0)), 0)', 'SUM(IF(amount > 0, amount, 0))')) ] },
    { t: 'build', q: "Create `customer_level` with `p_account` and the OUT parameter `p_level` (10 characters). Read the balance into a variable, and then decide:\n\nfrom 1000: `gold`, from 100: `silver`, below that: `basic`.\n\nIf the account does not exist, stop with your own error `No such account`.", start: 'DELIMITER //\nCREATE PROCEDURE customer_level(\n  \n)\nBEGIN\n  DECLARE v_balance DECIMAL(12,2);\n\nEND //\nDELIMITER ;', solution: level, hint: 'After the SELECT ... INTO, test `v_balance IS NULL` first. Then go from the highest level to the lowest.', done: 'Three tools in one program: a variable, a decision, and an error of your own.', checks: [
      check('Gold, silver and basic', 'Account 3 is gold, account 1 is silver, and account 4 is basic. Test the highest level first.', 'CALL customer_level(3, @a); CALL customer_level(1, @b); CALL customer_level(4, @c); SELECT @a, @b, @c', but(level, 'v_balance >= 100 THEN', 'v_balance >= 500 THEN')),
      check('The borders count', 'A balance of exactly 1000.00 is gold, and exactly 100.00 is silver.', 'UPDATE accounts SET balance = 1000 WHERE id = 3; UPDATE accounts SET balance = 100 WHERE id = 1; CALL customer_level(3, @a); CALL customer_level(1, @b); SELECT @a, @b', but(level, '>= 1000', '> 1000')),
      check('An unknown account is an error', 'We asked for account 99. It should stop with SIGNAL, and not give a level.', 'CALL customer_level(99, @a)', but(level, 'v_balance IS NULL', 'v_balance < 0'), '45000') ] },
    order('Put the parts of a block into the order that MySQL asks for.', 'Variables, then handlers, then the work. In another order, MySQL refuses to create the program.', [
      ['DELIMITER //\nCREATE PROCEDURE check_name(IN p_id INT)', 'The head, with its parameters.'],
      ['BEGIN\n  DECLARE v_owner VARCHAR(60);', 'Variables come first.'],
      ['  SELECT owner INTO v_owner FROM accounts WHERE id = p_id;', 'Then the statements. First, the variable gets its value.'],
      ["  SELECT IFNULL(v_owner, 'nobody') AS owner;", 'Now the variable can be shown.'],
      ['END //\nDELIMITER ;', 'The end sign, and back to normal.'],
      ['CALL check_name(5);', 'A program can be called only after it was created.'] ]) ]) },

  { id: 'mysql-3-18', title: 'When something goes wrong', summary: 'Handlers with ROLLBACK and RESIGNAL', steps: chain(bank.seed, [
    read('An open door', 'This transfer pays Tomas first, and then takes the money from Noor, who has too little. The error stops the procedure in the middle.\n\nNobody sent ROLLBACK. The transaction is still **open**, with 60.00 too much in it. If the program sends COMMIT later, for whatever reason, the wrong money is real.', `${plain}\n\nCALL move_money(4, 5, 60);`, { fails: true }),
    read('A handler closes it', '`DECLARE EXIT HANDLER FOR SQLEXCEPTION` says what to do after **any** error. EXIT means: leave the block afterwards.\n\n`ROLLBACK` undoes the half transfer. `RESIGNAL` passes the error on to the caller. A handler stands after the variables and before the statements.', `${safe}\n\nCALL move_money(1, 5, 60);\n\nSELECT id, balance FROM accounts WHERE id IN (1, 5);`),
    ask('Someone deletes the line `RESIGNAL;` from the handler. Then Noor tries to send 60.00, and only 12.00 are there. What does the app show?', [
      ['"Money sent", although nothing happened', 'Right. The ROLLBACK is correct, but the error is swallowed. For the app, a CALL without an error is a success. An error that nobody hears is the worst kind.'],
      ['Error 3819, as before', 'Only RESIGNAL passes the error on. Without it, the CALL ends in silence.'],
      ['The transfer is saved, because there is no error', 'ROLLBACK still runs, so no balance changed. That is why the message in the app is wrong.'] ]),
    gap('A procedure opens accounts. If the number is taken, it answers with a text, and not with an error.', wrap(`CREATE PROCEDURE open_account(IN p_id INT, IN p_owner VARCHAR(60))
BEGIN
  DECLARE ___ HANDLER FOR ___
    SELECT 'This number is taken' AS answer;

  INSERT INTO accounts VALUES (p_id, p_owner, 'private', 0);
  SELECT 'Welcome' AS answer;
END`) + "\n\nCALL open_account(3, 'Lena Fuchs');", 'The handler answers only for error 1062, and only here, where you know what it means. All other errors still reach the caller.', [
      [['EXIT', 'The handler answers, and the procedure ends.'], ['CONTINUE', 'Then the procedure goes on after the error and also says "Welcome".'], ['STOP', 'MySQL knows EXIT and CONTINUE.']],
      [['1062', 'The number for a duplicate key.'], ['1213', 'That is a deadlock. The duplicate key would still be an error.'], ['3819', 'That is a broken CHECK rule. The duplicate key would still be an error.']] ]),
    { t: 'build', q: 'Now you write `move_money(p_from, p_to, p_amount)`: take the amount from one account and add it to the other, in one transaction.\n\nAfter any error, undo everything and pass the error on.', start: 'DELIMITER //\nCREATE PROCEDURE move_money(\n  IN p_from INT, IN p_to INT, IN p_amount DECIMAL(12,2)\n)\nBEGIN\n  \nEND //\nDELIMITER ;', solution: safe, hint: 'First the handler with ROLLBACK and RESIGNAL, then START TRANSACTION, two updates and COMMIT.', done: 'This is the frame of every procedure that changes money. Learn it by heart.', checks: [
      check('A transfer works', 'We moved 60.00 from account 1 to account 5. They should have 360.00 and 320.00.', 'CALL move_money(1, 5, 60); SELECT id, balance FROM accounts ORDER BY id', but(safe, 'balance + p_amount WHERE id = p_to', 'balance + p_amount WHERE id = p_from')),
      check('It is final', 'After a ROLLBACK, the transfer was gone. End with COMMIT.', 'CALL move_money(1, 5, 60); ROLLBACK; SELECT id, balance FROM accounts ORDER BY id', but(safe, '\n  COMMIT;', '')),
      check('The caller hears about an error', 'Account 4 has 12.00 and sent 60.00. The error should come back to the caller, so end your handler with RESIGNAL.', 'CALL move_money(4, 5, 60)', but(safe, '\n    RESIGNAL;', ''), '23514'),
      check('An error leaves nothing open', 'After the error, half of the transfer was still in the open transaction, and a COMMIT saved it. Begin your handler with ROLLBACK.', "DELIMITER //\nCREATE PROCEDURE careless_app() BEGIN DECLARE CONTINUE HANDLER FOR SQLEXCEPTION SET @heard = 1; CALL move_money(4, 5, 60); COMMIT; END //\nDELIMITER ;\nCALL careless_app(); SELECT SUM(balance) FROM accounts", but(safe, '    ROLLBACK;\n', '')) ] },
    { t: 'build', q: "Write `pay_by_card(p_account, p_amount, p_reference)`:\n\n**1.** An amount of 0 or less stops with `The amount must be more than zero`.\n\n**2.** Take the money with one safe UPDATE. If no row was changed, stop with `Not enough money`.\n\n**3.** Add a row to `payments`: the time is `NOW()`, the amount is **negative**, and the kind is `card`.\n\nAll or nothing, and every error reaches the caller.", start: 'DELIMITER //\nCREATE PROCEDURE pay_by_card(\n  IN p_account INT,\n  IN p_amount DECIMAL(12,2),\n  IN p_reference VARCHAR(20)\n)\nBEGIN\n  \nEND //\nDELIMITER ;', solution: card, hint: 'Handler, first test, START TRANSACTION, UPDATE with `balance >= p_amount`, test `ROW_COUNT() = 0`, INSERT, COMMIT.', done: 'The balance and the list of payments can no longer drift apart. The app calls one line, and all your rules hold.', checks: [
      check('The balance goes down', 'Account 1 paid 20.00 and should have 400.00.', "CALL pay_by_card(1, 20, 'R-2020'); ROLLBACK; SELECT id, balance FROM accounts ORDER BY id", but(card, 'SET balance = balance - p_amount', 'SET balance = balance - 2 * p_amount')),
      check('The payment is on the list', 'There should be a new payment of account 1 with -20.00, the kind `card` and the reference.', "CALL pay_by_card(1, 20, 'R-2020'); SELECT account_id, amount, kind, reference FROM payments WHERE id > 15", but(card, '-p_amount,', 'p_amount,')),
      check('The last cent can be spent', 'Account 4 has 12.00 and pays 12.00. That is allowed, so use `>=`.', "CALL pay_by_card(4, 12, 'R-2020'); SELECT balance FROM accounts WHERE id = 4", but(card, 'balance >= p_amount', 'balance > p_amount')),
      check('Too little money is refused', 'Account 4 has 12.00 and paid 12.01. Test `ROW_COUNT()` directly after the UPDATE, and use SIGNAL.', "CALL pay_by_card(4, 12.01, 'R-2020')", but(card, 'ROW_COUNT() = 0', 'ROW_COUNT() = 5'), '45000'),
      check('A negative amount is refused', 'A payment of -50.00 would give the customer money. Refuse amounts of 0 or less.', "CALL pay_by_card(1, -50, 'R-2020')", but(card, 'p_amount <= 0', 'p_amount = 0'), '45000'),
      check('A refused payment leaves no trace', 'We sent a payment without a reference, so the INSERT failed after the UPDATE. The 5.00 were still gone. Begin your handler with ROLLBACK.', "DELIMITER //\nCREATE PROCEDURE careless_app() BEGIN DECLARE CONTINUE HANDLER FOR SQLEXCEPTION SET @heard = 1; CALL pay_by_card(1, 5, NULL); COMMIT; END //\nDELIMITER ;\nCALL careless_app(); SELECT balance FROM accounts WHERE id = 1", but(card, '    ROLLBACK;\n', '')) ] },
    ask('A deadlock (1213) hits your procedure. The handler sends ROLLBACK and RESIGNAL. Who tries again?', [
      ['The program that called it, with the same CALL', 'Right. It hears the error, waits a moment and calls again. That is one more reason never to swallow an error.'],
      ['MySQL repeats the CALL by itself', 'MySQL undoes the transaction and reports it. It never repeats anything for you.'],
      ['Nobody, because the ROLLBACK already repaired it', 'ROLLBACK cleaned up, but the customer still wants to pay.'] ]) ]) },

  { id: 'mysql-3-19', title: 'Functions of your own', summary: 'One value back, inside any query', steps: chain(bank.seed, [
    read('A function gives one value', 'A procedure is called alone. A **function** gives back one value with `RETURN`, and you use it inside a query, like ROUND or UPPER.\n\n`RETURNS` names the type. `DETERMINISTIC` promises: the same input always gives the same answer.', `CREATE FUNCTION with_unit(p_amount DECIMAL(12,2))
RETURNS VARCHAR(30)
DETERMINISTIC
RETURN CONCAT(FORMAT(p_amount, 2), ' EUR');

SELECT owner, with_unit(balance) AS balance
FROM accounts ORDER BY id LIMIT 3;`),
    ask('You leave out `DETERMINISTIC`, and a normal MySQL 8 server refuses the function with error **1418**. Why?', [
      ['The server keeps a log of all changes, and wants to know what the function does', 'Right. The log is used for copies and backups. Say `DETERMINISTIC`, `NO SQL`, or `READS SQL DATA` when the function reads tables. Tell the truth, because MySQL does not check it.'],
      ['Without this word, the function has no return type', 'The type comes from RETURNS. This word is about something else.'],
      ['The function would run only once', 'It can run as often as you like. The server only asks for one of the three descriptions.'] ]),
    { t: 'build', q: 'A payment abroad costs 1.5 percent, but at least 0.50 and at most 10.00. Create the function `fee_for(p_amount)` with 2 decimals in and out. Round the fee to cents.', start: 'DELIMITER //\nCREATE FUNCTION fee_for(p_amount DECIMAL(12,2))\nRETURNS DECIMAL(12,2)\nDETERMINISTIC\nBEGIN\n  \nEND //\nDELIMITER ;', solution: fee, hint: 'Calculate `p_amount * 0.015` into a variable. Then use IF for the two borders, and RETURN.', done: '`GREATEST(0.50, LEAST(10, ...))` would do it in one line. Both are fine. Choose the one that your team reads faster.', checks: [
      check('1.5 percent in the middle', 'For 100.00 the fee is 1.50, and for 250.50 it is 3.76.', 'SELECT fee_for(100), fee_for(250.50)', but(fee, '0.015', '0.15')),
      check('At least 0.50', 'For 10.00, 1.5 percent would be 0.15. The fee is 0.50.', 'SELECT fee_for(10), fee_for(0)', but(fee, 'RETURN 0.50', 'RETURN 0.05')),
      check('At most 10.00', 'For 5000.00, 1.5 percent would be 75.00. The fee is 10.00.', 'SELECT fee_for(5000)', but(fee, 'v_fee > 10 THEN', 'v_fee > 100 THEN')) ] },
    says('How many rows does this query return?', `${fee}\n\nSELECT COUNT(*) FROM accounts\nWHERE fee_for(balance) = 0.50;`, [
      ['2', 'Right. Noor has 12.00 and Yara 0.00. Both are below the smallest fee.'],
      ['1', 'Yara has 0.00, and her fee is also raised to 0.50.'],
      ['3', 'For Idris, 1.5 percent of 85.50 is 1.28. That is above the smallest fee.'] ]),
    { t: 'build', q: 'Create the function `booked_balance(p_account)`. It gives the sum of all payments of this account, with 2 decimals, and 0 when there are none. It reads a table, so describe it honestly.', start: 'DELIMITER //\nCREATE FUNCTION booked_balance(p_account INT)\n\n\nEND //\nDELIMITER ;', solution: booked, hint: '`READS SQL DATA`, a variable, `SELECT IFNULL(SUM(amount), 0) INTO ...`, and RETURN.', done: 'Now `WHERE balance <> booked_balance(id)` finds every account with a wrong balance.', checks: [
      check('It adds up the payments', 'Account 1 has 420.00 and account 7 has 742.80.', 'SELECT booked_balance(1), booked_balance(7)', but(booked, 'SUM(amount)', 'MAX(amount)')),
      check('No payments means 0', 'Account 6 has no payments. The sum is NULL, so use IFNULL.', 'SELECT booked_balance(6)', but(booked, 'IFNULL(SUM(amount), 0)', 'SUM(amount)')),
      check('It works inside a query', 'Nobody has a wrong balance here, so the count is 0.', 'SELECT COUNT(*) FROM accounts WHERE balance <> booked_balance(id)', but(booked, 'WHERE account_id = p_account', 'WHERE account_id = p_account AND account_id <> 3')) ] },
    write('A query such as `SELECT id, booked_balance(id) FROM accounts;` runs one search in `payments` for **each** account. Get the same numbers with a join that reads the payments once: `id` and `booked`, sorted by `id`. An account without payments has 0.', { solution: 'SELECT a.id, IFNULL(SUM(p.amount), 0) AS booked\nFROM accounts a\nLEFT JOIN payments p ON p.account_id = a.id\nGROUP BY a.id\nORDER BY a.id;', ordered: true, names: true, hint: 'LEFT JOIN, one group for each account, and IFNULL around the sum.', done: 'Functions that read tables are fine for one row, and slow for thousands.', mistakes: [
      [/^(?!.*left join)/i, 'A plain JOIN loses the account without payments. Use LEFT JOIN from `accounts`.', 'SELECT a.id, SUM(p.amount) AS booked FROM accounts a JOIN payments p ON p.account_id = a.id GROUP BY a.id ORDER BY a.id;'],
      [/^(?!.*(ifnull|coalesce))/i, 'An account without payments has NULL here. Use IFNULL to show 0.', 'SELECT a.id, SUM(p.amount) AS booked FROM accounts a LEFT JOIN payments p ON p.account_id = a.id GROUP BY a.id ORDER BY a.id;'] ] }),
    { t: 'match', q: 'Procedure, function or trigger?', rows: [
      { label: 'Move money between two accounts', answer: 'a procedure', why: 'It changes several tables and uses a transaction. A function cannot start or end one.' },
      { label: 'Work out a fee inside a SELECT', answer: 'a function', why: 'It gives back one value for each row.' },
      { label: 'Write down every change of a balance', answer: 'a trigger', why: 'It must happen each time, and nobody has to think of it.' },
      { label: 'Show the balances of one kind of account', answer: 'a view', why: 'It is only a saved query. You know views from the course before this one.' } ], bank: ['a procedure', 'a function', 'a trigger', 'a view'], done: 'Start with the question "who starts it?": a person, a query, or a change.' } ]) },

  { id: 'mysql-3-20', title: 'Who may do what', summary: 'An app that can only call your procedure', steps: chain(`${bank.seed}\n${safe}`, [
    read('Do not give the app the keys', 'Many apps connect as `root`, who may do everything. If the app has a security hole, a stranger may do everything too.\n\nCreate a user for each program. The name has two parts: who, and from where. `localhost` is the same computer. A new user has almost no rights: `USAGE` means "may log in".', `${user}\n\nSHOW GRANTS FOR 'lantern_app'@'localhost';`),
    { t: 'build', q: "The procedure `move_money` from the last lessons is there. Create the user `'lantern_app'@'localhost'` with the password `Quiet-river-7`. Give this user the right to **execute** this procedure, and nothing else.", start: user.replace(" IDENTIFIED BY 'Quiet-river-7';", '\n  '), solution: app, hint: '`IDENTIFIED BY` for the password. Then `GRANT EXECUTE ON PROCEDURE ... TO ...`.', done: 'The app can move money by your rules, and in no other way. We tried it on a real server: the CALL worked, and an UPDATE by the same user was refused with error 1142.', checks: [
      check('Execute, and nothing else', 'We looked at `SHOW GRANTS`. There should be EXECUTE on the procedure `move_money`, and no right on any table.', "SHOW GRANTS FOR 'lantern_app'@'localhost'", `${app}\nGRANT UPDATE ON accounts TO 'lantern_app'@'localhost';`) ] },
    ask('The app may not touch the table `accounts`. Why can it still move money with `CALL move_money(...)`?', [
      ['A procedure works with the rights of the person who created it', 'Right. This is called `SQL SECURITY DEFINER`, and it is the normal setting. The procedure is like a counter in a bank: you can ask for things, but you cannot go into the vault.'],
      ['EXECUTE includes all rights on all tables', 'EXECUTE only allows the CALL. A direct UPDATE is refused.'],
      ['MySQL does not check rights inside a transaction', 'It checks every statement. Here it checks the rights of the creator.'] ]),
    { t: 'build', q: "The office needs a user for reports. Create `'lantern_reports'@'localhost'` with the password `Green-stairs-4`. This user may only **read** the tables `accounts` and `payments`.", start: '', solution: clerk, hint: 'The right to read is called SELECT. Write one GRANT for each table.', done: 'A mistake in a report can now be wrong, but it can never change money.', checks: [
      check('Read two tables, and no more', '`SHOW GRANTS` should list SELECT on `accounts` and on `payments`.', "SHOW GRANTS FOR 'lantern_reports'@'localhost'", but(clerk, 'GRANT SELECT ON payments', 'GRANT SELECT, INSERT ON payments')) ] },
    { t: 'build', given: "GRANT SELECT, INSERT, UPDATE, DELETE ON accounts\nTO 'lantern_app'@'localhost';", q: "To find a bug, someone gave `'lantern_app'@'localhost'` four rights on `accounts`: SELECT, INSERT, UPDATE and DELETE. Take back everything that can **change** the table. Reading may stay.", start: '', solution: less, hint: '`REVOKE ... ON ... FROM ...`, with the three rights in one list.', done: 'Rights that were given "for a moment" are the ones that stay for years. Look at `SHOW GRANTS` from time to time.', checks: [
      check('The app can only read the table', '`SHOW GRANTS` should show SELECT on `accounts` and EXECUTE on `move_money`.', "SHOW GRANTS FOR 'lantern_app'@'localhost'", but(less, 'INSERT, UPDATE, DELETE', 'INSERT, UPDATE')) ] },
    ask('What does `GRANT ALL ON *.* TO ...` give?', [
      ['Nearly every right, on every database of the server', 'Right. That is a second administrator. For an app, name the database and the rights that it really needs.'],
      ['All rights on the tables of this database', 'That would be `ON your_database.*`. The first star stands for every database.'],
      ['The right to read everything', 'Reading is SELECT. ALL also contains DROP, which removes whole tables.'] ]),
    read('What our practice cannot show', 'Your practice database has only one connection, so you cannot log in as another user here. It checks your statements and keeps the list of rights.\n\nAt home, open a second window with `mysql -u lantern_app -p your_database` and try an UPDATE. You will see: `UPDATE command denied to user`.', `${user}\n\nGRANT SELECT ON accounts TO 'lantern_app'@'localhost';\n\nSHOW GRANTS FOR 'lantern_app'@'localhost';`) ]) },
] }
