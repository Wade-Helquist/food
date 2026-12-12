# Tim's Project 75 lb Weight Loss Challenge

A large-print food diary, one block per day, with meal photos, weigh-ins and weight graphs.

- `index.html`: the page
- `data.js`: the log, one object per day
- `meals.js`: meals for the Meals tab
- `comments.js`: public comments setup (HTML Comment Box, no sign-in)
- `photos/`: meal photos
- Round 1 and later show one week at a time (weeks start Monday, default this week). At the top: a week drop-down (weeks after this one greyed out) and a day drop-down for days with entries in that week. Previous week and Next week buttons at the bottom.
- Meals with a Meals tab section: the day entry shows only the meal name (linked) and the amount eaten; the ingredient list lives only on the Meals tab (Wade, Dec 11).
- Photos: a meal's Base and ingredient photos show only on the Meals tab, with no date link. The plate or bowl he ate shows on the day page and also on the Meals tab with its date link (Wade, Dec 11).
- Day field `mood` shows a big face by the date: "grin" 🤩 Great day, "smile" 😊 Good day, "okay" 😐 Okay day, "off" ☹️ Off day, "rough" 😬 Rough day, "tough" 😢 Tough day, "bad" 😭 Bad day, "squiggly" 🥴 So-so day, "sad" 😞 Not a good day (Wade, Dec 12; replaces star).
