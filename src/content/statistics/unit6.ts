import { chain } from '../chain.ts'
import { ask, check, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { trail } from './data.ts'

const st = `import pandas as pd
from scipy import stats

`
const line = `${st}visits = pd.read_csv("visits.csv")
line = stats.linregress(visits["rooms"], visits["minutes"])
`
const decide = `def decide(low, high, goal):
    if low >= goal:
        return "do it"
    if high < goal:
        return "do not do it"
    return "not clear yet"`

/** The model answer with a part swapped, as an example of a wrong program. */
const but = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [a, b]) => {
  if (!c.includes(a)) throw new Error(`The model answer has no ${a}`)
  return c.replace(a, () => b)
}, code)

const gifts = { 'gifts.csv': `box,euros
${[30, 2, 6, 2, 9, 8, 13, 15, 23, 7, 12, 11, 3, 6, 4, 4, 2, 2, 33, 39, 2, 9, 12, 18, 15, 10, 3, 14, 54, 1].map((n) => `wood,${n}\n`).join('')}${[4, 18, 18, 15, 21, 13, 35, 57, 3, 36, 15, 22, 4, 19, 26, 25, 35, 38, 17, 2, 5, 6, 72, 49, 34, 14, 71, 16, 2, 15].map((n) => `glass,${n}\n`).join('')}` }
const drill = { 'drill.csv': `hall,march,april
Space Hall,467,433
Water Lab,235,186
Dinosaur Walk,370,365
Mirror Maze,305,247
Clock Room,253,264
Garden,311,300
Workshop,326,294
Cinema,388,392
Bee House,430,400
Radio Room,185,180
` }
const getGifts = `import numpy as np
import pandas as pd

gifts = pd.read_csv("gifts.csv")
glass = gifts.loc[gifts["box"] == "glass", "euros"]
wood = gifts.loc[gifts["box"] == "wood", "euros"]
rng = np.random.default_rng(1)
`
const getDrill = `${st}drill = pd.read_csv("drill.csv")\n`

const constants = `import numpy as np
import pandas as pd
from scipy import stats

# The plan, written before the experiment
FILE = "trail.csv"
GOAL = 10        # smallest gain in minutes that is worth it
PLANNED = 93     # people per map: 16 * (24 / 10) ** 2
SEED = 1`
const readData = `def read_data(path, log):
    table = pd.read_csv(path)
    log.append(f"Rows in the file: {len(table)}")
    table["map"] = table["map"].str.strip().str.lower()
    once = table.drop_duplicates("id")
    log.append(f"Double rows removed: {len(table) - len(once)}")
    clean = once[once["minutes"].between(1, 480)]
    log.append(f"Rows without possible minutes: {len(once) - len(clean)}")
    return clean`
const fair = `def fair_split(new, old):
    p = stats.binomtest(len(new), len(new) + len(old)).pvalue
    return p >= 0.001`
const describe = `def describe(table):
    return table.groupby("map").agg(
        people=("minutes", "size"),
        mean=("minutes", "mean"),
        median=("minutes", "median"),
        std=("minutes", "std"),
    ).round(1)`
const gapInterval = `def gap_interval(new, old, rng, repeats=5000):
    a = rng.choice(new, size=(repeats, len(new))).mean(axis=1)
    b = rng.choice(old, size=(repeats, len(old))).mean(axis=1)
    low, high = np.quantile(a - b, [0.025, 0.975])
    return low, high`
const pValue = `def p_value(new, old, rng, repeats=5000):
    real = abs(new.mean() - old.mean())
    together = np.concatenate([new, old])
    count = 0
    for _ in range(repeats):
        mixed = rng.permutation(together)
        gap = mixed[:len(new)].mean() - mixed[len(new):].mean()
        count += abs(gap) >= real
    return (count + 1) / (repeats + 1)`
const shareGap = `def share_gap(new, old):
    a, b = new.mean(), old.mean()
    error = (a * (1 - a) / len(new) + b * (1 - b) / len(old)) ** 0.5
    return (a - b - 1.96 * error) * 100, (a - b + 1.96 * error) * 100`
const advise = `def advise(low, high, goal):
    if low >= goal:
        return "Use the new map. Even the low end is worth it."
    if high < goal:
        return f"Keep the old map. The gain is below {goal} minutes."
    return f"Not clear yet. The gain may be above or below {goal} minutes."`
const writeReport = `def write_report(table, log):
    rng = np.random.default_rng(SEED)
    new = table[table["map"] == "new"]
    old = table[table["map"] == "old"]
    gain = new["minutes"].mean() - old["minutes"].mean()
    low, high = gap_interval(new["minutes"], old["minutes"], rng)
    p = p_value(new["minutes"], old["minutes"], rng)
    lines = ["EXPERIMENT REPORT: story trail against old map", ""]
    lines += log
    lines.append(f"Planned per map: {PLANNED}")
    if not fair_split(new, old):
        lines.append("STOP: the groups are too unequal. Find out why.")
        return "\\n".join(lines)
    lines += ["", describe(table).to_string(), ""]
    lines.append(f"Gain: {gain:.1f} minutes, "
                 f"95% interval {low:.1f} to {high:.1f}")
    lines.append(f"p-value: {p:.4f}")
    low2, high2 = share_gap(new["gave"], old["gave"])
    lines.append(f"Second measure, people who gave money: "
                 f"{low2:.1f} to {high2:.1f} points")
    lines += ["", "ADVICE: " + advise(low, high, GOAL)]
    lines.append("Limits: one museum, one month, and longer is not "
                 "always happier.")
    return "\\n".join(lines)`
const main = `def main():
    log = []
    table = read_data(FILE, log)
    report = write_report(table, log)
    print(report)
    with open("report.txt", "w", encoding="utf-8") as file:
        file.write(report)
    print("Saved: report.txt")`

const file = (rows: string) => `with open("test.csv", "w") as file:\n    file.write("id,map,minutes,gave\\n${rows}")\nlog = []\nt = read_data("test.csv", log)\n`
/** Runs main() without its slow test, so the checks answer quickly. */
const mute = 'import io, contextlib\np_value = lambda *rest, **more: 0.5\nwith contextlib.redirect_stdout(io.StringIO()) as out:\n    main()\n'

