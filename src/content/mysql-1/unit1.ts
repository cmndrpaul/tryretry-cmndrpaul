import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const movies = (cols: string[], rows: number[], x = {}) => ({ show: { k: 'tables' as const, tables: [{ of: 'movies', cols, rows, ...x }] } })

export const unit1: Unit = { title: 'Asking questions', lessons: [
  { id: 'mysql-1-1', title: 'Meet MySQL', summary: 'Look around and read a table', steps: [
    read('The database behind the web', 'MySQL is a **database**: a program that stores data and answers questions about it. WordPress sites and countless online shops run on it.\n\nYou will work for a small cinema with three **tables**: `movies`, `members` and `tickets`. Each **row** is one thing, each **column** is one fact about it.', undefined, movies(['id', 'title', 'ticket_price'], [1, 2, 3], { row: 2, col: 'ticket_price', label: true })),
    read('Look around first', 'MySQL has two handy commands for a database you do not know. `SHOW TABLES` lists the tables. `DESCRIBE` shows the columns of one of them, with their types.', 'SHOW TABLES;\n\nDESCRIBE movies;'),
    ask('You open a database for the first time. How do you see which columns `tickets` has?', [
      ['`DESCRIBE tickets;`', 'Right. It lists every column with its type and its rules.'],
      ['`SHOW TABLES;`', 'That lists the names of the tables, not their columns.'],
      ['`OPEN tickets;`', 'There is no such command for looking at a table.'] ]),
    read('Your first query', '`SELECT` says which columns you want, and `FROM` says which table. The `*` means all columns.\n\nRun it, then change `*` to `title, genre` and run it again.', 'SELECT *\nFROM movies;'),
    gap('Show the name and city of every member.', '___ name, city\n___ members;', 'SELECT for columns, FROM for the table.', [
      [['SELECT', 'It reads data.'], ['SHOW', 'SHOW lists things such as tables. Your data comes from SELECT.'], ['DESCRIBE', 'That shows the columns, not the rows.']],
      [['FROM', 'It names the table.'], ['IN', 'IN compares a value with a list.'], ['USE', 'USE picks a database, not a table.']] ]),
    fix('This should list titles and prices, but it fails. Fix it.', { start: 'SELECT title, ticket_price,\nFROM movies;', solution: 'SELECT title, ticket_price FROM movies;', hint: 'Look at the end of the first line.', done: 'No comma after the last column.' }),
    write('Your turn. Show the `title`, `genre` and `minutes` of every movie.', { solution: 'SELECT title, genre, minutes FROM movies;', hint: 'Three names with commas between them.', done: 'Seven movies, and only the columns you asked for.', mistakes: [
      [/select \*/i, 'The star brings every column. Name the three you need.', 'SELECT * FROM movies;'] ] }) ] },

  { id: 'mysql-1-2', title: 'Filtering rows', summary: 'WHERE, AND, OR, IN, BETWEEN', steps: [
    read('Keep the rows that fit', '`WHERE` checks each row and keeps those where the condition is true. Put text in quotes, and write numbers without them.\n\nMySQL usually **ignores capital letters** when it compares text, so `\'drama\'` finds Drama.', "SELECT title, genre\nFROM movies\nWHERE genre = 'drama';", movies(['id', 'title', 'genre'], [1, 2, 3, 4], { keep: [1, 3], hi: ['genre'] })),
    says('How many rows does this count? The table has two comedies, written `Comedy`.', "SELECT COUNT(*) FROM movies WHERE genre = 'COMEDY';", [
      ['2', 'Right. With its normal settings, MySQL treats COMEDY and Comedy as equal. PostgreSQL would find 0.'],
      ['0', 'That is how PostgreSQL works. MySQL ignores capital letters here.'],
      ['7', 'The condition still filters. Only comedies are counted.'] ]),
    read('Combine conditions', '`AND` needs both to be true, and `OR` needs one. `IN` checks a list, and `BETWEEN` includes both ends.', "SELECT title, genre, minutes\nFROM movies\nWHERE genre IN ('Drama', 'Comedy')\n  AND minutes BETWEEN 100 AND 120;"),
    ask('Which query finds movies that are **not** dramas?', [
      ["`SELECT title FROM movies WHERE genre <> 'Drama';`", 'Right. `<>` means "not equal". MySQL also accepts `!=`.'],
      ["`SELECT title FROM movies WHERE genre NOT 'Drama';`", 'NOT needs a full condition after it, such as `NOT genre = \'Drama\'`.'],
      ["`SELECT title FROM movies WHERE genre = NOT 'Drama';`", 'That compares the genre with a true or false value. It does not mean "different from".'] ]),
    fix('This should find comedies and thrillers, but it returns nothing. Fix it.', { start: "SELECT title, genre FROM movies\nWHERE genre = 'Comedy' AND genre = 'Thriller';", solution: "SELECT title, genre FROM movies WHERE genre = 'Comedy' OR genre = 'Thriller';", hint: 'One movie has only one genre.', done: 'Each row has to be one **or** the other. `IN` would work as well.' }),
    write('Show the `title` and `ticket_price` of all movies that cost **300 or less** and are longer than **100** minutes.', { solution: 'SELECT title, ticket_price FROM movies WHERE ticket_price <= 300 AND minutes > 100;', hint: 'Two conditions, joined with AND.', done: 'Kusina Wars and Night Ferry fit both rules.', mistakes: [
      [/\bor\b/i, 'With OR, one rule is enough. The task wants both, so use AND.', 'SELECT title, ticket_price FROM movies WHERE ticket_price <= 300 OR minutes > 100;'],
      [/ticket_price < 300/i, '"300 or less" includes 300. Use `<=`.', 'SELECT title, ticket_price FROM movies WHERE ticket_price < 300 AND minutes > 100;'] ] }) ] },

  { id: 'mysql-1-3', title: 'Searching and sorting', summary: 'LIKE, ORDER BY and LIMIT', steps: [
    read('Search for part of a text', '`LIKE` compares text with a pattern. `%` stands for any number of characters, and `_` for exactly one.', "SELECT title FROM movies\nWHERE title LIKE '%night%';"),
    ask("What does `WHERE email LIKE '%@example.com'` find?", [
      ['Emails that end with @example.com', 'Right. The `%` in front allows anything before it.'],
      ['Emails that start with @example.com', 'For that, the `%` would be at the end.'],
      ['Emails that are exactly %@example.com', 'In a pattern, `%` stands for any text. It is not a normal character.'] ]),
    read('Sort, then cut', '`ORDER BY` sorts from small to large, and `DESC` turns it around. `LIMIT` keeps the first few rows.\n\nMySQL also has `LIMIT 2, 3`: skip 2 rows, then show 3.', 'SELECT title, minutes\nFROM movies\nORDER BY minutes DESC\nLIMIT 2, 3;'),
    says('Movies are sorted by price. Which title comes back?', 'SELECT title FROM movies ORDER BY ticket_price DESC LIMIT 1;', [
      ['Orbit Nine', 'Right. With DESC, the highest price comes first, and LIMIT 1 keeps only that row.'],
      ['Paper Kites', 'That is the cheapest. DESC sorts from high to low.'],
      ['Harbor Lights', 'That is the first row in the table, but the query sorts by price first.'] ]),
    order('Find the shortest movie that is a comedy.', 'SELECT, FROM, WHERE, ORDER BY, LIMIT.', [
      ['SELECT title, minutes', 'The columns come first.'],
      ['FROM movies', 'Then the table.'],
      ["WHERE genre = 'Comedy'", 'Filter before you sort.'],
      ['ORDER BY minutes', 'Then sort what is left, shortest first.'],
      ['LIMIT 1;', 'Cut last.'] ]),
    write('Show the `title` and `opened_on` of the **three newest** movies, newest first.', { solution: 'SELECT title, opened_on FROM movies ORDER BY opened_on DESC LIMIT 3;', ordered: true, hint: 'The newest movie has the largest date.', done: 'Paper Kites, Night Ferry, Kusina Wars.', mistakes: [
      [/order by opened_on\s*(asc)?\s*limit/i, 'That starts with the oldest. Add `DESC`.', 'SELECT title, opened_on FROM movies ORDER BY opened_on LIMIT 3;'],
      [/^(?!.*limit)/i, 'The order is right, but all movies are shown. Add `LIMIT 3`.', 'SELECT title, opened_on FROM movies ORDER BY opened_on DESC;'] ] }) ] },

  { id: 'mysql-1-4', title: 'Counting and grouping', summary: 'COUNT, SUM, GROUP BY, HAVING', steps: [
    read('One answer from many rows', '`COUNT`, `SUM`, `AVG`, `MIN` and `MAX` turn many rows into one number. Name the result with `AS`.', 'SELECT COUNT(*) AS movies,\n       AVG(minutes) AS average,\n       MAX(ticket_price) AS highest\nFROM movies;'),
    says('What does this return? Two of the six members have no email.', 'SELECT COUNT(*), COUNT(email) FROM members;', [
      ['6 | 4', 'Right. `COUNT(*)` counts rows. `COUNT(email)` skips the empty ones.'],
      ['6 | 6', '`COUNT(email)` counts only rows that have an email.'],
      ['4 | 4', '`COUNT(*)` counts every row, with or without an email.'] ]),
    read('One total per group', '`GROUP BY` makes one row for each value and works out the total for it.', 'SELECT genre, COUNT(*) AS movies, MIN(ticket_price) AS cheapest\nFROM movies\nGROUP BY genre\nORDER BY movies DESC, genre;'),
    gap('Which movies sold more than 5 seats in total?', 'SELECT movie_id, ___(seats) AS sold\nFROM tickets\nGROUP BY ___\n___ sold > 5;', 'Add up, group, then filter the groups.', [
      [['SUM', 'It adds up the seats.'], ['COUNT', 'That counts the purchases, and one purchase can have many seats.'], ['MAX', 'That gives the largest single purchase.']],
      [['movie_id', 'One row per movie.'], ['seats', 'That would group purchases of the same size.'], ['sold', 'That is the total itself. It does not exist before grouping.']],
      [['HAVING', 'It filters groups after the total is known.'], ['WHERE', 'WHERE runs before anything is added up.'], ['AND', 'There is no condition before it.']] ]),
    ask('WHERE or HAVING: you only want tickets bought for more than 1 seat, **before** they are added up.', [
      ['`WHERE seats > 1`', 'Right. It looks at single rows, so it belongs before GROUP BY.'],
      ['`HAVING seats > 1`', 'HAVING looks at finished groups. A single purchase is not visible there anymore.'],
      ['Both do the same', 'WHERE filters rows before grouping, and HAVING filters groups after it.'] ]),
    write('How many members live in each city? Show `city` and the count as `people`, for cities with **2 or more**.', { solution: 'SELECT city, COUNT(*) AS people FROM members GROUP BY city HAVING people >= 2;', names: true, hint: 'GROUP BY city, then HAVING with the count.', done: 'MySQL lets you use the short name `people` in HAVING. Many other databases do not.', mistakes: [
      [/where/i, 'The count is not known yet when WHERE runs. Use `HAVING` after GROUP BY.', 'SELECT city, COUNT(*) AS people FROM members WHERE COUNT(*) >= 2 GROUP BY city;'],
      [/^(?!.*having)/i, 'This shows cities with one member too. Add a HAVING.', 'SELECT city, COUNT(*) AS people FROM members GROUP BY city;'] ] }) ] },

  { id: 'mysql-1-5', title: 'Joining tables', summary: 'Names next to ids', steps: [
    read('Follow the id', 'A ticket stores only the ids of the movie and the member. `JOIN` puts matching rows side by side, and `ON` says which columns belong together.', 'SELECT t.id, m.title, t.seats\nFROM tickets t\nJOIN movies m ON m.id = t.movie_id\nORDER BY t.id;', { show: { k: 'tables', link: true, tables: [{ of: 'tickets', cols: ['id', 'movie_id', 'member_id'], rows: [1, 2] }, { of: 'movies', cols: ['id', 'title'], rows: [1, 2] }, { of: 'members', cols: ['id', 'name'], rows: [1, 2] }] } }),
    ask('Which condition connects a ticket to the member who bought it?', [
      ['`ON members.id = tickets.member_id`', 'Right. `member_id` holds the number of a row in members.'],
      ['`ON members.id = tickets.id`', 'Both are ids, but of different things. The names would be wrong, without any error.'],
      ['`ON members.member_id = tickets.member_id`', 'The members table has no `member_id`. Its own key is just `id`.'] ]),
    read('Three tables, and a price', 'You can join more tables and calculate with columns from any of them.', "SELECT p.name, m.title, t.seats * m.ticket_price AS paid\nFROM tickets t\nJOIN movies m ON m.id = t.movie_id\nJOIN members p ON p.id = t.member_id\nWHERE p.city = 'Cebu City';"),
    fix('This should show the title for each ticket. It says the column is ambiguous. Fix it.', { start: 'SELECT id, title, seats\nFROM tickets\nJOIN movies ON movies.id = tickets.movie_id;', solution: 'SELECT tickets.id, title, seats FROM tickets JOIN movies ON movies.id = tickets.movie_id;', hint: 'Both tables have a column called id. Which one do you mean?', done: 'With two tables, say which one a shared name comes from.', mistakes: [
      [/select movies\.id/i, 'That is the id of the movie. The task lists tickets, so use `tickets.id`.', 'SELECT movies.id, title, seats FROM tickets JOIN movies ON movies.id = tickets.movie_id;'] ] }),
    read('Keep rows without a match', '`LEFT JOIN` keeps every row of the first table. Where nothing matches, you get `NULL`. This finds movies that sold nothing.', 'SELECT m.title\nFROM movies m\nLEFT JOIN tickets t ON t.movie_id = m.id\nWHERE t.id IS NULL;'),
    write('Show each movie\'s `title` and its income as `income`: seats times ticket price, added up. Highest income first. Only movies that sold tickets.', { solution: 'SELECT m.title, SUM(t.seats * m.ticket_price) AS income FROM tickets t JOIN movies m ON m.id = t.movie_id GROUP BY m.title ORDER BY income DESC;', ordered: true, names: true, hint: 'Join, group by title, and put the multiplication inside SUM.', done: 'Kusina Wars leads with 2520. A join, a total and a sort: this is a real business report.', mistakes: [
      [/order by income\s*;?$/i, 'The lowest comes first now. Add `DESC`.', 'SELECT m.title, SUM(t.seats * m.ticket_price) AS income FROM tickets t JOIN movies m ON m.id = t.movie_id GROUP BY m.title ORDER BY income;'],
      [/sum\(t\.seats\)|sum\(m\.ticket_price\)/i, 'Multiply first, for each ticket, and then add up: `SUM(t.seats * m.ticket_price)`.', 'SELECT m.title, SUM(t.seats) AS income FROM tickets t JOIN movies m ON m.id = t.movie_id GROUP BY m.title ORDER BY income DESC;'] ] }) ] },
] }

