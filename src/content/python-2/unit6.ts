import { chain } from '../chain.ts'
import { ask, check, read } from '../make.ts'
import type { Unit } from '../types.ts'

const imports = `import csv
import json
from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path`
const amount = `class ExpenseError(ValueError):
    pass

def to_amount(text):
    try:
        amount = round(Decimal(text.strip().replace(",", "")), 2)
        if amount > 0:
            return amount
    except InvalidOperation:
        pass
    raise ExpenseError(f"Not a valid amount: {text}")`
const day = `def to_day(text):
    try:
        return date.fromisoformat(text.strip())
    except ValueError as error:
        raise ExpenseError(f"Not a valid date: {text}") from error`
const expense = `CATEGORIES = ("transport", "hotel", "food", "costumes", "other")

@dataclass(frozen=True)
class Expense:
    day: date
    category: str
    amount: Decimal
    note: str = ""

    def __post_init__(self):
        if self.category not in CATEGORIES:
            raise ExpenseError(f"Unknown category: {self.category}")

    @property
    def month(self):
        return self.day.strftime("%Y-%m")`
const row = `def to_row(expense):
    return {
        "day": expense.day.isoformat(),
        "category": expense.category,
        "amount": str(expense.amount),
        "note": expense.note,
    }

def from_row(row):
    try:
        day, category, amount = row["day"], row["category"], row["amount"]
        note = row.get("note") or ""
    except (KeyError, TypeError) as error:
        raise ExpenseError("A column is missing") from error
    return Expense(to_day(str(day)), str(category).strip().lower(),
                   to_amount(str(amount)), str(note))`
const rows = `def read_rows(rows, start=1):
    expenses = []
    problems = []
    for number, row in enumerate(rows, start=start):
        try:
            expenses.append(from_row(row))
        except ExpenseError as error:
            problems.append(f"Row {number}: {error}")
    return expenses, problems`
const save = `def save(expenses, path):
    text = json.dumps([to_row(e) for e in expenses], indent=2)
    Path(path).write_text(text, encoding="utf-8")`
const load = `def load(path):
    path = Path(path)
    if not path.exists():
        return [], []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        expenses, problems = read_rows(data)
    except (ValueError, TypeError):
        expenses, problems = [], [f"{path.name} cannot be read"]
    if problems:
        copy = path.with_suffix(".damaged")
        copy.write_bytes(path.read_bytes())
        problems.append(f"The old file was kept as {copy.name}")
    return expenses, problems`
const totals = `def totals_by(expenses, key):
    totals = defaultdict(Decimal)
    for e in expenses:
        totals[key(e)] += e.amount
    return dict(totals)`
const report = `def report(expenses):
    if not expenses:
        return "No expenses yet"
    lines = [f"Total: {sum(e.amount for e in expenses):,.2f}", "By month"]
    months = totals_by(expenses, lambda e: e.month)
    for month, money in sorted(months.items()):
        lines.append(f"  {month}: {money:,.2f}")
    lines.append("By category")
    kinds = totals_by(expenses, lambda e: e.category)
    for kind, money in sorted(kinds.items(), key=lambda p: (-p[1], p[0])):
        lines.append(f"  {kind}: {money:,.2f}")
    return "\\n".join(lines)`
const exportCsv = `def export_csv(expenses, path):
    with open(path, "w", encoding="utf-8", newline="") as f:
        names = ["day", "category", "amount", "note"]
        writer = csv.DictWriter(f, fieldnames=names)
        writer.writeheader()
        for e in expenses:
            writer.writerow(to_row(e))`
const importCsv = `def import_csv(path):
    try:
        with open(path, encoding="utf-8-sig", newline="") as f:
            return read_rows(csv.DictReader(f), start=2)
    except (FileNotFoundError, UnicodeDecodeError) as error:
        raise ExpenseError(f"Cannot read {path}") from error`
const tracker = `class Tracker:
    def __init__(self, path):
        self.path = path
        self.expenses, self.problems = load(path)

    def add(self, day, category, amount, note=""):
        expense = from_row({"day": day, "category": category,
                            "amount": amount, "note": note})
        self.expenses.append(expense)
        save(self.expenses, self.path)
        return expense

    def import_file(self, path):
        found, problems = import_csv(path)
        known = set(self.expenses)
        new = [e for e in found if e not in known]
        self.expenses.extend(new)
        save(self.expenses, self.path)
        return len(new), problems`
const tests = `def run_tests():
    assert to_amount("1,250.5") == Decimal("1250.50")
    for bad in ["", "twelve", "0", "-5"]:
        try:
            to_amount(bad)
        except ExpenseError:
            pass
        else:
            assert False, f"{bad} was accepted"

    lunch = Expense(date(2026, 3, 5), "food", Decimal("120.50"), "Lunch")
    fuel = Expense(date(2026, 4, 1), "transport", Decimal("80"))
    snack = Expense(date(2026, 4, 2), "food", Decimal("9.50"))
    assert from_row(to_row(lunch)) == lunch

    totals = totals_by([lunch, fuel, snack], lambda e: e.category)
    assert totals == {"food": Decimal("130"), "transport": Decimal("80")}`
