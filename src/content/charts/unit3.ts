import { chain } from '../chain.ts'
import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Step, Unit } from '../types.ts'
import { both, get, look, plt, sheet } from './data.ts'

const byTicket = { 'tickets.csv': `quarter,ticket,visitors
Q1,Day ticket,6100
Q1,Member,3200
Q1,School,1510
Q2,Day ticket,10200
Q2,Member,3900
Q2,School,2880
Q3,Day ticket,16900
Q3,Member,4400
Q3,School,2460
Q4,Day ticket,6700
Q4,Member,3300
Q4,School,1130
` }
const getTickets = `${both}tickets = pd.read_csv("tickets.csv")\n`
const readMonths = get('months', 'month')
const short = `${readMonths}months["name"] = months["month"].dt.strftime("%b")\n`
const summer = `summer = months.loc[months["name"].isin(["Jul", "Aug"]),
                    "visitors"].sum()
`
const sorted = `${get('rooms')}rooms = rooms.sort_values("visitors")\n`
const terms = `terms = ["Spring", "Summer", "Autumn", "Winter"]
guides = [96, 143, 88, 41]

`
const twoLines = `month = list(range(1, 13))
now = [3120, 3480, 4210, 5630, 5240, 6110,
       8920, 9460, 5380, 4870, 2950, 3310]
before = [3300, 3560, 4150, 4480, 4310, 4900,
          7150, 7820, 4390, 4120, 2810, 3050]

`
const readDays = get('days', 'date')
const mdates = `import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import pandas as pd

months = pd.read_csv("months.csv", parse_dates=["month"])
`
/** One build step that stands alone, with a list of what the chart needs. */
const one = (s: Parameters<typeof chain>[1][number]): Step => chain('', [s])[0]

