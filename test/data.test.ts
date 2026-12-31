import { beforeAll, describe, expect, it } from 'vitest'
import { rowsOf } from '../src/content/csv.ts'
import { scriptOf } from '../src/content/script.ts'
import type { CodeStep } from '../src/content/types.ts'
import { gradePython } from '../src/engine/grade-python.ts'
import type { RunResult } from '../src/engine/run.ts'
import { need, runIn } from './harness.ts'

beforeAll(() => need(['pandas', 'matplotlib', 'scikit-learn']), 180000)
const go = (code: string, before = '', files = {}) => runIn('python', before, code, [], files)
const HEAD = 'import sqlite3\nimport numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\ndf = pd.DataFrame({"day": ["Mon", "Tue", "Wed"], "cups": [12, 30, 21], "tea": [4, 8, 9]})\n'
const says = async (code: string) => { const r = await go(HEAD + code); expect(r, JSON.stringify(r)).toHaveProperty('ok', true); return r.out }
const step = { t: 'write', q: '', start: '', solution: '', done: 'ok', hint: '' } as CodeStep
const mark = (code: string, got: RunResult, want: string | RunResult) => gradePython(step, code, got, want)

describe('errors in plain words', () => {
  it.each<[string, RegExp, RegExp]>([
    ['df["Cusp"]', /No column called Cusp/, /Did you mean `cups`\? The columns are `day`, `cups`, `tea`/],
    ['df[["day", "cusp"]]', /No column called cusp/, /`cups`/],
    ['df.sort_values("cusp")', /No column called cusp/, /`cups`/],
    ['df.groupby("dya")["cups"].sum()', /No column called dya/, /`day`/],
    ['df.groupby("day")["cusp"].sum()', /No column called cusp/, /`cups`/],
    ['df.drop(columns=["cusp"])', /No column called cusp/, /`cups`/],
    ['df.query("cusp > 3")', /No column called cusp/, /`cups`/],
    ['df.cusp', /It has no cusp/, /`cups`/],
    ['df.set_index("day").loc["Mun"]', /No row called Mun/, /`Mon`/],
    ['df[df["cups"] > 20].loc[0]', /No row called 0/, /`1`, `2`.*iloc/],
    ['df.iloc[9]', /position does not exist/, /len/],
    ['df["x"] = [1, 2]', /wrong length/, /2 values, but the table has 3 rows/],
    ['df.merge(pd.DataFrame({"a": [1]}), on="day")', /No column called day/, /The columns are `a`/],
    ['df.merge(pd.DataFrame({"a": [1]}))', /no column in common/, /left_on/],
    ['df.merge(pd.DataFrame({"cups": ["1"]}), on="cups")', /different types/, /int64.*str/],
    ['df.join(df)', /Both tables/, /merge/],
    ['if df["cups"] > 3:\n    pass', /Many answers/, /\.any\(\)/],
    ['df[df["cups"] > 3 and df["tea"] > 3]', /Many answers/, /`&`/],
    ['df[df["cups"] > 3 & df["day"] == "Mon"]', /own brackets/, /both sides/],
    ['df["day"].mean()', /holds text/, /to_numeric/],
    ['df.groupby("cups").mean()', /holds text/, /numeric_only/],
    ['pd.Series([1, None]).astype(int)', /Missing values/, /fillna/],
    ['df["day"].astype(int)', /not a number/, /Mon/],
    ['df["cups"].str.upper()', /does not hold text/, /astype/],
    ['df["day"].dt.year', /does not hold dates/, /to_datetime/],
    ['pd.to_datetime(pd.Series(["31/12/2025", "2026-01-01"]))', /another way/, /"2026-01-01" does not fit the pattern "%d\/%m\/%Y"/],
    ['pd.to_datetime(df["day"])', /not a date/, /coerce/],
    ['pd.DataFrame({"a": 1})', /needs lists/, /\[120\]/],
    ['pd.DataFrame({"a": [1], "b": [1, 2]})', /different lengths/, /same number/],
    ['df["cups"].agg("maen")', /does not know maen/, /"mean"/],
    ['df.loc[0, "cups"] = "abc"', /does not fit the column/, /int64.*abc/],
    ['pd.Series([1, 2], index=["a", "a"]).reindex(["a"])', /there twice/, /reset_index/],
    ['df.cups()', /not a function/, /round brackets/],
    ['pd.read_cvs("a")', /no read_cvs/, /`read_csv`/],
    ['pd.read_csv("sales.csv")', /no file called sales\.csv/, /empty/],
    ['np.array([1, 2]) + np.array([1, 2, 3])', /shapes do not fit/, /\(2,\) and \(3,\)/],
    ['np.array([[1, 2]]) @ np.array([[1, 2]])', /shapes do not fit/, /\.shape/],
    ['np.arange(6).reshape(4, 2)', /new shape/, /6 values.*\(4,2\)/],
    ['np.array([1, 2, 3])[5]', /position does not exist/, /last position is 2/],
    ['if np.array([1, 2]) > 1:\n    pass', /Many answers/, /any/],
    ['np.array(1, 2, 3)', /one list/, /\[1, 2, 3\]/],
    ['np.array([[1, 2], [1]])', /different lengths/, /every row/],
    ['np.array([1, 2, 3])[np.array([True, False])]', /filter has another length/, /3 values.*has 2/],
    ['np.zeros(2, 3)', /one pair of brackets/, /\(\(2, 3\)\)/],
    ['np.array(["a"]) + 1', /do not mix/, /dtype/],
    ['np.array([1, 2])["a"]', /whole number/, /pandas/],
    ['np.concatenate(np.array([1]), np.array([2]))', /one list/, /\[a, b\]/],
    ['plt.plot([1, 2, 3], [1, 2])', /different lengths/, /len/],
    ['fig, ax = plt.subplots()\nax.title("x")', /set_title/, /ax\.set_title/],
    ['fig, ax = plt.subplots()\nax.xlabel("x")', /set_xlabel/, /plt\.xlabel/],
    ['fig, ax = plt.subplots(1, 2)\nax.plot([1])', /several charts/, /axes\[0\]/],
    ['plt.plot([1], colour="red")', /does not know colour/, /`color`/],
    ['plt.plot([1], color="bluu")', /no color/, /bluu/],
    ['fig, ax = plt.subplots()\nax.set_xticks([1, 2], ["a"])', /do not match/, /2 marks and 1 names/],
    ['df.plot(kind="bra")', /no chart called bra/, /"bar"/],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().predict([[1]])', /not learned/, /fit.*LinearRegression/],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().fit(df["cups"], df["tea"])', /must be a table/, /two pairs/i],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().fit([1, 2], [1, 2])', /must be a table/, /reshape/],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().fit(df[["cups"]], df["tea"][:2])', /X and y/, /3 rows and the other has 2/],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().fit(df[["day"]], df["tea"])', /text where a number/, /`Mon`.*OneHotEncoder/],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().fit([[None], [1.0]], [1, 2])', /missing values/, /SimpleImputer/],
    ['from sklearn.linear_model import LinearRegression\nLinearRegression().fit(df[["cups"]], df["tea"]).predict(df[["tea"]])', /not the columns/, /same order/],
    ['from sklearn.linear_model import LogisticRegression\nLogisticRegression().fit(df[["cups"]], [1.5, 2.5, 3.1])', /classes are needed/, /regressor/],
    ['from sklearn.linear_model import LogisticRegression\nLogisticRegression().fit(df[["cups"]], [1, 1, 1])', /only one class/, /split/],
    ['from sklearn.linear_model import LinearRegresion', /LinearRegresion is not in sklearn/, /`LinearRegression`/],
    ['from sklearn.preprocessing import OneHotEncoder\nOneHotEncoder().fit(df[["day"]]).transform(pd.DataFrame({"day": ["Sun"]}))', /never seen/, /Sun/],
    ['from sklearn.model_selection import train_test_split\na, b = train_test_split(df[["cups"]], df["tea"])', /four things/, /X_train, X_test/],
    ['from sklearn.model_selection import cross_val_score\nfrom sklearn.linear_model import LinearRegression\ncross_val_score(LinearRegression(), df[["cups"]], df["tea"], cv=5)', /Too many parts/, /5 parts/],
    ['from sklearn.model_selection import train_test_split\ntrain_test_split(df[:1], test_size=0.2)', /too few rows/i, /len/],
    ['from sklearn.metrics import accuracy_score\naccuracy_score([1, 0], [0.5, 0.2])', /classes are needed/, /mean absolute error/],
    ['import tensorflow', /no module called tensorflow/, /pip install/],
    ['%matplotlib inline', /notebooks/, /Jupyter/],
  ])('%s', async (code, title, why) => {
    const v = mark(HEAD + code, await go(HEAD + code), 'x')
    expect(v.ok).toBe(false); expect(v.title).toMatch(title); expect(v.why).toMatch(why)
  })
  const DB = 'import sqlite3\nimport pandas as pd\nc = sqlite3.connect(":memory:")\nc.execute("CREATE TABLE sales (id INTEGER PRIMARY KEY, day TEXT NOT NULL, cups INT CHECK (cups > 0))")\nc.execute("INSERT INTO sales VALUES (1, \'Mon\', 4)")\n'
  it.each<[string, RegExp, RegExp]>([
    ['c.execute("SELECT * FROM sale")', /No table called sale/, /`sales`/],
    ['pd.read_sql("SELECT * FROM sale", c)', /No table called sale/, /`sales`/],
    ['c.execute("SELECT cusp FROM sales")', /No column called cusp/, /`cups`.*`id`, `day`, `cups`/],
    ['c.execute("INSERT INTO sales (cusp) VALUES (1)")', /No column called cusp/, /`cups`/],
    ['c.execute("CREATE TABLE sales (day TEXT)")', /sales already exists/, /IF NOT EXISTS/],
    ['pd.DataFrame({"a": [1]}).to_sql("sales", c)', /sales already exists/, /if_exists/],
    ['c.execute("INSERT INTO sales VALUES (1)")', /number of values/, /3 columns, and you gave 1/],
    ['c.execute("INSERT INTO sales (day) VALUES (1, 2)")', /number of values/, /named 1 columns and gave 2/],
    ['c.execute("SELCT 1")', /SQL has a mistake/, /`SELCT`/],
    ['c.execute("SELECT (1")', /too early/, /bracket/],
    ['c.execute("SELECT ?", ("abc"))', /do not match/, /1 place for a value, and you gave 3.*tuple/],
    ['c.execute("SELECT ?", 5)', /tuple or a list/, /\(5,\)/],
    ['c.execute("SELECT :a", {"b": 1})', /named value/, /:a/],
    ['c.execute("SELECT ?", ([1],))', /cannot store/, /list/],
    ['c.execute("SELECT 1\\u003b SELECT 2")', /One command/, /executescript/],
    ['c.close()\nc.execute("SELECT 1")', /closed already/, /very end/],
    ['c.execute("INSERT INTO sales VALUES (1, \'Tue\', 4)")', /already taken/, /sales\.id/],
    ['c.execute("INSERT INTO sales VALUES (2, NULL, 4)")', /value is missing/, /sales\.day/],
    ['c.execute("INSERT INTO sales VALUES (2, \'Tue\', 0)")', /rule of the table/, /cups > 0/],
    ['c.commit()\nc.execute("PRAGMA foreign_keys = ON")\nc.execute("CREATE TABLE tips (sale INT REFERENCES sales (id))")\nc.execute("INSERT INTO tips VALUES (9)")', /id does not exist/, /other table/],
    ['sqlite3.connect("no/shop.db")', /cannot be opened/, /folder/],
  ])('sqlite: %s', async (code, title, why) => {
    const v = mark(DB + code, await go(DB + code), 'x')
    expect(v.title).toMatch(title); expect(v.why).toMatch(why)
  })
  it('names the file that was probably meant', async () => {
    const v = mark('open("sale.csv")', await go('open("sale.csv")', '', { 'sales.csv': 'a\n', 'in/more.json': '{}' }), 'x')
    expect(v.why).toMatch(/Did you mean `sales\.csv`\?.*`in\/more\.json`, `sales\.csv`/)
  })
})

