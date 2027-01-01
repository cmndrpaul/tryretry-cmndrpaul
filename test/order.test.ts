import { expect, it } from 'vitest'
import { courses, lessonsOf } from '../src/content/catalog.ts'
import { scriptOf } from '../src/content/script.ts'
import { before, emptyProgress, finished } from '../src/lib/progress.ts'

it.each(Object.keys(courses))('%s opens one lesson at a time', (id) => {
  const all = lessonsOf(courses[id]), p = emptyProgress()
  for (const [i, l] of all.entries()) {
    expect(all.filter((x) => !before(p, id, x.id)).map((x) => x.id)).toEqual(all.slice(0, i + 1).map((x) => x.id))
    p.lessons[l.id] = '2026-01-01'
  }
  expect(finished(p, id)).toBe(true)
})

it('puts the learner\'s own code of earlier lessons into the last download', async () => {
  const course = (await import('../src/content/de-project/index.ts')).default, all = lessonsOf(course), last = all.at(-1)!
  const first = all.find((l) => l.id === last.uses![0])!, i = first.steps.findIndex((s) => s.t === 'build'), step = first.steps[i]
  const model = step.t === 'build' ? step.solution : ''
  expect(scriptOf(last, {}, course)).toContain(model)
  const own = scriptOf(last, { [`${first.id}:${i}`]: '# written by the learner' }, course)
  expect(own).toContain('# written by the learner'); expect(own).not.toContain(model)
})
