import { ask, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { mine, py } from './data.ts'

// The request: words become rules, rules become small functions.
const lineSum = py`def sales_total(lines):
    total = 0
    for qty, cents in lines:
        total += cents
    return total
`
const lineSumTask = py`${lineSum}
print(sales_total([(2, 360), (1, 210), (-1, -320)]))`

const refunds = py`def refunds(lines):
    back = [cents for qty, cents in lines if qty < 0]
    return len(back), sum(back)
`
const refundsTask = py`${refunds}
print(refunds([(2, 360), (-1, -320), (1, 210), (-2, -280)]))`

const dayOf = py`from datetime import datetime, timedelta, timezone

LOCAL = timezone(timedelta(hours=8))

def business_day(utc_text):
    at = datetime.fromisoformat(utc_text)
    return at.astimezone(LOCAL).date().isoformat()
`
const dayTask = py`${dayOf}
print(business_day("2026-03-01T23:20:00Z"))
print(business_day("2026-03-02T10:40:00Z"))`

const late = py`from datetime import date, timedelta

def is_late(newest, today):
    yesterday = date.fromisoformat(today) - timedelta(days=1)
    return date.fromisoformat(newest) < yesterday
`
const lateTask = py`${late}
print(is_late("2026-03-05", "2026-03-06"))
print(is_late("2026-03-04", "2026-03-06"))`

const change = py`def money_text(cents):
    return f"{cents / 100:.2f}"

def change(today, before):
    if before is None:
        return "new"
    sign = "+" if today >= before else "-"
    return sign + money_text(abs(today - before))
`
const changeTask = py`${change}
print(change(3290, 2560))
print(change(2560, 3290))
print(change(2560, None))`

const request: Unit['lessons'][number] = { id: 'de-project-1', title: 'The request', summary: 'Vague wishes become rules', steps: [
  read('Your first real job', 'Harvest Lane is a chain of four small grocery shops: Market Street, Riverside, Hillview and Old Station. You are their first and only data engineer.\n\nThe manager, Nadia Okoro, wrote to you:\n\n"Each morning I want to see what we sold yesterday, per shop. If something is off, I want to know. Seven o\'clock."\n\nBefore any code, turn these wishes into rules that a program can check.', py`print("shops: 4, deadline: 07:00")`),
  { t: 'match', q: 'Each wish hides a question that you must answer. Match them.', rows: [
    { label: '"What we sold"', answer: 'Do refunds count, and do repeated lines?', why: 'A total can mean money taken in, or money kept after giving some back.' },
    { label: '"Yesterday"', answer: 'Which clock decides the day of a sale?', why: 'A till may write UTC time, which is not the shop\'s own day.' },
    { label: '"If something is off"', answer: 'Which checks, and what counts as a difference?', why: '"Off" needs a list that a program can run through.' },
    { label: '"Seven o\'clock"', answer: 'What happens when a file has not come?', why: 'A report on time with a hole in it is better than no report, if it says so.' } ],
  bank: ['Do refunds count, and do repeated lines?', 'Which clock decides the day of a sale?', 'Which checks, and what counts as a difference?', 'What happens when a file has not come?'], done: 'You now have four questions to take back to Nadia, or to decide and write down.' },
  ask('Nadia says: "Sales means what the till really took in." A customer bought eggs for 3.20 and brought them back. What does the daily total do with the return?', [
    ['It subtracts 3.20', 'The money went back to the customer, so the till did not keep it.'],
    ['It ignores the return', 'Then the total says more than the till holds, and the manager\'s own count will not match.'],
    ['It adds 3.20, since it is another event', 'Money that leaves the till must not increase the sales.'] ]),
  write('A till line has a quantity and an amount in cents. A refund has a negative quantity and a negative amount.\n\nWrite `sales_total(lines)`: the cents that stayed, from a list of `(qty, cents)` pairs.', { start: py`def sales_total(lines):
    

print(sales_total([(2, 360), (1, 210), (-1, -320)]))`, solution: lineSumTask, hint: 'Refunds already carry a minus sign, so one plain sum is enough.', done: 'Money stays in whole cents, and the refund takes itself off.', probe: { code: 'print(sales_total([]), sales_total([(-1, -500)]))', why: 'We tried an empty day and a day with only a refund.' }, mistakes: [
    [/if\s+qty\s*>\s*0/, 'This leaves out refunds, so the total is higher than what the till kept.', mine(lineSumTask, ['total += cents', 'if qty > 0:\n            total += cents'])],
    [/abs\(/, '`abs` turns the refund into extra sales. Keep the minus sign.', mine(lineSumTask, ['total += cents', 'total += abs(cents)'])] ] }),
  write('Nadia also wants to see the refunds. Write `refunds(lines)`: it returns two values, the **number** of refund lines and their **total** in cents (negative).', { start: py`def refunds(lines):
    

print(refunds([(2, 360), (-1, -320), (1, 210), (-2, -280)]))`, solution: refundsTask, hint: 'Keep the amounts of the lines whose quantity is below zero, then count and add them.', done: 'Two numbers that answer "how much came back?".', probe: { code: 'print(refunds([(3, 100)]), refunds([(-3, -99)]))', why: 'We tried a day without refunds and one with a single refund of three items.' }, mistakes: [
    [/sum\(\s*qty/, 'This adds up quantities. The question is how much money went back.', py`def refunds(lines):
    back = [qty for qty, cents in lines if qty < 0]
    return len(back), sum(qty for qty, cents in lines if qty < 0)

print(refunds([(2, 360), (-1, -320), (1, 210), (-2, -280)]))`] ] }),
  read('Which day is it?', 'The two newer tills write time in UTC, marked with a `Z`. The shops are 8 hours ahead of UTC.\n\nA shop that opens at 07:00 starts at 23:00 UTC on the **day before**. If you cut the date off the UTC text, every early sale moves to yesterday.', py`from datetime import datetime, timedelta, timezone

at = datetime.fromisoformat("2026-03-01T23:20:00Z")
print(at.date())
print(at.astimezone(timezone(timedelta(hours=8))))`),
  write('Write `business_day(utc_text)`: the local date of a sale as text, such as `2026-03-02`. The shops are at UTC+8 all year. Python has no names of time zones here, so use a fixed offset.', { start: py`from datetime import datetime, timedelta, timezone

LOCAL = timezone(timedelta(hours=8))

def business_day(utc_text):
    

print(business_day("2026-03-01T23:20:00Z"))
print(business_day("2026-03-02T10:40:00Z"))`, solution: dayTask, hint: 'Read the text with `fromisoformat`, turn it with `astimezone(LOCAL)`, then take the date.', done: 'Two times with two UTC dates, and both belong to the business day of 2 March.', probe: { code: 'print(business_day("2026-03-02T16:30:00Z"), business_day("2026-12-31T20:00:00Z"))', why: 'We asked for sales near midnight. Convert to local time first, then take the date.' }, must: [{ has: /astimezone|timedelta\(\s*hours/, why: 'Convert to the local time, so that it also works at midnight.' }], mistakes: [
    [/utc_text\[\s*:\s*10\s*\]/, 'The first ten characters are the UTC date, so early sales land on the day before.', py`def business_day(utc_text):
    return utc_text[:10]

print(business_day("2026-03-01T23:20:00Z"))
print(business_day("2026-03-02T10:40:00Z"))`] ] }),
  write('The report is due at 07:00, when yesterday is over. Write `is_late(newest, today)`: both are dates as text. It is late when the newest file is older than **yesterday**.', { start: py`from datetime import date, timedelta

def is_late(newest, today):
    

print(is_late("2026-03-05", "2026-03-06"))
print(is_late("2026-03-04", "2026-03-06"))`, solution: lateTask, hint: 'Work out yesterday with `timedelta(days=1)`, then compare dates, not text with numbers.', done: '"Late" is now a yes or no, and a program can put it in the report.', probe: { code: 'print(is_late("2026-02-28", "2026-03-01"), is_late("2026-03-06", "2026-03-06"), is_late("2025-12-31", "2026-01-02"))', why: 'We asked across the ends of a month and a year. Use date arithmetic.' }, mistakes: [
    [/<=\s*yesterday/, 'With `<=`, a file from yesterday counts as late, and it is exactly on time.', mine(lateTask, ['< yesterday', '<= yesterday'])] ] }),
  write('The report compares each shop with the day before. Write `change(today, before)` for amounts in cents: `+7.30` or `-7.30`, and `new` when `before` is `None`. `money_text` is ready.', { start: py`def money_text(cents):
    return f"{cents / 100:.2f}"

def change(today, before):
    

print(change(3290, 2560))
print(change(2560, 3290))
print(change(2560, None))`, solution: changeTask, hint: 'Handle `None` first. Then pick the sign, and format the size of the difference with `abs`.', done: 'A day without a number is "new", not a fake zero.', probe: { code: 'print(change(100, 100), change(0, 5), change(0, None))', why: 'We tried equal days and a day with nothing. Only `None` means that there is no earlier day.' }, mistakes: [
    [/money_text\(\s*today\s*-\s*before\s*\)/, 'The difference already carries a minus sign, so you get two of them. Format `abs(today - before)`.', mine(changeTask, ['money_text(abs(today - before))', 'money_text(today - before)'])] ] }) ] }

// Look before you build: profile the files.
const counting = py`from pathlib import Path

for path in sorted(Path("inbox").iterdir()):
    print(path.name, len(path.read_text(encoding="utf-8").splitlines()))`
const marks = py`from pathlib import Path

for path in sorted(Path("inbox").iterdir()):
    text = path.read_bytes()
    if text.startswith(b"\xef\xbb\xbf"):
        print(path.name, "starts with a BOM")
    lines = text.splitlines()
    blank = sum(1 for line in lines if not line.strip())
    if blank:
        print(path.name, "blank lines:", blank)`
const amounts = py`from decimal import Decimal, InvalidOperation
from pathlib import Path

for path in sorted(Path("inbox").glob("*.txt")):
    rows = path.read_text(encoding="utf-8-sig").split("\n")[1:]
    for row in rows:
        if not row.strip():
            continue
        amount = row.split(";")[5].strip()
        try:
            Decimal(amount.replace(",", "."))
        except InvalidOperation:
            print(path.name, amount)`
const doubles = py`import json
from collections import Counter
from pathlib import Path

for path in sorted(Path("inbox").glob("*.jsonl")):
    seen = Counter()
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            item = json.loads(line)
            seen[item["receipt"], item["line"]] += 1
    for key, n in seen.items():
        if n > 1:
            print(path.name, key, n)`
const extremes = py`import json
from pathlib import Path

rows = []
for path in Path("inbox").glob("*.jsonl"):
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            item = json.loads(line)
            rows.append((item["qty"], path.name, item["receipt"]))
rows.sort()
print("smallest", rows[0])
print("largest", rows[-1])`
const unknown = py`import csv
import json
from pathlib import Path

with open("products.csv", encoding="utf-8", newline="") as f:
    known = {row["code"] for row in csv.DictReader(f)}
found = set()
for path in Path("inbox").glob("*.jsonl"):
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            found.add(json.loads(line)["sku"])
print(sorted(found - known))`
const absent = py`from pathlib import Path

shops = ["hill", "market", "river", "station"]
days = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"]
for day in days:
    for shop in shops:
        if not list(Path("inbox").glob(f"{shop}_{day}*")):
            print("no file:", shop, day)`

const look: Unit['lessons'][number] = { id: 'de-project-2', title: 'Look before you build', summary: 'Let the files tell you what is wrong', steps: [
  read('Never trust the files', 'Four shops, two kinds of till. The Market Street and Riverside tills write text files with `;` between the values, a decimal comma and local time. Hillview and Old Station write JSON Lines, with cents and UTC time.\n\nYou could start coding at once. A professional first **profiles** the files: counts them, reads them, and hunts for surprises.', py`print(open("inbox/market_2026-03-02.txt", encoding="utf-8").read()[:80])`),
  write('Start with an inventory. For each file in `inbox`, in order of the names, print the name and the number of lines, separated by a space.', { start: py`from pathlib import Path
`, solution: counting, hint: '`sorted(Path("inbox").iterdir())`, then `read_text(...).splitlines()`.', done: 'Sixteen files. One of them has a `_v2` in its name, and one shop is missing on the last day.', probe: { code: 'print("ok")', why: 'Print only the lines that the task asks for.' }, mistakes: [
    [/print\(\s*path\s*,/, '`path` prints the folder too. Use `path.name` for the file name alone.', mine(counting, ['print(path.name,', 'print(path,'])] ] }),
  ask('`river_2026-03-03.txt` and `river_2026-03-03_v2.txt` are both in the inbox. What is the `_v2` file most likely to be?', [
    ['A corrected version of the same day, sent again', 'Tills and shop staff resend a day after fixing a mistake. The newest version should win.'],
    ['A second batch of sales of the same day', 'Then the two files would hold different receipts. Open both and compare: the receipts are the same.'],
    ['A copy that can be added to the first', 'Adding both would count the whole day twice.'] ]),
  write('Invisible things break programs. A **BOM** is a mark of three bytes that some programs put at the start of a text file.\n\nFor each file in `inbox` in name order, print a line `<name> starts with a BOM` when the file begins with the three BOM bytes, and `<name> blank lines: <n>` when it has blank lines.', { start: py`from pathlib import Path

for path in sorted(Path("inbox").iterdir()):
    text = path.read_bytes()
    `, solution: marks, hint: 'A BOM is `b"\\xef\\xbb\\xbf"` at the start. A blank line is empty after `strip()`.', done: 'Two of the sixteen files hide something that you cannot see on screen.', mistakes: [
    [/read_text\(/, 'Reading as text hides the BOM as an odd character. Read the bytes.', mine(marks, ['text = path.read_bytes()', 'text = path.read_text(encoding="utf-8-sig").encode()'])] ] }),
  read('What a value can look like', 'Till files hold text. A digit 0 and a letter O look alike, and a program cannot add the second one.\n\nSo test each value that should be a number: try to turn it into one, and catch the error.', py`from decimal import Decimal, InvalidOperation

for text in ["3,20", "3,2O"]:
    try:
        print(Decimal(text.replace(",", ".")))
    except InvalidOperation:
        print("unreadable:", text)`),
  write('Print every amount that is not a number, in the `.txt` files: the file name and the amount. The amount is the last of six values on a line. Skip the header and blank lines.', { start: py`from decimal import Decimal, InvalidOperation
from pathlib import Path
`, solution: amounts, hint: 'Open with `encoding="utf-8-sig"`, take the lines after the first, split on `;`.', done: 'One amount in one file. A sum over it would have crashed the whole night.', mistakes: [
    [/split\("\\n"\)(?!\[1:\])/, 'The first line is the header, and the word `amount` is no number. Start at the second line.', mine(amounts, ['split("\\n")[1:]', 'split("\\n")'])] ] }),
  write('A till that resends a file can repeat a line. In the `.jsonl` files, print every `(receipt, line)` pair that appears more than once: the file name, the pair and the count.', { start: py`import json
from collections import Counter
from pathlib import Path
`, solution: doubles, hint: 'Count the pairs in one `Counter` for each file, and skip blank lines.', done: 'One line came twice. Without this check, that sale is counted twice.', probe: { code: 'print("ok")', why: 'Print only the pairs that are repeated.' }, mistakes: [
    [/seen\[\s*item\["receipt"\]\s*\]\s*\+=/, 'A receipt with two lines is normal. Count the pair of receipt and line.', mine(doubles, ['seen[item["receipt"], item["line"]] += 1', 'seen[item["receipt"]] += 1'])] ] }),
  write('Quantities say a lot. In the `.jsonl` files, print the smallest and the largest quantity as `smallest (qty, file, receipt)` and `largest (...)`.', { start: py`import json
from pathlib import Path
`, solution: extremes, hint: 'Build a list of tuples `(qty, name, receipt)` and sort it. The first and the last are your answer.', done: 'No refund in these files, and a 400. Nobody buys 400 litres of milk in a small shop.', mistakes: [
    [/max\(\s*item\["qty"\]/, 'A lone number says nothing about where it is. Keep the file and the receipt with it.', py`import json
from pathlib import Path

rows = []
for path in Path("inbox").glob("*.jsonl"):
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            item = json.loads(line)
            rows.append(max(item["qty"], 0))
print("smallest", min(rows))
print("largest", max(rows))`] ] }),
  write('Every sale names a product code. Print a sorted list of the codes in the `.jsonl` files that are **not** in `products.csv`.', { start: py`import csv
import json
from pathlib import Path
`, solution: unknown, hint: 'Make a set of the known codes and a set of the used codes, then subtract.', done: 'A code that the product list does not know. The sale is real, so you must keep it.', mistakes: [
    [/known\s*-\s*found/, 'That gives the products that were not sold. Subtract the other way round.', mine(unknown, ['found - known', 'known - found'])] ] }),
  write('Last, which files never came? The shops are `hill`, `market`, `river` and `station`, and the days are 2 to 5 March 2026. For each missing file print `no file: <shop> <day>`, day by day.', { start: py`from pathlib import Path

shops = ["hill", "market", "river", "station"]
days = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"]
`, solution: absent, hint: 'Two loops, and `Path("inbox").glob(f"{shop}_{day}*")` finds a file of any version.', done: 'You found it before Nadia would have. That is what profiling is for.', mistakes: [
    [/\.exists\(\)/, 'Two tills use two endings, and a corrected file has `_v2`. Search with a pattern such as `glob`.', py`from pathlib import Path

shops = ["hill", "market", "river", "station"]
days = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"]
for day in days:
    for shop in shops:
        if not Path(f"inbox/{shop}_{day}.txt").exists():
            print("no file:", shop, day)`] ] }) ] }

export const unit1: Unit = { title: 'The request', lessons: [request, look] }
