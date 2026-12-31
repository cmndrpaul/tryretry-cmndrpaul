import { chain } from '../chain.ts'
import { ask, check, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { accents, byIndex, swap } from './data.ts'
import { answer, column, facets, indexes, match, meant, page, searchQuery, stock, suggest, synonymTable, table, wordList } from './store.ts'

const drum = "INSERT INTO products (name, category, price, description) VALUES ('Lantaw Cajón', 'Drums', 4900, 'Warm bass, for the stage.');"

export const unit6: Unit = { title: 'Your project', lessons: [
  { id: 'postgresql-3-build', title: 'Build a product search engine', summary: 'Find, rank, filter and forgive mistakes', project: true, built: 'product search', file: 'my-product-search.sql', ending: "-- Try it: a synonym, a typing mistake, and a filter inside the JSON attributes\nSELECT * FROM search_page('uke');\nSELECT did_you_mean('acustic gitar');\nSELECT jsonb_pretty(search_json('guitar', NULL, 20000, '{\"pickup\": true}'));", steps: chain('', [
    read('One box, one answer', 'The music shop gets a new website, with one search box. People type "uke", "senorita" and "acustic gitar", and expect guitars and ukuleles. They want filters with numbers, and more results without waiting.\n\nMany shops rent an extra search service for this. You will build it in PostgreSQL, where the products already are. Each step keeps what you made before, and at the end you download the script.'),
    { t: 'build', q: 'Start with the table `products`: `id` (counts by itself), `name`, `category`, `price` (2 decimals, more than 0), `description` (empty text by default) and `attrs` (`jsonb`, an empty document by default).\n\nEverything is required. `attrs` must always be a document, never a list or a single word.', start: 'CREATE TABLE products (\n  \n);', solution: table, hint: "The last rule is a CHECK with `jsonb_typeof(attrs) = 'object'`.", done: 'Free attributes, but in a fixed frame.', checks: [
      check('A product is saved with its defaults', 'We gave only a name, a category and a price. Check the column names, and the defaults of `description` and `attrs`.', "INSERT INTO products (name, category, price) VALUES ('Lantaw Violin', 'Violins', 9800); SELECT id, name, category, price, description, attrs FROM products", swap(table, " DEFAULT ''", '').replace('description text NOT NULL', 'description text')),
      check('A price of 0 is refused', 'Add `CHECK (price > 0)`.', "INSERT INTO products (name, category, price) VALUES ('Lantaw Violin', 'Violins', 0)", swap(table, ' CHECK (price > 0)', ''), '23514'),
      check('A list as attributes is refused', '`["red"]` was saved as `attrs`. Add the CHECK on the type.', `INSERT INTO products (name, category, price, attrs) VALUES ('Lantaw Violin', 'Violins', 9800, '["red"]')`, swap(table, "\n    CHECK (jsonb_typeof(attrs) = 'object')", ''), '23514'),
      check('Attributes cannot be NULL', 'NULL would make `attrs || ...` lose everything later. Add NOT NULL.', "INSERT INTO products (name, category, price, attrs) VALUES ('Lantaw Violin', 'Violins', 9800, NULL)", swap(table, "attrs jsonb NOT NULL DEFAULT '{}'", "attrs jsonb DEFAULT '{}'"), '23502') ] },
    { t: 'build', q: 'Now the rules for words. Switch on the extension `unaccent`. Then create the text search configuration `shop_english`: a copy of the English one that removes accents first, and cuts endings after that.', start: '', solution: accents, hint: 'CREATE EXTENSION, CREATE TEXT SEARCH CONFIGURATION with COPY, and ALTER ... ALTER MAPPING FOR hword, hword_part, word WITH two steps.', done: 'Every other piece will use this one name. If the shop adds a rule later, it has one place.', checks: [
      check('Accents are removed', '`Señorita` should become `senorita`. Put `unaccent` first after WITH.', "SELECT to_tsvector('shop_english', 'Señorita Cajón')", swap(accents, 'WITH unaccent, english_stem', 'WITH english_stem')),
      check('Endings are cut after that', '`Cajónes` should become `cajon`. After `unaccent`, the word goes to `english_stem`.', "SELECT to_tsvector('shop_english', 'Cajónes and guitars')", swap(accents, 'WITH unaccent, english_stem', 'WITH unaccent, simple')) ] },
    { t: 'build', q: 'Add the column `search` to `products`. It is generated with `shop_english` from the `name` (weight **A**), the `category` (**B**) and the `description` (**C**).', start: 'ALTER TABLE products\n', solution: column, hint: '`GENERATED ALWAYS AS (...) STORED`, with three times `setweight(to_tsvector(...), ...)`, joined with `||`.', done: 'Nobody has to remember to update the search. A changed name is found right away.', checks: [
      check('All three texts are in the list', 'We added a drum, and looked at its list of words. Use name, category and description, with `shop_english`.', `${drum} SELECT strip(search) FROM products`, swap(column, "setweight(to_tsvector('shop_english', category), 'B') ||\n    ", '')),
      check('The weights are A, B and C', 'The words are there, but with other letters. Name A, category B, description C.', `${drum} SELECT ts_filter(search, '{a}'), ts_filter(search, '{b}'), ts_filter(search, '{c}') FROM products`, swap(column, "category), 'B'", "category), 'A'")),
      check('It follows a change', 'We changed the name, and the list stayed old. It must be a generated column.', `${drum} UPDATE products SET name = 'Lantaw Tambourine'; SELECT search FROM products`, `ALTER TABLE products ADD COLUMN search tsvector;
CREATE FUNCTION fill() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.search := setweight(to_tsvector('shop_english', NEW.name), 'A') || setweight(to_tsvector('shop_english', NEW.category), 'B') || setweight(to_tsvector('shop_english', NEW.description), 'C'); RETURN NEW; END; $$;
CREATE TRIGGER fill BEFORE INSERT ON products FOR EACH ROW EXECUTE FUNCTION fill();`) ] },
    { t: 'build', given: stock, q: 'We typed the catalogue: 22 products. Now the indexes for three questions:\n\nWhich products match a search in `search`? Which documents in `attrs` **contain** a piece (only `@>` is used, so take the small kind)? And which products of one `category` cost less than a price?', start: '', solution: indexes, hint: 'Two GIN indexes, one of them with `jsonb_path_ops`, and a normal one on two columns, with the `=` column first.', done: 'Three questions, three indexes, and not one more.', checks: [
      check('A search uses an index', 'The plan for `search @@ ...` has no index. Create a GIN index on `search`.', byIndex("SELECT id FROM products WHERE search @@ to_tsquery('shop_english', 'guitar')"), swap(indexes, 'CREATE INDEX products_search_idx\n  ON products USING gin (search);\n', '')),
      check('The attributes use an index', 'The plan for `attrs @> ...` has no index. Create a GIN index on `attrs`.', byIndex(`SELECT id FROM products WHERE attrs @> '{"pickup": true}'`), swap(indexes, 'CREATE INDEX products_attrs_idx\n  ON products USING gin (attrs jsonb_path_ops);\n', '')),
      check('It is the small kind', 'The index on `attrs` is the large one, which also knows single keys. Add `jsonb_path_ops`.', "SELECT COUNT(*) FROM pg_indexes WHERE tablename = 'products' AND indexdef LIKE '%jsonb_path_ops%'", swap(indexes, ' jsonb_path_ops', '')),
      check('Category and price use an index', 'The plan for a category with a price limit has no index that starts with the category.', "SELECT COUNT(*) > 0 AS ready FROM pg_indexes WHERE tablename = 'products' AND indexdef LIKE '%(category, price%'", swap(indexes, '(category, price)', '(price, category)')) ] },
    { t: 'build', given: synonymTable, q: 'We typed the table `synonyms`. Create the function `search_query(typed text)`, which returns a `tsquery`. It prepares what a person typed with `websearch_to_tsquery` and `shop_english`, and replaces the synonyms with `ts_rewrite`.', start: `CREATE FUNCTION search_query(typed text)
RETURNS tsquery
LANGUAGE sql STABLE AS $$

$$;`, solution: searchQuery, hint: 'Inside the function, `$$` is taken already. Write the SELECT for the synonyms in single quotes, and double the quotes inside: `\'\'shop_english\'\'`.', done: 'All other functions call this one. So "uke" means the same everywhere.', checks: [
      check('Typed text becomes a query', "`search_query('\"nylon strings\" -guitar')` should understand quotes and the minus. Use `websearch_to_tsquery`.", `SELECT id FROM products WHERE search @@ search_query('"nylon strings" -guitar') ORDER BY id`, swap(searchQuery, 'websearch_to_tsquery', 'plainto_tsquery')),
      check('Synonyms are replaced', "`search_query('uke or amp')` should ask for ukulele and amplifier. Use `ts_rewrite` with the table.", "SELECT id, name FROM products WHERE search @@ search_query('uke or amp') ORDER BY id", `CREATE FUNCTION search_query(typed text) RETURNS tsquery LANGUAGE sql STABLE AS $$ SELECT websearch_to_tsquery('shop_english', typed) $$;`),
      check('A new synonym works at once', 'We added `squeezebox` for keyboard to the table, and the function did not know it. Read the synonyms from the table.', "INSERT INTO synonyms VALUES ('squeezebox', 'keyboard'); SELECT id FROM products WHERE search @@ search_query('squeezebox') ORDER BY id", `CREATE FUNCTION search_query(typed text) RETURNS tsquery LANGUAGE sql STABLE AS $$ SELECT ts_rewrite(ts_rewrite(ts_rewrite(ts_rewrite(websearch_to_tsquery('shop_english', typed), 'uke', 'ukulel'), 'amp', 'amplifi'), 'mic', 'microphon'), 'headset', 'headphon') $$;`),
      check('Strange text is no problem', "`search_query('guitar & ( ')` stopped with an error. `websearch_to_tsquery` never does.", "SELECT COUNT(*) FROM products WHERE search @@ search_query('guitar & (  ')", swap(searchQuery, "websearch_to_tsquery('shop_english', typed)", "CASE WHEN typed ~ '[&(]' THEN to_tsquery('shop_english', typed) ELSE websearch_to_tsquery('shop_english', typed) END")) ] },
    { t: 'build', q: `The center of the engine: \`match_products(typed, in_category, max_price, wanted)\` returns the \`id\` and the \`rank\` of every product that fits. We typed the part that finds them. An empty search finds all products, with the rank 0.

Write the three filters. \`in_category\` and \`max_price\` are only used when they are not NULL. \`wanted\` is a document that \`attrs\` must contain.`, start: swap(match, `
  WHERE (in_category IS NULL OR p.category = in_category)
    AND (max_price IS NULL OR p.price <= max_price)
    AND p.attrs @> wanted;`, '\n  WHERE '), solution: match, hint: 'The pattern for a filter that can be missing: `(x IS NULL OR column = x)`.', done: 'Every document contains `{}`, so an empty filter lets everything through. The two halves with UNION ALL let a real search use the index, and an empty one skip it.', checks: [
      check('A search without filters', "`match_products('guitar')` should return nine products, with their ranks. A filter that is NULL must not remove anything.", "SELECT id, rank FROM match_products('guitar') ORDER BY id", swap(match, '(in_category IS NULL OR p.category = in_category)', 'p.category = in_category')),
      check('The category filter', "`match_products('guitar', 'Accessories')` should return two products.", "SELECT id, rank FROM match_products('guitar', 'Accessories') ORDER BY id", swap(match, '(in_category IS NULL OR p.category = in_category)\n    AND ', '')),
      check('The price limit, including the limit itself', "With a limit of 6800, the guitar for exactly 6800 belongs to the result.", "SELECT id FROM match_products('guitar', NULL, 6800) ORDER BY id", swap(match, 'p.price <= max_price', 'p.price < max_price')),
      check('The attributes', "We asked for guitars with `{\"pickup\": true}`, and got others too. `attrs` must contain `wanted`.", `SELECT id FROM match_products('guitar', NULL, NULL, '{"pickup": true}') ORDER BY id`, swap(match, '\n    AND p.attrs @> wanted', '')),
      check('An empty search shows everything', "`match_products('', 'Drums')` should return the three drums with the rank 0.", "SELECT id, rank FROM match_products('', 'Drums') ORDER BY id", swap(match, 'WHERE numnode(q) = 0', 'WHERE numnode(q) = 0 AND s.id < 20')) ] },
    { t: 'build', q: `Now what the customer sees. \`search_page(...)\` takes the same filters, and returns \`id\`, \`name\`, \`price\`, \`rank\` and \`snippet\` for at most **5** products: the best rank first, then the smaller \`id\`. The snippet is made from the description, with \`[[\` and \`]]\` around the words.

For the next page, it gets the \`rank\` and the \`id\` of the last row as \`after_rank\` and \`after_id\`. Without them, it shows the first page.`, start: swap(swap(page, `
  WHERE after_rank IS NULL
    OR m.rank < after_rank
    OR (m.rank = after_rank AND p.id > after_id)
  ORDER BY m.rank DESC, p.id
  LIMIT 5;`, '\n  '), `,
    ts_headline('shop_english', p.description,
      search_query(typed), 'StartSel=[[, StopSel=]]')`, ',\n    '), solution: page, hint: 'The rank goes down and the id goes up, so one pair is not enough here. After the last row means: a smaller rank, **or** the same rank and a larger id.', done: 'Rounding the rank in `match_products` was on purpose: the website sends the number back, and it must be exactly the same.', checks: [
      check('The first page, best first', "`search_page('guitar')` should return five rows. Check the order: rank with DESC, then `id`.", "SELECT id, name, price, rank FROM search_page('guitar')", swap(page, 'ORDER BY m.rank DESC, p.id', 'ORDER BY m.rank, p.id')),
      check('The found words are marked', 'The snippet should come from `ts_headline`, with the configuration `shop_english`, and `[[` and `]]` around the words.', "SELECT snippet FROM search_page('uke or cajon')", swap(page, ", 'StartSel=[[, StopSel=]]'", '')),
      check('The second page starts after the first', 'The first page ended with the rank 0.6687 and the id 3. The next one starts with id 5, which has the same rank.', "SELECT id, rank FROM search_page('guitar', after_rank => 0.6687, after_id => 3)", swap(page, '\n    OR (m.rank = after_rank AND p.id > after_id)', '')),
      check('Pages work together with filters', "We asked for the second page of all products up to 5000. Pass all four filters to `match_products`.", "SELECT id FROM search_page('', max_price => 5000, after_rank => 0, after_id => 14)", swap(page, 'in_category, max_price, wanted) AS m', 'in_category, NULL, wanted) AS m')) ] },
    ask('The website could also ask for page 3 with OFFSET 10. Why does `search_page` want the last rank and id instead?', [
      ['So nobody sees a product twice, or misses one', 'Right. If a product is added or sold out while someone reads, the places move, but "after this row" stays true.'],
      ['Because OFFSET does not work in functions', 'It works, and that is why many people use it. The problem comes when the data changes.'],
      ['Because the search is faster then', 'Here not by much: to rank the results, every match is looked at anyway. The stable pages are the reason.'] ]),
    { t: 'build', q: `The filters with numbers. \`search_facets(...)\` returns \`facet\`, \`value\` and \`products\`. The part for the category is typed: it passes NULL instead of its own filter.

Add the second part with UNION ALL: the facet \`price\` with the values \`under 5000\`, \`5000 to 15000\` (15000 itself is not in it) and \`15000 and more\`. It uses all filters except its own.`, start: `CREATE FUNCTION search_facets(
  typed text,
  in_category text DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  wanted jsonb DEFAULT '{}'
)
RETURNS TABLE (facet text, value text, products bigint)
LANGUAGE sql STABLE AS $$
  SELECT 'category', p.category, COUNT(*)
  FROM match_products(typed, NULL, max_price, wanted) AS m
  JOIN products p ON p.id = m.id
  GROUP BY p.category
  UNION ALL

$$;`, solution: facets, hint: 'A CASE turns the price into one of the three texts, and `GROUP BY 2` groups by it. Which value does `match_products` get instead of `max_price`?', done: 'Both facets reuse `match_products`. That is why the numbers always agree with the list.', checks: [
      check('The categories', "`search_facets('guitar')` should count 7 guitars and 2 accessories. Keep the typed part as it is.", "SELECT value, products FROM search_facets('guitar') WHERE facet = 'category' ORDER BY value", swap(facets, "SELECT 'category', p.category, COUNT(*)\n  FROM match_products(typed, NULL", "SELECT 'category', p.category, COUNT(*)\n  FROM match_products('', NULL")),
      check('The price ranges', 'We counted all 22 products. A price of exactly 15000 or 5000 belongs to the higher range, and the texts must be as in the task.', "UPDATE products SET price = 15000 WHERE id = 1; UPDATE products SET price = 5000 WHERE id = 11; SELECT value, products FROM search_facets('') WHERE facet = 'price' ORDER BY value", swap(facets, 'WHEN p.price < 15000', 'WHEN p.price <= 15000')),
      check('The price facet ignores its own filter', 'With a limit of 5000, the higher ranges disappeared. Pass NULL for `max_price` in the second part.', "SELECT value, products FROM search_facets('guitar', NULL, 5000) WHERE facet = 'price' ORDER BY value", swap(facets, 'match_products(typed, in_category, NULL, wanted)', 'match_products(typed, in_category, max_price, wanted)')),
      check('It keeps the other filters', 'The price ranges should count only the chosen category and attributes.', `SELECT value, products FROM search_facets('guitar', 'Guitars', NULL, '{"strings": 6}') WHERE facet = 'price' ORDER BY value`, swap(facets, 'match_products(typed, in_category, NULL, wanted)', "match_products(typed, NULL, NULL, wanted)")) ] },
    { t: 'build', q: `For typing mistakes, the engine needs a list of its own words. Switch on \`pg_trgm\`. Then create the materialized view \`search_words\` with \`word\` and \`products\` (in how many products it is), for all words with at least **3** letters. We typed the inner query: since version 17, a materialized view needs the names with \`public.\` there.

Add an index that helps the operator \`%\` on \`word\`.`, start: `CREATE MATERIALIZED VIEW search_words AS
SELECT
FROM ts_stat($$
  SELECT to_tsvector('simple',
    public.unaccent(name || ' ' || description))
  FROM public.products
$$)
WHERE ;
`, solution: wordList, hint: '`ts_stat` gives `word` and `ndoc`. For the index, use GIN with `gin_trgm_ops`.', done: 'Refresh it once a night with `REFRESH MATERIALIZED VIEW search_words`. New words are not needed in the same second.', checks: [
      check('The words and their numbers', 'Check the two columns `word` and `products`. "guitar" is in 9 products.', "SELECT word, products FROM search_words WHERE length(word) >= 3 ORDER BY word", swap(wordList, 'ndoc AS products', 'nentry AS products')),
      check('No words with one or two letters', 'Words like "a" and "in" are in the list. They would be suggested for everything.', "SELECT COUNT(*) FROM search_words WHERE length(word) < 3", swap(wordList, 'length(word) >= 3', 'length(word) >= 2')),
      check('It can be refreshed', 'It must be a MATERIALIZED VIEW, so that a nightly job can refresh it.', "REFRESH MATERIALIZED VIEW search_words; SELECT COUNT(*) FROM pg_matviews WHERE matviewname = 'search_words'", swap(wordList, 'MATERIALIZED VIEW', 'TABLE')),
      check('Similar words are found with an index', 'The plan for `word % ...` has no index. Create a GIN index with `gin_trgm_ops`.', byIndex("SELECT word FROM search_words WHERE word % 'gitar'"), swap(wordList, 'USING gin (word gin_trgm_ops)', '(word)')) ] },
    { t: 'build', q: `Create \`did_you_mean(typed)\`. It returns the typed text with each word replaced by the most similar one from \`search_words\`. If two are equally similar, take the one in more products, then the first in the alphabet. A word without anything similar stays as it is.

We typed the frame. It cuts the text at the spaces, and \`WITH ORDINALITY\` gives each word its place, so \`string_agg\` can put them back in order. Write the small query inside \`COALESCE\`.`, start: swap(meant, `
      (SELECT w.word FROM search_words w
       WHERE w.word % t.word
       ORDER BY similarity(w.word, t.word) DESC,
         w.products DESC, w.word
       LIMIT 1),`, `
      (SELECT
       ),`), solution: meant, hint: '`WHERE w.word % t.word`, ORDER BY with three rules, and LIMIT 1.', done: 'A word that is spelled right is most similar to itself, so it stays.', checks: [
      check('Mistakes are repaired', "`did_you_mean('acustic gitar')` should give `acoustic guitar`.", "SELECT did_you_mean('acustic gitar')", swap(meant, 'ORDER BY similarity(w.word, t.word) DESC,\n         w.products DESC, w.word', 'ORDER BY w.products DESC, w.word DESC').replace('w.word % t.word', 'w.word %> t.word OR true')),
      check('The most similar word wins', "`did_you_mean('drumm')` should give `drum`, not `drumming`.", "SELECT did_you_mean('drumm')", swap(meant, 'ORDER BY similarity(w.word, t.word) DESC,\n         w.products DESC, w.word', 'ORDER BY length(w.word) DESC, w.word')),
      check('Unknown words stay', "`did_you_mean('xqzw guitar')` should give `xqzw guitar`. Only accept words with the operator `%`.", "SELECT did_you_mean('xqzw guitar')", swap(meant, '\n       WHERE w.word % t.word', '')) ] },
    { t: 'build', q: `Suggestions while typing: \`suggest(typed)\` returns \`id\` and \`name\` of at most **5** products, sorted by name, with words in the name that start like the typed text.

You built it in a lesson. This time, \`sen\` must also find \`Señorita\`, and an empty text gives no rows.`, start: `CREATE FUNCTION suggest(typed text)
RETURNS TABLE (id int, name text)
LANGUAGE sql STABLE AS $$

$$;`, solution: suggest, hint: 'Use `unaccent` on both sides. In a query, unlike in a generated column, that is allowed.', done: 'For a very large catalogue, you would keep these words in a column with an index, like `search`.', checks: [
      check('The beginning of any word', "`suggest('uku')` should find both ukuleles.", "SELECT id, name FROM suggest('uku')", swap(suggest, "|| ':*'", "|| ''")),
      check('At most 5, sorted by name', "`suggest('gui')` should return the first five by name.", "SELECT name FROM suggest('gui')", swap(suggest, 'ORDER BY p.name', 'ORDER BY p.id')),
      check('Accents do not matter', "`suggest('sen')` and `suggest('CAJÓ')` should find something. Use `unaccent` for the name and for the typed text.", "SELECT name FROM suggest('sen') UNION ALL SELECT name FROM suggest('CAJÓ')", swap(suggest, 'unaccent(p.name)', 'p.name')),
      check('Empty and strange texts are harmless', "`suggest('')` or `suggest('usb (')` stopped with an error.", "SELECT name FROM suggest('usb (') UNION ALL SELECT name FROM suggest('')", swap(suggest, "typed <> ''\n    AND ", '')) ] },
    { t: 'build', q: `The last piece: one call, one answer. \`search_json(...)\` returns a document with \`total\`, \`did_you_mean\`, \`items\` and \`categories\`. We typed the first two. A suggestion only comes when nothing was found.

Write the other two. \`items\` is the list of the rows from \`search_page\`, best first (\`to_jsonb(i)\` turns a whole row into a document). \`categories\` is a document such as \`{"Guitars": 7}\` from \`search_facets\`. Without results, they are \`[]\` and \`{}\`.`, start: swap(swap(answer, `
      SELECT COALESCE(jsonb_agg(to_jsonb(i)
        ORDER BY i.rank DESC, i.id), '[]')
      FROM search_page(typed, in_category, max_price,
        wanted, after_rank, after_id) AS i),`, '\n      ),'), `
      SELECT COALESCE(jsonb_object_agg(value, products), '{}')
      FROM search_facets(typed, in_category, max_price, wanted)
      WHERE facet = 'category')`, '\n      )'), solution: answer, hint: '`jsonb_agg` with its own ORDER BY for the list, `jsonb_object_agg(value, products)` for the document, and COALESCE around both.', done: 'The website needs one short query with parameters. All the thinking happens next to the data.', checks: [
      check('The items', "`search_json('uke')` should have both ukuleles in `items`, each with id, name, price, rank and snippet.", "SELECT search_json('uke')->'items'", swap(answer, 'jsonb_agg(to_jsonb(i)', 'jsonb_agg(to_jsonb(i.name)')),
      check('The best come first', 'The list has another order than `search_page`. Put ORDER BY inside `jsonb_agg`: rank with DESC, then id.', "SELECT jsonb_path_query_array(search_json('guitar'), '$.items[*].id')", swap(answer, 'ORDER BY i.rank DESC, i.id', 'ORDER BY i.id DESC')),
      check('The categories', "`search_json('guitar')` should have `{\"Guitars\": 7, \"Accessories\": 2}` under `categories`. Only take the facet `category`.", "SELECT search_json('guitar')->'categories'", swap(answer, "\n      WHERE facet = 'category'", '')),
      check('Filters and pages are passed on', 'We asked for the second page of all products up to 5000. Pass all six values to `search_page`.', "SELECT jsonb_path_query_array(search_json('', NULL, 5000, '{}', 0, 14), '$.items[*].id')", swap(answer, 'wanted, after_rank, after_id) AS i', 'wanted) AS i')),
      check('No result is still a good answer', "For `acustic gitar`, `items` should be `[]`, `categories` `{}`, and `did_you_mean` should help.", "SELECT search_json('acustic gitar')", swap(answer, "SELECT COALESCE(jsonb_agg(to_jsonb(i)\n        ORDER BY i.rank DESC, i.id), '[]')", 'SELECT jsonb_agg(to_jsonb(i)\n        ORDER BY i.rank DESC, i.id)')) ] },
    write('Try it like a customer. Someone types `mic`, and wants to pay at most **5000**. Show the `name` and the `snippet` from `search_page`.', { db: 'finished', solution: `SELECT name, snippet
FROM search_page('mic', max_price => 5000);`, names: true, hint: 'You can name a value: `max_price => 5000`. Then you can leave out the ones before it.', done: 'The microphone first, then two cables for it. The synonym, the rank, the filter and the snippet all worked in one line.', mistakes: [
      [/search_page ?\( ?'mic' ?, ?5000/i, 'The second value is the category. Write `max_price => 5000`, or put a NULL in between.', "SELECT name, snippet FROM search_page('mic', 5000);"],
      [/search_page ?\( ?'mic' ?\)/i, 'The microphone for 5600 is too expensive for this customer. Add the limit.', "SELECT name, snippet FROM search_page('mic');"] ] }),
    write('One more. A customer wants a guitar with **12** strings, and types only `guitar`. Show the `name` and the `price` from `search_page`, with the filter on the attributes.', { db: 'finished', solution: `SELECT name, price
FROM search_page('guitar', wanted => '{"strings": 12}');`, names: true, hint: 'The value for `wanted` is a small JSON document.', done: 'No code was written for "strings". Any attribute that the shop adds tomorrow can be filtered the same way.', mistakes: [
      [/"strings" ?: ?"12"/, 'The number is stored without quotes, so the word "12" finds nothing.', `SELECT name, price FROM search_page('guitar', wanted => '{"strings": "12"}');`],
      [/like '%12%'|t-12/i, 'This looks for 12 in the name. Another guitar may have 12 strings without saying so. Ask the attributes.', "SELECT name, price FROM search_page('t-12 or d-20');"] ] }),
    read('What you can say at work', 'You built a search that ranks, filters, counts, forgives mistakes, and answers in one document. For shops, help pages and internal tools, that is enough far more often than people think.\n\nBe honest about the limits. Many millions of long texts, or ranking that learns from clicks, are jobs for a special search system. Next, in the Expert course, you make slow queries fast and run a server.'),
  ]) } ] }
