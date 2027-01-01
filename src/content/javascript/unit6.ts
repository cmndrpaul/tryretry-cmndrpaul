import { ask, check, checkSaved, css, files, fix, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { build } from './build.ts'
import { look, site, swap } from './page.ts'
import { project } from './project.ts'

const js = (body: string) => ({ page: site(body), file: 'script.js' })

const theme = `<h1>Your name badge</h1>
<label>Name <input id="name"></label>
<p class="box">Badge: <b id="badge">empty</b></p>`
const wishes = `<h1>Shopping for the shelter</h1>
<form id="add">
  <label>We need <input name="thing"></label>
  <button>Add</button>
</form>
<ul id="list"></ul>`
const notice = `<h1>Walk the dogs</h1>
<button id="save">Save walk</button>
<p id="notice" class="box" hidden>Saved</p>`
const loadPage = `<h1>Free animals</h1>
<button id="load">Show animals</button>
<p id="state"></p>
<ul id="list"></ul>`
const ringing = `<h1>Next feeding</h1>
<p><b id="seconds">5</b> seconds</p>
<button id="start">Start</button>`
const queue = `<h1>Vet, today</h1>
<ul id="queue">
  <li><span>Olive</span> <button>x</button></li>
  <li><span>Tofu</span> <button>x</button></li>
  <li><span>Moose</span> <button>x</button></li>
</ul>
<p id="status" role="status"></p>`
const meet = `<h1>Hazel</h1>
<p>Two years old, loves long walks.</p>
<button id="open">Book a visit</button>

<dialog id="visit" aria-labelledby="title">
  <h2 id="title">Visit Hazel</h2>
  <p>Come any day between 2 and 5.</p>
  <button id="close">Close</button>
</dialog>
<p id="status" role="status"></p>`
const bill = `<h1>Food for a week</h1>
<form>
  <label>Dogs <input name="dogs" value="8"></label>
  <label>Cats <input name="cats" value="11"></label>
  <button>Work it out</button>
</form>
<p id="result" class="box">?</p>`

const animalsServer = `export default (request) => {
  const { pathname } = new URL(request.url)
  if (pathname === '/animals') return Response.json([{ id: 1, name: 'Olive' }, { id: 2, name: 'Moose' }, { id: 3, name: 'Tofu' }])
  return Response.json({ error: 'Not found' }, { status: 404 })
}`

const badge = `const field = document.querySelector('#name')
const badge = document.querySelector('#badge')

function draw() {
  badge.textContent = field.value.trim() || 'empty'
}

field.value = localStorage.getItem('badge') ?? ''
draw()

field.addEventListener('input', () => {
  localStorage.setItem('badge', field.value)
  draw()
})`
const wishStart = `const form = document.querySelector('#add')
const list = document.querySelector('#list')

function draw() {
  list.replaceChildren(...things.map((thing) => {
    const row = document.createElement('li')
    row.textContent = thing
    return row
  }))
}
`
const wishCode = `function load() {
  try {
    const saved = JSON.parse(localStorage.getItem('things') ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

let things = load()
draw()

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const thing = form.elements.thing.value.trim()
  if (thing === '') return
  things = [...things, thing]
  localStorage.setItem('things', JSON.stringify(things))
  draw()
  form.reset()
})`
const noticeCode = `const notice = document.querySelector('#notice')
let timer

document.querySelector('#save').addEventListener('click', () => {
  notice.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => {
    notice.hidden = true
  }, 3000)
})`
const countStart = `const seconds = document.querySelector('#seconds')
const start = document.querySelector('#start')
`
const countCode = `start.addEventListener('click', () => {
  let left = 5
  start.disabled = true
  const timer = setInterval(() => {
    left -= 1
    seconds.textContent = left
    if (left === 0) clearInterval(timer)
  }, 1000)
})`
const loadStart = `const button = document.querySelector('#load')
const state = document.querySelector('#state')
const list = document.querySelector('#list')

function show(animals) {
  list.replaceChildren(...animals.map((animal) => {
    const row = document.createElement('li')
    row.textContent = animal.name
    return row
  }))
}
`
const loadCode = `button.addEventListener('click', async () => {
  button.disabled = true
  state.textContent = 'Loading'
  try {
    const response = await fetch('/animals')
    if (!response.ok) throw new Error(\`Status \${response.status}\`)
    const animals = await response.json()
    show(animals)
    state.textContent = animals.length === 0 ? 'No animals today.' : ''
  } catch {
    state.textContent = 'That did not work. Please try again.'
  } finally {
    button.disabled = false
  }
})`
const queueCode = `const queue = document.querySelector('#queue')
const status = document.querySelector('#status')

for (const button of queue.querySelectorAll('button')) {
  const name = button.closest('li').querySelector('span').textContent
  button.setAttribute('aria-label', \`Remove \${name}\`)
}`
const queueRemove = `queue.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  const row = button.closest('li')
  const next = row.nextElementSibling ?? row.previousElementSibling
  status.textContent = \`\${row.querySelector('span').textContent} removed\`
  row.remove()
  next?.querySelector('button').focus()
})`
const dialogCode = `const dialog = document.querySelector('#visit')

document.querySelector('#open').addEventListener('click', () => {
  dialog.showModal()
})
document.querySelector('#close').addEventListener('click', () => {
  dialog.close()
  document.querySelector('#status').textContent = 'See you soon'
})`
const billCode = `const form = document.querySelector('form')

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const dogs = Number(form.elements.dogs.value)
  const cats = Number(form.elements.cats.value)
  const animals = dogs + cats
  const kilos = dogs * 3 + cats
  document.querySelector('#result').textContent =
    \`\${animals} animals, \${kilos} kilos\`
})`

export const unit6: Unit = { title: 'Apps people can rely on', lessons: [
  { id: 'javascript-26', title: 'Remember things', summary: 'Save in the browser, and load safely', lang: 'web', steps: [
    read('A small store in the browser', '`localStorage` keeps texts in the browser, even after the page is closed. `setItem` saves a text under a name, and `getItem` reads it. When nothing was saved, you get `null`. `removeItem` deletes an entry.\n\nIt belongs to this browser on this device. It is not a place for passwords, because every script of the page can read it.', "localStorage.setItem('badge', 'Farida')\n\ndocument.querySelector('#badge').textContent =\n  localStorage.getItem('badge') ?? 'empty'\n\nconsole.log(localStorage.getItem('phone'))", js(theme)),
    write('The badge should survive a reload. When somebody types, save the text of the field under the name `badge` and call `draw()`. When the page opens, put the saved text into the field first, then draw.', { ...js(theme), start: badge.slice(0, badge.indexOf('field.value = localStorage')), solution: badge, hint: 'Load: `field.value = localStorage.getItem(\'badge\') ?? \'\'`. Save inside an `input` listener.', done: 'Close the page and come back tomorrow: the name is still there.', checks: [
      check('A new visitor sees an empty field', 'When nothing is saved, `getItem` gives `null`, and the page shows the word null or the badge is wrong. Use `?? \'\'`, and call `draw()`.', "return $('#name').value === '' && text('#badge') === 'empty'", swap(badge, ["localStorage.getItem('badge') ?? ''", "`${localStorage.getItem('badge')}`"])),
      check('Typing changes the badge', 'After typing Kenji, the badge should say Kenji. Call `draw()` in the `input` listener.', "await type('#name', 'Kenji'); return text('#badge') === 'Kenji'", swap(badge, ["field.value)\n  draw()", "field.value)"])),
      checkSaved('The name is there after a reload', 'We typed Ines and opened the page again. The field and the badge should both say Ines.', "await type('#name', 'Ines'); return true", "return $('#name').value === 'Ines' && text('#badge') === 'Ines'", swap(badge, ["  localStorage.setItem('badge', field.value)\n", '']))] }),
    says('What does the page show?', files({ 'index.html': '<p></p>', 'script.js': "localStorage.setItem('cages', 4)\nconst cages = localStorage.getItem('cages')\ndocument.querySelector('p').textContent = cages + 1" }), [
      ['41', 'Right. `localStorage` keeps only text, so 4 comes back as `\'4\'`, and `+` joins.'],
      ['5', 'You saved a number, but you get a text back. Use `Number(...)` first.'],
      ['null', '`null` comes only when nothing was saved under that name.'] ]),
    read('Lists go through JSON', 'A list or an object has to become text first: `JSON.stringify` before you save, `JSON.parse` after you load.\n\nWhat you load may be broken: an older version of your app wrote it, or a person changed it. So load inside `try`, and check that it is a list. Otherwise, one bad text stops your app **every time** it opens.', "const animals = [{ name: 'Olive', age: 3 }]\nlocalStorage.setItem('animals', JSON.stringify(animals))\n\nconsole.log(localStorage.getItem('animals'))\nconsole.log(JSON.parse(localStorage.getItem('animals'))[0].name)\nconsole.log(String(animals))", js('<h1>Look at the console below</h1>')),
    ask('You save an object without `JSON.stringify`. What is in the store?', [
      ['The text `[object Object]`', 'Right. JavaScript turns the object into a text by itself, and everything inside is lost. No error warns you.'],
      ['The object', 'The store holds only text.'],
      ['Nothing, because `setItem` stops with an error', '`setItem` accepts any value and turns it into text. That is why the mistake is so quiet.'] ]),
    write('Make this shopping list permanent.\n\n`load()` gives back the list saved under `things`, or an empty list when nothing is saved or the text is broken. Then: `let things = load()`, and draw. When the form is sent, add the new thing to `things`, save, draw, and reset the form.', { ...js(wishes), start: `${wishStart}\n`, solution: `${wishStart}\n${wishCode}`, hint: 'You wrote a function like `load` in the lesson about JSON. The text comes from `localStorage.getItem(\'things\') ?? \'[]\'`.', done: 'It saves, it loads, and it survives broken data. This is the base of your to-do app.', checks: [
      check('A new thing appears', 'After adding `Hay`, the list should show it. Change `things`, then call `draw()`.', "await type(field('We need'), 'Hay'); await press('Enter'); return $$('#list li').map((l) => text(l)).join() === 'Hay' && leaves().length === 0", `${wishStart}\n${swap(wishCode, ['  draw()\n  form', '  form'])}`),
      checkSaved('It is still there after a reload', 'We added Hay and Towels, and opened the page again. Save the list as JSON text on every change.', "for (const t of ['Hay', 'Towels']) { await fill(field('We need'), t); await press('Enter') } return true", "return $$('#list li').map((l) => text(l)).join() === 'Hay,Towels'", `${wishStart}\n${swap(wishCode, ["  localStorage.setItem('things', JSON.stringify(things))\n", ''])}`),
      checkSaved('Broken text does not stop it', 'We put a broken text into the store. The page should open with an empty list. Put `JSON.parse` into `try`.', "localStorage.setItem('things', '[\"Hay\",'); return true", "await type(field('We need'), 'Rope'); await press('Enter'); return $$('#list li').map((l) => text(l)).join() === 'Rope'", `${wishStart}\n${swap(wishCode, ['  try {\n', ''], ['  } catch {\n    return []\n  }\n', ''], ['    const saved', '  const saved'], ['    return Array', '  return Array'])}`),
      checkSaved('An object is not a list', 'We saved an object instead of a list. Check the loaded value with `Array.isArray`.', "localStorage.setItem('things', '{\"a\":1}'); return true", "await type(field('We need'), 'Rope'); await press('Enter'); return $$('#list li').map((l) => text(l)).join() === 'Rope'", `${wishStart}\n${swap(wishCode, ['Array.isArray(saved) ? saved : []', 'saved'])}`)] }),
    read('Two tabs, and a full store', 'When the page is open in two tabs, each has its own state. A change in one tab sends the event `storage` to the **other** tabs, so they can load again.\n\nSaving can fail, too: the store has a limit of about 5 million characters, and some browsers block it. Then `setItem` throws an error. A careful app catches it and tells the person.', "try {\n  localStorage.setItem('big', 'x'.repeat(6000000))\n} catch (error) {\n  document.querySelector('h1').textContent = 'The store is full'\n}\n\naddEventListener('storage', (event) => {\n  console.log(`${event.key} changed in another tab`)\n})", js('<h1>Saved</h1>')) ] },

  { id: 'javascript-27', title: 'Timers and loading', summary: 'Things that take time, on a page', lang: 'web', steps: [
    read('Do it later, or cancel it', '`setTimeout` gives back a number for the timer. Keep it, because `clearTimeout` needs it to cancel. Cancelling a timer that is already over does nothing, so it is always safe.\n\nPress the button several times. Each click cancels the old timer, so the text changes only when you stop.', "const button = document.querySelector('#save')\nlet timer\n\nbutton.addEventListener('click', () => {\n  clearTimeout(timer)\n  timer = setTimeout(() => {\n    button.textContent = 'You stopped clicking'\n  }, 1000)\n})", js(notice)),
    write('A click on `Save walk` shows `#notice` for 3 seconds. Then it hides again.\n\nWhen somebody clicks again during that time, the 3 seconds start from the beginning.', { ...js(notice), start: "const notice = document.querySelector('#notice')\n", solution: noticeCode, hint: 'Show it with `notice.hidden = false`. Cancel the old timer, and start a new one that hides it.', done: 'Without `clearTimeout`, the first timer would hide the second message too early. Apps with an undo button work exactly like this.', checks: [
      check('A click shows it', 'After a click, `#notice` should be visible.', "await click('#save'); return visible('#notice')", "const notice = document.querySelector('#notice')\nnotice.hidden = true"),
      check('It hides after 3 seconds', 'After 2.9 seconds it should still be there, and after 3.1 seconds it should be gone.', "await click('#save'); await wait(2900); const a = visible('#notice'); await wait(200); return a && !visible('#notice')", swap(noticeCode, ['3000', '1000'])),
      check('A second click starts again', 'We clicked, waited 2 seconds, clicked again, and waited 2 more. The notice should still be there. Cancel the old timer.', "await click('#save'); await wait(2000); await click('#save'); await wait(2000); return visible('#notice')", swap(noticeCode, ['  clearTimeout(timer)\n', '']))], mistakes: [
      [/\{[^}]*\n\s*(let|const)\s+timer[\s\S]*clearTimeout/, '`timer` is made new in every click, so the old number is lost. Create it outside the function.', "const notice = document.querySelector('#notice')\ndocument.querySelector('#save').addEventListener('click', () => {\n  let timer\n  notice.hidden = false\n  clearTimeout(timer)\n  timer = setTimeout(() => { notice.hidden = true }, 3000)\n})"],
      [/setTimeout\(\s*\w+\(\)/, 'You run the function at once and hand over its result. Leave the round brackets out, or use an arrow function.', "const notice = document.querySelector('#notice')\nconst hide = () => { notice.hidden = true }\ndocument.querySelector('#save').addEventListener('click', () => {\n  notice.hidden = false\n  setTimeout(hide(), 3000)\n})"] ] }),
    write('`setInterval(f, 1000)` runs a function **every** second, until `clearInterval` stops it.\n\nA click on `Start` switches the button off and counts down in `#seconds`: 4, 3, 2, 1, 0. Then the timer stops.', { ...js(ringing), start: `${countStart}\n`, solution: `${countStart}\n${countCode}`, hint: 'Keep the timer in a `const`. Inside, take 1 away, show the number, and stop when it is 0.', done: 'A timer that nobody stops keeps working in the background and uses up the battery.', checks: [
      check('It counts down', 'After 2 seconds, `#seconds` should show 3.', "await click('#start'); await wait(2050); return text('#seconds') === '3'", `${countStart}\n${swap(countCode, ['left -= 1', 'left -= 2'])}`),
      check('It stops at 0', 'After 8 seconds, it should still say 0. Call `clearInterval(timer)` when nothing is left.', "await click('#start'); await wait(8050); return text('#seconds') === '0'", `${countStart}\n${swap(countCode, ['    if (left === 0) clearInterval(timer)\n', ''])}`),
      check('The button is off', 'A second click would start a second timer. Set `start.disabled = true` when the countdown begins.', "await click('#start'); return $('#start').disabled", `${countStart}\n${swap(countCode, ['  start.disabled = true\n', ''])}`)] }),
    read('Loading has four faces', 'A page that asks a server needs an answer for four situations: it is **loading**, there is **data**, the result is **empty**, or it **failed**. Many pages forget the last two, and people look at a blank screen.\n\nSwitch the button off while you wait, so nobody asks twice. `finally` switches it on again in every case.', `${loadStart}
button.addEventListener('click', async () => {
  button.disabled = true
  state.textContent = 'Loading'
  const response = await fetch('/animals')
  show(await response.json())
  state.textContent = ''
  button.disabled = false
})`, { ...js(loadPage), server: animalsServer }),
    ask('In the last example, the server is down. What does the visitor see?', [
      ['`Loading`, for ever, and a button that is switched off', 'Right. The error ends the function in the middle, so the last lines never run.'],
      ['An error message from the browser', 'The error appears only in the console, and visitors never look there.'],
      ['An empty list', 'The word `Loading` stays, because the line that removes it is never reached.'] ]),
    write('Write the click so that it is ready for everything. `/animals` gives a list for `show`.\n\nWhile it loads, `#state` says `Loading` and the button is off. With data, `#state` is empty. For an empty list, it says `No animals today.` For a bad status or a lost connection, it says `That did not work. Please try again.` In the end, the button works again.', { ...js(loadPage), server: animalsServer, start: `${loadStart}\n`, solution: `${loadStart}\n${loadCode}`, hint: 'Use `try`, `catch` and `finally`. Check `response.ok`, and throw an error when it is false.', done: 'Loading, data, empty, failed: this page has an answer for each. You can copy this shape into every project.', checks: [
      check('It shows the animals', 'After a click, the list should show Olive, Moose and Tofu, and `#state` should be empty.', "await click('#load'); await until(() => $$('#list li').length); return $$('#list li').map((l) => text(l)).join() === 'Olive,Moose,Tofu' && text('#state') === ''", `${loadStart}\n${swap(loadCode, ["    state.textContent = animals.length === 0 ? 'No animals today.' : ''\n", ''])}`),
      check('It says that it is loading', 'While the server is working, `#state` should say `Loading`, and the button should be off.', "window.fetch = () => new Promise(() => {}); await click('#load'); return text('#state') === 'Loading' && $('#load').disabled", `${loadStart}\n${swap(loadCode, ["  button.disabled = true\n", ''])}`),
      check('An empty list has its own words', 'When the server sends an empty list, `#state` should say `No animals today.`', "window.fetch = async () => Response.json([]); await click('#load'); await wait(50); return text('#state') === 'No animals today.'", `${loadStart}\n${swap(loadCode, ["animals.length === 0 ? 'No animals today.' : ''", "''"])}`),
      check('A bad status is a failure', 'When the server answers with status 500, `#state` should say `That did not work. Please try again.` Check `response.ok`.', "window.fetch = async () => Response.json([], { status: 500 }); await click('#load'); await wait(50); return text('#state') === 'That did not work. Please try again.'", `${loadStart}\n${swap(loadCode, ["    if (!response.ok) throw new Error(`Status ${response.status}`)\n", ''])}`),
      check('It survives a lost connection', 'Without a connection, `fetch` throws an error. Catch it, and show the message.', "window.fetch = async () => { throw new TypeError('Failed to fetch') }; await click('#load'); await wait(50); return text('#state') === 'That did not work. Please try again.'", `${loadStart}\n${swap(loadCode, ['  try {\n', ''], ["  } catch {\n    state.textContent = 'That did not work. Please try again.'\n  } finally {\n", ''], ["    if (!response.ok) throw new Error(`Status ${response.status}`)", "    if (!response.ok) {\n      state.textContent = 'That did not work. Please try again.'\n      return\n    }"], ["    button.disabled = false\n  }\n", "    button.disabled = false\n"])}`),
      check('The button works again', 'After a failure, people want to try again. Set `disabled` to false in `finally`.', "const real = window.fetch; window.fetch = async () => { throw new TypeError('Failed to fetch') }; await click('#load'); await wait(50); window.fetch = real; await click('#load'); await until(() => $$('#list li').length); return $$('#list li').length === 3", `${loadStart}\n${swap(loadCode, ['  } finally {\n    button.disabled = false\n', ''], ['    show(animals)', '    button.disabled = false\n    show(animals)'])}`)] }) ] },

  { id: 'javascript-28', title: 'For every person', summary: 'Keyboard, focus and screen readers', lang: 'web', steps: [
    read('Not everybody uses a mouse', 'Some people use only the keyboard: Tab moves on, Enter and Space press a button. Others cannot see the screen, and a **screen reader** speaks the page to them.\n\nReal elements such as `<button>`, `<a>` and `<input>` work for all of them. A `<div>` with a click listener does not: the keyboard cannot reach it, and nobody hears that it is a button.\n\nTry both with the Tab key.', files({ 'index.html': '<h1>Feed Olive</h1>\n<button>A real button</button>\n<div class="fake">Only looks like one</div>\n<p id="status" role="status"></p>', 'style.css': '', 'script.js': "const status = document.querySelector('#status')\nfor (const it of document.querySelectorAll('button, .fake')) {\n  it.addEventListener('click', () => {\n    status.textContent = `${it.textContent} was pressed`\n  })\n}" }), { page: `${look}\n${css(".fake { display: inline-block; padding: 7px 12px; border-radius: 6px; background: #176b5b; color: white; font-weight: 600; cursor: pointer; }")}` }),
    ask('Which element should start an action, such as deleting a row?', [
      ['`<button>`', 'Right. It can be reached with Tab, it reacts to Enter and Space, and a screen reader says "button".'],
      ['`<div class="button">`', 'It only looks like one. You would have to build the keyboard, the focus and the name by yourself.'],
      ['`<a href="#">`', 'A link leads to another place. People who hear "link" do not expect that something is deleted.'] ]),
    read('Names, and news', 'A button that shows only an `x` is read as "x, button". `aria-label` gives it a real name. Take the name of the row into it, because "Remove" three times in a row says too little.\n\nWhen something changes far away from the cursor, a blind person does not notice. An element with `role="status"` is read out when its text changes. It must be in the page from the beginning, and empty.', queueCode + "\n\nstatus.textContent = 'Three animals see the vet today'", js(queue)),
    write('Give each button in the list a name that a screen reader can say: `Remove Olive`, `Remove Tofu` and `Remove Moose`. The visible `x` stays.', { ...js(queue), start: "const queue = document.querySelector('#queue')\nconst status = document.querySelector('#status')\n", solution: queueCode, hint: 'Go through the buttons. Find the row with `closest(\'li\')`, and the name in its `<span>`. Then use `setAttribute(\'aria-label\', ...)`.', done: 'On the screen nothing changed. For some people, everything did.', checks: [
      check('Each button has its own name', 'The three buttons should be called Remove Olive, Remove Tofu and Remove Moose.', "return $$('#queue button').map((b) => name(b)).join() === 'Remove Olive,Remove Tofu,Remove Moose'", swap(queueCode, ['`Remove ${name}`', "'Remove'"])),
      check('The x is still there', 'Set the attribute `aria-label`, and leave the text of the button as it is.', "return $$('#queue button').every((b) => b.textContent === 'x')", swap(queueCode, ["button.setAttribute('aria-label', `Remove ${name}`)", "button.textContent = `Remove ${name}`"]))] }),
    read('Keep the focus', 'The **focus** is the element that hears the keyboard. When you remove it from the page, the focus is lost, and the next Tab may begin at the top. The same happens when `draw()` replaces all rows.\n\nSo put it back with `.focus()`: on the next row, or on the new copy of the same button. `document.activeElement` is the element with the focus.', "const queue = document.querySelector('#queue')\n\nqueue.addEventListener('click', (event) => {\n  const row = event.target.closest('button')?.closest('li')\n  if (!row) return\n  const next = row.nextElementSibling\n  row.remove()\n  next?.querySelector('button').focus()\n})", js(queue)),
    write('A click on a button removes its row. `#status` says who left: `Olive removed`.\n\nThe focus moves to the button in the **next** row. When there is no next row, it moves to the one before. When the list is empty, nothing breaks.', { ...js(queue), start: `${queueCode}\n\n`, solution: `${queueCode}\n\n${queueRemove}`, hint: '`row.nextElementSibling ?? row.previousElementSibling`, and find it **before** you remove the row.', done: 'Now somebody can empty the whole list with one finger on the keyboard, and hears every step.', checks: [
      check('The row leaves', 'After a click on the button of Tofu, only Olive and Moose should be left.', "await click(button('Remove Tofu')); return $$('#queue span').map((s) => text(s)).join() === 'Olive,Moose'", `${queueCode}\n\n${swap(queueRemove, ['  row.remove()\n', ''])}`),
      check('It is said aloud', '`#status` should say `Olive removed` after a click in that row.', "await click(button('Remove Olive')); return text('#status') === 'Olive removed'", `${queueCode}\n\n${swap(queueRemove, ["  status.textContent = `${row.querySelector('span').textContent} removed`\n", ''])}`),
      check('The focus goes to the next row', 'After removing Olive, the button of Tofu should have the focus.', "await click(button('Remove Olive')); return document.activeElement === button('Remove Tofu')", `${queueCode}\n\n${swap(queueRemove, ["  next?.querySelector('button').focus()\n", ''])}`),
      check('From the last row, it goes back', 'After removing Moose, the last one, the button of Tofu should have the focus.', "await click(button('Remove Moose')); return document.activeElement === button('Remove Tofu')", `${queueCode}\n\n${swap(queueRemove, [' ?? row.previousElementSibling', ''])}`),
      check('The last animal can leave', 'With one row left, there is no neighbor, so `next` is `null`. Use `?.`', "for (const n of ['Olive', 'Tofu', 'Moose']) await click(button(`Remove ${n}`)); return $$('#queue li').length === 0 && text('#status') === 'Moose removed' && warnings().length === 0", `${queueCode}\n\n${swap(queueRemove, ['next?.querySelector', 'next.querySelector'], ["  status.textContent = `${row.querySelector('span').textContent} removed`\n  row.remove()\n", "  const name = row.querySelector('span').textContent\n  row.remove()\n"], ["focus()\n", "focus()\n  status.textContent = `${name} removed`\n"])}`)] }),
    read('A window on top', '`<dialog>` is a window over the page. `showModal()` opens it, and `close()` closes it. The browser does the hard parts: the focus stays inside, the page behind is blocked, Escape closes it, and the focus goes back to the button from before.\n\nFor keys of your own, listen to `keydown` and look at `event.key`.', `${dialogCode.slice(0, dialogCode.indexOf("document.querySelector('#close')"))}
document.addEventListener('keydown', (event) => {
  console.log(event.key)
})`, js(meet)),
    write('Make the visit window work. `Book a visit` opens it. `Close` closes it, and `#status` then says `See you soon`.', { ...js(meet), start: "const dialog = document.querySelector('#visit')\n", solution: dialogCode, hint: 'Two click listeners: `dialog.showModal()` and `dialog.close()`.', done: 'In the to-do app, people will edit their tasks in such a window.', checks: [
      check('It opens on top', 'After a click on `Book a visit`, the dialog should be open and block the page. Use `showModal()`, not `show()`.', "await click('#open'); return $('#visit').matches(':modal')", swap(dialogCode, ['showModal()', 'show()'])),
      check('It closes', 'A click on `Close` should close the dialog.', "await click('#open'); await click('#close'); return !$('#visit').open", swap(dialogCode, ['  dialog.close()\n', ''])),
      check('It says goodbye', 'After `Close`, `#status` should say `See you soon`.', "await click('#open'); await click('#close'); return text('#status') === 'See you soon'", swap(dialogCode, ["  document.querySelector('#status').textContent = 'See you soon'\n", '']))] }) ] },

  { id: 'javascript-29', title: 'Finding mistakes', summary: 'The console, and a calm way to search', lang: 'web', steps: [
    read('Open the tools of your browser', 'Every browser has tools for developers. In Chrome, Edge and Firefox, press F12, or right-click the page and choose Inspect.\n\nThe **Console** shows errors in red, with file and line. Click the line to jump there. The **Elements** or **Inspector** tab shows the page as it is now. The **Network** tab shows each request with its status.\n\nHere, the console is below the page.', "const animals = [\n  { name: 'Olive', cage: 4 },\n  { name: 'Tofu', cage: 7 },\n]\n\nconsole.log('animals', animals)\nconsole.warn('Cage 7 needs a new lock')\nconsole.log(animals.map((a) => a.cage))", js('<h1>Look at the console below</h1>')),
    read('Say what you print', 'With curly brackets around a name, `console.log({ total })` shows the name and the value together. That helps as soon as you print more than one thing.\n\nIt also shows the **kind** of a value: `\'8\'` with quotes is text, and `8` is a number.', "const dogs = document.querySelector('[name=dogs]').value\nconst cats = Number(document.querySelector('[name=cats]').value)\n\nconsole.log({ dogs, cats })\nconsole.log({ sum: dogs + cats })", js(bill)),
    ask('A total is wrong. What is the best first step?', [
      ['Print the values on the way, and find the first one that is not what you expect', 'Right. The mistake is between the last good value and the first bad one. You know where to look, instead of guessing.'],
      ['Change lines until it looks right', 'It may look right for this one case and be wrong for all others. And you never learn the reason.'],
      ['Write the whole script again', 'The same wrong idea often comes back, and working parts get lost.'] ]),
    fix('For 8 dogs and 11 cats, the page should say `19 animals, 35 kilos`. It says `811 animals`. Print the values if you need to, then repair it.', { ...js(bill), start: swap(billCode, ['Number(form.elements.dogs.value)', 'form.elements.dogs.value'], ['Number(form.elements.cats.value)', 'form.elements.cats.value']), solution: billCode, hint: 'What kind of value does a field give?', done: 'You met this mistake in lesson 3. In forms, it happens to everybody, because every field gives text.', checks: [
      check('The number of animals', 'With 8 and 11, it should say `19 animals`. Turn the text of each field into a number.', "await click('button'); return text('#result').startsWith('19 animals')", swap(billCode, ['Number(form.elements.dogs.value)', 'form.elements.dogs.value'])),
      check('The kilos', 'A dog eats 3 kilos a week and a cat eats 1, so it should say `35 kilos`.', "await click('button'); return text('#result').endsWith(', 35 kilos')", swap(billCode, ['dogs * 3 + cats', 'dogs * 3 + form.elements.cats.value'])),
      check('Other numbers', 'We tried 2 dogs and 0 cats. It should say `2 animals, 6 kilos`.', "await fill('[name=dogs]', '2'); await fill('[name=cats]', '0'); await click('button'); return text('#result') === '2 animals, 6 kilos'", "document.querySelector('form').addEventListener('submit', (event) => {\n  event.preventDefault()\n  document.querySelector('#result').textContent = '19 animals, 35 kilos'\n})")] }),
    read('Read the message slowly', 'An error message has two parts: the **kind**, and what happened. The common ones:\n\n`... is not defined`: a name is misspelled, or it lives in another block.\n`Cannot read properties of null`: the selector found nothing.\n`Cannot read properties of undefined`: a value is missing, often because of a wrong key.\n`... is not a function`: a misspelled tool, or the wrong kind of value.\n\nThis example fails on purpose.', "const animals = [\n  { name: 'Olive', owner: { name: 'Ines' } },\n  { name: 'Tofu' },\n]\n\nfor (const animal of animals) {\n  console.log(animal.owner.name)\n}", { ...js('<h1>Owners</h1>'), fails: true }),
    says('The script has a mistake. What does the button say after one click?', files({ 'index.html': '<button>Feed</button>', 'script.js': "const button = document.querySelector('button')\nbutton.addEventListner?.('click', () => {\n  button.textContent = 'Fed'\n})" }), [
      ['Feed', 'Right. `addEventListner` is misspelled, so it does not exist, and `?.` hides that. Use `?.` only where something may really be missing.'],
      ['Fed', 'The listener was never added. Look closely at the word `addEventListner`.'],
      ['Nothing, the script stops with an error', 'It would stop without the `?.`, and that would help you. With it, the mistake stays silent.'] ], { probe: "await click('button'); return text('button')" }),
    fix('This page has **three** mistakes. It should show each animal once and count them. After a click on `Next year`, everybody is one year older, and the page shows it.', { ...js('<h1>Birthdays</h1>\n<p id="count"></p>\n<ul id="list"></ul>\n<button id="year">Next year</button>'), start: `let animals = [{ name: 'Olive', age: 3 }, { name: 'Moose', age: 11 }]
const list = document.querySelector('#list')

function draw() {
  document.querySelector('#count').textContent = \`\${animals.lenght} animals\`
  for (const animal of animals) {
    const row = document.createElement('li')
    row.textContent = \`\${animal.name}, \${animal.age} years\`
    list.append(row)
  }
}

document.querySelector('#year').addEventListener('click', () => {
  animals.map((a) => ({ ...a, age: a.age + 1 }))
  draw()
})
draw()`, solution: `let animals = [{ name: 'Olive', age: 3 }, { name: 'Moose', age: 11 }]
const list = document.querySelector('#list')

function draw() {
  document.querySelector('#count').textContent = \`\${animals.length} animals\`
  list.replaceChildren()
  for (const animal of animals) {
    const row = document.createElement('li')
    row.textContent = \`\${animal.name}, \${animal.age} years\`
    list.append(row)
  }
}

document.querySelector('#year').addEventListener('click', () => {
  animals = animals.map((a) => ({ ...a, age: a.age + 1 }))
  draw()
})
draw()`, hint: 'One word is misspelled. The old rows are never removed. And `map` gives back a new list that nobody keeps.', done: 'None of the three gave an error message. You found them by comparing what you see with what you expect.', checks: [
      check('The count', 'The page should say `2 animals`. A misspelled key gives `undefined`.', "return text('#count') === '2 animals'", "const list = document.querySelector('#list')\ndocument.querySelector('#count').textContent = 'undefined animals'"),
      check('Each animal once', 'After a click on `Next year`, there should still be two rows. Empty the list before you draw it again: `list.replaceChildren()`.', "await click('#year'); return $$('#list li').length === 2", "let animals = [{ name: 'Olive', age: 3 }, { name: 'Moose', age: 11 }]\nfunction draw() {\n  document.querySelector('#count').textContent = `${animals.length} animals`\n  for (const animal of animals) {\n    const row = document.createElement('li')\n    row.textContent = `${animal.name}, ${animal.age} years`\n    document.querySelector('#list').append(row)\n  }\n}\ndocument.querySelector('#year').addEventListener('click', () => {\n  animals = animals.map((a) => ({ ...a, age: a.age + 1 }))\n  draw()\n})\ndraw()"),
      check('One year older', 'After two clicks, Olive should be 5 and Moose 13. `map` does not change the old list, so store its result in `animals`.', "await click('#year'); await click('#year'); return $$('#list li').slice(-2).map((l) => text(l)).join() === 'Olive, 5 years,Moose, 13 years'", "let animals = [{ name: 'Olive', age: 3 }, { name: 'Moose', age: 11 }]\nfunction draw() {\n  document.querySelector('#count').textContent = `${animals.length} animals`\n  document.querySelector('#list').replaceChildren()\n  for (const animal of animals) {\n    const row = document.createElement('li')\n    row.textContent = `${animal.name}, ${animal.age} years`\n    document.querySelector('#list').append(row)\n  }\n}\ndocument.querySelector('#year').addEventListener('click', () => {\n  animals.map((a) => ({ ...a, age: a.age + 1 }))\n  draw()\n})\ndraw()")] }),
    order('Put the steps of a calm search in order.', 'It shows the five steps. Most of the time goes into the first three, and that is right.', [
      ["console.log('Make it happen again')", 'First you need a sure way to see the mistake.'],
      ["console.log('Read the message and the line')", 'Then you look at what the browser already tells you.'],
      ["console.log('Print values, find the first wrong one')", 'When the message is not enough, you follow the values.'],
      ["console.log('Change one thing')", 'Only now you change something, and only one thing, so you know what helped.'],
      ["console.log('Try the old case and a new one')", 'At the end, you check that it is repaired and that nothing else broke.'] ], { lang: 'js' }) ] },

  project,
  build,
] }
