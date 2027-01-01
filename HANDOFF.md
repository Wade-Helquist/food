# Handoff: food diary app (state on Dec 27, 2026)

Read this first when picking the work up in a new Claude Code session (cloud, Windows desktop, anywhere).
No passwords or keys that can change a diary are in this file or anywhere in the repo. They live only in Cloudflare. (Tim's look-only password is not secret.)

## What this is

- Site: https://wade-helquist.app/food/ (GitHub Pages, served from `main` of `Wade-Helquist/food`).
- Saver: Cloudflare Worker `food` at https://food.wadeut.workers.dev/ (code in `worker/src/`). It commits each save to this repo. Cloudflare deploys it on every push to `main`.
- Diaries: `data.js` is Wade's, `fabi.js` is Fabi's (same shape). Photos are in `photos/`.
- Chat: in the saver. Messages from before Dec 28, 2026 are partly in HTML Comment Box, one thread per day per person.

## The new app: `app.html`

The phone page: phones that open the home page are sent here. Computers and tablets keep the original page.

- Top: Wade / Fabi drop-down (last view and tab are remembered).
- Bottom buttons: Morning, Night (boxes like the original page's top boxes, chart, then every new low), Add (weight in lbs; exercise; drink name and oz; food from camera, phone picture or a reused picture, then item and quantity), Journal (a box per day with Round and Day, weights, badges, liquid, then the food as boxes 3 across: time, picture or the food's symbol, count, name, Edit; foods that share one photo share one box; tap a picture for full screen; edit and delete; Edit asks for the picture first, with the same four squares as Add (Camera, Phone picture, Reuse, No photo) and a Keep button when there is a photo, then the words), Chat (one for everybody; see Chat below), written like a phone's group text (Wade, Dec 28: "Just like texting on a phone group chat with multiple people exactly like that"), with photos and GIFs. The bar with the photo button, the text box and the paper plane is at the bottom, and sits on the keyboard while typing (`fitChat`); the box starts as one rounded line and grows, like Messenger's. No popup (Wade, Dec 29: "messenger like writing box no pop-up", and the font stays as it is); there was one from Dec 26. The Wade / Fabi drop-down is hidden there, since the chat is the same for both.
- GIF search needs a free Giphy key saved in Cloudflare as the secret `GIPHY_KEY`; without it the GIF button stays hidden. The saver hands the key to the page (`GET /?giphy=1`) because Giphy wants browsers to ask it directly. Free keys allow 100 searches an hour.
- Entry screens: every button and entry box on a screen is the same height and shares the space above the keyboard (`--btn`, `.row`, `fitSheet`).
- Keyboard: the box being typed in must always be in view above the keyboard (Wade, Dec 26), on every screen and in the chat. `seen` measures the free part, `fitTyping` fits the screens to it, `showTyping` scrolls to the box. `interactive-widget=resizes-content` makes Android shrink the page itself.
- New photos take about a minute to reach the site. Until then the phone that saved it shows its own copy (`LOCAL_PICS`, and `picKeep` for 30 minutes across restarts). Without a copy the box says "Loading photo…" and tries again every 5 seconds for 2 minutes (`picWait`).
- Date and time: every Add and Edit screen has the date, the time and a sun or moon, big and centered on top (`.when`, `at`, `showWhen`). Add shows now, or the time the photo was taken when the file has one (`takenAt`, EXIF; a date before Oct 2026 or still to come is ignored); Edit shows the entry's own, with a "Use photo time" button when a new picture is picked. A weight follows its Morning or Night button; otherwise 4 AM to 6 PM is the sun.
- Get AI name (Wade, Dec 31: "Have a get ai name button opus 5.6"): on Add, under a new food picture. Only a tap sends that picture, with up to 60 food names already in the diary, through the saver (`food-name`, `worker/src/name.js`) to Claude Opus 5.6. The answer fills in Item and, when it can be counted, Quantity; nothing is saved until Save, and never ounces. Wade and Fabi only, not Tim. It needs the secret `ANTHROPIC_API_KEY` in Cloudflare, from a Claude Console account that is paid apart from a Claude subscription; without it the button says so. The saver's address says if it is found.
- Talk to add (Wade, Dec 31: "everything that is inside can be done by voice ... Make the ai talk back and lead to the finalized entry and understand more than just yes and no ... something elderly could even use ... Keep the old as well hold add to get ai"): hold Add, or tap Talk to add on its screen (for who can't hold). A tap on Add opens the old screen as before. `voice.js` listens with the phone's own speech recognition and reads aloud with its own voice; the words, the entry so far, the last 3 days' food and exercise, the food and picture names and the last weights go through the saver (`voice`, `worker/src/voice.js`) to Claude Opus 5.6, which answers what to say and the entry so far. Needs `ANTHROPIC_API_KEY`, like Get AI name.
  - It covers weight, drinks, food (several at once), day and time, exercise (start, stop, label, one already over, find my walk, throw away, picture), pictures and sign out. "Take a picture" opens the camera in the page and "take it" takes it; a picture of food nobody named goes to Get AI name. A picture already on the phone needs one tap, because phones don't let a page look through them.
  - Nothing is saved on Claude's word alone: the page reads the entry back from the entry itself, and only a yes to exactly that saves it, through the same `save` as the buttons. Starting, stopping and naming an exercise need no yes.
  - Phones only let a page speak after a touch ends, so it opens while Add is held and talks when the finger lifts; if speech is still blocked, the big button asks for one tap. Never listen while it speaks, and use a new recognizer each time: iPhones (iOS 27) go deaf otherwise, and some versions only listen once until the app is closed. Typing and tapping always work too.
  - Tested with a stand-in microphone, voice and Claude only, never on a real phone.
- Changing them: on Add and Edit, tap the date or the time in that big line for the phone's own picker (`editWhen`). Changed ones turn green, and Save shows on the picture screen too. A weight has the date plus Morning and Night buttons. The saver moves the entry with its pictures (`moveEntry`), refuses a time still to come, and never replaces a weight already there (`moveWeight`).
- Look (Dec 26): one drawn icon set (`ICONS`, `ic("name")`) instead of emoji, white cards with a soft shadow, app-icon style buttons with labels, the diary's photo on the name button, text that follows the phone's text size on iPhone. Text sizes: seven only, `--t-xl` to `--t-cap` (34, 28, 22, 20, 17, 15, 13 px at the normal setting); use one of them for anything new. Wade found bigger text too large twice, so don't make it bigger without asking. These styles sit together at the end of the style block and must not change `html.pane`, the messages on Tim's page.
- A meal is only the foods with the exact same time (Wade, Dec 26). They show in one frame, "7:54 PM Meal" (or "Drinks" when all are drinks): one Edit when saved together, an Edit on each box when saved apart. Everything else is a box of its own, and the day is in time order (`byTime`). Tim's page still repeats the time on each box.
- Weight times (Wade, Dec 28), on both pages, rules in `sleep.js` (shared with the saver): each weight shows when it was logged (`weight.morningAt`, `nightAt`, Denver time, set by the saver). A weight typed in later (a night weight the next morning) shows no time. Past times came from when each weight was first saved in git; Dec 7's are unknown. Hours slept were shown for a day and taken off (Wade, Dec 28).
- Weigh-in boxes (Wade, Dec 28), on both pages, every day: the first box is the morning weight (sun, its time), the last is the night weight (moon, its time), whatever time the food has (`weighBox`). No box until that weight is logged; one with no known time says Morning or Night instead. The weights in the day's heading are still there.
- Exercise, redone Dec 29 (Wade: "Re do whole feature start over best UI an uX principals"): one screen behind Add's fourth square, with one thing to do at a time. No bottom button and no History; the squares are in the Journal.
  - Start: a box to type a label and one round button. It only shows after a tap on Exercise: the app never opens on it, and nothing else says an exercise is started except the red dot on Add (Wade, Dec 29: "Remove the start that shows up before you click on excersise"). Started: when it started, how long so far, a round Stop, Camera and Phone picture, Throw away. Closing the app changes nothing. The label can be typed here too; it waits in `foodExLabel-wade`.
  - Stop saves by itself (Wade: "should auto save on stop with summary screen") and shows the summary: how long, from and to, one box to type a label, the picture, Done (to the Journal), Edit or delete. The label saves itself; without one it says Exercise. There are no labels to pick from, not even used ones (Wade: "no last used or frequency used labels").
  - The one picture goes on by itself, no form: its time from the picture (`takenAt`) and the street address (Wade: "pulled from phone location"). From the camera it is where the phone is then; for a picture already on the phone, only the location saved inside it, which many phones remove (then there is no address). OpenStreetMap's Nominatim turns it into an address, asked straight from the phone. Before Stop, a tap on the picture corrects these.
  - If saving fails, everything stays on the phone and it saves itself when the app opens, comes back or is online again (`exAgain`), or with Try again. More than 24 hours asks when it started.
  - Edit has the start (on top), the stop, the label, and steps in Fabi's diary only (Google counts Wade's).
  - Find my walk (Wade, Dec 31: "look back and find when activity ramped up"), under Start, only for Wade in Wade's own diary: for a walk that wasn't started in the app. The saver (`steps-find`, `findWalk` in `worker/src/steps.js`) looks through Google's single step records of the last 6 hours for the last walk, which has to be steady (60 steps or more, minute after minute), so bursts from packing or housework aren't taken for one, or for its start; steady pacing indoors can't be told apart; the app fills in the start, and now as the stop when the walk was still going in the last 15 minutes. Both can be changed, then it saves like Stop does, and the summary takes the picture.
  - The start is also in the saver's private storage (`run` in `private.js`, kind `dm-ex-run`) from the moment Start is tapped (one of Wade's had vanished from the phone, Dec 29). The app asks for it when it opens, comes back, or the diary is switched, so a lost one comes back and another phone shows it too. Saved or thrown away ones are remembered as gone and never come back. The picture is only on the phone until Stop.
  - Until saved, it waits on the phone per diary: the two times in `foodTimer-wade`, the picture in `foodExPics-wade` and the cache `food-ex-pics`.
  - Saved as `day.exercise` (`t`, `name`, `sec`, and maybe `steps` and `pics`), apart from `entries`. The original page shows it too, in time order with the food, look only (Wade: "for Tim as well").
  - Steps (`steps`) are for each session, optional. Steps, not miles, everywhere (Wade, Dec 28). Typed ones win; without any, they come from Google Health by the start and end time (next point); the address is not used to count them.
  - One square for each exercise, on both pages, like a food's. The picture (it can be Wade in the mirror) and the address are not on the public site or in the diary file, which anyone can read: they are in the saver's private storage (`shot` and `place` in `private.js`), for Wade, Fabi and Tim, with no backup. The diary only has the picture's number and `loc: true`.
