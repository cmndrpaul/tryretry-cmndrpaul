import type { PGlite } from '@electric-sql/pglite'
import { bare, headers, is, isDdl, oops, recall, solid, split, statements, translate, up, type Context, type Part, type Shape, type Tok } from './mysql-translate.ts'
import { bind, careful, inUse, makeFunction, makeTrigger, programKind, readProgram, tablesIn, targets, type Goal, type Program, type Stmt, type Var } from './mysql-program.ts'
import { rights, type Rights } from './mysql-rights.ts'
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
CREATE CAST (text AS jsonb) WITH INOUT AS ASSIGNMENT;
CREATE CAST (character varying AS jsonb) WITH INOUT AS ASSIGNMENT;
CREATE TYPE mysql.hours AS (i interval);
CREATE FUNCTION mysql.iv(n numeric, u text) RETURNS interval LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT round(n)::int * CASE u WHEN 'DAY' THEN interval '1 day' WHEN 'WEEK' THEN interval '7 days' WHEN 'MONTH' THEN interval '1 month' WHEN 'QUARTER' THEN interval '3 months' ELSE interval '1 year' END $$;
CREATE FUNCTION mysql.clock(n numeric, u text) RETURNS mysql.hours LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT ROW(round(n)::int * CASE u WHEN 'HOUR' THEN interval '1 hour' WHEN 'MINUTE' THEN interval '1 minute' ELSE interval '1 second' END)::mysql.hours $$;
${dates}
${moves}
CREATE FUNCTION mysql.jtext(j jsonb, p text[]) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN pg_catalog.jsonb_typeof(j OPERATOR(pg_catalog.#>) p) OPERATOR(pg_catalog.=) 'null' THEN 'null' ELSE j OPERATOR(pg_catalog.#>>) p END $$;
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
CREATE FUNCTION mysql.time_format(t time, f text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT mysql.date_format(date '2000-01-01' OPERATOR(pg_catalog.+) t, f) $$;
CREATE FUNCTION mysql.fired(t text) RETURNS boolean LANGUAGE sql SET search_path = pg_catalog AS $$ SELECT pg_trigger_depth() = cardinality(string_to_array(current_setting('my.used', true), ';')) AND '>' || t = ANY (string_to_array(split_part(current_setting('my.used'), ';', -1), ',')) $$;
CREATE FUNCTION mysql.enter(goals text, used text) RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog AS $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY string_to_array(goals, ',') LOOP IF t = ANY (string_to_array(translate(current_setting('my.used'), ';', ','), ',')) THEN RAISE EXCEPTION '%', t USING ERRCODE = 'MY048'; END IF; END LOOP;
  PERFORM set_config('my.used', current_setting('my.used') || ';' || used, false); END $$;
CREATE FUNCTION mysql.leave() RETURNS void LANGUAGE sql SET search_path = pg_catalog AS $$ SELECT set_config('my.used', regexp_replace(current_setting('my.used'), ';[^;]*$', ''), false) $$;
CREATE FUNCTION mysql.once(t text) RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog AS $$ BEGIN
  IF t = ANY (string_to_array(current_setting('my.seen'), ',')) THEN RAISE EXCEPTION 'A trigger that reads its own table while several rows change' USING ERRCODE = 'MY011'; END IF;
  PERFORM set_config('my.seen', current_setting('my.seen') || ',' || t, false); END $$;
CREATE FUNCTION mysql.told(t text) RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog AS $$ BEGIN IF t IS NULL OR length(t) > 128 THEN RAISE EXCEPTION 'MESSAGE_TEXT' USING ERRCODE = 'MY031'; END IF; RETURN t; END $$;
CREATE FUNCTION mysql.changed() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$ BEGIN IF pg_trigger_depth() = 1 THEN PERFORM set_config('my.changed', (current_setting('my.changed')::int + 1)::text, false); END IF; RETURN NULL; END $$;`
/** Ids typed by hand push AUTO_INCREMENT forward, as in MySQL. */
const sync = (seq: string, t: string, c: string) => `SELECT setval('${seq}', GREATEST((SELECT max("${c}") FROM public."${t}"), (SELECT last_value - CASE WHEN is_called THEN 0 ELSE 1 END FROM ${seq}), 0) + 1, false)`
const SHAPE = `SELECT json_object_agg(t, json_build_object('cols', cols, 'keys', keys, 'checks', checks, 'links', links, 'indexes', indexes, 'own', own)) FROM (SELECT c.relname t,
  (SELECT json_agg(json_build_object('name', a.attname, 'type', coalesce(split_part(col_description(c.oid, a.attnum), '|', 1), ''), 'auto', CASE WHEN a.attidentity::text OPERATOR(pg_catalog.<>) '' THEN pg_get_serial_sequence(quote_ident(c.relname), a.attname) END, 'kind', format_type(a.atttypid, a.atttypmod), 'made', a.attgenerated::text OPERATOR(pg_catalog.<>) '', 'required', a.attnotnull) ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped) cols,
  (SELECT coalesce(json_agg(json_build_object('name', k.conname, 'primary', k.contype::text OPERATOR(pg_catalog.=) 'p', 'cols', (SELECT json_agg(a.attname ORDER BY x.n) FROM unnest(k.conkey) WITH ORDINALITY x(num, n) JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = x.num)) ORDER BY k.oid), '[]') FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype IN ('p', 'u')) keys,
  (SELECT coalesce(json_agg(k.conname), '[]') FROM pg_constraint k WHERE k.conrelid = c.oid) checks,
  (SELECT coalesce(json_agg((SELECT json_agg(a.attname ORDER BY x.n) FROM unnest(k.conkey) WITH ORDINALITY x(num, n) JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = x.num)), '[]') FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'f') links,
  EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.oid AND k.confrelid = c.oid AND (k.confdeltype IN ('c', 'n') OR k.confupdtype IN ('c', 'n'))) own,
  (SELECT coalesce(json_agg(json_build_object('name', i.relname, 'link', coalesce(obj_description(i.oid, 'pg_class'), '') OPERATOR(pg_catalog.=) 'link', 'cols', (SELECT json_agg(a.attname ORDER BY g.n) FROM generate_series(0, d.indnkeyatts - 1) g(n) JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = d.indkey[g.n]), 'down', (SELECT json_agg((d.indoption[g.n] & 1) OPERATOR(pg_catalog.=) 1 ORDER BY g.n) FROM generate_series(0, d.indnkeyatts - 1) g(n))) ORDER BY i.oid), '[]') FROM pg_index d JOIN pg_class i ON i.oid = d.indexrelid WHERE d.indrelid = c.oid AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = i.oid AND k.contype IN ('p', 'u'))) indexes
  FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'v')) q`

/** What follows this mark is ours and is not translated. */
export const RAW = '\u0001'
const ready = new WeakSet<PGlite>()
const NUMBERS = [16, 20, 21, 23, 700, 701, 1700], NIL: Tok = { k: 'word', t: 'NULL' }
/** A value as MySQL would write it in a statement. A number below 0 has brackets, so that `a - -5` stays a calculation. */
const literal = (v: string | null, number: boolean): Tok => v === null ? NIL : number && /^-?\d+(\.\d+)?$/.test(v) ? (v[0] === '-' ? { k: 'op', t: `(${v})` } : { k: 'num', t: v }) : { k: 'str', t: `'${v.replace(/'/g, "''")}'` }
type Scope = { vars: Map<string, { v: Var; now: Tok }>; up?: Scope }
type Guard = { exit: boolean; on: string[]; body: Stmt; scope: Scope; out: object; up?: Guard }
/** Leaves a block after an EXIT handler. */
class Leave { out: object; constructor(out: object) { this.out = out } }
type Answer = Table & { numbers: boolean[] }

