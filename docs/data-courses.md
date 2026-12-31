# Courses with pandas, charts and machine learning

Read `writing-a-course.md` first. This page adds what is different when a Python course uses NumPy, pandas, matplotlib, SciPy, scikit-learn or sqlite3. Three small working examples are in `test/samples/`: tables, charts and predictions. They are only for the tests, and nobody sees them in the app.

## Say what the course needs

```ts
const course: Course = {
  id: 'pandas-1', lang: 'python', dbs: {},
  packages: ['pandas', 'matplotlib'],
  files: { 'sales.csv': 'day,cups\n2026-03-02,14\n2026-03-03,9\n' },
  ...
}
```

`packages` takes `numpy`, `pandas`, `matplotlib`, `scipy` and `scikit-learn`. What they need themselves comes along. They are downloaded when a lesson opens, from our own site, and kept in the browser. **sqlite3 is part of Python here**, version 3.39, so it needs no entry and no download. Name only what the course really uses:

| packages | download, first time only |
|---|---|
| `['numpy']` | 3.0 MB |
| `['pandas']` | 7.9 MB |
| `['matplotlib']` | 13.3 MB |
| `['pandas', 'matplotlib']` | 17.4 MB |
| `['scipy']` | 17.0 MB |
| `['pandas', 'scikit-learn']` | 26.6 MB |
| `['pandas', 'matplotlib', 'scikit-learn']` | 36.1 MB |

After the download, Python still has to start them, on every visit. On a busy computer that took about 4 seconds for pandas, 6 with matplotlib and 13 with scikit-learn, on top of 3 seconds for Python itself. A phone will need longer. A line in the editor shows both. The 8 second limit for a program starts after that, and after the imports of the program.

Start a lesson with a `read` step or a question, so the packages load while the learner reads.

## Files

`files` on the course are there for every step. `files` on a step are added for that step, and replace a course file with the same name. Every run starts with a fresh copy. A name may hold a folder, such as `data/march.csv`. Only text works: CSV, JSON, `.txt`, `.py`.

A step shows the files that its text or code mentions by name, CSV as a table and others as text. Course files that a step does not mention are there, but not shown.

Keep a file under about 200 rows. It is part of the lesson and of the downloaded project. For more data, let the program make it with a fixed seed.

The finished project of a `file` lesson runs on a computer that has none of our files: the download first writes the sample files that are not there yet, and names the packages to install.

## What a run looks like

- Each run gets an empty folder, a new namespace, and clean settings: pandas options, NumPy print options and error settings, warning filters, matplotlib settings and open charts. Even `plt.title = "Sales"` does not break the next run.
- Random numbers are the same on every run. `np.random`, `random` and scikit-learn without `random_state` start from a fixed seed, and so does `np.random.default_rng()` without a seed. On a real computer they differ each time, so **teach the seed, and write it in every solution**: `random_state=1`, `default_rng(1)`. An answer with another seed than the solution prints other numbers and fails, so the task must name the seed.
- Tables print whole: all columns, up to 40 rows, no line breaks inside a row. Wide tables scroll sideways. On a phone about 40 characters fit without scrolling, so choose three or four short columns, `print(df[["day", "cups"]])`.
- Warnings are not shown. If a lesson is about one, catch it: `with warnings.catch_warnings(record=True) as w:` and then print it.

## Charts

Every chart that is open at the end of the program appears under the code. `plt.show()` shows what is open and closes it, like closing the window on a real computer, so the next drawing starts empty. A chart that was closed with `plt.close()` does not appear. At most 8 charts are shown per run.

Tell learners once that on their own computer a chart only opens with `plt.show()`. A final project needs `plt.show()` or `savefig` in the code or in `ending`, and the test fails without it.

The look is ours, not the matplotlib default: white card, larger words, no frame on the right and at the top, six colors that people with color blindness can tell apart, and a layout that keeps labels inside. Do not teach `tight_layout` as the cure for cut labels without saying that this space already does it.

The default size, 4.8 by 3.3 inches, is right for a phone. Up to 6.4 inches wide still fits. Wider ones scroll. Put two charts above each other, `plt.subplots(2, 1, figsize=(4.8, 6))`, rather than next to each other. Drawing one chart takes about 0.2 seconds on a computer.

### Grading charts in `write` and `fix`

When the solution makes a chart, the learner's chart must say the same. There is nothing to add. It compares what the chart shows, not the code, so `plt.bar`, `ax.bar` and `df.plot.bar` are equal. In this order:

1. the number of charts, the number of parts, the kind of chart
2. the data: names, sizes and order of bars, points of lines, dots, bins, slices, boxes, squares of a heatmap
3. title, x label, y label
4. where the axes start and end, log scales, direction
5. legend, guide lines from `axhline` and `axvline`, the way numbers are written, tick marks that were set, texts on the chart

The first difference is explained in words, such as "The y axis starts at 40, and it should start at 0." Mistakes that you list with `mistakes` come before that, when the chart or the output is wrong.

