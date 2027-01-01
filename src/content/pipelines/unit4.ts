import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { mine, py } from './data.ts'

const epoch = '1970-01-01T00:00:00+00:00'
const since = py`import json
import chargeapi

def fetch_since(mark):
    params = {"updated_since": mark}
    sessions = []
    while True:
        answer = chargeapi.get("/sessions", params, key="demo-key-417")
        if answer.status != 200:
            raise RuntimeError(f"status {answer.status}")
        page = json.loads(answer.text)
        sessions += page["sessions"]
        if page["next"] is None:
            return sessions
        params = {**params, "cursor": page["next"]}
`

const state = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE state (name TEXT PRIMARY KEY, value TEXT)")
`

const marks = py`${state}
def get_mark(con):
    row = con.execute(
        "SELECT value FROM state WHERE name = 'mark'").fetchone()
    return row[0] if row else "${epoch}"

def set_mark(con, value):
    with con:
        con.execute("""INSERT INTO state VALUES ('mark', ?)
            ON CONFLICT (name) DO UPDATE SET value = excluded.value""",
                    (value,))

print(get_mark(con))
set_mark(con, "2026-03-28T20:00:55+00:00")
set_mark(con, "2026-03-29T19:30:06+00:00")
print(get_mark(con))`

const late = py`${since}
chargeapi.now = "2026-03-29T09:00:00+00:00"   # the run starts
mark = "${epoch}"
rows = fetch_since(mark)
finished = "2026-03-29T09:30:00+00:00"        # the run ends
mark = max((s["updated_at"] for s in rows), default=mark)

chargeapi.now = "2026-03-30T06:00:00+00:00"   # the next night
print([s["id"] for s in fetch_since(mark)])`

const nightly = py`${since}
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("""CREATE TABLE sessions
    (id TEXT PRIMARY KEY, kwh REAL, updated_at TEXT)""")
con.execute("CREATE TABLE state (name TEXT PRIMARY KEY, value TEXT)")
con.execute("INSERT INTO state VALUES ('mark', '${epoch}')")
con.commit()

def run(con):
    mark = con.execute("SELECT value FROM state").fetchone()[0]
    rows = fetch_since(mark)
    with con:
        for s in rows:
            con.execute("""INSERT INTO sessions VALUES (?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                kwh = excluded.kwh, updated_at = excluded.updated_at""",
                        (s["id"], s["kwh"], s["updated_at"]))
            mark = max(mark, s["updated_at"])
        con.execute("UPDATE state SET value = ?", (mark,))
    return len(rows)

chargeapi.now = "2026-03-29T00:00:00+00:00"
print(run(con))
chargeapi.now = "2026-03-30T06:00:00+00:00"
print(run(con))
print(run(con))
print(con.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])
print(con.execute(
    "SELECT kwh FROM sessions WHERE id = 'S-2044'").fetchone()[0])`

const overlap = py`from datetime import datetime, timedelta

def start_from(mark, minutes):
    moment = datetime.fromisoformat(mark)
    return (moment - timedelta(minutes=minutes)).isoformat()

print(start_from("2026-03-29T19:30:06+00:00", 10))
print(start_from("2026-03-29T00:05:00+00:00", 10))`

const between = py`from datetime import date, timedelta

def days_between(first, last):
    day = date.fromisoformat(first)
    days = []
    while day <= date.fromisoformat(last):
        days.append(day.isoformat())
        day += timedelta(days=1)
    return days

print(days_between("2026-03-27", "2026-03-29"))
print(days_between("2026-02-27", "2026-03-01"))`

const loaded = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE loads (day TEXT PRIMARY KEY, rows INTEGER)")
con.executemany("INSERT INTO loads VALUES (?, ?)",
                [("2026-03-27", 5), ("2026-03-29", 0)])

def missing(con, days):
    done = {row[0] for row in con.execute("SELECT day FROM loads")}
    return [day for day in days if day not in done]

print(missing(con, ["2026-03-26", "2026-03-27", "2026-03-28",
                    "2026-03-29"]))`

const jobs = py`def load_day(day):
    if day == "2026-03-28":
        raise RuntimeError("status 500")
    print("loaded", day)
`
const fill = py`${jobs}
def backfill(days):
    failed = []
    for day in days:
        try:
            load_day(day)
        except RuntimeError as error:
            failed.append((day, str(error)))
    return failed

print(backfill(["2026-03-27", "2026-03-28", "2026-03-29"]))`

const param = py`from datetime import date, timedelta

TODAY = date(2026, 3, 30)
loaded = []

def load_day(day):
    loaded.append(day.isoformat())

for day in [date(2026, 3, 27), date(2026, 3, 28)]:
    load_day(day)
print(loaded)`

