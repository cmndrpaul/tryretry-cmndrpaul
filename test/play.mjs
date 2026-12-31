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
let checked = 0, script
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
  const { page, shot, wide } = await open(size, group.at(-1).file ? done(lessons.length - 1) : undefined)
  const type = async (q) => { await page.locator('.cm-content').click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(q) }
  const btn = (name, exact = true) => page.getByRole('button', { name, exact }), tile = (t) => page.locator('.tiles .tile').filter({ hasText: new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })
  const good = () => page.waitForSelector('.tray.good', { timeout: 20000 }), bad = () => page.waitForSelector('.tray.bad', { timeout: 20000 })
  const retry = async () => { await btn('Try again').click(); await page.waitForSelector('.tray.bad', { state: 'detached' }) }
  for (const lesson of group) {
    await page.goto(`${url}#${lesson.id}`)
    for (const [i, s] of lesson.steps.entries()) {
      const tag = `${lesson.id}-${i + 1}`
      try {
      await page.waitForSelector(`[role=progressbar][aria-valuenow="${i + 1}"]`); await wide(tag); if (process.env.ALL) await shot(tag)
      if (s.t === 'read') { if (s.code) { await btn('Run').click(); await page.waitForSelector(s.fails ? '.note.bad' : '.result', { timeout: 20000 }) } }
      else if (s.t === 'choice' || s.t === 'output') {
        const pick = (o) => page.getByRole('radio').filter({ hasText: plain(o.text) }).filter({ has: page.getByText(plain(o.text), { exact: true }) }).first().click()
        const wrong = s.options.find((o) => !o.ok)
        await pick(wrong); await btn('Check').click(); await bad()
        if (!(await page.locator('.verdict').innerText()).includes(plain(wrong.why).slice(0, 30))) errors.push(`${tag}: no reason shown`)
        await shot(`${s.t}-wrong`); await retry(); await pick(s.options.find((o) => o.ok)); await btn('Check').click()
      } else if (s.t === 'blank') {
        const fill = async (f) => { for (const [k, set] of s.blanks.entries()) { const o = set.find(f), slot = page.locator('.slot').nth(k); if ((await slot.innerText()).trim() === o.text) continue; await slot.click(); await tile(o.text).click() } await btn('Check').click() }
        await fill((o) => !o.ok); await bad(); await shot('blank-wrong'); await retry(); await shot('blank'); await fill((o) => o.ok)
      } else if (s.t === 'match') {
        for (const [k, r] of [...s.rows].reverse().entries()) { await page.locator('.slot').nth(k).click(); await tile(r.answer).click() }
        await btn('Check').click(); await bad(); await retry(); await shot('match')
        for (const [k, r] of s.rows.entries()) { await page.locator('.slot').nth(k).click(); await tile(r.answer).click() } await btn('Check').click()
      } else if (s.t === 'order') {
        for (const l of [...s.lines].reverse()) await tile(l.code).click()
        await btn('Check').click(); await bad(); await shot('order-wrong'); await retry()
        for (const l of s.lines) if (!(await page.locator('.build li').allInnerTexts()).includes(l.code)) await tile(l.code).click()
        await btn('Check').click()
      } else {
        const wrong = s.t === 'build' ? s.checks.at(-1).example : s.mistakes?.[0]?.example
        if (wrong) { await type(wrong); await btn('Run').click(); await bad(); await shot(`${s.t}-wrong`); await retry() }
        await type(s.solution); await btn('Run').click()
      }
      if (s.t !== 'read') { await good(); checked++; await shot(`${s.t}-right`) }
      await page.locator('.tray .btn').click()
      } catch (e) { await shot(`fail-${tag}`); errors.push(`${tag} ${s.t}: ${e.message.split('\n')[0]}`); return }
    }
    await page.waitForSelector('.finish')
    if (lesson.file) { await shot('finish'); const [dl] = await Promise.all([page.waitForEvent('download'), btn('Download it').click()]); script = fs.readFileSync(await dl.path(), 'utf8'); if (!/CREATE VIEW open_loans/.test(script)) errors.push('script is incomplete') }
  }
}

async function pages(size, name) {
  const { page, shot, wide } = await open(size, done(6))
  for (const r of ['home', 'course-sql-1', 'review', 'certificates', 'sql-1-1', 'sql-1-7', 'sql-1-build']) {
    await page.goto(`${url}#${r}`); await page.waitForTimeout(500); await wide(`${name} ${r}`); await shot(`${name}-${r}`, { fullPage: !r.startsWith('sql') && r !== 'review' })
  }
}

/** Pressing Stuck enough times must always lead to a solvable question. */
async function stuck() {
  const { page } = await open([1280, 800]), seen = new Set()
  await page.goto(url)
  for (const l of lessons) for (const [i, s] of l.steps.entries()) if (s.t !== 'read' && !seen.has(s.t)) {
    seen.add(s.t)
    await page.evaluate(([lesson, step]) => localStorage.setItem('caret.progress', JSON.stringify({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: {}, certs: {}, work: {}, last: { lesson, step } })), [l.id, i]).catch(() => {})
    await page.goto(`${url}?${l.id}-${i}#${l.id}`)
    if (!await page.evaluate(() => localStorage.getItem('caret.progress')?.includes('last'))) errors.push('no saved place')
    const help = page.getByRole('button', { name: 'Stuck?' })
    if (s.t === 'choice' || s.t === 'output') { for (const o of s.options.slice(1)) await help.click(); await page.locator('.option.bad').nth(s.options.length - 2).waitFor({ timeout: 2000 }).catch(() => errors.push(`stuck ${s.t}`)) }
    else if (s.t === 'write' || s.t === 'fix' || s.t === 'build') { await help.click(); await help.click(); await page.locator('.note pre').waitFor({ timeout: 2000 }).catch(() => errors.push(`stuck ${s.t}`)) }
    else { for (let k = 0; k < (s.blanks ?? s.lines ?? s.rows).length; k++) await help.click(); await page.getByRole('button', { name: 'Check', exact: true }).click(); await page.locator('.tray.good').waitFor({ timeout: 2000 }).catch(() => errors.push(`stuck ${s.t}`)) }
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
  await page.goto(`${url}#review`); await page.getByRole('radio').filter({ hasText: 'Everything recorded about one product' }).click(); await page.getByRole('button', { name: 'Check', exact: true }).click()
  await page.getByRole('button', { name: 'Finish review' }).click(); if (await page.locator('nav a b').count()) errors.push('review list did not empty')
}

if (process.env.ONLY === 'stuck') await stuck()
else await Promise.all([...[[0, 4], [4, 8], [8, 11], [11, 14], [14, 17], [17, 19]].map(([a, z], i) => play(lessons.slice(a, z), i === 1 ? [1280, 800, 'dark'] : i === 3 ? [375, 760] : [1366, 768])), play(lessons.slice(-1), [1366, 768]), pages([1280, 800], 'light'), pages([1280, 800, 'dark'], 'dark'), pages([375, 760], 'phone'), certificate(), stuck()])
if (shots) fs.writeFileSync(`${shots}/library.sql`, script ?? '')
console.log({ lessons: lessons.length, checked, pdf, errors })
await b.close(); process.exit(errors.length ? 1 : 0)
