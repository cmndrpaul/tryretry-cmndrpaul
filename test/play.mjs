// Plays courses in a real browser: npm run build && npx vite preview --port 4173, then e.g. COURSE=python-1 node test/play.mjs [shots dir]
// ONLY=motion, empty, play, pages, stuck, flow or cert runs one part.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { courses, lessonsOf } from '../src/content/catalog.ts'
let chromium
try { ({ chromium } = await import('playwright')) } catch { ({ chromium } = createRequire('/')('playwright')) }
const shots = process.argv[2], url = process.env.URL ?? 'http://localhost:4173/'
if (shots) fs.mkdirSync(shots, { recursive: true })
const b = await chromium.launch(), errors = []
const id = process.env.COURSE ?? 'sql-1', course = courses[id], lessons = lessonsOf(course), isPy = course.lang === 'python'
const plain = (t) => t.replace(/`|\*\*/g, '')
let checked = 0, script
async function open(size, seed) {
  const cx = await b.newContext({ viewport: { width: size[0], height: size[1] }, colorScheme: size[2] ?? 'light', isMobile: size[0] < 500, hasTouch: size[0] < 500 })
  if (seed) await cx.addInitScript((s) => { if (!localStorage.getItem('learn.progress')) localStorage.setItem('learn.progress', s) }, JSON.stringify(seed))
  const page = await cx.newPage()
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = (n, o = {}) => shots && page.screenshot({ path: `${shots}/${n}.png`, ...o })
  const wide = async (n) => { const w = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) errors.push(`${n} is ${w}px too wide`) }
  return { page, shot, wide }
}
const done = (n) => ({ v: 1, name: '', xp: 420, days: {}, steps: id === 'sql-1' ? { 'sql-1-1:1': { tries: 2, ok: true, review: true } } : {}, lessons: Object.fromEntries(lessons.slice(0, n).map((l) => [l.id, '2026-01-02'])), certs: {} })

async function play(group, size) {
  const { page, shot, wide } = await open(size, group.at(-1).file ? done(lessons.length - 1) : undefined)
  const type = async (q) => { await page.locator('.cm-content').click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(q) }
  const btn = (name, exact = true) => page.getByRole('button', { name, exact }), tile = (t) => page.locator('.tiles .tile:not([disabled])').filter({ hasText: new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })
  const good = () => page.waitForSelector('.tray.good', { timeout: 20000 }), bad = () => page.waitForSelector('.tray.bad', { timeout: 20000 })
  const retry = async () => { await btn('Try again').click(); await page.waitForSelector('.tray.bad', { state: 'detached' }) }
  for (const lesson of group) {
    await page.goto(`${url}#${lesson.id}`)
    for (const [i, s] of lesson.steps.entries()) {
      const tag = `${lesson.id}-${i + 1}`
      try {
      await page.waitForSelector(`[role=progressbar][aria-valuenow="${i + 1}"]`); await wide(tag); if (process.env.ALL) await shot(tag)
      if (s.t === 'read') { if (s.code) { await btn('Run').click(); await page.waitForSelector(s.fails ? '.note.bad' : isPy ? '.printed' : '.result', { timeout: 20000 }) } }
      else if (s.t === 'choice' || s.t === 'output') {
        const pick = (o) => page.getByRole('radio').filter({ hasText: plain(o.text) }).filter({ has: page.getByText(plain(o.text), { exact: true }) }).first().click()
        const wrong = s.options.find((o) => !o.ok)
        await pick(wrong); await btn('Check').click(); await bad()
        if (!(await page.locator('.verdict').innerText()).includes(plain(wrong.why).slice(0, 25))) errors.push(`${tag}: no reason shown`)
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
        for (const l of s.lines) if (!(await page.locator('.build li').allTextContents()).includes(l.code)) await tile(l.code).click()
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
    if (lesson.file) { await shot('finish'); const [dl] = await Promise.all([page.waitForEvent('download'), btn('Download it').click()]); script = fs.readFileSync(await dl.path(), 'utf8'); if (!script.includes({ 'sql-1': 'CREATE VIEW open_loans', 'postgresql-1': 'CREATE VIEW schedule', 'mysql-1': 'CREATE VIEW low_stock', 'python-1': 'cashier(member=True)' }[id])) errors.push('script is incomplete') }
  }
}

/** Scrolls down like a person. Everything must have faded in by the end. */
async function rest(page, tag) {
  await page.waitForTimeout(300)
  for (let y = 0, max = 1; y <= max; y += 450) { max = await page.evaluate((y) => { scrollTo(0, y); return document.documentElement.scrollHeight - innerHeight }, y); await page.waitForTimeout(60) }
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(100)
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))
  // Cards further along a carousel fade in when it is moved.
  const left = await page.evaluate(() => [...document.querySelectorAll('[data-rise]')].filter((e) => !e.closest('.slide')).map((e) => e.className || e.tagName))
  if (left.length) errors.push(`${tag}: still hidden: ${left}`)
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(80)
}

