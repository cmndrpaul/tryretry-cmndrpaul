import { chain } from '../chain.ts'
import { ask, check, read } from '../make.ts'
import type { Unit } from '../types.ts'

const imports = `import asyncio
import heapq
import json
import logging
import random
import signal
import time
import unittest
from collections import Counter
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from enum import Enum
from graphlib import CycleError, TopologicalSorter
from unittest.mock import AsyncMock

log = logging.getLogger("scheduler")

class SchedulerError(ValueError):
    """The plan itself is wrong, so nothing should start."""

class State(Enum):
    DONE = "done"
    FAILED = "failed"
    SKIPPED = "skipped"      # something it needs did not work
    CANCELLED = "cancelled"  # somebody stopped it

@dataclass(frozen=True)
class Result:
    name: str
    state: State
    value: object = None
    reason: str = ""
    tries: int = 0
    seconds: float = 0.0`
const jobCode = `@dataclass(frozen=True)
class Job:
    name: str
    work: Callable[[], Awaitable[object]]
    needs: tuple[str, ...] = ()
    priority: int = 0
    tries: int = 1
    timeout: float = 60

    def __post_init__(self):
        if not self.name.strip():
            raise SchedulerError("A job needs a name")
        if isinstance(self.needs, str):
            raise SchedulerError(f"{self.name}: needs must be a tuple")
        if self.tries < 1:
            raise SchedulerError(f"{self.name}: tries must be at least 1")
        if self.timeout <= 0:
            raise SchedulerError(f"{self.name}: timeout must be above 0")`
const checkCode = `def check_jobs(jobs):
    by_name = {}
    for job in jobs:
        if job.name in by_name:
            raise SchedulerError(f"Two jobs are called {job.name}")
        by_name[job.name] = job
    for job in jobs:
        for need in job.needs:
            if need not in by_name:
                raise SchedulerError(f"{job.name} needs {need}, "
                                     "which does not exist")
    try:
        TopologicalSorter({j.name: j.needs for j in jobs}).prepare()
    except CycleError as error:
        circle = ", ".join(sorted(set(error.args[1])))
        raise SchedulerError(
            f"These jobs wait for each other: {circle}") from error
    return by_name`
const runCode = `async def run_job(job, *, sleep=asyncio.sleep, dice=random.random,
                  clock=time.monotonic):
    start = clock()
    for attempt in range(1, job.tries + 1):
        try:
            async with asyncio.timeout(job.timeout):
                value = await job.work()
            return Result(job.name, State.DONE, value, "", attempt,
                          clock() - start)
        except Exception as error:
            can_pass = isinstance(error, (ConnectionError, TimeoutError))
            if attempt == job.tries or not can_pass:
                return Result(job.name, State.FAILED, None, repr(error),
                              attempt, clock() - start)
        await sleep(dice() * min(30, 2 ** (attempt - 1)))`
const planCode = `class Plan:
    """Decides which job comes next. It starts nothing itself."""

    def __init__(self, jobs):
        self.jobs = check_jobs(jobs)
        self.places = {name: n for n, name in enumerate(self.jobs)}
        self.results = {}
        self.unwanted = set()
        self._ready = []
        self._order = TopologicalSorter(
            {job.name: job.needs for job in jobs})
        self._order.prepare()
        self._look_for_ready()

    def finish(self, result):
        """Keeps a result, and finds out what can run now."""
        self._keep(result)
        self._look_for_ready()

    def _keep(self, result):
        self.results[result.name] = result
        self._order.done(result.name)
        log.info("job ended", extra={"data": {
            "job": result.name, "state": result.state.value,
            "tries": result.tries, "reason": result.reason}})

    def _look_for_ready(self):
        while names := self._order.get_ready():
            for name in names:
                job = self.jobs[name]
                bad = [need for need in job.needs
                       if self.results[need].state is not State.DONE]
                if bad:
                    self._keep(Result(name, State.SKIPPED,
                                      reason=f"needs {', '.join(bad)}"))
                else:
                    heapq.heappush(self._ready, (
                        -job.priority, self.places[name], name))

    def next_job(self):
        while self._ready:
            name = heapq.heappop(self._ready)[2]
            if name not in self.unwanted:
                return self.jobs[name]
            self.finish(Result(name, State.CANCELLED))
        return None`
const schedCode = `class Scheduler:
    """Runs the jobs of a plan, at most \`limit\` at the same time."""

    def __init__(self, jobs, limit=4, *, sleep=asyncio.sleep):
        if limit < 1:
            raise SchedulerError("The limit must be at least 1")
        self.plan = Plan(jobs)
        self.limit = limit
        self._sleep = sleep
        self._tasks = {}

    def close(self):
        """Starts no more jobs. The running ones may finish."""
        self.plan.unwanted.update(self.plan.jobs)

    def cancel_running(self):
        for task in self._tasks.values():
            task.cancel()

    def cancel(self, name):
        if name not in self.plan.jobs:
            raise SchedulerError(f"There is no job {name}")
        self.plan.unwanted.add(name)
        if name in self._tasks:
            self._tasks[name].cancel()

    async def run(self):
        try:
            while True:
                self._start_jobs()
                if not self._tasks:
                    break
                await asyncio.wait(self._tasks.values(),
                                   return_when=asyncio.FIRST_COMPLETED)
                self._collect()
        finally:
            self.cancel_running()
            await asyncio.gather(*self._tasks.values(),
                                 return_exceptions=True)
        return [self.plan.results[name] for name in self.plan.jobs]

    def _start_jobs(self):
        while len(self._tasks) < self.limit:
            job = self.plan.next_job()
            if job is None:
                return
            self._tasks[job.name] = asyncio.create_task(
                run_job(job, sleep=self._sleep))

    def _collect(self):
        for name, task in list(self._tasks.items()):
            if task.done():
                del self._tasks[name]
                stopped = Result(name, State.CANCELLED)
                self.plan.finish(
                    stopped if task.cancelled() else task.result())`
const untilCode = `async def run_until(scheduler, stop, grace):
    running = asyncio.create_task(scheduler.run())
    stopping = asyncio.create_task(stop.wait())
    try:
        await asyncio.wait([running, stopping],
                           return_when=asyncio.FIRST_COMPLETED)
        if not running.done():
            scheduler.close()
            await asyncio.wait([running], timeout=grace)
            scheduler.cancel_running()
        return await running
    finally:
        for task in (running, stopping):
            task.cancel()
        await asyncio.gather(running, stopping, return_exceptions=True)`
