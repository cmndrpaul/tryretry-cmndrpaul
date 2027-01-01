import { existsSync, readFileSync } from 'node:fs'
import { pictureFile } from './finished.ts'
import { createRequire } from 'node:module'
import { build } from 'vite'
import type { Lang, Step } from '../src/content/types.ts'
import type { Verdict } from '../src/engine/grade.ts'
import type { Done, Mark } from '../src/engine/mark.ts'

/** Web and React answers are tried in a real Chromium, with the page engine of the app. Nothing here uses the network. */
const root = new URL('../', import.meta.url).pathname, home = 'http://localhost:4999'
let going: Promise<any> | undefined
export const browser = () => going ??= (async () => {
  const { chromium } = createRequire('/')('playwright'), out = await build({ root, configFile: false, publicDir: false, logLevel: 'error', build: { write: false, minify: false, target: 'es2022', rolldownOptions: { output: { codeSplitting: false } }, lib: { entry: `${root}test/lab.ts`, formats: ['iife'], name: '__lab' } } })
  const code = ([out].flat()[0] as { output: { code: string }[] }).output[0].code, b = await chromium.launch(), context = await b.newContext({ viewport: { width: 1000, height: 700 } })
  await context.route('**/*', (r: any) => {
    const path = new URL(r.request().url()).pathname, file = pictureFile(path)
    if (path === '/') return r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><meta charset="utf-8"><title>Lab</title><body><script src="/lab.js"></script>' })
    if (path === '/lab.js') return r.fulfill({ contentType: 'text/javascript', body: code })
    return path.startsWith('/images/') && existsSync(file) ? r.fulfill({ body: readFileSync(file) }) : path.startsWith('/images/') ? r.fulfill({ status: 404, body: '' }) : r.abort()
  })
  const page = await context.newPage(); page.on('pageerror', (e: Error) => { console.error(e) }); await page.goto(home)
  return { page, fresh: async () => (await b.newContext({ offline: true })).newPage(), close: () => b.close() }
})()
export const closeBrowser = async () => { if (going) await (await going).close(); going = undefined }
const call = async <T,>(what: string, ...args: unknown[]): Promise<T> => { const { page } = await browser(); return page.evaluate(([w, a]: [string, unknown[]]) => (globalThis as any).lab[w](...a), [what, args]) }
export const webMark = (s: Step, code: string, lang: Lang) => call<Mark>('mark', s, code, lang)
export const webRun = (s: Step, code: string, lang: Lang, more?: object) => call<Done>('run', s, code, lang, more)
export const webPage = (job: object) => call<Done>('page', job)
export const webExplain = (e: object, s: Step, code: string, lang: Lang) => call<Verdict>('explain', e, s, code, lang)
