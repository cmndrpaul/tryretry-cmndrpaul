import { existsSync, readdirSync } from 'node:fs'
import type { Course } from './types.ts'

/** Every written course, read from its folder. For scripts and tests only: the app loads one course at a time with load.ts. */
const here = new URL('.', import.meta.url)
export const written = readdirSync(here).filter((d) => existsSync(new URL(`${d}/index.ts`, here)))
export const readCourse = async (id: string): Promise<Course> => (await import(/* @vite-ignore */ new URL(`${id}/index.ts`, here).href)).default
export const readAll = async () => Object.fromEntries(await Promise.all(written.map(async (id) => [id, await readCourse(id)] as const)))
/** What the app always needs to know about a course, without its lessons. */
export const outline = ({ id, title, blurb, outcomes, lang, units }: Course) => ({ id, title, blurb, outcomes, lang,
  units: units.map((u) => ({ title: u.title, lessons: u.lessons.map(({ id, title, summary, project, lang, file, built, steps }) => ({ id, title, summary, project, lang, file, built, steps: steps.map((s) => s.t).join(' ') })) })) })
