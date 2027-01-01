import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { mine, py } from './data.ts'

const problem = py`STATIONS = {"AW-01", "AW-02", "AW-03"}

def problem(row):
    if row["station"] not in STATIONS:
        return f"unknown station {row['station']}"
    if row["cents"] is None:
        return "no price"
    if not 0 < row["wh"] <= 200000:
        return "impossible energy"
    return None

for row in [{"station": "AW-01", "wh": 18400, "cents": 736},
            {"station": "AW-09", "wh": 14000, "cents": 560},
            {"station": "AW-01", "wh": 17750, "cents": None},
            {"station": "AW-02", "wh": 0, "cents": 0}]:
    print(problem(row))`

const split = py`from decimal import Decimal, InvalidOperation

def parse(row):
    return (row["session"], int(Decimal(row["kwh"]) * 1000))

def split(rows):
    good, bad = [], []
    for row in rows:
        try:
            good.append(parse(row))
        except InvalidOperation:
            bad.append((row["session"], f"bad energy: {row['kwh']}"))
    return good, bad

rows = [{"session": "G-304", "kwh": "14.75"},
        {"session": "G-305", "kwh": "n/a"},
        {"session": "G-306", "kwh": "19.00"}]
good, bad = split(rows)
print(good)
print(bad)`

const guard = py`def check_share(rows, bad):
    if not rows:
        raise RuntimeError("no rows at all")
    if len(bad) * 10 > len(rows):
        raise RuntimeError(f"{len(bad)} of {len(rows)} rows are bad")

for rows, bad in [(100, 10), (100, 11), (0, 0)]:
    try:
        check_share(list(range(rows)), list(range(bad)))
        print("load")
    except RuntimeError as error:
        print("stop:", error)`

const fill = py`import sqlite3

rows = [("S-2041", "AW-01", 736), ("S-2042", "AW-02", 990),
        ("S-2043", "AW-01", 448)]

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT, station TEXT, cents INTEGER)")
con.executemany("INSERT INTO sessions VALUES (?, ?, ?)", rows)
con.commit()

query = """SELECT station, SUM(cents) FROM sessions
           GROUP BY station ORDER BY station"""
for station, cents in con.execute(query):
    print(station, cents)`

const names = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE stations (code TEXT, name TEXT)")

def add(code, name):
    con.execute("INSERT INTO stations VALUES (?, ?)", (code, name))

add("AW-01", "Harbour Road")
add("AW-04", "Miller's Yard")
con.commit()
for row in con.execute("SELECT code, name FROM stations ORDER BY code"):
    print(row)`

const saved = py`import sqlite3

def load(path, rows):
    con = sqlite3.connect(path)
    con.execute("CREATE TABLE IF NOT EXISTS sessions (id TEXT, wh INTEGER)")
    con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
    con.commit()
    con.close()

load("day.db", [("S-2041", 18400), ("S-2042", 24750)])
con = sqlite3.connect("day.db")
print(con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])`

const guarded = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("""CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    wh INTEGER NOT NULL CHECK (wh > 0),
    cents INTEGER NOT NULL)""")

def load(con, rows):
    refused = []
    for row in rows:
        try:
            con.execute("INSERT INTO sessions VALUES (?, ?, ?)", row)
        except sqlite3.IntegrityError:
            refused.append(row[0])
    con.commit()
    return refused

print(load(con, [("S-1", 18400, 736), ("S-2", -5, 10),
                 ("S-3", 9000, None), ("S-1", 100, 40)]))
print(con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])`

const table = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("""CREATE TABLE sessions
    (id TEXT PRIMARY KEY, wh INTEGER, updated_at TEXT)""")
`

const upsert = py`${table}
def load(con, rows):
    con.executemany("""INSERT INTO sessions VALUES (?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET
            wh = excluded.wh, updated_at = excluded.updated_at""", rows)
    con.commit()

load(con, [("S-2043", 11200, "2026-03-27"), ("S-2044", 38500, "2026-03-27")])
load(con, [("S-2044", 35000, "2026-03-29"), ("S-2045", 41000, "2026-03-28")])
for row in con.execute("SELECT * FROM sessions ORDER BY id"):
    print(row)`

const newer = py`${table}
def load(con, rows):
    con.executemany("""INSERT INTO sessions VALUES (?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET
            wh = excluded.wh, updated_at = excluded.updated_at
        WHERE excluded.updated_at > sessions.updated_at""", rows)
    con.commit()

