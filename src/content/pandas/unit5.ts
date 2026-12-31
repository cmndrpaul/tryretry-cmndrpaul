import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, pd } from './data.ts'

const unknownHome = { 'homes.csv': `id,district,minutes
731,Riverside,35
732,,55
733,Hillcrest,20
734,Riverside,45
735,,65
736,Hillcrest,30
` }
const districts = { 'districts.csv': `district,people,lines
Eastmoor,18400,2
Northgate,12800,3
Oldtown,6100,4
Riverside,21500,5
` }
const both = `${load}districts = pd.read_csv("districts.csv")\n`
const messy = { 'districts.csv': `area,people
EASTMOOR,18400
Hillcrest ,9700
NORTHGATE,12800
Riverside ,21500
` }
const offices = { 'offices.csv': `district,office
Eastmoor,Moor Lane
Hillcrest,Hill Street
Northgate,North Square
Riverside,Mill Road
Riverside,Station Yard
` }
const withOffices = `${load}offices = pd.read_csv("offices.csv")\n`
const waves = { 'march.csv': 'id,travel,minutes\n101,bus,35\n102,car,20\n103,bike,15\n', 'april.csv': 'id,travel,mins\n101,bus,30\n104,train,45\n' }
const getWaves = `${pd}march = pd.read_csv("march.csv")\napril = pd.read_csv("april.csv")\n`
const wide = { 'wide.csv': `district,2024,2025,2026
Riverside,41,40,36
Northgate,25,23,25
Hillcrest,28,30,31
` }
const wishes = { 'wishes.csv': `id,wishes
101,safety;price
102,parking
103,safety;bike lanes;price
104,
105,price
` }
const getWishes = `${pd}wishes = pd.read_csv("wishes.csv")\n`

