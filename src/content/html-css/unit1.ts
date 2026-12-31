import { ask, check, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { only } from './probes.ts'

const page = (head: string, body = '  <h1>Quillmere Cabins</h1>') => `<!DOCTYPE html>
<html lang="en">
<head>
${head}
</head>
<body>
${body}
</body>
</html>`
const charset = '  <meta charset="utf-8">', viewport = '  <meta name="viewport" content="width=device-width, initial-scale=1">'

export const unit1: Unit = { title: 'Your first page', lessons: [
  { id: 'html-css-1', title: 'What a page is made of', summary: 'Tags, elements and nesting', steps: [
    read('A web page is text with labels', 'You work for Quillmere Cabins, four wooden cabins by a lake. They need a website, and you will build it.\n\nA page is a text file in a language called **HTML**. Labels in pointed brackets, the **tags**, say what each part is. `<h1>` starts the main heading, and `</h1>` ends it. `<p>` is a paragraph. Press Run.', '<h1>Quillmere Cabins</h1>\n<p>Four wooden cabins by a quiet lake.</p>'),
    ask('What is the difference between `<p>` and `</p>`?', [
      ['`<p>` opens a paragraph and `</p>` closes it', 'Right. Opening tag, text and closing tag together are called an **element**.'],
      ['`<p>` is a paragraph and `</p>` is an empty line', 'The slash means "the end of". A closing tag adds nothing of its own to the page.'],
      ['They mean the same, and you can use either', 'Two opening tags would start two paragraphs. Only the slash ends one.'] ]),
    gap('Complete the main heading and the paragraph.', '<___>Hazel</h1>\n<p>A cabin for two people.<___>', 'Each opening tag now has a closing tag with the same name.', [
      [['h1', 'It has the same name as the closing tag at the end of the line.'], ['/h1', 'The slash belongs in the closing tag. An element starts without it.'], ['p', 'The line ends with `</h1>`, so it must begin with the same name.']],
      [['/p', 'The slash closes the paragraph.'], ['p', 'Without the slash, this starts a second paragraph and does not end the first.'], ['/h1', 'The heading was already closed. This line opened a `<p>`.']] ]),
    read('Elements can hold elements', 'An element can sit inside another one. `<strong>` marks important words inside a paragraph, and browsers show them in bold.\n\nClose the inner element first, then the outer one, like a small box inside a larger box.', '<p>Dogs are <strong>always welcome</strong> in our cabins.</p>'),
    order('Build a paragraph with one important part inside.', 'The inner element opens last and closes first.', [
      ['<p>', 'The paragraph is the outer box, so it opens first.'],
      ['  Check in from 3 pm.', 'This sentence comes before the important part.'],
      ['  <strong>', 'The important part opens inside the paragraph.'],
      ['    Bring warm socks.', 'These are the important words.'],
      ['  </strong>', 'The inner element closes before the outer one.'],
      ['</p>', 'The outer box closes last.'] ]),
    write('Write a main heading that says `Rowan`, and below it a paragraph that says `A cabin for four people.`', { solution: '<h1>Rowan</h1>\n<p>A cabin for four people.</p>', hint: 'Two elements: one `<h1>` and one `<p>`. Each needs its closing tag.', done: 'Two elements, and it is already a page that every browser in the world can show.',
      checks: [
        check('A main heading that says Rowan', 'The word `Rowan` should stand between `<h1>` and `</h1>`.', only('h1', 'Rowan'), '<p>Rowan</p>\n<p>A cabin for four people.</p>'),
        check('A paragraph below it', 'The sentence `A cabin for four people.` needs its own `<p>` and `</p>`, after the heading.', "const p = $$('p').find((e) => text(e) === 'A cabin for four people.'); return !!p && box(p).top >= box('h1').bottom", '<h1>Rowan</h1>\nA cabin for four people.')],
      mistakes: [[/<h1>[^<]*<h1>/, 'The second `<h1>` needs a slash: `</h1>`. Without it, the heading never ends.', '<h1>Rowan<h1>\n<p>A cabin for four people.</p>']] }),
    read('Spaces, lines and notes', 'The browser turns several spaces or line breaks into **one space**. So you can arrange your code as you like, and only the tags decide what the page looks like.\n\nA note between `<!--` and `-->` is a **comment**. It stays in the file and does not show on the page.', '<!-- Ask Mira if the sauna is ready -->\n<p>Alder has\n   a   sauna.</p>'),
    says('What does a visitor see?', '<p>Open   all\nyear</p>\n<!-- <p>Closed in March</p> -->\n<p>Dogs welcome</p>', [
      ['Open all year, Dogs welcome', 'Right. The extra spaces shrink to one, and the comment does not show.'],
      ['Open all, year, Dogs welcome', 'A line break in the code is only a space on the page. A new line needs a new element.'],
      ['Open all year, Closed in March, Dogs welcome', 'Everything between `<!--` and `-->` is a note for people who read the code.'] ]),
    fix('Everything on this page is large and bold, and it should not be. Find the mistake and repair it.', { start: '<h1>Juniper<h1>\n<p>Closest to the water.</p>\n<p>Sleeps 3.</p>', solution: '<h1>Juniper</h1>\n<p>Closest to the water.</p>\n<p>Sleeps 3.</p>', hint: 'Look at the end of the first line and compare the two tags.', done: 'One missing slash changed the whole page, and the browser said nothing. Browsers show what they can and never complain, so you have to look.',
      checks: [check('Only the name is a heading', 'The heading should end right after `Juniper`, so that both paragraphs stand outside it.', "return $$('h1').length === 1 && text('h1') === 'Juniper' && $$('p').length === 2 && $$('h1 p').length === 0", '<h1>Juniper</h1>\n<h1>Closest to the water.</h1>\n<p>Sleeps 3.</p>')] }),
  ] },

  { id: 'html-css-2', title: 'Headings and lists', summary: 'Give a text an outline', steps: [
    read('Headings are an outline', '`<h1>` is the title of the page. `<h2>` starts a main part, and `<h3>` a smaller part inside it. They go down to `<h6>`.\n\nPeople who cannot see the screen use a **screen reader**, a program that reads pages aloud. Many of them jump from heading to heading to find their part. That only works if the levels are right.', '<h1>Quillmere Cabins</h1>\n<h2>The cabins</h2>\n<h3>Hazel</h3>\n<h3>Rowan</h3>\n<h2>Prices</h2>'),
    ask('A sentence in the middle of a text should be larger. A colleague uses `<h3>` for it. What goes wrong?', [
      ['Screen readers announce it as the start of a new part', 'Right. Choose a heading for its meaning. The size is a matter of style, and that comes later in this course.'],
      ['Nothing, headings are made for large text', 'Headings do look large, but their job is the outline. This one tells people about a part that does not exist.'],
      ['The browser shows an error', 'Browsers never complain about HTML. The page looks fine, so nobody notices the problem.'] ]),
    write('The page has a title. Add two main parts below it: a heading `Prices` with a paragraph `From £95 a night.`, and then a heading `Getting here` with a paragraph `Two hours by train.`', { start: '<h1>Quillmere Cabins</h1>\n', solution: '<h1>Quillmere Cabins</h1>\n<h2>Prices</h2>\n<p>From £95 a night.</p>\n<h2>Getting here</h2>\n<p>Two hours by train.</p>', hint: 'Main parts below the title have headings of level two.', done: 'A person with a screen reader now hears three headings and can jump straight to the prices.',
      checks: [
        check('Two headings of level two', 'The page needs `<h2>` elements with the words `Prices` and `Getting here`, in this order.', "return $$('h2').map((e) => text(e)).join() === 'Prices,Getting here'", '<h1>Quillmere Cabins</h1>\n<h3>Prices</h3>\n<p>From £95 a night.</p>\n<h3>Getting here</h3>\n<p>Two hours by train.</p>'),
        check('A paragraph below each heading', 'Each `<h2>` should be followed by its `<p>`, with exactly the words from the task.', "return $$('h2 + p').map((e) => text(e)).join() === 'From £95 a night.,Two hours by train.'", '<h1>Quillmere Cabins</h1>\n<h2>Prices</h2>\n<h2>Getting here</h2>\n<p>From £95 a night.</p>\n<p>Two hours by train.</p>')],
      mistakes: [[/<h1>\s*(Prices|Getting)/, 'A page has one `<h1>`, its title. The parts below it are `<h2>`.', '<h1>Quillmere Cabins</h1>\n<h1>Prices</h1>\n<p>From £95 a night.</p>\n<h1>Getting here</h1>\n<p>Two hours by train.</p>']] }),
    read('Two kinds of lists', '`<ul>` is a list where the order does not matter, shown with dots. `<ol>` is an ordered list, and the browser counts for you.\n\nEach entry is an `<li>`, a list item. Only `<li>` elements go directly inside a list.', '<h2>Included</h2>\n<ul>\n  <li>Firewood</li>\n  <li>A rowing boat</li>\n</ul>\n<h2>Light the stove</h2>\n<ol>\n  <li>Open the air vent.</li>\n  <li>Light the small wood first.</li>\n</ol>'),
    ask('You write down how to get from the station to the cabins. Which list fits?', [
      ['`<ol>`', 'Right. The steps have an order. If you add one in the middle, the numbers change by themselves.'],
      ['`<ul>`', 'That shows dots. People could not tell each other "I am at step 3".'],
      ['Paragraphs that start with 1., 2. and 3.', 'It looks similar, but nobody is told that it is a list, and you must count again after every change.'] ]),
    write('Write an ordered list with three steps:\n\n`Take the train to Quillmere.`, `Wait at the station for our car.` and `Walk the last five minutes.`', { solution: '<ol>\n  <li>Take the train to Quillmere.</li>\n  <li>Wait at the station for our car.</li>\n  <li>Walk the last five minutes.</li>\n</ol>', hint: 'One `<ol>` around three `<li>` elements.', done: 'The numbers come from the browser. You never type them.',
      checks: [
        check('An ordered list', 'Use one `<ol>` for the whole list.', "return $$('ol').length === 1", '<ul>\n  <li>Take the train to Quillmere.</li>\n  <li>Wait at the station for our car.</li>\n  <li>Walk the last five minutes.</li>\n</ul>'),
        check('Three steps in the right order', 'Put each step into its own `<li>` inside the list, with the words from the task.', "return $$('ol > li').map((e) => text(e)).join('|') === 'Take the train to Quillmere.|Wait at the station for our car.|Walk the last five minutes.'", '<ol>\n  <li>Take the train to Quillmere.</li>\n  <li>Walk the last five minutes.</li>\n  <li>Wait at the station for our car.</li>\n</ol>')],
      mistakes: [[/<li>\s*\d/, 'The browser adds the numbers. If you type them too, people see `1. 1.`', '<ol>\n  <li>1. Take the train to Quillmere.</li>\n  <li>2. Wait at the station for our car.</li>\n  <li>3. Walk the last five minutes.</li>\n</ol>']] }),
    fix('A screen reader announces a list with one item here, but there are three. Repair the list.', { start: '<h2>In every cabin</h2>\n<ul>\n  <li>A wood stove\n  Fast wifi\n  Towels</li>\n</ul>', solution: '<h2>In every cabin</h2>\n<ul>\n  <li>A wood stove</li>\n  <li>Fast wifi</li>\n  <li>Towels</li>\n</ul>', hint: 'Line breaks in the code do nothing. What makes a new entry?', done: 'Now it is announced as "list, three items". People know at once how long it is.',
      checks: [check('Three items', 'Each of the three things needs its own `<li>` and `</li>`.', "return $$('ul > li').map((e) => text(e)).join() === 'A wood stove,Fast wifi,Towels'", '<h2>In every cabin</h2>\n<ul>\n  <li>A wood stove</li>\n  <li>Fast wifi Towels</li>\n</ul>')],
      mistakes: [[/<br/, '`<br>` breaks the line, but it is still one item. Give each thing its own `<li>`.', '<h2>In every cabin</h2>\n<ul>\n  <li>A wood stove<br>\n  Fast wifi<br>\n  Towels</li>\n</ul>']] }),
  ] },

  { id: 'html-css-3', title: 'Links', summary: 'Lead people to the next page', steps: [
    read('A link needs an address', 'An `<a>` element is a link. The address goes into the opening tag: `href="..."`. Such an extra is called an **attribute**. It has a name, an equals sign, and a value in quotes.\n\nPress a link in the preview. It tells you where a real page would go.', '<p>The train runs every hour.\n<a href="https://trains.example/quillmere">See the timetable</a></p>'),
    gap('Link to the page with the prices.', '<a ___="prices.html">See all prices___', '`prices.html` is a file in the same folder, so the name alone is enough.', [
      [['href', 'It holds the address of the link.'], ['src', 'That is for things that are shown inside the page, such as pictures.'], ['link', 'There is no attribute with this name, so nothing would happen on a click.']],
      [['</a>', 'It ends the link. Text after it is normal text again.'], ['</href>', 'You close the element, not the attribute. The element is called `a`.'], ['<a>', 'Without the slash, a second link begins and the first one is not closed properly.']] ]),
    ask('Which text is best for a link to the prices?', [
      ['See all prices', 'Right. It makes sense alone. Screen readers can list all links of a page, without the text around them.'],
      ['Click here', 'In a list of links, "click here, click here, click here" tells nobody where they lead.'],
      ['https://quillmere.example/prices.html', 'A screen reader would read the address aloud, piece by piece. Use words.'] ]),
    write('Write a paragraph that says `Bring your own boat? See our map.` The words `See our map` are a link to `map.html`. The full stop comes after the link.', { solution: '<p>Bring your own boat? <a href="map.html">See our map</a>.</p>', hint: 'The `<a>` sits inside the `<p>`, around three words only.', done: 'The link is part of the sentence, and its words say where it goes.',
      checks: [
        check('The whole sentence in a paragraph', 'The paragraph should read `Bring your own boat? See our map.`', only('p', 'Bring your own boat? See our map.'), '<p>Bring your own boat?</p>\n<a href="map.html">See our map</a>.'),
        check('A link on three words', 'Only `See our map` belongs between `<a ...>` and `</a>`.', "return $$('p a').length === 1 && text('p a') === 'See our map'", '<p><a href="map.html">Bring your own boat? See our map.</a></p>'),
        check('It leads to map.html', 'The address belongs in `href="map.html"`.', "return $('a').getAttribute('href') === 'map.html'", '<p>Bring your own boat? <a href="map">See our map</a>.</p>')],
      mistakes: [[/<a\s+(src|link|url)=/, 'The attribute for the address of a link is called `href`.', '<p>Bring your own boat? <a src="map.html">See our map</a>.</p>']] }),
    read('Jump, mail and call', 'Give an element a name with `id`, and a link to `#` and that name jumps to it. Each `id` can be used once per page.\n\n`mailto:` opens the mail program. `tel:` calls the number on a phone. Write it with the country code and without spaces.', '<p><a href="#contact">How to reach us</a></p>\n<h2>The cabins</h2>\n<p>Four cabins stand between the trees.</p>\n<h2 id="contact">Contact</h2>\n<p><a href="mailto:stay@quillmere.example">Write to us</a> or\n<a href="tel:+441632960142">call 01632 960142</a>.</p>'),
    ask('Which link jumps to `<h2 id="prices">Prices</h2>` on the same page?', [
      ['`<a href="#prices">`', 'Right. The `#` means "the element with this id on this page".'],
      ['`<a href="prices">`', 'Without `#`, the browser looks for another page called prices.'],
      ['`<a id="prices">`', 'That gives the link itself a name. Without `href`, it leads nowhere.'],
      ['`<a href="#Prices">`', 'Capital letters count. `Prices` and `prices` are two different names.'] ]),
    write('Below the title, add a paragraph with a link `Ask for dates` that jumps to the last heading. Give that heading the id `dates`.', { start: '<h1>Quillmere Cabins</h1>\n\n<h2>The cabins</h2>\n<p>Four cabins stand between the trees.</p>\n<h2>Your dates</h2>\n<p>Write to Mira and Tomas.</p>', solution: '<h1>Quillmere Cabins</h1>\n<p><a href="#dates">Ask for dates</a></p>\n<h2>The cabins</h2>\n<p>Four cabins stand between the trees.</p>\n<h2 id="dates">Your dates</h2>\n<p>Write to Mira and Tomas.</p>', hint: 'The heading gets `id="dates"`. The link needs the same name with a `#` in front.', done: 'Long landing pages are full of these links. You will use them for the menu of your own page.',
      checks: [
        check('The heading has the id', 'The heading `Your dates` needs `id="dates"` in its opening tag.', "return $('h2#dates') && text('h2#dates') === 'Your dates'", '<h1>Quillmere Cabins</h1>\n<p><a href="#dates">Ask for dates</a></p>\n<h2 id="dates">The cabins</h2>\n<h2>Your dates</h2>'),
        check('A link in a paragraph below the title', 'Put `<a>` with the words `Ask for dates` into a `<p>` right after the `<h1>`.', only('h1 + p a', 'Ask for dates'), '<h1>Quillmere Cabins</h1>\n<h2 id="dates">Your dates</h2>\n<p><a href="#dates">Ask for dates</a></p>'),
        check('It jumps to the heading', 'The address must be `#dates`.', "return $('h1 + p a').getAttribute('href') === '#dates'", '<h1>Quillmere Cabins</h1>\n<p><a href="#your-dates">Ask for dates</a></p>\n<h2 id="dates">Your dates</h2>')],
      mistakes: [[/id="#/, 'The `#` belongs only in the link. The id itself is written without it: `id="dates"`.', '<h1>Quillmere Cabins</h1>\n<p><a href="#dates">Ask for dates</a></p>\n<h2 id="#dates">Your dates</h2>'], [/href="dates"/, 'Without `#`, this leads to another page called dates. Write `#dates`.', '<h1>Quillmere Cabins</h1>\n<p><a href="dates">Ask for dates</a></p>\n<h2 id="dates">Your dates</h2>']] }),
    fix('Guests say that they cannot write or call from this page. Repair both links. The mail goes to `stay@quillmere.example`.', { start: '<h2>Contact</h2>\n<p><a href="stay@quillmere.example">Write to us</a></p>\n<p><a href="01632 960142">Call 01632 960142</a></p>', solution: '<h2>Contact</h2>\n<p><a href="mailto:stay@quillmere.example">Write to us</a></p>\n<p><a href="tel:+441632960142">Call 01632 960142</a></p>', hint: 'Both need a word with a colon in front. The country code is +44, and it replaces the first 0.', done: 'With `+44`, the call also works for guests from other countries.',
      checks: [
        check('The mail link', 'The address should be `mailto:` and then `stay@quillmere.example`, without a space.', "return link('Write to us').getAttribute('href') === 'mailto:stay@quillmere.example'", '<h2>Contact</h2>\n<p><a href="mail:stay@quillmere.example">Write to us</a></p>\n<p><a href="tel:+441632960142">Call 01632 960142</a></p>'),
        check('The phone link', 'The address should be `tel:+441632960142`: the country code, no spaces, and no 0 after it.', "return link(/^Call/).getAttribute('href') === 'tel:+441632960142'", '<h2>Contact</h2>\n<p><a href="mailto:stay@quillmere.example">Write to us</a></p>\n<p><a href="tel:01632 960142">Call 01632 960142</a></p>')] }),
  ] },

  { id: 'html-css-4', title: 'Images', summary: 'Pictures that everyone can use', steps: [
    read('A picture and its words', '`<img>` shows a picture. `src` is the address of the file, and `alt` describes it in words. The element holds no text, so it has **no closing tag**.\n\nScreen readers say the `alt` text. Browsers show it when the picture does not load.', '<h2>Hazel</h2>\n<img src="images/hazel.webp" width="320" height="214"\n  alt="A black A-frame cabin with string lights over the door">'),
    gap('Complete the picture of the lake.', '<img ___="images/jetty.webp" width="320"\n  ___="A wooden jetty on a blue lake">', 'The address, the width and the description.', [
      [['src', 'Short for source: where the picture comes from.'], ['href', 'Links use `href`. A picture uses `src`.'], ['img', 'That is the name of the element, not of the attribute.']],
      [['alt', 'It stands in for the picture.'], ['title', 'That shows a small note under the mouse. Phones do not show it.'], ['text', 'There is no such attribute, so nobody would hear these words.']] ]),
    ask('A photo shows the cabin Juniper. Which `alt` text helps most?', [
      ['A log cabin with a hammock between two pines', 'Right. It says what a person would notice in the photo.'],
      ['Image of Juniper', 'A screen reader already says "image". These words do not tell what the photo shows.'],
      ['juniper.webp', 'A file name says nothing about the picture.'],
      ['cabin, cheap cabin, lake cabin, holiday, rent', 'A list of search words helps nobody, and search engines treat it as a trick.'] ]),
    write('Show the photo `images/rowan.webp`, 200 pixels wide and 300 pixels high. It shows a cabin with a tall glass front. Describe it in your own words.', { solution: '<img src="images/rowan.webp" width="200" height="300"\n  alt="A wooden cabin with a tall glass front">', hint: 'Four attributes: `src`, `width`, `height` and `alt`. The numbers are written without px.', done: 'With `width` and `height`, the browser keeps the space free while the photo loads, so the text does not jump.',
      checks: [
        check('The photo loads', 'Check the address: `images/rowan.webp`, in `src`.', "const i = $('img'); await until(() => i.complete); return i.naturalWidth > 0 && /rowan/.test(i.src)", '<img src="images/roman.webp" width="200" height="300" alt="A cabin with a glass front">'),
        check('It has the right size', 'Write `width="200"` and `height="300"`.', "const i = $('img'); return i.getAttribute('width') === '200' && i.getAttribute('height') === '300'", '<img src="images/rowan.webp" width="200" alt="A cabin with a glass front">'),
        check('It has a description', 'Say in `alt` what the photo shows, with a few words of your own.', "return ($('img').getAttribute('alt') ?? '').trim().split(/\\s+/).length >= 3", '<img src="images/rowan.webp" width="200" height="300" alt="Rowan">'),
        check('It begins with what is in the photo', 'Leave out "image of" or "photo of". Screen readers already say that it is an image.', "return !/^\\s*(an? |the )?(image|picture|photo)\\b/i.test($('img').alt)", '<img src="images/rowan.webp" width="200" height="300" alt="Photo of a cabin with a glass front">')],
      mistakes: [[/<\/img>/, '`<img>` has no closing tag. Remove `</img>`.', '<img src="images/rowan.webp" width="200" height="300"></img>'], [/(width|height)="\d+px"/, 'These two attributes take a number alone, without `px`.', '<img src="images/rowan.webp" width="200px" height="300px" alt="A cabin with a glass front">']] }),
    read('When a picture says nothing new', 'Some pictures only decorate. Give them an **empty** `alt=""`, and screen readers skip them. If `alt` is missing altogether, many of them read the file name aloud.\n\nA picture with a caption goes into a `<figure>`, and the caption into a `<figcaption>`.', '<figure>\n  <img src="images/alder.webp" width="320" height="213"\n    alt="A large cabin of dark cedar wood under old trees">\n  <figcaption>Alder was built in 1958.</figcaption>\n</figure>'),
    ask('A thin drawn leaf stands beside each heading, only as decoration. What is right?', [
      ['`alt=""`', 'Right. An empty text says: skip this, you miss nothing.'],
      ['No `alt` at all', 'Then a screen reader cannot know that it is decoration, and may read the file name.'],
      ['`alt="leaf"`', 'People would hear "leaf, image" at every heading. That is only noise.'] ]),
    fix('This page works badly for people who cannot see it. The first photo shows a path through a forest. The second picture is only decoration. Repair both `alt` texts.', { start: '<h2>Getting here</h2>\n<img src="images/forest.webp" width="320" height="213" alt="IMG_2041">\n<p>Walk the last five minutes.</p>\n<img src="images/jetty.webp" width="80" height="60">', solution: '<h2>Getting here</h2>\n<img src="images/forest.webp" width="320" height="213"\n  alt="A sandy path through a forest in evening sun">\n<p>Walk the last five minutes.</p>\n<img src="images/jetty.webp" width="80" height="60" alt="">', hint: 'Describe the first one. The second needs the attribute too, with nothing between the quotes.', done: 'A good test: read the page aloud to somebody on the phone, and see which pictures you would mention.',
      checks: [
        check('The first photo is described', 'Write what the photo shows: a path through a forest.', "return /path|forest|tree|wood/i.test($$('img')[0].alt) && $$('img')[0].alt.trim().split(/\\s+/).length >= 3", '<img src="images/forest.webp" width="320" height="213" alt="IMG_2041">\n<img src="images/jetty.webp" width="80" height="60" alt="">'),
        check('The second one is skipped', 'Decoration needs `alt=""`: the attribute is there, and its text is empty.', "return $$('img')[1].getAttribute('alt') === ''", '<img src="images/forest.webp" width="320" height="213" alt="A path through a forest">\n<img src="images/jetty.webp" width="80" height="60">')] }),
    write('Make a `<figure>` with the photo `images/hazel.webp` (320 wide, 214 high) and the caption `Hazel in October`. The photo shows a black A-frame cabin with lights. Describe it in `alt`.', { solution: '<figure>\n  <img src="images/hazel.webp" width="320" height="214"\n    alt="A black A-frame cabin with string lights">\n  <figcaption>Hazel in October</figcaption>\n</figure>', hint: 'The `<img>` and the `<figcaption>` both sit inside the `<figure>`.', done: 'The caption is for everyone. The `alt` text is for those who do not see the photo. So they say different things.',
      checks: [
        check('The photo is inside the figure', 'Put the `<img>` with `src="images/hazel.webp"` between `<figure>` and `</figure>`.', "const i = $('figure img'); await until(() => i.complete); return i.naturalWidth > 0", '<img src="images/hazel.webp" width="320" height="214" alt="A black A-frame cabin">\n<figure><figcaption>Hazel in October</figcaption></figure>'),
        check('The caption', 'The words `Hazel in October` belong in a `<figcaption>` inside the figure.', only('figure > figcaption', 'Hazel in October'), '<figure>\n  <img src="images/hazel.webp" width="320" height="214" alt="A black A-frame cabin">\n  <p>Hazel in October</p>\n</figure>'),
        check('The photo is described too', 'The `alt` text should say what can be seen, in other words than the caption.', "const a = $('figure img').alt.trim(); return a.split(/\\s+/).length >= 3 && a !== 'Hazel in October'", '<figure>\n  <img src="images/hazel.webp" width="320" height="214" alt="Hazel in October">\n  <figcaption>Hazel in October</figcaption>\n</figure>')] }),
  ] },

  { id: 'html-css-5', title: 'The page skeleton', summary: 'What every real page needs', steps: [
    read('A complete page', 'So far you wrote parts of a page, and the browser filled in the rest. A real page starts with `<!DOCTYPE html>`, which tells the browser to follow modern rules.\n\nThe `<head>` holds facts about the page. The `<body>` holds everything people see. `lang="en"` says the page is in English, so screen readers pronounce it correctly.', page(`${charset}\n  <title>Quillmere Cabins</title>`)),
    ask('Where does the text of `<title>` appear?', [
      ['On the browser tab, in bookmarks and as the headline in search results', 'Right. It is often the first thing people read about your page.'],
      ['At the top of the page, in large letters', 'That is the `<h1>` in the body. Nothing from the head shows on the page itself.'],
      ['Nowhere, it is a note for developers', 'Notes are comments. The title is seen by everybody who has the tab open.'] ]),
    order('Put the parts of a page in order.', 'First the doctype, then `<html>` with a head and a body inside.', [
      ['<!DOCTYPE html>', 'It must be the very first line.'],
      ['<html lang="en">', 'This element holds the whole page.'],
      ['<head>', 'The facts about the page come before its content.'],
      ['  <title>Prices at Quillmere Cabins</title>', 'The title belongs in the head.'],
      ['</head>', 'The head closes before the body opens.'],
      ['<body>', 'Now comes what people see.'],
      ['  <h1>Prices</h1>', 'The heading is visible, so it belongs in the body.'],
      ['</body>', 'The body closes after its content.'],
      ['</html>', 'The outer element closes last.'] ]),
    read('Three lines that people forget', '`<meta charset="utf-8">` makes signs such as £ and é appear correctly.\n\nThe `viewport` line tells phones to use their real width. Without it, a phone pretends to be a wide computer, and shows the page tiny.\n\nThe `description` is a short text that search engines may show below the title.', page(`${charset}\n${viewport}\n  <title>Quillmere Cabins: four cabins by a lake</title>\n  <meta name="description"\n    content="Wooden cabins with a stove, two hours from the city.">`)),
    ask('A page looks fine on a computer. On a phone, the whole page is there, but tiny. What is missing?', [
      ['The `viewport` line', 'Right. With `width=device-width`, the phone uses its real width.'],
      ['The `charset` line', 'That would show strange signs in place of £ or é, at the normal size.'],
      ['The `lang` attribute', 'That changes how screen readers speak and how browsers translate. It has no effect on the size.'],
      ['The `description`', 'It is for search results and shared links. The page itself stays the same.'] ]),
    write('Complete the head of this page. It needs the character set `utf-8`, the title `Prices at Quillmere Cabins`, and the viewport line. Also say that the page is in English.', { start: page('  ', '  <h1>Prices</h1>\n  <p>Hazel costs £95 a night.</p>').replace(' lang="en"', ''), solution: page(`${charset}\n${viewport}\n  <title>Prices at Quillmere Cabins</title>`, '  <h1>Prices</h1>\n  <p>Hazel costs £95 a night.</p>'), hint: 'The language goes into the `<html>` tag. The other three go into the head: one `<title>`, and two `<meta>`, which have no closing tag.', done: 'These lines are the same on nearly every page of the web. Professionals copy them, and check that nothing is missing.',
      checks: [
        check('The page is in English', 'The opening tag should be `<html lang="en">`.', "return document.documentElement.lang === 'en'", page(`${charset}\n${viewport}\n  <title>Prices at Quillmere Cabins</title>`).replace('"en"', '"english"')),
        check('The character set', 'Add `<meta charset="utf-8">` to the head.', "return /utf-?8/i.test($('head meta[charset]').getAttribute('charset'))", page(`${viewport}\n  <title>Prices at Quillmere Cabins</title>`)),
        check('The title', 'The head needs a `<title>` that says `Prices at Quillmere Cabins`.', "return document.title === 'Prices at Quillmere Cabins'", page(`${charset}\n${viewport}\n  <title>Prices</title>`)),
        check('The viewport line', 'Add `<meta name="viewport" content="width=device-width, initial-scale=1">`.', "return /width\\s*=\\s*device-width/.test($('meta[name=viewport]').content)", page(`${charset}\n  <title>Prices at Quillmere Cabins</title>`))] }),
    fix('This page shows no title on the tab, and search engines find no description. Both are written, but at the wrong place or in the wrong way. Repair the page.', { start: page(`${charset}\n${viewport}\n  <description>Hike, row and rest by the lake.</description>`, '  <title>Things to do at Quillmere</title>\n  <h1>Things to do</h1>'), solution: page(`${charset}\n${viewport}\n  <title>Things to do at Quillmere</title>\n  <meta name="description" content="Hike, row and rest by the lake.">`, '  <h1>Things to do</h1>'), hint: 'The title moves to the head. The description is a `<meta>` with a `name` and a `content`.', done: 'Mistakes in the head are silent, because the page looks the same. Check the head of every page you publish.',
      checks: [
        check('The title is in the head', 'Move the `<title>` line up, between `<head>` and `</head>`.', "return /<head>(?:(?!<\\/head>)[\\s\\S])*<title>\\s*Things to do at Quillmere\\s*<\\/title>/i.test(source['index.html']) && $$('body title').length === 0", page(`${charset}\n${viewport}\n  <meta name="description" content="Hike, row and rest by the lake.">`, '  <title>Things to do at Quillmere</title>\n  <h1>Things to do</h1>')),
        check('The description is a meta line', 'Write `<meta name="description" content="...">` with the same words.', "return $('meta[name=description]').content.trim() === 'Hike, row and rest by the lake.'", page(`${charset}\n${viewport}\n  <title>Things to do at Quillmere</title>`))] }),
  ] },
] }
