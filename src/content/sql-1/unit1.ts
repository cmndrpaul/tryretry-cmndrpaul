import type { Unit } from '../types.ts'

export const unit1: Unit = { title: 'Reading a table', lessons: [
  { id: 'sql-1-1', title: 'Tables, rows and columns', summary: 'What a database looks like inside', steps: [
    { t: 'read', show: { k: 'tables', tables: [{ of: 'products', cols: ['id','name','price'], rows: [1,2,3], col: 'price', row: 2, label: true }] }, title: 'A database is a set of tables', body: 'You just joined a small café chain. Its sales live in a database with three tables: `products`, `customers` and `orders`.\n\nA **row** is one thing, such as one drink on the menu. A **column** is one fact about it, such as its price.' },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['id','name','category','price'], rows: [1,2,3], row: 2 }] }, q: 'In the `products` table, what does one row hold?', options: [
      { text: 'Everything recorded about one product', ok: true, why: 'Right. One row is one product, with a value for each column.' },
      { text: 'The price of every product', why: 'That is a column. The `price` column runs down through all the rows.' },
      { text: 'The names of all the tables', why: 'Table names belong to the database itself. A row lives inside one table.' },
      { text: 'One order from a customer', why: 'Orders are rows too, but in the `orders` table. Each table keeps one kind of thing.' } ] },
    { t: 'read', show: { k: 'tables', link: true, tables: [{ of: 'orders', cols: ['id', 'customer_id', 'product_id'], rows: [1, 2] }, { of: 'customers', cols: ['id', 'name'], rows: [1, 2] }, { of: 'products', cols: ['id', 'name'], rows: [1, 2] }] }, title: 'Tables point at each other', body: 'An order does not repeat the customer\'s name or the drink. It stores their **id** numbers instead.\n\nTo see who bought what, take the number in the order and find the same `id` in the other table.' },
    { t: 'match', show: { k: 'tables', link: true, tables: [{ of: 'orders', cols: ['id', 'customer_id', 'product_id'], rows: [1, 2] }, { of: 'customers', cols: ['id', 'name'], rows: [1, 2] }, { of: 'products', cols: ['id', 'name'], rows: [1, 2, 6] }] }, q: 'Follow the id numbers. What did each customer order?', bank: ['Barako Brew', 'Spanish Latte', 'Calamansi Iced Tea'], done: 'You just joined three tables in your head. Later, SQL will do this for you.', rows: [
      { label: 'Andrea Villanueva', answer: 'Spanish Latte', why: 'Andrea is customer 1. Find the order with `customer_id` 1: its `product_id` is 2. In the products table, 2 is Spanish Latte.' },
      { label: 'Marco Dela Cruz', answer: 'Barako Brew', why: 'Marco is customer 2. Find the order with `customer_id` 2: its `product_id` is 1. In the products table, 1 is Barako Brew.' } ] },
    { t: 'read', title: 'SQL asks, the database answers', body: 'SQL is the language for asking a database questions. A question is called a **query**.\n\nThis one says: show me every column, from the products table. The `*` means "all columns". Press Run to try it.', code: 'SELECT *\nFROM products;' },
    { t: 'choice', q: 'Which part of this query says where the data comes from?', code: 'SELECT *\nFROM products;', options: [
      { text: '`FROM products`', ok: true, why: 'Right. FROM names the table to read.' },
      { text: '`SELECT`', why: 'SELECT chooses which columns to show. It does not say which table they are in.' },
      { text: '`*`', why: 'The star means "all columns". It says what to show, not where to look.' },
      { text: '`;`', why: 'The semicolon only marks the end of the query, like a full stop.' } ] },
    { t: 'blank', show: { k: 'tables', tables: [{ of: 'customers', cols: ['id','name','city'], rows: [1,2,3] }] }, q: 'Show every column of the customers table.', code: 'SELECT ___\nFROM ___;', done: 'The star asks for all columns, and FROM points at the table.', blanks: [
      [{ text: '*', ok: true, why: 'The star means all columns.' }, { text: 'ALL', why: 'ALL reads well in English, but in SQL the sign for "every column" is `*`.' }, { text: 'customers', why: 'This spot is for columns. The table name goes after FROM.' }],
      [{ text: 'customers', ok: true, why: 'That is the table we want.' }, { text: 'customer', why: 'Close, but the table is called `customers`. Names must match exactly.' }, { text: '*', why: 'FROM needs a table name. The star only works for columns.' }] ] },
    { t: 'write', q: 'Your turn. Show every column of the `orders` table.', start: '', solution: 'SELECT * FROM orders;', hint: 'It has the same shape as the products query. Only the table name changes.', done: 'You just read a real table: 20 orders with all their details.', mistakes: [
      { when: /from (products|customers)/i, why: 'That is a different table. The task asks for `orders`, so change the name after FROM.', example: 'SELECT * FROM products;' },
      { when: /^select from/i, why: 'SELECT needs to know which columns to show. Put `*` after it for all of them.', example: 'SELECT FROM orders;' } ] } ] },

  { id: 'sql-1-2', title: 'Choosing columns', summary: 'Ask only for what you need', steps: [
    { t: 'read', title: 'Name the columns you want', body: 'Real tables can have hundreds of columns, so you rarely want `*`. List the ones you need after SELECT, with a comma between them.', code: 'SELECT name, price\nFROM products;' },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['id','name','category','price','stock'], rows: [1,2,3], hi: ['name','stock'] }] }, q: 'Which query shows only product names and stock?', options: [
      { text: '`SELECT name, stock FROM products;`', ok: true, why: 'Right. Two columns, one comma, one table.' },
      { text: '`SELECT name stock FROM products;`', why: 'The comma is missing. SQL would show one column, `name`, and rename it "stock". It runs without an error, which makes this mistake easy to miss.' },
      { text: '`SELECT name, stock, FROM products;`', why: 'The extra comma before FROM is an error. SQL expects another column after every comma.' },
      { text: '`SELECT products FROM name, stock;`', why: 'This is the wrong way round. Columns go after SELECT, tables go after FROM.' } ] },
    { t: 'order', q: 'Put this query in the right order.', done: 'SELECT, then columns, then FROM and the table.', lines: [
      { code: 'SELECT', why: 'A query that reads data starts with SELECT.' },
      { code: 'name, city', why: 'The list of columns comes right after SELECT.' },
      { code: 'FROM', why: 'FROM comes after the columns and introduces the table.' },
      { code: 'customers;', why: 'The table name follows FROM, and the semicolon ends the query.' } ] },
    { t: 'fix', q: 'This query should list each customer\'s name and city, but it fails. Fix it.', start: 'SELECT name, city,\nFROM customers;', solution: 'SELECT name, city FROM customers;', hint: 'Read it aloud: name, city, and then...?', done: 'Commas go between columns, never after the last one.', mistakes: [
      { when: /,\s*from/i, why: 'There is still a comma right before FROM. SQL reads it as "one more column is coming" and then finds none.', example: 'SELECT name, city, FROM customers;' },
      { when: /select name city/i, why: 'You removed one comma too many. Without the comma between them, `city` becomes a new name for the `name` column.', example: 'SELECT name city FROM customers;' } ] },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['price','name'], rows: [1,2,3] }] }, q: 'Column order in your result depends on what?', options: [
      { text: 'The order you write them after SELECT', ok: true, why: 'Right. `SELECT price, name` puts price first, whatever the table looks like.' },
      { text: 'The order they have in the table', why: 'That is only true for `*`. When you name columns, your order wins.' },
      { text: 'Alphabetical order', why: 'SQL never sorts columns by name on its own.' } ] },
    { t: 'write', q: 'The kitchen needs a stock list. Show `name`, `category` and `stock` for every product.', start: '', solution: 'SELECT name, category, stock FROM products;', hint: 'Three columns, two commas.', done: 'Three columns, in the order the kitchen asked for.', mistakes: [
      { when: /select \*/i, why: 'The star returns every column, including `id` and `price`. The kitchen only asked for three, so list them by name.', example: 'SELECT * FROM products;' } ] } ] },

  { id: 'sql-1-3', title: 'Math and new names', summary: 'Calculate in a query and name the result with AS', steps: [
    { t: 'read', title: 'Columns can be calculated', body: 'You can do math right in the SELECT list with `+`, `-`, `*` and `/`. The table itself does not change. Only your result does.\n\nCalculated columns need a readable name. `AS` gives them one, called an **alias**.', code: 'SELECT name, price, price + 20 AS large_price\nFROM products;' },
    { t: 'output', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price'], rows: [1], hi: ['price'] }] }, q: 'Barako Brew costs 95. What does this return?', code: "SELECT price * 2 AS two_cups FROM products WHERE name = 'Barako Brew';", options: [
      { text: '190', ok: true, why: 'Right. 95 times 2 is 190, in a column called two_cups.' },
      { text: '95', why: 'That is the stored price. The query multiplies it by 2 before showing it.' },
      { text: 'two_cups', why: 'That is the column\'s name, shown at the top. The value under it is the calculation.' },
      { text: '97', why: 'That would be `price + 2`. The star between two values means multiply.' } ] },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price'], rows: [1,2,3], hi: ['price'] }] }, q: 'After running `SELECT price * 2 FROM products`, what is in the products table?', options: [
      { text: 'The same prices as before', ok: true, why: 'Right. SELECT only reads. It never changes what is stored.' },
      { text: 'Doubled prices', why: 'SELECT cannot change a table. Changing data takes a different command, UPDATE.' },
      { text: 'A new column with doubled prices', why: 'The new column exists only in your result and is gone when the query ends.' } ] },
    { t: 'blank', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','price','stock'], rows: [1,2,3], hi: ['price','stock'] }] }, q: 'Show the value of all the stock for each product and call it `stock_value`.', code: 'SELECT name, price ___ stock ___ stock_value\nFROM products;', done: 'Price times stock, named with AS.', blanks: [
      [{ text: '*', ok: true, why: 'Price times how many you have gives the value.' }, { text: '+', why: 'Adding a price to a count mixes two different things. 95 pesos plus 40 cups is not a value.' }, { text: ',', why: 'A comma would show price and stock as two separate columns, with no calculation.' }],
      [{ text: 'AS', ok: true, why: 'AS gives the column its name.' }, { text: '=', why: 'In SQL, `=` compares two values. Naming a column uses AS.' }, { text: 'NAME', why: 'There is no NAME keyword for this. The word is AS.' }] ] },
    { t: 'fix', q: 'This should show each price with a 10 peso discount, in a column named `sale_price`. Fix it.', start: 'SELECT name, price + 10 AS discount\nFROM products;', solution: 'SELECT name, price - 10 AS sale_price FROM products;', names: true, hint: 'Two things are wrong: the math and the name.', done: 'A discount takes away, and the name now says what the number is.', mistakes: [
      { when: /price \+ 10/i, why: 'Adding 10 makes everything more expensive. A discount subtracts, so use `price - 10`.', example: 'SELECT name, price + 10 AS sale_price FROM products;' },
      { when: /as discount/i, why: 'The math is right now, but the column is still called `discount`. The task asks for `sale_price`.', example: 'SELECT name, price - 10 AS discount FROM products;' } ] },
    { t: 'write', q: 'For every order, show its `id` and the price of one item (`total` divided by `quantity`) as `unit_price`.', start: '', solution: 'SELECT id, total / quantity AS unit_price FROM orders;', names: true, hint: 'Division uses the / sign. Name the result with AS.', done: 'You worked out something the table does not store.', mistakes: [
      { when: /quantity \/ total/i, why: 'The division is upside down. Total divided by quantity gives the price of one. The other way gives 0, because whole-number division drops the decimals.', example: 'SELECT id, quantity / total AS unit_price FROM orders;' },
      { when: /total \* quantity/i, why: 'The total already includes the quantity. Multiplying again counts it twice. To get one item, divide.', example: 'SELECT id, total * quantity AS unit_price FROM orders;' } ] } ] },

  { id: 'sql-1-4', title: 'Unique values and LIMIT', summary: 'Remove repeats and take a small sample', steps: [
    { t: 'read', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','category'], rows: [1,2,6,7], hi: ['category'] }] }, title: 'DISTINCT removes repeats', body: 'Many products share a category. If you select `category`, you get the same words again and again. `DISTINCT` keeps one of each.', code: 'SELECT DISTINCT category\nFROM products;' },
    { t: 'output', show: { k: 'tables', tables: [{ of: 'customers', cols: ['name','city'], rows: [1,2,3,4,5,6], hi: ['city'] }] }, q: 'There are 10 customers. Three live in Quezon City, three in Cebu City, two in Davao City, and one each in Baguio City and Iloilo City. How many rows does the inner query give?', code: 'SELECT COUNT(*) FROM (SELECT DISTINCT city FROM customers) AS cities;', options: [
      { text: '5', ok: true, why: 'Right. There are five different cities, however many people live in each.' },
      { text: '10', why: 'That is one row per customer, which is what you would get without DISTINCT.' },
      { text: '2', why: 'Two cities have only one customer, but DISTINCT keeps every city once. It does not look for the ones that never repeat.' },
      { text: '3', why: 'Three cities have more than one customer. DISTINCT keeps the others too.' } ] },
    { t: 'read', title: 'LIMIT takes a few rows', body: 'Some tables hold millions of rows. `LIMIT` stops after the number you give, which is handy for a quick look.\n\nWithout sorting, SQL does not promise **which** rows you get. You will learn sorting soon.', code: 'SELECT name, city\nFROM customers\nLIMIT 3;' },
    { t: 'choice', q: 'Where does LIMIT go?', options: [
      { text: 'At the very end of the query', ok: true, why: 'Right. LIMIT is always the last clause you have learned.' },
      { text: 'Right after SELECT', why: 'Some other databases write `SELECT TOP 3`, but PostgreSQL and MySQL put LIMIT at the end.' },
      { text: 'Before FROM', why: 'FROM comes straight after the columns. LIMIT waits until the end.' } ] },
    { t: 'choice', show: { k: 'tables', tables: [{ of: 'products', cols: ['name','category','price'], rows: [1,2,6], hi: ['category','price'] }] }, q: 'What does `SELECT DISTINCT category, price` keep one of?', options: [
      { text: 'Each different pair of category and price', ok: true, why: 'Right. DISTINCT looks at the whole row you selected, not only the first column.' },
      { text: 'Each different category', why: 'DISTINCT covers every column in the list. Coffee at 95 and Coffee at 145 are different pairs, so both stay.' },
      { text: 'Each different price', why: 'It compares category and price together, not one column alone.' } ] },
    { t: 'write', q: 'Which order statuses exist? Show each `status` in the `orders` table once.', start: '', solution: 'SELECT DISTINCT status FROM orders;', hint: 'One keyword goes between SELECT and the column.', done: 'Paid, refunded and pending. This is a good first query on any table you do not know yet.', mistakes: [
      { when: /limit/i, why: 'LIMIT cuts the list short, but it does not remove repeats. Use DISTINCT.', example: 'SELECT status FROM orders LIMIT 3;' },
      { when: /^select status from/i, why: 'This shows the status of all 20 orders, repeats included. Add DISTINCT after SELECT.', example: 'SELECT status FROM orders;' },
      { when: /distinct \*/i, why: 'Every order has its own `id`, so no two full rows are the same and nothing is removed. Select only `status`.', example: 'SELECT DISTINCT * FROM orders;' } ] } ] },
] }
