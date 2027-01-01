// Plays courses in a real browser: npm run build && npx vite preview --port 4173, then e.g. COURSE=python-1 node test/play.mjs [shots dir]
// ONLY=lock, order, loading, icons, motion, header, burger, boxes, empty, play, pages, stuck, flow, pick, cert, google or account runs one part.
// The sample courses need their own build: npx vite build -c test/samples/vite.config.ts --outDir dist-samples && npx vite preview -c test/samples/vite.config.ts --outDir dist-samples --port 4185
// Then COURSE=sample-charts or COURSE=web-sample with ONLY=play, or ONLY=loading for the progress line, a broken connection and an endless loop (add WIDTH=375 for the phone). DARK=1 plays everything in dark mode.
// `account` needs the build with email login: VITE_EMAIL_LOGIN=on npx vite build --outDir dist-email && npx vite preview --outDir dist-email --port 4174, then URL=http://localhost:4174/ ONLY=account
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { readCourse } from '../src/content/all.ts'
import { careers, courses, languages, lessonsOf, needs } from '../src/content/catalog.ts'
import { hasFiles, mainFile, readFiles } from '../src/content/files.ts'
import { isPage, isWeb, langOf, langs } from '../src/content/langs.ts'
import { readSample, samples } from './samples/samples.ts'
let chromium
try { ({ chromium } = await import('playwright')) } catch { ({ chromium } = createRequire('/')('playwright')) }
const shots = process.argv[2], url = process.env.URL ?? 'http://localhost:4173/'
if (shots) fs.mkdirSync(shots, { recursive: true })
const b = await chromium.launch(), errors = []
const id = process.env.COURSE ?? 'sql-1', sample = samples.includes(id), course = await (sample ? readSample : readCourse)(id), lessons = lessonsOf(course)
// Every step of a web sample gets a picture of the whole page.
const full = sample && isWeb(course.lang)
const plain = (t) => t.replace(/`|\*\*/g, '')
// Python packages take a while on the first run.
const SOON = +process.env.SOON || (course.packages ? 90000 : 20000)
let checked = 0, script
async function open(size, seed) {
  const cx = await b.newContext({ viewport: { width: size[0], height: size[1] }, colorScheme: size[2] ?? (process.env.DARK ? 'dark' : 'light'), isMobile: size[0] < 500, hasTouch: size[0] < 500 })
  if (seed) await cx.addInitScript((s) => { if (self === top && !localStorage.getItem('learn.progress')) localStorage.setItem('learn.progress', s) }, JSON.stringify(seed))
  const page = await cx.newPage()
  // LOST=2: the connection loses every picture, two times out of three. LOST=99: it never comes.
  if (process.env.LOST) { const n = {}; await cx.route('**/images/**', (r) => ((n[r.request().url()] = (n[r.request().url()] ?? 0) + 1) % (+process.env.LOST + 1) ? r.fulfill({ status: 403, contentType: 'text/html', body: '' }) : r.continue())) }
  page.on('pageerror', (e) => errors.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url(), r.headers()['x-vercel-mitigated'] ?? '', r.headers().server ?? '') }); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = (n, o = {}) => shots && page.screenshot({ path: `${shots}/${n}.png`, fullPage: full, ...o })
  const wide = async (n) => { const w = await page.evaluate(() => Math.round(Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll('main')].map((e) => e.getBoundingClientRect().right)) - innerWidth)); if (w > 0) errors.push(`${n} is ${w}px too wide`) }
  return { page, shot, wide }
}
/** Lessons of every course that has to be finished before this one opens. */
const all = (x) => needs(x).flatMap((y) => [...all(y), y]), earlier = [...new Set(all(id))].filter((x) => courses[x]).flatMap((x) => lessonsOf(courses[x]))
const done = (n) => ({ v: 1, name: '', xp: 420, days: {}, steps: id === 'sql-1' ? { 'sql-1-1:1': { tries: 2, ok: true, review: true } } : {}, lessons: Object.fromEntries([...earlier, ...lessons.slice(0, n)].map((l) => [l.id, '2026-01-02'])), certs: {} })

async function play(group, size) {
  const { page, shot, wide } = await open(size, done(lessons.indexOf(group[0])))
  const typeRaw = async (q) => { await page.locator('.cm-content').click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(q) }
  // Types each file into its own tab.
  const typeFiles = async (s, lang, code) => {
    const own = readFiles(code, mainFile(s, langs[lang].main)), start = Object.keys(readFiles(s.start ?? '', mainFile(s, langs[lang].main)))
    for (const n of hasFiles(s.start ?? '') ? start : []) own[n] ??= ''
    for (const [n, t] of Object.entries(own)) { const tab = page.getByRole('tab', { name: n, exact: true }); if (await tab.count()) { await tab.click(); await page.waitForFunction((n) => document.querySelector('.cm-content')?.getAttribute('aria-label').includes(n), n) } await typeRaw(t) }
  }
  /** The page inside the preview, once it was drawn. */
  const seen = async (tag) => { const f = page.locator('.screen iframe.on'); await f.waitFor({ timeout: 8000 }); const inner = await (await f.elementHandle()).contentFrame(); const t = await inner.locator('body').innerText().catch(() => ''); if (!t.trim() && !await inner.locator('img').count()) errors.push(`${tag}: the preview is empty`); return t }
  const btn = (name, exact = true) => page.getByRole('button', { name, exact }), tile = (t) => page.locator('.tiles .tile:not([disabled])').filter({ hasText: new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })
  const good = () => page.waitForSelector('.tray.good', { timeout: SOON }), bad = () => page.waitForSelector('.tray.bad', { timeout: SOON })
  const charts = async (tag) => { for (const c of await page.locator('.chart img').evaluateAll((l) => l.map((i) => ({ ok: i.complete && i.naturalWidth > 300, alt: i.alt, w: i.getBoundingClientRect().width })))) if (!c.ok || c.alt.length < 10 || c.w < 200) errors.push(`${tag}: chart ${JSON.stringify(c)}`) }
  const retry = async () => { await btn('Try again').click(); await page.waitForSelector('.tray.bad', { state: 'detached' }) }
  for (const lesson of group) {
    const langIn = (s) => langOf(course, lesson, s)
    await page.goto(`${url}#${lesson.id}`)
    for (const [i, s] of lesson.steps.entries()) {
      const tag = `${lesson.id}-${i + 1}`
      try {
      await page.waitForSelector(`[role=progressbar][aria-valuenow="${i + 1}"]`); await wide(tag); if (await page.locator('.peek [role=tab]').evaluateAll((l) => l.some((e) => e.scrollWidth > e.clientWidth))) errors.push(`${tag}: table names overlap`); if (process.env.ALL) await shot(tag)
      const lang = langIn(s), web = isWeb(lang), look = isPage(lang), isPy = langs[lang].text
      if (web && s.t === 'read') { if (s.code) { await page.waitForSelector('.cm-content'); if (look && !s.fails) await seen(tag); await btn('Run').click(); await page.waitForSelector(s.fails && !s.requests ? '.note.bad' : look ? '.screen iframe.on' : s.requests ? '.replies li' : '.printed', { timeout: 20000 }); if (look) { await page.waitForTimeout(150); await wide(`${tag} preview`) } await shot(`${tag}-ran`) } }
      else if (s.t === 'read') { if (s.code) { await btn('Run').click(); await page.waitForSelector(s.fails ? '.note.bad' : isPy ? '.printed, .chart' : '.result', { timeout: SOON }); await charts(tag); await wide(`${tag} after the run`); if (process.env.ALL) { await shot(`${tag}-ran`); await shot(`${tag}-run`, { fullPage: true }) } } }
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
        const wrong = s.t === 'build' ? s.checks.at(-1).example : s.mistakes?.[0]?.example ?? s.checks?.[0]?.example, type = web ? (q) => typeFiles(s, lang, q) : typeRaw
        if (web) await page.waitForSelector('.cm-content')
        if (wrong) { await type(wrong); await btn('Run').click(); await bad(); if (web && s.checks && await page.locator('.checks .bad').count() + (await page.locator('.checks .dot svg').count() ? 0 : 1) === 0) errors.push(`${tag}: no requirement is marked`); await charts(tag); await wide(`${tag} with a wrong answer`); await shot(web ? `${tag}-wrong` : `${s.t}-wrong`); if (process.env.ALL && !web) await shot(`${tag}-wrong`, { fullPage: true }); await retry() }
        await type(s.solution); await btn('Run').click()
      }
      if (s.t !== 'read') { await good(); await charts(tag); checked++; if (look && s.t !== 'choice' && s.t !== 'match') await seen(tag); await wide(`${tag} right`); await shot(web ? `${tag}-right` : `${s.t}-right`) }
      await page.locator('.tray .btn').click()
      } catch (e) { await shot(`fail-${tag}`); errors.push(`${tag} ${s.t}: ${e.message.split('\n')[0]}`); return }
    }
    await page.waitForSelector('.finish'); const to = lessons[lessons.indexOf(lesson) + 1]; if (await page.locator('.tray .btn').getAttribute('href') !== (to ? `#${to.id}` : '#certificates')) errors.push(`${lesson.id}: the finish page does not open the next lesson`)
    if (lesson.file) { await page.waitForTimeout(1500); await shot('finish'); const [dl] = await Promise.all([page.waitForEvent('download'), btn('Download it').click()]); script = fs.readFileSync(await dl.path(), 'utf8'); const last = isWeb(langIn(lesson.steps[0])) ? Object.values(readFiles(lesson.steps.findLast((x) => x.t === 'build').solution, 'main')).at(-1) : lesson.steps.findLast((x) => x.t === 'build').solution; if (!script.replace(/\s+/g, '').includes(last.replace(/[\s;]+$/, '').replace(/\s+/g, ''))) errors.push('script is incomplete') }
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
  const line = page.locator('.links a').nth(1), box = await line.boundingBox(), look = () => line.evaluate((e) => { const s = getComputedStyle(e, '::after'); return { x: new DOMMatrix(s.transform).a, from: parseFloat(s.transformOrigin) } })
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