const ready = py`def ready(needs, done):
    return sorted(step for step, before in needs.items()
                  if step not in done and all(b in done for b in before))

needs = {"fetch": [], "partner": [], "clean": ["fetch"],
         "load": ["clean", "partner"]}
print(ready(needs, set()))
print(ready(needs, {"fetch", "partner"}))
print(ready(needs, {"fetch", "partner", "clean"}))`

const arrows = py`from graphlib import TopologicalSorter

needs = {"load": ["transform"], "transform": ["extract"]}
print(list(TopologicalSorter(needs).static_order()))`

const runner = py`from graphlib import TopologicalSorter

def works():
    pass

def breaks():
    raise RuntimeError("no file")

def run(steps, needs):
    ok = set()
    for name in TopologicalSorter(needs).static_order():
        if not all(before in ok for before in needs[name]):
            print("skip", name)
            continue
        try:
            steps[name]()
        except RuntimeError:
            print("failed", name)
        else:
            ok.add(name)
            print("ok", name)

needs = {"fetch": [], "partner": [], "clean": ["fetch"],
         "load": ["clean", "partner"], "report": ["load"]}
steps = {"fetch": works, "partner": breaks, "clean": works,
         "load": works, "report": works}
run(steps, needs)`

const logged = py`import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s %(message)s")
log = logging.getLogger("amber")

def report(good, bad):
    log.info("loaded %s rows", len(good))
    if bad:
        log.warning("set aside %s rows", len(bad))

report([1, 2, 3], [])
report([1, 2], [3])`

const runs = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("""CREATE TABLE runs
    (day TEXT, step TEXT, status TEXT, rows INTEGER, message TEXT)""")
`
const record = py`${runs}
def run_step(con, day, step, work):
    try:
        rows = work()
    except Exception as error:
        with con:
            con.execute("INSERT INTO runs VALUES (?, ?, 'failed', 0, ?)",
                        (day, step, str(error)))
        raise
    with con:
        con.execute("INSERT INTO runs VALUES (?, ?, 'ok', ?, '')",
                    (day, step, rows))

def broken():
    raise ValueError("no price column")

run_step(con, "2026-03-29", "fetch", lambda: 4)
try:
    run_step(con, "2026-03-29", "load", broken)
except ValueError:
    print("stopped")
for row in con.execute("SELECT step, status, rows, message FROM runs"):
    print(row)`

const loud = py`import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s %(message)s")
log = logging.getLogger("amber")

def load():
    raise RuntimeError("disk is full")

def step(name, work):
    try:
        work()
    except RuntimeError as error:
        log.error("%s failed: %s", name, error)
        raise

try:
    step("load", load)
    log.info("report sent")
except RuntimeError:
    log.info("no report today")`

const history = py`${runs}con.executemany("INSERT INTO runs VALUES (?, ?, ?, 0, '')", [
    ("2026-03-28", "load", "ok"), ("2026-03-29", "fetch", "ok"),
    ("2026-03-29", "clean", "failed"), ("2026-03-29", "clean", "ok"),
    ("2026-03-29", "load", "failed")])
`
const done = py`${history}
def done_steps(con, day):
    rows = con.execute(
        "SELECT step FROM runs WHERE day = ? AND status = 'ok'", (day,))
    return {row[0] for row in rows}

print(sorted(done_steps(con, "2026-03-29")))
print(sorted(done_steps(con, "2026-03-30")))`

const resume = py`done = set()
disk_full = True

def fetch():
    print("  fetching")

def load():
    if disk_full:
        raise RuntimeError("disk is full")
    print("  loading")

def run_day(steps):
    for name, work in steps:
        if name in done:
            print("skip", name)
            continue
        try:
            work()
        except RuntimeError as error:
            print("failed", name, error)
            return False
        done.add(name)
    return True

steps = [("fetch", fetch), ("load", load)]
print(run_day(steps))
disk_full = False
print(run_day(steps))`

const early = py`done = set()
tries = []

def load():
    tries.append("load")
    if len(tries) == 1:
        raise RuntimeError("disk is full")

def run_step(name, work):
    if name in done:
        return "skipped"
    work()
    done.add(name)
    return "ran"

for run in [1, 2, 3]:
    try:
        print(run, run_step("load", load))
    except RuntimeError as error:
        print(run, error)`

export const unit4: Unit = { title: 'New days, old days and failures', lessons: [
  { id: 'pipelines-14', title: 'Only what is new', summary: 'Remember how far you got', steps: [
    read('Not everything, every night', 'A **full load** fetches all data again. That is the right start, but after a year it takes hours.\n\nAn **incremental load** asks only for what changed since last time. Our API takes `updated_since`: a time. It answers with sessions that were added or corrected after it.', py`${since}
