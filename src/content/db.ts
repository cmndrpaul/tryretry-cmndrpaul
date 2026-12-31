type Value = string | number | null
export type Data = Record<string, { cols: string[]; types: string[]; rows: Value[][]; /** Says so when the rows here are only a part of the real table. */ note?: string }>
export type Db = { data: Data; tables: Record<string, string[]>; seed: string }
const lit = (v: Value) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`)
export const insert = (t: string, rows: Value[][]) => `INSERT INTO ${t} VALUES\n  ${rows.map((r) => `(${r.map(lit).join(', ')})`).join(',\n  ')};`

/** MySQL ignores a link that is written beside its column, so `REFERENCES table (id)` moves to a line of its own. */
function columns({ cols, types }: Data[string]): string {
  const links: string[] = []
  const own = cols.map((c, i) => `${c} ${types[i].replace(/ REFERENCES (\w+) \((\w+)\)/, (link) => { links.push(`FOREIGN KEY (${c})${link}`); return '' })}`)
  return [...own, ...links].join(', ')
}

/** Turns plain rows into the SQL that creates them. */
export function makeDb(data: Data): Db {
  return { data, tables: Object.fromEntries(Object.entries(data).map(([t, d]) => [t, d.cols])),
    seed: Object.entries(data).map(([t, d]) => `CREATE TABLE ${t} (${columns(d)});\n${insert(t, d.rows)}`).join('\n') }
}
