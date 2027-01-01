import { ask, fix, gap, read, write } from '../make.ts'
import type { Step, Unit } from '../types.ts'
import { speed } from './speed.ts'

const toThread = `import asyncio, time

def old_library():
    time.sleep(1)
    return "chart"

async def tick():
    for n in range(3):
        print("tick", n)
        await asyncio.sleep(0.25)

async def main():
    chart, _ = await asyncio.gather(
        asyncio.to_thread(old_library), tick())
    print(chart)

asyncio.run(main())`
const race = `import threading, time

class Rain:
    total = 0

def add():
    for _ in range(100):
        old = Rain.total
        time.sleep(0.0001)
        Rain.total = old + 1

threads = [threading.Thread(target=add) for _ in range(4)]
for t in threads:
    t.start()
for t in threads:
    t.join()
print(Rain.total)`
const chunk = `def summarize(chunk):
    return sum(chunk) / len(chunk)

def combine(parts):
    return sum(parts) / len(parts)
`
const chunkUse = `
temps = [10, 10, 10, 10, 30, 40]
chunks = [temps[:4], temps[4:]]
print(combine([summarize(c) for c in chunks]))
print(sum(temps) / len(temps))`
const kinds: Step = { t: 'match', q: 'Which tool fits? Think of what the program waits for.', bank: ['asyncio', 'Threads', 'Processes', 'A plain loop'], rows: [
  { label: '3000 stations, and the network package has `async` functions', answer: 'asyncio', why: 'It is all waiting, and a waiting task costs very little. 3000 threads would each need their own memory.' },
  { label: '20 files over a slow line, and the package has only normal functions', answer: 'Threads', why: 'A blocking function cannot be awaited. In a thread, it can wait without stopping the others. `asyncio.to_thread` uses such threads.' },
  { label: 'A storm model in plain Python that keeps one core busy for 40 minutes', answer: 'Processes', why: 'This is work, not waiting. Several processes use several cores at the same time.' },
  { label: 'Adding up 500 numbers', answer: 'A plain loop', why: 'It is done in a moment. Starting a process takes far longer than the work.' } ], done: 'First ask: does it wait or does it work? Then ask what your packages offer. The simplest tool that is fast enough wins.' }
