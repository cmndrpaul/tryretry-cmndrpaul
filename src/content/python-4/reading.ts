import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Lesson } from '../types.ts'

const notices = `class Notice:
    def text(self) -> str:
        return "careful"

class Storm(Notice):
    def text(self) -> str:
        return "stay at home"
`
const historyUse = `
temps = History[int](3)
for t in [14, 13, 11, 9]:
    temps.add(t)
print(temps.latest(), temps.all())
names = History[str](2)
print(names.latest())`
const fieldUse = `
class Reading:
    wind = Between(0, 300)
    degrees = Between(-60, 60)

    def __init__(self, wind, degrees):
        self.wind = wind
        self.degrees = degrees

a, b = Reading(20, 14), Reading(71, -2)
print(a.wind, a.degrees, b.wind)
try:
    a.wind = 999
except ValueError as error:
    print(error)`
const recordUse = `
class Station(Record):
    name: str
    height: int

ridge = Station(name="Ridge", height=1210)
print(ridge)
for values in [{"name": "Mill"}, {"name": "Mill", "height": 80, "x": 1}]:
    try:
        Station(**values)
    except TypeError as error:
        print(error)`

export const reading: Lesson[] = [
  { id: 'python-4-17', title: 'Types for real programs', summary: 'Generic classes, decorators, async shapes', steps: [
    read('A class for any type', 'You know functions with `[T]`. Classes can have it too: `class Box[T]` is a box for one kind of thing. `Box[int]` and `Box[str]` use the same code, and a type checker keeps them apart.\n\nAs before, Python itself checks nothing of this when the program runs. `mypy` and `pyright` do it before.', `class Newest[T]:
    """Remembers the last thing it saw."""
    def __init__(self) -> None:
        self._item: T | None = None

    def see(self, item: T) -> None:
        self._item = item

    def get(self) -> T | None:
        return self._item

temps = Newest[int]()
temps.see(14)
print(temps.get())
temps.see("a word")  # a type checker complains here
print(temps.get())`),
    write('Write the generic class `History[T]`, which keeps the last `size` items. `add(item)` stores one, `all()` returns a list, oldest first, and `latest()` returns the newest one, or None when it is empty.\n\nGive every method its type hints.', { start: `from collections import deque


${historyUse}`, solution: `from collections import deque

class History[T]:
    def __init__(self, size: int) -> None:
        self._items: deque[T] = deque(maxlen=size)

    def add(self, item: T) -> None:
        self._items.append(item)

    def all(self) -> list[T]:
        return list(self._items)

    def latest(self) -> T | None:
        return self._items[-1] if self._items else None
${historyUse}`, hint: '`class History[T]:` with a `deque[T]` inside. `add` takes a `T`, `all` returns a `list[T]`, `latest` returns `T | None`.', done: 'Now `mypy` knows that `temps.latest()` is a number or None, and reminds you of the None.', must: [{ has: /class\s+History\s*\[\s*T\s*\]/, why: 'It works. Make the class generic: `class History[T]:`.' }, { has: /->\s*(T\s*\|\s*None|None\s*\|\s*T)/, why: 'It works. Write down that `latest` can return nothing: `-> T | None`.' }, { has: /->\s*list\s*\[\s*T\s*\]/, why: 'It works. Write the hint for `all`: it returns a `list[T]`.' }], probe: { code: `h = History[float](1)
h.add(1.5)
kept = h.all()
kept.append(9)
h.add(0.0)
print(h.latest(), h.all(), type(h.all()).__name__)`, why: 'We kept one item, changed the list that `all()` gave us, and stored 0.0. The inside must not change, and a 0.0 is an item.' }, mistakes: [
      [/return\s+self\._items\s*$/m, '`all` should return a list, and a copy. Otherwise everybody outside can change what is inside: `list(self._items)`.', `from collections import deque

class History[T]:
    def __init__(self, size: int) -> None:
        self._items: deque[T] = deque(maxlen=size)

    def add(self, item: T) -> None:
        self._items.append(item)

    def all(self) -> list[T]:
        return self._items

    def latest(self) -> T | None:
        return self._items[-1] if self._items else None
${historyUse}`] ] }),
    ask('We ran `mypy` on this file. It reports an error in the last line. Why?', [
      ['`send_all` could put another kind of notice into the list, and then `storms` would hold something that is no Storm', 'Right. A list can be changed, so `list[Storm]` does not count as a `list[Notice]`. `mypy` itself suggests `Sequence`: it only allows reading, and then a list of storms is fine.'],
      ['A Storm is not a Notice', 'It is, because it inherits from it. A single storm could be passed anywhere as a Notice. The trouble is the list around it.'],
      ['The program would stop with a TypeError', 'It runs without any problem. The type checker warns you of what could happen when someone changes `send_all`.'] ], { code: `class Notice: ...
class Storm(Notice): ...

def send_all(notices: list[Notice]) -> int:
    return len(notices)

storms: list[Storm] = [Storm()]
send_all(storms)` }),
    fix('Repair the hint of `texts`, so that a type checker accepts lists of storms, tuples and every other sequence. Import `Sequence` from `collections.abc`.', { start: `${notices}
def texts(notices: list[Notice]) -> list[str]:
    return [n.text() for n in notices]

storms: list[Storm] = [Storm()]
print(texts(storms))`, solution: `from collections.abc import Sequence

${notices}
def texts(notices: Sequence[Notice]) -> list[str]:
    return [n.text() for n in notices]

storms: list[Storm] = [Storm()]
print(texts(storms))`, hint: 'Ask for the least that you need. You only read from it, so `Sequence[Notice]` is enough.', done: 'A good rule: take in something general, such as `Sequence` or `Iterable`, and give back something exact, such as `list[str]`.', must: [{ has: /import[^\n]*(Sequence|Iterable|Collection)/, why: 'It runs, but the type checker still complains. Import `Sequence` from `collections.abc`, and use it in the hint.' }, { has: /notices\s*:\s*(Sequence|Iterable|Collection)\s*\[\s*Notice\s*\]/, why: 'It runs. Now change the hint of the parameter: `notices: Sequence[Notice]`.' }] }),
    read('Decorators that keep the types', 'A decorator with `*args, **kwargs` hides what the function takes, and your editor can no longer help. `[**P, R]` solves that: `P` stands for **all the parameters** of the function, and `R` for its result.\n\nFor async code, remember one more shape. Calling an `async def` that returns an int gives an `Awaitable[int]`. So the type of such a function is `Callable[P, Awaitable[int]]`.', `from collections.abc import Callable
from functools import wraps

def loud[**P, R](func: Callable[P, R]) -> Callable[P, R]:
    @wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        print("calling", func.__name__)
        return func(*args, **kwargs)
    return wrapper

@loud
def gust(speed: int, *, factor: float = 1.5) -> float:
    return speed * factor

print(gust(40, factor=2))`),
    gap('Complete the hints for a function that gives any async work a time limit.', `import asyncio
from collections.abc import Awaitable, Callable

async def within[T](seconds: float,
                    work: Callable[[], ___]) -> ___:
    try:
        async with asyncio.timeout(seconds):
            return await work()
    except TimeoutError:
        return None

async def forecast() -> str:
    await asyncio.sleep(1)
    return "sunny"

print(asyncio.run(within(5, forecast)))`, 'It prints `sunny`. The jobs of your scheduler will have exactly the type `Callable[[], Awaitable[...]]`.', [
      [['Awaitable[T]', 'Calling `work()` gives something that you can await, and that gives a T.'], ['T', 'Then `work` would be a normal function, and `await work()` would be wrong.'], ['Callable[T]', 'You call `work` once. What comes back is awaited, not called again.']],
      [['T | None', 'A T in time, or None when it is too late.'], ['Awaitable[T]', 'In an `async def`, you write what `await` gives you in the end. The awaiting is added by itself.'], ['str', 'That fits `forecast`, but `within` should work for every type.']] ]),
    says('`@runtime_checkable` lets `isinstance` test a Protocol. What does this print?', `from typing import Protocol, runtime_checkable

@runtime_checkable
class Sender(Protocol):
    def send(self, number: str, text: str) -> None: ...

class Mast:
    def send(self):
        print("beep")

print(isinstance(Mast(), Sender))`, [
      ['True', 'Right. When the program runs, Python only looks whether there is **a method with that name**. `Mast().send("0911", "storm")` would still stop with a TypeError. Only a type checker compares the parameters.'],
      ['False', 'That would need a look at the parameters. `isinstance` compares only the names of the methods.'],
      ['An error, because Mast does not inherit from Sender', 'A Protocol never needs that. The right shape is enough, and here only the names count.'] ]) ] },

  { id: 'python-4-18', title: 'How frameworks do it', summary: 'Descriptors, and classes that read themselves', steps: [
    read('An attribute with a life of its own', 'In web and database packages, you write `height = Integer()` in a class, and later `station.height = "x"` is refused. How?\n\nThe object `Integer()` is a **descriptor**. It has `__get__` and `__set__`, and Python calls them when somebody reads or stores the attribute. `__set_name__` tells it once which name it was given.\n\n`@property` is a descriptor too, for one single attribute.', `class Shout:
    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, obj, owner=None):
        if obj is None:
            return self
        return f"read {self.name} of {obj.city}"

class Station:
    forecast = Shout()

    def __init__(self, city):
        self.city = city

print(Station("Ridge").forecast)`),
    write('Write the descriptor `Between(low, high)`. Storing a value outside of the limits raises a ValueError such as `wind must be from 0 to 300, not 999`. Both limits are allowed.\n\nKeep the value in the object, in `obj.__dict__[self.name]`. Do not use `setattr` here: it would call `__set__` again, and again, without end.', { start: `class Between:
    def __init__(self, low, high):
        self.low, self.high = low, high

    def __set_name__(self, owner, name):
        self.name = name

    
${fieldUse}`, solution: `class Between:
    def __init__(self, low, high):
        self.low, self.high = low, high

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, obj, owner=None):
        if obj is None:
            return self
        return obj.__dict__[self.name]

    def __set__(self, obj, value):
        if not self.low <= value <= self.high:
            raise ValueError(f"{self.name} must be from {self.low} "
                             f"to {self.high}, not {value}")
        obj.__dict__[self.name] = value
${fieldUse}`, hint: '`__set__(self, obj, value)` checks and stores into `obj.__dict__[self.name]`. `__get__(self, obj, owner=None)` returns it from there.', done: 'One class, and every number in the program can have limits. With `@property`, you would write the same six lines for each attribute.', probe: { code: `r = Reading(0, 60)
r.wind = 300
print(r.wind, r.degrees, b.wind, vars(r))
for bad in (-1, 301):
    try:
        r.wind = bad
        print("accepted", bad)
    except ValueError as error:
        print(error, r.wind)`, why: 'We tried both limits, and values one step outside. A refused value must not be stored, and each object needs its own values.' }, mistakes: [
      [/self\.value\s*=\s*value|self\._value\s*=\s*value/, 'There is one `Between` object for the **whole class**. If it holds the value itself, all readings share it, and the last one wins. Store it in `obj`.', `class Between:
    def __init__(self, low, high):
        self.low, self.high = low, high

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, obj, owner=None):
        return self.value

    def __set__(self, obj, value):
        if not self.low <= value <= self.high:
            raise ValueError(f"{self.name} must be from {self.low} "
                             f"to {self.high}, not {value}")
        self.value = value
${fieldUse}`] ] }),
    says('Functions are descriptors too. What does this print?', `class Station:
    def name(self):
        return "Ridge"

ridge = Station()
print(type(Station.name).__name__)
print(type(ridge.name).__name__)
print(ridge.name.__self__ is ridge)`, [
      ['function, method, True', 'Right. When you read a function through an object, its `__get__` returns a **method** that already holds the object. That is where `self` comes from.'],
      ['method, method, True', 'Read through the class, it is a plain function. There is no object yet that could become `self`.'],
      ['function, function, False', 'Then `ridge.name()` would complain that `self` is missing. The object fills it in when you read the attribute.'] ]),
    read('A class that reads its own body', 'A class with `name: str` in its body has a dictionary `__annotations__` with the names and types. Frameworks read it and build the rest: `__init__`, checks, tables. `@dataclass` does that, and so do many web packages.\n\nTogether with `__init_subclass__`, the base class can do this for each child. You will rarely write it, but you will now recognize it.\n\nFor real code, take `typing.get_type_hints(cls)`. It also handles inherited names.', `from typing import get_type_hints

class Record:
    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        cls.fields = get_type_hints(cls)

class Station(Record):
    name: str
    height: int

for name, kind in Station.fields.items():
    print(name, kind.__name__)`),
    write('Build a tiny framework. `Record` collects the fields of each subclass. Its `__init__` takes them as named arguments and stores them.\n\nA missing one raises a TypeError with `Station needs height`, an unknown one with `Station has no x`. `repr` gives `Station(name=\'Ridge\', height=1210)`.', { start: `from typing import get_type_hints

class Record:
    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        cls.fields = get_type_hints(cls)

    def __init__(self, **values):
        

    def __repr__(self):
        
${recordUse}`, solution: `from typing import get_type_hints

class Record:
    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        cls.fields = get_type_hints(cls)

    def __init__(self, **values):
        kind = type(self).__name__
        for name in values:
            if name not in self.fields:
                raise TypeError(f"{kind} has no {name}")
        for name in self.fields:
            if name not in values:
                raise TypeError(f"{kind} needs {name}")
            setattr(self, name, values[name])

    def __repr__(self):
        parts = [f"{n}={getattr(self, n)!r}" for n in self.fields]
        return f"{type(self).__name__}({', '.join(parts)})"
${recordUse}`, hint: 'Two loops: over `values` for unknown names, over `self.fields` for missing ones and for storing with `setattr`. In the `repr`, `!r` in an f-string gives the quotes.', done: 'You wrote a small `dataclass`. The next time a framework looks like magic, look for `__init_subclass__`, `__set_name__` or a decorator on the class.', probe: { code: `class Wind(Record):
    speed: float
class Gust(Wind):
    peak: float
print(Gust(peak=90.5, speed=40.0), sorted(Gust.fields), sorted(Wind.fields), ridge)`, why: 'We made two other records, one of them a child of the other. Use `self.fields` and the name of the class, not fixed names.' }, mistakes: [
      [/f["']Station[ (]/, 'The base class must not know the name of a child. Take it from the object: `type(self).__name__`.', `from typing import get_type_hints

class Record:
    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        cls.fields = get_type_hints(cls)

    def __init__(self, **values):
        for name in self.fields:
            if name not in values:
                raise TypeError(f"Station needs {name}")
            setattr(self, name, values[name])

    def __repr__(self):
        return f"Station({self.name})"
${recordUse}`] ] }),
    ask('In the code of a framework, you find `class ModelMeta(type):` with a `__new__`. What is it, and do you need one?', [
      ['A metaclass: a class that makes classes. For your own code, `__init_subclass__` or a class decorator is nearly always enough', 'Right. Metaclasses are older and can change more, but two of them often do not work together in one class. Learn to recognize them, and choose the simpler tool.'],
      ['A normal parent class, as in `class Storm(Notice)`', 'Look at the parent: it is `type`. So the objects of this class are classes themselves.'],
      ['A faster kind of class', 'It changes how classes are **made**, not how fast their objects work.'] ]) ] },
]
