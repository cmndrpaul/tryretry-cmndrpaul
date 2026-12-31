import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const status = `class Status(Enum):
    OPEN = "open"
    APPROVED = "approved"
    REFUSED = "refused"
`
const queueUse = `
queue = Queue()
queue.add("T-2041")
queue.add("T-2042")
print(len(queue), "T-2041" in queue, "T-9999" in queue)
for number in queue:
    print(number)`
const money = `from dataclasses import dataclass

@dataclass(frozen=True)
class Money:
    amount: int
    currency: str
`
const moneyUse = `
print(Money(2500, "PHP") + Money(900, "PHP"))
for other in [Money(10, "USD"), 5]:
    try:
        print(Money(2500, "PHP") + other)
    except (ValueError, TypeError) as error:
        print(type(error).__name__)`
const describeUse = `
events = [
    {"type": "payment", "amount": 2500},
    {"type": "payment", "amount": 0},
    {"type": "missed", "days": 12},
    {"type": "birthday"},
]
for event in events:
    print(describe(event))`

export const unit3: Unit = { title: 'Types that say more', lessons: [
  { id: 'python-3-11', title: 'Fixed choices and shapes', summary: 'Enum, Literal and TypedDict', steps: [
    read('A list of allowed values', 'The status of a loan is text, and somebody writes `"aproved"`. Python does not complain. The loan is then missing from every list.\n\nAn **Enum** names all allowed values once. A typing mistake such as `Status.APROVED` is an error at once. `Status("open")` finds the member for a value, and an unknown text raises a ValueError.', `from enum import Enum

${status}
loan = Status.OPEN
print(loan is Status.OPEN)
print(loan.name, loan.value)
print(Status("refused"))
print([s.value for s in Status])`),
    says('What does this print?', `from enum import Enum

class Status(Enum):
    APPROVED = "approved"

print(Status.APPROVED == "approved", Status.APPROVED.value == "approved")`, [
      ['False True', 'Right. A member is not the same as its text, and Python compares them without a warning. Turn text into a Status when it comes in, and compare only members after that.'],
      ['True True', 'The member and the text are two different things. Only `.value` is the text.'],
      ['An error, because the types are different', '`==` between different types is allowed. Here it is never true, and Python gives no warning.'] ]),
    fix('Two loans were approved, but the program counts 0. The rows come from a file, so their status is text. Fix it by turning the text into a `Status`.', { start: `from enum import Enum

${status}
rows = [{"id": "T-1", "status": "approved"},
        {"id": "T-2", "status": "refused"},
        {"id": "T-3", "status": "approved"}]

print(sum(row["status"] == Status.APPROVED for row in rows))`, solution: `from enum import Enum

${status}
rows = [{"id": "T-1", "status": "approved"},
        {"id": "T-2", "status": "refused"},
        {"id": "T-3", "status": "approved"}]

print(sum(Status(row["status"]) is Status.APPROVED for row in rows))`, hint: '`Status("approved")` gives the member `Status.APPROVED`.', done: 'A second gain: if a row says `aproved`, `Status(...)` now stops with an error instead of leaving the loan out.', must: [{ has: /Status\(/, why: 'The number is right. But turn the text into a member with `Status(...)`, so that a wrong text in the file is noticed.' }], mistakes: [
      [/Status\.APPROVED\)|Status\[/, 'Square brackets look for the **name** `APPROVED`. To find a member by its value, use round brackets: `Status(row["status"])`.', `from enum import Enum

${status}
rows = [{"id": "T-1", "status": "approved"},
        {"id": "T-2", "status": "refused"},
        {"id": "T-3", "status": "approved"}]

print(sum(Status[row["status"]] is Status.APPROVED for row in rows))`] ] }),
    write('Write `read_status(text)`. It ignores spaces around the text and capital letters, and returns the member of `Status`.\n\nFor an unknown text, it raises a ValueError that also names the choices: `Unknown status: paid. Use open, approved, refused`.', { start: `from enum import Enum

${status}
def read_status(text):
    

print(read_status(" Approved "))
try:
    read_status("paid")
except ValueError as error:
    print(error)`, solution: `from enum import Enum

${status}
def read_status(text):
    try:
        return Status(text.strip().lower())
    except ValueError:
        choices = ", ".join(s.value for s in Status)
        message = f"Unknown status: {text}. Use {choices}"
        raise ValueError(message) from None

print(read_status(" Approved "))
try:
    read_status("paid")
except ValueError as error:
    print(error)`, hint: 'Clean the text, then try `Status(...)`. In the `except`, build the list of choices with `", ".join(s.value for s in Status)` and raise your own error.', done: 'The message is made from the Enum, so it stays right when a status is added. `from None` leaves the first, less helpful error out of the traceback.', probe: { code: `class Status(Enum):
    CLOSED = "closed"
    LATE = "late"

print(read_status("LATE").name)
try:
    read_status("x")
except ValueError as e:
    print(e)`, why: 'We changed the members of `Status`, and the message still named the old ones. Build the choices with a loop over `Status`.' }, mistakes: [
      [/raise\s+ValueError\(f?["'][^"'\n]*Use open, approved, refused/, 'The message is right today. But when somebody adds a status, it will be wrong. Build the choices with a loop over `Status`.', `from enum import Enum

${status}
def read_status(text):
    try:
        return Status(text.strip())
    except ValueError:
        raise ValueError(f"Unknown status: {text}. Use open, approved, refused")

print(read_status(" Approved "))`],
      [/^(?![\s\S]*(lower|casefold))/, '`Approved` has a capital letter, but the value is `approved`. Add `.lower()`.', `from enum import Enum

${status}
def read_status(text):
    return Status(text.strip())

print(read_status(" Approved "))`] ] }),
    read('The shape of a dictionary', 'Data from JSON arrives as a dictionary. `TypedDict` writes down which keys it has and which types. `NotRequired` marks a key that can be missing.\n\n`Literal["email", "letter"]` allows exactly these texts, which is lighter than an Enum.\n\nPython does not check any of this when it runs. A **type checker** such as `mypy` or `pyright` reads your code and finds the mistakes before you start it.', `from typing import Literal, NotRequired, TypedDict

class Applicant(TypedDict):
    name: str
    income: int
    contact: Literal["email", "letter"]
    note: NotRequired[str]

def greet(person: Applicant) -> str:
    return f"Dear {person['name']}"

ines: Applicant = {"name": "Ines Duarte", "income": 31000,
                   "contact": "letter"}
print(greet(ines))`),
    ask('This line is in your program. Who notices the mistake?', [
      ['Only a type checker, before the program runs', 'Right. Python builds the dictionary and goes on. The missing `income` would show up later as a KeyError, maybe far away. In VS Code, the checker can run while you type.'],
      ['Python stops with a TypeError', 'Type hints are ignored when the program runs, and a TypedDict is a normal dictionary.'],
      ['Nobody, hints are only comments', 'Python ignores them, but type checkers read them. Many teams run one before every change goes in.'] ], { code: 'kofi: Applicant = {"name": "Kofi Mensah", "contact": "fax"}' }),
    write('JSON cannot store an Enum. Write `save(loan)`, which returns JSON text with the **value** of the status, and `load(text)`, which gives back the same dictionary with a real `Status`.\n\nThe dictionary that was passed in must not change.', { start: `import json
from enum import Enum

${status}
def save(loan):
    

def load(text):
    

loan = {"id": "T-2041", "status": Status.REFUSED}
text = save(loan)
print(text)
print(load(text) == loan, load(text)["status"])`, solution: `import json
from enum import Enum

${status}
def save(loan):
    return json.dumps({**loan, "status": loan["status"].value})

def load(text):
    loan = json.loads(text)
    loan["status"] = Status(loan["status"])
    return loan

loan = {"id": "T-2041", "status": Status.REFUSED}
text = save(loan)
print(text)
print(load(text) == loan, load(text)["status"])`, hint: '`{**loan, "status": ...}` makes a new dictionary with one value replaced. When loading, `Status(...)` turns the text back.', done: 'Text on the outside, real types on the inside. The two functions are the border between them.', probe: { code: `x = {"id": "T-7", "status": Status.OPEN, "amount": 5}
t = save(x)
print(x, t, load(t) == x)`, why: 'We tried a loan with one more key, and looked whether the original stayed the same. Copy all keys, and change only the copy.' }, mistakes: [
      [/loan\[["']status["']\]\s*=\s*loan\[["']status["']\]\.value/, 'This changes the dictionary of the caller, so the comparison at the end fails. Make a new dictionary: `{**loan, "status": ...}`.', `import json
from enum import Enum

${status}
def save(loan):
    loan["status"] = loan["status"].value
    return json.dumps(loan)

def load(text):
    loan = json.loads(text)
    loan["status"] = Status(loan["status"])
    return loan

loan = {"id": "T-2041", "status": Status.REFUSED}
text = save(loan)
print(text)
print(load(text) == loan, load(text)["status"])`],
      [/dumps\(\s*loan\s*\)/, 'JSON does not know what a `Status` is. Store its `.value`, in a new dictionary.', `import json
from enum import Enum

${status}
def save(loan):
    return json.dumps(loan)

def load(text):
    return json.loads(text)

loan = {"id": "T-2041", "status": Status.REFUSED}
print(save(loan))`] ] }) ] },

  { id: 'python-3-12', title: 'Objects that feel built in', summary: 'len, in, for, + and == on your classes', steps: [
    read('Methods that Python calls', 'You know `__init__` and `__repr__`. There are more of these methods with two underscores on each side. Python calls them for its own syntax.\n\n`len(x)` calls `__len__`, `for` calls `__iter__`, and `a in x` calls `__contains__`. With them, your objects work like lists, and people know how to use them without reading a manual.', `class Ledger:
    def __init__(self, *amounts):
        self._amounts = list(amounts)

    def __len__(self):
        return len(self._amounts)

    def __iter__(self):
        return iter(self._amounts)

march = Ledger(2500, 1800, 900)
print(len(march), sum(march), max(march))
print(sorted(march))
print(1800 in march)`),
    write('Finish the class `Queue` for waiting applications. `add(number)` puts one at the end.\n\n`len(queue)`, `number in queue` and a `for` loop should work.', { start: `class Queue:
    def __init__(self):
        self._items = []

    def add(self, number):
        self._items.append(number)

    
${queueUse}`, solution: `class Queue:
    def __init__(self):
        self._items = []

    def add(self, number):
        self._items.append(number)

    def __len__(self):
        return len(self._items)

    def __iter__(self):
        return iter(self._items)

    def __contains__(self, number):
        return number in self._items
${queueUse}`, hint: 'Three methods: `__len__`, `__iter__` and `__contains__`. Each one passes the work on to `self._items`. An iterator comes from `iter(...)`.', done: 'With `__iter__` alone, `in` would work too, because Python then walks through the items. Your own `__contains__` can be faster.', probe: { code: `q = Queue()
print(len(q), list(q), "x" in q)
q.add("x")
print([a + b for a in q for b in q], len(q))`, why: 'We tried an empty queue, and two loops at the same time over one queue. `__iter__` must give a **new** iterator each time.' }, mistakes: [
      [/def\s+__iter__[^\n]*\n\s+return\s+self\._items\s*$/m, '`__iter__` must return an iterator, and a list is not one. Write `iter(self._items)`.', `class Queue:
    def __init__(self):
        self._items = []

    def add(self, number):
        self._items.append(number)

    def __len__(self):
        return len(self._items)

    def __iter__(self):
        return self._items
${queueUse}`],
      [/def\s+(len|iter|contains|_len_|_iter_)\s*\(/, 'The names need two underscores on each side, such as `__len__`. Otherwise Python does not find them.', `class Queue:
    def __init__(self):
        self._items = []

    def add(self, number):
        self._items.append(number)

    def len(self):
        return len(self._items)
${queueUse}`] ] }),
    fix('A queue is passed in, but the number does not arrive in it: the program prints `0`. An object with `__len__` counts as **false** when its length is 0. Fix `register`, so it prints `1`.', { start: `class Queue:
    def __init__(self):
        self.items = []

    def __len__(self):
        return len(self.items)

def register(number, queue=None):
    queue = queue or Queue()
    queue.items.append(number)
    return queue

monday = Queue()
register("T-2041", monday)
print(len(monday))`, solution: `class Queue:
    def __init__(self):
        self.items = []

    def __len__(self):
        return len(self.items)

def register(number, queue=None):
    if queue is None:
        queue = Queue()
    queue.items.append(number)
    return queue

monday = Queue()
register("T-2041", monday)
print(len(monday))`, hint: '`queue or Queue()` replaces everything that counts as false. You want to replace only `None`.', done: 'You met this with prices of 0. As soon as a class has `__len__`, its empty objects have the same trap.', probe: { code: 'print(len(register("T-1")), len(register("T-2")))', why: 'Without a queue, each call must still make a new one. Create it inside the function when `queue` is None.' }, mistakes: [
      [/if\s+not\s+queue\s*:/, '`not queue` is also true for an empty queue. Ask `if queue is None:`.', `class Queue:
    def __init__(self):
        self.items = []

    def __len__(self):
        return len(self.items)

def register(number, queue=None):
    if not queue:
        queue = Queue()
    queue.items.append(number)
    return queue

monday = Queue()
register("T-2041", monday)
print(len(monday))`] ] }),
    read('Operators, and saying "not me"', '`a + b` calls `a.__add__(b)`, `a < b` calls `__lt__`, and `a == b` calls `__eq__`.\n\nWhen your class cannot handle the other value, **return** `NotImplemented`. It is a special value, not an error. Python then asks the other object, and raises a TypeError if nobody knows how.\n\nThe result is a new object. Neither `a` nor `b` changes.', `class Days:
    def __init__(self, n):
        self.n = n

    def __add__(self, other):
        if not isinstance(other, Days):
            return NotImplemented
        return Days(self.n + other.n)

    def __repr__(self):
        return f"Days({self.n})"

print(Days(30) + Days(12))
try:
    Days(30) + 12
except TypeError as error:
    print(error)`),
    write('Give `Money` a `+`. Two amounts in the same currency give a new `Money`.\n\nDifferent currencies raise a ValueError. Anything that is not `Money` should lead to a TypeError, so return `NotImplemented`.', { start: `${money}
    
${moneyUse}`, solution: `${money}
    def __add__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        if other.currency != self.currency:
            raise ValueError(f"{self.currency} and {other.currency}")
        return Money(self.amount + other.amount, self.currency)
${moneyUse}`, hint: 'First `isinstance(other, Money)`, then the currency, then the new object.', done: 'Pesos and dollars can never be added by mistake again. A plain number would have done it without a word.', probe: { code: `a = Money(1, "EUR")
b = a + Money(2, "EUR")
print(a, b, a.__add__(3) is NotImplemented)`, why: 'We tried euros, looked whether the first amount stayed the same, and added a plain number. For that, `__add__` should return `NotImplemented`.' }, mistakes: [
      [/raise\s+NotImplemented/, '`NotImplemented` is a value, not an error. Use `return NotImplemented`, and Python raises the TypeError for you.', `${money}
    def __add__(self, other):
        if not isinstance(other, Money):
            raise NotImplemented
        if other.currency != self.currency:
            raise ValueError("currencies")
        return Money(self.amount + other.amount, self.currency)

print(Money(2500, "PHP") + Money(900, "PHP"))
print(Money(2500, "PHP") + 5)`],
      [/self\.amount\s*\+=/, 'This tries to change the first amount. `a + b` should make a new `Money` and leave both as they are.', `${money}
    def __add__(self, other):
        self.amount += other.amount
        return self

print(Money(2500, "PHP") + Money(900, "PHP"))`],
      [/^(?![\s\S]*isinstance)/, 'For the plain number 5, `other.currency` does not exist, so you get an AttributeError. Check with `isinstance(other, Money)` first, and return `NotImplemented`.', `${money}
    def __add__(self, other):
        if other.currency != self.currency:
            raise ValueError("currencies")
        return Money(self.amount + other.amount, self.currency)
${moneyUse}`] ] }),
    says('Two member objects with the same number should be equal. What happens in the last line?', `class Member:
    def __init__(self, number):
        self.number = number

    def __eq__(self, other):
        return self.number == other.number

print(Member(7) == Member(7))
try:
    print(len({Member(7), Member(7)}))
except TypeError as error:
    print("TypeError")`, [
      ['True, TypeError', 'Right. A class with its own `__eq__` loses its `__hash__`, so its objects cannot be in a set or be a key. Equal objects need the same hash, and Python cannot know which one. Add `def __hash__(self): return hash(self.number)`, or use a frozen dataclass, which does both.'],
      ['True, 1', 'That is what you would want. But the set needs `__hash__`, and Python removed it when you wrote `__eq__`.'],
      ['True, 2', 'Without `__eq__`, that would be right: two objects, two entries. With it, Python refuses to guess.'] ]) ] },

  { id: 'python-3-13', title: 'Promises between classes', summary: 'Abstract classes, protocols, generics', steps: [
    read('A class with gaps', 'All checks should have a method `passes`. An **abstract base class** writes this down. It inherits from `ABC` and marks the gaps with `@abstractmethod`.\n\nA class that forgets one cannot make objects. You learn it at the start, not in the middle of a loan. The base class can also hold real methods that all of them share.', `from abc import ABC, abstractmethod

class Check(ABC):
    @abstractmethod
    def passes(self, app) -> bool: ...

    def report(self, app):
        word = "ok" if self.passes(app) else "problem"
        return f"{type(self).__name__}: {word}"

class LowIncome(Check):
    def pases(self, app):
        return app["income"] >= 15000

try:
    LowIncome()
except TypeError as error:
    print(error)`),
    write('Write two checks as subclasses of `Check`. `MaxAmount(limit)` passes when `app["amount"]` is not above the limit. `NoLate()` passes when `app["late"]` is 0.', { start: `from abc import ABC, abstractmethod

class Check(ABC):
    @abstractmethod
    def passes(self, app) -> bool: ...

    def report(self, app):
        word = "ok" if self.passes(app) else "problem"
        return f"{type(self).__name__}: {word}"



app = {"amount": 45000, "late": 0}
for check in [MaxAmount(40000), MaxAmount(45000), NoLate()]:
    print(check.report(app))`, solution: `from abc import ABC, abstractmethod

class Check(ABC):
    @abstractmethod
    def passes(self, app) -> bool: ...

    def report(self, app):
        word = "ok" if self.passes(app) else "problem"
        return f"{type(self).__name__}: {word}"

class MaxAmount(Check):
    def __init__(self, limit):
        self.limit = limit

    def passes(self, app):
        return app["amount"] <= self.limit

class NoLate(Check):
    def passes(self, app):
        return app["late"] == 0

app = {"amount": 45000, "late": 0}
for check in [MaxAmount(40000), MaxAmount(45000), NoLate()]:
    print(check.report(app))`, hint: 'Write `class MaxAmount(Check):`. It needs an `__init__` that stores the limit. Both need `passes(self, app)`.', done: 'You wrote only what is different. `report` came from the base class and calls your `passes`.', probe: { code: 'print(isinstance(NoLate(), Check), MaxAmount(5).passes({"amount": 6}), NoLate().passes({"late": 2}))', why: 'We tried other applications, and asked whether your checks are a `Check`. Inherit from it, and return True or False.' }, mistakes: [
      [/class\s+(MaxAmount|NoLate)\s*(\(\s*\))?\s*:/, 'The class does not inherit from `Check`, so it has no `report`. Write `class NoLate(Check):`.', `from abc import ABC, abstractmethod

class Check(ABC):
    @abstractmethod
    def passes(self, app) -> bool: ...

    def report(self, app):
        return "ok" if self.passes(app) else "problem"

class NoLate:
    def passes(self, app):
        return app["late"] == 0

print(NoLate().report({"late": 0}))`] ] }),
    read('It fits if it has the method', 'With a **Protocol**, a class does not have to inherit from anything. It fits when it has the right methods. That is how Python already treats everything with `__len__` or `__iter__`.\n\nThis helps with classes that you cannot change, such as those from a package. The type checker compares the shapes. When the program runs, Python does not check them.', `from typing import Protocol

class Bureau(Protocol):
    def score(self, member: str) -> int: ...

class CityBureau:
    def score(self, member: str) -> int:
        return 720

class PracticeBureau:
    def score(self, member: str) -> int:
        return 500

def is_safe(bureau: Bureau, member: str) -> bool:
    return bureau.score(member) >= 600

print(is_safe(CityBureau(), "Hana Suzuki"))
print(is_safe(PracticeBureau(), "Hana Suzuki"))`),
    ask('You use a class `SmsGateway` from a package. It has `send(to, text)`. Your own `Letter` class has the same method. How do you write down that a function takes either of them?', [
      ['A `Protocol` with a method `send`', 'Right. Both fit without a change, and the type checker can prove it.'],
      ['An abstract class `Sender`, and both inherit from it', '`Letter` could, but you cannot change `SmsGateway`: the next update of the package would undo it. Abstract classes are good when all the classes are yours and share code.'],
      ['`SmsGateway | Letter` in the hint', 'That works for these two. But every new way to send needs a change in all the hints, and the function does not say what it really needs.'] ]),
    read('One function, any type', 'What does `first_match` return? That depends on the list: a text for texts, a dictionary for dictionaries. `[T]` after the name introduces a stand-in for a type. This is called a **generic** function.\n\n`Callable[[T], bool]` is a function that takes a T and returns True or False.\n\nThis way of writing needs Python 3.12. In older code you see `T = TypeVar("T")`.', `from collections.abc import Callable, Iterable

def first_match[T](items: Iterable[T],
                   test: Callable[[T], bool]) -> T | None:
    return next((x for x in items if test(x)), None)

print(first_match([900, 2500, 4000], lambda n: n > 1000))
print(first_match(["Kofi", "Linh"], lambda s: s.startswith("L")))
print(first_match([900], lambda n: n > 1000))`),
    gap('Complete the hints. `split_by` puts every item into one of two lists.', `from collections.abc import Callable

def split_by[T](items: list[T], test: ___) -> tuple[___, list[T]]:
    good = [x for x in items if test(x)]
    bad = [x for x in items if not test(x)]
    return good, bad

print(split_by([900, 2500, 1800], lambda n: n > 1000))`, 'From these hints, an editor knows that a list of numbers gives two lists of numbers.', [
      [['Callable[[T], bool]', 'It takes one item and answers True or False.'], ['Callable[bool, T]', 'The inputs come first, in their own square brackets. The result comes last.'], ['bool', 'The function calls `test(x)`, so it must be a function, not a True or False.']],
      [['list[T]', 'The good items have the same type as the items that came in.'], ['list[bool]', 'The list holds the items themselves, not the answers of the test.'], ['T', 'A whole list comes back, not one item.']] ]),
    write('Write `best(items, score)` with type hints for any type T. `score` turns an item into a number. The function returns the item with the highest score, or `None` for an empty list.', { start: `from collections.abc import Callable



offers = [{"bank": "A", "rate": 7}, {"bank": "B", "rate": 5}]
print(best(offers, lambda o: -o["rate"]))
print(best(["Linh Pham", "Ines"], len))
print(best([], len))`, solution: `from collections.abc import Callable

def best[T](items: list[T], score: Callable[[T], int]) -> T | None:
    return max(items, key=score, default=None)

offers = [{"bank": "A", "rate": 7}, {"bank": "B", "rate": 5}]
print(best(offers, lambda o: -o["rate"]))
print(best(["Linh Pham", "Ines"], len))
print(best([], len))`, hint: '`def best[T](items: list[T], score: Callable[[T], int]) -> T | None:`. `max` takes a `key` and a `default`.', done: 'The same function works for offers, names and anything else, and the hints say exactly how the types belong together.', must: [{ has: /def\s+best\s*\[\s*T\s*\]|TypeVar/, why: 'It works. Now add the stand-in for the type: `def best[T](...)`.' }, { has: /->\s*(T\s*\|\s*None|None\s*\|\s*T|Optional\[T\])/, why: 'It works. Finish the hint for the result: it is a `T` or None.' }, { has: /Callable\s*\[/, why: 'It works. Write a hint for `score` too: `Callable[[T], int]`.' }], mistakes: [
      [/^(?![\s\S]*(default|if\b))/, 'For an empty list, `max` stops with a ValueError. Add `default=None`.', `from collections.abc import Callable

def best[T](items: list[T], score: Callable[[T], int]) -> T | None:
    return max(items, key=score)

print(best([], len))`] ] }) ] },

  { id: 'python-3-14', title: 'match', summary: 'Choose by the shape of the data', steps: [
    read('Look at the shape', '`match` compares a value with patterns, from top to bottom, and runs the first one that fits.\n\nA dictionary pattern asks for certain keys and values, and `{"amount": n}` puts the value into `n` at the same time. Other keys may be there too. `if` after a pattern adds a condition, and `_` fits everything.', `def describe(event):
    match event:
        case {"type": "loan", "amount": n} if n > 50000:
            return f"large loan of {n}"
        case {"type": "loan", "amount": n}:
            return f"loan of {n}"
        case {"type": "closed" | "ended"}:
            return "finished"
        case _:
            return "unknown"

print(describe({"type": "loan", "amount": 80000}))
print(describe({"type": "loan", "amount": 9000, "id": "T-1"}))
print(describe({"type": "ended"}))
print(describe({"tpye": "loan"}))`),
    write('Write `describe(event)` with `match`.\n\nA payment above 0 gives `paid 2500`. Any other payment gives `strange payment`. A `missed` event gives `late by 12 days`. Everything else gives `unknown event`.', { start: `def describe(event):
    match event:
        
${describeUse}`, solution: `def describe(event):
    match event:
        case {"type": "payment", "amount": n} if n > 0:
            return f"paid {n}"
        case {"type": "payment"}:
            return "strange payment"
        case {"type": "missed", "days": d}:
            return f"late by {d} days"
        case _:
            return "unknown event"
${describeUse}`, hint: 'Four cases. The stricter one comes first: a payment with `if n > 0`. After it, `{"type": "payment"}` catches all other payments, also one without an amount.', done: 'With `if` you would need `event.get("type")`, then a check whether the key is there, then the comparison. Here the pattern does all three.', must: [{ has: /\bmatch\s+\w+\s*:/, why: 'The output is right. Now write it with `match`, and compare how it reads.' }], probe: { code: `for e in [{"type": "payment"}, {"type": "payment", "amount": -5}, {"type": "missed", "days": 1, "id": 3}, {}]:
    print(describe(e))`, why: 'We tried a payment without an amount, a negative one, a missed event with more keys, and an empty event.' }, mistakes: [
      [/case\s+\{["']type["']:\s*["']payment["']\}[\s\S]*case\s+\{["']type["']:\s*["']payment["'],\s*["']amount/, 'The first pattern that fits wins, and `{"type": "payment"}` fits every payment. Put the stricter one first.', `def describe(event):
    match event:
        case {"type": "payment"}:
            return "strange payment"
        case {"type": "payment", "amount": n} if n > 0:
            return f"paid {n}"
        case {"type": "missed", "days": d}:
            return f"late by {d} days"
        case _:
            return "unknown event"
${describeUse}`] ] }),
    read('Lists and objects', 'A pattern in square brackets fits a list with that many values. `*rest` takes all the others.\n\nA pattern such as `Loan(status="open")` asks whether it is a Loan **and** whether its values fit. This works with your dataclasses right away.', `from dataclasses import dataclass

@dataclass
class Loan:
    number: str
    status: str

def answer(command):
    match command.split():
        case ["quit"]:
            return "bye"
        case ["show", number]:
            return f"showing {number}"
        case ["note", number, *words]:
            return f"{number}: {' '.join(words)}"
        case _:
            return "please try again"

print(answer("show T-7"))
print(answer("note T-7 call back on Monday"))
print(answer("show"))

match Loan("T-7", "open"):
    case Loan(status="open", number=n):
        print(n, "is open")`),
    write('Write `run(command, loans)` for the desk. `loans` is a dictionary of number to status.\n\n`approve T-1` sets the status to `approved` and returns `ok`. `refuse T-1 income too low` needs at least one word of reason: it sets `refused: income too low` and returns `ok`. Everything else changes nothing and returns `not understood`, also when the number is unknown.', { start: `def run(command, loans):
    match command.split():
        

loans = {"T-1": "open", "T-2": "open"}
print(run("approve T-1", loans))
print(run("refuse T-2 income too low", loans))
print(run("refuse T-1", loans), "|", run("approve T-9", loans))
print(loans)`, solution: `def run(command, loans):
    match command.split():
        case ["approve", number] if number in loans:
            loans[number] = "approved"
        case ["refuse", number, first, *more] if number in loans:
            loans[number] = "refused: " + " ".join([first, *more])
        case _:
            return "not understood"
    return "ok"

loans = {"T-1": "open", "T-2": "open"}
print(run("approve T-1", loans))
print(run("refuse T-2 income too low", loans))
print(run("refuse T-1", loans), "|", run("approve T-9", loans))
print(loans)`, hint: 'Put `if number in loans` behind the patterns. `["refuse", number, first, *more]` fits only when there is at least one word of reason. Join them with `" ".join([first, *more])`.', done: 'A refusal without a reason is not possible. Nobody has to remember that rule, because the pattern asks for it.', probe: { code: `x = {"T-5": "open"}
print(run("refuse T-5 late", x), x)
print(run("refuse T-6 late", x), run("approve", x), run("", x), run("approve T-5 now", x), x)`, why: 'We tried a reason with one word, an unknown number, an empty command, and one with too many words. Only correct commands may change something.' }, mistakes: [
      [/case\s+\["refuse",\s*number,\s*\*(\w+)\](?!\s*if[^\n]*\1)/, '`*words` also fits zero words, so `refuse T-1` goes through without a reason. Ask for one word first: `["refuse", number, first, *more]`.', `def run(command, loans):
    match command.split():
        case ["approve", number] if number in loans:
            loans[number] = "approved"
        case ["refuse", number, *words] if number in loans:
            loans[number] = "refused: " + " ".join(words)
        case _:
            return "not understood"
    return "ok"

loans = {"T-1": "open", "T-2": "open"}
print(run("approve T-1", loans))
print(run("refuse T-2 income too low", loans))
print(run("refuse T-1", loans), "|", run("approve T-9", loans))
print(loans)`],
      [/^(?![\s\S]*(in\s+loans|loans\.get))/, 'T-9 does not exist, but it is added to the dictionary. Ask `if number in loans` in the case.', `def run(command, loans):
    match command.split():
        case ["approve", number]:
            loans[number] = "approved"
        case ["refuse", number, first, *more]:
            loans[number] = "refused: " + " ".join([first, *more])
        case _:
            return "not understood"
    return "ok"

loans = {"T-1": "open", "T-2": "open"}
print(run("approve T-1", loans))
print(run("refuse T-2 income too low", loans))
print(run("refuse T-1", loans), "|", run("approve T-9", loans))
print(loans)`] ] }),
    says('The names `OPEN` and `CLOSED` hold the two words. What does this print?', `OPEN = "open"
CLOSED = "closed"

def button(status):
    match status:
        case "new":
            return "start"
        case OPEN:
            return "pay"

print(button("closed"), OPEN)`, [
      ['pay open', 'Right, and it is wrong for a closed loan. A single name in a pattern is not compared. It **takes** the value, whatever it is, so this case fits everything.'],
      ['None open', 'That was the plan: no case for closed. But `case OPEN` does not look at the variable `OPEN`. It makes a new local one and always fits.'],
      ['pay closed', 'The pattern puts the value into a local variable of the function. The one outside stays as it is.'] ]),
    fix('This should print `pay`, then `None`. But a refused loan gets the pay button too. Python compares a name in a pattern only when it has a **dot**. Use the Enum.', { start: `from enum import Enum

${status}
approved = Status.APPROVED

def button(status):
    match status:
        case approved:
            return "pay"

print(button(Status.APPROVED))
print(button(Status.REFUSED))`, solution: `from enum import Enum

${status}
def button(status):
    match status:
        case Status.APPROVED:
            return "pay"

print(button(Status.APPROVED))
print(button(Status.REFUSED))`, hint: 'Write the member with its dot in the case: `Status.` and the name.', done: 'In a pattern, a dot means compare, and a single name means take. This is one more reason to have an Enum.', must: [{ has: /case\s+[^\n]*Status\.APPROVED/, why: 'The output is right. Now write the pattern with the dotted name: `case Status.APPROVED:`.' }], mistakes: [
      [/case\s+["']/, 'This compares with a text, but the status is a member of the Enum, so nothing fits. Write `case Status.APPROVED:`.', `from enum import Enum

${status}
def button(status):
    match status:
        case "approved":
            return "pay"

print(button(Status.APPROVED))
print(button(Status.REFUSED))`] ] }),
    ask('When is `match` the better choice?', [
      ['Events from a file, each kind with its own keys', 'Right. The pattern checks the kind and the keys, and takes the values out, all in one line.'],
      ['Finding the fee for one of 40 kinds of loans', 'That is a lookup by one word. A dictionary is shorter, and it can come from a file.'],
      ['Asking whether an income is above 15000', 'One condition is a plain `if`. `match` would only add lines.'] ]) ] },
] }
