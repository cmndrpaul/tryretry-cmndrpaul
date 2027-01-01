import { check } from '../make.ts'
/** Everything here is made up: the Tidemark Museum, its town and everybody who visits. */
export const rooms = `room,visitors
Whales and Dolphins,4180
Lighthouses,1260
Shipwrecks,3350
The Fishing Village,2240
Knots and Sails,610
Under the Ice,2790
`
export const months = `month,visitors,last_year
2025-01-01,3120,3300
2025-02-01,3480,3560
2025-03-01,4210,4150
2025-04-01,5630,4480
2025-05-01,5240,4310
2025-06-01,6110,4900
2025-07-01,8920,7150
2025-08-01,9460,7820
2025-09-01,5380,4390
2025-10-01,4870,4120
2025-11-01,2950,2810
2025-12-01,3310,3050
`
/** May and June 2025, without the Mondays, when the museum is closed. */
export const days = `date,visitors,rain,shop,umbrellas
2025-05-01,152,0,341,0
2025-05-02,286,12,723,8
2025-05-03,273,0,717,0
2025-05-04,313,0,822,0
2025-05-06,137,0,354,0
2025-05-07,139,0,339,0
2025-05-08,151,1,437,2
2025-05-09,182,0,565,0
2025-05-10,308,1,839,3
2025-05-11,351,4,861,2
2025-05-13,124,0,350,0
2025-05-14,243,12,636,7
2025-05-15,169,0,472,0
2025-05-16,199,0,647,0
2025-05-17,311,0,794,0
2025-05-18,334,0,868,0
2025-05-20,169,0,377,0
2025-05-21,198,3,495,1
2025-05-22,155,0,363,0
2025-05-23,189,0,603,0
2025-05-24,323,4,861,4
2025-05-25,354,9,880,6
2025-05-27,211,11,684,7
2025-05-28,222,3,484,2
2025-05-29,154,0,461,0
2025-05-30,202,6,596,3
2025-05-31,329,4,896,1
2025-06-01,398,6,1017,6
2025-06-03,159,0,404,0
2025-06-04,177,0,436,0
2025-06-05,202,4,580,3
2025-06-06,203,1,365,1
2025-06-07,400,9,1004,5
2025-06-08,346,0,910,0
2025-06-10,162,0,381,0
2025-06-11,204,2,403,2
2025-06-12,197,0,495,0
2025-06-13,385,25,948,13
2025-06-14,321,0,891,0
2025-06-15,349,1,1005,2
2025-06-17,157,0,413,0
2025-06-18,197,0,377,0
2025-06-19,182,0,459,0
2025-06-20,240,6,559,5
2025-06-21,346,7,947,4
2025-06-22,344,3,1013,3
2025-06-24,197,0,534,0
2025-06-25,195,4,649,2
2025-06-26,210,2,652,4
2025-06-27,286,11,792,6
2025-06-28,378,6,923,5
2025-06-29,355,0,938,0
`
/** 90 visits of one week. */
export const stays = `ticket,minutes,spent
School,59,0.0
Day ticket,168,2.5
Day ticket,77,7.4
School,67,0.0
Member,35,3.0
Member,34,7.8
Day ticket,119,14.6
Member,33,0.7
School,57,0.0
Member,48,4.0
Member,32,0.8
Day ticket,116,4.0
Member,43,1.2
Member,31,2.0
Member,53,2.2
Day ticket,108,16.5
Day ticket,108,13.6
Day ticket,78,8.6
Member,34,2.2
Member,34,0.0
Day ticket,118,48.5
Member,39,1.1
Day ticket,118,17.0
Day ticket,126,0.0
Day ticket,123,62.0
Day ticket,117,3.9
Day ticket,127,0.0
Day ticket,100,2.1
Day ticket,109,10.5
Member,47,0.4
Day ticket,106,0.0
Day ticket,112,4.3
Day ticket,123,2.6
Day ticket,96,3.9
Day ticket,99,3.0
Day ticket,109,3.1
Day ticket,106,1.9
Day ticket,106,0.0
Member,34,2.3
Member,21,2.9
Member,37,0.6
Member,40,1.1
Member,44,0.9
Member,37,0.6
Member,39,7.1
Day ticket,122,5.6
Member,47,0.0
Member,44,0.0
School,71,0.0
Day ticket,100,3.8
School,64,0.0
Member,30,5.1
Day ticket,127,12.6
Day ticket,101,1.6
Member,31,0.0
Day ticket,97,8.2
Day ticket,67,0.0
Day ticket,119,6.7
Day ticket,105,6.4
Day ticket,108,0.0
School,66,0.0
Day ticket,115,2.6
Member,39,2.7
Member,38,2.6
School,63,0.0
Day ticket,85,0.2
Member,38,0.0
Day ticket,78,1.5
Member,50,7.7
Member,33,1.5
Day ticket,108,10.1
Member,47,0.0
Day ticket,97,1.9
Day ticket,100,1.7
Day ticket,75,9.7
Day ticket,114,7.2
Day ticket,121,1.4
Day ticket,117,4.2
Day ticket,102,1.3
School,65,0.0
Day ticket,113,0.4
Day ticket,74,2.5
Member,35,0.0
Day ticket,96,14.7
Day ticket,117,2.4
Day ticket,103,0.4
Member,43,0.0
Member,39,8.1
Day ticket,87,9.6
Day ticket,108,1.5
`
export const plt = 'import matplotlib.pyplot as plt\n\n'
export const both = 'import pandas as pd\nimport matplotlib.pyplot as plt\n\n'
/** The first lines of most programs in this course. */
export const get = (name: string, dates = '') => `${both}${name} = pd.read_csv("${name}.csv"${dates && `, parse_dates=["${dates}"]`})\n`
export const sheet = 'fig, ax = plt.subplots()\n'
/** Visitors of four rooms in each month of 2025. Under the Ice opened in April. */
export const byMonth = { 'room_months.csv': `month,Whales,Shipwrecks,Under the Ice,Lighthouses
1,1010,820,,300
2,1120,900,,330
3,1350,1100,,380
4,1500,1180,1700,400
5,1480,1120,1390,390
6,1800,1390,1480,450
7,2600,2050,1900,640
8,2750,2150,1980,700
9,1560,1230,1240,420
10,1420,1160,1080,380
11,900,760,690,240
12,1050,830,740,260
` }
/** For the build steps. Closing at the end of a probe means the charts are not drawn again for every check, so Run is much faster. */
export const look = (label: string, why: string, probe: string, example: string) => check(label, why, `${probe}\nplt.close("all")`, example)
