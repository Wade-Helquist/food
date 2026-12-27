# Handoff: food diary app (state on Dec 26, 2026)

Read this first when picking the work up in a new Claude Code session (cloud, Windows desktop, anywhere).
No passwords or keys that can change a diary are in this file or anywhere in the repo. They live only in Cloudflare. (The look-only guest passwords are not secret.)

## What this is

- Site: https://wade-helquist.app/food/ (GitHub Pages, served from `main` of `Wade-Helquist/food`).
- Saver: Cloudflare Worker `food` at https://food.wadeut.workers.dev/ (code in `worker/src/`). It commits each save to this repo. Cloudflare deploys it on every push to `main`.
- Diaries: `data.js` is Wade's, `fabi.js` is Fabi's (same shape). Photos are in `photos/`.
- Comments: HTML Comment Box, one thread per day per person.

## The new app: `app.html`

The phone page: phones that open the home page are sent here. Computers and tablets keep the original page.

- Top: Wade / Fabi drop-down (last view and tab are remembered).
- Bottom buttons: Morning, Night (boxes like the original page's top boxes, chart, then every new low), Add (weight in lbs; drink name and oz; food from camera, phone picture or a reused picture, then item and quantity), Journal (a box per day with Round and Day, weights, badges, liquid, then the food as boxes 3 across: time, picture or the food's symbol, count, name, Edit; foods that share one photo share one box; tap a picture for full screen; edit and delete; Edit asks for the picture first, with the same four squares as Add (Camera, Phone picture, Reuse, No photo) and a Keep button when there is a photo, then the words), Chat (messages about both diaries in date order; "From" is the name typed with the password, "To" is explained under Private messages), styled like Facebook Messenger, with photos and GIFs. Tapping the round grey "Aa" box opens a popup in the center of the screen (`#cpop`, `popChat`) with "To", the text box, the photo and GIF buttons and a blue paper plane; closing it keeps the draft. The messages pane on Tim's page has no popup: there the same buttons sit in a bar at the bottom. Messages to Everyone live in HTML Comment Box: its form is hidden and the app's bar fills it in and presses Send.
- GIF search needs a free Giphy key saved in Cloudflare as the secret `GIPHY_KEY`; without it the GIF button stays hidden. The saver hands the key to the page (`GET /?giphy=1`) because Giphy wants browsers to ask it directly. Free keys allow 100 searches an hour.
- Entry screens: every button and entry box on a screen is the same height and shares the space above the keyboard (`--btn`, `.row`, `fitSheet`).
- Keyboard: the box being typed in must always be in view above the keyboard (Wade, Dec 26), on every screen and in the message popup. `seen` measures the free part, `fitTyping` fits the screens to it, `showTyping` scrolls to the box. `interactive-widget=resizes-content` makes Android shrink the page itself.
- New photos take about a minute to reach the site. Until then the phone that saved it shows its own copy (`LOCAL_PICS`, and `picKeep` for 30 minutes across restarts). Without a copy the box says "Loading photo…" and tries again every 5 seconds for 2 minutes (`picWait`).
- Date and time: every Add and Edit screen has the date, the time and a sun or moon, big and centered on top (`.when`, `at`, `showWhen`). Add shows now, or the time the photo was taken when the file has one (`takenAt`, EXIF; a date before Oct 2026 or still to come is ignored); Edit shows the entry's own, with a "Use photo time" button when a new picture is picked. A weight follows its Morning or Night button; otherwise 4 AM to 6 PM is the sun.
- Changing them: on Add and Edit, tap the date or the time in that big line for the phone's own picker (`editWhen`). Changed ones turn green, and Save shows on the picture screen too. A weight has the date plus Morning and Night buttons. The saver moves the entry with its pictures (`moveEntry`), refuses a time still to come, and never replaces a weight already there (`moveWeight`).
- Look (Dec 26): one drawn icon set (`ICONS`, `ic("name")`) instead of emoji, white cards with a soft shadow, app-icon style buttons with labels, the diary's photo on the name button, text that follows the phone's text size on iPhone. Text sizes: seven only, `--t-xl` to `--t-cap` (34, 28, 22, 20, 17, 15, 13 px at the normal setting); use one of them for anything new. Wade found bigger text too large twice, so don't make it bigger without asking. These styles sit together at the end of the style block and must not change `html.pane`, the messages on Tim's page.
- A meal is only the foods with the exact same time (Wade, Dec 26). They show in one frame, "7:54 PM Meal" (or "Drinks" when all are drinks): one Edit when saved together, an Edit on each box when saved apart. Everything else is a box of its own, and the day is in time order (`byTime`). Tim's page still repeats the time on each box.
- Weight squares, here and on the original page, show just the day ("Day 19"), or "Round 0" before Round 1.

One address for everyone: https://wade-helquist.app/food . Computers and tablets get the original page; phones get the app, and the address bar keeps showing `/food/` (`app.html` hides its own name; the manifest `id` keeps apps already installed on Android the same app).

