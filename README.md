# Tim's Project 75 lb Weight Loss Challenge

A large-print food diary, one block per day, with meal photos, weigh-ins and weight graphs.

- `index.html`: the page
- `data.js`: the log, one object per day
- `meals.js`: meals for the Meals tab
- `comments.js`: public comments setup (HTML Comment Box, no sign-in)
- `fabi.js`: Fabi's food, same shape as `data.js` (Dec 26)
- `manifest.webmanifest`, `icons/`: the phone Add app
- `photos/`: meal photos
- Round 1 and later open on the last 7 days (today and the 6 days before); the week drop-down also has each Monday-start week. At the top: a week drop-down (weeks after this one greyed out) and a day drop-down for days with entries in that week. Previous week and Next week buttons at the bottom.
- Meals with a Meals tab section: the day entry shows only the meal name (linked) and the amount eaten; the ingredient list lives only on the Meals tab (Wade, Dec 11).
- Photos: a meal's Base and ingredient photos show only on the Meals tab, with no date link. The plate or bowl he ate shows on the day page and also on the Meals tab with its date link (Wade, Dec 11).
- Day field `mood` shows a big face by the date: "losing" ⭐ Losing day, "steady" 🙂 Steady day, "slip" 😬 Slip day, "setback" 😞 Setback day (Wade, Dec 12). No face until the night weight is in.

- Weight fixes he asks for (Dec 17): Dec 16 night 243.8 entered as 239.8 (he subtracted 4 lb for 62 oz water drunk just before bed).

- Two views (Wade, Dec 26). On a computer the site is for reading and comments only: no Add, Edit or Delete. On a phone, `?app=1` (or the home screen icon) opens only the Add app, styled as an iPhone app on iPhone and an Android app on Android (`?app=ios` / `?app=android` forces a look).
- Wade and Fabi (Dec 26): each has a passcode. The app has a Wade / Fabi switch for whose food it is. A day where Fabi logged food shows a Wade column and a Fabi column. Weigh-ins are Wade's only.
- No typed passwords (Wade, Dec 26): each person gets a personal link, `?app=1&k=THEIR-KEY`. Opening it signs them in on that phone; anyone with the link can add, edit and delete. The keys are the Worker's PASSCODE (Wade) and PASSCODE_FABI (Fabi) secrets; never put a personal link in this repo.
- Two reading links (Wade, Dec 26): the plain address is Wade's diary (with a Fabi column on days she logged), and `?who=fabi` is Fabi's diary. Each has its own comments.
- Phone app is its own page, `app.html` (Wade, Dec 26). Top: Wade / Fabi drop-down for whose diary to look at (last view and tab remembered). Bottom icons: ☀️ morning weight and 🌙 night weight (line through the new lows, then the lows newest first), ＋ record (⚖️ weight in lbs, 🥤 drink name and oz, 🥗 food: 📸 camera, 🖼️ phone picture or 📂 reuse, then item and quantity), 📓 journal (big pictures, item and quantity, 7 days at a time), 💬 messages (one chat of everyone's HTML Comment Box comments on both diaries, shown as "Tim → Wade", in date order with the newest at the bottom; the last 30 days, older ones load at the top; at the bottom, pick To Wade or To Fabi and write with your name). Record always saves to the signed-in person's own diary. Fabi records weight too. Old app links (`?app=1`) forward to it.
- Computers and phones (Wade, Dec 26): computers and tablets get the original page with its comments; phones opening the plain address go to the app page (`?classic=1` opens the original page on a phone). Three links: `app.html?k=KEY` (Wade's or Fabi's key) adds and edits in either diary, picked by the drop-down; `app.html` shows both, look only; `app.html?who=wade` shows Wade only, with no drop-down and only Wade's messages. The Wade-only link hides Fabi, it does not protect her diary: the site is public.
