import { ask, fix, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

export const unit2: Unit = { title: 'Functions you can trust', lessons: [
  { id: 'python-2-5', title: 'Flexible arguments', summary: 'By name, any number, and a star', steps: [
    read('Pass values by name', 'You can name a parameter in the call. Then nobody has to guess what `True` means, and the order does not matter.\n\nParameters after a single `*` can **only** be passed by name. Use this for switches such as `student`.\n\n`250 if student else 350` picks one of two values, like the choice at the front of a comprehension.', `def ticket(town, seats=1, *, student=False):
    price = 250 if student else 350
    return f"{town}: {seats * price}"

print(ticket("Naga"))
print(ticket("Naga", 2))
print(ticket("Naga", student=True))
print(ticket(seats=3, town="Vigan"))`),
    ask('Which call stops with an error?', [
      ['`book("Naga", 2, True)`', 'Right. `member` comes after the `*`, so it must be named: `member=True`. The error protects you, because a lone `True` says nothing to a reader.'],
      ['`book("Naga")`', 'This works. `seats` and `member` have defaults.'],
      ['`book("Naga", member=True)`', 'This works. You may skip `seats` and still name `member`.'],
      ['`book(seats=2, town="Naga")`', 'This works. With names, the order is free.'] ], { code: 'def book(town, seats=1, *, member=False):\n    ...' }),
    write('Write `ticket_price(seats, *, price=350, student=False)`. It returns seats times price. Students pay 100 less for each seat.', { start: `def ticket_price(
    

print(ticket_price(2))
print(ticket_price(2, student=True))
print(ticket_price(1, price=420, student=True))`, solution: `def ticket_price(seats, *, price=350, student=False):
    if student:
        price -= 100
    return seats * price

print(ticket_price(2))
print(ticket_price(2, student=True))
print(ticket_price(1, price=420, student=True))`, hint: 'Copy the first line from the task and end it with a colon. Lower the price when `student` is true, then multiply.', done: 'Three calls, and each one says what it means.', probe: { code: `print(ticket_price(3), ticket_price(3, student=True, price=200))
try:
    ticket_price(1, 420)
    print("accepted")
except TypeError:
    print("refused")`, why: 'We tried other values, and also a price without its name, which should be refused. Check that the single `*` stands before `price`.' }, mistakes: [
      [/seats\s*\*\s*price\s*-\s*100/, 'That takes 100 off the whole order. Lower the price of one seat first, then multiply.', `def ticket_price(seats, *, price=350, student=False):
    if student:
        return seats * price - 100
    return seats * price

print(ticket_price(2))
print(ticket_price(2, student=True))
print(ticket_price(1, price=420, student=True))`],
      [/return\s+seats\s*\*\s*250/, 'The price for students depends on `price`, which can be different. Take 100 away from it.', `def ticket_price(seats, *, price=350, student=False):
    if student:
        return seats * 250
    return seats * price

print(ticket_price(2))
print(ticket_price(2, student=True))
print(ticket_price(1, price=420, student=True))`] ] }),
    read('Any number of values', 'With `*costs`, a function takes as many values as you like and collects them in a **tuple**.\n\nWith `**details`, it takes any named values and collects them in a **dictionary**. You will often see them written as `*args` and `**kwargs`. The stars do the work, the names are free.', `def total(*costs):
    return sum(costs)

def label(title, **details):
    for key, value in details.items():
        title += f" | {key}: {value}"
    return title

print(total(480, 1250, 90))
print(label("Wig box", kilos=18, van=2))`),
    write('Write `summary(label, *costs)`. It returns a text with the label, how many costs there are, and their sum, such as `Food: 3 costs, 890`.', { start: `def summary(label, *costs):
    

print(summary("Food", 480, 320, 90))
print(summary("Rent"))`, solution: `def summary(label, *costs):
    return f"{label}: {len(costs)} costs, {sum(costs)}"

print(summary("Food", 480, 320, 90))
print(summary("Rent"))`, hint: 'Inside the function, `costs` is a tuple. `len` and `sum` work on it.', done: 'It works with no costs at all, because the tuple is then empty and its sum is 0.', probe: { code: 'print(summary("Fuel", 10), summary("X", 1, 2, 3, 4))', why: 'We tried other labels and amounts, and the text was different. Use `label` and `costs`, not fixed values.' }, mistakes: [
      [/\*costs\s*\)\}/, 'The star belongs only in the first line. Inside the function, write `costs`.', `def summary(label, *costs):
    return f"{label}: {len(*costs)} costs, {sum(*costs)}"

print(summary("Food", 480, 320, 90))
print(summary("Rent"))`] ] }),
    read('The star in a call', 'In a **call**, a star does the opposite: it takes a list apart and passes its values one by one. Two stars do that with a dictionary, as named values.\n\nThis is handy when your values are already in a list or came from a file.', `def poster(town, price, start="19:30"):
    return f"{town}, {start}, {price} pesos"

stop = ["Naga", 350]
print(poster(*stop))

details = {"town": "Vigan", "price": 300, "start": "18:00"}
print(poster(**details))`),
    says('What does this print?', `def count(*things):
    return len(things)

boxes = ["wigs", "boots", "capes"]
print(count(boxes), count(*boxes))`, [
      ['1 3', 'Right. Without the star, the function gets one value, which is the list. With the star, it gets three.'],
      ['3 3', 'The first call passes the whole list as **one** value, so `things` is a tuple with one list in it.'],
      ['3 1', 'It is the other way round. The star takes the list apart.'] ]),
    fix('This stops with a TypeError. The costs are in a list, but `total` wants single values. Fix the **call**, not the function.', { start: `def total(*costs):
    return sum(costs)

week = [480, 1250, 90]
print(total(week))`, solution: `def total(*costs):
    return sum(costs)

week = [480, 1250, 90]
print(total(*week))`, hint: 'One character is missing in the last line.', done: 'With the star, a list of any length fits.', must: [{ has: /def\s+total\(\s*\*\s*costs\s*\)/, why: 'Leave the function as it is. Other parts of the program call it with single values. Change the call.' }, { has: /(?<!def\s+)total\(\s*\*/, why: 'The number is right, but pass the whole list with a star. Then it also works next week, with more costs.' }], mistakes: [
      [/total\(\s*\*\*\s*week/, 'Two stars are for a dictionary. A list needs one.', `def total(*costs):
    return sum(costs)

week = [480, 1250, 90]
print(total(**week))`] ] }) ] },

  { id: 'python-2-6', title: 'Lists that change by surprise', summary: 'Two names for one list', steps: [
    read('Two names, one list', '`=` never copies a list. It gives the **same** list a second name. Change it through one name, and the other name shows the change too.\n\nFor a real copy, use `.copy()` or `list(...)`. `is` tells you whether two names mean the same object.', `plan = ["Naga", "Vigan"]
backup = plan
real_copy = plan.copy()

plan.append("Iloilo")

print(backup)
print(real_copy)
print(backup is plan, real_copy is plan)`),
    says('A function gets the list. What does this print?', `def add_town(stops):
    stops.append("Baguio")

tour = ["Naga"]
add_town(tour)
print(tour)`, [
      ["['Naga', 'Baguio']", 'Right. The function got the same list, not a copy. `append` inside changes it for everybody.'],
      ["['Naga']", 'A function does not get its own copy of a list. `stops` and `tour` are two names for one list.'],
      ['None', 'The function returns None, but we print `tour`, and that is still a list.'] ]),
    fix('Jonas tries out a cheaper plan. The original should stay as it was, so the first line must print `[\'hotel\', \'van\', \'food\']`. Fix the copy.', { start: `costs = ["hotel", "van", "food"]
cheaper = costs
cheaper.remove("hotel")
print(costs)
print(cheaper)`, solution: `costs = ["hotel", "van", "food"]
cheaper = costs.copy()
cheaper.remove("hotel")
print(costs)
print(cheaper)`, hint: 'Line 2 makes a second name, not a second list.', done: 'This bug gives no error. The original is different later, often far away from the line that caused it.', must: [{ has: /cheaper\s*=.*costs/, why: 'The output is right, but make `cheaper` from `costs`, with `.copy()`.' }], mistakes: [
      [/cheaper\s*=\s*costs\s*$/m, '`cheaper = costs` still gives the same list a second name. Write `costs.copy()`.', `costs = ["hotel", "van", "food"]
cheaper = costs
cheaper.remove("hotel")
costs = costs.copy()
print(costs)
print(cheaper)`] ] }),
    read('A copy goes only one level deep', '`.copy()` makes a new outer list or dictionary. The lists **inside** are still shared.\n\n`copy.deepcopy` copies everything, all the way down. Use it when your data has lists inside lists or dictionaries.', `import copy

cast = {"Naga": ["Elif"], "Vigan": ["Marcus"]}
light = cast.copy()
deep = copy.deepcopy(cast)

cast["Naga"].append("Aiko")

print(light["Naga"])
print(deep["Naga"])`),
    read('The default that remembers', 'A default value is made **once**, when Python reads the `def` line. If it is a list, every call shares that one list, and old values stay in it.\n\nUse `None` as the default, and make a new list inside the function.', `def bad(name, cast=[]):
    cast.append(name)
    return cast

def good(name, cast=None):
    if cast is None:
        cast = []
    cast.append(name)
    return cast

print(bad("Elif"), bad("Aiko"))
print(good("Elif"), good("Aiko"))`),
    fix('Each town should start with its own packing list. But the second list also holds the things from the first one. Fix the function.', { start: `def pack(item, box=[]):
    box.append(item)
    return box

naga = pack("wigs")
vigan = pack("lamps")
print(naga)
print(vigan)`, solution: `def pack(item, box=None):
    if box is None:
        box = []
    box.append(item)
    return box

naga = pack("wigs")
vigan = pack("lamps")
print(naga)
print(vigan)`, hint: 'The default should be `None`. Create the list inside.', done: 'This is one of the best known traps in Python. Never use a list, dictionary or set as a default value.', probe: { code: 'mine = ["rope"]\npack("tape", mine)\nprint(mine, pack("glue"))', why: 'Without a box it works. But when a box **is** passed in, `pack` must add to that box. Make a new list only when `box` is None.' }, mistakes: [
      [/box\s*=\s*None(?![\s\S]*\b(if|or)\b)/, 'The default is None now, and None has no `append`. Add `if box is None:` and make a new list there.', `def pack(item, box=None):
    box.append(item)
    return box

naga = pack("wigs")
vigan = pack("lamps")
print(naga)
print(vigan)`] ] }),
    says('This should remove every cancelled booking. What does it print?', `bookings = ["ok", "cancelled", "cancelled", "ok"]
for b in bookings:
    if b == "cancelled":
        bookings.remove(b)
print(bookings)`, [
      ["['ok', 'cancelled', 'ok']", 'Right, one is left. After removing, everything moves one place to the left, and the loop steps over the next item. No error, only a wrong result.'],
      ["['ok', 'ok']", 'That was the plan. But the list gets shorter while the loop walks through it, so the second cancelled booking is skipped.'],
      ["['ok', 'cancelled', 'cancelled', 'ok']", '`remove` does work inside the loop. It takes out the first match, and then the loop skips one item.'] ]),
    write('Do it right. Make a **new** list called `active` with everything that is not `cancelled`, and print it. Then print how many bookings were cancelled.', { start: `bookings = ["Rosa", "cancelled", "cancelled", "Omar", "cancelled"]
`, solution: `bookings = ["Rosa", "cancelled", "cancelled", "Omar", "cancelled"]
active = [b for b in bookings if b != "cancelled"]
print(active)
print(len(bookings) - len(active))`, hint: 'A comprehension with an `if` at the end keeps what you want. The original list still has everything, so you can compare the lengths.', done: 'Build a new list instead of cutting the one you are looping over. It is shorter and it cannot skip anything.', must: [{ has: /\bfor\b/, why: 'The output is right for this list. Go through `bookings`, so it works for any list.' }], mistakes: [
      [/in\s+bookings\s*:[\s\S]*bookings\.remove\(/, 'Removing while you loop skips items. Build a new list with a comprehension.', `bookings = ["Rosa", "cancelled", "cancelled", "Omar", "cancelled"]
for b in bookings:
    if b == "cancelled":
        bookings.remove(b)
print(bookings)
print(3)`] ] }) ] },

  { id: 'python-2-7', title: 'Clear and honest functions', summary: 'No side effects, zero is not nothing', steps: [
    read('A pure function', 'A **pure** function works only with what you pass in, gives an answer with `return`, and changes nothing else. The same input always gives the same answer.\n\nSuch functions can be tested with one line and used anywhere. Keep printing, asking and saving in a few separate places.', `def with_fee(prices, fee):
    return [p + fee for p in prices]

prices = [350, 180]
print(with_fee(prices, 20))
print(prices)`),
    ask('Which one is a pure function?', [
      ['`def left(total, sold): return total - sold`', 'Right. It reads only its two inputs and changes nothing.'],
      ['`def left(sold): return seats["Naga"] - sold`', 'The answer also depends on `seats`, which lives outside. The same call can give another answer tomorrow.'],
      ['`def left(total, sold): print(total - sold)`', 'It shows the number and returns None. No other function can work with it.'],
      ['`def sell(seats, n): seats["Naga"] -= n`', 'It changes the dictionary of whoever called it. That can be what you want, but it is not pure.'] ]),
    fix('`cheapest` gives the right answer, but the second line shows that it also changed the order of the list it was given. Fix the function, so the second line prints `[350, 180, 420]`.', { start: `def cheapest(prices):
    prices.sort()
    return prices[0]

tour = [350, 180, 420]
print(cheapest(tour))
print(tour)`, solution: `def cheapest(prices):
    return min(prices)

tour = [350, 180, 420]
print(cheapest(tour))
print(tour)`, hint: '`.sort()` changes the list itself. `sorted()` and `min()` do not.', done: 'Now you can call it at any time, and nothing else in the program moves.', probe: { code: 'x = [9, 4, 7]\nprint(cheapest(x), x)', why: 'We tried another list, and either the answer was wrong or the list was changed. Read from the list without sorting it.' }, mistakes: [
      [/prices\.sort\(/, '`.sort()` changes the very list you were given. Use `min(prices)`, or `sorted(prices)`, which makes a new list.', `def cheapest(prices):
    prices.sort()
    return min(prices)

tour = [350, 180, 420]
print(cheapest(tour))
print(tour)`] ] }),
    read('Zero is not nothing', 'In an `if`, these all count as false: `0`, `""`, `[]`, `{}` and `None`. That is handy to ask "is the list empty?".\n\nBut `if not price:` cannot tell a price of 0 from a missing price. When 0 is a real value, ask `is None`.', `def show(price):
    if not price:
        return "price missing"
    return f"{price} pesos"

def show_right(price):
    if price is None:
        return "price missing"
    return f"{price} pesos"

print(show(0), "|", show(None))
print(show_right(0), "|", show_right(None))`),
    fix('Children under 5 pay 0 pesos. But here a price of 0 becomes 350, because `or` skips every value that counts as false. The output should be `0`, then `350`.', { start: `def final_price(price=None):
    return price or 350

print(final_price(0))
print(final_price())`, solution: `def final_price(price=None):
    if price is None:
        return 350
    return price

print(final_price(0))
print(final_price())`, hint: 'Use the default 350 only when `price` **is None**.', done: 'A free ticket that costs 350 pesos: no error, but an angry family at the door.', probe: { code: 'print(final_price(200), final_price(0), final_price(None))', why: 'We tried other prices. A given price must come back unchanged, 0 too, and None must become 350.' }, mistakes: [
      [/if\s+(not\s+price|price)\s*:/, '0 counts as false, so this still treats it as missing. Compare with `is None`.', `def final_price(price=None):
    if not price:
        return 350
    return price

print(final_price(0))
print(final_price())`] ] }),
    read('Write down what fits', '**Type hints** say what a function expects and what it gives back. `list[int]` is a list of whole numbers. `int | None` is a number or nothing.\n\nPython does not check them when it runs. They are for people, and for editors such as VS Code, which can warn you while you type.', `def income(sold: list[int], price: int = 350) -> int:
    return sum(sold) * price

def find(names: list[str], name: str) -> int | None:
    if name in names:
        return names.index(name)
    return None

print(income([150, 90]))
print(find(["Elif", "Aiko"], "Marcus"))`),
    says('The hint says `int`, but we pass text. What does this print?', `def double(n: int) -> int:
    return n * 2

print(double("5"))`, [
      ['55', 'Right. Python ignores hints while it runs, and text times 2 is the text twice. A type checker would warn you before you start the program.'],
      ['10', 'A hint does not convert anything. "5" is still text.'],
      ['An error, because "5" is not an int', 'Python does not check hints when the program runs. It continues with the text.'] ]),
    write('Write `free_seats` with type hints. It takes `sold`, a dictionary of town to number, and a `town`. It returns 200 minus the seats sold there, or `None` when the town is not in the dictionary.', { start: `def free_seats(sold: dict[str, int], town: str) -> 
    

tour = {"Naga": 150, "Vigan": 200, "Iloilo": 0}
print(free_seats(tour, "Naga"))
print(free_seats(tour, "Vigan"))
print(free_seats(tour, "Iloilo"))
print(free_seats(tour, "Baguio"))`, solution: `def free_seats(sold: dict[str, int], town: str) -> int | None:
    if town not in sold:
        return None
    return 200 - sold[town]

tour = {"Naga": 150, "Vigan": 200, "Iloilo": 0}
print(free_seats(tour, "Naga"))
print(free_seats(tour, "Vigan"))
print(free_seats(tour, "Iloilo"))
print(free_seats(tour, "Baguio"))`, hint: 'The result is `int | None`. Check whether the town is in the dictionary first.', done: 'Sold out is 0, unknown is None. Whoever calls this can tell them apart.', probe: { code: 'print(free_seats({"Cebu": 1}, "Cebu"), free_seats({}, "Cebu"))', why: 'We tried other towns, and some answers were different. Work it out from `sold` and `town`.' }, must: [{ has: /->\s*(int\s*\|\s*None|None\s*\|\s*int|Optional\[int\])/, why: 'It works. Now finish the hint: the function returns `int | None`.' }], mistakes: [
      [/if\s+not\s+sold(\.get\(\s*town\s*\)|\[town\])\s*:|if\s+sold\.get\(\s*town\s*\)\s*:/, 'Iloilo sold 0 seats, and 0 counts as false, so Iloilo is treated as unknown. Use `if town not in sold`.', `def free_seats(sold: dict[str, int], town: str) -> int | None:
    if not sold.get(town):
        return None
    return 200 - sold[town]

tour = {"Naga": 150, "Vigan": 200, "Iloilo": 0}
print(free_seats(tour, "Naga"))
print(free_seats(tour, "Vigan"))
print(free_seats(tour, "Iloilo"))
print(free_seats(tour, "Baguio"))`],
      [/\.get\(\s*town\s*,\s*0\s*\)/, 'With a default of 0, an unknown town looks like an empty hall with 200 free seats. Return None for it.', `def free_seats(sold: dict[str, int], town: str) -> int | None:
    return 200 - sold.get(town, 0)

tour = {"Naga": 150, "Vigan": 200, "Iloilo": 0}
print(free_seats(tour, "Naga"))
print(free_seats(tour, "Vigan"))
print(free_seats(tour, "Iloilo"))
print(free_seats(tour, "Baguio"))`] ] }) ] },
] }
