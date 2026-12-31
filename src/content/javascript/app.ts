import { css, html } from '../make.ts'

/** The to-do app of the last lesson. HTML and CSS are given, and the learner writes the eleven parts of the script. */
export const appPage = `${html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>Daylist</title>
  <link rel="stylesheet" href="style.css">
  <script src="script.js" defer></script>
</head>
<body>
  <div class="app">
    <header>
      <h1>Daylist</h1>
      <p id="today"></p>
      <progress id="progress" max="1" value="0" aria-label="Finished tasks"></progress>
      <p id="summary"></p>
      <div id="filters" role="group" aria-label="Show tasks">
        <button data-view="all">All <span class="count"></span></button>
        <button data-view="open">Open <span class="count"></span></button>
        <button data-view="done">Done <span class="count"></span></button>
      </div>
    </header>

    <main>
      <form id="new" class="fields" aria-label="New task">
        <label class="words">New task
          <input name="text" maxlength="200" autocomplete="off" aria-describedby="new-error">
        </label>
        <label class="due-field">Due <input name="due" type="date"></label>
        <label class="high-field"><input name="high" type="checkbox"> High priority</label>
        <button class="main-button">Add</button>
        <p id="new-error" class="error"></p>
      </form>

      <p id="warning" class="error" role="alert"></p>
      <ul id="list" role="list" aria-label="Tasks"></ul>
      <p id="empty" hidden></p>
      <button id="clear" class="quiet" hidden>Delete finished tasks</button>
    </main>
  </div>

  <div id="toast" hidden>
    <span id="toast-text"></span>
    <button id="undo">Undo</button>
  </div>
  <p id="status" class="unseen" role="status"></p>

  <dialog id="editor" aria-labelledby="editor-title">
    <form class="fields">
      <h2 id="editor-title">Edit task</h2>
      <label class="words">Task
        <input name="text" maxlength="200" autocomplete="off" aria-describedby="edit-error">
      </label>
      <label class="due-field">Due <input name="due" type="date"></label>
      <label class="high-field"><input name="high" type="checkbox"> High priority</label>
      <p id="edit-error" class="error"></p>
      <button id="cancel" class="quiet" type="button">Cancel</button>
      <button class="main-button">Save</button>
    </form>
  </dialog>

  <template id="row">
    <li class="task">
      <label class="tick">
        <input type="checkbox">
        <span class="text"></span>
      </label>
      <p class="tags"><span class="tag high">High</span> <span class="tag due"></span></p>
      <button data-action="edit" title="Edit">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>
      </button>
      <button data-action="delete" title="Delete">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>
      </button>
    </li>
  </template>
</body>
</html>`)}
${css(`:root {
  color-scheme: light dark;
  --back: #eef0ec; --card: #ffffff; --ink: #1d2523; --soft: #56625e; --line: #d5dad4;
  --main: #14606b; --on-main: #ffffff; --tint: #dcebec; --alarm: #a8321c; --alarm-tint: #fbe6df;
}
@media (prefers-color-scheme: dark) {
  :root {
    --back: #121718; --card: #1c2325; --ink: #e9eeec; --soft: #a5b1ae; --line: #354043;
    --main: #7fd0da; --on-main: #0c2a2f; --tint: #21393d; --alarm: #ffab94; --alarm-tint: #43251d;
  }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; font: 16px/1.4 system-ui, sans-serif; color: var(--ink); background: var(--back); }
h1, h2, p { margin: 0; }
h1 { font-size: 26px; line-height: 1.2; letter-spacing: -0.02em; }
h2 { font-size: 20px; }
button, input { font: inherit; color: inherit; }
button { min-height: 44px; border: 0; border-radius: 8px; background: none; cursor: pointer; }
:focus-visible { outline: 3px solid var(--main); outline-offset: 2px; }
.unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

.app { display: grid; gap: 14px; max-width: 1040px; margin: 0 auto; padding: 16px 16px 96px; }
header { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; align-items: baseline; }
#today, #summary { color: var(--soft); }
#summary { font-size: 14px; }
progress { width: 100%; height: 8px; border: 0; border-radius: 4px; overflow: hidden; background: var(--line); appearance: none; }
progress::-webkit-progress-bar { background: var(--line); }
progress::-webkit-progress-value { background: var(--main); }
progress::-moz-progress-bar { background: var(--main); }
progress { grid-column: 1; align-self: center; }
#filters { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-top: 8px; padding: 4px; border-radius: 12px; background: var(--line); }
#filters button { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 40px; font-weight: 600; }
#filters button[aria-pressed="true"] { background: var(--card); color: var(--main); }
.count { font-weight: 400; font-variant-numeric: tabular-nums; }

main { min-width: 0; }
.fields { display: grid; grid-template-columns: 1fr auto; gap: 10px 12px; align-items: end; }
main .fields { padding: 14px; border-radius: 12px; background: var(--card); }
.fields label { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.fields .words { grid-column: 1 / -1; }
.fields input:not([type="checkbox"]) { width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid var(--soft); border-radius: 8px; background: var(--back); font-size: 16px; font-weight: 400; }
.fields input[aria-invalid="true"] { border-color: var(--alarm); }
.fields .high-field { display: flex; align-items: center; gap: 8px; min-height: 44px; }
input[type="checkbox"] { flex: none; width: 22px; height: 22px; margin: 0; accent-color: var(--main); }
.main-button { padding: 0 22px; background: var(--main); color: var(--on-main); font-weight: 600; }
main .fields .words { grid-column: 1; }
main .main-button { grid-area: 1 / 2; }
.quiet { padding: 0 14px; color: var(--main); font-weight: 600; }
.error { grid-column: 1 / -1; color: var(--alarm); font-weight: 600; }
.error:empty { display: none; }
#warning { padding: 10px 14px 0; }

#list { margin: 14px 0 0; padding: 0; list-style: none; border-radius: 12px; background: var(--card); overflow: hidden; }
.task { display: grid; grid-template-columns: 1fr auto auto; padding: 4px 6px 4px 14px; }
.task + .task { border-top: 1px solid var(--line); }
.tick { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 6px 0; cursor: pointer; }
.text { min-width: 0; overflow-wrap: anywhere; }
.tags { grid-row: 2; display: flex; flex-wrap: wrap; gap: 6px; margin: -4px 0 8px 34px; }
.tags:not(:has(.tag:not([hidden]))) { display: none; }
.tag { padding: 1px 8px; border-radius: 6px; background: var(--tint); font-size: 13px; }
.tag.high, .tag.late { background: var(--alarm-tint); color: var(--alarm); font-weight: 600; }
.task button { display: grid; place-items: center; width: 44px; color: var(--soft); }
.task svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.done .text { color: var(--soft); text-decoration: line-through; }
#empty { margin-top: 14px; padding: 28px 16px; border: 1px dashed var(--soft); border-radius: 12px; color: var(--soft); text-align: center; }
#clear { margin-top: 6px; }

#toast { position: fixed; right: 16px; bottom: 16px; left: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; max-width: 460px; margin: 0 auto; padding: 6px 8px 6px 16px; border-radius: 12px; background: var(--ink); color: var(--back); }
#toast-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#toast button { padding: 0 14px; font-weight: 700; text-decoration: underline; }
#toast button:focus-visible { outline-color: currentColor; outline-offset: -3px; }
dialog { width: min(480px, calc(100% - 32px)); padding: 18px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); color: var(--ink); }
dialog::backdrop { background: rgb(0 0 0 / 0.5); }
dialog h2 { grid-column: 1 / -1; }
dialog .quiet { justify-self: start; }

@media (hover: hover) {
  .task button:hover, .quiet:hover { background: var(--tint); color: var(--main); }
  .main-button:hover { filter: brightness(1.12); }
}
@media (min-width: 860px) {
  .app { grid-template-columns: 220px 1fr; gap: 32px; padding-top: 32px; }
  header { grid-template-columns: 1fr; align-content: start; gap: 6px; }
  #today { margin-bottom: 12px; }
  #filters { grid-template-columns: 1fr; margin-top: 14px; padding: 0; background: none; }
  #filters button { justify-content: space-between; padding: 0 12px; }
  #filters button:hover { background: var(--line); }
  #filters button[aria-pressed="true"] { background: var(--card); }
  main .fields { grid-template-columns: 1fr auto auto auto; }
  main .main-button { grid-area: auto; }
  .task { grid-template-columns: 1fr auto auto auto; align-items: center; }
  .tags { grid-row: auto; margin: 0 8px 0 12px; flex-wrap: nowrap; white-space: nowrap; }
}`)}`

export const store = `const KEY = 'daylist'

