import { chain } from '../../../src/content/chain.ts'
import { ask, check, fix, gap, order, read, says, write } from '../../../src/content/make.ts'
import type { Course } from '../../../src/content/types.ts'

/** A small course for the tests only. It is not in the app. It shows authors how files and tables work. */
const sales = `day,flower,bunches,price
2026-03-02,Tulip,14,180
2026-03-02,Rose,9,240
2026-03-03,Tulip,11,180
2026-03-03,Lily,,210
2026-03-04,Rose,12,240
2026-03-04,Lily,5,210
2026-03-05,Tulip,20,175
2026-03-05,"Rose, white",3,260
`
const start = 'import pandas as pd\n\nsales = pd.read_csv("sales.csv")\n'
const course: Course = {
  id: 'sample-pandas', title: 'Sample: tables', lang: 'python', dbs: {}, blurb: 'For the tests.', outcomes: [],
  packages: ['pandas'], files: { 'sales.csv': sales },
  units: [{ title: 'Tables', lessons: [
    { id: 'sample-pandas-1', title: 'A flower shop in a table', summary: 'Read, filter, group', steps: [
      read('Read a file into a table', '`read_csv` turns a file into a **DataFrame**, a table with named columns. `head` shows the first rows.', `${start}print(sales.head(3))`),
      says('What does this print?', `${start}print(sales["bunches"].isna().sum())`, [
        ['1', 'Right. One Lily row has no number of bunches.'],
        ['0', 'Look at the Lily row of March 3. There is nothing between the two commas.'],
        ['8', 'That is the number of rows. `isna` finds only the empty ones.'] ]),
      gap('Keep only the rows with more than 10 bunches.', `${start}busy = sales[sales["bunches"] ___ 10]\nprint(len(busy))`, 'A comparison gives True or False for each row, and the table keeps the True ones.', [
        [['>', 'More than 10.'], ['=>', 'Python does not know this sign. For 10 or more, write `>=`.'], ['<', 'That keeps the small sales.']] ]),
      order('Add up the bunches for each flower.', 'Read, group, add, print.', [
        ['import pandas as pd', 'pandas comes first.'],
        ['sales = pd.read_csv("sales.csv")', 'Then the file.'],
        ['by_flower = sales.groupby("flower")', 'Make the groups before you add.'],
        ['print(by_flower["bunches"].sum())', 'Print at the end.'] ]),
      write('Print the total number of bunches for each flower, the largest first.', { start, solution: `${start}totals = sales.groupby("flower")["bunches"].sum()\nprint(totals.sort_values(ascending=False))`, hint: 'Group by flower, take the bunches, add them, then sort.', done: 'The empty Lily value was skipped. pandas leaves missing values out of a sum without telling you.', mistakes: [
        [/sort_values\(\s*\)/, 'It sorts from small to large. Add `ascending=False`.', `${start}print(sales.groupby("flower")["bunches"].sum().sort_values())`],
        [/groupby\("flower"\)\.sum/, 'This also adds up the prices, which means nothing. Pick the `bunches` column after `groupby`.', `${start}print(sales.groupby("flower").sum(numeric_only=True))`] ] }),
      fix('This should print the mean price of a rose, 240.0. Fix the name of the column.', { start: `${start}roses = sales[sales["Flower"] == "Rose"]\nprint(roses["price"].mean())`, solution: `${start}roses = sales[sales["flower"] == "Rose"]\nprint(roses["price"].mean())`, hint: 'Compare the names with the first line of the file.', done: 'Column names count capital letters.' }),
      ask('A sum looks too low. What should you check first?', [
        ['Whether values are missing', 'Right. pandas leaves them out in silence.'],
        ['Whether the file is too long', 'pandas reads files with millions of rows.'],
        ['Whether the rows are sorted', 'The order never changes a sum.'] ]) ] },
    { id: 'sample-pandas-build', title: 'Build: the weekly report', summary: 'One file from start to end', project: true, file: 'report.py', built: 'weekly report', proof: { has: 'Best day: 2026-03-02' }, steps: chain('', [
      { t: 'build', q: 'Read `sales.csv` into `sales`, with real dates in `day`. Remove the rows without a number of bunches.', start: 'import pandas as pd\n\n', solution: 'import pandas as pd\n\nsales = pd.read_csv("sales.csv", parse_dates=["day"])\nsales = sales.dropna(subset=["bunches"])', hint: '`parse_dates` takes a list of columns.', done: 'Seven rows are left.', checks: [
        check('Reads the file into sales', 'There must be a table called `sales` with the four columns of the file.', 'print(list(sales.columns))', 'import pandas as pd\nsales = pd.read_csv("sales.csv", header=None)'),
        check('Has real dates', 'The days are still text. Use `parse_dates=["day"]`.', 'print(sales["day"].dtype.kind)', 'import pandas as pd\nsales = pd.read_csv("sales.csv").dropna()'),
        check('Has no empty bunches', 'There is still a row without bunches. Use `dropna`.', 'print(len(sales))', 'import pandas as pd\nsales = pd.read_csv("sales.csv", parse_dates=["day"])') ] },
      { t: 'build', q: 'Add a column `income`: bunches times price. Then make `by_day`, the income of each day, and print the best day.', start: '', solution: 'sales["income"] = sales["bunches"] * sales["price"]\nby_day = sales.groupby("day")["income"].sum()\nprint("Best day:", by_day.idxmax().date())', hint: '`idxmax` gives the name of the largest value.', done: 'A report that can run every week.', checks: [
        check('Adds income to every row', 'Multiply the two columns: `sales["bunches"] * sales["price"]`.', 'print(sales["income"].tolist())', 'sales["income"] = sales["price"]\nby_day = sales.groupby("day")["income"].sum()'),
        check('Adds up each day', 'by_day must hold one number for each day.', 'print(by_day.tolist())', 'sales["income"] = sales["bunches"] * sales["price"]\nby_day = sales.groupby("flower")["income"].sum()') ] } ]) } ] }],
}
export default course