export const unit2: Unit = { title: 'MySQL\'s own tools', lessons: [
  { id: 'mysql-1-6', title: 'Working with text', summary: 'CONCAT, UPPER, LENGTH and friends', steps: [
    read('Put text together', '`CONCAT` joins any number of texts and numbers. `UPPER` and `LOWER` change the letters, and `CHAR_LENGTH` counts the characters.', "SELECT CONCAT(title, ' (', minutes, ' min)') AS label,\n       UPPER(genre) AS genre,\n       CHAR_LENGTH(title) AS letters\nFROM movies;"),
    ask('Why not write `title || genre` to join text, as in some other databases?', [
      ['In MySQL, `||` normally means OR', 'Right. It gives 0 or 1, not a text. Use CONCAT.'],
      ['It is slower', 'Speed is not the point. It means something else in MySQL.'],
      ['It only works with numbers', 'It turns both sides into true or false. Neither text nor numbers are joined.'] ]),
    says('What does this return?', "SELECT CONCAT('Seat ', 4, 'B');", [
      ['Seat 4B', 'Right. CONCAT turns the number into text, and it adds no spaces of its own.'],
      ['Seat 4 B', 'CONCAT adds nothing between the parts. The space after Seat is part of the first text.'],
      ['NULL', 'You get NULL only when one of the parts is NULL.'] ]),
    read('Cut and replace', '`LEFT(x, 3)` takes the first 3 characters, `SUBSTRING(x, 2, 4)` takes 4 characters from position 2, and `REPLACE` swaps one text for another. Positions start at 1.', "SELECT LEFT(title, 3) AS short,\n       REPLACE(genre, 'Sci-fi', 'Science fiction') AS genre\nFROM movies\nWHERE id IN (3, 4);"),
    gap("Make a code from each member's city: the first 3 letters, in capitals.", 'SELECT name, ___(___(city, 3)) AS code\nFROM members;', 'Work from the inside out: cut first, then change the letters.', [
      [['UPPER', 'It makes capital letters.'], ['LOWER', 'That makes small letters.'], ['BIG', 'MySQL has no function BIG.']],
      [['LEFT', 'It takes characters from the start.'], ['RIGHT', 'That takes them from the end.'], ['FIRST', 'That word is not a function for text.']] ]),
    write('Show one column called `line` for each member, such as `Bea Navarro from Cebu City`.', { solution: "SELECT CONCAT(name, ' from ', city) AS line FROM members;", names: true, hint: "Three parts: name, the text ' from ' with its spaces, and city.", done: 'The spaces around "from" are yours to add.', mistakes: [
      [/'from'/, "The words stick together. Put the spaces inside the quotes: `' from '`.", "SELECT CONCAT(name, 'from', city) AS line FROM members;"] ] }) ] },

  { id: 'mysql-1-7', title: 'Dates and times', summary: 'YEAR, DATE_FORMAT, DATEDIFF', steps: [
    read('Take a date apart', 'A `DATE` is a day, written `\'2025-07-04\'`. A `DATETIME` has a time too. `YEAR`, `MONTH`, `DAY` and `DAYNAME` take out one part.', 'SELECT title, opened_on,\n       MONTH(opened_on) AS month,\n       DAYNAME(opened_on) AS day\nFROM movies;'),
    read('Show dates the way people write them', '`DATE_FORMAT` uses codes: `%M` month name, `%e` day, `%Y` year, `%H:%i` hours and minutes.', "SELECT id, DATE_FORMAT(bought_at, '%M %e, %Y at %H:%i') AS bought\nFROM tickets\nLIMIT 3;"),
    says('Harbor Lights opened on 2 May 2025. What does this return?', "SELECT DATE_FORMAT(opened_on, '%e %M') FROM movies WHERE id = 1;", [
      ['2 May', 'Right. `%e` is the day without a zero, and `%M` is the full month name.'],
      ['02 05', 'That would be `%d %m`, in small letters.'],
      ['2 05', '`%m` in small letters gives the number. `%M` gives the name.'] ]),
    read('Count and move days', '`DATEDIFF(a, b)` gives the days from b to a. `DATE_ADD` moves a date forward. `CURDATE()` is today.', "SELECT title,\n       DATE_ADD(opened_on, INTERVAL 30 DAY) AS last_day,\n       DATEDIFF('2025-08-01', opened_on) AS days_so_far\nFROM movies\nWHERE id <= 3;"),
    ask('Which one gives a **positive** number?', [
      ["`DATEDIFF('2025-07-10', '2025-07-01')`", 'Right. The later date goes first, so you get 9.'],
      ["`DATEDIFF('2025-07-01', '2025-07-10')`", 'The earlier date is first here, so you get -9.'],
      ["`DATEDIFF('2025-07-01', '2025-07-01')`", 'The same day twice gives 0.'] ]),
    write('How many seats were sold in each month? Show the month number as `month` and the total as `seats_sold`, in order of the month.', { solution: 'SELECT MONTH(bought_at) AS month, SUM(seats) AS seats_sold FROM tickets GROUP BY MONTH(bought_at) ORDER BY month;', ordered: true, names: true, hint: 'Take the month out of `bought_at`, group by it, and add up the seats.', done: 'May 7, June 8, July 11. Sales are growing.', mistakes: [
      [/count\(/i, 'COUNT gives the number of purchases. For seats, add them up with SUM.', 'SELECT MONTH(bought_at) AS month, COUNT(*) AS seats_sold FROM tickets GROUP BY MONTH(bought_at) ORDER BY month;'],
      [/group by bought_at/i, 'Every purchase has its own time, so nothing is grouped. Group by `MONTH(bought_at)`.', 'SELECT MONTH(bought_at) AS month, SUM(seats) AS seats_sold FROM tickets GROUP BY bought_at ORDER BY month;'] ] }) ] },

  { id: 'mysql-1-8', title: 'Empty values and choices', summary: 'IFNULL, IF and CASE', steps: [
    read('NULL means unknown', 'An empty cell is `NULL`. It is not zero, and nothing is ever equal to it. Ask with `IS NULL`.\n\n`IFNULL` shows something else in its place.', "SELECT name, IFNULL(email, 'no email') AS contact\nFROM members;"),
    says('Two members have no email. How many rows does this count?', 'SELECT COUNT(*) FROM members WHERE email = NULL;', [
      ['0', 'Right. Nothing equals NULL, not even NULL. Write `email IS NULL`.'],
      ['2', 'That is what `email IS NULL` gives. The `=` sign never matches NULL.'],
      ['4', 'Those are the members with an email. This condition is never true for anyone.'] ]),
    read('Choose between two values', '`IF(condition, a, b)` gives `a` when the condition is true and `b` when it is not. For more cases, use `CASE`.', "SELECT title, minutes,\n       IF(minutes > 120, 'long', 'normal') AS size,\n       CASE\n         WHEN ticket_price >= 350 THEN 'premium'\n         WHEN ticket_price >= 300 THEN 'standard'\n         ELSE 'saver'\n       END AS price_group\nFROM movies;"),
    ask('In CASE, a movie costs 380. Which group does it get in the example above?', [
      ['premium', 'Right. CASE uses the first line that is true, and then stops.'],
      ['standard', '380 is also over 300, but the line for 350 comes first.'],
      ['premium and standard', 'CASE gives exactly one answer.'] ]),
    gap('Mark each ticket as group or single. A group has 3 seats or more.', "SELECT id, ___(seats ___ 3, 'group', 'single') AS kind\nFROM tickets;", 'Condition, value for yes, value for no.', [
      [['IF', 'It chooses between two values.'], ['CASE', 'CASE is written with WHEN and END, not with brackets.'], ['IFNULL', 'That only checks for NULL and takes two values.']],
      [['>=', '3 itself counts as a group.'], ['>', 'Then exactly 3 seats would be single.'], ['=', 'Then 4 and 5 seats would be single.']] ]),
    write('Show the `name` of each member and a column `group_name`: `Local` for members from Cebu City, `Visitor` for all others.', { solution: "SELECT name, IF(city = 'Cebu City', 'Local', 'Visitor') AS group_name FROM members;", names: true, hint: 'IF with three parts: the condition, Local, Visitor.', done: 'Two locals and four visitors.', mistakes: [
      [/where/i, 'WHERE would drop the visitors. Everyone should be in the list, so choose the word with `IF`.', "SELECT name, 'Local' AS group_name FROM members WHERE city = 'Cebu City';"] ] }) ] },
] }
