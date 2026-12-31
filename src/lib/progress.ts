import { useSyncExternalStore } from 'react'
import { courses, findLesson, lessonsOf, stepId } from '../content/catalog.ts'

export type Cert = { id: string; course: string; name: string; date: string }
export type Progress = {
  v: 1; name: string; xp: number
  days: Record<string, number>
  /** One record per question, however many tries it takes. */
  steps: Record<string, { tries: number; ok: boolean; review: boolean }>
  lessons: Record<string, string>
  certs: Record<string, Cert>
  /** Accepted SQL from build projects, so it can be downloaded. */
  work: Record<string, string>
  last?: { lesson: string; step: number }
}
const KEY = 'caret.progress'
const empty = (): Progress => ({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: {}, certs: {}, work: {} })

function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (p?.v === 1) return { ...empty(), ...p }
  } catch { /* storage is off: progress lasts for this visit */ }
  return empty()
}
let state = load()
const subs = new Set<() => void>()
function update(f: (p: Progress) => Progress) {
  state = f(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* see load */ }
  subs.forEach((s) => s())
}
window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); subs.forEach((s) => s()) } })

export const getProgress = () => state
export const useProgress = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getProgress)

export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const earn = (p: Progress, n: number): Progress => ({ ...p, xp: p.xp + n, days: { ...p.days, [localDay()]: (p.days[localDay()] ?? 0) + n } })

/** XP is earned once per question. Extra tries never cost anything. */
export function answer(id: string, ok: boolean, inReview = false) {
  update((p) => {
    const was = p.steps[id] ?? { tries: 0, ok: false, review: false }
    const now = { tries: was.tries + 1, ok: was.ok || ok, review: ok ? (inReview ? false : was.review) : true }
    const next = { ...p, steps: { ...p.steps, [id]: now } }
    return ok && !was.ok ? earn(next, 10) : next
  })
}
export const saveWork = (id: string, sql: string) => update((p) => ({ ...p, work: { ...p.work, [id]: sql } }))
export const visit = (lesson: string, step: number) => update((p) => ({ ...p, last: { lesson, step } }))
export function finishLesson(id: string) {
  update((p) => p.lessons[id] ? p : earn({ ...p, lessons: { ...p.lessons, [id]: localDay() } }, 20))
}

export function streak(days: Progress['days']) {
  const d = new Date()
  if (!days[localDay(d)]) d.setDate(d.getDate() - 1)
  let n = 0
  while (days[localDay(d)]) { n++; d.setDate(d.getDate() - 1) }
  return n
}
export function courseProgress(p: Progress, id: string) {
  const all = lessonsOf(courses[id])
  const done = all.filter((l) => p.lessons[l.id]).length
  return { done, total: all.length, next: all.find((l) => !p.lessons[l.id]) }
}
export const reviewIds = (p: Progress) => Object.keys(p.steps).filter((id) => {
  if (!p.steps[id].review) return false
  const [l, i] = id.split(':')
  const step = findLesson(l)?.lesson.steps[+i]
  return !!step && step.t !== 'read'
})
export { stepId }

export function issueCert(course: string, name: string) {
  const c = courseProgress(state, course)
  if (c.done < c.total) return
  const abc = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'
  const id = `${course.toUpperCase()}-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => abc[b % abc.length]).join('')}`
  update((p) => ({ ...p, name, certs: { ...p.certs, [course]: { id, course, name, date: localDay() } } }))
}
/** Correct the name without changing the number or date. */
export const renameCert = (course: string, name: string) =>
  update((p) => ({ ...p, name, certs: { ...p.certs, [course]: { ...p.certs[course], name } } }))
