import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

/** A practice network that notices how many ask at the same time. */
const network = `import asyncio

busy = most = 0

async def fetch(station):
    global busy, most
    busy += 1
    most = max(most, busy)
    await asyncio.sleep(1)
    busy -= 1
    return len(station)
`
const limitUse = `
names = ["Harbour", "Ridge", "Marsh", "Summit", "Mill"]
print(asyncio.run(fetch_all(names, 2)))
print("at most", most, "at once")`
const servers = `import asyncio

stopped = []

async def forecast(server):
    seconds = {"north": 3, "south": 1, "west": 2}[server]
    try:
        await asyncio.sleep(seconds)
        return f"rain, says {server}"
    except asyncio.CancelledError:
        stopped.append(server)
        raise
`
const serversUse = `
async def main():
    print(await first_answer(["north", "south", "west"]))
    print("stopped:", sorted(stopped))

asyncio.run(main())`
const drawing = `import asyncio

async def draw(station):
    await asyncio.sleep(1 if station != "Ridge" else 3)
    return f"{station}.png"
`
const crewUse = `
stations = ["Ridge", "Mill", "Quay", "Marsh"]
print(asyncio.run(process(stations, draw, 2)))`
const damaged = `import asyncio

async def convert(text):
    await asyncio.sleep(1)
    print("saved", int(text))
`
const damagedMain = `
async def main():
    queue = asyncio.Queue()
    for text in ["14", "--", "6"]:
        queue.put_nowait(text)
    task = asyncio.create_task(worker(queue))
    await queue.join()
    task.cancel()
    print("all done")

asyncio.run(main())`
const link = `import asyncio
from contextlib import asynccontextmanager

class Link:
    def __init__(self, station):
        self.station = station

    async def open(self):
        await asyncio.sleep(1)
        print("open", self.station)

    async def close(self):
        await asyncio.sleep(1)
        print("closed", self.station)
`
const linkUse = `
async def main():
    async with connected("Ridge") as link:
        print("talking to", link.station)
    try:
        async with connected("Marsh"):
            raise ConnectionError("cable cut")
    except ConnectionError as error:
        print(error)

asyncio.run(main())`
const pages = `import asyncio

PAGES = {1: [14, 13], 2: [11, 9], 3: []}
asked = []

async def fetch_page(number):
    await asyncio.sleep(1)
    asked.append(number)
    return PAGES[number]
`
const wind = `import asyncio
from contextlib import aclosing

async def wind():
    print("line open")
    try:
        for speed in [22, 35, 71, 90]:
            await asyncio.sleep(1)
            yield speed
    finally:
        print("line closed")
`
const tank = `import asyncio

class Rain:
    def __init__(self):
        self.total = 0

    async def load(self):
        await asyncio.sleep(1)  # the storage is slow
        return self.total

    async def save(self, value):
        await asyncio.sleep(1)
        self.total = value
`
const rainMain = `
async def main():
    rain = Rain()
    await asyncio.gather(add(rain, 5), add(rain, 3), add(rain, 4))
    print(rain.total)

asyncio.run(main())`
const login = `import asyncio

logins = 0

async def log_in():
    global logins
    logins += 1
    await asyncio.sleep(1)
    return f"key-{logins}"
`
const loginUse = `
async def main():
    service = Service()
    print(await asyncio.gather(*[service.key() for _ in range(3)]))
    print("logins:", logins)

asyncio.run(main())`
const move = `import asyncio

class Store:
    def __init__(self, number, sandbags):
        self.number = number
        self.sandbags = sandbags
        self.lock = asyncio.Lock()
`
const moveMain = `
async def main():
    a, b = Store(1, 50), Store(2, 50)
    await asyncio.gather(move(a, b, 10), move(b, a, 30))
    print(a.sandbags, b.sandbags)

asyncio.run(main())`