const reportCode = `def report(results):
    counts = Counter(result.state for result in results)
    lines = [", ".join(f"{counts[state]} {state.value}"
                       for state in State)]
    for result in results:
        line = f"{result.state.value:<10}{result.name}"
        if result.tries > 1:
            line += f" ({result.tries} tries)"
        if result.reason:
            line += f": {result.reason}"
        lines.append(line)
    return "\\n".join(lines)`
const helperCode = `class Diary:
    """Makes jobs for tests, and writes down what they do."""

    def __init__(self):
        self.lines = []
        self.busy = self.most = 0

    def job(self, name, *, seconds=0.01, error=None, **options):
        async def work():
            self.busy += 1
            self.most = max(self.most, self.busy)
            self.lines.append(f"{name} starts")
            try:
                await asyncio.sleep(seconds)
                if error:
                    raise error
                return name.upper()
            finally:
                self.busy -= 1
                self.lines.append(f"{name} ends")
        return Job(name, work, **options)

def run_all(jobs, limit=4):
    """Runs jobs for a test. Between the tries, nobody waits."""
    scheduler = Scheduler(jobs, limit, sleep=AsyncMock())
    return {r.name: r for r in asyncio.run(scheduler.run())}

def run_tests(case):
    """Runs one test class, and says whether all is well."""
    tests = unittest.defaultTestLoader.loadTestsFromTestCase(case)
    result = unittest.TestResult()
    tests.run(result)
    for test, trace in result.failures + result.errors:
        print("FAILED", test.id().split(".")[-1])
        print(trace)
    return result.testsRun > 0 and result.wasSuccessful()`
const testCode = `class TestScheduler(unittest.TestCase):
    def setUp(self):
        self.diary = Diary()

    def test_never_more_than_the_limit(self):
        jobs = [self.diary.job(name) for name in "abcde"]
        run_all(jobs, limit=2)
        self.assertEqual(self.diary.most, 2)

    def test_high_priority_first(self):
        run_all([self.diary.job("archive"),
                 self.diary.job("storm", priority=9)], limit=1)
        self.assertEqual(self.diary.lines[0], "storm starts")

    def test_a_job_waits_for_its_needs(self):
        run_all([self.diary.job("map", needs=("fetch",)),
                 self.diary.job("fetch")])
        self.assertEqual(self.diary.lines, [
            "fetch starts", "fetch ends", "map starts", "map ends"])

    def test_a_failure_stops_only_what_needs_it(self):
        results = run_all([
            self.diary.job("fetch", error=ValueError("no data")),
            self.diary.job("map", needs=("fetch",)),
            self.diary.job("archive")])
        self.assertEqual(
            {name: r.state for name, r in results.items()},
            {"fetch": State.FAILED, "map": State.SKIPPED,
             "archive": State.DONE})

    def test_a_lost_connection_is_tried_again(self):
        job = self.diary.job("fetch", error=ConnectionError(), tries=3)
        self.assertEqual(run_all([job])["fetch"].tries, 3)

    def test_a_slow_job_is_stopped(self):
        job = self.diary.job("radar", seconds=60, timeout=0.05)
        self.assertEqual(run_all([job])["radar"].reason, "TimeoutError()")`
const mainGiven = `class JsonLines(logging.Formatter):
    def format(self, record):
        return json.dumps({"time": record.created,
                           "text": record.getMessage(),
                           **getattr(record, "data", {})})

def on_ctrl_c(stop):
    """Ctrl+C stops calmly. Windows does not support this way."""
    try:
        loop = asyncio.get_running_loop()
        loop.add_signal_handler(signal.SIGINT, stop.set)
        loop.add_signal_handler(signal.SIGTERM, stop.set)
    except NotImplementedError:
        pass

def night_jobs(board):
    """The jobs of one night. They write their results on the board."""
    line = iter([ConnectionError("line cut")])

    async def fetch(station, celsius):
        await asyncio.sleep(0.2)
        if station == "ridge" and (error := next(line, None)):
            raise error
        board[station] = celsius

    async def silent():
        await asyncio.sleep(3600)

    async def draw_map():
        await asyncio.sleep(0.2)
        coldest = min(board, key=board.get)
        board["map"] = f"coldest: {coldest}"

    async def archive():
        await asyncio.sleep(0.3)

    return [
        Job("archive", archive, priority=-1),
        Job("harbour", lambda: fetch("harbour", 14), tries=3),
        Job("ridge", lambda: fetch("ridge", 6), tries=3),
        Job("summit", silent, timeout=0.5),
        Job("map", draw_map, needs=("harbour", "ridge"), priority=5),
        Job("summit-page", archive, needs=("summit",)),
    ]`
const mainCode = `async def night():
    board = {}
    scheduler = Scheduler(night_jobs(board), limit=3)
    stop = asyncio.Event()
    on_ctrl_c(stop)
    results = await run_until(scheduler, stop, grace=5)
    print(report(results))
    print(board.get("map", "There is no map tonight"))

def main():
    handler = logging.FileHandler("scheduler.log", encoding="utf-8")
    handler.setFormatter(JsonLines())
    log.addHandler(handler)
    log.setLevel(logging.INFO)
    log.propagate = False
    try:
        asyncio.run(night())
    finally:
        log.removeHandler(handler)
        handler.close()`
const planStart = `class Plan:
    """Decides which job comes next. It starts nothing itself."""

    def __init__(self, jobs):
        self.jobs = check_jobs(jobs)
        self.places = {name: n for n, name in enumerate(self.jobs)}
        self.results = {}
        self.unwanted = set()
        self._ready = []
        self._order = TopologicalSorter(
            {job.name: job.needs for job in jobs})
        self._order.prepare()
        self._look_for_ready()

    def finish(self, result):
        """Keeps a result, and finds out what can run now."""
        self._keep(result)
        self._look_for_ready()

    def _keep(self, result):
        self.results[result.name] = result
        self._order.done(result.name)
        log.info("job ended", extra={"data": {
            "job": result.name, "state": result.state.value,
            "tries": result.tries, "reason": result.reason}})

    def _look_for_ready(self):
        

    def next_job(self):
        `
