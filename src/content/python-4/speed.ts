import { ask, fix, read, says, write } from '../make.ts'
import type { Lesson, Step } from '../types.ts'

const clock = `class Clock:
    """A clock for practice. Work moves it forward."""
    def __init__(self):
        self.now = 0
        self.waits = [5, 3, 9, 4, 3]

    def time(self):
        return self.now

    def work(self):
        self.now += self.waits.pop(0)

clock = Clock()
`
const timed = `import asyncio
import time
from functools import wraps
`
const timedUse = `
@timed
async def fetch(station):
    await asyncio.sleep(2)
    return station

print(asyncio.run(fetch("Ridge")))
print("Seconds:", round(fetch.seconds))`
const counted = `class Name(str):
    """A text that counts how often it is compared."""
    compared = 0
    __hash__ = str.__hash__
    def __eq__(self, other):
        Name.compared += 1
        return str.__eq__(self, other)
`
const waiting = `
line = Waiting()
for urgency, job in [(2, "map"), (0, "storm warning"), (2, "text"),
                     (1, "radio")]:
    line.add(urgency, job)
print(len(line))
while line:
    print(line.take())`
const freshUse = `
now = 0
calls = 0

@fresh_for(60, clock=lambda: now)
def temperature(station):
    global calls
    calls += 1
    return f"{station} {calls}"

print(temperature("Ridge"), temperature("Ridge"), temperature("Mill"))
now = 59
print(temperature("Ridge"))
now = 60
print(temperature("Ridge"))`
const asyncCache = `import asyncio
from functools import cache

@cache
async def height_of(station):
    await asyncio.sleep(1)
    print("looking up", station)
    return len(station) * 100
`

const growth: Step = { t: 'match', q: 'The data becomes 10 times larger. How does the number of steps grow?', bank: ['Not at all', 'A few steps more', '10 times', '100 times'], rows: [
  { label: 'Look up one code in a dictionary', answer: 'Not at all', why: 'Written O(1). Python works out the place and looks there, on average in one step, however large the dictionary is.' },
  { label: 'Find a value in a sorted list with `bisect`', answer: 'A few steps more', why: 'Written O(log n). Each step cuts the rest in half, so 10 times the data needs only 3 or 4 steps more.' },
  { label: 'Find the highest value in an unsorted list', answer: '10 times', why: 'Written O(n). Every value has to be looked at once.' },
  { label: 'Compare every station with every other one', answer: '100 times', why: 'Written O(n * n). Ten times as many stations, and each has ten times as many partners.' } ], done: 'O(n log n), for sorting, lies a little above "10 times". These four cover most of what you meet at work.' }

