import { chain } from '../chain.ts'
import { ask, check, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { byIndex, shop, swap, weighted } from './data.ts'

const db = 'searchable'
const searchIndex = 'CREATE INDEX products_search_idx ON products USING gin (search);'

export const unit4: Unit = { title: 'Full text search', lessons: [
  { id: 'postgresql-3-15', title: 'Words, not letters', summary: 'tsvector, tsquery and the operator @@', steps: [
    read('ILIKE looks for letters', 'The catalogue now has a `description` for each product. A customer searches for `ear`, to find ear plugs. `ILIKE` returns three products that have nothing to do with ears: it found the letters in "y**ear**s", "h**ear**d" and "cl**ear**".\n\nIt also misses things. `%guitars%` finds nothing, because the names say "Guitar".', `SELECT name, description FROM products
WHERE description ILIKE '%ear%';`, { db: 'shop' }),
    read('A list of words', '`to_tsvector` turns a text into a sorted list of words, a `tsvector`. It knows English: "strings" becomes `string`, "playing" becomes `play`, and small words like "the" and "and" are left out.\n\nThe numbers are the places of the words in the text.', `SELECT to_tsvector('english',
  'The strings of a guitar, and playing guitars');`, { db: 'shop' }),
    says('What does this return?', "SELECT to_tsvector('english', 'Quiet drums for quiet rooms');", [
      ["'drum':2 'quiet':1,4 'room':5", 'Right. Each word is there once, with all its places. "for" is left out, but it still counts as a place.'],
      ["'drums':2 'quiet':1,4 'rooms':5", 'The ending is cut off, so that "drum" and "drums" are the same word for the search.'],
      ["'drum':2 'for':3 'quiet':1,4 'room':5", '"for" is in nearly every text, so the English rules leave it out.'] ], { db: 'shop' }),
    read('Ask the list', '`to_tsquery` prepares the words you search for in the same way. `@@` asks: does the list match the query?\n\nIn a query, `&` means and, `|` means or, and `!` means not.', `SELECT name, description FROM products
WHERE to_tsvector('english', description)
  @@ to_tsquery('english', 'pickups & !slim');`, { db: 'shop' }),
    write('Which products say in their `description` that you can **play** something, in any form of the word: play, plays, played? Show the `name`.', { db: 'shop', solution: `SELECT name FROM products
WHERE to_tsvector('english', description)
  @@ to_tsquery('english', 'play');`, hint: 'The list of words on the left, `@@`, and the query on the right.', done: 'Three products. "Players" is not among them: the rules cut endings, and they see "player" as another word.', mistakes: [
      [/i?like/i, 'This also finds "for players", and it would miss a form like "Playing" at another place. Use `to_tsvector` and `@@`.', "SELECT name FROM products WHERE description ILIKE '%play%';"],
      [/@@ ?'/i, 'Without `to_tsquery` it works here by chance. With `plays` it would find nothing, because nobody cuts the ending. Prepare both sides.', "SELECT name FROM products WHERE to_tsvector('english', description) @@ 'plays';"],
      [/to_tsvector ?\( ?'english' ?, ?name ?\)/i, 'You searched the name. The word should be in the description.', "SELECT name FROM products WHERE to_tsvector('english', name) @@ to_tsquery('english', 'play');"] ] }),
    fix('This should find everything that mentions strings, but is no guitar: two ukuleles. Two guitars are in the result as well. The reason is how the name and the description are put together. Fix it.', { db: 'shop', start: `SELECT name FROM products
WHERE to_tsvector('english', name || description)
  @@ to_tsquery('english', 'strings & !guitar');`, solution: `SELECT name FROM products
WHERE to_tsvector('english', name || ' ' || description)
  @@ to_tsquery('english', 'strings & !guitar');`, hint: 'What does the end of the name look like, when the description follows directly?', done: '"Bass Guitar" and "Four heavy strings" became "GuitarFour", which is one unknown word. Always put a space between two texts.', mistakes: [
      [/!guitar & |' ?, ?'strings'/i, 'The query was fine. Look at the left side, where two texts are glued together.', "SELECT name FROM products WHERE to_tsvector('english', name || description) @@ to_tsquery('english', '!guitar & strings');"] ] }),
    read('Save the list', 'It would be a waste to split every text again for each search. A **generated column** keeps the list ready, and follows when the text changes.\n\nThe language `\'english\'` must be written down here. Without it, the list depends on a setting that can change, and PostgreSQL refuses the column.', `ALTER TABLE products
  ADD COLUMN name_words tsvector
  GENERATED ALWAYS AS (to_tsvector('english', name)) STORED;

SELECT name_words FROM products WHERE id <= 3;`, { db: 'shop' }),
    write('Add a generated column `search` to `products`, with the English words of the `name` and the `description`. Then show the `name` of all products that contain both `nylon` and `guitar`.', { db: 'shop', solution: `ALTER TABLE products
  ADD COLUMN search tsvector
  GENERATED ALWAYS AS (
    to_tsvector('english', name || ' ' || description)
  ) STORED;

SELECT name FROM products
WHERE search @@ to_tsquery('english', 'nylon & guitar');`, hint: 'The expression is the one from the exercise before. The query then uses only `search`.', done: 'The search itself is now one short line.', must: [{ has: /generated always/i, why: 'The right product, but the column would not follow when a description changes. Use GENERATED ALWAYS AS (...) STORED.' }], mistakes: [
      [/to_tsvector ?\( ?name/i, 'The language is missing, so PostgreSQL refuses the column. Write `to_tsvector(\'english\', ...)`.', "ALTER TABLE products ADD COLUMN search tsvector GENERATED ALWAYS AS (to_tsvector(name || ' ' || description)) STORED; SELECT name FROM products WHERE search @@ to_tsquery('english', 'nylon & guitar');"],
      [/nylon \| guitar/i, '`|` means or. Both words must be there, so use `&`.', "ALTER TABLE products ADD COLUMN search tsvector GENERATED ALWAYS AS (to_tsvector('english', name || ' ' || description)) STORED; SELECT name FROM products WHERE search @@ to_tsquery('english', 'nylon | guitar');"] ] }) ] },

  { id: 'postgresql-3-16', title: 'What people type', summary: 'Search boxes, phrases and empty searches', steps: [
    read('People do not write &', 'From here on, `products` has the column `search` that you made. In a search box, somebody types `nylon strings`, and `to_tsquery` stops with an error. It wants an operator between two words.\n\nSo `to_tsquery` is for you, not for text that a person typed.', `SELECT name FROM products
WHERE search @@ to_tsquery('english', 'nylon strings');`, { db, fails: true }),
    read('Made for search boxes', '`websearch_to_tsquery` understands what people know from search engines. Words are joined with "and". A minus excludes a word, `or` allows one of two, and double quotes keep words together.\n\nIt never gives an error, whatever is typed.', `SELECT websearch_to_tsquery('english',
  'guitar -bass "nylon strings" or uke');`, { db }),
    { t: 'match', q: 'What does the search box send, when a customer types this?', bank: ["'nylon' & 'string'", "'nylon' <-> 'string'", "'nylon' & !'string'", "'nylon' | 'string'"], done: '`<->` means: directly followed by.', rows: [
      { label: 'nylon strings', answer: "'nylon' & 'string'", why: 'Two plain words must both be there, in any order.' },
      { label: '"nylon strings"', answer: "'nylon' <-> 'string'", why: 'In double quotes, the words must stand next to each other, in this order.' },
      { label: 'nylon -strings', answer: "'nylon' & !'string'", why: 'The minus means: without this word.' },
      { label: 'nylon or strings', answer: "'nylon' | 'string'", why: 'The word `or` between two words means one of them is enough.' } ] },
    write('A customer types `microphone -cable`. Show the `name` of the products they get. Use the column `search`.', { db, solution: `SELECT name FROM products
WHERE search @@ websearch_to_tsquery('english', 'microphone -cable');`, hint: 'Pass the text exactly as the customer typed it.', done: 'Two microphones. The cables for microphones are gone.', mistakes: [
      [/(plainto|phraseto)_tsquery/i, '`plainto_tsquery` ignores the minus, and searches for both words. Use `websearch_to_tsquery`.', "SELECT name FROM products WHERE search @@ plainto_tsquery('english', 'microphone -cable');"],
      [/[^_]to_tsquery/i, '`to_tsquery` does not know the minus. Use `websearch_to_tsquery`.', "SELECT name FROM products WHERE search @@ to_tsquery('english', 'microphone -cable');"] ] }),
    fix('The search works in the tests of the developer. Then customers type normal words, and see an error page. Make it accept everything that people type.', { db, start: `SELECT name FROM products
WHERE search @@ to_tsquery('english', 'guitar for the stage');`, solution: `SELECT name FROM products
WHERE search @@ websearch_to_tsquery('english', 'guitar for the stage');`, hint: 'Only the function has to change.', done: '"for" and "the" are ignored, so it asks for guitar and stage.', mistakes: [
      [/& ?(for|the)/i, 'This repairs one search by hand. The next customer types something else. Change the function.', "SELECT name FROM products WHERE search @@ to_tsquery('english', 'guitar & for & the & stage & small');"] ] }),
    says('A customer types only `the`. How many of the 22 products are found?', `SELECT COUNT(*) FROM products
WHERE search @@ websearch_to_tsquery('english', 'the');`, [
      ['0', 'Right. "the" is left out, so nothing remains to search for. An empty query matches **no** row, and gives no error.'],
      ['22', 'An empty query does not mean "everything". It matches nothing.'],
      ['6', 'Six descriptions contain "the", but the word is not in the list, and not in the query.'] ], { db }),
    read('Is anything left to search for?', '`numnode` counts the parts of a query, and gives 0 when it is empty. So you can decide what an empty search means.\n\nHere the query stands in FROM and gets the short name `q`. You will use this shape a lot, because the query is needed in several places.', `SELECT q, numnode(q) AS parts
FROM (VALUES
  (websearch_to_tsquery('english', 'small guitar')),
  (websearch_to_tsquery('english', 'the'))
) AS t (q);`, { db }),
    write('When the search box is empty, the page should show **all** products. Complete the query: a product is shown if the query is empty, **or** if it matches. Return `name`.', { db, start: `SELECT name
FROM products, websearch_to_tsquery('english', '') AS q
WHERE search @@ q;`, solution: `SELECT name
FROM products, websearch_to_tsquery('english', '') AS q
WHERE numnode(q) = 0 OR search @@ q;`, hint: 'One more condition with `numnode(q)`, joined with OR.', done: 'All 22. The same line works for a real search: then the first part is false, and only the second counts.', mistakes: [
      [/^(?!.*search @@ q)/i, 'This shows all products for an empty search, but a real search would show nothing. Keep `search @@ q` too, with OR.', "SELECT name FROM products, websearch_to_tsquery('english', '') AS q WHERE numnode(q) = 1;"],
      [/numnode ?\( ?q ?\) ?= ?0 and/i, 'An empty query matches nothing, so with AND the result is always empty. Use OR.', "SELECT name FROM products, websearch_to_tsquery('english', '') AS q WHERE numnode(q) = 0 AND search @@ q;"] ] }) ] },

  { id: 'postgresql-3-17', title: 'Best results first', summary: 'Weights, ranking and an index', steps: chain(shop.seed, [
    read('Found, but in which order?', '`ts_rank` gives each match a number: the higher, the better. It looks at how often the words appear, and how close they are.\n\nThe search is for `amplifier`. The real amplifier comes first, but only by a little. Two guitars that need one are nearly as good. In a larger shop, they could win.', `SELECT name, ts_rank(
    to_tsvector('english', name || ' ' || description), q
  ) AS rank
FROM products, websearch_to_tsquery('english', 'amplifier') AS q
WHERE to_tsvector('english', name || ' ' || description) @@ q
ORDER BY rank DESC, id;`, { db: 'shop' }),
    read('A word in the name counts more', '`setweight` marks all words of a list with a letter from `A` (most important) to `D`. Lists are joined with `||`.\n\nNow the amplifier gets nearly three times as much as the guitars.', `SELECT name, ts_rank(
    setweight(to_tsvector('english', name), 'A') ||
    setweight(to_tsvector('english', description), 'B'), q
  ) AS rank
FROM products, websearch_to_tsquery('english', 'amplifier') AS q
WHERE to_tsvector('english', name || ' ' || description) @@ q
ORDER BY rank DESC, id;`, { db: 'shop' }),
    { t: 'build', q: 'Add the generated column `search` to `products`. It joins the English words of three columns: `name` with the weight **A**, `category` with **B** and `description` with **C**.', start: `ALTER TABLE products
  ADD COLUMN search tsvector GENERATED ALWAYS AS (

  ) STORED;`, solution: weighted, hint: 'Three times `setweight(to_tsvector(\'english\', ...), \'...\')`, joined with `||`.', done: 'Somebody who searches for "headphones" now gets the headphones first, and things with a plug for headphones later.', checks: [
      check('A word in the name has the weight A', 'We looked at the word `cable` of the product "Corvina Cable 3 m". In the name it needs the letter A.', "SELECT ts_filter(search, '{a}') FROM products WHERE id IN (5, 17) ORDER BY id", swap(weighted, "name), 'A'", "name), 'B'")),
      check('The category has the weight B', 'A search for `keyboards` should find the piano by its category, with the weight B.', "SELECT id, ts_filter(search, '{b}') FROM products ORDER BY id", swap(weighted, "category), 'B'", "category), 'D'")),
      check('The description has the weight C', 'The words of the description should be in the list, with the letter C.', "SELECT id, ts_filter(search, '{c}') FROM products ORDER BY id", swap(weighted, "description), 'C'", "description), 'D'")),
      check('It follows a change', 'We changed a description, and the list stayed old. Use GENERATED ALWAYS AS (...) STORED.', "UPDATE products SET description = 'Now with a rainbow strap.' WHERE id = 7; SELECT search FROM products WHERE id = 7", `ALTER TABLE products ADD COLUMN search tsvector;\nUPDATE products SET search = setweight(to_tsvector('english', name), 'A') || setweight(to_tsvector('english', category), 'B') || setweight(to_tsvector('english', description), 'C');`) ] },
    { t: 'build', q: 'Without an index, every search reads all products. A tsvector has many words in each row, so it needs the kind of index that you used for JSON. Create it on `search`.', start: '', solution: searchIndex, hint: '`USING gin`, and the column in brackets.', done: 'With 22 products you will not feel it. With a million, this line decides whether the page takes seconds or milliseconds.', checks: [
      check('A search can use the index', 'The plan for a search with `@@` still has no index. It must be a GIN index on `search`.', byIndex("SELECT id FROM products WHERE search @@ to_tsquery('english', 'guitar')"), 'CREATE INDEX products_search_idx ON products (name);') ] },
    write('A customer searches for `strings`. Show the `name` and the `rank`, rounded to 2 digits: `ROUND(ts_rank(search, q)::numeric, 2)`. The best comes first, and products with the same rank are sorted by `id`.', { db: 'ranked', solution: `SELECT name, ROUND(ts_rank(search, q)::numeric, 2) AS rank
FROM products, websearch_to_tsquery('english', 'strings') AS q
WHERE search @@ q
ORDER BY rank DESC, id;`, ordered: true, names: true, hint: 'Put the query into FROM as `q`, and use it twice.', done: 'The strings themselves are far ahead. Five products share the second place, and that is normal: you often add a second rule, such as the price or the sales.', mistakes: [
      [/^(?!.*@@)/i, 'All products are listed, also those with the rank 0. Keep only matches with `search @@ q`.', "SELECT name, ROUND(ts_rank(search, q)::numeric, 2) AS rank FROM products, websearch_to_tsquery('english', 'strings') AS q ORDER BY rank DESC, id;"],
      [/order by (rank|2|ts_rank ?\( ?search ?, ?q ?\)) ?(, ?id)?;?$/i, 'The worst match is on top. A high rank is good, so sort with DESC.', "SELECT name, ROUND(ts_rank(search, q)::numeric, 2) AS rank FROM products, websearch_to_tsquery('english', 'strings') AS q WHERE search @@ q ORDER BY rank, id;"] ] }),
    ask('One search gives a best rank of 0.64, another one only 0.12. What can you say?', [
      ['Nothing about which search went better', 'Right. A rank is only useful to sort the results of **one** search. It is not a percentage, and has no fixed meaning.'],
      ['The first search is five times better', 'The numbers depend on the words, the weights and the length of the texts. They cannot be compared between searches.'],
      ['The second search has bad results, so hide them', 'A limit such as "at least 0.3" would hide good matches, only because the word stands in the description.'] ]),
    fix('This returns nothing, although 6 products mention strings. There is no error. The words in `search` were prepared in English. Fix it.', { db: 'ranked', start: `SELECT name FROM products
WHERE search @@ websearch_to_tsquery('simple', 'strings');`, solution: `SELECT name FROM products
WHERE search @@ websearch_to_tsquery('english', 'strings');`, hint: 'The column has `string`. What does the query look for?', done: 'Both sides must use the **same** rules. If you forget the language, PostgreSQL uses a setting of the server, and the search may work on your computer and fail on another.', mistakes: [
      [/'string'/i, 'That finds them, but customers type "strings", and their search is still empty. Change the language of the query.', "SELECT name FROM products WHERE search @@ websearch_to_tsquery('simple', 'string') AND id > 3;"] ] }) ]) },

  { id: 'postgresql-3-18', title: 'Show why it matched', summary: 'Snippets with marked words', steps: [
    read('The sentence around the word', 'A result page shows a short piece of text, with the found words marked. `ts_headline` makes it. It needs the language, the original text and the query.\n\nBy default, words are wrapped in `<b>` and `</b>`.', `SELECT name, ts_headline('english', description, q) AS snippet
FROM products, websearch_to_tsquery('english', 'play') AS q
WHERE search @@ q;`, { db: 'ranked' }),
    write('The website wants `<mark>` and `</mark>` around the words. Search for `headphones`, and show `name` and `snippet`. The options are one more text at the end: `\'StartSel=<mark>, StopSel=</mark>\'`.', { db: 'ranked', solution: `SELECT name, ts_headline('english', description, q,
  'StartSel=<mark>, StopSel=</mark>') AS snippet
FROM products, websearch_to_tsquery('english', 'headphones') AS q
WHERE search @@ q;`, names: true, hint: 'The options are the fourth value of `ts_headline`.', done: 'The page can color `<mark>` as it likes.', mistakes: [
      [/ts_headline ?\( ?'english' ?, ?search/i, '`ts_headline` needs the original text. In `search` there are only cut words, without sentences.', "SELECT name, ts_headline('english', search, q, 'StartSel=<mark>, StopSel=</mark>') AS snippet FROM products, websearch_to_tsquery('english', 'headphones') AS q WHERE search @@ q;"],
      [/^(?!.*startsel)/i, 'The words are wrapped in `<b>`. Add the options as the last value.', "SELECT name, ts_headline('english', description, q) AS snippet FROM products, websearch_to_tsquery('english', 'headphones') AS q WHERE search @@ q;"] ] }),
    read('Shorter pieces', 'Real descriptions can be pages long. `MaxWords` and `MinWords` set the length of the piece, 35 and 15 by default. `MaxFragments=2` takes up to two pieces from different places.\n\nThe text is read again for each headline, because `search` does not have it. So ask for headlines only for the rows of one page, never in WHERE.', `SELECT ts_headline('english', description, q,
  'MaxWords=6, MinWords=3') AS snippet
FROM products, websearch_to_tsquery('english', 'stage') AS q
WHERE search @@ q;`, { db: 'ranked' }),
    gap('Complete the options for a snippet of at most 8 words, with square brackets around the found words.', `SELECT ts_headline('english', description, q,
  '___=8, MinWords=4, StartSel=[, StopSel=___') AS snippet
FROM products, ___('english', 'pickup') AS q
WHERE search @@ q;`, 'MinWords must be smaller than MaxWords, otherwise you get an error.', [
      [['MaxWords', 'At most this many words.'], ['MaxFragments', 'That is the number of pieces, not of words.'], ['Limit', 'There is no such option.']],
      [[']', 'What is written after each found word.'], ['[', 'Then the word would end with an opening bracket.'], ['</b>', 'The start is a square bracket, so the end should be one too.']],
      [['websearch_to_tsquery', 'The query, prepared from what a person typed.'], ['to_tsvector', 'That is for the text you search **in**.'], ['ts_rank', 'That gives a number for sorting.']] ], { db: 'ranked' }),
    read('A snippet is not safe', 'If sellers write their own descriptions, someone can write HTML. `ts_headline` does not remove it reliably. Here an image with a script inside passes through. On a web page, that code would run in the browser of your customer.\n\nMark words with signs that are not HTML, such as `[[` and `]]`. The website first makes the text safe, and then turns the signs into `<mark>`.', `SELECT ts_headline('english',
  'Great guitar <img src=x onerror=alert(1)>',
  websearch_to_tsquery('english', 'guitar'),
  'StartSel=[[, StopSel=]]') AS snippet;`, { db: 'ranked' }),
    ask('A seller writes HTML into a description. Where should it be made harmless?', [
      ['On the page, every time a text is shown', 'Right. The program that writes HTML must escape **all** texts from people: names, descriptions and snippets. Most web frameworks do it by default.'],
      ['Nowhere, `ts_headline` removes it', 'You saw that it does not. The image came through.'],
      ['In the database, by refusing the letter `<`', 'Then "for players < 12 years" is refused too, and other places that show texts are still open.'] ]),
    write('Put it all together for the search `loud or small`. Show the `name`, and the `snippet` with `[[` and `]]` around the words. The best rank comes first, then the smaller `id`, and only the first **3**.', { db: 'ranked', solution: `SELECT name, ts_headline('english', description, q,
  'StartSel=[[, StopSel=]]') AS snippet
FROM products, websearch_to_tsquery('english', 'loud or small') AS q
WHERE search @@ q
ORDER BY ts_rank(search, q) DESC, id
LIMIT 3;`, ordered: true, names: true, hint: 'FROM with `q`, WHERE with `@@`, ORDER BY with `ts_rank`, and LIMIT.', done: 'This is the heart of a search page: find, rank, cut to one page, and show why.', mistakes: [
      [/order by id/i, 'This shows the first three by id, not the best three. Sort by `ts_rank(search, q)` first, with DESC.', "SELECT name, ts_headline('english', description, q, 'StartSel=[[, StopSel=]]') AS snippet FROM products, websearch_to_tsquery('english', 'loud or small') AS q WHERE search @@ q ORDER BY id DESC LIMIT 3;"],
      [/^(?!.*limit)/i, 'All matches are listed. The page shows only 3.', "SELECT name, ts_headline('english', description, q, 'StartSel=[[, StopSel=]]') AS snippet FROM products, websearch_to_tsquery('english', 'loud or small') AS q WHERE search @@ q ORDER BY ts_rank(search, q) DESC, id;"] ] }) ] },
] }