/** The logo in the browser tab on every page, and words for every picture. */
async function icons() {
  const { page } = await open([1280, 800], { ...done(lessons.length), certs: { [id]: { id: 'TEST', course: id, name: 'Sample Learner', date: '2026-01-02' } } })
  for (const r of ['#home', '#my-courses', '#courses', '#jobs', '#account', '#certificates', `#course-${id}`, `#${lessons[0].id}`, '#sql-1-4', 'privacy', 'cookies', 'terms', '404']) {
    await page.goto(url + r); await page.waitForTimeout(400)
    const found = await page.evaluate(async () => { const links = [...document.querySelectorAll('link[rel~=icon], link[rel=apple-touch-icon]')]
      return { icons: await Promise.all(links.map((l) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth > 0); i.onerror = () => ok(false); i.src = l.href }))),
        silent: [...document.querySelectorAll('img, canvas, svg')].filter((e) => !(e.tagName === 'IMG' ? e.alt.trim() : e.getAttribute('aria-label')) && !e.closest('[aria-hidden=true], [role=img][aria-label]')).map((e) => e.outerHTML.slice(0, 90)) } })
    if (found.icons.length !== 3 || found.icons.includes(false)) errors.push(`${r}: tab icon ${found.icons}`); if (found.silent.length) errors.push(`${r}: no words for ${found.silent}`)
  }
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
    await page.evaluate(([lesson, step, lessons]) => localStorage.setItem('learn.progress', JSON.stringify({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons, certs: {}, work: {}, started: {}, paths: {}, at: { [lesson.replace(/-[^-]+$/, '')]: { lesson, step } } })), [l.id, i, done(lessons.indexOf(l)).lessons]).catch(() => {})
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
  await page.goto(`${url}#certificates`); await page.locator('section', { hasText: course.title }).filter({ has: page.getByLabel('Your full name') }).last().getByLabel('Your full name').fill('Sample Learner'); await page.locator('section', { hasText: course.title }).filter({ has: page.getByLabel('Your full name') }).last().getByRole('button', { name: 'Create certificate' }).click()
  await page.waitForSelector('.paper canvas'); await shot('certificate')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()])
  pdf = { name: dl.suggestedFilename(), bytes: fs.statSync(await dl.path()).size }
  const number = await page.evaluate((c) => JSON.parse(localStorage.getItem('learn.progress')).certs[c].id, id)
  await page.reload(); await page.waitForSelector('.paper canvas')
  if (number !== await page.evaluate((c) => JSON.parse(localStorage.getItem('learn.progress')).certs[c].id, id)) errors.push('certificate changed after a reload')
  if (id !== 'sql-1') return
  // A question leaves the review list once it is answered correctly there.
  await page.goto(`${url}#review`); await page.getByRole('radio').filter({ hasText: 'Everything recorded about one product' }).click(); await page.getByRole('button', { name: 'Check', exact: true }).click()
  await page.getByRole('button', { name: 'Finish review' }).click(); await page.getByText('Review finished').waitFor({ timeout: 3000 }).catch(() => errors.push('the end of the review is missing')); if (await page.locator('.top a b').count()) errors.push('review list did not empty')
  // A list with questions of two courses, from an early lesson to a late one and back.
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('learn.progress')); for (const k of ['python-1-1:1', 'sql-1-16:1', 'python-1-2:1']) p.steps[k] = { tries: 2, ok: true, review: true }; localStorage.setItem('learn.progress', JSON.stringify(p)) })
  await page.reload(); for (let i = 0; i < 3; i++) { const help = page.getByRole('button', { name: 'Stuck?' }); await help.waitFor({ timeout: 5000 }); for (let k = 0; k < 8; k++) await help.click(); const o = page.locator('.option:not(.bad) button'); if (await o.count()) await o.first().click(); await page.getByRole('button', { name: 'Check', exact: true }).click(); await page.locator('.tray.good .btn').click() }
  await page.getByText('Review finished').waitFor({ timeout: 3000 })
}

/** Every "nothing here yet" message sits in the middle. */
async function empty() {
  for (const size of [[1366, 800], [1366, 800, 'dark'], [375, 760]]) { const { page, shot, wide } = await open(size), n = `empty-${size[0]}${size[2] ?? ''}`
    const mid = async (sel, tag, full) => {
      await page.waitForTimeout(900); await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})))); await wide(tag); await shot(`${n}-${tag}`)
      const d = await page.evaluate(([sel, full]) => { const e = document.querySelector(sel), k = [...e.children].map((c) => c.getBoundingClientRect()), b = full ? { left: 0, right: document.getElementById("root").getBoundingClientRect().right, top: 0, bottom: innerHeight } : e.getBoundingClientRect()
        return { x: k.map((r) => (r.left + r.right - b.left - b.right) / 2), y: (k[0].top + k.at(-1).bottom - b.top - b.bottom) / 2, more: document.documentElement.scrollHeight - innerHeight } }, [sel, full])
      if (d.x.some((v) => Math.abs(v) > 1) || Math.abs(d.y) > (full ? 24 : 1)) errors.push(`${n} ${tag} is not in the middle: ${JSON.stringify(d)}`) }
    await page.goto(`${url}#review`); await mid('.empty', 'review', true); await page.goto(`${url}#certificates`); await mid('.empty', 'certificates', true)
    await page.goto(`${url}#my-courses`); await mid('.blank', 'now'); await page.getByRole('tab', { name: /Complete/ }).click(); await mid('.blank', 'complete')
    await page.goto(`${url}#courses`); await page.getByRole('searchbox').fill('zzz'); await mid('.blank', 'search') }
}