load(con, [("S-2044", 35000, "2026-03-29")])
load(con, [("S-2044", 38500, "2026-03-27")])  # an old file, loaded again
print(con.execute("SELECT wh, updated_at FROM sessions").fetchone())`

const day = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT, day TEXT, wh INTEGER)")

def replace_day(con, day, rows):
    con.execute("DELETE FROM sessions WHERE day = ?", (day,))
    con.executemany("INSERT INTO sessions VALUES (?, ?, ?)",
                    [(id, day, wh) for id, wh in rows])
    con.commit()

replace_day(con, "2026-03-27", [("G-301", 16400), ("G-302", 12000)])
replace_day(con, "2026-03-28", [("G-304", 14750)])
replace_day(con, "2026-03-27", [("G-301", 16400)])
for row in con.execute("SELECT * FROM sessions ORDER BY id"):
    print(row)`

const start = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT PRIMARY KEY, wh INTEGER NOT NULL)")
con.execute("INSERT INTO sessions VALUES ('S-1', 100)")
con.commit()
`

const whole = py`${start}
def replace_all(con, rows):
    with con:
        con.execute("DELETE FROM sessions")
        con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)

try:
    replace_all(con, [("S-2", 200), ("S-3", None)])
except sqlite3.IntegrityError:
    print("Load failed")
print(con.execute("SELECT * FROM sessions").fetchall())`

const noted = py`${start}con.execute("CREATE TABLE loads (source TEXT NOT NULL, rows INTEGER)")

def load(con, source, rows):
    with con:
        con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
        con.execute("INSERT INTO loads VALUES (?, ?)", (source, len(rows)))

load(con, "api", [("S-2", 200), ("S-3", 300)])
try:
    load(con, None, [("S-4", 400)])
except sqlite3.IntegrityError:
    print("Load failed")
print(con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])
print(con.execute("SELECT * FROM loads").fetchall())`

const checked = py`${start}
def load(con, rows, expected_wh):
    with con:
        con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
        total = con.execute("SELECT SUM(wh) FROM sessions").fetchone()[0]
        if total != expected_wh:
            raise ValueError(f"total is {total}, not {expected_wh}")

for rows, expected in [([("S-2", 200)], 300), ([("S-3", 50)], 999)]:
    try:
        load(con, rows, expected)
        print("loaded")
    except ValueError as error:
        print(error)
print(con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])`

export const unit3: Unit = { title: 'Loading it safely', lessons: [
  { id: 'pipelines-10', title: 'Check every row', summary: 'Rules, reasons and a place for bad rows', steps: [
    read('The right type is not enough', 'A value can be a perfect number and still be nonsense: a session of minus 3 kWh, or a station that does not exist.\n\nSo after the conversion, check the **rules of your business**: Is the value in a possible range? Is it one of the known values? Is something missing that you need?\n\nWrite each rule with its own reason.', py`STATIONS = {"AW-01", "AW-02", "AW-03"}

row = {"station": "AW-09", "wh": 14000}
if row["station"] not in STATIONS:
    print("unknown station", row["station"])
if not 0 < row["wh"] <= 200000:
    print("impossible energy")`),
    write('Write `problem(row)`. It returns the first reason that fits, or None for a good row.\n\n1. `unknown station AW-09` when the station is not in `STATIONS`\n2. `no price` when `cents` is None\n3. `impossible energy` when `wh` is not above 0, or is above 200000', { start: mine(problem, [py`    if row["station"] not in STATIONS:
        return f"unknown station {row['station']}"
    if row["cents"] is None:
        return "no price"
    if not 0 < row["wh"] <= 200000:
        return "impossible energy"
    return None`, '    ']), solution: problem, hint: 'Three `if` lines, each with its own `return`, in the order of the list. For the price, ask `is None`.', done: 'A function that answers "what is wrong with this row?" can be tested with one row, and a new rule is two more lines.', probe: { code: 'print(problem({"station": "AW-03", "wh": 200000, "cents": 0}), problem({"station": "AW-03", "wh": 200001, "cents": 1}))', why: 'We tried a free session with exactly 200000 Wh, which is fine, and one with 200001. A price of 0 is a price.' }, mistakes: [
      [/not\s+row\[["']cents["']\]/, '`not row["cents"]` is also true for 0. A free session has a price, and it is 0. Ask `row["cents"] is None`.', mine(problem, ['if row["cents"] is None:', 'if not row["cents"]:'])] ] }),
    read('Set aside, do not throw away', 'One bad row should not stop a night with 10,000 good ones. It must not disappear either.\n\nSo a pipeline makes two piles. Good rows go on. Bad rows are kept in a **reject** list or table, with the **reason**. In the morning, somebody looks at them, and after a repair they can be loaded.', py`bad = []
