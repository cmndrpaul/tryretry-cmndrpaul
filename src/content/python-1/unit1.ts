import { ask, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'

export const unit1: Unit = { title: 'Your first programs', lessons: [
  { id: 'python-1-1', title: 'Printing and text', summary: 'Tell the computer to show something', steps: [
    read('A program is a list of instructions', 'Python reads your instructions from top to bottom and does them one at a time.\n\n`print()` shows something on the screen. Text goes between quotes, so Python knows it is text and not a command. Press Run.', 'print("Good morning!")\nprint("The cafe is open.")'),
    ask('What do the quotes in `print("Hello")` do?', [
      ['They mark `Hello` as text', 'Right. Everything between the quotes is taken as it is. The quotes are not printed.'],
      ['They make the text appear in quotes on the screen', 'The quotes only tell Python where the text starts and ends. The screen shows Hello without them.'],
      ['They are decoration and can be left out', 'Without quotes, Python looks for something named Hello and stops with an error.'] ]),
    gap('Show the word Welcome.', '___(___)', 'print, brackets, and the text in quotes.', [
      [['print', 'print shows a value.'], ['Print', 'Capital letters count in Python. The command is `print`, all in small letters.'], ['show', 'Python has no command called show. It is called `print`.']],
      [['"Welcome"', 'Text needs quotes.'], ['Welcome', 'Without quotes, Python looks for a variable called Welcome.'], ['"Welcome', 'The closing quote is missing, so Python does not know where the text ends.']] ]),
    write('Print two lines. The first says `Iced latte`, the second says `Ready for pickup`.', { solution: 'print("Iced latte")\nprint("Ready for pickup")', hint: 'Use one print for each line.', done: 'Every print starts a new line.', mistakes: [
      [/print\([^)\n]*Iced latte Ready/, 'That puts everything on one line. Use a second `print` for the second line.', 'print("Iced latte Ready for pickup")'] ] }),
    read('Notes for people', 'Python ignores everything after a `#`. Use such **comments** to explain why something is there.\n\nWith a comma, `print` shows several values on one line and puts a space between them.', '# This is the greeting for the screen at the door\nprint("Table", 4)\nprint("Table", 4, "is free")'),
    says('What does this program print?', 'print("Order", 12)\n# print("Order", 13)', [
      ['Order 12', 'Right. The second line is a comment, so Python skips it.'],
      ['Order 12, Order 13', 'The second line starts with `#`. That makes it a note, and it does not run.'],
      ['Order, 12', 'The comma in the brackets separates two values. On the screen there is only a space between them.'] ]),
    fix('This program should print `Thank you` and then `See you tomorrow`. Fix both mistakes.', { start: 'print("Thank you)\nPrint("See you tomorrow")', solution: 'print("Thank you")\nprint("See you tomorrow")', hint: 'Check the quotes in line 1 and the first letter in line 2.', done: 'You fixed a missing quote and a wrong capital letter. These two are the most common first errors.' }) ] },

  { id: 'python-1-2', title: 'Variables', summary: 'Give a value a name and use it again', steps: [
    read('A name for a value', 'A **variable** is a name that holds a value. The `=` sign means "put the value on the right into the name on the left".\n\nUse the name without quotes to get the value back.', 'drink = "Barako"\nprice = 95\n\nprint(drink)\nprint(price)'),
    says('What does this print?', 'size = "large"\nprint("size")', [
      ['size', 'Right. Inside quotes it is just the word size. The variable is not used.'],
      ['large', 'You would get large from `print(size)`. With quotes, Python prints the word itself.'],
      ['"size"', 'The quotes mark the text. They do not appear on the screen.'] ]),
    read('Values can change', 'Give the same name a new value and the old one is gone. The right side is worked out first, so a variable can use its own old value.', 'stock = 10\nstock = stock - 3\nprint(stock)\n\n# A shorter way to write the same thing\nstock -= 3\nprint(stock)'),
    says('What is printed at the end?', 'cups = 5\ncups = cups + 2\ncups = cups * 2\nprint(cups)', [
      ['14', 'Right. 5 + 2 is 7, and 7 times 2 is 14. Each line uses the value from the line before.'],
      ['5', 'That was only the first value. Two later lines replaced it.'],
      ['9', 'That is 5 + 2 * 2. Here the addition was already finished and stored before the multiplication.'],
      ['10', 'That skips the line that adds 2.'] ]),
    ask('Which name works for a variable?', [
      ['`total_price`', 'Right. Small letters with underscores between words is the normal Python style.'],
      ['`total price`', 'A name cannot contain a space. Use an underscore.'],
      ['`2nd_price`', 'A name cannot start with a digit. `price_2` would work.'],
      ['`total-price`', 'Python reads the dash as minus: total minus price.'] ]),
    order('Put the lines in order so the program prints 180.', 'A variable must have a value before you use it.', [
      ['price = 90', 'Start with the price. The next line needs it.'],
      ['total = price * 2', 'The total is worked out from the price, so it comes after it.'],
      ['print(total)', 'Print last, when the total exists.'] ]),
    write('Store `Ube Latte` in a variable called `drink` and `165` in a variable called `price`. Then print them on one line, like this: `Ube Latte 165`.', { solution: 'drink = "Ube Latte"\nprice = 165\nprint(drink, price)', hint: 'Three lines: two variables and one print with a comma.', done: 'Now the values have names, and you can use them as often as you like.', must: [{ has: /\bdrink\s*=/, why: 'The output is right, but the task asks for a variable called `drink`.' }, { has: /\bprice\s*=/, why: 'The output is right, but the task asks for a variable called `price`.' }], mistakes: [
      [/print\(\s*["']drink["']/, 'With quotes you print the word drink. Remove the quotes to print what the variable holds.', 'drink = "Ube Latte"\nprice = 165\nprint("drink", price)'] ] }) ] },

  { id: 'python-1-3', title: 'Numbers and math', summary: 'Add, divide, round and find what is left', steps: [
    read('Python as a calculator', 'Use `+`, `-`, `*` and `/`. Multiplication and division go first, and brackets change that, as in school.\n\nA whole number is called an **int**. A number with a decimal point is a **float**. Division with `/` always gives a float.', 'print(120 + 95 * 2)\nprint((120 + 95) * 2)\nprint(10 / 2)'),
    says('What does this print?', 'print(10 + 6 / 2)', [
      ['13.0', 'Right. 6 / 2 goes first and gives 3.0, a float. So the sum is a float too.'],
      ['8.0', 'That would be (10 + 6) / 2. Without brackets, the division goes first.'],
      ['13', 'The value is right, but `/` always gives a float, so Python shows 13.0.'] ]),
    read('Whole parts and what is left', '`//` divides and keeps only the whole part. `%` gives what is left over. Together they answer questions like "how many full boxes, and how many loose ones?"\n\n`round(x, 2)` rounds to 2 decimals.', 'buns = 20\nprint(buns // 6)\nprint(buns % 6)\nprint(round(100 / 3, 2))'),
    gap('A box holds 6 muffins. Show how many full boxes you get from 50, and then how many muffins are left.', 'print(50 ___ 6)\nprint(50 ___ 6)', '8 full boxes, and 2 muffins left.', [
      [['//', 'It keeps the whole part.'], ['/', 'That gives 8.333..., and a third of a box is not a full box.'], ['%', 'That gives what is left over, which is the second question.']],
      [['%', 'It gives the rest.'], ['//', 'That is the number of full boxes again.'], ['-', 'That only takes away one box of 6.']] ]),
    ask('A number `n` is even when...', [
      ['`n % 2` is 0', 'Right. Nothing is left over when you divide an even number by 2.'],
      ['`n / 2` is 0', 'That is only true when n itself is 0.'],
      ['`n // 2` is 1', 'That is true for 2 and 3 only.'] ]),
    write('Four friends share a bill of `1250` pesos. Print what each one pays.', { solution: 'print(1250 / 4)', hint: 'One division inside print.', done: '312.5 each. The result has a decimal point because `/` always gives a float.', mistakes: [
      [/\/\//, '`//` throws away the half peso. Use a single `/`.', 'print(1250 // 4)'] ] }),
    write('A bill is `899` pesos, and the tip is 12 percent of it. Print the tip, rounded to 2 decimals.', { start: 'bill = 899\n', solution: 'bill = 899\nprint(round(bill * 0.12, 2))', hint: '12 percent is 0.12. Put the math inside round(..., 2).', done: '107.88 pesos. Round only at the end, so you do not lose centavos on the way.', mistakes: [
      [/\*\s*12\b/, 'That is 12 times the bill. For 12 percent, multiply by 0.12.', 'bill = 899\nprint(round(bill * 12, 2))'],
      [/bill\s*\*\s*1\.12/, 'That is the bill and the tip together. The task asks for the tip only.', 'bill = 899\nprint(round(bill * 1.12, 2))'] ] }) ] },

  { id: 'python-1-4', title: 'Working with text', summary: 'Build sentences and ask questions', steps: [
    read('Text with values inside', 'Put an `f` before the quote, and anything in `{ }` is replaced by its value. This is called an **f-string**.\n\nAdd `:.2f` to show exactly 2 decimals, which is what you want for money.', 'name = "Mika"\ntotal = 185.5\nprint(f"Hi {name}, your total is {total:.2f}")'),
    says('What does this print?', 'item = "Bagel"\nprint("One {item}")', [
      ['One {item}', 'Right. The `f` is missing, so the curly brackets are just characters.'],
      ['One Bagel', 'That needs an `f` before the quote: `f"One {item}"`.'],
      ['One item', 'Without the `f`, Python prints the text exactly as it is, brackets included.'] ]),
    gap('Print `2 x Muffin` using the variables.', 'count = 2\nitem = "Muffin"\nprint(___"{count} x ___")', 'The f switches the curly brackets on.', [
      [['f', 'It makes this an f-string.'], ['s', 'There is no s-string. The letter is `f`, for format.'], ['+', 'Plus joins two texts, but there is only one here.']],
      [['{item}', 'Curly brackets insert the value.'], ['item', 'Without curly brackets, you print the word item.'], ['(item)', 'Round brackets are normal characters inside text. Use curly ones.']] ]),
    read('Text can change itself', 'Text has its own tools, called **methods**. Write a dot after the value, then the name of the tool.\n\n`len()` counts the characters.', 'code = "  save10 "\nprint(code.strip().upper())\nprint("mika reyes".title())\nprint(len("latte"))\nprint("latte".replace("t", "d"))'),
    read('Ask the person', '`input()` shows a question and waits for an answer. The answer is **always text**, even when it looks like a number. Turn it into a number with `int()`.\n\nHere we typed the answer 3 for you.', 'answer = input("How many cups? ")\ncups = int(answer)\nprint(cups * 95)', { inputs: ['3'] }),
    says('The person types 5. What does this print?', 'n = input("Number: ")\nprint(n * 2)', [
      ['Number: 5, 55', 'Right. `n` is the text "5", and text times 2 is the text twice.'],
      ['Number: 5, 10', 'For 10 you need a number. Use `int(input(...))` first.'],
      ['Number: 5, n2', '`n` has no quotes, so its value is used, not its name.'] ], { inputs: ['5'] }),
    write('Ask `Name? ` and then `Cups? `. Each cup costs 95. Print one line like `Mika pays 285`.', { inputs: ['Mika', '3'], solution: 'name = input("Name? ")\ncups = int(input("Cups? "))\nprint(f"{name} pays {cups * 95}")', hint: 'Two inputs. The second one needs int() around it.', done: 'Your program now talks to a person. That is a real, working app.', mistakes: [
      [/cups\s*=\s*input[^\n]*\n(?![\s\S]*\bint\()/, '`input()` gives text, so `cups * 95` repeats the text 95 times. Put `int()` around the input.', 'name = input("Name? ")\ncups = input("Cups? ")\nprint(f"{name} pays {cups * 95}")'] ] }) ] },
] }