/** A level stays shut until every lesson and project of the level before it is finished. */
async function lock() {
  const basics = lessonsOf(courses['sql-1']), seed = (n) => ({ v: 1, name: '', xp: 0, days: {}, steps: {}, lessons: Object.fromEntries(basics.slice(0, n).map((l) => [l.id, '2026-01-02'])), certs: {}, started: { 'sql-1': 1, 'sql-2': 2 }, paths: {} }), say = (ok, what) => { if (!ok) errors.push(`lock: ${what}`) }
  for (const size of [[1366, 800], [1366, 800, 'dark'], [375, 760]]) for (const n of [0, 5, basics.length - 1, basics.length]) {
    const { page, shot, wide } = await open(size, seed(n)), free = n === basics.length, name = `lock-${size[0]}${size[2] ?? ''}-${n}`
    await page.goto(`${url}#home`); await page.locator('.langs').scrollIntoViewIfNeeded(); await page.waitForTimeout(500)
    say(await page.locator('.langs a.shut[href="#course-sql-2"]').count() === (free ? 0 : 1), `${name}: home`); say(await page.locator('.langs a[href="#course-sql-1"]:not(.shut)').count() === 1, `${name}: Beginner is open`)
    if (n === 5) { await shot(`${name}-home`); await wide(`${name} home`) }
    await page.goto(`${url}#courses`); await page.waitForTimeout(400)
    const card = page.locator('.card', { hasText: courses['sql-2'].title }); say(await card.locator('a.soon', { hasText: 'Finish Introduction to SQL first' }).count() === (free ? 0 : 1), `${name}: card`); if (n === 5) await shot(`${name}-cards`)
    await page.goto(`${url}#course-sql-2`); await page.waitForTimeout(400); say(await page.locator('.path li:not(.shut) a').count() === (free ? 1 : 0), `${name}: course page`); if (n === 5) { await shot(`${name}-course`); await wide(`${name} course`) }
    await page.goto(`${url}#sql-2-1`); await page.waitForTimeout(700); say(await page.getByText('is still locked').count() === (free ? 0 : 1), `${name}: a lesson by its address`); say(await page.locator('.stage').count() === (free ? 1 : 0), `${name}: lesson shown`); if (n === 5) { await shot(`${name}-lesson`); await wide(`${name} lesson`) }
    await page.goto(`${url}#my-courses`); await page.waitForTimeout(400); say(await page.getByRole('link', { name: 'Locked: Intermediate SQL' }).count() === (free ? 0 : 1), `${name}: my courses`); if (n === 5) { await shot(`${name}-mine`); await wide(`${name} my courses`) }
    await page.context().close()
  }
}

/** Pick any course or path, find it in My courses, open it, take it off again. */
/** Lessons open one after another, on the course page and by address. */
async function order() {
  const ids = lessons.map((l) => l.id), last = ids.length - 1, say = (ok, what) => { if (!ok) errors.push(`order: ${what}`) }
  const has = (list, more = {}) => ({ ...done(0), xp: 0, steps: {}, lessons: { ...done(0).lessons, ...Object.fromEntries(list.map((i) => [ids[i], '2026-01-02'])) }, ...more })
  const upTo = (n) => ids.slice(0, n).map((_, i) => i)
  // Done lessons, which one is next, and how many are open. An older account may have done a later lesson already: it stays open.
  for (const [name, list, next, count, more] of [['new', [], 0, 1], ['middle', upTo(4), 4, 5], ['gap', [0, 1, 7], 2, 4], ['build', upTo(last), last, last + 1], ['all', upTo(last + 1), -1, last + 1], ['certificate', [0], 1, last + 1, { certs: { [id]: { id: 'TEST', course: id, name: 'A', date: '2026-01-02' } } }]])
    await Promise.all([[1366, 800], [1366, 800, 'dark'], [375, 760]].map(async (size) => {
      const { page, shot, wide } = await open(size, has(list, more)), n = `order-${name}-${size[0]}${size[2] ?? ''}`
      await page.goto(`${url}#course-${id}`); await rest(page, n); await wide(n); await shot(n); const links = await page.locator('.path li:not(.shut) a').evaluateAll((l) => l.map((a) => a.hash.slice(1))); say(links.length === count && (next < 0 || links.includes(ids[next])), `${n}: open ${links}`)
      say(await page.locator('.path .next').count() === (next < 0 ? 0 : 1), `${n}: next`); if (next >= 0) say(await page.locator('.aside .btn, aside .btn').first().getAttribute('href') === `#${ids[next]}`, `${n}: main button`)
      for (const i of [0, 1, 2, 5, 8, last]) { await page.goto(`${url}#${ids[i]}`); const free = links.includes(ids[i]); await page.locator(free ? '.player' : '.empty').waitFor({ timeout: 8000 }).catch(() => say(false, `${n}: lesson ${ids[i]} should be ${free ? 'open' : 'locked'}`)); say(await page.locator('nav.top').isVisible() === !free && await page.locator('.site').isVisible() === !free, `${n}: header and footer on ${ids[i]}`); if (!free && await page.locator('.empty .btn').count()) { await wide(`${n} locked`); await page.waitForTimeout(name === 'middle' ? 800 : 0); await shot(`${n}-locked`); await page.locator('.empty .btn').click(); await page.locator('.player').waitFor({ timeout: 8000 }).catch(() => say(false, `${n}: the button`)); say(new URL(page.url()).hash === `#${ids[next]}`, `${n}: the button goes to ${page.url()}`) } }
      const shut = page.locator('.path .shut a').first(); await page.goto(`${url}#course-${id}`); await page.waitForTimeout(300); if (await shut.count()) { const look = () => shut.evaluate((e) => [e, ...e.querySelectorAll('.node, b, i')].map((x) => { const c = getComputedStyle(x); return [c.color, c.backgroundColor, c.transform, c.cursor].join() }).join('|')), calm = await look(); await shut.hover(); await page.waitForTimeout(450); say(await look() === calm, `${n}: a locked lesson reacts to the mouse`); say(await page.locator('.path .shut a .node').evaluateAll((l) => l.filter((e) => !/^\d+$/.test(e.textContent)).length) <= lessons.filter((l) => l.project).length, `${n}: numbers are gone`); await shut.click(); await page.waitForTimeout(150); await page.locator('.empty').getByText('is still locked').waitFor({ timeout: 4000 }).catch(() => say(false, `${n}: a locked lesson opens`)) }
      await page.context().close()
    }))
}

