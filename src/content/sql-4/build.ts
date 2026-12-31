import type { Data, Db } from '../db.ts'
import { distances, nameOf } from './data.ts'

/** The final project. All payments are worked out from their number, so 20,000 rows here and a million rows later tell the same story. */
export const people = `CREATE TABLE accounts (
  id int PRIMARY KEY, name text NOT NULL, home_city text NOT NULL);
CREATE TABLE account_devices (
  account_id int NOT NULL, device text NOT NULL,
  PRIMARY KEY (account_id, device));
CREATE TABLE distances (
  from_city text NOT NULL, to_city text NOT NULL, km int NOT NULL,
  PRIMARY KEY (from_city, to_city));
INSERT INTO distances VALUES
  ${distances.rows.map((r) => `('${r[1]}', '${r[2]}', ${r[3]})`).reduce((a, x, i) => a + (i ? (i % 2 ? ', ' : ',\n  ') : '') + x, '')};

-- One account for every 50 payments
CREATE PROCEDURE make_people(total int)
LANGUAGE sql AS $$
  TRUNCATE accounts, account_devices;
  INSERT INTO accounts
  SELECT n,
    ${nameOf('n').replace(/((?:'[^']+', ){5}'[^']+',) /g, '$1\n      ')},
    (ARRAY['Lisbon', 'Porto', 'Madrid', 'Faro', 'Seville'])[n % 5 + 1]
  FROM generate_series(1, total / 50) n;
  INSERT INTO account_devices
  SELECT id, 'phone-' || id FROM accounts;
$$;`

export const payments = `CREATE TABLE payments (
  id int PRIMARY KEY,
  account_id int NOT NULL,
  amount int NOT NULL,
  channel text NOT NULL,
  city text NOT NULL,
  paid_at timestamp NOT NULL
);

CREATE PROCEDURE make_payments(total int)
LANGUAGE sql AS $$
  TRUNCATE payments;
  INSERT INTO payments
  SELECT n, a.id,
    8 + a.id % 40 + n % 23,
    CASE WHEN n % 3 = 0 THEN 'online' ELSE 'shop' END,
    CASE WHEN n % 3 = 0 THEN 'Madrid' ELSE a.home_city END,
    TIMESTAMP '2026-01-01' + n * (INTERVAL '100 days' / total)
  FROM generate_series(1, total) n
  JOIN accounts a
    ON a.id = n::bigint * 7919 % (total / 50) + 1;
$$;`

/** What happened to the accounts that somebody looked at. The letters: account, minutes after the start, amount, channel, city. */
export const cases = `-- Accounts that a person has checked, so the truth is known
CREATE TABLE known_cases (
  account_id int PRIMARY KEY, is_fraud boolean NOT NULL,
  note text NOT NULL);
INSERT INTO known_cases VALUES
  (11, true, 'stolen card'), (12, true, 'stolen card'),
  (21, true, 'split a large sum'), (22, true, 'split a large sum'),
  (31, true, 'copied card'), (32, true, 'copied card'),
  (41, true, 'ring of accounts'), (42, true, 'ring of accounts'),
  (43, true, 'ring of accounts'), (44, true, 'ring of accounts'),
  (51, true, 'small amounts, for weeks'),
  (111, false, 'snack machine'), (112, false, 'bought a laptop'),
  (113, false, 'couple with one phone'),
  (114, false, 'couple with one phone'),
  (115, false, 'drove from Lisbon to Porto'),
  (117, false, 'couple with one wallet'),
  (118, false, 'couple with one wallet, bought a sofa');

CREATE PROCEDURE plant_cases()
LANGUAGE sql AS $$
  -- Large but honest purchases, for one payment in a thousand
  UPDATE payments SET amount = amount + 300
  WHERE id % 1009 = 0 AND account_id > 200;

  INSERT INTO payments
  SELECT (SELECT MAX(id) FROM payments) + ROW_NUMBER() OVER (),
    account_id, amount, channel, city,
    TIMESTAMP '2026-03-20 10:00' + minute * INTERVAL '1 minute'
  FROM (
    SELECT a, m, 180 + m, 'online', 'Madrid'
    FROM generate_series(1, 8) m, (VALUES (11), (12)) v (a)
    UNION ALL
    SELECT a, m * 240, 990 - m * 10, 'online', 'Lisbon'
    FROM generate_series(1, 4) m, (VALUES (21), (22)) v (a)
    UNION ALL
    SELECT 111, m, 2, 'shop', 'Porto' FROM generate_series(1, 6) m
    UNION ALL
    SELECT 51, m * 1440, 9, 'online', 'Madrid'
    FROM generate_series(1, 9) m
    UNION ALL
    VALUES (31, 0, 24, 'shop', 'Porto'), (31, 25, 640, 'shop', 'Madrid'),
      (32, 0, 31, 'shop', 'Madrid'), (32, 0, 590, 'shop', 'Faro'),
      (41, 30, 700, 'online', 'Madrid'), (42, 45, 720, 'online', 'Madrid'),
      (112, 5, 949, 'shop', 'Madrid'),
      (115, 0, 20, 'shop', 'Lisbon'), (115, 200, 35, 'shop', 'Porto'),
      (117, 0, 18, 'shop', 'Porto'), (117, 5, 22, 'shop', 'Faro'),
      (118, 0, 27, 'shop', 'Faro'), (118, 9, 880, 'shop', 'Lisbon')
  ) t (account_id, minute, amount, channel, city);

  -- A ring that shares phones, a couple, and the tablet of a shop
  INSERT INTO account_devices VALUES
    (42, 'phone-41'), (43, 'phone-42'), (44, 'phone-43'),
    (114, 'phone-113');
  INSERT INTO account_devices
  SELECT n * 10, 'shop-tablet' FROM generate_series(12, 20) n;
$$;

CREATE PROCEDURE make_data(total int)
LANGUAGE sql AS $$
  CALL make_people(total);
  CALL make_payments(total);
  CALL plant_cases();
  ANALYZE accounts, account_devices, payments;
$$;

CALL make_data(20000);`

