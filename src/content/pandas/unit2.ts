import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load } from './data.ts'

export const unit2: Unit = { title: 'Choose what you need', lessons: [
  { id: 'pandas-5', title: 'Pick columns and rows', summary: 'By name with loc, by position with iloc', steps: [
    read('One pair of brackets, or two', '`survey["minutes"]` gives one column, a Series.\n\n`survey[["id", "minutes"]]` gives a smaller **table**. The inner brackets are a normal Python list of names, and the outer ones do the choosing. The columns come in the order of your list.', `${load}small = survey[["travel", "id", "minutes"]]
print(small.head(3))
print(type(survey["minutes"]).__name__, type(small).__name__)`),
    ask('Which line gives a table with the two columns `id` and `rating`?', [
      ['`survey[["id", "rating"]]`', 'Right. The outer brackets choose, the inner ones are the list.'],
      ['`survey["id", "rating"]`', 'pandas looks for **one** column with the name `("id", "rating")` and stops with a KeyError.'],
      ['`survey["id"]["rating"]`', 'This takes the column `id` first, and then looks for a **row** called rating in it. There is none, so it is a KeyError.'] ]),
    read('Rows and columns together', '`loc[rows, columns]` chooses by **name**. `iloc[rows, columns]` chooses by **position**, counted from 0.\n\nOne difference surprises everybody. A slice in `loc` includes its end, because it is a name. A slice in `iloc` stops before its end, as in a Python list.\n\nA single `:` means "all".', `${load}print(survey.loc[0:2, ["id", "travel"]])
print(survey.iloc[0:2, [0, 2]])
print(survey.loc[4, "minutes"], survey.iloc[4, 3])`),
    says('What does this print?', `${load}print(len(survey.loc[2:5]), len(survey.iloc[2:5]))`, [
      ['4 3', 'Right. `loc` gives the rows called 2, 3, 4 **and** 5. `iloc` stops before position 5.'],
      ['3 3', 'That would be true if `loc` worked like a Python list. But 5 is a name here, and it is included.'],
      ['3 4', 'It is the other way round. `loc` includes the end.'] ]),
    write('The rows are named after the persons now. Print two lines: the `minutes` of person 104, and the way person 109 travels. Use `loc`.', { start: `${load}people = survey.set_index("id")
`, solution: `${load}people = survey.set_index("id")
print(people.loc[104, "minutes"])
print(people.loc[109, "travel"])`, hint: '`loc` takes the row name first, then the column name.', done: 'A person, a question, an answer. With `loc` the code says exactly what you mean.', must: [{ has: /\.loc\b|\.at\b/, why: 'The answers are right. Now find them with `loc`, so it works for every person.' }], mistakes: [
      [/loc\[\s*["']\w+["']\s*,/, 'The order is rows first, then columns: `people.loc[104, "minutes"]`.', `${load}people = survey.set_index("id")
print(people.loc["minutes", 104])`],
      [/iloc/, '`iloc` counts positions. 104 is a name, so use `loc`.', `${load}people = survey.set_index("id")
print(people.iloc[104, 2])`],
      [/survey\.loc/, 'In `survey`, the rows are still called 0 to 14. Use `people`, where they are called 101 to 115.', `${load}people = survey.set_index("id")
print(survey.loc[104, "minutes"])`] ] }),
    read('Rows keep their names', 'When you take a part of a table, the rows keep their old names. The last three rows are called 12, 13 and 14, not 0, 1 and 2.\n\nSo `loc[0]` finds nothing there. `iloc[0]` always means the first row that you see.\n\n`reset_index(drop=True)` gives new names from 0. `drop=True` throws the old names away.', `${load}last = survey.tail(3)
print(last[["id", "travel"]])
print(last.iloc[0]["id"])
print(last.reset_index(drop=True)[["id", "travel"]])`),
    fix('This should print the id of the **first** person in `last`, which is 113. It stops with a KeyError. Fix the last line.', { start: `${load}last = survey.tail(3)
print(last.loc[0, "id"])`, solution: `${load}last = survey.tail(3)
print(last["id"].iloc[0])`, hint: 'You want a position, not a name.', done: 'After every filter and every sort, the names and the positions differ. Ask yourself which one you mean.', must: [{ has: /iloc|reset_index|\.iat/, why: 'It prints 113, but only because you know its name. Use `iloc`, so it works for any part of the table.' }], mistakes: [
      [/iloc\[\s*0\s*,\s*["']/, '`iloc` takes only positions, for the column too. Pick the column first: `last["id"].iloc[0]`.', `${load}last = survey.tail(3)
print(last.iloc[0, "id"])`],
      [/\.loc\[\s*0/, 'No row is called 0 here. The first row is called 12. Use `iloc` for the position.', `${load}last = survey.tail(3)
print(last["id"].loc[0])`] ] }),
    write('Dario needs a small table for a slide: the rows at the positions 5 to 8, with only the columns `id`, `travel` and `minutes`. Position 8 is included. Print it.', { start: load, solution: `${load}print(survey.iloc[5:9][["id", "travel", "minutes"]])`, hint: 'You can do it in two steps: first the rows with `iloc`, then the columns with a list of names.', done: 'Four rows and three columns. Only what the slide needs.', mistakes: [
      [/iloc\[\s*5\s*:\s*8\b/, '`iloc` stops before the end, so this gives 5, 6 and 7. To include 8, write `5:9`.', `${load}print(survey.iloc[5:8][["id", "travel", "minutes"]])`],
      [/\[\s*["']id["']\s*,\s*["']travel["']\s*,\s*["']minutes["']\s*\](?!\s*\])/, 'Several columns need a list inside the brackets, so there are two pairs: `[["id", "travel", "minutes"]]`.', `${load}print(survey.iloc[5:9]["id", "travel", "minutes"])`] ] }) ] },

  { id: 'pandas-6', title: 'Filter rows', summary: 'A True or False for each row', steps: [
    read('Ask every row', 'A comparison with a column gives a Series of True and False, one for each row. This is called a **mask**. Put it into square brackets, and the table keeps the rows with True.\n\nThe sum of a mask is a count, and its mean is a share: True counts as 1, False as 0.', `${load}long = survey["minutes"] > 40

print(survey[long][["id", "travel", "minutes"]])
print(long.sum(), "of", len(survey))`),
    gap('Keep only the people who come by bike.', `${load}bikes = survey[survey["travel"] ___ "bike"]
print(___(bikes), "people")`, 'The mask picks the rows, and `len` counts them.', [
      [['==', 'Two signs compare.'], ['=', 'One sign stores a value. Inside brackets, Python stops with a SyntaxError.'], ['is', '`is` asks whether both are the same object. A column and a text never are, so the answer is a single False, and pandas looks for a column with that name.']],
      [['len', 'The number of rows.'], ['sum', '`sum` would try to add things up. To count the rows of a table, use `len`.'], ['count', 'Python has no function called count. pandas has a method with this name, and it counts for each column.']] ]),
    write('How satisfied are the people who come by bus? Print how many there are, and on the next line their average `rating`, rounded to 1 decimal.', { start: load, solution: `${load}bus = survey[survey["travel"] == "bus"]
print(len(bus))
print(round(bus["rating"].mean(), 1))`, hint: 'Make a smaller table called `bus` first. Then you can ask it several questions.', done: '1.8 on a scale from 1 to 5. The travel office has some work to do.', must: [{ has: /==/, why: 'The numbers are right. Let a mask find the rows.' }], mistakes: [
      [/round\(\s*survey\["rating"\]\.mean/, 'This is the average of everybody. Take the rating from the filtered table.', `${load}bus = survey[survey["travel"] == "bus"]
print(len(bus))
print(round(survey["rating"].mean(), 1))`],
      [/["']Bus["']/, 'In the file it is `bus`, with a small b. pandas compares letter by letter.', `${load}bus = survey[survey["travel"] == "Bus"]
print(len(bus))
print(round(bus["rating"].mean(), 1))`] ] }),
    read('Two questions at once', 'To combine masks, use `&` for "and", `|` for "or", and `~` for "not". The words `and`, `or` and `not` do not work here: they want a single True or False, and a mask has many.\n\nPut **round brackets** around each comparison. Without them, Python reads the `&` first.', `${load}slow_bus = survey[(survey["travel"] == "bus")
                  & (survey["minutes"] > 40)]
print(slow_bus["id"].tolist())

no_car = survey[~(survey["travel"] == "car")]
print(len(no_car))`),
    fix('This should print the ids of people from Riverside who need more than 40 minutes: `[104, 115]`. It stops with an error. Fix the filter.', { start: `${load}far = survey[survey["district"] == "Riverside" and survey["minutes"] > 40]
print(far["id"].tolist())`, solution: `${load}far = survey[(survey["district"] == "Riverside")
             & (survey["minutes"] > 40)]
print(far["id"].tolist())`, hint: 'Two things must change: the word `and`, and the brackets.', done: 'The brackets are needed because Python does `&` before `==` and `>`.', must: [{ has: /&|\.query|\]\s*\[/, why: 'The ids are right. Now find them with a filter that uses both conditions.' }], mistakes: [
      [/\band\b/, '`and` wants one True or False, and here there is one for each row. Use `&`.', `${load}far = survey[(survey["district"] == "Riverside") and (survey["minutes"] > 40)]
print(far["id"].tolist())`],
      [/&/, 'Without round brackets, Python does `&` first and tries to combine a text with a column. Put brackets around both comparisons.', `${load}far = survey[survey["district"] == "Riverside" & survey["minutes"] > 40]
print(far["id"].tolist())`] ] }),
    says('Person 110 gave no rating. What does this print?', `${load}not_four = survey["rating"] != 4
known = survey["rating"].notna()
print(not_four.sum(), (not_four & known).sum())`, [
      ['10 9', 'Right. A missing value is not equal to 4, so `!=` gives True and person 110 slips in. Every other comparison with a missing value is False. `notna()` says what you mean.'],
      ['9 9', 'It looks that way, but `NaN != 4` is True. So the first number also counts the person without a rating.'],
      ['10 10', 'The second mask also asks for a rating that is there. Person 110 has none, so there is one row less.'] ]),
    read('Filter and pick in one step', '`loc` takes a mask for the rows and names for the columns. This is the usual way at work, because one line says it all. In the next unit you will use the same form to **change** values.', `${load}low = survey["rating"] <= 2
print(survey.loc[low, ["id", "travel", "rating"]])
print(survey.loc[low, "minutes"].mean())`),
    write('Who could change to the bike? Find people who come by **car** and need **less than 30** minutes. Print a table with the columns `id`, `district` and `minutes`.', { start: load, solution: `${load}could = (survey["travel"] == "car") & (survey["minutes"] < 30)
print(survey.loc[could, ["id", "district", "minutes"]])`, hint: 'Give the mask a name first. Then use `survey.loc[mask, [columns]]`.', done: 'Two people from Northgate. A mask with a good name reads like a sentence.', mistakes: [
      [/<=\s*30/, '"Less than 30" does not include 30. Use `<`.', `${load}could = (survey["travel"] == "car") & (survey["minutes"] <= 30)
print(survey.loc[could, ["id", "district", "minutes"]])`],
      [/\|/, '`|` means "or", so this also finds everybody with a short journey. Both must be true: use `&`.', `${load}could = (survey["travel"] == "car") | (survey["minutes"] < 30)
print(survey.loc[could, ["id", "district", "minutes"]])`],
      [/^(?![\s\S]*\[\s*["']id["'])/, 'The rows may be right. Now choose the three columns with a list: `["id", "district", "minutes"]`.', `${load}could = (survey["travel"] == "car") & (survey["minutes"] < 30)
print(survey[could])`] ] }) ] },

  { id: 'pandas-7', title: 'Shorter filters', summary: 'isin, between and query', steps: [
    read('One of these, or in this range', '`isin([...])` is True when the value is in the list. It replaces a long chain of `==` and `|`.\n\n`between(20, 30)` is True from 20 to 30, and **both ends are included**. For other limits, add `inclusive="left"`, `"right"` or `"neither"`.\n\nBoth give False for a missing value.', `${load}public = survey["travel"].isin(["bus", "train"])
print(survey.loc[public, "id"].tolist())

middle = survey["minutes"].between(20, 30)
print(survey.loc[middle, "minutes"].tolist())`),
    fix('This should count everybody who comes by bus or by train. Python cannot combine the two words with `|`. Fix it, so it prints `7`.', { start: `${load}public = survey["travel"] == "bus" | "train"
print(public.sum())`, solution: `${load}public = survey["travel"].isin(["bus", "train"])
print(public.sum())`, hint: 'Give `isin` a list with both words.', done: 'With three or ten ways to travel, the line stays as short as it is now.', mistakes: [
      [/isin\(\s*["']/, '`isin` needs a list, with square brackets: `isin(["bus", "train"])`.', `${load}public = survey["travel"].isin("bus", "train")
print(public.sum())`],
      [/==\s*\(?\s*["']bus["']\s*(\||or)\s*["']train["']/, 'You cannot say "equal to this or that" in one comparison. Use `isin`, or write two full comparisons in brackets.', `${load}public = survey["travel"] == ("bus" or "train")
print(public.sum())`] ] }),
    says('Both filters use the same limits. What does this print?', `import pandas as pd
minutes = pd.Series([15, 20, 25, 40, 55])
print(minutes.between(20, 40).sum(),
      minutes.between(20, 40, inclusive="left").sum())`, [
      ['3 2', 'Right. Usually both ends count: 20, 25 and 40. With `"left"`, only the lower end is included.'],
      ['1 1', '`between` includes both ends unless you change it. So 20 and 40 are inside.'],
      ['3 3', 'With `inclusive="left"`, the upper end 40 is left out.'] ]),
    write('Print the ids of all people who do **not** live in Riverside or Northgate and who need from 30 to 45 minutes, both included. Print them as a list.', { start: load, solution: `${load}outside = ~survey["district"].isin(["Riverside", "Northgate"])
medium = survey["minutes"].between(30, 45)
print(survey.loc[outside & medium, "id"].tolist())`, hint: '`~` in front of a mask turns it around. Make two masks with good names and combine them with `&`.', done: 'Three people, and each condition can be read on its own.', mistakes: [
      [/\bnot\s+survey/, '`not` works for one value only. For a whole mask, write `~` in front of it.', `${load}outside = not survey["district"].isin(["Riverside", "Northgate"])
medium = survey["minutes"].between(30, 45)
print(survey.loc[outside & medium, "id"].tolist())`],
      [/^(?![\s\S]*(~|!=|Hillcrest))/, 'These are the people from Riverside and Northgate. Turn the mask around with `~`.', `${load}outside = survey["district"].isin(["Riverside", "Northgate"])
medium = survey["minutes"].between(30, 45)
print(survey.loc[outside & medium, "id"].tolist())`] ] }),
    read('A filter as a sentence', '`query` takes the whole condition as one text. Column names stand there without quotes, and words need quotes. Here `and`, `or`, `not` and `in` work, and you need no extra brackets.\n\nA variable of your program gets an `@` in front.\n\nBoth ways give the same rows. Many people like `query` for long conditions.', `${load}limit = 40
slow = survey.query("travel == 'bus' and minutes > @limit")
print(slow["id"].tolist())

both = survey.query("district in ['Eastmoor', 'Hillcrest']")
print(len(both))`),
    gap('Find people from a chosen district who come at least 4 days a week.', `${load}home = "Northgate"
often = survey.query("district == ___ ___ days >= 4")
print(often["id"].tolist())`, 'Four people. Change `home`, and the same line answers for another district.', [
      [['@home', 'The `@` says: this is a variable of the program, not a column.'], ['home', 'Without the `@`, pandas looks for a column called home and stops with an error.'], ["'home'", 'With quotes, it looks for a district that is called home. No row fits.']],
      [['and', 'Inside `query`, the normal words work.'], ['or', 'Then also people from other districts are found, if they come often enough.'], [',', 'A comma does not combine conditions. Write `and`.']] ]),
    write('Use `query` to find everybody with a `rating` of 4 or more who does not come by car. Print the resulting columns `id`, `travel` and `rating`.', { start: load, solution: `${load}happy = survey.query("rating >= 4 and travel != 'car'")
print(happy[["id", "travel", "rating"]])`, hint: 'The condition is one text. Use double quotes outside and single quotes for the word inside.', done: 'All of them walk, ride a bike or take the train. Nobody in this list comes by bus.', must: [{ has: /\.query\s*\(/, why: 'The table is right. Now try the same with `query`.' }], mistakes: [
      [/travel\s*(!=|==)\s*car\b/, 'Without quotes, pandas takes `car` for a column. Write `\'car\'`.', `${load}happy = survey.query("rating >= 4 and travel != car")
print(happy[["id", "travel", "rating"]])`],
      [/rating\s*>\s*4/, '"4 or more" includes 4. Use `>=`.', `${load}happy = survey.query("rating > 4 and travel != 'car'")
print(happy[["id", "travel", "rating"]])`] ] }),
    ask('A column is called `days per week`, with spaces. How do you use it in `query`?', [
      ['With backticks around the name', 'Right. A backtick is the small slanted mark, not a normal quote. It marks a name with spaces. Most people rename such columns first, and you will learn that soon.'],
      ['With normal quotes around the name', 'Quotes make it a text, so pandas would compare a text with the number 4 and stop.'],
      ['Without any marks', 'Then pandas sees three words in a row and stops with a SyntaxError.'] ]) ] },

  { id: 'pandas-8', title: 'Sort and rank', summary: 'Order, top lists and ties', steps: [
    read('Sort a table', '`sort_values` sorts by one column or by several. With `ascending=False` the largest comes first. For several columns, give a list of True and False.\n\nMissing values always go to the end, in both directions.\n\nLike almost everything in pandas, it gives you a **new** table. The old one stays as it was.', `${load}by_time = survey.sort_values("minutes", ascending=False)
print(by_time[["id", "minutes"]].head(3))
print(by_time[["id", "minutes"]].tail(2))

both = survey.sort_values(["travel", "minutes"],
                          ascending=[True, False])
print(both[["travel", "minutes"]].head(4))`),
    fix('The table should be printed with the shortest journey first, but the order has not changed. Fix the program.', { start: `${load}short = survey[["id", "minutes"]].head(5)
short.sort_values("minutes")
print(short)`, solution: `${load}short = survey[["id", "minutes"]].head(5)
short = short.sort_values("minutes")
print(short)`, hint: 'The sorted table was made, but nobody kept it.', done: 'No error, and no change either. If a pandas line seems to do nothing, look for a missing `short = ...` in front.', mistakes: [
      [/ascending\s*=\s*False/, 'The shortest should come first. That is the normal order, without `ascending=False`.', `${load}short = survey[["id", "minutes"]].head(5)
short = short.sort_values("minutes", ascending=False)
print(short)`],
      [/^\s*short\.sort_values\([^)]*\)\s*$/m, 'The result of this line is thrown away. Write `short = short.sort_values("minutes")`.', `${load}short = survey[["id", "minutes"]].head(5)
short.sort_values(by="minutes")
print(short)`] ] }),
    write('Print the columns `district`, `rating` and `id`, sorted by district from A to Z. Inside a district, the best rating comes first, and equal ratings go by `id`, smallest first.', { start: load, solution: `${load}ordered = survey.sort_values(["district", "rating", "id"],
                             ascending=[True, False, True])
print(ordered[["district", "rating", "id"]])`, hint: 'Three columns in the first list, and three values in `ascending`.', done: 'A full rule for ties means that the list looks the same every time.', mistakes: [
      [/ascending\s*=\s*False/, 'A single `False` turns all columns around, the districts too. Give a list: `ascending=[True, False, True]`.', `${load}ordered = survey.sort_values(["district", "rating", "id"], ascending=False)
print(ordered[["district", "rating", "id"]])`],
      [/^(?![\s\S]*ascending)/, 'Now the worst rating comes first. Use `ascending` with one value for each column.', `${load}ordered = survey.sort_values(["district", "rating", "id"])
print(ordered[["district", "rating", "id"]])`] ] }),
    read('Top lists and ties', '`nlargest(3, "minutes")` gives the three rows with the largest values, and `nsmallest` the smallest.\n\nBut what if the third and the fourth are equal? Then the first one in the table wins, by pure chance. `keep="all"` shows every row that is as good as the last place. That is the fair way.', `${load}few = survey[["id", "travel", "rating"]]
print(few.nlargest(3, "rating"))
print(len(few.nlargest(3, "rating", keep="all")))`),
    ask('You publish "the 3 happiest people" from this table. Why is that a bad idea?', [
      ['Several people share the third place', 'Right. Two people gave a 5, and five gave a 4. Which of the five is shown depends only on the order in the file. Show all seven, or say how many there are.'],
      ['`nlargest` leaves out the missing rating', 'It does, and that is right. Nobody knows how happy that person is.'],
      ['`nlargest` works only with whole numbers', 'It works with every number column.'] ]),
    read('Give a place to each row', '`rank` gives a number to each value instead of moving the rows. `ascending=False` gives place 1 to the largest.\n\nThe `method` decides about ties. `"min"`: both are 1st, and the next one is 3rd, as in sports. `"dense"`: both are 1st, and the next one is 2nd. Without a method, equal values share the average, such as 1.5.', `import pandas as pd

votes = pd.DataFrame({"district": ["Riverside", "Northgate", "Hillcrest"],
                      "votes": [40, 40, 25]})
for method in ["average", "min", "dense"]:
    votes[method] = votes["votes"].rank(method=method, ascending=False)
print(votes)`),
    says('Which places do these districts get?', `import pandas as pd
votes = pd.Series([12, 30, 30, 18])
print(votes.rank(method="min", ascending=False).tolist())`, [
      ['[4.0, 1.0, 1.0, 3.0]', 'Right. Two first places, so nobody is second.'],
      ['[3.0, 1.0, 1.0, 2.0]', 'That is what `method="dense"` gives. `"min"` leaves a gap after a tie.'],
      ['[1.0, 3.0, 3.0, 2.0]', 'With `ascending=False`, the largest value gets place 1.'],
      ['[4.0, 1.5, 1.5, 3.0]', 'That is the average of place 1 and 2, which you get without a method.'] ]),
    order('Print the three longest bus journeys, the longest first.', 'Read, filter, sort, cut, print. Every step works with the table from the step before.', [
      ['import pandas as pd', 'pandas comes first.'],
      ['survey = pd.read_csv("survey.csv")', 'Then the file.'],
      ['bus = survey[survey["travel"] == "bus"]', 'Keep the bus rows before you sort.'],
      ['bus = bus.sort_values("minutes", ascending=False)', 'The longest first. This must happen before you cut.'],
      ['bus = bus.head(3)', 'If you cut before you sort, you get the first three of the file.'],
      ['print(bus[["id", "minutes"]])', 'Print at the end.'] ]),
    write('Add a column `place` to `votes`, with 1 for the most votes, equal places for ties and **no gap** after a tie. Make the places whole numbers with `.astype(int)`.\n\nThen print the table, sorted by `place` and then by `district`.', { start: `import pandas as pd

votes = pd.DataFrame({
    "district": ["Riverside", "Hillcrest", "Eastmoor", "Northgate"],
    "votes": [25, 40, 25, 31]})
`, solution: `import pandas as pd

votes = pd.DataFrame({
    "district": ["Riverside", "Hillcrest", "Eastmoor", "Northgate"],
    "votes": [25, 40, 25, 31]})
place = votes["votes"].rank(method="dense", ascending=False)
votes["place"] = place.astype(int)
print(votes.sort_values(["place", "district"]))`, hint: 'No gap after a tie is `method="dense"`. The sorting comes last.', done: 'Riverside and Eastmoor share the third place, and the sorting puts them in a clear order.', mistakes: [
      [/^(?![\s\S]*ascending\s*=\s*False)/, 'Now the fewest votes get place 1. Add `ascending=False` to `rank`.', `import pandas as pd

votes = pd.DataFrame({
    "district": ["Riverside", "Hillcrest", "Eastmoor", "Northgate"],
    "votes": [25, 40, 25, 31]})
votes["place"] = votes["votes"].rank(method="dense").astype(int)
print(votes.sort_values(["place", "district"]))`],
      [/rank\(\s*ascending\s*=\s*False\s*\)/, 'Without a method, a tie gets the average, 3.5, and `astype(int)` cuts it to 3. Here that looks right by luck, but always name the method.', `import pandas as pd

votes = pd.DataFrame({
    "district": ["Riverside", "Hillcrest", "Eastmoor", "Northgate"],
    "votes": [25, 40, 25, 31]})
votes["place"] = votes["votes"].rank(ascending=False)
print(votes.sort_values(["place", "district"]))`] ] }) ] },
] }
