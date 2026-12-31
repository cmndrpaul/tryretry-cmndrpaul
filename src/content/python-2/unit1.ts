import { ask, fix, gap, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

export const unit1: Unit = { title: 'Better tools for data', lessons: [
  { id: 'python-2-1', title: 'Tuples and sets', summary: 'Values that belong together, and no doubles', steps: [
    read('A small group that stays the same', 'You now help the Lantern Players, a theatre group that travels from town to town.\n\nA **tuple** holds values that belong together, in round brackets. It cannot be changed later. You can **unpack** it: one name for each value.\n\nA function can also return several values. They come back as one tuple.', `stop = ("Naga", 350)
town, price = stop
print(town, price)

def seats_left(total, sold):
    return total - sold, sold / total

left, share = seats_left(200, 150)
print(left, share)`),
    write('Write `ticket_range(prices)`. It returns two values: the lowest and the highest price in the list, in this order.', { start: `def ticket_range(prices):
    

low, high = ticket_range([350, 180, 420])
print(low, high)`, solution: `def ticket_range(prices):
    return min(prices), max(prices)

low, high = ticket_range([350, 180, 420])
print(low, high)`, hint: 'After `return`, write two values with a comma between them.', done: 'Two answers from one call, and no brackets needed. The comma makes the tuple.', probe: { code: 'print(tuple(ticket_range([90, 60, 75])), tuple(ticket_range([500])))', why: 'We tried other prices, and the answer was different. Work both values out from `prices`, the lowest first.' }, mistakes: [
      [/return\s+max\([^\n]*,\s*min\(/, 'Both values are right, but they are swapped. The lowest comes first.', `def ticket_range(prices):
    return max(prices), min(prices)

low, high = ticket_range([350, 180, 420])
print(low, high)`],
      [/return\s+min\(prices\)\s*\n\s+return/, 'A function stops at its first `return`, so the second one never runs. Put both values after one `return`, with a comma.', `def ticket_range(prices):
    return min(prices)
    return max(prices)

low, high = ticket_range([350, 180, 420])
print(low, high)`] ] }),
    read('Loop with a number, or with two lists', '`enumerate` gives each item together with its number. Without `start=1`, counting begins at 0.\n\n`zip` walks through two lists side by side. Both give tuples, and the loop unpacks them for you.', `towns = ["Naga", "Vigan", "Iloilo"]
sold = [150, 90, 210]

for number, town in enumerate(towns, start=1):
    print(f"Stop {number}: {town}")

for town, count in zip(towns, sold):
    print(f"{town} sold {count}")`),
    says('One number is missing in the second list. What does this print?', `towns = ["Naga", "Vigan", "Iloilo"]
sold = [150, 90]
for town, count in zip(towns, sold):
    print(town, count)`, [
      ['Naga 150, Vigan 90', 'Right. `zip` stops at the end of the shorter list. Iloilo disappears without a word. With `zip(towns, sold, strict=True)` Python stops with an error instead.'],
      ['Naga 150, Vigan 90, Iloilo None', 'Nothing gets filled in. `zip` stops as soon as one list has no more values.'],
      ['Naga 150, Vigan 90, Iloilo 0', '`zip` does not invent a number. It stops at the end of the shorter list.'] ]),
    write('Print the programme of the evening with numbers, like `1. Opening song`. Use `enumerate`.', { start: 'acts = ["Opening song", "The storm", "The letter"]\n', solution: `acts = ["Opening song", "The storm", "The letter"]
for number, act in enumerate(acts, start=1):
    print(f"{number}. {act}")`, hint: 'The loop needs two names, one for the number and one for the act. The first number is 1.', done: 'No counter to create, and none that you can forget to raise.', must: [{ has: /enumerate\s*\(/, why: 'The output is right. Now let `enumerate` do the counting.' }], mistakes: [
      [/enumerate\(\s*acts\s*\)/, '`enumerate` starts at 0. Add `start=1` in the brackets.', `acts = ["Opening song", "The storm", "The letter"]
for number, act in enumerate(acts):
    print(f"{number}. {act}")`] ] }),
    read('Sets have no doubles', 'A **set** keeps each value once. It has no order and no positions, so use `sorted()` before you print it.\n\nSets can be compared: `a & b` is in both, `a - b` is only in a, and `a | b` is in at least one.\n\nAn empty set is `set()`. Empty curly brackets make a dictionary.', `naga = ["ana@example.com", "leo@example.com", "ana@example.com"]
vigan = ["leo@example.com", "mei@example.com"]

print(len(set(naga)))
print(set(naga) & set(vigan))
print(sorted(set(naga) | set(vigan)))`),
    gap('Who must learn a new part? Find the actors of the new play who were **not** in the old one.', `old = {"Elif", "Marcus", "Jonas"}
new = {"Marcus", "Aiko", "Elif"}
print(new ___ old)`, 'Only Aiko is new. Which set comes first matters here: `old - new` would give Jonas.', [
      [['-', 'It keeps what is in the first set only.'], ['&', 'That gives the actors who are in both plays.'], ['|', 'That gives everybody from both plays.']] ]),
    write('The list holds one name per ticket. Print how many **different** people came. On the next line, print a sorted list of the people who came to both evenings.', { start: `friday = ["Rosa", "Ivan", "Rosa", "Chen", "Ivan"]
saturday = ["Chen", "Rosa", "Omar"]
`, solution: `friday = ["Rosa", "Ivan", "Rosa", "Chen", "Ivan"]
saturday = ["Chen", "Rosa", "Omar"]
print(len(set(friday) | set(saturday)))
print(sorted(set(friday) & set(saturday)))`, hint: 'Turn both lists into sets. `|` puts them together, `&` finds what they share. `sorted` turns the result into a list.', done: 'Four people, and two of them came twice. With lists, this would need loops inside loops.', mistakes: [
      [/len\(\s*friday\s*\+\s*saturday\s*\)/, 'That counts tickets, not people. A person with three tickets counts once: use a set.', `friday = ["Rosa", "Ivan", "Rosa", "Chen", "Ivan"]
saturday = ["Chen", "Rosa", "Omar"]
print(len(friday + saturday))
print(sorted(set(friday) & set(saturday)))`],
      [/len\(\s*set\(\s*friday\s*\)\s*\)\s*\+\s*len\(/, 'Rosa and Chen came on both evenings, so they are counted twice. Put the two sets together with `|` first, then count.', `friday = ["Rosa", "Ivan", "Rosa", "Chen", "Ivan"]
saturday = ["Chen", "Rosa", "Omar"]
print(len(set(friday)) + len(set(saturday)))
print(sorted(set(friday) & set(saturday)))`] ] }) ] },

  { id: 'python-2-2', title: 'Comprehensions', summary: 'Build a new list in one line', steps: [
    read('A loop inside the brackets', 'You often start an empty list, loop, and append. A **list comprehension** does the same in one line.\n\nRead it from the middle: for each `n` in `sold`, if it is over 100, put `n * 350` into the new list. The `if` part can be left out.', `sold = [150, 90, 210]

income = [n * 350 for n in sold]
good = [n * 350 for n in sold if n > 100]

print(income)
print(good)`),
    says('What does this print?', `seats = [1, 2, 3, 4, 5]
print([s * 10 for s in seats if s % 2 == 0])`, [
      ['[20, 40]', 'Right. Only 2 and 4 pass the check, and then each one is multiplied.'],
      ['[2, 4]', 'The part before `for` decides what goes into the list, and that is `s * 10`.'],
      ['[10, 20, 30, 40, 50]', 'The `if` at the end lets only even numbers through.'] ]),
    write('Names from the sign-up form are untidy. Make a list called `clean` with the spaces removed and a capital letter at the start of each name, using a comprehension. Print it.', { start: 'names = ["  priya", "TOMAS ", " aiko "]\n', solution: `names = ["  priya", "TOMAS ", " aiko "]
clean = [n.strip().title() for n in names]
print(clean)`, hint: 'You know both methods: `.strip()` and `.title()`. Put them before `for`.', done: 'One line cleans a list of any length, and `names` is still as it was.', must: [{ has: /\[[^\]]*\bfor\b[^\]]*\bin\b[^\]]*\]/, why: 'The list is right. Now build it with a comprehension: the `for` goes inside the square brackets.' }], mistakes: [
      [/^(?![\s\S]*strip)[\s\S]*title/, 'The spaces are still there. Add `.strip()`.', `names = ["  priya", "TOMAS ", " aiko "]
clean = [n.title() for n in names]
print(clean)`] ] }),
    read('Dictionaries, and a choice for every item', 'With curly brackets and a colon, you build a dictionary.\n\nAn `if` at the **end** filters: some items are left out. An `if ... else` at the **front** chooses: every item stays, but the value depends on the condition.\n\n`_` is the usual name for a value you do not need.', `tour = [("Naga", 150), ("Vigan", 90)]

sold = {town: count for town, count in tour}
notes = ["good" if n > 100 else "weak" for _, n in tour]

print(sold)
print(notes)`),
    ask('Every town must appear in the list, with 0 where fewer than 100 tickets were sold. Which one does that?', [
      ['`[n if n >= 100 else 0 for n in sold]`', 'Right. A choice at the front gives one result for every item.'],
      ['`[n for n in sold if n >= 100]`', 'This leaves the weak towns out completely. The list gets shorter, and it no longer matches the list of towns.'],
      ['`[n for n in sold if n >= 100 else 0]`', 'An `if` at the end cannot have an `else`. Python stops with a SyntaxError.'] ]),
    write('Build a dictionary called `income` with a comprehension: town to money, which is tickets times price. Leave out towns that sold nothing. Print it.', { start: `tour = [("Naga", 150, 350), ("Vigan", 0, 300), ("Iloilo", 210, 400)]
`, solution: `tour = [("Naga", 150, 350), ("Vigan", 0, 300), ("Iloilo", 210, 400)]
income = {town: n * price for town, n, price in tour if n > 0}
print(income)`, hint: 'Each tuple has three values, so the `for` needs three names. The pair goes first, the `if` goes last.', done: 'Three values unpacked, one filter, one calculation, and you can still read it.', must: [{ has: /\{[^}]*\bfor\b[^}]*\}/, why: 'The dictionary is right. Now build it with a comprehension in curly brackets.' }], mistakes: [
      [/^(?![\s\S]*\bif\b)/, 'Vigan sold nothing and should not be in the dictionary. Add an `if` at the end.', `tour = [("Naga", 150, 350), ("Vigan", 0, 300), ("Iloilo", 210, 400)]
income = {town: n * price for town, n, price in tour}
print(income)`] ] }),
    read('Add up without a list', '`sum`, `max`, `min`, `any` and `all` can take the loop directly, without square brackets.\n\n`any` asks: is at least one true? `all` asks: are they all true?\n\nWhen a comprehension gets longer than a line, write a normal loop. Short code that nobody can read is not better.', `tour = [("Naga", 150, 350), ("Iloilo", 210, 400)]

print(sum(n * price for _, n, price in tour))
print(any(n > 200 for _, n, _ in tour))
print(all(n > 200 for _, n, _ in tour))`),
    write('Print the total weight of all boxes: `count` times `weight`, added up. On the next line print `True` if any single box weighs more than 30 kilos, else `False`. Use `sum` and `any`.', { start: `# name, count, weight of one box in kilos
boxes = [("Costumes", 6, 18), ("Lights", 4, 32), ("Props", 3, 12)]
`, solution: `# name, count, weight of one box in kilos
boxes = [("Costumes", 6, 18), ("Lights", 4, 32), ("Props", 3, 12)]
print(sum(count * weight for name, count, weight in boxes))
print(any(weight > 30 for name, count, weight in boxes))`, hint: 'Two prints. Inside `sum(...)` and `any(...)`, unpack three names in the `for`.', done: '272 kilos, and one kind of box needs two people. Both answers read almost like the question.', must: [{ has: /\bsum\s*\(/, why: 'The output is right. Let `sum` do the adding.' }, { has: /\bany\s*\(/, why: 'The output is right. Let `any` answer the second question, so it works for other boxes too.' }], mistakes: [
      [/any\([^\n]*count\s*\*\s*weight\s*>\s*30/, 'That checks all boxes of a kind together. The question is about a single box, so look at `weight` only.', `boxes = [("Costumes", 6, 18), ("Lights", 4, 32), ("Props", 3, 12)]
print(sum(weight for name, count, weight in boxes))
print(any(count * weight > 30 for name, count, weight in boxes))`],
      [/sum\(\s*weight\s+for/, 'There are several boxes of each kind. Multiply `count` by `weight` before adding.', `boxes = [("Costumes", 6, 18), ("Lights", 4, 32), ("Props", 3, 12)]
print(sum(weight for name, count, weight in boxes))
print(any(weight > 30 for name, count, weight in boxes))`] ] }) ] },

  { id: 'python-2-3', title: 'Counting and grouping', summary: 'Counter and defaultdict', steps: [
    read('Tools that come with Python', 'Python brings hundreds of ready tools, sorted into **modules**. `from ... import ...` takes one out. The import goes at the top of your file.\n\n`Counter` counts the values of a list. `.most_common(2)` gives the two highest as tuples, highest first.', `from collections import Counter

votes = ["comedy", "drama", "comedy", "musical", "comedy", "drama"]
count = Counter(votes)

print(count["comedy"])
for kind, n in count.most_common(2):
    print(f"{kind}: {n}")`),
    says('Nobody voted for opera. What does this print?', `from collections import Counter
votes = Counter(["drama", "comedy", "drama"])
print(votes["opera"], votes["drama"])`, [
      ['0 2', 'Right. A Counter answers 0 for something it never saw. A normal dictionary would stop with a KeyError.'],
      ['None 2', 'A Counter is made for counting, so its answer for "never seen" is the number 0.'],
      ['1 2', 'Asking for a value does not count it. Opera stays at 0.'] ]),
    write('The list says which costume part was repaired. Print the two parts that were repaired most, like `wig: 3`, highest first.', { start: `repairs = ["wig", "boots", "wig", "cape", "boots", "wig", "hat"]
`, solution: `from collections import Counter

repairs = ["wig", "boots", "wig", "cape", "boots", "wig", "hat"]
for part, n in Counter(repairs).most_common(2):
    print(f"{part}: {n}")`, hint: 'Import Counter from `collections`. `.most_common(2)` gives tuples you can unpack in a loop.', done: 'In the first course you counted with `.get(key, 0) + 1`. Now you know the tool that professionals use.', must: [{ has: /Counter|\bfor\b/, why: 'The output is right for this list. Let Python count, so it works for any list.' }], mistakes: [
      [/^(?![\s\S]*import)[\s\S]*Counter\(/, 'Python does not know Counter yet. Write `from collections import Counter` in the first line.', `repairs = ["wig", "boots", "wig", "cape", "boots", "wig", "hat"]
for part, n in Counter(repairs).most_common(2):
    print(f"{part}: {n}")`],
      [/most_common\(\s*\)/, 'Without a number, `most_common()` gives all parts. Put a 2 in the brackets.', `from collections import Counter
repairs = ["wig", "boots", "wig", "cape", "boots", "wig", "hat"]
for part, n in Counter(repairs).most_common():
    print(f"{part}: {n}")`] ] }),
    read('Groups that start by themselves', 'To group values, each key needs a list to start with. A `defaultdict(list)` creates that empty list the first time you use a key.\n\n`defaultdict(int)` starts every key at 0, which is right for adding up. Apart from that, it is a normal dictionary.', `from collections import defaultdict

rooms = [("Elif", "Room 4"), ("Marcus", "Room 7"), ("Aiko", "Room 4")]

guests = defaultdict(list)
for name, room in rooms:
    guests[room].append(name)

for room, names in guests.items():
    print(room, names)`),
    gap('Group the actors by the van they travel in.', `from collections import defaultdict
seats = [("Elif", 1), ("Jonas", 2), ("Aiko", 1)]
vans = defaultdict(___)
for name, van in seats:
    vans[van].___(name)
print(dict(vans))`, 'Each van starts with an empty list, and `dict(...)` prints it like a normal dictionary.', [
      [['list', 'Every new van starts with an empty list.'], ['int', 'Then every van starts as the number 0, and a number has no `append`.'], ['[]', 'It needs something it can call to make a new list each time. Write `list`, without brackets.']],
      [['append', 'It adds one name to the list of this van.'], ['add', 'Lists have `append`. `add` belongs to sets.'], ['get', '`get` reads from a dictionary. Here you want to add to a list.']] ]),
    write('Add up the costs per category. Use a `defaultdict` and print it with `print(dict(totals))`.', { start: `costs = [("food", 480), ("transport", 1250), ("food", 320),
         ("rent", 3000), ("transport", 90)]
`, solution: `from collections import defaultdict

costs = [("food", 480), ("transport", 1250), ("food", 320),
         ("rent", 3000), ("transport", 90)]
totals = defaultdict(int)
for category, amount in costs:
    totals[category] += amount
print(dict(totals))`, hint: 'Start with `defaultdict(int)`. In the loop, `+=` works even for a new key.', done: 'This pattern is the heart of every report by category. You will use it in your project.', must: [{ has: /defaultdict\s*\(/, why: 'The totals are right. Try it with `defaultdict`, so you never have to think about new keys.' }], mistakes: [
      [/\]\s*=\s*amount/, 'A single `=` replaces the old amount. Use `+=` to add to it.', `from collections import defaultdict
costs = [("food", 480), ("transport", 1250), ("food", 320),
         ("rent", 3000), ("transport", 90)]
totals = defaultdict(int)
for category, amount in costs:
    totals[category] = amount
print(dict(totals))`],
      [/Counter\(\s*c/, 'A Counter counts how often something appears. Here you need to add up amounts, so loop and use `+=`.', `from collections import Counter
costs = [("food", 480), ("transport", 1250), ("food", 320),
         ("rent", 3000), ("transport", 90)]
totals = Counter(c for c, _ in costs)
print(dict(totals))`] ] }),
    read('Looking can create a key', 'A `defaultdict` adds a key as soon as you **read** it with square brackets. That gives no error, but afterwards your report has an extra line.\n\nTo check without changing anything, use `in`. `.get()` is safe too.', `from collections import defaultdict

totals = defaultdict(int)
totals["food"] = 800

print("rent" in totals)
print(len(totals))
print(totals["rent"])
print(len(totals))`),
    fix('This should print `1`, the number of categories that have costs. It prints `2`, because checking for rent added it. Fix the check.', { start: `from collections import defaultdict

totals = defaultdict(int)
totals["food"] += 800

if totals["rent"] > 0:
    print("Rent is paid")
print(len(totals))`, solution: `from collections import defaultdict

totals = defaultdict(int)
totals["food"] += 800

if "rent" in totals:
    print("Rent is paid")
print(len(totals))`, hint: 'Ask with `in`, or read with `.get("rent", 0)`.', done: 'A question should not change the data. Watch for this whenever a report shows a surprising 0.', must: [{ has: /\bif\b/, why: 'The number is right, but the check for rent must stay. Only ask in a way that does not add the key.' }], mistakes: [
      [/if\s+totals\[/, 'Reading `totals["rent"]` creates the key. Use `in` or `.get()`.', `from collections import defaultdict
totals = defaultdict(int)
totals["food"] += 800
if totals["rent"]:
    print("Rent is paid")
print(len(totals))`] ] }) ] },

  { id: 'python-2-4', title: 'Sorting your way', summary: 'sorted with key and lambda', steps: [
    read('Tell sorted what to look at', '`sorted` can take a `key`: a function that says what to compare for each item.\n\nA **lambda** is a tiny function without a name. `lambda s: s[1]` means: take `s`, give back `s[1]`. `reverse=True` puts the highest first.', `tour = [("Naga", 150), ("Vigan", 90), ("Iloilo", 210)]

print(sorted(tour))
print(sorted(tour, key=lambda s: s[1]))
print(sorted(tour, key=lambda s: s[1], reverse=True))`),
    write('Sort the shows by length, the shortest first, and print them like `Seven Umbrellas: 65 minutes`.', { start: `shows = [("The Glass Lighthouse", 95), ("Salt and Thunder", 120),
         ("Seven Umbrellas", 65)]
`, solution: `shows = [("The Glass Lighthouse", 95), ("Salt and Thunder", 120),
         ("Seven Umbrellas", 65)]
for title, minutes in sorted(shows, key=lambda s: s[1]):
    print(f"{title}: {minutes} minutes")`, hint: 'The minutes are at position 1 of each tuple. Loop over `sorted(shows, key=...)`.', done: 'The list `shows` keeps its own order. Only this output is sorted.', must: [{ has: /sorted\s*\(|\.sort\s*\(/, why: 'The output is right for these three shows. Let Python sort them.' }], mistakes: [
      [/sorted\(\s*shows\s*\)/, 'Without a key, tuples are sorted by their first value, the title. Add `key=lambda s: s[1]`.', `shows = [("The Glass Lighthouse", 95), ("Salt and Thunder", 120),
         ("Seven Umbrellas", 65)]
for title, minutes in sorted(shows):
    print(f"{title}: {minutes} minutes")`],
      [/reverse\s*=\s*True/, 'That puts the longest first. Leave out `reverse=True`.', `shows = [("The Glass Lighthouse", 95), ("Salt and Thunder", 120),
         ("Seven Umbrellas", 65)]
for title, minutes in sorted(shows, key=lambda s: s[1], reverse=True):
    print(f"{title}: {minutes} minutes")`] ] }),
    says('These numbers came from a form, so they are text. What does this print?', `prices = ["90", "120", "1000"]
print(sorted(prices))`, [
      ["['1000', '120', '90']", 'Right, and it is not what you want. Text is compared letter by letter, and "1" comes before "9". Use `key=int`, or better, turn the values into numbers first.'],
      ["['90', '120', '1000']", 'That is the order of the numbers. But these are texts, and Python compares their first characters.'],
      ['[90, 120, 1000]', 'Sorting never changes the values. They stay text, with quotes.'] ]),
    read('First by this, then by that', 'When the key is a tuple, Python compares the first value, and uses the second one only for a tie. A minus sign turns a number around: highest first.\n\n`max` and `min` take a `key` too. And `[:2]` after a list takes the first two. It works on text as well: `"2026-03-05"[:7]` is `2026-03`.', `sales = [("Rosa", 4), ("Ben", 7), ("Ana", 4)]

ranked = sorted(sales, key=lambda s: (-s[1], s[0]))
print(ranked)
print(ranked[:2])
print(max(sales, key=lambda s: s[1]))

stock = {"wig": 3, "cape": 8}
print(max(stock.items(), key=lambda pair: pair[1]))`),
    gap('Find the town with the most tickets.', `sold = {"Naga": 150, "Vigan": 90, "Iloilo": 210}
best = max(sold.___(), ___=lambda pair: pair[1])
print(best)`, 'You get the whole pair back: the town and its number.', [
      [['items', 'It gives pairs of town and number.'], ['values', 'Then you get only numbers, and `pair[1]` stops with an error.'], ['keys', 'Then you get only names, and `pair[1]` is the second letter of the town.']],
      [['key', 'It says what to compare.'], ['by', 'The parameter is called `key`.'], ['sort', '`max` has no parameter called sort. It is called `key`.']] ]),
    write('Each cost is a dictionary. Sort by `amount`, highest first. For equal amounts, sort by `what` from A to Z. Print the **first two** as lines like `Van rental 2400`.', { start: `costs = [
    {"what": "Posters", "amount": 650},
    {"what": "Van rental", "amount": 2400},
    {"what": "Fuel", "amount": 650},
]
`, solution: `costs = [
    {"what": "Posters", "amount": 650},
    {"what": "Van rental", "amount": 2400},
    {"what": "Fuel", "amount": 650},
]
for c in sorted(costs, key=lambda c: (-c["amount"], c["what"]))[:2]:
    print(c["what"], c["amount"])`, hint: 'The key is a tuple with two parts. A minus in front of the amount turns its order around. Cut the sorted list with `[:2]`.', done: 'A clear rule for ties means the report looks the same every time.', must: [{ has: /sorted\s*\(|\.sort\s*\(/, why: 'The output is right for these three costs. Let Python sort them.' }], mistakes: [
      [/reverse\s*=\s*True/, '`reverse=True` turns the whole key around, the names too. Then Posters comes before Fuel. Use a minus in front of the amount instead.', `costs = [
    {"what": "Fuel", "amount": 650},
    {"what": "Van rental", "amount": 2400},
    {"what": "Posters", "amount": 650},
]
for c in sorted(costs, key=lambda c: (c["amount"], c["what"]), reverse=True)[:2]:
    print(c["what"], c["amount"])`],
      [/key\s*=\s*lambda \w+\s*:\s*-\s*\w+\[["']amount["']\]\s*\)/, 'The amounts are sorted, but ties keep their old order, so Posters comes before Fuel. Use a tuple as the key, with `what` as its second part.', `costs = [
    {"what": "Posters", "amount": 650},
    {"what": "Van rental", "amount": 2400},
    {"what": "Fuel", "amount": 650},
]
for c in sorted(costs, key=lambda c: -c["amount"])[:2]:
    print(c["what"], c["amount"])`],
      [/^(?![\s\S]*(\[\s*0?\s*:\s*2\s*\]|\brange\b|\bbreak\b))/, 'The order may be right, but only the first two should be printed. Put `[:2]` after `sorted(...)`.', `costs = [
    {"what": "Posters", "amount": 650},
    {"what": "Van rental", "amount": 2400},
    {"what": "Fuel", "amount": 650},
]
for c in sorted(costs, key=lambda c: (-c["amount"], c["what"])):
    print(c["what"], c["amount"])`] ] }),
    ask('What is in `towns` after `towns = towns.sort()`?', [
      ['`None`', 'Right. `.sort()` changes the list itself and gives back nothing. Then `=` puts that nothing into `towns`, and the list is lost.'],
      ['The sorted list', 'That is what `towns = sorted(towns)` does. The method `.sort()` gives back None.'],
      ['The list in its old order', 'The list was sorted, but the name `towns` no longer points at it.'] ]),
    fix('This should print the three towns from A to Z, no matter how they are written. Fix it. The result should be `[\'Baguio\', \'naga\', \'Vigan\']`.', { start: `towns = ["naga", "Vigan", "Baguio"]
towns = towns.sort()
print(towns)`, solution: `towns = ["naga", "Vigan", "Baguio"]
towns = sorted(towns, key=str.lower)
print(towns)`, hint: 'There are two problems. The first gives None. The second appears after that: capital letters come before small ones. `str.lower` can be the key.', done: 'You can pass a function that exists already, without brackets after its name. No lambda needed.', mistakes: [
      [/=\s*towns\.sort\(/, '`.sort()` gives back None. Use `sorted(towns, ...)`, or write `towns.sort(...)` on its own line.', `towns = ["naga", "Vigan", "Baguio"]
towns = towns.sort(key=str.lower)
print(towns)`],
      [/^(?![\s\S]*(lower|upper|title|casefold|capitalize))/, 'Now it is a list, but naga is last. Python puts all capital letters before all small ones. Compare the names in small letters: `key=str.lower`.', `towns = ["naga", "Vigan", "Baguio"]
towns = sorted(towns)
print(towns)`],
      [/key\s*=\s*str\.\w+\(\)/, 'Pass the function itself, without calling it. Remove the brackets after `lower`.', `towns = ["naga", "Vigan", "Baguio"]
towns = sorted(towns, key=str.lower())
print(towns)`] ] }) ] },
] }
