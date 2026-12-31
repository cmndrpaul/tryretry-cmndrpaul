import { check } from '../make.ts'
import type { Check, Step } from '../types.ts'

/** Tools for checks that look at the plan of a query, not at its spelling. */
const reader = `CREATE FUNCTION pg_temp.plan_of(q text) RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE j json; BEGIN EXECUTE 'EXPLAIN (FORMAT JSON) ' || q INTO j; RETURN j::jsonb; END $f$;`
const steps = (q: string) => `jsonb_path_query(pg_temp.plan_of($q$${q}$q$), 'strict $.**') AS s (n)`
const about = (q: string, where: string) => `ANALYZE payments, accounts; ${reader} SELECT EXISTS (SELECT 1 FROM ${steps(q)} WHERE jsonb_typeof(n) = 'object' AND ${where})`
/** Does the plan of `q` read the whole of this table? */
export const reads = (q: string, table: string) => about(q, `n ->> 'Node Type' = 'Seq Scan' AND n ->> 'Relation Name' = '${table}'`)
/** Does the plan use an index with this name? */
export const uses = (q: string, index: string) => about(q, `n ->> 'Index Name' = '${index}'`)
/** Does the plan have a step of this kind, such as Sort? This includes the half-way kind, Incremental Sort. */
export const has = (q: string, node: string) => about(q, `n ->> 'Node Type' LIKE '%${node}'`)
/** Is something asked again for every row? */
export const repeats = (q: string) => about(q, `n ->> 'Parent Relationship' = 'SubPlan'`)

export const swap = (sql: string, from: string, to: string) => { if (!sql.includes(from)) throw new Error(`Not in the model answer: ${from}`); return sql.replace(from, to) }
type Job = { q: string; start?: string; solution: string; hint: string; done: string; checks: Check[]; db?: string }
/** A build that starts from a practice database, without the steps before it. */
export const job = (setup: string, x: Job): Step => ({ t: 'build', setup, start: '', ...x })
export { check }
