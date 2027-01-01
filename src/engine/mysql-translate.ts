/** Rewrites MySQL as PostgreSQL. It knows nothing about the engine, only about the tables that exist (`Shape`).
 *  Where MySQL would refuse a statement that PostgreSQL accepts, it throws an error with a code that starts with MY.
 *  The explanations are in grade-mysql.ts. */

import type { Program } from './mysql-program.ts'

export type Tok = { k: 'word' | 'quoted' | 'str' | 'num' | 'op' | 'gap'; t: string }
export type Col = { name: string; type: string; /** The counter behind AUTO_INCREMENT. */ auto: string | null; kind: string; /** A generated column. */ made?: boolean; required?: boolean }
export type Key = { name: string; primary: boolean; cols: string[] }
/** A plain index. `link` means that MySQL made it by itself for a foreign key. */
export type Index = { name: string; cols: string[]; down: boolean[]; link: boolean }
export type Shape = Record<string, { cols: Col[]; keys: Key[]; checks: string[]; indexes?: Index[]; links?: string[][]; /** A foreign key of the table points at itself and changes rows. */ own?: boolean }>
/** What to run. With several `any`, the next one is tried when a value is already taken. */
export type Part = string | { any: string[] }
export type Context = { shape: Shape; /** Typed by the learner, not by us. */ mine: boolean; /** What LAST_INSERT_ID() gives. */ last: string; /** What ROW_COUNT() gives, when it is known. */ rows?: number; /** Procedures and functions by name. */ routines?: Record<string, Program> }

const RE = /(--(?=\s|$)[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|\s+)|('(?:[^'\\]|''|\\.)*'|"(?:[^"\\]|""|\\.)*")|(`[^`]*`)|(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][\w$]*)|(->>|->|<=>|<>|!=|<=|>=|&&|[\s\S])/g
export function lex(sql: string): Tok[] {
  return [...sql.matchAll(RE)].map((m): Tok => {
    if (m[1]) return { k: 'gap', t: /^\s/.test(m[1]) ? m[1] : ' ' }
    if (m[2]) return { k: 'str', t: `'${m[2].slice(1, -1).replace(/\\([^%_])/g, '$1').replace(m[2][0] === '"' ? /""/g : /''/g, m[2][0]).replace(/'/g, "''")}'` }
    if (m[3]) return { k: 'quoted', t: `"${m[3].slice(1, -1).toLowerCase()}"` }
    return { k: m[4] ? 'num' : m[5] ? 'word' : 'op', t: m[0] }
  })
}
const join = (t: Tok[]) => t.map((x) => x.t).join('')
export const up = (t?: Tok) => (t?.k === 'word' ? t.t.toUpperCase() : t?.t ?? '')
export const is = (t: Tok | undefined, ...w: string[]) => t?.k === 'word' && w.includes(t.t.toUpperCase())
export const solid = (t: Tok[]) => t.filter((x) => x.k !== 'gap')
const raw = (t: string): Tok => ({ k: 'op', t })
const word = (t: string): Tok => ({ k: 'word', t })
const gap: Tok = { k: 'gap', t: ' ' }
const comma = (x: Tok) => x.t === ','
const named = (t?: Tok) => t?.k === 'word' || t?.k === 'quoted'
/** A name as PostgreSQL stores it. */
export const bare = (t?: Tok | string) => (typeof t === 'string' ? t : t?.t ?? '').replace(/"/g, '').toLowerCase()
const quote = (s: string) => `'${s.replace(/'/g, "''")}'`
const closing = (t: Tok[], open: number) => { if (open < 0) return -1; for (let i = open, d = 0; i < t.length; i++) { if (t[i].t === '(') d++; if (t[i].t === ')' && --d === 0) return i } return -1 }
/** Walks the tokens that are not inside brackets. */
function outer(t: Tok[], see: (x: Tok, i: number) => void) { let d = 0; t.forEach((x, i) => { if (x.t === ')') d--; if (d === 0) see(x, i); if (x.t === '(') d++ }) }
const find = (t: Tok[], ...w: string[]) => { let at = -1; outer(t, (x, i) => { if (at < 0 && is(x, ...w)) at = i }); return at }
/** Splits at the top level only, never inside brackets. */
export function split(t: Tok[], at: (x: Tok) => boolean) {
  const cuts: number[] = []
  outer(t, (x, i) => { if (x.t !== '(' && x.t !== ')' && at(x)) cuts.push(i) })
  return [-1, ...cuts].map((c, i) => t.slice(c + 1, cuts[i] ?? t.length))
}
const put = (parts: Tok[][], between: Tok[]) => parts.flatMap((p, i) => (i ? [...between, ...p] : p))
const trim = (t: Tok[]) => { let a = 0, b = t.length; while (t[a]?.k === 'gap') a++; while (b > a && t[b - 1].k === 'gap') b--; return t.slice(a, b) }
export const oops = (code: string, message: string) => Object.assign(new Error(message), { code })

/* ------------------------------------------------------------------ queries */

const isQuery = (t: Tok[]): boolean => { const s = solid(t); return is(s[0], 'SELECT', 'WITH') || (s[0]?.t === '(' && isQuery(s.slice(1))) }
const TOTALS = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'GROUP_CONCAT']
/** New words of MySQL 8 that cannot be used as a name without backticks. */
const RESERVED = ['RANK', 'DENSE_RANK', 'ROW_NUMBER', 'GROUPS', 'NTILE', 'LEAD', 'LAG', 'FIRST_VALUE', 'LAST_VALUE', 'CUME_DIST', 'PERCENT_RANK', 'SYSTEM', 'ROWS', 'KEYS', 'KEY', 'INDEX', 'CONDITION', 'READ', 'WRITE', 'MATCH', 'CHANGE', 'RANGE', 'OF', 'OVER', 'WINDOW', 'FUNCTION']

/** Brackets with a query inside, at any depth. */
export function nested(t: Tok[], c: Context): Tok[] {
  const out: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    const end = t[i].t === '(' ? closing(t, i) : -1
    if (end < 0) { out.push(t[i]); continue }
    const inner = t.slice(i + 1, end), before = solid(t.slice(0, i)).at(-1)
    if (isQuery(inner)) {
      if (is(before, 'IN', 'ANY', 'ALL', 'SOME') && find(inner, 'LIMIT') >= 0) throw oops('MY009', 'LIMIT in IN')
      out.push(t[i], ...query(inner, c), t[end])
    } else {
      const by = is(before, 'GROUP_CONCAT') ? -1 : find(inner, 'ORDER')
      out.push(t[i], ...nested(by < 0 ? inner : [...inner.slice(0, by), ...orderBy(inner.slice(by), {}, () => undefined)], c), t[end])
    }
    i = end
  }
  return out
}

const OPS = ['UNION', 'INTERSECT', 'EXCEPT']
/** One whole query: WITH steps, stacked parts and the final ORDER BY. */
export function query(t: Tok[], c: Context): Tok[] {
  const s = solid(t)
  if (is(s[0], 'WITH')) { const m = find(t, 'SELECT'); if (m > 0) return [...nested(t.slice(0, m), c), ...query(t.slice(m), c)] }
  const parts: Tok[][] = [[]], between: Tok[][] = []
  let d = 0
  for (let i = 0; i < t.length; i++) {
    if (t[i].t === '(') d++; if (t[i].t === ')') d--
    if (d === 0 && is(t[i], ...OPS)) {
      const op = [t[i]]; let n = i + 1; while (t[n]?.k === 'gap') n++
      if (is(t[n], 'ALL')) { op.push(gap, t[n]); i = n } else if (is(t[n], 'DISTINCT')) i = n
      between.push([gap, ...op, gap]); parts.push([])
    } else parts.at(-1)!.push(t[i])
  }
  if (parts.length === 1) return is(s[0], 'SELECT') ? block(t, c) : nested(t, c)
  const last = parts.at(-1)!, end = find(last, 'ORDER', 'LIMIT'), tail = end < 0 ? [] : last.slice(end)
  if (end >= 0) parts[parts.length - 1] = last.slice(0, end)
  const lim = find(tail, 'LIMIT')
  return [...parts.flatMap((p, i) => [...(i ? between[i - 1] : []), ...(is(solid(p)[0], 'SELECT') ? block(p, c) : nested(p, c))]), gap,
    ...orderBy(lim < 0 ? tail : tail.slice(0, lim), {}, () => undefined), ...limit(lim < 0 ? [] : tail.slice(lim))]
}

const limit = (t: Tok[]) => { const [, a, x, b] = solid(t); return x?.t === ',' && b ? [raw(` LIMIT ${b.t} OFFSET ${a.t}`)] : t.length ? [gap, ...t] : [] }

/** MySQL sorts missing values first. */
function orderBy(t: Tok[], names: Record<string, Tok[]>, place: (x: Tok[]) => string | undefined): Tok[] {
  const by = t.findIndex((x) => is(x, 'BY'))
  if (by < 0 || !solid(t.slice(by + 1)).length) return t
  let end = find(t, 'ROWS', 'RANGE', 'GROUPS'); if (end < 0) end = t.length
  const items = split(t.slice(by + 1, end), comma).map((item) => {
    const s = solid(item), down = is(s.at(-1), 'DESC'), e = is(s.at(-1), 'DESC', 'ASC') ? trim(item.slice(0, item.lastIndexOf(s.at(-1)!))) : trim(item)
    const nulls = raw(`${down ? ' DESC' : ''} NULLS ${down ? 'LAST' : 'FIRST'}`), listed = place(e)
    if (listed) return [raw(listed), nulls]
    return [...(solid(e).length > 1 ? swap(e, names) : e), nulls]
  })
  return [...t.slice(0, by + 1), gap, ...put(items, [raw(', ')]), ...(end < t.length ? [gap, ...t.slice(end)] : []), gap]
}

/** Puts the calculation in place of its short name. A total keeps the real column inside its brackets. */
function swap(t: Tok[], names: Record<string, Tok[]>): Tok[] {
  const out: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    const x = t[i], next = solid(t.slice(i + 1, i + 3))[0], prev = solid(out).at(-1), end = t[i].t === '(' ? closing(t, i) : -1
    if (end > 0 && (is(prev, ...TOTALS) || isQuery(t.slice(i + 1, end)))) { out.push(...t.slice(i, end + 1)); i = end; continue }
    if (named(x) && next?.t !== '(' && next?.t !== '.' && prev?.t !== '.' && Object.hasOwn(names, bare(x))) out.push(raw('('), ...names[bare(x)], raw(')'))
    else out.push(x)
  }
  return out
}

/** In MySQL any number is true or false, so a column alone can be a condition. */
export function truthy(t: Tok[]): Tok[] {
  const out: Tok[] = []; let part: Tok[] = [], between = false
  const flush = () => {
    const s = solid(part), ref = (s.length === 1 && (named(s[0]) || s[0].k === 'num')) || (s.length === 3 && named(s[0]) && s[1].t === '.' && named(s[2]))
    const open = part.findIndex((x) => x.t === '(')
    if (between) out.push(...part)
    else if (ref && !is(s[0], 'NULL', 'TRUE', 'FALSE')) out.push(gap, raw('(('), ...trim(part), raw(')::int OPERATOR(pg_catalog.<>) 0)'), gap)
    else if (s[0]?.k === 'word' && s[1]?.t === '(' && closing(s, 1) === s.length - 1 && !is(s[0], 'EXISTS', 'NOT', 'ANY', 'ALL', 'SOME')) out.push(gap, raw('(('), ...trim(part), raw(')::int OPERATOR(pg_catalog.<>) 0)'), gap)
    else if (ref) out.push(...part.map((x) => (is(x, 'TRUE', 'FALSE') ? raw(x.t.toLowerCase()) : x)))
    else if (s[0]?.t === '(' && closing(s, 0) === s.length - 1 && !isQuery(s.slice(1))) out.push(...part.slice(0, open + 1), ...truthy(part.slice(open + 1, closing(part, open))), ...part.slice(closing(part, open)))
    else out.push(...part)
    between = !between && s.some((x) => is(x, 'BETWEEN')); part = []
  }
  let d = 0, kase = 0
  for (const x of t) {
    if (x.t === '(') d++; if (x.t === ')') d--
    if (d === 0 && is(x, 'CASE')) kase++; if (d === 0 && is(x, 'END')) kase--
    if (d === 0 && !kase && (is(x, 'AND', 'OR') || x.t === '&&')) { flush(); out.push(word(x.t === '&&' ? 'AND' : x.t)) }
    else if (d === 0 && !kase && is(x, 'NOT') && !solid(part).length) { out.push(...part, x); part = [] }
    else part.push(x)
  }
  flush()
  return out
}

