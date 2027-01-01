/** Reads the programs that live inside MySQL: triggers, procedures and functions. It knows a small, fixed part of the language.
 *  Procedures are run statement by statement in mysql.ts. Triggers and functions are written as PL/pgSQL here, because they work inside other statements.
 *  Everything outside of that part is refused with MY011, so that a learner never gets a wrong result. */
import { bare, columnOf, expr, is, oops, orderless, solid, split, sql, syntax, translate, truthy, nested, up, type Context, type Part, type Tok } from './mysql-translate.ts'

export type Var = { name: string; /** As PostgreSQL writes it. */ type: string; text: boolean }
export type Goal = { at: 'var' | 'new' | 'user'; name: string }
export type Handler = { exit: boolean; /** Error numbers, SQLSTATE values, `SQLEXCEPTION` or `NOT FOUND`. */ on: string[]; body: Stmt }
export type Stmt =
  | { k: 'block'; vars: { v: Var; start?: Tok[] }[]; handlers: Handler[]; body: Stmt[] }
  | { k: 'if'; arms: { when?: Tok[]; body: Stmt[] }[] }
  | { k: 'set'; sets: { to: Goal; value: Tok[] }[] }
  | { k: 'signal'; text?: Tok } | { k: 'resignal' } | { k: 'return'; value: Tok[] }
  | { k: 'sql'; t: Tok[]; into?: Goal[] }
export type Param = Var & { mode: 'IN' | 'OUT' | 'INOUT' }
export type Kind = 'PROCEDURE' | 'FUNCTION' | 'TRIGGER'
export type Program = { kind: Kind; name: string; /** What stands behind the program, before the next delimiter. */ rest?: Tok[]; body: Stmt; params: Param[]; returns?: Var; on?: { when: 'BEFORE' | 'AFTER'; what: 'INSERT' | 'UPDATE' | 'DELETE'; table: string } }

const KIND: Kind[] = ['PROCEDURE', 'FUNCTION', 'TRIGGER']
/** `CREATE TRIGGER`, also with DEFINER in between. */
export const programKind = (t: Tok[]): Kind | undefined => { const s = solid(t); return is(s[0], 'CREATE') ? KIND.find((k) => is(s[1], k) || (is(s[1], 'DEFINER') && s.slice(2, 9).some((x) => is(x, k)))) : undefined }
const LATER = ['WHILE', 'LOOP', 'REPEAT', 'CASE', 'LEAVE', 'ITERATE', 'OPEN', 'FETCH', 'CLOSE', 'PREPARE', 'EXECUTE', 'DEALLOCATE', 'GET']
const ENDS = ['COMMIT', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'START', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'GRANT', 'REVOKE']
const no = (what: string) => oops('MY011', what)

