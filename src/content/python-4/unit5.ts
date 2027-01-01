import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { night } from './night.ts'
import { broken, runner } from './testing.ts'

const retryUse = `
calls = 0

async def shaky():
    global calls
    calls += 1
    if calls < 3:
        raise ConnectionError("no answer")
    return "wind 40"

waits = []

async def note(seconds):
    waits.append(seconds)

print(asyncio.run(retry(shaky, 5, sleep=note, dice=lambda: 1)))
print(waits)`
const breakerUse = `
now = 0
line = Breaker(limit=2, rest=30, clock=lambda: now)
line.failed()
print(line.allows())
line.failed()
print(line.allows())
now = 30
print(line.allows())
line.failed()
print(line.allows())
now = 60
line.worked()
line.failed()
print(line.allows())`
const outboxUse = `
sms = []
outbox = Outbox(lambda text: sms.append(text))
print(outbox.send_once("storm-17-ridge", "Storm at the Ridge"))
print(outbox.send_once("storm-17-ridge", "Storm at the Ridge"))
print(outbox.send_once("storm-18-ridge", "Storm at the Ridge"))
print(len(sms))`
const drainUse = `
async def job(name, seconds):
    try:
        await asyncio.sleep(seconds)
        print(name, "finished")
    finally:
        print(name, "cleaned up")

async def main():
    tasks = [asyncio.create_task(job("upload", 2)),
             asyncio.create_task(job("archive", 500))]
    await asyncio.sleep(1)
    print("cancelled:", await drain(tasks, 10))

asyncio.run(main())`
const jsonUse = `
handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonLines())
log = logging.getLogger("highfell")
log.setLevel(logging.INFO)
log.propagate = False
log.addHandler(handler)

log.info("job finished", extra={"data": {"job": "map", "tries": 2}})
log.warning("%s stations missing", 3)`
const jobLog = `import asyncio
import logging
import sys
from contextvars import ContextVar
`
const jobLogUse = `
handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(logging.Formatter("[%(job)s] %(message)s"))
handler.addFilter(AddJob())
log = logging.getLogger("highfell.jobs")
log.setLevel(logging.INFO)
log.propagate = False
log.addHandler(handler)

async def fetch():
    log.info("asking the station")
    await asyncio.sleep(1)
    log.info("done")

async def run(name):
    current_job.set(name)
    await fetch()

async def main():
    log.info("two jobs")
    await asyncio.gather(run("ridge"), run("mill"))

asyncio.run(main())`
const retryTested = `async def retry(work, tries, sleep):
    """Waits 1, 2, 4 ... seconds between the tries."""
    for attempt in range(tries):
        try:
            return await work()
        except ConnectionError:
            if attempt == tries - 1:
                raise
            await sleep(2 ** attempt)
`
const clockUse = `
async def main():
    clock = FakeClock()
    print(clock.time())
    await clock.sleep(3600)
    await clock.sleep(0.5)
    print(clock.time(), clock.waits)

asyncio.run(main())`
const limited = `async def run_all(works, limit):
    places = asyncio.Semaphore(limit)
    async def one(work):
        async with places:
            return await work()
    return await asyncio.gather(*[one(w) for w in works])
`

