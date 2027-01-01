import { chain } from '../chain.ts'
import { ask, check, fix, order, read, says } from '../make.ts'
import type { Unit } from '../types.ts'
import { after, mine, py, tills } from './data.ts'

// Read both tills into one shape.
const imports = py`import json
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path`
const shape = py`SHOPS = {"market": "Market Street", "river": "Riverside",
         "hill": "Hillview", "station": "Old Station"}
LOCAL = timezone(timedelta(hours=8))

@dataclass
class Sale:
    shop: str
    receipt: str
    line: int
    day: str
    code: str
    qty: int
    cents: int`
const fileInfo = py`def file_info(path):
    parts = Path(path).stem.split("_")
    version = int(parts[2][1:]) if len(parts) > 2 else 1
    return parts[0], parts[1], version`
const readLines = py`def read_lines(path):
    text = Path(path).read_text(encoding="utf-8-sig")
    lines = []
    for number, line in enumerate(text.splitlines(), 1):
        line = line.strip()
        if line and not line.startswith("receipt;"):
            lines.append((number, line))
    return lines`
const parseOld = py`def money(text):
    try:
        return int(Decimal(text.replace(",", ".")) * 100)
    except InvalidOperation:
        raise ValueError(f"unreadable amount {text!r}")

def parse_old(shop, text):
    receipt, line, sold_at, code, qty, amount = text.split(";")
    day = datetime.strptime(sold_at, "%d.%m.%Y %H:%M").date().isoformat()
    return Sale(shop, receipt, int(line), day, code, int(qty),
                money(amount))`
const parseNew = py`def parse_new(shop, text):
    item = json.loads(text)
    at = datetime.fromisoformat(item["at"]).astimezone(LOCAL)
    return Sale(shop, item["receipt"], int(item["line"]),
                at.date().isoformat(), item["sku"], int(item["qty"]),
                int(item["cents"]))

def parse(path, shop, text):
    if Path(path).suffix == ".jsonl":
        return parse_new(shop, text)
    return parse_old(shop, text)`

