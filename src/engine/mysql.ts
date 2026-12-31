import type { PGlite } from '@electric-sql/pglite'
import type { RunResult, Table } from './run.ts'

/** Lets the PostgreSQL engine answer the way MySQL does, for everything the MySQL course teaches.
 *  The tests run every query of the course here and on real MariaDB and compare the answers. */

type Tok = { k: 'word' | 'quoted' | 'str' | 'num' | 'op' | 'gap'; t: string }
const RE = /(--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|\s+)|('(?:[^'\\]|''|\\.)*'|"(?:[^"\\]|""|\\.)*")|(`[^`]*`)|(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][\w$]*)|(<=>|<>|!=|<=|>=|[\s\S])/g
export function lex(sql: string): Tok[] {
  return [...sql.matchAll(RE)].map((m): Tok => {
    if (m[1]) return { k: 'gap', t: /^\s/.test(m[1]) ? m[1] : ' ' }
    if (m[2]) return { k: 'str', t: `'${m[2].slice(1, -1).replace(/\\(.)/g, '$1').replace(m[2][0] === '"' ? /""/g : /''/g, m[2][0]).replace(/'/g, "''")}'` }
    if (m[3]) return { k: 'quoted', t: `"${m[3].slice(1, -1)}"` }
    return { k: m[4] ? 'num' : m[5] ? 'word' : 'op', t: m[0] }
  })
}
const join = (t: Tok[]) => t.map((x) => x.t).join('')
const up = (t?: Tok) => (t?.k === 'word' ? t.t.toUpperCase() : t?.t ?? '')
/** Splits at the top level only, never inside brackets. */
function split(t: Tok[], at: (x: Tok) => boolean) {
  const out: Tok[][] = [[]]
  let depth = 0
  for (const x of t) {
    if (x.t === '(') depth++
    if (x.t === ')') depth--
    if (depth === 0 && x.t !== ')' && at(x)) out.push([]); else out.at(-1)!.push(x)
  }
  return out
}
const comma = (x: Tok) => x.t === ','
const solid = (t: Tok[]) => t.filter((x) => x.k !== 'gap')
const raw = (t: string): Tok => ({ k: 'op', t })
const closing = (t: Tok[], open: number) => { for (let i = open, d = 0; i < t.length; i++) { if (t[i].t === '(') d++; if (t[i].t === ')' && --d === 0) return i } return -1 }

function calls(t: Tok[]): Tok[] {
  const out: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    const w = up(t[i]), end = t[i + 1]?.t === '(' ? closing(t, i + 1) : -1
    if (end > 0 && ['IFNULL', 'CONCAT', 'IF', 'CURDATE', 'DATE_ADD', 'DATE_SUB'].includes(w)) {
      const args = split(t.slice(i + 2, end), comma).map((a) => join(calls(a)).trim())
      const sql = w === 'IFNULL' ? `COALESCE(${args.join(', ')})` : w === 'CONCAT' ? `(''||${args.map((a) => `(${a})`).join('||')})` : w === 'IF' ? `(CASE WHEN ${args[0]} THEN ${args[1]} ELSE ${args[2]} END)`
        : w === 'CURDATE' ? 'CURRENT_DATE' : `(CAST(${args[0]} AS date) ${w === 'DATE_ADD' ? '+' : '-'} ${args[1]})::date`
      out.push(raw(sql)); i = end; continue
    }
    if (w === 'INTERVAL') { const [n, u] = solid(t.slice(i + 1)); if (n?.k === 'num' && u) { out.push(raw(`INTERVAL '${n.t} ${u.t}'`)); i = t.indexOf(u, i); continue } }
    if (w === 'TRUE') out.push(raw('1')); else if (w === 'FALSE') out.push(raw('0'))
    else out.push(t[i])
  }
  return out
}