export const unit6: Unit = { title: 'From question to answer', lessons: [
  { id: 'statistics-22', title: 'A line through the points', summary: 'Predict with care', steps: [
    read('From dots to a rule', 'The correlation told you that visitors who see more rooms stay longer. How much longer, for each room?\n\n`stats.linregress(x, y)` finds the straight line that fits best. It gives two numbers. The **slope**: how much y grows when x grows by 1. The **intercept**: the value of the line at x = 0.\n\nBe careful with that second number. Nobody saw 0 rooms, so it is only the start of the line, not a real visit.', `${line}print("slope:    ", round(line.slope, 1), "minutes per room")
print("intercept:", round(line.intercept, 1), "minutes")`),
    write('Write `predict(rooms)`: the intercept plus the slope times the number of rooms. The last lines print the predicted minutes for 5 and for 10 rooms.', { start: `${line}
def predict(rooms):
    

for rooms in [5, 10]:
    print(rooms, round(predict(rooms), 1))`, solution: `${line}
def predict(rooms):
    return line.intercept + line.slope * rooms

for rooms in [5, 10]:
    print(rooms, round(predict(rooms), 1))`, hint: 'Start at `line.intercept`, and add `line.slope` once for each room.', done: 'This is the average for visitors with so many rooms, not a promise for one person.', probe: { code: 'print(round(predict(7), 2), round(predict(3), 2))', why: 'We tried 7 and 3 rooms, which should give 81.88 and 56.48. Use the parameter `rooms`.' }, mistakes: [
      [/slope\s*\+\s*line\.intercept\s*\*|intercept\s*\*\s*rooms/, 'The two are swapped. The **slope** is multiplied by the rooms.', `${line}
def predict(rooms):
    return line.slope + line.intercept * rooms

for rooms in [5, 10]:
    print(rooms, round(predict(rooms), 1))`],
      [/^(?![\s\S]*def predict[\s\S]*intercept)/, 'The line does not start at 0. Add `line.intercept`.', `${line}
def predict(rooms):
    return line.slope * rooms

for rooms in [5, 10]:
    print(rooms, round(predict(rooms), 1))`] ] }),
    read('What is left over', 'No visitor lies exactly on the line. The real value minus the predicted one is called the **residual**.\n\nThe best line is the one where the sum of the **squared** residuals is as small as possible. So one far point pulls the line strongly, as it pulls the mean.\n\nThe residuals add up to 0. Look at their spread instead: it tells how far off a prediction usually is.', `${line}visits["line"] = line.intercept + line.slope * visits["rooms"]
visits["residual"] = visits["minutes"] - visits["line"]
print(visits[["rooms", "minutes", "line", "residual"]].head(4).round(1))
print("usual error:", round(visits["residual"].std()), "minutes")`),
    write('Which visitor fits the line worst? Print the `id` of the visitor with the largest distance from the line, up or down, and the residual rounded to 1 decimal, in one line.', { start: `${line}visits["residual"] = (visits["minutes"] - line.intercept
                      - line.slope * visits["rooms"])
`, solution: `${line}visits["residual"] = (visits["minutes"] - line.intercept
                      - line.slope * visits["rooms"])
worst = visits.loc[visits["residual"].abs().idxmax()]
print(worst["id"], round(worst["residual"], 1))`, hint: 'Take away the signs with `.abs()`. Then `.idxmax()` gives the row label of the largest one.', done: 'This visitor saw 10 rooms in only 59 minutes, about 42 less than the line says. Look at such points, but do not delete them because they do not fit.', mistakes: [
      [/^(?![\s\S]*abs\()/, 'The largest residual is only the largest distance **upwards**. Use `.abs()`, so both directions count.', `${line}visits["residual"] = (visits["minutes"] - line.intercept
                      - line.slope * visits["rooms"])
worst = visits.loc[visits["residual"].idxmax()]
print(worst["id"], round(worst["residual"], 1))`],
      [/abs\(\)\.max\(\)/, 'The task asks for the residual with its sign, and for the `id`. `.abs().idxmax()` gives you the label of the row, and `loc` the whole row.', `${line}visits["residual"] = (visits["minutes"] - line.intercept
                      - line.slope * visits["rooms"])
print(round(visits["residual"].abs().max(), 1))`] ] }),
    read('How good, and how sure?', '**r squared** is the correlation times itself. It says how much of the variance in y goes along with the line: here 0.5, so half. The other half has other reasons.\n\nThe slope comes from only 40 visitors, so it has a standard error too. With 40 points, 2.02 errors to each side make the 95% interval.\n\nSo one more room goes with 4 to 8 more minutes.', `${line}print("r squared:", round(line.rvalue ** 2, 2))
low = line.slope - 2.02 * line.stderr
high = line.slope + 2.02 * line.stderr
print("slope from", round(low, 1), "to", round(high, 1))`),
    fix('Bao wants to know how long a visitor stays in a museum with 40 rooms. His program says 291 minutes. But our visitors saw between 2 and 12 rooms, and nobody knows if the line goes on after that.\n\nLet `predict` return `None` when `rooms` lies outside this range. 2 and 12 themselves are fine.', { start: `${line}
def predict(rooms):
    return round(line.intercept + line.slope * rooms)

print(predict(8), predict(40), predict(12))`, solution: `${line}
def predict(rooms):
    if rooms < visits["rooms"].min() or rooms > visits["rooms"].max():
        return None
    return round(line.intercept + line.slope * rooms)

print(predict(8), predict(40), predict(12))`, hint: 'An `if` before the calculation. `visits["rooms"].min()` and `.max()` give the ends of the range.', done: 'People get tired and hungry, and after some hours the museum closes. A line knows nothing about that. Predict only where you have data.', probe: { code: 'print(predict(1), predict(2), predict(12), predict(13))', why: 'We tried 1, 2, 12 and 13 rooms. 1 and 13 should give `None`, and 2 and 12 a number.' }, mistakes: [
      [/min\(\)\s*<\s*rooms\s*<\s*|<=\s*visits\["rooms"\]\.min|>=\s*visits\["rooms"\]\.max|<=\s*2\b|>=\s*12\b/, 'The ends belong to the range, because some visitors saw exactly 2 or 12 rooms.', `${line}
def predict(rooms):
    if rooms <= visits["rooms"].min() or rooms >= visits["rooms"].max():
        return None
    return round(line.intercept + line.slope * rooms)

print(predict(8), predict(40), predict(12))`],
      [/return\s+0\b/, 'A 0 looks like a real prediction. `None` says honestly: we do not know.', `${line}
def predict(rooms):
    if rooms > 12 or rooms < 2:
        return 0
    return round(line.intercept + line.slope * rooms)

print(predict(8), predict(40), predict(12))`] ] }),
    ask('The slope is 6.3 minutes per room. Ilse says: "So let us send everybody through three more rooms, and they will stay 19 minutes longer." What do you answer?', [
      ['Maybe not. People who love museums may do both, see more rooms and stay longer', 'Right. The line describes who does what. It does not tell what happens when **you** change something. For that, let a coin decide who gets the longer route.'],
      ['Yes, that is what a slope means: 3 times 6.3 is 19', 'A slope compares different visitors. It says nothing about the same visitor with more rooms.'],
      ['No, because r squared is only 0.5, and that is too low', 'Even with 0.99, the line would not show a cause.'] ]),
    says('The minutes in the queue for 10 to 60 people per hour were 1, 2, 4, 7, 12 and 19. r squared of the line is 0.91. Here are the signs of the residuals. What do they tell you?', `from scipy import stats
people = [10, 20, 30, 40, 50, 60]
queue = [1, 2, 4, 7, 12, 19]
line = stats.linregress(people, queue)
signs = []
for x, y in zip(people, queue):
    left = y - line.intercept - line.slope * x
    signs.append("+" if left > 0 else "-")
print(" ".join(signs))`, [
      ['+ - - - - +', 'Right. Too low in the middle and too high at both ends: the points follow a **curve**. Residuals without a pattern are a good sign, and this is a clear pattern. A high r squared does not show that a line is the right shape.'],
      ['+ + + - - -', 'Then the points would fall away from the line on one side. The best line always balances the two sides.'],
      ['+ + + + + +', 'The residuals of the best line add up to 0, so they can never all be positive.'] ]) ] },

  { id: 'statistics-23', title: 'From plan to decision', summary: 'A fair experiment, step by step', steps: [
    read('First the plan', 'An experiment that compares two versions is often called an **A/B test**. The most important part happens before the first visitor comes. Write down:\n\n**What** is compared, and **who** takes part.\n\n**One** main measure.\n\nThe smallest difference that is **worth it**.\n\nHow many people, and **when you stop**.\n\nIf the plan is written first, nobody can choose the nicest result afterwards, not even you.', `import math

plan = {"question": "Do visitors with the story trail stay longer?",
        "main measure": "minutes", "worth it from": 10, "usual std": 24}
people = math.ceil(16 * (plan["usual std"] / plan["worth it from"]) ** 2)
print("people per map:", people)`),
    write('Chance must decide who gets which map. A list with equally many of both, in random order, does it well.\n\nWrite `deal(people, seed)`, which returns an array with `people` times `"new"` and `people` times `"old"`, shuffled by a generator with this seed. The last lines check the numbers.', { start: `import numpy as np

def deal(people, seed):
    rng = np.random.default_rng(seed)
    

maps = deal(93, 1)
print(len(maps), (maps == "new").sum())
print("mixed:", len(set(maps[:20])) == 2)`, solution: `import numpy as np

def deal(people, seed):
    rng = np.random.default_rng(seed)
    return rng.permutation(["new", "old"] * people)

maps = deal(93, 1)
print(len(maps), (maps == "new").sum())
print("mixed:", len(set(maps[:20])) == 2)`, hint: '`["new", "old"] * 3` repeats a list three times. You know `rng.permutation` from the test.', done: 'With this list, 93 people get each map, and neither they nor the staff choose. "New map in the morning, old map in the afternoon" would mix up the map with the time of day.', probe: { code: 'a, b, c = deal(50, 1), deal(50, 1), deal(50, 2)\nprint(len(a), (a == "old").sum(), (a == b).all(), (a == c).all())\nswitches = (a[1:] != a[:-1]).sum()\nprint(20 < switches < 80)', why: 'We dealt 50 of each map. There should be 50 "old", the same seed should give the same order, another seed another one, and the maps should be really mixed.' }, mistakes: [
      [/rng\.(choice|integers|random)\(/, 'Then each person gets a coin toss of their own, and the two groups are hardly ever equal. Shuffle a list that already holds the right numbers.', `import numpy as np

def deal(people, seed):
    rng = np.random.default_rng(seed)
    return rng.choice(["new", "old"], size=2 * people)

maps = deal(93, 1)
print(len(maps), (maps == "new").sum())
print("mixed:", len(set(maps[:20])) == 2)`],
      [/^(?![\s\S]*(permut|shuffle))/, 'This order is not random. Shuffle the list with `rng.permutation(...)`.', `import numpy as np

def deal(people, seed):
    rng = np.random.default_rng(seed)
    return np.array(["new"] * people + ["old"] * people)

maps = deal(93, 1)
print(len(maps), (maps == "new").sum())
print("mixed:", len(set(maps[:20])) == 2)`] ] }),
    ask('Whole families walk together. If a family gets the new map, all five members do. They also leave at the same time. How do you count them?', [
      ['As one: the family gets one map, so the family is the unit', 'Right. Five people who walk together give nearly the same number five times. Counted as five, the data looks more certain than it is, and p-values come out too small. Use one value per family.'],
      ['As five, because more data is better', 'Our tests assume that the values are **independent**. These five are copies of one visit, not five visits.'],
      ['Leave all families out', 'Then your result says nothing about families, and they are a large part of the visitors.'] ]),
    read('Did the coin do its job?', 'When the data is in, look at the group sizes first. A coin for 1,860 visitors should give about 930 of each. But we got 1,010 with the old map and only 850 with the new one.\n\n`stats.binomtest(850, 1860)` tests if a fair coin does that. The p-value is about 0.0002. So people have probably gone **missing**. Maybe the new map was so confusing that some gave it back.\n\nThen do not read the result. Find the reason first.', `from scipy import stats

print(round(stats.binomtest(850, 1860).pvalue, 4))
print(round(stats.binomtest(910, 1860).pvalue, 4))`),
    write('Write `fair_split(new, old)` for two group sizes. It returns True when the p-value of `stats.binomtest` is at least 0.001.\n\nThis limit is stricter than 0.05, because the check runs in every experiment, and should cry only when something is really wrong.', { start: `from scipy import stats

def fair_split(new, old):
    

for new, old in [(94, 94), (900, 960), (380, 500)]:
    print(new, old, fair_split(new, old))`, solution: `from scipy import stats

def fair_split(new, old):
    return bool(stats.binomtest(new, new + old).pvalue >= 0.001)

for new, old in [(94, 94), (900, 960), (380, 500)]:
    print(new, old, fair_split(new, old))`, hint: 'The first value is the count for one group, the second one is the number of **all** people.', done: '900 against 960 is normal luck. 380 against 500 is not, and that experiment has a problem.', probe: { code: 'print(fair_split(50, 60), fair_split(1000, 1200), fair_split(1200, 1000))', why: 'We tried other sizes. 50 against 60 is fine. 1000 against 1200 is not, in both orders.' }, mistakes: [
      [/binomtest\(\s*new\s*,\s*old\s*\)/, 'The second value must be the number of all people, `new + old`.', `from scipy import stats

def fair_split(new, old):
    return stats.binomtest(new, old).pvalue >= 0.001

for new, old in [(94, 94), (900, 960), (380, 500)]:
    print(new, old, fair_split(new, old))`],
      [/pvalue\s*<=?\s*0?\.001/, 'A tiny p-value means that the split is **not** fair. Turn the comparison around.', `from scipy import stats

def fair_split(new, old):
    return stats.binomtest(new, new + old).pvalue < 0.001

for new, old in [(94, 94), (900, 960), (380, 500)]:
    print(new, old, fair_split(new, old))`] ] }),
    write('Now the decision. Compare the **whole interval** with the smallest gain that is worth it, the `goal`.\n\nWrite `decide(low, high, goal)`. It returns `do it` when the whole interval is at or above the goal, `do not do it` when the whole interval is below it, and otherwise `not clear yet`.', { start: `def decide(low, high, goal):
    

for low, high in [(12, 25), (-3, 6), (4, 17)]:
    print(low, high, decide(low, high, 10))`, solution: `${decide}

for low, high in [(12, 25), (-3, 6), (4, 17)]:
    print(low, high, decide(low, high, 10))`, hint: 'The whole interval is above the goal when its lower end is. It is below the goal when its upper end is.', done: 'The third case is interesting: the interval is above 0, so the data speak for a gain. But it may be too small to pay for the new map.', probe: { code: 'print(decide(10, 20, 10), decide(1, 3, 2), decide(1, 1.9, 2), decide(1, 2, 2))', why: 'We tried other values. A lower end exactly at the goal is enough for `do it`, and an upper end exactly at the goal is `not clear yet`.' }, mistakes: [
      [/low\s*>=?\s*0/, 'Above 0 is not enough. The gain must be at least `goal`.', `def decide(low, high, goal):
    if low > 0:
        return "do it"
    if high < goal:
        return "do not do it"
    return "not clear yet"

for low, high in [(12, 25), (-3, 6), (4, 17)]:
    print(low, high, decide(low, high, 10))`],
      [/high\s*>=?\s*goal/, 'If only the upper end reaches the goal, the real gain may be much smaller. For `do it`, ask for the **lower** end.', `def decide(low, high, goal):
    if high >= goal:
        return "do it"
    return "do not do it"

for low, high in [(12, 25), (-3, 6), (4, 17)]:
    print(low, high, decide(low, high, 10))`] ] }),
    fix('Bao wrote this sentence for the report: "The new map is 98% certain to work." The p-value was 0.02, and that is not what it means.\n\nChange the last line, so it prints the gain and its interval:\n\n`Gain: 9.5 minutes, 95% interval 1.6 to 17.4 (p = 0.02)`', { start: `gain, low, high, p = 9.5, 1.6, 17.4, 0.02
print(f"The new map is {(1 - p) * 100:.0f}% certain to work.")`, solution: `gain, low, high, p = 9.5, 1.6, 17.4, 0.02
print(f"Gain: {gain} minutes, 95% interval {low} to {high} (p = {p})")`, hint: 'An f-string with the four names in curly brackets.', done: 'How large, how exact, and how surprising without an effect: all three in one line. A reader can now judge for themselves.', must: [{ has: /^(?![\s\S]*1\s*-\s*p)/, why: 'The sentence is right. Now take the calculation `1 - p` out of the program.' }], mistakes: [
      [/certain|sure/, '"98% certain" is not what the p-value says. It tells how often luck alone would give such a gain. Leave out the word, and write the gain with its interval.', `gain, low, high, p = 9.5, 1.6, 17.4, 0.02
print(f"Gain: {gain} minutes, {(1 - p) * 100:.0f}% certain")`] ] }),
    ask('What belongs in an honest report, even when nobody asks for it?', [
      ['What you planned, how many people were left out and why, and everything else you tested', 'Right. The reader needs these facts to know how much to trust the result. Hiding them is the most common way to mislead, often without wanting to.'],
      ['Only the results that are significant, to keep the report short', 'Then the reader cannot know that twenty other tests found nothing.'],
      ['Many decimals, so the reader sees how exactly you worked', 'A gain of 9.4837 minutes with an interval from 2 to 17 has no use for four decimals. They pretend to know more than you do.'] ]) ] },

  { id: 'statistics-project', title: 'A week with Ilse', summary: 'Six real questions, little help', project: true, steps: [
    read('Your desk, your choice', 'Six questions are waiting on your desk. Nobody tells you which method fits. For each one, ask yourself:\n\nWhat kind of number is it, an amount or a yes or no?\n\nTwo groups, or the same ones twice?\n\nHow many values, and how skewed are they?\n\nHow many other things were tested?'),
    write('Two gift boxes were tried, one of glass and one of wood. A coin decided which box stood at the door. `glass` and `wood` hold the euros of each gift, and they are very skewed. So Ilse asks for the **medians**.\n\nPrint the difference of the medians, glass minus wood. In the next line, print both ends of its 95% bootstrap interval. Make 5,000 samples from each box with the given `rng`, glass first.', { files: gifts, start: getGifts, solution: `${getGifts}a = np.median(rng.choice(glass, size=(5000, len(glass))), axis=1)
b = np.median(rng.choice(wood, size=(5000, len(wood))), axis=1)
low, high = np.quantile(a - b, [0.025, 0.975])
print(glass.median() - wood.median())
print(low, high)`, hint: 'One median per row for each box, then the 5,000 differences, then two quantiles.', done: 'The middle gift is 9 euros larger with the glass box, with an interval from 3.5 to 18. No formula was needed.', mistakes: [
      [/\.mean\(\s*axis|\.mean\(\)/, 'Ilse asked for medians. Use `np.median(..., axis=1)` for the samples.', `${getGifts}a = rng.choice(glass, size=(5000, len(glass))).mean(axis=1)
b = rng.choice(wood, size=(5000, len(wood))).mean(axis=1)
low, high = np.quantile(a - b, [0.025, 0.975])
print(glass.median() - wood.median())
print(low, high)`],
      [/wood\.median\(\)\s*-|b\s*-\s*a\b/, 'This is wood minus glass. The question is about glass minus wood.', `${getGifts}a = np.median(rng.choice(glass, size=(5000, len(glass))), axis=1)
b = np.median(rng.choice(wood, size=(5000, len(wood))), axis=1)
low, high = np.quantile(b - a, [0.025, 0.975])
print(wood.median() - glass.median())
print(low, high)`],
      [/0?\.05\s*,\s*0?\.95/, 'For the middle 95%, cut off 2.5% at each end: 0.025 and 0.975.', `${getGifts}a = np.median(rng.choice(glass, size=(5000, len(glass))), axis=1)
b = np.median(rng.choice(wood, size=(5000, len(wood))), axis=1)
low, high = np.quantile(a - b, [0.05, 0.95])
print(glass.median() - wood.median())
print(low, high)`] ] }),
    write('Henrik measures how many seconds it takes to empty each hall. `drill.csv` has the times of the same ten halls in March, and in April with new signs.\n\nPrint three lines: the mean change, April minus March, rounded to 1 decimal. The p-value of the test that fits, rounded to 3 decimals. The 95% interval of the change, rounded to 1 decimal.', { files: drill, start: getDrill, solution: `${getDrill}result = stats.ttest_rel(drill["april"], drill["march"])
between = result.confidence_interval()
print(round((drill["april"] - drill["march"]).mean(), 1))
print(round(result.pvalue, 3))
print(round(between.low, 1), round(between.high, 1))`, hint: 'The same halls are there twice. Which test compares each one with itself?', done: 'About 21 seconds faster, with a 95% interval from 4 to 37. But it was their second drill, so a part of the gain may be practice. A few halls that keep the old signs would show how much.', mistakes: [
      [/ttest_ind/, 'The halls are the same in both months, so each one can be compared with itself. Which test does that?', `${getDrill}result = stats.ttest_ind(drill["april"], drill["march"], equal_var=False)
between = result.confidence_interval()
print(round((drill["april"] - drill["march"]).mean(), 1))
print(round(result.pvalue, 3))
print(round(between.low, 1), round(between.high, 1))`],
      [/ttest_rel\(\s*drill\["march"\]/, 'This is March minus April. Ilse wants April minus March, so that a minus means "faster".', `${getDrill}result = stats.ttest_rel(drill["march"], drill["april"])
between = result.confidence_interval()
print(round((drill["march"] - drill["april"]).mean(), 1))
print(round(result.pvalue, 3))
print(round(between.low, 1), round(between.high, 1))`] ] }),
    write('A gas sensor stands in the Water Lab. There is a real leak on 1 of 1,000 days. On such a day, the sensor rings with a probability of 0.98. On a normal day, it rings by mistake with a probability of 0.02.\n\nIt rings. Print how probable a real leak is, in percent, rounded to 1 decimal.', { start: `leak = 1 / 1000
hit = 0.98
mistake = 0.02
`, solution: `leak = 1 / 1000
hit = 0.98
mistake = 0.02
real = leak * hit
false = (1 - leak) * mistake
print(round(real / (real + false) * 100, 1))`, hint: 'Think of 1,000 days, or better of 100,000. On how many does it ring, and on how many of those is there a leak?', done: 'Under 5%, although the sensor is "98% right". Leaks are rare, so most alarms are false. Everybody still leaves the room: a false alarm costs ten minutes, and a missed leak could cost lives.', mistakes: [
      [/^(?![\s\S]*1\s*-\s*leak)/, 'False alarms come from the normal days, and their share is `1 - leak`.', `leak = 1 / 1000
hit = 0.98
mistake = 0.02
print(round(hit / (hit + mistake) * 100, 1))`],
      [/^(?![\s\S]*\*\s*100|[\s\S]*100\s*\*)/, 'The result should be in percent, so multiply by 100.', `leak = 1 / 1000
hit = 0.98
mistake = 0.02
real = leak * hit
print(round(real / (real + (1 - leak) * mistake), 1))`] ] }),
    write('Two texts for the newsletter were tested. With text A, 132 of 1,200 people bought a ticket online. With text B, it was 174 of 1,200.\n\nPrint the difference, B minus A, in percentage points, rounded to 1 decimal. In the next line, print the 95% interval in points, both ends rounded to 1 decimal. Use 1.96, and each group\'s own share.', { start: `buyers = {"A": 132, "B": 174}
people = 1200
`, solution: `buyers = {"A": 132, "B": 174}
people = 1200
a, b = buyers["A"] / people, buyers["B"] / people
error = (a * (1 - a) / people + b * (1 - b) / people) ** 0.5
print(round((b - a) * 100, 1))
print(round((b - a - 1.96 * error) * 100, 1),
      round((b - a + 1.96 * error) * 100, 1))`, hint: 'The error of the difference is the root of the sum of both `share * (1 - share) / people`.', done: '3.5 points more, from 0.8 to 6.2. In a message to Ilse you could write: "For 1,000 newsletters, text B brings about 35 more buyers, and it could be 8 or 62."', mistakes: [
      [/print\(round\(\(?\s*a\s*-\s*b/, 'That is A minus B. The task asks for B minus A.', `buyers = {"A": 132, "B": 174}
people = 1200
a, b = buyers["A"] / people, buyers["B"] / people
error = (a * (1 - a) / people + b * (1 - b) / people) ** 0.5
print(round((a - b) * 100, 1))
print(round((a - b - 1.96 * error) * 100, 1),
      round((a - b + 1.96 * error) * 100, 1))`],
      [/^(?![\s\S]*1\.96)/, 'One error to each side is only about 68%. Use 1.96 of them.', `buyers = {"A": 132, "B": 174}
people = 1200
a, b = buyers["A"] / people, buyers["B"] / people
error = (a * (1 - a) / people + b * (1 - b) / people) ** 0.5
print(round((b - a) * 100, 1))
print(round((b - a - error) * 100, 1), round((b - a + error) * 100, 1))`] ] }),
    fix('Bao compares the museum shop on two floors. He says the upper floor sells more **per visitor**, because the mean of its two shares is higher.\n\nBut he took the mean of shares from groups of very different size. Work out the share for each floor from all its `buyers` and all its `visitors`, rounded to 2 decimals.', { start: `import pandas as pd

shop = pd.DataFrame({
    "floor": ["ground", "ground", "upper", "upper"],
    "day": ["weekday", "weekend", "weekday", "weekend"],
    "visitors": [100, 900, 800, 100],
    "buyers": [20, 360, 176, 42],
})
shop["share"] = shop["buyers"] / shop["visitors"]
print(shop.groupby("floor")["share"].mean().round(2).to_string())`, solution: `import pandas as pd

shop = pd.DataFrame({
    "floor": ["ground", "ground", "upper", "upper"],
    "day": ["weekday", "weekend", "weekday", "weekend"],
    "visitors": [100, 900, 800, 100],
    "buyers": [20, 360, 176, 42],
})
total = shop.groupby("floor")[["visitors", "buyers"]].sum()
print((total["buyers"] / total["visitors"]).round(2).to_string())`, hint: 'First the sums per floor, then the division.', done: 'Now the ground floor is far ahead, 0.38 against 0.24. And yet on weekdays **and** at weekends, the upper floor has the higher share. That is Simpson\'s paradox: the ground floor gets most of its visitors at weekends, when everybody buys more. Tell Ilse to compare the same kind of day.', mistakes: [
      [/\["share"\]\.(sum|median|max)/, 'Shares of groups with different sizes cannot be joined like this. Go back to `buyers` and `visitors`, and add those up.', `import pandas as pd

shop = pd.DataFrame({
    "floor": ["ground", "ground", "upper", "upper"],
    "day": ["weekday", "weekend", "weekday", "weekend"],
    "visitors": [100, 900, 800, 100],
    "buyers": [20, 360, 176, 42],
})
shop["share"] = shop["buyers"] / shop["visitors"]
print(shop.groupby("floor")["share"].sum().round(2).to_string())`],
      [/total\["visitors"\]\s*\/\s*total\["buyers"\]/, 'The fraction is upside down. The share is buyers divided by visitors.', `import pandas as pd

shop = pd.DataFrame({
    "floor": ["ground", "ground", "upper", "upper"],
    "day": ["weekday", "weekend", "weekday", "weekend"],
    "visitors": [100, 900, 800, 100],
    "buyers": [20, 360, 176, 42],
})
total = shop.groupby("floor")[["visitors", "buyers"]].sum()
print((total["visitors"] / total["buyers"]).round(2).to_string())`] ] }),
    ask('A company sells a scent for museum halls. Its flyer: "In a study with 15 people per group, we measured 12 things. Visitors gave 40% more money (p = 0.03)." What do you tell Ilse?', [
      ['Do not buy yet. With 12 measures, one p of 0.03 is no surprise, and the 40% is probably too high', 'Right. The corrected limit would be 0.05 / 12, about 0.004. Small studies that find something also tend to show too large an effect. Offer the company a planned test with one measure and enough people.'],
      ['Buy it. 0.03 is below 0.05, so there is only a 3% chance that the scent does nothing', 'The p-value starts by assuming that the scent does nothing. It cannot tell how probable that is. And it was the best of 12.'],
      ['It is proven that the scent does nothing', 'The study is too weak to show anything, in either direction. You do not know.'] ]) ] },

  { id: 'statistics-build', title: 'Build an experiment report', summary: 'From a raw file to an honest answer', project: true, built: 'experiment report', file: 'my_experiment_report.py', proof: { inputs: [], has: 'Saved: report.txt' }, ending: '# Start the program\nif __name__ == "__main__":\n    main()', steps: chain('', [
    read('The story trail', 'Folasade drew a new map: a **story trail** that leads through the museum like an adventure. For a month, a shuffled list decided who got which map.\n\nThe question: do visitors stay longer, and is it enough to print 50,000 new maps? The plan says that at least 10 more minutes are worth it.\n\nYou write a program that answers it from start to end. Here is how the file begins. `gave` is 1 when somebody gave money.', 'with open("trail.csv", encoding="utf-8") as file:\n    for line in file.readlines()[:6]:\n        print(line.strip())', { files: trail }),
    { t: 'build', files: trail, given: constants, q: 'The plan stands at the top of the program. Now write `read_data(path, log)`. It returns the clean table, and appends three lines to the list `log`:\n\n`Rows in the file: 193`\n\n`Double rows removed: 2`\n\n`Rows without possible minutes: 3`\n\nClean the column `map`: no spaces at the ends, only small letters. Keep the first row of each `id`. Then keep only rows with 1 to 480 minutes.', start: 'def read_data(path, log):\n    table = pd.read_csv(path)\n    log.append(f"Rows in the file: {len(table)}")\n    ', solution: readData, demo: 'log = []\ntable = read_data(FILE, log)\nprint(log)\nprint(table["map"].value_counts().to_string())', hint: '`.str.strip().str.lower()`, then `drop_duplicates("id")`, then a mask with `between(1, 480)`. A missing value is never between two numbers.', done: '188 people are left, 94 with each map. And the log says what happened to the others.', checks: [
      check('The names of the maps are clean', '" New" and "OLD " should become `new` and `old`. Use `.str.strip()` and `.str.lower()`.', `${file('1, New,50,0\\n2,OLD ,60,1\\n3,new,70,0\\n')}print(sorted(t["map"].unique()))`, but(readData, ['.str.strip()', ''])),
      check('Each person is there once', 'Our test file has person 1 twice. Keep the first row of each `id` with `drop_duplicates("id")`.', `${file('1,new,50,0\\n1,new,55,0\\n2,old,60,1\\n')}print(t["minutes"].astype(int).tolist())`, but(readData, ['table.drop_duplicates("id")', 'table'])),
      check('Impossible and missing minutes are out', 'Only 1 to 480 may stay. 0, 999 and an empty field go, and 1 and 480 are fine.', `${file('1,new,0,0\\n2,old,1,1\\n3,new,480,0\\n4,old,999,0\\n5,new,,1\\n')}print(sorted(t["id"].astype(int).tolist()))`, but(readData, ['.between(1, 480)', '.between(0, 480)'])),
      check('The log tells the whole story', 'We looked at the log for a file with 5 rows, 1 double row and 2 bad values. Append exactly the three lines from the task, and count the double rows first.', `${file('1,new,50,0\\n1,new,55,0\\n2,old,999,1\\n3,old,,1\\n4,old,60,1\\n')}print(log)`, but(readData, ['{len(once) - len(clean)}', '{len(table) - len(clean)}'])) ] },
    { t: 'build', files: trail, q: 'Before you look at any result, check the split. Write `fair_split(new, old)`. The two parameters are the groups, for example two columns.\n\nReturn True when a fair coin could have made these sizes: the p-value of `stats.binomtest` is at least 0.001.', start: 'def fair_split(new, old):\n    ', solution: fair, demo: 'print(fair_split(range(94), range(94)))\nprint(fair_split(range(380), range(500)))', hint: 'You have written this before with two numbers. Now use `len(new)` and `len(old)`.', done: 'If people disappear from only one group, no test in the world can repair the result.', checks: [
      check('Equal groups are fine', 'Groups of 94 and 94, or of 50 and 60, are normal. The test needs the size of one group and the number of all people.', 'print(bool(fair_split(range(94), range(94))), bool(fair_split(range(50), range(60))))', but(fair, ['len(new) + len(old)', '2 * len(new) + len(old)'], ['>= 0.001', '>= 0.05'])),
      check('Very unequal groups are not', '380 against 500 is not what a fair coin does, and neither is 500 against 380.', 'print(bool(fair_split(range(380), range(500))), bool(fair_split(range(500), range(380))))', but(fair, ['p >= 0.001', 'True'])),
      check('A little luck is allowed', '950 against 1,050 has a p-value of 0.027. That happens by luck, so the limit here is 0.001 and not 0.05.', 'print(bool(fair_split(range(950), range(1050))))', but(fair, ['0.001', '0.05'])) ] },
    { t: 'build', files: trail, q: 'Now describe the data. Write `describe(table)`. It returns a table with one row per `map` and the columns `people`, `mean`, `median` and `std` of the minutes, all rounded to 1 decimal.', start: 'def describe(table):\n    ', solution: describe, demo: 'print(describe(read_data(FILE, [])))', hint: '`groupby("map").agg(...)` with four lines such as `mean=("minutes", "mean")`, then `.round(1)`.', done: 'Mean and median tell the same story, so the gain does not come from a few strange visitors. The spread is about 24 in both groups, as the plan expected.', checks: [
      check('One row per map, with the right columns', 'The columns should be `people`, `mean`, `median` and `std`, in this order, and the maps the row labels.', 't = pd.DataFrame({"map": ["new", "old", "new"], "minutes": [50, 60, 71], "gave": [0, 1, 1]})\nr = describe(t)\nprint(r.columns.tolist(), r.index.tolist(), r["people"].tolist())', but(describe, ['median=("minutes", "median"),\n        ', ''])),
      check('The numbers are right and rounded', 'For the minutes 10, 20 and 40, the mean should be 23.3, the median 20 and the std 15.3.', 't = pd.DataFrame({"map": ["new"] * 3 + ["old"] * 2, "minutes": [10, 20, 40, 5, 6], "gave": 0})\nr = describe(t)\nprint([float(r.loc["new", c]) for c in ["mean", "median", "std"]])', but(describe, ['.round(1)', ''])) ] },
    { t: 'build', files: trail, q: 'How large is the gain, and how exact do we know it? Write `gap_interval(new, old, rng, repeats=5000)`. It returns the lower and the upper end of the 95% bootstrap interval for the mean of `new` minus the mean of `old`.\n\nDraw from each group on its own, and as many as the group has.', start: 'def gap_interval(new, old, rng, repeats=5000):\n    ', solution: gapInterval, demo: 'table = read_data(FILE, [])\nnew = table.loc[table["map"] == "new", "minutes"]\nold = table.loc[table["map"] == "old", "minutes"]\nlow, high = gap_interval(new, old, np.random.default_rng(1))\nprint(round(low, 1), "to", round(high, 1))', hint: '`rng.choice(new, size=(repeats, len(new))).mean(axis=1)` for one group, the same for the other, then `np.quantile` of the differences.', done: 'The trail adds minutes, with an interval from about 12 to 25. The plan asked for 10.', checks: [
      check('It is new minus old', 'We gave it a new group with only 30s and an old group with only 10s. Both ends should be 20.', 'low, high = gap_interval(pd.Series([30, 30, 30]), pd.Series([10, 10]), np.random.default_rng(1), 200)\nprint(float(low), float(high))', but(gapInterval, ['a - b', 'b - a'])),
      check('The width is right', 'We tried two groups of 100 people. The interval should reach about 8 to each side of the real difference. Draw `len(new)` and `len(old)` values with replacement, and use the quantiles 0.025 and 0.975.', 'x = pd.Series([20, 40, 60, 80, 100] * 20)\nlow, high = gap_interval(x + 5, x, np.random.default_rng(1), 4000)\nprint(bool(-3.8 < low < -1.9), bool(11.9 < high < 13.8))', but(gapInterval, ['[0.025, 0.975]', '[0.1, 0.9]'])),
      check('Each group has its own size', 'We gave it 100 new and 10 old values. The interval must be much wider than with 100 and 100, because of the small group.', 'x, y = pd.Series([20, 40, 60, 80, 100] * 20), pd.Series([20, 40, 60, 80, 100] * 2)\nlow, high = gap_interval(x, y, np.random.default_rng(1), 4000)\nprint(bool(16 < high < 21), bool(-21 < low < -16))', but(gapInterval, ['size=(repeats, len(old))', 'size=(repeats, len(new))'])) ] },
    { t: 'build', files: trail, q: 'Could luck alone make such a gain? Write `p_value(new, old, rng, repeats=5000)`: the permutation test for the difference of the means, on both sides, with the extra 1 on top and at the bottom.', start: 'def p_value(new, old, rng, repeats=5000):\n    real = abs(new.mean() - old.mean())\n    together = np.concatenate([new, old])\n    ', solution: pValue, demo: 'table = read_data(FILE, [])\nnew = table.loc[table["map"] == "new", "minutes"]\nold = table.loc[table["map"] == "old", "minutes"]\nprint(round(p_value(new, old, np.random.default_rng(1)), 4))', hint: 'Shuffle `together`, cut it at `len(new)`, and count how often the distance of the two means is at least `real`.', done: 'None of the 5,000 shuffles reached the real gain. So we report 0.0002, the smallest value that this test can give, and never 0.', checks: [
      check('It looks at both sides', 'We compared the groups in both orders. A new map that is worse must be as surprising as one that is better, so both p-values should be nearly equal. Use `abs`.', 'x = pd.Series([1, 2, 3, 4, 5, 6, 7, 8])\na = p_value(x + 2, x, np.random.default_rng(1), 3000)\nb = p_value(x, x + 2, np.random.default_rng(1), 3000)\nprint(bool(0.1 < a < 0.22), bool(0.1 < b < 0.22))', but(pValue, ['abs(gap) >= real', 'gap >= real'])),
      check('Equal groups give a large p-value', 'We compared a group with itself. Every shuffle is at least as far from 0 as that, so the result should be 1.', 'x = pd.Series([1, 2, 3, 4, 5, 6])\nprint(float(p_value(x, x, np.random.default_rng(1), 300)))', but(pValue, ['>= real', '> real'])),
      check('It is never 0', 'We compared two groups that are very far apart, with 400 shuffles. The result should be 1 / 401. Add 1 on top and at the bottom.', 'print(round(float(p_value(pd.Series(range(20)), pd.Series(range(500, 530)), np.random.default_rng(1), 400)), 5))', but(pValue, ['(count + 1) / (repeats + 1)', 'count / repeats'])),
      check('The groups may have different sizes', 'We tried 4 against 40 values. The first `len(new)` shuffled values play the new group, and all the others play the old one.', 'p = p_value(pd.Series([14, 16, 18, 20]), pd.Series([n % 25 for n in range(40)]), np.random.default_rng(1), 3000)\nprint(bool(0.035 < p < 0.13))', but(pValue, ['mixed[:len(new)].mean() - mixed[len(new):].mean()', 'mixed[:len(mixed) // 2].mean() - mixed[len(mixed) // 2:].mean()'])) ] },
    { t: 'build', files: trail, q: 'The plan names a second measure: do more people give money? Write `share_gap(new, old)` for two columns with 0 and 1. It returns both ends of the 95% interval for the difference of the shares, new minus old, in percentage **points**.\n\nUse the formula with each group\'s own share, and 1.96.', start: 'def share_gap(new, old):\n    a, b = new.mean(), old.mean()\n    ', solution: shareGap, demo: 'table = read_data(FILE, [])\nnew = table.loc[table["map"] == "new", "gave"]\nold = table.loc[table["map"] == "old", "gave"]\nlow, high = share_gap(new, old)\nprint(round(low, 1), "to", round(high, 1), "points")', hint: 'The error is the root of `a * (1 - a) / len(new) + b * (1 - b) / len(old)`. At the end, times 100.', done: 'From about -7 to 14 points: the data cannot tell whether the trail changes the gifts. That is a result too, and it goes into the report.', checks: [
      check('The interval is in points', 'We tried 30 of 200 against 15 of 200. The interval should go from 1.35 to 13.65 points.', 'a, b = share_gap(pd.Series([1] * 30 + [0] * 170), pd.Series([1] * 15 + [0] * 185))\nprint(round(float(a), 2), round(float(b), 2))', but(shareGap, ['* 100, ', ', '], ['* error) * 100', '* error)'])),
      check('Each group has its own size', 'We tried 50 of 100 against 20 of 400. Divide by the size of the group that the share comes from.', 'a, b = share_gap(pd.Series([1, 0] * 50), pd.Series([1] * 20 + [0] * 380))\nprint(round(float(a), 2), round(float(b), 2))', but(shareGap, ['len(old)', 'len(new)'])) ] },
    { t: 'build', files: trail, q: 'Now the advice. Write `advise(low, high, goal)`, which returns one text for the reader:\n\nIt begins with `Use the new map` when the whole interval is at or above the goal.\n\nIt begins with `Keep the old map` when the whole interval is below the goal.\n\nOtherwise it begins with `Not clear yet`.\n\nThe rest of each sentence is yours.', start: 'def advise(low, high, goal):\n    ', solution: advise, demo: 'print(advise(12, 25, 10))\nprint(advise(-3, 6, 10))\nprint(advise(4, 17, 10))', hint: 'You wrote `decide` in the last lesson. Compare `low` with the goal for the first text, and `high` for the second.', done: 'The rule was fixed before the data came in. So nobody can move it now, when they like the result.', checks: [
      check('A clear gain is recommended', 'With 12 to 25 and a goal of 10, the text should begin with `Use the new map`. The same with a lower end of exactly 10.', 'print(advise(12, 25, 10)[:15], "|", advise(10, 25, 10)[:15])', but(advise, ['low >= goal', 'low > goal'])),
      check('A gain that is too small is not', 'With 2 to 6 minutes there is a gain, but it is below the goal of 10. The text should begin with `Keep the old map`.', 'print(advise(2, 6, 10)[:16], "|", advise(-9, -1, 10)[:16])', but(advise, ['high < goal', 'high < 0'])),
      check('The honest middle', 'With 4 to 17, the gain may be above or below 10. The text should begin with `Not clear yet`.', 'print(advise(4, 17, 10)[:13], "|", advise(-5, 30, 10)[:13])', 'def advise(low, high, goal):\n    if high < goal:\n        return "Keep the old map."\n    if low > 0:\n        return "Use the new map."\n    return "Not clear yet."') ] },
    { t: 'build', files: trail, q: 'Put it together. Write `write_report(table, log)`, which returns the whole report as **one text**. It needs, in this order:\n\n1. a title, the lines of `log`, and `Planned per map:` with the number\n\n2. if `fair_split` says no: a line that begins with `STOP`, and then nothing more\n\n3. the table from `describe`\n\n4. `Gain: ... minutes, 95% interval ... to ...` with 1 decimal, and `p-value: ...` with 4\n\n5. the interval of the second measure\n\n6. `ADVICE:` with your text, and a line `Limits:` in your own words', start: 'def write_report(table, log):\n    rng = np.random.default_rng(SEED)\n    new = table[table["map"] == "new"]\n    old = table[table["map"] == "old"]\n    gain = new["minutes"].mean() - old["minutes"].mean()\n    low, high = gap_interval(new["minutes"], old["minutes"], rng)\n    p = p_value(new["minutes"], old["minutes"], rng)\n    lines = ["EXPERIMENT REPORT: story trail against old map", ""]\n    ', solution: writeReport, demo: 'log = []\nprint(write_report(read_data(FILE, log), log))', hint: 'Collect everything in the list `lines`. `lines += log` adds a whole list, `describe(table).to_string()` makes a text from the table. Return `"\\n".join(lines)`, also in the case of `STOP`.', done: 'Is it real, how large, how sure, what to do, and what you do not know. All five are in there.', checks: [
      check('The log and the plan are in the report', 'Every line of `log` should be there, and `Planned per map: 93`.', 'p_value = lambda *rest, **more: 0.5\nlog = []\nr = write_report(read_data(FILE, log), log)\nprint(all(line in r for line in log), "Planned per map: 93" in r)', but(writeReport, ['    lines += log\n', ''])),
      check('Bad groups stop the report', 'We took most people of one group away. The report should then hold a line that begins with `STOP`, and no `Gain` and no `ADVICE`.', 'p_value = lambda *rest, **more: 0.5\nt = read_data(FILE, [])\nr = write_report(t[(t["map"] == "new") | (t["id"] % 3 == 0)], [])\nprint(any(line.startswith("STOP") for line in r.splitlines()), "Gain" in r, "ADVICE" in r)', but(writeReport, ['        return "\\n".join(lines)\n    lines += ["", describe', '    lines += ["", describe'])),
      check('The gain has its interval', 'The line should look like this: `Gain: 18.6 minutes, 95% interval 11.8 to 25.2`. Use `:.1f` for all three numbers.', 'p_value = lambda *rest, **more: 0.5\nimport re\nr = write_report(read_data(FILE, []), [])\nfound = re.search(r"Gain: (\\S+) minutes, 95% interval (\\S+) to (\\S+)", r)\nprint(found is not None and found[1] == "18.6" and 11.2 < float(found[2]) < 12.6 and 24.4 < float(found[3]) < 25.9 and all(len(found[n].split(".")[1]) == 1 for n in (2, 3)))', but(writeReport, ['95% interval {low:.1f} to {high:.1f}', '95% interval {low} to {high}'])),
      check('The p-value and the averages are there', 'We looked for `p-value: 0.0002`, and for the means of both groups, 97.6 and 79.1, from `describe(table)`.', 'r = write_report(read_data(FILE, []), [])\nprint("p-value: 0.0002" in r, "97.6" in r, "79.1" in r)', but(writeReport, ['describe(table).to_string()', '""'])),
      check('The second measure is not hidden', 'The interval for the people who gave money goes from -7.1 to 13.5 points. Show it with 1 decimal, also when it is not clear.', 'p_value = lambda *rest, **more: 0.5\nr = write_report(read_data(FILE, []), [])\nprint("-7.1" in r and "13.5" in r)', but(writeReport, ['{low2:.1f} to {high2:.1f} points', 'not clear'])),
      check('The advice follows from the interval', 'Write `ADVICE: ` and the text from `advise(low, high, GOAL)`. We also made the goal larger for a test, and then the advice must change.', 'p_value = lambda *rest, **more: 0.5\nt = read_data(FILE, [])\nprint("ADVICE: Use the new map" in write_report(t, []))\nkeep = GOAL\nGOAL = 60\nprint("ADVICE: Keep the old map" in write_report(t, []))\nGOAL = keep', but(writeReport, ['advise(low, high, GOAL)', 'advise(low, high, 10)'])),
      check('The limits are named', 'Add a line that begins with `Limits:` and says what this experiment cannot tell.', 'p_value = lambda *rest, **more: 0.5\nr = write_report(read_data(FILE, []), [])\nprint(any(line.startswith("Limits:") and len(line) > 15 for line in r.splitlines()))', but(writeReport, ['"Limits: one', '"One'])) ] },
    { t: 'build', files: trail, q: 'The last part: `main()`.\n\n1. Read the file `FILE` with an empty log, and make the report.\n\n2. Print the report, and write the same text into `report.txt`.\n\n3. Print `Saved: report.txt` at the end.', start: 'def main():\n    log = []\n    ', solution: main, demo: 'main()', hint: 'Open the file with `with open("report.txt", "w", encoding="utf-8") as file:` and use `file.write(...)`.', done: 'One command, and the whole way from the raw file to the advice runs again. Anybody can check you.', checks: [
      check('The report is printed', 'We looked for the gain and the advice in the output.', `${mute}print("Gain: 18.6" in out.getvalue(), "ADVICE:" in out.getvalue())`, but(main, ['    print(report)\n', ''])),
      check('The report is saved', 'We read `report.txt` after the run. It should hold the same text as the output.', `import os\nif os.path.exists("report.txt"):\n    os.remove("report.txt")\n${mute}text = open("report.txt", encoding="utf-8").read() if os.path.exists("report.txt") else ""\nprint("Gain: 18.6" in text, "Limits:" in text)`, but(main, ['file.write(report)', 'file.write(report[:80])'])),
      check('The log reaches the report', 'The report should say `Rows in the file: 193`. Give the same `log` to both functions.', `${mute}print("Rows in the file: 193" in out.getvalue())`, but(main, ['write_report(table, log)', 'write_report(table, [])'])),
      check('It says where the file is', 'The last line of the output should be `Saved: report.txt`.', `${mute}print(out.getvalue().strip().splitlines()[-1])`, but(main, ['    print("Saved: report.txt")', '    print("Done")'])) ] },
    ask('Ilse reads the report and says: "So the trail makes visitors happier, and every museum should have one." What do you answer?', [
      ['We know that people stay longer, here and with this trail. The rest we did not measure', 'Right. Because a random list gave out the maps, we may name the map as the cause. But longer is not the same as happier, and another museum has other rooms and other people.'],
      ['Yes. The p-value is very small, so it is true everywhere', 'A small p-value says that luck does not explain the difference **in this experiment**. It cannot speak for other places.'],
      ['No. The second measure was not clear, so the whole experiment failed', 'The main question was answered clearly. The second one stays open, and the report says so.'] ]),
    read('You built it', 'You have a program that takes the raw data of an experiment, cleans it, checks the groups, measures the gain with its interval, tests it, and gives honest advice.\n\nDownload it, run `pip install pandas scipy`, and start it with `python my_experiment_report.py`. It writes `trail.csv` and `report.txt` into the same folder.\n\nFor an experiment of your own, change `FILE`, `GOAL` and `PLANNED`, before you see the data. And in an interview, explain what your p-value does **not** say.') ]) },
] }