chargeapi.now = "2026-03-30T06:00:00+00:00"
new = fetch_since("2026-03-29T00:00:00+00:00")
print([s["id"] for s in new])`),
    read('The watermark', 'The time up to which you have all data is called the **watermark** or high-water mark. Your pipeline must remember it between two runs, so store it in the database.\n\nA small table of names and values is enough. The first run finds nothing there, and starts at a time long ago.\n\nTimes written the same way, all in UTC, compare correctly as text.', py`print("2026-03-29T19:30:06+00:00" > "2026-03-28T20:00:55+00:00")
print(max("1970-01-01T00:00:00+00:00", "2026-03-27T07:31:04+00:00"))`),
    write(`Write \`get_mark(con)\` and \`set_mark(con, value)\`. The mark is the row with the name \`mark\` in \`state\`.\n\nWithout that row, \`get_mark\` returns \`${epoch}\`. \`set_mark\` inserts or updates, and commits.`, { start: mine(marks, [py`def get_mark(con):
    row = con.execute(
        "SELECT value FROM state WHERE name = 'mark'").fetchone()
    return row[0] if row else "${epoch}"

def set_mark(con, value):
    with con:
        con.execute("""INSERT INTO state VALUES ('mark', ?)
            ON CONFLICT (name) DO UPDATE SET value = excluded.value""",
                    (value,))`, py`def get_mark(con):
    

def set_mark(con, value):
    `]), solution: marks, hint: '`fetchone()` gives None when there is no row. For `set_mark`, use the upsert of lesson 12 inside `with con:`.', done: 'This table is the memory of your pipeline. Delete it, and the next run is a full load again.', probe: { code: 'set_mark(con, "x")\ncon.rollback()\nprint(get_mark(con), con.execute("SELECT COUNT(*) FROM state").fetchone()[0])', why: 'We set a third mark and rolled back. It must be committed, and the table must hold one row.' }, mistakes: [
      [/^(?![\s\S]*(ON CONFLICT|OR REPLACE|UPDATE|DELETE))/i, 'A second `INSERT` with the same name is refused by the primary key. Use an upsert.', mine(marks, ['\n            ON CONFLICT (name) DO UPDATE SET value = excluded.value', ''])] ] }),
    read('Take the mark from the data', 'What is the new watermark? It is tempting to use the clock at the end of the run. But a change that arrives **while** you run is then older than your mark, and no run ever asks for it again.\n\nUse the largest `updated_at` among the rows that you received. With no rows, keep the old mark.', py`rows = [{"updated_at": "2026-03-29T01:15:30+00:00"},
        {"updated_at": "2026-03-28T20:00:55+00:00"}]
mark = "1970-01-01T00:00:00+00:00"
print(max((r["updated_at"] for r in rows), default=mark))
print(max((r["updated_at"] for r in []), default=mark))`),
    fix('A station corrected S-2044 while last night\'s run was working, and the correction never arrived. Change one line, so that the mark comes from the data.', { start: mine(late, ['mark = max((s["updated_at"] for s in rows), default=mark)', 'mark = finished']), solution: late, hint: 'Take the largest `s["updated_at"]` of `rows`, with `default=mark`.', done: 'The correction of 09:12 is there now. This bug loses a few rows on busy days only, so it can live for years.', must: [{ has: /max|sorted/, why: 'The list is right for this night. Work the mark out from the rows.' }], mistakes: [
      [/mark = chargeapi\.now/, 'That is still a clock, here the one of the server, and it has already moved on. Use the rows that you received.', mine(late, ['mark = max((s["updated_at"] for s in rows), default=mark)', 'chargeapi.now = "2026-03-30T06:00:00+00:00"\nmark = chargeapi.now'])],
      [/min\(/, '`min` gives the oldest time, so you fetch almost everything again each night. You need the newest.', mine(late, ['max((s["updated_at"]', 'min((s["updated_at"]'])] ] }),
    write('Put it together. Write `run(con)`: read the mark, fetch since then, and in **one** transaction upsert the rows and store the new mark. Return the number of rows that came. A known id gets its new `kwh`.', { start: mine(nightly, [py`    mark = con.execute("SELECT value FROM state").fetchone()[0]
    rows = fetch_since(mark)
    with con:
        for s in rows:
            con.execute("""INSERT INTO sessions VALUES (?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                kwh = excluded.kwh, updated_at = excluded.updated_at""",
                        (s["id"], s["kwh"], s["updated_at"]))
            mark = max(mark, s["updated_at"])
        con.execute("UPDATE state SET value = ?", (mark,))
    return len(rows)`, '    ']), solution: nightly, hint: 'Read the mark first. Inside `with con:`, upsert each row, keep the largest `updated_at` with `max`, and at the end `UPDATE state SET value = ?`.', done: '9 rows, then 5, then none. 13 sessions in the table, and S-2044 with its corrected 35 kWh. Data and mark are saved together, so a crash can never move the mark past data that was not saved.', probe: { code: 'print(con.execute("SELECT value FROM state").fetchone()[0])\nprint(con.execute("SELECT kwh FROM sessions WHERE id = \'S-2044\'").fetchone()[0])', why: 'We looked at the stored mark and at the corrected session. The mark is the newest `updated_at`, and a known id must get its new values.' }, mistakes: [
      [/OR IGNORE|DO NOTHING/i, 'A corrected session arrives with a known id and is dropped. Update it.', mine(nightly, [py`DO UPDATE SET
                kwh = excluded.kwh, updated_at = excluded.updated_at`, 'DO NOTHING'])],
      [/^(?![\s\S]*UPDATE state)/, 'The mark is never stored, so each run fetches everything again.', mine(nightly, ['        con.execute("UPDATE state SET value = ?", (mark,))\n', ''])] ] }),
    read('Ask a little further back', 'A slow station can deliver a row late, with an `updated_at` that is a bit older than your mark. A strict "later than the mark" never finds it.\n\nSo many pipelines start a few minutes **before** the mark, and receive some rows twice. That is harmless, because your load is idempotent.', py`from datetime import datetime, timedelta

mark = datetime.fromisoformat("2026-03-29T19:30:06+00:00")
print((mark - timedelta(hours=1)).isoformat())`),
    write('Write `start_from(mark, minutes)`. It returns the time that many minutes before the mark, as text in the same form.', { start: py`from datetime import datetime, timedelta

def start_from(mark, minutes):
    

print(start_from("2026-03-29T19:30:06+00:00", 10))
print(start_from("2026-03-29T00:05:00+00:00", 10))`, solution: overlap, hint: '`fromisoformat`, take away a `timedelta(minutes=minutes)`, and return `.isoformat()`.', done: 'Because you calculate with a datetime, the step back over midnight is right without extra work.', probe: { code: 'print(start_from("2026-01-01T00:00:00+00:00", 90))', why: 'We went back 90 minutes over New Year. Calculate with datetimes, not with the text.' }, mistakes: [
      [/timedelta\(\s*minutes\s*\)|timedelta\(\s*seconds/, '`timedelta(minutes)` without a name counts days, and `seconds` is another unit. Write `timedelta(minutes=minutes)`.', mine(overlap, ['timedelta(minutes=minutes)', 'timedelta(minutes)'])] ] }) ] },

  { id: 'pipelines-15', title: 'Fill the gaps', summary: 'Backfill days that were missed', steps: [
    read('Days that never ran', 'The server was off for a weekend, or a new column must be filled for last month. Running a pipeline for days in the past is called a **backfill**.\n\nIt works when the job takes its day as a **parameter** and replaces that day\'s data. Then a backfill is a loop over days.', py`from datetime import date, timedelta

day = date(2026, 3, 28)
print((day + timedelta(days=1)).isoformat())
print(date.fromisoformat("2026-03-01") - day)`),
    write('Write `days_between(first, last)`. Both are texts such as `2026-03-27`. It returns every day from the first to the last, **both included**.', { start: py`from datetime import date, timedelta

def days_between(first, last):
    

print(days_between("2026-03-27", "2026-03-29"))
print(days_between("2026-02-27", "2026-03-01"))`, solution: between, hint: 'Make dates with `date.fromisoformat`. While the day is not after the last one, add its `isoformat()` and go one day further.', done: 'Dates know how long each month is, and which years have 29 February.', probe: { code: 'print(days_between("2028-02-28", "2028-03-01"), days_between("2026-05-05", "2026-05-05"), days_between("2026-05-06", "2026-05-05"))', why: 'We tried a leap year, a single day, and a last day before the first, which gives an empty list.' }, mistakes: [
      [/<\s*date\.fromisoformat\(last\)|while\s+day\s*<\s*last\b|range\([^)]*\.days\s*\)/, 'The last day is missing. It belongs to the list too, so compare with `<=`.', mine(between, ['while day <= date', 'while day < date'])] ] }),
    fix('This backfill runs twice and loads **yesterday** both times. The job must load the day that it is given. The output should list 27 and 28 March.', { start: mine(param, ['    loaded.append(day.isoformat())', '    yesterday = TODAY - timedelta(days=1)\n    loaded.append(yesterday.isoformat())']), solution: param, hint: 'The parameter `day` is there, and nobody uses it.', done: 'Only the scheduler knows what "yesterday" is. The job itself gets a day, so you can run it for any day.', must: [{ has: /day\.isoformat|str\(day\)|\{day/, why: 'The output is right for these two days. Use the parameter `day`.' }], mistakes: [
      [/day - timedelta/, 'Now the job loads the day before the one that you ask for. Load exactly `day`.', mine(param, ['day.isoformat()', '(day - timedelta(days=1)).isoformat()'])] ] }),
    read('Which days are missing?', 'Do not guess from the data. A day without a single session can be a real day, for example when a station was closed.\n\nKeep a table that says which days were **loaded**, with the number of rows. A day with 0 rows is then done. A day without a line is missing.', py`loads = {"2026-03-27": 5, "2026-03-29": 0}
print("2026-03-29" in loads, "2026-03-28" in loads)`),
    write('Write `missing(con, days)`. It returns the days from the list that have no line in the table `loads`, in the same order.', { start: mine(loaded, [py`    done = {row[0] for row in con.execute("SELECT day FROM loads")}
    return [day for day in days if day not in done]`, '    ']), solution: loaded, hint: 'Collect the days of `loads` into a set. Then keep the days that are not in it.', done: '29 March has 0 rows and is still done. The backfill does not ask for it every night again.', probe: { code: 'con.execute("INSERT INTO loads VALUES (\'2026-03-26\', 3)")\nprint(missing(con, ["2026-03-29", "2026-03-28", "2026-03-26"]))', why: 'We added a loaded day and asked in another order. Read the table each time, and keep the order of `days`.' }, mistakes: [
      [/rows\s*>\s*0/, 'This counts a day with 0 rows as missing. It was loaded, and there was nothing to load.', mine(loaded, ['SELECT day FROM loads', 'SELECT day FROM loads WHERE rows > 0'])] ] }),
    write('One bad day must not stop the others. Write `backfill(days)`. It calls `load_day` for each day. A day that raises a RuntimeError is noted, and the loop goes on. It returns a list of tuples of day and message.', { start: mine(fill, [py`    failed = []
    for day in days:
        try:
            load_day(day)
        except RuntimeError as error:
            failed.append((day, str(error)))
    return failed`, '    ']), solution: fill, hint: 'A `try` inside the loop. In the `except`, append `(day, str(error))`.', done: 'At the end you know exactly which days to repeat. Days are independent of each other, so going on is safe here.', probe: { code: 'print(backfill([]), backfill(["2026-03-28", "2026-03-28"]))', why: 'We tried no days, and the bad day twice. Start with an empty list inside the function.' }, mistakes: [
      [/try:\s*\n\s+for\b/, 'The `try` stands around the loop, so 29 March is never loaded. Put it inside the loop.', mine(fill, [py`    for day in days:
        try:
            load_day(day)
        except RuntimeError as error:
            failed.append((day, str(error)))`, py`    try:
        for day in days:
            load_day(day)
    except RuntimeError as error:
        failed.append((day, str(error)))`])] ] }),
    ask('You backfill 90 days from an API that answers 429 when it gets too many calls. What is a good plan?', [
      ['One day after the other, with the usual waits, and a note of the days that worked', 'Right. It takes longer, but it does not trouble the source, and after a stop you go on with the missing days.'],
      ['All 90 days at the same moment', 'Most calls would get 429, and the nightly run of that moment would suffer too.'],
      ['One request for all data, then delete everything and load it', 'If it stops halfway, you have neither the old data nor the new. And many APIs do not give 90 days at once.'] ]) ] },

  { id: 'pipelines-16', title: 'Steps that depend on each other', summary: 'Find the order, skip what cannot run', steps: [
    read('A list of needs', 'Your pipeline has several steps. Loading needs clean data, and cleaning needs fetched data. The partner file needs nothing.\n\nWrite that down as data: for each step, the steps that must be **done before** it. A step is ready when all of those are done.', py`needs = {"fetch": [], "clean": ["fetch"], "load": ["clean"]}
done = {"fetch"}
for step, before in needs.items():
    print(step, all(b in done for b in before))`),
    write('Write `ready(needs, done)`. It returns the names of all steps that are not done yet and whose needs are all done, from A to Z.', { start: mine(ready, [py`    return sorted(step for step, before in needs.items()
                  if step not in done and all(b in done for b in before))`, '    ']), solution: ready, hint: 'Go through `needs.items()`. Two conditions: `step not in done`, and `all(... in done ...)`. Put `sorted(...)` around it.', done: 'Two steps that are ready at the same time do not depend on each other. Big tools run them side by side.', probe: { code: 'print(ready({"b": [], "a": []}, set()), ready({"a": []}, {"a"}))', why: 'We tried two free steps, and a step that is done already. Sort the names, and leave out what is done.' }, mistakes: [
      [/any\(/, '`any` is satisfied with one of the needs. Loading would start when only the partner file is there. All of them must be done.', mine(ready, ['all(b in done', 'any(b in done'])],
      [/^(?![\s\S]*not in done)/, 'Steps that are done already show up again. Add `step not in done`.', mine(ready, ['step not in done and ', ''])] ] }),
    read('Let Python find the order', 'The module `graphlib` has a `TopologicalSorter`. You give it the dictionary of needs, and `static_order()` gives an order in which every step comes after its needs.\n\nWhen two steps need each other, no order exists, and it raises a `CycleError`.', py`from graphlib import TopologicalSorter, CycleError

needs = {"report": ["load"], "load": ["fetch"], "fetch": []}
print(list(TopologicalSorter(needs).static_order()))

try:
    list(TopologicalSorter({"a": ["b"], "b": ["a"]}).static_order())
except CycleError:
    print("They wait for each other")`),
    fix('This should print `[\'extract\', \'transform\', \'load\']`, but the order is backwards. Somebody wrote what comes **after** each step. A `TopologicalSorter` wants what comes **before**.', { start: mine(arrows, ['{"load": ["transform"], "transform": ["extract"]}', '{"extract": ["transform"], "transform": ["load"]}']), solution: arrows, hint: '`"load": ["transform"]` means that load needs transform.', done: 'Read each line as "this needs that". Then the order comes out right, however you sort the lines.', must: [{ has: /TopologicalSorter/, why: 'Keep the sorter, and repair the dictionary.' }], mistakes: [
      [/sorted\(/, '`sorted` puts the names from A to Z, and that is not an order of work. Let `static_order()` give the order, from a repaired dictionary.', mine(arrows, ['list(TopologicalSorter(needs).static_order())', 'sorted(TopologicalSorter(needs).static_order())'])] ] }),
    says('`partner` fails tonight. Which steps can still run?\n\nWhat does this print?', py`needs = {"fetch": [], "partner": [], "clean": ["fetch"],
         "load": ["clean", "partner"]}
ok = {"fetch"}
print([s for s in ["clean", "load"] if all(b in ok for b in needs[s])])`, [
      ["['clean']", 'Right. Cleaning needs only the fetched data. Loading also needs the partner file, so it has to wait.'],
      ["['clean', 'load']", 'Load needs `clean` and `partner`, and neither is in `ok` yet.'],
      ['[]', 'Clean needs only `fetch`, and that is done.'] ]),
    write('Write `run(steps, needs)`. Go through the steps in the order of a `TopologicalSorter`.\n\nWhen a need of a step did not succeed, print `skip name`. Otherwise call `steps[name]()`. Print `failed name` after a RuntimeError, and `ok name` after success.', { start: mine(runner, [py`    ok = set()
    for name in TopologicalSorter(needs).static_order():
        if not all(before in ok for before in needs[name]):
            print("skip", name)
            continue
        try:
            steps[name]()
        except RuntimeError:
            print("failed", name)
        else:
            ok.add(name)
            print("ok", name)`, '    ']), solution: runner, hint: 'Keep a set `ok` of steps that succeeded. Add a name only after its function came back without an error.', done: 'One step failed, the ones that need it were skipped, and the rest ran. This is the heart of every pipeline tool.', probe: { code: 'run({"a": breaks, "b": works, "c": works}, {"c": ["b"], "b": ["a"], "a": []})', why: 'We made the first step of a chain fail. Both steps after it must be skipped. A skipped step did not succeed either.' }, mistakes: [
      [/ok\.add\(name\)\s*\n\s+try:/, 'The step is marked as a success before it ran, so the steps after it run even when it fails. Add the name after the call.', mine(runner, [py`        try:
            steps[name]()`, py`        ok.add(name)
        try:
            steps[name]()`])] ] }) ] },

  { id: 'pipelines-17', title: 'Write it down', summary: 'Logs and a table of runs', steps: [
    read('Nobody watches at night', 'A pipeline runs while you sleep. In the morning, its **log** is all that you know about the night.\n\n`logging` writes lines with a level: `info` for normal news, `warning` for something to look at, `error` for a failure. By default, only warnings and errors appear. `basicConfig` changes that.', py`import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                    format="%(levelname)s %(message)s")
log = logging.getLogger("amber")
log.info("fetched %s sessions", 13)
log.warning("%s has no price", "S-2052")`),
    says('Nothing was set up. What does this print?', py`import logging
import sys

logging.basicConfig(stream=sys.stdout, format="%(levelname)s %(message)s")
log = logging.getLogger("amber")
log.info("night run started")
log.error("no file from Gridley")`, [
      ['ERROR no file from Gridley', 'Right. The level is WARNING unless you set it, so `info` lines are dropped without a word. Set `level=logging.INFO`.'],
      ['INFO night run started, ERROR no file from Gridley', 'That needs `level=logging.INFO` in `basicConfig`. The default level is higher.'],
      ['night run started', 'The format puts the level in front, and the info line is below the default level.'] ]),
    write('The logging is set up. Write `report(good, bad)`. It logs `loaded 3 rows` as info. When there are bad rows, it also logs `set aside 1 rows` as a warning.', { start: mine(logged, [py`    log.info("loaded %s rows", len(good))
    if bad:
        log.warning("set aside %s rows", len(bad))`, '    ']), solution: logged, hint: '`log.info("loaded %s rows", len(good))`, and an `if bad:` before the warning.', done: 'Log the numbers of every run. "loaded 0 rows" seen in the log is often the first sign of trouble.', must: [{ has: /log\./, why: 'The lines look right, but write them with `log`, so that they get their level and can go to a file.' }], mistakes: [
      [/log\.info\([^\n]*set aside/, 'Rows that were set aside need somebody to look at them. Log them with `log.warning`.', mine(logged, ['log.warning(', 'log.info('])] ] }),
    read('A table of runs', 'A log is good for reading. Questions such as "did last night work?" need data.\n\nSo keep a **run table**: one line for each step of each run, with the day, the status, the number of rows and the error message. A **run** is one pass through the pipeline.', py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE runs (day TEXT, step TEXT, status TEXT)")
con.execute("INSERT INTO runs VALUES ('2026-03-29', 'load', 'failed')")
print(con.execute(
    "SELECT step FROM runs WHERE status = 'failed'").fetchall())`),
    write('Write `run_step(con, day, step, work)`. It calls `work()`, which returns a number of rows.\n\nOn success, save a line with `ok`, the number and an empty message. On any Exception, save `failed`, 0 and the text of the error, and **raise it again**. Commit both.', { start: mine(record, [py`    try:
        rows = work()
    except Exception as error:
        with con:
            con.execute("INSERT INTO runs VALUES (?, ?, 'failed', 0, ?)",
                        (day, step, str(error)))
        raise
    with con:
        con.execute("INSERT INTO runs VALUES (?, ?, 'ok', ?, '')",
                    (day, step, rows))`, '    ']), solution: record, hint: '`try` the call. In the `except`, insert inside `with con:` and then write `raise` on its own line. The success line comes after.', done: 'One function records every step in the same way, so no step can forget it.', probe: { code: 'run_step(con, "d", "x", lambda: 0)\ncon.rollback()\nprint(con.execute("SELECT * FROM runs WHERE day = \'d\'").fetchall())', why: 'We ran one more step and rolled back. The line must be committed, with the day, the step and its number.' }, mistakes: [
      [/^(?![\s\S]*raise\s*\n\s+with con)(?![\s\S]*raise\s*\n\s*with)(?![\s\S]*\n\s+raise\b[\s\S]*def broken)/, 'The error is recorded and then swallowed, so the pipeline goes on as if all were fine. Write `raise` at the end of the `except`.', mine(record, ['        raise\n    with con:', '        return\n    with con:'])] ] }),
    fix('The load fails, and the program still logs `report sent`. The `except` block logs the error and keeps it. Make it pass the error on.', { start: mine(loud, ['        raise\n', '']), solution: loud, hint: 'One word at the end of the `except` block.', done: 'Log and raise. The message says where it happened, and the caller still knows that it happened.', mistakes: [
      [/return\s+False|return\s+None/, 'A return value is easy to ignore, and here nobody looks at it. Raise the error again with `raise`.', mine(loud, ['        raise\n', '        return False\n'])] ] }),
    ask('Which line does **not** belong in a log?', [
      ['The API key that was used for the request', 'Right. Logs are copied, mailed and kept for a long time. Never write keys, passwords or card numbers into them.'],
      ['The number of rows that were loaded', 'That is one of the most useful lines of all.'],
      ['The id of a row that was set aside', 'With the id, somebody can find the row and repair it.'] ]) ] },

  { id: 'pipelines-18', title: 'Go on where it stopped', summary: 'Resume after a failed step', steps: [
    read('Do not start from the beginning', 'Fetching took 40 minutes, then loading failed because the disk was full. After you free space, the run should **resume**: skip the steps that succeeded, and start at the one that failed.\n\nThe run table already knows which those are.', py`runs = [("fetch", "ok"), ("clean", "ok"), ("load", "failed")]
print([step for step, status in runs if status == "ok"])`),
    write('Write `done_steps(con, day)`. It returns the set of steps that have a line with the status `ok` for that day.', { start: mine(done, [py`    rows = con.execute(
        "SELECT step FROM runs WHERE day = ? AND status = 'ok'", (day,))
    return {row[0] for row in rows}`, '    ']), solution: done, hint: 'Select `step` with `WHERE day = ? AND status = \'ok\'`, and collect `row[0]` in a set.', done: '`clean` failed once and worked later, so it is done. `load` is not.', probe: { code: 'con.execute("INSERT INTO runs VALUES (\'2026-03-30\', \'fetch\', \'ok\', 0, \'\')")\nprint(done_steps(con, "2026-03-30"), sorted(done_steps(con, "2026-03-28")))', why: 'We asked about other days. Only lines of the given day count.' }, mistakes: [
      [/^(?![\s\S]*day\s*=)/, 'The lines of all days are mixed, so yesterday\'s success would skip today\'s work. Filter by the day.', mine(done, ["WHERE day = ? AND status = 'ok'\", (day,))", "WHERE status = 'ok'\")"])] ] }),
    write('Write `run_day(steps)` for a list of `(name, work)`. For a name in `done`, print `skip name`. Otherwise call `work()`, and add the name to `done`.\n\nAfter a RuntimeError, print `failed name message` and return False at once. At the end, return True.', { start: mine(resume, [py`    for name, work in steps:
        if name in done:
            print("skip", name)
            continue
        try:
            work()
        except RuntimeError as error:
            print("failed", name, error)
            return False
        done.add(name)
    return True`, '    ']), solution: resume, hint: 'A loop with three parts: skip, try, and remember. `return False` stands in the `except`, `return True` after the loop.', done: 'The second run did not fetch again. It began at the load, which is what failed.', probe: { code: 'done.clear()\ndisk_full = True\nprint(run_day([("load", load), ("fetch", fetch)]), sorted(done))', why: 'We put the failing step first. The run must stop there, and the step after it must not run.' }, mistakes: [
      [/failed[^\n]*\n\s+continue/, 'The run goes on after a failed step, and later steps work with missing data. Return False there.', mine(resume, ['            return False\n', '            continue\n'])] ] }),
    fix('This marks the step as done **before** the work. After a failure, the next run skips it, and the data never arrives. Fix `run_step`.', { start: mine(early, [py`    work()
    done.add(name)`, py`    done.add(name)
    work()`]), solution: early, hint: 'Change the order of two lines.', done: 'Write "done" only when it is done. A mark that comes too early loses data without any error.', mistakes: [
      [/except[\s\S]*done\.discard|except[\s\S]*done\.remove/, 'Removing the mark after an error helps only when Python is still running. A power cut gives no chance to do that. Mark after the work.', mine(early, [py`    work()
    done.add(name)`, py`    done.add(name)
    try:
        work()
    except RuntimeError:
        done.discard(name)`])] ] }),
    ask('The load finished, and the power failed before the line `ok` was written. What happens at the next run?', [
      ['The load runs again, so it must be idempotent', 'Right. There is always a small gap between doing and noting. Idempotent steps make that gap harmless. When both are in one database, one transaction closes it.'],
      ['The run table notices that the rows are there', 'The run table holds only what your program wrote into it.'],
      ['The step is skipped', 'Without the line `ok`, nothing says that it is done.'] ]),
    ask('`fetch` keeps the sessions in a Python list, and `load` reads that list. The run is resumed after `load` failed. What goes wrong?', [
      ['`fetch` is skipped, so the list is empty', 'Right. The memory of the old program is gone. A step must leave its result on disk, as a file or a table, for the next step to read.'],
      ['Nothing, Python remembers the list', 'Every start of a program begins with empty memory.'],
      ['`load` stops with an error at once', 'If the list is created empty at the start, there is no error. The load saves nothing and looks successful.'] ]) ] },
] }
