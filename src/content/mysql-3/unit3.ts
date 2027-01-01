import { chain } from '../chain.ts'
import { ask, check, gap, read, says } from '../make.ts'
import type { Unit } from '../types.ts'
import { bank, but } from './data.ts'

/** Most lessons of this unit start with an empty table for the history. */
const log = `CREATE TABLE balance_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_id INT NOT NULL,
  old_balance DECIMAL(12,2) NOT NULL,
  new_balance DECIMAL(12,2) NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
const first = `CREATE TRIGGER remember_balance
AFTER UPDATE ON accounts
FOR EACH ROW
INSERT INTO balance_log (account_id, old_balance, new_balance)
VALUES (OLD.id, OLD.balance, NEW.balance);`
const removed = `CREATE TABLE removed_payments (
  payment_id INT PRIMARY KEY,
  account_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  removed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`
const keepRemoved = `CREATE TRIGGER keep_removed
AFTER DELETE ON payments
FOR EACH ROW
INSERT INTO removed_payments (payment_id, account_id, amount)
VALUES (OLD.id, OLD.account_id, OLD.amount);`
const careful = `DELIMITER //
CREATE TRIGGER remember_balance
AFTER UPDATE ON accounts
FOR EACH ROW
BEGIN
  IF NEW.balance <> OLD.balance THEN
    INSERT INTO balance_log (account_id, old_balance, new_balance)
    VALUES (OLD.id, OLD.balance, NEW.balance);
  END IF;
END //
DELIMITER ;`
const news = `CREATE TABLE messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_id INT NOT NULL,
  body VARCHAR(80) NOT NULL
);`
const tell = `DELIMITER //
CREATE TRIGGER tell_customer
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
  IF NEW.amount >= 1000 THEN
    INSERT INTO messages (account_id, body)
    VALUES (NEW.account_id, 'A large amount arrived');
  ELSEIF NEW.amount <= -200 THEN
    INSERT INTO messages (account_id, body)
    VALUES (NEW.account_id, 'Was this payment really you?');
  END IF;
END //
DELIMITER ;`
const noChange = `DELIMITER //
CREATE TRIGGER payments_stay
BEFORE UPDATE ON payments
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Payments are never changed';
END //

CREATE TRIGGER payments_are_kept
BEFORE DELETE ON payments
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Payments are never deleted';
END //
DELIMITER ;`
const clean = `CREATE TRIGGER clean_reference
BEFORE INSERT ON payments
FOR EACH ROW
SET NEW.reference = UPPER(TRIM(NEW.reference));`
const limit = `DELIMITER //
CREATE TRIGGER card_limit
BEFORE INSERT ON payments
FOR EACH ROW
BEGIN
  IF NEW.kind = 'card' AND NEW.amount < -500
     AND (SELECT kind FROM accounts WHERE id = NEW.account_id) = 'private' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Card payments stop at 500.00';
  END IF;
END //
DELIMITER ;`
const stamped = `ALTER TABLE accounts ADD COLUMN changes INT NOT NULL DEFAULT 0;`
const wrongCount = `CREATE TRIGGER count_changes
AFTER UPDATE ON accounts
FOR EACH ROW
UPDATE accounts SET changes = changes + 1 WHERE id = NEW.id;`
const count = `DROP TRIGGER count_changes;