What does not matter: colors, sizes, grid lines, rotation of labels, and extra titles, labels or legends that the solution does not have. Labels that pandas writes by itself are not required. An end of an axis that the solution leaves alone may differ, as long as no data is cut off.

So **the task must ask for every title and label in the solution**, with the exact words in quotes. If the solution prints nothing, the learner may print anything.

### Checking charts in `build` and `probe`

Python code in a `probe` can call `chart_text()`. It returns every chart that the program made, in words:

```
charts: 1
kind: bar chart
title: Cups
y label: Sold
x axis: automatic
y axis: starts at 0
x names: Mon, Tue, Wed
bars: Mon 12, Tue 30, Wed 21
```

Ask only for what the check is about: `print(chart_text('title', 'y label'))`. Then a missing one prints as `none`. The names are `count`, `kind`, `title`, `x label`, `y label`, `x axis`, `y axis`, `x names`, `y names`, `bars`, `bins`, `lines`, `points`, `across`, `slices`, `boxes`, `grid`, `areas`, `legend`, `text` and `colors`. Another name is an error, so spelling mistakes show up in the tests.

```ts
check('Bars start at 0', 'The y axis is cut off, so small differences look huge.', "print(chart_text('y axis'))", 'plt.bar(days, cups)\nplt.ylim(10, 40)'),
```

`chart_text` compares as text, so it is stricter than the grading of `write`: an axis end that somebody sets is not equal to an automatic one. `chart_text('colors')` is the way to check a color. You can also ask matplotlib itself: `print(len(ax.patches))`.

`chart_text` is not part of matplotlib. Use it in checks, never in code that a learner sees.

## Printed results that stay equal

- Round in the task and in the solution. Long decimals can differ in the last digit between computers: `print(round(score, 2))`.
- Ask for one form of output. `print(df)`, `print(df["a"])` and `print(df["a"].tolist())` are three different answers.
- `groupby` sorts the names of the groups. `value_counts` sorts by size, and equal sizes are a risk, so avoid ties.
- Text columns have the type `str` in pandas 3, not `object`. A sum or a mean over text is an error, not a surprise. `df[df.a > 1]["b"] = 5` changes nothing: teach `df.loc[df.a > 1, "b"] = 5`.
- Never print dates of today, times, or memory addresses such as `<Axes: >`. End a cell-like example with a real `print`.

## A trap with whole numbers

**NumPy makes 32-bit whole numbers here, and 64-bit ones on most computers.** `np.array([50000]) ** 2` gives `-1794967296` without any error. Sums above 2,147,483,647 go wrong too. pandas is safe, because its columns are 64-bit. In NumPy lessons, stay with small numbers, use floats, or write `dtype="int64"`. If you say something about the default type, say that it depends on the computer.

## What does not work

- No threads and no processes. `n_jobs=-1` is accepted and changes nothing.
- No internet: no `requests`, no `read_csv("https://...")`. Bring the data as a file.
- No Excel and no Parquet, because `openpyxl` and `pyarrow` are not here. Also no seaborn, statsmodels or TensorFlow. A learner who imports one gets a clear message.
- No names of time zones, such as `Asia/Manila`. `UTC` works.
- No windows, no `input` in a chart, no animations. Lines that start with `%` or `!` are for notebooks, and the message says so.

## What is slow

Measured on a computer. A phone can need three to five times as long, so keep a solution under 1 second. Each press of Run runs the learner's code, and the first press also runs the solution. Each check of a `build` runs both again.

| Fine | Careful |
|---|---|
| linear and logistic regression, small trees: under 0.05 s | random forest, 100 trees, 2,000 rows: 1.6 s. Use `n_estimators=20` and a few hundred rows |
| `groupby` over 100,000 rows: 0.03 s | gradient boosting: 0.6 s |
| grid search over 4 small trees, 5 parts: 0.2 s | grid search over forests: far too slow |
| one chart: 0.1 to 0.3 s | four charts in one run: about 1 s |

## Errors in plain words

`src/engine/explain-data.ts` explains the errors that beginners meet, with the closest real name when a column, row, table, file or function is misspelled. `test/data.test.ts` has the whole list with an example of each. When your course meets one that is still shown in Python's own words, add a line there and a test.

## Check it

`npx vitest run test/courses/<id>.test.ts` loads the same packages, and only those that the course names, so a missing entry in `packages` fails the test.

To try a data course in the browser before it is finished, use the normal steps in `writing-a-course.md`. `ONLY=loading` plays the progress line, a lost connection, a restart after an endless loop, and switching to other courses. It needs the build with the samples:

```bash
npx vite build -c test/samples/vite.config.ts --outDir dist-samples
npx vite preview -c test/samples/vite.config.ts --outDir dist-samples --port <port> --strictPort
URL=http://localhost:<port>/ COURSE=sample-charts ONLY=loading node test/play.mjs <folder for pictures>
```

After an update of Pyodide, `npm run build` stops until the packages match again: `node scripts/packages.mjs <folder with the wheels of that release>`.