const main = `def main(path="expenses.json"):
    tracker = Tracker(path)
    for problem in tracker.problems:
        print("Warning:", problem)
    while True:
        command = input("add, report, import, export or quit? ")
        command = command.strip().lower()
        if command == "quit":
            break
        try:
            if command == "add":
                tracker.add(input("Day: "), input("Category: "),
                            input("Amount: "), input("Note: "))
                print("Saved")
            elif command == "report":
                print(report(tracker.expenses))
            elif command == "import":
                count, problems = tracker.import_file(input("File: "))
                print(f"Added: {count}")
                for problem in problems:
                    print("Skipped", problem)
            elif command == "export":
                export_csv(tracker.expenses, input("File: "))
                print("Exported")
            else:
                print("Please type one of the five words")
        except (ExpenseError, OSError) as error:
            print(error)`

const mine = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [from, to]) => { if (!c.includes(from)) throw new Error(`Not in the model answer: ${from}`); return c.replace(from, to) }, code)
const fake = (answers: string[]) => `answers = ${JSON.stringify(answers)}\ndef input(q=""):\n    return answers.pop(0)\n`
/** Prints the answer of each call, or the kind of error. */
const tryAll = (calls: string[], message = false) => `def attempt(call):
    try:
        print(call())
    except ExpenseError as e:
        print("ExpenseError${message ? ':", e' : '"'})
${calls.map((c) => `attempt(lambda: ${c})`).join('\n')}`
const three = `items = [Expense(date(2026, 4, 1), "food", Decimal("1200.50")),
         Expense(date(2026, 3, 5), "hotel", Decimal("2400")),
         Expense(date(2026, 3, 6), "food", Decimal("99.50"), "Soup, bread")]
`
/** The learner's tests must stop when this version is in place. */
const caught = (swap: string) => `${swap}
try:
    run_tests()
    print("missed")
except (AssertionError, ExpenseError):
    print("caught")`
const badRows = '[{"day": "2026-03-05", "category": "food", "amount": "50"}, {"day": "2026-03-06", "category": "food", "amount": "lots"}]'

