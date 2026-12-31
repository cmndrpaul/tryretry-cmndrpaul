import type { PGlite } from '@electric-sql/pglite'

export type Table = { cols: string[]; rows: (string | null)[][] }
export type RunError = { code: string; message: string; hint?: string; position?: number; /** When the mistake is not in the main file. */ file?: string; /** What was there, when a name was not found. */ clue?: { where: 'column' | 'row' | 'table' | 'file' | 'name'; wanted: string; names: string[]; more: boolean; near: string | null } }
export type Package = 'numpy' | 'pandas' | 'matplotlib' | 'scipy' | 'scikit-learn'
type End = number | null
export type Axis = { label: string; /** False for a label that pandas added by itself. */ own: boolean; lo: End; hi: End; /** Which ends the program chose itself. */ set: [boolean, boolean]; /** Bars start here at 0. */ zero: boolean; scale: string; /** How it writes 1000, when the program chose a style. */ sample: string | null; ticks: End[] | null; names: string[]; flipped: boolean; dates?: string[] }
type Mark = string | number | null
export type Panel = {
  kinds: string[]; title: string; x: Axis; y: Axis
  bars: { of: string; way: 'up' | 'side'; items?: [Mark, End, number][]; bins?: [number, number, End][] }[]
  lines: { of: string; at: [Mark, Mark][] }[]; points: { of: string; at: [Mark, Mark][] }[]
  across: ['across' | 'up', Mark][]; slices: [string, number][]; boxes: { name: string; low: End; q1: End; middle: End; q3: End; high: End; far: number }[]
  grid: (Mark | Mark[])[] | null; areas: number; legend: string[]; legendOwn: boolean; legendTitle: string; text: string[]; colors: string[]
}
/** A chart as data, so that two programs that draw the same chart in different ways are equal. */
export type Chart = { title: string; parts: Panel[] }
/** `w` and `h` are the size in inches that the program asked for. */
export type RunImage = { src: string; alt: string; w: number; h: number; chart: Chart }
export type RunResult = { ok: true; table: Table | null; /** What a Python program printed. */ out?: string; /** The charts of a Python program. */ images?: RunImage[] } | { ok: false; error: RunError; out?: string }

/** Keep dates, numerics and big integers exactly as PostgreSQL prints them. */
export const parsers = { 1082: (v: string) => v, 1114: (v: string) => v, 1184: (v: string) => v, 1700: (v: string) => v, 20: (v: string) => v, 114: (v: string) => v, 3802: (v: string) => v, 1009: (v: string) => v, 1007: (v: string) => v }

/** Lists look as in PostgreSQL too, such as {red,black}. The engine turns them into its own lists at the start, so this is asked for with every run. */
const lists = Object.fromEntries([199, 1000, 1005, 1007, 1009, 1014, 1015, 1016, 1021, 1022, 1115, 1182, 1185, 1231, 2951, 3643, 3807].map((id) => [id, (v: string) => v]))

/** Every run starts from a fresh copy of the practice tables, so nothing a learner types can break the next try. */
export async function resetSql(db: PGlite, seed: string) {
  // One at a time: DISCARD ALL refuses to run next to another statement.
  for (const q of ['ROLLBACK', 'RESET ROLE', 'DISCARD ALL']) await db.exec(q).catch(() => {})
  // Some lessons make schemas and roles of their own, so all of them go, not only public. As on a real server, every role may look into public.
  // Tables with a GiST index go first: the engine cannot drop such an index together with the extension it uses.
  await db.exec(`DO $$ DECLARE s name; t text; BEGIN
    FOR t IN SELECT DISTINCT format('%I.%I', n.nspname, c.relname) FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid JOIN pg_am a ON a.oid = i.relam JOIN pg_class c ON c.oid = x.indrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE a.amname = 'gist' LOOP EXECUTE 'DROP TABLE IF EXISTS ' || t || ' CASCADE'; END LOOP;
    FOR s IN SELECT nspname FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname <> 'information_schema' LOOP EXECUTE format('DROP SCHEMA %I CASCADE', s); END LOOP;
    FOR s IN SELECT rolname FROM pg_roles WHERE rolname !~ '^pg_' AND rolname <> current_user LOOP EXECUTE format('DROP OWNED BY %I', s); EXECUTE format('DROP ROLE %I', s); END LOOP; END $$;
    CREATE SCHEMA public; GRANT USAGE ON SCHEMA public TO public; ${seed}`)
}
export async function runSql(db: PGlite, seed: string, sql: string): Promise<RunResult> {
  await resetSql(db, seed)
  try {
    const out = await db.exec(sql, { rowMode: 'array', parsers: lists })
    const last = [...out].reverse().find((r) => r.fields.length)
    if (!last) return { ok: true, table: null }
    const rows = (last.rows as unknown as unknown[][]).map((r) => r.map((v) => (v === null || v === undefined ? null : String(v))))
    return { ok: true, table: { cols: last.fields.map((f) => f.name), rows } }
  } catch (e) {
    const x = e as { code?: string; message?: string; hint?: string; position?: string }
    return { ok: false, error: { code: x.code ?? '', message: x.message ?? String(e), hint: x.hint, position: x.position ? +x.position : undefined } }
  }
}
