import { chain } from '../chain.ts'
import { ask, check, gap, read, says, write } from '../make.ts'
import type { Step, Unit } from '../types.ts'
import { catalogue, doubtful, nights, swap } from './data.ts'

const layers: Step = { t: 'match', q: 'Three schemas, three promises. What do you find in each?', rows: [
  { label: '`raw`', answer: 'the files exactly as they came, all text', why: 'Nothing is repaired here, so you can always look up what was really sent.' },
  { label: '`clean`', answer: 'the same lines with types, tidy codes and no copies', why: 'Each repair is made once, in one place, and all later steps use it.' },
  { label: '`mart`', answer: 'facts and dimensions for the reports', why: 'This is the star. People who write reports look only here.' } ],
bank: ['facts and dimensions for the reports', 'the files exactly as they came, all text', 'the same lines with types, tidy codes and no copies'], done: 'Teams use other names too, such as staging or bronze, silver and gold. The idea is the same.' }

const raw = `CREATE SCHEMA raw;

CREATE TABLE raw.sales (
  row_id int GENERATED ALWAYS AS IDENTITY,
  receipt_no text,
  line_no text,
  machine text,
  product text,
  sold_at text,
  amount text,
  loaded_at timestamptz DEFAULT now()
);`
const rawRows = `INSERT INTO raw.sales
  (receipt_no, line_no, machine, product, sold_at, amount)
VALUES
  ('R-5501', '1', 'M-01', 'P-10', '2026-03-12 08:05', '45'),
  ('R-5501', '2', 'M-01', 'P-20', '2026-03-12 08:05', '35'),
  ('r-5502', '1', ' m-02', 'P-12', '2026-03-12 09:40', '1,250'),
  ('R-5503', '1', 'M-03', 'P-11', '2026-03-12 11:15', '60'),
  ('R-5503', '1', 'M-03', 'P-11', '2026-03-12 11:15', '60'),
  ('TEST', '1', 'M-99', 'P-00', '2026-03-12 12:00', '0'),
  ('R-5504', '1', 'M-01 ', 'p-30', '2026-03-12 17:30', '55'),
  ('R-5502', '1', 'M-02', 'P-12', '2026-03-12 09:40', '125');`
const clean = `CREATE SCHEMA clean;

CREATE VIEW clean.sales AS
WITH tidy AS (
  SELECT row_id,
    UPPER(TRIM(receipt_no)) AS receipt_no,
    line_no::int AS line_no,
    UPPER(TRIM(machine)) AS machine_code,
    UPPER(TRIM(product)) AS product_code,
    sold_at::timestamp::date AS sold_on,
    REPLACE(amount, ',', '')::int AS amount
  FROM raw.sales
  WHERE receipt_no <> 'TEST'
), numbered AS (
  SELECT *,
    ROW_NUMBER() OVER (PARTITION BY receipt_no, line_no
                       ORDER BY row_id DESC) AS n
  FROM tidy
)
SELECT receipt_no, line_no, machine_code, product_code,
  sold_on, amount
FROM numbered
WHERE n = 1;`

const upsert = `INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)
SELECT receipt_no, line_no, sold_on, amount
FROM clean_sales
ON CONFLICT (receipt_no, line_no) DO UPDATE
SET sold_on = excluded.sold_on,
  amount = excluded.amount;`
const dayGiven = `CREATE TABLE fact_day_sales (
  day date, machine_code text, amount int NOT NULL
);
INSERT INTO fact_day_sales VALUES
  ('2026-03-11', 'M-01', 340), ('2026-03-12', 'M-01', 90),
  ('2026-03-12', 'M-09', 500);
CREATE TABLE day_file (
  day date, machine_code text, amount int
);
INSERT INTO day_file VALUES
  ('2026-03-12', 'M-01', 120), ('2026-03-12', 'M-02', 75);`
const replaceDay = `BEGIN;

DELETE FROM fact_day_sales
WHERE day = '2026-03-12';

INSERT INTO fact_day_sales (day, machine_code, amount)
SELECT day, machine_code, amount
FROM day_file
WHERE day = '2026-03-12';

COMMIT;`
const wrap = `CREATE PROCEDURE load_sales()
LANGUAGE sql AS $$
  INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)
  SELECT receipt_no, line_no, sold_on, amount
  FROM clean_sales
  ON CONFLICT (receipt_no, line_no) DO UPDATE
  SET sold_on = excluded.sold_on,
    amount = excluded.amount;
$$;

CALL load_sales();`

const incremental = `CREATE PROCEDURE load_new_sales()
LANGUAGE sql AS $$
  INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)
  SELECT receipt_no, line_no, sold_on, amount
  FROM clean_sales
  WHERE batch_no > (SELECT COALESCE(MAX(batch_no), 0) FROM load_log)
  ON CONFLICT (receipt_no, line_no) DO UPDATE
  SET sold_on = excluded.sold_on,
    amount = excluded.amount;

  INSERT INTO load_log (batch_no, finished_on, line_count)
  SELECT batch_no, CURRENT_DATE, COUNT(*)
  FROM clean_sales
  WHERE batch_no > (SELECT COALESCE(MAX(batch_no), 0) FROM load_log)
  GROUP BY batch_no;
$$;`
const merge = `MERGE INTO dim_product d
USING export_products e ON e.product_code = d.product_code
WHEN MATCHED AND (e.name IS DISTINCT FROM d.name
  OR e.category IS DISTINCT FROM d.category) THEN
  UPDATE SET name = e.name, category = e.category
WHEN NOT MATCHED THEN
  INSERT (product_code, name, category)
  VALUES (e.product_code, e.name, e.category);`