export function readProgram(t: Tok[], c: Context): Program {
  let i = 0
  const peek = (n = 0) => { let at = i; for (let k = 0; ; at++) { while (t[at]?.k === 'gap') at++; if (k++ === n) return t[at] } }
  const next = () => { while (t[i]?.k === 'gap') i++; return t[i++] }
  const need = (...w: string[]) => { const x = next(); if (!x || !(is(x, ...w) || w.includes(x.t))) throw syntax(x); return x }
  const name = () => { const x = next(); if (!x || !(x.k === 'word' || x.k === 'quoted')) throw syntax(x); return bare(x) }
  /** Tokens up to a word or sign that is not inside brackets or a CASE. */
  const until = (stop: (x: Tok) => boolean) => {
    const from = i; let d = 0, k = 0
    for (; i < t.length; i++) {
      const x = t[i]
      if (d === 0 && k === 0 && stop(x)) return t.slice(from, i)
      if (x.t === '(') d++; if (x.t === ')') d--
      if (is(x, 'CASE')) k++; if (is(x, 'END') && k) k--
    }
    return t.slice(from)
  }
  need('CREATE')
  if (is(peek(), 'DEFINER')) { while (peek() && !is(peek(), ...KIND)) next() }
  const kind = up(next()) as Kind
  if (is(peek(), 'IF')) throw no(`CREATE ${kind} IF NOT EXISTS`)
  const p: Program = { kind, name: name(), params: [], body: { k: 'block', vars: [], handlers: [], body: [] } }
  const variable = (n: string, w: Tok[]): Var => {
    const s = solid(w), k = up(s[0])
    if (!s.length) throw syntax(peek())
    if (['ENUM', 'JSON', 'TINYINT', 'YEAR'].includes(k) || s.some((x) => is(x, 'UNSIGNED'))) throw no(`${k === 'ENUM' || k === 'JSON' ? k : k === 'TINYINT' || k === 'YEAR' ? k : 'UNSIGNED'} for a variable`)
    const col = columnOf([{ k: 'word', t: `my_v_${n}` }, ...s], 'x', c), type = col.sql.replace(/ COLLATE.*/, '')
    if (col.rest.trim()) throw syntax(s.at(-1))
    return { name: n, type, text: /^(varchar|text)/.test(type) }
  }
  const scopes: string[][] = [], known = (n: string) => scopes.some((s) => s.includes(n))
  if (kind === 'TRIGGER') {
    const when = up(need('BEFORE', 'AFTER')) as 'BEFORE', what = up(need('INSERT', 'UPDATE', 'DELETE')) as 'INSERT'
    need('ON'); let table = name(); if (peek()?.t === '.') { next(); table = name() }
    need('FOR'); need('EACH'); need('ROW')
    if (is(peek(), 'FOLLOWS', 'PRECEDES')) throw no(up(peek()))
    p.on = { when, what, table }
    if (!c.shape[table]) throw Object.assign(new Error(`relation "${table}" does not exist`), { code: '42P01' })
  } else {
    if (peek()?.t !== '(') throw syntax(peek())
    next(); const list = until((x) => x.t === ')'); next()
    for (const q of split(list, (x) => x.t === ',')) {
      let s = solid(q); if (!s.length) { if (solid(list).length) throw syntax(peek()); continue }
      const mode = is(s[0], 'IN', 'OUT', 'INOUT') ? up(s[0]) as 'IN' : 'IN'
      if (is(s[0], 'IN', 'OUT', 'INOUT')) { if (kind === 'FUNCTION') throw syntax(s[0]); s = s.slice(1) }
      const n = bare(s[0]); if (p.params.some((x) => x.name === n)) throw oops('MY022', n)
      p.params.push({ ...variable(n, s.slice(1)), mode })
    }
    if (kind === 'FUNCTION') { need('RETURNS'); const w: Tok[] = [next()]; if (!w[0]) throw syntax(); if (peek()?.t === '(') { next(); w.push({ k: 'op', t: '(' }, ...until((x) => x.t === ')'), { k: 'op', t: ')' }); next() } p.returns = variable('my_out', w) }
    let told = false
    for (;;) {
      const x = peek()
      if (is(x, 'NOT') && is(peek(1), 'DETERMINISTIC')) { next(); next() } else if (is(x, 'DETERMINISTIC')) { next(); told = true }
      else if (is(x, 'NO') && is(peek(1), 'SQL')) { next(); next(); told = true } else if (is(x, 'READS', 'MODIFIES')) { told ||= is(next(), 'READS'); need('SQL'); need('DATA') }
      else if (is(x, 'CONTAINS')) { next(); need('SQL') } else if (is(x, 'COMMENT')) { next(); next() } else if (is(x, 'LANGUAGE')) { next(); need('SQL') }
      else if (is(x, 'SQL') && is(peek(1), 'SECURITY')) { next(); next(); need('DEFINER', 'INVOKER') } else break
    }
    if (kind === 'FUNCTION' && !told) throw oops('MY023', p.name)
    scopes.push(p.params.map((x) => x.name))
  }
  let returns = false, inHandler = 0
  const line = (): Tok[] => { peek(); while (t[i]?.k === 'gap') i++; const x = until((y) => y.t === ';'); while (x.at(-1)?.k === 'gap') x.pop(); return x }
  const semi = () => { const x = next(); if (x?.t !== ';') throw syntax(x) }
  const goal = (w: Tok[], where: Tok | undefined): Goal => {
    const s = solid(w)
    if (s[0]?.t === '@' && s.length === 2) { if (kind !== 'PROCEDURE') throw no(`@${s[1].t} inside a ${kind.toLowerCase()}`); return { at: 'user', name: bare(s[1]) } }
    if (s.length === 3 && s[1].t === '.' && is(s[0], 'NEW', 'OLD') && p.on) {
      const col = bare(s[2])
      row(s[0]); if (is(s[0], 'OLD')) throw oops('MY024', 'OLD row'); if (p.on.when === 'AFTER') throw oops('MY025', 'NEW row')
      const found = c.shape[p.on.table].cols.find((x) => x.name === col); if (!found) throw Object.assign(new Error(`column "${col}" of NEW does not exist`), { code: '42703' })
      return { at: 'new', name: col }
    }
    if (s.length !== 1 || !(s[0].k === 'word' || s[0].k === 'quoted')) throw syntax(s[0] ?? where)
    if (!known(bare(s[0]))) throw oops('MY026', bare(s[0]))
    return { at: 'var', name: bare(s[0]) }
  }
  /** NEW and OLD exist only for some events. */
  const row = (x: Tok) => { if (p.on && ((is(x, 'NEW') && p.on.what === 'DELETE') || (is(x, 'OLD') && p.on.what === 'INSERT'))) throw oops('MY027', `${up(x)}|${p.on.what}`) }
  const look = (w: Tok[]) => {
    const s = solid(w)
    s.forEach((x, n) => {
      if (p.on && is(x, 'NEW', 'OLD') && s[n + 1]?.t === '.') {
        row(x)
        const col = c.shape[p.on.table].cols.find((k) => k.name === bare(s[n + 2])); if (!col) throw Object.assign(new Error(`column "${bare(s[n + 2])}" of ${up(x)} does not exist`), { code: '42703' })
        if (is(x, 'NEW') && p.on.when === 'BEFORE' && p.on.what === 'INSERT' && col.auto) throw oops('MY028', col.name)
        if (is(x, 'NEW') && p.on.when === 'BEFORE' && col.made) throw no(`NEW.${col.name}, a generated column, in a BEFORE trigger`)
      }
      if (kind !== 'PROCEDURE') {
        if (x.t === '@') throw no(`@ inside a ${kind.toLowerCase()}`)
        if (s[n + 1]?.t === '(' && is(x, 'LAST_INSERT_ID', 'ROW_COUNT')) throw no(`${up(x)}() inside a ${kind.toLowerCase()}`)
      }
    })
    return w
  }
  const words = (stop: string[]): Stmt[] => { const out: Stmt[] = []; while (!is(peek(), ...stop)) { if (!peek()) throw oops('MY029', stop.includes('ELSEIF') ? 'END IF' : 'END'); out.push(stmt()); semi() } return out }
  function stmt(): Stmt {
    const x = peek(), w = up(x)
    if (!x) throw syntax()
    if (peek(1)?.t === ':') throw no('A label')
    if (w === 'BEGIN') return block()
    if (w === 'DECLARE') throw syntax(x)
    if (LATER.includes(w)) throw no(w === 'GET' ? 'GET DIAGNOSTICS' : w)
    if (w === 'IF') {
      next(); const arms: { when?: Tok[]; body: Stmt[] }[] = []
      const arm = () => { const when = look(until((y) => is(y, 'THEN') || y.t === ';')); if (!solid(when).length || !is(peek(), 'THEN')) throw syntax(peek()); next(); arms.push({ when, body: words(['ELSEIF', 'ELSE', 'END']) }) }
      arm(); while (is(peek(), 'ELSEIF')) { next(); arm() }
      if (is(peek(), 'ELSE')) { next(); arms.push({ body: words(['END']) }) }
      need('END'); if (!is(peek(), 'IF')) throw oops('MY029', 'END IF'); next()
      if (arms.some((a) => !a.body.length)) throw syntax(x)
      return { k: 'if', arms }
    }
    if (w === 'SET') {
      next(); const all = line(), first = solid(all)
      if (is(first[0], 'AUTOCOMMIT', 'SESSION', 'GLOBAL', 'TRANSACTION') || (first[0]?.t === '@' && first[1]?.t === '@')) throw no('SET for a setting, inside a program')
      return { k: 'set', sets: split(all, (y) => y.t === ',').map((q) => { const at = q.findIndex((y) => y.t === '='); if (at < 0) throw syntax(solid(q).at(-1)); const end = solid(q.slice(0, at)).at(-1)?.t === ':' ? q.slice(0, at).findLastIndex((y) => y.t === ':') : at, value = look(q.slice(at + 1)); if (!solid(value).length) throw syntax(peek()); return { to: goal(q.slice(0, end), first[0]), value } }) }
    }
    if (w === 'SIGNAL') {
      next(); need('SQLSTATE'); if (is(peek(), 'VALUE')) next()
      const state = next(); if (state?.k !== 'str') throw syntax(state); if (state.t !== "'45000'") throw no(`SIGNAL with ${state.t}`)
      if (!is(peek(), 'SET')) return { k: 'signal' }
      next(); if (is(peek(), 'MYSQL_ERRNO')) throw no('MYSQL_ERRNO'); need('MESSAGE_TEXT'); need('=')
      const text = next(); if (!text || !(text.k === 'str' || text.k === 'word' || text.k === 'quoted')) throw syntax(text)
      if (peek()?.t === '(' || (peek() && peek()!.t !== ';')) throw oops('MY030', 'MESSAGE_TEXT')
      if (text.k !== 'str' && !known(bare(text))) throw oops('MY026', bare(text))
      if (text.k === 'str' && text.t.length > 130) throw oops('MY031', 'MESSAGE_TEXT')
      return { k: 'signal', text }
    }
    if (w === 'RESIGNAL') { next(); if (peek() && peek()!.t !== ';') throw no('RESIGNAL with a new message'); if (kind !== 'PROCEDURE') throw no('RESIGNAL here'); return { k: 'resignal' } }
    if (w === 'RETURN') { next(); if (kind !== 'FUNCTION') throw oops('MY032', 'RETURN'); returns = true; const value = look(line()); if (!solid(value).length) throw syntax(peek()); return { k: 'return', value } }
    if (kind !== 'PROCEDURE' && (ENDS.includes(w))) throw oops('MY033', kind.toLowerCase())
    if (KIND.includes(up(peek(1)) as Kind) && is(x, 'CREATE', 'DROP')) throw no(`${w} ${up(peek(1))} inside a procedure`)
    if (kind === 'FUNCTION' && is(x, 'INSERT', 'UPDATE', 'DELETE', 'REPLACE')) throw no('Changing data inside a function')
    if (kind !== 'PROCEDURE' && w === 'CALL') throw no(`CALL inside a ${kind.toLowerCase()}`)
    if (!is(x, 'SELECT', 'WITH', 'INSERT', 'UPDATE', 'DELETE', 'CALL', ...(kind === 'PROCEDURE' ? ENDS : []))) { if (is(x, 'SHOW', 'EXPLAIN', 'REPLACE')) throw no(`${w} inside a program`); throw syntax(x) }
    const all = look(line()), got = into(all)
    if (is(x, 'SELECT', 'WITH') && kind !== 'PROCEDURE' && !got.goals) throw oops('MY034', kind.toLowerCase())
    return { k: 'sql', t: got.t, into: got.goals }
  }
  /** Takes `INTO a, b` out of a SELECT, at the end or before FROM. */
  function into(all: Tok[]): { t: Tok[]; goals?: Goal[] } {
    if (!is(solid(all)[0], 'SELECT', 'WITH')) return { t: all }
    let d = 0, at = -1; all.forEach((x, n) => { if (x.t === '(') d++; if (x.t === ')') d--; if (at < 0 && !d && is(x, 'INTO')) at = n })
    if (at < 0) return { t: all }
    let end = at + 1; while (end < all.length && !is(all[end], 'FROM', 'WHERE', 'FOR', 'ORDER', 'LIMIT', 'GROUP')) end++
    return { t: [...all.slice(0, at), ...all.slice(end)], goals: split(all.slice(at + 1, end), (x) => x.t === ',').map((g) => goal(g, all[at])) }
  }
  function block(): Stmt {
    need('BEGIN'); const mine: string[] = [], out: Extract<Stmt, { k: 'block' }> = { k: 'block', vars: [], handlers: [], body: [] }
    scopes.push(mine)
    while (is(peek(), 'DECLARE')) {
      next()
      if (is(peek(), 'EXIT', 'CONTINUE', 'UNDO') && is(peek(1), 'HANDLER')) {
        if (kind !== 'PROCEDURE') throw no(`A handler inside a ${kind.toLowerCase()}`)
        const exit = is(next(), 'EXIT'); next(); need('FOR'); const on: string[] = []
        do {
          if (peek()?.t === ',') next()
          const x = next()
          if (x?.k === 'num') on.push(x.t)
          else if (is(x, 'SQLSTATE')) { if (is(peek(), 'VALUE')) next(); const s = next(); if (s?.k !== 'str') throw syntax(s); if (!["'45000'", "'23000'"].includes(s.t)) throw no(`A handler for SQLSTATE ${s.t}`); on.push(s.t) }
          else if (is(x, 'SQLEXCEPTION')) on.push('SQLEXCEPTION')
          else if (is(x, 'NOT') && is(peek(), 'FOUND')) { next(); on.push('NOT FOUND') }
          else if (is(x, 'SQLWARNING')) throw no('A handler for SQLWARNING')
          else throw syntax(x)
        } while (peek()?.t === ',')
        inHandler++; const body = stmt(); inHandler--; semi(); out.handlers.push({ exit, on, body }); continue
      }
      if (out.handlers.length) throw oops('MY035', 'DECLARE')
      const names = [name()]; while (peek()?.t === ',') { next(); names.push(name()) }
      if (is(peek(), 'CURSOR', 'CONDITION')) throw no(`A ${up(peek())}`)
      const type = until((x) => x.t === ';' || is(x, 'DEFAULT')); let start: Tok[] | undefined
      if (is(peek(), 'DEFAULT')) { next(); start = look(line()) }
      for (const n of names) { if (mine.includes(n)) throw oops('MY036', n); out.vars.push({ v: variable(n, type), start }) }
      mine.push(...names); semi()
    }
    out.body = words(['END']); need('END'); scopes.pop()
    return out
  }
  p.body = stmt()
  if (peek()?.t === ';') { next(); const rest = t.slice(i); if (solid(rest).length) p.rest = rest }
  else if (peek()) throw syntax(peek())
  if (kind === 'FUNCTION' && !returns) throw oops('MY037', p.name)
  return p
}

