// Writes the list of courses and lessons that the app always needs, without the lessons themselves.
import { writeFileSync } from 'node:fs'
import { outline, readAll } from '../src/content/all.ts'
writeFileSync('src/content/outline.gen.json', JSON.stringify(Object.values(await readAll()).map(outline), null, 1) + '\n')
