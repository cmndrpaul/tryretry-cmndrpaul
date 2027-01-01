import type { Files, Step } from '../types.ts'

export const py = String.raw
/** Some tills put an invisible mark at the start of a file. */
const bom = '\uFEFF'

/** What the tills dropped: one file for each shop and day. */
export const tills: Files = {
  'inbox/hill_2026-03-02.jsonl': `{"receipt": "H-101", "line": 1, "at": "2026-03-01T23:20:00Z", "sku": "P05", "qty": 1, "cents": 450}
{"receipt": "H-101", "line": 2, "at": "2026-03-01T23:20:00Z", "sku": "P09", "qty": 1, "cents": 290}
{"receipt": "H-102", "line": 1, "at": "2026-03-01T23:55:00Z", "sku": "P03", "qty": 2, "cents": 280}
{"receipt": "H-103", "line": 1, "at": "2026-03-02T02:30:00Z", "sku": "P01", "qty": 3, "cents": 540}
{"receipt": "H-104", "line": 1, "at": "2026-03-02T05:15:00Z", "sku": "P06", "qty": 1, "cents": 590}
{"receipt": "H-105", "line": 1, "at": "2026-03-02T10:40:00Z", "sku": "P10", "qty": 2, "cents": 740}
{"receipt": "H-103", "line": 1, "at": "2026-03-02T02:30:00Z", "sku": "P01", "qty": 3, "cents": 540}
`,
  'inbox/hill_2026-03-03.jsonl': `{"receipt": "H-201", "line": 1, "at": "2026-03-02T23:05:00Z", "sku": "P03", "qty": 1, "cents": 140}
{"receipt": "H-202", "line": 1, "at": "2026-03-03T01:45:00Z", "sku": "P31", "qty": 2, "cents": 480}
{"receipt": "H-203", "line": 1, "at": "2026-03-03T04:00:00Z", "sku": "P02", "qty": 2, "cents": 520}

{"receipt": "H-203", "line": 2, "at": "2026-03-03T04:00:00Z", "sku": "P04", "qty": 1, "cents": 320}
{"receipt": "H-204", "line": 1, "at": "2026-03-03T08:20:00Z", "sku": "P08", "qty": 1, "cents": 680}
{"receipt": "H-205", "line": 1, "at": "2026-03-03T11:45:00Z", "sku": "P07", "qty": 2, "cents": 420}
`,
  'inbox/hill_2026-03-04.jsonl': `{"receipt": "H-301", "line": 1, "at": "2026-03-03T23:30:00Z", "sku": "P05", "qty": 3, "cents": 1350}
{"receipt": "H-302", "line": 1, "at": "2026-03-04T00:35:00Z", "sku": "P03", "qty": 2, "cents": 310}
{"receipt": "H-303", "line": 1, "at": "2026-03-04T03:25:00Z", "sku": "P09", "qty": 2, "cents": 580}
{"receipt": "H-304", "line": 1, "at": "2026-03-04T06:50:00Z", "sku": "P04", "qty": 1, "cents": 320}
{"receipt": "H-305", "line": 1, "at": "2026-03-04T09:10:00Z", "sku": "P01", "qty": 2, "cents": 360}
{"receipt": "H-305", "line": 2, "at": "2026-03-04T09:10:00Z", "sku": "P10", "qty": 1, "cents": 370}
`,
  'inbox/hill_2026-03-05.jsonl': `{"receipt": "H-401", "line": 1, "at": "2026-03-04T23:15:00Z", "sku": "P03", "qty": 3, "cents": 465}
{"receipt": "H-402", "line": 1, "at": "2026-03-05T02:05:00Z", "sku": "P06", "qty": 1, "cents": 590}
{"receipt": "H-403", "line": 1, "at": "2026-03-05T04:40:00Z", "sku": "P05", "qty": 1, "cents": 450}
{"receipt": "H-404", "line": 1, "at": "2026-03-05T07:55:00Z", "sku": "P02", "qty": 2, "cents": 520}
{"receipt": "H-405", "line": 1, "at": "2026-03-05T10:25:00Z", "sku": "P09", "qty": 2, "cents": 580}
`,
  'inbox/market_2026-03-02.txt': `${bom}receipt;line;sold_at;code;qty;amount
M-101;1;02.03.2026 07:12;P05;1;4,50
M-101;2;02.03.2026 07:12;P03;2;2,80
M-102;1;02.03.2026 09:40;P01;2;3,60   
M-102;2;02.03.2026 09:40;P07;1;2,10

M-103;1;02.03.2026 12:05;P08;1;6,80
M-104;1;02.03.2026 17:31;P06;1;5,90
M-104;2;02.03.2026 17:31;P04;1;3,20
`,
  'inbox/market_2026-03-03.txt': `receipt;line;sold_at;code;qty;amount
M-201;1;03.03.2026 07:25;P03;1;1,40
M-202;1;03.03.2026 08:50;P02;2;5,20
M-202;2;03.03.2026 08:50;P10;1;3,70
M-203;1;03.03.2026 11:15;P04;1;3,2O
M-204;1;03.03.2026 13:02;P09;3;8,70
M-205;1;03.03.2026 18:20;P05;2;9,00
M-206;1;03.03.2026 19:05;P01;1;1,80
`,
  'inbox/market_2026-03-04.txt': `receipt;line;sold_at;code;qty;amount
M-301;1;04.03.2026 07:40;P05;2;9,00
M-302;1;04.03.2026 10:10;P03;4;6,20
M-303;1;04.03.2026 12:45;P08;1;6,80
M-303;2;04.03.2026 12:45;P10;2;7,40
M-304;1;04.03.2026 16:02;P07;3;6,30
M-305;1;04.03.2026 18:44;P06;1;5,90
`,
  'inbox/market_2026-03-05.txt': `receipt;line;sold_at;code;qty;amount
M-401;1;05.03.2026 07:08;P05;1;4,50
M-402;1;05.03.2026 09:15;P04;2;6,40
M-403;1;05.03.2026 11:50;P01;3;5,40
M-403;2;05.03.2026 11:50;P02;1;2,60
M-404;1;05.03.2026 15:30;P03;2;3,10
M-405;1;05.03.2026 19:20;P08;2;13,60
`,
  'inbox/river_2026-03-02.txt': `receipt;line;sold_at;code;qty;amount
R-101;1;02.03.2026 08:05;P04;1;3,20
R-102;1;02.03.2026 09:22;P06;2;11,80
R-103;1;02.03.2026 11:48;P02;1;2,60
R-103;2;02.03.2026 11:48;P03;3;4,20
R-104;1;02.03.2026 14:10;P04;-1;-3,20
R-105;1;02.03.2026 17:55;P09;2;5,80
`,
  'inbox/river_2026-03-03.txt': `receipt;line;sold_at;code;qty;amount
R-201;1;03.03.2026 07:35;P05;1;4,50
R-202;1;03.03.2026 10:02;P08;2;13,60
R-203;1;03.03.2026 12:30;P01;2;3,60
R-203;2;03.03.2026 12:30;P07;2;4,20
R-204;1;03.03.2026 16:48;P10;1;3,70
R-205;1;03.03.2026 19:11;P03;2;2,80
`,
  'inbox/river_2026-03-03_v2.txt': `receipt;line;sold_at;code;qty;amount
R-201;1;03.03.2026 07:35;P05;1;4,50
R-202;1;03.03.2026 10:02;P08;1;6,80
R-203;1;03.03.2026 12:30;P01;2;3,60
R-203;2;03.03.2026 12:30;P07;2;4,20
R-204;1;03.03.2026 16:48;P10;1;3,70
R-205;1;03.03.2026 19:11;P03;2;2,80
`,
  'inbox/river_2026-03-04.txt': `receipt;line;sold_at;code;qty;amount
R-301;1;04.03.2026 07:50;P03;2;3,10
R-302;1;04.03.2026 09:05;P09;1;2,90
R-302;2;04.03.2026 09:05;P05;1;4,50
R-303;1;04.03.2026 13:25;P02;2;5,20
R-304;1;04.03.2026 15:40;P09;-1;-2,90
R-305;1;04.03.2026 18:02;P06;1;5,90
R-306;1;04.03.2026 19:30;P01;2;3,60
`,
  'inbox/river_2026-03-05.txt': `receipt;line;sold_at;code;qty;amount
R-401;1;05.03.2026 08:18;P04;1;3,20
R-402;1;05.03.2026 10:44;P05;2;9,00
R-403;1;05.03.2026 12:12;P10;2;7,40
R-403;2;05.03.2026 12:12;P01;1;1,80
R-404;1;05.03.2026 17:05;P07;2;4,20
R-405;1;05.03.2026 18:57;P08;1;6,80
`,
  'inbox/station_2026-03-02.jsonl': `{"receipt": "S-101", "line": 1, "at": "2026-03-01T22:58:00Z", "sku": "P08", "qty": 1, "cents": 680}
{"receipt": "S-102", "line": 1, "at": "2026-03-01T23:30:00Z", "sku": "P05", "qty": 2, "cents": 900}
{"receipt": "S-103", "line": 1, "at": "2026-03-02T00:10:00Z", "sku": "P09", "qty": 1, "cents": 290}
{"receipt": "S-104", "line": 1, "at": "2026-03-02T04:20:00Z", "sku": "P01", "qty": 1, "cents": 180}
{"receipt": "S-105", "line": 1, "at": "2026-03-02T09:45:00Z", "sku": "P03", "qty": 2, "cents": 280}
{"receipt": "S-106", "line": 1, "at": "2026-03-02T10:05:00Z", "sku": "P04", "qty": 1, "cents": 320}
`,
  'inbox/station_2026-03-03.jsonl': `{"receipt": "S-201", "line": 1, "at": "2026-03-02T23:02:00Z", "sku": "P09", "qty": 2, "cents": 580}
{"receipt": "S-202", "line": 1, "at": "2026-03-02T23:48:00Z", "sku": "P05", "qty": 1, "cents": 450}
{"receipt": "S-203", "line": 1, "at": "2026-03-03T01:30:00Z", "sku": "P07", "qty": 1, "cents": 210}
{"receipt": "S-204", "line": 1, "at": "2026-03-03T05:40:00Z", "sku": "P06", "qty": 1, "cents": 590}
{"receipt": "S-205", "line": 1, "at": "2026-03-03T09:20:00Z", "sku": "P08", "qty": 1, "cents": 680}
{"receipt": "S-205", "line": 2, "at": "2026-03-03T09:20:00Z", "sku": "P03", "qty": 1, "cents": 140}
`,
  'inbox/station_2026-03-04.jsonl': `{"receipt": "S-301", "line": 1, "at": "2026-03-03T23:10:00Z", "sku": "P05", "qty": 1, "cents": 450}
{"receipt": "S-302", "line": 1, "at": "2026-03-03T23:52:00Z", "sku": "P03", "qty": 400, "cents": 62000}
{"receipt": "S-303", "line": 1, "at": "2026-03-04T00:25:00Z", "sku": "P09", "qty": 3, "cents": 870}
{"receipt": "S-304", "line": 1, "at": "2026-03-04T04:55:00Z", "sku": "P02", "qty": 1, "cents": 260}
{"receipt": "S-305", "line": 1, "at": "2026-03-04T08:35:00Z", "sku": "P04", "qty": 2, "cents": 640}
{"receipt": "S-306", "line": 1, "at": "2026-03-04T10:15:00Z", "sku": "P10", "qty": 1, "cents": 370}
`,
  'late/station_2026-03-05.jsonl': `{"receipt": "S-401", "line": 1, "at": "2026-03-04T22:55:00Z", "sku": "P05", "qty": 2, "cents": 900}
{"receipt": "S-402", "line": 1, "at": "2026-03-04T23:40:00Z", "sku": "P09", "qty": 2, "cents": 580}
{"receipt": "S-403", "line": 1, "at": "2026-03-05T03:10:00Z", "sku": "P08", "qty": 1, "cents": 680}
{"receipt": "S-404", "line": 1, "at": "2026-03-05T06:25:00Z", "sku": "P01", "qty": 2, "cents": 360}
{"receipt": "S-405", "line": 1, "at": "2026-03-05T10:30:00Z", "sku": "P03", "qty": 1, "cents": 155}
`,
}

