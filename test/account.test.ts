import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { merge } from '../src/lib/merge.ts'
import type { Progress } from '../src/lib/progress.ts'

const p = (o: Partial<Progress> = {}): Progress => ({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: {}, certs: {}, work: {}, at: {}, started: {}, paths: {}, ...o })
const ok = { tries: 1, ok: true, review: false }

describe('joining progress', () => {
  const base = p({ xp: 30, steps: { a: ok }, lessons: { L1: '2026-01-01' }, started: { sql: 5 } })
  it('keeps work from both devices', () => {
    const m = merge(base, p({ ...base, xp: 40, steps: { a: ok, b: ok } }), p({ ...base, xp: 50, lessons: { L1: '2026-01-01', L2: '2026-01-02' } }))
    expect(m).toEqual(p({ ...base, xp: 60, steps: { a: ok, b: ok }, lessons: { L1: '2026-01-01', L2: '2026-01-02' } }))
  })
  it('gives XP once for the same question', () => { const both = p({ ...base, xp: 40, steps: { a: ok, b: ok } }); expect(merge(base, both, both)).toEqual(both) })
  it('is safe when a save arrived but its answer did not', () => {
    const sent = p({ ...base, xp: 40, steps: { a: ok, b: ok } }), more = p({ ...base, xp: 50, steps: { a: ok, b: ok, c: ok } })
    expect(merge(base, more, sent)).toEqual(more)
  })
  it('does not bring back a course that was started over', () => { const m = merge(base, p({ ...base, steps: {}, lessons: {} }), base); expect([m.steps, m.lessons, m.xp]).toEqual([{}, {}, 30]) })
  it('ignores the order of keys', () => expect(merge(p({ steps: { a: ok } }), p(), p({ steps: { a: { review: false, ok: true, tries: 1 } } })).steps).toEqual({}))
  it('moves guest progress into an empty account and back', () => { expect(merge(p(), base, p())).toEqual(base); expect(merge(p(), p(), base)).toEqual(base) })
  it('opens the place used last and keeps numbers whole', () => {
    const m = merge(p(), p({ started: { sql: 9 }, at: { sql: { lesson: 'x', step: 1 } }, days: { d: 10 } }), p({ started: { sql: 4 }, at: { sql: { lesson: 'y', step: 2 } }, days: { d: 30 } }))
    expect([m.started, m.at, m.days]).toEqual([{ sql: 9 }, { sql: { lesson: 'x', step: 1 } }, { d: 30 }])
  })
  it('keeps the certificate number of the account', () => { const c = (id: string) => ({ sql: { id, course: 'sql', name: 'A', date: 'd' } }); expect(merge(p(), p({ certs: c('new') }), p({ certs: c('old') })).certs).toEqual(c('old')) })
})

describe('database rules', () => {
  let db: PGlite
  const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b'
  /** Runs one statement the way Supabase does for a visitor or a logged-in learner. */
  const as = (who: string | null, sql: string) => db.transaction(async (t) => { await t.exec(`select set_config('test.uid', '${who ?? ''}', true); set local role ${who ? 'authenticated' : 'anon'}`); return t.query<any>(sql) })
  beforeAll(async () => {
    db = await PGlite.create()
    // What Supabase has before our file runs, including access to new tables for everyone.
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key); insert into auth.users values ('${A}'), ('${B}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;`)
    const setup = readFileSync('supabase/setup.sql', 'utf8'); await db.exec(setup); await db.exec(setup)
    await as(A, `insert into progress (user_id, data) values ('${A}', '{"xp":1}')`)
  }, 60000)
  it('shows learners their own row only', async () => { expect((await as(A, 'select * from progress')).rows).toHaveLength(1); expect((await as(B, 'select * from progress')).rows).toHaveLength(0) })
  it('gives visitors nothing', async () => { await expect(as(null, 'select * from progress')).rejects.toThrow(/permission denied/); await expect(as(null, `insert into progress (user_id, data) values ('${B}', '{}')`)).rejects.toThrow(/permission denied/) })
  it('refuses to write for someone else', async () => {
    await expect(as(B, `insert into progress (user_id, data) values ('${A}', '{}')`)).rejects.toThrow(/row-level security/)
    expect((await as(B, `update progress set data = '{"xp":999}'`)).affectedRows).toBe(0)
    await expect(as(A, `update progress set user_id = '${B}'`)).rejects.toThrow(/row-level security/)
    expect((await as(A, 'select data from progress')).rows[0].data).toEqual({ xp: 1 })
  })
  it('refuses to delete, and refuses huge or odd data', async () => {
    await expect(as(A, 'delete from progress')).rejects.toThrow(/permission denied/)
    await expect(as(A, `update progress set data = jsonb_build_object('x', repeat('a', 1000001))`)).rejects.toThrow(/check constraint/)
    await expect(as(A, `update progress set data = '[]'`)).rejects.toThrow(/check constraint/)
  })
  it('saves only on top of the version that was read', async () => { const save = () => as(A, `update progress set data = '{"xp":2}', version = 2 where user_id = '${A}' and version = 1 returning version`); expect((await save()).rows).toHaveLength(1); expect((await save()).rows).toHaveLength(0) })
  it('removes progress together with the account', async () => { await db.exec(`delete from auth.users where id = '${A}'`); expect((await db.query('select * from progress')).rows).toHaveLength(0) })
})
