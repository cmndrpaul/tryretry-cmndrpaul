import type { RunError } from './run.ts'
import type { Verdict } from './grade.ts'

/** Statements that MySQL refuses, or that the practice database cannot do. `NAME` is replaced by the word in question. */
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
}

/** Explanations that differ from the other databases. The number is what a person would look up at work. */
export function explainMysql(e: RunError): Verdict | undefined {
  const [number, words] = e.hint?.split(/: (.*)/s) ?? [], name = e.message.match(/"([^"]+)"/)?.[1] ?? ''
  const v = (title: string, why: string): Verdict => ({ ok: false, title, why: number ? `${why}\n\nMySQL calls this error ${number}: \`${words}\`.` : why })
  if (OURS[e.code]) return v(...(OURS[e.code].map((x) => x.replaceAll('NAME', e.message)) as [string, string]))
  const column = words?.match(/column '(.+?)'/i)?.[1], key = words?.match(/key '(.+?)'/)?.[1], rule = words?.match(/constraint '(.+?)'/)?.[1]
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
  if (e.code === '22P02' || e.code === '42846') return v('Text where a number belongs', `\`${name}\` is not a number. With an INSERT or UPDATE, MySQL refuses it in strict mode. In a comparison, it would quietly read it as 0, which is worse.`)
  if (e.code === '42803' && !/not allowed in/.test(e.message)) return v('Which value should it show?', `Each group has many rows, but \`${name}\` can be different in each of them, so MySQL refuses to pick one. Add it to GROUP BY, or use a total such as MAX.\n\nMySQL calls this error 1055. It belongs to the setting ONLY_FULL_GROUP_BY.`)
  return undefined
}