export const unit5: Unit = { title: 'Group, join, reshape', lessons: [
  { id: 'pandas-17', title: 'Groups', summary: 'One line for each group, with groupby', steps: [
    read('Split, calculate, put together', 'You grouped with a `defaultdict` before. In pandas, `groupby` does it: it splits the rows by the values of a column, calculates once for each group, and puts the answers into one Series.\n\nThe names of the groups become the index, sorted from A to Z.\n\nRead the line aloud: group by travel, take the minutes, work out the mean.', `${load}print(survey.groupby("travel")["minutes"].mean())`),
    gap('Print the best rating in each district.', `${load}print(survey.___("district")["rating"].___())`, 'Group, choose a column, calculate. Always in this order.', [
      [['groupby', 'It makes one group for each district.'], ['group', 'The method has a longer name: `groupby`.'], ['sort_values', 'Sorting brings equal districts together, but it makes no groups.']],
      [['max', 'The largest value of each group.'], ['nlargest', 'That gives the 5 largest of each group. For the single best one, use `max`.'], ['count', 'That counts the ratings of each group.']] ]),
    read('Several answers with good names', '`agg` calculates several things at once. On the left you write the name of the new column, on the right the old column and what to do with it.\n\n`"size"` counts all rows of the group. `"count"` counts only the values that are there.\n\nAlways put the number of people next to an average. The average of one person says little about a district.', `${load}report = survey.groupby("travel").agg(
    people=("id", "size"),
    rated=("rating", "count"),
    minutes=("minutes", "mean"),
)
print(report.round(1))`),
    write('Make a table `report` with one row per district and the columns `people` (all rows), `longest` (the longest journey) and `rating` (the average).\n\nThe last line prints it.', { start: `${load}
print(report.round(2))`, solution: `${load}report = survey.groupby("district").agg(
    people=("id", "size"),
    longest=("minutes", "max"),
    rating=("rating", "mean"),
)
print(report.round(2))`, hint: 'Each line looks like `people=("id", "size"),`.', done: 'Riverside has the most answers and the lowest rating.', mistakes: [
      [/people\s*=\s*\(\s*["']rating["']\s*,\s*["']count/, 'This leaves out the person from Northgate who gave no rating. Count all rows with `"size"`.', `${load}report = survey.groupby("district").agg(
    people=("rating", "count"),
    longest=("minutes", "max"),
    rating=("rating", "mean"),
)
print(report.round(2))`],
      [/["'](people|longest)["']\s*=/, 'The new names have no quotes here: `people=("id", "size")`.', `${load}report = survey.groupby("district").agg("people"=("id", "size"))
print(report.round(2))`] ] }),
    says('One person gave no rating. What does this print?', `import pandas as pd
survey = pd.DataFrame({"travel": ["car", "car", "bus"],
                       "rating": [4, None, 2]})
groups = survey.groupby("travel")["rating"]
print(groups.size().tolist(), groups.count().tolist())`, [
      ['[1, 2] [1, 1]', 'Right. Bus comes first, because groups are sorted. There are two people with a car, and one of them gave a rating.'],
      ['[2, 1] [1, 1]', 'The counts are right, but groups are sorted from A to Z, so bus comes before car.'],
      ['[1, 2] [1, 2]', '`count` leaves out the missing rating, so the car group has only 1.'] ]),
    fix('Six people answered, but the groups hold only four. Rows without a district are left out, and pandas says nothing. Show them as a group of their own, called `NaN`, so the last line prints `6`.', { files: unknownHome, start: `${pd}homes = pd.read_csv("homes.csv")
report = homes.groupby("district").agg(people=("id", "size"))
print(report)
print(report["people"].sum())`, solution: `${pd}homes = pd.read_csv("homes.csv")
report = homes.groupby("district", dropna=False).agg(people=("id", "size"))
print(report)
print(report["people"].sum())`, hint: '`groupby` has the same setting as `value_counts`.', done: 'The two people without a district had the longest journeys of all. Leaving them out would have made the city look better.', mistakes: [
      [/fillna\(/, 'Filling works too, but the task asks for the group `NaN`. Use the setting `dropna=False` in `groupby`.', `${pd}homes = pd.read_csv("homes.csv")
homes["district"] = homes["district"].fillna("unknown")
report = homes.groupby("district").agg(people=("id", "size"))
print(report)
print(report["people"].sum())`],
      [/agg\([\s\S]*dropna/, 'The setting belongs to `groupby`, not to `agg`.', `${pd}homes = pd.read_csv("homes.csv")
report = homes.groupby("district").agg(people=("id", "size"), dropna=False)
print(report)`] ] }),
    read('Groups of groups, and a normal table', 'Give `groupby` a list, and you get one row for each combination that exists.\n\nThe names of the groups stand in the index. To work on with them as columns, call `reset_index()` at the end. Then you can sort and filter as usual.', `${load}report = (
    survey.groupby(["district", "travel"])
    .agg(people=("id", "size"), minutes=("minutes", "mean"))
    .reset_index()
    .sort_values(["people", "minutes"], ascending=False)
)
print(report.head(4))`),
    write('Which ways to travel can the city judge? Make one row per `travel` with `people` (all rows) and `rating` (the average). Keep only groups with **at least 3** people, and sort by rating, best first.\n\nRound to 1 decimal and print the table. `travel` should be a normal column.', { start: load, solution: `${load}report = (
    survey.groupby("travel")
    .agg(people=("id", "size"), rating=("rating", "mean"))
    .reset_index()
)
report = report[report["people"] >= 3]
print(report.sort_values("rating", ascending=False).round(1))`, hint: 'First `groupby` and `agg`, then `reset_index()`. After that it is a normal table, and you filter it with a mask.', done: 'Walking has a 5.0, but from one person only. Three is still a small number. In a real report, you would ask for many more.', mistakes: [
      [/^(?![\s\S]*reset_index|[\s\S]*as_index)/, '`travel` is still the index, not a column. Call `reset_index()` after `agg`.', `${load}report = survey.groupby("travel").agg(people=("id", "size"), rating=("rating", "mean"))
report = report[report["people"] >= 3]
print(report.sort_values("rating", ascending=False).round(1))`],
      [/people["']\]\s*>\s*3/, '"At least 3" includes 3. Use `>=`.', `${load}report = (
    survey.groupby("travel")
    .agg(people=("id", "size"), rating=("rating", "mean"))
    .reset_index()
)
report = report[report["people"] > 3]
print(report.sort_values("rating", ascending=False).round(1))`],
      [/^(?![\s\S]*>=\s*3)/, 'Small groups are still in the table. Keep the rows where `people` is 3 or more.', `${load}report = (
    survey.groupby("travel")
    .agg(people=("id", "size"), rating=("rating", "mean"))
    .reset_index()
)
print(report.sort_values("rating", ascending=False).round(1))`] ] }) ] },

  { id: 'pandas-18', title: 'Compare with the group', summary: 'transform keeps every row', steps: [
    read('Every row gets the answer of its group', 'Is 50 minutes long? That depends on the district. To compare each person with the group, you need the average of the group **in every row**.\n\n`transform("mean")` calculates like `agg`, but gives the answer back to each row. The result is as long as the table, and in the same order.', `${load}groups = survey.groupby("district")["minutes"]
survey["usual"] = groups.transform("mean").round(1)
survey["more"] = survey["minutes"] - survey["usual"]
print(survey[["district", "minutes", "usual", "more"]].head(5))`),
    says('The table has 15 rows and 4 districts. What does this print?', `${load}groups = survey.groupby("district")["days"]
print(len(groups.sum()), len(groups.transform("sum")))`, [
      ['4 15', 'Right. `sum` gives one line per group, `transform` one value per row.'],
      ['4 4', '`transform` never makes the table shorter. It gives the sum of the group to each of the 15 rows.'],
      ['15 15', '`sum` puts each group into one value, so there are 4.'] ]),
    fix('The column `usual` is empty. `mean()` gives a short Series with the names of the districts, and the rows of the table are called 0 to 14. No name fits.\n\nFix the line, so that each row gets the average of its district.', { start: `${load}survey["usual"] = survey.groupby("district")["minutes"].mean()
print(survey[["district", "minutes", "usual"]].head(4).round(1))`, solution: `${load}survey["usual"] = survey.groupby("district")["minutes"].transform("mean")
print(survey[["district", "minutes", "usual"]].head(4).round(1))`, hint: 'Which method gives one value for each **row**?', done: 'You met this in lesson 2: names meet names. A new column full of `NaN` nearly always means that the names do not fit.', mistakes: [
      [/\.mean\(\)\s*$/m, '`mean()` gives one value per district. Use `transform("mean")` to give it to every row.', `${load}survey["usual"] = survey.groupby(["district"])["minutes"].mean()
print(survey[["district", "minutes", "usual"]].head(4).round(1))`],
      [/transform\(\s*mean\s*\)/, 'The name of the calculation is a text: `transform("mean")`.', `${load}survey["usual"] = survey.groupby("district")["minutes"].transform(mean)
print(survey[["district", "minutes", "usual"]].head(4).round(1))`] ] }),
    write('Which part of all travel days in a district does each person make? Add a column `share`: the `days` of the person divided by the sum of the days in that district, rounded to 2 decimals.\n\nPrint `id`, `district` and `share` for Hillcrest only.', { start: load, solution: `${load}total = survey.groupby("district")["days"].transform("sum")
survey["share"] = (survey["days"] / total).round(2)
home = survey["district"] == "Hillcrest"
print(survey.loc[home, ["id", "district", "share"]])`, hint: 'First the total of the group with `transform("sum")`, then divide.', done: 'The shares of one district add up to 1, apart from the rounding. That is a quick test.', mistakes: [
      [/\/\s*survey\["days"\]\.sum\(\)/, 'That is the share of all days in the city. You need the total of the own district: `groupby("district")["days"].transform("sum")`.', `${load}survey["share"] = (survey["days"] / survey["days"].sum()).round(2)
home = survey["district"] == "Hillcrest"
print(survey.loc[home, ["id", "district", "share"]])`],
      [/groupby\(\s*["']district["']\s*\)\["days"\]\.sum\(\)/, '`sum()` gives one value per district, and those names do not fit the rows. Use `transform("sum")`.', `${load}survey["share"] = survey["days"] / survey.groupby("district")["days"].sum()
home = survey["district"] == "Hillcrest"
print(survey.loc[home, ["id", "district", "share"]])`] ] }),
    read('A better guess for a gap', 'Sometimes you must fill a gap with an estimate. The middle value of **similar** people is better than that of everybody: a missing train journey is probably as long as other train journeys.\n\n`fillna` also takes a whole Series, and each gap gets the value of its own row. Mark the rows that you filled.', `${load}survey["guessed"] = survey["minutes"].isna()
middle = survey.groupby("travel")["minutes"].transform("median")
survey["minutes"] = survey["minutes"].fillna(middle)
print(survey.loc[survey["guessed"], ["id", "travel", "minutes"]])`),
    gap('Fill the missing ratings with the middle rating of people who travel the same way.', `${load}middle = survey.groupby("___")["rating"].___("median")
rating = survey["rating"].fillna(middle)
print(rating.isna().sum(), rating[9])`, 'Person 110 comes by car, and the middle rating of the others with a car is 3.', [
      [['travel', 'Similar means here: the same way to travel.'], ['rating', 'Then everybody with a gap would be grouped by the gap itself, and there is nothing to learn from.'], ['id', 'Then each person is a group alone, and the gap has nobody to learn from.']],
      [['transform', 'It gives the value of the group to each row.'], ['agg', 'That gives one value per group, with names such as bus and car. They do not fit the rows, so nothing is filled.'], ['fillna', 'The groups of pandas 3 have no method with this name. Here you want a calculation for each group.']] ]),
    ask('Your boss Amara asks: "Is it fine to fill 40 of 100 missing ratings with the middle value of the group?" What do you say?', [
      ['No, then too much of the result is our own guess', 'Right. Filled values all sit in the middle, so people look more alike than they are. Show the 60 real answers and say that 40 are missing.'],
      ['Yes, because the average stays nearly the same', 'It may stay the same, but the table then pretends that 100 people answered. Everything about differences between people becomes too small.'],
      ['Yes, if the column has no gap afterwards', 'A column without gaps is not a goal in itself. The question is whether the numbers are true.'] ]),
    read('Keep whole groups', '`transform("size")` gives each row the number of people in its group. With it, you can filter rows by the size of their group.\n\nThere is also `groupby(...).filter(...)`. It takes a function that gets the table of one group and says True or False. Both ways give the same rows. The first one is faster with many groups.', `${load}size = survey.groupby("travel")["id"].transform("size")
print(survey.loc[size >= 4, "travel"].unique().tolist())

same = survey.groupby("travel").filter(lambda g: len(g) >= 4)
print(len(same))`),
    write('Find the person with the longest journey **in each district**. Keep the rows where `minutes` is equal to the maximum of the district. Print `district`, `id` and `minutes`, sorted by district.', { start: load, solution: `${load}longest = survey.groupby("district")["minutes"].transform("max")
top = survey[survey["minutes"] == longest]
print(top[["district", "id", "minutes"]].sort_values("district"))`, hint: '`transform("max")` puts the maximum of the district into each row. Then compare.', done: 'If two people shared the maximum, you would see both. That is the honest answer to a tie.', mistakes: [
      [/groupby\(\s*["']district["']\s*\)\["minutes"\]\.max\(\)/, 'This gives the numbers, but not the people. Use `transform("max")`, and compare each row with it.', `${load}print(survey.groupby("district")["minutes"].max())`],
      [/==\s*survey\["minutes"\]\.max\(\)/, 'This is the maximum of the whole city. You need the one of each district.', `${load}top = survey[survey["minutes"] == survey["minutes"].max()]
print(top[["district", "id", "minutes"]].sort_values("district"))`] ] }) ] },

  { id: 'pandas-19', title: 'Join two tables', summary: 'merge, how, and rows without a partner', steps: [
    read('Look up the rest', 'The survey knows the district of each person. A second file knows how many people live there and how many bus lines there are. `merge` brings them together, like a JOIN in SQL.\n\n`on` names the column that both tables share. For each row on the left, pandas looks for the row on the right with the same value.', `${both}joined = survey.merge(districts, on="district")
print(joined[["id", "district", "lines"]].head(4))
print(len(survey), len(joined))`, { files: districts }),
    ask('The survey has 15 rows, and the joined table has 12. What happened?', [
      ['Hillcrest is not in the second file, so its 3 people are gone', 'Right. Without `how`, `merge` keeps only rows with a partner in **both** tables. No warning. Count the rows before and after each join.'],
      ['pandas removed doubles', 'A merge never removes doubles. It lost the rows that found no partner.'],
      ['Oldtown is not in the survey, and that costs 3 rows', 'It is true that nobody from Oldtown answered. But that is a missing row on the right side, and it takes nothing away from the survey.'] ]),
    read('Decide who stays', '`how="left"` keeps every row of the left table. Without a partner, the new columns are missing. This is right for most work: you add facts to **your** table.\n\n`"inner"` is what you get without `how`: only pairs. `"right"` and `"outer"` keep the right side or both sides.', `${both}joined = survey.merge(districts, on="district", how="left")
print(len(joined))
print(joined.loc[joined["lines"].isna(), ["id", "district", "lines"]])`, { files: districts }),
    write('Keep all 15 people and add the facts about their district. Then print the average `minutes` for people from districts with **3 or more** bus lines, rounded to 1 decimal.\n\nBefore that, print the number of rows after the join.', { files: districts, start: both, solution: `${both}joined = survey.merge(districts, on="district", how="left")
print(len(joined))
many = joined["lines"] >= 3
print(round(joined.loc[many, "minutes"].mean(), 1))`, hint: 'Use `how="left"`, and then a mask for the lines.', done: 'The people from Hillcrest are still in the table. Their number of lines is unknown, so the filter does not choose them.', mistakes: [
      [/^(?![\s\S]*how\s*=)/, 'Without `how`, the three people from Hillcrest are lost. Use `how="left"`.', `${both}joined = survey.merge(districts, on="district")
print(len(joined))
print(round(joined.loc[joined["lines"] >= 3, "minutes"].mean(), 1))`],
      [/districts\.merge\(\s*survey[\s\S]*left/, 'With `how="left"`, the table in front of the dot keeps all its rows. That should be `survey`.', `${both}joined = districts.merge(survey, on="district", how="left")
print(len(joined))
print(round(joined.loc[joined["lines"] >= 3, "minutes"].mean(), 1))`],
      [/lines["']\]\s*>\s*3/, '"3 or more" includes 3. Use `>=`.', `${both}joined = survey.merge(districts, on="district", how="left")
print(len(joined))
print(round(joined.loc[joined["lines"] > 3, "minutes"].mean(), 1))`] ] }),
    read('Who found no partner?', 'With `indicator=True`, pandas adds a column `_merge`. It says `both`, `left_only` or `right_only`.\n\nTogether with `how="outer"`, this is the best check of a join: you see the lonely rows of both sides at once.', `${both}check = survey.merge(districts, on="district", how="outer",
                     indicator=True)
print(check["_merge"].value_counts())
print(check.loc[check["_merge"] != "both", ["id", "district", "_merge"]])`, { files: districts }),
    gap('In which districts did nobody answer? Find the rows that exist only in `districts`.', `${both}check = survey.merge(districts, on="district",
                     how="___", indicator=True)
alone = check["_merge"] == "___"
print(check.loc[alone, "district"].tolist())`, 'Kofi can now plan a visit to Oldtown.', [
      [['right', 'It keeps every row of `districts`, with or without an answer.'], ['left', 'Then Oldtown is not in the result at all, because the left table has nobody from there.'], ['inner', 'That keeps only pairs, so no row can be alone.']],
      [['right_only', 'Only in the table on the right side.'], ['left_only', 'Those are people whose district is missing in the second table.'], ['both', 'Those rows found a partner.']] ], { files: districts }),
    read('The names or the words differ', 'If the columns have different names, use `left_on=` and `right_on=`. If both tables have another column with the same name, pandas adds `_x` and `_y`. Choose better endings with `suffixes=`.\n\nThe words must be exactly equal. `Riverside` and `RIVERSIDE ` never meet. So clean the key columns first.', `${pd}now = pd.DataFrame({"id": [101, 102], "rating": [3, 4]})
before = pd.DataFrame({"person": [101, 102], "rating": [2, 4]})

joined = now.merge(before, left_on="id", right_on="person",
                   suffixes=("_now", "_before"))
print(joined)`),
    fix('This join finds no partner at all: 0 of 15 people get a number. In `districts.csv` the names have capital letters or a space at the end, and the column is called `area`.\n\nClean the column `area` before the join, so the last line prints `15`.', { files: messy, start: `${both}joined = survey.merge(districts, left_on="district",
                      right_on="area", how="left")
print(joined["people"].notna().sum())`, solution: `${both}districts["area"] = districts["area"].str.strip().str.title()
joined = survey.merge(districts, left_on="district",
                      right_on="area", how="left")
print(joined["people"].notna().sum())`, hint: 'Two text methods in a row: one for the spaces, one for the letters. Store the result in the table.', done: 'The join itself was right. Bad keys are the most frequent reason for missing partners.', mistakes: [
      [/^(?![\s\S]*title|[\s\S]*capitalize|[\s\S]*lower|[\s\S]*upper)/, 'The spaces are gone, but `EASTMOOR` and `Eastmoor` are still different. Add `.str.title()`.', `${both}districts["area"] = districts["area"].str.strip()
joined = survey.merge(districts, left_on="district", right_on="area", how="left")
print(joined["people"].notna().sum())`],
      [/^(?![\s\S]*strip)/, 'The letters fit now, but some names still have a space at the end. Add `.str.strip()`.', `${both}districts["area"] = districts["area"].str.title()
joined = survey.merge(districts, left_on="district", right_on="area", how="left")
print(joined["people"].notna().sum())`] ] }) ] },

  { id: 'pandas-20', title: 'When a join goes wrong', summary: 'Rows that multiply, and tables on top of each other', steps: [
    read('More rows than before', 'Riverside has two offices, so it is there twice in `offices.csv`. Each person from Riverside now finds **two** partners, and becomes two rows.\n\nThere is no error. But every count and every sum after the join is too high.', `${withOffices}joined = survey.merge(offices, on="district", how="left")
print(len(survey), len(joined))
print(survey["days"].sum(), joined["days"].sum())`, { files: offices }),
    says('How many rows does this give?', `import pandas as pd
people = pd.DataFrame({"district": ["R", "R", "R", "N"]})
offices = pd.DataFrame({"district": ["R", "R", "N"]})
print(len(people.merge(offices, on="district")))`, [
      ['7', 'Right. Each of the 3 people from R meets 2 offices, which gives 6 rows. N adds one more. When a value repeats on **both** sides, the rows multiply. With large tables, this can fill the whole memory.'],
      ['4', 'That would be right if each district were there only once in `offices`.'],
      ['5', 'It is not enough to add one row. Each of the three people from R gets both offices.'] ]),
    read('Let pandas check your belief', 'You believe that each district is there once in the second table. Say so: `validate="many_to_one"`. Many people may share a district, but on the right side each one stands alone.\n\nIf that is not true, pandas stops with a `MergeError`. A program that stops is much better than a report that is wrong.', `${withOffices}joined = survey.merge(offices, on="district", how="left",
                      validate="many_to_one")
print(len(joined))`, { files: offices, fails: true }),
    ask('The file `offices.csv` holds two offices for Riverside, and both are real. You want one row per person. What do you do?', [
      ['Bring the offices to one row per district first, then join', 'Right. Decide what you need: the number of offices with `groupby`, or the main office with `drop_duplicates`. After that, `validate` passes.'],
      ['Join, then call `drop_duplicates()` on the result', 'The two rows of a person have different offices, so they are not equal, and nothing is removed.'],
      ['Leave out `validate`, so that no error appears', 'Then the numbers are wrong and nobody knows. The error told you the truth.'] ]),
    write('Count the offices of each district, and give this number to every person as a column `offices`. Join with `validate="many_to_one"`.\n\nPrint the number of rows, and on the next line the sum of `days`. They must be 15 and 61.', { files: offices, start: withOffices, solution: `${withOffices}count = (offices.groupby("district")
         .agg(offices=("office", "size")).reset_index())
joined = survey.merge(count, on="district", how="left",
                      validate="many_to_one")
print(len(joined))
print(joined["days"].sum())`, hint: 'First `groupby("district")` with `agg(offices=("office", "size"))` and `reset_index()`. Then join the survey with this small table.', done: 'One row per district on the right side, and nobody counts twice.', probe: { code: 'print(joined["offices"].tolist())', why: 'The two numbers are right. We also looked at `joined["offices"]`: it should hold the number of offices in the district of each person.' }, must: [{ has: /validate\s*=/, why: 'The numbers are right. Add `validate="many_to_one"`, so that it stays right when the file changes.' }], mistakes: [
      [/survey\.merge\(\s*offices\b/, 'This joins with the original file, where Riverside is there twice. Join with the counted table.', `${withOffices}joined = survey.merge(offices, on="district", how="left")
print(len(joined))
print(joined["days"].sum())`] ] }),
    read('Missing keys find each other', 'If you know SQL: there, NULL never meets NULL in a join. In pandas, a missing key **does** meet another missing key. So people without a district can get the facts of some other row without a name.\n\nTake such rows out of the right table before the join, with `dropna(subset=[...])`.', `${pd}people = pd.DataFrame({"id": [1, 2], "district": ["Riverside", None]})
facts = pd.DataFrame({"district": ["Riverside", None], "lines": [5, 9]})

print(people.merge(facts, on="district", how="left"))
known = facts.dropna(subset=["district"])
print(people.merge(known, on="district", how="left"))`),
    read('One table on top of the other', '`merge` puts tables side by side. `pd.concat([a, b])` puts them on top of each other: the same columns, more rows.\n\nThe rows keep their old names, so there may be two rows called 0. With `ignore_index=True` they are counted anew.\n\nMark first where each row comes from. Later you cannot find out.', `${getWaves}march["wave"] = "March"
april["wave"] = "April"
april = april.rename(columns={"mins": "minutes"})
print(pd.concat([march, april], ignore_index=True))`, { files: waves }),
    says('In April, the column has another name. What does this print?', `${getWaves}everything = pd.concat([march, april])
print(everything.shape, everything["minutes"].isna().sum())`, [
      ['(5, 4) 2', 'Right. `concat` puts columns together by **name**. `minutes` and `mins` are two columns, and each one has gaps. Compare the names of the columns before you stack tables.'],
      ['(5, 3) 0', 'pandas does not guess that `mins` and `minutes` mean the same.'],
      ['An error, because the columns are different', '`concat` accepts any columns and fills the holes with missing values.'] ], { files: waves }),
    write('Write `stack(tables)`. It gets a dictionary: the name of the wave and its table. It returns one table with the extra column `wave`, and with rows counted from 0.\n\nWhen the tables do not have the same columns, it raises a ValueError with the message `Different columns in April`, with the name of the wave that differs from the first one. The tables that were passed in must not change.', { files: waves, start: `${getWaves}def stack(tables):
    

try:
    stack({"March": march, "April": april})
except ValueError as error:
    print(error)
april = april.rename(columns={"mins": "minutes"})
print(stack({"March": march, "April": april}))`, solution: `${getWaves}def stack(tables):
    first = list(list(tables.values())[0].columns)
    parts = []
    for name, table in tables.items():
        if list(table.columns) != first:
            raise ValueError(f"Different columns in {name}")
        parts.append(table.assign(wave=name))
    return pd.concat(parts, ignore_index=True)

try:
    stack({"March": march, "April": april})
except ValueError as error:
    print(error)
april = april.rename(columns={"mins": "minutes"})
print(stack({"March": march, "April": april}))`, hint: 'Remember the columns of the first table as a list. In a loop over `tables.items()`, compare, and collect `table.assign(wave=name)` in a list. At the end, use one `pd.concat`.', done: 'A silent hole in the data became a clear message. You will use this idea in your project.', probe: { code: 'a = pd.DataFrame({"x": [1]})\nb = pd.DataFrame({"x": [2, 3]})\nprint(stack({"one": a, "two": b, "three": a})["wave"].tolist(), list(a.columns))', why: 'We stacked three other tables. Each row should carry the name of its wave, and the tables that go in must stay as they were. Use `assign`.' }, mistakes: [
      [/^(?![\s\S]*ignore_index|[\s\S]*reset_index)/, 'The rows of April still have their old names 0 and 1. Use `ignore_index=True`.', `${getWaves}def stack(tables):
    first = list(list(tables.values())[0].columns)
    parts = []
    for name, table in tables.items():
        if list(table.columns) != first:
            raise ValueError(f"Different columns in {name}")
        parts.append(table.assign(wave=name))
    return pd.concat(parts)

try:
    stack({"March": march, "April": april})
except ValueError as error:
    print(error)
april = april.rename(columns={"mins": "minutes"})
print(stack({"March": march, "April": april}))`],
      [/if\s+table\.columns\s*!=/, 'This compares name by name and gives many answers. Turn both sides into a list first: `list(table.columns)`.', `${getWaves}def stack(tables):
    first = march.columns
    parts = []
    for name, table in tables.items():
        if table.columns != first:
            raise ValueError(f"Different columns in {name}")
        parts.append(table.assign(wave=name))
    return pd.concat(parts, ignore_index=True)

print(stack({"March": march, "April": april}))`] ] }) ] },

  { id: 'pandas-21', title: 'Wide and long', summary: 'pivot_table, melt and explode', steps: [
    read('A table for people', '`pivot_table` groups by two columns at once and spreads the second one over the top. That is good for reading.\n\n`index` goes to the left side, `columns` to the top, `values` is what you calculate with, and `aggfunc` says how. Without `aggfunc`, you get the mean.\n\nAn empty combination is `NaN`. For counts, `fill_value=0` is true and clearer.', `${load}print(survey.pivot_table(index="district", columns="travel",
                         values="id", aggfunc="count", fill_value=0))`),
    write('Print a table with one line per district, one column for each way to travel, and the average `minutes` inside. Round to 1 decimal. Leave empty combinations as they are.', { start: load, solution: `${load}print(survey.pivot_table(index="district", columns="travel",
                         values="minutes", aggfunc="mean").round(1))`, hint: 'Name `index`, `columns` and `values`. The mean is what you get anyway, but it is good to write it.', done: '`NaN` is right here: nobody from Eastmoor comes by bike, so there is no average. A 0 would mean a journey of 0 minutes.', mistakes: [
      [/fill_value\s*=\s*0/, 'A 0 would say that the journey takes no time. Leave out `fill_value`, so empty combinations stay `NaN`.', `${load}print(survey.pivot_table(index="district", columns="travel",
                         values="minutes", fill_value=0).round(1))`],
      [/index\s*=\s*["']travel["']/, 'Rows and columns are swapped. The districts belong on the left: `index="district"`.', `${load}print(survey.pivot_table(index="travel", columns="district",
                         values="minutes").round(1))`] ] }),
    read('A table for computers', 'In `wide.csv`, the years are names of columns. That looks nice, but you cannot filter or group by year.\n\n**Tidy** data has one row per observation, and one column per kind of fact: district, year, minutes. pandas works best with this form.\n\n`melt` makes it. `id_vars` stay as they are, and all other columns become rows.', `${pd}wide = pd.read_csv("wide.csv")
long = wide.melt(id_vars="district", var_name="year",
                 value_name="minutes")
print(long.head(4))
print(len(wide), len(long))`, { files: wide }),
    ask('Which of these tables is tidy?', [
      ['Columns `id`, `question`, `answer`: one row per person and question', 'Right. Each row is one observation, and each column holds one kind of fact. A new question means new rows, and your code stays the same.'],
      ['Columns `id`, `rating_bus`, `rating_car`, `rating_bike`', 'Here the way to travel hides in the names of the columns. You cannot group by it. `melt` turns this into three rows per person.'],
      ['Columns `id`, `travel`, where a cell holds `bus;bike`', 'Two facts in one cell. Counting `bus` would miss this person.'] ]),
    write('Turn `wide.csv` into the long form with the columns `district`, `year` and `minutes`. Make `year` a whole number with `astype(int)`.\n\nThen print the average minutes per year, rounded to 1 decimal.', { files: wide, start: `${pd}wide = pd.read_csv("wide.csv")
`, solution: `${pd}wide = pd.read_csv("wide.csv")
long = wide.melt(id_vars="district", var_name="year",
                 value_name="minutes")
long["year"] = long["year"].astype(int)
print(long.groupby("year")["minutes"].mean().round(1))`, hint: '`melt` with `id_vars`, `var_name` and `value_name`. Names of columns are text, so change the type.', done: 'From the wide table, you would have needed one line per year.', probe: { code: 'print(sorted(long.columns), long["year"].dtype.kind, len(long))', why: 'The averages are right. We also looked for the table `long`: it should have the columns `district`, `year` and `minutes`, with whole numbers as years.' }, mistakes: [
      [/^(?![\s\S]*id_vars)/, 'Without `id_vars`, the names of the districts are melted into the values too. Keep them: `id_vars="district"`.', `${pd}wide = pd.read_csv("wide.csv")
long = wide.melt(var_name="year", value_name="minutes")
long["year"] = long["year"].astype(int)
print(long.groupby("year")["minutes"].mean().round(1))`],
      [/^(?![\s\S]*var_name)/, 'pandas calls the new columns `variable` and `value`. Give them names with `var_name="year"` and `value_name="minutes"`.', `${pd}wide = pd.read_csv("wide.csv")
long = wide.melt(id_vars="district")
print(long.groupby("year")["minutes"].mean().round(1))`] ] }),
    read('Several answers in one cell', 'People could choose several wishes, and the survey tool wrote them into one cell: `safety;price`.\n\n`.str.split(";")` turns each cell into a list. `explode("wishes")` gives every item of the list its own row and repeats the rest of the row.\n\nNow each wish can be counted. But one person has several rows, so the number of rows is no longer the number of people.', `${getWishes}wishes["wishes"] = wishes["wishes"].str.split(";")
long = wishes.explode("wishes")
print(long.head(4))
print(long["wishes"].value_counts().head(2))`, { files: wishes }),
    gap('Turn the lists into one row for each wish.', `${getWishes}wishes["wishes"] = wishes["wishes"].str.___(";")
long = wishes.___("wishes")
print(len(wishes), len(long))`, 'Five people, eight rows. Person 104 has no wish and keeps one row with a gap.', [
      [['split', 'It cuts each text at the `;` and makes a list.'], ['strip', 'That removes signs only at the two ends of the text.'], ['extract', 'That takes out one part that fits a pattern, not a list.']],
      [['explode', 'One row for each item of the list.'], ['melt', 'That turns columns into rows. Here the values hide inside one cell.'], ['stack', 'That also moves columns into rows, and it does not open lists.']] ], { files: wishes }),
    fix('Which share of the **people who named a wish** wants a better price? The program divides by the number of rows and gets 0.43. But people with three wishes have three rows. Fix the last line, so it prints `0.75`.', { files: wishes, start: `${getWishes}wishes["wishes"] = wishes["wishes"].str.split(";")
long = wishes.explode("wishes").dropna(subset=["wishes"])
price = (long["wishes"] == "price").sum()
print(round(price / len(long), 2))`, solution: `${getWishes}wishes["wishes"] = wishes["wishes"].str.split(";")
long = wishes.explode("wishes").dropna(subset=["wishes"])
price = (long["wishes"] == "price").sum()
print(round(price / long["id"].nunique(), 2))`, hint: 'How many **different** people are in `long`?', done: 'Three of four people. After every `explode` and every `merge`, ask: what is one row now?', must: [{ has: /nunique|unique|drop_duplicates|notna|count/, why: 'The number is right for this file. Let the program count the different people.' }], mistakes: [
      [/\/\s*len\(\s*wishes\s*\)/, 'That counts person 104 too, who named no wish. Count the different ids in `long`.', `${getWishes}wishes["wishes"] = wishes["wishes"].str.split(";")
long = wishes.explode("wishes").dropna(subset=["wishes"])
price = (long["wishes"] == "price").sum()
print(round(price / len(wishes), 2))`],
      [/\/\s*(len\(\s*long|long\["(id|wishes)"\]\.count)/, 'One person can have several rows. Count each id once, with `nunique()`.', `${getWishes}wishes["wishes"] = wishes["wishes"].str.split(";")
long = wishes.explode("wishes").dropna(subset=["wishes"])
price = (long["wishes"] == "price").sum()
print(round(price / long["id"].count(), 2))`] ] }) ] },
] }
