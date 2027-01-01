import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { both, byMonth, get, plt, sheet } from './data.ts'

const hex = 'from matplotlib.colors import to_hex\n'
const barColors = { code: `${hex}print([to_hex(p.get_facecolor()) for a in fig.axes for p in a.patches])`, why: 'The bars are right, but not their colors. Use exactly the color names from the task, and check which bar gets which one.' }
const sorted = `${get('rooms')}rooms = rooms.sort_values("visitors")\n`
const getMonths = `${both}table = pd.read_csv("room_months.csv")\nnames = ["Whales", "Shipwrecks", "Under the Ice", "Lighthouses"]\n`
const tickets = `kinds = ["Day ticket", "Member"]
saturday = [212, 74]
tuesday = [61, 58]

`
const quarters = `quarters = ["Q1", "Q2", "Q3", "Q4"]
members = [3200, 3900, 4400, 3300]
schools = [1510, 2880, 2460, 1130]

`
const crowd = `days = ["Wed", "Fri", "Sun"]
hours = ["10:00", "12:00", "14:00", "16:00"]
inside = [[12, 35, 48, 30],
          [20, 52, 66, 41],
          [45, 110, 132, 78]]

`
const cave = `days = ["Fri", "Sat", "Sun"]
hours = ["11:00", "13:00", "15:00"]
waiting = [[5, 12, 8],
           [14, 31, 22],
           [11, 25, 17]]

`
const change = `rooms = ["Whales", "Shipwrecks", "Lighthouses"]
quarters = ["Q1", "Q2", "Q3", "Q4"]
change = [[4, 12, 31, 8],
          [-2, 9, 18, 3],
          [-15, -11, -6, -21]]

`
const languages = `names = ["Japanese", "German", "French", "Spanish", "English"]
downloads = [85, 640, 1900, 2300, 18400]

`
const growth = `years = ["2022", "2023", "2024", "2025"]
members = pd.Series([1200, 1320, 1500, 1680])
followers = pd.Series([8000, 8400, 9200, 12000])

`

