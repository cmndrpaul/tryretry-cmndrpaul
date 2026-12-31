import { chain } from '../chain.ts'
import { ask, check, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { project } from './project.ts'
import { accents, shop, smart, swap, weighted } from './data.ts'

const db = 'smart'
const shopSearch = weighted.replaceAll("'english'", "'shop_english'")
const rewrite = `SELECT p.name
FROM products p, ts_rewrite(
  websearch_to_tsquery('shop_english', 'uke bag'),
  $$ SELECT to_tsquery('shop_english', word),
       to_tsquery('shop_english', means)
     FROM synonyms $$
) AS q
WHERE p.search @@ q;`
const suggest = `CREATE FUNCTION suggest(typed text)
RETURNS TABLE (id int, name text)
LANGUAGE sql STABLE AS $$
  SELECT p.id, p.name
  FROM products p
  WHERE typed <> ''
    AND to_tsvector('simple', p.name)
      @@ to_tsquery('simple', quote_literal(typed) || ':*')
  ORDER BY p.name
  LIMIT 5;
$$;`

export const unit5: Unit = { title: 'Search for real people', lessons: [
  { id: 'postgresql-3-19', title: 'Accents, languages, synonyms', summary: 'Different letters, same meaning', steps: chain(shop.seed, [
    read('Cajón and cajon', 'The shop sells a "Silang Cajón" and a "Duyan Señorita Guitar". Hardly anybody types the accents. For the database, `ó` and `o` are different letters, so these products are not found.\n\nThe extension `unaccent` removes accents. An extension is a package of extra functions. You switch it on once in each database.', `CREATE EXTENSION unaccent;

SELECT name, unaccent(name) AS plain
FROM products
WHERE name <> unaccent(name);`, { db: 'shop' }),
    read('Not allowed in a generated column', 'The first idea is `to_tsvector(\'english\', unaccent(name))`. A query can do that. A generated column refuses it, because the rules of `unaccent` are in a file that could change.\n\nThe clean way is to teach the search itself to remove accents.', `CREATE EXTENSION unaccent;

ALTER TABLE products ADD COLUMN search tsvector
  GENERATED ALWAYS AS (
    to_tsvector('english', unaccent(name))
  ) STORED;`, { db: 'shop', fails: true }),
    { t: 'build', q: '`\'english\'` is a **configuration**: a list of steps for each word. Make your own, called `shop_english`. Copy the English one, and set two steps for words: first `unaccent`, then `english_stem`, which cuts the endings.', start: `CREATE EXTENSION unaccent;

CREATE TEXT SEARCH CONFIGURATION shop_english (COPY = english);
ALTER TEXT SEARCH CONFIGURATION shop_english
  ALTER MAPPING FOR hword, hword_part, word
  WITH `, solution: accents, hint: 'Write the two steps after WITH, in the right order, with a comma between them.', done: '`word` stands for words with other letters than a to z. `hword` and `hword_part` are the same for words with a hyphen. Plain English words already worked, and still do.', checks: [
      check('Accents are removed', '`Cajón` should become `cajon`. Put `unaccent` first after WITH.', "SELECT to_tsvector('shop_english', 'Cajón Señorita')", swap(accents, 'WITH unaccent, english_stem', 'WITH english_stem')),
      check('Endings are still cut', '`Cajónes` should become `cajon`, without the ending. After `unaccent`, the word must go on to `english_stem`.', "SELECT to_tsvector('shop_english', 'Cajónes, melodías and guitars')", swap(accents, 'WITH unaccent, english_stem', 'WITH unaccent, simple')) ] },
    { t: 'build', q: 'Add the column `search` again, now with `shop_english`: `name` with the weight A, `category` with B, `description` with C.', start: `ALTER TABLE products
  ADD COLUMN search tsvector GENERATED ALWAYS AS (

  ) STORED;`, solution: shopSearch, hint: 'The same column as in the lesson about ranking, with another configuration.', done: 'Your own configuration is allowed here, because it is named directly. If you ever change its steps, the column must be created again.', checks: [
      check('A search without accents finds the drum', 'We searched for `senorita` and `cajon` with `shop_english`, and found nothing. Use `shop_english` in all three parts.', "SELECT name FROM products WHERE search @@ websearch_to_tsquery('shop_english', 'senorita or cajon') ORDER BY id", weighted),
      check('The weights are the same as before', 'Name A, category B, description C: please check the three letters.', 'SELECT id, search FROM products ORDER BY id', swap(shopSearch, "category), 'B'", "category), 'C'")) ] },
    read('Other languages', 'PostgreSQL has configurations for about 30 languages, such as `spanish` and `indonesian`. There is none for Filipino or Cebuano. Then use `simple`: it only turns capital letters into small ones.\n\n`simple` is also right for names and codes. The wrong language cuts endings that are not endings.', `SELECT
  to_tsvector('spanish', 'Las guitarras son rojas') AS spanish,
  to_tsvector('english', 'Las guitarras son rojas') AS english,
  to_tsvector('simple', 'Ang mga gitara ay mura') AS simple;`, { db }),
    ask('A shop has texts in English and in Spanish, one language per product. What works?', [
      ['A column with the language of each row, used in `to_tsvector(language, text)`', 'Right. The column has the type `regconfig`. The search then asks with the language that the customer chose.'],
      ['`english` for everything', 'Spanish endings stay on, so "guitarra" and "guitarras" become two different words.'],
      ['Two databases', 'Then every search and every price has to be handled twice. One column is enough.'] ]),
    read('Two words, one meaning', 'People type "uke" for ukulele, and "mic" for microphone. No rule about endings can know that. So the shop has a small table `synonyms`.\n\n`ts_rewrite` takes a query and a SELECT with two columns: what to look for, and what to put in its place. The `$$` signs save you from doubling the quotes inside.', `SELECT ts_rewrite(
  websearch_to_tsquery('shop_english', 'mic cable'),
  $$ SELECT to_tsquery('shop_english', word),
       to_tsquery('shop_english', means)
     FROM synonyms $$
);`, { db }),
    write('Let the customer find a `uke bag`. Show the `name` of the products that match, with the synonyms applied. The FROM already has a place for the query.', { db, start: `SELECT p.name
FROM products p, websearch_to_tsquery('shop_english', 'uke bag') AS q
WHERE p.search @@ q;`, solution: rewrite, hint: 'Wrap the query in `ts_rewrite(..., $$ SELECT ... FROM synonyms $$)`, as in the example.', done: 'The ukulele set with its bag. Look at the searches that found nothing once a month: they tell you which synonyms are missing.', must: [{ has: /ts_rewrite/i, why: 'The right product, but only for this one search. Use `ts_rewrite` with the table `synonyms`, so it works for every word in there.' }], mistakes: [
      [/select word ?, ?means from/i, 'The two columns of the table are plain text, and `ts_rewrite` needs queries. Wrap both in `to_tsquery(\'shop_english\', ...)`.', "SELECT p.name FROM products p, ts_rewrite(websearch_to_tsquery('shop_english', 'uke bag'), $$ SELECT word, means FROM synonyms $$) AS q WHERE p.search @@ q;"] ] }) ]) },

  { id: 'postgresql-3-20', title: 'Typing mistakes', summary: 'pg_trgm finds what looks similar', steps: [
    read('Groups of three letters', 'Full text search needs whole words, spelled right. For `gitar` it finds nothing. The extension `pg_trgm` compares differently: it cuts each word into groups of three letters, called **trigrams**, and counts how many two words share.\n\n`similarity` goes from 0 (nothing in common) to 1 (the same).', `CREATE EXTENSION pg_trgm;

SELECT show_trgm('guitar') AS trigrams,
  similarity('guitar', 'gitar') AS typo,
  similarity('guitar', 'piano') AS other;`, { db: 'shop' }),
    says('What is the similarity here?', "SELECT similarity('guitar', 'GUITAR');", [
      ['1', 'Right. Capital letters are ignored, so all groups are the same.'],
      ['0', 'That would be the case if capital letters mattered. They do not.'],
      ['0.5', 'Every group of three letters is shared, not only half of them.'] ], { db }),
    read('A word in a long name', '`similarity` compares the **whole** texts. A short word against a long name always looks bad, because most groups of the name are missing in the word.\n\n`word_similarity(word, text)` looks for the part of the text that fits best. For names of products, that is what you want.', `SELECT name,
  similarity('ukelele', name) AS whole_name,
  word_similarity('ukelele', name) AS best_part
FROM products
WHERE category = 'Ukuleles';`, { db }),
    write('A customer types `headfones`. Show the **one** product whose name has the best part for it: `name`, and the value as `score`.', { db, solution: `SELECT name, word_similarity('headfones', name) AS score
FROM products
ORDER BY score DESC
LIMIT 1;`, names: true, hint: 'Sort by the best part, the highest first, and take one row.', done: 'The headphones, with 0.5. "Everything above 0.4" is a good first rule. Try it with real searches, and move the line.', mistakes: [
      [/word_similarity ?\( ?name/i, 'The order matters. The typed word comes first, and the longer text second.', "SELECT name, word_similarity(name, 'headfones') AS score FROM products ORDER BY score DESC LIMIT 1;"],
      [/[^_]similarity ?\(/i, 'The product is right, but this compares the whole name, so the score is only 0.24. Use `word_similarity`.', "SELECT name, similarity('headfones', name) AS score FROM products ORDER BY score DESC LIMIT 1;"] ] }),
    read('Did you mean?', 'Better than guessing products is to repair the **word**, and then search as usual. The table `search_words` holds every word of the catalogue, and how many products have it.\n\n`ts_stat` made it: it lists all words of a tsvector column. `simple` keeps the words whole.', `SELECT word, ndoc AS products
FROM ts_stat($$
  SELECT to_tsvector('simple', name) FROM products
$$)
ORDER BY ndoc DESC, word
LIMIT 4;`, { db }),
    read('Similar enough', 'The operator `%` means: the similarity is at least 0.3. That number is a setting, `pg_trgm.similarity_threshold`.\n\nHere single words are compared, so the whole-text comparison is right. Two words are close to `keybord`, and the best one wins.', `SELECT word, similarity(word, 'keybord') AS score
FROM search_words
WHERE word % 'keybord'
ORDER BY score DESC;`, { db }),
    write('Find the best suggestion for `amplifyer`: show only the `word` from `search_words` that is most similar. If two are equally similar, the one in more `products` wins.', { db, solution: `SELECT word FROM search_words
WHERE word % 'amplifyer'
ORDER BY similarity(word, 'amplifyer') DESC, products DESC
LIMIT 1;`, hint: 'WHERE with `%`, ORDER BY with two rules, LIMIT 1.', done: 'Show it as a question: "Did you mean amplifier?" If you replace the word silently, people with a rare but correct word get lost.', must: [{ has: /% ?'amplifyer'|similarity ?\([^)]*\) ?>/i, why: 'Without a limit, you also suggest something for nonsense like `xqzw`. Add `WHERE word % \'amplifyer\'`.' }], mistakes: [
      [/order by products desc/i, 'The number of products comes second. First, the word must be the most similar one.', "SELECT word FROM search_words WHERE length(word) > 4 AND 'amplifyer' % 'amplifyer' ORDER BY products DESC, similarity(word, 'amplifyer') DESC LIMIT 1;"] ] }),
    read('ILIKE with an index at last', 'You remember that a normal index cannot help with `%` at the start. A GIN index on trigrams can. It works for `ILIKE \'%...%\'` and for the similarity operators.\n\nThe marketplace has 8,000 listings. After the column stands `gin_trgm_ops`, the kind of index for trigrams.', `CREATE INDEX listings_title_idx
  ON listings USING gin (title gin_trgm_ops);

EXPLAIN (COSTS OFF)
SELECT id, title FROM listings
WHERE title ILIKE '%tarsis sax%';`, { db: 'fuzzy' }),
    fix('A colleague wants the same index, and gets an error. Fix it, so that the plan shows the index.', { db: 'fuzzy', start: `CREATE INDEX listings_title_idx ON listings USING gin (title);

EXPLAIN (COSTS OFF)
SELECT id, title FROM listings
WHERE title ILIKE '%kestrel flute%';`, solution: `CREATE INDEX listings_title_idx
  ON listings USING gin (title gin_trgm_ops);

EXPLAIN (COSTS OFF)
SELECT id, title FROM listings
WHERE title ILIKE '%kestrel flute%';`, hint: 'GIN has to know how to cut a text into parts.', done: 'The price is a larger index, and slower changes. Use it for names and titles, not for long descriptions.', mistakes: [
      [/on listings ?\( ?title ?\)/i, 'A normal index is allowed, but it cannot help with an unknown beginning. The plan is a Seq Scan.', "CREATE INDEX listings_title_idx ON listings (title); EXPLAIN (COSTS OFF) SELECT id, title FROM listings WHERE title ILIKE '%kestrel flute%';"] ] }),
    ask('With this index, someone searches for `ILIKE \'%55%\'`. What happens?', [
      ['The whole table is read', 'Right. Two letters do not make a group of three, so the index has nothing to look up. Many search pages wait for the third letter.'],
      ['The index finds it at once', 'The index holds groups of three letters, and `55` has only two.'],
      ['An error', 'The query works. It is only slower.'] ]) ] },

  { id: 'postgresql-3-21', title: 'Suggestions while typing', summary: 'Prefix search, and dangerous letters', steps: chain(smart.seed, [
    read('The word is not finished yet', 'Someone types `gui`, and the page should already offer guitars. Full text search can look for the **beginning** of a word: add `:*` in `to_tsquery`.\n\nUse `simple` for this. The English rules cut endings, and a half word has none.', `SELECT name FROM products
WHERE to_tsvector('simple', name)
  @@ to_tsquery('simple', 'gui:*')
ORDER BY name
LIMIT 5;`, { db }),
    write('The customer types `mic`. Show the `name` of all products with a word in the name that starts like this, sorted by name.', { db, solution: `SELECT name FROM products
WHERE to_tsvector('simple', name)
  @@ to_tsquery('simple', 'mic:*')
ORDER BY name;`, ordered: true, hint: 'The example, with another beginning and without a limit.', done: 'It finds the beginning of **any** word in the name, here the last one.', mistakes: [
      [/'mic'/i, 'This looks for the whole word "mic". Add `:*` for "starts with".', "SELECT name FROM products WHERE to_tsvector('simple', name) @@ to_tsquery('simple', 'mic') ORDER BY name;"],
      [/websearch_to_tsquery/i, '`websearch_to_tsquery` ignores the `:*`. Use `to_tsquery` here.', "SELECT name FROM products WHERE to_tsvector('simple', name) @@ websearch_to_tsquery('simple', 'mic:*') ORDER BY name;"] ] }),
    says('Another idea is `ILIKE`. A customer types an underscore. How many of the 22 products are found?', `SELECT COUNT(*) FROM products
WHERE name ILIKE '%' || '_' || '%';`, [
      ['22', 'Right. In LIKE, `_` stands for any letter, and `%` for any text. What a person typed was read as a pattern.'],
      ['0', 'No name has an underscore, but here it does not mean an underscore.'],
      ['1', 'There is one name with a slash, `3/4`. The underscore fits every letter, so all names match.'] ], { db }),
    read('Text is text', '`starts_with` compares plain text, without any special letters. Compare small letters with small letters.\n\nIf you need LIKE, put a backslash before each `%`, `_` and backslash in the typed text. Never put typed text into the SQL itself: pass it as a parameter.', `SELECT name FROM products
WHERE starts_with(lower(name), lower('DUY'))
ORDER BY name;`, { db }),
    fix('A seller types `50%` to see whether a name starts with it. The list shows a product anyway. Fix it with `starts_with`, still ignoring capital letters.', { db, start: `INSERT INTO products (name, category, price, description)
VALUES ('500 Guitar Picks', 'Accessories', 900, 'A box full.'),
  ('50% Off Voucher', 'Accessories', 100, 'A gift.');

SELECT name FROM products
WHERE name ILIKE '50%' || '%';`, solution: `INSERT INTO products (name, category, price, description)
VALUES ('500 Guitar Picks', 'Accessories', 900, 'A box full.'),
  ('50% Off Voucher', 'Accessories', 100, 'A gift.');

SELECT name FROM products
WHERE starts_with(lower(name), lower('50%'));`, hint: '`starts_with(text, beginning)`, with `lower` around both.', done: 'Only the voucher. The same goes for `to_tsquery`: signs like `&` or `(` in typed text need care too.', mistakes: [
      [/starts_with ?\( ?(lower ?\( ?)?'50/i, 'The order is: first the text, then the beginning.', "INSERT INTO products (name, category, price, description) VALUES ('50% Off Voucher', 'Accessories', 100, 'A gift.'); SELECT name FROM products WHERE starts_with(lower('50%'), lower(name));"] ] }),
    read('Typed text and :*', '`to_tsquery` fails on two words, or on a sign like `(`. `quote_literal` puts the text into single quotes, and inside them `to_tsquery` takes everything as words.\n\nThe result means: these words, one after the other, and each may be only a beginning.', `SELECT
  to_tsquery('simple', quote_literal('acoustic gui') || ':*') AS two,
  to_tsquery('simple', quote_literal('d-20 (') || ':*') AS sign;`, { db }),
    { t: 'build', q: `Build the function \`suggest(typed)\`. It returns \`id\` and \`name\` of at most **5** products, sorted by name, with words in the name that start like the typed text.\n\nAn empty text gives no rows, and no error.`, start: `CREATE FUNCTION suggest(typed text)
RETURNS TABLE (id int, name text)
LANGUAGE sql STABLE AS $$

$$;`, solution: suggest, hint: 'Join the pieces: `to_tsvector(\'simple\', p.name) @@ to_tsquery(\'simple\', quote_literal(typed) || \':*\')`, and `typed <> \'\'`.', done: 'The page calls it after each letter. In a real shop, wait for a short pause in typing first, so you do not ask ten times for one word.', checks: [
      check('It finds the beginning of a word', "We called `suggest('piano')` and `suggest('uku')`. Use `:*` after the typed text.", "SELECT id, name FROM suggest('uku')", swap(suggest, "|| ':*'", "|| ''")),
      check('At most 5, sorted by name', "`suggest('gui')` has seven matches. Only the first five by name should come back.", "SELECT name FROM suggest('gui')", swap(suggest, '  LIMIT 5;', ';')),
      check('Two words work', "`suggest('drum ki')` failed or found nothing. Put `quote_literal` around the typed text.", "SELECT name FROM suggest('drum ki')", swap(suggest, 'quote_literal(typed)', "replace(typed, ' ', '')")),
      check('Strange signs are harmless', "`suggest('usb (')` stopped with an error. Use `quote_literal`, so signs are not read as operators.", "SELECT name FROM suggest('usb (')", swap(suggest, 'quote_literal(typed)', "replace(typed, ' ', ' <-> ')")),
      check('An empty box gives nothing', "`suggest('')` should return no rows, without an error. Add `typed <> ''`.", "SELECT COUNT(*) FROM suggest('')", swap(suggest, "typed <> ''\n    AND ", '')) ] },
    ask('Why does this use `simple`, and not `shop_english`?', [
      ['English rules would change the half-typed word', 'Right. The English list has `acoust` for "acoustic". Someone who has typed `acousti` would find nothing, because that is longer than the word in the list.'],
      ['`simple` is needed for every search', 'For finished words, the English rules are better: they find "guitar" and "guitars" together.'],
      ['`:*` does not work with other configurations', 'It works with all of them. The question is what happens to the word before.'] ]) ]) },

  { id: 'postgresql-3-22', title: 'Filters with numbers', summary: 'Counts next to each filter', steps: [
    read('How many are there?', 'Next to the results, a shop shows filters with a number: "Guitars (7), Accessories (2)". These counts are called **facets**. They count the **found** products, not the whole shop.\n\nSo it is the same search, with GROUP BY.', `SELECT category, COUNT(*) AS products
FROM products, websearch_to_tsquery('english', 'guitar') AS q
WHERE search @@ q
GROUP BY category
ORDER BY products DESC, category;`, { db: 'ranked' }),
    write('Show the facets for the search `small or light`: `category` and `products`, the largest first, then by category.', { db: 'ranked', solution: `SELECT category, COUNT(*) AS products
FROM products, websearch_to_tsquery('english', 'small or light') AS q
WHERE search @@ q
GROUP BY category
ORDER BY COUNT(*) DESC, category;`, ordered: true, names: true, hint: 'Only the typed text is different from the example.', done: 'Four categories. A category without a match is not in the list, so the page never offers a filter that leads to nothing.', mistakes: [
      [/^(?!.*@@)/i, 'This counts the whole shop. Keep the condition `search @@ q`.', 'SELECT category, COUNT(*) AS products FROM products GROUP BY category ORDER BY products DESC, category;'] ] }),
    read('Ranges of prices', 'Prices are all different, so you count them in ranges. `FILTER` counts only some of the rows, and gives several counts in one line.\n\nLet the ranges touch without a gap: up to but not including 5,000, then from 5,000 on.', `SELECT
  COUNT(*) FILTER (WHERE price < 5000) AS low,
  COUNT(*) FILTER (WHERE price >= 5000 AND price < 15000) AS middle,
  COUNT(*) FILTER (WHERE price >= 15000) AS high
FROM products, websearch_to_tsquery('english', 'guitar') AS q
WHERE search @@ q;`, { db: 'ranked' }),
    write('On the marketplace, count the listings with `violin` in the title. Show the `color` from `attrs`, the number of `listings`, and with FILTER how many of them cost less than 5000, as `cheap`. Sort by color.', { db: 'market', solution: `SELECT attrs->>'color' AS color,
  COUNT(*) AS listings,
  COUNT(*) FILTER (WHERE price < 5000) AS cheap
FROM listings
WHERE title ILIKE '%violin%'
GROUP BY attrs->>'color'
ORDER BY color;`, ordered: true, names: true, hint: 'Group by the color as text. FILTER stands directly after `COUNT(*)`.', done: 'A facet from a JSON key works like any other column.', mistakes: [
      [/and price < 5000/i, 'With the price in WHERE, the column `listings` counts only the cheap ones too. Put it into FILTER.', "SELECT attrs->>'color' AS color, COUNT(*) AS listings, COUNT(*) FILTER (WHERE price < 5000) AS cheap FROM listings WHERE title ILIKE '%violin%' AND price < 5000 GROUP BY attrs->>'color' ORDER BY color;"],
      [/attrs ?-> ?'color'/i, 'The single arrow gives JSON with quotes around each color. Use `->>`.', "SELECT attrs->'color' AS color, COUNT(*) AS listings, COUNT(*) FILTER (WHERE price < 5000) AS cheap FROM listings WHERE title ILIKE '%violin%' GROUP BY attrs->'color' ORDER BY color;"] ] }),
    read('A filter ignores itself', 'A customer has chosen "Guitars" and "up to 15,000". If the category counts used the category filter too, only "Guitars" would be left. Nobody could switch to another category.\n\nThe rule: each facet uses the search and all **other** filters, but not its own.', `SELECT category, COUNT(*) AS products
FROM products, websearch_to_tsquery('english', 'guitar') AS q
WHERE search @@ q
  AND price <= 15000        -- the other filter stays
  -- AND category = 'Guitars'  its own filter is left out
GROUP BY category
ORDER BY category;`, { db: 'ranked' }),
    fix('A customer searched for `small or loud`, and chose the category `Drums` and a price **up to 6000**. This is the facet for the categories. It shows only Drums. Fix it, and keep the order.', { db: 'ranked', start: `SELECT category, COUNT(*) AS products
FROM products, websearch_to_tsquery('english', 'small or loud') AS q
WHERE search @@ q
  AND category = 'Drums'
  AND price <= 6000
GROUP BY category
ORDER BY category;`, solution: `SELECT category, COUNT(*) AS products
FROM products, websearch_to_tsquery('english', 'small or loud') AS q
WHERE search @@ q
  AND price <= 6000
GROUP BY category
ORDER BY category;`, ordered: true, names: true, hint: 'Which condition is the facet itself?', done: 'Now the page can offer Keyboards and Microphones too.', mistakes: [
      [/^(?!.*6000)/i, 'The price is another filter, and it must stay. Otherwise the page promises products that do not appear after the click.', "SELECT category, COUNT(*) AS products FROM products, websearch_to_tsquery('english', 'small or loud') AS q WHERE search @@ q GROUP BY category ORDER BY category;"] ] }),
    read('"9 results", in the same query', 'The page also shows how many products were found in total, although it lists only three. `COUNT(*) OVER ()` is a window over **all** found rows. It is counted before LIMIT cuts the list.\n\nThe price: the database must find every match, also for page 1. For very large results, many websites show "1,000+".', `SELECT name, COUNT(*) OVER () AS total
FROM products, websearch_to_tsquery('english', 'guitar') AS q
WHERE search @@ q
ORDER BY ts_rank(search, q) DESC, id
LIMIT 3;`, { db: 'ranked' }),
    gap('Complete the first page of a search, with the total number.', `SELECT name, COUNT(*) ___ AS total
FROM products,
  websearch_to_tsquery('english', 'stage') AS q
WHERE search ___ q
ORDER BY ts_rank(search, q) ___, id
LIMIT 2;`, 'Find, count, rank and cut, in one query.', [
      [['OVER ()', 'Empty brackets mean: all found rows together, and each row stays.'], ['FILTER ()', 'FILTER chooses which rows a total counts. It does not keep the single rows.'], ['ALL', 'There is no such form. A plain COUNT would need GROUP BY next to other columns.']],
      [['@@', 'The list of words matches the query.'], ['@>', 'Contains is for JSON and arrays.'], ['=', 'A list of words is never equal to a query.']],
      [['DESC', 'The best rank first.'], ['ASC', 'Then the worst match is on top.'], ['LAST', 'That word belongs to `NULLS LAST`.']] ], { db: 'ranked' }) ] },
  project,
] }
