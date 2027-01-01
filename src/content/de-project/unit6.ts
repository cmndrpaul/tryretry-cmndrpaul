import { chain } from '../chain.ts'
import { ask, check, fix, read } from '../make.ts'
import type { Unit } from '../types.ts'
import { code10 } from './unit5.ts'
import { mine, py } from './data.ts'

// The handover and the finished program.
const notes = py`DECISIONS = """Decisions
- A sale belongs to the local day of the shop (UTC+8).
- Refunds are kept and counted, as negative amounts.
- A refused line is stored with its reason and never changed by hand.
- The newest version of a file replaces the older one for that shop and day.
- A total that differs from the manager's is reported, not corrected.
"""`
const handover = py`def write_handover(con, folder="."):
    days = con.execute("SELECT COUNT(DISTINCT day) FROM loads").fetchone()[0]
    refused = con.execute("SELECT COUNT(*) FROM refused").fetchone()[0]
    out = ["Harvest Lane daily sales",
           "Run: python3 daily_sales.py (Python 3.11 or newer, no packages)",
           f"Days loaded: {days}. Refused lines: {refused}."]
    for shop in SHOPS:
        day = newest_day(con, shop) or "never"
        out.append(f"{SHOPS[shop]}: newest file {day}")
    out += ["", DECISIONS]
    path = Path(folder) / "README.txt"
    path.write_text("\n".join(out), encoding="utf-8")
    return path`
const summaryFn = py`def summary(con):
    def count(sql):
        return con.execute(sql).fetchone()[0]

    days = count("SELECT COUNT(DISTINCT day) FROM loads")
    sales = count("SELECT COUNT(*) FROM sales")
    refused = count("SELECT COUNT(*) FROM refused")
    failed = count("SELECT COUNT(*) FROM runs WHERE status = 'failed'")
    return (f"Days: {days}, sales lines: {sales}, "
            f"refused: {refused}, failed loads: {failed}")`
const argsFn = py`def read_args(argv=None):
    parser = argparse.ArgumentParser(description="Harvest Lane daily sales")
    parser.add_argument("--day", help="day to report, such as 2026-03-05")
    parser.add_argument("--folder", default="inbox", help="till files")
    parser.add_argument("--db", default="sales.db", help="database file")
    parser.add_argument("--test", action="store_true", help="run the tests")
    return parser.parse_args(argv)`
const mainFn = py`def main(argv=None):
    args = read_args(argv)
    if args.test:
        print(run_tests(), "tests passed")
        return
    con = connect(args.db)
    load_products(con)
    make_view(con)
    before = snapshot(con)
    backfill(con, args.folder)
    day = args.day or days_in(args.folder)[-1]
    closing = read_closing()
    page, text = write_report(con, day, closing)
    write_handover(con)
    print(text_report(con, day, closing))
    print()
    print(summary(con))
    print("Database changed:", "yes" if snapshot(con) != before else "no")
    print("Report:", page)`

const withRuns = 'con = connect(":memory:")\nload_products(con)\nmake_view(con)\nbackfill(con)\n'
const capture = 'import contextlib, io\ndef output(argv):\n    out = io.StringIO()\n    with contextlib.redirect_stdout(out):\n        main(argv)\n    return out.getvalue()\n'

