# food Worker (Cloudflare: food.wadeut.workers.dev)

Lets Wade add food (text + photo) or a weigh-in from the site's ➕ Add button.
The page posts to this Worker; the Worker checks the passcode, then commits the change
(data.js, and photos/<id>.jpg for a photo) to this repo in one commit. GitHub Pages rebuilds the site.

- Time and date: Denver time when he presses Save ("Yesterday" moves it back one day).
- Food: each line he types is one item; the photo sits beside the entry. No amounts are added.
- Weight: morning or night, at the top of that day.

Secrets live only in Cloudflare (Settings > Variables and Secrets), never in this repo:
- GITHUB_TOKEN: fine-grained token, only this repo, Contents read and write.
- PASSCODE: Wade's passcode for the Add app.
- PASSCODE_FABI: Fabi's passcode. Until it is set, Fabi can't sign in.

Wade's food is saved in data.js, Fabi's in fabi.js. The app sends `who` (wade or fabi) with each post.

Deployed by Cloudflare Workers Builds from this folder (root directory `worker`).
Once it has an address, put it in ADD_URL in index.html; the Add button shows only then.