export const unit3: Unit = { title: 'Cores and speed', lessons: [
  { id: 'python-4-9', title: 'Code that blocks', summary: 'Friendly tasks, threads and locks', steps: [
    read('One rude task stops everybody', 'The loop has one worker. If a coroutine calls something slow **without** `await`, such as `time.sleep`, `requests.get` or a long calculation, all other tasks stand still.\n\nHere the clock should tick every second. The report blocks the loop for 3 seconds, so the second tick comes far too late.', `import asyncio
import time

async def tick(start):
    for _ in range(3):
        print("tick at", round(time.perf_counter() - start))
        await asyncio.sleep(1)

async def report():
    time.sleep(3)  # blocks the whole loop
    print("report done")

async def main():
    start = time.perf_counter()
    await asyncio.gather(tick(start), report())

asyncio.run(main())`),
    fix('Three downloads should take 2 seconds together, but they take 6. Find the line that blocks the loop, and fix it.', { start: `import asyncio
import time

async def download(station):
    time.sleep(2)
    return station.lower()

async def main():
    start = time.perf_counter()
    names = ["Ridge", "Marsh", "Mill"]
    print(await asyncio.gather(*[download(n) for n in names]))
    print("Seconds:", round(time.perf_counter() - start))

asyncio.run(main())`, solution: `import asyncio
import time

async def download(station):
    await asyncio.sleep(2)
    return station.lower()

async def main():
    start = time.perf_counter()
    names = ["Ridge", "Marsh", "Mill"]
    print(await asyncio.gather(*[download(n) for n in names]))
    print("Seconds:", round(time.perf_counter() - start))

asyncio.run(main())`, hint: '`async def` alone makes nothing wait politely. Inside `download`, there is no `await` at all.', done: 'An `async def` without any `await` is suspicious. On your computer, `asyncio.run(main(), debug=True)` reports every step that blocks the loop for more than 0.1 seconds.', must: [{ has: /asyncio\.sleep\(\s*2\s*\)/, why: 'Keep the 2 seconds of waiting, but let the loop do the waiting: `await asyncio.sleep(2)`.' }], mistakes: [
      [/(?<!await )asyncio\.sleep\(\s*2/, 'This only makes a coroutine and throws it away. Nobody waits. Write `await` in front of it.', `import asyncio
import time

async def download(station):
    asyncio.sleep(2)
    return station.lower()

async def main():
    start = time.perf_counter()
    names = ["Ridge", "Marsh", "Mill"]
    print(await asyncio.gather(*[download(n) for n in names]))
    print("Seconds:", round(time.perf_counter() - start))

asyncio.run(main())`] ] }),
    write('A long calculation can be friendly too. Write `total(readings, every)`: it adds up all the readings, and after each `every` readings it gives the loop one turn with `await asyncio.sleep(0)`.', { start: `import asyncio

async def total(readings, every):
    

async def main():
    turns = 0

    async def count_turns():
        nonlocal turns
        while True:
            turns += 1
            await asyncio.sleep(0)

    other = asyncio.create_task(count_turns())
    print(await total(range(1000), 100))
    other.cancel()
    print("the other task had", turns, "turns")

asyncio.run(main())`, solution: `import asyncio

async def total(readings, every):
    result = 0
    for number, reading in enumerate(readings, start=1):
        result += reading
        if number % every == 0:
            await asyncio.sleep(0)
    return result

async def main():
    turns = 0

    async def count_turns():
        nonlocal turns
        while True:
            turns += 1
            await asyncio.sleep(0)

    other = asyncio.create_task(count_turns())
    print(await total(range(1000), 100))
    other.cancel()
    print("the other task had", turns, "turns")

asyncio.run(main())`, hint: '`enumerate(readings, start=1)` counts. When the number can be divided by `every`, write `await asyncio.sleep(0)`.', done: 'The calculation is not faster, but nobody has to stand still for long. And now a timeout can stop it too.', probe: { code: `rounds = 0
async def count():
    global rounds
    while True:
        rounds += 1
        await asyncio.sleep(0)
async def main():
    task = asyncio.create_task(count())
    print(await total(iter([5, 6, 7, 8, 9]), 2), rounds)
    task.cancel()
asyncio.run(main())`, why: 'We added 5 readings from an iterator, with a turn after every 2. That makes two turns for the others.' }, mistakes: [
      [/for[^\n]*:\s*\n\s+[^\n]*\+=[^\n]*\n\s+await asyncio\.sleep\(0\)/, 'Here the loop gets a turn after **every** reading. That is friendly, but it costs time. Do it only after each `every` readings.', `import asyncio

async def total(readings, every):
    result = 0
    for reading in readings:
        result += reading
        await asyncio.sleep(0)
    return result

async def main():
    turns = 0

    async def count_turns():
        nonlocal turns
        while True:
            turns += 1
            await asyncio.sleep(0)

    other = asyncio.create_task(count_turns())
    print(await total(range(1000), 100))
    other.cancel()
    print("the other task had", turns, "turns")

asyncio.run(main())`] ] }),
    read('A helper beside the loop', 'What if a package has only blocking functions? A **thread** is a second worker inside the same program. `await asyncio.to_thread(func, 5)` runs `func(5)` in a thread, and the loop stays free.\n\nWithout async, `ThreadPoolExecutor` from `concurrent.futures` does it: `pool.map(fetch, names)`.\n\nIn a browser, Python cannot start threads, so this app cannot run such code. In this lesson and the next one, we show programs that we ran on a real computer, with Python 3.13 and 3.14.'),
    ask('We ran this on a real computer. What did it print?', [
      ['tick 0, tick 1, tick 2, chart', 'Right. The old library blocks its own thread for one second. Meanwhile, the loop goes on and ticks every quarter of a second.'],
      ['chart, tick 0, tick 1, tick 2', 'That happens when you call `old_library()` directly. Then the loop stands still until the chart is there.'],
      ['tick 0, chart, tick 1, tick 2', 'The chart needs a whole second. By then, all three ticks are printed, after 0, 0.25 and 0.5 seconds.'] ], { code: toThread }),
    ask('Four threads add 100 times 1 to the same total. We ran this three times. What came out?', [
      ['100, 137 and 140', 'Right. A thread can be interrupted at **any** place, here surely during the pause between reading and writing. Most of the 400 were lost, and every run was different. That makes such mistakes so hard to find.'],
      ['400 each time', 'That would need all 400 steps to run one after the other. But a thread reads the total, and three others change it before it writes.'],
      ['An error about shared data', 'Python does not notice. The program ends as if everything were fine.'] ], { code: race }),
    gap('Threads have their own lock, from `threading`. It is used with a normal `with`. Complete the class, so that no rain is lost.', `import threading

class Rain:
    def __init__(self):
        self.total = 0
        self.lock = threading.___

    def add(self, mm):
        ___ self.lock:
            self.total += mm

rain = Rain()
rain.add(5)
rain.add(3)
print(rain.total)`, 'Do not mix the two: `asyncio.Lock` is for tasks and `threading.Lock` for threads. Passing work through a `queue.Queue` often avoids the lock altogether.', [
      [['Lock()', 'One lock for each object, made at the start.'], ['Lock', 'Without brackets, you store the thing that makes locks, and not a lock.'], ['Thread()', 'That would be a new worker, not a lock.']],
      [['with', 'It takes the lock, and gives it back in every case.'], ['async with', '`threading.Lock` knows nothing about async. It works with a normal `with`.'], ['if', 'This only asks whether the lock object exists. It does not take it.']] ]),
    ask('`total += mm` is one line of Python. Is it safe with threads, without a lock?', [
      ['No. It reads, adds and stores, and Python does not promise that nobody gets in between', 'Right. In our test with four threads and 4 million steps, normal Python 3.13 lost nothing, but a Python without the GIL lost about 316000. Never build on luck: use a lock.'],
      ['Yes, one line cannot be interrupted', 'A line is made of several small steps, and a thread can be interrupted between them.'],
      ['Yes, because numbers cannot be changed', 'The number itself stays as it is, but the name `total` gets a new one. Two threads can overwrite each other there.'] ]) ] },

  { id: 'python-4-10', title: 'The GIL and processes', summary: 'Why four threads are not four times faster', steps: [
    read('One key for all threads', 'Normal Python has a **GIL**, the global interpreter lock. It is a single key: only the thread that holds it can run Python code.\n\nA thread that **waits**, for the network or a file, gives the key away. So threads help with waiting. For pure calculation they do not help.\n\nA **process** is a complete Python of its own, with its own key and its own memory. Several processes really work side by side.'),
    ask('Four heavy calculations, on a computer with four cores. One after the other, they take 0.33 seconds. We measured threads and processes with normal Python 3.14 and wrote down the best of many runs. Which line is right?', [
      ['Four threads: 0.33 seconds, four processes: 0.11 seconds', 'Right. The threads had to share one key, so they won nothing. The processes really worked at the same time. They were three times as fast and not four times, because sending work costs time too, and other programs were running.'],
      ['Four threads: 0.09 seconds, four processes: 0.11 seconds', 'Threads would need four keys for that. In normal Python, only one thread calculates at a time.'],
      ['Both 0.33 seconds, because Python uses only one core', 'One **process** of normal Python calculates on one core at a time. Four processes have four keys, and use several cores.'] ]),
    ask('Processes share no memory. Everything that goes in or out is packed into bytes, sent, and unpacked. This is called **pickling**. What happens in the last line? We ran it.', [
      ['It stops with a PicklingError', 'Right. Python packs a function by its **name**, and a lambda has none that the other process could look up. Use a function from the top level of a file.'],
      ['It prints `[2, 4]`', 'With threads it would, because they share the memory. A process has to receive the function first.'],
      ['It prints nothing, because the pool is empty', 'The pool has two processes and gets two values. The trouble is the function that is sent to them.'] ], { code: `from concurrent.futures import ProcessPoolExecutor

if __name__ == "__main__":
    with ProcessPoolExecutor(2) as pool:
        print(list(pool.map(lambda n: n * 2, [1, 2])))` }),
    fix('Before you send work to a process, you can test it with `pickle.dumps`. This check fails. Change `make_check`, so that it prints `True`, and the function can be packed.', { start: `import pickle

def above(limit, speed):
    return speed > limit

def make_check(limit):
    return lambda speed: above(limit, speed)

check = make_check(60)
packed = pickle.dumps(check)
print(pickle.loads(packed)(71))`, solution: `import pickle
from functools import partial

def above(limit, speed):
    return speed > limit

def make_check(limit):
    return partial(above, limit)

check = make_check(60)
packed = pickle.dumps(check)
print(pickle.loads(packed)(71))`, hint: 'You know a tool that fills in some arguments early. It keeps the function and the values, and both can be packed.', done: 'A `partial` of a normal function travels well. Closures and lambdas do not.', probe: { code: 'print([pickle.loads(pickle.dumps(make_check(n)))(50) for n in (40, 50, 60)])', why: 'We made three checks with other limits. Each must keep its own limit after packing.' }, mistakes: [
      [/def\s+make_check[^\n]*\n\s+def\s/, 'An inner function has the same problem as a lambda: another process cannot find it by its name. Use `partial(above, limit)`.', `import pickle

def above(limit, speed):
    return speed > limit

def make_check(limit):
    def check(speed):
        return above(limit, speed)
    return check

check = make_check(60)
packed = pickle.dumps(check)
print(pickle.loads(packed)(71))`] ] }),
    ask('One process does all three calls, one after the other. We ran this. What did it print?', [
      ['[5, 10, 15] and then 0', 'Right. The other process counted in **its own** `total`. In yours, nothing happened. What you need from a process must be sent back, for example with `return`.'],
      ['[5, 10, 15] and then 15', 'The list came back, but the variable did not. Two processes never share a global variable.'],
      ['[5, 5, 5] and then 0', 'It is the same process for all three calls, so its own `total` grows.'] ], { code: `from concurrent.futures import ProcessPoolExecutor

total = 0

def add(n):
    global total
    total += n
    return total

if __name__ == "__main__":
    with ProcessPoolExecutor(1) as pool:
        print(list(pool.map(add, [5, 5, 5])))
    print(total)` }),
    ask('Why does a program with processes need `if __name__ == "__main__":`?', [
      ['A new process may import your file again, and without this line it would start processes itself', 'Right. On Windows and macOS, and on Linux since Python 3.14, a new process does not begin as a copy of yours. It imports the file to find your functions.'],
      ['It makes the program faster', 'It has no effect on the speed. It decides what runs when a file is only imported.'],
      ['Python needs it to find the first line', 'A normal program starts at the top without it. Here it keeps the start apart from the functions.'] ]),
    fix('To use several cores, you cut the data into chunks, work on each, and combine the parts. But the two lines should agree, and they show `22.5` and `18.33`.\n\nThe chunks have different lengths. Fix `summarize` and `combine`, so that both lines are the same.', { start: `${chunk}${chunkUse}`, solution: `def summarize(chunk):
    return sum(chunk), len(chunk)

def combine(parts):
    return sum(s for s, n in parts) / sum(n for s, n in parts)
${chunkUse}`, hint: 'An average has forgotten how many values it came from. Let each part return its sum **and** its count.', done: 'Return from each part what you need to go on: sums and counts, not averages. The same trap waits in SQL and in every report.', probe: { code: `values = [3, 9, 27, 1, 1, 4, 4]
print(round(combine([summarize(values[:1]), summarize(values[1:6]), summarize(values[6:])]), 6))`, why: 'We cut other numbers into chunks of 1, 5 and 1. The result must be the average of all the values.' }, mistakes: [
      [/temps\s*\[\s*:\s*3\s*\]/, 'With equal chunks the trap disappears, but only for this list. Real data never fits exactly. Return the sum and the count.', `${chunk}
temps = [10, 10, 10, 10, 30, 41]
chunks = [temps[:3], temps[3:]]
print(combine([summarize(c) for c in chunks]))
print(18.33)`] ] }),
    read('Python without the key', 'Since 3.13, there is a second build of Python **without** the GIL, called free-threaded. Since 3.14 it is officially supported, but optional: a normal installation has the GIL.\n\nThere, our four threads needed only 0.13 seconds. A single thread is a little slower than before, about 1 to 8 percent on average in the official tests. Importing a package that is not ready can switch the GIL on again.\n\n`sys._is_gil_enabled()` tells you what is running.', `import sys

print("Python", sys.version_info[:2])
print("GIL:", sys._is_gil_enabled())`),
    kinds ] },
  ...speed,
] }
