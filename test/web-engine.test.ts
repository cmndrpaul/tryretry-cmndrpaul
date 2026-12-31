import { Console } from 'node:console'
import { Writable } from 'node:stream'
import { afterAll, describe, expect, it } from 'vitest'
import type { Lang, Step } from '../src/content/types.ts'
import { join, readFiles } from '../src/content/files.ts'
import { explain } from '../src/engine/mark.ts'
import { format, table } from '../src/engine/js/inspect.ts'
import { browser, closeBrowser, webExplain, webMark, webPage, webRun } from './browser.ts'
import { runWeb } from './harness.ts'

afterAll(closeBrowser)
const read: Step = { t: 'read', title: '', body: '' }

describe('console.log prints what Node.js prints', () => {
  let buf = ''
  const con = new Console(new Writable({ write(c, _, n) { buf += c; n() } })) as unknown as Record<string, (...a: unknown[]) => void>
  const real = (m: string, ...a: unknown[]) => { buf = ''; con[m](...a); return buf.replace(/\n$/, '') }
  class Pet { name = 'Ann'; age = 3 }
  const circle: Record<string, unknown> = { a: 1 }; circle.me = circle
  it('for values of every kind', () => {
    for (const v of [1, -0, 'a', "it's", null, undefined, true, 10n, [], {}, [1, 2, 3], { a: 1, 'b-c': 2 }, [[1, [2, [3, [4]]]]], { a: { b: { c: { d: 1 } } } }, Array.from({ length: 130 }, (_, i) => i * 7 % 13), new Pet(), Pet, () => 1, new Map([['a', 1]]), new Set([1, '2']), new Date(0), /a+/g, circle, [, 1, , 2], 'x'.repeat(100), { long: 'x'.repeat(100) }]) { expect(format([v])).toBe(real('log', v)); expect(format(['t', { v }, 1])).toBe(real('log', 't', { v }, 1)) }
    for (const a of [['%s is %d', 'Al', 3], ['100%', 1], ['%o left', 3]]) expect(format(a)).toBe(real('log', ...a))
    for (const t of [[{ a: 1, b: 'x' }, { a: 2, c: true }], [1, 'z'], [[1, 2], [3, 4]]]) expect(table(t)).toBe(real('table', t))
  })
  it('for a thousand made-up values', () => {
    let seed = 5; const R = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n
    const gen = (d: number): unknown => { const k = R(d > 3 ? 4 : 7); return k === 0 ? R(100000) / (R(3) ? 1 : 8) : k === 1 ? 'w'.repeat(R(20)) : k === 2 ? !!R(2) : k === 3 ? null : k === 4 ? Array.from({ length: R(12) }, () => gen(d + 1)) : k === 5 ? Object.fromEntries(Array.from({ length: R(6) }, (_, i) => [`key${i}`, gen(d + 1)])) : Array.from({ length: R(40) }, () => R(5000)) }
    for (let i = 0; i < 1000; i++) { const v = gen(0); expect(format([v])).toBe(real('log', v)) }
  })
})