const schedStart = `class Scheduler:
    """Runs the jobs of a plan, at most \`limit\` at the same time."""

    def __init__(self, jobs, limit=4, *, sleep=asyncio.sleep):
        if limit < 1:
            raise SchedulerError("The limit must be at least 1")
        self.plan = Plan(jobs)
        self.limit = limit
        self._sleep = sleep
        self._tasks = {}

    def close(self):
        """Starts no more jobs. The running ones may finish."""
        self.plan.unwanted.update(self.plan.jobs)

    def cancel_running(self):
        for task in self._tasks.values():
            task.cancel()

    def cancel(self, name):
        

    async def run(self):
        

    def _start_jobs(self):
        

    def _collect(self):
        `
const mainStart = `async def night():
    board = {}
    

def main():
    handler = logging.FileHandler("scheduler.log", encoding="utf-8")
    handler.setFormatter(JsonLines())
    log.addHandler(handler)
    log.setLevel(logging.INFO)
    log.propagate = False
    try:
        ...
    finally:
        log.removeHandler(handler)
        handler.close()`
const mine = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [from, to]) => { if (!c.includes(from)) throw new Error(`Not in the model answer: ${from}`); return c.replace(from, to) }, code)
/** Prints the answer of each call, or the error and its message. */
const tryAll = (calls: string[]) => `def attempt(call):
    try:
        print(call())
    except SchedulerError as e:
        print("SchedulerError:", e)
    except Exception as e:
        print(type(e).__name__)
${calls.map((c) => `attempt(lambda: ${c})`).join('\n')}`
/** A stage for our own checks: jobs that write down what they do. */
const stage = `lines = []
busy = most = 0
def job(name, seconds=1, error=None, **options):
    async def work():
        global busy, most
        busy += 1
        most = max(most, busy)
        lines.append(name + "+")
        try:
            await asyncio.sleep(seconds)
            if error:
                raise error
            return name.upper()
        finally:
            busy -= 1
            lines.append(name + "-")
    return Job(name, work, **options)
async def nap(seconds):
    await asyncio.sleep(0)
def states(results):
    return [(r.name, r.state.value) for r in results]
`
const drain = `def names(plan):
    out = []
    while job := plan.next_job():
        out.append(job.name)
    return out
`
/** Runs the learner's tests, against the right scheduler or against a broken one. */
/** All jobs start at once, whatever they need. Only the states look right. */
const hasty = `from dataclasses import replace
class Plan(real_plan):
    def __init__(self, jobs):
        self.wants = {j.name: j.needs for j in jobs}
        super().__init__([replace(j, needs=()) for j in jobs])
real_scheduler_run = Scheduler.run
async def hasty(self):
    found = {r.name: r for r in await real_scheduler_run(self)}
    for _ in list(found):
        for name in found:
            bad = [n for n in self.plan.wants[name] if found[n].state is not State.DONE]
            if bad:
                found[name] = Result(name, State.SKIPPED, reason=f"needs {', '.join(bad)}")
    return list(found.values())
Scheduler.run = hasty`
const caught = (swap: string) => `log.disabled = True
real_run, real_plan = run_job, Plan
${swap}
result = unittest.TestResult()
unittest.defaultTestLoader.loadTestsFromTestCase(TestScheduler).run(result)
print("no tests" if result.testsRun == 0 else "caught" if result.failures or result.errors else "passed")`
const readMain = `import io
from contextlib import redirect_stdout
out = io.StringIO()
with redirect_stdout(out):
    main()
`