export const unit6: Unit = { title: 'Your project', lessons: [
  { id: 'python-2-build', title: 'Build an expense tracker', summary: 'Checked, saved and ready for a report', project: true, built: 'expense tracker', file: 'my_expense_tracker.py', proof: { inputs: ['add', '2026-03-05', 'transport', '1,250.50', 'Van rental', 'report', 'quit'], has: 'Total: 1,250.50' }, ending: '# Test the parts first, then start the program\nif __name__ == "__main__":\n    run_tests()\n    main()', steps: chain('', [
    read('A shoebox full of receipts', 'Tomas keeps the money of the Lantern Players. The receipts are in a shoebox, and at the end of a tour nobody knows where the money went.\n\nYou will write the program that replaces the box. You build it in the four layers you know: data with its checks, storage, calculations, and last the part that talks.\n\nThe imports are typed for you. Each step keeps what you made before.'),
    { t: 'build', given: imports, q: 'Everything starts as text. Write `to_amount(text)`, which returns a Decimal rounded to 2 decimals. Spaces around it and commas for thousands are allowed.\n\nFor anything else, raise an `ExpenseError` with a message like `Not a valid amount: twelve`. That includes 0, negative amounts, and the word `nan`, which some programs write into empty cells.', start: 'class ExpenseError(ValueError):\n    pass\n\ndef to_amount(text):\n    ', solution: amount, demo: 'print(to_amount(" 1,250.5 "))\ntry:\n    to_amount("twelve")\nexcept ExpenseError as error:\n    print(error)', hint: 'Clean the text with `.strip()` and `.replace(",", "")`. `Decimal(...)` raises InvalidOperation for bad text. Comparing `nan` with 0 raises it too, so put the comparison inside the `try` as well.', done: 'All money goes through this one door, whether it was typed or comes from a file.', checks: [
      check('Good amounts are read exactly', '" 1,250.5 " should give 1250.50, and "80" should give 80.00. Remove the spaces and commas, and use `round(..., 2)` on a Decimal.', 'print(repr(to_amount(" 1,250.5 ")), repr(to_amount("80")))', mine(amount, ['.replace(",", "")', '.replace(",", ".")'])),
      check('Text that is no number is refused', '"twelve" and an empty text should raise an ExpenseError. `Decimal` raises InvalidOperation, so catch that and raise your own.', tryAll(['to_amount("twelve")', 'to_amount("")'], true), mine(amount, ['InvalidOperation', 'ValueError'])),
      check('0 and negative amounts are refused', 'An expense must be more than 0. Check it after rounding, because 0.001 becomes 0.00.', tryAll(['to_amount("0")', 'to_amount("-50")', 'to_amount("0.001")']), mine(amount, ['amount > 0', 'amount >= 0'])),
      check('The word nan is refused', '`Decimal("nan")` works without an error, and it means "not a number". Only the comparison with 0 raises InvalidOperation. Put the comparison inside the `try`.', tryAll(['to_amount("nan")', 'to_amount("NaN")']), 'class ExpenseError(ValueError):\n    pass\n\ndef to_amount(text):\n    try:\n        amount = round(Decimal(text.strip().replace(",", "")), 2)\n    except InvalidOperation:\n        raise ExpenseError(f"Not a valid amount: {text}")\n    if amount <= 0:\n        raise ExpenseError(f"Not a valid amount: {text}")\n    return amount') ] },
    { t: 'build', q: 'Now the date. Write `to_day(text)`. It reads the form `2026-03-05` and returns a real date.\n\nSpaces around it are fine. For anything else, it raises an ExpenseError with a message like `Not a valid date: 2026-02-30`.', start: 'def to_day(text):\n    ', solution: day, demo: 'print(to_day("2026-03-05"))\ntry:\n    to_day("2026-02-30")\nexcept ExpenseError as error:\n    print(error)', hint: '`date.fromisoformat` does the reading, and it raises a ValueError when the day does not exist.', done: 'A 30th of February cannot get in any more.', checks: [
      check('Good dates become real dates', 'The result must be a date, not text. Use `date.fromisoformat`, and `.strip()` for the spaces.', 'print(repr(to_day("2026-03-05")), repr(to_day(" 2026-12-31 ")))', 'def to_day(text):\n    date.fromisoformat(text.strip())\n    return text'),
      check('Impossible dates are refused', '"2026-02-30" and "yesterday" should raise an ExpenseError with the text in the message.', tryAll(['to_day("2026-02-30")', 'to_day("yesterday")'], true), 'def to_day(text):\n    return date.fromisoformat(text.strip())') ] },
    { t: 'build', q: 'The heart of the program. Write the **frozen** dataclass `Expense` with `day`, `category`, `amount` and `note`, which is empty by default.\n\nA category that is not in `CATEGORIES` raises an ExpenseError with a message like `Unknown category: snacks`.\n\nAdd the property `month`, which returns text such as `2026-03`.', start: 'CATEGORIES = ("transport", "hotel", "food", "costumes", "other")\n\n', solution: expense, demo: 'lunch = Expense(date(2026, 3, 5), "food", Decimal("120.50"), "Lunch")\nprint(lunch)\nprint(lunch.month)', hint: '`@dataclass(frozen=True)`, four fields with their types, the check in `__post_init__`, and `self.day.strftime("%Y-%m")` in the property.', done: 'If an Expense exists, its category is right. The rest of the program can rely on that.', checks: [
      check('An expense keeps its four values', 'Use the names `day`, `category`, `amount` and `note`, in this order. The note is optional.', 'e = Expense(date(2026, 3, 5), "food", Decimal("120.50"))\nprint(e.day, e.category, e.amount, repr(e.note))\nprint(Expense(date(2026, 3, 5), "food", Decimal("1"), "Tea").note)', mine(expense, ['note: str = ""', 'note: str = "none"'])),
      check('Unknown categories are refused', 'Check in `__post_init__` whether the category is in `CATEGORIES`, and raise an ExpenseError if it is not.', tryAll(['Expense(date(2026, 3, 5), "snacks", Decimal("5"))'], true), mine(expense, ['if self.category not in CATEGORIES', 'if not self.category'])),
      check('The month has two digits', 'March is `2026-03`, not `2026-3`. Otherwise the months are sorted wrong later. Use `strftime("%Y-%m")`, and `@property`, so it works without brackets.', 'print(Expense(date(2026, 3, 5), "food", Decimal("1")).month)', mine(expense, ['self.day.strftime("%Y-%m")', 'f"{self.day.year}-{self.day.month}"'])),
      check('It cannot be changed', 'Write `@dataclass(frozen=True)`. Later, that also lets us put expenses into a set.', 'e = Expense(date(2026, 3, 5), "food", Decimal("1"))\ntry:\n    e.amount = Decimal("999")\nexcept AttributeError:\n    pass\nprint(e.amount, len({e, e}))', mine(expense, ['(frozen=True)', ''])) ] },
    { t: 'build', q: 'Files hold text, so we need a translation in both directions.\n\n`to_row(expense)` returns a dictionary with `day`, `category`, `amount` and `note`, all as text.\n\n`from_row(row)` makes an Expense from such a dictionary and uses your checks. Clean the category with `.strip().lower()`. A row without a note is fine. When another key is missing, raise an ExpenseError with the message `A column is missing`.', start: 'def to_row(expense):\n    return {\n        "day": expense.day.isoformat(),\n        \n    }\n\ndef from_row(row):\n    ', solution: row, demo: 'row = {"day": "2026-03-05", "category": " Food ", "amount": "120.5"}\nlunch = from_row(row)\nprint(lunch)\nprint(to_row(lunch))', hint: '`to_day(...)` and `to_amount(...)` do the hard work. Read `row["day"]`, `row["category"]` and `row["amount"]` inside a `try` that catches KeyError. For the note, use `row.get("note") or ""`.', done: 'There and back without losing a centavo. Whatever comes in, from a person or a file, meets the same checks.', checks: [
      check('to_row gives only text', 'JSON has no dates and no Decimals. Use `.isoformat()` for the day and `str(...)` for the amount.', 'print(to_row(Expense(date(2026, 3, 5), "food", Decimal("120.50"), "Lunch")))', mine(row, ['str(expense.amount)', 'float(expense.amount)'])),
      check('from_row gives real values', 'The day must become a date and the amount a Decimal. " Food " should become `food`, and the note may be missing.', 'print(from_row({"day": "2026-03-05", "category": " Food ", "amount": "120.5"}))\nprint(from_row({"day": "2026-03-05", "category": "hotel", "amount": "1,000", "note": "Two nights"}))', mine(row, ['str(category).strip().lower()', 'str(category)'])),
      check('A missing column is reported', 'A row without `amount` should raise an ExpenseError with the message `A column is missing`. Catch the KeyError.', tryAll(['from_row({"day": "2026-03-05", "category": "food"})', 'from_row({})'], true), mine(row, ['(KeyError, TypeError)', 'IndexError'])),
      check('Your checks are used', 'A wrong amount, date or category must raise an ExpenseError here too. Call `to_amount` and `to_day`.', tryAll(['from_row({"day": "2026-03-05", "category": "food", "amount": "-4"})', 'from_row({"day": "soon", "category": "food", "amount": "4"})', 'from_row({"day": "2026-03-05", "category": "gifts", "amount": "4"})']), mine(row, ['to_amount(str(amount))', 'round(Decimal(str(amount).replace(",", "")), 2)'])) ] },
    { t: 'build', q: 'One bad row must not stop the others.\n\nWrite `read_rows(rows, start=1)`. It returns two lists: the good expenses, and the problems as text, such as `Row 2: Not a valid amount: lots`. The first row has the number `start`.', start: 'def read_rows(rows, start=1):\n    ', solution: rows, demo: `good, problems = read_rows(${badRows})\nprint(good)\nprint(problems)`, hint: '`enumerate(rows, start=start)`, and a `try` inside the loop. The message of the error is ready to use in an f-string.', done: 'Nothing is lost without a word. A person can look up each problem by its number.', checks: [
      check('Good rows are kept', 'Good rows should end up in the first list, also when a bad row stands between them. Put the `try` inside the loop.', `good, problems = read_rows([{"day": "2026-03-05", "category": "food", "amount": "50"}, {}, {"day": "2026-03-07", "category": "hotel", "amount": "900"}])\nprint(good)`, mine(rows, ['            problems.append(f"Row {number}: {error}")', '            problems.append(f"Row {number}: {error}")\n            break'])),
      check('Problems say which row and why', 'Each problem looks like `Row 2: Not a valid amount: lots`.', `print(read_rows(${badRows})[1])`, mine(rows, ['f"Row {number}: {error}"', 'f"Row {number}"'])),
      check('Counting can start elsewhere', 'With `start=2`, the first row is `Row 2`. Pass `start` on to `enumerate`.', 'print(read_rows([{}, {}], start=2)[1])', mine(rows, ['start=start', 'start=1'])) ] },
    { t: 'build', q: 'Storage comes next. Write `save(expenses, path)`. It writes all expenses as JSON, with `indent=2`, as a list of rows.\n\nIf something cannot be saved, the old file must stay as it was.', start: 'def save(expenses, path):\n    ', solution: save, demo: 'save([Expense(date(2026, 3, 5), "food", Decimal("120.50"), "Lunch")], "expenses.json")\nprint(Path("expenses.json").read_text(encoding="utf-8"))', hint: 'Make the whole text first with `json.dumps([to_row(e) for e in expenses], indent=2)`. Only then write it.', done: 'Text first, file second. You know why.', checks: [
      check('The file holds all expenses', 'Write a list with one dictionary per expense, made with `to_row`.', `${three}save(items, "a.json")\nprint(json.loads(Path("a.json").read_text(encoding="utf-8")))`, mine(save, ['for e in expenses]', 'for e in expenses[:1]]'])),
      check('A person can read it', 'Use `indent=2`, so each value stands on its own line.', `${three}save(items, "a.json")\nprint(Path("a.json").read_text(encoding="utf-8").count("\\n") > 10)`, mine(save, [', indent=2', ''])),
      check('A failed save keeps the old file', 'We tried to save something broken, and the old file was damaged. Create the text with `json.dumps` **before** you open the file.', `${three}save(items, "a.json")\nold = Path("a.json").read_text(encoding="utf-8")\ntry:\n    save([items[0], None], "a.json")\nexcept Exception:\n    pass\nprint(Path("a.json").read_text(encoding="utf-8") == old)`, 'def save(expenses, path):\n    with open(path, "w", encoding="utf-8") as f:\n        json.dump([to_row(e) for e in expenses], f, indent=2)') ] },
    read('What can happen to a file', 'On the first day, there is no file. Later, a crash or a careless edit can damage it. Broken JSON and wrong letters raise a kind of ValueError. JSON that is not a list can raise a TypeError in your loop.\n\nThe quiet danger: you load what is left, and the next save **overwrites** the rest. So keep a copy first. `with_suffix` changes the ending, and `read_bytes` reads even a broken file.', `from pathlib import Path

path = Path("expenses.json")
path.write_text('[{"day": "2026-03', encoding="utf-8")

copy = path.with_suffix(".damaged")
copy.write_bytes(path.read_bytes())
print(copy.name, copy.read_text(encoding="utf-8"))`),
    { t: 'build', q: 'Write `load(path)`. Like `read_rows`, it returns the expenses and the problems.\n\nWithout a file, both lists are empty. When the file cannot be read at all, there are no expenses and at least one problem. When only some rows are bad, the good ones are kept.\n\nWhenever there is a problem, copy the file first to the same name with the ending `.damaged`. The words of the messages are up to you.', start: 'def load(path):\n    path = Path(path)\n    ', solution: load, demo: `Path("tour.json").write_text('${badRows}', encoding="utf-8")\nexpenses, problems = load("tour.json")\nprint(expenses)\nfor p in problems:\n    print(p)\nprint(load("nothing.json"))`, hint: 'First `if not path.exists(): return [], []`. Then a `try` with `json.loads` and `read_rows`, which catches ValueError and TypeError. At the end, `if problems:` make the copy.', done: 'The first day, a crash and a careless edit: your program survives all three and loses nothing.', checks: [
      check('A missing file is fine', 'On the first day there is no file. Return two empty lists.', 'print(load("nothing.json"))', mine(load, ['return [], []', 'return [], ["No file"]'])),
      check('It loads what was saved', 'Save and load should give the same expenses back, without any problems.', `${three}save(items, "a.json")\nback, problems = load("a.json")\nprint(back == items, problems, Path("a.damaged").exists())`, mine(load, ['    return expenses, problems', '    return expenses[:2], problems'])),
      check('A broken file does not stop it', 'We tried a file that was cut off, one with the wrong letters, and one that holds only a number. Catch ValueError and TypeError, and return an empty list with a problem.', 'for content in (b\'[{"day": "2026\', b"\\xff\\xfe", b"5", b""):\n    Path("a.json").write_bytes(content)\n    expenses, problems = load("a.json")\n    print(expenses, len(problems) > 0)', mine(load, ['(ValueError, TypeError)', 'TypeError'])),
      check('Good rows are kept', 'One row is bad, the other one is fine. Keep the good one, and report the problem.', `Path("a.json").write_text('${badRows}')\nexpenses, problems = load("a.json")\nprint(expenses, len(problems) > 0)`, mine(load, ['    if problems:', '    if problems:\n        expenses = []'])),
      check('The damaged file is copied first', 'After a problem, `a.damaged` should exist with exactly the old content, also when only one row was bad. Otherwise the next save wipes it out.', `for content in (b"[{", b'${badRows}'):\n    Path("a.json").write_bytes(content)\n    load("a.json")\n    print(Path("a.damaged").read_bytes() == content if Path("a.damaged").exists() else "no copy")`, mine(load, ['        copy.write_bytes(path.read_bytes())\n', ''])) ] },
    { t: 'build', q: 'Now the calculations. Write **one** function for all groups: `totals_by(expenses, key)`.\n\nThe `key` is a function, as in `sorted`: it takes an expense and says which group it belongs to. Return a dictionary of group and total.', start: 'def totals_by(expenses, key):\n    ', solution: totals, demo: `${three}print(totals_by(items, lambda e: e.category))\nprint(totals_by(items, lambda e: e.month))`, hint: 'Start with `defaultdict(Decimal)`, so every group begins at 0. The group of an expense `e` is `key(e)`.', done: 'By month, by category, by note, by weekday: one function answers them all.', checks: [
      check('Totals per category', 'Add up `e.amount` for each group. The group is `key(e)`.', `${three}print(sorted(totals_by(items, lambda e: e.category).items()))`, mine(totals, ['+= e.amount', '= e.amount'])),
      check('Any key works', 'It is right for categories, but not for other groups. Call the function that was passed in: `key(e)`.', `${three}print(sorted(totals_by(items, lambda e: e.month).items()))\nprint(sorted(totals_by(items, lambda e: e.amount > 1000).items()))`, mine(totals, ['key(e)', 'e.category'])),
      check('No expenses, no totals', 'An empty list should give an empty dictionary.', 'print(len(totals_by([], lambda e: e.month)))', mine(totals, ['    for e', '    totals["none"] = Decimal(0)\n    for e'], ['    return dict(totals)', '    if expenses:\n        del totals["none"]\n    return dict(totals)'])) ] },
    { t: 'build', q: 'Write `report(expenses)`, which **returns** one text. For no expenses, it is `No expenses yet`. Otherwise it has these lines:\n\n`Total: 3,700.00`, then `By month`, then one line per month such as `  2026-03: 2,499.50`, earliest first.\n\nThen `By category`, and one line per category such as `  hotel: 2,400.00`, highest first, and from A to Z when two are equal. The inner lines start with 2 spaces.', start: 'def report(expenses):\n    lines = []\n    \n    return "\\n".join(lines)', solution: report, demo: `${three}print(report(items))`, hint: 'Use `totals_by` twice, with `lambda e: e.month` and `lambda e: e.category`. Sort the categories with the key `(-pair[1], pair[0])`. The money format is `:,.2f`.', done: 'Tomas can finally see where the money goes. And because it is text, you can also save it or send it.', checks: [
      check('It starts with the total', 'The first line should be `Total: 3,700.00`, with a comma and 2 decimals.', `${three}print(report(items).split("\\n")[0])`, mine(report, ['for e in expenses):,.2f}', 'for e in expenses):.2f}'])),
      check('Months, earliest first', 'After `By month`, there is one line per month, such as `  2026-03: 2,499.50`. Sort them.', `${three}text = report(items).split("\\n")\nprint(text[1:4])`, mine(report, ['sorted(months.items())', 'months.items()'])),
      check('Categories, highest first', 'After `By category`, the highest total comes first. Equal totals go from A to Z.', `${three}print(report(items).split("\\n")[4:])\nprint(report([Expense(date(2026, 1, 1), c, Decimal("5")) for c in ("other", "food", "hotel")]).split("\\n")[3:])`, mine(report, ['key=lambda p: (-p[1], p[0])', 'key=lambda p: -p[1]'])),
      check('It works without expenses', 'For an empty list, return `No expenses yet`.', 'print(report([]))', mine(report, ['    if not expenses:\n        return "No expenses yet"\n', ''])) ] },
    { t: 'build', q: 'The accountant wants a table for Excel. Write `export_csv(expenses, path)`. The columns are `day`, `category`, `amount` and `note`, with a header line.', start: 'def export_csv(expenses, path):\n    ', solution: exportCsv, demo: `${three}export_csv(items, "for_office.csv")\nprint(Path("for_office.csv").read_text(encoding="utf-8"))`, hint: 'Open with `newline=""`. A `DictWriter`, `writeheader()`, and one `writerow(to_row(e))` per expense.', done: '`to_row` paid off a second time. And the note "Soup, bread" got its quotes by itself.', checks: [
      check('The header is there', 'The first line should be `day,category,amount,note`. Use `writeheader()`.', `${three}export_csv(items, "a.csv")\nprint(Path("a.csv").read_text(encoding="utf-8").split("\\n")[0])`, mine(exportCsv, ['        writer.writeheader()\n', ''])),
      check('Every expense has a line', 'Loop over the expenses and write `to_row(e)` for each.', `${three}export_csv(items, "a.csv")\nwith open("a.csv", encoding="utf-8", newline="") as f:\n    print(list(csv.DictReader(f)))`, mine(exportCsv, ['in expenses:', 'in expenses[1:]:'])) ] },
    { t: 'build', q: 'Samuel, the driver, writes his costs into a spreadsheet. Write `import_csv(path)`.\n\nIt reads a CSV file with the same columns and returns the expenses and the problems. The header is line 1, so the first row is `Row 2`.\n\nExcel files may start with the invisible mark, so use `utf-8-sig`. When the file is missing or has the wrong letters, raise an ExpenseError such as `Cannot read van.csv`.', start: 'def import_csv(path):\n    ', solution: importCsv, demo: 'Path("van.csv").write_text("day,category,amount\\n2026-03-05,Transport,2600\\n2026-03-06,transport,a lot\\n", encoding="utf-8-sig")\nexpenses, problems = import_csv("van.csv")\nprint(expenses)\nprint(problems)', hint: '`read_rows(csv.DictReader(f), start=2)` does all the work. The reader reads while you loop, so call it inside the `with`. Catch FileNotFoundError and UnicodeDecodeError around it.', done: 'Three short lines, because your earlier functions carry the weight. That is what good structure gives you.', checks: [
      check('Rows from a spreadsheet arrive', 'We wrote a file the way Excel does, with the invisible mark. Open it with `encoding="utf-8-sig"`.', 'Path("a.csv").write_text("day,category,amount,note\\n2026-03-05,Transport,2600,Fuel\\n2026-03-06,food,90,\\n", encoding="utf-8-sig")\nprint(import_csv("a.csv")[0])', mine(importCsv, ['utf-8-sig', 'utf-8'])),
      check('Problems have the right line number', 'The second line of the file is `Row 2`. Pass `start=2` to `read_rows`.', 'Path("a.csv").write_text("day,category,amount\\nsoon,food,5\\n2026-03-06,food,90\\n", encoding="utf-8")\nprint(import_csv("a.csv")[1])', mine(importCsv, [', start=2', ''])),
      check('A missing file gives a clear message', 'Catch the FileNotFoundError and raise an ExpenseError such as `Cannot read nothing.csv`.', tryAll(['import_csv("nothing.csv")'], true), mine(importCsv, ['(FileNotFoundError, UnicodeDecodeError)', 'UnicodeDecodeError'])),
      check('Wrong letters give the same message', 'We tried a file in another encoding. Catch UnicodeDecodeError too, and keep `read_rows` inside the `try`.', `Path("a.csv").write_text("day,category,amount,note\\n2026-03-05,food,5,Señor Peña\\n", encoding="cp1252")\n${tryAll(['import_csv("a.csv")'], true)}`, mine(importCsv, ['(FileNotFoundError, UnicodeDecodeError)', 'FileNotFoundError'])) ] },
    ask('Samuel sends the same file twice by mistake. What happens if the program adds all rows each time?', [
      ['All his costs count twice, and nothing warns you', 'Right. Every row is valid on its own, so no check complains. The import must compare with what is there already.'],
      ['Python stops, because the expenses exist already', 'A list accepts equal values as often as you like. There is no error.'],
      ['The second import replaces the first', 'Adding to a list never replaces anything. The total doubles.'] ]),
    { t: 'build', q: 'Now put it all together in a class. `Tracker(path)` loads the file and keeps `path`, `expenses` and `problems`.\n\n`add(day, category, amount, note="")` takes texts, checks them, keeps the expense, saves the file and returns the expense.\n\n`import_file(path)` adds the expenses from a CSV file, but skips those that the tracker has already. Then it saves. It returns how many were added, and the problems.', start: 'class Tracker:\n    def __init__(self, path):\n        self.path = path\n        \n\n    def add(self, day, category, amount, note=""):\n        \n\n    def import_file(self, path):\n        ', solution: tracker, demo: 'first = Tracker("expenses.json")\nfirst.add("2026-03-05", "Food", "120.50", "Lunch")\nPath("van.csv").write_text("day,category,amount\\n2026-03-05,transport,2600\\n", encoding="utf-8")\nprint(first.import_file("van.csv"))\nprint(first.import_file("van.csv"))\n\n# Start again, as if on the next day\nagain = Tracker("expenses.json")\nprint(report(again.expenses))', hint: '`self.expenses, self.problems = load(path)`. In `add`, give a dictionary to `from_row`. In `import_file`, keep only what is not in `set(self.expenses)`. Remember to save to `self.path`, not to the CSV file.', done: 'A has-a relation: the tracker has expenses and a file. Close the program, open it again, and everything is still there. One limit: two costs that are equal in every value look like one, so give them different notes.', checks: [
      check('It starts empty and adds', 'A new tracker has no expenses. `add` makes an Expense from the texts with `from_row`, appends it and returns it.', 't = Tracker("a.json")\nprint(t.expenses, t.problems)\nprint(t.add("2026-03-05", "Food", "1,200", "Soup"))\nprint(len(t.expenses))', mine(tracker, ['        self.expenses.append(expense)\n', ''])),
      check('Bad values change nothing', 'After a wrong amount, the list must be as before. Let the ExpenseError go through to whoever called `add`.', 't = Tracker("a.json")\nt.add("2026-03-05", "food", "5")\ntry:\n    t.add("2026-03-05", "food", "free")\n    print("accepted")\nexcept ExpenseError:\n    print("refused")\nprint(len(t.expenses))', mine(tracker, ['        expense = from_row({"day": day, "category": category,\n                            "amount": amount, "note": note})\n', '        try:\n            expense = from_row({"day": day, "category": category, "amount": amount, "note": note})\n        except ExpenseError:\n            return None\n'])),
      check('Everything is there the next day', 'We made a second tracker with the same file, and expenses were missing. Save after each `add`.', 'Tracker("a.json").add("2026-03-05", "food", "5")\nTracker("a.json").add("2026-03-06", "hotel", "900")\nprint(Tracker("a.json").expenses)', mine(tracker, ['        save(self.expenses, self.path)\n        return expense', '        return expense'])),
      check('Importing adds and saves', 'Return the number of new expenses and the problems. Afterwards, save to `self.path`.', 'Path("v.csv").write_text("day,category,amount\\n2026-03-05,transport,2600\\n2026-03-05,gifts,1\\n2026-03-07,transport,90\\n")\nt = Tracker("a.json")\nt.add("2026-03-01", "food", "5")\nprint(t.import_file("v.csv"))\nprint(len(Tracker("a.json").expenses))', mine(tracker, ['        save(self.expenses, self.path)\n        return len(new)', '        return len(new)'])),
      check('The same file does not count twice', 'We imported one file two times. The second time, nothing should be added. Skip expenses that are in the tracker already.', 'Path("v.csv").write_text("day,category,amount\\n2026-03-05,transport,2600\\n")\nt = Tracker("a.json")\nprint(t.import_file("v.csv")[0], t.import_file("v.csv")[0], len(t.expenses))', mine(tracker, ['[e for e in found if e not in known]', 'found'])) ] },
    { t: 'build', q: 'Before people use it, prove that it works. Write `run_tests()` with asserts for three things:\n\n`to_amount` reads `1,250.5` correctly, and refuses `0`, `-5` and `twelve`.\n\nAn expense that goes through `to_row` and `from_row` is equal to the one before.\n\n`totals_by` adds up two expenses of the same category.\n\nWe will break your functions on purpose. Your tests must notice.', start: 'def run_tests():\n    lunch = Expense(date(2026, 3, 5), "food", Decimal("120.50"), "Lunch")\n    ', solution: tests, demo: 'run_tests()\nprint("All tests passed")', hint: 'For the refusals, loop over the bad texts with try, except and else, and put `assert False` into the `else`. For the totals, make a second food expense and compare with the sum you worked out by hand.', done: 'Your program can now check itself in a blink. The finished file does that each time before it starts.', checks: [
      check('All tests pass on your program', 'Your tests stop with the real functions. Work out the expected values again by hand.', 'try:\n    run_tests()\n    print("passed")\nexcept Exception as e:\n    print(type(e).__name__)', 'def run_tests():\n    assert to_amount("1,250.5") == Decimal("1250.05")'),
      check('They notice wrong amounts', 'We made `to_amount` return a wrong number, and your tests did not notice. Compare `to_amount("1,250.5")` with `Decimal("1250.50")`.', caught('real = to_amount\nto_amount = lambda t: real(t) + 1 if "," in t else real(t)'), mine(tests, ['    assert to_amount("1,250.5") == Decimal("1250.50")\n', ''])),
      check('They notice when bad amounts get in', 'We made `to_amount` accept 0, then negative amounts, then words. Test `0`, `-5` and `twelve`. If no error comes, the test must fail.', ['"0"', '"-5"', '"twelve"'].map((t) => caught(`${t === '"0"' ? 'real = to_amount\n' : ''}to_amount = lambda t: Decimal(7) if t == ${t} else real(t)`)).join('\n'), mine(tests, ['"0", "-5"', '"0"'])),
      check('They notice a lost value', 'We made `from_row` lose the note, and then change the day. Test that `from_row(to_row(lunch)) == lunch`.', caught('good = from_row\nfrom_row = lambda r: good({**r, "note": ""})') + '\n' + caught('from_row = lambda r: good({**r, "day": "2020-01-01"})'), mine(tests, ['    assert from_row(to_row(lunch)) == lunch\n', ''])),
      check('They notice wrong totals', 'We made `totals_by` keep only the last amount of each group. Test it with two expenses of the same category.', caught('totals_by = lambda expenses, key: {key(e): e.amount for e in expenses}'), mine(tests, ['[lunch, fuel, snack]', '[fuel, snack]'], ['Decimal("130")', 'Decimal("9.50")'])) ] },
    { t: 'build', q: 'Last, the part that talks. Write `main(path="expenses.json")`.\n\nIt makes a Tracker and prints each problem from loading, with `Warning:` in front. Then it asks `add, report, import, export or quit? ` until the answer is `quit`.\n\n`add` asks `Day: `, `Category: `, `Amount: ` and `Note: `, then prints `Saved`. `report` prints the report.\n\n`import` asks `File: `, prints `Added: 2`, and each problem with `Skipped` in front. `export` asks `File: ` and prints `Exported`.\n\nAn ExpenseError is printed, and the program goes on. For any other word, print `Please type one of the five words`.', start: 'def main(path="expenses.json"):\n    tracker = Tracker(path)\n    for problem in tracker.problems:\n        print("Warning:", problem)\n    while True:\n        command = input("add, report, import, export or quit? ")\n        command = command.strip().lower()\n        if command == "quit":\n            break\n        try:\n            if command == "add":\n                \n        except (ExpenseError, OSError) as error:\n            print(error)', solution: main, demo: 'main()', inputs: ['add', '2026-03-05', 'transport', '2,600', 'Fuel, van', 'add', '2026-03-06', 'food', 'cheap', '', 'report', 'quit'], hint: 'All the work is done by `tracker.add(...)`, `report(tracker.expenses)`, `tracker.import_file(...)` and `export_csv(tracker.expenses, ...)`. Here you only ask and print.', done: 'Look at the output: it saved an expense, refused a bad one, and gave a report. The `OSError` covers files that cannot be written, for example because Excel still has them open.', checks: [
      check('Adding and reporting work', 'We added an expense and asked for the report. The output should be `Saved` and then the report.', `${fake(['add', '2026-03-05', 'food', '120.50', 'Lunch', ' Report ', 'quit'])}main("a.json")`, mine(main, ['                print("Saved")\n', ''])),
      check('A mistake does not end the program', 'After a bad amount, print the message of the ExpenseError and ask again. Keep the `try` inside the loop.', `${fake(['add', '2026-03-05', 'food', 'cheap', '', 'report', 'quit'])}main("a.json")`, mine(main, ['            print(error)', '            print(error)\n            break'])),
      check('Import shows what was skipped', 'Print `Added: 1`, and then each problem with `Skipped` in front. A missing file only gives a message.', `Path("v.csv").write_text("day,category,amount\\n2026-03-05,transport,2600\\n2026-03-05,gifts,1\\n")\n${fake(['import', 'v.csv', 'import', 'nothing.csv', 'quit'])}main("a.json")`, mine(main, ['                for problem in problems:\n                    print("Skipped", problem)\n', ''])),
      check('Export writes the file', 'Call `export_csv(tracker.expenses, ...)` with the name that was typed, and print `Exported`.', `${fake(['add', '2026-03-05', 'food', '5', '', 'export', 'out.csv', 'quit'])}main("a.json")\nprint(Path("out.csv").exists() and Path("out.csv").read_text())`, mine(main, ['                export_csv(tracker.expenses, input("File: "))\n', '                input("File: ")\n'])),
      check('Unknown words get an answer', 'For a word such as `help`, print `Please type one of the five words`.', `${fake(['help', 'quit'])}main("a.json")`, mine(main, ['            else:\n                print("Please type one of the five words")\n', ''])) ] },
    read('You built it', 'You have a real program: it checks every value, keeps exact money, survives a missing or damaged file, talks to spreadsheets, and tests itself.\n\nDownload it and run it with `python my_expense_tracker.py`. On your computer, the file `expenses.json` stays, so it remembers everything.\n\nIn an interview, show how one function, `from_row`, protects every way in. And add categories of your own: then it is **your** expense tracker.') ]) },
] }
