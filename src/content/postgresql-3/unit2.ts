import { chain } from '../chain.ts'
import { check, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { main, swap } from './data.ts'

const isDocument = `ALTER TABLE products
  ADD CONSTRAINT attrs_is_document
  CHECK (jsonb_typeof(attrs) = 'object');`
const lengths = `UPDATE products
SET attrs = jsonb_set(attrs, '{length_m}',
  to_jsonb((attrs->>'length_m')::numeric))
WHERE jsonb_typeof(attrs->'length_m') = 'string';

ALTER TABLE products
  ADD CONSTRAINT length_is_a_number
  CHECK (jsonb_typeof(attrs->'length_m') = 'number');`
const strings = `ALTER TABLE products
  ADD COLUMN strings int
  GENERATED ALWAYS AS ((attrs->>'strings')::int) STORED;`

export const unit2: Unit = { title: 'JSON, lists and rows', lessons: [
  { id: 'postgresql-3-5', title: 'From a list to rows', summary: 'Open the orders that the website sends', steps: [
    read('One order, one document', 'The website sends each order as one document. It lands in the table `web_orders`, in the column `payload`: the customer, and a list of items.\n\nThat is a good way to **receive** data, because nothing gets lost. But to count and to join, you need one row per item.', `SELECT id, payload->'customer'->>'name' AS customer,
  payload->'items' AS items
FROM web_orders
ORDER BY id;`, { db: 'orders' }),
    read('Unfold the list', '`jsonb_array_elements` turns a list into rows, one for each element. It stands in FROM like a table, and may use the columns of the table before it. So each order is joined with its own items.\n\n`AS x (item)` names this small table and its one column.', `SELECT o.id, x.item
FROM web_orders o
CROSS JOIN jsonb_array_elements(o.payload->'items') AS x (item)
ORDER BY o.id;`, { db: 'orders' }),
    write('Show one row for each ordered item: the `id` of the order, and `product_id` and `qty`, both as whole numbers.', { db: 'orders', solution: `SELECT o.id,
  (x.item->>'product_id')::int AS product_id,
  (x.item->>'qty')::int AS qty
FROM web_orders o
CROSS JOIN jsonb_array_elements(o.payload->'items') AS x (item);`, names: true, hint: 'Keep the FROM of the example. Each `item` is a small document, so take the values out with `->>` and convert them.', done: 'Six lines from five orders. Now it is a normal table, and you can join and add up.', mistakes: [
      [/'(product_id|qty)' ?::/i, 'The brackets are missing around the arrow part: `(x.item->>\'qty\')::int`.', "SELECT o.id, x.item->>'product_id'::int AS product_id, x.item->>'qty'::int AS qty FROM web_orders o CROSS JOIN jsonb_array_elements(o.payload->'items') AS x (item);"],
      [/elements ?\( ?(o\.)?payload ?\)/i, 'The payload is a document, not a list. The list is under the key `items`.', "SELECT o.id, (x.item->>'product_id')::int AS product_id, (x.item->>'qty')::int AS qty FROM web_orders o CROSS JOIN jsonb_array_elements(o.payload) AS x (item);"],
      [/elements ?\([^)]*->>/i, 'The function needs the list as JSON. Use the single arrow before `items`.', "SELECT o.id, (x.item->>'product_id')::int AS product_id, (x.item->>'qty')::int AS qty FROM web_orders o CROSS JOIN jsonb_array_elements(o.payload->>'items') AS x (item);"] ] }),
    says('There are 5 orders. In order 3, the customer emptied the cart, so its list is `[]`. How many orders are counted?', `SELECT COUNT(DISTINCT o.id)
FROM web_orders o
CROSS JOIN jsonb_array_elements(o.payload->'items') AS x (item);`, [
      ['4', 'Right. An empty list gives no rows, so order 3 disappears. A plain join does the same with a customer who has no orders.'],
      ['5', 'Order 3 has nothing to join with, so it is dropped.'],
      ['6', 'Six is the number of items. DISTINCT counts each order once.'] ], { db: 'orders' }),
    read('Keep the empty ones', 'The cure is the one you know from other joins: `LEFT JOIN`. It needs a condition after `ON`. The function already takes only the items of its own order, so you write `ON true`.\n\nFor order 3, `item` is now NULL.', `SELECT o.id, x.item->>'qty' AS qty
FROM web_orders o
LEFT JOIN jsonb_array_elements(o.payload->'items') AS x (item)
  ON true
ORDER BY o.id;`, { db: 'orders' }),
    write('What is each order worth? Show **every** order with its `id` and its `total`: the sum of `qty` times `price`, and 0 for an empty cart.', { db: 'orders', solution: `SELECT o.id,
  COALESCE(SUM((x.item->>'qty')::int
    * (x.item->>'price')::numeric), 0) AS total
FROM web_orders o
LEFT JOIN jsonb_array_elements(o.payload->'items') AS x (item)
  ON true
GROUP BY o.id;`, names: true, hint: 'LEFT JOIN ... ON true, GROUP BY the order, and COALESCE around the SUM.', done: 'Five orders, and order 3 shows 0. In a report for the boss, it matters that carts are left behind.', mistakes: [
      [/cross join|, ?jsonb_array/i, 'Order 3 is missing, because its list is empty. Use `LEFT JOIN ... ON true`.', "SELECT o.id, COALESCE(SUM((x.item->>'qty')::int * (x.item->>'price')::numeric), 0) AS total FROM web_orders o CROSS JOIN jsonb_array_elements(o.payload->'items') AS x (item) GROUP BY o.id;"],
      [/^(?!.*coalesce)/i, 'The empty cart shows NULL. Wrap the sum in `COALESCE(..., 0)`.', "SELECT o.id, SUM((x.item->>'qty')::int * (x.item->>'price')::numeric) AS total FROM web_orders o LEFT JOIN jsonb_array_elements(o.payload->'items') AS x (item) ON true GROUP BY o.id;"] ] }),
    read('Columns with types, in one step', 'Taking out and converting each key gets long. `jsonb_to_recordset` does both. After AS, you write the keys you want, each with its type.\n\nA key that is missing gives NULL, and keys that you do not name are ignored.', `SELECT o.id, i.product_id, i.qty, i.qty * i.price AS amount
FROM web_orders o
CROSS JOIN jsonb_to_recordset(o.payload->'items')
  AS i (product_id int, qty int, price numeric)
ORDER BY o.id;`, { db: 'orders' }),
    write('How many pieces of each product were sold? Join the items with `products`, and show the `name` and the total `pieces`, the most pieces first. Products with the same number are sorted by name.', { db: 'orders', solution: `SELECT p.name, SUM(i.qty) AS pieces
FROM web_orders o
CROSS JOIN jsonb_to_recordset(o.payload->'items')
  AS i (product_id int, qty int)
JOIN products p ON p.id = i.product_id
GROUP BY p.name
ORDER BY pieces DESC, p.name;`, ordered: true, names: true, hint: 'Unfold the items first, then `JOIN products p ON p.id = i.product_id`, then GROUP BY.', done: 'From documents to a sales report. Note that nothing forces a `product_id` inside JSON to exist. A foreign key cannot look in there.', mistakes: [
      [/count ?\(/i, 'COUNT gives the number of lines. Someone who buys 3 has one line with `qty` 3, so add up `qty`.', "SELECT p.name, COUNT(*) AS pieces FROM web_orders o CROSS JOIN jsonb_to_recordset(o.payload->'items') AS i (product_id int, qty int) JOIN products p ON p.id = i.product_id GROUP BY p.name ORDER BY pieces DESC, p.name;"] ] }),
    write('Over the years, keys get spelled in different ways. An inventory helps. `jsonb_object_keys(attrs)` gives one row per key. Show each `key` of the table `products` and how many products have it, as `products`. The most common key comes first, and equal ones are sorted by key.', { db: 'orders', solution: `SELECT k.key, COUNT(*) AS products
FROM products p
CROSS JOIN jsonb_object_keys(p.attrs) AS k (key)
GROUP BY k.key
ORDER BY COUNT(*) DESC, k.key;`, ordered: true, names: true, hint: 'The same shape as before: `FROM products p CROSS JOIN jsonb_object_keys(p.attrs) AS k (key)`.', done: 'A key that appears only once is worth a look. It may be special, like `wood`, or it may be a typing mistake.', mistakes: [
      [/order by (count ?\( ?\* ?\)|products|2) desc ?;?$/i, 'Several keys are equally common. Add the key as the second column to sort by.', 'SELECT k.key, COUNT(*) AS products FROM products p CROSS JOIN jsonb_object_keys(p.attrs) AS k (key) GROUP BY k.key ORDER BY 2 DESC;'] ] }) ] },

  { id: 'postgresql-3-6', title: 'From rows to a document', summary: 'Build the JSON that an app needs', steps: [
    read('What an app wants', 'A web page rarely asks for rows. It asks for one document with everything it shows. PostgreSQL can build it.\n\n`jsonb_build_object` takes keys and values in turn: key, value, key, value. Numbers stay numbers, and words get their quotes.', `SELECT jsonb_build_object(
  'id', id,
  'name', name,
  'price', price
) AS product
FROM products
WHERE category = 'Ukuleles';`),
    write('Build one document for each product of the category `Drums`, with the keys `name`, `price` and `extras`. The value of `extras` is the list under `includes`. Call the column `product`.', { solution: `SELECT jsonb_build_object(
  'name', name,
  'price', price,
  'extras', attrs->'includes'
) AS product
FROM products
WHERE category = 'Drums';`, names: true, hint: 'The list should stay JSON. Which arrow keeps it that way?', done: 'A list inside a document, without any text work.', mistakes: [
      [/->> ?'includes'/i, 'Now the list is one long word with quotes in it. Use `->`, so it stays a list.', "SELECT jsonb_build_object('name', name, 'price', price, 'extras', attrs->>'includes') AS product FROM products WHERE category = 'Drums';"],
      [/'attrs|"includes"|'attrs->/i, 'What stands in single quotes is a word. Write `attrs->\'includes\'` without quotes around the whole.', "SELECT jsonb_build_object('name', name, 'price', price, 'extras', 'attrs->includes') AS product FROM products WHERE category = 'Drums';"] ] }),
    fix('A colleague builds JSON by hand with `||`. It worked for months, until a cymbal came in with the name `Ride 20"`. Now the last line fails. Build the document the safe way. It has one key, `name`.', { start: `INSERT INTO products (name, category, price)
VALUES ('Silang Ride 20"', 'Drums', 7900);

SELECT ('{"name": "' || name || '"}')::jsonb AS product
FROM products
WHERE category = 'Drums';`, solution: `INSERT INTO products (name, category, price)
VALUES ('Silang Ride 20"', 'Drums', 7900);

SELECT jsonb_build_object('name', name) AS product
FROM products
WHERE category = 'Drums';`, names: true, hint: 'The inch sign is a double quote, and it closes the word too early. Which function takes care of quotes?', done: 'It wrote `20\\"`, with a backslash that protects the quote. Never glue JSON together from text, in any language.', mistakes: [
      [/replace ?\(/i, 'That repairs one letter and changes the name. A backslash or a new line breaks it again. Use `jsonb_build_object`.', `INSERT INTO products (name, category, price) VALUES ('Silang Ride 20"', 'Drums', 7900); SELECT ('{"name": "' || replace(name, '"', '') || '"}')::jsonb AS product FROM products WHERE category = 'Drums';`] ] }),
    read('Many rows into one list', '`jsonb_agg` is a total like SUM, but it collects values into a JSON list. With GROUP BY you get one list per group.\n\nORDER BY stands **inside** the brackets. Without it, the order of the list is left to chance.', `SELECT category,
  jsonb_agg(name ORDER BY price) AS names
FROM products
WHERE category IN ('Drums', 'Ukuleles')
GROUP BY category
ORDER BY category;`),
    write('For the home page, make one list with the **three** cheapest products of the shop. Each element is a document with `name` and `price`, the cheapest first. Return one row with the column `cheapest`.', { solution: `SELECT jsonb_agg(
  jsonb_build_object('name', name, 'price', price)
  ORDER BY price
) AS cheapest
FROM (
  SELECT name, price FROM products
  ORDER BY price
  LIMIT 3
) t;`, names: true, hint: 'Pick the three rows first, in a query in brackets after FROM. Then collect them.', done: 'LIMIT counts the rows of the result. The result here is one row, so the limit has to come earlier, in the inner query.', mistakes: [
      [/^(?!.*\bfrom ?\().*limit/i, 'LIMIT works after jsonb_agg, and by then there is only one row. Choose the three products in an inner query.', "SELECT jsonb_agg(jsonb_build_object('name', name, 'price', price) ORDER BY price) AS cheapest FROM products LIMIT 3;"],
      [/^(?!.*limit)/i, 'This lists all products. Take only three in the inner query, with ORDER BY and LIMIT.', "SELECT jsonb_agg(jsonb_build_object('name', name, 'price', price) ORDER BY price) AS cheapest FROM products;"] ] }),
    says('The shop has no violins yet. What does the page get?', `SELECT jsonb_agg(name)
FROM products
WHERE category = 'Violins';`, [
      ['NULL', 'Right. Like SUM, it gives NULL when there are no rows. A page that expects a list may crash. `COALESCE(jsonb_agg(name), \'[]\')` gives an empty list.'],
      ['[]', 'That would be friendly, but every total except COUNT gives NULL for no rows.'],
      ['No rows', 'Without GROUP BY, a total always returns exactly one row.'] ]),
    read('Rows to keys', '`jsonb_object_agg(key, value)` collects pairs into one document, for example a small overview for a menu.\n\nThe count comes from an inner query, because a total cannot contain another total.', `SELECT jsonb_object_agg(category, n) AS menu
FROM (
  SELECT category, COUNT(*) AS n
  FROM products
  GROUP BY category
) t;`),
    write('Now a complete order for the app. For the web order with the id **4**, return one row with the column `ticket`: a document with `customer` (the name), and `items`, a list of documents with `name` (the product name) and `qty`, sorted by name.', { db: 'orders', solution: `SELECT jsonb_build_object(
  'customer', o.payload->'customer'->>'name',
  'items', jsonb_agg(
    jsonb_build_object('name', p.name, 'qty', i.qty)
    ORDER BY p.name)
) AS ticket
FROM web_orders o
CROSS JOIN jsonb_to_recordset(o.payload->'items')
  AS i (product_id int, qty int)
JOIN products p ON p.id = i.product_id
WHERE o.id = 4
GROUP BY o.id;`, names: true, hint: 'Start with FROM: unfold the items and join `products`. Then a `jsonb_agg` inside a `jsonb_build_object`, and `GROUP BY o.id`.', done: 'Taken apart, joined with fresh names, and put together again. The app needs one query and no loop.', mistakes: [
      [/^(?!.*group by)/i, 'The customer is a single value, and `jsonb_agg` is a total. Add `GROUP BY o.id`.', "SELECT jsonb_build_object('customer', o.payload->'customer'->>'name', 'items', jsonb_agg(jsonb_build_object('name', p.name, 'qty', i.qty) ORDER BY p.name)) AS ticket FROM web_orders o CROSS JOIN jsonb_to_recordset(o.payload->'items') AS i (product_id int, qty int) JOIN products p ON p.id = i.product_id WHERE o.id = 4;"] ] }) ] },

  { id: 'postgresql-3-7', title: 'Rules for a free form', summary: 'JSON paths, CHECK and generated columns', steps: chain(main.seed, [
    read('A path with a condition', '`@>` can only ask for equal values. For "more than" or "starts with", there is the **JSON path**. `$` is the document, dots lead to the keys, and `[*]` means every element of a list. After `?` comes a condition, where `@` is the current value.\n\nThe operator `@?` asks: does this path find anything?', `SELECT name, attrs->'includes' AS includes
FROM products
WHERE attrs @? '$.includes[*] ? (@ starts with "s")'
ORDER BY id;`),
    write('Which products need more than **10** watts? The value is under `power`, then `watts`. Use `@?` and show the `name`.', { solution: `SELECT name
FROM products
WHERE attrs @? '$.power.watts ? (@ > 10)';`, hint: 'The path is `$.power.watts`, then a question mark and a condition in brackets.', done: 'Two keyboards. `(attrs->\'power\'->>\'watts\')::int > 10` gives the same rows. The path is handy when a list is on the way.', must: [{ has: /@\?|@@|jsonb_path/i, why: 'The right rows. Try it once with a JSON path: `attrs @? \'$.power.watts ? (@ > 10)\'`.' }], mistakes: [
      [/@\? ?'\$\.power\.watts ?[><]/i, 'With `@?`, the condition goes behind a question mark: `$.power.watts ? (@ > 10)`. Otherwise the path always "finds" an answer, true or false.', "SELECT name FROM products WHERE attrs @? '$.power.watts > 10';"] ] }),
    says('In one document the watts are a word. Does the path find it?', `SELECT '{"watts": "24"}'::jsonb @? '$.watts ? (@ > 10)';`, [
      ['false', 'Right. A word cannot be compared with a number, and a path treats that as "no match". Nothing warns you. That is why a document needs rules.'],
      ['true', 'The path does not convert the word "24" into a number.'],
      ['An error', 'A cast with `::int` would complain about bad values. A path quietly answers false.'] ]),
    read('CHECK can look inside', 'A CHECK may use any JSON function. First of all, `attrs` should always be a document, not a list or a single word.\n\nRemember that a CHECK lets NULL pass. If a key is missing, `jsonb_typeof(attrs->\'...\')` is NULL, and the row is accepted. For an optional key, that is what you want.', `CREATE TABLE ratings (
  data jsonb NOT NULL,
  CONSTRAINT data_is_document CHECK (jsonb_typeof(data) = 'object')
);
INSERT INTO ratings VALUES ('{"stars": 5}');
INSERT INTO ratings VALUES ('[5, 4]');`, { fails: true }),
    { t: 'build', q: 'Add the rule `attrs_is_document` to `products`: `attrs` must always be a document. JSON calls this type `object`.', start: 'ALTER TABLE products\n', solution: isDocument, hint: '`ADD CONSTRAINT name CHECK (...)` with `jsonb_typeof(attrs)`.', done: 'A list or a single word can no longer slip in from a broken import.', checks: [
      check('A normal document is accepted', 'We added a violin with two attributes, and it was refused. Compare the type with `object`.', `INSERT INTO products (name, category, price, attrs) VALUES ('Lantaw Violin', 'Violins', 9800, '{"strings": 4, "size": "4/4"}'); SELECT name, attrs FROM products WHERE id = 18`, swap(isDocument, "= 'object')", "= 'array') NOT VALID")),
      check('A list is refused', 'The list `["red", "blue"]` was saved as `attrs`. Add the CHECK.', `INSERT INTO products (name, category, price, attrs) VALUES ('Lantaw Violin', 'Violins', 9800, '["red", "blue"]')`, 'SELECT 1;', '23514'),
      check('A single word is refused', 'The JSON word `"red"` was saved. Only the type `object` is allowed.', `INSERT INTO products (name, category, price, attrs) VALUES ('Lantaw Violin', 'Violins', 9800, '"red"')`, swap(isDocument, "= 'object'", "<> 'array'"), '23514') ] },
    { t: 'build', q: 'Now the lengths. If a product has the key `length_m`, its value must be a JSON number. Add the rule `length_is_a_number`.\n\nOne old row breaks it: a cable has the word `"10"`. Repair that row first, as you did before.', start: 'UPDATE products\n\n\nALTER TABLE products\n', solution: lengths, hint: 'The UPDATE is the one from the last unit: `jsonb_set` with `to_jsonb((attrs->>\'length_m\')::numeric)`. The rule compares `jsonb_typeof(attrs->\'length_m\')`.', done: 'Clean up, then close the door. The next supplier file will be refused, with the name of the rule in the message.', checks: [
      check('The cable has a real number', 'The length of cable 16 should be the number 10, without quotes, and its other keys should still be there.', 'SELECT id, attrs FROM products WHERE id IN (16, 17) ORDER BY id', swap(lengths, "UPDATE products\nSET attrs = jsonb_set(attrs, '{length_m}',\n  to_jsonb((attrs->>'length_m')::numeric))\nWHERE jsonb_typeof(attrs->'length_m') = 'string';", "UPDATE products SET attrs = '{\"length_m\": 10}' WHERE id = 16;")),
      check('A length in quotes is refused', 'A cable with `"length_m": "5"` was accepted. The type must be `number`.', `INSERT INTO products (name, category, price, attrs) VALUES ('Cable 5 m', 'Accessories', 410, '{"length_m": "5"}')`, lengths.slice(0, lengths.indexOf('ALTER')), '23514'),
      check('A length of null is refused too', 'JSON null was accepted. Its type is `null`, not `number`, so compare the type and nothing else.', `INSERT INTO products (name, category, price, attrs) VALUES ('Cable 5 m', 'Accessories', 410, '{"length_m": null}')`, swap(lengths, "= 'number')", "IN ('number', 'null'))"), '23514'),
      check('Products without a length are fine', 'A product without `length_m` was refused. A missing key gives NULL, and a CHECK lets NULL pass, so do not ask for the key.', `INSERT INTO products (name, category, price, attrs) VALUES ('Lantaw Violin', 'Violins', 9800, '{"strings": 4}'); SELECT COUNT(*) FROM products WHERE id = 18`, `${lengths.slice(0, lengths.indexOf('ALTER'))}\nCREATE FUNCTION no() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.attrs->>'length_m' IS NULL OR jsonb_typeof(NEW.attrs->'length_m') <> 'number' THEN RAISE check_violation; END IF; RETURN NEW; END; $$;\nCREATE TRIGGER no BEFORE INSERT ON products FOR EACH ROW EXECUTE FUNCTION no();`) ] },
    read('Give a popular key its own column', 'When everybody filters by one key, make it a real column. A **generated** column copies it from the document and always follows.\n\nIt has a real type, it can have a normal index, and queries get short. The brackets around the arrow are needed again, and one more pair belongs to `AS (...)`.', `ALTER TABLE products
  ADD COLUMN weight_kg numeric
  GENERATED ALWAYS AS ((attrs->>'weight_kg')::numeric) STORED;

SELECT name, weight_kg FROM products
WHERE weight_kg > 10
ORDER BY weight_kg;`),
    { t: 'build', q: 'Customers filter by the number of strings all day. Add the generated column `strings` (a whole number) to `products`, taken from the key `strings`.', start: 'ALTER TABLE products\n', solution: strings, hint: 'The same shape as the weight, with `int`.', done: 'It also works as a rule. A document with `"strings": "six"` is now refused, because the word does not turn into a number.', checks: [
      check('The column holds the strings', 'The 12-string guitar should have 12, and a microphone NULL.', 'SELECT id, strings FROM products ORDER BY id', swap(strings, "->>'strings'", "->>'keys'")),
      check('It is a whole number', 'The type should be `int`, so that 12 sorts after 6. Convert with `::int`.', "SELECT data_type FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'strings'", "ALTER TABLE products ADD COLUMN strings text GENERATED ALWAYS AS (attrs->>'strings') STORED;"),
      check('It follows the document', 'We changed the strings inside `attrs`, and the column kept the old number. Use GENERATED ALWAYS AS (...) STORED.', `UPDATE products SET attrs = attrs || '{"strings": 7}' WHERE id = 1; SELECT strings FROM products WHERE id = 1`, "ALTER TABLE products ADD COLUMN strings int;\nUPDATE products SET strings = (attrs->>'strings')::int;") ] } ]) },

  { id: 'postgresql-3-8', title: 'Lists in a column', summary: 'Arrays: tags, ANY and unnest', steps: [
    read('A simple list has its own type', 'For a plain list of words, you do not need JSON. `text[]` is a list of text, an **array**. The column `tags` holds one per product, and shows it in curly brackets.\n\n`= ANY (tags)` asks: is it equal to any element of the list?', `SELECT name, tags
FROM products
WHERE 'kids' = ANY (tags);`, { db: 'tagged' }),
    write('Which products have the tag `travel` and cost less than **4000**? Show `name` and `price`.', { db: 'tagged', solution: `SELECT name, price
FROM products
WHERE 'travel' = ANY (tags) AND price < 4000;`, names: true, hint: 'The word stands on the left, and the list in the brackets of ANY.', done: 'Two ukuleles.', mistakes: [
      [/tags ?= ?'travel'/i, 'This compares the whole list with one word. Write `\'travel\' = ANY (tags)`.', "SELECT name, price FROM products WHERE tags = 'travel' AND price < 4000;"],
      [/tags ?= ?('\{|array)/i, 'This finds only lists that hold `travel` and nothing else. Ask for any element instead.', "SELECT name, price FROM products WHERE tags = '{travel}' AND price < 4000;"] ] }),
    fix('This should list all products that are **not** for the stage, 10 of 17. It returns 15. Fix it.', { db: 'tagged', start: `SELECT name
FROM products
WHERE 'stage' <> ANY (tags);`, solution: `SELECT name
FROM products
WHERE 'stage' <> ALL (tags);`, hint: 'Read it aloud: "stage is different from any of the tags". For {acoustic,stage}, is that true?', done: '`<> ANY` is true as soon as **one** tag is different. "Not in the list" is `<> ALL`, or `NOT (\'stage\' = ANY (tags))`.' }),
    read('Compare two lists', 'Three operators work on whole lists. `@>` means the left list has **all** elements of the right one. `&&` means they share **at least one**. `<@` turns the question of `@>` around.\n\nWrite a list as `ARRAY[\'a\', \'b\']` or shorter as `\'{a,b}\'`.', `SELECT name, tags
FROM products
WHERE tags @> '{electric,travel}'
   OR tags && '{quiet,kids}'
ORDER BY id;`, { db: 'tagged' }),
    write('A family looks for something for `beginner` **or** `kids`, but nothing with the tag `electric`. Show the `name`.', { db: 'tagged', solution: `SELECT name
FROM products
WHERE tags && '{beginner,kids}'
  AND NOT tags @> '{electric}';`, hint: 'Overlap for the first part, and NOT with "contains" for the second.', done: 'Three products. NOT is safe here, because `tags` is never NULL.', mistakes: [
      [/tags ?@> ?('\{beginner, ?kids|array ?\[ ?'beginner' ?, ?'kids)/i, '`@>` asks for both tags at once. For "one of them", use `&&`.', "SELECT name FROM products WHERE tags @> '{beginner,kids}' AND NOT tags @> '{electric}';"] ] }),
    read('Change a list', '`array_append` adds one element at the end, and `array_remove` takes out every copy of one. `||` joins two lists. `cardinality` counts the elements, and gives 0 for an empty list.\n\nNothing stops the same word from being there twice. So check first whether it is there already.', `UPDATE products
SET tags = array_append(tags, 'gift')
WHERE id = 8 AND NOT tags @> '{gift}'
RETURNING tags, cardinality(tags) AS how_many;`, { db: 'tagged' }),
    write('Customers never search for `quiet`, they type `silent`. Replace it everywhere: `array_replace(list, old, new)` does that. Change only products that have the tag, and return `name` and `tags`.', { db: 'tagged', solution: `UPDATE products
SET tags = array_replace(tags, 'quiet', 'silent')
WHERE tags @> '{quiet}'
RETURNING name, tags;`, names: true, hint: 'SET tags to the result of the function, with a WHERE that finds the old tag.', done: 'With tags in a list, a new name means changing many rows. With a table `tags` and ids, it would be one row. That is the price of the short way.', mistakes: [
      [/^(?!.*where)/i, 'Every product was written again, although most did not change. Add a WHERE.', "UPDATE products SET tags = array_replace(tags, 'quiet', 'silent') RETURNING name, tags;"] ] }),
    read('Lists to rows, and back', '`unnest` gives one row per element, like `jsonb_array_elements` for JSON. `array_agg` does the opposite and collects rows into a list.\n\nHere the tags of all beginner products are unfolded and collected again, each one once.', `SELECT array_agg(DISTINCT t.tag) AS all_tags
FROM products p
CROSS JOIN unnest(p.tags) AS t (tag)
WHERE p.tags @> '{beginner}';`, { db: 'tagged' }),
    write('The website shows how often each tag is used. Show `tag` and the number of `products`, the most used first, and equal ones by name.', { db: 'tagged', solution: `SELECT t.tag, COUNT(*) AS products
FROM products p
CROSS JOIN unnest(p.tags) AS t (tag)
GROUP BY t.tag
ORDER BY COUNT(*) DESC, t.tag;`, ordered: true, names: true, hint: 'Unfold with `CROSS JOIN unnest(p.tags) AS t (tag)`, then group.', done: 'Eight tags. You will use the same pattern for the filter menu of the search page.', mistakes: [
      [/group by (p\.)?tags/i, 'This counts whole lists. Unfold them first, and group by the single tag.', 'SELECT tags AS tag, COUNT(*) AS products FROM products GROUP BY tags ORDER BY COUNT(*) DESC, tags;'] ] }) ] },
] }
