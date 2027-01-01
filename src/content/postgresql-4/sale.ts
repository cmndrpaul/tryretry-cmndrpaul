/** The model answer of the final project, piece by piece. */
export const base = `CREATE TABLE events (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  starts_at timestamptz NOT NULL
);

CREATE TABLE orders (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_key uuid NOT NULL UNIQUE,
  event_id int NOT NULL REFERENCES events,
  buyer text NOT NULL,
  total int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'held'
    CHECK (status IN ('held', 'paid', 'expired')),
  held_until timestamptz NOT NULL
);`

export const seats = `CREATE TABLE seats (
  event_id int NOT NULL REFERENCES events,
  label text NOT NULL,
  price int NOT NULL CHECK (price > 0),
  order_id int REFERENCES orders,
  PRIMARY KEY (event_id, label)
) WITH (fillfactor = 70);`

export const hall = `-- One concert with 20 rows of 20 seats, from A01 to T20.
-- chr(65) is the letter A, and lpad turns 7 into 07.
INSERT INTO events (title, starts_at)
VALUES ('Aurora, the Homecoming Concert', '2027-02-19 19:30+01');

INSERT INTO seats (event_id, label, price)
SELECT 1, chr(64 + r) || lpad(n::text, 2, '0'),
  CASE WHEN r <= 5 THEN 690 ELSE 490 END
FROM generate_series(1, 20) AS r,
  generate_series(1, 20) AS n;`

export const indexes = `CREATE INDEX free_seats
  ON seats (event_id, label)
  WHERE order_id IS NULL;

CREATE INDEX seats_of_order ON seats (order_id);

CREATE INDEX held_orders
  ON orders (held_until)
  WHERE status = 'held';`

export const hold = `CREATE FUNCTION hold_seats(
  p_key uuid, p_event int, p_buyer text, p_count int
) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_id int;
  v_found int;
  v_total int;
BEGIN
  INSERT INTO orders (request_key, event_id, buyer, held_until)
  VALUES (p_key, p_event, p_buyer,
    now() + interval '10 minutes')
  ON CONFLICT (request_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM orders
    WHERE request_key = p_key;
    RETURN v_id;
  END IF;

  WITH pick AS (
    SELECT label FROM seats
    WHERE event_id = p_event AND order_id IS NULL
    ORDER BY label
    LIMIT p_count
    FOR UPDATE SKIP LOCKED
  ), taken AS (
    UPDATE seats s SET order_id = v_id
    FROM pick
    WHERE s.event_id = p_event AND s.label = pick.label
    RETURNING s.price
  )
  SELECT COUNT(*), SUM(price) INTO v_found, v_total
  FROM taken;

  IF v_found < p_count THEN
    RAISE EXCEPTION 'Only % seats are free', v_found
      USING ERRCODE = 'NS001';
  END IF;

  UPDATE orders SET total = v_total WHERE id = v_id;
  RETURN v_id;
END;
$$;`

export const money = `CREATE TABLE payments (
  ref text PRIMARY KEY,
  order_id int NOT NULL REFERENCES orders,
  amount int NOT NULL,
  outcome text NOT NULL
    CHECK (outcome IN ('accepted', 'refund'))
);

CREATE UNIQUE INDEX paid_once
  ON payments (order_id)
  WHERE outcome = 'accepted';

CREATE TABLE tickets (
  event_id int NOT NULL,
  label text NOT NULL,
  order_id int NOT NULL REFERENCES orders,
  PRIMARY KEY (event_id, label),
  FOREIGN KEY (event_id, label) REFERENCES seats
);`

export const jobs = `CREATE TABLE jobs (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL,
  ref text NOT NULL REFERENCES payments,
  attempts int NOT NULL DEFAULT 0,
  taken_at timestamptz,
  done_at timestamptz,
  UNIQUE (kind, ref)
);`

export const pay = `CREATE FUNCTION take_payment(
  p_ref text, p_order int, p_amount int
) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_status text;
  v_total int;
  v_outcome text := 'refund';
BEGIN
  SELECT status, total INTO v_status, v_total
  FROM orders WHERE id = p_order
  FOR NO KEY UPDATE;

  IF v_status = 'held' AND v_total = p_amount THEN
    v_outcome := 'accepted';
  END IF;

  INSERT INTO payments (ref, order_id, amount, outcome)
  VALUES (p_ref, p_order, p_amount, v_outcome)
  ON CONFLICT (ref) DO NOTHING;

  IF NOT FOUND THEN
    SELECT outcome INTO v_outcome FROM payments
    WHERE ref = p_ref;
    RETURN v_outcome;
  END IF;

  IF v_outcome = 'accepted' THEN
    UPDATE orders SET status = 'paid' WHERE id = p_order;

    INSERT INTO tickets (event_id, label, order_id)
    SELECT event_id, label, order_id FROM seats
    WHERE order_id = p_order;

    INSERT INTO jobs (kind, ref) VALUES ('email', p_ref);
  ELSE
    INSERT INTO jobs (kind, ref) VALUES ('refund', p_ref);
  END IF;

  RETURN v_outcome;
END;
$$;`

