import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

export const unit5: Unit = { title: 'Classes', lessons: [
  { id: 'python-2-17', title: 'Your first class', summary: 'Data and its functions in one place', steps: [
    read('Things with their own values', 'A **class** describes a kind of thing. An **object** is one of them. Here, Show is the class, and `naga` is one show.\n\n`__init__` runs when you create an object. `self` is the object itself, and `self.town` is a value it keeps. A function inside a class is a **method**. Python fills in `self` for you.', `class Show:
    def __init__(self, town, seats):
        self.town = town
        self.seats = seats
        self.sold = 0

    def free(self):
        return self.seats - self.sold

naga = Show("Naga", 200)
naga.sold = 150
print(naga.town, naga.free())`),
    says('What does this print?', `class Show:
    def __init__(self, town):
        self.town = town
        self.sold = 0

a = Show("Naga")
b = Show("Vigan")
a.sold += 90
print(a.sold, b.sold)`, [
      ['90 0', 'Right. Each object keeps its own values. Selling in Naga changes nothing in Vigan.'],
      ['90 90', 'The class is only the description. `a` and `b` are two objects with their own `sold`.'],
      ['0 0', '`a.sold += 90` changes the value that object `a` keeps.'] ]),
    write('Write a class `Van` with the values `name` and `seats`.\n\nIts method `trips(people)` returns how often the van must drive to bring everybody. A van with 8 seats needs 3 trips for 17 people.', { start: `from math import ceil

class Van:
    

old = Van("Old Bertha", 8)
print(old.name, old.trips(17))
print(Van("Minibus", 15).trips(15))`, solution: `from math import ceil

class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def trips(self, people):
        return ceil(people / self.seats)

old = Van("Old Bertha", 8)
print(old.name, old.trips(17))
print(Van("Minibus", 15).trips(15))`, hint: 'Two methods: `__init__(self, name, seats)` and `trips(self, people)`. Inside `trips`, use `self.seats`.', done: 'The van knows its own size, so nobody has to pass it along each time.', probe: { code: 'print(Van("A", 4).trips(9), Van("B", 4).seats, Van("B", 4).name)', why: 'We tried another van, and the answer was different. Store both values on `self`, and use `self.seats` in the method.' }, mistakes: [
      [/def\s+trips\(\s*people/, 'Every method gets the object first. Write `def trips(self, people)`.', `from math import ceil
class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def trips(people):
        return ceil(people / self.seats)

old = Van("Old Bertha", 8)
print(old.name, old.trips(17))`],
      [/people\s*\/\s*seats/, '`seats` alone is not known inside this method. The object keeps it, so write `self.seats`.', `from math import ceil
class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def trips(self, people):
        return ceil(people / seats)

old = Van("Old Bertha", 8)
print(old.name, old.trips(17))`],
      [/def\s+_?init_?\s*\(|def\s+__init_?\s*\(|def\s+_init__\s*\(/, 'The name needs two underscores on **each** side: `__init__`. Otherwise Python does not call it.', `from math import ceil
class Van:
    def _init_(self, name, seats):
        self.name = name
        self.seats = seats

    def trips(self, people):
        return ceil(people / self.seats)

old = Van("Old Bertha", 8)
print(old.name, old.trips(17))`] ] }),
    fix('50 tickets were sold, but the show still says 0. There is no error. Fix the method `sell`.', { start: `class Show:
    def __init__(self, town):
        self.town = town
        self.sold = 0

    def sell(self, n):
        sold = self.sold + n

naga = Show("Naga")
naga.sell(50)
print(naga.sold)`, solution: `class Show:
    def __init__(self, town):
        self.town = town
        self.sold = 0

    def sell(self, n):
        self.sold += n

naga = Show("Naga")
naga.sell(50)
print(naga.sold)`, hint: 'Without `self.`, a name is only a normal variable. It is gone when the method ends.', done: 'A forgotten `self.` is a common silent mistake in classes.', probe: { code: 'x = Show("Cebu")\nx.sell(2)\nx.sell(3)\nprint(x.sold)', why: 'We sold 2 tickets and then 3 more. The object should add them up to 5.' }, mistakes: [
      [/return\s+self\.sold\s*\+\s*n/, 'This hands the new number to the caller, but the object still keeps the old one. Store it: `self.sold += n`.', `class Show:
    def __init__(self, town):
        self.town = town
        self.sold = 0

    def sell(self, n):
        return self.sold + n

naga = Show("Naga")
naga.sell(50)
print(naga.sold)`] ] }),
    read('Shared by accident', 'A value written directly in the class belongs to the **class**. All objects share it. That is good for something fixed, such as `FEE = 20`.\n\nWith a list it is a trap, the same one as the mutable default: what you append for one show appears in all of them. Create lists in `__init__`, on `self`.', `class Show:
    FEE = 20
    guests = []

    def __init__(self, town):
        self.town = town

naga = Show("Naga")
vigan = Show("Vigan")
naga.guests.append("Rosa")

print(vigan.guests)
print(naga.FEE, vigan.FEE)`),
    fix('Omar booked in Vigan only, but he is on both guest lists. Fix the class. The output should be `[\'Rosa\']` and then `[\'Omar\']`.', { start: `class Show:
    guests = []

    def __init__(self, town):
        self.town = town

    def book(self, name):
        self.guests.append(name)

naga = Show("Naga")
vigan = Show("Vigan")
naga.book("Rosa")
vigan.book("Omar")
print(naga.guests)
print(vigan.guests)`, solution: `class Show:
    def __init__(self, town):
        self.town = town
        self.guests = []

    def book(self, name):
        self.guests.append(name)

naga = Show("Naga")
vigan = Show("Vigan")
naga.book("Rosa")
vigan.book("Omar")
print(naga.guests)
print(vigan.guests)`, hint: 'Each show needs its own list. Where do the values of one object begin?', done: '`__init__` runs once for each object, so each one gets a fresh list.', probe: { code: 'x = Show("Cebu")\nx.book("Mei")\nx.book("Leo")\nprint(x.guests)', why: 'We made another show with two guests, Mei and Leo, and its list was different.' }, mistakes: [
      [/def\s+book[^\n]*\n\s+self\.guests\s*=\s*\[\s*\]/, 'Now the list is emptied with each booking, so only the last guest stays. Create it once, in `__init__`.', `class Show:
    def __init__(self, town):
        self.town = town

    def book(self, name):
        self.guests = []
        self.guests.append(name)

naga = Show("Naga")
naga.book("Rosa")
naga.book("Omar")
print(naga.guests)`],
      [/__init__[^\n]*\n(?:\s+self[^\n]*\n)*\s+guests\s*=\s*\[\s*\]/, 'Without `self.`, this list is gone when `__init__` ends. Write `self.guests = []`.', `class Show:
    def __init__(self, town):
        self.town = town
        guests = []

    def book(self, name):
        self.guests.append(name)

naga = Show("Naga")
naga.book("Rosa")
print(naga.guests)`] ] }),
    read('Methods that guard the values', 'An object can protect itself. If all changes go through a method, the rule stands in one place, and no part of the program can break it.\n\nThis is the real reason for classes: not only values, but values **with their rules**.', `class Show:
    def __init__(self, town, seats):
        self.town = town
        self.seats = seats
        self.sold = 0

    def sell(self, n):
        if self.sold + n > self.seats:
            raise ValueError(f"{self.town} has no room for {n} more")
        self.sold += n

vigan = Show("Vigan", 120)
vigan.sell(118)
try:
    vigan.sell(3)
except ValueError as error:
    print(error)
print(vigan.sold)`),
    write('The tour has a cash box.\n\nWrite the class `CashBox`: it starts with `balance` 0, `put(amount)` adds money, and `take(amount)` takes money out. When there is not enough, `take` raises a ValueError with the message `Only 300 left`, and the balance stays as it is.', { start: `class CashBox:
    

box = CashBox()
box.put(500)
box.take(200)
print(box.balance)
try:
    box.take(900)
except ValueError as error:
    print(error)
print(box.balance)`, solution: `class CashBox:
    def __init__(self):
        self.balance = 0

    def put(self, amount):
        self.balance += amount

    def take(self, amount):
        if amount > self.balance:
            raise ValueError(f"Only {self.balance} left")
        self.balance -= amount

box = CashBox()
box.put(500)
box.take(200)
print(box.balance)
try:
    box.take(900)
except ValueError as error:
    print(error)
print(box.balance)`, hint: 'Three methods, each with `self` first. In `take`, check before you change anything.', done: 'Check first, change after. If the check fails, the object is still in a good state.', probe: { code: `a, b = CashBox(), CashBox()
a.put(50)
a.take(50)
try:
    b.take(1)
except ValueError as e:
    print(e)
print(a.balance, b.balance)`, why: 'We used two boxes at once and took out everything that was in one of them, which must work. Each box needs its own balance, set in `__init__`.' }, mistakes: [
      [/self\.balance\s*-=\s*amount\s*\n\s+if\b/, 'Here the money is taken before the check. After the error, the balance is wrong. Check first.', `class CashBox:
    def __init__(self):
        self.balance = 0

    def put(self, amount):
        self.balance += amount

    def take(self, amount):
        self.balance -= amount
        if self.balance < 0:
            raise ValueError(f"Only {self.balance + amount} left")

box = CashBox()
box.put(500)
box.take(200)
print(box.balance)
try:
    box.take(900)
except ValueError as error:
    print(error)
print(box.balance)`] ] }) ] },

  { id: 'python-2-18', title: 'Dataclasses', summary: 'Less typing for classes that hold data', steps: [
    read('Show me what you are', 'Print an object, and you get something like `<__main__.Show object at 0x...>`. That helps nobody.\n\n`__repr__` returns the text that Python uses instead, also inside lists and in error messages. Like `__init__`, it is called for you.\n\n`!r` in an f-string shows a text with its quotes.', `class Show:
    def __init__(self, town, sold):
        self.town = town
        self.sold = sold

    def __repr__(self):
        return f"Show({self.town!r}, sold={self.sold})"

print(Show("Naga", 150))
print([Show("Vigan", 90), Show("Iloilo", 210)])`),
    write('Give `Van` a `__repr__`, so a van is printed as `Van(Minibus, 15 seats)`.', { start: `class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    

print(Van("Minibus", 15))
print([Van("Old Bertha", 8)])`, solution: `class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def __repr__(self):
        return f"Van({self.name}, {self.seats} seats)"

print(Van("Minibus", 15))
print([Van("Old Bertha", 8)])`, hint: 'A method with only `self`. It must **return** an f-string, not print it.', done: 'When you search for a bug, a clear repr shows you in a second what is in a list.', mistakes: [
      [/__repr__[^\n]*\n\s+print\(/, '`__repr__` must return the text. Python does the printing.', `class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def __repr__(self):
        print(f"Van({self.name}, {self.seats} seats)")

print(Van("Minibus", 15))`],
      [/def\s+__str__/, '`__str__` works for a single van, but inside a list Python uses `__repr__`. With `__repr__` alone, both work.', `class Van:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def __str__(self):
        return f"Van({self.name}, {self.seats} seats)"

print(Van("Minibus", 15))
print([Van("Old Bertha", 8)])`] ] }),
    read('Let Python write the class', 'Many classes mostly hold data. With `@dataclass` above the class, you list the names and types, and Python writes `__init__`, `__repr__` and `==` for you.\n\nA line that starts with `@` is a **decorator**: it adds something to what follows. Fields with a default come last. You can still add your own methods.', `from dataclasses import dataclass

@dataclass
class Show:
    town: str
    seats: int
    sold: int = 0

    def free(self) -> int:
        return self.seats - self.sold

naga = Show("Naga", 200, sold=150)
print(naga)
print(naga.free())
print(naga == Show("Naga", 200, 150))`),
    says('One is a normal class, one is a dataclass. What does this print?', `from dataclasses import dataclass

class Plain:
    def __init__(self, town):
        self.town = town

@dataclass
class Data:
    town: str

print(Plain("Naga") == Plain("Naga"), Data("Naga") == Data("Naga"))`, [
      ['False True', 'Right. A normal class compares **whether it is the same object**. A dataclass compares the values. The first one surprises many people, above all with `in` and `remove`.'],
      ['True True', 'Without help, Python only asks whether both are the same object. Two calls make two objects.'],
      ['False False', 'A dataclass gets a `==` that compares all fields, one by one.'] ]),
    gap('Complete the dataclass. A cost has no note unless somebody writes one.', `from dataclasses import dataclass

___
class Cost:
    what: ___
    amount: int
    note: str ___ ""

print(Cost("Fuel", 2600))`, 'The output shows every field, the empty note too.', [
      [['@dataclass', 'The decorator stands above the class.'], ['dataclass', 'The `@` is missing. Without it, this line does nothing.'], ['def dataclass', '`def` starts a function. Here you need the decorator with `@`.']],
      [['str', 'It is text.'], ['"text"', 'A type is a name such as `str` or `int`.'], ['int', 'Fuel is a text, not a number. Python would not complain, but the hint would be a lie.']],
      [['=', 'The default comes after the `=`.'], ['==', 'Two signs compare. A default needs one.'], [':', 'The colon stands before the type.']] ]),
    read('Lists inside, and values that never change', 'A dataclass refuses `cast: list = []`, so you cannot fall into the old trap. Write `field(default_factory=list)`: a new list for each object.\n\n`@dataclass(frozen=True)` makes objects that cannot be changed. That is good for facts such as a payment. It can also be a key in a dictionary.', `from dataclasses import dataclass, field

@dataclass
class Show:
    town: str
    cast: list[str] = field(default_factory=list)

@dataclass(frozen=True)
class Payment:
    who: str
    amount: int

show = Show("Naga")
show.cast.append("Elif")
print(show, Show("Vigan"))

try:
    Payment("Rosa", 700).amount = 0
except AttributeError as error:
    print(error)`),
    write('Write a dataclass `Box` with a `name` and a list `items`, which is empty at the start. Its method `pack(item)` adds one thing, but not if it is in the box already.', { start: `from dataclasses import dataclass, field



wigs = Box("Wigs")
wigs.pack("red wig")
wigs.pack("red wig")
wigs.pack("comb")
print(wigs)
print(Box("Lights"))`, solution: `from dataclasses import dataclass, field

@dataclass
class Box:
    name: str
    items: list[str] = field(default_factory=list)

    def pack(self, item):
        if item not in self.items:
            self.items.append(item)

wigs = Box("Wigs")
wigs.pack("red wig")
wigs.pack("red wig")
wigs.pack("comb")
print(wigs)
print(Box("Lights"))`, hint: '`items: list[str] = field(default_factory=list)`. The method checks `item not in self.items` first.', done: 'Data, a rule and a readable output, and you wrote no `__init__` at all.', mistakes: [
      [/items\s*:\s*list(\[\w+\])?\s*=\s*(\[\s*\]|list\(\s*\))/, 'A dataclass refuses a list as a default, because all boxes would share it. Write `field(default_factory=list)`.', `from dataclasses import dataclass, field

@dataclass
class Box:
    name: str
    items: list[str] = []

    def pack(self, item):
        if item not in self.items:
            self.items.append(item)

wigs = Box("Wigs")
wigs.pack("comb")
print(wigs)`],
      [/^(?![\s\S]*\bif\b)/, 'The red wig is in the box twice. Check first whether the item is in `self.items` already.', `from dataclasses import dataclass, field

@dataclass
class Box:
    name: str
    items: list[str] = field(default_factory=list)

    def pack(self, item):
        self.items.append(item)

wigs = Box("Wigs")
wigs.pack("red wig")
wigs.pack("red wig")
wigs.pack("comb")
print(wigs)
print(Box("Lights"))`] ] }),
    write('Each cost is a frozen dataclass with `day`, `what` and `amount`. Write the class. The code below then prints the most expensive cost and the total.', { start: `from dataclasses import dataclass
from datetime import date



costs = [Cost(date(2026, 3, 5), "Fuel", 2600),
         Cost(date(2026, 3, 6), "Hotel", 5400),
         Cost(date(2026, 3, 6), "Posters", 650)]
print(max(costs, key=lambda c: c.amount).what)
print(sum(c.amount for c in costs))
print(len(set(costs + costs)))`, solution: `from dataclasses import dataclass
from datetime import date

@dataclass(frozen=True)
class Cost:
    day: date
    what: str
    amount: int

costs = [Cost(date(2026, 3, 5), "Fuel", 2600),
         Cost(date(2026, 3, 6), "Hotel", 5400),
         Cost(date(2026, 3, 6), "Posters", 650)]
print(max(costs, key=lambda c: c.amount).what)
print(sum(c.amount for c in costs))
print(len(set(costs + costs)))`, hint: 'Put `@dataclass(frozen=True)` above the class. The type of `day` is `date`.', done: 'The last line put every cost in twice, and the set kept three. That works because equal frozen objects count as the same.', mistakes: [
      [/@dataclass\s*(\(\s*\))?\s*\n/, 'A set needs values that cannot change. Write `@dataclass(frozen=True)`.', `from dataclasses import dataclass
from datetime import date

@dataclass
class Cost:
    day: date
    what: str
    amount: int

costs = [Cost(date(2026, 3, 5), "Fuel", 2600)]
print(max(costs, key=lambda c: c.amount).what)
print(sum(c.amount for c in costs))
print(len(set(costs + costs)))`],
      [/^(?![\s\S]*@dataclass)/, 'Without the decorator, nobody writes the `__init__`. Put `@dataclass(frozen=True)` above the class.', `from dataclasses import dataclass
from datetime import date

class Cost:
    day: date
    what: str
    amount: int

costs = [Cost(date(2026, 3, 5), "Fuel", 2600)]
print(max(costs, key=lambda c: c.amount).what)`] ] }) ] },

  { id: 'python-2-19', title: 'Objects that stay correct', summary: 'Checks at the start, and properties', steps: [
    read('No bad object can be made', 'A dataclass writes `__init__` for you. To check the values, add `__post_init__`: it runs right after.\n\nIf it raises an error, the object never comes to life. So every Booking that exists is a good one, and no other code has to check again.', `from dataclasses import dataclass

@dataclass
class Booking:
    name: str
    seats: int

    def __post_init__(self):
        if self.seats < 1:
            raise ValueError(f"{self.name}: at least 1 seat")

print(Booking("Rosa Lim", 2))
try:
    Booking("Omar Haddad", 0)
except ValueError as error:
    print(error)`),
    write('Write the dataclass `Cost` with `what` (text) and `amount` (a whole number).\n\nIt must refuse two things with a ValueError: an amount of 0 or less, with the message `amount must be above 0`, and a `what` that is empty or only spaces, with `what is missing`. Check the amount first.', { start: `from dataclasses import dataclass



for what, amount in [("Fuel", 2600), ("Tape", 0), ("  ", 90)]:
    try:
        print(Cost(what, amount))
    except ValueError as error:
        print(error)`, solution: `from dataclasses import dataclass

@dataclass
class Cost:
    what: str
    amount: int

    def __post_init__(self):
        if self.amount <= 0:
            raise ValueError("amount must be above 0")
        if not self.what.strip():
            raise ValueError("what is missing")

for what, amount in [("Fuel", 2600), ("Tape", 0), ("  ", 90)]:
    try:
        print(Cost(what, amount))
    except ValueError as error:
        print(error)`, hint: 'Two checks in `__post_init__`. `.strip()` turns a text of spaces into an empty one, and that counts as false.', done: 'A text of spaces looks empty to people, but not to Python. You caught that too.', probe: { code: `for what, amount in [("", 5), ("Rope", -1), ("Rope", 1), ("", 0)]:
    try:
        print(Cost(what, amount))
    except ValueError as e:
        print(e)`, why: 'We tried other values: an empty text, a negative amount, and an amount of 1, which is fine. Check the amount first.' }, mistakes: [
      [/if\s+(not\s+self\.what\s*:|self\.what\s*==\s*["']{2})/, 'A text of two spaces is not empty for Python. Clean it with `.strip()` before you check.', `from dataclasses import dataclass

@dataclass
class Cost:
    what: str
    amount: int

    def __post_init__(self):
        if self.amount <= 0:
            raise ValueError("amount must be above 0")
        if not self.what:
            raise ValueError("what is missing")

for what, amount in [("Fuel", 2600), ("Tape", 0), ("  ", 90)]:
    try:
        print(Cost(what, amount))
    except ValueError as error:
        print(error)`],
      [/def\s+__init__/, 'If you write `__init__` yourself, the dataclass does not add its own, and you must store every value. Use `__post_init__` for the checks.', `from dataclasses import dataclass

@dataclass
class Cost:
    what: str
    amount: int

    def __init__(self, what, amount):
        if amount <= 0:
            raise ValueError("amount must be above 0")
        if not what.strip():
            raise ValueError("what is missing")

for what, amount in [("Fuel", 2600), ("Tape", 0), ("  ", 90)]:
    try:
        print(Cost(what, amount))
    except ValueError as error:
        print(error)`] ] }),
    says('The free seats are worked out once, at the start. What does this print?', `class Show:
    def __init__(self, seats, sold):
        self.seats = seats
        self.sold = sold
        self.free = seats - sold

show = Show(200, 150)
show.sold = 190
print(show.free)`, [
      ['50', 'Right, and it is wrong: only 10 are left. `free` was stored at the start, and nobody updated it. Do not store what you can work out.'],
      ['10', 'That would be the true number. But `free` is a stored value, and nothing tells it that `sold` has changed.'],
      ['200', '`free` was worked out as 200 - 150 when the show was created.'] ]),
    read('Worked out when you ask', '`@property` turns a method into a value that is worked out each time you read it. You use it without brackets.\n\nSo it can never be out of date. And nobody can overwrite it by accident: `show.free = 5` gives an error.', `from dataclasses import dataclass

@dataclass
class Show:
    seats: int
    sold: int = 0

    @property
    def free(self) -> int:
        return self.seats - self.sold

show = Show(200, 150)
print(show.free)
show.sold = 190
print(show.free)`),
    write('Add two properties to `Show`: `income`, which is sold times price, and `sold_out`, which is `True` when no seat is left.', { start: `from dataclasses import dataclass

@dataclass
class Show:
    town: str
    seats: int
    price: int
    sold: int = 0

    

vigan = Show("Vigan", 120, 300, sold=118)
print(vigan.income, vigan.sold_out)
vigan.sold += 2
print(vigan.income, vigan.sold_out)`, solution: `from dataclasses import dataclass

@dataclass
class Show:
    town: str
    seats: int
    price: int
    sold: int = 0

    @property
    def income(self):
        return self.sold * self.price

    @property
    def sold_out(self):
        return self.sold >= self.seats

vigan = Show("Vigan", 120, 300, sold=118)
print(vigan.income, vigan.sold_out)
vigan.sold += 2
print(vigan.income, vigan.sold_out)`, hint: 'Each one is a method with only `self`, and `@property` above it. A comparison already gives True or False.', done: 'Both values followed the sale by themselves.', probe: { code: 'x = Show("Cebu", 10, 5)\nprint(x.income, x.sold_out)\nx.sold = 10\nprint(x.income, x.sold_out)', why: 'We tried another show, and the values were different. Work them out from `self` each time.' }, mistakes: [
      [/^(?![\s\S]*@property)[\s\S]*def\s+income/, 'Without `@property`, `vigan.income` is the method itself, and you would need brackets. Put `@property` above each method.', `from dataclasses import dataclass

@dataclass
class Show:
    town: str
    seats: int
    price: int
    sold: int = 0

    def income(self):
        return self.sold * self.price

    def sold_out(self):
        return self.sold >= self.seats

vigan = Show("Vigan", 120, 300, sold=118)
print(vigan.income, vigan.sold_out)`] ] }),
    read('Please do not touch', 'A name that starts with an underscore, such as `_moves`, says: this is for the inside of the class. Python does not stop anyone, but professionals respect it.\n\nOffer a method or a property instead. Then you can change the inside later, and all the code outside keeps working.', `class GuestBook:
    def __init__(self):
        self._names = []

    def sign(self, name):
        self._names.append(name.strip().title())

    @property
    def names(self):
        return sorted(self._names)

book = GuestBook()
book.sign(" omar haddad ")
book.sign("CHEN WEI")
print(book.names)`),
    ask('Why does `names` return `sorted(self._names)` and not the list itself?', [
      ['A new list leaves the inside safe', 'Right. If it gave out the real list, anyone could append to it and skip the cleaning in `sign`. And of course the names come out in order.'],
      ['A property cannot return a list', 'It can return anything. The question is whether you want to give away the real list.'],
      ['Names with an underscore cannot be read', 'They can be read. The underscore is only a request.'] ]),
    write('Write a better `CashBox`. It keeps all movements in the list `_moves`.\n\n`put(amount)` stores a positive number, `take(amount)` a negative one. `take` raises a ValueError with the message `not enough money` when too much is taken. The property `balance` adds up the movements.', { start: `class CashBox:
    

box = CashBox()
box.put(500)
box.take(120)
box.put(80)
print(box.balance)
try:
    box.take(461)
except ValueError as error:
    print(error)
print(box.balance)`, solution: `class CashBox:
    def __init__(self):
        self._moves = []

    def put(self, amount):
        self._moves.append(amount)

    def take(self, amount):
        if amount > self.balance:
            raise ValueError("not enough money")
        self._moves.append(-amount)

    @property
    def balance(self):
        return sum(self._moves)

box = CashBox()
box.put(500)
box.take(120)
box.put(80)
print(box.balance)
try:
    box.take(461)
except ValueError as error:
    print(error)
print(box.balance)`, hint: 'Create the list in `__init__`. The property returns `sum(self._moves)`, and `take` can use `self.balance`.', done: 'The balance cannot be wrong, because it comes from the movements. Real bookkeeping works the same way.', probe: { code: `a, b = CashBox(), CashBox()
a.put(10)
a.take(10)
print(a.balance, b.balance, a._moves)`, why: 'We used two boxes and looked at `_moves`. Taking out everything must work, each box needs its own list, and `take` stores a negative number.' }, mistakes: [
      [/self\.balance\s*(=|\+=|-=)(?!=)/, '`balance` is a property, so it cannot be set. Only add to `_moves`, and let the property do the adding.', `class CashBox:
    def __init__(self):
        self._moves = []
        self.balance = 0

    def put(self, amount):
        self.balance += amount

    @property
    def balance(self):
        return sum(self._moves)

box = CashBox()
box.put(500)
print(box.balance)`],
      [/self\.balance\(\)/, 'A property is used without brackets: `self.balance`.', `class CashBox:
    def __init__(self):
        self._moves = []

    def put(self, amount):
        self._moves.append(amount)

    def take(self, amount):
        if amount > self.balance():
            raise ValueError("not enough money")
        self._moves.append(-amount)

    @property
    def balance(self):
        return sum(self._moves)

box = CashBox()
box.put(500)
box.take(120)
print(box.balance)`] ] }) ] },

  { id: 'python-2-20', title: 'Objects that work together', summary: 'Has a, is a, and a clear structure', steps: [
    read('A tour has shows', 'Objects can hold other objects. A Tour keeps a list of Shows and asks each one for its numbers. This is called **composition**, and most programs are built this way.\n\nThe tour does not need to know how a show works out its income. If that changes, the tour stays as it is.', `from dataclasses import dataclass, field

@dataclass
class Show:
    town: str
    price: int
    sold: int

    def income(self):
        return self.sold * self.price

@dataclass
class Tour:
    shows: list[Show] = field(default_factory=list)

    def income(self):
        return sum(show.income() for show in self.shows)

tour = Tour([Show("Naga", 350, 150), Show("Vigan", 300, 90)])
print(tour.income())`),
    write('Finish the class `Tour`. `best()` returns the show with the most tickets sold. `towns()` returns a list of all towns from A to Z.', { start: `from dataclasses import dataclass, field

@dataclass
class Show:
    town: str
    sold: int

@dataclass
class Tour:
    shows: list[Show] = field(default_factory=list)

    

tour = Tour([Show("Vigan", 90), Show("Iloilo", 210), Show("Naga", 150)])
print(tour.best())
print(tour.towns())`, solution: `from dataclasses import dataclass, field

@dataclass
class Show:
    town: str
    sold: int

@dataclass
class Tour:
    shows: list[Show] = field(default_factory=list)

    def best(self):
        return max(self.shows, key=lambda show: show.sold)

    def towns(self):
        return sorted(show.town for show in self.shows)

tour = Tour([Show("Vigan", 90), Show("Iloilo", 210), Show("Naga", 150)])
print(tour.best())
print(tour.towns())`, hint: '`max` with a key for the first one, `sorted` with a loop inside for the second one.', done: 'Everything you learned about keys and comprehensions works with objects too.', probe: { code: 'x = Tour([Show("Cebu", 5), Show("Bohol", 3)])\nprint(x.best(), x.towns())', why: 'We tried another tour, and the answers were different. Work with `self.shows`, not with the variable `tour`.' }, mistakes: [
      [/max\(\s*self\.shows\s*\)/, 'Python does not know which show is greater. Add `key=lambda show: show.sold`.', `from dataclasses import dataclass, field

@dataclass
class Show:
    town: str
    sold: int

@dataclass
class Tour:
    shows: list[Show] = field(default_factory=list)

    def best(self):
        return max(self.shows)

    def towns(self):
        return sorted(show.town for show in self.shows)

tour = Tour([Show("Vigan", 90), Show("Iloilo", 210), Show("Naga", 150)])
print(tour.best())
print(tour.towns())`],
      [/return\s+max\([^\n]*\.sold\s+for/, 'This returns the highest number, but `best` should return the whole show. Use `max` with a `key`.', `from dataclasses import dataclass, field

@dataclass
class Show:
    town: str
    sold: int

@dataclass
class Tour:
    shows: list[Show] = field(default_factory=list)

    def best(self):
        return max(show.sold for show in self.shows)

    def towns(self):
        return sorted(show.town for show in self.shows)

tour = Tour([Show("Vigan", 90), Show("Iloilo", 210), Show("Naga", 150)])
print(tour.best())
print(tour.towns())`] ] }),
    read('A school show is a show', 'With **inheritance**, a class takes over everything from another one: `class SchoolShow(Show)`. You write only what is different.\n\nA method with the same name replaces the old one. `super()` reaches the old version, so you can build on it.\n\nIf the new class has its own `__init__`, call `super().__init__(...)` in it.', `class Show:
    def __init__(self, town, sold):
        self.town = town
        self.sold = sold

    def income(self):
        return self.sold * 350

class SchoolShow(Show):
    def __init__(self, town, sold, school):
        super().__init__(town, sold)
        self.school = school

    def income(self):
        return super().income() // 2

for show in [Show("Naga", 10), SchoolShow("Naga", 10, "Hill School")]:
    print(show.town, show.income())`),
    says('What does this print?', `class Show:
    def price(self):
        return 350
    def poster(self):
        return f"Tickets: {self.price()}"

class Matinee(Show):
    def price(self):
        return 200

print(Matinee().poster())`, [
      ['Tickets: 200', 'Right. `poster` comes from Show, but `self` is a Matinee, so its own `price` is used.'],
      ['Tickets: 350', '`poster` is written in Show, but it asks `self` for the price, and here `self` is a Matinee.'],
      ['An error, because Matinee has no poster', 'Matinee takes over every method of Show that it does not replace.'] ]),
    fix('This stops with an AttributeError: the festival show has no `town`. Fix the class `FestivalShow`, so the program prints `Baguio 180 Lantern Festival`.', { start: `class Show:
    def __init__(self, town, sold):
        self.town = town
        self.sold = sold

class FestivalShow(Show):
    def __init__(self, town, sold, festival):
        self.festival = festival

show = FestivalShow("Baguio", 180, "Lantern Festival")
print(show.town, show.sold, show.festival)`, solution: `class Show:
    def __init__(self, town, sold):
        self.town = town
        self.sold = sold

class FestivalShow(Show):
    def __init__(self, town, sold, festival):
        super().__init__(town, sold)
        self.festival = festival

show = FestivalShow("Baguio", 180, "Lantern Festival")
print(show.town, show.sold, show.festival)`, hint: 'The new `__init__` replaces the old one, so nobody stores the town. Call the old one with `super()`.', done: 'If Show gets another check tomorrow, FestivalShow gets it too.', must: [{ has: /super\(\)\s*\.\s*__init__|Show\.__init__/, why: 'It works, but the same lines are now in two classes. Let the old `__init__` do its part with `super().__init__(town, sold)`.' }], mistakes: [
      [/super\(\)\.__init__\(\s*self/, '`super()` fills in `self` already. Pass only the town and the sold tickets.', `class Show:
    def __init__(self, town, sold):
        self.town = town
        self.sold = sold

class FestivalShow(Show):
    def __init__(self, town, sold, festival):
        super().__init__(self, town, sold)
        self.festival = festival

show = FestivalShow("Baguio", 180, "Lantern Festival")
print(show.town, show.sold, show.festival)`],
      [/super\(\)\.__init__\(\s*\)/, 'The old `__init__` needs its two values. Pass them on: `super().__init__(town, sold)`.', `class Show:
    def __init__(self, town, sold):
        self.town = town
        self.sold = sold

class FestivalShow(Show):
    def __init__(self, town, sold, festival):
        super().__init__()
        self.festival = festival

show = FestivalShow("Baguio", 180, "Lantern Festival")
print(show.town, show.sold, show.festival)`] ] }),
    ask('You write a class `Tour` that works with shows. How should it be connected to `Show`?', [
      ['A Tour keeps a list of shows', 'Right. Say it aloud: a tour **has** shows, a school show **is** a show. "Has" means composition, "is" means inheritance. When in doubt, take composition.'],
      ['`class Tour(Show)`, so it can use its methods', 'Then a tour would have one town and one price, which makes no sense. Inheritance is not a way to borrow code.'],
      ['`class Show(Tour)`, because shows belong to a tour', 'Belonging to something is not the same as being one. A show is not a tour.'] ]),
    read('A bigger program in four layers', 'Before you write a bigger program, sort the work:\n\n**Data**: small classes with their checks. **Calculations**: pure functions that take data and return answers. **Storage**: reading and writing files. **Talking**: input and print, as little as possible.\n\nEach layer uses only the ones before it. Then you can test the first three without typing anything.', `# Data
costs = [("food", 480), ("fuel", 2600), ("food", 320)]

# Calculation: no print, no file
def total(costs, kind=None):
    return sum(n for k, n in costs if kind is None or k == kind)

# Talking
def main():
    print("All:", total(costs))
    print("Food:", total(costs, "food"))

if __name__ == "__main__":
    main()`),
    write('Marcus mixed everything in one function. Split it: `income(sold, price)` returns the number, and `line(town, sold, price)` returns the text and uses `income`. Neither of them prints. The output stays the same.', { start: `def show(town, sold, price):
    total = sold * price
    print(f"{town}: {total:,} pesos")

show("Naga", 150, 350)
show("Vigan", 90, 300)`, solution: `def income(sold, price):
    return sold * price

def line(town, sold, price):
    return f"{town}: {income(sold, price):,} pesos"

print(line("Naga", 150, 350))
print(line("Vigan", 90, 300))`, hint: 'First the calculation, then the text. Only the last two lines of the program print.', done: 'Now each part can be tested, and the text can go into a file or an email as well.', probe: { code: 'print(income(3, 100), "|", line("Cebu", 20, 100))', why: 'We called `income` and `line` ourselves. Both must **return** their answer, and they must not print anything.' }, mistakes: [
      [/def\s+line[^\n]*\n(\s+[^\n]*\n)*?\s+print\(/, '`line` still prints. Let it return the text, and print where you call it.', `def income(sold, price):
    return sold * price

def line(town, sold, price):
    print(f"{town}: {income(sold, price):,} pesos")

print(line("Naga", 150, 350))
print(line("Vigan", 90, 300))`] ] }) ] },
] }
