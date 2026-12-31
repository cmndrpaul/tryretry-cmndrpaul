// Plays the whole course in a real browser: npm run build && npx vite preview --port 4173, then node test/play.mjs [shots dir]
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { sql1 } from '../src/content/sql-1/index.ts'
let chromium
try { ({ chromium } = await import('playwright')) } catch { ({ chromium } = createRequire('/')('playwright')) }
const shots = process.argv[2], url = process.env.URL ?? 'http://localhost:4173/'
if (shots) fs.mkdirSync(shots, { recursive: true })
const b = await chromium.launch(), errors = []
const lessons = sql1.units.flatMap((u) => u.lessons)
const plain = (t) => t.replace(/`|\*\*/g, '')
let checked = 0
async function open(size, seed) {
  const cx = await b.newContext({ viewport: { width: size[0], height: size[1] }, colorScheme: size[2] ?? 'light', isMobile: size[0] < 500, hasTouch: size[0] < 500 })
  if (seed) await cx.addInitScript((s) => { if (!localStorage.getItem('caret.progress')) localStorage.setItem('caret.progress', s) }, JSON.stringify(seed))
  const page = await cx.newPage()
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = (n, o = {}) => shots && page.screenshot({ path: `${shots}/${n}.png`, ...o })
  const wide = async (n) => { const w = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) errors.push(`${n} is ${w}px too wide`) }
  return { page, shot, wide }
}
const done = (n) => ({ v: 1, name: '', xp: 420, days: {}, steps: { 'sql-1-1:1': { tries: 2, ok: true, review: true } }, lessons: Object.fromEntries(lessons.slice(0, n).map((l) => [l.id, '2026-01-02'])), certs: {} })

async function play(group, size) {
  const { page, shot, wide } = await open(size)
  const type = async (q) => { await page.locator('.cm-content').click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(q) }
  for (const lesson of group) {
    const li = lessons.indexOf(lesson)
    await page.goto(`${url}#${lesson.id}`)
    for (const [i, s] of lesson.steps.entries()) {
    const tag = `${lesson.id}-${i + 1}`
    if (s.t === 'read') { if (s.code) { await page.getByRole('button', { name: 'Run', exact: true }).click(); await page.waitForSelector('.result') } }
    else if (s.t === 'choice' || s.t === 'output') {
      const pick = (o) => page.locator('.options li').filter({ has: page.getByRole('button').filter({ has: page.getByText(plain(o.text), { exact: true }) }) }).getByRole('button').first().click()
      const wrong = s.options.find((o) => !o.ok)
      await pick(wrong)
      if (!(await page.locator('.options .bad p').innerText()).includes(plain(wrong.why).slice(0, 30))) errors.push(`${tag}: no reason shown`)
      if (li === 4 && i === 1) await shot('choice-wrong')
      await pick(s.options.find((o) => o.ok))
    } else if (s.t === 'blank') {
      const press = async (f) => { for (const [k, set] of s.blanks.entries()) await page.getByRole('group', { name: `Blank ${k + 1}` }).getByRole('button', { name: set.find(f).text, exact: true }).click(); await page.getByRole('button', { name: 'Check' }).click() }
      await press((o) => !o.ok); await page.waitForSelector('.feedback.bad'); if (li === 4) await shot('blank-wrong'); await press((o) => o.ok)
    } else if (s.t === 'order') {
      await page.getByRole('button', { name: 'Check' }).click(); await page.waitForSelector('.feedback.bad'); if (li === 8) await shot('order-wrong')
      for (const [k, l] of s.lines.entries()) for (;;) {
        const now = await page.locator('.sorter code').allInnerTexts(); const at = now.indexOf(l.code); if (at <= k) break
        await page.getByRole('button', { name: `Move ${l.code} up`, exact: true }).click()
      }
      await page.getByRole('button', { name: 'Check' }).click()
    } else {
      const m = s.mistakes?.[0]
      if (m) { await type(m.example); await page.getByRole('button', { name: 'Run and check' }).click(); await page.waitForSelector('.feedback.bad'); if ([4, 5, 12].includes(li)) await shot(`code-wrong-${tag}`) }
      await type(s.solution); await page.getByRole('button', { name: 'Run and check' }).click()
    }
    if (s.t !== 'read') { await page.waitForSelector('.feedback.good, .options .good', { timeout: 15000 }); checked++ }
    if (li === 3 && s.t === 'write') await shot('code-right')
    if (li === 0 && i === 2) await shot('read')
    await wide(tag)
    await page.getByRole('button', { name: i === lesson.steps.length - 1 ? 'Finish lesson' : 'Next', exact: true }).click()
  }
  await page.waitForSelector('.finish')
  }
  if (group.includes(lessons.at(-1))) await shot('finish')
}

async function pages(size, name) {
  const { page, shot, wide } = await open(size, done(6))
  for (const r of ['home', 'course-sql-1', 'review', 'certificates', 'sql-1-1', 'sql-1-7']) {
    await page.goto(`${url}#${r}`); await page.waitForTimeout(500); await wide(`${name} ${r}`); await shot(`${name}-${r}`, { fullPage: true })
  }
}

let pdf
async function certificate() {
  const { page, shot } = await open([1280, 1000], done(lessons.length))
  await page.goto(`${url}#certificates`); await page.getByLabel('Your full name').fill('Sample Learner'); await page.getByRole('button', { name: 'Create certificate' }).click()
  await page.waitForSelector('.paper canvas'); await shot('certificate')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()])
  pdf = { name: dl.suggestedFilename(), bytes: fs.statSync(await dl.path()).size }
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('caret.progress')).certs['sql-1'].id)
  await page.reload(); await page.waitForSelector('.paper canvas')
  if (id !== await page.evaluate(() => JSON.parse(localStorage.getItem('caret.progress')).certs['sql-1'].id)) errors.push('certificate changed after a reload')
  // A question leaves the review list once it is answered correctly there.
  await page.goto(`${url}#review`); await page.locator('.options button').filter({ hasText: 'Everything recorded about one product' }).click()
  await page.getByRole('button', { name: 'Finish review' }).click(); if ((await page.locator('nav').innerText()).includes('Review (')) errors.push('review list did not empty')
}

await Promise.all([play(lessons.slice(0, 5), [1280, 800]), play(lessons.slice(5, 9), [1280, 800, 'dark']), play(lessons.slice(9), [1280, 800]), pages([1280, 800], 'light'), pages([1280, 800, 'dark'], 'dark'), pages([375, 760], 'phone'), certificate()])
console.log({ checked, pdf, errors })
await b.close(); process.exit(errors.length ? 1 : 0)