- Steps (Wade, Dec 28: "Let's do steps everywhere", instead of miles), on both pages, only in Wade's diary: the household steps of each day from Wade's Google Health (see the next point), and the steps of each exercise, which are Google's count between its start and end times (no location used). Rules in `steps.js`, the saver's part in `worker/src/steps.js` (a Durable Object named `Steps`: Google's sign-in and the steps are only there, not in the repo). It needs `GOOGLE_HEALTH_ID` and `GOOGLE_HEALTH_SECRET` in Cloudflare; without them nothing shows. Then Wade sees a Connect Google Health button on today's box, once; it comes back if Google ends the sign-in. Google is asked at most every 10 minutes. The saver's address, opened in a browser, says what Google last answered (a code and a reason, never step counts). The Google app must be "In production", or the sign-in ends after 7 days. Google only lets it be published with a home page and a privacy page filled in under Branding; the privacy page is `privacy.html`. It works since Dec 29, 2026, with only a phone: counting has to be on in Google Health under Devices, Phone. Google's totals came out far below its own app (788 instead of about 6,000), so for today and yesterday, and exercises on those days, the saver also adds up Google's single records for each counter (phone, watch, app) and keeps the highest, never the sum, so nothing is counted twice. The saver's address also says which of these had all of today's steps.
- Miles and household steps (Wade, Dec 29: "excersise miles and leftover household steps"): exercise is in miles, Google's own distance between its start and end; the rest of the day's steps, the total minus the exercise ones, are called household steps. The day's total itself is not shown, and no miles for a whole day, which a phone mostly guesses from steps. The running total of this week (Monday to Sunday) is once at the top, above the days, not on them. One exercise shows its steps and its miles. An exercise with no steps yet (the phone sends them when Google Health is opened) has a Get steps button in Wade's own app for a week, which says how. The saver asks Google about it again after a minute that first day, then every 10 minutes for a week; the app asks three more times while it is open.
- Weight squares, here and on the original page, show just the day ("Day 19"), or "Round 0" before Round 1.

One address for everyone: https://wade-helquist.app/food . Computers and tablets get the original page; phones get the app, and the address bar keeps showing `/food/` (`app.html` hides its own name; the manifest `id` keeps apps already installed on Android the same app).

Links that still work (always give them with https://):

| Link | For | Gives |
|---|---|---|
| `app.html?k=KEY` | Wade and Fabi | add, edit, delete in either diary (drop-down picks whose) |
| `app.html` | Wade, Fabi and Tim | asks once; Tim's password looks only |

`KEY` is the value of the `WADE_PASS` secret in Cloudflare. Sign-in: the app asks for a password the first time it opens and shows nothing until it gets one (the messages pane uses the original page's sign-in). The old friends link, `?who=wade`, asks too. Type `WADE_PASS` or `FABI_PASS` once; the phone remembers it and opens on that person's diary. The drop-down still switches.

Three logins only (Wade, Dec 27): Wade, Fabi and Tim. The guest passwords and the name asked with a password are gone; the password says who somebody is. Phones signed in with a guest password are asked to sign in again. Tim's looks at both diaries and writes messages, but can't add, edit or delete. Wade says it isn't secret, so it is in `worker/src/index.js` (`TIM`), scrambled with SHA-256; `WADE_PASS` and `FABI_PASS` are only in Cloudflare. The saver tells the app which one was typed (`whoami`; Tim still comes back as `user: "guest"`, so pages already open keep working). Tim's password is checked again each time the app opens. Capitals don't matter in it. This hides a diary, it does not protect it: see Open decisions 1. A phone that used Wade's password with Fabi's name, from when a name was typed, still counts as Fabi until it signs out.

Chat (Wade, Dec 28: "No direct message complication simple send to chat no dropdown"): one chat for Wade, Fabi and Tim, the same whichever diary is open. There is no "To": Send goes to the other two. Your own messages are on the right in blue, the others on the left in gray with the name over them. An open chat looks for new messages every 10 seconds.
- New messages are in the saver's own storage (`worker/src/private.js`, a Durable Object named `Mail`, set up by `wrangler.toml` on deploy), not in the repo or on a public site. Never rename or delete that class: the messages are in it. There is no backup. Whoever runs the Cloudflare account could read them. `dm-send` without `to` goes to both others; a page still open from before names one person, and that still works.
- Older messages are in the same chat. The ones to Everyone, and the oldest, are in HTML Comment Box, which anyone on the internet can read; the pages only read it now, nothing new is sent there.
- Direct messages from before Dec 28 keep their readers: Tim never gets the ones between Wade and Fabi, or from people with no login. Those show a lock to Wade and Fabi. The rule is `shows` in `names.js`, and the saver holds to it too.
- Nothing more to type than the password (Wade, Dec 27: "no extra password"; a PIN was live for a few minutes and removed, don't bring it back).
- No Undo, Edit or Delete on messages (Wade, Dec 28: "Remove edit delete undo"); they were there from Dec 27. The saver still answers `dm-undo` and `dm-edit`, for pages still open from before.
- The email alert to Wade for a message from Fabi or Tim says who wrote, never the words.

Files shared by both pages (`names.js`, `emoji.js`, `sleep.js`, `steps.js`, `fresh.js`, `comments.js`; and the app's own `voice.js`) are asked for fresh on every visit, like `data.js`. GitHub Pages lets phones keep a file for 10 minutes; on Dec 26 a new `app.html` with an old `names.js` left Chat blank. Load any new shared file the same way, and keep changes to it working with the page before, which can still be up to 10 minutes old.

Total weight loss (Wade, Dec 30): in the app, Morning and Night each have their own on top, from that tab's first weight to its lowest, then that tab's chart and lows. Never mix the two: one combined total (244.4 at night to 234.2 in the morning) was on both pages for a few hours that day and was taken off both. The original page has its Morning and Night boxes, as before.

A page left open (Dec 30, `fresh.js`): both pages read the diaries again when they are looked at again and every 5 minutes, and draw again only when something changed. Before, an open app went back to its old copy 20 minutes after a save, so a new lowest weight went away until the app was closed and opened.

## The original page: `index.html` (computers and tablets, what Tim uses)

- Sign-in (Dec 26): asks for the same passwords as the phone app and shows nothing until it gets one. Same saver check (`whoami`) and same storage names, so signing in on either page signs in both on that device. Wade and Fabi start on their own diary. Sign out is under the pictures. Still read-only for everyone.
- Shows the last 7 days; Load more at the bottom adds 7 more each time, back to the start of the round. The round buttons open other rounds the same way. The Day drop-down jumps to a day that is loaded.
- No Add, Edit or Delete buttons; those are only in the app. `?classic=1` opens this page on a phone.
- Left pane: Wade's and Fabi's pictures switch the diary. The messages pane stays the same.
- Right pane, 900 px and wider: messages, written as whoever is signed in (`app.html?pane=tim`). On narrower screens a Messages button in the corner opens the same chat. Each day's Messages button opens it for that day.
- Notes box (Wade, Dec 30: "bringing back the html box daily notes boxes"): a green framed box at the end of every day, both diaries, for whoever is signed in. Send to chat sends the note straight to the saver (`dm-send`, with that diary and day), so it is in the same private chat, not in HTML Comment Box (`noteBox`). Words not sent yet stay when the page draws itself again (`NOTES`, `redraw`), not after a reload. Wade wants the rest of this page kept as it is.
- Food is in boxes 4 across, like the weight boxes (3 or 2 across only where the column is too thin). Symbols for food without a picture come from `emoji.js`, shared with the app.
- Every day shows its Round and Day, 90 days to a round. Wade's Round 1 Day 1 is Dec 7, 2026; Fabi's is Dec 28, 2026, and Fabi has no Round 0 (anything earlier shows as "Before Day 1" and its weights don't count). Until something is logged, Fabi's charts, weight boxes and Day 1 show empty with "--"; these are display only.
- Sizes on this page: body text 18 px (about 25% over normal print), headings 19 to 28 px, nothing under 15 px, the messages pane the same size as the page.

Everything described here is on `main`. Saver version `2026-12-28g`: `who` picks the diary, either password edits either diary. The saver's comment alert skips any sender with "Wade" in the name.

## Open decisions (Wade's to make)

1. Fabi's privacy. The pages ask for a password, but the site and repo are public, so both diaries are reachable by anyone with the plain address. Truly private would mean serving the site from the Worker with view keys and making the repo private. Not built, not approved.

2. `comments.js` holds an HTML Comment Box moderator key, which is public with the rest of the site. Wade can change it at HTML Comment Box.

## Known harmless red check

"Workers Builds: food" fails on every non-main commit in about 15 seconds: "Your Wrangler configuration is missing a `previews` block." Cloudflare runs `wrangler preview` on branches. It is not caused by the code; `main` deploys fine. Fix when wanted: Cloudflare > Workers > food > Settings > Build > Branch control > turn off preview builds. Do not add a `[previews]` block with production values (`BRANCH = "main"` would let a preview write to the live diary).

## How to check changes

- `node --check --input-type=module < worker/src/index.js`
- `npx wrangler deploy --dry-run` in the repo root.
- Serve the folder (`python3 -m http.server`) and open `app.html` in a phone-sized browser. Playwright with the Worker and HTML Comment Box stubbed was used for every change so far. Saving has not been tested against the live saver or on a real phone by Claude.
- Saver health: open https://food.wadeut.workers.dev/ and read the version and "PASSCODE: found".

## Working rules Wade has set

- Never ask for or paste passwords or tokens in chat; never put a key link in the repo.
- Ask before merging the PR or changing what Tim sees.
- No separate preview pages: Wade looks at the live site on his own devices.
- Keep explanations short and plain; send screenshots.

## Cloud environment

Claude Code cloud environment named `food` (personal): installs `wrangler@4`, allows the site, the Worker, Google Fonts and HTML Comment Box hosts, sets `TZ=America/Denver`. Pick it when starting a new cloud session on this repo.