export const release = `CREATE FUNCTION release_expired() RETURNS bigint
LANGUAGE sql AS $$
  WITH late AS (
    SELECT id FROM orders
    WHERE status = 'held' AND held_until < now()
    ORDER BY held_until
    LIMIT 100
    FOR NO KEY UPDATE SKIP LOCKED
  ), gone AS (
    UPDATE orders o SET status = 'expired'
    FROM late WHERE o.id = late.id
    RETURNING o.id
  ), freed AS (
    UPDATE seats s SET order_id = NULL
    FROM gone WHERE s.order_id = gone.id
    RETURNING s.label
  )
  SELECT COUNT(*) FROM freed;
$$;`

export const work = `CREATE FUNCTION claim_job() RETURNS SETOF jobs
LANGUAGE sql AS $$
  UPDATE jobs
  SET taken_at = now(), attempts = attempts + 1
  WHERE id = (
    SELECT id FROM jobs
    WHERE done_at IS NULL
      AND (taken_at IS NULL
        OR taken_at < now() - interval '5 minutes')
      AND attempts < 5
    ORDER BY id
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
$$;

CREATE FUNCTION finish_job(p_id int) RETURNS void
LANGUAGE sql AS $$
  UPDATE jobs SET done_at = now()
  WHERE id = p_id AND done_at IS NULL;
$$;`

export const log = `CREATE TABLE sales_log (
  at timestamptz NOT NULL DEFAULT now(),
  event_id int NOT NULL,
  order_id int NOT NULL,
  action text NOT NULL,
  amount int NOT NULL
) PARTITION BY RANGE (at);

CREATE TABLE sales_log_rest
  PARTITION OF sales_log DEFAULT;`

export const months = `CREATE FUNCTION prepare_months(p_ahead int) RETURNS int
LANGUAGE plpgsql SET timezone = 'UTC' AS $$
DECLARE
  v_from date;
  v_name text;
  v_made int := 0;
BEGIN
  FOR i IN 0..p_ahead LOOP
    v_from := date_trunc('month', now())
      + i * interval '1 month';
    v_name := 'sales_log_' || to_char(v_from, 'YYYY_MM');

    IF to_regclass(v_name) IS NULL THEN
      EXECUTE format(
        'CREATE TABLE %I PARTITION OF sales_log
         FOR VALUES FROM (%L) TO (%L)',
        v_name, v_from, v_from + interval '1 month'
      );
      v_made := v_made + 1;
    END IF;
  END LOOP;
  RETURN v_made;
END;
$$;

SELECT prepare_months(2);`

export const oldMonths = `-- Drops the months that are older than p_keep months.
-- The names sort like the dates, so comparing names is enough.
CREATE FUNCTION drop_old_months(p_keep int) RETURNS int
LANGUAGE plpgsql SET timezone = 'UTC' AS $$
DECLARE
  r record;
  v_gone int := 0;
BEGIN
  FOR r IN
    SELECT inhrelid::regclass::text AS part
    FROM pg_inherits
    WHERE inhparent = 'sales_log'::regclass
      AND inhrelid::regclass::text COLLATE "C"
        < 'sales_log_' || to_char(
          now() - p_keep * interval '1 month', 'YYYY_MM')
  LOOP
    EXECUTE format('DROP TABLE %I', r.part);
    v_gone := v_gone + 1;
  END LOOP;
  RETURN v_gone;
END;
$$;`

export const trigger = `CREATE FUNCTION log_order() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO sales_log (event_id, order_id, action, amount)
  VALUES (NEW.event_id, NEW.id, NEW.status, NEW.total);
  RETURN NEW;
END;
$$;

CREATE TRIGGER log_order
AFTER UPDATE OF status, total ON orders
FOR EACH ROW EXECUTE FUNCTION log_order();`

export const report = `CREATE INDEX paid_lines
  ON sales_log (at) INCLUDE (event_id, amount)
  WHERE action = 'paid';

CREATE FUNCTION takings(
  p_from timestamptz, p_to timestamptz
) RETURNS TABLE (title text, orders bigint, amount bigint)
LANGUAGE sql STABLE AS $$
  SELECT e.title, COUNT(*), SUM(l.amount)
  FROM sales_log l
  JOIN events e ON e.id = l.event_id
  WHERE l.action = 'paid'
    AND l.at >= p_from AND l.at < p_to
  GROUP BY e.id, e.title
  ORDER BY SUM(l.amount) DESC;
$$;`