/** MySQL sorts missing values first, and HAVING may use the short names from SELECT. */
function clauses(t: Tok[]): Tok[] {
  let depth = 0
  const at: Record<string, number> = {}
  t.forEach((x, i) => {
    if (x.t === '(') depth++; if (x.t === ')') depth--
    if (depth === 0 && ['SELECT', 'FROM', 'HAVING', 'ORDER', 'LIMIT'].includes(up(x))) at[up(x)] ??= i
  })
  if (at.LIMIT !== undefined) {
    const [a, c, b] = solid(t.slice(at.LIMIT + 1))
    if (c?.t === ',' && b) t = [...t.slice(0, at.LIMIT), raw(`LIMIT ${b.t} OFFSET ${a.t}`)]
  }
  if (at.ORDER !== undefined) {
    const by = t.findIndex((x, i) => i > at.ORDER && up(x) === 'BY'), end = at.LIMIT ?? t.length
    const items = split(t.slice(by + 1, end), comma).map((i) => `${join(i).trimEnd()} NULLS ${up(solid(i).at(-1)) === 'DESC' ? 'LAST' : 'FIRST'}`)
    if (by > 0 && solid(t.slice(by + 1, end)).length) t = [...t.slice(0, by + 1), raw(`${items.join(',')} `), ...t.slice(end)]
  }
  if (at.HAVING !== undefined && at.FROM !== undefined) {
    const names = new Map(split(t.slice(at.SELECT + 1, at.FROM), comma).flatMap((c) => { const s = solid(c); return up(s.at(-2)) === 'AS' ? [[s.at(-1)!.t.toLowerCase(), join(c.slice(0, c.findLastIndex((x) => up(x) === 'AS')))] as const] : [] }))
    const end = at.ORDER ?? at.LIMIT ?? t.length
    t = t.map((x, i) => (i > at.HAVING && i < end && x.k === 'word' && t[i + 1]?.t !== '(' && names.has(x.t.toLowerCase()) ? raw(`(${names.get(x.t.toLowerCase())})`) : x))
  }
  return t
}

const oops = (code: string, message: string) => Object.assign(new Error(message), { code })
const TYPES: Record<string, string> = { DATETIME: 'timestamp(0)', TIMESTAMP: 'timestamp(0)', TINYINT: 'smallint', BOOLEAN: 'smallint', BOOL: 'smallint', DOUBLE: 'double precision', MEDIUMTEXT: 'text', LONGTEXT: 'text' }
/** Rewrites the column list of CREATE TABLE and remembers the MySQL type names for DESCRIBE. */
function createTable(t: Tok[]) {
  const s = solid(t), open = t.findIndex((x) => x.t === '('), end = closing(t, open)
  const name = s[up(s[2]) === 'IF' ? 5 : 2]?.t
  if (open < 0 || end < 0 || !name) return [join(t)]
  const notes: string[] = []
  const cols = split(t.slice(open + 1, end), comma).map((c) => {
    const w = solid(c)
    if (!w.length) return ''
    if (['PRIMARY', 'FOREIGN', 'UNIQUE', 'CHECK', 'CONSTRAINT', 'KEY', 'INDEX'].includes(up(w[0]))) return join(c)
    if (!w[1]) return join(c)
    const type = up(w[1]), hasArgs = w[2]?.t === '(', close = hasArgs ? closing(w, 2) : 1
    const args = hasArgs ? w.slice(3, close).map((x) => x.t).join('') : '', rest = calls(w.slice(close + 1))
    if (type === 'VARCHAR' && !hasArgs) throw oops('MY001', 'VARCHAR needs a length')
    const auto = rest.some((x) => up(x) === 'AUTO_INCREMENT')
    if (auto && !rest.some((x) => ['PRIMARY', 'UNIQUE'].includes(up(x))) && !split(t.slice(open + 1, end), comma).some((k) => up(solid(k)[0]) === 'PRIMARY')) throw oops('MY002', 'AUTO_INCREMENT needs a key')
    const shown = `${({ BOOLEAN: 'tinyint(1)', BOOL: 'tinyint(1)', INTEGER: 'int' } as Record<string, string>)[type] ?? type.toLowerCase()}${hasArgs ? `(${args})` : ''}`
    notes.push(`COMMENT ON COLUMN ${name}.${w[0].t} IS '${`${shown}|${auto ? 'auto_increment' : ''}`.replace(/'/g, "''")}'`)
    const sql = type === 'ENUM' ? `text CHECK (${w[0].t} IN (${args}))` : TYPES[type] ?? `${w[1].t}${hasArgs ? `(${args})` : ''}`
    return `${w[0].t} ${sql} ${auto ? 'GENERATED BY DEFAULT AS IDENTITY ' : ''}${rest.filter((x) => up(x) !== 'AUTO_INCREMENT').map((x) => x.t).join(' ')}`
  })
  return [`CREATE TABLE ${name} (${cols.join(', ')})`, ...notes]
}

