import { chain } from '../chain.ts'
import { ask, check, fix, read, says } from '../make.ts'
import type { Unit } from '../types.ts'
import { code7 } from './unit3.ts'
import { after, mine, py } from './data.ts'

// Checks: what is missing, what does not match, what was refused.
const dayRule = py`def day_rule(sale, day):
    if sale.day != day:
        return f"sold on {sale.day}, not on {day}"

RULES.append(day_rule)`
const closingFn = py`def read_closing(path="closing_totals.csv"):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return {(r["shop"], r["day"]): money(r["total"])
                for r in csv.DictReader(f)}`
const missingFn = py`def missing_shops(con, day):
    rows = con.execute("SELECT shop FROM loads WHERE day = ?", (day,))
    loaded = {row[0] for row in rows}
    return [shop for shop in SHOPS if shop not in loaded]

def newest_day(con, shop):
    row = con.execute("SELECT MAX(day) FROM loads WHERE shop = ?", (shop,))
    return row.fetchone()[0]`
const mismatchFn = py`def euros(cents):
    return f"{cents / 100:.2f}"

def mismatches(con, day, closing):
    ours = totals(con, day)
    return [(shop, ours[shop], closing[shop, day]) for shop in ours
            if (shop, day) in closing and ours[shop] != closing[shop, day]]`
const warningsFn = py`def day_warnings(con, day, closing):
    warnings = []
    for shop in missing_shops(con, day):
        warnings.append(f"{SHOPS[shop]}: no file for {day}, "
                        f"newest is {newest_day(con, shop)}")
    for shop, ours, typed in mismatches(con, day, closing):
        warnings.append(f"{SHOPS[shop]}: till lines {euros(ours)}, "
                        f"manager typed {euros(typed)}")
    for shop, count in con.execute("""SELECT shop, COUNT(*) FROM refused
            WHERE day = ? GROUP BY shop ORDER BY shop""", (day,)):
        warnings.append(f"{SHOPS[shop]}: {count} refused line(s)")
    for shop, code in unknown_codes(con, day):
        warnings.append(f"{SHOPS[shop]}: unknown product {code}")
    return warnings`

const week = 'con = connect(":memory:")\nload_products(con)\nmake_view(con)\nfor d in days_in():\n    load_day(con, d)\n'

