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

- Two views (Wade, Dec 26). The original page (computers and tablets) is for reading and comments only: no Add, Edit or Delete. Adding, editing and deleting are done in the app, `app.html`, with a key link.
- Wade and Fabi (Dec 26): the app's Wade / Fabi drop-down picks whose diary; either key edits either one, weights included. The original page shows Wade's diary only.
- Sign-in (Wade, Dec 26): in the app, tap ＋ and type your own password once; the phone remembers it and the app opens on that person's diary. The drop-down still switches. A key link, `app.html?k=KEY`, does the same without typing. Anyone with a password or key link can add, edit and delete. The keys are the Worker's WADE_PASS and optional FABI_PASS secrets; never put a key link in this repo.
- Sign-in on computers too (Wade, Dec 26): the original page asks for the same passwords as the phone app, at the same address, once per computer.
- Phone app is its own page, `app.html` (Wade, Dec 26). Top: Wade / Fabi drop-down for whose diary to look at (last view and tab remembered). Bottom icons: ☀️ morning weight and 🌙 night weight (line through the new lows, then the lows newest first), ＋ record (⚖️ weight in lbs, 🥤 drink name and oz, 🥗 food: 📸 camera, 🖼️ phone picture or 📂 reuse, then item and quantity), 📓 journal (big pictures, item and quantity, 7 days at a time), 💬 messages (one chat of everyone's HTML Comment Box comments on both diaries, shown as "Tim → Wade", in date order with the newest at the bottom; the last 30 days, older ones load at the top; at the bottom, pick To Wade or To Fabi and write with your name). Record always saves to the signed-in person's own diary. Fabi records weight too. Old app links (`?app=1`) forward to it.
- Computers and phones (Wade, Dec 26): computers and tablets get the original page with its comments; phones opening the plain address go to the app page (`?classic=1` opens the original page on a phone). Links: `app.html?k=KEY` (Wade's or Fabi's key) adds and edits in either diary, picked by the drop-down; `app.html` asks for a password (Wade's or Fabi's, or a look-only guest password, see HANDOFF.md). The old no-password friends link (`?who=wade`) is gone. Guest passwords hide a diary, they do not protect it: the site is public.
- Messages (Wade, Dec 26): the sender is filled in, with no name box: whoever is signed in, on the phone and on the original page alike. The app's "To" drop-down lists everyone else plus Everyone. Messages to Fabi go in Fabi's thread, all others in Wade's; names read "Wade to Tim" or "Wade to Everyone" when the message isn't for the thread's owner. On computers the original page shows the chat (`app.html?pane=tim`) in a fixed pane on the right.
- Rounds (Wade, Dec 26): every day shows "Round 1 Day 1" and so on, 90 days to a round. Wade's Round 1 Day 1 is Dec 7, 2026; Fabi's is Dec 28, 2026, with no Round 0.
- Original page: the pictures on the left (`icons/wade.jpg`, `icons/fabi.jpg`) switch between the two diaries and point the messages pane's "To" at that person.
- Chat (Wade, Dec 26): Messenger-style bubbles with photos and GIFs, in the app and in Tim's pane. GIF search uses Giphy and needs `GIPHY_KEY` in Cloudflare.
