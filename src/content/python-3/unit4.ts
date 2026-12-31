import { ask, fix, read, says, write } from '../make.ts'
import type { Step, Unit } from '../types.ts'

/** Code with backslashes in it, as the learner sees them. */
const py = String.raw
const rules = { 'rules.json': `[
  {"field": "income", "op": ">=", "value": 15000,
   "reason": "Income below 15000"},
  {"field": "late", "op": "<", "value": 3,
   "reason": "3 or more late payments"},
  {"field": "amount", "op": "<=", "value": 60000,
   "reason": "Loan above 60000"}
]
` }
const ops = `OPS = {"<": operator.lt, "<=": operator.le, "==": operator.eq,
       ">=": operator.ge, ">": operator.gt}
`
const setup = `import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s: %(message)s")
log = logging.getLogger(__name__)
`
const rows = `
rows = [{"id": "T-1", "income": "28000"},
        {"id": "T-2", "income": "n/a"},
        {"id": "T-3", "income": "19500"}]
print(read_incomes(rows))`
const own = { 'settings.json': '{"limit": 45000}\n', 'broken.json': '{"limt": 45000}\n' }
const levels: Step = { t: 'match', q: 'Which level fits? Think of the person who reads the log at night.', bank: ['DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL'], rows: [
  { label: 'The value of a variable while you look for a bug', answer: 'DEBUG', why: 'Details for the developer. In daily use, this level is switched off.' },
  { label: 'The engine started with 12 rules', answer: 'INFO', why: 'A normal step that is good to know later. Nobody has to do anything.' },
  { label: 'One application has no income and was skipped', answer: 'WARNING', why: 'Something is not as expected, but the program goes on. Somebody should look at it soon.' },
  { label: 'The decision for one loan could not be saved', answer: 'ERROR', why: 'A piece of work failed and must be repaired. All other loans go on.' },
  { label: 'The rules file is damaged, and the engine cannot start', answer: 'CRITICAL', why: 'Nothing works any more. This is the level that wakes people up.' } ], done: 'If everything is an error, nobody reads the errors. Use the high levels only when a person must act.' }

