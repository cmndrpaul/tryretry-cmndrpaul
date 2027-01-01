import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { both, get, plt, sheet } from './data.ts'

const readMonths = get('months', 'month')
const short = `${readMonths}months["name"] = months["month"].dt.strftime("%b")\n`
const towns = `towns = pd.DataFrame({
    "town": ["Port Ellery", "Marlow Cove", "Stanbury", "Little Wick"],
    "visitors": [4200, 900, 2600, 450],
    "residents": [35000, 3000, 52000, 1800],
})
`
const umbrellas = `months = ["May", "Jun", "Jul", "Aug"]
visitors = [5240, 6110, 8920, 9460]
sales = [61, 74, 70, 66]

`
const branches = `months = ["Apr", "May", "Jun", "Jul"]
visitors = [5630, 5240, 6110, 2790]
open_days = [26, 27, 25, 8]

`
const mix = `table = pd.DataFrame({"members": [320, 580], "others": [680, 1920]},
                     index=["March", "August"])
`

export const unit5: Unit = { title: 'Honest charts', lessons: [
  { id: 'charts-16', title: 'How a chart misleads', summary: 'Chosen windows, counts, two axes', steps: [
    read('You choose the window', 'Every number in a chart can be right, and the chart can still mislead.\n\nStart in February and stop in August, and the museum seems to grow without end. The whole year shows that summer is a season, and autumn takes the visitors away again.\n\nShow enough time before and after.', `${short}
fig, (top, below) = plt.subplots(2, 1, figsize=(4.8, 5.5))
part = months.iloc[1:8]
top.plot(part["name"], part["visitors"])
top.set_title("February to August")
below.plot(months["name"], months["visitors"])
below.set_title("The whole year")`),
    ask('A poster shows ice cave visitors for the three best weeks of the year, with the title "The cave is more popular than ever". What is wrong?', [
      ['The weeks were picked to support the title', 'Right. With only the best weeks, nobody can see whether they are unusual. Show the whole year, or the same weeks of earlier years.'],
      ['Three weeks are too short for a bar chart', 'Bars can show three values. The trouble is how the three were chosen.'],
      ['Nothing, if each number is correct', 'Correct numbers can still give a wrong picture when somebody leaves out the ones that disagree.'] ]),
    fix('This chart starts in February and stops in August. Show all twelve months, start the y axis at 0, and change the title to "Summer is the busy season".', { start: `${short}part = months.iloc[1:8]

${sheet}ax.plot(part["name"], part["visitors"])
ax.set_title("Visitors keep climbing")`, solution: `${short}
${sheet}ax.plot(months["name"], months["visitors"])
ax.set_ylim(bottom=0)
ax.set_title("Summer is the busy season")`, hint: 'Draw the whole table `months`, and use `ax.set_ylim(bottom=0)`.', done: 'The same data tells another story, and this time it is the whole one.' }),
    read('Count or rate?', 'Port Ellery sends the most visitors. It also has many residents.\n\nA **rate** divides by the size of the group, such as visitors per 1,000 residents. It answers "where are we popular?", while the count answers "where do people come from?".\n\nSay which one you show.', `import pandas as pd

${towns}towns["rate"] = towns["visitors"] / towns["residents"] * 1000
print(towns[["town", "rate"]].round())`),
    says('A small town sends 300 visitors from 1,000 residents. A large one sends 900 from 10,000. What does this print?', 'print(300 / 1000 * 1000, 900 / 10000 * 1000)', [
      ['300.0 90.0', 'Right. The large town sends three times as many people, but the small one visits more than three times as often.'],
      ['300.0 900.0', 'The second number is still a count. Per 1,000 residents it is 900 divided by 10.'],
      ['0.3 0.09', 'These are visits per **one** resident. The last step multiplies by 1,000.'] ]),
    write('Where is the museum most popular? Add the column `rate`, visitors per 1,000 residents, sort by it and draw horizontal bars with the highest at the top.\n\nThe title is "Marlow Cove visits most often", and the x label "Visitors per 1,000 residents".', { start: `${both}${towns}`, solution: `${both}${towns}towns["rate"] = towns["visitors"] / towns["residents"] * 1000
towns = towns.sort_values("rate")

${sheet}ax.barh(towns["town"], towns["rate"])
ax.set_title("Marlow Cove visits most often")
ax.set_xlabel("Visitors per 1,000 residents")`, hint: 'First the new column, then `sort_values("rate")`, then `ax.barh`.', done: 'Marlow Cove has 300 and Port Ellery 120. With plain counts you would have sent your posters to the wrong town.', mistakes: [
      [/barh\([^)]*\[["']visitors["']\]/, 'These are the counts. Draw the column `rate`.', `${both}${towns}towns["rate"] = towns["visitors"] / towns["residents"] * 1000
towns = towns.sort_values("rate")
${sheet}ax.barh(towns["town"], towns["visitors"])
ax.set_title("Marlow Cove visits most often")
ax.set_xlabel("Visitors per 1,000 residents")`] ] }),
    read('Two y axes', '`ax.twinx()` puts a second y axis on the right. Two lines then share the picture, but each has its own scale.\n\nWhoever draws it can move each scale until the lines seem to follow each other, or to cross. Readers see a connection that the scales made.\n\nTwo charts above each other are safer.', `${plt}${umbrellas}${sheet}ax.plot(months, visitors)
ax.set_ylim(0, 10000)
other = ax.twinx()
other.plot(months, sales, color="black", linestyle="--")
other.set_ylim(55, 80)
ax.set_title("Which line is which?")`),
    fix('Take the second y axis away. Draw `visitors` in the top chart and `sales` in the lower one, on a figure of 4.8 by 5.5. Both y axes start at 0.\n\nThe titles are "Visitors" and "Umbrellas sold".', { start: `${plt}${umbrellas}${sheet}ax.plot(months, visitors)
other = ax.twinx()
other.plot(months, sales, color="black")`, solution: `${plt}${umbrellas}fig, (top, below) = plt.subplots(2, 1, figsize=(4.8, 5.5))
top.plot(months, visitors)
top.set_ylim(bottom=0)
top.set_title("Visitors")
below.plot(months, sales)
below.set_ylim(bottom=0)
below.set_title("Umbrellas sold")`, hint: '`plt.subplots(2, 1, ...)` gives two axes. Each gets one line, one title and `set_ylim(bottom=0)`.', done: 'Now each line has its own honest chart, and the eye can still compare the months.', must: [{ has: /^(?![\s\S]*twinx)/, why: 'There is still a second y axis. Use two charts from `plt.subplots(2, 1, ...)` in its place.' }] }) ] },

  { id: 'charts-17', title: 'Read and repair', summary: 'Find what is wrong and fix it', steps: [
    read('Questions for any chart', 'Before you trust a chart, yours too, ask:\n\nDo bars start at zero? Is the whole period there? Are the groups of the same size, or should it be a share or a rate? Is the last period finished? Are units and source written? Does the title say more than the numbers do?'),
    { t: 'match', q: 'A colleague brings four charts. What is wrong with each?', rows: [
      { label: 'Bars of two shops, y axis from 900 to 1,000', answer: 'Cut axis', why: 'Bars are read by length, so they must start at zero.' },
      { label: 'This week, still Wednesday, next to the whole of last week', answer: 'Unfinished period', why: 'Three days cannot be compared with six.' },
      { label: 'Complaints from a room with 40 visitors and one with 4,000', answer: 'Count, not rate', why: 'The busy room has more of everything. Compare complaints per 100 visitors.' },
      { label: '"The new sign doubled our sales", with two lines that rise together', answer: 'Title claims a cause', why: 'Rising together does not show that one made the other happen.' } ], bank: ['Cut axis', 'Unfinished period', 'Count, not rate', 'Title claims a cause'], done: 'These four are among the most frequent ones in real reports.' },
    read('Circles and their size', 'In `ax.scatter`, `s` is the **area** of a dot. Twice the value should get twice the area.\n\nIf you square the values first, a value twice as large gets a dot four times as large. The picture then shouts, although every number is right.\n\nWhen you can, show sizes with bars.', `values = [10, 20]
print([v * 20 for v in values])
print([v ** 2 for v in values])`),
    fix('Members come from two villages, 120 from one and 240 from the other. The dots are sized by the **square** of these numbers. Give each dot the size `s` of twice its number.', { start: `${plt}members = [120, 240]
sizes = [n ** 2 / 100 for n in members]

${sheet}ax.scatter(["Reedham", "Saltby"], members, s=sizes)
ax.set_ylim(0, 300)`, solution: `${plt}members = [120, 240]
sizes = [n * 2 for n in members]

${sheet}ax.scatter(["Reedham", "Saltby"], members, s=sizes)
ax.set_ylim(0, 300)`, hint: 'Change the formula in `sizes`: no `**`.', done: 'The second dot now has twice the area of the first, just like its number.', probe: { code: 'print([float(x) for x in ax.collections[0].get_sizes()])', why: 'The dots are in the right places, but their sizes are not twice the numbers of members: 240 and 480.' } }),
    write('July is only 9 days old, with 8 open days, so its total looks like a collapse. Draw bars of the visitors **per open day** for each month.\n\nThe title is "July is the busiest month so far", and the y label "Visitors per open day".', { start: `${plt}${branches}`, solution: `${plt}${branches}per_day = [v / d for v, d in zip(visitors, open_days)]

${sheet}ax.bar(months, per_day)
ax.set_title("July is the busiest month so far")
ax.set_ylabel("Visitors per open day")`, hint: 'Make a new list with `zip(visitors, open_days)`: each total divided by its days.', done: 'July has about 349 visitors per day and June 244. The collapse was only a short month.', mistakes: [
      [/\.bar\(\s*months\s*,\s*visitors/, 'These are the totals, and July has only 9 days. Divide each total by its open days.', `${plt}${branches}${sheet}ax.bar(months, visitors)
ax.set_title("July is the busiest month so far")
ax.set_ylabel("Visitors per open day")`] ] }),
    ask('A line of the archive temperature runs from 18 to 21 degrees, and its y axis starts at 16. A colleague says this cheats, because it does not start at zero. Who is right?', [
      ['The chart is fine: a line is read by its changes, not by its length', 'Right. The zero rule is for bars. Label the axis clearly, and choose limits that match what matters, here a few degrees.'],
      ['The colleague, every axis must start at zero', 'From zero, three degrees would look like a flat line, and the warm afternoon would be hidden.'],
      ['The chart is fine, and bars could start at 16 too', 'Bars cannot. Their length stands for the value, so a cut bar gives a false size.'] ]),
    write('Did members grow from March to August? The counts grew, and so did everybody else. Draw the **share** of members in percent for both months, as bars from 0 to 100.\n\nThe title is "Members were a smaller share in August", and the y label "Members (percent of visits)".', { start: `${both}${mix}`, solution: `${both}${mix}share = table["members"] / (table["members"] + table["others"]) * 100

${sheet}ax.bar(table.index, share)
ax.set_ylim(0, 100)
ax.set_title("Members were a smaller share in August")
ax.set_ylabel("Members (percent of visits)")`, hint: 'Share is members divided by members plus others, times 100. Then `ax.set_ylim(0, 100)`.', done: 'Members went from 320 to 580 visits, but from 32 percent to about 23. Both are true, and you choose by the question.', mistakes: [
      [/\/\s*table\["others"\]/, 'This divides members by the others. A share divides by **all** visits: members plus others.', `${both}${mix}share = table["members"] / table["others"] * 100
${sheet}ax.bar(table.index, share)
ax.set_ylim(0, 100)
ax.set_title("Members were a smaller share in August")
ax.set_ylabel("Members (percent of visits)")`] ] }),
    fix('This chart of complaints has its y axis upside down, so falling complaints look like a rise. Turn it back: from 0 to 40.', { start: `${plt}${sheet}ax.plot(["Spring", "Summer", "Autumn", "Winter"], [31, 24, 17, 9])
ax.set_ylim(40, 0)
ax.set_title("Complaints this year")`, solution: `${plt}${sheet}ax.plot(["Spring", "Summer", "Autumn", "Winter"], [31, 24, 17, 9])
ax.set_ylim(0, 40)
ax.set_title("Complaints this year")`, hint: 'The first number of `set_ylim` is the bottom.', done: 'Readers expect larger numbers to be higher. Turn that around only with a very good reason, and say so on the chart.' }) ] },

  { id: 'charts-18', title: 'Reading seaborn and plotly', summary: 'Two libraries you will meet in other code', steps: [
    read('seaborn: statistics included', 'Colleagues often use **seaborn**, a library on top of matplotlib. You give it a table and column names: `data=`, `x=`, `y=`. `hue=` splits by color.\n\nIt also calculates for you. `sns.barplot` does not show your rows: it shows the **average** of each group, with a thin line for how unsure it is.\n\nThis app has no seaborn, so you read it here.'),
    ask('A colleague wrote this. The column `spent` has many rows for each ticket. What is the height of a bar?', [
      ['The average of `spent` for that ticket', 'Right. `barplot` takes the mean of each group unless somebody asks for another measure. Say "average" in the label.'],
      ['The sum of `spent` for that ticket', 'A sum would need `estimator="sum"`. Without it, seaborn takes the average, and many readers think it is the total.'],
      ['The number of rows for that ticket', 'That is `sns.countplot`, which counts rows.'] ], { code: 'sns.barplot(data=stays, x="ticket", y="spent")' }),
    write('Write the same bars with matplotlib: the average `spent` for each ticket, as bars in the order of `groupby`.\n\nThe y label is "Average euros spent".', { start: get('stays'), solution: `${get('stays')}spent = stays.groupby("ticket")["spent"].mean()

${sheet}ax.bar(spent.index, spent)
ax.set_ylabel("Average euros spent")`, hint: '`groupby` with `mean()`, then `ax.bar` of its index and values.', done: 'What seaborn did in one line, you can now see and check.', mistakes: [
      [/\.(sum|count|median)\(\)/, '`sns.barplot` shows the average. Use `.mean()`.', `${get('stays')}spent = stays.groupby("ticket")["spent"].sum()
${sheet}ax.bar(spent.index, spent)
ax.set_ylabel("Average euros spent")`] ] }),
    { t: 'match', q: 'Which matplotlib chart is closest to each seaborn call?', rows: [
      { label: '`sns.histplot(data=stays, x="minutes")`', answer: '`ax.hist`', why: 'One column, counted into bins.' },
      { label: '`sns.scatterplot(data=days, x="rain", y="umbrellas")`', answer: '`ax.scatter`', why: 'Two numbers, one dot for each row.' },
      { label: '`sns.heatmap(table, cmap="Blues")`', answer: '`ax.imshow`', why: 'A table of numbers as colored squares.' },
      { label: '`sns.countplot(data=stays, x="ticket")`', answer: '`ax.bar` of `value_counts`', why: 'It counts the rows of each group and draws bars.' } ], bank: ['`ax.hist`', '`ax.scatter`', '`ax.imshow`', '`ax.bar` of `value_counts`'], done: 'The names differ, and the questions behind them stay the same.' },
    read('plotly: charts you can touch', '**plotly** draws charts for a web page. Point at a bar and a small box shows its value. You can zoom too.\n\n`px.line(table, x="month", y="visitors", color="room")` draws one line per room. `fig.write_html("chart.html")` saves a page that opens in a browser.\n\nOn paper nobody can point, so write what matters onto the chart.'),
    ask('You send a plotly chart as a printed page. What do the readers lose?', [
      ['The values that appear when you point at a mark', 'Right. Whatever was only in the hover box is gone. Put key numbers and names into the chart.'],
      ['The colors', 'Colors print, unless the printer is black and white. That is why you add shapes or names too.'],
      ['Nothing, paper shows the same as the screen', 'On screen the reader can point and zoom. On paper only what is drawn remains.'] ]),
    write('A colleague drew this with plotly, from a long table with one row per room and month:\n\n`px.line(long, x="month", y="visitors", color="room")`\n\nDraw the same with matplotlib: a pivot table, then `.plot(ax=ax)`. Title it "Visitors per room".', { files: { 'long.csv': 'month,room,visitors\n1,Whales,1010\n1,Lighthouses,300\n2,Whales,1120\n2,Lighthouses,330\n3,Whales,1350\n3,Lighthouses,380\n' }, start: `${both}long = pd.read_csv("long.csv")\n`, solution: `${both}long = pd.read_csv("long.csv")
wide = long.pivot_table(index="month", columns="room", values="visitors")

${sheet}wide.plot(ax=ax)
ax.set_title("Visitors per room")`, hint: '`index="month"`, `columns="room"`, `values="visitors"`, then `wide.plot(ax=ax)`.', done: 'plotly and seaborn take a long table and `color=` or `hue=`. With pandas you make one column per line.', mistakes: [
      [/long\.plot\(/, 'The long table has all visitors in one column, so you get one zigzag line. Use `pivot_table` first.', `${both}long = pd.read_csv("long.csv")
${sheet}long.plot(x="month", y="visitors", ax=ax)
ax.set_title("Visitors per room")`] ] }) ] },
] }
