import { describe, expect, it } from 'vitest'
import { finished } from '../../src/content/warehousing/model.ts'
import { runIn, tableOf, testCourse } from '../harness.ts'

await testCourse('warehousing')

describe('Warehousing, extra', () => {
  it('shows rows that the finished warehouse really holds', async () => {
    for (const [name, { cols, rows }] of Object.entries(finished.data)) {
      const real = tableOf(await runIn('postgres', finished.seed, `SELECT ${cols.join(', ')} FROM ${name}`), name).rows.map((r) => r.join('|'))
      for (const r of rows) expect(real, name).toContain(r.join('|'))
    }
  }, 60000)
})