export const audit = `CREATE VIEW problems AS
SELECT 'wrong tickets' AS problem, o.id AS order_id
FROM orders o
WHERE CASE WHEN o.status = 'paid' THEN o.total ELSE 0 END
  <> (SELECT COALESCE(SUM(s.price), 0)
      FROM tickets t
      JOIN seats s ON s.event_id = t.event_id
        AND s.label = t.label
        AND s.order_id = t.order_id
      WHERE t.order_id = o.id)
UNION ALL
SELECT 'wrong money', o.id
FROM orders o
WHERE CASE WHEN o.status = 'paid' THEN o.total ELSE 0 END
  <> (SELECT COALESCE(SUM(p.amount), 0)
      FROM payments p
      WHERE p.order_id = o.id AND p.outcome = 'accepted')
UNION ALL
SELECT 'seats not free', o.id
FROM orders o
WHERE o.status = 'expired'
  AND EXISTS (
    SELECT 1 FROM seats s WHERE s.order_id = o.id)
UNION ALL
SELECT 'forgotten refund', p.order_id
FROM payments p
WHERE p.outcome = 'refund'
  AND NOT EXISTS (
    SELECT 1 FROM jobs j
    WHERE j.ref = p.ref AND j.kind = 'refund');`

/** Comes after the learner's own code in the file: a short demo, and the rush to run at home. */
export const ending = `-- ------------------------------------------------------------
-- Try it: one buyer takes two seats, and pays twice by mistake
-- ------------------------------------------------------------
SELECT hold_seats('5b0c1f6e-8a43-4d1c-9c2e-7f1d2a90b311', 1, 'Astrid Berg', 2);
SELECT take_payment('bank-1', 1, 1380);
SELECT take_payment('bank-1', 1, 1380);  -- the same message again
SELECT * FROM takings(now() - interval '1 hour', now() + interval '1 hour');
SELECT * FROM problems;  -- no rows is what you want

-- ------------------------------------------------------------
-- The rush: helpers that behave like impatient people
-- ------------------------------------------------------------
-- A visitor clicks "Buy". The same number is the same page, so it has the same key.
CREATE FUNCTION rush_hold(p_page int, p_count int) RETURNS int
LANGUAGE plpgsql AS $$
BEGIN
  RETURN hold_seats(md5('page ' || p_page)::uuid, 1, 'visitor ' || p_page, p_count);
EXCEPTION WHEN SQLSTATE 'NS001' THEN
  RETURN 0;  -- not enough seats
END;
$$;

-- Most pay. Some pay a wrong amount, some pay again with a new number, some walk away.
CREATE FUNCTION rush_pay(p_order int, p_luck int) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_total int;
BEGIN
  SELECT total INTO v_total FROM orders WHERE id = p_order;
  IF NOT FOUND THEN
    RETURN 'no seats';
  ELSIF p_luck <= 60 THEN
    RETURN take_payment('rush-' || p_order, p_order, v_total);
  ELSIF p_luck <= 70 THEN
    RETURN take_payment('wrong-' || p_order, p_order, v_total - 1);
  ELSIF p_luck <= 80 THEN
    RETURN take_payment('again-' || p_order, p_order, v_total);
  END IF;
  -- Walks away: the ten minutes are over at once.
  UPDATE orders SET held_until = now() - interval '1 second'
  WHERE id = p_order AND status = 'held';
  RETURN 'left';
END;
$$;

-- To run the rush on your own computer, with a real PostgreSQL:
--
-- 1. Make an empty database and load this file:
--      createdb northlight
--      psql -d northlight -f my-ticket-sales.sql
--
-- 2. Save these seven lines, without the two dashes, as rush.sql:
--      \\set page random(1, 2000)
--      \\set seats random(1, 4)
--      \\set luck random(1, 100)
--      SELECT rush_hold(:page, :seats) AS o \\gset
--      SELECT rush_pay(:o, :luck);
--      SELECT release_expired();
--      SELECT finish_job(id) FROM claim_job();
--
-- 3. Send 50 buyers at the same time, 200 clicks each:
--      pgbench -n -c 50 -j 4 -t 200 -f rush.sql northlight
--
-- 4. Ask for problems. No rows means: no seat was sold twice, and no money is missing.
--      psql -d northlight -c "SELECT * FROM problems"
--      psql -d northlight -c "SELECT status, COUNT(*), SUM(total) FROM orders GROUP BY status"
--      psql -d northlight -c "SELECT outcome, COUNT(*), SUM(amount) FROM payments GROUP BY outcome"
--      psql -d northlight -c "SELECT COUNT(*) AS tickets FROM tickets"`
export const all = [base, seats, hall, indexes, hold, money, jobs, pay, release, work, log, months, oldMonths, trigger, report, audit]
