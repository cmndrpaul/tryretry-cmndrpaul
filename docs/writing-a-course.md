# Writing a course

One course is one folder, `src/content/<id>/`, whose `index.ts` has a `Course` as its default export. Folders are found by themselves, so nothing needs to be registered. The id, title and the promise of what gets built must match the card in `src/content/catalog.ts`. Read a finished course before you start: `sql-2` for databases, `python-1` for programs. Read `src/content/types.ts`, `make.ts`, `chain.ts`, and the grader for your language. For HTML, JavaScript, React and servers, read `docs/web-courses.md` too.

A Python course that uses NumPy, pandas, matplotlib, SciPy, scikit-learn, sqlite3 or data files also follows `docs/data-courses.md`.

## What every course must do

- Make a person able to do the thing at work. Teach what professionals use and the mistakes that really happen, above all the silent ones that give a wrong answer without an error. Do not fill lessons with trivia or definitions.
- Have about 18 lessons in 4 to 6 units, plus one mid-course `project: true` lesson with 5 to 7 realistic questions and little help (it can come just before the last unit), and one final lesson `<id>-build`, `project: true`, with `file`, `built` and mostly `build` steps. Capstone courses (`*-project`) may have 10 to 12 lessons and spend most of them building.
- Have at least 105 exercises (steps that are not `read`), and in more than half of them the learner writes code (`write`, `fix`, `build`). Capstones: at least 70. A normal lesson has 6 to 8 steps: 2 or 3 short `read` steps, each followed by practice, going from recognizing to writing.
- Build up. A lesson uses only what this course, or the courses before it, already taught. State in the blurb what to know first. Later exercises mix in earlier ideas.
- Use one believable world (a clinic, a delivery company, a school) with realistic, varied names and numbers. Every person and company is made up. No "foo", "test1" or placeholder data. Never reuse the world of another course: sql-1 café and library, sql-2 outdoor shop, postgresql-1 clinic, mysql-1 online shop and gym members, python-1 cashier.
- Lesson ids are `<id>-1`, `<id>-2` and so on, then `<id>-project` and `<id>-build`.

Good to know: in a `match` step each answer belongs to one row only. A `sessions` picture (see `types.ts` and `postgresql-2`) shows two people working at the same time, and `files` gives a Python exercise files to work with (see `python-2`).

## The final build

`chain('', [...])` feeds each `build` step everything before it. Every step adds one meaningful piece. The finished file must run from nothing, and must be something to show an employer. For text languages give the lesson `proof: { inputs, has }`: a line that the finished file really prints. `ending` holds the last lines of the file, such as a demo run. `checks` test behaviour, not spelling: each `example` is a believable wrong build that fails exactly that check first.

## Explanations

This is the heart of the app: people get unlimited tries, and every wrong answer says what happened.

- Every wrong option says why it is wrong in terms of what would really happen, not "Incorrect".
- Every `write` and `fix` has a `hint` that points without solving, a `done` that adds something, and `mistakes` for the 1 to 3 errors people really make. Each has a pattern, an explanation, and an example that the tests run. The first pattern that matches wins, so put the specific ones first, and make sure a pattern cannot match a correct answer written another way.
- Never state a number, output or error message that you did not run. Print real results and compare them with every sentence that mentions them.
- If two solutions are both right, both must pass. Ask for exact names, order and rounding when the check needs them. Use `ordered` only when the task states a complete order without ties.

## Words

- Plain, warm, short sentences. The reader may not be a native speaker. Say "you". No jargon before it is explained, no idioms, no jokes at the learner's expense, no hype.
- No em dashes, no exclamation marks, no emoji, no "simply", "just" or "easy". Straight quotes only. Bold for the one word that matters, backticks for code.
- A `read` body has at most about 70 words in short paragraphs separated by a blank line, and one runnable example that prints something.
- A question is one or two sentences. Longer rules go in extra paragraphs after a blank line.
- Titles are short. `summary` is one line of a few words. Outcomes are six things a person can do afterwards.
- Be honest about limits: if real servers behave differently from the practice engine, say so in one sentence.

## Check it

```bash
node scripts/outline.mjs && npx tsc --noEmit && npx vitest run test/courses/<id>.test.ts
```

Add `test/courses/<id>.test.ts` with `await testCourse('<id>')`, like the others. The test runs every example, option, model answer and mistake on the real engine.

Then play it in a real browser, on a computer and on a phone size, and look at the pictures:

```bash
npm run build && npx vite preview --port <port> --strictPort
```

```bash
URL=http://localhost:<port>/ COURSE=<id> ONLY=play ALL=1 node test/play.mjs <folder for pictures>
```

`FROM` and `TO` limit it to some lessons, and `WIDTH=375` is the phone. `FROM` counts from 0 and `TO` is left out, so parts must touch: 0 to 6, then 6 to 12. The last lesson is played every time. Keep code lines under about 75 characters, so they stay readable on a phone.

Last, read the whole course once as a learner would, from the first word, and fix what is unclear, repeated, untrue, or taught later than it is needed.
