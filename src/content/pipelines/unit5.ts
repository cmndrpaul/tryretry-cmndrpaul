import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { mine, py } from './data.ts'

const fits = py`def fits(field, value):
    if field == "*":
        return True
    if field.startswith("*/"):
        return value % int(field[2:]) == 0
    return value == int(field)

print(fits("*", 7), fits("30", 30), fits("30", 31))
print(fits("*/15", 45), fits("*/15", 50))`

const due = py`from datetime import datetime

def fits(field, value):
    if field == "*":
        return True
    if field.startswith("*/"):
        return value % int(field[2:]) == 0
    return value == int(field)

def is_due(line, moment):
    minute, hour, day, month, weekday = line.split()
    return (fits(minute, moment.minute) and fits(hour, moment.hour)
            and fits(day, moment.day) and fits(month, moment.month)
            and fits(weekday, moment.isoweekday() % 7))

sunday = datetime(2026, 3, 29, 2, 30)
print(is_due("30 2 * * *", sunday), is_due("30 3 * * *", sunday))
print(is_due("30 2 * * 0", sunday), is_due("30 2 * * 1", sunday))`

const lock = py`from pathlib import Path

def locked(path, job):
    try:
        with open(path, "x") as f:
            f.write("running")
    except FileExistsError:
        return False
    try:
        job()
    finally:
        Path(path).unlink()
    return True

def night():
    print("working")
    print("second start:", locked("amber.lock", night))

def broken():
    raise ValueError("no data")

print(locked("amber.lock", night))
try:
    locked("amber.lock", broken)
except ValueError as error:
    print("error:", error)
print("lock left:", Path("amber.lock").exists())`

const table = py`import sqlite3
from datetime import datetime

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE sessions (id TEXT, updated_at TEXT)")
con.execute("CREATE TABLE rejects (id TEXT, reason TEXT)")
NOW = datetime.fromisoformat("2026-03-30T06:00:00+00:00")
`
const rows = py`con.executemany("INSERT INTO sessions VALUES (?, ?)", [
    ("S-2052", "2026-03-29T13:00:41+00:00"),
    ("S-2053", "2026-03-29T19:30:06+00:00")])
`

const age = py`${table}
def age_hours(con, now):
    newest = con.execute(
        "SELECT MAX(updated_at) FROM sessions").fetchone()[0]
    if newest is None:
        return None
    seconds = (now - datetime.fromisoformat(newest)).total_seconds()
    return int(seconds // 3600)

print(age_hours(con, NOW))
${rows}print(age_hours(con, NOW))
print(age_hours(con, datetime.fromisoformat("2026-04-01T06:00:00+00:00")))`

const health = py`${table}
def health(con, now):
    problems = []
    newest = con.execute(
        "SELECT MAX(updated_at) FROM sessions").fetchone()[0]
    if newest is None:
        problems.append("no sessions at all")
    else:
        age = now - datetime.fromisoformat(newest)
        if age.total_seconds() > 24 * 3600:
            problems.append("the data is old")
    bad = con.execute("SELECT COUNT(*) FROM rejects").fetchone()[0]
    if bad:
        problems.append(f"{bad} rows in rejects")
    return problems

print(health(con, NOW))
con.execute("INSERT INTO rejects VALUES ('S-2048', 'unknown station')")
print(health(con, NOW))
${rows}print(health(con, NOW))
print(health(con, datetime.fromisoformat("2026-04-02T06:00:00+00:00")))`

const usual = py`def unusual(today, history):
    average = sum(history) / len(history)
    return today < average / 2 or today > average * 2

history = [120, 135, 110, 128, 132]
print([unusual(n, history) for n in [118, 0, 40, 260, 63]])
print(unusual(50, [100]), unusual(200, [100]))`

const quiet = py`def fetch():
    return []  # the source sends nothing tonight

def run():
    rows = fetch()
    if not rows:
        print("ALERT: 0 rows")
        return False
    print("loaded", len(rows))
    return True

try:
    run()
except Exception as error:
    print("ALERT:", error)`

const settings = py`def settings(env):
    if not env.get("AMBERWAY_KEY"):
        raise RuntimeError("AMBERWAY_KEY is not set")
    return {"key": env["AMBERWAY_KEY"],
            "db": env.get("AMBERWAY_DB", "amber.db"),
            "tries": int(env.get("AMBERWAY_TRIES", "4"))}

print(settings({"AMBERWAY_KEY": "k-1"}))
print(settings({"AMBERWAY_KEY": "k-2", "AMBERWAY_TRIES": "2"}))
try:
    settings({})
except RuntimeError as error:
    print(error)`