export const unit4: Unit = { title: 'Color and scale', lessons: [
  { id: 'charts-13', title: 'Color with a purpose', summary: 'One strong color, and gray for the rest', steps: [
    read('Color should say something', 'Six bars in six colors look lively, but the colors mean nothing. Readers still search for a meaning.\n\nGive most bars one quiet color, and a strong color to the bar that your title talks about.\n\n`color` takes one name, or a list with one name for each bar.', `${sorted}colors = ["tab:orange" if room == "Shipwrecks" else "lightgray"
          for room in rooms["room"]]
print(colors)

${sheet}ax.barh(rooms["room"], rooms["visitors"], color=colors)
ax.set_title("Shipwrecks come second")`),
    ask('A chart shows the visitors of six towns. Your title is about Marlow Cove. How do you color the bars?', [
      ['Marlow Cove in a strong color, the other five in gray', 'Right. The eye goes to the strong color first, so the title and the picture say the same thing.'],
      ['Each town in its own color', 'Then six colors compete, and nobody knows where to look. The names under the bars already tell the towns apart.'],
      ['All six in the same strong color', 'That is calm, but the reader has to search for Marlow Cove by reading every name.'] ]),
    says('Which colors does this make?', `rooms = ["Lighthouses", "Shipwrecks", "Under the Ice"]
colors = ["tab:blue" if room == "Shipwrecks" else "gray"
          for room in rooms]
print(colors)`, [
      ["['gray', 'tab:blue', 'gray']", 'Right. The list has one color for each room, in the same order as the rooms.'],
      ["['tab:blue', 'gray', 'gray']", 'The strong color goes to the place where Shipwrecks stands, and that is the second place.'],
      ["['tab:blue']", 'The `else` gives a color to every room that does not match, so the list has three colors.'] ]),
    write('Few people find the room about knots. Draw all rooms as horizontal bars, longest at the top. Color "Knots and Sails" `"tab:orange"` and all others `"lightgray"`.\n\nThe title is "Few people find the knots".', { start: `${sorted}
${sheet}`, solution: `${sorted}
${sheet}colors = ["tab:orange" if room == "Knots and Sails" else "lightgray"
          for room in rooms["room"]]
ax.barh(rooms["room"], rooms["visitors"], color=colors)
ax.set_title("Few people find the knots")`, hint: 'Build the list `colors` from `rooms["room"]`, and give it to `ax.barh` as `color=colors`.', done: 'One orange bar at the bottom. The reader sees your point before reading a number.', probe: barColors }),
    read('Many lines, one in front', 'Four lines in four colors are hard to follow. If your message is about **one** of them, draw all others thin and gray first.\n\nThen draw the important one: darker, wider with `linewidth`, and last, so that it lies on top. Its name goes at the end of the line.', `${getMonths}
${sheet}for name in names:
    ax.plot(table["month"], table[name], color="lightgray")
ax.plot(table["month"], table["Shipwrecks"], color="black",
        linewidth=3)
ax.text(12.2, table["Shipwrecks"].iloc[-1], "Shipwrecks",
        va="center")
ax.set_xlim(1, 15)
ax.set_title("Shipwrecks peak in August")`, { files: byMonth }),
    write('Show that the lighthouse room is quiet all year. Draw the four rooms in one loop over `names`. "Lighthouses" is `"tab:blue"` with `linewidth=3`, the others are `"lightgray"` with `linewidth=1`.\n\nThe title is "Lighthouses stay quiet all year".', { files: byMonth, start: `${getMonths}
${sheet}`, solution: `${getMonths}
${sheet}for name in names:
    strong = name == "Lighthouses"
    ax.plot(table["month"], table[name],
            color="tab:blue" if strong else "lightgray",
            linewidth=3 if strong else 1)
ax.set_title("Lighthouses stay quiet all year")`, hint: 'In the loop, choose `color` and `linewidth` with `if name == "Lighthouses"`.', done: 'The other rooms are still there to compare with, and nobody has to read a legend.', probe: { code: `${hex}print(sorted((to_hex(l.get_color()), int(pd.Series(l.get_ydata()).sum()), l.get_linewidth() > 2) for a in fig.axes for l in a.lines))`, why: 'The four lines are there, but their looks are not as asked. Only "Lighthouses" is blue and wide, and the other three are light gray and thin.' } }),
    fix('Two charts compare the tickets on two days. In the lower chart the colors are swapped, so orange means "Day ticket" above and "Member" below.\n\nRepair it: members are always `"tab:blue"` and day tickets always `"tab:orange"`.', { start: `${plt}${tickets}fig, (top, below) = plt.subplots(2, 1, figsize=(4.8, 5))
top.bar(kinds, saturday, color=["tab:orange", "tab:blue"])
top.set_title("Saturday")
below.bar(kinds, tuesday, color=["tab:blue", "tab:orange"])
below.set_title("Tuesday")`, solution: `${plt}${tickets}colors = ["tab:orange", "tab:blue"]

fig, (top, below) = plt.subplots(2, 1, figsize=(4.8, 5))
top.bar(kinds, saturday, color=colors)
top.set_title("Saturday")
below.bar(kinds, tuesday, color=colors)
below.set_title("Tuesday")`, hint: 'Both charts have the names in the same order. One list of colors can serve both.', done: 'Write the colors down once and use them everywhere. The same thing then has the same color on the whole page.', probe: barColors }) ] },

  { id: 'charts-14', title: 'Colors for every eye', summary: 'Color blindness, line styles and color maps', steps: [
    read('Not everybody sees every color', 'About 1 man in 12, and far fewer women, find red and green hard to tell apart.\n\nSo never let color be the **only** difference. Add another one: a line style, a marker, or a name next to the line. That also helps on a printer without color.\n\nBlue and orange stay apart for most people.', `${plt}${quarters}${sheet}ax.plot(quarters, members, color="tab:blue", marker="o",
        label="Members")
ax.plot(quarters, schools, color="tab:orange", marker="s",
        linestyle="--", label="Schools")
ax.legend()
ax.set_title("Two groups through the year")`),
    ask('A chart has a red line and a green line with a legend. Nothing else is different. What is the problem?', [
      ['Some readers cannot tell which line is which', 'Right. For them the two lines and the two legend entries can look alike. Change the colors, and add a dashed style or names at the lines.'],
      ['A chart should never have a legend', 'A legend is fine. It only helps when readers can match its colors to the lines.'],
      ['matplotlib cannot draw red and green together', 'It draws them without any complaint. That is why you have to think about it yourself.'] ]),
    write('Draw the two lines so that they work without color. "Members": `"tab:blue"`, marker `"o"`, solid. "Schools": `"tab:orange"`, marker `"s"` (a square), and `linestyle="--"`.\n\nAdd a legend and the title "Schools come in spring and summer".', { start: `${plt}${quarters}${sheet}`, solution: `${plt}${quarters}${sheet}ax.plot(quarters, members, color="tab:blue", marker="o",
        label="Members")
ax.plot(quarters, schools, color="tab:orange", marker="s",
        linestyle="--", label="Schools")
ax.legend()
ax.set_title("Schools come in spring and summer")`, hint: 'Each `ax.plot` gets `color`, `marker` and `label`. The second one also gets `linestyle="--"`.', done: 'Cover the colors in your mind: the shapes and the dashes still tell the lines apart.', probe: { code: `${hex}print([(to_hex(l.get_color()), l.get_marker(), l.get_linestyle()) for a in fig.axes for l in a.lines])`, why: 'The numbers are right, but check the looks of each line: color, marker and line style, members first.' } }),
    read('Colors for amounts', 'A **heatmap** colors each square of a table by its value. `ax.imshow` draws it, and `cmap` names the **color map**.\n\nFor amounts, take one that goes evenly from light to dark, such as `"Blues"` or `"viridis"`. Then darker or lighter means more, also in gray.\n\n`fig.colorbar` adds the key.', `${plt}${crowd}fig, ax = plt.subplots()
image = ax.imshow(inside, cmap="Blues")
ax.set_xticks(range(4), hours)
ax.set_yticks(range(3), days)
fig.colorbar(image, ax=ax, label="Visitors inside")
ax.set_title("Sunday afternoon is full")`),
    gap('Draw the table as a heatmap with a key.', `import matplotlib.pyplot as plt
fig, ax = plt.subplots()
tours = [[2, 5], [6, 11]]
image = ax.___(tours, ___="Blues")
ax.set_xticks(range(2), ["Morning", "Afternoon"])
ax.set_yticks(range(2), ["Sat", "Sun"])
fig.___(image, ax=ax, label="Tours")`, 'Three steps: draw the squares, name rows and columns, explain the colors.', [
      [['imshow', 'It draws a table of numbers as colored squares.'], ['hist', '`hist` counts values into bins. It does not color a table.'], ['plot', '`plot` draws lines, and it knows no color map.']],
      [['cmap', 'Short for color map.'], ['color', '`color` is one color. Here every value needs its own shade, and that comes from `cmap`.'], ['style', '`imshow` has no setting called style.']],
      [['colorbar', 'The bar at the side says which shade stands for which number.'], ['legend', 'A legend lists names of lines or bars. For shades of a scale you need `colorbar`.'], ['key', 'The figure has no function with this name.']] ]),
    write('Draw the waiting minutes at the ice cave as a heatmap with the color map `"Blues"`, the hours below and the days at the side. Add a colorbar with the label "Minutes".\n\nThe title is "Saturday at 13:00 is the worst".', { start: `${plt}${cave}${sheet}`, solution: `${plt}${cave}${sheet}image = ax.imshow(waiting, cmap="Blues")
ax.set_xticks(range(3), hours)
ax.set_yticks(range(3), days)
fig.colorbar(image, ax=ax, label="Minutes")
ax.set_title("Saturday at 13:00 is the worst")`, hint: 'Keep what `ax.imshow` returns, and give it to `fig.colorbar`. `set_xticks` and `set_yticks` take the places and then the names.', done: 'One dark square, and everybody knows when to send a second guide.', probe: { code: 'print(len(fig.axes), [i.get_cmap().name for i in ax.images])', why: 'Check two things: the color map is "Blues", and the figure has one colorbar.' } }),
    read('Above and below a middle', 'Some numbers go two ways, such as the change against last year. Here zero is special.\n\nA **diverging** color map has two colors and a light middle. `"RdBu"` is red for low and blue for high.\n\nGive `vmin` and `vmax` the same size, so that the light middle means exactly zero.', `${plt}${change}fig, ax = plt.subplots()
image = ax.imshow(change, cmap="RdBu", vmin=-35, vmax=35)
ax.set_xticks(range(4), quarters)
ax.set_yticks(range(3), rooms)
fig.colorbar(image, ax=ax, label="Change in percent")
ax.set_title("Only the lighthouses fell all year")`),
    fix('These are plain amounts, visitors inside the museum. With `"RdBu"`, quiet hours look red, like something bad, and there is no special middle. Use `"Blues"`.', { start: `${plt}${crowd}${sheet}image = ax.imshow(inside, cmap="RdBu")
ax.set_xticks(range(4), hours)
ax.set_yticks(range(3), days)
fig.colorbar(image, ax=ax, label="Visitors inside")`, solution: `${plt}${crowd}${sheet}image = ax.imshow(inside, cmap="Blues")
ax.set_xticks(range(4), hours)
ax.set_yticks(range(3), days)
fig.colorbar(image, ax=ax, label="Visitors inside")`, hint: 'Only the name of the color map changes.', done: 'Amounts go from light to dark. Two colors are for numbers with a real middle.', probe: { code: 'print([i.get_cmap().name for i in ax.images])', why: 'The color map should be "Blues": one color, from light for few to dark for many.' } }) ] },

  { id: 'charts-15', title: 'Scales that help', summary: 'Log scales, and a common start of 100', steps: [
    read('When one value is huge', 'One value of 48,000 next to one of 75 leaves no room for the small one.\n\nOn a **log scale**, each equal step means **times ten**: 10, 100, 1,000. `ax.set_xscale("log")` does it.\n\nDraw dots, not bars. A bar should start at zero, and a log scale has no zero. `"o"` draws dots without a line.', `${plt}videos = ["Lamp room", "Knot school", "Night dive", "Whale song"]
views = [75, 610, 5200, 48000]

${sheet}ax.plot(views, videos, "o")
ax.set_xscale("log")
ax.set_xlim(10, 100000)
ax.set_xlabel("Views (log scale)")`),
    ask('Why are bars a poor choice on a log scale?', [
      ['The length of a bar no longer shows the size of the value', 'Right. Where the bar starts is chosen freely, so one bar can look twice as long as another when the value is a hundred times as large. A dot only marks a place.'],
      ['matplotlib cannot draw bars on a log scale', 'It draws them. That is why this mistake is common.'],
      ['A log scale works only for time', 'It works for any positive numbers, such as views, prices or residents.'] ]),
    gap('Give the y axis a log scale.', `import matplotlib.pyplot as plt
fig, ax = plt.subplots()
ax.plot([1, 2, 3], [40, 900, 26000], marker="o")
ax.___("___")`, 'Each equal step up now means ten times as many.', [
      [['set_yscale', 'The y axis goes up and down.'], ['set_xscale', 'That changes the x axis, here the numbers 1 to 3.'], ['set_ylim', '`set_ylim` sets where the axis starts and ends, not how its steps grow.']],
      [['log', 'Equal steps mean equal factors.'], ['linear', 'That is the normal scale, which the chart already has.'], ['ten', 'matplotlib knows no scale with this name, and stops with an error.']] ]),
    write('Draw the downloads of the audio guide as dots, one for each language, on a log x axis.\n\nThe title is "English leads by far", and the x label is "Downloads (log scale)".', { start: `${plt}${languages}`, solution: `${plt}${languages}${sheet}ax.plot(downloads, names, "o")
ax.set_xscale("log")
ax.set_title("English leads by far")
ax.set_xlabel("Downloads (log scale)")`, hint: '`ax.plot(downloads, names, "o")`, then `ax.set_xscale("log")`.', done: 'Write "log scale" on the axis. Many readers do not notice it, and then they think German is close to English.', mistakes: [
      [/\.barh?\(/, 'These are bars. On a log scale use dots: `ax.plot(downloads, names, "o")`.', `${plt}${languages}${sheet}ax.barh(names, downloads)
ax.set_xscale("log")
ax.set_title("English leads by far")
ax.set_xlabel("Downloads (log scale)")`] ] }),
    read('A common start of 100', 'Members count about 1,500, followers about 9,000. Who **grew** faster? Do not use two y axes. Set both to 100 in the first year:\n\ndivide every value by the first one, and multiply by 100. This is called an **index**. 120 means 20 percent more than at the start.', `import pandas as pd
${growth}index = members / members.iloc[0] * 100
print(index.round().tolist())`),
    says('What does this print?', `import pandas as pd
sales = pd.Series([50, 60, 75])
print((sales / sales.iloc[0] * 100).tolist())`, [
      ['[100.0, 120.0, 150.0]', 'Right. Each value is compared with the first one, 50.'],
      ['[50.0, 60.0, 75.0]', 'These are the values themselves. Dividing by 50 and multiplying by 100 doubles them.'],
      ['[100.0, 120.0, 125.0]', 'The third value is compared with the first, not with the one before it: 75 is 150 percent of 50.'] ]),
    write('Draw the index of `members` and of `followers` as two lines over `years`, with the labels "Members" and "Followers" and a legend.\n\nThe title is "Followers grew faster", and the y label "Index (2022 = 100)".', { start: `${both}${growth}`, solution: `${both}${growth}${sheet}ax.plot(years, members / members.iloc[0] * 100, label="Members")
ax.plot(years, followers / followers.iloc[0] * 100, label="Followers")
ax.legend()
ax.set_title("Followers grew faster")
ax.set_ylabel("Index (2022 = 100)")`, hint: 'For each Series: `values / values.iloc[0] * 100`.', done: 'Followers end at 150 and members at 140, on one honest axis, although one group is several times larger.', mistakes: [
      [/plot\(\s*years\s*,\s*(members|followers)\s*[,)]/, 'These are the raw numbers. Divide each Series by its first value and multiply by 100.', `${both}${growth}${sheet}ax.plot(years, members, label="Members")
ax.plot(years, followers, label="Followers")
ax.legend()
ax.set_title("Followers grew faster")
ax.set_ylabel("Index (2022 = 100)")`] ] }),
    fix('Somebody divided both lines by the first number of the **members**. Now the followers start at 667, not at 100. Give each line its own start.', { start: `${both}${growth}${sheet}ax.plot(years, members / members.iloc[0] * 100, label="Members")
ax.plot(years, followers / members.iloc[0] * 100, label="Followers")
ax.legend()`, solution: `${both}${growth}${sheet}ax.plot(years, members / members.iloc[0] * 100, label="Members")
ax.plot(years, followers / followers.iloc[0] * 100, label="Followers")
ax.legend()`, hint: 'Look at what stands after the `/` in the second line.', done: 'Both lines now start at the same point, so the gap at the end shows the difference in growth.' }) ] },
] }
