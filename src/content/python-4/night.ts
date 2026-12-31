import { fix, read, write } from '../make.ts'
import type { Lesson } from '../types.ts'
import { broken, runner } from './testing.ts'

const field = `import asyncio

busy = most = 0

async def fetch(station):
    """The Summit never answers, the Marsh has a broken cable."""
    global busy, most
    busy += 1
    most = max(most, busy)
    try:
        await asyncio.sleep(3600 if station == "Summit" else 1)
        if station == "Marsh":
            raise ConnectionError("cable")
        return {"Harbour": 61, "Ridge": 94, "Mill": 0}[station]
    finally:
        busy -= 1
`
const fieldUse = `
names = ["Summit", "Harbour", "Marsh", "Ridge", "Mill"]
print(asyncio.run(winds(names, limit=2, seconds=5)))
print("at most", most, "at once")`
const streamUse = `
async def wind():
    for speed in [40, 81, 95, 70, 60, 88, 30]:
        await asyncio.sleep(1)
        yield speed

async def main():
    async for change in changes(wind(), 75):
        print(change)

asyncio.run(main())`
const tasksUse = `
night = ExceptionGroup("night", [
    ConnectionError("Marsh: cable"),
    ExceptionGroup("reports", [
        ValueError("map: no data"),
        ExceptionGroup("mail", [TimeoutError("server")]),
    ]),
])
for line in reasons(night):
    print(line)`
const sms = `import asyncio

phone = []

async def send(text):
    await asyncio.sleep(1)
    phone.append(text)
`
const smsUse = `
async def main():
    alarm = Alarm()
    await asyncio.gather(alarm.warn("Ridge"), alarm.warn("Ridge"),
                         alarm.warn("Mill"))
    await alarm.warn("Ridge")
    print(phone)

asyncio.run(main())`
const gusts = `
stream = [("Ridge", 94), ("Mill", 20), ("Ridge", 71), ("Ridge", 99),
          ("Mill", 35), ("Ridge", 60)]
print(strongest(iter(stream), 2))`
const guard = `async def watch(read, warn, sleep):
    """Reads every 10 seconds. Two readings above 75 in a row
    give one warning, and then it ends."""
    high = 0
    while high < 2:
        speed = await read()
        high = high + 1 if speed > 75 else 0
        if high < 2:
            await sleep(10)
    await warn(speed)
`
const planUse = `
print(waves({"publish": ["map", "text"], "map": ["fetch"],
             "text": ["fetch"], "fetch": []}))
try:
    waves({"map": ["text"], "text": ["map"]})
except ValueError as error:
    print(error)`

