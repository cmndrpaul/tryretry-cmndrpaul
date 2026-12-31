import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const checks = `def enough_income(app):
    return app["income"] >= 15000

def small_amount(app):
    return app["amount"] <= 60000

def no_late(app):
    return app["late"] == 0
`
const hana = `hana = {"income": 28000, "amount": 75000, "late": 1}
print(failed(hana, [enough_income, small_amount, no_late]))
print(failed(hana, [enough_income]))`
const bureau = `calls = 0

def ask_bureau():
    """Answers only at the third try."""
    global calls
    calls += 1
    if calls < 3:
        raise ConnectionError("no answer")
    return 720
`

export const unit1: Unit = { title: 'Functions that take functions', lessons: [
  { id: 'python-3-1', title: 'Functions are values', summary: 'Store them, pass them, look them up', steps: [
    read('A name without brackets', 'You now work for Tidewell, a savings cooperative. Its members save together and lend each other small amounts. You will write the program that helps to decide about loans.\n\nWith brackets, you **call** a function. Without them, you mean the function **itself**. It is a value like any other: you can give it a second name, put it in a list, or hand it to another function.', `def monthly(amount, months):
    return amount / months

work_out = monthly
print(work_out(24000, 12))
print(work_out.__name__)

for tool in [len, max, sum]:
    print(tool.__name__, tool([3, 8, 4]))`),
    says('What does this print?', `def fee(amount):
    return 200 if amount < 10000 else 0

things = [fee, fee(5000)]
print(things[1], things[0](20000))`, [
      ['200 0', 'Right. `fee(5000)` was called at once, so the list holds its answer, 200. `fee` without brackets is still the function, and it runs when you call it.'],
      ['200 200', '`things[0]` is the function itself. Called with 20000, it works out a new answer, and that is 0.'],
      ['0 200', 'The positions are swapped. `things[1]` is the answer for 5000.'] ]),
    write('Each check is a function that takes an application and returns True or False.\n\nWrite `failed(app, checks)`. It returns a list with the **names** of the checks that returned False, in the order of the list.', { start: `${checks}
def failed(app, checks):
    

${hana}`, solution: `${checks}
def failed(app, checks):
    return [c.__name__ for c in checks if not c(app)]

${hana}`, hint: 'A comprehension over `checks`. Call each one with `app`. The name of a function `c` is `c.__name__`.', done: '`failed` knows nothing about income or amounts. New checks can be added without touching it. This idea carries the whole course.', probe: { code: `def odd(app):
    return app["n"] % 2 == 1

def big(app):
    return app["n"] > 10

print(failed({"n": 4}, [big, odd]), failed({"n": 11}, [odd, big]), failed({}, []))`, why: 'We passed other checks and another application, and the answer was different. Call every function in `checks` with `app`.' }, mistakes: [
      [/if\s+not\s+(\w+)(?![\w(])/, 'Without brackets, this asks whether the function **exists**, and a function always counts as true. Call it: `not c(app)`.', `${checks}
def failed(app, checks):
    return [c.__name__ for c in checks if not c]

${hana}`],
      [/\[\s*(\w+)\s+for\s+\1\s+in\s+checks/, 'That gives the functions themselves, and they print as `<function ...>`. Take their names with `.__name__`.', `${checks}
def failed(app, checks):
    return [c for c in checks if not c(app)]

${hana}`] ] }),
    read('A table instead of a long if', 'Tidewell has different fees for different kinds of loans. A dictionary can hold the function for each kind. This is called a **dispatch table**.\n\nFirst `FEES[kind]` finds the function, then `(amount)` calls it. With `.get` you can name a function for all other kinds.', `def flat(amount):
    return 500

def two_percent(amount):
    return amount * 2 // 100

FEES = {"repair": flat, "tools": two_percent}

print(FEES["tools"](30000))
print(FEES["repair"](30000))
print(FEES.get("travel", flat)(30000))`),
    fix('This stops with a TypeError. Fix the table, so the program prints `600` and then `500`.', { start: `def flat(amount):
    return 500

def two_percent(amount):
    return amount * 2 // 100

FEES = {"repair": flat(8000), "tools": two_percent(30000)}

print(FEES["tools"](30000))
print(FEES["repair"](8000))`, solution: `def flat(amount):
    return 500

def two_percent(amount):
    return amount * 2 // 100

FEES = {"repair": flat, "tools": two_percent}

print(FEES["tools"](30000))
print(FEES["repair"](8000))`, hint: 'The table should hold functions, not their answers.', done: 'The brackets decided too early. In a table, you store the function, and the right moment to call it comes later.', probe: { code: 'print(FEES["tools"](5000), FEES["repair"](1))', why: 'We asked the table for the fee of another amount, and the answer was different. The table must hold the two functions.' }, mistakes: [
      [/FEES\s*=\s*\{[^}]*\(/, 'There are still brackets in the table. `two_percent(30000)` is the number 600, and a number cannot be called.', `def flat(amount):
    return 500

def two_percent(amount):
    return amount * 2 // 100

FEES = {"repair": flat, "tools": two_percent(30000)}

print(FEES["tools"](30000))
print(FEES["repair"](8000))`] ] }),
    write('Replace the long `if` by a table called `RATES`. `rate(kind, amount)` should answer as before for the three kinds.\n\nFor an unknown kind, it now raises a ValueError with the message `Unknown kind: travel`.', { start: `def rate(kind, amount):
    if kind == "repair":
        return 6
    elif kind == "tools":
        return 5 if amount >= 30000 else 7
    elif kind == "school":
        return 4

print(rate("tools", 45000), rate("tools", 9000))
print(rate("repair", 9000), rate("school", 9000))
print(rate("travel", 9000))`, solution: `RATES = {
    "repair": lambda amount: 6,
    "tools": lambda amount: 5 if amount >= 30000 else 7,
    "school": lambda amount: 4,
}

def rate(kind, amount):
    if kind not in RATES:
        raise ValueError(f"Unknown kind: {kind}")
    return RATES[kind](amount)

print(rate("tools", 45000), rate("tools", 9000))
print(rate("repair", 9000), rate("school", 9000))
try:
    rate("travel", 9000)
except ValueError as error:
    print(error)`, hint: 'Every value in the table is a function of `amount`, also those with a fixed rate. In the last lines, catch the ValueError and print it.', done: 'The old version returned None for travel, without a word. Now a new kind is one new line, and a typing mistake is found at once.', must: [{ has: /\bRATES\s*(:[^=\n]+)?=\s*(\{|dict)/, why: 'The output is right. Now put the functions into a dictionary called `RATES`.' }], probe: { code: `print(rate("tools", 30000), rate("tools", 29999), rate("school", 1))
try:
    print(rate("holiday", 1))
except ValueError as e:
    print(e)`, why: 'We tried other amounts and the kind `holiday`. From 30000 on, tools cost 5. An unknown kind raises a ValueError with its name in the message.' }, mistakes: [
      [/^(?![\s\S]*except\s+ValueError)[\s\S]*raise\s+ValueError/, 'The error is raised as it should be. Now catch it in the last lines with `try` and `except ValueError as error`, and print it.', `RATES = {
    "repair": lambda amount: 6,
    "tools": lambda amount: 5 if amount >= 30000 else 7,
    "school": lambda amount: 4,
}

def rate(kind, amount):
    if kind not in RATES:
        raise ValueError(f"Unknown kind: {kind}")
    return RATES[kind](amount)

print(rate("tools", 45000), rate("tools", 9000))
print(rate("repair", 9000), rate("school", 9000))
print(rate("travel", 9000))`] ] }) ] },

  { id: 'python-3-2', title: 'Closures', summary: 'Functions that remember, and a loop trap', steps: [
    read('A function that makes functions', 'A function can build another function inside itself and return it.\n\nThe inner one still knows the values around it, here `limit`, even after the outer one has finished. This is called a **closure**. So one recipe gives you many checks, each with its own limit.', `def at_least(limit):
    def check(income):
        return income >= limit
    return check

normal = at_least(15000)
large = at_least(40000)

print(normal(28000), large(28000))
print(at_least(50)(70))`),
    write('Write `between(low, high)`. It returns a function that takes an amount and says whether it is from `low` to `high`, both included.', { start: `def between(low, high):
    

small = between(1000, 20000)
print(small(1000), small(20000), small(20001))
print(between(5, 7)(4))`, solution: `def between(low, high):
    def check(amount):
        return low <= amount <= high
    return check

small = between(1000, 20000)
print(small(1000), small(20000), small(20001))
print(between(5, 7)(4))`, hint: 'Define a function inside, then return it **without** brackets. Python understands `low <= amount <= high`.', done: '`return lambda amount: low <= amount <= high` would do the same in one line.', probe: { code: 'a, b = between(1, 2), between(8, 9)\nprint(a(1), a(8), b(1), b(9))', why: 'We made two checks and used them side by side. Each must remember its own limits.' }, mistakes: [
      [/return\s+(\w+)\(\s*(amount|low|high)?\s*\)/, 'The brackets call the inner function at once. Return the function itself, without brackets.', `def between(low, high):
    def check(amount):
        return low <= amount <= high
    return check()

small = between(1000, 20000)
print(small(1000), small(20000), small(20001))
print(between(5, 7)(4))`],
      [/low\s*<\s*amount|amount\s*>\s*low|amount\s*<\s*high|high\s*>\s*amount/, 'Both limits are included. Use `<=` on both sides.', `def between(low, high):
    def check(amount):
        return low < amount < high
    return check

small = between(1000, 20000)
print(small(1000), small(20000), small(20001))
print(between(5, 7)(4))`] ] }),
    read('Remember and change', 'The inner function can also **change** what it remembers. An assignment would normally create a new local variable. `nonlocal` says: use the one from the function around me.\n\nHere each counter keeps its own number, and nobody outside can touch it.', `def numbers(prefix):
    last = 100
    def next_number():
        nonlocal last
        last += 1
        return f"{prefix}-{last}"
    return next_number

loan = numbers("L")
member = numbers("M")
print(loan(), loan(), member(), loan())`),
    fix('A pool holds the money for this week. Each call takes some out and returns what is left. But the program stops at the first call. Fix `pool`.', { start: `def pool(total):
    def take(amount):
        total -= amount
        return total
    return take

week = pool(90000)
print(week(25000))
print(week(40000))`, solution: `def pool(total):
    def take(amount):
        nonlocal total
        total -= amount
        return total
    return take

week = pool(90000)
print(week(25000))
print(week(40000))`, hint: '`total -= amount` stores a value, so Python treats `total` as a local variable of `take`. One line at the start of `take` changes that.', done: 'Reading a value from outside needs nothing. Only storing a new one needs `nonlocal`.', probe: { code: 'a, b = pool(100), pool(50)\nprint(a(10), b(10), a(10))', why: 'We used two pools at the same time. Each one needs its own total, so do not use a global variable.' }, mistakes: [
      [/\bglobal\s+total/, '`global` looks for `total` at the top of the file, where there is none. The variable belongs to the function around `take`: write `nonlocal total`.', `def pool(total):
    def take(amount):
        global total
        total -= amount
        return total
    return take

week = pool(90000)
print(week(25000))
print(week(40000))`],
      [/return\s+total\s*-\s*amount/, 'This answers the first call correctly, but nothing is stored, so the second call starts from 90000 again. Use `nonlocal total` and change it.', `def pool(total):
    def take(amount):
        return total - amount
    return take

week = pool(90000)
print(week(25000))
print(week(40000))`],
      [/^(?![\s\S]*nonlocal)/, '`take` assigns to `total`, so Python looks for a local variable with that name, and it has no value yet. Say that you mean the one from the function around it: `nonlocal total`.', `def pool(total):
    def take(amount):
        total = total - amount
        return total
    return take

week = pool(90000)
print(week(25000))
print(week(40000))`] ] }),
    says('A loop makes three functions. What does this print?', `checks = []
for limit in [10000, 20000, 30000]:
    checks.append(lambda amount: amount <= limit)

print([check(15000) for check in checks])`, [
      ['[True, True, True]', 'Right, and surely not what was meant. All three functions share the **variable** `limit`. When they run, the loop is over and `limit` is 30000.'],
      ['[False, True, True]', 'That was the plan. But a closure remembers the variable, not the value it had at that moment. All three look at `limit` after the loop.'],
      ['[False, False, True]', 'All three functions use the same `limit`, so they must give the same answer.'] ]),
    read('Two ways out of the loop trap', 'The functions look up `limit` when they **run**, and by then the loop has moved on.\n\nThe clean cure is a function that makes the check: each call has its own `limit`. The short cure is a default value, `limit=limit`. Defaults are stored when the function is made. In Intermediate Python that was a trap, here it helps.', `def at_most(limit):
    return lambda amount: amount <= limit

clean = [at_most(n) for n in [10000, 20000, 30000]]
print([check(15000) for check in clean])

short = []
for limit in [10000, 20000, 30000]:
    short.append(lambda amount, limit=limit: amount <= limit)
print([check(15000) for check in short])`),
    fix('Repair loans go up to 20000, tool loans up to 60000. The two lines should be `False` and `True`, but the program accepts a repair loan of 45000. Fix the loop.', { start: `LIMITS = {"repair": 20000, "tools": 60000}

checks = {}
for kind, limit in LIMITS.items():
    checks[kind] = lambda amount: amount <= limit

print(checks["repair"](45000))
print(checks["tools"](45000))`, solution: `LIMITS = {"repair": 20000, "tools": 60000}

def at_most(limit):
    return lambda amount: amount <= limit

checks = {}
for kind, limit in LIMITS.items():
    checks[kind] = at_most(limit)

print(checks["repair"](45000))
print(checks["tools"](45000))`, hint: 'Each function needs its own limit. Make it with a function `at_most(limit)`, or give the lambda a default value.', done: 'No error, only loans that should never have been accepted. Whenever you create functions in a loop, think of this.', probe: { code: 'print(sorted(checks), checks["repair"](20000), checks["repair"](20001), checks["tools"](60001))', why: 'We tried amounts at the limits: 20000 and 20001 for repairs, and 60001 for tools. Each check must use its own limit from `LIMITS`.' }, mistakes: [
      [/=\s*lambda\s+amount\s*:\s*amount\s*<=\s*(limit|LIMITS\[kind\])\s*$/m, 'This function still looks at a variable of the loop when it runs, and by then the loop is over. Give each function its own value.', `LIMITS = {"repair": 20000, "tools": 60000}

checks = {}
for kind in LIMITS:
    checks[kind] = lambda amount: amount <= LIMITS[kind]

print(checks["repair"](45000))
print(checks["tools"](45000))`] ] }) ] },

  { id: 'python-3-3', title: 'Decorators', summary: 'Add something to a function from outside', steps: [
    read('Wrap a function', 'You want a line in the output each time a check runs, without changing the check itself.\n\n`traced` takes a function and returns a new one that prints a line, then calls the old one. The line `@traced` above a function is short for `enough = traced(enough)`. That is all a **decorator** is.\n\n`*args, **kwargs` passes on whatever comes in.', `def traced(func):
    def wrapper(*args, **kwargs):
        print("checking", func.__name__)
        return func(*args, **kwargs)
    return wrapper

@traced
def enough(income, limit=15000):
    return income >= limit

print(enough(28000))
print(enough(28000, limit=40000))`),
    says('When does a decorator run? What does this print?', `def noted(func):
    print("found", func.__name__)
    return func

@noted
def check():
    print("checking")

print("start")
check()`, [
      ['found check, start, checking', 'Right. The decorator runs once, when Python reads the `def`. You will use this to collect rules automatically.'],
      ['start, found check, checking', 'The decorator does not wait for a call. It runs as soon as the function is defined.'],
      ['start, checking', '`@noted` calls `noted(check)` when the function is defined, so its `print` runs too.'] ]),
    fix('With the decorator, the result is gone: the program prints `None`. It should print `working on it` and then `2000.0`.', { start: `def slow_note(func):
    def wrapper(*args, **kwargs):
        print("working on it")
        func(*args, **kwargs)
    return wrapper

@slow_note
def monthly(amount, months):
    return amount / months

print(monthly(24000, 12))`, solution: `def slow_note(func):
    def wrapper(*args, **kwargs):
        print("working on it")
        return func(*args, **kwargs)
    return wrapper

@slow_note
def monthly(amount, months):
    return amount / months

print(monthly(24000, 12))`, hint: '`wrapper` takes the place of `monthly`. What does `wrapper` give back?', done: 'The forgotten `return` in the wrapper is the most common mistake with decorators. The function still works, only its answer is lost.', mistakes: [
      [/return\s+func\s*$/m, 'This returns the function itself, not its answer. Call it: `return func(*args, **kwargs)`.', `def slow_note(func):
    def wrapper(*args, **kwargs):
        print("working on it")
        return func
    return wrapper

@slow_note
def monthly(amount, months):
    return amount / months

print(monthly(24000, 12))`] ] }),
    read('Keep the name', 'After decorating, the name `enough` belongs to the wrapper. So `enough.__name__` says `wrapper`, and its description is gone. That confuses error messages, tests and every tool that looks at names.\n\n`@wraps(func)` from `functools` copies the name and the description over. Always write it.', `from functools import wraps

def plain(func):
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs)
    return wrapper

def polite(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs)
    return wrapper

@plain
def monthly(): ...

@polite
def yearly(): ...

print(monthly.__name__, yearly.__name__)`),
    write('Write the decorator `rounded`. The decorated function returns its result rounded to 2 decimals.\n\nIt must work with any arguments, and the function must keep its name.', { start: `from functools import wraps

def rounded(func):
    

@rounded
def monthly(amount, months, *, fee=0):
    return amount / months + fee

print(monthly(10000, 3))
print(monthly(10000, 3, fee=25))
print(monthly.__name__)`, solution: `from functools import wraps

def rounded(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        return round(func(*args, **kwargs), 2)
    return wrapper

@rounded
def monthly(amount, months, *, fee=0):
    return amount / months + fee

print(monthly(10000, 3))
print(monthly(10000, 3, fee=25))
print(monthly.__name__)`, hint: 'The usual shape: a `wrapper(*args, **kwargs)` with `@wraps(func)` above it. Inside, round what `func` returns.', done: 'This frame of five lines is always the same. Only the middle changes.', probe: { code: `@rounded
def share(a, b, c):
    return a / (b + c)

print(share(1, 2, c=4), share.__name__)`, why: 'We decorated another function with three arguments, one passed by name. Use `*args, **kwargs`, and `@wraps(func)`.' }, mistakes: [
      [/^(?![\s\S]*@(functools\.)?wraps)/, 'The numbers may be right, but the function is now called `wrapper`. Put `@wraps(func)` above `def wrapper`.', `def rounded(func):
    def wrapper(*args, **kwargs):
        return round(func(*args, **kwargs), 2)
    return wrapper

@rounded
def monthly(amount, months, *, fee=0):
    return amount / months + fee

print(monthly(10000, 3))
print(monthly(10000, 3, fee=25))
print(monthly.__name__)`],
      [/def\s+wrapper\(\s*\*args\s*\)/, 'The second call passes `fee` by name. Take named values too: `def wrapper(*args, **kwargs)`.', `from functools import wraps

def rounded(func):
    @wraps(func)
    def wrapper(*args):
        return round(func(*args), 2)
    return wrapper

@rounded
def monthly(amount, months, *, fee=0):
    return amount / months + fee

print(monthly(10000, 3))
print(monthly(10000, 3, fee=25))
print(monthly.__name__)`] ] }),
    write('Write the decorator `timed`. It measures how long each call takes and stores the seconds in `wrapper.seconds`. The result is passed on.\n\n`time.perf_counter()` gives the current reading of a stopwatch. Take it before and after the call.', { start: `import time
from functools import wraps

def timed(func):
    

@timed
def ask_bureau(member):
    time.sleep(2)  # waiting for an answer
    return 720

print(ask_bureau("Hana Suzuki"))
print("Seconds:", round(ask_bureau.seconds))`, solution: `import time
from functools import wraps

def timed(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = func(*args, **kwargs)
        wrapper.seconds = time.perf_counter() - start
        return result
    return wrapper

@timed
def ask_bureau(member):
    time.sleep(2)  # waiting for an answer
    return 720

print(ask_bureau("Hana Suzuki"))
print("Seconds:", round(ask_bureau.seconds))`, hint: 'Store the start, call the function and keep its result, store the difference, return the result. A function can carry values, like an object.', done: 'In this app, `time.sleep` only moves the clock, so you did not have to wait. On your computer it takes the 2 seconds.', probe: { code: `@timed
def wait(n):
    time.sleep(n)
    return n * 10

print(wait(5), round(wait.seconds), wait.__name__)`, why: 'We decorated a function that waits 5 seconds. It must return its result, keep its name, and `seconds` must be the length of the last call.' }, mistakes: [
      [/start\s*-\s*(time\.perf_counter\(\)|end|stop)/, 'The time is negative. Take the start away from the end, not the other way round.', `import time
from functools import wraps

def timed(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = func(*args, **kwargs)
        wrapper.seconds = start - time.perf_counter()
        return result
    return wrapper

@timed
def ask_bureau(member):
    time.sleep(2)
    return 720

print(ask_bureau("Hana Suzuki"))
print("Seconds:", round(ask_bureau.seconds))`],
      [/return\s+func\(\*args,\s*\*\*kwargs\)/, 'After `return`, nothing else runs, so the time is never stored. Keep the result in a variable first, and return it at the end.', `import time
from functools import wraps

def timed(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        return func(*args, **kwargs)
        wrapper.seconds = time.perf_counter() - start
    return wrapper

@timed
def ask_bureau(member):
    time.sleep(2)
    return 720

print(ask_bureau("Hana Suzuki"))
print("Seconds:", round(ask_bureau.seconds))`] ] }) ] },

  { id: 'python-3-4', title: 'Decorators with settings', summary: 'Retry a service, collect rules', steps: [
    read('One more layer', 'In `@limited(0, 100)`, the call `limited(0, 100)` runs first. What it returns is the decorator.\n\nSo there are three layers, from the outside in: the **settings**, the **function**, and the **call**. Each layer returns the next one.', `from functools import wraps

def limited(low, high):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            result = func(*args, **kwargs)
            return max(low, min(high, result))
        return wrapper
    return decorate

@limited(0, 100)
def points(late):
    return 90 - 40 * late

print(points(0), points(1), points(5))`),
    order('Put together a decorator that adds a fee: `@with_fee(200)`.', 'Settings, function, call. Then two returns: the wrapper, and last the decorator.', [
      ['def with_fee(fee):', 'The outer layer takes the settings.'],
      ['    def decorate(func):', 'The next layer takes the function.'],
      ['        def wrapper(amount):', 'The inner layer takes the values of each call.'],
      ['            return func(amount) + fee', 'It calls the function and adds the fee.'],
      ['        return wrapper', '`decorate` gives back the wrapper.'],
      ['    return decorate', '`with_fee(200)` gives back the decorator.'],
      ['print(with_fee(200)(round)(1000.4))', 'Without `@`, you can see the three calls one after the other.'] ]),
    read('Try again, but not forever', 'Tidewell asks a credit bureau for a score. That service sometimes does not answer. Trying again helps, with three rules.\n\nCatch **only** the error that can pass, here ConnectionError. Wait a little longer each time. And when the last try fails, let the error through. Do not return None.', `import time

${bureau}
for attempt in range(1, 4):
    try:
        print("Score:", ask_bureau())
        break
    except ConnectionError:
        print(f"Try {attempt} failed")
        if attempt == 3:
            raise
        time.sleep(attempt)`),
    write('Turn this into a decorator: `retry(times)`. It calls the function up to `times` times. After a ConnectionError it tries again. When the last try fails too, the ConnectionError goes through.\n\nAll other errors go through at once. You can leave out the waiting.', { start: `from functools import wraps

def retry(times):
    

${bureau}
patient = retry(3)(ask_bureau)
print(patient(), calls)

calls = 0
try:
    retry(2)(ask_bureau)()
except ConnectionError as error:
    print("Gave up:", error)`, solution: `from functools import wraps

def retry(times):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except ConnectionError:
                    if attempt == times:
                        raise
        return wrapper
    return decorate

${bureau}
patient = retry(3)(ask_bureau)
print(patient(), calls)

calls = 0
try:
    retry(2)(ask_bureau)()
except ConnectionError as error:
    print("Gave up:", error)`, hint: 'In the wrapper, loop over the attempts. `return func(...)` inside the `try` ends everything after a success. In the `except`, a lone `raise` sends the same error on, but only after the last try.', done: 'A decorator like this stands above most calls to other services. Ready-made packages such as `tenacity` do the same with more settings.', probe: { code: `tries = []

@retry(4)
def shaky(member, *, bad=ValueError):
    tries.append(member)
    raise bad("no")

for kind in (ValueError, ConnectionError):
    try:
        print("result:", shaky("Kofi", bad=kind))
    except Exception as e:
        print(type(e).__name__, len(tries))
print(shaky.__name__)`, why: 'We tried a function that always fails. A ValueError must go through after 1 try, a ConnectionError after 4 tries, and never may the result be None. The name must stay too.' }, mistakes: [
      [/except(\s+Exception)?(\s+as\s+\w+)?\s*:/, 'This repeats after every error, also after a typing mistake in the code. Catch only `ConnectionError`.', `from functools import wraps

def retry(times):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(times):
                try:
                    return func(*args, **kwargs)
                except Exception:
                    pass
        return wrapper
    return decorate

${bureau}
patient = retry(3)(ask_bureau)
print(patient(), calls)

calls = 0
retry(2)(ask_bureau)()
print("Gave up")`],
      [/except\s+ConnectionError[^:]*:\s*\n\s+(pass|continue)\s*\n(?![\s\S]*\braise\b(?!\s+ConnectionError\())/, 'After the last failure, the loop ends and the wrapper returns None. The caller would take that for an answer. On the last try, use `raise`.', `from functools import wraps

def retry(times):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(times):
                try:
                    return func(*args, **kwargs)
                except ConnectionError:
                    pass
        return wrapper
    return decorate

${bureau}
patient = retry(3)(ask_bureau)
print(patient(), calls)

calls = 0
try:
    retry(2)(ask_bureau)()
except ConnectionError as error:
    print("Gave up:", error)`] ] }),
    says('Two decorators on one function. What does this print?', `def plus_fee(func):
    return lambda: func() + 100

def doubled(func):
    return lambda: func() * 2

@plus_fee
@doubled
def amount():
    return 1000

print(amount())`, [
      ['2100', 'Right. The decorator closest to the function wraps it first: `plus_fee(doubled(amount))`. So it is doubled, and then the fee is added.'],
      ['2200', 'That is the other order. The lower decorator is the inner one, so doubling comes first.'],
      ['1000', 'Both decorators change what `amount()` returns.'] ]),
    read('A decorator that only takes notes', 'A decorator does not have to wrap anything. This one writes the function into a list and gives it back unchanged.\n\nSo every rule registers itself where it is written, and nobody can forget to add it to a list further down. Web frameworks and test tools find your functions in the same way.', `RULES = []

def rule(reason):
    def decorate(func):
        RULES.append((reason, func))
        return func
    return decorate

@rule("Income is too low")
def low_income(app):
    return app["income"] < 15000

@rule("Too many late payments")
def often_late(app):
    return app["late"] >= 3

app = {"income": 12000, "late": 4}
print([reason for reason, func in RULES if func(app)])`),
    fix('The list of rules works, but calling `large(...)` directly stops with a TypeError. Fix the decorator. The output should be `1` and then `True`.', { start: `RULES = {}

def rule(name):
    def decorate(func):
        RULES[name] = func
    return decorate

@rule("large loan")
def large(app):
    return app["amount"] > 50000

print(len(RULES))
print(large({"amount": 80000}))`, solution: `RULES = {}

def rule(name):
    def decorate(func):
        RULES[name] = func
        return func
    return decorate

@rule("large loan")
def large(app):
    return app["amount"] > 50000

print(len(RULES))
print(large({"amount": 80000}))`, hint: '`large` becomes whatever `decorate` returns. At the moment, that is nothing.', done: 'Now you can test the rule on its own, and the engine still finds it in the table.', probe: { code: 'print(RULES["large loan"]({"amount": 1}), large.__name__)', why: 'We used the rule from the table, and the answer was different. Store the function, and return it.' }, mistakes: [
      [/return\s+func\s*\(/, 'This calls the rule while it is being defined, and there is no application yet. Return the function itself: `return func`.', `RULES = {}

def rule(name):
    def decorate(func):
        RULES[name] = func
        return func()
    return decorate

@rule("large loan")
def large(app):
    return app["amount"] > 50000

print(len(RULES))
print(large({"amount": 80000}))`] ] }) ] },

  { id: 'python-3-5', title: 'Ready-made function tools', summary: 'cache with its traps, and partial', steps: [
    read('Ask once, remember the answer', 'Each question to the credit bureau costs money. `@cache` from `functools` keeps a table of arguments and answers. The second call with the same arguments does not run the function at all.\n\n`cache_info()` shows how often that helped.', `from functools import cache

@cache
def score(member):
    print("asking the bureau about", member)
    return len(member) * 60

print(score("Hana Suzuki"))
print(score("Hana Suzuki"))
print(score.cache_info().hits)`),
    ask('Which function may have a `@cache`?', [
      ['`monthly(amount, months)`, which divides and rounds', 'Right. It is a pure function: the same input always gives the same answer, and it changes nothing. (It is also so quick that a cache brings little.)'],
      ['`days_late(loan)`, which compares with `date.today()`', 'The answer changes every day, but the cache would repeat the one from the first call. In a program that runs for weeks, the loan never gets later.'],
      ['`save(application)`, which writes a file', 'A second call with the same application would do nothing at all. The file would not be written, and nobody is told.'],
      ['`total(amounts)`, which takes a list', 'The cache needs the arguments as keys, and a list cannot be a key. The call stops with a TypeError.'] ]),
    fix('The rate for tools went down from 7 to 5, but the program still says 7. The cache does not know about the change. Fix `set_rate`.', { start: `from functools import cache

rates = {"tools": 7, "repair": 6}

@cache
def cost(kind, amount):
    return amount * rates[kind] // 100

def set_rate(kind, percent):
    rates[kind] = percent

print(cost("tools", 20000))
set_rate("tools", 5)
print(cost("tools", 20000))`, solution: `from functools import cache

rates = {"tools": 7, "repair": 6}

@cache
def cost(kind, amount):
    return amount * rates[kind] // 100

def set_rate(kind, percent):
    rates[kind] = percent
    cost.cache_clear()

print(cost("tools", 20000))
set_rate("tools", 5)
print(cost("tools", 20000))`, hint: 'A cached function has a method `cache_clear()`, next to `cache_info()`.', done: '`cost` reads `rates`, which is not one of its arguments. That is why the cache could not notice. If you can, pass everything in as an argument.', must: [{ has: /@(functools\.)?(cache|lru_cache)\b/, why: 'The numbers are right, but the cache is gone. Keep it, and empty it when a rate changes.' }], probe: { code: 'set_rate("repair", 1)\nprint(cost("repair", 1000))\nset_rate("repair", 2)\nprint(cost("repair", 1000))', why: 'We changed another rate twice, and the answer was old. Empty the cache inside `set_rate`, after every change.' }, mistakes: [
      [/cost\.cache_clear(?!\s*\()/, 'Without brackets, nothing is called. Write `cost.cache_clear()`.', `from functools import cache

rates = {"tools": 7, "repair": 6}

@cache
def cost(kind, amount):
    return amount * rates[kind] // 100

def set_rate(kind, percent):
    rates[kind] = percent
    cost.cache_clear

print(cost("tools", 20000))
set_rate("tools", 5)
print(cost("tools", 20000))`] ] }),
    says('A cached function returns a list. What does this print?', `from functools import cache

@cache
def documents(kind):
    return ["photo", "payslip"]

mine = documents("tools")
mine.append("quote from the shop")
print(len(documents("tools")))`, [
      ['3', 'Right. The cache hands out the **same** list each time, so your change stays in it for everybody. Return a tuple from cached functions, then nobody can change it.'],
      ['2', 'The function does not run again. The cache gives back the list that you changed.'],
      ['An error, because the list was changed', 'Nothing complains. That is what makes this trap hard to find.'] ]),
    read('Fill in some arguments early', 'Often you have a function with two arguments, but a list of checks needs functions with one. `partial` fills in some arguments now and leaves the rest for later.\n\n`partial(fits, 20000)` is like `lambda amount: fits(20000, amount)`. But it stores the **value** at once, so the loop trap cannot happen.', `from functools import partial

def fits(limit, amount):
    return amount <= limit

small = partial(fits, 20000)
print(small(15000), small(45000))

by_kind = {k: partial(fits, n) for k, n in
           [("repair", 20000), ("tools", 60000)]}
print(by_kind["repair"](45000), by_kind["tools"](45000))
`),
    gap('Make a version of `fee` for members, who always pay 1 percent.', `from functools import partial

def fee(amount, *, percent=2):
    return amount * percent // 100

member_fee = partial(___, ___)
print(fee(30000), member_fee(30000))`, '600 pesos, and 300 for members. The rest of the program can call `member_fee` like any other function.', [
      [['fee', 'The function itself, without brackets.'], ['fee()', 'The brackets call it at once, and then the amount is missing.'], ['"fee"', 'With quotes, this is a text, and a text cannot be called.']],
      [['percent=1', 'It is filled in by name, so the amount can still come first.'], ['1', 'That fills in the first argument, the amount. The next number would then be one too many.'], ['percent==1', 'Two equal signs compare. A named argument needs one.']] ]),
    write('`check(field, limit, app)` says whether a value is within its limit. Build the list `checks` with one `partial` for every pair in `LIMITS`, in the same order.\n\nEach entry then needs only the application.', { start: `from functools import partial

LIMITS = [("amount", 60000), ("late", 2), ("debts", 9000)]

def check(field, limit, app):
    return app[field] <= limit



luka = {"amount": 45000, "late": 3, "debts": 9000}
print([c(luka) for c in checks])`, solution: `from functools import partial

LIMITS = [("amount", 60000), ("late", 2), ("debts", 9000)]

def check(field, limit, app):
    return app[field] <= limit

checks = [partial(check, field, limit) for field, limit in LIMITS]

luka = {"amount": 45000, "late": 3, "debts": 9000}
print([c(luka) for c in checks])`, hint: 'A comprehension over `LIMITS` with two names. `partial(check, field, limit)` leaves only `app` open.', done: 'Data went in, functions came out. In the final project, whole rules are made this way from a text file.', probe: { code: 'print([c({"amount": 60001, "late": 0, "debts": 1}) for c in checks])', why: 'We tried another application, and the answers were different. Every entry must remember its own field and limit.' }, mistakes: [
      [/lambda\s+app\s*:\s*check\(\s*field/, 'All these functions share the variables of the loop. In a comprehension it is the same trap: they all check the last pair. Use `partial(check, field, limit)`.', `LIMITS = [("amount", 60000), ("late", 2), ("debts", 9000)]

def check(field, limit, app):
    return app[field] <= limit

checks = [lambda app: check(field, limit, app) for field, limit in LIMITS]

luka = {"amount": 45000, "late": 3, "debts": 9000}
print([c(luka) for c in checks])`],
      [/partial\(\s*check\(/, 'This calls `check` at once, without an application. Give `partial` the function and its values separately, with commas.', `from functools import partial

LIMITS = [("amount", 60000), ("late", 2), ("debts", 9000)]

def check(field, limit, app):
    return app[field] <= limit

checks = [partial(check(field, limit)) for field, limit in LIMITS]

luka = {"amount": 45000, "late": 3, "debts": 9000}
print([c(luka) for c in checks])`] ] }) ] },
] }