describe('every run starts clean', () => {
  it('forgets settings, and gives the same random numbers', async () => {
    const roll = 'print(np.random.rand(2), np.random.default_rng().random(), np.random.default_rng().random(), df.sample(2).index.tolist())', first = await says(roll)
    await says('import warnings, matplotlib\nplt.title = "Sales"\npd.read_csv = 5\nnp.random.seed = 1\nnp.set_printoptions(precision=1)\nnp.seterr(all="raise")\npd.set_option("display.precision", 1)\nwarnings.simplefilter("error")\nplt.style.use("dark_background")\nmatplotlib.rcParams["font.size"] = 40\nplt.plot([1])')
    expect(await says(roll)).toBe(first)
    expect(await says('import warnings\nwarnings.warn("x")\nprint(np.array([1 / 3]), pd.DataFrame({"a": [1 / 3]}), np.array([1.0]) / 0)')).toBe('[0.33333333]           a\n0  0.333333 [inf]\n')
    const r = await go(`${HEAD}plt.title("Sales")\nprint(plt.rcParams["font.size"], plt.rcParams["axes.facecolor"])`)
    expect(r.out).toBe('12.5 #ffffff\n'); expect(r.ok && r.images).toHaveLength(1)
  })
  it('prints wide and long tables whole', async () => {
    const out = await says('print(pd.DataFrame({f"column number {i}": range(40) for i in range(12)}))')
    expect(out!.split('\n')).toHaveLength(42); expect(out).not.toContain('...')
  })
  it('gives each run its own files, and imports them fresh', async () => {
    expect((await go('import tools\nprint(tools.x, open("data/a.txt").read())', '', { 'tools.py': 'x = 1', 'data/a.txt': 'hi' })).out).toBe('1 hi\n')
    expect((await go('import tools\nprint(tools.x)', '', { 'tools.py': 'x = 22' })).out).toBe('22\n')
    expect((await go('import os\nprint(os.listdir())')).out).toBe('[]\n')
  })
})

