import { chain } from '../chain.ts'
import { ask, check, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { main, swap } from './data.ts'

const prices = `CREATE TABLE plan_prices (
  room_id int REFERENCES rooms (id),
  plan text,
  credits_per_hour int NOT NULL CHECK (credits_per_hour > 0),
  PRIMARY KEY (room_id, plan)
);`
const events = `CREATE TABLE events (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  seats int NOT NULL CHECK (seats > 0),
  sold int NOT NULL DEFAULT 0,
  CONSTRAINT ends_after_start CHECK (ends_on >= starts_on),
  CONSTRAINT not_oversold CHECK (sold BETWEEN 0 AND seats)
);`
const slot = `CREATE UNIQUE INDEX one_booking_per_slot
ON bookings (room_id, day, start_hour)
WHERE status <> 'cancelled';`
const mail = 'CREATE UNIQUE INDEX one_member_per_email\nON members (lower(email));'
const deals = `CREATE TABLE discounts (
  plan text NOT NULL,
  room_id int REFERENCES rooms (id),
  percent int NOT NULL CHECK (percent BETWEEN 1 AND 50),
  UNIQUE NULLS NOT DISTINCT (plan, room_id)
);`
const kids = `CREATE TABLE guests (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id int NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  name text NOT NULL
);

CREATE TABLE feedback (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id int REFERENCES members (id) ON DELETE SET NULL,
  stars int NOT NULL CHECK (stars BETWEEN 1 AND 5)
);`
const erase = `ALTER TABLE bookings
  DROP CONSTRAINT bookings_member_id_fkey,
  ADD CONSTRAINT bookings_member_id_fkey
    FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE;`
const lockers = `CREATE DOMAIN locker_code AS text
  CHECK (VALUE ~ '^[A-F]-[0-9]{2}$');

CREATE TYPE locker_size AS ENUM ('small', 'medium', 'large');

CREATE TABLE lockers (
  code locker_code PRIMARY KEY,
  size locker_size NOT NULL,
  monthly_fee numeric(8,2) NOT NULL CHECK (monthly_fee > 0)
);`
const invoices = `CREATE TABLE invoices (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id int NOT NULL REFERENCES members (id),
  hours int NOT NULL,
  rate numeric(8,2) NOT NULL,
  discount numeric(8,2) NOT NULL DEFAULT 0,
  total numeric(10,2) GENERATED ALWAYS AS (hours * rate - discount) STORED
);`
const hall = `CREATE TABLE hall_bookings (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  during daterange NOT NULL,
  cancelled boolean NOT NULL DEFAULT false,
  EXCLUDE USING gist (during WITH &&) WHERE (NOT cancelled)
);`
const cost = `ALTER TABLE bookings ADD COLUMN cost int;

UPDATE bookings b
SET cost = b.hours * r.credits_per_hour
FROM rooms r
WHERE r.id = b.room_id;

ALTER TABLE bookings ALTER COLUMN cost SET NOT NULL;`
const later = `ALTER TABLE members
  ADD CONSTRAINT credits_not_negative
  CHECK (credits >= 0) NOT VALID;`
const now = `UPDATE members SET credits = 0 WHERE credits < 0;

ALTER TABLE members VALIDATE CONSTRAINT credits_not_negative;`

export const unit3: Unit = { title: 'Rules that hold', lessons: [
  { id: 'postgresql-2-9', title: 'Rules across columns', summary: 'CHECK on two columns, keys made of two', steps: chain(main.seed, [
    read('Compare two columns', 'A `CHECK` can look at several columns of the same row. Write it on its own line, and give it a name with `CONSTRAINT`.\n\nThe name appears in the error message. A good name tells the person at the screen what went wrong.', `CREATE TABLE closures (
  room_id int NOT NULL REFERENCES rooms (id),
  from_day date NOT NULL,
  to_day date NOT NULL,
  CONSTRAINT to_day_after_from_day CHECK (to_day >= from_day)
);

INSERT INTO closures VALUES (1, '2025-11-05', '2025-11-03');`, { fails: true }),
    says('The rule says `hours > 0`. Here is a row without hours. How many rows are saved?', `CREATE TABLE extra_hours (
  member_id int,
  hours int CHECK (hours > 0)
);
INSERT INTO extra_hours VALUES (1, 2), (2, NULL);

SELECT COUNT(*) FROM extra_hours;`, [
      ['2', 'Right. A CHECK refuses a row only when the condition is **false**. With NULL the answer is unknown, and unknown passes.'],
      ['1', 'Most people expect this. But NULL > 0 is unknown, not false, so the row gets in.'],
      ['0', 'If one row were refused, the whole INSERT would fail with an error. Nothing is refused here.'] ]),
    ask('How do you make sure that `hours` is always a positive number?', [
      ['`hours int NOT NULL CHECK (hours > 0)`', 'Right. NOT NULL closes the gap that CHECK leaves open. You nearly always want both.'],
      ['`hours int CHECK (hours > 0)`', 'NULL still gets in, because the condition is then unknown and not false.'],
      ['`hours int NOT NULL`', 'Now there is always a number, but it may be 0 or -5.'] ]),
    { t: 'build', q: 'The space also holds events. Create `events` with an `id` that counts by itself, `title`, `starts_on` and `ends_on` (dates), `seats` (more than 0) and `sold` (0 by default). All are required.\n\nTwo rules look at two columns each: an event cannot end before it starts, and nobody can sell more seats than there are, or fewer than 0.', start: 'CREATE TABLE events (\n  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  \n);', solution: events, hint: 'After the columns, add two lines: `CHECK (ends_on >= starts_on)` and `CHECK (sold BETWEEN 0 AND seats)`.', done: 'Overselling is now impossible, whatever the ticket program does.', checks: [
      check('A one-day event is saved', 'We added an event that starts and ends on the same day. It should be saved with 0 `sold`.', "INSERT INTO events (title, starts_on, ends_on, seats) VALUES ('Photo walk', '2025-11-08', '2025-11-08', 20); SELECT id, title, starts_on, ends_on, seats, sold FROM events", swap(events, 'ends_on >= starts_on', 'ends_on > starts_on')),
      check('Ending before the start is refused', 'An event from 9 to 8 November was accepted. Compare the two dates in a CHECK.', "INSERT INTO events (title, starts_on, ends_on, seats) VALUES ('Photo walk', '2025-11-09', '2025-11-08', 20)", swap(events, '  CONSTRAINT ends_after_start CHECK (ends_on >= starts_on),\n', ''), '23514'),
      check('Overselling is refused', '21 of 20 seats were sold. Compare `sold` with `seats`.', "INSERT INTO events (title, starts_on, ends_on, seats, sold) VALUES ('Photo walk', '2025-11-08', '2025-11-08', 20, 21)", swap(events, 'sold BETWEEN 0 AND seats', 'sold >= 0'), '23514'),
      check('An event needs an end', 'An event without `ends_on` was accepted, because CHECK lets NULL pass. Add `NOT NULL`.', "INSERT INTO events (title, starts_on, seats) VALUES ('Photo walk', '2025-11-08', 20)", swap(events, 'ends_on date NOT NULL', 'ends_on date'), '23502') ] },
    read('A rule with "if"', 'Some rules only count in one case: **if** a booking is cancelled, it needs a reason. SQL writes this as "either it is not cancelled, or there is a reason".\n\nRead the CHECK aloud like that. Here a cancelled row comes without one.', `CREATE TABLE cancellations (
  booking_id int PRIMARY KEY,
  status text NOT NULL,
  reason text,
  CONSTRAINT cancelled_needs_reason
    CHECK (status <> 'cancelled' OR reason IS NOT NULL)
);
INSERT INTO cancellations VALUES (1, 'done', NULL);
INSERT INTO cancellations VALUES (2, 'cancelled', NULL);`, { fails: true }),
    gap('If a payment is by card, it needs the last four digits. Other payments do not.', `CREATE TABLE card_payments (
  method text NOT NULL,
  last_four text,
  CHECK (method ___ 'card' ___ last_four IS NOT NULL)
);
INSERT INTO card_payments VALUES ('cash', NULL), ('card', '4821');
SELECT COUNT(*) FROM card_payments;`, 'Either it is not a card, or the digits are there.', [
      [['<>', 'The first half is true for everything that is not a card.'], ['=', 'Then a cash payment without digits would need to be a card.'], ['IS NOT', 'IS NOT is for NULL, true and false. Compare text with `<>`.']],
      [['OR', 'One of the two halves is enough.'], ['AND', 'Then every payment would need the digits and could never be by card.'], ['THEN', 'A CHECK has no THEN. The "if" is written with OR.']] ]),
    read('A key made of two columns', 'Sometimes no single column identifies a row, but two together do. One price per room **and** plan: room 1 may appear often, and so may the plan Team, but the pair only once.\n\nThe columns of a primary key are also NOT NULL without saying so.', `CREATE TABLE opening_hours (
  room_id int REFERENCES rooms (id),
  weekday int CHECK (weekday BETWEEN 1 AND 7),
  opens int NOT NULL,
  PRIMARY KEY (room_id, weekday)
);

INSERT INTO opening_hours VALUES (1, 1, 8), (1, 2, 8), (2, 1, 9);

SELECT * FROM opening_hours;`),
    { t: 'build', q: 'Plans will get their own prices. Create `plan_prices` with `room_id` (a real room), `plan` and `credits_per_hour` (required, more than 0). Each pair of room and plan may have **one** price.', start: 'CREATE TABLE plan_prices (\n  \n);', solution: prices, hint: 'The key covers two columns, so it goes on its own line: `PRIMARY KEY (room_id, plan)`.', done: 'A second price for the same pair is impossible, and no extra id was needed.', checks: [
      check('One room can have a price for each plan', 'We added prices for room 1 with Flex and with Team, and for room 2 with Flex. All three should be saved.', "INSERT INTO plan_prices (room_id, plan, credits_per_hour) VALUES (1, 'Flex', 2), (1, 'Team', 1), (2, 'Flex', 3); SELECT room_id, plan, credits_per_hour FROM plan_prices ORDER BY 1, 2", prices.replace('room_id int REFERENCES rooms (id)', 'room_id int PRIMARY KEY REFERENCES rooms (id)').replace(' CHECK (credits_per_hour > 0),\n  PRIMARY KEY (room_id, plan)', ' CHECK (credits_per_hour > 0)')),
      check('Two prices for one pair are refused', 'Room 1 has two prices for Flex. The key must cover both columns.', "INSERT INTO plan_prices (room_id, plan, credits_per_hour) VALUES (1, 'Flex', 2), (1, 'Flex', 3)", swap(prices, ',\n  PRIMARY KEY (room_id, plan)', ''), '23505'),
      check('Room 99 is refused', 'There is no room 99. Add `REFERENCES rooms (id)`.', "INSERT INTO plan_prices (room_id, plan, credits_per_hour) VALUES (99, 'Flex', 2)", swap(prices, ' REFERENCES rooms (id)', ''), '23503'),
      check('A price of 0 is refused', 'A room was given away for 0 credits. Add a CHECK.', "INSERT INTO plan_prices (room_id, plan, credits_per_hour) VALUES (1, 'Flex', 0)", swap(prices, ' CHECK (credits_per_hour > 0)', ''), '23514') ] } ]) },

  { id: 'postgresql-2-10', title: 'Unique, with exceptions', summary: 'Partial indexes, letter case and NULL', steps: chain(main.seed, [
    read('Unique, but only sometimes', 'A room can be booked once for a day and hour. But a **cancelled** booking should not block the slot forever, so a plain UNIQUE is too strict.\n\nA unique index can have a `WHERE`. Rows outside it are ignored. This is called a **partial** index.', `CREATE TABLE keys_out (
  key_no int NOT NULL,
  member_id int NOT NULL,
  returned_on date
);
CREATE UNIQUE INDEX one_holder ON keys_out (key_no)
WHERE returned_on IS NULL;

INSERT INTO keys_out VALUES (7, 1, '2025-10-02'), (7, 4, NULL);
INSERT INTO keys_out VALUES (7, 6, NULL);`, { fails: true }),
    ask('In that example, key 7 was already there twice before the last INSERT. Why was that allowed?', [
      ['Only one of the two rows was still out', 'Right. The row with a return date is outside the WHERE of the index, so it does not count.'],
      ['The two rows had different members', 'The index looks only at `key_no`. Two members with the same key out would be refused.'],
      ['The index was created before the rows', 'An index checks every new row, and it also refuses to be created if the old rows break it.'] ]),
    { t: 'build', q: 'Protect the bookings: a room can have only one booking for the same `day` and `start_hour`, but **cancelled** bookings do not count. Create the unique index `one_booking_per_slot`.', start: 'CREATE UNIQUE INDEX one_booking_per_slot\n', solution: slot, hint: 'ON bookings with three columns in brackets. Then a WHERE about the status.', done: 'A cancelled slot can be sold again, and a booked one cannot be sold twice.', checks: [
      check('A taken slot is refused', 'Narra is booked on 7 October at 9, and a second booking was accepted. The index needs room, day and start hour.', "INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (1, 7, '2025-10-07', 9, 1)", swap(slot, 'UNIQUE INDEX', 'INDEX'), '23505'),
      check('A cancelled slot is free again', 'Booking 5 for Narra on 3 October at 14 was cancelled, but the slot is still blocked. Add a WHERE to the index.', "INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (1, 7, '2025-10-03', 14, 1); SELECT COUNT(*) FROM bookings WHERE room_id = 1 AND day = '2025-10-03'", swap(slot, "\nWHERE status <> 'cancelled'", '')),
      check('Other rooms stay free at that hour', 'Another room could not be booked at the same time. `room_id` must be part of the index.', "INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (2, 7, '2025-10-07', 9, 1); SELECT COUNT(*) FROM bookings WHERE day = '2025-10-07'", swap(slot, '(room_id, day, start_hour)', '(day, start_hour)')) ] },
    read('The same email, typed differently', 'For PostgreSQL, `Andre@Example.com` and `andre@example.com` are two texts. For the mail server, they are usually one mailbox.\n\nAn index can be built on a **calculation**. `lower(email)` compares the small letters, and the table keeps what was typed.', `CREATE TABLE newsletter (email text NOT NULL);
CREATE UNIQUE INDEX one_per_mailbox ON newsletter (lower(email));

INSERT INTO newsletter VALUES ('teo@example.com');
INSERT INTO newsletter VALUES ('Teo@Example.com');`, { fails: true }),
    { t: 'build', q: 'Make sure that one mailbox belongs to one member, whatever the capital letters. Create the unique index `one_member_per_email` on `members`.', start: '', solution: mail, hint: '`CREATE UNIQUE INDEX name ON members (...)`, with a function around the email.', done: 'Double accounts often start with one capital letter. Not here.', checks: [
      check('The same email in capitals is refused', 'ANDRE@EXAMPLE.COM was registered a second time. Build the index on `lower(email)`.', "INSERT INTO members (name, email, plan) VALUES ('Andre V.', 'ANDRE@EXAMPLE.COM', 'Day')", swap(mail, '(lower(email))', '(email)'), '23505') ] },
    says('A discount without a room means "for all rooms". How many rows are saved?', `CREATE TABLE deals (
  plan text NOT NULL,
  room_id int,
  UNIQUE (plan, room_id)
);
INSERT INTO deals VALUES ('Team', NULL);
INSERT INTO deals VALUES ('Team', NULL);

SELECT COUNT(*) FROM deals;`, [
      ['2', 'Right. UNIQUE treats every NULL as different, because unknown is not equal to unknown. The double row gets in.'],
      ['1', 'There would be an error, not one row. And there is no error, because two NULLs do not count as equal.'],
      ['0', 'Nothing is refused here. Both rows are saved.'] ]),
    { t: 'build', q: '`NULLS NOT DISTINCT` after UNIQUE makes NULL count as a normal value (PostgreSQL 15 and newer).\n\nCreate `discounts` with `plan` (required), `room_id` (a real room, or empty for all rooms) and `percent` (required, 1 to 50). Each plan has one discount per room, and only one for "all rooms".', start: 'CREATE TABLE discounts (\n  \n);', solution: deals, hint: 'The last line is `UNIQUE NULLS NOT DISTINCT (plan, room_id)`. Leave `room_id` without NOT NULL.', done: 'On older versions, a partial index does the same: `ON discounts (plan) WHERE room_id IS NULL`.', checks: [
      check('Room discounts and one for all rooms are saved', 'We added Team for room 1, Team for all rooms and Flex for all rooms. All three should fit.', "INSERT INTO discounts (plan, room_id, percent) VALUES ('Team', 1, 20), ('Team', NULL, 10), ('Flex', NULL, 5); SELECT plan, room_id, percent FROM discounts ORDER BY percent", swap(deals, 'room_id int REFERENCES', 'room_id int NOT NULL REFERENCES')),
      check('Two discounts for all rooms are refused', 'Team has two discounts with an empty room. Add `NULLS NOT DISTINCT`.', "INSERT INTO discounts (plan, room_id, percent) VALUES ('Team', NULL, 10), ('Team', NULL, 15)", swap(deals, ' NULLS NOT DISTINCT', ''), '23505'),
      check('80 percent is refused', 'Allow only 1 to 50 with a CHECK.', "INSERT INTO discounts (plan, room_id, percent) VALUES ('Team', 1, 80)", swap(deals, ' CHECK (percent BETWEEN 1 AND 50)', ''), '23514') ] } ]) },

  { id: 'postgresql-2-11', title: 'When a parent row goes', summary: 'ON DELETE, and keys that wait', steps: chain(main.seed, [
    read('Decide what happens to the children', 'A foreign key normally blocks the delete of a row that others point at. With `ON DELETE` you choose something else:\n\n`CASCADE` deletes the children too. `SET NULL` keeps them and empties the link. Without anything, the delete is refused.', `CREATE TABLE guests (
  booking_id int NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  name text NOT NULL
);
INSERT INTO guests VALUES
  (5, 'Ivo Salas'), (5, 'Nadia Cruz'), (9, 'Paz Lim');

DELETE FROM bookings WHERE id = 5;

SELECT * FROM guests;`),
    { t: 'match', q: 'What should happen to these rows when the row they point at is deleted?', bank: ['CASCADE', 'SET NULL', 'refuse the delete'], done: 'Think about what the row is worth without its parent.', rows: [
      { label: 'The guest list of a booking', answer: 'CASCADE', why: 'Without the booking, the list means nothing. It can go too.' },
      { label: 'The paid invoices of a member', answer: 'refuse the delete', why: 'You must keep invoices for years, with the name of the buyer. The delete has to be refused.' },
      { label: 'Star ratings that a member gave', answer: 'SET NULL', why: 'The rating still counts for the average, even when nobody knows who gave it.' } ] },
    { t: 'build', q: 'Create two tables. `guests`: `id`, a required `booking_id` and a required `name`. When a booking is deleted, its guests go too.\n\n`feedback`: `id`, `member_id` and required `stars` from 1 to 5. When a member is deleted, the feedback stays without a member.', start: 'CREATE TABLE guests (\n  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  \n);\n\nCREATE TABLE feedback (\n  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  \n);', solution: kids, hint: 'ON DELETE comes right after REFERENCES. For SET NULL, the column must be allowed to be NULL.', done: 'Two tables, two different decisions, and no program has to remember them.', checks: [
      check('Guests go with their booking', 'We deleted booking 5, which had two guests. They should be gone, and the guest of booking 9 should stay. Use `ON DELETE CASCADE`.', "INSERT INTO guests (booking_id, name) VALUES (5, 'Ivo'), (5, 'Nadia'), (9, 'Paz'); DELETE FROM bookings WHERE id = 5; SELECT name FROM guests", swap(kids, ' ON DELETE CASCADE', '')),
      check('Feedback stays without a name', 'We deleted a member who gave 4 stars. The stars should stay, with an empty `member_id`. Use `ON DELETE SET NULL`.', "INSERT INTO members (id, name, email, plan) VALUES (50, 'Rhea', 'rhea@example.com', 'Day'); INSERT INTO feedback (member_id, stars) VALUES (50, 4); DELETE FROM members WHERE id = 50; SELECT member_id, stars FROM feedback", swap(kids, 'ON DELETE SET NULL', 'ON DELETE CASCADE')),
      check('Six stars are refused', 'Allow only 1 to 5 stars.', 'INSERT INTO feedback (member_id, stars) VALUES (1, 6)', swap(kids, ' CHECK (stars BETWEEN 1 AND 5)', ''), '23514'),
      check('A guest belongs to a booking', 'A guest without a booking was accepted. Add `NOT NULL` to `booking_id`.', "INSERT INTO guests (name) VALUES ('Ivo')", swap(kids, 'booking_id int NOT NULL', 'booking_id int'), '23502') ] },
    ask('Someone puts ON DELETE CASCADE on every foreign key, "so deletes never fail". What is the danger?', [
      ['One DELETE of a member can silently remove years of bookings and payments', 'Right. A cascade goes on from table to table, and the message only counts the rows of the first one.'],
      ['PostgreSQL gets slower with every CASCADE', 'Speed is not the problem. Losing data without a warning is.'],
      ['The foreign keys no longer check new rows', 'They still do. CASCADE is only about deletes.'] ]),
    read('Change a foreign key later', 'You cannot edit a constraint. You drop it and add a new one, in a single `ALTER TABLE`, so there is no moment without a rule.\n\nIf you gave it no name, PostgreSQL made one: table, column, `fkey`. This query lists the names.', `SELECT conname, pg_get_constraintdef(oid) AS rule
FROM pg_constraint
WHERE conrelid = 'bookings'::regclass AND contype = 'f'
ORDER BY conname;`),
    { t: 'build', q: 'By law, members may ask to be erased, with all their bookings. Change the key `bookings_member_id_fkey` on `bookings`, so that deleting a member also deletes the bookings.', start: 'ALTER TABLE bookings\n', solution: erase, hint: '`DROP CONSTRAINT name, ADD CONSTRAINT name FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE`.', done: 'Kenji can be erased with one line. Members with lines in `credit_log` are still protected, because that key was not changed.', checks: [
      check('An unknown member is still refused', 'A booking for member 99 was accepted. After DROP CONSTRAINT, the new key must be added.', "INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (1, 99, '2025-10-20', 9, 1)", 'ALTER TABLE bookings DROP CONSTRAINT bookings_member_id_fkey;', '23503'),
      check('Bookings go with their member', 'We deleted member 3, and it was refused. Add the key again with `ON DELETE CASCADE` at the end.', 'DELETE FROM members WHERE id = 3; SELECT COUNT(*) FROM bookings WHERE id = 10', swap(erase, ' ON DELETE CASCADE', '')) ] },
    read('Two rows that need each other', 'A team needs a lead, and a lead belongs to a team. Whichever row you insert first points at something that is not there yet.\n\n`DEFERRABLE INITIALLY DEFERRED` moves the check to the **end** of the transaction. In between, the rows may be incomplete.', `CREATE TABLE teams (id int PRIMARY KEY, lead_id int NOT NULL);
CREATE TABLE people (
  id int PRIMARY KEY,
  team_id int NOT NULL REFERENCES teams
);
ALTER TABLE teams ADD FOREIGN KEY (lead_id) REFERENCES people
  DEFERRABLE INITIALLY DEFERRED;

BEGIN;
INSERT INTO teams VALUES (1, 10);
INSERT INTO people VALUES (10, 1);
COMMIT;

SELECT * FROM teams;`),
    fix('Each hall event names a contact person, and each contact belongs to an event. This script stops at the first INSERT. Fix the constraint.', { start: `CREATE TABLE hall_events (id int PRIMARY KEY, contact_id int NOT NULL);
CREATE TABLE contacts (
  id int PRIMARY KEY,
  event_id int NOT NULL REFERENCES hall_events
);
ALTER TABLE hall_events
  ADD FOREIGN KEY (contact_id) REFERENCES contacts;

BEGIN;
INSERT INTO hall_events VALUES (1, 5);
INSERT INTO contacts VALUES (5, 1);
COMMIT;

SELECT id, contact_id FROM hall_events;`, solution: `CREATE TABLE hall_events (id int PRIMARY KEY, contact_id int NOT NULL);
CREATE TABLE contacts (
  id int PRIMARY KEY,
  event_id int NOT NULL REFERENCES hall_events
);
ALTER TABLE hall_events
  ADD FOREIGN KEY (contact_id) REFERENCES contacts
  DEFERRABLE INITIALLY DEFERRED;

BEGIN;
INSERT INTO hall_events VALUES (1, 5);
INSERT INTO contacts VALUES (5, 1);
COMMIT;

SELECT id, contact_id FROM hall_events;`, hint: 'Three words at the end of the foreign key.', done: 'If the contact were missing at the end, the COMMIT itself would fail. The rule is late, but not weaker.', must: [{ has: /initially deferred/i, why: 'The rows are saved, but the rule was weakened or removed. Keep the foreign key, and let it wait with `DEFERRABLE INITIALLY DEFERRED`.' }], mistakes: [
      [/deferrable ?;/i, '`DEFERRABLE` alone only allows waiting. It still checks at once, until you add `INITIALLY DEFERRED`.', 'CREATE TABLE hall_events (id int PRIMARY KEY, contact_id int NOT NULL); CREATE TABLE contacts (id int PRIMARY KEY, event_id int NOT NULL REFERENCES hall_events); ALTER TABLE hall_events ADD FOREIGN KEY (contact_id) REFERENCES contacts DEFERRABLE; BEGIN; INSERT INTO hall_events VALUES (1, 5); INSERT INTO contacts VALUES (5, 1); COMMIT; SELECT id, contact_id FROM hall_events;'] ] }) ]) },

  { id: 'postgresql-2-12', title: 'Types of your own', summary: 'ENUM, DOMAIN and generated columns', steps: chain(main.seed, [
    read('A list of allowed words', 'An **enum** is a type with a fixed list of words. A typing mistake is refused in every table that uses it.\n\nHere the word has a typo, `confimed`.', `CREATE TYPE tour_status AS ENUM ('asked', 'confirmed', 'done');

CREATE TABLE tours (
  visitor text NOT NULL,
  status tour_status NOT NULL DEFAULT 'asked'
);

INSERT INTO tours VALUES ('Olga Perez', 'confimed');`, { fails: true }),
    says('Text sorts by letter. What does an enum sort by?', `CREATE TYPE priority AS ENUM ('low', 'normal', 'urgent');
CREATE TABLE tasks (title text, level priority);
INSERT INTO tasks VALUES
  ('Fix the door', 'urgent'),
  ('Buy tea', 'low'),
  ('Order chairs', 'normal');

SELECT title FROM tasks ORDER BY level DESC LIMIT 1;`, [
      ['Fix the door', 'Right. An enum sorts in the order of its list, so `urgent` is the highest.'],
      ['Order chairs', 'By letter, `normal` is between `low` and `urgent`. And DESC takes the last word of the list.'],
      ['Buy tea', '`low` comes first in the list, so with DESC it is last.'] ]),
    ask('The office wants to add and rename its own room types every few weeks. Enum, or a small table with a foreign key?', [
      ['A small table', 'Right. Rows can be added, renamed and removed by anyone with a form. An enum needs a developer, and a word can never be removed from it.'],
      ['An enum', 'Enums fit lists that hardly ever change, such as the status of a booking. You can add a word, but not take one away.'],
      ['A text column without a rule', 'Then the same type is soon written in four different ways.'] ]),
    read('A type with a rule inside', 'A **domain** is an existing type plus a CHECK. Write the rule once, and use it in many tables. `VALUE` stands for the value being tested.\n\n`~` compares with a pattern: `^` is the start and `$` the end, `[A-F]` is one letter from A to F, and `[0-9]{2}` is exactly two digits.', `CREATE DOMAIN locker_code AS text
  CHECK (VALUE ~ '^[A-F]-[0-9]{2}$');

SELECT 'B-07'::locker_code AS code;`),
    ask('Which text passes the pattern `^[A-F]-[0-9]{2}$`?', [
      ['`C-14`', 'Right. One letter from A to F, a dash, and two digits.'],
      ['`C-4`', '`{2}` asks for exactly two digits, so it must be C-04.'],
      ['`c-14`', '`[A-F]` means capital letters. A small one does not fit.'],
      ['`Locker C-14`', '`^` says that the letter must be right at the start.'] ]),
    { t: 'build', q: 'Create the domain `locker_code` (one capital letter from A to F, a dash, two digits) and the enum `locker_size` with `small`, `medium` and `large`, in this order.\n\nThen create the table `lockers`: `code` is a `locker_code` and the key, `size` is a `locker_size`, and `monthly_fee` has 2 decimals and is more than 0. All are required.', start: 'CREATE DOMAIN locker_code AS text\n  \n\nCREATE TYPE locker_size AS ENUM\n  \n\nCREATE TABLE lockers (\n  \n);', solution: lockers, hint: 'Your own types are used like any other: `code locker_code PRIMARY KEY`.', done: 'The column types now say what the values mean.', checks: [
      check('A good locker is saved', 'We added the locker `B-07`, size medium, for 150.50. Check the names of the three columns.', "INSERT INTO lockers (code, size, monthly_fee) VALUES ('B-07', 'medium', 150.50); SELECT code, size, monthly_fee FROM lockers", swap(lockers, 'numeric(8,2)', 'int')),
      check('Codes in another shape are refused', 'The code `Locker 7` was accepted. The domain needs a CHECK with the pattern.', "INSERT INTO lockers (code, size, monthly_fee) VALUES ('Locker 7', 'small', 100)", swap(lockers, "\n  CHECK (VALUE ~ '^[A-F]-[0-9]{2}$')", ''), '23514'),
      check('A longer code is refused too', 'The code `B-071` was accepted. End the pattern with `$`, so nothing may follow.', "INSERT INTO lockers (code, size, monthly_fee) VALUES ('B-071', 'small', 100)", swap(lockers, "{2}$'", "{2}'"), '23514'),
      check('Unknown sizes are refused', 'The size `huge` was accepted. The column must have the type `locker_size`.', "INSERT INTO lockers (code, size, monthly_fee) VALUES ('B-07', 'huge', 100)", swap(lockers, 'size locker_size', 'size text'), '22P02'),
      check('Large is more than small', 'The sizes should sort from small to large. Keep the order of the list.', "INSERT INTO lockers (code, size, monthly_fee) VALUES ('A-01', 'large', 90), ('A-02', 'small', 90), ('A-03', 'medium', 90); SELECT code FROM lockers ORDER BY size", swap(lockers, "'small', 'medium', 'large'", "'large', 'medium', 'small'")) ] },
    read('A column that works itself out', 'A **generated** column is calculated from other columns of the same row. It is always right, because nobody can write to it.\n\nIt cannot look into other rows or tables, and it cannot use the current date. For such things, use a view.', `CREATE TABLE desk_sales (
  item text NOT NULL,
  pieces int NOT NULL,
  price numeric(8,2) NOT NULL,
  total numeric(10,2) GENERATED ALWAYS AS (pieces * price) STORED
);
INSERT INTO desk_sales (item, pieces, price) VALUES ('Coffee', 3, 85);
UPDATE desk_sales SET pieces = 4;

SELECT * FROM desk_sales;`),
    { t: 'build', q: 'Create `invoices` with an `id` that counts by itself, `member_id` (a real member), `hours` (a whole number), `rate` and `discount` (2 decimals, discount is 0 by default). All are required.\n\nThe column `total`, with 2 decimals, is always hours times rate minus discount.', start: 'CREATE TABLE invoices (\n  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  \n);', solution: invoices, hint: '`total numeric(10,2) GENERATED ALWAYS AS (...) STORED`.', done: 'A total that disagrees with its own row cannot exist any more.', checks: [
      check('The total is right', 'We added 3 hours at 120.50 with a discount of 20, and one without a discount. The totals should be 341.50 and 361.50.', 'INSERT INTO invoices (member_id, hours, rate, discount) VALUES (1, 3, 120.50, 20); INSERT INTO invoices (member_id, hours, rate) VALUES (2, 3, 120.50); SELECT id, member_id, total FROM invoices ORDER BY id', swap(invoices, 'hours * rate - discount', 'hours * rate')),
      check('The total follows a change', 'We changed the hours, and `total` stayed the same. It must be GENERATED ALWAYS, not a normal column.', 'INSERT INTO invoices (member_id, hours, rate) VALUES (1, 3, 100); UPDATE invoices SET hours = 5; SELECT total FROM invoices', `${swap(invoices, 'total numeric(10,2) GENERATED ALWAYS AS (hours * rate - discount) STORED', 'total numeric(10,2)')}
CREATE FUNCTION fill() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.total := NEW.hours * NEW.rate - NEW.discount; RETURN NEW; END; $$;
CREATE TRIGGER fill BEFORE INSERT ON invoices FOR EACH ROW EXECUTE FUNCTION fill();`),
      check('Nobody can write a total', 'We wrote a total of 1 by hand, and it was accepted. Use GENERATED ALWAYS AS (...) STORED.', 'INSERT INTO invoices (member_id, hours, rate, total) VALUES (1, 3, 100, 1)', `${swap(invoices, 'total numeric(10,2) GENERATED ALWAYS AS (hours * rate - discount) STORED', 'total numeric(10,2)')}
CREATE FUNCTION fill() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.total := NEW.hours * NEW.rate - NEW.discount; RETURN NEW; END; $$;
CREATE TRIGGER fill BEFORE INSERT OR UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION fill();`, '428C9') ] } ]) },

  { id: 'postgresql-2-13', title: 'No overlaps', summary: 'Ranges and exclusion constraints', steps: chain(main.seed, [
    read('From 9 to 12 meets from 10 to 11', 'Your unique index stops two bookings with the same start. But a booking from 9 to 12 and one from 10 to 11 start at different hours, and still clash.\n\nA **range** holds a start and an end in one value. `&&` asks: do they overlap? The end is not part of the range, so 9 to 12 and 12 to 14 fit together.', `SELECT
  int4range(9, 12) && int4range(10, 11) AS clash,
  int4range(9, 12) && int4range(12, 14) AS back_to_back;`),
    says('Two teams want the hall. Do their dates overlap?', `SELECT daterange('2025-11-03', '2025-11-06')
    && daterange('2025-11-05', '2025-11-08');`, [
      ['true', 'Right. The first one still has the hall on 5 November, when the second one starts.'],
      ['false', 'The first range includes the 3rd, 4th and 5th. The second one starts on the 5th.'],
      ['2025-11-05', '`&&` answers with true or false. The shared part would be `*` instead of `&&`.'] ]),
    write('Someone asks for the Narra room (`room_id` **1**) on `2025-10-07` from **10 to 12**. Show the `id` of every booking that is in the way. Cancelled bookings are not in the way.', { solution: `SELECT id
FROM bookings
WHERE room_id = 1
  AND day = '2025-10-07'
  AND status <> 'cancelled'
  AND int4range(start_hour, start_hour + hours) && int4range(10, 12);`, hint: 'The range of a booking goes from `start_hour` to `start_hour + hours`.', done: 'Booking 9 runs from 9 to 11, so the last hour of it is in the way.', must: [{ has: /&&|start_hour \+ hours|hours \+ start_hour/i, why: 'You found it by hand. Compare the ranges with `&&`, so the query works for any booking.' }], mistakes: [
      [/start_hour (between|>=|=) ?10/i, 'Booking 9 starts at 9, before the wish begins, and still runs into it. Comparing only the start misses it. Use `int4range` and `&&`.', "SELECT id FROM bookings WHERE room_id = 1 AND day = '2025-10-07' AND start_hour BETWEEN 10 AND 12;"],
      [/int4range ?\(start_hour, hours\)/i, 'A range goes from start to end, not from start to length. The end is `start_hour + hours`.', "SELECT id FROM bookings WHERE room_id = 1 AND day = '2025-10-07' AND int4range(start_hour, hours) && int4range(10, 12);"] ] }),
    read('A rule against overlaps', 'An **exclusion constraint** compares each new row with all others. `EXCLUDE USING gist (during WITH &&)` means: no two rows may have a `during` that overlaps.\n\n`gist` is the kind of index that can search ranges. There is no gap for two people booking at the same moment.', `CREATE TABLE terrace (
  title text NOT NULL,
  during daterange NOT NULL,
  EXCLUDE USING gist (during WITH &&)
);

INSERT INTO terrace VALUES ('Book fair', '[2025-11-03,2025-11-06)');
INSERT INTO terrace VALUES ('Film night', '[2025-11-05,2025-11-08)');`, { fails: true }),
    ask('In `[2025-11-03,2025-11-06)`, what do the two different brackets mean?', [
      ['`[` includes the 3rd, and `)` leaves out the 6th', 'Right. Three days: the 3rd, 4th and 5th. With `]` at the end, the 6th would belong to it too.'],
      ['Both days are included', 'A square bracket includes its day, a round one does not.'],
      ['It is a typing mistake', 'It is the usual way to write a range. Leaving out the end lets two ranges meet without touching.'] ]),
    { t: 'build', q: 'The event hall can hold one event at a time. Create `hall_bookings` with an `id` that counts by itself, a required `title`, a required `during` (a `daterange`), and a required `cancelled` that is false by default.\n\nTwo events may not overlap, but cancelled ones do not count.', start: 'CREATE TABLE hall_bookings (\n  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  \n);', solution: hall, hint: 'The exclusion constraint may end with a condition in brackets, like a partial index: `WHERE (NOT cancelled)`.', done: 'No program has to check the calendar first. The table does it, for everyone.', checks: [
      check('Two events in a row are fine', 'One event ends on the 6th, and the next starts on that day. Both should be saved, with `cancelled` false.', "INSERT INTO hall_bookings (title, during) VALUES ('Book fair', '[2025-11-03,2025-11-06)'), ('Film week', '[2025-11-06,2025-11-10)'); SELECT id, title, during, cancelled FROM hall_bookings ORDER BY id", swap(hall, ' DEFAULT false', '')),
      check('An overlap is refused', 'Two events share 5 November. Add `EXCLUDE USING gist (during WITH &&)`.', "INSERT INTO hall_bookings (title, during) VALUES ('Book fair', '[2025-11-03,2025-11-06)'), ('Film week', '[2025-11-05,2025-11-10)')", swap(hall, ',\n  EXCLUDE USING gist (during WITH &&) WHERE (NOT cancelled)', ''), '23P01'),
      check('Cancelled events do not block', 'The first event was cancelled, but its days are still blocked. Add a WHERE to the constraint.', "INSERT INTO hall_bookings (title, during, cancelled) VALUES ('Book fair', '[2025-11-03,2025-11-06)', true); INSERT INTO hall_bookings (title, during) VALUES ('Film week', '[2025-11-05,2025-11-10)'); SELECT COUNT(*) FROM hall_bookings", swap(hall, ' WHERE (NOT cancelled)', '')) ] },
    ask('The hall is one place. For **many** rooms, the rule must say: same room **and** overlapping hours. How is that written?', [
      ['`EXCLUDE USING gist (room_id WITH =, during WITH &&)`', 'Right. A row is refused only if every part matches. On a real server, first run `CREATE EXTENSION btree_gist`, which teaches the index to compare numbers. The practice engine does not include it.'],
      ['`UNIQUE (room_id, during)`', 'UNIQUE refuses only two identical ranges. 9 to 12 and 10 to 11 are different, so both get in.'],
      ['`EXCLUDE USING gist (during WITH &&)`', 'Then a booking of one room would block all others at that time.'] ]) ]) },

  { id: 'postgresql-2-14', title: 'Changing a live table', summary: 'New rules for old data', steps: chain(main.seed, [
    read('The table is not empty', 'In a tutorial, tables are empty. At work, they hold data, and people use them right now.\n\nA new column that is NOT NULL needs a value for every old row. PostgreSQL has none, so it refuses.', 'ALTER TABLE members ADD COLUMN phone text NOT NULL;', { fails: true }),
    ask('Every member gets a new required column `newsletter`, and for all old members the answer is `false`. What is the shortest way?', [
      ['`ADD COLUMN newsletter boolean NOT NULL DEFAULT false`', 'Right. Old rows get the default. PostgreSQL only remembers it, so this is quick even with millions of rows.'],
      ['`ADD COLUMN newsletter boolean NOT NULL`', 'Without a default, the old rows have no value, and the command is refused.'],
      ['`ADD COLUMN newsletter boolean`', 'It works, but the old members get NULL, and new rows may leave it empty too.'] ]),
    order('Old rows need **different** values? Then do it in three steps. Every room gets a floor: the Rooftop is on 3, all others on 1.', 'Add it empty, fill it, then make it required.', [
      ['ALTER TABLE rooms ADD COLUMN floor int;', 'First the column, still empty and not required.'],
      ['UPDATE rooms SET floor = 1;', 'Then a value for each old row. Start with the one that fits most of them.'],
      ["UPDATE rooms SET floor = 3 WHERE name = 'Rooftop';", 'Then correct the exception. The other way round, the 3 would be overwritten.'],
      ['ALTER TABLE rooms ALTER COLUMN floor SET NOT NULL;', 'Now no row is empty, so it can become required.'],
      ['SELECT name, floor FROM rooms ORDER BY id;', 'Look at the result last.'] ]),
    { t: 'build', q: 'When the price of a room changes, old bookings must keep what they cost. Add the column `cost` (a whole number) to `bookings`. Fill it for the old rows with `hours` times the `credits_per_hour` of the room, and make it required.', start: 'ALTER TABLE bookings ', solution: cost, hint: 'Add the column, then `UPDATE ... FROM rooms`, then `ALTER COLUMN cost SET NOT NULL`.', done: 'Prices from the past belong in the row itself. A join would always show today\'s price.', checks: [
      check('Old bookings have the right cost', 'Booking 1 is 3 hours in Narra for 2 credits an hour, so it cost 6. Connect each booking to its own room.', 'SELECT id, cost FROM bookings ORDER BY id', swap(cost, '\nWHERE r.id = b.room_id', '')),
      check('A booking without a cost is refused', 'A new booking was saved without a `cost`. Finish with `SET NOT NULL`.', "INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (1, 7, '2025-10-20', 9, 1)", swap(cost, '\n\nALTER TABLE bookings ALTER COLUMN cost SET NOT NULL;', ''), '23502') ] },
    read('A rule that old rows break', 'An old import left a mistake in `members`: Kenji has -2 credits. A new CHECK looks at all rows first, finds it, and is refused.\n\n`NOT VALID` adds the rule for new and changed rows only. The old ones are looked at later, when you have cleaned up. On a big table this also avoids a long lock while people work.', `UPDATE members SET credits = -2 WHERE id = 3;

ALTER TABLE members
  ADD CONSTRAINT credits_not_negative CHECK (credits >= 0);`, { fails: true }),
    { t: 'build', given: 'UPDATE members SET credits = -2 WHERE id = 3;', q: 'The mistake is in your table now. Add the rule `credits_not_negative` to `members` (credits are 0 or more), so that it counts from now on and does not trip over old rows.', start: 'ALTER TABLE members\n', solution: later, hint: '`ADD CONSTRAINT name CHECK (...)`, and two words at the end.', done: 'The hole is closed. No new mistake can get in while you clean up.', checks: [
      check('A new negative balance is refused', 'We set the balance of member 1 to -5, and it was accepted. Add a CHECK for `credits >= 0`.', 'UPDATE members SET credits = -5 WHERE id = 1', 'SELECT 1;', '23514'),
      check('The rule has its name', 'Call the constraint `credits_not_negative`. In an error message, a good name explains itself.', "SELECT COUNT(*) FROM pg_constraint WHERE conname = 'credits_not_negative'", later.replace('CONSTRAINT credits_not_negative', '').replace('ADD \n  CHECK', 'ADD CHECK')) ] },
    { t: 'build', q: 'Now clean up. Set negative balances to 0, then let PostgreSQL check the old rows: `ALTER TABLE ... VALIDATE CONSTRAINT ...`.', start: '', solution: now, hint: 'First an UPDATE with a WHERE, then the ALTER TABLE.', done: 'The rule is now proven for every row. NOT VALID, clean up, VALIDATE: that is how it is done on a live system.', checks: [
      check('Kenji has 0 credits', 'Set `credits` to 0 where it is negative.', 'SELECT credits FROM members WHERE id = 3', 'SELECT 1;'),
      check('Nobody else changed', 'Other balances changed too. Limit the UPDATE to negative values.', 'SELECT id, credits FROM members WHERE id <> 3 ORDER BY id', now.replace(' WHERE credits < 0', '')),
      check('The rule is validated', 'PostgreSQL still marks the rule as not checked. Run `ALTER TABLE members VALIDATE CONSTRAINT credits_not_negative`.', "SELECT convalidated FROM pg_constraint WHERE conname = 'credits_not_negative'", 'UPDATE members SET credits = 0 WHERE credits < 0;') ] },
    fix('Someone stored the parking floor as text. This should turn the column into a number, but it is refused. Fix the ALTER TABLE.', { start: `CREATE TABLE parking (spot text PRIMARY KEY, floor text NOT NULL);
INSERT INTO parking VALUES ('P1', '1'), ('P2', '1'), ('P3', '2');

ALTER TABLE parking ALTER COLUMN floor TYPE int;

SELECT SUM(floor) AS total FROM parking;`, solution: `CREATE TABLE parking (spot text PRIMARY KEY, floor text NOT NULL);
INSERT INTO parking VALUES ('P1', '1'), ('P2', '1'), ('P3', '2');

ALTER TABLE parking ALTER COLUMN floor TYPE int USING floor::int;

SELECT SUM(floor) AS total FROM parking;`, hint: 'PostgreSQL wants to know how to convert the old values. Add `USING` and the conversion with `::`.', done: 'A type change usually rewrites the whole table and blocks it meanwhile. On a big one, do it at a quiet hour.', must: [{ has: /using/i, why: 'The sum is right, but the column is still text. Change its type with USING.' }] }),
    ask('The website reads the column `credits`. You rename it to `balance` in the database, and update the website an hour later. What happens in that hour?', [
      ['The website shows errors', 'Right. The old program asks for a column that is gone. Add the new column first, fill both for a while, switch the program, and remove the old one last.'],
      ['PostgreSQL accepts both names', 'It only keeps the new one. Queries with the old name fail at once.'],
      ['The website sees NULL', 'A missing column is an error, not an empty value.'] ]) ]) },
] }
