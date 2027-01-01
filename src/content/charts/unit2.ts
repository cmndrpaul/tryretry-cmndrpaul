import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { both, byMonth, get, plt, sheet } from './data.ts'

const three = `kinds = ["Member", "School", "Day ticket"]
groups = [stays.loc[stays["ticket"] == kind, "minutes"]
          for kind in kinds]
`
const quarters = `quarters = ["Q1", "Q2", "Q3", "Q4"]
day = [6100, 10200, 16900, 6700]
member = [3200, 3900, 4400, 3300]
school = [1510, 2880, 2460, 1130]

`
const survey = `answers = {"The sea": 21, "A rainy day": 19, "The children": 18,
           "A school trip": 15, "Friends": 14, "A free ticket": 13}
`
const getMonths = `${both}table = pd.read_csv("room_months.csv")\n`
const names = 'names = ["Whales", "Shipwrecks", "Under the Ice", "Lighthouses"]\n'
const weekly = `days = ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
visitors = [137, 139, 151, 182, 308, 351]
minutes = [96, 94, 90, 85, 68, 61]

`

export const unit2: Unit = { title: 'Spread, parts and many charts', lessons: [
  { id: 'charts-5', title: 'How are the values spread?', summary: 'Histograms, bins, and the middle', steps: [
    read('An average hides the shape', 'Visitors stay 79 minutes on average. So the café plans for 79 minutes. But who really stays that long?\n\nA **histogram** cuts the scale into pieces of equal width, called **bins**, and counts the values in each piece. A high bar means: many visits lasted about this long.\n\nHere there are two hills. Most people stay about 35 minutes or about 105, and few stay near the average.', `${get('stays')}print(round(stays["minutes"].mean()))

${sheet}ax.hist(stays["minutes"], bins=range(0, 181, 10))
ax.set_title("Two hills, and few in between")
ax.set_xlabel("Minutes in the museum")
ax.set_ylabel("Visits")`),
    ask('The histogram has two hills. What should you do next?', [
      ['Look for two different groups of people behind them', 'Right. Two hills often mean that two kinds of things are mixed. Here they are members, who drop in for a short time, and people with a day ticket.'],
      ['Report the average, because it lies between the hills', 'That is the one place where nearly nobody is. A plan for 79 minutes fits neither group.'],
      ['Remove the smaller hill as a mistake', 'These are real visits. A shape that surprises you is a reason to ask, not to delete.'] ]),
    read('You choose the bins', '`bins=10` makes ten bins between the smallest and the largest value, often with odd edges such as 35.7. A list of edges is clearer: `range(0, 181, 20)` gives 0, 20, 40 and so on up to 180. The end of `range` is left out, so write 181.\n\nA value that lies exactly on an edge goes into the bin on its **right**. Only the last bin includes both of its edges.', `${plt}${sheet}counts, edges, bars = ax.hist([5, 20, 25, 39, 40, 60],
                              bins=[0, 20, 40, 60])
ax.set_title("Six visits in three bins")
print(counts.tolist())`),
    says('What does this print?', `import matplotlib.pyplot as plt
fig, ax = plt.subplots()
counts, edges, bars = ax.hist([10, 30, 30, 45, 60], bins=[0, 30, 60])
print(counts.tolist())`, [
      ['[1.0, 4.0]', 'Right. Both 30s go to the right, into the second bin. The 60 counts too, because the last bin includes its end.'],
      ['[3.0, 2.0]', 'A value on an edge goes into the bin on its right, so the two 30s are in the second bin.'],
      ['[1.0, 3.0]', 'One value is missing here. The last bin includes its right edge, so the 60 is counted.'] ]),
    write('Draw a histogram of `minutes` in `stays.csv`, with bins of 20 minutes from 0 to 180.\n\nThe title is "Short visits and long visits", the x label "Minutes in the museum", and the y label "Visits".', { start: get('stays'), solution: `${get('stays')}
${sheet}ax.hist(stays["minutes"], bins=range(0, 181, 20))
ax.set_title("Short visits and long visits")
ax.set_xlabel("Minutes in the museum")
ax.set_ylabel("Visits")`, hint: 'Give `ax.hist` the column and `bins=range(0, 181, 20)`.', done: 'With bins of 20 minutes the two hills are still there. With bins of 60 they would be gone. Always try two or three widths before you believe a shape.', mistakes: [
      [/range\(\s*0\s*,\s*180\s*,\s*20\s*\)/, '`range` leaves out its end, so the edges stop at 160 and the longest visit is not counted. Write 181.', `${get('stays')}${sheet}ax.hist(stays["minutes"], bins=range(0, 180, 20))
ax.set_title("Short visits and long visits")
ax.set_xlabel("Minutes in the museum")
ax.set_ylabel("Visits")`],
      [/bins\s*=\s*(20|9)\b/, 'A single number is the **count** of bins, and they run from the smallest value to the largest. Give the edges: `range(0, 181, 20)`.', `${get('stays')}${sheet}ax.hist(stays["minutes"], bins=20)
ax.set_title("Short visits and long visits")
ax.set_xlabel("Minutes in the museum")
ax.set_ylabel("Visits")`],
      [/\.bar\(/, '`ax.bar` draws one bar for each visit. `ax.hist` counts how many visits fall into each bin.', `${get('stays')}${sheet}ax.bar(stays.index, stays["minutes"])
ax.set_title("Short visits and long visits")
ax.set_xlabel("Minutes in the museum")
ax.set_ylabel("Visits")`] ] }),
    read('Average or median?', 'Two people bought large model ships. They pull the **average** up, although nobody else spent more.\n\nThe **median** is the middle value: half of the visits are below it, half above. One huge value cannot move it far. For money and waiting times, it usually describes a normal visit better.\n\n`ax.axvline(x)` draws a line straight up at `x`.', `${get('stays')}mean = stays["spent"].mean()
median = stays["spent"].median()
print(round(mean, 2), round(median, 2))

${sheet}ax.hist(stays["spent"], bins=range(0, 71, 5))
ax.axvline(mean, color="gray", linestyle="--", label="average")
ax.axvline(median, color="black", label="median")
ax.legend()
ax.set_title("Euros spent on each visit")`),
    write('How long does a **member** stay? Keep only the rows with the ticket "Member". Draw a histogram of their `minutes` with bins of 5 minutes from 20 to 55, and a line straight up at the median.\n\nThe title is "Half leave within 38 minutes".', { start: get('stays'), solution: `${get('stays')}members = stays.loc[stays["ticket"] == "Member", "minutes"]

${sheet}ax.hist(members, bins=range(20, 56, 5))
ax.axvline(members.median(), color="black")
ax.set_title("Half leave within 38 minutes")`, hint: 'First the filter with `loc`. The edges are `range(20, 56, 5)`. The line is `ax.axvline(...)`.', done: 'One group alone has one hill, and now its median is a number that you can plan with.', mistakes: [
      [/axhline/, '`axhline` draws a line across. The minutes are on the x axis, so you need a line straight up: `ax.axvline`.', `${get('stays')}members = stays.loc[stays["ticket"] == "Member", "minutes"]
${sheet}ax.hist(members, bins=range(20, 56, 5))
ax.axhline(members.median(), color="black")
ax.set_title("Half leave within 38 minutes")`],
      [/axvline\(\s*\w+(\["minutes"\])?\.mean/, 'This is the average. The task asks for the middle value: `.median()`.', `${get('stays')}members = stays.loc[stays["ticket"] == "Member", "minutes"]
${sheet}ax.hist(members, bins=range(20, 56, 5))
ax.axvline(members.mean(), color="black")
ax.set_title("Half leave within 38 minutes")`],
      [/hist\(\s*stays\["minutes"\]/, 'This shows all 90 visits. Filter the rows of the members first.', `${get('stays')}${sheet}ax.hist(stays["minutes"], bins=range(20, 56, 5))
ax.axvline(stays["minutes"].median(), color="black")
ax.set_title("Half leave within 38 minutes")`],
      [/range\(\s*20\s*,\s*55\s*,\s*5\s*\)/, '`range` leaves out its end, so the last edge is 50. Write `range(20, 56, 5)`.', `${get('stays')}members = stays.loc[stays["ticket"] == "Member", "minutes"]
${sheet}ax.hist(members, bins=range(20, 55, 5))
ax.axvline(members.median(), color="black")
ax.set_title("Half leave within 38 minutes")`] ] }),
    ask('A histogram and a bar chart look alike. What is the difference?', [
      ['A histogram has a number scale below its bars, a bar chart has names', 'Right. In a histogram, the bars touch, because the scale goes on without a gap, and you can never sort them by height.'],
      ['A histogram is a bar chart without gaps, so you may choose', 'The missing gap is a sign for something: the scale below is made of numbers that go on. For rooms or towns, you cannot have that.'],
      ['A histogram shows averages', 'It shows **counts**: how many values fall into each bin. No average is calculated.'] ]) ] },

  { id: 'charts-6', title: 'Compare whole groups', summary: 'Quarters, box plots, and what they hide', steps: [
    read('Cut the values into quarters', 'A histogram shows one group well. To compare several, sum up each one with a few numbers.\n\nPut all values in order. A quarter of them lies below the **first quartile**, half below the **median**, and three quarters below the **third quartile**. So the middle half lies between the first and the third quartile.\n\nIn pandas, `quantile` takes the share: 0.25, 0.5 or 0.75.', `import pandas as pd

waiting = pd.Series([2, 3, 4, 5, 6, 7, 9, 12, 30])
print(waiting.quantile([0.25, 0.5, 0.75]).tolist())
print("The middle half waits 4 to 9 minutes.")`),
    says('Nine people waited in a queue. What does this print?', `import pandas as pd
waiting = pd.Series([1, 2, 3, 4, 5, 6, 7, 8, 90])
print(waiting.quantile(0.5), waiting.quantile(0.75))`, [
      ['5.0 7.0', 'Right. The 90 is only the last one in the order. It could be 9 or 9,000, and these two numbers would stay the same.'],
      ['14.0 7.0', '14 is the average, pulled up by the 90. `quantile(0.5)` is the median, the value in the middle.'],
      ['5.0 67.5', '`0.75` is a share of the **people**, not of the largest value. Three quarters of them waited 7 minutes or less.'] ]),
    read('A box for each group', 'A **box plot** draws these numbers. The box holds the middle half, and the line inside it is the median. The thin lines, called whiskers, reach to the last value that is not far away. "Far" means more than 1.5 box lengths from the box. Values beyond that get a dot of their own.\n\n`ax.boxplot` takes a list with one group for each box, and `tick_labels` names them.', `${plt}upstairs = [3, 4, 5, 5, 6, 7, 8, 9, 21]
downstairs = [8, 9, 11, 12, 13, 14, 15, 17, 19]

${sheet}ax.boxplot([upstairs, downstairs],
           tick_labels=["Upstairs", "Downstairs"])
ax.set_title("The queue downstairs is slower")
ax.set_ylabel("Minutes of waiting")`),
    gap('Draw two boxes with their names.', `import matplotlib.pyplot as plt
fig, ax = plt.subplots()
morning = [12, 15, 18, 20, 31]
evening = [30, 34, 35, 41, 44]
ax.___(___, ___=["Morning", "Evening"])
ax.set_title("Minutes at the ice cave")`, 'One list on the outside, one inner list for each box, one name for each box.', [
      [['boxplot', 'It works out the quarters by itself.'], ['box', 'The axes has no function called `box`. The name is `boxplot`.'], ['hist', '`hist` counts values in bins. It does not draw boxes.']],
      [['[morning, evening]', 'A list with two groups gives two boxes.'], ['morning, evening', 'Without the outer brackets, only `morning` is drawn. The second list is taken for another setting.'], ['morning + evening', 'This joins the lists into one group, so there is one box, and two names do not fit to it.']],
      [['tick_labels', 'The names below the boxes.'], ['label', 'In `boxplot`, a `label` is a name for the legend. The names below the boxes stay 1 and 2.'], ['names', '`boxplot` has no setting with this name.']] ]),
    write('Compare the length of the visits for the three kinds of tickets. The list `groups` is ready: it holds the minutes of each kind, in the order of `kinds`.\n\nDraw one box for each kind, with its name. The title is "Day tickets stay longest", and the y label is "Minutes in the museum".', { start: `${get('stays')}
${three}
`, solution: `${get('stays')}
${three}
${sheet}ax.boxplot(groups, tick_labels=kinds)
ax.set_title("Day tickets stay longest")
ax.set_ylabel("Minutes in the museum")`, hint: '`groups` is already a list with three groups, so it needs no extra brackets.', done: 'The boxes do not even overlap. Within a group, half of the people are close together, and a dot high up shows somebody who stayed for 168 minutes.', mistakes: [
      [/^(?=[\s\S]*boxplot\()(?![\s\S]*(tick_labels|set_xticks|set_xticklabels|labels))/, 'The boxes are called 1, 2 and 3, and nobody knows who that is. Add `tick_labels=kinds`.', `${get('stays')}${three}${sheet}ax.boxplot(groups)
ax.set_title("Day tickets stay longest")
ax.set_ylabel("Minutes in the museum")`],
      [/boxplot\(\s*stays\["minutes"\]/, 'This is one box for everybody. Give the list `groups`, with one entry for each kind.', `${get('stays')}${three}${sheet}ax.boxplot(stays["minutes"], tick_labels=["All"])
ax.set_title("Day tickets stay longest")
ax.set_ylabel("Minutes in the museum")`] ] }),
    ask('A box plot shows a dot far above its box. What do you do with it?', [
      ['Look at the row, and find out what happened', 'Right. The dot only says "far away from the others". It may be a typing mistake, or a person who fell in love with the whales. Keep it until you know.'],
      ['Delete it, because the chart marks it as wrong', 'The chart knows nothing about right and wrong. The rule with 1.5 box lengths is a rule for drawing, not a test of truth.'],
      ['Nothing, dots are only decoration', 'They are real values. Often they are the most interesting rows of the table.'] ]),
    read('What a box hides', 'A box plot does not show **how many** values it is made of. Five visits give a box that looks as sure as five thousand. So write the number under each box.\n\nIt hides the **shape** too. Below is one box for all 90 visits. Its median, 78 minutes, lies in the low place between the two hills that you saw in the histogram.\n\nWith very few values, draw them all as dots.', `${get('stays')}
${sheet}ax.boxplot(stays["minutes"], tick_labels=["All visits (90)"])
ax.set_title("Where are the two hills?")
ax.set_ylabel("Minutes in the museum")`),
    write('Write the number of visits under each box, such as `Member (32)`.\n\nMake a list `labels` from `kinds` and `groups`, and use it for the names. The title is "Few schools came this week".', { start: `${get('stays')}
${three}
${sheet}ax.boxplot(groups, tick_labels=kinds)
ax.set_title("Few schools came this week")`, solution: `${get('stays')}
${three}labels = [f"{kind} ({len(group)})"
          for kind, group in zip(kinds, groups)]

${sheet}ax.boxplot(groups, tick_labels=labels)
ax.set_title("Few schools came this week")`, hint: 'Go through both lists at once with `zip`, and build an f-string with `len(group)`.', done: 'Only 8 school visits. A careful reader now trusts that box less than the others, and that is what you want.', mistakes: [
      [/len\(\s*(kind|kinds|stays|groups)\s*\)/, 'That counts something else. You need the length of the **group** that belongs to the kind.', `${get('stays')}${three}labels = [f"{kind} ({len(kind)})" for kind in kinds]
${sheet}ax.boxplot(groups, tick_labels=labels)
ax.set_title("Few schools came this week")`],
      [/labels\s*=\s*\[[\s\S]*tick_labels\s*=\s*kinds/, 'You made the list `labels`, but the chart still uses `kinds`. Write `tick_labels=labels`.', `${get('stays')}${three}labels = [f"{k} ({len(g)})" for k, g in zip(kinds, groups)]
${sheet}ax.boxplot(groups, tick_labels=kinds)
ax.set_title("Few schools came this week")`] ] }) ] },

  { id: 'charts-7', title: 'Parts of a whole', summary: 'Shares, pies, and stacked bars', steps: [
    read('Shares as bars', 'Sometimes the size does not matter, only the share: "Which part of our visitors are members?"\n\nDivide each number by the sum, and multiply by 100. Then all parts together are 100 percent.\n\nBars show shares well. People see small differences between lengths that start at the same line.', `${both}sold = pd.Series({"School": 48, "Member": 74, "Day ticket": 212})
share = sold / sold.sum() * 100
print(share.round(1).tolist())

${sheet}ax.barh(share.index, share)
ax.set_title("Two of three have a day ticket")
ax.set_xlabel("Percent of the tickets on Saturday")`),
    read('When a pie is fine', 'In a **pie chart**, the whole circle is the sum, and each slice is a part. People read angles badly, so a pie is good for one job: two or three parts, one of them clearly large or small.\n\n`autopct="%.0f%%"` writes the percent into each slice, without decimals. `startangle=90` begins at the top. For the usual way round, add `counterclock=False`.', `${plt}${sheet}ax.pie([82, 18], labels=["Adults", "Children"],
       autopct="%.0f%%", startangle=90, counterclock=False)
ax.set_title("One in five visitors is a child")`),
    ask('In a survey, people could choose **several** answers: 60% like the whales, 45% the shipwrecks, 30% the café. Why is a pie wrong?', [
      ['The shares add up to 135%, so they are not parts of one whole', 'Right. One person can be in several slices. matplotlib would quietly shrink them until they fill the circle, and show 44% in place of 60%. Use bars.'],
      ['Three slices are too many', 'Three is fine for a pie. The problem is that they overlap.'],
      ['A pie needs counts, not percentages', 'It takes both. It only looks at how the numbers compare to their sum.'] ]),
    fix('Why did you come? Six answers from 100 people, one answer each. In this pie, nobody can say which slice is larger.\n\nDraw the same numbers as horizontal bars, the most frequent answer at the top, with the same title and the x label "People out of 100".', { start: `${both}${survey}why = pd.Series(answers)

${sheet}ax.pie(why, labels=why.index)
ax.set_title("Why did you come?")`, solution: `${both}${survey}why = pd.Series(answers).sort_values()

${sheet}ax.barh(why.index, why)
ax.set_title("Why did you come?")
ax.set_xlabel("People out of 100")`, hint: 'Sort the Series with `sort_values()`. Its index holds the names of the bars.', done: 'The six answers are close together, from 13 to 21. Now everybody can see that, and also who is first.', mistakes: [
      [/ascending\s*=\s*False(?![\s\S]*invert_yaxis)/, 'With `barh`, the first value is the lowest bar. Sort from small to large, so that the largest ends up at the top.', `${both}${survey}why = pd.Series(answers).sort_values(ascending=False)
${sheet}ax.barh(why.index, why)
ax.set_title("Why did you come?")
ax.set_xlabel("People out of 100")`],
      [/^(?=[\s\S]*barh\()(?![\s\S]*(sort|invert_yaxis|\[::-1\]))/, 'The first answer is now the lowest bar. Add `.sort_values()`, so that the most frequent one is at the top.', `${both}${survey}why = pd.Series(answers)
${sheet}ax.barh(why.index, why)
ax.set_title("Why did you come?")
ax.set_xlabel("People out of 100")`] ] }),
    write('How many of the 90 visits in `stays.csv` were made by members? Draw a pie with exactly two slices, first "Members", then "Others", with the counts from the table.\n\nThe title is "Members make a third of the visits".', { start: get('stays'), solution: `${get('stays')}members = (stays["ticket"] == "Member").sum()
others = len(stays) - members

${sheet}ax.pie([members, others], labels=["Members", "Others"],
       autopct="%.0f%%", startangle=90, counterclock=False)
ax.set_title("Members make a third of the visits")`, hint: 'A mask with `.sum()` counts the members. The others are the rest of the rows.', done: 'Two slices, and one number to remember. That is as much as a pie can carry. For the same message, one sentence would do too.', mistakes: [
      [/value_counts\(\)/, 'That gives one slice for each of the three tickets. The question has only two parts: members, and everybody else.', `${get('stays')}count = stays["ticket"].value_counts()
${sheet}ax.pie(count, labels=count.index)
ax.set_title("Members make a third of the visits")`],
      [/pie\(\s*\[\s*members\s*,\s*len\(\s*stays\s*\)\s*\]/, 'All 90 visits already include the members, so they are counted twice. Take them away: `len(stays) - members`.', `${get('stays')}members = (stays["ticket"] == "Member").sum()
${sheet}ax.pie([members, len(stays)], labels=["Members", "Others"])
ax.set_title("Members make a third of the visits")`] ] }),
    read('Stack the parts', '**Stacked bars** show a total and its parts in several bars. Draw the first part normally. The next one starts where the first one ends: `bottom=` says how high.\n\nOnly the lowest part and the total are easy to compare, because they start at the same line. So put the part that matters most at the bottom.\n\n"Q1" is the first quarter of the year, January to March.', `${plt}${quarters}${sheet}ax.bar(quarters, day, label="Day ticket")
ax.bar(quarters, member, bottom=day, label="Member")
ax.legend()
ax.set_title("Summer is made of day tickets")`),
    gap('Stack the school visits on top of the other two. `bottom` needs the sum of what lies below, for each bar.', `import matplotlib.pyplot as plt
import pandas as pd

table = pd.DataFrame({"day": [6100, 10200], "member": [3200, 3900],
                      "school": [1510, 2880]}, index=["Q1", "Q2"])
fig, ax = plt.subplots()
ax.bar(table.index, table["day"], label="Day ticket")
ax.bar(table.index, table["member"], ___=table["day"], label="Member")
ax.bar(table.index, table["school"], bottom=___, label="School")
ax.legend()`, 'Whole columns can be added. With plain lists, `+` would join them into a longer list.', [
      [['bottom', 'It says where each bar begins.'], ['start', '`ax.bar` has no setting with this name.'], ['left', '`left` is the setting for lying bars, in `barh`. Upright bars have no such setting.']],
      [['table["day"] + table["member"]', 'The third part starts at the end of the second.'], ['table["member"]', 'Then the school bars begin at the height of the member part alone, and cover a part of the others.'], ['table["day"]', 'Then they lie in the same place as the member bars and hide them.']] ]),
    write('Draw the visitors of 2025 as stacked bars, one bar for each quarter: `day` at the bottom, `member` on it, and `school` on top. Give them the labels "Day ticket", "Member" and "School", and show a legend.\n\nThe title is "Visitors in 2025, by ticket".', { start: `${both}table = pd.DataFrame({
    "day": [6100, 10200, 16900, 6700],
    "member": [3200, 3900, 4400, 3300],
    "school": [1510, 2880, 2460, 1130],
}, index=["Q1", "Q2", "Q3", "Q4"])
`, solution: `${both}table = pd.DataFrame({
    "day": [6100, 10200, 16900, 6700],
    "member": [3200, 3900, 4400, 3300],
    "school": [1510, 2880, 2460, 1130],
}, index=["Q1", "Q2", "Q3", "Q4"])

${sheet}below = table["day"] + table["member"]
ax.bar(table.index, table["day"], label="Day ticket")
ax.bar(table.index, table["member"], bottom=table["day"],
       label="Member")
ax.bar(table.index, table["school"], bottom=below, label="School")
ax.legend()
ax.set_title("Visitors in 2025, by ticket")`, hint: 'Three calls of `ax.bar`. The third one needs `bottom=` with the sum of the first two columns.', done: 'The totals are easy to compare, and the day tickets too. Whether schools did better in Q2 or Q3 is hard to see. If that were the question, you would draw the schools alone.', mistakes: [
      [/^(?=[\s\S]*\.bar\()(?![\s\S]*bottom)/, 'All parts start at 0, so they stand in front of each other. Give the second and third part a `bottom`.', `${both}table = pd.DataFrame({
    "day": [6100, 10200, 16900, 6700],
    "member": [3200, 3900, 4400, 3300],
    "school": [1510, 2880, 2460, 1130],
}, index=["Q1", "Q2", "Q3", "Q4"])
${sheet}ax.bar(table.index, table["day"], label="Day ticket")
ax.bar(table.index, table["member"], label="Member")
ax.bar(table.index, table["school"], label="School")
ax.legend()
ax.set_title("Visitors in 2025, by ticket")`],
      [/table\["school"\]\s*,\s*bottom\s*=\s*table\["member"\]\s*[,)]/, 'The schools start on top of **both** other parts. Add the two columns: `table["day"] + table["member"]`.', `${both}table = pd.DataFrame({
    "day": [6100, 10200, 16900, 6700],
    "member": [3200, 3900, 4400, 3300],
    "school": [1510, 2880, 2460, 1130],
}, index=["Q1", "Q2", "Q3", "Q4"])
${sheet}ax.bar(table.index, table["day"], label="Day ticket")
ax.bar(table.index, table["member"], bottom=table["day"], label="Member")
ax.bar(table.index, table["school"], bottom=table["member"], label="School")
ax.legend()
ax.set_title("Visitors in 2025, by ticket")`] ] }) ] },

  { id: 'charts-8', title: 'Many small charts', summary: 'One idea for each chart, all on one scale', steps: [
    read('A grid of charts', 'Five or more lines in one chart become a tangle. Draw **small multiples**: one small chart for each line, all with the same scales.\n\n`plt.subplots(2, 2)` gives 2 rows and 2 columns. Now the second result holds four axes, like a table. `axes[0, 1]` is row 0, column 1. `axes.flat` is all of them, one after the other.\n\n`figsize` is the size of the sheet in inches, width first.', `${getMonths}
fig, axes = plt.subplots(2, 2, figsize=(5.6, 4.6))
axes[0, 0].plot(table["month"], table["Whales"])
axes[0, 1].plot(table["month"], table["Shipwrecks"])
axes[1, 0].plot(table["month"], table["Under the Ice"])
axes[1, 1].plot(table["month"], table["Lighthouses"])
axes[1, 1].set_title("Lighthouses")
print(axes.shape, len(axes.flat))`, { files: byMonth }),
    says('What does this print?', `import matplotlib.pyplot as plt
fig, axes = plt.subplots(3, 2)
print(axes.shape, len(axes.flat))`, [
      ['(3, 2) 6', 'Right. Three rows and two columns, so six charts. Rows come first, as in `loc`.'],
      ['(2, 3) 6', 'The first number counts the rows. This figure is higher than it is wide.'],
      ['(3, 2) 5', 'Three rows with two charts each make six.'] ]),
    read('A loop fills the grid', '`zip(axes.flat, names)` gives you one chart and one name in each round.\n\n`sharey=True` gives all charts the same y axis. Without it, each chart picks its own, and a small room looks as busy as a large one. `sharex=True` does the same for the x axis.\n\nOn your own computer, add `layout="constrained"` to `plt.subplots`. It keeps the titles and labels from running into each other. This app does it for you.', `${getMonths}${names}
fig, axes = plt.subplots(2, 2, figsize=(5.6, 4.6), sharex=True,
                         sharey=True, layout="constrained")
for ax, name in zip(axes.flat, names):
    ax.plot(table["month"], table[name])
    ax.set_title(name)
fig.suptitle("Visitors per month")`, { files: byMonth }),
    ask('The four small charts are drawn without `sharey=True`. What would a reader get wrong?', [
      ['Lighthouses would look as busy as Whales', 'Right. Each axis would fit its own numbers, so all four lines fill their chart. Few people read the numbers on the side.'],
      ['The lines would have another shape', 'The shape of each line stays the same. What gets lost is how large the rooms are, compared with each other.'],
      ['The months would not line up', 'That is about the x axis, `sharex`. All four rooms use the same twelve months anyway.'] ]),
    fix('All lines land in the last chart, and the other three stay empty. `plt.plot` always draws on the axes that matplotlib used last. Draw each line on its own `ax`.', { files: byMonth, start: `${getMonths}${names}
fig, axes = plt.subplots(2, 2, figsize=(5.6, 4.6),
                         sharex=True, sharey=True)
for ax, name in zip(axes.flat, names):
    plt.plot(table["month"], table[name])
    ax.set_title(name)`, solution: `${getMonths}${names}
fig, axes = plt.subplots(2, 2, figsize=(5.6, 4.6),
                         sharex=True, sharey=True)
for ax, name in zip(axes.flat, names):
    ax.plot(table["month"], table[name])
    ax.set_title(name)`, hint: 'One word in one line. Who should draw?', done: 'This is why you write `ax.` from the first day. With several charts, `plt.` leaves the choice to matplotlib.', mistakes: [
      [/axes\.plot/, '`axes` is the whole grid of four charts. The loop gives you one of them, called `ax`.', `${getMonths}${names}
fig, axes = plt.subplots(2, 2, figsize=(5.6, 4.6),
                         sharex=True, sharey=True)
for ax, name in zip(axes.flat, names):
    axes.plot(table["month"], table[name])
    ax.set_title(name)`] ] }),
    write('Two charts **above each other** with the same days: at the top the `visitors` as bars with the title "Visitors", below the `minutes` as a line with the title "Minutes per visit".\n\nUse one figure with 2 rows and 1 column, size 4.8 by 5.', { start: `${plt}${weekly}`, solution: `${plt}${weekly}fig, (top, below) = plt.subplots(2, 1, figsize=(4.8, 5))
top.bar(days, visitors)
top.set_title("Visitors")
below.plot(days, minutes)
below.set_title("Minutes per visit")`, hint: '`fig, (top, below) = plt.subplots(2, 1, ...)` gives each chart its own name. You can also use `axes[0]` and `axes[1]`.', must: [{ has: /^(?![\s\S]*subplots\(\s*(nrows\s*=\s*)?1\s*,)/, why: 'Both charts are right, but they stand next to each other. The first number is the rows: `plt.subplots(2, 1)`.' }], done: 'On full days, people leave earlier. With two charts above each other, each day lines up, and each number keeps its own scale.', mistakes: [
      [/axes\[\s*[01]\s*,\s*[01]\s*\]/, 'With only one column, `axes` is a plain list of two. Write `axes[0]` and `axes[1]`.', `${plt}${weekly}fig, axes = plt.subplots(2, 1, figsize=(4.8, 5))
axes[0, 0].bar(days, visitors)
axes[0, 0].set_title("Visitors")
axes[1, 0].plot(days, minutes)
axes[1, 0].set_title("Minutes per visit")`] ] }),
    write('How long do the three kinds of visitors stay? Draw three histograms **above each other**, one for each name in `kinds` and in this order, on a figure of 4.8 by 6 with `sharex=True`.\n\nUse the bins `range(0, 181, 20)`, and the name of the ticket as the title of each chart.', { start: `${get('stays')}kinds = ["Member", "School", "Day ticket"]
`, solution: `${get('stays')}kinds = ["Member", "School", "Day ticket"]

fig, axes = plt.subplots(3, 1, figsize=(4.8, 6), sharex=True)
for ax, kind in zip(axes, kinds):
    part = stays[stays["ticket"] == kind]
    ax.hist(part["minutes"], bins=range(0, 181, 20))
    ax.set_title(kind)`, hint: 'A loop with `zip(axes, kinds)`. Filter the rows in each round.', must: [{ has: /^(?![\s\S]*subplots\(\s*(nrows\s*=\s*)?1\s*,)/, why: 'The charts are right, but they stand next to each other. The first number is the rows: `plt.subplots(3, 1)`.' }], done: 'Here are the two hills again, and now you see who they are. Below each other, the hills can be compared from left to right.', mistakes: [
      [/hist\(\s*stays\["minutes"\]/, 'All three charts show everybody. Filter the rows of `kind` in each round.', `${get('stays')}kinds = ["Member", "School", "Day ticket"]
fig, axes = plt.subplots(3, 1, figsize=(4.8, 6), sharex=True)
for ax, kind in zip(axes, kinds):
    ax.hist(stays["minutes"], bins=range(0, 181, 20))
    ax.set_title(kind)`],
      [/for\s+\w+\s+in\s+kinds[\s\S]*subplots/, 'A new figure starts in each round. Call `plt.subplots(3, 1, ...)` once, before the loop.', `${get('stays')}kinds = ["Member", "School", "Day ticket"]
for kind in kinds:
    fig, ax = plt.subplots()
    part = stays[stays["ticket"] == kind]
    ax.hist(part["minutes"], bins=range(0, 181, 20))
    ax.set_title(kind)`] ] }) ] },
] }
