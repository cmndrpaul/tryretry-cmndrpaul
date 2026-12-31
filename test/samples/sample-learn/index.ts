import { chain } from '../../../src/content/chain.ts'
import { check, gap, read, says, write } from '../../../src/content/make.ts'
import type { Course } from '../../../src/content/types.ts'

/** A small course for the tests only. It is not in the app. */
const homes = `size,rooms,age,price\n${Array.from({ length: 60 }, (_, i) => { const size = 28 + ((i * 37) % 90), rooms = 1 + Math.floor(size / 32), age = (i * 13) % 40; return `${size},${rooms},${age},${size * 52 + rooms * 300 - age * 18 + ((i * 71) % 200)}` }).join('\n')}\n`
const start = 'import pandas as pd\nfrom sklearn.linear_model import LinearRegression\nfrom sklearn.model_selection import train_test_split\n\nhomes = pd.read_csv("homes.csv")\nX = homes[["size", "rooms", "age"]]\ny = homes["price"]\n'
const course: Course = {
  id: 'sample-learn', title: 'Sample: predictions', lang: 'python', dbs: {}, blurb: 'For the tests.', outcomes: [],
  packages: ['pandas', 'scikit-learn'], files: { 'homes.csv': homes },
  units: [{ title: 'Predictions', lessons: [
    { id: 'sample-learn-1', title: 'Guess a rent', summary: 'Learn from examples', steps: [
      read('Learn, then predict', 'A model learns from rows with a known answer. `fit` learns, `predict` answers.', `${start}\nmodel = LinearRegression().fit(X, y)\nnew = pd.DataFrame({"size": [50], "rooms": [2], "age": [10]})\nprint(model.predict(new).round())`),
      says('What does this print?', `${start}X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25)\nprint(len(X_test))`, [
        ['15', 'Right. A quarter of 60 rows is kept for the test.'], ['45', 'Those are the rows to learn from.'], ['60', 'That is the whole table.'] ]),
      gap('Let the model learn from the training rows only.', `${start}X_train, X_test, y_train, y_test = train_test_split(X, y, random_state=1)\nmodel = LinearRegression().fit(___)\nprint(model.score(X_test, y_test) > 0.9)`, 'The test rows stay unseen, so the score is honest.', [
        [['X_train, y_train', 'The rows it may see.'], ['X_test, y_test', 'Then it is tested on rows it already knows.'], ['X_train', 'It also needs the answers, `y_train`.']] ]),
      write('Split with `random_state=1`, learn from the training rows, and print the score on the test rows with 2 decimals.', { start: `${start}\n`, solution: `${start}\nX_train, X_test, y_train, y_test = train_test_split(X, y, random_state=1)\nmodel = LinearRegression()\nmodel.fit(X_train, y_train)\nprint(round(model.score(X_test, y_test), 2))`, hint: 'Split, fit, score, in this order.', done: 'A score near 1 means that the guesses are close.', must: [{ has: /score\(\s*X_test/, why: 'Measure on the test rows. The training rows make every model look good.' }], mistakes: [
        [/^(?![\s\S]*\.fit\()/, 'The model has not learned anything yet. Call `fit` before `score`.', `${start}\nX_train, X_test, y_train, y_test = train_test_split(X, y, random_state=1)\nprint(LinearRegression().score(X_test, y_test))`] ] }) ] },
    { id: 'sample-learn-build', title: 'Build: the rent helper', summary: 'A function that guesses', project: true, file: 'rent.py', built: 'rent helper', ending: 'print("A home of 50 square meters:", guess(50, 2, 10))', proof: { has: 'A home of 50 square meters:' }, steps: chain('', [
      { t: 'build', q: 'Learn from all rows of `homes.csv`, and write `guess(size, rooms, age)`. It returns the predicted price as a whole number.', start: '', solution: `${start.replace('from sklearn.model_selection import train_test_split\n', '')}\nmodel = LinearRegression().fit(X, y)\n\ndef guess(size, rooms, age):\n    row = pd.DataFrame({"size": [size], "rooms": [rooms], "age": [age]})\n    return int(round(model.predict(row)[0]))`, hint: 'Make a table with one row, and take the first answer.', done: 'A model behind a small function is easy to use from other programs.', demo: 'print(guess(50, 2, 10))', checks: [
        check('guess answers with a whole number', 'It must return an `int`.', 'print(type(guess(50, 2, 10)).__name__)', 'def guess(size, rooms, age):\n    return 52.5'),
        check('guess uses what the model learned', 'We tried it with other homes, and the answers were not those of a linear model.', 'print(guess(30, 1, 5), guess(90, 3, 30))', 'def guess(size, rooms, age):\n    return size * 50') ] } ]) } ] }],
}
export default course
