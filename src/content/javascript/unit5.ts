import { ask, check, files, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { look, site, swap } from './page.ts'

const js = (body: string) => ({ page: site(body), file: 'script.js' })

const board = `<h1>Willow Lane Animal Shelter</h1>
<p id="count">Loading</p>
<ul>
  <li class="animal" data-age="3"><b>Olive</b> <span class="tag">cat</span></li>
  <li class="animal" data-age="11"><b>Moose</b> <span class="tag">dog</span></li>
  <li class="animal" data-age="8"><b>Captain</b> <span class="tag">cat</span></li>
</ul>`
const visit = `<h1>Visit us</h1>
<p>We are at the end of <b class="street">Mill Road</b>.</p>
<p id="hours">Closed</p>
<button id="call">Call us</button>`
const empty = `<h1>Free animals</h1>
<ul id="animals"></ul>`
const wall = `<h1>Guest book</h1>
<ul id="notes"></ul>
<p id="result" class="box">Everything is quiet.</p>`
const card = `<h1>Free animals</h1>
<ul id="animals"></ul>

<template id="row">
  <li>
    <b class="name"></b>
    <span class="tag"></span>
    <button>Meet</button>
  </li>
</template>`
const bowls = `<h1>Water bowls</h1>
<p>Filled: <b id="count">0</b></p>
<button id="more">One more</button>
<button id="reset" class="quiet">Start again</button>`
const search = `<h1>Find an animal</h1>
<label>Name <input id="search"></label>
<p id="echo"></p>`
const duty = `<h1>Morning duty</h1>
<ul id="tasks">
  <li data-id="t1"><span>Walk Moose</span> <button><b>Done</b></button></li>
  <li data-id="t2"><span>Clean cage 4</span> <button><b>Done</b></button></li>
  <li data-id="t3"><span>Brush Olive</span> <button><b>Done</b></button></li>
</ul>
<p id="status">Nothing done yet</p>`
const signup = `<h1>Become a volunteer</h1>
<form id="signup">
  <label>Your name <input name="person"></label>
  <label>First day <input name="day" type="date"></label>
  <button>Sign up</button>
</form>
<p id="error" class="error"></p>
<p id="answer"></p>`
const gift = `<h1>Give for food</h1>
<form id="gift">
  <label>Euros <input name="amount" inputmode="decimal"></label>
  <label>Every month <input name="monthly" type="checkbox"></label>
  <button>Give</button>
</form>
<p id="error" class="error"></p>
<p id="thanks"></p>`
const lunch = `<h1>Who has eaten?</h1>
<p id="left"></p>
<ul id="list"></ul>`
const rooms = `<h1>Animals</h1>
<div id="filters">
  <button data-kind="all">All</button>
  <button data-kind="cat">Cats</button>
  <button data-kind="dog">Dogs</button>
</div>
<ul id="list"></ul>
<p id="none" class="box">Nobody here.</p>`

const seniors = `for (const row of document.querySelectorAll('.animal')) {
  if (Number(row.dataset.age) >= 8) row.classList.add('senior')
}`
const makeList = `const animals = ['Tofu', 'Hazel', 'Clover']
const list = document.querySelector('#animals')

for (const name of animals) {
  const item = document.createElement('li')
  item.textContent = name
  list.append(item)
}`
const fromTemplate = `const animals = [
  { name: 'Hazel', kind: 'dog' },
  { name: 'Tofu', kind: 'rabbit' },
]
const template = document.querySelector('#row')

function makeRow(animal) {
  const row = template.content.firstElementChild.cloneNode(true)
  row.querySelector('.name').textContent = animal.name
  row.querySelector('.tag').textContent = animal.kind
  return row
}

document.querySelector('#animals').replaceChildren(...animals.map(makeRow))`
const counter = `const count = document.querySelector('#count')
let bowls = 0

document.querySelector('#more').addEventListener('click', () => {
  bowls += 1
  count.textContent = bowls
})
document.querySelector('#reset').addEventListener('click', () => {
  bowls = 0
  count.textContent = bowls
})`
const dutyCode = `const tasks = document.querySelector('#tasks')
const status = document.querySelector('#status')

tasks.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  const row = button.closest('li')
  status.textContent = \`Done: \${row.querySelector('span').textContent}\`
  row.remove()
})`
const signupCode = `const form = document.querySelector('#signup')
const error = document.querySelector('#error')
const answer = document.querySelector('#answer')

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const person = form.elements.person.value.trim()
  if (person === '') {
    error.textContent = 'Please write your name.'
    form.elements.person.focus()
    return
  }
  error.textContent = ''
  answer.textContent = \`Welcome, \${person}.\`
  form.reset()
})`
const giftCode = `const form = document.querySelector('#gift')
const error = document.querySelector('#error')
const thanks = document.querySelector('#thanks')

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const amount = Number(form.elements.amount.value)
  if (Number.isNaN(amount) || amount < 1) {
    error.textContent = 'Please give a number from 1.'
    thanks.textContent = ''
    return
  }
  const often = form.elements.monthly.checked ? 'every month' : 'once'
  error.textContent = ''
  thanks.textContent = \`Thank you for \${amount} euros, \${often}.\`
})`
const lunchStart = `let animals = [
  { id: 1, name: 'Olive', fed: false },
  { id: 2, name: 'Moose', fed: true },
  { id: 3, name: 'Tofu', fed: false },
]
const list = document.querySelector('#list')
const left = document.querySelector('#left')
`
const lunchDraw = `${lunchStart}
function makeRow(animal) {
  const row = document.createElement('li')
  const name = document.createElement('span')
  const button = document.createElement('button')
  name.textContent = animal.name
  name.classList.toggle('done', animal.fed)
  button.textContent = animal.fed ? 'Undo' : 'Fed'
  button.dataset.id = animal.id
  row.append(name, button)
  return row
}
`
const lunchCode = `function draw() {
  list.replaceChildren(...animals.map(makeRow))
  const hungry = animals.filter((a) => !a.fed).length
  left.textContent = \`\${hungry} still hungry\`
}

draw()`
const lunchClick = `list.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  const id = Number(button.dataset.id)
  animals = animals.map((a) => (a.id === id ? { ...a, fed: !a.fed } : a))
  draw()
})`
const filterStart = `const animals = [
  { name: 'Olive', kind: 'cat' },
  { name: 'Moose', kind: 'dog' },
  { name: 'Juniper', kind: 'cat' },
]
const list = document.querySelector('#list')
const filters = document.querySelector('#filters')
const none = document.querySelector('#none')
let kind = 'all'

function makeRow(animal) {
  const row = document.createElement('li')
  row.textContent = animal.name
  return row
}
`
const filterCode = `function draw() {
  const shown = animals.filter((a) => kind === 'all' || a.kind === kind)
  list.replaceChildren(...shown.map(makeRow))
  none.hidden = shown.length > 0
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', button.dataset.kind === kind)
  }
}

filters.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  kind = button.dataset.kind
  draw()
})

draw()`

export const unit5: Unit = { title: 'Pages that react', lessons: [
  { id: 'javascript-21', title: 'Find and change', summary: 'Reach any element of a page', lang: 'web', steps: [
    read('A page in one minute', 'HTML describes a page with **elements**. `<p>` opens a paragraph and `</p>` closes it. Such a sign is called a **tag**.\n\n`class="tag"` is a name that many elements can share. `id="count"` is a name for one single element.\n\nThe `<script>` line loads your JavaScript. `defer` makes it wait until the whole page is there.', files({ 'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Willow Lane</title>
  <link rel="stylesheet" href="style.css">
  <script src="script.js" defer></script>
</head>
<body>
  <h1>Willow Lane Animal Shelter</h1>
  <p id="count">Loading</p>
  <p class="tag">Open every day</p>
</body>
</html>`, 'script.js': "document.querySelector('#count').textContent = '14 animals'" }), { page: look }),
    read('Find it, then change it', '`document` is the whole page. `document.querySelector` finds the **first** element that fits: `#count` for an id, `.tag` for a class, `h1` for a tag.\n\n`textContent` is the text inside. When you store a new text there, the page changes at once.', "const count = document.querySelector('#count')\nconst first = document.querySelector('.animal b')\n\ncount.textContent = `${first.textContent} is the first of 3 animals`", js(board)),
    ask('Which line finds `<p class="note">`?', [
      ["`document.querySelector('.note')`", 'Right. A dot means a class.'],
      ["`document.querySelector('#note')`", 'The sign `#` looks for an id. Here, `note` is a class.'],
      ["`document.querySelector('note')`", 'Without a sign, it looks for a tag called `<note>`.'],
      ["`document.querySelector('p note')`", 'This looks for a tag `<note>` inside a paragraph.'] ]),
    write('Change two texts. `#hours` should say `Open until 6`, and the street (the class is `street`) should be `Willow Lane 12`.', { ...js(visit), start: '', solution: "document.querySelector('#hours').textContent = 'Open until 6'\ndocument.querySelector('.street').textContent = 'Willow Lane 12'", hint: 'Two lines: `document.querySelector(...)`, then `.textContent = ...`', done: 'The HTML file did not change. Your script changed the page that the visitor sees.', checks: [
      check('The hours', 'The element with the id `hours` should say `Open until 6`.', "return text('#hours') === 'Open until 6'", "document.querySelector('.street').textContent = 'Willow Lane 12'"),
      check('The street', 'The element with the class `street` should say `Willow Lane 12`. A class is found with a dot.', "return text('.street') === 'Willow Lane 12'", "document.querySelector('#hours').textContent = 'Open until 6'")], mistakes: [
      [/querySelector\([^)]*\)\s*=/, 'You replace the element itself. Its text is in `.textContent`, so add that before the `=`.', "document.querySelector('#hours') = 'Open until 6'"],
      [/querySelector\(['"](hours|street)['"]\)/, 'Without a sign in front, this looks for a tag with that name. An id needs `#`, and a class needs a dot.', "document.querySelector('hours').textContent = 'Open until 6'"] ] }),
    fix('The button should be switched off, but the program stops with an error. When nothing fits, `querySelector` gives `null`. Find the reason.', { ...js(visit), start: "const button = document.querySelector('.call')\nbutton.disabled = true\nbutton.textContent = 'No calls today'", solution: "const button = document.querySelector('#call')\nbutton.disabled = true\nbutton.textContent = 'No calls today'", hint: 'Look at the button in `index.html`. Does it have a class or an id?', done: 'Whenever an error speaks of `null`, check the selector first. Many parts of an element are simple values like `disabled`, `hidden`, `value` and `src`.', checks: [
      check('The button is off', 'The button with the id `call` should have `disabled` set to true.', "return $('#call').disabled", "document.querySelector('#call').textContent = 'No calls today'"),
      check('It has the new text', 'The button should say `No calls today`.', "return text('#call') === 'No calls today'", "document.querySelector('#call').disabled = true")] }),
    read('Many elements, classes and data', '`querySelectorAll` finds **all** elements that fit, and `for...of` goes through them.\n\nTo change how something looks, switch a class: `classList.add`, `remove` and `toggle`. The colors stay in the CSS.\n\nHTML can carry data for your script. `data-age="3"` arrives as `dataset.age`, and it is always **text**.', "for (const row of document.querySelectorAll('.animal')) {\n  // On an element, querySelector looks only inside it.\n  row.querySelector('.tag').textContent = `${row.dataset.age} years`\n}\n\ndocument.querySelector('.animal').classList.add('senior')", js(board)),
    says('What does the paragraph say?', files({ 'index.html': '<p data-cages="4">Olive</p>', 'script.js': "const p = document.querySelector('p')\np.textContent = p.dataset.cages + 1" }), [
      ['41', 'Right. Everything in `dataset` is text, so `+` joins. Turn it into a number first: `Number(p.dataset.cages) + 1`.'],
      ['5', 'That needs `Number(...)` around the value, because `dataset` gives text.'],
      ['Olive', '`textContent` was replaced, so the old text is gone.'] ]),
    write('Give every `.animal` that is **8 or older** the class `senior`. The age is in `data-age`.', { ...js(board), start: '', solution: seniors, hint: 'Go through `document.querySelectorAll(\'.animal\')`, and compare `Number(row.dataset.age)`.', done: 'Moose and Captain have a warm color now. Your script decides who, and the CSS decides how it looks.', checks: [
      check('The older animals are marked', 'Moose is 11 and Captain is 8, so both rows need the class `senior`.', "return $$('.animal.senior').map((r) => text($('b', r))).join() === 'Moose,Captain'", swap(seniors, ['>=', '>'])),
      check('The rule uses the data', 'Your code names the animals. Read the age from `dataset.age`, so the rule also works for the next animal.', "return /dataset|data-age/.test(source['script.js']) && !/Moose|Captain/.test(source['script.js'])", "for (const b of document.querySelectorAll('.animal b')) {\n  if (['Moose', 'Captain'].includes(b.textContent)) b.parentElement.classList.add('senior')\n}")], mistakes: [
      [/querySelector\(['"]\.animal/, '`querySelector` gives only the first animal. Use `querySelectorAll`, and go through all of them.', "const row = document.querySelector('.animal')\nif (Number(row.dataset.age) >= 8) row.classList.add('senior')"],
      [/querySelectorAll\([^)]*\)\.(classList|dataset)/, 'This is a list of elements, and a list has no classes. Use `for...of` to reach each one.', "document.querySelectorAll('.animal').classList.add('senior')"],
      [/classList\.add\(['"]\./, 'In `classList`, the name has no dot in front. The dot is only for selectors.', swap(seniors, ["'senior'", "'.senior'"])] ] }) ] },

  { id: 'javascript-22', title: 'New elements', summary: 'Build a page from data, safely', lang: 'web', steps: [
    read('Make an element', 'Three steps: `createElement` makes an element, `textContent` fills it, and `append` puts it into the page. Until then, nobody can see it.\n\n`remove()` takes an element away again.', "const list = document.querySelector('#animals')\n\nconst item = document.createElement('li')\nitem.textContent = 'Juniper'\nlist.append(item)", js(empty)),
    write('Show one `<li>` for each name inside `#animals`.', { ...js(empty), start: "const animals = ['Tofu', 'Hazel', 'Clover']\nconst list = document.querySelector('#animals')\n", solution: makeList, hint: 'A `for...of` loop with the three steps inside: create, fill, append.', done: 'The page follows the data now. With a hundred names, the code stays the same.', checks: [
      check('Three items', 'The list should have one `<li>` for each name.', "return $$('#animals li').length === 3", "const animals = ['Tofu', 'Hazel', 'Clover']\nconst item = document.createElement('li')\nitem.textContent = animals.join(', ')\ndocument.querySelector('#animals').append(item)"),
      check('Each name, in order', 'The items should say Tofu, Hazel and Clover. Set `textContent` of each item.', "return $$('#animals li').map((l) => text(l)).join() === 'Tofu,Hazel,Clover'", swap(makeList, ["item.textContent = name", "item.textContent = 'name'"]))], mistakes: [
      [/createElement\(['"]</, '`createElement` wants only the name of the tag: `\'li\'`, without the signs.', "document.querySelector('#animals').append(document.createElement('<li>'))"],
      [/createElement\([^)]*\)[\s\S]*for\s*\(/, 'You make one element and move it around. Create a new one **inside** the loop.', "const list = document.querySelector('#animals')\nconst item = document.createElement('li')\nfor (const name of ['Tofu', 'Hazel', 'Clover']) {\n  item.textContent = name\n  list.append(item)\n}"] ] }),
    read('Never trust text from people', '`innerHTML` reads a text **as HTML**. When the text comes from a person, it may contain code, and that code runs for everybody who opens the page. This attack is called **XSS**.\n\nHere, a stranger wrote the second note. Run it, and look at the box below.', "const notes = [\n  'Olive is the best',\n  `<img src=\"data:,\" onerror=\"document.querySelector('#result')\n    .textContent = 'Code of a stranger was running here'\">`,\n]\n\nfor (const note of notes) {\n  const item = document.createElement('li')\n  item.innerHTML = note\n  document.querySelector('#notes').append(item)\n}", js(wall)),
    ask('Why is `textContent` safe?', [
      ['It shows the text as plain characters and never reads tags', 'Right. A visitor would see the signs `<img ...>` as text, and nothing runs.'],
      ['It removes all tags from the text', 'It removes nothing. The tags are visible, letter by letter, but they have no effect.'],
      ['It checks if the text is dangerous', 'There is no check. The text never gets the chance to be HTML.'] ]),
    fix('The guest book can be attacked. Make it safe, so that every note appears exactly as it was typed.', { ...js(wall), start: "const notes = ['Hello Moose', '<b>Best</b> shelter <3']\n\nfor (const note of notes) {\n  const item = document.createElement('li')\n  item.innerHTML = note\n  document.querySelector('#notes').append(item)\n}", solution: "const notes = ['Hello Moose', '<b>Best</b> shelter <3']\n\nfor (const note of notes) {\n  const item = document.createElement('li')\n  item.textContent = note\n  document.querySelector('#notes').append(item)\n}", hint: 'One word in the loop has to change.', done: 'Use `textContent` for everything that comes from people, from a server or from an address. Keep `innerHTML` for fixed HTML that you wrote yourself, if you need it at all.', checks: [
      check('Both notes appear', 'Every note needs its own `<li>`.', "return $$('#notes li').length === 2", "document.querySelector('#notes').textContent = 'Hello Moose'"),
      check('No text becomes HTML', 'The second note should show its signs: `<b>Best</b> shelter <3`. Use `textContent`.', "return $$('#notes li b').length === 0 && $$('#notes li')[1].textContent === '<b>Best</b> shelter <3'", "for (const note of ['Hello Moose', '<b>Best</b> shelter <3']) {\n  const item = document.createElement('li')\n  item.innerHTML = note\n  document.querySelector('#notes').append(item)\n}")] }),
    read('A template for each row', 'A row with many parts is long to build by hand. `<template>` holds HTML that is not shown. It is a mold for copies.\n\n`cloneNode(true)` copies the row with everything inside. Fill in the copy, then put it into the page.\n\n`replaceChildren(...rows)` throws the old content of an element away and puts the new rows in.', "const template = document.querySelector('#row')\n\nconst row = template.content.firstElementChild.cloneNode(true)\nrow.querySelector('.name').textContent = 'Olive'\nrow.querySelector('.tag').textContent = 'cat'\n\ndocument.querySelector('#animals').replaceChildren(row)", js(card)),
    order('Copy the template and show the copy.', 'Find, copy, fill, show.', [
      ["const template = document.querySelector('#row')", 'First you need the template.'],
      ['const row = template.content.firstElementChild.cloneNode(true)', 'Then you copy the row inside it.'],
      ["row.querySelector('.name').textContent = 'Tofu'", 'The copy is filled before anybody sees it.'],
      ["document.querySelector('#animals').append(row)", 'At the end, the copy goes into the page.'] ], js(card)),
    write('Write `makeRow(animal)`. It copies the template, fills in the name and the kind, and gives back the row. The last line shows all animals.', { ...js(card), start: "const animals = [\n  { name: 'Hazel', kind: 'dog' },\n  { name: 'Tofu', kind: 'rabbit' },\n]\nconst template = document.querySelector('#row')\n\nfunction makeRow(animal) {\n  \n}\n\ndocument.querySelector('#animals').replaceChildren(...animals.map(makeRow))", solution: fromTemplate, hint: 'Copy `template.content.firstElementChild`, fill `.name` and `.tag`, and do not forget `return`.', done: 'One function makes a row, and one line draws the list. Your to-do app has the same two parts.', checks: [
      check('A row for each animal', 'There should be two rows with the names Hazel and Tofu. Each row needs a copy of its own, and `return row` at the end.', "return $$('#animals li .name').map((n) => text(n)).join() === 'Hazel,Tofu'", swap(fromTemplate, ['  return row\n', ''])),
      check('The kind is there', 'The element with the class `tag` should show `dog` and `rabbit`.', "return $$('#animals li .tag').map((n) => text(n)).join() === 'dog,rabbit'", swap(fromTemplate, ["  row.querySelector('.tag').textContent = animal.kind\n", ''])),
      check('Text stays text', 'We called `makeRow` with the name `<i>Zoe</i>`, and it became HTML. Use `textContent`.', "const row = makeRow({ name: '<i>Zoe</i>', kind: 'cat' }); return row.querySelector('.name').textContent === '<i>Zoe</i>' && !row.querySelector('i')", swap(fromTemplate, [".textContent = animal.name", ".innerHTML = animal.name"]))], mistakes: [
      [/cloneNode\(\s*\)/, 'Without `true`, only the outer element is copied, and it is empty inside. Write `cloneNode(true)`.', swap(fromTemplate, ['cloneNode(true)', 'cloneNode()'])],
      [/firstElementChild(?!\s*\.\s*cloneNode)/, 'You use the row in the template itself, so there is only one. Copy it with `.cloneNode(true)`.', swap(fromTemplate, ['.cloneNode(true)', ''])] ] }) ] },

  { id: 'javascript-23', title: 'Events', summary: 'Clicks, typing, and one listener for all', lang: 'web', steps: [
    read('Wait for a click', 'A page tells you when something happens. This is called an **event**. `addEventListener` takes the name of the event and a function, and the browser calls that function each time.\n\nPress Run, and click the button in the page.', "const button = document.querySelector('#more')\nconst count = document.querySelector('#count')\nlet bowls = 0\n\nbutton.addEventListener('click', () => {\n  bowls += 1\n  count.textContent = bowls\n})", js(bowls)),
    says('The button is clicked twice. What does it say?', files({ 'index.html': '<button>Feed</button>', 'script.js': "const button = document.querySelector('button')\nlet times = 0\nbutton.addEventListener('click', () => {\n  times += 1\n  button.textContent = `Fed ${times}`\n})" }), [
      ['Fed 2', 'Right. `times` lives outside the function, so it remembers the first click.'],
      ['Fed 1', 'That would happen if `let times = 0` stood inside the function. Then each click would begin at 0 again.'],
      ['Feed', 'The function runs on every click, and it changes the text.'] ], { probe: "await click('button'); await click('button'); return text('button')" }),
    fix('The note should appear after a click on `Start again`. It appears at once, and a click does nothing. Repair it.', { ...js(bowls), start: "function clear() {\n  document.querySelector('#count').textContent = 'No bowls'\n}\n\ndocument.querySelector('#reset').addEventListener('click', clear())", solution: "function clear() {\n  document.querySelector('#count').textContent = 'No bowls'\n}\n\ndocument.querySelector('#reset').addEventListener('click', clear)", hint: 'Do you hand over the function, or do you run it?', done: '`clear` hands the function to the browser. `clear()` runs it at once and hands over its answer, which is `undefined`.', checks: [
      check('Nothing happens before the click', 'When the page opens, the number should still be 0. Remove the round brackets after `clear`.', "return text('#count') === '0'", "document.querySelector('#count').textContent = 'No bowls'"),
      check('A click shows the note', 'After a click on `Start again`, it should say `No bowls`.', "await click('#reset'); return text('#count') === 'No bowls'", "function clear() {\n  document.querySelector('#count').textContent = 'No bowls'\n}")] }),
    write('Make both buttons work. `One more` adds 1 to the number in `#count`, and `Start again` sets it back to 0.', { ...js(bowls), start: "const count = document.querySelector('#count')\nlet bowls = 0\n", solution: counter, hint: 'Each button gets its own `addEventListener`. Change `bowls`, then show it in `count`.', done: 'Both functions use the same `bowls`. That one value is the truth, and the page only shows it.', checks: [
      check('It counts', 'After three clicks on `One more`, the page should show 3.', "for (let i = 0; i < 3; i++) await click('#more'); return text('#count') === '3'", swap(counter, ['bowls += 1', 'bowls = 1'])),
      check('It starts again', 'After two clicks and then `Start again`, the page should show 0.', "await click('#more'); await click('#more'); await click('#reset'); return text('#count') === '0'", counter.slice(0, counter.indexOf("document.querySelector('#reset')"))),
      check('It counts from 0 again', 'After `Start again`, the next click should show 1. Set the value `bowls` back too, not only the text.', "await click('#more'); await click('#more'); await click('#reset'); await click('#more'); return text('#count') === '1'", swap(counter, ['  bowls = 0\n  count.textContent = bowls', '  count.textContent = 0']))] }),
    read('What happened, and where?', 'The browser hands your function an **event object**. `event.target` is the element where it happened.\n\nFor a text field, the event `input` comes after every change, and `target.value` is the text in the field. `keydown` tells you about a key: `event.key` is `Enter`, `Escape` or a letter.', "const echo = document.querySelector('#echo')\n\ndocument.querySelector('#search').addEventListener('input', (event) => {\n  const typed = event.target.value.trim()\n  echo.textContent = typed === '' ? '' : `You look for ${typed}`\n})", js(search)),
    read('One listener for a whole list', 'An event travels up from the element to its parents. So one listener on the **list** hears the clicks of all buttons inside, also of rows that are added later. This is called **delegation**.\n\nA button can have parts inside, and then `event.target` is that part. `closest(\'button\')` goes up to the button. When there is none, it gives `null`.', "document.querySelector('#tasks').addEventListener('click', (event) => {\n  const button = event.target.closest('button')\n  if (!button) return\n\n  const row = button.closest('li')\n  row.classList.add('done')\n})", js(duty)),
    ask('Someone clicks on an empty part of the list, next to a button. What is `event.target.closest(\'button\')`?', [
      ['`null`', 'Right. Neither the clicked element nor its parents are a button. That is why `if (!button) return` is needed.'],
      ['The nearest button on the screen', '`closest` only goes **up** through the parents. It does not look at neighbors.'],
      ['The first button of the list', 'That would be `querySelector`, which looks down into an element.'] ]),
    write('One listener on `#tasks` should do all the work. A click on `Done` removes that row, and `#status` says which task it was: `Done: Walk Moose`.', { ...js(duty), start: "const tasks = document.querySelector('#tasks')\nconst status = document.querySelector('#status')\n", solution: dutyCode, hint: 'Find the button with `closest`, then its row with `closest(\'li\')`. The words are in the `<span>` of the row. `row.remove()` takes the row away.', done: 'Three rows or three hundred: one listener is enough.', checks: [
      check('The row goes away', 'After a click on the second `Done`, that row should be gone, and the other two should stay.', "await click($$('#tasks button b')[1]); return $$('#tasks li').map((l) => l.dataset.id).join() === 't1,t3'", swap(dutyCode, ['  row.remove()\n', ''])),
      check('It says what was done', 'After a click in the row of Moose, `#status` should say `Done: Walk Moose`.', "await click($$('#tasks button')[0]); return text('#status') === 'Done: Walk Moose'", swap(dutyCode, ["Done: ", ""])),
      check('A click next to the button does nothing', 'We clicked on the text of a task, and something happened. Stop when `closest(\'button\')` gives `null`.', "await click($('#tasks span')); return $$('#tasks li').length === 3 && text('#status') === 'Nothing done yet'", "const tasks = document.querySelector('#tasks')\ntasks.addEventListener('click', (event) => {\n  const row = event.target.closest('li')\n  document.querySelector('#status').textContent = `Done: ${row.querySelector('span').textContent}`\n  row.remove()\n})"),
      check('New rows work, too', 'We added a row after your script had run, and its button did nothing. Put the listener on the list, not on each button.', "$('#tasks').insertAdjacentHTML('beforeend', '<li data-id=\"t9\"><span>Buy hay</span> <button>Done</button></li>'); await click($$('#tasks button').at(-1)); return text('#status') === 'Done: Buy hay' && $$('#tasks li').length === 3", "for (const button of document.querySelectorAll('#tasks button')) {\n  button.addEventListener('click', () => {\n    const row = button.closest('li')\n    document.querySelector('#status').textContent = `Done: ${row.querySelector('span').textContent}`\n    row.remove()\n  })\n}")], mistakes: [
      [/event\.target\.(parentElement|remove)/, 'A click lands on the innermost element, here the `<b>` inside the button. Go up with `closest(\'button\')` and `closest(\'li\')`.', swap(dutyCode, ["event.target.closest('button')", "event.target"], ["button.closest('li')", "event.target.parentElement"])] ] }) ] },

  { id: 'javascript-24', title: 'Forms', summary: 'Read, check and answer', lang: 'web', steps: [
    read('A form sends itself away', 'Listen to `submit` on the **form**, not to `click` on the button. Then the Enter key works as well.\n\nA browser would now send the form and load a new page. `event.preventDefault()` stops that, so your script can do the work.\n\n`form.elements.person` is the field with `name="person"`, and `.value` is its text.', "const form = document.querySelector('#signup')\nconst answer = document.querySelector('#answer')\n\nform.addEventListener('submit', (event) => {\n  event.preventDefault()\n  answer.textContent = `Hello, ${form.elements.person.value}`\n})", js(signup)),
    ask('What happens when `event.preventDefault()` is missing?', [
      ['The browser loads a new page, and your answer is gone at once', 'Right. Your code may even run, but the page is replaced a moment later. In this practice space, the preview tells you about it.'],
      ['JavaScript stops with an error', 'There is no error, and that makes it hard to find.'],
      ['The form is sent twice', 'It is sent once, by the browser. That one time is enough to lose the page.'] ]),
    read('Each field has its own kind of value', 'A text field, a number field and a date field all give **text** in `.value`. A date looks like `2026-03-05`, and an empty field gives an empty text.\n\nA checkbox is different: `.checked` is true or false.\n\n`form.reset()` empties the whole form, and `field.focus()` puts the cursor into a field.', "const form = document.querySelector('#gift')\nconst thanks = document.querySelector('#thanks')\n\nform.addEventListener('submit', (event) => {\n  event.preventDefault()\n  const { amount, monthly } = form.elements\n  const kind = typeof amount.value\n  thanks.textContent = `${kind}: ${amount.value}, ${monthly.checked}`\n  form.reset()\n})", js(gift)),
    gap('Say thank you, and empty the form.', "const form = document.querySelector('#signup')\n\nform.addEventListener('___', (event) => {\n  event.preventDefault()\n  const { person } = form.elements\n  document.querySelector('#answer').textContent = `Thank you, ${person.___}`\n  form.___()\n})", 'Try it in the page: type a name and press Enter.', [
      [['submit', 'It covers the button and the Enter key.'], ['click', 'A form also hears clicks on its fields, so this would answer too early.'], ['send', 'There is no such event, so nothing would ever happen.']],
      [['value', 'It holds what the person typed.'], ['textContent', 'A field has no text inside its tags. What people type is in `value`.'], ['checked', 'That is for checkboxes.']],
      [['reset', 'It empties all fields.'], ['clear', 'Forms have no `clear`, so the script would stop with an error.'], ['remove', 'That takes the whole form off the page.']] ], js(signup)),
    write('Check the name before you answer.\n\nWhen it is empty or has only spaces, `#error` says `Please write your name.` and the cursor goes into the field. Otherwise, `#answer` says `Welcome, Ines.`, `#error` is empty, and the form is reset.', { ...js(signup), start: "const form = document.querySelector('#signup')\nconst error = document.querySelector('#error')\nconst answer = document.querySelector('#answer')\n", solution: signupCode, hint: 'Trim the value first. When it is empty: show the error, focus the field, and `return`.', done: 'A good message says what to do, and the cursor is already in the right place.', checks: [
      check('It welcomes people by name', 'After Ines signs up, `#answer` should say `Welcome, Ines.` Check that `preventDefault` is called.', "await type(field('Your name'), 'Ines'); await click(button('Sign up')); return text('#answer') === 'Welcome, Ines.' && leaves().length === 0", swap(signupCode, ['  event.preventDefault()\n', ''])),
      check('Spaces are no name', 'With only spaces in the field, `#error` should say `Please write your name.`, and there should be no welcome.', "await type(field('Your name'), '   '); await press('Enter'); return text('#error') === 'Please write your name.' && text('#answer') === ''", swap(signupCode, ['.trim()', ''])),
      check('The cursor goes into the field', 'After the error, the field for the name should have the focus: `form.elements.person.focus()`.', "await click(button('Sign up')); return document.activeElement === field('Your name')", swap(signupCode, ['    form.elements.person.focus()\n', ''])),
      check('The error goes away', 'After a correct name, `#error` should be empty again.', "await click(button('Sign up')); await type(field('Your name'), 'Ines'); await press('Enter'); return text('#error') === '' && text('#answer') === 'Welcome, Ines.'", swap(signupCode, ["  error.textContent = ''\n", ''])),
      check('The form is empty afterwards', 'After signing up, the fields should be empty. Call `form.reset()`.', "await type(field('Your name'), 'Kenji'); await press('Enter'); return field('Your name').value === ''", swap(signupCode, ['  form.reset()\n', ''])),
      check('A click into the field is not an answer', 'We only clicked into the empty field, and your script answered already. Listen to `submit`, not to `click`.', "await click(field('Your name')); return text('#error') === '' && text('#answer') === ''", swap(signupCode, ["'submit'", "'click'"]))] }),
    read('The browser can check, too', 'HTML has its own checks: `required`, `type="email"`, `min`, `maxlength`. The browser then shows a message and does not send the form.\n\nUse them, but do not rely on them alone. `required` accepts a field with only spaces. And whoever runs the server must check everything again, because people can send data without your page.', files({ 'index.html': '<h1>Book a visit</h1>\n<form>\n  <label>Your email <input name="email" type="email" required></label>\n  <button>Book</button>\n</form>\n<p id="note"></p>', 'script.js': "const form = document.querySelector('form')\nform.addEventListener('submit', (event) => {\n  event.preventDefault()\n  document.querySelector('#note').textContent = 'The browser is happy.'\n})" }), { page: look }),
    write('Answer the donation form. For `20` with the box checked: `Thank you for 20 euros, every month.` Without the check: `..., once.`\n\nWhen the amount is not a number, or below 1, `#error` says `Please give a number from 1.`', { ...js(gift), start: "const form = document.querySelector('#gift')\nconst error = document.querySelector('#error')\nconst thanks = document.querySelector('#thanks')\n", solution: giftCode, hint: 'Turn the value into a number, check it with `Number.isNaN` and `< 1`, and read `monthly.checked`.', done: 'An empty field gives `Number(\'\')`, which is 0. Your check for `< 1` catches that, too.', checks: [
      check('A gift for one time', 'For 20 without the check, it should say `Thank you for 20 euros, once.`', "await type(field('Euros'), '20'); await press('Enter'); return text('#thanks') === 'Thank you for 20 euros, once.'", swap(giftCode, ["form.elements.monthly.checked ? 'every month' : 'once'", "'every month'"])),
      check('A gift for every month', 'With the box checked, it should say `every month`. A checkbox has `checked`, not `value`.', "await type(field('Euros'), '5'); await click(field('Every month')); await click(button('Give')); return text('#thanks') === 'Thank you for 5 euros, every month.'", swap(giftCode, ["form.elements.monthly.checked ? 'every month' : 'once'", "'once'"])),
      check('Words are refused', 'For the amount `twenty`, `#error` should say `Please give a number from 1.`', "await type(field('Euros'), 'twenty'); await press('Enter'); return text('#error') === 'Please give a number from 1.' && text('#thanks') === ''", swap(giftCode, ['Number.isNaN(amount) || ', ''])),
      check('Nothing and 0 are refused', 'An empty field and 0 should both give the error.', "await press('Enter', field('Euros')); const a = text('#error'); await type(field('Euros'), '0'); await press('Enter'); return a === 'Please give a number from 1.' && text('#thanks') === ''", swap(giftCode, [' || amount < 1', '']))], mistakes: [
      [/=\s*form\.elements\.amount\.value\s*\n[\s\S]*Number\.isNaN\(\s*amount\s*\)/, '`Number.isNaN` is only true for `NaN` itself, not for a text. Turn the value into a number first: `Number(...)`.', swap(giftCode, ['Number(form.elements.amount.value)', 'form.elements.amount.value'])] ] }) ] },

  { id: 'javascript-25', title: 'State first, then draw', summary: 'One truth, one function that shows it', lang: 'web', steps: [
    read('The page is only a picture', 'In small scripts, you change the page here and there. In an app, this soon goes wrong: the number says 3, but the list has 4 rows.\n\nBetter: keep the truth in **data**, called the **state**. One function, `draw`, builds the page from it. Every event does the same two things: change the state, then call `draw()`.', `let animals = ['Olive', 'Moose']
const list = document.querySelector('#list')
const left = document.querySelector('#left')

function draw() {
  list.replaceChildren(...animals.map((name) => {
    const row = document.createElement('li')
    row.textContent = name
    return row
  }))
  left.textContent = \`\${animals.length} animals\`
}

draw()
animals = [...animals, 'Tofu']
draw()`, js(lunch)),
    ask('A click should mark an animal as fed. What does the event do in this way of working?', [
      ['It changes the data and calls `draw()`', 'Right. `draw` then takes care of the row, the number, and everything else that depends on it.'],
      ['It changes the row and the number on the page', 'Then the data still says "hungry", and the next drawing brings the old picture back.'],
      ['It reads the page to find out what is true', 'The page is only a picture. When texts or layout change, such code breaks.'] ]),
    write('`makeRow` is ready. Write `draw()`: it shows a row for each animal in `#list`, and `#left` says how many are not fed yet: `2 still hungry`. Then call it.', { ...js(lunch), start: `${lunchDraw}\n`, solution: `${lunchDraw}\n${lunchCode}`, hint: '`list.replaceChildren(...animals.map(makeRow))` shows the rows. Count with `filter` and `length`.', done: 'The number is worked out from the data every time, so it can never be wrong.', checks: [
      check('A row for each animal', 'When the page opens, the list should show Olive, Moose and Tofu. Did you call `draw()`?', "return $$('#list li span').map((s) => text(s)).join() === 'Olive,Moose,Tofu'", `${lunchDraw}\n${swap(lunchCode, ['\ndraw()', ''])}`),
      check('The number of hungry animals', 'Two animals have `fed: false`, so `#left` should say `2 still hungry`.', "return text('#left') === '2 still hungry'", `${lunchDraw}\n${swap(lunchCode, ['!a.fed', 'a.fed'])}`),
      check('It can draw again', 'We changed the data and called `draw()` again. The page should show only the new data, without the old rows.', "animals = [{ id: 9, name: 'Hazel', fed: false }]; draw(); return $$('#list li').length === 1 && text('#left') === '1 still hungry'", `${lunchDraw}\n${swap(lunchCode, ['list.replaceChildren(', 'list.append('])}`)] }),
    write('Now the clicks. One listener on `#list` finds the button, and turns `fed` around for the animal with that id. Change the state with `map` and a copy, then draw.\n\nThe id in `dataset` is text, but the ids in the data are numbers.', { ...js(lunch), start: `${lunchDraw}\n${lunchCode}\n\n`, solution: `${lunchDraw}\n${lunchCode}\n\n${lunchClick}`, hint: '`const id = Number(button.dataset.id)`, then `animals = animals.map(...)` with `{ ...a, fed: !a.fed }`.', done: 'The button, the line through the name and the number all changed, and you wrote no extra line for them. `draw` did it.', checks: [
      check('A click feeds an animal', 'After a click on `Fed` in the row of Olive, the page should say `1 still hungry`.', "await click($$('#list button')[0]); return text('#left') === '1 still hungry'", `${lunchDraw}\n${lunchCode}\n\n${swap(lunchClick, ['  draw()\n', ''])}`),
      check('Only one animal changes', 'A click on Tofu should change Tofu, and nobody else.', "await click($$('#list button')[2]); return animals.map((a) => a.fed).join() === 'false,true,true'", `${lunchDraw}\n${lunchCode}\n\n${swap(lunchClick, ['(a.id === id ? { ...a, fed: !a.fed } : a)', '({ ...a, fed: !a.fed })'])}`),
      check('A second click takes it back', 'The button of Moose says `Undo`. After a click, there should be 3 hungry animals.', "await click($$('#list button')[1]); return text('#left') === '3 still hungry'", `${lunchDraw}\n${lunchCode}\n\n${swap(lunchClick, ['!a.fed', 'true'])}`)], mistakes: [
      [/id\s*=\s*\w+\.dataset\.id\b/, 'The id from `dataset` is the text `1`, and the data has the number 1. With `===`, they are never equal. Use `Number(...)`.', `${lunchDraw}\n${lunchCode}\n\n${swap(lunchClick, ['Number(button.dataset.id)', 'button.dataset.id'])}`] ] }),
    read('A choice is state, too', 'Which filter is chosen? Which row is being edited? Such things also belong in a variable. The buttons then only **show** the choice.\n\n`setAttribute` writes any attribute of an element. `aria-pressed="true"` tells a screen reader that a button is switched on. The CSS here uses the same attribute for the color.', `${filterStart}
function draw() {
  const shown = animals.filter((a) => kind === 'all' || a.kind === kind)
  list.replaceChildren(...shown.map(makeRow))
  none.hidden = shown.length > 0
}

kind = 'cat'
draw()
const cats = document.querySelector('[data-kind="cat"]')
cats.setAttribute('aria-pressed', true)`, js(rooms)),
    write('Make the filters work. A click on a button sets `kind` to its `data-kind` and draws again.\n\n`draw()` shows the animals that fit, shows `#none` only when there are none, and sets `aria-pressed` on every button: `true` for the chosen one, `false` for the others.', { ...js(rooms), start: `${filterStart}\n`, solution: `${filterStart}\n${filterCode}`, hint: '`filters.children` holds the three buttons. In `draw`, go through them and compare `button.dataset.kind` with `kind`.', done: 'Data, choice, one drawing function: this is the heart of every app, and also of React.', checks: [
      check('All animals at the start', 'When the page opens, all three animals should be there, and `Nobody here.` should be hidden.', "return $$('#list li').length === 3 && !visible('#none')", `${filterStart}\n${swap(filterCode, ['\n\ndraw()', ''])}`),
      check('A click filters', 'After a click on `Cats`, the list should show Olive and Juniper.', "await click(button('Cats')); return $$('#list li').map((l) => text(l)).join() === 'Olive,Juniper'", `${filterStart}\n${swap(filterCode, ['  kind = button.dataset.kind\n', ''])}`),
      check('And back to all', 'After `Dogs` and then `All`, all three animals should be back.', "await click(button('Dogs')); await click(button('All')); return $$('#list li').length === 3", `${filterStart}\n${swap(filterCode, ['if (!button) return', "if (!button || button.dataset.kind === 'all') return"])}`),
      check('The chosen button is marked', 'After a click on `Dogs`, only that button should have `aria-pressed` set to `true`, and the others to `false`.', "await click(button('Dogs')); return $$('#filters button').map((b) => b.getAttribute('aria-pressed')).join() === 'false,false,true'", `${filterStart}\n${swap(filterCode, ["button.dataset.kind === kind", "button.dataset.kind === 'all'"])}`),
      check('An empty result says so', 'We removed the dog from the data and chose `Dogs`. Then `Nobody here.` should be visible.', "animals.splice(1, 1); await click(button('Dogs')); return visible('#none')", `${filterStart}\n${swap(filterCode, ['shown.length > 0', 'true'])}`)] }),
    says('What does the page show?', files({ 'index.html': '<p id="total"></p>\n<p id="list"></p>', 'script.js': "let names = ['Olive', 'Moose']\n\nfunction draw() {\n  document.querySelector('#total').textContent = names.length\n  document.querySelector('#list').textContent = names.join(' and ')\n}\n\ndraw()\nnames = names.filter((n) => n !== 'Moose')" }), [
      ['2, Olive and Moose', 'Right. The state changed after the last `draw()`, so the page still shows the old picture. Forgetting to draw is the usual mistake in this way of working.'],
      ['1, Olive', 'It would, with one more `draw()` at the end. A change of the data alone does not change the page.'],
      ['2, Olive', 'Both parts are drawn together, so they always fit each other.'] ]) ] },
] }