const describe = (t: string) => `SELECT a.attname AS "Field", split_part(col_description(c.oid, a.attnum), '|', 1) AS "Type", CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END AS "Null",
  COALESCE((SELECT CASE k.contype WHEN 'p' THEN 'PRI' WHEN 'u' THEN 'UNI' ELSE 'MUL' END FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype IN ('p','u','f') AND a.attnum = k.conkey[1] ORDER BY k.contype = 'p' DESC, k.contype = 'u' DESC LIMIT 1), '') AS "Key",
  (SELECT regexp_replace(regexp_replace(pg_get_expr(d.adbin, d.adrelid), '::.*', ''), '^''(.*)''$', '\\1') FROM pg_attrdef d WHERE d.adrelid = c.oid AND d.adnum = a.attnum) AS "Default", split_part(col_description(c.oid, a.attnum), '|', 2) AS "Extra"
  FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid WHERE c.oid = 'public.${t}'::regclass AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`

export function translate(sql: string): string[][] {
  const all = lex(sql)
  all.forEach((x, i) => {
    if (x.t === '|' && all[i + 1]?.t === '|') throw oops('MY003', 'Use CONCAT')
    if ((x.t === ':' && all[i + 1]?.t === ':') || ['ILIKE', 'RETURNING', 'IDENTITY'].includes(up(x))) throw oops('MY004', 'Not MySQL')
  })
  return split(all, (x) => x.t === ';').filter((s) => solid(s).length).map((s) => {
    const w = solid(s), a = up(w[0]), b = up(w[1])
    if (a === 'SHOW' && b === 'TABLES') return [`SELECT relname AS "Tables" FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','v') ORDER BY 1`]
    if ((a === 'DESCRIBE' || a === 'DESC') && w[1]) return [describe(w[1].t.replace(/"/g, ''))]
    if (a === 'USE' || ((a === 'CREATE' || a === 'DROP') && b === 'DATABASE')) return []
    if (a === 'CREATE' && b === 'TABLE') return createTable(s)
    if (a === 'START' || a === 'BEGIN' || a === 'COMMIT' || a === 'ROLLBACK') return [join(s)]
    if (a === 'CREATE' && b === 'VIEW') { const i = s.findIndex((x) => up(x) === 'SELECT'); return [join(s.slice(0, i)) + join(clauses(calls(s.slice(i))))] }
    return [join(clauses(calls(s)))]
  })
}

const SETUP = `CREATE SCHEMA mysql;
CREATE FUNCTION mysql.div(a int, b int) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT round(a::numeric / nullif(b, 0), 4)';
CREATE FUNCTION mysql.div(a bigint, b bigint) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT round(a::numeric / nullif(b, 0), 4)';
CREATE FUNCTION mysql.div(a numeric, b numeric) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog./) nullif(b, 0)';
CREATE OPERATOR mysql./ (LEFTARG = int, RIGHTARG = int, FUNCTION = mysql.div);
CREATE OPERATOR mysql./ (LEFTARG = bigint, RIGHTARG = bigint, FUNCTION = mysql.div);
CREATE OPERATOR mysql./ (LEFTARG = numeric, RIGHTARG = numeric, FUNCTION = mysql.div);
CREATE FUNCTION mysql.eq(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT lower(a) OPERATOR(pg_catalog.=) lower(b)';
CREATE FUNCTION mysql.ne(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT lower(a) OPERATOR(pg_catalog.<>) lower(b)';
CREATE FUNCTION mysql.lk(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog.~~*) b';
CREATE FUNCTION mysql.nlk(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog.!~~*) b';
CREATE OPERATOR mysql.= (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.eq);
CREATE OPERATOR mysql.<> (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.ne);
CREATE OPERATOR mysql.~~ (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.lk);
CREATE OPERATOR mysql.!~~ (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.nlk);
CREATE FUNCTION mysql.year(d timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT extract(year FROM d)::int';
CREATE FUNCTION mysql.month(d timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT extract(month FROM d)::int';
CREATE FUNCTION mysql.day(d timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT extract(day FROM d)::int';
CREATE FUNCTION mysql.dayname(d timestamp) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT to_char(d, ''FMDay'')';
CREATE FUNCTION mysql.monthname(d timestamp) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT to_char(d, ''FMMonth'')';
CREATE FUNCTION mysql.datediff(a timestamp, b timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT a::date - b::date';
CREATE FUNCTION mysql.date_format(d timestamp, f text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT string_agg(CASE m[1]
  WHEN '%Y' THEN to_char(d, 'YYYY') WHEN '%y' THEN to_char(d, 'YY') WHEN '%m' THEN to_char(d, 'MM') WHEN '%c' THEN to_char(d, 'FMMM') WHEN '%M' THEN to_char(d, 'FMMonth') WHEN '%b' THEN to_char(d, 'Mon')
  WHEN '%d' THEN to_char(d, 'DD') WHEN '%e' THEN to_char(d, 'FMDD') WHEN '%W' THEN to_char(d, 'FMDay') WHEN '%a' THEN to_char(d, 'Dy') WHEN '%H' THEN to_char(d, 'HH24') WHEN '%h' THEN to_char(d, 'HH12') WHEN '%i' THEN to_char(d, 'MI') WHEN '%s' THEN to_char(d, 'SS') WHEN '%p' THEN to_char(d, 'AM')
  ELSE m[1] END, '') FROM regexp_matches(f, '%.|[^%]+', 'g') m $$;`
/** Ids typed by hand push AUTO_INCREMENT forward, as in MySQL. */
const SYNC = `DO $$ DECLARE r record; BEGIN FOR r IN SELECT c.relname t, a.attname c FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid WHERE c.relnamespace = 'public'::regnamespace AND a.attidentity <> '' LOOP
  EXECUTE format('SELECT setval(pg_get_serial_sequence(%L, %L), GREATEST((SELECT max(%I) FROM public.%I), 0) + 1, false)', r.t, r.c, r.c, r.t); END LOOP; END $$`

/** What follows this mark is ours and is not translated. */
export const RAW = '\u0001'
const ready = new WeakSet<PGlite>()
export async function runMysql(db: PGlite, seed: string, sql: string): Promise<RunResult> {
  if (!ready.has(db)) { await db.exec(SETUP); ready.add(db) }
  await db.exec('ROLLBACK').catch(() => {})
  await db.exec('DISCARD ALL')
  await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; SET search_path = public, mysql, pg_catalog')
  let table: Table | null = null
  const go = async (text: string) => {
    const [mine, own] = text.split(RAW)
    for (const parts of [...translate(mine), ...(own ? [[own]] : [])]) {
      for (const p of parts) {
        const r = (await db.exec(p, { rowMode: 'array' })).at(-1)
        if (r?.fields.length) table = { cols: r.fields.map((f) => f.name), rows: (r.rows as unknown as unknown[][]).map((row) => row.map((v, i) => show(v, r.fields[i].dataTypeID))) }
      }
      if (/^\s*insert/i.test(parts[0] ?? '')) await db.exec(SYNC)
    }
  }
  await go(seed); table = null
  try { await go(sql); return { ok: true, table } } catch (e) {
    const x = e as { code?: string; message?: string }
    return { ok: false, error: { code: x.code ?? '', message: x.message ?? String(e) } }
  }
}
function show(v: unknown, type: number): string | null {
  if (v === null || v === undefined) return null
  if (type === 16) return v ? '1' : '0'
  const s = String(v)
  return type === 1700 && /\.\d{5,}$/.test(s) ? (Math.round(+s * 1e4) / 1e4).toFixed(4) : s
}
