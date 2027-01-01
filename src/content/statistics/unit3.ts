import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, np } from './data.ts'

const rng = (seed: number) => `import numpy as np\n\nrng = np.random.default_rng(${seed})\n`
const tours = `${rng(5)}joins = rng.random((5000, 30)) < 0.2
`
const scans = `${np}rng = np.random.default_rng(6)
n = 200_000
forged = rng.random(n) < 0.01
chance = np.where(forged, 0.95, 0.04)
tickets = pd.DataFrame({"forged": forged,
                        "flagged": rng.random(n) < chance})
`
const exactly = `def exactly(k, n, p):
    return math.comb(n, k) * p ** k * (1 - p) ** (n - k)
`
const real = `def really_forged(base, hit, false_alarm):
    true_flags = base * hit
    false_flags = (1 - base) * false_alarm
    return true_flags / (true_flags + false_flags)
`

export const unit3: Unit = { title: 'Chance you can count', lessons: [
  { id: 'statistics-8', title: 'Chance on the computer', summary: 'Random numbers, seeds and repeats', steps: [
    read('Chance that you can repeat', 'Is a difference real, or was it luck? To answer that, you must know what luck alone can do. The computer can show you, thousands of times in a second.\n\n`np.random.default_rng(1)` makes a source of random numbers. `rng.random(4)` gives four numbers from 0 to 1.\n\nThe 1 is the **seed**. The same seed gives the same numbers every time, so others can check your work. Always write one.', `${rng(1)}print(rng.random(4).round(2))
print(rng.random(4).round(2))`),
    says('Three sources, two of them with the same seed. What does this print?', `import numpy as np
a = np.random.default_rng(5).random(3)
b = np.random.default_rng(5).random(3)
c = np.random.default_rng(6).random(3)
print((a == b).all(), (a == c).all())`, [
      ['True False', 'Right. The numbers look like luck, but they are worked out from the seed. NumPy gives an **array**, and you calculate and compare with it as with a Series.'],
      ['False False', 'That would be real luck. Here, the seed 5 decides all three numbers, both times.'],
      ['True True', 'The seeds 5 and 6 give different numbers. Only equal seeds give equal numbers.'] ]),
    read('A probability is a share in the long run', 'A **probability** of 0.3 means: if you repeat it very often, it happens about 30 times out of 100.\n\n`rng.random(n) < 0.3` gives True with probability 0.3. The mean of this mask is the share.\n\nWith 10 tries, the share can be far away. With 10,000 it is close. Luck does not pay anything back. Early luck only counts for less and less.', `import numpy as np

for n in [10, 100, 10_000]:
    rng = np.random.default_rng(3)
    joins = rng.random(n) < 0.3
    print(n, "tries, share:", joins.mean().round(3))`),
    write('`rng.integers(1, 7, 10)` rolls a die 10 times: whole numbers from 1 up to, but **not** including, 7.\n\nRoll **60,000** dice with one call. Print the share of rolls that are 5 or 6, rounded to 2 decimals.', { start: rng(2), solution: `${rng(2)}dice = rng.integers(1, 7, 60_000)
print((dice >= 5).mean().round(2))`, hint: 'Store the dice, compare them with 5, and take the mean of the mask.', done: 'Two of six sides, so 1/3 is what you expect. The simulation did not know this rule. It counted.', mistakes: [
      [/integers\(\s*1\s*,\s*6\s*,/, 'The upper number is left out, so this die has no 6. Write `rng.integers(1, 7, ...)`.', `${rng(2)}dice = rng.integers(1, 6, 60_000)
print((dice >= 5).mean().round(2))`],
      [/>\s*5(?!\d)/, '`> 5` finds only the 6. For 5 **or** 6, use `>= 5`.', `${rng(2)}dice = rng.integers(1, 7, 60_000)
print((dice > 5).mean().round(2))`],
      [/\.sum\(\)/, 'That is a count. The share is the mean of the mask.', `${rng(2)}dice = rng.integers(1, 7, 60_000)
print((dice >= 5).sum())`] ] }),
    read('A whole table of chance', 'One visitor in five joins the museum club after a tour. A tour has 30 people. How many join per tour?\n\nGive `random` a size with two numbers, `(5000, 30)`: 5,000 rows, one per tour, and 30 columns, one per person. `sum(axis=1)` adds up along each **row**, so you get one number per tour.\n\nSo you live through 5,000 tours at once. This is called a **simulation**.', `${tours}per_tour = joins.sum(axis=1)
print(joins.shape, per_tour.shape)
print("first tours:", per_tour[:8].tolist())
print("mean:", per_tour.mean().round(2))`),
    write('Guide Henrik had a tour where **10 or more** of the 30 people joined, and he wants a bonus. How often does that happen by luck alone?\n\nThe table is ready. Print the share of the 5,000 tours with 10 or more, rounded to 2 decimals.', { start: tours, solution: `${tours}per_tour = joins.sum(axis=1)
print((per_tour >= 10).mean().round(2))`, hint: 'First one number per tour with `sum(axis=1)`. Then compare with 10, and take the mean.', done: 'In about 6 of 100 tours, although every guide in this simulation is equally good. If 20 guides lead a tour each day, somebody has such luck on most days.', mistakes: [
      [/axis\s*=\s*0/, '`axis=0` adds up down the columns, so you get 30 numbers, one for each seat. For one number per tour, use `axis=1`.', `${tours}per_tour = joins.sum(axis=0)
print((per_tour >= 10).mean().round(2))`],
      [/>\s*10/, '"10 or more" includes 10. Use `>=`.', `${tours}per_tour = joins.sum(axis=1)
print((per_tour > 10).mean().round(2))`],
      [/joins\.mean\(\)/, 'That is the share of all people who joined, about 0.2. First add up per tour.', `${tours}print(joins.mean().round(2))`] ] }),
    fix('Bao simulates the visitors of six days, from 200 to 399 each. All six days come out the same. The seed is set again in every round, so the source starts from the beginning each time.\n\nMove one line.', { start: `import numpy as np

days = []
for day in range(6):
    rng = np.random.default_rng(4)
    days.append(int(rng.integers(200, 400)))
print(days)`, solution: `import numpy as np

rng = np.random.default_rng(4)
days = []
for day in range(6):
    days.append(int(rng.integers(200, 400)))
print(days)`, hint: 'The source should be made once, before the loop.', done: 'One seed at the top of the program, and one source for everything. `int(...)` turns the NumPy number into a normal one, so the list prints without extra words.', mistakes: [
      [/for[^\n]*:\n(\s+[^\n]*\n)*?\s+rng\s*=/, 'The source is still made inside the loop, so each round begins with the same number. Put this line above the loop.', `import numpy as np

days = []
for day in range(6):
    rng = np.random.default_rng(day)
    days.append(int(rng.integers(200, 400)))
print(days)`],
      [/default_rng\(\s*\)/, 'Without a seed, nobody can repeat your numbers. Keep `default_rng(4)`, and make it once before the loop.', `import numpy as np

rng = np.random.default_rng()
days = []
for day in range(6):
    days.append(int(rng.integers(200, 400)))
print(days[:5])`] ] }),
    ask('Your simulation says 0.059 with seed 5. A colleague uses seed 8 and gets 0.061. What does that mean?', [
      ['Nothing is wrong. Each run of luck is a little different', 'Right. Report only the digits that stay the same when the seed changes. More repeats make the difference between seeds smaller.'],
      ['One of the two programs has a mistake', 'Two correct simulations with different seeds nearly always differ a little. A difference of 0.002 is normal for 5,000 repeats.'],
      ['Seed 5 is the better seed', 'No seed is better than another. If you try seeds until you like the result, you are fooling yourself.'] ]) ] },

  { id: 'statistics-9', title: 'Many tries', summary: 'All of them, at least one, exactly k', steps: [
    read('And means multiply', 'The lamp in the planetarium works on 90% of the days, and so does the projector. On how many days do both work?\n\nOf 100 days, the lamp works on 90. On 90% of those, the projector works too: 0.9 times 0.9 is 0.81.\n\nThis holds only when the two are **independent**: knowing about one tells you nothing about the other.', `import numpy as np

rng = np.random.default_rng(1)
lamp = rng.random(100_000) < 0.9
projector = rng.random(100_000) < 0.9
print("rule:      ", round(0.9 * 0.9, 2))
print("simulation:", (lamp & projector).mean().round(2))`),
    says('A show needs three parts. Each works with probability 0.9, independent of the others. What does this print?', `print(round(0.9 ** 3, 3))`, [
      ['0.729', 'Right. Each part looks reliable, but more than one show in four fails. Long chains break often.'],
      ['0.9', 'Only if one part could speak for all three. Every extra part can fail, so the whole gets less reliable.'],
      ['2.7', 'Adding 0.9 three times gives 2.7, and a probability is never above 1. For "and", multiply.'] ]),
    read('At least one', 'Each day, a fault stops the lift with probability 0.02. How likely is **at least one** bad day in 50?\n\nAdding 50 times 0.02 gives 1, and that would mean "certain". It is wrong, because some months have two bad days and others none.\n\nTurn the question around. "At least one" is the opposite of "none". The probability of none in 50 days is 0.98 multiplied 50 times. Take it away from 1.', `none = 0.98 ** 50
print("no bad day:     ", round(none, 2))
print("at least one:   ", round(1 - none, 2))`),
    write('Write `at_least_one(p, n)`: the probability that something with probability `p` happens at least once in `n` independent tries. Print it for `p = 0.05` with 1, 10 and 20 tries, each rounded to 2 decimals.', { start: `def at_least_one(p, n):
    

for n in [1, 10, 20]:
    print(n, round(at_least_one(0.05, n), 2))`, solution: `def at_least_one(p, n):
    return 1 - (1 - p) ** n

for n in [1, 10, 20]:
    print(n, round(at_least_one(0.05, n), 2))`, hint: 'The probability that it does not happen once is `1 - p`. Then `n` times in a row, then the opposite.', done: 'A chance of 1 in 20 looks small. Try 20 times, and it happens at least once in 64% of the cases. Remember this number. It comes back when we test many things.', probe: { code: 'print(round(at_least_one(0.5, 2), 4), round(at_least_one(0.3, 3), 4))', why: 'We tried other values. `at_least_one(0.5, 2)` should be 0.75, and `at_least_one(0.3, 3)` should be 0.657.' }, mistakes: [
      [/return\s+n\s*\*\s*p|return\s+p\s*\*\s*n/, 'With 20 tries, this gives 1.0, so it would be certain. It is not. Work out the probability of "never" first.', `def at_least_one(p, n):
    return n * p

for n in [1, 10, 20]:
    print(n, round(at_least_one(0.05, n), 2))`],
      [/return\s+p\s*\*\*\s*n/, 'That is the probability that it happens **every** time.', `def at_least_one(p, n):
    return p ** n

for n in [1, 10, 20]:
    print(n, round(at_least_one(0.05, n), 2))`],
      [/return\s+\(\s*1\s*-\s*p\s*\)\s*\*\*\s*n/, 'That is the probability that it **never** happens. Take it away from 1.', `def at_least_one(p, n):
    return (1 - p) ** n

for n in [1, 10, 20]:
    print(n, round(at_least_one(0.05, n), 2))`] ] }),
    read('Chance has no memory', 'A coin shows heads three times. Is tails "due" now? Many people feel so.\n\nLet the computer throw a coin 100,000 times. We look only at the throws that come after three heads in a row. The share of heads there is still one half.\n\nThe coin does not know what happened before. That is what independent means.', `import numpy as np

rng = np.random.default_rng(1)
heads = rng.random(100_000) < 0.5
after_three = heads[:-3] & heads[1:-2] & heads[2:-1]
following = heads[3:][after_three]
print(len(following), "throws after three heads")
print("share of heads:", following.mean().round(2))`),
    ask('Which two events are **not** independent, so that you may not multiply their probabilities?', [
      ['A mother is late for the tour, and her son is late for the same tour', 'Right. They come together, so one bus is late for both. If you know that one is late, the other probably is too. Multiplying would give a number that is far too small.'],
      ['A coin shows heads, and the next throw shows heads', 'The coin has no memory, so these two are independent.'],
      ['One visitor today has a birthday, and a stranger who comes next week has one', 'Two strangers on two different days have nothing to do with each other here.'] ]),
    read('Exactly k of n', 'Three visitors, and each joins the club with probability 0.2. How likely is it that **exactly one** joins?\n\nOne way: the first joins, the others do not: 0.2 times 0.8 times 0.8. But the one who joins can also be the second or the third. So there are 3 ways.\n\n`math.comb(n, k)` counts the ways to choose k people out of n. This rule is called the **binomial** distribution.', `import math

ways = math.comb(3, 1)
print("ways:", ways)
print("exactly one:", round(ways * 0.2 * 0.8 ** 2, 3))
print("ways to choose 10 of 30:", math.comb(30, 10))`),
    write('Write `exactly(k, n, p)`: the probability that exactly `k` of `n` people join, when each one joins with probability `p`.\n\nThe last lines print it for 0, 1, 2 and 3 of three visitors, and then the sum of the four.', { start: `import math

def exactly(k, n, p):
    

chances = [exactly(k, 3, 0.2) for k in range(4)]
print([round(c, 3) for c in chances])
print(round(sum(chances), 3))`, solution: `import math

${exactly}
chances = [exactly(k, 3, 0.2) for k in range(4)]
print([round(c, 3) for c in chances])
print(round(sum(chances), 3))`, hint: 'Three parts, multiplied: the number of ways, `p` for each of the `k` who join, and `1 - p` for each of the others.', done: 'The four chances add up to 1, because one of them must happen. That is a good test for such a function.', probe: { code: 'print(round(exactly(2, 5, 0.5), 4), round(exactly(6, 30, 0.2), 4))', why: 'We tried other values. `exactly(2, 5, 0.5)` should be 0.3125, and `exactly(6, 30, 0.2)` should be 0.1795.' }, mistakes: [
      [/^(?![\s\S]*comb\()/, 'This is the chance of one fixed order, such as "the first one joins". Multiply by the number of ways, `math.comb(n, k)`.', `import math

def exactly(k, n, p):
    return p ** k * (1 - p) ** (n - k)

chances = [exactly(k, 3, 0.2) for k in range(4)]
print([round(c, 3) for c in chances])
print(round(sum(chances), 3))`],
      [/^(?![\s\S]*1\s*-\s*p)/, 'The others must **not** join. Multiply by `(1 - p) ** (n - k)` too.', `import math

def exactly(k, n, p):
    return math.comb(n, k) * p ** k

chances = [exactly(k, 3, 0.2) for k in range(4)]
print([round(c, 3) for c in chances])
print(round(sum(chances), 3))`] ] }),
    write('Back to Henrik. Work out the probability that **10 or more** of 30 people join, when each one joins with probability 0.2. Print it, rounded to 3 decimals.\n\nAdd up `exactly(k, 30, 0.2)` for every k that fits.', { start: `import math

${exactly}
`, solution: `import math

${exactly}
print(round(sum(exactly(k, 30, 0.2) for k in range(10, 31)), 3))`, hint: 'Which values can k take? The last one is 30, and `range` stops before its end.', done: 'The simulation said 0.06, the rule says 0.061. Two very different ways, one answer. When you are not sure about a formula, simulate.', mistakes: [
      [/range\(\s*10\s*\)|range\(\s*0\s*,\s*10\s*\)/, 'These are the tours with fewer than 10. Count from 10 to 30, or take this sum away from 1.', `import math

${exactly}
print(round(sum(exactly(k, 30, 0.2) for k in range(10)), 3))`],
      [/range\(\s*11\s*,/, '"10 or more" includes 10. Start the range at 10.', `import math

${exactly}
print(round(sum(exactly(k, 30, 0.2) for k in range(11, 31)), 3))`],
      [/^(?![\s\S]*(sum\(|\+=))/, 'This is the chance of exactly 10. "10 or more" also includes 11, 12 and so on, up to 30. Add them all up.', `import math

${exactly}
print(round(exactly(10, 30, 0.2), 3))`] ] }),
    ask('A school class of 30 friends comes to a tour. On average, 20% of all visitors join the club. Why is the rule for `exactly` a bad fit here?', [
      ['Friends decide together, so the tries are not independent', 'Right. When the first two join, the others follow. So "nobody" and "nearly everybody" are both much more frequent than the rule says, even though the average is the same.'],
      ['30 people are too few for the rule', 'The rule is exact for any number, also for 3. It needs a fixed number of independent tries that all have the same probability.'],
      ['The rule works only with a probability of 0.5', 'It works with every probability from 0 to 1. For a coin it is 0.5, here it is 0.2.'] ]) ] },

  { id: 'statistics-10', title: 'If you already know', summary: 'Rare things and false alarms', steps: [
    read('The scanner says: forged', 'At the door, a scanner looks for forged tickets. It finds 95% of the forged ones. It also stops 4% of the good ones by mistake.\n\nOnly 1 ticket in 100 is forged. Now the red light goes on. How likely is it that this ticket is forged? Most people say 95%.\n\nDo not use percent. Count 10,000 tickets.', `tickets = 10_000
forged = tickets * 0.01
good = tickets - forged
print("forged and stopped:", round(forged * 0.95))
print("good but stopped:  ", round(good * 0.04))`),
    says('95 forged and 396 good tickets are stopped. What does this print?', `forged_stopped = 95
good_stopped = 396
all_stopped = forged_stopped + good_stopped
print(round(forged_stopped / all_stopped, 2))`, [
      ['0.19', 'Right. Four of five people at the red light have a good ticket. There are so many good tickets that a small part of them is a large crowd. Tell the staff, so they stay friendly.'],
      ['0.95', 'That is the share of **forged** tickets that are stopped. Here the question goes the other way: of the **stopped** ones, how many are forged?'],
      ['0.24', 'That is 95 divided by 396, forged against good. The share needs all stopped tickets at the bottom: 491.'] ]),
    read('If A then B is not if B then A', '"Of the forged tickets, 95% are stopped" and "of the stopped tickets, 19% are forged" are two different sentences. Each is a **conditional probability**: a share inside a smaller group.\n\nThe group comes after the "of". In pandas, it is the filter. Then you take the mean.\n\nMixing up the two directions is one of the most expensive mistakes in medicine, in courts, and in reports.', `${scans}forged_ones = tickets[tickets["forged"]]
stopped_ones = tickets[tickets["flagged"]]
print("of the forged, stopped:", forged_ones["flagged"].mean().round(2))
print("of the stopped, forged:", stopped_ones["forged"].mean().round(2))`),
    gap('Of the visitors who stayed longer than 100 minutes, what share bought something in the shop?', `${load}group = visits[visits["___"] > ___]
bought = group["spent"] > 0
print(round(bought.___(), 2))`, 'Eight of the nine. The filter is the group after "of", and the mean is the share inside it.', [
      [['minutes', 'The group is chosen by the length of the visit.'], ['spent', 'That is the other direction: of those who bought something, how many stayed long?'], ['rooms', 'The question is about minutes.']],
      [['100', 'Longer than 100 minutes.'], ['0', 'Everybody stayed longer than 0 minutes, so this is the share for all visitors.'], ['"100"', 'With quotes it is text, and pandas cannot compare a number with a text.']],
      [['mean', 'The mean of True and False is a share.'], ['sum', 'That gives the count, 8. The question asks for a share.'], ['count', '`count` counts all rows of the group, whether they bought something or not.']] ]),
    write('Write `really_forged(base, hit, false_alarm)`. It returns the share of stopped tickets that are really forged.\n\n`base` is the share of all tickets that are forged, `hit` the share of forged ones that are stopped, and `false_alarm` the share of good ones that are stopped.', { start: `def really_forged(base, hit, false_alarm):
    

print(round(really_forged(0.01, 0.95, 0.04), 2))`, solution: `${real}
print(round(really_forged(0.01, 0.95, 0.04), 2))`, hint: 'Do what you did with the 10,000 tickets, but with shares. Which part of all tickets is forged **and** stopped? Which part is good and stopped?', done: 'This is **Bayes\' rule**, and you wrote it by counting. You will also need it to understand what a test result means.', probe: { code: 'print(round(really_forged(0.5, 0.9, 0.1), 4), round(really_forged(0.1, 0.8, 0.05), 4))', why: 'We tried other values. `really_forged(0.5, 0.9, 0.1)` should be 0.9, and `really_forged(0.1, 0.8, 0.05)` should be 0.64.' }, mistakes: [
      [/hit\s*\/\s*\(\s*hit\s*\+\s*false_alarm\s*\)/, 'This forgets how rare forged tickets are. Weigh `hit` with `base`, and `false_alarm` with `1 - base`.', `def really_forged(base, hit, false_alarm):
    return hit / (hit + false_alarm)

print(round(really_forged(0.01, 0.95, 0.04), 2))`],
      [/return\s+base\s*\*\s*hit\s*$/m, 'That is the share of **all** tickets that are forged and stopped. Divide by the share of all tickets that are stopped.', `def really_forged(base, hit, false_alarm):
    return base * hit

print(round(really_forged(0.01, 0.95, 0.04), 2))`],
      [/^(?![\s\S]*1\s*-\s*base)/, 'The false alarms come from the good tickets, and their share is `1 - base`.', `def really_forged(base, hit, false_alarm):
    return base * hit / (base * hit + false_alarm)

print(round(really_forged(0.01, 0.95, 0.04), 4))`] ] }),
    read('The base rate decides', 'The scanner never changes in this example. Only the share of forged tickets does.\n\nWhen 1 in 1,000 is forged, a red light means nearly nothing. When half of them are forged, it means nearly certain.\n\nSo one question comes before every test: **how frequent is the thing I am looking for?** People who forget it fall for the base rate fallacy.', `${real}
for base in [0.001, 0.01, 0.1, 0.5]:
    print(base, round(really_forged(base, 0.95, 0.04), 2))`),
    write('A second scanner of the same kind checks each stopped ticket again, and it makes its mistakes **independently** of the first one.\n\nAfter the first red light, the share of forged tickets is about 0.19. Use this result as the new base. Print the share after the first and after the second red light, both rounded to 2 decimals.', { start: `${real}
first = really_forged(0.01, 0.95, 0.04)
`, solution: `${real}
first = really_forged(0.01, 0.95, 0.04)
second = really_forged(first, 0.95, 0.04)
print(round(first, 2))
print(round(second, 2))`, hint: 'Call the function once more, with `first` as its first value.', done: 'From 1% to 19% to 85%. Each new piece of evidence moves the number. A second scanner with the **same** weakness, such as one that dislikes creased paper, would help much less.', mistakes: [
      [/really_forged\(\s*0\.01\s*,[^)]*\)\s*\*\*\s*2|first\s*\*\s*first|first\s*\*\*/, 'Multiplying makes the number smaller, but a second red light should make you **more** sure. Use `first` as the new base.', `${real}
first = really_forged(0.01, 0.95, 0.04)
print(round(first, 2))
print(round(first ** 2, 2))`],
      [/really_forged\(\s*0\.01[\s\S]*really_forged\(\s*0\.01/, 'The second scanner sees only the tickets that were stopped, and 19% of them are forged. Its base is `first`, not 0.01.', `${real}
first = really_forged(0.01, 0.95, 0.04)
second = really_forged(0.01, 0.95, 0.04)
print(round(first, 2))
print(round(second, 2))`] ] }),
    fix('The report should answer: "Of the tickets that the scanner **stopped**, how many are forged?" But this prints `0.94`, the other direction. Fix the filter and the column, so it prints `0.2`.', { start: `${scans}group = tickets[tickets["forged"]]
print(group["flagged"].mean().round(2))`, solution: `${scans}group = tickets[tickets["flagged"]]
print(group["forged"].mean().round(2))`, hint: 'What comes after "of" is the filter.', done: 'Read your own sentence aloud: "of the ..., how many are ...". The first gap is the filter, the second one the column.', mistakes: [
      [/tickets\["(forged|flagged)"\]\.mean/, 'That is a share of **all** tickets. Filter the stopped ones first.', `${scans}print(tickets["forged"].mean().round(2))`],
      [/tickets\[tickets\["forged"\]\]/, 'The group is still the forged tickets. The sentence says "of the tickets that the scanner stopped", so filter by `flagged`.', `${scans}group = tickets[tickets["forged"]]
print(group["forged"].mean().round(2))`] ] }),
    ask('A test for a rare illness finds 99% of the ill people, and it is wrong for 1% of the healthy ones. 1 person in 1,000 has the illness. Somebody without any signs of it gets a positive result. How worried should they be?', [
      ['A little. About 1 in 11 people with a positive result is ill', 'Right. Of 1,000 people, about 1 ill person and 10 healthy ones test positive. So the next step is a second, different test.'],
      ['Very. The test is right in 99%, so they are almost surely ill', '99% is the share of ill people who test positive. The healthy are 999 of 1,000, and 1% of them is about 10 false alarms for each real case.'],
      ['Not at all. With so many false alarms, the test is useless', 'The probability rose from 1 in 1,000 to about 1 in 11. That is a lot, and good enough to look again.'] ]) ] },

  { id: 'statistics-11', title: 'The bell curve', summary: 'Normal distribution and z-scores', steps: [
    read('Many small reasons', 'Body height, small errors of a scale, the total of many dice: such values often make the same picture. Many in the middle, fewer and fewer to both sides. This is the **normal distribution**, also called the bell curve.\n\nIt appears when many small, independent things add up. Two numbers describe it: the mean and the standard deviation.\n\n`rng.normal(80, 25, 2000)` makes 2,000 such values.', `${np}rng = np.random.default_rng(1)
dice = rng.integers(1, 7, (2000, 20)).sum(axis=1)
bins = pd.cut(pd.Series(dice), range(45, 100, 5))
for place, count in bins.value_counts(sort=False).items():
    print(f"{str(place):10} {'#' * (count // 15)}")`),
    read('68, 95, 99.7', 'In a normal distribution, you know how many values lie near the mean:\n\nabout 68% within 1 standard deviation,\n\nabout 95% within 2,\n\nabout 99.7% within 3.\n\nSo a value that is 3 standard deviations away is rare, about 3 in 1,000. This holds for **normal** data. You saw that the shop money does not follow it.', `${rng(1)}x = rng.normal(80, 25, 10_000)
for k in [1, 2, 3]:
    near = np.abs(x - 80) <= k * 25
    print(k, near.mean().round(3))`),
    says('A machine fills paint cups for children with 50 ml on average. The standard deviation is 2 ml, and the amounts are normal. What does this print?', `mean, std = 50, 2
print(mean - 2 * std, mean + 2 * std)`, [
      ['46 54', 'Right. About 95% of the cups hold from 46 to 54 ml. A cup with 58 ml, 4 standard deviations away, means that something is wrong with the machine.'],
      ['48 52', 'That is one standard deviation to each side, and it holds only about 68% of the cups.'],
      ['49 51', 'Two standard deviations are 2 times 2 ml, so 4 ml to each side.'] ]),
    read('How unusual is this one?', 'Is a visit of 144 minutes long? Compare it with the others: how many standard deviations is it from the mean? This number is the **z-score**.\n\nz = (value - mean) / standard deviation\n\nA z of 0 is exactly average, 2 is far above, -2 far below. Because the unit is gone, you can compare minutes with euros or with quiz points.', `${load}minutes = visits["minutes"]
visits["z"] = (minutes - minutes.mean()) / minutes.std()
table = visits.sort_values("z")[["id", "minutes", "z"]].round(2)
print(table.iloc[[0, 1, -2, -1]])`),
    write('Children may stay for other lengths of time than seniors. So compare each visitor with the people who have the **same ticket**.\n\nAdd a column `z`, with the mean and the standard deviation of the own group. Print `id`, `ticket`, `minutes` and `z` for everybody whose z is above 2 or below -2. Round the table to 2 decimals.', { start: `${load}groups = visits.groupby("ticket")["minutes"]
`, solution: `${load}groups = visits.groupby("ticket")["minutes"]
away = visits["minutes"] - groups.transform("mean")
visits["z"] = away / groups.transform("std")
far = visits["z"].abs() > 2
print(visits.loc[far, ["id", "ticket", "minutes", "z"]].round(2))`, hint: '`transform("mean")` and `transform("std")` give each row the numbers of its group. `.abs()` takes away the sign.', done: 'Three of 40, about what you expect: even in normal data, 1 value in 20 is more than 2 standard deviations away. Far away does not mean wrong.', mistakes: [
      [/groups\.(mean|std)\(\)/, 'This gives one number per ticket, and those names do not fit the rows. Use `transform`.', `${load}groups = visits.groupby("ticket")["minutes"]
visits["z"] = (visits["minutes"] - groups.mean()) / groups.std()
print(visits.loc[visits["z"].abs() > 2, ["id", "ticket", "minutes", "z"]].round(2))`],
      [/visits\["minutes"\]\.(mean|std)\(\)|\bminutes\.mean\(\)/, 'That compares with all visitors. Use the mean and the standard deviation of the own group, with `transform`.', `${load}groups = visits.groupby("ticket")["minutes"]
visits["z"] = (visits["minutes"] - visits["minutes"].mean()) / visits["minutes"].std()
print(visits.loc[visits["z"].abs() > 2, ["id", "ticket", "minutes", "z"]].round(2))`],
      [/^(?![\s\S]*(abs\(|\||between))/, 'Far below the mean is unusual too. Use `.abs()`, so that -2.3 counts as 2.3.', `${load}groups = visits.groupby("ticket")["minutes"]
visits["z"] = (visits["minutes"] - groups.transform("mean")) / groups.transform("std")
print(visits.loc[visits["z"] > 2, ["id", "ticket", "minutes", "z"]].round(2))`] ] }),
    read('Exact shares with SciPy', '**SciPy** is a library for science. Its part `stats` knows the normal distribution and many tests. On your computer, `pip install scipy` brings it.\n\n`stats.norm.cdf(z)` gives the share of values **below** z. So the share above is 1 minus that.\n\n`stats.norm.ppf(share)` goes back: below which z lies this share? Between -1.96 and 1.96 lie 95%. You will meet this 1.96 again.', `from scipy import stats

print(stats.norm.cdf(0))
print(round(stats.norm.cdf(2), 3), round(1 - stats.norm.cdf(2), 3))
print(round(stats.norm.ppf(0.975), 2))
print(round(stats.norm.cdf(1.96) - stats.norm.cdf(-1.96), 3))`),
    gap('Body heights of adult visitors are nearly normal, with a mean of 170 cm and a standard deviation of 10 cm. A new tunnel is 185 cm high. Which share of the adults has to bend down?', `from scipy import stats

z = (185 - ___) / 10
taller = ___ - stats.norm.___(z)
print(round(taller, 3))`, 'About 7 of 100 adults. The z of 185 cm is 1.5.', [
      [['170', 'The distance from the mean.'], ['10', 'That is the standard deviation. It belongs under the line, and it is there already.'], ['185', 'Then z is 0, which would mean that 185 cm is the average height.']],
      [['1', 'All people minus those below the ceiling.'], ['0', 'Then the result is negative, and no share is negative.'], ['100', 'SciPy works with shares from 0 to 1, not with percent.']],
      [['cdf', 'The share of people below this height.'], ['ppf', 'That needs a share and gives a z. Here you have the z.'], ['mean', 'The mean of the standard normal distribution is always 0. It does not need your z.']] ]),
    ask('Bao describes the shop money by its mean and standard deviation, and asks SciPy for the share of visitors below 0 euros. What does the answer tell you?', [
      ['The normal distribution does not fit this data', 'Right. The formula promises that 33% of the people spend less than nothing. It knows nothing of your data, only two numbers. When the shape is skewed, count in the data.'],
      ['33% of the visitors bring things back to the shop', 'Nobody in the file has a negative amount. The 33% come from the bell shape, and this data does not have it.'],
      ['The standard deviation was worked out wrongly', 'It is right: 28.8 euros. One huge value makes it large. Two correct numbers can still describe the wrong shape.'] ], { code: `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")
spent = visits["spent"]
print(round(stats.norm.cdf(0, spent.mean(), spent.std()), 2))
# prints 0.33` }),
    fix('How many visitors spend more than 20 euros? The bell curve says 40%, and that is far too much. Fix the program, so it takes the share from the **data**. Round to 2 decimals.', { start: `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")
spent = visits["spent"]
print(round(1 - stats.norm.cdf(20, spent.mean(), spent.std()), 2))`, solution: `import pandas as pd

visits = pd.read_csv("visits.csv")
spent = visits["spent"]
print(round((spent > 20).mean(), 2))`, hint: 'You need no SciPy here. A comparison and a mean are enough.', done: '10%, not 40%. Use the bell curve when you know that it fits, or when you work with **averages** of many values. Why averages are special is the next big idea.', mistakes: [
      [/>=\s*20/, '"More than 20" does not include 20. Use `>`.', `import pandas as pd

visits = pd.read_csv("visits.csv")
spent = visits["spent"]
print(round((spent >= 20).mean(), 2))`],
      [/norm/, 'This still asks the bell curve. Count in the data: which rows are above 20, and what share is that?', `import pandas as pd
from scipy import stats

visits = pd.read_csv("visits.csv")
spent = visits["spent"]
print(round(stats.norm.cdf(20, spent.mean(), spent.std()), 2))`] ] }) ] },
] }
