import type { RunError } from './run.ts'

type Tell = [title: string, why: string]
const list = (l: string[], more?: boolean) => l.map((x) => `\`${x}\``).join(', ') + (more ? ' and more' : '')
/** Errors that people meet with files, databases, pandas, NumPy, scikit-learn and matplotlib. Nothing for the others. */
export function explainData(e: RunError, src: string, code: string): Tell | undefined {
  const m = e.message, c = e.clue, is = (r: RegExp) => r.test(m), got = (r: RegExp, i = 1) => m.match(r)?.[i] ?? ''
  const near = c?.near ? `Did you mean \`${c.near}\`? ` : '', w = c?.wanted || got(/(?:no such \w+: |no column named )(\S+)/)

  if (e.code === 'SyntaxError' && /^[%!]/.test(src)) return ['That line is for notebooks', `Lines that start with \`${src[0]}\` only work in tools such as Jupyter. Leave it out. Here, everything is installed already.`]
  if (e.code === 'FileNotFoundError') {
    const file = c?.wanted || got(/'([^']+)'/)
    return [`There is no file called ${file}`, near + (c?.names.length ? `The files here are ${list(c.names, c.more)}. The name must match exactly, with the ending and the folder.` : 'The folder is empty at this point. Check the name, and that the file is written before it is read.')]
  }
  if (e.code === 'ModuleNotFoundError') return [`There is no module called ${got(/'([^']+)'/)}`, 'Check the spelling. This practice space has Python itself and the packages of this course. On your own computer, you can add others with `pip install`.']
  if (e.code === 'ImportError' && is(/cannot import name/)) return [`${got(/name '([^']+)'/)} is not in ${got(/from '([^']+)'/)}`, `${near}Names must match exactly, capital letters included.`]

  // sqlite3
  if (is(/no such table/)) return [`No table called ${w}`, near + (c?.names.length ? `The tables here are ${list(c.names, c.more)}.` : 'This database has no tables yet. Create them first, and check that you connect to the right file. A new name makes a new, empty database without any warning.')]
  if (is(/no such column|has no column named/)) return [`No column called ${w}`, `${near}${c?.names.length ? `The columns are ${list(c.names, c.more)}. ` : ''}If it is meant to be text, it needs single quotes, or better, a \`?\` with the value given separately.`]
  if (is(/^table (\S+) already exists/)) return [`${got(/^table (\S+)/)} already exists`, 'The table is there already. Write `CREATE TABLE IF NOT EXISTS`, or remove the old one first with `DROP TABLE IF EXISTS`.']
  if (is(/^Table '.*' already exists/)) return [`${got(/'([^']+)'/)} already exists`, 'By default, `to_sql` does not touch a table that is there already. Add `if_exists="replace"` to start again, or `if_exists="append"` to add rows.']
  if (is(/has (\d+) columns but (\d+) values/)) return ['The number of values does not fit', `The table has ${got(/has (\d+) columns/)} columns, and you gave ${got(/but (\d+) values/)}. Name the columns you fill, as in \`INSERT INTO table (a, b) VALUES (?, ?)\`.`]
  if (is(/^(\d+) values for (\d+) columns/)) return ['The number of values does not fit', `You named ${got(/for (\d+)/)} columns and gave ${got(/^(\d+)/)} values. Each column needs exactly one value.`]
  if (e.code === 'OperationalError' && is(/syntax error/)) return ['The SQL has a mistake', `The database stopped reading at \`${got(/near "([^"]*)"/)}\`. The mistake is there or just before it. Look for a missing comma, a missing quote or a misspelled word.`]
  if (is(/incomplete input/)) return ['The SQL stops too early', 'Something is missing at the end, often a closing bracket.']
  if (is(/unable to open database file/)) return ['The database file cannot be opened', 'The folder in the name does not exist. SQLite makes the file by itself, but not the folder around it.']
  if (is(/Incorrect number of bindings/)) { const [a, b] = [got(/uses (\d+)/), got(/are (\d+) supplied/)]; return ['The question marks and the values do not match', `The SQL has ${a} place${a === '1' ? '' : 's'} for a value, and you gave ${b}. ${a === '1' ? 'One value still needs a comma to be a tuple: `(name,)`. Without the comma, Python counts every letter of a text.' : 'Give one value for each `?`.'}`] }
  if (is(/did not supply a value for binding/)) return ['A named value is missing', `The SQL asks for \`${got(/parameter (:?\w+)/)}\`, but the dictionary has no such key.`]
  if (is(/parameters are of unsupported type/)) return ['The values must be in a tuple or a list', 'Put them in brackets, also when there is only one: `(5,)`.']
  if (is(/[Ee]rror binding parameter/)) return ['SQLite cannot store that kind of value', `It takes numbers, text, bytes and None, and this is a \`${got(/type '([^']+)'/)}\`. Turn it into text or a number first. NumPy numbers need \`int(...)\` or \`float(...)\`.`]
  if (is(/one statement at a time/)) return ['One command at a time', '`execute` runs a single SQL command. Use `executescript` for several, or call `execute` once for each.']
  if (is(/closed database/)) return ['The database is closed already', 'Something still uses the connection after `close()`. Close it at the very end.']
  if (is(/UNIQUE constraint failed/)) return ['That value is already taken', `\`${got(/failed: (.+)/)}\` must be different in every row, and this value is in the table already. When a program runs twice, this is often why. \`INSERT OR IGNORE\` or \`ON CONFLICT\` can deal with it.`]
  if (is(/NOT NULL constraint failed/)) return ['A value is missing', `\`${got(/failed: (.+)/)}\` cannot be empty, and the new row has nothing there.`]
  if (is(/FOREIGN KEY constraint failed/)) return ['That id does not exist', 'The row points at something that is not in the other table. Add that first, or check the id.']
  if (is(/CHECK constraint failed/)) return ['A rule of the table refused that row', `The rule is \`${got(/failed: (.+)/)}\`. Compare it with the values you add.`]

  // pandas
  if (c && (e.code === 'KeyError' || e.code === 'UndefinedVariableError')) {
    const s = c.wanted
    if (c.where === 'column') return [`No column called ${s}`, `${near}${c.names.length ? `The columns are ${list(c.names, c.more)}. ` : ''}Names must match exactly, capital letters and spaces included.`]
    return [`No row called ${s}`, `${near}The names of the rows are ${list(c.names, c.more)}. After a filter, the rows keep their old names. To count by position, use \`.iloc[...]\`.`]
  }
  if (is(/Length of values \((\d+)\)/)) return ['The new column has the wrong length', `You gave ${got(/values \((\d+)\)/)} values, but the table has ${got(/index \((\d+)\)/)} rows. A column needs one value for each row.`]
  if (is(/truth value of (a|an) (Series|DataFrame|array|Index)/)) return ['Many answers, where one is needed', 'You compared a whole column, so there is one True or False for each row. An `if` needs a single one: add `.any()` or `.all()`. To combine two filters, use `&` and `|` in place of `and` and `or`, with brackets around each side.']
  if (is(/unsupported operand type\(s\) for [&|]|Cannot perform 'r?(and|or)_'/)) return ['Each part of the filter needs its own brackets', 'Python does `&` and `|` before it compares. Write `(df["a"] > 1) & (df["b"] == "x")`, with brackets on both sides.']
  if (e.code === 'MergeError' && is(/No common columns/)) return ['The tables have no column in common', 'pandas looks for a column that has the same name in both tables. Name the two columns yourself with `left_on=` and `right_on=`.']
  if (is(/trying to merge on/)) return ['The two key columns have different types', `One side has ${got(/merge on (\S+) and/)} and the other has ${got(/and (\S+) columns/)}, so 1 and "1" would never meet. Change one of them first, for example with \`.astype(str)\`.`]
  if (is(/columns overlap but no suffix/)) return ['Both tables have a column with that name', 'Add `lsuffix=` and `rsuffix=` to `join`, or use `merge`, which adds endings by itself.']
  if (is(/with string dtype|dtype '?(str|object)'? does not support|agg function failed/)) return ['That column holds text', `A calculation such as mean or sum needs numbers. Pick the number columns, or add \`numeric_only=True\`. If the numbers were read as text, change them with \`pd.to_numeric(...)\`.`]
  if (is(/Can only use \.str accessor/)) return ['That column does not hold text', '`.str` works on text only. Change the column first with `.astype(str)`.']
  if (is(/Can only use \.dt accessor/)) return ['That column does not hold dates', '`.dt` works on real dates. They often arrive as text, so change them first with `pd.to_datetime(...)`.']
  if (is(/^time data .* (doesn't|does not) match format/)) return ['A date is written in another way', `${got(/^time data (\S+)/)} does not fit the pattern ${got(/format (\S+?)[.,]?(\s|$)/)}. Give the right \`format=\`. When the column mixes several styles, clean it first.`]
  if (e.code === 'DateParseError' || is(/Unable to parse datetime/)) return ['That text is not a date', `pandas cannot read \`${got(/: (.+?)(,|$)/)}\` as a date. Check the column, or use \`errors="coerce"\` to turn such values into missing ones.`]
  if (e.code === 'IntCastingNaNError') return ['Missing values cannot become whole numbers', 'The column has gaps. Fill them first with `.fillna(0)`, or remove those rows with `.dropna()`. Think about which one is true for your data.']
  if (is(/indexer is out-of-bounds|out of bounds for axis/)) return ['That position does not exist', `${got(/size (\d+)/) ? `There are ${got(/size (\d+)/)} of them, so the last position is ${+got(/size (\d+)/) - 1}. ` : ''}Positions start at 0. Compare with \`len(...)\` or \`.shape\`.`]
  if (is(/If using all scalar values/)) return ['The table needs lists', 'Each column takes a list, also when there is only one row: `{"price": [120]}`.']
  if (is(/All arrays must be of the same length/)) return ['The columns have different lengths', 'Every column of a table needs the same number of values. Count them.']
  if (is(/is not a valid function for/)) return [`pandas does not know ${got(/'([^']+)'/)}`, 'Check the spelling. Common ones are `"sum"`, `"mean"`, `"median"`, `"min"`, `"max"`, `"count"` and `"nunique"`.']
  if (is(/^Invalid value '.*' for dtype/)) return ['That value does not fit the column', `The column holds \`${got(/dtype '([^']+)'/)}\`, and \`${got(/value '(.*?)' for/)}\` is something else. Change the type of the column first with \`.astype(...)\`.`]
  if (is(/duplicate labels/)) return ['Some row names are there twice', 'pandas cannot tell those rows apart here. Use `.reset_index(drop=True)`, or remove the repeats with `.drop_duplicates()`.']
  if (is(/is not a valid plot kind/)) return [`There is no chart called ${got(/^(\S+)/)}`, 'The kinds are `"line"`, `"bar"`, `"barh"`, `"hist"`, `"box"`, `"pie"` and `"scatter"`.']
  if (is(/'Series' object is not callable/)) return ['A column is not a function', 'Leave out the round brackets after its name. If you wanted a function of pandas, the table may have a column with the same name.']

  // NumPy
  if (is(/could not be broadcast|core dimension|not aligned/)) return ['The shapes do not fit together', `${got(/shapes (.+)/) ? `The two sides have the shapes ${got(/shapes ((?:\([\d,]*\)\s?)+)/).trim().replace(/\)\s*\(/g, ') and (')}. ` : ''}Print \`.shape\` of both. For a sum they must be equal, or one side must be a single number.`]
  if (is(/cannot reshape array/)) return ['The new shape does not fit', `The array has ${got(/size (\d+)/)} values, and the shape ${got(/shape (\(.*\))/)} needs another number. Rows times columns must give exactly the size.`]
  if (is(/inhomogeneous shape/)) return ['The rows have different lengths', 'An array needs the same number of values in every row. Look for the row that is shorter or longer.']
  if (is(/boolean index did not match/)) return ['The filter has another length', `There are ${got(/along axis \d+; size of axis is (\d+)/)} values, but the filter has ${got(/boolean axis is (\d+)/)}. Make the filter from the same array.`]
  if (is(/^array\(\) takes from/)) return ['The values must be in one list', 'Write `np.array([1, 2, 3])`, with square brackets inside the round ones.']
  if (is(/^Cannot interpret '.*' as a data type/)) return ['The shape must be in one pair of brackets', 'Write `np.zeros((2, 3))`, with two pairs of round brackets. Otherwise the second number is read as a type.']
  if (is(/only integer scalar arrays can be converted/)) return ['The arrays must be in one list', 'Put them in square brackets: `np.concatenate([a, b])`.']
  if (is(/did not contain a loop with signature/)) return ['Text and numbers do not mix', 'One side of the calculation holds text. Look at `.dtype`, and change the text into numbers with `.astype(float)`.']
  if (is(/only integers, slices/)) return ['An array position must be a whole number', 'Use whole numbers, slices such as `[1:3]`, or a filter. Names for columns only work in pandas.']

  // matplotlib
  if (is(/must have same first dimension|x and y must be the same size/)) return ['The two lists have different lengths', 'A chart needs one y value for each x value. Print the `len(...)` of both.']
  if (is(/'Text' object is not callable/)) return ['An ax needs set_title', '`ax.title` is the title itself. To write one, use `ax.set_title("...")`.']
  if (e.code === 'AttributeError' && is(/'Axes' object has no attribute '(xlabel|ylabel|xlim|ylim|xticks|yticks)'/)) return [`An ax needs set_${got(/attribute '([^']+)'/)}`, `\`plt.${got(/attribute '([^']+)'/)}(...)\` and \`ax.set_${got(/attribute '([^']+)'/)}(...)\` do the same thing. With an \`ax\`, the names start with \`set_\`.`]
  if (is(/'numpy.ndarray' object has no attribute '(plot|bar|barh|scatter|hist|set_\w+|pie|boxplot|legend|imshow)'/)) return ['There are several charts in there', '`plt.subplots(1, 2)` gives a row of charts. Pick one of them first, such as `axes[0]`. With rows and columns, write `axes[0, 1]`.']
  if (is(/number of FixedLocator locations/)) return ['The marks and the names do not match', `There are ${got(/locations \((\d+)\)/)} marks and ${got(/labels \((\d+)\)/)} names. Give one name for each mark.`]
  if (is(/unexpected keyword argument '(\w+)'/) && is(/\.set\(\)/)) return [`matplotlib does not know ${got(/argument '(\w+)'/)}`, `Check the spelling of the setting${/colour/.test(m) ? '. It uses the American one: `color`' : ''}.`]
  if (is(/is not a valid (value for )?color|is not a valid color value/)) return ['There is no color with that name', `Check \`${got(/^(\S+) is/).replace(/'/g, '')}\`. Use an English name such as \`"orange"\`, or a code such as \`"#2b62b3"\`.`]

  // scikit-learn
  if (e.code === 'NotFittedError') return ['It has not learned anything yet', `Call \`.fit(...)\` on this \`${got(/^This (\w+)/)}\` with your training data first. After that it can predict or transform.`]
  if (is(/Expected 2D array|Expected a 2-dimensional container/)) return ['The features must be a table', 'scikit-learn wants rows and columns, also for one feature. Use two pairs of square brackets: `df[["size"]]`. For an array, use `.reshape(-1, 1)`.']
  if (is(/inconsistent numbers of samples/)) { const n = got(/samples: \[(.+)\]/).split(', ').map((x) => x.replace(/\D/g, '')); return ['X and y have different lengths', `One has ${n[0]} rows and the other has ${n[1]}. Each row needs exactly one answer. After you remove rows from one of them, remove them from the other too.`] }
  if (is(/contains NaN/)) return ['There are missing values in the data', 'This model cannot work with gaps. Fill them with a `SimpleImputer` or `.fillna(...)`, or remove those rows with `.dropna()`.']
  if (is(/feature names should match|X has \d+ features?, but/)) return ['These are not the columns it learned from', 'Give the model the same columns, with the same names and in the same order, as in `.fit(...)`.']
  if (is(/Unknown label type|Classification metrics can't handle/)) return ['Numbers on a scale, where classes are needed', 'This one works with groups, such as yes and no. To predict an amount, use a regressor and a score such as the mean absolute error.']
  if (is(/at least 2 classes/)) return ['There is only one class in the data', 'A model cannot learn a difference when all answers are the same. Check your filter, and how you split the data.']
  if (is(/unknown categories/)) return ['A category that it has never seen', `\`${got(/categories \[(.*?)\]/).replace(/'/g, '')}\` was not in the training data. Use \`OneHotEncoder(handle_unknown="ignore")\`.`]
  if (is(/n_splits=\d+ (greater|cannot be greater)/)) return ['Too many parts for so little data', `You asked for ${got(/n_splits=(\d+)/)} parts, and there are fewer rows than that. Use a smaller \`cv=\`.`]
  if (is(/resulting train set will be empty/)) return ['There are too few rows to split', 'Nothing would be left to learn from. Check how many rows you have with `len(...)`.']
  if (is(/could not convert string to float/) && /pandas|sklearn|numpy/.test(code)) return ['There is text where a number is needed', `\`${got(/float: '?(.*?)'?$/)}\` is not a number. To clean a column, use \`pd.to_numeric(..., errors="coerce")\`. For a model, turn categories into numbers with \`OneHotEncoder\` or \`pd.get_dummies\`.`]
  if (is(/too many values to unpack/) && /train_test_split/.test(src)) return ['It gives back four things', 'Write `X_train, X_test, y_train, y_test = train_test_split(X, y)`, in exactly this order.']
  if (e.code === 'AttributeError' && near && c?.where === 'name') return [`It has no ${got(/attribute '([^']+)'/)}`, `${near}Names must match exactly, capital letters included.`]
}