const reader = chain('', [
  read('The plan for reading', 'Both tills must end up as the **same** thing: a `Sale` with a shop, receipt, line, local day, product code, quantity and amount in cents. Everything later works on that shape and never asks which till it came from.\n\nThe text of each line is kept as it arrived. If somebody doubts a number, you can show what the till wrote.', py`from dataclasses import dataclass

@dataclass
class Sale:
    shop: str
    cents: int

print(Sale("river", 320))`),
  { t: 'build', given: imports, files: tills, q: 'Start the program. Make a dictionary `SHOPS` from the file code to the name: `market` is `Market Street`, `river` is `Riverside`, `hill` is `Hillview`, `station` is `Old Station`.\n\nMake `LOCAL`, the time zone of the shops (UTC+8), and a dataclass `Sale` with `shop`, `receipt`, `line`, `day`, `code`, `qty` and `cents`, in this order.', start: '', solution: shape, hint: '`timezone(timedelta(hours=8))`, and `@dataclass` above the class.', done: 'The one shape that the rest of the program knows.', checks: [
    check('The four shops', '`SHOPS` should map each file code to the shop name, in the order of the task.', 'print(SHOPS)', mine(shape, ['"Old Station"}', '"Station"}'])),
    check('A Sale holds seven values', 'Give `Sale` the seven fields in the order of the task, and decorate it with `@dataclass`.', 'print(Sale("river", "R-1", 1, "2026-03-02", "P03", 2, 280))', mine(shape, ['    code: str\n    qty: int', '    qty: int\n    code: str'])),
    check('The shops are eight hours ahead', '`LOCAL` should be 8 hours after UTC.', 'print(datetime(2026, 1, 1, 12, tzinfo=timezone.utc).astimezone(LOCAL).hour)', mine(shape, ['hours=8', 'hours=-8'])) ] },
  { t: 'build', q: 'The name of a file says which shop and day it is for. Write `file_info(path)`: it returns `(shop, day, version)`.\n\n`river_2026-03-03.txt` is version 1, and `river_2026-03-03_v2.txt` is version 2.', start: 'def file_info(path):\n    \n', solution: fileInfo, hint: '`Path(path).stem` is the name without folder and ending. Split it on `_`.', done: 'A corrected file now has a number that you can compare.', checks: [
    check('Shop, day and version 1', 'A file without `_v2` is version 1. The day is the second part of the name.', 'print(file_info("inbox/river_2026-03-03.txt"), file_info("inbox/hill_2026-03-02.jsonl"))', mine(fileInfo, ['else 1', 'else 0'])),
    check('Later versions', 'The number after `v` is the version, as a whole number.', 'print(file_info("inbox/river_2026-03-03_v2.txt"), file_info("inbox/river_2026-03-03_v12.txt"))', mine(fileInfo, ['int(parts[2][1:])', 'int(parts[2][-1])'])) ] },
  ask('Why read a till file with `encoding="utf-8-sig"`?', [
    ['It removes a BOM at the start, if there is one', 'The `-sig` form treats the three BOM bytes as a mark and drops them. Without a BOM it changes nothing.'],
    ['It makes reading faster', 'The speed is the same.'],
    ['It turns decimal commas into points', 'Encodings only turn bytes into characters. Commas stay commas.'] ]),
  { t: 'build', q: 'Write `read_lines(path)`: a list of `(number, text)` pairs, where `number` is the line number in the file, starting at 1.\n\nRead with `utf-8-sig`, strip spaces, and leave out blank lines and the header line that starts with `receipt;`.', start: 'def read_lines(path):\n    \n', solution: readLines, hint: '`enumerate(text.splitlines(), 1)` gives the numbers, before you skip any line.', done: 'Line numbers match what a person sees when they open the file.', checks: [
    check('The header is left out', 'The first pair should be line 2 of the file, because line 1 is the header.', 'print(read_lines("inbox/market_2026-03-02.txt")[:2])', mine(readLines, [' and not line.startswith("receipt;")', ''])),
    check('Blank lines are skipped, numbers stay', 'Skip the blank line, but keep counting it.', 'print([n for n, t in read_lines("inbox/market_2026-03-02.txt")])', mine(readLines, ['for number, line in enumerate(text.splitlines(), 1):', 'for number, line in enumerate([x for x in text.splitlines() if x.strip()], 1):'])),
    check('Spaces and the BOM are gone', 'Strip each line, and read with `utf-8-sig`.', 'rows = read_lines("inbox/market_2026-03-02.txt") + read_lines("inbox/hill_2026-03-03.jsonl")\nprint(sum(len(t) for n, t in rows), len(rows))', mine(readLines, ['line = line.strip()', 'line = line if line.strip() else ""'])) ] },
  says('Money in a text file is read with `Decimal`, not `float`. What does this print?', 'from decimal import Decimal\nprint(int(float("4.35") * 100), int(Decimal("4.35") * 100))', [
    ['434 435', 'Yes. The float is a little below 4.35, and `int` cuts off the rest.'],
    ['435 435', 'Only `Decimal` gets it right here. The float becomes 434.99999999999994.'],
    ['4.35 4.35', 'Both are multiplied by 100 and turned into whole numbers.'] ]),
  { t: 'build', q: 'The old tills. Write `money(text)`: cents from a text with a comma or a point, such as `4,35`. For text that is no number, raise `ValueError` with a message that starts with `unreadable amount`.\n\nThen write `parse_old(shop, text)` for a line `receipt;line;sold_at;code;qty;amount`, with `sold_at` like `02.03.2026 07:12`. It returns a `Sale`.', start: 'def money(text):\n    \n\ndef parse_old(shop, text):\n    \n', solution: parseOld, hint: '`Decimal` raises `InvalidOperation`, which is not a `ValueError`. `datetime.strptime(sold_at, "%d.%m.%Y %H:%M")` reads the date.', done: 'A bad value now raises one kind of error, whatever was wrong with it.', checks: [
    check('Cents from a comma', 'Turn the comma into a point and count in whole cents with `Decimal`.', 'print(money("4,35"), money("-3,20"), money("1.55"))', mine(parseOld, ['int(Decimal(text.replace(",", ".")) * 100)', 'int(float(text.replace(",", ".")) * 100)'])),
    check('Bad text is a ValueError', 'Catch `InvalidOperation` and raise a `ValueError` whose message starts with `unreadable amount`.', 'try:\n    money("3,2O")\nexcept ValueError as e:\n    print(str(e)[:17])', mine(parseOld, ['raise ValueError(f"unreadable amount {text!r}")', 'raise ValueError("bad number")'])),
    check('A line becomes a Sale', 'Split on `;`, and make `line` and `qty` whole numbers. The day is `YYYY-MM-DD`.', 'print(parse_old("river", "R-105;1;02.03.2026 14:10;P04;-1;-3,20"))', mine(parseOld, ['day = datetime.strptime(sold_at, "%d.%m.%Y %H:%M").date().isoformat()', 'day = sold_at.split()[0]'])) ] },
  fix('A colleague reads the date like this. It runs, but 2 March comes out as 3 February. Fix `day_of`.', { start: py`from datetime import datetime

def day_of(text):
    return datetime.strptime(text, "%m.%d.%Y %H:%M").date().isoformat()

print(day_of("02.03.2026 07:12"))`, solution: py`from datetime import datetime

def day_of(text):
    return datetime.strptime(text, "%d.%m.%Y %H:%M").date().isoformat()

print(day_of("02.03.2026 07:12"))`, hint: 'The shops write day, month, year.', done: 'A swapped day and month passes silently for the first twelve days of every month.', probe: { code: 'print(day_of("05.03.2026 18:00"), day_of("31.03.2026 07:00"))', why: 'We tried other days. The day comes first, then the month.' }, mistakes: [
    [/%m\.%d/, 'This still reads the month first. The shops write the day first.', py`from datetime import datetime

def day_of(text):
    return datetime.strptime(text, "%m.%d.%Y %H:%M").date().isoformat()

print(day_of("02.03.2026 07:12"))`] ] }),
  { t: 'build', q: 'The newer tills write one JSON object per line: `receipt`, `line`, `at` (UTC, ending in `Z`), `sku`, `qty` and `cents`.\n\nWrite `parse_new(shop, text)`, with the day as the **local** day. Then write `parse(path, shop, text)`: it calls `parse_new` for a `.jsonl` path and `parse_old` otherwise.', start: 'def parse_new(shop, text):\n    \n\ndef parse(path, shop, text):\n    \n', solution: parseNew, hint: '`json.loads`, then `datetime.fromisoformat(item["at"]).astimezone(LOCAL)`.', done: 'Both tills now give the same shape.', checks: [
    check('The local day', 'A sale at 23:20 UTC belongs to the next day in the shop. Convert to `LOCAL` before you take the date.', 'print(parse_new("hill", \'{"receipt": "H-1", "line": 1, "at": "2026-03-01T23:20:00Z", "sku": "P05", "qty": 1, "cents": 450}\'))', mine(parseNew, ['.astimezone(LOCAL)', ''])),
    check('parse picks the right reader', 'A `.jsonl` file is JSON. Any other file is the old format.', 'print(parse("inbox/x.txt", "river", "R-1;1;02.03.2026 09:00;P01;2;3,60"))\nprint(parse("inbox/x.jsonl", "hill", \'{"receipt": "H-2", "line": 2, "at": "2026-03-02T01:00:00Z", "sku": "P01", "qty": 2, "cents": 360}\'))', mine(parseNew, ['== ".jsonl"', '== ".json"'])),
    check('Numbers are numbers', '`line`, `qty` and `cents` should be whole numbers, also if a till writes them as text.', 'print(parse_new("hill", \'{"receipt": "H-3", "line": "2", "at": "2026-03-02T01:00:00Z", "sku": "P01", "qty": "2", "cents": "360"}\'))', mine(parseNew, ['int(item["line"])', 'item["line"]'])) ] },
  ask('The old tills write local time already. What would go wrong if you converted it from UTC too?', [
    ['Afternoon sales would move to the next day', 'Yes. Adding 8 hours to 18:00 gives 02:00 the next morning.'],
    ['Nothing, the date is only a date', 'The date comes from the time, and adding hours can change it.'],
    ['Python would raise an error', 'It converts any time that you give it a zone for. No error, only wrong days.'] ])
])