const final = chain(code10, [
  read('Ready to hand over', 'A program that only you can run is not finished. Somebody else must be able to start it, read what it decided and fix it after you.\n\nSo the last pieces are a command line with options, a short handover file, a clear summary, and a run that you can repeat with no harm.', py`print("python3 daily_sales.py --day 2026-03-05")`),
  ask('Nadia asks for the report of 3 March again, next month. Which command helps?', [
    ['python3 daily_sales.py --day 2026-03-03', 'An option for the day repeats any report from what is in the database.'],
    ['Change the date inside the program', 'Then the program must be edited each time, and one typo breaks it.'],
    ['Delete the database and run it again', 'Nothing needs to be deleted. The database holds the old days.'] ]),
  { t: 'build', given: notes, q: 'The decisions are typed for you: read them, they are your answers to Nadia\'s questions. Write `write_handover(con, folder=".")`. It writes `README.txt` with these lines and returns the path:\n\n`Harvest Lane daily sales`\n\n`Run: python3 daily_sales.py (Python 3.11 or newer, no packages)`\n\n`Days loaded: 4. Refused lines: 2.`\n\n`<Shop>: newest file <day>` for each shop (or `never`)\n\nan empty line, then `DECISIONS`.', start: 'def write_handover(con, folder="."):\n    \n', solution: handover, hint: 'Two counts, a loop over `SHOPS` with `newest_day`, then join the lines with `"\\n"`.', done: 'Somebody new reads one file and knows how to run it and what you decided.', checks: [
    check('The facts of the week', 'Compare the first lines with the task.', `${withRuns}write_handover(con)\nprint("\\n".join(Path("README.txt").read_text().split("\\n")[:7]))`, mine(handover, ['f"Days loaded: {days}. Refused lines: {refused}."', 'f"Days loaded: {days}."'])),
    check('A shop that never sent a file', 'Write `never` for a shop without a load.', 'con = connect(":memory:")\nwrite_handover(con)\nprint(Path("README.txt").read_text().split("\\n")[3])', mine(handover, ['newest_day(con, shop) or "never"', 'newest_day(con, shop)'])),
    check('The decisions, and the folder', 'Add `DECISIONS` at the end and write into `folder`.', `${withRuns}Path("h").mkdir()\nprint(write_handover(con, "h").name, "Decisions" in Path("h/README.txt").read_text())`, mine(handover, ['out += ["", DECISIONS]', 'out += [""]'])) ] },
  { t: 'build', q: 'Write `summary(con)`: one line such as `Days: 4, sales lines: 90, refused: 2, failed loads: 0`. Count the days in `loads`, and the failed rows in `runs`.', start: 'def summary(con):\n    \n', solution: summaryFn, hint: 'A small inner function `count(sql)` keeps the four queries short.', done: 'One line tells you whether the night went well.', checks: [
    check('The four numbers', 'Compare the line with the task.', `${withRuns}print(summary(con))`, mine(summaryFn, ['failed = count("SELECT COUNT(*) FROM runs WHERE status = \'failed\'")', 'failed = count("SELECT COUNT(*) FROM runs WHERE status != \'ok\'")'])),
    check('Failed loads are counted', 'A failed row in `runs` must show up.', `${withRuns}log(con, "2026-03-09", "hill", "failed", "x")\nprint(summary(con))`, mine(summaryFn, ["status = 'failed'", "status = 'broken'"])) ] },
  { t: 'build', given: 'import argparse', q: 'The command line. Write `read_args(argv=None)` with `argparse`: `--day`, `--folder` (default `inbox`), `--db` (default `sales.db`) and `--test`, which is true when given. Return the parsed result.', start: 'def read_args(argv=None):\n    \n', solution: argsFn, hint: '`parser.add_argument("--test", action="store_true")`, and `parser.parse_args(argv)`.', done: '`python3 daily_sales.py --help` now explains itself, with no work from you.', checks: [
    check('The defaults', 'With no options: no day, the folder `inbox`, the file `sales.db`, and no test.', 'a = read_args([])\nprint(a.day, a.folder, a.db, a.test)', mine(argsFn, ['default="sales.db"', 'default="data.db"'])),
    check('Options are read', 'Each option takes its value, and `--test` needs none.', 'a = read_args(["--day", "2026-03-03", "--folder", "x", "--db", ":memory:", "--test"])\nprint(a.day, a.folder, a.db, a.test)', mine(argsFn, ['"--db", default', '"--database", dest="db", default'])) ] },
  { t: 'build', q: 'Last, write `main(argv=None)`. With `--test`, print `<n> tests passed` and stop. Otherwise: connect to `args.db`, load the products, make the view, take a `snapshot`, `backfill` the folder, and write report and handover for `args.day` or the newest day.\n\nThen print the text report, an empty line, the `summary`, `Database changed: yes` or `no`, and `Report: <path>`.', start: 'def main(argv=None):\n    args = read_args(argv)\n    \n', solution: mainFn, hint: 'Take the snapshot before `backfill` and compare after. `write_report` returns the two paths.', done: 'One command. It is your pipeline from the first file to the page.', checks: [
    check('A whole run', 'Compare what your program prints with the task.', `${capture}print(output(["--db", ":memory:"]))`, mine(mainFn, ['    print()\n    print(summary(con))', '    print(summary(con))'])),
    check('A second run changes nothing', 'Take the snapshot before you load, and compare it after.', `${capture}first = output(["--db", "a.db"])\nsecond = output(["--db", "a.db"])\nprint([x for x in first.split("\\n") if x.startswith("Database")])\nprint([x for x in second.split("\\n") if x.startswith("Database")])`, mine(mainFn, ['"yes" if snapshot(con) != before else "no"', '"yes"'])),
    check('Any day on request', '`--day` picks the day of the report.', `${capture}print(output(["--db", ":memory:", "--day", "2026-03-03"]).split("\\n")[0])`, mine(mainFn, ['day = args.day or days_in(args.folder)[-1]', 'day = days_in(args.folder)[-1]'])),
    check('Tests on request', 'With `--test`, run the tests and stop before any file is written.', `${capture}print(output(["--test"]).strip(), Path("report.html").exists())`, mine(mainFn, ['        print(run_tests(), "tests passed")\n        return', '        print(run_tests(), "tests passed")'])) ] },
  fix('A helper of a colleague says that something changed, on every second run. Fix `changed`: it compares the rows, whatever order the database returns them in.', { start: py`def changed(before, after):
    return before != after

print(changed([(1, "a"), (2, "b")], [(2, "b"), (1, "a")]))`, solution: py`def changed(before, after):
    return sorted(before) != sorted(after)

print(changed([(1, "a"), (2, "b")], [(2, "b"), (1, "a")]))`, hint: 'A database does not promise an order without ORDER BY. Sort both lists first.', done: 'Order is a promise only when you ask for it. Your `snapshot` uses ORDER BY.', probe: { code: 'print(changed([(1,)], [(1,), (2,)]), changed([(1,), (1,)], [(1,)]))', why: 'A new row, or a row that is gone, must still count as a change. Compare the sorted lists, not sets.' }, mistakes: [
    [/set\(/, 'A set drops repeated rows, so a double line would not be noticed. Compare sorted lists.', py`def changed(before, after):
    return set(before) != set(after)

print(changed([(1, "a"), (2, "b")], [(2, "b"), (1, "b")]))`] ] }),
  ask('The handover says the program runs each night. Station\'s file for 5 March was late, and it is now in `late/`. What do you tell the shop?', [
    ['Copy it into `inbox` and run the command again', 'The run loads the new file, and the report fills in. Everything else stays as it was.'],
    ['Edit the database and type the total in', 'A typed number has no lines behind it, and the next run would remove it.'],
    ['Wait, the program will find it in `late/`', 'The program reads the folder given with `--folder`, which is `inbox`. Nothing moves files for you.'] ]),
  ask('Which part of your work should the README **not** leave out?', [
    ['The decisions, such as which day a sale belongs to', 'A new person cannot guess them from the numbers, and a different choice gives different totals.'],
    ['Every line of the code', 'The code is the code. The README explains how to run it and why it decides as it does.'],
    ['The names of all variables', 'Names are in the program. They rarely help somebody who only runs it.'] ])
])

const build: Unit['lessons'][number] = { id: 'de-project-build', title: 'Hand over the pipeline', summary: 'One command, a report and a README', project: true, file: 'daily_sales.py', built: 'daily sales pipeline', uses: ['de-project-3', 'de-project-4', 'de-project-6', 'de-project-7', 'de-project-8', 'de-project-9', 'de-project-10'], ending: py`if __name__ == "__main__":
    main()`, proof: { has: 'Database changed: yes' }, steps: final }

export const unit6: Unit = { title: 'Hand it over', lessons: [build] }
