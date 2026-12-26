# Handoff: food diary app (state on Dec 26, 2026)

Read this first when picking the work up in a new Claude Code session (cloud, Windows desktop, anywhere).
No passwords or keys are in this file or anywhere in the repo. They live only in Cloudflare.

## What this is

- Site: https://wade-helquist.app/food/ (GitHub Pages, served from `main` of `Wade-Helquist/food`).
- Saver: Cloudflare Worker `food` at https://food.wadeut.workers.dev/ (code in `worker/src/`). It commits each save to this repo. Cloudflare deploys it on every push to `main`.
- Diaries: `data.js` is Wade's, `fabi.js` is Fabi's (same shape). Photos are in `photos/`.
- Comments: HTML Comment Box, one thread per day per person.

## The new app: `app.html`

One page that is meant to become the whole site.

- Top: Wade / Fabi drop-down (last view and tab are remembered).
- Bottom buttons: Morning, Night (weight lows chart, then lows newest first), Add (weight in lbs; drink name and oz; food from camera, phone picture or a reused picture, then item and quantity), Journal (big pictures, item and quantity, 7 days at a time, edit and delete), Chat (everyone's comments on both diaries in date order, newest at the bottom, with a To Wade / To Fabi box).
- Look: fills the screen, app-icon style buttons with labels, large text that follows the phone's text size on iPhone.

Three links, nothing to type:

| Link | For | Gives |
|---|---|---|
| `app.html?k=KEY` | Wade and Fabi | add, edit, delete in either diary (drop-down picks whose) |
| `app.html` | Tim | see both, no editing |
| `app.html?who=wade` | Wade's friends | see Wade only, no drop-down, no editing |

`KEY` is the value of the `WADE_PASS` secret in Cloudflare. Sign-in (on the pull request): tap ＋ and type `WADE_PASS` or `FABI_PASS` once; the phone remembers it and opens on that person's diary. The drop-down still switches.

## What is live on `main` now

- `app.html` (latest version) at https://wade-helquist.app/food/app.html
- The original page `index.html`, unchanged, still the home page.
- Saver version `2026-12-26m`: reads the passcode from `WADE_PASS` (old `PASSCODE` name still accepted). It writes to Wade's diary only and ignores `who`.
- Wade's weights added by hand on Dec 26: Dec 25 night 235.8, Dec 26 morning 235.4.

## What is only on the pull request (not live)

Draft PR 1, branch `claude/add-app-fabi`: https://github.com/Wade-Helquist/food/pull/1

- `fabi.js`, so Fabi's diary exists.
- Saver changes: `who` picks the diary, either key edits either diary, Fabi can record weight, `whoami`, `FABI_PASS`.
- `index.html` is the original page plus a phones-only forward to `app.html`. Computers and tablets keep the original page and its comments (Wade, Dec 26). `?classic=1` opens it on a phone. It has no Add, Edit or Delete buttons; those are only in the app.
- `manifest.webmanifest` and `icons/` for the home-screen icon.

Until the PR is merged, the app refuses to save to Fabi's diary so nothing is misfiled into Wade's.

## Open decisions (Wade's to make)

1. Merge PR 1? It sends phones (including Tim's, if he uses one) to the app, leaves computers on the original page, and turns on Fabi's diary. Not approved yet. `main` was merged in on Dec 26 (saver version `2026-12-26n`); main gets a new commit on every save, so merge it again if GitHub shows a conflict, then re-run the checks below.
2. Fabi's privacy. The Wade-only link hides Fabi but the site and repo are public, so her diary is reachable by anyone with the plain address. Truly private would mean serving the site from the Worker with view keys and making the repo private. Not built, not approved.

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
- Small app changes have been pushed to both the PR branch and `main` (only `app.html`) so Wade can test live on his phone.
- Keep explanations short and plain; send screenshots.

## Cloud environment

Claude Code cloud environment named `food` (personal): installs `wrangler@4`, allows the site, the Worker, Google Fonts and HTML Comment Box hosts, sets `TZ=America/Denver`. Pick it when starting a new cloud session on this repo.
