import { chain } from '../../../src/content/chain.ts'
import { ask, check, css, files, fix, gap, html, order, read, says, script, write } from '../../../src/content/make.ts'
import type { Course } from '../../../src/content/types.ts'

/** Only for tests: every kind of step for web pages. */
const page = html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Morrow Bakery</title>
  <link rel="stylesheet" href="style.css">
  <script src="script.js" defer></script>
</head>
<body>
  <main>
    <h1>Morrow Bakery</h1>
    <p class="lead">Fresh bread from half past six.</p>
    <ul class="menu">
      <li>Croissant <b>2.40</b></li>
      <li>Banana bread <b>3.10</b></li>
      <li>Ham sandwich <b>5.80</b></li>
    </ul>
    <button id="open">Are you open?</button>
    <p id="answer" role="status"></p>
  </main>
</body>
</html>`)
const base = css(`body { margin: 0; font-family: system-ui, sans-serif; color: #2b2118; }
main { padding: 20px; }
.menu { padding: 0; list-style: none; }`)

const course: Course = {
  id: 'web-sample', title: 'Sample: web pages', blurb: 'A short course that tries every kind of step.', outcomes: ['Try every step'], lang: 'web', dbs: {},
  units: [{ title: 'Pages', lessons: [
    { id: 'web-sample-1', title: 'A page for a bakery', summary: 'Tags, styles and scripts', steps: [
      read('A page is made of elements', 'Most elements have an opening tag, some content, and a closing tag. `<h1>` is the main heading and `<p>` is a paragraph.\n\nChange the text and press Run.', `<h1>Morrow Bakery</h1>
<p>Fresh bread from <strong>half past six</strong>.</p>
<img src="images/9.webp" alt="Two croissants" width="280">`),
      ask('Which element is right for the main heading of a page?', [['`<h1>`', 'Right. A page has one main heading, and screen readers use it to say what the page is about.'], ['`<p class="big">`', 'It could look the same, but a screen reader would read it as a normal paragraph.'], ['`<title>`', 'That names the browser tab. It does not appear on the page itself.']]),
      says('What does a visitor see?', `<p>Bread <!-- and cake --></p>
<p hidden>Closed today</p>
<p>Tea</p>`, [['Bread, Tea', 'Right. Comments and hidden elements do not show.'], ['Bread, Closed today, Tea', 'The word `hidden` in a tag takes the element away for everybody.'], ['Bread and cake, Tea', 'Everything between `<!--` and `-->` is a comment for the people who write the page.']]),
      says('How wide is the picture box on the page, in pixels?', files({ 'index.html': '<div class="box">Menu</div>', 'style.css': '.box { box-sizing: border-box; width: 200px; padding: 20px; background: #f6ead8; }' }), [['200', 'Right. With `border-box`, the padding is part of the width.'], ['240', 'That is the width without `box-sizing: border-box`, where the padding is added outside.'], ['160', 'That is the room left for the text inside.']], { probe: "return box('.box').width" }),
      gap('Finish the picture of the bakery.', '<img ___="images/9.webp" ___="Two golden croissants">', 'A browser shows the text of `alt` when the picture does not load, and screen readers say it.', [
        [['src', 'Right. It says where the picture is.'], ['href', 'That is for links. A picture uses `src`.']],
        [['alt', 'Right. It describes the picture in words.'], ['title', 'That shows a small note under the mouse. It does not stand in for the picture.']]]),
      order('Put the list together.', 'The list items sit inside the list, and each one is closed before the next.', [['<ul>', 'The list opens first.'], ['  <li>Croissant</li>', 'The croissant comes first.'], ['  <li>Banana bread</li>', 'The banana bread comes second.'], ['</ul>', 'The list closes last.']]),
      write('Add a level two heading that says `Opening hours`, and a paragraph with `Every day until 6`.', { start: '<h1>Morrow Bakery</h1>\n', solution: '<h1>Morrow Bakery</h1>\n<h2>Opening hours</h2>\n<p>Every day until 6</p>', hint: 'A heading of level two is `<h2>`.', done: 'Headings give the page an outline, like the chapters of a book.',
        checks: [check('A heading of level two', 'The page needs an `<h2>` with the words Opening hours.', "return $$('h2').length === 1 && text('h2') === 'Opening hours'", '<h1>Morrow Bakery</h1>\n<h3>Opening hours</h3>\n<p>Every day until 6</p>'), check('A paragraph with the hours', 'Put `Every day until 6` into a `<p>` of its own.', "return $$('p').some((p) => text(p) === 'Every day until 6')", '<h1>Morrow Bakery</h1>\n<h2>Opening hours</h2>\nEvery day until 6')],
        mistakes: [[/<h2>[^<]*<h2>/, 'The second `<h2>` should be `</h2>`, with a slash. Without it, the heading never ends.', '<h1>Morrow Bakery</h1>\n<h2>Opening hours<h2>\n<p>Every day until 6</p>']] }),
      write('Make the menu a grid with two columns on a computer, and one column at 600 pixels or less. Leave a gap of 16 pixels.', { page: `${page}\n${script('')}`, start: base, file: 'style.css', solution: css(`body { margin: 0; font-family: system-ui, sans-serif; color: #2b2118; }
main { padding: 20px; }
.menu { padding: 0; list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
@media (max-width: 600px) { .menu { grid-template-columns: 1fr; } }`), hint: 'Write `display: grid` first. The rule for phones goes into `@media (max-width: 600px) { ... }`.', done: 'One style sheet, two layouts. The browser switches as soon as the window is narrow.',
        checks: [check('Two columns on a computer', 'At 1280 pixels, the first two dishes should stand side by side.', "const [a, b, c] = $$('.menu li').map(box); return a.top === b.top && b.left > a.left && c.top > a.top", css('.menu { display: grid; gap: 16px; }')),
          check('One column on a phone', 'At 375 pixels, the dishes should stand below each other. Put that rule after the others, inside `@media (max-width: 600px)`.', "await phone(); const [a, b] = $$('.menu li').map(box); return b.top > a.top && a.left === b.left", css('.menu { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }')),
          check('A gap of 16 pixels', 'The space between the dishes comes from `gap: 16px`.', "const [a, b] = $$('.menu li').map(box); return Math.round(b.left - a.right) === 16", css('.menu { display: grid; grid-template-columns: 1fr 1fr; }\n@media (max-width: 600px) { .menu { grid-template-columns: 1fr; } }'))],
        mistakes: [[/min-width:\s*600/, '`min-width` means this wide or wider. For small screens, use `max-width`.', css('.menu { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }\n@media (min-width: 600px) { .menu { grid-template-columns: 1fr; } }')]] }),
      fix('The button should show `Yes, until 6.` on the page, but a click does nothing. Repair the script.', { page: `${page}\n${base}`, file: 'script.js', start: script(`const button = document.querySelector('open')
button.addEventListener('click', () => {
  document.querySelector('#answer').textContent = 'Yes, until 6.'
})`), solution: script(`const button = document.querySelector('#open')
button.addEventListener('click', () => {
  document.querySelector('#answer').textContent = 'Yes, until 6.'
})`), hint: 'Compare the two selectors. One of them has a sign in front.', done: 'A `#` means an id, a dot means a class, and a plain word means a tag name.',
        checks: [check('A click shows the answer', 'After a click on the button, the paragraph `#answer` should say `Yes, until 6.`', "await click(button('Are you open?')); return text('#answer') === 'Yes, until 6.'", script("document.querySelector('#open').addEventListener('click', () => {})"))],
        mistakes: [[/querySelector\(['"]open['"]\)/, 'Without a sign in front, `open` means an element called `<open>`. An id needs `#open`.', script("const button = document.querySelector('open')\nbutton.addEventListener('click', () => {})")]] }),
    ] },
    { id: 'web-sample-build', title: 'Build a landing page', summary: 'One page, three files', project: true, file: 'bakery.html', built: 'landing page', proof: { has: 'Order for tomorrow' }, steps: chain(page.replace('<h1>', '<!-- next part -->\n    <h1>').replace(/ {4}<h1>[\s\S]*<\/p>\n/, ''), [
      { t: 'build', q: 'Give the page a header with the name of the bakery and a picture.\n\nUse a `<header>` with an `<h1>`, and an `<img>` with `images/9.webp` and a description.', start: '', file: 'index.html', hint: 'A header is `<header>...</header>`, with the heading and the picture inside.', done: 'The page has a name and a face.',
        solution: `<header>
  <h1>Morrow Bakery</h1>
  <img src="images/9.webp" alt="Two golden croissants under falling sugar">
</header>`,
        checks: [check('The name in a main heading', 'The header needs an `<h1>` with Morrow Bakery.', "return text('header h1') === 'Morrow Bakery'", '<header>\n  <p>Morrow Bakery</p>\n  <img src="images/9.webp" alt="Croissants">\n</header>'), check('A picture that loads, with a description', 'Check the address `images/9.webp`, and describe the picture in `alt`.', "const i = $('header img'); await until(() => i.complete); return i.naturalWidth > 0 && i.alt.length > 3", '<header>\n  <h1>Morrow Bakery</h1>\n  <img src="images/9.webp">\n</header>')] },
      { t: 'build', q: 'Add a form to order for tomorrow, inside a section.\n\nIt has the heading `Order for tomorrow`, a field labelled `Your name`, a button `Order`, and an empty paragraph with the id `thanks`.', start: '', file: 'index.html', hint: 'Wrap the text and the `<input>` in a `<label>`, so they belong together.', done: 'People can type now. Nothing happens on a click yet: that is the last step.',
        solution: `<section>
  <h2>Order for tomorrow</h2>
  <form>
    <label>Your name <input name="name" required></label>
    <button>Order</button>
  </form>
  <p id="thanks" role="status"></p>
</section>`,
        checks: [check('A heading', 'The section needs an `<h2>` with Order for tomorrow.', "return text('section h2') === 'Order for tomorrow'", '<section>\n  <form><label>Your name <input name="name"></label><button>Order</button></form>\n  <p id="thanks"></p>\n</section>'), check('A field with a label', 'Put the words `Your name` and the `<input>` into the same `<label>`.', "await type(field('Your name'), 'Ada'); return $('input').value === 'Ada'", '<section>\n  <h2>Order for tomorrow</h2>\n  <form>Your name <input name="name"><button>Order</button></form>\n  <p id="thanks"></p>\n</section>'), check('A button', 'The form needs a `<button>` that says Order.', "return !!button('Order')", '<section>\n  <h2>Order for tomorrow</h2>\n  <form><label>Your name <input name="name"></label></form>\n  <p id="thanks"></p>\n</section>')] },
      { t: 'build', q: 'Style the page. Center everything in a box of at most 640 pixels, and let pictures shrink with the screen.', start: css('main, header {\n  \n}\n'), hint: '`margin: 0 auto` centers a box that has a `max-width`. Pictures need `max-width: 100%`.', done: 'It fits a phone and a wide screen now.',
        solution: css(`body { margin: 0; font-family: system-ui, sans-serif; color: #2b2118; background: #fffaf2; }
main, header { max-width: 640px; margin: 0 auto; padding: 16px; }
img { max-width: 100%; border-radius: 12px; }
.menu { padding: 0; list-style: none; }
.menu li { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #ead9c0; }
button { padding: 10px 18px; border: 0; border-radius: 8px; background: #7a3e12; color: white; font: inherit; }`),
        checks: [check('A box of at most 640 pixels, in the middle', 'On a wide screen, `main` should have the same space on both sides, and be about 640 pixels wide.', "const b = box('main'); return b.width <= 680 && Math.abs(b.left - (document.documentElement.clientWidth - b.right)) < 2", css('main, header { max-width: 640px; }\nimg { max-width: 100%; }')), check('Nothing is too wide on a phone', 'At 375 pixels, a picture is wider than the screen. Give pictures `max-width: 100%`.', "await phone(); await until(() => $$('img').every((i) => i.complete)); return fits()", css('main, header { max-width: 640px; margin: 0 auto; }\nimg { width: 500px; }'))] },
      { t: 'build', q: 'Make the form answer. When somebody orders, show `Thank you, Ada.` with their own name in `#thanks`, and empty the field.', start: script("const form = document.querySelector('form')\n\n"), hint: 'Listen for `submit`, call `event.preventDefault()`, and read `form.elements.name.value`.', done: 'A page that listens and answers.',
        solution: script(`const form = document.querySelector('form')
form.addEventListener('submit', (event) => {
  event.preventDefault()
  document.querySelector('#thanks').textContent = \`Thank you, \${form.elements.name.value}.\`
  form.reset()
})`),
        checks: [check('It thanks people by name', 'After an order from Ada, `#thanks` should say `Thank you, Ada.` Check that `preventDefault` is called, and that the name comes from the field.', "await type(field('Your name'), 'Ada'); await click(button('Order')); return text('#thanks') === 'Thank you, Ada.' && leaves().length === 0", script("document.querySelector('form').addEventListener('submit', () => {\n  document.querySelector('#thanks').textContent = 'Thank you, Ada.'\n})")), check('The field is empty again', 'Call `form.reset()` after you showed the message.', "await type(field('Your name'), 'Bo'); await press('Enter'); return $('input').value === '' && text('#thanks') === 'Thank you, Bo.'", script("const form = document.querySelector('form')\nform.addEventListener('submit', (event) => {\n  event.preventDefault()\n  document.querySelector('#thanks').textContent = `Thank you, ${form.elements.name.value}.`\n})"))] },
    ]) },
  ] }],
}
export default course