const checksSteps = chain(code7, [
  read('A report must say what it does not know', 'A total that looks right and is not is worse than no total. So every morning the program asks: which shop sent **nothing**, whose till total differs from the manager\'s number, what was refused, and which code is unknown.\n\nEach answer becomes a sentence in the report.', py`warnings = ["Old Station: no file for 2026-03-05"]
print("Warnings:" if warnings else "No warnings", *warnings)`),
  { t: 'build', q: 'Start with the rule from Friday. Write `day_rule(sale, day)`, with the reason `sold on <sale day>, not on <day>`, and add it to `RULES`.', start: 'def day_rule(sale, day):\n    \n\nRULES.append(day_rule)\n', solution: dayRule, hint: 'Compare `sale.day` with `day`. Return a text only when they differ.', done: 'Every later load has this protection. You found the reason yourself.', checks: [
    check('It is in the list', 'Add the rule to `RULES`, so that `check` and `sort_lines` use it.', 'print([r.__name__ for r in RULES])', mine(dayRule, ['RULES.append(day_rule)', ''])),
    check('Other days are refused', 'A sale of another day should get the reason, and a sale of the same day none.', 'for d in ("2026-03-05", "2026-03-06", "2026-03-07"):\n    print(check(Sale("river", "R", 1, d, "P01", 1, 1), "2026-03-06"))', mine(dayRule, ['sale.day != day', 'sale.day < day'])) ] },
  { t: 'build', q: 'Write `read_closing(path="closing_totals.csv")`: a dictionary from `(shop, day)` to the cents that the manager typed. The columns are `shop`, `day` and `total`.', start: 'def read_closing(path="closing_totals.csv"):\n    \n', solution: closingFn, hint: 'A dictionary comprehension over `csv.DictReader`. `money` reads the total.', done: 'Typed numbers, read with the same care as till numbers.', checks: [
    check('All totals', 'Each line gives one entry. The total is in cents.', 'c = read_closing()\nprint(len(c), c["river", "2026-03-03"], c["market", "2026-03-02"])', mine(closingFn, ['money(r["total"])', 'int(float(r["total"]))'])),
    check('Another file', 'Read the file that `path` names.', 'Path("t.csv").write_text("shop,day,total\\nhill,2026-04-01,12.05\\n")\nprint(read_closing("t.csv"))', mine(closingFn, ['open(path,', 'open("closing_totals.csv",'])) ] },
  { t: 'build', q: 'Write `missing_shops(con, day)`: the shop codes of `SHOPS` that have no row in `loads` for that day.\n\nThen `newest_day(con, shop)`: the newest day that the shop loaded, or `None`. This is the **freshness** of a shop.', start: 'def missing_shops(con, day):\n    \n\ndef newest_day(con, shop):\n    \n', solution: missingFn, hint: 'A set of loaded shops, then a list over `SHOPS`. `SELECT MAX(day)` gives `None` for no rows.', done: 'You can say "no file" and since when, not only show a smaller number.', checks: [
    check('Who is missing', 'Old Station sent nothing on 5 March. On other days, nobody is missing.', `${week}print(missing_shops(con, "2026-03-05"), missing_shops(con, "2026-03-04"))`, mine(missingFn, ['WHERE day = ?", (day,))', 'WHERE day >= ?", ("2026-03-02",))'])),
    check('All shops on an unloaded day', 'A day without any file should list all four shops, in the order of `SHOPS`.', `${week}print(missing_shops(con, "2026-03-09"))`, mine(missingFn, ['[shop for shop in SHOPS if shop not in loaded]', 'sorted(set(SHOPS) - loaded)'])),
    check('Newest day of a shop', 'Take the largest day of that shop, or `None`.', `${week}print(newest_day(con, "station"), newest_day(con, "hill"), newest_day(con, "closed"))`, mine(missingFn, ['WHERE shop = ?", (shop,))\n    return', 'WHERE shop != ?", ("",))\n    return'])) ] },
  says('`closing[shop, day]` is a dictionary with a **pair** as the key. What does this print?', 'closing = {("hill", "2026-03-02"): 2890}\nprint(("hill", "2026-03-02") in closing, ("hill", "2026-03-03") in closing)', [
    ['True False', 'Yes. Both parts of the key must match.'],
    ['True True', 'The second day is not in the dictionary.'],
    ['False False', 'A tuple can be a key, and the first one is there.'] ]),
  { t: 'build', q: 'Write `euros(cents)`, with two decimals. Then `mismatches(con, day, closing)`: a list of `(shop, till cents, typed cents)` for the loaded shops whose `totals` differ from `closing`. Skip a shop that has no typed number.', start: 'def euros(cents):\n    \n\ndef mismatches(con, day, closing):\n    \n', solution: mismatchFn, hint: '`totals(con, day)` gives the till side. Compare only when `(shop, day)` is in `closing`.', done: 'Every difference is found by the program, not by Nadia.', checks: [
    check('The differences of the week', 'Only shops whose numbers differ belong in the list.', `${week}c = read_closing()\nfor d in days_in():\n    print(d, mismatches(con, d, c))`, mine(mismatchFn, ['ours[shop] != closing[shop, day]', 'ours[shop] > closing[shop, day]'])),
    check('No typed number, no mismatch', 'A shop without a typed total cannot differ. Skip it.', `${week}print(mismatches(con, "2026-03-03", {}))`, mine(mismatchFn, ['if (shop, day) in closing and ours[shop] != closing[shop, day]', 'if ours[shop] != closing.get((shop, day), 0)'])),
    check('euros', 'Two decimals, with the minus sign for refunds.', 'print(euros(2890), euros(-320), euros(5))', mine(mismatchFn, ['f"{cents / 100:.2f}"', 'str(cents / 100)'])) ] },
  { t: 'build', q: 'Write `day_warnings(con, day, closing)`: a list of sentences, in this order. Each starts with the shop name.\n\n`<Shop>: no file for <day>, newest is <day>`\n\n`<Shop>: till lines 1.00, manager typed 2.00`\n\n`<Shop>: <n> refused line(s)`\n\n`<Shop>: unknown product <code>`', start: 'def day_warnings(con, day, closing):\n    warnings = []\n    \n    return warnings\n', solution: warningsFn, hint: 'Four loops, one for each kind. The third is a short query on `refused`, and `unknown_codes` does the fourth.', done: 'One list that says everything that is not in order.', checks: [
    check('A quiet day has no warnings', 'Only real problems belong in the list.', `${week}print(day_warnings(con, "2026-03-02", read_closing()))`, mine(warningsFn, ['    return warnings', '    return warnings or ["all fine"]'])),
    check('The week in sentences', 'Compare the text and the order with the task.', `${week}c = read_closing()\nfor d in days_in():\n    print(d, day_warnings(con, d, c))`, mine(warningsFn, ['warnings.append(f"{SHOPS[shop]}: {count} refused line(s)")', 'warnings.append(f"{shop}: {count} refused line(s)")'])) ] },
  fix('This check for stale shops never warns, because it compares a date with the newest day of **any** shop. Fix `stale`: a shop is stale when its own newest day is older than `day`.', { start: py`def stale(newest, day):
    latest = max(newest.values())
    return [shop for shop in newest if latest < day]

print(stale({"hill": "2026-03-05", "station": "2026-03-04"}, "2026-03-05"))`, solution: py`def stale(newest, day):
    return [shop for shop in newest if newest[shop] < day]

print(stale({"hill": "2026-03-05", "station": "2026-03-04"}, "2026-03-05"))`, hint: 'Compare each shop with `day`, not the largest date.', done: 'A check over all shops together hides the one that stopped.', probe: { code: 'print(stale({"a": "2026-03-01", "b": "2026-03-01"}, "2026-03-02"), stale({}, "2026-03-02"))', why: 'We asked about two old shops and about none.' }, mistakes: [
    [/max\(/, 'The newest day of all shops hides one that stopped. Use the day of each shop.', py`def stale(newest, day):
    latest = max(newest.values())
    return [shop for shop in newest if latest < day]

print([])`] ] }),
  ask('The closing total of Hillview differs by 6.30 on 4 March. What should the program do?', [
    ['Report both numbers and let a person decide', 'The program cannot know whether the till or the typing is wrong.'],
    ['Change the till total to match the typed one', 'That hides a fault, and no line in the database would explain the number.'],
    ['Leave out Hillview from the report', 'Then the whole day of one shop is missing for a difference that one sentence can show.'] ])
])

const part5: Unit['lessons'][number] = { id: 'de-project-8', title: 'Check against the truth', summary: 'Missing, different, refused, unknown', file: 'daily_sales_part5.py', built: 'morning checks', uses: ['de-project-3', 'de-project-4', 'de-project-6', 'de-project-7'], ending: py`con = connect()
load_products(con)
make_view(con)
closing = read_closing()
for day in days_in():
    load_day(con, day)
    print(day, day_warnings(con, day, closing))`, proof: { has: 'Old Station: no file for 2026-03-05, newest is 2026-03-04' }, steps: checksSteps }

// The report.
const shopRows = py`def shop_rows(con, day):
    previous = con.execute(
        "SELECT MAX(day) FROM loads WHERE day < ?", (day,)).fetchone()[0]
    now, before = totals(con, day), totals(con, previous)
    return [(SHOPS[s], now.get(s), before.get(s)) for s in SHOPS]

def change(now, before):
    if before is None:
        return "new"
    return f"{(now - before) / 100:+.2f}"`
const refundsFn = py`def refunds(con, day):
    return con.execute("""SELECT shop, name, qty, cents FROM sales_named
        WHERE day = ? AND cents < 0 ORDER BY shop, name""", (day,)).fetchall()`
const textFn = py`def text_report(con, day, closing):
    rows = shop_rows(con, day)
    total = sum(now for _, now, _ in rows if now is not None)
    out = [f"Harvest Lane, {day}", f"Total: {euros(total)}"]
    for name, now, before in rows:
        if now is None:
            out.append(f"{name}: no data")
        else:
            out.append(f"{name}: {euros(now)} ({change(now, before)})")
    out.append("Top products:")
    out += [f"  {name} x{qty}: {euros(cents)}"
            for name, qty, cents in top_products(con, day)]
    back = refunds(con, day)
    out.append(f"Refunds: {len(back)}, {euros(sum(r[3] for r in back))}")
    warnings = day_warnings(con, day, closing)
    out.append("Warnings:" if warnings else "No warnings")
    out += [f"  {w}" for w in warnings]
    return "\n".join(out)`
const tableFn = py`def table(head, rows):
    def cells(tag, values):
        return "".join(f"<{tag}>{escape(str(v))}</{tag}>" for v in values)
    body = "".join(f"<tr>{cells('td', row)}</tr>" for row in rows)
    return f"<table><tr>{cells('th', head)}</tr>{body}</table>"`
const style = py`from html import escape

STYLE = """
@import url(https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&family=Gabarito:wght@700&display=swap);
body{font:15px/1.45 Figtree,system-ui,sans-serif;margin:0 auto;max-width:720px;
padding:16px;color:#0b1e3f;background:#f4f4ed}
h1,.total{background:#0b1e3f;color:#fffffb;margin:0;padding:16px 18px 0}
h1,h2,.total{font-family:Gabarito,Figtree,system-ui,sans-serif}
h1{font-size:20px;border-radius:14px 14px 0 0}
.total{font-size:36px;font-weight:700;line-height:1.2;color:#f6d673;
padding:2px 18px 16px;border-radius:0 0 14px 14px}
.total small{font-size:14px;font-weight:400;color:#d0d3d3}
h2{font-size:17px;margin:20px 0 8px}
.warn{background:#fbe9b0;border-radius:12px;padding:10px 14px;margin-top:12px}
.warn ul{margin:0;padding-left:18px}.warn li::marker{color:#805a14}
.num{overflow-x:auto;background:#fffffb;border:1px solid #d0d3d3;
border-radius:12px}
table{border-collapse:collapse;width:100%}
th,td{padding:7px 14px;text-align:left}
th{font-size:13px;background:#e6e8e6;color:#525d75}
td{border-top:1px solid #d0d3d3}
.num th:not(:first-child),.num td:not(:first-child){text-align:right;
white-space:nowrap;font-variant-numeric:tabular-nums}
.bad{list-style:none;margin:0;padding:0}
.bad li{background:#f8dfd9;border-radius:12px;padding:10px 14px;
margin-bottom:8px}.bad b{color:#a83a34}
code{display:block;font-size:13px;color:#525d75;overflow-wrap:anywhere}
"""`
const htmlFn = py`def html_report(con, day, closing):
    rows = shop_rows(con, day)
    total = sum(now for _, now, _ in rows if now is not None)
    shops = [(n, "no data", "") if now is None else
             (n, euros(now), change(now, before)) for n, now, before in rows]
    top = [(n, q, euros(c)) for n, q, c in top_products(con, day)]
    back = [(f"{SHOPS[s]}: {n}", q, euros(c))
            for s, n, q, c in refunds(con, day)]
    refused = con.execute("""SELECT file, number, reason, text FROM refused
        WHERE day = ? ORDER BY file, number""", (day,)).fetchall()
    items = "".join(f"<li>{escape(w)}</li>"
                    for w in day_warnings(con, day, closing))
    parts = [f"<h1>Harvest Lane, {escape(day)}</h1>",
             f'<p class="total">{euros(total)} <small>total sales</small></p>',
             f'<div class="warn"><ul>{items or "<li>No warnings</li>"}</ul></div>',
             "<h2>Shops</h2>", '<div class="num">',
             table(["Shop", "Sales", "Change"], shops), "</div>",
             "<h2>Top products</h2>", '<div class="num">',
             table(["Product", "Sold", "Money"], top), "</div>"]
    if back:
        parts += ["<h2>Refunds</h2>", '<div class="num">',
                  table(["Refund", "Qty", "Money"], back), "</div>"]
    if refused:
        bad = "".join(f"<li><b>{escape(why)}</b> in {escape(file)}, line {n}"
                      f"<code>{escape(text)}</code></li>"
                      for file, n, why, text in refused)
        parts += ["<h2>Refused lines</h2>", f'<ul class="bad">{bad}</ul>']
    head = ('<!doctype html><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            f"<title>Sales {escape(day)}</title><style>{STYLE}</style>")
    return head + "".join(parts)`
const writeFn = py`def write_report(con, day, closing, folder="."):
    page = Path(folder) / "report.html"
    page.write_text(html_report(con, day, closing), encoding="utf-8")
    text = Path(folder) / "report.txt"
    text.write_text(text_report(con, day, closing) + "\n", encoding="utf-8")
    return page, text`

const reportSteps = chain(after(checksSteps), [
  read('The morning page', 'Nadia reads on a phone at 07:00. The page must show the total, the warnings **first**, then the shops, the best products, refunds and refused lines.\n\nThe page is one file with its style inside, so you can send it by mail. Everything that came from a file goes through `html.escape`.', py`from html import escape
print(escape('<b>"Milk" & bread</b>'))`),
  { t: 'build', q: 'Write `shop_rows(con, day)`: for each shop of `SHOPS`, `(name, cents, before)`, where `before` is the total of the newest **earlier** loaded day. Use `totals`. A shop without a number gets `None`.\n\nThen `change(now, before)`: `new` when `before` is `None`, otherwise the difference such as `+2.50`.', start: 'def shop_rows(con, day):\n    \n\ndef change(now, before):\n    \n', solution: shopRows, hint: '`MAX(day) ... WHERE day < ?` finds the day before. `f"{x:+.2f}"` always writes the sign.', done: 'Four shops, each with today and the day before.', checks: [
    check('The first day has no before', 'On the first day, `before` is `None` for every shop.', `${week}print([b for n, c, b in shop_rows(con, "2026-03-02")])`, mine(shopRows, ['WHERE day < ?', 'WHERE day <= ?'])),
    check('Names, today and before', 'Give the shop names and both totals. Old Station has no number on 5 March.', `${week}print(shop_rows(con, "2026-03-03"))\nprint(shop_rows(con, "2026-03-05"))`, mine(shopRows, ['[(SHOPS[s], now.get(s)', '[(s, now.get(s)'])),
    check('change', 'Write the sign, also for a plus, and `new` for `None` only.', 'print(change(3000, 2750), change(2750, 3000), change(500, 500), change(500, 0), change(1, None))', mine(shopRows, ['if before is None', 'if not before'])) ] },
  { t: 'build', q: 'Write `refunds(con, day)`: a list of `(shop, name, qty, cents)` for the lines with a negative amount on that day, ordered by shop and name.', start: 'def refunds(con, day):\n    \n', solution: refundsFn, hint: 'Read from `sales_named` with `cents < 0`.', done: 'Refunds are visible, not hidden inside a total.', checks: [
    check('Only refunds of that day', 'Filter on the day and on `cents < 0`.', `${week}print([len(refunds(con, d)) for d in days_in()])`, mine(refundsFn, ['WHERE day = ? AND cents < 0', 'WHERE day >= ? AND cents < 0'])),
    check('Shop, name, quantity and money', 'Return these four values in this order, with the product name and not the code.', `${week}print(refunds(con, "2026-03-02"), refunds(con, "2026-03-04"))`, mine(refundsFn, ['SELECT shop, name, qty, cents', 'SELECT shop, code, qty, cents'])) ] },
  { t: 'build', q: 'Write `text_report(con, day, closing)`: one text with these lines.\n\n`Harvest Lane, <day>` and `Total: 0.00`\n\n`<Shop>: 1.00 (+0.50)` or `<Shop>: no data`, in the order of `shop_rows`\n\n`Top products:` then `  <name> x<qty>: 1.00`\n\n`Refunds: <n>, -1.00`\n\n`Warnings:` then `  <warning>`, or `No warnings`', start: 'def text_report(con, day, closing):\n    \n', solution: textFn, hint: 'Build a list of lines and join them with `"\\n"`. Every number goes through `euros`.', done: 'You can paste this into a message, and it reads well.', checks: [
    check('The whole text of a day', 'Compare line by line with the task.', `${week}print(text_report(con, "2026-03-05", read_closing()))`, mine(textFn, ['out.append(f"{name}: no data")', 'out.append(f"{name}: 0.00")'])),
    check('A quiet day', 'A day without problems ends with `No warnings`.', `${week}print(text_report(con, "2026-03-02", read_closing()).split("\\n")[-1])`, mine(textFn, ['"No warnings"', '"Warnings:"'])) ] },
  { t: 'build', given: style, q: 'The style is typed for you. Write `table(head, rows)`: an HTML table as text, with a `<th>` for each head and a `<td>` for each value. Pass **every** value through `escape(str(...))`.', start: 'def table(head, rows):\n    \n', solution: tableFn, hint: 'A small inner function that builds the cells of one row saves you from writing it twice.', done: 'A product name with `<` in it can no longer break the page.', checks: [
    check('The parts of a table', 'One header row with `th`, and one row of `td` for each entry.', 'print(table(["A", "B"], [(1, 2), (3, 4)]))', mine(tableFn, ['return f"<table><tr>{cells(\'th\', head)}</tr>{body}</table>"', 'return f"<table>{body}</table>"'])),
    check('Nothing can break the page', 'Escape every value, in the header and in the body.', 'print(table(["<i>"], [("<b> & co",)]))', mine(tableFn, ['escape(str(v))', 'str(v)'])) ] },
  { t: 'build', q: 'Now the page. Write `html_report(con, day, closing)`. Give it a heading, the total, and the warnings as a list in a box near the top. Use `table` for shops, top products and refunds, and show the refused lines as a list with their file, line number, reason and text. Use `STYLE`, and `escape` everything from a file.\n\nThe headings are `Shops`, `Top products`, `Refunds` and `Refused lines` (as `<h2>`). The last two can be left out when empty.', start: 'def html_report(con, day, closing):\n    \n', solution: htmlFn, hint: 'Make a list of text parts and join them. Start with `<!doctype html>` and the style.', done: 'Open it in a browser later. This is what Nadia sees.', checks: [
    check('The sections', 'The page has headings for Shops, Top products, Refunds and Refused lines on a day that has them.', `${week}page = html_report(con, "2026-03-04", read_closing())\nprint([h in page for h in ("<h2>Shops</h2>", "<h2>Top products</h2>", "<h2>Refunds</h2>", "<h2>Refused lines</h2>")])`, mine(htmlFn, ['    if refused:', '    if refused and not back:'])),
    check('Warnings are in the page', 'Put each warning of `day_warnings` in the page, escaped.', `${week}page = html_report(con, "2026-03-05", read_closing())\nprint("Old Station: no file for 2026-03-05" in page, "No warnings" in page)`, mine(htmlFn, ['for w in day_warnings(con, day, closing)', 'for w in []'])),
    check('A full document', 'Start with `<!doctype html>`, set `utf-8` and use `STYLE`.', `${week}page = html_report(con, "2026-03-02", read_closing())\nprint(page.startswith("<!doctype html>"), \'charset="utf-8"\' in page, ".warn{" in page)`, mine(htmlFn, ['<style>{STYLE}</style>', ''])) ] },
  { t: 'build', q: 'Write `write_report(con, day, closing, folder=".")`: write `report.html` and `report.txt` in the folder, both with `encoding="utf-8"`, and return the two paths.', start: 'def write_report(con, day, closing, folder="."):\n    \n', solution: writeFn, hint: '`Path(folder) / "report.html"`, then `write_text`.', done: 'Two files that are ready to send.', checks: [
    check('Both files are written', 'Write the page and the text, and end the text with a new line.', `${week}write_report(con, "2026-03-04", read_closing())\nprint(Path("report.html").read_text()[:15], Path("report.txt").read_text().startswith("Harvest Lane, 2026-03-04"), Path("report.txt").read_text().endswith("\\n"))`, mine(writeFn, [' + "\\n"', ''])),
    check('Another folder', 'Use `folder` for both files.', `Path("out").mkdir()\n${week}print([str(p) for p in write_report(con, "2026-03-04", read_closing(), "out")], Path("out/report.txt").exists())`, mine(writeFn, ['Path(folder) / "report.txt"', 'Path("report.txt")'])) ] }
])

const part6: Unit['lessons'][number] = { id: 'de-project-9', title: 'The morning report', summary: 'One page and one short text', file: 'daily_sales_part6.py', built: 'morning report', uses: ['de-project-3', 'de-project-4', 'de-project-6', 'de-project-7', 'de-project-8'], ending: py`con = connect()
load_products(con)
make_view(con)
for day in days_in():
    load_day(con, day)
write_report(con, "2026-03-05", read_closing())
print(text_report(con, "2026-03-05", read_closing()))
print("Open report.html in a browser.")`, proof: { has: 'Old Station: no file' }, steps: reportSteps }

// One command.
const logFn = py`RUNS = """CREATE TABLE IF NOT EXISTS runs (
    day TEXT, shop TEXT, status TEXT, message TEXT,
    PRIMARY KEY (day, shop))"""

def log(con, day, shop, status, message=""):
    with con:
        con.execute(RUNS)
        con.execute("INSERT OR REPLACE INTO runs VALUES (?, ?, ?, ?)",
                    (day, shop, status, message))`
const runFn = py`def run(con, day, folder="inbox"):
    files = newest_files(day, folder)
    results = {}
    for shop in SHOPS:
        status, message = "missing", ""
        if shop in files:
            try:
                load_file(con, files[shop])
                status, message = "ok", files[shop].name
            except Exception as error:
                status = "failed"
                message = f"{type(error).__name__}: {error}"
        log(con, day, shop, status, message)
        results[shop] = status
    return results`
const backfillFn = py`def backfill(con, folder="inbox"):
    return {day: run(con, day, folder) for day in days_in(folder)}`
const snapshotFn = py`def snapshot(con):
    return [con.execute(f"SELECT * FROM {name} ORDER BY 1, 2, 3").fetchall()
            for name in ("sales", "refused", "raw", "loads")]`
const testsFn = py`def test_money():
    assert money("3,60") == 360
    assert money("-3,20") == -320

def test_early_sale_keeps_local_day():
    line = ('{"receipt": "H-1", "line": 1, "at": "2026-03-01T23:20:00Z",'
            ' "sku": "P05", "qty": 1, "cents": 450}')
    assert parse_new("hill", line).day == "2026-03-02"

def test_second_load_changes_nothing():
    con = connect(":memory:")
    load_day(con, days_in()[0])
    first = snapshot(con)
    load_day(con, days_in()[0])
    assert snapshot(con) == first

def run_tests():
    tests = [test_money, test_early_sale_keeps_local_day,
             test_second_load_changes_nothing]
    for test in tests:
        test()
    return len(tests)`

const failedFn = py`def day_warnings(con, day, closing):
    con.execute(RUNS)
    failed = con.execute("""SELECT shop, message FROM runs
        WHERE day = ? AND status = 'failed' ORDER BY shop""",
        (day,)).fetchall()
    broken = [f"{SHOPS[s]}: file not loaded, {m}" for s, m in failed]
    wrong = tuple(f"{SHOPS[s]}: no file" for s, _ in failed)
    return broken + [w for w in file_warnings(con, day, closing)
                     if not w.startswith(wrong)]`
const broken = 'Path("inbox/hill_2026-03-09.jsonl").write_bytes(b"\\xff\\xfe\\x00")\nPath("inbox/market_2026-03-09.txt").write_text("receipt;line;sold_at;code;qty;amount\\nM-1;1;09.03.2026 08:00;P01;1;1,80\\n")\nrun(con, "2026-03-09")\n'

const runSetup = 'con = connect(":memory:")\nload_products(con)\nmake_view(con)\n'

const runSteps = chain(after(reportSteps), [
  read('One command for the whole night', 'Nobody will type function calls at 06:30. One command must find the files, load them, and write the report.\n\nA failing shop must not stop the other three. Every run leaves a line in a log, so that in the morning you can see what happened.', py`for shop in ["hill", "market"]:
    try:
        if shop == "hill":
            raise ValueError("broken file")
        print(shop, "ok")
    except ValueError as error:
        print(shop, "failed:", error)`),
  { t: 'build', given: 'RUNS = """CREATE TABLE IF NOT EXISTS runs (\n    day TEXT, shop TEXT, status TEXT, message TEXT,\n    PRIMARY KEY (day, shop))"""', q: 'The table for the log is typed for you: one row for each day and shop, holding the newest result.\n\nWrite `log(con, day, shop, status, message="")`. In one transaction, create the table and `INSERT OR REPLACE` the row.', start: 'def log(con, day, shop, status, message=""):\n    \n', solution: logFn.slice(logFn.indexOf('def log')), hint: '`with con:`, then the CREATE and the insert with four `?`.', done: 'A second run updates the row, so the log does not grow without end.', checks: [
    check('A run is written down', 'Write the four values to `runs`.', 'con = connect(":memory:")\nlog(con, "2026-03-02", "hill", "ok", "f.jsonl")\nlog(con, "2026-03-02", "river", "missing")\nprint(con.execute("SELECT * FROM runs ORDER BY shop").fetchall())', mine(logFn.slice(logFn.indexOf('def log')), ['(day, shop, status, message))', '(day, shop, status, ""))'])),
    check('The newest result replaces the old', 'Use `INSERT OR REPLACE`.', 'con = connect(":memory:")\nlog(con, "d", "hill", "failed", "x")\nlog(con, "d", "hill", "ok")\nprint(con.execute("SELECT status, COUNT(*) FROM runs").fetchone())', mine(logFn.slice(logFn.indexOf('def log')), ['INSERT OR REPLACE', 'INSERT OR IGNORE'])),
    check('It is committed', 'Use `with con:`, so that the log survives a rollback.', 'con = connect(":memory:")\nlog(con, "d", "hill", "ok")\ncon.rollback()\nprint(con.execute("SELECT COUNT(*) FROM runs").fetchone()[0])', mine(logFn.slice(logFn.indexOf('def log')), ['    with con:\n', '    if True:\n'])) ] },
  { t: 'build', q: 'Write `run(con, day, folder="inbox")`. For each shop in `SHOPS`: with no newest file, the status is `missing`. Otherwise `load_file` it: `ok` with the file name, or on **any** error `failed` with `ErrorName: message`.\n\nLog every shop, and return `{shop: status}`.', start: 'def run(con, day, folder="inbox"):\n    files = newest_files(day, folder)\n    results = {}\n    \n    return results\n', solution: runFn, hint: 'Start each shop with `missing`, and change it inside an `if`. `type(error).__name__` is the name of the error.', done: 'One bad file costs one shop, not the night.', checks: [
    check('ok and missing', 'Old Station has no file on 5 March. The others are ok.', `${runSetup}print(run(con, "2026-03-05"))\nprint(con.execute("SELECT shop, status, message FROM runs ORDER BY shop").fetchall())`, mine(runFn, ['status, message = "ok", files[shop].name', 'status, message = "ok", ""'])),
    check('A broken shop does not stop the others', 'Catch the error of one shop, and go on. Here a file is not UTF-8.', `${runSetup}Path("inbox/hill_2026-03-09.jsonl").write_bytes(b"\\xff\\xfe\\x00")\nPath("inbox/market_2026-03-09.txt").write_text("receipt;line;sold_at;code;qty;amount\\nM-1;1;09.03.2026 08:00;P01;1;1,80\\n")\nprint(run(con, "2026-03-09"))\nprint(con.execute("SELECT message FROM runs WHERE status = 'failed'").fetchone()[0][:18])`, mine(runFn, ['except Exception as error:', 'except sqlite3.Error as error:'])) ] },
  { t: 'build', q: 'Write `backfill(con, folder="inbox")`: call `run` for every day of `days_in(folder)`, and return `{day: results}`. This also repeats old days, and that is safe.', start: 'def backfill(con, folder="inbox"):\n    \n', solution: backfillFn, hint: 'A dictionary comprehension is enough.', done: 'A file that arrives late is picked up by the next run.', checks: [
    check('All days', 'Run each day of the folder once.', `${runSetup}print(list(backfill(con)))`, mine(backfillFn, ['days_in(folder)}', 'days_in(folder)[:-1]}'])),
    check('A late file arrives', 'A new run picks up a file that is new in the folder.', `${runSetup}backfill(con)\nPath("inbox/station_2026-03-05.jsonl").write_text(Path("late/station_2026-03-05.jsonl").read_text())\nprint(backfill(con)["2026-03-05"]["station"])`, mine(backfillFn, ['    return {day: run(con, day, folder) for day in days_in(folder)}', '    done = {r[0] for r in con.execute("SELECT day FROM loads")}\n    return {day: run(con, day, folder) if day not in done else {"station": "skipped"} for day in days_in(folder)}'])) ] },
  { t: 'build', given: 'file_warnings = day_warnings', q: 'A file that came but is **broken** would be reported as "no file", and the shop would look for the wrong problem. The line typed for you keeps your first version as `file_warnings`.\n\nWrite a new `day_warnings(con, day, closing)`. For each `failed` row of `runs` on that day, ordered by shop, it starts with `<Shop>: file not loaded, <message>`. Then come the sentences of `file_warnings`, without the "no file" ones of the failed shops.', start: 'def day_warnings(con, day, closing):\n    con.execute(RUNS)\n    \n', solution: failedFn, hint: 'Collect the failed shops first. `text.startswith(...)` also takes a tuple of beginnings.', done: 'The report and the page call `day_warnings` by name, so both use the new one without a change.', checks: [
    check('A broken file is named, with its reason', 'Read the `failed` rows of `runs` for that day, and put their sentences first.', `${runSetup}${broken}print(day_warnings(con, "2026-03-09", {})[0].split(",")[0])`, mine(failedFn, ['return broken + [', 'return ['])),
    check('No false "no file"', 'Hillview did send a file on 9 March. Leave out the "no file" sentence of a shop that failed, and keep the others.', `${runSetup}${broken}print([w for w in day_warnings(con, "2026-03-09", {}) if "no file" in w])`, mine(failedFn, ['\n                     if not w.startswith(wrong)]', ']'])),
    check('Other days stay as they were', 'Filter the failed rows on the day that is passed in.', `${runSetup}${broken}backfill(con)\nprint(day_warnings(con, "2026-03-05", read_closing()))`, mine(failedFn, ["WHERE day = ? AND status = 'failed' ORDER BY shop\"\"\",\n        (day,)).fetchall()", "WHERE status = 'failed' ORDER BY shop\"\"\").fetchall()"])) ] },
  { t: 'build', q: 'Proof that a second run changes nothing. Write `snapshot(con)`: a list with all rows of `sales`, `refused`, `raw` and `loads`, each ordered by the first three columns.', start: 'def snapshot(con):\n    \n', solution: snapshotFn, hint: 'A comprehension over the four names, with an f-string for the table.', done: 'Two snapshots that are equal mean that nothing changed.', checks: [
    check('Four tables', 'Return the rows of all four tables, in that order.', `${runSetup}backfill(con)\nprint([len(t) for t in snapshot(con)])`, mine(snapshotFn, ['("sales", "refused", "raw", "loads")', '("sales", "refused", "loads")'])),
    check('A second run is equal', 'Order the rows, so that equal contents give equal lists.', `${runSetup}backfill(con)\na = snapshot(con)\nbackfill(con)\nprint(a == snapshot(con), a[0][0])`, mine(snapshotFn, ['ORDER BY 1, 2, 3', 'ORDER BY 1 DESC, 2, 3'])) ] },
  { t: 'build', q: 'Tests that run without any extra package. Write three test functions with `assert`: `test_money`, `test_early_sale_keeps_local_day` (a sale at `2026-03-01T23:20:00Z` is on 2 March) and `test_second_load_changes_nothing` (with `snapshot`). Then `run_tests()` runs all three and returns how many.', start: 'def test_money():\n    \n\ndef test_early_sale_keeps_local_day():\n    \n\ndef test_second_load_changes_nothing():\n    \n\ndef run_tests():\n    \n', solution: testsFn, hint: 'Use `connect(":memory:")` in the third test, so that no real database is touched.', done: 'When you change the program next month, one command tells you if something broke.', checks: [
    check('All three run', '`run_tests()` should call all three tests and return 3.', 'print(run_tests())', mine(testsFn, ['    for test in tests:\n        test()\n    return len(tests)', '    return 0'])),
    check('They catch a wrong money', 'If `money` is broken, `run_tests` must fail.', 'money = lambda text: 0\ntry:\n    run_tests()\n    print("missed")\nexcept AssertionError:\n    print("caught")', mine(testsFn, ['    assert money("3,60") == 360\n    assert money("-3,20") == -320', '    pass'])),
    check('They catch a wrong day', 'If the local day is lost, `run_tests` must fail.', 'LOCAL = timezone.utc\ntry:\n    run_tests()\n    print("missed")\nexcept AssertionError:\n    print("caught")', mine(testsFn, ['    assert parse_new("hill", line).day == "2026-03-02"', '    assert parse_new("hill", line).day'])) ] },
  read('Start it every morning', 'This practice page cannot run anything at night. On a real computer, the operating system starts your program.\n\nOn Linux and macOS a **cron** line does it: minute, hour, day, month, weekday, then the command. On Windows, the Task Scheduler does the same. The computer must be on at that time.', py`print("30 6 * * *  cd /home/shop/sales && python3 daily_sales.py")`),
  ask('The report is due at 07:00. Which cron line starts the program at 06:30 every day?', [
    ['30 6 * * * cd /home/shop/sales && python3 daily_sales.py', 'Minute 30 of hour 6, every day. The `cd` matters, since cron starts in another folder.'],
    ['6 30 * * * python3 daily_sales.py', 'The minute comes first. Here 30 would be an hour, which does not exist.'],
    ['30 6 * * 1 python3 daily_sales.py', 'The last field is the weekday. With 1 it runs only on Mondays.'] ])
])

const part7: Unit['lessons'][number] = { id: 'de-project-10', title: 'One command', summary: 'Run, log, recover and test', file: 'daily_sales_part7.py', built: 'nightly runner', uses: ['de-project-3', 'de-project-4', 'de-project-6', 'de-project-7', 'de-project-8', 'de-project-9'], ending: py`con = connect()
load_products(con)
make_view(con)
backfill(con)
print(run_tests(), "tests passed")`, proof: { has: '3 tests passed' }, steps: runSteps }

export const unit5: Unit = { title: 'Report and hand over', lessons: [part5, part6, part7] }
export const code10 = after(runSteps)
