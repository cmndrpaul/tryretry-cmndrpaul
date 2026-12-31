import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const runner = { 'runner.py': `import unittest

def run(case):
    """Runs one test class and says what failed."""
    tests = unittest.defaultTestLoader.loadTestsFromTestCase(case)
    result = unittest.TestResult()
    tests.run(result)
    bad = result.failures + result.errors
    for test, trace in bad:
        name = test.id().split(".", 2)[-1]
        why = [x for x in trace.splitlines() if "Error" in x][-1]
        print(f"FAILED {name}: {why}")
    if result.testsRun == 0:
        print("No tests found")
    elif not bad:
        print("All tests passed")
` }
/** Runs the learner's test class against broken versions of the function it tests, and against the right one. */
const broken = (name: string, cls: string, versions: string[], real = name) => `import unittest
def caught(version):
    global ${name}
    ${name} = version
    result = unittest.TestResult()
    unittest.defaultTestLoader.loadTestsFromTestCase(${cls}).run(result)
    if result.testsRun == 0:
        return "no tests"
    return "caught" if result.failures or result.errors else "passed"
print(caught(${real}))
${versions.map((v) => `print(caught(${v}))`).join('\n')}`
const fee = `def fee(amount):
    """200, or 2 percent from 10000 on."""
    if amount >= 10000:
        return amount * 2 // 100
    return 200
`
const readAmount = `def read_amount(text):
    amount = int(text)
    if amount <= 0:
        raise ValueError(f"must be above 0: {amount}")
    return amount
`
const band = `def band(score):
    """0 to 499 weak, 500 to 699 fair, from 700 on good."""
    if score >= 700:
        return "good"
    if score >= 500:
        return "fair"
    return "weak"
`
const plan = `def plan(amount, months):
    """Whole pesos, as equal as possible. The first ones pay the rest."""
    base, rest = divmod(amount, months)
    return [base + 1] * rest + [base] * (months - rest)
`
const office = { 'bureau.py': `def score(member):
    raise ConnectionError("no network in this test")
`, 'office.py': `from bureau import score

def answer(member):
    return "yes" if score(member) >= 600 else "ask a person"
` }
const close = `def close_loan(loan, send):
    """Tells the member once, when nothing is left to pay."""
    if loan["left"] == 0:
        send(loan["email"], "Your loan is paid. Thank you.")
        return True
    return False
`
const files = { 'rates.json': '{"tools": 5, "repair": 6, "school": 4}\n' }
const nested = `def decide(app):
    if app["income"] > 0:
        if app["late"] < 3:
            if app["amount"] <= app["income"] * 3:
                result = "approved"
            else:
                result = "ask a person"
        else:
            result = "refused"
    else:
        result = "refused"
    return result
`
const guards = `def decide(app):
    if app["income"] <= 0 or app["late"] >= 3:
        return "refused"
    if app["amount"] > app["income"] * 3:
        return "ask a person"
    return "approved"
`
const decideUse = `
for income, late, amount in [(20000, 0, 9000), (20000, 0, 90000),
                             (20000, 3, 9000), (0, 0, 9000)]:
    print(decide({"income": income, "late": late, "amount": amount}))`
const text = 'text = "Linh Pham;2500\\nKofi Mensah;1800\\nLinh Pham;2500"'

/** Code with backslashes in it, as the learner sees them. */
const py = String.raw
const night = { 'night.log': `2026-03-17 02:10 INFO T-2041 paid 2500
2026-03-17 02:11 WARNING T-2044 late 12
2026-03-17 02:11 INFO T-2046 paid 800
2026-03-17 02:12 ERROR bureau gives no answer
2026-03-17 02:13 WARNING T-2041 late 3
2026-03-17 02:14 INFO T-2041 paid 1500
2026-03-17 02:15 INFO backup finished
` }
const reminder = `def reminder(days):
    """Nothing on time, a letter up to 14 days, then a call."""
    if days <= 0:
        return "nothing"
    return "letter" if days <= 14 else "call"
`
const logging = `import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s: %(message)s")
log = logging.getLogger("night")
`
const work = `
def work(loan):
    if loan == "T-2":
        raise ConnectionError("no answer")
    if loan == "T-4":
        raise KeyError("income")

print(run_night(["T-1", "T-2", "T-3", "T-4", "T-5"], work))`
const calls = `
@at_most(2)
def ask_bureau(name):
    return f"score of {name}"

print(ask_bureau("Hana"))
print(ask_bureau("Linh"))
try:
    ask_bureau("Kofi")
except RuntimeError as error:
    print(error)`