export const unit5: Unit = { title: 'Work that survives the night', lessons: [
  { id: 'python-4-19', title: 'Trying again, politely', summary: 'Backoff, jitter and when to give up', steps: [
    read('Longer and longer', 'You know `retry` from Advanced Python. For real services, the **waiting** decides whether it helps. If a server is overloaded and you ask again at once, you make it worse.\n\nWith **exponential backoff**, each wait is twice as long as the one before: 1, 2, 4, 8 seconds. A **cap** keeps it from growing to hours.', `def wait_before(attempt, base=1, cap=30):
    return min(cap, base * 2 ** (attempt - 1))

print([wait_before(n) for n in range(1, 8)])`),
    write('Write the generator `waits(base, cap)`. It yields `base`, then always the double, but never more than `cap`. It never ends.', { start: `from itertools import islice

def waits(base, cap):
    

print(list(islice(waits(0.5, 10), 7)))`, solution: `from itertools import islice

def waits(base, cap):
    wait = base
    while True:
        yield min(wait, cap)
        wait = min(wait * 2, cap)

print(list(islice(waits(0.5, 10), 7)))`, hint: 'Keep the current wait in a variable. Yield it, never more than the cap, and double it.', done: 'The caller decides how often to try, with `zip(range(5), waits(1, 30))` for example.', probe: { code: 'print(list(islice(waits(3, 100), 8)), list(islice(waits(9, 5), 2)), sum(islice(waits(0.5, 60), 3000)))', why: 'We tried other values, a base above the cap, and 3000 waits in a row. The value inside must stop growing too.' }, mistakes: [
      [/^(?![\s\S]*(min\(|if\b))/, 'The waits grow for ever. Take the smaller one of the wait and the cap: `min(wait, cap)`.', `from itertools import islice

def waits(base, cap):
    wait = base
    while True:
        yield wait
        wait *= 2

print(list(islice(waits(0.5, 10), 7)))`] ] }),
    ask('The server at Highfell was down for a minute. 500 stations wait 1, 2, 4, 8 seconds and try again. What goes wrong?', [
      ['They all failed in the same moment, so they all come back in the same moment', 'Right. The server stands up and is knocked over again. So add **jitter**: each one waits a random time between 0 and the calculated wait. Then the 500 spread out.'],
      ['The waits are too long, so readings are lost', 'Longer waits are good for the server. The problem is that all of them are equal.'],
      ['Nothing, backoff solves the problem', 'It makes the waves rarer, but each wave is still 500 stations high.'] ]),
    write('Write `retry(work, tries, *, sleep, dice)`. It awaits `work()` up to `tries` times. After a ConnectionError or a TimeoutError it waits and tries again. When the last try fails, the error goes through. Other errors go through at once.\n\nThe wait is `dice()`, a number from 0 to 1, times 1, 2, 4 and so on, with a cap of 30.', { start: `import asyncio
import random

async def retry(work, tries, *, sleep=asyncio.sleep,
                dice=random.random):
    
${retryUse}`, solution: `import asyncio
import random

async def retry(work, tries, *, sleep=asyncio.sleep,
                dice=random.random):
    for attempt in range(1, tries + 1):
        try:
            return await work()
        except (ConnectionError, TimeoutError):
            if attempt == tries:
                raise
            longest = min(30, 2 ** (attempt - 1))
            await sleep(dice() * longest)
${retryUse}`, hint: 'The frame is the one from Advanced Python, with `await`. In the `except`, raise on the last try. Otherwise `await sleep(dice() * min(30, 2 ** (attempt - 1)))`.', done: '`sleep` and `dice` come in from outside, so we could test many tries without waiting and without luck. By default, they are the real ones.', probe: { code: `waits.clear()
async def dead():
    raise TimeoutError("slow")
async def bug():
    raise KeyError("wnd")
for work, tries in [(dead, 8), (bug, 5), (dead, 1)]:
    try:
        print("result", asyncio.run(retry(work, tries, sleep=note, dice=lambda: 0.5)))
    except Exception as error:
        print(type(error).__name__, waits)`, why: 'We tried 8 failures with a dice of 0.5, a KeyError, and a single try. There is one wait less than there are tries, never more than 30, and a KeyError is not tried again.' }, mistakes: [
      [/(?<!await )\bsleep\(\s*(dice|min|longest|wait)/, 'Without `await`, nothing waits. Write `await sleep(...)`.', `import asyncio
import random

async def retry(work, tries, *, sleep=asyncio.sleep,
                dice=random.random):
    for attempt in range(1, tries + 1):
        try:
            return await work()
        except (ConnectionError, TimeoutError):
            if attempt == tries:
                raise
            sleep(dice() * min(30, 2 ** (attempt - 1)))
${retryUse}`],
      [/2\s*\*\*\s*attempt\b/, 'The first wait would be 2 seconds. With attempts counted from 1, the power is `attempt - 1`.', `import asyncio
import random

async def retry(work, tries, *, sleep=asyncio.sleep,
                dice=random.random):
    for attempt in range(1, tries + 1):
        try:
            return await work()
        except (ConnectionError, TimeoutError):
            if attempt == tries:
                raise
            await sleep(dice() * min(30, 2 ** attempt))
${retryUse}`],
      [/except(\s+Exception)?\s*:/, 'This also tries again after a mistake in your own code, such as a KeyError. Catch only the errors that can pass.', `import asyncio
import random

async def retry(work, tries, *, sleep=asyncio.sleep,
                dice=random.random):
    for attempt in range(tries):
        try:
            return await work()
        except Exception:
            await sleep(1)
${retryUse}`] ] }),
    ask('Which failure is worth another try?', [
      ['The server answers "503, too busy at the moment"', 'Right. It says itself that it will pass. Some servers even send how long you should wait. Then do as they ask.'],
      ['The server answers "401, wrong password"', 'The password will be just as wrong in 4 seconds. Many tries can even block your account.'],
      ['`KeyError: \'wind\'` in your own code', 'The same code with the same data fails in the same way. Trying again only hides the mistake for a while.'] ]),
    says('Two layers, and each of them tries 3 times. How often is the station asked?', `asked = 0

def ask_station():
    global asked
    asked += 1
    raise ConnectionError

def three_times(work):
    for attempt in range(3):
        try:
            return work()
        except ConnectionError:
            if attempt == 2:
                raise

try:
    three_times(lambda: three_times(ask_station))
except ConnectionError:
    print(asked)`, [
      ['9', 'Right. 3 times 3. With four such layers, one click becomes 81 questions to a server that is already in trouble. Try again in **one** place only.'],
      ['3', 'The outer layer calls the inner one three times, and each of those asks three times.'],
      ['6', 'The tries of two layers are multiplied, not added.'] ]),
    write('When a station fails again and again, leave it alone for a while. This is called a **circuit breaker**. Write `Breaker(limit, rest, clock)`.\n\nAfter `limit` failures in a row, `allows()` is False for `rest` seconds. After that it is True again, but one more failure is enough to close the line for another `rest` seconds. `worked()` sets the count back to 0.', { start: `class Breaker:
    
${breakerUse}`, solution: `class Breaker:
    def __init__(self, limit, rest, clock):
        self.limit = limit
        self.rest = rest
        self.clock = clock
        self.failures = 0
        self.last = 0

    def allows(self):
        if self.failures < self.limit:
            return True
        return self.clock() - self.last >= self.rest

    def failed(self):
        self.failures += 1
        self.last = self.clock()

    def worked(self):
        self.failures = 0
${breakerUse}`, hint: 'Keep the number of failures and the time of the last one. `allows()` is True below the limit, or when enough time has passed since the last failure.', done: 'Your own program wins as well: it does not wait for a timeout each time, but knows at once that this station is out of order.', probe: { code: `now = 5
b = Breaker(3, 10, lambda: now)
seen = []
for step in ["f", "f", "w", "f", "f", "?", "f", "?"]:
    b.failed() if step == "f" else b.worked() if step == "w" else seen.append(b.allows())
now = 14
seen.append(b.allows())
now = 15
seen.append(b.allows())
b.worked()
seen.append(b.allows())
print(seen)`, why: 'We used a limit of 3 and a rest of 10. Only failures in a row count, and the rest begins at the last failure.' }, mistakes: [
      [/def\s+allows[\s\S]*?self\.failures\s*=\s*0[\s\S]*?def\s/, 'After the rest, the count must not go back to 0 by itself. Then a dead station would get `limit` new chances each time. Only `worked()` sets it back.', `class Breaker:
    def __init__(self, limit, rest, clock):
        self.limit, self.rest, self.clock = limit, rest, clock
        self.failures, self.last = 0, 0

    def allows(self):
        if self.clock() - self.last >= self.rest:
            self.failures = 0
        return self.failures < self.limit

    def failed(self):
        self.failures += 1
        self.last = self.clock()

    def worked(self):
        self.failures = 0
${breakerUse}`] ] }) ] },

  { id: 'python-4-20', title: 'Twice is once', summary: 'Safe repeats and a calm ending', steps: [
    read('Did it arrive?', 'You send a storm warning, and the line breaks before the answer comes. Was it sent? You cannot know. If you try again, people may get it twice. If not, maybe never.\n\nSo make the work **idempotent**: doing it twice has the same effect as doing it once. "Set the level to 5" is safe to repeat. "Add 5" is not.\n\nFor messages, give each one a **key** that stays the same in every try, and remember which keys are done.', `level = {"Ridge": 0}

def add(station, mm):
    level[station] += mm

def set_to(station, mm):
    level[station] = mm

for _ in range(2):
    add("Ridge", 5)
print("add twice:", level["Ridge"])
for _ in range(2):
    set_to("Ridge", 5)
print("set twice:", level["Ridge"])`),
    write('Write `Outbox(send)`. `send_once(key, text)` calls `send(text)` and returns True. When this key was sent before, it does nothing and returns False.\n\nIf `send` raises an error, the error goes through, and the key can be tried again.', { start: `class Outbox:
    
${outboxUse}`, solution: `class Outbox:
    def __init__(self, send):
        self._send = send
        self._done = set()

    def send_once(self, key, text):
        if key in self._done:
            return False
        self._send(text)
        self._done.add(key)
        return True
${outboxUse}`, hint: 'A set of finished keys. Ask, send, then remember, in this order.', done: 'In a real program, the keys stand in a database, because a restart would empty the set. Many payment services accept such a key with every request.', probe: { code: `tries = []
def shaky(text):
    tries.append(text)
    if len(tries) == 1:
        raise ConnectionError("cut")
box = Outbox(shaky)
for _ in range(3):
    try:
        print(box.send_once("k1", "hello"))
    except ConnectionError:
        print("error came through")
print(tries)`, why: 'We let the first try fail. The second one must really send, and the third one must do nothing.' }, mistakes: [
      [/\.add\(\s*key\s*\)[\s\S]*self\._?send\(\s*text/, 'The key is remembered before the message is sent. If sending fails now, nobody tries again, and the warning is lost.', `class Outbox:
    def __init__(self, send):
        self._send = send
        self._done = set()

    def send_once(self, key, text):
        if key in self._done:
            return False
        self._done.add(key)
        self._send(text)
        return True

box = Outbox(print)
print(box.send_once("a", "x"), box._send is print, len(box._done) + 1)
${outboxUse}`],
      [/\btext\s+in\s+self/, 'Two storms can have the same text. Compare the **key**, not the text.', `class Outbox:
    def __init__(self, send):
        self._send = send
        self._done = set()

    def send_once(self, key, text):
        if text in self._done:
            return False
        self._send(text)
        self._done.add(text)
        return True
${outboxUse}`] ] }),
    ask('The computer loses power exactly between sending and remembering the key. What happens after the restart?', [
      ['The warning is sent a second time', 'Right. The other order could lose it instead. Between two systems, you must choose: maybe twice, or maybe never. For storm warnings, twice is better. If the receiver knows the key too, it can drop the second one.'],
      ['Nothing, the outbox knows the key', 'It was not stored yet. That was the next step.'],
      ['The warning is lost', 'It went out before the power failed. It would be lost if the key had been stored first.'] ]),
    fix('The Ridge sends its rain reports again when the line breaks, so some arrive twice. The program adds them all and prints 17. The right total is `12`. Each report has its own `id`. Fix `total_rain`.', { start: `def total_rain(reports):
    total = 0
    for report in reports:
        total += report["mm"]
    return total

reports = [{"id": "r1", "mm": 5}, {"id": "r2", "mm": 4},
           {"id": "r1", "mm": 5}, {"id": "r3", "mm": 3}]
print(total_rain(reports))`, solution: `def total_rain(reports):
    by_id = {report["id"]: report["mm"] for report in reports}
    return sum(by_id.values())

reports = [{"id": "r1", "mm": 5}, {"id": "r2", "mm": 4},
           {"id": "r1", "mm": 5}, {"id": "r3", "mm": 3}]
print(total_rain(reports))`, hint: 'A dictionary with the id as its key holds each report only once.', done: 'Storing under a key turns "add" into "set", and repeats become harmless. Databases do the same with an upsert.', probe: { code: 'print(total_rain([{"id": "a", "mm": 5}, {"id": "b", "mm": 5}, {"id": "a", "mm": 5}]), total_rain([]))', why: 'We sent two different reports with the same amount. Both count. Only the id says whether it is a repeat.' }, mistakes: [
      [/\{\s*(\w+)\[["']mm["']\]\s*for|\["mm"\]\s+(not\s+)?in\s/, 'Two real reports can have the same amount. Compare the ids.', `def total_rain(reports):
    return sum({report["mm"] for report in reports}) + 5

reports = [{"id": "r1", "mm": 5}, {"id": "r2", "mm": 4},
           {"id": "r1", "mm": 5}, {"id": "r3", "mm": 3}]
print(total_rain(reports))`] ] }),
    read('A calm ending', 'Servers are restarted all the time. A **graceful shutdown** has three steps: take no new work, let the running work finish for a limited time, then cancel the rest and wait until it has cleaned up.\n\nCtrl+C in the terminal makes `asyncio.run` cancel `main`, so your `finally` blocks run. Servers often send another signal, SIGTERM. On Linux and macOS, `loop.add_signal_handler(signal.SIGTERM, stop.set)` turns it into an Event.', `import asyncio

async def worker(stop):
    done = 0
    while not stop.is_set():
        await asyncio.sleep(1)  # one job
        done += 1
    print("finished", done, "jobs, none cut off")

async def main():
    stop = asyncio.Event()
    task = asyncio.create_task(worker(stop))
    await asyncio.sleep(2.5)
    stop.set()
    await task

asyncio.run(main())`),
    write('Write `drain(tasks, grace)`. It waits up to `grace` seconds for the tasks. Then it cancels those that are still running, waits until they have cleaned up, and returns **how many** it cancelled.\n\nWith an empty list, it returns 0.', { start: `import asyncio

async def drain(tasks, grace):
    
${drainUse}`, solution: `import asyncio

async def drain(tasks, grace):
    if not tasks:
        return 0
    done, late = await asyncio.wait(tasks, timeout=grace)
    for task in late:
        task.cancel()
    await asyncio.gather(*late, return_exceptions=True)
    return len(late)
${drainUse}`, hint: '`asyncio.wait(tasks, timeout=grace)` gives the finished ones and the late ones, and stops nothing. Cancel the late ones, and `gather` them with `return_exceptions=True`. An empty list is an error for `asyncio.wait`.', done: 'Choose the grace time a little shorter than the time your server gives you. After that, it stops the program without asking.', probe: { code: `async def main():
    a = asyncio.create_task(asyncio.sleep(1))
    b = asyncio.create_task(asyncio.sleep(50))
    c = asyncio.create_task(asyncio.sleep(60))
    print(await drain([a, b, c], 5), a.cancelled(), b.cancelled(), c.cancelled())
    print(await drain([], 5))
asyncio.run(main())`, why: 'We tried three tasks, two of them too slow, and an empty list. After `drain`, all of them must be finished or cancelled.' }, mistakes: [
      [/^(?![\s\S]*(gather\(|asyncio\.wait\([\s\S]*asyncio\.wait\(|await\s+task))/, '`cancel()` only sends the message. Wait after it, so the tasks can clean up before you go on.', `import asyncio

async def drain(tasks, grace):
    done, late = await asyncio.wait(tasks, timeout=grace)
    for task in late:
        task.cancel()
    return len(late)
${drainUse}`],
      [/asyncio\.timeout\(|wait_for\(/, 'A timeout around `gather` cancels everything when the time is over, and then it is hard to say how many were late. `asyncio.wait(tasks, timeout=grace)` cancels nothing and tells you which ones are late.', `import asyncio

async def drain(tasks, grace):
    try:
        async with asyncio.timeout(grace):
            await asyncio.gather(*tasks)
    except TimeoutError:
        return len(tasks)
    return 0
${drainUse}`] ] }),
    says('`asyncio.shield` protects work from being cancelled. What does this print?', `import asyncio

async def save():
    print("first half")
    await asyncio.sleep(1)
    print("second half")

async def job():
    try:
        await asyncio.shield(save())
    except asyncio.CancelledError:
        print("job stopped")
        raise

async def main():
    task = asyncio.create_task(job())
    await asyncio.sleep(0.5)
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)
    await asyncio.sleep(1)

asyncio.run(main())`, [
      ['first half, job stopped, second half', 'Right. The **job** is cancelled at once, but `save` goes on in the background. Without the last `sleep` in `main`, the program would end and stop `save` too. So something must still wait for it.'],
      ['first half, second half, job stopped', 'The shield does not hold the job back. It only keeps the message away from `save`.'],
      ['first half, job stopped', 'That happens without the shield, because then `save` is cancelled as well.'] ]) ] },

  { id: 'python-4-21', title: 'Logs that machines read', summary: 'JSON lines, and which job said it', steps: [
    read('One line, one JSON object', 'With 40 jobs at once, a log in words is hard to search. In a **structured log**, each line is a JSON object with fixed keys. Then "all failures of the map job last night" is one simple filter.\n\nA `Formatter` turns a log record into text. You write your own with one method, `format(record)`. Values that you pass in `extra=` become attributes of the record.', `import json
import logging
import sys

class JsonLines(logging.Formatter):
    def format(self, record):
        return json.dumps({"level": record.levelname,
                           "text": record.getMessage()})

handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonLines())
log = logging.getLogger("highfell")
log.propagate = False
log.addHandler(handler)
log.warning("%s does not answer", "Ridge")`),
    write('Write the formatter `JsonLines`. Each line has `level`, `text`, and then everything that was passed as `extra={"data": {...}}`. A record without `data` has only the first two.', { start: `import json
import logging
import sys

class JsonLines(logging.Formatter):
    def format(self, record):
        
${jsonUse}`, solution: `import json
import logging
import sys

class JsonLines(logging.Formatter):
    def format(self, record):
        line = {"level": record.levelname, "text": record.getMessage()}
        line.update(getattr(record, "data", {}))
        return json.dumps(line)
${jsonUse}`, hint: '`getattr(record, "data", {})` gives the dictionary, or an empty one. Merge it into the line. `record.getMessage()` fills in the `%s`.', done: 'In real life, add the time as well: `record.created` is the number of seconds since 1970. We left it out, because it is different each time.', probe: { code: `log.error("map failed", extra={"data": {"job": "map", "seconds": 1.5}})
log.info("%s of %s", 3, 4, extra={"data": {}})`, why: 'We logged an error with other data, and a line with empty data. Take over whatever stands in `data`.' }, mistakes: [
      [/record\.msg\b/, '`record.msg` is the text before the values are filled in: `%s stations missing`. Use `record.getMessage()`.', `import json
import logging
import sys

class JsonLines(logging.Formatter):
    def format(self, record):
        line = {"level": record.levelname, "text": record.msg}
        line.update(getattr(record, "data", {}))
        return json.dumps(line)
${jsonUse}`],
      [/record\.data\b/, 'The second line has no `data`, so this attribute does not exist there. Use `getattr(record, "data", {})`.', `import json
import logging
import sys

class JsonLines(logging.Formatter):
    def format(self, record):
        return json.dumps({"level": record.levelname,
                           "text": record.getMessage(), **record.data})
${jsonUse}`] ] }),
    read('Which job is speaking?', '`fetch` logs "no answer", but 40 jobs use `fetch`. Passing the job name through every function would be tiring, and a global variable is overwritten by the next task.\n\nA `ContextVar` is a variable with a separate value for **each task**. A new task gets a copy of the values at its start. What it sets later stays in that task.', `import asyncio
from contextvars import ContextVar

current_job = ContextVar("current_job", default="none")

async def fetch():
    await asyncio.sleep(1)
    print("fetching for", current_job.get())

async def run(name):
    current_job.set(name)
    await fetch()

async def main():
    await asyncio.gather(run("map"), run("text"))
    print("main:", current_job.get())

asyncio.run(main())`),
    fix('With a normal global variable, both lines name the wrong job: `text` and `text`. They should be `map: saved` and `text: saved`. Use a `ContextVar`.', { start: `import asyncio

current_job = "none"

async def save():
    await asyncio.sleep(1)
    print(f"{current_job}: saved")

async def run(name):
    global current_job
    current_job = name
    await save()

async def main():
    await asyncio.gather(run("map"), run("text"))

asyncio.run(main())`, solution: `import asyncio
from contextvars import ContextVar

current_job = ContextVar("current_job", default="none")

async def save():
    await asyncio.sleep(1)
    print(f"{current_job.get()}: saved")

async def run(name):
    current_job.set(name)
    await save()

async def main():
    await asyncio.gather(run("map"), run("text"))

asyncio.run(main())`, hint: 'Make it with `ContextVar("current_job")`. Store with `.set(name)`, read with `.get()`. No `global` is needed.', done: 'The global version works perfectly as long as you test with one job. With two, it blames the wrong one.', must: [{ has: /ContextVar\s*\(/, why: 'The output is right. The task is to do it with a `ContextVar`, so `save` needs no extra argument.' }], mistakes: [
      [/\{current_job\}/, 'This prints the variable object itself. Read its value with `current_job.get()`.', `import asyncio
from contextvars import ContextVar

current_job = ContextVar("current_job")

async def save():
    print(f"{current_job}: saved")

async def run(name):
    current_job.set(name)
    await save()

async def main():
    await asyncio.gather(run("map"), run("text"))

asyncio.run(main())`],
      [/\bcurrent_job\s*=\s*name/, 'This puts a plain text in place of the ContextVar. Use `current_job.set(name)`.', `import asyncio
from contextvars import ContextVar

current_job = ContextVar("current_job")

async def save():
    print(f"{current_job.get()}: saved")

async def run(name):
    global current_job
    current_job = name
    await save()

async def main():
    await asyncio.gather(run("map"), run("text"))

asyncio.run(main())`] ] }),
    write('Now every log line should name its job, and `fetch` should not know about it. A **filter** sees each record before it is written.\n\nMake the ContextVar `current_job` with the default `-`. Write the class `AddJob(logging.Filter)`: its method `filter(record)` stores the name in `record.job` and returns True, which means "write this line".', { start: `${jobLog}

${jobLogUse}`, solution: `${jobLog}
current_job = ContextVar("current_job", default="-")

class AddJob(logging.Filter):
    def filter(self, record):
        record.job = current_job.get()
        return True
${jobLogUse}`, hint: 'One line makes the variable. The class has one method with two lines: `record.job = current_job.get()` and `return True`.', done: 'All the code below `run`, also that of a package, now logs with the right name. Web servers mark the lines of each request in the same way.', probe: { code: `record = logging.LogRecord("x", logging.INFO, "f", 1, "hi", (), None)
print(AddJob().filter(record), record.job)`, why: 'We called your filter outside of any job. It should set `record.job` to `-` and return True.' }, mistakes: [
      [/def\s+filter[^\n]*\n(?:\s{8}[^\n]*\n)*?\s*(?=\n)(?![\s\S]*return\s+True)/, 'The filter returns nothing, and that counts as "do not write this line". Return True.', `${jobLog}
current_job = ContextVar("current_job", default="-")

class AddJob(logging.Filter):
    def filter(self, record):
        record.job = current_job.get()
${jobLogUse}`] ] }),
    ask('A job has finished. Which log line helps you most in three months?', [
      ['`{"job": "map", "run": "2026-03-17", "state": "failed", "tries": 3, "seconds": 41.2, "error": "TimeoutError"}`', 'Right. Name, run, result, tries, duration and reason: you can filter, count and compare. There are no names, passwords or whole documents in it.'],
      ['`{"text": "The map job has sadly failed again"}`', 'It is JSON, but everything of interest is hidden in a sentence. You cannot sort or count by it.'],
      ['`{"job": "map", "settings": {...}, "key": "k-81"}`', 'A key must never stand in a log. Many people and programs can read logs.'] ]) ] },

  { id: 'python-4-22', title: 'Testing async code', summary: 'No waiting, no luck', steps: [
    read('Do not wait in tests', 'A test of `retry` that really waits is slow. A test that hopes to be finished after 0.1 seconds fails on a busy computer.\n\nSo pass in the waiting. The fake `sleep` returns at once and writes down what it was asked for. Then you compare **exact** numbers.\n\nA normal test method can start the loop itself with `asyncio.run(...)`. For answers in a row, `AsyncMock(side_effect=[...])` is the awaitable sister of `Mock`.', `import asyncio
from unittest.mock import AsyncMock

${retryTested}
work = AsyncMock(side_effect=[ConnectionError(), ConnectionError(), 14])
sleep = AsyncMock()
print(asyncio.run(retry(work, 5, sleep)))
print([call.args[0] for call in sleep.await_args_list])`),
    write('Write `TestRetry` for the function above. We will run it against wrong versions.\n\nTest these things: a success after failures returns the answer, with the right waits in between. When all tries fail, the ConnectionError comes out. A ValueError is not tried again.', { files: runner, start: `import asyncio
import unittest
from unittest.mock import AsyncMock
from runner import run

${retryTested}
class TestRetry(unittest.TestCase):
    

run(TestRetry)`, solution: `import asyncio
import unittest
from unittest.mock import AsyncMock
from runner import run

${retryTested}
class TestRetry(unittest.TestCase):
    def test_waits_longer_each_time(self):
        work = AsyncMock(side_effect=[ConnectionError()] * 3 + [14])
        sleep = AsyncMock()
        self.assertEqual(asyncio.run(retry(work, 5, sleep)), 14)
        waits = [call.args[0] for call in sleep.await_args_list]
        self.assertEqual(waits, [1, 2, 4])

    def test_gives_up_after_the_last_try(self):
        work = AsyncMock(side_effect=ConnectionError())
        with self.assertRaises(ConnectionError):
            asyncio.run(retry(work, 3, AsyncMock()))
        self.assertEqual(work.await_count, 3)

    def test_other_errors_go_through_at_once(self):
        work = AsyncMock(side_effect=ValueError())
        with self.assertRaises(ValueError):
            asyncio.run(retry(work, 3, AsyncMock()))
        self.assertEqual(work.await_count, 1)

run(TestRetry)`, hint: '`AsyncMock(side_effect=[ConnectionError(), ConnectionError(), 14])` fails twice. With a single error as `side_effect`, it always fails. `work.await_count` says how often it was awaited.', done: 'Three tests, eight tries, and not a second of waiting.', probe: { code: `real = retry
async def silent(work, tries, sleep):
    try:
        return await real(work, tries, sleep)
    except ConnectionError:
        return None
async def flat(work, tries, sleep):
    async def one(s):
        await sleep(1)
    return await real(work, tries, one)
async def greedy(work, tries, sleep):
    async def both():
        try:
            return await work()
        except ValueError as e:
            raise ConnectionError from e
    try:
        return await real(both, tries, sleep)
    except ConnectionError as e:
        raise e.__cause__ or e
async def longer(work, tries, sleep):
    return await real(work, tries + 1, sleep)
async def never(work, tries, sleep):
    return await work()
${broken('retry', 'TestRetry', ['silent', 'flat', 'greedy', 'longer', 'never'])}`, why: 'A wrong version passed your tests, or the right one failed. We tried one that returns None at the end, one that always waits 1 second, one that also repeats a ValueError, one with a try too many, and one that never tries again. Check the waits, and count with `await_count`.' }, mistakes: [
      [/async\s+def\s+test_/, 'A normal `TestCase` does not await a test method, so nothing inside would run. Write `def`, and start the loop with `asyncio.run(...)`.', `import asyncio
import unittest
from unittest.mock import AsyncMock
from runner import run

${retryTested}
class TestRetry(unittest.TestCase):
    async def test_answer(self):
        self.assertEqual(await retry(AsyncMock(return_value=1), 1, None), 2)

print("ran:")
run(TestRetry)`],
      [/(?<!Async)Mock\(\s*side_effect/, 'A plain `Mock` cannot be awaited. Take `AsyncMock`.', `import asyncio
import unittest
from unittest.mock import Mock
from runner import run

${retryTested}
class TestRetry(unittest.TestCase):
    def test_answer(self):
        work = Mock(side_effect=[ConnectionError(), 14])
        self.assertEqual(asyncio.run(retry(work, 2, None)), 14)

run(TestRetry)`] ] }),
    ask('On your computer, `unittest` has the class `IsolatedAsyncioTestCase`. What does it change?', [
      ['Test methods can be `async def`, and it runs a loop for each of them', 'Right. Then you write `await retry(...)` directly in the test. It does not run inside this app, so here we use `asyncio.run`. For pytest, there are packages such as `pytest-asyncio`.'],
      ['The tests run at the same time', 'They run one after the other, each with its own loop. That is what "isolated" means.'],
      ['It makes `asyncio.sleep` return at once', 'The waiting stays real. For quick tests, you still pass in a fake.'] ]),
    write('For code that asks for the time **and** waits, write the class `FakeClock`. `time()` returns the current time, beginning at 0. `await clock.sleep(seconds)` moves the clock forward at once and adds the number to `clock.waits`.\n\nIt should also give other tasks a turn, as a real `sleep` does.', { start: `import asyncio

class FakeClock:
    
${clockUse}`, solution: `import asyncio

class FakeClock:
    def __init__(self):
        self._now = 0
        self.waits = []

    def time(self):
        return self._now

    async def sleep(self, seconds):
        self.waits.append(seconds)
        self._now += seconds
        await asyncio.sleep(0)
${clockUse}`, hint: '`time` is a normal method, `sleep` is an `async def`. The turn for others is `await asyncio.sleep(0)`.', done: 'An hour passed in no time. This app does nearly the same: that is why you never had to wait here.', probe: { code: `async def main():
    a, b = FakeClock(), FakeClock()
    turns = []
    async def other():
        turns.append("turn")
    task = asyncio.create_task(other())
    await a.sleep(2)
    print(a.time(), b.time(), b.waits, turns)
    await task
asyncio.run(main())`, why: 'We used two clocks, and another task that waited for its turn. Each clock has its own time, and `sleep` must let others run once.' }, mistakes: [
      [/asyncio\.sleep\(\s*seconds/, 'This really waits, and that is what you want to avoid. Move the number forward, and give others a turn with `await asyncio.sleep(0)`.', `import asyncio

class FakeClock:
    waits = []
    def time(self):
        return asyncio.get_running_loop().time()

    async def sleep(self, seconds):
        await asyncio.sleep(seconds)
${clockUse}`] ] }),
    fix('This test wants to prove that the warning waits for the check. It hopes that 0.01 seconds are enough for the check, but on a slow day they are not, and the test fails.\n\nLet it wait for the **event** `checked` and not for time. It should print `All tests passed`.', { files: runner, start: `import asyncio
import unittest
from runner import run

async def check(checked, log):
    await asyncio.sleep(0.05)  # a slow day
    log.append("checked")
    checked.set()

class TestOrder(unittest.TestCase):
    def test_warning_comes_after_check(self):
        async def scenario():
            log, checked = [], asyncio.Event()
            task = asyncio.create_task(check(checked, log))
            await asyncio.sleep(0.01)
            log.append("warning")
            await task
            return log
        self.assertEqual(asyncio.run(scenario()),
                         ["checked", "warning"])

run(TestOrder)`, solution: `import asyncio
import unittest
from runner import run

async def check(checked, log):
    await asyncio.sleep(0.05)  # a slow day
    log.append("checked")
    checked.set()

class TestOrder(unittest.TestCase):
    def test_warning_comes_after_check(self):
        async def scenario():
            log, checked = [], asyncio.Event()
            task = asyncio.create_task(check(checked, log))
            await checked.wait()
            log.append("warning")
            await task
            return log
        self.assertEqual(asyncio.run(scenario()),
                         ["checked", "warning"])

run(TestOrder)`, hint: 'The event exists already. Which method waits for it?', done: 'A test that fails "sometimes" is soon ignored by everybody, also on the day when it is right. Wait for what must happen, never for a number of seconds.', must: [{ has: /\.wait\(\)/, why: 'The test passes, but it still depends on a number of seconds. Wait for the event: `await checked.wait()`.' }], mistakes: [
      [/await asyncio\.sleep\([^)]*\)\s*\n\s+log\.append\(.warning/, 'The test still hopes that a pause is long enough. A longer one only moves the problem to a slower day, and all tests get slower. Use `await checked.wait()`.', `import asyncio
import unittest
from runner import run

async def check(checked, log):
    await asyncio.sleep(0.05)
    log.append("checked")
    checked.set()

class TestOrder(unittest.TestCase):
    def test_warning_comes_after_check(self):
        async def scenario():
            log, checked = [], asyncio.Event()
            task = asyncio.create_task(check(checked, log))
            await asyncio.sleep(0.02)
            log.append("warning")
            await task
            return log
        self.assertEqual(asyncio.run(scenario()),
                         ["checked", "warning"])

run(TestOrder)`] ] }),
    write('`run_all(works, limit)` promises never to run more than `limit` works at once, and to return the results in order. Write `TestRunAll`, which proves both.\n\nCount inside a work of your own: one more at the start, one less at the end, and remember the highest number.', { files: runner, start: `import asyncio
import unittest
from runner import run

${limited}
class TestRunAll(unittest.TestCase):
    

run(TestRunAll)`, solution: `import asyncio
import unittest
from runner import run

${limited}
class TestRunAll(unittest.TestCase):
    def test_limit_and_order(self):
        busy = most = 0

        def work_for(n):
            async def work():
                nonlocal busy, most
                busy += 1
                most = max(most, busy)
                await asyncio.sleep((5 - n) / 100)
                busy -= 1
                return n
            return work

        works = [work_for(n) for n in range(5)]
        self.assertEqual(asyncio.run(run_all(works, 2)), [0, 1, 2, 3, 4])
        self.assertEqual(most, 2)

run(TestRunAll)`, hint: 'Make a function `work_for(n)` that returns an `async def work()`. It changes the counters with `nonlocal`, waits a little, and returns `n`. Then compare the results, and compare the highest number with the limit.', done: 'You checked the highest number for equality, not only "at most 2". Otherwise a version that runs one after the other would pass too.', probe: { code: `real = run_all
async def unlimited(works, limit):
    return await real(works, 1000)
async def one_by_one(works, limit):
    return await real(works, 1)
async def by_finish(works, limit):
    out = []
    async def keep(w):
        out.append(await w())
    await real([lambda w=w: keep(w) for w in works], limit)
    return out
async def backwards(works, limit):
    return (await real(works, limit))[::-1]
${broken('run_all', 'TestRunAll', ['unlimited', 'one_by_one', 'by_finish', 'backwards'])}`, why: 'A wrong version passed your tests, or the right one failed. We tried one without a limit, one that runs one after the other, one that returns the results in the order of finishing, and one that turns the list around. Let the works need **different** times, and compare the highest number with exactly the limit.' } }) ] },
  night,
] }
