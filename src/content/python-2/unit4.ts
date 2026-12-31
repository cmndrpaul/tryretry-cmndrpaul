import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const guests = { 'guests.txt': 'Rosa Lim\nOmar Haddad\nChen Wei\n' }
/** As the box office exports it, with three rows that cannot be read. */
const raw = { 'bookings.csv': `day,town,name,seats,price,status
2026-03-05,Naga,Rosa Lim,2,350.00,paid
2026-03-05,Naga,Omar Haddad,4,350.00,paid
2026-03-09,Vigan,Chen Wei,three,300.00,paid
2026-03-09,Vigan,Rosa Lim,1,300.00,cancelled
2026-04-02,Iloilo,Mei Santos,5,400.50,paid
2026-04-02,Iloilo,Omar Haddad,2,400.50,paid
2026-04-31,Iloilo,Ivan Petrov,2,400.50,paid
2026-04-06,Vigan,Lea Cruz,3,,paid
` }
const paid = { 'paid.csv': `day,town,name,seats,price
2026-03-05,Naga,Rosa Lim,2,350.00
2026-04-02,Iloilo,Mei Santos,5,400.50
2026-03-09,Vigan,Chen Wei,3,300.00
2026-04-02,Iloilo,Omar Haddad,2,400.50
2026-03-05,Naga,Omar Haddad,4,350.00
` }
/** Runs the learner's tests against broken versions of the function they test. */
const broken = (name: string, test: string, versions: string[]) => `def caught(version):
    global ${name}
    ${name} = version
    try:
        ${test}()
    except AssertionError:
        return "caught"
    except Exception:
        return "stopped"
    return "missed"
${versions.map((v) => `print(caught(${v}))`).join('\n')}`