describe('mistakes are explained', () => {
  const why = async (code: string, lang: Lang = 'js', more: object = {}) => { const s = { ...read, ...more } as Step, r = await runWeb(lang, s, code, 'CREATE TABLE books (id int, title text UNIQUE);'), e = r.error ?? r.crash; expect(e, code).toBeTruthy(); const v = lang === 'web' || lang === 'react' ? await webExplain(e!, s, code, lang) : explain(e!, s, code, lang, { books: ['id', 'title'] }); return `${v.title} | ${v.why}` }
  it.each([
    ['while (true) {}', /never stopped \| Line 1/], ['let a = 1\nlet a = 2', /a exists already \| Line 2/], ['const total = 5\nconsole.log(totl)', /does not know totl \| Line 2: Did you mean `total`/], ['console.log("Hi)', /quote is not closed \| Line 1/],
    ['if (true) {\n  console.log(1)', /ends too early/], ['const a = 1\na = 2', /const does not change \| Line 2/], ['const user = {}\nconsole.log(user.address.city)', /nothing there yet \| Line 2: You ask for `city`/], ['const n = 5\nn.map((x) => x)', /map is not a function \| Line 2.*Only lists/],
    ['setInterval(() => {}, 1000)', /timer never stops/], ['await new Promise(() => {})', /waits for something that never comes/], ['const f = () => f()\nf()', /calls itself forever \| Line 1/], ['console.log(a)\nlet a = 1', /used too early \| Line 1/], ['document.querySelector("p")', /no document here/],
    ['import x from "lodash"', /lodash is not here/], ['JSON.parse("{a}")', /not JSON/], ['throw new Error("No stock")', /It says: No stock/], ['await fetch("https://example.com")', /no internet here/], ['for (const x of { a: 1 }) {}', /not a list/], ['if (x = ) {}', /Unexpected \)/], ['console.log(“hi”)', /Curly quotes/],
    ['let s = ""\nwhile (true) { try { while (true) { s = "a" } } catch {} }', /never stopped/], ['for (;;) console.log("again and again")', /prints without end/],
  ])('%s', async (code, want) => { expect(await why(code)).toMatch(want) })
  const api = (body: string) => `import { Hono } from 'hono'\nconst app = new Hono()\napp.get('/', async (c) => {\n  ${body}\n})\nexport default app`
  it.each([
    [api("await db.query('SELECT titel FROM books')"), /No column called titel \| Line 4: Did you mean `title`/], [api("await db.query('SELECT * FROM book')"), /No table called book/], [api("await db.query('SELEC 1')"), /Syntax error/], [api('return c.jsn({})'), /jsn is not a function \| Line 4/],
    ["import { Hono } from 'hono'\nconst server = new Hono()", /Nothing answers the requests/], ['export default () => 5', /gave no response/], [api('return c.text(process.env.KEY)'), /no process here/],
  ])('server: %s', async (code, want) => { expect(await why(code, 'api', { requests: ['GET /'] })).toMatch(want) })
  it.each([
    ['web', '<p>a</p>\n<script>\ndocument.querySelector("h9").textContent = 1\n</script>', /element was not found \| Line 3/], ['web', '<script>\nfor (;;) {}\n</script>', /never stopped \| Line 2/], ['web', '<script>\nlet = 5 5\n</script>', /\| Line 2/], ['web', '<script>location.reload()</script>', /page was left/], ['web', '<script>async function f() { while (true) await 0 }\nf()</script>', /never stopped/],
    ['react', 'export default function App() {\n  return <ul><li>a</ul>\n}', /tag is not closed|<li> is not closed/], ['react', 'export default function App() {\n  return <p>a</p><p>b</p>\n}', /side by side \| Line 2/], ['react', "import { useState } from 'react'\nexport default function App() {\n  const [n, setN] = useState(0)\n  return <button onClick={setN(n + 1)}>{n}</button>\n}", /draws itself without end/], ['react', 'function Card() { return <p>a</p> }', /no App yet/], ['react', 'export default function App() {\n  return <Card />\n}', /does not know Card \| Line 2/],
  ] as [Lang, string, RegExp][])('%s page: %s', async (lang, code, want) => { expect(await why(code, lang)).toMatch(want) })
  it('silent mistakes in pages', async () => {
    const check = [{ label: 'It works', why: 'why', probe: 'return false', example: '' }]
    for (const [code, want] of [['<h1>a<h2>b</h2>', /<h1> is not closed/], ['<dvi>a</dvi>', /no <dvi> element \| Line 1: did you mean `<div>`/], ['<p class="a>b</p>', /quote is not closed/], ['=== style.css ===\np { colr: red; }', /no property colr/], ['=== style.css ===\np { color: red\n  margin: 0; }', /semicolon is missing/], ['=== style.css ===\np { width: 20; }', /does not take that value/], ['=== style.css ===\np { color: red;\nh1 { color: red; }', /not closed/], ['=== style.css ===\n@media (max-width: 600px) { p { color: var(--x); } }\n:root { --x: 1px; }\na:hover, p::before { content: "{"; }', /^Not yet/]] as [string, RegExp][]) {
      const m = await webMark({ t: 'write', q: '', start: '', solution: '', hint: '', done: '', checks: check, page: '=== index.html ===\n<p>a</p>\n' } as Step, code, 'web'); expect(`${m.verdict.title} | ${m.verdict.why}`, code).toMatch(want)
    }
  })
})

