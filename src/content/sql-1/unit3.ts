import type { Unit } from '../types.ts'

export const unit3: Unit = { title: 'Sorting and totals', lessons: [
  { id: 'sql-1-9', title: 'ORDER BY', summary: 'Sort results and find the top few', steps: [
    { t: 'read', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price'], rows: [5,4,8], hi: ['price'], note: 'price DESC' }] }, title: 'Sort with ORDER BY', body: 'A table has no fixed order. If order matters, ask for it with `ORDER BY`.\n\nIt sorts from small to large. Add `DESC` to go from large to small.', code: 'SELECT name, price\nFROM products\nORDER BY price DESC;' },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price'], rows: [1,2,3], hi: ['price'] }] }, q: 'What happens if you write `ORDER BY price` with nothing after it?', options: [
      { text: 'Lowest price first', ok: true, why: 'Right. Ascending is the default, so ASC is optional.' },
      { text: 'Highest price first', why: 'That needs DESC. Without it, SQL goes from low to high.' },
      { text: 'An error, because the direction is missing', why: 'The direction is optional. SQL uses ascending when you leave it out.' } ] },
    { t: 'order', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','category','price'], rows: [6,7,8], row: 8 }] }, q: 'Build a query for the most expensive tea.', done: 'Filter, then sort, then take one. The clauses always go in this order.', lines: [
      { code: 'SELECT name, price', why: 'SELECT always opens the query.' },
      { code: 'FROM products', why: 'FROM follows the column list.' },
      { code: "WHERE category = 'Tea'", why: 'WHERE comes right after FROM, so rows are filtered before they are sorted.' },
      { code: 'ORDER BY price DESC', why: 'ORDER BY comes after WHERE and before LIMIT.' },
      { code: 'LIMIT 1;', why: 'LIMIT is last. It takes rows from the sorted list.' } ] },
    { t: 'output', show: { k: 'tables', tables: [{ of: 'customers', cols: ['name','joined'], rows: [8,9,10], hi: ['joined'] }] }, q: 'The three newest customers joined on 21 July, 7 June and 19 May. Who does this return?', code: 'SELECT name FROM customers ORDER BY joined DESC LIMIT 2;', options: [
      { text: 'Miguel Ocampo, Bea Navarro', ok: true, why: 'Right. For dates, DESC means newest first: 21 July, then 7 June.' },
      { text: 'Andrea Villanueva, Marco Dela Cruz', why: 'Those two joined first. You would get them with ASC.' },
      { text: 'Bea Navarro, Miguel Ocampo', why: 'These are the right people the wrong way round. The newest, Miguel, comes first with DESC.' } ] },
    { t: 'read', title: 'Sort by more than one column', body: 'Add a second column to settle ties. This sorts by category first. Inside each category, the most expensive comes first.', code: 'SELECT category, name, price\nFROM products\nORDER BY category, price DESC;' },
    { t: 'fix', q: 'This should show the 3 cheapest products, cheapest first. Fix it.', start: 'SELECT name, price\nFROM products\nLIMIT 3\nORDER BY price DESC;', solution: 'SELECT name, price FROM products ORDER BY price LIMIT 3;', ordered: true, hint: 'There are two problems: the order of the clauses and the direction.', done: 'Sort first, then take three.', mistakes: [
      { when: /limit \d+ order/i, why: 'LIMIT must come after ORDER BY. SQL sorts the full list and then cuts it.', example: 'SELECT name, price FROM products LIMIT 3 ORDER BY price;' },
      { when: /desc/i, why: 'DESC puts the most expensive first. For the cheapest, remove DESC.', example: 'SELECT name, price FROM products ORDER BY price DESC LIMIT 3;' } ] },
    { t: 'write', q: 'Show the `name` and `stock` of all products that are in stock, with the highest stock first.', start: '', solution: 'SELECT name, stock FROM products WHERE stock > 0 ORDER BY stock DESC;', ordered: true, hint: 'Filter with WHERE, then sort.', done: 'Filtered and sorted, ready for the stockroom.', mistakes: [
      { when: /order by .*where/i, why: 'WHERE has to come before ORDER BY. SQL filters the rows and then sorts what is left.', example: 'SELECT name, stock FROM products ORDER BY stock DESC WHERE stock > 0;' },
      { when: /^(?!.*where)/i, why: 'The two sold-out products are still in your list. Add `WHERE stock > 0`.', example: 'SELECT name, stock FROM products ORDER BY stock DESC;' },
      { when: /^(?!.*desc)/i, why: 'Your list goes from low to high. Add DESC to put the highest stock first.', example: 'SELECT name, stock FROM products WHERE stock > 0 ORDER BY stock;' } ] } ] },

  { id: 'sql-1-10', title: 'Counting and adding up', summary: 'COUNT, SUM, AVG, MIN and MAX', steps: [
    { t: 'read', show: { k: 'sum' }, title: 'Many rows in, one number out', body: 'These functions squeeze a whole column into one value:\n\n`COUNT` how many, `SUM` the total, `AVG` the average, `MIN` the smallest, `MAX` the largest.', code: 'SELECT COUNT(*) AS orders, SUM(total) AS sales, MAX(total) AS biggest\nFROM orders;' },
    { t: 'output', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price'], rows: [9,10,11], hi: ['price'] }] }, q: 'Pastries cost 65, 55 and 75. What does this return?', code: "SELECT SUM(price) FROM products WHERE category = 'Pastry';", options: [
      { text: '195', ok: true, why: 'Right. 65 + 55 + 75 is 195.' },
      { text: '3', why: 'That is how many pastries there are, which is COUNT. SUM adds up the values.' },
      { text: '65', why: 'That is the average, which is AVG. SUM is the full total.' },
      { text: '65, 55, 75', why: 'Those are the separate prices. SUM turns them into one number.' } ] },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'customers', cols: ['name','email'], rows: [1,2,3,6], hi: ['email'] }] }, q: 'Three of the 10 customers have no email. What does `COUNT(email)` return?', options: [
      { text: '7', ok: true, why: 'Right. COUNT on a column skips NULLs.' },
      { text: '10', why: 'That is `COUNT(*)`, which counts rows. `COUNT(email)` counts only rows where email has a value.' },
      { text: '3', why: 'Those are the missing ones. COUNT counts values that exist.' } ] },
    { t: 'blank', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price'], rows: [1,2,3], hi: ['price'] }] }, q: 'Find the average product price.', code: 'SELECT ___(price) AS average_price\nFROM products;', done: 'AVG adds the values and divides by how many there are.', blanks: [
      [{ text: 'AVG', ok: true, why: 'AVG is short for average.' }, { text: 'AVERAGE', why: 'That is the spreadsheet name. In SQL it is AVG.' }, { text: 'SUM', why: 'SUM gives the total of all prices, not the average.' }, { text: 'COUNT', why: 'COUNT gives the number of prices, whatever they are.' }] ] },
    { t: 'fix', q: 'This should show the total sales from **paid** orders. It fails. Fix it.', start: "SELECT id, SUM(total) AS paid_sales\nFROM orders\nWHERE status = 'paid';", solution: "SELECT SUM(total) AS paid_sales FROM orders WHERE status = 'paid';", hint: 'You get one total. Which single id would sit next to it?', done: 'One total has no single id, so the id had to go.', mistakes: [
      { when: /select id/i, why: 'There are many ids but only one total, so SQL cannot put them on the same row. Remove `id`.', example: "SELECT id, SUM(total) AS paid_sales FROM orders WHERE status = 'paid';" },
      { when: /^(?!.*where)/i, why: 'Now it adds up refunded and pending orders too. Keep the WHERE line.', example: 'SELECT SUM(total) AS paid_sales FROM orders;' } ] },
    { t: 'write', q: 'In one row, show the lowest price as `cheapest` and the highest price as `priciest` from `products`.', start: '', solution: 'SELECT MIN(price) AS cheapest, MAX(price) AS priciest FROM products;', names: true, hint: 'Two functions, one comma, two aliases.', done: 'Two totals fit side by side, because each is a single value.', mistakes: [
      { when: /order by/i, why: 'Sorting gives you a list of rows. Here you need two numbers in one row, so use MIN and MAX.', example: 'SELECT price AS cheapest FROM products ORDER BY price LIMIT 1;' },
      { when: /max\(price\).*min\(price\)/i, why: 'The two are swapped. `cheapest` comes first and needs MIN, then `priciest` with MAX.', example: 'SELECT MAX(price) AS cheapest, MIN(price) AS priciest FROM products;' } ] } ] },

  { id: 'sql-1-11', title: 'Cleaner numbers', summary: 'ROUND results and count unique values', steps: [
    { t: 'read', show: { k: 'nest' }, title: 'Round it off', body: 'Averages often come with a long tail of decimals. `ROUND(value, 2)` keeps two of them. You can put one function inside another: the inner one runs first.', code: 'SELECT AVG(total) AS raw, ROUND(AVG(total), 2) AS neat\nFROM orders;' },
    { t: 'output', q: 'What does this return?', code: 'SELECT ROUND(87.456, 1);', options: [
      { text: '87.5', ok: true, why: 'Right. One decimal is kept, and .456 rounds up to .5.' },
      { text: '87.4', why: 'That cuts the rest off. ROUND looks at the next digit, 5, and rounds up.' },
      { text: '87', why: 'That is rounding to 0 decimals. The 1 keeps one.' },
      { text: '87.46', why: 'That is two decimals. The second value here is 1.' } ] },
    { t: 'read', title: 'Count each one once', body: '`COUNT(DISTINCT column)` counts different values. The `orders` table has 20 orders, but how many different customers placed them?', code: 'SELECT COUNT(customer_id) AS orders,\n       COUNT(DISTINCT customer_id) AS buyers\nFROM orders;' },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'orders', cols: ['id','customer_id','total'], rows: [1,5,15], hi: ['customer_id'] }] }, q: 'One customer ordered 3 times. How much do those orders add to `COUNT(DISTINCT customer_id)`?', options: [
      { text: '1', ok: true, why: 'Right. It is one customer, however often they come back.' },
      { text: '3', why: 'Plain COUNT would add 3. DISTINCT counts each customer once.' },
      { text: '0', why: 'Repeated values are not thrown away. One copy is kept and counted.' } ] },
    { t: 'fix', q: 'This should show the average paid order as `average_order`, rounded to 2 decimals. Fix it.', start: "SELECT AVG(ROUND(total, 2)) AS average_order\nFROM orders\nWHERE status = 'paid';", solution: "SELECT ROUND(AVG(total), 2) AS average_order FROM orders WHERE status = 'paid';", names: true, hint: 'Which should happen first, the average or the rounding?', done: 'Average first, round last. Rounding early does nothing here, and in other data it can change the answer.', mistakes: [
      { when: /avg\(round/i, why: 'This rounds each order first and then averages, so the long decimals come back. Put AVG on the inside.', example: "SELECT AVG(ROUND(total, 2)) AS average_order FROM orders WHERE status = 'paid';" },
      { when: /round\(avg\(total\)\)/i, why: 'Without the 2, ROUND removes all decimals. Write `ROUND(AVG(total), 2)`.', example: "SELECT ROUND(AVG(total)) AS average_order FROM orders WHERE status = 'paid';" } ] },
    { t: 'write', q: 'How many different products have been ordered at least once? Show the number as `products_sold`, using the `orders` table.', start: '', solution: 'SELECT COUNT(DISTINCT product_id) AS products_sold FROM orders;', names: true, hint: 'Each order stores a product_id, and some repeat.', done: 'Orders point at products by id, so counting different ids answers it.', mistakes: [
      { when: /from products/i, why: 'That counts everything on the menu, sold or not. The `orders` table knows what was actually ordered.', example: 'SELECT COUNT(*) AS products_sold FROM products;' },
      { when: /distinct count/i, why: 'DISTINCT is in the wrong place. Here it removes repeats from a result that has only one row. Put it inside the brackets.', example: 'SELECT DISTINCT COUNT(product_id) AS products_sold FROM orders;' },
      { when: /count\((\*|product_id|id)\)/i, why: 'That counts all 20 orders, so popular products are counted many times. Add DISTINCT inside the brackets.', example: 'SELECT COUNT(product_id) AS products_sold FROM orders;' } ] } ] },

  { id: 'sql-1-12', title: 'Putting it together', summary: 'How the database really reads your query', steps: [
    { t: 'read', show: { k: 'flow' }, title: 'Written order and working order', body: 'You write SELECT first, but the database does it nearly last. Knowing this explains many odd errors.' },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price','stock'], rows: [1,2,3], hi: ['price','stock'] }] }, q: 'Why does this fail?', code: 'SELECT name, price * stock AS value\nFROM products\nWHERE value > 2000;', options: [
      { text: 'WHERE runs before the name `value` exists', ok: true, why: 'Right. Aliases are made in the SELECT step, which comes after WHERE. Repeat the calculation instead: `WHERE price * stock > 2000`.' },
      { text: 'You cannot do math on two columns', why: 'You can, and you have. The calculation is fine. The problem is using its new name too early.' },
      { text: '2000 needs quotes', why: 'Numbers do not take quotes.' } ] },
    { t: 'choice', q: 'Can ORDER BY use an alias made in SELECT?', options: [
      { text: 'Yes, because sorting happens after SELECT', ok: true, why: 'Right. By then the new name exists.' },
      { text: 'No, aliases only label the output', why: 'WHERE cannot use them, but ORDER BY runs later, once the name exists.' },
      { text: 'Only if the alias is in quotes', why: 'Quotes are not needed. The plain alias works.' } ] },
    { t: 'order', show: { k: 'tables', tables: [{ of: 'orders', cols: ['id','status','total'], rows: [10,13,16], hi: ['total'] }] }, q: 'Build a query for the 3 biggest paid orders.', done: 'All five clauses, in the order SQL expects.', lines: [
      { code: 'SELECT id, total', why: 'SELECT and its columns open the query.' },
      { code: 'FROM orders', why: 'FROM comes straight after the columns.' },
      { code: "WHERE status = 'paid'", why: 'WHERE follows FROM.' },
      { code: 'ORDER BY total DESC', why: 'Sorting comes after filtering.' },
      { code: 'LIMIT 3;', why: 'LIMIT closes the query.' } ] },
    { t: 'fix', q: 'This should show products whose stock is worth more than 3000 pesos, highest value first. Fix it.', start: 'SELECT name, price * stock AS value\nFROM products\nWHERE value > 3000\nORDER BY value DESC;', solution: 'SELECT name, price * stock AS value FROM products WHERE price * stock > 3000 ORDER BY value DESC;', ordered: true, hint: 'Which clause runs before the alias exists?', done: 'WHERE needs the full calculation. ORDER BY can use the short name.', mistakes: [
      { when: /where value/i, why: '`value` does not exist yet when WHERE runs. Write the calculation there: `price * stock > 3000`.', example: 'SELECT name, price * stock AS value FROM products WHERE value > 3000;' },
      { when: /^(?!.*desc)/i, why: 'The rows are right, but the highest value should come first. Keep DESC at the end.', example: 'SELECT name, price * stock AS value FROM products WHERE price * stock > 3000 ORDER BY value;' } ] },
    { t: 'write', q: 'Show the `id`, `customer_id` and `total` of the 5 largest **paid** orders, largest first.', start: '', solution: "SELECT id, customer_id, total FROM orders WHERE status = 'paid' ORDER BY total DESC LIMIT 5;", ordered: true, hint: 'Use all five clauses: SELECT, FROM, WHERE, ORDER BY, LIMIT.', done: 'You can now write a complete query from a blank page.', mistakes: [
      { when: /^(?!.*limit)/i, why: 'This returns every paid order. Add `LIMIT 5` at the end.', example: "SELECT id, customer_id, total FROM orders WHERE status = 'paid' ORDER BY total DESC;" },
      { when: /^(?!.*desc)/i, why: 'This starts with the smallest orders. Add DESC after `total`.', example: "SELECT id, customer_id, total FROM orders WHERE status = 'paid' ORDER BY total LIMIT 5;" },
      { when: /order by quantity/i, why: 'That sorts by how many items were bought. The largest order here means the highest `total`.', example: "SELECT id, customer_id, total FROM orders WHERE status = 'paid' ORDER BY quantity DESC LIMIT 5;" } ] } ] },
] }
