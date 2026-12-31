import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load } from './data.ts'

const np = `import numpy as np
import pandas as pd

survey = pd.read_csv("survey.csv")
`
const contacts = { 'contacts.csv': `id,name,email,travel,minute
501,Elena Petrov,elena.petrov@example.com,bus,35
502,Samuel Adeyemi,s.adeyemi@example.com,car,20
503,Yuki Tanaka,yuki.t@example.com,bike,25
` }
const fares = { 'fares.csv': 'id,travel,cost\n601,bus,45\n602,car,120\n603,walk,0\n604,scooter,60\n605,train,80\n606,bus,45\n' }
const kinds = `kinds = {"bus": "public", "train": "public", "car": "own",
         "bike": "own", "walk": "own"}
`

export const unit3: Unit = { title: 'New columns, safe changes', lessons: [
  { id: 'pandas-9', title: 'New columns', summary: 'Whole columns, assign and rename', steps: [
    read('Calculate with columns', 'You know this form already: columns on the right, a new column on the left. pandas works row by row, without a loop.\n\nWhere a value is missing, the result is missing too. That is honest: nobody knows it.\n\n`.round(1)` works on a whole column.', `${load}survey["hours"] = survey["minutes"] * 2 * survey["days"] / 60
survey["hours"] = survey["hours"].round(1)
print(survey[["id", "minutes", "days", "hours"]].tail(5))`),
    ask('Why not write a loop with `iterrows()`, which gives you one row at a time?', [
      ['A whole column is much faster, and shorter to read', 'Right. We timed the doubling of 84,000 values: the loop needed about a thousand times as long. For a table with 15 rows you would not notice. For real data you will.'],
      ['A loop gives another result', 'If it is written well, the result is the same. The loop is only slow, and it has more places for mistakes.'],
      ['pandas does not allow loops', 'It allows them. There is even a method for it. But look for a calculation with whole columns first.'] ]),
    write('The city wants to know how many parking spaces it needs. Add a column `yearly`: the days per **year** that each person comes to work. Count 46 working weeks.\n\nThen print the total of `yearly` for people who come by car.', { start: load, solution: `${load}survey["yearly"] = survey["days"] * 46
print(survey.loc[survey["travel"] == "car", "yearly"].sum())`, hint: 'First the new column for everybody. Then a mask for the cars, together with the column name, in `loc`.', done: 'Four people with a car need a parking space on 690 days a year together.', probe: { code: 'print(survey["yearly"].tolist())', why: 'The total is right. We also looked at the column `yearly` in `survey`, and it should be there for everybody, not only for people with a car.' }, mistakes: [
      [/print\(\s*survey\["yearly"\]\.sum/, 'This is the total for everybody. Filter the rows with `survey["travel"] == "car"` first.', `${load}survey["yearly"] = survey["days"] * 46
print(survey["yearly"].sum())`],
      [/^(?![\s\S]*46)/, 'A year has 46 working weeks here. Multiply the days per week by 46.', `${load}survey["yearly"] = survey["days"] * 52
print(survey.loc[survey["travel"] == "car", "yearly"].sum())`] ] }),
    read('assign gives you a new table', '`survey["x"] = ...` changes the table that you have. `assign` leaves it alone and gives back a **new** table with the extra columns.\n\nIf a column needs another one that is made in the same call, use a `lambda`. It gets the table as it is at that moment.\n\nRound brackets around everything let you write one step per line. This is called a **chain**.', `${load}busy = (
    survey[["id", "minutes", "days"]]
    .assign(week=lambda t: t["minutes"] * 2 * t["days"],
            hours=lambda t: (t["week"] / 60).round(1))
    .sort_values("hours", ascending=False)
    .head(3)
)
print(busy)
print("hours" in survey.columns)`),
    says('What does this print?', `${load}survey.assign(far=survey["minutes"] > 40)
print("far" in survey.columns)`, [
      ['False', 'Right. `assign` made a new table with the column, and nobody kept it. Write `survey = survey.assign(...)`.'],
      ['True', '`assign` never changes the table in front of the dot. Its result must be stored.'],
      ['An error, because `far` does not exist', '`in` is a question, and its answer is True or False.'] ]),
    write('Make a new table `slow` with a chain. Start from `survey`, keep only people who come by `bus`, add a column `both_ways` (minutes times 2), and sort by it, longest first.\n\nThe last line prints it. `survey` itself must not change.', { start: `${load}
print(slow[["id", "both_ways"]])`, solution: `${load}slow = (
    survey[survey["travel"] == "bus"]
    .assign(both_ways=lambda t: t["minutes"] * 2)
    .sort_values("both_ways", ascending=False)
)
print(slow[["id", "both_ways"]])`, hint: 'Three steps in round brackets: the filter, `.assign(...)`, `.sort_values(...)`. The name of the new column has no quotes in `assign`.', done: 'It reads from top to bottom, like a recipe.', probe: { code: 'print(len(survey), "both_ways" in survey.columns)', why: 'The output is right, but `survey` was changed on the way. Use `assign`, which makes a new table.' }, mistakes: [
      [/assign\(\s*["']/, 'In `assign`, the new name has no quotes: `assign(both_ways=...)`.', `${load}slow = (
    survey[survey["travel"] == "bus"]
    .assign("both_ways"=lambda t: t["minutes"] * 2)
)
print(slow[["id", "both_ways"]])`],
      [/sort_values\(\s*["']both_ways["']\s*\)/, 'The longest should come first. Add `ascending=False`.', `${load}slow = (
    survey[survey["travel"] == "bus"]
    .assign(both_ways=lambda t: t["minutes"] * 2)
    .sort_values("both_ways")
)
print(slow[["id", "both_ways"]])`] ] }),
    read('Rename and drop', '`rename(columns={"old": "new"})` changes names. `drop(columns=[...])` removes columns.\n\nDrop what you do not need, and above all what belongs to a **person**: names, email addresses, phone numbers. An analysis of journeys works without them, and a file that does not hold them cannot leak them.', `${`import pandas as pd

contacts = pd.read_csv("contacts.csv")`}
clean = (
    contacts
    .drop(columns=["name", "email"])
    .rename(columns={"minute": "minutes"})
)
print(clean)`, { files: contacts }),
    fix('The column should be called `one_way`, but the table looks as before. `rename` ignores names that it does not find, without a word.\n\nFix the name, and add `errors="raise"`, so that pandas complains the next time.', { files: contacts, start: `import pandas as pd

contacts = pd.read_csv("contacts.csv")
contacts = contacts.rename(columns={"minutes": "one_way"})
print(contacts[["id", "travel", contacts.columns[-1]]])`, solution: `import pandas as pd

contacts = pd.read_csv("contacts.csv")
contacts = contacts.rename(columns={"minute": "one_way"},
                           errors="raise")
print(contacts[["id", "travel", contacts.columns[-1]]])`, hint: 'Compare the name in the program with the first line of the file.', done: '`drop` stops with an error when a name is wrong. `rename` does not, so `errors="raise"` is a good habit.', must: [{ has: /errors\s*=/, why: 'The name is right now. Also add `errors="raise"` to `rename`, so a wrong name cannot hide again.' }], mistakes: [
      [/["']minutes["']\s*:/, 'The file has a column `minute`, without an s. pandas finds no `minutes`.', `import pandas as pd

contacts = pd.read_csv("contacts.csv")
contacts = contacts.rename(columns={"minutes": "one_way"}, errors="raise")
print(contacts[["id", "travel", contacts.columns[-1]]])`],
      [/["']one_way["']\s*:/, 'The old name comes first, then the new one: `{"minute": "one_way"}`.', `import pandas as pd

contacts = pd.read_csv("contacts.csv")
contacts = contacts.rename(columns={"one_way": "minute"})
print(contacts[["id", "travel", contacts.columns[-1]]])`] ] }) ] },

  { id: 'pandas-10', title: 'A value that depends', summary: 'where, case_when and map', steps: [
    read('This or that', 'An `if` looks at one value. For a whole column, use `np.where(mask, a, b)`: `a` where the mask is True, `b` everywhere else.\n\n`np` is **NumPy**, the number library that pandas is built on. It is installed together with pandas, and everybody imports it as `np`.', `${np}far = survey["minutes"] > 40
survey["length"] = np.where(far, "long", "short")
print(survey[["id", "minutes", "length"]].head(5))`),
    says('Person 110 gave no rating. What does this print?', `${np}survey["mood"] = np.where(survey["rating"] >= 4, "happy", "unhappy")
print(survey.loc[survey["id"] == 110, "mood"].item())`, [
      ['unhappy', 'Right, and it is wrong: we do not know. A comparison with a missing value is False, so the row falls into "everywhere else". This mistake is in many reports. (`item()` takes the only value out of a Series.)'],
      ['nan', '`np.where` knows only True and False. The comparison gives False here, so the second value is used.'],
      ['happy', 'A missing rating is not 4 or more. The comparison is False.'] ]),
    read('More than two cases', '`case_when` takes a list of pairs: a mask, and the value for it. For each row, the **first** mask that is True decides.\n\nWhere no mask is True, the value of the Series in front stays. So begin with a Series that holds the answer for "none of these". Here it is `"unknown"` for every row, and that catches the missing values.', `${load}minutes = survey["minutes"]
start = pd.Series("unknown", index=survey.index)
survey["length"] = start.case_when([
    (minutes > 40, "long"),
    (minutes > 20, "medium"),
    (minutes <= 20, "short"),
])
print(survey["length"].value_counts())`),
    write('Add a column `mood`: `happy` for a rating of 4 or more, `neutral` for 3, `unhappy` for less than 3, and `no answer` where the rating is missing.', { start: `${load}
print(survey["mood"].value_counts())`, solution: `${load}rating = survey["rating"]
start = pd.Series("no answer", index=survey.index)
survey["mood"] = start.case_when([
    (rating >= 4, "happy"),
    (rating == 3, "neutral"),
    (rating < 3, "unhappy"),
])
print(survey["mood"].value_counts())`, hint: 'Start with a Series that says `no answer` everywhere. Then list the three masks with their words.', done: 'The person without a rating has a group of its own, and nobody is called unhappy by mistake.', probe: { code: 'print(survey["mood"].tolist())', why: 'The counts fit, but some people are in the wrong group. Check each limit.' }, mistakes: [
      [/start\s*=\s*pd\.Series\(\s*["'](happy|neutral|unhappy)/, 'Rows without a rating keep the first value. Begin with `"no answer"`.', `${load}rating = survey["rating"]
start = pd.Series("unhappy", index=survey.index)
survey["mood"] = start.case_when([
    (rating >= 4, "happy"),
    (rating == 3, "neutral"),
])
print(survey["mood"].value_counts())`],
      [/np\.where/, '`np.where` knows two cases, and a missing rating always lands in the second one. Use `case_when` here.', `import numpy as np
${load}survey["mood"] = np.where(survey["rating"] >= 4, "happy", "unhappy")
print(survey["mood"].value_counts())`],
      [/rating\s*(>=|>)\s*[123]\s*,[\s\S]*rating\s*(>=|>)\s*[34]\s*,/, 'The first mask that is True decides. Put the highest limit first, or everybody lands in the lower group.', `${load}rating = survey["rating"]
start = pd.Series("no answer", index=survey.index)
survey["mood"] = start.case_when([
    (rating >= 3, "neutral"),
    (rating >= 4, "happy"),
    (rating < 3, "unhappy"),
])
print(survey["mood"].value_counts())`] ] }),
    read('Look it up in a dictionary', '`map` takes a dictionary and changes each value into its partner. What is **not** in the dictionary becomes missing.\n\n`replace` also takes a dictionary, but it leaves unknown values as they are.\n\nUse `map` to sort values into groups, and `replace` to correct a few of them.', `import pandas as pd

travel = pd.Series(["bus", "car", "scooter"])
print(travel.map({"bus": "public", "car": "own"}).tolist())
print(travel.replace({"bus": "coach"}).tolist())`),
    gap('Turn the short words into full names. Words that are not in the dictionary must **stay as they are**.', `import pandas as pd
names = pd.Series(["RIV", "NOR", "Eastmoor"])
full = {"RIV": ___, "NOR": "Northgate"}
print(names.___(full).tolist())`, 'Eastmoor was right already, and it is still there.', [
      [['"Riverside"', 'The new value, as text.'], ['Riverside', 'Without quotes, Python looks for a variable with this name and stops with a NameError.'], ['["Riverside"]', 'That would put a list into the cell, not a text.']],
      [['replace', 'It changes the words that it knows and keeps the others.'], ['map', '`map` makes everything missing that is not in the dictionary. Eastmoor would be gone.'], ['rename', '`rename` changes the names of rows and columns, not the values.']] ]),
    fix('The total of `public` and `own` is one short: a person with a scooter disappeared, because `map` does not know the word. Add the scooter to the dictionary as `own`.\n\nThen let the program print the ways to travel that are missing in `kinds`. That list should now be empty.', { files: fares, start: `import pandas as pd

fares = pd.read_csv("fares.csv")
${kinds}fares["kind"] = fares["travel"].map(kinds)
print(fares["kind"].value_counts())
print(["not checked yet"])`, solution: `import pandas as pd

fares = pd.read_csv("fares.csv")
${kinds.replace('"walk": "own"}', '"walk": "own", "scooter": "own"}')}fares["kind"] = fares["travel"].map(kinds)
print(fares["kind"].value_counts())
print(fares.loc[fares["kind"].isna(), "travel"].tolist())`, hint: 'After `map`, look at the rows where `kind` is missing: `fares["kind"].isna()`.', done: 'Next month somebody comes by skateboard, and this last line tells you.', must: [{ has: /isna|isnull|isin/, why: 'The output is right for this file. Let the last line search for ways to travel that `map` did not know.' }], mistakes: [
      [/^(?![\s\S]*["']scooter["']\s*:)/, 'The word scooter is still missing in the dictionary `kinds`.', `import pandas as pd

fares = pd.read_csv("fares.csv")
${kinds}fares["kind"] = fares["travel"].map(kinds)
print(fares["kind"].value_counts())
print(fares.loc[fares["kind"].isna(), "travel"].tolist())`],
      [/not checked yet/, 'Replace the last line. It should print the `travel` of all rows where `kind` is missing, as a list.', `import pandas as pd

fares = pd.read_csv("fares.csv")
kinds = {"bus": "public", "train": "public", "car": "own",
         "bike": "own", "walk": "own", "scooter": "own"}
fares["kind"] = fares["travel"].map(kinds)
print(fares["kind"].value_counts())
print(["not checked yet"])`] ] }),
    write('Add two columns to `fares`. `kind` comes from the dictionary with `map`. `free` is `yes` where the `cost` is 0 and `no` everywhere else. Then print the whole table.', { files: { 'fares.csv': 'id,travel,cost\n601,bus,45\n602,car,120\n603,walk,0\n604,bike,0\n605,train,80\n' }, start: `import numpy as np
import pandas as pd

fares = pd.read_csv("fares.csv")
${kinds}`, solution: `import numpy as np
import pandas as pd

fares = pd.read_csv("fares.csv")
${kinds}fares["kind"] = fares["travel"].map(kinds)
fares["free"] = np.where(fares["cost"] == 0, "yes", "no")
print(fares)`, hint: '`map(kinds)` for the first column, `np.where(mask, "yes", "no")` for the second.', done: 'No cost is missing here, so `np.where` is safe. That is worth checking each time.', mistakes: [
      [/if\s+fares\[/, 'An `if` wants a single True or False, and here there is one for each row. Use `np.where`.', `import pandas as pd

fares = pd.read_csv("fares.csv")
if fares["cost"] == 0:
    fares["free"] = "yes"
print(fares)`],
      [/where\([^,]*,\s*["']no["']/, 'The value for True comes first. A cost of 0 means free, so `"yes"` stands before `"no"`.', `import numpy as np
import pandas as pd

fares = pd.read_csv("fares.csv")
${kinds}fares["kind"] = fares["travel"].map(kinds)
fares["free"] = np.where(fares["cost"] == 0, "no", "yes")
print(fares)`] ] }) ] },

  { id: 'pandas-11', title: 'Changes that really happen', summary: 'loc, copies and pandas 3', steps: [
    read('Change some of the rows', 'To change values in some rows, use `loc` with a mask, a column name and an `=`. Only the rows with True change.\n\nThe type of the column stays important: a text does not fit into a number column, and pandas 3 stops with a TypeError.', `${load}by_bus = survey["travel"] == "bus"
survey.loc[by_bus, "minutes"] = survey["minutes"] + 5
print(survey[["id", "travel", "minutes"]].head(4))`),
    write('Person 111 called: the train takes 40 minutes. Write the value into the table. Person 108 comes on **3** days, not on 2. Correct that too.', { start: `${load}
fixed = survey["id"].isin([108, 111])
print(survey.loc[fixed, ["id", "minutes", "days"]])`, solution: `${load}survey.loc[survey["id"] == 111, "minutes"] = 40
survey.loc[survey["id"] == 108, "days"] = 3

fixed = survey["id"].isin([108, 111])
print(survey.loc[fixed, ["id", "minutes", "days"]])`, hint: 'Two lines of the form `survey.loc[mask, "column"] = value`.', done: 'The mask finds the person, wherever the row stands. Never write a fix with a row number: after a sort it would hit somebody else.', mistakes: [
      [/loc\[\s*1(08|11)\s*,/, 'The rows are called 0 to 14 here, not 101 to 115. `loc` with an unknown name even **adds** a new row. Use a mask: `survey["id"] == 111`.', `${load}survey.loc[111, "minutes"] = 40
survey.loc[108, "days"] = 3
fixed = survey["id"].isin([108, 111])
print(survey.loc[fixed, ["id", "minutes", "days"]])`],
      [/\]\s*\[["'](minutes|days)["']\]\s*=/, 'Two pairs of brackets in a row change only a copy. Put the mask and the column into one `loc`.', `${load}survey[survey["id"] == 111]["minutes"] = 40
survey[survey["id"] == 108]["days"] = 3
fixed = survey["id"].isin([108, 111])
print(survey.loc[fixed, ["id", "minutes", "days"]])`] ] }),
    read('Two brackets change a copy', 'In pandas 3, every filter and every choice of a column behaves like a **copy**. This is called Copy-on-Write.\n\nSo `survey[mask]["minutes"] = 0` first makes a copy, changes the copy, and forgets it. On your computer you see a warning with the name `ChainedAssignmentError`. This app hides warnings, so here you only see that nothing happened.', `${load}car = survey["travel"] == "car"

survey[car]["minutes"] = 0
print(survey.loc[car, "minutes"].tolist())

survey.loc[car, "minutes"] = 0
print(survey.loc[car, "minutes"].tolist())`),
    says('`bus` is a filtered part of `survey`. What does this print?', `${load}bus = survey[survey["travel"] == "bus"]
bus["minutes"] = 0
print(bus["minutes"].sum(), survey["minutes"].sum())`, [
      ['0 460.0', 'Right. `bus` behaves like a copy with its own values. You can change it without fear for the original.'],
      ['0 220.0', 'That would mean that the change went through to `survey`. In pandas 3 it never does.'],
      ['240.0 460.0', '`bus` itself is a table with a name, so the change to it is kept.'] ]),
    fix('Everybody with the value 60 should get 55 instead, because the timetable has changed. The program runs, but it still prints `60.0`. Fix it.', { start: `${load}survey[survey["minutes"] == 60]["minutes"] = 55
print(survey["minutes"].max())`, solution: `${load}survey.loc[survey["minutes"] == 60, "minutes"] = 55
print(survey["minutes"].max())`, hint: 'One `loc`, with the mask first and the column second.', done: 'If you remember one line of this course, take this one: `table.loc[mask, "column"] = value`.', mistakes: [
      [/\.loc\[[^\]]*\]?[^\]]*\]\s*\[\s*["']minutes["']\s*\]\s*=/, 'There are still two choices in a row, so only a copy changes. Put the column into the same brackets: `survey.loc[mask, "minutes"] = 55`.', `${load}survey.loc[survey["minutes"] == 60]["minutes"] = 55
print(survey["minutes"].max())`],
      [/\]\s*\[\s*["']minutes["']\s*\]\s*=/, 'Two pairs of brackets in a row change only a copy. Use `survey.loc[mask, "minutes"] = 55`.', `${load}survey[survey["minutes"] >= 60]["minutes"] = 55
print(survey["minutes"].max())`] ] }),
    read('What is still shared', 'A plain `=` does not choose anything. `b = a` gives **one** table a second name, like with lists.\n\nThe same is true for a function: it gets your table, not a copy. If it writes `table["x"] = ...`, it changes your table.\n\nLet functions use `assign`, or begin with `table = table.copy()`.', `${load}def bad(table):
    table["hours"] = table["minutes"] / 60
    return table

def good(table):
    return table.assign(share=table["days"] / 5)

bad(survey)
good(survey)
print(survey.columns.tolist())`),
    write('`add_week` gives the right answer, but it also changes the table that it was given. Rewrite the function, so that the second line prints `False`.', { start: `${load}def add_week(table):
    table["week"] = table["minutes"] * 2 * table["days"]
    return table

result = add_week(survey)
print(result["week"].max())
print("week" in survey.columns)`, solution: `${load}def add_week(table):
    return table.assign(week=table["minutes"] * 2 * table["days"])

result = add_week(survey)
print(result["week"].max())
print("week" in survey.columns)`, hint: '`assign` gives back a new table. One line is enough.', done: 'A pure function for tables: the same table in, the same answer out, and nothing else moves.', probe: { code: 'small = pd.DataFrame({"minutes": [10, 20], "days": [1, 2]})\nprint(add_week(small)["week"].tolist(), small.columns.tolist())', why: 'We called `add_week` with another table. It must return a table with the column `week`, and leave the one it was given as it was.' }, mistakes: [
      [/(\w+)\s*=\s*table\s*\n/, 'That is only a second name for the same table. Write `table.copy()`, or use `assign`.', `${load}def add_week(table):
    new = table
    new["week"] = new["minutes"] * 2 * new["days"]
    return new

result = add_week(survey)
print(result["week"].max())
print("week" in survey.columns)`],
      [/def add_week\(table\):\s*\n\s+table\["week"\]/, 'This line writes into the table of the caller. Use `table.assign(week=...)`.', `${load}def add_week(table):
    table["week"] = table["minutes"] * 2 * table["days"]
    return table.copy()

result = add_week(survey)
print(result["week"].max())
print("week" in survey.columns)`] ] }),
    ask('An old tutorial says: `survey["minutes"].fillna(0, inplace=True)`. What does this line do in pandas 3?', [
      ['Nothing to `survey`', 'Right. `survey["minutes"]` behaves like a copy, and only that copy is filled. Many pages on the internet were written before pandas 3, and this line worked there. Write `survey["minutes"] = survey["minutes"].fillna(0)`.'],
      ['It fills the gaps in `survey`', 'It did in older versions. Since Copy-on-Write, the chosen column does not lead back to the table.'],
      ['It stops with an error', 'There is a warning on your computer, but the program goes on. That makes it dangerous.'] ]) ] },
] }
