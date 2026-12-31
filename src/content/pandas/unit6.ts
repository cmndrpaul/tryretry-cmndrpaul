import { chain } from '../chain.ts'
import { ask, check, fix, gap, order, read, says, write } from '../make.ts'
import type { Unit } from '../types.ts'
import { load, pd } from './data.ts'

const raw = { 'raw.csv': `id,district,minutes
101, riverside,35
102,Northgate,20 min
103,HILLCREST,999
104,Riverside,50
104,Riverside,50
105,eastmoor ,
` }
const getRaw = `${pd}raw = pd.read_csv("raw.csv")\n`
const steps = `def clean_district(table):
    return table.assign(
        district=table["district"].str.strip().str.title())

def clean_minutes(table, longest):
    text = table["minutes"].str.replace(" min", "")
    number = pd.to_numeric(text, errors="coerce")
    return table.assign(
        minutes=number.where(number.between(1, longest)))
`

const parks = { 'parks.csv': `id;answered;park;visits;likes
401;2026-05-04;Lime Garden;8;trees,playground
402;2026-05-04;lime garden;2;trees
403;2026-05-05;River Meadow;12 times;water,sport
404;2026-05-06;RIVER MEADOW;4;water
405;2026-05-07;Old Quarry ;None;None
406;2026-05-09;Lime Garden;about 5;playground
402;2026-05-11;Lime Garden;3;trees,quiet
407;12/05/2026;river meadow;6;sport,trees
408;14/05/2026;Old Quarry;1;quiet
409;14/05/2026;Lime Garden;999;trees,water
410;02/06/2026;River Meadow;10;water,trees
404;03/06/2026;River Meadow;5;water,quiet
411;03/06/2026;;7;sport
412;05/06/2026;Lime Garden;4;trees,playground
` }
const parkFacts = { 'park_facts.csv': `name,size,benches
Lime Garden,4.5,36
Mill Pond,2.0,8
Old Quarry,11.0,5
River Meadow,16.0,24
` }
const parksFiles = { ...parks, ...parkFacts }
const getParks = `${pd}parks = pd.read_csv("parks.csv", sep=";")\n`
const parks2 = `${getParks}parks["park"] = parks["park"].str.strip().str.title()\n`
const visitsCode = `text = parks["visits"].str.replace(" times", "")
text = text.str.replace("about ", "")
number = pd.to_numeric(text, errors="coerce")
parks["visits"] = number.where(number.between(0, 100))
`
const parks3 = `${parks2}${visitsCode}`
const daysCode = `iso = pd.to_datetime(parks["answered"], format="%Y-%m-%d", errors="coerce")
new = pd.to_datetime(parks["answered"], format="%d/%m/%Y", errors="coerce")
parks["answered"] = iso.fillna(new)
`
const parks4 = `${parks3}${daysCode}`
const parks5 = `${parks4}parks = (parks.sort_values("answered")
         .drop_duplicates("id", keep="last"))
`

const waves = {
  'answers_march.csv': `person,answered,district,travel,minutes,rating,email
1013,2026-03-02,Eastmoor,train,49,4,bruno.costa@example.com
1014,2026-03-02,Hillcrest,Car,26,3,keiko.mori@example.com
1003,2026-03-04,Hilcrest,bike,25,5,yuki.tanaka@example.com
1019,2026-03-04,Northgate,bicycle,25,3,mina.park@example.com
1006,2026-03-05,Eastmoor,bus,35 min,3,ngozi.okafor@example.com
1007,2026-03-05, riverside,bike,15,4,oskar.lindqvist@example.com
1016,2026-03-06,Riverside,by bus,40,1,marek.kowal@example.com
1022,2026-03-06,Hillcrest,car,31,4,diego.torres@example.com
1001,2026-03-08,Northgate,bike,10,4,elena.petrov@example.com
1017,2026-03-10,EASTMOOR,Train,44,5,thandi.dlamini@example.com
1018,2026-03-11,Riverside,bus,999,2,rafael.santos@example.com
1024,2026-03-11,Hillcrest,bike,15,4,omar.farouk@example.com
1004,2026-03-12,Riverside,BUS,45,2,farah.haddad@example.com
1005,2026-03-12,North Gate,bus,40,2,mateo.ruiz@example.com
1021,2026-03-13,Eastmoor,train,44,3,priya.nair@example.com
1002,2026-03-14,Riverside,bus,1 hour,3,samuel.adeyemi@example.com
1012,2026-03-14,Eastmoor,bus,50,1,amina.diallo@example.com
1015,2026-03-14,Riverside ,bus,45,,leila.karimi@example.com
1016,2026-03-15,Riverside,bus,45,2,marek.kowal@example.com
1023,2026-03-14,Eastmoor,train,54,4,svetlana.orlova@example.com
1011,2026-03-15,Northgate,on foot,20,5,pavel.novotny@example.com
1008,2026-03-16,Northgate,walk,10,55,lucia.marin@example.com
1010,2026-03-18,Hillcrest,car,about 25,4,hana.suzuki@example.com
1009,2026-03-19,Riverside,bus,55,2,tariq.aziz@example.com
1009,2026-03-19,Riverside,bus,55,2,tariq.aziz@example.com
1020,2026-03-20,Riverside,car,,3,jonas.weber@example.com
`,
  'answers_april.csv': `person,answered,district,travel,mins,rating,email
1033,02/04/2026,Northgate,bus,35,4,zeynep.yilmaz@example.com
1025,03/04/2026,northgate,bus,30,3,clara.dubois@example.com
1021,04/04/2026,Eastmoor,train,44,3,priya.nair@example.com
1006,04/04/2026,Eastmoor,bus,30,4,ngozi.okafor@example.com
1014,04/04/2026,Hillcrest,car,31 min,3,keiko.mori@example.com
1007,05/04/2026,Riverside,Bike,10,4,oskar.lindqvist@example.com
1015,06/04/2026,Riverside,bus,35,3,leila.karimi@example.com
1001,08/04/2026,Northgate,bike,20,4,elena.petrov@example.com
1019,08/04/2026,Northgate,bike,15,4,mina.park@example.com
1009,09/04/2026,Riverside,bus,45,3,tariq.aziz@example.com
1002,31/04/2026,Riverside,by bus,50,3,samuel.adeyemi@example.com
1010,11/04/2026,Hillcrest,car,36,2,hana.suzuki@example.com
1031,12/04/2026,Eastmoor,train,39,5,rosa.lim@example.com
1027,13/04/2026,Eastmor,train,39,4,nadia.rahal@example.com
1029,13/04/2026,Hillcrest,bus,30-40,2,aisha.bello@example.com
1003,14/04/2026,Hillcrest,bike,15,4,yuki.tanaka@example.com
1005,15/04/2026,Northgate,bus,30,3,mateo.ruiz@example.com
1011,15/04/2026,Northgate,walk,25,5,pavel.novotny@example.com
1023,16/04/2026,Eastmoor,train,44,5,svetlana.orlova@example.com
1013,18/04/2026,Eastmoor,train,54,4,bruno.costa@example.com
1005,18/04/2026,Northgate,bus,35,4,mateo.ruiz@example.com
1017,19/04/2026,,train,44,5,thandi.dlamini@example.com
1034,19/04/2026,Riverside,scooter,20,4,luis.vega@example.com
`,
  'districts.csv': `name,residents,bus_lines
Eastmoor,18400,2
Hillcrest,9700,1
Northgate,12800,3
Oldtown,6100,4
Riverside,21500,5
`,
}
const constants = `import pandas as pd

COLUMNS = ["person", "answered", "district", "travel",
           "minutes", "rating"]
DISTRICTS = ["eastmoor", "hillcrest", "northgate", "riverside"]
DISTRICT_FIXES = {"north gate": "northgate", "hilcrest": "hillcrest",
                  "eastmor": "eastmoor"}
TRAVEL = ["bike", "bus", "car", "train", "walk"]
TRAVEL_FIXES = {"by bus": "bus", "bicycle": "bike", "on foot": "walk"}`

