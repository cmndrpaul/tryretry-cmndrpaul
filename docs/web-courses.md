# Courses about pages, JavaScript, React and servers

Read `docs/writing-a-course.md` first. All its rules count here too. This page adds what is special about four languages:

| `lang` | The learner writes | It runs | Main file |
| --- | --- | --- | --- |
| `js` | A JavaScript program that prints | In a worker, without a page | `main.js` |
| `web` | HTML, CSS and JavaScript for a page | In a sandboxed frame, with a live preview | `index.html` |
| `react` | Components with JSX | In the same frame, with React 19 | `App.jsx` |
| `api` | A server with Hono and SQL | In a worker, with a real PostgreSQL | `main.js` |

Set `lang` on the course. A lesson or a single step can have its own `lang`, which a capstone needs: one lesson for the database, one for the server, one for the website. For a whole lesson, set it on the lesson. The download of a lesson uses the language of the lesson.

The step kinds and helpers are the same as everywhere: `read`, `ask`, `says`, `gap`, `order`, `write`, `fix`, `build`. Working examples of every kind are in `test/samples/`.

## Files

A step with one file is plain text. A step with several files uses the helpers from `make.ts`:

```ts
html('<h1>Hi</h1>')                                  // index.html
css('h1 { color: navy; }')                           // style.css
script("console.log('hi')")                          // script.js
jsx('export default function App() { ... }')          // App.jsx
files({ 'App.jsx': '...', 'Card.jsx': '...' })       // any names
```

They become one text with a line such as `=== style.css ===` above each file. Hints, mistakes, saved work and tests handle that text like any other code. A pattern in `mistakes` sees it all, the file lines too.

- `start` decides which tabs the learner can edit. Files that are only in `solution` start empty.
- `page` holds files that are given. They show as locked tabs. `page: page + '\n' + css('...')` joins two of them.
- `file: 'style.css'` says where code without a file line belongs. Use it when `start` is empty or has no file line.
- In `write` and `fix`, a file of the learner replaces the given file with the same name. In `build`, it is added to the end.
- Short HTML without `<html>`, `<head>`, `<link>` or `<script>` gets `style.css` and `script.js` by itself. A full page needs its own `<link rel="stylesheet" href="style.css">` and `<script src="script.js" defer></script>`.
- React needs no HTML. The app shows the default export of `App.jsx`, or a function called `App`. With `style.css` in `page`, the styles are used without an import.
- React projects can import their own files: `import Card from './Card.jsx'`. In `js`, `page: files({ 'prices.js': '...' })` can be imported too.

Pictures live in `public/images/` and are written as `images/name.webp`. Use real photos with a fitting `alt`. Nothing else can be loaded: no web fonts, no other servers.

## Checks

`write` and `fix` take `checks`, exactly as `build` does. `web` and `react` always need them. The learner sees the labels as a list, and the `why` of the first one that fails.

```ts
write('Make the menu a grid with two columns.', {
  page, file: 'style.css', start: '', hint: '...', done: '...',
  solution: '.menu { display: grid; grid-template-columns: 1fr 1fr; }',
  checks: [check('Two columns on a computer', 'At 1280 pixels, the first two dishes should stand side by side.',
    "const [a, b] = $$('.menu li').map(box); return a.top === b.top",
    '.menu { display: grid; }')],
  mistakes: [[/dispaly/, 'It is `display`, with the a after the l.', '.menu { dispaly: grid; }']],
})
```

The order is `check(label, why, probe, example)`. The `probe` is the body of an async function, in every one of the four languages:

- `return true` or `return false` decides. This is the clearest way.
- Any other value is compared with what the model answer gives.
- Without a `return`, what the probe prints is compared (`js` and `api` only).
- An error in the probe, such as an element that does not exist, counts as not met.

Every check runs on a fresh copy, so one check cannot disturb the next. `example` must fail this check and be free of other mistakes. If a check fails, the learner sees the first of these: a matching pattern from `mistakes`, a silent mistake found in the HTML or CSS, the `why` of the check.

`must` is for the route, not the result: `must: [{ has: /\bfilter\b/, why: '...' }]`. Comments are removed before it looks, and in `js` and `api` text in quotes too. It runs last.

### Tools for `web` and `react`

The page is 1280 by 800 pixels at the start of each check.

