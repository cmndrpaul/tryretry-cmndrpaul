import { chain } from '../chain.ts'
import { ask, check, read, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { mine, py } from './data.ts'

// The practice project: Gridley's daily files.
const missing = py`from pathlib import Path

def missing_days(days):
    return [day for day in days
            if not Path(f"inbox/gridley_{day}.csv").exists()]

print(missing_days(["2026-03-27", "2026-03-28",
                    "2026-03-29", "2026-03-30"]))`

const parser = py`def parse(row):
    try:
        wh = int(Decimal(row["kwh"].replace(",", ".")) * 1000)
        cents = int(Decimal(row["price"].replace(",", ".")) * 100)
    except InvalidOperation:
        raise ValueError(f"bad number in {row['session']}")
    return (row["session"], row["station"], wh, cents)
`
const parseTask = py`from decimal import Decimal, InvalidOperation

${parser}
print(parse({"session": "G-304", "station": "GR-2",
             "kwh": "14,75", "price": "5,90"}))
try:
    parse({"session": "G-305", "station": "GR-1",
           "kwh": "n/a", "price": "8,00"})
except ValueError as error:
    print(error)`

const head = py`import csv
from decimal import Decimal, InvalidOperation

${parser}`
const reader = py`def read_file(path):
    good, bad = [], []
    with open(path, encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f, delimiter=";"):
            try:
                good.append(parse(row))
            except ValueError as error:
                bad.append((row["session"], str(error)))
    return good, bad
`
const readTask = py`${head}
${reader}
good, bad = read_file("inbox/gridley_2026-03-28.csv")
print(len(good), "good")
print(bad)`

const schema = py`import sqlite3

con = sqlite3.connect(":memory:")
con.execute("""CREATE TABLE sessions
    (id TEXT PRIMARY KEY, station TEXT, wh INTEGER, cents INTEGER)""")
con.execute("CREATE TABLE rejects (id TEXT PRIMARY KEY, reason TEXT)")
con.execute("CREATE TABLE loads (day TEXT PRIMARY KEY, rows INTEGER)")
`
const loader = py`def load_day(con, day):
    good, bad = read_file(f"inbox/gridley_{day}.csv")
    with con:
        con.executemany(
            "INSERT OR REPLACE INTO sessions VALUES (?, ?, ?, ?)", good)
        con.executemany("INSERT OR REPLACE INTO rejects VALUES (?, ?)", bad)
        con.execute("INSERT OR REPLACE INTO loads VALUES (?, ?)",
                    (day, len(good)))
`
const counts = py`def counts(con):
    return [con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("sessions", "rejects", "loads")]
`
const loadTask = py`${head}
${reader}
${schema}
${loader}
${counts}
load_day(con, "2026-03-28")
load_day(con, "2026-03-28")
print(counts(con))`

const importer = py`def import_days(con, days):
    done = {row[0] for row in con.execute("SELECT day FROM loads")}
    new = []
    for day in days:
        if day not in done and Path(f"inbox/gridley_{day}.csv").exists():
            load_day(con, day)
            new.append(day)
    return new
`
const ready = py`${head}
${reader}
${schema}
${loader}
${counts}`
const importTask = py`from pathlib import Path
${ready}
${importer}
days = ["2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30"]
print(import_days(con, days))
print(import_days(con, days))
print(counts(con))`

const totals = py`${ready}
for day in ["2026-03-27", "2026-03-28", "2026-03-29"]:
    load_day(con, day)

query = """SELECT station, COUNT(*), SUM(cents) FROM sessions
           GROUP BY station ORDER BY station"""
for station, count, cents in con.execute(query):
    print(station, count, f"{cents / 100:.2f}")`

const practice: Unit['lessons'][number] = { id: 'pipelines-project', title: 'Practice: the partner\'s files', summary: 'Gridley\'s files into one database', project: true, steps: [
  write('Gridley puts one file a day into `inbox`, such as `inbox/gridley_2026-03-27.csv`. Write `missing_days(days)`: the days from the list that have no file, in the same order.', { start: py`from pathlib import Path

def missing_days(days):
    

print(missing_days(["2026-03-27", "2026-03-28",
                    "2026-03-29", "2026-03-30"]))`, solution: missing, hint: 'Build the path with an f-string and ask whether it exists.', done: 'You know what you expect, so you notice what did not come.', probe: { code: 'print(missing_days(["2026-03-31", "2026-03-27"]), missing_days([]))', why: 'We asked about other days. Look into the folder each time.' }, must: [{ has: /exists|glob|iterdir|is_file/, why: 'Look into the folder, so that it works tomorrow too.' }], mistakes: [
    [/if\s+Path\([^\n]*\)\.exists\(\)\]/, 'These are the days that have a file. You need the others.', mine(missing, ['if not Path', 'if Path'])] ] }),
  write('Write `parse(row)`. It returns `(session, station, wh, cents)`, with whole numbers. The numbers in the file have a decimal comma. For a value that is no number, raise a ValueError such as `bad number in G-305`.', { start: py`from decimal import Decimal, InvalidOperation

def parse(row):
    

print(parse({"session": "G-304", "station": "GR-2",
             "kwh": "14,75", "price": "5,90"}))
try:
    parse({"session": "G-305", "station": "GR-1",
           "kwh": "n/a", "price": "8,00"})
except ValueError as error:
    print(error)`, solution: parseTask, hint: 'Decimal raises InvalidOperation. Catch it and raise your own error.', done: 'One door for every row, with exact numbers.', probe: { code: 'try:\n    print(parse({"session": "G-9", "station": "GR-1", "kwh": "4,35", "price": "free"}))\nexcept ValueError as e:\n    print(e)\nprint(parse({"session": "G-8", "station": "GR-1", "kwh": "0,29", "price": "4,35"}))', why: 'We tried a bad price, and the price 4,35. Use Decimal, and check both numbers.' }, mistakes: [
    [/float\(/, 'With `float`, some prices lose a cent. Use `Decimal`.', mine(parseTask, ['int(Decimal(row["kwh"].replace(",", ".")) * 1000)', 'int(float(row["kwh"].replace(",", ".")) * 1000)'], ['int(Decimal(row["price"].replace(",", ".")) * 100)', 'int(float(row["price"].replace(",", ".")) * 100)'])] ] }),
  write('`parse` is ready. Write `read_file(path)`. The values are separated by `;`. It returns the good rows, and a list of `(session, message)` for the bad ones.', { start: py`${head}
def read_file(path):
    

good, bad = read_file("inbox/gridley_2026-03-28.csv")
print(len(good), "good")
print(bad)`, solution: readTask, hint: '`csv.DictReader` with `delimiter=";"`, and a `try` inside the loop.', done: 'One bad row is set aside with its reason, and the other two go on.', probe: { code: 'print([r[0] for r in read_file("inbox/gridley_2026-03-27.csv")[0]])', why: 'We read another file. Read the file that `path` names.' }, mistakes: [
    [/DictReader\(\s*f\s*\)/, 'Without `delimiter=";"`, the whole line is one column, and `row["session"]` does not exist.', mine(readTask, ['csv.DictReader(f, delimiter=";")', 'csv.DictReader(f)'])] ] }),
  write('The tables are ready. Write `load_day(con, day)`. It reads the file of the day, and saves the good rows, the bad ones and a line in `loads` with the number of good rows.\n\nAll of it in **one** transaction. A second call must change nothing.', { start: py`${ready.replace(loader, '')}
load_day(con, "2026-03-28")
load_day(con, "2026-03-28")
print(counts(con))`, solution: loadTask, hint: '`INSERT OR REPLACE` works for all three tables, inside one `with con:`.', done: 'Two good rows, one reject and one line in `loads`, also after the second call.', probe: { code: 'load_day(con, "2026-03-27")\ncon.rollback()\nprint(counts(con), con.execute("SELECT * FROM loads ORDER BY day").fetchall())', why: 'We loaded another day and rolled back. Everything must be committed, and `loads` needs the day with its number of good rows.' }, mistakes: [
    [/INSERT INTO/, 'A plain `INSERT` stops at the second call, because the keys are there already. The load must run twice without harm.', mine(loadTask, ['INSERT OR REPLACE INTO sessions', 'INSERT INTO sessions'])] ] }),
  write('Write `import_days(con, days)`. It loads every day that has a file and no line in `loads` yet. It returns the list of the days that it loaded now.', { start: py`from pathlib import Path
${ready}
def import_days(con, days):
    

days = ["2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30"]
print(import_days(con, days))
print(import_days(con, days))
print(counts(con))`, solution: importTask, hint: 'First collect the loaded days. Then loop over `days` and ask two questions.', done: 'The second run found nothing new. 30 March has no file yet, and will be loaded when it comes.', probe: { code: 'con.execute("DELETE FROM loads WHERE day = \'2026-03-28\'")\nprint(import_days(con, ["2026-03-31", "2026-03-28"]))', why: 'We removed one line of `loads` and asked again. Read the table each time, and skip days without a file.' }, mistakes: [
    [/^(?![\s\S]*exists)/, 'A day without a file stops the import with FileNotFoundError. Ask whether the file exists.', mine(importTask, [' and Path(f"inbox/gridley_{day}.csv").exists()', ''])] ] }),
  write('The three days are loaded by the code below. Print one line per station, in order: the station, the number of sessions and the money in euros with two decimals, like `GR-1 5 12.50`.', { start: py`${ready}
for day in ["2026-03-27", "2026-03-28", "2026-03-29"]:
    load_day(con, day)
`, solution: totals, hint: '`COUNT(*)` and `SUM(cents)`, grouped and ordered by station. Divide by 100 only when you print.', done: 'Files, checks, a safe load and a report. That is a whole small pipeline.', mistakes: [
    [/SUM\(cents\)\s*\/\s*100\b(?!\.)/, 'In SQL, a whole number divided by a whole number cuts off the rest. Divide in Python, or by `100.0`.', mine(totals, ['SUM(cents) FROM', 'SUM(cents) / 100 * 100 FROM'])] ] }),
  ask('Gridley sends a **corrected** file for 28 March. Your `import_days` has loaded that day already. What do you do?', [
    ['Call `load_day` for that day again', 'Right. The load replaces rows by their key, so it is safe to repeat. A row that is gone from the new file would stay, so delete the day first if that can happen.'],
    ['Nothing, the next run picks it up', '`import_days` skips days that have a line in `loads`.'],
    ['Delete the database and load everything', 'That works while all files are still there. One day needs far less.'] ]) ] }

// The final build.
const imports = py`import importlib
import json
import logging
import os
import sqlite3
import sys
import time
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

importlib.invalidate_caches()  # the download writes chargeapi.py first
import chargeapi

STATIONS = {"AW-01", "AW-02", "AW-03"}
log = logging.getLogger("amberway")`

const parse = py`def parse(item):
    if item["station"] not in STATIONS:
        raise ValueError(f"unknown station {item['station']}")
    if item["price"] is None:
        raise ValueError("no price")
    wh = int(Decimal(str(item["kwh"])) * 1000)
    if not 0 < wh <= 200000:
        raise ValueError("impossible energy")
    start = datetime.fromisoformat(item["start"]).astimezone(timezone.utc)
    return (item["id"], item["station"], start.date().isoformat(), wh,
            int(Decimal(item["price"]) * 100), item["updated_at"])`

const fetching = py`class ApiError(Exception):
    pass

def get_text(params, tries=4):
    key = os.environ.get("AMBERWAY_KEY")
    if not key:
        raise ApiError("AMBERWAY_KEY is not set")
    for attempt in range(tries):
        wait = 2 ** attempt
        try:
            answer = chargeapi.get("/sessions", params, key=key)
        except TimeoutError as error:
            problem = str(error)
        else:
            if answer.status == 200:
                return answer.text
            problem = f"status {answer.status}"
            if answer.status != 429 and answer.status < 500:
                raise ApiError(problem)
            wait = int(answer.headers.get("Retry-After", wait))
        if attempt < tries - 1:
            log.warning("%s, next try in %s s", problem, wait)
            time.sleep(min(wait, 60))
    raise ApiError(f"gave up after {tries} tries: {problem}")`

const raw = py`def save_raw(folder, number, text):
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"page_{number:03}.json"
    part = path.with_name(path.name + ".part")
    part.write_text(text, encoding="utf-8")
    part.replace(path)`

const tables = py`SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, station TEXT NOT NULL, day TEXT NOT NULL,
    wh INTEGER NOT NULL, cents INTEGER NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rejects (
    id TEXT PRIMARY KEY, reason TEXT, raw TEXT);
CREATE TABLE IF NOT EXISTS state (name TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS runs (
    day TEXT, step TEXT, status TEXT, rows INTEGER, message TEXT);
"""

def connect(path):
    con = sqlite3.connect(path)
    con.executescript(SCHEMA)
    return con

def get_mark(con):
    row = con.execute(
        "SELECT value FROM state WHERE name = 'mark'").fetchone()
    return row[0] if row else "1970-01-01T00:00:00+00:00"`

const extract = py`def extract(con, folder):
    for old in folder.glob("page_*.json"):
        old.unlink()
    params = {"updated_since": get_mark(con)}
    number, count = 0, 0
    while True:
        text = get_text(params)
        number += 1
        save_raw(folder, number, text)
        page = json.loads(text)
        count += len(page["sessions"])
        if page["next"] is None:
            break
        params = {**params, "cursor": page["next"]}
    if count != page["total"]:
        raise ApiError(f"{count} of {page['total']} sessions came")
    return count`

const load = py`UPSERT = """INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET station = excluded.station,
        day = excluded.day, wh = excluded.wh, cents = excluded.cents,
        updated_at = excluded.updated_at
    WHERE excluded.updated_at > sessions.updated_at"""

def load(con, folder):
    mark, count = get_mark(con), 0
    with con:
        for path in sorted(folder.glob("page_*.json")):
            page = json.loads(path.read_text(encoding="utf-8"),
                              parse_float=Decimal)
            for item in page["sessions"]:
                mark = max(mark, item["updated_at"])
                try:
                    row = parse(item)
                except ValueError as error:
                    con.execute(
                        "INSERT OR REPLACE INTO rejects VALUES (?, ?, ?)",
                        (item["id"], str(error),
                         json.dumps(item, default=str)))
                    continue
                con.execute(UPSERT, row)
                con.execute("DELETE FROM rejects WHERE id = ?", (item["id"],))
                count += 1
        con.execute("""INSERT INTO state VALUES ('mark', ?)
            ON CONFLICT (name) DO UPDATE SET value = excluded.value""",
                    (mark,))
    return count`

const step = py`def run_step(con, day, step, work):
    done = con.execute(
        "SELECT 1 FROM runs WHERE day = ? AND step = ? AND status = 'ok'",
        (day, step)).fetchone()
    if done:
        log.info("%s: done already", step)
        return
    try:
        rows = work()
    except Exception as error:
        with con:
            con.execute("INSERT INTO runs VALUES (?, ?, 'failed', 0, ?)",
                        (day, step, str(error)))
        log.error("%s failed: %s", step, error)
        raise
    with con:
        con.execute("INSERT INTO runs VALUES (?, ?, 'ok', ?, '')",
                    (day, step, rows))
    log.info("%s: %s rows", step, rows)`

const pipeline = py`def run_pipeline(con, day, home):
    folder = home / "raw" / day
    steps = [("extract", lambda: extract(con, folder)),
             ("load", lambda: load(con, folder))]
    for name, work in steps:
        try:
            run_step(con, day, name, work)
        except Exception:
            return False
    return True`

const health = py`def health(con, now):
    problems = []
    newest = con.execute(
        "SELECT MAX(updated_at) FROM sessions").fetchone()[0]
    if newest is None:
        problems.append("no sessions at all")
    else:
        age = now - datetime.fromisoformat(newest)
        hours = int(age.total_seconds() // 3600)
        if hours > 24:
            problems.append(f"newest data is {hours} hours old")
    query = "SELECT id, reason FROM rejects ORDER BY id"
    for name, reason in con.execute(query):
        problems.append(f"{name} set aside: {reason}")
    return problems`

const locked = py`def locked(path, job):
    try:
        path.open("x").close()
    except FileExistsError:
        log.error("%s exists: is another run still going?", path)
        return False
    try:
        return job()
    finally:
        path.unlink()`

const main = py`def report(con):
    query = """SELECT station, COUNT(*), SUM(wh), SUM(cents)
        FROM sessions GROUP BY station ORDER BY station"""
    for station, count, wh, cents in con.execute(query):
        print(f"{station}  {count} sessions  {wh / 1000:.2f} kWh  "
              f"{cents / 100:.2f} EUR")

def main(now, home=Path(".")):
    logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                        format="%(levelname)s %(message)s")
    home.mkdir(parents=True, exist_ok=True)
    con = connect(home / "amberway.db")
    day = now.date().isoformat()
    try:
        ok = locked(home / "amberway.lock",
                    lambda: run_pipeline(con, day, home))
        if not ok:
            return 1
        for problem in health(con, now):
            log.warning(problem)
        report(con)
        return 0
    finally:
        con.close()`

const ending = py`# Every night at 02:30, as one line for cron:
# 30 2 * * * cd /home/amber && python3 my_charging_pipeline.py
if __name__ == "__main__":
    # The key of the practice server only. Never write a real key into code.
    os.environ.setdefault("AMBERWAY_KEY", "demo-key-417")
    # The practice data ends here. A real run uses datetime.now(timezone.utc).
    code = main(datetime.fromisoformat(chargeapi.now))
    if code:
        sys.exit(code)  # a status other than 0 means failed`

/** Starts a check: no log lines, and the key of the practice server. */
const quiet = py`logging.disable()
os.environ["AMBERWAY_KEY"] = "demo-key-417"
`
const item = `{"id": "S-1", "station": "AW-01", "start": "2026-03-28T00:20:00+01:00", "kwh": 18.4, "price": "4.35", "updated_at": "2026-03-28T00:35:48+00:00"}`
const tryParse = (more: string[]) => `for more in [${more.join(', ')}]:
    try:
        print(parse({**${item}, **more}))
    except ValueError as e:
        print("refused:", e)`
const tryGet = (setup: string, call = 'get_text({"day": "2026-03-27"})') => `${quiet}${setup}
start = time.monotonic()
try:
    print(len(${call}) > 100)
except ApiError as e:
    print("ApiError:", e)
print(len(chargeapi.calls), int(time.monotonic() - start))`
const filled = `${quiet}con = connect(":memory:")
folder = Path("pages")
extract(con, folder)
`
const all = 'print(con.execute("SELECT * FROM sessions ORDER BY id").fetchall())\nprint(con.execute("SELECT id, reason FROM rejects ORDER BY id").fetchall())\nprint(get_mark(con))'
const runLines = 'print(con.execute("SELECT step, status, rows FROM runs").fetchall())'

const build: Unit['lessons'][number] = { id: 'pipelines-build', title: 'Build the nightly charging pipeline', summary: 'Fetch, clean, load, resume and report', project: true, built: 'nightly charging pipeline', file: 'my_charging_pipeline.py', proof: { has: 'INFO load: 11 rows' }, ending, steps: chain('', [
  read('The job', 'Ines Duarte wants to stop copying. You build the pipeline that runs every night: it fetches the new sessions, keeps the raw answers, sets bad rows aside, loads the rest, and goes on after a failure.\n\nThe imports and the list of stations are typed for you. Each step keeps what you made before.'),
  { t: 'build', given: imports, q: 'Write `parse(item)` for one session of the API. It returns the tuple `(id, station, day, wh, cents, updated_at)`. The `day` is the day of `start` in UTC, as text.\n\nRaise a ValueError with `unknown station X`, `no price` or `impossible energy` (not above 0, or above 200000 Wh), checked in this order. Make `wh` with `Decimal(str(item["kwh"]))`.', start: 'def parse(item):\n    ', solution: parse, hint: 'Three checks, then the conversion. `datetime.fromisoformat(...).astimezone(timezone.utc).date().isoformat()` gives the day.', done: 'Every later part of the pipeline gets clean values.', checks: [
    check('A good session becomes a tuple', 'The order is id, station, day, wh, cents, updated_at, with whole numbers for the last two amounts.', `print(parse({**${item}, "start": "2026-03-28T12:20:00+01:00"}))`, mine(parse, ['int(Decimal(item["price"]) * 100)', 'int(float(item["price"]) * 100)'])),
    check('The day is the day in UTC', 'A session at 00:20 with the offset +01:00 started on the day before in UTC. Use `astimezone(timezone.utc)` before `.date()`.', `print(parse(${item})[2])`, mine(parse, ['.astimezone(timezone.utc)', ''])),
    check('Bad sessions are refused', 'Use the three messages exactly, and check the station first. A price of None means `no price`.', tryParse(['{"station": "AW-09"}', '{"price": None}', '{"station": "AW-09", "price": None}']), mine(parse, ['"no price"', '"price is missing"'])),
    check('Energy must be possible', '0, minus 1 and 200.001 kWh are refused. Exactly 200 kWh is fine, and a price of "0.00" is too.', tryParse(['{"kwh": 0}', '{"kwh": -1}', '{"kwh": 200}', '{"kwh": 200.001}', '{"price": "0.00"}']), mine(parse, ['0 < wh <= 200000', '0 <= wh <= 200000'])) ] },
  { t: 'build', q: 'Write the class `ApiError` and `get_text(params, tries=4)`, which returns the text of the answer for `/sessions`.\n\nThe key comes from `AMBERWAY_KEY`, otherwise raise `ApiError`. Retry after a TimeoutError, 429 or 5xx, waiting `2 ** attempt` seconds, or `Retry-After` if the answer has it, at most 60. Do **not** wait after the last try. Other statuses raise ApiError at once, and so does giving up. Log each retry with `log.warning`.', start: 'class ApiError(Exception):\n    pass\n\ndef get_text(params, tries=4):\n    ', solution: fetching, hint: 'Set `wait = 2 ** attempt` first, and replace it when there is a header. Sleep only `if attempt < tries - 1`.', done: 'This is the only function that talks to the outside world, and it is patient only where patience helps.', checks: [
    check('A good answer comes back', 'Return `answer.text` for status 200, after one call.', tryGet(''), mine(fetching, ['return answer.text', 'return answer.text[:10]'])),
    check('The key comes from the environment', 'Read `os.environ.get("AMBERWAY_KEY")` inside the function. Without it, raise ApiError and make no call.', tryGet('del os.environ["AMBERWAY_KEY"]'), mine(fetching, ['os.environ.get("AMBERWAY_KEY")', 'os.environ.get("AMBERWAY_KEY", chargeapi.KEY)'])),
    check('A wrong key stops at once', 'Only 429 and 500 or more are worth a retry. For 401, raise ApiError after one call.', tryGet('os.environ["AMBERWAY_KEY"] = "wrong"'), mine(fetching, ['answer.status != 429 and answer.status < 500', 'answer.status == 404'])),
    check('It waits longer each time', 'After two failures, the third call works, and the waits were 1 and 2 seconds.', tryGet('chargeapi.trouble = {1: "timeout", 2: 503}'), mine(fetching, ['wait = 2 ** attempt', 'wait = 1'])),
    check('Retry-After is followed', 'With a 429, wait as long as the header says. Here that is 2 seconds, also on the first try.', tryGet('chargeapi.trouble = {1: 429}'), mine(fetching, ['            wait = int(answer.headers.get("Retry-After", wait))\n', ''])),
    check('It gives up without a last wait', 'With `tries=3` and a server that never answers: 3 calls, 3 seconds of waiting, then an ApiError.', tryGet('chargeapi.trouble = {n: 500 for n in range(99)}', 'get_text({}, tries=3)').replace('print("ApiError:", e)', 'print("gave up")'), mine(fetching, ['if attempt < tries - 1:', 'if True:'])) ] },
  { t: 'build', q: 'Write `save_raw(folder, number, text)`. `folder` is a Path. It saves the text unchanged as `page_001.json` (the number with three digits), makes the folder when needed, and writes through a `.part` file.', start: 'def save_raw(folder, number, text):\n    ', solution: raw, hint: '`f"page_{number:03}.json"` gives the three digits. Write the part file, then `part.replace(path)`.', done: 'With three digits, page 10 sorts after page 9.', checks: [
    check('The text is saved unchanged', 'Write exactly `text` to `folder / "page_001.json"`, and make the folder with `parents=True`.', 'save_raw(Path("a") / "b", 1, "{ 1:  é")\nprint([p.read_text(encoding="utf-8") for p in Path("a/b").iterdir()])', mine(raw, ['part.write_text(text,', 'part.write_text(text.strip("{ "),'])),
    check('The name has three digits', 'Page 12 is `page_012.json`.', 'save_raw(Path("c"), 12, "x")\nsave_raw(Path("c"), 2, "y")\nprint(sorted(p.name for p in Path("c").iterdir()))', mine(raw, ['{number:03}', '{number}'])),
    check('It writes through a part file', 'Write to `page_001.json.part` first and rename it with `replace`. A second save of the same page must work too.', 'folder = Path("d")\nfolder.mkdir()\n(folder / "page_001.json.part").mkdir()\ntry:\n    save_raw(folder, 1, "x")\n    print("wrote the page directly")\nexcept OSError:\n    print("used the part file")\nprint((folder / "page_001.json").exists())', mine(raw, ['    part.write_text(text, encoding="utf-8")\n    part.replace(path)', '    path.write_text(text, encoding="utf-8")'])) ] },
  { t: 'build', q: 'The database. Write `SCHEMA` with four tables, each with `CREATE TABLE IF NOT EXISTS`:\n\n`sessions` (`id` primary key, `station`, `day`, `wh`, `cents`, `updated_at`), `rejects` (`id` primary key, `reason`, `raw`), `state` (`name` primary key, `value`) and `runs` (`day`, `step`, `status`, `rows`, `message`).\n\nThen `connect(path)`, which runs it with `executescript` and returns the connection, and `get_mark(con)`: the value of `mark` in `state`, or `1970-01-01T00:00:00+00:00`.', start: 'SCHEMA = """\n"""\n\ndef connect(path):\n    ', solution: tables, hint: '`con.executescript(SCHEMA)` runs many statements at once. `get_mark` is the function of lesson 14.', done: '`connect` can run every night: tables that exist are left alone.', checks: [
    check('The four tables have their columns', 'Use the names exactly, in the order of the task.', 'con = connect(":memory:")\nfor t in ("sessions", "rejects", "state", "runs"):\n    print(t, [c[1] for c in con.execute(f"PRAGMA table_info({t})")])', mine(tables, ['updated_at TEXT NOT NULL', 'updated TEXT NOT NULL'])),
    check('The keys are unique', '`id` in `sessions` and `rejects`, and `name` in `state`, are primary keys.', 'con = connect(":memory:")\nfor t in ("sessions", "rejects", "state", "runs"):\n    print(t, [c[1] for c in con.execute(f"PRAGMA table_info({t})") if c[5]])', mine(tables, ['id TEXT PRIMARY KEY, reason', 'id TEXT, reason'])),
    check('Connecting again keeps the data', 'With `IF NOT EXISTS`, the second night finds the tables and goes on.', 'con = connect("t.db")\nwith con:\n    con.execute("INSERT INTO state VALUES (\'mark\', \'m-1\')")\ncon.close()\ncon = connect("t.db")\nprint(get_mark(con))', mine(tables, ['    con.executescript(SCHEMA)', '    con.executescript("DROP TABLE IF EXISTS state;" + SCHEMA)'])),
    check('A new database starts long ago', 'Without a stored mark, return `1970-01-01T00:00:00+00:00`.', 'print(get_mark(connect(":memory:")))', mine(tables, ['else "1970-01-01T00:00:00+00:00"', 'else ""'])) ] },
  { t: 'build', q: 'Write `extract(con, folder)`. First remove old `page_*.json` files of the folder, which a failed try may have left.\n\nThen fetch all pages with `updated_since` set to the mark, and save each one with `save_raw`, numbered from 1. Raise an ApiError when the count of sessions differs from the `total` of the last page. Return the count.', start: 'def extract(con, folder):\n    ', solution: extract, hint: 'The loop of lesson 7, with `get_text`, `save_raw` and `json.loads`. `folder.glob("page_*.json")` and `.unlink()` clean up.', done: 'Extract only copies. Nothing is cleaned yet, so nothing can be lost.', checks: [
    check('All pages are saved', 'There are 13 sessions on 5 pages. Follow `next` until it is None, and return the count.', `${quiet}con = connect(":memory:")\nprint(extract(con, Path("p")))\nprint(sorted(p.name for p in Path("p").iterdir()))`, mine(extract, ['        if page["next"] is None:\n            break', '        if number == 2 or page["next"] is None:\n            break'], ['    if count != page["total"]:\n        raise ApiError(f"{count} of {page[\'total\']} sessions came")\n', ''])),
    check('Only what is new is asked for', 'Send `updated_since` with the value of `get_mark(con)`.', `${quiet}con = connect(":memory:")\nwith con:\n    con.execute("INSERT INTO state VALUES ('mark', '2026-03-29T00:00:00+00:00')")\nprint(extract(con, Path("p")))`, mine(extract, ['{"updated_since": get_mark(con)}', '{}'])),
    check('Old pages are removed', 'A page file of an earlier try must not be there afterwards.', `${quiet}save_raw(Path("p"), 9, "old")\nextract(connect(":memory:"), Path("p"))\nprint(sorted(p.name for p in Path("p").iterdir()))`, mine(extract, ['    for old in folder.glob("page_*.json"):\n        old.unlink()\n', ''])),
    check('A short count is an error', 'Compare the number of sessions with `total` of the last page.', `${quiet}real = chargeapi.get\ndef short(*a, **k):\n    answer = real(*a, **k)\n    answer.text = answer.text.replace('"total": 13', '"total": 14')\n    return answer\nchargeapi.get = short\ntry:\n    extract(connect(":memory:"), Path("p"))\n    print("no error")\nexcept ApiError:\n    print("ApiError")`, mine(extract, ['    if count != page["total"]:\n        raise ApiError(f"{count} of {page[\'total\']} sessions came")\n', ''])) ] },
  { t: 'build', q: 'Write `load(con, folder)`. It reads the saved pages in order, with `parse_float=Decimal`, and does everything in **one** transaction.\n\nA good session is upserted, but only when its `updated_at` is later, and it leaves `rejects`. A refused one goes into `rejects` with the message and `json.dumps(item, default=str)`. At the end, store the newest `updated_at` of all sessions as the mark. Return the number of good sessions.', start: 'def load(con, folder):\n    ', solution: load, hint: 'For each item: raise the mark with `max`, `try` to parse, and `continue` after a reject. The `with con:` stands around all loops.', done: '11 sessions in the table, 2 set aside with their reasons, and the mark has moved.', checks: [
    check('Good sessions and rejects are stored', '11 go into `sessions` and 2 into `rejects`, with the message of the ValueError. Return 11.', `${filled}print(load(con, folder))\n${all}`, mine(load, ['str(error)', '"bad"'])),
    check('A second load changes nothing', 'Use an upsert, so that known ids are no error.', `${filled}load(con, folder)\nload(con, folder)\n${all}`, mine(load, [py`UPSERT = """INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET station = excluded.station,
        day = excluded.day, wh = excluded.wh, cents = excluded.cents,
        updated_at = excluded.updated_at
    WHERE excluded.updated_at > sessions.updated_at"""`, 'UPSERT = "INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)"'])),
    check('Only a later version wins', 'An older page that is loaded again must not overwrite a newer row. Add the `WHERE` to the upsert.', `${quiet}con = connect(":memory:")\none = ${item}\nfor when, price in [("2026-03-29T00:00:00+00:00", "2.00"), ("2026-03-28T00:00:00+00:00", "1.00")]:\n    save_raw(Path("q"), 1, json.dumps({"sessions": [{**one, "updated_at": when, "price": price}]}))\n    load(con, Path("q"))\nprint(con.execute("SELECT cents FROM sessions").fetchall())`, mine(load, ['\n    WHERE excluded.updated_at > sessions.updated_at', ''])),
    check('A repaired session leaves the rejects', 'When a session that was refused arrives again and is good, delete it from `rejects`.', `${quiet}con = connect(":memory:")\none = ${item}\nfor price in [None, "2.00"]:\n    save_raw(Path("q"), 1, json.dumps({"sessions": [{**one, "price": price}]}))\n    load(con, Path("q"))\n${all}`, mine(load, ['                con.execute("DELETE FROM rejects WHERE id = ?", (item["id"],))\n', ''])),
    check('It is all or nothing', 'When the load stops halfway, neither rows nor the mark may be saved. Put everything into one `with con:`.', `${filled}real = parse\ndef broken(item):\n    if item["id"] == "S-2051":\n        raise KeyError("boom")\n    return real(item)\nparse = broken\ntry:\n    load(con, folder)\nexcept KeyError:\n    print("stopped")\n${all}`, mine(load, ['                count += 1\n', '                con.commit()\n                count += 1\n'])) ] },
  { t: 'build', q: 'Write `run_step(con, day, step, work)`. When `runs` has an `ok` line for this day and step, do nothing.\n\nOtherwise call `work()`, which returns a number. Save `ok` with that number, or on any Exception save `failed`, 0 and the message, and raise it again. Write what happens with `log.info` or `log.error`.', start: 'def run_step(con, day, step, work):\n    ', solution: step, hint: 'First the `SELECT` with `fetchone()` and `return`. Then the `run_step` of lesson 17.', done: 'One function gives every step a history and the power to be skipped.', checks: [
    check('Success and failure are recorded', 'One line for each try, with the day, the step, `ok` or `failed`, the number and the message.', `${quiet}con = connect(":memory:")\nrun_step(con, "d", "a", lambda: 5)\ntry:\n    run_step(con, "d", "b", lambda: 1 / 0)\nexcept ZeroDivisionError:\n    pass\ncon.rollback()\nprint(con.execute("SELECT * FROM runs").fetchall())`, mine(step, ['(day, step, str(error))', '(day, step, "error")'])),
    check('The error goes on', 'After saving `failed`, write `raise`.', `${quiet}con = connect(":memory:")\ntry:\n    run_step(con, "d", "b", lambda: 1 / 0)\n    print("swallowed")\nexcept ZeroDivisionError:\n    print("raised")`, mine(step, ['        raise\n', '        return\n'])),
    check('A finished step is skipped', 'Skip only for the same day and step with `ok`. A failed step runs again.', `${quiet}con = connect(":memory:")\nfor day, name, value in [("d", "a", 1), ("d", "a", 2), ("e", "a", 3), ("d", "b", 4)]:\n    run_step(con, day, name, lambda: value)\ntry:\n    run_step(con, "f", "a", lambda: 1 / 0)\nexcept ZeroDivisionError:\n    pass\nrun_step(con, "f", "a", lambda: 9)\n${runLines}`, mine(step, [" AND status = 'ok'", ''])) ] },
  { t: 'build', q: 'Write `run_pipeline(con, day, home)`. The raw folder is `home / "raw" / day`. Run the steps `extract` and `load` with `run_step`, in this order. After a failed step, return False and run nothing else. Return True when both are done.', start: 'def run_pipeline(con, day, home):\n    ', solution: pipeline, hint: 'A list of two tuples with a name and a `lambda`, and a `try` inside the loop.', done: 'A second call on the same day skips what worked, and starts at what failed.', checks: [
    check('A good night loads everything', 'Both steps run, 13 sessions are extracted and 11 loaded.', `${quiet}con = connect(":memory:")\nprint(run_pipeline(con, "2026-03-30", Path(".")))\nprint(con.execute("SELECT COUNT(*) FROM sessions").fetchone())\nprint(Path("raw/2026-03-30/page_005.json").exists())`, mine(pipeline, ['home / "raw" / day', 'home / "raw"'])),
    check('A failed extract stops the run', 'When the server is down, return False, and do not run `load`.', `${quiet}con = connect(":memory:")\nchargeapi.trouble = {n: 500 for n in range(99)}\nprint(run_pipeline(con, "d", Path(".")))\nprint(len(chargeapi.calls))`, mine(pipeline, ['            return False\n', '            pass\n'])),
    check('The next try resumes at the failed step', 'Extract worked, load failed. The second call must not fetch again.', `${quiet}con = connect(":memory:")\nreal = parse\ndef parse(item):\n    raise KeyError("boom")\nprint(run_pipeline(con, "d", Path(".")), len(chargeapi.calls))\nparse = real\nprint(run_pipeline(con, "d", Path(".")), len(chargeapi.calls))\n${runLines}`, mine(pipeline, ['            run_step(con, day, name, work)', '            work()'])) ] },
  { t: 'build', q: 'Write `health(con, now)`. It returns a list of problems: `no sessions at all`, or `newest data is 30 hours old` when the newest `updated_at` is more than 24 full hours old. Then one line per reject, in order of id: `S-2048 set aside: unknown station AW-09`.', start: 'def health(con, now):\n    ', solution: health, hint: 'Like lesson 20. `int(age.total_seconds() // 3600)` gives the full hours.', done: 'The morning report now says what needs a person.', checks: [
    check('Rejects are reported', 'One line per reject, sorted by id, with the reason.', `${filled}load(con, folder)\nprint(health(con, datetime.fromisoformat(chargeapi.now)))`, mine(health, ['"SELECT id, reason FROM rejects ORDER BY id"', '"SELECT id, reason FROM rejects ORDER BY id LIMIT 1"'])),
    check('Old data is reported', 'More than 24 hours gives the message with the number of full hours. Exactly 24 is fine.', `${filled}load(con, folder)\nfor when in ["2026-03-30T19:30:06+00:00", "2026-03-31T20:00:00+00:00", "2026-04-02T19:30:06+00:00"]:\n    print(health(con, datetime.fromisoformat(when))[0])`, mine(health, ['hours > 24', 'hours >= 24'])),
    check('An empty database is reported', 'Without sessions, the list holds `no sessions at all`.', 'print(health(connect(":memory:"), datetime.fromisoformat(chargeapi.now)))', mine(health, ['        problems.append("no sessions at all")', '        pass'])) ] },
  { t: 'build', q: 'Write `locked(path, job)`. Create the lock file at `path` (a Path) with mode `"x"`. When it exists, log an error and return False. Otherwise return what `job()` returns, and remove the file in every case.', start: 'def locked(path, job):\n    ', solution: locked, hint: '`path.open("x").close()` creates it. Then `try: return job()` and `finally:`.', done: 'Two runs can no longer work at the same time.', checks: [
    check('The job runs and its result comes back', 'Return `job()`, and remove the lock afterwards.', 'p = Path("a.lock")\nprint(locked(p, lambda: "locked" if p.exists() else "open"), p.exists())', mine(locked, ['return job()', 'job()\n        return True'])),
    check('A second run is refused', 'When the file is there, return False without calling the job.', 'logging.disable()\np = Path("a.lock")\np.write_text("x")\nprint(locked(p, lambda: print("ran")), p.exists())', mine(locked, ['path.open("x")', 'path.open("w")'])),
    check('An error does not leave the lock', 'Remove the file in a `finally` block.', 'p = Path("a.lock")\ntry:\n    locked(p, lambda: 1 / 0)\nexcept ZeroDivisionError:\n    print("raised", p.exists())', mine(locked, ['    try:\n        return job()\n    finally:\n        path.unlink()', '    result = job()\n    path.unlink()\n    return result'])) ] },
  { t: 'build', q: 'The last step. `report(con)` is typed for you. Write `main(now, home=Path("."))`.\n\nIt sets up logging at level INFO to `sys.stdout` with the format `%(levelname)s %(message)s`, makes `home`, and connects to `home / "amberway.db"`. It runs `run_pipeline` for the day of `now` inside `locked` with `home / "amberway.lock"`. When that fails, return 1. Otherwise log each problem of `health` as a warning, call `report`, and return 0. Close the connection in every case.', given: main.slice(0, main.indexOf('def main')).trimEnd(), start: 'def main(now, home=Path(".")):\n    ', solution: main.slice(main.indexOf('def main')), hint: 'The day is `now.date().isoformat()`. A `try` with `finally: con.close()` around everything after `connect`.', done: 'Your pipeline is complete. Download it, and run it twice: the second run finds its work done and changes nothing.', demo: 'os.environ["AMBERWAY_KEY"] = "demo-key-417"\nmain(datetime.fromisoformat(chargeapi.now))', checks: [
    check('A good run reports and returns 0', 'Print the warnings and the report, and return 0.', 'os.environ["AMBERWAY_KEY"] = "demo-key-417"\nprint(main(datetime.fromisoformat(chargeapi.now), Path("h")))\nprint(Path("h/amberway.db").exists(), Path("h/amberway.lock").exists())', mine(main.slice(main.indexOf('def main')), ['log.warning(problem)', 'log.info(problem)'])),
    check('A failed run returns 1', 'When `run_pipeline` or the lock says False, return 1 and print no report.', 'os.environ["AMBERWAY_KEY"] = "wrong"\nprint(main(datetime.fromisoformat(chargeapi.now)))', mine(main.slice(main.indexOf('def main')), ['        if not ok:\n            return 1\n', ''])),
    check('A second run changes nothing', 'Running again on the same day skips both steps, and the numbers stay.', 'os.environ["AMBERWAY_KEY"] = "demo-key-417"\nmain(datetime.fromisoformat(chargeapi.now))\nmain(datetime.fromisoformat(chargeapi.now))\ncon = connect("amberway.db")\nprint(con.execute("SELECT COUNT(*), SUM(cents) FROM sessions").fetchone())\nprint(len(chargeapi.calls))', mine(main.slice(main.indexOf('def main')), ['    day = now.date().isoformat()', '    day = now.date().isoformat() + str(len(chargeapi.calls))'])),
    check('Only one run at a time', 'Use `locked`, so that a run that finds the lock returns 1.', 'os.environ["AMBERWAY_KEY"] = "demo-key-417"\nPath("amberway.lock").write_text("x")\nprint(main(datetime.fromisoformat(chargeapi.now)))', mine(main.slice(main.indexOf('def main')), [py`        ok = locked(home / "amberway.lock",
                    lambda: run_pipeline(con, day, home))`, py`        ok = run_pipeline(con, day, home)`])) ] },
]) }

export const unit6: Unit = { title: 'Your pipeline', lessons: [practice, build] }