async function flow() {
  const { page, shot } = await open([1366, 800]), link = (name) => page.getByRole('link', { name, exact: true }), must = async (what, n = 1) => { if (await what.count() < n) errors.push(`flow: missing ${what}`) }
  const pct = (t) => page.locator('.row', { hasText: t }), choose = async (name) => { await page.locator('.pick > button').click(); await page.getByRole('option', { name: new RegExp(`^${name} ?\\d`) }).click() }
  await page.goto(`${url}#my-courses`); await must(page.getByText('Nothing started yet')); await shot('flow-empty')
  for (const [tab, title] of [['PostgreSQL', 'Introduction to PostgreSQL'], ['MySQL', 'Introduction to MySQL'], ['Python', 'Introduction to Python'], ['SQL', 'Introduction to SQL']]) {
    await page.goto(`${url}#courses`); await choose(tab)
    if (await page.locator('.card .btn, .card a.soon').count() !== languages.find((l) => l.name === tab).titles.filter((_, i) => courses[`${languages.find((l) => l.name === tab).id}-${i + 1}`]).length) errors.push(`${tab}: wrong number of open courses`)
    await page.locator('.card .btn').first().click(); await page.getByRole('heading', { level: 1, name: title }).waitFor()
    if (tab === 'MySQL') { await link('Start lesson 1').click(); await page.getByRole('button', { name: 'Continue' }).click(); await page.locator('.quit').click(); await page.getByRole('heading', { level: 1, name: title }).waitFor() }
  }
  await page.goto(`${url}#jobs`); await choose('Data Scientist'); await shot('flow-job'); await link('Start this path').click()
  await page.getByRole('heading', { level: 1, name: 'Introduction to Python' }).waitFor()
  await link('My courses').click(); await page.locator('.row').nth(4).waitFor({ timeout: 5000 }).catch(() => {}); await shot('flow-mine', { fullPage: true }); if (await page.locator('.row').count() !== 5) errors.push(`flow: ${await page.locator('.row').count()} rows, not 5`)
  await pct('Introduction to MySQL').getByRole('link').click(); await link('Start lesson 1').click()
  await page.waitForSelector('[role=progressbar][aria-valuenow="2"]', { timeout: 3000 }).catch(() => errors.push('flow: did not resume at step 2'))
  await page.goto(`${url}#my-courses`); await pct('Introduction to SQL').getByRole('button').click(); await shot('flow-menu'); await page.getByRole('button', { name: 'Start over' }).click(); await must(page.getByRole('button', { name: 'Yes, clear my progress' }))
  await page.getByRole('button', { name: 'Remove from my courses' }).click(); if (await page.locator('.row').count() !== 4) errors.push('flow: remove did not work')
  await page.goto(`${url}#courses`); await page.getByRole('searchbox').fill('logic'); await must(page.getByText('Advanced Python')); await page.getByRole('searchbox').fill('zzz'); await must(page.getByText('Nothing matches')); await page.getByRole('button', { name: 'Show everything' }).click(); await must(page.locator('.card'), 4)
  for (const w of [1366, 1024, 768, 375, 320]) for (const r of ['courses', 'jobs', 'home']) {
    await page.setViewportSize({ width: w, height: 800 }); await page.goto(`${url}#${r}`); await page.waitForTimeout(900)
    const [t, f] = [await page.locator('.pick > button').boundingBox(), await page.locator('.finder label').boundingBox()]
    if (Math.abs(t.y + t.height / 2 - f.y - f.height / 2) >= 2 || t.x < f.x + f.width) errors.push(`flow: search and dropdown at ${w} on ${r}: ${t.x},${t.y}, ${f.x},${f.y}`); if (r === 'jobs') { await page.waitForTimeout(700); await shot(`finder-${w}`) }
  }
  await page.setViewportSize({ width: 1366, height: 800 })
  await page.getByRole('button', { name: 'Switch to' }).click()
}

