import type { PGlite } from '@electric-sql/pglite'
import { bare, headers, isDdl, keeps, recall, solid, statements, translate, up, type Context, type Part, type Shape, type Tok } from './mysql-translate.ts'
import type { RunError, RunResult, Table } from './run.ts'

/** Lets the PostgreSQL engine answer the way MySQL does, for everything the MySQL courses teach.
 *  The tests run every query of the courses here and on real MariaDB and compare the answers. */

/** Inside these functions, every operator is written with its home, or it would find our own and never end.
 *  Text is compared like utf8mb4_0900_ai_ci: capitals and accents do not matter. A column with a _bin collation is exact. */
const compare = (name: string, op: string) => ['eq', 'ne'].includes(name) ? `CREATE FUNCTION mysql.${name}(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN coalesce(pg_catalog.right(pg_catalog.pg_collation_for(a), 3), '') OPERATOR(pg_catalog.=) 'bin' OR coalesce(pg_catalog.right(pg_catalog.pg_collation_for(b), 3), '') OPERATOR(pg_catalog.=) 'bin' THEN a COLLATE "C" OPERATOR(pg_catalog.${op}) b COLLATE "C" ELSE a COLLATE mysql.ci OPERATOR(pg_catalog.${op}) b COLLATE mysql.ci END $$;
CREATE OPERATOR mysql.${op} (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.${name});` : ''
const NUM = ['eq =', 'ne <>', 'lt <', 'gt >', 'le <=', 'ge >='].map((x) => x.split(' '))
/** Text next to a number is read as a number: '12 pcs' is 12, and 'abc' is 0. */
const numbers = ['int', 'bigint', 'numeric'].flatMap((t) => NUM.map(([n, op]) => `CREATE FUNCTION mysql.${n}(a text, b ${t}) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT mysql.num(a) OPERATOR(pg_catalog.${op}) b::numeric'; CREATE OPERATOR mysql.${op} (LEFTARG = text, RIGHTARG = ${t}, FUNCTION = mysql.${n});
CREATE FUNCTION mysql.${n}(a ${t}, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a::numeric OPERATOR(pg_catalog.${op}) mysql.num(b)'; CREATE OPERATOR mysql.${op} (LEFTARG = ${t}, RIGHTARG = text, FUNCTION = mysql.${n});`)).join('\n')
/** Conditions are the numbers 1 and 0. */
const truths = [['eq', '='], ['ne', '<>']].map(([n, op]) => `CREATE FUNCTION mysql.${n}(a boolean, b int) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a::int OPERATOR(pg_catalog.${op}) b'; CREATE OPERATOR mysql.${op} (LEFTARG = boolean, RIGHTARG = int, FUNCTION = mysql.${n});
CREATE FUNCTION mysql.${n}(a int, b boolean) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog.${op}) b::int'; CREATE OPERATOR mysql.${op} (LEFTARG = int, RIGHTARG = boolean, FUNCTION = mysql.${n});`).join('\n')
/** Dates in plain arithmetic become numbers such as 20250901. That is why MySQL has DATEDIFF and DATE_ADD. */
const dates = [['date', 'date'], ['date', 'int'], ['int', 'date'], ['timestamp', 'timestamp']].flatMap(([a, b]) => ['+', '-'].map((op) => { const n = `calc_${a}_${b}_${op === '+' ? 'plus' : 'minus'}`, f = (x: string, t: string) => t === 'date' ? `to_char(${x}, 'YYYYMMDD')::bigint` : t === 'int' ? x : `to_char(${x}, 'YYYYMMDDHH24MISS')::bigint`
  return `CREATE FUNCTION mysql.${n}(a ${a}, b ${b}) RETURNS bigint LANGUAGE sql IMMUTABLE AS $$ SELECT (${f('a', a)} OPERATOR(pg_catalog.${op}) ${f('b', b)})::bigint $$; CREATE OPERATOR mysql.${op} (LEFTARG = ${a}, RIGHTARG = ${b}, FUNCTION = mysql.${n});` })).join('\n')