/** Fade up on load and on scroll, the line under the menu, hover effects, and none of it for people who turned motion off. */
async function motion() {
  const { page, shot } = await open([1366, 800], done(6)), say = (ok, what) => { if (!ok) errors.push(`motion: ${what}`) }
  const rising = () => page.evaluate(() => document.getAnimations().filter((a) => a.effect.getKeyframes().some((k) => k.translate) && a.playState === 'running').length)
  await page.goto(url); await page.waitForSelector('.hero h1'); say(await rising() > 3, 'nothing fades up on load')
  // Progress saved under the app's earlier names is still there.
  for (const k of ['caret.progress', 'tryloop.progress']) { const moved = await b.newContext(); await moved.addInitScript(([k, s]) => localStorage.setItem(k, s), [k, JSON.stringify(done(6))]); const old = await moved.newPage(); await old.goto(url); say((await old.locator('.stats').innerText()).includes('420 XP'), 'earlier progress is lost'); await moved.close() }
  await page.reload(); await page.waitForSelector('.hero h1'); say(await rising() > 3, 'nothing fades up after a reload'); await page.waitForTimeout(200); await shot('motion-load')
  const wait = await page.locator('[data-rise]').count(); say(wait > 10, 'nothing waits below'); await page.waitForTimeout(1500)
  await page.mouse.move(600, 500); await page.mouse.wheel(0, 900); await page.waitForTimeout(250); say(await rising() > 0 && await page.locator('[data-rise]').count() < wait, 'nothing fades up on scroll'); await shot('motion-scroll'); await rest(page, 'home')
  const line = page.locator('nav .wrap > div a').nth(1), box = await line.boundingBox(), look = () => line.evaluate((e) => { const s = getComputedStyle(e, '::after'); return { x: new DOMMatrix(s.transform).a, from: parseFloat(s.transformOrigin) } })
  say((await look()).x === 0, 'the line shows without hover'); await page.mouse.move(box.x + 20, box.y + 20); const xs = []; for (let i = 0; i < 9; i++) { xs.push(await look()); if (i === 3) await shot('motion-line'); await page.waitForTimeout(50) } await page.waitForTimeout(250)
  say(xs.some((v) => v.x > .05 && v.x < .95) && xs.every((v, i) => !i || v.x >= xs[i - 1].x) && xs.at(-1).from === 0 && (await look()).x === 1, `line ${JSON.stringify(xs)}`)
  await page.mouse.move(600, 700); await page.waitForTimeout(150); const out = await look(); say(out.x < 1 && out.from > 10, `line does not leave to the right ${JSON.stringify(out)}`); await page.waitForTimeout(500); say((await look()).x === 0, 'line stays')
  for (const [r, what] of [['home', '.hero .btn'], ['courses', '.card .btn'], ['courses', '.card'], ['my-courses', '.row .btn']]) {
    await page.goto(`${url}#${r}`); await rest(page, r); const el = page.locator(what).first(), a = await el.boundingBox()
    // The very bottom edge must not flicker.
    await page.mouse.move(a.x + 30, a.y + a.height - 1); await page.waitForTimeout(400); const ys = []; for (let i = 0; i < 6; i++) { ys.push((await el.boundingBox()).y); await page.waitForTimeout(40) }
    say(ys.every((y) => y === ys[0]) && ys[0] < a.y, `${r} ${what} does not lift calmly: ${ys} from ${a.y}`); await shot(`motion-${r}`); await page.mouse.move(2, 2); await page.waitForTimeout(100)
  }
  await page.goto(`${url}#my-courses`); await rest(page, 'mine'); await page.locator('.row .menu > button').first().click(); await page.waitForTimeout(300); await shot('motion-menu'); await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click(); await page.waitForTimeout(500); say(await page.evaluate(() => document.documentElement.dataset.mode) === 'dark', 'dark mode'); await shot('motion-dark')
  const cx = await b.newContext({ viewport: { width: 1366, height: 800 }, reducedMotion: 'reduce' }), calm = await cx.newPage(); await calm.goto(url); await calm.waitForSelector('.hero h1')
  say(await calm.evaluate(() => document.querySelectorAll('[data-rise]').length + document.getAnimations().length) === 0, 'motion is off, but something moves or hides')
}