/** Typed by the shop managers when they close. */
export const totals: Files = {
  'closing_totals.csv': `shop,day,total
market,2026-03-02,28.90
river,2026-03-02,24.40
hill,2026-03-02,28.90 
station,2026-03-02,26.50
market,2026-03-03,33.00
river,2026-03-03,25.60
hill,2026-03-03,25.60
station,2026-03-03,26.50
market,2026-03-04,41.60
river,2026-03-04,22.30
hill,2026-03-04,39.20
station,2026-03-04,25.90
market,2026-03-05,35.60
river,2026-03-05,32.40
hill,2026-03-05,26.05
station,2026-03-05,26.75
`,
}

/** The product list. A change adds a line with a later day. */
export const productList: Files = {
  'products.csv': `code,name,category,price,valid_from
P01,Bananas 1 kg,Fruit,1.80,2026-01-01
P02,Apples 1 kg,Fruit,2.60,2026-01-01
P03,Milk 1 L,Dairy,1.40,2026-01-01
P04,"Eggs, 10 pack",Dairy,3.20,2026-01-01
P05,Sourdough loaf,Bakery,4.50,2026-01-01
P06,Rice 2 kg,Pantry,5.90,2026-01-01
P07,Tomatoes 500 g,Vegetables,2.10,2026-01-01
P08,Ground coffee 250 g,Pantry,6.80,2026-01-01
P09,Orange juice 1 L,Drinks,2.90,2026-01-01
P10,Cheddar 200 g,Dairy,3.70,2026-01-01
P03,Milk 1 L,Dairy,1.55,2026-03-04
P09,Orange juice 1 L,Chilled,2.90,2026-03-04
`,
}