const moves = ['+', '-'].map((op) => { const n = op === '+' ? 'later' : 'earlier'; return `CREATE FUNCTION mysql.${n}(a date, b interval) RETURNS date LANGUAGE sql IMMUTABLE AS 'SELECT (a OPERATOR(pg_catalog.${op}) b)::date'; CREATE OPERATOR mysql.${op} (LEFTARG = date, RIGHTARG = interval, FUNCTION = mysql.${n});
CREATE FUNCTION mysql.${n}(a timestamp, b mysql.hours) RETURNS timestamp LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog.${op}) (b).i'; CREATE OPERATOR mysql.${op} (LEFTARG = timestamp, RIGHTARG = mysql.hours, FUNCTION = mysql.${n});
CREATE FUNCTION mysql.${n}(a date, b mysql.hours) RETURNS timestamp LANGUAGE sql IMMUTABLE AS 'SELECT a::timestamp OPERATOR(pg_catalog.${op}) (b).i'; CREATE OPERATOR mysql.${op} (LEFTARG = date, RIGHTARG = mysql.hours, FUNCTION = mysql.${n});` }).join('\n')
const part = (name: string, body: string, type = 'int') => `CREATE FUNCTION mysql.${name}(d timestamp) RETURNS ${type} LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT ${body} $$;`

