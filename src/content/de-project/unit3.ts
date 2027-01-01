import { chain } from '../chain.ts'
import { ask, check, fix, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { code4 } from './unit2.ts'
import { after, mine, py } from './data.ts'

// Design the database: grain, keys, history, safe replacing.
const head = py`import sqlite3

con = sqlite3.connect(":memory:")`
const table = py`${head}
con.execute("""CREATE TABLE sales (
    shop TEXT, receipt TEXT, line INTEGER, cents INTEGER,
    PRIMARY KEY (shop, receipt, line))""")
row = ("river", "R-101", 1, 320)
for attempt in range(2):
    try:
        con.execute("INSERT INTO sales VALUES (?, ?, ?, ?)", row)
        print("added")
    except sqlite3.IntegrityError:
        print("refused")`
const sample = py`${head}
con.execute("CREATE TABLE sales (shop TEXT, day TEXT, cents INTEGER)")
con.executemany("INSERT INTO sales VALUES (?, ?, ?)", [
    ("river", "2026-03-02", 320), ("hill", "2026-03-02", 450),
    ("river", "2026-03-02", -320), ("river", "2026-03-03", 900),
    ("hill", "2026-03-02", 280)])`
const perShop = py`${sample}
query = """SELECT shop, SUM(cents) FROM sales WHERE day = ?
           GROUP BY shop ORDER BY shop"""
for shop, cents in con.execute(query, ("2026-03-02",)):
    print(shop, cents)`
const prices = py`${head}
con.execute("""CREATE TABLE products (
    code TEXT, cents INTEGER, valid_from TEXT,
    PRIMARY KEY (code, valid_from))""")
con.executemany("INSERT INTO products VALUES (?, ?, ?)", [
    ("P03", 140, "2026-01-01"), ("P03", 155, "2026-03-04"),
    ("P05", 450, "2026-01-01")])`
const priceOn = py`${prices}
def price_on(con, code, day):
    row = con.execute("""SELECT cents FROM products
        WHERE code = ? AND valid_from <= ?
        ORDER BY valid_from DESC LIMIT 1""", (code, day)).fetchone()
    return row[0] if row else None

for day in ["2026-03-03", "2026-03-04", "2025-12-31"]:
    print(price_on(con, "P03", day))`
const replacing = py`${head}
con.execute("""CREATE TABLE sales (
    shop TEXT, day TEXT, receipt TEXT, cents INTEGER,
    PRIMARY KEY (shop, receipt))""")

def replace_day(con, shop, day, rows):
    with con:
        con.execute("DELETE FROM sales WHERE shop = ? AND day = ?",
                    (shop, day))
        con.executemany("INSERT INTO sales VALUES (?, ?, ?, ?)",
                        [(shop, day, r, c) for r, c in rows])`
const replaceTask = py`${replacing}

def total():
    return con.execute("SELECT SUM(cents) FROM sales").fetchone()[0]

replace_day(con, "hill", "2026-03-02", [("H-1", 450), ("H-2", 280)])
replace_day(con, "hill", "2026-03-02", [("H-1", 450), ("H-2", 280)])
print(total())
try:
    replace_day(con, "hill", "2026-03-02", [("H-3", 100), ("H-3", 100)])
except sqlite3.IntegrityError:
    print("refused")
print(total())`

const design: Unit['lessons'][number] = { id: 'de-project-5', title: 'Design the database', summary: 'Grain, keys and history', steps: [
  read('One row means one thing', 'Before any `CREATE TABLE`, say what **one row** is. For sales it is one line of one receipt in one shop. That sentence is the **grain**.\n\nIt also gives the key: `(shop, receipt, line)`. The database then refuses a second copy by itself.', py`key = ("river", "R-105", 1)
print("one row per receipt line:", key)`),
  ask('Why is the receipt number alone, or `(receipt, line)`, not a good key here?', [
    ['Two shops can use the same number', 'Yes. Each till counts on its own, so only the shop together with the number is unique.'],
    ['Numbers cannot be keys in SQLite', 'They can. The problem is that they are not unique across shops.'],
    ['A key must be a single column', 'A key can be made of several columns, as you saw in the data modeling course.'] ]),
  write('Make a table `sales` with `shop`, `receipt`, `line`, `cents` and the key `(shop, receipt, line)`. Add the row `("river", "R-101", 1, 320)` two times, and print `added` or `refused` for each try.', { start: py`${head}
`, solution: table, hint: 'Catch `sqlite3.IntegrityError`. Use `?` placeholders in the INSERT.', done: 'The database now protects the grain, even if your program makes a mistake.', probe: { code: 'try:\n    con.execute("INSERT INTO sales VALUES (\'hill\', \'R-101\', 1, 5)")\n    print("ok")\nexcept sqlite3.IntegrityError:\n    print("no")', why: 'The same receipt number from another shop must be accepted. Put the shop in the key.' } }),
  write('The table is filled. Print each shop and its total for `2026-03-02`, sorted by shop, as `<shop> <cents>`. Pass the day as a parameter.', { start: py`${sample}
`, solution: perShop, hint: '`GROUP BY shop ORDER BY shop`, and `?` for the day.', done: 'The refund counts for itself, because you kept it as a negative row.', probe: { code: 'con.execute("INSERT INTO sales VALUES (\'market\', \'2026-03-02\', 10)")\nfor r in con.execute(query, ("2026-03-02",)):\n    print(r)', why: 'We added a row and ran your query again. Keep it in a variable `query`, with `?` for the day.' }, mistakes: [
    [/abs\(/i, '`ABS` turns the refund into extra sales. Keep the minus sign.', mine(perShop, ['SUM(cents)', 'SUM(ABS(cents))'])] ] }),
  read('Prices change', 'Milk costs 1.40 until 3 March and 1.55 from 4 March. If you keep only the newest price, last week\'s report changes by itself.\n\nSo keep **one row per version**: `code`, price and the day `valid_from`. For a sale, take the newest version that already started on its day.', py`versions = [("2026-01-01", 140), ("2026-03-04", 155)]
day = "2026-03-03"
print(max(v for v in versions if v[0] <= day)[1])`),
  write('Write `price_on(con, code, day)`: the price of the newest version with `valid_from` on or before `day`, or `None` if there is none. The table is ready.', { start: py`${prices}
def price_on(con, code, day):
    

for day in ["2026-03-03", "2026-03-04", "2025-12-31"]:
    print(price_on(con, "P03", day))`, solution: priceOn, hint: '`WHERE code = ? AND valid_from <= ?`, newest first, `LIMIT 1`.', done: 'A sale of 3 March keeps the price of 3 March for ever.', probe: { code: 'print(price_on(con, "P05", "2026-03-04"), price_on(con, "P99", "2026-03-04"))', why: 'We asked about another product and an unknown one. Filter by code, and return `None` when there is no row.' }, mistakes: [
    [/valid_from\s*<\s*\?/, 'On the day that a price starts, it is already valid. Use `<=`.', mine(priceOn, ['valid_from <= ?', 'valid_from < ?'])] ] }),
  read('Replace a day, whole or not at all', 'A corrected file arrives. Delete the old rows of that shop and day, then insert the new ones, inside **one** transaction: `with con:`.\n\nIf an insert fails, the delete is undone too. The old day stays.', py`import sqlite3
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (id INTEGER PRIMARY KEY)")
with con:
    con.execute("INSERT INTO t VALUES (1)")
try:
    with con:
        con.execute("DELETE FROM t")
        con.execute("INSERT INTO t VALUES (2), (2)")
except sqlite3.IntegrityError:
    print(con.execute("SELECT id FROM t").fetchall())`),
  write('Write `replace_day(con, shop, day, rows)`: delete the sales of that shop and day, then insert `rows`, a list of `(receipt, cents)`. Everything in one transaction.', { start: py`${replacing.slice(0, replacing.indexOf('def replace_day'))}def replace_day(con, shop, day, rows):
    
${replaceTask.slice(replacing.length)}`, solution: replaceTask, hint: '`with con:` starts the transaction. Use `executemany` for the inserts.', done: 'Running it twice changed nothing, and a bad file left the old day alone.', probe: { code: 'replace_day(con, "river", "2026-03-02", [("R-1", 5)])\nreplace_day(con, "hill", "2026-03-03", [("H-9", 7)])\ncon.rollback()\nprint(total())', why: 'Delete only the rows of that shop **and** that day, and commit with `with con:`.' }, mistakes: [
    [/^(?![\s\S]*with con)/, 'Without `with con:`, the delete stays when the insert fails, and the day is gone.', mine(replaceTask, ['    with con:\n        con.execute("DELETE', '    if True:\n        con.execute("DELETE'])] ] }) ] }

// The tables and the load.
const schema = py`import sqlite3
from dataclasses import astuple

SCHEMA = """
CREATE TABLE IF NOT EXISTS sales (
    shop TEXT, receipt TEXT, line INTEGER, day TEXT NOT NULL,
    code TEXT NOT NULL, qty INTEGER NOT NULL, cents INTEGER NOT NULL,
    file TEXT NOT NULL, PRIMARY KEY (shop, receipt, line));
CREATE TABLE IF NOT EXISTS refused (
    file TEXT, number INTEGER, shop TEXT, day TEXT, text TEXT, reason TEXT,
    PRIMARY KEY (file, number));
CREATE TABLE IF NOT EXISTS raw (
    file TEXT, number INTEGER, text TEXT, PRIMARY KEY (file, number));
CREATE TABLE IF NOT EXISTS loads (
    shop TEXT, day TEXT, file TEXT, read INTEGER, good INTEGER,
    refused INTEGER, repeated INTEGER, PRIMARY KEY (shop, day));
"""`
const connect = py`def connect(path="sales.db"):
    con = sqlite3.connect(path)
    con.executescript(SCHEMA)
    return con`
const forget = py`def forget(con, shop, day):
    con.execute("DELETE FROM raw WHERE file IN "
                "(SELECT file FROM loads WHERE shop = ? AND day = ?)",
                (shop, day))
    for table in ("sales", "refused", "loads"):
        con.execute(f"DELETE FROM {table} WHERE shop = ? AND day = ?",
                    (shop, day))`
const loadFile = py`def load_file(con, path):
    shop, day, version = file_info(path)
    good, refused, repeated = sort_lines(path)
    lines = read_lines(path)
    name = Path(path).name
    with con:
        forget(con, shop, day)
        con.executemany("INSERT INTO raw VALUES (?, ?, ?)",
                        [(name, n, t) for n, t in lines])
        con.executemany("INSERT INTO sales VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        [(*astuple(s), name) for s in good])
        con.executemany("INSERT INTO refused VALUES (?, ?, ?, ?, ?, ?)",
                        [(name, n, shop, day, t, why) for n, t, why in refused])
        con.execute("INSERT INTO loads VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (shop, day, name, len(lines), len(good),
                     len(refused), repeated))
    return len(good)`
const loadDay = py`def load_day(con, day, folder="inbox"):
    shops = []
    for shop, path in sorted(newest_files(day, folder).items()):
        load_file(con, path)
        shops.append(shop)
    return shops`
const totalsFn = py`def totals(con, day):
    rows = con.execute("""SELECT shop, SUM(cents) FROM sales
        WHERE day = ? GROUP BY shop ORDER BY shop""", (day,))
    return dict(rows)`

const counts = 'print([con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("sales", "refused", "raw", "loads")])'

const loader = chain(code4, [
  read('Four tables', '`sales` holds the good rows, one for each receipt line. `refused` keeps bad lines with their reason. `raw` keeps every line as it came. `loads` notes what was read for each shop and day, with its counts.\n\nWith `loads` you can see tomorrow what happened tonight.', py`tables = ["sales", "refused", "raw", "loads"]
print(", ".join(tables))`),
  { t: 'build', given: schema, q: 'The schema is typed for you. Read it, then write `connect(path="sales.db")`: open the database, run `SCHEMA` with `executescript`, and return the connection.', start: 'def connect(path="sales.db"):\n    \n', solution: connect, hint: '`sqlite3.connect(path)`, then `con.executescript(SCHEMA)`.', done: '`CREATE TABLE IF NOT EXISTS` means that you can connect every night without losing anything.', checks: [
    check('The four tables exist', 'Run the schema on the connection.', 'print([r[0] for r in connect(":memory:").execute("SELECT name FROM sqlite_master WHERE type = \'table\' ORDER BY name")])', mine(connect, ['    con.executescript(SCHEMA)\n', ''])),
    check('Opening again keeps the data', 'A second `connect` on the same file must keep what is there.', 'a = connect("x.db")\na.execute("INSERT INTO loads VALUES (\'s\', \'d\', \'f\', 1, 1, 0, 0)")\na.commit()\nprint(connect("x.db").execute("SELECT COUNT(*) FROM loads").fetchone()[0])', mine(connect, ['    con = sqlite3.connect(path)\n', '    Path(path).unlink(missing_ok=True)\n    con = sqlite3.connect(path)\n'])),
    check('The path decides the file', 'Use the `path` that is passed in.', 'connect("other.db")\nprint(Path("other.db").exists(), Path("sales.db").exists())', mine(connect, ['sqlite3.connect(path)', 'sqlite3.connect("sales.db")'])) ] },
  { t: 'build', q: 'Before a shop-day is loaded again, its old rows must go. Write `forget(con, shop, day)`. It deletes from `sales`, `refused` and `loads` for that shop and day, and from `raw` for the file that `loads` names for them.\n\nDo **not** commit: the caller decides.', start: 'def forget(con, shop, day):\n    \n', solution: forget, hint: 'Delete from `raw` first, while `loads` still knows the file name.', done: 'Nothing of the old version stays behind.', checks: [
    check('All four tables are emptied for that day', 'Delete from `raw` before you delete from `loads`.', `con = connect(":memory:")\nfor t, n in (("sales", 8), ("refused", 6), ("raw", 3), ("loads", 7)):\n    v = {"sales": "'river','R',1,'d','P',1,1,'f'", "refused": "'f',1,'river','d','t','r'", "raw": "'f',1,'t'", "loads": "'river','d','f',1,1,0,0"}[t]\n    con.execute(f"INSERT INTO {t} VALUES ({v})")\nforget(con, "river", "d")\n${counts}`, mine(forget, ['    con.execute("DELETE FROM raw WHERE file IN "\n                "(SELECT file FROM loads WHERE shop = ? AND day = ?)",\n                (shop, day))\n', ''])),
    check('Other shops and days stay', 'Delete only the rows of this shop and this day.', 'con = connect(":memory:")\nfor s, d in (("river", "d"), ("river", "e"), ("hill", "d")):\n    con.execute("INSERT INTO sales VALUES (?, \'R\', 1, ?, \'P\', 1, 1, \'f\')", (s, d)) if s == "river" and d == "d" else con.execute("INSERT INTO sales VALUES (?, ?, 1, ?, \'P\', 1, 1, \'f\')", (s, d, d))\nforget(con, "river", "d")\nprint(con.execute("SELECT shop, day FROM sales ORDER BY shop, day").fetchall())', mine(forget, ['WHERE shop = ? AND day = ?",\n                    (shop, day))', 'WHERE day = ?",\n                    (day,))'])),
    check('No commit', 'The caller owns the transaction. Leave `commit` out.', 'con = connect(":memory:")\ncon.execute("INSERT INTO loads VALUES (\'hill\', \'d\', \'f\', 1, 1, 0, 0)")\ncon.commit()\nforget(con, "hill", "d")\ncon.rollback()\nprint(con.execute("SELECT COUNT(*) FROM loads").fetchone()[0])', mine(forget, ['                    (shop, day))', '                    (shop, day))\n    con.commit()'])) ] },
  { t: 'build', q: 'The load. Write `load_file(con, path)`: sort the lines, then in **one** transaction call `forget` and add the rows of `raw`, `sales`, `refused` and `loads`. Return the number of good rows.\n\n`raw` takes `(file name, number, text)`. `astuple(s)` from `dataclasses` turns a `Sale` into its seven values, and `sales` adds the file name. `loads` is `(shop, day, file, read, good, refused, repeated)`.', start: 'def load_file(con, path):\n    shop, day, version = file_info(path)\n    good, refused, repeated = sort_lines(path)\n    lines = read_lines(path)\n    name = Path(path).name\n    \n    return len(good)\n', solution: loadFile, hint: '`with con:` around `forget` and four inserts, with `executemany` for the lists.', done: 'One shop-day arrives whole, or not at all.', checks: [
    check('Everything is stored', 'Fill all four tables with the lines of the file.', `con = connect(":memory:")\nprint(load_file(con, "inbox/market_2026-03-03.txt"))\n${counts}\nprint(con.execute("SELECT shop, day, file, read, good, refused, repeated FROM loads").fetchall())`, mine(loadFile, ['                        [(name, n, t) for n, t in lines])', '                        [(name, s.line, str(s)) for s in good])'])),
    check('A second run changes nothing', 'Forget the shop-day before you insert, in the same transaction.', `con = connect(":memory:")\nload_file(con, "inbox/hill_2026-03-02.jsonl")\nload_file(con, "inbox/hill_2026-03-02.jsonl")\n${counts}`, mine(loadFile, ['        forget(con, shop, day)\n', ''])),
    check('A broken insert leaves the old day', 'Put everything inside `with con:`, so that an error undoes all of it.', `con = connect(":memory:")\nload_file(con, "inbox/river_2026-03-03.txt")\ncon.execute("CREATE TRIGGER no BEFORE INSERT ON loads BEGIN SELECT RAISE(ABORT, 'no'); END")\ntry:\n    load_file(con, "inbox/river_2026-03-03_v2.txt")\nexcept sqlite3.IntegrityError:\n    pass\ncon.rollback()\nprint(con.execute("SELECT SUM(cents), COUNT(*) FROM sales").fetchone())`, mine(loadFile, ['    with con:\n        forget(con, shop, day)', '    with con:\n        forget(con, shop, day)\n    with con:'])) ] },
  { t: 'build', q: 'Write `load_day(con, day, folder="inbox")`: load the newest file of each shop for that day, in the order of the shop codes. Return the list of the shops that were loaded.', start: 'def load_day(con, day, folder="inbox"):\n    shops = []\n    \n    return shops\n', solution: loadDay, hint: '`newest_files(day, folder)` gives shop and path. Sort its `items()`.', done: 'A missing shop is not in the list, and you will report that later.', checks: [
    check('All shops that sent a file', 'Load each shop that `newest_files` finds.', 'con = connect(":memory:")\nprint(load_day(con, "2026-03-02"), load_day(con, "2026-03-05"))', mine(loadDay, ['sorted(newest_files(day, folder).items())', 'sorted(newest_files(day, folder).items())[:3]'])),
    check('The corrected file wins', 'For Riverside on 3 March, the `_v2` file must be loaded.', 'con = connect(":memory:")\nload_day(con, "2026-03-03")\nprint(con.execute("SELECT file FROM loads WHERE shop = \'river\'").fetchone()[0])', mine(loadDay, ['newest_files(day, folder).items()', '{file_info(p)[0]: p for p in sorted(Path(folder).glob(f"*_{day}*"), reverse=True)}.items()'])),
    check('Other folders work', 'Pass `folder` on to `newest_files`.', 'Path("spare").mkdir()\nPath("spare/hill_2026-04-01.jsonl").write_text(Path("inbox/hill_2026-03-02.jsonl").read_text().replace("2026-03-0", "2026-04-0"))\ncon = connect(":memory:")\nprint(load_day(con, "2026-04-01", "spare"))', mine(loadDay, ['newest_files(day, folder)', 'newest_files(day)'])) ] },
  { t: 'build', q: 'The first question of the manager. Write `totals(con, day)`: a dictionary from shop code to the cents of that day, sorted by shop.', start: 'def totals(con, day):\n    \n', solution: totalsFn, hint: '`GROUP BY shop ORDER BY shop`, and `dict(...)` over the rows.', done: 'Four numbers, and each comes from lines that you can show.', checks: [
    check('Refunds count', 'The refund of Riverside on 2 March is in the sum, as a negative number.', 'con = connect(":memory:")\nload_day(con, "2026-03-02")\nprint(totals(con, "2026-03-02")["river"])', mine(totalsFn, ['SELECT shop, SUM(cents) FROM sales\n        WHERE day = ?', 'SELECT shop, SUM(cents) FROM sales\n        WHERE cents > 0 AND day = ?'])),
    check('Totals for 2 March', 'Add up `cents` per shop, for the day that is passed in.', 'con = connect(":memory:")\nload_day(con, "2026-03-02")\nload_day(con, "2026-03-03")\nprint(totals(con, "2026-03-02"))', mine(totalsFn, ['WHERE day = ? GROUP BY shop ORDER BY shop""", (day,))', 'GROUP BY shop ORDER BY shop""")'])),
    check('A quiet day gives an empty dictionary', 'A day with no sales should give `{}`.', 'con = connect(":memory:")\nprint(totals(con, "2026-03-09"))', mine(totalsFn, ['    return dict(rows)', '    return dict(rows) or {"none": 0}'])) ] },
  ask('A file for Riverside arrives twice by mistake, and the program loads both. What does `sales` look like afterwards?', [
    ['The same as after one load', 'The load forgets the shop-day and inserts it again, so nothing doubles.'],
    ['Every line twice', 'The key `(shop, receipt, line)` refuses copies, and `forget` removes the old ones first.'],
    ['Empty, because of the error', 'There is no error. The old rows are removed before the new ones go in.'] ]),
  fix('A colleague writes this check. It should say `ok` when every load adds up, but it says `ok` for a broken one too. Fix `balanced`.', { start: py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE loads (read, good, refused, repeated)")
con.execute("INSERT INTO loads VALUES (7, 6, 0, 1), (9, 7, 1, 0)")

def balanced(con):
    rows = con.execute("SELECT * FROM loads").fetchall()
    return any(r == g + b + a for r, g, b, a in rows)

print(balanced(con))`, solution: py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE loads (read, good, refused, repeated)")
con.execute("INSERT INTO loads VALUES (7, 6, 0, 1), (9, 7, 1, 0)")

def balanced(con):
    rows = con.execute("SELECT * FROM loads").fetchall()
    return all(r == g + b + a for r, g, b, a in rows)

print(balanced(con))`, hint: 'One broken load is enough to make the answer no.', done: 'Every row must pass, not just one of them.', probe: { code: 'con.execute("DELETE FROM loads WHERE read = 9")\nprint(balanced(con))', why: 'We removed the broken load. Then the answer is yes.' }, mistakes: [
    [/any\(/, '`any` is true when one load is fine. You need `all`.', py`def balanced(con):
    rows = con.execute("SELECT * FROM loads").fetchall()
    return any(r == g + b + a for r, g, b, a in rows)

print(True)`] ] })
])

const part3: Unit['lessons'][number] = { id: 'de-project-6', title: 'Load the sales', summary: 'Whole days, safe to repeat', file: 'daily_sales_part3.py', built: 'sales database loader', uses: ['de-project-3', 'de-project-4'], ending: py`con = connect()
for day in days_in():
    load_day(con, day)
    print(day, totals(con, day))`, proof: { has: "2026-03-02 {'hill': 2890, 'market': 2890, 'river': 2440, 'station': 2650}" }, steps: loader }

// Products with history.
const productTable = py`import csv

PRODUCTS = """CREATE TABLE IF NOT EXISTS products (
    code TEXT, name TEXT NOT NULL, category TEXT NOT NULL,
    cents INTEGER NOT NULL, valid_from TEXT NOT NULL,
    PRIMARY KEY (code, valid_from))"""`
const loadProducts = py`def load_products(con, path="products.csv"):
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = [(r["code"], r["name"], r["category"], money(r["price"]),
                 r["valid_from"]) for r in csv.DictReader(f)]
    rows.append(("?", "Unknown product", "Unknown", 0, "0000-01-01"))
    with con:
        con.execute(PRODUCTS)
        con.executemany(
            "INSERT OR REPLACE INTO products VALUES (?, ?, ?, ?, ?)", rows)`
const productOn = py`def product_on(con, code, day):
    row = con.execute("""SELECT name, category, cents FROM products
        WHERE code = ? AND valid_from <= ?
        ORDER BY valid_from DESC LIMIT 1""", (code, day)).fetchone()
    if row is None:
        return product_on(con, "?", day)
    return row`
const viewFn = py`def make_view(con):
    with con:
        con.execute("""CREATE VIEW IF NOT EXISTS sales_named AS
            SELECT s.shop, s.day, s.code, s.qty, s.cents,
                   COALESCE(p.name, u.name) AS name,
                   COALESCE(p.category, u.category) AS category
            FROM sales s
            JOIN products u ON u.code = '?'
            LEFT JOIN products p ON p.code = s.code AND p.valid_from = (
                SELECT MAX(valid_from) FROM products
                WHERE code = s.code AND valid_from <= s.day)""")`
const categories = py`def category_totals(con, day):
    return con.execute("""SELECT category, SUM(cents) FROM sales_named
        WHERE day = ? GROUP BY category
        ORDER BY SUM(cents) DESC, category""", (day,)).fetchall()`
const top = py`def top_products(con, day, n=3):
    return con.execute("""SELECT name, SUM(qty), SUM(cents) FROM sales_named
        WHERE day = ? GROUP BY name
        ORDER BY SUM(cents) DESC, name LIMIT ?""", (day, n)).fetchall()`

const setupDb = 'con = connect(":memory:")\nload_products(con)\nmake_view(con)\nfor d in days_in():\n    load_day(con, d)\n'

const productsSteps = chain(after(loader), [
  read('A list that changes', '`products.csv` has `code`, `name`, `category`, `price` and `valid_from`. Two products appear twice, because something changed on 4 March.\n\nOne till also sells a code that is not in the list. That sale is real money, so it stays, and joins a row called **Unknown product**.', py`print(open("products.csv", encoding="utf-8").read().splitlines()[-2:])`),
  ask('The sale of `P31` has no product. What is the best choice?', [
    ['Keep it and show it as Unknown product', 'The money is in the totals, and a warning can say that the list is missing a code.'],
    ['Refuse the line', 'Then the total of the shop is smaller than the money in the till.'],
    ['Guess the product from the price', 'Several products can have the same price. A guess is silent and may be wrong.'] ]),
  { t: 'build', given: productTable, q: 'The table is typed for you. Write `load_products(con, path="products.csv")`: read the file, turn `price` into cents with `money`, and `INSERT OR REPLACE` each version. Also add the unknown row: code `?`, `Unknown product`, `Unknown`, 0 cents, from `0000-01-01`.', start: 'def load_products(con, path="products.csv"):\n    \n', solution: loadProducts, hint: '`csv.DictReader` gives one dictionary per line. Open with `utf-8-sig` and `newline=""`.', done: 'A new price adds a row. The old one stays, so old reports stay true.', checks: [
    check('All versions are stored', 'Keep every line, also two versions of the same code. The key is `(code, valid_from)`.', 'con = connect(":memory:")\nload_products(con)\nprint(con.execute("SELECT COUNT(*), COUNT(DISTINCT code) FROM products WHERE code != \'?\'").fetchone())\nprint(con.execute("SELECT cents, valid_from FROM products WHERE code = \'P03\' ORDER BY valid_from").fetchall())', mine(loadProducts, ['    rows.append(("?"', '    rows = list({r[0]: r for r in rows}.values())\n    rows.append(("?"'])),
    check('Loading twice changes nothing', 'Use `INSERT OR REPLACE`.', 'con = connect(":memory:")\nload_products(con)\nload_products(con)\nprint(con.execute("SELECT COUNT(*) FROM products WHERE code != \'?\'").fetchone()[0])', mine(loadProducts, ['INSERT OR REPLACE INTO products', 'INSERT INTO products'])),
    check('The unknown row', 'Add the row with code `?`.', 'con = connect(":memory:")\nload_products(con)\nprint(con.execute("SELECT * FROM products WHERE code = \'?\'").fetchall())', mine(loadProducts, ['    rows.append(("?", "Unknown product", "Unknown", 0, "0000-01-01"))\n', ''])) ] },
  { t: 'build', q: 'Write `product_on(con, code, day)`: `(name, category, cents)` of the version that was valid on `day`. If there is none, return the unknown product.', start: 'def product_on(con, code, day):\n    \n', solution: productOn, hint: 'Newest `valid_from` on or before the day, and `LIMIT 1`.', done: 'The same code gives different answers on different days, and that is correct.', checks: [
    check('The version of that day', 'Take the newest version with `valid_from` on or before the day. Milk is 1.40 on 3 March and 1.55 from 4 March.', 'con = connect(":memory:")\nload_products(con)\nfor code in ("P03", "P09"):\n    print(product_on(con, code, "2026-03-03"), product_on(con, code, "2026-03-04"))', mine(productOn, ['ORDER BY valid_from DESC', 'ORDER BY valid_from'])),
    check('Unknown codes', 'A code that is not in the list should give the unknown product, not `None`.', 'con = connect(":memory:")\nload_products(con)\nprint(product_on(con, "P31", "2026-03-03"))', mine(productOn, ['    if row is None:\n        return product_on(con, "?", day)\n', ''])) ] },
  { t: 'build', q: 'Now join every sale to its product. Write `make_view(con)`: a view `sales_named` with `shop`, `day`, `code`, `qty`, `cents`, `name` and `category`.\n\nJoin the version that was valid on the day of the sale (`LEFT JOIN`, with a subquery for the newest `valid_from`). Take the unknown row for the codes without one, using `COALESCE`.', start: 'def make_view(con):\n    with con:\n        con.execute("""CREATE VIEW IF NOT EXISTS sales_named AS\n            ...""")\n', solution: viewFn, hint: '`JOIN products u ON u.code = \'?\'` gives the unknown row to every sale. `COALESCE(p.name, u.name)` picks the real one first.', done: 'Nothing is copied: the view looks up the right version when you ask.', checks: [
    check('Every sale appears once', 'A `LEFT JOIN` to the right version: never two rows for one sale, never none.', `${setupDb}print(con.execute("SELECT COUNT(*), SUM(cents) FROM sales_named").fetchone())`, mine(viewFn, ['LEFT JOIN products p ON p.code = s.code AND p.valid_from = (\n                SELECT MAX(valid_from) FROM products\n                WHERE code = s.code AND valid_from <= s.day)', 'LEFT JOIN products p ON p.code = s.code'])),
    check('Unknown codes keep a name', 'Codes without a product show `Unknown product`.', `${setupDb}print(con.execute("SELECT DISTINCT code, name, category FROM sales_named WHERE code = 'P31'").fetchall())`, mine(viewFn, ['COALESCE(p.name, u.name) AS name', 'p.name AS name'])),
    check('The category of that day', 'Orange juice is `Drinks` on 3 March and `Chilled` on 4 March.', `${setupDb}print(con.execute("SELECT DISTINCT day, category FROM sales_named WHERE code = 'P09' ORDER BY day").fetchall())`, mine(viewFn, ['WHERE code = s.code AND valid_from <= s.day)', 'WHERE code = s.code)'])) ] },
  { t: 'build', q: 'Write `category_totals(con, day)`: a list of `(category, cents)` for the day, biggest first, and by name when two are equal.', start: 'def category_totals(con, day):\n    \n', solution: categories, hint: 'GROUP BY on the view, then `ORDER BY SUM(cents) DESC, category`.', done: 'A report that says what sold, and in what order.', checks: [
    check('Per category, biggest first', 'Sum per category and order from high to low.', `${setupDb}print(category_totals(con, "2026-03-05"))`, mine(categories, ['ORDER BY SUM(cents) DESC, category', 'ORDER BY category'])),
    check('Only that day', 'Filter on the day that is passed in.', `${setupDb}print(category_totals(con, "2026-03-02"), category_totals(con, "2026-03-09"))`, mine(categories, ['WHERE day = ? GROUP BY', 'WHERE day >= ? GROUP BY'])) ] },
  { t: 'build', q: 'Write `top_products(con, day, n=3)`: the `n` products with the most money on that day, as `(name, quantity, cents)`. Order by money, then name.', start: 'def top_products(con, day, n=3):\n    \n', solution: top, hint: '`SUM(qty)`, `SUM(cents)`, grouped by name, `LIMIT ?`.', done: 'A question that Nadia has not asked yet, answered in five lines.', checks: [
    check('The three best', 'Order by the money, biggest first, then by name.', `${setupDb}print(top_products(con, "2026-03-02"))`, mine(top, ['ORDER BY SUM(cents) DESC, name', 'ORDER BY SUM(qty) DESC, name'])),
    check('n decides how many', 'Use the parameter `n`.', `${setupDb}print(len(top_products(con, "2026-03-02", 5)), len(top_products(con, "2026-03-02", 1)))`, mine(top, ['(day, n)', '(day, 3)'])) ] }
])

const part4: Unit['lessons'][number] = { id: 'de-project-7', title: 'Products with history', summary: 'The price of that day', file: 'daily_sales_part4.py', built: 'sales database with products', uses: ['de-project-3', 'de-project-4', 'de-project-6'], ending: py`con = connect()
load_products(con)
make_view(con)
for day in days_in():
    load_day(con, day)
print(category_totals(con, "2026-03-04"))
print(top_products(con, "2026-03-04"))`, proof: { has: 'Bakery' }, steps: productsSteps }

export const unit3: Unit = { title: 'The database', lessons: [design, part3, part4] }
export const code7 = after(productsSteps)