/** The dropdown beside the search: mouse, touch, keys, and every width. */
async function pick() {
  for (const size of [[1280, 800], [768, 900], [375, 760], [375, 760, 'dark'], [320, 640], [320, 640, 'dark'], [700, 300]]) {
    const { page, shot, wide } = await open(size), btn = page.locator('.pick > button'), list = page.getByRole('listbox'), search = page.getByRole('searchbox'), tag = `${size[0]}x${size[1]}${size[2] ?? ''}`
    const say = (ok, what) => { if (!ok) errors.push(`pick ${tag}: ${what}`) }, shut = async (why) => say(await list.isHidden() && await btn.getAttribute('aria-expanded') === 'false', `open after ${why}`)
    const held = () => btn.evaluate((e) => e === document.activeElement), on = () => page.evaluate(() => document.activeElement.querySelector('span')?.textContent)
    for (const [r, label, names] of [['courses', 'Course language', languages.map((l) => l.name)], ['jobs', 'Job path', careers.map((k) => k.name)]]) {
      const named = (v) => page.getByRole('button', { name: `${label}: ${v}`, exact: true }), n = `${r}-${tag}`
      await page.goto(`${url}#${r}`); await page.waitForTimeout(1200); await shot(`${n}-closed`); await wide(n); await shut('loading')
      say(await named(names[0]).count() === 1, 'name of the button')
      const [b1, f] = [await btn.boundingBox(), await page.locator('.finder label').boundingBox()]
      say(Math.abs(b1.y - f.y) < 2 && b1.x >= f.x + f.width && f.width >= 118 && b1.height >= 44, `one row: ${JSON.stringify([b1, f])}`)
      for (const name of names) { await page.evaluate((t) => { document.querySelector('.pick > button span').textContent = t }, name); say(await btn.locator('span').evaluate((e) => e.scrollWidth <= e.clientWidth), `${name} is cut on the button`) }
      await page.reload(); await page.waitForTimeout(1200)
      await btn.click(); await page.waitForTimeout(350); await shot(`${n}-open`); await wide(`${n} open`)
      const rows = await page.getByRole('option').evaluateAll((l) => l.map((e) => [e.querySelector('span').textContent, e.getBoundingClientRect().height, e.getAttribute('aria-selected')]))
      say(rows.map((x) => x[0]).join() === names.join() && rows.every((x) => x[1] >= 43.5) && rows.map((x) => x[2]).join() === names.map((_, i) => i === 0).join(), `options: ${rows}`)
      const box = await list.boundingBox(); say(box.x >= 0 && box.x + box.width <= size[0] && box.y >= 0 && box.y + box.height <= size[1] + 1, `list outside the screen: ${JSON.stringify(box)}`)
      say(await page.evaluate(() => { const l = document.querySelector('[role=listbox]').getBoundingClientRect(), y = Math.min(l.bottom, innerHeight) - 12; return !!document.elementFromPoint(l.left + l.width / 2, y).closest('[role=listbox]') }), 'list is under the cards')
      await page.getByRole('option').nth(1).click(); await shut('a pick'); say(await named(names[1]).count() === 1 && await held() && await page.locator('.explore section').getAttribute('aria-label') === names[1], 'pick by click')
      await btn.click(); await page.mouse.click(3, size[1] - 3); await shut('a click outside')
      await btn.focus()
      for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp']) { await page.keyboard.press(key); say(await list.isVisible() && await on() === names[1], `${key} does not open`); await page.keyboard.press('Escape'); await shut('Escape'); say(await held(), 'focus lost after Escape') }
      await page.keyboard.press('Enter'); await page.keyboard.press('End'); say(await on() === names.at(-1), 'End'); await page.keyboard.press('ArrowDown'); say(await on() === names[0], 'ArrowDown'); await page.keyboard.press('ArrowUp'); say(await on() === names.at(-1), 'ArrowUp'); await page.keyboard.press('Home'); say(await on() === names[0], 'Home')
      await page.keyboard.press(names.at(-1)[0]); say((await on())[0] === names.at(-1)[0], 'letter'); await page.keyboard.press('Home'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(250); await shot(`${n}-keys`)
      await page.keyboard.press('Enter'); await shut('Enter'); say(await named(names[2]).count() === 1 && await held(), 'Enter does not pick')
      await page.keyboard.press(' '); await page.keyboard.press('Home'); await page.keyboard.press(' '); await shut('Space'); say(await named(names[0]).count() === 1, 'Space does not pick')
      await page.keyboard.press('Enter'); await page.keyboard.press('Tab'); await shut('Tab'); say(!await held(), 'Tab stays on the button')
      await search.fill('a'); say(await named('All results').count() === 1, 'search does not show All results'); await btn.click(); say(await page.locator('[aria-selected=true][role=option]').count() === 0, 'a row is chosen while searching')
      await page.getByRole('option').first().click(); say(await search.inputValue() === '' && await named(names[0]).count() === 1, 'pick does not clear the search')
    }
    await page.context().close()
  }
}

/** A stand-in for Supabase, so tests never create accounts or send email. The real rules are tested in account.test.ts. */
function cloud() {
  const users = {}, rows = {}, server = { users, rows, down: false, race: null, mails: [], google: false }
  const session = (u) => ({ access_token: `h.${Buffer.from(JSON.stringify({ sub: u.id, exp: 4e9 })).toString('base64url')}.s`, token_type: 'bearer', expires_in: 3600, expires_at: 4e9, refresh_token: u.id, user: { id: u.id, email: u.email, aud: 'authenticated', app_metadata: {}, user_metadata: { full_name: u.name }, identities: [], created_at: '2026-01-01' } })
  server.join = async (cx) => cx.route('https://*.supabase.co/**', async (r) => {
    if (server.down) return r.abort()
    const q = r.request(), u = new URL(q.url()), body = q.postDataJSON?.() ?? null, send = (status, json) => r.fulfill({ status, json, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'x-supabase-api-version': '2024-01-01' } })
    const no = (code) => send(400, { code, message: code })
    if (q.method() === 'OPTIONS') return send(200, {})
    if (u.pathname.endsWith('/authorize')) return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(server.back)})</script>` })
    if (u.pathname.endsWith('/settings')) return send(200, { external: { google: server.google } })
    if (u.pathname.endsWith('/signup')) { users[body.email] ??= { id: `id-${body.email}`, email: body.email, password: body.password }; server.mails.push(body.email); return send(200, { ...session(users[body.email]).user }) }
    if (u.pathname.endsWith('/recover')) { server.mails.push(body.email); return send(200, {}) }
    if (u.pathname.endsWith('/logout')) return send(204, {})
    if (u.pathname.endsWith('/user')) { const me = Object.values(users)[0]; if (body?.password) me.password = body.password; return send(200, session(me).user) }
    if (u.pathname.endsWith('/token')) { if (u.searchParams.get('grant_type') === 'pkce') return body.auth_code === 'good' ? send(200, session(Object.values(users)[0])) : no('flow_state_not_found'); const x = users[body.email]; if (!x || x.password !== body.password) return no('invalid_credentials'); return x.confirmed ? send(200, session(x)) : no('email_not_confirmed') }
    const id = JSON.parse(Buffer.from(q.headers().authorization.split('.')[1], 'base64url')).sub
    if (q.method() === 'GET') return send(200, rows[id] ? [rows[id]] : [])
    if (server.race) { const f = server.race; server.race = null; f(rows[id]) }
    if (q.method() === 'POST') { if (rows[id]) return send(409, { code: '23505' }); rows[id] = { data: body.data, version: body.version }; return send(201, [{ version: body.version }]) }
    if (rows[id]?.version !== +u.searchParams.get('version').slice(3)) return send(200, [])
    rows[id] = body; return send(200, [{ version: body.version }])
  })
  return server
}

/** Flat at the top. After scrolling: stuck to the top, smaller, glass, with a line. The page itself must not jump. */
async function header() {
  for (const size of [[1366, 800], [1366, 800, 'dark'], [375, 760]]) {
    const { page, shot, wide } = await open(size, done(6)), n = `header-${size[0]}${size[2] ?? ''}`, say = (ok, what) => { if (!ok) errors.push(`${n}: ${what}`) }, clear = (c) => /, 0\)$|\/ 0\)$|^transparent$/.test(c)
    const look = () => page.evaluate(() => { const e = document.querySelector('.top'), s = getComputedStyle(e), r = e.getBoundingClientRect(); return { y: r.top, h: r.height, blur: s.backdropFilter, line: s.borderBottomColor, bg: s.backgroundColor, shadow: s.boxShadow, read: +new DOMMatrix(getComputedStyle(e, '::before').transform).a.toFixed(2), first: document.querySelector('main').getBoundingClientRect().top + scrollY, page: document.documentElement.scrollHeight } })
    for (const r of ['home', 'courses', `course-${id}`]) {
      await page.goto(`${url}#${r}`); await rest(page, `${n} ${r}`); await page.waitForTimeout(400); const a = await look(); await shot(`${n}-${r}-top`)
      say(a.y === 0 && a.blur === 'none' && clear(a.line) && a.shadow === 'none' && a.read === 0, `${r} at the top: ${JSON.stringify(a)}`)
      const moving = page.evaluate(async () => { const e = document.querySelector('main'), out = []; for (let i = 0; i < 25; i++) { await new Promise(requestAnimationFrame); out.push(Math.round((e.getBoundingClientRect().top + scrollY) * 10) / 10) } return out })
      await page.evaluate(() => scrollTo(0, 420)); const tops = await moving; await page.waitForTimeout(400); const c = await look(); await shot(`${n}-${r}-down`); await wide(`${n} ${r}`)
      say(c.y === 0 && c.blur.includes('blur(7px)') && !clear(c.line) && c.shadow !== 'none' && c.read > 0 && c.h < a.h - 7, `${r} after scrolling: ${JSON.stringify(c)}`)
      say(tops.every((t) => Math.abs(t - a.first) <= 1.5) && c.page === a.page, `${r} jumps: ${tops} from ${a.first}, page ${a.page} to ${c.page}`)
      await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(500); say((await look()).read === 1, `${r} gold line at the end`)
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(500); const d = await look(); say(clear(d.line) && d.blur === 'none' && d.h === a.h, `${r} back at the top: ${JSON.stringify(d)}`)
    }
    // Opening a lesson and coming back, then another page, starts flat again.
    await page.evaluate(() => scrollTo(0, 500)); await page.evaluate((l) => { location.hash = l }, `${id}-1`); await page.waitForSelector('.player'); await page.evaluate(() => { location.hash = 'courses' }); await page.waitForSelector('.top'); await page.waitForTimeout(500); say(clear((await look()).line), 'line shows on a fresh page')
    await page.evaluate(() => scrollTo(0, 300)); await page.waitForTimeout(400); say(!clear((await look()).line), 'dead after a lesson')
  }
}

/** The level boxes on the home page that stand side by side are equally tall, and on phones their titles line up. */
async function boxes() {
  for (const w of [320, 375, 430, 600, 768, 860, 1280]) {
    const { page, shot, wide } = await open([w, 800], done(6)); await page.goto(url); await page.waitForSelector('.langs li'); await page.locator('.langs').scrollIntoViewIfNeeded(); await rest(page, `boxes ${w}`); await wide(`boxes ${w}`)
    const rows = await page.evaluate(() => { const rows = {}; for (const e of document.querySelectorAll('.langs li > *')) { const b = e.getBoundingClientRect(), t = e.querySelector('b').getBoundingClientRect(); (rows[Math.round(b.top)] ??= []).push([b.height, innerWidth > 560 ? 0 : t.top]) } return Object.values(rows) })
    const bad = rows.filter((r) => r.length < 2 || r.some((x) => Math.abs(x[0] - r[0][0]) > .6 || Math.abs(x[1] - r[0][1]) > .6)); if (bad.length || !rows.length) errors.push(`boxes at ${w}: ${JSON.stringify(bad)}`); checked += rows.length
    if (w < 800) await page.locator('.langs').evaluate((e) => scrollTo(0, e.offsetTop - 60)).then(() => page.waitForTimeout(400)).then(() => shot(`boxes-${w}`))
  }
}

