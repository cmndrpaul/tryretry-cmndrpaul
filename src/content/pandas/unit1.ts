import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, pd } from './data.ts'

const people = `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 15],
    "days": [5, 3, 4],
})
`
const years = `${pd}last_year = pd.Series({"Riverside": 41, "Northgate": 25, "Hillcrest": 28})
this_year = pd.Series({"Hillcrest": 31, "Riverside": 38, "Northgate": 25})
`
const depots = { 'depots.csv': 'code,name\n0412,Mill Road\n0087,Harbour Gate\n1530,Station Yard\n' }
const distance = { 'distance.csv': 'id;km\n201;3,5\n202;12,4\n203;7,3\n' }
const passes = { 'passes.csv': 'id,ticket\n301,Monthly\n302,None\n303,Yearly\n304,None\n305,\n306,Monthly\n' }
const dates = { 'returned.csv': 'id,answered\n401,2026-03-02\n402,2026-03-09\n403,2026-02-27\n404,\n' }
const badDates = { 'returned.csv': 'id,answered\n401,2026-03-02\n402,2026-02-30\n403,2026-02-27\n' }

export const unit1: Unit = { title: 'A first look at a table', lessons: [
  { id: 'pandas-1', title: 'Whole tables at once', summary: 'Columns instead of loops', steps: [
    read('From loops to tables', 'You now work for the travel office of the city of Velmora. It asked people how they get to work, and you will turn their answers into numbers that the city can trust.\n\n**pandas** is a library for tables. Everybody imports it under the short name `pd`. A table is called a **DataFrame**. Here we make one from a dictionary: each key is a column.', `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 15],
})
print(survey)
print(len(survey), "rows")`),
    gap('Make a table with the columns `district` and `answers`.', `import pandas as pd
counts = pd.___({
    "district": ["Riverside", "Northgate"],
    "answers": ___,
})
print(counts)`, 'One list for each column, and all lists have the same length.', [
      [['DataFrame', 'It makes a table. The D and the F are capital letters.'], ['Dataframe', 'Python compares capital letters too. The F must be a capital letter.'], ['table', 'pandas has no function called table. A table is a DataFrame.']],
      [['[210, 165]', 'Two districts, two numbers.'], ['[210]', 'There are two districts, so the table needs two numbers. pandas stops with an error when the lists have different lengths.'], ['{210, 165}', 'Curly brackets make a set, and a set has no order. pandas refuses it, because it could not know which number belongs to which district.']] ]),
    read('A column works as one', '`survey["minutes"]` gives you one column. A single column is called a **Series**.\n\nA calculation with a column happens to **every** value in it, without a loop. A Series also has methods such as `sum`, `mean`, `min` and `max`.\n\n`.tolist()` turns it into a normal Python list, which is handy for printing.', `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 15],
})
print(survey["minutes"])
print((survey["minutes"] + 5).tolist())
print(survey["minutes"].max())`),
    says('People travel there and back. What does this print?', `import pandas as pd
minutes = pd.Series([35, 20, 15])
print((minutes * 2).tolist())`, [
      ['[70, 40, 30]', 'Right. The calculation reaches every value. A normal list times 2 would repeat the list.'],
      ['[35, 20, 15, 35, 20, 15]', 'That is what a normal Python list does. A Series multiplies each value.'],
      ['140', 'Nothing was added up. For that, you would call `.sum()`.'] ]),
    write('Add a column `week` to the table: the minutes for the way there **and** back, on all working days of the week. Then print the table.\n\nYou make a new column by giving it a value: `survey["week"] = ...`', { start: `${people}
print(survey)`, solution: `${people}survey["week"] = survey["minutes"] * 2 * survey["days"]
print(survey)`, hint: 'Minutes times 2 times days. Use whole columns, and no loop.', done: 'Two columns are multiplied row by row. The first person spends 350 minutes a week on the bus.', mistakes: [
      [/for\s+\w+[\s\S]*in\s/, 'A loop is not needed here. Write one line with whole columns: `survey["minutes"] * 2 * survey["days"]`.', `${people}for i in range(3):
    survey["week"] = survey["minutes"][i] * 2 * survey["days"][i]
print(survey)`],
      [/=\s*survey\["minutes"\]\s*\*\s*survey\["days"\]\s*$/m, 'That is only one way. People also travel back, so multiply by 2.', `${people}survey["week"] = survey["minutes"] * survey["days"]
print(survey)`] ] }),
    says('These minutes came from a form, so they are text. What does this print?', `import pandas as pd
minutes = pd.Series(["35", "20", "15"])
print(minutes.sum())`, [
      ['352015', 'Right, and there is no error. Adding texts puts them next to each other, as in plain Python. Always check whether a column holds numbers or text. You will learn how in this unit.'],
      ['70', 'For that, the values must be numbers. These have quotes, so they are text.'],
      ['An error, because text has no sum', '`mean` gives an error, but `sum` works: it joins the texts.'] ]),
    write('Print three lines: the average of `minutes` rounded to 1 decimal, the longest journey, and the number of rows.', { start: `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 16],
})
`, solution: `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 16],
})
print(round(survey["minutes"].mean(), 1))
print(survey["minutes"].max())
print(len(survey))`, hint: 'Use `.mean()` and `.max()` on the column, and `len` on the table.', done: 'The same three lines work for 3 rows and for 3 million.', mistakes: [
      [/survey\.(mean|max)\(/, 'You asked the whole table, but it has a text column too. Pick the column first: `survey["minutes"].mean()`.', `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 16],
})
print(round(survey.mean(), 1))
print(survey.max())
print(len(survey))`],
      [/^(?![\s\S]*round)/, 'The average has too many or too few digits. Put `round(..., 1)` around it.', `${pd}survey = pd.DataFrame({
    "travel": ["bus", "car", "bike"],
    "minutes": [35, 20, 16],
})
print(survey["minutes"].mean())
print(survey["minutes"].max())
print(len(survey))`] ] }) ] },

  { id: 'pandas-2', title: 'Rows have names', summary: 'The index, and how it lines things up', steps: [
    read('The index', 'Every row has a name. All the names together are the **index**. When you do not choose one, pandas counts from 0.\n\n`set_index` makes a column the index. That is useful when each value is there only once, such as a person number. `reset_index` turns the index back into a normal column.', `${pd}survey = pd.DataFrame({
    "id": [101, 102, 103],
    "minutes": [35, 20, 15],
})
by_id = survey.set_index("id")
print(by_id)
print(by_id["minutes"][102])
print(by_id.reset_index())`),
    gap('Print how many minutes person 103 needs.', `import pandas as pd
survey = pd.DataFrame({"id": [101, 102, 103],
                       "minutes": [35, 20, 15]})
by_id = survey.___("id")
print(by_id["minutes"][___])`, 'You ask for a person, not for a position.', [
      [['set_index', 'It uses the ids as names for the rows.'], ['reset_index', 'That goes the other way: it turns the index back into a column.'], ['index', '`index` is the row names themselves. It is not a function that you can call.']],
      [['103', 'The name of the row.'], ['2', 'That is the position. The rows are now called 101, 102 and 103, so pandas finds no row called 2 and stops with a KeyError.'], ['"103"', 'With quotes it is a text. The names are numbers, so this row is not found.']] ]),
    read('Names meet names', 'When you calculate with two Series, pandas does not go from top to bottom. It puts together the values with the **same name**.\n\nBelow, the districts are in a different order. The result is still right. With two plain lists, you would subtract the wrong numbers and see no error.', `${years}
print(this_year - last_year)`),
    says('Eastmoor was not asked last year. What does this print?', `import pandas as pd
last = pd.Series({"Hillcrest": 28, "Northgate": 25})
now = pd.Series({"Eastmoor": 50, "Hillcrest": 31, "Northgate": 24})
print((now - last).tolist())`, [
      ['[nan, 3.0, -1.0]', 'Right. Eastmoor has no partner, so its result is missing. `nan` stands for "not a number", and it turns the whole column into decimal numbers.'],
      ['[22, 6, 24]', 'pandas compares the names, not the positions. So 50 is never put together with the 28 of Hillcrest.'],
      ['[50, 3, -1]', 'pandas does not treat a missing value as 0. Nobody knows the change for Eastmoor, so it stays missing.'] ]),
    write('Print by how many **percent** the average journey changed in each district, rounded to 1 decimal.\n\nThe change in percent is the difference divided by the value of last year, times 100.', { start: `${years}
`, solution: `${years}change = (this_year - last_year) / last_year * 100
print(change.round(1))`, hint: 'Calculate with the two whole Series. A Series has its own `.round(1)`.', done: 'Journeys from Riverside got shorter, and those from Hillcrest got longer. The different order did no harm.', mistakes: [
      [/\/\s*this_year/, 'A change is measured against the old value. Divide by `last_year`.', `${years}change = (this_year - last_year) / this_year * 100
print(change.round(1))`],
      [/last_year\s*-\s*this_year/, 'The sign is the wrong way round. A longer journey should give a positive number: new minus old.', `${years}change = (last_year - this_year) / last_year * 100
print(change.round(1))`],
      [/^(?![\s\S]*\*\s*100)/, 'This is a share, such as 0.107. Multiply by 100 for percent.', `${years}change = (this_year - last_year) / last_year
print(change.round(1))`] ] }),
    fix('Your colleague Kofi adds the ratings as a new column, but all of them are missing. The new Series has the names 0, 1 and 2, and the table has the names 101, 102 and 103.\n\nFix it, so the ratings are filled in by position. The numbers should print as `3`, `4` and `5`.', { start: `${pd}survey = pd.DataFrame({
    "id": [101, 102, 103],
    "minutes": [35, 20, 15],
}).set_index("id")
survey["rating"] = pd.Series([3, 4, 5])
print(survey)`, solution: `${pd}survey = pd.DataFrame({
    "id": [101, 102, 103],
    "minutes": [35, 20, 15],
}).set_index("id")
survey["rating"] = [3, 4, 5]
print(survey)`, hint: 'A plain list has no names, so pandas fills it in from top to bottom.', done: 'When a new column is full of `NaN`, compare the two indexes first. A plain list is right only if you know that the order is the same.', mistakes: [
      [/\["rating"\]\s*=\s*pd\.Series\(\s*\[[^\]]*\]\s*\)/, 'The names still do not match. Use a plain list, or give the Series the right names with `index=survey.index`.', `${pd}survey = pd.DataFrame({
    "id": [101, 102, 103],
    "minutes": [35, 20, 15],
}).set_index("id")
survey["rating"] = pd.Series([3, 4, 5])
print(survey["rating"])`] ] }),
    write('Print the name of the district with the longest average journey, and on the next line how long it is.\n\n`idxmax()` gives the **name** of the largest value, and `max()` gives the value.', { start: `${pd}minutes = pd.Series({"Riverside": 38, "Northgate": 25,
                     "Hillcrest": 31, "Eastmoor": 52})
`, solution: `${pd}minutes = pd.Series({"Riverside": 38, "Northgate": 25,
                     "Hillcrest": 31, "Eastmoor": 52})
print(minutes.idxmax())
print(minutes.max())`, hint: 'Two prints, one method in each.', done: 'With names in the index, the answer to "which one" is a word that everybody understands.', mistakes: [
      [/argmax/, '`argmax` gives a position, counted from 0. You need the name: `idxmax`.', `${pd}minutes = pd.Series({"Riverside": 38, "Northgate": 25,
                     "Hillcrest": 31, "Eastmoor": 52})
print(minutes.argmax())
print(minutes.max())`] ] }),
    ask('You make `district` the index of a table with 15 answers. Riverside is there 5 times. What happens?', [
      ['It works, and asking for `Riverside` gives 5 rows', 'Right. Names may repeat, and pandas does not warn you. Code that expects one value then gets five. Use an index for values that are there only once.'],
      ['pandas stops, because names must be unique', 'pandas allows repeated names. Nothing stops you, so you have to think about it yourself.'],
      ['Only the last Riverside row is kept', 'That is how a dictionary works. An index keeps all rows.'] ]) ] },

  { id: 'pandas-3', title: 'Read a file with care', summary: 'What read_csv guesses, and where it is wrong', steps: [
    read('From a file to a table', '`pd.read_csv` reads a whole file. You need no `open`, no loop and no `int(...)`: pandas looks at each column and guesses its type.\n\n`dtypes` shows the result. `int64` is a whole number, `float64` a decimal number, and `str` is text. An empty cell becomes `NaN`, the sign for a **missing value**.', `${load}print(survey[["id", "travel", "minutes"]].tail(5))
print(survey.dtypes)`),
    ask('The file holds whole numbers of minutes, such as 35. Why does the table show `35.0`, with the type `float64`?', [
      ['One value is missing, and `NaN` is a decimal number', 'Right. One empty cell turns the whole column into decimal numbers. The values are still the same. So `35.0` often tells you: something is missing here.'],
      ['pandas reads all numbers as decimal numbers', '`id` and `days` are `int64`. Only columns with an empty cell change, or columns that really have decimals.'],
      ['The file says 35.0', 'Look at the file: it says 35. The `.0` comes from pandas.'] ], { code: 'print(survey["minutes"].dtype)' }),
    read('Tell it what you know', 'pandas guesses, and you know better. In many countries a file has `;` between the values and a comma in the numbers: use `sep=";"` and `decimal=","`.\n\nCodes such as `0412` look like numbers, but they are names. As a number, the 0 at the front is lost. Keep them as text with `dtype={"code": "str"}`.', `${pd}guessed = pd.read_csv("depots.csv")
print(guessed["code"].tolist())

told = pd.read_csv("depots.csv", dtype={"code": "str"})
print(told["code"].tolist())`, { files: depots }),
    write('Read `distance.csv` and print the average of `km`, rounded to 2 decimals.', { files: distance, start: pd, solution: `${pd}distance = pd.read_csv("distance.csv", sep=";", decimal=",")
print(round(distance["km"].mean(), 2))`, hint: 'Look at the file. What stands between the values? What is the decimal sign?', done: 'Both settings were needed. With only `sep`, the numbers stay text.', must: [{ has: /read_csv\s*\(/, why: 'The number is right, but it must come from the file.' }], mistakes: [
      [/^(?![\s\S]*sep\s*=)/, 'This file has `;` between the values. Without `sep=";"`, pandas cuts at the commas and finds other columns.', `${pd}distance = pd.read_csv("distance.csv")
print(round(distance["km"].mean(), 2))`],
      [/^(?![\s\S]*decimal\s*=)/, '`3,5` is text for pandas, because it expects a point. Add `decimal=","`.', `${pd}distance = pd.read_csv("distance.csv", sep=";")
print(round(distance["km"].mean(), 2))`] ] }),
    read('When "None" is an answer', '`read_csv` treats more than empty cells as missing. Words such as `NA`, `N/A`, `null` and `None` disappear too.\n\nBut "Which ticket do you have? None." is a real answer. With `keep_default_na=False` pandas keeps every word, and `na_values=[""]` says that only an empty cell is missing.', `${pd}guessed = pd.read_csv("passes.csv")
print(guessed["ticket"].tolist())

told = pd.read_csv("passes.csv", keep_default_na=False,
                   na_values=[""])
print(told["ticket"].tolist())`, { files: passes }),
    fix('How many people have no ticket? This prints 0, because every `None` in the file was read as a missing value. Fix the reading, so it prints `2`.', { files: passes, start: `${pd}passes = pd.read_csv("passes.csv")
print((passes["ticket"] == "None").sum())`, solution: `${pd}passes = pd.read_csv("passes.csv", keep_default_na=False,
                     na_values=[""])
print((passes["ticket"] == "None").sum())`, hint: 'Two settings are needed: one switches the list of words off, the other one brings back the empty cell.', done: 'The comparison gives True or False for each row, and `sum` counts each True as 1. Person 305 left the question empty, and that is something else than "None".', must: [{ has: /na_values|dropna|replace/, why: 'The count is right, but now the empty cell of person 305 is an empty text, and nobody sees that it is missing. Add `na_values=[""]`.' }], mistakes: [
      [/isna\(\)/, 'This counts the empty cell of person 305 as well. Read the file so that the word None stays a word.', `${pd}passes = pd.read_csv("passes.csv")
print(passes["ticket"].isna().sum())`],
      [/^(?![\s\S]*keep_default_na)[\s\S]*na_values/, '`na_values` only **adds** words to the list. To switch the usual list off, write `keep_default_na=False` as well.', `${pd}passes = pd.read_csv("passes.csv", na_values=[""])
print((passes["ticket"] == "None").sum())`] ] }),
    read('Dates in a file', 'Dates are read as text, unless you name their columns in `parse_dates`. Then you can sort them, compare them and calculate with them. pandas adds a time to each date, `00:00:00`. `.date()` leaves it out.\n\nHere the type is `datetime64[us]`. The `us` stands for microseconds, the smallest step that is stored. An empty cell becomes `NaT`, "not a time".', `${pd}back = pd.read_csv("returned.csv", parse_dates=["answered"])
print(back)
print(back["answered"].dtype)
print(back["answered"].min().date())`, { files: dates }),
    says('This file has a mistake: there is no 30th of February. What does this print?', `import pandas as pd
back = pd.read_csv("returned.csv", parse_dates=["answered"])
print(back["answered"].dtype)`, [
      ['str', 'Right. One bad date, and the **whole** column stays text, without an error. So always check the types after reading. You will learn to find the bad ones in the lesson about dates.'],
      ['datetime64[us]', 'That would be the type if all dates were good. pandas could not read one of them, so it changed none.'],
      ['An error, because the date does not exist', 'That would be helpful, but `read_csv` stays quiet and leaves the column as text.'] ], { files: badDates }),
    write('Read `returned.csv` with real dates. Print the latest day on which somebody answered, in the form `2026-03-09`.', { files: dates, start: pd, solution: `${pd}back = pd.read_csv("returned.csv", parse_dates=["answered"])
print(back["answered"].max().date())`, hint: 'Use `parse_dates` when you read, and `.max()` on the column. `.date()` leaves out the time.', done: '`max` skips the missing date. The four lines you would need in plain Python are now one.', must: [{ has: /parse_dates|to_datetime/, why: 'The day is right, because this form also sorts well as text. Read real dates with `parse_dates`, so you can calculate with them.' }], mistakes: [
      [/parse_dates[\s\S]*\.max\(\)\s*\)/, 'pandas also shows the time. Add `.date()` at the end.', `${pd}back = pd.read_csv("returned.csv", parse_dates=["answered"])
print(back["answered"].max())`],
      [/parse_dates\s*=\s*["']/, '`parse_dates` needs a list, also for one column: `parse_dates=["answered"]`.', `${pd}back = pd.read_csv("returned.csv", parse_dates="answered")
print(back["answered"].max().date())`] ] }) ] },

  { id: 'pandas-4', title: 'First looks', summary: 'Meet a table before you use it', steps: [
    read('The first minute', 'Never calculate with a table that you have not looked at. Start with the same three questions each time.\n\nHow does it look? `head()` shows the first 5 rows. How big is it? `shape` gives rows and columns. What is in it? `info()` lists each column with its type and how many values are **not** missing.', `${load}print(survey.head(3))
print(survey.shape)
survey.info()`),
    ask('`info()` says `15 entries`, and for the column rating `14 non-null`. What does that mean?', [
      ['One person gave no rating', 'Right. "Null" is another word for missing. 15 rows, 14 values, so one is missing.'],
      ['14 ratings are not zero', 'Zero is a normal number, and it counts as a value. "Non-null" means "not missing".'],
      ['One rating was wrong and has been removed', 'pandas does not judge the values and removes nothing. The cell was empty in the file.'] ]),
    read('Numbers at a glance', '`describe()` sums up the number columns. `count` leaves out missing values. `50%` is the middle value, also called the median: about half of the values are below it, half above.\n\n`std` tells how far the values are spread. The statistics course explains it.\n\nLook at `min` and `max` first. Mistakes and strange codes show up there.', `${load}print(survey[["minutes", "rating"]].describe().round(1))`),
    ask('Another office sends its table. What does this summary of `minutes` tell you first?', [
      ['999 is probably a code for "no answer"', 'Right. Many survey tools write 999 or -1 when there is no answer. It is a normal number for pandas, so it pulls the average far up. Ask, then make it missing.'],
      ['The average journey takes 128 minutes', 'Three quarters of the people need 45 minutes or less. A few huge values pull the average up, so look at those first.'],
      ['Someone travels 999 minutes, more than 16 hours', 'Possible on paper, but nobody travels 16 hours to work each day. A number full of nines is a well-known code for a missing answer.'] ], { code: `count     40
mean     128
min        5
25%       20
50%       30
75%       45
max      999` }),
    read('Count what is there', '`value_counts()` counts how often each value appears, most frequent first. For text columns, this is the best first look: spelling mistakes appear as extra lines.\n\n`nunique()` says how many different values there are, and `unique()` lists them.\n\nMissing values are left out, unless you write `dropna=False`.', `${load}print(survey["travel"].value_counts())
print(survey["district"].nunique())
print(survey["district"].unique().tolist())`),
    write('Print the **share** of each way to travel, most frequent first, as a number from 0 to 1 with 2 decimals.\n\n`value_counts` can do this with the setting `normalize=True`.', { start: load, solution: `${load}print(survey["travel"].value_counts(normalize=True).round(2))`, hint: 'Pick the column, call `value_counts(normalize=True)`, then `.round(2)`.', done: 'One person in three takes the bus. A share is easier to compare than a count, but always say how many people were asked. Here it is only 15.', mistakes: [
      [/value_counts\(\s*\)/, 'These are counts. Add `normalize=True` to get shares.', `${load}print(survey["travel"].value_counts().round(2))`],
      [/normalize\s*=\s*True\s*\)\s*\)/, 'The shares are right, but they have too many digits. Add `.round(2)`.', `${load}print(survey["travel"].value_counts(normalize=True))`] ] }),
    fix('The counts of the ratings add up to 14, but 15 people were asked. Change the count, so the missing one is counted too and the last line prints `15`.', { start: `${load}counts = survey["rating"].value_counts()
print(counts.sum())`, solution: `${load}counts = survey["rating"].value_counts(dropna=False)
print(counts.sum())`, hint: 'By default, `value_counts` drops missing values. Which setting changes that?', done: 'Compare the sum of a count with the number of rows. When they differ, something is missing.', must: [{ has: /value_counts\([^)]*dropna\s*=\s*False/, why: 'The number is right. Now let `value_counts` count the missing one, with `dropna=False`.' }], mistakes: [
      [/dropna\s*=\s*True/, '`True` is what happens anyway: missing values are dropped. You want the opposite.', `${load}counts = survey["rating"].value_counts(dropna=True)
print(counts.sum())`] ] }),
    write('Ines wants a short profile of the table. Print four lines: the number of rows, the number of columns, the number of missing values in `minutes`, and a sorted list of the different ways to travel.\n\n`survey["minutes"].isna()` gives True for each missing value.', { start: load, solution: `${load}print(survey.shape[0])
print(survey.shape[1])
print(survey["minutes"].isna().sum())
print(sorted(survey["travel"].unique()))`, hint: '`shape` is a tuple with two numbers. `sum` counts the True values. `sorted` takes what `unique()` gives and makes a list.', done: 'You now have a habit that saves hours: look first, then calculate.', mistakes: [
      [/shape\(\)/, '`shape` is a value, not a function. Leave out the round brackets after it.', `${load}print(survey.shape()[0])`],
      [/isna\(\)\s*\)/, 'This prints a True or False for each row. Add `.sum()` to count them.', `${load}print(survey.shape[0])
print(survey.shape[1])
print(survey["minutes"].isna())
print(sorted(survey["travel"].unique()))`],
      [/value_counts/, '`value_counts` gives a table of counts. For the different values alone, use `unique()`.', `${load}print(survey.shape[0])
print(survey.shape[1])
print(survey["minutes"].isna().sum())
print(survey["travel"].value_counts())`] ] }) ] },
] }
