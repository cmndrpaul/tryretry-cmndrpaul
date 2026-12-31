import { check, checkSaved, fix, read, write } from '../make.ts'
import type { Lesson } from '../types.ts'
import { site, swap } from './page.ts'

const board = site(`<h1>Who is looking for a home?</h1>
<form id="tools">
  <label>Search <input name="term" type="search"></label>
  <label>Sort by
    <select name="sort">
      <option value="name">Name</option>
      <option value="age">Youngest first</option>
    </select>
  </label>
</form>
<p id="count" role="status"></p>
<ul id="list"></ul>`)
const hearts = site(`<h1>Your favorites</h1>
<p id="count" role="status"></p>
<ul id="list"></ul>`)
const book = site(`<h1>Visit Moose</h1>
<form id="book">
  <label>Your name <input name="person"></label>
  <label>Day <input name="day" type="date"></label>
  <button>Book</button>
</form>
<p id="error" class="error" role="alert"></p>
<p id="answer" role="status"></p>`)

const search = `function search(animals, term) {
  const wanted = term.trim().toLowerCase()
  return animals.filter((a) => a.name.toLowerCase().includes(wanted))
}

`
const searchDemo = `const animals = [{ name: 'Olive' }, { name: 'Clover' }, { name: 'Moose' }]
console.log(search(animals, ' OV ').map((a) => a.name))
console.log(search(animals, '').length)`
const summary = `function summary(animals) {
  const result = {}
  for (const { kind, age } of animals) {
    const group = result[kind] ?? { count: 0, oldest: 0 }
    result[kind] = {
      count: group.count + 1,
      oldest: Math.max(group.oldest, age),
    }
  }
  return result
}

`
const summaryDemo = `console.log(summary([
  { kind: 'dog', age: 11 },
  { kind: 'cat', age: 9 },
  { kind: 'dog', age: 4 },
]))
console.log(summary([]))`
const visits = `function nextVisits(visits, today) {
  return visits
    .filter((v) => v.day >= today && !v.cancelled)
    .toSorted((a, b) =>
      a.day.localeCompare(b.day) || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((v) => \`\${v.day} \${v.name}\`)
}

`
const visitsDemo = `const visits = [
  { name: 'Tofu', day: '2026-03-09' },
  { name: 'Olive', day: '2026-03-05' },
  { name: 'Moose', day: '2026-02-27' },
  { name: 'Hazel', day: '2026-03-09', cancelled: true },
  { name: 'Captain', day: '2026-03-09' },
  { name: 'Clover', day: '2026-04-01' },
]
console.log(nextVisits(visits, '2026-03-05').join('\\n'))`
const boardStart = `const animals = [
  { name: 'Moose', kind: 'dog', age: 11 },
  { name: 'Olive', kind: 'cat', age: 3 },
  { name: 'Clover', kind: 'rabbit', age: 2 },
  { name: 'Hazel', kind: 'dog', age: 5 },
]
const tools = document.querySelector('#tools')
const list = document.querySelector('#list')
const count = document.querySelector('#count')
`
const boardCode = `const orders = {
  name: (a, b) => a.name.localeCompare(b.name),
  age: (a, b) => a.age - b.age,
}

function makeRow({ name, kind, age }) {
  const row = document.createElement('li')
  row.textContent = \`\${name}, \${kind}, \${age} years\`
  return row
}

function draw() {
  const term = tools.elements.term.value.trim().toLowerCase()
  const shown = animals
    .filter((a) => a.name.toLowerCase().includes(term))
    .toSorted(orders[tools.elements.sort.value])
  list.replaceChildren(...shown.map(makeRow))
  count.textContent = shown.length === 0
    ? 'Nobody fits. Try another name.'
    : \`\${shown.length} of \${animals.length} animals\`
}

tools.addEventListener('input', draw)
tools.addEventListener('submit', (event) => event.preventDefault())
draw()`
const heartStart = `const animals = ['Moose', 'Olive', 'Hazel']
const list = document.querySelector('#list')
const count = document.querySelector('#count')
`
const heartCode = `function load() {
  try {
    const saved = JSON.parse(localStorage.getItem('favorites') ?? '[]')
    return animals.filter((name) => saved.includes(name))
  } catch {
    return []
  }
}

let favorites = load()

function makeRow(name) {
  const row = document.createElement('li')
  const label = document.createElement('span')
  const button = document.createElement('button')
  label.textContent = name
  button.textContent = \`Like \${name}\`
  button.dataset.name = name
  button.setAttribute('aria-pressed', favorites.includes(name))
  row.append(label, button)
  return row
}

function draw() {
  const focused = document.activeElement.dataset.name
  list.replaceChildren(...animals.map(makeRow))
  count.textContent = \`Favorites: \${favorites.length}\`
  if (focused) list.querySelector(\`[data-name="\${focused}"]\`).focus()
}

list.addEventListener('click', (event) => {
  const { name } = event.target.closest('button')?.dataset ?? {}
  if (!name) return
  favorites = favorites.includes(name)
    ? favorites.filter((n) => n !== name)
    : [...favorites, name]
  localStorage.setItem('favorites', JSON.stringify(favorites))
  draw()
})

draw()`
const bookStart = `const form = document.querySelector('#book')
const error = document.querySelector('#error')
const answer = document.querySelector('#answer')

function dayText(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return \`\${date.getFullYear()}-\${month}-\${day}\`
}
`
const bookCode = `form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const person = form.elements.person.value.trim()
  const day = form.elements.day.value
  answer.textContent = ''
  error.textContent = ''
  if (person === '') {
    error.textContent = 'Please write your name.'
    return
  }
  if (day < dayText(new Date())) {
    error.textContent = 'Please choose a day from today on.'
    return
  }

  const button = form.querySelector('button')
  button.disabled = true
  try {
    const response = await fetch('/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ person, day }),
    })
    if (!response.ok) throw new Error(\`Status \${response.status}\`)
    const visit = await response.json()
    answer.textContent = \`Booked. Your number is \${visit.id}.\`
    form.reset()
  } catch {
    error.textContent = 'We could not book. Please try again.'
  } finally {
    button.disabled = false
  }
})`
const visitServer = `export default async (request) => {
  const { pathname } = new URL(request.url)
  if (request.method !== 'POST' || pathname !== '/visits') return Response.json({ error: 'Not found' }, { status: 404 })
  const { person, day } = await request.json()
  if (!person || !day) return Response.json({ error: 'Name and day are missing' }, { status: 400 })
  return Response.json({ id: 218, person, day }, { status: 201 })
}`
const inDays = "const later = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayText(d) }; "