async function pages(size, name) {
  const { page, shot, wide } = await open(size, done(6))
  for (const r of ['home', 'my-courses', 'courses', 'jobs', 'job-data-scientist', `course-${id}`, 'review', 'certificates', `${id}-1`, `${id}-5`, `${id}-build`]) {
    await page.goto(`${url}#${r}`); await rest(page, `${name} ${r}`); await wide(`${name} ${r}`); await shot(`${name}-${r}`, { fullPage: !r.startsWith(id) && r !== 'review' })
  }
}

/** Pressing Stuck enough times must always lead to a solvable question. */
async function stuck() {
  const { page } = await open([1280, 800]), seen = new Set()
  await page.goto(url)
  for (const l of lessons) for (const [i, s] of l.steps.entries()) if (s.t !== 'read' && !seen.has(s.t)) {
    seen.add(s.t)
    await page.evaluate(([lesson, step]) => localStorage.setItem('learn.progress', JSON.stringify({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: {}, certs: {}, work: {}, started: {}, paths: {}, at: { [lesson.replace(/-[^-]+$/, '')]: { lesson, step } } })), [l.id, i]).catch(() => {})
    await page.goto(`${url}?${l.id}-${i}#${l.id}`)
    if (!await page.evaluate(() => localStorage.getItem('learn.progress')?.includes('"at"'))) errors.push('no saved place')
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
  const number = await page.evaluate((c) => JSON.parse(localStorage.getItem('learn.progress')).certs[c].id, id)
  await page.reload(); await page.waitForSelector('.paper canvas')
  if (number !== await page.evaluate((c) => JSON.parse(localStorage.getItem('learn.progress')).certs[c].id, id)) errors.push('certificate changed after a reload')
  if (id !== 'sql-1') return
  // A question leaves the review list once it is answered correctly there.
  await page.goto(`${url}#review`); await page.getByRole('radio').filter({ hasText: 'Everything recorded about one product' }).click(); await page.getByRole('button', { name: 'Check', exact: true }).click()
  await page.getByRole('button', { name: 'Finish review' }).click(); if (await page.locator('nav a b').count()) errors.push('review list did not empty')
}

/** Every "nothing here yet" message sits in the middle. */
async function empty() {
  for (const size of [[1366, 800], [1366, 800, 'dark'], [375, 760]]) { const { page, shot, wide } = await open(size), n = `empty-${size[0]}${size[2] ?? ''}`
    const mid = async (sel, tag, full) => {
      await page.waitForTimeout(900); await wide(tag); await shot(`${n}-${tag}`)
      const d = await page.evaluate(([sel, full]) => { const e = document.querySelector(sel), k = [...e.children].map((c) => c.getBoundingClientRect()), b = full ? { left: 0, right: document.getElementById("root").getBoundingClientRect().right, top: 0, bottom: innerHeight } : e.getBoundingClientRect()
        return { x: k.map((r) => (r.left + r.right - b.left - b.right) / 2), y: (k[0].top + k.at(-1).bottom - b.top - b.bottom) / 2, more: document.documentElement.scrollHeight - innerHeight } }, [sel, full])
      if (d.x.some((v) => Math.abs(v) > 1) || Math.abs(d.y) > (full ? 24 : 1) || (full && d.more > 0)) errors.push(`${n} ${tag} is not in the middle: ${JSON.stringify(d)}`) }
    await page.goto(`${url}#review`); await mid('.empty', 'review', true); await page.goto(`${url}#certificates`); await mid('.empty', 'certificates', true)
    await page.goto(`${url}#my-courses`); await mid('.blank', 'now'); await page.getByRole('tab', { name: /Complete/ }).click(); await mid('.blank', 'complete')
    await page.goto(`${url}#courses`); await page.getByRole('searchbox').fill('zzz'); await mid('.blank', 'search') }
}

/** Pick any course or path, find it in My courses, open it, take it off again. */
async function flow() {
  const { page, shot } = await open([1366, 800]), link = (name) => page.getByRole('link', { name, exact: true }), must = async (what, n = 1) => { if (await what.count() < n) errors.push(`flow: missing ${what}`) }
  const pct = (t) => page.locator('.row', { hasText: t })
  await page.goto(`${url}#my-courses`); await must(page.getByText('Nothing started yet')); await shot('flow-empty')
  for (const [tab, title] of [['PostgreSQL', 'Introduction to PostgreSQL'], ['MySQL', 'Introduction to MySQL'], ['Python', 'Introduction to Python'], ['SQL', 'Introduction to SQL']]) {
    await page.goto(`${url}#courses`); await page.getByRole('tab', { name: tab, exact: true }).click()
    if (await page.locator('.card .btn').count() !== 1) errors.push(`${tab}: only Beginner should be open`)
    await page.locator('.card .btn').click(); await page.getByRole('heading', { level: 1, name: title }).waitFor()
    if (tab === 'MySQL') { await link('Start lesson 1').click(); await page.getByRole('button', { name: 'Continue' }).click(); await page.locator('.quit').click(); await page.getByRole('heading', { level: 1, name: title }).waitFor() }
  }
  await page.goto(`${url}#jobs`); await page.getByRole('tab', { name: 'Data Scientist' }).click(); await shot('flow-job'); await link('Start this path').click()
  await page.getByRole('heading', { level: 1, name: 'Introduction to Python' }).waitFor()
  await link('My courses').click(); await shot('flow-mine', { fullPage: true }); if (await page.locator('.row').count() !== 5) errors.push(`flow: ${await page.locator('.row').count()} rows, not 5`)
  await pct('Introduction to MySQL').getByRole('link').click(); await link('Start lesson 1').click()
  await page.waitForSelector('[role=progressbar][aria-valuenow="2"]', { timeout: 3000 }).catch(() => errors.push('flow: did not resume at step 2'))
  await page.goto(`${url}#my-courses`); await pct('Introduction to SQL').getByRole('button').click(); await shot('flow-menu'); await page.getByRole('button', { name: 'Start over' }).click(); await must(page.getByRole('button', { name: 'Yes, clear my progress' }))
  await page.getByRole('button', { name: 'Remove from my courses' }).click(); if (await page.locator('.row').count() !== 4) errors.push('flow: remove did not work')
  await page.goto(`${url}#courses`); await page.getByRole('searchbox').fill('logic'); await must(page.getByText('Advanced Python')); await page.getByRole('searchbox').fill('zzz'); await must(page.getByText('Nothing matches')); await page.getByRole('button', { name: 'Show everything' }).click(); await must(page.locator('.card'), 4)
  await page.getByRole('button', { name: 'Expert' }).click(); if (await page.locator('.card').count() !== 1) errors.push('flow: level filter')
  await page.getByRole('button', { name: 'Switch to' }).click()
}

const part = process.env.ONLY, from = +(process.env.FROM ?? 0), to = +(process.env.TO ?? lessons.length - 1), size = +(process.env.WIDTH ?? 1366)
const jobs = { motion, empty, stuck, flow, cert: certificate, pages: () => Promise.all([pages([1280, 800], 'light'), pages([1280, 800, 'dark'], 'dark'), pages([375, 760], 'phone')]),
  play: async () => { const list = lessons.slice(from, to), half = Math.ceil(list.length / 2); await Promise.all([list.length && play(list.slice(0, half), [size, 768]), list.length > 1 && play(list.slice(half), size > 500 ? [1280, 800, 'dark'] : [375, 760]), to >= lessons.length - 1 && play(lessons.slice(-1), [size, 768])]) } }
for (const [name, go] of Object.entries(jobs)) if (!part || part === name) await go()
if (shots && script) fs.writeFileSync(`${shots}/${lessons.at(-1).file}`, script)
console.log(id, part ?? 'all', { lessons: lessons.length, checked, pdf, errors })
await b.close(); process.exit(errors.length ? 1 : 0)
