import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

export const unit1: Unit = { title: 'Products that all differ', lessons: [
  { id: 'postgresql-3-1', title: 'A document in a column', summary: 'jsonb, and how to read from it', steps: [
    read('Guitars have strings, pianos have keys', 'You now work for a music shop in Cebu. Every product has a name and a price. But a guitar has strings, a piano has keys, and a cable has a length. One column for each would give a table that is mostly empty.\n\nThe column `attrs` has the type `jsonb`. It holds a small **document** for each row: names, called keys, each with a value.', `SELECT name, attrs
FROM products
WHERE category = 'Keyboards';`),
    { t: 'match', q: 'Where does each of these belong?', bank: ['normal column', 'key in jsonb', 'own table'], done: 'Shared by all rows: a column. Only for some rows, and no other table points at it: JSON. Many per row: a table.', rows: [
      { label: 'The price of a product', answer: 'normal column', why: 'Every product has a price, you calculate with it, and it needs rules. That is a normal column.' },
      { label: 'The number of keys, which only keyboards have', answer: 'key in jsonb', why: 'Only a few products have it. As a column it would be NULL nearly everywhere, so it fits into the document.' },
      { label: 'Reviews that customers write', answer: 'own table', why: 'There can be hundreds per product, each with a person and a date. They need their own rows.' } ] },
    read('Two arrows', '`->` takes a value out of the document and keeps it as **JSON**. `->>` takes it out as normal **text**.\n\nThe difference shows with words: JSON text wears double quotes. To show or compare a value, you nearly always want `->>`.', `SELECT name,
  attrs->'top' AS as_json,
  attrs->>'top' AS as_text
FROM products
WHERE id IN (1, 3)
ORDER BY id;`),
    says('Product 5 is a red guitar. What does this return?', `SELECT attrs->'color', attrs->>'color'
FROM products
WHERE id = 5;`, [
      ['"red" | red', 'Right. The single arrow gives JSON with its quotes, the double arrow gives plain text.'],
      ['red | red', 'The single arrow keeps the value as JSON, and JSON text has double quotes.'],
      ['red | "red"', 'It is the other way round. The **longer** arrow gives you the plain text.'] ]),
    write('Show the `name` and the color of every product whose color is `black`. Call the second column `color`.', { solution: `SELECT name, attrs->>'color' AS color
FROM products
WHERE attrs->>'color' = 'black';`, names: true, hint: 'Take the color out as text, once after SELECT and once after WHERE.', done: 'One bass guitar. Products without a color are left out, because a missing key gives NULL.', mistakes: [
      [/attrs ?-> ?'color' ?= ?'black'/i, 'The single arrow gives JSON, and `\'black\'` without double quotes is not valid JSON. Compare text with text: `attrs->>\'color\'`.', "SELECT name, attrs->>'color' AS color FROM products WHERE attrs->'color' = 'black';"],
      [/select name ?, ?attrs ?-> ?'color'/i, 'The color is still JSON, with double quotes around it. Use `->>` to get plain text.', "SELECT name, attrs->'color' AS color FROM products WHERE attrs->>'color' = 'black';"],
      [/where color/i, 'There is no column `color`. It is a key inside `attrs`, and WHERE cannot use a name that you give after SELECT.', "SELECT name, attrs->>'color' AS color FROM products WHERE color = 'black';"] ] }),
    read('Deeper into the document', 'A value can be a document or a list itself. Follow it step by step: `->` on the way, and `->>` for the last step. A list is counted from **0**.\n\n`#>>` does it in one go, with the whole path in curly brackets.', `SELECT name,
  attrs->'power'->>'volts' AS volts,
  attrs#>>'{power,volts}' AS the_same,
  attrs->'includes'->>0 AS first_extra
FROM products
WHERE id = 9;`),
    fix('This should show how many watts each keyboard needs, but it stops with an error. Fix it.', { start: `SELECT name, attrs->>'power'->>'watts' AS watts
FROM products
WHERE category = 'Keyboards';`, solution: `SELECT name, attrs->'power'->>'watts' AS watts
FROM products
WHERE category = 'Keyboards';`, hint: 'What does the first arrow give you: a document, or text?', done: 'After `->>` you have plain text, and text has no keys inside. So `->>` is always the last arrow.' }),
    write('The drum kit (id **13**) comes with a list of extras under the key `includes`. Show the `name` of the product and the **second** extra as text. Call it `second_extra`.', { solution: `SELECT name, attrs->'includes'->>1 AS second_extra
FROM products
WHERE id = 13;`, names: true, hint: 'Lists are counted from 0, so which number is the second one?', done: 'The pedal. A position that does not exist gives NULL, not an error. And `->>-1` takes the last one.', mistakes: [
      [/->> ?2|,2\}/, 'The first element has the number 0, so 2 is the third one.', "SELECT name, attrs->'includes'->>2 AS second_extra FROM products WHERE id = 13;"],
      [/'includes' ?-> ?1/i, 'This is still JSON, with double quotes. Make the last arrow `->>`.', "SELECT name, attrs->'includes'->1 AS second_extra FROM products WHERE id = 13;"] ] }) ] },

  { id: 'postgresql-3-2', title: 'Numbers and nothing', summary: 'Text that looks like a number, and three kinds of empty', steps: [
    read('It is text, even when it looks like a number', '`->>` always gives **text**. Text is compared letter by letter, from the left. So "4.8" comes after "31.5", because 4 comes after 3.\n\nHere the shop asks for the heaviest products. The answer looks fine, and is wrong. The drum kit weighs 31.5 kg.', `SELECT name, attrs->>'weight_kg' AS weight_kg
FROM products
WHERE category <> 'Accessories'
ORDER BY attrs->>'weight_kg' DESC
LIMIT 3;`),
    says('No keyboard here has more than 100 keys. What does this return?', `SELECT attrs->>'keys'
FROM products
WHERE attrs->>'keys' > '100'
ORDER BY id;`, [
      ['88, 61, 25', 'Right. As text, all three are "greater" than 100, because the letters 8, 6 and 2 come after 1.'],
      ['88, 61', 'The 25 is there too. Only the first letter matters here, and 2 comes after 1.'],
      ['No rows', 'That would be the answer for numbers. But this compares text, letter by letter.'] ]),
    read('Turn it into a number', 'Convert the text with `::numeric` or `::int` before you compare, sort or calculate.\n\nThe brackets matter. `::` holds on tighter than the arrow, so without them PostgreSQL tries to turn the word `weight_kg` into a number.', `SELECT name, (attrs->>'weight_kg')::numeric AS weight_kg
FROM products
WHERE (attrs->>'weight_kg')::numeric > 10;`),
    write('Which products weigh more than 4 kg? Show `name` and `weight_kg` as a number, the heaviest first.', { solution: `SELECT name, (attrs->>'weight_kg')::numeric AS weight_kg
FROM products
WHERE (attrs->>'weight_kg')::numeric > 4
ORDER BY (attrs->>'weight_kg')::numeric DESC;`, ordered: true, names: true, hint: 'Use the whole expression with brackets and `::numeric` in WHERE. In ORDER BY, you may use the new name.', done: 'The drum kit leads now. Nobody would have noticed the wrong list from before, because it showed no error.', mistakes: [
      [/'weight_kg' ?::/i, 'The brackets are missing. This turns the key name into a number. Write `(attrs->>\'weight_kg\')::numeric`.', "SELECT name, attrs->>'weight_kg'::numeric AS weight_kg FROM products WHERE (attrs->>'weight_kg')::numeric > 4 ORDER BY 2 DESC;"],
      [/^(?!.*(::|cast))/i, 'You compare or sort text. Turn the weight into a number with `::numeric`.', "SELECT name, attrs->>'weight_kg' AS weight_kg FROM products WHERE attrs->>'weight_kg' > '4' ORDER BY attrs->>'weight_kg' DESC;"],
      [/order by attrs ?->> ?'weight_kg' desc/i, 'The filter is right, but the list is sorted as text. Sort by the number too.', "SELECT name, (attrs->>'weight_kg')::numeric AS weight_kg FROM products WHERE (attrs->>'weight_kg')::numeric > 4 ORDER BY attrs->>'weight_kg' DESC;"] ] }),
    read('What type is it really?', 'JSON has its own types: text, number, boolean, list, document and null. `jsonb_typeof` tells you which one a value has.\n\nA supplier file wrote the length of one cable in quotes. For JSON, `"10"` is a word and `3` is a number. A column would have refused the word. A document takes both.', `SELECT name, attrs->'length_m' AS length_m,
  jsonb_typeof(attrs->'length_m') AS type
FROM products
WHERE category = 'Accessories'
ORDER BY id;`),
    write('Before the next price list, find every product whose `includes` is not empty. Show the `name` and the number of extras as `extras`. The function `jsonb_array_length` counts the elements of a list.', { solution: `SELECT name, jsonb_array_length(attrs->'includes') AS extras
FROM products
WHERE jsonb_array_length(attrs->'includes') > 0;`, names: true, hint: 'Give the function the list as JSON, so with one arrow.', done: 'The USB microphone has an empty list, and other products have no list at all. Neither is more than 0.', mistakes: [
      [/->> ?'includes'/i, 'The function needs JSON, not text. Use the single arrow: `attrs->\'includes\'`.', "SELECT name, jsonb_array_length(attrs->>'includes') AS extras FROM products;"],
      [/^(?!.*where)/i, 'Products without extras are listed too, with 0 or NULL. Keep only those with more than 0.', "SELECT name, jsonb_array_length(attrs->'includes') AS extras FROM products;"] ] }),
    read('Three kinds of nothing', 'A key can be **missing**. It can be there with the value `null`, which is **JSON null**. Both mean "no value", but they are not the same for `->`.\n\nWith `->>`, both become a normal NULL. That is one more reason to prefer it. The operator `?` asks whether a key is there at all.', `SELECT id, attrs ? 'color' AS has_key,
  attrs->'color' IS NULL AS arrow_null,
  attrs->>'color' IS NULL AS text_null
FROM products
WHERE id IN (1, 4, 5)
ORDER BY id;`),
    says('Product 4 has `"color": null`. Product 1 has no color key. How many of the two are counted?', `SELECT COUNT(*)
FROM products
WHERE id IN (1, 4) AND attrs->'color' IS NULL;`, [
      ['1', 'Right. Only the missing key gives a real NULL. For product 4, `->` returns the JSON value null, which is something.'],
      ['2', 'With `->>` it would be 2. The single arrow returns JSON null for product 4, and that is not the NULL of SQL.'],
      ['0', 'Product 1 has no such key, and that gives a real NULL.'] ]),
    write('For some products, someone wrote `null` as the color and meant to come back later. Show the `name` of every product that **has the key** `color`, but no color in it.', { solution: `SELECT name
FROM products
WHERE attrs ? 'color' AND attrs->>'color' IS NULL;`, hint: 'Two conditions: the key is there, and its text is NULL.', done: 'Two products to finish. `jsonb_typeof(attrs->\'color\') = \'null\'` finds them as well.', mistakes: [
      [/-> ?'color' is null/i, 'The single arrow gives JSON null here, and `IS NULL` does not recognize that. Use `->>`.', "SELECT name FROM products WHERE attrs ? 'color' AND attrs->'color' IS NULL;"],
      [/^(?!.*(\?|typeof|exists)).*->> ?'color' is null/i, 'This also finds products that never had the key. Add `attrs ? \'color\'`.', "SELECT name FROM products WHERE attrs->>'color' IS NULL;"] ] }) ] },

  { id: 'postgresql-3-3', title: 'Does it contain this?', summary: 'The operator @>, and searching keys', steps: [
    read('Ask with a piece of JSON', '`@>` means **contains**. On the right you write a small document, and you get every row whose document has at least that in it.\n\nOne comparison can test several keys, and it knows numbers from words. It is also the form that an index can speed up, as you will see later.', `SELECT name
FROM products
WHERE attrs @> '{"strings": 6, "top": "spruce"}';`),
    gap('Find the keyboards with weighted keys.', `SELECT name
FROM products
WHERE attrs ___ '{___: ___}';`, 'Keys always wear double quotes in JSON. Numbers, true and false never do.', [
      [['@>', 'The document contains the piece on the right.'], ['=', 'Then the document would need to be exactly this, with nothing else in it.'], ['->', 'The arrow takes a value out. It does not compare.']],
      [['"weighted"', 'A key is always in double quotes.'], ['weighted', 'Without quotes this is not valid JSON.'], ["'weighted'", 'Single quotes would end the text in the middle. JSON uses double quotes.']],
      [['true', 'The value is a boolean, so it has no quotes.'], ['"true"', 'That is a word with four letters, not the boolean. Nothing would match.'], ['TRUE', 'JSON is strict: only small letters are allowed.']] ]),
    write('A customer wants a guitar with **12** strings and a built-in pickup (`pickup` is true). Show `name` and `price`, with one `@>`.', { solution: `SELECT name, price
FROM products
WHERE attrs @> '{"strings": 12, "pickup": true}';`, names: true, hint: 'Put both keys into one small document, with a comma between them.', done: 'One guitar. The order of the keys does not matter.', must: [{ has: /@>/, why: 'The right guitar, but this lesson is about `@>`. Ask for both keys with one small document.' }], mistakes: [
      [/"(12|true)"/, 'With quotes, it is a word. For `@>`, the word "12" and the number 12 are different, and nothing matches.', `SELECT name, price FROM products WHERE attrs @> '{"strings": "12", "pickup": true}';`],
      [/\{ ?(strings|pickup|')/i, 'In JSON, every key needs double quotes: `"strings"`.', "SELECT name, price FROM products WHERE attrs @> '{strings: 12, pickup: true}';"] ] }),
    says('Remember the cable whose length was written in quotes. Is it found?', `SELECT COUNT(*)
FROM products
WHERE name = 'Corvina Cable 10 m'
  AND attrs @> '{"length_m": 10}';`, [
      ['0', 'Right. The document says `"10"`, a word, and the question asks for the number 10. No error, no row. Mixed types are the most common reason why `@>` finds too little.'],
      ['1', '`@>` compares types as well. The word "10" does not contain the number 10.'],
      ['An error', 'Different types are allowed in JSON. They are not equal, and that is all.'] ]),
    read('Look inside a list', 'A list contains another list when all its elements are in there, in any order. So `["tuner"]` asks: is a tuner among the extras?\n\nKeep the square brackets. `{"includes": "tuner"}` asks for a word where the document has a list, and finds nothing.', `SELECT name, attrs->'includes' AS includes
FROM products
WHERE attrs @> '{"includes": ["pedal"]}';`),
    write('Which products come with both a `bag` and a `tuner` in `includes`? Show the `name`.', { solution: `SELECT name
FROM products
WHERE attrs @> '{"includes": ["bag", "tuner"]}';`, hint: 'One list with two words inside the small document.', done: 'The ukulele set. Its third extra does not disturb: "contains" means at least these.', mistakes: [
      [/"includes" ?: ?"/i, 'The value is a list, so the piece you ask for must be a list too, with square brackets.', `SELECT name FROM products WHERE attrs @> '{"includes": "bag"}';`],
      [/->> ?'includes' = /i, 'This compares the whole list. Ask whether it **contains** the two words.', `SELECT name FROM products WHERE attrs->>'includes' = '["bag", "tuner"]';`] ] }),
    read('Ask for keys only', '`?` asks for one key. `?|` asks for **any** key of a list, and `?&` for **all** of them. The list is written as `ARRAY[...]`.\n\nThese operators see only the outer level of the document. A key inside `power` is not found.', `SELECT name
FROM products
WHERE attrs ?| ARRAY['keys', 'pieces', 'volts']
ORDER BY id;`),
    ask('`volts` was in that list, and three keyboards have `"power": {"volts": 12, ...}`. Would the keyboards be found without the key `keys` in the list?', [
      ['No, because `volts` is one level deeper', 'Right. The outer level only has `power`. Ask `attrs->\'power\' ? \'volts\'` to look inside.'],
      ['Yes, `?|` looks through the whole document', 'It only looks at the outer level. Here the keyboards were found because of `keys`.'],
      ['No, because `?|` needs all keys', 'One key is enough for `?|`. All of them is `?&`.'] ]),
    fix('The shop window is black, so the owner wants all **Guitars** that are not black, also those where nobody wrote down the color. This finds only one of the five. Fix it.', { start: `SELECT name
FROM products
WHERE category = 'Guitars'
  AND attrs->>'color' <> 'black';`, solution: `SELECT name
FROM products
WHERE category = 'Guitars'
  AND NOT attrs @> '{"color": "black"}';`, hint: 'If the key is missing, `->>` gives NULL, and NULL <> \'black\' is unknown. Does `@>` have the same problem?', done: '`@>` answers true or false, also when the key is missing. So NOT turns it around safely. `IS DISTINCT FROM \'black\'` works as well.', mistakes: [
      [/"color" ?: ?"red"/i, 'That finds only the red one. The guitars without a color are still missing.', `SELECT name FROM products WHERE category = 'Guitars' AND attrs @> '{"color": "red"}';`],
      [/^(?!.*category)/i, 'Now other products are listed too. Keep the condition for the category.', `SELECT name FROM products WHERE NOT attrs @> '{"color": "black"}';`] ] }) ] },

  { id: 'postgresql-3-4', title: 'Changing a document', summary: 'Add, replace and remove, without losing the rest', steps: [
    read('Merge with two bars', '`||` lays one document over another. New keys are added, and keys that exist get the new value. Everything else stays.\n\nSo you never have to write the whole document again.', `UPDATE products
SET attrs = attrs || '{"color": "natural", "strings": 7}'
WHERE id = 1
RETURNING attrs;`),
    fix('This should add the color `blue` to the concert ukulele (id **7**). It does, but the strings and the weight are gone. Fix it.', { start: `UPDATE products
SET attrs = '{"color": "blue"}'
WHERE id = 7
RETURNING attrs;`, solution: `UPDATE products
SET attrs = attrs || '{"color": "blue"}'
WHERE id = 7
RETURNING attrs;`, hint: 'The new value of `attrs` should start with the old one.', done: 'A document is one value. If you SET it without the old one, all other keys are lost, and there is no warning.', mistakes: [
      [/\} ?' ?\|\| ?attrs/i, 'It works here, but the second document wins. If the ukulele already had a color, the old one would stay. Put `attrs` first.', `UPDATE products SET attrs = '{"color": "blue"}' || attrs WHERE id = 6 RETURNING attrs;`] ] }),
    says('The piano has `"power": {"volts": 12, "watts": 24}`. What is left of it?', `UPDATE products
SET attrs = attrs || '{"power": {"watts": 30}}'
WHERE id = 9
RETURNING attrs->'power';`, [
      ['{"watts": 30}', 'Right. `||` merges only the outer level. The whole value of `power` was replaced, and the volts are gone.'],
      ['{"volts": 12, "watts": 30}', 'That is what most people expect. But `||` does not go into the inner document. It replaces it.'],
      ['{"volts": 12, "watts": 24}', 'The key `power` exists on both sides, and the right side wins.'] ]),
    read('Change one spot deep inside', '`jsonb_set(document, path, value)` replaces exactly one place. The path is a list of keys in curly brackets, and the new value is JSON.\n\nThe word `Black` is not JSON, but `"Black"` is. To pass on a value from SQL, wrap it in `to_jsonb(...)`.', `UPDATE products
SET attrs = jsonb_set(attrs, '{power,watts}', '30')
WHERE id = 9
RETURNING attrs->'power' AS power;`),
    write('The keyboard with the id **10** gets a new adapter: `volts` inside `power` becomes **15**. The watts must stay. Return `attrs->\'power\'` as `power`.', { solution: `UPDATE products
SET attrs = jsonb_set(attrs, '{power,volts}', '15')
WHERE id = 10
RETURNING attrs->'power' AS power;`, names: true, hint: 'The path has two steps: power, then volts.', done: 'The volts are 15, and the watts are still there.', mistakes: [
      [/\|\| ?'\{ ?"power"/i, 'This replaces the whole inner document, and the watts are lost. Use `jsonb_set` with the path `{power,volts}`.', `UPDATE products SET attrs = attrs || '{"power": {"volts": 15}}' WHERE id = 10 RETURNING attrs->'power' AS power;`],
      [/'\{ ?volts ?\}'/i, 'This writes a new key `volts` on the outer level. The path must go through `power` first.', "UPDATE products SET attrs = jsonb_set(attrs, '{volts}', '15') WHERE id = 10 RETURNING attrs->'power' AS power;"],
      [/, ?'"15"'/, 'Now the volts are a word. Leave out the double quotes, so it stays a number.', `UPDATE products SET attrs = jsonb_set(attrs, '{power,volts}', '"15"') WHERE id = 10 RETURNING attrs->'power' AS power;`] ] }),
    read('One NULL can empty the document', 'If the new value is a NULL from SQL, the whole result of `jsonb_set` is NULL, and so is `attrs || NULL`. The complete document would be erased.\n\nHere the column is `NOT NULL`, and only that saves the data. Always give a jsonb column `NOT NULL DEFAULT \'{}\'`, where `{}` is an empty document.', `UPDATE products
SET attrs = jsonb_set(attrs, '{color}', to_jsonb(NULL::text))
WHERE id = 5;`, { fails: true }),
    write('Repair the cable whose length is a word. For every product where the type of `length_m` is `string`, turn the length into a number. Return `name` and `attrs`.', { solution: `UPDATE products
SET attrs = jsonb_set(attrs, '{length_m}',
  to_jsonb((attrs->>'length_m')::numeric))
WHERE jsonb_typeof(attrs->'length_m') = 'string'
RETURNING name, attrs;`, names: true, hint: 'From the inside out: take the text, turn it into numeric, wrap it in `to_jsonb`, and put it back with `jsonb_set`.', done: 'The 10 has no quotes any more. Now `@>` finds it, and the word cannot surprise a report.', mistakes: [
      [/^(?!.*where)/i, 'Without a WHERE, products that have no length get NULL, and the update is refused. Change only the rows where the type is `string`.', "UPDATE products SET attrs = jsonb_set(attrs, '{length_m}', to_jsonb((attrs->>'length_m')::numeric)) RETURNING name, attrs;"],
      [/^(?!.*(::|cast)).*to_jsonb/i, '`->>` gives text, and `to_jsonb` turns text into a JSON word again. Convert it to `::numeric` first.', "UPDATE products SET attrs = jsonb_set(attrs, '{length_m}', to_jsonb(attrs->>'length_m')) WHERE jsonb_typeof(attrs->'length_m') = 'string' RETURNING name, attrs;"] ] }),
    read('Take something away', '`-` removes a key, or a word from a list. `#-` removes what is at the end of a path.\n\nRemoving a key that is not there does nothing, and gives no error.', `SELECT attrs - 'keys' - 'includes' AS fewer_keys,
  attrs#-'{power,watts}' AS no_watts
FROM products
WHERE id = 9;`),
    write('Two products have the color `null`, which says nothing. Remove the key `color` from exactly these rows. Return `id` and `attrs`.', { solution: `UPDATE products
SET attrs = attrs - 'color'
WHERE attrs ? 'color' AND attrs->>'color' IS NULL
RETURNING id, attrs;`, names: true, hint: 'You wrote this WHERE two lessons ago.', done: 'Rows 4 and 10. "Unknown" now has one form in the whole table: the key is missing.', mistakes: [
      [/^(?!.*(\?|typeof)).*->> ?'color' is null/i, 'This also touches rows that never had the key. They do not change, but they are written again. Add `attrs ? \'color\'`.', "UPDATE products SET attrs = attrs - 'color' WHERE attrs->>'color' IS NULL RETURNING id, attrs;"],
      [/^(?!.*where)/i, 'Now the red and the black guitar lose their color too. Add a WHERE.', "UPDATE products SET attrs = attrs - 'color' RETURNING id, attrs;"] ] }),
    ask('A colleague wants to count the visits of each product page in `attrs`, as `"views": 5120`. What do you say?', [
      ['Use a normal int column', 'Right. Each change of one key writes the complete document again, and updates its indexes. A number that changes all day, and that every row has, is a normal column.'],
      ['Fine, `jsonb_set` changes only that number', 'It looks like that, but PostgreSQL stores a new copy of the whole row each time.'],
      ['Fine, but use `||` because it is faster', 'Both write the whole document again. The way you spell it makes no difference.'] ]) ] },
] }
