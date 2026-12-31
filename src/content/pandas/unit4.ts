import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, pd } from './data.ts'

const costs = { 'costs.csv': `id,travel,cost,rating
701,bus,45,2
702,walk,,5
703,car,120,3
704,bike,,4
705,bus,,3
706,train,80,
707,car,110,4
708,walk,,5
` }
const getCosts = `${pd}costs = pd.read_csv("costs.csv")\n`
const typed = { 'typed.csv': `id,district,travel
801,Riverside,Bus
802, riverside,bus
803,NORTHGATE,car
804,North Gate,Car
805,Hillcrest,by bus
806,Hilcrest,bike
807,Riverside ,BUS
808,Eastmoor,tram
` }
const getTyped = `${pd}typed = pd.read_csv("typed.csv")\n`
const comments = { 'comments.csv': `id,comment
901,The bus is always late
902,
903,Bus stop is too far away
904,I like my bike
905,No bike lane on Mill Road
906,"More buses, please"
` }
const getComments = `${pd}notes = pd.read_csv("comments.csv")\n`
const times = { 'times.csv': `id,minutes
951,35
952,40 min
953,about 20
954,1 hour
955,999
956,
957,15
958,25 min
` }
const getTimes = `${pd}times = pd.read_csv("times.csv")\n`
const replies = { 'replies.csv': `id,invited,answered
961,2026-03-02,05/03/2026
962,2026-03-02,11/03/2026
963,2026-03-02,28/03/2026
964,2026-03-09,09/03/2026
965,2026-03-09,12/04/2026
966,2026-03-09,31/04/2026
967,2026-03-16,
` }
const getReplies = `${pd}replies = pd.read_csv("replies.csv", parse_dates=["invited"])\n`
const goodReplies = `${getReplies}replies["answered"] = pd.to_datetime(
    replies["answered"], format="%d/%m/%Y", errors="coerce")
`
const twice = { 'twice.csv': `id,answered,rating
101,2026-03-03,3
102,2026-03-12,4
101,2026-03-20,4
103,2026-03-04,5
103,2026-03-04,5
104,2026-03-10,2
102,2026-03-01,1
` }
const getTwice = `${pd}twice = pd.read_csv("twice.csv", parse_dates=["answered"])\n`
const words = `${pd}answers = pd.DataFrame({"id": [1, 2, 3, 4, 5],
                        "mood": ["good", "bad", "fair", "good", "godo"]})
`