CREATE TRIGGER count_changes
BEFORE UPDATE ON accounts
FOR EACH ROW
SET NEW.changes = OLD.changes + 1;`

export const unit3: Unit = { title: 'Rules that run by themselves', lessons: [
  { id: 'mysql-3-12', title: 'Your first trigger', summary: 'A history that nobody can forget', steps: chain(bank.seed, [
    read('Something that always happens', 'Who changed this balance, and what was it before? A program can write that down, but one day a program forgets it.\n\nA **trigger** is a statement that MySQL runs by itself when rows change. `OLD` is the row before the change, and `NEW` is the row after it. No program can go around it.', `${log}\n\n${first}\n\nUPDATE accounts SET balance = 400 WHERE id = 1;\n\nSELECT account_id, old_balance, new_balance FROM balance_log;`),
    { t: 'match', q: 'A trigger belongs to one table and one kind of change. Which rows can it see?', rows: [
      { label: 'INSERT', answer: 'only NEW', why: 'There was no row before.' },
      { label: 'UPDATE', answer: 'OLD and NEW', why: 'You can compare the two, column by column.' },
      { label: 'DELETE', answer: 'only OLD', why: 'After it, there is no row any more.' } ], bank: ['only NEW', 'OLD and NEW', 'only OLD'], done: 'If you use the wrong one, MySQL refuses the trigger with error 1363.' },
    gap('Each new payment should be written into a small list for the night shift.', "CREATE TABLE night_list (payment_id INT, amount DECIMAL(12,2));\n\nCREATE TRIGGER note_payment\nAFTER ___ ON payments\nFOR EACH ___\nINSERT INTO night_list VALUES (___.id, NEW.amount);\n\nINSERT INTO payments (account_id, booked_at, amount, kind, reference)\nVALUES (6, '2025-10-13 23:10:00', 90, 'deposit', 'R-2016');\n\nSELECT * FROM night_list;", 'Payment 16 is on the list. AFTER INSERT is important here: only then does the new id exist.', [
      [['INSERT', 'A new payment is a new row.'], ['UPDATE', 'Then new payments would not be noted, and only changed ones.'], ['DELETE', 'Then only removed payments would be noted.']],
      [['ROW', 'MySQL runs it once for each row.'], ['TABLE', 'MySQL knows only FOR EACH ROW.'], ['STATEMENT', 'Some databases have this. MySQL does not.']],
      [['NEW', 'The new row has the id.'], ['OLD', 'An INSERT has no old row.'], ['payments', 'Inside a trigger, the row is called NEW, not like the table.']] ]),
    says('This UPDATE changes four accounts. How many lines does the history get?', `${log}\n\n${first}\n\nUPDATE accounts SET balance = balance + 1\nWHERE id <= 4;\n\nSELECT COUNT(*) FROM balance_log;`, [
      ['4', 'Right. FOR EACH ROW means once for each row, not once for each statement.'],
      ['1', 'It is one statement, but the trigger runs for each of its rows.'],
      ['7', 'Only the four rows of the WHERE were changed. The trigger does not run for the others.'] ]),
    { t: 'build', given: log, q: 'The table `balance_log` is there: `account_id`, `old_balance`, `new_balance`, and a time that fills in by itself.\n\nCreate the trigger `remember_balance`. After each UPDATE on `accounts`, it writes one line with the id of the account and both balances.', start: 'CREATE TRIGGER remember_balance\n', solution: first, hint: 'AFTER UPDATE ON accounts, FOR EACH ROW, and then an INSERT with OLD and NEW.', done: 'The history is written in the same transaction as the change. If the change is undone, its line is undone too.', checks: [
      check('A change is remembered', 'We changed the balance of account 2 from 85.50 to 100.00. The log should have one line with both numbers, the old one first.', 'UPDATE accounts SET balance = 100 WHERE id = 2; SELECT account_id, old_balance, new_balance FROM balance_log', but(first, 'OLD.balance, NEW.balance', 'NEW.balance, OLD.balance')),
      check('Each row gets its own line', 'We changed two accounts with one UPDATE. The log should have two lines.', 'UPDATE accounts SET balance = balance + 10 WHERE id IN (3, 7); SELECT account_id, old_balance, new_balance FROM balance_log ORDER BY account_id', but(first, 'OLD.id', '2')) ] },
    { t: 'build', given: removed, q: 'Sometimes a test payment is deleted. Create the trigger `keep_removed`: after a DELETE on `payments`, it copies the id, the account and the amount into `removed_payments`. The time fills in by itself.', start: 'CREATE TRIGGER keep_removed\n', solution: keepRemoved, hint: 'After a DELETE there is only OLD. Name the three columns after INSERT INTO.', done: 'The row is gone from the list, and there is still a trace of it.', checks: [
      check('A deleted payment leaves a trace', 'We deleted the payments 6 and 13. Both should be in `removed_payments`, with their account and amount.', 'DELETE FROM payments WHERE id IN (6, 13); SELECT payment_id, account_id, amount FROM removed_payments ORDER BY payment_id', but(keepRemoved, 'OLD.account_id, OLD.amount', 'OLD.account_id, 0')),
      check('Other rows stay out of it', 'Nothing was deleted, so nothing should be copied.', "UPDATE payments SET kind = 'fee' WHERE id = 6; SELECT COUNT(*) FROM removed_payments", `${keepRemoved}\nCREATE TRIGGER also_changed AFTER UPDATE ON payments FOR EACH ROW INSERT INTO removed_payments (payment_id, account_id, amount) VALUES (OLD.id, OLD.account_id, OLD.amount);`) ] },
    ask('A transfer changes a balance, the trigger writes a line, and then the transfer is rolled back. What is in the history?', [
      ['Nothing about this transfer', 'Right. The work of a trigger belongs to the same transaction. So the history tells only what really happened.'],
      ['One line with the change that was undone', 'The line was written, and ROLLBACK removed it together with the change.'],
      ['Two lines, one for the change and one for the undo', 'ROLLBACK is not an UPDATE. It does not start any trigger.'] ]) ]) },

  { id: 'mysql-3-13', title: 'A trigger with several steps', summary: 'BEGIN, END, IF, and the DELIMITER', steps: chain(bank.seed, [
    read('Where does the statement end?', 'Several statements go between `BEGIN` and `END`, and each ends with `;`. But the mysql program sends everything up to the first `;` to the server, and would cut your trigger in two.\n\nSo you tell it: "from now on, a statement ends with `//`". At the end, you change it back.', `${log}\n\n${careful}\n\nUPDATE accounts SET owner = 'Mara Berg' WHERE id = 1;\nUPDATE accounts SET balance = 300 WHERE id = 1;\n\nSELECT account_id, old_balance, new_balance FROM balance_log;`),
    ask('To whom does the word `DELIMITER` speak?', [
      ['To the mysql program, which reads your file', 'Right. The server never sees it, and it is not SQL. If a PHP or Python program sends a trigger, it sends it as one text and needs no DELIMITER. With it, the server answers with error 1064.'],
      ['To the MySQL server', 'We sent it to the server, and it answered with a syntax error. The program in front of the server understands it.'],
      ['To the trigger', 'The trigger never sees it. Its own statements still end with `;`.'] ]),
    says('Look at the IF. Which changes are written down?', `${log}\n\n${careful}\n\nUPDATE accounts SET balance = 12 WHERE id = 4;\nUPDATE accounts SET balance = 15 WHERE id = 4;\nUPDATE accounts SET owner = 'Noor R.' WHERE id = 4;\n\nSELECT COUNT(*) FROM balance_log;`, [
      ['1', 'Right. Noor had 12.00 already, and the last update changes only the name. Without the IF, there would be three lines.'],
      ['2', 'The first update sets the balance to the same 12.00. It is not a change, and the IF skips it.'],
      ['3', 'The trigger runs three times. But the INSERT inside waits for a different balance.'] ]),
    { t: 'build', given: log, q: 'This trigger is right, but nobody told the mysql program where it ends. Repair the script. Use `//` as the sign, and change it back at the end.', start: careful.replace('DELIMITER //\n', '').replace('END //\nDELIMITER ;', 'END;'), solution: careful, hint: 'Three places: `DELIMITER //` before CREATE, `END //`, and `DELIMITER ;` on the last line.', done: 'You will see this frame around every longer trigger, function and procedure.', checks: [
      check('A new balance is remembered', 'We changed a balance. The log should have one line.', 'UPDATE accounts SET balance = 50 WHERE id = 4; SELECT account_id, old_balance, new_balance FROM balance_log', but(careful, 'NEW.balance <> OLD.balance', 'NEW.balance < 0')),
      check('Other changes are not', 'We changed only a name, and the log got a line. Keep the IF around the INSERT.', "UPDATE accounts SET owner = 'Noor R.' WHERE id = 4; SELECT COUNT(*) FROM balance_log", but(careful, 'NEW.balance <> OLD.balance', '1 = 1')) ] },
    read('More than one way', '`IF ... THEN ... ELSEIF ... THEN ... ELSE ... END IF;` works as you know it from other languages. MySQL takes the first condition that is true. Watch the details: `ELSEIF` is one word, and `END IF` is two.\n\nBe careful with NULL. `NEW.phone <> OLD.phone` is not true when one of them is NULL. The operator `<=>` also compares NULL, so `NOT (NEW.phone <=> OLD.phone)` means "really different".', 'SELECT NULL <> 5 AS usual, NOT (NULL <=> 5) AS safe;'),
    { t: 'build', given: news, q: "The app tells people about special payments. Create the trigger `tell_customer` for each new payment. It writes into `messages` (`account_id`, `body`):\n\n**1.** For an amount of 1000 or more: `A large amount arrived`\n\n**2.** For an amount of -200 or less: `Was this payment really you?`\n\nFor all others, it writes nothing.", start: 'DELIMITER //\nCREATE TRIGGER tell_customer\n\nBEGIN\n  \nEND //\nDELIMITER ;', solution: tell, hint: 'AFTER INSERT ON payments, FOR EACH ROW, and IF ... ELSEIF ... END IF; with an INSERT in each part.', done: 'The payment program knows nothing about messages, and it still sends them.', checks: [
      check('A large amount is announced', 'Exactly 1000.00 arrived for account 7. There should be one message, with this text.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (7, '2025-10-14 08:00:00', 1000, 'deposit', 'R-2018'); SELECT account_id, body FROM messages", but(tell, '>= 1000', '> 1000')),
      check('A large payment is questioned', 'Account 1 paid exactly 200.00, which is an amount of -200.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 08:00:00', -200, 'card', 'R-2018'); SELECT account_id, body FROM messages", but(tell, '<= -200', '< -200')),
      check('Normal payments are quiet', 'We booked 15.00 and -15.00, and there should be no message.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 08:00:00', 15, 'refund', 'R-2018'), (1, '2025-10-14 08:01:00', -15, 'card', 'R-2019'); SELECT COUNT(*) FROM messages", but(tell, 'ELSEIF NEW.amount <= -200 THEN', 'ELSE')) ] },
    ask('Your script ends with `END //`, and the line `DELIMITER ;` is missing. What happens to the statements that you add below?', [
      ['They are not cut at `;`, because the program still looks for `//`', 'Right. The mysql program collects them until it finds `//`. Our practice database stops and tells you, so that you get used to the last line.'],
      ['Nothing, because DELIMITER counts only for one trigger', 'It counts until you change it, or until you close the program.'],
      ['The server restarts with the old sign', 'The server knows nothing about it. The mysql program keeps the setting.'] ]) ]) },

  { id: 'mysql-3-14', title: 'A trigger that says no', summary: 'SIGNAL, and changing NEW', steps: chain(bank.seed, [
    read('Refuse with your own words', "`SIGNAL SQLSTATE '45000'` stops the statement with an error. `45000` is the code for errors that you invent yourself, and `MESSAGE_TEXT` is what the program sees, with the number **1644**.\n\nUse it in a `BEFORE` trigger. Then the row is refused before anything is written.", "DELIMITER //\nCREATE TRIGGER no_zero\nBEFORE INSERT ON payments\nFOR EACH ROW\nBEGIN\n  IF NEW.amount = 0 THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'A payment cannot be zero';\n  END IF;\nEND //\nDELIMITER ;\n\nINSERT INTO payments (account_id, booked_at, amount, kind, reference)\nVALUES (1, '2025-10-14 10:00:00', 0, 'card', 'R-2018');", { fails: true }),
    ask('An INSERT brings five payments at once, and the fourth one is zero. What is saved?', [
      ['None of the five', 'Right. One statement is saved as a whole or not at all, and the error stopped it.'],
      ['The first three', 'They were written for a moment, and then undone together with the statement.'],
      ['All except the fourth', 'The trigger does not skip a row. It stops the whole statement.'] ]),
    { t: 'build', given: "CREATE TRIGGER no_zero\nBEFORE INSERT ON payments\nFOR EACH ROW\nSET NEW.amount = IF(NEW.amount = 0, NULL, NEW.amount);", q: 'Someone made the trigger `no_zero` to keep payments of 0 out. The rule needs only the row itself, so a CHECK is better. Drop the trigger, and add the CHECK `not_zero` to `payments` with ALTER TABLE.', start: '', solution: 'DROP TRIGGER no_zero;\n\nALTER TABLE payments\nADD CONSTRAINT not_zero CHECK (amount <> 0);', hint: '`ALTER TABLE payments ADD CONSTRAINT name CHECK (...)`.', done: 'A CHECK is one line that everyone finds, it also covers UPDATE, and MySQL tests the rows that are there already. Use the smaller tool.', checks: [
      check('A new payment of 0 is refused', 'We added a payment of 0. The CHECK should stop it.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 10:00:00', 0, 'card', 'R-2018')", 'DROP TRIGGER no_zero;', '23514'),
      check('A change to 0 is refused too', 'We changed a payment to 0, and it worked.', 'UPDATE payments SET amount = 0 WHERE id = 1', 'DROP TRIGGER no_zero;\nALTER TABLE payments ADD CONSTRAINT not_zero CHECK (amount <> 0 OR id < 16);', '23514') ] },
    { t: 'build', q: 'A CHECK cannot stop a change or a DELETE. Create two triggers on `payments`:\n\n`payments_stay` refuses every UPDATE with the message `Payments are never changed`.\n\n`payments_are_kept` refuses every DELETE with `Payments are never deleted`.', start: 'DELIMITER //\nCREATE TRIGGER payments_stay\n\n\nDELIMITER ;', solution: noChange, hint: 'Both are BEFORE triggers. One belongs to UPDATE, the other to DELETE. A SIGNAL without an IF always says no.', done: 'A list where you can only add is called **append-only**. Banks correct a mistake with a second payment that goes the other way.', checks: [
      check('A payment cannot be changed', 'We changed the amount of payment 1, and it worked. Add a BEFORE UPDATE trigger with SIGNAL.', 'UPDATE payments SET amount = 5 WHERE id = 1', but(noChange, 'BEFORE UPDATE', 'BEFORE INSERT'), '45000'),
      check('A payment cannot be deleted', 'We deleted payment 1, and it worked. Add a BEFORE DELETE trigger with SIGNAL.', 'DELETE FROM payments WHERE id = 1', noChange.replace(/\nCREATE TRIGGER payments_are_kept[\s\S]*\/\/\n/, ''), '45000'),
      check('New payments still work', 'We added a payment, and it was refused.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 10:00:00', 5, 'refund', 'R-2018'); SELECT COUNT(*) FROM payments", noChange.replace('DELIMITER ;', "CREATE TRIGGER no_more BEFORE INSERT ON payments FOR EACH ROW SIGNAL SQLSTATE '45000' //\nDELIMITER ;")) ] },
    read('Change the row before it is saved', 'A BEFORE trigger can also **change** the new row with `SET NEW.column = ...`. That is good for small repairs, such as spaces that nobody wanted.\n\nIt works only in BEFORE triggers. After the row is saved, it is too late, and MySQL refuses the trigger with error 1362.', "CREATE TRIGGER tidy_owner\nBEFORE INSERT ON accounts\nFOR EACH ROW\nSET NEW.owner = TRIM(NEW.owner);\n\nINSERT INTO accounts VALUES (8, '  Lena Fuchs ', 'private', 0);\n\nSELECT CONCAT('[', owner, ']') AS owner\nFROM accounts WHERE id = 8;"),
    { t: 'build', q: 'References come from many programs: some in small letters, some with spaces around them. Create the trigger `clean_reference`. Before each INSERT into `payments`, it removes the spaces and writes the reference in capital letters.', start: 'CREATE TRIGGER clean_reference\n', solution: clean, hint: '`SET NEW.reference = ...`, with UPPER and TRIM around the old value of `NEW.reference`.', done: 'One statement, so you need no BEGIN and no DELIMITER.', checks: [
      check('Letters and spaces are repaired', 'We saved `  r-2018 `, and it should become `R-2018`.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 10:00:00', 5, 'refund', '  r-2018 '); SELECT CONCAT('[', reference, ']') FROM payments WHERE account_id = 1 AND amount = 5", but(clean, 'UPPER(TRIM(NEW.reference))', 'TRIM(NEW.reference)')) ] },
    { t: 'build', q: "A rule that looks into another table is a real job for a trigger. Create `card_limit`: a new payment of the kind `card` with an amount below -500 is refused with `Card payments stop at 500.00`, but only when the account is `private`.", start: 'DELIMITER //\nCREATE TRIGGER card_limit\n\nBEGIN\n  IF\n  END IF;\nEND //\nDELIMITER ;', solution: limit, hint: "Three conditions with AND. The last one is a subquery: `(SELECT kind FROM accounts WHERE id = NEW.account_id) = 'private'`.", done: 'Now no program can forget the limit, not even the one that somebody writes next year.', checks: [
      check('A private card stops at 500', 'Account 1 is private and paid 500.01 by card. That should be refused.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 10:00:00', -500.01, 'card', 'R-2018')", but(limit, "'private'", "'shop'"), '45000'),
      check('Exactly 500 is fine', 'A card payment of 500.00 was refused. The limit is below -500.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 10:00:00', -500, 'card', 'R-2018'); SELECT COUNT(*) FROM payments", but(limit, '< -500', '<= -500')),
      check('Shops may pay more', 'The Kite Repair Shop paid 900.00 by card. Look up the kind of the account.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (3, '2025-10-14 10:00:00', -900, 'card', 'R-2018'); SELECT COUNT(*) FROM payments", but(limit, "\n     AND (SELECT kind FROM accounts WHERE id = NEW.account_id) = 'private'", '')),
      check('Transfers have no card limit', 'A transfer of 900.00 was refused. The rule is only for the kind `card`.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (1, '2025-10-14 10:00:00', -900, 'transfer', 'R-2018'); SELECT COUNT(*) FROM payments", but(limit, "NEW.kind = 'card' AND ", '')) ] } ]) },

  { id: 'mysql-3-15', title: 'What triggers hide', summary: 'Limits, surprises, and when to use none', steps: chain(bank.seed, [
    read('Not the table that is in use', "Each account should count its own changes. This trigger looks right, and MySQL even creates it. But when you change an account, you get error **1442**.\n\nThe UPDATE is still working on `accounts`, so the trigger may not change this table. The cure: change `NEW` in a BEFORE trigger.", `${stamped}\n\n${wrongCount}\n\nUPDATE accounts SET balance = 1 WHERE id = 6;`, { fails: true }),
    { t: 'build', given: `${stamped}\n${wrongCount}`, q: 'Repair it. The trigger `count_changes` from the example exists, and it stops every UPDATE. Remove it, and create it again so that it works: `changes` goes up by 1 with each UPDATE of the row.', start: 'DROP TRIGGER count_changes;\n\n', solution: count, hint: 'BEFORE UPDATE, and `SET NEW.changes = ...` with the old number plus 1.', done: 'MySQL has no command to change a trigger. You drop it and create it again.', checks: [
      check('Two changes are counted', 'We changed account 6 two times, and `changes` should be 2.', 'UPDATE accounts SET balance = 1 WHERE id = 6; UPDATE accounts SET balance = 2 WHERE id = 6; SELECT id, balance, changes FROM accounts WHERE id = 6', but(count, 'OLD.changes + 1', '1')),
      check('Nobody can write a wrong number', 'A program wrote 99 into `changes`. Start from `OLD.changes`, and not from the new value.', 'UPDATE accounts SET changes = 99 WHERE id = 6; SELECT changes FROM accounts WHERE id = 6', but(count, 'OLD.changes + 1', 'NEW.changes + 1')) ] },
    ask('`payments` points at `accounts` with ON DELETE CASCADE, and `payments` has an AFTER DELETE trigger. You delete an account. What happens?', [
      ['Its payments are deleted, but the trigger does not run', 'Right. MySQL does not run triggers for rows that a foreign key changes. We tried it, and the history stayed empty. So a CASCADE makes holes in a history.'],
      ['Its payments are deleted, and the trigger runs for each', 'Many people expect this, and in PostgreSQL it is so. In MySQL, it is not.'],
      ['MySQL refuses the DELETE because of the trigger', 'There is no error. That is why the hole in the history is so hard to notice.'] ]),
    says('TRUNCATE empties a table. The table has an AFTER DELETE trigger. What does the copy have?', `CREATE TABLE test_payments (id INT PRIMARY KEY);\nCREATE TABLE removed (id INT);\nINSERT INTO test_payments VALUES (1), (2), (3);\n\nCREATE TRIGGER keep_removed AFTER DELETE ON test_payments\nFOR EACH ROW INSERT INTO removed VALUES (OLD.id);\n\nTRUNCATE TABLE test_payments;\n\nSELECT COUNT(*) FROM removed;`, [
      ['0', 'Right. TRUNCATE throws away the whole table and makes a new one. It deletes no single rows, so no trigger runs.'],
      ['3', 'DELETE would do that. TRUNCATE does not look at the rows.'],
      ['1', 'The trigger would run for each row, and here it does not run at all.'] ]),
    read('Work that nobody sees', 'Triggers are part of the statement that starts them. An import of a million rows runs a million triggers. If a trigger fails, the statement fails, and the message speaks about a table that the programmer never touched.\n\nSo keep them few, short and well known. On a real server, `SHOW TRIGGERS;` lists them. Ask for that list before you search for a strange bug.', `${log}\n\n${first}\n\nDROP TRIGGER remember_balance;\nUPDATE accounts SET balance = 1 WHERE id = 6;\n\nSELECT COUNT(*) AS lines_after_drop FROM balance_log;`),
    { t: 'match', q: 'Which tool fits which rule?', rows: [
      { label: 'A balance is never below 0', answer: 'CHECK', why: 'It needs one column of one row.' },
      { label: 'A card number is used only once', answer: 'UNIQUE', why: 'It compares all rows, and it is safe when two connections write at the same time. A trigger that searches first is not.' },
      { label: 'A payment belongs to a real account', answer: 'FOREIGN KEY', why: 'It also stops you from deleting an account that is in use.' },
      { label: 'A payment is never changed', answer: 'a BEFORE trigger', why: 'No other rule can compare "before" with "after".' } ], bank: ['CHECK', 'UNIQUE', 'FOREIGN KEY', 'a BEFORE trigger'], done: 'Take the first tool that can do it. Triggers come last.' },
    ask('A trigger should make sure that a customer has only one open loan. It counts the open loans first, and refuses when there is one. Two requests come at the same moment. What can happen?', [
      ['Both count 0, and both loans are saved', 'Right. Neither sees the row of the other before it is saved. A UNIQUE index has no such gap.'],
      ['The second one always waits for the first', 'Plain reading does not wait. Both triggers read at once and see no loan.'],
      ['MySQL never runs a trigger twice at once', 'Each connection runs its own triggers, at the same time as the others.'] ]) ]) },
] }
