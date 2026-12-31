import type { PGlite } from '@electric-sql/pglite'

const asText = (v: string) => v
/** Dates stay as PostgreSQL prints them. Everything else is what PGlite gives a real program. The arrays need their own readers, because the SQL courses turn them into text. */
const list = (one: (v: string) => unknown) => (v: string) => (v === '{}' ? [] : [...v.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => (m[2] === 'NULL' ? null : one(m[1]?.replace(/\\(.)/g, '$1') ?? m[2]))))
export const apiParsers = { 1082: asText, 1114: asText, 1184: asText, 1700: asText, 20: (v: string) => (Number.isSafeInteger(+v) ? +v : BigInt(v)), 114: JSON.parse, 3802: JSON.parse, 1009: list(asText), 1007: list(Number) }

/** Answers the `db` calls of a server program. */
export async function askDb(db: PGlite, what: string, [sql, params]: unknown[]): Promise<unknown> {
  if (what === 'exec') return (await db.exec(sql as string, { parsers: apiParsers })).map(tidy)
  return tidy(await db.query(sql as string, params as unknown[] | undefined, { parsers: apiParsers }))
}
const tidy = (r: { rows: unknown[]; fields: { name: string; dataTypeID: number }[]; affectedRows?: number }) => ({ rows: r.rows, fields: r.fields.map(({ name, dataTypeID }) => ({ name, dataTypeID })), affectedRows: r.affectedRows ?? 0 })
/** Errors lose their extra parts on the way between workers, so they travel as plain values. */
export const plainError = (e: unknown) => { const x = e as Record<string, unknown>; return Object.fromEntries(['name', 'message', 'code', 'detail', 'hint', 'table', 'column', 'constraint'].flatMap((k) => (x[k] === undefined || x[k] === null ? [] : [[k, String(x[k])]]))) }