const mask = py`def mask(text, key):
    return text.replace(key, "***")

error = "401 for /sessions?key=k-93f1 with header Bearer k-93f1"
print(mask(error, "k-93f1"))`

const fake = py`import sqlite3

def run(fetch, con):
    rows = fetch()
    with con:
        con.executemany("INSERT OR REPLACE INTO s VALUES (?, ?)", rows)
    return len(rows)

def fake_fetch():
    return [("S-1", 100), ("S-2", 200)]

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE s (id TEXT PRIMARY KEY, wh INTEGER)")
print(run(fake_fetch, con), run(fake_fetch, con))
print(run(lambda: [("S-3", 300)], con))
print(con.execute("SELECT * FROM s ORDER BY id").fetchall())`

const loads = py`import sqlite3

def good_load(con, rows):
    con.executemany("INSERT OR REPLACE INTO s VALUES (?, ?)", rows)

def doubling_load(con, rows):
    con.executemany("INSERT INTO s VALUES (?, ?)",
                    [(f"{id}+{n}", wh) for n, (id, wh) in
                     enumerate(rows, con.total_changes)])

def lossy_load(con, rows):
    pass
`
const tests = py`${loads}
def test_twice(load):
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE s (id TEXT PRIMARY KEY, wh INTEGER)")
    load(con, [("S-1", 100)])
    load(con, [("S-1", 100)])
    assert con.execute("SELECT COUNT(*) FROM s").fetchone()[0] == 1

for load in [good_load, doubling_load, lossy_load]:
    try:
        test_twice(load)
        print("passed")
    except AssertionError:
        print("failed")`

const isolated = py`import sqlite3

def test_insert():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE IF NOT EXISTS s (id TEXT)")
    con.execute("INSERT INTO s VALUES ('S-1')")
    con.commit()
    assert con.execute("SELECT COUNT(*) FROM s").fetchone()[0] == 1

for run in [1, 2]:
    try:
        test_insert()
        print("passed")
    except AssertionError:
        print("failed")`

const tick = py`def tasks_to_run(needs, status):
    return sorted(task for task, before in needs.items()
                  if task not in status
                  and all(status.get(b) == "ok" for b in before))

needs = {"fetch": [], "clean": ["fetch"], "load": ["clean"], "mail": []}
print(tasks_to_run(needs, {}))
print(tasks_to_run(needs, {"fetch": "ok", "mail": "ok"}))
print(tasks_to_run(needs, {"fetch": "failed", "mail": "ok"}))`

const retried = py`def with_retries(task, retries):
    for attempt in range(retries):
        try:
            return task()
        except RuntimeError:
            print("try", attempt + 1, "failed")
    return task()

calls = []
def flaky():
    calls.append(1)
    if len(calls) < 3:
        raise RuntimeError("busy")
    return "done"

print(with_retries(flaky, 3))
calls.clear()
try:
    with_retries(flaky, 1)
except RuntimeError as error:
    print("gave up:", error)`

const passed = py`import json
from pathlib import Path

def extract():
    path = Path("sessions.json")
    path.write_text(json.dumps([18400, 24750]), encoding="utf-8")
    return str(path)

def load(path):
    rows = json.loads(Path(path).read_text(encoding="utf-8"))
    print("loaded", len(rows), "rows")

# a tool may run each task in a program of its own
path = extract()
load(path)`

const dag = `from airflow.sdk import dag, task
from datetime import datetime

@dag(schedule="30 2 * * *", start_date=datetime(2026, 3, 1),
     catchup=False)
def amberway():
    @task(retries=3)
    def extract():
        ...
    @task
    def transform(path):
        ...
    @task
    def load(path):
        ...
    load(transform(extract()))

amberway()`

