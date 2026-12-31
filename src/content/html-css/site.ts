/** The landing page of the last lesson, one part per step. Quillmere Cabins, its people and its prices are made up. */
export const skeleton = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Quillmere Cabins: four cabins by a quiet lake</title>
  <meta name="description" content="Rent a wooden cabin with a stove
    and a rowing boat by Lake Quillmere, two hours from the city.">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main id="content">
    <!-- next part -->
  </main>
</body>
</html>`

export const header = `<header class="site-header">
  <a class="skip" href="#content">Skip to content</a>
  <div class="wrap">
    <a class="logo" href="#content">Quillmere Cabins</a>
    <nav aria-label="Main">
      <ul>
        <li><a href="#cabins">Cabins</a></li>
        <li><a href="#prices">Prices</a></li>
        <li><a href="#route">Getting here</a></li>
      </ul>
    </nav>
    <a class="button" href="#dates">Ask for dates</a>
  </div>
</header>`

export const hero = `<section class="hero">
  <div>
    <h1>Four cabins, one quiet lake</h1>
    <p class="lead">A wood stove, a rowing boat and tall trees.
      Each cabin stands alone in the forest at Lake Quillmere,
      two hours from the city.</p>
    <p class="actions">
      <a class="button" href="#dates">Ask for dates</a>
      <a href="#cabins">See the cabins</a>
    </p>
  </div>
  <img src="images/jetty.webp" width="1100" height="826"
    alt="A wooden jetty leading out onto a still blue lake">
</section>`

const card = (id: string, name: string, w: number, h: number, alt: string, price: number, text: string) => `    <article>
      <img src="images/${id}.webp" width="${w}" height="${h}"
        loading="lazy"
        alt="${alt}">
      <h3>${name}</h3>
      <p class="price">From £${price} a night</p>
      <p>${text}</p>
    </article>`
const cards = [
  card('hazel', 'Hazel', 800, 534, 'A black A-frame cabin with string lights over the door', 95, 'Sleeps 2. A bed under the roof and a deck in the ferns.'),
  card('juniper', 'Juniper', 800, 533, 'A log cabin with a hammock between two pines', 110, 'Sleeps 3. Closest to the water, with a hammock outside.'),
  card('rowan', 'Rowan', 600, 900, 'A cabin with a tall glass front and a wooden porch', 135, 'Sleeps 4. A tall glass front and a porch for breakfast.'),
]
export const lastCard = card('alder', 'Alder', 800, 533, 'A large cabin of dark cedar wood under old trees', 180, 'Sleeps 6. Our oldest cabin, with two bathrooms and a sauna.')
export const cabins = (all: string) => `<section id="cabins">
  <h2>The cabins</h2>
  <div class="cabins">
${all}
  </div>
</section>`
export const threeCards = cards.join('\n'), fourCards = [...cards, lastCard].join('\n')

export const prices = `<section id="prices" class="split">
  <div>
    <h2>Prices</h2>
    <p>All prices are for the whole cabin and one night.</p>
    <h3>Always included</h3>
    <ul>
      <li>Firewood, bed linen and towels</li>
      <li>A rowing boat and life jackets</li>
      <li>One dog, two in Alder</li>
    </ul>
  </div>
  <table>
    <caption>Price per night in pounds</caption>
    <thead>
      <tr>
        <th scope="col">Cabin</th>
        <th scope="col">October to April</th>
        <th scope="col">May to September</th>
      </tr>
    </thead>
    <tbody>
      <tr><th scope="row">Hazel</th><td>95</td><td>120</td></tr>
      <tr><th scope="row">Juniper</th><td>110</td><td>140</td></tr>
      <tr><th scope="row">Rowan</th><td>135</td><td>175</td></tr>
      <tr><th scope="row">Alder</th><td>180</td><td>235</td></tr>
    </tbody>
  </table>
</section>`

export const route = `<section id="route" class="split">
  <img src="images/forest.webp" width="800" height="533" loading="lazy"
    alt="A sandy path through a forest in low evening sun">
  <div>
    <h2>Getting here</h2>
    <ol>
      <li>Take the train to Quillmere station. It runs every hour.</li>
      <li>We pick you up there. The drive takes 15 minutes.</li>
      <li>Walk the last 5 minutes. We carry the bags.</li>
    </ol>
    <details>
      <summary>Can we come by car?</summary>
      <p>Yes. Parking is free at Jetty Lane 4, with two chargers.</p>
    </details>
    <details>
      <summary>Is there a phone signal?</summary>
      <p>Only by the lake. Every cabin has fast wifi.</p>
    </details>
    <details>
      <summary>Where can we buy food?</summary>
      <p>The farm shop at the station sells bread, eggs and fish.
        Every cabin has a kitchen.</p>
    </details>
  </div>
</section>`

export const form = `<section id="dates" class="split">
  <div>
    <h2>Ask for dates</h2>
    <p>Mira or Tomas answers within one day.</p>
    <h3>What happens next</h3>
    <ol>
      <li>We check your dates and send you an offer.</li>
      <li>You say yes and pay a fifth of the price.</li>
      <li>You pay the rest when you arrive.</li>
    </ol>
    <p>Prefer to talk? Call
      <a href="tel:+441632960142">01632 960142</a>.</p>
  </div>
  <form>
    <label for="name">Your name</label>
    <input id="name" name="name" autocomplete="name" required>

    <label for="email">Email</label>
    <input id="email" name="email" type="email"
      autocomplete="email" required>

    <label for="cabin">Cabin</label>
    <select id="cabin" name="cabin">
      <option>Any cabin</option>
      <option>Hazel, sleeps 2</option>
      <option>Juniper, sleeps 3</option>
      <option>Rowan, sleeps 4</option>
      <option>Alder, sleeps 6</option>
    </select>

    <label for="arrival">Arrival</label>
    <input id="arrival" name="arrival" type="date" required>

    <button class="button">Send the question</button>
  </form>
