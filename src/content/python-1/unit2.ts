import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

export const unit2: Unit = { title: 'Making decisions', lessons: [
  { id: 'python-1-5', title: 'If this, then that', summary: 'Run code only when something is true', steps: [
    read('Choose what happens', '`if` runs the lines below it only when the condition is true. `else` covers every other case.\n\nThe lines that belong to it start with **4 spaces**. The colon at the end is required.', 'total = 620\n\nif total >= 500:\n    print("Free delivery")\nelse:\n    print("Delivery is 49")\n\nprint("Thank you")'),
    ask('Which sign checks whether two values are equal?', [
      ['`==`', 'Right. Two signs compare. One sign stores a value.'],
      ['`=`', 'A single `=` puts a value into a variable. It does not ask a question.'],
      ['`=>`', 'Python has no `=>`. "At least" is written `>=`.'],
      ['`!=`', 'That checks the opposite: not equal.'] ]),
    says('What does this print?', 'stock = 0\nif stock > 0:\n    print("In stock")\nprint("Checked")', [
      ['Checked', 'Right. The condition is false, so the indented line is skipped. The last line is not indented, so it always runs.'],
      ['In stock, Checked', '0 is not greater than 0, so the indented line is skipped.'],
      ['In stock', 'It is the other way round. The indented line is skipped, and the last one runs.'] ]),
    read('More than two cases', '`elif` means "otherwise, if". Python checks from the top and runs only the **first** block that fits. So put the strictest rule first.', 'score = 82\n\nif score >= 90:\n    print("Excellent")\nelif score >= 75:\n    print("Passed")\nelse:\n    print("Try again")'),
    says('What does this print?', 'total = 1200\nif total >= 500:\n    print("5% off")\nelif total >= 1000:\n    print("10% off")', [
      ['5% off', 'Right. 1200 is at least 500, so the first block runs and Python stops looking. The order of the rules is a mistake here.'],
      ['10% off', 'It would, if this rule came first. Python stops at the first condition that is true.'],
      ['5% off, 10% off', 'With `elif`, at most one block runs.'] ]),
    fix('Big orders should get the bigger discount. Fix the order of the rules, so a total of 1200 prints `10% off`.', { start: 'total = 1200\nif total >= 500:\n    print("5% off")\nelif total >= 1000:\n    print("10% off")\nelse:\n    print("No discount")', solution: 'total = 1200\nif total >= 1000:\n    print("10% off")\nelif total >= 500:\n    print("5% off")\nelse:\n    print("No discount")', hint: 'The strictest rule goes first.', done: 'Rules are checked from top to bottom, so the order is part of the logic.', must: [{ has: /elif/, why: 'It prints the right line for 1200, but the other rules must still work. Keep the `elif` and the `else`.' }, { has: />=\s*1000[\s\S]*>=\s*500/, why: 'The rule for 1000 must be checked before the rule for 500.' }] }),
    write('A person types their age. Print `Adult ticket` for 18 and older, `Child ticket` for everyone else. Ask with `Age? `.', { inputs: ['18'], solution: 'age = int(input("Age? "))\nif age >= 18:\n    print("Adult ticket")\nelse:\n    print("Child ticket")', hint: '"18 and older" includes 18 itself.', done: 'It is right at the edge too. Always test the exact limit, because that is where most rules break.', must: [{ has: /else\s*:/, why: 'Children need a ticket too. Add an `else` that prints `Child ticket`.' }], mistakes: [
      [/>\s*18/, '`> 18` leaves out people who are exactly 18. Use `>=`.', 'age = int(input("Age? "))\nif age > 18:\n    print("Adult ticket")\nelse:\n    print("Child ticket")'] ] }) ] },

  { id: 'python-1-6', title: 'Combining conditions', summary: 'and, or, not, and true or false values', steps: [
    read('Two conditions at once', '`and` needs both sides to be true. `or` needs at least one. `not` turns true into false.\n\nThe result is a **bool**: `True` or `False`, with a capital letter. You can store it like any other value.', 'member = True\ntotal = 450\n\nprint(member and total >= 500)\nprint(member or total >= 500)\nprint(not member)'),
    says('What does this print?', 'is_open = True\nseats = 0\nprint(is_open and seats > 0)', [
      ['False', 'Right. The café is open, but there are no seats. `and` needs both.'],
      ['True', 'Only one side is true. That is enough for `or`, not for `and`.'],
      ['0', '`seats > 0` is a question, so its answer is True or False, not a number.'] ]),
    gap('Delivery is free for members, or for anyone who spends 1000 or more.', 'member = False\ntotal = 1000\nif member ___ total ___ 1000:\n    print("Free delivery")', 'One of the two reasons is enough.', [
      [['or', 'Either reason is enough.'], ['and', 'Then only members who also spend 1000 would get it.'], ['not', 'That turns a value around. It does not connect two conditions.']],
      [['>=', '1000 itself counts.'], ['>', 'That leaves out a total of exactly 1000.'], ['==', 'Then only a total of exactly 1000 would count.']] ]),
    ask('You want to check that `size` is small or medium. Which line is right?', [
      ['`if size == "small" or size == "medium":`', 'Right. Each side of `or` must be a full question.'],
      ['`if size == "small" or "medium":`', 'This is always true. Python reads the right side alone, and text that is not empty counts as true. It gives no error, so it is easy to miss.'],
      ['`if size == "small" and size == "medium":`', 'A size cannot be both at once, so this is never true.'] ]),
    read('A value from a small list', '`in` checks whether something is in a list or a text. It is shorter than many `or`s.', 'size = "medium"\nprint(size in ["small", "medium"])\nprint("@" in "mika@example.com")'),
    fix('Weekend prices are for Saturday and Sunday only. This prints `Weekend price` even on Monday. Fix it, so Monday prints `Normal price`.', { start: 'day = "Monday"\nif day == "Saturday" or "Sunday":\n    print("Weekend price")\nelse:\n    print("Normal price")', solution: 'day = "Monday"\nif day == "Saturday" or day == "Sunday":\n    print("Weekend price")\nelse:\n    print("Normal price")', hint: 'Write a full comparison on both sides of `or`, or use `in`.', done: 'That bug gives no error message at all. You found it by checking the result.', must: [{ has: /\bif\b.*(\bor\b|\bin\b)/, why: 'Monday works now, but Saturday and Sunday must both still get the weekend price.' }] }),
    write('A loan is approved when `income` is at least 20000 **and** `debts` is 0. Print `Approved` or `Declined`.', { start: 'income = 25000\ndebts = 1\n', solution: 'income = 25000\ndebts = 1\nif income >= 20000 and debts == 0:\n    print("Approved")\nelse:\n    print("Declined")', hint: 'Connect two comparisons with `and`, then add an else.', done: 'This is how real decision systems start: clear rules, joined with and and or.', must: [{ has: /income\s*>=?\s*\d/, why: 'It prints Declined, but it never checks the income. Compare `income` with 20000 too.' }, { has: /else/, why: 'Both answers must be possible. Use an `if` and an `else`.' }], mistakes: [
      [/\bor\b/, 'With `or`, one of the two is enough, so someone with debts gets approved. Both rules must hold.', 'income = 25000\ndebts = 1\nif income >= 20000 or debts == 0:\n    print("Approved")\nelse:\n    print("Declined")'],
      [/debts\s*=\s*0/, 'A single `=` stores a value. Use `==` to compare.', 'income = 25000\ndebts = 1\nif income >= 20000 and debts = 0:\n    print("Approved")\nelse:\n    print("Declined")'] ] }) ] },
] }

