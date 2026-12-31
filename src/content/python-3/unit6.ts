import { chain } from '../chain.ts'
import { ask, check, read } from '../make.ts'
import type { Unit } from '../types.ts'

/** Code with backslashes in it, as the learner sees them. */
const py = String.raw
const imports = `import json
import logging
import math
import operator
import re
import sys
import unittest
from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import datetime
from enum import Enum
from pathlib import Path

log = logging.getLogger("engine")

class EngineError(ValueError):
    pass

class Outcome(Enum):
    APPROVED = "approved"
    PERSON = "needs a person"
    REFUSED = "refused"

FIELDS = ("income", "amount", "months", "debts", "late", "years")
`
const application = py`@dataclass(frozen=True)
class Application:
    id: str
    income: int
    amount: int
    months: int
    debts: int
    late: int
    years: int

    def __post_init__(self):
        if not re.fullmatch(r"T-\d{4}", self.id):
            raise EngineError(f"Not a loan number: {self.id}")
        for name in FIELDS:
            low = 1 if name in ("amount", "months") else 0
            if getattr(self, name) < low:
                raise EngineError(f"{name} must be at least {low}")

    @property
    def payment(self):
        return math.ceil(self.amount / self.months)

    @property
    def burden(self):
        if self.income == 0:
            return 100
        return math.ceil(
            (self.debts + self.payment) * 100 / self.income)`
const reader = `def read_application(row):
    numbers = {}
    for name in FIELDS:
        if name not in row:
            raise EngineError(f"Missing: {name}")
        try:
            numbers[name] = int(str(row[name]))
        except ValueError as error:
            raise EngineError(
                f"{name} is not a whole number: {row[name]}") from error
    return Application(str(row.get("id", "")).strip(), **numbers)`
const rule = `@dataclass(frozen=True)
class Rule:
    name: str
    outcome: Outcome
    reason: str
    applies: Callable[[Application], bool]

    def __post_init__(self):
        if not self.reason.strip():
            raise EngineError(f"The rule {self.name} gives no reason")
        if self.outcome is Outcome.APPROVED:
            raise EngineError(f"The rule {self.name} cannot approve")`
const register = `RULES = {}

def rule(outcome, reason):
    def decorate(function):
        name = function.__name__
        if name in RULES:
            raise EngineError(f"There are two rules called {name}")
        RULES[name] = Rule(name, outcome, reason, function)
        return function
    return decorate`
const own = `@rule(Outcome.REFUSED, "All payments together would be too high")
def too_heavy(app):
    return app.burden > 40

@rule(Outcome.PERSON, "A large first loan is checked by a person")
def large_first_loan(app):
    return app.years < 1 and app.amount > 50000`
const parse = py`OPS = {"<": operator.lt, "<=": operator.le, "==": operator.eq,
       ">=": operator.ge, ">": operator.gt}
WORDS = {"refuse": Outcome.REFUSED, "ask": Outcome.PERSON}
READABLE = (*FIELDS, "payment", "burden")
LINE = re.compile(r"(\w+) if (\w+) (<=|>=|==|<|>) (\d+): (.+)")

def parse_rule(line):
    found = LINE.fullmatch(line.strip())
    if not found:
        raise EngineError(f"Cannot read this rule: {line.strip()}")
    word, field, sign, number, reason = found.groups()
    if word not in WORDS:
        raise EngineError(f"Write refuse or ask, not {word}")
    if field not in READABLE:
        raise EngineError(f"No rule may use {field}")
    compare, limit = OPS[sign], int(number)
    return Rule(f"{field} {sign} {number}", WORDS[word], reason,
                lambda app: compare(getattr(app, field), limit))`
const load = `def load_rules(text):
    rules = []
    problems = []
    for number, line in enumerate(text.splitlines(), start=1):
        if not line.strip() or line.strip().startswith("#"):
            continue
        try:
            rules.append(parse_rule(line))
        except EngineError as error:
            problems.append(f"Line {number}: {error}")
    if problems:
        raise EngineError("\\n".join(problems))
    return rules`
const decision = `@dataclass(frozen=True)
class Decision:
    id: str
    outcome: Outcome
    reasons: tuple[str, ...]
`
const decide = `def decide(app, rules):
    if not rules:
        raise EngineError("Without rules, nothing can be decided")
    found = {Outcome.REFUSED: [], Outcome.PERSON: []}
    for r in rules:
        try:
            if r.applies(app):
                found[r.outcome].append(r.reason)
        except Exception as error:
            log.error("%s, rule %s: %r", app.id, r.name, error)
            reason = f"The rule {r.name} could not be checked"
            found[Outcome.PERSON].append(reason)
    for outcome, reasons in found.items():
        if reasons:
            return Decision(app.id, outcome, tuple(reasons))
    return Decision(app.id, Outcome.APPROVED, ())`
const letter = `TEXTS = {
    Outcome.APPROVED: "Your loan is approved.",
    Outcome.PERSON: "A person in our loan office will decide.",
    Outcome.REFUSED: "We cannot give you this loan.",
}

def letter(decision):
    lines = [f"Application {decision.id}", TEXTS[decision.outcome]]
    if decision.reasons:
        lines.append("Why:")
        lines += [f"- {reason}" for reason in decision.reasons]
    if decision.outcome is Outcome.REFUSED:
        lines.append("You can ask a person to check this decision.")
    return "\\n".join(lines)`
const audit = `def write_audit(path, app, decision, rules, when):
    entry = {
        "when": when.isoformat(timespec="seconds"),
        "application": asdict(app),
        "outcome": decision.outcome.value,
        "reasons": list(decision.reasons),
        "rules": [r.name for r in rules],
    }
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\\n")

def read_audit(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield json.loads(line)`
const replay = `def replay(path, rules):
    for entry in read_audit(path):
        app = Application(**entry["application"])
        new = decide(app, rules).outcome.value
        if new != entry["outcome"]:
            yield app.id, entry["outcome"], new`
const process = `def process(rows, rules, path, when):
    decisions = []
    for number, row in enumerate(rows, start=1):
        try:
            app = read_application(row)
        except EngineError as error:
            log.warning("Row %s: %s", number, error)
            continue
        decision = decide(app, rules)
        write_audit(path, app, decision, rules, when)
        decisions.append(decision)
    return decisions`