export const fr = {
  index: 'CREATE INDEX payments_account_time\nON payments (account_id, paid_at);',
  habits: `CREATE TABLE account_habits (
  account_id int PRIMARY KEY,
  payments int NOT NULL,
  median numeric NOT NULL,
  mad numeric NOT NULL
);

CREATE PROCEDURE refresh_habits()
LANGUAGE sql AS $$
  TRUNCATE account_habits;
  INSERT INTO account_habits (account_id, payments, median, mad)
  WITH middles AS (
    SELECT account_id,
      PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount) AS median
    FROM payments
    GROUP BY account_id
  )
  SELECT p.account_id, COUNT(*), m.median,
    PERCENTILE_CONT(0.5) WITHIN GROUP
      (ORDER BY ABS(p.amount - m.median))
  FROM payments p
  JOIN middles m ON m.account_id = p.account_id
  GROUP BY p.account_id, m.median;
$$;`,
  velocity: `CREATE VIEW rule_velocity AS
WITH pace AS (
  SELECT account_id,
    COUNT(*) OVER (PARTITION BY account_id ORDER BY paid_at
      RANGE BETWEEN INTERVAL '10 minutes' PRECEDING
      AND CURRENT ROW) AS n
  FROM payments
)
SELECT account_id, 'velocity' AS rule, 40 AS points,
  MAX(n) || ' payments in 10 minutes' AS reason
FROM pace
GROUP BY account_id
HAVING MAX(n) >= 5;`,
  limit: `CREATE VIEW rule_limit AS
WITH near AS (
  SELECT account_id,
    COUNT(*) OVER (PARTITION BY account_id ORDER BY paid_at
      RANGE BETWEEN INTERVAL '24 hours' PRECEDING
      AND CURRENT ROW) AS n
  FROM payments
  WHERE amount BETWEEN 900 AND 999
)
SELECT account_id, 'limit' AS rule, 40 AS points,
  MAX(n) || ' payments just below 1000 euros in a day' AS reason
FROM near
GROUP BY account_id
HAVING MAX(n) >= 3;`,
  travel: `CREATE VIEW rule_travel AS
WITH steps AS (
  SELECT account_id, city, paid_at,
    LAG(city) OVER w AS from_city,
    LAG(paid_at) OVER w AS from_time
  FROM payments
  WHERE channel = 'shop'
  WINDOW w AS (PARTITION BY account_id ORDER BY paid_at, id)
)
SELECT s.account_id, 'travel' AS rule, 40 AS points,
  MIN(s.from_city || ' to ' || s.city || ' too quickly') AS reason
FROM steps s
JOIN distances d ON d.from_city = s.from_city
  AND d.to_city = s.city
WHERE d.km
  > 900 * EXTRACT(EPOCH FROM s.paid_at - s.from_time) / 3600
GROUP BY s.account_id;`,
  ring: `CREATE VIEW rule_ring AS
WITH RECURSIVE shared AS (
  SELECT device FROM account_devices
  GROUP BY device
  HAVING COUNT(*) BETWEEN 2 AND 3
),
links AS (
  SELECT a.account_id AS one, b.account_id AS other
  FROM account_devices a
  JOIN shared s ON s.device = a.device
  JOIN account_devices b ON b.device = a.device
    AND b.account_id <> a.account_id
),
reach AS (
  SELECT one AS start, one AS account_id FROM links
  UNION
  SELECT r.start, l.other
  FROM reach r
  JOIN links l ON l.one = r.account_id
)
SELECT start AS account_id, 'ring' AS rule, 40 AS points,
  'one of ' || COUNT(*) || ' accounts that share phones' AS reason
FROM reach
GROUP BY start
HAVING COUNT(*) >= 3;`,
  unusual: `CREATE VIEW rule_unusual AS
SELECT p.account_id, 'unusual' AS rule, 20 AS points,
  'paid ' || MAX(p.amount) || ' euros, usually '
    || ROUND(MAX(h.median)) AS reason
FROM payments p
JOIN account_habits h ON h.account_id = p.account_id
WHERE p.amount > h.median + 10 * GREATEST(h.mad, 5)
GROUP BY p.account_id;`,
  run: `CREATE TABLE hits (
  account_id int NOT NULL,
  rule text NOT NULL,
  points int NOT NULL,
  reason text NOT NULL,
  PRIMARY KEY (account_id, rule)
);

CREATE PROCEDURE run_report()
LANGUAGE sql AS $$
  CALL refresh_habits();
  TRUNCATE hits;
  INSERT INTO hits (account_id, rule, points, reason)
  SELECT * FROM rule_velocity
  UNION ALL
  SELECT * FROM rule_limit
  UNION ALL
  SELECT * FROM rule_travel
  UNION ALL
  SELECT * FROM rule_ring
  UNION ALL
  SELECT * FROM rule_unusual;
$$;`,
  report: `CREATE VIEW scores AS
SELECT account_id, SUM(points) AS score,
  STRING_AGG(reason, '; ' ORDER BY points DESC, rule) AS reasons
FROM hits
GROUP BY account_id;

CREATE VIEW fraud_report AS
SELECT s.account_id, a.name, s.score, s.reasons
FROM scores s
JOIN accounts a ON a.id = s.account_id
WHERE s.score >= 50;`,
  quality: `CREATE VIEW quality AS
WITH judged AS (
  SELECT k.account_id, k.is_fraud, COALESCE(s.score, 0) AS score
  FROM known_cases k
  LEFT JOIN scores s ON s.account_id = k.account_id
)
SELECT l.limit_at,
  COUNT(*) FILTER (WHERE is_fraud AND score >= l.limit_at)
    AS caught,
  COUNT(*) FILTER (WHERE is_fraud AND score < l.limit_at)
    AS missed,
  COUNT(*) FILTER (WHERE NOT is_fraud AND score >= l.limit_at)
    AS false_alarms
FROM judged
CROSS JOIN (VALUES (20), (40), (50)) AS l (limit_at)
GROUP BY l.limit_at;`,
  worth: `CREATE VIEW rule_worth AS
SELECT h.rule, COUNT(*) AS hits,
  COUNT(*) FILTER (WHERE k.is_fraud) AS fraud,
  COUNT(*) FILTER (WHERE NOT k.is_fraud) AS honest,
  COUNT(*) FILTER (WHERE k.is_fraud IS NULL) AS unknown
FROM hits h
LEFT JOIN known_cases k ON k.account_id = h.account_id
GROUP BY h.rule;`,
}
export const ending = `-- Everything so far ran on 20,000 payments.
-- Now the same work on a million. This can take a minute.
CALL make_data(1000000);
CALL run_report();

-- How good are the rules on the cases we know?
SELECT * FROM quality ORDER BY limit_at;

-- Which rules are worth their work?
SELECT * FROM rule_worth ORDER BY rule;

-- The report: reasons to look, not proof
SELECT * FROM fraud_report ORDER BY score DESC, account_id;`

