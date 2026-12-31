import { ask, check, css, fix, html, write } from '../make.ts'
import type { Lesson } from '../types.ts'
import { only } from './probes.ts'

const file = 'style.css'
const boats = html(`<h2>On the water</h2>
<div class="boats">
  <article>
    <img src="images/jetty.webp" width="1100" height="826"
      alt="A wooden jetty on a still blue lake">
    <h3>The jetty</h3>
    <p>Swim from June to September.</p>
  </article>
  <article>
    <img src="images/rowan.webp" width="600" height="900"
      alt="A cabin with a tall glass front">
    <h3>Rowan</h3>
    <p>Two minutes from the shore.</p>
  </article>
  <article>
    <img src="images/forest.webp" width="800" height="533"
      alt="A sandy path through a forest in evening sun">
    <h3>The lake path</h3>
    <p>Around the water in two hours.</p>
  </article>
</div>`)
const top = html(`<header class="top">
  <a class="logo" href="#">Quillmere Cabins</a>
  <nav>
    <a href="#cabins">Cabins</a>
    <a href="#prices">Prices</a>
    <a href="#route">Getting here</a>
    <a href="#dates">Ask for dates</a>
  </nav>
</header>`)
const notice = html(`<main>
  <div class="notice">
    <h2>The road is closed on 3 May</h2>
    <p>Our car takes the forest road. Plan 20 more minutes.</p>
    <a href="#route">See the way</a>
  </div>
</main>`)
const fields = (a: string, b: string, button: string) => `<h2>Rent a second boat</h2>\n<form>\n${a}\n${b}\n${button}\n</form>`
const good = ['  <label for="day">Day</label>\n  <input id="day" name="day" type="date" required>', '  <label for="phone">Phone</label>\n  <input id="phone" name="phone" type="tel" autocomplete="tel" required>', '  <button>Rent the boat</button>']
const topCss = 'body {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n\n'