export const unit5: Unit = { title: 'Proof and change', lessons: [
  { id: 'python-3-18', title: 'Tests with unittest', summary: 'Test classes, refusals, and tests that lie', steps: [
    read('A class full of tests', 'Your own `assert` stops at the first problem. `unittest` comes with Python: it runs **all** tests and shows both values when something differs.\n\nTests are methods whose names start with `test_`, in a class that inherits from `TestCase`. `assertEqual(a, b)` compares.\n\nOn your computer, end the file with `unittest.main()`. That output contains the time, so here a small file `runner.py` prints the result. One test below fails on purpose.', `import unittest
from runner import run

def monthly(amount, months):
    return amount // months

class TestMonthly(unittest.TestCase):
    def test_even(self):
        self.assertEqual(monthly(24000, 12), 2000)

    def test_rest(self):
        self.assertEqual(monthly(1000, 3), 333.33)

run(TestMonthly)`, { files: runner }),
    write('Write the class `TestFee` with at least two test methods. Below 10000 the fee is 200. From 10000 on, it is 2 percent.\n\nWe will run your tests against wrong versions of `fee`, and they must catch every one.', { files: runner, start: `import unittest
from runner import run

${fee}
class TestFee(unittest.TestCase):
    

run(TestFee)`, solution: `import unittest
from runner import run

${fee}
class TestFee(unittest.TestCase):
    def test_small_loans_pay_200(self):
        self.assertEqual(fee(5000), 200)
        self.assertEqual(fee(9999), 200)

    def test_from_10000_on_2_percent(self):
        self.assertEqual(fee(10000), 200)
        self.assertEqual(fee(10050), 201)
        self.assertEqual(fee(30000), 600)

run(TestFee)`, hint: 'Each test is a method with `self` and a name that starts with `test_`. At exactly 10000 both rules give 200, so also test a little above it, such as 10050.', done: 'A test at the limit is worth nothing if both sides give the same answer there. That is why 10050 matters.', probe: { code: broken('fee', 'TestFee', ['lambda a: 200', 'lambda a: a * 2 // 100', 'lambda a: 200 if a < 20000 else a * 2 // 100', 'lambda a: 200 if a < 10000 else a * 3 // 100', 'lambda a: 250 if a < 10000 else a * 2 // 100']), why: 'At least one wrong version passed your tests, or the right one failed. Test an amount such as 5000, one a little above 10000 such as 10050, and a large one.' }, mistakes: [
      [/def\s+(?!test_|fee|setUp|_)\w+\(\s*self/, '`unittest` only runs methods whose names start with `test_`. The others are never called, and nobody tells you.', `import unittest
from runner import run

${fee}
class TestFee(unittest.TestCase):
    def small_loans(self):
        self.assertEqual(fee(5000), 200)

run(TestFee)`],
      [/def\s+test_\w*\(\s*\)/, 'A test is a method, so it needs `self`: `def test_small(self):`.', `import unittest
from runner import run

${fee}
class TestFee(unittest.TestCase):
    def test_small():
        self.assertEqual(fee(5000), 200)

run(TestFee)`],
      [/(?<!\.)\bassertEqual\(/, 'The checks belong to the test object. Write `self.assertEqual(...)`.', `import unittest
from runner import run

${fee}
class TestFee(unittest.TestCase):
    def test_small(self):
        assertEqual(fee(5000), 200)

run(TestFee)`] ] }),
    read('Refusals, and a fresh start', '`with self.assertRaises(ValueError):` is happy only if the block raises that error. It replaces the `try`, `except` and `else` you wrote before.\n\n`setUp` runs before **each** test. Build your data there, so that no test depends on another one.\n\nFor floats there is `assertAlmostEqual`, because 0.1 + 0.2 is not exactly 0.3.', `import unittest
from runner import run

class TestQueue(unittest.TestCase):
    def setUp(self):
        self.queue = ["T-1", "T-2"]

    def test_take_out(self):
        self.assertEqual(self.queue.pop(), "T-2")

    def test_empty_queue_refuses(self):
        self.queue.clear()
        with self.assertRaises(IndexError):
            self.queue.pop()

    def test_share(self):
        self.assertAlmostEqual(0.1 + 0.2, 0.3)

run(TestQueue)`, { files: runner }),
    says('In which order does this print?', `import unittest
from runner import run

class TestDesk(unittest.TestCase):
    def setUp(self):
        print("clean desk")
    def test_two(self):
        print("two")
    def test_one(self):
        print("one")

run(TestDesk)`, [
      ['clean desk, one, clean desk, two, All tests passed', 'Right. `setUp` runs before each test. The tests run in the order of their names, not in the order of the file. So a test must never need another one to run first.'],
      ['clean desk, two, one, All tests passed', '`setUp` runs again before the second test. That is what gives every test a fresh start.'],
      ['clean desk, two, clean desk, one, All tests passed', '`setUp` is right. But the tests are sorted by name, and `test_one` comes before `test_two`.'] ], { files: runner }),
    write('Write `TestReadAmount` with tests for three things: `"2500"` gives the number 2500, `"0"` and `"-5"` are refused with a ValueError, and `"ten"` is refused too.', { files: runner, start: `import unittest
from runner import run

${readAmount}
class TestReadAmount(unittest.TestCase):
    

run(TestReadAmount)`, solution: `import unittest
from runner import run

${readAmount}
class TestReadAmount(unittest.TestCase):
    def test_reads_a_number(self):
        self.assertEqual(read_amount("2500"), 2500)

    def test_refuses_zero_and_less(self):
        with self.assertRaises(ValueError):
            read_amount("0")
        with self.assertRaises(ValueError):
            read_amount("-5")

    def test_refuses_words(self):
        with self.assertRaises(ValueError):
            read_amount("ten")

run(TestReadAmount)`, hint: 'Use one `with self.assertRaises(ValueError):` for each refused text. Only one call belongs in each block.', done: 'Good names help: when `test_refuses_words` fails, you know what is broken before you open the file.', probe: { code: broken('read_amount', 'TestReadAmount', ['lambda t: int(t)', 'lambda t: t if real(t) else 0', 'lambda t: real(t) if t != "0" else 0', 'lambda t: real(t) if t != "-5" else -5', 'lambda t: real(t) if t != "ten" else 10']).replace('def caught', 'real = read_amount\ndef caught'), why: 'A wrong version passed your tests, or the right one failed. Check that `"2500"` gives 2500, and that `"0"`, `"-5"` and `"ten"` are refused, each in its own `with` block.' }, mistakes: [
      [/assertRaises\([^)]*\):\s*\n\s+read_amount\([^\n]*\n\s+read_amount\(/, 'The block ends at the first error, so the second call never runs, and it is not tested. Give each call its own `with`.', `import unittest
from runner import run

${readAmount}
class TestReadAmount(unittest.TestCase):
    def test_refuses(self):
        self.assertEqual(read_amount("2500"), "2500")
        with self.assertRaises(ValueError):
            read_amount("0")
            read_amount("ten")

run(TestReadAmount)`],
      [/assertRaises\(\s*ValueError\s*,\s*read_amount\(/, 'Here `read_amount(...)` is called before `assertRaises` can watch it. Use the form with `with`, and put the call inside the block.', `import unittest
from runner import run

${readAmount}
class TestReadAmount(unittest.TestCase):
    def test_refuses(self):
        self.assertRaises(ValueError, read_amount("0"))

run(TestReadAmount)`] ] }),
    fix('The test passes, but the function is wrong: 24000 over 12 months should be 2000. `assertTrue` only asks whether its **first** value counts as true. The second one is a message.\n\nFix the test, watch it fail, then fix the function.', { files: runner, start: `import unittest
from runner import run

def monthly(amount, months):
    return amount // (months + 1)

class TestMonthly(unittest.TestCase):
    def test_year(self):
        self.assertTrue(monthly(24000, 12), 2000)

run(TestMonthly)`, solution: `import unittest
from runner import run

def monthly(amount, months):
    return amount // months

class TestMonthly(unittest.TestCase):
    def test_year(self):
        self.assertEqual(monthly(24000, 12), 2000)

run(TestMonthly)`, hint: 'Use `assertEqual` in the test. Then it shows the wrong number, and you find the mistake in the first line of the function.', done: 'A test that cannot fail is worse than none, because you trust it. See each new test fail once before you believe it.', probe: { code: `print(monthly(24000, 12), monthly(900, 3))
${broken('monthly', 'TestMonthly', ['lambda a, m: a // (m + 1)', 'lambda a, m: a'])}`, why: 'We put the wrong function back, and your test did not notice, or the function is still wrong. The test must compare with 2000, and `monthly` must divide by `months`.' }, mistakes: [
      [/\(months\s*\+\s*1\)[\s\S]*assertEqual/, 'The test is honest now and shows the real problem: the function divides by one month too many. Fix `monthly`.', `import unittest
from runner import run

def monthly(amount, months):
    return amount // (months + 1)

class TestMonthly(unittest.TestCase):
    def test_year(self):
        self.assertEqual(monthly(24000, 12), 2000)

run(TestMonthly)`] ] }),
    ask('At work you will often meet `pytest`. It has to be installed, so it does not run in this app. This file is written for it. What is true?', [
      ['Tests are plain functions, and a plain `assert` compares', 'Right. pytest finds every `test_` function in files named `test_*.py`, and shows both values when an `assert` fails. It runs `unittest` classes too, so what you learn here is not lost.'],
      ['`pytest.raises` makes the function raise an error', 'It does the same as `assertRaises`: the test passes only if the block raises that error.'],
      ['The file must end with `unittest.main()`', 'pytest is started in the terminal, with the word `pytest`. It finds the files itself.'] ], { code: `import pytest
from loans import read_amount

def test_reads_a_number():
    assert read_amount("2500") == 2500

def test_refuses_words():
    with pytest.raises(ValueError):
        read_amount("ten")` }) ] },

  { id: 'python-3-19', title: 'Many cases, one test', summary: 'Tables of cases, limits, and rules for any input', steps: [
    read('A table of cases', 'Copying a test for every value makes files that nobody reads. Put the cases in a table and loop.\n\nIn a normal loop, the first failure ends the test. With `self.subTest(...)`, every case is tried, and the output says which ones failed. One line in this table is wrong on purpose.', `import unittest
from runner import run

def fee(amount):
    return amount * 2 // 100 if amount >= 10000 else 200

class TestFee(unittest.TestCase):
    def test_table(self):
        cases = [(5000, 200), (9999, 199), (10050, 201),
                 (30000, 600)]
        for amount, expected in cases:
            with self.subTest(amount=amount):
                self.assertEqual(fee(amount), expected)

run(TestFee)`, { files: runner }),
    ask('A loan can run from 3 to 24 months, both included. Which months make the best test?', [
      ['2, 3, 24 and 25', 'Right. Each limit is tested from both sides. Most mistakes, such as `<` instead of `<=`, sit exactly there.'],
      ['3, 10, 17 and 24', 'All four are allowed. If the function accepted everything, these tests would still pass.'],
      ['Every number from 1 to 100', 'That works too, but nobody can work out 100 answers by hand. People then copy the rule into the test, together with its mistake.'],
      ['5 and 50', 'Both are far from the limits. With `<` instead of `<=`, 24 would be refused, and you would not notice.'] ]),
    write('Write `TestBand` with one test that goes through a table of cases with `subTest`. The rule is in the text at the top of `band`.\n\nWe will try wrong versions with shifted limits.', { files: runner, start: `import unittest
from runner import run

${band}
class TestBand(unittest.TestCase):
    def test_table(self):
        cases = [
            (0, "weak"),
        ]
        

run(TestBand)`, solution: `import unittest
from runner import run

${band}
class TestBand(unittest.TestCase):
    def test_table(self):
        cases = [
            (0, "weak"), (499, "weak"),
            (500, "fair"), (699, "fair"),
            (700, "good"), (850, "good"),
        ]
        for score, expected in cases:
            with self.subTest(score=score):
                self.assertEqual(band(score), expected)

run(TestBand)`, hint: 'The limits are 500 and 700. Test the last value before and the first value after each one. Then loop over the pairs.', done: 'A new case is one new line. In pytest, `@pytest.mark.parametrize` does the same with a table above the function.', must: [{ has: /subTest\s*\(/, why: 'The tests pass. Put `with self.subTest(score=score):` around the check, so that all cases are tried.' }], probe: { code: broken('band', 'TestBand', ['lambda s: "good" if s > 700 else "fair" if s >= 500 else "weak"', 'lambda s: "good" if s >= 699 else "fair" if s >= 500 else "weak"', 'lambda s: "good" if s >= 700 else "fair" if s > 500 else "weak"', 'lambda s: "good" if s >= 700 else "fair" if s >= 499 else "weak"']), why: 'A version with a shifted limit passed your tests, or the right one failed. Your table needs 499, 500, 699 and 700, and a loop that checks them.' }, mistakes: [
      [/subTest\([^\n]*\n\s+(band\(|assert\s+True)/, 'The function is called, but its answer is not compared. Add `self.assertEqual(band(score), expected)`.', `import unittest
from runner import run

${band}
class TestBand(unittest.TestCase):
    def test_table(self):
        cases = [(499, "weak"), (500, "fair")]
        for score, expected in cases:
            with self.subTest(score):
                band(score, expected)

run(TestBand)`] ] }),
    read('Rules that hold for every input', 'Sometimes you cannot list the right answers, but you know what must **always** be true. A payment plan must add up to the loan, whatever the numbers are.\n\nTest this with many values, also strange ones. A loop over ranges, or random numbers with a fixed start (`Random(1)`), so a failure can be repeated. The package `hypothesis` does this in large projects.', `import random

${plan}
print(plan(1000, 3))

dice = random.Random(1)
for _ in range(500):
    amount, months = dice.randint(1, 90000), dice.randint(1, 36)
    payments = plan(amount, months)
    assert sum(payments) == amount, (amount, months)
    assert max(payments) - min(payments) <= 1, (amount, months)
print("500 plans are fine")`),
    write('Write `TestPlan` with tests for these rules, for **every** amount from 1 to 60 and every number of months from 1 to 12:\n\nThe payments add up to the amount. There are as many payments as months. The largest and the smallest differ by 1 at most.', { files: runner, start: `import unittest
from runner import run

${plan}
class TestPlan(unittest.TestCase):
    def test_rules(self):
        

run(TestPlan)`, solution: `import unittest
from runner import run

${plan}
class TestPlan(unittest.TestCase):
    def test_rules(self):
        for amount in range(1, 61):
            for months in range(1, 13):
                with self.subTest(amount=amount, months=months):
                    payments = plan(amount, months)
                    self.assertEqual(sum(payments), amount)
                    self.assertEqual(len(payments), months)
                    spread = max(payments) - min(payments)
                    self.assertLessEqual(spread, 1)

run(TestPlan)`, hint: 'Two loops, one inside the other. `range(1, 61)` ends at 60. Work out the plan once, then check three things.', done: 'That was 720 loans in a moment, without one answer worked out by hand.', probe: { code: broken('plan', 'TestPlan', ['lambda a, m: [a // m] * m', 'lambda a, m: [a // m] * (m - 1) + [a - a // m * (m - 1)]', 'lambda a, m: [a]', 'lambda a, m: [x for x in [a // m + 1] * (a % m) + [a // m] * (m - a % m) if x]', 'lambda a, m: [a // m + 1] * (a % m) + [a // m] * (m - a % m) if a < 60 else [0] * m']), why: 'A wrong version passed your tests, or the right one failed. We tried plans that lose the rest, put the whole rest into one month, or leave months out, and one that is wrong only for 60. Check all three rules for all amounts: `range(1, 61)` ends at 60, and `range(1, 60)` ends at 59.' } }),
    fix('The test for any input found a problem that the test with 9000 and 3 months never showed. Repair the function `split`, not the test. It should print `All tests passed`.\n\nThe first payment takes what is left over.', { files: runner, start: `import unittest
from runner import run

def split(amount, months):
    return [amount // months] * months

class TestSplit(unittest.TestCase):
    def test_nice_numbers(self):
        self.assertEqual(split(9000, 3), [3000, 3000, 3000])

    def test_nothing_is_lost(self):
        lost = [(a, m) for a in range(1, 50) for m in range(1, 9)
                if sum(split(a, m)) != a]
        self.assertEqual(len(lost), 0)

run(TestSplit)`, solution: `import unittest
from runner import run

def split(amount, months):
    base = amount // months
    first = amount - base * (months - 1)
    return [first] + [base] * (months - 1)

class TestSplit(unittest.TestCase):
    def test_nice_numbers(self):
        self.assertEqual(split(9000, 3), [3000, 3000, 3000])

    def test_nothing_is_lost(self):
        lost = [(a, m) for a in range(1, 50) for m in range(1, 9)
                if sum(split(a, m)) != a]
        self.assertEqual(len(lost), 0)

run(TestSplit)`, hint: 'All payments except the first are `amount // months`. The first one is what remains of the amount after those.', done: 'Nice round numbers hide this mistake. A few pesos per loan are missing, and after a year the books do not match.', must: [{ has: /range\s*\(/, why: 'Leave the test as it is. It found a real problem.' }], probe: { code: 'print(split(1000, 3), split(7, 1), split(2, 4), split(9000, 3))', why: 'We tried other loans. The first payment is the amount minus all the others, and the others are `amount // months`.' }, mistakes: [
      [/amount\s*\/\s*months/, 'With a single `/` you get floats such as 333.33, which nobody can pay in whole pesos, and their sum is not always exact. Use `//`, and give the rest to the first payment.', `import unittest
from runner import run

def split(amount, months):
    return [amount / months] * months

class TestSplit(unittest.TestCase):
    def test_nothing_is_lost(self):
        lost = [(a, m) for a in range(1, 50) for m in range(1, 9)
                if sum(split(a, m)) != a]
        self.assertEqual(len(lost), 0)

run(TestSplit)`] ] }) ] },

  { id: 'python-3-20', title: 'Stand-ins for the outside world', summary: 'Test without network, clock or email', steps: [
    read('Hand it in from outside', 'A test must not ask the real credit bureau, send real letters or depend on today\'s date. It would be slow, cost money, and fail on some days.\n\nSo do not reach for such things inside your function. Take them as an **argument**. The program passes the real one, and the test passes a small stand-in. A lambda is often enough.', `def answer(member, get_score):
    return "yes" if get_score(member) >= 600 else "ask a person"

def real_score(member):
    raise ConnectionError("no network in this app")

assert answer("Hana Suzuki", lambda member: 720) == "yes"
assert answer("Hana Suzuki", lambda member: 599) == "ask a person"
print("Tested without the bureau")

# The real program calls: answer("Hana Suzuki", real_score)`),
    fix('This function asks the clock itself, so its answer changes every day, and no test can stay right. Let the caller pass `today`. The program should print `12` and `0`.\n\nWithout `today`, it should still use the real date.', { start: `from datetime import date

def days_late(due):
    return max((date.today() - due).days, 0)

due = date(2026, 3, 5)
print(days_late(due))
print(days_late(due))`, solution: `from datetime import date

def days_late(due, today=None):
    if today is None:
        today = date.today()
    return max((today - due).days, 0)

due = date(2026, 3, 5)
print(days_late(due, date(2026, 3, 17)))
print(days_late(due, date(2026, 3, 1)))`, hint: 'Add a parameter `today=None`, and replace None by the real date inside. Call it with 17 March for the first line, and with an earlier day for the second.', done: 'The program calls it as before, and a test can choose the day.', probe: { code: `print(days_late(date(2026, 1, 1), date(2026, 1, 1)), days_late(date(2026, 1, 1), today=date(2026, 1, 9)))
print(days_late(date(2999, 1, 1)))`, why: 'We passed other days as `today`, and also left it out. The parameter must be called `today`, and None must become the real date.' }, mistakes: [
      [/today\s*=\s*date\.today\(\)\s*\)/, 'A default value is made **once**, when Python reads the `def`. A program that runs for a week would keep the first day. Use None, and ask for the date inside.', `from datetime import date

def days_late(due, today=date.today()):
    return max((today - due).days, 0)

due = date(2026, 3, 5)
print(days_late(due))
print(days_late(due))`] ] }),
    read('Mock: a stand-in that takes notes', 'Sometimes the question is not what comes back, but what was **sent**. `Mock()` can be called with anything and remembers it.\n\n`return_value` is its answer. `side_effect` is a list of answers, one per call, and an error in it is raised. `assert_called_once_with(...)` fails unless there was exactly one call with these values.', `from unittest.mock import Mock

send = Mock()
send("hana@example.com", "Your loan is paid.")
print(send.call_count)
print(send.call_args.args[0])
send.assert_called_once_with("hana@example.com", "Your loan is paid.")

ask_bureau = Mock(side_effect=[ConnectionError("no answer"), 720])
try:
    ask_bureau("Hana")
except ConnectionError as error:
    print(error)
print(ask_bureau("Hana"))`),
    write('Write `TestClose`. When nothing is left to pay, `send` is called exactly once with the address of the member first. When something is left, it is **not** called.', { files: runner, start: `import unittest
from unittest.mock import Mock
from runner import run

${close}
class TestClose(unittest.TestCase):
    

run(TestClose)`, solution: `import unittest
from unittest.mock import Mock
from runner import run

${close}
class TestClose(unittest.TestCase):
    def test_paid_loan_sends_one_letter(self):
        send = Mock()
        close_loan({"left": 0, "email": "kofi@example.com"}, send)
        send.assert_called_once()
        self.assertEqual(send.call_args.args[0], "kofi@example.com")

    def test_open_loan_sends_nothing(self):
        send = Mock()
        close_loan({"left": 500, "email": "kofi@example.com"}, send)
        send.assert_not_called()

run(TestClose)`, hint: 'Make a new `Mock()` in each test. `assert_called_once()` and `assert_not_called()` check how often. `send.call_args.args[0]` is the first value of the last call.', done: 'No letter left the building, and still you know who would have got one.', probe: { code: broken('close_loan', 'TestClose', ['lambda loan, send: send(loan["email"], "x")', 'lambda loan, send: None', 'lambda loan, send: loan["left"] == 0 and (send(loan["email"], "x"), send(loan["email"], "x"))', 'lambda loan, send: loan["left"] == 0 and send("office@example.com", "x")']), why: 'A wrong version passed your tests, or the right one failed. We tried one that always sends, one that never sends, one that sends twice, and one with the wrong address.' }, mistakes: [
      [/send\.(called_once|not_called)\b/, 'That is not a check. A Mock accepts almost every name, so this line does nothing or fails for another reason. Write `send.assert_called_once()` or `send.assert_not_called()`.', `import unittest
from unittest.mock import Mock
from runner import run

${close}
class TestClose(unittest.TestCase):
    def test_paid(self):
        send = Mock()
        close_loan({"left": 0, "email": "kofi@example.com"}, send)
        send.called_once()
        self.assertEqual(send.called_once, True)

run(TestClose)`],
      [/Mock\(\)\s*\)\s*\n(?![\s\S]*=\s*Mock\(\))/, 'The Mock has no name, so you cannot ask it afterwards. Store it first: `send = Mock()`.', `import unittest
from unittest.mock import Mock
from runner import run

${close}
class TestClose(unittest.TestCase):
    def test_paid(self):
        close_loan({"left": 0, "email": "kofi@example.com"}, Mock())
        send.assert_called_once()

run(TestClose)`] ] }),
    says('The program has a typing mistake: `sned`. What does this print?', `from unittest.mock import Mock

class Mail:
    def send(self, to, text): ...

def tell(mail):
    mail.sned("kofi@example.com", "paid")

loose = Mock()
tell(loose)
print("no complaint")
try:
    tell(Mock(spec=Mail))
except AttributeError:
    print("found it")`, [
      ['no complaint, found it', 'Right. A plain Mock accepts every method, also one that does not exist. With `spec=Mail`, it knows only what a real Mail can do. Use `spec` whenever there is a real class.'],
      ['no complaint', 'With `spec`, the Mock refuses names that `Mail` does not have.'],
      ['found it', 'The plain Mock does not complain. The test would pass, and the real program would stop at the first letter.'] ]),
    read('Replace something inside a module', 'Older code reaches for things itself. `patch` puts a stand-in into a module and takes it out after the `with`.\n\nPatch the name **where it is used**. `office.py` says `from bureau import score`, so it has its own name `score`. The right target is `"office.score"`, not `"bureau.score"`.', `from unittest.mock import patch
import office

with patch("office.score", return_value=720) as fake:
    print(office.answer("Hana Suzuki"))
    print(fake.call_args.args)

try:
    office.answer("Hana Suzuki")
except ConnectionError as error:
    print("Real again:", error)`, { files: office }),
    fix('The stand-in has no effect, and the test still asks the real bureau. Look at the first line of `office.py`, and fix the target. It should print `ask a person`.', { files: office, start: `from unittest.mock import patch
import office

with patch("bureau.score", return_value=480):
    print(office.answer("Luka Novak"))`, solution: `from unittest.mock import patch
import office

with patch("office.score", return_value=480):
    print(office.answer("Luka Novak"))`, hint: 'After `from bureau import score`, which module holds the name that `answer` looks up?', done: 'This is the most common trouble with `patch`. In new code, pass things in, and you need it less often.', must: [{ has: /patch(\.object)?\s*\(/, why: 'The output is right. Use `patch`, so that the real function comes back afterwards.' }], mistakes: [
      [/patch\(\s*["']bureau\.score/, '`office.py` took its own copy of the name when it was imported. Replacing the one in `bureau` changes nothing there. Patch `"office.score"`.', `from unittest.mock import patch
import office

with patch("bureau.score", return_value=100):
    print(office.answer("Luka Novak"))`],
      [/patch\(\s*["']score["']/, '`patch` needs the module and the name, with a dot between them: `"office.score"`.', `from unittest.mock import patch
import office

with patch("score", return_value=480):
    print(office.answer("Luka Novak"))`] ] }),
    write('`ask_twice(ask)` tries a second time after a ConnectionError. Write `TestAskTwice` with a Mock and `side_effect`:\n\nOne failure and then 720 gives 720, after exactly 2 calls. When both fail, the ConnectionError comes out.', { files: runner, start: `import unittest
from unittest.mock import Mock
from runner import run

def ask_twice(ask):
    try:
        return ask()
    except ConnectionError:
        return ask()

class TestAskTwice(unittest.TestCase):
    

run(TestAskTwice)`, solution: `import unittest
from unittest.mock import Mock
from runner import run

def ask_twice(ask):
    try:
        return ask()
    except ConnectionError:
        return ask()

class TestAskTwice(unittest.TestCase):
    def test_second_try_helps(self):
        ask = Mock(side_effect=[ConnectionError(), 720])
        self.assertEqual(ask_twice(ask), 720)
        self.assertEqual(ask.call_count, 2)

    def test_gives_up_after_two(self):
        ask = Mock(side_effect=[ConnectionError(), ConnectionError(), 5])
        with self.assertRaises(ConnectionError):
            ask_twice(ask)

run(TestAskTwice)`, hint: '`Mock(side_effect=[ConnectionError(), 720])` fails once and then answers. For the second test, put two errors into the list, and use `assertRaises`.', done: 'A real network never fails on command. A stand-in does, as often as you like.', probe: { code: `def once(ask):
    return ask()
def silent(ask):
    for _ in range(2):
        try:
            return ask()
        except ConnectionError:
            pass
def zero(ask):
    try:
        return ask()
    except ConnectionError:
        ask()
        return 0
real = ask_twice
${broken('ask_twice', 'TestAskTwice', ['once', 'silent', 'zero', 'lambda ask: 720'])}`, why: 'A wrong version passed your tests, or the right one failed. We tried one that asks only once, one that returns None after two failures, one that returns 0, and one that never asks at all.' }, mistakes: [
      [/return_value\s*=\s*\[/, '`return_value` gives the whole list back as one answer. For one answer per call, use `side_effect`.', `import unittest
from unittest.mock import Mock
from runner import run

def ask_twice(ask):
    try:
        return ask()
    except ConnectionError:
        return ask()

class TestAskTwice(unittest.TestCase):
    def test_second_try_helps(self):
        ask = Mock(return_value=[ConnectionError(), 720])
        self.assertEqual(ask_twice(ask), 720)

run(TestAskTwice)`] ] }) ] },

  { id: 'python-3-21', title: 'Find the slow part', summary: 'Measure first, then change one thing', steps: [
    read('Do not guess, count', 'When a program is slow, people like to improve the part they know best. Usually that is the wrong one.\n\nA **profiler** counts every call. On your computer you start it with `python -m cProfile -s cumulative program.py`, and you also see the time. Here we only print how often each function ran, because times are different on every run.', `import cProfile
import pstats

def rate_for(kind):
    return {"tools": 5, "repair": 6}[kind]

def cost(kind, amount):
    return amount * rate_for(kind) // 100

def report():
    return sum(cost("tools", n) for n in range(1000))

profile = cProfile.Profile()
profile.runcall(report)
for (file, line, name), numbers in pstats.Stats(profile).stats.items():
    if name in ("report", "cost", "rate_for"):
        print(name, numbers[0])`),
    ask('This is a real profile, with the lines that matter. `cumtime` is the time in a function together with everything it calls. The whole program took 0.73 seconds. Where do you begin?', [
      ['`read_rates`: it reads a file 20000 times', 'Right. It takes 0.61 of 0.73 seconds, and one time would be enough. Read the rates once, before the loop.'],
      ['`main`, because its number is the highest', '`main` contains everything else, so its time is always close to the total. Go down until the time stays in one place.'],
      ['`cost`, because it is called 20000 times', 'Its own work, `tottime`, is only 0.013 seconds. The time is spent in what it calls.'] ], { code: `ncalls tottime cumtime function
     1   0.000   0.712 main
 20000   0.013   0.629 cost
 20000   0.010   0.616 rate_for
 20000   0.036   0.606 read_rates
 20000   0.020   0.405 read_text
 20000   0.022   0.101 loads` }),
    fix('Here is that program in small. It should print `1590` and `reads: 1`, but it reads the file again for every loan. Change it so that the file is read once.', { files, start: `import json
from pathlib import Path

reads = 0

def read_rates():
    global reads
    reads += 1
    return json.loads(Path("rates.json").read_text(encoding="utf-8"))

def cost(kind, amount):
    return amount * read_rates()[kind] // 100

loans = [("tools", 9000), ("repair", 4000), ("school", 15000),
         ("repair", 5000)]
print(sum(cost(kind, amount) for kind, amount in loans))
print("reads:", reads)`, solution: `import json
from pathlib import Path

reads = 0

def read_rates():
    global reads
    reads += 1
    return json.loads(Path("rates.json").read_text(encoding="utf-8"))

def cost(kind, amount, rates):
    return amount * rates[kind] // 100

loans = [("tools", 9000), ("repair", 4000), ("school", 15000),
         ("repair", 5000)]
rates = read_rates()
print(sum(cost(kind, amount, rates) for kind, amount in loans))
print("reads:", reads)`, hint: 'Call `read_rates()` once before the sum, and pass the result to `cost`. A `@cache` above `read_rates` would work too.', done: 'Work that gives the same result each time belongs outside the loop. Passing the rates in also makes `cost` a pure function.', must: [{ has: /reads\s*\+=\s*1/, why: 'Keep the counter, it is our proof. Change where `read_rates` is called.' }], mistakes: [
      [/for\s+\w+,\s*\w+\s+in\s+loans[\s\S]*read_rates\(\)|cost\(\s*kind\s*,\s*amount\s*,\s*read_rates\(\)/, 'The call is still inside the loop, so it runs for every loan. Store the result in a variable above the loop.', `import json
from pathlib import Path

reads = 0

def read_rates():
    global reads
    reads += 1
    return json.loads(Path("rates.json").read_text(encoding="utf-8"))

def cost(kind, amount, rates):
    return amount * rates[kind] // 100

loans = [("tools", 9000), ("repair", 4000), ("school", 15000),
         ("repair", 5000)]
print(sum(cost(kind, amount, read_rates()) for kind, amount in loans))
print("reads:", reads)`] ] }),
    read('A list searches, a set knows', '`x in list` compares with one item after the other. In a set or a dictionary, Python works out where the value must be and looks there.\n\nOur numbers count every comparison. With 1000 members and 1000 questions, the list needs a million of them at worst. A search inside a loop is one of the most common reasons for slow programs.', `class Code(int):
    compared = 0
    __hash__ = int.__hash__
    def __eq__(self, other):
        Code.compared += 1
        return int(self) == int(other)

members = [Code(n) for n in range(1000)]

print(-1 in members, Code.compared)

Code.compared = 0
quick = set(members)
print(-1 in quick, Code.compared)`),
    write('`match_up(payments, members)` finds the name for each payment, but it walks through all the members every time.\n\nBuild a dictionary of number to name first. Unknown numbers still give `?`. We will count how often you walk through `members`.', { start: `def match_up(payments, members):
    result = []
    for number, amount in payments:
        name = "?"
        for m in members:
            if m["number"] == number:
                name = m["name"]
        result.append((name, amount))
    return result

members = [{"number": "HS-204", "name": "Hana Suzuki"},
           {"number": "KM-118", "name": "Kofi Mensah"}]
payments = [("KM-118", 900), ("HS-204", 2500), ("XX-999", 50),
            ("KM-118", 1800)]
for line in match_up(payments, members):
    print(line)`, solution: `def match_up(payments, members):
    names = {m["number"]: m["name"] for m in members}
    return [(names.get(number, "?"), amount)
            for number, amount in payments]

members = [{"number": "HS-204", "name": "Hana Suzuki"},
           {"number": "KM-118", "name": "Kofi Mensah"}]
payments = [("KM-118", 900), ("HS-204", 2500), ("XX-999", 50),
            ("KM-118", 1800)]
for line in match_up(payments, members):
    print(line)`, hint: 'First line: `names = {m["number"]: m["name"] for m in members}`. Then `names.get(number, "?")` for each payment.', done: 'With 5000 members and 20000 payments, that is 100 million steps less. The code also got shorter.', probe: { code: `class Counted(list):
    walks = 0
    def __iter__(self):
        Counted.walks += 1
        return super().__iter__()

people = Counted({"number": n, "name": f"N{n}"} for n in range(50))
print(match_up([(n, n) for n in range(48, 53)], people))
print(Counted.walks)`, why: 'We tried 50 members and 5 payments, and counted. You should walk through `members` exactly once, before the loop over the payments.' }, mistakes: [
      [/names\[number\]/, 'For the unknown number XX-999, square brackets stop with a KeyError. Use `.get(number, "?")`.', `def match_up(payments, members):
    names = {m["number"]: m["name"] for m in members}
    return [(names[number], amount) for number, amount in payments]

members = [{"number": "HS-204", "name": "Hana Suzuki"}]
payments = [("XX-999", 50)]
for line in match_up(payments, members):
    print(line)`] ] }),
    ask('One function takes 3 percent of the time. You work for a week and make it twice as fast. How much faster is the program?', [
      ['About 1.5 percent', 'Right. Half of 3 percent is saved, and nobody will notice. That is why you measure first.'],
      ['Twice as fast', 'Only that one part is twice as fast. The other 97 percent take as long as before.'],
      ['50 percent', 'You save half of the 3 percent, not half of everything.'] ]) ] },

  { id: 'python-3-22', title: 'Change code without breaking it', summary: 'A safety net, then small steps', steps: [
    read('First a safety net', 'Piotr Zielinski left Tidewell last year. His functions are long, they work, and nobody dares to touch them.\n\nTo **refactor** means to change the form of code, but not what it does. Before the first change, write down what the old version answers for many inputs, also the strange ones. After every step, compare. `itertools.product` gives all combinations.', `from itertools import product

${nested}
inputs = [{"income": i, "late": l, "amount": a}
          for i, l, a in product([-1, 0, 1, 20000], [0, 2, 3, 9],
                                 [0, 1, 60000, 60001])]
before = [decide(app) for app in inputs]
print(len(before), "answers kept")
print(sorted(set(before)))`),
    ask('While you refactor, you see that members with exactly 3 late payments are refused. You believe the limit should be higher. What do you do?', [
      ['Finish the refactoring with the same behaviour, and change the rule separately', 'Right. If you mix the two, a difference could be your mistake or your improvement, and nobody can tell. Ask Nadia about the rule, then change it with its own test.'],
      ['Repair it right away, since you are already there', 'Then the comparison with the old answers fails, and you no longer know whether you broke something else too.'],
      ['Leave it and tell nobody', 'The refactoring stays clean, but the question is lost. Write it down, and ask.'] ]),
    write('Four levels of `if` are hard to follow. Rewrite `decide` with **early returns**: handle the special cases first and leave. There should be no `else` in it.\n\nThe answers must stay the same for every input.', { start: `${nested}${decideUse}`, solution: `${guards}${decideUse}`, hint: 'Turn the conditions around. Who is refused? Return at once. Who needs a person? Return. What is left is approved.', done: 'Three rules, three places, and each can be read on its own. We compared both versions with 64 applications.', must: [{ has: /^(?![\s\S]*\belse\b)(?![\s\S]*\belif\b)/, why: 'The answers are right. Now write it without `else`: return as soon as a case is decided.' }, { has: /def\s+decide\([^\n]*\n(?![\s\S]*\n {8,}if\b)/, why: 'The answers are right, but there is still an `if` inside another `if`. Return early, so that all of them stand on one level.' }], probe: { code: `from itertools import product
print([decide({"income": i, "late": l, "amount": a}) for i, l, a in product([-1, 0, 1, 20000], [0, 2, 3, 9], [0, 1, 60000, 60001])])`, why: 'We compared it with the old version on 64 applications, and some answers changed. Look at the limits: an income of 0, exactly 3 late payments, and an amount of exactly 3 times the income.' }, mistakes: [
      [/\["late"\]\s*>\s*3/, 'The opposite of `late < 3` is `late >= 3`. With `>`, somebody with exactly 3 late payments is approved.', `def decide(app):
    if app["income"] <= 0:
        return "refused"
    if app["late"] > 3:
        return "refused"
    if app["amount"] > app["income"] * 3:
        return "ask a person"
    return "approved"
${decideUse}`],
      [/if\s+app\["amount"\]\s*>[^\n]*\n\s+return\s+"ask a person"[\s\S]*if\s+app\["(late|income)"\]/, 'The order matters. In the old version, late payments were checked **before** the amount. Now someone with 9 late payments and a large loan gets "ask a person".', `def decide(app):
    if app["amount"] > app["income"] * 3:
        return "ask a person"
    if app["income"] <= 0 or app["late"] >= 3:
        return "refused"
    return "approved"
${decideUse}`] ] }),
    read('Take out one piece at a time', 'Long functions mix three things: reading, working out, and showing. Take each out into a function with a good name.\n\nA good sign for a piece: a block with a comment above it. The comment is already the name. After each piece, run your comparison. Small steps feel slow, but you never have to search for long.', `def report(rows):
    # keep the late ones
    late = []
    for name, days in rows:
        if days > 0:
            late.append((name, days))
    # worst first
    late.sort(key=lambda r: -r[1])
    return [f"{name}: {days}" for name, days in late]

def only_late(rows):
    return [(name, days) for name, days in rows if days > 0]

def new_report(rows):
    worst_first = sorted(only_late(rows), key=lambda r: -r[1])
    return [f"{name}: {days}" for name, days in worst_first]

rows = [("Linh", 0), ("Kofi", 4), ("Ines", 12)]
print(report(rows) == new_report(rows), new_report(rows))`),
    write('Split `show`. `read_rows(text)` returns a list of tuples of name and amount. `totals(rows)` returns a dictionary of name to sum. `lines(totals)` returns a list of texts, highest sum first.\n\nNone of the three prints. The output stays the same.', { start: `def show(text):
    sums = {}
    for line in text.splitlines():
        name, amount = line.split(";")
        sums[name] = sums.get(name, 0) + int(amount)
    for name in sorted(sums, key=lambda n: -sums[n]):
        print(f"{name}: {sums[name]}")

${text}
show(text)`, solution: `def read_rows(text):
    rows = []
    for line in text.splitlines():
        name, amount = line.split(";")
        rows.append((name, int(amount)))
    return rows

def totals(rows):
    sums = {}
    for name, amount in rows:
        sums[name] = sums.get(name, 0) + amount
    return sums

def lines(sums):
    ranked = sorted(sums, key=lambda name: -sums[name])
    return [f"{name}: {sums[name]}" for name in ranked]

${text}
for line in lines(totals(read_rows(text))):
    print(line)`, hint: 'Cut along the data: text to rows, rows to sums, sums to lines. At the end, one line calls all three, and only there is a `print`.', done: 'Now you can test the adding without any text, and read from a file without touching the rest.', probe: { code: `print(read_rows("Ines Duarte;5\\nIngrid Dahl;7"))
print(totals([("A", 1), ("B", 5), ("A", 2)]))
print(lines({"A": 3, "B": 5}), read_rows(""))`, why: 'We called the three functions one by one. Each must **return** its result: a list of tuples with numbers, a dictionary, and a list of texts.' }, mistakes: [
      [/def\s+lines\([^\n]*\n(?:[ \t]+[^\n]*\n)*?[ \t]+print\(/, '`lines` still prints. Let it return a list of texts, and print where you call it.', `def read_rows(text):
    return [(n, int(a)) for n, a in (x.split(";") for x in text.splitlines())]

def totals(rows):
    sums = {}
    for name, amount in rows:
        sums[name] = sums.get(name, 0) + amount
    return sums

def lines(sums):
    for name in sorted(sums, key=lambda name: -sums[name]):
        print(f"{name}: {sums[name]}")

${text}
for line in lines(totals(read_rows(text))):
    print(line)`] ] }),
    fix('The new version is shorter, but the comparison finds differences. It should print `0`. Fix `new_rate`, not the old one.', { start: `def old_rate(years, amount):
    if years >= 5:
        rate = 5
    else:
        rate = 7
    if amount > 50000:
        rate = rate + 1
    return rate

def new_rate(years, amount):
    if amount > 50000:
        return 8
    return 5 if years > 5 else 7

different = [(y, a) for y in range(10) for a in (1, 50000, 50001)
             if old_rate(y, a) != new_rate(y, a)]
print(len(different))`, solution: `def old_rate(years, amount):
    if years >= 5:
        rate = 5
    else:
        rate = 7
    if amount > 50000:
        rate = rate + 1
    return rate

def new_rate(years, amount):
    rate = 5 if years >= 5 else 7
    return rate + 1 if amount > 50000 else rate

different = [(y, a) for y in range(10) for a in (1, 50000, 50001)
             if old_rate(y, a) != new_rate(y, a)]
print(len(different))`, hint: 'Print `different` to see which inputs disagree. There are two separate mistakes: one at exactly 5 years, one for large loans of old members.', done: 'The list of differences pointed straight at both mistakes. Keep such a comparison until the old version is deleted.', must: [{ has: /def\s+old_rate[\s\S]*rate\s*=\s*rate\s*\+\s*1[\s\S]*old_rate\(y/, why: 'Leave the old function and the comparison as they are. The old one says what is right.' }], probe: { code: 'print([new_rate(y, a) for y in (0, 4, 5, 6) for a in (50000, 50001)])', why: 'We called `new_rate` ourselves, and some rates were different from the old ones.' }, mistakes: [
      [/years\s*>\s*5/, 'The old version says `years >= 5`. Somebody with exactly 5 years now pays more.', `def old_rate(years, amount):
    rate = 5 if years >= 5 else 7
    return rate + 1 if amount > 50000 else rate

def new_rate(years, amount):
    rate = 5 if years > 5 else 7
    return rate + 1 if amount > 50000 else rate

different = [(y, a) for y in range(10) for a in (1, 50000, 50001)
             if old_rate(y, a) != new_rate(y, a)]
print(len(different))`],
      [/return\s+8/, 'A large loan costs 1 more than before, not always 8. For old members, 5 becomes 6.', `def old_rate(years, amount):
    rate = 5 if years >= 5 else 7
    return rate + 1 if amount > 50000 else rate

def new_rate(years, amount):
    if amount > 50000:
        return 8
    return 5 if years >= 5 else 7

different = [(y, a) for y in range(10) for a in (1, 50000, 50001)
             if old_rate(y, a) != new_rate(y, a)]
print(len(different))`] ] }) ] },

  { id: 'python-3-project', title: 'Project: the night shift', summary: 'Seven real questions with little help', project: true, steps: [
    read('What happened last night?', 'Every night, a program at Tidewell books the payments and writes a log. Grace Mwangi checks it in the morning, by hand, and has asked you for help.\n\nThe seven questions belong to this one job, but each stands on its own. The hints are short. Look at the file first, and decide which tool from this course fits.', `with open("night.log", encoding="utf-8") as f:
    for line in f:
        print(line.rstrip())`, { files: night }),
    write('Write the generator `events(path)`. For every line about a loan it yields a tuple such as `("T-2041", "paid", 2500)`, with a real number. All other lines are left out.\n\nA log can be huge, so do not load it as a whole.', { files: night, start: `import re

def events(path):
    

for event in events("night.log"):
    print(event)`, solution: py`import re

LINE = re.compile(r"(T-\d+) (paid|late) (\d+)")

def events(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            found = LINE.search(line)
            if found:
                loan, word, number = found.groups()
                yield loan, word, int(number)

for event in events("night.log"):
    print(event)`, hint: 'A pattern with three groups and `search`, because the line begins with the date. Use `yield` inside the `with`.', done: 'From here on, nobody needs to know what the file looks like. All the other questions work with these tuples.', probe: { code: `from pathlib import Path
Path("other.log").write_text("2026-03-18 02:10 INFO T-9 paid 5\\n\\nx\\n2026-03-18 02:10 WARNING T-10001 late 40\\n")
stream = events("other.log")
print(iter(stream) is stream, list(stream))`, why: 'We tried another log with an empty line and with loans such as T-9 and T-10001. `events` must also be a generator, so use `yield`.' }, mistakes: [
      [/\.match\(|\.fullmatch\(/, '`match` starts at the beginning of the line, and there is the date. Use `search`, or put the date into the pattern too.', py`import re

def events(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            found = re.match(r"(T-\d+) (paid|late) (\d+)", line)
            if found:
                yield found[1], found[2], int(found[3])

for event in events("night.log"):
    print(event)`],
      [/yield\s+found\.groups\(\)|yield\s+tuple\(/, 'All groups are text, so the number is `"2500"`. Turn the third one into a number with `int`.', py`import re

def events(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            found = re.search(r"(T-\d+) (paid|late) (\d+)", line)
            if found:
                yield found.groups()

for event in events("night.log"):
    print(event)`] ] }),
    write('Write `book(events, left)`. `left` is a dictionary of loan to money still to pay. The function returns a **new** dictionary after all events.\n\n`paid` takes the amount off, but never below 0. `late` adds a fee of 10 per day. Events for unknown loans change nothing.', { start: `def book(events, left):
    

left = {"T-2041": 9000, "T-2044": 500, "T-2046": 700}
night = [("T-2041", "paid", 2500), ("T-2044", "late", 12),
         ("T-2046", "paid", 800), ("T-2099", "paid", 50)]
print(book(night, left))
print(left["T-2041"])`, solution: `def book(events, left):
    new = dict(left)
    for event in events:
        match event:
            case (loan, "paid", amount) if loan in new:
                new[loan] = max(new[loan] - amount, 0)
            case (loan, "late", days) if loan in new:
                new[loan] += days * 10
    return new

left = {"T-2041": 9000, "T-2044": 500, "T-2046": 700}
night = [("T-2041", "paid", 2500), ("T-2044", "late", 12),
         ("T-2046", "paid", 800), ("T-2099", "paid", 50)]
print(book(night, left))
print(left["T-2041"])`, hint: 'Copy the dictionary first. `match` with a condition fits well, but `if` works too. `max(..., 0)` stops at 0.', done: 'The old balances are still there. If something looks wrong in the morning, the night can be booked again.', probe: { code: `print(book(iter([("A", "paid", 5), ("A", "late", 2), ("A", "paid", 100), ("B", "late", 1), ("X", "late", 3)]), {"A": 10, "B": 0}))
print(book([], {"A": 1}))`, why: 'We tried several events for one loan, unknown loans, and no events at all. We also passed in a generator, which can be read only once.' }, mistakes: [
      [/^(?=[\s\S]*return\s+left\b)(?![\s\S]*(dict\(\s*left|left\.copy|\{\s*\*\*left|copy\(left|\bfor\b[^\n]*\bin\s+left))/, 'The last line should still say 9000. You are changing the dictionary that was passed in. Work with a copy: `new = dict(left)`.', `def book(events, left):
    for loan, word, number in events:
        if loan in left:
            if word == "paid":
                left[loan] = max(left[loan] - number, 0)
            else:
                left[loan] += number * 10
    return left

left = {"T-2041": 9000, "T-2044": 500, "T-2046": 700}
night = [("T-2041", "paid", 2500), ("T-2044", "late", 12),
         ("T-2046", "paid", 800), ("T-2099", "paid", 50)]
print(book(night, left))
print(left["T-2041"])`] ] }),
    fix('Grace wants the average payment of the night: `1600.0`. The program stops with an error instead. Fix `average`. It must work with any generator.\n\nWithout payments, it returns 0.', { start: `def average(amounts):
    total = sum(amounts)
    count = len(list(amounts))
    return total / count

night = [("T-2041", "paid", 2500), ("T-2044", "late", 12),
         ("T-2046", "paid", 800), ("T-2041", "paid", 1500)]
print(average(n for _, word, n in night if word == "paid"))
print(average(n for _, word, n in night if word == "gift"))`, solution: `def average(amounts):
    amounts = list(amounts)
    if not amounts:
        return 0
    return sum(amounts) / len(amounts)

night = [("T-2041", "paid", 2500), ("T-2044", "late", 12),
         ("T-2046", "paid", 800), ("T-2041", "paid", 1500)]
print(average(n for _, word, n in night if word == "paid"))
print(average(n for _, word, n in night if word == "gift"))`, hint: 'After `sum`, the generator is empty. Read it once, and keep what you need.', done: 'For a very large stream, count and add in one loop, so nothing has to be stored.', probe: { code: 'print(average(iter([1, 2])), average([]), average([0, 0]), average([5]))', why: 'We tried a generator, an empty list, and payments of 0. The values may be read only once, and only an empty stream gives 0 without dividing.' }, mistakes: [
      [/if\s+(count\s*==\s*0|not\s+count|total\s*==\s*0|not\s+total)[\s\S]*return\s+0/, 'The error is gone, but the reason is still there: the generator is empty after `sum`, so the count is always 0. Store the values in a list first.', `def average(amounts):
    total = sum(amounts)
    count = len(list(amounts))
    if count == 0:
        return 0
    return total / count

night = [("T-2041", "paid", 2500), ("T-2044", "late", 12),
         ("T-2046", "paid", 800), ("T-2041", "paid", 1500)]
print(average(n for _, word, n in night if word == "paid"))
print(average(n for _, word, n in night if word == "gift"))`] ] }),
    write('The credit bureau sends a bill for every question. Write the decorator `at_most(n)`. The first `n` calls work. Each later call raises a RuntimeError with a message such as `ask_bureau: only 2 calls allowed`, and the function does not run.\n\nThe function keeps its name.', { start: `from functools import wraps

def at_most(n):
    
${calls}`, solution: `from functools import wraps

def at_most(n):
    def decorate(function):
        used = 0
        @wraps(function)
        def wrapper(*args, **kwargs):
            nonlocal used
            if used >= n:
                raise RuntimeError(
                    f"{function.__name__}: only {n} calls allowed")
            used += 1
            return function(*args, **kwargs)
        return wrapper
    return decorate
${calls}`, hint: 'Three layers, and a counter in the middle one, so that each function has its own. Think of `nonlocal`.', done: 'A mistake in a loop can no longer cost a thousand questions.', probe: { code: `ran = []
@at_most(1)
def first(x, extra=0):
    ran.append(x)
    return x + extra
@at_most(1)
def second():
    return "second"
print(first(1, extra=2), second(), first.__name__)
for f in (lambda: first(5), second):
    try:
        f()
    except RuntimeError as error:
        print(error)
print(ran)`, why: 'We decorated two functions, passed arguments by name, looked at `__name__`, and checked that nothing runs after the limit. Each function needs its own counter.' }, mistakes: [
      [/^(?![\s\S]*(nonlocal|\.\w+\s*\+=|\[0\]|count\(|\.append|global))[\s\S]*\+=/, 'Python sees `+=` and thinks the counter belongs to the innermost function. Say `nonlocal` first.', `from functools import wraps

def at_most(n):
    def decorate(function):
        used = 0
        @wraps(function)
        def wrapper(*args, **kwargs):
            used += 1
            return function(*args, **kwargs)
        return wrapper
    return decorate
${calls}`] ] }),
    fix('Each kind of loan has its own fee in percent. The lines should be `450` and `240`, but both calls use the same percentage. Find the reason, and fix it.', { start: `PERCENT = {"tools": 5, "repair": 6, "school": 4}

fees = {}
for kind, percent in PERCENT.items():
    fees[kind] = lambda amount: amount * percent // 100

print(fees["tools"](9000))
print(fees["repair"](4000))`, solution: `PERCENT = {"tools": 5, "repair": 6, "school": 4}

def fee_of(percent):
    return lambda amount: amount * percent // 100

fees = {kind: fee_of(percent) for kind, percent in PERCENT.items()}

print(fees["tools"](9000))
print(fees["repair"](4000))`, hint: 'All three functions look at the same variable `percent`, and they look when they are **called**. What is its value then?', done: 'You also find this one in buttons, menus and timers: everywhere functions are made in a loop.', probe: { code: 'print([fees[k](1000) for k in ("tools", "repair", "school")])', why: 'We called all three functions with 1000. Each needs its own percentage from `PERCENT`.' } }),
    write('Grace wants to rely on `reminder`. Write the class `TestReminder`. We will run it against wrong versions, and each one must be caught.', { files: runner, start: `import unittest
from runner import run

${reminder}
class TestReminder(unittest.TestCase):
    

run(TestReminder)`, solution: `import unittest
from runner import run

${reminder}
class TestReminder(unittest.TestCase):
    def test_table(self):
        cases = [(-2, "nothing"), (0, "nothing"), (1, "letter"),
                 (14, "letter"), (15, "call"), (90, "call")]
        for days, expected in cases:
            with self.subTest(days=days):
                self.assertEqual(reminder(days), expected)

run(TestReminder)`, hint: 'A table of cases. Test both sides of each limit, and think of members who pay early.', done: 'Six cases, and every limit is safe.', probe: { code: broken('reminder', 'TestReminder', ['lambda d: "nothing" if d < 0 else "letter" if d <= 14 else "call"', 'lambda d: "nothing" if d <= 1 else "letter" if d <= 14 else "call"', 'lambda d: "nothing" if d <= 0 else "letter" if d < 14 else "call"', 'lambda d: "nothing" if d <= 0 else "letter" if d <= 15 else "call"', 'lambda d: "nothing" if d == 0 else "letter" if d <= 14 else "call"', 'lambda d: "nothing" if d <= 0 else "letter" if d <= 14 else "call" if d < 60 else "nothing"']), why: 'A wrong version passed your tests, or the right one failed. Test 0, 1, 14 and 15 days, a number below 0 for a payment that came early, and a large number such as 90.' } }),
    write('One bad loan must not stop the night. Write `run_night(loans, work)`. It calls `work(loan)` for each loan and returns a list of the loans that worked.\n\nWhen `work` raises **any** error, log it on the level ERROR, as in `T-2 failed: ConnectionError`, and go on.', { start: `${logging}
def run_night(loans, work):
    
${work}`, solution: `${logging}
def run_night(loans, work):
    done = []
    for loan in loans:
        try:
            work(loan)
        except Exception as error:
            log.error("%s failed: %s", loan, type(error).__name__)
        else:
            done.append(loan)
    return done
${work}`, hint: 'The `try` stands inside the loop. `type(error).__name__` is the name of the error.', done: 'At the outer edge of a program that runs alone, `except Exception` is right, because every failure is written down. Deep inside, it would hide mistakes.', probe: { code: `def other(loan):
    if loan % 2:
        raise [ValueError, ZeroDivisionError, OSError][loan // 2]("x")
print(run_night(range(6), other), run_night([], other))`, why: 'We tried other kinds of errors and an empty list. Every kind of error must be logged, and the loop must go on.' }, mistakes: [
      [/except\s*:/, 'Without a name, `except:` also catches Ctrl+C, so nobody can stop the program. Write `except Exception as error:`.', `${logging}
def run_night(loans, work):
    done = []
    for loan in loans:
        try:
            work(loan)
            done.append(loan)
        except:
            log.error("%s failed", loan)
    return done
${work}`],
      [/except\s+ConnectionError\b/, 'T-4 has another problem, a KeyError, and stops the whole night. Here you want every kind: `except Exception as error:`.', `${logging}
def run_night(loans, work):
    done = []
    for loan in loans:
        try:
            work(loan)
            done.append(loan)
        except ConnectionError as error:
            log.error("%s failed: %s", loan, type(error).__name__)
    return done
${work}`],
      [/print\(\s*f?["'][^\n]*fail/, 'Use the log, not `print`: `log.error("%s failed: %s", ...)`. Then the line has a level, and it goes where all the others go.', `${logging}
def run_night(loans, work):
    done = []
    for loan in loans:
        try:
            work(loan)
            done.append(loan)
        except Exception as error:
            print(f"{loan} failed: {type(error).__name__}")
    return done
${work}`] ] }) ] },
] }
