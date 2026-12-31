import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const tickets = { 'tickets.py': `SEATS = 200

def income(sold, price):
    return sold * price

def free(sold):
    return SEATS - sold
` }
const noisy = { 'fees.py': `def with_fee(price):
    return price + 20

print("Testing:", with_fee(100))
` }
const guests = { 'guests.txt': `Rosa Lim
Omar Haddad

Chen Wei
` }
const sales = { 'sales.csv': `town,sold,price
Naga,150,350
"Vigan, old town",90,300
Iloilo,210,400
` }
const tour = { 'tour.json': `{
  "show": "Salt and Thunder",
  "stops": [
    {"town": "Naga", "seats": 200, "sold": 150},
    {"town": "Vigan", "seats": 120, "sold": 120},
    {"town": "Iloilo", "seats": 260, "sold": 210}
  ]
}
` }

export const unit3: Unit = { title: 'Dates, money and files', lessons: [
  { id: 'python-2-8', title: 'Modules', summary: 'Use the standard library, and your own files', steps: [
    read('Tools that are already there', 'The **standard library** comes with Python, so there is nothing to install. `import math` gives you the whole module, and you write `math.ceil`. `from math import ceil` takes out one name.\n\nIn this app, `random` gives the same values in every run, so your answers can be checked. On your computer they change.', `import math
import random
from statistics import median

print(math.ceil(17 / 8))
print(median([150, 90, 210]))
print(random.choice(["Elif", "Marcus", "Aiko"]))`),
    ask('A file starts with `from math import ceil`. Which line works after that?', [
      ['`ceil(4.2)`', 'Right. You took out the name `ceil`, so you use it alone.'],
      ['`math.ceil(4.2)`', 'With `from math import ceil`, the name `math` is not there, so this gives a NameError. It would work after `import math`.'],
      ['`import.ceil(4.2)`', '`import` is a command, not a module. It cannot stand in front of a dot.'] ]),
    write('A van has 8 seats. Write `vans(people)`. It returns how many vans are needed. For 17 people that is 3, because nobody is left behind. Use `ceil` from `math`.', { start: `def vans(people):
    

print(vans(17))
print(vans(16))`, solution: `from math import ceil

def vans(people):
    return ceil(people / 8)

print(vans(17))
print(vans(16))`, hint: '`ceil` always rounds up. Import it at the top.', done: 'Exactly 16 people still fit into 2 vans. Always test the number that fits exactly.', probe: { code: 'print([vans(n) for n in (1, 8, 9, 40)])', why: 'We tried other numbers of people, such as 8 and 9. Divide by 8 and round up.' }, mistakes: [
      [/round\(/, '`round` goes to the nearest number, so 17 people get only 2 vans. `ceil` always goes up.', `def vans(people):
    return round(people / 8)

print(vans(17))
print(vans(16))`],
      [/\/\/\s*8\s*\+\s*1/, 'For 16 people this gives 3 vans, and one would be empty. `ceil(people / 8)` is right for both.', `def vans(people):
    return people // 8 + 1

print(vans(17))
print(vans(16))`] ] }),
    read('Your own module', 'Any `.py` file next to your program is a module. Here a file `tickets.py` is already in the folder. `import tickets` runs it once and gives you its names.\n\nSo a big program becomes several small files, each about one thing.\n\nNever call your own file `random.py` or `csv.py`. Then Python finds yours instead of the real one.', `import tickets

print(tickets.income(150, 350))
print(tickets.free(150))
print(tickets.SEATS)`, { files: tickets }),
    write('Use the functions from `tickets.py`. Print the income for 90 tickets at 300 pesos, then the number of free seats after 90 were sold.', { files: tickets, solution: `import tickets

print(tickets.income(90, 300))
print(tickets.free(90))`, hint: 'Import the module without `.py`. Then write its name and a dot in front of each function.', done: 'The rules for tickets live in one file. Every program that needs them imports that file.', must: [{ has: /import/, why: 'The numbers are right. Now let the functions from the module work them out.' }], mistakes: [
      [/import\s+tickets\.py/, 'Leave out the ending. The file is called `tickets.py`, but the module is called `tickets`.', `import tickets.py
print(tickets.income(90, 300))
print(tickets.free(90))`],
      [/import\s+tickets(?![\s\S]*tickets\.)/, 'After `import tickets`, the functions are inside the module. Write `tickets.income(...)`.', `import tickets
print(income(90, 300))
print(free(90))`] ] }),
    says('`fees.py` has a leftover test line at the bottom. What does this program print?', `import fees
print(fees.with_fee(350))`, [
      ['Testing: 120, 370', 'Right. An import runs the **whole** file, so the test line runs as well.'],
      ['370', 'An import does not only collect the functions. It runs every line of the file, including the last one.'],
      ['Testing: 120', 'The import prints that, and then your own `print` runs too.'] ], { files: noisy }),
    read('Only when started directly', 'Python gives each file a `__name__`. In the file you start, it is `"__main__"`. In an imported file, it is the name of the module.\n\nSo you can put the start of the program behind an `if`. The functions can then be imported without starting anything. You will find these lines at the end of most Python programs.', `def with_fee(price):
    return price + 20

def main():
    print("New price:", with_fee(350))

if __name__ == "__main__":
    main()`),
    gap('Start the program only when this file is run directly.', `def main():
    print("Welcome to the box office")

if ___ == ___:
    main()`, 'Two underscores on each side. Now other files can import this one in peace.', [
      [['__name__', 'Python sets this name in every file.'], ['name', 'Nothing called `name` exists here. The special one has two underscores on each side.'], ['main', '`main` is your function. It is never equal to a text.']],
      [['"__main__"', 'That is the value in the file you started.'], ['__main__', 'It is a text, so it needs quotes.'], ['"main"', 'The two underscores on each side are missing, so this is never true and nothing starts.']] ]) ] },

  { id: 'python-2-9', title: 'Dates', summary: 'Read, compare and calculate with days', steps: [
    read('A date is more than text', '`date(year, month, day)` makes a real date. You can compare dates, sort them, and take one from another: the result has `.days`.\n\n`timedelta(days=30)` is a length of time that you can add. Python knows how long each month is, and which years are leap years.', `from datetime import date, timedelta

premiere = date(2026, 3, 5)
last = date(2026, 4, 2)

print((last - premiere).days)
print(premiere + timedelta(days=30))
print(premiere.year, premiere.month)
print(premiere < last)`),
    says('What does this print?', `from datetime import date
print((date(2026, 3, 1) - date(2026, 2, 27)).days)`, [
      ['2', 'Right. From 27 February to 28 February to 1 March. 2026 is not a leap year, and Python knows that.'],
      ['3', 'That would be right in a leap year. 2026 has no 29 February.'],
      ['4', 'February has 28 days in 2026, so it is only two steps to 1 March.'] ]),
    write('The hall wants its rent 14 days after the show. Print the day it is due, and on the next line how many days are left from `today` until then.', { start: `from datetime import date, timedelta

show = date(2026, 2, 20)
today = date(2026, 3, 1)
`, solution: `from datetime import date, timedelta

show = date(2026, 2, 20)
today = date(2026, 3, 1)
due = show + timedelta(days=14)
print(due)
print((due - today).days)`, hint: 'Add a `timedelta` to the show. Then take `today` away and read `.days`.', done: 'It crossed the end of February correctly. Never do that by hand with day numbers.', mistakes: [
      [/print\(\s*\(?\s*\w+\s*-\s*\w+\s*\)?\s*\)\s*$/m, 'A difference between two dates prints as `5 days, 0:00:00`. Add `.days` to get only the number.', `from datetime import date, timedelta
show = date(2026, 2, 20)
today = date(2026, 3, 1)
due = show + timedelta(days=14)
print(due)
print(due - today)`],
      [/show\s*\+\s*14/, 'Python does not add a plain number to a date, because 14 could mean days or weeks. Use `timedelta(days=14)`.', `from datetime import date, timedelta
show = date(2026, 2, 20)
today = date(2026, 3, 1)
due = show + 14
print(due)
print((due - today).days)`] ] }),
    read('From text to a date and back', 'Files hold dates as text. `date.fromisoformat` reads the form `2026-03-05`. For other forms, `datetime.strptime` takes a pattern, and `.date()` drops the time.\n\n`strftime` goes the other way. `%d` is the day, `%m` the month, `%Y` the year with 4 digits, and `%b` a short month name.', `from datetime import date, datetime

a = date.fromisoformat("2026-03-05")
b = datetime.strptime("05/03/2026", "%d/%m/%Y").date()

print(a == b)
print(a)
print(a.strftime("%d %b %Y"))`),
    gap('A receipt says `24.12.2026`. Read it.', `from datetime import datetime
day = datetime.strptime("24.12.2026", "___.%m.___").date()
print(day)`, 'The pattern must look exactly like the text, dots included.', [
      [['%d', 'It stands for the day.'], ['%D', 'Capital letters matter. The day is `%d`.'], ['%m', 'That is the month, and there is no month 24.']],
      [['%Y', 'It stands for the year with 4 digits.'], ['%y', 'The small letter reads only 2 digits, so 26 would be left over and Python stops.'], ['%b', 'That is a month name such as Dec.']] ]),
    ask('A partner sends the date `03/04/2026`. Which day is it?', [
      ['You cannot know without asking', 'Right. It is 3 April in most countries and 4 March in the United States. Both patterns read it without an error. In your own files, always write dates as `2026-04-03`.'],
      ['3 April, always', 'Many countries write it that way, but in the United States the month comes first.'],
      ['Python finds out by itself', '`strptime` follows your pattern. With the wrong pattern, you get a wrong date and no warning.'] ]),
    fix('This should print the earliest show as `2026-03-28`. But text is compared letter by letter, so it prints `05/11/2026`. Turn the texts into dates first.', { start: `from datetime import datetime

shows = ["14/04/2026", "28/03/2026", "05/11/2026"]
print(min(shows))`, solution: `from datetime import datetime

shows = ["14/04/2026", "28/03/2026", "05/11/2026"]
days = [datetime.strptime(s, "%d/%m/%Y").date() for s in shows]
print(min(days))`, hint: 'A comprehension with `strptime(s, "%d/%m/%Y").date()` gives a list of real dates.', done: 'Real dates sort in the right order, and they print in the clear form `2026-03-28`.', must: [{ has: /strptime|\bdate\(/, why: 'The output is right, but the texts must become dates, so it works for any list.' }], mistakes: [
      [/%m\/%d\/%Y/, 'The day comes first in this list. 28 cannot be a month, so the pattern is `%d/%m/%Y`.', `from datetime import datetime
shows = ["14/04/2026", "28/03/2026", "05/11/2026"]
days = [datetime.strptime(s, "%m/%d/%Y").date() for s in shows]
print(min(days))`],
      [/strptime\([^\n]*\)(?!\.date\(\))/, 'You are almost there. `strptime` also gives a time, 00:00:00. Add `.date()` after it.', `from datetime import datetime
shows = ["14/04/2026", "28/03/2026", "05/11/2026"]
days = [datetime.strptime(s, "%d/%m/%Y") for s in shows]
print(min(days))`] ] }),
    write('Reports group by month. Print the months from `days` once each, in order, like `[\'2026-02\', \'2026-10\']`. Use `strftime`.', { start: `from datetime import date

days = [date(2026, 10, 3), date(2026, 2, 14), date(2026, 10, 9)]
`, solution: `from datetime import date

days = [date(2026, 10, 3), date(2026, 2, 14), date(2026, 10, 9)]
print(sorted({d.strftime("%Y-%m") for d in days}))`, hint: 'The pattern is `%Y-%m`. Curly brackets without a colon build a set, which removes the doubles. Then sort.', done: 'The month always has two digits this way, and that is why sorting the text works.', must: [{ has: /\bfor\b|\bmap\b/, why: 'The output is right for these days. Work it out from `days`.' }], mistakes: [
      [/\.month\}/, 'This writes `2026-2`, and as text that comes after `2026-10`. `strftime("%Y-%m")` always writes two digits for the month.', `from datetime import date
days = [date(2026, 10, 3), date(2026, 2, 14), date(2026, 10, 9)]
print(sorted({f"{d.year}-{d.month}" for d in days}))`],
      [/sorted\(\s*\[/, 'October appears twice. Use curly brackets to build a set, or put `set(...)` around the list.', `from datetime import date
days = [date(2026, 10, 3), date(2026, 2, 14), date(2026, 10, 9)]
print(sorted([d.strftime("%Y-%m") for d in days]))`] ] }) ] },

  { id: 'python-2-10', title: 'Money that adds up', summary: 'Decimal instead of float', steps: [
    read('A float is only almost right', 'A computer stores a float in a form that cannot hold most decimal numbers exactly. 0.1 is really a tiny bit more than 0.1.\n\nYou rarely see it, because Python shortens the output. But the errors add up, and `==` fails. For money, that is not good enough.', `print(0.1 + 0.2)
print(1.10 * 3)

total = 0
for i in range(10):
    total += 0.10
print(total, total == 1)`),
    says('Tomas compares his receipts with the bank. What does this print?', `receipts = 0.10 + 0.20
bank = 0.30
print(receipts == bank)`, [
      ['False', 'Right. The sum is 0.30000000000000004. Tomas would look for a mistake that does not exist.'],
      ['True', 'On paper, yes. But the float sum is 0.30000000000000004, and `==` compares every digit.'],
      ['0.3', '`==` is a question, so the answer is True or False.'] ]),
    read('Decimal counts like you do', '`Decimal` stores decimal numbers exactly. Make it from **text**, not from a float, because a float brings its tiny error along.\n\nDecimals work with each other and with whole numbers. Mixing them with a float gives an error, and that protects you. In an f-string, `:,.2f` shows 2 decimals and commas for thousands.', `from decimal import Decimal

price = Decimal("1.10")
print(price * 3)
print(Decimal("0.10") + Decimal("0.20") == Decimal("0.30"))
print(Decimal(0.1))

total = Decimal("12345.5")
print(f"{total:,.2f} pesos")`),
    gap('Read an amount from a form and add 50 pesos for the parking.', `from decimal import Decimal
typed = "120.35"
amount = ___(___) + 50
print(amount)`, '170.35, exactly. A whole number such as 50 can be added directly.', [
      [['Decimal', 'It reads the text exactly.'], ['float', 'Here you would see 170.35 too, but after many additions the small errors come out.'], ['int', '`int` cannot read a text with a point. It stops with a ValueError.']],
      [['typed', 'It is text, and that is what Decimal wants.'], ['float(typed)', 'Then the value becomes a float first and brings its tiny error along.'], ['"typed"', 'With quotes, this is the word typed, which is not a number.']] ]),
    write('Add up the amounts exactly and print the total like `Total: 1,480.30`.', { start: `amounts = ["1200.10", "250.05", "30.15"]
`, solution: `from decimal import Decimal

amounts = ["1200.10", "250.05", "30.15"]
total = sum(Decimal(a) for a in amounts)
print(f"Total: {total:,.2f}")`, hint: 'Turn each text into a Decimal inside `sum(...)`. The format `:,.2f` adds the comma and 2 decimals.', done: 'Text from the file goes straight into Decimal, and a float never touches the money.', must: [{ has: /\bDecimal\b/, why: 'The output looks right here, but it was added with floats. Use `Decimal`, so it stays right for thousands of receipts.' }], mistakes: [
      [/:\.2f/, 'The comma for thousands is missing. Write `:,.2f`.', `from decimal import Decimal
amounts = ["1200.10", "250.05", "30.15"]
total = sum(Decimal(a) for a in amounts)
print(f"Total: {total:.2f}")`],
      [/sum\(\s*amounts\s*\)/, 'The amounts are text, and text cannot be added to the start value 0. Turn each one into a Decimal.', `amounts = ["1200.10", "250.05", "30.15"]
total = sum(amounts)
print(f"Total: {total:,.2f}")`] ] }),
    read('The missing centavo', '`round(x, 2)` cuts a Decimal to 2 places. An exact half goes to the **even** digit, so 2.345 becomes 2.34. Tax rules may want something else, so ask.\n\nSharing 100 pesos among 3 people gives 33.33 each. That is 99.99, and one centavo is missing. Someone must get the rest.', `from decimal import Decimal

print(round(Decimal("2.345"), 2))

share = round(Decimal("100") / 3, 2)
print(share, share * 3)
print("Missing:", Decimal("100") - share * 3)`),
    write('Write `split(total, people)`. It returns a list with one share for each person, rounded to 2 decimals.\n\nThe first person also gets the rest, so that the shares add up to the total.', { start: `from decimal import Decimal

def split(total, people):
    

parts = split(Decimal("100"), 3)
print(parts[0], parts[1], parts[2])
print(sum(parts))`, solution: `from decimal import Decimal

def split(total, people):
    share = round(total / people, 2)
    shares = [share] * people
    shares[0] += total - share * people
    return shares

parts = split(Decimal("100"), 3)
print(parts[0], parts[1], parts[2])
print(sum(parts))`, hint: '`[share] * people` makes a list with the same share several times. Then add `total - share * people` to the first one.', done: 'It also works when the rest is negative, because rounding went up. The sum is always right.', probe: { code: 'a, b = split(Decimal("200"), 3), split(Decimal("50.10"), 2)\nprint([str(x) for x in a], sum(a), [str(x) for x in b])', why: 'We tried 200 pesos for 3 people. There the rounded shares are too **high** together, so the first person pays a little less. Always add `total - share * people`.' }, mistakes: [
      [/^(?![\s\S]*(\[0\]\s*[+-]?=|insert|\+\s*\[|\bfirst\b|\brest\b))/, 'The shares do not add up to the total yet. Add what is left over to the first share.', `from decimal import Decimal

def split(total, people):
    share = round(total / people, 2)
    return [share] * people

parts = split(Decimal("100"), 3)
print(parts[0], parts[1], parts[2])
print(sum(parts))`] ] }),
    fix('Ten tickets have a fee of 0.10 each. The till says they do not match. Repair it, so it prints `True`.', { start: `fee = 0.10
total = 0
for ticket in range(10):
    total += fee
print(total == 1)`, solution: `from decimal import Decimal

fee = Decimal("0.10")
total = 0
for ticket in range(10):
    total += fee
print(total == 1)`, hint: 'Only `fee` has to change, and one import is needed. Think about the quotes.', done: 'The rest of the program stayed the same. Deciding early what type money has saves a lot of repair later.', must: [{ has: /Decimal|\bround\b|\bint\b|\/\/|(?<!\.)\b10\b(?!\s*\))/, why: 'It prints True, but the comparison must still be a real one. Make `fee` a Decimal.' }], mistakes: [
      [/Decimal\(\s*0?\.10?\s*\)/, 'Without quotes, Python makes the float first, and Decimal copies its tiny error. Write `Decimal("0.10")`.', `from decimal import Decimal

fee = Decimal(0.10)
total = 0
for ticket in range(10):
    total += fee
print(total == 1)`] ] }) ] },

  { id: 'python-2-11', title: 'Text files', summary: 'Write, read, and keep the old lines', steps: [
    read('Open, write, close', '`open` with `"w"` creates a file for writing. `with` closes it at the end of the block, even when an error happens inside. Always use `with`.\n\n`write` does not start a new line by itself. Add `\\n` where a line ends.\n\nThe files here live in a small folder that is emptied before every run.', `with open("notes.txt", "w", encoding="utf-8") as f:
    f.write("Bring the lanterns\\n")
    f.write("Call the hall\\n")

with open("notes.txt", encoding="utf-8") as f:
    print(f.read())`),
    says('What is in the file at the end?', `with open("towns.txt", "w", encoding="utf-8") as f:
    f.write("Naga")
    f.write("Vigan")

with open("towns.txt", encoding="utf-8") as f:
    print(f.read())`, [
      ['NagaVigan', 'Right. Unlike `print`, `write` adds nothing. You must write `\\n` yourself.'],
      ['Naga, Vigan', 'There is no line break in the file, because nobody wrote one.'],
      ['Vigan', '`"w"` empties the file once, when it is opened. After that, each `write` continues where the last one stopped.'] ]),
    write('Write each town on its own line into `towns.txt`. Then open the file again and print what is in it.', { start: `towns = ["Naga", "Vigan", "Iloilo"]
`, solution: `towns = ["Naga", "Vigan", "Iloilo"]

with open("towns.txt", "w", encoding="utf-8") as f:
    for town in towns:
        f.write(town + "\\n")

with open("towns.txt", encoding="utf-8") as f:
    print(f.read())`, hint: 'Loop inside the first `with`, and add `"\\n"` to each town. Then use a second `with` to read.', done: 'The program ends, but the file stays. That is how programs remember.', must: [{ has: /open\s*\(|write_text/, why: 'The output is right, but the towns must go through a file.' }], probe: { code: 'print(open("towns.txt", encoding="utf-8").read().split())', why: 'We looked for `towns.txt` after your program, and its content was different. Check the file name and what you write.' }, mistakes: [
      [/for[^\n]*:\s*\n?[^\n]*open\([^\n]*["']w["']/, 'Opening with `"w"` empties the file each time, so only the last town is left. Open once, and loop inside the `with`.', `towns = ["Naga", "Vigan", "Iloilo"]
for town in towns:
    with open("towns.txt", "w", encoding="utf-8") as f:
        f.write(town + "\\n")

with open("towns.txt", encoding="utf-8") as f:
    print(f.read())`],
      [/\.write\(\s*\w+\s*\)/, '`write` does not add a line break, so the towns run together. Write `town + "\\n"`.', `towns = ["Naga", "Vigan", "Iloilo"]
with open("towns.txt", "w", encoding="utf-8") as f:
    for town in towns:
        f.write(town)

with open("towns.txt", encoding="utf-8") as f:
    print(f.read())`] ] }),
    read('Line by line', 'A loop over the file gives one line at a time. Each line still has its line break at the end, so clean it with `.strip()`.\n\nAn empty line is then `""`, which counts as false. So `if name:` skips it.\n\n`repr` shows a text with its quotes and line breaks, so you see what is really there. The file `guests.txt` is already in the folder.', `with open("guests.txt", encoding="utf-8") as f:
    for line in f:
        print(repr(line))

with open("guests.txt", encoding="utf-8") as f:
    names = [line.strip() for line in f]
print(names)`, { files: guests }),
    write('Read `guests.txt` and print a numbered list of the guests, like `1. Rosa Lim`. The empty line must not get a number.', { files: guests, solution: `with open("guests.txt", encoding="utf-8") as f:
    names = [line.strip() for line in f if line.strip()]

for number, name in enumerate(names, start=1):
    print(f"{number}. {name}")`, hint: 'First make a clean list without empty lines. Then use `enumerate` on that list.', done: 'Clean first, count later. Files from other people always have an empty line somewhere.', must: [{ has: /open\s*\(|read_text/, why: 'The output is right, but the names must come from the file.' }], mistakes: [
      [/for\s+\w+,\s*\w+\s+in\s+enumerate\(\s*(f|file)\b/, 'Here the empty line gets a number too. Remove the empty lines before you count.', `with open("guests.txt", encoding="utf-8") as f:
    for number, line in enumerate(f, start=1):
        if line.strip():
            print(f"{number}. {line.strip()}")`] ] }),
    fix('Every evening adds one line to the log. But at the end, only the last evening is in it, because `"w"` empties the file each time. Use `"a"`, which adds at the end.', { start: `def log(text):
    with open("log.txt", "w", encoding="utf-8") as f:
        f.write(text + "\\n")

log("Naga: 150 guests")
log("Vigan: 90 guests")

with open("log.txt", encoding="utf-8") as f:
    print(f.read())`, solution: `def log(text):
    with open("log.txt", "a", encoding="utf-8") as f:
        f.write(text + "\\n")

log("Naga: 150 guests")
log("Vigan: 90 guests")

with open("log.txt", encoding="utf-8") as f:
    print(f.read())`, hint: 'One letter in the second line.', done: '`"a"` stands for append, and it creates the file if there is none. `"w"` on the wrong file wipes it at once, before you write a single word.', mistakes: [
      [/open\([^\n]*["']w["']/, 'The file is still opened with `"w"`, which empties it each time. Use `"a"`.', `def log(text):
    with open("log.txt", "w", encoding="utf-8") as f:
        f.write("\\n" + text)

log("Naga: 150 guests")
log("Vigan: 90 guests")

with open("log.txt", encoding="utf-8") as f:
    print(f.read())`] ] }),
    read('Letters and paths', 'A file stores numbers, not letters. The **encoding** says which number is which letter. Read with the wrong one, and you get strange letters without an error. So always write `encoding="utf-8"`.\n\n`Path` from `pathlib` is a handy way to work with files: `write_text`, `read_text`, `exists`.', `from pathlib import Path

file = Path("cast.txt")
print(file.exists())
file.write_text("Señor Peña", encoding="utf-8")

print(file.read_text(encoding="utf-8"))
print(file.read_text(encoding="cp1252"))`),
    write('Write `next_number()`. It reads a number from `counter.txt`, or takes 0 when the file does not exist yet. It adds 1, saves the new number in the file, and returns it.', { start: `from pathlib import Path

file = Path("counter.txt")

def next_number():
    

print(next_number())
print(next_number())
print(next_number())`, solution: `from pathlib import Path

file = Path("counter.txt")

def next_number():
    number = 0
    if file.exists():
        number = int(file.read_text(encoding="utf-8"))
    number += 1
    file.write_text(str(number), encoding="utf-8")
    return number

print(next_number())
print(next_number())
print(next_number())`, hint: 'Ask `file.exists()` first. What you read is text, so use `int(...)`. What you write must be text, so use `str(...)`.', done: 'It works on the very first day, when there is no file. Many programs forget that case.', probe: { code: 'file.write_text("41", encoding="utf-8")\nprint(next_number(), file.read_text(encoding="utf-8"))', why: 'We put 41 into the file and called your function. It should return 42 and save 42. Read from the file each time, and write the new number back.' }, mistakes: [
      [/write_text\(\s*number\s*[,)]/, 'A file takes only text. Turn the number into text with `str(number)`.', `from pathlib import Path

file = Path("counter.txt")

def next_number():
    number = int(file.read_text(encoding="utf-8")) if file.exists() else 0
    number += 1
    file.write_text(number, encoding="utf-8")
    return number

print(next_number())
print(next_number())
print(next_number())`],
      [/^(?![\s\S]*(exists|except|is_file))/, 'On the first call there is no file, so reading stops with a FileNotFoundError. Ask `file.exists()` first.', `from pathlib import Path

file = Path("counter.txt")

def next_number():
    number = int(file.read_text(encoding="utf-8")) + 1
    file.write_text(str(number), encoding="utf-8")
    return number

print(next_number())
print(next_number())
print(next_number())`] ] }) ] },

  { id: 'python-2-12', title: 'CSV files', summary: 'Tables that every program can open', steps: [
    read('A table as text', 'A **CSV** file is a table: one row per line, with commas between the values. Excel and most other programs can save one.\n\nDo not cut it with `.split(",")`. A value in quotes may contain a comma itself. `csv.DictReader` knows that. It gives each row as a dictionary, with the names from the first line as keys.', `import csv

with open("sales.csv", encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        print(row["town"], "sold", row["sold"])`, { files: sales }),
    says('Everything in a CSV file is text. What does this print?', `import csv
with open("sales.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
print(rows[0]["sold"] + rows[0]["price"])`, [
      ['150350', 'Right. "150" and "350" are texts, so `+` puts them next to each other. No error, only a wrong number.'],
      ['500', 'For that, you need `int(...)` around both values. CSV has no numbers, only text.'],
      ['Naga150', '`rows[0]` is the first row, and we take its columns `sold` and `price`.'] ], { files: sales }),
    write('Read `sales.csv` and print the whole income: sold times price, added up over all rows.', { files: sales, start: 'import csv\n\n', solution: `import csv

with open("sales.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
income = sum(int(r["sold"]) * int(r["price"]) for r in rows)
print(income)`, hint: 'Both values are text. Turn them into numbers before you multiply.', done: '163500 pesos, and the comma in "Vigan, old town" did no harm.', must: [{ has: /DictReader|reader\s*\(/, why: 'The number is right, but it must come from the file.' }], mistakes: [
      [/\.split\(/, 'The town "Vigan, old town" has a comma in its name, so `split` cuts it in two and every column after it is wrong. Use `csv.DictReader`.', `with open("sales.csv", encoding="utf-8") as f:
    total = 0
    for line in f.readlines()[1:]:
        town, sold, price = line.split(",")
        total += int(sold) * int(price)
print(total)`],
      [/^(?![\s\S]*\b(int|float|Decimal)\()/, 'The values are text. Put `int(...)` around both before you multiply.', `import csv
with open("sales.csv", encoding="utf-8", newline="") as f:
    income = sum(row["sold"] * row["price"] for row in csv.DictReader(f))
print(income)`] ] }),
    read('Write a table', '`DictWriter` needs the column names. `writeheader` writes the first line, and `writerow` writes one dictionary. Quotes are added where they are needed.\n\nOpen the file with `newline=""`, as the `csv` module asks. Without it, Windows puts an empty line after every row.', `import csv

rows = [{"what": "Fuel, 40 litres", "amount": 2600},
        {"what": "Posters", "amount": 650}]

with open("costs.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["what", "amount"])
    writer.writeheader()
    for row in rows:
        writer.writerow(row)

with open("costs.csv", encoding="utf-8") as f:
    print(f.read())`),
    gap('Save the guest list with a header line.', `import csv
with open("list.csv", "w", encoding="utf-8", ___="") as f:
    writer = csv.DictWriter(f, fieldnames=["name", "seat"])
    writer.___()
    writer.writerow({"name": "Rosa Lim", "seat": "A4"})`, 'The columns are always in the order of `fieldnames`, no matter how the dictionary is sorted.', [
      [['newline', 'The `csv` module takes care of the line ends itself.'], ['delimiter', 'That belongs to the csv writer, not to `open`.'], ['line', '`open` has no parameter called line.']],
      [['writeheader', 'It writes the line with the column names.'], ['writerow', 'That writes one row and needs a dictionary.'], ['header', 'The method is called `writeheader`.']] ]),
    write('Read `sales.csv` and write `good.csv` with the columns `town` and `income`, but only for towns with an income above 30000. Then print the content of `good.csv`.', { files: sales, start: `import csv

with open("sales.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))

`, solution: `import csv

with open("sales.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))

with open("good.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["town", "income"])
    writer.writeheader()
    for row in rows:
        income = int(row["sold"]) * int(row["price"])
        if income > 30000:
            writer.writerow({"town": row["town"], "income": income})

with open("good.csv", encoding="utf-8") as f:
    print(f.read())`, hint: 'For each row, work out the income first. If it is above 30000, write a dictionary with exactly the two columns.', done: 'Read, change, write: a large part of all office programs does exactly this.', probe: { code: 'print(open("good.csv", encoding="utf-8").read())', why: 'We looked into `good.csv`, and its content is different from what it should be.' }, mistakes: [
      [/writer\.writerow\(\s*row\s*\)/, 'The row still has `sold` and `price`, which are not in `fieldnames`, so Python refuses it. Write a new dictionary with `town` and `income`.', `import csv
with open("sales.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
with open("good.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["town", "income"])
    writer.writeheader()
    for row in rows:
        if int(row["sold"]) * int(row["price"]) > 30000:
            writer.writerow(row)
with open("good.csv", encoding="utf-8") as f:
    print(f.read())`],
      [/^(?![\s\S]*writeheader)/, 'The first line with the column names is missing. Call `writer.writeheader()` before the loop.', `import csv
with open("sales.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
with open("good.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["town", "income"])
    for row in rows:
        income = int(row["sold"]) * int(row["price"])
        if income > 30000:
            writer.writerow({"town": row["town"], "income": income})
with open("good.csv", encoding="utf-8") as f:
    print(f.read())`] ] }),
    read('When Excel saved the file', 'In many countries, Excel puts `;` between the values. Then you need `delimiter=";"`.\n\nExcel can also put an invisible mark at the start of the file. The first column is then called `\\ufefftown`, and `row["town"]` gives a KeyError that is hard to understand. `encoding="utf-8-sig"` removes the mark, and it reads normal files too.', `import csv

with open("excel.csv", "w", encoding="utf-8-sig") as f:
    f.write("town;sold\\nNaga;150\\n")

for encoding in ["utf-8", "utf-8-sig"]:
    with open("excel.csv", encoding=encoding, newline="") as f:
        print(list(csv.DictReader(f, delimiter=";"))[0])`),
    fix('A partner sent `partner.csv`. This stops with a KeyError. Look at the file and fix the reader, so it prints the total number of tickets, `265`.', { files: { 'partner.csv': 'town;tickets\nDumaguete;180\nCebu;85\n' }, start: `import csv

with open("partner.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
print(sum(int(row["tickets"]) for row in rows))`, solution: `import csv

with open("partner.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f, delimiter=";"))
print(sum(int(row["tickets"]) for row in rows))`, hint: 'What stands between the values in this file? Tell the reader with `delimiter=`.', done: 'When a key is missing, print `rows[0]` first. You would have seen one strange column called `town;tickets`.', must: [{ has: /open\s*\(/, why: 'The number is right, but it must come from the file.' }], mistakes: [
      [/open\([^)\n]*delimiter/, 'The delimiter belongs to the reader, not to `open`. Write `csv.DictReader(f, delimiter=";")`.', `import csv

with open("partner.csv", encoding="utf-8", newline="", delimiter=";") as f:
    rows = list(csv.DictReader(f))
print(sum(int(row["tickets"]) for row in rows))`] ] }) ] },

  { id: 'python-2-13', title: 'JSON files', summary: 'Save lists and dictionaries as they are', steps: [
    read('Data with a shape', '**JSON** stores lists and dictionaries, one inside the other. Numbers stay numbers. Most websites and apps use it to exchange data.\n\n`json.dumps` turns your data into text, and `json.loads` turns the text back. The `s` stands for string. `indent=2` puts each value on its own line.', `import json

stop = {"town": "Naga", "sold": 150, "paid": True, "notes": None}
text = json.dumps(stop, indent=2)
print(text)

back = json.loads(text)
print(back["sold"] + 1)`),
    write('Read `tour.json`. Print every town that is **not** sold out, with its free seats, like `Naga: 50`.', { files: tour, start: `import json
from pathlib import Path

`, solution: `import json
from pathlib import Path

data = json.loads(Path("tour.json").read_text(encoding="utf-8"))
for stop in data["stops"]:
    free = stop["seats"] - stop["sold"]
    if free > 0:
        print(f"{stop['town']}: {free}")`, hint: 'Read the text, give it to `json.loads`, and loop over `data["stops"]`. Each stop is a dictionary.', done: 'No `int(...)` this time. JSON knows the difference between 150 and "150".', must: [{ has: /json\.loads?\s*\(|\bloads?\s*\(/, why: 'The output is right, but the data must come from the file.' }], mistakes: [
      [/for\s+\w+\s+in\s+data\s*:/, 'The outer part is a dictionary, so this loop gives its keys `show` and `stops`. The list is in `data["stops"]`.', `import json
from pathlib import Path

data = json.loads(Path("tour.json").read_text(encoding="utf-8"))
for stop in data:
    free = stop["seats"] - stop["sold"]
    if free > 0:
        print(f"{stop['town']}: {free}")`],
      [/json\.loads\(\s*["']tour\.json/, '`loads` wants the text of the file, not its name. Read the file first.', `import json
from pathlib import Path

data = json.loads("tour.json")
for stop in data["stops"]:
    print(stop["town"])`] ] }),
    says('Room numbers are the keys. They are saved and loaded again. What does this print?', `import json
rooms = {4: "Elif", 7: "Marcus"}
back = json.loads(json.dumps(rooms))
print(back.get(4), back.get("4"))`, [
      ['None Elif', 'Right. In JSON, every key is text. The number 4 came back as "4", so the old lookup finds nothing, and `get` hides it.'],
      ['Elif None', 'JSON has only text as keys, so the number 4 turned into "4" on the way.'],
      ['Elif Elif', 'A dictionary treats 4 and "4" as two different keys, and only the text one came back.'] ]),
    read('Dates and Decimals need help', 'JSON has no dates and no Decimals. Python stops with a TypeError. Save them as text and turn them back after loading.\n\nDo not save money as a float to get around the error. Then you lose the exactness you worked for.', `import json
from datetime import date
from decimal import Decimal

day, amount = date(2026, 3, 5), Decimal("120.50")

text = json.dumps({"day": day.isoformat(), "amount": str(amount)})
print(text)

row = json.loads(text)
print(date.fromisoformat(row["day"]) == day)
print(Decimal(row["amount"]) == amount)`),
    gap('Load a cost and turn both texts back into real values.', `import json
from datetime import date
from decimal import Decimal
row = json.___('{"day": "2026-03-05", "amount": "80.25"}')
day = date.___(row["day"])
amount = ___(row["amount"])
print(day.year, amount * 2)`, 'What you turn into text when saving, you turn back when loading. Keep the two next to each other in your code.', [
      [['loads', 'It reads JSON from a text.'], ['load', 'Without the `s`, it reads from an open file, not from a text.'], ['dumps', 'That goes the other way, from data to text.']],
      [['fromisoformat', 'It reads the form year-month-day.'], ['isoformat', 'That turns a date into text.'], ['strftime', 'That also makes text from a date.']],
      [['Decimal', 'It keeps the money exact.'], ['float', 'Then the money is no longer exact.'], ['str', 'It is text already.']] ]),
    write('Save the shows to `shows.json` with `indent=2`. The dates must become text. Then print the content of the file.', { start: `import json
from datetime import date
from pathlib import Path

shows = [{"town": "Naga", "day": date(2026, 3, 5)},
         {"town": "Vigan", "day": date(2026, 3, 9)}]
`, solution: `import json
from datetime import date
from pathlib import Path

shows = [{"town": "Naga", "day": date(2026, 3, 5)},
         {"town": "Vigan", "day": date(2026, 3, 9)}]
rows = [{"town": s["town"], "day": s["day"].isoformat()} for s in shows]
file = Path("shows.json")
file.write_text(json.dumps(rows, indent=2), encoding="utf-8")
print(file.read_text(encoding="utf-8"))`, hint: 'First build a new list of dictionaries with `s["day"].isoformat()`. Then use `json.dumps` and `write_text`.', done: 'A new list for saving, and `shows` keeps its real dates for your program.', probe: { code: 'import json\nprint(json.loads(open("shows.json", encoding="utf-8").read()))', why: 'We opened `shows.json` after your program, and its content was different.' }, mistakes: [
      [/dumps?\(\s*shows\b(?![^\n]*default)/, 'JSON cannot store a date. Build a list first, where each day is text: `s["day"].isoformat()`.', `import json
from datetime import date
from pathlib import Path

shows = [{"town": "Naga", "day": date(2026, 3, 5)},
         {"town": "Vigan", "day": date(2026, 3, 9)}]
file = Path("shows.json")
file.write_text(json.dumps(shows, indent=2), encoding="utf-8")
print(file.read_text(encoding="utf-8"))`],
      [/^(?![\s\S]*indent)/, 'The data is right, but it is all on one line. Add `indent=2` to `json.dumps`.', `import json
from datetime import date
from pathlib import Path

shows = [{"town": "Naga", "day": date(2026, 3, 5)},
         {"town": "Vigan", "day": date(2026, 3, 9)}]
rows = [{"town": s["town"], "day": str(s["day"])} for s in shows]
Path("shows.json").write_text(json.dumps(rows), encoding="utf-8")
print(Path("shows.json").read_text(encoding="utf-8"))`] ] }),
    read('How a save can destroy the file', '`"w"` empties the file at once. If your program then stops with an error, the old data is gone and the new data is only half there.\n\nHere a date sneaks in, and yesterday\'s file is lost.\n\nThe cure: make the **whole text first**, and open the file only when you have it.', `import json
from datetime import date
from pathlib import Path

file = Path("tour.json")
file.write_text('{"shows": 12}', encoding="utf-8")

try:
    with open(file, "w", encoding="utf-8") as f:
        json.dump({"shows": 13, "last": date(2026, 4, 2)}, f)
except TypeError:
    print("Could not save")

print(file.read_text(encoding="utf-8"))`),
    fix('The new data has a problem, and saving fails. That is fine, but the old file must survive. Fix `save`, so the last line prints `{"shows": 12}`.', { start: `import json
from pathlib import Path

file = Path("tour.json")
file.write_text('{"shows": 12}', encoding="utf-8")

def save(data):
    with open(file, "w", encoding="utf-8") as f:
        json.dump(data, f)

try:
    save({"shows": 13, "towns": {"Naga", "Vigan"}})
except TypeError:
    print("Could not save")
print(file.read_text(encoding="utf-8"))`, solution: `import json
from pathlib import Path

file = Path("tour.json")
file.write_text('{"shows": 12}', encoding="utf-8")

def save(data):
    text = json.dumps(data)
    file.write_text(text, encoding="utf-8")

try:
    save({"shows": 13, "towns": {"Naga", "Vigan"}})
except TypeError:
    print("Could not save")
print(file.read_text(encoding="utf-8"))`, hint: 'Call `json.dumps(data)` before anything opens the file. The problem in the data is a set, but leave it there: `save` must cope with bad data.', done: 'If `dumps` fails, the file was never touched. Your expense tracker will save this way.', probe: { code: 'save({"shows": 14})\nprint(json.loads(file.read_text(encoding="utf-8")))', why: 'The old file survives, but good data must still be saved. Write the text to the file after `dumps`.' }, must: [{ has: /["']{2}\s*:\s*\{/, why: 'Leave the bad data in the call. The point is that `save` protects the old file whatever happens.' }], mistakes: [
      [/open\([^\n]*\n\s+(\w+\s*=\s*json\.dumps|\w+\.write\(\s*json\.dumps)/, 'The file is already open, so it is already empty. Make the text **before** the `with` line.', `import json
from pathlib import Path

file = Path("tour.json")
file.write_text('{"shows": 12}', encoding="utf-8")

def save(data):
    with open(file, "w", encoding="utf-8") as f:
        f.write(json.dumps(data))

try:
    save({"shows": 13, "towns": {"Naga", "Vigan"}})
except TypeError:
    print("Could not save")
print(file.read_text(encoding="utf-8"))`] ] }) ] },
] }