export const project: Lesson = { id: 'html-css-project', title: 'A week at Quillmere', summary: 'Seven tasks with little help', project: true, steps: [
  write('Mira gives you this note for the page about rules in the cabins:\n\n"Title: House rules. Then a part called Arrival with a list: Check in from 3 pm, Check out until 11 am. Then a part called At night with one sentence: Please be quiet after 10 pm. The words `after 10 pm` are important."\n\nWrite the HTML, with everything in one main part.', { solution: '<main>\n  <h1>House rules</h1>\n  <h2>Arrival</h2>\n  <ul>\n    <li>Check in from 3 pm</li>\n    <li>Check out until 11 am</li>\n  </ul>\n  <h2>At night</h2>\n  <p>Please be quiet <strong>after 10 pm</strong>.</p>\n</main>', hint: 'One `<h1>`, two `<h2>`, a list, and a paragraph with a `<strong>` in it.', done: 'From a note to a page with a clear outline.',
    checks: [
      check('One main part with the title', 'The page needs one `<main>`, and in it an `<h1>` that says `House rules`.', only('main h1', 'House rules'), '<h1>House rules</h1>\n<h2>Arrival</h2>\n<ul><li>Check in from 3 pm</li><li>Check out until 11 am</li></ul>\n<h2>At night</h2>\n<p>Please be quiet <strong>after 10 pm</strong>.</p>'),
      check('Two parts below it', '`Arrival` and `At night` are headings of level two.', "return $$('main h2').map((e) => text(e)).join() === 'Arrival,At night'", '<main>\n<h1>House rules</h1>\n<h3>Arrival</h3>\n<ul><li>Check in from 3 pm</li><li>Check out until 11 am</li></ul>\n<h3>At night</h3>\n<p>Please be quiet <strong>after 10 pm</strong>.</p>\n</main>'),
      check('A list with two entries', 'The two times belong in a list, each in its own `<li>`, with the words from the note.', "return $$('main ul > li, main ol > li').map((e) => text(e).replace(/\\.$/, '')).join() === 'Check in from 3 pm,Check out until 11 am'", '<main>\n<h1>House rules</h1>\n<h2>Arrival</h2>\n<p>Check in from 3 pm</p><p>Check out until 11 am</p>\n<h2>At night</h2>\n<p>Please be quiet <strong>after 10 pm</strong>.</p>\n</main>'),
      check('The sentence with its important words', 'Write `Please be quiet after 10 pm.` as a paragraph, with `<strong>` around `after 10 pm`.', "return $$('main p').some((p) => text(p) === 'Please be quiet after 10 pm.' && $$('strong', p).length === 1 && /^after 10 pm\\.?$/.test(text($('strong', p))))", '<main>\n<h1>House rules</h1>\n<h2>Arrival</h2>\n<ul><li>Check in from 3 pm</li><li>Check out until 11 am</li></ul>\n<h2>At night</h2>\n<p>Please be quiet after 10 pm.</p>\n</main>')] }),
  fix('Guests complain about this form: "I do not know what to type", "My phone shows letters when I need numbers" and "I sent it without a date". Repair it.\n\nThe two fields are called `Day` and `Phone`. Both are required, and the browser may fill in the phone number.', { start: fields('  <input name="day" placeholder="Day">', '  <input name="phone" placeholder="Phone">', '  <button>Rent the boat</button>'), solution: fields(good[0], good[1], good[2]), hint: 'Labels, the right `type`, `required`, and `autocomplete="tel"`.', done: 'Every complaint was about a missing word in the HTML. No design could have solved them.',
    checks: [
      check('Both fields have a label', 'A placeholder is not a label. Connect a `<label>` with each field, with the words `Day` and `Phone`.', "return field('Day').name === 'day' && field('Phone').name === 'phone'", fields('  Day <input name="day" type="date" required>', '  Phone <input name="phone" type="tel" autocomplete="tel" required>', good[2])),
      check('The right types', 'The day needs `type="date"`, the phone number `type="tel"`.', "return field('Day').type === 'date' && field('Phone').type === 'tel'", fields(good[0], good[1].replace('type="tel"', 'type="number"'), good[2])),
      check('Nothing is sent when a field is empty', 'Both fields need `required`.', "return field('Day').required && field('Phone').required", fields(good[0].replace(' required', ''), good[1], good[2])),
      check('The browser can fill in the number', 'Add `autocomplete="tel"` to the phone field.', "return field('Phone').autocomplete === 'tel'", fields(good[0], good[1].replace(' autocomplete="tel"', ''), good[2]))] }),
  write('This header is a mess. On a computer, the name stands on the left and the menu on the right, level with each other. The links have `16px` between them. On a phone, nothing may be wider than the screen, so the links continue on the next line.', { page: top, file, start: topCss + '.top {\n  padding: 12px 20px;\n}\n', solution: topCss + '.top, nav {\n  display: flex;\n  flex-wrap: wrap;\n}\n\n.top {\n  justify-content: space-between;\n  align-items: center;\n  gap: 8px 24px;\n  padding: 12px 20px;\n}\n\nnav {\n  gap: 8px 16px;\n}', hint: 'Two flex containers: the header and the menu. Both may wrap.', done: 'No media query was needed. The words decide when a new line is necessary.',
    checks: [
      check('Name left, menu right', 'On a computer, both stand in one row, with the free space between them.', "const a = box('.logo'), b = box('nav'); return Math.round(a.left) === 20 && b.right > 1200 && b.left > a.right + 100 && Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 3", topCss + '.top { padding: 12px 20px; }\nnav { display: flex; flex-wrap: wrap; gap: 16px; }'),
      check('16 pixels between the links', 'Make the `nav` a flex container with a `gap`.', "const [a, b] = $$('nav a').map(box); return Math.round(b.left - a.right) === 16", topCss + '.top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; padding: 12px 20px; }'),
      check('It fits a phone', 'At 375 pixels, all links should be visible, and no words should be broken. Use `flex-wrap: wrap` on both containers.', "await phone(); return fits() && $$('nav a').every((a) => box(a).right <= 375 && box(a).height < 30)", topCss + '.top { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; }\nnav { display: flex; gap: 16px; }')] }),
  write('Show these three things as a tidy grid. A column is at least `15rem` wide, and there are as many as fit. The gap is `20px`. All photos have the shape `4 / 3`, fill their column, and are not stretched.', { page: boats, file, start: 'body {\n  margin: 0;\n  padding: 20px;\n  font-family: system-ui, sans-serif;\n}\n', solution: 'body {\n  margin: 0;\n  padding: 20px;\n  font-family: system-ui, sans-serif;\n}\n\n.boats {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));\n  gap: 20px;\n}\n\nimg {\n  display: block;\n  width: 100%;\n  height: auto;\n  aspect-ratio: 4 / 3;\n  object-fit: cover;\n}', hint: 'One rule for the grid and one for the photos. You wrote both before.', done: 'This is the pattern for products, teams, news and cabins.',
    checks: [
      check('Three columns on a computer', 'At 1280 pixels, all three stand side by side.', "return new Set($$('article').map((a) => Math.round(box(a).left))).size === 3", '.boats {\n  gap: 20px;\n}\nimg { display: block; width: 100%; height: auto; }'),
      check('Two on a tablet, one on a phone', 'Use `repeat(auto-fit, minmax(15rem, 1fr))`. At 600 pixels two columns fit, and at 375 one.', "const n = () => new Set($$('article').map((a) => Math.round(box(a).left))).size; await width(600); const two = n(); await phone(); return two === 2 && n() === 1 && fits()", '.boats {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 20px;\n}\nimg { display: block; width: 100%; height: auto; }'),
      check('A gap of 20 pixels', 'Use `gap: 20px` on the grid.', "const [a, b] = $$('article').map(box); return Math.round(b.left - a.right) === 20", '.boats {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));\n}\nimg { display: block; width: 100%; height: auto; }'),
      check('Photos of the same shape, not stretched', 'The photos need `width: 100%`, `height: auto`, `aspect-ratio: 4 / 3` and `object-fit: cover`.', "return $$('img').every((i) => { const b = box(i); return Math.abs(b.width - box(i.parentElement).width) < 1 && Math.abs(b.width / b.height - 4 / 3) < .02 && style(i, 'object-fit') === 'cover' })", '.boats {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));\n  gap: 20px;\n}\nimg { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; }')] }),
  ask('Tomas writes: "I changed the color of the prices to `crimson`, but the page still shows them green. The file is saved, and I loaded the page again." What do you do first?', [
    ['Inspect a price in the developer tools, and see if his line is there and crossed out', 'Right. If it is crossed out, a stronger rule wins. If it is missing, the selector or the file is wrong. You know within a minute.'],
    ['Add `!important` to his line', 'It may hide the problem for today. You would still not know why the green won.'],
    ['Change the green everywhere in the file to `crimson`', 'The green is the color of the company. Buttons and links would change as well.'],
    ['Ask him to use another browser', 'All browsers follow the same rules about which style wins.'] ]),
  fix('This notice has three problems. In dark mode it cannot be read. On a phone it is wider than the screen. And its link ignores the color `--accent`. Repair all three in the CSS.', { page: notice, file, start: ':root {\n  color-scheme: light dark;\n  --text: light-dark(#18231d, #e7eee9);\n  --surface: light-dark(#e6f0ea, #19231d);\n  --accent: light-dark(#1d6246, #8ed4b0);\n}\n\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n\n.notice {\n  width: 600px;\n  padding: 20px;\n  color: var(--text);\n  background: #e6f0ea;\n}\n\n.notice a {\n  color: inherit;\n}\n\na {\n  color: var(--accent);\n}', solution: ':root {\n  color-scheme: light dark;\n  --text: light-dark(#18231d, #e7eee9);\n  --surface: light-dark(#e6f0ea, #19231d);\n  --accent: light-dark(#1d6246, #8ed4b0);\n}\n\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n\n.notice {\n  max-width: 600px;\n  padding: 20px;\n  color: var(--text);\n  background: var(--surface);\n}\n\na {\n  color: var(--accent);\n}', hint: 'Look for a fixed color, a fixed width, and two rules for the same link.', done: 'Three small mistakes that you will meet again and again: fixed colors, fixed widths, and selectors that are too strong.',
    checks: [
      check('Readable in dark mode', 'The background of the notice is a fixed pale color. Use `var(--surface)`.', "document.documentElement.style.colorScheme = 'dark'; return contrast('.notice p') >= 4.5", ':root {\n  color-scheme: light dark;\n  --text: light-dark(#18231d, #e7eee9);\n  --accent: light-dark(#1d6246, #8ed4b0);\n}\n.notice { max-width: 600px; color: var(--text); background: #e6f0ea; }\na { color: var(--accent); }'),
      check('It fits a phone', 'A fixed `width` cannot get narrower. Use `max-width: 600px`.', 'await phone(); return fits()', ':root {\n  color-scheme: light dark;\n  --text: light-dark(#18231d, #e7eee9);\n  --surface: light-dark(#e6f0ea, #19231d);\n  --accent: light-dark(#1d6246, #8ed4b0);\n}\n.notice { width: 600px; color: var(--text); background: var(--surface); }\na { color: var(--accent); }'),
      check('The link has the accent color', '`.notice a` is stronger than `a`. Remove it, or use `var(--accent)` there.', "document.documentElement.style.setProperty('--accent', 'rgb(1, 2, 3)'); return style('.notice a', 'color') === 'rgb(1, 2, 3)'", ':root {\n  color-scheme: light dark;\n  --text: light-dark(#18231d, #e7eee9);\n  --surface: light-dark(#e6f0ea, #19231d);\n  --accent: light-dark(#1d6246, #8ed4b0);\n}\n.notice { max-width: 600px; color: var(--text); background: var(--surface); }\n.notice a { color: inherit; }\na { color: var(--accent); }')] }),
  write('One more thing for the notice: a badge that says `New` in its upper right corner, `10px` from both edges. Write the HTML and the CSS. In the HTML, the badge is a `<span class="badge">` inside the box.', { start: html('<div class="notice">\n  <h2>The road is closed on 3 May</h2>\n  <p>Plan 20 more minutes.</p>\n</div>') + '\n' + css('.notice {\n  max-width: 480px;\n  padding: 20px;\n  background: #e6f0ea;\n}\n'), solution: html('<div class="notice">\n  <h2>The road is closed on 3 May</h2>\n  <p>Plan 20 more minutes.</p>\n  <span class="badge">New</span>\n</div>') + '\n' + css('.notice {\n  position: relative;\n  max-width: 480px;\n  padding: 20px;\n  background: #e6f0ea;\n}\n\n.badge {\n  position: absolute;\n  top: 10px;\n  right: 10px;\n  padding: 2px 10px;\n  color: white;\n  background: #1d6246;\n}'), hint: 'The box needs `position: relative`, the badge `position: absolute`.', done: 'You worked in two files, as in a real project. You are ready for the landing page.',
    checks: [
      check('The badge is there', 'Add `<span class="badge">New</span>` inside the `<div class="notice">`.', only('.notice .badge', 'New'), html('<div class="notice">\n  <h2>The road is closed on 3 May</h2>\n  <p>Plan 20 more minutes.</p>\n</div>\n<span class="badge">New</span>') + '\n' + css('.notice { max-width: 480px; padding: 20px; background: #e6f0ea; }')),
      check('It sits in the corner', 'The badge should be 10 pixels from the top and the right edge of the box. Without `position: relative` on `.notice`, it is measured from the page.', "const n = box('.notice'), b = box('.badge'); return Math.round(b.top - n.top) === 10 && Math.round(n.right - b.right) === 10", html('<div class="notice">\n  <h2>The road is closed on 3 May</h2>\n  <p>Plan 20 more minutes.</p>\n  <span class="badge">New</span>\n</div>') + '\n' + css('.notice { max-width: 480px; padding: 20px; background: #e6f0ea; }\n.badge { position: absolute; top: 10px; right: 10px; }'))] }),
] }
