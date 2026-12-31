import type { BuildStep, CodeStep, Lang } from '../content/types.ts'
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

const MYSQL: Record<string, [string, string]> = {
  MY001: ['VARCHAR needs a length', 'MySQL wants to know the longest text the column may hold, such as `VARCHAR(80)`.'],
  MY002: ['AUTO_INCREMENT needs a key', 'Only a key column can count up by itself. Write `AUTO_INCREMENT PRIMARY KEY`.'],
  MY003: ['That is not how MySQL joins text', 'In MySQL, `||` means OR. Use `CONCAT(a, b)` to join text.'],
  MY004: ['MySQL does not know that', 'That spelling belongs to PostgreSQL. MySQL has no `ILIKE`, `::`, `RETURNING` in this form, or `SERIAL` tricks. Use the way shown in the lesson.'],
}
export function explainError(e: RunError, sql: string, tables: Record<string, string[]>, lang: Lang = 'postgres'): Verdict {
  if (lang === 'python') return explainPython(e, sql)
  const v = (title: string, why: string): Verdict => ({ ok: false, title, why })
  const name = e.message.match(/"([^"]+)"/)?.[1] ?? e.message.match(/column (?:\w+\.)?(\w+) does not exist/)?.[1] ?? ''
  if (e.code === 'TIMEOUT') return v('That query ran too long', 'It was stopped after 8 seconds and the database was restarted. Check for something that repeats without an end, then try again.')
  if (e.code === 'ENGINE') return v('The database did not start', `${e.message} Reload the page to try again. Your progress is saved.`)
  if (/[\u2018\u2019\u201C\u201D]/.test(sql)) return v('Curly quotes in your query', "SQL only understands straight quotes: `'`. Curly ones usually come from pasting out of a document or a phone keyboard.")
  if (e.code.startsWith('MY')) return v(...MYSQL[e.code])
  if (e.code === '22001') return v('That text is too long', `The column only holds ${e.message.match(/\((\d+)\)/)?.[1] ?? 'a few'} characters. Shorten the value, or give the column more room.`)
  if (e.code === '23514' && lang === 'mysql' && /_check"/.test(e.message)) return v('The table refused a value', 'A value is not in the ENUM list of its column, or it breaks a CHECK rule. Compare the values with the rules of the table.')
  if (e.code === '428C9') return v('That id is made for you', 'This column numbers itself with GENERATED ALWAYS. Leave it out of the INSERT, both the name and the value.')
  if (/SELECT DISTINCT ON/.test(e.message)) return v('DISTINCT ON and ORDER BY disagree', 'The columns in the brackets of DISTINCT ON must also come first in ORDER BY. After them, add the column that decides which row is kept.')
  if (e.code === '42P20' && /not allowed in/.test(e.message)) return v('A window function cannot go there', 'WHERE, GROUP BY and HAVING run before window functions. Work out the value in a CTE first, then filter in the query below it.')
  if (e.code === '42P20' && /cannot be nested/.test(e.message)) return v('One window function inside another', 'Work out the inner one in a CTE and give it a name. Then use that name in the next step.')
  if (e.code === '42P20') return v('The window does not add up', `The database says: ${e.message}. Check what is inside the brackets after OVER, and that a frame starts before it ends.`)
  if (e.code === '42809' && /OVER clause/.test(e.message)) return v('OVER is missing', 'This is a window function. It needs `OVER (...)` right after it, to say which rows it may look at.')
  if (e.code === '42704' && /window/.test(e.message)) return v(`No window called ${name}`, 'After OVER, write brackets with the rules inside, or define the name with a WINDOW clause.')
  if (e.code === '0A000' && /DISTINCT is not implemented/.test(e.message)) return v('No DISTINCT in a window', 'PostgreSQL cannot count different values with OVER. Count them per group in a CTE with GROUP BY, then join the result.')
  if (e.code === '0A000' && /OVER is not supported/.test(e.message)) return v('This one needs GROUP BY', 'In PostgreSQL, PERCENTILE_CONT works on groups, not with OVER. Use GROUP BY, and join the result if you need it on every row.')
  if (e.code === '0A000' && /FILTER is not implemented/.test(e.message)) return v('FILTER does not fit here', 'FILTER works with totals such as COUNT and SUM, not with functions such as RANK or LAG.')
  if (e.code === '42P19') return v('The repeating part is not allowed', /non-recursive/.test(e.message) ? 'The first part of a recursive query must not read from the query itself. Start with plain rows, then write UNION ALL, then the part that repeats.' : /aggregate/.test(e.message) ? 'The repeating part cannot use a total such as MAX or COUNT. Work row by row there, and add up in the main query.' : `The database says: ${e.message}. In the repeating part, read from the query itself once, with a plain JOIN.`)
  if (e.code === '42P01' && /WITH RECURSIVE/.test(e.hint ?? '')) return v('RECURSIVE is missing', `The step \`${name}\` reads from itself. That needs the words \`WITH RECURSIVE\` at the top.`)
  if (e.code === '42P01' && /LATERAL/.test(e.hint ?? '')) return v('LATERAL is missing', `The subquery uses \`${name}\`, which is outside its brackets. Write \`LATERAL\` before the bracket to allow that.`)
  if (e.code === '42804' && /recursive query/.test(e.message)) return v('The two parts have different types', 'In a recursive query, each column must have the same type in the first part and in the repeating part. Adding an INTERVAL to a date gives a timestamp, so turn it back with `::date`. For text, start with `::text`.')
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
  if (e.code === '23503') return v('That id does not exist', /still referenced/.test(e.message) ? 'Other rows still point at this one, so the database will not let it go. Deal with those rows first.' : 'The foreign key did its job: it refused a row that points at something missing. Check the id numbers, and create the row it points at first.')
  if (e.code === '23505') return v('That value is already taken', 'This column must be different in every row, and the value is used already. Check your ids for a repeat.')
  if (e.code === '23502') return v(`${name} cannot be empty`, `The \`${name}\` column is NOT NULL, so every row needs a value there.`)
  if (e.code === '23514') return v('A CHECK rule refused that row', 'A value breaks a rule set on the table, such as "more than 0". Look at the CHECK rules and at the values.')
  if (e.code === '42P07') return v(`${name} already exists`, 'Each table or view name can be used once. Your code starts from a fresh database on every run, so you only need to create it one time.')
  if (e.code === '42704') return v(`Unknown type ${name}`, `The database has no type called \`${name}\`. The common ones are \`int\`, \`numeric\`, \`text\`, \`date\` and \`boolean\`.`)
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
    if (c.rejects) { passed.push(!mine.ok && mine.error.code === c.rejects); continue }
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
