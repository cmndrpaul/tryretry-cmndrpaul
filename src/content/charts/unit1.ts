import { chain } from '../chain.ts'
import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { both, get, look, plt, sheet } from './data.ts'

const twelve = 'visitors = [3120, 3480, 4210, 5630, 5240, 6110,\n            8920, 9460, 5380, 4870, 2950, 3310]\n'
const tickets = 'kinds = ["Day ticket", "Member", "School"]\nsold = [212, 74, 48]\n\n'
const week = `days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
visitors = [0, 137, 139, 151, 182, 308, 351]

`
const archive = `hours = [0, 3, 6, 9, 12, 15, 18, 21]
degrees = [18.4, 18.2, 18.1, 18.6, 19.5, 20.3, 19.8, 18.9]

`
const many = `import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(3)
minutes = rng.normal(90, 25, 3000)
spent = 3 + minutes * 0.08 + rng.normal(0, 2, 3000)

`

export const unit1: Unit = { title: 'A chart answers a question', lessons: [
  { id: 'charts-1', title: 'The question comes first', summary: 'One question, one figure, one drawing area', steps: [
    read('Why draw at all?', 'You now work for the Tidemark Museum, a museum about the sea. Its director, Nadia Osei, asks you things such as: "When do people come?"\n\nA table gives exact numbers. A chart shows the **shape**: what is big, what grows, what is strange.\n\nRun the example. Which of the two answers the question faster? Write the question down before you draw. A chart without a question is decoration.', `${plt}${twelve}
print(visitors)

fig, ax = plt.subplots()
ax.plot(range(1, 13), visitors)
ax.set_title("Visitors in each month of 2025")
ax.set_xlabel("Month")`),
    ask('Nadia asks: "How many people came in August?" What do you give her?', [
      ['One sentence with the number', 'Right. The answer is a single number, 9,460. A chart is for many numbers that belong together.'],
      ['A line chart of the whole year', 'She would have to find August and guess the value from the axis. A chart is good for the shape of many numbers, not for one exact value.'],
      ['A table with all twelve months', 'The answer is in there, but she has to look for it among eleven numbers that she did not ask for.'] ]),
    read('Figure and axes', '**matplotlib** is the library for charts, and everybody imports a part of it as `plt`.\n\n`plt.subplots()` gives you two things. `fig` is the **figure**, the whole sheet of paper. `ax` is the **axes**: one drawing area on the sheet, with its own scales.\n\nYou draw on `ax`, and you write its title and labels there too. `ax.bar` takes the names first, then the numbers.', `${plt}${tickets}fig, ax = plt.subplots()
ax.bar(kinds, sold)
ax.set_title("Tickets on Saturday")
ax.set_ylabel("Tickets")`),
    gap('Draw the visitors of two days as bars.', `import matplotlib.pyplot as plt
fig, ax = plt.___()
___.bar(["Sat", "Sun"], [308, 351])
ax.___("Visitors on the weekend")`, 'These three lines are in nearly every chart that you will draw.', [
      [['subplots', 'It gives the figure and the axes.'], ['subplot', 'Without the s, it is another function. It gives only one thing, so Python cannot fill both `fig` and `ax`.'], ['figure', '`plt.figure()` gives an empty sheet without a drawing area, and only one thing, not two.']],
      [['ax', 'You draw on the axes.'], ['fig', 'The figure is only the sheet of paper. It has no `bar`.'], ['plt', 'Without `ax`, matplotlib uses the area it worked on last. With one chart that works, with four you lose track. In this course you always say which one.']],
      [['set_title', 'On `ax`, these names begin with `set_`.'], ['title', '`ax.title` is the title object itself, not a function that you can call.'], ['set_name', 'The axes has no function with this name.']] ]),
    read('On your own computer: plt.show()', 'In this app, the chart appears by itself. On your own computer you must ask for it: `plt.show()` opens a window, and the program waits there until you close it.\n\nWithout this line, the program ends and you see nothing, not even an error.\n\nWrite it **once, at the very end**. It shows what is drawn at that moment and then puts the figure away.', `${plt}${tickets}fig, ax = plt.subplots()
ax.bar(kinds, sold)
ax.set_title("Tickets on Saturday")
plt.show()`),
    fix('A colleague, Tomas, says: "The window opens, but the chart is empty." Move one line, so that the bars and the title are shown.', { start: `${plt}${tickets}fig, ax = plt.subplots()
plt.show()
ax.bar(kinds, sold)
ax.set_title("Tickets on Saturday")`, solution: `${plt}${tickets}fig, ax = plt.subplots()
ax.bar(kinds, sold)
ax.set_title("Tickets on Saturday")
plt.show()`, hint: 'What is on the sheet at the moment when the window opens?', done: 'First draw, then show. If a chart is empty, look for a `plt.show()` that comes too early.', mistakes: [
      [/plt\.show\(\)[\s\S]*ax\./, '`plt.show()` still comes before some of the drawing. What is drawn after it, nobody sees. Put it on the last line.', `${plt}${tickets}fig, ax = plt.subplots()
ax.bar(kinds, sold)
plt.show()
ax.set_title("Tickets on Saturday")`] ] }),
    write('When is the front desk busy? Draw the visitors of each day as bars, with the title "Visitors last week" and the y label "Visitors".', { start: `${plt}${week}`, solution: `${plt}${week}${sheet}ax.bar(days, visitors)
ax.set_title("Visitors last week")
ax.set_ylabel("Visitors")`, hint: 'First `fig, ax = plt.subplots()`. Then the bars, the title and the label, all on `ax`.', done: 'The weekend stands out at once, and so does Monday: the museum is closed. That was the question.', mistakes: [
      [/ax\.(title|ylabel|set_title|set_ylabel)\s*=[^=]/, 'A title and a label are set by calling a function: `ax.set_title("...")`. Do not use `=` here.', `${plt}${week}${sheet}ax.bar(days, visitors)
ax.set_title = "Visitors last week"
ax.set_ylabel = "Visitors"`],
      [/\.bar\(\s*visitors\s*,/, 'The names come first, then the numbers: `ax.bar(days, visitors)`.', `${plt}${week}${sheet}ax.bar(visitors, days)
ax.set_title("Visitors last week")
ax.set_ylabel("Visitors")`] ] }),
    write('The columns of a pandas table work in the same way as lists.\n\nRead `rooms.csv` into `rooms`. Draw the visitors of only the **two** most visited rooms as bars, most visited first. The title is "Two favorite rooms".', { start: both, solution: `${get('rooms')}top = rooms.nlargest(2, "visitors")

${sheet}ax.bar(top["room"], top["visitors"])
ax.set_title("Two favorite rooms")`, hint: '`rooms.nlargest(2, "visitors")` gives you a small table. Then use its two columns.', done: 'The chart is only the last step. Most of the work is choosing the right rows, and you know how from pandas.', mistakes: [
      [/\.bar\(\s*rooms\[/, 'You drew all six rooms. Draw the columns of the small table with the two largest.', `${get('rooms')}top = rooms.nlargest(2, "visitors")
${sheet}ax.bar(rooms["room"], rooms["visitors"])
ax.set_title("Two favorite rooms")`],
      [/\.head\(\s*2\s*\)(?![\s\S]*sort)(?<!sort[\s\S]*)/, '`head(2)` takes the first two rows of the file, not the largest. Use `nlargest(2, "visitors")`.', `${get('rooms')}top = rooms.head(2)
${sheet}ax.bar(top["room"], top["visitors"])
ax.set_title("Two favorite rooms")`] ] }) ] },

  { id: 'charts-2', title: 'Bars compare groups', summary: 'Sorted, lying down, and always from zero', steps: [
    read('Bars that lie down', 'Bars answer: "Which group is bigger, and by how much?" Under upright bars, long names run into each other. `ax.barh` lays the bars down, so every name has a line of its own.\n\nCareful with the direction: matplotlib counts from the bottom up. The **first** row of the table is the **lowest** bar.', `${get('rooms')}print(rooms["room"].tolist())

${sheet}ax.barh(rooms["room"], rooms["visitors"])
ax.set_title("Visitors in May")
ax.set_xlabel("Visitors")`),
    ask('You draw a table with `ax.barh`, and the longest bar should be at the top. How do you sort the table?', [
      ['The smallest first, which is the normal order of `sort_values`', 'Right. The first row becomes the lowest bar, so the last and largest row ends up at the top.'],
      ['The largest first, with `ascending=False`', 'Then the largest is drawn first, and that is at the bottom. This is right for upright bars, which go from left to right.'],
      ['It does not matter, since matplotlib sorts the bars', 'matplotlib never sorts. It draws the rows in the order in which you give them.'] ]),
    write('Draw all rooms from `rooms.csv` as horizontal bars, with the longest bar at the **top**. The title is "Whales come first", and the x label is "Visitors in May".', { start: get('rooms'), solution: `${get('rooms')}rooms = rooms.sort_values("visitors")

${sheet}ax.barh(rooms["room"], rooms["visitors"])
ax.set_title("Whales come first")
ax.set_xlabel("Visitors in May")`, hint: 'Sort the table before you draw. Which row becomes the lowest bar?', done: 'Now the eye goes down one straight list, and nobody has to jump around to find the second place.', mistakes: [
      [/ascending\s*=\s*False(?![\s\S]*invert_yaxis)/, 'The first row is the lowest bar, so now the largest is at the bottom. Leave out `ascending=False`.', `${get('rooms')}rooms = rooms.sort_values("visitors", ascending=False)
${sheet}ax.barh(rooms["room"], rooms["visitors"])
ax.set_title("Whales come first")
ax.set_xlabel("Visitors in May")`],
      [/^\s*rooms\.sort_values\([^)]*\)\s*$/m, '`sort_values` returns a new table, and nobody kept it. Write `rooms = rooms.sort_values(...)`.', `${get('rooms')}rooms.sort_values("visitors")
${sheet}ax.barh(rooms["room"], rooms["visitors"])
ax.set_title("Whales come first")
ax.set_xlabel("Visitors in May")`],
      [/^(?=[\s\S]*\.barh\()(?![\s\S]*(sort|nlargest|nsmallest))/, 'The bars are in the order of the file. Sort the table by `visitors` first.', `${get('rooms')}${sheet}ax.barh(rooms["room"], rooms["visitors"])
ax.set_title("Whales come first")
ax.set_xlabel("Visitors in May")`] ] }),
    ask('Which of these bars should you **not** sort by size?', [
      ['Visitors by age group: 0 to 12, 13 to 25, 26 to 60, over 60', 'Right. Ages have an order of their own, like weekdays, months and clothing sizes. If you sort them by size, readers can no longer see how it changes with age.'],
      ['Visitors by home town', 'Towns have no natural order, so the size is the best one.'],
      ['Postcards sold by picture', 'Pictures have no natural order. Sort them, and the favorite is easy to find.'] ]),
    read('Why bars start at zero', 'We read a bar by its **length**. If the axis starts at 4,000, most of each bar is cut away, and what is left has the wrong length.\n\n`ax.set_ylim(4000, 4500)` sets both ends of the y axis. With bars, that is nearly always a mistake. Below, August looks three times as high as July. In truth it is 5 percent more.', `${plt}months = ["July", "August"]
members = [4100, 4300]

fig, ax = plt.subplots()
ax.bar(months, members)
ax.set_ylim(4000, 4350)
ax.set_title("Members of the museum")
print(round((4300 / 4100 - 1) * 100), "percent more")`),
    says('The axis starts at 4000. How many times as long does the bar of August look?', `july, august = 4100, 4300
start = 4000
print((august - start) / (july - start), round(august / july, 2))`, [
      ['3.0 1.05', 'Right. 300 above the cut against 100 above the cut looks like three times as much. The real numbers differ by 5 percent.'],
      ['1.05 1.05', 'That would be true for bars that start at 0. The cut takes 4000 away from both, and that changes how they compare.'],
      ['1.05 3.0', 'It is the other way round. The **picture** says 3, and the numbers say 1.05.'] ]),
    fix('This poster says that Sunday is far ahead of Saturday. Make it honest: let the y axis start at 0, and keep the upper end at 360.', { start: `${plt}${sheet}ax.bar(["Fri", "Sat", "Sun"], [282, 308, 351])
ax.set_ylim(270, 360)
ax.set_title("Visitors on the long weekend")`, solution: `${plt}${sheet}ax.bar(["Fri", "Sat", "Sun"], [282, 308, 351])
ax.set_ylim(0, 360)
ax.set_title("Visitors on the long weekend")`, hint: 'The first number in `set_ylim` is the lower end.', done: 'Without `set_ylim`, bars start at 0 by themselves. If you ever cut an axis under bars, you had to do it on purpose.', mistakes: [
      [/^(?![\s\S]*(360|ylim\s*\(\s*top))/, 'The upper end should stay at 360. Write `ax.set_ylim(0, 360)`.', `${plt}${sheet}ax.bar(["Fri", "Sat", "Sun"], [282, 308, 351])
ax.set_ylim(0, 1000)
ax.set_title("Visitors on the long weekend")`] ] }),
    write('How many visits did each kind of ticket bring in the week of `stays.csv`? The file has one row for each visit.\n\nCount the rows for each `ticket`, and draw the counts as horizontal bars, longest at the top. The title is "Day tickets lead", and the x label is "Visits".', { start: get('stays'), solution: `${get('stays')}count = stays["ticket"].value_counts().sort_values()

${sheet}ax.barh(count.index, count)
ax.set_title("Day tickets lead")
ax.set_xlabel("Visits")`, hint: '`value_counts()` gives a Series with the tickets as index. Draw `count.index` against `count`.', done: 'From a file to a chart in four lines: count, sort, draw, label.', mistakes: [
      [/value_counts\(\)(?!\s*\.)(?![\s\S]*(sort|invert_yaxis|\[::-1\]))/, '`value_counts` puts the largest first, and the first bar is the lowest. Add `.sort_values()`.', `${get('stays')}count = stays["ticket"].value_counts()
${sheet}ax.barh(count.index, count)
ax.set_title("Day tickets lead")
ax.set_xlabel("Visits")`],
      [/barh\(\s*stays\["ticket"\]/, 'This draws one bar for each of the 90 rows, on top of each other. Count the rows first with `value_counts()`.', `${get('stays')}${sheet}ax.barh(stays["ticket"], stays["minutes"])
ax.set_title("Day tickets lead")
ax.set_xlabel("Visits")`] ] }) ] },

  { id: 'charts-3', title: 'Lines show change', summary: 'Order, gaps between points, and the zero', steps: [
    read('From point to point', 'A line answers: "How does it change?" `ax.plot(x, y)` puts a point for each pair and connects them **in the order of the rows**.\n\nThe line says that something lies between two points, such as the hours between two measurements. `marker="o"` also draws the points, so everybody sees what was really measured.', `${plt}${archive}${sheet}ax.plot(hours, degrees, marker="o")
ax.set_title("Temperature in the archive")
ax.set_xlabel("Hour of the day")
ax.set_ylabel("Degrees Celsius")`),
    ask('Why is a line wrong for the visitors of the six rooms?', [
      ['There is nothing between Lighthouses and Shipwrecks', 'Right. The line would show a rise or a fall from one room to the next, and that changes whenever you sort the rooms in another way. Use bars.'],
      ['A line cannot have words on its axis', 'It can, matplotlib would draw it. It is the meaning that is wrong.'],
      ['Six points are too few for a line', 'Six months in a row make a good line. The number of points is not the problem.'] ]),
    write('Draw the visitors of the first six months of the year as a line with a marker "o" on each point. The title is "Visitors are up since winter", and the y label is "Visitors".', { start: `${plt}months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
visitors = [3120, 3480, 4210, 5630, 5240, 6110]

`, solution: `${plt}months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
visitors = [3120, 3480, 4210, 5630, 5240, 6110]

${sheet}ax.plot(months, visitors, marker="o")
ax.set_title("Visitors are up since winter")
ax.set_ylabel("Visitors")`, hint: '`ax.plot` takes the x values, then the y values. The marker is one more setting.', done: 'The small step down in May is easy to see too. A good title does not hide it, and nobody can say that you did.', must: [{ has: /marker\s*=|visitors\s*,\s*""/, why: 'The line is right. Add `marker="o"`, so that the six real values can be seen.' }], mistakes: [
      [/\.bar\(/, 'These are bars. The question is how it changes over time, so use `ax.plot`.', `${plt}months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
visitors = [3120, 3480, 4210, 5630, 5240, 6110]
${sheet}ax.bar(months, visitors)
ax.set_title("Visitors are up since winter")
ax.set_ylabel("Visitors")`] ] }),
    read('Two lines and their names', 'Call `ax.plot` once for each line. Give each one a `label`, and then call `ax.legend()`, which draws a small box with the names. Without `ax.legend()`, the labels are stored but never shown.\n\n`linestyle="--"` makes a dashed line. That helps when somebody prints your chart in black and white.', `${plt}months = ["May", "Jun", "Jul", "Aug"]
${sheet}ax.plot(months, [5240, 6110, 8920, 9460], label="2025")
ax.plot(months, [4310, 4900, 7150, 7820], label="2024",
        linestyle="--")
ax.legend()
ax.set_title("Visitors in summer")`),
    gap('Name both lines and show the names.', `import matplotlib.pyplot as plt
fig, ax = plt.subplots()
ax.plot([9, 12, 15], [20, 64, 41], ___="Saturday")
ax.plot([9, 12, 15], [12, 30, 38], ___="Tuesday")
ax.___()`, 'If a legend stays empty, the labels are missing. If there is no legend, the last line is missing.', [
      [['label', 'The name of this line.'], ['name', '`ax.plot` has no setting called name, and stops with an error.'], ['title', 'A title belongs to the whole chart, not to one line.']],
      [['label', 'Every line needs its own name.'], ['legend', '`legend` is the box. The name of one line is its `label`.'], ['text', '`ax.plot` has no setting called text.']],
      [['legend', 'It collects the labels and draws the box.'], ['label', 'The axes has no function with this name.'], ['show_labels', 'No such function exists. It is called `legend`.']] ]),
    fix('This should show how the queue at the entrance grows and shrinks. The line runs back and forth, because Tomas wrote the hours down in a mixed order. Repair it: sort the table by `hour` before you draw.', { start: `${both}queue = pd.DataFrame({
    "hour": [12, 9, 15, 10, 14, 11, 13],
    "people": [38, 4, 19, 12, 27, 30, 35],
})

${sheet}ax.plot(queue["hour"], queue["people"], marker="o")
ax.set_title("People waiting at the entrance")`, solution: `${both}queue = pd.DataFrame({
    "hour": [12, 9, 15, 10, 14, 11, 13],
    "people": [38, 4, 19, 12, 27, 30, 35],
})
queue = queue.sort_values("hour")

${sheet}ax.plot(queue["hour"], queue["people"], marker="o")
ax.set_title("People waiting at the entrance")`, hint: 'Sort the whole table, so that each number stays with its hour.', done: 'A line that runs backwards nearly always means: the rows are not sorted.', mistakes: [
      [/sorted\(|\["(hour|people)"\]\.sort_values/, 'If you sort a single column, the hours lose their partners. Sort the whole table: `queue = queue.sort_values("hour")`.', `${both}queue = pd.DataFrame({
    "hour": [12, 9, 15, 10, 14, 11, 13],
    "people": [38, 4, 19, 12, 27, 30, 35],
})
${sheet}ax.plot(sorted(queue["hour"]), queue["people"], marker="o")
ax.set_title("People waiting at the entrance")`],
      [/^\s*queue\.sort_values\([^)]*\)\s*$/m, 'The sorted table was made, but nobody kept it. Write `queue = queue.sort_values("hour")`.', `${both}queue = pd.DataFrame({
    "hour": [12, 9, 15, 10, 14, 11, 13],
    "people": [38, 4, 19, 12, 27, 30, 35],
})
queue.sort_values("hour")
${sheet}ax.plot(queue["hour"], queue["people"], marker="o")
ax.set_title("People waiting at the entrance")`],
      [/sort_values\(\s*(by\s*=\s*)?["']people/, 'A line over time needs the time in order. Sort by `hour`, not by `people`.', `${both}queue = pd.DataFrame({
    "hour": [12, 9, 15, 10, 14, 11, 13],
    "people": [38, 4, 19, 12, 27, 30, 35],
})
queue = queue.sort_values("people")
${sheet}ax.plot(queue["hour"], queue["people"], marker="o")
ax.set_title("People waiting at the entrance")`] ] }),
    read('A line may leave out the zero', 'We read a line by its **rise and fall**, not by its length. So its axis may start where the data lives.\n\nOld paper needs a steady 18 to 20 degrees. From 0, the line looks flat and the warm afternoon is hidden. From 16 to 22, you see it.\n\nChoose limits that mean something, and write the unit next to the axis, so that nobody takes 2 degrees for a disaster.', `${plt}${archive}${sheet}ax.plot(hours, degrees, marker="o")
ax.set_ylim(0, 22)
ax.set_title("From 0, nothing seems to happen")
ax.set_ylabel("Degrees Celsius")`),
    write('Draw the archive temperature so that the warm afternoon can be seen. The y axis goes from 16 to 22.\n\nThe title is "The archive gets warm at 15:00", the x label "Hour of the day", and the y label "Degrees Celsius".', { start: `${plt}${archive}`, solution: `${plt}${archive}${sheet}ax.plot(hours, degrees)
ax.set_ylim(16, 22)
ax.set_title("The archive gets warm at 15:00")
ax.set_xlabel("Hour of the day")
ax.set_ylabel("Degrees Celsius")`, hint: '`ax.set_ylim(low, high)` sets both ends.', done: 'The paper is fine up to 20 degrees, and at 15:00 it was 20.3. Now the technician knows when to look.', mistakes: [
      [/set_xlim\(\s*16/, 'That is the x axis, the hours. The temperature is on the y axis: `ax.set_ylim(16, 22)`.', `${plt}${archive}${sheet}ax.plot(hours, degrees)
ax.set_xlim(16, 22)
ax.set_title("The archive gets warm at 15:00")
ax.set_xlabel("Hour of the day")
ax.set_ylabel("Degrees Celsius")`],
      [/^(?=[\s\S]*\.plot\()(?![\s\S]*(ylim|set\())/, 'matplotlib chose its own limits. Set them with `ax.set_ylim(16, 22)`, so that next week\'s chart has the same ones.', `${plt}${archive}${sheet}ax.plot(hours, degrees)
ax.set_title("The archive gets warm at 15:00")
ax.set_xlabel("Hour of the day")
ax.set_ylabel("Degrees Celsius")`] ] }) ] },

  { id: 'charts-4', title: 'Two numbers, one dot', summary: 'Scatter charts, causes, and too many dots', steps: [
    read('Do they go together?', 'A **scatter chart** answers: "When one number is high, is the other one high too?" Each dot is one row, here one day. `ax.scatter` takes the numbers for the x axis, then those for the y axis.\n\nA cloud that rises to the right: they go up together. A cloud that falls: one goes up when the other goes down. A round cloud: no connection to see.', `${get('days')}${sheet}ax.scatter(days["visitors"], days["shop"])
ax.set_title("Busy days fill the museum shop")
ax.set_xlabel("Visitors on a day")
ax.set_ylabel("Income of the shop (euros)")`),
    write('A museum has a roof. So do more people come when it rains?\n\nDraw one dot for each day in `days.csv`: the `rain` on the x axis, the `visitors` on the y axis. The title is "More people on rainy days", the x label "Rain (mm)", and the y label "Visitors".', { start: get('days'), solution: `${get('days')}
${sheet}ax.scatter(days["rain"], days["visitors"])
ax.set_title("More people on rainy days")
ax.set_xlabel("Rain (mm)")
ax.set_ylabel("Visitors")`, hint: 'The first list goes to the x axis, the second to the y axis.', done: 'The cloud rises to the right. On dry days, the dots stand in one tall column: these are quiet weekdays and full weekends. Rain is not the only reason.', mistakes: [
      [/scatter\(\s*(x\s*=\s*)?days\["visitors"\]\s*,\s*(y\s*=\s*)?days\["rain"\]/, 'The two axes are the wrong way round. What you think is the reason, the rain, goes on the x axis and comes first.', `${get('days')}${sheet}ax.scatter(days["visitors"], days["rain"])
ax.set_title("More people on rainy days")
ax.set_xlabel("Rain (mm)")
ax.set_ylabel("Visitors")`],
      [/ax\.plot\(\s*days\["rain"\]\s*,\s*days\["visitors"\]\s*\)/, '`ax.plot` connects the days with a line, and that makes a wild zigzag. Use `ax.scatter`.', `${get('days')}${sheet}ax.plot(days["rain"], days["visitors"])
ax.set_title("More people on rainy days")
ax.set_xlabel("Rain (mm)")
ax.set_ylabel("Visitors")`] ] }),
    read('Together is not because', 'On days with many visitors, people also forget more umbrellas. Do umbrellas bring visitors? No. The **rain** brings both.\n\nA scatter chart shows that two things go together. It never shows **why**. There may be a third thing behind both, or it may be chance.\n\nSo write "rise together", and not "leads to", unless you have more proof than a chart.', `${get('days')}${sheet}ax.scatter(days["umbrellas"], days["visitors"])
ax.set_title("They rise together")
ax.set_xlabel("Umbrellas in the lost property box")
ax.set_ylabel("Visitors")`),
    ask('Visitors who take the audio guide stay longer. The shop wants to print: "The audio guide makes people stay longer." What do you say?', [
      ['People who love the museum may take the guide **and** stay longer', 'Right. A third thing, their interest, may stand behind both. To find out, you could give the guide to some visitors by chance, and compare.'],
      ['It is proven, if the dots lie close to a line', 'A close connection is still only a connection. Umbrellas and rain lie close together too, and umbrellas do not make rain.'],
      ['It is wrong, the guide has no effect', 'You do not know that either. The chart leaves the question open.'] ]),
    read('Too many dots', 'With thousands of dots, the cloud becomes one dark spot. You cannot see where most of them are.\n\nMake them small with `s`, and let the light through with `alpha`: 1 is solid, 0.1 is nearly clear. Where many dots lie on top of each other, it gets darker.\n\nThe example makes 3,000 visits with random numbers. The seed `3` gives everybody the same ones.', `${many}${sheet}ax.scatter(minutes, spent, s=12, alpha=0.15)
ax.set_title("3,000 visits, and the middle is dark")
ax.set_xlabel("Minutes in the museum")
ax.set_ylabel("Euros spent")`),
    ...chain('', [{ t: 'build', q: 'The 3,000 dots hide each other. Draw them again on `ax`, with a size `s` of 15 or less, and with an `alpha` between 0.05 and 0.3.\n\nThe title is "Longer visits, more spending".', given: many + sheet, start: 'ax.scatter(minutes, spent)\nax.set_title("Longer visits, more spending")', solution: 'ax.scatter(minutes, spent, s=10, alpha=0.1)\nax.set_title("Longer visits, more spending")', hint: 'Two more settings inside the brackets of `ax.scatter`.', done: 'Try a few values of `alpha` and look. There is no rule, only what you can see.', checks: [
      look('Draws all 3,000 visits once', 'Draw `minutes` on the x axis and `spent` on the y axis, in one call of `ax.scatter`.', 'print([len(c.get_offsets()) for c in ax.collections], [round(float(c.get_offsets()[0][0]), 3) for c in ax.collections])', 'ax.scatter(minutes[:300], spent[:300], s=10, alpha=0.1)\nax.set_title("Longer visits, more spending")'),
      look('Small dots that let light through', 'Give `s` a value of 15 or less, and `alpha` a value from 0.05 to 0.3. Without `s`, a dot has about 36 to 49.', 'a = [c.get_alpha() if c.get_alpha() is not None else float(c.get_facecolor()[0][3]) for c in ax.collections]\nprint([bool(max(c.get_sizes()) <= 15) for c in ax.collections], [bool(0.049 <= x <= 0.301) for x in a])', 'ax.scatter(minutes, spent, alpha=0.1)\nax.set_title("Longer visits, more spending")'),
      look('Has the title', 'The title is "Longer visits, more spending".', 'print(chart_text("title"))', 'ax.scatter(minutes, spent, s=10, alpha=0.1)') ] }]),
    gap('Another way: count the dots in small squares, and color each square by its count. This is called a 2D histogram.', `${many}${sheet}counts, xs, ys, image = ax.___(minutes, spent, ___=30)
fig.___(image, label="Visits")`, 'With a million rows, this still works, and the picture stays small. The bar at the side tells what the colors mean.', [
      [['hist2d', 'It counts the dots in each square.'], ['scatter', '`scatter` draws every single dot. It counts nothing, and it knows no `bins`.'], ['hist', '`hist` counts one list of numbers. For two numbers at once, use `hist2d`.']],
      [['bins', '30 columns and 30 rows of squares.'], ['alpha', '`alpha` lets the light through. How many squares there are is set with `bins`.'], ['s', '`s` is the size of a dot in a scatter chart.']],
      [['colorbar', 'A scale that tells which color stands for how many.'], ['legend', 'A legend names lines and groups. For a scale of colors, you need `colorbar`.'], ['savefig', 'That saves the picture into a file.']] ]),
    write('Members spend less in the shop than people with a day ticket. Do they also stay for a shorter time?\n\nDraw two groups of dots on one `ax`, first "Day ticket", then "Member". `minutes` is on the x axis and `spent` on the y axis. Give each group its ticket as `label`, and show a legend. The title is "Short visits, small purchases".', { start: `${get('stays')}
`, solution: `${get('stays')}
${sheet}for kind in ["Day ticket", "Member"]:
    part = stays[stays["ticket"] == kind]
    ax.scatter(part["minutes"], part["spent"], label=kind)
ax.set_title("Short visits, small purchases")
ax.legend()`, hint: 'In a loop over the two names: filter the table, then `ax.scatter(..., label=kind)`. The legend comes once, after the loop.', done: 'Two clouds with a gap between them. Two dots at the top are far from all others: look at such rows, before you believe an average.', mistakes: [
      [/^(?=[\s\S]*\.scatter\()(?![\s\S]*legend\()/, 'Nobody knows which color is which. Call `ax.legend()` after the loop.', `${get('stays')}${sheet}for kind in ["Day ticket", "Member"]:
    part = stays[stays["ticket"] == kind]
    ax.scatter(part["minutes"], part["spent"], label=kind)
ax.set_title("Short visits, small purchases")`],
      [/for[\s\S]*:\s*\n\s+(fig, ax = )?.*plt\.subplots/, '`plt.subplots()` inside the loop starts a new sheet for each group. Put it before the loop.', `${get('stays')}for kind in ["Day ticket", "Member"]:
    fig, ax = plt.subplots()
    part = stays[stays["ticket"] == kind]
    ax.scatter(part["minutes"], part["spent"], label=kind)
ax.set_title("Short visits, small purchases")
ax.legend()`],
      [/scatter\(\s*stays\[/, 'This draws all visits, the schools too. Filter the rows of each ticket first.', `${get('stays')}${sheet}ax.scatter(stays["minutes"], stays["spent"], label="Day ticket")
ax.set_title("Short visits, small purchases")
ax.legend()`] ] }) ] },
] }
