import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const bikes = (cols: string[], rows: number[], x = {}) => ({ show: { k: 'tables' as const, tables: [{ of: 'bikes', cols, rows, ...x }] } })

export const unit1: Unit = { title: 'Asking questions', lessons: [
  { id: 'postgresql-1-1', title: 'Meet PostgreSQL', summary: 'Tables, rows and your first query', steps: [
    read('A database for a bike rental', 'PostgreSQL is a free **database**: a program that keeps data safe and answers questions about it. Many apps you use every day run on it.\n\nYou will work with a small bike rental. Its data sits in three **tables**: `bikes`, `riders` and `rentals`. Each **row** is one thing, and each **column** is one fact about it.', undefined, { show: { k: 'tables', tables: [{ of: 'bikes', cols: ['id', 'model', 'daily_rate'], rows: [1, 2, 3], row: 2, col: 'daily_rate', label: true }] } }),
    ask('What does one row in the `bikes` table hold?', [
      ['Everything recorded about one bike', 'Right. One row is one bike, with a value in each column.'],
      ['The daily rate of every bike', 'That is a column. It runs down through all rows.'],
      ['One rental by a customer', 'Rentals have their own table. Each table keeps one kind of thing.'] ], bikes(['id', 'model', 'kind', 'daily_rate'], [1, 2, 3], { row: 1 })),
    read('Your first query', 'You talk to PostgreSQL in **SQL**. `SELECT` says which columns you want, `FROM` says which table. The `*` means every column.\n\nPress Run, then change `*` to `model, kind` and run it again.', 'SELECT *\nFROM bikes;'),
    gap('Show the name and city of every rider.', '___ name, city\n___ riders;', 'SELECT for the columns, FROM for the table.', [
      [['SELECT', 'It starts every query that reads data.'], ['SHOW', 'PostgreSQL uses SHOW for its own settings, not for your data.'], ['GET', 'SQL has no GET. The word is SELECT.']],
      [['FROM', 'It names the table.'], ['IN', 'IN checks a value against a list. The table comes after FROM.'], ['TABLE', 'TABLE belongs to CREATE TABLE. Here you need FROM.']] ]),
    fix('This should list each model with its daily rate, but it fails. Fix it.', { start: 'SELECT model daily_rate,\nFROM bikes;', solution: 'SELECT model, daily_rate FROM bikes;', hint: 'There is a comma, but in the wrong place.', done: 'Commas go between columns, and never after the last one.', mistakes: [
      [/^select model daily_rate from/i, 'Without a comma, PostgreSQL shows only `model` and renames it to "daily_rate". No error, but a wrong result.', 'SELECT model daily_rate FROM bikes;'] ] }),
    write('Your turn. Show the `model`, `kind` and `frame` of every bike.', { solution: 'SELECT model, kind, frame FROM bikes;', hint: 'Three column names with commas between them, then the table.', done: 'Look at the last row: `NULL` means nobody recorded the frame size. You will meet NULL again soon.', mistakes: [
      [/select \*/i, 'The star brings every column. This task needs only three, so name them.', 'SELECT * FROM bikes;'] ] }) ] },

  { id: 'postgresql-1-2', title: 'Filtering rows', summary: 'Keep only the rows you need', steps: [
    read('WHERE keeps rows that fit', '`WHERE` checks every row and keeps those where the condition is true.\n\nText goes in **single quotes**, numbers do not. PostgreSQL is strict about capital letters: `\'city\'` and `\'City\'` are different texts.', "SELECT model, daily_rate\nFROM bikes\nWHERE kind = 'City';", bikes(['id', 'model', 'kind'], [1, 3, 4, 5], { keep: [3, 4], hi: ['kind'] })),
    ask('Which query finds the electric bikes?', [
      ["`SELECT model FROM bikes WHERE kind = 'Electric';`", 'Right. Single quotes, and the same capital letter as in the table.'],
      ['`SELECT model FROM bikes WHERE kind = "Electric";`', 'In PostgreSQL, double quotes mean a column name. It looks for a column called Electric and stops with an error.'],
      ["`SELECT model FROM bikes WHERE kind = 'electric';`", 'It runs but finds nothing, because the table says Electric with a capital E.'] ]),
    read('Two conditions, and ranges', 'Join conditions with `AND` when both must be true, or `OR` when one is enough.\n\n`BETWEEN` includes both ends, and `IN` checks against a list.', "SELECT model, kind, daily_rate\nFROM bikes\nWHERE kind IN ('City', 'Mountain')\n  AND daily_rate BETWEEN 350 AND 480;"),
    says('How many bikes does this find?', "SELECT COUNT(*) FROM bikes\nWHERE kind = 'City' AND daily_rate > 350;", [
      ['1', 'Right. Three city bikes exist, and only Fold & Go costs more than 350.'],
      ['3', 'That counts all city bikes. The rate must be over 350 as well.'],
      ['6', 'That counts every bike over 350. It must be a city bike too.'] ]),
    fix('This should find city **and** road bikes. It returns nothing. Fix it.', { start: "SELECT model, kind FROM bikes\nWHERE kind = 'City' AND kind = 'Road';", solution: "SELECT model, kind FROM bikes WHERE kind = 'City' OR kind = 'Road';", hint: 'Can one bike be of two kinds at the same time?', done: 'In English we say "city and road bikes". For the database, each row must be one **or** the other.' }),
    write('Show the `model` and `daily_rate` of all bikes that cost **1000 or more** a day.', { solution: 'SELECT model, daily_rate FROM bikes WHERE daily_rate >= 1000;', hint: '"1000 or more" includes 1000 itself.', done: 'Two electric bikes. PostgreSQL shows 1200.00, because the column keeps 2 decimals.', mistakes: [
      [/>=?\s*'1,?000'|1,000/, 'Write the number without a comma and without quotes: `1000`.', "SELECT model, daily_rate FROM bikes WHERE daily_rate >= '1,000';"],
      [/<=?\s*1000/, 'The sign points the other way. `<` means less than.', 'SELECT model, daily_rate FROM bikes WHERE daily_rate <= 1000;'] ] }) ] },

  { id: 'postgresql-1-3', title: 'Searching and sorting', summary: 'ILIKE, ORDER BY and LIMIT', steps: [
    read('Search for part of a text', '`LIKE` compares text with a pattern. `%` stands for any characters.\n\nPostgreSQL also has `ILIKE`, which ignores capital letters. It is made for search boxes, because people type as they like.', "SELECT model FROM bikes\nWHERE model ILIKE '%glide%';"),
    ask("Which models does `WHERE model LIKE 'Volt%'` find?", [
      ['Models that start with Volt', 'Right. Nothing comes before Volt in the pattern, so it must be at the start.'],
      ['Models with Volt anywhere', 'That needs a `%` on both sides: `%Volt%`.'],
      ['Only a bike called Volt%', 'In a pattern, `%` is not a normal character. It stands for anything.'] ]),
    read('Put rows in order', 'Without `ORDER BY`, the order of rows is not guaranteed. It sorts from small to large. Add `DESC` for large to small.\n\nWith two columns, the second one decides when the first is equal.', 'SELECT model, kind, daily_rate\nFROM bikes\nORDER BY kind, daily_rate DESC;'),
    read('Only the first few', '`LIMIT` cuts the list after so many rows. `OFFSET` skips rows first, which is how apps show page 2.', 'SELECT model, daily_rate\nFROM bikes\nORDER BY daily_rate DESC\nLIMIT 3 OFFSET 3;'),
    order('Find the cheapest bike that costs over 400.', 'SELECT, FROM, WHERE, ORDER BY, LIMIT. This order never changes.', [
      ['SELECT model, daily_rate', 'A query starts with SELECT.'],
      ['FROM bikes', 'FROM names the table, right after the columns.'],
      ['WHERE daily_rate > 400', 'Filter before you sort.'],
      ['ORDER BY daily_rate', 'Sort the rows that are left.'],
      ['LIMIT 1;', 'Cut the list last, after sorting.'] ]),
    write('A customer types `trail` in the search box. Find the `model` of every bike with that text in its name, whatever the capital letters.', { solution: "SELECT model FROM bikes WHERE model ILIKE '%trail%';", hint: 'ILIKE, with % on both sides.', done: 'It found Volt Trail, even though the customer typed small letters.', must: [{ has: /ilike|lower\s*\(/i, why: 'The result is right only because of how you typed the word. Use `ILIKE`, so any capital letters work.' }], mistakes: [
      [/[^i]like '/i, '`LIKE` is strict about capital letters, and the table says Trail. Use `ILIKE`.', "SELECT model FROM bikes WHERE model LIKE '%trail%';"] ] }),
    write('Show the `name` and `joined` date of the **two newest** riders, newest first.', { solution: 'SELECT name, joined FROM riders ORDER BY joined DESC LIMIT 2;', ordered: true, hint: 'Newest first means the largest date first.', done: 'Dates sort correctly because `joined` is a real date column and not text.', mistakes: [
      [/order by joined\s*(asc)?\s*limit/i, 'That sorts the oldest first. Add `DESC` after `joined`.', 'SELECT name, joined FROM riders ORDER BY joined LIMIT 2;'] ] }) ] },

  { id: 'postgresql-1-4', title: 'Counting and grouping', summary: 'Totals, and one total per group', steps: [
    read('One answer from many rows', '`COUNT(*)` counts rows. `SUM`, `AVG`, `MIN` and `MAX` work on a column. `AS` gives the result a name.', 'SELECT COUNT(*) AS bikes,\n       MIN(daily_rate) AS cheapest,\n       ROUND(AVG(daily_rate), 2) AS average\nFROM bikes;'),
    says('Six riders are in the table, and two have no phone. What does this return?', 'SELECT COUNT(phone) FROM riders;', [
      ['4', 'Right. `COUNT(column)` skips empty values. `COUNT(*)` counts all rows.'],
      ['6', 'That is `COUNT(*)`. With a column name, rows without a value are skipped.'],
      ['2', 'It counts the values that exist, not the missing ones.'] ]),
    read('One total per group', '`GROUP BY` makes one row per value and works out the total for each of them. Every plain column after SELECT must also be in GROUP BY.', 'SELECT kind, COUNT(*) AS bikes, MAX(daily_rate) AS top_rate\nFROM bikes\nGROUP BY kind\nORDER BY bikes DESC, kind;'),
    ask('You want to keep only the kinds with 2 bikes or more. Where does the condition go?', [
      ['In `HAVING COUNT(*) >= 2`, after GROUP BY', 'Right. HAVING filters groups, after they were counted.'],
      ['In `WHERE COUNT(*) >= 2`, before GROUP BY', 'WHERE runs before anything is counted, so PostgreSQL refuses it.'],
      ['In `LIMIT 2`', 'LIMIT keeps the first two rows, whatever their count is.'] ]),
    gap('Count the riders per city, but only for cities with more than one.', 'SELECT city, COUNT(*) AS riders\nFROM riders\n___ city\n___ COUNT(*) > 1;', 'Group first, then filter the groups.', [
      [['GROUP BY', 'One row per city.'], ['ORDER BY', 'That only sorts. It does not put rows together.'], ['WHERE', 'WHERE needs a condition, and it does not make groups.']],
      [['HAVING', 'It filters the groups.'], ['WHERE', 'WHERE cannot use COUNT, because it runs before counting.'], ['AND', 'There is no earlier condition to connect to.']] ]),
    write('How many rentals did each bike have? Show `bike_id` and the count as `times`, most rented first. When two are equal, the smaller `bike_id` comes first.', { solution: 'SELECT bike_id, COUNT(*) AS times FROM rentals GROUP BY bike_id ORDER BY times DESC, bike_id;', ordered: true, names: true, hint: 'Group by bike_id, and sort by two things.', done: 'Bikes 1 and 3 lead with three rentals each. But which bikes are they? For names you need the next lesson.', mistakes: [
      [/order by (times|count\(\*\)) desc\s*;?$/i, 'Bikes with the same count come in any order now. Add `bike_id` as a second column in ORDER BY.', 'SELECT bike_id, COUNT(*) AS times FROM rentals GROUP BY bike_id ORDER BY times DESC;'] ] }) ] },

  { id: 'postgresql-1-5', title: 'Joining tables', summary: 'Put names next to ids', steps: [
    read('Follow the id', 'A rental stores only the ids of its bike and rider. `JOIN` puts the matching rows side by side, and `ON` says which columns must be equal.\n\nShort names such as `r` and `b` save typing.', 'SELECT r.id, b.model, r.start_date\nFROM rentals r\nJOIN bikes b ON b.id = r.bike_id\nORDER BY r.id;', { show: { k: 'tables', link: true, tables: [{ of: 'rentals', cols: ['id', 'bike_id', 'rider_id'], rows: [1, 2] }, { of: 'bikes', cols: ['id', 'model'], rows: [1, 3] }, { of: 'riders', cols: ['id', 'name'], rows: [1, 2] }] } }),
    ask('Which condition connects a rental to its rider?', [
      ['`ON riders.id = rentals.rider_id`', 'Right. The rental holds the number, and it points at the `id` of the rider.'],
      ['`ON riders.id = rentals.id`', 'That compares two numbers that have nothing to do with each other. It runs, but the names are wrong.'],
      ['`ON riders.name = rentals.rider_id`', 'A name can never equal a number.'] ]),
    fix('This should show the rider of each rental. The names are wrong, and half of the rows are missing. Fix the join.', { start: 'SELECT r.id, p.name\nFROM rentals r\nJOIN riders p ON p.id = r.id;', solution: 'SELECT r.id, p.name FROM rentals r JOIN riders p ON p.id = r.rider_id;', hint: 'Which column of rentals points at a rider?', done: 'Two ids being equal means nothing by itself. Always follow the column that points at the other table.' }),
    read('Three tables', 'Add another `JOIN` for each table you need. The bikes, the riders and the dates now stand in one row.', 'SELECT p.name, b.model, r.start_date\nFROM rentals r\nJOIN bikes b ON b.id = r.bike_id\nJOIN riders p ON p.id = r.rider_id\nWHERE NOT r.paid;'),
    read('Keep rows without a match', 'A plain `JOIN` drops rows that have no partner. `LEFT JOIN` keeps every row of the first table and fills the gaps with NULL. That is how you find things that never happened.', 'SELECT b.model, r.id AS rental\nFROM bikes b\nLEFT JOIN rentals r ON r.bike_id = b.id\nWHERE r.id IS NULL;'),
    write('Show each rider\'s `name` and the number of rentals as `rentals`. Include riders who never rented, with 0.', { solution: 'SELECT p.name, COUNT(r.id) AS rentals FROM riders p LEFT JOIN rentals r ON r.rider_id = p.id GROUP BY p.name;', names: true, hint: 'Start from riders, LEFT JOIN rentals, and count r.id.', done: 'Trish Ong shows 0. `COUNT(r.id)` skips the empty match, so nobody is counted by mistake.', mistakes: [
      [/left join[\s\S]*count\(\*\)|count\(\*\)[\s\S]*left join/i, '`COUNT(*)` counts the empty row of a rider without rentals as 1. Count `r.id` instead.', 'SELECT p.name, COUNT(*) AS rentals FROM riders p LEFT JOIN rentals r ON r.rider_id = p.id GROUP BY p.name;'],
      [/^(?!.*left join).*join/i, 'A plain JOIN drops riders who never rented. Use `LEFT JOIN`, starting from riders.', 'SELECT p.name, COUNT(r.id) AS rentals FROM riders p JOIN rentals r ON r.rider_id = p.id GROUP BY p.name;'] ] }) ] },
] }

export const unit2: Unit = { title: 'What PostgreSQL does well', lessons: [
  { id: 'postgresql-1-6', title: 'Dates and numbers', summary: 'Count days, format and convert', steps: [
    read('Dates you can calculate with', 'Subtract two dates and you get the number of days. Add a number to move forward.\n\nA date is written `YYYY-MM-DD`, in single quotes.', "SELECT id, end_date - start_date AS days,\n       end_date + 7 AS a_week_later\nFROM rentals\nWHERE id <= 3;"),
    says('Rental 5 ran from 14 to 19 June. What does this return?', 'SELECT end_date - start_date FROM rentals WHERE id = 5;', [
      ['5', 'Right. PostgreSQL counts the days between the two dates.'],
      ['6', 'It counts the days between them, so the first day is not added.'],
      ['2025-06-05', 'A date minus a date gives a number, not another date.'] ]),
    read('Parts of a date', '`EXTRACT` takes out one part, such as the month. `to_char` turns a date into text the way you want it. `date_trunc` cuts a date down to the start of its month.', "SELECT start_date,\n       EXTRACT(MONTH FROM start_date) AS month,\n       to_char(start_date, 'FMDay, DD Mon YYYY') AS nice,\n       date_trunc('month', start_date)::date AS month_start\nFROM rentals\nWHERE id IN (1, 7);"),
    read('Change the type with ::', 'Two colons turn a value into another type. It is a PostgreSQL short form of `CAST(... AS ...)`.\n\nWatch out when you divide: a whole number divided by a whole number drops the decimals.', "SELECT 7 / 2 AS whole,\n       7::numeric / 2 AS exact,\n       '2025-07-01'::date + 30 AS later;"),
    ask('`SELECT 5 / 2;` returns 2 in PostgreSQL. Why?', [
      ['Both numbers are whole, so the result is whole too', 'Right. Make one of them a numeric: `5::numeric / 2` gives 2.5.'],
      ['PostgreSQL always rounds down', 'It keeps decimals as soon as one side has them.'],
      ['The table has no decimals', 'There is no table here. It depends on the two values.'] ]),
    gap('Show how many rentals started in July.', "SELECT COUNT(*)\nFROM rentals\nWHERE ___(MONTH FROM start_date) = ___;", 'Take out the month and compare it with 7.', [
      [['EXTRACT', 'It takes one part of the date.'], ['TAKE', 'The function is called EXTRACT.'], ['to_char', 'That makes text and needs a format in quotes.']],
      [['7', 'July is month 7.'], ["'July'", 'EXTRACT gives a number, so compare with a number.'], ['07-2025', 'The month alone is just 7. This would be math: 7 minus 2025.']] ]),
    write('For each finished rental (one with an `end_date`), show its `id` and the price as `cost`: the number of days times the `daily_rate` of the bike.', { solution: 'SELECT r.id, (r.end_date - r.start_date) * b.daily_rate AS cost FROM rentals r JOIN bikes b ON b.id = r.bike_id WHERE r.end_date IS NOT NULL;', names: true, hint: 'Join bikes to get the rate. Put the subtraction in brackets.', done: 'A date, a join and a calculation in one query. This is a real invoice list.', mistakes: [
      [/r?\.?end_date - r?\.?start_date \* /i, 'Multiplication goes first, so this multiplies a date. Put the subtraction in brackets.', 'SELECT r.id, r.end_date - r.start_date * b.daily_rate AS cost FROM rentals r JOIN bikes b ON b.id = r.bike_id WHERE r.end_date IS NOT NULL;'],
      [/^(?!.*is not null).*join/i, 'Rentals that are still running have no end date, so their cost is empty. Leave them out with `IS NOT NULL`.', 'SELECT r.id, (r.end_date - r.start_date) * b.daily_rate AS cost FROM rentals r JOIN bikes b ON b.id = r.bike_id;'] ] }) ] },

  { id: 'postgresql-1-7', title: 'True, false and unknown', summary: 'boolean columns, NULL and COALESCE', steps: [
    read('A real true and false', 'PostgreSQL has a **boolean** type. The column is already an answer, so you can use it as a condition by itself. `NOT` turns it around.', 'SELECT model, in_service\nFROM bikes\nWHERE NOT in_service;'),
    read('NULL means unknown', 'An empty cell is `NULL`. It is not zero and not empty text. Nothing is ever **equal** to it, so you ask with `IS NULL`.', 'SELECT name FROM riders\nWHERE phone IS NULL;'),
    says('Two riders have no phone. How many rows does this count?', 'SELECT COUNT(*) FROM riders WHERE phone = NULL;', [
      ['0', 'Right. A comparison with an unknown value is itself unknown, never true. Use `IS NULL`.'],
      ['2', 'You would get 2 with `IS NULL`. The `=` sign never matches NULL.'],
      ['6', 'WHERE only keeps rows where the condition is true, and it never is.'] ]),
    read('Fill the gap', '`COALESCE` returns the first value that is not NULL. Use it to show something friendly in place of an empty cell.', "SELECT name, COALESCE(phone, 'no phone') AS contact\nFROM riders;"),
    read('Count two things at once', '`FILTER` lets each count have its own condition. It is a neat PostgreSQL feature for small reports.', 'SELECT COUNT(*) AS rentals,\n       COUNT(*) FILTER (WHERE paid) AS paid,\n       COUNT(*) FILTER (WHERE NOT paid) AS open\nFROM rentals;'),
    ask('What does `COALESCE(frame, \'one size\')` show for a bike whose frame is `M`?', [
      ['M', 'Right. The first value exists, so it is used. The second is only for rows with NULL.'],
      ['one size', 'That appears only when `frame` is NULL.'],
      ['NULL', 'The frame is known here, and with COALESCE a missing one would be replaced.'] ]),
    write('Show the `model` and the frame of every bike that is in service. Show `one size` when there is no frame, and call that column `frame_size`.', { solution: "SELECT model, COALESCE(frame, 'one size') AS frame_size FROM bikes WHERE in_service;", names: true, hint: 'COALESCE for the column, and in_service as the condition.', done: 'Fold & Go now shows "one size". Clean output, and the data itself stays honest.', mistakes: [
      [/in_service = '?(yes|1)'?/i, 'The column is a boolean, so it holds true or false. `WHERE in_service` is enough.', "SELECT model, COALESCE(frame, 'one size') AS frame_size FROM bikes WHERE in_service = 1;"],
      [/^(?!.*where).*coalesce/i, 'This includes bikes that are being repaired. Add `WHERE in_service`.', "SELECT model, COALESCE(frame, 'one size') AS frame_size FROM bikes;"] ] }) ] },
] }