| Tool | What it does |
| --- | --- |
| `$(sel)`, `$$(sel)` | The first element, or a list of all. `$` stops the check when there is none |
| `text(sel)` | The visible words, with single spaces. Without a selector, the whole page |
| `button('Add')`, `link(...)`, `field('Your name')` | Finds by the name a screen reader says. Text or a pattern. `field` needs a real label |
| `role('listitem')`, `role('button', /save/i)` | A list of visible elements with that role |
| `name(sel)`, `visible(sel)` | The accessible name, and whether it can be seen |
| `style(sel, 'color')`, `style(sel, 'content', '::before')` | The computed style, such as `rgb(255, 0, 0)` |
| `box(sel)` | `left`, `top`, `right`, `bottom`, `width`, `height` |
| `contrast(sel)` | From 1 to 21. Small text needs 4.5. Backgrounds with pictures are not seen |
| `rules('hover')` | CSS rules whose selector contains the text, with `selector`, `media` and `style` |
| `await click(x)`, `await type(x, 'Ada')`, `await clear(x)`, `await fill(x, 'Ada')` | Uses the page. `type` adds to what is there, `fill` replaces it |
| `await choose(sel, 'Large')` | Picks an option of a `<select>` |
| `await press('Enter')`, `press('Shift+Tab')`, `press('Escape')`, `press('Space', x)` | A key, on the element with the focus or on `x` |
| `await phone()`, `await computer()`, `await width(768)` | 375, 1280, or any width |
| `fits()` | Nothing is wider than the screen |
| `await wait(3000)` | Lets time pass at once. Timers run, nobody waits |
| `await until(() => ...)` | Waits for something, at most 5 seconds of page time. Gives `false` if it never comes |
| `logs()`, `warnings()`, `alerts()` | Console lines, `console.warn` and `console.error` only (React warnings too), and dialogs |
| `leaves()` | Links that lead away, and `'form'` when a form was sent without `preventDefault` |
| `source['index.html']` | The text of a file, for the rare thing that cannot be seen on the page |
| `await show(<Card title="Tea" />)` | React only: shows one component in place of the app |

Tools take a selector or an element: `click(button('Add'))` and `click('#add')` both work. Variables and functions of the learner can be used by name. In React, that means everything in `App.jsx`.

For work that must survive a reload, use `checkSaved(label, why, probe, reload, example)`. The page is loaded again with its `localStorage` between the two probes.

### Tools for `js` and `api`

- Names of the learner: `return total([{ weight: 3 }]) === 3`.
- `await wait(1000)` lets time pass, and `printed()` gives what was printed since the check began.
- `api`: `const r = await send('POST /login', { password: 'x' }, { headers: { ... } })`. The answer has `status`, `json`, `text` and `headers`. Cookies are kept between requests of one check, as in a browser. `db` works too: `(await db.query('SELECT ...')).rows`.

## `js`

- Without `checks`, the printed output must equal that of the model answer, like in Python courses. `probe: { code, why }` then tries other values. With `checks`, only the checks decide.
- `console.log` prints exactly what Node.js prints, objects and lists included.
- Top-level `await`, promises, timers and `import` work. Timers take no real time, so `setTimeout(..., 5000)` is instant and in the right order. `Math.random()` gives the same numbers on every run. `Date` begins at the real time, so do not print it.
- `prompt('Name?')` reads the next entry of `inputs`, and the answer appears in the output.
- `fetch` is answered by `server`, code with `export default (request) => Response.json(...)`. Hono is not there, plain `Request` and `Response` are. Without `server`, `fetch` says that there is no internet. `server` works in `web` and `react` as well.
- There is no `document`, `process` or `require`.

## `web`

- `says` compares with the visible text, lines joined by `, `. For anything else, add `probe`: `says('How wide is it?', code, [...], { probe: "return box('.box').width" })`.
- The right answer of a `says`, `gap` or `order` step shows the page.
- The learner sees "The goal" beside "Your page" in `write`, `fix` and `build`. It is the page of the model answer, so make it worth looking at.
- Links inside the page work. Other links and sent forms are stopped, and the preview says why. `alert`, `confirm` and `prompt` show no window: they appear in the console, `prompt` takes from `inputs`, and `confirm` says yes unless the next input is `no`.
- `localStorage` works and is empty at the start of each step.
- Scripts are normal scripts. `type="module"` works without imports.

## `react`

- Import from `react`, `react-dom` and `react-dom/client`. There are no other packages. TypeScript is not supported.
- `read` with `fails: true` shows a React error on purpose.
- `demo` of a `build` is JSX that shows a part before there is an `App`: `demo: '<Card drink={drinks[0]} />'`. The preview and the checks both see it.
- Give every `write` some CSS in `page`, so the result looks like a real product.

## `api`

