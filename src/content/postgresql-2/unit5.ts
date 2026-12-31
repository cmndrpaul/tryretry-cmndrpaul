import { chain } from '../chain.ts'
import { ask, check, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { main, swap, week } from './data.ts'

const tidy = `CREATE FUNCTION tidy_member() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.name := trim(NEW.name);
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END;
$$;

CREATE TRIGGER tidy_member
BEFORE INSERT OR UPDATE ON members
FOR EACH ROW EXECUTE FUNCTION tidy_member();`
const touch = `ALTER TABLE rooms
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT '2025-01-01';

CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_updated_at
BEFORE UPDATE ON rooms
FOR EACH ROW EXECUTE FUNCTION set_updated_at();`
const priceTable = `CREATE TABLE price_history (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id int NOT NULL REFERENCES rooms (id),
  old_price int NOT NULL,
  new_price int NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);`
const price = `CREATE FUNCTION log_price() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO price_history (room_id, old_price, new_price)
  VALUES (NEW.id, OLD.credits_per_hour, NEW.credits_per_hour);
  RETURN NEW;
END;
$$;

CREATE TRIGGER log_price
AFTER UPDATE ON rooms
FOR EACH ROW
WHEN (OLD.credits_per_hour IS DISTINCT FROM NEW.credits_per_hour)
EXECUTE FUNCTION log_price();`
const apply = `ALTER TABLE members
  ADD CONSTRAINT credits_not_negative CHECK (credits >= 0);

CREATE FUNCTION apply_credit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE members SET credits = credits + NEW.change
  WHERE id = NEW.member_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER apply_credit
AFTER INSERT ON credit_log
FOR EACH ROW EXECUTE FUNCTION apply_credit();`
const keep = `CREATE FUNCTION keep_log() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The log cannot be changed. Add a new line instead'
    USING ERRCODE = 'LG001';
END;
$$;

CREATE TRIGGER keep_log
BEFORE UPDATE OR DELETE ON credit_log
FOR EACH ROW EXECUTE FUNCTION keep_log();`
const desk = `CREATE ROLE front_desk;

GRANT SELECT ON rooms, bookings TO front_desk;
GRANT INSERT ON bookings TO front_desk;
GRANT SELECT (id, name, plan) ON members TO front_desk;`
const topUp = `CREATE FUNCTION top_up(p_member int, p_amount int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_new int;
BEGIN
  IF p_amount NOT IN (10, 20, 50) THEN
    RAISE EXCEPTION 'Top-ups are 10, 20 or 50 credits'
      USING ERRCODE = 'TP001';
  END IF;
  UPDATE members SET credits = credits + p_amount
  WHERE id = p_member RETURNING credits INTO v_new;
  RETURN v_new;
END;
$$;`
const definer = `ALTER FUNCTION top_up(int, int) SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION top_up(int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION top_up(int, int) TO front_desk;`

const wait = `CREATE TABLE waitlist (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id int NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  room_id int NOT NULL REFERENCES rooms (id),
  day date NOT NULL,
  served boolean NOT NULL DEFAULT false
);

CREATE UNIQUE INDEX waits_once ON waitlist (member_id, room_id, day)
WHERE NOT served;`
const cancel = `CREATE FUNCTION cancel_booking(p_booking int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_booking bookings;
  v_refund int;
BEGIN
  SELECT * INTO v_booking FROM bookings WHERE id = p_booking FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'There is no booking %', p_booking
      USING ERRCODE = 'BK404';
  END IF;
  IF v_booking.status <> 'booked' THEN
    RAISE EXCEPTION 'Booking % is already %', p_booking, v_booking.status
      USING ERRCODE = 'BK409';
  END IF;

  SELECT v_booking.hours * credits_per_hour INTO v_refund
  FROM rooms WHERE id = v_booking.room_id;

  UPDATE bookings SET status = 'cancelled' WHERE id = p_booking;
  UPDATE members SET credits = credits + v_refund
  WHERE id = v_booking.member_id;
  INSERT INTO credit_log (member_id, change, reason)
  VALUES (v_booking.member_id, v_refund, 'Refund ' || p_booking);

  RETURN v_refund;
END;
$$;`
const historyTable = `CREATE TABLE booking_history (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id int NOT NULL,
  old_status text,
  new_status text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);`
const history = `CREATE FUNCTION log_status() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO booking_history (booking_id, old_status, new_status)
  VALUES (NEW.id, OLD.status, NEW.status);
  RETURN NEW;
END;
$$;

CREATE TRIGGER log_status
AFTER UPDATE ON bookings
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION log_status();`
const quiet = (on: string, where: string) => `-- The Focus Booth: one booking is cancelled, one is not
INSERT INTO bookings (room_id, member_id, day, start_hour, hours, status)
VALUES (4, 7, '2025-10-08', 9, 1, 'cancelled');

CREATE FUNCTION quiet_rooms(p_day date) RETURNS TABLE (room text)
LANGUAGE sql STABLE AS $$
  SELECT DISTINCT r.name
  FROM rooms r
  LEFT JOIN bookings b ON b.room_id = r.id AND b.day = p_day${on}
  WHERE r.open AND ${where};
$$;

SELECT room FROM quiet_rooms('2025-10-08') ORDER BY room;`

export const unit5: Unit = { title: 'Triggers and access', lessons: [
  { id: 'postgresql-2-19', title: 'Before the row is saved', summary: 'BEFORE triggers: clean and stamp', steps: chain(main.seed, [
    read('A function that the table calls', 'A **trigger** runs a function by itself when rows change. Nobody has to remember it, and no program can skip it.\n\nIt has two parts: a function that `RETURNS trigger`, and `CREATE TRIGGER`, which ties it to a table. `NEW` is the row on its way in. A BEFORE trigger may still change it, and hands it on with `RETURN NEW`.', `CREATE FUNCTION tidy_room() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.name := trim(NEW.name);
  RETURN NEW;
END;
$$;

CREATE TRIGGER tidy_room
BEFORE INSERT OR UPDATE ON rooms
FOR EACH ROW EXECUTE FUNCTION tidy_room();

INSERT INTO rooms (name, seats, credits_per_hour)
VALUES ('   Acacia  ', 6, 2)
RETURNING name, seats;`),
    ask('In an UPDATE trigger, what are `OLD` and `NEW`?', [
      ['The row before the change, and the row after it', 'Right. An INSERT has only NEW, and a DELETE has only OLD.'],
      ['The first and the last row of the table', 'With FOR EACH ROW, the function sees one row at a time: the one that is changing.'],
      ['Two copies of the whole table', 'They are single rows, with columns such as `NEW.name`.'] ]),
    { t: 'build', q: 'People type emails with spaces and capital letters. Create the function `tidy_member()` and a trigger with the same name on `members`.\n\nBefore each INSERT **and** UPDATE, it removes the spaces around `name` and `email`, and puts the email into small letters.', start: 'CREATE FUNCTION tidy_member() RETURNS trigger\nLANGUAGE plpgsql AS $$\nBEGIN\n  \nEND;\n$$;\n\nCREATE TRIGGER tidy_member\n', solution: tidy, hint: '`NEW.email := lower(trim(NEW.email));` and in the end `RETURN NEW;`.', done: 'The website, the phone app and a manual import now all store clean emails.', checks: [
      check('A new member is cleaned', 'We added " Rhea Sales " with "  Rhea@Example.COM ". Both should arrive without spaces, and the email in small letters.', "INSERT INTO members (name, email, plan) VALUES (' Rhea Sales ', '  Rhea@Example.COM ', 'Day'); SELECT name, email FROM members WHERE id = 8", swap(tidy, 'lower(trim(NEW.email))', 'trim(NEW.email)')),
      check('A changed email is cleaned too', 'The trigger runs for new members, but not for changes. Write `BEFORE INSERT OR UPDATE`.', "UPDATE members SET email = ' TEO@example.com' WHERE id = 7; SELECT email FROM members WHERE id = 7", swap(tidy, 'BEFORE INSERT OR UPDATE', 'BEFORE INSERT')) ] },
    says('This BEFORE trigger returns NULL by mistake. The table has 5 rooms. What is counted?', `CREATE FUNCTION check_room() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RETURN NULL;
END;
$$;
CREATE TRIGGER check_room BEFORE INSERT ON rooms
FOR EACH ROW EXECUTE FUNCTION check_room();

INSERT INTO rooms (name, seats, credits_per_hour)
VALUES ('Acacia', 6, 2);

SELECT COUNT(*) FROM rooms;`, [
      ['5', 'Right. In a BEFORE trigger, NULL means "skip this row". The INSERT reports success with 0 rows, and nobody sees an error.'],
      ['6', 'The row never arrives, because the trigger did not hand it on.'],
      ['An error', 'Leaving out RETURN completely is an error. Returning NULL is allowed, and quietly drops the row.'] ]),
    gap('The office wants to know when a member was last changed.', `ALTER TABLE members ADD COLUMN updated_at timestamptz;

CREATE FUNCTION stamp() RETURNS ___
LANGUAGE plpgsql AS $$
BEGIN
  ___.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER stamp
___ UPDATE ON members
FOR EACH ROW EXECUTE FUNCTION stamp();

UPDATE members SET credits = 5 WHERE id = 3;
SELECT updated_at IS NOT NULL FROM members WHERE id = 3;`, '`timestamptz` is a date with a time and a time zone, and `now()` is this moment.', [
      [['trigger', 'A function for a trigger always says this.'], ['void', 'Void means "returns nothing". A trigger function returns a row.'], ['timestamptz', 'It sets a time, but what it returns is the row.']],
      [['NEW', 'The row that is about to be saved.'], ['OLD', 'Changes to the old row have no effect.'], ['members', 'You change the row on its way, not the table.']],
      [['BEFORE', 'The row can still be changed.'], ['AFTER', 'Then the row is already saved, and changing NEW does nothing.'], ['DURING', 'There is only BEFORE, AFTER and INSTEAD OF.']] ]),
    { t: 'build', q: 'Do the same for `rooms`. Add a required column `updated_at` (`timestamptz`) with the default `2025-01-01`. Then a function and a trigger, both called `set_updated_at`, put the current time into it on every UPDATE.', start: '', solution: touch, hint: 'Three parts: ALTER TABLE, CREATE FUNCTION, CREATE TRIGGER. Check the word before UPDATE.', done: 'Nearly every serious database has this small trigger. The time is right even when a program tries to write another one.', checks: [
      check('A change sets the time', 'We changed the seats of a room, and `updated_at` stayed the same. An AFTER trigger is too late to change the row, so use BEFORE UPDATE.', "UPDATE rooms SET seats = 5 WHERE id = 1; SELECT updated_at > '2025-06-01' FROM rooms WHERE id = 1", swap(touch, 'BEFORE UPDATE', 'AFTER UPDATE')),
      check('Rooms that did not change keep their time', 'Only the changed room should get a new time. The others keep `2025-01-01`.', "UPDATE rooms SET seats = 5 WHERE id = 1; SELECT COUNT(*) FROM rooms WHERE updated_at < '2025-06-01'", swap(touch, "DEFAULT '2025-01-01'", 'DEFAULT now()')) ] },
    fix('This trigger should turn the names of new rooms into capital letters. It runs without an error and changes nothing. Fix it.', { start: `CREATE FUNCTION loud_name() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.name := upper(NEW.name);
  RETURN NEW;
END;
$$;
CREATE TRIGGER loud_name AFTER INSERT ON rooms
FOR EACH ROW EXECUTE FUNCTION loud_name();

INSERT INTO rooms (name, seats, credits_per_hour)
VALUES ('Acacia', 6, 2);

SELECT name FROM rooms WHERE id = 6;`, solution: `CREATE FUNCTION loud_name() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.name := upper(NEW.name);
  RETURN NEW;
END;
$$;
CREATE TRIGGER loud_name BEFORE INSERT ON rooms
FOR EACH ROW EXECUTE FUNCTION loud_name();

INSERT INTO rooms (name, seats, credits_per_hour)
VALUES ('Acacia', 6, 2);

SELECT name FROM rooms WHERE id = 6;`, hint: 'Is the row still on its way when the function runs?', done: 'BEFORE to change the row itself. AFTER to do something else because of it, which is the next lesson.', must: [{ has: /create trigger/i, why: 'The name is right, but only for this one row. Let the trigger do it for every new room.' }] }) ]) },

  { id: 'postgresql-2-20', title: 'After the row is saved', summary: 'AFTER triggers: history and totals', steps: chain(main.seed, [
    read('A history that writes itself', 'An AFTER trigger runs when the row is stored. It is the place to write into **other** tables, for example a history: who changed what, and when.\n\n`WHEN` decides whether the trigger runs at all. `IS DISTINCT FROM` means "is different", and also works with NULL, where `<>` does not.', `CREATE TABLE plan_history (member_id int, old_plan text, new_plan text);

CREATE FUNCTION log_plan() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO plan_history VALUES (NEW.id, OLD.plan, NEW.plan);
  RETURN NEW;
END;
$$;
CREATE TRIGGER log_plan AFTER UPDATE ON members
FOR EACH ROW WHEN (OLD.plan IS DISTINCT FROM NEW.plan)
EXECUTE FUNCTION log_plan();

UPDATE members SET plan = 'Flex' WHERE plan = 'Day';
SELECT * FROM plan_history;`),
    says('A phone number was empty and is now filled in. Which test notices the change?', `SELECT
  (NULL <> '0900 555 0119') AS with_sign,
  (NULL IS DISTINCT FROM '0900 555 0119') AS with_words;`, [
      ['NULL | true', 'Right. With `<>`, the answer is unknown, so a WHEN would skip the row, and the first phone number would never be logged.'],
      ['true | true', 'Any comparison with NULL using `<>` is unknown, so the first one is NULL.'],
      ['false | true', 'The first one is not false but unknown. For a WHEN, both mean: do not run.'] ]),
    { t: 'build', given: priceTable, q: 'We created the table `price_history` for you, with `room_id`, `old_price`, `new_price` and `changed_at`, which fills itself.\n\nCreate the function and trigger `log_price` on `rooms`. When `credits_per_hour` changes, it writes one line. Other changes, such as the seats, write nothing.', start: 'CREATE FUNCTION log_price() RETURNS trigger\nLANGUAGE plpgsql AS $$\nBEGIN\n  \n  RETURN NEW;\nEND;\n$$;\n\nCREATE TRIGGER log_price\n', solution: price, hint: 'INSERT with `NEW.id`, `OLD.credits_per_hour` and `NEW.credits_per_hour`. The trigger needs AFTER UPDATE and a WHEN.', done: '"Who changed the price, and when?" now has an answer.', checks: [
      check('A new price is written down', 'Narra went from 2 to 3 credits. The history should have one line with room 1, 2 and 3.', 'UPDATE rooms SET credits_per_hour = 3 WHERE id = 1; SELECT room_id, old_price, new_price FROM price_history', swap(price, 'OLD.credits_per_hour, NEW.credits_per_hour);', 'NEW.credits_per_hour, NEW.credits_per_hour);')),
      check('Each changed room gets its own line', 'One UPDATE changed all five rooms. There should be five lines. Use FOR EACH ROW.', 'UPDATE rooms SET credits_per_hour = credits_per_hour + 1; SELECT room_id, old_price, new_price FROM price_history ORDER BY room_id', swap(price, 'WHEN (OLD.credits_per_hour IS DISTINCT FROM NEW.credits_per_hour)', 'WHEN (OLD.credits_per_hour = 2)')),
      check('Other changes write nothing', 'We changed only the seats, and a line appeared. Compare the old and the new price in WHEN.', 'UPDATE rooms SET seats = 6 WHERE id = 1; UPDATE rooms SET credits_per_hour = 2 WHERE id = 1; SELECT COUNT(*) FROM price_history', swap(price, 'WHEN (OLD.credits_per_hour IS DISTINCT FROM NEW.credits_per_hour)\n', '')) ] },
    read('One place to write', 'Until now, two changes belonged together: the balance and the log. A trigger can take care of the second one. Programs only write into `credit_log`, and the balance follows.\n\nIf the trigger fails, the INSERT that started it is undone as well. So a CHECK on the balance also protects the log.', `ALTER TABLE members ADD CHECK (credits >= 0);

CREATE FUNCTION follow() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE members SET credits = credits + NEW.change
  WHERE id = NEW.member_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER follow AFTER INSERT ON credit_log
FOR EACH ROW EXECUTE FUNCTION follow();

INSERT INTO credit_log (member_id, change, reason)
VALUES (3, 25, 'Top-up');
SELECT name, credits FROM members WHERE id = 3;`),
    { t: 'build', q: 'Build it into your database. First add the rule `credits_not_negative` to `members`: credits are never below 0. Then the function and trigger `apply_credit`: for each new line in `credit_log`, add its `change` to the balance of that member.', start: 'ALTER TABLE members\n  \n\nCREATE FUNCTION apply_credit() RETURNS trigger\n', solution: apply, hint: 'The trigger sits on `credit_log`, AFTER INSERT, and its function updates `members`.', done: 'The balance and the log cannot disagree any more, as long as nobody changes a balance by hand.', checks: [
      check('A top-up raises the balance', 'We wrote a line of +25 for Kenji. The balance should be 25, and nobody else should change.', "INSERT INTO credit_log (member_id, change, reason) VALUES (3, 25, 'Top-up'); SELECT id, credits FROM members ORDER BY id", swap(apply, '\n  WHERE id = NEW.member_id', '')),
      check('Several lines at once all count', 'One INSERT had two lines for member 3 and one for member 4. All three should be applied.', "INSERT INTO credit_log (member_id, change, reason) VALUES (3, 25, 'Top-up'), (3, -5, 'Printing'), (4, -5, 'Printing'); SELECT id, credits FROM members WHERE id IN (3, 4) ORDER BY id", swap(apply, 'credits = credits + NEW.change', 'credits = GREATEST(credits + NEW.change, 25)')),
      check('Spending too much is refused', 'Kenji has 0 credits, and a line of -5 was accepted. Add the CHECK to `members`.', "INSERT INTO credit_log (member_id, change, reason) VALUES (3, -5, 'Printing')", swap(apply, 'CHECK (credits >= 0)', 'CHECK (credits >= -100)'), '23514') ] },
    { t: 'build', q: 'A log that can be edited proves nothing. Create the function and trigger `keep_log`, which refuse every UPDATE and DELETE on `credit_log` with the code `LG001` and a message that says what to do instead.', start: '', solution: keep, hint: 'The function only needs a RAISE EXCEPTION. The trigger: BEFORE UPDATE OR DELETE.', done: 'A mistake is now corrected with a new line, as in bookkeeping. Note that TRUNCATE does not fire row triggers. Take that right away from others, which is the next lesson.', checks: [
      check('New lines still work', 'An INSERT must stay possible, with its effect on the balance.', "INSERT INTO credit_log (member_id, change, reason) VALUES (3, 25, 'Top-up'); SELECT credits FROM members WHERE id = 3", swap(keep, 'BEFORE UPDATE OR DELETE', 'BEFORE INSERT OR UPDATE OR DELETE')),
      check('Changing a line is refused', 'A line in the log was changed. Refuse it with `ERRCODE = \'LG001\'`.', 'UPDATE credit_log SET change = 100 WHERE id = 1', swap(keep, 'BEFORE UPDATE OR DELETE', 'BEFORE DELETE'), 'LG001'),
      check('Deleting a line is refused', 'A line disappeared from the log. The trigger must also listen to DELETE.', 'DELETE FROM credit_log WHERE id = 1', swap(keep, 'BEFORE UPDATE OR DELETE', 'BEFORE UPDATE'), 'LG001') ] },
    ask('A new colleague runs one INSERT and wonders why another table changed. What is the price of triggers?', [
      ['They work out of sight, so keep them few, short and written down', 'Right. Use them for history and for rules that must always hold. Put the normal steps of the business into functions that people call by name.'],
      ['They only work for programs, not for people', 'They run for everyone, whatever tool is used. That is their strength.'],
      ['They may fail without anyone noticing', 'An error in a trigger stops the statement, so it is very noticeable.'] ]) ]) },

  { id: 'postgresql-2-21', title: 'Who may do what', summary: 'Roles, GRANT and safe functions', steps: chain(main.seed, [
    read('A role and its rights', 'So far you were the owner, who may do everything. Programs and people should get their own **role**, with only the rights they need.\n\n`GRANT` gives a right on a table. A new role starts with none. With `SET ROLE` the owner can try out what the role sees.', `CREATE ROLE cleaner;
GRANT SELECT ON rooms TO cleaner;

SET ROLE cleaner;

SELECT name, open FROM rooms ORDER BY name;`),
    read('Everything else is refused', 'The cleaner may read rooms, but nothing more. This is not a rule in some program that could be forgotten. The database itself refuses.\n\nPeople who sign in get a role with `LOGIN`, and then `GRANT cleaner TO rosa` makes them a member of the group.', `CREATE ROLE cleaner;
GRANT SELECT ON rooms TO cleaner;

SET ROLE cleaner;

UPDATE rooms SET credits_per_hour = 0;`, { fails: true }),
    ask('The website of the space signs in to the database as the owner. "It saves trouble, nothing is ever refused." What is wrong with that?', [
      ['One hole in the website, and the attacker can read, change and drop everything', 'Right. With its own role, the damage ends where its rights end. Give a program what it needs today, not what it might need.'],
      ['The owner can have only one connection', 'The owner can connect many times. The danger is what it may do.'],
      ['Nothing, if the password is long', 'A long password does not help when the website itself is tricked into running a bad command.'] ]),
    { t: 'build', q: 'Create the role `front_desk`. It may read `rooms` and `bookings`, and add new bookings. Of `members` it may read only `id`, `name` and `plan`, so emails and balances stay private.', start: '', solution: desk, hint: 'For some columns only, put them in brackets: `GRANT SELECT (id, name) ON members TO ...`.', done: 'Column by column, the desk sees what it needs.', checks: [
      check('The desk can read and add bookings', 'As `front_desk`, we added a booking and read it together with its room. It needs SELECT on both tables, and INSERT on `bookings`.', "SET ROLE front_desk; INSERT INTO bookings (room_id, member_id, day, start_hour, hours) VALUES (4, 7, '2025-10-20', 9, 1); SELECT r.name, b.day FROM bookings b JOIN rooms r ON r.id = b.room_id WHERE b.id = 13", swap(desk, 'GRANT INSERT ON bookings TO front_desk;\n', '')),
      check('The desk can see names and plans', 'The desk could not read `id`, `name` and `plan` of the members.', 'SET ROLE front_desk; SELECT id, name, plan FROM members ORDER BY id', swap(desk, '\nGRANT SELECT (id, name, plan) ON members TO front_desk;', '')),
      check('Balances stay private', 'The desk could read `credits`. Grant only the three columns.', 'SET ROLE front_desk; SELECT credits FROM members', swap(desk, 'SELECT (id, name, plan) ON', 'SELECT ON'), '42501'),
      check('Bookings cannot be deleted', 'The desk deleted a booking. Give only SELECT and INSERT, not ALL.', 'SET ROLE front_desk; DELETE FROM bookings', swap(desk, 'GRANT INSERT ON bookings', 'GRANT ALL ON bookings'), '42501') ] },
    read('A door with a guard', 'The desk must sell top-ups, but should not write into `members` freely. A function can carry the right for one careful job.\n\n`SECURITY DEFINER` makes it run with the rights of its **owner**. Such a function always needs a fixed `search_path`, so nobody can slip in a table of their own with the same name.', `CREATE FUNCTION members_total() RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*) FROM members;
$$;

CREATE ROLE cleaner;
SET ROLE cleaner;

SELECT members_total();`),
    ask('In the last example, the cleaner never got a right on that function. Why did the call work?', [
      ['New functions may be called by everyone, until you take that away', 'Right. The group `PUBLIC` gets EXECUTE by default. For a SECURITY DEFINER function, that is dangerous. Run `REVOKE EXECUTE ... FROM PUBLIC`, then GRANT it to the right roles.'],
      ['The cleaner may read `members`', 'The cleaner has no right on that table. The function used the rights of its owner.'],
      ['`SET ROLE` keeps the rights of the owner', 'It does not. Everything else is refused after SET ROLE, as you saw.'] ]),
    { t: 'build', given: topUp, q: 'The function `top_up(p_member int, p_amount int)` is ready. It adds 10, 20 or 50 credits and refuses other amounts. Let `front_desk` use it, and nobody else.\n\nMake it `SECURITY DEFINER` with a fixed `search_path`, take EXECUTE away from PUBLIC, and give it to `front_desk`. You can change an existing function with `ALTER FUNCTION top_up(int, int) ...`.', start: 'ALTER FUNCTION top_up(int, int)\n', solution: definer, hint: '`SECURITY DEFINER SET search_path = public`, then REVOKE EXECUTE ... FROM PUBLIC, then GRANT EXECUTE ... TO.', done: 'The desk can sell credits, but only in the way you allowed.', checks: [
      check('The desk can sell a top-up', 'As `front_desk`, we called `top_up(3, 20)`. It was refused, because the function runs with the rights of the caller. Add SECURITY DEFINER.', 'SET ROLE front_desk; SELECT top_up(3, 20)', swap(definer, 'SECURITY DEFINER ', '')),
      check('The search path is fixed', 'A SECURITY DEFINER function without a `search_path` can be tricked. Add `SET search_path = public`.', "SELECT array_to_string(proconfig, ',') LIKE 'search_path=%' FROM pg_proc WHERE proname = 'top_up'", swap(definer, ' SET search_path = public', '')),
      check('Other roles cannot call it', 'A role without any rights sold a top-up. Run `REVOKE EXECUTE ON FUNCTION top_up(int, int) FROM PUBLIC`.', 'CREATE ROLE visitor; SET ROLE visitor; SELECT top_up(3, 20)', swap(definer, 'REVOKE EXECUTE ON FUNCTION top_up(int, int) FROM PUBLIC;\n', ''), '42501'),
      check('The table itself stays closed', 'The desk could change `members` directly. Do not grant UPDATE. The function is enough.', 'SET ROLE front_desk; UPDATE members SET credits = 999', `${definer}\nGRANT UPDATE ON members TO front_desk;`, '42501') ] },
    ask('A history table fills `changed_by` with `current_user`. Inside a SECURITY DEFINER function, whose name is stored?', [
      ['The owner of the function', 'Right, and so every line looks the same. Use `session_user`, which is the role that signed in.'],
      ['The person who called the function', 'That is `session_user`. The function runs as its owner, and `current_user` follows that.'],
      ['Nobody, it stays NULL', 'There is always a current user. Here it is not the one you want.'] ]) ]) },

  { id: 'postgresql-2-project', title: 'A week of requests', summary: 'Seven real jobs, with little help', project: true, steps: chain(week.seed, [
    read('Monday at the coworking space', 'The office manager is away, and you keep the database running this week. The tables are the ones you know. But someone changed two balances by hand, so not every number is right.\n\nEach request is written the way people really ask. There are only small hints. Use what you have built before.', `SELECT m.name, m.credits
FROM members m
ORDER BY m.id;`, { db: 'week' }),
    write('"Two members say their balance is wrong." Find every member whose `credits` are not the same as the sum of their lines in `credit_log`. Show `name`, `credits` and the sum as `logged`.', { db: 'week', solution: `SELECT m.name, m.credits, SUM(l.change) AS logged
FROM members m
JOIN credit_log l ON l.member_id = m.id
GROUP BY m.id
HAVING m.credits <> SUM(l.change);`, names: true, hint: 'One row per member, and a condition on the total.', done: 'Andre has 10 too many, and Luis 1 too few. With a LEFT JOIN and COALESCE, you would also catch a member without any line in the log.', mistakes: [
      [/where[\s\S]*sum ?\(/i, 'WHERE runs before the sum exists. Compare the total in HAVING.', 'SELECT m.name, m.credits, SUM(l.change) AS logged FROM members m JOIN credit_log l ON l.member_id = m.id WHERE m.credits <> SUM(l.change) GROUP BY m.id;'] ] }),
    write('"Please correct them. The log is right." In one statement, set the balance to the logged sum, but only where it is wrong. Return `name` and `credits`.', { db: 'week', solution: `UPDATE members m
SET credits = t.logged
FROM (
  SELECT member_id, SUM(change) AS logged
  FROM credit_log
  GROUP BY member_id
) t
WHERE t.member_id = m.id
  AND m.credits <> t.logged
RETURNING m.name, m.credits;`, names: true, hint: 'UPDATE ... FROM a query in brackets that has one row per member.', done: 'Two rows, and you can name both. A repair that touches only what is broken is quick to check.', mistakes: [
      [/^(?!.*(<>|!=|is distinct))/i, 'The numbers are right now, but you wrote to every member. Change only the rows that are wrong.', 'UPDATE members m SET credits = t.logged FROM (SELECT member_id, SUM(change) AS logged FROM credit_log GROUP BY member_id) t WHERE t.member_id = m.id RETURNING m.name, m.credits;'],
      [/^(?!.*(t|log|s|x)\.member_id)(?!.*member_id = )/i, 'The two sides are not connected. Compare `member_id` with the id of the member.', 'UPDATE members m SET credits = t.logged FROM (SELECT member_id, SUM(change) AS logged FROM credit_log GROUP BY member_id) t WHERE m.credits <> t.logged RETURNING m.name, m.credits;'] ] }),
    write('"Narra has a broken window. Cancel everything that is still booked there, and give the credits back." In one statement, cancel the bookings with the status `booked` in Narra, and write one line per booking into `credit_log`: the credits it cost, with the reason `Refund`. Return `member_id` and `change`.', { db: 'week', solution: `WITH gone AS (
  UPDATE bookings b
  SET status = 'cancelled'
  FROM rooms r
  WHERE r.id = b.room_id
    AND r.name = 'Narra'
    AND b.status = 'booked'
  RETURNING b.member_id, b.hours * r.credits_per_hour AS refund
)
INSERT INTO credit_log (member_id, change, reason)
SELECT member_id, refund, 'Refund' FROM gone
RETURNING member_id, change;`, names: true, hint: 'The UPDATE goes into WITH and returns the member and the credits. RETURNING may use columns of both tables.', done: 'Two bookings, 4 credits each. In a database with the trigger from before, the balances would follow by themselves.', must: [{ has: /update bookings/i, why: 'The refunds are right, but the bookings are still there. Cancel them in the same statement.' }], mistakes: [
      [/^(?!.*'booked')/i, 'Bookings that are done are refunded too. Only those that are still `booked` count.', "WITH gone AS (UPDATE bookings b SET status = 'cancelled' FROM rooms r WHERE r.id = b.room_id AND r.name = 'Narra' RETURNING b.member_id, b.hours * r.credits_per_hour AS refund) INSERT INTO credit_log (member_id, change, reason) SELECT member_id, refund, 'Refund' FROM gone RETURNING member_id, change;"] ] }),
    { t: 'build', q: '"We need a waiting list for full rooms." Create `waitlist` with `id` (counts by itself), `member_id`, `room_id`, `day` and `served` (false by default). All are required, and members and rooms must exist.\n\nWhen a member is deleted, their waits go too. And nobody waits twice for the same room and day, unless the first wait was `served`.', start: '', solution: wait, hint: 'ON DELETE for the member, and a unique index that ignores some rows.', done: 'Five rules, and not one of them depends on the program that uses the table.', checks: [
      check('A wait is saved as not served', 'We added a wait with a member, a room and a day. Check the column names and the default.', "INSERT INTO waitlist (member_id, room_id, day) VALUES (1, 2, '2025-10-20'); SELECT id, member_id, room_id, day, served FROM waitlist", swap(wait, ' DEFAULT false', '')),
      check('Waiting twice is refused', 'The same member waits twice for the same room and day. Add a unique index on the three columns.', "INSERT INTO waitlist (member_id, room_id, day) VALUES (1, 2, '2025-10-20'), (1, 2, '2025-10-20')", swap(wait, 'UNIQUE INDEX', 'INDEX'), '23505'),
      check('After being served, one can wait again', 'The first wait was served, but a new one was refused. Give the index a WHERE.', "INSERT INTO waitlist (member_id, room_id, day, served) VALUES (1, 2, '2025-10-20', true); INSERT INTO waitlist (member_id, room_id, day) VALUES (1, 2, '2025-10-20'); SELECT COUNT(*) FROM waitlist", swap(wait, '\nWHERE NOT served', '')),
      check('Waits go with their member', 'We deleted a member who was waiting, and it failed or the wait stayed. Use ON DELETE CASCADE.', "INSERT INTO members (id, name, email, plan) VALUES (50, 'Rhea', 'rhea@example.com', 'Day'); INSERT INTO waitlist (member_id, room_id, day) VALUES (50, 2, '2025-10-20'); DELETE FROM members WHERE id = 50; SELECT COUNT(*) FROM waitlist", swap(wait, ' ON DELETE CASCADE', '')),
      check('Room 99 is refused', 'A wait for a room that does not exist was accepted. Add REFERENCES.', "INSERT INTO waitlist (member_id, room_id, day) VALUES (1, 99, '2025-10-20')", swap(wait, ' REFERENCES rooms (id)', ''), '23503') ] },
    { t: 'build', q: '"The desk should cancel a booking with one click." Create `cancel_booking(p_booking int)`, which returns the refund as an `int`: hours times the credits per hour of the room.\n\nIt sets the status to `cancelled`, gives the credits back, and writes a line into `credit_log` with the reason `Refund` and the booking id, such as `Refund 8`. An unknown booking is refused with `BK404`, and one that is not `booked` with `BK409`.', start: 'CREATE FUNCTION cancel_booking(p_booking int) RETURNS int\n', solution: cancel, hint: 'Read the whole booking into a variable of the type `bookings`, and lock it. Check first, then change.', done: 'Pressing the button twice gives one refund, not two. That is worth money.', checks: [
      check('It returns the refund', 'Booking 8 is 4 hours in Kamagong for 5 credits, so the refund is 20.', 'SELECT cancel_booking(8)', swap(cancel, 'v_booking.hours * credits_per_hour', 'v_booking.hours')),
      check('Only this booking is cancelled', 'After the call, booking 8 should be `cancelled`, and all others as before.', 'SELECT cancel_booking(8); SELECT id, status FROM bookings ORDER BY id', swap(cancel, "SET status = 'cancelled' WHERE id = p_booking", "SET status = 'cancelled' WHERE member_id = v_booking.member_id")),
      check('The credits come back, with a line in the log', 'Sofia should have 85 credits, and the log a line with 20 and `Refund 8`.', 'SELECT cancel_booking(8); SELECT m.credits, l.change, l.reason FROM members m JOIN credit_log l ON l.member_id = m.id WHERE l.id > 16', swap(cancel, "'Refund ' || p_booking", "'Refund'")),
      check('An unknown booking gives BK404', 'Booking 99 does not exist. Test it right after the SELECT.', 'SELECT cancel_booking(99)', swap(cancel, `  IF NOT FOUND THEN
    RAISE EXCEPTION 'There is no booking %', p_booking
      USING ERRCODE = 'BK404';
  END IF;
`, ''), 'BK404'),
      check('A second click gives BK409', 'The same booking was cancelled twice, with two refunds. Refuse it when the status is not `booked`.', 'SELECT cancel_booking(8); SELECT cancel_booking(8)', swap(cancel, "v_booking.status <> 'booked'", "v_booking.status = 'done'"), 'BK409') ] },
    { t: 'build', given: historyTable, q: '"Who cancelled this, and when?" We created `booking_history` with `booking_id`, `old_status`, `new_status` and `changed_at`, which fills itself. Make the database write a line whenever the status of a booking changes, and only then.', start: '', solution: history, hint: 'An AFTER trigger with a WHEN, as you did for the prices.', done: 'It also catches changes made by `cancel_booking`, and by anyone who works around it.', checks: [
      check('A new status is written down', 'Booking 9 went from `booked` to `done`. The history should have one line with both words.', "UPDATE bookings SET status = 'done' WHERE id = 9; SELECT booking_id, old_status, new_status FROM booking_history", swap(history, 'OLD.status, NEW.status);', 'NEW.status, NEW.status);')),
      check('It works through your function too', 'We called `cancel_booking(8)`, and the history should show it.', 'SELECT cancel_booking(8); SELECT booking_id, old_status, new_status FROM booking_history', swap(history, "WHEN (OLD.status IS DISTINCT FROM NEW.status)", "WHEN (NEW.status = 'done')")),
      check('Other changes write nothing', 'We moved a booking by an hour, and a line appeared. Compare the status in WHEN.', 'UPDATE bookings SET start_hour = 10 WHERE id = 9; SELECT COUNT(*) FROM booking_history', swap(history, 'WHEN (OLD.status IS DISTINCT FROM NEW.status)\n', '')) ] },
    fix('"On 8 October, Molave was free the whole day, but the list does not show it." This function was written by someone else. It should list every open room without a booking on that day. Cancelled bookings do not count. Fix it.', { db: 'week', start: quiet('', 'b.id IS NULL'), solution: quiet("\n    AND b.status <> 'cancelled'", 'b.id IS NULL'), hint: 'Look at 8 October in `bookings`. At which point should a cancelled booking be ignored: while joining, or afterwards?', done: 'The status belongs into ON. Then the cancelled booking finds no match, and the room counts as free. You know enough now to repair the work of others.', mistakes: [
      [/is null or/i, 'Now the Focus Booth is listed too, although one booking there still counts. Move the status into the ON part of the join.', quiet('', "(b.id IS NULL OR b.status = 'cancelled')")] ] }) ]) },
] }
