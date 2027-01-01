import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, np, pd } from './data.ts'

const days = `${pd}days = pd.DataFrame({
    "day": ["Tue", "Wed", "Sat"],
    "visitors": [100, 150, 750],
    "minutes": [110, 100, 70],
})
`
const waits = `${pd}waits = pd.Series([2, 3, 3, 4, 5, 5, 6, 8, 12, 20])
`
const gate = { 'gate.csv': `id,minutes
401,75
402,62
403,88
404,1440
405,95
406,70
407,205
408,81
409,-3
410,66
411,90
412,78
` }
const getGate = `${pd}gate = pd.read_csv("gate.csv")\n`

export const unit1: Unit = { title: 'Describe what you have', lessons: [
  { id: 'statistics-1', title: 'Which average?', summary: 'Mean, median, and when each one misleads', steps: [
    read('A new job at the museum', 'You now work for the Corvane Science Museum. Your boss, Ilse Marchetti, wants decisions that rest on numbers, not on feelings.\n\nThe file `visits.csv` has one row per visitor: the ticket, how many rooms they saw, how many minutes they stayed, and how many euros they spent in the shop.\n\nThe **mean** is the sum divided by the count. Most people say "average" when they mean this one.', `${load}spent = visits["spent"]
print(visits.head(3))
print(spent.sum() / len(spent))
print(spent.mean())`),
    says('Five people pay in the shop. What does this print?', `import pandas as pd
usual = pd.Series([4, 5, 6, 7, 8])
one_big = pd.Series([4, 5, 6, 7, 98])
print(usual.mean(), one_big.mean())`, [
      ['6.0 24.0', 'Right. One person moved the mean from 6 to 24, and nobody in the second list paid anything close to 24.'],
      ['6.0 6.0', 'The value in the **middle** is 6 in both lists. The mean uses the sum, so the 98 counts with its full size.'],
      ['6.0 98.0', '98 is the largest value. The mean shares the sum of 120 between five people.'] ]),
    read('The one in the middle', 'The **median** is the middle value after sorting. About half of the values lie below it, and about half above. With an even number of values, it lies halfway between the two in the middle.\n\nThe median asks only who stands in the middle. It does not care how far away the others are. So one huge value hardly moves it.', `${load}spent = visits["spent"]
print("Mean:  ", spent.mean())
print("Median:", spent.median())
print(sorted(spent)[-5:])`),
    write('The mean is much higher than the median here. Print two lines: how many of the 40 visitors spent **more than the mean**, and the mean **without** the visitor who spent 184 euros, rounded to 2 decimals.', { start: `${load}spent = visits["spent"]
`, solution: `${load}spent = visits["spent"]
print((spent > spent.mean()).sum())
print(round(spent[spent < 184].mean(), 2))`, hint: 'A comparison gives True and False, and `sum` counts each True. For the second line, filter the Series first.', done: 'Only 12 of 40 spent more than "the average". Without one person, the mean falls from 12.68 to 8.28. That visitor is a teacher who bought books for a whole class.', mistakes: [
      [/>\s*spent\.median/, 'That compares with the median. The task asks for the mean.', `${load}spent = visits["spent"]
print((spent > spent.median()).sum())
print(round(spent[spent < 184].mean(), 2))`],
      [/len\(\s*spent\s*>/, '`len` counts every row, True or False. Use `.sum()` on the comparison to count the True ones.', `${load}spent = visits["spent"]
print(len(spent > spent.mean()))
print(round(spent[spent < 184].mean(), 2))`],
      [/\/\s*39|\/\s*40/, 'Take the person out of the values first, then use `.mean()`. Dividing by hand needs the right sum **and** the right count.', `${load}spent = visits["spent"]
print((spent > spent.mean()).sum())
print(round(spent.sum() / 39, 2))`] ] }),
    read('Each one lies in its own way', 'The mean belongs to the **total**: mean times count gives the sum back. Use it for money, stock and planning. But do not call it "the typical visitor" when a few values are huge.\n\nThe median describes a **person in the middle**. But it hides the rest. If more than half of the people buy nothing, the median is 0, even when the shop does very well.\n\nWhen the two differ a lot, show both.', `${pd}sunday = pd.Series([0, 0, 0, 0, 45, 60, 0, 30, 0])
print("Median:", sunday.median())
print("Mean:  ", sunday.mean())
print("Total: ", sunday.mean() * len(sunday))`),
    ask('Next month 6,000 visitors are expected. Ilse wants to know how much money the shop will take. Which number do you need?', [
      ['The mean per visitor, times 6,000', 'Right. Money is a total, and only the mean gives the total back. The big buyers are part of the income, so they must count. Say too that the estimate depends a lot on a few big buyers.'],
      ['The median per visitor, times 6,000', 'For our 40 visitors, that would give 7.5 times 40, which is 300 euros. The shop really took 507. The median leaves out how much the big buyers spend.'],
      ['The largest amount, times 6,000', 'Hardly anybody spends 184 euros. This would be far too much.'] ]),
    fix('How long does a visitor stay on average? Your colleague Bao took the mean of the three daily means. But 750 people came on Saturday, and only 100 on Tuesday.\n\nFix it, so each **visitor** counts the same. The result should be `78.5`.', { start: `${days}print(round(days["minutes"].mean(), 1))`, solution: `${days}total = (days["visitors"] * days["minutes"]).sum()
print(round(total / days["visitors"].sum(), 1))`, hint: 'First find all minutes of all visitors together. Then divide by all visitors.', done: 'This is called a **weighted mean**. The plain mean of the days was 93.3, because it treated a quiet Tuesday like a full Saturday. Never take the mean of means when the groups have different sizes.', must: [{ has: /sum\(|average\(|dot\(/, why: 'The number is right. Now let the program work it out from the column `visitors`.' }], mistakes: [
      [/\/\s*(3|len\(\s*days\s*\))/, 'You added up the minutes of all visitors, so divide by the number of visitors, not by the number of days.', `${days}total = (days["visitors"] * days["minutes"]).sum()
print(round(total / len(days), 1))`],
      [/days\["minutes"\]\.median/, 'The median also treats the three days alike. Multiply the minutes by the visitors of each day.', `${days}print(round(days["minutes"].median(), 1))`] ] }),
    write('Ilse asks for both numbers side by side. Print a table with one row per `ticket` and the columns `people`, `mean` and `median` of `spent`, rounded to 1 decimal.', { start: load, solution: `${load}report = visits.groupby("ticket").agg(
    people=("id", "size"),
    mean=("spent", "mean"),
    median=("spent", "median"),
)
print(report.round(1))`, hint: '`groupby("ticket").agg(...)` with one line for each new column, as in the pandas course.', done: 'Adults have the highest mean, but seniors have the highest median. Both are true: the 184 euros came from one adult.', mistakes: [
      [/minutes/, 'This is about money in the shop. Use the column `spent`.', `${load}print(visits.groupby("ticket").agg(
    people=("id", "size"),
    mean=("minutes", "mean"),
    median=("minutes", "median"),
).round(1))`],
      [/^(?![\s\S]*round)/, 'The table has too many digits. Add `.round(1)`.', `${load}print(visits.groupby("ticket").agg(
    people=("id", "size"),
    mean=("spent", "mean"),
    median=("spent", "median"),
))`] ] }) ] },

  { id: 'statistics-2', title: 'How far apart?', summary: 'Range, quantiles and the middle half', steps: [
    read('The same mean, two different days', 'At which counter would you like to wait? Both have a mean of 10 minutes. At the first one you know what you get. At the second one you may wait 25.\n\nA mean without its **spread** tells half of the story.\n\nThe first idea is the **range**: the largest value minus the smallest. It depends on two people only, so it jumps around from day to day.', `${pd}first = pd.Series([9, 10, 10, 11])
second = pd.Series([1, 4, 10, 25])
for name, wait in [("first", first), ("second", second)]:
    print(name, wait.mean(), wait.max() - wait.min())`),
    read('Quantiles', 'Sort the values and walk along the line. The **quantile** 0.9 is the value where you have passed 90 percent of them. So about 90 percent are at or below it. People also call it the 90th percentile.\n\nThe median is the quantile 0.5.\n\nWhen the place falls between two values, pandas goes the right part of the way between them.', `${waits}print(waits.median(), waits.quantile(0.5))
print(round(waits.quantile(0.9), 1))
print((waits <= waits.quantile(0.9)).mean())
print(pd.Series([10, 20]).quantile(0.25))`),
    says('What does this print?', `import pandas as pd
wait = pd.Series([40, 10, 30, 20, 50])
print(wait.quantile(0.5), wait.quantile(1))`, [
      ['30.0 50.0', 'Right. pandas sorts first, so the middle is 30. The quantile 1 is the largest value, and the quantile 0 the smallest.'],
      ['30.0 1.0', '`1` is the place on the way from 0 to 1. At its end stands the largest value, 50.'],
      ['25.0 50.0', '25 would be the middle of 10, 20, 30 and 40. There are five values, so one of them is in the middle: 30.'] ]),
    write('Ilse wants to put up a sign at the ticket counter: "9 of 10 visitors wait ... minutes or less." Which number belongs there? Print the quantile, **rounded up** to a whole minute with `math.ceil`.', { start: `import math
${waits}`, solution: `import math
${waits}print(math.ceil(waits.quantile(0.9)))`, hint: '9 of 10 is 0.9. Put `math.ceil(...)` around the quantile.', done: 'The mean wait is 6.8 minutes. A sign with "7 minutes" would be wrong for 3 of these 10 people. For a promise, use a quantile.', mistakes: [
      [/quantile\(\s*90\s*\)/, 'pandas wants a number from 0 to 1. 90 percent is `0.9`.', `import math
${waits}print(math.ceil(waits.quantile(90)))`],
      [/quantile\(\s*0?\.1\s*\)/, 'The quantile 0.1 is the wait that only 1 of 10 people stay under. You need 0.9.', `import math
${waits}print(math.ceil(waits.quantile(0.1)))`],
      [/\.mean\(/, 'The mean says nothing about how many people wait longer. Use `quantile(0.9)`.', `import math
${waits}print(math.ceil(waits.mean()))`] ] }),
    read('The middle half', 'The quantiles 0.25, 0.5 and 0.75 cut the values into four parts, so they are called **quartiles**. `quantile` takes a list, too.\n\nFrom the first to the third quartile lies the middle half of the people. The distance between them is the **interquartile range**, or IQR. One strange visitor cannot change it much.', `${load}minutes = visits["minutes"]
print(minutes.quantile([0.25, 0.5, 0.75]))
iqr = minutes.quantile(0.75) - minutes.quantile(0.25)
print("IQR:", iqr)
print("Range:", minutes.max() - minutes.min())`),
    gap('Work out how wide the middle half of the shop money is.', `${load}spent = visits["spent"]
low = spent.quantile(___)
high = spent.___(0.75)
print(high ___ low)`, 'The middle half lies between 0.75 and 13 euros. The range of the same column is 184, because of one person.', [
      [['0.25', 'A quarter of the visitors spent this much or less.'], ['0.5', 'That is the median, so you would get only the upper half of the box.'], ['25', 'pandas wants a number from 0 to 1, and stops with an error.']],
      [['quantile', 'The value at a place in the sorted line.'], ['median', '`median` is always the place 0.5. It takes no other place.'], ['quartile', 'pandas has no method with this name. Use `quantile(0.75)`.']],
      [['-', 'The distance between the two.'], ['+', 'A distance is a difference, not a sum.'], ['/', 'That says how many times larger one is, not how far apart they are.']] ]),
    write('Write `iqr(values)`, which returns the interquartile range of a Series. Then use it on the `minutes` of each ticket: the two lines at the end are typed for you.', { start: `${load}def iqr(values):
    

print(iqr(pd.Series([1, 2, 3, 4, 5])))
print(visits.groupby("ticket")["minutes"].agg(iqr))`, solution: `${load}def iqr(values):
    return values.quantile(0.75) - values.quantile(0.25)

print(iqr(pd.Series([1, 2, 3, 4, 5])))
print(visits.groupby("ticket")["minutes"].agg(iqr))`, hint: 'Take the quantile 0.25 away from the quantile 0.75.', done: '`agg` also takes a function of your own. It gets the values of one group at a time. The seniors are closest together, so their plans are easiest to predict. But there are only 8 of them.', probe: { code: 'print(iqr(pd.Series([10, 0, 40, 30, 20])), iqr(pd.Series([5, 5, 5])))', why: 'We tried `iqr` with `[10, 0, 40, 30, 20]`, where it is 20, and with three equal values, where it is 0. Use the parameter `values`, not a fixed column.' }, mistakes: [
      [/quantile\([^)]*25[^)]*\)\s*-\s*[\w.]*quantile\([^)]*75/, 'The larger one comes first. A width is never negative.', `${load}def iqr(values):
    return values.quantile(0.25) - values.quantile(0.75)

print(iqr(pd.Series([1, 2, 3, 4, 5])))
print(visits.groupby("ticket")["minutes"].agg(iqr))`],
      [/^(?![\s\S]*return)/, 'The function works out the number, but gives nothing back. Add `return`.', `${load}def iqr(values):
    values.quantile(0.75) - values.quantile(0.25)

print(iqr(pd.Series([1, 2, 3, 4, 5])))`],
      [/max\(\)/, 'That is the range. It depends on the two most extreme people. Use the quantiles 0.75 and 0.25.', `${load}def iqr(values):
    return values.max() - values.min()

print(iqr(pd.Series([1, 2, 3, 4, 5])))
print(visits.groupby("ticket")["minutes"].agg(iqr))`] ] }),
    ask('In a report you read: "The 95th percentile of the visit length is 130 minutes." What does that say?', [
      ['About 95 of 100 visitors stay 130 minutes or less', 'Right. And about 5 of 100 stay longer. That helps you plan when the last guests leave.'],
      ['Visitors stay 95 percent of 130 minutes', 'A percentile is a place in the sorted line of visitors. It is not a part of the time.'],
      ['95 visitors stay exactly 130 minutes', 'It is a share of all visitors, whatever their number is. And most of them stay less than 130 minutes, not exactly that long.'] ]) ] },

  { id: 'statistics-3', title: 'The standard deviation', summary: 'The usual distance from the mean', steps: [
    read('How far from the mean?', 'The IQR looks at two places in the line. The **standard deviation** uses every value. Follow the steps:\n\n1. How far is each value from the mean? These distances always add up to 0, so their mean says nothing.\n\n2. Square them. Now none is negative.\n\n3. Take the mean of the squares. This is called the **variance**.\n\n4. Take the square root, `** 0.5`, to get back to minutes.', `${pd}minutes = pd.Series([60, 80, 100])
away = minutes - minutes.mean()
print(away.tolist(), away.sum())
squares = away ** 2
print(squares.tolist())
variance = squares.mean()
print(round(variance ** 0.5, 2))`),
    gap('Work out the standard deviation of four waiting times by hand.', `import pandas as pd
wait = pd.Series([2, 4, 4, 6])
away = wait - wait.___()
variance = (away ** ___).mean()
print(round(variance ** ___, 2))`, 'About 1.41 minutes: the usual distance from the mean of 4.', [
      [['mean', 'The distance from the center of the values.'], ['sum', 'The sum is 16, and no waiting time is near it.'], ['std', 'That is what you are working out now.']],
      [['2', 'Squares are never negative, and large distances count more.'], ['1', 'Then the distances stay as they are, and they add up to 0.'], ['0.5', 'The square root of a negative distance is not a number. Square first, and take the root at the end.']],
      [['0.5', 'This is the square root. It brings you back from squared minutes to minutes.'], ['2', 'That would square a second time. You want the way back.'], ['1', 'Then you print the variance, which is in squared minutes.']] ]),
    read('Divide by n, or by n - 1?', 'Our 40 visitors are only a few of all visitors. A few people always lie a little closer to **their own** mean than to the mean of everybody. So their spread usually comes out a little too small.\n\nDividing by n - 1, one less than the count, corrects this for the variance.\n\npandas divides by n - 1. **NumPy divides by n.** The setting `ddof` says how much is taken away: `ddof=1` is n - 1.', `${np}values = [60, 80, 100]
print("pandas:", pd.Series(values).std())
print("NumPy: ", np.std(values))
print("NumPy, ddof=1:", np.std(values, ddof=1))`),
    says('Two tools, the same three numbers. What does this print?', `import numpy as np
import pandas as pd
wait = [2, 4, 6]
print(pd.Series(wait).std(), round(np.std(wait), 2))`, [
      ['2.0 1.63', 'Right. The squares add up to 8. pandas divides by 2 and gets 4, NumPy divides by 3. With 3 values the difference is large. With 3,000 you would not see it.'],
      ['2.0 2.0', 'They use different rules. NumPy divides by n, unless you add `ddof=1`.'],
      ['1.63 2.0', 'It is the other way round: pandas divides by n - 1, so its result is the larger one.'] ]),
    ask('You have the visit lengths of 40 people and want to say something about **all** visitors of the year. Which one do you use?', [
      ['n - 1, as pandas does', 'Right. The 40 people are a sample, and their mean is only an estimate. Use n only when you really have everybody, such as the 12 guides of the museum and nobody else.'],
      ['n, because there are 40 people', 'That is right when these 40 are everybody you care about. Here they stand for many others, and then n gives a spread that is a little too small.'],
      ['It does not matter which, if you do not say it', 'With 40 values the difference is about 1 percent. But others must be able to check your number, so choose the right one and say which it is.'] ]),
    write('Write `spread(values)`, which works out the standard deviation of a Series with **n - 1**, step by step and without `.std()`.\n\nThe two printed numbers must be equal.', { start: `${load}def spread(values):
    

print(round(spread(visits["minutes"]), 4))
print(round(visits["minutes"].std(), 4))`, solution: `${load}def spread(values):
    away = values - values.mean()
    variance = (away ** 2).sum() / (len(values) - 1)
    return variance ** 0.5

print(round(spread(visits["minutes"]), 4))
print(round(visits["minutes"].std(), 4))`, hint: 'Distances, squares, `.sum()`, divided by `len(values) - 1`, then `** 0.5`.', done: 'About 26.6 minutes. You will never write this at work, but now you know what the number is made of.', probe: { code: 'print(round(spread(pd.Series([1, 2, 6])), 4))', why: 'We tried `spread` with `[1, 2, 6]`. It should give 2.6458. Use the parameter `values`.' }, must: [{ has: /^(?![\s\S]*def spread[^\n]*\n(?:[ \t][^\n]*\n|\n)*?[ \t][^\n]*\.std\()/, why: 'The result is right. This time, work it out in steps, without `.std()` in the function.' }], mistakes: [
      [/\*\*\s*2\s*\)\.mean\(\)/, '`.mean()` divides by n. Use `.sum()` and divide by `len(values) - 1`.', `${load}def spread(values):
    away = values - values.mean()
    return (away ** 2).mean() ** 0.5

print(round(spread(visits["minutes"]), 4))
print(round(visits["minutes"].std(), 4))`],
      [/\/\s*len\(values\)\s*-\s*1/, 'Python divides first and then takes 1 away. Put brackets around `(len(values) - 1)`.', `${load}def spread(values):
    away = values - values.mean()
    return ((away ** 2).sum() / len(values) - 1) ** 0.5

print(round(spread(visits["minutes"]), 4))
print(round(visits["minutes"].std(), 4))`],
      [/^(?![\s\S]*(0\.5|sqrt))/, 'This is the variance, in squared minutes. Take the square root at the end: `** 0.5`.', `${load}def spread(values):
    away = values - values.mean()
    return (away ** 2).sum() / (len(values) - 1)

print(round(spread(visits["minutes"]), 4))
print(round(visits["minutes"].std(), 4))`] ] }),
    read('What it tells you', 'The standard deviation has the same unit as the values. Visits last 81 minutes on average, with a standard deviation of 27.\n\nIn many tables, about two thirds of the values lie closer to the mean than one standard deviation. But that is a habit of some data, not a law.\n\nFor the shop money it fails. One visitor with 184 euros makes the standard deviation huge.\n\n`.abs()` drops the minus signs.', `${load}for name in ["minutes", "spent"]:
    v = visits[name]
    near = (v - v.mean()).abs() <= v.std()
    print(name, round(v.mean()), round(v.std()), near.mean())`),
    says('Everybody stays 10 minutes longer. Then everybody stays twice as long. What happens to the spread?', `import pandas as pd
minutes = pd.Series([60, 80, 100])
print(minutes.std(), (minutes + 10).std(), (minutes * 2).std())`, [
      ['20.0 20.0 40.0', 'Right. Adding the same number moves all values together, so their distances stay. Multiplying stretches the distances too.'],
      ['20.0 30.0 40.0', 'When everybody moves by 10, the mean moves by 10 as well. The distances between them stay the same.'],
      ['20.0 20.0 20.0', 'Times 2 turns 60 and 100 into 120 and 200. They are now twice as far apart.'] ]),
    fix('Bao tests a sensor with five measurements and reports the spread. The five are a **sample** of all future measurements. NumPy gave `1.41`. Fix the last line, so it uses n - 1 and prints `1.58`. Keep NumPy.', { start: `import numpy as np

sensor = np.array([20, 21, 22, 23, 24])
print(round(np.std(sensor), 2))`, solution: `import numpy as np

sensor = np.array([20, 21, 22, 23, 24])
print(round(np.std(sensor, ddof=1), 2))`, hint: 'One setting is missing, and its name starts with `d`.', done: '`np.array` makes the NumPy version of a column: a row of values that you can calculate with as a whole. When two tools disagree a little about a spread, look at `ddof` first.', must: [{ has: /ddof\s*=\s*1|- ?1/, why: 'The number is right. Now let NumPy work it out, with `ddof=1`.' }], mistakes: [
      [/ddof\s*=\s*(0|5|4)/, '`ddof` is the number that is taken away from n. For n - 1, write `ddof=1`.', `import numpy as np

sensor = np.array([20, 21, 22, 23, 24])
print(round(np.std(sensor, ddof=0), 2))`],
      [/np\.var/, 'That is the variance, in squared units. Use `np.std` with `ddof=1`.', `import numpy as np

sensor = np.array([20, 21, 22, 23, 24])
print(round(np.var(sensor, ddof=1), 2))`] ] }) ] },

  { id: 'statistics-4', title: 'Shape and strange values', summary: 'Histograms, skew and outliers', steps: [
    read('Look at the shape', 'Mean and spread are two numbers. The **shape** needs a picture: how many values fall into each range? That is a **histogram**. Each range is called a bin.\n\nYou know the tools: `pd.cut` makes the bins, and `value_counts(sort=False)` counts them. A row of `#` signs is a good enough drawing. The Charts course does it more nicely.', `${load}bins = pd.cut(visits["minutes"], range(0, 151, 30))
counts = bins.value_counts(sort=False)
for place, count in counts.items():
    print(f"{str(place):12} {'#' * count}")`),
    write('Draw the same kind of histogram for `spent`. Use bins from 0 to 50 in steps of 10, with the **left** end included, so the zeros count: `right=False`.\n\nPrint one line per bin, as in the example: the bin with `:10`, a space, and the `#` signs.', { start: `${load}
for place, count in counts.items():
    print(f"{str(place):10} {'#' * count}")`, solution: `${load}bins = pd.cut(visits["spent"], range(0, 51, 10), right=False)
counts = bins.value_counts(sort=False)
for place, count in counts.items():
    print(f"{str(place):10} {'#' * count}")`, hint: '`range(0, 51, 10)` gives 0, 10, 20, 30, 40 and 50.', done: 'Most people are on the left, and a tail runs to the right. But count the signs: there are 39. The person with 184 euros is outside of all bins, and `pd.cut` left them out in silence.', mistakes: [
      [/range\(\s*0\s*,\s*50\s*,/, '`range` stops before its end, so the last border is 40. Write `range(0, 51, 10)`.', `${load}counts = pd.cut(visits["spent"], range(0, 50, 10), right=False).value_counts(sort=False)
for place, count in counts.items():
    print(f"{str(place):10} {'#' * count}")`],
      [/^(?![\s\S]*right\s*=\s*False)/, 'Now a 0 belongs to no bin, and the 10 people who bought nothing are missing. Add `right=False`.', `${load}counts = pd.cut(visits["spent"], range(0, 51, 10)).value_counts(sort=False)
for place, count in counts.items():
    print(f"{str(place):10} {'#' * count}")`],
      [/^(?![\s\S]*sort\s*=\s*False)/, 'The bins must stay in their order from left to right. Use `value_counts(sort=False)`.', `${load}counts = pd.cut(visits["spent"], range(0, 51, 10), right=False).value_counts()
for place, count in counts.sort_values().items():
    print(f"{str(place):10} {'#' * count}")`] ] }),
    read('A tail to one side', 'When one side has a long tail, the data is **skewed**. Money and waiting times often have a tail to the right: nobody spends less than 0, but a few spend a lot.\n\nThe tail pulls the mean, and the median stays with the crowd. So a mean far above the median hints at a tail to the right.\n\n`.skew()` measures it: near 0, both sides look alike. Above 0, the tail is on the right.', `${load}for name in ["minutes", "spent"]:
    v = visits[name]
    print(name, "mean", round(v.mean(), 1), "median", v.median(),
          "skew", round(v.skew(), 1))`),
    ask('A school class of 9-year-olds and a group of retired engineers visit on the same day. The mean visit is 70 minutes. The histogram has one hill at 35 minutes and one at 120. What do you report?', [
      ['Two groups, each with its own mean', 'Right. Two hills usually mean that two kinds of people are mixed. Here hardly anybody stayed about 70 minutes, so that mean describes nobody.'],
      ['The mean of 70 minutes, since it is correct', 'The sum is right, but a reader will picture people who stay about 70 minutes. There are hardly any.'],
      ['The median, because it is never misleading', 'The median lies somewhere between the hills, or in one of them. It hides the two groups as well.'] ]),
    read('Outliers', 'An **outlier** is a value far away from the others. A common rule marks everything more than 1.5 times the IQR below the first quartile or above the third.\n\nThe rule says "look here". It does **not** say "delete this". Some marked values are mistakes, such as a visit of 1440 minutes in a museum that closes at night. Others are real and important.', `${load}spent = visits["spent"]
q1, q3 = spent.quantile(0.25), spent.quantile(0.75)
limit = q3 + 1.5 * (q3 - q1)
print("Look at values above", limit)
print(visits[spent > limit])`),
    write('Write `strange(values)`. It returns a Series with only the values that the rule marks, on **both** sides.\n\nThe data comes from a counter at the door, in `gate.csv`. The last line prints the marked minutes.', { files: gate, start: `${getGate}def strange(values):
    

print(strange(gate["minutes"]).tolist())`, solution: `${getGate}def strange(values):
    q1, q3 = values.quantile(0.25), values.quantile(0.75)
    width = 1.5 * (q3 - q1)
    return values[(values < q1 - width) | (values > q3 + width)]

print(strange(gate["minutes"]).tolist())`, hint: 'Two limits, and two comparisons joined with `|`. Put each one into round brackets.', done: 'Three marked values, and each has its own story. A visit of -3 or 1440 minutes is a fault of the counter. The 205 minutes are possible: some people love museums.', probe: { code: 'print(strange(pd.Series([10, 11, 12, 13, 14])).tolist(), strange(pd.Series([10, 11, 12, 13, -50])).tolist())', why: 'We tried two other lists. `[10, 11, 12, 13, 14]` has no strange value, and in `[10, 11, 12, 13, -50]` it is the -50. Look on both sides, and use the parameter `values`.' }, mistakes: [
      [/&/, 'No value can be too small **and** too large. Use `|` for "or".', `${getGate}def strange(values):
    q1, q3 = values.quantile(0.25), values.quantile(0.75)
    width = 1.5 * (q3 - q1)
    return values[(values < q1 - width) & (values > q3 + width)]

print(strange(gate["minutes"]).tolist())`],
      [/^(?![\s\S]*(\||between|concat|\bor\b))/, 'This looks at one side only. A value can also be far too small. Join two comparisons with `|`.', `${getGate}def strange(values):
    q1, q3 = values.quantile(0.25), values.quantile(0.75)
    return values[values > q3 + 1.5 * (q3 - q1)]

print(strange(gate["minutes"]).tolist())`],
      [/^(?![\s\S]*1\.5)/, 'The rule uses 1.5 times the IQR on each side of the quartiles.', `${getGate}def strange(values):
    q1, q3 = values.quantile(0.25), values.quantile(0.75)
    return values[(values < q1) | (values > q3)]

print(strange(gate["minutes"]).tolist())`] ] }),
    fix('Bao removes everything that the rule marks. So the 205 minutes disappear too, although nothing is wrong with them.\n\nThe museum is open for 600 minutes a day. Keep every value that is **possible**, from 1 to 600. The output should be `10 91.0`.', { files: gate, start: `${getGate}minutes = gate["minutes"]
q1, q3 = minutes.quantile(0.25), minutes.quantile(0.75)
width = 1.5 * (q3 - q1)
good = minutes[minutes.between(q1 - width, q3 + width)]
print(len(good), round(good.mean(), 1))`, solution: `${getGate}minutes = gate["minutes"]
good = minutes[minutes.between(1, 600)]
print(len(good), round(good.mean(), 1))`, hint: 'The limits should come from the world, not from the data: `between(1, 600)`.', done: 'A limit that you can explain is better than a rule that nobody can. Write down what you removed, and why.', mistakes: [
      [/between\(\s*0\s*,\s*[1-9]\d{3}/, '1440 minutes are a full day, and the museum closes at night. The highest possible value is 600.', `${getGate}minutes = gate["minutes"]
good = minutes[minutes.between(0, 1440)]
print(len(good), round(good.mean(), 1))`],
      [/minutes\s*<=?\s*\d+\s*\]/, 'The -3 is still there. A visit cannot take less than no time. Use both limits with `between`.', `${getGate}minutes = gate["minutes"]
good = minutes[minutes <= 600]
print(len(good), round(good.mean(), 1))`],
      [/quantile/, 'The limits still come from the quartiles, so they also throw out the real visit of 205 minutes. Use 1 and 600.', `${getGate}minutes = gate["minutes"]
q1, q3 = minutes.quantile(0.25), minutes.quantile(0.75)
good = minutes[minutes.between(q1 - 3 * (q3 - q1), q3 + 1.5 * (q3 - q1))]
print(len(good), round(good.mean(), 1))`] ] }),
    ask('What do you do with the teacher who spent 184 euros?', [
      ['Keep the value, and show the mean with and without it', 'Right. The payment is real, so it belongs to the data. Showing both numbers tells the reader how much one person matters.'],
      ['Delete it, because the rule marked it', 'The rule only points at a value. The money was really paid, and without it your total would be too low by more than a third.'],
      ['Replace it with the mean', 'Then you invent a payment that never happened, and hide that you did. Only change a value when you know the true one.'] ]) ] },
] }
