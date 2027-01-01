import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { getQuiz, load, museum, np, npLoad, quiz } from './data.ts'

const year = `import numpy as np
from museum import year

`
const many = `${year}rng = np.random.default_rng(1)
spent = year["spent"]
`
const forty = `${year}rng = np.random.default_rng(1)
truth = year["minutes"].mean()
samples = rng.choice(year["minutes"], size=(2000, 40))
means = samples.mean(axis=1)
errors = samples.std(axis=1, ddof=1) / 40 ** 0.5
`
const interval = `def mean_interval(values):
    n = len(values)
    t = stats.t.ppf(0.975, n - 1)
    low = values.mean() - t * values.sem()
    high = values.mean() + t * values.sem()
    return low, high
`
const both = `${np}${getQuiz}rng = np.random.default_rng(1)
new_means = rng.choice(new, size=(5000, len(new))).mean(axis=1)
old_means = rng.choice(old, size=(5000, len(old))).mean(axis=1)
`

export const unit4: Unit = { title: 'From a few to everybody', lessons: [
  { id: 'statistics-12', title: 'Whom did you ask?', summary: 'Samples, bias and who is missing', steps: [
    read('A spoon from the pot', 'You cannot ask every visitor of the year. You ask some, and speak about all.\n\nAll the people you want to speak about are the **population**. The ones you asked are the **sample**. Like a cook who tastes one spoon, you need a spoon from a pot that was stirred.\n\nIn real life, nobody knows the whole pot. Here we made one up, in `museum.py`, so you can compare. `sample(200, random_state=1)` picks 200 rows by chance. `random_state` is the seed.', `from museum import year

print("everybody:", len(year), year["minutes"].mean().round(1))
sample = year["minutes"].sample(200, random_state=1)
print("sample:   ", len(sample), sample.mean().round(1))`, { files: museum }),
    write('One sample gave 84.1 minutes. What would other samples have said?\n\nPrint a list with the means of five samples of 200 visitors, with the seeds 1, 2, 3, 4 and 5. Round each to 1 decimal, and turn it into a normal number with `float(...)`.', { files: museum, start: `from museum import year

`, solution: `from museum import year

means = []
for seed in range(1, 6):
    sample = year["minutes"].sample(200, random_state=seed)
    means.append(float(round(sample.mean(), 1)))
print(means)`, hint: 'A loop over `range(1, 6)`, or a list comprehension. Use the loop variable as `random_state`.', done: 'From 81.5 to 87.9, and the truth is 83.9. No sample is wrong, and each one is a little off. This is called **sampling error**, and it is luck, not a mistake.', mistakes: [
      [/random_state\s*=\s*\d/, 'The seed is the same in every round, so you get the same sample five times. Use the loop variable.', `from museum import year

means = []
for seed in range(1, 6):
    sample = year["minutes"].sample(200, random_state=1)
    means.append(float(round(sample.mean(), 1)))
print(means)`],
      [/range\(\s*5\s*\)/, '`range(5)` gives the seeds 0 to 4. The task asks for 1 to 5: `range(1, 6)`.', `from museum import year

print([float(round(year["minutes"].sample(200, random_state=s).mean(), 1))
       for s in range(5)])`] ] }),
    read('A spoon from the top', 'Bao stands at the shop and asks people how long they stayed. It is quick, and everybody there has time to talk.\n\nBut people who stay long are more likely to end up in the shop. So Bao meets too many of them.\n\nWhen some people have a better chance of being asked than others, and they also answer differently, the sample is **biased**. This error is not luck. It pushes every sample in the same direction.', `from museum import year

in_shop = year[year["shop"]]
print("everybody:  ", year["minutes"].mean().round(1))
print("at the shop:", in_shop["minutes"].mean().round(1))`, { files: museum }),
    write('Bao says: "Then I will ask 5,000 people at the shop. More data must be better."\n\nPrint two lines: how far the mean of **5,000 people from the shop** is from the truth, and how far the mean of **200 people from everybody** is. Use seed 1 for both. Sample minus truth, rounded to 1 decimal.', { files: museum, start: `from museum import year

truth = year["minutes"].mean()
in_shop = year[year["shop"]]
`, solution: `from museum import year

truth = year["minutes"].mean()
in_shop = year[year["shop"]]
bao = in_shop["minutes"].sample(5000, random_state=1).mean()
fair = year["minutes"].sample(200, random_state=1).mean()
print(round(bao - truth, 1))
print(round(fair - truth, 1))`, hint: 'Two samples: one from `in_shop`, one from `year`. Take `truth` away from each mean.', done: '200 fair answers beat 5,000 biased ones: 0.2 against 9.6 minutes. More data makes luck smaller. It does not make bias smaller. You are only more sure of the wrong number.', mistakes: [
      [/truth\s*-/, 'The task asks for sample minus truth, so that a plus means "too high".', `from museum import year

truth = year["minutes"].mean()
in_shop = year[year["shop"]]
print(round(truth - in_shop["minutes"].sample(5000, random_state=1).mean(), 1))
print(round(truth - year["minutes"].sample(200, random_state=1).mean(), 1))`],
      [/in_shop\["minutes"\]\.sample\(\s*200/, 'The 200 people should come from everybody, so take them from `year`.', `from museum import year

truth = year["minutes"].mean()
in_shop = year[year["shop"]]
print(round(in_shop["minutes"].sample(5000, random_state=1).mean() - truth, 1))
print(round(in_shop["minutes"].sample(200, random_state=1).mean() - truth, 1))`] ] }),
    fix('Bao now takes the first 200 rows of the export. But the export is sorted by the length of the visit, so he gets the 200 shortest visits. Nothing warns him.\n\nTake 200 rows by chance, with seed 1.', { files: museum, start: `from museum import year

export = year.sort_values("minutes")
sample = export.head(200)
print(round(sample["minutes"].mean(), 1))`, solution: `from museum import year

export = year.sort_values("minutes")
sample = export.sample(200, random_state=1)
print(round(sample["minutes"].mean(), 1))`, hint: 'Which method picks rows by chance?', done: 'From about 20 minutes to about 80. The first rows of a file are hardly ever a fair sample: files are sorted by date, by name or by size.', mistakes: [
      [/\.tail\(/, 'Now you have the longest visits. Any fixed place in a sorted file is biased. Use `sample`.', `from museum import year

export = year.sort_values("minutes")
sample = export.tail(200)
print(round(sample["minutes"].mean(), 1))`],
      [/sample\(\s*200\s*\)/, 'Without a seed, nobody can repeat your sample. Add `random_state=1`.', `from museum import year

export = year.sort_values("minutes")
sample = export.sample(200)
print(round(sample["minutes"].mean(), 0))`] ] }),
    read('The ones you do not see', 'In the Hall of Machines stand ten clocks from the year 1850. All of them still run. "Things were built better in those days", visitors say.\n\nBut thousands of clocks were made in 1850. The bad ones broke and were thrown away. Only the best are left to look at.\n\nThis is **survivorship bias**: you see those who made it, and you forget those who did not. The question to ask is always: who is **missing** here, and why?'),
    ask('You study museums that have been open for more than 50 years. Nearly all of them have a restaurant. Your boss says: "So a restaurant keeps a museum alive." What is missing?', [
      ['The museums that closed. Maybe they had restaurants too', 'Right. If the closed ones had restaurants equally often, the restaurant explains nothing. To learn what helps, you need both: those that survived and those that did not.'],
      ['Nothing. Old museums know best what works', 'You see only the winners. Whatever all winners have, the losers may have had as well.'],
      ['The names of the restaurants', 'They would not help. The problem is that a whole group of museums is not in the data.'] ]),
    ask('You send a survey to 10,000 visitors, and 300 answer. Of these, 60% are "very unhappy". What can you say about all 10,000?', [
      ['Not much. People who are angry may answer more often', 'Right. The 300 chose themselves. This is called **non-response bias**. Ask a small random group again and remind them until most have answered, and say how many did.'],
      ['About 6,000 visitors are very unhappy', 'Only if the 300 are like everybody else. People write when they are very happy or very angry, and stay quiet when it was fine.'],
      ['The number is exact, since 300 answers are many', '300 random answers would be quite good. These are 300 volunteers, and more volunteers do not repair that.'] ]) ] },

  { id: 'statistics-13', title: 'How averages behave', summary: 'The standard error and the bell', steps: [
    read('Thousands of samples', 'You will only ever have one sample. To learn how much to trust it, let the computer take thousands from our made-up year.\n\n`rng.choice(values, size=(2000, 25))` picks values by chance: 2,000 rows, each one a sample of 25 visitors. `mean(axis=1)` gives the mean of each row.\n\nThe money that single visitors spend is wild: most pay 0, a few more than 100 euros. But look how calm the **means** are.', `${many}samples = rng.choice(spent, size=(2000, 25))
means = samples.mean(axis=1)
print("visitors, std:", spent.std().round(1))
print("means, std:   ", means.std().round(1))
print("true mean:    ", spent.mean().round(1))
print("mean of means:", means.mean().round(1))`, { files: museum }),
    gap('Take 1,000 samples of 100 visitors, and work out the mean of each sample.', `${many}samples = rng.choice(spent, size=(___, ___))
means = samples.mean(axis=___)
print(len(means), means.std().round(1))`, 'With 100 people in each sample, the means lie closer together than with 25.', [
      [['1000', 'One row for each sample.'], ['100', 'The rows come first, and there are 1,000 samples.'], ['25', 'That was the size of the samples before. Here you need the number of samples.']],
      [['100', 'One column for each visitor in a sample.'], ['1000', 'That is the number of samples, and it belongs to the rows.'], ['1', 'A sample of one visitor would have no real mean.']],
      [['1', 'Along each row, so one mean per sample.'], ['0', 'Down the columns: that mixes all samples, and gives only 100 numbers.'], ['100', 'A table has only the directions 0 and 1.']] ], { files: museum }),
    read('Averages make a bell', 'Draw the 2,000 means as a histogram. The visitors themselves are far from a bell: half of them pay nothing. But their means pile up around the truth, in nearly the shape of a bell.\n\nThis is the **central limit theorem**: means of many independent values are close to a normal distribution, whatever the shape of the values.\n\nThe stronger the skew, the larger the sample must be. For a few very skewed values, it does not work yet.', `import pandas as pd
${many}means = rng.choice(spent, size=(2000, 100)).mean(axis=1)
bins = pd.cut(pd.Series(means), range(3, 16))
for place, count in bins.value_counts(sort=False).items():
    print(f"{str(place):9} {'#' * (count // 15)}")`, { files: museum }),
    read('The standard error', 'How far does a sample mean usually lie from the truth? This has its own name: the **standard error**.\n\nstandard error = standard deviation / square root of n\n\nIt gets smaller when n grows, but slowly, because of the root. For half the error, you need **four** times as many people.\n\nThe simulation shows that the formula works.', `${many}for n in [25, 100, 400]:
    means = rng.choice(spent, size=(2000, n)).mean(axis=1)
    formula = spent.std() / n ** 0.5
    print(n, "simulated:", means.std().round(2),
          "formula:", round(formula, 2))`, { files: museum }),
    says('The standard deviation is 30 minutes. What does this print?', `for n in [25, 100]:
    print(30 / n ** 0.5)`, [
      ['6.0, 3.0', 'Right. Four times as many people, half the error. To halve it again, you would need 400.'],
      ['6.0, 1.5', 'That would be a quarter. The square root of 4 is 2, so the error is only halved.'],
      ['1.2, 0.3', 'That divides by n. The rule divides by the square **root** of n.'] ]),
    write('In real work you have one sample and do not know the truth. Then you use the standard deviation **of the sample**. That is an estimate too, and a good one when n is not tiny.\n\nWrite `standard_error(values)` with the formula. The last line compares it with `.sem()`, the method that pandas has for it.', { start: `${load}def standard_error(values):
    

minutes = visits["minutes"]
print(round(standard_error(minutes), 4), round(minutes.sem(), 4))`, solution: `${load}def standard_error(values):
    return values.std() / len(values) ** 0.5

minutes = visits["minutes"]
print(round(standard_error(minutes), 4), round(minutes.sem(), 4))`, hint: 'The standard deviation, divided by the root of the number of values.', done: 'Our 40 visitors stayed 80.9 minutes on average, and this mean is usually off by about 4 minutes.', probe: { code: 'print(round(standard_error(pd.Series([2, 4, 6, 8])), 4))', why: 'We tried `[2, 4, 6, 8]`, where the result should be 1.291. Use the parameter `values`, for the standard deviation and for n.' }, must: [{ has: /^(?![\s\S]*def standard_error[^\n]*\n(?:[ \t][^\n]*\n|\n)*?[ \t][^\n]*\.sem\()/, why: 'The numbers are right. This time, use the formula inside the function, not `.sem()`.' }], mistakes: [
      [/\/\s*len\(values\)\s*(\n|$)/, 'Divide by the square **root** of n: `len(values) ** 0.5`.', `${load}def standard_error(values):
    return values.std() / len(values)

minutes = visits["minutes"]
print(round(standard_error(minutes), 4), round(minutes.sem(), 4))`],
      [/\(\s*values\.std\(\)\s*\/\s*len\(values\)\s*\)\s*\*\*/, 'The root belongs to n only, not to the whole fraction. Leave out the outer brackets.', `${load}def standard_error(values):
    return (values.std() / len(values)) ** 0.5

minutes = visits["minutes"]
print(round(standard_error(minutes), 4), round(minutes.sem(), 4))`],
      [/len\(values\)\s*-\s*1/, 'The n - 1 is already inside `.std()`. Here, divide by the root of n itself.', `${load}def standard_error(values):
    return values.std() / (len(values) - 1) ** 0.5

minutes = visits["minutes"]
print(round(standard_error(minutes), 4), round(minutes.sem(), 4))`] ] }),
    fix('This text is for the guides: how different are the **visitors** from each other? The program prints `4`, which is the standard error. It tells how exact the mean is, not how people differ. Fix it, so it prints `27`.', { start: `${load}minutes = visits["minutes"]
off = minutes.sem()
print(f"Visitors usually differ from the mean by {off:.0f} minutes.")`, solution: `${load}minutes = visits["minutes"]
off = minutes.std()
print(f"Visitors usually differ from the mean by {off:.0f} minutes.")`, hint: 'Which number describes the spread of single values?', done: 'Two names that sound alike. The standard **deviation** is about people, and it stays about the same when you ask more of them. The standard **error** is about your mean, and it shrinks.', mistakes: [
      [/\.var\(/, 'That is the variance, in squared minutes. Use the standard deviation.', `${load}minutes = visits["minutes"]
off = minutes.var()
print(f"Visitors usually differ from the mean by {off:.0f} minutes.")`],
      [/\.mean\(\)/, 'That is the mean itself. The question is how far people are away from it.', `${load}minutes = visits["minutes"]
off = minutes.mean()
print(f"Visitors usually differ from the mean by {off:.0f} minutes.")`] ] }),
    write('Remember the guides with very good and very bad ratings, who all had few guests? Now you can test it.\n\nEvery guide below is **equally good**: each guest gives 5 stars with probability 0.8. Simulate 1,000 guides with 10 guests each, and then 1,000 guides with 500 guests each, from the same `rng`. For each size, print the size, the lowest and the highest share of 5 stars. The shares are rounded to 2 decimals.', { start: `import numpy as np

rng = np.random.default_rng(2)
for guests in [10, 500]:
    stars = rng.random((1000, guests)) < 0.8
    `, solution: `import numpy as np

rng = np.random.default_rng(2)
for guests in [10, 500]:
    stars = rng.random((1000, guests)) < 0.8
    shares = stars.mean(axis=1)
    print(guests, shares.min().round(2), shares.max().round(2))`, hint: 'One share per guide: the mean along each row. Then `.min()` and `.max()`.', done: 'With 10 guests, the shares go from 0.3 to 1.0, although all guides are equal. With 500, they stay between 0.74 and 0.85. A list of the best and the worst shows, above all, who had few guests.', mistakes: [
      [/axis\s*=\s*0/, '`axis=0` gives one share per guest number, mixed over all guides. You need one per guide: `axis=1`.', `import numpy as np

rng = np.random.default_rng(2)
for guests in [10, 500]:
    stars = rng.random((1000, guests)) < 0.8
    shares = stars.mean(axis=0)
    print(guests, shares.min().round(2), shares.max().round(2))`],
      [/\.sum\(\s*axis\s*=\s*1\s*\)/, 'These are counts. For shares, use the mean.', `import numpy as np

rng = np.random.default_rng(2)
for guests in [10, 500]:
    stars = rng.random((1000, guests)) < 0.8
    shares = stars.sum(axis=1)
    print(guests, shares.min(), shares.max())`] ] }) ] },

  { id: 'statistics-14', title: 'The bootstrap', summary: 'An interval from one sample', steps: [
    read('Make samples from your sample', 'You have one sample of 40 visitors, and no made-up year to draw from. How far off could its mean be?\n\nThe trick: your sample is the best picture of the population that you have. So draw new samples of 40 **from the 40**, and put each one back after drawing. Some visitors appear twice, others not at all.\n\nThis is the **bootstrap**. The means of the new samples show how much a mean moves by luck.', `${npLoad}rng = np.random.default_rng(1)
minutes = visits["minutes"]
print("our sample:", minutes.mean().round(1))
for n in range(4):
    again = rng.choice(minutes, size=40)
    print("again:", again.mean().round(1), len(set(again)), "different")`),
    gap('Make 5,000 bootstrap samples, each as large as the real sample, and get one mean from each.', `${npLoad}rng = np.random.default_rng(1)
minutes = visits["minutes"]
again = rng.choice(___, size=(5000, ___))
means = again.___(axis=1)
print(len(means), means.std().round(1), minutes.sem().round(1))`, 'The spread of these means is close to the standard error from the formula, 4.2. You got it without any formula.', [
      [['minutes', 'Draw from your own sample.'], ['5000', 'Then NumPy draws from the numbers 0 to 4999, and they have nothing to do with visits.'], ['rng', 'That is the source of chance. The values to draw from belong here.']],
      [['len(minutes)', 'The same size as the real sample: 40.'], ['1000', 'Larger samples have calmer means, so you would look far more certain than you are.'], ['1', 'A sample of one visitor shows how visitors differ, not how means differ.']],
      [['mean', 'One mean per row.'], ['sum', 'Sums of 40 visits are 40 times too large.'], ['std', 'That is the spread inside each sample, not its mean.']] ]),
    read('From the means to an interval', 'Sort the 5,000 means. Cut off 2.5% at each end. What is left is the middle 95%, and its two ends make a **95% confidence interval**.\n\n`np.quantile(means, [0.025, 0.975])` finds them.\n\nSo instead of "80.9 minutes" you say: "80.9 minutes, 95% interval from 73 to 89". That is the most useful sentence in statistics, because it says what you know **and** how well.', `${npLoad}rng = np.random.default_rng(1)
minutes = visits["minutes"]
means = rng.choice(minutes, size=(5000, 40)).mean(axis=1)
low, high = np.quantile(means, [0.025, 0.975])
print(round(minutes.mean(), 1), "from", round(low, 1), "to", round(high, 1))`),
    write('The bootstrap also works for numbers that have no simple formula, such as the median.\n\nPrint the 95% interval for the **median** of `spent`: the lower end and the upper end in one line. The 5,000 samples are ready. `np.median(table, axis=1)` gives the median of each row.', { start: `${npLoad}rng = np.random.default_rng(1)
again = rng.choice(visits["spent"], size=(5000, 40))
`, solution: `${npLoad}rng = np.random.default_rng(1)
again = rng.choice(visits["spent"], size=(5000, 40))
medians = np.median(again, axis=1)
low, high = np.quantile(medians, [0.025, 0.975])
print(low, high)`, hint: 'First 5,000 medians, then the two quantiles 0.025 and 0.975 of them.', done: 'The median is 7.5 euros, with an interval from 5 to 11. For so few visitors, that is as exact as it gets.', must: [{ has: /\.025|2\.5/, why: 'The numbers are right by luck, because medians come in steps. For the middle 95%, cut off 2.5% at each end: 0.025 and 0.975.' }], mistakes: [
      [/again\.mean\(/, 'That is the interval for the mean. Use `np.median(again, axis=1)`.', `${npLoad}rng = np.random.default_rng(1)
again = rng.choice(visits["spent"], size=(5000, 40))
low, high = np.quantile(again.mean(axis=1), [0.025, 0.975])
print(low, high)`],
      [/quantile\(\s*again/, 'These are quantiles of the single amounts. First take the median of each row, then the quantiles of the medians.', `${npLoad}rng = np.random.default_rng(1)
again = rng.choice(visits["spent"], size=(5000, 40))
low, high = np.quantile(again, [0.025, 0.975])
print(low, high)`] ] }),
    fix('Bao\'s interval goes from 80.9 to 80.9. His program draws 40 of the 40 visitors **without** putting them back. So each sample holds the same 40 people, only in another order.\n\nAdd the missing setting to `sample`. It is called `replace`.', { start: `${npLoad}minutes = visits["minutes"]
means = [minutes.sample(40, random_state=seed).mean()
         for seed in range(1000)]
low, high = np.quantile(means, [0.025, 0.975])
print(round(low, 1), round(high, 1))`, solution: `${npLoad}minutes = visits["minutes"]
means = [minutes.sample(40, replace=True, random_state=seed).mean()
         for seed in range(1000)]
low, high = np.quantile(means, [0.025, 0.975])
print(round(low, 1), round(high, 1))`, hint: 'Should a visitor be put back after drawing? Then the answer is `True`.', done: '`rng.choice` puts values back by itself, and `sample` does not. An interval without any width is nearly always a sign of a mistake.', mistakes: [
      [/replace\s*=\s*False/, '`False` is what happens anyway. The people must be put back: `replace=True`.', `${npLoad}minutes = visits["minutes"]
means = [minutes.sample(40, replace=False, random_state=seed).mean()
         for seed in range(1000)]
low, high = np.quantile(means, [0.025, 0.975])
print(round(low, 1), round(high, 1))`],
      [/sample\(\s*(?!40)\d+/, 'Now the means differ, but samples of another size move by another amount. Keep 40, and add `replace=True`.', `${npLoad}minutes = visits["minutes"]
means = [minutes.sample(20, random_state=seed).mean()
         for seed in range(1000)]
low, high = np.quantile(means, [0.025, 0.975])
print(round(low, 1), round(high, 1))`] ] }),
    read('Two groups', 'Folasade has a new audio guide. For each of 48 visitors, a coin decided: old guide or new guide. At the exit they did a quiz with up to 20 points. The file is `quiz.csv`.\n\nThe new guide is ahead by 2.2 points. How exact is that?\n\nDraw again from **each group on its own**, take the two means, and look at the difference. Do this 5,000 times.', `${np}${getQuiz}rng = np.random.default_rng(1)
print("difference:", round(new.mean() - old.mean(), 2))
for n in range(3):
    a = rng.choice(new, size=len(new)).mean()
    b = rng.choice(old, size=len(old)).mean()
    print("again:", round(a - b, 2))`, { files: quiz }),
    write('The 5,000 means of both groups are ready. Print the 95% interval for the difference, **new minus old**: both ends in one line, rounded to 1 decimal.', { files: quiz, start: `${both}`, solution: `${both}low, high = np.quantile(new_means - old_means, [0.025, 0.975])
print(round(low, 1), round(high, 1))`, hint: 'Take the two arrays apart row by row: 5,000 differences. Then two quantiles.', done: 'From 0.5 to 4.0 points. The whole interval lies above 0, so the data speak for the new guide. But whether it helps by half a point or by four, you cannot say yet.', mistakes: [
      [/old_means\s*-\s*new_means/, 'This is old minus new, so the signs are turned around. The task asks for new minus old.', `${both}low, high = np.quantile(old_means - new_means, [0.025, 0.975])
print(round(low, 1), round(high, 1))`],
      [/quantile\(\s*new_means\s*,/, 'Two separate intervals do not answer the question. Take the difference first, then the quantiles.', `${both}a = np.quantile(new_means, [0.025, 0.975])
b = np.quantile(old_means, [0.025, 0.975])
print(round(a[0] - b[0], 1), round(a[1] - b[1], 1))`] ] }),
    ask('Which problem can the bootstrap **not** solve?', [
      ['The 40 visitors were all asked at the shop', 'Right. The bootstrap only repeats the sample that you have. If the sample is biased, every new sample has the same bias, and the interval lies around the wrong number.'],
      ['There is no formula for the number you want', 'That is where the bootstrap is at its best. It works for medians, for quantiles and for differences.'],
      ['The values are skewed', 'It copes with skewed values quite well, if the sample is not too small. With 10 values, though, the intervals usually come out too narrow.'] ]) ] },

  { id: 'statistics-15', title: 'What 95 percent means', summary: 'The formula, and the right sentence', steps: [
    read('The quick way', 'Means of samples form a bell, and in a bell 95% lies within 1.96 standard deviations. So there is a shortcut without 5,000 samples:\n\nmean plus and minus 1.96 times the standard error.\n\nBut the standard error is only an estimate, and with few values it is a rough one. The **t distribution** corrects that with a larger number. `stats.t.ppf(0.975, n - 1)` gives it. For 40 values it is 2.02, for 10 values 2.26.', `from scipy import stats

for n in [10, 40, 1000]:
    print(n, round(stats.t.ppf(0.975, n - 1), 2))`),
    write('Write `mean_interval(values)`. It returns the lower and the upper end of the 95% interval: the mean, plus and minus t times the standard error. Use `values.sem()`.', { start: `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")

def mean_interval(values):
    n = len(values)
    t = stats.t.ppf(0.975, n - 1)
    

low, high = mean_interval(visits["minutes"])
print(round(low, 1), round(high, 1))`, solution: `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")

${interval}
low, high = mean_interval(visits["minutes"])
print(round(low, 1), round(high, 1))`, hint: 'Return two values with a comma: `return low, high`.', done: 'From 72.4 to 89.4 minutes. The bootstrap said 72.6 to 89.0. Two ways, nearly the same answer.', probe: { code: 'a, b = mean_interval(pd.Series([10, 12, 14, 16]))\nprint(round(a, 2), round(b, 2))', why: 'We tried `[10, 12, 14, 16]`. The interval should go from 8.89 to 17.11. Use the parameter `values`.' }, mistakes: [
      [/\.std\(\)(?!\s*\/)/, 'With the standard deviation, you describe single visitors. For the mean, use the standard error, `values.sem()`.', `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")

def mean_interval(values):
    n = len(values)
    t = stats.t.ppf(0.975, n - 1)
    return values.mean() - t * values.std(), values.mean() + t * values.std()

low, high = mean_interval(visits["minutes"])
print(round(low, 1), round(high, 1))`],
      [/mean\(\)\s*-\s*values\.sem\(\)/, 'This is only one standard error to each side, and that holds about 68%. Multiply it by `t`.', `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")

def mean_interval(values):
    return values.mean() - values.sem(), values.mean() + values.sem()

low, high = mean_interval(visits["minutes"])
print(round(low, 1), round(high, 1))`] ] }),
    read('95 percent of what?', 'Now use the made-up year, where we know the truth. Take 2,000 samples of 40 visitors, and make an interval from each one. How many of them hold the true mean?\n\nAbout 95 of 100 do, and about 5 of 100 miss it.\n\nThat is the meaning: the **method** catches the truth in 95% of all samples. For your one interval, you do not know if it is one of the 95 or one of the 5.', `${forty}caught = np.abs(means - truth) <= 2.02 * errors
print("intervals:", len(caught))
print("with the truth inside:", caught.mean().round(2))`, { files: museum }),
    write('What if you make the interval narrower? Print the share of intervals that hold the truth when each one reaches **1** standard error to both sides, then for **2.02** and for **2.71**. One share per line, rounded to 2 decimals.', { files: museum, start: `${forty}`, solution: `${forty}for width in [1, 2.02, 2.71]:
    caught = np.abs(means - truth) <= width * errors
    print(caught.mean().round(2))`, hint: 'The truth is inside when the distance between the mean and the truth is at most the width times the standard error.', done: 'About 67%, 95% and 99%. A narrow interval looks more exact, and it is wrong more often. You choose the percent before you look, and 95 is only a habit that many people share.', mistakes: [
      [/means\s*-\s*truth\s*\)?\s*<=?/, 'A mean can also be too low, and then the distance is negative. Use `np.abs(...)`.', `${forty}for width in [1, 2.02, 2.71]:
    caught = (means - truth) <= width * errors
    print(caught.mean().round(2))`],
      [/>/, 'These are the intervals that **miss** the truth. Turn the comparison around.', `${forty}for width in [1, 2.02, 2.71]:
    caught = np.abs(means - truth) > width * errors
    print(caught.mean().round(2))`] ] }),
    ask('The 95% interval for the mean visit is 72 to 89 minutes. Which sentence is right?', [
      ['This method gives intervals that hold the true mean for 95 of 100 samples', 'Right. The 95% belong to the method. In a report you may write "we estimate 81 minutes, with a 95% confidence interval from 72 to 89".'],
      ['95% of the visitors stay between 72 and 89 minutes', 'The interval is about the **mean**, not about people. In our file, only 11 of the 40 visitors are inside it.'],
      ['95 of 100 new samples will have a mean between 72 and 89', 'New means spread around the true mean, not around ours. Both have their own luck, so on average only about 83 of 100 new means land in such an interval.'],
      ['The probability that the true mean lies in this one interval is 95%', 'It sounds nearly the same, and many people say it. But the true mean is a fixed number, and this interval either holds it or not. The 95% tell how often the method works. For a probability about this one case, you would need another kind of statistics, called Bayesian.'] ]),
    read('Intervals for shares', 'Of 1,000 visitors, 62 put money into the box at the door: 6.2%. How exact is that?\n\nFor yes or no, the standard error needs only the share p and the number of people:\n\nsquare root of p times (1 - p) / n\n\nThen 1.96 of them to each side. This works well when there are at least about 10 yes **and** 10 no. For less, let SciPy work out an exact interval: `stats.binomtest(k, n).proportion_ci()`.', `from scipy import stats

p, n = 62 / 1000, 1000
error = (p * (1 - p) / n) ** 0.5
print("formula:", round(p - 1.96 * error, 3), round(p + 1.96 * error, 3))
exact = stats.binomtest(62, 1000).proportion_ci()
print("exact:  ", round(exact.low, 3), round(exact.high, 3))`),
    write('Write `share_interval(yes, n)`, which returns the lower and the upper end of the 95% interval with the formula. The lines at the end try the same share, 20%, with 100 and with 400 people.', { start: `def share_interval(yes, n):
    

for yes, n in [(20, 100), (80, 400)]:
    low, high = share_interval(yes, n)
    print(n, round(low, 2), round(high, 2))`, solution: `def share_interval(yes, n):
    p = yes / n
    error = (p * (1 - p) / n) ** 0.5
    return p - 1.96 * error, p + 1.96 * error

for yes, n in [(20, 100), (80, 400)]:
    low, high = share_interval(yes, n)
    print(n, round(low, 2), round(high, 2))`, hint: 'First `p = yes / n`, then the standard error, then 1.96 of it to each side.', done: 'Four times as many people, half the width: from plus and minus 8 points to plus and minus 4.', probe: { code: 'a, b = share_interval(50, 200)\nprint(round(a, 3), round(b, 3))', why: 'We tried 50 of 200. The interval should go from 0.19 to 0.31. Use the parameters.' }, mistakes: [
      [/p\s*\*\s*\(\s*1\s*-\s*p\s*\)\s*\)?\s*\*\*\s*0?\.5\s*\/\s*n/, 'The root must also cover the division by n: `(p * (1 - p) / n) ** 0.5`.', `def share_interval(yes, n):
    p = yes / n
    error = (p * (1 - p)) ** 0.5 / n
    return p - 1.96 * error, p + 1.96 * error

for yes, n in [(20, 100), (80, 400)]:
    low, high = share_interval(yes, n)
    print(n, round(low, 2), round(high, 2))`],
      [/^(?![\s\S]*(1\.96|ppf))/, 'One standard error to each side is only a 68% interval. Multiply it by 1.96.', `def share_interval(yes, n):
    p = yes / n
    error = (p * (1 - p) / n) ** 0.5
    return p - error, p + error

for yes, n in [(20, 100), (80, 400)]:
    low, high = share_interval(yes, n)
    print(n, round(low, 2), round(high, 2))`],
      [/^(?![\s\S]*(\*\*\s*0?\.5|sqrt|\*\*\s*\())/, 'That is the squared error. Take the square root, `** 0.5`.', `def share_interval(yes, n):
    p = yes / n
    error = p * (1 - p) / n
    return p - 1.96 * error, p + 1.96 * error

for yes, n in [(20, 100), (80, 400)]:
    low, high = share_interval(yes, n)
    print(n, round(low, 2), round(high, 2))`] ] }),
    ask('A website asks its readers: "Is entry too expensive?" 50,000 people click, and the result is "80%, plus or minus 0.4 points". What do the 0.4 points **not** include?', [
      ['That the people who clicked chose themselves', 'Right. The interval covers only the luck of a random sample. Who clicks, how the question was asked and who is missing are not in it, and here they matter much more than 0.4 points.'],
      ['That another random sample would give another number', 'That is the one thing it does include. It does not help here, because nobody drew a random sample.'],
      ['That 50,000 people are too few', 'For a random sample, 50,000 are very many. The number is not the problem. The way they came in is.'] ]) ] },
] }