Links that still work (always give them with https://):

| Link | For | Gives |
|---|---|---|
| `app.html?k=KEY` | Wade and Fabi | add, edit, delete in either diary (drop-down picks whose) |
| `app.html` | anyone with a password | asks once; a guest password looks only |

`KEY` is the value of the `WADE_PASS` secret in Cloudflare. Sign-in: the app asks for a password the first time it opens and shows nothing until it gets one (the messages pane uses the original page's sign-in). The old friends link, `?who=wade`, asks too: give friends the Wade-only guest password. Type `WADE_PASS` or `FABI_PASS` once; the phone remembers it and opens on that person's diary. The drop-down still switches.

Guest passwords (Dec 26), look and message but no add, edit or delete: one shows Wade's diary, one Fabi's, one both, and one is Tim's: it shows both and signs his messages "Tim". Wade says these aren't secret, so they are in `worker/src/index.js` (`GUESTS`), scrambled with SHA-256 so they can't be read there. Of the passwords, only the two that edit, `WADE_PASS` and `FABI_PASS`, are in Cloudflare. The saver tells the app which one was typed (`whoami`) and refuses every save made with one. The app checks again each time it opens, so changing one turns the old password off. Capitals don't matter when typing one. This hides a diary, it does not protect it: see Open decisions 1.

Names (Dec 27): both sign-ins ask for a name with the password, and that name (`foodName` on the device) signs the person's messages. Anyone signed in before stays signed in: Wade, Fabi and Tim keep their names, and a guest is asked for a name once, before writing. "From ... Change" in the message popup changes it. `names.js`, shared by both pages, tidies names; a look-only password can't use Wade's or Fabi's name.

Private messages (Dec 27): "To" offers Wade, Fabi and Everyone, nothing else, minus yourself and a diary a guest can't see. Wade and Fabi can also pick Tim, so they can answer. Guests can write but can't be written to, and can't pick Tim. Names are never added on their own: only when Wade says so, for example when a guest starts a weight loss journey, add the name to `list` in `names.js` (the pages and the saver both read it).
- One chat for all (Wade, Dec 27): a direct message shows in it only for its writer and whoever was picked, in purple; messages to Everyone stay blue and gray.
- Tim's old messages to Wade show as direct (Wade, Dec 27): those signed "Tim" or "Tim to Wade" in Wade's public threads are purple and show only to Tim and Wade (`timToWade` in `names.js`). That is only how the pages show them: they are still on the public comment site, not moved or deleted.
- All but Everyone are private: only the writer and whoever was picked can read them. They are in the saver's own storage (`worker/src/private.js`, a Durable Object named `Mail`, set up by `wrangler.toml` on deploy), not in the repo or the comment threads. Never rename or delete that class: the messages are in it. There is no backup.
- Everyone is the group chat, still in HTML Comment Box, which anyone on the internet can read. So are the direct messages sent before this, which were only labelled.
- The password and name say who somebody is, with nothing more to type (Wade, Dec 27: "no extra password"; a PIN was live for a few minutes and removed, don't bring it back). Wade's, Fabi's and Tim's names need their own password; Fabi's works with Wade's too. A guest's name goes with the guest password it first wrote with.
- Limits: guests who share a password are told apart only by the name they type, so one who types another's name can read that person's private messages and write as them. A phone signed in with Wade's password and no name counts as Wade. Whoever runs the Cloudflare account could read the storage.
- Undo and Edit (Dec 27): Undo is under each direct message you sent, tap twice (`dm-undo`). Edit is only on your last one (`dm-edit`): it then says "Edited" to both, and saving it blank deletes it. Deleting is for good, with the photo, for everyone it went to. Only the writer's name can do either; open pages catch up within 30 seconds. Messages to Everyone have neither: HTML Comment Box has no editing, and only its owner, signed in there, can delete.
- The email alert for a private message to Wade says who wrote, never the words.

Files shared by both pages (`names.js`, `emoji.js`, `comments.js`) are asked for fresh on every visit, like `data.js`. GitHub Pages lets phones keep a file for 10 minutes; on Dec 26 a new `app.html` with an old `names.js` left Chat blank. Load any new shared file the same way, and keep changes to it working with the page before, which can still be up to 10 minutes old.

## The original page: `index.html` (computers and tablets, what Tim uses)

- Sign-in (Dec 26): asks for the same passwords as the phone app and shows nothing until it gets one. Same saver check (`whoami`) and same storage names, so signing in on either page signs in both on that device. A one-diary guest sees only that picture; Wade and Fabi start on their own diary. Sign out is under the pictures. Still read-only for everyone.
- Shows the last 7 days; Load more at the bottom adds 7 more each time, back to the start of the round. The round buttons open other rounds the same way. The Day drop-down jumps to a day that is loaded.
- No Add, Edit or Delete buttons; those are only in the app. `?classic=1` opens this page on a phone.
- Left pane: Wade's and Fabi's pictures switch the diary and point the messages pane at that person.
- Right pane, 900 px and wider: messages, written as whoever is signed in (`app.html?pane=tim`). On narrower screens a Messages button in the corner opens the same chat. Each day's Messages button opens it for that day.
- Food is in boxes 4 across, like the weight boxes (3 or 2 across only where the column is too thin). Symbols for food without a picture come from `emoji.js`, shared with the app.
- Every day shows its Round and Day, 90 days to a round. Wade's Round 1 Day 1 is Dec 7, 2026; Fabi's is Dec 28, 2026, and Fabi has no Round 0 (anything earlier shows as "Before Day 1" and its weights don't count). Until something is logged, Fabi's charts, weight boxes and Day 1 show empty with "--"; these are display only.
- Sizes on this page: body text 18 px (about 25% over normal print), headings 19 to 28 px, nothing under 15 px, the messages pane the same size as the page.

Everything described here is on `main`. Saver version `2026-12-27d`: `who` picks the diary, either password edits either diary. The saver's comment alert skips any sender with "Wade" in the name.

## Open decisions (Wade's to make)

1. Fabi's privacy. The Wade-only guest password hides Fabi but the site and repo are public, so her diary is reachable by anyone with the plain address. Truly private would mean serving the site from the Worker with view keys and making the repo private. Not built, not approved.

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