type Source = { table?: string; alias: string }
type Link = { left?: string; t: Tok[] }
const JOINS = ['JOIN', 'INNER', 'LEFT', 'RIGHT', 'CROSS', 'FULL', 'NATURAL', 'STRAIGHT_JOIN', 'OUTER']
/** Reads FROM: which tables take part, and which columns are made equal. */
function from(t: Tok[], c: Context, seen: Source[], links: Link[]): Tok[] {
  type Piece = { join: string[]; src: Tok[]; on?: Tok; cond: Tok[] }
  const pieces: Piece[] = [{ join: [], src: [], cond: [] }]
  let d = 0
  for (let i = 0; i < t.length; i++) {
    const x = t[i]; if (x.t === '(') d++; if (x.t === ')') d--
    const now = pieces.at(-1)!, call = solid(t.slice(i + 1, i + 3))[0]?.t === '('
    if (d === 0 && x.t === ',') pieces.push({ join: [','], src: [], cond: [] })
    else if (d === 0 && is(x, ...JOINS) && !(call && is(x, 'LEFT', 'RIGHT'))) { if (now.join.length && !solid(now.src).length) now.join.push(up(x)); else pieces.push({ join: [up(x)], src: [], cond: [] }) }
    else if (d === 0 && !now.on && is(x, 'ON', 'USING')) now.on = x
    else (now.on ? now.cond : now.src).push(x)
  }
  return pieces.flatMap((p) => {
    const s = solid(p.src), kind = p.join.filter((x) => x !== 'OUTER').join(' ')
    if (p.join.includes('FULL')) throw oops('MY008', 'FULL JOIN')
    let src: Tok[], me = ''
    if (s[0]?.t === '(' || is(s[0], 'LATERAL')) {
      const open = p.src.findIndex((x) => x.t === '('), end = closing(p.src, open), inner = p.src.slice(open + 1, end)
      if (isQuery(inner)) {
        const after = solid(p.src.slice(end + 1)), a = is(after[0], 'AS') ? after[1] : after[0]
        if (!named(a)) throw oops('MY007', 'derived table without alias')
        me = bare(a); seen.push({ alias: me }); src = nested(p.src, c)
      } else src = [...p.src.slice(0, open + 1), ...from(inner, c, seen, links), ...p.src.slice(end)]
    } else {
      const last = s.at(-1), dot = s[1]?.t === '.', table = bare(dot ? s[2] : s[0]); me = s.length > (dot ? 3 : 1) ? bare(last) : table
      if (named(s[0])) seen.push({ table, alias: me })
      src = p.src
    }
    if (p.on) links.push({ left: kind === 'LEFT JOIN' ? me : kind === 'RIGHT JOIN' ? '?' : undefined, t: p.cond })
    const plain = ['JOIN', 'INNER JOIN', 'CROSS JOIN', 'STRAIGHT_JOIN'].includes(kind)
    const how = plain ? (p.on ? 'JOIN' : 'CROSS JOIN') : kind
    return [...(how ? [gap, raw(how), gap] : []), ...src, ...(p.on ? [gap, p.on, ...(is(p.on, 'ON') ? truthy(nested(p.cond, c)) : p.cond)] : [])]
  })
}

/** The column behind `c.name` or `name`, written as `alias.column`. */
function column(t: Tok[], seen: Source[], c: Context): string | undefined {
  const s = solid(t)
  if (s.length === 3 && named(s[0]) && s[1].t === '.' && named(s[2])) return `${bare(s[0])}.${bare(s[2])}`
  if (s.length !== 1 || !named(s[0])) return
  const home = seen.filter((x) => c.shape[x.table ?? '']?.cols.some((k) => k.name === bare(s[0])))
  return home.length === 1 ? `${home[0].alias}.${bare(s[0])}` : undefined
}

/** ONLY_FULL_GROUP_BY of MySQL 8 follows the keys: with GROUP BY c.id, the teacher of the class is known too. */
function known(groups: Tok[][], seen: Source[], links: Link[], c: Context): string[] {
  const have = new Set(groups.flatMap((g) => column(g, seen, c) ?? [])), fixed = new Set<string>()
  const equal = links.flatMap(({ left, t }) => split(t, (x) => is(x, 'AND')).flatMap((p) => {
    const at = p.findIndex((x) => x.t === '='); if (at < 0 || solid(p).some((x) => is(x, 'OR', 'BETWEEN'))) return []
    const a = p.slice(0, at), b = p.slice(at + 1), x = column(a, seen, c), y = column(b, seen, c), one = (q: Tok[]) => solid(q).length === 1 && ['num', 'str'].includes(solid(q)[0].k)
    return x && y ? [{ a: x, b: y, left }] : left === undefined && x && one(b) ? [{ a: '', b: x, left }] : left === undefined && y && one(a) ? [{ a: '', b: y, left }] : []
  }))
  for (let more = true; more;) {
    more = false
    const add = (x: string) => { if (!have.has(x)) { have.add(x); more = true } }
    for (const s of seen) { const T = c.shape[s.table ?? '']; if (T && !fixed.has(s.alias) && T.keys.some((k) => k.primary && k.cols.every((x) => have.has(`${s.alias}.${x}`)))) { fixed.add(s.alias); T.cols.forEach((x) => add(`${s.alias}.${x.name}`)) } }
    for (const { a, b, left } of equal) {
      const to = (x: string, y: string) => { if ((!x || have.has(x)) && (left === undefined || y.startsWith(`${left}.`))) add(y) }
      to(a, b); if (a) to(b, a)
    }
  }
  return seen.filter((s) => fixed.has(s.alias)).flatMap((s) => c.shape[s.table!].keys.find((k) => k.primary)!.cols.map((x) => `${s.alias}.${x}`))
}

