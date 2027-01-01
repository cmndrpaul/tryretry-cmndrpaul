import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { getQuiz, np, quiz } from './data.ts'

const start = `${np}${getQuiz}`
const st = `import pandas as pd
from scipy import stats

`
const tests = `${st}${getQuiz}`
const shuffled = `${start}together = np.concatenate([new, old])
real = new.mean() - old.mean()
rng = np.random.default_rng(1)
gaps = []
for _ in range(5000):
    mixed = rng.permutation(together)
    gaps.append(mixed[:24].mean() - mixed[24:].mean())
gaps = np.array(gaps)
`
const permute = `def permutation_p(a, b, rng, repeats=5000):
    real = abs(a.mean() - b.mean())
    together = np.concatenate([a, b])
    count = 0
    for _ in range(repeats):
        mixed = rng.permutation(together)
        gap = mixed[:len(a)].mean() - mixed[len(a):].mean()
        count += abs(gap) >= real
    return (count + 1) / (repeats + 1)
`
const pairs = { 'twice.csv': `id,before,after
601,6,8
602,8,9
603,12,14
604,9,13
605,13,15
606,14,18
607,6,8
608,15,16
609,9,8
610,19,18
611,14,15
612,9,12
` }
const getPairs = `${st}twice = pd.read_csv("twice.csv")\n`
const share = `def share_test(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    both = (yes_a + yes_b) / (n_a + n_b)
    error = (both * (1 - both) * (1 / n_a + 1 / n_b)) ** 0.5
    z = (a - b) / error
    return 2 * (1 - stats.norm.cdf(abs(z)))
`
const sim = (seed: number) => `import numpy as np
from scipy import stats

rng = np.random.default_rng(${seed})
`
const lamps = `${np}lamps = pd.DataFrame({
    "room": ["Space Hall", "Water Lab", "Dinosaur Walk", "Mirror Maze",
             "Clock Room", "Garden", "Workshop", "Cinema"],
    "p": [0.610, 0.034, 0.220, 0.003, 0.870, 0.041, 0.380, 0.012],
})
`
const peek = `${sim(1)}a = rng.normal(12, 4, (2000, 100))
b = rng.normal(12, 4, (2000, 100))
`

