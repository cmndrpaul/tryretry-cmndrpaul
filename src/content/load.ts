import { useEffect, useState } from 'react'
import type { Course } from './types.ts'

/** Lessons are downloaded one course at a time, when somebody opens one. */
const files = import.meta.glob<Course>('./*/index.ts', { import: 'default' })
const ready = new Map<string, Course>()
export const loaded = (id: string) => ready.get(id)
export async function loadCourse(id: string): Promise<Course> {
  const c = ready.get(id) ?? await files[`./${id}/index.ts`]()
  ready.set(id, c)
  return c
}
/** The course, or nothing while it loads, or the reason it did not. */
export function useCourse(id: string): Course | Error | undefined {
  const [c, set] = useState<Course | Error | undefined>(ready.get(id))
  useEffect(() => { if (!id) return; let on = true; set(ready.get(id)); loadCourse(id).then((x) => on && set(x), (e) => on && set(e instanceof Error ? e : new Error(String(e)))); return () => { on = false } }, [id])
  // Right after a change of course, the state still holds the last one.
  return c instanceof Error || c?.id === id ? c : ready.get(id)
}
