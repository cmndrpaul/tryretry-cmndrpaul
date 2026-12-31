import type { Unit } from '../types.ts'

export const unit2: Unit = { title: 'Filtering rows', lessons: [
  { id: 'sql-1-5', title: 'WHERE', summary: 'Keep only the rows that match', steps: [
    { t: 'read', title: 'WHERE is a filter', body: 'SELECT picks columns. `WHERE` picks rows. The database checks the condition on every row and keeps the ones where it is true.\n\nThe signs are `=`, `<>` (not equal), `<`, `>`, `<=` and `>=`.', code: 'SELECT name, price\nFROM products\nWHERE price < 90;', art: `  12 rows
     |
  [ price < 90 ? ] --no--> left out
     |
     yes
     |
  4 rows` },
    { t: 'choice', q: 'Which query finds the customers in Cebu City?', options: [
      { text: "`SELECT name FROM customers WHERE city = 'Cebu City';`", ok: true, why: 'Right. Text values go in single quotes.' },
      { text: '`SELECT name FROM customers WHERE city = Cebu City;`', why: 'Without quotes, SQL thinks Cebu is a column name and gets lost at the next word.' },
      { text: '`SELECT name FROM customers WHERE city = "Cebu City";`', why: 'In standard SQL, double quotes mean a column name. It would look for a column called Cebu City.' },
      { text: "`SELECT name FROM customers WHERE city = 'cebu city';`", why: 'It runs, but finds nobody. PostgreSQL text comparison cares about capitals, and the table says Cebu City.' } ] },
    { t: 'output', q: 'Prices in the Pastry category are 65, 55 and 75. What does this return?', code: "SELECT name FROM products WHERE category = 'Pastry' AND price > 65;", options: [
      { text: 'Banana Bread', ok: true, why: 'Right. It costs 75, the only pastry above 65.' },
      { text: 'Ensaymada, Banana Bread', why: 'Ensaymada costs exactly 65, and 65 is not greater than 65. You would need `>=` to include it.' },
      { text: 'Cheese Roll', why: 'Cheese Roll costs 55, which is below 65.' } ] },
    { t: 'blank', q: 'Find products priced 150 or more.', code: 'SELECT name\nFROM products\n___ price ___ 150;', done: 'WHERE starts the filter, and >= includes 150 itself.', blanks: [
      [{ text: 'WHERE', ok: true, why: 'WHERE starts a row filter.' }, { text: 'IF', why: 'Many languages use IF, but a SQL query filters rows with WHERE.' }, { text: 'WHEN', why: 'WHEN exists in SQL, but only inside CASE. Filters use WHERE.' }],
      [{ text: '>=', ok: true, why: 'Greater than or equal to.' }, { text: '>', why: 'This leaves out products that cost exactly 150, such as Hojicha Latte. "Or more" includes 150.' }, { text: '=>', why: 'The signs are in the wrong order. SQL writes it `>=`, just as you say it: greater than or equal.' }] ] },
    { t: 'fix', q: 'This should list refunded orders, but it fails. Fix it.', start: 'SELECT id, total\nFROM orders\nWHERE status = "refunded";', solution: "SELECT id, total FROM orders WHERE status = 'refunded';", hint: 'Look closely at the quotes.', done: 'Single quotes for text values. It is one of the most common fixes in SQL.', mistakes: [
      { when: /= refunded/i, why: 'Without any quotes, SQL looks for a column called refunded. Put the word in single quotes.', example: 'SELECT id, total FROM orders WHERE status = refunded;' },
      { when: /'refund'|'Refunded'/, why: "The value must match the data exactly. In this table it is written `'refunded'`, all lowercase.", example: "SELECT id, total FROM orders WHERE status = 'Refunded';" } ] },
    { t: 'write', q: 'The café is out of some items. Show the `name` of every product with a `stock` of 0.', start: '', solution: 'SELECT name FROM products WHERE stock = 0;', hint: 'Numbers do not need quotes.', done: 'Two items to restock.', mistakes: [
      { when: /stock (>|<>|!=) 0/i, why: 'That finds products still in stock, which is the opposite. Use `=` to match exactly 0.', example: 'SELECT name FROM products WHERE stock > 0;' },
      { when: /stock is null/i, why: 'Zero and NULL are different. Zero means "we have none". NULL means "we do not know". Here the value is 0.', example: 'SELECT name FROM products WHERE stock IS NULL;' } ] } ] },

  { id: 'sql-1-6', title: 'AND, OR, NOT', summary: 'Combine conditions safely', steps: [
    { t: 'read', title: 'Two conditions at once', body: '`AND` keeps a row only if **both** sides are true. `OR` keeps it if **at least one** side is true. `NOT` flips the answer.', code: "SELECT name, price, stock\nFROM products\nWHERE category = 'Coffee' AND stock > 30;", art: `  a      b      a AND b   a OR b
  true   true    true      true
  true   false   false     true
  false  false   false     false` },
    { t: 'choice', q: 'A row has `status = \'paid\'` and `total = 95`. Which condition keeps it?', options: [
      { text: "`status = 'paid' OR total > 300`", ok: true, why: 'Right. The first side is true, and OR needs only one.' },
      { text: "`status = 'paid' AND total > 300`", why: 'AND needs both. The status matches, but 95 is not above 300.' },
      { text: "`NOT status = 'paid'`", why: 'NOT flips it: this keeps every order that is not paid.' },
      { text: "`status = 'pending' OR total > 300`", why: 'Neither side is true for this row, so OR leaves it out.' } ] },
    { t: 'read', title: 'AND goes before OR', body: 'When you mix them, SQL works out `AND` first, just as math does multiplication before addition. Brackets make your meaning clear.\n\nCompare the results with and without the brackets here.', code: "SELECT name, category, price\nFROM products\nWHERE (category = 'Tea' OR category = 'Coffee')\n  AND price < 100;" },
    { t: 'choice', q: 'Without brackets, what does this find?', code: "WHERE category = 'Tea' OR category = 'Coffee' AND price < 100", options: [
      { text: 'All tea, plus coffee under 100', ok: true, why: 'Right. AND joins only the coffee and price parts, so tea of any price gets in.' },
      { text: 'Tea and coffee under 100', why: 'That is what it looks like, but AND is worked out first. You need brackets around the OR part to get this.' },
      { text: 'Nothing, it is an error', why: 'It runs without a complaint, which is why this bug is easy to miss.' } ] },
    { t: 'fix', q: 'This should find **paid** orders from customer 1 or customer 5. It lets a pending order in. Fix it.', start: "SELECT id, customer_id, status\nFROM orders\nWHERE customer_id = 1 OR customer_id = 5 AND status = 'paid';", solution: "SELECT id, customer_id, status FROM orders WHERE (customer_id = 1 OR customer_id = 5) AND status = 'paid';", hint: 'Group the two customers together.', done: 'Brackets make the OR happen first, so the paid check covers both customers.', mistakes: [
      { when: /customer_id = 1 and customer_id = 5/i, why: 'One order has only one customer, so its `customer_id` can never be 1 and 5 at the same time. Use OR inside brackets.', example: "SELECT id, customer_id, status FROM orders WHERE (customer_id = 1 AND customer_id = 5) AND status = 'paid';" },
      { when: /where customer_id = 1 or customer_id = 5 and/i, why: 'AND still grabs `customer_id = 5` first, so customer 1 gets in with any status. Put brackets around the two customer checks.', example: "SELECT id, customer_id, status FROM orders WHERE customer_id = 1 OR customer_id = 5 AND status = 'paid';" } ] },
    { t: 'write', q: 'Show the `name` and `price` of coffees that cost less than 150 **and** are in stock.', start: '', solution: "SELECT name, price FROM products WHERE category = 'Coffee' AND price < 150 AND stock > 0;", hint: 'You can chain more than one AND.', done: 'Three conditions, all of them required.', mistakes: [
      { when: /\bor\b/i, why: 'OR lets in anything that passes just one check. This task needs every condition to be true, so join them with AND.', example: "SELECT name, price FROM products WHERE category = 'Coffee' OR price < 150;" },
      { when: /^(?!.*category)/i, why: 'There is no check for coffee, so tea and pastries get in too. Add a condition on `category`.', example: 'SELECT name, price FROM products WHERE price < 150 AND stock > 0;' } ] } ] },

  { id: 'sql-1-7', title: 'IN, BETWEEN and LIKE', summary: 'Shorter ways to match lists, ranges and patterns', steps: [
    { t: 'read', title: 'A list and a range', body: '`IN` checks against a list, which beats a long chain of ORs. `BETWEEN` checks a range and **includes both ends**.', code: "SELECT name, city\nFROM customers\nWHERE city IN ('Cebu City', 'Davao City');" },
    { t: 'output', q: 'Tea prices are 85, 120 and 150. What does this return?', code: "SELECT price FROM products WHERE category = 'Tea' AND price BETWEEN 85 AND 120;", options: [
      { text: '85, 120', ok: true, why: 'Right. BETWEEN includes both ends of the range.' },
      { text: '120', why: 'BETWEEN includes the lower end too, so 85 stays in.' },
      { text: '85', why: 'BETWEEN includes the upper end too, so 120 stays in.' },
      { text: '85, 120, 150', why: '150 is above the upper end of 120.' } ] },
    { t: 'read', title: 'LIKE matches patterns', body: 'Sometimes you know only part of the text. In a `LIKE` pattern, `%` stands for any run of characters, even none, and `_` stands for exactly one.\n\nUse `ILIKE` in PostgreSQL to ignore capital letters.', code: "SELECT name\nFROM products\nWHERE name LIKE '%Latte';", art: `  'Ube%'     starts with Ube
  '%Latte'   ends with Latte
  '%Tea%'    has Tea anywhere` },
    { t: 'choice', q: "Which names match `LIKE '%Iced%'`?", options: [
      { text: 'Iced Americano and Calamansi Iced Tea', ok: true, why: 'Right. With % on both sides, Iced can be anywhere.' },
      { text: 'Only Iced Americano', why: "That is `LIKE 'Iced%'`, which needs the name to start with Iced." },
      { text: 'Only a product called exactly Iced', why: 'Without any %, the match would be exact. The % signs allow extra text on both sides.' } ] },
    { t: 'fix', q: 'This should find all drinks with "Latte" in the name. It returns nothing. Fix it.', start: "SELECT name\nFROM products\nWHERE name = '%Latte%';", solution: "SELECT name FROM products WHERE name LIKE '%Latte%';", hint: 'The pattern is fine. The sign in front of it is not.', done: 'With `=`, the % is an ordinary character. LIKE gives it its special meaning.', mistakes: [
      { when: /name = /i, why: "With `=`, SQL looks for a product literally called %Latte%. Patterns only work with LIKE.", example: "SELECT name FROM products WHERE name = 'Latte';" },
      { when: /[Ll][Ii][Kk][Ee] '%latte%'/, why: 'LIKE cares about capital letters. Write Latte with a capital L, or use ILIKE.', example: "SELECT name FROM products WHERE name LIKE '%latte%';" },
      { when: /like 'Latte'/i, why: 'Without % signs, LIKE needs an exact match. Add % on both sides to allow other words around it.', example: "SELECT name FROM products WHERE name LIKE 'Latte';" } ] },
    { t: 'write', q: 'Show the `id`, `total` and `ordered_on` of orders made from 5 August to 8 August 2025, both days included.', start: '', solution: "SELECT id, total, ordered_on FROM orders WHERE ordered_on BETWEEN '2025-08-05' AND '2025-08-08';", hint: "Dates are written like text: '2025-08-05'.", done: 'Dates work with BETWEEN the same way numbers do.', mistakes: [
      { when: /between 2025|[<>=] ?2025/i, why: "The date needs single quotes. Without them, SQL reads 2025-08-05 as a subtraction: 2025 minus 8 minus 5.", example: 'SELECT id, total, ordered_on FROM orders WHERE ordered_on BETWEEN 2025-08-05 AND 2025-08-08;' },
      { when: /> '2025-08-05'|< '2025-08-08'/, why: 'Using `>` or `<` on its own leaves out the first or last day. Use `>=` and `<=`, or BETWEEN.', example: "SELECT id, total, ordered_on FROM orders WHERE ordered_on > '2025-08-05' AND ordered_on < '2025-08-08';" },
      { when: /'2025-08-08' and '2025-08-05'/i, why: 'BETWEEN needs the smaller value first. In this order no date can match.', example: "SELECT id, total, ordered_on FROM orders WHERE ordered_on BETWEEN '2025-08-08' AND '2025-08-05';" } ] } ] },

  { id: 'sql-1-8', title: 'Missing values', summary: 'Why NULL is not zero and not empty', steps: [
    { t: 'read', title: 'NULL means unknown', body: 'Some customers never gave an email. Their `email` is `NULL`, which means "no value here".\n\nNULL is not zero, not a blank, and not the word NULL. You check for it with `IS NULL` or `IS NOT NULL`.', code: 'SELECT name, email\nFROM customers\nWHERE email IS NULL;', art: `   0      a number: none left
   ''     text: written, but empty
  NULL    nothing recorded  (?_?)` },
    { t: 'choice', q: 'What does `WHERE email = NULL` find?', options: [
      { text: 'No rows, ever', ok: true, why: 'Right. Comparing anything with an unknown gives unknown, never true. So no row gets through.' },
      { text: 'Customers without an email', why: 'It reads that way, but `= NULL` is never true. You need `IS NULL`.' },
      { text: 'An error message', why: 'There is no error, only an empty result. That makes this bug hard to notice.' } ] },
    { t: 'output', q: 'Of 10 customers, 3 have no email and the other 7 use example.com. How many does this count?', code: "SELECT COUNT(*) FROM customers WHERE email NOT LIKE '%gmail.com';", options: [
      { text: '7', ok: true, why: 'Right. The 3 unknown emails are left out, because SQL cannot say whether an unknown matches.' },
      { text: '10', why: 'Nobody uses gmail, so 10 seems fair. But for a NULL email the answer is unknown, and WHERE keeps only true.' },
      { text: '3', why: 'Those are the customers with no email, and they are exactly the ones left out.' },
      { text: '0', why: 'Seven emails are known and do not end in gmail.com, so they are counted.' } ] },
    { t: 'blank', q: 'Find customers who did give an email.', code: 'SELECT name\nFROM customers\nWHERE email ___ ;', done: 'IS NOT NULL keeps rows where a value exists.', blanks: [
      [{ text: 'IS NOT NULL', ok: true, why: 'This keeps rows that have a value.' }, { text: '<> NULL', why: 'Comparing with NULL is never true, so this finds nobody. NULL needs IS or IS NOT.' }, { text: 'IS NULL', why: 'This finds the opposite: customers without an email.' }, { text: "<> 'NULL'", why: "In quotes, 'NULL' is just a four-letter word. It would seem to work here, because unknown emails are dropped anyway, but it is not testing for a missing value." }] ] },
    { t: 'fix', q: 'This should list customers with no email. It returns nothing. Fix it.', start: 'SELECT name, city\nFROM customers\nWHERE email = NULL;', solution: 'SELECT name, city FROM customers WHERE email IS NULL;', hint: 'NULL has its own way of being checked.', done: 'IS NULL is the only reliable way to find missing values.', mistakes: [
      { when: /email = ''/, why: "`''` is text with nothing in it. These emails are not empty text, they were never recorded, so use IS NULL.", example: "SELECT name, city FROM customers WHERE email = '';" },
      { when: /email = '?null/i, why: 'An equals sign never matches a missing value. Replace `= NULL` with `IS NULL`.', example: 'SELECT name, city FROM customers WHERE email = NULL;' },
      { when: /is not null/i, why: 'That finds customers who do have an email. Remove NOT.', example: 'SELECT name, city FROM customers WHERE email IS NOT NULL;' } ] },
    { t: 'write', q: 'Marketing wants to email people in Quezon City. Show `name` and `email` for customers there who have an email.', start: '', solution: "SELECT name, email FROM customers WHERE city = 'Quezon City' AND email IS NOT NULL;", must: [{ has: /email is not null/i, why: 'Everyone in Quezon City has an email today, so your rows match. But a new customer without one would slip in. Add `AND email IS NOT NULL` so the query stays right.' }], hint: 'Two conditions: one for the city and one for the email.', done: 'The query is right today, and stays right when the data changes.', mistakes: [
      { when: /\bor\b/i, why: 'OR lets in everyone who has an email, from any city. Both conditions must be true, so use AND.', example: "SELECT name, email FROM customers WHERE city = 'Quezon City' OR email IS NOT NULL;" } ] } ] },
] }