const part1: Unit['lessons'][number] = { id: 'de-project-3', title: 'Read both tills', summary: 'Two formats, one shape', file: 'daily_sales_part1.py', built: 'till reader', uses: [], ending: py`for path in sorted(Path("inbox").iterdir()):
    shop, day, version = file_info(path)
    count = len(read_lines(path))
    print(f"{path.name}: {shop}, {day}, version {version}, {count} lines")`, proof: { has: 'market_2026-03-02.txt: market, 2026-03-02, version 1, 7 lines' }, steps: reader }

// Check every line.
const rules = py`def quantity_rule(sale, day):
    if sale.qty == 0 or abs(sale.qty) > 50:
        return f"impossible quantity {sale.qty}"

RULES = [quantity_rule]

def check(sale, day):
    for rule in RULES:
        reason = rule(sale, day)
        if reason:
            return reason`
const signs = py`def sign_rule(sale, day):
    if (sale.qty < 0) != (sale.cents < 0):
        return "quantity and amount disagree"

RULES.append(sign_rule)`
const sortLines = py`def sort_lines(path):
    shop, day, version = file_info(path)
    good, refused, repeated, seen = [], [], 0, set()
    for number, text in read_lines(path):
        try:
            sale = parse(path, shop, text)
        except (ValueError, KeyError) as error:
            refused.append((number, text, str(error)))
            continue
        key = (sale.receipt, sale.line)
        reason = check(sale, day)
        if reason:
            refused.append((number, text, reason))
        elif key in seen:
            repeated += 1
        else:
            seen.add(key)
            good.append(sale)
    return good, refused, repeated`