describe('a page cannot leave its frame', () => {
  it('reads and changes nothing of the app', async () => {
    const { page } = await browser(); await page.evaluate("localStorage.setItem('login', 'secret'); document.title = 'Lab'")
    const attack = `const tries = {
      parent: () => parent.document.title, top: () => top.document.body, storage: () => parent.localStorage.getItem('login'), own: () => localStorage.getItem('login'), cookie: () => document.cookie,
      frame: () => frameElement.id, open: () => window.open('https://example.com').location, db: () => indexedDB.open('x').readyState }
      const out = {}; for (const [k, f] of Object.entries(tries)) { try { out[k] = String(f()) } catch (e) { out[k] = 'refused' } }
      for (const u of ['https://example.com/x', location.origin]) { try { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); out.xhr = 'sent' } catch { out.xhr ??= 'refused' } }
      try { top.location.href = 'https://example.com' } catch { out.nav = 'refused' }
      return [out, origin]`
    const r = await webPage({ lang: 'web', files: { 'index.html': '<p>a</p>' }, probe: attack }), [out, origin] = JSON.parse(r.value!)
    expect(origin).toBe('null'); expect(out).toMatchObject({ parent: 'refused', top: 'refused', storage: 'refused', own: 'null', frame: 'refused', open: 'refused', db: 'refused', xhr: 'refused', nav: 'refused' })
    expect(await page.evaluate("[document.title, localStorage.getItem('login'), location.href, document.querySelectorAll('iframe').length]")).toEqual(['Lab', 'secret', 'http://localhost:4999/', 0])
  })
  it('has no direct line to another computer', async () => {
    const r = await webPage({ lang: 'web', files: { 'index.html': '<p>a</p>' }, probe: "try { const c = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:3478' }] }); let found = 0; c.onicecandidate = (e) => { if (e.candidate) found++ }; c.createDataChannel('x'); await c.setLocalDescription(await c.createOffer()); const end = performance.now() + 500; while (performance.now() < end) await new Promise((r) => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }); return found ? 'open' : 'refused' } catch { return 'refused' }" })
    expect(r.value).toBe('"refused"')
    const inner = await webPage({ lang: 'web', files: { 'index.html': '<iframe name="deep"></iframe><iframe srcdoc="<script>parent.postMessage(typeof RTCPeerConnection, 1)</script>"></iframe>' }, probe: "const f = document.body.appendChild(document.createElement('iframe')), out = []; for (const g of [() => f.contentWindow.RTCPeerConnection, () => window[0].RTCPeerConnection, () => frames[1].RTCPeerConnection, () => deep.RTCPeerConnection, () => window.deep.RTCPeerConnection, () => f.contentDocument.defaultView.RTCPeerConnection]) { try { out.push(typeof g()) } catch { out.push('refused') } } return out" })
    expect(JSON.parse(inner.value!)).not.toContain('function')
  })
  it('cannot send false results', async () => {
    const step = { t: 'write', q: '', start: '', solution: '<p>ok</p>', hint: '', done: '', checks: [{ label: 'x', why: 'no', probe: "return text('p') === 'ok'", example: '' }] } as unknown as Step
    const fake = "<p>bad</p><script>const c = new MessageChannel(); parent.postMessage('hello', '*', [c.port2]); setInterval(() => { c.port1.postMessage({ id: 1, value: 'true' }); c.port1.postMessage({ ready: { height: 1, text: '', noApp: false } }); parent.postMessage({ id: 1, value: 'true' }, '*') }, 1)</script>"
    expect((await webMark(step, fake, 'web')).passed).toEqual([false]); expect((await webMark(step, '<p>ok</p>', 'web')).passed).toEqual([true])
  })
  it('shows no dialogs, sends no forms and opens no pages', async () => {
    const { page } = await browser(); let dialogs = 0; const count = (d: { dismiss(): void }) => { dialogs++; d.dismiss() }; page.on('dialog', count)
    const r = await webPage({ lang: 'web', inputs: ['Ada'], files: { 'index.html': '<form action="https://example.com" target="_top"><button>Go</button></form><a href="https://example.com" target="_top">Out</a><script>for (let i = 0; i < 50; i++) alert(i); console.log(prompt("Name?"), confirm("Sure?"))</script>' }, probe: "await click(button('Go')); await click(link('Out')); history.back(); return [alerts().length, leaves()]" })
    page.off('dialog', count); expect(dialogs).toBe(0); expect(JSON.parse(r.value!)).toEqual([52, ['form', 'https://example.com', 'history.back()']]); expect(r.logs).toContain('Ada true'); expect(page.url()).toBe('http://localhost:4999/')
  })
  it('is stopped when it never ends', async () => {
    for (const html of ['<script>while (true) {}</script>', '<script>const f = () => Promise.resolve().then(f); f()</script>', '<button onclick="for (;;) {}">a</button><script>document.querySelector("button").click()</script>']) { const t = Date.now(), r = await webRun(read, html, 'web'); expect(r.error?.code, html).toBe('TIMEOUT'); expect(Date.now() - t).toBeLessThan(4000) }
  })
})

