import { chain } from '../chain.ts'
import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { get, look, plt, sheet } from './data.ts'

const readMonths = get('months', 'month')
const readDays = get('days', 'date')
const short = `${readMonths}months["name"] = months["month"].dt.strftime("%b")\n`
const hourly = `hours = [10, 12, 14, 16]
inside = [90, 334, 290, 130]

`
const kindLoop = `${get('stays')}kinds = ["Member", "School", "Day ticket"]\n`

const report = `import matplotlib.pyplot as plt
import pandas as pd

months = pd.read_csv("months.csv", parse_dates=["month"])
rooms = pd.read_csv("rooms.csv")
days = pd.read_csv("days.csv", parse_dates=["date"])
`

export const unit6: Unit = { title: 'The report', lessons: [
  { id: 'charts-19', title: 'Save your charts', summary: 'PNG, PDF, sharpness and closing', steps: [
    read('A file you can send', 'A window on your screen cannot go into an email. `fig.savefig("name.png")` writes the figure into a file.\n\n`dpi` means dots per inch. The picture is as many pixels wide as the inches times the dpi: 4.8 inches at 200 gives 960 pixels.\n\nThis app keeps the file for one run only. On your computer it stays in the folder.', `${plt}${hourly}${sheet}ax.bar(hours, inside)
ax.set_title("People inside on Saturday")
fig.savefig("saturday.png", dpi=200)
print(plt.imread("saturday.png").shape[:2])`),
    says('What does this print? `imread` gives the height first, then the width, in pixels.', `import matplotlib.pyplot as plt
fig, ax = plt.subplots(figsize=(4, 3))
fig.savefig("small.png", dpi=100)
print(plt.imread("small.png").shape[:2])`, [
      ['(300, 400)', 'Right. The height is 3 times 100 and the width 4 times 100.'],
      ['(400, 300)', '`figsize` takes the width first, but the picture array lists its rows, the height, first.'],
      ['(3, 4)', 'These are inches. The file holds pixels: inches times dpi.'] ]),
    write('Draw the rooms of `rooms.csv` as horizontal bars, longest at the top, with the title "Visitors by room". Save the figure as `rooms.png` with a dpi of 200.', { start: get('rooms'), solution: `${get('rooms')}rooms = rooms.sort_values("visitors")

${sheet}ax.barh(rooms["room"], rooms["visitors"])
ax.set_title("Visitors by room")
fig.savefig("rooms.png", dpi=200)`, hint: 'The last line is `fig.savefig("rooms.png", dpi=200)`.', done: 'The file is ready to go into a slide or an email.', probe: { code: 'import os\nimport matplotlib.pyplot as plt\nprint(os.path.exists("rooms.png") and plt.imread("rooms.png").shape[1] > 850)', why: 'The chart is right, but no file `rooms.png` with enough pixels was saved. Use `fig.savefig("rooms.png", dpi=200)`.' } }),
    read('PNG, PDF and the order', 'A **PNG** is made of pixels. Enlarged a lot, it gets blurry. A **PDF** or **SVG** keeps shapes, so it stays sharp at any size. The ending of the name picks the kind.\n\n`bbox_inches="tight"` cuts the file close around the drawing, and keeps texts at the edge inside.\n\nSave **before** `plt.show()`.', `${plt}${hourly}${sheet}ax.plot(hours, inside, marker="o")
fig.savefig("day.pdf", bbox_inches="tight")
fig.savefig("day.png", dpi=200, bbox_inches="tight")
print("saved")`),
    ask('The printer makes a poster that is two meters wide. Which file do you send?', [
      ['A PDF of the chart', 'Right. A PDF stores lines and letters as shapes, so they stay sharp at any size.'],
      ['A PNG saved with the default dpi', 'That has only a few hundred pixels across. On two meters, each one becomes a visible block.'],
      ['A photo of your screen', 'A photo has the pixels of your screen and the reflections too. Save from the program.'] ]),
    fix('On Tomas\'s computer, `day.png` is empty. The picture was saved after `plt.show()`, and by then the chart was gone. Move one line.', { start: `${plt}${hourly}${sheet}ax.plot(hours, inside)
ax.set_title("People inside on Saturday")
plt.show()
plt.savefig("day.png")`, solution: `${plt}${hourly}${sheet}ax.plot(hours, inside)
ax.set_title("People inside on Saturday")
plt.savefig("day.png")
plt.show()`, hint: 'Which of the two should come first, saving or showing?', done: 'Save first, show last. With `fig.savefig` you also name the figure that you mean.', probe: { code: 'import matplotlib.pyplot as plt\nprint(bool(plt.imread("day.png")[..., :3].std() > 0.02))', why: 'The file `day.png` is still blank or missing. Save the figure before `plt.show()`.' } }),
    write('Make one histogram picture for each kind of ticket. In the loop over `kinds`: a new figure, the `minutes` of that kind with bins `range(0, 181, 20)`, the kind as title, save it as `f"{kind}.png"`, and close it with `plt.close(fig)`.', { start: kindLoop, solution: `${kindLoop}
for kind in kinds:
    part = stays[stays["ticket"] == kind]
    fig, ax = plt.subplots()
    ax.hist(part["minutes"], bins=range(0, 181, 20))
    ax.set_title(kind)
    fig.savefig(f"{kind}.png")
    plt.close(fig)`, hint: 'Everything after `for` is indented: filter, `plt.subplots()`, `hist`, title, `savefig`, `close`.', done: 'Three files from one loop. Closing matters: with hundreds of figures open, a program runs out of memory.', probe: { code: 'import os\nimport matplotlib.pyplot as plt\nprint(sorted(f for f in os.listdir() if f.endswith(".png")), len(plt.get_fignums()))', why: 'The folder should hold "Day ticket.png", "Member.png" and "School.png", and no figure should stay open. Close each one with `plt.close(fig)` inside the loop.' } }) ] },

  { id: 'charts-20', title: 'A report on one page', summary: 'A plan, a grid, a headline', steps: [
    read('Plan the page first', 'A one-page report answers one main question for a busy reader.\n\nAt the top goes the finding, as a headline. Then the chart that proves it, the largest one. Below it two or three smaller charts that add detail. At the bottom the source and what is not counted.\n\nWhatever does not help the question stays out.'),
    ask('Nadia asks: "Did we do better this year?" What goes at the top of the page?', [
      ['A headline with the answer, and the chart of this year against last year', 'Right. She reads the top first, and it answers her question before anything else.'],
      ['All the tables, so that she can check', 'Then she has to find the answer herself. Tables can go at the back, for those who ask.'],
      ['The most colorful chart', 'Color is not the order of a page. The question is.'] ]),
    read('A grid with names', '`plt.subplot_mosaic` takes a picture of the page as a list of rows. Each name is one chart, and a name that is repeated covers more places.\n\nIt returns a dictionary: `axes["year"]` is the chart with that name.\n\n`layout="constrained"` keeps texts apart on your computer. `fig.suptitle` writes the headline above everything.', `${plt}fig, axes = plt.subplot_mosaic(
    [["year", "year"],
     ["left", "right"]],
    figsize=(6, 5), layout="constrained")
axes["year"].set_title("The main chart")
axes["left"].set_title("Detail 1")
axes["right"].set_title("Detail 2")
fig.suptitle("One headline for the page")
print(sorted(axes))`),
    says('How many charts does this page have?', `import matplotlib.pyplot as plt
fig, axes = plt.subplot_mosaic([["map", "map"],
                               ["map", "map"],
                               ["a", "b"]])
print(len(axes), sorted(axes))`, [
      ["3 ['a', 'b', 'map']", 'Right. `map` fills four places but is one chart, and `a` and `b` are one each.'],
      ["6 ['a', 'b', 'map']", 'Six places, but only three names, and each name is one chart.'],
      ["4 ['a', 'b', 'map', 'map']", 'A dictionary holds each name once.'] ]),
    gap('Make a page with a wide chart above two small ones.', `import matplotlib.pyplot as plt
fig, axes = plt.___([["top", "top"],
                     ["a", "b"]], layout="constrained")
axes[___].set_title("Visitors")
fig.___("A good year")`, 'A picture of the page, a name for each chart, and one headline.', [
      [['subplot_mosaic', 'It reads the names and builds the grid.'], ['subplots', '`subplots` takes numbers of rows and columns, not a picture with names.'], ['figure', '`plt.figure` makes an empty sheet with no charts.']],
      [['"top"', 'The names are the keys of the dictionary.'], ['0', 'A mosaic gives a dictionary, so there is no number 0. It stops with a KeyError.'], ['top', 'Without quotes, Python looks for a variable called `top`.']],
      [['suptitle', 'The title above all charts.'], ['set_title', 'The figure has no `set_title`. That is for one chart.'], ['title', 'The figure has no function with this name.']] ]),
    write('Build a page with two charts above each other, named "months" and "rooms", on a figure of 5.6 by 6 with `layout="constrained"`.\n\n"months": the visitors per month as a line, title "Visitors per month". "rooms": the rooms as horizontal bars, longest at the top, title "Rooms". Headline: "Summer and whales".', { start: `${short}rooms = pd.read_csv("rooms.csv").sort_values("visitors")
`, solution: `${short}rooms = pd.read_csv("rooms.csv").sort_values("visitors")

fig, axes = plt.subplot_mosaic([["months"], ["rooms"]],
                               figsize=(5.6, 6), layout="constrained")
axes["months"].plot(months["name"], months["visitors"])
axes["months"].set_title("Visitors per month")
axes["rooms"].barh(rooms["room"], rooms["visitors"])
axes["rooms"].set_title("Rooms")
fig.suptitle("Summer and whales")`, hint: 'The mosaic is `[["months"], ["rooms"]]`. Draw on `axes["months"]` and `axes["rooms"]`.', done: 'That is the skeleton of a report. Now the headline needs a number.' }),
    write('Let the program write the headline. Find the month with the most visitors and use `fig.suptitle` for "August was the busiest month: 9,460 visitors", with the name and the number from the data. Only the headline is missing.', { start: `${short}
${sheet}ax.plot(months["name"], months["visitors"])
`, solution: `${short}
${sheet}ax.plot(months["name"], months["visitors"])
best = months.nlargest(1, "visitors").iloc[0]
fig.suptitle(f"{best['month']:%B} was the busiest month: "
             f"{best['visitors']:,} visitors")`, hint: '`months.nlargest(1, "visitors").iloc[0]` is the best row. `{row["month"]:%B}` writes the month in words.', done: 'Next year the program writes the new month and number by itself.', must: [{ has: /nlargest|idxmax|sort_values|\.max\(/, why: 'The headline is right today. Take the month and the number from the table, so that it stays right with new data.' }] }),
    order('Put the lines in the order that saves a finished page.', 'Build the sheet, draw, write the headline, save, and only then show.', [
      ['import matplotlib.pyplot as plt', 'The library comes first.'],
      ['fig, ax = plt.subplots()', 'The sheet has to exist before you draw on it.'],
      ['ax.bar(["Sat", "Sun"], [308, 351])', 'The data goes onto the chart.'],
      ['fig.suptitle("A busy weekend")', 'Words come after the drawing.'],
      ['fig.savefig("weekend.png", dpi=200)', 'Save when everything is on the sheet.'],
      ['plt.show()', 'Showing comes last, because it closes the figure.'] ]) ] },

  { id: 'charts-project', title: 'Practice: the winter meeting', summary: 'Six questions, little help', project: true, steps: [
    write('Nadia plans next year. In which months did the museum gain the most visitors compared with last year? Draw the difference, `visitors` minus `last_year`, for each month as bars in the order of the year, with month names like "Jan".\n\nThe title is "Spring and summer gained the most", and the y label "Extra visitors".', { start: readMonths, solution: `${short}gain = months["visitors"] - months["last_year"]

${sheet}ax.bar(months["name"], gain)
ax.set_title("Spring and summer gained the most")
ax.set_ylabel("Extra visitors")`, hint: 'A new Series: one column minus the other. Month names come from `dt.strftime("%b")`.', done: 'January and February lost visitors, and the bars below zero show it at once.' }),
    write('Is the museum busier on some weekdays? From `days.csv`, draw the **average** visitors for each weekday, Tuesday to Sunday, in the order of the week.\n\nWrite short names under the bars, such as "Tue", and use the title "The weekend is busiest".', { start: readDays, solution: `${readDays}days["weekday"] = days["date"].dt.day_name()
order = ["Tuesday", "Wednesday", "Thursday", "Friday",
         "Saturday", "Sunday"]
average = days.groupby("weekday")["visitors"].mean().loc[order]

${sheet}ax.bar(average.index.str[:3], average)
ax.set_title("The weekend is busiest")`, hint: '`dt.day_name()`, then `groupby` and `mean`, and `.str[:3]` for short names. The groups come in the order of the alphabet, so put them back with `.loc[list]`.', done: 'Saturday and Sunday are about twice a quiet weekday. That is what a duty plan needs.' }),
    write('The shop sells more when more people come. Show it: one dot for each day, `visitors` across and `shop` up.\n\nThe title is "Busy days sell more", the x label "Visitors", the y label "Shop income (euros)".', { start: get('days'), solution: `${get('days')}
${sheet}ax.scatter(days["visitors"], days["shop"])
ax.set_title("Busy days sell more")
ax.set_xlabel("Visitors")
ax.set_ylabel("Shop income (euros)")`, hint: 'A scatter chart with two columns.', done: 'The cloud rises. It shows a connection, not that more visitors are the only reason.' }),
    write('How much of all visits go to each room? Draw the share of each room in percent as horizontal bars, largest at the top, and write each value on its bar with `fmt="{:.0f}%"`.\n\nThe title is "Whales draw the most visits".', { start: get('rooms'), solution: `${get('rooms')}rooms["share"] = rooms["visitors"] / rooms["visitors"].sum() * 100
rooms = rooms.sort_values("share")

${sheet}bars = ax.barh(rooms["room"], rooms["share"])
ax.bar_label(bars, fmt="{:.0f}%", padding=3)
ax.set_title("Whales draw the most visits")`, hint: 'Share first, then sort, then `barh` and `bar_label`.', done: 'Whales have about 29 percent of all room visits.' }),
    write('The café wants to know when shop income is high over the whole two months. Add up `shop` per week and draw it as a line with a marker "o". Leave out the first week, which is unfinished.\n\nThe y axis starts at 0. The title is "Income of the shop per week".', { start: readDays, solution: `${readDays}weekly = days.set_index("date")["shop"].resample("W").sum()
weekly = weekly.iloc[1:]

fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(weekly.index, weekly, marker="o")
ax.set_ylim(bottom=0)
ax.set_title("Income of the shop per week")`, hint: '`set_index("date")`, `resample("W").sum()`, then skip the first value with `iloc[1:]`.', done: 'Without the short first week, the line shows the real trend.' }),
    write('A last look at the visits. Draw two charts above each other on a figure of 4.8 by 5: on top a histogram of `minutes` with bins `range(0, 181, 20)`, below one box plot of `minutes` for each of "Member", "School" and "Day ticket", with these names.\n\nTitles: "How long visits last" and "By ticket".', { start: get('stays'), solution: `${get('stays')}kinds = ["Member", "School", "Day ticket"]
groups = [stays.loc[stays["ticket"] == kind, "minutes"]
          for kind in kinds]

fig, (top, below) = plt.subplots(2, 1, figsize=(4.8, 5))
top.hist(stays["minutes"], bins=range(0, 181, 20))
top.set_title("How long visits last")
below.boxplot(groups, tick_labels=kinds)
below.set_title("By ticket")`, hint: '`plt.subplots(2, 1, ...)`, one list with three groups for the boxes.', done: 'One picture for the shape, one for the groups behind it.' }) ] },

  { id: 'charts-build', title: 'Build: a one-page report', summary: 'Data, four charts, a headline and files', project: true, file: 'museum_report.py', built: 'one-page visual report about a museum', proof: { has: 'Saved report.png and report.pdf' }, ending: 'print("Saved report.png and report.pdf")\nplt.show()', steps: chain('', [
    { t: 'build', q: 'Start the report. The tables `months`, `rooms` and `days` are read. Add a column `name` to `months` with the short month names like "Jan", and store the visitors of the whole year in `total`.', given: report, start: '', solution: 'months["name"] = months["month"].dt.strftime("%b")\ntotal = months["visitors"].sum()', hint: '`dt.strftime("%b")` gives short names, and `.sum()` adds a column.', done: 'The data is ready.', checks: [
      look('Short month names', 'Add `months["name"] = months["month"].dt.strftime("%b")`.', 'print(months["name"].tolist()[:3] if "name" in months else None)', 'total = months["visitors"].sum()'),
      look('The total of the year', '`total` should be the sum of the column `visitors`.', 'print(int(total))', 'months["name"] = months["month"].dt.strftime("%b")\ntotal = months["last_year"].sum()') ] },
    { t: 'build', q: 'Make the page. Use `plt.subplot_mosaic` with four charts above each other, named "year", "rooms", "weekdays" and "rain", on a figure of 6.4 by 12 with `layout="constrained"`. Keep the names `fig` and `axes`.', start: '', solution: 'fig, axes = plt.subplot_mosaic([["year"], ["rooms"], ["weekdays"], ["rain"]],\n                               figsize=(6.4, 12), layout="constrained")', hint: 'The mosaic is a list with four rows, each a list with one name.', done: 'Four empty places. Each next step fills one.', checks: [
      look('Four charts with these names', 'The names are "year", "rooms", "weekdays" and "rain", and the result is kept in `axes`.', 'print(sorted(axes))', 'fig, axes = plt.subplot_mosaic([["year"], ["rooms"]], figsize=(6.4, 12))'),
      look('The page is tall', 'Use `figsize=(6.4, 12)`.', 'print(fig.get_size_inches().tolist())', 'fig, axes = plt.subplot_mosaic([["year"], ["rooms"], ["weekdays"], ["rain"]], layout="constrained")') ] },
    { t: 'build', q: 'Fill `axes["year"]`: this year and last year as two lines over `months["name"]`. This year is `"tab:blue"`, last year `"gray"` and dashed. Give them the labels "2025" and "2024", a legend, the title "Visitors per month" and a y axis that starts at 0.', start: '', solution: 'year = axes["year"]\nyear.plot(months["name"], months["visitors"], color="tab:blue", label="2025")\nyear.plot(months["name"], months["last_year"], color="gray",\n          linestyle="--", label="2024")\nyear.set_ylim(bottom=0)\nyear.legend()\nyear.set_title("Visitors per month")', hint: 'Two calls of `plot` on `axes["year"]`, then `set_ylim(bottom=0)`, `legend` and `set_title`.', done: 'This year is above last year in most months, and the chart says which line is which.', checks: [
      look('Two lines, last year dashed', 'Draw `visitors` with the label "2025" and `last_year` with the label "2024" and `linestyle="--"`, so that it works without color.', 'print([(l.get_label(), int(sum(l.get_ydata())), l.get_linestyle()) for l in axes["year"].lines])', 'axes["year"].plot(months["name"], months["visitors"], label="2025")\naxes["year"].legend()\naxes["year"].set_ylim(bottom=0)\naxes["year"].set_title("Visitors per month")'),
      look('Starts at zero, with legend and title', 'Use `set_ylim(bottom=0)`, `legend()` and the title "Visitors per month".', 'a = axes["year"]\nprint(float(a.get_ylim()[0]), a.get_legend() is not None, a.get_title())', 'axes["year"].plot(months["name"], months["visitors"], label="2025")\naxes["year"].plot(months["name"], months["last_year"], "--", label="2024")\naxes["year"].set_title("Visitors per month")') ] },
    { t: 'build', q: 'Fill `axes["rooms"]`: horizontal bars of the rooms, longest at the top. The longest bar is `"tab:orange"`, the others `"lightgray"`. Write the numbers on the bars with `bar_label`, and give it the title "Whales are the favorite room".', start: '', solution: 'rooms = rooms.sort_values("visitors")\ncolors = ["lightgray"] * (len(rooms) - 1) + ["tab:orange"]\nbars = axes["rooms"].barh(rooms["room"], rooms["visitors"], color=colors)\naxes["rooms"].bar_label(bars, fmt="{:,.0f}", padding=3)\naxes["rooms"].set_xlim(0, 5000)\naxes["rooms"].set_title("Whales are the favorite room")', hint: 'Sort the table first. Then the last bar is the longest, so the list of colors ends with orange. `set_xlim(0, 5000)` leaves room for the numbers.', done: 'The favorite room stands out, and each bar says its number.', checks: [
      look('Sorted bars, the longest orange', 'Sort `rooms` by `visitors`, so that the longest bar is at the top. Give `color` a list: gray for all, and "tab:orange" for the longest.', 'from matplotlib.colors import to_hex\nprint([(int(p.get_width()), to_hex(p.get_facecolor())) for p in axes["rooms"].patches])', 'bars = axes["rooms"].barh(rooms["room"], rooms["visitors"])\naxes["rooms"].bar_label(bars)\naxes["rooms"].set_title("Whales are the favorite room")'),
      look('Numbers and title', 'Label the bars with `bar_label`, and use the title "Whales are the favorite room".', 'a = axes["rooms"]\nprint(len(a.texts), a.get_title())', 'rooms = rooms.sort_values("visitors")\naxes["rooms"].barh(rooms["room"], rooms["visitors"], color=["lightgray"] * 5 + ["tab:orange"])\naxes["rooms"].set_title("Whales are the favorite room")') ] },
    { t: 'build', q: 'Fill `axes["weekdays"]`: the average visitors for each weekday from Tuesday to Sunday, as bars. Under the bars write short names such as "Tue" with `.str[:3]`. Use the title "Saturdays and Sundays are busiest" and the y label "Average visitors".', start: '', solution: 'order = ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]\ndays["weekday"] = days["date"].dt.day_name()\naverage = days.groupby("weekday")["visitors"].mean().loc[order]\naxes["weekdays"].bar(average.index.str[:3], average)\naxes["weekdays"].set_title("Saturdays and Sundays are busiest")\naxes["weekdays"].set_ylabel("Average visitors")', hint: '`dt.day_name()`, `groupby`, `mean`, then `.loc[order]` with a list of the six days.', done: 'The week has a clear shape, and the reader knows when to plan more staff.', checks: [
      look('Six days in the order of the week', 'Draw the averages from Tuesday to Sunday.', 'a = axes["weekdays"]\nprint([t.get_text() for t in a.get_xticklabels()], [round(float(p.get_height())) for p in a.patches])', 'days["weekday"] = days["date"].dt.day_name()\naverage = days.groupby("weekday")["visitors"].mean()\naxes["weekdays"].bar(average.index.str[:3], average)\naxes["weekdays"].set_title("Saturdays and Sundays are busiest")\naxes["weekdays"].set_ylabel("Average visitors")'),
      look('Title and label', 'The title is "Saturdays and Sundays are busiest" and the y label "Average visitors".', 'a = axes["weekdays"]\nprint(a.get_title(), "|", a.get_ylabel())', 'order = ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]\ndays["weekday"] = days["date"].dt.day_name()\naverage = days.groupby("weekday")["visitors"].mean().loc[order]\naxes["weekdays"].bar(average.index.str[:3], average)') ] },
    { t: 'build', q: 'Fill `axes["rain"]`: one dot for each day, `rain` across and `umbrellas` up. Give it the title "Rain fills the lost property box", the x label "Rain (mm)" and the y label "Umbrellas left behind".', start: '', solution: 'axes["rain"].scatter(days["rain"], days["umbrellas"])\naxes["rain"].set_title("Rain fills the lost property box")\naxes["rain"].set_xlabel("Rain (mm)")\naxes["rain"].set_ylabel("Umbrellas left behind")', hint: '`axes["rain"].scatter(x, y)`, then the title and both labels.', done: 'More rain, more forgotten umbrellas. A small chart can be friendly and still exact.', checks: [
      look('One dot for each day', 'Use `scatter` with `days["rain"]` and `days["umbrellas"]`.', 'c = axes["rain"].collections\nprint([len(x.get_offsets()) for x in c], [float(x.get_offsets().sum()) for x in c])', 'axes["rain"].scatter(days["rain"], days["visitors"])\naxes["rain"].set_title("Rain fills the lost property box")\naxes["rain"].set_xlabel("Rain (mm)")\naxes["rain"].set_ylabel("Umbrellas left behind")'),
      look('Title and labels', 'Add the title, "Rain (mm)" and "Umbrellas left behind".', 'a = axes["rain"]\nprint(a.get_title(), "|", a.get_xlabel(), "|", a.get_ylabel())', 'axes["rain"].scatter(days["rain"], days["umbrellas"])') ] },
    { t: 'build', q: 'Give the page its headline and source. The headline says how much the year grew, such as "Visitors up 16% in 2025", computed from `total` and the sum of `last_year`, without decimals. Use `fig.suptitle`. Below the page, `fig.supxlabel` says "Source: ticket desk of the Tidemark Museum. Closed on Mondays."', start: '', solution: 'growth = (total / months["last_year"].sum() - 1) * 100\nfig.suptitle(f"Visitors up {growth:.0f}% in 2025", fontsize=16)\nfig.supxlabel("Source: ticket desk of the Tidemark Museum. Closed on Mondays.",\n              fontsize=9)', hint: 'Divide this year by last year, take away 1, and multiply by 100.', done: 'The headline answers the first question before anybody looks at a chart.', checks: [
      look('A computed headline', 'The headline is "Visitors up ...% in 2025" with the growth from the data.', 'print(fig.get_suptitle())', 'fig.suptitle("Visitors in 2025")\nfig.supxlabel("Source: ticket desk of the Tidemark Museum. Closed on Mondays.")'),
      look('The source', 'Use `fig.supxlabel` with the exact words of the task.', 'print(any(t.get_text() == "Source: ticket desk of the Tidemark Museum. Closed on Mondays." for t in fig.texts))', 'growth = (total / months["last_year"].sum() - 1) * 100\nfig.suptitle(f"Visitors up {growth:.0f}% in 2025")') ] },
    { t: 'build', q: 'Save the page. Write `report.png` with a dpi of 150 and `report.pdf`.', start: '', solution: 'fig.savefig("report.png", dpi=150)\nfig.savefig("report.pdf")', hint: '`fig.savefig` twice: once with `dpi=150`, once with the name `report.pdf`.', done: 'A page that you can send, print or show, made by one program. Download it and run it on your computer.', checks: [
      look('Saves both files', 'Save `report.png` with `dpi=150`, and a second file, `report.pdf`.', 'import os\nprint(os.path.exists("report.png") and int(plt.imread("report.png").shape[1]), os.path.exists("report.pdf"))', 'fig.savefig("report.png", dpi=150)') ] } ]) },
] }