export const speed: Lesson[] = [
  { id: 'python-4-11', title: 'Measure before you change', summary: 'timeit, profiles, and clocks that lie', steps: [
    read('One measurement is luck', 'Your computer does many things at once, so the same code takes a different time on each run. Measure it several times and take the **smallest** time: that run was disturbed the least.\n\n`timeit.repeat` does this. `number` says how often the code runs within one measurement. Times differ from computer to computer, so here we print only which way was faster.', `from timeit import repeat

codes = [f"S{n}" for n in range(5000)]
as_set = set(codes)

slow = min(repeat(lambda: "S4999" in codes, number=100, repeat=5))
fast = min(repeat(lambda: "S4999" in as_set, number=100, repeat=5))
print("The set is faster:", fast < slow)`),
    write('Write `best_time(work, clock, rounds)`. It calls `work()` as often as `rounds` says and returns the shortest time of a single call.\n\n`clock()` gives the current time. In real life you pass `time.perf_counter`. Here you get a practice clock, so everybody sees the same numbers.', { start: `${clock}
def best_time(work, clock, rounds):
    

print(best_time(clock.work, clock.time, 5))`, solution: `${clock}
def best_time(work, clock, rounds):
    times = []
    for _ in range(rounds):
        start = clock()
        work()
        times.append(clock() - start)
    return min(times)

print(best_time(clock.work, clock.time, 5))`, hint: 'In each round: read the clock, call `work()`, read the clock again, keep the difference. At the end, take the `min`.', done: 'Take `perf_counter` for this, not `time.time()`. The normal clock can be set back in the middle of a measurement.', probe: { code: `c = Clock()
c.waits = [7, 8, 2]
print(best_time(c.work, c.time, 2), c.waits)`, why: 'We asked for 2 rounds, of 7 and 8. The answer should be 7, and the third round must not run.' }, mistakes: [
      [/\/\s*rounds|mean\(/, 'That is the average. One disturbed run, such as the 9 here, makes it look slower than the code is. Take the smallest time.', `${clock}
def best_time(work, clock, rounds):
    start = clock()
    for _ in range(rounds):
        work()
    return (clock() - start) / rounds

print(best_time(clock.work, clock.time, 5))`],
      [/start\s*=\s*clock\(\)[^\n]*\n[\s\S]*\bfor\b/, 'The clock is started only once, before the loop, so the times add up. Read it at the start of **every** round.', `${clock}
def best_time(work, clock, rounds):
    start = clock()
    times = []
    for _ in range(rounds):
        work()
        times.append(clock() - start)
    return max(times)

print(best_time(clock.work, clock.time, 5))`] ] }),
    read('Where does the time go?', 'People guess wrong about slow code. A **profile** measures it: for each function, how often it was called, and how much time it took.\n\nFor a whole program, you write `python -m cProfile -s tottime report.py` in the terminal. Within a program, `cProfile.Profile()` watches a block.\n\nThe measuring itself takes time, so use a profile to find the place, and a clock to prove that you made it faster.', `import cProfile
import pstats

codes = [f"S{n}" for n in range(400)]

def place_of(code):
    return codes.index(code)

def report():
    return sum(place_of(code) for code in codes)

with cProfile.Profile() as profile:
    print("Sum:", report())
found = pstats.Stats(profile).get_stats_profile().func_profiles
for name in ["report", "place_of"]:
    print(name, "was called", found[name].ncalls, "times")`),
    ask('These are four lines from a real profile of the nightly report. `tottime` is the time spent in the function itself. The whole program took 0.734 seconds. What do you change?', [
      ['`height_of`: 0.277 seconds of its own work', 'Right. It walks through all 400 stations for each of the 30000 readings. With a dictionary, the whole program went from 0.44 to 0.12 seconds on our computer.'],
      ['`main`: its `cumtime` is the largest', '`cumtime` includes everything that is called from it. Its own work, `tottime`, is only 0.021 seconds.'],
      ['`decode`: reading JSON must be slow', 'It is second, with 0.067 seconds, less than a quarter of the first one. Begin with the largest `tottime`.'] ], { code: `ncalls  tottime  cumtime  function
 30000    0.277    0.277  height_of
 30000    0.067    0.121  decode
 30000    0.021    0.180  parse
     1    0.021    0.496  main` }),
    says('In Advanced Python, you wrote a `timed` decorator. Now somebody puts it on an async function. What does this print?', `${timed}
def timed(func):
    @wraps(func)
    def wrapper(*args):
        start = time.perf_counter()
        result = func(*args)
        wrapper.seconds = time.perf_counter() - start
        return result
    return wrapper
${timedUse}`, [
      ['Ridge, Seconds: 0', 'Right. The call `func(*args)` only makes the coroutine, and that takes no time. The waiting comes later, when the measurement is over. This clock lies, and it looks like good news.'],
      ['Ridge, Seconds: 2', 'The 2 seconds pass while the coroutine is awaited, and that happens after `wrapper` has returned.'],
      ['An error, because decorators cannot be used on async functions', 'They can. The wrapper passes the coroutine on, and `asyncio.run` runs it.'] ]),
    fix('Repair `timed` for async functions. It should print `Ridge` and `Seconds: 2`.', { start: `${timed}
def timed(func):
    @wraps(func)
    def wrapper(*args):
        start = time.perf_counter()
        result = func(*args)
        wrapper.seconds = time.perf_counter() - start
        return result
    return wrapper
${timedUse}`, solution: `${timed}
def timed(func):
    @wraps(func)
    async def wrapper(*args):
        start = time.perf_counter()
        try:
            return await func(*args)
        finally:
            wrapper.seconds = time.perf_counter() - start
    return wrapper
${timedUse}`, hint: 'The wrapper must wait for the coroutine itself. So it needs `await`, and that is allowed only in an `async def`.', done: 'With `finally`, failed calls are measured too. Those are often the slowest ones, because of their timeouts.', probe: { code: `@timed
async def add(a, b):
    await asyncio.sleep(a)
    return a + b
print(asyncio.run(add(3, 4)), round(add.seconds), add.__name__)`, why: 'We decorated a function with two arguments. It must return its result, keep its name, and measure the waiting.' }, mistakes: [
      [/^(?![\s\S]*async\s+def\s+wrapper)[\s\S]*await\s+func/, '`await` is allowed only inside an `async def`. Make the wrapper itself async.', `${timed}
def timed(func):
    @wraps(func)
    def wrapper(*args):
        start = time.perf_counter()
        result = await func(*args)
        wrapper.seconds = time.perf_counter() - start
        return result
    return wrapper
${timedUse}`],
      [/asyncio\.run\(\s*func\(/, 'A loop is running already, and `asyncio.run` cannot start a second one inside it. Use `await func(*args)` in an async wrapper.', `${timed}
def timed(func):
    @wraps(func)
    def wrapper(*args):
        start = time.perf_counter()
        result = asyncio.run(func(*args))
        wrapper.seconds = time.perf_counter() - start
        return result
    return wrapper
${timedUse}`] ] }),
    ask('100 requests to the weather page: 95 took 0.1 seconds, 5 took 8 seconds. What do you report?', [
      ['Half of them were done in 0.1 seconds, and 5 of 100 needed 8 seconds', 'Right. The middle value shows the normal case, and a high percentile shows the bad one. People remember the 8 seconds.'],
      ['The average is about 0.5 seconds, so all is well', 'The number is right, but not a single visitor waited 0.5 seconds. The average hides both groups.'],
      ['The fastest one took 0.1 seconds', 'The smallest time is good for comparing two pieces of code. For real visitors, you want to know about the slow ones.'] ]) ] },

  { id: 'python-4-12', title: 'How work grows', summary: 'Big O by counting, and the right container', steps: [
    read('Twice the data, how much more work?', 'Seconds depend on the computer. Steps do not. So count the steps for `n`, and then for twice as much.\n\nTwice the steps: the work grows with the data, written **O(n)**. Four times the steps: it grows with the square, **O(n * n)**. The second kind feels fine with 100 test rows and takes hours with real data.', `def pairs(stations):
    steps = 0
    for a in range(stations):
        for b in range(a):
            steps += 1
    return steps

for n in [100, 200, 400]:
    print(n, "stations:", pairs(n), "steps")`),
    growth,
    fix('This finds stations that were reported twice, but it compares far too often. The output should be `[\'Ridge\', \'Mill\']`, and the number of comparisons should stay small. Use another container for `seen`.', { start: `${counted}
def doubles(names):
    seen, found = [], []
    for name in names:
        if name in seen:
            found.append(name)
        seen.append(name)
    return found

names = [Name(n) for n in ["Ridge", "Mill", "Quay", "Ridge", "Mill"]]
print(doubles(names))
names = [Name(f"S{n}") for n in range(300)]
Name.compared = 0
print(doubles(names), Name.compared < 300)`, solution: `${counted}
def doubles(names):
    seen, found = set(), []
    for name in names:
        if name in seen:
            found.append(name)
        seen.add(name)
    return found

names = [Name(n) for n in ["Ridge", "Mill", "Quay", "Ridge", "Mill"]]
print(doubles(names))
names = [Name(f"S{n}") for n in range(300)]
Name.compared = 0
print(doubles(names), Name.compared < 300)`, hint: '`seen` is only asked "is it in there?". Which container answers that without searching?', done: 'The list needed 44850 comparisons for 300 names. For 3000 names it would be 100 times as many. The word `in` hides a loop when a list stands behind it.', probe: { code: 'print(doubles(["a", "b", "a", "a"]), doubles([]))', why: 'We tried a name that comes three times. It is found at the second and at the third place, as before. Only the speed should change.' }, mistakes: [
      [/seen\s*,\s*found\s*=\s*\{\}|seen\s*=\s*\{\}/, '`{}` makes a dictionary, and it has no `add`. An empty set is written `set()`.', `${counted}
def doubles(names):
    seen, found = {}, []
    for name in names:
        if name in seen:
            found.append(name)
        seen.add(name)
    return found

names = [Name(n) for n in ["Ridge", "Mill", "Quay", "Ridge", "Mill"]]
print(doubles(names))`] ] }),
    read('Containers for special jobs', '`list.pop(0)` moves all the other items one place forward. A `deque` takes from both ends in one step, and with `maxlen` it forgets the oldest item by itself.\n\n`heapq` keeps the smallest item ready at the front of a normal list. `heappush` and `heappop` need only a few steps. `heapq.nlargest(3, items)` finds the top 3 without sorting everything.', `import heapq
from collections import deque

last = deque(maxlen=3)
for wind in [20, 25, 31, 28]:
    last.append(wind)
print(list(last), last.popleft())

heap = []
for urgency, job in [(2, "map"), (0, "storm"), (1, "radio")]:
    heapq.heappush(heap, (urgency, job))
print(heapq.heappop(heap))
print(heapq.nlargest(2, [20, 71, 35, 90]))`),
    write('A gust can be a mistake of the sensor, so Highfell warns about the average of the last few values. Write the generator `smooth(values, size)`: for each value it yields the average of the last `size` values, rounded to 1 decimal. At the start, there are fewer.\n\nIt must work for an endless stream.', { start: `from collections import deque

def smooth(values, size):
    

print(list(smooth([20, 26, 90, 25, 24], 3)))`, solution: `from collections import deque

def smooth(values, size):
    last = deque(maxlen=size)
    for value in values:
        last.append(value)
        yield round(sum(last) / len(last), 1)

print(list(smooth([20, 26, 90, 25, 24], 3)))`, hint: 'A `deque(maxlen=size)` keeps only the last values. Append each value, then yield `sum(last) / len(last)`.', done: 'However long the stream is, only `size` values are in memory. For a very large `size`, you would also keep a running sum.', probe: { code: `from itertools import count, islice
print(list(islice(smooth(count(1), 4), 6)), list(smooth([], 3)))`, why: 'We passed an endless stream and an empty one. Take the values one by one, and divide by the number of values you really have.' }, mistakes: [
      [/\/\s*size/, 'At the start, there are fewer than `size` values. Divide by `len(last)`.', `from collections import deque

def smooth(values, size):
    last = deque(maxlen=size)
    for value in values:
        last.append(value)
        yield round(sum(last) / size, 1)

print(list(smooth([20, 26, 90, 25, 24], 3)))`] ] }),
    write('The office needs a waiting line for jobs. Write the class `Waiting` around a heap. `add(urgency, job)` puts a job in, and `take()` returns the job with the **smallest** urgency. Equal ones come out in the order of arrival.\n\n`len(line)` should work too.', { start: `import heapq
from itertools import count

class Waiting:
    def __init__(self):
        self._heap = []
        self._numbers = count()

    
${waiting}`, solution: `import heapq
from itertools import count

class Waiting:
    def __init__(self):
        self._heap = []
        self._numbers = count()

    def add(self, urgency, job):
        entry = (urgency, next(self._numbers), job)
        heapq.heappush(self._heap, entry)

    def take(self):
        return heapq.heappop(self._heap)[2]

    def __len__(self):
        return len(self._heap)
${waiting}`, hint: 'Push a tuple of three: the urgency, `next(self._numbers)`, and the job. `heappop` gives the smallest tuple, and the job is its last part.', done: '`while line:` works because an object with `__len__` counts as false when it is empty. In your final project, a heap like this one decides what runs next.', probe: { code: `w = Waiting()
for n in range(5):
    w.add(1, {"n": n})
w.add(0, {"n": 9})
print([w.take()["n"] for _ in range(len(w))])`, why: 'We added dictionaries with the same urgency. They cannot be compared, so a running number must stand before them.' }, mistakes: [
      [/heappush\(\s*self\._heap\s*,\s*\(\s*urgency\s*,\s*job\s*\)/, 'With equal urgency, Python now compares the jobs, so `map` and `text` go by the alphabet, and dictionaries stop with an error. Put `next(self._numbers)` in the middle.', `import heapq
from itertools import count

class Waiting:
    def __init__(self):
        self._heap = []
        self._numbers = count()

    def add(self, urgency, job):
        heapq.heappush(self._heap, (urgency, job))

    def take(self):
        return heapq.heappop(self._heap)

    def __len__(self):
        return len(self._heap)
${waiting}`],
      [/self\._heap\.(append|sort)\(/, 'Appending and sorting again for every job does much more work than needed. `heapq.heappush` keeps the list in shape.', `import heapq
from itertools import count

class Waiting:
    def __init__(self):
        self._heap = []
        self._numbers = count()

    def add(self, urgency, job):
        self._heap.append((urgency, next(self._numbers), job))

    def take(self):
        return self._heap.pop()[2]

    def __len__(self):
        return len(self._heap)
${waiting}`] ] }) ] },

  { id: 'python-4-13', title: 'Memory and caches', summary: '__slots__, limits and old answers', steps: [
    read('Small objects, many of them', 'Every normal object carries a dictionary for its attributes. For ten objects, nobody cares. For ten million readings, it matters.\n\n`@dataclass(slots=True)` gives each object fixed places instead. The class is smaller, and a wrong attribute name becomes an error.\n\nBefore you use it, ask whether you need all the objects at once. A generator needs even less.', `import tracemalloc
from dataclasses import dataclass

@dataclass
class Loose:
    station: str
    degrees: int

@dataclass(slots=True)
class Tight:
    station: str
    degrees: int

def memory(kind):
    tracemalloc.start()
    kept = [kind("Ridge", n) for n in range(10000)]
    used = tracemalloc.get_traced_memory()[0]
    tracemalloc.stop()
    return used

print("Tight needs less:", memory(Tight) < memory(Loose))`),
    says('A typing mistake: `degres`. What does this print?', `from dataclasses import dataclass

@dataclass
class Loose:
    degrees: int

@dataclass(slots=True)
class Tight:
    degrees: int

for reading in [Loose(14), Tight(14)]:
    try:
        reading.degres = 9
        print("accepted", reading.degrees)
    except AttributeError:
        print("refused")`, [
      ['accepted 14, refused', 'Right. A normal object takes any new name, so the mistake stays hidden and the temperature is still 14. With slots, there is no place for `degres`.'],
      ['accepted 9, refused', 'The new value went into a **second** attribute with the wrong name. `degrees` was not changed.'],
      ['refused, refused', 'Normal objects accept every attribute name. That is what their dictionary is for.'] ]),
    read('A cache is a list that only grows', 'You know `@cache`. In a program that runs for months, it keeps every answer for ever. `@lru_cache(maxsize=1000)` throws away the answer that was not used for the longest time.\n\nOn a **method**, the cache also stores `self` as a part of the key. So the object stays in memory as long as the cache does. For a value of one object, take `cached_property`: it is stored in the object and disappears with it.', `from functools import cached_property, lru_cache

@lru_cache(maxsize=2)
def height(station):
    print("looking up", station)
    return len(station) * 100

for name in ["Ridge", "Mill", "Quay", "Quay", "Ridge"]:
    height(name)

class Station:
    @cached_property
    def history(self):
        print("reading 30 years")
        return [14, 13, 11]

ridge = Station()
print(ridge.history, ridge.history)`),
    write('A temperature must be less than one minute old. Write the decorator `fresh_for(seconds, clock)`. It keeps the answer for each set of arguments and asks again when the answer is `seconds` old or older.\n\nPositional arguments are enough.', { start: `from functools import wraps

def fresh_for(seconds, clock):
    
${freshUse}`, solution: `from functools import wraps

def fresh_for(seconds, clock):
    def decorate(func):
        kept = {}

        @wraps(func)
        def wrapper(*args):
            if args in kept:
                saved, answer = kept[args]
                if clock() - saved < seconds:
                    return answer
            answer = func(*args)
            kept[args] = (clock(), answer)
            return answer
        return wrapper
    return decorate
${freshUse}`, hint: 'Three layers, as in every decorator with settings. Keep a dictionary of `args` to a tuple of time and answer. Use the answer only while `clock() - saved < seconds`.', done: 'The question behind every cache is: how old may an answer be? If nobody can say, do not cache it.', probe: { code: `now, calls = 1000, 0
@fresh_for(5, lambda: now)
def slow(a, b):
    global calls
    calls += 1
    return None
slow(1, 2); slow(1, 2); slow(2, 1)
now = 1004
slow(1, 2)
print(calls, slow.__name__)
now = 1005
slow(1, 2)
now = 1009
slow(1, 2)
print(calls)`, why: 'We cached a function that returns None, with two arguments, for 5 seconds. None is an answer too, and after each new question the time starts again.' }, mistakes: [
      [/clock\(\)\s*-\s*\w+\s*<=\s*seconds/, 'At exactly 60 seconds, the answer is too old. Use `<`.', `from functools import wraps

def fresh_for(seconds, clock):
    def decorate(func):
        kept = {}

        @wraps(func)
        def wrapper(*args):
            if args in kept:
                saved, answer = kept[args]
                if clock() - saved <= seconds:
                    return answer
            answer = func(*args)
            kept[args] = (clock(), answer)
            return answer
        return wrapper
    return decorate
${freshUse}`],
      [/^(?![\s\S]*(\[args\]|\(args\)|args\s*,))/, 'There is only one stored answer for all the stations, so the Mill gets the temperature of the Ridge. Store the answers in a dictionary with `args` as the key.', `from functools import wraps

def fresh_for(seconds, clock):
    def decorate(func):
        kept = []

        @wraps(func)
        def wrapper(*args):
            if kept and clock() - kept[-1][0] < seconds:
                return kept[-1][1]
            kept.append((clock(), func(*args)))
            return kept[-1][1]
        return wrapper
    return decorate
${freshUse}`] ] }),
    fix('`@cache` on an async function keeps the **coroutine**, not the answer, and a coroutine can be awaited only once. The second call stops with an error.\n\nWrite your own small cache in `height_of`, with the dictionary `known`. It should look up the Ridge once and print `500 500`.', { start: `${asyncCache}
async def main():
    print(await height_of("Ridge"), await height_of("Ridge"))

asyncio.run(main())`, solution: `import asyncio

known = {}

async def height_of(station):
    if station not in known:
        await asyncio.sleep(1)
        print("looking up", station)
        known[station] = len(station) * 100
    return known[station]

async def main():
    print(await height_of("Ridge"), await height_of("Ridge"))

asyncio.run(main())`, hint: 'Leave out `@cache`. If the station is not in `known`, look it up and store the number. Then return the stored number.', done: 'When many tasks ask for the same new station together, all of them still look it up. You know the cure from the lesson about races: a lock, and asking again inside it.', probe: { code: `async def again():
    print(await height_of("Mill"), await height_of("Mill"), await height_of("Ridge"))
asyncio.run(again())`, why: 'We asked for the Mill twice, and for the Ridge again. Each station should be looked up once, and have its own height.' }, mistakes: [
      [/@(functools\.)?(lru_)?cache/, 'The decorator still stores the coroutine. Remove it, and store the finished number yourself.', `${asyncCache}
known = {}

async def main():
    print(await height_of("Ridge"), await height_of("Ridge"))

asyncio.run(main())`] ] }),
    ask('Which answer is **dangerous** to cache for ten minutes?', [
      ['Whether there is a storm warning right now', 'Right. For ten minutes, people would read "no warning" during a storm. Speed is worth nothing if the answer is wrong in the moment that counts.'],
      ['The height of a station', 'A station does not move. You could keep this for months.'],
      ['The average temperature of last March', 'Last March is over, so the answer stays the same.'] ]) ] },
]