export const unit5: Unit = { title: 'Running it without you', lessons: [
  { id: 'pipelines-19', title: 'On a schedule', summary: 'Cron lines, time zones and a lock', steps: [
    read('Five fields and a command', 'On Linux and Mac, **cron** starts programs at set times. A line has five time fields and then the command: minute, hour, day of the month, month, weekday (0 is Sunday).\n\n`*` means every value. `*/15` in the minute field means every 15 minutes. Windows has the Task Scheduler instead.\n\nCron starts with few settings, so give full paths.', py`line = "30 2 * * * /usr/bin/python3 /home/amber/pipeline.py"
minute, hour, day, month, weekday, command = line.split(" ", 5)
print(f"every day at {int(hour):02}:{int(minute):02}")
print(command)`),
    { t: 'match', q: 'When does each line run?', bank: ['Every hour, on the hour', 'Every 15 minutes', 'Every day at 02:30', 'Mondays at 06:00'], rows: [
      { label: '0 * * * *', answer: 'Every hour, on the hour', why: 'Minute 0, and every hour of every day.' },
      { label: '*/15 * * * *', answer: 'Every 15 minutes', why: 'Minutes 0, 15, 30 and 45.' },
      { label: '30 2 * * *', answer: 'Every day at 02:30', why: 'The minute comes first, then the hour.' },
      { label: '0 6 * * 1', answer: 'Mondays at 06:00', why: 'The fifth field is the weekday, and 1 is Monday.' } ], done: 'Read the first two fields backwards: hour, then minute.' },
    write('Write `fits(field, value)` for one field. `*` fits every value. `*/n` fits when the value can be divided by n. A number fits only itself.\n\nThis is how it works for minutes and hours, which start at 0.', { start: py`def fits(field, value):
    

print(fits("*", 7), fits("30", 30), fits("30", 31))
print(fits("*/15", 45), fits("*/15", 50))`, solution: fits, hint: 'Three cases. `field.startswith("*/")` finds the second one, and `field[2:]` is the number behind it. `%` gives the rest of a division.', done: 'You can now read what a schedule will do, before a machine does it.', probe: { code: 'print(fits("*/5", 0), fits("5", 0), fits("*/2", 7), fits("0", 0))', why: 'We tried other values, and 0. Every step fits 0.' }, mistakes: [
      [/value\s*==\s*field\b|field\s*==\s*value\b/, 'A text never equals a number, so `"30"` does not fit 30. Handle `*` and `*/n` first, then compare `value == int(field)`.', mine(fits, ['value == int(field)', 'value == field'])],
      [/value\s*\/\s*int/, 'A single `/` gives a number with a point, which is rarely 0. Use `%`, the rest of the division.', mine(fits, ['value % int', 'value / int'])] ] }),
    write('`fits` is ready. Write `is_due(line, moment)`: True when all five fields of the line fit the datetime. For the weekday use `moment.isoweekday() % 7`, which gives 0 for Sunday.\n\nReal cron has one special rule that we leave out: with both a day and a weekday set, one of them is enough.', { start: mine(due, [py`    minute, hour, day, month, weekday = line.split()
    return (fits(minute, moment.minute) and fits(hour, moment.hour)
            and fits(day, moment.day) and fits(month, moment.month)
            and fits(weekday, moment.isoweekday() % 7))`, '    ']), solution: due, hint: '`line.split()` gives five texts. Call `fits` once for each, and join the five with `and`.', done: 'A scheduler does exactly this, once a minute.', probe: { code: 'print(is_due("*/10 * 1 4 3", datetime(2026, 4, 1, 12, 20)), is_due("* * 2 * *", datetime(2026, 4, 1)), is_due("* * * 5 *", datetime(2026, 4, 1)))', why: 'We tried another date, a Wednesday in April. All five fields must fit.' }, mistakes: [
      [/weekday\(\)\s*\)|moment\.weekday\(\)/, '`weekday()` counts Monday as 0, and cron counts Sunday as 0. Use `moment.isoweekday() % 7`.', mine(due, ['moment.isoweekday() % 7', 'moment.weekday()'])] ] }),
    read('Which clock does cron use?', 'The clock of the computer it runs on, and servers are often set to UTC. "At 02:30" may not be at 02:30 where your readers live.\n\nOn a local clock, 02:30 does not exist on 29 March 2026 in much of Europe, and in October it comes twice. A schedule in UTC has neither problem.\n\nWrite the time zone next to every schedule.'),
    ask('A server in UTC runs `0 4 * * *`. In Paris, which is UTC+1 in winter and UTC+2 in summer, when does the job start?', [
      ['At 05:00 in winter and 06:00 in summer', 'Right. The job keeps its UTC time, and the local clock moves. If a report must be ready at 06:00 in Paris all year, plan it early enough.'],
      ['At 04:00 all year', 'That is the time in UTC. The Paris clock is ahead of it.'],
      ['At 03:00 in winter and 02:00 in summer', 'The offset is added to UTC to get Paris time, not taken away.'] ]),
    read('One run at a time', 'A slow night can take longer than the time to the next start. Then two runs load the same data at once.\n\nA **lock file** prevents that. `open(path, "x")` creates a file only if it is not there, and raises FileExistsError otherwise. Remove it in `finally`, so that an error does not leave it behind.', py`try:
    open("run.lock", "x").close()
    open("run.lock", "x").close()
except FileExistsError:
    print("already running")`),
    write('Write `locked(path, job)`. Create the lock file with mode `"x"`. If it exists, return False. Otherwise run `job()`, remove the file, also after an error, and return True.', { start: mine(lock, [py`    try:
        with open(path, "x") as f:
            f.write("running")
    except FileExistsError:
        return False
    try:
        job()
    finally:
        Path(path).unlink()
    return True`, '    ']), solution: lock, hint: 'Two `try` blocks. The first catches FileExistsError. The second has a `finally` with `Path(path).unlink()`.', done: 'The second start saw the lock and left. After the run, nothing stays behind.', probe: { code: 'def bad():\n    raise ValueError("x")\ntry:\n    locked("b.lock", bad)\nexcept ValueError:\n    print("error", Path("b.lock").exists())', why: 'We ran a job that fails. The error must still reach the caller, and the lock must be gone.' }, mistakes: [
      [/open\([^)]*["']w["']/, 'Mode `"w"` replaces a file that is there, so two runs both get the lock. Use `"x"`.', mine(lock, ['open(path, "x")', 'open(path, "w")'])],
      [/^(?![\s\S]*finally)/, 'When the job fails, the lock stays, and every later run believes that one is still going. Remove it in a `finally` block.', mine(lock, [py`    try:
        job()
    finally:
        Path(path).unlink()`, py`    job()
    Path(path).unlink()`])] ] }),
    ask('The power fails during a run. The next night, no run starts any more. Why?', [
      ['The lock file is still there, and `finally` never ran', 'Right. A program that is cut off cannot clean up. Let your alert report an old lock, and have a person check before deleting it. Some locks are released by the system, which avoids this.'],
      ['Cron forgets its lines after a power cut', 'The lines are stored in a file and survive a restart.'],
      ['The database deletes the schedule', 'The database knows nothing about cron.'] ]) ] },

  { id: 'pipelines-20', title: 'Alerts and freshness', summary: 'Find out before somebody else does', steps: [
    read('A run can succeed and deliver nothing', 'The worst failures raise no error: the source sends an empty list, or the same old file every night.\n\nSo check the **data**, not only the program. The first check is **freshness**: how old is the newest row? When it is older than expected, something is wrong.', py`from datetime import datetime

now = datetime.fromisoformat("2026-03-30T06:00:00+00:00")
newest = datetime.fromisoformat("2026-03-29T19:30:06+00:00")
print((now - newest).total_seconds() // 3600, "hours old")`),
    says('The table is empty. What does this print?', py`import sqlite3
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE s (updated_at TEXT)")
print(con.execute("SELECT MAX(updated_at) FROM s").fetchone()[0])`, [
      ['None', 'Right. `MAX` over no rows is NULL, which arrives as None. Your check must handle it before it calculates.'],
      ['0', 'There is no number to start from, so SQL gives NULL.'],
      ['An empty line', 'NULL becomes the Python value None, not an empty text.'] ]),
    write('Write `age_hours(con, now)`. It returns the age of the newest `updated_at` in full hours, as a whole number. For an empty table, return None.', { start: mine(age, [py`    newest = con.execute(
        "SELECT MAX(updated_at) FROM sessions").fetchone()[0]
    if newest is None:
        return None
    seconds = (now - datetime.fromisoformat(newest)).total_seconds()
    return int(seconds // 3600)`, '    ']), solution: age, hint: 'Ask for `MAX(updated_at)`. Check for None first. Then take `total_seconds()` of the difference and use `// 3600`.', done: 'A number that you can compare with a limit, and show on a screen.', probe: { code: 'print(age_hours(con, datetime.fromisoformat("2026-04-01T19:30:06+00:00")), age_hours(con, datetime.fromisoformat("2026-03-29T20:00:00+00:00")))', why: 'We asked three days later, and also half an hour later. Use `total_seconds()` and full hours.' }, mistakes: [
      [/\.seconds/, '`.seconds` drops whole days, so data that is three days old can look fresh. Use `.total_seconds()`.', mine(age, ['.total_seconds()', '.seconds'])],
      [/^(?![\s\S]*None)/, 'On an empty table, `MAX` gives None, and `fromisoformat(None)` stops with an error. Check it first.', mine(age, [py`    if newest is None:
        return None
`, ''])] ] }),
    write('Write `health(con, now)`. It returns a list of problems:\n\n`no sessions at all` for an empty table, otherwise `the data is old` when the newest row is more than 24 hours old. Then `N rows in rejects`, when there are any.', { start: mine(health, [py`    problems = []
    newest = con.execute(
        "SELECT MAX(updated_at) FROM sessions").fetchone()[0]
    if newest is None:
        problems.append("no sessions at all")
    else:
        age = now - datetime.fromisoformat(newest)
        if age.total_seconds() > 24 * 3600:
            problems.append("the data is old")
    bad = con.execute("SELECT COUNT(*) FROM rejects").fetchone()[0]
    if bad:
        problems.append(f"{bad} rows in rejects")
    return problems`, '    ']), solution: health, hint: 'Start with an empty list. Each check appends its message. The two checks of freshness belong in one `if` and `else`.', done: 'An empty list means healthy. One place holds every check, and a new one is two lines.', probe: { code: 'con.execute("DELETE FROM sessions")\ncon.execute("INSERT INTO rejects VALUES (\'x\', \'y\')")\nprint(health(con, NOW))', why: 'We emptied the sessions and added a second reject. Both problems must be in the list, with the right count.' }, mistakes: [
      [/return\s+\[?f?["'][^\n]*(no sessions|data is old)/, 'A `return` in the middle stops the other checks, so you learn about one problem per night. Collect all of them.', mine(health, ['        problems.append("no sessions at all")', '        return ["no sessions at all"]'])] ] }),
    read('Is today like other days?', 'Fresh data can still be wrong: half of the stations are missing. Compare the number of rows with the **usual** number, such as the average of the last weeks.\n\nChoose wide limits. A check that warns every weekend is soon ignored.', py`history = [120, 135, 110, 128, 132]
average = sum(history) / len(history)
print(average, 40 < average / 2)`),
    write('Write `unusual(today, history)`. It returns True when today is below half of the average of `history`, or above double the average.', { start: py`def unusual(today, history):
    

history = [120, 135, 110, 128, 132]
print([unusual(n, history) for n in [118, 0, 40, 260, 63]])`, solution: usual, hint: '`sum(history) / len(history)` is the average. Two comparisons with `or`.', done: 'Too many rows are as suspicious as too few: a source that sends old data again looks like that.', probe: { code: 'print(unusual(50, [100]), unusual(200, [100]), unusual(201, [100]), unusual(49, [100]))', why: 'We tried the limits. Exactly half and exactly double are still fine.' }, mistakes: [
      [/<=|>=/, 'Exactly half and exactly double should still be fine. Use `<` and `>`.', mine(usual, ['today < average / 2', 'today <= average / 2'], ['today > average * 2', 'today >= average * 2'])],
      [/^(?![\s\S]*\bor\b)/, 'Only the low side is checked. A doubled load would pass. Add the upper limit with `or`.', mine(usual, [' or today > average * 2', ''])] ] }),
    fix('Tonight the source sends nothing, and this program says nothing at all about a problem: it prints `loaded 0`. Make `run` print `ALERT: 0 rows` and return False when no rows came.', { start: mine(quiet, [py`    if not rows:
        print("ALERT: 0 rows")
        return False
`, '']), solution: quiet, hint: 'Check `if not rows:` right after the fetch.', done: 'No exception, but still an alert. An alert should reach a person: a message, a mail, or a program that ends with a status other than 0, which many tools count as failed.', must: [{ has: /if/, why: 'Decide with an `if`, so that good nights still load.' }], probe: { code: 'def fetch():\n    return [1, 2]\nprint(run())', why: 'We ran a night with two rows. That must load as before and return True.' }, mistakes: [
      [/rows\s+(is|==)\s+None/, 'An empty list is not None, so this check never fires. Ask `if not rows:`.', mine(quiet, ['if not rows:', 'if rows is None:'])] ] }),
    ask('Your team gets 40 alert mails a day, and most need no action. What is the main risk?', [
      ['The real one is missed among the others', 'Right. This is called alert fatigue. Alert only when somebody has to act, and write in the message what to do.'],
      ['The mail server gets too slow', 'Forty mails are nothing for a server.'],
      ['The pipeline runs longer', 'Sending a message takes a moment. The problem is the people who read them.'] ]) ] },

  { id: 'pipelines-21', title: 'Settings and tests', summary: 'Secrets outside, tests without the internet', steps: [
    read('Everything that differs is a setting', 'The database file on your laptop is not the one on the server. The key is secret. Such values are **settings**, and they come from the environment, not from the code.\n\nRead them in **one function**, at the start. It gives defaults, converts types and stops when a required value is missing.', py`env = {"AMBERWAY_TRIES": "2"}  # what os.environ would hold
tries = int(env.get("AMBERWAY_TRIES", "4"))
print(tries + 1, env.get("AMBERWAY_DB", "amber.db"))`),
    write('Write `settings(env)`. It returns `{"key": ..., "db": ..., "tries": ...}` from `AMBERWAY_KEY`, `AMBERWAY_DB` (default `amber.db`) and `AMBERWAY_TRIES` (default 4, as a number). Without a key, raise `RuntimeError("AMBERWAY_KEY is not set")`.', { start: mine(settings, [py`    if not env.get("AMBERWAY_KEY"):
        raise RuntimeError("AMBERWAY_KEY is not set")
    return {"key": env["AMBERWAY_KEY"],
            "db": env.get("AMBERWAY_DB", "amber.db"),
            "tries": int(env.get("AMBERWAY_TRIES", "4"))}`, '    ']), solution: settings, hint: 'Check the key first. For the others, `env.get(name, default)`, and `int(...)` around the number.', done: 'Because `env` is a parameter, you can test this with a small dictionary. The real program calls `settings(os.environ)`.', probe: { code: 'print(settings({"AMBERWAY_KEY": "a", "AMBERWAY_DB": "x.db"}))\ntry:\n    settings({"AMBERWAY_KEY": ""})\nexcept RuntimeError:\n    print("refused")', why: 'We set another database, and an empty key. An empty key is no key.' }, mistakes: [
      [/env\.get\(["']AMBERWAY_TRIES["'],\s*4\)|^(?![\s\S]*\bint\()/, 'Environment values are text, so a set value stays a text. Put `int(...)` around it.', mine(settings, ['int(env.get("AMBERWAY_TRIES", "4"))', 'env.get("AMBERWAY_TRIES", 4)'])] ] }),
    write('Error messages may contain the key, and they go into logs. Write `mask(text, key)`: it returns the text with every copy of the key replaced by `***`.', { start: py`def mask(text, key):
    

error = "401 for /sessions?key=k-93f1 with header Bearer k-93f1"
print(mask(error, "k-93f1"))`, solution: mask, hint: 'Texts have a `.replace` method, and it replaces all copies.', done: 'Even better is to never put a key into an address, because addresses are logged by many machines. Send it in a header.', probe: { code: 'print(mask("abc abc", "abc"), mask("clean", "k-1"))', why: 'We tried another text. Replace every copy, and leave other text as it is.' }, mistakes: [
      [/replace\([^)]*,\s*1\)/, 'With a count of 1, only the first copy is hidden. Leave the count out.', mine(mask, ['"***")', '"***", 1)'])] ] }),
    ask('A `.env` file next to your program holds the key for local work. What must you also do?', [
      ['List `.env` in `.gitignore`', 'Right. Then Git does not pick it up, and the key does not travel with the code. Commit a `.env.example` with names only.'],
      ['Rename it to `key.txt`', 'The name changes nothing. Git would still commit it.'],
      ['Nothing, files that start with a dot are ignored', 'Git ignores only what `.gitignore` or your settings say.'] ]),
    read('Test with a fake source', 'A test must not call the real API: it is slow, changes every day and needs a key. Give the pipeline its source as a **parameter**, and in a test hand over a function that returns fixed rows.\n\nFor the database, use `":memory:"`. Every test starts empty.', py`def run(fetch):
    return [kwh for kwh in fetch() if kwh > 0]

def fake_fetch():
    return [18.4, -1, 9.0]

assert run(fake_fetch) == [18.4, 9.0]
print("passed")`),
    write('Write `run(fetch, con)`. It calls `fetch()`, which returns rows `(id, wh)`, loads them with `INSERT OR REPLACE` into the table `s` inside `with con:`, and returns the number of rows.', { start: mine(fake, [py`    rows = fetch()
    with con:
        con.executemany("INSERT OR REPLACE INTO s VALUES (?, ?)", rows)
    return len(rows)`, '    ']), solution: fake, hint: 'Call `fetch()` once and keep the result. Then `executemany` inside `with con:`.', done: 'The same function runs in production with the real API, and in a test with `fake_fetch`.', probe: { code: 'print(run(lambda: [("S-9", 9)], con), con.execute("SELECT COUNT(*) FROM s").fetchone()[0])', why: 'We gave another source. Load what `fetch` returns, not the fake rows by name.' }, mistakes: [
      [/rows\s*=\s*fake_fetch\(\)|fake_fetch\(\)\s*\n\s+with/, '`run` must call the function that it receives, `fetch()`. With the fake one by name, the real program would load fake data.', mine(fake, ['rows = fetch()', 'rows = fake_fetch()'])] ] }),
    write('A good test fails for a bad load. Write `test_twice(load)`: make a database in memory with `CREATE TABLE s (id TEXT PRIMARY KEY, wh INTEGER)`, load the row `("S-1", 100)` twice with `load(con, rows)`, and `assert` that the table holds exactly 1 row.', { start: mine(tests, [py`    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE s (id TEXT PRIMARY KEY, wh INTEGER)")
    load(con, [("S-1", 100)])
    load(con, [("S-1", 100)])
    assert con.execute("SELECT COUNT(*) FROM s").fetchone()[0] == 1`, '    ']), solution: tests, hint: 'Two calls of `load`, then `assert con.execute("SELECT COUNT(*) FROM s").fetchone()[0] == 1`.', done: 'The test passes for the good load, and fails for the doubling one and for the one that saves nothing. A test that never failed has not shown that it can.', probe: { code: 'def lossy(con, rows):\n    pass\ntry:\n    test_twice(lossy)\n    print("passed")\nexcept AssertionError:\n    print("failed")', why: 'We tried a load that saves nothing. The test must fail for it: ask for exactly 1 row.' }, mistakes: [
      [/<=\s*1|<\s*2/, 'A load that saves nothing would also pass. Ask for exactly 1.', mine(tests, ['== 1', '<= 1'])] ] }),
    fix('The second run of this test would fail on a real database file, because rows stay behind. Here the test passes once and then fails. Make each run start empty.', { start: mine(isolated, [py`    con = sqlite3.connect(":memory:")`, py`    con = sqlite3.connect("test.db")`]), solution: isolated, hint: 'Which database starts empty every time?', done: 'Tests must not depend on each other, or on what an earlier run left behind.', mistakes: [
      [/for run in \[1\]:/, 'With one run, the problem is only hidden. Keep both runs, and give the test a database of its own.', mine(isolated, ['for run in [1, 2]:', 'for run in [1]:'])] ] }) ] },

  { id: 'pipelines-22', title: 'Bigger tools', summary: 'Airflow and friends, for reading', steps: [
    read('When cron is not enough', 'With twenty pipelines that depend on each other, cron lines become hard to follow. An **orchestrator** such as Apache Airflow, Dagster or Prefect runs tasks in the order of their needs, retries them, keeps the history of every run and shows it on a web page.\n\nYou have built small versions of all of these. The names differ, the ideas are the same.'),
    ask('This is an Airflow pipeline, for reading only. It does not run here. Which task runs **first**?', [
      ['`extract`', 'Right. `load(transform(extract()))` gives the order: transform needs the result of extract, and load the result of transform. Airflow reads the needs from these calls.'],
      ['`load`, because it is written first in the last line', 'As in normal Python, the inner call is the first. `load` needs what `transform` returns.'],
      ['All three at once', 'They depend on each other, so they run one after the other.'] ], { code: dag }),
    { t: 'match', q: 'What in Airflow does the job of your own code?', bank: ['retries=3', 'schedule="30 2 * * *"', 'The history on the web page', 'The needs between tasks'], rows: [
      { label: 'Your loop with waits', answer: 'retries=3', why: 'Airflow starts a failed task again, up to that number of times.' },
      { label: 'Your cron line', answer: 'schedule="30 2 * * *"', why: 'The same five fields.' },
      { label: 'Your run table', answer: 'The history on the web page', why: 'It shows each task of each run, with its status and log.' },
      { label: 'Your dictionary for TopologicalSorter', answer: 'The needs between tasks', why: 'A set of tasks with their needs and no cycle is called a DAG, a directed acyclic graph.' } ], done: '`catchup` in the code above switches backfilling of past days on or off.' },
    write('A scheduler looks again and again for work. Write `tasks_to_run(needs, status)`. `status` holds `ok` or `failed` for tasks that ran. Return, from A to Z, the tasks that have no status and whose needs are all `ok`.', { start: mine(tick, [py`    return sorted(task for task, before in needs.items()
                  if task not in status
                  and all(status.get(b) == "ok" for b in before))`, '    ']), solution: tick, hint: 'Two conditions: `task not in status`, and `all(status.get(b) == "ok" for b in before)`.', done: 'After a failed `fetch`, nothing behind it starts. That is resuming and skipping in four lines.', probe: { code: 'print(tasks_to_run({"b": ["a"], "a": []}, {"a": "ok", "b": "failed"}))', why: 'We tried a task that failed already. It has a status, so it does not start again here.' }, mistakes: [
      [/b\s+in\s+status\s+for/, 'A failed need is in `status` too. Ask whether its status is `ok`.', mine(tick, ['status.get(b) == "ok" for b', 'b in status for b'])] ] }),
    write('Write `with_retries(task, retries)`. It calls `task()`. After a RuntimeError it prints `try 1 failed` and tries again, at most `retries` more times. The error of the last try goes on to the caller.', { start: mine(retried, [py`    for attempt in range(retries):
        try:
            return task()
        except RuntimeError:
            print("try", attempt + 1, "failed")
    return task()`, '    ']), solution: retried, hint: 'A loop of `retries` rounds, with `return task()` inside a `try`. After the loop, one last `return task()` without a `try`.', done: '`retries=3` means up to 4 tries in all. A real tool also waits between them.', probe: { code: 'calls.clear()\nprint(with_retries(flaky, 2))', why: 'We allowed 2 more tries, which is enough here. `retries` counts the tries after the first.' }, mistakes: [
      [/range\(\s*retries\s*\+\s*1\s*\):(?:(?!\n {4}(return|raise))[\s\S])*\ncalls = /, 'After the loop nothing raises, so a task that always fails returns None and looks successful.', mine(retried, [py`    for attempt in range(retries):`, py`    for attempt in range(retries + 1):`], ['\n    return task()', ''])] ] }),
    read('Pass a path, not the data', 'A tool may run each task as its own program, perhaps on another machine. A variable set in one task does not exist in the next.\n\nSo a task writes its result to a file or a table, and hands on only the **path** or the day. Airflow calls these small values XComs.'),
    fix('This works as one program, but not when each task runs on its own: `load` reads a variable that only `extract` filled. Let `extract` write `sessions.json` and return its path, and let `load(path)` read it.', { start: py`import json
from pathlib import Path

rows = []

def extract():
    rows.extend([18400, 24750])

def load():
    print("loaded", len(rows), "rows")

# a tool may run each task in a program of its own
extract()
load()`, solution: passed, hint: '`extract` writes with `json.dumps` and returns `str(path)`. `load(path)` reads with `json.loads`.', done: 'Now the two tasks share nothing but a file. Each can be repeated alone.', probe: { code: 'Path("other.json").write_text("[1, 2, 3]")\nload("other.json")', why: 'We called `load` with another file of three rows. It must read the file that it is given.' }, must: [{ has: /def\s+load\s*\(\s*\w+/, why: 'The output is right, but `load` still gets its data through memory. Give it the path as a parameter.' }], mistakes: [
      [/^(?![\s\S]*return)/, '`extract` writes the file but hands nothing on, so `load` gets None. Return the path as text.', mine(passed, ['\n    return str(path)', ''])] ] }),
    ask('You have one script that runs once a night on one server. What is the sensible choice?', [
      ['Cron, with your lock, run table and alerts', 'Right. An orchestrator is a system of its own, with a server and updates to care for. It pays off when there are many pipelines with needs between them. Many teams also use dbt for the SQL steps inside a warehouse.'],
      ['Airflow, because professionals use it', 'It is a good tool, but for one script it adds more work than it saves.'],
      ['Start the script by hand each morning', 'Then a person is the scheduler again, which is where this course began.'] ]) ] },
] }
