import { ask, write } from '../make.ts'
import type { Step, Unit } from '../types.ts'
import { code7 } from './unit3.ts'
import { friday, mine, py } from './data.ts'

// The practice project: Friday goes wrong. `harvest.py` is the pipeline of the course so far.
const harvest = `${code7}

def week_database():
    con = connect(":memory:")
    load_products(con)
    make_view(con)
    for day in days_in():
        load_day(con, day)
    return con
`
const files = { ...friday, 'harvest.py': harvest }
const head = py`from harvest import *

con = week_database()`
const tryAll = py`${head}
for path in sorted(Path("friday").glob("*_2026-03-06*")):
    try:
        print(path.name, load_file(con, path))
    except Exception as error:
        print(path.name, f"{type(error).__name__}: {error}")`
const byDay = py`from collections import Counter
from harvest import *

path = "friday/river_2026-03-06.txt"
days = Counter(parse(path, "river", text).day for n, text in read_lines(path))
print(dict(days))`
const already = py`${head}
path = "friday/river_2026-03-06.txt"
for number, text in read_lines(path):
    sale = parse(path, "river", text)
    row = con.execute(
        "SELECT day FROM sales WHERE shop = 'river' "
        "AND receipt = ? AND line = ?",
        (sale.receipt, sale.line)).fetchone()
    if row:
        print(sale.receipt, sale.line, row[0])`
const rule = py`def day_rule(sale, day):
    if sale.day != day:
        return f"sold on {sale.day}, not on {day}"

RULES.append(day_rule)`
const fixed = py`${head}

${rule}

load_day(con, "2026-03-06", "friday")
print(totals(con, "2026-03-06"))
print(con.execute(
    "SELECT COUNT(*), reason FROM refused WHERE day = '2026-03-06' "
    "GROUP BY reason").fetchall())`
const loaded = py`${head}

${rule}

load_day(con, "2026-03-06", "friday")`
const unknownTask = py`${loaded}
for row in con.execute("""SELECT code, COUNT(*), SUM(cents)
        FROM sales_named
        WHERE day = '2026-03-06' AND name = 'Unknown product'
        GROUP BY code ORDER BY code"""):
    print(*row)`
const compare = py`import csv
${loaded}
ours = totals(con, "2026-03-06")
with open("friday/closing_totals.csv", encoding="utf-8-sig", newline="") as f:
    for row in csv.DictReader(f):
        typed = money(row["total"])
        if ours[row["shop"]] != typed:
            print(f"{row['shop']}: till {ours[row['shop']] / 100:.2f}, "
                  f"typed {typed / 100:.2f}")`

