import type { RunError } from './run.ts'
import type { Verdict } from './grade.ts'

/** Statements that MySQL refuses, or that the practice database cannot do. `NAME` is replaced by the word in question, and `PART2` and `PART3` by more of them. */
const OURS: Record<string, [string, string]> = {
  MY001: ['VARCHAR needs a length', 'MySQL wants to know the longest text the column may hold, such as `VARCHAR(80)`.'],
  MY002: ['AUTO_INCREMENT needs a key', 'Only a key column can count up by itself. Write `AUTO_INCREMENT PRIMARY KEY`.'],
  MY003: ['That is not how MySQL joins text', 'In MySQL, `||` means OR. Use `CONCAT(a, b)` to join text.'],
  MY004: ['MySQL does not know that', '`NAME` belongs to another database, such as PostgreSQL. MySQL has its own way. Look at the example in this lesson.'],
  MY006: ['NAME is a reserved word', 'MySQL uses `NAME` as part of its language, so it cannot be a name on its own. Choose another name, such as `NAME_no`, or put it in backticks.'],
  MY007: ['The query in FROM needs a name', 'MySQL says: every derived table must have its own alias. Write a short name after the closing bracket, such as `(SELECT ...) t`.'],
  MY008: ['MySQL has no FULL JOIN', 'Use a LEFT JOIN from one side and a LEFT JOIN from the other side, and put `UNION` between them.'],
  MY009: ['LIMIT does not work there', 'MySQL does not allow LIMIT directly inside `IN (...)`. Join the short list as a table instead: `JOIN (SELECT ... LIMIT 3) t ON ...`.'],
  MY010: ['You cannot read the table you are changing', 'This is error 1093. In MySQL, an UPDATE or DELETE on `NAME` cannot have a subquery that reads `NAME` directly. Join a grouped query instead, or wrap the subquery once more: `(SELECT x FROM (SELECT ...) t)`.'],
  MY011: ['Not in the practice database', '`NAME` exists in MySQL, but this practice database does not have it. The task can be done without it.'],
  MY012: ['The interval is not complete', 'Write a number and a unit without quotes, such as `DATE_ADD(starts_on, INTERVAL 7 DAY)`.'],
  MY013: ['UPDATE has no FROM in MySQL', 'Put the JOIN before SET: `UPDATE a JOIN b ON b.id = a.b_id SET a.x = b.y`.'],
  MY014: ['Say which table loses rows', 'With a JOIN, the name of that table goes right after DELETE: `DELETE a FROM a JOIN b ON ...`.'],
  MY015: ['Name the column too', 'After REFERENCES, MySQL needs the table and its column, such as `REFERENCES NAME (id)`.'],
  MY016: ['There is no rule called NAME', 'Check the name of the constraint. MySQL gives names such as `classes_ibfk_1` when you do not choose one.'],
  MY017: ['That column is part of the key', '`NAME` belongs to the primary key of the table, so it cannot be dropped alone.'],
  MY018: ['REPLACE is a dangerous shortcut', 'REPLACE deletes the old row first, with everything that hangs on it, and then adds a new one. Use `INSERT ... ON DUPLICATE KEY UPDATE` instead.'],
  MY020: ['The program was cut in two', 'The mysql program sends everything up to the first `;` to the server. Here that is only the first part of your NAME. Write `DELIMITER //` before it, end it with `END //`, and go back with `DELIMITER ;`.'],
  MY021: ['EXPLAIN needs a real server', 'A plan depends on the real MySQL and on real amounts of data. This practice database would have to invent it, so it does not. The course shows plans that come from a real MySQL 8.'],
  MY022: ['Two parameters have one name', 'Each parameter needs its own name, and `NAME` is there twice.'],
  MY023: ['Say what the function does with data', 'Write `DETERMINISTIC`, `NO SQL` or `READS SQL DATA` between RETURNS and BEGIN. A normal MySQL 8 server keeps a log of all changes, and it refuses the function `NAME` without one of these words.'],
  MY024: ['OLD cannot be changed', 'OLD holds the row as it was, and the past stays as it is. In a BEFORE trigger, change NEW instead.'],
  MY025: ['Too late to change NEW', 'In an AFTER trigger, the row is already stored. To change the new row, use a BEFORE trigger.'],
  MY026: ['There is no variable called NAME', 'Declare it first with `DECLARE NAME` and a type, at the top of the block. A parameter works too. Names with `@` belong to the connection.'],
  MY027: ['There is no NAME row here', 'An INSERT has only NEW, a DELETE has only OLD, and an UPDATE has both. This trigger belongs to PART2.'],
  MY028: ['The number does not exist yet', 'In a BEFORE INSERT trigger, MySQL has not counted yet, so `NEW.NAME` is still 0. Use an AFTER INSERT trigger when you need the new number.'],
  MY029: ['The program does not end', 'A `NAME` is missing. Every BEGIN needs an END, and every IF needs an END IF. Each statement inside ends with `;`.'],
  MY030: ['NAME takes a text or a variable', 'A calculation such as CONCAT is not allowed right there. Put the text in a variable first, and then write `MESSAGE_TEXT = your_variable`.'],
  MY031: ['The message does not fit', 'The text of an error can have at most 128 characters, and it cannot be NULL.'],
  MY032: ['Only a function can return', '`NAME` belongs in a function. A procedure gives something back with an OUT parameter or a SELECT.'],
  MY033: ['No commit in here', 'A NAME works inside a statement that is still running. So it cannot save, undo or start a transaction, and it cannot change tables with CREATE, ALTER or DROP.'],
  MY034: ['The result has nowhere to go', 'A NAME cannot show rows. Put the value in a variable with `SELECT ... INTO`.'],
  MY035: ['The order of DECLARE is wrong', 'MySQL wants the variables first, then the handlers, and then the statements.'],
  MY036: ['The variable is there twice', 'This block declares `NAME` two times. Give one of them another name.'],
  MY037: ['The function gives nothing back', 'The function `NAME` needs a RETURN with a value.'],
  MY038: ['A variable cannot name a column', 'In ORDER BY and GROUP BY, the variable `NAME` is only a fixed value, so it sorts nothing. Write the column with its table, such as `t.NAME`, or rename the variable.'],
  MY039: ['The number of values does not fit', 'Each variable takes exactly one value. Count the columns of the SELECT and the names after INTO.'],
  MY040: ['That index name is taken', 'The table already has an index called `NAME`. Look at `SHOW INDEX FROM` and choose another name.'],
  MY041: ['The delimiter is still NAME', 'Your script changed the delimiter and did not change it back. End with a line `DELIMITER ;`, or the next statements will not run.'],
  MY042: ['The number of values does not fit', '`NAME` expects PART2, and you gave PART3. Every parameter needs one value, in the same order.'],
  MY043: ['No column called NAME', 'The index asks for the column `NAME`, and the table does not have it. Check the spelling with DESCRIBE.'],
  MY044: ['The column is there twice', 'An index can hold `NAME` only once.'],
  MY045: ['A foreign key needs this index', 'MySQL uses the index `NAME` to check a foreign key. It can go only when another index starts with the same column.'],
  MY046: ['The delimiter line is not complete', 'Write the word and the new sign alone on one line, such as `DELIMITER //`.'],
  MY047: ['Two rules work against each other', 'The foreign key may set `NAME` to NULL, and a CHECK rule uses the same column. MySQL does not allow both.'],
  MY048: ['The table is already in use', 'The statement that started this trigger is using `NAME` right now. So the trigger cannot change it. To change the new row itself, use a BEFORE trigger with `SET NEW.column`.'],
  MY049: ['There is no error to pass on', 'RESIGNAL works only inside a handler, while an error is being handled.'],
  MY050: ['NAME does not exist', 'Check the spelling, and check that the part with CREATE ran before.'],
  MY051: ['An OUT parameter needs a variable', 'MySQL wants to write a result there, so value number NAME must be a variable, such as `@result`.'],
  MY052: ['More than one row came back', 'A variable holds one value, and the SELECT found several rows. Add a WHERE on the primary key, or use a total such as SUM.'],
  MY053: ['NAME is there already', 'Remove the old one first with DROP, or choose another name.'],
  MY054: ['There is no trigger NAME', 'Check the name of the trigger.'],
  MY055: ['That right was never given', 'The user NAME does not exist or does not have this right. Look at `SHOW GRANTS FOR` the user.'],
  MY056: ['NAME did not work', 'For CREATE USER, the user is there already. For DROP USER, there is no such user. The user in question is PART2.'],
  MY057: ['That right does not fit', '`NAME` does not belong to this kind of object. Tables have SELECT, INSERT, UPDATE and DELETE. Procedures have EXECUTE.'],
  MY059: ['Text where a number belongs', '`NAME` was declared as a number, and `PART3` is not one. MySQL refuses it.'],
  MY060: ['The program has no end sign', 'After the last END, write the sign that you chose with DELIMITER, such as `END //`. Without it, the mysql program keeps waiting for more.'],
  MY061: ['INSTANT takes no LOCK clause', 'An instant change only writes a note in the data dictionary, so there is nothing to choose about locks. Leave `LOCK` out when you write `ALGORITHM=INSTANT`.'],
  MY062: ['MySQL cannot do it that way', 'This change cannot be made with `ALGORITHM=NAME`. That is good news: MySQL told you before it started, and not in the middle of a busy day.'],
  MY063: ['This change has to block writes', 'MySQL has to copy the whole table for this change, and writes must wait while it copies. So it refuses `LOCK=NONE`.'],
  MY064: ['Use ->> there', 'A single arrow gives a JSON value. The practice database can only show it in the SELECT list. To compare, sort or calculate, take the text with `->>`.'],
  MY058: ['There is no such user', 'GRANT gives rights only to a user that exists. Create NAME first with CREATE USER.'],
}

