type Value = string | number | null
export type Data = Record<string, { cols: string[]; types: string[]; rows: Value[][]; /** Says so when the rows here are only a part of the real table. */ note?: string }>
export type Db = { data: Data; tables: Record<string, string[]>; seed: string }
const lit = (v: Value) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`)
export const insert = (t: string, rows: Value[][]) => `INSERT INTO ${t} VALUES\n  ${rows.map((r) => `(${r.map(lit).join(', ')})`).join(',\n  ')};`

/** Turns plain rows into the SQL that creates them. */
export function makeDb(data: Data): Db {
  return { data, tables: Object.fromEntries(Object.entries(data).map(([t, d]) => [t, d.cols])),
    seed: Object.entries(data).map(([t, d]) => `CREATE TABLE ${t} (${d.cols.map((c, i) => `${c} ${d.types[i]}`).join(', ')});\n${insert(t, d.rows)}`).join('\n') }
}