describe('charts', () => {
  const bar = 'plt.bar(df["day"], df["cups"])\nplt.title("Cups")\nplt.ylabel("Sold")'
  const told = async (mine: string, want: string) => mark(mine, await go(HEAD + mine), await go(HEAD + want))
  it.each([
    ['another way to draw bars', 'df.plot.bar(x="day", y="cups", title="Cups", ylabel="Sold", legend=False)', bar],
    ['an ax, colors and extras', 'fig, ax = plt.subplots(figsize=(6, 4))\nax.bar(df["day"], df["cups"], color="orange", width=0.5)\nax.set(title="Cups", ylabel="Sold", xlabel="Day")\nax.grid(axis="y")\nprint("hello")', bar],
    ['plt.show at the end', `${bar}\nplt.show()`, bar],
    ['a loop and a table', 'for c in ["cups", "tea"]:\n    plt.plot(df["day"], df[c], label=c)\nplt.legend()', 'df.plot(x="day")'],
    ['dates', 'd = pd.date_range("2026-01-31", periods=4, freq="ME")\nplt.plot(d, [1, 2, 3, 4])', 'd = pd.date_range("2026-01-31", periods=4, freq="ME")\npd.Series([1, 2, 3, 4], index=d).plot()'],
    ['points in another order', 'plt.scatter([3, 1, 2], [6, 4, 5])', 'plt.plot([1, 2, 3], [4, 5, 6], "o")'],
    ['a histogram', 'df["cups"].plot.hist(bins=3)', 'plt.hist(df["cups"], bins=3)'],
    ['an axis that starts at 0 by itself', bar, `${bar}\nplt.ylim(bottom=0)`],
    ['a box plot', 'df.boxplot(column="cups", grid=False)', 'plt.boxplot(df["cups"], tick_labels=["cups"])'],
  ])('accepts %s', async (_, mine, want) => { const v = await told(mine, want); expect(v.ok, `${v.title}. ${v.why}`).toBe(true) })
  it.each<[string, string, RegExp]>([
    ['print(1)', bar, /left no chart behind/],
    ['plt.plot(df["day"], df["cups"])', bar, /You drew a line chart, and the task asks for a bar chart/],
    ['plt.barh(df["day"], df["cups"])', bar, /horizontal bar chart/],
    ['plt.bar(df["day"], df["tea"])', bar, /The bar for Mon shows 4, and it should show 12/],
    ['plt.bar(df["day"][:2], df["cups"][:2])', bar, /2 bars, and it should have 3/],
    ['s = df.sort_values("cups")\nplt.bar(s["day"], s["cups"])', bar, /From left to right, they should be Mon, Tue, Wed/],
    ['plt.bar(df["day"], df["cups"])', bar, /needs the title "Cups"/],
    [bar.replace('Cups', 'cups'), bar, /Small and capital letters count/],
    [bar.replace('Sold', 'Bought'), bar, /The y label is "Bought", and it should be "Sold"/],
    [`${bar}\nplt.ylim(10, 40)`, bar, /The y axis starts at 10, and it should start at 0/],
    ['plt.plot([1, 2], [40, 60])\nplt.ylim(40, 60)', 'plt.plot([1, 2], [40, 60])\nplt.ylim(0, 60)', /The y axis starts at 40, and it should start at 0/],
    ['plt.plot([1, 2], [40, 60])\nplt.ylim(45, 60)', 'plt.plot([1, 2], [40, 60])', /starts at 45, so part of the data does not fit/],
    ['plt.plot([1, 2], [1, 10])', 'plt.plot([1, 2], [1, 10])\nplt.yscale("log")', /should use a log scale/],
    ['plt.plot([1, 3, 2], [1, 3, 2])', 'plt.plot([1, 2, 3], [1, 2, 3])', /Sort the data/],
    ['plt.plot([1, 2, 3], [1, 2, 9])', 'plt.plot([1, 2, 3], [1, 2, 3])', /At 3, the line is at 9, and it should be at 3/],
    ['plt.plot(df["day"], df["cups"], label="cups")\nplt.plot(df["day"], df["tea"], label="tea")', 'df.plot(x="day")', /legend/],
    ['plt.plot(df["day"], df["cups"], label="tea")\nplt.plot(df["day"], df["tea"], label="cups")\nplt.legend()', 'df.plot(x="day")', /line is called "tea", and it should be called "cups"/],
    ['plt.hist(df["cups"], bins=5)', 'plt.hist(df["cups"], bins=3)', /5 bars, and it should have 3. The `bins`/],
    ['plt.pie([1, 1], labels=["a", "b"])', 'plt.pie([1, 3], labels=["a", "b"])', /first slice is a with 50%, and it should be a with 25%/],
    [`${bar}\nplt.show()\nplt.title("Late")`, bar, /After `plt.show\(\)`, the next drawing starts a new one/],
    ['fig, ax = plt.subplots(2, 2)', 'fig, ax = plt.subplots(1, 2)', /4 parts, and it should have 2/],
    ['fig, ax = plt.subplots(1, 2)\nax[0].plot([1, 2])\nax[1].plot([1, 2])', 'fig, ax = plt.subplots(1, 2)\nax[0].plot([1, 2])\nax[1].plot([1, 3])', /In the second part: At 1, the line is at 2/],
    ['plt.plot([1, 2])', 'plt.plot([1, 2])\nplt.axhline(1.5)', /straight line across at 1.5/],
    ['plt.imshow([[1, 2], [3, 5]])', 'plt.imshow([[1, 2], [3, 4]])', /stands for 5, and it should be 4/],
    [bar, `${bar}\nplt.gca().yaxis.set_major_formatter("\${x:,.0f}")`, /1000 is written as 1000, and it should be \$1,000/],
    ['plt.plot([1, 2])', 'plt.plot([1, 2])\nplt.text(0, 1, "Record")', /the text "Record"/],
  ])('explains %s', async (mine, want, why) => { const v = await told(mine, want); expect(v.ok).toBe(false); expect(v.why).toMatch(why); expect(v.why).not.toMatch(/undefined|NaN|\bnull\b/) })
  it('describes a chart for checks, and for people who cannot see it', async () => {
    const r = await go('print(chart_text())\nprint(chart_text("title", "legend"))', `${HEAD}${bar}\nplt.show()`)
    expect(r.out).toBe('charts: 1\nkind: bar chart\ntitle: Cups\ny label: Sold\nx axis: automatic\ny axis: starts at 0\nx names: Mon, Tue, Wed\nbars: Mon 12, Tue 30, Wed 21\ntitle: Cups\nlegend: none\n')
    const c = await go(HEAD + bar)
    expect(c.ok && c.images![0].alt).toBe('Bar chart: Cups. Vertical axis: Sold. Mon: 12, Tue: 30, Wed: 21.')
    expect((await go('print(chart_text("titel"))')).ok).toBe(false)
  })
})

it('reads CSV files with quotes', () => expect(rowsOf('a,b\r\n"x, y","say ""hi"""\n,2\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['', '2']]))
it('a downloaded program brings its files along, exactly', async () => {
  const text = 'a,b\n"q""",C:\\new\n"""", "\n', code = 'print(repr(open("in/odd.csv", encoding="utf-8").read()))'
  const script = scriptOf({ id: 'x', title: 'X', summary: '', steps: [{ t: 'write', q: 'Read it.', start: '', solution: code, hint: '', done: '', files: { 'in/odd.csv': text } }] }, { 'x:0': code }, { lang: 'python', packages: ['pandas'] })
  const r = await go(script); expect(r.ok, `${script}\n${JSON.stringify(r)}`).toBe(true)
  expect((await go(`${script}\nprint(open("in/odd.csv").read() == ${JSON.stringify(text)})`)).out).toMatch(/True\n$/)
  expect(script).toContain('pip install pandas')
})