/** Puts something in the place of every variable. In MySQL, a variable wins against a column with the same name.
 *  Names that can only be a column or a table stay: after a dot, in a list of columns, and left of `=` in SET. */
export function bind(t: Tok[], value: (name: string) => Tok | undefined): Tok[] {
  const s = solid(t), out: Tok[] = [], change = is(s[0], 'UPDATE', 'INSERT'), into = s.findIndex((x) => is(x, 'INTO')), at = is(s[0], 'INSERT') ? (into < 0 ? 1 : into) : -1
  let d = 0, set = false, list = -1
  if (at >= 0 && s[at + 2]?.t === '(' && !is(s[at + 3], 'SELECT', 'WITH')) list = t.indexOf(s[at + 2])
  t.forEach((x, i) => {
    if (x.t === '(') { d++; } if (x.t === ')') { d--; if (list >= 0 && d === 0 && i > list) list = -2 }
    if (d === 0 && change) { if (is(x, 'SET') || (is(x, 'UPDATE') && is(s[0], 'INSERT'))) set = true; if (is(x, 'WHERE', 'ORDER', 'LIMIT')) set = false }
    const v = x.k === 'word' || x.k === 'quoted' ? value(bare(x)) : undefined
    if (!v) { out.push(x); return }
    const prev = solid(out).at(-1), next = solid(t.slice(i + 1, i + 3))[0]
    const inList = list >= 0 && i > list && d === 1, left = set && d === 0 && next?.t === '=' && (is(prev, 'SET', 'UPDATE') || prev?.t === ','), values = prev?.t === '(' && is(solid(out).at(-2), 'VALUES') && set
    out.push(prev?.t === '.' || next?.t === '.' || next?.t === '(' || inList || left || values || prev?.t === '@' || is(prev, 'AS', 'FROM', 'JOIN', 'INTO', 'UPDATE', 'TABLE') ? x : v)
  })
  // `ORDER BY 3` would mean the third column.
  orderless(t, (item) => { const w = solid(item).filter((x) => !is(x, 'DESC', 'ASC')); if (w.length === 1 && value(bare(w[0]))) throw oops('MY038', w[0].t) })
  return out
}