export const unit4: Unit = { title: 'Clean what people typed', lessons: [
  { id: 'pandas-12', title: 'Missing values', summary: 'Find them, then decide honestly', steps: [
    read('Where are the gaps?', '`isna()` on a whole table gives True for each missing cell. With `.sum()` you get one count per column. Do this for every new table.\n\nMethods such as `sum`, `mean` and `count` skip missing values and say nothing. So write next to each average how many values it is made of.', `${getCosts}print(costs.isna().sum())
print(costs["cost"].mean(), "from", costs["cost"].count())`, { files: costs }),
    says('What does this print?', `import pandas as pd
cost = pd.Series([10, None, 20])
print(cost.sum(), cost.mean(), cost.count(), len(cost))`, [
      ['30.0 15.0 2 3', 'Right. The average is 30 divided by **2**, because only two values are known. `count` counts values, `len` counts rows.'],
      ['30.0 10.0 3 3', 'That treats the gap as a 0. pandas leaves it out: 30 divided by 2.'],
      ['nan nan 2 3', 'In a calculation such as `cost + 1`, a gap stays a gap. But `sum` and `mean` skip it.'] ]),
    read('Take rows out', '`dropna()` removes every row that has a gap in **any** column. That is often far too much.\n\n`dropna(subset=["rating"])` removes only the rows without a rating. Name the columns that your question needs.\n\nPrint how many rows are left. Whoever reads your result must know it.', `${getCosts}print(len(costs), "rows")
print(len(costs.dropna()), "after dropna()")
print(len(costs.dropna(subset=["rating"])), "with a rating")`, { files: costs }),
    ask('You want the average rating. Why is `costs.dropna()["rating"].mean()` a bad way?', [
      ['It also loses people whose only gap is the cost', 'Right. The walkers and the cyclist left the cost empty, and they are the happiest people. Without them the average falls from 3.7 to 3.0.'],
      ['`mean` stops with an error when a value is missing', '`mean` skips missing values by itself. For a single average you do not need `dropna` at all.'],
      ['`dropna` puts a 0 into the empty cells', 'It removes whole rows. Filling cells is the job of `fillna`.'] ]),
    read('Four honest answers', 'For each gap, ask **why** it is there. Then there are four ways:\n\n1. Leave it. Often the best answer.\n\n2. Take the row out, if the question makes no sense without the value.\n\n3. Fill it, if you **know** the value.\n\n4. Fill it with an estimate, and mark the row, so that everybody can see it.\n\n`fillna(value)` fills all gaps of a column.', `${getCosts}middle = costs["cost"].median()
costs["cost_guessed"] = costs["cost"].isna()
costs["cost"] = costs["cost"].fillna(middle)
print(middle)
print(costs[["id", "cost", "cost_guessed"]].head(5))`, { files: costs }),
    write('That estimate gave a cost of 95 to people who walk. We can do better.\n\nWho walks or rides a bike pays nothing, so there you **know** the value: write 0. The bus rider 705 stays missing. The last line prints the column.', { files: costs, start: `${getCosts}
print(costs["cost"].tolist())`, solution: `${getCosts}free = costs["travel"].isin(["walk", "bike"])
costs.loc[free, "cost"] = 0
print(costs["cost"].tolist())`, hint: 'Make a mask for `walk` and `bike`, and change only those rows with `loc`.', done: 'Three gaps had a clear reason, and one did not. That last one stays open, and a colleague can ask the person.', mistakes: [
      [/fillna\(\s*0\s*\)/, 'This also gives a cost of 0 to the bus rider 705, and that is not true. Change only the rows with `walk` and `bike`.', `${getCosts}costs["cost"] = costs["cost"].fillna(0)
print(costs["cost"].tolist())`],
      [/\]\s*\[\s*["']cost["']\s*\]\s*=/, 'This changes only a copy. Put the mask and the column name into one `loc`.', `${getCosts}costs[costs["travel"].isin(["walk", "bike"])]["cost"] = 0
print(costs["cost"].tolist())`] ] }),
    fix('Kofi wanted "no gaps" and filled the missing rating with 0. But the scale goes from 1 to 5, so the 0 pulls the average down.\n\nRemove his line. Then print the average rounded to 2 decimals, and after it, in the same line, from how many answers it comes.', { files: costs, start: `${getCosts}costs["rating"] = costs["rating"].fillna(0)
rating = costs["rating"]
print(round(rating.mean(), 2), "from", rating.count())`, solution: `${getCosts}rating = costs["rating"]
print(round(rating.mean(), 2), "from", rating.count())`, hint: '`mean` and `count` both skip the gap, if it is still there.', done: '3.71 from 7 answers, instead of 3.25 from 8. A table without gaps looks better, but this one was wrong.', mistakes: [
      [/fillna\(\s*0/, 'The 0 is still there. A person who did not answer is not a very unhappy person.', `${getCosts}rating = costs["rating"].fillna(0)
print(round(rating.mean(), 2), "from", rating.count())`],
      [/len\(/, '`len` counts all rows. `count()` gives the number of answers that are there.', `${getCosts}rating = costs["rating"]
print(round(rating.mean(), 2), "from", len(rating))`] ] }) ] },

  { id: 'pandas-13', title: 'Clean text', summary: 'The same word, always written the same', steps: [
    read('Text methods for a column', 'People type as they like. For the computer, `Riverside`, ` riverside` and `Riverside ` are three different places.\n\nBehind `.str` you find the text methods that you know, and they work on the whole column: `strip`, `lower`, `upper`, `title`, `replace`, `len`.\n\nWrite `.str` before each one. Missing values stay missing.', `${getTyped}print(typed["district"].nunique())

district = typed["district"].str.strip().str.title()
print(district.nunique())
print(sorted(district.unique()))`, { files: typed }),
    gap('Put all ways to travel into small letters, without spaces around them.', `${getTyped}travel = typed["travel"].___.strip().str.___()
print(travel.unique().tolist())`, 'Two problems are still there: "by bus", and "tram", which nobody expected.', [
      [['str', 'It opens the text methods for a column.'], ['text', 'A column has no part called text. The name is `str`.'], ['str()', '`str` stands here without brackets. It is a door to the methods, not a function.']],
      [['lower', 'Every letter becomes small.'], ['title', 'That gives a capital letter to each word: Bus, Car.'], ['small', 'No text method has this name. It is called `lower`.']] ], { files: typed }),
    read('Part of a text, or the whole cell', '`.str.replace(" ", "")` replaces a **part** of each text.\n\nThe `replace` without `.str` compares the **whole** cell. It is made for corrections with a dictionary, such as a misspelled name.\n\nCorrect mistakes one by one, after you have looked at them. A list of corrections can be read and checked by others.', `${getTyped}district = typed["district"].str.strip().str.title()
district = district.str.replace("North Gate", "Northgate")
district = district.replace({"Hilcrest": "Hillcrest"})
print(sorted(district.unique()))`, { files: typed }),
    says('Somebody forgot the `.str`. What does this print?', `import pandas as pd
minutes = pd.Series(["35 min", "min"])
print(minutes.replace("min", "?").tolist())`, [
      ["['35 min', '?']", 'Right. Without `.str`, only a cell that is exactly `min` changes. No error tells you that the other one was left alone.'],
      ["['35 ?', '?']", 'That is what `minutes.str.replace("min", "?")` gives.'],
      ["['35 min', 'min']", 'The second cell is exactly `min`, so it does change.'] ]),
    write('Clean the column `travel`: no spaces around it, small letters, and `by bus` becomes `bus`. Store it in the table. The last line counts the result.', { files: typed, start: `${getTyped}
print(typed["travel"].value_counts())`, solution: `${getTyped}travel = typed["travel"].str.strip().str.lower()
typed["travel"] = travel.str.replace("by ", "")
print(typed["travel"].value_counts())`, hint: 'Three steps, each with `.str` in front. Store the result with `typed["travel"] = ...`.', done: 'Four people by bus. Before the cleaning, they were written in four different ways.', mistakes: [
      [/\.str\.strip\(\)\.(lower|replace)/, 'After `strip()` you have a column again, so the next text method needs its own `.str`.', `${getTyped}typed["travel"] = typed["travel"].str.strip().lower()
print(typed["travel"].value_counts())`],
      [/^(?![\s\S]*typed\["travel"\]\s*=)/, 'The clean column is not in the table yet. Store it: `typed["travel"] = ...`.', `${getTyped}travel = typed["travel"].str.strip().str.lower().str.replace("by ", "")
print(typed["travel"].value_counts())`],
      [/^(?![\s\S]*by )/, 'There is still a line `by bus`. Take out the part `by ` with `.str.replace`.', `${getTyped}typed["travel"] = typed["travel"].str.strip().str.lower()
print(typed["travel"].value_counts())`] ] }),
    read('Search in a text', '`.str.contains("bus")` gives a mask: True where the text has this part. `case=False` ignores capital letters. A missing text gives False.\n\nCareful: the search text is a **pattern**, in which signs such as `.`, `?` and `(` have a special meaning. For a normal search, add `regex=False`.', `${getComments}bus = notes["comment"].str.contains("bus", case=False)
print(notes.loc[bus, "id"].tolist())

ends = notes["comment"].str.contains(".", regex=False)
print(ends.sum(), notes["comment"].str.contains(".").sum())`, { files: comments }),
    says('Two searches for a point. What does this print?', `import pandas as pd
notes = pd.Series(["Too late.", "Fine"])
print(notes.str.contains(".").sum(),
      notes.str.contains(".", regex=False).sum())`, [
      ['2 1', 'Right. In a pattern, the point stands for "any letter", so every text fits. With `regex=False` it is a normal point.'],
      ['1 1', 'Without `regex=False`, the point is a pattern sign. It fits any letter, so both texts are found.'],
      ['1 2', 'It is the other way round. `regex=False` searches for the real point.'] ]),
    write('New answers come in every week, and people invent new words. Write `unknown(column, known)`. It returns a sorted list of the different values that are not in `known`, after removing spaces and capital letters. Missing values do not count.', { files: typed, start: `${getTyped}def unknown(column, known):
    

print(unknown(typed["travel"], ["bus", "car", "bike"]))
print(unknown(typed["travel"], ["bus", "car", "bike", "by bus", "tram"]))`, solution: `${getTyped}def unknown(column, known):
    clean = column.dropna().str.strip().str.lower()
    return sorted(clean[~clean.isin(known)].unique())

print(unknown(typed["travel"], ["bus", "car", "bike"]))
print(unknown(typed["travel"], ["bus", "car", "bike", "by bus", "tram"]))`, hint: 'Clean the column first. `clean[~clean.isin(known)]` keeps the unknown ones, and `unique()` removes the doubles.', done: 'Run it on every new file, and no strange word slips into your report unseen.', probe: { code: 'print(unknown(pd.Series([" Taxi", None, "taxi", "BUS", "boat"]), ["bus"]))', why: 'We tried a column with ` Taxi`, a gap, `taxi`, `BUS` and `boat`. The answer should be `[\'boat\', \'taxi\']`. Clean first, drop the gaps, and list each word once.' }, mistakes: [
      [/^(?![\s\S]*~)[\s\S]*isin\(/, 'These are the known words. Turn the mask around with `~`.', `${getTyped}def unknown(column, known):
    clean = column.dropna().str.strip().str.lower()
    return sorted(clean[clean.isin(known)].unique())

print(unknown(typed["travel"], ["bus", "car", "bike"]))
print(unknown(typed["travel"], ["bus", "car", "bike", "by bus", "tram"]))`],
      [/^(?![\s\S]*lower\(\))/, '`Bus` and `BUS` are not new words. Put everything into small letters before you compare.', `${getTyped}def unknown(column, known):
    return sorted(column[~column.isin(known)].unique())

print(unknown(typed["travel"], ["bus", "car", "bike"]))
print(unknown(typed["travel"], ["bus", "car", "bike", "by bus", "tram"]))`] ] }) ] },

  { id: 'pandas-14', title: 'Numbers inside text', summary: 'to_numeric, codes, and what gets lost', steps: [
    read('Turn text into numbers', 'One cell such as `40 min` keeps the whole column as text. `pd.to_numeric` turns a column into numbers and stops with an error at the first cell that it cannot read.\n\nWith `errors="coerce"` it goes on and makes such cells missing. That is useful and dangerous, so always look at what was lost.', `${getTimes}number = pd.to_numeric(times["minutes"], errors="coerce")
print(number.tolist())
print("Gaps before:", times["minutes"].isna().sum())
print("Gaps after:", number.isna().sum())`, { files: times }),
    write('Which answers would be lost? Print a list of the texts in `minutes` that are not missing in the file, but missing in `number`.', { files: times, start: `${getTimes}number = pd.to_numeric(times["minutes"], errors="coerce")
`, solution: `${getTimes}number = pd.to_numeric(times["minutes"], errors="coerce")
lost = number.isna() & times["minutes"].notna()
print(times.loc[lost, "minutes"].tolist())`, hint: 'Two masks with `&`: `number.isna()` and `times["minutes"].notna()`.', done: 'Four real answers out of eight. Without this check, half of the people would have disappeared.', mistakes: [
      [/^(?![\s\S]*notna)/, 'The empty cell is in your list too, as `nan`. It was empty from the start. Also ask for `times["minutes"].notna()`.', `${getTimes}number = pd.to_numeric(times["minutes"], errors="coerce")
print(times.loc[number.isna(), "minutes"].tolist())`],
      [/\band\b/, 'To combine two masks, use `&` in place of `and`.', `${getTimes}number = pd.to_numeric(times["minutes"], errors="coerce")
lost = number.isna() and times["minutes"].notna()
print(times.loc[lost, "minutes"].tolist())`] ] }),
    read('Take the number out of the text', '`.str.extract` takes out the part that fits a pattern. You need only one: `(\\d+)` means "one or more digits". The `r` in front tells Python to leave the backslash alone.\n\n`expand=False` gives you a Series. The result is still text, so `pd.to_numeric` comes after it.', `${getTimes}digits = times["minutes"].str.extract(r"(\\d+)", expand=False)
print(digits.tolist())
print(pd.to_numeric(digits).max())`, { files: times }),
    ask('`1 hour` became the number 1. What is the best way to deal with it?', [
      ['Handle the cells with "hour" on their own, before the rest', 'Right. A pattern takes the first digits and knows nothing about their meaning. `1 hour` means 60, and `30-40` would become 30. Look at the strange cells first, then decide about each kind.'],
      ['Leave it, since one value cannot change much', 'One minute instead of 60 is wrong, and next month there may be ten of them. Also, the smallest value of the report would be nonsense.'],
      ['Use `errors="coerce"`, then it becomes missing', '`coerce` cannot help here, because "1" is a perfectly good number. The unit was lost one step earlier.'] ]),
    write('Make a clean column `clean`, with whole minutes as numbers.\n\nFirst replace the text `1 hour` with `60` in the whole cell. Then take out the digits, and turn them into numbers. The last line prints the result.', { files: times, start: `${getTimes}
print(times["clean"].tolist())`, solution: `${getTimes}text = times["minutes"].replace({"1 hour": "60"})
digits = text.str.extract(r"(\\d+)", expand=False)
times["clean"] = pd.to_numeric(digits)
print(times["clean"].tolist())`, hint: '`replace` with a dictionary, `.str.extract(r"(\\d+)", expand=False)`, then `pd.to_numeric`.', done: 'Every answer is a number now. But one of them is 999, and nobody travels that long.', mistakes: [
      [/^(?![\s\S]*to_numeric|[\s\S]*astype)/, 'The digits are still text, with quotes around them. Use `pd.to_numeric`.', `${getTimes}text = times["minutes"].replace({"1 hour": "60"})
times["clean"] = text.str.extract(r"(\\d+)", expand=False)
print(times["clean"].tolist())`],
      [/^(?![\s\S]*60)/, 'The person with `1 hour` now travels 1 minute. Replace this text with `60` before you take out the digits.', `${getTimes}digits = times["minutes"].str.extract(r"(\\d+)", expand=False)
times["clean"] = pd.to_numeric(digits)
print(times["clean"].tolist())`] ] }),
    read('Values that cannot be true', '`where(mask)` keeps the values where the mask is True and makes all others missing. With `between` you set the limits of what is possible.\n\nThis catches codes such as 999, and typing mistakes such as 350 for 35. Count what you take out, and write the limits down.', `${pd}minutes = pd.Series([35, 40, 999, 15, 0])
possible = minutes.between(1, 240)

print("Impossible:", minutes[~possible].tolist())
print(minutes.where(possible).tolist())`),
    gap('Ratings go from 1 to 5. Make everything else missing.', `import pandas as pd
rating = pd.Series([4, 5, 0, 3, 55])
good = rating.___(rating.between(1, ___))
print(good.tolist())`, 'The 55 was probably a 5 that was typed twice. We cannot know, so it is missing.', [
      [['where', 'It keeps the values where the mask is True.'], ['mask', 'This method exists, and it does the opposite: it makes the values missing where the mask is True.'], ['filter', '`filter` chooses rows by their **names**, not by their values.']],
      [['5', '`between` includes both ends, so 5 is allowed.'], ['6', 'Then a 6 would pass, and the scale ends at 5.'], ['4', 'Then the best rating, 5, becomes missing.']] ]),
    read('Whole numbers with gaps', 'A gap turns whole numbers into decimals: 35 becomes `35.0`. The type `Int64`, with a capital I, is made for whole numbers **with** gaps. A missing value is then shown as `<NA>`.\n\nThe normal `int` cannot store a gap, and pandas stops with an error.', `${pd}minutes = pd.Series([35, None, 20])
print(minutes.tolist())
print(minutes.astype("Int64").tolist())
print(minutes.astype("Int64").sum())`),
    fix('This stops with an error, because one value is missing. Do not fill the gap. Choose a type that can hold it.', { start: `${pd}days = pd.Series([5, 3, None, 4])
days = days.astype(int)
print(days)`, solution: `${pd}days = pd.Series([5, 3, None, 4])
days = days.astype("Int64")
print(days)`, hint: 'The type has a capital letter, and it is written in quotes.', done: 'Whole numbers, and an honest gap. In a CSV file, this also saves you from `5.0`.', mistakes: [
      [/fillna|dropna/, 'The gap should stay, because we do not know the value. Use the type `"Int64"`.', `${pd}days = pd.Series([5, 3, None, 4])
days = days.fillna(0).astype(int)
print(days)`],
      [/["']int64["']/, '`int64` with a small i is the normal type, and it has no place for a gap. The capital I makes the difference.', `${pd}days = pd.Series([5, 3, None, 4])
days = days.astype("int64")
print(days)`] ] }) ] },

  { id: 'pandas-15', title: 'Dates in a column', summary: 'Formats, bad dates and days between', steps: [
    read('Say how the date is written', '`pd.to_datetime` turns text into dates. Give the `format`, with the same signs as in `strptime`: `%d` day, `%m` month, `%Y` year.\n\n`errors="coerce"` makes a date that does not exist missing. It is shown as `NaT`. So compare the gaps before and after, as with numbers.', `${getReplies}answered = pd.to_datetime(replies["answered"],
                          format="%d/%m/%Y", errors="coerce")
bad = answered.isna() & replies["answered"].notna()
print(answered.head(3))
print(replies.loc[bad, "answered"].tolist())`, { files: replies }),
    says('Nobody gave a format. What does this print?', `import pandas as pd
day = pd.to_datetime(pd.Series(["03/04/2026"]))
print(day.dt.strftime("%Y-%m-%d").tolist())`, [
      ["['2026-03-04']", 'Right. Without a format, pandas takes the month first, as in the United States. In most of the world, this text means 3 April. No error, only a wrong date. Always give the format.'],
      ["['2026-04-03']", 'That is how most countries read it. But without a format, pandas tries the month first.'],
      ['An error, because the date is not clear', 'pandas does not ask. It takes the month first and goes on.'] ]),
    fix('All answers came from 5 March to 12 April. But the program says that the first one came on `2026-05-03`, and it lost the good date `28/03/2026`. Fix the format. The output should be `2026-03-05` and `5`.', { files: replies, start: `${getReplies}answered = pd.to_datetime(replies["answered"],
                          format="%m/%d/%Y", errors="coerce")
print(answered.min().date())
print(answered.count())`, solution: `${getReplies}answered = pd.to_datetime(replies["answered"],
                          format="%d/%m/%Y", errors="coerce")
print(answered.min().date())
print(answered.count())`, hint: 'Look at `28/03/2026` in the file. Which part must be the day?', done: 'A value above 12 shows you which part is the day. Five good dates, one that does not exist, and one empty cell.', mistakes: [
      [/dayfirst/, 'With `errors="coerce"`, a clear `format` is safer than `dayfirst`. Write `format="%d/%m/%Y"`.', `${getReplies}answered = pd.to_datetime(replies["answered"],
                          format="%m/%d/%Y", dayfirst=True, errors="coerce")
print(answered.min().date())
print(answered.count())`],
      [/%y/, '`%y` reads a year with 2 digits. These have 4, so use `%Y`.', `${getReplies}answered = pd.to_datetime(replies["answered"],
                          format="%d/%m/%y", errors="coerce")
print(answered.count())`] ] }),
    read('Parts of a date', 'Behind `.dt` you find the parts of a date: `.dt.year`, `.dt.month`, `.dt.day`, and `.dt.day_name()` for the weekday.\n\n`.dt.strftime("%Y-%m")` writes the month as text, such as `2026-03`. That is a good form for reports, because it sorts correctly and keeps the years apart.\n\n`sort_index()` sorts by the names of the rows.', `${goodReplies}day = replies["answered"]
print(day.dt.month.tolist())
print(day.dt.day_name().head(3).tolist())
print(day.dt.strftime("%Y-%m").value_counts().sort_index())`, { files: replies }),
    write('On which **weekday** do people answer? Print how often each weekday appears in `answered`, with the names from A to Z.', { files: replies, start: `${goodReplies}
`, solution: `${goodReplies}weekday = replies["answered"].dt.day_name()
print(weekday.value_counts().sort_index())`, hint: '`dt.day_name()` gives the names, `value_counts()` counts them, and `sort_index()` brings the names in order.', done: 'With hundreds of answers, this tells you the best day to send an invitation.', mistakes: [
      [/day_name(?!\()/, '`day_name` is a method, so it needs brackets: `dt.day_name()`.', `${goodReplies}weekday = replies["answered"].dt.day_name
print(weekday.value_counts().sort_index())`],
      [/^(?![\s\S]*sort_index)/, 'The counts are right, but the order is not. Add `.sort_index()` at the end.', `${goodReplies}print(replies["answered"].dt.day_name().value_counts())`] ] }),
    read('Days between two dates', 'Take one date column from another, and you get lengths of time. `.dt.days` turns them into numbers.\n\nYou can compare a date column with a text such as `"2026-04-01"`. Use the form year, month, day here, so that nobody can misread it.\n\nA length of time that is negative shows a mistake in the data.', `${goodReplies}wait = (replies["answered"] - replies["invited"]).dt.days
print(wait.tolist())

late = replies["answered"] >= "2026-04-01"
print(replies.loc[late, "id"].tolist())`, { files: replies }),
    write('Add a column `days` with the days between invitation and answer. Print the **middle** value (`median()`), and on the next line the ids of people who needed more than 14 days, as a list.', { files: replies, start: `${goodReplies}
`, solution: `${goodReplies}replies["days"] = (replies["answered"] - replies["invited"]).dt.days
print(replies["days"].median())
print(replies.loc[replies["days"] > 14, "id"].tolist())`, hint: 'Answer minus invitation, in round brackets, then `.dt.days`.', done: 'Half of those who answered needed 9 days or less. A reminder after two weeks would reach the slow ones.', mistakes: [
      [/invited["']\]\s*-\s*replies\["answered/, 'The later date comes first. Otherwise all numbers are negative.', `${goodReplies}replies["days"] = (replies["invited"] - replies["answered"]).dt.days
print(replies["days"].median())
print(replies.loc[replies["days"] > 14, "id"].tolist())`],
      [/^(?![\s\S]*dt\.days)/, 'Without `.dt.days` you have lengths of time, not numbers, and they cannot be compared with 14.', `${goodReplies}replies["days"] = replies["answered"] - replies["invited"]
print(replies["days"].median())
print(replies.loc[replies["days"] > 14, "id"].tolist())`] ] }),
    read('Two ways of writing in one column', 'Sometimes a column mixes two forms. Do not let pandas guess. Read the column once for each format, with `errors="coerce"`. Each time, only the fitting dates come out.\n\n`first.fillna(second)` fills the gaps of the first Series with the values of the second one. Rows still go by name, so nothing gets mixed up.', `${pd}text = pd.Series(["2026-03-05", "09/03/2026", "soon"])
first = pd.to_datetime(text, format="%Y-%m-%d", errors="coerce")
second = pd.to_datetime(text, format="%d/%m/%Y", errors="coerce")
day = first.fillna(second)
print(day)`),
    gap('Read a column with the forms `5 Mar 2026` and `2026-03-09`.', `import pandas as pd
text = pd.Series(["5 Mar 2026", "2026-03-09"])
one = pd.to_datetime(text, format="%Y-%m-%d", errors="___")
two = pd.to_datetime(text, format="%d ___ %Y", errors="coerce")
print(one.___(two).dt.month.tolist())`, 'Two clear readings, and no guess.', [
      [['coerce', 'Dates in another form become missing, and the program goes on.'], ['raise', 'That is the default: pandas stops at the first date that does not fit.'], ['ignore', 'This setting existed in older versions. pandas 3 does not know it any more and stops with an error.']],
      [['%b', 'A short month name such as Mar.'], ['%m', 'That is the month as a number, so "Mar" does not fit and the date is lost.'], ['%B', 'That is the full name, such as March. "Mar" does not fit.']],
      [['fillna', 'It fills the gaps with the dates of the second reading.'], ['replace', '`replace` exchanges values that you name. Here you want to fill gaps.'], ['where', '`where` needs a mask of True and False, not dates.']] ]) ] },

  { id: 'pandas-16', title: 'Doubles and categories', summary: 'One row per person, words with an order', steps: [
    read('Who is there twice?', '`duplicated()` marks a row that is **completely** equal to an earlier one. `duplicated("id")` looks only at the id. The first one is not marked. With `keep=False`, all of them are marked, and that is the best way to look at them.\n\nLook before you delete. Why are they there twice?', `${getTwice}print(twice.duplicated().sum(), twice.duplicated("id").sum())
print(twice[twice.duplicated("id", keep=False)]
      .sort_values(["id", "answered"]))`, { files: twice }),
    ask('A table has only the columns `travel` and `minutes`, and no id. Two rows are equal: `bus, 35`. Should you delete one?', [
      ['No, they can be two different people', 'Right. Many people travel 35 minutes by bus. Without an id you cannot tell a double from a second person. `drop_duplicates()` would delete real answers.'],
      ['Yes, equal rows are always a mistake', 'Only if a row should be unique. Two people may well give the same answers.'],
      ['Yes, because the average becomes more exact', 'It becomes less exact: frequent answers would count only once.'] ]),
    read('Keep the right one', '`drop_duplicates("id")` keeps the **first** row of each id, whatever that is. With `keep="last"` it keeps the last.\n\n"Last" means last in the table, not latest in time. So sort by date first. Then the last row really is the newest answer.\n\nRows with **equal** dates may change places when pandas sorts. With `kind="stable"`, they keep the order they had.', `${getTwice}latest = (
    twice.sort_values("answered", kind="stable")
    .drop_duplicates("id", keep="last")
    .sort_values("id")
)
print(latest)`, { files: twice }),
    fix('Each person should count once, with the **newest** answer. The program keeps the last row in the file, and for person 102 that is an old answer from 1 March. Fix it. The ratings should be `[4, 4, 5, 2]`.', { files: twice, start: `${getTwice}latest = twice.drop_duplicates("id", keep="last")
print(latest.sort_values("id")["rating"].tolist())`, solution: `${getTwice}latest = (twice.sort_values("answered")
          .drop_duplicates("id", keep="last"))
print(latest.sort_values("id")["rating"].tolist())`, hint: 'What must happen before `drop_duplicates`?', done: 'The rating of person 102 went from 1 to 4, and no error would ever have told you.', mistakes: [
      [/keep\s*=\s*["']first["']/, 'After sorting from old to new, the first one is the oldest answer. Keep the last.', `${getTwice}latest = twice.sort_values("answered").drop_duplicates("id", keep="first")
print(latest.sort_values("id")["rating"].tolist())`],
      [/^(?![\s\S]*sort_values\(\s*(by\s*=\s*)?\[?\s*["'](answered|id["']\s*,\s*["']answered))/, 'The rows are still in the order of the file. Sort by `answered` before you drop anything.', `${getTwice}latest = twice.drop_duplicates("id")
print(latest.sort_values("id")["rating"].tolist())`] ] }),
    read('Words with an order', 'Sorted as text, `bad`, `fair`, `good` happens to work, but `low`, `medium`, `high` becomes high, low, medium.\n\nA **category** knows which values exist and in which order. Make the type once with `pd.CategoricalDtype`, and use it with `astype`. Then sorting and comparing follow your order.\n\nA value that is not in the list becomes missing. pandas 3 shows only a warning, and a later version will stop with an error.', `${pd}scale = pd.CategoricalDtype(["low", "medium", "high"], ordered=True)
noise = pd.Series(["high", "low", "medium", "low"]).astype(scale)

print(noise.sort_values().tolist())
print((noise >= "medium").tolist())
print(noise.value_counts(sort=False))`),
    says('One word has a typing mistake. What does this print?', `${words}scale = pd.CategoricalDtype(["bad", "fair", "good"], ordered=True)
print(answers["mood"].astype(scale).isna().sum())`, [
      ['1', 'Right. `godo` is not in the scale, so it became missing. Correct the words first, and count the gaps before and after.'],
      ['0', 'There is no gap in the list, but `astype` makes one: `godo` is not a value of this scale.'],
      ['An error, because of `godo`', 'A later version of pandas will do that. Version 3 makes the word missing and shows a warning, which many people overlook.'] ]),
    write('Correct `godo` to `good`. Then give `mood` the ordered type with `bad`, `fair` and `good`.\n\nPrint the ids sorted by mood, **best first**, and for equal moods by id. Print them as a list.', { start: words, solution: `${words}scale = pd.CategoricalDtype(["bad", "fair", "good"], ordered=True)
mood = answers["mood"].replace({"godo": "good"}).astype(scale)
answers["mood"] = mood
ordered = answers.sort_values(["mood", "id"], ascending=[False, True])
print(ordered["id"].tolist())`, hint: 'First `replace`, then `astype(scale)`. Sort by two columns with `ascending=[False, True]`.', done: 'The order is your decision now, and not that of the alphabet.', probe: { code: 'print(answers["mood"].isna().sum(), answers["mood"].max())', why: 'The ids are right, but the column `mood` in `answers` should have the ordered type, without gaps.' }, mistakes: [
      [/astype[\s\S]*replace\(/, 'After `astype`, the word `godo` is already gone. Correct it before.', `${words}scale = pd.CategoricalDtype(["bad", "fair", "good"], ordered=True)
answers["mood"] = answers["mood"].astype(scale)
answers["mood"] = answers["mood"].replace({"godo": "good"})
ordered = answers.sort_values(["mood", "id"], ascending=[False, True])
print(ordered["id"].tolist())`],
      [/^(?![\s\S]*ascending)/, 'Now the worst mood comes first. Use `ascending=[False, True]`.', `${words}scale = pd.CategoricalDtype(["bad", "fair", "good"], ordered=True)
answers["mood"] = answers["mood"].replace({"godo": "good"}).astype(scale)
print(answers.sort_values(["mood", "id"])["id"].tolist())`] ] }),
    read('From numbers to groups', '`pd.cut` puts numbers into groups. You give the borders and one label per group, so there is one label fewer than borders.\n\nThe **right** border belongs to a group: with `[0, 20, 40]`, the 20 is in the first one. `right=False` turns that around.\n\nA value outside the borders becomes missing. So make the last border large enough.', `${load}survey["length"] = pd.cut(survey["minutes"], [0, 20, 40, 240],
                          labels=["short", "medium", "long"])
print(survey[["minutes", "length"]].head(4))
print(survey["length"].value_counts(sort=False))`),
    write('The report needs age groups: `under 30`, `30 to 59` and `60 or more`. A person of exactly 30 belongs to the second group, and one of 60 to the third.\n\nAdd the column `group` with `pd.cut`, use the borders 0, 30, 60 and 120, and print the table.', { start: `${pd}people = pd.DataFrame({"age": [24, 30, 59, 60, 71]})
`, solution: `${pd}people = pd.DataFrame({"age": [24, 30, 59, 60, 71]})
people["group"] = pd.cut(people["age"], [0, 30, 60, 120], right=False,
                         labels=["under 30", "30 to 59", "60 or more"])
print(people)`, hint: 'Usually the right border belongs to the group. Here the **left** one should: `right=False`.', done: 'You tested both borders, 30 and 60. That is where mistakes like to hide.', mistakes: [
      [/^(?![\s\S]*right\s*=\s*False)/, 'The person of 30 is in `under 30`, and the one of 60 in `30 to 59`. Add `right=False`, so the left border belongs to the group.', `${pd}people = pd.DataFrame({"age": [24, 30, 59, 60, 71]})
people["group"] = pd.cut(people["age"], [0, 30, 60, 120],
                         labels=["under 30", "30 to 59", "60 or more"])
print(people)`],
      [/^(?![\s\S]*labels)/, 'pandas shows the borders as names. Give your own words with `labels=[...]`.', `${pd}people = pd.DataFrame({"age": [24, 30, 59, 60, 71]})
people["group"] = pd.cut(people["age"], [0, 30, 60, 120], right=False)
print(people)`] ] }) ] },
] }
