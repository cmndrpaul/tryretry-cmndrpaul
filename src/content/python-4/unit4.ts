import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { reading } from './reading.ts'

const modes = `def warn_level(values, mode):
    if mode == "highest":
        return max(values)
    elif mode == "average":
        return sum(values) / len(values)
    elif mode == "last":
        return values[-1]
`
const plugins = { 'plugins/__init__.py': '', 'plugins/rain.py': `def register(add):
    add("rain", lambda mm: "flood risk" if mm > 80 else "fine")
`, 'plugins/wind.py': `def register(add):
    add("wind", lambda kmh: "storm" if kmh > 75 else "fine")
` }
const readerUse = `
class CsvReader(Reader):
    ending = ".csv"
    def read(self, text):
        return text.split(",")

class LineReader(Reader):
    ending = ".txt"
    def read(self, text):
        return text.splitlines()

print(Reader.for_file("ridge.csv").read("14,13"))
print(sorted(Reader.known))
try:
    Reader.for_file("ridge.pdf")
except ValueError as error:
    print(error)`
const foreign = `class NordicStation:
    """From a package. You cannot change it."""
    def get_obs(self):
        return {"t_f": 50.0, "w_ms": 10.0}
`
const report = `def report(station):
    return f"{station.celsius():.1f} degrees, wind {station.wind():.0f}"
`
const senders = `class SmsGateway:
    def send(self, number, text):
        raise ConnectionError("no network in this app")
`
const store = `import json
from pathlib import Path

class MemoryStore:
    def __init__(self):
        self._data = {}

    def save(self, station, degrees):
        self._data[station] = degrees

    def get(self, station):
        return self._data.get(station)

    def stations(self):
        return sorted(self._data)
`
const storeUse = `
def try_out(store):
    store.save("Ridge", 6)
    store.save("Harbour", 14)
    store.save("Ridge", 0)
    print(store.get("Ridge"), store.get("Quay"), store.stations())

try_out(MemoryStore())
try_out(JsonStore("temps.json"))
print(JsonStore("temps.json").get("Harbour"))`
const eventsUse = `
def broken(station):
    raise ConnectionError("no network")

events = Events()
events.on("storm", lambda station: print("SMS about", station))
events.on("storm", broken)
events.on("storm", lambda station: print("map turns red at", station))
events.emit("storm", station="Ridge")
events.emit("sunshine", station="Ridge")`
const status = `from enum import Enum

class State(Enum):
    WAITING = "waiting"
    RUNNING = "running"
    DONE = "done"
    FAILED = "failed"
`
const tableUse = `
job = Job("map")
job.move_to(State.RUNNING)
job.move_to(State.FAILED)
job.move_to(State.WAITING)
print(job.state)
try:
    job.move_to(State.DONE)
except ValueError as error:
    print(error)`

