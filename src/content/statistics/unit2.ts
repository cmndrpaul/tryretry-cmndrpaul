import { ask, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, pd } from './data.ts'

const falls = `${pd}rooms = pd.DataFrame({
    "room": ["Space Hall", "Water Lab", "Dinosaur Walk", "Mirror Maze"],
    "visitors": [48000, 9000, 62000, 5200],
    "falls": [24, 18, 28, 13],
})
`
const days = { 'days.csv': `weather,umbrellas,visitors
dry,0,270
dry,12,320
rain,17,540
dry,7,330
rain,24,490
rain,21,560
dry,0,270
dry,0,310
rain,27,490
dry,3,330
rain,31,570
dry,0,370
rain,25,570
rain,21,580
` }
const getDays = `${pd}days = pd.read_csv("days.csv")\n`
const warm = `${pd}hall = pd.DataFrame({
    "degrees": [4, 10, 16, 22, 28, 34],
    "visitors": [120, 260, 340, 340, 260, 120],
})
`
const guide = `${pd}quiz = pd.DataFrame({
    "who": ["adult", "adult", "child", "child"],
    "guide": ["yes", "no", "yes", "no"],
    "people": [20, 80, 80, 20],
    "passed": [18, 68, 40, 9],
})
`

export const unit2: Unit = { title: 'Compare fairly', lessons: [
  { id: 'statistics-5', title: 'Percent, points and rates', summary: 'The same change, told in two ways', steps: [
    read('Percent or percentage points?', 'Last year 4% of the visitors became members. This year 5% did. What is the change?\n\nThe difference of the two shares is 1 **percentage point**.\n\nBut compared with the 4% from before, the share grew by a quarter: 25 **percent**.\n\nBoth are true. "Up 1 percent" is false, and it is a very common mistake. Say both numbers, and the start and the end.', `before = 0.04
now = 0.05
print("points: ", round((now - before) * 100, 1))
print("percent:", round((now - before) / before * 100, 1))`),
    says('The share of visitors who give money falls from 20% to 15%. What does this print?', `before, now = 0.20, 0.15
points = (now - before) * 100
percent = (now - before) / before * 100
print(round(points), round(percent))`, [
      ['-5 -25', 'Right. 5 percentage points less, and a quarter of the givers are gone. A headline will take the number that sounds bigger.'],
      ['-5 -5', 'The second line divides by the share from before. A loss of 5 points out of 20 is a quarter.'],
      ['-25 -5', 'It is the other way round: the plain difference comes first. That is -5 points.'] ]),
    write('Write `change(before, now)`. It takes two shares between 0 and 1 and returns a text such as `4.0% to 5.0%: +1.0 points, +25.0 percent`.\n\nIn an f-string, `:+.1f` writes a number with its sign and 1 decimal.', { start: `def change(before, now):
    

print(change(0.04, 0.05))
print(change(0.20, 0.15))`, solution: `def change(before, now):
    points = (now - before) * 100
    percent = (now - before) / before * 100
    return (f"{before * 100:.1f}% to {now * 100:.1f}%: "
            f"{points:+.1f} points, {percent:+.1f} percent")

print(change(0.04, 0.05))
print(change(0.20, 0.15))`, hint: 'Work out `points` and `percent` first. Then build the text from four numbers.', done: 'With the start, the end and both changes in one line, nobody can be misled. Two f-strings next to each other in brackets become one text.', probe: { code: 'print(change(0.5, 0.6), "|", change(0.02, 0.01))', why: 'We tried `change(0.5, 0.6)` and `change(0.02, 0.01)`. The texts should be `50.0% to 60.0%: +10.0 points, +20.0 percent` and `2.0% to 1.0%: -1.0 points, -50.0 percent`.' }, mistakes: [
      [/\/\s*now/, 'A change in percent is measured against the start. Divide by `before`.', `def change(before, now):
    points = (now - before) * 100
    percent = (now - before) / now * 100
    return (f"{before * 100:.1f}% to {now * 100:.1f}%: "
            f"{points:+.1f} points, {percent:+.1f} percent")

print(change(0.04, 0.05))
print(change(0.20, 0.15))`],
      [/^(?![\s\S]*:\+)/, 'The sign is missing for the first change. `:+.1f` writes a plus in front of a positive number.', `def change(before, now):
    points = (now - before) * 100
    percent = (now - before) / before * 100
    return (f"{before * 100:.1f}% to {now * 100:.1f}%: "
            f"{points:.1f} points, {percent:.1f} percent")

print(change(0.04, 0.05))
print(change(0.20, 0.15))`],
      [/^(?![\s\S]*return)/, 'The function prints, and gives back nothing, so you also see `None`. Use `return`.', `def change(before, now):
    points = (now - before) * 100
    percent = (now - before) / before * 100
    print(f"{before * 100:.1f}% to {now * 100:.1f}%: {points:+.1f} points, {percent:+.1f} percent")

print(change(0.04, 0.05))
print(change(0.20, 0.15))`] ] }),
    read('Per how many?', 'Henrik, who keeps the museum safe, counts the falls in each room. The Dinosaur Walk has the most. Is it the most dangerous room?\n\nIt also has the most visitors. A **count** grows with the number of people. A **rate** divides by them: falls per 1,000 visitors.\n\nBefore you compare two counts, ask: out of how many?', `${falls}print(rooms.sort_values("falls", ascending=False)[["room", "falls"]])`),
    write('Which room is the most dangerous for a single visitor? Add a column `rate`, the falls per **1,000** visitors, rounded to 2 decimals. Print `room` and `rate`, the highest first.', { start: falls, solution: `${falls}rooms["rate"] = (rooms["falls"] / rooms["visitors"] * 1000).round(2)
print(rooms.sort_values("rate", ascending=False)[["room", "rate"]])`, hint: 'Falls divided by visitors, times 1000. Then sort by the new column.', done: 'The order has turned around. The Mirror Maze had the fewest falls and has the highest rate, more than five times that of the Dinosaur Walk.', mistakes: [
      [/\/\s*rooms\["falls"\]\.sum/, 'That is the part of all falls that happened in each room. It says nothing about the visitors. Divide by `visitors`.', `${falls}rooms["rate"] = (rooms["falls"] / rooms["falls"].sum() * 1000).round(2)
print(rooms.sort_values("rate", ascending=False)[["room", "rate"]])`],
      [/visitors["']\]\s*\/\s*rooms\["falls/, 'This is turned around: visitors per fall. Divide the falls by the visitors.', `${falls}rooms["rate"] = (rooms["visitors"] / rooms["falls"] * 1000).round(2)
print(rooms.sort_values("rate", ascending=False)[["room", "rate"]])`],
      [/^(?![\s\S]*1_?000)/, 'Multiply by 1000 to get falls per 1,000 visitors.', `${falls}rooms["rate"] = (rooms["falls"] / rooms["visitors"]).round(2)
print(rooms.sort_values("rate", ascending=False)[["room", "rate"]])`] ] }),
    ask('A newspaper writes: "Risk in the museum doubled!" In 2025, 1 of 10,000 visitors was hurt. In 2026 it was 2 of 10,000. What is missing in the headline?', [
      ['How small the risk is: 1 more person per 10,000', 'Right. "Doubled" is true, and it says nothing about the size. Always ask: doubled from what? The starting value is called the **base rate**.'],
      ['Nothing, because doubling is always serious', 'From 1 to 2 of 10,000 is a doubling, and from 30 to 60 of 100 as well. One of them is far more serious.'],
      ['The headline is false, since the risk rose by 1 percent', 'It rose by 0.01 percentage **points**, which is 100 percent of the value from before. So "doubled" is correct.'] ]),
    says('Visitors fall by 20 percent in spring and rise by 20 percent in summer. What does this print?', `visitors = 1000
visitors = visitors * 0.8
visitors = visitors * 1.2
print(round(visitors))`, [
      ['960', 'Right. The 20 percent of summer are taken from a smaller number: 800, not 1000. Percent changes cannot be added up.'],
      ['1000', 'Minus 200 and plus 160 do not cancel out. Each percent change has its own starting value.'],
      ['1040', 'The rise is 20 percent of 800, so 160. That is less than the 200 that were lost.'] ]),
    ask('Bao compares 60 guides by the share of guests who give them 5 stars. The five best **and** the five worst guides all had fewer than 15 guests. What is the most likely reason?', [
      ['With few guests, a share swings a lot by chance', 'Right. One guest more or less changes a share of 10 guests by 10 points, and a share of 500 guests by 0.2. So small groups land at both ends of such lists. Show the number of guests, and compare only groups that are large enough.'],
      ['Guides with few guests are either very good or very bad', 'That would be a strange coincidence. Chance alone produces the same picture, as you will see for yourself when you simulate it.'],
      ['The large groups were counted wrongly', 'Nothing points to that. Shares from many guests lie close together because luck evens out.'] ]) ] },

  { id: 'statistics-6', title: 'Two columns together', summary: 'What correlation sees, and what it misses', steps: [
    read('Do they move together?', 'People who see more rooms stay longer. The **correlation** puts this into one number, called r. It asks: when one value is above its mean, is the other one above its mean too?\n\nr = 1: all points lie on a straight line that goes up. r = -1: on a line that goes down. r = 0: no straight line helps.\n\n`a.corr(b)` works it out.', `${load}rooms, minutes = visits["rooms"], visits["minutes"]
both = (rooms > rooms.mean()) == (minutes > minutes.mean())
print("same side of the mean:", both.sum(), "of", len(visits))
print("r =", round(rooms.corr(minutes), 2))`),
    says('The second list is made from the first. What does this print?', `import pandas as pd
rooms = pd.Series([1, 2, 3, 4])
print(round(rooms.corr(rooms * 10), 1),
      round(rooms.corr(rooms * 0.1 + 5), 1),
      round(rooms.corr(-rooms), 1))`, [
      ['1.0 1.0 -1.0', 'Right. r does not say how **steep** the line is. 10 minutes more per room and 0.1 minutes more per room both give 1, when the points lie exactly on a line.'],
      ['1.0 0.1 -1.0', 'r looks at how close the points are to a line, not at how fast the line climbs. The second one is a perfect line too.'],
      ['10.0 0.1 -1.0', 'r always lies between -1 and 1. The steepness is another number. You will meet it later in this course.'] ]),
    gap('Print how closely the time in the museum and the money in the shop move together.', `${load}r = visits["minutes"].___(visits["___"])
print(round(r, 2))`, 'A value of -0.37. Does a longer visit make people spend less? Look at the next step before you tell the shop.', [
      [['corr', 'Short for correlation. The other column goes into the brackets.'], ['cor', 'That is the name in another language, called R. In pandas it is `corr`.'], ['mean', '`mean` works with one column only.']],
      [['spent', 'The money in the shop.'], ['money', 'The table has no column with this name, so pandas stops with a KeyError.'], ['rooms', 'That is how many rooms they saw, not what they spent.']] ]),
    read('One person can make it', 'r uses distances from the mean, so one extreme value can create a correlation, or hide one.\n\nThe teacher with the 184 euros stayed for only 21 minutes. This single point pulls r down to -0.37. Without it, nothing is left.\n\nA more robust way first replaces each value by its **rank**: 1 for the smallest, 2 for the next one. This is the **Spearman** correlation, `method="spearman"`.', `${load}a, b = visits["minutes"], visits["spent"]
print("all:       ", round(a.corr(b), 2))
print("Spearman:  ", round(a.corr(b, method="spearman"), 2))
rest = visits[visits["spent"] < 184]
print("without 1: ", round(rest["minutes"].corr(rest["spent"]), 2))`),
    write('The museum hall gets too cold or too hot. This table shows the temperature and the visitors who stay for the talk.\n\nPrint r between `degrees` and `visitors`, rounded to 2 decimals. Then print r again, only for the rows with **less than 20** degrees.', { start: `${warm}
`, solution: `${warm}print(round(hall["degrees"].corr(hall["visitors"]), 2))
cold = hall[hall["degrees"] < 20]
print(round(cold["degrees"].corr(cold["visitors"]), 2))`, hint: 'Filter the table first and give it a name. Then use `corr` on its two columns.', done: 'r is 0, although the temperature decides nearly everything here. The numbers climb and fall again, and no straight line can show that. r = 0 means "no straight line", not "no connection". So look at the data before you trust r.', mistakes: [
      [/>\s*20/, 'These are the warm rows. "Less than 20" is `< 20`.', `${warm}print(round(hall["degrees"].corr(hall["visitors"]), 2))
cold = hall[hall["degrees"] > 20]
print(round(cold["degrees"].corr(cold["visitors"]), 2))`],
      [/^(?![\s\S]*<)/, 'The second line needs only the rows below 20 degrees. Filter with a mask first.', `${warm}print(round(hall["degrees"].corr(hall["visitors"]), 2))
print(round(hall["degrees"].corr(hall["visitors"]), 2))`] ] }),
    read('Umbrellas bring visitors?', 'The cloakroom counts the umbrellas it finds each evening. On days with many umbrellas, many visitors came: r = 0.89.\n\nShould the museum put out umbrellas? Of course not. When it rains, people carry umbrellas, **and** they choose a museum over the beach. The rain causes both.\n\nWhen A and B move together, there are four explanations: A causes B, B causes A, something else causes both, or it was chance.', `${getDays}print(days.head(4))
print("r =", round(days["umbrellas"].corr(days["visitors"]), 2))`, { files: days }),
    write('If the rain causes both, the correlation should disappear when you compare rainy days only with rainy days, and dry days only with dry days.\n\nLoop over `days.groupby("weather")`, which gives a name and a small table each time. Print the name and r, rounded to 1 decimal.', { files: days, start: `${getDays}
for name, group in days.groupby("weather"):
    `, solution: `${getDays}
for name, group in days.groupby("weather"):
    r = group["umbrellas"].corr(group["visitors"])
    print(name, round(r, 1))`, hint: 'Inside the loop, `group` is a normal table. Use its two columns.', done: 'Of 0.89, nearly nothing is left. From 7 days each, chance alone can well make a 0.2. A third thing that influences both columns is called a **confounder**. Keeping it fixed, as you did here, is one way to look behind it.', mistakes: [
      [/days\["umbrellas"\]\.corr/, 'This takes the whole table each time. Use `group`, the days with one kind of weather.', `${getDays}
for name, group in days.groupby("weather"):
    print(name, round(days["umbrellas"].corr(days["visitors"]), 1))`],
      [/^(?![\s\S]*print\(\s*name)/, 'Print the name of the group too, so the reader knows which weather it is.', `${getDays}
for name, group in days.groupby("weather"):
    print(round(group["umbrellas"].corr(group["visitors"]), 1))`] ] }),
    ask('Members of the museum are healthier than other people in the city: r is clearly above 0. A flyer wants to say "Our museum keeps you healthy". What do you answer?', [
      ['We cannot know. Healthy people may also be the ones who can come', 'Right. Being ill keeps people at home, so health may cause the visits. Money and age may influence both. The flyer needs an experiment, or a more careful sentence.'],
      ['It is true, since r is clearly above 0', 'r says that the two move together. It says nothing about which one is the cause, or whether a third thing moves both.'],
      ['It is false, since correlation never comes from a cause', 'Sometimes it does. Correlation alone does not **prove** a cause, and it does not rule one out either.'] ]) ] },

  { id: 'statistics-7', title: 'When the total turns around', summary: 'Hidden groups and Simpson\'s paradox', steps: [
    read('A guide that makes things worse?', 'Visitors could borrow an audio guide. At the exit, 200 people tried a short quiz. With the guide, 58% passed. Without it, 77% did.\n\nFolasade, who made the guide, is shocked. Before she throws it away, look at **who** borrowed it: mostly children. And the quiz is harder for children, with or without a guide.', `${guide}total = quiz.groupby("guide")[["people", "passed"]].sum()
total["share"] = total["passed"] / total["people"]
print(total)`),
    write('Now look at adults and children separately. Add a column `share` to `quiz`: the part of the people who passed. Print the whole table.', { start: guide, solution: `${guide}quiz["share"] = quiz["passed"] / quiz["people"]
print(quiz)`, hint: 'One new column from two old ones.', done: 'Adults: 90% with the guide, 85% without. Children: 50% with, 45% without. The guide is ahead in **both** groups, and behind in the total. This is called **Simpson\'s paradox**.', mistakes: [
      [/people["']\]\s*\/\s*quiz\["passed/, 'That is turned around. The part comes first: passed divided by people.', `${guide}quiz["share"] = quiz["people"] / quiz["passed"]
print(quiz)`],
      [/\.sum\(\)/, 'Divide row by row. With `.sum()`, all people are in one pot again.', `${guide}quiz["share"] = quiz["passed"] / quiz["people"].sum()
print(quiz)`] ] }),
    ask('How can the guide win in both groups and lose in the total?', [
      ['Most people with a guide are children, and children pass less often', 'Right. 80 of the 100 people with a guide were children, but only 20 of the 100 without. The total compares mostly children with mostly adults. It measures age more than the guide.'],
      ['There must be a mistake somewhere in the sums of the table', 'All sums are right: 18 + 40 = 58 of 100, and 68 + 9 = 77 of 100. The surprise comes from the mix of the groups.'],
      ['The groups are too small, and with more people it would not happen', 'With a hundred times as many people and the same mix, the same thing happens. More data does not cure this.'] ]),
    read('Give both sides the same mix', 'A fair comparison asks: what would the shares be if both sides had the **same mix** of adults and children?\n\nTake one mix for both, for example half and half. For each side, multiply the share of each group by its part of the mix, and add up. That is the weighted mean from the first lesson.\n\nWith the guide: 0.5 times 90% plus 0.5 times 50% gives 70%.', `mix = {"adult": 0.5, "child": 0.5}
with_guide = {"adult": 0.90, "child": 0.50}
print(sum(mix[who] * with_guide[who] for who in mix))`),
    write('Work out the fair share for both sides. In the real museum, 60% of the visitors are adults and 40% are children.\n\n`map` puts the right part of the mix next to each row. Store one number for each value of `guide` in `fair`. The last line prints it.', { start: `${guide}quiz["share"] = quiz["passed"] / quiz["people"]
mix = {"adult": 0.6, "child": 0.4}
quiz["part"] = quiz["who"].map(mix)

print(fair.round(2).to_string())`, solution: `${guide}quiz["share"] = quiz["passed"] / quiz["people"]
mix = {"adult": 0.6, "child": 0.4}
quiz["part"] = quiz["who"].map(mix)
quiz["piece"] = quiz["share"] * quiz["part"]
fair = quiz.groupby("guide")["piece"].sum()
print(fair.round(2).to_string())`, hint: 'Multiply `share` and `part` in each row, and store it. Then add up the products for each value of `guide` with `groupby`.', done: '0.74 with the guide, 0.69 without: 5 points more, as in each group. Folasade keeps her guide. But children are not the only possible difference, so this is still not a proof.', mistakes: [
      [/\["share"\]\s*\.(mean|sum)\(\)/, 'This gives adults and children the same weight. Multiply `share` by `part` first, then add up.', `${guide}quiz["share"] = quiz["passed"] / quiz["people"]
fair = quiz.groupby("guide")["share"].mean()
print(fair.round(2).to_string())`],
      [/groupby\([^)]*\)\[[^\]]*\]\.mean\(\)/, 'The parts already add up to 1, so use `sum()`. The mean divides by 2 once more.', `${guide}quiz["share"] = quiz["passed"] / quiz["people"]
mix = {"adult": 0.6, "child": 0.4}
quiz["part"] = quiz["who"].map(mix)
quiz["piece"] = quiz["share"] * quiz["part"]
fair = quiz.groupby("guide")["piece"].mean()
print(fair.round(2).to_string())`] ] }),
    ask('Bao wants to split people by how long they stayed, and compare people with and without the guide inside each group. The guide itself makes people stay longer. Is that a good idea?', [
      ['No, the guide changes the visit length, so splitting by it hides a part of the effect', 'Right. Split by things that were there **before**, such as age. If you compare only people with the same visit length, you remove what the guide achieved by keeping them longer.'],
      ['Yes, more groups are always fairer', 'Only groups that existed before the guide was given out make the comparison fairer. This one was changed by the guide.'],
      ['Yes, because visit length and age are the same kind of thing', 'A guide cannot change how old somebody is. It can change how long they stay. That is the difference that matters.'] ]),
    read('Let chance decide', 'You found the children because you thought of them. What about the things nobody thought of: interest, language, tired feet?\n\nThere is one cure for all of them. **Toss a coin for each visitor**: guide or no guide. Then both groups have nearly the same mix of everything, also of what nobody wrote down. The larger the groups, the closer the mix. This is a **randomized experiment**.\n\nThe example gives 1,000 people to two groups by chance. `sample(frac=1)` shuffles all rows of a table.', `${pd}people = pd.DataFrame({"age": ["child"] * 400 + ["adult"] * 600})
mixed = people.sample(frac=1, random_state=3)
with_guide, without = mixed.iloc[:500], mixed.iloc[500:]
print((with_guide["age"] == "child").mean())
print((without["age"] == "child").mean())`),
    ask('Which of these can show that the guide **causes** better results?', [
      ['A coin decides for each visitor who gets a guide', 'Right. Then the groups differ only by chance and by the guide. How much chance alone can do is what the rest of this course is about.'],
      ['Compare people who chose a guide with those who did not', 'People who choose a guide may be more curious from the start. You cannot separate that from the guide.'],
      ['Compare this year, with guides, to last year, without', 'Much more may have changed: the exhibits, the quiz, the visitors, the weather.'] ]) ] },
] }
