import { chain } from '../chain.ts'
import { ask, check, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { main, swap } from './data.ts'

const desk = `CREATE VIEW front_desk AS
SELECT b.day, b.start_hour, r.name AS room, m.name AS member
FROM bookings b
JOIN rooms r ON r.id = b.room_id
JOIN members m ON m.id = b.member_id
WHERE b.status = 'booked';`
const desk2 = `CREATE OR REPLACE VIEW front_desk AS
SELECT b.day, b.start_hour, r.name AS room, m.name AS member,
  b.hours, b.start_hour + b.hours AS until_hour
FROM bookings b
JOIN rooms r ON r.id = b.room_id
JOIN members m ON m.id = b.member_id
WHERE b.status = 'booked';`
const load = `CREATE VIEW room_load AS
SELECT r.name, COUNT(b.id) AS bookings, COALESCE(SUM(b.hours), 0) AS hours
FROM rooms r
LEFT JOIN bookings b ON b.room_id = r.id AND b.status <> 'cancelled'
GROUP BY r.id, r.name;`
const open = `CREATE VIEW open_rooms AS
SELECT id, name, seats, credits_per_hour, open
FROM rooms
WHERE open
WITH CHECK OPTION;`
const day = `CREATE VIEW day_members AS
SELECT id, name, email, plan, joined
FROM members
WHERE plan = 'Day'
WITH CHECK OPTION;`
const use = `CREATE MATERIALIZED VIEW member_use AS
SELECT m.id AS member_id, m.name, COUNT(b.id) AS bookings,
  COALESCE(SUM(b.hours), 0) AS hours
FROM members m
LEFT JOIN bookings b ON b.member_id = m.id AND b.status <> 'cancelled'
GROUP BY m.id, m.name;

CREATE UNIQUE INDEX member_use_key ON member_use (member_id);`

export const unit1: Unit = { title: 'Views the team can trust', lessons: [
  { id: 'postgresql-2-1', title: 'Views for the team', summary: 'Save a query, and change it later', steps: chain(main.seed, [
    read('A saved question', 'You now work for a coworking space. Members buy **credits** and spend them on meeting rooms. The tables are `members`, `rooms`, `bookings` and `credit_log`.\n\nA **view** saves a query under a name. It stores the question, not the answer, so it always shows the newest data.', `CREATE VIEW coming_up AS
SELECT b.day, r.name AS room
FROM bookings b
JOIN rooms r ON r.id = b.room_id
WHERE b.status = 'booked';

SELECT * FROM coming_up ORDER BY day, room;`, { show: { k: 'tables', link: true, tables: [{ of: 'bookings', cols: ['id', 'room_id', 'member_id'], rows: [8, 9] }, { of: 'rooms', cols: ['id', 'name'], rows: [1, 3] }, { of: 'members', cols: ['id', 'name'], rows: [4, 6] }] } }),
    ask('Why would you give the front desk a view, and not the tables?', [
      ['They see exactly the columns they need, and the joins are already right', 'Right. Emails and balances stay out of sight, and nobody has to write the joins again.'],
      ['A view makes the query faster', 'A normal view runs its query each time you read it. It saves typing, not time.'],
      ['A view is a safe copy, in case the table is deleted', 'A view holds no rows at all. Without its tables, it has nothing to show.'] ]),
    { t: 'build', q: 'Create the view `front_desk` for bookings with the status `booked`. Its columns are `day`, `start_hour`, `room` (the name) and `member` (the name).', start: 'CREATE VIEW front_desk AS\n', solution: desk, hint: 'Two joins, from bookings to rooms and to members. Both have a `name`, so rename them with AS.', done: 'One short line now answers "who is coming": SELECT * FROM front_desk.', checks: [
      check('It shows names for each booking', 'The view needs `day`, `start_hour`, `room` and `member`. Check the AS names, and that each join follows the right id.', "SELECT day, start_hour, room, member FROM front_desk WHERE day = '2025-10-07' ORDER BY start_hour", swap(desk, 'm.id = b.member_id', 'm.id = b.room_id')),
      check('Only bookings that are still coming', 'Bookings that are done or cancelled are listed too. Keep only the status `booked`.', 'SELECT day, start_hour, room FROM front_desk ORDER BY day, start_hour', swap(desk, "\nWHERE b.status = 'booked'", '')),
      check('A new booking shows up at once', 'We added a booking, and it did not appear. CREATE TABLE makes a copy that gets old. Use CREATE VIEW.', "INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (4, 7, '2025-10-10', 9, 1); SELECT COUNT(*) FROM front_desk", desk.replace('VIEW', 'TABLE')) ] },
    read('Change it without breaking it', '`CREATE OR REPLACE VIEW` swaps the query and keeps the name. Everyone who uses the view gets the new version.\n\nThere is one limit: the old columns must stay, with the same names and in the same order. New columns go **at the end**. Here `room` is left out, so PostgreSQL refuses.', `CREATE VIEW coming_up AS
SELECT day, room_id, member_id FROM bookings;

CREATE OR REPLACE VIEW coming_up AS
SELECT day, member_id FROM bookings;`, { fails: true }),
    ask('Reports already read `front_desk`. You want to add `hours` with CREATE OR REPLACE. Where does the new column go?', [
      ['After the last column', 'Right. The old columns keep their places, so nothing that reads the view changes.'],
      ['Next to `start_hour`, where it belongs', 'That moves the columns behind it, and PostgreSQL stops with "cannot change name of view column".'],
      ['Anywhere, because columns have names', 'For a view, the position counts too. Only the end is free.'] ]),
    { t: 'build', q: 'Extend `front_desk` with two more columns at the end: `hours`, and `until_hour`, which is the start plus the hours.', start: 'CREATE OR REPLACE VIEW front_desk AS\n', solution: desk2, hint: 'Write the whole query again, with the four old columns first. Then `b.hours` and a small sum with AS.', done: 'Old reports still work, and the desk can see when a room is free again.', checks: [
      check('The old columns are still there', 'Keep `day`, `start_hour`, `room` and `member` as they were.', 'SELECT day, start_hour, room, member FROM front_desk ORDER BY day, start_hour', swap(desk2.replace('CREATE OR REPLACE', 'DROP VIEW front_desk;\nCREATE'), 'm.name AS member', 'm.name AS person')),
      check('It shows how long, and until when', 'The view needs `hours` and `until_hour`. A booking from 9 for 2 hours ends at 11.', 'SELECT hours, until_hour FROM front_desk ORDER BY day, start_hour', swap(desk2, 'b.start_hour + b.hours', 'b.hours')) ] },
    read('A view holds on to its columns', 'PostgreSQL knows which columns a view needs, and will not let you remove them.\n\nThe error suggests `CASCADE`. That word means: delete everything that depends on it as well. On a shared database, first read the list of what would go.', `CREATE VIEW emails AS
SELECT name, email FROM members;

ALTER TABLE members DROP COLUMN email;`, { fails: true }),
    { t: 'build', q: 'The owner asks which rooms earn their space. Create the view `room_load` with **every** room: `name`, the number of `bookings`, and the total `hours`. Cancelled bookings do not count, and unused rooms show 0.', start: 'CREATE VIEW room_load AS\n', solution: load, hint: 'Rooms on the left of a LEFT JOIN. Put the status into ON, count `b.id`, and wrap the sum in COALESCE.', done: 'The Rooftop shows 0 and 0. A view with careful joins inside keeps everyone else from making the mistake.', checks: [
      check('All five rooms are listed', 'A room is missing. Start from `rooms`, use LEFT JOIN, and keep the status in ON, not in WHERE.', 'SELECT name FROM room_load ORDER BY name', load.replace(" AND b.status <> 'cancelled'\n", "\nWHERE b.status <> 'cancelled'\n")),
      check('Bookings are counted right', 'Cancelled bookings do not count, and a room without bookings has 0. Count `b.id`, not `*`.', 'SELECT name, bookings FROM room_load ORDER BY name', swap(load, 'COUNT(b.id)', 'COUNT(*)')),
      check('Hours are added up, with 0 for none', 'Add up `hours` per room. SUM over no rows is NULL, so use COALESCE.', 'SELECT name, hours FROM room_load ORDER BY name', swap(load, 'COALESCE(SUM(b.hours), 0)', 'SUM(b.hours)')) ] } ]) },

  { id: 'postgresql-2-2', title: 'Changing data through a view', summary: 'WITH CHECK OPTION keeps changes inside', steps: chain(main.seed, [
    read('A view can take changes', 'A view on **one** table, without grouping or totals, also accepts INSERT, UPDATE and DELETE. The change lands in the table behind it.\n\nSo you can give someone a small window, and they work only through that.', `CREATE VIEW flex_members AS
SELECT id, name, plan, credits
FROM members
WHERE plan = 'Flex';

UPDATE flex_members SET credits = credits + 5
WHERE name = 'Kenji Robles'
RETURNING name, credits;`),
    says('Member 1 has the Team plan and 40 credits. What does this return?', `CREATE VIEW flex_members AS
SELECT id, name, plan, credits FROM members
WHERE plan = 'Flex';

UPDATE flex_members SET credits = 0 WHERE id = 1;

SELECT credits FROM members WHERE id = 1;`, [
      ['40', 'Right. Member 1 is not visible in the view, so the UPDATE found no row. There was no error either.'],
      ['0', 'The WHERE of the view counts as well. Member 1 is not a Flex member, so nothing matched.'],
      ['12', 'That is the balance of Andre, member 2. The query asks for member 1.'] ]),
    ask('Which of these views can take an UPDATE?', [
      ['`SELECT id, name, seats FROM rooms WHERE open`', 'Right. One table, and each row of the view is exactly one row of the table.'],
      ['`SELECT plan, COUNT(*) FROM members GROUP BY plan`', 'A row here stands for many members. PostgreSQL could not know which one to change.'],
      ['`SELECT DISTINCT plan FROM members`', 'Each row stands for all members with that plan, so it is unclear which to change.'] ]),
    read('Rows that slip out', 'Without protection, you can change a row so that it no longer fits the view. It vanishes in front of your eyes.\n\n`WITH CHECK OPTION` refuses that: every row you write must still fit the WHERE.', `CREATE VIEW flex_members AS
SELECT id, name, plan, credits FROM members
WHERE plan = 'Flex'
WITH CHECK OPTION;

UPDATE flex_members SET plan = 'Team' WHERE id = 2;`, { fails: true }),
    { t: 'build', q: 'The office manager may change rooms, but only open ones, and may not close a room. Create the view `open_rooms` with `id`, `name`, `seats`, `credits_per_hour` and `open`, for rooms that are open. A change that would close a room must be refused.', start: 'CREATE VIEW open_rooms AS\n', solution: open, hint: '`open` is a boolean, so `WHERE open` is enough. The last line keeps rows from leaving.', done: 'A price can change, and a room cannot disappear by accident.', checks: [
      check('Only open rooms are visible', 'The Rooftop is closed, so it does not belong here.', 'SELECT id, name, seats, credits_per_hour, open FROM open_rooms ORDER BY id', swap(open, 'WHERE open\nWITH CHECK OPTION', '').replace('\n;', ';')),
      check('Prices can be changed', 'We raised the price of the Narra room through the view. It should arrive in the table `rooms`.', 'UPDATE open_rooms SET credits_per_hour = 3 WHERE id = 1; SELECT credits_per_hour FROM rooms WHERE id = 1', `CREATE TABLE open_rooms AS SELECT id, name, seats, credits_per_hour, open FROM rooms WHERE open;`),
      check('Closing a room is refused', 'We set `open` to false through the view, and it worked. End the view with `WITH CHECK OPTION`.', 'UPDATE open_rooms SET open = false WHERE id = 1', swap(open, '\nWITH CHECK OPTION', ''), '44000') ] },
    write('A new screen went into the Focus Booth, so it costs **2** credits an hour now. The view is ready below. Change the price **through the view**, and return `name` and `credits_per_hour`.', { start: `CREATE VIEW small_rooms AS
SELECT id, name, seats, credits_per_hour FROM rooms
WHERE seats <= 4
WITH CHECK OPTION;

`, solution: `CREATE VIEW small_rooms AS
SELECT id, name, seats, credits_per_hour FROM rooms
WHERE seats <= 4
WITH CHECK OPTION;

UPDATE small_rooms SET credits_per_hour = 2
WHERE name = 'Focus Booth'
RETURNING name, credits_per_hour;`, hint: 'UPDATE works with a view exactly as with a table. RETURNING shows the changed row.', done: 'The change is stored in `rooms`. The view was only the door.', must: [{ has: /update small_rooms/i, why: 'The price is right, but you changed the table directly. Use the view `small_rooms` after UPDATE.' }], mistakes: [
      [/credits_per_hour = 2 returning/i, 'Without a WHERE, every small room gets the new price. Name the Focus Booth.', "CREATE VIEW small_rooms AS SELECT id, name, seats, credits_per_hour FROM rooms WHERE seats <= 4 WITH CHECK OPTION; UPDATE small_rooms SET credits_per_hour = 2 RETURNING name, credits_per_hour;"] ] }),
    { t: 'build', q: 'The front desk registers new Day members, and nothing else. Create the view `day_members` with `id`, `name`, `email`, `plan` and `joined`, for members with the plan `Day`. Other plans must be refused, and the credits must stay out of sight.', start: 'CREATE VIEW day_members AS\n', solution: day, hint: 'Leave `credits` out of the list of columns. Then a WHERE, and the check option.', done: 'The desk cannot see a balance, and cannot hand out credits. A column that is not in the view takes its default, here 0.', checks: [
      check('A new Day member is saved with 0 credits', 'We inserted a Day member through the view. Check that it has `name`, `email` and `plan`, and reads from `members`.', "INSERT INTO day_members (name, email, plan) VALUES ('Rhea Sales', 'rhea@example.com', 'Day'); SELECT name, plan, credits FROM members WHERE name = 'Rhea Sales'", swap(day, 'name, email, plan', 'name AS full_name, email, plan')),
      check('Only Day members are listed', 'Members with other plans are visible too. Add the WHERE.', 'SELECT id, name, joined FROM day_members ORDER BY id', swap(day, "\nWHERE plan = 'Day'\nWITH CHECK OPTION", '')),
      check('A Team member is refused', 'The desk could register a Team member. Add `WITH CHECK OPTION` at the end.', "INSERT INTO day_members (name, email, plan) VALUES ('Rhea Sales', 'rhea@example.com', 'Team')", swap(day, '\nWITH CHECK OPTION', ''), '44000'),
      check('Credits are not visible', 'The view shows `credits`. Leave that column out.', "SELECT COUNT(*) FROM information_schema.columns WHERE table_name = 'day_members' AND column_name = 'credits'", swap(day, 'plan, joined', 'plan, joined, credits')) ] } ]) },

  { id: 'postgresql-2-3', title: 'Materialized views', summary: 'A saved answer, and when it gets old', steps: chain(main.seed, [
    read('Save the answer, not the question', 'Some reports read millions of rows. A **materialized view** runs the query once and stores the result, so reading it is quick. The price: it does not follow the data.\n\nHere a member joins, and the saved number does not move. (A SELECT in brackets gives one value, so both numbers fit in one row.)', `CREATE MATERIALIZED VIEW member_count AS
SELECT COUNT(*) AS members FROM members;

INSERT INTO members (name, email, plan)
VALUES ('Rhea Sales', 'rhea@example.com', 'Day');

SELECT members AS saved,
  (SELECT COUNT(*) FROM members) AS real_number
FROM member_count;`),
    { t: 'match', q: 'Where does each of these belong?', bank: ['view', 'materialized view', 'table'], done: 'Facts go into a table. For a question, ask how slow it is, and how old the answer may be.', rows: [
      { label: 'Credits left, checked while someone books', answer: 'view', why: 'An old number here means selling credits that are gone. It must be live.' },
      { label: 'Income per month over ten years, opened all day', answer: 'materialized view', why: 'It is slow to work out, and last night\'s numbers are good enough.' },
      { label: 'The date and amount of each payment', answer: 'table', why: 'This is a fact that you write down once. A view can only show what a table already holds.' } ] },
    read('Bring it up to date', '`REFRESH MATERIALIZED VIEW` runs the query again. Usually a schedule does this, for example every night.\n\nA plain refresh makes readers wait until it is finished. With `CONCURRENTLY` they can keep reading the old answer. For that, the view needs a **unique index**, so PostgreSQL can tell its rows apart.', `CREATE MATERIALIZED VIEW plan_size AS
SELECT plan, COUNT(*) AS members FROM members GROUP BY plan;
CREATE UNIQUE INDEX plan_size_key ON plan_size (plan);

UPDATE members SET plan = 'Flex' WHERE id = 7;
REFRESH MATERIALIZED VIEW CONCURRENTLY plan_size;

SELECT * FROM plan_size ORDER BY plan;`),
    gap('Make the nightly refresh possible while people read.', `CREATE MATERIALIZED VIEW room_hours AS
SELECT room_id, SUM(hours) AS hours FROM bookings GROUP BY room_id;

CREATE ___ INDEX room_hours_key ON room_hours (room_id);

___ MATERIALIZED VIEW ___ room_hours;`, 'The index says which row is which, and nobody has to wait.', [
      [['UNIQUE', 'One row per room, and PostgreSQL can rely on it.'], ['PRIMARY', 'A materialized view cannot have a primary key. A unique index does the job.'], ['FAST', 'There is no such index.']],
      [['REFRESH', 'It runs the saved query again.'], ['UPDATE', 'UPDATE changes rows by hand, and a materialized view does not accept that.'], ['RELOAD', 'The word is REFRESH.']],
      [['CONCURRENTLY', 'Readers keep the old answer until the new one is ready.'], ['QUICKLY', 'There is no such option.'], ['CASCADE', 'That belongs to DROP, and deletes what depends on it.']] ]),
    { t: 'build', q: 'Create the materialized view `member_use` with every member: `member_id`, `name`, the number of `bookings` and the total `hours`, without cancelled ones, and with 0 for none. Then add a unique index on `member_id`.', start: 'CREATE MATERIALIZED VIEW member_use AS\n', solution: use, hint: 'The query has the same shape as `room_load`: LEFT JOIN, the status in ON, COUNT and COALESCE. Then `CREATE UNIQUE INDEX ... ON member_use (member_id);`.', done: 'It can be refreshed at any time, and readers will not notice.', checks: [
      check('The numbers are right', 'Compare the columns `member_id`, `name`, `bookings` and `hours`. All 7 members belong in it, and cancelled bookings do not count.', 'SELECT member_id, name, bookings, hours FROM member_use ORDER BY member_id', swap(use, " AND b.status <> 'cancelled'", '')),
      check('It is a materialized view', 'The database has no materialized view called `member_use`. Write CREATE MATERIALIZED VIEW.', "SELECT COUNT(*) FROM pg_matviews WHERE matviewname = 'member_use'", use.replace('MATERIALIZED VIEW', 'TABLE')),
      check('It can be refreshed while people read', 'REFRESH with CONCURRENTLY failed. It needs a UNIQUE INDEX on `member_id`.', 'UPDATE bookings SET hours = 9 WHERE id = 12; REFRESH MATERIALIZED VIEW CONCURRENTLY member_use; SELECT hours FROM member_use WHERE member_id = 1', use.replace('UNIQUE INDEX', 'INDEX')) ] },
    fix('A new booking of 3 hours came in for the Focus Booth, but this report still says 5. Fix the script, not the numbers.', { start: `CREATE MATERIALIZED VIEW booth_hours AS
SELECT SUM(hours) AS hours FROM bookings WHERE room_id = 4;

REFRESH MATERIALIZED VIEW booth_hours;

INSERT INTO bookings (room_id, member_id, day, start_hour, hours)
VALUES (4, 7, '2025-10-10', 9, 3);

SELECT hours FROM booth_hours;`, solution: `CREATE MATERIALIZED VIEW booth_hours AS
SELECT SUM(hours) AS hours FROM bookings WHERE room_id = 4;

INSERT INTO bookings (room_id, member_id, day, start_hour, hours)
VALUES (4, 7, '2025-10-10', 9, 3);

REFRESH MATERIALIZED VIEW booth_hours;

SELECT hours FROM booth_hours;`, hint: 'Look at the moment of the refresh.', done: 'The order matters: change, refresh, read. When a report looks old, ask first when it was last refreshed.', must: [{ has: /refresh materialized view/i, why: 'The number is right. Keep the materialized view, and refresh it at the right moment.' }], mistakes: [
      [/refresh[\s\S]*insert/i, 'The refresh runs before the new booking is there. Move it below the INSERT.', "CREATE MATERIALIZED VIEW booth_hours AS SELECT SUM(hours) AS hours FROM bookings WHERE room_id = 4; REFRESH MATERIALIZED VIEW booth_hours; INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (4, 7, '2025-10-10', 9, 3); SELECT hours FROM booth_hours;"] ] }) ]) },
] }
