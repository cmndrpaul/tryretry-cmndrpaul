/** Everything here is made up: the city of Velmora, its districts, and everyone who answers. */
export const survey = `id,district,travel,minutes,days,rating
101,Riverside,bus,35,5,3
102,Northgate,car,20,5,4
103,Hillcrest,bike,15,4,5
104,Riverside,bus,50,5,2
105,Eastmoor,train,45,3,4
106,Northgate,walk,10,5,5
107,Hillcrest,car,30,5,3
108,Eastmoor,bus,60,2,1
109,Riverside,bike,25,5,4
110,Northgate,car,25,4,
111,Eastmoor,train,,3,4
112,Hillcrest,bus,40,5,2
113,Riverside,car,30,1,3
114,Northgate,bike,20,5,4
115,Riverside,bus,55,4,1
`
export const pd = 'import pandas as pd\n\n'
/** The first lines of most programs in this course. */
export const load = `${pd}survey = pd.read_csv("survey.csv")\n`