export const unit5: Unit = { title: 'Is the difference real?', lessons: [
  { id: 'statistics-16', title: 'Shuffle and compare', summary: 'Your first test, with permutations', steps: [
    read('What if the guide did nothing?', 'With the new guide, visitors got 2.2 points more. Real, or luck of the coin?\n\nSuppose the guide makes **no difference at all**. Then each visitor would have the same score with either guide, and "new" and "old" are only stickers that a coin gave out. We may shuffle the stickers and lose nothing.\n\n`rng.permutation` shuffles. The first 24 scores then play "new". `np.concatenate` joins the two columns. The loop value is not needed, so it is called `_`.', `${start}together = np.concatenate([new, old])
print("real:", round(new.mean() - old.mean(), 2))
rng = np.random.default_rng(1)
for _ in range(4):
    mixed = rng.permutation(together)
    print("shuffled:", round(mixed[:24].mean() - mixed[24:].mean(), 2))`, { files: quiz }),
    ask('The idea "the guide makes no difference" has a name: the **null hypothesis**. Why do we begin with it, although Folasade hopes that it is false?', [
      ['Under this idea we can work out what luck alone would do', 'Right. "No difference" is exact enough to simulate. Then we look whether the real result fits. If it hardly fits, we stop believing the idea.'],
      ['Because we are sure that the guide does nothing', 'We are not sure of anything yet. It is an idea to test, not an opinion.'],
      ['Because a test can prove that it is true', 'A test can never prove it. A small effect may always hide in the luck. A test only shows how well the data fits.'] ]),
    order('Put the test together: 5,000 shuffles, then the share of shuffled differences that are at least as far from 0 as the real one. Each shuffle has its own seed here.', 'That is a complete test, without a single formula.', [
      ['import numpy as np', 'NumPy brings the shuffling.'],
      ['new, old = np.array([14, 15, 17, 18]), np.array([9, 11, 12, 13])', 'The two groups must be there before anything can be mixed.'],
      ['together = np.concatenate([new, old])', 'Put everybody into one row, so there is something to shuffle.'],
      ['mixed = [np.random.default_rng(s).permutation(together) for s in range(5000)]', 'Now shuffle 5,000 times.'],
      ['gaps = np.array([m[:4].mean() - m[4:].mean() for m in mixed])', 'Each shuffle gives one difference.'],
      ['p = (np.abs(gaps) >= new.mean() - old.mean()).mean()', 'Now compare the shuffled differences with the real one.'],
      ['print(p < 0.05)', 'The answer comes last.'] ]),
    read('The p-value', 'Here are 5,000 differences that luck alone made. Most lie near 0. How many are at least as far from 0 as the real 2.21, on **either** side?\n\nThis share is the **p-value**. It answers one question: if the guide made no difference, how often would luck give a difference at least this large?\n\nA small p-value says: such a result would be rare without an effect.', `${start}together = np.concatenate([new, old])
rng = np.random.default_rng(1)
mixed = [rng.permutation(together) for _ in range(5000)]
gaps = pd.Series([m[:24].mean() - m[24:].mean() for m in mixed])
for place, count in pd.cut(gaps, range(-4, 5)).value_counts(
        sort=False).items():
    print(f"{str(place):9} {'#' * (count // 50)}")`, { files: quiz }),
    write('The array `gaps` holds the 5,000 shuffled differences, and `real` the difference that was measured. Print the p-value, rounded to 3 decimals: the share of `gaps` that are at least as far from 0 as `real`, on both sides.', { files: quiz, start: shuffled, solution: `${shuffled}print((np.abs(gaps) >= abs(real)).mean().round(3))`, hint: 'Take away the signs with `np.abs`, compare, and take the mean of the mask.', done: 'About 2 of 100 shuffles make such a difference by luck. So either something rare has happened, or the guide does help.', mistakes: [
      [/^(?![\s\S]*(abs\(|\|))/, 'This counts one side only. Luck could also have favored the old guide by 2.21 points, and that would have been as surprising. Use `np.abs(gaps)`.', `${shuffled}print((gaps >= real).mean().round(3))`],
      [/abs\(gaps\)\s*<=?/, 'These are the shuffles that are **closer** to 0 than the real difference. Turn the comparison around.', `${shuffled}print((np.abs(gaps) < abs(real)).mean().round(3))`],
      [/\.sum\(\)/, 'That is a count of shuffles. The p-value is a share, so use the mean.', `${shuffled}print((np.abs(gaps) >= abs(real)).sum())`] ] }),
    read('Never zero', 'What if none of the 5,000 shuffles reaches the real difference? Then the share is 0, and that would mean "impossible". But one of all the possible ways to give out the stickers is the one that really happened. So the p-value cannot be 0.\n\nThe repair is small: count the real result as one more shuffle. Add 1 on top and 1 at the bottom.\n\nWith 5,000 shuffles, the smallest possible p-value is 1 of 5,001.', `count = 0
repeats = 5000
print("without the 1:", count / repeats)
print("with the 1:   ", round((count + 1) / (repeats + 1), 5))`),
    write('Write `permutation_p(a, b, rng, repeats=5000)`. It shuffles `repeats` times and returns the p-value for both sides, with the extra 1 on top and at the bottom.\n\nThe groups may have **different sizes**. The last line prints whether the p-value for the guides is below 0.05.', { files: quiz, start: `${start}
def permutation_p(a, b, rng, repeats=5000):
    real = abs(a.mean() - b.mean())
    together = np.concatenate([a, b])
    count = 0
    

p = permutation_p(new, old, np.random.default_rng(1))
print(p < 0.05)`, solution: `${start}
${permute}
p = permutation_p(new, old, np.random.default_rng(1))
print(p < 0.05)`, hint: 'In the loop: shuffle, take the first `len(a)` values and the rest, and add 1 to `count` when the distance reaches `real`. True counts as 1.', done: 'You own a test now for any two groups that were made by chance. It works for shares too, with 1 for yes and 0 for no. And with `np.median` in place of the means, it compares medians.', probe: { code: 'x, y = pd.Series([1, 2, 3, 4]), pd.Series(range(50, 60))\nsource = np.random.default_rng(3)\nprint(permutation_p(x, x, source, 500) > 0.5)\nprint(0 < permutation_p(y, y + 30, source, 500) < 0.01)\nprint(0 < permutation_p(y - 40, pd.Series([90, 92, 95, 99]), source, 500) < 0.03)', why: 'We tried three other pairs of groups. Two equal groups must give a large p-value. Two groups that are far apart must give a very small one, but never 0, also when `b` is larger than `a` or the groups have different sizes.' }, mistakes: [
      [/\[:\s*24\s*\]/, 'The 24 fits only this file. Use `len(a)`, so the function works for groups of any size.', `${start}
def permutation_p(a, b, rng, repeats=5000):
    real = abs(a.mean() - b.mean())
    together = np.concatenate([a, b])
    count = 0
    for _ in range(repeats):
        mixed = rng.permutation(together)
        count += abs(mixed[:24].mean() - mixed[24:].mean()) >= real
    return (count + 1) / (repeats + 1)

p = permutation_p(new, old, np.random.default_rng(1))
print(p < 0.05)
print(permutation_p(new[:3], old, np.random.default_rng(1)))`],
      [/^(?![\s\S]*\n\s+return)/, 'The function counts, but gives nothing back. Return the p-value at the end.', `${start}
def permutation_p(a, b, rng, repeats=5000):
    real = abs(a.mean() - b.mean())
    together = np.concatenate([a, b])
    count = 0
    for _ in range(repeats):
        mixed = rng.permutation(together)
        count += abs(mixed[:len(a)].mean() - mixed[len(a):].mean()) >= real

p = permutation_p(new, old, np.random.default_rng(1))
print(p)`],
      [/for[^\n]*:\n(?:\s+[^\n]*\n)*?\s{8,}return/, 'The `return` is inside the loop, so the function stops after one shuffle. Move it to the left, below the loop.', `${start}
def permutation_p(a, b, rng, repeats=5000):
    real = abs(a.mean() - b.mean())
    together = np.concatenate([a, b])
    count = 0
    for _ in range(repeats):
        mixed = rng.permutation(together)
        count += abs(mixed[:len(a)].mean() - mixed[len(a):].mean()) >= real
        return (count + 1) / (count + 1)

p = permutation_p(new, old, np.random.default_rng(1))
print(p < 0.05)`] ] }),
    ask('Why may we shuffle the stickers "new" and "old" in this experiment?', [
      ['A coin gave them out, so without an effect every order was equally likely', 'Right. The shuffle repeats what the coin did. If visitors had **chosen** their guide, curious people might have taken the new one, and a small p-value could come from their curiosity.'],
      ['Both groups have 24 people, so they are equally large', 'Equal sizes are not needed. What matters is that chance made the groups.'],
      ['The scores are normally distributed, like a bell curve', 'A permutation test does not need the bell curve. That is one of its strengths.'] ]) ] },

  { id: 'statistics-17', title: 'What a p-value says', summary: 'And four things that it does not say', steps: [
    read('One careful sentence', 'The p-value of the guide test is about 0.02. Learn to say it like this:\n\n"If the new guide made no difference, a difference of 2.2 points or more, in either direction, would come up by luck in about 2 of 100 such experiments."\n\nIt begins with **if**. Many people agree **before** the test on a limit, usually 0.05. Below it, they call the result **statistically significant**. That means "rare without an effect". It does not mean "important".'),
    ask('Which sentence about p = 0.02 is right?', [
      ['Without an effect, luck gives a result at least this extreme in 2% of such experiments', 'Right. It is a statement about the **data**, in a world without an effect.'],
      ['The probability that the guide does nothing at all is only 2%', 'That is the other direction, as with the forged tickets. The p-value starts by **assuming** that the guide does nothing. So it cannot tell how probable that is.'],
      ['The probability that the guide really helps the visitors is 98%', 'The same mistake from the other side. To say this, you would need to know how often such ideas work at all.'],
      ['The new guide makes the quiz results of people 2% better', 'A p-value is not a size. The size is 2.2 points, and you must report it on its own.'] ]),
    read('A thousand ideas', 'Suppose museums test 1,000 ideas. 100 of them really work. The test finds 80% of those. Of the 900 useless ones, 5% look significant by luck.\n\nCount, as you did with the tickets. Of all significant results, more than a third are false alarms, although each test used the limit 0.05.\n\nSo one significant result is a good reason to look again, not a proof. A second experiment is worth more than a small p-value.', `ideas = 1000
work = ideas * 0.10
found = work * 0.80
false_alarms = (ideas - work) * 0.05
print("found:", round(found), "false alarms:", round(false_alarms))
print("false among the significant:",
      round(false_alarms / (found + false_alarms), 2))`),
    write('Write `false_share(work, found, limit)`: the share of the significant results that are false alarms.\n\n`work` is the share of ideas that really work, `found` the share of those that the test finds, and `limit` the share of useless ideas that look significant.\n\nThe last lines try ideas of three kinds: long shots, normal ones, and very good ones.', { start: `def false_share(work, found, limit=0.05):
    

for work in [0.01, 0.10, 0.50]:
    print(work, round(false_share(work, 0.80), 2))`, solution: `def false_share(work, found, limit=0.05):
    real = work * found
    false = (1 - work) * limit
    return false / (real + false)

for work in [0.01, 0.10, 0.50]:
    print(work, round(false_share(work, 0.80), 2))`, hint: 'This is the ticket scanner again. Significant results come from ideas that work and from ideas that do not.', done: 'For a long shot, 86% of the significant results are false alarms. For a good idea, 6%. The same p-value means different things. A surprising claim needs stronger evidence.', probe: { code: 'print(round(false_share(0.1, 0.5), 3), round(false_share(0.2, 0.9, 0.01), 3))', why: 'We tried other values. `false_share(0.1, 0.5)` should be 0.474, and `false_share(0.2, 0.9, 0.01)` should be 0.043.' }, mistakes: [
      [/return\s+limit\s*$/m, 'The limit is the share of **useless ideas** that look significant. The question is about the share of **significant results** that are useless.', `def false_share(work, found, limit=0.05):
    return limit

for work in [0.01, 0.10, 0.50]:
    print(work, round(false_share(work, 0.80), 2))`],
      [/return\s+real\s*\/|return\s+work\s*\*\s*found\s*\//, 'That is the share of results that are **real**. The false alarms belong on top.', `def false_share(work, found, limit=0.05):
    real = work * found
    false = (1 - work) * limit
    return real / (real + false)

for work in [0.01, 0.10, 0.50]:
    print(work, round(false_share(work, 0.80), 2))`],
      [/^(?![\s\S]*1\s*-\s*work)/, 'False alarms come from the ideas that do **not** work, and their share is `1 - work`.', `def false_share(work, found, limit=0.05):
    return limit / (work * found + limit)

for work in [0.01, 0.10, 0.50]:
    print(work, round(false_share(work, 0.80), 2))`] ] }),
    read('A large p-value proves nothing', 'What if Folasade had stopped after 10 visitors per group? The difference is even larger, 2.5 points. But the p-value is 0.13, and the bootstrap interval goes from -0.4 to 5.3.\n\nDoes that show that the guide is useless? No. The interval holds 0, and it also holds 5 points, a huge success. We know **too little**.\n\nNo evidence of an effect is not evidence of no effect. Look at the interval to see which one you have.', `${start}
${permute}
a, b = new.head(10), old.head(10)
print("difference:", a.mean() - b.mean())
rng = np.random.default_rng(1)
print("p:", round(permutation_p(a, b, rng), 2))
gaps = (rng.choice(a, (5000, 10)).mean(axis=1)
        - rng.choice(b, (5000, 10)).mean(axis=1))
print("interval:", np.quantile(gaps, [0.025, 0.975]).round(1))`, { files: quiz }),
    fix('Bao writes reports with this function. For a large p-value, it claims something that no test can show.\n\nMake the function return `no clear difference` in this case.', { start: `def verdict(p, limit=0.05):
    if p < limit:
        return "clear difference"
    return "both are equal"

for p in [0.02, 0.13]:
    print(p, verdict(p))`, solution: `def verdict(p, limit=0.05):
    if p < limit:
        return "clear difference"
    return "no clear difference"

for p in [0.02, 0.13]:
    print(p, verdict(p))`, hint: 'Only one text must change.', done: '"We could not find a difference" and "there is no difference" are not the same sentence. The first one is about you, the second one about the world.', mistakes: [
      [/no difference/, 'That still says that there is none. You only know that this experiment did not find a clear one: `no clear difference`.', `def verdict(p, limit=0.05):
    if p < limit:
        return "clear difference"
    return "no difference"

for p in [0.02, 0.13]:
    print(p, verdict(p))`],
      [/p\s*>\s*limit/, 'Now small p-values get the wrong text. The comparison was right before. Change only the last text.', `def verdict(p, limit=0.05):
    if p > limit:
        return "clear difference"
    return "no clear difference"

for p in [0.02, 0.13]:
    print(p, verdict(p))`] ] }),
    says('Two experiments, nearly the same data. What does this print?', `for p in [0.049, 0.051]:
    print("significant" if p < 0.05 else "not significant")`, [
      ['significant, not significant', 'Right, and that shows how rough the limit is. The two experiments say practically the same thing. So always report the p-value itself, together with the difference and its interval.'],
      ['significant, significant', '0.051 is above the limit of 0.05, even if only a little.'],
      ['not significant, not significant', '0.049 is below 0.05. A small p-value is called significant, not a large one.'] ]),
    ask('A magazine reports: "The effect is highly significant, p = 0.0001." What do you still need to know?', [
      ['How large the effect is, and how exact that number is', 'Right. With enough people, a tiny and useless difference gets a tiny p-value. Ask for the difference and its interval.'],
      ['Nothing. Such a small p-value says that the effect is large', 'It says that luck alone hardly explains the data. The effect may still be too small to matter.'],
      ['Whether the p-value was meant in percent', 'A p-value is a probability from 0 to 1. The size of the effect is what is missing here.'] ]) ] },

  { id: 'statistics-18', title: 'The t-test', summary: 'A quick test for two means, and for pairs', steps: [
    read('A difference, measured in errors', 'Shuffling takes many repeats. For means there is a shortcut, because means form a bell.\n\nDivide the difference by **its own standard error**. For two groups, the squared errors of both means add up:\n\nsquare root of (variance / n of the first + variance / n of the second)\n\nThe result is called **t**. It says how many standard errors the difference is away from 0. Above 2 or below -2 is unusual, as with z.', `${start}error = (new.var() / len(new) + old.var() / len(old)) ** 0.5
gap = new.mean() - old.mean()
print("difference:", round(gap, 2))
print("its error: ", round(error, 2))
print("t:         ", round(gap / error, 2))`, { files: quiz }),
    write('Write `t_value(a, b)` for any two groups: the difference `a` minus `b`, divided by its standard error. `.var()` gives the variance with n - 1.', { files: quiz, start: `${start}
def t_value(a, b):
    

print(round(t_value(new, old), 2))
print(round(t_value(old, new), 2))`, solution: `${start}
def t_value(a, b):
    error = (a.var() / len(a) + b.var() / len(b)) ** 0.5
    return (a.mean() - b.mean()) / error

print(round(t_value(new, old), 2))
print(round(t_value(old, new), 2))`, hint: 'Each group has its own variance and its own size. Add the two parts first, then take the root.', done: 'The sign only says which group is ahead. A larger difference, less spread or more people all move t away from 0.', probe: { code: 'print(round(t_value(pd.Series([5, 7, 9]), pd.Series([1, 2, 3, 4])), 3))', why: 'We tried `[5, 7, 9]` and `[1, 2, 3, 4]`. The result should be 3.402. Use the parameters, and the size of each group.' }, mistakes: [
      [/\.std\(\)\s*\/\s*len/, 'Use the **variance** divided by n, `.var()`, and take the root of the sum at the end.', `${start}
def t_value(a, b):
    error = (a.std() / len(a) + b.std() / len(b)) ** 0.5
    return (a.mean() - b.mean()) / error

print(round(t_value(new, old), 2))
print(round(t_value(old, new), 2))`],
      [/^(?![\s\S]*(\*\*\s*0?\.5|sqrt|sem))/, 'The sum of the variances is a squared number. Take the root, `** 0.5`.', `${start}
def t_value(a, b):
    return (a.mean() - b.mean()) / (a.var() / len(a) + b.var() / len(b))

print(round(t_value(new, old), 2))
print(round(t_value(old, new), 2))`] ] }),
    read('SciPy does the rest', '`stats.ttest_ind(a, b, equal_var=False)` works out t and turns it into a p-value. "ind" stands for two **independent** groups: different people in each.\n\n`equal_var=False` says that the groups may have different spreads. This form is called **Welch\'s t-test**, and it is the safe choice. Without it, SciPy assumes equal spreads.\n\nThe result also gives the 95% interval for the difference.', `${tests}result = stats.ttest_ind(new, old, equal_var=False)
print("t:", round(result.statistic, 2))
print("p:", round(result.pvalue, 3))
between = result.confidence_interval()
print("from", round(between.low, 1), "to", round(between.high, 1))`, { files: quiz }),
    write('In our 40 visits, children stayed longer than adults. Is that clear? Compare the `minutes` of tickets `child` and `adult` with Welch\'s test, children first.\n\nPrint three lines: the difference of the means rounded to 1 decimal, the p-value rounded to 2 decimals, and both ends of the interval, rounded to 0 decimals with `round(x)`.', { start: `${st}visits = pd.read_csv("visits.csv")
child = visits.loc[visits["ticket"] == "child", "minutes"]
adult = visits.loc[visits["ticket"] == "adult", "minutes"]
`, solution: `${st}visits = pd.read_csv("visits.csv")
child = visits.loc[visits["ticket"] == "child", "minutes"]
adult = visits.loc[visits["ticket"] == "adult", "minutes"]
result = stats.ttest_ind(child, adult, equal_var=False)
between = result.confidence_interval()
print(round(child.mean() - adult.mean(), 1))
print(round(result.pvalue, 2))
print(round(between.low), round(between.high))`, hint: 'Store the result of `stats.ttest_ind(...)`. It has `.pvalue`, and `.confidence_interval()` with `.low` and `.high`.', done: 'Children: 10.5 minutes more, and an interval from -14 to 35. Seven children are too few. "We do not know yet" is the honest answer.', mistakes: [
      [/^(?![\s\S]*equal_var)/, 'Without `equal_var=False`, SciPy assumes that both groups have the same spread. Add it for Welch\'s test.', `${st}visits = pd.read_csv("visits.csv")
child = visits.loc[visits["ticket"] == "child", "minutes"]
adult = visits.loc[visits["ticket"] == "adult", "minutes"]
result = stats.ttest_ind(child, adult)
between = result.confidence_interval()
print(round(child.mean() - adult.mean(), 1))
print(round(result.pvalue, 2))
print(round(between.low), round(between.high))`],
      [/ttest_ind\(\s*adult/, 'The order decides about the sign. Children come first here.', `${st}visits = pd.read_csv("visits.csv")
child = visits.loc[visits["ticket"] == "child", "minutes"]
adult = visits.loc[visits["ticket"] == "adult", "minutes"]
result = stats.ttest_ind(adult, child, equal_var=False)
between = result.confidence_interval()
print(round(adult.mean() - child.mean(), 1))
print(round(result.pvalue, 2))
print(round(between.low), round(between.high))`] ] }),
    ask('When should you **not** trust the p-value of a t-test?', [
      ['8 people per group, and one of them spent 50 times as much as the others', 'Right. Few and very skewed values do not have means that form a bell. Look at the data, and use a permutation test, or compare medians.'],
      ['The two groups have different sizes', 'Welch\'s test works with groups of different sizes and different spreads.'],
      ['300 visitors per group, and their money is a bit skewed', 'With 300 values, the means are close to a bell, even when the values are not. The test is about means.'] ]),
    read('The same people twice', 'Now 12 visitors do the quiz **before** and **after** the tour. People differ a lot: some know much, some little. That spread hides the effect of the tour.\n\nBut each person can be compared with **themselves**. Look only at the change of each one. The large differences between people are gone.\n\nThis is a **paired** test: `stats.ttest_rel(after, before)`.', `${getPairs}change = twice["after"] - twice["before"]
print("std before:   ", round(twice["before"].std(), 1))
print("std of change:", round(change.std(), 1))
result = stats.ttest_rel(twice["after"], twice["before"])
print("p:", round(result.pvalue, 3))`, { files: pairs }),
    fix('Bao tests the same 12 people as if they were 24 strangers. His p-value is 0.31, and he wants to stop the tours. Use the test for pairs, so the program prints `0.004`.', { files: pairs, start: `${getPairs}result = stats.ttest_ind(twice["after"], twice["before"],
                         equal_var=False)
print(round(result.pvalue, 3))`, solution: `${getPairs}result = stats.ttest_rel(twice["after"], twice["before"])
print(round(result.pvalue, 3))`, hint: '"rel" stands for related. This test does not know `equal_var`.', done: 'The same numbers, and a very different answer. Before you test, ask: are these different people, or the same people twice?', mistakes: [
      [/ttest_rel\([^)]*equal_var/, 'A paired test works with one column of changes, so there are no two spreads to compare. Leave out `equal_var`.', `${getPairs}result = stats.ttest_rel(twice["after"], twice["before"], equal_var=False)
print(round(result.pvalue, 3))`],
      [/ttest_ind/, '`ttest_ind` is made for different people in each group. Use `ttest_rel`.', `${getPairs}result = stats.ttest_ind(twice["after"], twice["before"])
print(round(result.pvalue, 3))`] ] }),
    write('A p-value alone is not enough. For the same 12 people, print the mean change (after minus before), rounded to 1 decimal, and the 95% interval of this change, both ends rounded to 1 decimal, in the next line.\n\nThe result of `ttest_rel` has `.confidence_interval()` as well.', { files: pairs, start: getPairs, solution: `${getPairs}change = twice["after"] - twice["before"]
result = stats.ttest_rel(twice["after"], twice["before"])
between = result.confidence_interval()
print(round(change.mean(), 1))
print(round(between.low, 1), round(between.high, 1))`, hint: 'The mean of the changes is one line. For the interval, store the result of the test first.', done: 'About 1.7 points more, with a 95% interval from 0.6 to 2.7. One warning: they did the same quiz twice, so a part of this may be practice and not the tour. A second group without a tour would tell.', mistakes: [
      [/ttest_ind/, 'These are the same people twice. Use `ttest_rel`.', `${getPairs}result = stats.ttest_ind(twice["after"], twice["before"], equal_var=False)
between = result.confidence_interval()
print(round(twice["after"].mean() - twice["before"].mean(), 1))
print(round(between.low, 1), round(between.high, 1))`],
      [/ttest_rel\(\s*twice\["before"\]/, 'Now the signs are turned around. "After" comes first.', `${getPairs}result = stats.ttest_rel(twice["before"], twice["after"])
between = result.confidence_interval()
print(round((twice["before"] - twice["after"]).mean(), 1))
print(round(between.low, 1), round(between.high, 1))`] ] }),
    ask('Which question needs a **paired** test?', [
      ['Did the same 30 guides get better ratings after a training than before it?', 'Right. Each guide is there twice, so you compare each one with themselves.'],
      ['Do visitors with a map stay longer than visitors without one?', 'Those are different people in two groups, so use `ttest_ind`.'],
      ['Did visitors in May spend more than visitors in June?', 'Mostly different people came in the two months, and you cannot match them one by one.'] ]) ] },

  { id: 'statistics-19', title: 'Two shares, and how large', summary: 'Yes or no, and does it matter?', steps: [
    read('Yes or no', 'The box at the door asks for money. A coin decided for each visitor which sign they saw. With the old sign, 62 of 1,000 gave something. With the new sign, 84 of 1,000 did.\n\nIf the sign makes no difference, both groups share **one** probability. The best estimate for it is all yes divided by all people: 146 of 2,000.\n\nFrom this comes the standard error, and then z, as before.', `both = (84 + 62) / 2000
error = (both * (1 - both) * (1 / 1000 + 1 / 1000)) ** 0.5
gap = 84 / 1000 - 62 / 1000
print("shared:", both)
print("difference:", round(gap, 3), "error:", round(error, 4))
print("z:", round(gap / error, 2))`),
    write('Write `share_test(yes_a, n_a, yes_b, n_b)`, which returns the p-value for both sides.\n\nThe first lines are typed. Work out `error` and `z`. The share of a bell that lies further from 0 than z, on both sides, is `2 * (1 - stats.norm.cdf(abs(z)))`.', { start: `from scipy import stats

def share_test(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    both = (yes_a + yes_b) / (n_a + n_b)
    

print(round(share_test(84, 1000, 62, 1000), 3))`, solution: `from scipy import stats

${share}
print(round(share_test(84, 1000, 62, 1000), 3))`, hint: 'The error is the root of `both * (1 - both) * (1 / n_a + 1 / n_b)`.', done: '0.059, a little above the usual limit. The new sign may help, but the data is not clear. Like the interval for a share, this works from about 10 yes and 10 no in each group.', probe: { code: 'print(round(share_test(30, 200, 15, 200), 4), round(share_test(15, 200, 30, 200), 4), share_test(10, 100, 10, 100))', why: 'We tried 30 against 15 of 200, which should give 0.0176 in both orders, and two equal shares, which should give 1. Use `abs(z)` and the parameters.' }, mistakes: [
      [/return\s+1\s*-\s*stats/, 'This counts one side only. Multiply by 2, because the old sign could have been ahead as well.', `from scipy import stats

def share_test(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    both = (yes_a + yes_b) / (n_a + n_b)
    z = (a - b) / (both * (1 - both) * (1 / n_a + 1 / n_b)) ** 0.5
    return 1 - stats.norm.cdf(abs(z))

print(round(share_test(84, 1000, 62, 1000), 3))`],
      [/1\s*\/\s*\(\s*n_a\s*\+\s*n_b\s*\)|\/\s*\(\s*n_a\s*\+\s*n_b\s*\)\s*\)\s*\*\*/, 'The two groups each bring their own error. Add `1 / n_a` and `1 / n_b`.', `from scipy import stats

def share_test(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    both = (yes_a + yes_b) / (n_a + n_b)
    z = (a - b) / (both * (1 - both) / (n_a + n_b)) ** 0.5
    return 2 * (1 - stats.norm.cdf(abs(z)))

print(round(share_test(84, 1000, 62, 1000), 3))`] ] }),
    read('Significant, and useless', 'A chain of museums tests the same signs on 2.4 million visitors. 8.4% give money with the new sign, 8.3% with the old one. The p-value is 0.005.\n\nLuck alone would rarely make such a difference. It is also tiny: 1 more person in 1,000.\n\nThe p-value mixes two things: how large the effect is, and how many people you asked. With enough people, everything becomes significant. So ask two questions: **is it real?** and **is it large enough to matter?**', `from scipy import stats

${share}
print(round(share_test(84, 1000, 83, 1000), 3))
print(round(share_test(100_800, 1_200_000, 99_600, 1_200_000), 3))`),
    write('An interval answers both questions at once. Write `share_gap(yes_a, n_a, yes_b, n_b)`. It returns both ends of the 95% interval for `a` minus `b`, in percentage **points**.\n\nHere each group uses its own share. The error is the root of `a * (1 - a) / n_a + b * (1 - b) / n_b`.', { start: `def share_gap(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    

low, high = share_gap(84, 1000, 62, 1000)
print(round(low, 1), round(high, 1))
low, high = share_gap(100_800, 1_200_000, 99_600, 1_200_000)
print(round(low, 2), round(high, 2))`, solution: `def share_gap(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    error = (a * (1 - a) / n_a + b * (1 - b) / n_b) ** 0.5
    return (a - b - 1.96 * error) * 100, (a - b + 1.96 * error) * 100

low, high = share_gap(84, 1000, 62, 1000)
print(round(low, 1), round(high, 1))
low, high = share_gap(100_800, 1_200_000, 99_600, 1_200_000)
print(round(low, 2), round(high, 2))`, hint: 'The difference, plus and minus 1.96 errors, and everything times 100.', done: 'The small test: from -0.1 to 4.5 points. Maybe nothing, maybe very good. The huge test: from 0.03 to 0.17 points. Tiny, even at the upper end. The intervals tell you much more than the two p-values.', probe: { code: 'a, b = share_gap(30, 200, 15, 200)\nprint(round(a, 2), round(b, 2))', why: 'We tried 30 of 200 against 15 of 200. The interval should go from 1.35 to 13.65 points.' }, mistakes: [
      [/^(?![\s\S]*(\*\s*100|100\s*\*))/, 'The ends are right as shares. The task asks for percentage points, so multiply by 100.', `def share_gap(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    error = (a * (1 - a) / n_a + b * (1 - b) / n_b) ** 0.5
    return a - b - 1.96 * error, a - b + 1.96 * error

low, high = share_gap(84, 1000, 62, 1000)
print(round(low, 1), round(high, 1))
low, high = share_gap(100_800, 1_200_000, 99_600, 1_200_000)
print(round(low, 2), round(high, 2))`],
      [/^(?![\s\S]*(1\.96|ppf))/, 'One error to each side is not enough for 95%. Multiply it by 1.96.', `def share_gap(yes_a, n_a, yes_b, n_b):
    a, b = yes_a / n_a, yes_b / n_b
    error = (a * (1 - a) / n_a + b * (1 - b) / n_b) ** 0.5
    return (a - b - error) * 100, (a - b + error) * 100

low, high = share_gap(84, 1000, 62, 1000)
print(round(low, 1), round(high, 1))
low, high = share_gap(100_800, 1_200_000, 99_600, 1_200_000)
print(round(low, 2), round(high, 2))`] ] }),
    read('Effect size', 'First of all, give the effect in a unit that people know: 2.2 quiz points, 4 minutes, 12 euros.\n\nTo compare effects from different studies, divide the difference by the usual spread of the people. This is **Cohen\'s d**: how many standard deviations lie between the two means.\n\nPeople often call 0.2 small, 0.5 medium and 0.8 large. This is only a rough guide. A small effect on an illness can matter more than a large one on a quiz.', `${start}usual = ((new.var() + old.var()) / 2) ** 0.5
print("usual spread:", round(usual, 2))
print("d:", round((new.mean() - old.mean()) / usual, 2))`, { files: quiz }),
    gap('Work out d for two groups with 60 visitors each. The means are 86 and 80 minutes, and the standard deviations 28 and 26.', `gap = 86 - 80
usual = ((28 ** ___ + 26 ** 2) / 2) ** ___
print(round(gap / ___, 2))`, 'About a fifth of a standard deviation, so the two groups overlap a lot. Notice that the 60 is not used: d does not grow with the number of people.', [
      [['2', 'The variance is the standard deviation squared.'], ['0.5', 'That is the root. Square first, take the mean of the two, and then the root.'], ['60', 'The number of people does not belong here. That is the point of d.']],
      [['0.5', 'Back from the variance to minutes.'], ['2', 'That would square a second time. You want the root.'], ['1', 'Then you divide by a variance, in squared minutes.']],
      [['usual', 'The usual spread of the people.'], ['60', 'Dividing by the number of people has no meaning here.'], ['80', 'That gives the change in percent of the old mean, 0.07 or so. It is useful too, but it is not d.']] ]),
    ask('The new sign costs 900 euros. Ilse says: "It is worth it if at least **1 point** more visitors give money." The interval for the difference goes from 1.2 to 3.2 points. What do you advise?', [
      ['Buy it. Even the lower end is above 1 point', 'Right. Compare the whole interval with the smallest effect that is worth it, not only with 0. This limit must come from Ilse, before the test.'],
      ['Do not buy it, because the interval is not exact', 'No interval is a single point. Every value inside this one is good enough for Ilse.'],
      ['Ask for the p-value first', 'The interval is clearly away from 0, so a test would call this significant as well. And the interval tells you more: how large the effect may be.'] ]),
    ask('Another idea gives an interval from -0.4 to 5.0 points. Ilse needs at least 1 point. What is the honest answer?', [
      ['We cannot tell yet. It could be useless or very good', 'Right. The interval holds 0 and also 5 points. Either test more visitors, or decide with other reasons, such as the price.'],
      ['It does not work, since 0 is inside', '0 is possible, and so are 4 points. The data does not rule out a great success.'],
      ['It works, since most of the interval is above 1', 'You cannot count the length of an interval like that. Values from -0.4 to 1 fit the data as well.'] ]) ] },

  { id: 'statistics-20', title: 'Enough people?', summary: 'False alarms, power and sample size', steps: [
    read('Two ways to be wrong', 'A test can be wrong in two ways.\n\nA **false alarm**: there is no effect, but the result is significant. You choose how often this happens. With the limit 0.05, it is about 5 of 100.\n\nA **miss**: there is an effect, but the test does not find it.\n\nLet us test a guide that does nothing, 2,000 times. Each row is one experiment with 24 people per group. With `axis=1`, SciPy tests each row.', `${sim(1)}a = rng.normal(12, 4, (2000, 24))
b = rng.normal(12, 4, (2000, 24))
p = stats.ttest_ind(a, b, axis=1, equal_var=False).pvalue
print(len(p), "experiments without an effect")
print("significant:", (p < 0.05).mean().round(2))`),
    says('You test 200 useless ideas with the limit 0.01. About how many look significant?', `ideas = 200
limit = 0.01
print(round(ideas * limit))`, [
      ['2', 'Right. A stricter limit gives fewer false alarms. The price is that you miss more real effects.'],
      ['10', 'That is for the limit 0.05. Here the limit is 0.01.'],
      ['0', 'Useless ideas still make false alarms, about 1 in 100 with this limit.'] ]),
    read('Power', 'Now the guide really helps: 14 points on average, in place of 12. How often does the test find it?\n\nThis share is called the **power**. People often plan for 80%.\n\nWith 24 people per group, the power is only about 40%. More often than not, you would write "no clear difference" about a guide that works.', `${sim(1)}new = rng.normal(14, 4, (2000, 24))
old = rng.normal(12, 4, (2000, 24))
p = stats.ttest_ind(new, old, axis=1, equal_var=False).pvalue
print("power:", (p < 0.05).mean().round(2))`),
    write('How many people would be enough? Print the power for 16, 32 and 64 people **per group**: the number, and the power rounded to 1 decimal.\n\nMake 2,000 experiments each time, with means of 14 and 12 and a standard deviation of 4, as in the example. Draw the new group first.', { start: `${sim(1)}
for n in [16, 32, 64]:
    `, solution: `${sim(1)}
for n in [16, 32, 64]:
    new = rng.normal(14, 4, (2000, n))
    old = rng.normal(12, 4, (2000, n))
    p = stats.ttest_ind(new, old, axis=1, equal_var=False).pvalue
    print(n, (p < 0.05).mean().round(1))`, hint: 'The number of columns is `n`. Everything else stays as in the example.', done: 'With 64 people per group you find this effect in about 8 of 10 experiments. With 16, only in 3 of 10. Simulate this **before** you start, not after.', mistakes: [
      [/^(?![\s\S]*axis\s*=\s*1)/, 'Without `axis=1`, SciPy tests down the columns, and mixes the experiments. Each row is one experiment.', `${sim(1)}
for n in [16, 32, 64]:
    new = rng.normal(14, 4, (2000, n))
    old = rng.normal(12, 4, (2000, n))
    p = stats.ttest_ind(new, old, equal_var=False).pvalue
    print(n, (p < 0.05).mean().round(1))`],
      [/normal\(\s*(\d+)\s*,\s*4\s*,[\s\S]*normal\(\s*\1\s*,/, 'Both groups have the same mean, so there is nothing to find. Use 14 for the new and 12 for the old guide.', `${sim(1)}
for n in [16, 32, 64]:
    new = rng.normal(12, 4, (2000, n))
    old = rng.normal(12, 4, (2000, n))
    p = stats.ttest_ind(new, old, axis=1, equal_var=False).pvalue
    print(n, (p < 0.05).mean().round(1))`],
      [/p\s*>=?\s*0?\.05/, 'That is the share of misses. Power is the share of significant results: `p < 0.05`.', `${sim(1)}
for n in [16, 32, 64]:
    new = rng.normal(14, 4, (2000, n))
    old = rng.normal(12, 4, (2000, n))
    p = stats.ttest_ind(new, old, axis=1, equal_var=False).pvalue
    print(n, (p > 0.05).mean().round(1))`] ] }),
    read('A rule for the plan', 'There is a short rule for 80% power with the limit 0.05:\n\npeople per group = 16 times (standard deviation / difference) squared\n\nYou need two numbers. The usual spread comes from older data. The difference is the **smallest one that would matter to you**, not the one you hope for.\n\nFor shares, the squared deviation is p times (1 - p). So it is 16 times p times (1 - p), divided by the squared difference.', `print("quiz: ", 16 * (4 / 2) ** 2)

p, difference = 0.06, 0.02
print("shares:", round(16 * p * (1 - p) / difference ** 2))`),
    write('Write `people_needed(std, difference)`, which returns the people per group after this rule, **rounded up** with `math.ceil`.\n\nIlse wants to know if a new map makes visits longer. The standard deviation is 27 minutes. The last lines print the plan for differences of 20, 10 and 5 minutes.', { start: `import math

def people_needed(std, difference):
    

for minutes in [20, 10, 5]:
    print(minutes, people_needed(27, minutes))`, solution: `import math

def people_needed(std, difference):
    return math.ceil(16 * (std / difference) ** 2)

for minutes in [20, 10, 5]:
    print(minutes, people_needed(27, minutes))`, hint: 'First the fraction, then the square, then times 16. `math.ceil` goes around everything.', done: 'Half the difference needs four times as many people. So the first question of every plan is: which difference is worth knowing about?', probe: { code: 'print(people_needed(4, 1), people_needed(30, 7))', why: 'We tried other values. `people_needed(4, 1)` should be 256, and `people_needed(30, 7)` should be 294.' }, mistakes: [
      [/difference\s*\/\s*std/, 'The fraction is upside down. A larger spread needs more people, so `std` belongs on top.', `import math

def people_needed(std, difference):
    return math.ceil(16 * (difference / std) ** 2)

for minutes in [20, 10, 5]:
    print(minutes, people_needed(27, minutes))`],
      [/^(?![\s\S]*\*\*\s*2)/, 'The square is missing. Half the difference needs **four** times as many people, not two.', `import math

def people_needed(std, difference):
    return math.ceil(16 * std / difference)

for minutes in [20, 10, 5]:
    print(minutes, people_needed(27, minutes))`],
      [/round\(|int\(/, 'Round **up**, so you never have too few: `math.ceil(...)`.', `import math

def people_needed(std, difference):
    return int(16 * (std / difference) ** 2)

for minutes in [20, 10, 5]:
    print(minutes, people_needed(27, minutes))`] ] }),
    read('Lucky winners', 'Small experiments have one more trap. Here the true effect is 1 point, and 24 people per group are far too few. Most experiments miss it.\n\nWhich ones find it? Those where luck helped a lot. On average, the significant ones show a difference of about 2.6 points, more than twice the truth.\n\nSo if a small study reports a big, significant effect, expect a smaller one when you repeat it.', `${sim(1)}new = rng.normal(13, 4, (2000, 24))
old = rng.normal(12, 4, (2000, 24))
p = stats.ttest_ind(new, old, axis=1, equal_var=False).pvalue
gap = new.mean(axis=1) - old.mean(axis=1)
print("power:", (p < 0.05).mean().round(2))
print("all experiments:      ", gap.mean().round(1))
print("only the significant: ", gap[p < 0.05].mean().round(1))`),
    ask('Bao tested an idea with 12 people per group and found no clear difference. He writes "The idea does not work". What is your best comment?', [
      ['With so few people, the test would miss most real effects', 'Right. The power was low, so silence means little. Look at the interval: if it still holds effects that matter, the question is open.'],
      ['Correct, a test above 0.05 shows that there is no effect', 'It never shows that. And with 12 people per group, even good ideas often stay above 0.05.'],
      ['He should add people until the result is significant', 'Adding people and testing again until it works creates false alarms. The next lesson shows how many. Plan a new, larger experiment.'] ]) ] },

  { id: 'statistics-21', title: 'If you look too often', summary: 'Many tests, peeking and p-hacking', steps: [
    read('Twenty tries', 'One test has a false alarm in 5% of the cases. What if you test 20 things, and nothing works?\n\nYou wrote the rule already: at least one in 20 tries is 1 - 0.95 to the power of 20, so 64%.\n\nThe simulation agrees. Each of the 2,000 studies has 20 comparisons **without** any effect, with 30 people per group. The people are the third direction of the table, so `axis=2`. Most studies still "find" something.', `${sim(1)}a = rng.normal(12, 4, (2000, 20, 30))
b = rng.normal(12, 4, (2000, 20, 30))
p = stats.ttest_ind(a, b, axis=2, equal_var=False).pvalue
print(p.shape)
print("at least one false alarm:",
      (p < 0.05).any(axis=1).mean().round(2))
print("rule:", round(1 - 0.95 ** 20, 2))`),
    ask('A study plays 20 kinds of music in the museum. Only with jazz do visitors remember more, with p = 0.03. What do you think?', [
      ['With 20 tests, one such result is what luck gives you', 'Right. Without any effect you expect 20 times 0.05, so one false alarm. Test jazz again, with new people.'],
      ['Jazz works, since 0.03 is below 0.05', 'That limit is made for one planned test. Here somebody picked the best of 20.'],
      ['The other 19 kinds are proven to be useless', 'A result above 0.05 never proves that. And jazz is not proven either.'] ]),
    read('A stricter limit', 'There is a plain repair, called the **Bonferroni** correction: divide the limit by the number of tests. For 20 tests, 0.05 / 20 is 0.0025.\n\nThen the chance of **any** false alarm among all 20 stays at 5% or below.\n\nThe price: you miss more real effects. So test few things, and choose them before you look at the data.', `limit = 0.05 / 20
print("limit:", limit)
print("any false alarm:", round(1 - (1 - limit) ** 20, 3))`),
    write('New lamps were tested in 8 rooms, and `p` is the p-value for each room.\n\nPrint two lists of room names: first the rooms below the usual limit of 0.05, then the rooms below the corrected limit for 8 tests.', { start: lamps, solution: `${lamps}print(lamps.loc[lamps["p"] < 0.05, "room"].tolist())
print(lamps.loc[lamps["p"] < 0.05 / len(lamps), "room"].tolist())`, hint: 'Divide 0.05 by the number of rows. `loc` with a mask and a column, then `.tolist()`.', done: 'Four rooms looked good, and one is left. The others may still be real. They are worth a new test, not a big purchase.', mistakes: [
      [/\/\s*4\b/, 'Divide by the number of tests you **made**, which is 8, not by the number that looked good.', `${lamps}print(lamps.loc[lamps["p"] < 0.05, "room"].tolist())
print(lamps.loc[lamps["p"] < 0.05 / 4, "room"].tolist())`],
      [/^(?![\s\S]*(\/|\.006|\*))/, 'The second list needs the stricter limit: 0.05 divided by the number of tests.', `${lamps}print(lamps.loc[lamps["p"] < 0.05, "room"].tolist())
print(lamps.loc[lamps["p"] < 0.05, "room"].tolist())`] ] }),
    read('Peeking', 'You plan 100 people per group. After each 10 people, you take a quick look: significant yet? If yes, you stop and celebrate.\n\nEach look is one more chance for luck. The simulation below has no effect at all, and it looks once, at the end: about 6% false alarms, close to the promised 5%.\n\nWith `a[:, :10]` you get all rows, and only the first 10 columns: the first 10 people of each experiment. You will need it in a moment.', `${peek}p = stats.ttest_ind(a, b, axis=1, equal_var=False).pvalue
print("one look at the end:", (p < 0.05).mean().round(2))

early = stats.ttest_ind(a[:, :10], b[:, :10], axis=1,
                        equal_var=False).pvalue
print(a[:, :10].shape, (early < 0.05).mean().round(2))`),
    write('Now peek. For n = 10, 20, 30 and so on up to 100, test the first n people of each experiment. An experiment counts as an alarm when **any** of the ten looks was below 0.05.\n\n`alarm` starts with False everywhere. `alarm | (p < 0.05)` joins the old alarms with the new ones. Print the share of alarms at the end, rounded to 1 decimal.', { start: `${peek}alarm = np.zeros(2000, dtype=bool)
for n in range(10, 101, 10):
    `, solution: `${peek}alarm = np.zeros(2000, dtype=bool)
for n in range(10, 101, 10):
    p = stats.ttest_ind(a[:, :n], b[:, :n], axis=1,
                        equal_var=False).pvalue
    alarm = alarm | (p < 0.05)
print(alarm.mean().round(1))`, hint: 'Inside the loop: the test for `a[:, :n]` and `b[:, :n]`, then `alarm = alarm | (p < 0.05)`. The print comes after the loop.', done: 'About 2 of 10 experiments "work", and there is nothing to find. Peeking made the false alarms four times as frequent. Fix the number of people first, and test once.', mistakes: [
      [/alarm\s*=\s*\(?\s*p\s*<\s*0?\.05\s*\)?\s*$/m, 'This forgets the earlier looks, so only the last one counts. Join them: `alarm | (p < 0.05)`.', `${peek}alarm = np.zeros(2000, dtype=bool)
for n in range(10, 101, 10):
    p = stats.ttest_ind(a[:, :n], b[:, :n], axis=1, equal_var=False).pvalue
    alarm = p < 0.05
print(alarm.mean().round(1))`],
      [/alarm\s*&/, '`&` asks for an alarm at every look. One is enough to stop and celebrate, so use `|`.', `${peek}alarm = np.ones(2000, dtype=bool)
for n in range(10, 101, 10):
    p = stats.ttest_ind(a[:, :n], b[:, :n], axis=1, equal_var=False).pvalue
    alarm = alarm & (p < 0.05)
print(alarm.mean().round(1))`],
      [/ttest_ind\(\s*a\s*,/, 'This tests all 100 people each time. Take only the first `n` columns: `a[:, :n]`.', `${peek}alarm = np.zeros(2000, dtype=bool)
for n in range(10, 101, 10):
    p = stats.ttest_ind(a, b, axis=1, equal_var=False).pvalue
    alarm = alarm | (p < 0.05)
print(alarm.mean().round(1))`] ] }),
    read('p-hacking', 'You can fool yourself without lying. Leave out one strange visitor. Look only at weekends. Try the median. Measure five things and report the best one. Each choice is one more try that nobody sees.\n\nThis is called **p-hacking**. It often happens to honest people.\n\nThe cure is a plan, written **before** you see the data: one question, one main measure, one test. Everything else is an exploration, and needs new data to confirm it.'),
    fix('Bao measured 6 things and reports only the best p-value. The reader must know how many there were.\n\nLet the program print the number of tests, the smallest p-value, and whether it is below the **corrected** limit. The output should be `6 0.021 False`.', { start: `tests = {"minutes": 0.34, "rooms": 0.58, "spent": 0.021,
         "stars": 0.12, "members": 0.77, "donations": 0.26}
best = min(tests.values())
print(1, best, best < 0.05)`, solution: `tests = {"minutes": 0.34, "rooms": 0.58, "spent": 0.021,
         "stars": 0.12, "members": 0.77, "donations": 0.26}
best = min(tests.values())
print(len(tests), best, best < 0.05 / len(tests))`, hint: 'The number of tests is `len(tests)`. You need it twice.', done: 'With 6 tries, a p-value of 0.021 is nothing special. An honest report names every test that was made.', mistakes: [
      [/print\(\s*6\s*,/, 'The number fits today only. Let the program count: `len(tests)`.', `tests = {"minutes": 0.34, "rooms": 0.58, "spent": 0.021,
         "stars": 0.12, "members": 0.77, "donations": 0.26}
best = min(tests.values())
print(6, best, best < 0.05)`],
      [/<\s*0?\.05\s*\)/, 'The limit is still the one for a single test. Divide it by the number of tests.', `tests = {"minutes": 0.34, "rooms": 0.58, "spent": 0.021,
         "stars": 0.12, "members": 0.77, "donations": 0.26}
best = min(tests.values())
print(len(tests), best, best < 0.05)`] ] }),
    ask('You search last year\'s data without a plan and find: on Thursdays, seniors spend twice as much. What do you do with it?', [
      ['Call it an idea, and test it with the visitors of the next weeks', 'Right. Looking around is good, that is how ideas are born. But the same data cannot both give you the idea and confirm it.'],
      ['Report it as significant, since p was 0.01', 'You looked at many days and many groups, so some of them stand out by luck. That p-value does not know how long you searched.'],
      ['Forget it, because searching without a plan is forbidden', 'Exploring is useful, as long as you say so. Only the second step, with new data, decides.'] ]) ] },
] }
