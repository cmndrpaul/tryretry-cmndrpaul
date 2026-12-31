// Writes the list of courses and lessons that the app always needs, without the lessons themselves.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { readAll } from '../src/content/all.ts'
export const short = ({ id, title, blurb, outcomes, lang, units }) => ({ id, title, blurb, outcomes, lang,
  units: units.map((u) => ({ title: u.title, lessons: u.lessons.map(({ id, title, summary, project, lang, file, built, steps }) => ({ id, title, summary, project, lang, file, built, steps: steps.map((s) => s.t).join(' ') })) })) })
if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync('src/content/outline.gen.json', JSON.stringify(Object.values(await readAll()).map(short), null, 1) + '\n')
