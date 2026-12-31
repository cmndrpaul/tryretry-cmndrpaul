import { read, write } from '../make.ts'
import type { Lesson } from '../types.ts'

/** Seven jobs before the final build, with little help. */
export const project: Lesson = { id: 'postgresql-3-project', title: 'A week at the marketplace', summary: 'Seven real jobs, with little help', project: true, steps: [
  read('Monday morning', 'You are alone in the office this week, and the requests come in one after the other. Nobody tells you which tool to use. Look at the tables first, then decide.\n\nEach exercise names its table. You have used everything you need in the lessons before.', `SELECT id, title, price, attrs, tags
FROM listings
WHERE id IN (180, 3960)
ORDER BY id;`, { db: 'market' }),
  write('**Monday.** A left-handed player calls. From `listings`, find everything with `guitar` in the title that is left-handed (`left_handed` is true), built in the year **2000 or later**, and costs at most **15000**.\n\nShow `id`, `title` and `price`, the cheapest first, then by `id`.', { db: 'market', solution: `SELECT id, title, price FROM listings
WHERE title ILIKE '%guitar%'
  AND attrs @> '{"left_handed": true}'
  AND (attrs->>'year')::int >= 2000
  AND price <= 15000
ORDER BY price, id;`, ordered: true, names: true, hint: 'One key can be asked with `@>`. The other one needs a number to compare.', done: 'Text, JSON and a normal column in one WHERE. That is what `jsonb` is good for.', mistakes: [
    [/"left_handed" ?: ?"true"/i, 'In the document, `true` is a boolean without quotes. The word "true" matches nothing.', `SELECT id, title, price FROM listings WHERE title ILIKE '%guitar%' AND attrs @> '{"left_handed": "true"}' AND (attrs->>'year')::int >= 2000 AND price <= 15000 ORDER BY price, id;`],
    [/'year' ?::/i, 'The brackets are missing around the arrow. Write `(attrs->>\'year\')::int`.', `SELECT id, title, price FROM listings WHERE title ILIKE '%guitar%' AND attrs @> '{"left_handed": true}' AND attrs->>'year'::int >= 2000 AND price <= 15000 ORDER BY price, id;`],
    [/^(?!.*guitar)/i, 'Other instruments are listed too. The title must contain `guitar`.', `SELECT id, title, price FROM listings WHERE attrs @> '{"left_handed": true}' AND (attrs->>'year')::int >= 2000 AND price <= 15000 ORDER BY price, id;`] ] }),
  write('**Tuesday.** The owner wants to know what the website brings in from each city. From `web_orders`, show the `city` of the customer, the number of `orders`, and the `revenue` (`qty` times `price`), the largest revenue first.\n\nAn order with an empty cart counts as an order, with a revenue of 0.', { db: 'orders', solution: `SELECT o.payload->'customer'->>'city' AS city,
  COUNT(DISTINCT o.id) AS orders,
  COALESCE(SUM((x.item->>'qty')::int
    * (x.item->>'price')::numeric), 0) AS revenue
FROM web_orders o
LEFT JOIN jsonb_array_elements(o.payload->'items') AS x (item)
  ON true
GROUP BY o.payload->'customer'->>'city'
ORDER BY revenue DESC;`, ordered: true, names: true, hint: 'Unfold the items without losing the empty order. One order can have several rows then, so how do you count orders?', done: 'Cebu has the most orders, and Davao the most money. Both numbers were needed.', mistakes: [
    [/count ?\( ?(\*|o\.id) ?\)/i, 'After unfolding, an order with two items has two rows. Count each order once with `COUNT(DISTINCT o.id)`.', "SELECT o.payload->'customer'->>'city' AS city, COUNT(*) AS orders, COALESCE(SUM((x.item->>'qty')::int * (x.item->>'price')::numeric), 0) AS revenue FROM web_orders o LEFT JOIN jsonb_array_elements(o.payload->'items') AS x (item) ON true GROUP BY 1 ORDER BY revenue DESC;"],
    [/cross join|from web_orders o ?,|web_orders o join/i, 'The order with the empty cart is lost, so Cebu has one order too few. Use `LEFT JOIN ... ON true`.', "SELECT o.payload->'customer'->>'city' AS city, COUNT(DISTINCT o.id) AS orders, COALESCE(SUM((x.item->>'qty')::int * (x.item->>'price')::numeric), 0) AS revenue FROM web_orders o CROSS JOIN jsonb_array_elements(o.payload->'items') AS x (item) GROUP BY 1 ORDER BY revenue DESC;"] ] }),
  write('**Wednesday.** Ivy Ramos has moved, and order **5** is not sent yet. In `web_orders`, change the `city` of the customer in this order to `Mandaue`. Everything else in the document must stay.\n\nReturn `payload`.', { db: 'orders', solution: `UPDATE web_orders
SET payload = jsonb_set(payload, '{customer,city}', '"Mandaue"')
WHERE id = 5
RETURNING payload;`, names: true, hint: 'The city is inside the customer, so you need a path with two steps.', done: 'Order 1 still has the old city, and that is right. It was delivered there.', mistakes: [
    [/\|\| ?'\{ ?"customer"/i, '`||` replaces the whole customer, and the name is gone. Use `jsonb_set` with the path `{customer,city}`.', `UPDATE web_orders SET payload = payload || '{"customer": {"city": "Mandaue"}}' WHERE id = 5 RETURNING payload;`],
    [/, ?'mandaue'/i, 'The new value must be JSON, so the word needs double quotes: `\'"Mandaue"\'`.', "UPDATE web_orders SET payload = jsonb_set(payload, '{customer,city}', 'Mandaue') WHERE id = 5 RETURNING payload;"],
    [/^(?!.*where id ?= ?5)/i, 'Only order 5 should change.', `UPDATE web_orders SET payload = jsonb_set(payload, '{customer,city}', '"Mandaue"') RETURNING payload;`] ] }),
  write('**Thursday.** The page "New in your city" got slow. Create **one** index called `listings_city_page_idx`, so that the plan needs no kind of Sort, and only reads the rows of one city.', { db: 'market', start: `

EXPLAIN (COSTS OFF)
SELECT id, title, listed_on FROM listings
WHERE city = 'Cebu'
ORDER BY listed_on DESC, id DESC
LIMIT 5;`, solution: `CREATE INDEX listings_city_page_idx
  ON listings (city, listed_on, id);

EXPLAIN (COSTS OFF)
SELECT id, title, listed_on FROM listings
WHERE city = 'Cebu'
ORDER BY listed_on DESC, id DESC
LIMIT 5;`, hint: 'Three columns: the one with `=`, then the ones from ORDER BY.', done: 'Five entries are read, whatever the city, and however old the marketplace gets.', must: [{ has: /on (public\.)?listings( using btree)? ?\( ?city/i, why: 'The plan has no Sort, but the index walks past the listings of all other cities. Put `city` first.' }], mistakes: [
    [/on listings ?\( ?city ?, ?listed_on ?\)/i, 'The plan still has an `Incremental Sort`: listings of the same day are sorted by id. Add `id` as the third column.', "CREATE INDEX listings_city_page_idx ON listings (city, listed_on); EXPLAIN (COSTS OFF) SELECT id, title, listed_on FROM listings WHERE city = 'Cebu' ORDER BY listed_on DESC, id DESC LIMIT 5;"],
    [/on listings ?\( ?city ?\)/i, 'The city is found quickly, but all its listings are still sorted.', "CREATE INDEX listings_city_page_idx ON listings (city); EXPLAIN (COSTS OFF) SELECT id, title, listed_on FROM listings WHERE city = 'Cebu' ORDER BY listed_on DESC, id DESC LIMIT 5;"] ] }),
  write('**Thursday afternoon.** Now the button "Show more" on the same page. The last listing shown was the one with `listed_on` **2025-12-17** and `id` **7980**. Show the next 5 for `Cebu`: `id`, `title` and `listed_on`, in the same order.', { db: 'market', solution: `SELECT id, title, listed_on FROM listings
WHERE city = 'Cebu'
  AND (listed_on, id) < ('2025-12-17', 7980)
ORDER BY listed_on DESC, id DESC
LIMIT 5;`, ordered: true, names: true, hint: 'Do not count rows. Start after the last one that was shown.', done: 'New listings can come in while someone reads. They see nothing twice, and miss nothing.', mistakes: [
    [/listed_on ?< ?'/i, 'The other listings of December 17 are skipped. Compare day and id together, as a pair.', "SELECT id, title, listed_on FROM listings WHERE city = 'Cebu' AND listed_on < '2025-12-17' ORDER BY listed_on DESC, id DESC LIMIT 5;"],
    [/^(?!.*city ?= ?'cebu')/i, 'Listings from other cities are in the list.', "SELECT id, title, listed_on FROM listings WHERE (listed_on, id) < ('2025-12-17', 7980) ORDER BY listed_on DESC, id DESC LIMIT 5;"] ] }),
  write('**Friday.** A customer typed `hedset` in the shop, and got nothing. First find the word they meant: from the table `synonyms`, show the `word` and what it `means`, for the entry that is most similar to the typed text.\n\nOnly show it if it is similar enough for the operator `%`.', { db: 'smart', solution: `SELECT word, means FROM synonyms
WHERE word % 'hedset'
ORDER BY similarity(word, 'hedset') DESC
LIMIT 1;`, names: true, hint: 'The same as "Did you mean", but with another table.', done: 'A typing mistake in a word that is only a synonym. Real customers do this all the time.', must: [{ has: /%|similarity|<->/, why: 'The right word, but only for this typed text. Let the database compare, with `%` and `similarity`.' }], mistakes: [
    [/i?like/i, 'The letters differ in the middle, so no pattern fits. Compare with `%` and `similarity`.', "SELECT word, means FROM synonyms WHERE word ILIKE '%hedset%';"] ] }),
  write('**Friday evening.** The new app wants one document for the search `headset`. Use the synonyms, so that it finds headphones.\n\nReturn one row with the column `answer`: a document with `total` (the number of products found) and `names` (a list of their names, the best rank first, then by `id`).', { db: 'smart', start: `SELECT jsonb_build_object(

) AS answer
FROM products p, ts_rewrite(
  websearch_to_tsquery('shop_english', 'headset'),
  $$ SELECT to_tsquery('shop_english', word),
       to_tsquery('shop_english', means)
     FROM synonyms $$
) AS q
WHERE p.search @@ q;`, solution: `SELECT jsonb_build_object(
  'total', COUNT(*),
  'names', jsonb_agg(p.name
    ORDER BY ts_rank(p.search, q) DESC, p.id)
) AS answer
FROM products p, ts_rewrite(
  websearch_to_tsquery('shop_english', 'headset'),
  $$ SELECT to_tsquery('shop_english', word),
       to_tsquery('shop_english', means)
     FROM synonyms $$
) AS q
WHERE p.search @@ q;`, names: true, hint: 'Two totals inside `jsonb_build_object`: a COUNT, and a `jsonb_agg` with its own ORDER BY.', done: 'You have every piece of a search engine now. In the next lesson, you put them together.', mistakes: [
    [/jsonb_agg ?\( ?(p\.)?name ?\)/i, 'The list has no order. Put `ORDER BY ts_rank(p.search, q) DESC, p.id` inside the brackets of `jsonb_agg`.', "SELECT jsonb_build_object('total', COUNT(*), 'names', jsonb_agg(p.name)) AS answer FROM products p, ts_rewrite(websearch_to_tsquery('shop_english', 'headset'), $$ SELECT to_tsquery('shop_english', word), to_tsquery('shop_english', means) FROM synonyms $$) AS q WHERE p.search @@ q;"] ] }) ] }
