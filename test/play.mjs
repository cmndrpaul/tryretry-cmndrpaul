// Plays courses in a real browser: npm run build && npx vite preview --port 4173, then e.g. COURSE=python-1 node test/play.mjs [shots dir]
// ONLY=motion, empty, play, pages, stuck, flow, cert or account runs one part.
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
  const line = page.locator('.top .wrap > div a').nth(1), box = await line.boundingBox(), look = () => line.evaluate((e) => { const s = getComputedStyle(e, '::after'); return { x: new DOMMatrix(s.transform).a, from: parseFloat(s.transformOrigin) } })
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
  await page.getByRole('button', { name: 'Finish review' }).click(); if (await page.locator('.top a b').count()) errors.push('review list did not empty')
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

/** A stand-in for Supabase, so tests never create accounts or send email. The real rules are tested in account.test.ts. */
function cloud() {
  const users = {}, rows = {}, server = { users, rows, down: false, race: null, mails: [], google: false }
  const session = (u) => ({ access_token: `h.${Buffer.from(JSON.stringify({ sub: u.id, exp: 4e9 })).toString('base64url')}.s`, token_type: 'bearer', expires_in: 3600, expires_at: 4e9, refresh_token: u.id, user: { id: u.id, email: u.email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, identities: [], created_at: '2026-01-01' } })
  server.join = async (cx) => cx.route('https://*.supabase.co/**', async (r) => {
    if (server.down) return r.abort()
    const q = r.request(), u = new URL(q.url()), body = q.postDataJSON?.() ?? null, send = (status, json) => r.fulfill({ status, json, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'x-supabase-api-version': '2024-01-01' } })
    const no = (code) => send(400, { code, message: code })
    if (q.method() === 'OPTIONS') return send(200, {})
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

/** Create an account, keep what was done before, use two devices at once, lose the connection, log out. */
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
  await b2.answer(6); await b2.saved(); say(mine().data.lessons['python-1-1'] && mine().data.at['sql-1'].lesson === 'sql-1-6', 'one device erased the other'); say((await b2.local()).lessons['python-1-1'], 'phone did not get the laptop lesson')
  await a.page.reload(); await a.saved(); say((await a.local()).lessons['python-1-1'], 'laptop did not get new progress')
  // No connection: keep learning, no false promise, no lost work on log out.
  srv.down = true; await a.answer(7); await a.page.goto(`${url}#account`); await a.page.getByText('in this browser only').waitFor({ timeout: 8000 }).catch(() => say(false, 'does not say it is waiting')); await a.btn('Log out').click(); await a.page.getByText('still logged in').waitFor({ timeout: 3000 }).catch(() => say(false, 'logs out and loses work')); await a.page.waitForTimeout(300); await a.shot('account-offline')
  srv.down = false; await a.page.evaluate(() => dispatchEvent(new Event('online'))); await a.page.getByText('All your progress is saved').waitFor({ timeout: 8000 }); say(mine().data.at['sql-1'].lesson === 'sql-1-7', 'offline work was lost')
  await a.btn('Log out').click(); await a.page.getByRole('heading', { name: 'Welcome back' }).waitFor(); const left = await a.local(); say(left.xp === 0 && !Object.keys(left.lessons).length, 'progress stays on a shared computer after log out'); say(await a.page.evaluate(() => !localStorage.getItem('learn.auth') && !localStorage.getItem('learn.sync')), 'login stays after log out')
  await a.page.waitForTimeout(1800); say(Object.keys(mine().data.lessons).length === 5, 'log out emptied the account')
  // Someone else on the same computer starts clean, and never touches the first account.
  srv.users['other@example.com'] = { id: 'id-other', email: 'other@example.com', password: 'another long one', confirmed: true }; await a.fill('another long one', 'other@example.com'); await a.page.locator('form .btn').click(); await a.page.getByRole('heading', { name: 'My courses' }).waitFor(); await a.saved(); say(srv.rows['id-other'].data.xp === 0 && Object.keys(mine().data.lessons).length === 5, 'accounts are mixed'); await a.btn('Log out').click(); await a.page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  await a.btn('Forgot password?').click(); await a.page.getByLabel('Email').fill(me); await a.page.locator('form .btn').click(); await a.page.getByRole('heading', { name: 'Check your email' }).waitFor()
  await a.page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes('code-verifier')); if (!k) throw new Error('no reset request') })
  await a.page.goto(`${url}?code=good#home`); await a.page.getByRole('heading', { name: 'Choose a new password' }).waitFor({ timeout: 8000 }).catch(() => say(false, 'no form for a new password')); await a.page.waitForTimeout(500); await a.shot('account-reset'); await a.page.getByLabel(/password/i).fill('brand new password'); await a.btn('Save password').click(); await a.page.getByRole('heading', { name: 'Your account' }).waitFor(); say(srv.users[me].password === 'brand new password', 'password not changed')
  const c = await device([1366, 800, 'dark']); await c.page.goto(`${url}?code=other#home`); await c.page.getByText('Now log in with').waitFor({ timeout: 8000 }).catch(() => say(false, 'no help for a link opened elsewhere')); await c.page.goto(`${url}?error=access_denied&error_description=Email+link+is+invalid+or+has+expired#x`); await c.page.getByText('link has expired').waitFor({ timeout: 8000 }).catch(() => say(false, 'no help for an old link')); await c.page.waitForTimeout(900); await c.shot('account-dark')
  for (const w of [600, 768, 900, 1024]) { await a.page.setViewportSize({ width: w, height: 800 }); await a.page.goto(`${url}#courses`); await a.page.waitForTimeout(200); await a.wide(`menu at ${w}`); if (await a.page.locator('.top .wrap > div a').evaluateAll((l) => l.some((e) => e.getClientRects().length && e.offsetHeight > 46))) say(false, `menu wraps at ${w}`); await a.page.waitForTimeout(700); if (w === 768) await a.shot('account-768') }
  await a.page.goto(`${url}#courses`); const by = a.page.locator('.site .by'); say(await by.getAttribute('href') === 'https://johnpaulgonzaga.vercel.app' && (await by.innerText()) === 'John Paul Gonzaga', 'built by')
  for (const [name, title] of [['Privacy', 'Privacy at Tryretry'], ['Cookies', 'Cookies at Tryretry'], ['Terms', 'Terms of Tryretry']]) for (const d of [a, b2]) { await d.page.goto(`${url}#courses`); await d.page.locator('.site').getByRole('link', { name, exact: true }).click(); await d.page.getByRole('heading', { level: 1, name: title }).waitFor(); if (new URL(d.page.url()).pathname !== `/${name.toLowerCase()}`) say(false, `${name} address`); await d.wide(name); if (await d.page.locator('footer nav a').count() !== 3) say(false, `${name} footer`); await d.shot(`page-${name}-${d === a ? 'wide' : 'phone'}`, { fullPage: true }); await d.page.getByText('Back to Tryretry').click(); await d.page.locator('.hero h1').waitFor() }
  known()
}

const part = process.env.ONLY, from = +(process.env.FROM ?? 0), to = +(process.env.TO ?? lessons.length - 1), size = +(process.env.WIDTH ?? 1366)
const jobs = { motion, empty, stuck, flow, account, cert: certificate, pages: () => Promise.all([pages([1280, 800], 'light'), pages([1280, 800, 'dark'], 'dark'), pages([375, 760], 'phone')]),
  play: async () => { const list = lessons.slice(from, to), half = Math.ceil(list.length / 2); await Promise.all([list.length && play(list.slice(0, half), [size, 768]), list.length > 1 && play(list.slice(half), size > 500 ? [1280, 800, 'dark'] : [375, 760]), to >= lessons.length - 1 && play(lessons.slice(-1), [size, 768])]) } }
for (const [name, go] of Object.entries(jobs)) if (!part || part === name) await go()
if (shots && script) fs.writeFileSync(`${shots}/${lessons.at(-1).file}`, script)
console.log(id, part ?? 'all', { lessons: lessons.length, checked, pdf, errors })
await b.close(); process.exit(errors.length ? 1 : 0)