export const unit4: Unit = { title: 'Ready for real use', lessons: [
  { id: 'python-3-15', title: 'Rules as data', summary: 'Change the rules without changing the program', steps: [
    read('Operators have functions too', 'Nadia Okafor leads the loan office. The rules change every few months, and each time she needs a programmer. If the rules stand in a **file**, she can change them herself.\n\nA file holds text such as `">="`. The module `operator` has a function for each sign: `operator.ge(5, 3)` is `5 >= 3`. With a dispatch table, you get from the text to the function.', `import operator

${ops}
rule = {"field": "income", "op": ">=", "value": 15000}
hana = {"income": 28000, "late": 1}

compare = OPS[rule["op"]]
print(compare(hana["income"], rule["value"]))
print(compare(9000, rule["value"]))`),
    write('Every rule in `rules.json` says what must be **true**. Write `reasons_against(app, rules)`. It returns a list with the `reason` of every rule that is not true for this application.', { files: rules, start: `import json
import operator
from pathlib import Path

${ops}
def reasons_against(app, rules):
    

rules = json.loads(Path("rules.json").read_text(encoding="utf-8"))
diego = {"income": 12000, "late": 3, "amount": 60000}
hana = {"income": 28000, "late": 1, "amount": 9000}
print(reasons_against(diego, rules))
print(reasons_against(hana, rules))`, solution: `import json
import operator
from pathlib import Path

${ops}
def holds(app, rule):
    return OPS[rule["op"]](app[rule["field"]], rule["value"])

def reasons_against(app, rules):
    return [rule["reason"] for rule in rules if not holds(app, rule)]

rules = json.loads(Path("rules.json").read_text(encoding="utf-8"))
diego = {"income": 12000, "late": 3, "amount": 60000}
hana = {"income": 28000, "late": 1, "amount": 9000}
print(reasons_against(diego, rules))
print(reasons_against(hana, rules))`, hint: 'For one rule: `OPS[rule["op"]]` is the function, `app[rule["field"]]` the left value, `rule["value"]` the right one. A small helper function makes the rest short.', done: 'This is a rule engine. It has no idea what a loan is. Everything about loans stands in the file.', probe: { code: `other = [{"field": "years", "op": ">", "value": 0, "reason": "New"},
         {"field": "years", "op": "==", "value": 4, "reason": "Not 4"}]
print(reasons_against({"years": 0}, other), reasons_against({"years": 4}, other))`, why: 'We tried other rules about other fields, and the answer was different. Use the field, the sign and the value from each rule.' }, mistakes: [
      [/(?<!not\s)holds\(app,\s*rule\)\]|if\s+(?!not\b)OPS\[/, 'This collects the rules that **are** true. You want the reasons of those that are not: add `not`.', `import json
import operator
from pathlib import Path

${ops}
def reasons_against(app, rules):
    return [r["reason"] for r in rules
            if OPS[r["op"]](app[r["field"]], r["value"])]

rules = json.loads(Path("rules.json").read_text(encoding="utf-8"))
diego = {"income": 12000, "late": 3, "amount": 60000}
hana = {"income": 28000, "late": 1, "amount": 9000}
print(reasons_against(diego, rules))
print(reasons_against(hana, rules))`],
      [/\]\(\s*rule\["value"\]\s*,\s*app/, 'The two sides are swapped. The value of the application stands on the left, as in `income >= 15000`.', `import json
import operator
from pathlib import Path

${ops}
def reasons_against(app, rules):
    return [rule["reason"] for rule in rules
            if not OPS[rule["op"]](rule["value"], app[rule["field"]])]

rules = json.loads(Path("rules.json").read_text(encoding="utf-8"))
diego = {"income": 12000, "late": 3, "amount": 60000}
hana = {"income": 28000, "late": 1, "amount": 9000}
print(reasons_against(diego, rules))
print(reasons_against(hana, rules))`] ] }),
    ask('`eval("income >= 15000")` would run a text as Python code. Why does a rule engine not do that?', [
      ['Whoever can write the file could run any code', 'Right. A line such as `__import__("os").remove(...)` would run too, with all the rights of your program. A small table of allowed signs can only compare.'],
      ['`eval` cannot compare numbers', 'It can. It runs every expression of Python, and that is the problem.'],
      ['`eval` is slower', 'It is, but that would not matter here. The danger is what else could stand in the text.'] ]),
    fix('Somebody typed `=>` instead of `>=` in a rule. Now the rule is always true, and nobody notices. An unknown sign must stop with the message `Unknown sign: =>`. Fix `holds`.', { start: `import operator

${ops}
def always(a, b):
    return True

def holds(app, rule):
    compare = OPS.get(rule["op"], always)
    return compare(app[rule["field"]], rule["value"])

rule = {"field": "income", "op": "=>", "value": 15000}
try:
    print(holds({"income": 900}, rule))
except ValueError as error:
    print(error)`, solution: `import operator

${ops}
def holds(app, rule):
    if rule["op"] not in OPS:
        raise ValueError(f"Unknown sign: {rule['op']}")
    return OPS[rule["op"]](app[rule["field"]], rule["value"])

rule = {"field": "income", "op": "=>", "value": 15000}
try:
    print(holds({"income": 900}, rule))
except ValueError as error:
    print(error)`, hint: 'Check whether the sign is in `OPS`, and raise a ValueError if not. The helper `always` is not needed any more.', done: 'With a wrong rule, stopping is the **safe** answer. An engine that quietly skips a rule approves loans that nobody checked.', probe: { code: `print(holds({"late": 1}, {"field": "late", "op": "<", "value": 2}))
try:
    print(holds({"late": 1}, {"field": "late", "op": "<>", "value": 2}))
except ValueError as e:
    print(e)`, why: 'We tried a good rule and one with the sign `<>`. Good rules must still work, and unknown signs must be named in the message.' }, mistakes: [
      [/return\s+False/, 'Now the rule is always **false**, so every application is refused because of a typing mistake. Raise a ValueError, so that somebody repairs the rule.', `import operator

${ops}
def holds(app, rule):
    if rule["op"] not in OPS:
        return False
    return OPS[rule["op"]](app[rule["field"]], rule["value"])

rule = {"field": "income", "op": "=>", "value": 15000}
try:
    print(holds({"income": 900}, rule))
except ValueError as error:
    print(error)`] ] }),
    read('A rule that people can read', 'JSON is fine for programs, but it is hard to write by hand. A line such as `late < 3 or say: Too many late payments` is much nicer.\n\nA regular expression takes it apart. Put the longer signs first in `<=|>=|==|<|>`. Otherwise `<` could win where `<=` stands. If the line does not fit, say which line it was.', py`import re

LINE = re.compile(r"(\w+) (<=|>=|==|<|>) (\d+) or say: (.+)")

found = LINE.fullmatch("late < 3 or say: Too many late payments")
print(found.groups())

print(LINE.fullmatch("late is less than 3"))`),
    write('Write `parse(line)`. It returns a dictionary with `field`, `op`, `value` as a whole number, and `reason`. Spaces around the line are fine.\n\nA line that does not fit raises a ValueError with the message `Cannot read: late under 3`.', { start: py`import re

LINE = re.compile(r"(\w+) (<=|>=|==|<|>) (\d+) or say: (.+)")

def parse(line):
    

print(parse("  income >= 15000 or say: Income below 15000 "))
try:
    parse("late under 3")
except ValueError as error:
    print(error)`, solution: py`import re

LINE = re.compile(r"(\w+) (<=|>=|==|<|>) (\d+) or say: (.+)")

def parse(line):
    found = LINE.fullmatch(line.strip())
    if found is None:
        raise ValueError(f"Cannot read: {line}")
    field, op, value, reason = found.groups()
    return {"field": field, "op": op, "value": int(value),
            "reason": reason}

print(parse("  income >= 15000 or say: Income below 15000 "))
try:
    parse("late under 3")
except ValueError as error:
    print(error)`, hint: 'Clean the line, then `fullmatch`. None means that it does not fit. `found.groups()` gives four texts, and one of them must become a number.', done: 'The result has the same shape as a rule from JSON, so the engine from before works with it unchanged.', probe: { code: `print(parse("a == 0 or say: x"))
for bad in ("a == 0", "a == b or say: x", ""):
    try:
        print(parse(bad))
    except ValueError as e:
        print(e)`, why: 'We tried a rule with `==`, one without a reason, one without a number, and an empty line. Only the first is good.' }, mistakes: [
      [/["']value["']\s*:\s*(value|found\[3\]|found\.group\(3\))\s*,/, 'The value is still text, and later `28000 >= "15000"` would stop with a TypeError. Use `int(...)`.', py`import re

LINE = re.compile(r"(\w+) (<=|>=|==|<|>) (\d+) or say: (.+)")

def parse(line):
    found = LINE.fullmatch(line.strip())
    if found is None:
        raise ValueError(f"Cannot read: {line}")
    field, op, value, reason = found.groups()
    return {"field": field, "op": op, "value": value, "reason": reason}

print(parse("  income >= 15000 or say: Income below 15000 "))
try:
    parse("late under 3")
except ValueError as error:
    print(error)`],
      [/fullmatch\(\s*line\s*\)/, 'The spaces around the line do not fit the pattern. Use `line.strip()`.', py`import re

LINE = re.compile(r"(\w+) (<=|>=|==|<|>) (\d+) or say: (.+)")

def parse(line):
    found = LINE.fullmatch(line)
    if found is None:
        raise ValueError(f"Cannot read: {line}")
    field, op, value, reason = found.groups()
    return {"field": field, "op": op, "value": int(value), "reason": reason}

print(parse("  income >= 15000 or say: Income below 15000 "))`] ] }),
    write('A rule about `imcome` can be read, but this field does not exist. The program would stop at the first application, in the middle of the work. Find such rules **when loading**.\n\nWrite `check(rules, fields)`. It returns a list of messages such as `Rule 2: no field imcome`, counting from 1. If all rules are good, the list is empty.', { start: `def check(rules, fields):
    

FIELDS = {"income", "amount", "late"}
rules = [{"field": "income", "op": ">=", "value": 15000},
         {"field": "imcome", "op": ">=", "value": 9000},
         {"field": "late", "op": "<", "value": 3},
         {"field": "Late", "op": "<", "value": 5}]
for message in check(rules, FIELDS):
    print(message)
print(check(rules[:1], FIELDS))`, solution: `def check(rules, fields):
    return [f"Rule {number}: no field {rule['field']}"
            for number, rule in enumerate(rules, start=1)
            if rule["field"] not in fields]

FIELDS = {"income", "amount", "late"}
rules = [{"field": "income", "op": ">=", "value": 15000},
         {"field": "imcome", "op": ">=", "value": 9000},
         {"field": "late", "op": "<", "value": 3},
         {"field": "Late", "op": "<", "value": 5}]
for message in check(rules, FIELDS):
    print(message)
print(check(rules[:1], FIELDS))`, hint: '`enumerate(rules, start=1)` gives the number. Collect a message for every field that is not in `fields`.', done: 'All the problems appear at once, before the first person applies. `fields` has a second use: what is not in it can never decide about a loan.', probe: { code: 'print(check([{"field": "x"}, {"field": "y"}], {"y"}), check([], {"y"}))', why: 'We tried other rules and other fields, and the messages were different.' }, mistakes: [
      [/\braise\b/, 'This stops at the first problem, and the next one is found only after the repair. Collect all the messages in a list.', `def check(rules, fields):
    for number, rule in enumerate(rules, start=1):
        if rule["field"] not in fields:
            raise ValueError(f"Rule {number}: no field {rule['field']}")
    return []

print(check([{"field": "imcome"}], {"income"}))`] ] }) ] },

  { id: 'python-3-16', title: 'Logging', summary: 'A diary instead of print', steps: [
    read('A line with a level', 'At night, your program works alone. In the morning, somebody asks why a loan is missing. `print` lines are long gone, and they had no time and no order of importance.\n\n`logging` writes a diary. Each line has a level: DEBUG, INFO, WARNING, ERROR, CRITICAL. `basicConfig` sets the lowest level that is written, and the form. With `%(asctime)s` in the format, you also get the time.\n\nLog lines go to a separate error channel. `stream=sys.stdout` sends them to the screen here.', `import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s: %(message)s")

logging.debug("limit is 60000")
logging.info("12 rules read")
logging.warning("T-2042 has no income")`),
    says('What does this print?', `import logging
import sys

logging.basicConfig(level=logging.WARNING, stream=sys.stdout,
                    format="%(levelname)s %(message)s")
logging.info("started")
logging.warning("no income")
logging.error("not saved")`, [
      ['WARNING no income, ERROR not saved', 'Right. The level is a lower limit: WARNING and everything above it. The line with `info` costs almost nothing and is there when you need it: change one word, and you see it.'],
      ['INFO started, WARNING no income, ERROR not saved', 'INFO is below WARNING, so that line is not written.'],
      ['WARNING no income', 'The level is a lower limit, not an exact choice. ERROR is higher, so it is written too.'] ]),
    levels,
    read('One logger for each file', 'Give each file its own logger with `logging.getLogger(__name__)`. Then every line tells where it comes from, and you can make one part of the program quieter.\n\nPass values after the text, with `%s` in their place. They are put together only when the line is really written. Call `basicConfig` **once**, where the program starts. A second call does nothing.\n\nInside an `except`, `log.exception` adds the whole traceback.', `import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s %(name)s: %(message)s")
rules = logging.getLogger("tidewell.rules")
letters = logging.getLogger("tidewell.letters")
letters.setLevel(logging.ERROR)

rules.info("%s has %d problems", "T-2041", 2)
letters.info("this one is not written")
try:
    int("n/a")
except ValueError:
    rules.exception("T-2042 cannot be read")`),
    write('Write `read_incomes(rows)`. It returns a dictionary of id to income as a number.\n\nFor a row that cannot be read, log a warning such as `T-2 skipped: n/a`. At the end, log an info line such as `2 of 3 rows read`. Use `log` and `%s`.', { start: `${setup}
def read_incomes(rows):
    
${rows}`, solution: `${setup}
def read_incomes(rows):
    incomes = {}
    for row in rows:
        try:
            incomes[row["id"]] = int(row["income"])
        except ValueError:
            log.warning("%s skipped: %s", row["id"], row["income"])
    log.info("%s of %s rows read", len(incomes), len(rows))
    return incomes
${rows}`, hint: 'Put `try` inside the loop. In the `except`: `log.warning("%s skipped: %s", ...)` with two values. After the loop, `log.info(...)`.', done: 'The numbers at the end are worth a lot. When one day only 2 of 3000 rows are read, somebody sees it.', must: [{ has: /log\.warning\s*\(/, why: 'The text is right. Write it with `log.warning(...)`, so it has a level and can be found later.' }, { has: /log\.info\s*\(/, why: 'The text is right. Write the last line with `log.info(...)`.' }], mistakes: [
      [/\bprint\(\s*f?["'](?!\s*\))[^\n]*(skipped|rows read)/, 'This is still a `print`, so the level in front is missing. Use `log.warning(...)` and `log.info(...)`.', `${setup}
def read_incomes(rows):
    incomes = {}
    for row in rows:
        try:
            incomes[row["id"]] = int(row["income"])
        except ValueError:
            print(f"{row['id']} skipped: {row['income']}")
    print(f"{len(incomes)} of {len(rows)} rows read")
    return incomes
${rows}`],
      [/log\.\w+\(\s*["'][^"'%\n]*["']\s*,/, 'There is a value, but no place for it in the text. Put a `%s` where each value should stand.', `${setup}
def read_incomes(rows):
    incomes = {}
    for row in rows:
        try:
            incomes[row["id"]] = int(row["income"])
        except ValueError:
            log.warning("skipped:", row["id"])
    return incomes
${rows}`] ] }),
    fix('Log files are copied, mailed and kept for years. This line writes a whole application into the log, with name, income and account. Fix it, so it prints only `INFO: checking T-2041`.', { start: `${setup}
app = {"id": "T-2041", "name": "Hana Suzuki", "income": 28000,
       "account": "204817735512"}
log.info("checking %s", app)`, solution: `${setup}
app = {"id": "T-2041", "name": "Hana Suzuki", "income": 28000,
       "account": "204817735512"}
log.info("checking %s", app["id"])`, hint: 'The id is enough to find the application again. Who may see the rest is decided elsewhere.', done: 'A log should lead to the data, not contain it. Passwords, keys and account numbers never belong in a log.', must: [{ has: /log\.info\s*\([^)]*(app|id)/, why: 'The line is right for this application. Take the id from `app`, so it works for the next one.' }], mistakes: [
      [/app\[["']name["']\]/, 'A name is personal data too. The id is enough.', `${setup}
app = {"id": "T-2041", "name": "Hana Suzuki", "income": 28000,
       "account": "204817735512"}
log.info("checking %s", app["name"])`] ] }),
    write('Put two ideas together. Write the decorator `logged`. After each call it writes one info line such as `fee(30000,) gave 600`: the name of the function, the tuple `args`, and the result.\n\nWhen the function raises an error, write an error line such as `fee(\'n/a\',) failed: TypeError`, and let the error go on.', { start: `from functools import wraps
${setup}
def logged(func):
    

@logged
def fee(amount):
    return amount * 2 // 100

print(fee(30000))
try:
    fee("n/a")
except TypeError:
    print("the caller still sees the error")`, solution: `from functools import wraps
${setup}
def logged(func):
    @wraps(func)
    def wrapper(*args):
        try:
            result = func(*args)
        except Exception as error:
            kind = type(error).__name__
            log.error("%s%s failed: %s", func.__name__, args, kind)
            raise
        log.info("%s%s gave %s", func.__name__, args, result)
        return result
    return wrapper

@logged
def fee(amount):
    return amount * 2 // 100

print(fee(30000))
try:
    fee("n/a")
except TypeError:
    print("the caller still sees the error")`, hint: 'Call the function inside a `try` and keep the result. In `except Exception as error`, log with `type(error).__name__`, then a lone `raise`. Pass `args` itself as a value for `%s`.', done: 'Here `except Exception` is right, because you do not hide the error: you write it down and send it on.', probe: { code: `@logged
def add(a, b):
    return a + b

print(add(2, 3), add.__name__)
try:
    add(1, None)
except TypeError:
    print("TypeError arrived")`, why: 'We decorated a function with two arguments. It must keep its name and return its result, and an error must be logged and then go on.' }, mistakes: [
      [/except\s+\w+[^\n]*\n(?:(?!\s*raise\b)[^\n]*\n)*?\s*(return|log\.info)\b(?![\s\S]*\n\s+raise\b)/, 'The error is logged, but then it is gone, and the caller gets None. Add a lone `raise` at the end of the `except` block.', `from functools import wraps
${setup}
def logged(func):
    @wraps(func)
    def wrapper(*args):
        result = None
        try:
            result = func(*args)
        except Exception as error:
            log.error("%s%s failed: %s", func.__name__, args, type(error).__name__)
        log.info("%s%s gave %s", func.__name__, args, result)
        return result
    return wrapper

@logged
def fee(amount):
    return amount * 2 // 100

print(fee(30000))
fee("n/a")`] ] }) ] },

  { id: 'python-3-17', title: 'Configuration', summary: 'Settings outside the code, secrets elsewhere', steps: [
    read('Defaults, and what is different', 'The limit is 60000 in the main office and 45000 in the small one. The program should be the same in both. So keep good defaults in the code, and let a small file change them.\n\n`{**a, **b}` makes a new dictionary. When both have a key, the **later** one wins. So the order of the parts is the order of importance.', `import json
from pathlib import Path

DEFAULTS = {"limit": 60000, "months": 24, "language": "en"}

own = json.loads(Path("settings.json").read_text(encoding="utf-8"))
settings = {**DEFAULTS, **own}
print(settings)
print(DEFAULTS["limit"])`, { files: own }),
    write('Write `load_settings(path)`. It returns the defaults together with the values from the file. Without a file, it returns only the defaults.\n\nA key that is not in `DEFAULTS` is a typing mistake. Raise a ValueError with the message `Unknown setting: limt`.', { files: own, start: `import json
from pathlib import Path

DEFAULTS = {"limit": 60000, "months": 24}

def load_settings(path):
    path = Path(path)
    

print(load_settings("settings.json"))
print(load_settings("nothing.json"))
try:
    load_settings("broken.json")
except ValueError as error:
    print(error)`, solution: `import json
from pathlib import Path

DEFAULTS = {"limit": 60000, "months": 24}

def load_settings(path):
    path = Path(path)
    if not path.exists():
        return DEFAULTS.copy()
    own = json.loads(path.read_text(encoding="utf-8"))
    for key in own:
        if key not in DEFAULTS:
            raise ValueError(f"Unknown setting: {key}")
    return {**DEFAULTS, **own}

print(load_settings("settings.json"))
print(load_settings("nothing.json"))
try:
    load_settings("broken.json")
except ValueError as error:
    print(error)`, hint: 'First the case without a file. Then read the file, look at every key, and put both dictionaries together, the file last.', done: 'Without the check, `limt` would be ignored, and the small office would lend up to 60000 without knowing it.', probe: { code: `x = load_settings("nothing.json")
x["limit"] = 1
print(DEFAULTS, load_settings("nothing.json"))`, why: 'We changed the settings that came back, and your `DEFAULTS` changed too. Return a copy.' }, mistakes: [
      [/\*\*own\s*,\s*\*\*DEFAULTS|own\s*\|\s*DEFAULTS/, 'The defaults come last, so they win every time, and the file has no effect. Turn the order around.', `import json
from pathlib import Path

DEFAULTS = {"limit": 60000, "months": 24}

def load_settings(path):
    path = Path(path)
    if not path.exists():
        return DEFAULTS.copy()
    own = json.loads(path.read_text(encoding="utf-8"))
    for key in own:
        if key not in DEFAULTS:
            raise ValueError(f"Unknown setting: {key}")
    return {**own, **DEFAULTS}

print(load_settings("settings.json"))
print(load_settings("nothing.json"))
try:
    load_settings("broken.json")
except ValueError as error:
    print(error)`],
      [/DEFAULTS\.update\(/, 'This changes the defaults themselves, so the settings of one office stay in them for the next call. Make a new dictionary.', `import json
from pathlib import Path

DEFAULTS = {"limit": 60000, "months": 24}

def load_settings(path):
    path = Path(path)
    if path.exists():
        DEFAULTS.update(json.loads(path.read_text(encoding="utf-8")))
    return DEFAULTS

print(load_settings("settings.json"))
print(load_settings("nothing.json"))`] ] }),
    read('Environment variables', 'The computer that runs a program can hand it named values, the **environment variables**. Servers use them for what differs from machine to machine, and for secrets such as keys.\n\n`os.environ` works like a dictionary, but every value is **text**. In a terminal you would set one before the start. This app has no terminal, so the example sets it itself.', `import os

os.environ["TIDEWELL_LIMIT"] = "45000"

limit = os.environ.get("TIDEWELL_LIMIT", "60000")
print(repr(limit), int(limit) + 1)
print(os.environ.get("TIDEWELL_COLOR", "not set"))`),
    says('Somebody switches the test mode off. What does this print?', `import os

os.environ["TEST_MODE"] = "False"
print(bool(os.environ["TEST_MODE"]), bool(""))`, [
      ['True False', 'Right. `"False"` is a text with 5 letters, and only the empty text counts as false. The test mode is still on.'],
      ['False False', '`bool` does not read the word. It only asks whether the text is empty.'],
      ['False True', 'It is the other way round: the empty text counts as false, every other text as true.'] ]),
    fix('With `TEST_MODE=no`, the program should send real letters. Fix `is_on`: only `1`, `true`, `yes` and `on` mean on, in small or capital letters. The output should be `False`, `True`, `False`.', { start: `def is_on(env, name):
    return bool(env.get(name))

print(is_on({"TEST_MODE": "no"}, "TEST_MODE"))
print(is_on({"TEST_MODE": "TRUE"}, "TEST_MODE"))
print(is_on({}, "TEST_MODE"))`, solution: `def is_on(env, name):
    return env.get(name, "").strip().lower() in {"1", "true", "yes", "on"}

print(is_on({"TEST_MODE": "no"}, "TEST_MODE"))
print(is_on({"TEST_MODE": "TRUE"}, "TEST_MODE"))
print(is_on({}, "TEST_MODE"))`, hint: 'Take the text, with `""` when it is missing. Make it small, and ask whether it is one of the four words.', done: '`env` is passed in. So you can try the function with a normal dictionary, and in the real program you give it `os.environ`.', probe: { code: 'print([is_on({"A": t}, "A") for t in ("1", "0", "On", "off", "yes", "")])', why: 'We tried `1`, `0`, `On`, `off`, `yes` and an empty text. People write many words for off, so list the four that mean **on**, and let everything else be off.' }, mistakes: [
      [/env\.get\(\s*name\s*\)\.\w+/, 'When the variable is missing, `get` gives None, and None has no text methods. Use `env.get(name, "")`.', `def is_on(env, name):
    return env.get(name).lower() in {"1", "true", "yes", "on"}

print(is_on({"TEST_MODE": "no"}, "TEST_MODE"))
print(is_on({"TEST_MODE": "TRUE"}, "TEST_MODE"))
print(is_on({}, "TEST_MODE"))`] ] }),
    ask('The key for the credit bureau stood in the code, and the code is on GitHub. You notice it today. What comes first?', [
      ['Make the key invalid and get a new one', 'Right. Whoever copied it can use it until it stops working. After that, put the new one into an environment variable, and nothing secret into the code.'],
      ['Delete the line and save the code again', 'The old version stays in the history, and programs search GitHub for such keys within minutes. Treat the key as stolen.'],
      ['Make the project private', 'That stops new readers. Copies that were made before still have a key that works.'] ]),
    write('Good programs check their settings **at the start**. Write `read_env(env)`, which returns a `Settings`.\n\n`BUREAU_KEY` is required. Without it, raise a ValueError with `BUREAU_KEY is missing`. `LIMIT` is a whole number, 60000 if it is not set. For other texts, raise a ValueError such as `LIMIT must be a whole number, not 60k`.', { start: `from dataclasses import dataclass, field

@dataclass(frozen=True)
class Settings:
    key: str = field(repr=False)
    limit: int = 60000

def read_env(env):
    

print(read_env({"BUREAU_KEY": "k-81", "LIMIT": "45000"}))
for env in [{"BUREAU_KEY": "k-81", "LIMIT": "60k"}, {"LIMIT": "5"}]:
    try:
        print(read_env(env))
    except ValueError as error:
        print(error)`, solution: `from dataclasses import dataclass, field

@dataclass(frozen=True)
class Settings:
    key: str = field(repr=False)
    limit: int = 60000

def read_env(env):
    key = env.get("BUREAU_KEY")
    if not key:
        raise ValueError("BUREAU_KEY is missing")
    text = env.get("LIMIT", "60000")
    try:
        limit = int(text)
    except ValueError:
        message = f"LIMIT must be a whole number, not {text}"
        raise ValueError(message) from None
    return Settings(key, limit)

print(read_env({"BUREAU_KEY": "k-81", "LIMIT": "45000"}))
for env in [{"BUREAU_KEY": "k-81", "LIMIT": "60k"}, {"LIMIT": "5"}]:
    try:
        print(read_env(env))
    except ValueError as error:
        print(error)`, hint: 'First the key. Then read the text of `LIMIT` with a default, and turn it into a number inside a `try`.', done: 'A wrong setting now shows up in the first second, not in the middle of the night. And `repr=False` keeps the key out of every print and log line.', probe: { code: `s = read_env({"BUREAU_KEY": "abc"})
print(s.limit, s.key)
try:
    print(read_env({"BUREAU_KEY": ""}))
except ValueError as e:
    print(e)`, why: 'We tried it without `LIMIT`, and with an empty key. An empty key is as bad as none.' }, mistakes: [
      [/env\[["']BUREAU_KEY["']\]/, 'Square brackets give a KeyError with only the name in it. Use `.get`, and raise your own message when there is nothing.', `from dataclasses import dataclass, field

@dataclass(frozen=True)
class Settings:
    key: str = field(repr=False)
    limit: int = 60000

def read_env(env):
    return Settings(env["BUREAU_KEY"], int(env.get("LIMIT", "60000")))

print(read_env({"BUREAU_KEY": "k-81", "LIMIT": "45000"}))
for env in [{"BUREAU_KEY": "k-81", "LIMIT": "60k"}, {"LIMIT": "5"}]:
    try:
        print(read_env(env))
    except ValueError as error:
        print(error)`],
      [/^(?![\s\S]*except\s+ValueError\s*(as\s+\w+\s*)?:[\s\S]*raise)/, 'For `60k`, `int` raises its own message, which does not say which setting is wrong. Catch it, and raise one with the name `LIMIT`.', `from dataclasses import dataclass, field

@dataclass(frozen=True)
class Settings:
    key: str = field(repr=False)
    limit: int = 60000

def read_env(env):
    key = env.get("BUREAU_KEY")
    if not key:
        raise ValueError("BUREAU_KEY is missing")
    return Settings(key, int(env.get("LIMIT", "60000")))

print(read_env({"BUREAU_KEY": "k-81", "LIMIT": "45000"}))
for env in [{"BUREAU_KEY": "k-81", "LIMIT": "60k"}, {"LIMIT": "5"}]:
    try:
        print(read_env(env))
    except ValueError as error:
        print(error)`] ] }) ] },
] }
