import { expect, it } from 'vitest'
import { courses, lessonsOf } from '../src/content/catalog.ts'
import { before, emptyProgress, finished } from '../src/lib/progress.ts'

it.each(Object.keys(courses))('%s opens one lesson at a time', (id) => {
  const all = lessonsOf(courses[id]), p = emptyProgress()
  for (const [i, l] of all.entries()) {
    expect(all.filter((x) => !before(p, id, x.id)).map((x) => x.id)).toEqual(all.slice(0, i + 1).map((x) => x.id))
    p.lessons[l.id] = '2026-01-01'
  }
  expect(finished(p, id)).toBe(true)
})