export const unit6: Unit = { title: 'Your project', lessons: [
  { id: 'python-4-build', title: 'Build a job scheduler', summary: 'Priorities, needs, retries, a calm stop, and tests', project: true, built: 'job scheduler', file: 'my_job_scheduler.py', proof: { has: '4 done, 1 failed, 1 skipped, 0 cancelled' }, ending: `# A scheduler whose tests fail must not run the night
if __name__ == "__main__":
    if run_tests(TestScheduler):
        main()`, steps: chain('', [
    read('One program for the whole night', 'Each night, Highfell fetches data from the stations, draws maps and writes texts. Today, Tomasz starts each job by hand and waits.\n\nYou will build a **scheduler**. It runs several jobs at once, respects priorities, and knows which job needs which. It tries again after a lost connection, stops slow jobs, and tells the truth at the end.\n\nThe imports, the four states and the result are typed for you. Each step keeps what you made before.'),
    { t: 'build', given: imports, q: 'Write the **frozen** dataclass `Job` with these fields: `name`, `work` (an async function without arguments), `needs` (names of other jobs, empty by default), `priority` (0), `tries` (1) and `timeout` (60 seconds).\n\nRefuse these with a SchedulerError: an empty name, `needs` as a plain text, `tries` below 1, and a `timeout` that is not above 0.', start: '@dataclass(frozen=True)\nclass Job:\n    name: str\n    work: Callable[[], Awaitable[object]]\n    ', solution: jobCode, demo: 'async def fetch():\n    return 14\n\nprint(Job("fetch", fetch).tries)\ntry:\n    Job("map", fetch, needs="fetch")\nexcept SchedulerError as error:\n    print(error)', hint: 'The checks go into `__post_init__`. `isinstance(self.needs, str)` finds the plain text. The default of `needs` is an empty tuple, `()`.', done: 'Why refuse a plain text? `needs="map"` looks right, but Python would go through it letter by letter: "m", "a", "p". That mistake is hard to find at night.', checks: [
      check('A job has good defaults', 'Use these names and this order: `name`, `work`, `needs=()`, `priority=0`, `tries=1`, `timeout=60`.', 'j = Job("map", len)\nprint(j.name, j.work is len, j.needs, j.priority, j.tries, j.timeout)\nprint(Job("map", len, ("a",), 5, 3, 2.5).needs)', mine(jobCode, ['tries: int = 1', 'tries: int = 3'])),
      check('A job cannot change', 'Write `@dataclass(frozen=True)`. A plan that changes while it runs is hard to understand.', 'j = Job("map", len)\ntry:\n    j.tries = 9\n    print("changed")\nexcept AttributeError:\n    print("frozen")', mine(jobCode, ['(frozen=True)', ''])),
      check('A name is needed', 'An empty name, or one with only spaces, should raise a SchedulerError.', 'for name in ("", "  "):\n    try:\n        Job(name, len)\n        print("accepted")\n    except SchedulerError:\n        print("SchedulerError")', mine(jobCode, ['self.name.strip()', 'self.name'])),
      check('A plain text is refused as needs', '`needs="fetch"` should raise a SchedulerError. The writer wanted `("fetch",)`.', 'try:\n    Job("map", len, needs="fetch")\n    print("accepted")\nexcept SchedulerError:\n    print("SchedulerError")', mine(jobCode, ['isinstance(self.needs, str)', 'self.needs is None'])),
      check('Impossible numbers are refused', '`tries` must be at least 1, and `timeout` must be above 0. Raise a SchedulerError for 0 in both cases, and accept 1 and 0.5.', 'for options in ({"tries": 0}, {"timeout": 0}, {"timeout": -1}, {"tries": 1, "timeout": 0.5}):\n    try:\n        Job("map", len, **options)\n        print("accepted")\n    except SchedulerError:\n        print("SchedulerError")', mine(jobCode, ['self.timeout <= 0', 'self.timeout < 0'])) ] },
    read('Which job may go first?', 'In the project, you found the order yourself. The module `graphlib` does the same. A `TopologicalSorter` takes a dictionary of each job to what it needs.\n\n`prepare()` looks for circles and raises a `CycleError`. `get_ready()` returns the jobs whose needs are all done, each one only once. After a job, call `done(name)`, and new ones become ready.', `from graphlib import CycleError, TopologicalSorter

order = TopologicalSorter({"map": ["fetch"], "fetch": []})
order.prepare()
print(order.get_ready())
print(order.get_ready())
order.done("fetch")
print(order.get_ready())

try:
    TopologicalSorter({"a": ["b"], "b": ["a"]}).prepare()
except CycleError as error:
    print(error.args[1])`),
    { t: 'build', q: 'A mistake in the plan should be found before the night begins. Write `check_jobs(jobs)`. It returns a dictionary of name to job, or raises a SchedulerError:\n\n`Two jobs are called map`\n\n`map needs fetch, which does not exist`\n\n`These jobs wait for each other: map, text` (sorted by name)', start: 'def check_jobs(jobs):\n    ', solution: checkCode, demo: 'async def work():\n    pass\n\nprint(list(check_jobs([Job("fetch", work), Job("map", work, ("fetch",))])))\ntry:\n    check_jobs([Job("map", work, ("fetch",))])\nexcept SchedulerError as error:\n    print(error)', hint: 'First build the dictionary and look for doubles. Then check every need. Last, call `TopologicalSorter({j.name: j.needs for j in jobs}).prepare()`. The names of the circle are in `error.args[1]`, with the first one again at the end.', done: 'Now a broken plan fails at six in the evening, while Tomasz is still there, and not at three in the night.', checks: [
      check('A good plan comes back by name', 'Return a dictionary of name to job, in the order of the list. A job may stand before the one that it needs.', 'jobs = [Job("map", len, ("fetch",)), Job("fetch", len)]\nfound = check_jobs(jobs)\nprint(list(found), found["map"] is jobs[0], check_jobs([]))', mine(checkCode, ['        by_name[job.name] = job\n    for job in jobs:\n        for need in job.needs:', '        by_name[job.name] = job\n        for need in job.needs:'])),
      check('Two jobs cannot share a name', 'Raise a SchedulerError such as `Two jobs are called map`. In a dictionary, the second one would replace the first without a word.', tryAll(['check_jobs([Job("map", len), Job("map", max)])']), mine(checkCode, ['if job.name in by_name', 'if job in by_name.values()'])),
      check('Unknown needs are named', 'Raise a SchedulerError such as `map needs fetch, which does not exist`.', tryAll(['check_jobs([Job("map", len, ("fetch",))])']), mine(checkCode, ['if need not in by_name', 'if not need'])),
      check('Circles are found', 'Catch the CycleError and raise a SchedulerError with the names, sorted, each one once: `These jobs wait for each other: map, text`.', tryAll(['check_jobs([Job("text", len, ("map",)), Job("map", len, ("text",)), Job("ok", len)])', 'check_jobs([Job("a", len, ("a",))])', 'check_jobs([Job("c", len, ("b",)), Job("b", len, ("a",)), Job("a", len, ("c",))])']), mine(checkCode, ['sorted(set(error.args[1]))', 'sorted(error.args[1])'])) ] },
    { t: 'build', q: 'Write `run_job(job)`, which runs one job and **always** returns a `Result`. The other parameters are for tests.\n\nEach try gets `job.timeout` seconds. After a ConnectionError or a TimeoutError, wait and try again, up to `job.tries` tries. The wait is `dice()` times 1, 2, 4 and so on, at most 30. Any other error ends the job at once.\n\nA good result has the value. A failed one has `repr(error)` as its reason. Both have the number of tries and the seconds.', start: 'async def run_job(job, *, sleep=asyncio.sleep, dice=random.random,\n                  clock=time.monotonic):\n    start = clock()\n    ', solution: runCode, demo: 'answers = iter([ConnectionError("cut"), 14])\n\nasync def fetch():\n    answer = next(answers)\n    if isinstance(answer, Exception):\n        raise answer\n    return answer\n\nresult = asyncio.run(run_job(Job("fetch", fetch, tries=3)))\nprint(result.state, result.value, result.tries)', hint: 'Like `retry` from the lesson about trying again. The timeout stands inside the `try`, around `await job.work()`. Catch `Exception`, and return the failed Result when it was the last try or an error of another kind.', done: '`except Exception` does not catch `CancelledError`. That is what we want: when somebody stops the job, it must really stop, and not try again.', checks: [
      check('A good job returns its value', 'Return `Result(job.name, State.DONE, value, "", attempt, seconds)`.', `${stage}r = asyncio.run(run_job(job("map", 2)))\nprint(r.name, r.state, r.value, repr(r.reason), r.tries, round(r.seconds))`, mine(runCode, ['State.DONE, value, ""', 'State.DONE, None, ""'])),
      check('A lost connection is tried again', 'After a ConnectionError or a TimeoutError, try up to `job.tries` times. Then return a FAILED result with `repr(error)` and the number of tries.', `${stage}for error, tries in [(ConnectionError("cut"), 3), (TimeoutError("slow"), 2), (ConnectionError("cut"), 1)]:\n    lines.clear()\n    r = asyncio.run(run_job(job("map", error=error, tries=tries), sleep=nap))\n    print(r.state, r.reason, r.tries, len(lines) // 2)`, mine(runCode, ['(ConnectionError, TimeoutError)', 'ConnectionError'])),
      check('The waits grow', 'With `dice()` = 1, the waits are 1, 2, 4, 8, 16, 30, 30. Use `await sleep(dice() * min(30, 2 ** (attempt - 1)))`, and do not wait after the last try.', `${stage}waits = []\nasync def note(seconds):\n    waits.append(seconds)\nasyncio.run(run_job(job("map", error=ConnectionError(), tries=8), sleep=note, dice=lambda: 1))\nprint(waits)\nwaits.clear()\nasyncio.run(run_job(job("map", error=ConnectionError(), tries=3), sleep=note, dice=lambda: 0.5))\nprint(waits)`, mine(runCode, ['min(30, 2 ** (attempt - 1))', '2 ** (attempt - 1)'])),
      check('Other errors end the job at once', 'A ValueError will not go away by itself. Return the FAILED result after the first try.', `${stage}r = asyncio.run(run_job(job("map", error=ValueError("no wind"), tries=5), sleep=nap))\nprint(r.state, r.reason, r.tries, lines)`, mine(runCode, ['attempt == job.tries or not can_pass', 'attempt == job.tries'])),
      check('A slow job is stopped', 'Put `async with asyncio.timeout(job.timeout):` around `await job.work()`. Each try gets the whole time.', `${stage}r = asyncio.run(run_job(job("map", 3600, timeout=5, tries=2), sleep=nap))\nprint(r.state, r.reason, r.tries, round(r.seconds), lines)\nr = asyncio.run(run_job(job("map", 4, error=ConnectionError("cut"), timeout=5, tries=3), sleep=nap))\nprint(r.reason, r.tries)`, mine(runCode, ['asyncio.timeout(job.timeout)', 'asyncio.timeout(job.timeout * 100)'])),
      check('Cancelling gets through', 'Do not catch `CancelledError` or `BaseException`. A cancelled job must end, not try again.', `${stage}async def scene():\n    task = asyncio.create_task(run_job(job("map", 100, tries=3), sleep=nap))\n    await asyncio.sleep(1)\n    task.cancel()\n    await asyncio.wait([task])\n    print(task.cancelled(), lines)\nasyncio.run(scene())`, mine(runCode, ['except Exception as error', 'except BaseException as error'])) ] },
    ask('A job sends a storm warning by SMS. Leila sets `tries=3` for it. What do you tell them?', [
      ['After a timeout, the SMS may already be out. The job needs a key, so that it is sent only once', 'Right. The scheduler repeats the whole job. That is safe only for idempotent work, so the job itself must take care of it.'],
      ['Nothing, `run_job` stops after the first success', 'It does, but a timeout is not a success, although the message may have left. The next try would send it again.'],
      ['`tries` must always be 1 for safety', 'Then a short break of the line means that nobody is warned. With a key, trying again is safe.'] ]),
    { t: 'build', q: 'Now the brain, without any waiting. `Plan` knows which jobs are ready. Two methods are missing.\n\n`_look_for_ready()` asks `self._order.get_ready()` until nothing comes. If all needs of a job are DONE, push `(-priority, place, name)` on the heap `self._ready`. If not, `_keep` a SKIPPED result with a reason such as `needs fetch, radar`.\n\n`next_job()` returns the most important ready job, or None. For a name in `self.unwanted`, `finish` it with a CANCELLED result and go on.', start: planStart, solution: planCode, demo: 'async def work():\n    pass\n\nplan = Plan([Job("archive", work), Job("fetch", work, priority=5),\n             Job("map", work, ("fetch",), 9)])\nprint(plan.next_job().name, plan.next_job().name, plan.next_job())\nplan.finish(Result("fetch", State.DONE))\nprint(plan.next_job().name)', hint: '`while names := self._order.get_ready():` goes on until the tuple is empty. That matters, because a skipped job makes others ready, and they must be skipped too. `heappop(self._ready)[2]` is the name.', done: 'Nothing in here is async, so you can test every case without a loop. Keep the thinking apart from the waiting: this is the most useful habit of this course.', checks: [
      check('Jobs without needs are ready', '`next_job()` returns each ready job once, and then None. Equal ones keep the order of the list.', `${drain}p = Plan([Job("c", len), Job("a", len), Job("b", len)])\nprint(names(p), p.next_job())\nprint(names(Plan([])))`, mine(planCode, ['-job.priority, self.places[name], name', '-job.priority, name, name'])),
      check('Important jobs come first', 'A higher priority goes first. The heap gives the smallest one, so push `-job.priority`.', `${drain}print(names(Plan([Job("a", len), Job("b", len, priority=9), Job("c", len, priority=-1), Job("d", len, priority=9)])))`, mine(planCode, ['-job.priority', 'job.priority'])),
      check('A job waits for all its needs', 'Push a job only when `get_ready()` names it. After `finish`, look again.', `${drain}p = Plan([Job("map", len, ("a", "b")), Job("a", len), Job("b", len)])\nprint(names(p))\np.finish(Result("a", State.DONE))\nprint(names(p))\np.finish(Result("b", State.DONE))\nprint(names(p), list(p.results))`, mine(planCode, ['return self.jobs[name]', 'self._order.done(name)\n                return self.jobs[name]'])),
      check('What needs a failed job is skipped', 'Compare the state of each need with `State.DONE`. Keep a SKIPPED result with the reason `needs a`, or `needs a, b`. What needs a skipped job is skipped too.', `${drain}for bad in (State.FAILED, State.CANCELLED):\n    p = Plan([Job("a", len), Job("b", len), Job("map", len, ("a", "b")), Job("page", len, ("map",)), Job("mail", len, ("page",))])\n    print(names(p))\n    p.finish(Result("a", bad))\n    p.finish(Result("b", bad))\n    print(names(p), [(r.name, r.state.value, r.reason) for r in p.results.values()])`, mine(planCode, ['while names := self._order.get_ready():', 'if names := self._order.get_ready():'])),
      check('Unwanted jobs are cancelled', 'When a name is in `self.unwanted`, do not return the job. Call `self.finish(Result(name, State.CANCELLED))`, and take the next one.', `${drain}p = Plan([Job("a", len, priority=3), Job("b", len), Job("map", len, ("a",))])\np.unwanted.add("a")\nprint(names(p), [(r.name, r.state.value) for r in p.results.values()])`, mine(planCode, ['self.finish(Result(name, State.CANCELLED))', 'pass'])) ] },
    { t: 'build', q: 'The heart: the class `Scheduler`. `run()` goes round and round: start jobs up to the limit, wait until **one** is finished, collect what is done. When nothing runs and nothing is ready, return the results in the order of the jobs.\n\nWrite `run`, `_start_jobs`, `_collect` and `cancel(name)`. Keep the running tasks in `self._tasks`, under their names. `cancel` marks the job as unwanted and stops it if it runs. An unknown name is a SchedulerError.\n\nWhen `run` itself is stopped, no job may go on.', start: schedStart, solution: schedCode, demo: 'def job(name, seconds, **options):\n    async def work():\n        print(name, "starts")\n        await asyncio.sleep(seconds)\n    return Job(name, work, **options)\n\njobs = [job("archive", 3), job("map", 1, needs=("ridge",)),\n        job("harbour", 2, priority=1), job("ridge", 1, priority=1)]\nfor result in asyncio.run(Scheduler(jobs, 2).run()):\n    print(result.name, result.state.value)', hint: 'Start each job with `asyncio.create_task(run_job(job, sleep=self._sleep))`. Wait with `asyncio.wait(..., return_when=asyncio.FIRST_COMPLETED)`. In `_collect`, loop over `list(self._tasks.items())`: a cancelled task gives a CANCELLED result, the others `task.result()`. Put a `finally` around the loop in `run`.', done: 'About 60 lines, and you know each of them. The class does the waiting, `Plan` does the thinking, and `run_job` does the work.', checks: [
      check('All jobs run, in the right order', 'Return `[self.plan.results[name] for name in self.plan.jobs]` when nothing runs any more. After each finished job, start what has become ready.', `${stage}r = asyncio.run(Scheduler([job("map", needs=("fetch",)), job("fetch"), job("mail", needs=("map",))]).run())\nprint(states(r), lines)\nprint(asyncio.run(Scheduler([]).run()))`, mine(schedCode, ['return [self.plan.results[name] for name in self.plan.jobs]', 'return list(self.plan.results.values())'])),
      check('Never more than the limit at once', 'Start jobs only while `len(self._tasks) < self.limit`. But use all the places: with a limit of 2, two run at once.', `${stage}asyncio.run(Scheduler([job(str(n), n + 1) for n in range(6)], 2).run())\nprint(most)\nmost = 0\nasyncio.run(Scheduler([job(str(n)) for n in range(6)], 1).run())\nprint(most)`, mine(schedCode, ['len(self._tasks) < self.limit', 'len(self._tasks) <= self.limit'])),
      check('A free place is used at once', 'Wait with `return_when=asyncio.FIRST_COMPLETED`. Otherwise short jobs wait for the longest one.', `${stage}asyncio.run(Scheduler([job("long", 10), job("a", 1), job("b", 1), job("c", 1)], 2).run())\nprint(lines)`, mine(schedCode, ['asyncio.FIRST_COMPLETED', 'asyncio.ALL_COMPLETED'])),
      check('A failure does not stop the others', '`run_job` returns a FAILED result, so give it to `self.plan.finish`. The plan skips what needs it.', `${stage}r = asyncio.run(Scheduler([job("a", error=ValueError("x")), job("b", needs=("a",)), job("c", 3)], sleep=nap).run())\nprint(states(r))`, mine(schedCode, ['stopped if task.cancelled() else task.result()', 'stopped if task.cancelled() else\n                    Result(name, State.DONE)'])),
      check('Jobs can be cancelled', '`cancel(name)` adds the name to `self.plan.unwanted`, and cancels the task if there is one. The result is CANCELLED, for a running job as well as for a waiting one.', `${stage}async def scene():\n    s = Scheduler([job("a", 100), job("b", 100), job("c", 5)], 1)\n    task = asyncio.create_task(s.run())\n    await asyncio.sleep(1)\n    s.cancel("b")\n    s.cancel("a")\n    print(states(await task), lines)\nasyncio.run(scene())`, mine(schedCode, ['        self.plan.unwanted.add(name)\n', ''])),
      check('An unknown name is refused', '`cancel("mpa")` should raise a SchedulerError. Otherwise a typing mistake looks like a success.', tryAll(['Scheduler([Job("map", len)]).cancel("mpa")']), mine(schedCode, ['if name not in self.plan.jobs:', 'if not name:'])),
      check('No job goes on alone', 'When `run` is cancelled, cancel all the tasks in a `finally`, and wait for them with `gather(..., return_exceptions=True)`.', `${stage}async def scene():\n    s = Scheduler([job("a", 100), job("b", 100)])\n    task = asyncio.create_task(s.run())\n    await asyncio.sleep(1)\n    task.cancel()\n    await asyncio.wait([task])\n    print(task.cancelled(), busy, lines)\nasyncio.run(scene())`, mine(schedCode, ['            self.cancel_running()\n            await asyncio.gather(*self._tasks.values(),\n                                 return_exceptions=True)', '            pass'])) ] },
    { t: 'build', q: 'The computer must restart, but the night is not over. Write `run_until(scheduler, stop, grace)`. It runs the scheduler and returns its results.\n\nWhen the Event `stop` is set, call `scheduler.close()`, so nothing new starts. The running jobs get up to `grace` seconds. After that, call `scheduler.cancel_running()`. You get a result for every job in each case.', start: 'async def run_until(scheduler, stop, grace):\n    running = asyncio.create_task(scheduler.run())\n    stopping = asyncio.create_task(stop.wait())\n    ', solution: untilCode, demo: 'def job(name, seconds):\n    return Job(name, lambda: asyncio.sleep(seconds))\n\nasync def scene():\n    stop = asyncio.Event()\n    asyncio.get_running_loop().call_later(1, stop.set)\n    jobs = [job("upload", 3), job("archive", 500), job("map", 1)]\n    for result in await run_until(Scheduler(jobs, 2), stop, 10):\n        print(result.name, result.state.value)\n\nasyncio.run(scene())', hint: 'Wait for the first of the two tasks with `asyncio.wait`. If `running` is not done, close, then `asyncio.wait([running], timeout=grace)`, then cancel. At the end, `return await running`. Stop the helper tasks in a `finally`.', done: 'The upload had time to finish, the archive was stopped, and the map never began. And each of them is in the report.', checks: [
      check('Without a stop, all jobs run', 'Wait for whichever comes first, with `return_when=asyncio.FIRST_COMPLETED`, and return the results of `running`.', `${stage}async def scene():\n    print(states(await run_until(Scheduler([job("a"), job("b", needs=("a",))]), asyncio.Event(), 5)))\n    print(round(asyncio.get_running_loop().time()))\nasyncio.run(scene())`, mine(untilCode, ['return_when=asyncio.FIRST_COMPLETED', 'timeout=60'])),
      check('Running jobs may finish', 'After the stop, wait up to `grace` seconds before you cancel. A job that needs 3 seconds finishes when the grace time is 10.', `${stage}async def scene():\n    stop = asyncio.Event()\n    asyncio.get_running_loop().call_later(1, stop.set)\n    print(states(await run_until(Scheduler([job("a", 3)], 1), stop, 10)), round(asyncio.get_running_loop().time()))\nasyncio.run(scene())`, mine(untilCode, ['            await asyncio.wait([running], timeout=grace)\n', ''])),
      check('Nothing new starts after the stop', 'Call `scheduler.close()` as soon as `stop` is set, before the grace time.', `${stage}async def scene():\n    stop = asyncio.Event()\n    asyncio.get_running_loop().call_later(1, stop.set)\n    print(states(await run_until(Scheduler([job("a", 3), job("b"), job("c")], 1), stop, 10)), lines)\nasyncio.run(scene())`, mine(untilCode, ['            scheduler.close()\n', ''])),
      check('Late jobs are cancelled', 'After the grace time, call `scheduler.cancel_running()`, and still return a result for every job.', `${stage}async def scene():\n    stop = asyncio.Event()\n    asyncio.get_running_loop().call_later(1, stop.set)\n    print(states(await run_until(Scheduler([job("a", 500), job("b", 500), job("c")], 2), stop, 10)), round(asyncio.get_running_loop().time()), lines)\nasyncio.run(scene())`, mine(untilCode, ['            scheduler.cancel_running()\n', ''])) ] },
    { t: 'build', q: 'In the morning, Amara reads one page. Write `report(results)`, which **returns** the text.\n\nThe first line counts all four states, also those with 0: `4 done, 1 failed, 1 skipped, 0 cancelled`. Then comes one line for each result: the state, filled up to 10 characters, and the name. With more than one try, add ` (2 tries)`. If there is a reason, add it after a colon.', start: 'def report(results):\n    ', solution: reportCode, demo: 'print(report([\n    Result("ridge", State.DONE, tries=2),\n    Result("summit", State.FAILED, reason="TimeoutError()", tries=1),\n    Result("page", State.SKIPPED, reason="needs summit")]))', hint: '`Counter(result.state for result in results)` counts, and gives 0 for what is missing. `for state in State` goes through all states in order. `f"{result.state.value:<10}"` fills up with spaces.', done: 'The zeros stay on purpose. "0 failed" is a statement, and a missing word is only a question.', checks: [
      check('The first line counts everything', 'All four states in the order of `State`, also with 0: `2 done, 1 failed, 0 skipped, 0 cancelled`.', 'print(report([Result("a", State.DONE), Result("b", State.FAILED), Result("c", State.DONE)]).splitlines()[0])\nprint(report([]))', mine(reportCode, ['for state in State)]', 'for state in State if counts[state])]'])),
      check('Every job has its line', 'The state, filled up to 10 characters, then the name, in the order of the results.', 'print(report([Result("map", State.DONE, tries=1), Result("a", State.CANCELLED)]))', mine(reportCode, [':<10}', '} '])),
      check('Several tries are shown', 'With more than one try, add ` (2 tries)` after the name. With one or none, add nothing.', 'print(report([Result("a", State.DONE, tries=2), Result("b", State.DONE, tries=1), Result("c", State.SKIPPED)]))', mine(reportCode, ['result.tries > 1', 'result.tries > 2'])),
      check('The reason is shown', 'If there is a reason, add a colon, a space and the reason, after the tries.', 'print(report([Result("a", State.FAILED, reason="TimeoutError()", tries=3), Result("b", State.SKIPPED, reason="needs a")]))', mine(reportCode, ['        if result.reason:\n            line += f": {result.reason}"\n', ''])) ] },
    { t: 'build', given: helperCode, q: 'Prove it. Write the class `TestScheduler`. `Diary` makes jobs and writes down what they do, and `run_all(jobs, limit)` runs them and returns a dictionary of name to result.\n\nTest at least these six things: the limit is kept and used, a high priority goes first, a job waits for its needs, a failure skips only what needs it, a lost connection is tried again, and a slow job is stopped.', start: 'class TestScheduler(unittest.TestCase):\n    def setUp(self):\n        self.diary = Diary()\n\n    def test_never_more_than_the_limit(self):\n        jobs = [self.diary.job(name) for name in "abcde"]\n        ', solution: testCode, demo: 'print(run_tests(TestScheduler))', hint: '`self.diary.most` is the highest number of jobs at once, and `self.diary.lines` has lines such as `map starts` and `map ends`. For priorities, use `limit=1`. `self.diary.job("radar", seconds=60, timeout=0.05)` is a slow job, and `error=ConnectionError(), tries=3` a broken line.', done: 'We broke your scheduler in seven ways, and your tests noticed each one. The next person who changes it can sleep well.', checks: [
      check('Your tests pass on the right scheduler', 'Write at least one method whose name starts with `test_`, and make sure that all of them pass. Run the code to see which one fails.', caught(''), mine(testCode, ['["fetch"].tries, 3)', '["fetch"].tries, 4)'])),
      check('A broken limit is noticed', 'We ignored the limit, and then we ran only one job at a time. Compare `self.diary.most` with exactly the limit.', `${caught('Scheduler._start_jobs_real = Scheduler._start_jobs\ndef wide(self):\n    self.limit = 99\n    self._start_jobs_real()\nScheduler._start_jobs = wide')}\ndef narrow(self):\n    self.limit = 1\n    self._start_jobs_real()\nScheduler._start_jobs = narrow\nresult = unittest.TestResult()\nunittest.defaultTestLoader.loadTestsFromTestCase(TestScheduler).run(result)\nprint("caught" if result.failures or result.errors else "passed")`, mine(testCode, ['self.assertEqual(self.diary.most, 2)', 'self.assertLessEqual(self.diary.most, 2)'])),
      check('Ignored priorities are noticed', 'We set all priorities to 0. With `limit=1`, put an important job **behind** another one in the list, and look at the first line of the diary.', caught('from dataclasses import replace\nclass Plan(real_plan):\n    def __init__(self, jobs):\n        super().__init__([replace(j, priority=0) for j in jobs])'), mine(testCode, ['run_all([self.diary.job("archive"),\n                 self.diary.job("storm", priority=9)], limit=1)', 'run_all([self.diary.job("storm", priority=9),\n                 self.diary.job("archive")], limit=1)'])),
      check('Ignored needs are noticed', 'We started all jobs at once, without asking what they need. Compare the lines of the diary for a job and the one that it needs. Put the job that needs the other **first** in the list.', caught(hasty), mine(testCode, ['        self.assertEqual(self.diary.lines, [\n            "fetch starts", "fetch ends", "map starts", "map ends"])', '        self.assertEqual(len(self.diary.lines), 4)'])),
      check('Wrong states after a failure are noticed', 'We let jobs run although what they need had failed. Expect FAILED, SKIPPED for what needs it, and DONE for a job that has nothing to do with it.', caught('class Plan(real_plan):\n    def _look_for_ready(self):\n        while names := self._order.get_ready():\n            for name in names:\n                heapq.heappush(self._ready, (-self.jobs[name].priority, self.places[name], name))'), mine(testCode, ['"map": State.SKIPPED', '"map": results["map"].state'])),
      check('Missing retries are noticed', 'We gave every job only one try. Let a job fail with a ConnectionError and `tries=3`, and look at `tries` in its result.', caught('from dataclasses import replace\nasync def run_job(job, **options):\n    return await real_run(replace(job, tries=1), **options)'), mine(testCode, ['self.assertEqual(run_all([job])["fetch"].tries, 3)', 'self.assertIs(run_all([job])["fetch"].state, State.FAILED)'])),
      check('A missing timeout is noticed', 'We gave every job a very long time. Use a job with `seconds=60, timeout=0.05`, and expect a failed result with the reason `TimeoutError()`.', caught('from dataclasses import replace\nasync def run_job(job, **options):\n    return await real_run(replace(job, timeout=9999), **options)'), mine(testCode, ['        self.assertEqual(run_all([job])["radar"].reason, "TimeoutError()")', '        self.assertEqual(run_all([job])["radar"].name, "radar")'])) ] },
    { t: 'build', given: mainGiven, q: 'Put the night together. The jobs of Highfell are typed for you, together with `JsonLines` for the log and `on_ctrl_c(stop)`.\n\nWrite `night()`: make a `board` (an empty dictionary) and a Scheduler for `night_jobs(board)` with a limit of 3. Make the Event, pass it to `on_ctrl_c`, and use `run_until` with 5 seconds of grace. Print the report, and then `board["map"]`, or `There is no map tonight`.\n\nThen write `main()`: it logs as JSON lines to `scheduler.log`, and runs `night()`.', start: mainStart, solution: mainCode, demo: 'main()\nwith open("scheduler.log", encoding="utf-8") as lines:\n    for line in lines:\n        entry = json.loads(line)\n        print(entry["job"], entry["state"])', hint: 'In `night()`, `await run_until(scheduler, stop, grace=5)` gives the results. `board.get("map", "There is no map tonight")` covers both cases. In `main()`, only `asyncio.run(night())` is missing, inside the `try`.', done: 'Your scheduler is finished. Below, you can download it. Replace `night_jobs` with your own jobs, press Ctrl+C in the middle of the run, and watch it stop calmly.', checks: [
      check('The night has its report', 'Print `report(results)`. The first line should be `4 done, 1 failed, 1 skipped, 0 cancelled`.', `${readMain}print("\\n".join(out.getvalue().splitlines()[:7]))`, mine(mainCode, ['print(report(results))', 'print(results)'])),
      check('The map is on the board', 'Give the **same** `board` to `night_jobs`, and print `board["map"]` after the report.', `${readMain}print(out.getvalue().splitlines()[-1])`, mine(mainCode, ['night_jobs(board)', 'night_jobs({})'])),
      check('A night without a map is no error', 'The Ridge may fail for good, and then there is no map. Use `board.get("map", "There is no map tonight")`.', `def night_jobs(board):\n    async def nothing():\n        pass\n    return [Job("archive", nothing)]\n${readMain}print(out.getvalue())`, mine(mainCode, ['board.get("map", "There is no map tonight")', 'board["map"]'])),
      check('It can be stopped calmly', 'Pass the same Event to `on_ctrl_c` and to `run_until`, with a grace of 5 seconds. Use `run_until`, not `scheduler.run()`.', `def on_ctrl_c(stop):\n    asyncio.get_running_loop().call_later(1, stop.set)\ndef night_jobs(board):\n    return [Job("quick", lambda: asyncio.sleep(4)), Job("slow", lambda: asyncio.sleep(50)), Job("x", lambda: asyncio.sleep(2)), Job("late", lambda: asyncio.sleep(1), needs=("quick",))]\n${readMain}print(out.getvalue())`, mine(mainCode, ['await run_until(scheduler, stop, grace=5)', 'await scheduler.run()'])),
      check('The log has one line for each job', 'Use a `logging.FileHandler("scheduler.log")` with the formatter `JsonLines`, on the level INFO.', `import os\nif os.path.exists("scheduler.log"):\n    os.remove("scheduler.log")\n${readMain}with open("scheduler.log", encoding="utf-8") as f:\n    for line in f:\n        e = json.loads(line)\n        print(e["job"], e["state"], e["tries"], "time" in e)`, mine(mainCode, ['    log.setLevel(logging.INFO)\n', ''])) ] },
  ]) } ] }