const kindsOf: Step = { t: 'match', q: 'What does each check protect against?', rows: [
  { label: 'No receipt line is there twice', answer: 'doubled money', why: 'Uniqueness: a broken grain counts the same sale twice.' },
  { label: 'Every `machine_key` exists in the dimension', answer: 'sales that vanish in a join', why: 'Links: a key that points at nothing finds no partner, and a plain JOIN drops the sale.' },
  { label: 'The sum of a day equals the sum in the source', answer: 'anything lost or changed on the way', why: 'Reconciliation compares the end with the beginning, whatever happened in between.' },
  { label: 'The newest sale is from yesterday', answer: 'a load that quietly did not run', why: 'Freshness: old data looks as good as new data, until somebody looks at the date.' } ],
bank: ['a load that quietly did not run', 'anything lost or changed on the way', 'doubled money', 'sales that vanish in a join'], done: 'Four short queries, and most accidents of a warehouse are covered.' }

const quality = `CREATE VIEW quality_checks AS
SELECT 'lines twice' AS check_name, COUNT(*) AS problems
FROM (SELECT receipt_no, line_no
      FROM fact_sales
      GROUP BY receipt_no, line_no
      HAVING COUNT(*) > 1) t
UNION ALL
SELECT 'keys without machine', COUNT(*)
FROM fact_sales f
WHERE NOT EXISTS (SELECT 1 FROM dim_machine m
                  WHERE m.machine_key = f.machine_key)
UNION ALL
SELECT 'missing lines', COUNT(*)
FROM clean_sales c
WHERE NOT EXISTS (SELECT 1 FROM fact_sales f
                  WHERE f.receipt_no = c.receipt_no
                    AND f.line_no = c.line_no);`