export const unit2: Unit = { title: 'Under control', lessons: [
  { id: 'python-4-5', title: 'Limits and signals', summary: 'Not too many at once, and not too early', steps: [
    read('Too much at once', '`gather` with 4000 stations opens 4000 connections in one moment. The other side may refuse you, and your own computer runs out of connections.\n\nA `Semaphore(3)` has 3 places. `async with places:` takes one, or waits until one is free, and gives it back at the end of the block, also after an error.', `import asyncio

async def fetch(station, places):
    async with places:
        print("asking", station)
        await asyncio.sleep(1)
        print("got", station)

async def main():
    places = asyncio.Semaphore(2)
    names = ["Harbour", "Ridge", "Marsh"]
    await asyncio.gather(*[fetch(n, places) for n in names])

asyncio.run(main())`),
    write('Write `fetch_all(stations, limit)`. It returns the list of answers in the order of the stations, and never asks more than `limit` stations at the same time.\n\nLeave `fetch` as it is.', { start: `${network}
async def fetch_all(stations, limit):
    
${limitUse}`, solution: `${network}
async def fetch_all(stations, limit):
    places = asyncio.Semaphore(limit)

    async def polite(station):
        async with places:
            return await fetch(station)

    return await asyncio.gather(*[polite(s) for s in stations])
${limitUse}`, hint: 'Make one semaphore. Write a small inner coroutine that takes a place and then calls `fetch`. Give those to `gather`.', done: 'The inner coroutine is a closure around `places`. You can put such a limit around any function without changing it.', probe: { code: `import time
most = 0
start = time.perf_counter()
print(asyncio.run(fetch_all(["a", "bb", "ccc", "d", "ee", "f", "g"], 3)), most)
print(round(time.perf_counter() - start))`, why: 'We asked 7 stations with a limit of 3. There should be 3 at once, never more, and as soon as one is finished the next one starts.' }, mistakes: [
      [/async with asyncio\.Semaphore\(/, 'Every call makes its **own** semaphore here, and each of them has a free place. All of them must share one: create it once, outside.', `${network}
async def fetch_all(stations, limit):
    async def polite(station):
        async with asyncio.Semaphore(limit):
            return await fetch(station)

    return await asyncio.gather(*[polite(s) for s in stations])
${limitUse}`],
      [/^(?![\s\S]*(Semaphore|batched|Queue))/, 'All stations are asked at once. Create an `asyncio.Semaphore(limit)`, and take a place before each `fetch`.', `${network}
async def fetch_all(stations, limit):
    return await asyncio.gather(*[fetch(s) for s in stations])
${limitUse}`] ] }),
    ask('Why not cut the list into batches of 20 and `gather` one batch after the other?', [
      ['Each batch waits for its slowest station, while 19 places stand empty', 'Right. With a semaphore, the next station starts as soon as **any** place is free. For equal waits, batches are fine and shorter to write.'],
      ['`gather` cannot be called more than once', 'It can, as often as you like. The trouble is only the time that is lost.'],
      ['The results would come in the wrong order', 'Each batch keeps its order, and so do the batches. Only the speed suffers.'] ]),
    read('A signal for many', 'An `asyncio.Event` is a signal that is off at the start. `await event.wait()` waits until somebody calls `event.set()`. Then **all** who wait go on, and later ones do not wait at all.\n\nThat is better than asking again and again in a loop: no time is lost, and nothing runs in vain.', `import asyncio

async def publish(name, checked):
    await checked.wait()
    print("publishing", name)

async def check(checked):
    await asyncio.sleep(2)
    print("readings are fine")
    checked.set()

async def main():
    checked = asyncio.Event()
    await asyncio.gather(publish("website", checked),
                         publish("radio", checked), check(checked))

asyncio.run(main())`),
    fix('The storm warning must wait for the check. It should print `checked`, then `warning sent`. But the program stops: every task waits for something that never comes. Find the reason.', { start: `import asyncio

async def warn(checked):
    await checked.wait()
    print("warning sent")

async def check(checked):
    await asyncio.sleep(1)
    print("checked")

async def main():
    checked = asyncio.Event()
    await asyncio.gather(warn(checked), check(checked))

asyncio.run(main())`, solution: `import asyncio

async def warn(checked):
    await checked.wait()
    print("warning sent")

async def check(checked):
    await asyncio.sleep(1)
    print("checked")
    checked.set()

async def main():
    checked = asyncio.Event()
    await asyncio.gather(warn(checked), check(checked))

asyncio.run(main())`, hint: 'Who switches the signal on?', done: 'On your computer, there is no error message for this. The program hangs, and you wonder. So put a timeout around waits that depend on others.', must: [{ has: /\.wait\(\)/, why: 'The output is right. But the warning must really wait for the signal: keep `await checked.wait()`.' }], mistakes: [
      [/await\s+\w+\.set\(\)/, '`set()` is a normal method and does its work at once. Leave out the `await`.', `import asyncio

async def warn(checked):
    await checked.wait()
    print("warning sent")

async def check(checked):
    print("checked")
    await checked.set()

async def main():
    checked = asyncio.Event()
    await asyncio.gather(warn(checked), check(checked))

asyncio.run(main())`] ] }),
    read('The first one is enough', '`asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)` comes back as soon as one task is finished. It gives you two **sets**: the finished tasks and those that are still running.\n\nIt stops nothing and raises no errors of the tasks. What happens to the rest is your decision. A set has no fixed order, so do not rely on one.', `import asyncio

async def main():
    quick = asyncio.create_task(asyncio.sleep(1, "from the south"))
    slow = asyncio.create_task(asyncio.sleep(5, "from the north"))
    done, running = await asyncio.wait(
        [quick, slow], return_when=asyncio.FIRST_COMPLETED)
    print([task.result() for task in done])
    print(len(running), "still running")
    slow.cancel()

asyncio.run(main())`),
    write('Three servers know the same forecast. Write `first_answer(names)`: ask all of them, return the first answer, and cancel the others.\n\nWait until the others have really stopped before you return. `gather(*running, return_exceptions=True)` does that.', { start: `${servers}
async def first_answer(names):
    
${serversUse}`, solution: `${servers}
async def first_answer(names):
    tasks = [asyncio.create_task(forecast(name)) for name in names]
    done, running = await asyncio.wait(
        tasks, return_when=asyncio.FIRST_COMPLETED)
    for task in running:
        task.cancel()
    await asyncio.gather(*running, return_exceptions=True)
    return done.pop().result()
${serversUse}`, hint: 'Make tasks with `create_task`. After `asyncio.wait`, call `cancel()` on those that still run, wait for them, and take the result of a finished one with `done.pop().result()`.', done: '`cancel()` only sends the message. Waiting afterwards gives the tasks time to clean up.', probe: { code: `async def main():
    print(await first_answer(["west", "north"]))
    print("other tasks:", len(asyncio.all_tasks()) - 1)
asyncio.run(main())`, why: 'We asked two servers, and looked whether any task was still alive after your answer. Cancel the others, and wait for them.' }, mistakes: [
      [/^(?![\s\S]*FIRST_COMPLETED)[\s\S]*asyncio\.wait\(/, 'Without `return_when`, `asyncio.wait` waits for **all** the tasks. Add `return_when=asyncio.FIRST_COMPLETED`.', `${servers}
async def first_answer(names):
    tasks = [asyncio.create_task(forecast(name)) for name in names]
    done, running = await asyncio.wait(tasks)
    print(len(running), "running")
    return done.pop().result()
${serversUse}`],
      [/^(?![\s\S]*\.cancel\()/, 'The other servers go on working for nobody. Call `cancel()` on every task that still runs.', `${servers}
async def first_answer(names):
    tasks = [asyncio.create_task(forecast(name)) for name in names]
    done, running = await asyncio.wait(
        tasks, return_when=asyncio.FIRST_COMPLETED)
    return done.pop().result()
${serversUse}`] ] }) ] },

  { id: 'python-4-6', title: 'Queues and workers', summary: 'A few workers, any amount of work', steps: [
    read('A belt between two sides', 'An `asyncio.Queue` connects those who bring work with those who do it. `await queue.get()` waits when the queue is empty.\n\nThree workers handle three items at a time, whether there are 10 items or a million. Each worker says `queue.task_done()` after an item. `await queue.join()` waits until every item is done. Then the workers, who wait for ever, are cancelled.', `import asyncio

async def worker(name, queue):
    while True:
        station = await queue.get()
        await asyncio.sleep(1)
        print(name, "did", station)
        queue.task_done()

async def main():
    queue = asyncio.Queue()
    for station in ["Harbour", "Ridge", "Marsh"]:
        queue.put_nowait(station)
    workers = [asyncio.create_task(worker(n, queue)) for n in "AB"]
    await queue.join()
    for task in workers:
        task.cancel()
    print("all done")

asyncio.run(main())`),
    order('Put together a worker that handles items until it is cancelled.', 'Take, work, report. The `finally` makes sure that the report comes in every case.', [
      ['import asyncio', 'The module comes first.'],
      ['async def worker(queue):', 'The worker needs only the queue.'],
      ['    while True:', 'It works until somebody cancels it.'],
      ['        item = await queue.get()', 'It waits here when there is nothing to do.'],
      ['        try:', 'The work can go wrong, so it stands in a `try`.'],
      ['            print("working on", item)', 'This is the work itself.'],
      ['        finally:', 'This part runs after good and bad work.'],
      ['            queue.task_done()', 'The queue counts this item as finished.'],
      ['queue = asyncio.Queue()\nqueue.put_nowait("Mill")\nprint(queue.qsize(), "waiting")', 'Below the function, a queue is filled.'] ]),
    write('Write `process(items, work, crew)`. `crew` workers take the items from a queue and call `await work(item)`. It returns a dictionary of item to result.\n\nThe dictionary should have the order of `items`, not the order in which the work was finished.', { start: `${drawing}
async def process(items, work, crew):
    
${crewUse}`, solution: `${drawing}
async def process(items, work, crew):
    queue = asyncio.Queue()
    for item in items:
        queue.put_nowait(item)
    found = {}

    async def worker():
        while True:
            item = await queue.get()
            found[item] = await work(item)
            queue.task_done()

    workers = [asyncio.create_task(worker()) for _ in range(crew)]
    await queue.join()
    for task in workers:
        task.cancel()
    return {item: found[item] for item in items}
${crewUse}`, hint: 'Fill the queue. An inner coroutine `worker()` stores each result in a dictionary. After `queue.join()`, cancel the workers, and build the result in the order of `items`.', done: 'With a queue, you can also add items while the workers are busy. With a semaphore and `gather`, the list must be complete at the start.', probe: { code: `busy = most = 0
async def work(n):
    global busy, most
    busy += 1
    most = max(most, busy)
    await asyncio.sleep(10 - n)
    busy -= 1
    return n * n
async def main():
    print(await process([1, 2, 3, 4, 5], work, 3), most)
    print(await process([], work, 2))
    await asyncio.sleep(0)
    print("left over:", len(asyncio.all_tasks()) - 1)
asyncio.run(main())`, why: 'We used 3 workers for 5 items, and no items at all. There should be 3 at once, the results in the order of the items, and no worker left at the end.' }, mistakes: [
      [/^(?![\s\S]*(task_done|TaskGroup|gather|empty\(\)|QueueEmpty|None))/, 'Nobody says `queue.task_done()`, so `queue.join()` waits for ever. Say it after each item.', `${drawing}
async def process(items, work, crew):
    queue = asyncio.Queue()
    for item in items:
        queue.put_nowait(item)
    found = {}

    async def worker():
        while True:
            item = await queue.get()
            found[item] = await work(item)

    workers = [asyncio.create_task(worker()) for _ in range(crew)]
    await queue.join()
    return found
${crewUse}`],
      [/return\s+found\b/, 'The Ridge took longest, so it stands last in `found`. Build the result in the order of `items`.', `${drawing}
async def process(items, work, crew):
    queue = asyncio.Queue()
    for item in items:
        queue.put_nowait(item)
    found = {}

    async def worker():
        while True:
            item = await queue.get()
            found[item] = await work(item)
            queue.task_done()

    workers = [asyncio.create_task(worker()) for _ in range(crew)]
    await queue.join()
    for task in workers:
        task.cancel()
    return found
${crewUse}`] ] }),
    fix('One damaged reading, `--`, ends the only worker, and `join` waits for ever. The program should print `saved 14`, `skipped --`, `saved 6` and `all done`. Fix `worker`.', { start: `${damaged}
async def worker(queue):
    while True:
        text = await queue.get()
        await convert(text)
        queue.task_done()
${damagedMain}`, solution: `${damaged}
async def worker(queue):
    while True:
        text = await queue.get()
        try:
            await convert(text)
        except ValueError:
            print("skipped", text)
        finally:
            queue.task_done()
${damagedMain}`, hint: 'Catch the ValueError inside the loop, so the worker lives on. `task_done()` must be called in every case, so it belongs in a `finally`.', done: 'A dead worker makes no noise. With ten workers and ten damaged readings, everything stands still, and nobody sees why.', probe: { code: `import contextlib, io
async def convert(text):
    raise ValueError("bad")
asyncio.run(main())`, why: 'We let every reading fail. Each one must be reported and counted as done.' }, mistakes: [
      [/except[^\n]*:\s*\n\s+print\([^\n]*\n\s+(continue|break)/, 'After the damaged reading, `task_done()` is skipped, so the queue still counts one open item. Put it into a `finally`.', `${damaged}
async def worker(queue):
    while True:
        text = await queue.get()
        try:
            await convert(text)
        except ValueError:
            print("skipped", text)
            continue
        queue.task_done()
${damagedMain}`],
      [/try:\s*\n\s+while True/, 'The `try` stands around the loop, so the first damaged reading still ends the loop. Put it inside.', `${damaged}
async def worker(queue):
    try:
        while True:
            text = await queue.get()
            await convert(text)
            queue.task_done()
    except ValueError:
        print("skipped", text)
${damagedMain}`] ] }),
    read('When the work comes too fast', 'A queue without a limit takes everything. If the readings come faster than the workers can go, it grows until the memory is full.\n\nWith `asyncio.Queue(maxsize=100)`, `await queue.put(...)` **waits** while the queue is full. So the fast side slows down to the speed of the slow side. This is called **backpressure**.', `import asyncio

async def bring(queue):
    for n in [1, 2, 3]:
        await queue.put(n)
        print("brought", n)

async def main():
    queue = asyncio.Queue(maxsize=1)
    task = asyncio.create_task(bring(queue))
    for _ in range(3):
        await asyncio.sleep(1)
        print("took", await queue.get())
    await task

asyncio.run(main())`),
    ask('The storm brings 5000 readings per second, and the workers manage 1000. The queue has `maxsize=2000`. What does this limit do, and what does it not do?', [
      ['It protects the memory. The readings still pile up on the sending side, so somebody must decide what to drop or add more workers', 'Right. A limit makes the problem visible early, at a place where you can decide. It does not make anybody faster.'],
      ['It makes the workers faster', 'They work at the same speed as before. Only the side that brings the readings has to wait.'],
      ['It throws away the readings that do not fit', '`put` waits, it does not drop anything. Only `put_nowait` refuses: it raises `QueueFull`, and then you decide.'] ]),
    fix('A storm warning must go first, so here is a `PriorityQueue`: the smallest entry comes out first. But two warnings with the same number stop the program, because Python then compares the dictionaries.\n\nIt should print `storm`, `ice`, `fog`: the same importance goes in the order of arrival. Fix it.', { start: `import asyncio

async def main():
    queue = asyncio.PriorityQueue()
    for urgency, kind in [(2, "ice"), (1, "storm"), (2, "fog")]:
        queue.put_nowait((urgency, {"kind": kind}))
    while not queue.empty():
        urgency, warning = await queue.get()
        print(warning["kind"])

asyncio.run(main())`, solution: `import asyncio
from itertools import count

async def main():
    queue = asyncio.PriorityQueue()
    numbers = count()
    for urgency, kind in [(2, "ice"), (1, "storm"), (2, "fog")]:
        queue.put_nowait((urgency, next(numbers), {"kind": kind}))
    while not queue.empty():
        urgency, number, warning = await queue.get()
        print(warning["kind"])

asyncio.run(main())`, hint: 'Tuples are compared from left to right. Put a running number in the middle, which is never equal. `itertools.count()` or `enumerate` can make it.', done: 'Urgency, running number, data: this triple is the standard shape. The number also keeps the order fair.', must: [{ has: /PriorityQueue/, why: 'The order is right. Keep the `PriorityQueue`, because in real life the warnings arrive one by one.' }], mistakes: [
      [/\(\s*urgency\s*,\s*kind\b/, 'Now the names decide between equal numbers, so `fog` comes before `ice`, although `ice` arrived first. Put a running number in the middle.', `import asyncio

async def main():
    queue = asyncio.PriorityQueue()
    for urgency, kind in [(2, "ice"), (1, "storm"), (2, "fog")]:
        queue.put_nowait((urgency, kind, {"kind": kind}))
    while not queue.empty():
        print((await queue.get())[2]["kind"])

asyncio.run(main())`] ] }) ] },

  { id: 'python-4-7', title: 'async with and async for', summary: 'Open, stream and close with waiting in between', steps: [
    read('When opening takes time', 'Opening a connection means waiting, and closing it does too. A normal `with` cannot wait. `async with` can: it awaits the start and the end.\n\nYou know `@contextmanager` with one `yield`. `@asynccontextmanager` is the same for `async def`. The clean-up belongs in a `finally`, as always.', `import asyncio
from contextlib import asynccontextmanager

@asynccontextmanager
async def radio_mast(name):
    await asyncio.sleep(1)
    print(name, "warmed up")
    try:
        yield name.upper()
    finally:
        await asyncio.sleep(1)
        print(name, "switched off")

async def main():
    async with radio_mast("north mast") as mast:
        print("sending over", mast)

asyncio.run(main())`),
    write('Write `connected(station)` with `@asynccontextmanager`. It makes a `Link`, opens it, hands it out, and closes it in every case.', { start: `${link}
@asynccontextmanager
async def connected(station):
    
${linkUse}`, solution: `${link}
@asynccontextmanager
async def connected(station):
    link = Link(station)
    await link.open()
    try:
        yield link
    finally:
        await link.close()
${linkUse}`, hint: 'Make the link, `await link.open()`, then `try`, `yield link`, `finally`, and `await link.close()`.', done: 'Database and web packages work in exactly this way: `async with pool.connection() as c:`.', probe: { code: `async def main():
    try:
        async with asyncio.timeout(3):
            async with connected("Summit"):
                await asyncio.sleep(60)
    except TimeoutError:
        print("too late")
asyncio.run(main())`, why: 'We cancelled the block with a timeout. The link must be closed in that case too.' }, mistakes: [
      [/yield\s+link\s*\n\s+(await\s+)?link\.close/, 'After an error in the block, the line below `yield` does not run, so the Marsh stays open. Use `try` and `finally`.', `${link}
@asynccontextmanager
async def connected(station):
    link = Link(station)
    await link.open()
    yield link
    await link.close()
${linkUse}`],
      [/(?<!await )link\.(open|close)\(\)/, '`open` and `close` are coroutines. Without `await`, nothing is opened or closed.', `${link}
@asynccontextmanager
async def connected(station):
    link = Link(station)
    link.open()
    try:
        yield link
    finally:
        link.close()
${linkUse}`] ] }),
    read('A stream with pauses', 'An `async def` function with `yield` is an **async generator**. Between two values, it can wait. You go through it with `async for`.\n\nThis is the pipeline from Advanced Python, for data that arrives slowly: the next page is asked for only when you need it.', `import asyncio

async def readings(station):
    for degrees in [14, 13, 11]:
        await asyncio.sleep(1)
        yield degrees

async def main():
    async for degrees in readings("Harbour"):
        print(degrees)
    print([d async for d in readings("Harbour") if d > 12])

asyncio.run(main())`),
    says('Each reading needs 1 second. The loop takes 3 readings and spends 1 second on each. How long does it take?', `import asyncio
import time

async def readings():
    for n in range(3):
        await asyncio.sleep(1)
        yield n

async def main():
    start = time.perf_counter()
    async for n in readings():
        await asyncio.sleep(1)
    print(round(time.perf_counter() - start))

asyncio.run(main())`, [
      ['6', 'Right. `async for` handles **one after the other**: wait for a value, work on it, wait for the next one. It only allows other tasks to run in between. To load and work at the same time, put a queue between two tasks.'],
      ['3', 'For that, loading and working would have to overlap. Here, the generator goes on only when the loop asks for the next value.'],
      ['4', 'That is possible with a queue between two tasks. `async for` alone never works ahead.'] ]),
    write('The archive hands out its readings page by page, and an empty page is the end. Write the async generator `archive()`. It yields one reading after the other and asks for a page only when it is needed.', { start: `${pages}
async def archive():
    

async def main():
    async for reading in archive():
        print(reading)
    print("pages asked:", asked)

asyncio.run(main())`, solution: `${pages}
async def archive():
    number = 1
    while page := await fetch_page(number):
        for reading in page:
            yield reading
        number += 1

async def main():
    async for reading in archive():
        print(reading)
    print("pages asked:", asked)

asyncio.run(main())`, hint: 'Count the pages from 1. Fetch a page, stop when it is empty, yield each reading, and go on to the next number.', done: 'Our answer uses `:=`, which stores a value and tests it in one step. `yield from` does not exist in async generators, so the inner loop stays.', probe: { code: `asked.clear()
PAGES.update({1: [5], 2: [6, 7], 3: [8], 4: []})
async def main():
    stream = archive()
    print(await anext(stream), await anext(stream), asked)
    print([r async for r in stream], asked)
asyncio.run(main())`, why: 'We took two readings and looked which pages were asked for. Only page 1 and page 2 should have been. Then we took the rest.' }, mistakes: [
      [/yield\s+from/, 'Python does not allow `yield from` in an `async def`. Loop over the page, and `yield` each reading.', `${pages}
async def archive():
    number = 1
    while page := await fetch_page(number):
        yield from page
        number += 1

async def main():
    async for reading in archive():
        print(reading)

asyncio.run(main())`],
      [/^(?![\s\S]*await\s+fetch_page)/, '`fetch_page` is a coroutine. Without `await`, you hold the coroutine and not the page.', `${pages}
async def archive():
    number = 1
    while page := fetch_page(number):
        for reading in page:
            yield reading
        number += 1

async def main():
    async for reading in archive():
        print(reading)

asyncio.run(main())`] ] }),
    read('Leaving early', 'When you leave an `async for` with `break`, the generator still stands at its `yield`. Its `finally` has not run, so the connection stays open until Python cleans up at some later time.\n\n`aclosing` from `contextlib` closes it at the end of the block. Use it whenever you may not go to the end.', `${wind}
async def main():
    async with aclosing(wind()) as speeds:
        async for speed in speeds:
            if speed > 30:
                break
    print("next task")

asyncio.run(main())`),
    fix('The storm at 71 is found, but the line is closed too late: `line closed` should come before `warning: 71`. Fix `find_storm`.', { start: `${wind}
async def find_storm(limit):
    async for speed in wind():
        if speed > limit:
            return speed

async def main():
    print("warning:", await find_storm(60))

asyncio.run(main())`, solution: `${wind}
async def find_storm(limit):
    async with aclosing(wind()) as speeds:
        async for speed in speeds:
            if speed > limit:
                return speed

async def main():
    print("warning:", await find_storm(60))

asyncio.run(main())`, hint: '`return` leaves the loop early, like `break`. Which block closes the generator at its end?', done: 'Stations have only a few lines. Those that nobody closes are missing the next time you need one.', probe: { code: `asyncio.run(find_storm(500))
print(asyncio.run(find_storm(30)))`, why: 'We looked for a storm that is not there, and for one above 30. The line must be closed once each time, and the right speed must come back.' }, mistakes: [
      [/print\(\s*["']line closed/, 'The text is in the right place, but the line itself is still open. Let `aclosing` close the generator.', `${wind.replace('print("line closed")', 'pass')}
async def find_storm(limit):
    async for speed in wind():
        if speed > limit:
            print("line closed")
            return speed

async def main():
    print("warning", await find_storm(60))

asyncio.run(main())`] ] }) ] },

  { id: 'python-4-8', title: 'Races between tasks', summary: 'Shared data, and the gap at every await', steps: [
    read('Two tasks, one number', 'The loop never interrupts between two `await`s. But **at** an `await`, others run, and what you read before may be old when you go on.\n\nRead, wait, write: two tasks read 0, and both write their own sum. One is lost, without an error. This is a **race condition**.', `import asyncio

total = 0

async def add(mm):
    global total
    old = total
    await asyncio.sleep(1)
    total = old + mm

async def main():
    await asyncio.gather(add(5), add(3))
    print(total)

asyncio.run(main())`, { show: { k: 'sessions', who: ['Task 1 adds 5', 'Task 2 adds 3'], steps: [
      { by: 0, code: 'old = total', note: 'reads 0' }, { by: 1, code: 'old = total', note: 'also reads 0' }, { by: 0, code: 'total = old + 5', note: 'total is 5' }, { by: 1, code: 'total = old + 3', note: 'total is 3, the 5 is lost', bad: true } ] } }),
    says('Here the waiting comes first. What does this print?', `import asyncio

total = 0

async def add(mm):
    global total
    await asyncio.sleep(1)
    total = total + mm

async def main():
    await asyncio.gather(*[add(1) for _ in range(100)])
    print(total)

asyncio.run(main())`, [
      ['100', 'Right. Between reading `total` and storing it, there is no `await`, so no other task can get in between. If you can, bring all values first and change shared data in one go.'],
      ['1', 'That happens when an `await` stands between reading and writing. Here both are in the same line.'],
      ['Something different each time', 'With tasks, the switch happens only at an `await`. That is different with threads, which come in the next lesson.'] ]),
    read('One at a time, please', 'Sometimes the `await` in the middle cannot be avoided, because the storage itself is slow. Then a **lock** protects the steps that belong together.\n\nOnly one task can be inside `async with lock:`. The others wait at the door. Keep the block short, and do not wait for slow things inside if you can avoid it.', `import asyncio

lock = asyncio.Lock()

async def visit(name):
    async with lock:
        print(name, "goes in")
        await asyncio.sleep(1)
        print(name, "comes out")

async def main():
    await asyncio.gather(visit("Leila"), visit("Tomasz"))

asyncio.run(main())`),
    write('Three rain reports arrive together, and only the last one counts: the program prints 4 instead of 12. Write `add(rain, mm)` with a lock, so that nothing is lost.\n\nThe lock may stand at the top of the file, or be a part of `Rain`.', { start: `${tank}
async def add(rain, mm):
    old = await rain.load()
    await rain.save(old + mm)
${rainMain}`, solution: `${tank}
lock = asyncio.Lock()

async def add(rain, mm):
    async with lock:
        old = await rain.load()
        await rain.save(old + mm)
${rainMain}`, hint: 'Loading and saving belong together. Put both into one `async with` block, and use the same lock for all the calls.', done: 'The three reports now take 6 seconds instead of 2. A lock is right, but it costs time. So protect only what really belongs together.', probe: { code: `for name, value in list(globals().items()):
    if isinstance(value, asyncio.Lock):
        globals()[name] = asyncio.Lock()
async def main():
    rain = Rain()
    await asyncio.gather(*[add(rain, n) for n in range(10)])
    print(rain.total)
asyncio.run(main())`, why: 'We sent ten reports at once, and some were lost. All of them must use the same lock, around loading and saving together.' }, mistakes: [
      [/async with asyncio\.Lock\(\)/, 'Each call makes its own lock here, and nobody else ever waits for it. Create one lock outside of the function.', `${tank}
async def add(rain, mm):
    async with asyncio.Lock():
        old = await rain.load()
        await rain.save(old + mm)
${rainMain}`],
      [/async with[^\n]*\n\s+old\s*=[^\n]*\n(\s{4})?await rain\.save|old\s*=[^\n]*\n\s+async with/, 'Only one of the two steps is protected. Between loading and saving, another task can still get in. Put both into the block.', `${tank}
lock = asyncio.Lock()

async def add(rain, mm):
    old = await rain.load()
    async with lock:
        await rain.save(old + mm)
${rainMain}`] ] }),
    write('`Service.key()` logs in once and then hands out the same key. But at the start, three tasks find no key, and all three log in.\n\nRepair it with a lock, so that there is exactly one login.', { start: `${login}
class Service:
    def __init__(self):
        self._key = None

    async def key(self):
        if self._key is None:
            self._key = await log_in()
        return self._key
${loginUse}`, solution: `${login}
class Service:
    def __init__(self):
        self._key = None
        self._lock = asyncio.Lock()

    async def key(self):
        async with self._lock:
            if self._key is None:
                self._key = await log_in()
        return self._key
${loginUse}`, hint: 'The question `is None` and the login belong together. Both go inside the lock, so the second task sees the key of the first.', done: 'Checking and then acting is the most common race of all. It looks harmless, because each line alone is right.', probe: { code: `async def main():
    a, b = Service(), Service()
    print(await asyncio.gather(a.key(), b.key(), a.key(), b.key()), logins)
    print(await a.key(), logins)
asyncio.run(main())`, why: 'We used two services at the same time. Each one needs its own key and its own lock, and exactly one login.' }, mistakes: [
      [/if\s+self\._key\s+is\s+None:\s*\n\s+async with[^\n]*\n\s+self\._key\s*=/, 'All three tasks ask before the lock, find no key, and then log in one after the other. Ask **inside** the lock.', `${login}
class Service:
    def __init__(self):
        self._key = None
        self._lock = asyncio.Lock()

    async def key(self):
        if self._key is None:
            async with self._lock:
                self._key = await log_in()
        return self._key
${loginUse}`],
      [/async with asyncio\.Lock\(\)/, 'Each call makes its own lock, so nobody waits for anybody. Create it once, in `__init__`.', `${login}
class Service:
    def __init__(self):
        self._key = None

    async def key(self):
        async with asyncio.Lock():
            if self._key is None:
                self._key = await log_in()
        return self._key
${loginUse}`] ] }),
    fix('Sandbags move between two stores, in both directions at once. Each task holds one lock and waits for the other one: a **deadlock**. Nobody ever goes on.\n\nFix `move`: all tasks take the locks in the same order, the smaller number first. It should print `70 30`.', { start: `${move}
async def move(source, target, count):
    async with source.lock:
        await asyncio.sleep(1)  # counting
        async with target.lock:
            source.sandbags -= count
            target.sandbags += count
${moveMain}`, solution: `${move}
async def move(source, target, count):
    first, second = sorted([source, target], key=lambda s: s.number)
    async with first.lock:
        await asyncio.sleep(1)  # counting
        async with second.lock:
            source.sandbags -= count
            target.sandbags += count
${moveMain}`, hint: '`first, second = sorted([source, target], key=...)`. Take the locks of `first` and `second`. The bags still go from `source` to `target`.', done: 'When everybody takes the locks in one agreed order, no circle can form. This rule is the same for threads and for databases.', must: [{ has: /\.lock\b/, why: 'The numbers are right. Keep the locks, and take them in a fixed order.' }], probe: { code: `async def main():
    a, b, c = Store(3, 9), Store(1, 9), Store(2, 9)
    await asyncio.gather(move(a, b, 1), move(b, c, 2), move(c, a, 3))
    print(a.sandbags, b.sandbags, c.sandbags)
asyncio.run(main())`, why: 'We moved bags in a circle between three stores. Sort by `number`, and move the bags in the right direction.' }, mistakes: [
      [/first\.sandbags|second\.sandbags/, 'Now the bags always go from the smaller number to the larger one. The order is only for the locks. The bags go from `source` to `target`.', `${move}
async def move(source, target, count):
    first, second = sorted([source, target], key=lambda s: s.number)
    async with first.lock:
        async with second.lock:
            first.sandbags -= count
            second.sandbags += count
${moveMain}`] ] }),
    gap('Complete the rules for shared data in async code.', `import asyncio

async def main():
    lock = asyncio.___()
    level = 0

    async def rise():
        nonlocal level
        async ___ lock:
            old = level
            await asyncio.sleep(0)
            level = old + 1

    await asyncio.gather(rise(), rise())
    print(level)

asyncio.run(main())`, 'It prints 2. Without the lock, both would read 0 and the result would be 1.', [
      [['Lock', 'Only one task can hold it.'], ['Event', 'An Event is a signal. It lets everybody through at once when it is set.'], ['Queue', 'A queue passes items on. It cannot be used with `async with`.']],
      [['with', 'It takes the lock and gives it back at the end, also after an error.'], ['for', '`async for` goes through a stream of values.'], ['def', '`async def` begins a coroutine.']] ]) ] },
] }