export const unit3: Unit = { title: 'From a table to clear words', lessons: [
  { id: 'charts-9', title: 'Choose, then draw from pandas', summary: 'The right chart, and df.plot', steps: [
    read('The question picks the chart', 'You now know the charts that do nearly all the work. Listen for the key word.\n\n**Which is bigger?** Bars. **How does it change?** Line. **Do they go together?** Scatter. **How is it spread?** Histogram, or box plots for several groups. **Which part?** Bars of shares, or a small pie.\n\nOne number? Write a sentence. Exact values to look up? Give a table.'),
    { t: 'match', q: 'Nadia asks six questions. Which chart answers each one?', rows: [
      { label: 'How did the visitors change from month to month?', answer: 'Line chart', why: 'The key word is **change**. Months follow each other, so a line makes sense.' },
      { label: 'Which souvenir sells best?', answer: 'Sorted bars', why: 'You compare sizes of separate things. Sorted bars show the order at once.' },
      { label: 'Do people stay longer when they come early?', answer: 'Scatter chart', why: 'Two numbers for each visit: the hour and the minutes. One dot for each visit.' },
      { label: 'How long do most visits last?', answer: 'Histogram', why: 'One list of numbers, and you want its shape.' },
      { label: 'Do waiting times differ between our five entrances, and how much do they vary?', answer: 'Box plots', why: 'Five groups side by side, with the middle and the spread of each.' },
      { label: 'Did each of the nine rooms have a summer peak?', answer: 'Small multiples', why: 'Nine lines in one chart are a tangle. Nine small charts with the same scale are clear.' } ], bank: ['Line chart', 'Sorted bars', 'Scatter chart', 'Histogram', 'Box plots', 'Small multiples'], done: 'You chose by the question, not by the look. That is the most important step of all.' },
    read('pandas can draw too', 'Every Series and every table has `.plot`. It calls matplotlib for you. `kind` picks the chart: `"line"`, `"bar"`, `"barh"`, `"hist"`, `"box"` or `"scatter"`. The index becomes the names.\n\nGive it `ax=ax`, and it draws on **your** axes. Then you can set titles, limits and labels as before.\n\nWork out the numbers first, draw them in one line, and polish with `ax`.', `${get('stays')}middle = stays.groupby("ticket")["minutes"].median()
middle = middle.sort_values()

${sheet}middle.plot(kind="barh", ax=ax)
ax.set_title("How long half of them stay")
ax.set_xlabel("Minutes (median)")
ax.set_ylabel("")`),
    write('What does each kind of visitor spend in the shop? Work out the **average** of `spent` for each `ticket` with `groupby`, sort it, and draw it with `.plot(kind="barh", ax=ax)`, the largest at the top.\n\nThe title is "Average spending per visit", and the x label is "Euros".', { start: `${get('stays')}
`, solution: `${get('stays')}
spent = stays.groupby("ticket")["spent"].mean().sort_values()

${sheet}spent.plot(kind="barh", ax=ax)
ax.set_title("Average spending per visit")
ax.set_xlabel("Euros")`, hint: 'First a sorted Series from `groupby`. Then `spent.plot(kind="barh", ax=ax)`.', done: 'School classes spend nothing: the shop is closed for groups. In a report you would say so, or readers think that the children do not like it.', mistakes: [
      [/\["spent"\]\.(sum|median|max)\(/, 'The task asks for the average of each group. Use `.mean()`.', `${get('stays')}spent = stays.groupby("ticket")["spent"].sum().sort_values()
${sheet}spent.plot(kind="barh", ax=ax)
ax.set_title("Average spending per visit")
ax.set_xlabel("Euros")`],
      [/^(?=[\s\S]*mean\(\))(?![\s\S]*(sort_|invert_yaxis))/, 'The groups are in the order of the alphabet. Add `.sort_values()` before you draw.', `${get('stays')}spent = stays.groupby("ticket")["spent"].mean()
${sheet}spent.plot(kind="barh", ax=ax)
ax.set_title("Average spending per visit")
ax.set_xlabel("Euros")`] ] }),
    read('One line for each column', '`table.plot(ax=ax)` draws **every number column** as a line, with the index below and a legend.\n\nSo bring the table into this form first: what goes along the x axis is the index, and each line is a column. `pivot_table` does that, as you know from pandas.', `${getTickets}wide = tickets.pivot_table(index="quarter", columns="ticket",
                           values="visitors")
print(wide)

${sheet}wide.plot(ax=ax, marker="o")
ax.set_title("Day tickets make the summer")`, { files: byTicket }),
    says('How many lines does this draw?', `import pandas as pd
import matplotlib.pyplot as plt
table = pd.DataFrame({"year": [2023, 2024, 2025],
                      "adults": [41, 44, 51], "children": [9, 10, 12]})
fig, ax = plt.subplots()
table.plot(ax=ax)
print(len(ax.lines))`, [
      ['3', 'Right, and one of them is nonsense: the year is drawn as a line at 2,000. Say what belongs on the x axis with `x="year"`, or make it the index.'],
      ['2', 'That is what you want, but not what you get. Without `x="year"`, the year is a number column like the others.'],
      ['1', 'pandas draws one line for each number column, not one for the whole table.'] ]),
    fix('This gives two charts: an empty one, and one without your title. `table.plot` opened a new sheet, because nobody told it where to draw. Repair the line, so that there is one chart with a title.', { start: `${both}table = pd.DataFrame({"year": [2023, 2024, 2025],
                      "adults": [41, 44, 51], "children": [9, 10, 12]})
fig, ax = plt.subplots()
table.plot(x="year")
ax.set_title("Visitors (thousands)")`, solution: `${both}table = pd.DataFrame({"year": [2023, 2024, 2025],
                      "adults": [41, 44, 51], "children": [9, 10, 12]})
fig, ax = plt.subplots()
table.plot(x="year", ax=ax)
ax.set_title("Visitors (thousands)")`, hint: 'One more setting inside `table.plot(...)`.', done: 'With `ax=ax`, everything lands on one sheet. The other way is to take what it returns: `ax = table.plot(x="year")`.', mistakes: [
      [/plot\(\s*ax\s*=\s*ax\s*\)/, 'Now it draws on your axes, but the year became a line as well. Keep `x="year"` too.', `${both}table = pd.DataFrame({"year": [2023, 2024, 2025],
                      "adults": [41, 44, 51], "children": [9, 10, 12]})
fig, ax = plt.subplots()
table.plot(ax=ax)
ax.set_title("Visitors (thousands)")`] ] }),
    write('Draw the visitors of each `ticket` as one line for each kind, over the four quarters. Start from the long table `tickets.csv`: make a wide one with `pivot_table`, and draw it with `.plot(ax=ax)`.\n\nThe title is "Members come all year round".', { files: byTicket, start: getTickets, solution: `${getTickets}wide = tickets.pivot_table(index="quarter", columns="ticket",
                           values="visitors")

${sheet}wide.plot(ax=ax)
ax.set_title("Members come all year round")`, hint: '`index="quarter"`, `columns="ticket"`, `values="visitors"`.', done: 'The line of the members is nearly flat, and that is the message of the title. Pivot, plot, title: this is how most charts are made at work.', mistakes: [
      [/tickets\.plot\(/, 'In the long table, all numbers stand in one column, so you get one zigzag line. Use `pivot_table` first.', `${getTickets}${sheet}tickets.plot(x="quarter", y="visitors", ax=ax)
ax.set_title("Members come all year round")`],
      [/index\s*=\s*["']ticket["']/, 'The quarters belong on the x axis, so they must be the index. Each ticket becomes a column.', `${getTickets}wide = tickets.pivot_table(index="ticket", columns="quarter", values="visitors")
${sheet}wide.plot(ax=ax)
ax.set_title("Members come all year round")`] ] }) ] },

  { id: 'charts-10', title: 'Titles that say something', summary: 'The finding, the units, the source', steps: [
    read('Say what you found', '"Visitors per month" only tells what is drawn. "July and August are twice as busy as spring" tells what it **means**. Then every reader sees it, also those who look for three seconds.\n\nWrite the finding into the title, and what is measured into the label of the axis.\n\n`loc="left"` puts the title on the left side, where reading begins. Long titles have more room there.', `${short}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.bar(months["name"], months["visitors"])
ax.set_title("July and August stand out", loc="left")
ax.set_ylabel("Visitors per month")`),
    ask('Bars show the visitors by home: the town 24,100, the region 21,900, other countries 16,700. Which title is best?', [
      ['"A quarter of our visitors come from other countries"', 'Right. One finding, and it is true: 16,700 of 62,700 is 27 percent, about a quarter. The reader knows where to look.'],
      ['"Visitors by home"', 'True, but it leaves all the work to the reader. This belongs into the label of the axis.'],
      ['"Our museum is loved all over the world"', 'The chart shows where people live, not what they love. A title must not say more than the numbers do.'],
      ['"Most visitors come from the town"', '24,100 of 62,700 is 38 percent. The town is the largest group, but "most" means more than half.'] ]),
    write('A number typed into a title is soon out of date. Let the program write it.\n\n`summer` holds the visitors of July and August. Work out their share of all `visitors` in percent, and use an f-string for the title, without decimals: "July and August: 29% of the year", where the 29 comes from your calculation. The bars are drawn already.', { start: `${short}${summer}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.bar(months["name"], months["visitors"])
`, solution: `${short}${summer}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.bar(months["name"], months["visitors"])
share = summer / months["visitors"].sum() * 100
ax.set_title(f"July and August: {share:.0f}% of the year")`, hint: 'The share is a part divided by the sum, times 100. In the f-string, `{share:.0f}` writes no decimals.', done: 'Next year you read a new file, and the title is still true. If the finding itself might change, read it again before you publish.', must: [{ has: /f""|format\s*\(|str\s*\(|round\s*\(/, why: 'The title is right today. Put the calculated share into an f-string, so that it stays right with next year\'s file.' }], mistakes: [
      [/^(?=[\s\S]*set_title)(?![\s\S]*\*\s*100|[\s\S]*%\})/, 'This is a share between 0 and 1. Multiply by 100 for percent.', `${short}${summer}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.bar(months["name"], months["visitors"])
share = summer / months["visitors"].sum()
ax.set_title(f"July and August: {share:.0f}% of the year")`],
      [/f["'][^"'\n]*\{share\}/, 'The title has too many digits. Write `{share:.0f}` for no decimals.', `${short}${summer}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.bar(months["name"], months["visitors"])
share = summer / months["visitors"].sum() * 100
ax.set_title(f"July and August: {share}% of the year")`] ] }),
    read('Numbers that people can read', 'Write the unit into the label: "Income (euros)", not "inc_eur". The names of your columns are for you, not for readers.\n\nLarge numbers need a comma between the thousands. `ax.yaxis.set_major_formatter("{x:,.0f}")` does it. The text works like an f-string: `x` is the number, `,` separates the thousands, and `.0f` means no decimals.\n\nA `€` or a `%` can stand next to the curly brackets.', `${short}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(months["name"], months["visitors"])
ax.yaxis.set_major_formatter("{x:,.0f}")
ax.set_ylabel("Visitors per month")
ax.set_title("The year of the museum")`),
    write('The shop shows its income to the town council. Draw the bars, and write the numbers on the y axis like this: `€12,000`.\n\nThe title is "The shop earns most in summer", and the y label is "Income per quarter".', { start: `${plt}quarters = ["Q1", "Q2", "Q3", "Q4"]
income = [12400, 21300, 34900, 14100]

`, solution: `${plt}quarters = ["Q1", "Q2", "Q3", "Q4"]
income = [12400, 21300, 34900, 14100]

${sheet}ax.bar(quarters, income)
ax.yaxis.set_major_formatter("€{x:,.0f}")
ax.set_title("The shop earns most in summer")
ax.set_ylabel("Income per quarter")`, hint: 'Put the `€` in front of the curly brackets of the text that you give to `set_major_formatter`.', done: 'The unit stands on every number, so the label can stay short.', mistakes: [
      [/xaxis\.set_major/, 'The money is on the y axis: `ax.yaxis.set_major_formatter(...)`.', `${plt}quarters = ["Q1", "Q2", "Q3", "Q4"]
income = [12400, 21300, 34900, 14100]
${sheet}ax.bar(quarters, income)
ax.xaxis.set_major_formatter("€{x:,.0f}")
ax.set_title("The shop earns most in summer")
ax.set_ylabel("Income per quarter")`],
      [/f["']€?\{x/, 'No `f` in front of this text. matplotlib fills in the `x` later, for each number on the axis.', `${plt}quarters = ["Q1", "Q2", "Q3", "Q4"]
income = [12400, 21300, 34900, 14100]
${sheet}ax.bar(quarters, income)
ax.yaxis.set_major_formatter(f"€{x:,.0f}")`] ] }),
    read('Where the numbers come from', 'A chart travels. Somebody copies it into a slide, and your explanation stays behind. So write a small note **on the sheet**: the source, the time, and what is missing.\n\n`fig.supxlabel` writes one line of text below the whole figure. `x=0.02` and `ha="left"` put it to the left. `ha` stands for horizontal alignment.', `${short}
fig, ax = plt.subplots(figsize=(5.6, 3.5))
ax.bar(months["name"], months["visitors"])
ax.set_title("July and August stand out", loc="left")
ax.set_ylabel("Visitors per month")
fig.supxlabel("Source: ticket desk, 2025. Night events not counted.",
              x=0.02, ha="left", fontsize=9)`),
    one({ t: 'build', q: 'Finish the chart with words. Give the axes the title "Whales come first" on the **left** side, the x label "Visitors in May 2025", and below the figure the note "Source: counters at the doors.".', given: `${sorted}\n${sheet}ax.barh(rooms["room"], rooms["visitors"])`, start: '', solution: 'ax.set_title("Whales come first", loc="left")\nax.set_xlabel("Visitors in May 2025")\nfig.supxlabel("Source: counters at the doors.",\n              x=0.02, ha="left", fontsize=9)', hint: '`ax.set_title(..., loc="left")`, `ax.set_xlabel(...)` and `fig.supxlabel(...)`.', done: 'Finding, unit, source. Now this chart can be sent to somebody who has never talked to you.', checks: [
      look('Title on the left and x label', 'Write `ax.set_title("Whales come first", loc="left")` and the x label "Visitors in May 2025".', 'print(ax.get_title("left"), "|", ax.get_title(), "|", ax.get_xlabel())', 'ax.set_title("Whales come first")\nax.set_xlabel("Visitors in May 2025")\nfig.supxlabel("Source: counters at the doors.")'),
      look('The source is below the figure', 'Use `fig.supxlabel` with the text "Source: counters at the doors.", with the point at the end.', 'print("Source: counters at the doors." in [t.get_text().strip() for t in fig.texts])', 'ax.set_title("Whales come first", loc="left")\nax.set_xlabel("Visitors in May 2025")') ] }),
    ask('Your chart shows visitors rising after the café opened. Which title can you defend?', [
      ['"Visitors rose by 9% in the months after the café opened"', 'Right. It says what happened and when, and leaves the reason open. The weather or the holidays may have helped.'],
      ['"The new café brings 9% more visitors"', '"Brings" says that the café is the reason. The chart only shows that one thing came after the other.'],
      ['"Everybody loves the new café"', 'Nobody was asked what they love. The chart counts visitors of the museum.'] ]) ] },

  { id: 'charts-11', title: 'Words on the chart', summary: 'Values, names at the lines, arrows, targets', steps: [
    read('Numbers on the bars', 'With few bars, write the values next to them. Readers then need no axis at all.\n\n`ax.barh` gives you the bars back. Hand them to `ax.bar_label`. `fmt="{:,.0f}"` writes thousands with a comma, and `padding=4` leaves a little space.\n\n`ax.xaxis.set_visible(False)` removes the axis that nobody needs any more.', `${sorted}
${sheet}bars = ax.barh(rooms["room"], rooms["visitors"])
ax.bar_label(bars, fmt="{:,.0f}", padding=4)
ax.xaxis.set_visible(False)
ax.set_title("Visitors in May")`),
    write('Draw the guided tours of each season as upright bars, and write the value at the end of each bar. The title is "Guided tours in 2025".', { start: `${plt}${terms}`, solution: `${plt}${terms}${sheet}bars = ax.bar(terms, guides)
ax.bar_label(bars)
ax.set_title("Guided tours in 2025")`, hint: 'Keep what `ax.bar` gives you: `bars = ax.bar(...)`. Then `ax.bar_label(bars)`.', done: 'Four bars and four numbers. With thirty bars, the numbers would hide the shape, so label only a few of them then.', mistakes: [
      [/^(?=[\s\S]*bar_label)(?![\s\S]*=\s*ax\.barh?\()(?![\s\S]*containers)/, '`ax.bar_label` needs the bars. Store them first: `bars = ax.bar(terms, guides)`.', `${plt}${terms}${sheet}ax.bar(terms, guides)
ax.bar_label(guides)
ax.set_title("Guided tours in 2025")`] ] }),
    read('Name the line, not the box', 'With a legend, the eye jumps between the box and the lines. Put each name at the **end of its line** instead.\n\n`ax.text(x, y, "...")` writes a text at a point of the chart, counted in the units of the axes. The last value of a list is `[-1]`.\n\n`va="center"` puts the middle of the text at this height. `va` stands for vertical alignment.', `${plt}${twoLines}${sheet}ax.plot(month, now, color="black")
ax.plot(month, before, color="gray")
ax.text(12.3, now[-1] + 150, "2025", va="center")
ax.text(12.3, before[-1] - 150, "2024", va="center")
ax.set_title("More visitors in nearly every month")
ax.set_xlabel("Month")`),
    write('Two entrances, five Saturdays. Draw one line for each, and write the names "Harbor side" and "Garden side" at the ends of the lines, at x = 5.1 and at the height of the last value. No legend.\n\nThe title is "The garden side fills up".', { start: `${plt}weeks = [1, 2, 3, 4, 5]
harbor = [210, 205, 214, 208, 211]
garden = [64, 88, 121, 149, 178]

`, solution: `${plt}weeks = [1, 2, 3, 4, 5]
harbor = [210, 205, 214, 208, 211]
garden = [64, 88, 121, 149, 178]

${sheet}ax.plot(weeks, harbor)
ax.plot(weeks, garden)
ax.text(5.1, harbor[-1], "Harbor side", va="center")
ax.text(5.1, garden[-1], "Garden side", va="center")
ax.set_title("The garden side fills up")`, hint: '`ax.text(5.1, harbor[-1], "...")` for the first name. Do the same for the other line.', done: 'If you print it without color, it still works, because each name touches its line.', mistakes: [
      [/^(?=[\s\S]*label\s*=)(?![\s\S]*\.text\()/, 'A `label` goes into a legend. Here the names stand at the ends of the lines, so use `ax.text(x, y, "...")`.', `${plt}weeks = [1, 2, 3, 4, 5]
harbor = [210, 205, 214, 208, 211]
garden = [64, 88, 121, 149, 178]
${sheet}ax.plot(weeks, harbor, label="Harbor side")
ax.plot(weeks, garden, label="Garden side")
ax.legend()
ax.set_title("The garden side fills up")`],
      [/\.text\([^)]*,\s*(harbor|garden)\s*,/, 'You gave the whole list as the height. Take the last value: `harbor[-1]`.', `${plt}weeks = [1, 2, 3, 4, 5]
harbor = [210, 205, 214, 208, 211]
garden = [64, 88, 121, 149, 178]
${sheet}ax.plot(weeks, harbor)
ax.plot(weeks, garden)
ax.text(5.1, harbor, "Harbor side")
ax.text(5.1, garden, "Garden side")
ax.set_title("The garden side fills up")`] ], probe: { code: 'spots = {t.get_text().strip(): t.get_position() for t in ax.texts}\nprint(all(abs(spots[n][1] - v[-1]) <= 12 and spots[n][0] >= 5 for n, v in (("Harbor side", harbor), ("Garden side", garden))))', why: 'Both names are there, but not next to their lines. Use x = 5.1 and the last value of each line as the height.' } }),
    read('An arrow to the reason', 'Why did the line jump? If you know it, write it there. `ax.annotate` takes the text, the point to show as `xy`, and the place of the text as `xytext`. `arrowprops` draws the arrow.\n\nOne or two such notes are enough. They should explain what the reader cannot see.', `${plt}${twoLines}${sheet}ax.plot(month, now)
ax.annotate("Under the Ice opens", xy=(4, 5630), xytext=(1, 7600),
            arrowprops={"arrowstyle": "->"})
ax.set_title("A new room, and a jump in April")
ax.set_xlabel("Month")
ax.set_ylabel("Visitors")`),
    gap('Point to the quiet day, and write the reason next to it.', `import matplotlib.pyplot as plt
fig, ax = plt.subplots()
ax.plot([1, 2, 3, 4, 5], [180, 192, 40, 188, 195])
ax.___("Storm warning", xy=___, ___=(3.3, 90),
            arrowprops={"arrowstyle": "->"})`, 'Now nobody has to ask what happened on day 3.', [
      [['annotate', 'Text, a point, and an arrow between them.'], ['text', '`ax.text` writes a text, but it knows no `xy` and draws no arrow.'], ['arrow', '`ax.arrow` draws only an arrow, and it wants four numbers.']],
      [['(3, 40)', 'Day 3, 40 visitors: first x, then y, as a pair in round brackets.'], ['(40, 3)', 'The x value comes first. This point is far outside the chart.'], ['3', 'A point needs two numbers, x and y.']],
      [['xytext', 'The place where the text stands.'], ['text', 'The text itself is the first value. Its place is called `xytext`.'], ['place', '`annotate` has no setting with this name.']] ]),
    read('Compare with a target', 'A number alone says little. Is 5,240 good? It depends on what you wanted.\n\n`ax.axhline(y)` draws a line across the whole chart. Use it for a target, a limit, or last year. Make it thin and dashed, so that it looks different from the data, and write its name on it.', `${plt}${terms}${sheet}ax.bar(terms, guides)
ax.axhline(90, color="black", linestyle="--", linewidth=1.5)
ax.text(3.45, 93, "Target: 90", ha="right")
ax.set_title("Two seasons miss the target")
ax.set_ylabel("Guided tours")`),
    write('The fire service allows 320 visitors at the same time. Draw the line of the day, a dashed line across at 320, and the text "Limit: 320" somewhere near it.\n\nThe title is "Over the limit at noon", and the y axis starts at 0.', { start: `${plt}hours = [10, 11, 12, 13, 14, 15, 16]
inside = [90, 210, 334, 341, 290, 248, 130]

`, solution: `${plt}hours = [10, 11, 12, 13, 14, 15, 16]
inside = [90, 210, 334, 341, 290, 248, 130]

${sheet}ax.plot(hours, inside)
ax.axhline(320, color="black", linestyle="--")
ax.text(16, 325, "Limit: 320", ha="right")
ax.set_ylim(bottom=0)
ax.set_title("Over the limit at noon")`, hint: '`ax.axhline(320, ...)` for the limit, `ax.text(x, y, "Limit: 320")` for its name, and `ax.set_ylim(bottom=0)`.', done: 'Without the line, this is a normal busy day. With it, somebody has to act.', mistakes: [
      [/axvline\(\s*320/, '`axvline` draws a line straight up. The limit is a height, so you need `ax.axhline(320)`.', `${plt}hours = [10, 11, 12, 13, 14, 15, 16]
inside = [90, 210, 334, 341, 290, 248, 130]
${sheet}ax.plot(hours, inside)
ax.axvline(320, color="black", linestyle="--")
ax.text(16, 325, "Limit: 320", ha="right")
ax.set_ylim(bottom=0)
ax.set_title("Over the limit at noon")`],
      [/^(?=[\s\S]*axhline)(?=[\s\S]*set_title)(?![\s\S]*(ylim))/, 'The y axis does not start at 0 yet. Add `ax.set_ylim(bottom=0)`.', `${plt}hours = [10, 11, 12, 13, 14, 15, 16]
inside = [90, 210, 334, 341, 290, 248, 130]
${sheet}ax.plot(hours, inside)
ax.axhline(320, color="black", linestyle="--")
ax.text(16, 325, "Limit: 320", ha="right")
ax.set_title("Over the limit at noon")`] ] }) ] },

  { id: 'charts-12', title: 'Time on the axis', summary: 'Real dates, whole weeks, and a calm line', steps: [
    read('Text is not time', 'If dates are **text**, matplotlib treats them as names: each gets the same distance, whether one day or eight months lie between them. The rise below looks steady. In truth, most of it took from March to November.\n\nWith real dates, the distances are right, and matplotlib writes only as many dates as fit. Use `parse_dates` or `pd.to_datetime`, as you learned in pandas.', `${both}date = ["2025-01-01", "2025-02-01", "2025-03-01", "2025-11-01"]
members = [4010, 4060, 4100, 4390]

fig, (top, below) = plt.subplots(2, 1, figsize=(5.2, 5))
top.plot(date, members, marker="o")
top.set_title("As text")
below.plot(pd.to_datetime(date), members, marker="o")
below.set_title("As real dates")`),
    one({ t: 'build', q: 'The museum is closed on Mondays, and `days.csv` has no row for them. Below, the dates are text: the closed days are gone, and the words under the axis are one black bar.\n\nRepair the program, so that the x axis shows real time.', start: `${get('days')}
${sheet}ax.plot(days["date"], days["visitors"])
ax.set_title("Visitors in May and June")`, solution: `${readDays}
${sheet}ax.plot(days["date"], days["visitors"])
ax.set_title("Visitors in May and June")`, hint: '`read_csv` needs to know which column holds dates.', done: 'Now you see the rhythm of the week: high on each weekend, low after it.', checks: [
      look('All days as a line, with the title', 'Draw `visitors` for all 52 open days with `ax.plot`, and keep the title "Visitors in May and June".', 'print(len(ax.lines[0].get_ydata()), int(sum(ax.lines[0].get_ydata())), ax.get_title())', `${readDays}\n${sheet}days = days.head(20)\nax.plot(days["date"], days["visitors"])\nax.set_title("Visitors in May and June")`),
      look('The dates are real dates', 'Read them with `parse_dates=["date"]`, or turn the column into dates with `pd.to_datetime`.', 'print(float(ax.lines[0].get_xdata(orig=False)[-1]) - float(ax.lines[0].get_xdata(orig=False)[0]))', `${get('days')}\n${sheet}ax.plot(days["date"].str[5:], days["visitors"])\nax.set_title("Visitors in May and June")`) ] }),
    read('Choose the form of the dates', 'Two tools from `matplotlib.dates` decide how the time axis looks. A **locator** says where the marks are. A **formatter** says how they are written, with the same signs as `strftime`.\n\n`"%b"` is a short month name, `"%d %b"` is 04 May.\n\nThis app writes short dates by itself. On your own computer, you see long ones such as 2025-07, so set the form.', `${mdates}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(months["month"], months["visitors"])
ax.xaxis.set_major_locator(mdates.MonthLocator(interval=2))
ax.xaxis.set_major_formatter(mdates.DateFormatter("%b"))
ax.set_title("One name for every second month")`),
    gap('Put a mark on the first of every month, and write only the short name.', `${mdates}
fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(months["month"], months["last_year"])
ax.xaxis.___(mdates.MonthLocator())
ax.xaxis.___(mdates.DateFormatter("___"))`, 'Where, and how. These two questions are all there is to a time axis.', [
      [['set_major_locator', 'It decides where the marks stand.'], ['set_major_formatter', 'A `MonthLocator` finds places. It cannot write them.'], ['set_major_ticks', 'The axis has no function with this name.']],
      [['set_major_formatter', 'It decides how each date is written.'], ['set_major_locator', 'A `DateFormatter` writes dates. It cannot choose places.'], ['set_label', '`set_label` takes a name for the axis. It does not change how dates are written.']],
      [['%b', 'Jan, Feb, Mar.'], ['%m', 'That writes the number of the month: 01, 02, 03.'], ['%B', 'That writes the full name, such as September. Twelve of them do not fit.']] ]),
    read('Days into weeks', 'Daily numbers jump with the weekend. To see the trend, add up each week: `resample("W")` makes groups of whole weeks from an index of dates, like a `groupby` for time. Each week is named after its **Sunday**.\n\nCareful with the ends. The data starts on Thursday, 1 May, so the first week has only four days. It looks like a bad week, but it is an **unfinished** one.', `${readDays}weekly = days.set_index("date")["visitors"].resample("W").sum()
print(weekly.head(3))

fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(weekly.index, weekly, marker="o")
ax.set_ylim(bottom=0)
ax.set_title("A bad first week? No, a short one")`),
    ask('On 9 July, you draw the visitors of each month. The last point, July, is far below June. What do you do?', [
      ['Leave July out, or mark it as "first 9 days"', 'Right. Nine days cannot be compared with thirty. This is one of the most frequent wrong alarms at work.'],
      ['Warn the director that the numbers are falling', 'They are not falling. July is not over, and most of its visitors have not come yet.'],
      ['Multiply July by three', 'That is a guess, and the second half of July may be holidays. If you show an estimate, mark it as one.'] ]),
    read('A calm line over a wild one', 'A **moving average** gives each day the average of itself and the days before it. `rolling(6).mean()` uses six rows, here one week with six open days. Every point then holds each weekday once, so the weekend no longer makes it jump.\n\nThe first five values are missing, because they have no full week behind them.\n\nShow both: the real days pale, the calm line strong.', `${readDays}week = days["visitors"].rolling(6).mean()
print(week.head(7).round(1).tolist())

fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(days["date"], days["visitors"], color="lightgray")
ax.plot(days["date"], week, color="black")
ax.set_title("June is a little busier than May")`),
    says('What does this print?', `import pandas as pd
visitors = pd.Series([3, 6, 9, 12])
print(visitors.rolling(3).mean().tolist())`, [
      ['[nan, nan, 6.0, 9.0]', 'Right. The first full group of three is 3, 6, 9 with the average 6. Then 6, 9, 12 gives 9.'],
      ['[6.0, 9.0, nan, nan]', 'Each value looks **back**, not ahead. So the missing ones are at the start.'],
      ['[3.0, 4.5, 6.0, 9.0]', 'pandas waits until three values are there. Only with `min_periods=1` would it start with fewer.'] ]),
    write('The shop wants to see its trend. Draw the daily `shop` income as one line with the label "Day", and on top of it the moving average over 6 rows with the label "Average of 6 open days".\n\nShow a legend. The title is "Income of the shop", and the y label "Euros".', { start: readDays, solution: `${readDays}calm = days["shop"].rolling(6).mean()

fig, ax = plt.subplots(figsize=(5.6, 3.3))
ax.plot(days["date"], days["shop"], color="lightgray", label="Day")
ax.plot(days["date"], calm, color="black",
        label="Average of 6 open days")
ax.legend()
ax.set_title("Income of the shop")
ax.set_ylabel("Euros")`, hint: '`days["shop"].rolling(6).mean()` gives the calm line. Draw both against `days["date"]`.', done: 'Always write next to a moving average how many days it holds. A longer one is calmer, but it shows every change later.', mistakes: [
      [/rolling\(\s*7\s*\)/, 'The museum is open six days a week, so seven rows are more than one week. Use `rolling(6)`.', `${readDays}${sheet}ax.plot(days["date"], days["shop"], label="Day")
ax.plot(days["date"], days["shop"].rolling(7).mean(), label="Average of 6 open days")
ax.legend()
ax.set_title("Income of the shop")
ax.set_ylabel("Euros")`],
      [/rolling\(\s*6\s*\)\s*(?!\s*\.\s*mean)/, '`rolling(6)` only makes the groups. Say what to work out: `.rolling(6).mean()`.', `${readDays}${sheet}ax.plot(days["date"], days["shop"], label="Day")
ax.plot(days["date"], days["shop"].rolling(6).sum(), label="Average of 6 open days")
ax.legend()
ax.set_title("Income of the shop")
ax.set_ylabel("Euros")`],
      [/["']visitors["']/, 'These are the visitors. The task is about the column `shop`.', `${readDays}${sheet}ax.plot(days["date"], days["visitors"], label="Day")
ax.plot(days["date"], days["visitors"].rolling(6).mean(), label="Average of 6 open days")
ax.legend()
ax.set_title("Income of the shop")
ax.set_ylabel("Euros")`] ] }) ] },
] }
