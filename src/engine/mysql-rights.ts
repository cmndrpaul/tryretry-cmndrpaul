import type { Program } from './mysql-program.ts'
import { bare, is, oops, solid, split, syntax, up, type Tok } from './mysql-translate.ts'

/** Users and what they may do, by `name@host`. The practice database has only one connection, so nobody can log in as another user.
 *  It checks the statements and shows the list, and the course says so. */
export type Rights = Record<string, { on: string; level: number; what: string[] }[]>
const KNOWN = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'EXECUTE', 'ALL']
const DB = 'bank'

export function rights(t: Tok[], all: Rights, there: { tables: string[]; programs: Program[] }): { cols: string[]; rows: string[][] } | undefined {
  const s = solid(t), a = up(s[0])
  let i = 0
  /** `'app'@'localhost'` */
  const user = () => { const n = s[i++], text = (x?: Tok) => { if (!x || !['str', 'word', 'quoted'].includes(x.k)) throw syntax(x); return x.k === 'str' ? x.t.slice(1, -1) : x.t.replace(/"/g, '') }, name = text(n); if (s[i]?.t !== '@') return `${name}@%`; i++; return `${name}@${text(s[i++])}` }
  const shown = (u: string) => u.split('@').map((x) => `'${x}'`).join('@'), quoted = (u: string) => u.split('@').map((x) => `\`${x}\``).join('@')
  if (a === 'SHOW') {
    if (!is(s[2], 'FOR')) throw oops('MY011', 'SHOW GRANTS without a user')
    i = 3; const u = user(), g = all[u]; if (!g) throw oops('MY055', shown(u))
    return { cols: [`Grants for ${u}`], rows: [[`GRANT USAGE ON *.* TO ${quoted(u)}`], ...[...g].sort((x, y) => x.level - y.level).map((x) => [`GRANT ${x.what.map((w) => (w === 'ALL' ? 'ALL PRIVILEGES' : w)).join(', ')} ON ${x.on} TO ${quoted(u)}`])] }
  }
  if (a === 'CREATE' || a === 'DROP') {
    i = 2; let maybe = false; if (is(s[i], 'IF')) { maybe = true; i += a === 'CREATE' ? 3 : 2 }
    const u = user()
    if (a === 'CREATE') {
      if (is(s[i], 'IDENTIFIED')) { if (!is(s[i + 1], 'BY') || s[i + 2]?.k !== 'str') throw syntax(s[i + 1]); i += 3 }
      if (s[i]) throw s[i].t === ',' || is(s[i], 'PASSWORD', 'ACCOUNT', 'WITH', 'REQUIRE', 'DEFAULT', 'COMMENT') ? oops('MY011', `CREATE USER with ${s[i].t}`) : syntax(s[i])
      if (all[u]) { if (maybe) return; throw oops('MY056', `CREATE USER|${shown(u)}`) }
      all[u] = []
    } else { if (s[i]) throw syntax(s[i]); if (!all[u]) { if (maybe) return; throw oops('MY056', `DROP USER|${shown(u)}`) } delete all[u] }
    return
  }
  if (a === 'ALTER') throw oops('MY011', 'ALTER USER')
  const on = s.findIndex((x) => is(x, 'ON')), to = s.findIndex((x) => is(x, a === 'GRANT' ? 'TO' : 'FROM'))
  if (on < 0) throw oops('MY011', `${a} without ON`)
  if (to < on) throw syntax(s.at(-1))
  const what = split(s.slice(1, on), (x) => x.t === ',').map((q) => { if (q[1]?.t === '(') throw oops('MY011', 'A right for single columns'); if (!q[0]) throw syntax(s[on]); if (!is(q[0], ...KNOWN)) throw oops('MY011', `The right ${q.map(up).join(' ')}`); if (q[1] && !is(q[1], 'PRIVILEGES')) throw syntax(q[1]); return up(q[0]) })
  i = on + 1; let kind = 'TABLE'; if (is(s[i], 'PROCEDURE', 'FUNCTION', 'TABLE')) kind = up(s[i++])
  const name = s.slice(i, to), star = (n: number) => name[n]?.t === '*', dot = name[1]?.t === '.'
  let target: string, level: number
  if (name.length === 3 && dot && star(0) && star(2)) { target = '*.*'; level = 0 } else if (name.length === 3 && dot && star(2)) { target = `\`${bare(name[0])}\`.*`; level = 1 }
  else {
    if (!(name.length === 1 || (name.length === 3 && dot)) || star(0)) throw syntax(name[1] ?? s[to])
    const plain = bare(name.at(-1)), base = dot ? bare(name[0]) : DB
    if (kind === 'TABLE') { if (what.includes('EXECUTE')) throw oops('MY057', 'EXECUTE'); if (!there.tables.includes(plain)) throw Object.assign(new Error(`relation "${plain}" does not exist`), { code: '42P01' }) }
    else { if (what.some((x) => !['EXECUTE', 'ALL'].includes(x))) throw oops('MY057', what[0]); if (!there.programs.some((p) => p.kind === kind && p.name === plain)) throw oops('MY050', `${kind} ${plain}`) }
    target = `${kind === 'TABLE' ? '' : `${kind} `}\`${base}\`.\`${plain}\``; level = kind === 'TABLE' ? 2 : 3
  }
  i = to + 1; const u = user(); if (s[i]) throw s[i].t === ',' || is(s[i], 'WITH') ? oops('MY011', `${a} with ${s[i].t}`) : syntax(s[i])
  if (!all[u]) throw oops(a === 'GRANT' ? 'MY058' : 'MY055', `${shown(u)}${a === 'REVOKE' && level === 2 ? `|${bare(name.at(-1))}` : ''}`)
  const mine = all[u], have = mine.find((x) => x.on === target)
  if (a === 'REVOKE') { if (!have) throw oops('MY055', `${shown(u)}${level === 2 ? `|${bare(name.at(-1))}` : ''}`); have.what = what.includes('ALL') ? [] : have.what.filter((x) => !what.includes(x)); if (!have.what.length) mine.splice(mine.indexOf(have), 1); return }
  const both = [...new Set([...(have?.what ?? []), ...what])], list = both.includes('ALL') ? ['ALL'] : KNOWN.filter((x) => both.includes(x))
  if (have) have.what = list; else mine.push({ on: target, level, what: list })
}