const SETUP = `CREATE SCHEMA mysql;
CREATE COLLATION mysql.ci (provider = icu, locale = '@colStrength=primary', deterministic = false);
CREATE COLLATION mysql.bin (provider = libc, locale = 'C');
CREATE FUNCTION mysql.div(a int, b int) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT round(a::numeric / nullif(b, 0), 4)';
CREATE FUNCTION mysql.div(a bigint, b bigint) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT round(a::numeric / nullif(b, 0), 4)';
CREATE FUNCTION mysql.div(a numeric, b numeric) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog./) nullif(b, 0)';
CREATE OPERATOR mysql./ (LEFTARG = int, RIGHTARG = int, FUNCTION = mysql.div);
CREATE OPERATOR mysql./ (LEFTARG = bigint, RIGHTARG = bigint, FUNCTION = mysql.div);
${(['smallint int', 'int smallint', 'smallint smallint', 'bigint int', 'int bigint', 'bigint smallint', 'smallint bigint']).map((x) => x.split(' ')).map(([a, b]) => `CREATE FUNCTION mysql.div(a ${a}, b ${b}) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT round(a::numeric / nullif(b, 0), 4)';
CREATE OPERATOR mysql./ (LEFTARG = ${a}, RIGHTARG = ${b}, FUNCTION = mysql.div);`).join('\n')}
CREATE OPERATOR mysql./ (LEFTARG = numeric, RIGHTARG = numeric, FUNCTION = mysql.div);
${compare('eq', '=')}
${compare('ne', '<>')}
CREATE FUNCTION mysql.lk(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN coalesce(pg_catalog.right(pg_catalog.pg_collation_for(a), 3), '') OPERATOR(pg_catalog.=) 'bin' OR coalesce(pg_catalog.right(pg_catalog.pg_collation_for(b), 3), '') OPERATOR(pg_catalog.=) 'bin' THEN a COLLATE "C" OPERATOR(pg_catalog.~~) b COLLATE "C" ELSE a COLLATE mysql.ci OPERATOR(pg_catalog.~~) b COLLATE mysql.ci END $$;
CREATE FUNCTION mysql.nlk(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT NOT mysql.lk(a, b)';
CREATE OPERATOR mysql.~~ (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.lk);
CREATE OPERATOR mysql.!~~ (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.nlk);
${['timestamp', 'date'].map((t) => `CREATE FUNCTION mysql.lk(a ${t}, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a::text LIKE b'; CREATE OPERATOR mysql.~~ (LEFTARG = ${t}, RIGHTARG = text, FUNCTION = mysql.lk); CREATE FUNCTION mysql.nlk(a ${t}, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a::text NOT LIKE b'; CREATE OPERATOR mysql.!~~ (LEFTARG = ${t}, RIGHTARG = text, FUNCTION = mysql.nlk); CREATE FUNCTION mysql.left(a ${t}, n int) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT pg_catalog.left(a::text, n)';`).join('\n')}
CREATE FUNCTION mysql.rx(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT a COLLATE "C" OPERATOR(pg_catalog.~*) b COLLATE "C"';
CREATE FUNCTION mysql.nrx(a text, b text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT NOT mysql.rx(a, b)';
CREATE OPERATOR mysql.~* (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.rx);
CREATE OPERATOR mysql.!~* (LEFTARG = text, RIGHTARG = text, FUNCTION = mysql.nrx);
CREATE FUNCTION mysql.num(a text) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT coalesce(pg_catalog.substring(a COLLATE "C", '^\\s*([-+]?(?:\\d+\\.?\\d*|\\.\\d+))')::numeric, CASE WHEN a IS NOT NULL THEN 0 END) $$;
${[['+', 'add'], ['-', 'less'], ['*', 'times']].map(([o, f]) => `CREATE FUNCTION mysql.${f}(a text, b int) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT mysql.num(a) OPERATOR(pg_catalog.${o}) b::numeric'; CREATE OPERATOR mysql.${o} (LEFTARG = text, RIGHTARG = int, FUNCTION = mysql.${f});`).join('\n')}
CREATE FUNCTION mysql.cmp(a text, b text) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT pg_catalog.bttextcmp(a COLLATE mysql.ci, b COLLATE mysql.ci)';
CREATE OPERATOR CLASS mysql.pairs FOR TYPE text USING btree AS OPERATOR 3 mysql.=, FUNCTION 1 mysql.cmp(text, text);
${numbers}
${truths}
CREATE FUNCTION mysql.toint(a numeric) RETURNS bigint LANGUAGE sql IMMUTABLE AS 'SELECT round(a)::bigint';
CREATE FUNCTION mysql.toint(a boolean) RETURNS bigint LANGUAGE sql IMMUTABLE AS 'SELECT a::int::bigint';
CREATE FUNCTION mysql.toint(a text) RETURNS bigint LANGUAGE sql IMMUTABLE AS 'SELECT trunc(mysql.num(a))::bigint';
CREATE FUNCTION mysql.str(a anyelement) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT a::text';
CREATE FUNCTION mysql.str(a boolean) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT a::int::text';
CREATE FUNCTION mysql.format(a numeric, b int) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ltrim(to_char(round(a, b), 'FM999,999,999,999,990' || CASE WHEN b OPERATOR(pg_catalog.>) 0 THEN '.' || repeat('0', b) ELSE '' END)) $$;
CREATE FUNCTION mysql.uniq(a text[], s text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT string_agg(v, s ORDER BY i) FROM (SELECT DISTINCT ON (v COLLATE mysql.ci) v, i FROM unnest(a) WITH ORDINALITY u(v, i) WHERE v IS NOT NULL ORDER BY v COLLATE mysql.ci, i) q $$;
CREATE FUNCTION mysql.substring_index(a text, d text, n int) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT array_to_string(CASE WHEN n OPERATOR(pg_catalog.>) 0 THEN p[1:n] ELSE p[greatest(cardinality(p) OPERATOR(pg_catalog.+) n OPERATOR(pg_catalog.+) 1, 1):] END, d) FROM (SELECT string_to_array(a, d) p) q $$;
CREATE FUNCTION mysql.addtrue(s bigint, b boolean) RETURNS bigint LANGUAGE sql IMMUTABLE AS 'SELECT CASE WHEN b IS NULL THEN s ELSE coalesce(s, 0) OPERATOR(pg_catalog.+) b::int END';
CREATE AGGREGATE mysql.sum(boolean) (SFUNC = mysql.addtrue, STYPE = bigint);
CREATE FUNCTION mysql.avgtrue(s bigint[], b boolean) RETURNS bigint[] LANGUAGE sql IMMUTABLE AS 'SELECT CASE WHEN b IS NULL THEN s ELSE ARRAY[s[1] OPERATOR(pg_catalog.+) b::int, s[2] OPERATOR(pg_catalog.+) 1] END';
CREATE FUNCTION mysql.avgdone(s bigint[]) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT round(s[1]::numeric OPERATOR(pg_catalog./) nullif(s[2], 0), 4)';
CREATE AGGREGATE mysql.avg(boolean) (SFUNC = mysql.avgtrue, STYPE = bigint[], FINALFUNC = mysql.avgdone, INITCOND = '{0,0}');
CREATE FUNCTION mysql.add(a boolean, b boolean) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT a::int OPERATOR(pg_catalog.+) b::int';
CREATE FUNCTION mysql.add(a int, b boolean) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT a OPERATOR(pg_catalog.+) b::int';
CREATE OPERATOR mysql.+ (LEFTARG = boolean, RIGHTARG = boolean, FUNCTION = mysql.add);
CREATE OPERATOR mysql.+ (LEFTARG = int, RIGHTARG = boolean, FUNCTION = mysql.add);
UPDATE pg_cast SET castcontext = 'a' WHERE castsource = 'boolean'::regtype AND casttarget = 'int'::regtype;
${['smallint', 'bigint', 'numeric'].map((t) => `CREATE FUNCTION mysql.to_${t}(b boolean) RETURNS ${t} LANGUAGE sql IMMUTABLE STRICT AS 'SELECT b::int::${t}'; CREATE CAST (boolean AS ${t}) WITH FUNCTION mysql.to_${t}(boolean) AS ASSIGNMENT;`).join(' ')}
CREATE TYPE mysql.hours AS (i interval);
CREATE FUNCTION mysql.iv(n numeric, u text) RETURNS interval LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT round(n)::int * CASE u WHEN 'DAY' THEN interval '1 day' WHEN 'WEEK' THEN interval '7 days' WHEN 'MONTH' THEN interval '1 month' WHEN 'QUARTER' THEN interval '3 months' ELSE interval '1 year' END $$;
CREATE FUNCTION mysql.clock(n numeric, u text) RETURNS mysql.hours LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT ROW(round(n)::int * CASE u WHEN 'HOUR' THEN interval '1 hour' WHEN 'MINUTE' THEN interval '1 minute' ELSE interval '1 second' END)::mysql.hours $$;
${dates}
${moves}
CREATE FUNCTION mysql.nodate(n bigint) RETURNS int LANGUAGE plpgsql AS $$ BEGIN IF n OPERATOR(pg_catalog.>) 0 THEN RAISE EXCEPTION 'Incorrect date value: ''0000-00-00''' USING ERRCODE = '22007'; END IF; RETURN 0; END $$;
${part('year', 'extract(year FROM d)::int')} ${part('month', 'extract(month FROM d)::int')} ${part('day', 'extract(day FROM d)::int')} ${part('dayofmonth', 'extract(day FROM d)::int')} ${part('quarter', 'extract(quarter FROM d)::int')} ${part('dayofyear', 'extract(doy FROM d)::int')}
${part('hour', 'extract(hour FROM d)::int')} ${part('minute', 'extract(minute FROM d)::int')} ${part('second', 'extract(second FROM d)::int')} ${part('dayofweek', 'extract(dow FROM d)::int + 1')} ${part('weekday', 'extract(isodow FROM d)::int - 1')}
${part('dayname', "to_char(d, 'FMDay')", 'text')} ${part('monthname', "to_char(d, 'FMMonth')", 'text')} ${part('last_day', "(date_trunc('month', d) + interval '1 month - 1 day')::date", 'date')}
CREATE FUNCTION mysql.hour(t time) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT extract(hour FROM t)::int';
CREATE FUNCTION mysql.minute(t time) RETURNS int LANGUAGE sql IMMUTABLE AS 'SELECT extract(minute FROM t)::int';
CREATE FUNCTION mysql.datediff(a timestamp, b timestamp) RETURNS int LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS 'SELECT a::date - b::date';
CREATE FUNCTION mysql.tsdiff(u text, a timestamp, b timestamp) RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT CASE u WHEN 'SECOND' THEN trunc(s) WHEN 'MINUTE' THEN trunc(s / 60) WHEN 'HOUR' THEN trunc(s / 3600) WHEN 'DAY' THEN trunc(s / 86400) WHEN 'WEEK' THEN trunc(s / 604800) WHEN 'MONTH' THEN m WHEN 'QUARTER' THEN trunc(m / 3) WHEN 'YEAR' THEN trunc(m / 12) END::bigint
  FROM (SELECT s, (n - CASE WHEN b >= a AND (extract(day FROM a), a::time) > (extract(day FROM b), b::time) THEN 1 WHEN b < a AND (extract(day FROM a), a::time) < (extract(day FROM b), b::time) THEN -1 ELSE 0 END)::numeric m FROM (SELECT extract(epoch FROM b - a) s, (extract(year FROM b) - extract(year FROM a)) * 12 + extract(month FROM b) - extract(month FROM a) n) x) y $$;
CREATE FUNCTION mysql.date_format(d timestamp, f text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT string_agg(CASE m[1]
  WHEN '%Y' THEN to_char(d, 'YYYY') WHEN '%y' THEN to_char(d, 'YY') WHEN '%m' THEN to_char(d, 'MM') WHEN '%c' THEN to_char(d, 'FMMM') WHEN '%M' THEN to_char(d, 'FMMonth') WHEN '%b' THEN to_char(d, 'Mon')
  WHEN '%d' THEN to_char(d, 'DD') WHEN '%e' THEN to_char(d, 'FMDD') WHEN '%D' THEN to_char(d, 'FMDDth') WHEN '%j' THEN to_char(d, 'DDD') WHEN '%W' THEN to_char(d, 'FMDay') WHEN '%a' THEN to_char(d, 'Dy') WHEN '%w' THEN extract(dow FROM d)::text WHEN '%H' THEN to_char(d, 'HH24') WHEN '%k' THEN to_char(d, 'FMHH24') WHEN '%h' THEN to_char(d, 'HH12') WHEN '%I' THEN to_char(d, 'HH12') WHEN '%l' THEN to_char(d, 'FMHH12') WHEN '%i' THEN to_char(d, 'MI') WHEN '%s' THEN to_char(d, 'SS') WHEN '%S' THEN to_char(d, 'SS') WHEN '%p' THEN to_char(d, 'AM') WHEN '%T' THEN to_char(d, 'HH24:MI:SS') WHEN '%r' THEN to_char(d, 'HH12:MI:SS AM')
  ELSE CASE WHEN left(m[1], 1) = '%' THEN substr(m[1], 2) ELSE m[1] END END, '') FROM regexp_matches(f, '%.|[^%]+', 'g') m $$;
CREATE FUNCTION mysql.time_format(t time, f text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT mysql.date_format(date '2000-01-01' OPERATOR(pg_catalog.+) t, f) $$;`
/** Ids typed by hand push AUTO_INCREMENT forward, as in MySQL. */
const sync = (seq: string, t: string, c: string) => `SELECT setval('${seq}', GREATEST((SELECT max("${c}") FROM public."${t}"), (SELECT last_value - CASE WHEN is_called THEN 0 ELSE 1 END FROM ${seq}), 0) + 1, false)`
const SHAPE = `SELECT json_object_agg(t, json_build_object('cols', cols, 'keys', keys, 'checks', checks)) FROM (SELECT c.relname t,
  (SELECT json_agg(json_build_object('name', a.attname, 'type', coalesce(split_part(col_description(c.oid, a.attnum), '|', 1), ''), 'auto', CASE WHEN a.attidentity::text OPERATOR(pg_catalog.<>) '' THEN pg_get_serial_sequence(quote_ident(c.relname), a.attname) END, 'kind', format_type(a.atttypid, a.atttypmod)) ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped) cols,
  (SELECT coalesce(json_agg(json_build_object('name', k.conname, 'primary', k.contype::text OPERATOR(pg_catalog.=) 'p', 'cols', (SELECT json_agg(a.attname ORDER BY x.n) FROM unnest(k.conkey) WITH ORDINALITY x(num, n) JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = x.num))), '[]') FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype IN ('p', 'u')) keys,
  (SELECT coalesce(json_agg(k.conname), '[]') FROM pg_constraint k WHERE k.conrelid = c.oid) checks
  FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'v')) q`

/** What follows this mark is ours and is not translated. */
export const RAW = '\u0001'
const ready = new WeakSet<PGlite>()
export async function runMysql(db: PGlite, seed: string, sql: string): Promise<RunResult> {
  if (!ready.has(db)) { await db.exec(SETUP); ready.add(db) }
  await db.exec('ROLLBACK').catch(() => {})
  await db.exec('DISCARD ALL')
  await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; SET search_path = public, mysql, pg_catalog')
  let table: Table | null = null, shape: Shape | undefined, open = false, now: Tok[] = []
  const know = async (): Promise<Shape> => shape ??= ((await db.exec(SHAPE, { rowMode: 'array' })).at(-1)!.rows as unknown as [string | null][]).map(([v]) => (typeof v === 'string' ? JSON.parse(v) : v ?? {}) as Shape)[0]
  const run = async (p: string) => {
    const r = (await db.exec(p, { rowMode: 'array' })).at(-1)
    if (r?.fields.length) table = { cols: r.fields.map((f) => f.name), rows: (r.rows as unknown as unknown[][]).map((row) => row.map((v, i) => show(v, r.fields[i].dataTypeID))) }
  }
  /** With two unique keys, only trying shows which one is hit. */
  const attempt = async (p: Part) => {
    if (typeof p === 'string') return run(p)
    for (const [i, one] of p.any.entries()) {
      if (open) await db.exec('SAVEPOINT my_try')
      try { return await run(one) } catch (e) { if (open) await db.exec('ROLLBACK TO SAVEPOINT my_try'); if (i === p.any.length - 1 || (e as { code?: string }).code !== '23505') throw e }
    }
  }
  /** Names set with SET @name. */
  const kept: Record<string, Tok> = {}
  const context: Context = { shape: {}, mine: false, last: '0' }
  const go = async (text: string) => {
    const [mine, own] = text.split(RAW)
    for (const typed of statements(mine)) {
      now = typed; context.shape = await know()
      const keep = keeps(typed)
      if (keep) {
        const shown = table; for (const p of translate(recall(keep.value, kept), context)) await attempt(p)
        const v = (table as Table | null)?.rows[0]?.[0] ?? null
        kept[keep.name] = v === null ? { k: 'word', t: 'NULL' } : /^-?\d+(\.\d+)?$/.test(v) ? { k: 'num', t: v } : { k: 'str', t: `'${v.replace(/'/g, "''")}'` }
        table = shown; continue
      }
      const t = recall(typed, kept)
      const word = up(t[0]), ddl = isDdl(t), parts = translate(t, context)
      // CREATE, ALTER and DROP save an open transaction by themselves.
      if (ddl && open) { await db.exec('COMMIT'); open = false }
      const goal = word === 'INSERT' ? bare(solid(t).slice(1).find((x) => !['INTO', 'IGNORE'].includes(up(x)))) : '', auto = context.shape[goal]?.cols.find((c) => c.auto)
      const next = async () => String(((await db.exec(`SELECT last_value FROM ${auto!.auto}`, { rowMode: 'array' })).at(-1)!.rows as unknown as unknown[][])[0][0]), before = auto && await next()
      for (const p of parts) await attempt(p)
      const shown = headers(typed), t2 = table as Table | null
      if (shown && t2?.cols.length === shown.length) t2.cols = t2.cols.map((n, i) => shown[i] ?? n)
      if (word === 'START' || word === 'BEGIN') open = true
      if (word === 'COMMIT' || (word === 'ROLLBACK' && !solid(t).some((x) => up(x) === 'TO'))) open = false
      if (auto) { if (await next() !== before || !solid(t).some((x) => bare(x) === auto.name)) context.last = before!; await db.exec(sync(auto.auto!, goal, auto.name)) }
      if (ddl) shape = undefined
    }
    if (own) await run(own)
  }
  await go(seed); table = null; context.mine = true; context.last = '0'
  try { await go(sql); return { ok: true, table } } catch (e) { return { ok: false, error: native(e as Raw, now, context.shape) } }
}