/** Phones and tablets: only the logo, the name, light or dark and the burger. The rest is in the menu. */
async function burger() {
  for (const size of [[320, 568], [375, 760], [375, 760, 'dark'], [768, 1024], [740, 360]]) {
    const { page, shot, wide } = await open(size, done(6)), n = `burger-${size.join('-')}`, say = (ok, what) => { if (!ok) errors.push(`${n}: ${what}`) }
    const menu = page.locator('#menu'), btn = page.locator('.burger'), shut = async (why) => { await menu.waitFor({ state: 'hidden', timeout: 2000 }).catch(() => say(false, `stays open after ${why}`)); say(await btn.getAttribute('aria-expanded') === 'false', `says open after ${why}`) }
    await page.goto(`${url}#courses`); await rest(page, n); await page.waitForTimeout(300); await shot(n); await wide(n)
    const shown = await page.evaluate(() => [...document.querySelectorAll('.top .wrap > *')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.className)); say(shown.join() === 'logo,mode,burger', `header shows ${shown}`)
    say(await page.locator('.logo span').isVisible(), 'no name')
    for (const w of [size[0], 1366]) { await page.setViewportSize({ width: w, height: size[1] }); await page.waitForTimeout(150); const out = await page.evaluate(() => { const w = document.querySelector('.top .wrap'), edge = w.getBoundingClientRect().right - parseFloat(getComputedStyle(w).paddingRight); return Math.max(...[...w.children].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.getBoundingClientRect().right)) - edge }); say(Math.abs(out) < 1, `header buttons end ${out}px from the margin at ${w}`) }
    await page.setViewportSize({ width: size[0], height: size[1] }); await page.waitForTimeout(150)
    for (const down of [0, 500]) {
      await page.evaluate((y) => scrollTo(0, y), down); await page.waitForTimeout(450); await btn.click(); await page.waitForTimeout(500); await shot(`${n}-open-${down}`); await wide(`${n} open`)
      const at = await page.evaluate(() => { const m = document.querySelector('#menu').getBoundingClientRect(), a = [...document.querySelectorAll('#menu a')].map((e) => [e.textContent, e.getBoundingClientRect().bottom]), top = document.querySelector('.top').getBoundingClientRect(); return { gap: m.top - top.bottom, left: innerHeight - m.bottom, a, hit: document.elementFromPoint(innerWidth / 2, innerHeight - 5).closest('#menu') !== null, y: scrollY } })
      say(Math.abs(at.gap) <= 1.5 && Math.abs(at.left) <= 1.5 && at.hit, `menu does not fill the screen: ${JSON.stringify(at)}`); say(at.a.map(([t]) => t.replace(/^0\d|\d+$/g, '')).join() === 'My courses,Courses,Job paths,Review,Certificates,Log in', `links: ${at.a}`)
      if (size[1] > 500) say(at.a.at(-1)[1] > size[1] - 40 && at.a.at(-1)[1] < size[1], 'button is not at the bottom')
      await page.mouse.wheel(0, 300); await page.waitForTimeout(150); say(await page.evaluate(() => scrollY) === at.y, 'the page behind scrolls')
      await btn.click(); await shut('the X')
    }
    await btn.click(); await page.keyboard.press('Escape'); await shut('Escape'); say(await btn.evaluate((e) => e === document.activeElement), 'focus is lost')
    await btn.click(); await menu.getByRole('link', { name: 'Courses', exact: true }).click(); await shut('the same page')
    for (const [name, to] of [['Job paths', 'jobs'], ['Certificates', 'certificates'], ['My courses', 'my-courses'], ['Log in', 'account'], ['Review', 'review']]) { await btn.click(); await menu.getByRole('link', { name }).click(); await shut(name); say(new URL(page.url()).hash === `#${to}`, `${name} goes to ${page.url()}`) }
    await page.goto(`${url}#home`); await page.locator('.mode').click(); await page.waitForTimeout(500); await btn.click(); await page.waitForTimeout(400); await shot(`${n}-other-mode`)
    await page.setViewportSize({ width: 1024, height: 800 }); await page.waitForTimeout(400); say(await btn.isHidden() && await page.locator('.stats').isVisible() && await btn.getAttribute('aria-expanded') === 'false', 'wide screen after an open menu'); say(await page.evaluate(() => { scrollTo(0, 50); return getComputedStyle(document.documentElement).overflowY }) !== 'hidden', 'page is stuck')
  }
}

/** What learners see today: one Google button, and a name they can change for every certificate. */
async function google() {
  const say = (ok, what) => { if (!ok) errors.push(`google: ${what}`) }, me = 'learner@example.com'
  for (const size of [[1366, 800], [375, 760, 'dark']]) {
    const srv = cloud(), { page, shot, wide } = await open(size, done(lessons.length)), n = `google-${size[0]}`; page.setDefaultTimeout(8000); await srv.join(page.context())
    srv.users[me] = { id: 'id-1', email: me, name: 'Learner From Google' }; srv.back = `${url}?code=good`
    const field = page.getByLabel('Name on your certificates'), saved = () => page.evaluate(() => { const p = JSON.parse(localStorage.getItem('learn.progress')); return [p.name, ...Object.values(p.certs).map((c) => c.name)] })
    await page.goto(`${url}?error=access_denied&error_description=Denied`); await page.getByText('did not finish').waitFor(); say(await page.locator('.gate input').count() === 0, 'email form shows')
    await page.waitForTimeout(700); await shot(`${n}-in`); await wide(n); await page.getByRole('button', { name: 'Continue with Google' }).click(); await page.getByRole('heading', { name: 'My courses' }).waitFor(); await page.locator('.avatar').first().waitFor({ state: 'attached' })
    await page.goto(`${url}#certificates`); const first = page.getByLabel('Your full name'); say(await first.inputValue() === 'Learner From Google', 'Google name is not offered'); await page.getByRole('button', { name: 'Create certificate' }).click(); await page.locator('.paper canvas').waitFor()
    if (size[0] < 500) { await page.getByRole('button', { name: 'Open menu' }).click(); await page.waitForTimeout(500); await shot(`${n}-menu`); await page.getByRole('link', { name: 'Profile' }).click() } else await page.locator('.me').click(); await page.getByRole('heading', { name: 'Settings' }).waitFor(); await field.fill('  Maria Santos Reyes '); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByText('certificates show this name').waitFor()
    say(JSON.stringify(await saved()) === '["Maria Santos Reyes","Maria Santos Reyes"]', `name: ${JSON.stringify(await saved())}`); await page.getByText('All your progress is saved').waitFor(); await page.waitForTimeout(600); await shot(`${n}-settings`); await wide(`${n} settings`)
    say(srv.rows['id-1'].data.name === 'Maria Santos Reyes', 'name is not in the account'); await page.reload(); await field.waitFor(); say(await field.inputValue() === 'Maria Santos Reyes', 'name is gone after a reload')
    await page.goto(`${url}#certificates`); await page.getByRole('img', { name: /Maria Santos Reyes completed/ }).waitFor(); await shot(`${n}-certificate`)
  }
}

