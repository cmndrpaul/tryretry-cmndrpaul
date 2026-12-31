import { describe, expect, it } from 'vitest'
import { finished } from '../../src/content/data-modeling/model.ts'
import { runIn, tableOf, testCourse } from '../harness.ts'

await testCourse('data-modeling')

describe('Data modeling, extra', () => {
  it('shows the rows that the finished database really holds', async () => {
    for (const [name, { cols, rows }] of Object.entries(finished.data)) {
      const r = await runIn('postgres', finished.seed, `SELECT ${cols.join(', ')} FROM ${name}`)
      const line = (all: unknown[][]) => all.map((x) => x.join('|')).sort()
      expect(line(tableOf(r, name).rows), name).toEqual(line(rows))
    }
  })
})
