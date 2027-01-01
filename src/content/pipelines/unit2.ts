import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { py } from './data.ts'

const key = 'demo-key-417'
/** Typed for the learner from lesson 7 on: one call that must succeed. */
const ask200 = py`import json
import chargeapi

def get_page(params):
    answer = chargeapi.get("/sessions", params, key="${key}")
    if answer.status != 200:
        raise RuntimeError(f"status {answer.status}")
    return json.loads(answer.text)
`
const tryCall = py`import time
import chargeapi

class ApiError(Exception):
    pass
`

export const unit2: Unit = { title: 'Fetching from an API', lessons: [
  { id: 'pipelines-6', title: 'Ask an API', summary: 'Requests, status codes and a secret key', steps: [
    read('A question and an answer', 'Amberway\'s own stations report to a server. Programs ask it for data through a **web API**: you send a request to an address, with parameters such as the day. You get back a **status** and a text, usually JSON.\n\nThis practice space has no internet. So the file `chargeapi.py` plays the server. It answers like a real one, with its pages, limits and failures.', py`import json
import chargeapi

answer = chargeapi.get("/sessions", {"day": "2026-03-27"},
                       key="${key}")
print(answer.status)
data = json.loads(answer.text)
print(data["total"], data["next"])
print(data["sessions"][0]["id"], data["sessions"][0]["kwh"])`),
    write('Ask for the sessions of `2026-03-28`. Print one line for each session in the answer, with its id, its station and its price, like `S-2046 AW-03 6.20`.', { start: py`import json
import chargeapi

`, solution: py`import json
import chargeapi

answer = chargeapi.get("/sessions", {"day": "2026-03-28"},
                       key="${key}")
for s in json.loads(answer.text)["sessions"]:
    print(s["id"], s["station"], s["price"])`, hint: `Call \`chargeapi.get\` with the path, a dictionary with the day, and \`key="${key}"\`. The list is under \`sessions\`.`, done: 'Three sessions came, but that is not the whole day. You will find the rest in the next lesson.', must: [{ has: /chargeapi\.get|\bget\s*\(/, why: 'The lines are right, but they must come from the API.' }], mistakes: [
      [/^(?![\s\S]*key\s*=)/, 'Without a key, the server answers with status 401 and an error, and there is no `sessions` in it. Add `key="' + key + '"`.', py`import json
import chargeapi

answer = chargeapi.get("/sessions", {"day": "2026-03-28"})
for s in json.loads(answer.text)["sessions"]:
    print(s["id"], s["station"], s["price"])`],
      [/for\s+\w+\s+in\s+answer/, '`answer.text` is one long text. Turn it into data with `json.loads(answer.text)` first.', py`import json
import chargeapi

answer = chargeapi.get("/sessions", {"day": "2026-03-28"},
                       key="${key}")
for s in answer.text["sessions"]:
    print(s["id"], s["station"], s["price"])`] ] }),
    read('The key never stands in the code', 'A key is a password for programs. Code is copied, shared and kept in Git for ever, so a key in the code is soon known to many.\n\nPut it into an **environment variable**: a named value that the computer gives to a program when it starts. On a Mac or Linux, you type `export AMBERWAY_KEY=...` in the terminal, in PowerShell `$env:AMBERWAY_KEY="..."`.\n\n`os.environ` is a dictionary with all of them. Here, the first line plays the terminal.', py`import os

os.environ["AMBERWAY_KEY"] = "${key}"  # as if set in the terminal

key = os.environ.get("AMBERWAY_KEY")
print("Key found:", key is not None)
print("Its end:", key[-3:])`),
    write('Write `api_key()`. It returns the value of the environment variable `AMBERWAY_KEY`.\n\nWhen it is not set, or empty, raise a RuntimeError with the message `AMBERWAY_KEY is not set`.', { start: py`import os

def api_key():
    

try:
    api_key()
except RuntimeError as error:
    print(error)
os.environ["AMBERWAY_KEY"] = "k-1"
print(api_key())`, solution: py`import os

def api_key():
    key = os.environ.get("AMBERWAY_KEY")
    if not key:
        raise RuntimeError("AMBERWAY_KEY is not set")
    return key

try:
    api_key()
except RuntimeError as error:
    print(error)
os.environ["AMBERWAY_KEY"] = "k-1"
print(api_key())`, hint: '`os.environ.get(...)` gives None when the name is missing. `if not key:` covers None and the empty text.', done: 'A clear message at the start is better than a strange 401 from the server ten minutes later.', probe: { code: py`os.environ["AMBERWAY_KEY"] = ""
try:
    print(api_key())
except RuntimeError as e:
    print(e)
os.environ["AMBERWAY_KEY"] = "k-2"
print(api_key())`, why: 'We set the variable to an empty text, which must be refused, and then to another key. Read it each time the function runs.' }, mistakes: [
      [/os\.environ\[["']AMBERWAY_KEY["']\]\s*$/m, 'With square brackets, a missing variable gives a KeyError. Use `.get(...)`, check the value, and raise your own message.', py`import os

def api_key():
    return os.environ["AMBERWAY_KEY"]

try:
    api_key()
except RuntimeError as error:
    print(error)
os.environ["AMBERWAY_KEY"] = "k-1"
print(api_key())`] ] }),
    ask('Yesterday, somebody committed a key to a shared Git repository. Today they deleted the line and committed again. What must happen now?', [
      ['Ask for a new key, and switch the old one off', 'Right. The old key still stands in the history of the repository, and others may have copied it. Only a new key helps.'],
      ['Nothing, the key is gone', 'Git keeps every old version. Anyone with the repository can still read yesterday\'s file.'],
      ['Rename the variable that held the key', 'The value is what opens the door, not the name of the variable.'] ]),
    read('Read the status first', 'The status says how it went. **200** means fine. **4xx** means that your request is wrong: 401 is a wrong key, 404 an unknown address. **429** means too many calls. **5xx** means that the server has a problem.\n\nAn error answer is often JSON too, so your program can read it without noticing. Always check the status before you use the text.', py`import chargeapi

print(chargeapi.get("/sessions", key="wrong").status)
print(chargeapi.get("/session", key="${key}").status)
print(chargeapi.get("/sessions", key="wrong").text)`),
    fix('Someone mistyped the key, and this program says that there were no sessions. Check the status. For anything but 200, `fetch` should raise a RuntimeError such as `status 401`.', { start: py`import json
import chargeapi

def fetch(day, key):
    answer = chargeapi.get("/sessions", {"day": day}, key=key)
    return json.loads(answer.text).get("sessions", [])

try:
    print(len(fetch("2026-03-27", "demo-key-471")), "sessions")
except RuntimeError as error:
    print("Failed:", error)`, solution: py`import json
import chargeapi

def fetch(day, key):
    answer = chargeapi.get("/sessions", {"day": day}, key=key)
    if answer.status != 200:
        raise RuntimeError(f"status {answer.status}")
    return json.loads(answer.text)["sessions"]

try:
    print(len(fetch("2026-03-27", "demo-key-471")), "sessions")
except RuntimeError as error:
    print("Failed:", error)`, hint: 'Between the call and the `return`, ask whether `answer.status` is 200.', done: 'The friendly `.get("sessions", [])` was the trap. It turned an error into an empty day.', probe: { code: py`print(len(fetch("2026-03-27", "${key}")))
chargeapi.trouble = {3: 500}
try:
    print(fetch("2026-03-27", "${key}"))
except RuntimeError as e:
    print(e)`, why: 'We tried the right key, which must give sessions, and a server with a problem. Raise for every status that is not 200, and put the real number into the message.' }, mistakes: [
      [/status\s*==\s*401/, 'This catches the wrong key only. After a 500 or a 429, the day would look empty again. Ask for `!= 200`.', py`import json
import chargeapi

def fetch(day, key):
    answer = chargeapi.get("/sessions", {"day": day}, key=key)
    if answer.status == 401:
        raise RuntimeError("wrong key")
    return json.loads(answer.text).get("sessions", [])

try:
    print(len(fetch("2026-03-27", "demo-key-471")), "sessions")
except RuntimeError as error:
    print("Failed:", error)`] ] }),
    read('The same with a real server', 'Python can talk to a real API with `urllib.request`, which is always there, or with the package `requests`, which is more pleasant and must be installed.\n\n`urlopen(request, timeout=10)` sends the request. With `urllib`, a status such as 401 or 500 comes as an **exception** called HTTPError, with the number in `error.code`. With `requests`, you check `status_code`, as we do here.\n\nThis example only prepares the request and sends nothing.', py`from urllib.parse import urlencode
from urllib.request import Request

query = urlencode({"day": "2026-03-27", "cursor": "c3"})
request = Request("https://api.amberway.example/sessions?" + query,
                  headers={"Authorization": "Bearer k-1"})
print(request.full_url)

# with urlopen(request, timeout=10) as answer:
#     text = answer.read().decode("utf-8")`),
    { t: 'match', q: 'A run failed. What does the status tell you?', bank: ['Your key is wrong', 'Your address is wrong', 'You are too fast', 'The server has a problem'], rows: [
      { label: '401', answer: 'Your key is wrong', why: 'The server does not know who you are. Check the environment variable.' },
      { label: '404', answer: 'Your address is wrong', why: 'There is nothing at this path. Perhaps it was renamed.' },
      { label: '429', answer: 'You are too fast', why: 'You made more calls than allowed. Wait, then go on.' },
      { label: '503', answer: 'The server has a problem', why: 'Everything from 500 on is a problem on the other side.' } ], done: 'Remember the first digit: 4 is about you, 5 is about them.' } ] },

  { id: 'pipelines-7', title: 'Page after page', summary: 'Cursors, and data that is quietly missing', steps: [
    read('A server never sends everything', 'With thousands of sessions, an answer would be huge. So the server sends one **page** and a sign for where to go on. In our API, `next` holds a **cursor**. You send it with the next request. When `next` is None, you have everything.\n\n`{**params, "cursor": "c3"}` makes a new dictionary with all entries of `params` and one more.', py`${ask200}
params = {"day": "2026-03-27"}
first = get_page(params)
print([s["id"] for s in first["sessions"]], first["next"])

second = get_page({**params, "cursor": first["next"]})
print([s["id"] for s in second["sessions"]], second["next"])`),
    ask('A program reads only the first page of each day. When will somebody notice?', [
      ['Perhaps never, because nothing fails', 'Right. The status is 200 and the data looks good. On quiet days, it is even complete. Only a comparison with a second number shows it.'],
      ['At the first run, because of an error', 'The first page is a complete, correct answer. There is no error.'],
      ['When the server sends status 206', 'Most APIs do not do that for pages. They send 200 and a cursor, and it is your job to use it.'] ]),
    write('Write `fetch_day(day)`. It collects the sessions of **all** pages in one list and returns it. `get_page(params)` is there already.', { start: py`${ask200}
def fetch_day(day):
    

for day in ["2026-03-27", "2026-03-28", "2026-03-31"]:
    print(day, len(fetch_day(day)))`, solution: py`${ask200}
def fetch_day(day):
    params = {"day": day}
    sessions = []
    while True:
        page = get_page(params)
        sessions += page["sessions"]
        if page["next"] is None:
            return sessions
        params = {**params, "cursor": page["next"]}

for day in ["2026-03-27", "2026-03-28", "2026-03-31"]:
    print(day, len(fetch_day(day)))`, hint: 'Use `while True:`. Get a page, add its sessions, and return when `next` is None. Otherwise put the cursor into `params` for the next round.', done: 'First take the sessions, then ask whether it goes on. In this order, the last page cannot get lost.', probe: { code: 'print([s["id"] for s in fetch_day("2026-03-29")])', why: 'We asked for 29 March, and the sessions were different. Each page must be in the list exactly once, in order.' }, mistakes: [
      [/for\s+\w+\s+in\s+range\(/, 'A fixed number of pages is right until a busier day comes. Go on until `next` is None.', py`${ask200}
def fetch_day(day):
    sessions = []
    for n in range(2):
        sessions += get_page({"day": day, "cursor": f"c{n}"})["sessions"]
    return sessions

for day in ["2026-03-27", "2026-03-28", "2026-03-31"]:
    print(day, len(fetch_day(day)))`],
      [/^(?![\s\S]*(while|fetch_day\([^)]*,|cursor))/, 'This reads only the first page. Go on with the cursor in `next` until it is None.', py`${ask200}
def fetch_day(day):
    return get_page({"day": day})["sessions"]

for day in ["2026-03-27", "2026-03-28", "2026-03-31"]:
    print(day, len(fetch_day(day)))`] ] }),
    fix('This loop is shorter, but 27 March has 5 sessions and it finds only 3. The last page is never added. Fix it, so that it prints `5`.', { start: py`${ask200}
params = {"day": "2026-03-27"}
sessions = []
page = get_page(params)
while page["next"]:
    sessions += page["sessions"]
    page = get_page({**params, "cursor": page["next"]})
print(len(sessions))`, solution: py`${ask200}
params = {"day": "2026-03-27"}
page = get_page(params)
sessions = page["sessions"]
while page["next"]:
    page = get_page({**params, "cursor": page["next"]})
    sessions += page["sessions"]
print(len(sessions))`, hint: 'When the loop ends, `page` holds the last page, and nobody has used it. Take the first page before the loop, and each new page right after it came.', done: 'Losing the last page is the most common mistake with cursors. The test for it is a day with one page, and a day with two.', must: [{ has: /while|for/, why: 'The number is right for this day. Keep the loop, so that it works for more pages.' }, { has: /\bnext\b|page\[/, why: 'The number must come from the pages.' }], mistakes: [
      [/while[^\n]*\n\s+sessions \+= page\["sessions"\]\s*\n\s+page = [^\n]*\n(?!sessions)/, 'The loop still ends before the last page is added. Swap the two lines inside the loop, and add the first page before it.', py`${ask200}
params = {"day": "2026-03-27"}
sessions = []
page = get_page(params)
while page["next"] is not None:
    sessions += page["sessions"]
    page = get_page({**params, "cursor": page["next"]})
print(len(sessions))`] ] }),
    read('Why not page 1, page 2, page 3?', 'Some APIs use page numbers. Then the pages move while you read. When a new session arrives at the top, everything slips down by one, and you see one session twice. When one is deleted, you miss one.\n\nA cursor marks a **place in the data**, not a number, so it is safer. With page numbers, load in a way that allows doubles, and compare the number of rows at the end.', py`sessions = ["S-5", "S-4", "S-3", "S-2", "S-1"]  # the newest first

page_1 = sessions[0:2]
sessions.insert(0, "S-6")  # a new one arrives
page_2 = sessions[2:4]
print(page_1, page_2)`),
    says('A session is deleted while you read. What does this print?', py`sessions = ["S-5", "S-4", "S-3", "S-2"]
page_1 = sessions[0:2]
sessions.remove("S-5")
page_2 = sessions[2:4]
print(page_1 + page_2)`, [
      ["['S-5', 'S-4', 'S-2']", 'Right. S-3 slipped up to the first page after you had read it. No error, only a session that is missing.'],
      ["['S-5', 'S-4', 'S-3', 'S-2']", 'After the deletion, the list has three entries. Positions 2 and 3 now begin with S-2.'],
      ["['S-4', 'S-3', 'S-2']", '`page_1` was copied before the deletion, so S-5 is still in it.'] ]),
    write('Each answer also says how many sessions there are in `total`. Use it as a check.\n\nWrite `check_total(pages)` for a list of pages. It returns the number of sessions in all pages. When that is not equal to the `total` of the **last** page, it raises a ValueError such as `3 of 5 sessions came`.', { start: py`def check_total(pages):
    

full = [{"total": 3, "sessions": ["S-1", "S-2"]},
        {"total": 3, "sessions": ["S-3"]}]
print(check_total(full))
try:
    check_total(full[:1])
except ValueError as error:
    print(error)`, solution: py`def check_total(pages):
    got = sum(len(page["sessions"]) for page in pages)
    total = pages[-1]["total"]
    if got != total:
        raise ValueError(f"{got} of {total} sessions came")
    return got

full = [{"total": 3, "sessions": ["S-1", "S-2"]},
        {"total": 3, "sessions": ["S-3"]}]
print(check_total(full))
try:
    check_total(full[:1])
except ValueError as error:
    print(error)`, hint: 'Add up `len(page["sessions"])` over all pages. `pages[-1]` is the last one.', done: 'Whenever a source gives you a number of its own, compare it. It is the cheapest check there is.', probe: { code: py`print(check_total([{"total": 0, "sessions": []}]))
for pages in ([{"total": 2, "sessions": [1]}, {"total": 3, "sessions": [2, 3]}],
              [{"total": 1, "sessions": [1, 1]}]):
    try:
        print(check_total(pages))
    except ValueError as e:
        print(e)`, why: 'We tried an empty day, a day that grew while we read it, and a page with too many sessions. Compare with the total of the last page, and refuse too many as well as too few.' }, mistakes: [
      [/got\s*<\s*total/, 'Too many sessions are wrong as well. They mean that a page was read twice. Use `!=`.', py`def check_total(pages):
    got = sum(len(page["sessions"]) for page in pages)
    total = pages[-1]["total"]
    if got < total:
        raise ValueError("too few")
    return got

full = [{"total": 3, "sessions": ["S-1", "S-2"]},
        {"total": 3, "sessions": ["S-3"]}]
print(check_total(full))
try:
    check_total(full[:1])
except ValueError as error:
    print(error)`],
      [/len\(\s*pages\s*\)/, 'That counts the pages. Count the sessions inside each page and add them up.', py`def check_total(pages):
    got = len(pages)
    if got != pages[-1]["total"]:
        raise ValueError(f"{got} of {pages[-1]['total']} sessions came")
    return got

full = [{"total": 3, "sessions": ["S-1", "S-2"]},
        {"total": 3, "sessions": ["S-3"]}]
print(check_total(full))
try:
    check_total(full[:1])
except ValueError as error:
    print(error)`] ] }) ] },

  { id: 'pipelines-8', title: 'Try again, but wisely', summary: 'Timeouts, retries and backoff', steps: [
    read('Some errors go away', 'Networks fail every day. Most of these failures are over a few seconds later, so a pipeline tries again.\n\nThis is only useful when waiting can help: after a **timeout**, a **429**, or a **5xx**. A wrong key or a wrong address stays wrong, however often you ask.\n\nAlways set a timeout. Without one, a call can wait for ever, and your pipeline hangs all night.', py`import chargeapi

chargeapi.trouble = {1: "timeout", 2: 500}  # calls 1 and 2 will fail

try:
    chargeapi.get("/sessions", key="${key}", timeout=10)
except TimeoutError as error:
    print("Timeout:", error)
print(chargeapi.get("/sessions", key="${key}").status)
print(chargeapi.get("/sessions", key="${key}").status)`),
    write('Write `worth_a_retry(status)`. It returns True for 429 and for everything from 500 on, otherwise False.', { start: py`def worth_a_retry(status):
    

print([worth_a_retry(s) for s in [401, 404, 429, 500, 503]])`, solution: py`def worth_a_retry(status):
    return status == 429 or status >= 500

print([worth_a_retry(s) for s in [401, 404, 429, 500, 503]])`, hint: 'Two conditions with `or`. A comparison already gives True or False.', done: 'With this one line, your pipeline stops at once for your own mistakes, and is patient with the mistakes of others.', probe: { code: 'print([worth_a_retry(s) for s in (200, 400, 403, 428, 430, 499, 502)])', why: 'We tried other numbers, such as 403, 430 and 502. Only 429 and numbers from 500 on are worth a retry.' }, mistakes: [
      [/status\s*>=?\s*4\d\d(?!\s*and)/, 'This also retries a wrong key and a wrong address. Waiting does not repair those. Take 429 alone, and then everything from 500 on.', py`def worth_a_retry(status):
    return status >= 429

print([worth_a_retry(s) for s in [401, 404, 429, 430, 500, 503]])`],
      [/status\s*==\s*429\s+or\s+500/, 'Python reads this as `(status == 429) or 500`, and 500 counts as true. Write the comparison in full on both sides.', py`def worth_a_retry(status):
    return status == 429 or 500

print([worth_a_retry(s) for s in [401, 404, 429, 500, 503]])`] ] }),
    read('Wait longer each time', 'A server in trouble does not need a thousand clients that ask again at once. So wait 1 second, then 2, then 4. This is called **exponential backoff**.\n\nAdd a small random part, called **jitter**. Then all the clients that failed together do not come back together.\n\n`time.sleep` waits. In this practice space, it only moves the clock forward, so you never have to wait.', py`import random
import time

begin = time.monotonic()
for attempt in range(4):
    wait = 2 ** attempt
    print(f"Try {attempt + 1} failed, wait {wait} s")
    time.sleep(wait + random.random())
print("At least 15 s:", time.monotonic() - begin > 15)`),
    gap('Fill in the retry loop. It tries 3 times, and waits 1 and then 2 seconds in between.', py`import time
calls = []
def fetch():
    calls.append("call")
    if len(calls) < 3:
        raise TimeoutError("no answer")
    return "data"

for attempt in range(3):
    try:
        text = fetch()
        ___
    except ___:
        time.sleep(2 ___ attempt)
print(text, len(calls))`, 'The third call worked, and the loop ended there.', [
      [['break', 'It worked, so leave the loop.'], ['continue', 'That goes to the next round, so the data would be fetched again although it is here.'], ['pass', 'That does nothing, and the loop would fetch the data again.']],
      [['TimeoutError', 'This is the error that waiting can cure.'], ['Exception', 'It would also catch your own typing mistakes and repeat them three times.'], ['ValueError', 'The call raises a TimeoutError, so this would not catch it.']],
      [['**', '2 to the power of 0, 1 and 2 gives 1, 2 and 4.'], ['*', 'That gives 0, 2 and 4. The first retry would come without any pause.'], ['+', 'That gives 2, 3 and 4. It grows too slowly to help a server in trouble.']] ]),
    write('Write `call(params, tries=4)`. It asks `chargeapi.get("/sessions", params, key=KEY)` and returns `answer.text` when the status is 200.\n\nAfter a TimeoutError, a 429 or a 5xx, it waits `2 ** attempt` seconds and tries again, where `attempt` starts at 0.\n\nFor any other status, it raises an `ApiError` such as `status 401` at once. When all tries are used up, it raises an ApiError with `gave up after 4 tries`.', { start: py`${tryCall}
KEY = "${key}"

def call(params, tries=4):
    

chargeapi.trouble = {1: "timeout", 2: 503}
print(len(call({"day": "2026-03-27"})) > 100, len(chargeapi.calls))
chargeapi.trouble = {n: 500 for n in range(100)}
try:
    call({"day": "2026-03-27"})
except ApiError as error:
    print(error, len(chargeapi.calls))`, solution: py`${tryCall}
KEY = "${key}"

def call(params, tries=4):
    for attempt in range(tries):
        try:
            answer = chargeapi.get("/sessions", params, key=KEY)
        except TimeoutError:
            pass
        else:
            if answer.status == 200:
                return answer.text
            if answer.status != 429 and answer.status < 500:
                raise ApiError(f"status {answer.status}")
        time.sleep(2 ** attempt)
    raise ApiError(f"gave up after {tries} tries")

chargeapi.trouble = {1: "timeout", 2: 503}
print(len(call({"day": "2026-03-27"})) > 100, len(chargeapi.calls))
chargeapi.trouble = {n: 500 for n in range(100)}
try:
    call({"day": "2026-03-27"})
except ApiError as error:
    print(error, len(chargeapi.calls))`, hint: 'A `for attempt in range(tries)` loop. Inside: `try` the call, `except TimeoutError: pass`, and in the `else` look at the status. After that comes the sleep. The last `raise` stands after the loop.', done: 'Three ways out: the data, an error at once, or an error after patience. The solution also sleeps after the last try. That costs a few seconds, and you will repair it in the final project.', probe: { code: py`chargeapi.calls.clear()
chargeapi.trouble = {}
KEY = "wrong"
try:
    call({})
except ApiError as e:
    print(e, len(chargeapi.calls))
KEY = "${key}"
chargeapi.calls.clear()
chargeapi.trouble = {1: 429, 2: "timeout"}
t = time.monotonic()
call({}, tries=3)
print(len(chargeapi.calls), 3 <= time.monotonic() - t < 4)
chargeapi.trouble = {n: "timeout" for n in range(99)}
try:
    call({}, tries=2)
except ApiError as e:
    print(e)`, why: 'We tried a wrong key, which must stop after one call, then two failures that must cost 3 seconds of waiting together, and then a server that never answers, with `tries=2`.' }, mistakes: [
      [/^(?![\s\S]*sleep)/, 'It tries again at once, without a pause. A server that is overloaded gets even more calls. Add `time.sleep(2 ** attempt)`.', py`${tryCall}
KEY = "${key}"

def call(params, tries=4):
    for attempt in range(tries):
        try:
            answer = chargeapi.get("/sessions", params, key=KEY)
        except TimeoutError:
            pass
    return None

chargeapi.trouble = {1: "timeout", 2: 503}
print(len(call({"day": "2026-03-27"})) > 100, len(chargeapi.calls))`],
      [/for attempt[^\n]*\n(?:(?!raise ApiError)[\s\S])*raise ApiError\(f?["']gave up[^\n]*\n(?=[\s\S]*sleep)/, 'It gives up inside the loop, after the first failure. The `raise` for giving up belongs behind the loop, with the same indentation as `for`.', py`${tryCall}
KEY = "${key}"

def call(params, tries=4):
    for attempt in range(tries):
        try:
            answer = chargeapi.get("/sessions", params, key=KEY)
            if answer.status == 200:
                return answer.text
        except TimeoutError:
            pass
        raise ApiError(f"gave up after {tries} tries")
        time.sleep(2 ** attempt)

chargeapi.trouble = {1: "timeout", 2: 503}
print(len(call({"day": "2026-03-27"})) > 100, len(chargeapi.calls))`] ] }),
    read('When the server says how long', 'With a 429, many servers send a header called `Retry-After`: the number of seconds to wait. Follow it, because the server knows better than your formula.\n\nHeaders are texts, so turn the value into a number. A header may be missing, so have a value ready for that case. (Some servers send a date there instead. Read the documentation of your API.)', py`import chargeapi

chargeapi.trouble = {1: 429}
answer = chargeapi.get("/sessions", key="${key}")
print(answer.status, answer.headers)
print(int(answer.headers.get("Retry-After", 1)) + 1)`),
    write('Write `seconds_to_wait(answer, attempt)`. When the header `Retry-After` is there, return it as a whole number. Otherwise return `2 ** attempt`. In both cases, return **at most 60**.', { start: py`import chargeapi

def seconds_to_wait(answer, attempt):
    

chargeapi.trouble = {1: 429, 2: 500, 3: 500}
print(seconds_to_wait(chargeapi.get("/sessions"), 0))
print(seconds_to_wait(chargeapi.get("/sessions"), 3))
print(seconds_to_wait(chargeapi.get("/sessions"), 9))`, solution: py`import chargeapi

def seconds_to_wait(answer, attempt):
    wait = int(answer.headers.get("Retry-After", 2 ** attempt))
    return min(wait, 60)

chargeapi.trouble = {1: 429, 2: 500, 3: 500}
print(seconds_to_wait(chargeapi.get("/sessions"), 0))
print(seconds_to_wait(chargeapi.get("/sessions"), 3))
print(seconds_to_wait(chargeapi.get("/sessions"), 9))`, hint: '`.get("Retry-After", 2 ** attempt)` covers both cases. `min(wait, 60)` sets the limit.', done: 'Without a limit, the tenth retry would wait for more than 8 minutes, and the run would never end.', probe: { code: py`a = chargeapi.Answer(429, {}, {"Retry-After": "3600"})
b = chargeapi.Answer(503, {}, {"Retry-After": "17"})
c = chargeapi.Answer(503, {})
print(seconds_to_wait(a, 0), seconds_to_wait(b, 5), seconds_to_wait(c, 5), seconds_to_wait(c, 6))`, why: 'We tried a header with 3600 and one with 17, and answers without a header. The limit of 60 holds for all of them.' }, mistakes: [
      [/max\(/, '`max` gives the larger one, so this waits **at least** 60 seconds. A limit from above needs `min`.', py`import chargeapi

def seconds_to_wait(answer, attempt):
    return max(int(answer.headers.get("Retry-After", 2 ** attempt)), 60)

chargeapi.trouble = {1: 429, 2: 500, 3: 500}
print(seconds_to_wait(chargeapi.get("/sessions"), 0))
print(seconds_to_wait(chargeapi.get("/sessions"), 3))
print(seconds_to_wait(chargeapi.get("/sessions"), 9))`],
      [/^(?![\s\S]*min\()(?![\s\S]*60)/, 'The limit is missing. After many failures, this waits for minutes or hours. Return at most 60.', py`import chargeapi

def seconds_to_wait(answer, attempt):
    return int(answer.headers.get("Retry-After", 2 ** attempt))

chargeapi.trouble = {1: 429, 2: 500, 3: 500}
print(seconds_to_wait(chargeapi.get("/sessions"), 0))
print(seconds_to_wait(chargeapi.get("/sessions"), 3))
print(seconds_to_wait(chargeapi.get("/sessions"), 9))`] ] }),
    ask('Your program sends a **payment** with a POST request and gets a timeout. Why is a second try dangerous here?', [
      ['The payment may have arrived, and only the answer was lost', 'Right. A timeout says nothing about what the server did. Reading twice is harmless, but paying twice is not. Good APIs accept an id that you choose, and ignore the same id the second time.'],
      ['POST requests cannot be sent twice', 'They can, and that is the danger. The server may take the money again.'],
      ['The server will answer the second one with 429', 'Two calls are rarely too many. The real question is what the first one has already done.'] ]) ] },

  { id: 'pipelines-9', title: 'Keep the raw data', summary: 'Save first, change later, never half a file', steps: [
    read('A copy that nobody touches', 'Save every answer **before** you do anything with it, exactly as it came. This is the raw data.\n\nWhen you find a mistake in your cleaning next month, you repair the code and run it again over the raw files. The source may have deleted or changed the data by then.\n\n`mkdir` makes a folder. `parents=True` also makes the ones above it, and `exist_ok=True` accepts one that is there. A `/` puts paths together.', py`from pathlib import Path

folder = Path("raw") / "2026-03-27"
folder.mkdir(parents=True, exist_ok=True)

file = folder / "api_1.json"
file.write_text('{"total": 5}', encoding="utf-8")
print(file.as_posix(), file.exists())`),
    ask('In April you see that all prices since January were rounded wrongly, by your own code. What helps you most?', [
      ['The raw files since January', 'Right. You repair the code and run the cleaning again over the old files. Nobody has to ask the source for anything.'],
      ['A backup of the cleaned table', 'It holds the same wrong prices. The lost cents are not in there.'],
      ['Asking the API again for every day', 'That works only if the API still has the data, unchanged. Many keep a few weeks, and corrections overwrite the old values.'] ]),
    write('Write `save_raw(day, number, text)`. It saves the text **unchanged** in `raw/<day>/page_<number>.json`, makes the folder when it is missing, and returns the path.', { start: py`from pathlib import Path

def save_raw(day, number, text):
    

print(save_raw("2026-03-27", 1, '{"total":  5}').as_posix())
print(save_raw("2026-03-27", 2, '{"total":  5}').read_text())`, solution: py`from pathlib import Path

def save_raw(day, number, text):
    folder = Path("raw") / day
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"page_{number}.json"
    path.write_text(text, encoding="utf-8")
    return path

print(save_raw("2026-03-27", 1, '{"total":  5}').as_posix())
print(save_raw("2026-03-27", 2, '{"total":  5}').read_text())`, hint: 'Build the folder with `Path("raw") / day`, call `.mkdir(parents=True, exist_ok=True)`, and write the text to `folder / f"page_{number}.json"`.', done: 'Even the double space survived. Raw means raw: no `json.loads` and no cleaning on the way.', probe: { code: py`p = save_raw("2026-04-01", 12, "not even JSON")
print(p.as_posix(), p.read_text(encoding="utf-8"))
print(sorted(x.as_posix() for x in Path("raw").iterdir()))`, why: 'We saved a page of another day, with a text that is no JSON. It must be saved all the same, in its own folder.' }, mistakes: [
      [/json\.(loads|dumps?)/, 'Reading and writing it as JSON changes the text, and a broken answer could not be saved at all. That is the one you want to look at later. Write the text itself.', py`import json
from pathlib import Path

def save_raw(day, number, text):
    folder = Path("raw") / day
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"page_{number}.json"
    path.write_text(json.dumps(json.loads(text)), encoding="utf-8")
    return path

print(save_raw("2026-03-27", 1, '{"total":  5}').as_posix())
print(save_raw("2026-03-27", 2, '{"total":  5}').read_text())`],
      [/mkdir\((?![^)]*exist_ok)[^)]*\)/, 'The second page of the day finds the folder already there and stops. Add `exist_ok=True`.', py`from pathlib import Path

def save_raw(day, number, text):
    folder = Path("raw") / day
    folder.mkdir(parents=True)
    path = folder / f"page_{number}.json"
    path.write_text(text, encoding="utf-8")
    return path

print(save_raw("2026-03-27", 1, '{"total":  5}').as_posix())
print(save_raw("2026-03-27", 2, '{"total":  5}').read_text())`] ] }),
    read('Write, then rename', 'A program can stop in the middle of writing: the power fails, the disk is full, somebody presses Ctrl+C. Then half a file has the name of a whole one, and the next step reads it.\n\nThe cure: write to a second name, such as `day.csv.part`, and **rename** it when it is complete. `part.replace(path)` does that in one moment. Others see the old file or the new one, never half of one.\n\nBoth names must be on the same disk, best in the same folder.', py`from pathlib import Path

path = Path("day.csv")
part = path.with_name(path.name + ".part")

part.write_text("id;kwh\nS-1;18,4\n", encoding="utf-8")
print(path.exists(), part.exists())

part.replace(path)
print(path.exists(), part.exists())`),
    fix('The third row is broken, so writing stops in the middle. That is fine, but the good file of yesterday must survive. Fix `save` with a `.part` file, so that the last line prints `yesterday`.', { start: py`from pathlib import Path

path = Path("report.txt")
path.write_text("yesterday", encoding="utf-8")

def save(rows, path):
    with open(path, "w", encoding="utf-8") as f:
        for name, wh in rows:
            f.write(f"{name} {wh / 1000}\n")

try:
    save([("S-1", 18400), ("S-2", 24750), ("S-3", None)], path)
except TypeError:
    print("Writing failed")
print(path.read_text(encoding="utf-8"))`, solution: py`from pathlib import Path

path = Path("report.txt")
path.write_text("yesterday", encoding="utf-8")

def save(rows, path):
    part = path.with_name(path.name + ".part")
    with open(part, "w", encoding="utf-8") as f:
        for name, wh in rows:
            f.write(f"{name} {wh / 1000}\n")
    part.replace(path)

try:
    save([("S-1", 18400), ("S-2", 24750), ("S-3", None)], path)
except TypeError:
    print("Writing failed")
print(path.read_text(encoding="utf-8"))`, hint: 'Make `part` with `path.with_name(path.name + ".part")`, open that one, and rename it after the `with` block, when everything is written.', done: 'In the Python course before this one, you made the whole text first. This way also works for files that are too large for the memory.', probe: { code: py`save([("S-9", 1000)], path)
print(path.read_text(encoding="utf-8"), Path("report.txt.part").exists())`, why: 'We saved good rows after that. They must arrive in the real file, and no `.part` file may be left.' }, mistakes: [
      [/for name[^\n]*\n[^\n]*\n {8,}part\.replace|for name[^\n]*\n[^\n]*\n {8}\w+\.replace/, 'The rename stands inside the `with` block or the loop. Then a file is renamed that is not finished. Put it after the block.', py`from pathlib import Path

path = Path("report.txt")
path.write_text("yesterday", encoding="utf-8")

def save(rows, path):
    part = path.with_name(path.name + ".part")
    with open(part, "w", encoding="utf-8") as f:
        for name, wh in rows:
            f.write(f"{name} {wh / 1000}\n")
            part.replace(path)

try:
    save([("S-1", 18400), ("S-2", 24750), ("S-3", None)], path)
except TypeError:
    print("Writing failed")
print(path.read_text(encoding="utf-8"))`],
      [/open\(\s*path\s*,/, 'The real file is still opened with `"w"`, and that empties it at once. Open the `.part` file instead.', py`from pathlib import Path

path = Path("report.txt")
path.write_text("yesterday", encoding="utf-8")

def save(rows, path):
    part = path.with_name(path.name + ".part")
    with open(path, "w", encoding="utf-8") as f:
        for name, wh in rows:
            f.write(f"{name} {wh / 1000}\n")

try:
    save([("S-1", 18400), ("S-2", 24750), ("S-3", None)], path)
except TypeError:
    print("Writing failed")
print(path.read_text(encoding="utf-8"))`] ] }),
    read('Which files are here?', 'Gridley puts one file a day into the folder `inbox`. `.glob("gridley_*.csv")` finds all files whose name fits, where `*` stands for any text.\n\nThe order is not fixed, so use `sorted`. With dates such as `2026-03-27` in the names, the order of the names is the order of the days.\n\n`.stem` is the name without its ending. And files that end in `.part` are not found, because they do not end in `.csv`.', py`from pathlib import Path

# The folder holds inbox/gridley_2026-03-27.csv and two more
for path in sorted(Path("inbox").glob("gridley_*.csv")):
    print(path.name, "|", path.stem)`),
    write('Write `missing_files(days)`. It returns the days from the list for which there is no file such as `inbox/gridley_2026-03-27.csv`.', { start: py`from pathlib import Path

def missing_files(days):
    

print(missing_files(["2026-03-26", "2026-03-27", "2026-03-28",
                     "2026-03-29", "2026-03-30"]))`, solution: py`from pathlib import Path

def missing_files(days):
    inbox = Path("inbox")
    return [day for day in days
            if not (inbox / f"gridley_{day}.csv").exists()]

print(missing_files(["2026-03-26", "2026-03-27", "2026-03-28",
                     "2026-03-29", "2026-03-30"]))`, hint: 'You do not need `glob` here. Build the path for each day and ask `.exists()`.', done: 'A pipeline should know which files it **expects**. If it only looks at what is there, a missing day looks like a normal day.', probe: { code: py`(Path("inbox") / "gridley_2026-03-30.csv").write_text("x")
print(missing_files(["2026-03-30", "2026-03-31"]), missing_files([]))`, why: 'We put a new file into the folder and asked again. Look into the folder each time.' }, must: [{ has: /exists|glob|iterdir|is_file/, why: 'The output is right for these days. Look into the folder, so that it works tomorrow too.' }], mistakes: [
      [/if\s+\(?[^\n]*\.exists\(\)(?![\s\S]*\bnot\b)/, 'These are the days that **have** a file. Add `not`.', py`from pathlib import Path

def missing_files(days):
    return [day for day in days
            if (Path("inbox") / f"gridley_{day}.csv").exists()]

print(missing_files(["2026-03-26", "2026-03-27", "2026-03-28",
                     "2026-03-29", "2026-03-30"]))`] ] }) ] },
] }