/** The build with VITE_EMAIL_LOGIN=on. Create an account, keep what was done before, use two devices at once, lose the connection, log out. */
async function account() {
  const srv = cloud(), say = (ok, what) => { if (!ok) errors.push(`account: ${what}`) }, me = 'learner@example.com', mine = () => srv.rows[`id-${me}`]
  const device = async (size, seed) => { const d = await open(size, seed); d.page.setDefaultTimeout(8000); await srv.join(d.page.context()); d.btn = (name) => d.page.getByRole('button', { name, exact: true }); d.local = () => d.page.evaluate(() => JSON.parse(localStorage.getItem('learn.progress')))
    d.fill = async (password, email = me) => { await d.page.getByLabel('Email').fill(email); await d.page.getByLabel(/password/i).fill(password) }
    d.logIn = async (password) => { await d.page.goto(`${url}#account`); await d.fill(password); await d.page.locator('form .btn').click() }
    d.saved = () => d.page.goto(`${url}#account`).then(() => d.page.getByText('All your progress is saved').waitFor({ timeout: 8000 })).catch(() => say(false, 'never says saved'))
    d.answer = async (n) => { await d.page.goto(`${url}#sql-1-${n}`); await d.page.waitForSelector('.player') ; await d.page.locator('.tray .btn').click(); await d.page.waitForTimeout(200) }
    return d }
  const known = () => { for (let i = errors.length - 1; i >= 0; i--) if (/^Failed to load resource/.test(errors[i])) errors.splice(i, 1) }
  const a = await device([1366, 800], done(3)); srv.google = true
  await a.page.goto(url); await a.page.getByRole('link', { name: 'Log in' }).first().click(); await a.btn('Continue with Google').waitFor(); await a.page.waitForTimeout(900); await a.shot('account-in'); await a.wide('account')
  await a.fill('wrong-password'); await a.page.locator('form .btn').click(); await a.page.getByText('do not match').waitFor(); await a.page.waitForTimeout(400); await a.shot('account-wrong')
  await a.page.getByRole('tab', { name: 'Create account' }).click(); say(await a.page.getByText('Your 420 XP').count() === 1, 'does not promise to keep XP'); await a.fill('long enough one'); await a.page.waitForTimeout(500); await a.shot('account-up'); await a.page.locator('form .btn').click()
  await a.page.getByRole('heading', { name: 'Check your email' }).waitFor(); await a.page.waitForTimeout(300); await a.shot('account-mail'); say(srv.mails[0] === me, 'no email')
  await a.btn('Back to log in').click(); await a.fill('long enough one'); await a.page.locator('form .btn').click(); await a.page.getByText('Confirm your email first').waitFor(); srv.users[me].confirmed = true
  // The link in the email brings a code back.
  await a.page.goto(`${url}?code=good#home`); await a.page.locator('.me .avatar').waitFor(); say(!a.page.url().includes('code='), 'code stays in the address'); await a.saved(); await a.page.waitForTimeout(600); await a.shot('account-mine')
  say(mine()?.data.xp === 420 && Object.keys(mine().data.lessons).length === 3, `earlier progress did not move in: ${JSON.stringify(mine())?.slice(0, 200)}`)
  // A phone that already has other progress joins the same account.
  const b2 = await device([375, 760], { ...done(4), xp: 440 }); await b2.page.goto(`${url}#account`); await b2.page.waitForTimeout(900); await b2.shot('account-phone'); await b2.wide('account phone')
  await b2.logIn('long enough one'); await b2.page.getByRole('heading', { name: 'My courses' }).waitFor(); await b2.saved(); await b2.wide('account phone in'); await b2.page.waitForTimeout(800); await b2.shot('account-phone-mine')
  const joined = mine().data; say(Object.keys(joined.lessons).length === 4, 'phone lesson missing'); say(joined.xp === 420 + 440 - 60 - 10, `xp counted twice: ${joined.xp}`)
  // Both change at once: the laptop saves while the phone is saving.
  srv.race = (row) => { row.data = { ...row.data, xp: row.data.xp + 20, lessons: { ...row.data.lessons, 'python-1-1': '2026-01-03' } }; row.version++ }
  await b2.answer(5); await b2.saved(); say(mine().data.lessons['python-1-1'] && mine().data.at['sql-1'].lesson === 'sql-1-5', 'one device erased the other'); say((await b2.local()).lessons['python-1-1'], 'phone did not get the laptop lesson')
  await a.page.reload(); await a.saved(); say((await a.local()).lessons['python-1-1'], 'laptop did not get new progress')
  // No connection: keep learning, no false promise, no lost work on log out.
  srv.down = true; await a.answer(2); await a.page.goto(`${url}#account`); await a.page.getByText('in this browser only').waitFor({ timeout: 8000 }).catch(() => say(false, 'does not say it is waiting')); await a.btn('Log out').click(); await a.page.getByText('still logged in').waitFor({ timeout: 3000 }).catch(() => say(false, 'logs out and loses work')); await a.page.waitForTimeout(300); await a.shot('account-offline')
  srv.down = false; await a.page.evaluate(() => dispatchEvent(new Event('online'))); await a.page.getByText('All your progress is saved').waitFor({ timeout: 8000 }); say(mine().data.at['sql-1'].lesson === 'sql-1-2', 'offline work was lost')
  await a.btn('Log out').click(); await a.page.getByRole('heading', { name: 'Welcome back' }).waitFor(); const left = await a.local(); say(left.xp === 0 && !Object.keys(left.lessons).length, 'progress stays on a shared computer after log out'); say(await a.page.evaluate(() => !localStorage.getItem('learn.auth') && !localStorage.getItem('learn.sync')), 'login stays after log out')
  await a.page.waitForTimeout(1800); say(Object.keys(mine().data.lessons).length === 5, 'log out emptied the account')
  // Someone else on the same computer starts clean, and never touches the first account.
  srv.users['other@example.com'] = { id: 'id-other', email: 'other@example.com', password: 'another long one', confirmed: true }; await a.fill('another long one', 'other@example.com'); await a.page.locator('form .btn').click(); await a.page.getByRole('heading', { name: 'My courses' }).waitFor(); await a.saved(); say(srv.rows['id-other'].data.xp === 0 && Object.keys(mine().data.lessons).length === 5, 'accounts are mixed'); await a.btn('Log out').click(); await a.page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  await a.btn('Forgot password?').click(); await a.page.getByLabel('Email').fill(me); await a.page.locator('form .btn').click(); await a.page.getByRole('heading', { name: 'Check your email' }).waitFor()
  await a.page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes('code-verifier')); if (!k) throw new Error('no reset request') })
  await a.page.goto(`${url}?code=good#home`); await a.page.getByRole('heading', { name: 'Choose a new password' }).waitFor({ timeout: 8000 }).catch(() => say(false, 'no form for a new password')); await a.page.waitForTimeout(500); await a.shot('account-reset'); await a.page.getByLabel(/password/i).fill('brand new password'); await a.btn('Save password').click(); await a.page.getByRole('heading', { name: 'Settings' }).waitFor(); say(srv.users[me].password === 'brand new password', 'password not changed')
  const c = await device([1366, 800, 'dark']); await c.page.goto(`${url}?code=other#home`); await c.page.getByText('Now log in with').waitFor({ timeout: 8000 }).catch(() => say(false, 'no help for a link opened elsewhere')); await c.page.goto(`${url}?error=access_denied&error_description=Email+link+is+invalid+or+has+expired#x`); await c.page.getByText('link has expired').waitFor({ timeout: 8000 }).catch(() => say(false, 'no help for an old link')); await c.page.waitForTimeout(900); await c.shot('account-dark')
  for (const w of [600, 768, 900, 1024]) { await a.page.setViewportSize({ width: w, height: 800 }); await a.page.goto(`${url}#courses`); await a.page.waitForTimeout(200); await a.wide(`menu at ${w}`); if (w > 860 && await a.page.locator('.links a').evaluateAll((l) => l.some((e) => e.getClientRects().length && e.offsetHeight > 46))) say(false, `menu wraps at ${w}`); await a.page.waitForTimeout(700); if (w === 768) await a.shot('account-768') }
  await a.page.goto(`${url}#courses`); const by = a.page.locator('.site .by'); say(await by.getAttribute('href') === 'https://johnpaulgonzaga.vercel.app' && (await by.innerText()) === 'John Paul Gonzaga' && /^© \d{4} Tryretry by John Paul Gonzaga$/.test(await a.page.locator('.site span').innerText()), 'credit')
  for (const [name, title] of [['Privacy', 'Privacy at Tryretry'], ['Cookies', 'Cookies at Tryretry'], ['Terms', 'Terms of Tryretry']]) for (const d of [a, b2]) { await d.page.goto(`${url}#courses`); await d.page.locator('.site').getByRole('link', { name, exact: true }).click(); await d.page.getByRole('heading', { level: 1, name: title }).waitFor(); if (new URL(d.page.url()).pathname !== `/${name.toLowerCase()}`) say(false, `${name} address`); await d.wide(name); if (await d.page.locator('footer nav a').count() !== 3) say(false, `${name} footer`); await d.shot(`page-${name}-${d === a ? 'wide' : 'phone'}`, { fullPage: true }); await d.page.getByText('Back to Tryretry').click(); await d.page.locator('.hero h1').waitFor() }
  known()
}