export const unit4: Unit = { title: 'The nightly load', lessons: [
  { id: 'warehousing-15', title: 'First take everything in', summary: 'Raw files, clean rows, three layers', steps: [
    read('Do not argue at the door', 'The machines send lines of text, with spaces, small letters, commas in numbers, copies and test lines. If the first table is strict, one bad line stops the whole night.\n\nSo a **staging** table takes in everything: all columns are `text`, and nothing is required. `row_id` remembers which line came later. Cleaning is the next step, not this one.', `SELECT row_id, receipt_no, machine, product, amount
FROM raw_sales
ORDER BY row_id;`, { db: 'feed' }),
    layers,
    ...chain('', [{ t: 'build', q: 'Create the schema `raw`, and in it the table `raw.sales`.\n\n`row_id` counts by itself. `receipt_no`, `line_no`, `machine`, `product`, `sold_at` and `amount` are all text, and none is required. `loaded_at` is a moment, normally now.', start: 'CREATE SCHEMA raw;\n\nCREATE TABLE raw.sales (\n  row_id int GENERATED ALWAYS AS IDENTITY,\n  \n);', solution: raw, hint: 'Each line looks like `receipt_no text,`. The last one is `timestamptz` with a DEFAULT.', done: 'The door is open. `loaded_at` will tell you one day which night brought a strange line.', checks: [
      check('It takes in anything', 'We added a line with an amount of "1,250" and a machine in small letters. All six columns must be `text`, with the names of the task.', "INSERT INTO raw.sales (receipt_no, line_no, machine, product, sold_at, amount) VALUES ('r-1', 'one', ' m-02', 'P-12', 'yesterday', '1,250'); SELECT receipt_no, line_no, machine, product, sold_at, amount FROM raw.sales", swap(raw, 'amount text', 'amount int')),
      check('Even an empty line', 'A line without values was refused. Leave NOT NULL and keys away.', 'INSERT INTO raw.sales (receipt_no) VALUES (NULL); SELECT COUNT(*) FROM raw.sales', swap(raw, 'receipt_no text', 'receipt_no text NOT NULL')),
      check('Lines are numbered and dated', '`row_id` should count by itself, and `loaded_at` should be the current moment.', "INSERT INTO raw.sales (receipt_no) VALUES ('a'), ('b'); SELECT row_id, loaded_at <= now() FROM raw.sales ORDER BY row_id", swap(raw, ' DEFAULT now()', '')) ] }]),
    read('Number the copies', 'Receipt R-5503 came twice. Which line do you keep? You need a number for each copy: 1 for the newest, 2 for the one before.\n\n`ROW_NUMBER()` gives it. After `OVER` you say the rules: `PARTITION BY` starts again at 1 for each line of a receipt, and `ORDER BY` decides who comes first. Unlike GROUP BY, no row disappears. This is a **window function**.', `SELECT row_id, receipt_no, line_no, amount,
  ROW_NUMBER() OVER (PARTITION BY receipt_no, line_no
                     ORDER BY row_id DESC) AS n
FROM raw_sales
ORDER BY receipt_no, line_no, n;`, { db: 'feed' }),
    write('Keep only the newest copy. WHERE cannot see a window function, so number the rows in a WITH step first, and filter below it.\n\nLeave out the receipt `TEST`, and treat `r-5502` and `R-5502` as the same receipt. Show the tidy `receipt_no` in capital letters, `line_no` and `row_id`, sorted by receipt and line.', { db: 'feed', solution: `WITH numbered AS (
  SELECT row_id, UPPER(TRIM(receipt_no)) AS receipt_no, line_no,
    ROW_NUMBER() OVER (
      PARTITION BY UPPER(TRIM(receipt_no)), line_no
      ORDER BY row_id DESC) AS n
  FROM raw_sales
  WHERE receipt_no <> 'TEST'
)
SELECT receipt_no, line_no, row_id
FROM numbered
WHERE n = 1
ORDER BY receipt_no, line_no;`, ordered: true, names: true, hint: 'Clean inside the PARTITION BY too. Otherwise the small r makes another group.', done: 'Eight lines came in, and five are left: one copy, one correction and one test are gone.', mistakes: [
      [/order by row_id\s*\)/i, 'This keeps the **oldest** copy. R-5502 was sent again with a corrected amount, and that later line should win. Sort by `row_id DESC`.', "WITH numbered AS (SELECT row_id, UPPER(TRIM(receipt_no)) AS receipt_no, line_no, ROW_NUMBER() OVER (PARTITION BY UPPER(TRIM(receipt_no)), line_no ORDER BY row_id) AS n FROM raw_sales WHERE receipt_no <> 'TEST') SELECT receipt_no, line_no, row_id FROM numbered WHERE n = 1 ORDER BY receipt_no, line_no;"],
      [/partition by receipt_no/i, 'The raw text is numbered, so `r-5502` and `R-5502` count as two receipts. Use `UPPER(TRIM(receipt_no))` inside PARTITION BY, or tidy the text in an earlier step.', "WITH numbered AS (SELECT row_id, UPPER(TRIM(receipt_no)) AS receipt_no, line_no, ROW_NUMBER() OVER (PARTITION BY receipt_no, line_no ORDER BY row_id DESC) AS n FROM raw_sales WHERE receipt_no <> 'TEST') SELECT receipt_no, line_no, row_id FROM numbered WHERE n = 1 ORDER BY receipt_no, line_no;"],
      [/^(?!.*test)/i, 'The test line is still there. Leave out the receipt `TEST`.', 'WITH numbered AS (SELECT row_id, UPPER(TRIM(receipt_no)) AS receipt_no, line_no, ROW_NUMBER() OVER (PARTITION BY UPPER(TRIM(receipt_no)), line_no ORDER BY row_id DESC) AS n FROM raw_sales) SELECT receipt_no, line_no, row_id FROM numbered WHERE n = 1 ORDER BY receipt_no, line_no;'] ] }),
    ...chain(raw, [{ t: 'build', given: rawRows, q: 'The night brought eight lines. Create the schema `clean` and the view `clean.sales`, with one row for each line of a receipt:\n\n`receipt_no`, `machine_code`, `product_code`: capital letters, no spaces around them\n\n`line_no`, `amount`: whole numbers. `sold_on`: a date\n\nLeave out `TEST`. If a line came more than once, the highest `row_id` wins.', start: 'CREATE SCHEMA clean;\n\nCREATE VIEW clean.sales AS\nWITH tidy AS (\n  SELECT row_id,\n    \n  FROM raw.sales\n  \n), numbered AS (\n  \n)\nSELECT receipt_no, line_no, machine_code, product_code,\n  sold_on, amount\nFROM numbered\n', solution: clean, hint: "Tidy first, number second. `REPLACE(amount, ',', '')::int` removes the comma, and `sold_at::timestamp::date` cuts off the time.", done: 'All repairs stand in one place. If a rule changes, you change this view and load again from `raw`.', checks: [
      check('Five lines, each once', 'R-5503 came twice and R-5502 was corrected. Number the copies by tidy receipt and line, and keep number 1.', 'SELECT receipt_no, line_no FROM clean.sales ORDER BY 1, 2', swap(clean, '\nWHERE n = 1', '')),
      check('The correction wins', 'R-5502 was first sent with 1,250 and later with 125. The higher `row_id` is right.', "SELECT line_no + 0, amount + 0 FROM clean.sales WHERE receipt_no = 'R-5502'", swap(clean, 'row_id DESC', 'row_id')),
      check('Codes are tidy', 'Machine and product need UPPER and TRIM. Otherwise the lookup of the keys will miss them.', 'SELECT receipt_no, machine_code, product_code FROM clean.sales ORDER BY 1, line_no', swap(clean, 'UPPER(TRIM(product))', 'TRIM(product)')),
      check('Dates and numbers have types', 'We added a day to `sold_on` and 1 to `amount`. Turn the text into a date and a whole number.', "SELECT receipt_no, sold_on + 1, pg_typeof(sold_on)::text, amount + 1 FROM clean.sales ORDER BY 1, line_no", swap(clean, 'sold_at::timestamp::date', 'LEFT(sold_at, 10)').replace("REPLACE(amount, ',', '')::int AS amount", "REPLACE(amount, ',', '')::int AS amount").replace('LEFT(sold_at, 10) AS sold_on', "sold_at::timestamp + INTERVAL '0 day' AS sold_on").replace('sold_on, amount\nFROM numbered', 'sold_on::text AS sold_on, amount\nFROM numbered')) ] }]),
    ask('The clean rows are in the star now. Why keep `raw.sales` at all?', [
      ['If a cleaning rule was wrong, you repair the rule and load again from the original lines', 'Right. Also, when somebody asks "where does this number come from", you can show the line that was sent.'],
      ['The reports read from it', 'Nobody should report from raw text. Its copies and test lines would be counted.'],
      ['PostgreSQL needs it for the view', 'A view does need its table, but you could copy the clean rows into a table and drop the rest. The reason is safety, not technology.'] ]) ] },

  { id: 'warehousing-16', title: 'Loads that can run twice', summary: 'The same night, the same result', steps: [
    read('The night that ran twice', 'At 2:10 the server restarts in the middle of the load. Someone starts the load again in the morning. With a plain INSERT, the money is there twice.\n\nIt will happen, so plan for it. A load that gives the same result however often it runs is called **idempotent**. That is the most important word of this unit.', `CREATE TABLE fact_day (day date, amount int);

INSERT INTO fact_day VALUES ('2026-03-12', 500);
INSERT INTO fact_day VALUES ('2026-03-12', 500);

SELECT day, SUM(amount) AS revenue
FROM fact_day
GROUP BY day;`, { db: 'blank' }),
    read('Insert, or update', 'If the grain is a primary key, the table notices repeats. `ON CONFLICT` says what to do then:\n\n`DO NOTHING` keeps the old row. `DO UPDATE` overwrites it. The new values are called `excluded`, because their INSERT was turned away.\n\nThe columns in brackets must be a primary key or UNIQUE. People call this an **upsert**.', `INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)
VALUES ('R-5502', 1, '2026-03-12', 125),
       ('R-5601', 1, '2026-03-13', 90)
ON CONFLICT (receipt_no, line_no) DO UPDATE
SET amount = excluded.amount;

SELECT * FROM fact_sales ORDER BY receipt_no, line_no;`, { db: 'nights' }),
    says('R-5502 is in the table with 1250. What does this return?', `INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)
VALUES ('R-5502', 1, '2026-03-12', 125)
ON CONFLICT (receipt_no, line_no) DO NOTHING;

SELECT COUNT(*), MAX(amount) FROM fact_sales;`, [
      ['4 | 1250', 'Right. DO NOTHING keeps the old row, so the correction is lost. It fits facts that never change.'],
      ['4 | 125', 'DO UPDATE would have changed the amount. DO NOTHING leaves the old 1250.'],
      ['5 | 1250', 'The receipt line exists already, so no new row is added.'] ], { db: 'nights' }),
    ...chain(nights.seed, [{ t: 'build', given: "UPDATE clean_sales\nSET sold_on = '2026-03-11'\nWHERE receipt_no = 'R-5503';", q: 'The office found that R-5503 was sold a day earlier, on 11 March.\n\nLoad all rows of `clean_sales` into `fact_sales`: `receipt_no`, `line_no`, `sold_on` and `amount`.\n\nWhen a line is there already, take over its new `sold_on` and `amount`. A second run must change nothing.', start: 'INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)\nSELECT ', solution: upsert, hint: 'After the SELECT: `ON CONFLICT (...) DO UPDATE SET column = excluded.column`.', done: 'Three new lines, two corrections, and you can press the button as often as you like.', checks: [
      check('Seven lines are there', 'Four lines were there, and three are new. Load all rows of `clean_sales`.', 'SELECT receipt_no, line_no FROM fact_sales ORDER BY 1, 2', swap(upsert, 'FROM clean_sales\n', "FROM clean_sales\nWHERE sold_on < '2026-03-13'\n")),
      check('The correction arrived', 'R-5502 should show 125 now, and not 1250. Use DO UPDATE.', "SELECT amount FROM fact_sales WHERE receipt_no = 'R-5502'", upsert.replace(/DO UPDATE[\s\S]*/, 'DO NOTHING;')),
      check('The corrected day arrived', 'R-5503 was sold on 11 March, and your table still says 12 March. Set `sold_on` from `excluded` as well.', "SELECT sold_on FROM fact_sales WHERE receipt_no = 'R-5503'", swap(upsert, 'sold_on = excluded.sold_on,\n  ', '')) ] }]),
    read('Or replace the whole day', 'Some facts have no good key, or the source deletes lines, and an upsert never deletes. Then use the other pattern: **delete the day, and insert it again**.\n\nBoth statements belong into one transaction. If the second one fails, the DELETE is taken back, and no report ever sees an empty day.', `BEGIN;
DELETE FROM fact_sales WHERE sold_on = '2026-03-12';
INSERT INTO fact_sales
SELECT receipt_no, line_no, sold_on, amount
FROM clean_sales
WHERE sold_on = '2026-03-12';
COMMIT;

SELECT sold_on, COUNT(*), SUM(amount)
FROM fact_sales
GROUP BY sold_on;`, { db: 'nights' }),
    ...chain('', [{ t: 'build', given: dayGiven, q: 'The file for **12 March 2026** came again, in `day_file`. M-01 has another amount now, M-02 is new, and M-09 was a mistake that is not in the file any more.\n\nReplace this day in `fact_day_sales`, in one transaction. Other days stay as they are.', start: 'BEGIN;\n\n\n\nCOMMIT;', solution: replaceDay, hint: 'DELETE with the day in its WHERE, then INSERT with SELECT from `day_file`.', done: 'M-09 is gone. An upsert would have kept its 500 for ever.', checks: [
      check('The day looks like the file', '12 March should have M-01 with 120 and M-02 with 75, and nothing else.', "SELECT machine_code, amount FROM fact_day_sales WHERE day = '2026-03-12' ORDER BY 1", swap(replaceDay, "DELETE FROM fact_day_sales\nWHERE day = '2026-03-12';", "DELETE FROM fact_day_sales\nWHERE day = '2026-03-12' AND machine_code = 'M-01';")),
      check('Other days are untouched', 'The 340 of 11 March disappeared or changed. Your DELETE needs the day in its WHERE.', "SELECT machine_code, amount FROM fact_day_sales WHERE day = '2026-03-11'", swap(replaceDay, "\nWHERE day = '2026-03-12';\n\nINSERT", ';\n\nINSERT')),
      check('It is saved', 'The work must end with COMMIT. We called ROLLBACK after your code, and the new rows were gone.', 'ROLLBACK; SELECT SUM(amount) FROM fact_day_sales', swap(replaceDay, 'COMMIT;', '')) ] }]),
    read('Give the load a name', 'A load is run every night, so save it in the database. A **procedure** is a list of statements with a name. `CALL` runs it.\n\nThe statements stand between two `$$`. All of them run in one transaction, so half a load cannot stay behind. Later a program, or a scheduler such as cron, needs to send only one line.', `CREATE PROCEDURE add_test_batch()
LANGUAGE sql AS $$
  INSERT INTO load_log VALUES (99, '2026-03-14', 0);
$$;

CALL add_test_batch();

SELECT * FROM load_log ORDER BY batch_no;`, { db: 'nights' }),
    ...chain(nights.seed, [{ t: 'build', q: 'Put the upsert from before into the procedure `load_sales`, and call it once.\n\nIt loads all rows of `clean_sales` into `fact_sales`, and takes over `sold_on` and `amount` for lines that exist.', start: 'CREATE PROCEDURE load_sales()\nLANGUAGE sql AS $$\n  \n$$;\n\n', solution: wrap, hint: 'The whole INSERT goes between the two `$$`, with its semicolon. After the last semicolon of the procedure, write the CALL.', done: 'One word starts the night. The rules are inside, where everybody finds the same ones.', checks: [
      check('It was called', 'There should be seven lines in `fact_sales`. Add `CALL load_sales();` at the end.', 'SELECT COUNT(*) FROM fact_sales', swap(wrap, '\n\nCALL load_sales();', '')),
      check('It can run again', 'We called it once more, and it failed or changed the money.', 'CALL load_sales(); SELECT COUNT(*), SUM(amount) FROM fact_sales', wrap.replace(/  ON CONFLICT[\s\S]*?excluded\.amount;/, '  WHERE batch_no = 2 AND sold_on > \'2026-03-12\' OR receipt_no = \'R-5490\';\n  UPDATE fact_sales SET amount = 125 WHERE amount = 1250;')),
      check('It brings tomorrow\'s lines', 'We added a new line and a correction to `clean_sales`, then called the procedure. The load should stand between the two `$$`.', "INSERT INTO clean_sales VALUES ('R-5700', 1, '2026-03-14', 55, 3); UPDATE clean_sales SET amount = 65 WHERE receipt_no = 'R-5503'; CALL load_sales(); SELECT receipt_no, amount FROM fact_sales ORDER BY 1, line_no", wrap.replace(/DO UPDATE[\s\S]*?excluded\.amount;/, 'DO NOTHING;').replace('CALL load_sales();', "CALL load_sales();\nUPDATE fact_sales SET amount = 125 WHERE receipt_no = 'R-5502';")) ] }]) ] },

  { id: 'warehousing-17', title: 'Only what is new', summary: 'Watermarks and MERGE', steps: [
    read('A mark on the wall', 'Loading three years again every night is safe, but slow. An **incremental** load takes only what is new.\n\nIt remembers how far it came. This point is the **watermark**, and it lives in a small table, `load_log`. Here each delivery has a number, `batch_no`. Tonight\'s load takes all batches above the last number in the log, then writes down the new one.', `SELECT receipt_no, line_no, sold_on, batch_no
FROM clean_sales
WHERE batch_no > (SELECT MAX(batch_no) FROM load_log)
ORDER BY receipt_no;`, { db: 'nights' }),
    ask('A colleague uses the day of the sale as the watermark: "Take all sales after the newest `sold_on` in the fact table." What goes wrong?', [
      ['A sale of 8 March that arrives today is older than the mark, so it is never loaded', 'Right. R-5490 is such a sale. The watermark must follow the **arrival**: a batch number, or the time of loading.'],
      ['Nothing, days only go up', 'Days do, but deliveries do not come in that order. An offline machine sends old sales.'],
      ['All sales are loaded twice', 'The filter lets through too little, not too much. That is worse, because no error and no key stops it.'] ], { db: 'nights' }),
    write('See the damage. Which lines of `clean_sales` would the colleague miss? They are in the new batch 2, but their `sold_on` is **not later** than the newest `sold_on` in `fact_sales`. Show `receipt_no`, `sold_on` and `amount`, sorted by receipt.', { db: 'nights', solution: `SELECT receipt_no, sold_on, amount
FROM clean_sales
WHERE batch_no = 2
  AND sold_on <= (SELECT MAX(sold_on) FROM fact_sales)
ORDER BY receipt_no;`, ordered: true, names: true, hint: 'Two conditions: the batch, and the day compared with a MAX from the other table.', done: 'One late sale and one correction, both lost without a message.', mistakes: [
      [/sold_on </i, 'R-5502 has the same day as the newest sale, and "after that day" does not include it. Use `<=`.', 'SELECT receipt_no, sold_on, amount FROM clean_sales WHERE batch_no = 2 AND sold_on < (SELECT MAX(sold_on) FROM fact_sales) ORDER BY receipt_no;'],
      [/sold_on >/i, 'These are the lines that the colleague **does** load. Turn the comparison around.', 'SELECT receipt_no, sold_on, amount FROM clean_sales WHERE batch_no = 2 AND sold_on > (SELECT MAX(sold_on) FROM fact_sales) ORDER BY receipt_no;'] ] }),
    ...chain(nights.seed, [{ t: 'build', q: 'Write the procedure `load_new_sales` with two statements:\n\n**1.** Upsert into `fact_sales` only the lines whose `batch_no` is above the highest one in `load_log`. If the log is empty, take all.\n\n**2.** Add one row to `load_log` for each of these batches: the `batch_no`, `CURRENT_DATE`, and the number of its lines.', start: 'CREATE PROCEDURE load_new_sales()\nLANGUAGE sql AS $$\n  INSERT INTO fact_sales (receipt_no, line_no, sold_on, amount)\n  \n\n  INSERT INTO load_log (batch_no, finished_on, line_count)\n  \n$$;', solution: incremental, hint: 'The same condition stands in both statements: `batch_no > (SELECT COALESCE(MAX(batch_no), 0) FROM load_log)`. The log comes second, because it moves the mark.', done: 'Data and mark move together, in one transaction. If the load fails, the mark stays where it was.', checks: [
      check('The new batch arrives', 'After a call, the lines of batch 2 should be in `fact_sales`, with the correction of R-5502.', 'CALL load_new_sales(); SELECT receipt_no, line_no, sold_on, amount FROM fact_sales ORDER BY 1, 2', incremental.replace(/DO UPDATE[\s\S]*?excluded\.amount;/, 'DO NOTHING;')),
      check('Only the new batch is touched', 'We changed a line of the old batch 1. It should not be loaded again. Compare `batch_no` with the log.', "UPDATE clean_sales SET amount = 999 WHERE receipt_no = 'R-5503'; CALL load_new_sales(); SELECT amount FROM fact_sales WHERE receipt_no = 'R-5503'", swap(incremental, '\n  WHERE batch_no > (SELECT COALESCE(MAX(batch_no), 0) FROM load_log)\n  ON CONFLICT', '\n  ON CONFLICT')),
      check('The log knows the batch', 'There should be a row for batch 2 with 4 lines. Group by `batch_no`.', 'CALL load_new_sales(); SELECT batch_no, finished_on = CURRENT_DATE, line_count FROM load_log WHERE batch_no > 1', swap(incremental, 'COUNT(*)', 'MAX(line_no)')),
      check('A second call finds nothing', 'We called it twice, and it failed or wrote into the log again.', 'CALL load_new_sales(); CALL load_new_sales(); SELECT COUNT(*) FROM load_log', incremental.replace(/WHERE batch_no > \(SELECT COALESCE\(MAX\(batch_no\), 0\) FROM load_log\)\n  GROUP BY/, 'WHERE batch_no = 2\n  GROUP BY')),
      check('It works with an empty log', 'On the first night, `load_log` is empty and MAX gives NULL. Use COALESCE with 0.', 'DELETE FROM load_log; DELETE FROM fact_sales; CALL load_new_sales(); SELECT COUNT(*) FROM fact_sales', swap(incremental, 'COALESCE(MAX(batch_no), 0) FROM load_log)\n  ON', 'MAX(batch_no) FROM load_log)\n  ON')) ] }]),
    read('MERGE: several rules in one statement', '`MERGE` compares a target with a source and has a rule for each case. **Matched** rows can be updated, and rows that are **not matched** can be inserted.\n\nIt needs no unique key, and it can have extra conditions with AND. Many large warehouses know it too. PostgreSQL has it since version 15.', `MERGE INTO dim_product d
USING export_products e ON e.product_code = d.product_code
WHEN MATCHED THEN
  UPDATE SET name = e.name
WHEN NOT MATCHED THEN
  INSERT (product_code, name, category)
  VALUES (e.product_code, e.name, e.category);

SELECT product_code, name FROM dim_product ORDER BY product_code;`, { db: 'catalogue' }),
    gap('Bring in only the products that are new, and leave the others alone. Complete the statement.', `MERGE INTO dim_product d
___ export_products e ON e.product_code = d.product_code
WHEN ___ THEN
  INSERT (product_code, name, category)
  VALUES (e.product_code, e.name, e.category);`, 'With only one rule, MERGE does the work of a careful INSERT.', [
      [['USING', 'After INTO comes the target, after USING the source.'], ['FROM', 'MERGE does not know FROM here. The source stands after USING.'], ['JOIN', 'It works like a join, but the word is USING.']],
      [['NOT MATCHED', 'These rows of the source have no partner in the target yet.'], ['MATCHED', 'Matched rows exist already. For them, only UPDATE, DELETE or DO NOTHING are allowed.'], ['NEW', 'There is no such word here. The two cases are MATCHED and NOT MATCHED.']] ], { db: 'catalogue' }),
    ...chain(catalogue.seed, [{ t: 'build', q: 'Load the products with one MERGE, as type 1. The key is `product_code`.\n\nUpdate `name` and `category` only when at least one of them **differs**. Insert new products. P-20 is not in the export, and it stays, because old sales need it.', start: 'MERGE INTO dim_product d\nUSING export_products e ON e.product_code = d.product_code\n', solution: merge, hint: '`WHEN MATCHED AND (... IS DISTINCT FROM ... OR ...) THEN UPDATE SET ...`, then the rule for NOT MATCHED.', done: 'Cold Coffee has its second f, Tuna Bun is new, and the two rows without a change were not written again.', checks: [
      check('Names and categories are right', 'Cold Coffee should be corrected, and the others should look as before.', "SELECT product_code, name, category FROM dim_product WHERE product_code <> 'P-31' ORDER BY 1", merge.replace(/WHEN MATCHED AND[\s\S]*?e\.category\n/, '')),
      check('The new product is there', 'P-31, Tuna Bun, Fresh, should be in the dimension. Add `WHEN NOT MATCHED THEN INSERT`.', "SELECT product_code, name, category FROM dim_product WHERE product_code = 'P-31'", merge.replace(/\nWHEN NOT MATCHED[\s\S]*/, ';')),
      check('Unchanged rows are not written', 'Only P-11 has a difference, but other rows were written too. Add a condition after `WHEN MATCHED AND`.', `SELECT product_code FROM dim_product WHERE xmin = (SELECT xmin FROM dim_product WHERE product_code = 'P-31') AND product_code <> 'P-31' ORDER BY 1`, merge.replace(/ AND \(e\.name[\s\S]*?d\.category\)/, '')) ] }]),
    ask('The export contains P-11 twice, with two different names. What does MERGE do?', [
      ['It stops with an error, because one row of the target cannot be changed twice', 'Right. It cannot know which name should win, and it does not guess. Remove copies in the clean layer first, with ROW_NUMBER.'],
      ['It takes the last one', 'There is no "last" without a rule for the order. PostgreSQL refuses to choose.'],
      ['It adds a second P-11', 'P-11 is matched, so the rule for new rows does not apply to it.'] ]) ] },

  { id: 'warehousing-18', title: 'Trust, but check', summary: 'Queries that look for trouble', steps: [
    read('Wrong numbers look normal', 'A broken load rarely shows an error. It shows a number, a little too high or too low, and somebody makes a decision with it.\n\nSo after each load, small queries look for trouble. A good check answers one question: **how many problems?** Zero is good. This one compares the count of lines with the count of different lines.', `SELECT COUNT(*) AS lines,
  COUNT(DISTINCT (receipt_no, line_no)) AS different_lines
FROM fact_sales;`, { db: 'doubtful' }),
    kindsOf,
    write('This warehouse has no primary keys, as in many cloud systems. Find lines that are in `fact_sales` more than once. Show `receipt_no`, `line_no` and how often as `times`.', { db: 'doubtful', solution: `SELECT receipt_no, line_no, COUNT(*) AS times
FROM fact_sales
GROUP BY receipt_no, line_no
HAVING COUNT(*) > 1;`, names: true, hint: 'Group by the grain, and keep the groups with more than one row.', done: 'The grain is the thing to group by. That is one more reason to write it down.', mistakes: [
      [/group by receipt_no having/i, 'R-5605 has two different lines, and that is fine. The grain is receipt **and** line.', 'SELECT receipt_no, MIN(line_no) AS line_no, COUNT(*) AS times FROM fact_sales GROUP BY receipt_no HAVING COUNT(*) > 1;'],
      [/^(?!.*having)/i, 'This shows all lines. Keep the groups that have more than one row.', 'SELECT receipt_no, line_no, COUNT(*) AS times FROM fact_sales GROUP BY receipt_no, line_no;'] ] }),
    write('Now the strongest check: compare with the source, day by day. Show `sold_on`, the sum in `clean_sales` as `source`, and the sum in `fact_sales` as `warehouse`, but **only days where they differ**. A day can be missing completely on one side: show 0 there. Sort by day.', { db: 'doubtful', solution: `WITH s AS (
  SELECT sold_on, SUM(amount) AS total
  FROM clean_sales GROUP BY sold_on
), w AS (
  SELECT sold_on, SUM(amount) AS total
  FROM fact_sales GROUP BY sold_on
)
SELECT COALESCE(s.sold_on, w.sold_on) AS sold_on,
  COALESCE(s.total, 0) AS source,
  COALESCE(w.total, 0) AS warehouse
FROM s
FULL JOIN w ON w.sold_on = s.sold_on
WHERE s.total IS DISTINCT FROM w.total
ORDER BY 1;`, ordered: true, names: true, hint: 'One total for each day on both sides, then a FULL JOIN. `IS DISTINCT FROM` also notices a side that is NULL.', done: 'One day too high by 25, and one day that never arrived. A manager might need weeks to notice that. The query needs a moment.', mistakes: [
      [/<>|!=/i, 'A missing day gives NULL, and `<>` has no answer for NULL. So 16 March is not reported. Use IS DISTINCT FROM.', 'WITH s AS (SELECT sold_on, SUM(amount) AS total FROM clean_sales GROUP BY sold_on), w AS (SELECT sold_on, SUM(amount) AS total FROM fact_sales GROUP BY sold_on) SELECT COALESCE(s.sold_on, w.sold_on) AS sold_on, COALESCE(s.total, 0) AS source, COALESCE(w.total, 0) AS warehouse FROM s FULL JOIN w ON w.sold_on = s.sold_on WHERE s.total <> w.total ORDER BY 1;'],
      [/^(?!.*(left|full|right) (outer )?join)/i, 'A plain JOIN drops a day that is missing on one side, and that is the worst mistake of all. Use FULL JOIN.', 'WITH s AS (SELECT sold_on, SUM(amount) AS total FROM clean_sales GROUP BY sold_on), w AS (SELECT sold_on, SUM(amount) AS total FROM fact_sales GROUP BY sold_on) SELECT s.sold_on, s.total AS source, w.total AS warehouse FROM s JOIN w ON w.sold_on = s.sold_on WHERE s.total IS DISTINCT FROM w.total ORDER BY 1;'] ] }),
    read('Look at the next version', 'History needs a check too: each version should end on the day on which the next one starts. A gap loses sales, and an overlap doubles them.\n\n`LEAD` is a window function that brings a value from the **next** row. `PARTITION BY` stays inside one machine, `ORDER BY` says what "next" means. The last version has no next one, so it gets NULL.', `SELECT machine_code, valid_from, valid_to,
  LEAD(valid_from) OVER (PARTITION BY machine_code
                         ORDER BY valid_from) AS next_from
FROM dim_machine
ORDER BY machine_code, valid_from;`, { db: 'doubtful' }),
    write('Find the broken periods: versions that have a next one, but do not end on the day it starts. Show `machine_code`, `valid_to` and `next_from`, sorted by code.', { db: 'doubtful', solution: `WITH v AS (
  SELECT machine_code, valid_to,
    LEAD(valid_from) OVER (PARTITION BY machine_code
                           ORDER BY valid_from) AS next_from
  FROM dim_machine
)
SELECT machine_code, valid_to, next_from
FROM v
WHERE next_from <> valid_to
ORDER BY machine_code;`, ordered: true, names: true, hint: 'Work out `next_from` in a WITH step, then compare in WHERE. The last version drops out by itself, because its `next_from` is NULL.', done: 'M-02 has a gap of nine days, and the old version of M-03 was never closed.', mistakes: [
      [/is distinct from/i, 'Now the last version of each machine is reported too, because it has no next one. Here, plain `<>` is right.', 'WITH v AS (SELECT machine_code, valid_to, LEAD(valid_from) OVER (PARTITION BY machine_code ORDER BY valid_from) AS next_from FROM dim_machine) SELECT machine_code, valid_to, next_from FROM v WHERE next_from IS DISTINCT FROM valid_to ORDER BY machine_code;'],
      [/^(?!.*partition by)/i, 'Without PARTITION BY, the next row can be another machine. Start again for each `machine_code`.', 'WITH v AS (SELECT machine_code, valid_to, LEAD(valid_from) OVER (ORDER BY machine_code, valid_from) AS next_from FROM dim_machine) SELECT machine_code, valid_to, next_from FROM v WHERE next_from <> valid_to ORDER BY machine_code;'] ] }),
    ...chain(doubtful.seed, [{ t: 'build', q: 'Collect the checks in the view `quality_checks`, with `check_name` and `problems`. Each check is one row, also when it finds 0:\n\n`lines twice`: combinations of receipt and line that are in `fact_sales` more than once\n\n`keys without machine`: facts whose `machine_key` is not in `dim_machine`\n\n`missing lines`: lines of `clean_sales` that are not in `fact_sales`', start: "CREATE VIEW quality_checks AS\nSELECT 'lines twice' AS check_name, COUNT(*) AS problems\n", solution: quality, hint: 'Three queries with UNION ALL between them. The first one counts the groups of a subquery. The other two use NOT EXISTS.', done: 'One view to look at each morning. A program can read it too, and stop the reports if a number is not 0.', checks: [
      check('Three checks report', 'There should be three rows with exactly the names of the task.', 'SELECT check_name FROM quality_checks ORDER BY 1', swap(quality, "'missing lines'", "'lines missing'")),
      check('They find the trouble of today', 'Each check should find one problem: R-5602 is there twice, key 9 has no machine, and R-5606 is missing.', 'SELECT check_name, problems FROM quality_checks ORDER BY 1', swap(quality, 'HAVING COUNT(*) > 1', 'HAVING COUNT(*) > 2')),
      check('They say 0 when all is well', 'We repaired the data. Now every check should still be there, with 0.', "DELETE FROM fact_sales WHERE receipt_no IN ('R-5602', 'R-5603'); DELETE FROM clean_sales WHERE receipt_no IN ('R-5602', 'R-5603', 'R-5606'); SELECT check_name, problems FROM quality_checks ORDER BY 1", swap(quality, "WHERE NOT EXISTS (SELECT 1 FROM fact_sales f\n                  WHERE f.receipt_no = c.receipt_no\n                    AND f.line_no = c.line_no);", "WHERE NOT EXISTS (SELECT 1 FROM fact_sales f\n                  WHERE f.receipt_no = c.receipt_no\n                    AND f.line_no = c.line_no)\nHAVING COUNT(*) > 0;")) ] }]),
    ask('At 2:30 the checks find a problem. The managers open their report at 8:00. What is the best plan?', [
      ['Keep showing the numbers of the day before, say so, and tell the data team', 'Right. Yesterday\'s correct numbers are worth more than today\'s wrong ones. So load and check first, and publish only after that.'],
      ['Show the new numbers and repair them later', 'By then the wrong number is in three emails and a presentation. Nobody can call it back.'],
      ['Remove the check that complains', 'The problem is still there. Now nobody knows about it.'] ]) ] },
] }