const newest = py`def newest_files(day, folder="inbox"):
    found = {}
    for path in sorted(Path(folder).glob(f"*_{day}*")):
        shop, _, version = file_info(path)
        if shop not in found or version > file_info(found[shop])[2]:
            found[shop] = path
    return found`
const days = py`def days_in(folder="inbox"):
    return sorted({file_info(path)[1] for path in Path(folder).iterdir()})

def day_counts(day, folder="inbox"):
    read = good = refused = repeated = 0
    for path in newest_files(day, folder).values():
        kept, bad, again = sort_lines(path)
        read += len(read_lines(path))
        good += len(kept)
        refused += len(bad)
        repeated += again
    return read, good, refused, repeated`

const checker = chain(after(reader), [
  read('Refuse, do not drop', 'A line that fails a check must not vanish. It goes to a list of **refused** lines, with its reason, and somebody can look at it later.\n\nSo the counts must always add up: lines **read** = **good** + **refused** + **repeated**. If they do not, you lost a line without knowing it.', py`read, good, refused, repeated = 7, 6, 0, 1
print(read == good + refused + repeated)`),
  { t: 'match', q: 'What should happen to each of these lines?', rows: [
    { label: 'an amount written as `3,2O`', answer: 'refused: unreadable amount', why: 'Nobody can know what it was. Keep the text and say why.' },
    { label: 'a quantity of `-1` with an amount of `-3,20`', answer: 'good, it is a refund', why: 'Money that went back is part of what happened.' },
    { label: 'the same receipt and line, twice', answer: 'counted as repeated', why: 'The second copy is not new money. It must not count, and it must not be lost from the counts.' },
    { label: 'a quantity of `400` litres of milk', answer: 'refused: impossible quantity', why: 'A small shop does not sell that. Refuse it and let a person decide.' } ], bank: ['refused: impossible quantity', 'refused: unreadable amount', 'good, it is a refund', 'counted as repeated'], done: 'These are your rules. Write them down in code, so they are the same every night.' },
  { t: 'build', q: 'Each rule is a function `rule(sale, day)` that returns a reason, or nothing when the sale is fine. Write `quantity_rule`: refuse a quantity of 0, or more than 50 in either direction, with `impossible quantity <qty>`.\n\nMake a list `RULES` with it, and `check(sale, day)`: the reason of the first rule that fails, or `None`.', start: 'def quantity_rule(sale, day):\n    \n\nRULES = []\n\ndef check(sale, day):\n    \n', solution: rules, hint: '`abs(sale.qty)` covers both directions. In `check`, return inside the loop only when there is a reason.', done: 'New rules can be added to the list without touching `check`.', checks: [
    check('Impossible quantities', 'Quantity 0 and anything above 50 or below -50 should give a reason.', 'for q in (0, 400, -60):\n    print(q, quantity_rule(Sale("hill", "H-1", 1, "2026-03-02", "P03", q, 100), "2026-03-02"))', mine(rules, ['abs(sale.qty) > 50', 'sale.qty > 50'])),
    check('Normal sales pass', '`check` should return `None` for a normal sale and for a refund.', 'for q in (1, -1, 50):\n    print(check(Sale("hill", "H-1", 1, "2026-03-02", "P03", q, 100 if q > 0 else -100), "2026-03-02"))', mine(rules, ['> 50', '>= 50'])),
    check('check asks every rule', '`check` should try each rule in `RULES` and return the first reason.', 'RULES.insert(0, lambda s, d: "first" if s.code == "P99" else None)\nprint(check(Sale("hill", "H", 1, "d", "P99", 1, 1), "d"), check(Sale("hill", "H", 1, "d", "P01", 60, 1), "d"))', mine(rules, ['for rule in RULES:\n        reason = rule(sale, day)', 'for rule in [quantity_rule]:\n        reason = rule(sale, day)'])) ] },
  { t: 'build', q: 'A refund has a negative quantity and a negative amount. A line with only one of them negative is broken. Write `sign_rule` and add it to `RULES` with `append`. Its reason is `quantity and amount disagree`.', start: 'def sign_rule(sale, day):\n    \n\nRULES.append(sign_rule)\n', solution: signs, hint: 'Compare `sale.qty < 0` with `sale.cents < 0`. They must be the same.', done: 'One more rule, added in two lines.', checks: [
    check('Disagreeing signs are refused', 'A negative quantity with a positive amount, and the other way round, should get the reason.', 'for q, c in ((-1, 320), (1, -320), (-1, -320), (2, 280)):\n    print(check(Sale("river", "R", 1, "d", "P04", q, c), "d"))', mine(signs, ['(sale.qty < 0) != (sale.cents < 0)', 'sale.qty < 0 and sale.cents > 0'])),
    check('It is in the list', 'Add `sign_rule` to `RULES`, so that `check` uses it.', 'print([r.__name__ for r in RULES])', mine(signs, ['RULES.append(sign_rule)', 'RULES = [sign_rule]'])) ] },
  says('`int("x")` and `"a;b".split(";")` can fail in different ways. What does this print?', 'try:\n    receipt, line = "R-1".split(";")\nexcept ValueError:\n    print("ValueError")', [
    ['ValueError', 'Yes. A line with too few parts cannot be unpacked, and that is a `ValueError` too.'],
    ['IndexError', 'No index was used. Unpacking too few values raises `ValueError`.'],
    ['Nothing', 'There is only one part, so unpacking into two names fails.'] ]),
  { t: 'build', q: 'Now one file. Write `sort_lines(path)`. It returns `good` (a list of `Sale`), `refused` (a list of `(number, text, reason)`) and `repeated` (a count).\n\nA line that `parse` cannot read is refused (catch `ValueError` and `KeyError`, and use the message as reason). Then ask `check`. A `(receipt, line)` that was already kept counts as repeated.', start: 'def sort_lines(path):\n    shop, day, version = file_info(path)\n    good, refused, repeated, seen = [], [], 0, set()\n    \n    return good, refused, repeated\n', solution: sortLines, hint: 'Loop over `read_lines(path)`. Keep the keys of the good sales in `seen`.', done: 'Every line ends up in exactly one of three places.', checks: [
    check('Good, refused, repeated', 'The lines of each file must be split into the three groups, and add up.', 'for name in ("inbox/hill_2026-03-02.jsonl", "inbox/market_2026-03-03.txt", "inbox/station_2026-03-04.jsonl"):\n    g, r, n = sort_lines(name)\n    print(len(g), len(r), n)', mine(sortLines, ['        elif key in seen:\n            repeated += 1\n', ''])),
    check('Refused lines keep their text and reason', 'Each refused entry is `(number, text, reason)`.', 'for item in sort_lines("inbox/market_2026-03-03.txt")[1] + sort_lines("inbox/station_2026-03-04.jsonl")[1]:\n    print(item[1:])', mine(sortLines, ['refused.append((number, text, str(error)))', 'refused.append((number, text, "bad line"))'])),
    check('The line number of the refused line', 'Use the number from `read_lines`, not a count of your own.', 'print([r[0] for r in sort_lines("inbox/market_2026-03-03.txt")[1]])', mine(sortLines, ['refused.append((number, text, str(error)))', 'refused.append((number - 1, text, str(error)))'])),
    check('A copy of a refused line is refused, not repeated', 'Put a sale into `seen` only when you keep it.', 'Path("inbox/hill_2026-03-09.jsonl").write_text(\'{"receipt": "H-9", "line": 1, "at": "2026-03-09T01:00:00Z", "sku": "P01", "qty": 99, "cents": 1}\\n\' * 2)\nprint(len(sort_lines("inbox/hill_2026-03-09.jsonl")[1]), sort_lines("inbox/hill_2026-03-09.jsonl")[2])', mine(sortLines, ['        reason = check(sale, day)\n        if reason:\n            refused.append((number, text, reason))\n        elif key in seen:\n            repeated += 1\n        else:\n            seen.add(key)', '        reason = check(sale, day)\n        if key in seen:\n            repeated += 1\n            continue\n        seen.add(key)\n        if reason:\n            refused.append((number, text, reason))\n        else:'])) ] },
  { t: 'build', q: 'The corrected file. Write `newest_files(day, folder="inbox")`: a dictionary from shop to the path of its file for that day. If there are several versions, keep the highest.', start: 'def newest_files(day, folder="inbox"):\n    found = {}\n    \n    return found\n', solution: newest, hint: '`Path(folder).glob(f"*_{day}*")` finds all files of a day. Compare versions with `file_info`.', done: 'A corrected file now replaces the first one without anybody touching it.', checks: [
    check('One file for each shop', 'Each shop that sent something for the day appears once.', 'print(sorted((k, v.name) for k, v in newest_files("2026-03-02").items()))', mine(newest, ['f"*_{day}*"', 'f"*_{day}*.txt"'])),
    check('The highest version wins', 'For 3 March, Riverside has `_v2`. It must replace the first file.', 'print(newest_files("2026-03-03")["river"].name)', mine(newest, ['version > file_info', 'version < file_info'])),
    check('Version 10 beats version 2', 'Compare the version numbers, not the file names.', 'for v in ("", "_v2", "_v10"):\n    Path(f"inbox/hill_2026-03-08{v}.jsonl").write_text("")\nprint(newest_files("2026-03-08")["hill"].name)', mine(newest, ['        if shop not in found or version > file_info(found[shop])[2]:\n            found[shop] = path', '        found[shop] = path'])),
    check('Missing shops are left out', 'Station sent nothing on 5 March, so it must not be in the dictionary.', 'print(sorted(newest_files("2026-03-05")), newest_files("2026-03-07"))', mine(newest, ['    found = {}\n', '    found = dict.fromkeys(["hill", "market", "river", "station"], "")\n    found = {k: Path(f"x_{k}_v0") for k in found}\n'])) ] },
  { t: 'build', q: 'Write `days_in(folder="inbox")`: the sorted days that have a file. Then `day_counts(day, folder="inbox")`: `(read, good, refused, repeated)`, added up over the newest files of that day.', start: 'def days_in(folder="inbox"):\n    \n\ndef day_counts(day, folder="inbox"):\n    \n', solution: days, hint: 'A set of `file_info(path)[1]` gives the days. Call `sort_lines` and `read_lines` for each newest file.', done: 'Run this over the week, and no line can disappear without you seeing it.', checks: [
    check('The days', 'Each day appears once, oldest first.', 'print(days_in())', mine(days, ['sorted({file_info(path)[1] for path in Path(folder).iterdir()})', 'sorted(file_info(path)[1] for path in Path(folder).iterdir())'])),
    check('Only the newest file counts', 'On 3 March, the corrected Riverside file replaces the first one. Use `newest_files`.', 'print(day_counts("2026-03-03"))', mine(days, ['newest_files(day, folder).values()', 'sorted(Path(folder).glob(f"*_{day}*"))'])),
    check('The counts add up', 'For each day, read must equal good plus refused plus repeated.', 'for d in days_in():\n    print(d, day_counts(d))', mine(days, ['repeated += again', 'repeated = again'])) ] },
  order('Put the steps of a nightly check in order. Each line prints its step.', 'First find the files, then sort their lines, then count and compare.', [
    ['print("find the newest file of each shop")', 'Everything starts with the right file.'],
    ['print("sort each line: good, refused or repeated")', 'A file must be chosen before you read it.'],
    ['print("check that read = good + refused + repeated")', 'The counts exist only after sorting.'] ])
])

const part2: Unit['lessons'][number] = { id: 'de-project-4', title: 'Check every line', summary: 'Nothing is lost without a reason', file: 'daily_sales_part2.py', built: 'till checker', uses: ['de-project-3'], ending: py`for day in days_in():
    read, good, refused, repeated = day_counts(day)
    print(f"{day}: read {read}, good {good}, refused {refused}, "
          f"repeated {repeated}")`, proof: { has: '2026-03-02: read 26, good 25, refused 0, repeated 1' }, steps: checker }

export const unit2: Unit = { title: 'Read and check', lessons: [part1, part2] }
export const code4 = after(checker)
