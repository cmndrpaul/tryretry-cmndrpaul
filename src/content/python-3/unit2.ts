import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

/** Code with backslashes in it, as the learner sees them. */
const py = String.raw
const march = { 'march.txt': `Linh Pham;2500
Kofi Mensah;1800
Linh Pham;2500
Ingrid Dahl;4000
Kofi Mensah;900
` }
const quarter = { 'jan.txt': `Linh Pham;2500
Ingrid Dahl;4000
`, 'feb.txt': `Linh Pham;2500
Kofi Mensah;1800
Ingrid Dahl;4000
` }
const book = `class AllOrNothing:
    def __init__(self, book):
        self.book = book
`
const move = `
book = {"savings": 90000, "loans": 40000}
try:
    with AllOrNothing(book):
        book["savings"] -= 25000
        book["lones"] += 25000
except KeyError as error:
    print("Problem:", error)
print(book)`
const notes = `notes = """2026-03-05 Linh Pham paid 2,500.00
2026-03-06 office closed early
2026-03-09 Kofi Mensah paid 900.00"""
`

export const unit2: Unit = { title: 'Data that flows', lessons: [
  { id: 'python-3-6', title: 'Generators', summary: 'Values one at a time, only when asked', steps: [
    read('What a for loop really does', 'A `for` loop asks its object for an **iterator** and then calls `next()` on it, again and again. When nothing is left, `next()` raises StopIteration, and the loop ends.\n\nYou can do the same by hand. Lists, files, dictionaries, `zip` and `range` all follow this one agreement. So everything that can loop works with all of them.', `amounts = [2500, 1800]

steps = iter(amounts)
print(next(steps))
print(next(steps))
try:
    print(next(steps))
except StopIteration:
    print("nothing left")`),
    read('yield: hand out a value, then wait', 'A function with `yield` is a **generator**. Calling it runs nothing yet. It gives you an iterator.\n\nEach `next()` runs the code up to the next `yield`, hands out that value and pauses there. All variables stay as they are. The loop then asks for more, and the function goes on after the `yield`.', `def plan(amount, payment):
    month = 1
    while amount > 0:
        paid = min(payment, amount)
        amount -= paid
        yield month, paid, amount
        month += 1

for month, paid, left in plan(5000, 2000):
    print(f"Month {month}: {paid} paid, {left} left")`),
    says('What does this print?', `def numbers():
    print("awake")
    yield 1
    print("again")
    yield 2

n = numbers()
print("made")
print(next(n))`, [
      ['made, awake, 1', 'Right. The call `numbers()` ran nothing. The first `next` ran the function up to the first `yield`, and there it still waits.'],
      ['awake, made, 1', 'Calling a generator function does not start it. It starts with the first `next`.'],
      ['made, awake, 1, again', '"again" comes after the first `yield`. Nobody asked for a second value, so that line never ran.'] ]),
    write('Write the generator `balances(amount, payment)`. It yields what is **left** of a loan after each monthly payment. The last payment can be smaller, so the last value is always 0.', { start: `def balances(amount, payment):
    

for left in balances(10000, 3000):
    print(left)
print(list(balances(4000, 2000)))`, solution: `def balances(amount, payment):
    while amount > 0:
        amount = max(amount - payment, 0)
        yield amount

for left in balances(10000, 3000):
    print(left)
print(list(balances(4000, 2000)))`, hint: 'Loop while something is left. In each round, take the payment away, but do not go below 0, and `yield` the new amount.', done: 'The function does not know who listens. A loop, a list, `sum` or `max` can all use it.', probe: { code: `print(list(balances(100, 100)), list(balances(0, 5)))
g = balances(9, 4)
print(next(g), next(g), next(g))
print(hasattr(g, "send"))`, why: 'We tried other loans, also one of 0, which yields nothing. The values should come from a real generator, with `yield`.' }, mistakes: [
      [/\breturn\s+amount/, '`return` ends the whole function after the first month. `yield` hands out a value and goes on later.', `def balances(amount, payment):
    while amount > 0:
        amount = max(amount - payment, 0)
        return amount

for left in [balances(10000, 3000)]:
    print(left)`],
      [/^(?![\s\S]*(\bmax\(|\bmin\(|\bif\b))/, 'The last payment is too high, so the balance goes below 0. Nobody pays more than what is left: use `max(..., 0)`.', `def balances(amount, payment):
    while amount > 0:
        amount -= payment
        yield amount

for left in balances(10000, 3000):
    print(left)
print(list(balances(4000, 2000)))`] ] }),
    ask('`ids()` has a `while True:` loop with a `yield` inside, so it never ends. Which use is a problem?', [
      ['`list(ids())`', 'Right. A list wants all values, and there is no last one. It grows until the memory is full, or until somebody stops the program.'],
      ['`next(ids())`', 'This takes one value and leaves the rest alone.'],
      ['`for name, number in zip(names, ids()):`', '`zip` stops at the end of `names`, so it asks only for as many numbers as it needs. Endless generators are often used this way.'] ]),
    read('A generator is used up', 'You can walk through a generator **once**. After that it is empty, and there is no error. A second loop runs zero times, and a second `sum` is 0.\n\nWith round brackets, a comprehension becomes a generator. If you need the values twice, make a list. `len()` and `[0]` do not work on a generator either.', `amounts = (n * 100 for n in [25, 18, 40])

print(sum(amounts))
print(sum(amounts))
print(list(amounts))

kept = [n * 100 for n in [25, 18, 40]]
print(sum(kept), max(kept), len(kept))`),
    fix('This should print the total of the late payments and their share of all payments: `4300` and `0.5`. But the share is 0.0. Fix `report`.', { start: `payments = [(2500, True), (4000, False), (1800, True), (900, False)]

def report(payments):
    late = (amount for amount, is_late in payments if is_late)
    print(sum(late))
    print(sum(1 for _ in late) / len(payments))

report(payments)`, solution: `payments = [(2500, True), (4000, False), (1800, True), (900, False)]

def report(payments):
    late = [amount for amount, is_late in payments if is_late]
    print(sum(late))
    print(len(late) / len(payments))

report(payments)`, hint: 'The first `sum` already took everything out of `late`.', done: 'A share of 0 looks like good news, and nobody checks good news. Use a list when you need the values more than once.', probe: { code: 'report([(100, True)])\nreport([(5, False), (6, True)])', why: 'We tried other payments, and the numbers were different.' }, mistakes: [
      [/late\s*=\s*\(\s*amount\s+for[^\n]*\)[\s\S]*len\(\s*late\s*\)/, 'A generator does not know how many values it will give, so `len` does not work. Use square brackets to make a list.', `payments = [(2500, True), (4000, False), (1800, True), (900, False)]

def report(payments):
    late = (amount for amount, is_late in payments if is_late)
    print(sum(late))
    print(len(late) / len(payments))

report(payments)`] ] }) ] },

  { id: 'python-3-7', title: 'Pipelines for large files', summary: 'Millions of lines, a handful in memory', steps: [
    read('Never load what you can stream', 'Tidewell has a file with every payment since 1998. `f.read()` or `list(f)` would load all of it into memory at once.\n\nA loop over the file holds one line at a time. A generator passes this on. Here we measure the highest use of memory, in bytes, for a list and for a generator with the same 50000 numbers.', `import tracemalloc

def peak(numbers):
    tracemalloc.start()
    sum(numbers())
    top = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    return top

full = peak(lambda: [n * 7 for n in range(50000)])
flow = peak(lambda: (n * 7 for n in range(50000)))
print("List above 1000000 bytes:", full > 1_000_000)
print("Generator below 5000 bytes:", flow < 5_000)`),
    read('Small generators in a row', 'Give each generator one job, and let each take the one before it as its input. This is a **pipeline**.\n\nNothing runs until the last line asks for values. Then one line travels through all the stages, and after that the next one. The program needs the same memory for 5 lines and for 5 million.', `def lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()

def payments(lines):
    for line in lines:
        name, amount = line.split(";")
        yield name, int(amount)

large = ((n, a) for n, a in payments(lines("march.txt")) if a > 2000)
for name, amount in large:
    print(name, amount)`, { files: march }),
    says('Two stages print what they do. What is the order?', `def read():
    for n in [1, 2]:
        print("read", n)
        yield n

def doubled(numbers):
    for n in numbers:
        yield n * 2

for n in doubled(read()):
    print("got", n)`, [
      ['read 1, got 2, read 2, got 4', 'Right. Each value goes through all the stages before the next one is read. That is why the memory stays small.'],
      ['read 1, read 2, got 2, got 4', 'That is how it would look with lists: the first stage finishes before the second begins.'],
      ['got 2, got 4', 'The stages run too, and their `print` lines appear when a value is asked for.'] ]),
    write('Write `total_for(path, name)`. It returns the sum of all payments of one person in a file like `march.txt`.\n\nRead the file line by line. Do not load it into a list first.', { files: march, start: `def total_for(path, name):
    

print(total_for("march.txt", "Linh Pham"))
print(total_for("march.txt", "Kofi Mensah"))
print(total_for("march.txt", "Hana Suzuki"))`, solution: `def total_for(path, name):
    with open(path, encoding="utf-8") as f:
        rows = (line.strip().split(";") for line in f)
        return sum(int(amount) for who, amount in rows if who == name)

print(total_for("march.txt", "Linh Pham"))
print(total_for("march.txt", "Kofi Mensah"))
print(total_for("march.txt", "Hana Suzuki"))`, hint: 'Inside the `with`, a generator can split each line. `sum(...)` with an `if` adds up the right ones, and it must run inside the `with` too.', done: 'Two stages in two lines. A person without payments gets 0, because an empty sum is 0.', probe: { code: 'open("x.txt", "w").write("Ines Duarte;5\\nInes Duarte Lopez;7\\n")\nprint(total_for("x.txt", "Ines Duarte"))', why: 'We tried a file with Ines Duarte and Ines Duarte Lopez. Open the `path` you were given, and compare the whole name with `==`.' }, must: [{ has: /^(?![\s\S]*(\.read\(|\.readlines\(|read_text|list\(\s*f\s*\)))/, why: 'The totals are right, but this loads the whole file at once. Loop over the file instead.' }], mistakes: [
      [/if\s+name\s+in\s+line/, '`name in line` also finds a longer name that starts the same way. Split the line first, and compare the name with `==`.', `def total_for(path, name):
    with open(path, encoding="utf-8") as f:
        return sum(int(line.split(";")[0]) for line in f if name in line)

print(total_for("march.txt", "Linh Pham"))`] ] }),
    fix('This stops with an error about a closed file. The generator is returned, then the `with` closes the file, and only after that somebody reads. Fix `amounts`, and keep it lazy.', { files: march, start: `def amounts(path):
    with open(path, encoding="utf-8") as f:
        return (int(line.split(";")[1]) for line in f)

print(sum(amounts("march.txt")))`, solution: `def amounts(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield int(line.split(";")[1])

print(sum(amounts("march.txt")))`, hint: 'If the function itself is a generator, the `with` block stays open as long as values are being taken out. Loop inside, and use `yield`.', done: 'A generator pauses **inside** its `with` block. The file is closed when the last line is read.', must: [{ has: /\byield\b/, why: 'The total is right, but this loads everything first. Make the function a generator with `yield`.' }], probe: { code: 'g = amounts("march.txt")\nprint(next(g), next(g), hasattr(g, "send"))', why: 'We took out two values one by one. The function should yield one number per line.' }, mistakes: [
      [/return\s+\[/, 'A list works, but it loads the whole file into memory. Loop inside the `with`, and use `yield` for each number.', `def amounts(path):
    with open(path, encoding="utf-8") as f:
        return [line.split(";")[1] for line in f]

print(sum(amounts("march.txt")))`],
      [/yield\s+\(\s*int\([^\n]*for\s/, 'This yields one thing: the whole generator. Write a normal loop, and yield each number.', `def amounts(path):
    with open(path, encoding="utf-8") as f:
        yield (int(line.split(";")[1]) for line in f)

print(sum(amounts("march.txt")))`] ] }),
    says('`load` refuses files with the wrong ending. What does this print?', `def load(path):
    if not path.endswith(".txt"):
        raise ValueError("wrong file")
    yield path

rows = load("march.pdf")
print("loaded")`, [
      ['loaded', 'Right. The check is inside a generator, so it waits for the first `next`. The error appears later, somewhere else. Put checks into a normal function that then returns the generator.'],
      ['An error: wrong file', 'That is what the author wanted. But a generator runs nothing when it is called, not even its first line.'],
      ['march.pdf', 'Nothing asks the generator for a value here.'] ]),
    read('Pass on a whole stream', '`yield from` hands out all the values of another generator, one by one. It saves the inner loop.\n\nHere three files become one stream. The code that uses it does not notice where one file ends and the next begins.', `def lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()

def all_lines(paths):
    for path in paths:
        yield from lines(path)

for line in all_lines(["jan.txt", "feb.txt"]):
    print(line)`, { files: quarter }),
    write('Write the generator `large(paths, limit)`. It goes through all the files and yields a tuple of name and amount for every payment **above** `limit`.', { files: quarter, start: `def lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()

def large(paths, limit):
    

for name, amount in large(["jan.txt", "feb.txt"], 2000):
    print(name, amount)`, solution: `def lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()

def large(paths, limit):
    for path in paths:
        for line in lines(path):
            name, amount = line.split(";")
            if int(amount) > limit:
                yield name, int(amount)

for name, amount in large(["jan.txt", "feb.txt"], 2000):
    print(name, amount)`, hint: 'Loop over the paths, then over `lines(path)`. Split each line, compare the number, and yield both values.', done: 'You wrote a program that could go through 30 years of files, and its memory would not grow.', probe: { code: `seen = []
real = lines
def lines(path):
    seen.append(path)
    yield from real(path)
g = large(["jan.txt", "feb.txt"], 2500)
print(next(g), seen, list(g))`, why: 'We asked for one value and looked which files were open. After the first value, only `jan.txt` should have been read. Use `yield` inside the loop, and compare with `>`.' }, mistakes: [
      [/if\s+amount\s*>/, 'The amount from the file is text. Turn it into a number before you compare.', `def lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()

def large(paths, limit):
    for path in paths:
        for line in lines(path):
            name, amount = line.split(";")
            if amount > limit:
                yield name, int(amount)

for name, amount in large(["jan.txt", "feb.txt"], 2000):
    print(name, amount)`] ] }) ] },

  { id: 'python-3-8', title: 'itertools', summary: 'Neighbours, running totals, groups, batches', steps: [
    read('Ready-made stages', 'The module `itertools` has fast stages for pipelines. They all give iterators, so put `list(...)` around them to look inside.\n\n`pairwise` gives neighbours, `accumulate` a running total, `chain` one stream from several, and `count` counts for ever. `islice` takes a piece of any iterator, because `[:3]` works only on lists and texts.', `from itertools import accumulate, chain, count, islice, pairwise

days = [3, 10, 31]
print(list(pairwise(days)))
print(list(accumulate([2500, 1800, 900])))
print(list(chain([1, 2], [9])))
print(list(islice(count(101), 3)))`),
    write('A member should pay at least every 31 days. Write `longest_gap(days)`: it takes a sorted list of dates and returns the largest number of days between two payments that follow each other. With fewer than two dates, it returns 0.', { start: `from datetime import date
from itertools import pairwise

def longest_gap(days):
    

paid = [date(2026, 1, 5), date(2026, 2, 4), date(2026, 3, 20)]
print(longest_gap(paid))
print(longest_gap(paid[:1]))`, solution: `from datetime import date
from itertools import pairwise

def longest_gap(days):
    return max(((b - a).days for a, b in pairwise(days)), default=0)

paid = [date(2026, 1, 5), date(2026, 2, 4), date(2026, 3, 20)]
print(longest_gap(paid))
print(longest_gap(paid[:1]))`, hint: 'For each pair `a, b` from `pairwise(days)`, `(b - a).days` is the gap. `max(..., default=0)` gives 0 when there are no pairs.', done: '`max` of nothing is an error, but with `default=` you choose the answer for the empty case.', probe: { code: 'd = [date(2026, 5, n) for n in (1, 9, 10)]\nprint(longest_gap(d), longest_gap([]))', why: 'We tried other dates and an empty list. Compare each date with the next one, and return 0 when there is no pair.' }, mistakes: [
      [/max\(\s*days\s*\)\s*-\s*min\(|days\[-1\]\s*-\s*days\[0\]/, 'That is the time from the first to the last payment. The question is about neighbours: use `pairwise(days)`.', `from datetime import date

def longest_gap(days):
    return (max(days) - min(days)).days

paid = [date(2026, 1, 5), date(2026, 2, 4), date(2026, 3, 20)]
print(longest_gap(paid))
print(longest_gap(paid[:1]))`],
      [/^(?![\s\S]*(default|if\b|\[0\]|or\s+0|\blargest\s*=|\blongest\s*=|\bgap\s*=|\bbest\s*=))/, 'With only one date there are no pairs, and `max` of nothing stops with a ValueError. Add `default=0`.', `from datetime import date
from itertools import pairwise

def longest_gap(days):
    return max((b - a).days for a, b in pairwise(days))

paid = [date(2026, 1, 5), date(2026, 2, 4), date(2026, 3, 20)]
print(longest_gap(paid))
print(longest_gap(paid[:1]))`] ] }),
    read('groupby puts neighbours together', '`groupby` walks through the data and starts a new group each time the key **changes**. So it needs only one group in memory, but the data must be **sorted** by that key first.\n\nIf not, the same key comes back several times, as `tools` does here.', `from itertools import groupby

loans = [("tools", 9000), ("tools", 30000), ("repair", 8000),
         ("tools", 45000)]

for kind, group in groupby(loans, key=lambda loan: loan[0]):
    print(kind, sum(amount for _, amount in group))`),
    fix('The totals should be `{\'repair\': 8000, \'tools\': 84000}`. But tools shows only 45000, because the last group replaced the first one. Fix it, and keep `groupby`.', { start: `from itertools import groupby

loans = [("tools", 9000), ("tools", 30000), ("repair", 8000),
         ("tools", 45000)]

totals = {}
for kind, group in groupby(loans, key=lambda loan: loan[0]):
    totals[kind] = sum(amount for _, amount in group)
print(totals)`, solution: `from itertools import groupby

loans = [("tools", 9000), ("tools", 30000), ("repair", 8000),
         ("tools", 45000)]

def kind_of(loan):
    return loan[0]

totals = {}
for kind, group in groupby(sorted(loans, key=kind_of), key=kind_of):
    totals[kind] = sum(amount for _, amount in group)
print(totals)`, hint: 'Sort by the same key before you group.', done: 'The wrong version gave a believable number and no error. Sort and group with the **same** function, then they cannot disagree.', must: [{ has: /\bgroupby\s*\(/, why: 'The totals are right. Keep `groupby` here, and give it sorted data.' }, { has: /\bsort(ed)?\s*\(/, why: 'The totals are right for this list. Sort before you group, then it works for every list.' }], mistakes: [
      [/totals\[kind\]\s*=\s*totals\.get|\+=\s*sum/, 'The numbers add up now, but the order shows that the data is still not sorted. Sort the list by its kind before `groupby`.', `from itertools import groupby

loans = [("tools", 9000), ("tools", 30000), ("repair", 8000),
         ("tools", 45000)]

totals = {}
for kind, group in groupby(loans, key=lambda loan: loan[0]):
    totals[kind] = totals.get(kind, 0) + sum(a for _, a in group)
print(totals)`] ] }),
    ask('A file has 40 million payments, already sorted by day. You need the total per day. What fits best?', [
      ['`groupby` on the stream of lines', 'Right. The file is sorted, so each day is one group, and only one running sum is in memory.'],
      ['`sorted(file)`, then `groupby`', 'The order is right already. `sorted` would load all 40 million lines into memory for nothing.'],
      ['`rows = list(reader)`, then a loop for each day', 'That loads everything, and then walks through all the lines once for every day. With 9000 days, that takes very long.'] ]),
    write('The office checks applications in batches of 3. `batched(items, 3)` gives tuples of 3, and the last one can be shorter.\n\nPrint one line per batch, like `Batch 1: T-1, T-2, T-3`.', { start: `from itertools import batched

waiting = ["T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7"]
`, solution: `from itertools import batched

waiting = ["T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7"]
for number, batch in enumerate(batched(waiting, 3), start=1):
    print(f"Batch {number}: {', '.join(batch)}")`, hint: '`enumerate(..., start=1)` counts the batches. `", ".join(batch)` puts the names together.', done: 'Batches are everywhere: sending 100 letters at a time, or 500 rows to a database. `batched` came with Python 3.12, so an older Python on your computer does not have it.', must: [{ has: /\bfor\b/, why: 'The output is right for these seven. Loop over the batches, so it works for any number.' }], mistakes: [
      [/\{batch\}/, 'A batch is a tuple, so it prints with brackets and quotes. Put its texts together with `", ".join(batch)`.', `from itertools import batched

waiting = ["T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7"]
for number, batch in enumerate(batched(waiting, 3), start=1):
    print(f"Batch {number}: {batch}")`],
      [/enumerate\(\s*batched\([^)]*\)\s*\)/, 'People start counting at 1. Add `start=1` to `enumerate`.', `from itertools import batched

waiting = ["T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7"]
for number, batch in enumerate(batched(waiting, 3)):
    print(f"Batch {number}: {', '.join(batch)}")`] ] }) ] },

  { id: 'python-3-9', title: 'Your own with', summary: 'Clean up, whatever happens', steps: [
    read('What with calls', 'You use `with open(...)` because the file is closed even after an error. You can give your own objects the same power.\n\n`with` calls `__enter__` at the start, and what it returns goes to the name after `as`. At the end it **always** calls `__exit__`. After an error, `kind` holds the type of the error. Otherwise it is None.', `class Counter:
    def __enter__(self):
        print("desk open")
        return self

    def __exit__(self, kind, error, trace):
        print("desk closed, error:", kind is not None)

with Counter():
    print("working")

try:
    with Counter():
        int("twelve")
except ValueError:
    print("still a ValueError outside")`),
    write('Money moves between two accounts. If something fails halfway, both must be as before.\n\nFinish `AllOrNothing`. `__enter__` remembers a copy of the book. `__exit__` puts the old values back when there was an error. The error itself goes on to the outside.', { start: `${book}
    def __enter__(self):
        

    def __exit__(self, kind, error, trace):
        
${move}`, solution: `${book}
    def __enter__(self):
        self.old = self.book.copy()
        return self

    def __exit__(self, kind, error, trace):
        if kind is not None:
            self.book.clear()
            self.book.update(self.old)
${move}`, hint: 'Change the dictionary itself with `.clear()` and `.update(self.old)`. A new dictionary in `self.book` would not reach the variable outside.', done: 'Somebody typed `lones`, and still no money was lost. Databases call this a transaction, and their Python tools use `with` in exactly this way.', probe: { code: `b = {"a": 5}
with AllOrNothing(b):
    b["a"] = 9
print(b)
try:
    with AllOrNothing(b):
        b["new"] = 1
        1 / 0
except ZeroDivisionError:
    print("passed on", b)`, why: 'We tried it once without an error, where the change must stay, and once with an error after adding a new key, which must be gone again. The error must also reach the outside.' }, mistakes: [
      [/self\.old\s*=\s*self\.book\s*$/m, 'This gives the same dictionary a second name, so the "old" values change too. Make a copy: `self.book.copy()`.', `${book}
    def __enter__(self):
        self.old = self.book

    def __exit__(self, kind, error, trace):
        if kind is not None:
            self.book.update(self.old)
${move}`],
      [/__exit__[^\n]*\n(?:\s+[^\n]*\n)*?\s+self\.book\s*=/, 'This only changes what the object points at. The variable `book` outside still has the changed dictionary. Use `self.book.clear()` and `self.book.update(self.old)`.', `${book}
    def __enter__(self):
        self.old = self.book.copy()

    def __exit__(self, kind, error, trace):
        if kind is not None:
            self.book = self.old
${move}`],
      [/return\s+True/, 'When `__exit__` returns True, the error disappears, and nobody learns that the payment failed. Return nothing.', `${book}
    def __enter__(self):
        self.old = self.book.copy()

    def __exit__(self, kind, error, trace):
        self.book.clear()
        self.book.update(self.old)
        return True
${move}`] ] }),
    read('The short way: one yield', 'For small jobs you do not need a class. `@contextmanager` turns a generator with **one** `yield` into something for `with`.\n\nWhat stands before the `yield` runs at the start, the rest at the end. An error in the block appears at the `yield`. So the clean-up belongs in a `finally`, or it is skipped.', `from contextlib import contextmanager

@contextmanager
def desk(name):
    print("open", name)
    try:
        yield name.upper()
    finally:
        print("close", name)

with desk("loans") as sign:
    print("working at", sign)`),
    fix('In a test, the limit is changed for a moment. After an error inside the block, the old limit does not come back, and the program goes on with 999999. It should print `limit 60000` at the end. Fix `temporary`.', { start: `from contextlib import contextmanager

settings = {"limit": 60000}

@contextmanager
def temporary(key, value):
    old = settings[key]
    settings[key] = value
    yield
    settings[key] = old

try:
    with temporary("limit", 999999):
        print("inside", settings["limit"])
        int("x")
except ValueError:
    print("error")
print("limit", settings["limit"])`, solution: `from contextlib import contextmanager

settings = {"limit": 60000}

@contextmanager
def temporary(key, value):
    old = settings[key]
    settings[key] = value
    try:
        yield
    finally:
        settings[key] = old

try:
    with temporary("limit", 999999):
        print("inside", settings["limit"])
        int("x")
except ValueError:
    print("error")
print("limit", settings["limit"])`, hint: 'The error comes out of the line with `yield`. What makes sure that a line runs in any case?', done: 'It worked every time, until the first error. That is the moment for which you wrote the context manager.', probe: { code: `settings["limit"] = 5
with temporary("limit", 6):
    print(settings["limit"])
print(settings["limit"])
try:
    with temporary("limit", 7):
        raise KeyError("x")
except KeyError:
    print("KeyError came through", settings["limit"])`, why: 'We used it without an error, and with a KeyError. The old value must come back both times, and the error must still reach the outside.' }, mistakes: [
      [/yield\s*\n\s*except[^\n]*:(?![\s\S]*(\braise\b|\bfinally\b))/, 'The value may come back, but the error is swallowed here, or only one kind of error is handled. Use `finally`: it runs always and lets the error go on.', `from contextlib import contextmanager

settings = {"limit": 60000}

@contextmanager
def temporary(key, value):
    old = settings[key]
    settings[key] = value
    try:
        yield
    except ValueError:
        settings[key] = old

try:
    with temporary("limit", 999999):
        print("inside", settings["limit"])
        int("x")
except ValueError:
    print("error")
print("limit", settings["limit"])`] ] }),
    says('This `__exit__` returns True. What does the program print?', `class Quiet:
    def __enter__(self):
        return self

    def __exit__(self, kind, error, trace):
        return True

with Quiet():
    print("start")
    int("twelve")
    print("saved")
print("done")`, [
      ['start, done', 'Right. True means "I have dealt with it", so the error is gone without a trace, and "saved" was never reached. If you really want to ignore one kind of error, `contextlib.suppress(FileNotFoundError)` says so openly.'],
      ['start, saved, done', 'After the error, the rest of the block is skipped. The program goes on **after** the `with`.'],
      ['start, and then a ValueError', 'That happens when `__exit__` returns nothing. Here it returns True, and that switches the error off.'] ]),
    write('A report is written line by line. If the program stops halfway, a half report must not replace the good one.\n\nWrite `safe_write(path)`. It opens a second file, `path` plus `.tmp`, and hands it out. Only when the block ends **without** an error, `os.replace(tmp, path)` moves it over the old file.', { start: `import os
from contextlib import contextmanager
from pathlib import Path

@contextmanager
def safe_write(path):
    

Path("report.txt").write_text("last month", encoding="utf-8")

try:
    with safe_write("report.txt") as f:
        f.write("this mon")
        raise RuntimeError("power cut")
except RuntimeError as error:
    print(error)
print(Path("report.txt").read_text(encoding="utf-8"))

with safe_write("report.txt") as f:
    f.write("this month")
print(Path("report.txt").read_text(encoding="utf-8"))`, solution: `import os
from contextlib import contextmanager
from pathlib import Path

@contextmanager
def safe_write(path):
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        yield f
    os.replace(tmp, path)

Path("report.txt").write_text("last month", encoding="utf-8")

try:
    with safe_write("report.txt") as f:
        f.write("this mon")
        raise RuntimeError("power cut")
except RuntimeError as error:
    print(error)
print(Path("report.txt").read_text(encoding="utf-8"))

with safe_write("report.txt") as f:
    f.write("this month")
print(Path("report.txt").read_text(encoding="utf-8"))`, hint: 'Here you want the last line to be **skipped** after an error, so there is no `finally`. Put `yield f` inside a `with open(tmp, "w", ...)`, and `os.replace` after it.', done: 'Moving a file happens in one step, so a reader sees the old report or the new one, never half of it. This time, leaving out `finally` was the point.', probe: { code: `with safe_write("other.txt") as f:
    f.write("Señor")
print(Path("other.txt").read_text(encoding="utf-8"), Path("other.txt.tmp").exists())`, why: 'We wrote another file. Use the `path` you were given, `encoding="utf-8"`, and make sure that the `.tmp` file is moved at the end.' }, mistakes: [
      [/open\(\s*path\s*,\s*["']w["']/, 'This empties the good report at once. Write into the second file, and move it at the end.', `import os
from contextlib import contextmanager
from pathlib import Path

@contextmanager
def safe_write(path):
    with open(path, "w", encoding="utf-8") as f:
        yield f

Path("report.txt").write_text("last month", encoding="utf-8")

try:
    with safe_write("report.txt") as f:
        f.write("this mon")
        raise RuntimeError("power cut")
except RuntimeError as error:
    print(error)
print(Path("report.txt").read_text(encoding="utf-8"))`],
      [/finally\s*:[^\n]*\n(?:[^\n]*\n)??\s*os\.replace/, 'With `finally`, the half report is moved over the good one after an error too. This line must run only when all went well.', `import os
from contextlib import contextmanager
from pathlib import Path

@contextmanager
def safe_write(path):
    tmp = f"{path}.tmp"
    f = open(tmp, "w", encoding="utf-8")
    try:
        yield f
        f.close()
    finally:
        os.replace(tmp, path)

Path("report.txt").write_text("last month", encoding="utf-8")

try:
    with safe_write("report.txt") as f:
        f.write("this mon")
        f.flush()
        raise RuntimeError("power cut")
except RuntimeError as error:
    print(error)
print(Path("report.txt").read_text(encoding="utf-8"))`] ] }) ] },

  { id: 'python-3-10', title: 'Regular expressions', summary: 'Find, check and take apart text', steps: [
    read('A pattern for text', 'A **regular expression** describes what a text looks like. `\\d` is a digit, `\\w` a letter, digit or underscore, `\\s` a space. `{4}` means four times, `+` one or more, `?` maybe.\n\nWrite the pattern as `r"..."`. The `r` keeps the backslashes as they are.\n\n`fullmatch` checks the whole text, `search` looks for the first place, `findall` gives all of them. Nothing found means None.', py`import re

text = "Loan T-2041 replaces T-1987."

print(re.findall(r"T-\d{4}", text))
print(re.search(r"T-\d{4}", text).group())
print(re.search(r"M-\d+", text))
print(bool(re.fullmatch(r"T-\d{4}", "T-2041")))`),
    says('A valid loan number is T, a dash and exactly 4 digits. What does this print?', py`import re
code = "T-20419"
print(bool(re.match(r"T-\d{4}", code)),
      bool(re.fullmatch(r"T-\d{4}", code)))`, [
      ['True False', 'Right. `match` only looks at the beginning, and `T-2041` is there. The 9 at the end does not disturb it. To check a whole text, use `fullmatch`.'],
      ['False False', '`match` is content when the pattern fits at the start. It does not care about what follows.'],
      ['True True', '`fullmatch` wants the pattern to cover everything, and here one digit is left over.'] ]),
    write('Write `is_member_code(text)`. A member code is two capital letters, a dash, and 3 to 5 digits, such as `HS-204`. Nothing may stand before or after it.\n\n`[A-Z]` is one capital letter, and `{3,5}` means three to five times.', { start: `import re

def is_member_code(text):
    

for code in ["HS-204", "LP-90417", "hs-204", "HS-20", "HS-204x"]:
    print(code, is_member_code(code))`, solution: py`import re

def is_member_code(text):
    return re.fullmatch(r"[A-Z]{2}-\d{3,5}", text) is not None

for code in ["HS-204", "LP-90417", "hs-204", "HS-20", "HS-204x"]:
    print(code, is_member_code(code))`, hint: 'Two capital letters are `[A-Z]{2}`. Use `fullmatch`, and turn the result into True or False with `is not None` or `bool(...)`.', done: 'One line instead of five `if`s. Keep such patterns short, and give them a name by putting them into a function.', probe: { code: 'print([is_member_code(t) for t in ("AB-123", "AB-123456", "xAB-123", "ABC-123", "AB123", "", "AB-123\\n")])', why: 'We tried other codes, too long, too short, and with something around them. Check the whole text with `fullmatch`.' }, mistakes: [
      [/re\.(match|search)\(/, '`match` and `search` are content with a part of the text, so `HS-204x` gets through. Use `fullmatch`.', py`import re

def is_member_code(text):
    return bool(re.match(r"[A-Z]{2}-\d{3,5}", text))

for code in ["HS-204", "LP-90417", "hs-204", "HS-20", "HS-204x"]:
    print(code, is_member_code(code))`],
      [/return\s+re\.fullmatch\([^\n]*\)\s*$/m, 'This returns a match object or None. Turn it into True or False with `is not None`.', py`import re

def is_member_code(text):
    return re.fullmatch(r"[A-Z]{2}-\d{3,5}", text)

for code in ["HS-204", "LP-90417", "hs-204", "HS-20", "HS-204x"]:
    print(code, is_member_code(code))`] ] }),
    read('Take the parts out', 'Round brackets make a **group**: a part you want to have. `(?P<name>...)` gives it a name, and `groupdict()` returns all named parts.\n\n`re.compile` prepares a pattern that you use often. With `re.VERBOSE`, spaces in the pattern do not count, so you can write one part per line with a comment.', py`import re

NOTE = re.compile(r"""
    (?P<day>\d{4}-\d{2}-\d{2}) \s   # 2026-03-05
    (?P<name>.+) \s paid \s         # who
    (?P<amount>[\d,.]+)             # 2,500.00
""", re.VERBOSE)

found = NOTE.fullmatch("2026-03-05 Linh Pham paid 2,500.00")
print(found.groupdict())
print(found["name"])`),
    write('Read the notes. Print a line such as `Linh Pham: 2500.00` for each payment, with a real Decimal without the comma. Skip lines that are not payments.\n\nThe pattern is ready. A line that does not fit gives None.', { start: py`import re
from decimal import Decimal

${notes}
NOTE = re.compile(r"\S+ (?P<name>.+) paid (?P<amount>[\d,.]+)")

for line in notes.splitlines():
    `, solution: py`import re
from decimal import Decimal

${notes}
NOTE = re.compile(r"\S+ (?P<name>.+) paid (?P<amount>[\d,.]+)")

for line in notes.splitlines():
    found = NOTE.fullmatch(line)
    if found:
        amount = Decimal(found["amount"].replace(",", ""))
        print(f"{found['name']}: {amount}")`, hint: 'Store the result of `NOTE.fullmatch(line)`. Continue only `if found:`. Read a group with `found["name"]`.', done: 'Notes typed by people became data. The `if found` is important: without it, the first strange line stops everything.', mistakes: [
      [/NOTE\.\w+\(line\)(\.group|\[)/, 'The second line is no payment, so the result is None, and None has no groups. Store the result, and check `if found:` first.', py`import re
from decimal import Decimal

${notes}
NOTE = re.compile(r"\S+ (?P<name>.+) paid (?P<amount>[\d,.]+)")

for line in notes.splitlines():
    name = NOTE.fullmatch(line)["name"]
    print(name)`],
      [/Decimal\(\s*found\[["']amount["']\]\s*\)/, 'The comma for thousands stops Decimal. Remove it with `.replace(",", "")`.', py`import re
from decimal import Decimal

${notes}
NOTE = re.compile(r"\S+ (?P<name>.+) paid (?P<amount>[\d,.]+)")

for line in notes.splitlines():
    found = NOTE.fullmatch(line)
    if found:
        amount = Decimal(found["amount"])
        print(f"{found['name']}: {amount}")`] ] }),
    says('The star `*` means "any number", and it takes as much as it can. What does this print?', py`import re
text = "[T-2041] and [T-1987]"
print(re.findall(r"\[(.*)\]", text))
print(re.findall(r"\[(.*?)\]", text))`, [
      ["['T-2041] and [T-1987'], ['T-2041', 'T-1987']", 'Right. `.*` is greedy: it runs to the **last** bracket. With `?` after it, it stops at the first one. The clearest pattern says what may be inside: `[^\\]]*`, anything except a closing bracket.'],
      ["['T-2041', 'T-1987'], ['T-2041', 'T-1987']", 'The first pattern does not stop at the first closing bracket. `.*` takes as much as possible.'],
      ["['T-2041'], ['T-1987']", '`findall` always looks through the whole text. Each call gives everything it finds.'] ]),
    read('Replace with a pattern', '`re.sub(pattern, new, text)` replaces every place that fits. In the new text, `\\1` stands for the first group.\n\nA dot in a pattern means **any** character. For a real dot, write `\\.`, and in the same way `\\(` or `\\+`. A forgotten backslash gives no error, only extra matches.', py`import re

print(re.sub(r"\s+", " ", "Ingrid   Dahl  "))
print(re.sub(r"(\d+)-(\d+)", r"\2/\1", "03-2026"))

print(re.findall(r"1.5", "1.5 and 125"))
print(re.findall(r"1\.5", "1.5 and 125"))`),
    write('Texts with account numbers must not leave the office. An account number has 12 digits.\n\nWrite `hide(text)`. It replaces the first 8 digits of every account number by `********` and keeps the last 4. Shorter numbers stay as they are.', { start: `import re

def hide(text):
    

print(hide("Send 45000 to 204817735512, not to 990011223344."))`, solution: py`import re

def hide(text):
    return re.sub(r"\b\d{8}(\d{4})\b", r"********\1", text)

print(hide("Send 45000 to 204817735512, not to 990011223344."))`, hint: 'Match 8 digits, then a group with 4 digits: `\\d{8}(\\d{4})`. The new text is `r"********\\1"`. `\\b` marks the edge of a word, so that longer numbers are left alone.', done: 'Do this **before** a text goes into a log file or an email. Not every tool needs a pattern: for a fixed word, `in` and `.replace` are clearer.', probe: { code: 'print(hide("111122223333 and 1234567890123 and 12345678"))', why: 'We tried a number with 13 digits and one with 8. Only numbers with exactly 12 digits are account numbers. Put `\\b` at both ends.' }, mistakes: [
      [/(?<!r)["']\*+\\1["']/, 'Here the new text has no `r` in front, so `\\1` becomes a strange invisible character. Write `r"********\\1"`.', py`import re

def hide(text):
    return re.sub(r"\b\d{8}(\d{4})\b", "********\1", text)

print(hide("Send 45000 to 204817735512, not to 990011223344."))`],
      [/re\.sub\(\s*r["'](\\b)?\\d\{12\}/, 'This hides all 12 digits. The last 4 should stay: match `\\d{8}(\\d{4})`, and put the group back with `\\1`.', py`import re

def hide(text):
    return re.sub(r"\d{12}", "********", text)

print(hide("Send 45000 to 204817735512, not to 990011223344."))`] ] }) ] },
] }