const CLAUSES = ['SELECT', 'FROM', 'WHERE', 'GROUP', 'HAVING', 'WINDOW', 'ORDER', 'LIMIT', 'FOR', 'LOCK']
/** With one connection, a lock changes nothing that you can see. So the words are checked and left out. */
function lock(four?: Tok[], old?: Tok[]) {
  const s = solid(four ?? [])
  if (old && !(is(solid(old)[0], 'IN') && is(solid(old)[1], 'SHARE') && is(solid(old)[2], 'MODE') && solid(old).length === 3)) throw syntax(solid(old)[0])
  if (!four) return
  if (!is(s[0], 'UPDATE', 'SHARE')) throw syntax(s[0])
  let i = 1; if (is(s[i], 'OF')) { i += 2; while (s[i]?.t === ',') i += 2 }
  if (is(s[i], 'NOWAIT')) i++; else if (is(s[i], 'SKIP') && is(s[i + 1], 'LOCKED')) i += 2
  if (s[i]) throw syntax(s[i])
}
/** One SELECT with its clauses. */
function block(t: Tok[], c: Context): Tok[] {
  const at: [string, number][] = []
  outer(t, (x, i) => { if (is(x, ...CLAUSES) && !at.some(([w]) => w === up(x))) at.push([up(x), i]) })
  const cut: Record<string, Tok[]> = Object.fromEntries(at.map(([w, i], n) => [w, t.slice(i + 1, at[n + 1]?.[1] ?? t.length)]))
  if (!solid(cut.SELECT).length) throw syntax(t[at[1]?.[1] ?? t.length])
  const names: Record<string, Tok[]> = {}, list: Tok[][] = [], first = solid(cut.SELECT)[0], distinct = is(first, 'DISTINCT', 'ALL')
  const cols = split(distinct ? cut.SELECT.slice(cut.SELECT.indexOf(first) + 1) : cut.SELECT, comma).map((item) => {
    const s = solid(item), last = s.at(-1), prev = s.at(-2), as = is(prev, 'AS')
    const short = as || (s.length > 1 && (named(last) || last?.k === 'str') && !is(last, 'END', 'NULL', 'TRUE', 'FALSE', 'UNKNOWN') && (prev?.t === ')' || ['word', 'quoted', 'num', 'str'].includes(prev!.k)) && !is(prev, 'NOT', 'OVER', 'BINARY', 'COLLATE', 'AND', 'OR', 'LIKE', 'IN', 'IS', 'DIV', 'MOD', 'BETWEEN', 'CASE', 'REGEXP', 'INTERVAL') && !(s.some((x) => is(x, 'INTERVAL')) && is(last, ...UNITS)))
    if (!short || !last) { list.push(trim(item)); return item }
    if (is(last, ...RESERVED)) throw oops('MY006', last.t)
    const e = trim(item.slice(0, item.lastIndexOf(as ? prev! : last))), name = last.k === 'str' ? { k: 'quoted' as const, t: `"${last.t.slice(1, -1)}"` } : last
    names[bare(name)] = e; list.push(e)
    return [...e, raw(' AS '), name]
  })
  const seen: Source[] = [], links: Link[] = []
  const src = cut.FROM && from(cut.FROM, c, seen, links)
  if (cut.WHERE) links.push({ t: cut.WHERE })
  let where = cut.WHERE && truthy(nested(cut.WHERE, c)), having = cut.HAVING && truthy(nested(swap(cut.HAVING, names), c))
  const total = [...cut.SELECT, ...(cut.HAVING ?? [])].some((x, i, all) => is(x, ...TOTALS) && all[i + 1]?.t === '(')
  if (having && !cut.GROUP && !total) { where = where ? [raw(' ('), ...where, raw(') AND ('), ...having, raw(') ')] : having; having = undefined! }
  let group = cut.GROUP
  if (group) {
    group = group.slice(group.findIndex((x) => is(x, 'BY')) + 1)
    const roll = find(group, 'WITH')
    if (roll >= 0) group = [raw(' ROLLUP ('), ...nested(group.slice(0, roll), c), raw(') ')]
    else {
      const items = split(group, comma).map((g) => { const s = solid(g); return s.length === 1 && s[0].k === 'num' ? list[+s[0].t - 1] ?? g : s.length === 1 && !column(g, seen, c) && Object.hasOwn(names, bare(s[0])) ? names[bare(s[0])] : g })
      const more = known(items, seen, links, c).filter((x) => !items.some((g) => column(g, seen, c) === x))
      group = [...nested(group, c), ...more.map((x) => raw(`, ${x}`))]
    }
  }
  /** ENUM columns are sorted by their list, not by the alphabet. */
  const place = (e: Tok[]) => {
    const s = solid(e), name = column(e, seen, c) ?? (s.length === 1 && Object.hasOwn(names, bare(s[0])) ? column(names[bare(s[0])], seen, c) : undefined), [a, k] = name?.split('.') ?? []
    const type = c.shape[seen.find((x) => x.alias === a)?.table ?? '']?.cols.find((x) => x.name === k)?.type
    return type?.startsWith('enum(') ? `array_position(ARRAY[${type.slice(5, -1)}]::text[], (${is(first, 'DISTINCT') ? bare(s.at(-1)) : name})::text COLLATE mysql.ci)` : undefined
  }
  const order = cut.ORDER && orderBy(nested([word('ORDER'), ...cut.ORDER], c), names, place), end = [...limit(cut.LIMIT ? [word('LIMIT'), ...cut.LIMIT] : [])]
  if (cut.FOR || cut.LOCK) { const at = t.indexOf((cut.FOR ?? cut.LOCK)![0]), late = find(t.slice(at), 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT'); if (at >= 0 && late >= 0) throw syntax(t[at + late]); lock(cut.FOR, cut.LOCK) }
  const body = [raw('SELECT'), ...(distinct ? [gap, first, gap] : [gap]), ...nested(put(cols, [raw(',')]), c), ...(src ? [raw(' FROM '), ...src] : []), ...(where ? [raw(' WHERE '), ...where] : []), ...(group ? [raw(' GROUP BY '), ...group] : []),
    ...(having ? [raw(' HAVING '), ...having] : []), ...(cut.WINDOW ? [raw(' WINDOW'), ...nested(cut.WINDOW, c)] : [])]
  const tail = [...(order ? [gap, ...order] : []), ...end]
  return is(first, 'DISTINCT') && order?.some((x) => x.t.startsWith('array_position')) ? [raw('SELECT * FROM ('), ...body, raw(') listed'), ...tail] : [...body, ...tail]
}

/* ---------------------------------------------------------------- functions */

const UNITS = ['SECOND', 'MINUTE', 'HOUR', 'DAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR']
const date = (sql: string) => (/^'\d{4}-\d\d?-\d\d?'$/.test(sql) ? `(${sql})::date` : /^'\d{4}-\d\d?-\d\d? [\d:]+'$/.test(sql) ? `(${sql})::timestamp(0)` : `(${sql})`)
const text = (t: Tok[], c: Context) => { const s = solid(t); return s.length === 1 && s[0].k === 'str' ? s[0].t : s.length === 1 && is(s[0], 'NULL') ? 'NULL::text' : `mysql.str(${sql(t, c)})` }
/** When one result is text and another is not, MySQL turns all of them into text. */
function mixed(all: Tok[][], c: Context) {
  const lit = (t: Tok[]) => solid(t).length === 1 && solid(t)[0].k === 'str', nil = (t: Tok[]) => solid(t).length === 1 && is(solid(t)[0], 'NULL')
  return all.some(lit) && !all.every((t) => lit(t) || nil(t)) ? all.map((t) => text(t, c)) : all.map((t) => sql(t, c).trim())
}
const PLACE: Record<string, (a: string[]) => string> = {
  LENGTH: (a) => `octet_length(${a[0]})`, SUBSTR: (a) => `SUBSTRING(${a.join(', ')})`, MID: (a) => `SUBSTRING(${a.join(', ')})`, LOCATE: (a) => `strpos(lower(${a[1]}), lower(${a[0]}))`, INSTR: (a) => `strpos(lower(${a[0]}), lower(${a[1]}))`,
  LPAD: (a) => `LPAD(mysql.str(${a[0]}), ${a[1]}, ${/^\d+$/.test(a[2]) ? `'${a[2]}'` : a[2]})`, RPAD: (a) => `RPAD(mysql.str(${a[0]}), ${a[1]}, ${/^\d+$/.test(a[2]) ? `'${a[2]}'` : a[2]})`, TRUNCATE: (a) => `trunc((${a[0]})::numeric, ${a[1]})`, FORMAT: (a) => `mysql.format((${a[0]})::numeric, ${a[1]})`,
  ISNULL: (a) => `((${a[0]}) IS NULL)`, DATE: (a) => `(${a[0]})::date`, CURDATE: () => 'CURRENT_DATE', CURRENT_DATE: () => 'CURRENT_DATE', NOW: () => 'LOCALTIMESTAMP(0)', SYSDATE: () => 'LOCALTIMESTAMP(0)', CURRENT_TIMESTAMP: () => 'LOCALTIMESTAMP(0)', CURTIME: () => 'LOCALTIME(0)',
  DATE_ADD: (a) => `(${date(a[0])} + ${a[1]})`, ADDDATE: (a) => `(${date(a[0])} + ${/mysql\.iv/.test(a[1]) ? a[1] : `mysql.iv(${a[1]}, 'DAY')`})`, DATE_SUB: (a) => `(${date(a[0])} - ${a[1]})`, SUBDATE: (a) => `(${date(a[0])} - ${/mysql\.iv/.test(a[1]) ? a[1] : `mysql.iv(${a[1]}, 'DAY')`})`,
  TIMESTAMPDIFF: (a) => `mysql.tsdiff('${a[0].toUpperCase()}', ${a[1]}, ${a[2]})`, TIMESTAMPADD: (a) => `(${date(a[2])} + mysql.${/^(SECOND|MINUTE|HOUR)$/i.test(a[0]) ? 'clock' : 'iv'}(${a[1]}, '${a[0].toUpperCase()}'))`,
  GREATEST: (a) => `(CASE WHEN ${a.map((x) => `(${x}) IS NULL`).join(' OR ')} THEN NULL ELSE GREATEST(${a.join(', ')}) END)`, LEAST: (a) => `(CASE WHEN ${a.map((x) => `(${x}) IS NULL`).join(' OR ')} THEN NULL ELSE LEAST(${a.join(', ')}) END)`,
}
const CASTS: Record<string, string> = { DATE: 'date', DATETIME: 'timestamp(0)', TIME: 'time(0)', DECIMAL: 'numeric', FLOAT: 'real', DOUBLE: 'double precision', YEAR: 'int' }
function cast(x: Tok[], type: Tok[], c: Context) {
  const s = solid(type), w = up(s[0]), args = join(s.slice(1))
  if (w === 'SIGNED' || w === 'UNSIGNED') return `mysql.toint(${sql(x, c)})`
  if (w === 'CHAR') return s[1]?.t === '(' ? `CAST(${text(x, c)} AS varchar${args})` : text(x, c)
  if (!CASTS[w]) throw oops('MY011', s[0]?.t ?? '')
  return `CAST(${sql(x, c)} AS ${CASTS[w]}${w === 'DECIMAL' ? args || '(10,0)' : ''})`
}
/** The last step: turns tokens into PostgreSQL text and replaces functions and small words. */
export function sql(t: Tok[], c: Context): string {
  let out = ''
  for (let i = 0; i < t.length; i++) {
    const x = t[i], w = up(x)
    let open = i + 1; while (t[open]?.k === 'gap') open++
    const end = x.k === 'word' && t[open]?.t === '(' && w !== 'INTERVAL' && w !== 'CASE' ? closing(t, open) : -1, inner = end > 0 ? t.slice(open + 1, end) : [], args = () => split(inner, comma).filter((a) => solid(a).length)
    if (end > 0) {
      let done: string | undefined
      if (w === 'IFNULL' || w === 'COALESCE') done = `COALESCE(${mixed(args(), c).join(', ')})`
      else if (w === 'IF') { const [q, ...r] = args(); if (r.length === 2) { const [a, b] = mixed(r, c); done = `(CASE WHEN ${sql(truthy(q), c)} THEN ${a} ELSE ${b} END)` } }
      else if (w === 'CONCAT') done = `(${args().map((a) => text(a, c)).join(' || ') || "''"})`
      else if (w === 'FIELD') { const [x0, ...r] = args(); done = `COALESCE(array_position(ARRAY[${r.map((a) => text(a, c)).join(', ')}]::text[], ${text(x0, c)} COLLATE mysql.ci), 0)` }
      else if (w === 'CAST') { const as = find(inner, 'AS'); if (as > 0) done = cast(inner.slice(0, as), inner.slice(as + 1), c) }
      else if (w === 'CONVERT' && args().length === 2) done = cast(args()[0], args()[1], c)
      else if (w === 'LAST_INSERT_ID') done = c.last
      else if (w === 'ROW_COUNT') { if (c.rows === undefined) throw oops('MY011', 'ROW_COUNT() at this place'); done = String(c.rows) }
      else if (w === 'UUID') done = '(gen_random_uuid()::text)'
      else if (['USER', 'CURRENT_USER', 'SESSION_USER', 'DATABASE', 'SCHEMA', 'VERSION', 'CONNECTION_ID', 'SLEEP', 'FOUND_ROWS', 'GET_LOCK', 'RELEASE_LOCK'].includes(w)) throw oops('MY011', `${w}()`)
      else if (c.routines?.[w.toLowerCase()]?.kind === 'FUNCTION') { const f = c.routines[w.toLowerCase()], a = args(); if (a.length !== f.params.length) throw oops('MY042', `FUNCTION ${f.name}|${f.params.length}|${a.length}`); done = `public."${f.name}"(${a.map((y, n) => `(${sql(y, c)})::${f.params[n].type.replace(/\(.*/, '')}`).join(', ')})` }
      else if (w === 'GROUP_CONCAT') done = groupConcat(inner, c)
      else if (w === 'COUNT' && is(solid(inner)[0], 'DISTINCT')) { const a = split(inner.slice(inner.findIndex((y) => is(y, 'DISTINCT')) + 1), comma).map((y) => sql(y, c)); if (a.length > 1) done = `COUNT(DISTINCT CASE WHEN ${a.map((y) => `(${y}) IS NOT NULL`).join(' AND ')} THEN (${a.join(',')}) END)` }
      else if (Object.hasOwn(PLACE, w) && !(w === 'DATE' && !args().length)) { const a = args().map((y) => sql(y, c).trim()); if (['DATE_ADD', 'DATE_SUB'].includes(w) && !/mysql\.(iv|clock)\(/.test(a[1] ?? '')) throw oops('MY012', w); done = PLACE[w](a) }
      if (done !== undefined) { out += done; i = end; continue }
      if (inner.length && !isQuery(inner)) { out += `${x.t}(${sql(inner, c)})`; i = end; continue }
    }
    if (x.k === 'word') {
      if (w === 'CASE') { const e = endOf(t, i); if (e > 0) { out += kase(t.slice(i + 1, e), c); i = e; continue } }
      if (w === 'INTERVAL') {
        let u = -1; outer(t.slice(i + 1), (y, n) => { if (u < 0 && is(y, ...UNITS)) u = i + 1 + n })
        const many = u < 0 ? [] : t.slice(i + 1, u); if (!solid(many).length) throw oops('MY012', 'INTERVAL')
        out = out.replace(/'\d{4}-\d\d?-\d\d?( [\d:]+)?'(?=\s*[+-]\s*$)/, date)
        out += `mysql.${is(t[u], 'SECOND', 'MINUTE', 'HOUR') ? 'clock' : 'iv'}(${sql(many, c).trim()}, '${up(t[u])}')`; i = u; continue
      }
      const before = solid(t.slice(0, i)).at(-1), first = t[open]?.t === '.' || before?.t === '.'
      if (!first && w === 'TRUE' && !is(before, 'IS', 'NOT')) { out += '1'; continue }
      if (!first && w === 'FALSE' && !is(before, 'IS', 'NOT')) { out += '0'; continue }
      if (!first && w === 'NOT' && named(t[open]) && !is(before, 'IS')) {
        let e = open; if (t[e + 1]?.t === '.') e += 2
        const after = solid(t.slice(e + 1))[0], end = !after || after.t === ',' || is(after, 'AS', 'FROM', 'AND', 'OR', 'THEN')
        if (end && !is(t[open], 'NULL', 'TRUE', 'FALSE', 'EXISTS')) { out += `NOT ((${join(t.slice(open, e + 1))})::int OPERATOR(pg_catalog.<>) 0)`; i = e; continue }
      }
      if (!first && w === 'CURRENT_TIMESTAMP') { out += 'LOCALTIMESTAMP(0)'; continue }
      if (!first && (w === 'REGEXP' || w === 'RLIKE')) { out += is(before, 'NOT') ? '~*' : '~*'; if (is(before, 'NOT')) out = out.replace(/NOT\s*~\*$/i, '!~*'); continue }
      if (!first && w === 'DIV' && before) throw oops('MY011', 'DIV')
      if (!first && w === 'MOD' && before && end < 0) { out += '%'; continue }
      if (!first && w === 'BINARY' && named(t[open])) { let e = open; while (t[e + 1]?.t === '.' || t[e]?.t === '.') e++; if (solid(t.slice(e + 1))[0]?.t === '(') e = closing(t, t.findIndex((y, n) => n > e && y.t === '(')); out += `(${sql(t.slice(open, e + 1), c)}) COLLATE mysql.bin`; i = e; continue }
      if (!first && w === 'COLLATE' && named(t[open])) { out += `COLLATE ${/_(bin|as_cs|cs)$/i.test(t[open].t) ? 'mysql.bin' : 'mysql.ci'}`; i = open; continue }
    }
    if (x.k === 'str') {
      const [a, b] = solid(t.slice(i + 1, i + 6)), [q, p] = solid(t.slice(Math.max(0, i - 5), i)).reverse(), same = (o?: Tok, n?: Tok) => /^([<>]=?|=|<>|!=)$/.test(o?.t ?? '') && n?.k === 'num'
      if (same(a, b) || same(q, p)) { out += `${x.t}::text`; continue }
    }
    if (x.t === '<=>') { out += 'IS NOT DISTINCT FROM'; continue }
    if (x.t === '&&') { out += 'AND'; continue }
    out += x.t
  }
  return out
}
const endOf = (t: Tok[], at: number) => { for (let i = at, d = 0, n = 0; i < t.length; i++) { if (t[i].t === '(') d++; if (t[i].t === ')') d--; if (d < 0) return -1; if (d) continue; if (is(t[i], 'CASE')) n++; if (is(t[i], 'END') && --n === 0) return i } return -1 }
function kase(t: Tok[], c: Context) {
  const cuts: number[] = []; let n = 0
  outer(t, (x, i) => { if (is(x, 'CASE')) n++; else if (is(x, 'END')) n--; else if (!n && is(x, 'WHEN', 'THEN', 'ELSE')) cuts.push(i) })
  const parts = cuts.map((at, i) => ({ w: up(t[at]), t: t.slice(at + 1, cuts[i + 1] ?? t.length) })), base = t.slice(0, cuts[0] ?? t.length)
  const results = mixed(parts.filter((p) => p.w !== 'WHEN').map((p) => p.t), c)
  return `CASE ${sql(base, c).trim()} ${parts.map((p) => `${p.w} ${p.w === 'WHEN' ? (solid(base).length ? sql(p.t, c) : sql(truthy(p.t), c)) : ` ${results.shift()}`}`).join(' ')} END`
}
function groupConcat(t: Tok[], c: Context) {
  const sep = find(t, 'SEPARATOR'), end = sep < 0 ? t.length : sep, by = find(t, 'ORDER'), first = solid(t)[0], distinct = is(first, 'DISTINCT')
  const items = split(t.slice(distinct ? t.indexOf(first) + 1 : 0, by < 0 ? end : by), comma), value = items.map((x) => text(x, c)).join(' || ')
  const order = by < 0 ? '' : ` ${sql(orderBy(t.slice(by, end), {}, () => undefined), c).trim()}`, glue = sep < 0 ? "','" : join(solid(t.slice(sep + 1)))
  return distinct ? `mysql.uniq(array_agg(${value}${order}), ${glue})` : `string_agg(${value}, ${glue}${order})`
}

/* ------------------------------------------------------------------ changes */

export const expr = (t: Tok[], c: Context) => sql(nested(t, c), c)
const home = (c: Context, table: string) => { const t = c.shape[bare(table)]; if (!t) throw Object.assign(new Error(`relation "${bare(table)}" does not exist`), { code: '42P01' }); return t }
/** MySQL does not let a change read the table it is changing, except through a query in FROM. */
function selfRead(t: Tok[], table: string, inFrom = false) {
  for (let i = 0; i < t.length; i++) {
    const end = t[i].t === '(' ? closing(t, i) : -1; if (end < 0) continue
    const inner = t.slice(i + 1, end), before = solid(t.slice(0, i)).at(-1)
    if (isQuery(inner)) {
      if (!(inFrom && is(before, 'FROM', 'JOIN'))) { const f = find(inner, 'FROM'), stop = find(inner, 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT'); const part = f < 0 ? [] : inner.slice(f, stop < 0 ? undefined : stop); outer(part, (x, n) => { if (named(x) && bare(x) === table && (is(solid(part.slice(0, n)).at(-1), 'FROM', 'JOIN') || solid(part.slice(0, n)).at(-1)?.t === ',')) throw oops('MY010', table) }); selfRead(inner, table, true) }
    } else selfRead(inner, table, inFrom)
    i = end
  }
}

function insert(t: Tok[], c: Context): Part[] {
  const into = find(t, 'INTO'), start = into >= 0 ? into : t.findIndex((x) => is(x, 'INSERT')), ignore = t.slice(0, start + 1).some((x) => is(x, 'IGNORE')) || is(solid(t.slice(start + 1))[0], 'IGNORE')
  let rest = trim(t.slice(start + 1)); if (is(rest[0], 'IGNORE')) rest = trim(rest.slice(1))
  const name = bare(rest[0]), table = home(c, name)
  rest = trim(rest.slice(1))
  const twice = find(rest, 'DUPLICATE'), dup = rest.slice(0, Math.max(0, twice)).findLastIndex((x) => is(x, 'ON')), duplicate = dup >= 0 ? rest.slice(dup) : undefined
  if (duplicate) rest = trim(rest.slice(0, dup))
  let cols: string[] | undefined
  if (rest[0]?.t === '(' && !isQuery(rest.slice(1))) { const e = closing(rest, 0); cols = split(rest.slice(1, e), comma).map((x) => bare(solid(x).at(-1))).filter(Boolean); rest = trim(rest.slice(e + 1)) }
  const into2 = (list?: string[]) => `INSERT INTO ${name}${list?.length ? ` (${list.map((x) => `"${x}"`).join(', ')})` : ''}`
  if (is(rest[0], 'SET')) {
    const sets = split(rest.slice(1), comma).map((x) => { const e = x.findIndex((y) => y.t === '='); return [bare(solid(x.slice(0, e)).at(-1)), x.slice(e + 1)] as const })
    cols = sets.map(([k]) => k); rest = [word('VALUES'), raw('('), ...put(sets.map(([, v]) => v), [raw(',')]), raw(')')]
  }
  const auto = table.cols.find((x) => x.auto)?.name, order = cols ?? table.cols.map((x) => x.name), tail = duplicate ? onDuplicate(duplicate, name, table, rest, c) : ignore ? [' ON CONFLICT DO NOTHING'] : ['']
  const one = (body: string): Part => (tail.length > 1 ? { any: tail.map((x) => `${into2(order)} ${body}${x}`) } : `${into2(order)} ${body}${tail[0]}`)
  if (is(rest[0], 'VALUES', 'VALUE')) {
    const rows: Tok[][] = []
    let body = trim(rest.slice(1))
    while (body[0]?.t === '(') { const e = closing(body, 0); if (e < 0) break; rows.push(body.slice(1, e)); body = trim(body.slice(e + 1)); if (body[0]?.t === ',') { body = trim(body.slice(1)); if (body[0]?.t !== '(') throw syntax(body[0]) } }
    if (!rows.length || (body.length && !is(body[0], 'AS'))) throw syntax(body[0])
    const done = rows.map((r) => `(${split(r, comma).map((v, i) => { const s = solid(v); return s.length === 1 && order[i] === auto && (is(s[0], 'NULL') || s[0].t === '0') ? 'DEFAULT' : expr(v, c).trim() }).join(', ')})`)
    return duplicate ? done.map((r) => one(`VALUES ${r}`)) : [one(`VALUES ${done.join(', ')}`)]
  }
  return [one(sql(query(rest, c), c))]
}
export const syntax = (t?: Tok) => Object.assign(new Error(t ? `syntax error at or near "${t.t}"` : 'syntax error at end of input'), { code: '42601' })
/** One version for each key that may be hit. */
function onDuplicate(t: Tok[], name: string, table: Shape[string], rest: Tok[], c: Context): string[] {
  const at = t.findIndex((x) => is(x, 'UPDATE')), as = find(rest, 'AS'), fresh = is(rest[0], 'VALUES', 'VALUE') && as > 0 ? bare(solid(rest.slice(as + 1))[0]) : ''
  const own = (x: Tok[]) => { const out: Tok[] = []
    for (let i = 0; i < x.length; i++) {
      if (is(x[i], 'VALUES', 'VALUE') && x[i + 1]?.t === '(') { const e = closing(x, i + 1); out.push(raw(`excluded.${solid(x.slice(i + 2, e)).at(-1)?.t ?? ''}`)); i = e }
      else if (named(x[i]) && x[i + 1]?.t === '.') { out.push(bare(x[i]) === fresh ? raw('excluded') : x[i], x[i + 1], x[i + 2]); i += 2 }
      else if (named(x[i]) && x[i + 1]?.t !== '(' && table.cols.some((k) => k.name === bare(x[i]))) out.push(raw(`${name}.${x[i].t}`))
      else out.push(x[i])
    } return out }
  const sets = split(t.slice(at + 1), comma).map((x) => { const e = x.findIndex((y) => y.t === '='); if (e < 0) throw syntax(x[0]); return `${solid(x.slice(0, e)).at(-1)!.t} = ${expr(own(x.slice(e + 1)), c)}` }).join(', ')
  if (!table.keys.length) return ['']
  return [...table.keys].sort((a, b) => +a.primary - +b.primary).map((k) => ` ON CONFLICT (${k.cols.join(', ')}) DO UPDATE SET ${sets}`)
}

/** `c.places` as `places`, but not inside a query of its own. */
function unnamed(t: Tok[], alias: string): Tok[] {
  const out: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    const end = t[i].t === '(' ? closing(t, i) : -1
    if (end > 0 && isQuery(t.slice(i + 1, end))) { out.push(...t.slice(i, end + 1)); i = end } else if (named(t[i]) && bare(t[i]) === alias && t[i + 1]?.t === '.') i++
    else out.push(t[i])
  }
  return out
}
type Change = { alias: string; col: string; t: Tok[] }
function update(t: Tok[], c: Context): Part[] {
  const set = find(t, 'SET'); if (set < 0) throw syntax(solid(t).at(-1))
  let tables = trim(t.slice(1, set)); if (is(tables[0], 'IGNORE')) tables = trim(tables.slice(1))
  const ends = ['WHERE', 'ORDER', 'LIMIT'], cut = (w: string) => { const a = find(t, w); if (a < 0) return []; const after = ends.map((e) => find(t, e)).filter((e) => e > a); return t.slice(a, after.length ? Math.min(...after) : undefined) }
  const stop = find(t, ...ends), where = cut('WHERE'), order = cut('ORDER'), lim = cut('LIMIT'), seen: Source[] = [], links: Link[] = []
  if (find(t, 'FROM') >= 0) throw oops('MY013', 'UPDATE FROM')
  const src = sql(from(tables, c, seen, links), c), body = t.slice(set + 1, stop < 0 ? undefined : stop)
  seen.filter((s) => s.table).forEach((s) => home(c, s.table!))
  const sets = split(body, comma).map((x): Change => {
    const e = x.findIndex((y) => y.t === '='), left = solid(x.slice(0, e)); if (e < 0 || !left.length) throw syntax(x[0])
    const col = bare(left.at(-1)), alias = left.length > 1 ? bare(left.at(-3)) : seen.filter((s) => c.shape[s.table ?? '']?.cols.some((k) => k.name === col))[0]?.alias ?? seen[0].alias
    return { alias, col, t: x.slice(e + 1) }
  })
  for (const s of new Set(sets.map((x) => seen.find((y) => y.alias === x.alias)?.table ?? ''))) if (s) selfRead([...body, ...where], s)
  if (seen.length === 1 && !order.length && !lim.length) {
    // MySQL works through SET from left to right, and later parts already see the new values.
    const now: Record<string, Tok[]> = {}
    const parts = sets.map((s) => { const e = swap(unnamed(s.t, seen[0].alias), now); now[s.col] = e; return `"${s.col}" = ${expr(e, c)}` })
    return [`UPDATE ${src} SET ${parts.join(', ')} ${where.length ? `WHERE ${expr(truthy(where.slice(1)), c)}` : ''}`]
  }
  const goals = [...new Set(sets.map((s) => s.alias))], of = (a: string) => { const s = seen.find((x) => x.alias === a)?.table; if (!s) throw Object.assign(new Error(`missing FROM-clause entry for table "${a}"`), { code: '42P01' }); return s }
  const pick = `SELECT ${[...goals.map((g, i) => `${g}.ctid AS my_row${i}`), ...sets.map((s, i) => `${typed(s, of(s.alias), expr(s.t, c), c)} AS my_new${i}`)].join(', ')} FROM ${src} ${where.length ? `WHERE ${expr(truthy(where.slice(1)), c)}` : ''} ${order.length ? sql(orderBy(order, {}, () => undefined), c) : ''} ${sql(limit(lim), c)}`
  const step = (g: string, i: number) => `UPDATE ${of(g)} AS my_goal SET ${sets.map((s, n) => (s.alias === g ? `"${s.col}" = my_plan.my_new${n}` : '')).filter(Boolean).join(', ')} FROM my_plan WHERE my_goal.ctid = my_plan.my_row${i}`
  return [`WITH my_plan AS MATERIALIZED (${pick})${goals.slice(0, -1).map((g, i) => `, my_step${i} AS (${step(g, i)} RETURNING 1)`).join('')} ${step(goals.at(-1)!, goals.length - 1)}`]
}
/** NULL and plain text have no type of their own yet, so they take the type of the column. */
const typed = (s: Change, table: string, e: string, c: Context) => { const w = solid(s.t), type = c.shape[table].cols.find((x) => x.name === s.col)?.kind; return w.length === 1 && (w[0].k === 'str' || is(w[0], 'NULL')) && type ? `(${e.trim()})::${type}` : e }

function remove(t: Tok[], c: Context): Part[] {
  const rest = trim(t.slice(1)), f = find(rest, 'FROM'), using = find(rest, 'USING'), before = solid(rest.slice(0, f)).filter((x) => !is(x, 'IGNORE'))
  if (f < 0) throw syntax(rest[0])
  const stop = find(rest, 'WHERE', 'ORDER', 'LIMIT'), end = stop < 0 ? rest.length : stop
  // Three forms: DELETE FROM a, DELETE a FROM a JOIN b, and DELETE FROM a USING a JOIN b.
  const goals = (before.length ? before : using >= 0 ? solid(rest.slice(f + 1, using)) : []).filter((x) => named(x)).map(bare)
  const seen: Source[] = [], src = sql(from(rest.slice(!before.length && using >= 0 ? using + 1 : f + 1, end), c, seen, []), c), tail = rest.slice(end)
  if (!goals.length && seen.length > 1) throw oops('MY014', 'DELETE with JOIN')
  const w = find(tail, 'WHERE'), o = find(tail, 'ORDER', 'LIMIT'), where = w < 0 ? [] : tail.slice(w + 1, o < 0 ? undefined : o)
  if (w >= 0 && !solid(where).length) throw syntax()
  seen.filter((s) => s.table).forEach((s) => home(c, s.table!))
  const names = goals.length ? goals : [seen[0].alias], of = (a: string) => { const s = seen.find((x) => x.alias === a || x.table === a)?.table; if (!s) throw Object.assign(new Error(`missing FROM-clause entry for table "${a}"`), { code: '42P01' }); return s }
  names.forEach((n) => selfRead(where, of(n)))
  const cond = where.length ? ` WHERE ${expr(truthy(where), c)}` : ''
  if (!goals.length && o < 0) return [`DELETE FROM ${src}${cond}`]
  const lim = find(tail, 'LIMIT'), by = find(tail, 'ORDER'), order = by < 0 ? '' : sql(orderBy(tail.slice(by, lim < 0 ? undefined : lim), {}, () => undefined), c)
  const pick = `SELECT ${names.map((n, i) => `${n}.ctid AS my_row${i}`).join(', ')} FROM ${src}${cond} ${order} ${lim < 0 ? '' : join(tail.slice(lim))}`
  const step = (n: string, i: number) => `DELETE FROM ${of(n)} AS my_goal USING my_plan WHERE my_goal.ctid = my_plan.my_row${i}`
  return [`WITH my_plan AS MATERIALIZED (${pick})${names.slice(0, -1).map((n, i) => `, my_step${i} AS (${step(n, i)} RETURNING 1)`).join('')} ${step(names.at(-1)!, names.length - 1)}`]
}

/* ------------------------------------------------------------------- tables */

const TYPES: Record<string, string> = { DATETIME: 'timestamp(0)', TIMESTAMP: 'timestamp(0)', TIME: 'time(0)', YEAR: 'smallint', TINYINT: 'smallint', BOOLEAN: 'smallint', BOOL: 'smallint', MEDIUMINT: 'int', INT: 'int', INTEGER: 'int', SMALLINT: 'smallint', BIGINT: 'bigint', DOUBLE: 'double precision', FLOAT: 'real', DECIMAL: 'numeric', NUMERIC: 'numeric', TINYTEXT: 'text', TEXT: 'text', MEDIUMTEXT: 'text', LONGTEXT: 'text', VARCHAR: 'varchar', CHAR: 'varchar', ENUM: 'text', DATE: 'date', JSON: 'jsonb' }
const IS_TEXT = ['VARCHAR', 'CHAR', 'ENUM', 'TINYTEXT', 'TEXT', 'MEDIUMTEXT', 'LONGTEXT'], RANGE: Record<string, [string, string, string]> = { TINYINT: ['-128', '127', '255'], SMALLINT: ['-32768', '32767', '65535'], INT: ['-2147483648', '2147483647', '4294967295'], INTEGER: ['-2147483648', '2147483647', '4294967295'] }
type Column = { name: string; sql: string; rest: string; rules: string[]; note: string; auto: boolean; required: boolean; fallback?: string; type: string; preset: boolean }
/** One column as MySQL writes it: name, type and rules. */
export function columnOf(w: Tok[], table: string, c: Context): Column {
  const name = w[0].t, plain = bare(name), type = up(w[1]), hasArgs = w[2]?.t === '(', close = hasArgs ? closing(w, 2) : 1, args = hasArgs ? w.slice(3, close).map((x) => x.t).join('') : ''
  if (is(w[0], ...RESERVED)) throw oops('MY006', w[0].t)
  if (!type || !Object.hasOwn(TYPES, type)) throw Object.assign(new Error(`type "${w[1]?.t.toLowerCase() ?? ''}" does not exist`), { code: w[1] ? '42704' : '42601' })
  if (type === 'VARCHAR' && !hasArgs) throw oops('MY001', 'VARCHAR needs a length')
  let rest = w.slice(close + 1), bin = false, unsigned = false, auto = false, alone = false, generated = ''
  const keep: Tok[] = []
  for (let i = 0; i < rest.length; i++) {
    const x = rest[i], n = rest[i + 1]
    if (is(x, 'UNSIGNED')) unsigned = true
    else if (is(x, 'AUTO_INCREMENT')) auto = true
    else if (is(x, 'BINARY')) bin = true
    else if (is(x, 'COLLATE', 'CHARSET')) { bin ||= /_(bin|cs)$/i.test(n?.t ?? ''); i++ }
    else if (is(x, 'CHARACTER')) i += 2
    else if (is(x, 'COMMENT')) i++
    else if (is(x, 'ON') && is(n, 'UPDATE')) throw oops('MY011', 'ON UPDATE CURRENT_TIMESTAMP')
    else if (is(x, 'UNIQUE')) { alone = true; if (is(n, 'KEY')) i++ }
    else if (is(x, 'KEY') && !is(keep.at(-1), 'PRIMARY')) keep.push(word('PRIMARY'), word('KEY'))
    else if (is(x, 'AS') && n?.t === '(') { const e = closing(rest, i + 1); generated = expr(rest.slice(i + 2, e).flatMap((y) => [y, gap]), c); if (is(keep.at(-1), 'ALWAYS')) keep.splice(-2); i = is(rest[e + 1], 'STORED', 'VIRTUAL') ? e + 1 : e }
    // MySQL 8 reads REFERENCES after a column and then forgets it. Only our own practice tables may use it.
    else if (is(x, 'REFERENCES') && c.mine) { while (rest[i + 1] && !is(rest[i + 1], 'NOT', 'DEFAULT', 'UNIQUE', 'CHECK', 'PRIMARY', 'COMMENT') || (is(rest[i + 1], 'DEFAULT') && is(rest[i], 'SET'))) i++ }
    else keep.push(x)
  }
  const fine = put(keep.map((x) => [x]), []).flatMap((x, i, a) => (i && !(x.t === '(' && a[i - 1].k === 'word') && x.t !== '.' && a[i - 1].t !== '.' ? [gap, x] : [x]))
  const notNull = keep.some((x, i) => is(x, 'NOT') && is(keep[i + 1], 'NULL')), key = keep.some((x) => is(x, 'PRIMARY')), base = TYPES[type]
  const textual = IS_TEXT.includes(type), listed = type === 'ENUM', limits = RANGE[type]
  const shown = `${({ BOOLEAN: 'tinyint(1)', BOOL: 'tinyint(1)', INTEGER: 'int', NUMERIC: 'decimal' } as Record<string, string>)[type] ?? type.toLowerCase()}${hasArgs && !(limits && type !== 'TINYINT') ? `(${args})` : type === 'DECIMAL' ? '(10,0)' : ''}${unsigned ? ' unsigned' : ''}`
  const rules = listed ? [`CONSTRAINT "my_enum.${plain}" CHECK (${name} IN (${args}))`] : type === 'TINYINT' || unsigned ? [`CONSTRAINT "my_range.${plain}" CHECK (${name} ${limits && (unsigned || type === 'TINYINT') ? `BETWEEN ${unsigned ? 0 : limits[0]} AND ${unsigned ? limits[2] : limits[1]}` : '>= 0'})`] : []
  if (alone) rules.push(`CONSTRAINT "${table}.${plain}" UNIQUE (${name})`)
  const real = unsigned && base === 'int' ? 'bigint' : unsigned && base === 'smallint' ? 'int' : base
  return { name, type, auto, required: notNull || key, preset: keep.some((x) => is(x, 'DEFAULT')), rules, note: `COMMENT ON COLUMN ${table}.${name} IS ${quote(`${shown}|${auto ? 'auto_increment' : generated ? 'STORED GENERATED' : ''}`)}`,
    sql: `${real}${['VARCHAR', 'CHAR'].includes(type) ? `(${args || 1})` : base === 'numeric' ? `(${args || '10,0'})` : ''}${textual ? ` COLLATE mysql.${bin ? 'bin' : 'ci'}` : ''}`,
    rest: `${generated ? `GENERATED ALWAYS AS (${/^(int|smallint)$/.test(real) ? `(${generated})::int` : generated}) STORED ` : ''}${auto ? 'GENERATED BY DEFAULT AS IDENTITY ' : ''}${expr(fine, c)}`,
    fallback: listed ? args.match(/^'(?:[^']|'')*'/)?.[0] : textual ? "''" : ['int', 'smallint', 'bigint', 'numeric', 'real', 'double precision'].includes(base) ? '0' : undefined }
}
/** The name without the table in front of it, as MySQL shows it. */
export const plainName = (k: { name: string; primary?: boolean }) => (k.primary ? 'PRIMARY' : k.name.slice(k.name.indexOf('.') + 1))
/** The columns of an index: `(account_id, booked_at DESC)`. */
function indexCols(s: Tok[], table: string, have: string[]): { cols: string[]; down: boolean[] } {
  if (s[0]?.t !== '(' || closing(s, 0) < 0) throw syntax(s[0])
  const parts = split(s.slice(1, closing(s, 0)), comma)
  for (const q of parts) { if (q[0]?.t === '(') throw oops('MY011', 'An index on a calculation'); if (q[1]?.t === '(') throw oops('MY011', 'An index on the first letters of a column'); if (!named(q[0]) || (q[1] && !is(q[1], 'ASC', 'DESC')) || q[2]) throw syntax(q.find((_, i) => i > 0) ?? s[closing(s, 0)]); if (!have.includes(bare(q[0]))) throw oops('MY043', bare(q[0])) }
  const cols = parts.map((q) => bare(q[0])); const twice = cols.find((x, i) => cols.indexOf(x) !== i); if (twice) throw oops('MY044', twice)
  return { cols, down: parts.map((q) => is(q[1], 'DESC')) }
}
const starts = (long: string[], short: string[]) => short.every((x, i) => long[i] === x)
const makeIndex = (table: string, x: Index) => [`CREATE INDEX "${table}.${x.name}" ON "${table}" (${x.cols.map((k, i) => `"${k}"${x.down[i] ? ' DESC' : ''}`).join(', ')})`, ...(x.link ? [`COMMENT ON INDEX "${table}.${x.name}" IS 'link'`] : [])]
type Named = { name: string; cols: string[] }
/** Index lines and foreign keys of a table. MySQL makes an index for every foreign key that has none. */
function indexesOf(items: Tok[][], table: string, have: string[], old: { taken: Named[] }, single: Named[] = []): Index[] {
  const taken = [...old.taken, ...single], out: Index[] = [], links: { name: string; cols: string[]; at: number }[] = [], at: number[] = []
  const free = (first: string) => { let n = first; for (let i = 2; [...taken, ...out].some((x) => x.name === n); i++) n = `${first}_${i}`; return n }
  for (const [n, w] of items.entries()) {
    let s = w, own = ''
    if (is(s[0], 'CONSTRAINT')) { if (!is(s[1], 'PRIMARY', 'FOREIGN', 'UNIQUE', 'CHECK')) { own = bare(s[1]); s = s.slice(2) } else s = s.slice(1) }
    const open = s.findIndex((x) => x.t === '('), body = s.slice(open)
    if (is(s[0], 'PRIMARY', 'UNIQUE')) { const { cols } = indexCols(body, table, have); taken.push({ name: is(s[0], 'PRIMARY') ? 'PRIMARY' : (open > 1 && !is(s[open - 1], 'KEY', 'INDEX') ? bare(s[open - 1]) : '') || own || cols[0], cols }) }
    if (is(s[0], 'KEY', 'INDEX')) { const { cols, down } = indexCols(body, table, have), name = open > 1 ? bare(s[1]) : free(cols[0]); if ([...taken, ...out].some((x) => x.name === name)) throw oops('MY040', name); out.push({ name, cols, down, link: false }); at.push(n) }
    if (is(s[0], 'FULLTEXT', 'SPATIAL')) throw oops('MY011', `A ${up(s[0])} index`)
    if (is(s[0], 'FOREIGN')) links.push({ name: own, cols: indexCols(body, table, have).cols, at: n })
  }
  for (const l of links) if (![...taken, ...out].some((x) => starts(x.cols, l.cols))) out.push({ name: l.name || free(l.cols[0]), cols: l.cols, down: l.cols.map(() => false), link: true }) && at.push(l.at)
  return out.map((x, i) => ({ x, i: at[i] })).sort((a, b) => a.i - b.i).map(({ x }) => x)
}
const RULES = ['PRIMARY', 'FOREIGN', 'UNIQUE', 'CHECK', 'CONSTRAINT', 'KEY', 'INDEX', 'FULLTEXT', 'SPATIAL']
/** Names as MySQL gives them: classes_ibfk_1 for a foreign key, classes_chk_1 for a check, and the first column for UNIQUE. */
function rule(w: Tok[], table: string, count: (kind: string) => number, c: Context): string {
  let name = '', s = w
  if (is(s[0], 'CONSTRAINT')) { if (!is(s[1], 'PRIMARY', 'FOREIGN', 'UNIQUE', 'CHECK')) { name = bare(s[1]); s = s.slice(2) } else s = s.slice(1) }
  const open = s.findIndex((x) => x.t === '('), end = closing(s, open), cols = s.slice(open + 1, end), space = (t: Tok[]) => put(t.map((x) => [x]), [gap])
  if (open < 0 || end < 0) throw syntax(s.at(-1))
  if (is(s[0], 'PRIMARY')) return `PRIMARY KEY (${join(cols)})`
  if (is(s[0], 'CHECK')) return `CONSTRAINT "${name || `${table}_chk_${count('chk')}`}" CHECK (${expr(truthy(space(cols)), c)})`
  if (is(s[0], 'UNIQUE')) return `CONSTRAINT "${table}.${(open > 1 && !is(s[open - 1], 'KEY', 'INDEX') ? bare(s[open - 1]) : '') || name || bare(cols[0])}" UNIQUE (${join(cols)})`
  if (is(s[0], 'FOREIGN')) {
    const after = s.slice(end + 1)
    if (is(after[0], 'REFERENCES') && after[2]?.t !== '(') throw oops('MY015', bare(after[1]))
    return `CONSTRAINT "${name || `${table}_ibfk_${count('ibfk')}`}" FOREIGN KEY (${join(cols)}) ${join(space(after))}`
  }
  return ''
}
const counter = (old: string[] = []) => { const n: Record<string, number> = {}; return (kind: string) => { n[kind] ??= Math.max(0, ...old.map((x) => +(new RegExp(`_${kind}_(\\d+)$`).exec(x)?.[1] ?? 0))); return ++n[kind] } }
const isRule = (w: Tok[]) => is(w[0], ...RULES) && !(w[1] && Object.hasOwn(TYPES, up(w[1])) && w[1].k === 'word' && !is(w[0], 'KEY', 'INDEX'))
function createTable(t: Tok[], c: Context): Part[] {
  const s = solid(t), at = up(s[1]) === 'TEMPORARY' ? 3 : 2, name = s[is(s[at], 'IF') ? at + 3 : at], open = t.findIndex((x) => x.t === '('), end = closing(t, open), as = find(t, 'SELECT', 'WITH')
  if (!name || !named(name)) throw syntax(name)
  if (as > 0) { const first = t.slice(0, as).findLastIndex((x) => is(x, 'AS')); return [`${join(t.slice(0, first < 0 ? as : first))} AS ${sql(query(t.slice(as), c), c)}`] }
  if (is(s[s.indexOf(name) + 1], 'LIKE')) { const from = bare(s[s.indexOf(name) + 2]), old = home(c, from), me = bare(name)
    return [`CREATE TABLE "${me}" (LIKE "${from}" INCLUDING ALL EXCLUDING INDEXES)`, ...old.keys.map((k) => `ALTER TABLE "${me}" ADD ${k.primary ? '' : `CONSTRAINT "${me}.${plainName(k)}" `}${k.primary ? 'PRIMARY KEY' : 'UNIQUE'} (${k.cols.map((x) => `"${x}"`).join(', ')})`), ...(old.indexes ?? []).flatMap((x) => makeIndex(me, { ...x, name: plainName(x), link: false }))] }
  if (open < 0 || end < 0) throw syntax()
  if (t.slice(end + 1).some((x) => is(x, 'PARTITION'))) throw oops('MY011', 'PARTITION BY')
  const table = bare(name), n = counter(), notes: string[] = [], late: string[] = [], items = split(t.slice(open + 1, end), comma).map((x) => solid(x))
  if (items.some((x) => !x.length)) throw syntax(items.at(-1)!.length ? raw(',') : raw(')'))
  const keyed = (col: string) => items.some((w) => is(w[0], 'PRIMARY', 'UNIQUE', 'KEY', 'INDEX', 'CONSTRAINT') && !w.some((x) => is(x, 'FOREIGN', 'CHECK')) && w.some((x) => bare(x) === col))
  const cols = items.flatMap((w) => {
    if (isRule(w)) return rule(w, table, n, c) || []
    if (!w[1]) throw syntax(w[0])
    const k = columnOf(w, table, c)
    if (k.auto && !/PRIMARY/i.test(k.rest) && !k.rules.some((r) => / UNIQUE \(/.test(r)) && !keyed(bare(k.name))) throw oops('MY002', 'AUTO_INCREMENT needs a key')
    notes.push(k.note); late.push(...k.rules)
    return `${k.name} ${k.sql} ${k.rest}`
  })
  const rules = items.filter((w) => isRule(w)), own = items.filter((w) => !isRule(w)), names = own.map((w) => bare(w[0]))
  const single = own.flatMap((w) => [...(w.some((x) => is(x, 'PRIMARY')) ? [{ name: 'PRIMARY', cols: [bare(w[0])] }] : []), ...(w.some((x) => is(x, 'UNIQUE')) ? [{ name: bare(w[0]), cols: [bare(w[0])] }] : [])])
  if (is(s[at], 'IF') && c.shape[table]) return []
  for (const f of items) { const n = f.findIndex((x) => is(x, 'FOREIGN')), col = bare(f[f.findIndex((x) => x.t === '(') + 1]); if (n >= 0 && n < 3 && f.some((x, i) => is(x, 'SET') && is(f[i + 1], 'NULL')) && items.some((w) => w.some((x, i) => is(x, 'CHECK') && w.slice(i).some((y) => bare(y) === col)))) throw oops('MY047', col) }
  return [`CREATE TABLE ${is(s[at], 'IF') ? 'IF NOT EXISTS ' : ''}${name.t} (${[...cols, ...late].join(', ')})`, ...notes, ...indexesOf(rules, table, names, { taken: [] }, single).flatMap((x) => makeIndex(table, x))]
}

/** A new index takes the place of the one that MySQL made for a foreign key. */
const replaced = (table: Shape[string], cols: string[]) => (table.indexes ?? []).filter((x) => x.link && starts(cols, x.cols)).map((x) => `DROP INDEX "${x.name}"`)
function dropIndex(name: string, what: string, table: Shape[string]): Part[] {
  const key = table.keys.find((k) => plainName(k).toLowerCase() === what), index = table.indexes?.find((x) => plainName(x) === what)
  if (!key && !index) throw oops('MY016', what)
  const others = [...table.keys, ...(table.indexes ?? [])].filter((x) => x !== key && x !== index)
  if (table.links?.some((l) => starts((key ?? index)!.cols, l) && !others.some((x) => starts(x.cols, l)))) throw oops('MY045', what)
  return [key ? `ALTER TABLE "${name}" DROP CONSTRAINT "${key.name}"` : `DROP INDEX "${index!.name}"`]
}
/** The list of SHOW INDEX. MySQL estimates the cardinality, and here it is counted. */
function showIndex(name: string, c: Context): Part[] {
  const t = home(c, name), needed = (cols: string[]) => cols.every((x) => t.cols.find((k) => k.name === x)?.required)
  const all = [...t.keys.map((k) => ({ ...k, down: k.cols.map(() => false), unique: true })), ...(t.indexes ?? []).map((k) => ({ ...k, primary: false, unique: false }))].map((k, i) => ({ k, rank: k.primary ? 0 : k.unique ? (needed(k.cols) ? 1 : 2) : 3, i })).sort((a, b) => a.rank - b.rank || a.i - b.i)
  const rows = all.flatMap(({ k }, i) => k.cols.map((x, n) => `(${i}, '${name}', ${k.unique ? 0 : 1}, '${plainName(k)}', ${n + 1}, '${x}', '${k.down[n] ? 'D' : 'A'}', (SELECT count(*) FROM (SELECT DISTINCT ${k.cols.slice(0, n + 1).map((y) => `"${y}"`).join(', ')} FROM "${name}") d), NULL::int, NULL::text, '${t.cols.find((y) => y.name === x)?.required ? '' : 'YES'}', 'BTREE', '', '', 'YES', NULL::text)`))
  const heads = ['Table', 'Non_unique', 'Key_name', 'Seq_in_index', 'Column_name', 'Collation', 'Cardinality', 'Sub_part', 'Packed', 'Null', 'Index_type', 'Comment', 'Index_comment', 'Visible', 'Expression'].map((x) => `"${x}"`).join(', ')
  return [rows.length ? `SELECT ${heads} FROM (VALUES ${rows.join(', ')}) v(place, ${heads}) ORDER BY place, "Seq_in_index"` : `SELECT ${heads.split(', ').map((x) => `NULL::text AS ${x}`).join(', ')} WHERE false`]
}
/** Calls `see` for every item of ORDER BY and GROUP BY. */
export function orderless(t: Tok[], see: (item: Tok[]) => void) {
  for (const w of ['ORDER', 'GROUP']) {
    const at = find(t, w); if (at < 0) continue
    const from = t.findIndex((x, i) => i > at && is(x, 'BY')), rest = t.slice(from + 1), end = find(rest, 'HAVING', 'LIMIT', 'FOR', 'ORDER', 'WINDOW', 'ROWS', 'RANGE')
    split(end < 0 ? rest : rest.slice(0, end), comma).forEach(see)
  }
}

function alter(t: Tok[], c: Context): Part[] {
  const s = solid(t), name = bare(s[2]), table = home(c, name), start = t.indexOf(s[2]) + 1, count = counter(table.checks), out: Part[] = []
  // Columns that this statement adds can be used by an index in the same statement.
  const have = table.cols.map((k) => k.name)
  const drop = (k: string) => ['my_enum', 'my_range'].map((r) => `ALTER TABLE ${name} DROP CONSTRAINT IF EXISTS "${r}.${k}"`)
  const place = (w: Tok[]) => { const a = w.findIndex((x, i) => i > 1 && (is(x, 'AFTER') || (is(x, 'FIRST') && i === w.length - 1))); return a < 0 ? w : w.slice(0, a) }
  const need = (k: string) => { const f = table.cols.find((x) => x.name === k); if (!f) throw Object.assign(new Error(`column "${k}" of relation "${name}" does not exist`), { code: '42703' }); return f }
  const add = (w: Tok[]) => {
    const k = columnOf(place(w), name, c), plain = bare(k.name)
    // MySQL fills a required column in old rows with 0 or an empty text, without a word.
    const fill = k.required && !k.preset && !k.auto && !/GENERATED/.test(k.rest) && k.fallback !== undefined
    if (k.required && !k.preset && !fill && !/GENERATED/.test(k.rest)) out.push(`SELECT mysql.nodate(count(*)) FROM ${name}`)
    out.push(`ALTER TABLE ${name} ADD COLUMN ${k.name} ${k.sql} ${k.rest}${fill ? ` DEFAULT ${k.fallback}` : ''}`)
    if (fill) out.push(`ALTER TABLE ${name} ALTER COLUMN ${k.name} DROP DEFAULT`)
    out.push(k.note, ...k.rules.map((r) => `ALTER TABLE ${name} ADD ${r}`)); have.push(plain); return plain
  }
  const change = (old: string, w: Tok[]) => {
    const auto = need(old).auto, k = columnOf(place(w), name, c), key = table.keys.some((x) => x.primary && x.cols.includes(old))
    if (bare(k.name) !== old) out.push(`ALTER TABLE ${name} RENAME COLUMN "${old}" TO ${k.name}`)
    const base = k.sql.replace(/ COLLATE.*/, ''), preset = k.rest.match(/DEFAULT\s+(\((?:[^()]|\([^()]*\))*\)|'(?:[^']|'')*'|[^\s]+)/i)?.[1], col = `ALTER TABLE ${name} ALTER COLUMN ${k.name}`
    // An empty value in the way must be reported before anything about the type.
    out.push(...drop(old), ...(auto ? [] : [`${col} DROP DEFAULT`]), ...(k.required || key ? [] : [`${col} DROP NOT NULL`]), `${col} TYPE ${k.sql}${/^(varchar|text)/.test(base) ? '' : ` USING ${k.name}::${base}`}`, ...(preset ? [`${col} SET DEFAULT ${preset}`] : []), ...(k.required ? [`${col} SET NOT NULL`] : []), k.note, ...k.rules.map((r) => `ALTER TABLE ${name} ADD ${r}`))
    const check = /CHECK\s*(\(.*\))/i.exec(k.rest)?.[1]; if (check) out.push(`ALTER TABLE ${name} ADD CONSTRAINT "${name}_chk_${count('chk')}" CHECK ${check}`)
  }
  for (const x of split(t.slice(start), comma)) {
    let w = solid(x); const [a, b] = [up(w[0]), up(w[1])], isCol = b === 'COLUMN'
    if (a === 'ADD' && is(w[1], ...RULES)) {
      const r = rule(w.slice(1), name, count, c)
      const old: Named[] = [...table.keys, ...(table.indexes ?? [])].map((k) => ({ name: plainName(k), cols: k.cols })), first = is(w[1], 'CONSTRAINT') && !is(w[2], 'UNIQUE', 'PRIMARY', 'FOREIGN', 'CHECK') ? 3 : is(w[1], 'CONSTRAINT') ? 2 : 1
      if (is(w[first], 'UNIQUE', 'KEY', 'INDEX')) out.push(...replaced(table, indexCols(w.slice(w.findIndex((q) => q.t === '(')), name, have).cols))
      if (r) out.push(`ALTER TABLE ${name} ADD ${r}`)
      out.push(...indexesOf([w.slice(1)], name, have, { taken: old }).flatMap((x) => makeIndex(name, x)))
    } else if (a === 'ADD') {
      w = w.slice(isCol ? 2 : 1)
      if (w[0]?.t === '(') split(w.slice(1, closing(w, 0)), comma).forEach(add); else { if (!w[1]) throw syntax(w[0]); add(w) }
    } else if (a === 'MODIFY') { w = w.slice(isCol ? 2 : 1); change(bare(w[0]), w) }
    else if (a === 'CHANGE') { w = w.slice(isCol ? 2 : 1); change(bare(w[0]), w.slice(1)) }
    else if (a === 'RENAME' && isCol) { need(bare(w[2])); out.push(`ALTER TABLE ${name} RENAME COLUMN ${w[2].t} TO ${w[4]?.t}`) }
    else if (a === 'RENAME') out.push(`ALTER TABLE ${name} RENAME TO ${w.at(-1)!.t}`)
    else if (a === 'DROP' && b === 'PRIMARY') out.push(`ALTER TABLE ${name} DROP CONSTRAINT "${table.keys.find((k) => k.primary)?.name ?? 'PRIMARY'}"`)
    else if (a === 'DROP' && (b === 'FOREIGN' || b === 'CHECK' || b === 'CONSTRAINT' || b === 'INDEX' || b === 'KEY')) {
      const what = bare(w.at(-1)); if (b === 'INDEX' || b === 'KEY') { out.push(...dropIndex(name, what, table)); continue }
      const full = [what, `${name}.${what}`].find((k) => table.checks.includes(k)); if (!full) throw oops('MY016', what)
      out.push(`ALTER TABLE ${name} DROP CONSTRAINT "${full}"`)
    } else if (a === 'DROP') { const k = bare(w.at(-1)); need(k); if (table.keys.some((q) => q.cols.length > 1 && q.cols.includes(k) && q.cols.length > 1 && q.primary)) throw oops('MY017', k); out.push(`ALTER TABLE ${name} DROP COLUMN "${k}"`) }
    else if (a === 'ALTER') out.push(`ALTER TABLE ${name} ${join(put(w.map((y) => [y]), [gap]))}`)
    else throw syntax(w[0])
  }
  return out
}

const describe = (t: string) => `SELECT a.attname AS "Field", split_part(col_description(c.oid, a.attnum), '|', 1) AS "Type", CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END AS "Null",
  COALESCE((SELECT CASE WHEN k.contype = 'p' THEN 'PRI' WHEN k.contype = 'u' AND cardinality(k.conkey) = 1 THEN 'UNI' ELSE 'MUL' END FROM pg_constraint k WHERE k.conrelid = c.oid AND ((k.contype = 'p' AND a.attnum = ANY (k.conkey)) OR (k.contype IN ('u','f') AND a.attnum = k.conkey[1])) ORDER BY k.contype = 'p' DESC, k.contype = 'u' AND cardinality(k.conkey) = 1 DESC LIMIT 1), CASE WHEN EXISTS (SELECT 1 FROM pg_index x WHERE x.indrelid = c.oid AND x.indkey[0] = a.attnum) THEN 'MUL' ELSE '' END) AS "Key",
  CASE WHEN m.made LIKE 'LOCALTIMESTAMP%' THEN replace(replace(m.made, 'LOCALTIMESTAMP', 'CURRENT_TIMESTAMP'), '(0)', '') WHEN m.made LIKE '%gen_random_uuid()%' THEN 'uuid()' WHEN m.made = 'CURRENT_DATE' THEN 'curdate()' ELSE regexp_replace(regexp_replace(m.made, '::.*', ''), '^''(.*)''$', '\\1') END AS "Default",
  trim(CASE WHEN m.made ~ 'LOCALTIMESTAMP|gen_random_uuid|^CURRENT_DATE' THEN 'DEFAULT_GENERATED ' ELSE '' END || coalesce(split_part(col_description(c.oid, a.attnum), '|', 2), '')) AS "Extra"
  FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid LEFT JOIN LATERAL (SELECT pg_get_expr(d.adbin, d.adrelid) made FROM pg_attrdef d WHERE d.adrelid = c.oid AND d.adnum = a.attnum AND a.attgenerated = '') m ON true WHERE c.oid = 'public.${t}'::regclass AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`

/* --------------------------------------------------------------- statements */

const FOREIGN = ['STRING_AGG', 'ARRAY_AGG', 'TO_CHAR', 'TO_DATE', 'TO_NUMBER', 'DATE_TRUNC', 'DATE_PART', 'AGE', 'SPLIT_PART', 'GENERATE_SERIES', 'INITCAP', 'UNNEST', 'BTRIM', 'NVL', 'STRPOS']
/** Cuts a script the way the mysql program does. `DELIMITER` is a word for that program, and the server never sees it. */
export function cut(text: string): { text: string; by: string }[] {
  const out: { text: string; by: string }[] = []; let by = ';', from = 0, empty = true
  for (let i = 0; i < text.length;) {
    const rest = text.slice(i), skip = /^(?:--(?=\s|$)[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|\s+)/.exec(rest)?.[0]
    if (rest.startsWith(by)) { out.push({ text: text.slice(from, i), by }); i += by.length; from = i; empty = true; continue }
    if (skip) { i += skip.length; continue }
    if (empty && /^delimiter(?![\w$])/i.test(rest)) {
      const line = /^delimiter[ \t]*([^\s]*)([^\n]*)/i.exec(rest)!
      if (!line[1] || !/^delimiter\s/i.test(rest) || (line[2].trim() && !/^\s*(--|#)/.test(line[2]))) throw oops('MY046', 'DELIMITER')
      by = line[1]; i += line[0].length; from = i; continue
    }
    empty = false
    i += /^(?:'(?:[^'\\]|''|\\[\s\S])*'|"(?:[^"\\]|""|\\[\s\S])*"|`[^`]*`)/.exec(rest)?.[0].length ?? 1
  }
  const last = trim(lex(text.slice(from)))
  if (by !== ';') throw last.length && solid(last).some((x) => is(x, 'DELIMITER')) ? oops('MY060', by) : oops('MY041', by)
  out.push({ text: text.slice(from), by }); return out
}
/** The statements of a script, without words that only other databases know. */
export function statements(text: string): { t: Tok[]; by: string }[] {
  return cut(text).flatMap(({ text, by }) => {
    const t = trim(lex(text)), s = solid(t); if (!s.length) return []
    s.forEach((x, i) => {
      const n = s[i + 1]
      if (x.t === '|' && n?.t === '|') throw oops('MY003', 'Use CONCAT')
      if ((x.t === ':' && n?.t === ':') || is(x, 'ILIKE', 'RETURNING', 'IDENTITY', 'CONFLICT') || (is(x, 'NULLS') && is(n, 'FIRST', 'LAST')) || (is(x, ...FOREIGN) && n?.t === '(') || (is(x, 'FILTER') && n?.t === '(' && is(s[i + 2], 'WHERE')) || (is(x, 'DISTINCT') && is(n, 'ON') && s[i + 2]?.t === '(')) throw oops('MY004', x.t === ':' ? '::' : x.t.toUpperCase())
    })
    return [{ t, by }]
  })
}
const SETTINGS: Record<string, Tok> = { transaction_isolation: { k: 'str', t: "'REPEATABLE-READ'" }, innodb_lock_wait_timeout: { k: 'num', t: '50' } }
/** Puts the value in place of `@name`. A name that was never set is NULL, as in MySQL. */
export function recall(t: Tok[], kept: Record<string, Tok>): Tok[] {
  const out: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    if (t[i].t !== '@') { out.push(t[i]); continue }
    if (t[i + 1]?.t === '@') { let n = i + 2; if (is(t[n], 'SESSION', 'GLOBAL') && t[n + 1]?.t === '.') n += 2; const v = kept[`@@${bare(t[n])}`] ?? SETTINGS[bare(t[n])]; if (!v) throw oops('MY011', `@@${t[n]?.t ?? ''}`); out.push(v); i = n; continue }
    if (t[i + 1]?.k !== 'word') throw oops('MY011', '@')
    out.push(kept[bare(t[++i])] ?? word('NULL'))
  }
  return out
}
/** `SET @name = value`: the name and the query that works out the value. */
export function keeps(t: Tok[]): { name: string; value: Tok[] } | undefined {
  const s = solid(t), into = find(t, 'INTO')
  if (is(s[0], 'SELECT') && into > 0 && s.at(-2)?.t === '@') return { name: bare(s.at(-1)), value: t.slice(0, into) }
  if (!is(s[0], 'SET') || s[1]?.t !== '@' || s[2]?.k !== 'word' || !['=', ':'].includes(s[3]?.t)) return
  const at = t.findIndex((x) => x.t === '=')
  if (split(t, comma).length > 1) throw oops('MY011', 'SET with several names')
  return { name: bare(s[2]), value: [word('SELECT'), gap, ...t.slice(at + 1)] }
}
export const isDdl = (t: Tok[]) => is(t[0], 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'GRANT', 'REVOKE') && !is(solid(t)[1], 'TEMPORARY')
/** `SELECT STRAIGHT_JOIN` only says which table MySQL reads first. The rows are the same without it. */
function unforced(t: Tok[]): Tok[] {
  let before: Tok | undefined
  return t.filter((x) => { const skip = is(x, 'STRAIGHT_JOIN') && is(before, 'SELECT', 'DISTINCT'); if (x.k !== 'gap' && !skip) before = x; return !skip })
}
/** MySQL shows the text of a calculation above its column. Undefined where a name was given. */
export function headers(typed: Tok[]): (string | undefined)[] | undefined {
  const t = unforced(typed)
  if (!is(solid(t)[0], 'SELECT', 'WITH')) return
  const main = t.slice(find(t, 'SELECT') + 1), ends: number[] = []
  outer(main, (x, i) => { if (is(x, 'FROM', 'WHERE', 'ORDER', 'LIMIT', 'GROUP', 'HAVING', ...OPS)) ends.push(i) })
  const items = split(main.slice(0, ends[0] ?? main.length), comma).map((x) => trim(is(solid(x)[0], 'DISTINCT') ? x.slice(x.indexOf(solid(x)[0]) + 1) : x))
  if (items.some((x) => solid(x).at(-1)?.t === '*')) return
  return items.map((x) => {
    const s = solid(x), end = s.at(-1), before = s.at(-2)
    let as = false; outer(s, (y) => { if (is(y, 'AS')) as = true })
    const plain = s.length === 1 && named(end) || (s.length === 3 && s[1].t === '.')
    const alias = named(end) && before && before.k !== 'op' && !is(end, 'END', 'NULL', 'TRUE', 'FALSE', 'UNKNOWN', 'DAY', 'WEEK', 'MONTH', 'YEAR', 'HOUR', 'MINUTE') || (named(end) && before?.t === ')')
    return as || plain || alias ? undefined : join(x).replace(/\s+/g, ' ')
  })
}

/** `$.fiber` or `$.size.mm`: the only paths that the practice database reads. */
function pathOf(t?: Tok) {
  const keys = t?.k === 'str' ? /^'\$((?:\.[A-Za-z_]\w*)+)'$/.exec(t.t)?.[1].slice(1).split('.') : undefined
  if (!keys) throw oops('MY011', `The JSON path ${t?.t ?? ''}`)
  return `ARRAY[${keys.map(quote).join(', ')}]`
}
/** `col->>'$.a'` is the value as text, compared exactly as in MySQL. `col->'$.a'` is still JSON, so it may only be shown. */
function json(t: Tok[]): Tok[] {
  if (!t.some((x) => x.t === '->' || x.t === '->>' || (x.k === 'word' && /^JSON_/i.test(x.t)))) return t
  const out: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (x.k === 'word' && /^JSON_/i.test(x.t) && solid(t.slice(i + 1, i + 3))[0]?.t === '(') {
      const open = t.indexOf(solid(t.slice(i + 1, i + 3))[0], i), end = closing(t, open), inner = solid(t.slice(open + 1, end))
      const whole = up(x) === 'JSON_UNQUOTE' && is(inner[0], 'JSON_EXTRACT') && inner[1]?.t === '(' && closing(inner, 1) === inner.length - 1
      const args = split(whole ? inner.slice(2, -1) : inner, comma)
      if (!(whole || up(x) === 'JSON_EXTRACT') || args.length !== 2 || args[1].length !== 1) throw oops('MY011', up(x))
      out.push(...args[0], { k: 'op', t: whole ? '->>' : '->' }, args[1][0]); i = end; continue
    }
    out.push(x)
  }
  const done: Tok[] = []
  for (let i = 0; i < out.length; i++) {
    const x = out[i]
    if (x.t !== '->' && x.t !== '->>') { done.push(x); continue }
    while (done.at(-1)?.k === 'gap') done.pop()
    const col: Tok[] = [done.pop()!]
    if (done.at(-1)?.t === '.') col.unshift(done.splice(-2, 1)[0], done.pop()!)
    let n = i + 1; while (out[n]?.k === 'gap') n++
    const path = pathOf(out[n]), name = join([...col])
    if (!col.every((y) => named(y) || y.t === '.')) throw syntax(x)
    if (x.t === '->') {
      const before = solid(done).at(-1), after = solid(out.slice(n + 1))[0]
      let depth = 0, clause = ''; for (const y of done) { if (y.t === '(') depth++; if (y.t === ')') depth--; if (!depth && is(y, ...CLAUSES)) clause = up(y) }
      if (depth || clause !== 'SELECT' || !(is(before, 'SELECT', 'DISTINCT') || before?.t === ',') || (after && !(after.t === ',' || after.t === ';' || named(after)))) throw oops('MY064', '->')
    }
    // The value keeps the text that was written as its column title.
    done.push(raw(x.t === '->>' ? `(mysql.jtext(${name}, ${path}) COLLATE mysql.bin)` : `((${name} #> ${path})::text COLLATE mysql.bin)`)); i = n
  }
  return done
}
/** ALGORITHM and LOCK say how MySQL may change a table. Only the refusals can be seen here, and they are the real ones. */
function online(t: Tok[], c: Context): Tok[] {
  const w = solid(t)
  if (!w.some((x) => is(x, 'ALGORITHM', 'LOCK'))) return t
  let algorithm = '', lock = ''
  const rest: Tok[] = []
  for (let i = 0; i < t.length; i++) {
    const x = t[i]
    if (!is(x, 'ALGORITHM', 'LOCK') || solid(rest).length < 3) { rest.push(x); continue }
    let n = i + 1; while (t[n]?.k === 'gap' || t[n]?.t === '=') n++
    const value = up(t[n])
    if (is(x, 'ALGORITHM')) { if (!['DEFAULT', 'INSTANT', 'INPLACE', 'COPY'].includes(value)) throw syntax(t[n]); algorithm = value === 'DEFAULT' ? '' : value } else { if (!['DEFAULT', 'NONE', 'SHARED', 'EXCLUSIVE'].includes(value)) throw syntax(t[n]); lock = value === 'DEFAULT' ? '' : value }
    while (rest.at(-1)?.k === 'gap') rest.pop()
    if (rest.at(-1)?.t === ',') rest.pop()
    i = n
  }
  const s = solid(rest), alter = up(s[0]) === 'ALTER'
  const kinds = !alter ? [up(s[0]) === 'CREATE' || up(s[0]) === 'DROP' ? 'INPLACE' : ''] : split(rest.slice(rest.indexOf(s[2]) + 1), comma).map((item) => {
    const q = solid(item), a = up(q[0])
    if (a === 'ADD' && is(q[1], 'INDEX', 'KEY', 'UNIQUE')) return 'INPLACE'
    if (a === 'DROP' && is(q[1], 'INDEX', 'KEY')) return 'INPLACE'
    if (a === 'ADD' && !is(q[1], 'PRIMARY', 'FOREIGN', 'CHECK', 'CONSTRAINT', 'FULLTEXT', 'SPATIAL')) return q.some((y) => is(y, 'STORED')) ? 'COPY' : 'INSTANT'
    if ((a === 'DROP' && !is(q[1], 'PRIMARY', 'FOREIGN', 'CHECK', 'CONSTRAINT')) || (a === 'RENAME' && is(q[1], 'COLUMN'))) return 'INSTANT'
    if (a === 'MODIFY') {
      const at = is(q[1], 'COLUMN') ? 2 : 1, old = home(c, bare(s[2])).cols.find((k) => k.name === bare(q[at]))
      const now = columnOf(q.slice(at), bare(s[2]), c).note.match(/IS '([^|]*)\|/)?.[1]
      if (old && old.type === now) return 'INPLACE'
      const size = (x?: string) => +(/^varchar\((\d+)\)/.exec(x ?? '')?.[1] ?? 0), from = size(old?.type), to = size(now)
      return from && to >= from && (to <= 63 || from > 63) ? 'INPLACE' : 'COPY'
    }
    return ''
  })
  if (kinds.includes('')) throw oops('MY011', 'ALGORITHM or LOCK with this kind of change')
  const needs = kinds.includes('COPY') ? 'COPY' : kinds.includes('INPLACE') ? 'INPLACE' : 'INSTANT'
  if (algorithm === 'INSTANT' && lock) throw oops('MY061', 'LOCK')
  if (algorithm === 'INSTANT' && needs !== 'INSTANT') throw oops('MY062', 'INSTANT')
  if (algorithm === 'INPLACE' && needs === 'COPY') throw oops('MY062', 'INPLACE')
  if (lock === 'NONE' && (algorithm === 'COPY' || needs === 'COPY')) throw oops('MY063', 'NONE')
  return rest
}

export function translate(typed: Tok[], c: Context): Part[] {
  let t = typed
  const head = solid(t), first = up(head[0])
  if ((first === 'ALTER' && is(head[1], 'TABLE')) || ((first === 'CREATE' || first === 'DROP') && head.slice(1, 3).some((x) => is(x, 'INDEX')))) {
    if (first === 'ALTER' && head.some((x) => is(x, 'PARTITION', 'PARTITIONING'))) throw oops('MY011', 'Partitions')
    t = online(t, c)
  }
  t = unforced(json(t))
  const w = solid(t), a = up(w[0]), b = up(w[1])
  if (a === 'SHOW' && b === 'TABLES') return [`SELECT relname AS "Tables" FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','v') ORDER BY 1`]
  if (a === 'SHOW' && (b === 'COLUMNS' || b === 'FIELDS') && w[3]) return [describe(bare(w[3]))]
  if (a === 'SHOW' && ['INDEX', 'INDEXES', 'KEYS'].includes(b) && is(w[2], 'FROM', 'IN')) { if (w[4]) throw oops('MY011', `SHOW INDEX with ${up(w[4])}`); return showIndex(bare(w[3]), c) }
  if (a === 'EXPLAIN' || a === 'ANALYZE' || ((a === 'DESCRIBE' || a === 'DESC') && is(w[1], 'SELECT', 'WITH', 'UPDATE', 'DELETE', 'INSERT', 'ANALYZE', 'FORMAT'))) throw oops('MY021', a)
  if (a === 'SHOW' || a === 'SET' || a === 'REPLACE' || a === 'LOAD' || a === 'LOCK' || a === 'UNLOCK' || a === 'FLUSH' || a === 'OPTIMIZE' || a === 'CHECK' || a === 'KILL') throw oops(a === 'REPLACE' ? 'MY018' : 'MY011', `${a}${a === 'SHOW' ? ` ${b}` : ''}`)
  if ((a === 'DESCRIBE' || a === 'DESC') && w[1]) return [describe(bare(w[1]))]
  if (a === 'USE' || ((a === 'CREATE' || a === 'DROP') && (b === 'DATABASE' || b === 'SCHEMA'))) return []
  if (a === 'CREATE' && (b === 'TABLE' || b === 'TEMPORARY')) return createTable(t, c)
  if (a === 'CREATE' && ['EVENT', 'ROLE', 'SERVER', 'TABLESPACE'].includes(b)) throw oops('MY011', `CREATE ${b}`)
  if (a === 'CREATE' && w.some((x, i) => is(x, 'VIEW') && i < 8)) {
    const v = t.findIndex((x) => is(x, 'VIEW')), as = t.findIndex((x, i) => i > v && is(x, 'AS')), name = solid(t.slice(v + 1))[0]
    if (as < 0) throw syntax(w.at(-1))
    let body = t.slice(as + 1); const check = body.findIndex((x, i) => is(x, 'WITH') && is(solid(body.slice(i + 1))[0], 'CHECK', 'CASCADED', 'LOCAL')), option = check < 0 ? '' : ` ${join(body.slice(check))}`
    if (check >= 0) body = body.slice(0, check)
    if (!isQuery(body)) throw syntax(solid(body)[0])
    const make = `CREATE VIEW ${join(t.slice(v + 1, as))} AS ${sql(query(body, c), c)}${option}`
    // The columns of a view show the MySQL names of their types, as in DESCRIBE.
    const types = `DO $types$ DECLARE r record; BEGIN FOR r IN SELECT attname, format_type(atttypid, atttypmod) f FROM pg_attribute WHERE attrelid = '${name.t}'::regclass AND attnum > 0 LOOP EXECUTE format('COMMENT ON COLUMN ${name.t}.%I IS %L', r.attname, ${[['integer', 'int'], ['character varying', 'varchar'], ['numeric', 'decimal'], ['boolean', 'int'], ['double precision', 'double'], ['timestamp\\(0\\) without time zone', 'datetime'], ['timestamp without time zone', 'datetime']].reduce((x, [from, to]) => `regexp_replace(${x}, '^${from}', '${to}')`, 'r.f')} || '|'); END LOOP; END $types$`
    return b === 'OR' ? [`DROP VIEW IF EXISTS ${name.t}`, make, types] : [make, types]
  }
  if (a === 'CREATE' && w.some((x, i) => is(x, 'INDEX') && i < 3)) {
    const on = w.findIndex((x) => is(x, 'ON')), i = w.findIndex((x) => is(x, 'INDEX')), table = bare(w[on + 1])
    if (on < 0 || !w[on + 2]) throw syntax(w.at(-1))
    if (is(w[1], 'FULLTEXT', 'SPATIAL')) throw oops('MY011', `A ${up(w[1])} index`)
    const have = home(c, table), { cols, down } = indexCols(w.slice(on + 2), table, have.cols.map((x) => x.name)), name = bare(w[i + 1]), more = replaced(have, cols)
    if (w[on + 2 + closing(w.slice(on + 2), 0) + 1]) throw syntax(w[on + 2 + closing(w.slice(on + 2), 0) + 1])
    if ([...have.keys, ...(have.indexes ?? [])].some((k) => plainName(k).toLowerCase() === name && !more.includes(`DROP INDEX "${k.name}"`))) throw oops('MY040', name)
    if (b !== 'UNIQUE') return [...more, ...makeIndex(table, { name, cols, down, link: false })]
    return [...more, `ALTER TABLE ${table} ADD CONSTRAINT "${table}.${name}" UNIQUE (${cols.map((x) => `"${x}"`).join(', ')})`]
  }
  if (a === 'DROP' && b === 'INDEX') { if (!is(w[3], 'ON') || !w[4]) throw syntax(w[3]); return dropIndex(bare(w[4]), bare(w[2]), home(c, bare(w[4]))) }
  if (a === 'RENAME' && b === 'TABLE') return [`ALTER TABLE ${w[2]?.t} RENAME TO ${w[4]?.t}`]
  if (a === 'TRUNCATE') return [`TRUNCATE ${w.at(-1)!.t} RESTART IDENTITY`]
  if (a === 'ALTER' && b === 'TABLE') return alter(t, c)
  if (a === 'INSERT') return insert(t, c)
  if (a === 'UPDATE') return update(t, c)
  if (a === 'DELETE') return remove(t, c)
  if (a === 'SELECT' || a === 'WITH' || a === '(') return [sql(query(t, c), c)]
  return [join(t)]
}