function load() {
  const text = localStorage.getItem(KEY) ?? '[]'
  try {
    return JSON.parse(text).filter((t) =>
      t?.id && typeof t.text === 'string' && typeof t.due === 'string')
  } catch {
    localStorage.setItem(\`\${KEY}-broken\`, text)
    return []
  }
}

let todos = load()

function save() {
  const warning = document.querySelector('#warning')
  try {
    localStorage.setItem(KEY, JSON.stringify(todos))
    warning.textContent = ''
  } catch {
    warning.textContent = 'This browser cannot save your tasks.'
  }
}`

export const dayGiven = `// Turns a date into text such as 2026-03-05.
function dayText(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return \`\${date.getFullYear()}-\${month}-\${day}\`
}`
export const due = `function dueLabel(due, today = dayText(new Date())) {
  if (due === '') return ''
  if (due === today) return 'Today'

  const next = new Date(\`\${today}T00:00\`)
  next.setDate(next.getDate() + 1)
  if (due === dayText(next)) return 'Tomorrow'

  const day = new Date(\`\${due}T00:00\`).toLocaleDateString('en', {
    weekday: 'short', month: 'short', day: 'numeric',
  })
  return due < today ? \`Overdue: \${day}\` : day
}`

export const row = `const template = document.querySelector('#row')

function makeRow(todo) {
  const row = template.content.firstElementChild.cloneNode(true)
  row.dataset.id = todo.id
  row.classList.toggle('done', todo.done)
  row.querySelector('.text').textContent = todo.text

  const box = row.querySelector('input')
  box.id = \`tick-\${todo.id}\`
  box.checked = todo.done

  row.querySelector('.high').hidden = !todo.high
  const label = row.querySelector('.due')
  label.textContent = dueLabel(todo.due)
  label.hidden = todo.due === '' || todo.done
  label.classList.toggle('late', label.textContent.startsWith('Overdue'))

  for (const button of row.querySelectorAll('button')) {
    button.id = \`\${button.dataset.action}-\${todo.id}\`
    button.setAttribute('aria-label', \`\${button.title}: \${todo.text}\`)
  }
  return row
}`

export const numbersGiven = `// The three ways to look at the list, and the one that is chosen.
const views = {
  all: () => true,
  open: (t) => !t.done,
  done: (t) => t.done,
}
let view = 'all'
const filters = document.querySelector('#filters')

function showDay() {
  const how = { weekday: 'long', month: 'long', day: 'numeric' }
  const today = new Date().toLocaleDateString('en', how)
  document.querySelector('#today').textContent = today
}
showDay()`
export const numbers = `function drawNumbers() {
  for (const button of filters.children) {
    const name = button.dataset.view
    const count = todos.filter(views[name]).length
    button.querySelector('.count').textContent = count
    button.setAttribute('aria-pressed', name === view)
  }

  const done = todos.filter(views.done).length
  document.querySelector('#summary').textContent =
    \`\${done} of \${todos.length} done\`
  document.querySelector('#progress').value = done / (todos.length || 1)
  document.querySelector('#clear').hidden = done === 0
}

drawNumbers()`

export const listGiven = `const list = document.querySelector('#list')
const chosen = () => filters.querySelector('[aria-pressed="true"]')

// New rows would lose the focus. This puts it back, or close to its old place.
function keepFocus(work) {
  const { id } = document.activeElement
  const rows = [...list.children]
  const at = rows.findIndex((row) => row.contains(document.activeElement))
  work()
  if (at < 0) return
  const near = list.children[at] ?? list.lastElementChild
  const next = document.getElementById(id)
    ?? near?.querySelector('input')
    ?? chosen()
  next.focus()
}`
export const drawing = `function byPlan(a, b) {
  return a.done - b.done
    || (a.due || '9999').localeCompare(b.due || '9999')
    || b.high - a.high
    || a.created - b.created
}

function draw() {
  drawNumbers()
  const shown = todos.filter(views[view]).toSorted(byPlan)
  keepFocus(() => list.replaceChildren(...shown.map(makeRow)))

  const empty = document.querySelector('#empty')
  empty.hidden = shown.length > 0
  empty.textContent = view === 'done'
    ? 'Nothing is finished yet.'
    : 'Nothing to do. Add a task above.'
}

draw()`

export const addGiven = `// Every change goes through here: new state, saved, drawn.
function update(next) {
  todos = next
  save()
  draw()
}

// Tells people who use a screen reader what happened.
function say(message) {
  document.querySelector('#status').textContent = message
}`
export const adding = `function readTask(form) {
  const { text, due, high } = form.elements
  const words = text.value.trim()
  const missing = words === ''

  form.querySelector('.error').textContent = missing
    ? 'Write what you want to do.' : ''
  text.setAttribute('aria-invalid', missing)
  if (missing) {
    text.focus()
    return null
  }
  return { text: words, due: due.value, high: high.checked }
}

const newForm = document.querySelector('#new')
newForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const task = readTask(newForm)
  if (!task) return

  if (view === 'done') view = 'all'
  const id = crypto.randomUUID()
  update([...todos, { id, ...task, done: false, created: Date.now() }])
  newForm.reset()
  newForm.elements.text.focus()
  say(\`Added: \${task.text}\`)
})`

export const ticking = `list.addEventListener('change', (event) => {
  const { id } = event.target.closest('.task').dataset
  const done = event.target.checked
  update(todos.map((t) => (t.id === id ? { ...t, done } : t)))

  const left = todos.filter(views.open).length
  say(left === 0 ? 'Everything is done' : \`\${left} still open\`)
})`

export const removing = `const toast = document.querySelector('#toast')
let removed = []
let timer

function hideLater() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (toast.contains(document.activeElement)) hideLater()
    else toast.hidden = true
  }, 10000)
}

function remove(gone) {
  removed = gone
  update(todos.filter((t) => !gone.includes(t)))

  const what = gone.length === 1 ? gone[0].text : \`\${gone.length} tasks\`
  document.querySelector('#toast-text').textContent = \`Deleted: \${what}\`
  toast.hidden = false
  say(\`Deleted: \${what}. You can undo this.\`)
  hideLater()
}

function undo() {
  update([...todos, ...removed])
  toast.hidden = true
  say('The task is back')
  const box = document.getElementById(\`tick-\${removed[0].id}\`) ?? chosen()
  box.focus()
}

list.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action="delete"]')
  if (!button) return
  const { id } = button.closest('.task').dataset
  remove(todos.filter((t) => t.id === id))
})
document.querySelector('#undo').addEventListener('click', undo)`

export const clearing = `document.querySelector('#clear').addEventListener('click', () => {
  remove(todos.filter(views.done))
  chosen().focus()
})

document.addEventListener('keydown', (event) => {
  const typing = event.target.matches('input:not([type="checkbox"])')
  const wanted = (event.ctrlKey || event.metaKey) && event.key === 'z'
  if (!wanted || typing || toast.hidden) return
  event.preventDefault()
  undo()
})`

export const editing = `const editor = document.querySelector('#editor')
const editForm = editor.querySelector('form')
let editing = null

list.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action="edit"]')
  if (!button) return
  editing = button.closest('.task').dataset.id
  const todo = todos.find((t) => t.id === editing)

  const { text, due, high } = editForm.elements
  text.value = todo.text
  due.value = todo.due
  high.checked = todo.high
  editForm.querySelector('.error').textContent = ''
  text.setAttribute('aria-invalid', false)
  editor.showModal()
})

editForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const task = readTask(editForm)
  if (!task) return
  editor.close()
  update(todos.map((t) => (t.id === editing ? { ...t, ...task } : t)))
  say(\`Saved: \${task.text}\`)
})
document.querySelector('#cancel').addEventListener('click', () => {
  editor.close()
})`

export const viewing = `filters.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  view = button.dataset.view
  draw()
})

// Another tab changed the list.
addEventListener('storage', (event) => {
  if (event.key !== KEY) return
  todos = load()
  draw()
})
// Maybe a new day began while nobody looked at the page.
document.addEventListener('visibilitychange', () => {
  showDay()
  draw()
})`