</section>`

export const footer = `<footer class="site-footer">
  <div class="wrap">
    <p><strong>Quillmere Cabins</strong><br>Jetty Lane 4, Quillmere</p>
    <ul>
      <li>
        <a href="mailto:stay@quillmere.example">stay@quillmere.example</a>
      </li>
      <li><a href="tel:+441632960142">01632 960142</a></li>
    </ul>
    <p>Open all year</p>
  </div>
</footer>`

export const baseCss = `:root {
  color-scheme: light dark;
  --page: light-dark(#f7f9f6, #101713);
  --surface: light-dark(#ffffff, #19231d);
  --text: light-dark(#18231d, #e7eee9);
  --quiet: light-dark(#53635a, #a6b5ac);
  --line: light-dark(#d5ded7, #324139);
  --accent: light-dark(#1d6246, #8ed4b0);
  --accent-strong: light-dark(#124430, #b9e8d0);
  --on-accent: light-dark(#ffffff, #0d1f16);
}
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  line-height: 1.6;
  color: var(--text);
  background: var(--page);
}
h1, h2, h3 {
  margin: 0 0 0.75rem;
  font-family: Palatino, "Palatino Linotype", Georgia, serif;
  line-height: 1.15;
  text-wrap: balance;
}
h1 { font-size: clamp(2.25rem, 1.5rem + 3.2vw, 3.75rem); }
h2 {
  margin-bottom: 1rem;
  font-size: clamp(1.75rem, 1.4rem + 1.4vw, 2.5rem);
}
h3 { font-size: 1.25rem; }
p, ul, ol { margin: 0 0 1rem; }
img { display: block; max-width: 100%; height: auto; }
a { color: var(--accent); }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }`

export const headerCss = `.wrap, main {
  max-width: 72rem;
  margin-inline: auto;
  padding-inline: 1.25rem;
}
.site-header {
  background: var(--page);
  border-bottom: 1px solid var(--line);
}
.site-header .wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem 1.5rem;
  padding-block: 0.75rem;
}
.site-header ul {
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.site-header ul a {
  display: block;
  padding-block: 0.375rem;
  color: var(--text);
  text-decoration: none;
  &:hover { text-decoration: underline; }
}
.logo {
  font-family: Palatino, "Palatino Linotype", Georgia, serif;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text);
  text-decoration: none;
}
.button {
  display: inline-block;
  padding: 0.625rem 1.125rem;
  border: 0;
  border-radius: 0.375rem;
  font: inherit;
  font-weight: 600;
  color: var(--on-accent);
  background: var(--accent);
  text-decoration: none;
  cursor: pointer;
  &:hover { background: var(--accent-strong); }
}
.skip {
  position: absolute;
  top: -10rem;
  left: 1.25rem;
  padding: 0.5rem 1rem;
  background: var(--surface);
  &:focus { top: 0.5rem; }
}
.site-header .button { display: none; }
@media (min-width: 50rem) {
  .site-header { position: sticky; top: 0; z-index: 1; }
  .site-header .button { display: inline-block; }
}`

export const heroCss = `section { padding-block: clamp(2rem, 5vw, 4rem); }
section[id] { scroll-margin-top: 4rem; }
.hero, .split {
  display: grid;
  gap: 1.75rem clamp(2rem, 5vw, 4.5rem);
}
.hero { align-items: center; padding-bottom: 0; }
.hero img { border-radius: 0.5rem; }
.lead { max-width: 34rem; font-size: 1.1875rem; color: var(--quiet); }
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.5rem;
  margin: 1.5rem 0 0;
}
@media (min-width: 50rem) {
  .hero, .split { grid-template-columns: 1fr 1fr; }
}`

export const cabinsCss = `.cabins {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
  gap: 2rem 1.5rem;
}
.cabins img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  margin-bottom: 0.875rem;
  border-radius: 0.5rem;
}
.cabins h3 { margin-bottom: 0.125rem; }
.cabins p { margin-bottom: 0.25rem; }
.price { font-weight: 600; color: var(--accent); }`

export const tableCss = `#prices, #route, #dates { border-top: 1px solid var(--line); }
#route img { border-radius: 0.5rem; }
table {
  width: 100%;
  align-self: start;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
caption { padding-bottom: 0.5rem; text-align: left; color: var(--quiet); }
th, td {
  padding: 0.75rem 0 0.75rem 0.5rem;
  border-bottom: 1px solid var(--line);
  text-align: left;
}
tbody th, thead th:first-child { padding-left: 0; }
thead th { vertical-align: bottom; font-size: 0.875rem; }
td, thead th + th { text-align: right; }
main li { margin-bottom: 0.375rem; }
details { padding-block: 0.625rem; border-top: 1px solid var(--line); }
details p { margin: 0.375rem 0 0; }
summary { font-weight: 600; cursor: pointer; }`

export const formCss = `form { display: grid; gap: 0.375rem; }
label { font-weight: 600; }
input, select {
  width: 100%;
  min-height: 2.875rem;
  margin-bottom: 0.75rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--quiet);
  border-radius: 0.375rem;
  font: inherit;
  color: inherit;
  background: var(--surface);
}
form .button { justify-self: start; }`

export const footerCss = `.site-footer {
  margin-top: 1rem;
  padding-block: 1.5rem;
  border-top: 1px solid var(--line);
  background: var(--surface);
}
.site-footer .wrap {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 1rem 2rem;
}
.site-footer p, .site-footer ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
@media (prefers-reduced-motion: no-preference) {
  html { scroll-behavior: smooth; }
  .button { transition: background-color 0.2s; }
}`
