import type { Progress } from './progress.ts'

/** Text that is equal for equal values. The database does not keep the order of keys. */
const text = (v: unknown): string => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x) ?? ''
export const same = (a: unknown, b: unknown) => text(a) === text(b)

/** Takes the side that changed since `base`. `both` decides when both sides changed the same thing. */
function each<T>(base: Record<string, T>, here: Record<string, T>, there: Record<string, T>, both: (h: T, t: T, key: string) => T) {
  const out: Record<string, T> = {}
  for (const k of new Set([...Object.keys(there), ...Object.keys(here)])) {
    const b = base[k], h = here[k], t = there[k]
    const v = same(h, t) || same(t, b) ? h : same(h, b) ? t : h === undefined ? t : t === undefined ? h : both(h, t, k)
    if (v !== undefined) out[k] = v
  }
  return out
}

const most = (a: number, b: number) => Math.max(a, b)

/** Joins progress from this browser (`here`) and the account (`there`). `base` is what both had the last time they matched. */
export function merge(base: Progress, here: Progress, there: Progress): Progress {
  // Something finished in both places earns its XP once.
  const twice = 10 * Object.keys(here.steps).filter((k) => here.steps[k].ok && there.steps[k]?.ok && !base.steps[k]?.ok).length
    + 20 * Object.keys(here.lessons).filter((k) => there.lessons[k] && !base.lessons[k]).length
  const started = each(base.started, here.started, there.started, most)
  return {
    v: 1,
    name: same(here.name, base.name) ? there.name : here.name,
    xp: Math.max(here.xp, there.xp, here.xp + there.xp - base.xp - twice),
    days: each(base.days, here.days, there.days, most),
    steps: each(base.steps, here.steps, there.steps, (h, t) => ({ tries: Math.max(h.tries, t.tries), ok: h.ok || t.ok, review: h.review })),
    lessons: each(base.lessons, here.lessons, there.lessons, (h, t) => (h < t ? h : t)),
    // A certificate that is already in the account keeps its number.
    certs: each(base.certs, here.certs, there.certs, (h, t) => (h.id === t.id ? h : t)),
    work: each(base.work, here.work, there.work, (h) => h),
    // Where you are in a course follows the place you opened it last.
    at: each(base.at, here.at, there.at, (h, t, k) => ((here.started[k] ?? 0) >= (there.started[k] ?? 0) ? h : t)),
    started, paths: each(base.paths, here.paths, there.paths, most),
  }
}