/* ------------------------------------------------- triggers and functions */

const text = (s: string) => `'${s.replace(/'/g, "''")}'`
/** Tables that a statement reads or changes. */
export const tablesIn = (t: Tok[], c: Context) => { const s = solid(t); return [...new Set(s.flatMap((x, i) => ((x.k === 'word' || x.k === 'quoted') && c.shape[bare(x)] && (is(s[i - 1], 'FROM', 'JOIN', 'INTO', 'UPDATE', 'IGNORE', 'INSERT', 'TABLE') || (s[i - 1]?.t === ',' && !is(s[0], 'INSERT') && s[i + 1]?.t !== '.') || (s[i - 1]?.t === '.' && s[i + 1]?.t !== '.' && is(s[i - 3], 'FROM', 'JOIN', 'INTO', 'UPDATE'))) ? [bare(x)] : []))) ] }
/** The tables that a translated statement changes. */
export const targets = (parts: Part[], c: Context) => [...new Set([...parts.map((x) => (typeof x === 'string' ? x : x.any[0])).join(';').matchAll(/\b(?:INSERT INTO|UPDATE|DELETE FROM)\s+"?([a-z_]\w*)/gi)].map((m) => m[1].toLowerCase()).filter((x) => c.shape[x]))]
/** What the triggers must know about a running statement: `>` marks a table that it changes. */
export const inUse = (t: Tok[], parts: Part[], c: Context) => [...targets(parts, c).flatMap((x) => [x, `>${x}`]), ...tablesIn(t, c)].join(',')
export const walk = (s: Stmt, see: (x: Stmt) => void): void => { see(s); if (s.k === 'block') { s.handlers.forEach((h) => walk(h.body, see)); s.body.forEach((x) => walk(x, see)) } if (s.k === 'if') s.arms.forEach((a) => a.body.forEach((x) => walk(x, see))) }
const tokensOf = (s: Stmt): Tok[][] => s.k === 'sql' ? [s.t] : s.k === 'if' ? s.arms.flatMap((a) => (a.when ? [a.when] : [])) : s.k === 'set' ? s.sets.map((x) => x.value) : s.k === 'return' ? [s.value] : []
/** What a program reads and what it changes. */
export function touches(p: Program, c: Context) {
  const reads = new Set<string>(), writes = new Set<string>()
  walk(p.body, (s) => { for (const t of tokensOf(s)) { const w = is(solid(t)[0], 'INSERT', 'UPDATE', 'DELETE') ? targets(translate(t, c), c) : []; w.forEach((x) => writes.add(x)); tablesIn(t, c).filter((x) => !w.includes(x) || solid(t).filter((y) => bare(y) === x).length > 1).forEach((x) => reads.add(x)); solid(t).forEach((x) => { const f = c.routines?.[bare(x)]; if (f?.kind === 'FUNCTION') touches(f, c).reads.forEach((y) => reads.add(y)) }) } })
  return { reads, writes }
}

function plpgsql(p: Program, c: Context): string {
  const names: string[] = p.params.map((x) => x.name)
  const put = (t: Tok[]) => bind(t, (n) => (names.includes(n) ? { k: 'word', t: `my_v_${n}` } : undefined))
  const value = (t: Tok[]) => expr(put(t), c).trim()
  const one = (s: Stmt): string => {
    if (s.k === 'block') { s.vars.forEach((v) => names.push(v.v.name)); return `${s.vars.length ? `DECLARE ${s.vars.map((v) => `my_v_${v.v.name} ${v.v.type}${v.start ? ` := ${value(v.start)}` : ''};`).join(' ')} ` : ''}BEGIN ${s.body.map(one).join(' ')} NULL; END;` }
    if (s.k === 'if') return `${s.arms.map((a, i) => `${a.when ? `${i ? 'ELSIF' : 'IF'} ${sql(truthy(nested(put(a.when), c)), c)} THEN` : 'ELSE'} ${a.body.map(one).join(' ')}`).join(' ')} END IF;`
    if (s.k === 'set') return s.sets.map((x) => `${x.to.at === 'new' ? `NEW."${x.to.name}"` : `my_v_${x.to.name}`} := ${value(x.value)};`).join(' ')
    if (s.k === 'signal') return `RAISE EXCEPTION USING ERRCODE = '45000', MESSAGE = ${!s.text ? "'Unhandled user-defined exception condition'" : s.text.k === 'str' ? s.text.t : `mysql.told(my_v_${bare(s.text)})`}, DETAIL = '${p.on?.when ?? ''}';`
    if (s.k === 'return') return `my_out := ${value(s.value)}; RETURN my_out;`
    if (s.k === 'resignal') return ''
    const parts = translate(put(s.t), c)
    if (s.into) return `BEGIN ${sqlInto(parts, s.into)} EXCEPTION WHEN no_data_found THEN NULL; END;`
    if (parts.some((x) => typeof x !== 'string')) throw no('ON DUPLICATE KEY UPDATE on a table with several keys, inside a trigger')
    return `PERFORM mysql.enter(${text(targets(parts, c).join(','))}, ${text(inUse(s.t, parts, c))}); ${(parts as string[]).join('; ')}; PERFORM mysql.leave();`
  }
  const sqlInto = (parts: Part[], goals: Goal[]) => `SELECT * INTO STRICT ${goals.map((g) => (g.at === 'new' ? `NEW."${g.name}"` : `my_v_${g.name}`)).join(', ')} FROM (${parts[0] as string}) my_one;`
  return one(p.body)
}
/** A table that is missing is only noticed when the program runs, as in MySQL. */
function body(p: Program, c: Context) {
  try { return plpgsql(p, c) } catch (e) { const x = e as { code?: string; message: string }; if (x.code !== '42P01') throw e; return `RAISE EXCEPTION USING ERRCODE = '42P01', MESSAGE = ${text(x.message)};` }
}
export const functionName = (n: string) => `public."${n}"`
/** The statements that make a function in the practice engine. */
export const makeFunction = (p: Program, c: Context) => [`DROP FUNCTION IF EXISTS ${functionName(p.name)}`, `CREATE FUNCTION ${functionName(p.name)}(${p.params.map((x) => `my_p_${x.name} ${x.type}`).join(', ')}) RETURNS ${p.returns!.type} LANGUAGE plpgsql AS $my_code$ #variable_conflict use_column
DECLARE my_out ${p.returns!.type}; ${p.params.map((x) => `my_v_${x.name} ${x.type} := my_p_${x.name};`).join(' ')} BEGIN ${body(p, c)} END $my_code$`]
/** The statements that make a trigger. MySQL runs triggers in the order in which they were made, and skips changes that come from a foreign key. */
export function makeTrigger(p: Program, c: Context, order: number, careful: boolean) {
  if (c.shape[p.on!.table].own && p.on!.what !== 'INSERT') throw no('A trigger on a table that changes its own rows through a foreign key')
  const { when, what, table } = p.on!, f = `public."my_t_${p.name}"`, back = when === 'AFTER' ? 'NULL' : what === 'DELETE' ? 'OLD' : 'NEW', id = `my${String(order).padStart(4, '0')}_${p.name}`
  return [`DROP TRIGGER IF EXISTS "${id}" ON "${table}"`, `CREATE OR REPLACE FUNCTION ${f}() RETURNS trigger LANGUAGE plpgsql AS $my_code$ #variable_conflict use_column
BEGIN IF NOT mysql.fired(TG_TABLE_NAME) THEN RETURN ${back}; END IF; ${careful ? `PERFORM mysql.once(${text(p.name)});` : ''} ${body(p, c)} RETURN ${back}; END $my_code$`,
  `CREATE TRIGGER "${id}" ${when} ${what} ON "${table}" FOR EACH ROW EXECUTE FUNCTION ${f}()`]
}
/** After the rows are changed, PostgreSQL runs AFTER triggers in one go, and MySQL one by one. It matters only if a trigger can see the other rows. */
export function careful(p: Program, all: Program[], c: Context) {
  if (p.on?.when !== 'AFTER') return false
  const { reads, writes } = touches(p, c), { table } = p.on
  return reads.has(table) || all.some((x) => x.on?.table === table && x.on.when === 'BEFORE' && [...touches(x, c).reads].some((y) => writes.has(y)))
}
