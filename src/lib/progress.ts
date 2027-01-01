import { useSyncExternalStore } from 'react'
import { courses, findLesson, lessonsOf, needs, stepId } from '../content/catalog.ts'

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
  /** The open lesson and step of each course. */
  at: Record<string, { lesson: string; step: number }>
  /** Courses and job paths on the My Courses page, with the time they were last opened. */
  started: Record<string, number>; paths: Record<string, number>
}
// Not named after the app, so a new name never touches it. The app's earlier names are still read.
const KEY = 'learn.progress', OLD = ['tryloop.progress', 'caret.progress']
export const emptyProgress = (): Progress => ({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: {}, certs: {}, work: {}, at: {}, started: {}, paths: {} })

/** Progress as this version of the app knows it, or nothing if it is something else. */
export function tidy(p: any): Progress | undefined {
  if (p?.v !== 1) return
  const { last, ...old } = { ...emptyProgress(), ...p }
  // Progress saved before My Courses existed still belongs there.
  if (!p.started) for (const c of Object.keys(courses)) if (Object.keys({ ...old.steps, ...old.lessons }).some((k) => k.startsWith(`${c}-`))) old.started = { ...old.started, [c]: 1 }
  if (last && !p.at) { const c = findLesson(last.lesson)?.course.id; if (c) old.at = { [c]: last } }
  return old
}
function load(): Progress {
  try { return tidy(JSON.parse([KEY, ...OLD].map((k) => localStorage.getItem(k)).find(Boolean) ?? 'null')) ?? emptyProgress() } catch { /* storage is off: progress lasts for this visit */ }
  return emptyProgress()
}
let state = load()
const subs = new Set<() => void>()
function update(f: (p: Progress) => Progress) {
  state = f(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* see load */ }
  subs.forEach((s) => s())
}
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); subs.forEach((s) => s()) } })

export const getProgress = () => state
export const setProgress = (p: Progress) => update(() => p)
export const onProgress = (f: () => void) => { subs.add(f) }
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
export const visit = (course: string, lesson: string, step: number) => update((p) => ({ ...p, at: { ...p.at, [course]: { lesson, step } }, started: { ...p.started, [course]: Date.now() } }))
export const startCourse = (id: string) => update((p) => ({ ...p, started: { ...p.started, [id]: Date.now() } }))
export const startPath = (id: string) => update((p) => ({ ...p, paths: { ...p.paths, [id]: Date.now() } }))
const without = <T,>(o: Record<string, T>, drop: (k: string) => boolean) => Object.fromEntries(Object.entries(o).filter(([k]) => !drop(k)))
/** Only takes it off the list. Finished lessons stay finished. */
export const hide = (id: string) => update((p) => ({ ...p, started: without(p.started, (k) => k === id), paths: without(p.paths, (k) => k === id) }))
/** Clears the lessons of one course. XP and the certificate stay. */
export const startOver = (id: string) => update((p) => { const mine = (k: string) => k.startsWith(`${id}-`); return { ...p, steps: without(p.steps, mine), lessons: without(p.lessons, mine), work: without(p.work, mine), at: without(p.at, (k) => k === id) } })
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
/** Finished means every lesson and project. A certificate counts too, so lessons added later never close a course again. */
export const finished = (p: Progress, id: string) => { if (!courses[id]) return false; if (p.certs[id]) return true; const c = courseProgress(p, id); return c.done === c.total }
/** Courses that must be finished first. An empty list means the course is open. */
export const missing = (p: Progress, id: string) => (finished(p, id) ? [] : needs(id).filter((x) => !finished(p, x)))
/** Lessons open one after another. This is the lesson to finish first, or nothing when the lesson is open. Finished lessons stay open. */
export const before = (p: Progress, course: string, lesson: string) => {
  if (p.lessons[lesson] || finished(p, course)) return
  const { next } = courseProgress(p, course)
  return next?.id === lesson ? undefined : next
}
export const reviewIds = (p: Progress) => Object.keys(p.steps).filter((id) => {
  if (!p.steps[id].review) return false
  const [l, i] = id.split(':'), course = findLesson(l)?.course.id
  if (!course || missing(p, course).length) return false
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
/** The learner's name, here and on every certificate. Numbers and dates stay the same. */
export const setName = (name: string) => update((p) => ({ ...p, name, certs: Object.fromEntries(Object.entries(p.certs).map(([k, c]) => [k, { ...c, name }])) }))