const helper = `ROW = {"id": "T-2041", "income": 28000, "amount": 24000,
       "months": 12, "debts": 1500, "late": 0, "years": 4}

def run_tests(case):
    tests = unittest.defaultTestLoader.loadTestsFromTestCase(case)
    result = unittest.TestResult()
    tests.run(result)
    bad = result.failures + result.errors
    for test, trace in bad:
        print("FAILED", test.id().split(".")[-1])
        print(trace)
    print(f"{result.testsRun} tests, {len(bad)} failed")
    return result.testsRun > 0 and not bad
`
const tests = `class TestEngine(unittest.TestCase):
    def setUp(self):
        self.rules = load_rules("""
            refuse if late >= 3: Too many late payments
            ask if amount > 100000: Large loans need a person
        """)

    def decide(self, **changes):
        app = read_application({**ROW, **changes})
        return decide(app, self.rules)

    def test_limit_of_late_payments(self):
        self.assertIs(self.decide(late=2).outcome, Outcome.APPROVED)
        refused = self.decide(late=3)
        self.assertIs(refused.outcome, Outcome.REFUSED)
        self.assertEqual(refused.reasons, ("Too many late payments",))

    def test_refused_is_stronger(self):
        both = self.decide(late=3, amount=200000)
        self.assertIs(both.outcome, Outcome.REFUSED)

    def test_broken_rule_needs_a_person(self):
        self.rules.append(Rule("broken", Outcome.REFUSED, "Broken",
                               lambda app: app.nothing > 1))
        with self.assertLogs(log, "ERROR"):
            result = self.decide()
        self.assertIs(result.outcome, Outcome.PERSON)

    def test_protected_values_change_nothing(self):
        for extra in ({"age": 71}, {"gender": "f"}):
            with self.subTest(extra=extra):
                self.assertEqual(self.decide(**extra), self.decide())`
const mainGiven = `RULES_TEXT = """# Rules of the loan office
refuse if late >= 3: 3 or more late payments in the last year
refuse if income < 10000: The income is below 10000
ask if amount > 100000: Loans above 100000 need a person
"""
EXAMPLES = json.dumps([
    ROW,
    {**ROW, "id": "T-2042", "income": 16000, "amount": 90000},
    {**ROW, "id": "T-2043", "amount": 60000, "months": 24, "years": 0},
    {**ROW, "id": "T-2044", "income": "n/a"},
], indent=2)

def text_of(path, example):
    """Reads a file. If there is none yet, it starts with the example."""
    path = Path(path)
    if not path.exists():
        path.write_text(example, encoding="utf-8")
    return path.read_text(encoding="utf-8")
`
const main = `def main():
    logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                        format="%(levelname)s: %(message)s")
    try:
        text = text_of("rules.txt", RULES_TEXT)
        rules = [*RULES.values(), *load_rules(text)]
        rows = json.loads(text_of("applications.json", EXAMPLES))
    except ValueError as error:
        log.critical("The engine cannot start: %s", error)
        return
    log.info("%s rules", len(rules))
    for d in process(rows, rules, "audit.jsonl", datetime.now()):
        print(letter(d))
        print()`

const mine = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [from, to]) => { if (!c.includes(from)) throw new Error(`Not in the model answer: ${from}`); return c.replace(from, to) }, code)
/** Prints the answer of each call, or the EngineError and its message. */
const tryAll = (calls: string[]) => `def attempt(call):
    try:
        print(call())
    except EngineError as e:
        print("EngineError:", e)
${calls.map((c) => `attempt(lambda: ${c})`).join('\n')}`
const app = (id: string, x = '') => `Application(**{**dict(id="${id}", income=28000, amount=24000, months=12, debts=1500, late=0, years=4), **dict(${x})})`
const row = '{"id": "T-2041", "income": "28000", "amount": 24000, "months": 12, "debts": 1500, "late": 0, "years": 4}'
const two = `some = load_rules("refuse if late >= 3: Too late\\nask if amount > 100000: Large\\nrefuse if income < 10000: Low income")\n`
const when = 'datetime(2026, 3, 17, 9, 30)'
/** The learner's tests must fail when this version is in place. */
const caught = (swap: string) => `import copy
from dataclasses import replace
real_decide, real_read = decide, read_application
${swap}
log.disabled = False
result = unittest.TestResult()
unittest.defaultTestLoader.loadTestsFromTestCase(TestEngine).run(result)
print("no tests" if result.testsRun == 0 else "caught" if result.failures or result.errors else "passed")`
const quiet = 'logging.disable(logging.CRITICAL)\n'
const logged = (code: string) => `class Keep(logging.Handler):
    def emit(self, record):
        print(record.levelname, record.getMessage())
log.addHandler(Keep())
log.propagate = False
${code}`