const steps: Step[] = [
  write('It is Saturday morning. Nadia writes: "Riverside is missing from Friday\'s numbers, but the shop was open."\n\nThe new files are in `friday/`. `harvest.py` is your pipeline so far, and `week_database()` gives a database with Monday to Thursday. Load each Friday file with `load_file`, and print its name with the number of sales, or the error as `Name: message`.', { files, start: py`${head}
`, solution: tryAll, hint: 'Loop over `Path("friday").glob("*_2026-03-06*")` in sorted order, with `try` around `load_file`.', done: 'Riverside is not missing. The database refused it, and left no half-loaded day.', probe: { code: 'print(con.execute("SELECT COUNT(*) FROM loads WHERE day = \'2026-03-06\'").fetchone()[0])', why: 'Load into `con`, and let the other shops load even when one fails.' }, mistakes: [
    [/^(?![\s\S]*try)/, 'The first error stops the program, and the other shops are never loaded. Catch it for each file.', mine(tryAll, ['    try:\n        print(path.name, load_file(con, path))\n    except Exception as error:\n        print(path.name, f"{type(error).__name__}: {error}")', '    print(path.name, load_file(con, path))'])] ] }),
  write('The key `(shop, receipt, line)` already exists. Before you change anything, look at the file. Count how many lines of `friday/river_2026-03-06.txt` were sold on each day, and print the result as a dictionary.', { files, start: py`from collections import Counter
from harvest import *

path = "friday/river_2026-03-06.txt"
`, solution: byDay, hint: '`parse(path, "river", text).day` for each line of `read_lines(path)`, counted with `Counter`.', done: 'A Friday file with Thursday\'s sales in it. The till was not cleared before it wrote the file.', probe: { code: 'print("ok")', why: 'Print the dictionary only.' }, mistakes: [
    [/Counter\(\s*read_lines/, 'That counts whole lines. Take the day of each sale first.', mine(byDay, ['Counter(parse(path, "river", text).day for n, text in read_lines(path))', 'Counter(read_lines(path))'])] ] }),
  write('Which of those lines are in the database already? For each line of the Friday file that has a row in `sales` with the same receipt and line, print the receipt, the line and the day that the database holds.', { files, start: py`${head}
path = "friday/river_2026-03-06.txt"
`, solution: already, hint: 'Parse each line, then ask the database with `shop`, `receipt` and `line`.', done: 'Every one of them is Thursday\'s sale, already counted. That is why the key refused the file.', mistakes: [
    [/^(?![\s\S]*\bif\b)/, 'A new sale has no row, and `fetchone()` gives `None`. Check for it before you read the day.', mine(already, ['    if row:\n        print', '    print'])] ] }),
  write('Now the repair. Write `day_rule(sale, day)`: it refuses a sale of another day with `sold on <sale day>, not on <day>`. Add it to `RULES`.\n\nThen load Friday with `load_day` and print `totals(con, "2026-03-06")`, and the refused rows of Friday as a count and a reason.', { files, start: py`${head}

def day_rule(sale, day):
    

RULES.append(day_rule)

load_day(con, "2026-03-06", "friday")
`, solution: fixed, hint: 'The rule returns a text only when `sale.day != day`. Then `GROUP BY reason` on the `refused` table.', done: 'Riverside is back. Thursday\'s copies are kept as refused lines, so you can show them.', probe: { code: 'print(day_rule(Sale("river", "R", 1, "2026-03-05", "P01", 1, 1), "2026-03-06"))\nprint(day_rule(Sale("river", "R", 1, "2026-03-06", "P01", 1, 1), "2026-03-06"))', why: 'Check the rule with a sale of the same day and of another day. The reason must match the task.' }, mistakes: [
    [/sale\.day\s*<\s*day/, 'A line from a later day is just as wrong. Refuse any day that differs.', mine(fixed, ['sale.day != day', 'sale.day < day'], ['"2026-03-06", "friday")\nprint', '"2026-03-06", "friday")\nprint(day_rule(Sale("x", "y", 1, "2026-03-09", "P", 1, 1), "2026-03-06"))\nprint'])] ] }),
  write('While you look at Friday: were there sales of products that the list does not know? Use the view `sales_named`, and print the code, the number of lines and the cents for each one.', { files, start: py`${loaded}
`, solution: unknownTask, hint: '`WHERE name = \'Unknown product\'` and `GROUP BY code`.', done: 'A new product, `P13`, at two shops. Somebody must add it to `products.csv`.', mistakes: [
    [/name\s*(=|==)\s*['"]\?/, 'The unknown products have the name `Unknown product`. `?` is only the code of the unknown row.', mine(unknownTask, ["name = 'Unknown product'", "name = '?'"])] ] }),
  write('Last, the closing totals that the managers typed on Friday are in `friday/closing_totals.csv` (`shop,day,total`). Print each shop whose till total differs, as `shop: till 1.00, typed 2.00`.', { files, start: py`import csv
${loaded}
`, solution: compare, hint: '`totals(con, "2026-03-06")` gives the till side. `money` reads `14.40` too.', done: 'Riverside matches now, which proves your repair. Market Street differs by 1.00, and that you cannot decide alone.', probe: { code: 'print(len(ours))', why: 'Keep the till totals in `ours`, from `totals`.' }, mistakes: [
    [/float\(/, 'Money as `float` can miss a match by a tiny fraction. Use `money`, which counts cents.', mine(compare, ['typed = money(row["total"])', 'typed = float(row["total"]) * 100 + 0.000001'])] ] }),
  ask('What do you write to Nadia?', [
    ['Riverside is loaded now. Its till sent Thursday again, and I refused the copies. Market Street differs by 1.00, and P13 is not in the product list.', 'Right. What happened, what you did, and what she has to decide, with no guesses.'],
    ['Everything is fixed.', 'One total still differs and one product is unknown. She would find that out later.'],
    ['The database had an error, so Friday needs to be done by hand.', 'You understand the error now and it is fixed. Say what happened in her words, not the program\'s.'] ], { files: {} })
]

export const unit4: Unit = { title: 'A bad day', lessons: [{ id: 'de-project-project', title: 'Friday goes wrong', summary: 'Find it, prove it, fix it', project: true, steps }] }