const seed = [people, payments, cases, ...Object.values(fr), 'CALL run_report();'].join('\n')
const show: Data = {
  payments: { cols: ['id', 'account_id', 'amount', 'channel', 'city', 'paid_at'], types: ['int', 'int', 'int', 'text', 'text', 'timestamp'], note: 'The first 5 of 20,052 rows.', rows: [[1, 320, 9, 'shop', 'Lisbon', '2026-01-01 00:07:12'], [2, 239, 49, 'shop', 'Seville', '2026-01-01 00:14:24'], [3, 158, 49, 'online', 'Madrid', '2026-01-01 00:21:36'], [4, 77, 49, 'shop', 'Madrid', '2026-01-01 00:28:48'], [5, 396, 49, 'shop', 'Porto', '2026-01-01 00:36:00']] },
  accounts: { cols: ['id', 'name', 'home_city'], types: ['int', 'text', 'text'], note: 'The first 4 of 400 rows.', rows: [[1, 'Ana Almeida', 'Porto'], [2, 'Rui Costa', 'Madrid'], [3, 'Marta Ferreira', 'Faro'], [4, 'Diego Garcia', 'Seville']] },
  known_cases: { cols: ['account_id', 'is_fraud', 'note'], types: ['int', 'boolean', 'text'], note: 'The first 6 of 18 rows. A person checked these.', rows: [[11, 'true', 'stolen card'], [12, 'true', 'stolen card'], [21, 'true', 'split a large sum'], [22, 'true', 'split a large sum'], [31, 'true', 'copied card'], [32, 'true', 'copied card']] },
  hits: { cols: ['account_id', 'rule', 'points', 'reason'], types: ['int', 'text', 'int', 'text'], note: 'The first 5 of 31 rows.', rows: [[11, 'unusual', 20, 'paid 188 euros, usually 32'], [11, 'velocity', 40, '8 payments in 10 minutes'], [12, 'unusual', 20, 'paid 188 euros, usually 33'], [12, 'velocity', 40, '8 payments in 10 minutes'], [21, 'limit', 40, '4 payments just below 1000 euros in a day']] },
}
export const finished: Db = { data: show, tables: Object.fromEntries(Object.entries(show).map(([t, d]) => [t, d.cols])), seed }
