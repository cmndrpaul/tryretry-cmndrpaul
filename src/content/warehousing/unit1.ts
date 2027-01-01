import { chain } from '../chain.ts'
import { ask, check, fix, gap, read, write } from '../make.ts'
import type { Show, Step, Unit } from '../types.ts'
import { app, ids, main, swap } from './data.ts'

const starTables: Show = { k: 'tables', tables: [{ of: 'fact_sales', cols: ['receipt_no', 'machine_key', 'product_key', 'amount'], rows: ids('R-5001', 'R-5002', 'R-5004', 'R-5008'), hi: ['amount'] }, { of: 'dim_machine', cols: ['machine_key', 'place_type', 'city'], rows: [1, 2, 3] }, { of: 'dim_product', cols: ['product_key', 'name', 'category'], rows: [1, 3, 6] }] }

const jobs: Step = { t: 'match', q: 'Which sentence belongs to which kind of work?', rows: [
  { label: 'A passenger pays for one bottle of water', answer: 'a tiny write in the app database', why: 'One receipt, a few rows, and it must be done in a moment. That is OLTP.' },
  { label: '"How did each city do in the last three years?"', answer: 'a big read in the warehouse', why: 'Many rows and a few totals. That is OLAP.' },
  { label: 'Every night, the receipts of the day are copied', answer: 'a load', why: 'A load brings new rows from the app database into the warehouse, on a schedule.' },
  { label: '"Is the payment of this minute through?"', answer: 'a question for the app, not for the warehouse', why: 'The warehouse was filled last night. Only the app knows what happened a minute ago.' } ],
bank: ['a big read in the warehouse', 'a load', 'a question for the app, not for the warehouse', 'a tiny write in the app database'], done: 'Two databases, two jobs, and a load that connects them.' }

const kinds: Step = { t: 'match', q: 'You design a star for sales. Where does each piece belong?', rows: [
  { label: 'how many bottles were sold', answer: 'a measure in the fact table', why: 'It is a number about this sale, and you want to add it up.' },
  { label: 'the city of the machine', answer: 'a column of dim_machine', why: 'It describes the machine. You filter and group by it.' },
  { label: 'the category of the product', answer: 'a column of dim_product', why: 'It describes the product, and it is the same for each sale of that product.' },
  { label: 'which machine sold it', answer: 'a key in the fact table', why: 'The fact row stores only the number of the machine. The facts about the machine are in its dimension.' } ],
bank: ['a column of dim_machine', 'a column of dim_product', 'a key in the fact table', 'a measure in the fact table'], done: 'Numbers and keys in the middle, words around them.' }

const flat = `CREATE TABLE dim_machine (
  machine_key int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  machine_code text NOT NULL UNIQUE,
  place text NOT NULL,
  place_type text NOT NULL,
  city text NOT NULL
);

INSERT INTO dim_machine (machine_code, place, place_type, city)
SELECT m.code, s.name, s.kind, c.name
FROM machines m
JOIN sites s ON s.id = m.site_id
JOIN cities c ON c.id = s.city_id
ORDER BY m.code;`

const dims = main.seed.slice(main.seed.indexOf('CREATE TABLE dim_date'))
export const fact = `-- Grain: one line of one receipt
CREATE TABLE fact_sales (
  receipt_no text NOT NULL,
  line_no int NOT NULL,
  date_key int NOT NULL REFERENCES dim_date,
  machine_key int NOT NULL REFERENCES dim_machine,
  product_key int NOT NULL REFERENCES dim_product,
  quantity int NOT NULL,
  amount int NOT NULL,
  PRIMARY KEY (receipt_no, line_no)
);`
const line = (v: string) => `INSERT INTO fact_sales (receipt_no, line_no, date_key, machine_key, product_key, quantity, amount) VALUES ${v}`