/** Python packages: the progress line, a lost connection, a restart without a new download, and another course next to it. */
async function loading() {
  const every = Object.fromEntries([...Object.values(courses), ...await Promise.all(samples.map(readSample))].flatMap(lessonsOf).map((l) => [l.id, '2026-01-02']))
  const say = (ok, what) => { if (!ok) errors.push(`loading: ${what}`) }, first = lessons[0], at = first.steps.findIndex((s) => s.t === 'read' && s.code)
  for (const size of process.env.WIDTH ? [[375, 760, 'dark']] : [[1366, 768]]) {
    const { page, shot, wide } = await open(size, { ...done(0), lessons: every }), n = `loading-${size[0]}`, asked = []; let broken = true
    const run = page.getByRole('button', { name: /^(Run|Waiting|Running)$/ }), out = page.locator('.printed, .chart').first()
    page.on('request', (r) => { if (/\.whl$/.test(r.url())) asked.push(r.url()); if (new URL(r.url()).origin !== new URL(url).origin && !/^(blob|data):/.test(r.url())) errors.push(`loading: asks ${r.url()}`) })
    await page.route('**/py/*.whl', async (r) => { if (broken && /pandas/.test(r.request().url())) return r.abort(); await new Promise((ok) => setTimeout(ok, 1500)); await r.continue() })
    await page.goto(`${url}#${first.id}`); await page.locator('.strip').waitFor(); await shot(`${n}-1`); await wide(n); await run.click(); await page.waitForTimeout(200); say(await run.innerText() === 'Waiting', 'Run does not say that it waits')
    await page.locator('.strip.bad').waitFor({ timeout: 30000 }); await page.waitForTimeout(200); say(await run.isEnabled(), 'Run stays frozen'); say(await page.locator('.note.bad').count() === 0, 'a lost connection looks like a mistake'); await shot(`${n}-2-failed`); await wide(`${n} failed`)
    const got = asked.length; broken = false; const t = Date.now(); await page.locator('.strip').getByRole('button', { name: 'Try again' }).click(); await page.waitForTimeout(700); await shot(`${n}-3-again`); await run.click()
    await out.waitFor({ timeout: SOON }); say(new Set(asked).size + 1 === asked.length, `downloads ${asked.length} files, ${new Set(asked).size} different ones, ${got} before the retry`); say(await page.locator('.strip').count() === 0, 'the line stays'); console.log(`  ready after ${Date.now() - t} ms, with the wait added by this test`)
    const all = asked.length, type = async (q) => { await page.locator('.cm-content').click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText(q) }
    await type('while True:\n    pass'); await run.click(); const loop = Date.now(); await page.getByText('Your program never stopped').waitFor({ timeout: 20000 }); say(Date.now() - loop < 10000, `stopped after ${Date.now() - loop} ms`)
    await page.waitForTimeout(300); await shot(`${n}-4-restart`); await type(`import ${course.packages[0]}\nprint("back")`); const back = Date.now(); await run.click(); await page.locator('.printed').getByText('back').waitFor({ timeout: SOON }); say(asked.length === all, 'a restart downloads again'); console.log(`  back after a restart in ${Date.now() - back} ms`)
    // Another course with other packages, one without any, and back.
    for (const other of [...samples.filter((x) => x !== id && x.startsWith('sample-')), 'python-1', 'sql-1', id]) {
      const c = await (samples.includes(other) ? readSample : readCourse)(other), l = lessonsOf(c).find((x) => x.steps[0].t === 'read' && x.steps[0].code)
      await page.evaluate((h) => { location.hash = h }, l.id); await page.waitForSelector('.player .cm-content', { timeout: SOON }); await type(langs[c.lang].text ? `${(c.packages ?? []).map((p) => `import ${p.replace('scikit-learn', 'sklearn')}\n`).join('')}print("${other}")` : 'SELECT 42 AS answer'); const from = Date.now(); await run.click()
      await page.locator('.result').getByText(langs[c.lang].text ? other : '42').first().waitFor({ timeout: SOON }).catch(() => say(false, `${other} does not run`)); console.log(`  ${other}: ${Date.now() - from} ms`)
    }
    say(asked.length - 1 === new Set(asked).size, `a file came twice: ${asked.length}, ${new Set(asked).size}`)
  }
  for (let i = errors.length - 1; i >= 0; i--) if (/^Failed to load resource/.test(errors[i])) errors.splice(i, 1)
}

const part = process.env.ONLY, from = +(process.env.FROM ?? 0), to = +(process.env.TO ?? lessons.length - 1), size = +(process.env.WIDTH ?? 1366)
const jobs = { lock, order, loading, icons, motion, header, empty, burger, boxes, stuck, flow, pick, google, account, cert: certificate, pages: () => Promise.all([pages([1280, 800], 'light'), pages([1280, 800, 'dark'], 'dark'), pages([375, 760], 'phone')]),
  play: async () => { const list = lessons.slice(from, to), half = Math.ceil(list.length / 2); await Promise.all([list.length && play(list.slice(0, half), [size, 768]), list.length > 1 && play(list.slice(half), size > 500 ? [1280, 800, 'dark'] : [375, 760]), to >= lessons.length - 1 && play(lessons.slice(-1), [size, 768])]) } }
for (const [name, go] of Object.entries(jobs)) if (part ? part === name : name !== 'account' && (name !== 'loading' || course.packages)) await go()
if (shots && script) fs.writeFileSync(`${shots}/${lessons.at(-1).file}`, script)
console.log(id, part ?? 'all', { lessons: lessons.length, checked, pdf, errors })
await b.close(); process.exit(errors.length ? 1 : 0)