- `import { Hono } from 'hono'`. These helpers are there too: `hono/jwt`, `hono/cookie`, `hono/cors`, `hono/csrf`, `hono/logger`, `hono/validator`, `hono/basic-auth`, `hono/bearer-auth`, `hono/body-limit`, `hono/factory`, `hono/http-exception`, `hono/request-id`, `hono/secure-headers`.
- Call the app `app`. End a `write` or `fix` with `export default app`. In a `build`, leave the export out: later steps add routes to the same `app`, and the download starts it.
- `db` is there without an import: `const { rows } = await db.query('SELECT ... WHERE id = $1', [id])`, `db.exec(sql)` and `db.transaction(async (tx) => { ... })`. It is seeded from the `dbs` of the course for every run and every check. Numbers of type `numeric`, and all dates, arrive as text. `int` and `count(*)` are numbers.
- `requests` are sent on every run, in order, and shown as a list with status and body. Without `checks`, status and body must equal the model answer. The order of fields in JSON does not matter.

```ts
requests: [
  'GET /bikes',
  'POST /bikes {"model": "Mini"}',
  { send: 'POST /login', body: { password: 'harbor' }, keep: 'token' },
  { send: 'DELETE /bikes/1', headers: { authorization: 'Bearer {token}' } },
]
```

- `keep` remembers one field of the answer. `{token}` puts it into later requests.
- `says` lists the answers as `200 {"id":7}, 404 404 Not Found`.
- `crypto.subtle` works, for hashing passwords with PBKDF2 and for signing. bcrypt and argon2 are not there: say in one sentence that many teams use them. Keep PBKDF2 rounds at or below 100000, or old phones wait too long. Say that a real server uses more.
- An error in a route gives status 500, as on a real server. The learner sees the reason below the list.

## Build steps and the download

`chain(start, steps)` works as before. `start` may hold files: `chain(html('<!DOCTYPE html>...'), [...])`.

A new HTML part goes to the line `<!-- next part -->` if the page has one, or else to the end of the body. A `<header>` goes before `<main>`, and a `<footer>` after it. CSS and JavaScript go to the end of their files, so later steps can add but not change. Plan a React project so that `App` comes last.

| `lang` | `file` ends with | How the learner opens it |
| --- | --- | --- |
| `web` | `.html` | Double-click. Styles, scripts and pictures are inside |
| `react` | `.html` | Double-click. React is inside, and their own code is at the top to read |
| `js` | `.mjs` | `node file.mjs`, with Node.js 22 or newer |
| `api` | `.mjs` | `npm install hono @hono/node-server @electric-sql/pglite`, then `node file.mjs` |

The app writes these instructions next to the button. The test opens every finished file for real, so give the lesson `proof: { has: '...' }`: words on the page, a printed line, or a part of the answer to the first request of the lesson. `proof.inputs` answers `prompt` in a `js` program.

If code puts the name of a picture together, such as `images/${id}.webp`, list the files in `pictures: ['images/1.webp', ...]` on the lesson, so they travel inside the file. A step with `server` takes its practice server along too. Files given with `page` in a `js` project do not: keep such a project in one file.

## Limits

- A loop that never ends is stopped after 1.5 seconds in a page and 3 seconds in a program. One slow built-in call cannot be stopped inside a page, such as a pattern like `/^(a+)+$/` on a long text. It can freeze the tab until the browser offers to close it. Do not use such patterns, and do not teach them in `web` or `react`.
- Pages cannot use the camera, the location, downloads, other sites, or a second page. `history` does nothing.
- `:hover` and `:active` cannot be tried by checks. Use `rules('hover')`.
- Checks see the page after animations have ended. Endless animations stay as they are.
- In a browser that refuses the focus to a hidden page, `:focus` styles do not show in checks. `document.activeElement` and focus events always work. Use `rules('focus')`.

## Check it

`node scripts/engines.mjs` packs the engines. `npm run dev`, `npm run build` and the tests do that by themselves. The rest is the same as for other courses:

```bash
node scripts/outline.mjs && npx tsc --noEmit && npx vitest run test/courses/<id>.test.ts
```

Pages are tested in a real Chromium, so Playwright must be installed. To look at the sample courses in the app:

```bash
npx vite build -c test/samples/vite.config.ts --outDir dist-samples && npx vite preview -c test/samples/vite.config.ts --outDir dist-samples --port 4185
```

```bash
URL=http://localhost:4185/ COURSE=web-sample ONLY=play WIDTH=375 DARK=1 node test/play.mjs <folder for pictures>
```
