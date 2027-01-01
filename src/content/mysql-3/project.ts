import { chain } from '../chain.ts'
import { ask, check, read, write } from '../make.ts'
import type { Lesson } from '../types.ts'
import { but, night } from './data.ts'

const summed = 'CREATE INDEX by_account_amount ON payments (account_id, amount);'
const once = 'DELETE FROM payments WHERE id = 16;\n\nCREATE UNIQUE INDEX one_reference ON payments (reference);'
const undo = `START TRANSACTION;

SELECT balance FROM accounts WHERE id = 3 FOR UPDATE;

DELETE FROM payments WHERE id = 16;

UPDATE accounts SET balance = balance - 110.25 WHERE id = 3;

COMMIT;

SELECT balance FROM accounts WHERE id = 3;`

export const project: Lesson = { id: 'mysql-3-project', title: 'After a bad night', summary: 'Seven real questions, little help', project: true, steps: chain(night.seed, [
  read('The numbers do not fit', 'It is Monday morning. In the night, the server of Lantern was very busy. One program was started twice, and another one still writes balances that it calculated itself.\n\nFind the damage, repair it, and make sure that it does not come back. The tables are `accounts` and `payments`, as before. The balance of an account should always be the sum of its payments.', 'SELECT * FROM payments ORDER BY id DESC LIMIT 4;', { db: 'night' }),
  write('Each payment has its own `reference`. Which references are in the table more than once? Show `reference` and how often it is there, as `times`.', { db: 'night', solution: 'SELECT reference, COUNT(*) AS times\nFROM payments\nGROUP BY reference\nHAVING COUNT(*) > 1;', names: true, hint: 'Group by the reference, and keep the groups with more than one row.', done: 'R-2011 is there twice: 110.25 for the Kite Repair Shop, once in the afternoon and once just before midnight.', mistakes: [
    [/group by reference ?;?$/i, 'This lists every reference. Keep only the groups with more than one row, with HAVING.', 'SELECT reference, COUNT(*) AS times FROM payments GROUP BY reference;'],
    [/group by .*,/i, 'The two rows differ in the id and the time. Group by the reference alone.', 'SELECT reference, COUNT(*) AS times FROM payments GROUP BY reference, booked_at HAVING COUNT(*) > 1;'] ] }),
  write('For which accounts is the balance **not** the sum of the payments? Show `owner`, `balance` and the sum as `booked`. An account without payments counts as 0.', { db: 'night', solution: 'SELECT a.owner, a.balance, IFNULL(SUM(p.amount), 0) AS booked\nFROM accounts a\nLEFT JOIN payments p ON p.account_id = a.id\nGROUP BY a.id\nHAVING a.balance <> IFNULL(SUM(p.amount), 0);', names: true, hint: 'LEFT JOIN, one group for each account, and HAVING compares the balance with the sum.', done: 'Tomas has 40.00 too much: a lost update. Yara got 25.00, but it never reached the balance. The double payment does not show here, because it is in both places.', mistakes: [
    [/^(?!.*having)/i, 'This shows every account. Keep those where the two numbers differ, with HAVING.', 'SELECT a.owner, a.balance, IFNULL(SUM(p.amount), 0) AS booked FROM accounts a LEFT JOIN payments p ON p.account_id = a.id GROUP BY a.id;'] ] }),
  write('Undo the double payment of account **3**. In one transaction: lock the account, delete the **second** row with R-2011 (payment **16**), take 110.25 from the balance, and commit. Then show the `balance` of account 3.', { db: 'night', solution: undo, hint: 'SELECT ... FOR UPDATE, DELETE, UPDATE, COMMIT, and the final SELECT.', done: '1310.25 is right again. In your final project, you will not delete a wrong payment. You will book a second one that reverses it, so that the story stays complete.', must: [{ has: /for update.*(delete|update accounts)/i, why: 'The balance is right. But a payment could arrive while you repair, so lock the account first, with `FOR UPDATE`.' }, { has: /delete from payments/i, why: 'The balance is right, but the double payment is still in the list. Delete payment 16 in the same transaction.' }, { has: /commit/i, why: 'Without COMMIT, the repair is lost when the connection ends.' }], mistakes: [
    [/delete from payments where reference/i, 'Both rows have this reference, so the real payment would be gone too. Delete by the id.', "START TRANSACTION; SELECT balance FROM accounts WHERE id = 3 FOR UPDATE; DELETE FROM payments WHERE reference = 'R-2011'; UPDATE accounts SET balance = balance - 220.50 WHERE id = 3; COMMIT; SELECT balance FROM accounts WHERE id = 3;"] ] }),
  write('Now repair all balances at once. Set each `balance` to the sum of the payments of its account, and 0 when there are none. Then show `id` and `balance` of all accounts, sorted by `id`.', { db: 'night', solution: 'UPDATE accounts a\nLEFT JOIN (SELECT account_id, SUM(amount) AS booked\n           FROM payments\n           GROUP BY account_id) p ON p.account_id = a.id\nSET a.balance = IFNULL(p.booked, 0);\n\nSELECT id, balance FROM accounts ORDER BY id;', ordered: true, hint: 'Join a derived table with the sums, and use IFNULL for accounts without payments.', done: 'Tomas has 260.00 and Yara 25.00. The payments are the truth, and the balance is only a sum that you keep ready. The next units make sure that both stay together.', mistakes: [
    [/balance ?\+/i, 'This adds the payments on top of the old balance. Replace the old balance: `SET a.balance = IFNULL(p.booked, 0)`.', 'UPDATE accounts a LEFT JOIN (SELECT account_id, SUM(amount) AS booked FROM payments GROUP BY account_id) p ON p.account_id = a.id SET a.balance = a.balance + IFNULL(p.booked, 0); SELECT id, balance FROM accounts ORDER BY id;'] ] }),
  { t: 'build', q: 'The query for this check adds up `amount` for each `account_id`, over the whole table, every night. Create an index `by_account_amount` that already holds both columns, so that MySQL never has to open the rows.', start: '', solution: summed, hint: 'The column of GROUP BY comes first, then the one that is added up.', done: 'All payments of an account stand together in the index, with their amounts next to them.', checks: [
    check('The index covers the query', '`SHOW INDEX FROM payments` should list `by_account_amount` with `account_id` first and `amount` second.', 'SHOW INDEX FROM payments', but(summed, '(account_id, amount)', '(amount, account_id)')) ] },
  { t: 'build', q: 'Stop double payments for good. Your repair ran on another copy, so delete payment **16** here too. Then create a **unique** index `one_reference` on `reference`.', start: '', solution: once, hint: 'First the DELETE. As long as the double row is there, MySQL refuses the unique index.', done: 'The next program that is started twice gets error 1062, and no money.', checks: [
    check('The double payment is gone', 'Payment 16 should be gone, and payment 11 should still be there.', "SELECT id FROM payments WHERE reference = 'R-2011'", but(once, 'id = 16', 'id = 11')),
    check('A reference is used once', 'We booked R-2009 a second time, and it was accepted. Use `CREATE UNIQUE INDEX`.', "INSERT INTO payments (account_id, booked_at, amount, kind, reference) VALUES (2, '2025-10-13 08:00:00', 80, 'transfer', 'R-2009')", but(once, 'UNIQUE INDEX', 'INDEX'), '23505'),
    check('The index has the right name', '`SHOW INDEX FROM payments` should list `one_reference`.', 'SHOW INDEX FROM payments', but(once, 'one_reference', 'reference_once')) ] },
  ask('In the error log, you find this message 40 times, always from the transfer program. What do you tell the programmer?', [
    ['Lock both accounts in the order of their ids, and repeat the transfer after this error', 'Right. The fixed order makes deadlocks rare, and the repeat handles the few that are left.'],
    ['Set the lock timeout to one hour', 'This is not about waiting. MySQL found a circle, and no amount of time resolves a circle.'],
    ['Run the transfers without a transaction', 'Then there are no deadlocks, and half transfers instead. That is far worse.'],
    ['Ignore the message, because the other transaction worked', 'One worked, and this one was undone. A customer pressed "send", and the money never arrived.'] ], { code: 'ERROR 1213 (40001): Deadlock found when trying to get lock;\ntry restarting transaction' }) ]) }
