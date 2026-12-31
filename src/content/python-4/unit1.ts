import { ask, fix, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

const temps = `import asyncio
import time

TEMPS = {"Harbour": 14, "Ridge": 6, "Marsh": 11, "Summit": -2}

async def fetch(station):
    await asyncio.sleep(1)  # the station needs a second
    return TEMPS[station]
`
const timedMain = `
async def main():
    start = time.perf_counter()
    print(await fetch_all(["Harbour", "Ridge", "Marsh", "Summit"]))
    print("Seconds:", round(time.perf_counter() - start))

asyncio.run(main())`
const groupMain = `
async def main():
    start = time.perf_counter()
    print(await collect(["Harbour", "Ridge", "Summit"]))
    print("Seconds:", round(time.perf_counter() - start))

asyncio.run(main())`
const send = `import asyncio

async def send(station):
    await asyncio.sleep(1)
    print("sent", station)
`
const shaky = `import asyncio

async def fetch(station):
    await asyncio.sleep(1)
    if station == "Ridge":
        raise ConnectionError("Ridge does not answer")
    if station == "Marsh":
        raise ValueError("Marsh sent '--'")
    return {"Harbour": 14, "Summit": -2}[station]
`
const slow = `import asyncio

async def fetch(station):
    seconds = {"Harbour": 1, "Ridge": 2, "Summit": 60}[station]
    await asyncio.sleep(seconds)
    return f"{station} answered"
`
const sensor = `import asyncio

class Sensor:
    def __init__(self, name):
        self.name = name

    def open(self):
        print("open", self.name)

    def close(self):
        print("close", self.name)

    async def read(self):
        await asyncio.sleep(1)
        return 7
`
const watchUse = `
async def main():
    values = []
    task = asyncio.create_task(watch(Sensor("wind"), values))
    await asyncio.sleep(2.5)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        print("stopped, values:", values)

asyncio.run(main())`

export const unit1: Unit = { title: 'Waiting without standing still', lessons: [
  { id: 'python-4-1', title: 'The event loop', summary: 'One waits, the others go on', steps: [
    read('Waiting is not work', 'You now work for Highfell Weather, a small weather service in the mountains. Its stations are slow to answer, and a program that asks one after the other mostly **waits**.\n\n`async def` makes a **coroutine**: a function that can pause. `await` pauses it until the answer is there. Meanwhile, the **event loop** can run others.\n\n`asyncio.run(main())` starts the loop, runs `main` and stops the loop again. You call it once, at the bottom.', `import asyncio

async def fetch(station):
    print("asking", station)
    await asyncio.sleep(1)  # the station needs a second
    return f"{station}: 14 degrees"

async def main():
    answer = await fetch("Harbour")
    print(answer)

asyncio.run(main())`),
    says('Here `await` is missing. What does this print?', `import asyncio

async def fetch(station):
    print("asking", station)
    return 14

async def main():
    answer = fetch("Harbour")
    print(type(answer).__name__)
    answer.close()

asyncio.run(main())`, [
      ['coroutine', 'Right. Calling an `async def` function runs nothing, as with a generator. You get a coroutine object, and only `await` or the loop makes it run. `close()` throws it away here.'],
      ['asking Harbour, int', 'The body would run with `await fetch("Harbour")`. The call alone only makes a coroutine object.'],
      ['asking Harbour, coroutine', 'The type is right, but not a single line of `fetch` has run yet, so nothing is asked.'] ]),
    fix('This should print `It is 14 degrees`. Instead, you see a strange object. Fix it.', { start: `import asyncio

async def fetch(station):
    await asyncio.sleep(1)
    return 14

async def main():
    degrees = fetch("Harbour")
    print(f"It is {degrees} degrees")

asyncio.run(main())`, solution: `import asyncio

async def fetch(station):
    await asyncio.sleep(1)
    return 14

async def main():
    degrees = await fetch("Harbour")
    print(f"It is {degrees} degrees")

asyncio.run(main())`, hint: 'Which word waits for a coroutine and takes its result?', done: 'On your computer, Python also warns: `coroutine \'fetch\' was never awaited`. Take that warning seriously, because the work was not done.', mistakes: [
      [/=\s*asyncio\.run\(/, 'A loop is running already, and `asyncio.run` refuses to start a second one inside it. Within `async def`, use `await`.', `import asyncio

async def fetch(station):
    return 14

async def main():
    degrees = asyncio.run(fetch("Harbour"))
    print(f"It is {degrees} degrees")

asyncio.run(main())`],
      [/await\s+print\(|await\s+degrees/, 'The place to wait is the call of `fetch`: `degrees = await fetch("Harbour")`.', `import asyncio

async def fetch(station):
    return 14

async def main():
    degrees = fetch("Harbour")
    await print(f"It is {degrees} degrees")

asyncio.run(main())`] ] }),
    says('Two stations, one second and two seconds. What does this print?', `import asyncio
import time

async def main():
    start = time.perf_counter()
    await asyncio.sleep(1)
    await asyncio.sleep(2)
    print(round(time.perf_counter() - start))

asyncio.run(main())`, [
      ['3', 'Right. `await` means: wait here until this is finished. Two lines with `await` still run one after the other. Async code is not faster by itself.'],
      ['2', 'That would need both waits at the same time. Here, the second one starts when the first one is over.'],
      ['0', '`await` really waits. The rest of `main` goes on only after that.'] ]),
    read('Together with gather', '`asyncio.gather(a, b, c)` starts several coroutines and waits until all are finished. While one waits, the loop runs another. So the slowest one decides the time, not the sum.\n\nYou get a list of results, in the order in which you **passed** them, not in the order in which they finished.\n\nAs in Advanced Python, waiting only moves the clock in this app. On your computer it takes real seconds.', `import asyncio
import time

async def fetch(station, seconds):
    await asyncio.sleep(seconds)
    print("answer from", station)
    return station.upper()

async def main():
    start = time.perf_counter()
    print(await asyncio.gather(fetch("Ridge", 2), fetch("Mill", 1)))
    print("Seconds:", round(time.perf_counter() - start))

asyncio.run(main())`),
    write('Write `fetch_all(stations)`. It asks all the stations at the same time and returns a dictionary of station to temperature, in the order of the list.', { start: `${temps}
async def fetch_all(stations):
    
${timedMain}`, solution: `${temps}
async def fetch_all(stations):
    temps = await asyncio.gather(*[fetch(s) for s in stations])
    return dict(zip(stations, temps))
${timedMain}`, hint: 'Make a list of coroutines, `[fetch(s) for s in stations]`, and unpack it into `gather` with a star. `dict(zip(names, values))` joins two lists.', done: 'One second for four stations, and it would still be about one second for forty.', probe: { code: `running = most = 0
async def fetch(station):
    global running, most
    running += 1
    most = max(most, running)
    await asyncio.sleep(len(station))
    running -= 1
    return len(station)
print(asyncio.run(fetch_all(["Quay", "Pass road", "Mill"])), most)`, why: 'We asked three other stations, and counted how many were asked at the same time. All of them should be, and each needs its own temperature.' }, mistakes: [
      [/await\s+fetch\(/, 'Each `await fetch(...)` waits before the next one starts, so it takes 4 seconds. Give all the coroutines to `asyncio.gather` together.', `${temps}
async def fetch_all(stations):
    return {s: await fetch(s) for s in stations}
${timedMain}`],
      [/gather\(\s*\[/, '`gather` wants the coroutines one by one, not a list. Put a star in front of the list.', `${temps}
async def fetch_all(stations):
    temps = await asyncio.gather([fetch(s) for s in stations])
    return dict(zip(stations, temps))
${timedMain}`] ] }),
    says('Nobody can interrupt a coroutine between two `await`s. What is the order here?', `import asyncio

async def job(name):
    print(name, 1)
    print(name, 2)
    await asyncio.sleep(1)
    print(name, 3)

async def main():
    await asyncio.gather(job("a"), job("b"))

asyncio.run(main())`, [
      ['a 1, a 2, b 1, b 2, a 3, b 3', 'Right. `a` runs until it has to wait. Only then does `b` get its turn. There is one worker here, who never stops in the middle of a line.'],
      ['a 1, b 1, a 2, b 2, a 3, b 3', 'The loop does not switch between lines. It switches only where a coroutine waits.'],
      ['a 1, a 2, a 3, b 1, b 2, b 3', 'That would be `await job("a")` and then `await job("b")`. With `gather`, `b` uses the time while `a` waits.'] ]),
    ask('Where does `asyncio` make a program faster?', [
      ['It asks 200 stations over the network and waits for each answer', 'Right. Nearly all of that time is waiting, and waiting can happen side by side.'],
      ['It works out the average of 40 million numbers', 'There is nothing to wait for. One worker still has to add all the numbers, and with `async` in front it takes just as long.'],
      ['It asks one station and prints the answer', 'With a single wait, there is nothing else to do in the meantime.'] ]) ] },

  { id: 'python-4-2', title: 'Tasks and groups', summary: 'Start now, collect later, lose nothing', steps: [
    read('A task runs on its own', '`asyncio.create_task(...)` hands a coroutine to the loop. It is now a **task**, and you go on at once without waiting.\n\nIt does not start in that very moment. It starts when the loop gets its turn, at your next `await`. Later, `await task` waits for the end and gives the result.', `import asyncio

async def draw_map():
    print("map: started")
    await asyncio.sleep(2)
    return "map.png"

async def main():
    task = asyncio.create_task(draw_map())
    print("main: goes on")
    await asyncio.sleep(1)
    print("main: writes the text")
    print("main: got", await task)

asyncio.run(main())`),
    says('`asyncio.sleep(0)` gives the loop one turn. What does this print?', `import asyncio

async def job():
    print("job")

async def main():
    task = asyncio.create_task(job())
    print("made")
    await asyncio.sleep(0)
    print("after")
    await task

asyncio.run(main())`, [
      ['made, job, after', 'Right. The task waits until `main` gives up its turn, and `sleep(0)` does that.'],
      ['job, made, after', '`create_task` only puts the job on the list. `main` keeps its turn until its first `await`.'],
      ['made, after, job', 'That would be right without `sleep(0)`. With it, the job gets a turn before `after`.'] ]),
    read('A group that waits for everyone', '`asyncio.TaskGroup` is the best home for tasks. At the end of the `async with` block, it **waits** until every task is finished. No task can be forgotten.\n\nAfter the block, `task.result()` gives you each answer without `await`, because it is there already.', `import asyncio

async def fetch(station):
    await asyncio.sleep(1)
    return len(station)

async def main():
    async with asyncio.TaskGroup() as group:
        first = group.create_task(fetch("Harbour"))
        second = group.create_task(fetch("Mill"))
    print(first.result(), second.result())

asyncio.run(main())`),
    write('Write `collect(stations)` with a `TaskGroup`. It returns a dictionary of station to temperature, and all the stations are asked at the same time.', { start: `${temps}
async def collect(stations):
    
${groupMain}`, solution: `${temps}
async def collect(stations):
    async with asyncio.TaskGroup() as group:
        tasks = {s: group.create_task(fetch(s)) for s in stations}
    return {s: task.result() for s, task in tasks.items()}
${groupMain}`, hint: 'Inside the block, build a dictionary of station to task. After the block, build a second one with `task.result()`.', done: 'A dictionary of tasks keeps the names and the answers together. You will see this shape in most async programs.', must: [{ has: /TaskGroup\s*\(/, why: 'The output is right. Now do it with `async with asyncio.TaskGroup() as group:`.' }], probe: { code: `async def fetch(station):
    await asyncio.sleep(9 - len(station))
    print(station)
    return station.lower()
print(asyncio.run(collect(["Quay", "Pass road"])), asyncio.run(collect([])))`, why: 'We tried stations that finish in another order, and an empty list. Every station needs its own answer.' }, mistakes: [
      [/async with[^\n]*\n(?:\s+tasks[^\n]*\n)?\s+(?:for[^\n]*\n\s+)?[^\n]*await\s+group\.create_task/, 'With `await` in front of `create_task`, each task must finish before the next one starts. Create all of them first, without `await`.', `${temps}
async def collect(stations):
    async with asyncio.TaskGroup() as group:
        return {s: await group.create_task(fetch(s)) for s in stations}
${groupMain}`],
      [/\n {8}[^\n]*\.result\(\)/, 'This asks for the result inside the block, when the tasks have not even started. Read the results after the block, one level further left.', `${temps}
async def collect(stations):
    async with asyncio.TaskGroup() as group:
        tasks = {s: group.create_task(fetch(s)) for s in stations}
        return {s: task.result() for s, task in tasks.items()}
${groupMain}`] ] }),
    says('`main` starts a task and ends. What does this print?', `import asyncio

async def save():
    await asyncio.sleep(1)
    print("saved")

async def main():
    asyncio.create_task(save())
    print("main done")

asyncio.run(main())`, [
      ['main done', 'Right. When `main` ends, `asyncio.run` cancels everything that is still going on. Nothing was saved, and there is no error.'],
      ['main done, saved', 'Nobody waits for the task. When `main` ends, the loop stops.'],
      ['saved, main done', 'The task has not even started when `main done` is printed.'] ]),
    fix('Three warnings should go out, but the program prints only `all sent`. Make sure that all three are sent before that line.', { start: `${send}
async def main():
    for station in ["Harbour", "Quay", "Mill"]:
        asyncio.create_task(send(station))
    print("all sent")

asyncio.run(main())`, solution: `${send}
async def main():
    async with asyncio.TaskGroup() as group:
        for station in ["Harbour", "Quay", "Mill"]:
            group.create_task(send(station))
    print("all sent")

asyncio.run(main())`, hint: 'Which block waits for all of its tasks at the end?', done: 'There is a second danger in the old version. The loop holds only a weak reference to a task, so a task that nobody keeps can disappear while it runs. A group keeps its tasks.', probe: { code: `import time
start = time.perf_counter()
asyncio.run(main())
print(round(time.perf_counter() - start))`, why: 'All three should be sent at the same time, in one second. Create the tasks together, and wait for all of them after that.' }, mistakes: [
      [/print\("all sent"\)\s*\n\s*await asyncio\.sleep|await asyncio\.sleep\([^)]*\)\s*\n\s*print\("all sent"\)/, 'A pause hopes that everything is finished in time. With a slow network it is not. Use a `TaskGroup`, which knows when its tasks are done.', `${send}
async def main():
    for station in ["Harbour", "Quay", "Mill"]:
        asyncio.create_task(send(station))
    print("all sent")
    await asyncio.sleep(2)

asyncio.run(main())`],
      [/\n {8}print\("all sent"\)/, 'This line is still inside the block, so it runs before the tasks. The group waits at the **end** of the block.', `${send}
async def main():
    async with asyncio.TaskGroup() as group:
        for station in ["Harbour", "Quay", "Mill"]:
            group.create_task(send(station))
        print("all sent")

asyncio.run(main())`] ] }),
    order('A task can start more tasks. Put the lines in order, so that each station is fetched and then drawn, and both stations work side by side.', 'Inside `handle`, the steps wait for each other. Between the two stations, nobody waits.', [
      ['import asyncio', 'The module comes first.'],
      ['async def handle(station):', 'One coroutine describes the whole way of one station.'],
      ['    await asyncio.sleep(1)', 'First the station is fetched.'],
      ['    print("drawing", station)', 'Then it is drawn. This needs the line above to be finished.'],
      ['async def main():', '`main` puts the parts together.'],
      ['    async with asyncio.TaskGroup() as group:', 'The group must exist before it can take tasks.'],
      ['        for station in ["Ridge", "Marsh"]:', 'The loop stands inside the group.'],
      ['            group.create_task(handle(station))', 'One task for each station.'],
      ['asyncio.run(main())', 'Last, the loop is started.'] ]) ] },

  { id: 'python-4-3', title: 'When tasks fail', summary: 'Several errors at the same time', steps: [
    read('One fails. What about the others?', 'With `gather`, the first error comes out of the `await`. The other tasks are **not** stopped. They go on alone, and nobody looks at their results.\n\nWith `return_exceptions=True`, nothing is raised. The errors stand in the list, next to the good results, and you must look at each value.', `import asyncio

async def fetch(station):
    await asyncio.sleep(1)
    if station == "Ridge":
        raise ConnectionError("Ridge does not answer")
    return 14

async def main():
    print(await asyncio.gather(fetch("Harbour"), fetch("Ridge"),
                               return_exceptions=True))

asyncio.run(main())`),
    says('The Marsh needs 2 seconds, the Ridge fails after 1. What does this print?', `import asyncio

async def fetch(station, seconds):
    await asyncio.sleep(seconds)
    if station == "Ridge":
        raise ConnectionError("no answer")
    print(station, "answered")

async def main():
    try:
        await asyncio.gather(fetch("Ridge", 1), fetch("Marsh", 2))
    except ConnectionError as error:
        print("failed:", error)
    await asyncio.sleep(3)

asyncio.run(main())`, [
      ['failed: no answer, Marsh answered', 'Right. `gather` passes the first error on at once, and the Marsh goes on in the background. If it had written to a file, that would happen after you thought it was over.'],
      ['failed: no answer', '`gather` does not stop the other coroutines when one fails. Only a `TaskGroup` does that.'],
      ['Marsh answered, failed: no answer', 'The error comes after 1 second, and `gather` does not wait for the Marsh before it passes the error on.'] ]),
    write('Write `read_all(stations)`. It asks all the stations together and returns two dictionaries: station to temperature, and station to the text of the error.\n\nOne broken station must not hide the good ones.', { start: `${shaky}
async def read_all(stations):
    

good, bad = asyncio.run(read_all(["Harbour", "Ridge", "Marsh", "Summit"]))
print(good)
print(bad)`, solution: `${shaky}
async def read_all(stations):
    answers = await asyncio.gather(*[fetch(s) for s in stations],
                                   return_exceptions=True)
    good, bad = {}, {}
    for station, answer in zip(stations, answers):
        if isinstance(answer, Exception):
            bad[station] = str(answer)
        else:
            good[station] = answer
    return good, bad

good, bad = asyncio.run(read_all(["Harbour", "Ridge", "Marsh", "Summit"]))
print(good)
print(bad)`, hint: '`gather(..., return_exceptions=True)` gives one entry for each station. `isinstance(answer, Exception)` tells errors and temperatures apart.', done: 'If you use `return_exceptions=True` and forget to look, errors travel on as if they were data. Sort them out right after the `gather`.', probe: { code: `async def fetch(station):
    await asyncio.sleep(len(station))
    if station.startswith("X"):
        raise RuntimeError(station.lower())
    return 0
print(asyncio.run(read_all(["Mill", "X1", "Quay", "X22"])), asyncio.run(read_all([])))`, why: 'We tried other stations, another kind of error, and a temperature of 0. A zero is a good value.' }, mistakes: [
      [/^(?![\s\S]*(return_exceptions|except))/, 'The first broken station stops everything here. Add `return_exceptions=True`, then the errors arrive in the list.', `${shaky}
async def read_all(stations):
    answers = await asyncio.gather(*[fetch(s) for s in stations])
    return dict(zip(stations, answers)), {}

good, bad = asyncio.run(read_all(["Harbour", "Ridge", "Marsh", "Summit"]))
print(good)
print(bad)`],
      [/return_exceptions(?![\s\S]*isinstance)/, 'The list mixes temperatures and errors. Look at each entry with `isinstance(answer, Exception)`, and put it into the right dictionary.', `${shaky}
async def read_all(stations):
    answers = await asyncio.gather(*[fetch(s) for s in stations],
                                   return_exceptions=True)
    return dict(zip(stations, answers)), {}

good, bad = asyncio.run(read_all(["Harbour", "Ridge", "Marsh", "Summit"]))
print(good)
print(bad)`] ] }),
    read('A group stands or falls together', 'When one task of a `TaskGroup` fails, the group **cancels** the others, waits for them, and raises an `ExceptionGroup`. It is a parcel with all the errors in it.\n\n`except*` opens the parcel. It takes out the errors of one kind, and `group.exceptions` holds them. Errors that no `except*` takes go on to the outside.', `import asyncio

async def step(name, seconds, error=None):
    await asyncio.sleep(seconds)
    if error:
        raise error
    print(name, "finished")

async def main():
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(step("map", 1, ValueError("no data")))
            group.create_task(step("text", 5))
    except* ValueError as found:
        print([str(e) for e in found.exceptions])

asyncio.run(main())`),
    fix('The Ridge fails, and the program stops with an `ExceptionGroup`, although there is an `except` for it. It should print `Ridge does not answer`. Fix it.', { start: `${shaky}
async def main():
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(fetch("Ridge"))
            group.create_task(fetch("Harbour"))
    except ConnectionError as error:
        print(error)

asyncio.run(main())`, solution: `${shaky}
async def main():
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(fetch("Ridge"))
            group.create_task(fetch("Harbour"))
    except* ConnectionError as found:
        for error in found.exceptions:
            print(error)

asyncio.run(main())`, hint: 'The group raises a parcel, not the ConnectionError itself. Open it with `except*`, and loop over `.exceptions`.', done: 'Even a single error arrives in a parcel. So the code around a `TaskGroup` always needs `except*`.', must: [{ has: /TaskGroup\s*\(/, why: 'The output is right. Keep the `TaskGroup`, and open its parcel with `except*`.' }], mistakes: [
      [/except\*\s*ConnectionError\s+as\s+(\w+)\s*:\s*\n\s+print\(\s*\1\s*\)/, 'That prints the parcel itself: `unhandled errors in a TaskGroup (1 sub-exception)`. Loop over its `.exceptions`.', `${shaky}
async def main():
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(fetch("Ridge"))
            group.create_task(fetch("Harbour"))
    except* ConnectionError as error:
        print(error)

asyncio.run(main())`] ] }),
    says('Two tasks fail in the same moment. What does this print?', `import asyncio

async def fail(error):
    raise error

async def main():
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(fail(ValueError("a")))
            group.create_task(fail(ConnectionError("b")))
    except* ConnectionError:
        print("network")
    except* ValueError:
        print("data")

asyncio.run(main())`, [
      ['network, data', 'Right. With `except*`, **several** branches can run, because the parcel can hold several kinds of errors. They run in the order of the code.'],
      ['data', 'A normal `except` stops at the first branch that fits. `except*` looks at every branch.'],
      ['network', 'The parcel holds two errors. The second branch takes out the ValueError.'] ]),
    write('Write `run_steps(steps)`. It starts all the coroutines in a `TaskGroup` and returns a list of problems, such as `ConnectionError: Ridge does not answer`. If nothing fails, the list is empty.\n\nHandle ConnectionError and ValueError. Every other kind should go through.', { start: `${shaky}
async def run_steps(steps):
    

print(asyncio.run(run_steps([fetch("Marsh"), fetch("Ridge")])))
print(asyncio.run(run_steps([fetch("Harbour")])))`, solution: `${shaky}
async def run_steps(steps):
    problems = []
    try:
        async with asyncio.TaskGroup() as group:
            for step in steps:
                group.create_task(step)
    except* (ConnectionError, ValueError) as found:
        for error in found.exceptions:
            problems.append(f"{type(error).__name__}: {error}")
    return problems

print(asyncio.run(run_steps([fetch("Marsh"), fetch("Ridge")])))
print(asyncio.run(run_steps([fetch("Harbour")])))`, hint: 'Start with an empty list. `except* (ConnectionError, ValueError) as found:` takes both kinds. Fill the list there, and `return` it after the `try`.', done: 'The type and the text together make a line that somebody can work with.', probe: { code: `async def bad():
    raise KeyError("wind")
try:
    print(asyncio.run(run_steps([bad()])))
except* KeyError:
    print("KeyError went through")
print(asyncio.run(run_steps([])))`, why: 'We tried a KeyError, which is a mistake in the program and must go through, and an empty list.' }, mistakes: [
      [/except\*[^\n]*\n(?:(?:\s{8,}[^\n]*)?\n)*?\s{8,}return/, 'Python does not allow `return` inside `except*`, because more branches could follow. Collect the texts in a list, and return it after the `try`.', `${shaky}
async def run_steps(steps):
    try:
        async with asyncio.TaskGroup() as group:
            for step in steps:
                group.create_task(step)
    except* (ConnectionError, ValueError) as found:
        return [f"{type(e).__name__}: {e}" for e in found.exceptions]
    return []

print(asyncio.run(run_steps([fetch("Marsh"), fetch("Ridge")])))`] ] }),
    ask('The morning report needs the map, the text **and** the table. Without one of them, it cannot be sent. Which tool fits?', [
      ['A `TaskGroup`', 'Right. If the map fails, the text and the table are no longer needed. The group stops them and tells you at once.'],
      ['`gather` with `return_exceptions=True`', 'That fits when each answer is useful alone, as with 40 stations. Here, all three would run to the end, although the report is lost.'],
      ['Three tasks from `create_task`, without waiting', 'Then nobody sees the error, and the report goes out before its parts are ready.'] ]) ] },

  { id: 'python-4-4', title: 'Timeouts and cancelling', summary: 'Stop in time, and leave things tidy', steps: [
    read('Never wait for ever', 'The Summit station sometimes keeps the line open and says nothing. Without a limit, your program waits for it all night.\n\n`async with asyncio.timeout(3):` gives the block 3 seconds. When the time is over, the block is cancelled, and a `TimeoutError` comes out of it.\n\nThe error appears **outside** the block. So the `try` stands around the `async with`.', `import asyncio

async def main():
    try:
        async with asyncio.timeout(3):
            print("asking the Summit")
            await asyncio.sleep(60)
            print("never reached")
    except TimeoutError:
        print("no answer in 3 seconds")

asyncio.run(main())`),
    write('Write `fetch_or_none(station, seconds)`. It returns the answer of `fetch`, or `None` when it takes longer than `seconds`.', { start: `${slow}
async def fetch_or_none(station, seconds):
    

print(asyncio.run(fetch_or_none("Harbour", 5)))
print(asyncio.run(fetch_or_none("Summit", 5)))`, solution: `${slow}
async def fetch_or_none(station, seconds):
    try:
        async with asyncio.timeout(seconds):
            return await fetch(station)
    except TimeoutError:
        return None

print(asyncio.run(fetch_or_none("Harbour", 5)))
print(asyncio.run(fetch_or_none("Summit", 5)))`, hint: 'The `try` goes around the `async with`, and `return await fetch(station)` goes inside it.', done: '`asyncio.wait_for(fetch(station), 5)` does the same for a single call. You will meet both.', probe: { code: `import time
start = time.perf_counter()
print(asyncio.run(fetch_or_none("Ridge", 1)), round(time.perf_counter() - start))
async def fetch(station):
    raise ConnectionError("cable")
try:
    print(asyncio.run(fetch_or_none("Mill", 1)))
except ConnectionError as error:
    print("went through:", error)`, why: 'We asked the Ridge, which needs 2 seconds, and gave it 1. We also tried a station with a broken cable: that is not a timeout, so the ConnectionError must go through.' }, mistakes: [
      [/async with asyncio\.timeout\([^)]*\):\s*\n\s+try:/, 'Inside the block, the timeout is still a CancelledError. It becomes a `TimeoutError` only at the end of the block. Put the `try` around the `async with`.', `${slow}
async def fetch_or_none(station, seconds):
    async with asyncio.timeout(seconds):
        try:
            return await fetch(station)
        except TimeoutError:
            return None

print(asyncio.run(fetch_or_none("Harbour", 5)))
print(asyncio.run(fetch_or_none("Summit", 5)))`] ] }),
    read('What cancelling means', 'A task cannot be switched off from outside. `task.cancel()` sends it a message: at the `await` where it is waiting, a `CancelledError` is raised.\n\nThe task can still clean up, with `finally` or `with`. Then the error must go on, so that everybody knows the task has stopped.\n\n`CancelledError` does not belong to `Exception`. So an `except Exception` lets it pass, and that is on purpose.', `import asyncio

async def record():
    try:
        while True:
            await asyncio.sleep(1)
            print("reading saved")
    finally:
        print("file closed")

async def main():
    task = asyncio.create_task(record())
    await asyncio.sleep(2.5)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        print("cancelled:", task.cancelled())

asyncio.run(main())`),
    write('Write `watch(sensor, values)`. It opens the sensor, then reads from it for ever and appends each value to the list.\n\nWhen somebody cancels it, the sensor must be closed, and the cancelling must go on to the caller.', { start: `${sensor}
async def watch(sensor, values):
    
${watchUse}`, solution: `${sensor}
async def watch(sensor, values):
    sensor.open()
    try:
        while True:
            values.append(await sensor.read())
    finally:
        sensor.close()
${watchUse}`, hint: 'The same shape as in the example: open, then `try`, an endless loop, and `finally`.', done: 'With `finally`, the sensor is also closed after a real error. One place, every way out.', probe: { code: `class Broken(Sensor):
    async def read(self):
        raise OSError("wet cable")
try:
    asyncio.run(watch(Broken("rain"), []))
except OSError as error:
    print("error:", error)`, why: 'We gave it a sensor that fails. It must be closed in that case too, and the error must go through.' }, mistakes: [
      [/except\s+Exception/, '`CancelledError` is not an `Exception`, so this block does not run when the task is cancelled. Use `finally`.', `${sensor}
async def watch(sensor, values):
    sensor.open()
    try:
        while True:
            values.append(await sensor.read())
    except Exception:
        sensor.close()
${watchUse}`],
      [/except\s+(asyncio\.)?CancelledError[^\n]*\n(?![\s\S]*\n\s+raise\b)/, 'Here the message is swallowed. The caller waits for the CancelledError and does not get it. Use `finally`, which cleans up and lets the error go on.', `${sensor}
async def watch(sensor, values):
    sensor.open()
    try:
        while True:
            values.append(await sensor.read())
    except asyncio.CancelledError:
        sensor.close()
${watchUse}`] ] }),
    says('This loop catches **everything**. What happens to the timeout?', `import asyncio

async def patient():
    for attempt in range(3):
        try:
            await asyncio.sleep(10)
            return "answer"
        except BaseException:
            print("try again")

async def main():
    try:
        async with asyncio.timeout(5):
            print(await patient())
    except TimeoutError:
        print("too late")

asyncio.run(main())`, [
      ['try again, answer', 'Right. The timeout sent its one message after 5 seconds, and the loop took it for a normal failure. The second try ran to the end, 15 seconds in all, and nobody was told. A bare `except:` does the same.'],
      ['too late', 'That is what should happen. But the CancelledError was caught inside, so it never reached the timeout block.'],
      ['try again, try again, try again, too late', 'The timeout cancels once, not again and again. After that, the loop is free to go on.'] ]),
    fix('The same mistake at Highfell: after 5 seconds, the upload should stop. It should print `half a file removed` and then `too late`. Fix `upload`.', { start: `import asyncio

async def upload():
    while True:
        try:
            await asyncio.sleep(20)
            return "uploaded"
        except:
            print("half a file removed")

async def main():
    try:
        async with asyncio.timeout(5):
            print(await upload())
    except TimeoutError:
        print("too late")

asyncio.run(main())`, solution: `import asyncio

async def upload():
    while True:
        try:
            await asyncio.sleep(20)
            return "uploaded"
        except asyncio.CancelledError:
            print("half a file removed")
            raise

async def main():
    try:
        async with asyncio.timeout(5):
            print(await upload())
    except TimeoutError:
        print("too late")

asyncio.run(main())`, hint: 'If you catch a CancelledError to clean up, one word must follow.', done: 'The rule in one line: you may catch CancelledError, but you must `raise` it again.', probe: { code: `real = asyncio.sleep
asyncio.sleep = lambda s, *more: real(s / 10, *more)
try:
    print(asyncio.run(upload()))
finally:
    asyncio.sleep = real`, why: 'We let the upload finish in time. Then it should return `uploaded`, and remove nothing.' }, mistakes: [
      [/except\s+Exception/, 'Now the CancelledError goes through, but the half file stays. Catch `asyncio.CancelledError`, clean up, and `raise`.', `import asyncio

async def upload():
    while True:
        try:
            await asyncio.sleep(20)
            return "uploaded"
        except Exception:
            print("half a file removed")

async def main():
    try:
        async with asyncio.timeout(5):
            print(await upload())
    except TimeoutError:
        print("too late")

asyncio.run(main())`],
      [/(finally|CancelledError[^\n]*):\s*\n\s+print\([^\n]*\)\s*\n\s+(return|break)/, 'With `return` or `break` here, the CancelledError is thrown away again, and the timeout learns nothing. Write `raise`.', `import asyncio

async def upload():
    while True:
        try:
            await asyncio.sleep(20)
            return "uploaded"
        except asyncio.CancelledError:
            print("half a file removed")
            return None

async def main():
    try:
        async with asyncio.timeout(5):
            print(await upload())
    except TimeoutError:
        print("too late")

asyncio.run(main())`] ] }),
    ask('A coroutine works out a large map for 40 seconds and has no `await` in that part. A timeout of 5 seconds stands around it. What happens?', [
      ['The timeout can only act at the next `await`, so all 40 seconds pass', 'Right. The loop itself is stuck, because the coroutine never gives up its turn. Lesson 9 shows what to do with such work.'],
      ['It stops after 5 seconds, in the middle of the calculation', 'Cancelling arrives only where a coroutine waits. A line of normal Python cannot be interrupted that way.'],
      ['Python refuses to start it', 'Nothing is checked before. The program runs, and everything else stands still in the meantime.'] ]) ] },
] }
