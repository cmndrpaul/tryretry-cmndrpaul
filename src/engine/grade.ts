import type { BuildStep, CodeStep, Lang } from '../content/types.ts'
import { explainMysql } from './grade-mysql.ts'
import { explainPython } from './grade-python.ts'
import type { RunError, RunResult, Table } from './run.ts'

export type Verdict = { ok: boolean; title: string; why: string }

/** Drops comments and extra spaces so checks look at the query itself. */
export const tidy = (sql: string) => sql.replace(/--.*$/gm, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').trim()

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const isNum = (s: string) => /^-?\d+(\.\d+)?$/.test(s)
const same = (a: string | null, b: string | null) =>
  a === b || (a !== null && b !== null && isNum(a) && isNum(b) && Math.abs(+a - +b) <= 1e-9 * Math.max(1, Math.abs(+a)))
const sameRow = (a: (string | null)[], b: (string | null)[]) => a.length === b.length && a.every((v, i) => same(v, b[i]))

function sameSet(a: Table['rows'], b: Table['rows']) {
  if (a.length !== b.length) return false
  const left = [...b]
  return a.every((r) => {
    const i = left.findIndex((x) => sameRow(r, x))
    if (i < 0) return false
    left.splice(i, 1)
    return true
  })
}

export function explainError(e: RunError, sql: string, tables: Record<string, string[]>, lang: Lang = 'postgres'): Verdict {
  if (lang === 'python') return explainPython(e, sql)
  const v = (title: string, why: string): Verdict => ({ ok: false, title, why })
  const name = e.message.match(/"([^"]+)"/)?.[1] ?? e.message.match(/column (?:\w+\.)?(\w+) does not exist/)?.[1] ?? ''
  /** Names that people chose themselves explain a lot. The automatic ones only repeat the table. */
  const broke = e.message.match(/constraint "([^"]+)"/)?.[1], rule = lang === 'postgres' && broke && !/_(key|pkey|check\d*)$/.test(broke) ? ` The rule is called \`${broke}\`.` : ''
  if (e.code === 'TIMEOUT') return v('That query ran too long', 'It was stopped after 8 seconds and the database was restarted. Check for something that repeats without an end, then try again.')
  if (e.code === 'ENGINE') return v('The database did not start', `${e.message} Reload the page to try again. Your progress is saved.`)
  if (/[\u2018\u2019\u201C\u201D]/.test(sql)) return v('Curly quotes in your query', "SQL only understands straight quotes: `'`. Curly ones usually come from pasting out of a document or a phone keyboard.")
  const own = lang === 'mysql' ? explainMysql(e) : undefined
  if (own) return own
  if (e.code === '22001') return v('That text is too long', `The column only holds ${e.message.match(/\((\d+)\)/)?.[1] ?? 'a few'} characters. Shorten the value, or give the column more room.`)
  if (/SELECT DISTINCT ON/.test(e.message)) return v('DISTINCT ON and ORDER BY disagree', 'The columns in the brackets of DISTINCT ON must also come first in ORDER BY. After them, add the column that decides which row is kept.')
  if (e.code === '42P20' && /not allowed in/.test(e.message)) return v('A window function cannot go there', 'WHERE, GROUP BY and HAVING run before window functions. Work out the value in a CTE first, then filter in the query below it.')
  if (e.code === '42P20' && /cannot be nested/.test(e.message)) return v('One window function inside another', 'Work out the inner one in a CTE and give it a name. Then use that name in the next step.')
  if (e.code === '42P20') return v('The window does not add up', `The database says: ${e.message}. Check what is inside the brackets after OVER, and that a frame starts before it ends.`)
  if (e.code === '42809' && /OVER clause/.test(e.message)) return v('OVER is missing', 'This is a window function. It needs `OVER (...)` right after it, to say which rows it may look at.')
  if (e.code === '42704' && /window/.test(e.message)) return v(`No window called ${name}`, 'After OVER, write brackets with the rules inside, or define the name with a WINDOW clause.')
  if (e.code === '0A000' && /DISTINCT is not implemented/.test(e.message)) return v('No DISTINCT in a window', 'PostgreSQL cannot count different values with OVER. Count them per group in a CTE with GROUP BY, then join the result.')
  if (e.code === '0A000' && /OVER is not supported/.test(e.message)) return v('This one needs GROUP BY', 'In PostgreSQL, PERCENTILE_CONT works on groups, not with OVER. Use GROUP BY, and join the result if you need it on every row.')
  if (e.code === '0A000' && /FILTER is not implemented/.test(e.message)) return v('FILTER does not fit here', 'FILTER works with totals such as COUNT and SUM, not with functions such as RANK or LAG.')
  if (e.code === '0A000' && /RANGE with offset/.test(e.message)) return v('The window and its order do not fit', 'With RANGE and a length of time, ORDER BY inside the window must be a date or a time. With whole numbers, write a number in place of the INTERVAL.')
  if (e.code === '0A000' && /composite types/.test(e.message)) return v('The two sides have different lengths', 'When you compare several columns in brackets, the other side needs the same number of values: `(a, b) < (1, 2)`.')
  if (e.code === '42883' && /round\(double precision, integer\)/.test(e.message)) return v('ROUND wants a numeric here', 'This number has the type `double precision`, and with it ROUND cannot cut to a number of decimals. Add `::numeric` to the value first.')
  if (e.code === '42P19') return v('The repeating part is not allowed', /non-recursive/.test(e.message) ? 'The first part of a recursive query must not read from the query itself. Start with plain rows, then write UNION ALL, then the part that repeats.' : /aggregate/.test(e.message) ? 'The repeating part cannot use a total such as MAX or COUNT. Work row by row there, and add up in the main query.' : `The database says: ${e.message}. In the repeating part, read from the query itself once, with a plain JOIN.`)
  if (e.code === '42P01' && /WITH RECURSIVE/.test(e.hint ?? '')) return v('RECURSIVE is missing', `The step \`${name}\` reads from itself. That needs the words \`WITH RECURSIVE\` at the top.`)
  if (e.code === '42P01' && /LATERAL/.test(e.hint ?? '')) return v('LATERAL is missing', `The subquery uses \`${name}\`, which is outside its brackets. Write \`LATERAL\` before the bracket to allow that.`)
  if (e.code === '42804' && /recursive query/.test(e.message)) return v('The two parts have different types', 'In a recursive query, each column must have the same type in the first part and in the repeating part. Adding an INTERVAL to a date gives a timestamp, so turn it back with `::date`. For text, start with `::text`.')
  if (e.code === '428C9') return v('That column fills itself', `The database numbers or works out ${name ? `\`${name}\`` : 'this column'} by itself, because it is GENERATED ALWAYS. Leave it out, both the name and the value.`)
  // JSON, lists and search.
  if (e.code === '42883' && /text (->|->>|#>|#>>) /.test(e.message)) return v('An arrow after plain text', 'After `->>` or `#>>` you have normal text, and text has no keys inside. Use the single arrow `->` for every step but the last one.')
  if (e.code === '42883' && /^function (similarity|word_similarity|strict_word_similarity|show_trgm|unaccent)\(/.test(e.message)) return v('An extension is missing', `This function belongs to the extension \`${/unaccent/.test(e.message) ? 'unaccent' : 'pg_trgm'}\`. Run \`CREATE EXTENSION\` with its name first.`)
  if (e.code === '42704' && /for access method "gin"/.test(e.message)) return v('GIN does not know this type', 'GIN is made for values with many parts: jsonb, lists and tsvector. For letters in normal text, add `gin_trgm_ops` after the column. For plain numbers and dates, use a normal index.')
  if (e.code === '42601' && /jsonpath/.test(e.message)) return v('The path does not add up', 'A JSON path starts with `$`. Keys follow after a dot, and a condition looks like `? (@.key == 5)`. Look for a missing bracket or quote.')
  if (e.code === '42601' && /tsquery/.test(e.message)) return v('That is not a search query', '`to_tsquery` wants `&`, `|` or `!` between the words, so two plain words are an error. For text that people type, use `websearch_to_tsquery`.')
  if (e.code === '42601' && /^create (unique )?index/i.test(tidy(sql).split(';')[0]) && /^(->|->>|#>|#>>|::)$/.test(name)) return v('The calculation needs its own brackets', 'An index on a calculation has two pairs of brackets: one for the index, one for the calculation, such as `((attrs->>\'color\'))`.')
  if (e.code === '22P02' && /type json/.test(e.message)) return v('That is not valid JSON', 'In JSON, every key and every word wears double quotes, such as `\'{"color": "red"}\'`. Numbers, true, false and null have none. If you compare with a word, take the value out as text with `->>`.')
  if (e.code === '22P02' && /array literal/.test(e.message)) return v('That is not a list', 'A list is written with curly brackets, such as `\'{red,blue}\'`, or as `ARRAY[\'red\', \'blue\']`. To compare one value with a list, use `= ANY (...)`.')
  if (e.code === '22P02' && name && sql.replace(/\s/g, '').includes(`'${name}'::`)) return v('Brackets are missing around the arrow', `\`::\` holds on tighter than the arrow, so the database tries to turn the key \`${name}\` itself into another type. Put brackets around the arrow part, such as \`(attrs->>'${name}')::numeric\`.`)
  if (e.code === '22023' && /(extract elements|array length|array elements)/.test(e.message)) return v('That is not a JSON list', `The database says: ${e.message}. Take out the part that holds the list first, and check that it really is one with \`jsonb_typeof\`.`)
  if (e.code === '0A000' && /^extension/.test(e.message)) return v(`No extension called ${name}`, 'Check the spelling. The practice engine has only a few extensions, among them `pg_trgm` and `unaccent`.')
  if (e.code === '42P17' && /immutable/i.test(e.message) && /to_tsvector\s*\((?!\s*('|\$))/i.test(sql)) return v('Which language?', 'Without a language, `to_tsvector` follows a setting that can change. A generated column or an index needs a fixed one, such as `to_tsvector(\'english\', name)`.')
  // Partitions, row level security, and commands that need a transaction of their own.
  if (e.code === '23514' && /^no partition of relation/.test(e.message)) return v('No partition takes that row', 'The value of the partition key lies outside every partition. Create the partition for it, or add a DEFAULT partition.')
  if (e.code === '23514' && /default partition/.test(e.message)) return v('The rows are in the default partition', 'The DEFAULT partition already holds rows that belong into the new one. Move them out first, then create the partition.')
  if (e.code === '42P17' && /would overlap partition/.test(e.message)) return v('Two partitions overlap', 'Each value may belong to one partition only. The end of a range is not part of it, so the next one starts exactly there.')
  if (e.code === '0A000' && /must include all partitioning columns/.test(e.message)) return v('The key needs the partition column', 'Each partition checks only its own rows. So a primary key or UNIQUE rule must contain the column that decides the partition.')
  if (e.code === '42501' && /row-level security policy/.test(e.message)) return v('A policy refused that row', `The database says: ${e.message}. The new row does not fit the condition of the policy for this role.`)
  if (e.code === '25001' && /VACUUM|CONCURRENTLY/i.test(e.message)) return v('This command must stand alone', 'VACUUM and everything with CONCURRENTLY cannot run inside a transaction, and here all statements of one run share one. Run it without other statements.')
  // Codes that a function made up itself. Letters from I on are free for that.
  if (e.code === 'P0001' || /^(?!P0|XX)[I-Z][A-Z0-9]{4}$/.test(e.code)) return v('A rule in a function said no', `The message is: ${e.message}${/[.?]$/.test(e.message) ? '' : '.'}${e.hint ? ` The hint is: ${e.hint}` : ''} It comes from a RAISE EXCEPTION, and everything this statement did is undone.`)
  if (/^P000[23]$/.test(e.code)) return v(e.code === 'P0002' ? 'No row came back' : 'More than one row came back', 'INTO STRICT accepts exactly one row. Check the WHERE, or decide in your function what should happen in this case.')
  if (e.code === '25P02') return v('This transaction already failed', 'An earlier statement had an error, so the database ignores everything until ROLLBACK. Look for the first error, not the last one.')
  if (e.code === '25P01') return v('There is no transaction here', 'SAVEPOINT and ROLLBACK TO only work after BEGIN, and before COMMIT or ROLLBACK.')
  if (e.code === '3B001') return v(`No savepoint called ${name}`, 'Check the spelling, and that you set it with SAVEPOINT earlier in the same transaction.')
  if (e.code === '2D000') return v('Not inside a function', 'BEGIN, COMMIT and ROLLBACK as transactions belong outside. A function always runs inside the transaction of whoever calls it.')
  if (e.code === '42501') return v('Permission denied', `The database says: ${e.message}. The role you are using now was not given this right. The owner can add it with GRANT.`)
  if (e.code === '23P01') return v('That overlaps another row', 'The exclusion constraint did its job: two rows may not overlap here. Compare the start and the end with the rows that are there already.')
  if (e.code === '44000') return v('The view refused that row', 'The view has WITH CHECK OPTION, and the changed row would not fit its WHERE. You would write something that you could not see through the view.')
  if (e.code === '2BP01') return v('Something else still needs it', `The database says: ${e.message}. Drop or change that first. Adding CASCADE deletes it too, so look at what would go.`)
  if (e.code === '0A000' && /used by a view/.test(e.message)) return v('A view uses this column', 'Its type cannot change while a view depends on it. Drop the view, change the type, then create the view again.')
  if (e.code === '0A000' && /subquery in check/.test(e.message)) return v('A CHECK sees only its own row', 'It cannot look into other rows or tables. For that you need a foreign key, a unique index or a trigger.')
  if (e.code === '55000' && /concurrently/.test(e.message)) return v('CONCURRENTLY needs a unique index', 'Create a UNIQUE INDEX on the materialized view first, so the database can tell which row is which.')
  if (e.code === '55000' && /view/.test(e.message)) return v('This view cannot be changed', 'It groups, joins or counts, so the database cannot know which row of the table you mean. Change the table itself.')
  if (e.code === '42723') return v(`${name} already exists`, 'A function with this name and the same kind of inputs is there already. To replace it, write CREATE OR REPLACE FUNCTION.')
  if (e.code === '42710') return v(`${name} already exists`, 'Each name can be used once. Check whether your code, or the code before it, creates it twice.')
  if (e.code === '42P13') return v('The function does not add up', /no language/.test(e.message) ? 'It does not say which language it is written in. Add `LANGUAGE sql` or `LANGUAGE plpgsql`.' : /change return type/.test(e.message) ? 'CREATE OR REPLACE cannot change what a function returns. Use DROP FUNCTION first, then create it again.' : `What it returns and what it promises after RETURNS are different. The database says: ${e.message}.`)
  if (e.code === '2F005') return v('The function ended without RETURN', /trigger/.test(e.message) ? 'A trigger function must give a row back. End it with `RETURN NEW;`.' : 'At least one way through the function never reaches a RETURN. Check every branch of your IF.')
  if (e.code === '42P17' && /return type trigger/.test(e.message)) return v('That is not a trigger function', 'A function that a trigger calls must say `RETURNS trigger`.')
  if (e.code === '42P17' && /OLD|NEW/.test(e.message)) return v('That row does not exist here', 'An INSERT has no OLD row, and a DELETE has no NEW row. Check which events your trigger listens to.')
  if (e.code === '42P17' && /immutable/.test(e.message)) return v('That result can change by itself', 'A generated column or an index may only use calculations that always give the same answer for the same row. Dates in text form and `now()` do not.')
  if (e.code === '42830') return v('Nothing unique to point at', 'A foreign key must point at a PRIMARY KEY or UNIQUE column, so that it always means exactly one row.')
  if (e.code === '42809' && /materialized/.test(e.message)) return v(`${name} is not a materialized view`, 'Only a materialized view keeps a saved answer that you can refresh. A normal view is always up to date.')
  if (e.code === '42P10') return v('ON CONFLICT needs a unique column', 'The column in the brackets must be a PRIMARY KEY or UNIQUE. Otherwise the database cannot tell when a row is already there.')
  if (e.code === '22007' || e.code === '22008') return v('That is not a real date', 'Write dates as year-month-day in quotes, such as `\'2025-09-30\'`, and check that the day exists.')
  if (e.code === '21000' && /ON CONFLICT/.test(e.message)) return v('The same key came twice', 'One INSERT brings two rows with the same key, so the database cannot tell which one should win. Keep one row for each key before you insert.')
  if (e.code === '21000') return v('The subquery gave several rows', 'This place needs exactly one value, such as an average or a maximum. For a list of values, compare with `IN` instead of `=`.')
  if (/subquery must return only one column/.test(e.message)) return v('The subquery has too many columns', 'Here, the query in brackets must return a single column. Select only the one you compare with.')
  if (/(UNION|INTERSECT|EXCEPT) query must have the same number/.test(e.message)) return v('The two queries have different columns', 'When you stack results, every query needs the same number of columns. Count them after each SELECT.')
  if (/(UNION|INTERSECT|EXCEPT) types/.test(e.message)) return v('The columns do not line up', 'Stacked queries need the same kind of value in each position. A number and a text cannot share one column.')
  if (e.code === '42712') return v(`${name} is there twice`, 'The same table is used two times. Give each copy its own short name, such as `staff s` and `staff m`.')
  if (e.code === '3F000') return v(`No database called ${name}`, 'Check the spelling in front of the dot, and that you created it first with CREATE SCHEMA.')
  if (e.code === '42P06') return v(`${name} already exists`, 'Each one can be created once. Your code starts from a fresh copy on every run.')
  if (e.code === '22012') return v('Division by zero', 'Some row divides by 0. Wrap the lower number in `NULLIF(x, 0)` to get NULL there.')
  if (e.code === '42804') return v('The types do not fit together', 'A value has a different type from the column or from the other values next to it. Check numbers, text and dates.')
  if (e.code === '42611' || e.code === '42P16') return v('The table design does not add up', `The database says: ${e.message}.`)
  if (e.code === '42701') return v(`${name} is there twice`, `The table already has a column called \`${name}\`. Each column name can be used once.`)
  if (e.code === '42703' && /SET target/i.test(e.hint ?? '')) return v('Only the column name after SET', 'After SET, write the column alone, without the table or its short name: `SET amount = 1`.')
  if (e.code === '42703') {
    if (new RegExp(`"${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(sql))
      return v('Double quotes mean a column name', `Text values go in single quotes: \`'${name}'\`. With double quotes, the database looks for a column called ${name} and there isn't one.`)
    const home = Object.entries(tables).find(([, c]) => c.includes(name))
    if (home) return v(`No column called ${name} here`, `\`${name}\` exists, but it belongs to the \`${home[0]}\` table. Check the table after FROM.`)
    const all = [...new Set(Object.values(tables).flat())]
    const near = all.find((c) => close(c, name.toLowerCase()))
    return v(`No column called ${name}`, near ? `Did you mean \`${near}\`? Column names must match exactly.` : 'If it is meant to be text, put it in single quotes. Otherwise check the spelling against the table list.')
  }
  if (e.code === '42702') return v(`Which ${name} do you mean?`, `More than one of the joined tables has a column called \`${name}\`. Put the table name and a dot in front of it, such as \`orders.${name}\`.`)
  if (e.code === '42P01' && /FROM-clause/.test(e.message)) return v(`${name} is not part of this query`, /invalid reference/.test(e.message) ? `You gave the \`${name}\` table a short name, so use the short name everywhere in the query.` : `You use \`${name}.\` in front of a column, but no table in FROM or JOIN has that name. Add the table, or check the short name.`)
  if (e.code === '42P01') {
    const near = Object.keys(tables).find((c) => close(c, name.toLowerCase()))
    return v(`No table called ${name}`, near ? `Did you mean \`${near}\`? Table names must match exactly.` : `The tables here are ${Object.keys(tables).map((t) => `\`${t}\``).join(', ')}.`)
  }
  if (e.code === '23503') return v(/still referenced|^update or delete on/.test(e.message) ? 'Other rows still need this one' : 'That id does not exist', /still referenced|^update or delete on/.test(e.message) ? 'Other rows still point at this one, so the database will not let it go. Deal with those rows first.' : 'The foreign key did its job: it refused a row that points at something missing. Check the id numbers, and create the row it points at first.')
  if (e.code === '23505') return v('That value is already taken', 'This column must be different in every row, and the value is used already. Check your ids for a repeat.' + rule)
  if (e.code === '23502' && /contains null values/.test(e.message)) return v('Some rows have no value yet', `The table already has rows where \`${name}\` would be empty, so it cannot become NOT NULL. Fill those rows first, or give the column a DEFAULT.`)
  if (e.code === '23502') return v(`${name} cannot be empty`, `The \`${name}\` column is NOT NULL, so every row needs a value there.`)
  if (e.code === '23514' && /violated by some row/.test(e.message)) return v('Old rows break the new rule', 'The table already holds rows that do not fit this CHECK. Correct them first, or add the rule with NOT VALID so it starts with new rows.')
  if (e.code === '23514' && /for domain/.test(e.message)) return v('That value has the wrong shape', `The type \`${name}\` has its own CHECK, and this value does not pass it. Compare the value with the rule of the domain.`)
  if (e.code === '23514') return v('A CHECK rule refused that row', 'A value breaks a rule set on the table, such as "more than 0". Look at the CHECK rules and at the values.' + rule)
  if (e.code === '42P07') return v(`${name} already exists`, 'Each name can be used once, also for views and indexes. Your code starts from a fresh database on every run, so you only need to create it one time.')
  if (e.code === '42704' && !/^type/.test(e.message)) return v(`${name} does not exist`, `The database says: ${e.message}. Check the spelling, and that it was created before this line.`)
  if (e.code === '42704') return v(`Unknown type ${name}`, `The database has no type called \`${name}\`. The common ones are \`int\`, \`numeric\`, \`text\`, \`date\` and \`boolean\`.`)
  if (e.code === '42601' && /INSERT has more/.test(e.message)) return v('Values and columns do not match', /more target/.test(e.message) ? 'The table expects more values than you give it. Compare the list after SELECT or VALUES with the columns, one by one.' : 'You give more values than there are columns. Compare the list after SELECT or VALUES with the columns, one by one.')
  if (e.code === '42601' && /unterminated dollar/.test(e.message)) return v('The function body never ends', 'It starts with `$$` and needs a second `$$` at its end, before the last semicolon.')
  if (e.code === '42601' && /known variable/.test(e.message)) return v(`No variable called ${name}`, 'Every variable needs a line with its name and type after DECLARE, before BEGIN.')
  if (e.code === '42601' && /no destination/.test(e.message)) return v('A SELECT without a place for its result', 'Inside PL/pgSQL, store the result with `SELECT ... INTO a_variable`. To run it only for its effect, write PERFORM in place of SELECT.')
  if (e.code === '42601' && /for RAISE/.test(e.message)) return v('The % signs do not match', 'Each `%` in the message of RAISE needs one value after the text, in the same order.')
  if (e.code === '42601' && /plpgsql/i.test(sql)) return v(`Syntax error near ${/end of input/.test(e.message) ? 'the end' : name}`, 'The mistake is there or just before it. In PL/pgSQL, look for a line without its semicolon, an IF without THEN or END IF, `ELSE IF` where ELSIF belongs, or a missing END.')
  if (e.code === '42601' && lang === 'postgres' && /^\s*create (unique )?index/i.test(tidy(sql)) && !/end of input|unterminated/.test(e.message)) return v(`Syntax error near ${name}`, `The database stopped reading at \`${name}\`. The shape is \`CREATE INDEX name ON table (column);\`. A calculation needs brackets of its own, such as \`((paid_at::date))\`, and so does the list after INCLUDE.`)
  if (e.code === '42601' && /^\s*create/i.test(tidy(sql)) && !/end of input|unterminated/.test(e.message)) return v(`Syntax error near ${name}`, `The database stopped reading at \`${name}\`. In CREATE TABLE, look for a missing comma between columns, an extra one after the last column, or a missing bracket.`)
  if (e.code === '42601') {
    if (/end of input/.test(e.message)) return v('The query stops too early', 'Something is missing at the end. Look for a clause with nothing after it, an unclosed bracket, or a comma with no column following it.')
    if (/unterminated quoted/.test(e.message)) return v('A quote is not closed', 'Every text value needs a single quote at both ends.')
    if (/,\s*from\b/i.test(sql)) return v('Extra comma before FROM', 'Commas go between columns, not after the last one. Remove the comma right before FROM.')
    return v(`Syntax error near ${name || 'your query'}`, `The database stopped reading at \`${name}\`. The mistake is usually there or just before it: a missing comma, a misspelled keyword, or clauses in the wrong order. The order is SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.`)
  }
  if (e.code === '42803' && /not allowed in/.test(e.message)) return v('Totals cannot go there', 'WHERE runs before any total is worked out. To filter on a total such as COUNT or SUM, use HAVING after GROUP BY.')
  if (e.code === '42803' && /cannot be nested/.test(e.message)) return v('A total inside a total', 'Two totals cannot happen in one step. Work out the inner one in a CTE, then use it in the main query.')
  if (e.code === '42803') return v('Mixing single rows with a total', `A total such as COUNT or SUM squeezes many rows into one, but \`${name || 'a plain column'}\` still has one value per row. For one total overall, remove it. For one total per value, add it to GROUP BY.`)
  if (e.code === '42883' && /^procedure/.test(e.message)) return v('No procedure with that name', 'Check the spelling after CALL, the schema in front of it, and that you created the procedure first.')
  if (e.code === '42883') return v('Types do not match', `The database cannot use that function or comparison on those values: ${e.message}. Check the function name, and that numbers are compared with numbers and text with text.`)
  if (e.code === '22P02' && /for enum/.test(e.message)) return v(`${e.message.match(/"([^"]*)"$/)?.[1]} is not on the list`, `The type \`${e.message.match(/enum (\S+):/)?.[1]}\` only allows the words it was created with. Check the spelling and the capital letters.`)
  if (e.code === '22P02') return v('Text where a number belongs', `\`${name}\` is not a number, but it is being compared with a number column.`)
  return v('The database reported an error', e.message)
}

function close(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return false
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length] <= 2
}

export type Marked = { passed: boolean[]; verdict: Verdict }
type Runner = (seed: string, sql: string, inputs?: string[]) => Promise<RunResult>
/** Runs the learner's SQL, then tests each requirement on the database it made. */
export async function gradeBuild(step: BuildStep, sql: string, run: Runner, tables: Record<string, string[]>, lang: Lang = 'postgres'): Promise<Marked> {
  const none = step.checks.map(() => false), no = (title: string, why: string) => ({ passed: none, verdict: { ok: false, title, why } })
  if (!(lang === 'python' ? sql : tidy(sql)).replace(/;/g, '').trim()) return no('Nothing to run yet', 'Write your code first. The checklist shows what it needs.')
  const first = await run(step.setup, sql)
  if (!first.ok) return { passed: none, verdict: explainError(first.error, sql, tables, lang) }
  // Python checks run after the learner's code, without its printed lines. SQL checks run in the same script.
  const test = (code: string, probe: string) => (lang === 'python' ? run(`${step.setup}\n${code}`, probe) : run(step.setup, `${code}\n;${probe}`))
  const passed: boolean[] = []
  for (const c of step.checks) {
    const mine = await test(sql, c.probe)
    if (c.rejects) { passed.push(!mine.ok && (mine.error.code === c.rejects || (c.rejects === '23514' && mine.error.code === '22003'))); continue }
    const want = await test(step.solution, c.probe)
    passed.push(mine.ok && want.ok && JSON.stringify([mine.table?.rows, mine.out]) === JSON.stringify([want.table?.rows, want.out]))
  }
  const miss = step.checks[passed.indexOf(false)]
  return { passed, verdict: miss ? { ok: false, title: `Not yet: ${miss.label[0].toLowerCase()}${miss.label.slice(1)}`, why: miss.why } : { ok: true, title: 'It works', why: step.done } }
}

export function grade(step: CodeStep, sql: string, got: RunResult, want: Table, tables: Record<string, string[]>, lang: Lang = 'postgres'): Verdict {
  const caseMatters = lang !== 'mysql'
  const code = tidy(sql)
  const no = (title: string, why: string): Verdict => ({ ok: false, title, why })
  if (!code.replace(/;/g, '').trim()) return no('Nothing to run yet', 'Write a query first. Most start with SELECT.')
  const known = step.mistakes?.find((m) => m.when.test(code))
  if (!got.ok) {
    if (known && got.error.code !== 'TIMEOUT' && got.error.code !== 'ENGINE') return no('Not quite', known.why)
    return explainError(got.error, sql, tables, lang)
  }
  if (!got.table && known) return no('Not quite', known.why)
  if (!got.table?.cols.length) return no('No result came back', 'Your statement ran but did not return any rows. This task needs a SELECT.')
  const t = got.table
  const right = step.ordered
    ? t.rows.length === want.rows.length && t.rows.every((r, i) => sameRow(r, want.rows[i]))
    : sameSet(t.rows, want.rows)
  const named = !step.names || want.cols.every((c, i) => t.cols[i] === c)
  if (right && named) {
    const miss = step.must?.find((m) => !m.has.test(code))
    return miss ? no('Right rows, wrong route', miss.why) : { ok: true, title: 'Correct', why: step.done }
  }
  if (known) return no('Not quite', known.why)
  if (right) return no('Right values, wrong column name', `The task asks for ${want.cols.map((c) => `\`${c}\``).join(', ')}, but you returned ${t.cols.map((c) => `\`${c}\``).join(', ')}. Name a column with AS.`)
  if (t.cols.length !== want.cols.length) return no(`${plural(t.cols.length, 'column')} instead of ${want.cols.length}`, `The task needs ${want.cols.map((c) => `\`${c}\``).join(', ')}. You returned ${t.cols.map((c) => `\`${c}\``).join(', ')}. Change the list after SELECT.`)
  if (want.cols.length > 1 && [...t.cols].sort().join() === [...want.cols].sort().join() && t.cols.join() !== want.cols.join())
    return no('Columns in a different order', `The task lists them as ${want.cols.map((c) => `\`${c}\``).join(', ')}. SELECT returns columns in the order you write them.`)
  if (step.ordered && sameSet(t.rows, want.rows)) return no('Right rows, wrong order', 'You found the correct rows, but they are not sorted the way the task asks. Check the column in ORDER BY, and whether you need ASC or DESC.')
  if (t.rows.length > want.rows.length) return no(`Too many rows: ${t.rows.length} instead of ${want.rows.length}`, 'Your query lets through rows it should leave out. Read the condition again, and compare the extra rows with the expected result.')
  if (t.rows.length < want.rows.length) return no(`Too few rows: ${t.rows.length} instead of ${want.rows.length}`, `Your query leaves out rows that belong in the answer. The condition is too strict, or a value is spelled differently from the data. ${caseMatters ? ' Text comparisons care about capital letters.' : ''}`)
  return no('Same size, different values', 'You have the right number of rows and columns, but some values differ. Compare the two results below to find the column that is off.')
}
