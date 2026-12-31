import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect } from 'vitest'
import type { Lang, Lesson } from '../src/content/types.ts'
import { browser } from './browser.ts'

const root = new URL('../', import.meta.url).pathname
/** Pictures of the courses. The samples borrow the drinks of the app. */
export const pictureFile = (path: string) => { const own = `${root}public/${path.replace(/^\//, '')}`; return existsSync(own) ? own : `${root}src/photos/${path.split('/').at(-1)}` }

/** Tries a downloaded file as a learner would: opened from disk in a browser, or started with Node.js. */
export async function tryFile(lesson: Lesson, lang: Lang, text: string) {
  const has = lesson.proof?.has; expect(has, 'the lesson says what the file shows').toBeTruthy()
  const dir = mkdtempSync(join(tmpdir(), 'finished-')), file = join(dir, lesson.file!)
  try {
    writeFileSync(file, text)
    if (lang === 'web' || lang === 'react') {
      expect(lesson.file).toMatch(/\.html$/)
      const page = await (await browser()).fresh(), errors: string[] = []
      page.on('pageerror', (e: Error) => errors.push(e.message)); page.on('console', (m: any) => m.type() === 'error' && errors.push(m.text()))
      await page.goto(pathToFileURL(file).href); await page.waitForLoadState('load')
      expect(await page.evaluate('document.body.innerText')).toContain(has)
      expect(await page.evaluate('[...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)')).toEqual([]); expect(errors).toEqual([])
      await page.context().close(); return
    }
    expect(lesson.file).toMatch(/\.mjs$/)
    symlinkSync(`${root}node_modules`, join(dir, 'node_modules'))
    const port = 20000 + Math.floor(Math.random() * 20000), p = spawn(process.execPath, [file], { env: { ...process.env, PORT: String(port) } })
    let out = '', err = ''
    const ended = new Promise((r) => p.on('exit', r)), said = new Promise<void>((r) => p.stdout.on('data', (d) => { out += d; if (/Your server answers/.test(out)) r() }))
    p.stderr.on('data', (d) => { err += d })
    if (lang === 'js') { p.stdin.end((lesson.proof?.inputs ?? []).map((x) => `${x}\n`).join('')); expect(await ended, err).toBe(0); expect(out).toContain(has); return }
    try {
      await Promise.race([said, ended]); expect(err).toBe(''); const { requests } = lesson.steps.find((s) => s.requests)!, path = (typeof requests![0] === 'string' ? requests![0] : requests![0].send).split(' ')[1]
      const r = await fetch(`http://127.0.0.1:${port}${path}`); expect(await r.text()).toContain(has)
    } finally { p.kill(); await ended }
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