const readWave = `def read_wave(path, wave):
    table = pd.read_csv(path, dtype=str)
    table = table.rename(columns={"mins": "minutes"})
    for name in COLUMNS:
        if name not in table.columns:
            raise ValueError(f"{path} has no column {name}")
    return table[COLUMNS].assign(wave=wave)`
const cleanWords = `def clean_words(column, fixes, known):
    words = column.str.strip().str.lower().replace(fixes)
    return words.where(words.isin(known))`
const cleanNumbers = `def clean_minutes(column):
    text = column.str.strip().str.lower()
    text = text.replace({"1 hour": "60"})
    text = text.str.replace("about ", "").str.replace(" min", "")
    number = pd.to_numeric(text, errors="coerce")
    return number.where(number.between(1, 240)).round().astype("Int64")

def clean_rating(column):
    number = pd.to_numeric(column, errors="coerce")
    return number.where(number.isin([1, 2, 3, 4, 5])).astype("Int64")`
const cleanDates = `def clean_dates(column):
    iso = pd.to_datetime(column, format="%Y-%m-%d", errors="coerce")
    other = pd.to_datetime(column, format="%d/%m/%Y", errors="coerce")
    return iso.fillna(other)`
const change = `def change(table, log, column, new, decision):
    old = table[column]
    lost = old[old.notna() & new.isna()]
    log.append({"column": column, "lost": len(lost),
                "texts": "; ".join(sorted(lost.unique())),
                "decision": decision})
    result = table.copy()
    result[column] = new
    return result`
const latest = `def latest_only(table, log):
    ordered = table.sort_values("answered", kind="stable",
                                na_position="first")
    result = ordered.drop_duplicates(["person", "wave"], keep="last")
    log.append({"column": "person", "lost": len(table) - len(result),
                "texts": "", "decision": "keep the newest answer per wave"})
    return result.sort_values(["wave", "person"], ignore_index=True)`
const cleanAll = `def clean(table, log):
    district = clean_words(table["district"], DISTRICT_FIXES, DISTRICTS)
    table = change(table, log, "district", district.str.title(),
                   "unknown district becomes missing")
    travel = clean_words(table["travel"], TRAVEL_FIXES, TRAVEL)
    table = change(table, log, "travel", travel,
                   "unknown way to travel becomes missing")
    table = change(table, log, "minutes", clean_minutes(table["minutes"]),
                   "only 1 to 240 minutes are possible")
    table = change(table, log, "rating", clean_rating(table["rating"]),
                   "only 1 to 5 are possible")
    table = change(table, log, "answered", clean_dates(table["answered"]),
                   "a date that does not exist becomes missing")
    return latest_only(table, log)`
const addDistricts = `def add_districts(table, path):
    facts = pd.read_csv(path, dtype={"residents": "Int64",
                                     "bus_lines": "Int64"})
    facts = facts.rename(columns={"name": "district"})
    return table.merge(facts, on="district", how="left",
                       validate="many_to_one")`
const checkTable = `def check_table(table):
    assert table["person"].notna().all(), "A person is missing"
    double = table.duplicated(["person", "wave"])
    assert not double.any(), "A person is there twice in a wave"
    minutes = table["minutes"].dropna()
    assert minutes.between(1, 240).all(), "Impossible minutes"
    rating = table["rating"].dropna()
    assert rating.between(1, 5).all(), "Impossible rating"`
const summary = `def summary(table):
    return (
        table.groupby(["travel", "wave"], dropna=False)
        .agg(people=("person", "size"), rated=("rating", "count"),
             minutes=("minutes", "mean"), rating=("rating", "mean"))
        .round(1)
        .reset_index()
    )`
const main = `def main():
    log = []
    parts = [read_wave("answers_march.csv", "2026-03"),
             read_wave("answers_april.csv", "2026-04")]
    table = pd.concat(parts, ignore_index=True)
    print("Rows read:", len(table))
    table = clean(table, log)
    table = add_districts(table, "districts.csv")
    check_table(table)
    table.to_csv("clean_answers.csv", index=False)
    pd.DataFrame(log).to_csv("cleaning_log.csv", index=False)
    print(summary(table))
    print("Rows saved:", len(table))`
/** The model answer with small mistakes put into it. */
const but = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [a, b]) => {
  if (!c.includes(a)) throw new Error(`Not in the model answer: ${a}`)
  return c.replace(a, b)
}, code)
const two = `small = pd.DataFrame({
    "person": ["1", "2", "1", "2", "3"],
    "answered": pd.to_datetime(["2026-03-09", "2026-03-02", "2026-03-04",
                                "2026-04-02", None]),
    "wave": ["a", "a", "a", "b", "a"], "n": [1, 2, 3, 4, 5]})
`
const good = `good = pd.DataFrame({"person": ["1", "1"], "wave": ["a", "b"],
                     "minutes": pd.Series([20, None], dtype="Int64"),
                     "rating": pd.Series([None, 5], dtype="Int64")})
`
const stops = (change: string) => `${good}${change}
try:
    check_table(good)
    print("passed")
except AssertionError as error:
    print("stopped", len(str(error)) > 0)`