type Raw = { code?: string; message?: string; constraint?: string; detail?: string; table?: string; column?: string }
/** Adds what the MySQL client would print, so a person can look it up at work. */
function native(e: Raw, t: Tok[], shape: Shape): RunError {
  const code = e.code || '42601', message = e.code ? e.message ?? String(e) : `syntax error at or near "${t[0]?.t ?? ''}"`, rule = e.constraint ?? '', [, kind, col] = /^my_(enum|range)\.(.*)$/.exec(rule) ?? [], name = message.match(/"([^"]+)"/)?.[1] ?? ''
  const values = e.detail?.match(/\)=\((.*)\) (?:already|is dup)/)?.[1].split(', ').join('-'), written = solid(t).some((x) => x.k !== 'str' && x.t.replace(/"/g, '').toLowerCase() === name)
  const hint = code === '23505' ? `1062: Duplicate entry '${values ?? ''}' for key '${/_pkey$/.test(rule) ? `${e.table}.PRIMARY` : rule}'`
    : code === '23503' || code === '23001' ? /still referenced|violates RESTRICT/.test(message) || /still referenced/.test(e.detail ?? '') ? '1451: Cannot delete or update a parent row: a foreign key constraint fails' : '1452: Cannot add or update a child row: a foreign key constraint fails'
    : code === '23502' ? (up(t[0]) === 'ALTER' ? '1138: Invalid use of NULL value' : written || !solid(t).some((x) => x.t === '(') ? `1048: Column '${name}' cannot be null` : `1364: Field '${name}' doesn't have a default value`)
    : code === '23514' ? (kind === 'enum' ? `1265: Data truncated for column '${col}' at row 1` : kind === 'range' ? `1264: Out of range value for column '${col}' at row 1` : `3819: Check constraint '${rule}' is violated`)
    : code === '42703' && up(t[0]) === 'ALTER' ? `1091: Can't DROP '${name}'; check that column/key exists`
    : code === '22001' && up(t[0]) !== 'ALTER' ? '1406: Data too long for column' : code === '22003' ? '1264: Out of range value for column' : code === '22007' || code === '22008' ? '1292: Incorrect date value' : code === '428C9' ? `3105: The value specified for generated column '${name}' is not allowed`
    : code === '42P01' && /relation/.test(message) ? `1146: Table '${name}' doesn't exist` : code === '42601' && /^INSERT has|same length/.test(message) ? "1136: Column count doesn't match value count at row 1" : code === '42601' && /UNION/.test(message) ? '1222: The used SELECT statements have a different number of columns' : code === '42601' ? '1064: You have an error in your SQL syntax' : code === '42703' ? `1054: Unknown column '${message.match(/column "?([\w.]+)"?/)?.[1] ?? name}'` : undefined
  return { code: kind === 'range' ? '22003' : code === '23001' ? '23503' : code, message, hint }
}
function show(v: unknown, type: number): string | null {
  if (v === null || v === undefined) return null
  if (type === 16) return v ? '1' : '0'
  const s = String(v)
  return type === 1700 && /\.\d{5,}$/.test(s) ? (Math.round(+s * 1e4) / 1e4).toFixed(4) : s
}