export async function runMysql(db: PGlite, seed: string, sql: string): Promise<RunResult> {
  if (!ready.has(db)) { await db.exec(SETUP); ready.add(db) }
  await db.exec('ROLLBACK').catch(() => {})
  await db.exec('DISCARD ALL')
  await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; SET search_path = public, mysql, pg_catalog')
  let table: Answer | null = null, shape: Shape | undefined, open = false, auto = true, now: Tok[] = [], stale = false, order = 0, guards: Guard | undefined, calls = 0, after: Tok[] | undefined
  const counts = /row_count/i.test(seed + sql), counted = new Set<string>(), triggers: (Program & { nr: number })[] = [], routines: Record<string, Program> = {}, granted: Rights = {}, points = new Set<string>()
  const know = async (): Promise<Shape> => shape ??= ((await db.exec(SHAPE, { rowMode: 'array' })).at(-1)!.rows as unknown as [string | null][]).map(([v]) => (typeof v === 'string' ? JSON.parse(v) : v ?? {}) as Shape)[0]
  /** An error stops a PostgreSQL transaction, but not one of MySQL. So a statement that a handler may catch gets a safe place first. */
  const safely = async <T>(f: () => Promise<T>): Promise<T> => {
    if (!open || !guards) return f()
    await db.exec('SAVEPOINT my_guard')
    try { const r = await f(); await db.exec('RELEASE SAVEPOINT my_guard'); return r } catch (e) { await db.exec('ROLLBACK TO SAVEPOINT my_guard; RELEASE SAVEPOINT my_guard'); throw e }
  }
  let touched = 0
  const run = async (p: string): Promise<Answer | null> => {
    const r = (await db.exec(p, { rowMode: 'array' })).at(-1); touched = r?.affectedRows ?? 0
    return r?.fields.length ? { cols: r.fields.map((f) => f.name), numbers: r.fields.map((f) => NUMBERS.includes(f.dataTypeID)), rows: (r.rows as unknown as unknown[][]).map((row) => row.map((v, i) => show(v, r.fields[i].dataTypeID))) } : null
  }
  /** With two unique keys, only trying shows which one is hit. */
  const attempt = async (p: Part) => {
    if (typeof p === 'string') return run(p)
    for (const [i, one] of p.any.entries()) {
      if (open) await db.exec('SAVEPOINT my_try')
      try { return await run(one) } catch (e) { if (open) await db.exec('ROLLBACK TO SAVEPOINT my_try'); if (i === p.any.length - 1 || (e as { code?: string }).code !== '23505') throw e }
    }
    return null
  }
  /** Names set with SET @name. */
  const kept: Record<string, Tok> = { '@@autocommit': { k: 'num', t: '1' } }
  const context: Context = { shape: {}, mine: false, last: '0', routines }
  const begin = async () => { if (!open) { await db.exec('BEGIN'); open = true; points.clear() } }
  const finish = async (how: 'COMMIT' | 'ROLLBACK') => { if (open) await db.exec(how); open = false; points.clear() }

  /** Triggers and functions are written again after every change of a table, because they depend on its columns. */
  const refresh = async () => {
    context.shape = await know()
    if (!stale) return
    stale = false
    for (const f of Object.values(routines)) if (f.kind === 'FUNCTION') for (const q of makeFunction(f, context)) await db.exec(q)
    for (const t of triggers) if (context.shape[t.on!.table]) for (const q of makeTrigger(t, context, t.nr, careful(t, triggers, context))) await db.exec(q)
  }
  const find = (scope: Scope | undefined, n: string) => { for (let s = scope; s; s = s.up) { const v = s.vars.get(n); if (v) return v } }
  const fill = (t: Tok[], scope?: Scope) => recall(scope ? bind(t, (n) => find(scope, n)?.now) : t, kept)
  const work = async (value: Tok[], scope?: Scope): Promise<{ v: string | null; number: boolean }> => {
    now = value
    const r = await safely(async () => { let a: Answer | null = null; for (const p of translate([{ k: 'word', t: 'SELECT' }, { k: 'gap', t: ' ' }, ...fill(value, scope)], context)) a = await attempt(p); return a })
    if (r && r.rows.length > 1) throw oops('MY039', 'more than one row')
    return { v: r?.rows[0]?.[0] ?? null, number: !!r?.numbers[0] }
  }
  /** Gives a variable its value, in the type it was declared with. */
  const give = async (v: Var, x: { v: string | null }): Promise<Tok> => {
    if (x.v === null) return NIL
    const size = v.text ? +(/\((\d+)\)/.exec(v.type)?.[1] ?? Infinity) : Infinity
    if ([...x.v].length > size) throw Object.assign(new Error(`value too long for type ${v.type}`), { code: '22001', column: v.name })
    if (v.text) return literal(x.v, false)
    if (/^(int|smallint|bigint|numeric)/.test(v.type) && !/^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(x.v)) throw oops('MY059', `${v.name}|${/^\s*[-+]?\d/.test(x.v) ? '1265' : '1366'}|${x.v}`)
    return safely(async () => { const r = await run(`SELECT '${x.v!.replace(/'/g, "''")}'::${/^(int|smallint|bigint)/.test(v.type) ? 'numeric::' : ''}${v.type}`); return literal(r!.rows[0][0], r!.numbers[0]) })
  }
  const store = async (to: Goal, x: { v: string | null; number: boolean }, scope?: Scope) => {
    if (to.at === 'user') kept[to.name] = literal(x.v, x.number)
    else { const v = find(scope, to.name)!; v.now = await give(v.v, x) }
  }

  const raised = (text: string): Raw => Object.assign(new Error(text), { code: '45000' })
  /** Does this error belong to the handler? Things that the practice database cannot do are never caught. */
  const fits = (g: Guard, e: Raw) => { if (!e.code || (/^MY/.test(e.code) && !CAUGHT.includes(e.code))) return false; const nr = native(e, now, context.shape).hint?.split(':')[0] ?? ''; return g.on.some((x) => x === nr || (x === "'45000'" && e.code === '45000') || (x === "'23000'" && /^23/.test(e.code!) && e.code !== '23514') || (x === 'SQLEXCEPTION' && e.code !== 'NOROW') || (x === 'NOT FOUND' && e.code === 'NOROW')) }
  /** Runs one step. When it fails, the nearest handler decides how it goes on. */
  const guarded = async (f: () => Promise<void>, seen: { error?: Raw }) => {
    try { await f() } catch (e) {
      if (e instanceof Leave) throw e
      for (let g = guards; g; g = g.up) if (fits(g, e as Raw)) {
        const before: Guard | undefined = guards; guards = g.up
        try { await step(g.body, g.scope, { error: e as Raw }) } finally { guards = before }
        if (g.exit) throw new Leave(g.out)
        return
      }
      if ((e as Raw).code === 'NOROW') return
      void seen; throw e
    }
  }
  const step = async (s: Stmt, scope: Scope, seen: { error?: Raw }): Promise<void> => {
    if (s.k === 'block') {
      const mine: Scope = { vars: new Map(), up: scope }, before = guards
      try {
        for (const { v, start } of s.vars) await guarded(async () => { mine.vars.set(v.name, { v, now: start ? await give(v, await work(start, mine)) : NIL }) }, seen)
        for (const h of s.handlers) guards = { ...h, scope: mine, out: mine, up: guards }
        for (const x of s.body) await step(x, mine, seen)
      } catch (e) { if (!(e instanceof Leave) || e.out !== mine) throw e } finally { guards = before }
      return
    }
    if (s.k === 'if') {
      let go: Stmt[] = []
      await guarded(async () => { for (const a of s.arms) if (!a.when || (await work([{ k: 'word', t: 'CASE' }, { k: 'gap', t: ' ' }, { k: 'word', t: 'WHEN' }, { k: 'gap', t: ' ' }, ...a.when, { k: 'gap', t: ' ' }, { k: 'word', t: 'THEN' }, { k: 'gap', t: ' ' }, { k: 'num', t: '1' }, { k: 'gap', t: ' ' }, { k: 'word', t: 'END' }], scope)).v === '1') { go = a.body; return } }, seen)
      for (const x of go) await step(x, scope, seen)
      return
    }
    await guarded(async () => {
      if (s.k === 'set') { for (const x of s.sets) await store(x.to, await work(x.value, scope), scope); if (s.sets.some((x) => x.to.at === 'user')) context.rows = 0; return }
      if (s.k === 'signal') { const t = !s.text ? 'Unhandled user-defined exception condition' : s.text.k === 'str' ? s.text.t.slice(1, -1).replace(/''/g, "'") : (await work([s.text], scope)).v; if (t === null || t.length > 128) throw oops('MY031', 'MESSAGE_TEXT'); throw raised(t) }
      if (s.k === 'resignal') { if (!seen.error) throw oops('MY049', 'RESIGNAL'); throw seen.error }
      if (s.k === 'sql') await exec(s.t, scope, s.into)
    }, seen)
  }
  const call = async (t: Tok[], scope?: Scope) => {
    const s = solid(t), at = s[2]?.t === '.' ? 3 : 1, name = bare(s[at]), p = routines[`${name}()`]
    if (!p) throw oops('MY050', `PROCEDURE ${name}`)
    const from = t.findIndex((x) => x.t === '('), args = from < 0 ? [] : split(t.slice(from + 1, t.findLastIndex((x) => x.t === ')')), (x) => x.t === ',').filter((a) => solid(a).length)
    if (args.length !== p.params.length) throw oops('MY042', `PROCEDURE ${name}|${p.params.length}|${args.length}`)
    if (++calls > 20) throw oops('MY011', 'A procedure that calls itself so often')
    const mine: Scope = { vars: new Map() }, back: [Goal, string][] = []
    for (const [i, v] of p.params.entries()) {
      const a = solid(args[i])
      if (v.mode !== 'IN') { const user = a[0]?.t === '@' && a.length === 2, own = a.length === 1 && !!find(scope, bare(a[0])); if (!user && !own) throw oops('MY051', `${i + 1}|${name}`); back.push([user ? { at: 'user', name: bare(a[1]) } : { at: 'var', name: bare(a[0]) }, v.name]) }
      mine.vars.set(v.name, { v, now: v.mode === 'OUT' ? NIL : await give(v, await work(args[i], scope)) })
    }
    const before = guards
    try { await step(p.body, mine, {}) } finally { guards = before; calls-- }
    for (const [to, n] of back) { const x = mine.vars.get(n)!.now; await store(to, { v: x === NIL ? null : x.t.replace(/^\((.*)\)$/, '$1').replace(/^'(.*)'$/s, '$1').replace(/''/g, "'"), number: x.k !== 'str' }, scope) }
  }

  /** Runs one statement, typed at the top or found inside a procedure. */
  const exec = async (typed: Tok[], scope?: Scope, into?: Goal[]): Promise<void> => {
    const w = solid(typed), a = up(w[0]), b = up(w[1]); now = typed
    await refresh()
    if (a === 'CALL') { context.rows = undefined; return call(typed, scope) }
    if (a === 'START' || (a === 'BEGIN' && !scope)) {
      if (a === 'START' && b !== 'TRANSACTION') translateError(w[1])
      // A second START TRANSACTION saves the first one.
      await finish('COMMIT'); await begin(); if (is(w[2], 'READ') && is(w[3], 'ONLY')) await db.exec('SET TRANSACTION READ ONLY')
      context.rows = 0; return
    }
    if (a === 'SAVEPOINT') { if (!w[1]) translateError(w[1]); if (open) { await db.exec(`SAVEPOINT "s_${bare(w[1])}"`); points.add(bare(w[1])) } context.rows = 0; return }
    if (a === 'RELEASE' || (a === 'ROLLBACK' && w.some((x) => is(x, 'TO')))) { const n = bare(w.at(-1)); if (!open || !points.has(n)) throw Object.assign(new Error(`savepoint "${n}" does not exist`), { code: '3B001' }); await db.exec(`${a === 'RELEASE' ? 'RELEASE' : 'ROLLBACK TO'} SAVEPOINT "s_${n}"`); if (a === 'RELEASE') points.delete(n); context.rows = 0; return }
    if (a === 'COMMIT' || a === 'ROLLBACK') { if (w[1] && !is(w[1], 'WORK')) throw oops('MY011', `${a} ${b}`); await finish(a); context.rows = 0; return }
    if (a === 'SET' && w[1]?.t !== '@') return setting(w)
    if (a === 'SET') { const before = { ...kept }; if (is(w[2], 'SESSION', 'GLOBAL') || w[2]?.t === '@') return setting(w); for (const q of split(typed.slice(typed.indexOf(w[0]) + 1), (x) => x.t === ',')) { const s = solid(q), at = q.findIndex((x) => x.t === '='); if (s[0]?.t !== '@' || s[1]?.k !== 'word' || at < 0) translateError(s[0]); await store({ at: 'user', name: bare(s[1]) }, await work(recall(q.slice(at + 1), before)), scope) } context.rows = 0; return }
    if ((a === 'SELECT' || a === 'WITH') && !scope) {
      let d = 0, at = -1; typed.forEach((x, n) => { if (x.t === '(') d++; if (x.t === ')') d--; if (at < 0 && !d && is(x, 'INTO')) at = n })
      if (at > 0) { let end = at + 1; while (end < typed.length && !is(typed[end], 'FROM', 'WHERE', 'FOR', 'ORDER', 'LIMIT', 'GROUP')) end++
        into = split(typed.slice(at + 1, end), (x) => x.t === ',').map((g) => { const s = solid(g); if (s[0]?.t !== '@' || s.length !== 2) throw oops('MY011', `INTO ${s[0]?.t ?? ''}`); return { at: 'user', name: bare(s[1]) } }); typed = [...typed.slice(0, at), ...typed.slice(end)] }
    }
    const kind = programKind(typed)
    if (kind || (a === 'DROP' && ['TRIGGER', 'PROCEDURE', 'FUNCTION'].includes(b))) return program(typed, w, kind)
    if (['GRANT', 'REVOKE'].includes(a) || (['CREATE', 'DROP', 'ALTER'].includes(a) && b === 'USER') || (a === 'SHOW' && b === 'GRANTS')) {
      if (a !== 'SHOW') await finish('COMMIT')
      const r = rights(typed, granted, { tables: Object.keys(context.shape), programs: Object.values(routines) }); if (r) table = { cols: r.cols, rows: r.rows, numbers: [false] }; context.rows = 0; return
    }
    const t = fill(typed, scope), ddl = isDdl(t), parts = translate(t, context), change = is(t[0], 'INSERT', 'UPDATE', 'DELETE'), many = change && is(t[0], 'UPDATE')
    // CREATE, ALTER and DROP save an open transaction by themselves.
    if (ddl) await finish('COMMIT')
    else if (!auto && (change || a === 'SELECT' || a === 'WITH')) await begin()
    if (many && counts) for (const n of tablesIn(t, context)) if (!counted.has(n)) { counted.add(n); await db.exec(`CREATE TRIGGER "~count" AFTER UPDATE ON "${n}" FOR EACH ROW WHEN (NOT (OLD OPERATOR(pg_catalog.*=) NEW)) EXECUTE FUNCTION mysql.changed()`) }
    if (change) await db.exec(`SELECT set_config('my.used', '${inUse(t, parts, context)}', false), set_config('my.seen', '', false), set_config('my.changed', '0', false)`)
    const goal = a === 'INSERT' ? targets(parts, context)[0] ?? '' : '', count = context.shape[goal]?.cols.find((c) => c.auto)
    const next = async () => ((await db.exec(`SELECT last_value + CASE WHEN is_called THEN 1 ELSE 0 END, last_value, is_called FROM ${count!.auto}`, { rowMode: 'array' })).at(-1)!.rows as unknown as unknown[][])[0].map(String), before = count && await next()
    let got: Answer | null = null
    try {
      // Several steps for one statement are saved together, or not at all.
      const own = parts.length > 1 && change && !open; if (own) await begin()
      try { got = await safely(async () => { let r: Answer | null = null, n = 0; for (const p of parts) { r = await attempt(p) ?? r; n += touched } touched = n; return r }) } catch (e) { if (own) await finish('ROLLBACK'); throw e }
      if (own) await finish('COMMIT')
    } catch (e) {
      // MySQL looks at the values before it takes a number, so a refused row does not use one up.
      const x = e as Raw; if (count && (['23502', '23514', '22001', '22003', '22007', '22P02'].includes(x.code ?? '') || (x.code === '45000' && x.detail === 'BEFORE')) && (!open || guards)) await db.exec(`SELECT setval('${count.auto}', ${before![1]}, ${before![2]})`)
      throw e
    }
    if (count) { const [n] = await next(); if (n !== before![0] || !solid(t).some((x) => bare(x) === count.name)) context.last = before![0]; await db.exec(sync(count.auto!, goal, count.name)) }
    if (ddl) {
      shape = undefined; stale = true
      if (a === 'RENAME' || (a === 'ALTER' && b === 'TABLE' && w.some((x) => is(x, 'RENAME')))) { const after = await know(), old = a === 'RENAME' ? bare(w[2]) : bare(w[2]); if (!after[old]) triggers.forEach((x) => { if (x.on!.table === old) x.on!.table = bare(w.at(-1)) }); counted.delete(old) }
      const left = await know(); for (let i = triggers.length; i--;) if (!left[triggers[i].on!.table]) triggers.splice(i, 1)
      for (const n of counted) if (!left[n] || (a === 'DROP')) counted.delete(n)
    }
    if (into) {
      const r = got as Answer | null
      if (!r || r.cols.length !== into.length) throw oops('MY039', 'columns')
      if (r.rows.length > 1) throw oops('MY052', 'INTO')
      context.rows = r.rows.length
      if (!r.rows.length) throw Object.assign(new Error('No data'), { code: 'NOROW' })
      for (const [i, g] of into.entries()) await store(g, { v: r.rows[0][i], number: r.numbers[i] }, scope)
      return
    }
    if (got) { const names = headers(typed); if (names && got.cols.length === names.length) got.cols = got.cols.map((n, i) => names[i] ?? n); table = got }
    if (change) context.rows = many ? (counts ? +((await run("SELECT current_setting('my.changed')"))!.rows[0][0] ?? 0) : undefined) : solid(t).some((x) => is(x, 'DUPLICATE')) || (a === 'DELETE' && /my_step0/.test(String(parts[0]))) ? undefined : touched
    else context.rows = got ? -1 : 0
  }
  const translateError = (t?: Tok): never => { throw Object.assign(new Error(t ? `syntax error at or near "${t.t}"` : 'syntax error at end of input'), { code: '42601' }) }
  /** Settings that a course needs. With one connection, the isolation level changes nothing that you can see. */
  const setting = async (w: Tok[]) => {
    const s = w.slice(1).filter((x) => x.t !== '@' && x.t !== '.' && !is(x, 'SESSION', 'LOCAL')), a = up(s[0]); context.rows = 0
    if (a === 'AUTOCOMMIT' && s[1]?.t === '=') { const on = s[2]?.t === '1' || is(s[2], 'ON', 'TRUE'); if (!on && !(s[2]?.t === '0' || is(s[2], 'OFF', 'FALSE'))) translateError(s[2]); if (on && !auto) await finish('COMMIT'); auto = on; kept['@@autocommit'] = { k: 'num', t: on ? '1' : '0' }; return }
    if (a === 'TRANSACTION' && is(s[1], 'ISOLATION') && is(s[2], 'LEVEL')) { const level = s.slice(3).map(up).join('-'); if (!['REPEATABLE-READ', 'READ-COMMITTED', 'READ-UNCOMMITTED', 'SERIALIZABLE'].includes(level)) translateError(s[3]); if (is(w[1], 'SESSION')) kept['@@transaction_isolation'] = { k: 'str', t: `'${level}'` }; return }
    if (a === 'INNODB_LOCK_WAIT_TIMEOUT' && s[2]?.k === 'num') { kept['@@innodb_lock_wait_timeout'] = s[2]; return }
    throw oops('MY011', `SET ${s[0]?.t ?? ''}`)
  }
  const program = async (t: Tok[], w: Tok[], kind?: string) => {
    await finish('COMMIT'); context.rows = 0
    if (kind) {
      const p = readProgram(t, context), key = p.kind === 'PROCEDURE' ? `${p.name}()` : p.name
      if (p.kind === 'TRIGGER' ? triggers.some((x) => x.name === p.name) : routines[key]) throw oops('MY053', `${p.kind} ${p.name}`)
      if (p.kind === 'TRIGGER') triggers.push({ ...p, nr: ++order }); else routines[key] = p
      // Whatever the practice database cannot do is reported now, and not when it runs.
      after = p.rest; stale = true; if (p.kind !== 'PROCEDURE') try { await refresh() } catch (e) { if (p.kind === 'TRIGGER') triggers.pop(); else delete routines[key]; throw e }
      return
    }
    const what = up(w[1]), maybe = is(w[2], 'IF'), last = w.at(-1), name = bare(last), key = what === 'PROCEDURE' ? `${name}()` : name, at = triggers.findIndex((x) => x.name === name)
    if (what === 'TRIGGER' ? at < 0 : !routines[key]) { if (maybe) return; throw oops(what === 'TRIGGER' ? 'MY054' : 'MY050', what === 'TRIGGER' ? name : `${what} ${name}`) }
    if (what === 'TRIGGER') { const [x] = triggers.splice(at, 1); if (context.shape[x.on!.table]) await db.exec(`DROP FUNCTION IF EXISTS public."my_t_${name}"() CASCADE`) } else { delete routines[key]; if (what === 'FUNCTION') await db.exec(`DROP FUNCTION IF EXISTS public."${name}"`) }
  }

  const go = async (text: string) => {
    const [mine, own] = text.split(RAW)
    for (const { t, by } of statements(mine)) {
      now = t; const s = solid(t), kind = programKind(t)
      if (kind && by === ';' && (s.some((x) => is(x, 'BEGIN')) || (s.some((x) => is(x, 'IF')) && s.some((x) => is(x, 'THEN')))) && !/^end$/i.test(s.at(-1)!.t) && !s.some((x, i) => is(x, 'IF') && is(s[i + 1], 'EXISTS', 'NOT'))) throw oops('MY020', kind)
      // With another delimiter, several statements can arrive together.
      for (let rest: Tok[] | undefined = t; rest;) {
        const at: number = programKind(rest) ? -1 : rest.findIndex((x) => x.t === ';'), one: Tok[] = at < 0 ? rest : rest.slice(0, at); after = undefined
        if (solid(one).length) try { await exec(one) } catch (e) { if ((e as Raw).code !== 'NOROW') throw e }
        rest = at < 0 ? after : rest.slice(at + 1)
      }
    }
    if (own) table = await run(own)
  }
  // The first part is ours. Only what the learner types may use the practice rules for it.
  await go(seed); table = null; context.mine = true; context.last = '0'; context.rows = undefined
  try { await go(sql); const t = table as Answer | null; return { ok: true, table: t && { cols: t.cols, rows: t.rows } } } catch (e) { return { ok: false, error: native(e as Raw, now, context.shape) } }
}