/** Explanations that differ from the other databases. The number is what a person would look up at work. */
export function explainMysql(e: RunError): Verdict | undefined {
  const [number, words] = e.hint?.split(/: (.*)/s) ?? [], name = e.message.match(/"([^"]+)"/)?.[1] ?? ''
  const v = (title: string, why: string): Verdict => ({ ok: false, title, why: number ? `${why}\n\nMySQL calls this error ${number}: \`${words}\`.` : why })
  if (OURS[e.code]) return v(...(OURS[e.code].map((x) => x.replace(/PART([23])/g, (_, n) => e.message.split('|')[n - 1] ?? '').replaceAll('NAME', e.message.split('|')[0])) as [string, string]))
  const column = words?.match(/column '(.+?)'/i)?.[1], key = words?.match(/key '(.+?)'/)?.[1], rule = words?.match(/constraint '(.+?)'/)?.[1]
  if (e.code === 'P0003') return explainMysql({ ...e, code: 'MY052' })
  if (e.code === '45000') return v('A rule in the database said no', `A SIGNAL stopped the statement with the message: ${e.message}${/[.?]$/.test(e.message) ? '' : '.'}`)
  if (e.code === '3B001') return v(`There is no savepoint ${name}`, 'A savepoint lives only inside an open transaction, and COMMIT and ROLLBACK remove it. Check the name, and check that START TRANSACTION comes first.')
  if (e.code === '2F005') return v('The function reached its end', 'It came to END without a RETURN. Every way through the IFs needs a RETURN.')
  if (e.code === '25006') return v('This transaction may only read', 'It began with READ ONLY, so MySQL refuses every change in it.')
  if (e.code === '23514') return column ? v('The table refused a value', `The column \`${column}\` is an ENUM. It takes only the words in its list, spelled the same way.`) : v('A CHECK rule refused that row', `The rule \`${rule}\` is not true for one of the rows. Compare the values with the rules of the table.`)
  if (e.code === '23505') return v('That value is already taken', `The key \`${key}\` allows each value only once, and this one is there already.${/PRIMARY/.test(key ?? '') ? ' Check the ids, or leave the id out so MySQL can count.' : ''}`)
  if (e.code === '23503') return number === '1451' ? v('Other rows still point at this one', 'A foreign key protects this row, because rows in another table use its id. Deal with those rows first, or decide with ON DELETE what should happen to them.') : v('That id does not exist', 'The foreign key did its job: it refused a row that points at something missing. Check the id numbers, and create the row it points at first.')
  if (e.code === '23502') return number === '1138' ? v('Some rows are still empty', `You ask for NOT NULL, but the table has rows without a value in \`${name}\`. Fill them first.`) : number === '1364' ? v(`${name} is missing`, `The \`${name}\` column is NOT NULL and has no default, so every new row must bring a value for it.`) : v(`${name} cannot be empty`, `The \`${name}\` column is NOT NULL, so every row needs a value there.`)
  if (e.code === '42601' && /^INSERT has|same length/.test(e.message)) return v('The values do not fit the columns', `${/has more target/.test(e.message) ? 'There are fewer values than columns.' : /has more exp/.test(e.message) ? 'There are more values than columns.' : 'One of the rows has more or fewer values than the others.'} Each column needs exactly one value, in the same order.`)
  if (e.code === '42601' && /UNION/.test(e.message)) return v('The columns do not line up', 'Stacked queries need the same number of columns.')
  if (e.code === '22001') return v('That text is too long', `The column only holds ${e.message.match(/\((\d+)\)/)?.[1] ?? 'a few'} characters. Shorten the value, or give the column more room.`)
  if (e.code === '22003') return v('That number does not fit', 'The value is larger or smaller than the type of the column allows. Choose a bigger type, or check the value.')
  if (e.code === '22007' || e.code === '22008') return /0000/.test(e.message) ? v('Old rows would need a date', 'The new date column is NOT NULL, but the rows that are already there have no date to put in it. Add the column without NOT NULL first, fill it, and then add the rule.') : v('That is not a real date', 'Write dates as year-month-day in quotes, such as `\'2025-09-30\'`, and check that the day exists.')
  if (e.code === '428C9') return v('That column is worked out by MySQL', 'It is a generated column, so nobody writes to it. Leave it out, and change the columns it is made from.')
  if (e.code === '42830') return v('Nothing to point at', 'A foreign key must point at a PRIMARY KEY or UNIQUE column of the other table.')
  if (e.code === '42P13' || e.code === '42P17') return v('That cannot be a generated column', 'The calculation may only use columns of the same row, and nothing that changes by itself, such as today\'s date.')
  if (e.code === '2BP01') return v('Something still depends on it', `The database says: ${e.message}. In MySQL, a table that a foreign key points at cannot be dropped either (error 3730). Remove what depends on it first.`)
  if (e.code === '42804' && /UNION|INTERSECT|EXCEPT/.test(e.message)) return v('The columns do not line up', 'Stacked queries need the same kind of value in each position. MySQL would turn both into text by itself, but this practice database wants you to say it: `CAST(x AS CHAR)`.')
  if (e.code === '42703' && /relation/.test(e.message)) return v(`No column called ${name}`, `The table has no column \`${name}\`. Check the spelling with DESCRIBE.`)
  if (e.code === '42P10' && /DISTINCT/.test(e.message)) return v('DISTINCT and ORDER BY do not fit', 'With DISTINCT, you can only sort by columns that you also show.')
  if (e.code === '42701' && /relation/.test(e.message)) return v(`${name} is there already`, `The table already has a column called \`${name}\`.`)
  if (e.code === '42710') return v(`${name} is there already`, 'Each rule needs its own name.')
  if (number === '3140') return v('That is not valid JSON', 'A JSON column only takes text that is written as JSON: double quotes round keys and texts, commas between them, and matching brackets.')
  if (e.code === '22P02' || e.code === '42846') return v('Text where a number belongs', `\`${name}\` is not a number. With an INSERT or UPDATE, MySQL refuses it in strict mode. In a comparison, it would quietly read it as 0, which is worse.`)
  if (e.code === '42803' && !/not allowed in/.test(e.message)) return v('Which value should it show?', `Each group has many rows, but \`${name}\` can be different in each of them, so MySQL refuses to pick one. Add it to GROUP BY, or use a total such as MAX.\n\nMySQL calls this error 1055. It belongs to the setting ONLY_FULL_GROUP_BY.`)
  return undefined
}