export const night: Lesson = { id: 'python-4-project', title: 'Project: the storm night', summary: 'Seven real questions with little help', project: true, steps: [
  read('A night at Highfell', 'On 17 March, a storm came over the mountains, and the programs of Highfell Weather had a bad night. Amara Nwosu, who leads the service, wants them to be ready for the next one.\n\nSeven questions, each on its own, with short hints. Before you write, ask: what waits here, what is shared, and what happens when it fails?'),
  write('Write `winds(stations, *, limit, seconds)`. It asks at most `limit` stations at once and gives each question `seconds` of time. The clock starts when the question is asked, not while it waits for a place.\n\nIt returns a dictionary in the order of the stations. After a timeout or a ConnectionError, the value is None.', { start: `${field}
async def winds(stations, *, limit, seconds):
    
${fieldUse}`, solution: `${field}
async def winds(stations, *, limit, seconds):
    places = asyncio.Semaphore(limit)

    async def one(station):
        async with places:
            try:
                async with asyncio.timeout(seconds):
                    return await fetch(station)
            except (TimeoutError, ConnectionError):
                return None

    answers = await asyncio.gather(*[one(s) for s in stations])
    return dict(zip(stations, answers))
${fieldUse}`, hint: 'An inner coroutine for one station: first the place, then the `try`, then the timeout. `gather` keeps the order.', done: 'The place on the outside, the clock on the inside. The other way round, stations at the end of the line would lose their time while they wait.', probe: { code: `async def fetch(station):
    global busy, most
    busy += 1
    most = max(most, busy)
    await asyncio.sleep(2)
    busy -= 1
    return len(station)
busy = most = 0
print(asyncio.run(winds(["a", "bb", "ccc", "dddd"], limit=1, seconds=3)), most)
async def fetch(station):
    raise KeyError(station)
try:
    print(asyncio.run(winds(["x"], limit=1, seconds=3)))
except KeyError:
    print("a mistake in the code goes through")`, why: 'We asked four stations one by one, each with 2 of its 3 seconds, so none of them is late. We also tried a KeyError, which is a mistake in the code and must go through.' }, mistakes: [
    [/async with asyncio\.timeout\([^)]*\):\s*\n\s+async with \w+:/, 'Here the clock runs while the station waits for its place, so the last ones are late before they are asked. Take the place first, then start the timeout.', `${field}
async def winds(stations, *, limit, seconds):
    places = asyncio.Semaphore(limit)

    async def one(station):
        try:
            async with asyncio.timeout(seconds):
                async with places:
                    return await fetch(station)
        except (TimeoutError, ConnectionError):
            return None

    answers = await asyncio.gather(*[one(s) for s in stations])
    return dict(zip(stations, answers))

names = ["Summit", "Harbour", "Marsh", "Ridge", "Mill"]
print(asyncio.run(winds(names, limit=1, seconds=5)))
print("at most", most, "at once")`] ] }),
  write('The siren was switched on for every single gust. Write the async generator `changes(speeds, limit)`. It yields a tuple such as `("storm", 81)` when the wind rises **above** the limit, and `("calm", 70)` when it is back at the limit or below. In between, it is silent. At the start, it is calm.', { start: `import asyncio

async def changes(speeds, limit):
    
${streamUse}`, solution: `import asyncio

async def changes(speeds, limit):
    storm = False
    async for speed in speeds:
        if (speed > limit) != storm:
            storm = not storm
            yield ("storm" if storm else "calm"), speed
${streamUse}`, hint: 'Remember whether there is a storm right now. Yield only when the new reading says something else.', done: 'Four changes, where seven readings came in. Most alarms are ignored because there are too many of them.', probe: { code: `async def other():
    for s in [10, 10, 11, 10]:
        yield s
async def main():
    print([c async for c in changes(other(), 10)])
    print([c async for c in changes(other(), 5)])
    print([c async for c in changes(other(), 99)])
asyncio.run(main())`, why: 'We tried readings exactly at the limit, a storm from the first reading on, and a calm night. Exactly at the limit counts as calm.' }, mistakes: [
    [/^(?![\s\S]*async\s+for\s+\w+\s+in\s+speeds)/, '`speeds` is an async stream, so you need `async for`.', `import asyncio

async def changes(speeds, limit):
    storm = False
    for speed in speeds:
        if (speed > limit) != storm:
            storm = not storm
            yield ("storm" if storm else "calm"), speed
${streamUse}`] ] }),
  write('In the morning, one `ExceptionGroup` stood in the log, with more groups inside it. Write `reasons(error)`. It returns a flat list of lines such as `ConnectionError: Marsh: cable`, one for each real error, in order.\n\nGroups can stand inside groups, as deep as they like.', { start: `def reasons(error):
    
${tasksUse}`, solution: `def reasons(error):
    if isinstance(error, BaseExceptionGroup):
        return [line for inner in error.exceptions
                for line in reasons(inner)]
    return [f"{type(error).__name__}: {error}"]
${tasksUse}`, hint: 'A function that calls itself: for a group, collect the reasons of everything in `error.exceptions`. For a normal error, return a list with one line.', done: 'A group that contains groups is a tree, and trees like functions that call themselves.', probe: { code: `print(reasons(KeyError("x")))
deep = ValueError("deep")
for n in range(30):
    deep = ExceptionGroup(str(n), [deep])
print(reasons(deep))`, why: 'We passed one normal error without any group, and an error inside 30 groups.' }, mistakes: [
    [/^(?![\s\S]*reasons\([\s\S]*reasons\((?!night))/, 'This opens only the outer group. For the groups inside, call `reasons` again.', `def reasons(error):
    return [f"{type(e).__name__}: {e}" for e in error.exceptions]
${tasksUse}`] ] }),
  fix('Two people reported the same storm at the same moment, and everybody in the valley got the warning twice. `Alarm` should warn once for each station, also when the calls come together.\n\nIf sending fails, a later call must be able to try again. Fix `warn`.', { start: `${sms}
class Alarm:
    def __init__(self):
        self.warned = set()

    async def warn(self, station):
        if station not in self.warned:
            await send(f"Storm at {station}")
            self.warned.add(station)
${smsUse}`, solution: `${sms}
class Alarm:
    def __init__(self):
        self.warned = set()
        self.lock = asyncio.Lock()

    async def warn(self, station):
        async with self.lock:
            if station not in self.warned:
                await send(f"Storm at {station}")
                self.warned.add(station)
${smsUse}`, hint: 'Between the question and the answer there is an `await`. What holds the second caller back until the first one is finished?', done: 'With one lock, the Mill waits for the Ridge. If that is too slow, you can give each station its own lock.', probe: { code: `phone.clear()
real = send
async def send(text):
    if len(phone) == 0:
        phone.append("cut")
        raise ConnectionError("cut")
    await real(text)
async def main():
    alarm = Alarm()
    print(await asyncio.gather(alarm.warn("Quay"), alarm.warn("Quay"), alarm.warn("Quay"), return_exceptions=True))
    print(phone)
asyncio.run(main())`, why: 'We let the first sending fail while two other calls were waiting. One of them must send the warning, exactly once.' }, mistakes: [
    [/self\.warned\.add\([^\n]*\n\s+await send/, 'This order stops the double warning. But if sending fails, the station is marked as warned, and nobody is told. Go back to the old order, and use a lock.', `${sms}
class Alarm:
    def __init__(self):
        self.warned = set()

    async def warn(self, station):
        if station not in self.warned:
            self.warned.add(station)
            await send(f"Storm at  {station}")
${smsUse}`] ] }),
  write('The night brought 9 million gusts. Write `strongest(gusts, k)`. It gets a **stream** of tuples of station and speed, and returns a dictionary of station to a list with its `k` strongest speeds, highest first.\n\nKeep at most `k` speeds for each station in memory.', { start: `import heapq
from collections import defaultdict

def strongest(gusts, k):
    
${gusts}`, solution: `import heapq
from collections import defaultdict

def strongest(gusts, k):
    best = defaultdict(list)
    for station, speed in gusts:
        heap = best[station]
        heapq.heappush(heap, speed)
        if len(heap) > k:
            heapq.heappop(heap)
    return {s: sorted(heap, reverse=True) for s, heap in best.items()}
${gusts}`, hint: 'One small heap for each station. Push the new speed. If there are more than `k`, `heappop` throws out the smallest one.', done: 'The heap keeps the smallest of the best at the front, exactly the one that must go. 9 million gusts, and only a few numbers in memory.', probe: { code: `import tracemalloc
tracemalloc.start()
answer = strongest((("Quay", n * 7919 % 30011) for n in range(30000)), 3)
peak = tracemalloc.get_traced_memory()[1]
tracemalloc.stop()
print(answer, "small memory:", peak < 60000)
print(strongest([("A", 1)], 5), strongest([], 2))`, why: 'We sent 30000 gusts from one station and looked at the memory. Do not store them all: throw the weakest one out as soon as there are more than `k`.' }, mistakes: [
    [/heapq\.nlargest\(/, '`nlargest` is right for one list, but to use it here you first store all the gusts of a station. Keep a small heap for each station while the stream goes by.', `import heapq
from collections import defaultdict

def strongest(gusts, k):
    best = defaultdict(list)
    for station, speed in gusts:
        best[station].append(speed)
    return {s: tuple(heapq.nlargest(k, v)) for s, v in best.items()}
${gusts}`] ] }),
  write('Some jobs need the results of others. Write `waves(needs)`. It returns a list of lists: first all jobs that need nothing, then those whose needs are done, and so on. The jobs that stand in one list could run at the same time. Sort each list by name.\n\nIf jobs wait for each other in a circle, raise a ValueError: `these jobs wait for each other: map, text`.', { start: `def waves(needs):
    
${planUse}`, solution: `def waves(needs):
    done, result = set(), []
    while len(done) < len(needs):
        ready = sorted(job for job, wants in needs.items()
                       if job not in done and done.issuperset(wants))
        if not ready:
            stuck = ", ".join(sorted(set(needs) - done))
            raise ValueError(f"these jobs wait for each other: {stuck}")
        result.append(ready)
        done.update(ready)
    return result
${planUse}`, hint: 'Keep a set `done`. In each round, find all jobs that are not done and whose needs are all in `done`. If you find none, although some are left, they wait for each other.', done: 'You are close to the heart of a scheduler. In the final project, a module of the standard library does this part for you.', probe: { code: `print(waves({}), waves({"b": [], "a": []}))
print(waves({"e": ["d"], "d": ["c"], "c": [], "x": ["c"], "y": ["e", "x"]}))
try:
    print(waves({"ok": [], "a": ["b", "ok"], "b": ["c"], "c": ["a"]}))
except ValueError as error:
    print(error)`, why: 'We tried no jobs, a longer chain, and a circle of three next to a good job. The message names only those that cannot run.' }, mistakes: [
    [/^(?![\s\S]*raise)/, 'With a circle, no job is ever ready, and the loop turns for ever or ends too early. When a round finds nothing, raise the ValueError.', `def waves(needs):
    done, result = set(), []
    for _ in needs:
        ready = sorted(j for j in needs if j not in done
                       and done.issuperset(needs[j]))
        result.append(ready)
        done.update(ready)
    return result
${planUse}`] ] }),
  write('Amara wants proof that `watch` works. Write `TestWatch`. We will run it against wrong versions.\n\nThink of the limit 75, of a single gust between two calm readings, of the waiting time, and of how many warnings there are. Nothing should really wait.', { files: runner, start: `import asyncio
import unittest
from unittest.mock import AsyncMock
from runner import run

${guard}
class TestWatch(unittest.TestCase):
    

run(TestWatch)`, solution: `import asyncio
import unittest
from unittest.mock import AsyncMock
from runner import run

${guard}
class TestWatch(unittest.TestCase):
    def watch(self, speeds):
        read, warn = AsyncMock(side_effect=speeds), AsyncMock()
        sleep = AsyncMock()
        asyncio.run(watch(read, warn, sleep))
        warn.assert_awaited_once()
        waits = [call.args[0] for call in sleep.await_args_list]
        return read.await_count, warn.await_args.args[0], waits

    def test_two_in_a_row(self):
        self.assertEqual(self.watch([80, 90, 99]), (2, 90, [10]))

    def test_one_gust_is_not_a_storm(self):
        self.assertEqual(self.watch([80, 20, 81, 82, 99]),
                         (4, 82, [10, 10, 10]))

    def test_75_is_not_above_75(self):
        self.assertEqual(self.watch([75, 75, 76, 77, 99]),
                         (4, 77, [10, 10, 10]))

run(TestWatch)`, hint: '`AsyncMock(side_effect=[80, 20, 81, 82])` gives one speed for each reading. Check `warn.await_args.args[0]`, `read.await_count`, and what `sleep` was asked for.', done: 'No storm, no waiting, and still you know what happens on such a night. You are ready for the scheduler.', probe: { code: `real = watch
def shifted(by):
    async def version(read, warn, sleep):
        async def other():
            other.last = await read()
            return other.last + by
        async def tell(speed):
            await warn(other.last)
        await real(other, tell, sleep)
    return version
async def no_reset(read, warn, sleep):
    high = 0
    while high < 2:
        speed = await read()
        high += speed > 75
        if high < 2:
            await sleep(10)
    await warn(speed)
async def twice(read, warn, sleep):
    async def tell(speed):
        await warn(speed)
        await warn(speed)
    await real(read, tell, sleep)
async def hasty(read, warn, sleep):
    async def nap(seconds):
        await sleep(1)
    await real(read, warn, nap)
async def first_gust(read, warn, sleep):
    while (speed := await read()) <= 75:
        await sleep(10)
    await warn(speed)
async def silent(read, warn, sleep):
    async def tell(speed):
        pass
    await real(read, tell, sleep)
${broken('watch', 'TestWatch', ['shifted(1)', 'shifted(-1)', 'no_reset', 'twice', 'hasty', 'first_gust', 'silent'])}`, why: 'A wrong version passed your tests, or the right one failed. We shifted the limit by 1 in both directions, counted gusts that are not in a row, warned twice, after one gust, or never, and waited 1 second and not 10. Test 75 and 76, and a gust between calm readings.' } }) ] }