type Raw = { code?: string; message?: string; constraint?: string; detail?: string; table?: string; column?: string }
const SYNTAX = '1064: You have an error in your SQL syntax'
/** The real error numbers for the things that we notice ourselves. */
const REAL: Record<string, (a: string, b: string, c: string) => string> = {
  MY016: (a) => `1091: Can't DROP '${a}'; check that column/key exists`, MY020: () => SYNTAX, MY022: (a) => `1330: Duplicate parameter: ${a}`,
  MY023: () => '1418: This function has none of DETERMINISTIC, NO SQL, or READS SQL DATA in its declaration and binary logging is enabled',
  MY024: (a) => `1362: Updating of ${a} is not allowed in trigger`, MY025: (a) => `1362: Updating of ${a} is not allowed in after trigger`, MY026: (a) => `1193: Unknown system variable '${a}'`,
  MY027: (a, b) => `1363: There is no ${a} row in on ${b} trigger`, MY029: () => SYNTAX, MY030: () => SYNTAX, MY031: () => "1648: Data too long for condition item 'MESSAGE_TEXT'", MY032: () => '1313: RETURN is only allowed in a FUNCTION',
  MY033: () => '1422: Explicit or implicit commit is not allowed in stored function or trigger.', MY034: (a) => `1415: Not allowed to return a result set from a ${a}`, MY035: () => '1337: Variable or condition declaration after cursor or handler declaration', MY036: (a) => `1331: Duplicate variable: ${a}`,
  MY037: (a) => `1320: No RETURN found in FUNCTION ${a}`, MY039: () => '1222: The used SELECT statements have a different number of columns', MY040: (a) => `1061: Duplicate key name '${a}'`, MY042: (a, b, c) => `1318: Incorrect number of arguments for ${a}; expected ${b}, got ${c}`,
  MY043: (a) => `1072: Key column '${a}' doesn't exist in table`, MY044: (a) => `1060: Duplicate column name '${a}'`, MY045: (a) => `1553: Cannot drop index '${a}': needed in a foreign key constraint`,
  MY048: (a) => `1442: Can't update table '${a}' in stored function/trigger because it is already used by statement which invoked this stored function/trigger.`, MY049: () => '1645: RESIGNAL when handler not active', MY050: (a) => `1305: ${a} does not exist`,
  MY051: (a, b) => `1414: OUT or INOUT argument ${a} for routine ${b} is not a variable or NEW pseudo-variable in BEFORE trigger`, MY052: () => '1172: Result consisted of more than one row', MY053: (a) => (/^TRIGGER/.test(a) ? '1359: Trigger already exists' : `1304: ${a} already exists`), MY054: () => '1360: Trigger does not exist',
  MY047: (a) => `3823: Column '${a}' cannot be used in a check constraint: needed in a foreign key constraint referential action.`, MY061: () => '1221: Incorrect usage of ALGORITHM=INSTANT and LOCK=NONE/SHARED/EXCLUSIVE', MY062: (a) => `1846: ALGORITHM=${a} is not supported for this change. Try ALGORITHM=COPY.`, MY063: () => '1846: LOCK=NONE is not supported. Reason: COPY algorithm requires a lock. Try LOCK=SHARED.',
  MY059: (a, b, c) => (b === '1265' ? `1265: Data truncated for column '${a}' at row 1` : `1366: Incorrect value: '${c}' for column '${a}' at row 1`), MY060: () => SYNTAX,
  MY055: (a, b) => `${b ? 1147 : 1141}: There is no such grant defined for user ${a.replace('@', ' on host ')}${b ? ` on table '${b}'` : ''}`, MY056: (a, b) => `1396: Operation ${a} failed for ${b}`, MY057: () => '1144: Illegal GRANT/REVOKE command; please consult the manual to see which privileges can be used', MY058: () => '1410: You are not allowed to create a user with GRANT',
}
/** The ones that happen while a program runs, so a handler can catch them. */
const CAUGHT = ['MY031', 'MY042', 'MY048', 'MY050', 'MY051', 'MY052', 'MY059']
/** Adds what the MySQL client would print, so a person can look it up at work. */
function native(e: Raw, t: Tok[], shape: Shape): RunError {
  const code = e.code || '42601', message = e.code ? e.message ?? String(e) : `syntax error at or near "${t[0]?.t ?? ''}"`, rule = e.constraint ?? '', [, kind, col] = /^my_(enum|range)\.(.*)$/.exec(rule) ?? [], name = message.match(/"([^"]+)"/)?.[1] ?? ''
  const values = e.detail?.match(/\)=\((.*)\) (?:already|is dup)/)?.[1].split(', ').join('-'), written = solid(t).some((x) => x.k !== 'str' && x.t.replace(/"/g, '').toLowerCase() === name)
  const more = message.split('|')
  const hint = REAL[code] ? REAL[code](more[0], more[1], more[2]) : code === 'P0003' ? '1172: Result consisted of more than one row' : code === '42883' && /^function/.test(message) ? `1305: FUNCTION ${message.match(/function ([\w.]+)/)?.[1]} does not exist` : code === '45000' ? `1644: ${message}` : code === '3B001' ? `1305: SAVEPOINT ${name} does not exist` : code === '2F005' ? `1321: FUNCTION ${message.match(/function "?([\w.]+)/)?.[1] ?? ''} ended without RETURN` : code === '25006' ? '1792: Cannot execute statement in a READ ONLY transaction.'
    : code === '22P02' && /type json/.test(message) ? '3140: Invalid JSON text' : code === '23505' ? `1062: Duplicate entry '${values ?? ''}' for key '${/_pkey$/.test(rule) ? `${e.table}.PRIMARY` : rule}'`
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