const calendar = `CREATE TABLE dim_date (
  date_key int PRIMARY KEY,
  day date NOT NULL UNIQUE,
  weekday text NOT NULL,
  month date NOT NULL,
  is_weekend boolean NOT NULL
);

INSERT INTO dim_date (date_key, day, weekday, month, is_weekend)
SELECT TO_CHAR(d, 'YYYYMMDD')::int,
  d::date,
  TO_CHAR(d, 'Dy'),
  DATE_TRUNC('month', d)::date,
  EXTRACT(ISODOW FROM d) >= 6
FROM generate_series(DATE '2026-01-01', DATE '2026-12-31',
  INTERVAL '1 day') AS d;`

export const unit1: Unit = { title: 'A database for questions', lessons: [
  { id: 'warehousing-1', title: 'Two different jobs', summary: 'Why reports leave the app database', steps: [
    read('The manager has a question', 'You start at Merienda Machines, a company with snack and drink machines in stations, hospitals, offices and schools. Its database serves the machines, one receipt at a time, and every fact has one home.\n\nThe manager asks: "What does each kind of place buy?" The answer is there, six tables away.', `SELECT s.kind, c.name AS category,
  SUM(i.quantity * i.unit_price) AS revenue
FROM receipt_items i
JOIN receipts r ON r.id = i.receipt_id
JOIN machines m ON m.id = r.machine_id
JOIN sites s ON s.id = m.site_id
JOIN products p ON p.id = i.product_id
JOIN categories c ON c.id = p.category_id
GROUP BY s.kind, c.name
ORDER BY revenue DESC;`, { db: 'app' }),
    write('Try such a question yourself. How much revenue came from each city? Show the name of the city as `city`, and `revenue`, which is quantity times unit price. Highest first.', { db: 'app', solution: `SELECT c.name AS city, SUM(i.quantity * i.unit_price) AS revenue
FROM receipt_items i
JOIN receipts r ON r.id = i.receipt_id
JOIN machines m ON m.id = r.machine_id
JOIN sites s ON s.id = m.site_id
JOIN cities c ON c.id = s.city_id
GROUP BY c.name
ORDER BY revenue DESC;`, ordered: true, names: true, hint: 'Walk along the keys: items, receipts, machines, sites, cities.', done: 'Four joins for one simple question. Each report has to walk this way again.', mistakes: [
      [/sum\((i\.)?unit_price\)/i, 'This adds the price once for each line, also when somebody bought three bottles. Multiply by `quantity` first.', 'SELECT c.name AS city, SUM(i.unit_price) AS revenue FROM receipt_items i JOIN receipts r ON r.id = i.receipt_id JOIN machines m ON m.id = r.machine_id JOIN sites s ON s.id = m.site_id JOIN cities c ON c.id = s.city_id GROUP BY c.name ORDER BY revenue DESC;'],
      [/join cities \w+ on \w+\.id = (m|r|i)\.\w+/i, 'The key of a city is in `sites`. Join `sites` with the machine first, then `cities` on `city_id`.', 'SELECT c.name AS city, SUM(i.quantity * i.unit_price) AS revenue FROM receipt_items i JOIN receipts r ON r.id = i.receipt_id JOIN machines m ON m.id = r.machine_id JOIN cities c ON c.id = m.site_id GROUP BY c.name ORDER BY revenue DESC;'] ] }),
    read('Two jobs, two names', 'The app does many small jobs: save this receipt, change that price. Each touches a few rows and must be quick. This is called **OLTP**, online transaction processing.\n\nA report does the opposite: it reads years of rows to give a few totals. This is **OLAP**, online analytical processing.\n\nA **data warehouse** is a second database, made for the second job. It is filled from the first one, often every night.'),
    jobs,
    ask('It is noon. A report over three years runs directly on the database of the app. What is the real danger?', [
      ['It competes with the machines for disk and processor, so payments get slow', 'Right. The report needs seconds or minutes of hard work, and customers wait in the meantime. In the warehouse, nobody is waiting to pay.'],
      ['PostgreSQL locks the tables, so no receipt can be saved', 'In PostgreSQL, reading does not block writing. The payments still go through, but they become slower.'],
      ['The report changes the receipts', 'A SELECT changes nothing. The danger is the load on the server.'] ]),
    read('The app forgets', 'There is a second reason. An app keeps what is true **now**. Machine M-03 moves from an office park to a hospital, and one UPDATE says so.\n\nRun this report. All sales of M-03, also the old ones, now count for a hospital, and offices never sold a thing. A warehouse is built to remember.', `UPDATE machines SET site_id = 2 WHERE code = 'M-03';

SELECT s.kind, SUM(i.quantity * i.unit_price) AS revenue
FROM receipt_items i
JOIN receipts r ON r.id = i.receipt_id
JOIN machines m ON m.id = r.machine_id
JOIN sites s ON s.id = m.site_id
GROUP BY s.kind
ORDER BY revenue DESC;`, { db: 'app' }),
    ask('The warehouse is loaded every night at 2:00. At 16:00 the manager compares the revenue of today in the app and in the warehouse, and they differ. What do you say?', [
      ['That is expected: the warehouse knows everything up to last night', 'Right. Reports should say how fresh they are, for example "data up to yesterday". For long periods, one day hardly matters.'],
      ['The warehouse is broken', 'It did its job at 2:00. The sales of today will arrive with the next load.'],
      ['The app is wrong, because the warehouse is made for reports', 'The app is where the receipts are born. The warehouse only copies them.'] ]) ] },

  { id: 'warehousing-2', title: 'Facts and dimensions', summary: 'The star that reports love', steps: [
    read('Numbers in the middle', 'A warehouse arranges the same data in another way. A **fact table** holds what happened: one row for each sale, with its numbers, called **measures**.\n\nAround it are **dimension** tables. They hold the words you group and filter by: which product, which place, which day. Each fact row points at them with keys. Drawn on paper, it looks like a **star**.', `SELECT m.place_type, p.category, SUM(f.amount) AS revenue
FROM fact_sales f
JOIN dim_machine m ON m.machine_key = f.machine_key
JOIN dim_product p ON p.product_key = f.product_key
GROUP BY m.place_type, p.category
ORDER BY revenue DESC;`, { show: starTables }),
    kinds,
    write('The question that took four joins in the app: revenue for each `city`, as `revenue`, highest first. Use the star.', { solution: `SELECT m.city, SUM(f.amount) AS revenue
FROM fact_sales f
JOIN dim_machine m ON m.machine_key = f.machine_key
GROUP BY m.city
ORDER BY revenue DESC;`, ordered: true, names: true, hint: 'The city is a column of `dim_machine`. One join is enough.', done: 'The same two numbers as before, with one join. Every report on a star has this shape: facts, joins, group, sum.', mistakes: [
      [/sum\((f\.)?quantity\)/i, 'This counts pieces, not money. The money is in `amount`.', 'SELECT m.city, SUM(f.quantity) AS revenue FROM fact_sales f JOIN dim_machine m ON m.machine_key = f.machine_key GROUP BY m.city ORDER BY revenue DESC;'],
      [/count\(/i, 'This counts rows. Add up `amount` to get the revenue.', 'SELECT m.city, COUNT(*) AS revenue FROM fact_sales f JOIN dim_machine m ON m.machine_key = f.machine_key GROUP BY m.city ORDER BY revenue DESC;'] ] }),
    write('Dimensions also filter. How many units of each product `category` were sold **on weekends**? Show `category` and `units`, most first.', { solution: `SELECT p.category, SUM(f.quantity) AS units
FROM fact_sales f
JOIN dim_product p ON p.product_key = f.product_key
JOIN dim_date d ON d.date_key = f.date_key
WHERE d.is_weekend
GROUP BY p.category
ORDER BY units DESC;`, ordered: true, names: true, hint: 'Two dimensions: one for the category, one that knows which days are weekends. `is_weekend` is true or false, so `WHERE d.is_weekend` is enough.', done: 'Words come from the dimensions, numbers from the facts. Nobody had to work out what a weekend is.', mistakes: [
      [/^(?!.*is_weekend)/i, 'These are the units of all days. Join `dim_date` and keep the days where `is_weekend` is true.', 'SELECT p.category, SUM(f.quantity) AS units FROM fact_sales f JOIN dim_product p ON p.product_key = f.product_key GROUP BY p.category ORDER BY units DESC;'],
      [/count\(/i, 'One line can hold three bottles, so counting lines gives too few. Add up `quantity`.', 'SELECT p.category, COUNT(*) AS units FROM fact_sales f JOIN dim_product p ON p.product_key = f.product_key JOIN dim_date d ON d.date_key = f.date_key WHERE d.is_weekend GROUP BY p.category ORDER BY units DESC;'] ] }),
    read('Repeating on purpose', 'In `dim_machine`, the word Iloilo stands in several rows. In the app, that would be a mistake: someone changes one copy and forgets the other.\n\nIn a warehouse, no person types into the tables. One load writes them, so the copies stay equal, and each report saves a join.\n\nIf you split the city off again, the star becomes a **snowflake**. It works, but every report gets longer.', `SELECT machine_code, place_type, city
FROM dim_machine
ORDER BY machine_key;`),
    ask('A colleague wants to move `category` out of `dim_product` into `dim_category`, "to save space". The company has 80 products and 40 million sales. What do you answer?', [
      ['It saves almost nothing, because the big table is the facts, and every report needs one more join', 'Right. The dimension has 80 short words. The space is in the 40 million fact rows, and those do not change.'],
      ['Do it, repeated words are always wrong', 'That is a rule for the app, where people change single rows. Here, one load writes all of them.'],
      ['It cannot be done, a dimension must not point at another table', 'It can, and it is called a snowflake. The question is whether it is worth a longer query in each report.'] ]),
    ...chain(app.seed, [{ t: 'build', q: 'Build the dimension from the tables of the app.\n\nCreate `dim_machine` with `machine_key` (a number that counts by itself, the primary key), `machine_code` (only once), `place`, `place_type` and `city`. Everything is required.\n\nThen fill it from `machines`, `sites` and `cities`: `place` is the name of the site, `place_type` its kind.', start: 'CREATE TABLE dim_machine (\n  machine_key int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  \n);\n\nINSERT INTO dim_machine (machine_code, place, place_type, city)\nSELECT ', solution: flat, hint: 'Two joins, as in the first lesson. Leave `machine_key` out of the INSERT, because it numbers itself.', done: 'Three tables became one flat dimension. The joins happen once, at night, and no report has to repeat them.', checks: [
      check('Four machines with their place', 'Each machine should have its site, the kind of the site and the city. Join `machines`, `sites` and `cities`.', 'SELECT machine_code, place, place_type, city FROM dim_machine ORDER BY machine_code', swap(flat, 'SELECT m.code, s.name, s.kind, c.name', 'SELECT m.code, s.kind, s.name, c.name')),
      check('Each row has a key of its own', '`machine_key` should count by itself and be the primary key.', "SELECT COUNT(DISTINCT machine_key), (SELECT COUNT(*) FROM pg_constraint WHERE conrelid = 'dim_machine'::regclass AND contype = 'p') FROM dim_machine", swap(flat, ' PRIMARY KEY', '')),
      check('A machine code is there once', 'The code M-01 was accepted twice. Add UNIQUE to `machine_code`.', "INSERT INTO dim_machine (machine_code, place, place_type, city) VALUES ('M-01', 'A', 'B', 'C')", swap(flat, ' UNIQUE', ''), '23505'),
      check('Everything is required', 'Reports group by these words, so none may be empty. Add NOT NULL.', "SELECT column_name FROM information_schema.columns WHERE table_name = 'dim_machine' AND is_nullable = 'YES'", swap(flat, 'city text NOT NULL', 'city text')) ] }]) ] },

  { id: 'warehousing-3', title: 'The grain', summary: 'Say what one fact row is', steps: [
    read('Finish the sentence', 'Before you create a fact table, finish one sentence: **one row is one ...**\n\nThis is the **grain**. Ours is: one row is one line of one receipt. Someone who bought juice and chips together made one receipt with two lines.\n\nEvery measure and every key must fit that sentence. The primary key is the same sentence in SQL.', `SELECT receipt_no, line_no, product_key, quantity, amount
FROM fact_sales
WHERE receipt_no IN ('R-5001', 'R-5002')
ORDER BY receipt_no, line_no;`),
    ask('You could also store one row for each machine and day, with the total. That is 50 times smaller. Which question can such a table **never** answer?', [
      ['"Which products do people buy together?"', 'Right. Totals of a day have lost the receipts, and nobody can bring them back. Store the finest grain you can get, and add up later.'],
      ['"How much did each machine earn in March?"', 'You can add up the days of March for each machine. A coarse table answers coarse questions.'],
      ['"Which weekday is the best?"', 'Every row still has its day, and the calendar knows its weekday.'] ]),
    read('When the grain is mixed', 'The card company takes 2 pesos **for each receipt**. Someone copied that fee to every line. Now one column has another grain than its table.\n\nNo error appears. The sum is only too high: receipts R-5001 and R-5003 have two lines, so their fee counts twice.', `SELECT SUM(amount) AS revenue, SUM(card_fee) AS fees
FROM sales_with_fee;`, { db: 'fees' }),
    fix('This should be the true total of the card fees, once for each receipt. It says 12. Fix it.', { db: 'fees', start: 'SELECT SUM(card_fee) AS fees\nFROM sales_with_fee;', solution: `SELECT SUM(card_fee) AS fees
FROM (SELECT DISTINCT receipt_no, card_fee
      FROM sales_with_fee) r;`, names: true, hint: 'First make a result with one row for each receipt. Then add up.', done: '8, not 12. The better repair is a second fact table with the grain "one receipt", and the fee in it.', mistakes: [
      [/sum\(distinct/i, 'DISTINCT inside SUM keeps each **amount** once. Every fee is 2 or 0, so only one 2 is left. Keep one row for each receipt instead.', 'SELECT SUM(DISTINCT card_fee) AS fees FROM sales_with_fee;'],
      [/select distinct card_fee/i, 'Without `receipt_no`, all equal fees melt into one row. Take the receipt into the subquery.', 'SELECT SUM(card_fee) AS fees FROM (SELECT DISTINCT card_fee FROM sales_with_fee) r;'],
      [/^select sum\(card_fee\) as fees from sales_with_fee;?$/i, 'Receipts with two lines still count twice. Make one row for each receipt first.', 'SELECT SUM(card_fee) AS fees FROM sales_with_fee;'] ] }),
    ask('The machines also send the temperature inside, once an hour. A trainee wants to add a column `temperature` to `fact_sales`. What is wrong?', [
      ['A temperature is not a fact about a receipt line, so it needs its own fact table', 'Right. Its sentence is "one row is one machine in one hour". Two grains, two fact tables.'],
      ['Nothing, the temperature belongs to the machine too', 'An hour without a sale would lose its temperature, and an hour with ten sales would store it ten times.'],
      ['Temperatures must be stored as text', 'A number is right for it. The problem is which row it would stand in.'] ]),
    ...chain(dims, [{ t: 'build', q: 'The three dimensions are ready. Create `fact_sales` with the grain **one line of one receipt**.\n\nColumns: `receipt_no` (text), `line_no`, `date_key`, `machine_key`, `product_key`, `quantity` and `amount`, all whole numbers.\n\nThe three keys point at `dim_date`, `dim_machine` and `dim_product`. Everything is required, and the primary key says the grain.', start: '-- Grain: one line of one receipt\nCREATE TABLE fact_sales (\n  \n);', solution: fact, hint: 'What makes a line different from all others? The receipt **and** the number of the line.', done: 'Write the grain as a comment above the table. It is the most useful line for the next person.', checks: [
      check('A receipt with two lines fits', 'We saved two lines of one receipt. The key must be the pair, not `receipt_no` alone. Check the names too.', `${line("('X-1', 1, 20260227, 1, 1, 2, 90), ('X-1', 2, 20260227, 1, 4, 1, 35)")}; SELECT * FROM fact_sales ORDER BY line_no`, swap(fact, 'PRIMARY KEY (receipt_no, line_no)', 'PRIMARY KEY (receipt_no)')),
      check('The same line only once', 'The same line was saved twice, so its money counts twice. Make `(receipt_no, line_no)` the primary key.', line("('X-1', 1, 20260227, 1, 1, 2, 90), ('X-1', 1, 20260227, 1, 1, 2, 90)"), swap(fact, ',\n  PRIMARY KEY (receipt_no, line_no)', ''), '23505'),
      check('The day is in the calendar', 'A sale on a day outside the calendar was accepted. Add `REFERENCES dim_date`.', line("('X-1', 1, 20990101, 1, 1, 2, 90)"), swap(fact, ' REFERENCES dim_date', ''), '23503'),
      check('Machine and product are real', 'A sale of machine 99 or product 99 was accepted. Each key needs its REFERENCES.', "SELECT confrelid::regclass::text FROM pg_constraint WHERE conrelid = 'fact_sales'::regclass AND contype = 'f' ORDER BY 1", swap(fact, ' REFERENCES dim_product', '')),
      check('Everything is required', 'A column still accepts nothing at all. Add NOT NULL.', "SELECT column_name FROM information_schema.columns WHERE table_name = 'fact_sales' AND is_nullable = 'YES'", swap(fact, 'amount int NOT NULL', 'amount int')) ] }]),
    write('The fine grain lets you climb up to any level. How much is an average **receipt** worth? Show one number, `average_receipt`, with 2 decimals.', { solution: `SELECT ROUND(AVG(total), 2) AS average_receipt
FROM (SELECT receipt_no, SUM(amount) AS total
      FROM fact_sales
      GROUP BY receipt_no) r;`, names: true, hint: 'AVG over the rows of `fact_sales` is the average line. First make one row for each receipt.', done: 'From lines to receipts to one number. Down to single lines again would be impossible if you had stored only totals.', mistakes: [
      [/avg\((f\.)?amount\)/i, 'This is the average of a **line**. A receipt can have several lines, so add them up first.', 'SELECT ROUND(AVG(amount), 2) AS average_receipt FROM fact_sales;'],
      [/count\(\*\)(?!.*group by)/i, 'This divides by the number of lines. Divide by the number of different receipts.', 'SELECT ROUND(SUM(amount) * 1.0 / COUNT(*), 2) AS average_receipt FROM fact_sales;'] ] }) ] },

  { id: 'warehousing-4', title: 'A table of days', summary: 'The calendar every warehouse has', steps: [
    read('The day that is missing', 'On Tuesday, 3 March, not one machine sold a thing. In this list, that day does not exist. A chart would jump from Monday to Wednesday, and nobody would ask why.\n\nFacts know only what happened. So a warehouse has a **calendar table**, `dim_date`, with a row for every day, also for the quiet ones.', `SELECT d.day, SUM(f.amount) AS revenue
FROM fact_sales f
JOIN dim_date d ON d.date_key = f.date_key
GROUP BY d.day
ORDER BY d.day;`),
    write('Show **every** `day` of the calendar with its `revenue`, and 0 for a day without sales. Sort by day.', { solution: `SELECT d.day, COALESCE(SUM(f.amount), 0) AS revenue
FROM dim_date d
LEFT JOIN fact_sales f ON f.date_key = d.date_key
GROUP BY d.day
ORDER BY d.day;`, ordered: true, names: true, hint: 'Which table must keep all its rows? Put it on the left.', done: 'Now the quiet Tuesday shows a 0, and somebody can ask: was it a holiday, or was the network down?', mistakes: [
      [/from fact_sales \w+ left join/i, 'The facts are on the left, so days without a fact are still missing. Start FROM `dim_date`.', 'SELECT d.day, COALESCE(SUM(f.amount), 0) AS revenue FROM fact_sales f LEFT JOIN dim_date d ON d.date_key = f.date_key GROUP BY d.day ORDER BY d.day;'],
      [/^(?!.*(left|right) (outer )?join)/i, 'A plain JOIN drops the day without sales. Use LEFT JOIN from the calendar.', 'SELECT d.day, COALESCE(SUM(f.amount), 0) AS revenue FROM dim_date d JOIN fact_sales f ON f.date_key = d.date_key GROUP BY d.day ORDER BY d.day;'],
      [/^(?!.*coalesce)/i, 'The sum of nothing is NULL. Turn it into 0 with COALESCE.', 'SELECT d.day, SUM(f.amount) AS revenue FROM dim_date d LEFT JOIN fact_sales f ON f.date_key = d.date_key GROUP BY d.day ORDER BY d.day;'] ] }),
    read('Days from nothing', 'Nobody types 365 rows. `generate_series(start, end, step)` makes them. For dates it gives points in time, so `::date` turns each one back into a day.\n\n`TO_CHAR` writes a date in the form you ask for. `EXTRACT(ISODOW ...)` gives the day of the week, from 1 for Monday to 7 for Sunday.', `SELECT d::date AS day,
  TO_CHAR(d, 'YYYYMMDD')::int AS date_key,
  TO_CHAR(d, 'Dy') AS weekday,
  EXTRACT(ISODOW FROM d) AS number
FROM generate_series(DATE '2026-03-06', DATE '2026-03-09',
  INTERVAL '1 day') AS d;`),
    gap('One row for the first day of each month of 2026. Complete the query.', "SELECT d::date AS month\nFROM generate_series(DATE '2026-01-01', ___,\n  ___) AS d;", 'Twelve rows, from January to December. The same trick makes hours or weeks.', [
      [["DATE '2026-12-01'", 'The last month starts on 1 December, and the end is included.'], ["DATE '2026-01-31'", 'The series would stop in January, after one row.'], ['12', 'The end must be a date, like the start. A count is not accepted here.']],
      [["INTERVAL '1 month'", 'Each step jumps to the same day of the next month.'], ["INTERVAL '1 day'", 'That gives one row for each day, 335 of them.'], ["INTERVAL '12 months'", 'The first step would already jump over the end, so only January is left.']] ]),
    ask('The key of a day is a number such as 20260303, and not 1, 2, 3. Why do many warehouses make an exception here?', [
      ['A day never changes its meaning, and people can read the key', 'Right. Other keys should mean nothing, as you will see in the next unit. A day is safe: 3 March 2026 stays what it is.'],
      ['PostgreSQL cannot number days', 'It could number them like any other row. The readable key is a choice.'],
      ['You can calculate with it: 20260301 minus 1 is the day before', 'That gives 20260300, which is no day at all. To calculate, use the column `day`.'] ]),
    ...chain('', [{ t: 'build', q: 'Create `dim_date` and fill it with **every day of 2026**. All columns are required:\n\n`date_key`: a whole number such as 20260303, the primary key\n\n`day`: the date, only once\n\n`weekday`: a short name such as Tue\n\n`month`: the first day of its month, as a date\n\n`is_weekend`: true on Saturday and Sunday', start: 'CREATE TABLE dim_date (\n  \n);\n\nINSERT INTO dim_date (date_key, day, weekday, month, is_weekend)\nSELECT ', solution: calendar, hint: "`DATE_TRUNC('month', d)::date` is the first day of the month. A weekend has an ISODOW of 6 or more.", done: 'Now "weekend" means the same in every report. Make the calendar a few years longer than you need: a sale on a missing day has no place to go.', checks: [
      check('All 365 days', 'The first day is 1 January and the last is 31 December 2026.', 'SELECT COUNT(*), MIN(day), MAX(day) FROM dim_date', swap(calendar, "'2026-12-31'", "'2026-12-30'")),
      check('The key is readable', "3 March 2026 should have the key 20260303. Use `TO_CHAR(d, 'YYYYMMDD')::int`.", "SELECT date_key + 0 FROM dim_date WHERE day IN ('2026-03-03', '2026-12-24') ORDER BY day", swap(calendar, "'YYYYMMDD'", "'YYYYDDMM'")),
      check('Weekends are right', '7 March 2026 is a Saturday. Use `EXTRACT(ISODOW FROM d) >= 6`.', "SELECT day, weekday, is_weekend FROM dim_date WHERE day BETWEEN '2026-03-02' AND '2026-03-08' ORDER BY day", swap(calendar, '>= 6', '>= 5')),
      check('Each day knows its month', "All days of March should show 2026-03-01. Use `DATE_TRUNC('month', d)::date`.", "SELECT month, COUNT(*) FROM dim_date GROUP BY month ORDER BY month", swap(calendar, "DATE_TRUNC('month', d)", "DATE_TRUNC('year', d)")),
      check('A day is there once', 'The same day was accepted under two keys. Add UNIQUE to `day`.', "INSERT INTO dim_date (date_key, day, weekday, month, is_weekend) VALUES (1, '2026-03-03', 'Tue', '2026-03-01', false)", swap(calendar, 'day date NOT NULL UNIQUE', 'day date NOT NULL'), '23505') ] }]),
    write('Are weekends better? Show `is_weekend`, the number of `days` in the calendar, and the revenue **per calendar day** as `per_day`, rounded to whole pesos. Sort by `is_weekend`.\n\nThe quiet Tuesday counts as a day too.', { solution: `SELECT d.is_weekend, COUNT(DISTINCT d.day) AS days,
  ROUND(SUM(f.amount) * 1.0 / COUNT(DISTINCT d.day)) AS per_day
FROM dim_date d
LEFT JOIN fact_sales f ON f.date_key = d.date_key
GROUP BY d.is_weekend
ORDER BY d.is_weekend;`, ordered: true, names: true, hint: 'Start from the calendar with a LEFT JOIN. Divide the revenue by the number of **different** days, not by the number of sales.', done: '218 against 190. Without the quiet Tuesday, the other days would show 290, and that is too good to be true.', mistakes: [
      [/avg\((f\.)?amount\)/i, 'This is the average of one receipt line. Divide the sum by the number of days.', 'SELECT d.is_weekend, COUNT(DISTINCT d.day) AS days, ROUND(AVG(f.amount)) AS per_day FROM dim_date d LEFT JOIN fact_sales f ON f.date_key = d.date_key GROUP BY d.is_weekend ORDER BY d.is_weekend;'],
      [/^(?!.*(left|right) (outer )?join)/i, 'The Tuesday without sales is not counted. Start from `dim_date` and use LEFT JOIN.', 'SELECT d.is_weekend, COUNT(DISTINCT d.day) AS days, ROUND(SUM(f.amount) * 1.0 / COUNT(DISTINCT d.day)) AS per_day FROM dim_date d JOIN fact_sales f ON f.date_key = d.date_key GROUP BY d.is_weekend ORDER BY d.is_weekend;'],
      [/^(?!.*distinct)/i, 'After the join, a day has one row for each sale, so `COUNT` counts sales. Count different days with DISTINCT.', 'SELECT d.is_weekend, COUNT(d.day) AS days, ROUND(SUM(f.amount) * 1.0 / COUNT(d.day)) AS per_day FROM dim_date d LEFT JOIN fact_sales f ON f.date_key = d.date_key GROUP BY d.is_weekend ORDER BY d.is_weekend;'] ] }) ] },
] }