export const unit4: Unit = { title: 'When things go wrong', lessons: [
  { id: 'python-2-14', title: 'Reading and catching errors', summary: 'Tracebacks, try, else, finally', steps: [
    read('Read it from the bottom', 'When a program stops, Python prints a **traceback**. The last line says what went wrong. The lines above show the way there: each function that was running, with its line number. The deepest one comes last.\n\nIn this app you see a short explanation instead. Here we print the real thing, as you would see it on your computer.', `import traceback

def average(prices):
    return sum(prices) / len(prices)

def report(shows):
    for town, prices in shows.items():
        print(town, average(prices))

try:
    report({"Naga": [350, 420], "Vigan": []})
except ZeroDivisionError:
    print(traceback.format_exc())`),
    ask('Your program printed `Naga 385.0` and then this. What is the best next step?', [
      ['Check why the list for the next town is empty', 'Right. The bottom says "division by zero", so `len(prices)` was 0. The line above it is correct code. The cause is the data that came in.'],
      ['Delete line 2, because the error is there', 'Line 2 is where it stopped, not where it went wrong. The average is worked out correctly, except for an empty list.'],
      ['Start with line 8, because it is at the top', 'The top line is only where the way began. Read from the bottom up: the last line names the error.'] ], { code: `Traceback (most recent call last):
  File "report.py", line 8, in <module>
    print_report(shows)
  File "report.py", line 6, in print_report
    print(town, average(prices))
  File "report.py", line 2, in average
    return sum(prices) / len(prices)
ZeroDivisionError: division by zero` }),
    read('The whole try', 'You know `try` and `except`. Two more parts can follow.\n\n`else` runs only when **no** error happened. `finally` runs **always**, for example to clean up.\n\nYou can catch several kinds in brackets, and `as error` gives you the message. Keep the `try` part short: only the line that can fail.', `for text in ["350", "free"]:
    try:
        price = int(text)
    except (ValueError, TypeError) as error:
        print("Problem:", error)
    else:
        print("Price is", price)
    finally:
        print("Checked", text)`),
    says('What does this print?', `try:
    seats = int("12")
except ValueError:
    print("A")
else:
    print("B")
finally:
    print("C")`, [
      ['B, C', 'Right. The text is a number, so `except` is skipped, `else` runs, and `finally` runs in any case.'],
      ['B', '`finally` always runs, whether there was an error or not.'],
      ['A, C', '"12" can be turned into a number, so there is no error to catch.'],
      ['C', '`else` belongs to the case without an error, and that is what happened here.'] ]),
    write('Add up all amounts that are whole numbers. Print the total, and on the next line the texts that could not be read, as a list.', { start: `texts = ["480", "n/a", "1250", "", "90"]
`, solution: `texts = ["480", "n/a", "1250", "", "90"]
total = 0
bad = []
for t in texts:
    try:
        total += int(t)
    except ValueError:
        bad.append(t)
print(total)
print(bad)`, hint: 'The `try` goes inside the loop, so one bad text does not end everything. Collect the bad ones in a list.', done: 'You not only skipped the bad values, you also reported them. A total that silently leaves things out is dangerous.', mistakes: [
      [/try:\s*\n\s+for\b/, 'The loop is inside the `try`, so the first bad text ends the whole loop. Put the `try` inside the loop.', `texts = ["480", "n/a", "1250", "", "90"]
total = 0
bad = []
try:
    for t in texts:
        total += int(t)
except ValueError:
    bad.append(t)
print(total)
print(bad)`] ] }),
    read('An except that hides bugs', 'A bare `except:` catches **everything**, also your own typing mistakes. Below, the name `txt` does not exist. That is a NameError, but nobody ever sees it, and every price becomes 0.\n\nAlways name the error you expect. All others should stop the program, so that you find them.', `def read_price(text):
    try:
        return int(txt)
    except:
        return 0

print(read_price("350"))
print(read_price("420"))`),
    fix('Repair this function in two steps. Catch only what you expect, a ValueError. Then Python will show you the real bug. The output should be `350` and `0`.', { start: `def read_price(text):
    try:
        return int(txt)
    except:
        return 0

print(read_price("350"))
print(read_price("free"))`, solution: `def read_price(text):
    try:
        return int(text)
    except ValueError:
        return 0

print(read_price("350"))
print(read_price("free"))`, hint: 'Write `except ValueError:` and run it. The message tells you which name is wrong.', done: 'The error was there all the time. Now your code tells you about it instead of hiding it.', must: [{ has: /except\s+\(?\s*ValueError/, why: 'The prices are right now. Also name the error, `except ValueError:`, or the next typing mistake will hide again.' }], mistakes: [
      [/except\s*:/, 'The bare `except:` still hides the reason. Write `except ValueError:` and run again. Then Python names the problem.', `def read_price(text):
    try:
        return int(txt)
    except:
        return None

print(read_price("350"))
print(read_price("free"))`] ] }),
    write('Write `read_names(path)`. It returns a list of the lines in the file, without line breaks. When there is no such file, it returns an empty list. Catch only the FileNotFoundError.', { files: guests, start: `def read_names(path):
    

print(read_names("guests.txt"))
print(read_names("nobody.txt"))`, solution: `def read_names(path):
    try:
        with open(path, encoding="utf-8") as f:
            return [line.strip() for line in f]
    except FileNotFoundError:
        return []

print(read_names("guests.txt"))
print(read_names("nobody.txt"))`, hint: 'Put the whole `with` inside the `try`. Return the list there, and `[]` in the `except`.', done: 'A missing file is normal on the first day. Every other problem, such as a file you may not read, still shows up.', must: [{ has: /except\s+\(?\s*FileNotFoundError|exists\s*\(/, why: 'It works, but it catches too much. Name the error: `except FileNotFoundError:`.' }], probe: { code: `open("two.txt", "w").write("Ana\\nBen\\n")
print(read_names("two.txt"))`, why: 'We tried another file, and the list was different. Open the `path` that was passed in.' }, mistakes: [
      [/\.readlines\(\)(?![\s\S]*strip)/, 'Each line still ends with `\\n`. Clean it with `.strip()`.', `def read_names(path):
    try:
        with open(path, encoding="utf-8") as f:
            return f.readlines()
    except FileNotFoundError:
        return []

print(read_names("guests.txt"))
print(read_names("nobody.txt"))`] ] }) ] },

  { id: 'python-2-15', title: 'Raising errors', summary: 'Refuse bad values, clearly and early', steps: [
    read('Say no', 'Your own functions can refuse a value. `raise` stops the function at once, and the error travels up to whoever called it, until somebody catches it.\n\nWrite a message that helps: what is wrong, and which value it was.', `def set_price(price):
    if price < 0:
        raise ValueError(f"A price cannot be negative: {price}")
    return price

print(set_price(350))
try:
    set_price(-20)
except ValueError as error:
    print("Refused:", error)`),
    write('Write `check_seats(n)`. It returns `n` when it is from 1 to 10. Otherwise it raises a ValueError with the message `Seats must be 1 to 10, not 12`, with the real number at the end.', { start: `def check_seats(n):
    

for n in [4, 12, 0]:
    try:
        print(check_seats(n))
    except ValueError as error:
        print(error)`, solution: `def check_seats(n):
    if n < 1 or n > 10:
        raise ValueError(f"Seats must be 1 to 10, not {n}")
    return n

for n in [4, 12, 0]:
    try:
        print(check_seats(n))
    except ValueError as error:
        print(error)`, hint: 'Check for the bad case first and raise. After that, only good values are left, and you can return.', done: 'The bad case leaves early, and the rest of the function stays simple. Many professionals write all their checks this way.', probe: { code: `for n in (1, 10, 11, -3):
    try:
        print(check_seats(n))
    except ValueError as e:
        print(e)`, why: 'We tried 1, 10, 11 and -3. The numbers 1 and 10 are allowed, the others are not.' }, mistakes: [
      [/return\s+f?["']Seats/, 'This returns the message as if it were a good answer. Use `raise ValueError(...)`, so that nobody can take it for a number.', `def check_seats(n):
    if n < 1:
        return f"Seats must be 1 to 10"
    if n > 10:
        return f"Seats must be 1 to 10"
    return n

for n in [4, 12, 0]:
    try:
        print(check_seats(n))
    except ValueError as error:
        print(error)`],
      [/raise\s+f?["']/, 'Python can only raise an error, not a text. Put the text into `ValueError(...)`.', `def check_seats(n):
    if n < 1 or n > 10:
        raise f"Seats must be 1 to 10, not {n}"
    return n

for n in [4, 12, 0]:
    try:
        print(check_seats(n))
    except ValueError as error:
        print(error)`] ] }),
    ask('`read_amount("12O.50")` gets a text with the letter O in it. What should it do in a program that adds up money?', [
      ['Raise an error that names the text', 'Right. Whoever called it can show the message and ask again. The mistake is found today, not at the end of the year.'],
      ['Return 0', 'Then the cost disappears from the total without a word. 0 looks like a real amount.'],
      ['Print a warning and return None', 'The next `+` stops with a TypeError about None, far away from the real cause. And nobody reads warnings in a long output.'] ]),
    read('Errors with your own name', 'With `class`, you can name your own kinds of error. The name in the brackets is the more general kind. You will learn more about classes soon, and `pass` means "nothing more to say".\n\n`except TourError` catches both kinds below. Real bugs, such as a NameError, still go through.', `class TourError(Exception):
    pass

class SoldOut(TourError):
    pass

try:
    raise SoldOut("Vigan has no seats left")
except TourError as error:
    print(type(error).__name__, "-", error)`),
    gap('Make an error for wrong dates, and raise it.', `class TourError(Exception):
    pass

class WrongDate(___):
    pass

try:
    ___ WrongDate("The show is in the past")
except TourError as error:
    print(error)`, 'It is a TourError too, so the `except` above it catches it.', [
      [['TourError', 'WrongDate is a special kind of TourError.'], ['Exception', 'It would be a valid error, but `except TourError` would not catch it.'], ['WrongDate', 'A class cannot be built from itself.']],
      [['raise', 'It stops here and sends the error up.'], ['return', '`return` hands back a value. The `except` would never run.'], ['print', 'That only shows the text. No error happens.']] ]),
    write('Write the error class `SoldOut` and the function `book(free, wanted)`. It returns how many seats are left. When there are not enough, it raises SoldOut with the message `Only 3 seats left`.', { start: `class SoldOut(Exception):
    pass

def book(free, wanted):
    

print(book(10, 4))
try:
    book(3, 5)
except SoldOut as error:
    print(error)`, solution: `class SoldOut(Exception):
    pass

def book(free, wanted):
    if wanted > free:
        raise SoldOut(f"Only {free} seats left")
    return free - wanted

print(book(10, 4))
try:
    book(3, 5)
except SoldOut as error:
    print(error)`, hint: 'Compare first. Raise when `wanted` is more than `free`.', done: 'The caller can react to exactly this case, and to nothing else by accident.', probe: { code: `print(book(5, 5))
try:
    print(book(1, 2))
except SoldOut as e:
    print(e)`, why: 'We tried 5 free seats with 5 wanted, which must work and leave 0, and 1 free seat with 2 wanted.' }, mistakes: [
      [/wanted\s*>=\s*free|free\s*<=\s*wanted/, 'When exactly as many are free as wanted, the booking is fine. Use `>`.', `class SoldOut(Exception):
    pass

def book(free, wanted):
    if wanted >= free:
        raise SoldOut("Only {free} seats left")
    return free - wanted

print(book(10, 4))
try:
    book(3, 5)
except SoldOut as error:
    print(error)`] ] }),
    read('Translate, but keep the cause', 'Deep inside, Python may say `invalid literal for int()`. That does not help a person at the box office. Catch it, and raise your own error with a clear message.\n\n`from error` keeps the first error, so a traceback shows both. That helps whoever has to repair it.', `class BookingError(Exception):
    pass

def seats(text):
    try:
        return int(text)
    except ValueError as error:
        raise BookingError(f"'{text}' is not a number of seats") from error

try:
    seats("three")
except BookingError as error:
    print(error)
    print("Cause:", error.__cause__)`),
    fix('One bad amount becomes 0, and Tomas gets a total that is too low without knowing it. Let `read_amount` raise the error, so the program prints `Please check: twelve`.', { start: `def read_amount(text):
    try:
        return int(text)
    except ValueError:
        return 0

try:
    total = sum(read_amount(t) for t in ["480", "twelve", "90"])
    print("Total:", total)
except ValueError as error:
    print(error)`, solution: `def read_amount(text):
    try:
        return int(text)
    except ValueError as error:
        raise ValueError(f"Please check: {text}") from error

try:
    total = sum(read_amount(t) for t in ["480", "twelve", "90"])
    print("Total:", total)
except ValueError as error:
    print(error)`, hint: 'Replace `return 0` by a `raise` with the message. The code at the bottom already catches it.', done: 'No total is better than a wrong total. Now the person sees which text to correct.', probe: { code: `print(read_amount("90"))
try:
    print(read_amount("9O"))
except ValueError as e:
    print(e)`, why: 'We called `read_amount` ourselves. Good texts must still become numbers, and a bad one must raise an error with that text in the message.' }, mistakes: [
      [/except\s+ValueError[^:]*:\s*\n\s+print\(/, 'The function prints the message and then goes on with None. Use `raise`, so that the adding stops.', `def read_amount(text):
    try:
        return int(text)
    except ValueError:
        print(f"Please check: {text}")

try:
    total = sum(read_amount(t) for t in ["480", "twelve", "90"])
    print("Total:", total)
except TypeError as error:
    print(error)`] ] }) ] },

  { id: 'python-2-16', title: 'Tests', summary: 'Let the computer check your work', steps: [
    read('A check that you can repeat', '`assert` says: this must be true. If it is, nothing happens. If not, the program stops with an AssertionError. The text after the comma is shown then.\n\nPut several into a function whose name starts with `test_`. Run it after every change, and you know at once if something broke.', `def group_price(seats):
    price = 300 if seats >= 10 else 350
    return seats * price

def test_group_price():
    assert group_price(1) == 350
    assert group_price(20) == 6000, "groups pay 300 each"

test_group_price()
print("All tests passed")`),
    ask('The program prints only `All tests passed`. What do you know now?', [
      ['The function is right for the values you tested', 'Right, and only for those. That is why it matters which values you choose.'],
      ['The function has no bugs', 'A test speaks only about its own values. A mistake with 9 or 10 seats could still be there.'],
      ['The tests did not run', 'They ran. A true `assert` says nothing, and the last line was reached.'] ]),
    read('Test at the edges', 'Most bugs sit at the limits: exactly 10, one less, zero, an empty list, a missing value.\n\nFor the rule "10 or more pay less", test 9 **and** 10. For a function that takes a list, test an empty one.\n\nWork out the expected value by hand. If you copy it from the output, you only prove that the program does what it does.', `def average(prices):
    if not prices:
        return 0
    return sum(prices) / len(prices)

assert average([350, 420]) == 385
assert average([300]) == 300
assert average([]) == 0
print("Fine")`),
    write('Write `test_fee()` with at least 3 asserts.\n\nThe rule: a booking of **500 pesos or more** has no fee, every other booking has a fee of 20. We will run your test against versions of `fee` that are wrong. It must catch all of them.', { start: `def fee(total):
    return 0 if total >= 500 else 20

def test_fee():
    

test_fee()
print("All tests passed")`, solution: `def fee(total):
    return 0 if total >= 500 else 20

def test_fee():
    assert fee(500) == 0
    assert fee(499) == 20
    assert fee(1200) == 0
    assert fee(0) == 20

test_fee()
print("All tests passed")`, hint: 'Where does the rule change? Test the last value on one side and the first value on the other side.', done: 'Your tests caught a wrong limit, a missing fee and a wrong amount. That is what a good test is for.', must: [{ has: /assert\b/, why: 'The tests are missing. Write lines such as `assert fee(...) == ...` inside `test_fee`.' }], probe: { code: broken('fee', 'test_fee', ['lambda total: 0', 'lambda total: 20', 'lambda total: 0 if total > 500 else 20', 'lambda total: 0 if total >= 499 else 20', 'lambda total: 0 if total >= 500 else 25', 'lambda total: 0 if total == 500 else 20']), why: 'At least one wrong version passed your tests. Test exactly 500, then 499, and also a large total. Compare with the exact fee.' }, mistakes: [
      [/assert\s+fee\([^)]*\)\s*=\s*\d/, 'A single `=` stores a value. An assert compares, so use `==`.', `def fee(total):
    return 0 if total >= 500 else 20

def test_fee():
    assert fee(500) = 0

test_fee()
print("All tests passed")`] ] }),
    ask('A guest reports a wrong price. What is a good way to repair it?', [
      ['Write a test that fails because of it, then fix the code', 'Right. The failing test proves that you found the bug. Once it passes, it guards against the same bug for good.'],
      ['Fix the code and try it once by hand', 'It may work today. But in three months, somebody changes the function again, and nobody remembers this case.'],
      ['Change the test until it passes', 'Then the test says what the code does, not what it should do. The guest still pays the wrong price.'] ]),
    fix('The test fails, and the test is right: with 0 guests, the average should be 0. Fix the **function**, so the program prints `Fine`.', { start: `def average(guests):
    return sum(guests) / len(guests)

def test_average():
    assert average([150, 90]) == 120
    assert average([]) == 0

test_average()
print("Fine")`, solution: `def average(guests):
    if not guests:
        return 0
    return sum(guests) / len(guests)

def test_average():
    assert average([150, 90]) == 120
    assert average([]) == 0

test_average()
print("Fine")`, hint: 'An empty list counts as false. Return early for that case.', done: 'Red, then green: first the test fails, then your change makes it pass.', must: [{ has: /assert\s+average\(\s*\[\s*\]\s*\)/, why: 'Keep the test for the empty list. It found a real problem.' }], probe: { code: 'print(average([]), float(average([10, 20])), float(average([7])))', why: 'We tried `average` with other lists. It must still work out the average for lists that are not empty.' }, mistakes: [
      [/guests\s*==\s*0/, '`guests` is a list, so it is never equal to 0. Ask `if not guests:` or `if len(guests) == 0:`.', `def average(guests):
    if guests == 0:
        return 0
    return sum(guests) / len(guests)

def test_average():
    assert average([150, 90]) == 120
    assert average([]) == 0

test_average()
print("Fine")`] ] }),
    read('Test that it refuses', 'A function that should refuse bad values needs a test for that too. If no error comes, the `else` part makes the test fail.\n\nBig projects use **pytest**, a tool that finds and runs all functions called `test_...`. The asserts look the same.\n\nUse `assert` for tests only. To check what people type, use `raise`: Python can be started with asserts switched off.', `def set_price(price):
    if price < 0:
        raise ValueError("negative")
    return price

def test_refuses_negative():
    try:
        set_price(-1)
    except ValueError:
        pass
    else:
        assert False, "-1 was accepted"

test_refuses_negative()
print("Fine")`),
    write('Write `test_seats()` for `seats(text)`. It should check that `"4"` gives 4, and that both `"0"` and `"four"` raise a ValueError. We will try it with wrong versions of `seats`.', { start: `def seats(text):
    n = int(text)
    if n < 1:
        raise ValueError("at least 1 seat")
    return n

def test_seats():
    

test_seats()
print("All tests passed")`, solution: `def seats(text):
    n = int(text)
    if n < 1:
        raise ValueError("at least 1 seat")
    return n

def test_seats():
    assert seats("4") == 4
    for bad in ["0", "four"]:
        try:
            seats(bad)
        except ValueError:
            pass
        else:
            assert False, f"{bad} was accepted"

test_seats()
print("All tests passed")`, hint: 'One plain assert for "4". Then loop over the two bad texts, with try, except and else like in the example.', done: 'Good values go in, bad values stay out, and both are proven.', must: [{ has: /assert\b/, why: 'Your test needs at least one `assert`.' }], probe: { code: broken('seats', 'test_seats', ['lambda t: int(t)', 'lambda t: 4 if t == "4" else 0', 'lambda t: int(t) + 1 if int(t) > 0 else int("x")', 'lambda t: 4 if t == "0" else int(t)']), why: 'A wrong version passed your tests. Check three things: "4" gives 4, "0" is refused, and "four" is refused. For the refusals, you need an `else` that fails.' }, mistakes: [
      [/assert\s+seats\(\s*["'](0|four)["']\s*\)/, 'This call raises an error, so the assert never gets a value to compare. Use try, except and else.', `def seats(text):
    n = int(text)
    if n < 1:
        raise ValueError("at least 1 seat")
    return n

def test_seats():
    assert seats("4") == 4
    assert seats("0") == ValueError

test_seats()
print("All tests passed")`] ] }) ] },

  { id: 'python-2-project', title: 'Project: the box office', summary: 'Seven real questions with little help', project: true, steps: [
    read('A folder full of bookings', 'The tour is over, and Priya from the box office sends you the export of all bookings. It is a normal file from real life: some rows cannot be read, and one booking was cancelled.\n\nEach question is on its own, and the hints are short. Look at the file first, then decide what you need.', `import csv

with open("bookings.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))

print(len(rows), "rows")
print(rows[0])`, { files: raw }),
    write('Who came? Print a sorted list of the **different** people with the status `paid`. Use `bookings.csv`.', { files: raw, start: 'import csv\n\n', solution: `import csv

with open("bookings.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
people = {row["name"] for row in rows if row["status"] == "paid"}
print(sorted(people))`, hint: 'A set removes doubles.', done: 'Six people. Omar has two paid bookings and appears once.', must: [{ has: /reader\s*\(/i, why: 'The list is right, but it must come from the file.' }], mistakes: [
      [/sorted\(\s*\[/, 'Omar Haddad has two bookings, so his name is there twice. Build a set.', `import csv
with open("bookings.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
print(sorted([r["name"] for r in rows if r["status"] == "paid"]))`] ] }),
    write('Which rows cannot be read? A good row has a real date in `day`, a whole number in `seats` and an amount in `price`.\n\nPrint the bad ones like `Line 4: Chen Wei`. The header is line 1 of the file, so the first booking is line 2.', { files: raw, start: `import csv
from datetime import date
from decimal import Decimal, InvalidOperation

`, solution: `import csv
from datetime import date
from decimal import Decimal, InvalidOperation

with open("bookings.csv", encoding="utf-8", newline="") as f:
    for number, row in enumerate(csv.DictReader(f), start=2):
        try:
            date.fromisoformat(row["day"])
            int(row["seats"])
            Decimal(row["price"])
        except (ValueError, InvalidOperation):
            print(f"Line {number}: {row['name']}")`, hint: 'Try all three conversions for each row. `Decimal` raises InvalidOperation, the other two raise ValueError.', done: '"three" seats, a 31st of April, and an empty price. You let the real conversions decide, so nothing slips through.', must: [{ has: /reader\s*\(/i, why: 'The lines are right, but they must come from the file.' }], mistakes: [
      [/enumerate\([^\n]*start\s*=\s*1\s*\)|enumerate\((?![^\n]*start)(?![^\n]*,\s*2\s*\))/, 'The line numbers are off. The header is line 1, so count with `start=2`.', `import csv
from datetime import date
from decimal import Decimal, InvalidOperation
with open("bookings.csv", encoding="utf-8", newline="") as f:
    for number, row in enumerate(csv.DictReader(f), start=1):
        try:
            date.fromisoformat(row["day"]); int(row["seats"]); Decimal(row["price"])
        except (ValueError, InvalidOperation):
            print(f"Line {number}: {row['name']}")`],
      [/^(?![\s\S]*except[^\n]*InvalidOperation)[\s\S]*except\s+\(?\s*ValueError/, 'The empty price of Lea Cruz raises InvalidOperation, and that is not a ValueError. Catch both kinds, in brackets.', `import csv
from datetime import date
from decimal import Decimal
with open("bookings.csv", encoding="utf-8", newline="") as f:
    for number, row in enumerate(csv.DictReader(f), start=2):
        try:
            date.fromisoformat(row["day"]); int(row["seats"]); Decimal(row["price"])
        except ValueError:
            print(f"Line {number}: {row['name']}")`] ] }),
    write('Priya corrected the rows and sent `paid.csv`. How much did each town bring in? Print one line per town, the highest income first, like `Iloilo: 2,803.50`. Keep the money exact.', { files: paid, solution: `import csv
from collections import defaultdict
from decimal import Decimal

income = defaultdict(Decimal)
with open("paid.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        income[row["town"]] += int(row["seats"]) * Decimal(row["price"])

for town, money in sorted(income.items(), key=lambda pair: -pair[1]):
    print(f"{town}: {money:,.2f}")`, hint: '`defaultdict(Decimal)` starts every town at 0. Afterwards, use `sorted` with a key.', done: 'Read, group, sort, format. You did in ten lines what takes an hour by hand.', must: [{ has: /reader\s*\(/i, why: 'The numbers are right, but they must come from the file.' }, { has: /\bDecimal\b/, why: 'The output is right for this file. Use `Decimal` for the price, so the centavos stay exact with more rows.' }], mistakes: [
      [/for[^\n]+in\s+\w+\.items\(\)\s*:/, 'The towns are in the order of the file. Sort the pairs by their money, highest first.', `import csv
from collections import defaultdict
from decimal import Decimal
income = defaultdict(Decimal)
with open("paid.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        income[row["town"]] += int(row["seats"]) * Decimal(row["price"])
for town, money in income.items():
    print(f"{town}: {money:,.2f}")`],
      [/\+=\s*(Decimal|float)\(\s*row\[["']price["']\]\s*\)\s*$/m, 'That adds the price of one seat per booking. Multiply by the number of seats.', `import csv
from collections import defaultdict
from decimal import Decimal
income = defaultdict(Decimal)
with open("paid.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        income[row["town"]] += Decimal(row["price"])
for town, money in sorted(income.items(), key=lambda p: p[1], reverse=True):
    print(f"{town}: {money:,.2f}")`] ] }),
    fix('This compares the prices with a version that is 50 pesos cheaper. The first line should print `[350, 300]`, but both lines are the same.\n\nThere is no error message. Find out why, and fix `cheaper`.', { start: `stops = [{"town": "Naga", "price": 350}, {"town": "Vigan", "price": 300}]

def cheaper(stops):
    result = stops.copy()
    for stop in result:
        stop["price"] -= 50
    return result

plan = cheaper(stops)
print([s["price"] for s in stops])
print([s["price"] for s in plan])`, solution: `stops = [{"town": "Naga", "price": 350}, {"town": "Vigan", "price": 300}]

def cheaper(stops):
    result = [stop.copy() for stop in stops]
    for stop in result:
        stop["price"] -= 50
    return result

plan = cheaper(stops)
print([s["price"] for s in stops])
print([s["price"] for s in plan])`, hint: 'The list was copied. What about the dictionaries inside it?', done: 'One level deeper than the usual copy. `copy.deepcopy(stops)` would also have worked.', probe: { code: 'x = [{"town": "Cebu", "price": 100}]\ny = cheaper(x)\nprint(x, y)', why: 'We tried another list. `cheaper` must return new dictionaries with all their values, and leave the old ones alone.' }, mistakes: [
      [/stops\.copy\(\)|list\(\s*stops\s*\)|\[:\]/, 'This copies only the outer list. The dictionaries inside are still shared, and those are what the loop changes. Copy each one.', `stops = [{"town": "Naga", "price": 350}, {"town": "Vigan", "price": 300}]

def cheaper(stops):
    result = list(stops)
    for stop in result:
        stop["price"] -= 50
    return result

plan = cheaper(stops)
print([s["price"] for s in stops])
print([s["price"] for s in plan])`] ] }),
    write('Write `seat_count(text)`. It returns a whole number from 1 to 10.\n\nFor anything else it raises a `BookingError` with the message `Not a valid number of seats: 12`, with the text that was given.', { start: `class BookingError(Exception):
    pass

def seat_count(text):
    

for text in ["4", " 7 ", "12", "two", "0"]:
    try:
        print(seat_count(text))
    except BookingError as error:
        print(error)`, solution: `class BookingError(Exception):
    pass

def seat_count(text):
    message = f"Not a valid number of seats: {text}"
    try:
        n = int(text)
    except ValueError as error:
        raise BookingError(message) from error
    if n < 1 or n > 10:
        raise BookingError(message)
    return n

for text in ["4", " 7 ", "12", "two", "0"]:
    try:
        print(seat_count(text))
    except BookingError as error:
        print(error)`, hint: 'There are two ways to be wrong: the text is no number, or the number is out of range.', done: 'Whatever a person types, there are only two results: a good number or a clear message.', probe: { code: `for text in ("1", "10", "11", "", "2.5"):
    try:
        print(seat_count(text))
    except BookingError as e:
        print(e)`, why: 'We tried 1, 10, 11, an empty text and 2.5. Only 1 and 10 are valid, and all others must raise a BookingError.' }, mistakes: [
      [/^(?![\s\S]*except\s+\(?\s*(ValueError|Exception))/, '`int("two")` raises a ValueError, and nobody catches it. Catch it inside `seat_count`, and raise a BookingError instead.', `class BookingError(Exception):
    pass

def seat_count(text):
    n = int(text)
    if n < 1 or n > 10:
        raise BookingError(f"Not a valid number of seats: {text}")
    return n

for text in ["4", " 7 ", "12", "two", "0"]:
    try:
        print(seat_count(text))
    except BookingError as error:
        print(error)`] ] }),
    write('Write `test_refund()` for this rule: who cancels **7 or more days** before the show gets the full price back. From 1 to 6 days before, it is half. On the day itself, it is 0.\n\nWe will run your test against wrong versions.', { start: `def refund(price, days):
    if days >= 7:
        return price
    if days >= 1:
        return price / 2
    return 0

def test_refund():
    

test_refund()
print("All tests passed")`, solution: `def refund(price, days):
    if days >= 7:
        return price
    if days >= 1:
        return price / 2
    return 0

def test_refund():
    assert refund(400, 30) == 400
    assert refund(400, 7) == 400
    assert refund(400, 6) == 200
    assert refund(400, 1) == 200
    assert refund(400, 0) == 0

test_refund()
print("All tests passed")`, hint: 'The rule has two limits. Each needs a test on both sides.', done: 'Both limits are guarded from both sides. Now anyone can change this function without fear.', must: [{ has: /assert\b/, why: 'The tests are missing. Write asserts inside `test_refund`.' }], probe: { code: broken('refund', 'test_refund', ['lambda p, d: p if d > 7 else p / 2 if d >= 1 else 0', 'lambda p, d: p if d >= 6 else p / 2 if d >= 1 else 0', 'lambda p, d: p if d >= 7 else p / 2 if d > 1 else 0', 'lambda p, d: p if d >= 7 else p / 2', 'lambda p, d: p if d >= 7 else p / 3 if d >= 1 else 0']), why: 'A wrong version passed your tests. Test 7, 6, 1 and 0 days, and compare with the exact amount.' }, mistakes: [
      [/assert\s+refund\([^)]*\)\s*=\s*\d/, 'A single `=` stores a value. An assert compares, so use `==`.', `def refund(price, days):
    return price

def test_refund():
    assert refund(400, 7) = 400

test_refund()
print("All tests passed")`] ] }),
    write('Last one. Save the income per **month** from `paid.csv` to `months.json`, with the month as key (`2026-03`) and the money as text with 2 decimals.\n\nThe earliest month comes first. Use `indent=2` and print the content of the file.', { files: paid, solution: `import csv
import json
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

months = defaultdict(Decimal)
with open("paid.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        months[row["day"][:7]] += int(row["seats"]) * Decimal(row["price"])

data = {month: f"{months[month]:.2f}" for month in sorted(months)}
file = Path("months.json")
file.write_text(json.dumps(data, indent=2), encoding="utf-8")
print(file.read_text(encoding="utf-8"))`, hint: 'The first 7 characters of the day are the month: `row["day"][:7]`. Turn the money into text before saving.', done: 'CSV in, JSON out, dates and money handled with care. That is a complete data job, and you did it alone.', must: [{ has: /reader\s*\(/i, why: 'The output is right, but the numbers must come from the file.' }], probe: { code: 'import json\nprint(json.loads(open("months.json", encoding="utf-8").read()))', why: 'We opened `months.json` after your program, and its content was different.' }, mistakes: [
      [/dumps?\(\s*months\b/, 'A Decimal cannot be saved as JSON. Build a dictionary with texts first, such as `f"{money:.2f}"`.', `import csv, json
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
months = defaultdict(Decimal)
with open("paid.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        months[row["day"][:7]] += int(row["seats"]) * Decimal(row["price"])
Path("months.json").write_text(json.dumps(months, indent=2), encoding="utf-8")
print(Path("months.json").read_text(encoding="utf-8"))`],
      [/^(?![\s\S]*indent)/, 'The data is there, but on one line. Add `indent=2` to `json.dumps`.', `import csv, json
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
months = defaultdict(Decimal)
with open("paid.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        months[row["day"][:7]] += int(row["seats"]) * Decimal(row["price"])
data = {m: str(v) for m, v in months.items()}
Path("months.json").write_text(json.dumps(data), encoding="utf-8")
print(Path("months.json").read_text(encoding="utf-8"))`] ] }) ] },
] }
