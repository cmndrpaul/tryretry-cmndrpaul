import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { py } from './data.ts'

const day27 = 'inbox/gridley_2026-03-27.csv'
const old = { 'old.csv': `session;station;kwh;price
G-288;GR-1;14,20;5,68
G-289;GR-2
G-290;GR-1;9,00;3,60
` }
const lines = { 'events.jsonl': `{"station": "AW-01", "event": "free"}
{"station": "AW-02", "event": "charging"}

{"station": "AW-03", "event": "chargi
{"station": "AW-01", "event": "charging"}
` }

export const unit1: Unit = { title: 'From a file to clean records', lessons: [
  { id: 'pipelines-1', title: 'What a pipeline is', summary: 'Extract, transform, load', steps: [
    read('The same work every morning', 'You start at **Amberway**, a company with charging stations for electric cars. Each morning, Ines Duarte copies yesterday\'s charging sessions from three places into one table by hand.\n\nA **pipeline** is a program that does this without her. It has three parts. **Extract** gets the data. **Transform** cleans it. **Load** puts it where people use it.', py`def extract():
    return ["S-2041, 39 ", "S-2042, 52"]

def transform(lines):
    pairs = [line.split(",") for line in lines]
    return [(name, int(minutes)) for name, minutes in pairs]

def load(rows, table):
    table.extend(rows)

table = []
load(transform(extract()), table)
print(table)`),
    { t: 'match', q: 'Which part of the pipeline does each job?', bank: ['Extract', 'Transform', 'Load', 'None of them'], rows: [
      { label: 'Download the file that a partner sent', answer: 'Extract', why: 'It gets the data from the place where it is made.' },
      { label: 'Turn the text "16,40" into a number', answer: 'Transform', why: 'The data is here already. Now it gets a clean form.' },
      { label: 'Write the rows into the database', answer: 'Load', why: 'This puts the data where people use it.' },
      { label: 'Decide where to build the next station', answer: 'None of them', why: 'A person does that, with the data that the pipeline delivered.' } ], done: 'Many tools call this **ETL**, after the three first letters.' },
    write('A partner company, Gridley, also has stations. Its rows come as dictionaries full of text.\n\nWrite `transform(rows)`. It returns a list of tuples with the session and the minutes as a whole number, such as `("G-301", 42)`.', { start: py`def transform(rows):
    

rows = [{"session": "G-301", "minutes": "42"},
        {"session": "G-302", "minutes": "31"}]
print(transform(rows))`, solution: py`def transform(rows):
    return [(row["session"], int(row["minutes"])) for row in rows]

rows = [{"session": "G-301", "minutes": "42"},
        {"session": "G-302", "minutes": "31"}]
print(transform(rows))`, hint: 'A comprehension with a tuple in front: the session, then `int(...)` of the minutes.', done: 'A transform is a function from old rows to new rows. It reads no file and writes no table, so you can test it with two rows.', probe: { code: 'print(transform([{"session": "G-9", "minutes": "7"}]), transform([]))', why: 'We tried other rows, and also an empty list. Build the result from `rows`.' }, mistakes: [
      [/\(row\["session"\],\s*row\["minutes"\]\)/, 'The minutes are still text. Put `int(...)` around them, so that the database can add them up.', py`def transform(rows):
    return [(row["session"], row["minutes"]) for row in rows]

rows = [{"session": "G-301", "minutes": "42"},
        {"session": "G-302", "minutes": "31"}]
print(transform(rows))`],
      [/def transform[^\n]*\n\s+for[^\n]*\n\s+return/, 'The `return` is inside the loop, so the function stops after the first row. Collect all rows first.', py`def transform(rows):
    for row in rows:
        return [(row["session"], int(row["minutes"]))]

rows = [{"session": "G-301", "minutes": "42"},
        {"session": "G-302", "minutes": "31"}]
print(transform(rows))`] ] }),
    read('Clean before, or after?', 'You can clean the data in Python before you load it. That is ETL.\n\nYou can also load it as it came and clean it inside the database with SQL. That is **ELT**. It is common in large companies, because a data warehouse can clean billions of rows quickly, and the original stays there for new questions.\n\nThis course does some of both: we keep the original, clean in Python, and do the last part in SQL.'),
    ask('A company loads every file unchanged into its warehouse. Later, SQL builds clean tables from it. What is that?', [
      ['ELT', 'Right. Load comes before transform. A mistake in the SQL can be repaired later, because the original rows are still there.'],
      ['ETL', 'In ETL, the data is cleaned before it is loaded. Here the letters T and L change places.'],
      ['No pipeline at all', 'It still moves data from a source to people without handwork. Only the order of the parts is different.'] ]),
    read('Every night, or every second', 'A **batch** pipeline works in portions: once a night, it takes all sessions of the day. Most reports need nothing else, and a batch can be repeated.\n\nA **streaming** pipeline handles each event as it happens, for example to stop a stolen card at once. It never ends, so it is harder to build and to repair.\n\nStart with batch. Ask "who does something with this data within a minute?" If nobody does, you need no stream.'),
    ask('Which wish needs a stream, and not a batch every night?', [
      ['Switch a station off within seconds when it gets too hot', 'Right. Somebody, or something, reacts at once. A report of tomorrow morning would come too late.'],
      ['Send each town its bill at the end of the month', 'A bill per month can wait for the night. A batch is simpler here, and you can run it again.'],
      ['Show on Monday how much energy was sold last week', 'Nobody reacts within a minute. The nightly batch has all the data by Monday.'] ]),
    order('Put the run in order. It adds up the minutes of all sessions of 27 March and prints the table.', 'Each line needs the one before it. In lesson 16, a program will find such an order by itself.', [
      [`lines = open("${day27}", encoding="utf-8").read().splitlines()`, 'Extract: nothing can begin before the text is here. `.splitlines()` cuts it into lines.'],
      ['rows = [line.split(";") for line in lines[1:]]', 'Transform, first half: it needs `lines`, and skips the header.'],
      ['minutes = [int(row[3]) for row in rows]', 'Transform, second half: it needs `rows`. The minutes are the fourth column.'],
      ['table = {"2026-03-27": sum(minutes)}', 'Load: the table needs the finished numbers.'],
      ['print(table)', 'Last of all, somebody looks at the table.'] ]),
    fix('The file did not arrive. But this pipeline reports `0 sessions`, and everybody believes that nobody charged a car.\n\n"No file" is not the same as "no sessions". Let `extract` raise the error, so that the program prints `Failed: 2026-03-31.csv is missing`.', { start: py`from pathlib import Path

def extract(name):
    path = Path(name)
    if not path.exists():
        return []
    return path.read_text(encoding="utf-8").split("\n")

try:
    rows = extract("2026-03-31.csv")
    print(len(rows), "sessions")
except FileNotFoundError as error:
    print("Failed:", error)`, solution: py`from pathlib import Path

def extract(name):
    path = Path(name)
    if not path.exists():
        raise FileNotFoundError(f"{name} is missing")
    return path.read_text(encoding="utf-8").split("\n")

try:
    rows = extract("2026-03-31.csv")
    print(len(rows), "sessions")
except FileNotFoundError as error:
    print("Failed:", error)`, hint: 'Replace `return []` by a `raise` with the message.', done: 'A pipeline that stops loudly is a small problem. One that delivers wrong numbers quietly is a big one. This is the most important rule of the course.', probe: { code: py`Path("a.csv").write_text("x\ny", encoding="utf-8")
print(extract("a.csv"))
try:
    extract("b.csv")
except FileNotFoundError as e:
    print(e)`, why: 'We tried a file that exists and another one that does not. The first must be read as before, and the message must hold the name that was asked for.' }, mistakes: [
      [/print\([^\n]*missing/, 'The function prints the message, but then the program goes on. Use `raise`, so that nobody works with rows that are not there.', py`from pathlib import Path

def extract(name):
    path = Path(name)
    if not path.exists():
        print(f"{name} is missing")
        return []
    return path.read_text(encoding="utf-8").split("\n")

try:
    rows = extract("2026-03-31.csv")
    print(len(rows), "sessions")
except FileNotFoundError as error:
    print("Failed:", error)`] ] }) ] },

  { id: 'pipelines-2', title: 'Files that are not perfect', summary: 'Encodings, separators, missing columns', steps: [
    read('A file is made of bytes', 'You know `encoding="utf-8"`. Older programs still write other encodings, such as `cp1252` from Windows.\n\nReading a cp1252 file as UTF-8 usually stops with an error. That is good luck. Reading a UTF-8 file as cp1252 often gives **no error**, only wrong letters.\n\nSo try UTF-8 first, and the older one only when that fails.', py`from pathlib import Path

file = Path("stations.txt")
file.write_text("Lärchenweg", encoding="cp1252")
try:
    print(file.read_text(encoding="utf-8"))
except UnicodeDecodeError as error:
    print("Error:", error.reason)

file.write_text("Lärchenweg", encoding="utf-8")
print(file.read_text(encoding="cp1252"))`),
    write('Write `read_text(path)`. It reads the file as `utf-8-sig`, which also removes the invisible mark of Excel. When that raises a UnicodeDecodeError, it reads the file as `cp1252`.', { start: py`from pathlib import Path

def read_text(path):
    

Path("new.csv").write_text("station\nLärchenweg", encoding="utf-8-sig")
Path("old.csv").write_text("station\nLärchenweg", encoding="cp1252")
print(read_text(Path("new.csv")))
print(read_text(Path("old.csv")))`, solution: py`from pathlib import Path

def read_text(path):
    try:
        return path.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError:
        return path.read_text(encoding="cp1252")

Path("new.csv").write_text("station\nLärchenweg", encoding="utf-8-sig")
Path("old.csv").write_text("station\nLärchenweg", encoding="cp1252")
print(read_text(Path("new.csv")))
print(read_text(Path("old.csv")))`, hint: 'Return the text inside the `try`. In the `except`, return the same with the other encoding.', done: 'The strict encoding comes first. If you know what the partner uses, agree on it in writing. Trying is the second best way.', probe: { code: 'print(repr(read_text(Path("new.csv"))), repr(read_text(Path("old.csv"))))', why: 'We looked at the text with `repr`. The invisible mark at the start must be gone, so use `utf-8-sig`.' }, mistakes: [
      [/try:\s*\n\s+return[^\n]*cp1252/, 'With `cp1252` first, a UTF-8 file gives wrong letters and no error, so the second way is never tried. Start with `utf-8-sig`.', py`from pathlib import Path

def read_text(path):
    try:
        return path.read_text(encoding="cp1252")
    except UnicodeDecodeError:
        return path.read_text(encoding="utf-8-sig")

Path("new.csv").write_text("station\nLärchenweg", encoding="utf-8-sig")
Path("old.csv").write_text("station\nLärchenweg", encoding="cp1252")
print(read_text(Path("new.csv")))
print(read_text(Path("old.csv")))`],
      [/errors\s*=\s*["'](ignore|replace)/, 'With `errors=`, letters disappear or turn into question marks, and nobody notices. Use the right encoding instead.', py`from pathlib import Path

def read_text(path):
    return path.read_text(encoding="utf-8-sig", errors="ignore")

Path("new.csv").write_text("station\nLärchenweg", encoding="utf-8-sig")
Path("old.csv").write_text("station\nLärchenweg", encoding="cp1252")
print(read_text(Path("new.csv")))
print(read_text(Path("old.csv")))`] ] }),
    read('Rows that are too short or too long', '`csv.DictReader` never complains. When a row has too few values, the missing ones become `None`. When it has too many, the extra ones land in a list under the key `None`.\n\nBoth mean that something went wrong. Often a file was cut off, or a text has a separator in it without quotes.\n\nThe reader also takes a list of lines from `.splitlines()`, so you can try it without a file.', py`import csv

text = """session;kwh;price
G-1;14,20;5,68
G-2;9,00
G-3;8,00;3,20;oops"""

for row in csv.DictReader(text.splitlines(), delimiter=";"):
    print(row)`),
    says('What does this print?', py`import csv
text = "session;kwh\nG-7"
rows = list(csv.DictReader(text.splitlines(), delimiter=";"))
print(rows[0]["kwh"])`, [
      ['None', 'Right. There is a header for kwh, but the row ended too early. A later `.replace(",", ".")` on it would stop with a confusing error.'],
      ['An empty line', 'An empty text would come from `G-7;`, with a separator. Without it, there is no value at all, and that is None.'],
      ['KeyError', 'The key exists, because the header names it. Only the value is missing.'] ]),
    read('Look at the header first', 'The sender may rename or drop a column without telling you. If you notice it at row 1, the message is clear. If you notice it somewhere in the middle, you search for an hour.\n\n`reader.fieldnames` holds the names from the first line. With sets, you find out what is missing.', py`import csv

text = "session;kWh;price\nG-1;14,20;5,68"
reader = csv.DictReader(text.splitlines(), delimiter=";")

needed = {"session", "kwh", "price"}
missing = needed - set(reader.fieldnames)
print(sorted(missing))
print(reader.fieldnames)`),
    write('Write `read_rows(text)`. The values are separated by `;`. It returns the rows as a list of dictionaries.\n\nWhen columns from `NEEDED` are missing, it raises a ValueError such as `Missing columns: kwh, price`, with the names from A to Z.', { start: py`import csv

NEEDED = {"session", "kwh", "price"}

def read_rows(text):
    

print(read_rows("session;kwh;price\nG-1;14,20;5,68"))
try:
    read_rows("session;energy\nG-1;14,20")
except ValueError as error:
    print(error)`, solution: py`import csv

NEEDED = {"session", "kwh", "price"}

def read_rows(text):
    reader = csv.DictReader(text.splitlines(), delimiter=";")
    missing = NEEDED - set(reader.fieldnames)
    if missing:
        raise ValueError(f"Missing columns: {', '.join(sorted(missing))}")
    return list(reader)

print(read_rows("session;kwh;price\nG-1;14,20;5,68"))
try:
    read_rows("session;energy\nG-1;14,20")
except ValueError as error:
    print(error)`, hint: 'Make the reader, then `NEEDED - set(reader.fieldnames)`. `", ".join(sorted(...))` makes the text of the names.', done: 'A new column does no harm, so it is allowed. Only what you need and do not get is an error.', probe: { code: py`print(read_rows("station;price;session;kwh\nGR-1;1,00;G-5;2,00"))
try:
    read_rows("kwh\n1")
except ValueError as e:
    print(e)`, why: 'We tried a file with an extra column in another order, which is fine, and one with only `kwh`. Compare the header with `NEEDED` as sets.' }, mistakes: [
      [/set\(reader\.fieldnames\)\s*-\s*NEEDED/, 'This finds the columns that are extra, such as `energy`. Turn it around: what you need, minus what is there.', py`import csv

NEEDED = {"session", "kwh", "price"}

def read_rows(text):
    reader = csv.DictReader(text.splitlines(), delimiter=";")
    missing = set(reader.fieldnames) - NEEDED
    if missing:
        raise ValueError(f"Missing columns: {', '.join(sorted(missing))}")
    return list(reader)

print(read_rows("session;kwh;price\nG-1;14,20;5,68"))
try:
    read_rows("session;energy\nG-1;14,20")
except ValueError as error:
    print(error)`],
      [/fieldnames\s*!=|!=\s*NEEDED|set\(reader\.fieldnames\)\s*==|NEEDED\s*==/, 'This also refuses a file with one more column, and it cannot name what is missing. Take one set away from the other.', py`import csv

NEEDED = {"session", "kwh", "price"}

def read_rows(text):
    reader = csv.DictReader(text.splitlines(), delimiter=";")
    if set(reader.fieldnames) != NEEDED:
        raise ValueError("Missing columns")
    return list(reader)

print(read_rows("session;kwh;price\nG-1;14,20;5,68"))
try:
    read_rows("session;energy\nG-1;14,20")
except ValueError as error:
    print(error)`] ] }),
    write('Most senders use `,` between the values, some use `;`. Write `delimiter_of(text)`. It returns the one that appears more often in the **first line**. When both appear equally often, it returns `,`.\n\n`text.count(";")` counts a character in a text.', { start: py`def delimiter_of(text):
    

print(delimiter_of("session;kwh;price\nG-1;14,20;5,68;1,2,3,4"))
print(delimiter_of("session,kwh,price\nG-1,14.20,5.68"))`, solution: py`def delimiter_of(text):
    header = text.split("\n")[0]
    if header.count(";") > header.count(","):
        return ";"
    return ","

print(delimiter_of("session;kwh;price\nG-1;14,20;5,68;1,2,3,4"))
print(delimiter_of("session,kwh,price\nG-1,14.20,5.68"))`, hint: 'Take the header first, with `text.split("\\n")[0]`. Then compare the two counts.', done: 'The header is the safest place to look, because names of columns rarely have a comma in them. The numbers below are full of them.', probe: { code: 'print(delimiter_of("session"), delimiter_of("a;b\\n1,2;3,4;5,6"), delimiter_of("a,b\\n1;2;3,4"))', why: 'We tried other files, one of them with a single column. Count only in the first line, and return `,` when the counts are equal.' }, mistakes: [
      [/text\.count\(/, 'This counts in the whole file. The numbers there have commas too, so the first file looks like a comma file. Count in the header only.', py`def delimiter_of(text):
    if text.count(";") > text.count(","):
        return ";"
    return ","

print(delimiter_of("session;kwh;price\nG-1;14,20;5,68;1,2,3,4"))
print(delimiter_of("session,kwh,price\nG-1,14.20,5.68"))`] ] }),
    fix('`old.csv` was cut off in one row, so this stops in the middle. Print the good rows as before, and for a row with a missing value print the line of the file, such as `Line 3 is cut off`. The header is line 1.', { files: old, start: py`import csv

with open("old.csv", encoding="utf-8", newline="") as f:
    for number, row in enumerate(csv.DictReader(f, delimiter=";"), start=2):
        print(row["session"], row["price"].replace(",", "."))`, solution: py`import csv

with open("old.csv", encoding="utf-8", newline="") as f:
    for number, row in enumerate(csv.DictReader(f, delimiter=";"), start=2):
        if None in row.values():
            print(f"Line {number} is cut off")
        else:
            print(row["session"], row["price"].replace(",", "."))`, hint: 'A missing value is `None`. `None in row.values()` asks whether there is one.', done: 'The good rows go on, and the bad one is named with its place in the file. Somebody can look it up and ask for it again.', must: [{ has: /None|\bnot\b/, why: 'The output is right for this file. Decide by the missing value, so that it works for other files too.' }], mistakes: [
      [/except\s*(\w+)?\s*:/, 'An `except` here would also hide other mistakes. Ask directly whether a value is missing: `if None in row.values():`.', py`import csv

with open("old.csv", encoding="utf-8", newline="") as f:
    for number, row in enumerate(csv.DictReader(f, delimiter=";"), start=2):
        try:
            print(row["session"], row["price"].replace(",", "."))
        except:
            print("Problem")`] ] }) ] },

  { id: 'pipelines-3', title: 'JSON and JSON Lines', summary: 'Data with a shape, one object per line', steps: [
    read('Numbers from JSON', 'Web APIs mostly answer in JSON. Two things matter for a pipeline.\n\nNumbers with a point become **floats**, and you know that floats are only almost right. With `parse_float=Decimal`, Python makes exact Decimals instead.\n\nA value can also be missing or `null`. `item.get("end")` gives None in both cases, and `item["end"]` stops with a KeyError only when the key is missing.', py`import json
from decimal import Decimal

text = '{"id": "S-2041", "kwh": 18.4, "end": null}'
print(json.loads(text)["kwh"] * 3)

item = json.loads(text, parse_float=Decimal)
print(item["kwh"] * 3)
print(item["end"], item.get("price"))`),
    write('An answer has the station inside the session. Write `flatten(text)`. It returns one flat dictionary per session, with the keys `id`, `station` (the code) and `kwh` as a Decimal.\n\nA session without `kwh` is still running. It gets None.', { start: py`import json
from decimal import Decimal

def flatten(text):
    

text = """{"sessions": [
  {"id": "S-1", "station": {"code": "AW-01"}, "kwh": 18.4},
  {"id": "S-2", "station": {"code": "AW-02"}}]}"""
for row in flatten(text):
    print(row)`, solution: py`import json
from decimal import Decimal

def flatten(text):
    data = json.loads(text, parse_float=Decimal)
    return [{"id": s["id"], "station": s["station"]["code"],
             "kwh": s.get("kwh")} for s in data["sessions"]]

text = """{"sessions": [
  {"id": "S-1", "station": {"code": "AW-01"}, "kwh": 18.4},
  {"id": "S-2", "station": {"code": "AW-02"}}]}"""
for row in flatten(text):
    print(row)`, hint: 'The list is in `data["sessions"]`. The code is one level deeper: `s["station"]["code"]`. Use `.get("kwh")` for the value that may be missing.', done: 'A table has rows and columns, so nested data must become flat before it is loaded. `id` and `station` use square brackets on purpose: without them, a session is broken, and you want to know.', probe: { code: py`print(flatten('{"sessions": []}'), flatten('{"sessions": [{"id": "S-9", "station": {"code": "AW-03"}, "kwh": 0.1}]}'))`, why: 'We tried other answers, and one of them had no sessions. Work with `data["sessions"]`, and read the numbers with `parse_float=Decimal`.' }, mistakes: [
      [/s\["kwh"\]/, 'S-2 has no `kwh` yet, so this stops with a KeyError. Use `s.get("kwh")`.', py`import json
from decimal import Decimal

def flatten(text):
    data = json.loads(text, parse_float=Decimal)
    return [{"id": s["id"], "station": s["station"]["code"],
             "kwh": s["kwh"]} for s in data["sessions"]]

text = """{"sessions": [
  {"id": "S-1", "station": {"code": "AW-01"}, "kwh": 18.4},
  {"id": "S-2", "station": {"code": "AW-02"}}]}"""
for row in flatten(text):
    print(row)`],
      [/json\.loads\(\s*text\s*\)/, 'The energy is a float now. Add `parse_float=Decimal`, so that it stays exact.', py`import json
from decimal import Decimal

def flatten(text):
    data = json.loads(text)
    return [{"id": s["id"], "station": s["station"]["code"],
             "kwh": s.get("kwh")} for s in data["sessions"]]

text = """{"sessions": [
  {"id": "S-1", "station": {"code": "AW-01"}, "kwh": 18.4},
  {"id": "S-2", "station": {"code": "AW-02"}}]}"""
for row in flatten(text):
    print(row)`] ] }),
    read('One object per line', 'A normal JSON file is one big list. You must read all of it to use any of it, and one missing bracket breaks everything.\n\n**JSON Lines** has one complete JSON object on each line. The files end in `.jsonl`. You can add a line without touching the others, and read a huge file line by line.\n\nLogs and raw data in pipelines often use it.', py`import json

events = [{"station": "AW-01", "event": "free"},
          {"station": "AW-02", "event": "charging"}]

with open("log.jsonl", "a", encoding="utf-8") as f:
    for event in events:
        f.write(json.dumps(event) + "\n")

with open("log.jsonl", encoding="utf-8") as f:
    for line in f:
        print(json.loads(line)["event"])`),
    gap('Add one event to a JSON Lines file.', py`import json
with open("log.jsonl", "___", encoding="utf-8") as f:
    f.write(json.___({"station": "AW-03"}) + ___)
print(open("log.jsonl", encoding="utf-8").read())`, 'One object, one line, and the older lines stay as they are.', [
      [['a', 'It adds at the end.'], ['w', 'That empties the file first, and all older events are gone.'], ['r', 'That opens the file for reading only.']],
      [['dumps', 'It makes a text on one line.'], ['loads', 'That goes the other way, from text to data.'], ['dump', 'Without the `s`, it wants an open file as well.']],
      [[py`"\n"`, 'Each object ends with a line break.'], ['""', 'The next object would then stand on the same line, and nobody could read either of them.'], ['","', 'JSON Lines has no commas between the objects. Each line stands alone.']] ]),
    ask('The program crashes while it adds line 5,001 to a file. What can you still read?', [
      ['With JSON Lines, the first 5,000 lines', 'Right. Each line is complete on its own. Only the last one may be cut off.'],
      ['With one big JSON list, the first 5,000 objects', 'The closing bracket is missing, so `json.loads` refuses the whole file.'],
      ['Nothing, in both cases', 'In JSON Lines, every finished line can be read by itself.'] ]),
    write('`events.jsonl` has an empty line and a line that was cut off.\n\nWrite `read_jsonl(path)`. It returns two lists: the good objects, and the numbers of the lines that cannot be read. Empty lines are skipped, but they count as lines. Broken JSON raises a `json.JSONDecodeError`.', { files: lines, start: py`import json

def read_jsonl(path):
    good, bad = [], []
    

good, bad = read_jsonl("events.jsonl")
print(len(good), "good, bad lines:", bad)`, solution: py`import json

def read_jsonl(path):
    good, bad = [], []
    with open(path, encoding="utf-8") as f:
        for number, line in enumerate(f, start=1):
            if not line.strip():
                continue
            try:
                good.append(json.loads(line))
            except json.JSONDecodeError:
                bad.append(number)
    return good, bad

good, bad = read_jsonl("events.jsonl")
print(len(good), "good, bad lines:", bad)`, hint: 'Loop with `enumerate(f, start=1)`. Go on only `if line.strip():`. The `try` around `json.loads(line)` stands inside the loop.', done: 'The solution uses `continue`, which jumps to the next round of the loop. An `if line.strip():` around the rest does the same.', probe: { code: py`open("b.jsonl", "w").write('\n[1]\noops\n\n{"a": 2}\n')
print(read_jsonl("b.jsonl"))`, why: 'We tried another file. Its first line is empty, line 3 is broken, and line 5 is good. Count every line, also the empty ones.' }, mistakes: [
      [/try:\s*\n\s+for\b|try:\s*\n\s+with\b/, 'The `try` stands around the whole loop, so the first bad line ends the reading. Put it inside the loop.', py`import json

def read_jsonl(path):
    good, bad = [], []
    try:
        with open(path, encoding="utf-8") as f:
            for number, line in enumerate(f, start=1):
                if line.strip():
                    good.append(json.loads(line))
    except json.JSONDecodeError:
        bad.append(number)
    return good, bad

good, bad = read_jsonl("events.jsonl")
print(len(good), "good, bad lines:", bad)`],
      [/^(?![\s\S]*(strip|isspace|== ?"\\n"))/, 'The empty line lands among the bad ones, because an empty text is not JSON. Skip it with `if line.strip():`.', py`import json

def read_jsonl(path):
    good, bad = [], []
    with open(path, encoding="utf-8") as f:
        for number, line in enumerate(f, start=1):
            try:
                good.append(json.loads(line))
            except json.JSONDecodeError:
                bad.append(number)
    return good, bad

good, bad = read_jsonl("events.jsonl")
print(len(good), "good, bad lines:", bad)`] ] }),
    fix('This writes a file that nobody can read as JSON Lines, because every object takes four lines. Fix `save`, so that the program prints `2 lines`.', { start: py`import json

def save(items, path):
    with open(path, "w", encoding="utf-8") as f:
        for item in items:
            f.write(json.dumps(item, indent=2) + "\n")

save([{"id": "S-1", "kwh": 18.4}, {"id": "S-2", "kwh": 9}], "raw.jsonl")
text = open("raw.jsonl", encoding="utf-8").read()
print(len(text.splitlines()), "lines")`, solution: py`import json

def save(items, path):
    with open(path, "w", encoding="utf-8") as f:
        for item in items:
            f.write(json.dumps(item) + "\n")

save([{"id": "S-1", "kwh": 18.4}, {"id": "S-2", "kwh": 9}], "raw.jsonl")
text = open("raw.jsonl", encoding="utf-8").read()
print(len(text.splitlines()), "lines")`, hint: 'One setting makes the output pretty for people. Here, a program reads it.', done: '`indent` is for files that people read. Without it, `dumps` always stays on one line, because a line break inside a text is written as two characters.', probe: { code: py`save([{"note": "two\nlines"}], "b.jsonl")
print([json.loads(line) for line in open("b.jsonl")])`, why: 'We saved another object and read the file line by line. Each line must be one complete object.' }, mistakes: [
      [/\+\s*""|dumps\(item\)\s*\)/, 'Now all objects stand on one line. Keep the line break after each one.', py`import json

def save(items, path):
    with open(path, "w", encoding="utf-8") as f:
        for item in items:
            f.write(json.dumps(item))

save([{"id": "S-1", "kwh": 18.4}, {"id": "S-2", "kwh": 9}], "raw.jsonl")
text = open("raw.jsonl", encoding="utf-8").read()
print(len(text.splitlines()), "lines")`] ] }) ] },

  { id: 'pipelines-4', title: 'Clean records', summary: 'Types, exact money, empty values', steps: [
    read('Whole cents', 'You know that floats are only almost right. SQLite has no exact type for decimals, so many pipelines store money as **whole cents**: 7.36 becomes 736. Whole numbers are exact everywhere, and they add up exactly.\n\nEnergy works in the same way: 18.4 kWh is 18,400 Wh.\n\nMake the number from the text with Decimal, never with float.', py`from decimal import Decimal

print(int(Decimal("7.36") * 100))
print(int(Decimal("18.4") * 1000))

cents = 736 + 990 + 448
print(f"{cents / 100:.2f} euros")`),
    says('A price goes through a float. What does this print?', py`price = "4.35"
print(int(float(price) * 100))`, [
      ['434', 'Right. The float gives 434.99999999999994, and `int` cuts off the rest. One cent is gone, and nothing complains.'],
      ['435', 'That is the true price. But the float product is a tiny bit too small, and `int` always cuts down.'],
      ['435.0', '`int` gives a whole number, without a point. And here, it is one too low.'] ]),
    write('Write `to_cents(text)`. It reads `"7.36"` and also `"7,36"`, and returns 736.\n\nA text that is no number raises a ValueError such as `Not a price: free`. So does a price with more than two decimals, such as `"7.365"`, because half a cent cannot be stored.', { start: py`from decimal import Decimal, InvalidOperation

def to_cents(text):
    

for text in ["7.36", "11,00", "5", "free", "7.365"]:
    try:
        print(to_cents(text))
    except ValueError as error:
        print(error)`, solution: py`from decimal import Decimal, InvalidOperation

def to_cents(text):
    try:
        cents = Decimal(text.replace(",", ".")) * 100
    except InvalidOperation as error:
        raise ValueError(f"Not a price: {text}") from error
    if cents != int(cents):
        raise ValueError(f"Not a price: {text}")
    return int(cents)

for text in ["7.36", "11,00", "5", "free", "7.365"]:
    try:
        print(to_cents(text))
    except ValueError as error:
        print(error)`, hint: 'Replace the comma by a point, make a Decimal and multiply by 100. `Decimal` raises InvalidOperation for bad text. When `cents != int(cents)`, something is left after the last cent.', done: 'Good values become exact, and all others are refused with their text. Nothing is rounded in secret.', probe: { code: py`for text in ("0,05", "4.35", "", "1.001"):
    try:
        print(to_cents(text))
    except ValueError as e:
        print(e)`, why: 'We tried 0,05 and 4.35, an empty text and 1.001. The first two give 5 and 435, the others raise a ValueError.' }, mistakes: [
      [/float\(/, 'With `float`, some prices lose a cent, such as 4.35. Use `Decimal`.', py`from decimal import Decimal, InvalidOperation

def to_cents(text):
    return int(float(text.replace(",", ".")) * 100)

for text in ["7.36", "11,00", "5", "free", "7.365"]:
    try:
        print(to_cents(text))
    except ValueError as error:
        print(error)`],
      [/^(?![\s\S]*(!=|==|%|as_tuple|quantize|<|>))/, '7.365 becomes 736, and half a cent disappears without a word. Compare `cents` with `int(cents)`, and raise when they differ.', py`from decimal import Decimal, InvalidOperation

def to_cents(text):
    try:
        return int(Decimal(text.replace(",", ".")) * 100)
    except InvalidOperation:
        raise ValueError(f"Not a price: {text}")

for text in ["7.36", "11,00", "5", "free", "7.365"]:
    try:
        print(to_cents(text))
    except ValueError as error:
        print(error)`] ] }),
    read('Nothing is not zero', 'Sources write "no value" in many ways: an empty text, `n/a`, `-`, `null`. All of them should become **None**.\n\nNever turn them into 0. A session with 0 cents was free. A session with None has a price that nobody knows yet. The average and the bill depend on that difference.', py`EMPTY = {"", "-", "n/a", "null"}

def blank_to_none(value):
    if value is None or value.strip().lower() in EMPTY:
        return None
    return value.strip()

print([blank_to_none(v) for v in ["7,36", " N/A ", "", None]])`),
    write('Write `to_wh(value)` for the energy. `"16,40"` gives 16400. An empty value from `EMPTY`, or None, gives None. Everything else that is no number raises the InvalidOperation of Decimal, so you do not need a `try`.', { start: py`from decimal import Decimal

EMPTY = {"", "-", "n/a"}

def to_wh(value):
    

print(to_wh("16,40"), to_wh(" n/a "), to_wh(None), to_wh("0"))`, solution: py`from decimal import Decimal

EMPTY = {"", "-", "n/a"}

def to_wh(value):
    if value is None or value.strip() in EMPTY:
        return None
    return int(Decimal(value.replace(",", ".")) * 1000)

print(to_wh("16,40"), to_wh(" n/a "), to_wh(None), to_wh("0"))`, hint: 'Ask for None first, because None has no `.strip()`. Then ask whether the stripped text is in `EMPTY`.', done: '0 stays 0, and unknown stays unknown.', probe: { code: py`print(to_wh("-"), to_wh(""), to_wh("27,5"), to_wh("0,001"))
try:
    print(to_wh("lots"))
except ArithmeticError:
    print("refused")`, why: 'We tried other values, such as `-`, an empty text and `lots`. Only values from `EMPTY` give None. A strange text must raise an error, or bad data looks like missing data.' }, mistakes: [
      [/except/, 'If every bad text becomes None, broken data looks like missing data. Only the values in `EMPTY` mean "nothing".', py`from decimal import Decimal

EMPTY = {"", "-", "n/a"}

def to_wh(value):
    try:
        return int(Decimal(value.replace(",", ".")) * 1000)
    except Exception:
        return 0

print(to_wh("16,40"), to_wh(" n/a "), to_wh(None), to_wh("0"))`],
      [/if\s+value\.strip\(\)[^\n]*or\s+value\s+is\s+None/, 'Python reads an `or` from left to right. For None, `.strip()` stops with an error before the second question is asked. Ask `value is None` first.', py`from decimal import Decimal

EMPTY = {"", "-", "n/a"}

def to_wh(value):
    if value.strip() in EMPTY or value is None:
        return None
    return int(Decimal(value.replace(",", ".")) * 1000)

print(to_wh("16,40"), to_wh(" n/a "), to_wh(None), to_wh("0"))`] ] }),
    read('One door for every row', 'Put all conversions of one row into **one function**. It takes the row as it came, and returns a record with real types, or raises an error.\n\nBehind that door, the rest of the pipeline never sees text such as `"5,68"` again. A frozen dataclass is a good form for the record, because nobody can change it on the way.', py`from dataclasses import dataclass

@dataclass(frozen=True)
class Session:
    id: str
    station: str
    minutes: int

def parse(row):
    return Session(row["session"].strip(),
                   row["station"].strip().upper(),
                   int(row["minutes"]))

print(parse({"session": "G-301 ", "station": "gr-1", "minutes": "42"}))`),
    write(`Read \`${day27}\` and write \`parse(row)\` for it. It returns a Session with the energy in \`wh\` and the price in \`cents\`.\n\nThe program then prints the first record and the money of the day.`, { start: py`import csv
from dataclasses import dataclass
from decimal import Decimal

@dataclass(frozen=True)
class Session:
    id: str
    wh: int
    cents: int

def to_units(text, factor):
    return int(Decimal(text.replace(",", ".")) * factor)

def parse(row):
    

with open("${day27}", encoding="utf-8") as f:
    sessions = [parse(r) for r in csv.DictReader(f, delimiter=";")]
print(sessions[0])
print(sum(s.cents for s in sessions))`, solution: py`import csv
from dataclasses import dataclass
from decimal import Decimal

@dataclass(frozen=True)
class Session:
    id: str
    wh: int
    cents: int

def to_units(text, factor):
    return int(Decimal(text.replace(",", ".")) * factor)

def parse(row):
    return Session(row["session"], to_units(row["kwh"], 1000),
                   to_units(row["price"], 100))

with open("${day27}", encoding="utf-8") as f:
    sessions = [parse(r) for r in csv.DictReader(f, delimiter=";")]
print(sessions[0])
print(sum(s.cents for s in sessions))`, hint: '`to_units` is ready for both numbers. The factor is 1000 for the energy and 100 for the money. Look at the file for the names of the columns.', done: '22.36 euros in whole cents. Extract and transform for one source are done.', probe: { code: 'print(parse({"session": "G-9", "kwh": "1,5", "price": "0,60"}))', why: 'We tried another row. Read all three values from `row`.' }, mistakes: [
      [/to_units\(row\["kwh"\],\s*100\)/, 'One kWh is 1,000 Wh, so the factor for the energy is 1000.', py`import csv
from dataclasses import dataclass
from decimal import Decimal

@dataclass(frozen=True)
class Session:
    id: str
    wh: int
    cents: int

def to_units(text, factor):
    return int(Decimal(text.replace(",", ".")) * factor)

def parse(row):
    return Session(row["session"], to_units(row["kwh"], 100),
                   to_units(row["price"], 100))

with open("${day27}", encoding="utf-8") as f:
    sessions = [parse(r) for r in csv.DictReader(f, delimiter=";")]
print(sessions[0])
print(sum(s.cents for s in sessions))`],
      [/row\["id"\]/, 'In this file, the column is called `session`. In your record, it is called `id`. Translating names is part of the transform.', py`import csv
from dataclasses import dataclass
from decimal import Decimal

@dataclass(frozen=True)
class Session:
    id: str
    wh: int
    cents: int

def to_units(text, factor):
    return int(Decimal(text.replace(",", ".")) * factor)

def parse(row):
    return Session(row["id"], to_units(row["kwh"], 1000),
                   to_units(row["price"], 100))

with open("${day27}", encoding="utf-8") as f:
    sessions = [parse(r) for r in csv.DictReader(f, delimiter=";")]
print(sessions[0])
print(sum(s.cents for s in sessions))`] ] }) ] },

  { id: 'pipelines-5', title: 'One time for everyone', summary: 'UTC, offsets and summer time', steps: [
    read('A time needs a place', '`07:52` means nothing until you know where. **UTC** is the time that the whole world shares. An **offset** such as `+01:00` says how far a local clock is ahead of it.\n\nA datetime with an offset is called **aware**. Without one, it is **naive**, and Python refuses to compare the two kinds.\n\n`.astimezone(timezone.utc)` changes the clock, but not the moment.', py`from datetime import datetime, timezone

start = datetime.fromisoformat("2026-03-27T07:52:00+01:00")
print(start)
print(start.astimezone(timezone.utc))
print(start == start.astimezone(timezone.utc))

naive = datetime.fromisoformat("2026-03-27T07:52:00")
print(naive.tzinfo)`),
    says('Two stations report a session. What does this print?', py`from datetime import datetime
a = datetime.fromisoformat("2026-03-28T00:20:00+01:00")
b = datetime.fromisoformat("2026-03-27T23:20:00+00:00")
print(a == b, a.date() == b.date())`, [
      ['True False', 'Right. It is the same moment, but one clock already shows the next day. Reports per day must agree on one clock.'],
      ['False False', 'Aware datetimes compare the moment, not the digits. 00:20 with offset +01:00 is 23:20 in UTC.'],
      ['True True', 'The moment is the same. But `.date()` reads the local clock, and on that one it is already 28 March.'] ]),
    write('Write `to_utc(text)`. It reads a text such as `2026-03-27T07:52:00+01:00` and returns the datetime in UTC.\n\nWhen the text has no offset, it raises a ValueError such as `No time zone: 2026-03-27T07:52:00`. Do not guess.', { start: py`from datetime import datetime, timezone

def to_utc(text):
    

print(to_utc("2026-03-27T07:52:00+01:00"))
try:
    to_utc("2026-03-27T07:52:00")
except ValueError as error:
    print(error)`, solution: py`from datetime import datetime, timezone

def to_utc(text):
    moment = datetime.fromisoformat(text)
    if moment.tzinfo is None:
        raise ValueError(f"No time zone: {text}")
    return moment.astimezone(timezone.utc)

print(to_utc("2026-03-27T07:52:00+01:00"))
try:
    to_utc("2026-03-27T07:52:00")
except ValueError as error:
    print(error)`, hint: 'Read the text, check `moment.tzinfo is None`, and then use `.astimezone(timezone.utc)`.', done: 'Many APIs write `Z` for UTC, as in `07:52:00Z`. Python reads that from version 3.11 on. Before that, replace the Z by `+00:00`.', probe: { code: py`print(to_utc("2026-07-01T12:00:00+02:00"), to_utc("2026-07-01T12:00:00+00:00"))
try:
    print(to_utc("2026-07-01"))
except ValueError as e:
    print(e)`, why: 'We tried other moments, and a date without a time. Every text without an offset must be refused.' }, mistakes: [
      [/replace\(tzinfo/, '`replace` only writes another label on the clock, so 07:52 stays 07:52 and the moment is wrong by an hour. `astimezone` converts it.', py`from datetime import datetime, timezone

def to_utc(text):
    return datetime.fromisoformat(text).replace(tzinfo=timezone.utc)

print(to_utc("2026-03-27T07:52:00+01:00"))
try:
    to_utc("2026-03-27T07:52:00")
except ValueError as error:
    print(error)`],
      [/^(?![\s\S]*tzinfo)/, 'Python does not complain about a naive time here. It takes the clock of the computer that runs the program, and that is a silent guess. Check `moment.tzinfo is None` first.', py`from datetime import datetime, timezone

def to_utc(text):
    return datetime.fromisoformat(text).astimezone(timezone.utc)

print(to_utc("2026-03-27T07:52:00+01:00"))
try:
    to_utc("2026-03-27T07:52:00")
except ValueError as error:
    print(error)`] ] }),
    read('When the offset is missing', 'Some files hold a time without an offset. Ask the sender which clock it is, and write the answer into your code.\n\nGridley says: our files are in UTC. So you attach that with `.replace(tzinfo=timezone.utc)`. The digits stay, and now they mean something.\n\nRemember the two tools: `replace` **adds** the missing information, `astimezone` **converts** a time that is complete.', py`from datetime import datetime, timezone

text = "27.03.2026 07:15"
start = datetime.strptime(text, "%d.%m.%Y %H:%M")
start = start.replace(tzinfo=timezone.utc)

print(start)
print(start.isoformat())`),
    fix('The report says that this session began at 07:52 UTC. That is wrong by an hour: the text has an offset, and `replace` throws it away. The output should be `2026-03-27T06:52:00+00:00`.', { start: py`from datetime import datetime, timezone

text = "2026-03-27T07:52:00+01:00"
start = datetime.fromisoformat(text).replace(tzinfo=timezone.utc)
print(start.isoformat())`, solution: py`from datetime import datetime, timezone

text = "2026-03-27T07:52:00+01:00"
start = datetime.fromisoformat(text).astimezone(timezone.utc)
print(start.isoformat())`, hint: 'The time is complete already. Which of the two tools converts?', done: 'In winter the mistake is one hour, in summer two. Many reports in Europe are wrong in exactly this way.', must: [{ has: /astimezone/, why: 'The output is right for this one text. Convert with `astimezone`, so that it works for every offset.' }], mistakes: [
      [/timedelta/, 'Taking away a fixed hour is right in winter and wrong in summer. The offset is in the text, so let `astimezone` use it.', py`from datetime import datetime, timezone, timedelta

text = "2026-07-27T07:52:00+02:00"
start = datetime.fromisoformat(text).replace(tzinfo=timezone.utc)
print((start - timedelta(hours=1)).isoformat())`] ] }),
    read('The night with 23 hours', 'On 29 March 2026, clocks in much of Europe jump from 02:00 to 03:00. In October, one hour comes twice.\n\nSo never count hours on a local clock. Convert to UTC first. It has no summer time.\n\nThe module `zoneinfo` knows the rules of each place: `ZoneInfo("Europe/Paris")`. It is not available in this practice space. On Windows, it first needs `pip install tzdata`.', py`from datetime import datetime

start = datetime.fromisoformat("2026-03-29T01:30:00+01:00")
end = datetime.fromisoformat("2026-03-29T03:15:00+02:00")

print("On the clock:", end.replace(tzinfo=None) - start.replace(tzinfo=None))
print("In truth:", end - start)`),
    write('Write `minutes_between(start, end)` for two texts with offsets. It returns the true length as a whole number of minutes.\n\nA difference of two datetimes has `.total_seconds()`.', { start: py`from datetime import datetime

def minutes_between(start, end):
    

print(minutes_between("2026-03-27T07:52:00+01:00",
                      "2026-03-27T08:31:00+01:00"))
print(minutes_between("2026-03-29T01:30:00+01:00",
                      "2026-03-29T03:15:00+02:00"))`, solution: py`from datetime import datetime

def minutes_between(start, end):
    a = datetime.fromisoformat(start)
    b = datetime.fromisoformat(end)
    return round((b - a).total_seconds() / 60)

print(minutes_between("2026-03-27T07:52:00+01:00",
                      "2026-03-27T08:31:00+01:00"))
print(minutes_between("2026-03-29T01:30:00+01:00",
                      "2026-03-29T03:15:00+02:00"))`, hint: 'Read both texts with `fromisoformat`, take the start from the end, and divide the seconds by 60. `round` makes a whole number.', done: '45 minutes, although the clock on the wall moved by 1 hour and 45 minutes.', probe: { code: 'print(minutes_between("2026-05-01T23:30:00+02:00", "2026-05-03T00:00:00+02:00"), minutes_between("2026-10-25T02:30:00+02:00", "2026-10-25T02:30:00+01:00"))', why: 'We tried a session longer than a day, and one in the night when the clocks go back. Subtract the datetimes with their offsets, and use `.total_seconds()`.' }, mistakes: [
      [/\.seconds/, '`.seconds` leaves out whole days, so a session of 25 hours would last 1 hour. Use `.total_seconds()`.', py`from datetime import datetime

def minutes_between(start, end):
    a = datetime.fromisoformat(start)
    b = datetime.fromisoformat(end)
    return (b - a).seconds / 60

print(minutes_between("2026-03-27T07:52:00+01:00",
                      "2026-03-27T08:31:00+01:00"))
print(minutes_between("2026-03-29T01:30:00+01:00",
                      "2026-03-29T03:15:00+02:00"))`],
      [/\.hour|\[:19\]|tzinfo=None/, 'This counts on the local clock and forgets the offsets, so the night of 29 March is an hour too long. Subtract the complete datetimes.', py`from datetime import datetime

def minutes_between(start, end):
    a = datetime.fromisoformat(start[:19])
    b = datetime.fromisoformat(end[:19])
    return round((b - a).total_seconds() / 60)

print(minutes_between("2026-03-27T07:52:00+01:00",
                      "2026-03-27T08:31:00+01:00"))
print(minutes_between("2026-03-29T01:30:00+01:00",
                      "2026-03-29T03:15:00+02:00"))`] ] }),
    write('Amberway counts its days in UTC. Count the sessions per UTC day, and print one line per day in order, like `2026-03-27 2`.', { start: py`from collections import Counter
from datetime import datetime, timezone

starts = ["2026-03-27T17:20:00+01:00", "2026-03-28T00:20:00+01:00",
          "2026-03-28T08:05:00+01:00"]
`, solution: py`from collections import Counter
from datetime import datetime, timezone

starts = ["2026-03-27T17:20:00+01:00", "2026-03-28T00:20:00+01:00",
          "2026-03-28T08:05:00+01:00"]
days = Counter(datetime.fromisoformat(s).astimezone(timezone.utc).date()
               for s in starts)
for day, count in sorted(days.items()):
    print(day, count)`, hint: 'For each text: read it, convert it to UTC, and take `.date()`. `Counter` counts, and `sorted(days.items())` puts the days in order.', done: 'The session at 00:20 belongs to 27 March, because it was still 23:20 in UTC. Which clock counts is a decision of the business. Write it down once, and use it everywhere.', must: [{ has: /astimezone|to_utc/, why: 'The output is right for these three. Convert each time to UTC, so that it works for others.' }], mistakes: [
      [/\[:10\]/, 'The first ten characters are the **local** day. The session at 00:20 was still on 27 March in UTC. Convert before you take the date.', py`from collections import Counter
starts = ["2026-03-27T17:20:00+01:00", "2026-03-28T00:20:00+01:00",
          "2026-03-28T08:05:00+01:00"]
for day, count in sorted(Counter(s[:10] for s in starts).items()):
    print(day, count)`],
      [/fromisoformat\(\w+\)\.date\(\)/, '`.date()` directly after reading gives the local day. Put `.astimezone(timezone.utc)` in between.', py`from collections import Counter
from datetime import datetime, timezone

starts = ["2026-03-27T17:20:00+01:00", "2026-03-28T00:20:00+01:00",
          "2026-03-28T08:05:00+01:00"]
days = Counter(datetime.fromisoformat(s).date() for s in starts)
for day, count in sorted(days.items()):
    print(day, count)`] ] }) ] },
] }