export const unit4: Unit = { title: 'Patterns that earn their place', lessons: [
  { id: 'python-4-14', title: 'Strategies and plugins', summary: 'Change behaviour without changing the code', steps: [
    read('A pattern is a name for a good habit', 'A **design pattern** is a solution that people found again and again. Knowing the names helps you to talk about code. But many patterns come from languages where a function is not a value, and in Python they shrink to a few lines.\n\nThe **strategy** pattern is one of them. A part of the work should be exchangeable, so you pass it in. In Python, that is a function as an argument.', `def by_urgency(job):
    return job["urgency"]

def by_length(job):
    return job["minutes"]

def plan(jobs, rule):
    return [job["name"] for job in sorted(jobs, key=rule)]

jobs = [{"name": "map", "urgency": 2, "minutes": 1},
        {"name": "storm", "urgency": 0, "minutes": 5}]
print(plan(jobs, by_urgency))
print(plan(jobs, by_length))`),
    write('Every new wish means another `elif` in `warn_level`. Turn it into a strategy: `warn_level(values, measure)` gets a **function**.\n\nThe third line needs the second-highest value. Write a function `second` for it, and do not touch `warn_level` again.', { start: `${modes}
winds = [40, 90, 65, 52]
print(warn_level(winds, "highest"))
print(warn_level(winds, "last"))`, solution: `def warn_level(values, measure):
    return measure(values)

def last(values):
    return values[-1]

def second(values):
    return sorted(values)[-2]

winds = [40, 90, 65, 52]
print(warn_level(winds, max))
print(warn_level(winds, last))
print(warn_level(winds, second))`, hint: 'The new `warn_level` has one line: it calls `measure(values)`. `max` is a strategy already.', done: 'Now `warn_level` does so little that you may ask whether it is needed at all. That is a good question. Often, the pattern was only a step on the way to simpler code.', probe: { code: 'print(warn_level([3, 9, 5], min), warn_level((3, 9, 5), second), second([7, 7, 1]))', why: 'We passed `min`, and called `second` with other values. `warn_level(values, measure)` calls the function that it gets.' }, mistakes: [
      [/warn_level\(\s*winds\s*,\s*["']/, 'You still pass a text. Pass the function itself, without quotes: `warn_level(winds, max)`.', `def warn_level(values, measure):
    if measure == "highest":
        return max(values)
    return values[-1]

winds = [40, 90, 65, 52]
print(warn_level(winds, "highest"))
print(warn_level(winds, "last"))`],
      [/warn_level\(\s*winds\s*,\s*\w+\(/, 'With brackets, the function is called before `warn_level` begins. Pass only its name.', `def warn_level(values, measure):
    return measure(values)

winds = [40, 90, 65, 52]
print(warn_level(winds, max(winds)))`] ] }),
    read('Classes that register themselves', 'You know the decorator that writes functions into a table. Classes have a second way. Python calls `__init_subclass__` of the base class each time somebody **defines** a subclass.\n\nSo the base class knows all its children, and nobody has to keep a list. Many frameworks find your classes in this way.', `class Check:
    known = []

    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        Check.known.append(cls)

class TooWindy(Check):
    pass

class TooCold(Check):
    pass

print([c.__name__ for c in Check.known])`),
    write('Finish `Reader`. Each subclass has an `ending`. `__init_subclass__` puts the class into `Reader.known` under its ending, and raises a ValueError when the ending is taken.\n\n`for_file(name)` returns an **object** of the class that fits. If there is none, it raises a ValueError: `No reader for ridge.pdf`.', { start: `from pathlib import Path

class Reader:
    known = {}

    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        

    @staticmethod
    def for_file(name):
        
${readerUse}`, solution: `from pathlib import Path

class Reader:
    known = {}

    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        if cls.ending in Reader.known:
            raise ValueError(f"Two readers for {cls.ending}")
        Reader.known[cls.ending] = cls

    @staticmethod
    def for_file(name):
        ending = Path(name).suffix
        if ending not in Reader.known:
            raise ValueError(f"No reader for {name}")
        return Reader.known[ending]()
${readerUse}`, hint: '`cls` is the new subclass, so `cls.ending` is ready. `Path(name).suffix` gives `.csv`. Brackets after the class make an object.', done: 'Somebody can add a reader for a new format in their own file, and `for_file` finds it.', probe: { code: `class XmlReader(Reader):
    ending = ".xml"
    def read(self, text):
        return "xml " + text
print(Reader.for_file("a.b.xml").read("x"), type(Reader.for_file("z.xml")).__name__)
try:
    class OtherXml(Reader):
        ending = ".xml"
    print("two readers accepted")
except ValueError:
    print("refused")`, why: 'We added a reader, asked for a file with two dots in its name, and tried a second reader for the same ending. That one must be refused.' }, mistakes: [
      [/return\s+(Reader|cls)\.known(\[[^\]]*\]|\.get\([^)]*\))\s*$/m, 'This returns the class. `read` needs an object, so make one with brackets: `Reader.known[ending]()`.', `from pathlib import Path

class Reader:
    known = {}

    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        Reader.known[cls.ending] = cls

    @staticmethod
    def for_file(name):
        ending = Path(name).suffix
        if ending not in Reader.known:
            raise ValueError(f"No reader for {name}")
        return Reader.known[ending]
${readerUse}`] ] }),
    ask('A colleague writes a new `XmlReader` in the file `xml_reader.py`. `Reader.for_file("a.xml")` says that there is no reader. Why?', [
      ['Nobody imports `xml_reader.py`, so the class was never defined', 'Right. A class registers itself only when its file runs. This is the weak point of every registry: a missing import gives no error, only a missing entry.'],
      ['The class must be registered by hand', '`__init_subclass__` does that, but only at the moment when Python reads the `class` line.'],
      ['Subclasses in other files are not seen', 'They are, as soon as their file is imported by anybody.'] ]),
    write('So load the files on purpose. The folder `plugins` holds one file for each plugin, and each file has a function `register(add)`.\n\nWrite `load(names)`. It imports each `plugins.NAME` with `importlib.import_module`, calls its `register`, and returns a dictionary of kind to function.', { files: plugins, start: `from importlib import import_module

def load(names):
    

checks = load(["rain", "wind"])
print(sorted(checks))
print(checks["rain"](95), checks["wind"](60))`, solution: `from importlib import import_module

def load(names):
    checks = {}

    def add(kind, check):
        checks[kind] = check

    for name in names:
        import_module(f"plugins.{name}").register(add)
    return checks

checks = load(["rain", "wind"])
print(sorted(checks))
print(checks["rain"](95), checks["wind"](60))`, hint: '`import_module("plugins.rain")` returns the module. Pass it a small function `add(kind, check)` that stores into your dictionary.', done: 'The names can come from a settings file. Installed packages can announce plugins too: tools such as pytest find them with `importlib.metadata.entry_points()`.', probe: { code: `print(sorted(load(["wind"])), load([]))`, why: 'We loaded only the wind, and then nothing. Each call of `load` starts with an empty dictionary.' }, mistakes: [
      [/import_module\(\s*name\s*\)/, 'The files are inside the folder `plugins`, so the module is called `plugins.rain`.', `from importlib import import_module

def load(names):
    checks = {}
    for name in names:
        import_module(name).register(checks.__setitem__)
    return checks

checks = load(["rain", "wind"])
print(sorted(checks))`] ] }) ] },

  { id: 'python-4-15', title: 'Edges of a program', summary: 'Adapters, stores, and parts from outside', steps: [
    read('An adapter for foreign parts', 'Highfell buys data from another service. Its package uses other names and other units. If your code calls it everywhere, every change over there breaks you in twenty places.\n\nAn **adapter** is a small class that looks like your own parts on the outside and talks to the foreign one inside. All the translating stands in one place.', `class OldThermometer:
    def value(self):
        return "14,5"

class Thermometer:
    """Makes the old device look like ours."""
    def __init__(self, device):
        self._device = device

    def celsius(self):
        return float(self._device.value().replace(",", "."))

print(Thermometer(OldThermometer()).celsius())`),
    write('`report` works with every station that has `celsius()` and `wind()`, in km per hour. Write the adapter `Nordic(station)` for the foreign class.\n\n`t_f` is in Fahrenheit: Celsius is `(f - 32) * 5 / 9`. `w_ms` is in metres per second: times 3.6 gives km per hour.', { start: `${foreign}
${report}


print(report(Nordic(NordicStation())))`, solution: `${foreign}
${report}
class Nordic:
    def __init__(self, station):
        self._station = station

    def celsius(self):
        return (self._station.get_obs()["t_f"] - 32) * 5 / 9

    def wind(self):
        return self._station.get_obs()["w_ms"] * 3.6

print(report(Nordic(NordicStation())))`, hint: 'Store the station in `__init__`. Each method asks `get_obs()`, takes its key, and works out the new unit.', done: 'Units are a famous source of expensive mistakes. In an adapter, they are translated once, at the edge, and the inside of your program knows only its own.', must: [{ has: /class\s+Nordic\b/, why: 'The output is right. Put the translating into a class `Nordic`, and leave `report` as it was.' }], probe: { code: `class Other:
    def get_obs(self):
        return {"t_f": 14, "w_ms": 25}
n = Nordic(Other())
print(round(n.celsius(), 3), round(n.wind(), 3), report(n))`, why: 'We passed another station with other values. The adapter must ask the station that it was given.' }, mistakes: [
      [/-\s*32\s*\*\s*5|\["t_f"\]\s*-\s*32\s*\)?\s*\*\s*9/, 'Take away 32 first, in brackets, and then multiply by 5 and divide by 9.', `${foreign}
${report}
class Nordic:
    def __init__(self, station):
        self._station = station

    def celsius(self):
        return self._station.get_obs()["t_f"] - 32 * 5 / 9

    def wind(self):
        return self._station.get_obs()["w_ms"] * 3.6

print(report(Nordic(NordicStation())))`] ] }),
    fix('`Alarm` builds its own `SmsGateway`, so nobody can try it without sending real messages. Let the caller pass the sender in. The program should print `[(\'0911\', \'Storm at Ridge\')]`.\n\nThis is called **dependency injection**: a long name for "hand it in from outside".', { start: `${senders}
class Alarm:
    def __init__(self, number):
        self.number = number
        self.sender = SmsGateway()

    def storm(self, station):
        self.sender.send(self.number, f"Storm at {station}")

class Notebook:
    def __init__(self):
        self.sent = []

    def send(self, number, text):
        self.sent.append((number, text))

notebook = Notebook()
Alarm("0911").storm("Ridge")
print(notebook.sent)`, solution: `${senders}
class Alarm:
    def __init__(self, number, sender):
        self.number = number
        self.sender = sender

    def storm(self, station):
        self.sender.send(self.number, f"Storm at {station}")

class Notebook:
    def __init__(self):
        self.sent = []

    def send(self, number, text):
        self.sent.append((number, text))

notebook = Notebook()
Alarm("0911", notebook).storm("Ridge")
print(notebook.sent)`, hint: 'Add a parameter `sender` to `__init__`, and pass the notebook when you make the alarm.', done: 'The real program builds all its parts in one place, usually in `main()`, and hands them to each other. No framework is needed for that.', must: [{ has: /class\s+Alarm[\s\S]*def\s+__init__\(\s*self\s*,[^)]*,[^)]*\)/, why: 'The output is right. Let `Alarm` get its sender as a second argument of `__init__`.' }], probe: { code: `book = Notebook()
Alarm("0922", book).storm("Mill")
print(book.sent, notebook.sent)`, why: 'We made a second alarm with its own notebook. Each alarm must use the sender that it was given.' }, mistakes: [
      [/self\.sender\s*=\s*(notebook|Notebook\(\))/, 'Now `Alarm` is tied to the notebook, as it was to the SMS service before. Take the sender as an argument.', `${senders}
class Alarm:
    def __init__(self, number):
        self.number = number
        self.sender = Notebook()

    def storm(self, station):
        self.sender.send(self.number, f"Storm at {station}")

class Notebook:
    def __init__(self):
        self.sent = []

    def send(self, number, text):
        self.sent.append((number, text))

notebook = Notebook()
Alarm("0911").storm("Ridge")
print(notebook.sent)`] ] }),
    read('One door to the data', 'If every function opens files or writes SQL, nobody can move the data somewhere else. A **repository** is one object that knows where the data lives. The rest says `store.get("Ridge")`.\n\nThen you can have two: a simple one in memory for tests, and a real one. Both keep the same promise, so the same tests should pass for both.', `class MemoryStore:
    def __init__(self):
        self._data = {}

    def save(self, station, degrees):
        self._data[station] = degrees

    def get(self, station):
        return self._data.get(station)

def coldest(store, stations):
    return min(stations, key=store.get)

store = MemoryStore()
store.save("Ridge", 6)
store.save("Harbour", 14)
print(coldest(store, ["Ridge", "Harbour"]))`),
    write('Write `JsonStore(path)` with the same three methods as `MemoryStore`. It keeps the temperatures in a JSON file, so another object with the same path sees them.\n\nWithout a file, the store is empty.', { start: `${store}


${storeUse}`, solution: `${store}
class JsonStore:
    def __init__(self, path):
        self._path = Path(path)

    def _read(self):
        if not self._path.exists():
            return {}
        return json.loads(self._path.read_text(encoding="utf-8"))

    def save(self, station, degrees):
        data = {**self._read(), station: degrees}
        self._path.write_text(json.dumps(data), encoding="utf-8")

    def get(self, station):
        return self._read().get(station)

    def stations(self):
        return sorted(self._read())
${storeUse}`, hint: 'A helper `_read()` returns the dictionary from the file, or `{}`. `save` reads, changes and writes. The other two only read.', done: '`try_out` is the same function for both. If the two ever behave differently, it shows you.', probe: { code: `empty = JsonStore("other.json")
print(empty.get("Mill"), empty.stations())
empty.save("Mill", -3)
print(JsonStore("other.json").get("Mill"), empty.stations())`, why: 'We used a second path that does not exist yet. It must start empty, and must not see the data of the first one.' }, mistakes: [
      [/open\([^)]*["']a["']/, 'Adding at the end makes a file with several JSON texts, and `json.loads` cannot read that. Write the whole dictionary again.', `${store}
class JsonStore:
    def __init__(self, path):
        self._path = Path(path)

    def save(self, station, degrees):
        with open(self._path, "a") as f:
            json.dump({station: degrees}, f)

    def get(self, station):
        return json.loads(self._path.read_text()).get(station)

    def stations(self):
        return sorted(json.loads(self._path.read_text()))
${storeUse}`],
      [/^(?![\s\S]*(exists\(|FileNotFoundError|is_file\())/, 'At the first `save`, there is no file yet, and reading it stops with an error. Begin with an empty dictionary in that case.', `${store}
class JsonStore:
    def __init__(self, path):
        self._path = Path(path)

    def _read(self):
        return json.loads(self._path.read_text(encoding="utf-8"))

    def save(self, station, degrees):
        data = {**self._read(), station: degrees}
        self._path.write_text(json.dumps(data), encoding="utf-8")

    def get(self, station):
        return self._read().get(station)

    def stations(self):
        return sorted(self._read())
${storeUse}`] ] }),
    ask('A script of 60 lines reads one CSV file and prints a table, once a month. A colleague wants a repository, an adapter and a factory "to be ready for later". What do you say?', [
      ['Leave it as it is. Add a pattern when there is a second case, or a test that needs it', 'Right. Each layer is code that somebody must read, and most of the "later" never comes. A pattern pays only when it removes a real problem.'],
      ['Good idea, patterns always make code better', 'They make some changes easier and everything else longer. Without such a change in sight, only the cost remains.'],
      ['Never use patterns in Python', 'You have already used several of them with profit. The question is only whether there is a reason today.'] ]) ] },

  { id: 'python-4-16', title: 'Events and states', summary: 'Tell those who care, allow only good steps', steps: [
    read('Tell everybody who asked', 'When a storm begins, an SMS goes out, the map turns red, and a line is written to the log. If the storm check calls all three itself, it must be changed for every new wish.\n\nWith the **observer** pattern, others leave a function behind: "call me when it happens". The storm check only says that it happened. It does not know who listens.', `listeners = []

def on_storm(func):
    listeners.append(func)
    return func

@on_storm
def color_map(station):
    print("map: red at", station)

@on_storm
def write_log(station):
    print("log: storm at", station)

for listener in listeners:
    listener("Ridge")`),
    write('Write the class `Events`. `on(name, listener)` adds a listener for an event. `emit(name, **details)` calls all of them in order, with the details as named arguments.\n\nOne broken listener must not stop the others: print `listener failed: no network` and go on. An event without listeners does nothing.', { start: `from collections import defaultdict

class Events:
    
${eventsUse}`, solution: `from collections import defaultdict

class Events:
    def __init__(self):
        self._listeners = defaultdict(list)

    def on(self, name, listener):
        self._listeners[name].append(listener)

    def emit(self, name, **details):
        for listener in list(self._listeners[name]):
            try:
                listener(**details)
            except Exception as error:
                print("listener failed:", error)
${eventsUse}`, hint: 'A `defaultdict(list)` in `__init__` holds the listeners for each name. In `emit`, put the `try` inside the loop.', done: 'We loop over a copy, `list(...)`, because a listener may add or remove listeners while the loop runs.', probe: { code: `a, b = Events(), Events()
seen = []
a.on("ice", lambda **d: seen.append(d))
a.on("ice", lambda road, depth: seen.append(road * depth))
a.emit("ice", road="A", depth=2)
b.emit("ice", road="B", depth=1)
print(seen)`, why: 'We used two `Events` objects and two named details. Each object needs its own listeners, and the details are passed on by name.' }, mistakes: [
      [/try:\s*\n\s+for\s/, 'The `try` stands around the loop, so the first failure ends it, and the map never turns red. Put it inside.', `from collections import defaultdict

class Events:
    def __init__(self):
        self._listeners = defaultdict(list)

    def on(self, name, listener):
        self._listeners[name].append(listener)

    def emit(self, name, **details):
        try:
            for listener in self._listeners[name]:
                listener(**details)
        except Exception as error:
            print("listener failed:", error)
${eventsUse}`],
      [/listener\(\s*details\s*\)/, 'This passes one dictionary. Unpack it into named arguments: `listener(**details)`.', `from collections import defaultdict

class Events:
    def __init__(self):
        self._listeners = defaultdict(list)

    def on(self, name, listener):
        self._listeners[name].append(listener)

    def emit(self, name, **details):
        for listener in self._listeners[name]:
            try:
                listener(details)
            except Exception as error:
                print("listener failed:", error)
${eventsUse}`] ] }),
    ask('Saving a reading **must** update the daily total. Should the total listen to an event `reading_saved`?', [
      ['No. What must happen belongs in a direct call', 'Right. With an event, the total can fail or be forgotten without anybody noticing, and a reader of `save` cannot see it. Events fit for things that may be added or missing.'],
      ['Yes, the two parts are then independent', 'They are not: without the total, the data is wrong. An event would only hide the connection.'],
      ['Yes, events are faster', 'An event calls the same function, with a detour. Speed is no reason.'] ]),
    read('Only some steps make sense', 'A job waits, runs, and is then done or has failed. A job that is done cannot start running again. With three True or False values such as `started`, `done` and `failed`, eight combinations are possible, and most of them are nonsense.\n\nA **state machine** has one state and a table of allowed steps. Everything else is refused.', `ALLOWED = {
    "waiting": {"running"},
    "running": {"done", "failed"},
    "done": set(),
}

def step(old, new):
    if new not in ALLOWED[old]:
        raise ValueError(f"not allowed: {old} to {new}")
    return new

state = step("waiting", "running")
print(state)
try:
    step("done", "running")
except ValueError as error:
    print(error)`),
    write('Write the class `Job(name)`. It begins as `State.WAITING`. `move_to(new)` changes the state, or raises a ValueError such as `map: waiting to done is not allowed`.\n\nAllowed are: waiting to running, running to done or failed, and failed back to waiting for another try. Put this into a table.', { start: `${status}
class Job:
    
${tableUse}`, solution: `${status}
STEPS = {
    State.WAITING: {State.RUNNING},
    State.RUNNING: {State.DONE, State.FAILED},
    State.FAILED: {State.WAITING},
    State.DONE: set(),
}

class Job:
    def __init__(self, name):
        self.name = name
        self.state = State.WAITING

    def move_to(self, new):
        if new not in STEPS[self.state]:
            raise ValueError(f"{self.name}: {self.state.value} to "
                             f"{new.value} is not allowed")
        self.state = new
${tableUse}`, hint: 'A dictionary of state to a set of the next states. In `move_to`, ask whether `new` is in the set of the current state.', done: 'The table can be read by people who do not write Python. When the rules change, you change the table and nothing else.', probe: { code: `ok = []
for old in State:
    for new in State:
        j = Job("x")
        j.state = old
        try:
            j.move_to(new)
            ok.append(f"{old.value}>{j.state.value}")
        except ValueError:
            if j.state is not old:
                ok.append("changed anyway")
print(ok)`, why: 'We tried all 16 steps. Exactly four are allowed, and a refused step must leave the state as it was.' }, mistakes: [
      [/self\.state\s*=\s*new[\s\S]*raise\s/, 'The state is changed before the check, so after the error the job is in a state that is not allowed. Check first.', `${status}
STEPS = {State.WAITING: {State.RUNNING}, State.DONE: set(),
         State.RUNNING: {State.DONE, State.FAILED},
         State.FAILED: {State.WAITING}}

class Job:
    def __init__(self, name):
        self.name = name
        self.state = State.WAITING

    def move_to(self, new):
        old, self.state = self.state, new
        self.state = new
        if new not in STEPS[old]:
            raise ValueError(f"{self.name}: {old} to {new} is not allowed")
${tableUse}`],
      [/\{self\.state\}|\{new\}/, 'This prints `State.WAITING`. For the message, take the text of the state: `self.state.value`.', `${status}
STEPS = {State.WAITING: {State.RUNNING}, State.DONE: set(),
         State.RUNNING: {State.DONE, State.FAILED},
         State.FAILED: {State.WAITING}}

class Job:
    def __init__(self, name):
        self.name = name
        self.state = State.WAITING

    def move_to(self, new):
        if new not in STEPS[self.state]:
            raise ValueError(f"{self.name}: {self.state} to {new} is not allowed")
        self.state = new
${tableUse}`] ] }),
    says('One listener removes itself while the event is running. What does this print?', `listeners = []

def once(station):
    print("first alarm", station)
    listeners.remove(once)

def always(station):
    print("map", station)

listeners += [once, always]
for listener in listeners:
    listener("Ridge")`, [
      ['first alarm Ridge', 'Right. After the removal, `always` moves to position 0, and the loop goes on with position 1, where there is nothing. The map is skipped without a word. Loop over a copy: `for listener in list(listeners)`.'],
      ['first alarm Ridge, map Ridge', 'That needs a copy of the list. Here, the list changes while the loop goes through it.'],
      ['An error, because the list changed', 'A dictionary or a set would stop with an error. A list says nothing and skips an item.'] ]) ] },
  ...reading,
] }