export const unit6: Unit = { title: 'Your project', lessons: [
  { id: 'python-3-build', title: 'Build a loan decision engine', summary: 'Rules, reasons, an audit log and tests', project: true, built: 'loan decision engine', file: 'my_loan_engine.py', proof: { has: '- All payments together would be too high' }, ending: '# An engine whose tests fail must not decide anything\nif __name__ == "__main__":\n    if run_tests(TestEngine):\n        main()', steps: chain('', [
    read('Three answers, not two', 'Nadia Okafor and her team get 200 applications a week. Most are clear, and still people wait nine days. You will build the engine that sorts them.\n\nIt gives one of three answers: **approved**, **refused**, or **needs a person**. It always says why, and it writes down what it did.\n\nThe imports, the outcomes and the list of fields are typed for you. Each step keeps what you made before.'),
    { t: 'build', given: imports, q: 'Write the **frozen** dataclass `Application`: `id`, and then the six numbers in the order of `FIELDS`.\n\nRefuse with an EngineError: an id that is not `T-` and 4 digits (`Not a loan number: X`), an amount or months below 1 (`months must be at least 1`), and other numbers below 0.\n\nThe property `payment` is the amount divided by the months, rounded **up**. The property `burden` is the debts plus the payment, as a percentage of the income, also rounded up. With an income of 0 it is 100.', start: '@dataclass(frozen=True)\nclass Application:\n    id: str\n    income: int\n    ', solution: application, demo: 'hana = Application("T-2041", 28000, 24000, 12, 1500, 0, 4)\nprint(hana.payment, hana.burden)\ntry:\n    Application("T-2042", 28000, 24000, 0, 1500, 0, 4)\nexcept EngineError as error:\n    print(error)', hint: '`re.fullmatch` for the id, and a loop over `FIELDS` with `getattr(self, name)`, both in `__post_init__`. `math.ceil` rounds up. For the burden, multiply by 100 first and divide last.', done: '`debts` is what the person already pays every month. Interest is left out to keep the engine small. A real one would add it to the payment.', checks: [
      check('It keeps its values and cannot change', 'The order is id, income, amount, months, debts, late, years. Write `@dataclass(frozen=True)`.', 'a = Application("T-2041", 28000, 24000, 12, 1500, 1, 4)\nprint(a.id, a.income, a.amount, a.months, a.debts, a.late, a.years)\ntry:\n    a.income = 99999\nexcept AttributeError:\n    pass\nprint(a.income)', mine(application, ['(frozen=True)', ''])),
      check('Wrong loan numbers are refused', '`T-204`, `T-20411` and `X-2041` must raise an EngineError such as `Not a loan number: T-204`. Use `re.fullmatch`, so nothing may stand before or after.', tryAll([app('T-204'), app('T-20411'), app('X-2041')]), mine(application, ['re.fullmatch', 're.match'])),
      check('Impossible numbers are refused', 'The amount and the months must be at least 1, all others at least 0. The message is `months must be at least 1`.', tryAll([app('T-2041', 'months=0'), app('T-2041', 'amount=0'), app('T-2041', 'income=-1'), app('T-2041', 'late=-1')]), mine(application, ['low = 1 if name in ("amount", "months") else 0', 'low = 0'])),
      check('The payment is rounded up', '1000 in 3 months is 334 per month. With 333, one peso would be missing at the end. Use `math.ceil`.', `print(${app('T-2041', 'amount=1000, months=3')}.payment, ${app('T-2041')}.payment)`, mine(application, ['math.ceil(self.amount / self.months)', 'self.amount // self.months'])),
      check('The burden is a percentage of the income', 'Add the debts and the payment, times 100, divided by the income, rounded up. 3500 of 28000 is 13. With an income of 0, return 100.', `print(${app('T-2041')}.burden, ${app('T-2041', 'income=0')}.burden, ${app('T-2041', 'income=10000, amount=30000, debts=1501')}.burden)`, mine(application, ['(self.debts + self.payment)', 'self.payment'])) ] },
    read('What the engine must never know', 'Lending has laws about **fairness**. They differ between countries, but most forbid decisions based on things such as gender, religion, origin or disability, and many limit the use of age. Often the person also has a right to the reasons.\n\nThe safest engine never receives such values. We copy only the fields in `FIELDS`, and everything else stays outside. An honest note: this course teaches the programming. Before real people are affected, a lawyer must check the rules.'),
    ask('Someone at Tidewell wants to add the home district. "It is only an address." What is the problem?', [
      ['A district can stand in for origin or religion, so the engine could treat groups unfairly without anyone noticing', 'Right. Leaving out the protected value is needed, but it is not enough. Such a field is called a **proxy**. Compare the results of different groups from time to time, together with people who know the law.'],
      ['None, because an address is not protected', 'The address itself may be allowed, but in many cities, groups live in certain districts. The effect can be the same as asking for the origin.'],
      ['Text cannot be compared in a rule', 'Technically it would be a small change. The problem is what it does to people.'] ]),
    { t: 'build', q: 'Write `read_application(row)`, the only door into the engine. It gets a dictionary from a form or a file and returns an `Application`.\n\nIt takes over the `id` (without spaces around it) and the names in `FIELDS`, and **nothing else**. Numbers may arrive as text.\n\nIt raises an EngineError with `Missing: income`, or with `income is not a whole number: n/a`.', start: 'def read_application(row):\n    numbers = {}\n    for name in FIELDS:\n        ', solution: reader, demo: `row = ${row.replace(', "months"', ',\n       "months"')}\nprint(read_application({**row, "gender": "f"}))\ntry:\n    read_application({**row, "income": "n/a"})\nexcept EngineError as error:\n    print(error)`, hint: 'Check `if name not in row` first. Then `int(str(row[name]))` in a `try`: with `str`, a value such as 12.7 is refused and not cut off. At the end, `Application(id, **numbers)`.', done: 'The gender was in the row, and it did not get in. No later step can use it, not even by mistake.', checks: [
      check('A good row becomes an application', 'Text such as "28000" should become a number, and spaces around the id should go.', `print(read_application({**${row}, "id": " T-2041 "}))`, mine(reader, ['.strip()', ''])),
      check('Other values stay outside', 'A row with `age`, `gender` or `district` must work, and these values must not be in the result. Go through `FIELDS`, not through the row.', `a = read_application({**${row}, "age": 71, "gender": "f", "district": "North"})\nprint(sorted(vars(a)))`, mine(reader, ['    return Application(str(row.get("id", "")).strip(), **numbers)', '    app = Application(str(row.get("id", "")).strip(), **numbers)\n    object.__setattr__(app, "age", row.get("age"))\n    return app'])),
      check('A missing field is named', 'Raise an EngineError such as `Missing: debts`. Nobody should guess a 0, because 0 debts is a statement about a person.', tryAll([`read_application({k: v for k, v in ${row}.items() if k != "debts"})`, 'read_application({})']), mine(reader, ['            raise EngineError(f"Missing: {name}")', '            numbers[name] = 0\n            continue'])),
      check('Only whole numbers get in', '"n/a", an empty text and 12.7 should raise an EngineError such as `income is not a whole number: 12.7`. Go through `str` first.', tryAll([`read_application({**${row}, "income": "n/a"})`, `read_application({**${row}, "income": ""})`, `read_application({**${row}, "income": 12.7})`]), mine(reader, ['int(str(row[name]))', 'int(row[name])'])) ] },
    { t: 'build', q: 'A rule is an objection. Write the **frozen** dataclass `Rule` with `name`, `outcome`, `reason` and `applies`, a function that gets the application and returns True when the rule objects.\n\nTwo kinds of rules are refused with an EngineError: one without a reason (`The rule X gives no reason`), and one whose outcome is APPROVED (`The rule X cannot approve`).', start: '@dataclass(frozen=True)\nclass Rule:\n    ', solution: rule, demo: 'late = Rule("late", Outcome.REFUSED, "Too many late payments",\n            lambda app: app.late >= 3)\nprint(late.applies(Application("T-2041", 28000, 24000, 12, 0, 3, 4)))\ntry:\n    Rule("secret", Outcome.REFUSED, " ", lambda app: True)\nexcept EngineError as error:\n    print(error)', hint: 'Four fields with type hints. The type of the last one is `Callable[[Application], bool]`. Both checks go into `__post_init__`. A reason with only spaces is no reason.', done: 'A rule that cannot say why does not exist here. And approval means that no rule objects, so no single rule can wave a loan through.', checks: [
      check('A rule keeps its four parts', 'Use the names `name`, `outcome`, `reason` and `applies`, in this order.', 'r = Rule("a", Outcome.PERSON, "Because", lambda app: app == 5)\nprint(r.name, r.outcome, r.reason, r.applies(5), r.applies(6))', mine(rule, ['    outcome: Outcome\n    reason: str\n', '    reason: str\n    outcome: Outcome\n'])),
      check('A rule needs a reason', 'An empty reason, or one with only spaces, should raise an EngineError such as `The rule a gives no reason`.', tryAll(['Rule("a", Outcome.REFUSED, "", len).name', 'Rule("a", Outcome.REFUSED, "  ", len).name']), mine(rule, ['self.reason.strip()', 'self.reason'])),
      check('A rule cannot approve', 'With `Outcome.APPROVED`, raise an EngineError such as `The rule a cannot approve`.', tryAll(['Rule("a", Outcome.APPROVED, "Nice", len).name']), mine(rule, ['self.outcome is Outcome.APPROVED', 'self.outcome == "approved"'])) ] },
    { t: 'build', q: 'Some rules need real Python. Write the decorator `rule(outcome, reason)`. It makes a `Rule` from the function below it and puts it into the dictionary `RULES`, under the name of the function.\n\nThe function itself stays as it was. When a name is used twice, raise an EngineError: `There are two rules called too_heavy`.', start: 'RULES = {}\n\ndef rule(outcome, reason):\n    ', solution: register, demo: '@rule(Outcome.REFUSED, "Too many late payments")\ndef too_late(app):\n    return app.late >= 3\n\nprint(list(RULES))\nprint(RULES["too_late"].reason)', hint: 'Two layers are enough, because nothing is wrapped: `rule` returns `decorate`, and `decorate` registers the function and returns it. Look for the name in `RULES` before you store.', done: 'Without the check for two names, the second rule would replace the first in silence, and people would get loans they should not have.', checks: [
      check('The rule is registered', 'After the decorator, `RULES["heavy"]` should be a Rule with the name, the outcome, the reason and the function.', '@rule(Outcome.PERSON, "Heavy")\ndef heavy(app):\n    return app > 5\nr = RULES["heavy"]\nprint(len(RULES), r.name, r.outcome, r.reason, r.applies(6), r.applies(5))', mine(register, ['Rule(name, outcome, reason, function)', 'Rule(reason, outcome, reason, function)'])),
      check('The function still works', '`decorate` must return the function. Otherwise its name stands for None afterwards.', '@rule(Outcome.PERSON, "Heavy")\ndef heavy(app):\n    return app > 5\nprint(heavy(6) if heavy else heavy)', mine(register, ['        return function\n', ''])),
      check('A name can be used only once', 'If the name is already in `RULES`, raise an EngineError such as `There are two rules called heavy`.', 'def add():\n    @rule(Outcome.PERSON, "Heavy")\n    def heavy(app):\n        return True\n    return "added"\n' + tryAll(['add()', 'add()']), mine(register, ['if name in RULES', 'if function in RULES'])) ] },
    { t: 'build', q: 'Write the first two rules with your decorator.\n\n`too_heavy` refuses when the burden is **above 40** percent. The reason: `All payments together would be too high`.\n\n`large_first_loan` asks for a person when somebody has been a member for less than 1 year **and** wants more than 50000. The reason: `A large first loan is checked by a person`.', start: '@rule(Outcome.REFUSED, "All payments together would be too high")\ndef too_heavy(app):\n    ', solution: own, demo: 'app = Application("T-2043", 28000, 60000, 24, 1500, 0, 0)\nfor name, r in RULES.items():\n    print(name, r.applies(app))', hint: 'Each function returns one comparison. `app.burden`, `app.years` and `app.amount` are what you need. For the second rule, the outcome is `Outcome.PERSON`.', done: 'A new member with a large loan is not refused. The engine only says: here, somebody should look.', checks: [
      check('Both rules are registered with their reasons', 'Copy the names and the reasons exactly. The first one refuses, the second one asks for a person.', 'for r in RULES.values():\n    print(r.name, r.outcome, r.reason)', mine(own, ['Outcome.PERSON', 'Outcome.REFUSED'])),
      check('Exactly 40 percent is still fine', 'Write `app.burden > 40`. A burden of 40 passes, 41 does not.', `for debts in (3900, 4000, 4001, 9000):\n    print(RULES["too_heavy"].applies(${app('T-2041', 'income=10000, amount=1200, debts=debts-100')}))`, mine(own, ['app.burden > 40', 'app.burden >= 40'])),
      check('Only large loans of new members need a person', 'Both must be true: less than 1 year **and** more than 50000. Use `and`.', `for years, amount in [(0, 50001), (0, 50000), (1, 50001), (0, 100)]:\n    print(RULES["large_first_loan"].applies(${app('T-2041', 'years=years, amount=amount')}))`, mine(own, [' and ', ' or '])) ] },
    { t: 'build', q: 'Most rules are short, and Nadia wants to write them herself:\n\n`refuse if late >= 3: Too many late payments`\n\nWrite `parse_rule(line)`. It returns a `Rule` whose name is the middle part, `late >= 3`. The tables and the pattern are ready.\n\nRaise an EngineError with one of these: `Cannot read this rule: ...` and the line, `Write refuse or ask, not deny`, or `No rule may use age`.', start: parse.slice(0, parse.indexOf('    found =')) + '    ', solution: parse, demo: 'r = parse_rule("ask if amount > 100000: Large loans need a person")\nprint(r.name, r.outcome, r.reason, sep=" | ")\ntry:\n    parse_rule("refuse if age > 60: Too old")\nexcept EngineError as error:\n    print(error)', hint: '`LINE.fullmatch(line.strip())` gives five groups. Look up the word in `WORDS` and the field in `READABLE`. The function for the rule is a lambda with `OPS[sign]` and `getattr(app, field)`.', done: 'A rule about age is refused before it exists. Fairness is not a line in a manual here, it is part of the program.', checks: [
      check('A good line becomes a rule', 'Use the parts in the right order. The name is `late >= 3`, built from field, sign and number.', 'for line in ["refuse if late >= 3: Too many: 3 or more", "  ask if burden > 35: Close to the limit  "]:\n    r = parse_rule(line)\n    print(r.name, r.outcome, r.reason, sep=" | ")', mine(parse, ['Rule(f"{field} {sign} {number}"', 'Rule(field'])),
      check('The rule compares correctly', '`applies` should compare the field of the application with the number. Turn the number into an int, and use `OPS[sign]`.', `for line in ["refuse if late >= 3: x", "ask if amount > 24000: x", "ask if income < 28001: x", "ask if payment == 2000: x", "ask if years <= 3: x"]:\n    r = parse_rule(line)\n    print(r.applies(${app('T-2041')}), r.applies(${app('T-2042', 'late=3, amount=24001, income=30000, years=3')}))`, mine(parse, ['OPS[sign], int(number)', 'operator.ge, int(number)'])),
      check('Unreadable lines are reported', 'For a line that does not fit the pattern, raise `Cannot read this rule: ` and the line without spaces around it.', tryAll(['parse_rule("refuse late people")', 'parse_rule(" refuse if late => 3: x ")', 'parse_rule("refuse if late >= 3:")']), mine(parse, ['{line.strip()}', '{line}'])),
      check('Other first words are refused', 'Only `refuse` and `ask` exist. For another word, raise an EngineError such as `Write refuse or ask, not approve`.', tryAll(['parse_rule("approve if income > 90000: Rich")', 'parse_rule("deny if late > 1: Late")']), mine(parse, ['f"Write refuse or ask, not {word}"', 'f"Unknown word: {word}"'])),
      check('Only allowed fields can be used', 'If the field is not in `READABLE`, raise an EngineError such as `No rule may use age`. Do it now, not when the first application arrives.', tryAll(['parse_rule("refuse if age > 60: Too old").name', 'parse_rule("ask if district == 7: North").name', 'parse_rule("ask if imcome < 7: Low").name']), mine(parse, ['if field not in READABLE', 'if not field'])) ] },
    { t: 'build', q: 'Write `load_rules(text)`. It reads one rule per line and returns a list of rules. Empty lines and lines that start with `#` are skipped.\n\nIf there are problems, collect **all** of them and raise one EngineError. Its message has one line for each, such as `Line 2: No rule may use age`.', start: 'def load_rules(text):\n    ', solution: load, demo: 'text = """# Rules for March\nrefuse if late >= 3: Too many late payments\n\nask if amount > 100000: Large loans need a person\n"""\nprint([r.name for r in load_rules(text)])\ntry:\n    load_rules("refuse if age > 60: x\\nask late: y")\nexcept EngineError as error:\n    print(error)', hint: '`enumerate(text.splitlines(), start=1)`. Catch the EngineError of `parse_rule` inside the loop, and put the message with its line number into a list. After the loop, `"\\n".join(problems)`.', done: 'With one bad line, no rule is loaded at all. Half a set of rules would approve too many loans.', checks: [
      check('All good rules are loaded in order', 'Return a list of rules, in the order of the text.', 'print([(r.name, r.reason) for r in load_rules("refuse if late >= 3: A\\nask if years < 1: B")])', mine(load, ['    return rules', '    return rules[:1]'])),
      check('Empty lines and comments are skipped', 'Skip a line with nothing in it, one with only spaces, and one that starts with `#`, also with spaces before it.', 'print([r.name for r in load_rules("# March\\n\\n   \\n  # old: ask if years < 1\\nrefuse if late >= 3: A # 1\\n")], load_rules(""))', mine(load, ['line.strip().startswith("#")', 'line.startswith("#")'])),
      check('All problems are reported together', 'The message has one line for each problem, with its line number. Count empty lines and comments too, so the number fits the file.', tryAll(['load_rules("# March\\nrefuse if age > 60: x\\nrefuse if late >= 3: A\\n\\nask late")']), mine(load, ['            problems.append(f"Line {number}: {error}")', '            raise EngineError(f"Line {number}: {error}")'])) ] },
    { t: 'build', given: decision, q: 'The heart of the engine. Write `decide(app, rules)`. It asks **every** rule and returns a `Decision`.\n\nOne rule that refuses is enough for REFUSED. Otherwise, one that asks is enough for PERSON. If nobody objects, it is APPROVED. The `reasons` are a tuple with all reasons for that outcome.\n\nA rule that stops with an error must never count as fine: log an error, and add the PERSON reason `The rule X could not be checked`. Without any rules, raise an EngineError.', start: 'def decide(app, rules):\n    ', solution: decide, demo: 'rules = load_rules("""refuse if late >= 3: Too many late payments\nrefuse if income < 10000: The income is below 10000\nask if amount > 20000: Large loans need a person""")\nfor late, income in [(0, 28000), (4, 9000)]:\n    app = Application("T-2041", income, 24000, 12, 1500, late, 4)\n    print(decide(app, rules))', hint: 'Keep two lists, one for refused and one for person, for example in a dictionary with the outcomes as keys. After the loop, look at the refused list first, then at the other one.', done: 'Approved by accident is the most expensive mistake here. So everything unclear goes to a person: broken rules, and no rules at all.', checks: [
      check('No objection means approved', 'When no rule applies, return `Decision(app.id, Outcome.APPROVED, ())`.', `${two}print(decide(${app('T-2041')}, some))`, mine(decide, ['Decision(app.id, Outcome.APPROVED, ())', 'Decision(app.id, Outcome.PERSON, ())'])),
      check('All reasons are collected', 'Do not stop at the first rule. A person with two reasons who hears only one will come back for nothing. The reasons are a tuple.', `${two}print(decide(${app('T-2041', 'late=5, income=5000')}, some))`, mine(decide, ['found[r.outcome].append(r.reason)', 'return Decision(app.id, r.outcome, (r.reason,))'])),
      check('Refused is stronger than asking', 'If one rule refuses and another one asks, the outcome is REFUSED, with only the reasons for the refusal. The order of the rules does not matter.', `${two}for rules in (some, some[::-1]):\n    print(decide(${app('T-2041', 'late=5, amount=200000, months=36')}, rules))\nprint(decide(${app('T-2041', 'amount=200000, months=36')}, some))`, mine(decide, ['{Outcome.REFUSED: [], Outcome.PERSON: []}', '{Outcome.PERSON: [], Outcome.REFUSED: []}'])),
      check('A broken rule needs a person', 'Catch any Exception around `r.applies(app)`, and add the reason `The rule X could not be checked` for PERSON. The other rules must still be asked.', `${two}${quiet}bad = Rule("bad", Outcome.REFUSED, "Bad", lambda a: a.nothing)\nprint(decide(${app('T-2041')}, [bad, *some]))\nprint(decide(${app('T-2041', 'late=3')}, [bad, *some]))`, mine(decide, ['            reason = f"The rule {r.name} could not be checked"\n            found[Outcome.PERSON].append(reason)', '            continue'])),
      check('The broken rule is logged', 'Write a line on the level ERROR with `log.error(...)`. Otherwise nobody repairs the rule.', logged(`bad = Rule("bad", Outcome.REFUSED, "Bad", lambda a: a.nothing)\nseen = []\nKeep.emit = lambda self, record: seen.append(record.levelname)\ndecide(${app('T-2041')}, [bad])\nprint(seen)`), mine(decide, ['            log.error("%s, rule %s: %r", app.id, r.name, error)\n', ''])),
      check('No rules, no decision', 'With an empty list, every loan would be approved. Raise an EngineError.', `try:\n    print(decide(${app('T-2041')}, []))\nexcept EngineError:\n    print("EngineError")`, mine(decide, ['    if not rules:\n        raise EngineError("Without rules, nothing can be decided")\n', ''])) ] },
    { t: 'build', q: 'People need words, not a tuple. Write `letter(decision)`, which **returns** the text:\n\nFirst `Application T-2041`, then the sentence from `TEXTS`. If there are reasons, a line `Why:` and each reason with `- ` in front. A refusal ends with the line `You can ask a person to check this decision.`', start: letter.slice(0, letter.indexOf('    lines =')) + '    ', solution: letter, demo: 'print(letter(Decision("T-2041", Outcome.APPROVED, ())))\nprint()\nprint(letter(Decision("T-2042", Outcome.REFUSED,\n                      ("Too many late payments",))))', hint: 'Collect the lines in a list, and join them with `"\\n".join(lines)` at the end. The `Why:` line belongs only to decisions with reasons.', done: 'In many places, people have a right to the reasons and to a human check. It is also good manners.', checks: [
      check('An approval is short', 'Two lines: the application, and the sentence for APPROVED. There is no `Why:` without reasons.', 'print(letter(Decision("T-2041", Outcome.APPROVED, ())))', mine(letter, ['    if decision.reasons:\n        lines.append("Why:")\n        lines +=', '    lines.append("Why:")\n    lines +='])),
      check('Every reason is on its own line', 'After `Why:`, write each reason with `- ` in front.', 'print(letter(Decision("T-2043", Outcome.PERSON, ("Large loan", "New member"))))', mine(letter, ['[f"- {reason}" for reason in decision.reasons]', '["- " + ", ".join(decision.reasons)]'])),
      check('A refusal offers a human check', 'Only when the outcome is REFUSED, the last line is `You can ask a person to check this decision.`', 'print(letter(Decision("T-2042", Outcome.REFUSED, ("Late",))))', mine(letter, ['    if decision.outcome is Outcome.REFUSED:\n        lines.append("You can ask a person to check this decision.")\n', ''])) ] },
    { t: 'build', q: 'In a year, someone will ask: why was T-2042 refused? Write the **audit log**, with one JSON object per line.\n\n`write_audit(path, app, decision, rules, when)` adds a line with the keys `when` (as text), `application` (a dictionary), `outcome` (its value), `reasons` (a list) and `rules` (the names of all rules used).\n\n`read_audit(path)` is a generator that yields the entries as dictionaries.', start: 'def write_audit(path, app, decision, rules, when):\n    entry = {\n        "when": when.isoformat(timespec="seconds"),\n        \n    }\n    \n\ndef read_audit(path):\n    ', solution: audit, demo: `rules = load_rules("refuse if late >= 3: Too many late payments")\napp = Application("T-2042", 28000, 24000, 12, 1500, 4, 4)\nwrite_audit("audit.jsonl", app, decide(app, rules), rules,\n            ${when})\nprint(Path("audit.jsonl").read_text(encoding="utf-8"))`, hint: '`asdict(app)` makes the dictionary. Open the file with `"a"`, so that old lines stay, and write `json.dumps(entry)` and a `"\\n"`. For reading, `yield json.loads(line)` inside the `with`.', done: 'The numbers and the rules of that day are both in there, so the decision can be explained, even after the rules have changed. In real use, limit who may read this file.', checks: [
      check('An entry has everything', 'The five keys are `when`, `application`, `outcome`, `reasons` and `rules`. Use `asdict(app)`, `decision.outcome.value`, and the names of **all** rules.', `${two}a = ${app('T-2042', 'late=4')}\nwrite_audit("a.jsonl", a, decide(a, some), some, ${when})\nentry = json.loads(Path("a.jsonl").read_text(encoding="utf-8"))\nfor key in sorted(entry):\n    print(key, entry[key])`, mine(audit, ['[r.name for r in rules]', 'len(rules)'])),
      check('Old entries stay', 'Each call adds one line at the end. Open the file with the mode `"a"`.', `${two}for id in ("T-2041", "T-2042", "T-2043"):\n    a = Application(id, 28000, 24000, 12, 1500, 0, 4)\n    write_audit("a.jsonl", a, decide(a, some), some, ${when})\nlines = Path("a.jsonl").read_text(encoding="utf-8").splitlines()\nprint([json.loads(x)["application"]["id"] for x in lines])`, mine(audit, ['open(path, "a"', 'open(path, "w"'])),
      check('Entries are read one at a time', '`read_audit` should be a generator: `yield json.loads(line)` for each line, without loading the whole file.', 'Path("b.jsonl").write_text(\'{"a": 1}\\n{"a": 2}\\n\')\nentries = read_audit("b.jsonl")\nprint(iter(entries) is entries, list(entries))', mine(audit, ['        for line in f:\n            yield json.loads(line)', '        return [json.loads(line) for line in f]'])) ] },
    ask('Nadia wants the limit for late payments to go from 3 to 2. What would you like to know first?', [
      ['Which of last year\'s decisions would have been different', 'Right. The audit log has all the numbers, so the engine can decide them again with the new rules. You build that next.'],
      ['How long the program needs with the new rule', 'It is one comparison with another number. The speed does not change, but people\'s loans do.'],
      ['Whether all tests still pass', 'The tests say that the engine follows its rules. They do not say whether a new rule is a good idea.'] ]),
    { t: 'build', q: 'Write the generator `replay(path, rules)`. It decides every application in the audit log again, with other rules.\n\nFor each one whose outcome is now **different**, it yields a tuple of id, old outcome and new outcome, as text: `("T-2041", "approved", "refused")`.', start: 'def replay(path, rules):\n    ', solution: replay, demo: `old = load_rules("refuse if late >= 3: Too many late payments")\nnew = load_rules("refuse if late >= 2: Too many late payments")\nfor number, late in [("T-2041", 0), ("T-2042", 2), ("T-2043", 3)]:\n    app = Application(number, 28000, 24000, 12, 1500, late, 4)\n    write_audit("audit.jsonl", app, decide(app, old), old,\n                ${when})\nfor change in replay("audit.jsonl", new):\n    print(change)`, hint: '`Application(**entry["application"])` brings the application back. Compare `decide(...).outcome.value` with `entry["outcome"]`.', done: 'Now the talk about a new rule begins with "this changes 14 loans, and here they are". That is a better meeting.', checks: [
      check('Changed outcomes are found', 'Yield the id, the old outcome and the new one, as text. Use `.outcome.value`.', `${two}for id, late in [("T-2041", 0), ("T-2042", 2), ("T-2043", 3)]:\n    a = Application(id, 28000, 24000, 12, 1500, late, 4)\n    write_audit("a.jsonl", a, decide(a, some), some, ${when})\nprint([x for x in replay("a.jsonl", load_rules("refuse if late >= 2: x\\nask if late == 0: y")) if x[1] != x[-1]])`, mine(replay, ['yield app.id, entry["outcome"], new', 'yield app.id, new, entry["outcome"]'])),
      check('Same outcomes are left out', 'When old and new are equal, yield nothing. With the same rules, the result is empty.', `${two}a = ${app('T-2041', 'late=3')}\nwrite_audit("a.jsonl", a, decide(a, some), some, ${when})\nprint(list(replay("a.jsonl", some)))`, mine(replay, ['        if new != entry["outcome"]:\n            yield app.id, entry["outcome"], new', '        yield app.id, entry["outcome"], new'])) ] },
    { t: 'build', q: 'Now a whole day of applications. Write `process(rows, rules, path, when)`. For each row: read it, decide, write the audit log. It returns the list of decisions.\n\nA bad row must not stop the others. Log it as a **warning**, such as `Row 2: Missing: income`. The first row is number 1.', start: 'def process(rows, rules, path, when):\n    ', solution: process, demo: `logging.basicConfig(stream=sys.stdout, format="%(levelname)s: %(message)s")\nrows = [{"id": "T-2041", "income": 28000, "amount": 24000,\n         "months": 12, "debts": 1500, "late": 0, "years": 4},\n        {"id": "T-2042"}]\nrules = load_rules("refuse if late >= 3: Too many late payments")\nprint(process(rows, rules, "audit.jsonl", ${when}))`, hint: 'Only `read_application` stands in the `try`. When it raises an EngineError, use `log.warning("Row %s: %s", number, error)` and `continue`.', done: 'If writing the audit log fails, the whole run stops. That is on purpose: no decision without a record.', checks: [
      check('Good rows are decided', 'Return a list with one decision for each good row, also when a bad row stands between them.', `${two}${quiet}for d in process([${row}, {"id": "T-2042"}, {**${row}, "id": "T-2043", "late": 3}], some, "a.jsonl", ${when}):\n    print(d)`, mine(process, ['            continue', '            break'])),
      check('Bad rows are logged', 'Use `log.warning`, with the number of the row and the error, as in `Row 2: Missing: income`.', logged(`${two}process([${row}, {"id": "T-2042"}, {**${row}, "id": "9"}], some, "a.jsonl", ${when})`), mine(process, ['start=1', 'start=0'])),
      check('Every decision is in the audit log', 'Call `write_audit` for each decision, with all five values.', `${two}${quiet}process([${row}, {}, {**${row}, "id": "T-2043", "late": 3}], some, "a.jsonl", ${when})\nprint([(e["when"], e["application"]["id"], e["outcome"]) for e in (read_audit("a.jsonl") if Path("a.jsonl").exists() else [])])`, mine(process, ['        write_audit(path, app, decision, rules, when)\n', ''])) ] },
    { t: 'build', given: helper, q: 'Prove it. Write the class `TestEngine`, a `unittest.TestCase`. `ROW` is a good application to start from. Test at least these four things:\n\nWith `refuse if late >= 3`, 2 late payments are approved, and 3 are refused with the right reason. When one rule refuses and one asks, REFUSED wins. A rule that stops with an error leads to PERSON.\n\nAnd fairness: the same row with `"age": 71`, and with `"gender": "f"`, gets the same decision.', start: `class TestEngine(unittest.TestCase):
    def setUp(self):
        self.rules = load_rules("""
            refuse if late >= 3: Too many late payments
            ask if amount > 100000: Large loans need a person
        """)

    def decide(self, **changes):
        app = read_application({**ROW, **changes})
        return decide(app, self.rules)

    `, solution: tests, demo: 'print(run_tests(TestEngine))', hint: '`self.decide(late=3)` gives a decision. For the broken rule, add a `Rule` with `lambda app: app.nothing` to `self.rules`. For fairness, compare `self.decide(age=71)` with `self.decide()`.', done: 'We broke your engine in seven ways, and your tests noticed each one. Whoever changes it next year has the same protection.', checks: [
      check('Your tests pass on the right engine', 'Write at least one method whose name starts with `test_`, and make sure that all of them pass. Run the code to see which one fails.', caught(''), mine(tests, ['self.decide(late=2).outcome', 'self.decide(late=3).outcome'])),
      check('A wrong limit is noticed', 'We changed the engine so that 3 late payments were approved, or 2 were refused. Test both sides of the limit.', `${caught('def decide(app, rules):\n    return real_decide(replace(app, late=max(app.late - 1, 0)), rules)')}\n${caught('def decide(app, rules):\n    return real_decide(replace(app, late=app.late + 1), rules)').replace('real_decide, real_read = decide, read_application\n', '')}`, mine(tests, ['        self.assertIs(self.decide(late=2).outcome, Outcome.APPROVED)\n', ''])),
      check('Missing reasons are noticed', 'We changed the engine so that it gives no reasons. Compare `reasons` with the tuple you expect.', caught('def decide(app, rules):\n    return replace(real_decide(app, rules), reasons=())'), mine(tests, ['        self.assertEqual(refused.reasons, ("Too many late payments",))\n', ''])),
      check('A wrong order of outcomes is noticed', 'We let "needs a person" win over "refused". Test an application to which both kinds of rules object, such as `late=3, amount=200000`.', caught('def decide(app, rules):\n    asking = [r for r in rules if r.outcome is Outcome.PERSON]\n    first = real_decide(app, asking) if asking else None\n    return first if first and "could not" not in str(first.reasons) and first.reasons else real_decide(app, rules)'), mine(tests, ['late=3, amount=200000', 'late=3'])),
      check('A skipped broken rule is noticed', 'We let the engine skip rules that stop with an error. Add a rule with a function such as `lambda app: app.nothing`, and expect PERSON.', caught('def decide(app, rules):\n    d = real_decide(app, rules)\n    return Decision(app.id, Outcome.APPROVED, ()) if "could not" in str(d.reasons) else d'), mine(tests, ['self.assertIs(result.outcome, Outcome.PERSON)', 'self.assertIsNotNone(result.outcome)'])),
      check('Unfair treatment is noticed', 'We let the engine look at the age, and then at the gender. Compare the decision for the row with `age=71` to the one without, and do the same with `gender="f"`.', `${caught('def read_application(row):\n    app = real_read(row)\n    return replace(app, late=9) if row.get("age") == 71 else app')}\n${caught('def read_application(row):\n    app = real_read(row)\n    return replace(app, late=9) if row.get("gender") == "f" else app').replace('real_decide, real_read = decide, read_application\n', '')}`, mine(tests, [', {"gender": "f"}', ','])) ] },
    { t: 'build', given: mainGiven, q: 'Put it together in `main()`. The function `text_of` gives you the text of a file, and creates it with examples the first time.\n\nSet up logging on the level INFO to `sys.stdout`. Use the rules in `RULES` **and** those from `rules.txt`, and the rows from `applications.json`. Process them into `audit.jsonl` with the current time, and print each letter.\n\nIf the rules or the rows cannot be read, log a line on the level CRITICAL and stop, without any decision.', start: 'def main():\n    logging.basicConfig(level=logging.INFO, stream=sys.stdout,\n                        format="%(levelname)s: %(message)s")\n    ', solution: main, demo: 'main()', hint: '`rules = [*RULES.values(), *load_rules(text_of("rules.txt", RULES_TEXT))]`. EngineError and the error for damaged JSON are both ValueErrors, so one `except ValueError` catches both. Then `return`.', done: 'Your engine is finished. Below, you can download it. Next to the program you will find `rules.txt`, which Nadia can change without you.', checks: [
      check('It decides the examples', 'In an empty folder, `main()` should print the letters for T-2041, T-2042 and T-2043. Use both sources of rules.', 'import io\nfrom contextlib import redirect_stdout\nout = io.StringIO()\nwith redirect_stdout(out):\n    main()\nprint([x for x in out.getvalue().splitlines() if x and not x.startswith(("INFO", "WARNING"))])', mine(main, ['[*RULES.values(), *load_rules(text)]', 'load_rules(text)'])),
      check('Your own files are used', 'When `rules.txt` and `applications.json` exist, their content counts. Read both with `text_of`.', `import io\nfrom contextlib import redirect_stdout\nPath("rules.txt").write_text("ask if late == 0: Never late")\nPath("applications.json").write_text(json.dumps([{**ROW, "id": "T-9000"}]))\nout = io.StringIO()\nwith redirect_stdout(out):\n    main()\nprint([x for x in out.getvalue().splitlines() if x and not x.startswith("INFO")])`, mine(main, ['json.loads(text_of("applications.json", EXAMPLES))', 'json.loads(EXAMPLES)'])),
      check('The audit log is written', 'Pass `"audit.jsonl"` and `datetime.now()` to `process`.', `import io\nfrom contextlib import redirect_stdout\nwith redirect_stdout(io.StringIO()):\n    main()\nif Path("audit.jsonl").exists():\n    for e in read_audit("audit.jsonl"):\n        print(e["application"]["id"], e["outcome"], len(e["rules"]), abs((datetime.now() - datetime.fromisoformat(e["when"])).total_seconds()) < 60)`, mine(main, ['"audit.jsonl"', '"log.jsonl"'])),
      check('With damaged files, nothing is decided', 'Catch the ValueError, write a line with `log.critical(...)`, and `return` before any letter is printed.', `import io\nfrom contextlib import redirect_stdout\nfor name, bad in [("rules.txt", "refuse if age > 60: x"), ("applications.json", "[{")]:\n    Path(name).write_text(bad)\n    seen = []\n    class Keep(logging.Handler):\n        def emit(self, record):\n            seen.append(record.levelname)\n    keep = Keep()\n    log.addHandler(keep)\n    out = io.StringIO()\n    with redirect_stdout(out):\n        main()\n    log.removeHandler(keep)\n    print("CRITICAL" in seen, "Application" in out.getvalue(), Path("audit.jsonl").exists())\n    Path(name).unlink()`, mine(main, ['log.critical', 'log.info'])) ] },
  ]) } ] }