for text in ["14.75", "n/a", "19.00"]:
    try:
        print(float(text))
    except ValueError:
        bad.append((text, "not a number"))
print(bad)`),
    write('Write `split(rows)`. `parse(row)` is ready. It returns two lists: the parsed good rows, and a tuple of session and reason for each bad one, such as `("G-305", "bad energy: n/a")`.', { start: mine(split, [py`    good, bad = [], []
    for row in rows:
        try:
            good.append(parse(row))
        except InvalidOperation:
            bad.append((row["session"], f"bad energy: {row['kwh']}"))
    return good, bad`, '    good, bad = [], []\n    ']), solution: split, hint: 'Inside the loop, `try` to append `parse(row)` to `good`. The error of Decimal is `InvalidOperation`.', done: 'Two lists, and together they have as many rows as came in. That sum is a good check of its own.', probe: { code: 'print(split([{"session": "G-1", "kwh": "lots"}, {"session": "G-2", "kwh": "1"}]), split([]))', why: 'We tried other rows, and no rows at all. Work with `rows`, and put the text of the energy into the reason.' }, mistakes: [
      [/try:\s*\n\s+for\b/, 'The `try` stands around the loop, so the first bad row ends the work, and the rows behind it are lost. Put it inside the loop.', mine(split, [py`    for row in rows:
        try:
            good.append(parse(row))
        except InvalidOperation:
            bad.append((row["session"], f"bad energy: {row['kwh']}"))`, py`    try:
        for row in rows:
            good.append(parse(row))
    except InvalidOperation:
        bad.append((row["session"], f"bad energy: {row['kwh']}"))`])] ] }),
    says('A free session has the price 0. What does this print?', py`rows = [("S-1", 736), ("S-2", 0), ("S-3", None)]
good = [name for name, cents in rows if cents]
print(good)`, [
      ["['S-1']", 'Right. `if cents` is false for 0 and for None alike, so the free session is thrown out together with the unknown one. Write `if cents is not None`.'],
      ["['S-1', 'S-2']", 'That is what the author wanted. But 0 counts as false in an `if`, so S-2 is left out.'],
      ["['S-1', 'S-2', 'S-3']", 'None counts as false, and 0 does too. Only S-1 has a value that counts as true.'] ]),
    read('How many bad rows are too many?', 'Three bad rows of a thousand are normal. Three hundred mean that something changed: a new format, a new column order, a broken machine.\n\nThen loading the rest would be a mistake, because the reports would look complete. Set a **limit**, and stop the load above it. No rows at all is also a reason to stop.', py`rows, bad = 1000, 300
if bad * 10 > rows:
    print("Stop: more than 10 percent are bad")`),
    fix('This guard only stops when **every** row is bad. It should raise a RuntimeError when more than a tenth of the rows are bad, such as `11 of 100 rows are bad`, and also `no rows at all` for an empty list.', { start: mine(guard, [py`    if not rows:
        raise RuntimeError("no rows at all")
    if len(bad) * 10 > len(rows):`, py`    if rows and len(bad) == len(rows):`]), solution: guard, hint: 'Two checks. First `if not rows`. Then compare `len(bad) * 10` with `len(rows)`, which needs no division.', done: '10 of 100 may pass, 11 may not. With whole numbers, the edge is exact.', probe: { code: py`try:
    check_share([1] * 5, [1])
    print("load")
