import { explain, mark, runStep, type Tools } from '../src/engine/mark.ts'
import { openFrame, readyPage, runPage } from '../src/engine/web/page.ts'
/** What the tests use inside a real browser: the same engine as the app. */
const tools: Tools = { js: async () => { throw new Error('Not here') }, page: (job) => runPage(job) }
Object.assign(globalThis, { lab: {
  mark: (s: never, code: string, lang: never) => mark(s, code, lang, tools, { seed: '', tables: {} }),
  run: (s: never, code: string, lang: never, more?: never) => runStep(s, code, lang, tools, '', more),
  explain, page: runPage, openFrame, readyPage,
} })
