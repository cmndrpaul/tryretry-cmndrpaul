import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'
import course from '../../src/content/sql-4/index.ts'
import { parsers, runSql } from '../../src/engine/run.ts'

/** The big tables show only their first rows, typed by hand. They must be the real ones, and the note must give the right number. */
it('the rows we show are the rows that are there', async () => {
  const pg = await PGlite.create({ parsers })
  let looked = 0
  for (const [name, db] of Object.entries(course.dbs)) for (const [table, d] of Object.entries(db.data)) {
    if (!d.note) continue
    const got = await runSql(pg, db.seed, `SELECT * FROM ${table} ORDER BY 1, 2 LIMIT ${d.rows.length}`), all = await runSql(pg, db.seed, `SELECT COUNT(*) FROM ${table}`)
    if (!got.ok || !all.ok) throw new Error(`${name}.${table}`)
    expect(got.table!.cols, `${name}.${table}`).toEqual(d.cols)
    expect(got.table!.rows, `${name}.${table}`).toEqual(d.rows.map((r) => r.map(String)))
    expect(d.note.replace(/,/g, ''), `${name}.${table}`).toMatch(new RegExp(`\\b${all.table!.rows[0][0]} rows`))
    looked++
  }
  expect(looked).toBeGreaterThan(10)
}, 60000)