export const unit6: Unit = { title: 'Work you can repeat', lessons: [
  { id: 'pandas-22', title: 'A cleaning you can trust', summary: 'Steps, checks, a log and a clean file', steps: [
    read('One function for each step', 'Next month a new file comes. Then you want to press one button, not repeat 20 changes by hand.\n\nWrite one small function for each step. It takes a table and returns a new one. `pipe` passes the table on to your function, so the steps read from top to bottom. More values for the function go behind its name.', `${getRaw}
${steps}
print(
    raw.drop_duplicates()
    .pipe(clean_district)
    .pipe(clean_minutes, longest=240)
)`, { files: raw }),
    says('What does this print?', `import pandas as pd
def add(table, n):
    return table.assign(x=table["x"] + n)
def double(table):
    return table.assign(x=table["x"] * 2)

t = pd.DataFrame({"x": [1, 2]})
print(t.pipe(add, 3).pipe(double)["x"].tolist(), t["x"].tolist())`, [
      ['[8, 10] [1, 2]', 'Right. First 3 is added, then the result is doubled. `assign` makes new tables, so `t` stays as it was.'],
      ['[5, 7] [1, 2]', 'That would double first and add after that. A chain runs from left to right.'],
      ['[8, 10] [8, 10]', 'The functions use `assign`, which returns a new table. The old one does not change.'] ]),
    order('Put the steps of this small cleaning in order.', 'The words are cleaned before the filter, because the filter needs equal words. Printing comes last.', [
      ['import pandas as pd', 'Without the import, `pd` is unknown.'],
      ['raw = pd.read_csv("raw.csv")', 'The table must be there before anything can be cleaned.'],
      ['clean = raw.assign(district=raw["district"].str.strip().str.title())', 'Clean the names first. Otherwise the filter does not find ` riverside`.'],
      ['home = clean[clean["district"] == "Riverside"]', 'Now all ways of writing Riverside are equal, and the filter finds every row.'],
      ['print(home["id"].tolist())', 'Print when everything is done.'] ], { files: raw }),
    read('Checks that stop the program', 'You know `assert` from your tests. It works for data too: write down what must be true, and the program stops when it is not.\n\n`is_unique` is True when no value repeats. `.all()` is True when a whole mask is True. `.any()` is True when at least one value is. For columns with gaps, use `dropna()` first, since a gap is never `between` two numbers.', `${load}assert survey["id"].is_unique, "An id is there twice"
assert survey["minutes"].dropna().between(1, 240).all(), "Minutes?"
assert survey["district"].notna().all(), "A district is missing"
print("All checks passed for", len(survey), "rows")`),
    fix('This check stops, although every known rating is fine. One person gave no rating, and that is allowed. Repair the check, so it looks only at the ratings that are there.', { start: `${load}assert survey["rating"].between(1, 5).all(), "Impossible rating"
print("fine")`, solution: `${load}assert survey["rating"].dropna().between(1, 5).all(), "Impossible rating"
print("fine")`, hint: 'A gap is not between 1 and 5. Leave the gaps out before you compare.', done: 'A check that is too strict gets switched off by somebody. So make it say exactly what you mean.', must: [{ has: /assert[\s\S]*(between|>=|<=|isin|min\()/, why: 'The check is gone. Keep the `assert`, and leave out only the gaps.' }], mistakes: [
      [/fillna\(\s*0/, 'Now the gap is a 0, and that is not between 1 and 5 either. Use `dropna()`.', `${load}assert survey["rating"].fillna(0).between(1, 5).all(), "Impossible rating"
print("fine")`],
      [/survey\.dropna\([\s\S]*survey\["rating"\]\.between/, '`dropna()` returned a new table that nobody used. Put it behind `survey["rating"]`.', `${load}survey.dropna()
assert survey["rating"].between(1, 5).all(), "Impossible rating"
print("fine")`] ] }),
    read('Write down what you changed', 'A **cleaning log** says for each step what you did, how many rows it touched, and why. With it, your boss can disagree with a decision, and you can answer questions in half a year.\n\nCollect dictionaries in a list, and make a table of them at the end.', `${getRaw}log = []
clean = raw.drop_duplicates()
log.append({"step": "drop equal rows", "rows": len(raw) - len(clean),
            "why": "sent twice"})
number = pd.to_numeric(clean["minutes"].str.replace(" min", ""))
bad = number > 240
log.append({"step": "minutes over 240", "rows": int(bad.sum()),
            "why": "999 is a code"})
print(pd.DataFrame(log))`, { files: raw }),
    write('Write `drop_logged(table, log, column)`. It returns the table without the rows where `column` is missing, and adds one dictionary to `log`: `step` with a text such as `no minutes`, and `rows` with the number of rows that were dropped.\n\nThe table that comes in must not change.', { files: raw, start: `${getRaw}def drop_logged(table, log, column):
    

log = []
clean = drop_logged(raw, log, "minutes")
print(len(raw), len(clean))
print(log)`, solution: `${getRaw}def drop_logged(table, log, column):
    result = table.dropna(subset=[column])
    log.append({"step": f"no {column}", "rows": len(table) - len(result)})
    return result

log = []
clean = drop_logged(raw, log, "minutes")
print(len(raw), len(clean))
print(log)`, hint: '`dropna(subset=[column])` gives the new table. The number of dropped rows is the difference of the two lengths.', done: 'The function does the step and writes it down. Nobody can forget the log any more.', probe: { code: 'more = []\nsmall = drop_logged(pd.DataFrame({"a": [1, None, None], "b": [None, 2, 3]}), more, "a")\nprint(len(small), more)', why: 'We dropped the gaps of the column `a` in another table. 1 row should stay, and the log should say `no a` and 2 rows. Use the parameters, not fixed names.' }, mistakes: [
      [/\.dropna\(\s*\)/, 'This drops rows with a gap in any column. Name the column: `dropna(subset=[column])`.', `${getRaw}def drop_logged(table, log, column):
    result = table.dropna()
    log.append({"step": f"no {column}", "rows": 0})
    return result

log = []
clean = drop_logged(raw, log, "minutes")
print(len(raw), len(clean))
print(log)`],
      [/^(?![\s\S]*return)/, 'The function needs to return the new table.', `${getRaw}def drop_logged(table, log, column):
    result = table.dropna(subset=[column])
    log.append({"step": f"no {column}", "rows": len(table) - len(result)})

log = []
clean = drop_logged(raw, log, "minutes")
print(len(raw), len(clean))
print(log)`] ] }),
    read('Save the clean table', '`to_csv("clean.csv", index=False)` writes a file. Without `index=False`, the row numbers go into the file too, and come back as a column called `Unnamed: 0`.\n\nA CSV file holds only text. Dates, categories and `Int64` are forgotten, so say them again when you read it. Never write over the raw file: it is your only way back.', `${load}small = survey[["id", "days"]].head(2)
small.to_csv("clean.csv")
print(pd.read_csv("clean.csv").columns.tolist())

small.to_csv("clean.csv", index=False)
print(pd.read_csv("clean.csv").columns.tolist())`),
    gap('Save the table without row numbers, and read it back with real dates.', `import pandas as pd
table = pd.DataFrame({"day": pd.to_datetime(["2026-03-05"]), "n": [4]})
table.to_csv("days.csv", index=___)
back = pd.read_csv("days.csv", ___=["day"])
print(back["day"].dt.month.tolist(), back.shape)`, 'Writing and reading belong together. Try both once, before you give the file to others.', [
      [['False', 'The row numbers 0, 1, 2 say nothing here, so they stay out of the file.'], ['True', 'That writes the row numbers as an extra column without a name.'], ['None', 'pandas treats it like False here, but it is not clear to a reader. The usual way is `index=False`.']],
      [['parse_dates', 'It turns the named columns into real dates.'], ['dtype', '`dtype` needs a type for each column, and it does not read dates.'], ['dates', '`read_csv` has no setting with this name. It is called `parse_dates`.']] ]) ] },

  { id: 'pandas-project', title: 'Project: the parks of Velmora', summary: 'Seven real questions with little help', project: true, steps: [
    write('Ines from the park office asked visitors: which park do you use, how many visits a month, and what do you like there? The file `parks.csv` uses `;` between the columns.\n\nRead it into `parks`. Print the number of rows, then the number of gaps in each column.', { files: parksFiles, start: `import pandas as pd

`, solution: `${getParks}print(len(parks))
print(parks.isna().sum())`, hint: '`sep=";"` for reading, and `isna().sum()` for the gaps.', done: '`None` was read as a gap here, and that is right: in this file it means that there is no answer.', mistakes: [
      [/^(?![\s\S]*sep)/, 'Everything lands in one column, because pandas looks for commas. Use `sep=";"`.', `${pd}parks = pd.read_csv("parks.csv", on_bad_lines="skip")
print(len(parks))
print(parks.isna().sum())`] ] }),
    write('How many answers does each park have? Clean the names in `parks["park"]`, and print the counts. People without a park should be counted too.', { files: parksFiles, start: `${getParks}
`, solution: `${parks2}print(parks["park"].value_counts(dropna=False))`, hint: 'Remove the spaces, use one way of writing capital letters, and count with `dropna=False`.', done: 'Three parks and one gap, instead of seven ways of writing.', mistakes: [
      [/^(?![\s\S]*dropna\s*=\s*False)/, 'One person named no park. Show this gap with `value_counts(dropna=False)`.', `${parks2}print(parks["park"].value_counts())`],
      [/^(?![\s\S]*strip)/, '`Old Quarry` is there twice, once with a space at the end. Use `.str.strip()`.', `${getParks}parks["park"] = parks["park"].str.title()
print(parks["park"].value_counts(dropna=False))`] ] }),
    write('The names are clean now. Turn `visits` into numbers: ` times` and `about ` must go. More than 100 visits a month are not possible, so make those missing.\n\nPrint the average rounded to 2 decimals, and in the same line how many answers it comes from.', { files: parksFiles, start: `${parks2}
`, solution: `${parks3}print(round(parks["visits"].mean(), 2), parks["visits"].count())`, hint: '`.str.replace` twice, `pd.to_numeric`, then `where` with `between(0, 100)`. The method `count()` leaves out the gaps.', done: 'With 999 in it, the average would have been 82.', mistakes: [
      [/^(?![\s\S]*(between|<=?\s*\d|>=?\s*\d))/, 'The 999 is still in the average. Make values above 100 missing.', `${parks2}text = parks["visits"].str.replace(" times", "").str.replace("about ", "")
parks["visits"] = pd.to_numeric(text)
print(round(parks["visits"].mean(), 2), parks["visits"].count())`],
      [/^(?![\s\S]*(about|extract))[\s\S]*coerce/, 'The answer `about 5` is lost, because `coerce` made it missing. Remove `about ` first.', `${parks2}text = parks["visits"].str.replace(" times", "")
number = pd.to_numeric(text, errors="coerce")
parks["visits"] = number.where(number.between(0, 100))
print(round(parks["visits"].mean(), 2), parks["visits"].count())`] ] }),
    write('In the middle of May, the tool changed the way it writes dates, from `2026-05-11` to `12/05/2026`, with the day first. Turn `answered` into real dates without losing one.\n\nPrint the number of missing dates, and then how many answers came in each month, such as `2026-05`, with the earliest month first.', { files: parksFiles, start: `${parks3}
`, solution: `${parks4}print(parks["answered"].isna().sum())
print(parks["answered"].dt.strftime("%Y-%m").value_counts().sort_index())`, hint: 'Read the column twice, once with each `format` and `errors="coerce"`, and join the two with `fillna`.', done: 'All 14 dates are real, and nothing was guessed.', mistakes: [
      [/%m\/%d/, 'In `14/05/2026`, the 14 cannot be a month. The format is `%d/%m/%Y`.', `${parks3}iso = pd.to_datetime(parks["answered"], format="%Y-%m-%d", errors="coerce")
other = pd.to_datetime(parks["answered"], format="%m/%d/%Y", errors="coerce")
parks["answered"] = iso.fillna(other)
print(parks["answered"].isna().sum())
print(parks["answered"].dt.strftime("%Y-%m").value_counts().sort_index())`],
      [/^(?![\s\S]*fillna)[\s\S]*coerce/, 'One format reads only half of the dates. Read the column with both, and fill the gaps of the first with the second.', `${parks3}parks["answered"] = pd.to_datetime(parks["answered"], format="%Y-%m-%d", errors="coerce")
print(parks["answered"].isna().sum())
print(parks["answered"].dt.strftime("%Y-%m").value_counts().sort_index())`] ] }),
    write('Two people answered twice. Keep only the newest answer of each person, and store the result in `parks`.\n\nPrint how many people are left, and then a table with one row per park and the columns `people` and `visits`, the average rounded to 1 decimal. People without a park are left out of the table.', { files: parksFiles, start: `${parks4}
`, solution: `${parks5}print(len(parks))
print(parks.groupby("park").agg(
    people=("id", "size"),
    visits=("visits", "mean"),
).round(1))`, hint: 'Sort by `answered`, `drop_duplicates` with `keep="last"`, then `groupby` with `agg`.', done: 'Old Quarry has an average of 1.0, and it comes from one single answer. Say so when you show this table.', mistakes: [
      [/keep\s*=\s*["']first|drop_duplicates\(\s*["']id["']\s*\)|drop_duplicates\(\s*(subset\s*=\s*)?\[?["']id["']\]?\s*\)/, 'This keeps the first row of each person, and that is the older answer. Sort by date and use `keep="last"`.', `${parks4}parks = parks.sort_values("answered").drop_duplicates("id")
print(len(parks))
print(parks.groupby("park").agg(people=("id", "size"), visits=("visits", "mean")).round(1))`],
      [/people\s*=\s*\(\s*["']visits["']/, 'This counts only people with a number of visits. Count all rows: `("id", "size")`.', `${parks5}print(len(parks))
print(parks.groupby("park").agg(people=("visits", "count"), visits=("visits", "mean")).round(1))`] ] }),
    write('The table `facts` holds the size and the benches of each park. Print a list of the parks that nobody named.\n\nThen add the facts to `parks` in a new table `joined`, keep all 12 people, and make sure that no row can multiply. Print the number of rows, and then the average number of benches for the people whose park is known, rounded to 1 decimal.', { files: parksFiles, start: `${parks5}facts = pd.read_csv("park_facts.csv")
`, solution: `${parks5}facts = pd.read_csv("park_facts.csv")
print(facts.loc[~facts["name"].isin(parks["park"]), "name"].tolist())
joined = parks.merge(facts, left_on="park", right_on="name",
                     how="left", validate="many_to_one")
print(len(joined))
print(round(joined["benches"].mean(), 1))`, hint: 'For the first part, a mask with `~` and `isin` is enough. The join needs `left_on`, `right_on`, `how` and `validate`.', done: 'Twelve people before, twelve after. And somebody should ask why nobody goes to Mill Pond.', must: [{ has: /validate\s*=/, why: 'The numbers are right. Add `validate="many_to_one"`, so the program stops if a park is ever listed twice.' }], mistakes: [
      [/^(?![\s\S]*how\s*=)/, 'The person without a park is lost. Use `how="left"` to keep everybody.', `${parks5}facts = pd.read_csv("park_facts.csv")
print(facts.loc[~facts["name"].isin(parks["park"]), "name"].tolist())
joined = parks.merge(facts, left_on="park", right_on="name", validate="many_to_one")
print(len(joined))
print(round(joined["benches"].mean(), 1))`],
      [/on\s*=\s*["'](park|name)["'](?![\s\S]*right_on)/, 'The columns have different names in the two tables. Use `left_on="park"` and `right_on="name"`.', `${parks5}facts = pd.read_csv("park_facts.csv")
print(facts.loc[~facts["name"].isin(parks["park"]), "name"].tolist())
joined = parks.merge(facts, on="park", how="left", validate="many_to_one")
print(len(joined))`] ] }),
    write('What do people like? In `likes`, the answers stand in one cell, with commas between them.\n\nPrint for each like the share of **people who answered this question**, in percent as a whole number, the largest first, and for equal shares from A to Z. Use `round(0).astype(int)`. The Series is called `percent` and has the likes as its index.', { files: parksFiles, start: `${parks5}

print(percent.to_string())`, solution: `${parks5}parks["likes"] = parks["likes"].str.split(",")
long = parks.dropna(subset=["likes"]).explode("likes")
people = long.groupby("likes").size()
share = people / long["id"].nunique() * 100
percent = share.round(0).astype(int).sort_index()
percent = percent.sort_values(ascending=False, kind="stable")

print(percent.to_string())`, hint: 'Split, drop the gaps, `explode`, count per like, and divide by the number of different ids. For the order: first `sort_index()`, then `sort_values(ascending=False, kind="stable")`. "Stable" means that equal values keep the order they had.', done: 'Over half of the people like the trees. The shares add up to more than 100, because people could choose several things. Always write that next to such numbers.', mistakes: [
      [/\/\s*len\(\s*long\s*\)/, 'That is the share of all likes, not of people. Divide by the number of different ids.', `${parks5}parks["likes"] = parks["likes"].str.split(",")
long = parks.dropna(subset=["likes"]).explode("likes")
people = long.groupby("likes").size()
percent = (people / len(long) * 100).round(0).astype(int).sort_index()
percent = percent.sort_values(ascending=False, kind="stable")

print(percent.to_string())`],
      [/\/\s*len\(\s*parks\s*\)/, 'One person did not answer this question, and is in `len(parks)`. Divide by the people who answered.', `${parks5}parks["likes"] = parks["likes"].str.split(",")
long = parks.dropna(subset=["likes"]).explode("likes")
people = long.groupby("likes").size()
percent = (people / len(parks) * 100).round(0).astype(int).sort_index()
percent = percent.sort_values(ascending=False, kind="stable")

print(percent.to_string())`] ] }) ] },

  { id: 'pandas-build', title: 'Build a cleaned survey dataset', summary: 'Two raw files in, one clean table and a log out', project: true, built: 'cleaned survey dataset', file: 'my_survey_cleaner.py', proof: { inputs: [], has: 'Rows saved: 46' }, ending: '# Start the program\nif __name__ == "__main__":\n    main()', steps: chain('', [
    read('The bus got a new timetable', 'On 1 April, the buses of Velmora got a new timetable. The travel office asked people before and after it. Amara wants to know if they are happier now.\n\nThere are two raw files, `answers_march.csv` and `answers_april.csv`. They have different column names, different dates, typing mistakes, codes and doubles.\n\nYou write a program that turns them into one clean table and a log of every decision. Here is how the April file starts.', 'with open("answers_april.csv", encoding="utf-8") as file:\n    for line in file.readlines()[:6]:\n        print(line.strip())', { files: waves }),
    { t: 'build', files: waves, given: constants, q: 'Write `read_wave(path, wave)`. Read everything as **text** with `dtype=str`, so pandas cannot guess anything. The April file calls a column `mins`; rename it to `minutes`.\n\nIf one of the `COLUMNS` is missing, raise a ValueError such as `x.csv has no column rating`.\n\nReturn only the `COLUMNS`, plus a column `wave`. So the email addresses stay out, because nobody needs them for the report.', start: 'def read_wave(path, wave):\n    ', solution: readWave, demo: 'print(read_wave("answers_april.csv", "2026-04").head(3))', hint: 'Rename first. Then check in a loop: `for name in COLUMNS:`. At the end, `table[COLUMNS].assign(wave=wave)`.', done: 'Private data that you do not keep cannot get lost. That is a rule in many offices, and a law in many countries.', checks: [
      check('Both files give the same columns', 'The result should have the columns of `COLUMNS` in this order, and then `wave`. Rename `mins` to `minutes`, and leave the email out.', 'for path in ("answers_march.csv", "answers_april.csv"):\n    t = read_wave(path, "w")\n    print(t.columns.tolist(), len(t), t["wave"].unique().tolist())', but(readWave, ['table[COLUMNS]', 'table'])),
      check('Everything is still text', 'Use `dtype=str` in `read_csv`. The program decides later what a number is.', 'print(repr(read_wave("answers_march.csv", "w").loc[0, "person"]))\nprint(repr(read_wave("answers_april.csv", "w").loc[0, "rating"]))', but(readWave, [', dtype=str', ''])),
      check('A missing column is reported', 'We read a file without `rating`. Raise a ValueError with the path and the name of the column in the message.', 'with open("short.csv", "w") as file:\n    file.write("person,answered,district,travel,minutes\\n1,2026-03-01,Eastmoor,bus,5\\n")\ntry:\n    read_wave("short.csv", "w")\n    print("no error")\nexcept ValueError as error:\n    print(error)', but(readWave, ['raise ValueError(f"{path} has no column {name}")', 'table[name] = None'])) ] },
    { t: 'build', files: waves, q: 'Districts and ways to travel have the same problem, so one function is enough.\n\nWrite `clean_words(column, fixes, known)`. It removes spaces at the ends, makes small letters, and corrects whole words with the dictionary `fixes`. A word that is not in `known` after that becomes missing.', start: 'def clean_words(column, fixes, known):\n    ', solution: cleanWords, demo: 'words = pd.Series([" BUS", "by bus", "bicycle", "scooter", None])\nprint(clean_words(words, TRAVEL_FIXES, TRAVEL).tolist())', hint: '`.str.strip().str.lower()`, then `.replace(fixes)`, and at the end `where(...isin(known))`.', done: 'One function, two columns. A correction that you find next month is one more entry in the dictionary.', checks: [
      check('Spaces and capital letters do not matter', '" BUS" and "Bus " should both become `bus`. Use `.str.strip()` and `.str.lower()`.', 'print(clean_words(pd.Series([" BUS", "Bus ", "bus"]), {}, ["bus"]).tolist())', but(cleanWords, ['.str.strip()', ''])),
      check('The corrections are used', 'Clean first, then correct with `.replace(fixes)`. "By Bus" should become `bus`.', 'print(clean_words(pd.Series(["By Bus", "on foot "]), TRAVEL_FIXES, TRAVEL).tolist())', but(cleanWords, ['column.str.strip().str.lower().replace(fixes)', 'column.replace(fixes).str.strip().str.lower()'])),
      check('Unknown words become missing', '"scooter" is not in the list of known words. Use `where` with `isin(known)`.', 'print(clean_words(pd.Series(["scooter", "bus", None]), {}, ["bus"]).isna().tolist())', but(cleanWords, ['words.where(words.isin(known))', 'words'])) ] },
    { t: 'build', files: waves, q: 'Now the numbers. Write two functions.\n\n`clean_minutes(column)`: ignore spaces and capital letters. `1 hour` means 60. Take away `about ` and ` min`. What is still not a number, such as `30-40`, becomes missing, and so does everything outside 1 to 240.\n\n`clean_rating(column)`: only 1, 2, 3, 4 and 5 stay.\n\nBoth return whole numbers with gaps, the type `Int64`. Round the minutes first.', start: 'def clean_minutes(column):\n    \n\ndef clean_rating(column):\n    ', solution: cleanNumbers, demo: 'texts = pd.Series(["35", "40 min", "About 25", "1 hour", "30-40", "999"])\nprint(clean_minutes(texts).tolist())\nprint(clean_rating(pd.Series(["4", "55", None])).tolist())', hint: 'Clean the text, then `pd.to_numeric(text, errors="coerce")`, then `where(...)`, `round()` and `astype("Int64")`. For the ratings, `isin([1, 2, 3, 4, 5])` is a good mask.', done: 'What the program does not understand becomes missing, never wrong. `extract` would have made 30 out of `30-40`.', checks: [
      check('Units and small words are understood', '"35", "40 min", "About 25" and " 1 Hour " should give 35, 40, 25 and 60. Use small letters before you replace.', 'print(clean_minutes(pd.Series(["35", "40 min", "About 25", " 1 Hour "])).tolist())', but(cleanNumbers, ['column.str.strip().str.lower()', 'column'])),
      check('Unclear texts become missing', '"30-40" and "far" are not numbers. Use `errors="coerce"`, and do not guess.', 'print(clean_minutes(pd.Series(["30-40", "far", "20"])).isna().tolist())', but(cleanNumbers, ['    number = pd.to_numeric(text, errors="coerce")\n    return number.where(number.between(1, 240))', '    number = pd.to_numeric(text.str.extract(r"(\\d+)", expand=False))\n    return number.where(number.between(1, 240))'])),
      check('Impossible minutes become missing', 'Only 1 to 240 stay. 0, 999 and 241 become missing, and 1 and 240 are fine.', 'print(clean_minutes(pd.Series(["0", "1", "240", "241", "999"])).isna().tolist())', but(cleanNumbers, ['number.where(number.between(1, 240)).round()', 'number.round()'])),
      check('Only ratings from 1 to 5 stay', '0, 6, 55 and 4.5 are not on the scale. "4" should become the number 4.', 'print([None if pd.isna(r) else float(r) for r in clean_rating(pd.Series(["4", "0", "6", "55", "4.5", "1", "5", None]))])', but(cleanNumbers, ['number.isin([1, 2, 3, 4, 5])', 'number.isin([0, 1, 2, 3, 4, 5])'])),
      check('Both give whole numbers with gaps', 'The type should be `Int64`, with a capital I. Otherwise 35 is written as 35.0 into the file.', 'print(clean_minutes(pd.Series(["35", None, "20.4"])).dtype, clean_rating(pd.Series(["4", None])).dtype)', but(cleanNumbers, ['.round().astype("Int64")', '.round()'], ['5])).astype("Int64")', '5]))'])) ] },
    { t: 'build', files: waves, q: 'March writes `2026-03-05`, April writes `05/04/2026` with the day first. Write `clean_dates(column)`, which reads both forms and returns real dates. A date that does not exist becomes missing.', start: 'def clean_dates(column):\n    ', solution: cleanDates, demo: 'print(clean_dates(pd.Series(["2026-03-05", "05/04/2026", "31/04/2026"])))', hint: 'Two times `pd.to_datetime`, each with its own `format` and `errors="coerce"`. Then `fillna`.', done: 'No guess about day and month, so no answer lands in the wrong month.', checks: [
      check('Both forms are read', '"2026-03-05" is 5 March, and "14/04/2026" is 14 April. Read each form with its own `format`.', 'print(clean_dates(pd.Series(["2026-03-05", "14/04/2026"])).dt.strftime("%d %m %Y").tolist())', but(cleanDates, ['iso.fillna(other)', 'iso'])),
      check('The day comes first', '"05/04/2026" is 5 April, not 4 May. The format is `%d/%m/%Y`.', 'print(clean_dates(pd.Series(["05/04/2026", "2026-04-05"])).dt.month.tolist())', but(cleanDates, ['    return iso.fillna(other)', '    month_first = pd.to_datetime(column, format="%m/%d/%Y", errors="coerce")\n    return iso.fillna(month_first).fillna(other)'])),
      check('Impossible dates become missing', '"31/04/2026", "soon" and a gap should stay missing. Use `errors="coerce"` both times, and do not fill these gaps with another date.', 'print(clean_dates(pd.Series(["2026-03-05", "31/04/2026", "soon", None, "2026-02-30"])).isna().tolist())', but(cleanDates, ['iso.fillna(other)', 'iso.fillna(other).ffill()'])) ] },
    read('A log that writes itself', 'You have four functions that make bad values missing. Amara will ask: how many, which ones, and why?\n\nThe next function puts a clean column into the table and writes the answer into the log. It compares the old column with the new one: a value is **lost** when it was there before and is missing now.\n\nThe log also keeps the lost texts. So everybody can see that `scooter` is not a typing mistake, and maybe add it to the list.'),
    { t: 'build', files: waves, q: 'Write `change(table, log, column, new, decision)`. It returns a **new** table in which `column` holds the values of `new`.\n\nIt also appends a dictionary to `log` with four entries: `column`, `lost` (how many values were lost), `texts` (the different lost texts, sorted, with `; ` between them) and `decision`.', start: 'def change(table, log, column, new, decision):\n    old = table[column]\n    ', solution: change, demo: 'log = []\nt = pd.DataFrame({"travel": ["bus", "scooter", None]})\nt = change(t, log, "travel", clean_words(t["travel"], {}, ["bus"]), "test")\nprint(t["travel"].tolist())\nprint(log)', hint: '`lost = old[old.notna() & new.isna()]`. For the texts, `"; ".join(sorted(lost.unique()))`. For the table, `table.copy()` and then set the column.', done: 'From now on, no value can disappear without a trace.', checks: [
      check('The new values are in the table', 'Return a table in which the column holds the values of `new`, and all other columns stay.', 't = pd.DataFrame({"a": ["1", "x"], "b": ["p", "q"]})\nr = change(t, [], "a", pd.Series(["one", None]), "d")\nprint(r["a"].isna().tolist(), r["a"][0], r["b"].tolist())', but(change, ['    return result', '    return table'])),
      check('Only real losses are counted', 'A gap that was there before is not a loss. Use `old.notna() & new.isna()`.', 'log = []\nchange(pd.DataFrame({"a": ["1", "x", None, "x", "f"]}), log, "a", pd.Series(["1", None, None, None, None]), "d")\nprint(log[0]["lost"])', but(change, ['old[old.notna() & new.isna()]', 'old[new.isna()].fillna("")'])),
      check('The log names the lost texts', 'Each lost text should be there once, sorted, with `; ` between them. The other entries are `column` and `decision`.', 'log = []\nchange(pd.DataFrame({"a": ["1", "x", None, "x", "f"]}), log, "a", pd.Series(["1", None, None, None, None]), "why")\nprint(sorted(log[0].items(), key=str))', but(change, ['sorted(lost.unique())', 'lost'])),
      check('The table that comes in stays as it was', 'Work on `table.copy()`, or use a method that returns a new table.', 't = pd.DataFrame({"a": ["1", "x"]})\nchange(t, [], "a", pd.Series(["1", None]), "d")\nprint(t["a"].tolist())', but(change, ['table.copy()', 'table'])) ] },
    { t: 'build', files: waves, q: 'Some people answered twice in the same wave. Write `latest_only(table, log)`. It keeps the newest answer per person **and** wave.\n\nAn answer without a date must not count as the newest, so sort with `na_position="first"`. Use `kind="stable"` as well, so rows with the same date keep their order.\n\nAppend to the log: `column` is `person`, `lost` is the number of removed rows, `texts` is empty, `decision` is `keep the newest answer per wave`.\n\nReturn the rows sorted by wave and person, counted from 0.', start: 'def latest_only(table, log):\n    ', solution: latest, demo: `${two}log = []\nprint(latest_only(small, log))\nprint(log)`, hint: 'Sort, then `drop_duplicates(["person", "wave"], keep="last")`. At the end, `sort_values(["wave", "person"], ignore_index=True)`.', done: 'Usually, pandas puts missing dates at the end, and then an answer without a date would have won.', checks: [
      check('The newest answer stays', 'Person 1 answered on 4 and on 9 March. Sort by `answered`, and keep the last one.', `${two}print(latest_only(small, []).query("person == '1'")["n"].tolist())`, but(latest, ['keep="last"', 'keep="first"'])),
      check('Each wave counts on its own', 'Person 2 answered in wave a and in wave b, and both answers should stay. Look for doubles in `["person", "wave"]`.', `${two}t = latest_only(small, [])\nprint(sorted(t.loc[t["person"] == "2", "n"]))`, but(latest, ['["person", "wave"], keep', '"person", keep'])),
      check('An answer without a date never wins', 'We gave person 5 one answer with a date and one without. The one with the date should stay. Use `na_position="first"`.', 't = pd.DataFrame({"person": ["5", "5"], "wave": ["a", "a"], "n": [1, 2],\n                  "answered": pd.to_datetime(["2026-03-01", None])})\nprint(latest_only(t, [])["n"].tolist())', but(latest, ['na_position="first"', 'na_position="last"'])),
      check('With equal dates, the later row wins', 'We gave it 40 people who answered twice on the same day. The second answer should stay. Add `kind="stable"`, so sorting keeps the order of equal dates.', 't = pd.DataFrame({"person": [str(n % 40) for n in range(80)], "wave": "a", "n": range(80),\n                  "answered": pd.to_datetime(["2026-03-02", "2026-03-01", "2026-03-03", "2026-03-04"] * 20)})\nprint((latest_only(t, [])["n"] >= 40).all())', but(latest, ['kind="stable",\n                                ', ''])),
      check('The rows are in order and counted from 0', 'Sort by `["wave", "person"]` with `ignore_index=True`.', `${two}t = latest_only(small, [])\nprint(t["n"].tolist(), t.index.tolist())`, but(latest, ['result.sort_values(["wave", "person"], ignore_index=True)', 'result'])),
      check('The log says how many rows went', 'One row of the test table is removed. Append a dictionary with `column`, `lost`, `texts` and `decision`.', `${two}log = []\nlatest_only(small, log)\nprint(len(log), sorted(log[0].items(), key=str))`, but(latest, ['len(table) - len(result)', 'len(result)'])) ] },
    { t: 'build', files: waves, q: 'Put the parts together. Write `clean(table, log)`, which cleans the columns in this order: `district`, `travel`, `minutes`, `rating`, `answered`. Each one goes through `change`. At the end, return `latest_only(table, log)`.\n\nThe names of the districts should start with a capital letter in the result.\n\nThe decisions are your own words. Say what becomes missing, and why.', start: `def clean(table, log):
    district = clean_words(table["district"], DISTRICT_FIXES, DISTRICTS)
    table = change(table, log, "district", district.str.title(),
                   "unknown district becomes missing")
    `, solution: cleanAll, demo: 'log = []\nmarch = clean(read_wave("answers_march.csv", "2026-03"), log)\nprint(march.head(4))\nprint(pd.DataFrame(log)[["column", "lost", "texts"]])', hint: 'Follow the example of `district`. For the numbers, it looks like this: `table = change(table, log, "minutes", clean_minutes(table["minutes"]), "...")`.', done: 'Look at the log: a 999, a 55, and two people who were there twice. All of this was hidden in a file of 26 rows.', checks: [
      check('Words are clean', 'Districts are `Eastmoor`, `Hillcrest`, `Northgate` and `Riverside`. For `travel`, use `clean_words` with `TRAVEL_FIXES` and `TRAVEL`.', 't = clean(read_wave("answers_march.csv", "w"), [])\nprint(sorted(t["district"].dropna().unique()), sorted(t["travel"].dropna().unique()))', but(cleanAll, ['TRAVEL_FIXES, TRAVEL', '{}, TRAVEL + ["by bus", "bicycle", "on foot"]'])),
      check('Numbers and dates have real types', 'Use `clean_minutes`, `clean_rating` and `clean_dates`, and store each result with `table = change(...)`.', 't = clean(read_wave("answers_april.csv", "w"), [])\nprint(t["minutes"].dtype, t["rating"].dtype, t["answered"].dtype.kind)', but(cleanAll, ['table = change(table, log, "rating"', 'change(table, log, "rating"'])),
      check('Each person is there once', 'Return `latest_only(table, log)` at the end, after the dates are clean.', 't = clean(read_wave("answers_march.csv", "w"), [])\nprint(len(t), t["person"].is_unique, t.loc[t["person"] == "1016", "minutes"].tolist())', but(cleanAll, ['return latest_only(table, log)', 'return table'])),
      check('The log has six entries in the right order', 'One for each of the five columns, and one from `latest_only`. Pass the same `log` to every function.', 'log = []\nt = clean(read_wave("answers_april.csv", "w"), log)\nprint([(e["column"], e["lost"], e["texts"]) for e in log])', but(cleanAll, ['change(table, log, "travel"', 'change(table, [], "travel"'])) ] },
    { t: 'build', files: waves, q: 'Write `add_districts(table, path)`. It reads the file with the facts, where the district is called `name`, and adds `residents` and `bus_lines` to each row. Reading is typed for you, with `Int64`, so a gap does not turn 5 lines into 5.0.\n\nAll rows of `table` must stay, the result has no column `name`, and a district that is listed twice must stop the program.', start: 'def add_districts(table, path):\n    facts = pd.read_csv(path, dtype={"residents": "Int64",\n                                     "bus_lines": "Int64"})\n    ', solution: addDistricts, demo: 'log = []\napril = clean(read_wave("answers_april.csv", "2026-04"), log)\nfull = add_districts(april, "districts.csv")\nprint(full[["person", "district", "residents", "bus_lines"]].tail(4))', hint: 'Rename `name` to `district`. Then `merge` with `on`, `how="left"` and `validate="many_to_one"`.', done: 'Somebody may write Riverside into the file twice next year, and your numbers are still safe.', checks: [
      check('The facts fit to the district', 'Riverside has 21500 residents and 5 bus lines. Join on the district, and take the column `name` out.', 't = pd.DataFrame({"person": ["1", "2"], "district": ["Riverside", "Hillcrest"]})\nr = add_districts(t, "districts.csv")\nprint(sorted(r.columns), r["residents"].tolist(), r["bus_lines"].tolist())', 'def add_districts(table, path):\n    facts = pd.read_csv(path)\n    return table.merge(facts, left_on="district", right_on="name",\n                       how="left", validate="many_to_one")'),
      check('Nobody is lost', 'People without a known district must stay. Use `how="left"`.', 't = pd.DataFrame({"person": ["1", "2"], "district": ["Riverside", None]})\nr = add_districts(t, "districts.csv")\nprint(len(r), r["residents"].isna().tolist())', but(addDistricts, [', how="left"', ''])),
      check('A district that is listed twice stops the program', 'Use `validate="many_to_one"`. Then pandas raises a MergeError instead of making more rows.', 'with open("twice.csv", "w") as file:\n    file.write("name,residents,bus_lines\\nRiverside,1,1\\nRiverside,2,2\\n")\nt = pd.DataFrame({"person": ["1"], "district": ["Riverside"]})\ntry:\n    print(len(add_districts(t, "twice.csv")))\nexcept Exception:\n    print("stopped")', but(addDistricts, [',\n                       validate="many_to_one"', ''])) ] },
    { t: 'build', files: waves, q: 'Before anything is saved, the table has to pass a test. Write `check_table(table)` with four `assert` lines, each with a message:\n\n1. no `person` is missing\n\n2. nobody is there twice in the same `wave`\n\n3. all known `minutes` are between 1 and 240\n\n4. all known ratings are between 1 and 5\n\nGaps in `minutes` and `rating` are allowed.', start: 'def check_table(table):\n    ', solution: checkTable, demo: 'log = []\ncheck_table(clean(read_wave("answers_march.csv", "2026-03"), log))\nprint("March is fine")', hint: '`table.duplicated(["person", "wave"])` gives a mask, and `not mask.any()` must be true. For the numbers, use `dropna()` before `between`.', done: 'Your cleaning functions should make this impossible. The check is there for the day when somebody changes them.', checks: [
      check('A good table passes', 'We gave it a table with gaps in `minutes` and `rating`, and the same person in two waves. That is all allowed.', stops(''), but(checkTable, ['["person", "wave"]', '"person"'])),
      check('A missing person stops it', 'Use `table["person"].notna().all()` in an `assert`, with a message.', stops('good.loc[0, "person"] = None'), but(checkTable, ['    assert table["person"].notna().all(), "A person is missing"\n', ''])),
      check('A person twice in one wave stops it', 'Look for doubles with `duplicated(["person", "wave"])`.', stops('good["wave"] = "a"'), but(checkTable, ['not double.any()', 'True'])),
      check('Impossible minutes stop it', 'We set the minutes to 0 and to 241. Both should stop the program.', `${stops('good.loc[0, "minutes"] = 0')}\n${stops('good.loc[0, "minutes"] = 241')}`, but(checkTable, ['minutes.between(1, 240).all()', '(minutes <= 240).all()'])),
      check('Impossible ratings stop it', 'We set the rating to 6 and to 0. Both should stop the program.', `${stops('good.loc[0, "rating"] = 6')}\n${stops('good.loc[0, "rating"] = 0')}`, but(checkTable, ['rating.between(1, 5)', 'rating.between(0, 5)'])) ] },
    { t: 'build', files: waves, q: 'Now the answer for Amara. Write `summary(table)`. It returns a table with one row per `travel` and `wave`, as normal columns, and with `people` (all rows), `rated` (how many gave a rating), and the averages of `minutes` and `rating`, rounded to 1 decimal.\n\nPeople whose way to travel is missing get rows of their own.', start: 'def summary(table):\n    ', solution: summary, demo: 'log = []\nboth = pd.concat([read_wave("answers_march.csv", "2026-03"),\n                  read_wave("answers_april.csv", "2026-04")],\n                 ignore_index=True)\nprint(summary(clean(both, log)))', hint: '`groupby(["travel", "wave"], dropna=False)`, then `agg` with four lines, `round(1)` and `reset_index()`.', done: 'Look at the rows of the bus: the rating went up, and the journeys got shorter. But mind the column `people`: these are small groups, and not the same people both times.', checks: [
      check('One row for each way and wave', 'Group by both columns, and call `reset_index()` so that `travel` and `wave` are normal columns.', 't = pd.DataFrame({"person": ["1", "2", "3"], "travel": ["bus", "bus", "car"], "wave": ["a", "b", "a"], "minutes": [30, 20, 10], "rating": [2, 3, 4]})\nr = summary(t)\nprint(r.columns.tolist(), r["travel"].tolist(), r["wave"].tolist())', but(summary, ['\n        .reset_index()', ''])),
      check('people counts rows, rated counts ratings', 'Use `"size"` for `people` and `"count"` for `rated`. One of our two people gave no rating.', 't = pd.DataFrame({"person": ["1", "2"], "travel": ["bus", "bus"], "wave": ["a", "a"], "minutes": [30, 20], "rating": [2, None]})\nr = summary(t)\nprint(r["people"].tolist(), r["rated"].tolist())', but(summary, ['("rating", "count")', '("person", "size")'])),
      check('The averages are rounded', 'The minutes 10, 10 and 15 should give 11.7. Use the mean and `.round(1)`.', 't = pd.DataFrame({"person": ["1", "2", "3"], "travel": ["bus"] * 3, "wave": ["a"] * 3, "minutes": [10, 10, 15], "rating": [2, 3, 3]})\nr = summary(t)\nprint(r["minutes"].tolist(), r["rating"].tolist())', but(summary, ['("minutes", "mean")', '("minutes", "median")'])),
      check('Missing ways to travel are shown', 'Use `dropna=False` in `groupby`. Otherwise these people disappear from the report.', 't = pd.DataFrame({"person": ["1", "2"], "travel": ["bus", None], "wave": ["a", "a"], "minutes": [30, 20], "rating": [2, 3]})\nprint(summary(t)["people"].sum())', but(summary, [', dropna=False', ''])) ] },
    { t: 'build', files: waves, q: 'The last part: `main()`.\n\n1. Read the March file as wave `2026-03` and the April file as `2026-04`, put them on top of each other, and print `Rows read:` with the number.\n\n2. Clean the table, add the facts from `districts.csv`, and check it.\n\n3. Save the table as `clean_answers.csv` and the log as `cleaning_log.csv`, both without row numbers.\n\n4. Print the summary, and `Rows saved:` with the number.', start: 'def main():\n    log = []\n    ', solution: main, demo: 'main()', hint: 'You have written all functions. `pd.concat([...], ignore_index=True)` for the two waves, and `pd.DataFrame(log)` for the log.', done: '49 rows came in, 46 went out, and the log explains the difference. The raw files are untouched.', checks: [
      check('It prints how many rows were read and saved', 'The program should print `Rows read: 49` at the start, and `Rows saved: 46` at the end.', 'import io, contextlib\nwith contextlib.redirect_stdout(io.StringIO()) as out:\n    main()\nprint([line for line in out.getvalue().splitlines() if line.startswith("Rows")])', but(main, ['    table = clean(table, log)\n', ''], ['summary(table)', 'len(table)'], ['    check_table(table)\n', ''])),
      check('The clean table is saved', 'We read `clean_answers.csv` after the run. It should hold 46 rows with the facts about the districts, and no row numbers. Use `index=False`.', 'import io, contextlib\nwith contextlib.redirect_stdout(io.StringIO()):\n    main()\nt = pd.read_csv("clean_answers.csv")\nprint(t.shape, t.columns.tolist(), t["minutes"].sum())', but(main, ['"clean_answers.csv", index=False', '"clean_answers.csv"'])),
      check('The log is saved', 'We read `cleaning_log.csv`. It should have six rows and the columns `column`, `lost`, `texts` and `decision`.', 'import io, contextlib\nwith contextlib.redirect_stdout(io.StringIO()):\n    main()\nt = pd.read_csv("cleaning_log.csv")\nprint(t.columns.tolist(), t["lost"].tolist())', but(main, ['pd.DataFrame(log)', 'pd.DataFrame(log[:5])'])),
      check('The table is checked before it is saved', 'We made `check_table` fail on purpose. Then `clean_answers.csv` must not be written. Call `check_table(table)` before `to_csv`.', 'import io, contextlib, os\nif os.path.exists("clean_answers.csv"):\n    os.remove("clean_answers.csv")\nkeep_check = check_table\ndef check_table(table):\n    raise AssertionError("stop")\ntry:\n    with contextlib.redirect_stdout(io.StringIO()):\n        main()\nexcept AssertionError:\n    pass\nprint(os.path.exists("clean_answers.csv"))\ncheck_table = keep_check', but(main, ['    check_table(table)\n', ''])),
      check('The summary is printed', 'Print the result of `summary(table)`.', 'import io, contextlib\nwith contextlib.redirect_stdout(io.StringIO()) as out:\n    main()\nprint("people" in out.getvalue() and "rated" in out.getvalue())', but(main, ['    print(summary(table))\n', ''])) ] },
    ask('Amara reads the summary: "The rating of the bus went up, so the new timetable is a success." What is the most honest answer?', [
      ['It looks good, but the groups are small and not the same people', 'Right. Compare the people who answered both times, ask more of them, and say how sure you are. The next course, Statistics, is about exactly that question.'],
      ['Yes, a higher average proves it', 'A few other people in April can change such an average too. It is a sign, not a proof.'],
      ['No, the data is useless because it had mistakes', 'The mistakes are found, corrected or marked, and written down. The limit is the small number of people, not the cleaning.'] ]),
    read('You built it', 'You have a program that turns messy survey files into a clean dataset, checks the result, and explains each decision in a log.\n\nDownload it, run `pip install pandas`, and start it with `python my_survey_cleaner.py`. It writes the sample files, `clean_answers.csv` and `cleaning_log.csv` into the same folder. Run it again, and you get the same result.\n\nShow the log in an interview. Then change `COLUMNS` and the lists of words, and clean a survey of your own.') ]) },
] }