/** The fifth day, for the practice project. */
export const friday: Files = {
  'friday/closing_totals.csv': `shop,day,total
market,2026-03-06,15.40
river,2026-03-06,25.70
hill,2026-03-06,12.90
station,2026-03-06,18.00
`,
  'friday/hill_2026-03-06.jsonl': `{"receipt": "H-501", "line": 1, "at": "2026-03-05T23:08:00Z", "sku": "P03", "qty": 2, "cents": 310}
{"receipt": "H-502", "line": 1, "at": "2026-03-06T02:20:00Z", "sku": "P13", "qty": 1, "cents": 350}
{"receipt": "H-503", "line": 1, "at": "2026-03-06T05:05:00Z", "sku": "P10", "qty": 1, "cents": 370}
{"receipt": "H-504", "line": 1, "at": "2026-03-06T09:50:00Z", "sku": "P02", "qty": 1, "cents": 260}
`,
  'friday/market_2026-03-06.txt': `receipt;line;sold_at;code;qty;amount
M-501;1;06.03.2026 07:18;P05;1;4,50
M-502;1;06.03.2026 09:50;P03;2;3,10
M-503;1;06.03.2026 12:30;P04;1;3,20
M-504;1;06.03.2026 17:05;P01;2;3,60
`,
  'friday/river_2026-03-06.txt': `receipt;line;sold_at;code;qty;amount
R-403;2;05.03.2026 12:12;P01;1;1,80
R-404;1;05.03.2026 17:05;P07;2;4,20
R-405;1;05.03.2026 18:57;P08;1;6,80
R-501;1;06.03.2026 08:12;P08;1;6,80
R-502;1;06.03.2026 11:05;P13;2;7,00
R-503;1;06.03.2026 15:45;P09;1;2,90
R-504;1;06.03.2026 18:35;P05;2;9,00
`,
  'friday/station_2026-03-06.jsonl': `{"receipt": "S-501", "line": 1, "at": "2026-03-05T22:57:00Z", "sku": "P05", "qty": 1, "cents": 450}
{"receipt": "S-502", "line": 1, "at": "2026-03-06T00:15:00Z", "sku": "P09", "qty": 2, "cents": 580}
{"receipt": "S-503", "line": 1, "at": "2026-03-06T04:10:00Z", "sku": "P06", "qty": 1, "cents": 590}
{"receipt": "S-504", "line": 1, "at": "2026-03-06T08:40:00Z", "sku": "P01", "qty": 1, "cents": 180}
`,
}

export const files: Files = { ...tills, ...totals, ...productList }

/** The whole code after the last build step of a lesson, which the next lesson starts from. */
export const after = (steps: Step[]) => {
  const s = steps.filter((x) => x.t === 'build').at(-1)!
  return `${s.setup}
${s.solution}`
}

/** A wrong answer made from the model answer, by changing a few places. */
export const mine = (code: string, ...swaps: [string, string][]) => swaps.reduce((c, [from, to]) => {
  if (!c.includes(from)) throw new Error(`Not in the model answer: ${from}`)
  return c.replace(from, () => to)
}, code)
