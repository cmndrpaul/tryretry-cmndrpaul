import { chain } from '../../../src/content/chain.ts'
import { makeDb } from '../../../src/content/db.ts'
import { check, css, html, read, script, write } from '../../../src/content/make.ts'
import type { Course } from '../../../src/content/types.ts'

/** Only for tests: one course with a database, a server and a website, as a capstone needs it. */
const rooms = makeDb({ rooms: { cols: ['id', 'name', 'seats'], types: ['int PRIMARY KEY', 'text NOT NULL', 'int NOT NULL'], rows: [[1, 'Birch', 4], [2, 'Maple', 10]] } })
const page = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Rooms</title>
  <link rel="stylesheet" href="style.css">
  <script src="script.js" defer></script>
</head>
<body>
  <h1>Rooms</h1>
  <ul id="rooms"></ul>
</body>
</html>`

const course: Course = {
  id: 'mixed-sample', title: 'Sample: three languages', blurb: 'A database, a server and a website.', outcomes: ['Try every step'], lang: 'api', dbs: { main: rooms },
  units: [{ title: 'Rooms', lessons: [
    { id: 'mixed-sample-1', title: 'Switch', summary: 'Each step in its own language', steps: [
      read('First, plain SQL', 'The table holds two rooms.', 'SELECT name, seats FROM rooms ORDER BY id', { lang: 'postgres' }),
      write('Show the names of all rooms with more than 5 seats.', { lang: 'postgres', solution: 'SELECT name FROM rooms WHERE seats > 5', hint: 'Use `WHERE`.', done: 'Only Maple is large enough.', mistakes: [[/seats\s*<\s*5/i, 'This finds the small rooms. Turn the sign around.', 'SELECT name FROM rooms WHERE seats < 5']] }),
      write('Print the number of seats in both rooms together: 4 and 10.', { lang: 'js', solution: 'console.log(4 + 10)', hint: 'Use `+`.', done: 'Fourteen people can meet at once.' }),
      write('Answer `GET /rooms` with the names of all rooms, sorted by name.', { requests: ['GET /rooms'], start: "import { Hono } from 'hono'\n\nconst app = new Hono()\n\nexport default app", solution: "import { Hono } from 'hono'\n\nconst app = new Hono()\napp.get('/rooms', async (c) => c.json((await db.query('SELECT name FROM rooms ORDER BY name')).rows))\n\nexport default app", hint: 'Use `db.query`.', done: 'The same table, now for everybody.' }),
    ] },
    { id: 'mixed-sample-db', title: 'Build the database', summary: 'One table', lang: 'postgres', project: true, file: 'rooms.sql', built: 'room database', steps: chain('', [
      { t: 'build', q: 'Create a table `bookings` with an `id` as the key and a `guest` that is required.', start: '', solution: 'CREATE TABLE bookings (id int PRIMARY KEY, guest text NOT NULL);', hint: 'Use `PRIMARY KEY` and `NOT NULL`.', done: 'A place for every booking.', checks: [check('It refuses a booking without a guest', 'The column `guest` needs `NOT NULL`.', 'INSERT INTO bookings (id) VALUES (1)', 'CREATE TABLE bookings (id int PRIMARY KEY, guest text);', '23502')] },
    ]) },
    { id: 'mixed-sample-web', title: 'Build the website', summary: 'It asks the server', lang: 'web', project: true, file: 'rooms.html', built: 'room website', proof: { has: 'Maple' }, steps: chain(`${html(page)}\n${css('body { font-family: system-ui, sans-serif; padding: 16px; }')}`, [
      { t: 'build', q: 'Fetch `/rooms`, and add one list item with the name of each room.', server: "export default () => Response.json([{ name: 'Birch' }, { name: 'Maple' }])", start: '', file: 'script.js', hint: 'Use `fetch` and then `json()`.', done: 'The website and the server work together.',
        solution: script(`fetch('/rooms').then((r) => r.json()).then((rooms) => {
  for (const room of rooms) {
    const item = document.createElement('li')
    item.textContent = room.name
    document.querySelector('#rooms').append(item)
  }
})`),
        checks: [check('Two rooms in the list', 'The list should have one item for each room of the answer.', "return $$('#rooms li').map((l) => text(l)).join() === 'Birch,Maple'", script("fetch('/rooms')"))] },
    ]) },
  ] }],
}
export default course
