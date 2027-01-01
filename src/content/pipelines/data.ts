import type { Files } from '../types.ts'

export const py = String.raw
/** The web API of the course. It behaves like a real one and needs no internet. */
const api = py`"""The web API of Amberway, imitated. It needs no internet.

get() answers like a real server: a status, headers and a text."""
import json
import os
from datetime import datetime, timezone

KEY = "demo-key-417"  # the only key that this server accepts
PAGE = 3              # sessions on one page
now = "2026-03-30T06:00:00+00:00"  # later changes are not known yet
trouble = {}  # {2: 500, 4: "timeout"} spoils the 2nd and the 4th call
calls = []    # every call that arrived


class Answer:
    def __init__(self, status, body, headers=None):
        self.status = status
        self.headers = headers or {}
        self.text = json.dumps(body)


def get(path, params=None, key=None, timeout=10):
    params = params or {}
    calls.append((path, params))
    wrong = trouble.get(len(calls))
    if os.environ.get("CHARGEAPI_OFFLINE") or wrong == "timeout":
        raise TimeoutError(f"no answer after {timeout} seconds")
    if wrong == 429:
        return Answer(429, {"error": "too many calls"}, {"Retry-After": "2"})
    if wrong:
        return Answer(wrong, {"error": "the server has a problem"})
    if key != KEY:
        return Answer(401, {"error": "unknown key"})
    if path != "/sessions":
        return Answer(404, {"error": f"nothing at {path}"})
    found = [s for s in _current() if _wanted(s, params)]
    start = int(params.get("cursor", "c0")[1:])
    after = start + PAGE
    return Answer(200, {
        "total": len(found),
        "sessions": found[start:after],
        "next": f"c{after}" if after < len(found) else None})


def _utc(text):
    return datetime.fromisoformat(text).astimezone(timezone.utc)


def _wanted(s, params):
    if "day" in params and str(_utc(s["start"]).date()) != params["day"]:
        return False
    since = params.get("updated_since")
    return since is None or _utc(s["updated_at"]) > _utc(since)


def _current():
    """The newest version of each session."""
    newest = {}
    for row in _ROWS:
        s = dict(zip(_NAMES, row))
        if _utc(s["updated_at"]) <= _utc(now):
            newest[s["id"]] = s
    return list(newest.values())


_NAMES = ("id", "station", "start", "end", "kwh", "price", "card",
          "updated_at")
_ROWS = [
    ("S-2041", "AW-01", "2026-03-27T07:52:00+01:00",
     "2026-03-27T08:31:00+01:00", 18.4, "7.36", "5520-1187",
     "2026-03-27T07:31:04+00:00"),
    ("S-2042", "AW-02", "2026-03-27T09:10:00+01:00",
     "2026-03-27T10:02:00+01:00", 24.75, "9.90", "1183-4402",
     "2026-03-27T09:02:10+00:00"),
    ("S-2043", "AW-01", "2026-03-27T12:40:00+01:00",
     "2026-03-27T13:05:00+01:00", 11.2, "4.48", "7741-0936",
     "2026-03-27T12:05:33+00:00"),
    ("S-2044", "AW-03", "2026-03-27T17:20:00+01:00",
     "2026-03-27T18:45:00+01:00", 38.5, "15.40", "5520-1187",
     "2026-03-27T17:45:21+00:00"),
    ("S-2045", "AW-02", "2026-03-28T00:20:00+01:00",
     "2026-03-28T01:35:00+01:00", 41.0, "16.40", "9067-2215",
     "2026-03-28T00:35:48+00:00"),
    ("S-2046", "AW-03", "2026-03-28T08:05:00+01:00",
     "2026-03-28T08:40:00+01:00", 15.5, "6.20", "3316-8054",
     "2026-03-28T07:40:12+00:00"),
    ("S-2047", "AW-01", "2026-03-28T10:30:00+01:00",
     "2026-03-28T11:20:00+01:00", 22.25, "8.90", "1183-4402",
     "2026-03-28T10:20:09+00:00"),
    ("S-2048", "AW-09", "2026-03-28T13:15:00+01:00",
     "2026-03-28T13:50:00+01:00", 14.0, "5.60", "7741-0936",
     "2026-03-28T12:50:27+00:00"),
    ("S-2049", "AW-01", "2026-03-28T19:45:00+01:00",
     "2026-03-28T21:00:00+01:00", 36.0, "14.40", "5520-1187",
     "2026-03-28T20:00:55+00:00"),
    # The station AW-03 had measured too much on 27 March.
    ("S-2044", "AW-03", "2026-03-27T17:20:00+01:00",
     "2026-03-27T18:45:00+01:00", 35.0, "14.00", "5520-1187",
     "2026-03-29T09:12:00+00:00"),
    ("S-2050", "AW-03", "2026-03-29T01:30:00+01:00",
     "2026-03-29T03:15:00+02:00", 14.0, "5.60", "9067-2215",
     "2026-03-29T01:15:30+00:00"),
    ("S-2051", "AW-02", "2026-03-29T11:00:00+02:00",
     "2026-03-29T11:50:00+02:00", 20.5, "8.20", "3316-8054",
     "2026-03-29T09:50:18+00:00"),
    ("S-2052", "AW-01", "2026-03-29T14:20:00+02:00",
     "2026-03-29T15:00:00+02:00", 17.75, None, "2478-6690",
     "2026-03-29T13:00:41+00:00"),
    ("S-2053", "AW-02", "2026-03-29T20:10:00+02:00",
     "2026-03-29T21:30:00+02:00", 33.0, "13.20", "1183-4402",
     "2026-03-29T19:30:06+00:00"),
]
`
const day = (rows: string) => `session;station;start_utc;minutes;kwh;price\n${rows}\n`
/** Files that every step can read: the API, and one file a day from the partner. */
export const files: Files = {
  'chargeapi.py': api,
  'inbox/gridley_2026-03-27.csv': day(`G-301;GR-1;27.03.2026 07:15;42;16,40;6,56
G-302;GR-2;27.03.2026 10:05;31;12,00;4,80
G-303;GR-1;27.03.2026 17:30;65;27,50;11,00`),
  'inbox/gridley_2026-03-28.csv': day(`G-304;GR-2;28.03.2026 06:50;38;14,75;5,90
G-305;GR-1;28.03.2026 09:20;55;n/a;8,00
G-306;GR-1;28.03.2026 15:40;47;19,00;7,60`),
  'inbox/gridley_2026-03-29.csv': day(`G-307;GR-2;29.03.2026 08:05;60;25,25;10,10
G-308;GR-1;29.03.2026 12:30;44;17,50;7,00`),
}
/** A wrong answer made from the model answer, by changing a few places. */
export const mine = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [from, to]) => {
  if (!c.includes(from)) throw new Error(`Not in the model answer: ${from}`)
  return c.replace(from, () => to)
}, code)