export const unit3: Unit = { title: 'Lists and loops', lessons: [
  { id: 'python-1-7', title: 'Lists', summary: 'Keep many values in one variable', steps: [
    read('Many values, one name', 'A **list** holds values in order, in square brackets. Each has a position, called an **index**, and counting starts at **0**.\n\n`[-1]` gives the last one.', 'queue = ["Ana", "Ben", "Carla"]\nprint(queue[0])\nprint(queue[2])\nprint(queue[-1])\nprint(len(queue))'),
    says('What does this print?', 'prices = [95, 120, 165]\nprint(prices[1])', [
      ['120', 'Right. Position 0 is 95, so position 1 is the second value.'],
      ['95', 'That is position 0. Python starts counting at 0.'],
      ['[120]', 'Square brackets after a name take out one value. You get the value itself, not a list.'] ]),
    read('Lists can grow and shrink', '`append` adds one value at the end. `remove` takes out the first match. You can also replace a value by its position.', 'order = ["Latte", "Bagel"]\norder.append("Muffin")\norder.remove("Bagel")\norder[0] = "Iced latte"\nprint(order)'),
    gap('Add Dina to the end of the queue, then show how many people wait.', 'queue = ["Ana", "Ben"]\nqueue.___("Dina")\nprint(___(queue))', 'append adds, len counts.', [
      [['append', 'It adds at the end.'], ['add', 'Lists have no `add`. That one belongs to sets.'], ['remove', 'That takes a value out, and Dina is not in the list yet.']],
      [['len', 'It counts the values.'], ['count', '`count` needs a dot and tells how often one value appears. For the length, use `len`.'], ['sum', 'sum adds numbers. These are names.']] ]),
    read('Quick answers about numbers', '`sum`, `max` and `min` work on a whole list. `sorted` gives a new list in order and leaves the old one as it was.', 'sales = [450, 120, 890, 300]\nprint(sum(sales))\nprint(max(sales))\nprint(sorted(sales))\nprint(sum(sales) / len(sales))'),
    ask('This stops with an IndexError. Why?', [
      ['The last position is 2, not 3', 'Right. Three values have the positions 0, 1 and 2.'],
      ['Lists cannot hold text', 'They can hold anything, even a mix.'],
      ['The list must be sorted first', 'Order does not matter for looking up a position.'] ], { code: 'menu = ["Latte", "Mocha", "Tea"]\nprint(menu[3])' }),
    write('Add `720` to the list. Then print the total, and on the next line the highest sale.', { start: 'sales = [450, 610, 380]\n', solution: 'sales = [450, 610, 380]\nsales.append(720)\nprint(sum(sales))\nprint(max(sales))', hint: 'Use append first, then sum and max.', done: '2160 in total, with 720 as the best sale.', mistakes: [
      [/sales\s*=\s*sales\.append/, '`append` changes the list itself and gives back nothing. Do not store its result: write only `sales.append(720)`.', 'sales = [450, 610, 380]\nsales = sales.append(720)\nprint(sum(sales))'] ] }) ] },

  { id: 'python-1-8', title: 'For loops', summary: 'Do something for every item', steps: [
    read('Once for each item', 'A `for` loop goes through a list and runs the indented lines once for every value. The name after `for` holds the current value.', 'orders = ["Latte", "Mocha", "Tea"]\n\nfor item in orders:\n    print(f"Making one {item}")\n\nprint("All done")'),
    says('How often does this print `Hi`?', 'names = ["Ana", "Ben", "Carla"]\nfor n in names:\n    print("Hi")', [
      ['Hi, Hi, Hi', 'Right. Once for each of the three names.'],
      ['Hi', 'The print is inside the loop, so it runs for every name.'],
      ['Hi, Hi', 'The list has three names. Counting starts at 0, but there are still three of them.'] ]),
    read('Collect as you go', 'Start a variable **before** the loop, change it **inside** the loop, and use it **after** the loop. With this pattern you can count, add up and search.', 'sales = [450, 120, 890]\ntotal = 0\n\nfor s in sales:\n    total += s\n\nprint(total)'),
    order('Count how many prices are over 100.', 'Counter first, loop, condition, add one, then print.', [
      ['count = 0', 'The counter must exist before the loop starts.'],
      ['for p in [95, 120, 165]:', 'The loop comes next and gives one price at a time.'],
      ['    if p > 100:', 'Inside the loop, check the price.'],
      ['        count += 1', 'Only prices that pass the check are counted.'],
      ['print(count)', 'Print after the loop, when the count is complete.'] ]),
    read('Count with range', '`range(5)` gives 0, 1, 2, 3, 4. `range(1, 6)` gives 1 to 5: the last number is **not** included.', 'for n in range(1, 4):\n    print(f"Table {n}")'),
    says('What does this print?', 'for n in range(2, 5):\n    print(n)', [
      ['2, 3, 4', 'Right. It starts at 2 and stops before 5.'],
      ['2, 3, 4, 5', 'range stops before its second number.'],
      ['2, 5', 'The two numbers are the start and the end, not a list of values.'] ]),
    fix('This should print the total once, at the end. It prints after every step. Fix it.', { start: 'total = 0\nfor price in [95, 120, 165]:\n    total += price\n    print(total)', solution: 'total = 0\nfor price in [95, 120, 165]:\n    total += price\nprint(total)', hint: 'Which lines should repeat? Only those are indented.', done: 'The spaces decide what repeats.' }),
    write('Print every price that is **under 150**, each on its own line, with ` pesos` after it.', { start: 'prices = [95, 180, 120, 150, 60]\n', solution: 'prices = [95, 180, 120, 150, 60]\nfor p in prices:\n    if p < 150:\n        print(f"{p} pesos")', hint: 'An if inside a for. The print gets 8 spaces.', done: 'A loop with a condition inside: you just wrote a filter.', must: [{ has: /for\b/, why: 'Use a `for` loop, so it works for a list of any length.' }], mistakes: [
      [/<=\s*150/, '150 is not under 150. Use `<`.', 'prices = [95, 180, 120, 150, 60]\nfor p in prices:\n    if p <= 150:\n        print(f"{p} pesos")'] ] }) ] },

  { id: 'python-1-9', title: 'While loops', summary: 'Repeat until something changes', steps: [
    read('Repeat while it is true', 'Use `for` when you know what to go through. Use `while` when you only know when to **stop**.\n\nSomething inside the loop must change, or it never ends.', 'stock = 3\nwhile stock > 0:\n    print(f"{stock} left")\n    stock -= 1\nprint("Sold out")'),
    says('What does this print?', 'n = 1\nwhile n < 20:\n    n = n * 3\nprint(n)', [
      ['27', 'Right. 1, 3, 9, 27. The loop stops once n is no longer under 20.'],
      ['9', 'With 9 the condition is still true, so the loop runs once more.'],
      ['18', 'n is multiplied by 3 each time, so it goes 1, 3, 9, 27.'],
      ['20', 'The loop does not stop at 20 exactly. It checks the condition once per round.'] ]),
    ask('Why does this program never stop?', [
      ['`n` never changes, so the condition stays true', 'Right. Add `n -= 1` inside the loop.'],
      ['`while` must be written with a capital W', 'Python words are written in small letters, apart from True, False and None.'],
      ['5 is too large', 'The size does not matter. With any number above 0, it would run forever.'] ], { code: 'n = 5\nwhile n > 0:\n    print(n)' }),
    read('Leave early', '`break` leaves the loop at once. Together with `while True`, it asks again until the answer is good.\n\nHere the person first types abc, then 4.', 'while True:\n    answer = input("How many? ")\n    if answer.isdigit():\n        break\n    print("Please type a number")\n\nprint(f"{answer} it is")', { inputs: ['abc', '4'] }),
    gap('Keep asking until the person types stop.', 'while ___:\n    word = input("Next item: ")\n    if word == "stop":\n        ___\n    print(f"Added {word}")', 'It runs forever, until break ends it.', [
      [['True', 'The loop has no end of its own.'], ['true', 'It needs a capital letter: `True`.'], ['word', '`word` has no value before the first round.']],
      [['break', 'It leaves the loop.'], ['stop', 'Python has no command called stop.'], ['print', 'That would not end the loop.']] ], { inputs: ['Tea', 'stop'] }),
    write('You save 300 pesos a week and want at least 1000. Print how many weeks it takes. Use a `while` loop.', { start: 'saved = 0\nweeks = 0\n', solution: 'saved = 0\nweeks = 0\nwhile saved < 1000:\n    saved += 300\n    weeks += 1\nprint(weeks)', hint: 'Repeat while there is less than 1000. Each round adds 300 pesos and 1 week.', done: '4 weeks. After 3 weeks you have only 900.', must: [{ has: /while\b/, why: 'The answer is right, but the task is to let a `while` loop find it.' }], mistakes: [
      [/print\(saved\)/, 'That prints the money. The question is how many weeks.', 'saved = 0\nweeks = 0\nwhile saved < 1000:\n    saved += 300\n    weeks += 1\nprint(saved)'] ] }) ] },
] }