export const project: Lesson = { id: 'javascript-project', title: 'Practice: the adoption day', summary: 'Seven tasks from real work, with little help', project: true, steps: [
  read('The shelter opens its doors', 'On Saturday, Willow Lane shows its animals to everybody who is looking for a pet. Ines runs the shelter and needs a few programs for that day.\n\nThe tasks are like the ones you get at work: they say what is needed, not how to do it. First come three programs without a page, then three pages, and at the end a mistake to find.'),
  write('Ines wants to find animals by a part of the name. Write `search(animals, term)`. It gives back the animals whose name contains the term. Large and small letters are the same, and spaces around the term do not matter. An empty term gives back everybody.', { lang: 'js', start: `\n\n${searchDemo}`, solution: search + searchDemo, hint: 'Make the term and each name small before you compare them with `includes`.', done: 'Every text contains the empty text, so the empty term needed no extra rule.', probe: { code: "console.log(search([{ name: 'Olive', age: 3 }, { name: 'olivia' }], 'OLIV'), search([{ name: 'Tofu' }], 'x'))", why: 'We tried names and terms in other letters. Turn **both** into small letters, and give back the whole objects.' }, mistakes: [
    [/^(?![\s\S]*(toLowerCase|toUpperCase|toLocale))/, '`Olive` has a small v, and the term has a large one. Turn both into small letters first.', "function search(animals, term) {\n  return animals.filter((a) => a.name.includes(term.trim()))\n}\n\n" + searchDemo],
    [/^(?![\s\S]*trim)/, 'The term has spaces around it. Remove them with `trim`.', swap(search, ['term.trim().toLowerCase()', 'term.toLowerCase()']) + searchDemo] ] }),
  write('For the poster, write `summary(animals)`. It gives back an object with one key for each kind. The value holds how many there are, and the age of the oldest: `{ dog: { count: 2, oldest: 11 } }`.', { lang: 'js', start: `\n\n${summaryDemo}`, solution: summary + summaryDemo, hint: 'Start with an empty object. In a loop, take the group so far, or a new one with zeros.', done: '`Math.max` gives the larger of its numbers. The same pattern makes sums for shops, teams or months.', probe: { code: "console.log(summary([{ kind: 'rabbit', age: 5 }, { kind: 'rabbit', age: 2 }, { kind: 'bird', age: 0 }]))", why: 'We tried other animals: the oldest one came first, and there was a bird of age 0. Compare the ages, and do not write any kind by hand.' }, mistakes: [
    [/oldest\s*:\s*(a\.|animal\.)?age\b/, 'This keeps the age of the **last** animal. Compare it with the oldest so far, for example with `Math.max`.', swap(summary, ['Math.max(group.oldest, age)', 'age']) + summaryDemo] ] }),
  write('Show the next visits at the vet. Write `nextVisits(visits, today)`. It leaves out visits before today and cancelled ones. The rest goes by day, and on the same day by name. It gives back the first **three** as texts, such as `2026-03-05 Olive`.', { lang: 'js', start: `\n\n${visitsDemo}`, solution: visits + visitsDemo, hint: 'Days in this form compare correctly as text. The order of work is: filter, sort, slice, map.', done: 'Four small steps, one after the other. Each can be checked alone.', probe: { code: "const other = [{ name: 'B', day: '2026-01-02' }, { name: 'A', day: '2026-01-02' }, { name: 'C', day: '2025-12-31' }]\nconsole.log(nextVisits(other, '2026-01-01'), nextVisits(other, '2027-01-01'), other[0].name)", why: 'We tried other visits, also a date when nothing is left. Check the two rules of the sorting, and do not change the old list.' }, mistakes: [
    [/day\s*>\s*today/, 'A visit **today** still counts. Use `>=`.', swap(visits, ['>= today', '> today']) + visitsDemo],
    [/^(?![\s\S]*cancelled[\s\S]*const visits)/, 'Hazel cancelled the visit, but it is still in the list. Leave out visits where `cancelled` is true.', swap(visits, [' && !v.cancelled', '']) + visitsDemo] ] }),
  write('Visitors want to search and sort. Show each animal as `Olive, cat, 3 years`. A letter in the search field or another choice in `Sort by` changes the list at once.\n\n`#count` says `2 of 4 animals`, or `Nobody fits. Try another name.` when the list is empty. The Enter key must not reload the page.', { lang: 'web', page: board, file: 'script.js', start: `${boardStart}\n`, solution: `${boardStart}\n${boardCode}`, hint: 'The fields hold the choice, so `draw()` can read them. The event `input` on the form covers the text field and the `<select>`.', done: 'One `draw` for every change. New sorting rules are now one line each.', checks: [
    check('Everybody, sorted by name', 'When the page opens, the list should begin with `Clover, rabbit, 2 years` and show all four by name.', "return $$('#list li').map((l) => text(l)).join('; ') === 'Clover, rabbit, 2 years; Hazel, dog, 5 years; Moose, dog, 11 years; Olive, cat, 3 years'", `${boardStart}\n${swap(boardCode, ["(a, b) => a.name.localeCompare(b.name)", '() => 0'])}`),
    check('Search', 'After typing `OV`, only Clover should be left. Large and small letters are the same.', "await type(field('Search'), 'OV'); return $$('#list li').map((l) => text(l)).join() === 'Clover, rabbit, 2 years'", `${boardStart}\n${swap(boardCode, ['.trim().toLowerCase()', '.trim()'])}`),
    check('Sort by age', 'With `Youngest first`, the order should be Clover, Olive, Hazel, Moose. Sort numbers with `a.age - b.age`.', "await choose('[name=sort]', 'Youngest first'); return $$('#list li').map((l) => text(l).split(',')[0]).join() === 'Clover,Olive,Hazel,Moose'", `${boardStart}\n${swap(boardCode, ['a.age - b.age', 'b.age - a.age'])}`),
    check('The number', '`#count` should say `4 of 4 animals` at first, and `1 of 4 animals` for the search `oose`.', "const a = text('#count'); await type(field('Search'), 'oose'); return a === '4 of 4 animals' && text('#count') === '1 of 4 animals'", `${boardStart}\n${swap(boardCode, ['${shown.length} of ', '${animals.length} of '])}`),
    check('Nobody fits', 'For the search `xyz`, `#count` should say `Nobody fits. Try another name.`', "await type(field('Search'), 'xyz'); return text('#count') === 'Nobody fits. Try another name.' && $$('#list li').length === 0", `${boardStart}\n${swap(boardCode, ["shown.length === 0\n    ? 'Nobody fits. Try another name.'\n    : ", ''])}`),
    check('Enter does not leave the page', 'A form with one text field is sent by Enter. Listen to `submit`, and call `preventDefault()`.', "await type(field('Search'), 'ha'); await press('Enter'); return leaves().length === 0", `${boardStart}\n${swap(boardCode, ["tools.addEventListener('submit', (event) => event.preventDefault())\n", ''])}`)] }),
  write('Visitors can mark favorites. Each row has the name in a `<span>` and a button `Like Olive`. The button has `aria-pressed` with `true` or `false`, and a click turns it around.\n\n`#count` says `Favorites: 2`. The choice survives a reload, and broken saved data does no harm. After a click, the focus stays on the same button. Save under the name `favorites`.', { lang: 'web', page: hearts, file: 'script.js', start: `${heartStart}\n`, solution: `${heartStart}\n${heartCode}`, hint: 'State first: a list `favorites` with names. Before you replace the rows, remember which button has the focus.', done: 'Saving, drawing, names for screen readers, and the focus: that is a complete little app.', checks: [
    check('Three rows with buttons', 'Each animal needs a button such as `Like Olive`, with `aria-pressed` set to `false` at the start.', "return ['Moose', 'Olive', 'Hazel'].every((n) => button(`Like ${n}`).getAttribute('aria-pressed') === 'false') && text('#count') === 'Favorites: 0'", `${heartStart}\n${swap(heartCode, ["  button.setAttribute('aria-pressed', favorites.includes(name))\n", ''])}`),
    check('A click likes', 'After a click on `Like Olive`, its button should have `aria-pressed` set to `true`, and `#count` should say `Favorites: 1`.', "await click(button('Like Olive')); return button('Like Olive').getAttribute('aria-pressed') === 'true' && button('Like Moose').getAttribute('aria-pressed') === 'false' && text('#count') === 'Favorites: 1'", `${heartStart}\n${swap(heartCode, ['favorites.length}', 'animals.length - 3}'])}`),
    check('A second click takes it back', 'After two clicks on the same button, there should be `Favorites: 0`.', "await click(button('Like Olive')); await click(button('Like Olive')); return text('#count') === 'Favorites: 0' && button('Like Olive').getAttribute('aria-pressed') === 'false'", `${heartStart}\n${swap(heartCode, ['favorites.filter((n) => n !== name)', 'favorites'])}`),
    checkSaved('It survives a reload', 'We liked Hazel and opened the page again. Save the list as JSON under `favorites`, and load it at the start.', "await click(button('Like Hazel')); return true", "return button('Like Hazel').getAttribute('aria-pressed') === 'true' && text('#count') === 'Favorites: 1'", `${heartStart}\n${swap(heartCode, ["  localStorage.setItem('favorites', JSON.stringify(favorites))\n", ''])}`),
    checkSaved('Broken data does no harm', 'We put a broken text into the store. The page should open without favorites.', "localStorage.setItem('favorites', '[\"Olive'); return true", "return text('#count') === 'Favorites: 0' && $$('#list button').length === 3", `${heartStart}\n${swap(heartCode, ['  try {\n', ''], ['  } catch {\n    return []\n  }\n', ''])}`),
    check('The focus stays', 'After a click on `Like Moose`, the button of Moose should still have the focus. New rows lose it, so put it back.', "await click(button('Like Moose')); return document.activeElement === button('Like Moose')", `${heartStart}\n${swap(heartCode, ["  if (focused) list.querySelector(`[data-name=\"${focused}\"]`).focus()\n", ''])}`)] }),
  write('Let people book a visit. Without a name, `#error` says `Please write your name.` Without a day, or for a day before today, it says `Please choose a day from today on.`\n\nOtherwise, send `{ person, day }` with `POST` to `/visits`. The button is off while you wait. The server answers with an `id`, and `#answer` says `Booked. Your number is 218.` When it fails, `#error` says `We could not book. Please try again.` and what the person typed stays.', { lang: 'web', page: book, file: 'script.js', server: visitServer, start: `${bookStart}\n`, solution: `${bookStart}\n${bookCode}`, hint: 'An empty day is an empty text, and that is smaller than every date. Check first, then `try`, `catch` and `finally`.', done: 'Checks, sending, waiting, good news and bad news: this is how a form in a real product works.', checks: [
    check('A name is needed', 'With only spaces as a name, `#error` should say `Please write your name.`', `${inDays}await type(field('Your name'), '  '); await type(field('Day'), later(2)); await click(button('Book')); return text('#error') === 'Please write your name.'`, `${bookStart}\n${swap(bookCode, ['.trim()', ''])}`),
    check('A day is needed, from today on', 'Yesterday and an empty day should both say `Please choose a day from today on.` Today itself is fine.', `${inDays}await type(field('Your name'), 'Kenji'); await click(button('Book')); const a = text('#error'); await type(field('Day'), later(-1)); await click(button('Book')); const b = text('#error'); await type(field('Day'), later(0)); await click(button('Book')); await until(() => text('#answer')); return a === b && a === 'Please choose a day from today on.' && text('#answer').startsWith('Booked')`, `${bookStart}\n${swap(bookCode, ['day < dayText', "day !== '' && day < dayText"])}`),
    check('It books', 'For Kenji and a day next week, `#answer` should say `Booked. Your number is 218.`, and the form should be empty. Send JSON with `person` and `day`.', `${inDays}await type(field('Your name'), 'Kenji'); await type(field('Day'), later(7)); await click(button('Book')); await until(() => text('#answer')); return text('#answer') === 'Booked. Your number is 218.' && text('#error') === '' && field('Your name').value === ''`, `${bookStart}\n${swap(bookCode, ['    form.reset()\n', ''])}`),
    check('Nobody books twice', 'While the server is working, the button should be off.', `${inDays}window.fetch = () => new Promise(() => {}); await type(field('Your name'), 'Kenji'); await type(field('Day'), later(7)); const b = button('Book'); await click(b); return b.disabled`, `${bookStart}\n${swap(bookCode, ['  button.disabled = true\n', ''])}`),
    check('Bad news from the server', 'For status 500, `#error` should say `We could not book. Please try again.` Check `response.ok`.', `${inDays}window.fetch = async () => Response.json({}, { status: 500 }); await type(field('Your name'), 'Kenji'); await type(field('Day'), later(7)); const b = button('Book'); await click(b); await wait(50); return text('#error') === 'We could not book. Please try again.' && text('#answer') === '' && field('Your name').value === 'Kenji' && !b.disabled`, `${bookStart}\n${swap(bookCode, ["    if (!response.ok) throw new Error(`Status ${response.status}`)\n", ''])}`),
    check('No connection', 'Without a connection, `fetch` throws an error. Show the same message, and switch the button on again.', `${inDays}window.fetch = async () => { throw new TypeError('Failed to fetch') }; await type(field('Your name'), 'Kenji'); await type(field('Day'), later(7)); const b = button('Book'); await click(b); await wait(50); return text('#error') === 'We could not book. Please try again.' && !b.disabled`, `${bookStart}\n${swap(bookCode, ["throw new Error(`Status ${response.status}`)", "{\n      error.textContent = 'We could not book. Please try again.'\n      return\n    }"], ["  } catch {\n    error.textContent = 'We could not book. Please try again.'\n", ''])}`)] }),
  fix('Kenji wrote a list of guests, but it has two mistakes. A click on `Remove` often removes the wrong guest. And a name such as `<b>Zoe</b>` turns into HTML. Repair both.', { lang: 'web', page: site('<h1>Guests</h1>\n<ul id="guests"></ul>'), file: 'script.js', start: `let guests = ['Ana', 'Ben', '<b>Zoe</b>', 'Dina']
const list = document.querySelector('#guests')

function draw() {
  list.innerHTML = guests
    .map((guest) => \`<li><span>\${guest}</span></li>\`)
    .join('')
  for (const [i, row] of [...list.children].entries()) {
    const button = document.createElement('button')
    button.textContent = 'Remove'
    button.addEventListener('click', () => {
      guests = guests.filter((guest, k) => k !== i + 1)
      draw()
    })
    row.append(button)
  }
}

draw()`, solution: `let guests = ['Ana', 'Ben', '<b>Zoe</b>', 'Dina']
const list = document.querySelector('#guests')

function draw() {
  list.replaceChildren(...guests.map((guest, i) => {
    const row = document.createElement('li')
    const name = document.createElement('span')
    const button = document.createElement('button')
    name.textContent = guest
    button.textContent = 'Remove'
    button.addEventListener('click', () => {
      guests = guests.filter((guest, k) => k !== i)
      draw()
    })
    row.append(name, button)
    return row
  }))
}

draw()`, hint: 'Positions count from 0, both in the rows and in the list. For the names, use `textContent`.', done: 'Both mistakes were silent. The second one would have let any guest run code on the page of the shelter.', checks: [
    check('The right guest leaves', 'After a click on the second `Remove`, Ben should be gone, and Ana should still be there.', "await click($$('#guests button')[1]); return $$('#guests li').length === 3 && text('#guests li').startsWith('Ana') && !text('#guests').includes('Ben')", "const list = document.querySelector('#guests')\nfor (const guest of ['Ana', 'Ben', '<b>Zoe</b>', 'Dina']) {\n  const row = document.createElement('li')\n  const button = document.createElement('button')\n  button.textContent = 'Remove'\n  row.append(guest, button)\n  list.append(row)\n}"),
    check('Names stay text', 'The third guest should appear with all signs: `<b>Zoe</b>`. Use `textContent`, not `innerHTML`.', "return !$$('#guests b').length && $$('#guests li')[2].textContent.includes('<b>Zoe</b>')", `let guests = ['Ana', 'Ben', '<b>Zoe</b>', 'Dina']
const list = document.querySelector('#guests')
function draw() {
  list.innerHTML = guests
    .map((guest) => \`<li><span>\${guest}</span></li>\`)
    .join('')
  for (const [i, row] of [...list.children].entries()) {
    const button = document.createElement('button')
    button.textContent = 'Remove'
    button.addEventListener('click', () => {
      guests = guests.filter((guest, k) => k !== i)
      draw()
    })
    row.append(button)
  }
}
draw()`)] }) ] }