describe('the tools for checks', () => {
  const at = async (html: string, probe: string) => { const r = await webPage({ lang: 'web', files: { 'index.html': html }, probe }); expect(r.error ?? r.bad).toBeUndefined(); return JSON.parse(r.value!) }
  it('use the keyboard as a person does', async () => {
    expect(await at('<input id="a"><input id="b" type="checkbox"><button>c</button><p></p><script>document.querySelector("button").onclick = () => { document.querySelector("p").textContent = "done" }</script>', "$('#a').focus(); await press('Tab'); await press('Space'); await press('Tab'); await press('Enter'); return [$('#b').checked, document.activeElement.tagName, text('p')]")).toEqual([true, 'BUTTON', 'done'])
    expect(await at('<dialog><button>x</button></dialog>', "$('dialog').showModal(); const a = visible('dialog'); await press('Escape'); return [a, visible('dialog')]")).toEqual([true, false])
  })
  it('see colors, sizes and names', async () => {
    expect(await at('<style>p { color: #777; background: white; transition: opacity 3s } p:hover { color: red }</style><p>a</p><button aria-label="Close"><b aria-hidden="true">x</b></button><select aria-label="Size"><option>S<option>M</select>', "await choose(field('Size'), 'M'); return [contrast('p'), name('button'), $('select').value, role('button').length, visible('p')]")).toEqual([4.48, 'Close', 'M', 1, true])
    expect(await at('<div style="width: 500px">a</div>', 'const a = fits(); await phone(); const b = fits(); await computer(); return [a, b, innerWidth]')).toEqual([true, false, 1280])
  })
  it('let time pass at once', async () => { const t = Date.now(); expect(await at('<p>0</p><script>let n = 0; setInterval(() => { document.querySelector("p").textContent = ++n }, 1000)</script>', "await wait(60000); return text('p')")).toBe('60'); expect(Date.now() - t).toBeLessThan(4000) })
})

it('parts of a project land in the right place', () => {
  const page = '<body>\n  <main>\n    <!-- next part -->\n  </main>\n  <script src="script.js"></script>\n</body>'
  expect(join('index.html', page, '<section>a</section>')).toMatch(/<main>\n<section>a<\/section>\n {4}<!-- next part -->/)
  expect(join('index.html', page, '<header>a</header>')).toMatch(/<header>a<\/header>\n {2}<main>/); expect(join('index.html', page, '<footer>a</footer>')).toMatch(/<\/main>\n<footer>a<\/footer>\n {2}<script/)
  expect(readFiles('a\n=== style.css ===\nb\n=== script.js ===\nc', 'index.html')).toEqual({ 'index.html': 'a\n', 'style.css': 'b', 'script.js': 'c' })
})
