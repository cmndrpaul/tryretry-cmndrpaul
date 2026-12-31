import { chain } from '../chain.ts'
import { ask, check, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { main, swap } from './data.ts'

const spent = `CREATE FUNCTION credits_spent(p_member int) RETURNS int
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(b.hours * r.credits_per_hour), 0)
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  WHERE b.member_id = p_member AND b.status <> 'cancelled';
$$;`
const free = `CREATE FUNCTION free_rooms(p_day date, p_hour int)
RETURNS TABLE (room text, seats int)
LANGUAGE sql STABLE AS $$
  SELECT r.name, r.seats
  FROM rooms r
  LEFT JOIN bookings b ON b.room_id = r.id
    AND b.day = p_day
    AND b.status <> 'cancelled'
    AND p_hour >= b.start_hour
    AND p_hour < b.start_hour + b.hours
  WHERE r.open AND b.id IS NULL;
$$;`
const percent = `CREATE FUNCTION discount_percent(p_member int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_plan text;
BEGIN
  SELECT plan INTO v_plan FROM members WHERE id = p_member;

  IF v_plan = 'Team' THEN
    RETURN 20;
  ELSIF v_plan = 'Flex' THEN
    RETURN 10;
  ELSE
    RETURN 0;
  END IF;
END;
$$;`
const topUp = `CREATE FUNCTION top_up(p_member int, p_amount int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_new int;
BEGIN
  UPDATE members SET credits = credits + p_amount
  WHERE id = p_member
  RETURNING credits INTO v_new;

  INSERT INTO credit_log (member_id, change, reason)
  VALUES (p_member, p_amount, 'Top-up');

  RETURN v_new;
END;
$$;`
const pay = `CREATE FUNCTION pay(p_member int, p_amount int, p_reason text)
RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_credits int;
BEGIN
  SELECT credits INTO v_credits FROM members
  WHERE id = p_member FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'There is no member %', p_member
      USING ERRCODE = 'PM404';
  END IF;

  IF v_credits < p_amount THEN
    RAISE EXCEPTION 'Only % credits left, % needed', v_credits, p_amount
      USING ERRCODE = 'PM402';
  END IF;

  UPDATE members SET credits = credits - p_amount WHERE id = p_member;
  INSERT INTO credit_log (member_id, change, reason)
  VALUES (p_member, -p_amount, p_reason);

  RETURN v_credits - p_amount;
END;
$$;`
const book = `CREATE FUNCTION book_room(
  p_room int, p_member int, p_day date, p_start int, p_hours int
) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_room rooms;
  v_id int;
BEGIN
  SELECT * INTO v_room FROM rooms WHERE id = p_room FOR UPDATE;

  IF NOT FOUND OR NOT v_room.open THEN
    RAISE EXCEPTION 'Room % cannot be booked', p_room
      USING ERRCODE = 'RM001';
  END IF;

  PERFORM 1 FROM bookings
  WHERE room_id = p_room AND day = p_day AND status <> 'cancelled'
    AND int4range(start_hour, start_hour + hours)
      && int4range(p_start, p_start + p_hours);
  IF FOUND THEN
    RAISE EXCEPTION '% is taken at that time', v_room.name
      USING ERRCODE = 'RM002';
  END IF;

  INSERT INTO bookings (room_id, member_id, day, start_hour, hours)
  VALUES (p_room, p_member, p_day, p_start, p_hours)
  RETURNING id INTO v_id;

  PERFORM pay(p_member, p_hours * v_room.credits_per_hour,
    'Booking ' || v_id);

  RETURN v_id;
END;
$$;`
const weekly = `CREATE FUNCTION book_weekly(
  p_room int, p_member int, p_first date, p_start int, p_weeks int
) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_day date;
  v_done int := 0;
BEGIN
  FOR i IN 1..p_weeks LOOP
    v_day := p_first + (i - 1) * 7;

    PERFORM 1 FROM bookings
    WHERE room_id = p_room AND day = v_day
      AND start_hour = p_start AND status <> 'cancelled';

    IF NOT FOUND THEN
      INSERT INTO bookings (room_id, member_id, day, start_hour, hours)
      VALUES (p_room, p_member, v_day, p_start, 1);
      v_done := v_done + 1;
    END IF;
  END LOOP;

  RETURN v_done;
END;
$$;`

export const unit4: Unit = { title: 'Functions', lessons: [
  { id: 'postgresql-2-15', title: 'Your first functions', summary: 'Give a query a name and inputs', steps: chain(main.seed, [
    read('A view with inputs', 'A view always asks the same question. A **function** takes inputs: here a room and a number of hours.\n\nThe body sits between two `$$`, so you can use normal quotes inside. `RETURNS` says what kind of value comes back. Start input names with `p_`, and you will always know them from columns.', `CREATE FUNCTION room_price(p_room int, p_hours int) RETURNS int
LANGUAGE sql AS $$
  SELECT credits_per_hour * p_hours
  FROM rooms
  WHERE id = p_room;
$$;

SELECT name, room_price(id, 3) AS three_hours
FROM rooms
ORDER BY id;`),
    gap('Complete the function that counts the bookings of a member.', `CREATE FUNCTION booking_count(p_member int) ___ bigint
LANGUAGE ___ AS $$
  SELECT COUNT(*) FROM bookings WHERE member_id = ___;
$$;

SELECT booking_count(1);`, 'COUNT gives a `bigint`, a whole number with more room than `int`.', [
      [['RETURNS', 'In the first line it has an S at the end.'], ['RETURN', 'RETURN, without the S, belongs inside a longer function.'], ['GIVES', 'The word is RETURNS.']],
      [['sql', 'The body is a plain query.'], ['postgres', 'That is the database, not a language for functions.'], ['text', 'That is a type. The language here is `sql`.']],
      [['p_member', 'The input of the function.'], ['member_id', 'That compares the column with itself, which is always true.'], ["'p_member'", 'In quotes it is only a piece of text.']] ]),
    fix('This should give the plan of the member with the given id. Whatever you ask, it answers `Team`. No error appears. Find the reason and fix it.', { start: `CREATE FUNCTION plan_of(id int) RETURNS text
LANGUAGE sql AS $$
  SELECT plan FROM members WHERE id = id;
$$;

SELECT plan_of(5);`, solution: `CREATE FUNCTION plan_of(p_id int) RETURNS text
LANGUAGE sql AS $$
  SELECT plan FROM members WHERE id = p_id;
$$;

SELECT plan_of(5);`, hint: 'There are two things called `id`: the input and the column. Which one wins?', done: 'In an SQL function, the column wins. `id = id` is true for every row, so you got the first member. This is why inputs start with `p_`.', mistakes: [
      [/where id = 5/i, 'Now it always answers for member 5. Give the input its own name, and compare the column with that.', 'CREATE FUNCTION plan_of(id int) RETURNS text LANGUAGE sql AS $$ SELECT name FROM members WHERE id = 5; $$; SELECT plan_of(5);'] ], must: [{ has: /members\.id = |m\.id = |where id = (?!id|5)|= (members\.|m\.)?id\b/i, why: 'The answer is right for member 5, but not for the others. Compare the column with the input of the function.' }] }),
    { t: 'build', q: 'Create the function `credits_spent(p_member int)` that returns an `int`: hours times the credits per hour of the room, added up over all bookings of that member. Cancelled bookings do not count, and a member without bookings gets 0.\n\nWrite `STABLE` after `LANGUAGE sql`. It promises that the function only reads, which lets PostgreSQL plan better.', start: 'CREATE FUNCTION credits_spent(p_member int) RETURNS int\nLANGUAGE sql STABLE AS $$\n  \n$$;', solution: spent, hint: 'Write the query for member 1 first, and test it. Then put `p_member` where the 1 was.', done: 'The rule for "spent" is now written once, and every report can use it.', checks: [
      check('Marisol spent 22', 'Member 1 has three bookings: 6, 12 and 4 credits. Multiply `hours` by the price of the right room, and add up.', 'SELECT credits_spent(1)', swap(spent, 'SUM(b.hours * r.credits_per_hour)', 'SUM(b.hours)')),
      check('Cancelled bookings are left out', 'Andre, member 2, spent 8. One of the bookings was cancelled.', 'SELECT credits_spent(2)', swap(spent, " AND b.status <> 'cancelled'", '')),
      check('A member without bookings gets 0', 'Teo, member 7, has no bookings, and the function returns nothing. Use COALESCE around the SUM.', 'SELECT credits_spent(7)', swap(spent, 'COALESCE(SUM(b.hours * r.credits_per_hour), 0)', 'SUM(b.hours * r.credits_per_hour)')) ] },
    read('A function that returns rows', '`RETURNS TABLE` lists the columns that come back. You read such a function in `FROM`, as if it were a table, and can filter and sort it.\n\nAn input can have a default. Then you may leave it out.', `CREATE FUNCTION bookings_on(p_day date, p_status text DEFAULT 'booked')
RETURNS TABLE (room text, start_hour int, member text)
LANGUAGE sql STABLE AS $$
  SELECT r.name, b.start_hour, m.name
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  JOIN members m ON m.id = b.member_id
  WHERE b.day = p_day AND b.status = p_status;
$$;

SELECT * FROM bookings_on('2025-10-07') ORDER BY start_hour;`),
    ask('Your function `bookings_on` has one more column in the new version. What does `CREATE OR REPLACE FUNCTION` say?', [
      ['It refuses, because the result has changed', 'Right. "Cannot change return type of existing function." Use DROP FUNCTION first, and check who uses it.'],
      ['It replaces the function', 'That works while inputs and result stay the same, and only the body changes.'],
      ['It keeps both versions', 'Two versions exist side by side only when the **inputs** differ. That happens by accident, and is confusing.'] ]),
    { t: 'build', q: 'The desk asks all day: "What is free now?" Create `free_rooms(p_day date, p_hour int)` that returns the columns `room` (the name) and `seats`, for open rooms without a booking in that hour.\n\nA booking from 9 for 2 hours covers the hours 9 and 10. Cancelled bookings do not count.', start: 'CREATE FUNCTION free_rooms(p_day date, p_hour int)\nRETURNS TABLE (room text, seats int)\nLANGUAGE sql STABLE AS $$\n  \n$$;', solution: free, hint: 'LEFT JOIN each room to a booking that covers the hour: right day, not cancelled, `p_hour >= b.start_hour AND p_hour < b.start_hour + b.hours`. Keep the rooms where no booking was found.', done: 'One line for the desk: SELECT * FROM free_rooms(\'2025-10-07\', 10).', checks: [
      check('A busy room is not free', 'On 7 October at 9, Narra is booked. It should be missing, and the other open rooms should be there.', "SELECT room, seats FROM free_rooms('2025-10-07', 9) WHERE room <> 'Rooftop' ORDER BY room", swap(free, ' AND b.id IS NULL', '')),
      check('The whole booking counts, not only its start', 'Narra is booked from 9 for 2 hours, so it is also busy at 10, and free again at 11.', "SELECT 10, room FROM free_rooms('2025-10-07', 10) WHERE room <> 'Rooftop' UNION ALL SELECT 11, room FROM free_rooms('2025-10-07', 11) WHERE room <> 'Rooftop' ORDER BY 1, 2", swap(free, "p_hour >= b.start_hour\n    AND p_hour < b.start_hour + b.hours", 'p_hour = b.start_hour')),
      check('A cancelled booking leaves the room free', 'The booking for Molave on 8 October at 10 was cancelled.', "SELECT room FROM free_rooms('2025-10-08', 10) WHERE room <> 'Rooftop' ORDER BY room", swap(free, "\n    AND b.status <> 'cancelled'", '')),
      check('Closed rooms are never offered', 'The Rooftop is closed. Keep only rooms that are open.', "SELECT room FROM free_rooms('2025-10-20', 9) ORDER BY room", swap(free, 'WHERE r.open AND', 'WHERE')) ] } ]) },

  { id: 'postgresql-2-16', title: 'Steps and decisions', summary: 'PL/pgSQL: variables and IF', steps: chain(main.seed, [
    read('When one query is not enough', '`LANGUAGE plpgsql` lets a function work in steps. After `DECLARE` you list variables with their type. The work goes between `BEGIN` and `END`, and `RETURN` gives the answer.\n\n`SELECT ... INTO v` puts a value into a variable, and `:=` sets one. Every line inside ends with a semicolon. This BEGIN is not a transaction. It only opens the block.', `CREATE FUNCTION after_top_up(p_member int, p_extra int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_credits int;
BEGIN
  SELECT credits INTO v_credits FROM members WHERE id = p_member;
  v_credits := v_credits + p_extra;
  RETURN v_credits;
END;
$$;

SELECT after_top_up(2, 10);`),
    gap('Fill in the frame of a function that tells how long a member has been here.', `CREATE FUNCTION days_here(p_member int, p_today date) RETURNS int
LANGUAGE plpgsql AS $$
___
  v_joined date;
BEGIN
  SELECT joined ___ v_joined FROM members WHERE id = p_member;
  ___ p_today - v_joined;
END;
$$;

SELECT days_here(1, '2025-01-25');`, 'List the variable, fill it, return the answer.', [
      [['DECLARE', 'The variables are listed here, before BEGIN.'], ['VARIABLES', 'The word is DECLARE.'], ['SET', 'SET belongs to UPDATE.']],
      [['INTO', 'It puts the value into the variable.'], ['AS', 'AS only renames a column. The value would go nowhere.'], ['TO', 'The word is INTO.']],
      [['RETURN', 'Inside the body it has no S.'], ['RETURNS', 'RETURNS is for the first line, where you promise the type.'], ['SELECT', 'A SELECT without INTO is refused in PL/pgSQL.']] ]),
    fix('This function will not even be created. Two small things are missing inside. Fix them.', { start: `CREATE FUNCTION is_low(p_member int) RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE
  v_credits int;
BEGIN
  SELECT credits INTO v_credits FROM members WHERE id = p_member
  IF v_credits < 5 THEN
    RETURN true;
  END IF
  RETURN false;
END;
$$;

SELECT is_low(5);`, solution: `CREATE FUNCTION is_low(p_member int) RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE
  v_credits int;
BEGIN
  SELECT credits INTO v_credits FROM members WHERE id = p_member;
  IF v_credits < 5 THEN
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

SELECT is_low(5);`, hint: 'Which lines end a statement?', done: 'The query and END IF both need a semicolon. THEN does not, because the IF goes on.' , mistakes: [
      [/p_member if/i, 'The SELECT needs a semicolon at its end, before IF.', 'CREATE FUNCTION is_low(p_member int) RETURNS boolean LANGUAGE plpgsql AS $$ DECLARE v_credits int; BEGIN SELECT credits INTO v_credits FROM members WHERE id = p_member IF v_credits < 5 THEN RETURN true; END IF; RETURN false; END; $$; SELECT is_low(5);'],
      [/end if return/i, 'END IF also needs a semicolon.', 'CREATE FUNCTION is_low(p_member int) RETURNS boolean LANGUAGE plpgsql AS $$ DECLARE v_credits int; BEGIN SELECT credits INTO v_credits FROM members WHERE id = p_member; IF v_credits < 5 THEN RETURN true; END IF RETURN false; END; $$; SELECT is_low(5);'] ] }),
    { t: 'build', q: 'Create `discount_percent(p_member int)`, which returns an `int`. Read the plan of the member into a variable. Then decide: `Team` gets 20, `Flex` gets 10, and everyone else 0.', start: 'CREATE FUNCTION discount_percent(p_member int) RETURNS int\nLANGUAGE plpgsql AS $$\nDECLARE\n  \nBEGIN\n  \nEND;\n$$;', solution: percent, hint: 'IF ... THEN ... ELSIF ... THEN ... ELSE ... END IF. Look at the spelling of ELSIF: one word, without a second E.', done: 'The first condition that is true wins, and the rest is skipped.', checks: [
      check('Team members get 20', 'Member 1 has the plan Team.', 'SELECT discount_percent(1)', swap(percent, 'RETURN 20', 'RETURN 0')),
      check('Flex members get 10', 'Member 2 has the plan Flex. Add an ELSIF for it.', 'SELECT discount_percent(2)', swap(percent, "  ELSIF v_plan = 'Flex' THEN\n    RETURN 10;\n", '')),
      check('Day members get 0', 'Member 5 has the plan Day and should get 0. Add an ELSE.', 'SELECT discount_percent(5)', swap(percent, 'RETURN 0;', 'RETURN 5;')) ] },
    says('There is no member 99. What does this return?', `CREATE FUNCTION can_pay(p_member int, p_amount int) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_credits int;
BEGIN
  SELECT credits INTO v_credits FROM members WHERE id = p_member;
  IF v_credits < p_amount THEN
    RETURN 'not enough';
  END IF;
  RETURN 'yes';
END;
$$;

SELECT can_pay(99, 500);`, [
      ['yes', 'Right, and that is dangerous. No row was found, so the variable is NULL. `NULL < 500` is not true, the IF is skipped, and a member who does not exist may pay.'],
      ['not enough', 'The IF only runs when its condition is true. With NULL it is unknown, so it is skipped.'],
      ['NULL', 'The variable is NULL, but the function still reaches its last RETURN.'] ]),
    read('Did it find anything?', 'After each SELECT INTO, UPDATE, INSERT or DELETE, PostgreSQL sets `FOUND`. It is true when at least one row was hit.\n\nTest it right after the statement. Otherwise a missing row turns into a quiet NULL.', `CREATE FUNCTION can_pay(p_member int, p_amount int) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_credits int;
BEGIN
  SELECT credits INTO v_credits FROM members WHERE id = p_member;
  IF NOT FOUND THEN
    RETURN 'no such member';
  ELSIF v_credits < p_amount THEN
    RETURN 'not enough';
  END IF;
  RETURN 'yes';
END;
$$;

SELECT can_pay(99, 500), can_pay(3, 500), can_pay(4, 50);`),
    { t: 'build', q: 'A function can also change data. Create `top_up(p_member int, p_amount int)`, which returns the new balance as an `int`. It adds the amount to `credits`, and writes a line into `credit_log` with the reason `Top-up`.', start: 'CREATE FUNCTION top_up(p_member int, p_amount int) RETURNS int\nLANGUAGE plpgsql AS $$\nDECLARE\n  v_new int;\nBEGIN\n  \nEND;\n$$;', solution: topUp, hint: '`UPDATE ... RETURNING credits INTO v_new;` changes the row and catches the new value.', done: 'Two changes and one call: SELECT top_up(3, 20). A function runs inside one transaction, so it is all or nothing.', checks: [
      check('It returns the new balance', 'Kenji has 0 credits. After a top-up of 20, the function should return 20.', 'SELECT top_up(3, 20)', swap(topUp, 'RETURN v_new;', 'RETURN p_amount + 1;')),
      check('The balance is stored', 'After the call, `members` should show 20 for Kenji and the old values for everyone else.', 'SELECT top_up(3, 20); SELECT id, credits FROM members ORDER BY id', swap(topUp, 'UPDATE members SET credits = credits + p_amount\n  WHERE id = p_member\n  RETURNING credits INTO v_new;', 'SELECT credits + p_amount INTO v_new FROM members\n  WHERE id = p_member;')),
      check('The log knows about it', 'One new line in `credit_log` is needed: the member, the amount, and the reason `Top-up`.', 'SELECT top_up(3, 20); SELECT member_id, change, reason FROM credit_log WHERE id > 16', swap(topUp, `  INSERT INTO credit_log (member_id, change, reason)
  VALUES (p_member, p_amount, 'Top-up');

`, '')) ] } ]) },

  { id: 'postgresql-2-17', title: 'Refuse with a clear message', summary: 'RAISE EXCEPTION', steps: chain(main.seed, [
    read('Stop, and say why', '`RAISE EXCEPTION` stops the function with your own message. Each `%` is filled with one of the values that follow.\n\nEverything the statement changed is undone, as with any error. So you can check first, or change first: a refused job leaves nothing behind.', `CREATE FUNCTION check_hours(p_hours int) RETURNS int
LANGUAGE plpgsql AS $$
BEGIN
  IF p_hours > 8 THEN
    RAISE EXCEPTION '% hours is too long, 8 is the limit', p_hours;
  END IF;
  RETURN p_hours;
END;
$$;

SELECT check_hours(12);`, { fails: true }),
    ask('Which message helps the person at the desk most?', [
      ['`Only 12 credits left, 15 needed`', 'Right. It says what is wrong, with both numbers. The person knows at once what to do.'],
      ['`Error in function pay`', 'This names the place, not the problem. Someone now has to call a developer.'],
      ['`Invalid input`', 'Which input, and why is it invalid? The reader has to guess.'] ]),
    read('A code for programs', 'People read the message, but programs need something that never changes. `ERRCODE` gives your error a code of five capital letters or digits. An app can then react to `PM402` in its own way.\n\nBegin with a letter from I to Z, but not with `P0` or `XX`. The rest belongs to PostgreSQL. Without a code, you get `P0001`.', `CREATE FUNCTION check_seats(p_people int) RETURNS int
LANGUAGE plpgsql AS $$
BEGIN
  IF p_people > 20 THEN
    RAISE EXCEPTION 'No room has % seats', p_people
      USING ERRCODE = 'RM020', HINT = 'Offer the event hall.';
  END IF;
  RETURN p_people;
END;
$$;

SELECT check_seats(45);`, { fails: true }),
    { t: 'build', q: 'Create `pay(p_member int, p_amount int, p_reason text)`, which returns the new balance as an `int`.\n\nAn unknown member is refused with the code `PM404`, and too few credits with `PM402`. Write helpful messages. Otherwise, lower `credits` and add a line to `credit_log` with the negative amount and the reason. Lock the row when you read it.', start: 'CREATE FUNCTION pay(p_member int, p_amount int, p_reason text)\nRETURNS int\nLANGUAGE plpgsql AS $$\nDECLARE\n  v_credits int;\nBEGIN\n  SELECT credits INTO v_credits FROM members\n  WHERE id = p_member FOR UPDATE;\n\n  \nEND;\n$$;', solution: pay, hint: 'Three parts after the SELECT: `IF NOT FOUND`, then `IF v_credits < p_amount`, then the two changes and RETURN.', done: 'No program can overdraw a balance through this function, and each refusal explains itself.', checks: [
      check('A payment lowers the balance', 'Andre pays 5 of 12 credits. The function should return 7, and `members` should say 7.', "SELECT pay(2, 5, 'Printing'); SELECT credits FROM members WHERE id = 2", swap(pay, 'credits = credits - p_amount', 'credits = p_amount')),
      check('It returns the new balance', 'The function should give back the balance after the payment.', "SELECT pay(2, 5, 'Printing')", swap(pay, 'RETURN v_credits - p_amount', 'RETURN v_credits')),
      check('The log has the negative amount', 'A payment of 5 is a change of -5. Write it into `credit_log`, with the reason.', "SELECT pay(2, 5, 'Printing'); SELECT member_id, change, reason FROM credit_log WHERE id > 16", swap(pay, '-p_amount, p_reason', 'p_amount, p_reason')),
      check('Paying everything is allowed', 'Andre has exactly 12 credits and pays 12. That is enough.', "SELECT pay(2, 12, 'Printing')", swap(pay, 'v_credits < p_amount', 'v_credits <= p_amount')),
      check('Too few credits give PM402', 'Kenji has 0 credits and could pay 5. Raise an exception with `ERRCODE = \'PM402\'`.', "SELECT pay(3, 5, 'Printing')", swap(pay, "\n      USING ERRCODE = 'PM402'", ''), 'PM402'),
      check('An unknown member gives PM404', 'Member 99 does not exist, and the payment went through or had another code. Test `IF NOT FOUND` right after the SELECT.', "SELECT pay(99, 5, 'Printing')", swap(pay, 'IF NOT FOUND THEN', 'IF v_credits = 0 THEN').replace("IF v_credits = 0 THEN\n    RAISE EXCEPTION 'There is no member %', p_member\n      USING ERRCODE = 'PM404';\n  END IF;\n\n  ", ''), 'PM404') ] },
    ask('Inside a function, the INSERT into `bookings` worked. The next line calls `pay`, and it raises an exception. What about the booking?', [
      ['It is undone together with everything else', 'Right. The error goes up through all functions, and the whole statement is taken back.'],
      ['It stays, because it was already inserted', 'Nothing is final until the statement and its transaction succeed.'],
      ['It stays, but without a payment', 'That half-finished state is exactly what cannot happen.'] ]),
    { t: 'build', q: 'Now the real thing. Create `book_room(p_room int, p_member int, p_day date, p_start int, p_hours int)`, which returns the `id` of the new booking.\n\nRefuse a room that is unknown or closed with `RM001`, and a room that is taken for any of those hours with `RM002`. Then insert the booking, and take the credits with your function `pay`. The reason is `Booking` and the new id, such as `Booking 13`.\n\nTo run a query or function only for its effect, write `PERFORM` in place of SELECT.', start: 'CREATE FUNCTION book_room(\n  p_room int, p_member int, p_day date, p_start int, p_hours int\n) RETURNS int\nLANGUAGE plpgsql AS $$\nDECLARE\n  v_room rooms;\n  v_id int;\nBEGIN\n  -- v_room holds a whole row: v_room.open, v_room.name\n  SELECT * INTO v_room FROM rooms WHERE id = p_room FOR UPDATE;\n\n  \nEND;\n$$;', solution: book, hint: 'After the SELECT: 1. `IF NOT FOUND OR NOT v_room.open`. 2. PERFORM a query for overlapping bookings with `int4range` and `&&`, then `IF FOUND`. 3. INSERT with `RETURNING id INTO v_id`. 4. `PERFORM pay(...)`. 5. RETURN.', done: 'Checks, booking, payment and log in one call. The lock on the room makes a second person wait, so two people can never take the same hour.', checks: [
      check('A booking is saved and its id returned', 'We booked Molave for Hana on 20 October from 9 for 2 hours. It should become booking 13.', "SELECT book_room(2, 6, '2025-10-20', 9, 2)", swap(book, 'RETURN v_id;', 'RETURN p_room;')),
      check('It has the right values', 'Compare the room, member, day, start and hours of the new row.', "SELECT book_room(2, 6, '2025-10-20', 9, 2); SELECT room_id, member_id, day, start_hour, hours, status FROM bookings WHERE id = 13", swap(book, '(p_room, p_member, p_day, p_start, p_hours)', '(p_room, p_member, p_day, p_hours, p_start)')),
      check('The credits are paid', '2 hours in Molave cost 6 credits. Hana should have 12 left, and the log should say `Booking 13`.', "SELECT book_room(2, 6, '2025-10-20', 9, 2); SELECT m.credits, l.change, l.reason FROM members m JOIN credit_log l ON l.member_id = m.id WHERE l.id > 16", swap(book, 'p_hours * v_room.credits_per_hour', 'p_hours')),
      check('A closed room gives RM001', 'The Rooftop is closed and could be booked. Test `v_room.open`.', "SELECT book_room(5, 4, '2025-10-20', 9, 2)", swap(book, 'IF NOT FOUND OR NOT v_room.open', 'IF NOT FOUND'), 'RM001'),
      check('An unknown room gives RM001', 'Room 99 does not exist. Test `NOT FOUND` as well.', "SELECT book_room(99, 4, '2025-10-20', 9, 2)", swap(book, 'IF NOT FOUND OR NOT v_room.open', 'IF NOT v_room.open'), 'RM001'),
      check('An overlap gives RM002', 'Narra is booked on 7 October from 9 to 11, and someone could book it from 10. Compare the ranges, not only the start.', "SELECT book_room(1, 4, '2025-10-07', 10, 2)", swap(book, `    AND int4range(start_hour, start_hour + hours)
      && int4range(p_start, p_start + p_hours)`, '    AND start_hour = p_start'), 'RM002'),
      check('Without credits, there is no booking', 'Kenji has no credits, so `pay` should refuse with PM402, and take the booking back with it.', "SELECT book_room(2, 3, '2025-10-20', 9, 2)", swap(book, `  PERFORM pay(p_member, p_hours * v_room.credits_per_hour,
    'Booking ' || v_id);`, `  IF p_member <> 3 THEN
    PERFORM pay(p_member, p_hours * v_room.credits_per_hour,
      'Booking ' || v_id);
  END IF;`), 'PM402') ] },
    ask('PL/pgSQL can also catch errors: `EXCEPTION WHEN OTHERS THEN RETURN NULL;`. Why is this line a trap?', [
      ['It hides every error, also the ones nobody expected', 'Right. A full disk or a typing mistake then looks like "no result". Catch only a named error that you can handle, such as `unique_violation`.'],
      ['It is slower than an IF', 'It costs a little time, but the real problem is that nobody learns what went wrong.'],
      ['PostgreSQL does not allow it', 'It is allowed, and that is why you will meet it in old code.'] ]) ]) },

  { id: 'postgresql-2-18', title: 'Loops, and when to avoid them', summary: 'Row by row, or all at once', steps: chain(main.seed, [
    read('Repeat something', '`FOR i IN 1..4 LOOP` runs its lines four times, and `i` counts along. `END LOOP;` closes it.\n\nHere a function builds a line of stars. `||` joins text.', `CREATE FUNCTION stars(p_count int) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_line text := '';
BEGIN
  FOR i IN 1..p_count LOOP
    v_line := v_line || '*';
  END LOOP;
  RETURN v_line;
END;
$$;

SELECT stars(4) AS rating;`),
    says('What does this return?', `CREATE FUNCTION add_up(p_to int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_sum int := 0;
BEGIN
  FOR i IN 1..p_to LOOP
    v_sum := v_sum + i;
  END LOOP;
  RETURN v_sum;
END;
$$;

SELECT add_up(4);`, [
      ['10', 'Right. 1 + 2 + 3 + 4. Both ends of `1..4` are included.'],
      ['4', 'That is how often the loop runs. It adds the value of `i` each time.'],
      ['6', 'The last value is included, so the 4 is added too.'],
      ['NULL', 'That would happen if `v_sum` had no starting value. Here it starts at 0.'] ]),
    read('A loop over rows, and why not', '`FOR r IN SELECT ... LOOP` walks through the rows of a query, and `r.name` reads a column.\n\nBut look first whether one statement can do it. A database is made for whole sets of rows. This loop runs seven separate UPDATEs, while a single `UPDATE members SET credits = credits + 1` does the same, much faster and in one line.', `CREATE FUNCTION bonus_for_all() RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM members LOOP
    UPDATE members SET credits = credits + 1 WHERE id = r.id;
  END LOOP;
END;
$$;

SELECT bonus_for_all();
SELECT SUM(credits) FROM members;`),
    write('This function walks through all bookings to cancel those in the Narra room (`room_id` **1**) that are still `booked`. Throw it away, and do the same with **one statement** that returns the `id` of each cancelled booking.', { start: `-- FOR r IN SELECT * FROM bookings LOOP
--   IF r.room_id = 1 AND r.status = 'booked' THEN
--     UPDATE bookings SET status = 'cancelled' WHERE id = r.id;
--   END IF;
-- END LOOP;

`, solution: `UPDATE bookings SET status = 'cancelled'
WHERE room_id = 1 AND status = 'booked'
RETURNING id;`, hint: 'The IF inside the loop becomes the WHERE.', done: 'The IF became a WHERE, and the loop disappeared. Most loops over rows can be rewritten this way.', mistakes: [
      [/where room_id = 1 returning/i, 'Bookings that are done would be cancelled too. The IF had two conditions.', "UPDATE bookings SET status = 'cancelled' WHERE room_id = 1 RETURNING id;"] ] }),
    ask('When is a loop the right tool?', [
      ['When each round depends on what happened in the round before', 'Right. For example: try a date, and if it is taken, go on with the next. One statement cannot look back at its own work.'],
      ['When there are many rows', 'Then a loop hurts the most. One statement for a million rows is far faster than a million statements.'],
      ['When rows need different values', 'An UPDATE can work out a different value for each row, also with the help of another table.'] ]),
    { t: 'build', q: 'Members want the same hour every week. Create `book_weekly(p_room int, p_member int, p_first date, p_start int, p_weeks int)`. For each week, starting with `p_first`, it books one hour at `p_start`.\n\nIf the room already has a booking with that start (not cancelled), the week is skipped. The function returns how many bookings it made. Credits do not matter here.', start: 'CREATE FUNCTION book_weekly(\n  p_room int, p_member int, p_first date, p_start int, p_weeks int\n) RETURNS int\nLANGUAGE plpgsql AS $$\nDECLARE\n  v_day date;\n  v_done int := 0;\nBEGIN\n  FOR i IN 1..p_weeks LOOP\n    \n  END LOOP;\n\n  RETURN v_done;\nEND;\n$$;', solution: weekly, hint: 'The day is `p_first + (i - 1) * 7`. Look for a booking with PERFORM. `IF NOT FOUND`, insert one and add 1 to `v_done`.', done: 'A date plus a number is a later date, and the loop does the rest.', checks: [
      check('Three free weeks make three bookings', 'We asked for 3 weeks in Molave, starting on 3 November. The days should be the 3rd, 10th and 17th.', "SELECT book_weekly(2, 1, '2025-11-03', 9, 3); SELECT room_id, member_id, day, start_hour, hours FROM bookings WHERE id > 12 ORDER BY day", swap(weekly, '(i - 1) * 7', 'i * 7')),
      check('It returns the number of bookings', 'Add 1 to `v_done` for each booking, and return it.', "SELECT book_weekly(2, 1, '2025-11-03', 9, 3)", swap(weekly, '      v_done := v_done + 1;\n', '')),
      check('A taken week is skipped', 'Narra is taken on 7 October at 9. Of 3 weeks from that day, only 2 should be booked.', "SELECT book_weekly(1, 4, '2025-10-07', 9, 3)", swap(weekly, 'IF NOT FOUND THEN', 'IF true THEN')),
      check('A cancelled booking does not block', 'Molave was booked on 8 October at 10, but that was cancelled. The week should not be skipped.', "SELECT book_weekly(2, 4, '2025-10-08', 10, 2)", swap(weekly, " AND status <> 'cancelled'", '')) ] },
    fix('Every second week should be free, so this should return **2** for 4 weeks. It returns NULL. Fix it.', { start: `CREATE FUNCTION weeks_to_pay(p_weeks int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_count int;
BEGIN
  FOR i IN 1..p_weeks LOOP
    IF i % 2 = 1 THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;

SELECT weeks_to_pay(4);`, solution: `CREATE FUNCTION weeks_to_pay(p_weeks int) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_count int := 0;
BEGIN
  FOR i IN 1..p_weeks LOOP
    IF i % 2 = 1 THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;

SELECT weeks_to_pay(4);`, hint: '`i % 2` is the rest after dividing by 2, and it is fine. What is in `v_count` before the first round?', done: 'A variable without a starting value is NULL, and NULL plus 1 is still NULL.', must: [{ has: /loop/i, why: 'The number is right for 4 weeks. Keep the loop, so it works for any number.' }] }) ]) },
] }