except RuntimeError as e:
    print(e)`, why: 'We tried 1 bad row of 5, which is a fifth. Compare with the number of rows that you got.' }, mistakes: [
      [/>=\s*len\(rows\)/, 'With `>=`, exactly a tenth already stops the load. The task says more than a tenth.', mine(guard, ['> len(rows)', '>= len(rows)'])] ] }) ] },

  { id: 'pipelines-11', title: 'Load into SQLite', summary: 'sqlite3, placeholders and commit', steps: [
    read('A database in a file', 'You know SQL. Python talks to a SQLite database with the module `sqlite3`, which is always there.\n\n`connect` opens a file, or `":memory:"` for a database that lives only as long as the program. `execute` runs one statement. `fetchone()` gives the next row as a tuple, and `fetchall()` all of them.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT, wh INTEGER)")
con.execute("INSERT INTO sessions VALUES ('S-2041', 18400)")
print(con.execute("SELECT * FROM sessions").fetchall())
print(con.execute("SELECT SUM(wh) FROM sessions").fetchone())`),
    read('Values go beside the SQL', 'Never build SQL with an f-string. A quote inside a value breaks the statement, and a value from outside could change what it does. This is called **SQL injection**.\n\nWrite `?` where a value belongs, and hand the values over as a tuple. `executemany` runs the statement once for each row of a list.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT, wh INTEGER)")
rows = [("S-2041", 18400), ("S-2042", 24750)]
con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
query = "SELECT id FROM sessions WHERE wh > ?"
print(con.execute(query, (20000,)).fetchall())`),
    write('Load the three rows into a table `sessions` with the columns `id`, `station` and `cents`. Then print the money per station, one line each, in order of the station, like `AW-01 1184`.', { start: py`import sqlite3

rows = [("S-2041", "AW-01", 736), ("S-2042", "AW-02", 990),
        ("S-2043", "AW-01", 448)]

con = sqlite3.connect(":memory:")
`, solution: fill, hint: '`CREATE TABLE`, then `executemany` with three `?`, then a `SELECT` with `GROUP BY station ORDER BY station`.', done: 'Extract and transform made the list. The load is three statements, and the database does the totals.', probe: { code: 'print(con.execute("SELECT id, station, cents FROM sessions ORDER BY id").fetchall())', why: 'We looked into your table. It must be called `sessions`, with the columns `id`, `station` and `cents`, and hold each row once.' }, mistakes: [
      [/COUNT\(/i, '`COUNT` counts the sessions. For the money, add up the cents with `SUM(cents)`.', mine(fill, ['SUM(cents)', 'COUNT(cents)'])] ] }),
    fix('This works until a station has a name with an apostrophe, such as `Miller\'s Yard`. Use `?` placeholders.', { start: mine(names, ['"INSERT INTO stations VALUES (?, ?)", (code, name)', `f"INSERT INTO stations VALUES ('{code}', '{name}')"`]), solution: names, hint: 'Two `?` in the SQL, without quotes around them, and a tuple `(code, name)` as the second argument.', done: 'The values never become part of the SQL, so no character in them can break it.', probe: { code: `add("AW-05", "x'); DROP TABLE stations; --")\nprint(con.execute("SELECT name FROM stations ORDER BY code").fetchall())`, why: 'We added a name that holds SQL. It must arrive as plain text. Use placeholders, not your own quotes.' }, mistakes: [
      [/'\?'|"\?"/, 'With quotes around it, `?` is the text of one question mark, not a placeholder. Write it without quotes.', mine(names, ['VALUES (?, ?)', "VALUES ('?', '?')"])],
      [/replace\(/, 'Changing the names by hand changes the data, and other characters can still break the SQL. Let `?` do the work.', mine(names, ['"INSERT INTO stations VALUES (?, ?)", (code, name)', `f"""INSERT INTO stations VALUES ('{code}', '{name.replace("'", "")}')"""`])] ] }),
    read('Nothing is saved before commit', 'When you change data, `sqlite3` opens a **transaction** for you. The changes are kept only after `con.commit()`.\n\nWhen a program closes the connection, or stops, without a commit, they are gone. No error, and an empty table next morning.', py`import sqlite3

con = sqlite3.connect("test.db")
con.execute("CREATE TABLE t (x INTEGER)")
con.execute("INSERT INTO t VALUES (1)")
con.close()  # no commit

con = sqlite3.connect("test.db")
print(con.execute("SELECT COUNT(*) FROM t").fetchone()[0])`),
    fix('The load runs without an error, but the count afterwards is 0. Fix `load`.', { start: mine(saved, ['    con.commit()\n', '']), solution: saved, hint: 'What is missing between the inserts and `close`?', done: 'Closing is not saving. `commit` is.', probe: { code: 'load("x.db", [("S-9", 1)])\nprint(sqlite3.connect("x.db").execute("SELECT * FROM sessions").fetchall())', why: 'We loaded into another file and read it back. The commit belongs inside `load`.' }, mistakes: [
      [/close\(\)[^\n]*\n\s+con\.commit/, 'After `close`, the connection cannot commit. Commit first, then close.', mine(saved, ['    con.commit()\n    con.close()', '    con.close()\n    con.commit()'])] ] }),
    write('A database can guard its own rules. This table refuses a second `id`, a missing price and an energy of 0 or less, with a `sqlite3.IntegrityError`.\n\nWrite `load(con, rows)`. It inserts the rows one by one, commits, and returns a list with the ids of the refused rows.', { start: mine(guarded, [py`    refused = []
    for row in rows:
        try:
            con.execute("INSERT INTO sessions VALUES (?, ?, ?)", row)
        except sqlite3.IntegrityError:
            refused.append(row[0])
    con.commit()
    return refused`, '    ']), solution: guarded, hint: 'A loop with a `try` inside. In the `except`, append `row[0]`. Commit after the loop.', done: 'Your checks in Python give good reasons. The rules of the table are the last wall, also for the next program that writes into it.', probe: { code: 'print(load(con, [("S-7", 5, 5), ("S-7", 5, 5)]), con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])', why: 'We loaded two rows with the same id. Only the second is refused, and the first stays.' }, mistakes: [
      [/executemany/, '`executemany` stops at the first refused row, and the rows after it are not tried. Insert them one by one.', mine(guarded, [py`    for row in rows:
        try:
            con.execute("INSERT INTO sessions VALUES (?, ?, ?)", row)
        except sqlite3.IntegrityError:
            refused.append(row[0])`, py`    try:
        con.executemany("INSERT INTO sessions VALUES (?, ?, ?)", rows)
    except sqlite3.IntegrityError:
        refused.append(rows[1][0])`])] ] }) ] },

  { id: 'pipelines-12', title: 'Run it twice', summary: 'Loads that add nothing the second time', steps: [
    read('Every load runs again one day', 'A run fails halfway and is started again. Two people start it. A file is sent twice.\n\nA load is **idempotent** when running it again leaves the same result as running it once. A plain `INSERT` is not: it adds every row again, and all totals grow.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT, cents INTEGER)")
for run in [1, 2]:
    con.execute("INSERT INTO sessions VALUES ('S-2041', 736)")
    total = con.execute("SELECT SUM(cents) FROM sessions").fetchone()[0]
    print("after run", run, total)`),
    read('Insert, or update', 'Give every row a **key** from the source, and make it the primary key. A second plain `INSERT` is then refused.\n\nAn **upsert** goes further: insert, and when the key is there already, update that row. `excluded` means the new row that could not be inserted.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE s (id TEXT PRIMARY KEY, wh INTEGER)")
sql = """INSERT INTO s VALUES (?, ?)
    ON CONFLICT (id) DO UPDATE SET wh = excluded.wh"""
for wh in [38500, 38500, 35000]:
    con.execute(sql, ("S-2044", wh))
    print(con.execute("SELECT * FROM s").fetchall())`),
    write('Write `load(con, rows)` with an upsert, and commit. Each row is `(id, wh, updated_at)`. A known id gets the new `wh` and `updated_at`.', { start: mine(upsert, [py`    con.executemany("""INSERT INTO sessions VALUES (?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET
            wh = excluded.wh, updated_at = excluded.updated_at""", rows)
    con.commit()`, '    ']), solution: upsert, hint: '`INSERT INTO sessions VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET ...`, run with `executemany`.', done: 'S-2044 was corrected by the station, and your table has the new value, once.', probe: { code: 'load(con, [("S-2044", 1, "2026-04-01"), ("S-2046", 2, "2026-04-01")])\nprint(con.execute("SELECT * FROM sessions ORDER BY id").fetchall())', why: 'We loaded one known id and one new one. The known row must change in both columns.' }, mistakes: [
      [/OR IGNORE|DO NOTHING/i, 'This skips a known id, so the correction of S-2044 is lost. Update the row instead.', mine(upsert, [py`DO UPDATE SET
            wh = excluded.wh, updated_at = excluded.updated_at`, 'DO NOTHING'])],
      [/OR REPLACE|DO UPDATE SET\s+wh = excluded\.wh\s*"/i, 'Update both columns, `wh` and `updated_at`, with `ON CONFLICT (id) DO UPDATE SET`. (`OR REPLACE` deletes the old row, and every column that you do not send goes with it.)', mine(upsert, [', updated_at = excluded.updated_at', ''])] ] }),
    ask('A load uses `INSERT OR IGNORE`. It can run twice without harm. What is still wrong with it?', [
      ['A corrected row from the source is ignored for ever', 'Right. The id is known, so the new values are dropped without a word. Use it only for data that never changes, such as events.'],
      ['It still adds duplicates', 'With a primary key, a known id is skipped, so there are no duplicates.'],
      ['It stops with an error at the second run', 'It is the plain `INSERT` that stops. `OR IGNORE` goes on quietly.'] ]),
    fix('An old file was loaded again, and it overwrote a newer correction. Change the upsert so that a row is only updated when the new `updated_at` is **later**. The output should be `(35000, \'2026-03-29\')`.', { start: mine(newer, ['\n        WHERE excluded.updated_at > sessions.updated_at', '']), solution: newer, hint: 'After `DO UPDATE SET ...` you may add `WHERE excluded.updated_at > sessions.updated_at`.', done: 'Now the order in which files arrive does not matter. The newest version wins.', probe: { code: 'load(con, [("S-2044", 34000, "2026-03-30"), ("S-1", 5, "2026-01-01")])\nprint(con.execute("SELECT * FROM sessions ORDER BY id").fetchall())', why: 'We loaded a still newer version and a new id. Both must arrive.' }, mistakes: [
      [/excluded\.updated_at\s*<|sessions\.updated_at\s*>\s*excluded/, 'The comparison is the wrong way round: now only **older** rows can overwrite.', mine(newer, ['excluded.updated_at > sessions.updated_at', 'excluded.updated_at < sessions.updated_at'])] ] }),
    read('Or replace a whole day', 'Some sources have no good key, or rows can disappear from them. Then load a whole portion again: **delete** all rows of that day, and insert what the source says now.\n\nThe portion must be exact: delete only what you are about to load.', py`rows = {"2026-03-27": ["G-301", "G-302"], "2026-03-28": ["G-304"]}
rows["2026-03-27"] = ["G-301"]  # the corrected file of that day
print(rows)`),
    write('Write `replace_day(con, day, rows)`. It deletes the rows of that day, inserts the new ones, each `(id, wh)`, together with the day, and commits.', { start: mine(day, [py`    con.execute("DELETE FROM sessions WHERE day = ?", (day,))
    con.executemany("INSERT INTO sessions VALUES (?, ?, ?)",
                    [(id, day, wh) for id, wh in rows])
    con.commit()`, '    ']), solution: day, hint: '`DELETE FROM sessions WHERE day = ?` with `(day,)`. Then `executemany` with tuples of id, day and wh.', done: 'The second load of 27 March has one session fewer, and so has your table. An upsert alone would have kept G-302.', probe: { code: 'replace_day(con, "2026-03-28", [])\nprint(con.execute("SELECT id, day FROM sessions ORDER BY id").fetchall())', why: 'We replaced 28 March with no rows at all. Only that day may become empty.' }, mistakes: [
      [/DELETE FROM sessions\s*"/i, 'Without a `WHERE`, every day is deleted, and only the new one comes back.', mine(day, ['"DELETE FROM sessions WHERE day = ?", (day,)', '"DELETE FROM sessions"'])] ] }) ] },

  { id: 'pipelines-13', title: 'All or nothing', summary: 'Transactions and rollback', steps: [
    read('Half a load is the worst', 'A load that deletes, inserts 5,000 rows and stops in the middle leaves a table that looks fine and is wrong.\n\nA **transaction** groups changes. `commit` keeps all of them, and `rollback` undoes all of them. Until the commit, other programs see the old data.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (x INTEGER)")
con.execute("INSERT INTO t VALUES (1)")
con.commit()

con.execute("DELETE FROM t")
con.execute("INSERT INTO t VALUES (2)")
con.rollback()
print(con.execute("SELECT * FROM t").fetchall())`),
    says('Each row is committed by itself, and the third one fails. What does this print?', py`import sqlite3
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (x INTEGER NOT NULL)")
try:
    for x in [1, 2, None, 4]:
        con.execute("INSERT INTO t VALUES (?)", (x,))
        con.commit()
except sqlite3.IntegrityError:
    con.rollback()
print(con.execute("SELECT COUNT(*) FROM t").fetchone()[0])`, [
      ['2', 'Right. `rollback` undoes only what is not committed. The first two rows are kept, and the load is half done.'],
      ['0', 'That would need one commit after the loop. Here, each row was already saved.'],
      ['3', 'The third row was refused, and the fourth was never tried.'] ]),
    read('with con', '`with con:` commits when the block ends well, and rolls back when an error leaves it. The error still goes on, so you learn about it.\n\nIt does **not** close the connection. That is different from `with open(...)`.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (x INTEGER NOT NULL)")
try:
    with con:
        con.execute("INSERT INTO t VALUES (1)")
        con.execute("INSERT INTO t VALUES (NULL)")
except sqlite3.IntegrityError as error:
    print(error)
print(con.execute("SELECT COUNT(*) FROM t").fetchone()[0])`),
    fix('The new data is broken, but the old data is gone already. Change `replace_all` so that a failed load leaves the old row `(\'S-1\', 100)`.', { start: mine(whole, [py`    with con:
        con.execute("DELETE FROM sessions")
        con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)`, py`    con.execute("DELETE FROM sessions")
    con.commit()
    con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
    con.commit()`]), solution: whole, hint: 'Delete and insert belong into one transaction. Put both into `with con:`, and remove the commit in between.', done: 'Either the new table or the old one. Nobody ever sees an empty one.', probe: { code: 'replace_all(con, [("S-8", 8)])\ncon.rollback()\nprint(con.execute("SELECT * FROM sessions").fetchall())', why: 'We loaded good rows after that. They must be saved for good.' }, mistakes: [
      [/DELETE[^\n]*\n\s+con\.commit\(\)/, 'The commit after the delete saves the empty table. Nothing can bring the old rows back after that.', mine(whole, ['        con.execute("DELETE FROM sessions")\n', '        con.execute("DELETE FROM sessions")\n        con.commit()\n'])] ] }),
    write('Write `load(con, source, rows)`. In **one** transaction, it inserts the rows into `sessions` and one line into `loads` with the source and the number of rows.', { start: mine(noted, [py`    with con:
        con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
        con.execute("INSERT INTO loads VALUES (?, ?)", (source, len(rows)))`, '    ']), solution: noted, hint: '`with con:` around both statements. The second one gets `(source, len(rows))`.', done: 'The note and the data cannot disagree, because they are saved together or not at all.', probe: { code: 'load(con, "x", [("S-9", 9)])\ncon.rollback()\nprint(con.execute("SELECT * FROM loads").fetchall())', why: 'We loaded once more and then rolled back. What `load` wrote must be saved already.' }, mistakes: [
      [/(with con:[\s\S]*){2}/, 'Two blocks are two transactions. When the second fails, the first is already saved. Use one block for both.', mine(noted, ['        con.execute("INSERT INTO loads', '    with con:\n        con.execute("INSERT INTO loads'])] ] }),
    ask('A program says `with sqlite3.connect("amber.db") as con:` and ends the block. Which statement is true?', [
      ['The changes are committed, and the connection is still open', 'Right. The block is about the transaction. Call `con.close()` when you are done.'],
      ['The connection is closed, like a file', 'That is the surprise of `sqlite3`: `with` does not close anything here.'],
      ['Nothing is committed until `close` is called', '`close` never commits. The end of the block does.'] ]),
    write('Check a load before you keep it. Write `load(con, rows, expected_wh)`: in one transaction, insert the rows, read `SUM(wh)`, and when it is not `expected_wh`, raise a ValueError such as `total is 350, not 999`. The error must undo the insert.', { start: mine(checked, [py`    with con:
        con.executemany("INSERT INTO sessions VALUES (?, ?)", rows)
        total = con.execute("SELECT SUM(wh) FROM sessions").fetchone()[0]
        if total != expected_wh:
            raise ValueError(f"total is {total}, not {expected_wh}")`, '    ']), solution: checked, hint: 'All of it stands inside `with con:`, also the `raise`. An error that leaves the block rolls back.', done: 'Inside the transaction you already see your own new rows, so you can test them while nobody else can see them yet.', probe: { code: 'try:\n    load(con, [("S-9", 1)], 301)\n    print("loaded")\nexcept ValueError as e:\n    print(e)', why: 'We loaded one more row with the right total. Read the sum from the table each time.' }, mistakes: [
      [/con\.commit\(\)[\s\S]*raise/, 'The rows are committed before the check, so the error comes too late. Let `with con:` do the commit at its end.', mine(checked, ['        total =', '        con.commit()\n        total ='])] ] }) ] },
] }
