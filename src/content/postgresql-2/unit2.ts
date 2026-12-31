import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const both = `SELECT m.id, m.credits, SUM(l.change) AS logged
FROM members m
JOIN credit_log l ON l.member_id = m.id`
const topUp = `BEGIN;

UPDATE members SET credits = credits + 20 WHERE id = 1;

INSERT INTO credit_log (member_id, change, reason)
VALUES (1, 20, 'Top-up');

COMMIT;
`
const gift = `BEGIN;

UPDATE members SET credits = credits - 10 WHERE id = 4;
UPDATE members SET credits = credits + 10 WHERE id = 3;

INSERT INTO credit_log (member_id, change, reason) VALUES
  (4, -10, 'Gift'),
  (3, 10, 'Gift');

COMMIT;
`
const state = `SELECT
  (SELECT SUM(credits) FROM members WHERE plan = 'Flex') AS flex_credits,
  (SELECT COUNT(*) FROM bookings) AS bookings;`
const roof = `SELECT name, credits_per_hour, open FROM rooms ORDER BY id;`

export const unit2: Unit = { title: 'All or nothing', lessons: [
  { id: 'postgresql-2-4', title: 'Transactions at work', summary: 'Two changes that belong together', steps: [
    read('The balance and the log', 'When a member spends credits, two tables change: the balance in `members` goes down, and `credit_log` gets a line that says why.\n\nIf only one of them happens, the numbers disagree, and nobody knows which is right. A **transaction** ties them together. `BEGIN` starts it, and `COMMIT` makes everything final at once.', `BEGIN;

UPDATE members SET credits = credits - 4 WHERE id = 2;

INSERT INTO credit_log (member_id, change, reason)
VALUES (2, -4, 'Extra hour');

COMMIT;

${both}
WHERE m.id = 2
GROUP BY m.id;`),
    ask('The power fails after the UPDATE and before COMMIT. What is in the database after the restart?', [
      ['The old balance, and no new line in the log', 'Right. Without COMMIT, nothing of the transaction counts. The two tables still agree.'],
      ['The new balance, but no line in the log', 'That is exactly what a transaction prevents. It is all or nothing.'],
      ['It depends on how fast the disk was', 'PostgreSQL gives a promise here, whatever the hardware does: before COMMIT, nothing is final.'] ]),
    ask('You changed a balance inside a transaction and have not committed yet. What does a colleague see at the same moment?', [
      ['The old balance', 'Right. Unfinished work is visible only to you. After COMMIT, everyone sees the new one.'],
      ['The new balance', 'PostgreSQL never shows other people work that is not committed.'],
      ['An error, because the row is busy', 'Reading is never blocked by a normal change. Your colleague reads the last final version.'] ]),
    read('Look before you commit', 'A transaction is also a rehearsal. Change something, check the result, and then choose `COMMIT` or `ROLLBACK`.\n\nIn the usual tools, each statement **outside** BEGIN is final at once. This practice editor sends your whole text as one piece, so write BEGIN first. A ROLLBACK here also undoes what stands above BEGIN.', `BEGIN;

UPDATE rooms SET credits_per_hour = credits_per_hour + 1;

SELECT name, credits_per_hour FROM rooms ORDER BY id;

ROLLBACK;`),
    says('All members together have 142 credits. What does this return?', `BEGIN;
UPDATE members SET credits = 0;
ROLLBACK;

SELECT SUM(credits) FROM members;`, [
      ['142', 'Right. The WHERE was forgotten, but ROLLBACK took everything back.'],
      ['0', 'That would be the result after COMMIT.'],
      ['NULL', 'The rows are still there with their old values, so there is something to add up.'] ]),
    order('Sofia (4) gives 5 credits to Marisol (1). First take, then give, and show both at the end.', 'If anything fails in between, no credit is lost and none appears from nowhere.', [
      ['BEGIN;', 'The transaction must be open before the first change.'],
      ['UPDATE members SET credits = credits - 5 WHERE id = 4;', 'First take the credits from Sofia.'],
      ['UPDATE members SET credits = credits + 5 WHERE id = 1;', 'Then give them to Marisol.'],
      ['COMMIT;', 'Both changes are done, so make them final.'],
      ['SELECT id, credits FROM members WHERE id IN (1, 4) ORDER BY id;', 'Look at the result last.'] ]),
    write('Marisol (member **1**) buys 20 credits. In one transaction, raise the balance and add a line to `credit_log` with the reason `Top-up`. The query at the end shows both numbers.', { start: `\n\n${both}\nWHERE m.id = 1\nGROUP BY m.id;`, solution: `${topUp}\n${both}\nWHERE m.id = 1\nGROUP BY m.id;`, hint: 'BEGIN, an UPDATE with `credits = credits + 20`, an INSERT of `member_id`, `change` and `reason`, then COMMIT.', done: 'Both say 60. The balance and its history agree.', must: [{ has: /begin|start transaction/i, why: 'The numbers agree, but there is a moment when only one of them is saved. Put BEGIN in front of the first change.' }, { has: /commit/i, why: 'The transaction is never finished. Without COMMIT, a real server throws the work away when you disconnect.' }], mistakes: [
      [/credits = 20\b/i, 'That sets the balance to 20. Add to the old value: `credits = credits + 20`.', topUp.replace('credits = credits + 20', 'credits = 20') + `${both} WHERE m.id = 1 GROUP BY m.id;`],
      [/^(?!.*insert)/i, 'The balance moved, but the log does not know why. Add a row to `credit_log` as well.', `BEGIN; UPDATE members SET credits = credits + 20 WHERE id = 1; COMMIT; ${both} WHERE m.id = 1 GROUP BY m.id;`] ] }),
    write('Sofia (**4**) gives 10 credits to Kenji (**3**). Change both balances and write two lines into `credit_log` with the reason `Gift`: one of -10 and one of 10. All in one transaction.', { start: `\n\n${both}\nWHERE m.id IN (3, 4)\nGROUP BY m.id\nORDER BY m.id;`, solution: `${gift}\n${both}\nWHERE m.id IN (3, 4)\nGROUP BY m.id\nORDER BY m.id;`, hint: 'Four changes between BEGIN and COMMIT: two UPDATEs, and an INSERT with two rows.', done: 'Four changes, and the outside world sees only one: before, and after.', must: [{ has: /begin|start transaction/i, why: 'The numbers are right, but they are saved one by one. Start with BEGIN.' }, { has: /commit/i, why: 'End the transaction with COMMIT, or nothing is final.' }], mistakes: [
      [/^(?!.*gift.*gift)/i, 'Each member needs a line in the log: -10 for Sofia and 10 for Kenji.', gift.replace(",\n  (3, 10, 'Gift')", '') + `${both} WHERE m.id IN (3, 4) GROUP BY m.id ORDER BY m.id;`] ] }) ] },

  { id: 'postgresql-2-5', title: 'When a step fails', summary: 'Errors, savepoints and undo', steps: [
    read('One error undoes everything', 'Inside a transaction, one failing statement spoils the whole of it. Here room 99 does not exist, so the credits taken before are given back too.\n\nIn a tool such as `psql`, every later command then answers: "current transaction is aborted, commands ignored until end of transaction block". You have to send `ROLLBACK` before you can go on.', `BEGIN;
UPDATE members SET credits = credits - 2 WHERE id = 2;

INSERT INTO bookings (room_id, member_id, day, start_hour, hours)
VALUES (99, 2, '2025-10-10', 9, 1);
COMMIT;`, { fails: true }),
    ask('The INSERT below fails, because room 99 does not exist. The program still sends COMMIT. What is saved?', [
      ['Nothing', 'Right. A transaction with an error can only be undone. PostgreSQL answers this COMMIT with the word ROLLBACK, and many people overlook that word.'],
      ['The UPDATE, but not the INSERT', 'Then the member would have paid for nothing. PostgreSQL does not keep half a transaction.'],
      ['Both, because COMMIT was sent', 'COMMIT cannot save a transaction that already failed.'] ], { code: "BEGIN;\nUPDATE members SET credits = credits - 2 WHERE id = 2;\nINSERT INTO bookings (room_id, member_id, day, start_hour, hours)\nVALUES (99, 2, '2025-10-10', 9, 1);\nCOMMIT;" }),
    ask('Your screen is full of "current transaction is aborted, commands ignored until end of transaction block". What do you do?', [
      ['Send ROLLBACK, and look for the first error above', 'Right. This message is only an echo. The real reason is the first error, often many lines higher.'],
      ['Send the last command again', 'It is ignored again, and so is every other command, until ROLLBACK.'],
      ['Restart the database server', 'The server is fine. Only your own transaction is stuck.'] ]),
    read('A savepoint is a bookmark', 'Sometimes you want to undo only the last part. `SAVEPOINT name` sets a bookmark, and `ROLLBACK TO name` goes back to it.\n\nWhat came before the bookmark is kept, and the transaction stays open. You still need COMMIT.', `BEGIN;
UPDATE rooms SET credits_per_hour = 7 WHERE id = 5;

SAVEPOINT price_done;
DELETE FROM credit_log;
ROLLBACK TO price_done;

COMMIT;

SELECT (SELECT credits_per_hour FROM rooms WHERE id = 5) AS price,
  (SELECT COUNT(*) FROM credit_log) AS log_lines;`),
    says('Andre, member 2, has 12 credits. What does this return?', `BEGIN;
UPDATE members SET credits = credits + 10 WHERE id = 2;
SAVEPOINT a;
UPDATE members SET credits = credits + 100 WHERE id = 2;
ROLLBACK TO a;
UPDATE members SET credits = credits + 1 WHERE id = 2;
COMMIT;

SELECT credits FROM members WHERE id = 2;`, [
      ['23', 'Right. 12 plus 10 is kept, the 100 is undone, and then 1 is added.'],
      ['13', 'The 10 was added before the savepoint, so it stays.'],
      ['123', 'The 100 was added after the savepoint, and ROLLBACK TO removed it.'],
      ['12', 'A full ROLLBACK would give 12. ROLLBACK TO only goes back to the bookmark.'] ]),
    gap('Try to remove the cancelled bookings, then change your mind about only that step.', `BEGIN;
UPDATE members SET plan = 'Flex' WHERE id = 7;

___ before_delete;
DELETE FROM bookings WHERE status = 'cancelled';
ROLLBACK ___ before_delete;

___;

SELECT COUNT(*) FROM bookings;`, 'The new plan is saved, and all 12 bookings are still there.', [
      [['SAVEPOINT', 'It sets the bookmark.'], ['BEGIN', 'BEGIN starts a transaction, and one is already open.'], ['SAVE', 'The word is SAVEPOINT.']],
      [['TO', 'It goes back to the bookmark and no further.'], ['AT', 'It is written ROLLBACK TO.'], ['AND', 'ROLLBACK AND CHAIN exists, but it undoes the whole transaction.']],
      [['COMMIT', 'The transaction is still open, so finish it.'], ['ROLLBACK', 'That would undo the new plan too.'], ['STOP', 'SQL has no STOP.']] ]),
    write('In one transaction: give every **Flex** member 5 extra credits, and set a savepoint `bonus_done`. Then delete the cancelled bookings, and undo only that delete. Finish so that the bonus is saved.', { start: `BEGIN;\n\n\n\n${state}`, solution: `BEGIN;

UPDATE members SET credits = credits + 5 WHERE plan = 'Flex';
SAVEPOINT bonus_done;

DELETE FROM bookings WHERE status = 'cancelled';
ROLLBACK TO bonus_done;

COMMIT;

${state}`, hint: 'The order is: UPDATE, SAVEPOINT, DELETE, ROLLBACK TO, COMMIT.', done: '45 credits for the Flex members, and all 12 bookings. Large scripts use savepoints around a step that may fail.', must: [{ has: /rollback to/i, why: 'The numbers are right, but the delete never happened. Do it, and undo it with `ROLLBACK TO bonus_done`.' }, { has: /commit/i, why: 'The transaction is still open. Without COMMIT, the bonus is lost.' }], mistakes: [
      [/rollback ?;/i, 'A plain ROLLBACK ends the transaction and undoes the bonus too. Go back only to the bookmark: `ROLLBACK TO bonus_done`.', `BEGIN; UPDATE members SET credits = credits + 5 WHERE plan = 'Flex'; SAVEPOINT bonus_done; DELETE FROM bookings WHERE status = 'cancelled'; ROLLBACK; ${state}`],
      [/credits \+ 5 ?;/i, 'This gives 5 credits to everyone. Only members with the plan `Flex` get the bonus.', `BEGIN; UPDATE members SET credits = credits + 5; SAVEPOINT bonus_done; DELETE FROM bookings WHERE status = 'cancelled'; ROLLBACK TO bonus_done; COMMIT; SELECT SUM(credits) AS flex_credits, 12 AS bookings FROM members;`] ] }),
    fix('This should raise the Rooftop price to 7 and undo the mistake that closed every room. But all rooms are still closed at the end. Move one line.', { start: `BEGIN;
UPDATE rooms SET credits_per_hour = 7 WHERE id = 5;
UPDATE rooms SET open = false;
SAVEPOINT before_closing;
ROLLBACK TO before_closing;
COMMIT;

${roof}`, solution: `BEGIN;
UPDATE rooms SET credits_per_hour = 7 WHERE id = 5;
SAVEPOINT before_closing;
UPDATE rooms SET open = false;
ROLLBACK TO before_closing;
COMMIT;

${roof}`, ordered: true, hint: 'A bookmark only helps if it is set before the part that goes wrong.', done: 'Set the savepoint **before** the risky step. After it is too late.', must: [{ has: /rollback to/i, why: 'The rooms look right. Do it with the savepoint, so the mistake is really undone.' }], mistakes: [
      [/begin ?; ?savepoint/i, 'Now the new price is undone as well. The savepoint belongs between the two updates.', `BEGIN; SAVEPOINT before_closing; UPDATE rooms SET credits_per_hour = 7 WHERE id = 5; UPDATE rooms SET open = false; ROLLBACK TO before_closing; COMMIT; ${roof}`] ] }) ] },

  { id: 'postgresql-2-6', title: 'Changes that use another table', summary: 'UPDATE FROM, DELETE USING, INSERT SELECT', steps: [
    read('UPDATE with a join', 'Often the new value, or the rule for which rows to change, sits in another table. Add it with `FROM`, and connect the two in `WHERE`, as in a join.\n\nThe Narra room is being painted, so its coming bookings are cancelled. RETURNING may show columns of both tables.', `UPDATE bookings b
SET status = 'cancelled'
FROM rooms r
WHERE r.id = b.room_id
  AND r.name = 'Narra'
  AND b.status = 'booked'
RETURNING b.id, r.name, b.day;`),
    says('There are 12 bookings, and 4 of them are in the Narra room. The line that connects the tables is missing. What is counted?', `UPDATE bookings b
SET status = 'cancelled'
FROM rooms r
WHERE r.name = 'Narra';

SELECT COUNT(*) FROM bookings WHERE status = 'cancelled';`, [
      ['12', 'Right. The condition only says that a room called Narra exists. That is true for every booking, so all of them are cancelled.'],
      ['4', 'For that, the WHERE needs `r.id = b.room_id`. Without it, no booking is tied to its room.'],
      ['0', 'PostgreSQL does not guess the connection, and it does not complain. It changes every row.'] ]),
    fix('The bank sent a file, now in `paid_top_ups`. This should add the credits of the line for Hana, but it gives them to **everyone**. Fix it.', { db: 'desk', start: `UPDATE members m
SET credits = m.credits + t.credits
FROM paid_top_ups t
WHERE t.email = 'hana@example.com'
RETURNING m.name, m.credits;`, solution: `UPDATE members m
SET credits = m.credits + t.credits
FROM paid_top_ups t
WHERE t.email = m.email
  AND t.email = 'hana@example.com'
RETURNING m.name, m.credits;`, hint: 'Which column do both tables share?', done: 'Hana goes from 18 to 30. Write the connecting line first, before any other condition.' }),
    read('Two lines for one member', 'Look at `paid_top_ups`: Andre paid twice, 10 and 5. An UPDATE changes each row **once**. If several lines match it, PostgreSQL uses only one of them, and you cannot say which. No error, and money is missing.\n\nAdd the lines up first. A query in brackets after `FROM`, with a short name, works like a small table: here `t`, with one row per email.', `UPDATE members m
SET credits = m.credits + t.credits
FROM (
  SELECT email, SUM(credits) AS credits
  FROM paid_top_ups
  GROUP BY email
) t
WHERE t.email = m.email AND m.id = 2
RETURNING m.name, m.credits;`, { db: 'desk' }),
    write('Now add the **whole file**: every member gets the sum of their lines in `paid_top_ups`. Return `name` and the new `credits`.', { db: 'desk', solution: `UPDATE members m
SET credits = m.credits + t.credits
FROM (
  SELECT email, SUM(credits) AS credits
  FROM paid_top_ups
  GROUP BY email
) t
WHERE t.email = m.email
RETURNING m.name, m.credits;`, names: true, hint: 'The same as the example, for all members. Sum per email inside FROM, then connect by email.', done: 'Three members, and Andre has 27. But the file has four different emails. One line, for `kenjo@example.com`, found nobody and was skipped without a word.', mistakes: [
      [/^(?!.*sum ?\()/i, 'Andre has two lines, but only one of them was used. Add up the lines per email first, in a subquery with SUM and GROUP BY.', 'UPDATE members m SET credits = m.credits + t.credits FROM paid_top_ups t WHERE t.email = m.email RETURNING m.name, m.credits;'],
      [/set credits = t\.credits/i, 'This replaces the balance. Add to it: `m.credits + t.credits`.', 'UPDATE members m SET credits = t.credits FROM (SELECT email, SUM(credits) AS credits FROM paid_top_ups GROUP BY email) t WHERE t.email = m.email RETURNING m.name, m.credits;'] ] }),
    read('Insert a whole result', '`INSERT ... SELECT` stores what a query returns. No VALUES, and no copying by hand.\n\nAlways name the columns, because values are matched by position, not by name.', `INSERT INTO credit_log (member_id, change, reason)
SELECT id, 2, 'Birthday month'
FROM members
WHERE plan = 'Flex'
RETURNING member_id, change, reason;`),
    write('The file also belongs in the log. Insert one line into `credit_log` for each line of `paid_top_ups` that has a known member, with the reason `Top-up`. Return `member_id` and `change`.', { db: 'desk', solution: `INSERT INTO credit_log (member_id, change, reason)
SELECT m.id, t.credits, 'Top-up'
FROM paid_top_ups t
JOIN members m ON m.email = t.email
RETURNING member_id, change;`, names: true, hint: 'The SELECT joins the file with `members` by email, to get the id.', done: 'Four lines. Here Andre has two, and that is right: they were two payments.', mistakes: [
      [/values/i, 'VALUES is for rows you type. Here the rows come from a query, so write SELECT in its place.', "INSERT INTO credit_log (member_id, change, reason) VALUES (2, 10, 'Top-up') RETURNING member_id, change;"],
      [/left join/i, 'With LEFT JOIN, the unknown email stays in the result with an empty `member_id`, and the log refuses it. Use a plain JOIN.', "INSERT INTO credit_log (member_id, change, reason) SELECT m.id, t.credits, 'Top-up' FROM paid_top_ups t LEFT JOIN members m ON m.email = t.email RETURNING member_id, change;"] ] }),
    write('For DELETE, the word is `USING`: `DELETE FROM a USING b WHERE ...`. The Team members move to another building. Delete the bookings with the status `booked` that belong to **Team** members, and return their `id`.', { solution: `DELETE FROM bookings b
USING members m
WHERE m.id = b.member_id
  AND m.plan = 'Team'
  AND b.status = 'booked'
RETURNING b.id;`, hint: 'Three conditions: the connection, the plan, and the status.', done: 'Two bookings, 8 and 12. Run the same conditions as a SELECT first, and you know what a DELETE will take.', mistakes: [
      [/^(?!.*(member_id|\bin ?\())/i, 'The tables are not connected, so every booked row is deleted. Add `m.id = b.member_id`.', "DELETE FROM bookings b USING members m WHERE m.plan = 'Team' AND b.status = 'booked' RETURNING b.id;"],
      [/^(?!.*booked')/i, 'Old bookings are gone too, and with them the history. Delete only those with the status `booked`.', "DELETE FROM bookings b USING members m WHERE m.id = b.member_id AND m.plan = 'Team' RETURNING b.id;"] ] }) ] },

  { id: 'postgresql-2-7', title: 'One statement, several changes', summary: 'RETURNING inside WITH', steps: [
    read('Pass changed rows on', '`WITH name AS ( ... )` gives a step a name. The rest of the statement can use that name like a table, and it is gone afterwards.\n\nIf the step is a DELETE or UPDATE with `RETURNING`, it hands its rows on. Here the cancelled bookings move to `old_bookings`. They cannot get lost on the way, because one statement is always all or nothing.', `WITH gone AS (
  DELETE FROM bookings
  WHERE status = 'cancelled'
  RETURNING *
)
INSERT INTO old_bookings
SELECT * FROM gone
RETURNING id, day, status;`, { db: 'desk' }),
    ask('In that statement, the INSERT fails because one id is already in `old_bookings`. What happened to the DELETE?', [
      ['It is undone', 'Right. It is one statement, so either all of it counts or none of it. You do not even need BEGIN here.'],
      ['The rows are gone from both tables', 'That would be a disaster, and PostgreSQL does not allow it. The whole statement is undone.'],
      ['The rows without a problem were moved', 'A statement never succeeds for a part of its rows.'] ]),
    gap('Move the finished bookings of Sofia, member 4.', `WITH gone AS (
  DELETE FROM bookings
  WHERE member_id = 4 AND status = 'done'
  ___ *
)
INSERT INTO old_bookings
SELECT * FROM ___;

SELECT COUNT(*) FROM old_bookings;`, 'Deleted here, saved there, in one step.', [
      [['RETURNING', 'Without it, the step has no rows to pass on.'], ['SELECT', 'A DELETE gives rows back with RETURNING.'], ['OUTPUT', 'That is how SQL Server says it.']],
      [['gone', 'The rows that the first step deleted.'], ['bookings', 'That would copy the bookings that are still there.'], ['members', 'Its columns do not fit into `old_bookings`.']] ], { db: 'desk' }),
    read('Every step sees the same moment', 'All parts of one statement look at the data **as it was before it started**. A later step does not see the changed table. It only sees what RETURNING hands over.\n\nKenji has 0 credits here. The step says 5, while the table still says 0. After the statement, both say 5.', `WITH paid AS (
  UPDATE members SET credits = credits + 5
  WHERE id = 3
  RETURNING credits
)
SELECT
  (SELECT credits FROM paid) AS from_the_step,
  (SELECT credits FROM members WHERE id = 3) AS from_the_table;`),
    fix('This moves every coming booking of member 2 forward by one day and should show the **new** dates. It shows the old ones. Fix it.', { start: `WITH moved AS (
  UPDATE bookings SET day = day + 1
  WHERE member_id = 2 AND status = 'booked'
  RETURNING id, day
)
SELECT b.id, b.day
FROM bookings b
WHERE b.member_id = 2 AND b.status = 'booked';`, solution: `WITH moved AS (
  UPDATE bookings SET day = day + 1
  WHERE member_id = 2 AND status = 'booked'
  RETURNING id, day
)
SELECT id, day FROM moved;`, hint: 'Where do the changed rows come from: the table, or the step?', done: 'The data was changed correctly before, too. Only the report was one step behind, and that is a hard bug to find.' }),
    write('Andre (member **2**) prints for **3** credits. In **one statement**, take them from the balance and write a line into `credit_log` with the change -3 and the reason `Printing`. Return `member_id`, `change` and `reason`.', { solution: `WITH paid AS (
  UPDATE members SET credits = credits - 3
  WHERE id = 2
  RETURNING id
)
INSERT INTO credit_log (member_id, change, reason)
SELECT id, -3, 'Printing' FROM paid
RETURNING member_id, change, reason;`, names: true, hint: 'The UPDATE goes into the step and returns the id. The INSERT selects from the step.', done: 'Balance and log in one statement. No BEGIN, and no moment in between.', must: [{ has: /with[\s\S]*update[\s\S]*insert/i, why: 'The line in the log is right. Now take the credits in the same statement: an UPDATE inside `WITH paid AS (...)`.' }], mistakes: [
      [/set credits = -? ?3/i, 'That sets the balance to a fixed number. Subtract from the old value: `credits - 3`.', "WITH paid AS (UPDATE members SET credits = -3 WHERE id = 2 RETURNING id, credits) INSERT INTO credit_log (member_id, change, reason) SELECT id, credits - 3, 'Printing' FROM paid RETURNING member_id, change, reason;"] ] }),
    says('Kenji has 0 credits. The UPDATE now asks for enough credits first. How many lines does the INSERT write?', `WITH paid AS (
  UPDATE members SET credits = credits - 3
  WHERE id = 3 AND credits >= 3
  RETURNING id
),
logged AS (
  INSERT INTO credit_log (member_id, change, reason)
  SELECT id, -3, 'Printing' FROM paid
  RETURNING id
)
SELECT COUNT(*) FROM logged;`, [
      ['0', 'Right. The UPDATE found no row, so the step is empty and nothing is written. The rule and the log cannot disagree.'],
      ['1', 'The INSERT writes one line per row from `paid`, and `paid` is empty.'],
      ['3', 'Three is the number of credits. The lines come from the rows of `paid`.'] ]),
    write('Marisol (**1**) leaves. In one statement, move all bookings of member 1 from `bookings` to `old_bookings`, and return the `id` and `status` of each.', { db: 'desk', solution: `WITH gone AS (
  DELETE FROM bookings
  WHERE member_id = 1
  RETURNING *
)
INSERT INTO old_bookings
SELECT * FROM gone
RETURNING id, status;`, hint: 'The pattern from the start of the lesson, with another WHERE.', done: 'Archiving old rows like this keeps busy tables small. With millions of rows, do it in portions.', must: [{ has: /delete from bookings/i, why: 'The copies are there, but the bookings are still in the first table too. Delete them in the step.' }], mistakes: [
      [/^(?!.*member_id = 1)/i, 'This moves the bookings of everyone. Keep only member 1 in the DELETE.', 'WITH gone AS (DELETE FROM bookings RETURNING *) INSERT INTO old_bookings SELECT * FROM gone RETURNING id, status;'] ] }) ] },

  { id: 'postgresql-2-8', title: 'Two people at the same time', summary: 'Lost updates, locks and FOR UPDATE', steps: [
    read('The lost update', 'Andre has 12 credits. Two people at the desk charge the balance at the same moment. Both programs read 12, each works out its own result, and each writes it back.\n\nThe second write covers the first. 7 credits were used, but the balance went down by 3. Your practice database has only one connection, so this lesson shows such moments as a picture.', undefined, { show: { k: 'sessions', who: ['Rosa', 'Ben'], steps: [
      { by: 0, code: 'SELECT credits ... id = 2', note: 'sees 12' }, { by: 1, code: 'SELECT credits ... id = 2', note: 'sees 12' },
      { by: 0, code: 'UPDATE ... SET credits = 8', note: '12 minus 4' }, { by: 1, code: 'UPDATE ... SET credits = 9', note: '12 minus 3. The 8 is gone.', bad: true } ] } }),
    ask('What is the real cause of the lost update?', [
      ['Both programs calculate with a number that is already old', 'Right. Between reading and writing, someone else changed the row.'],
      ['Ben was too slow', 'It can happen within a thousandth of a second. Speed only makes it rarer, and harder to find.'],
      ['They forgot BEGIN and COMMIT', 'With the default settings, BEGIN and COMMIT alone do not help here. Both could still read 12 first.'] ]),
    read('Let the database do the math', 'The first cure: do not read before you write. `credits = credits - 4` uses the value that is in the row at the moment of the change.\n\nA changed row is **locked** until COMMIT. If someone else wants to change it, they wait, and then continue with the new value. The condition `credits >= 4` stops the balance from going below zero.', `UPDATE members
SET credits = credits - 4
WHERE id = 2 AND credits >= 4
RETURNING name, credits;`),
    write('Kamagong costs Sofia (**4**) **15** credits. Take them in one safe statement that does nothing when the balance is too low, and return `name` and `credits`.', { solution: `UPDATE members
SET credits = credits - 15
WHERE id = 4 AND credits >= 15
RETURNING name, credits;`, names: true, hint: 'Calculate in SET, and test the balance in WHERE.', done: '65 became 50. If no row comes back, your program knows that there were not enough credits.', must: [{ has: /credits >=? ?1[45]|1[45] <=? ?(m\.|members\.)?credits/i, why: 'This time it worked, because Sofia has plenty. Add `credits >= 15` to the WHERE, so it can never go below zero.' }, { has: /credits - 15/i, why: 'You worked the number out yourself. Someone may have changed it since. Write `credits - 15`.' }], mistakes: [
      [/credits ?>=? ?15 returning|where credits/i, 'Without the member, everyone who has enough credits pays. Add `id = 4`.', 'UPDATE members SET credits = credits - 15 WHERE credits >= 15 RETURNING name, credits;'] ] }),
    read('Read first, and keep the row', 'Sometimes you must look at a row before you decide. `SELECT ... FOR UPDATE` reads it and **locks** it at once, until your transaction ends.\n\nBen now waits at step 2, and then sees the 8. A plain SELECT is never blocked, so everyone else can still read.', `BEGIN;

SELECT credits FROM members WHERE id = 2 FOR UPDATE;

UPDATE members SET credits = credits - 4 WHERE id = 2;

COMMIT;

SELECT credits FROM members WHERE id = 2;`, { show: { k: 'sessions', who: ['Rosa', 'Ben'], steps: [
      { by: 0, code: 'SELECT ... FOR UPDATE', note: 'sees 12, row is locked' }, { by: 1, code: 'SELECT ... FOR UPDATE', note: 'waits' },
      { by: 0, code: 'UPDATE ... credits - 4; COMMIT;', note: 'the lock is free' }, { by: 1, code: '(the same SELECT goes on)', note: 'sees 8' } ] } }),
    write('Hana (**6**) wants to buy a locker for 5 credits, and the program must first look at the balance. Open a transaction, read `credits` with a lock, take 5, and commit. Then show the new `credits`.', { solution: `BEGIN;

SELECT credits FROM members WHERE id = 6 FOR UPDATE;

UPDATE members SET credits = credits - 5 WHERE id = 6;

COMMIT;

SELECT credits FROM members WHERE id = 6;`, hint: 'FOR UPDATE goes at the end of the SELECT, inside BEGIN and COMMIT.', done: 'Between the look and the change, nobody could touch the row.', must: [{ has: /for (no key )?update/i, why: 'The balance is right, but the row was not locked while you looked. End the first SELECT with `FOR UPDATE`.' }, { has: /begin|start transaction/i, why: 'Outside a transaction, the lock is gone as soon as the SELECT ends. Start with BEGIN.' }, { has: /commit/i, why: 'The lock is still held. End with COMMIT, so others can go on.' }], mistakes: [
      [/for update ?; ?commit/i, 'The transaction ends right after the look, and the lock with it. Put the UPDATE before COMMIT.', 'BEGIN; SELECT credits FROM members WHERE id = 6 FOR UPDATE; COMMIT; SELECT credits FROM members WHERE id = 6;'] ] }),
    ask('Rosa moves credits from 1 to 4. At the same moment, Ben moves credits from 4 to 1. What happens?', [
      ['After about a second, PostgreSQL stops one of them with "deadlock detected"', 'Right. Each waits for the other, forever. PostgreSQL notices, undoes one transaction, and the other goes on. That one can be tried again.'],
      ['Both wait until someone restarts the server', 'PostgreSQL looks for such circles by itself and breaks them.'],
      ['Both succeed, but the balances are wrong', 'Locks prevent wrong numbers. The price is that sometimes one has to start over.'] ], { show: { k: 'sessions', who: ['Rosa', 'Ben'], steps: [
      { by: 0, code: 'UPDATE ... WHERE id = 1', note: 'locks member 1' }, { by: 1, code: 'UPDATE ... WHERE id = 4', note: 'locks member 4' },
      { by: 0, code: 'UPDATE ... WHERE id = 4', note: 'waits for Ben', bad: true }, { by: 1, code: 'UPDATE ... WHERE id = 1', note: 'waits for Rosa', bad: true } ] } }),
    write('The cure for deadlocks: everyone locks rows in the **same order**. Before a gift from member 6 to member 2, lock both rows, the smaller id first. Show `id` and `credits`.', { solution: 'SELECT id, credits FROM members\nWHERE id IN (2, 6)\nORDER BY id\nFOR UPDATE;', ordered: true, hint: 'One SELECT with `IN`, then ORDER BY, then FOR UPDATE.', done: 'Whoever comes second waits at the first row, and no circle can form.', must: [{ has: /for update/i, why: 'The rows are right. Lock them with `FOR UPDATE` at the end.' }, { has: /order by/i, why: 'It happened to come out in order this time. Only ORDER BY makes sure of it.' }], mistakes: [
      [/for update order by/i, 'FOR UPDATE comes last, after ORDER BY.', 'SELECT id, credits FROM members WHERE id IN (2, 6) FOR UPDATE ORDER BY id;'] ] }),
    ask('A program opens a transaction, locks a room, and then waits for the customer to press "Confirm". Why is that a bad idea?', [
      ['Everyone who wants to change that room waits for this customer', 'Right. The customer may be at lunch. Ask first, then open a transaction, change, and commit within moments.'],
      ['PostgreSQL closes transactions after a few seconds', 'By default it does not. The lock can stay for hours, and that is the problem.'],
      ['Nobody can read the room meanwhile', 'Reading still works. Changing is what has to wait.'] ]) ] },
] }
