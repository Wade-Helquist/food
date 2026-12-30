// The chat (Wade, Dec 28: "no direct message complication simple send to chat"): one for Wade, Fabi and Tim, and each message goes to the other two. The messages are
// kept here, in the saver's own storage (a Durable Object with SQLite), never in the repo. The public comment threads (HTML Comment Box) only have older ones.
// Before Dec 28 a message could go to one person: Wade and Fabi both read all of those, Tim only his own. The password says who somebody is, with nothing more
// to type (Wade, Dec 27: "no extra password").
import { DurableObject } from "cloudflare:workers";
import "../../names.js";

const KNOWN = ["Wade", "Fabi", "Tim"];
const key = n => n.normalize("NFC").toLowerCase();
const no = (error, status = 400, more = {}) => ({ status, body: { ok: false, error, ...more } });
const yes = more => ({ status: 200, body: { ok: true, ...more } });

// Who this password writes as: "wade", "fabi" or "tim". Wade's may still be on Fabi's phone from when a name was typed, so there the name decides.
export const nameFor = (pass, typed) => pass === "tim" ? "Tim" : pass === "fabi" || globalThis.foodName.clean(typed) === "Fabi" ? "Fabi" : "Wade";

export class Mail extends DurableObject {
  // people: names from when guests could write, still used to show those messages. It keeps the columns it was made with; salt, pin, fails and locked are from the few minutes there was a PIN and are no longer read.
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS people (k TEXT PRIMARY KEY, name TEXT NOT NULL, scope TEXT NOT NULL, salt TEXT, pin TEXT, since INTEGER NOT NULL DEFAULT 0, fails INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, sender TEXT NOT NULL, rcpts TEXT NOT NULL, about TEXT NOT NULL, text TEXT NOT NULL, photo BLOB, nonce TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS shot (id TEXT PRIMARY KEY, photo BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS place (id TEXT PRIMARY KEY, text TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS run (who TEXT PRIMARY KEY, start INTEGER, gone TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS box (k TEXT NOT NULL, id INTEGER NOT NULL, PRIMARY KEY (k, id)) WITHOUT ROWID;`);
    // edited: when its writer last changed it (Dec 27, added after the first messages were saved).
    if (!this.one("SELECT 1 AS x FROM pragma_table_info('mail') WHERE name = 'edited'")) this.sql.exec("ALTER TABLE mail ADD COLUMN edited INTEGER"); }
  // Takes a message away for good, with its photo, for everyone it was sent to.
  drop(id) { this.ctx.storage.transactionSync(() => { this.sql.exec("DELETE FROM box WHERE id = ?", id); this.sql.exec("DELETE FROM mail WHERE id = ?", id); }); }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] || null; }
  person(k) { return this.one("SELECT * FROM people WHERE k = ?", k); }
  nameOf(k) { return KNOWN.find(n => key(n) === k) || (this.person(k) || {}).name || k; }
  async call(b, name) {
    const k = key(name), people = globalThis.foodName.to(name), boxes = JSON.stringify(name === "Tim" ? [k] : ["wade", "fabi"]);
    // The messages this person may read. since: a box shows nothing from before it, set for a few people when there was a PIN.
    const mine = "id IN (SELECT id FROM box JOIN mail USING (id) LEFT JOIN people USING (k) WHERE k IN (SELECT value FROM json_each(?)) AND at >= COALESCE(since, 0))";
    if (b.kind === "dm-list") { const after = Number.isSafeInteger(b.after) ? b.after : 0;
      const list = this.sql.exec("SELECT id, at, sender, rcpts, about, text, edited, photo IS NOT NULL AS pic FROM mail WHERE " + mine + " AND id > ? ORDER BY id DESC LIMIT 1000", boxes, after).toArray().reverse();
      return yes({ me: name, list: list.map(m => ({ id: m.id, at: m.at, from: this.nameOf(m.sender), to: JSON.parse(m.rcpts).map(x => this.nameOf(x)), about: m.about, text: m.text, pic: !!m.pic, edited: m.edited || 0 })), people,
        // For a page already open: which older messages are still here, so it drops one that was undone, and the ones changed since it last asked (rev).
        ...(after ? { kept: this.sql.exec("SELECT id FROM mail WHERE " + mine + " AND id <= ?", boxes, after).toArray().map(r => r.id), edits: this.sql.exec("SELECT id, text, edited FROM mail WHERE " + mine + " AND id <= ? AND edited > ?", boxes, after, Number.isSafeInteger(b.rev) ? b.rev : 0).toArray() } : {}) }); }
    // Pictures of exercise (Wade, Dec 28), some of Wade in the mirror, and the address typed for each: kept here and not on the public site. Wade, Fabi and Tim may see them; Tim can't add or delete. The diary has just their numbers.
    if (b.kind === "dm-ex-get") { const m = this.one("SELECT photo FROM shot WHERE id = ?", String(b.id || "")); return m ? { status: 200, photo: m.photo } : no("That photo isn't here.", 404); }
    if (b.kind === "dm-ex-place") return yes({ place: (this.one("SELECT text FROM place WHERE id = ?", String(b.id || "")) || {}).text || "" });
    if (b.kind === "dm-ex-put" || b.kind === "dm-ex-drop") { if (name === "Tim") return no("Tim's password is for looking only.", 403);
      if (b.kind === "dm-ex-drop") { for (const id of (Array.isArray(b.ids) ? b.ids : []).slice(0, 3)) { this.sql.exec("DELETE FROM shot WHERE id = ?", String(id)); this.sql.exec("DELETE FROM place WHERE id = ?", String(id)); } return yes({}); }
      if (!/^[0-9a-f]{32}$/.test(b.id || "")) return no("Bad request.");
      let s = ""; try { s = atob(String(b.photo)); } catch {} const photo = Uint8Array.from(s, c => c.charCodeAt(0));
      if (!(photo[0] === 0xff && photo[1] === 0xd8)) return no("Photo must be a JPEG."); if (photo.length > 1_800_000) return no("Photo is too big.", 413);
      this.sql.exec("INSERT INTO shot (id, photo) VALUES (?, ?) ON CONFLICT (id) DO NOTHING", b.id, photo);
      const place = String(b.place || "").replace(/\s+/g, " ").trim().slice(0, 120); if (place) this.sql.exec("INSERT INTO place (id, text) VALUES (?, ?) ON CONFLICT (id) DO NOTHING", b.id, place); return yes({ id: b.id }); }
    // The exercise that is started in a diary, so a phone that loses it gets it back. gone: the last ones that were saved or thrown away; those never start again.
    if (b.kind === "dm-ex-run") { if (name === "Tim") return no("Tim's password is for looking only.", 403); if (b.who !== "wade" && b.who !== "fabi") return no("Bad request.");
      const ok = x => Number.isSafeInteger(x) && x > 0 && x < Date.now() + 600000, row = this.one("SELECT start, gone FROM run WHERE who = ?", b.who) || { start: null, gone: "[]" };
      const gone = [...new Set([...JSON.parse(row.gone), ...(Array.isArray(b.gone) ? b.gone : []).slice(0, 5).filter(ok)])].slice(-10), want = ok(b.start) ? b.start : row.start, start = gone.includes(want) ? (gone.includes(row.start) ? null : row.start) : want;
      if (start !== row.start || JSON.stringify(gone) !== row.gone) this.sql.exec("INSERT INTO run (who, start, gone) VALUES (?, ?, ?) ON CONFLICT (who) DO UPDATE SET start = excluded.start, gone = excluded.gone", b.who, start, JSON.stringify(gone));
      return yes({ start, gone }); }
    // Undo (Wade, Dec 27): the writer takes a message back. Undoing one already gone is fine.
    if (b.kind === "dm-undo") { if (!Number.isSafeInteger(b.id)) return no("Bad request."); const m = this.one("SELECT sender FROM mail WHERE id = ?", b.id);
      if (m && m.sender !== k) return no("You can only undo your own messages.", 403);
      if (m) this.drop(b.id);
      return yes({ id: b.id }); }
    // Edit (Wade, Dec 27): only your last message, and saving it blank deletes it.
    if (b.kind === "dm-edit") { if (!Number.isSafeInteger(b.id) || typeof b.text !== "string") return no("Bad request."); const text = b.text.trim(), m = this.one("SELECT sender FROM mail WHERE id = ?", b.id);
      if (!m) return no("That message isn't here any more.", 404);
      if (m.sender !== k) return no("You can only edit your own messages.", 403);
      if (this.one("SELECT MAX(id) AS id FROM mail WHERE sender = ?", k).id !== b.id) return no("You can only edit your last message.");
      if (!text) { this.drop(b.id); return yes({ id: b.id, gone: true }); }
      if (text.length > 3200) return no("That message is too long.");
      const edited = Date.now(); this.sql.exec("UPDATE mail SET text = ?, edited = ? WHERE id = ?", text, edited, b.id); return yes({ id: b.id, text, edited }); }
    if (b.kind === "dm-photo") { const m = this.one("SELECT photo FROM mail WHERE " + mine + " AND id = ? AND photo IS NOT NULL", boxes, Number(b.id) || 0);
      return m ? { status: 200, photo: m.photo } : no("That photo isn't here.", 404); }
    if (b.kind === "dm-send") {
      // No "to": the chat, so both others. Pages still open from before Dec 28 name one person, and that still holds.
      const to = b.to === undefined ? people.map(key) : [...new Set((Array.isArray(b.to) ? b.to : []).slice(0, 5).map(x => key(String(x))))], text = String(b.text || "").trim(), nonce = /^[\w-]{16,64}$/.test(b.nonce || "") ? k + ":" + b.nonce : null;
      if (b.to !== undefined && (to.length !== 1 || !people.some(n => key(n) === to[0]))) return no("Pick who it is for again.");
      const about = /^(wade|fabi)\d{4}-\d{2}-\d{2}$/.test(b.about || "") ? b.about : ""; // The diary and day it is about.
      if (text.length > 3200) return no("That message is too long.");
      let photo = null;
      if (b.photo) { let s = ""; try { s = atob(String(b.photo)); } catch {} photo = Uint8Array.from(s, c => c.charCodeAt(0));
        if (!(photo[0] === 0xff && photo[1] === 0xd8)) return no("Photo must be a JPEG."); if (photo.length > 1_800_000) return no("Photo is too big.", 413); }
      if (!text && !photo) return no("Write a message.");
      // The same message sent twice (a retry after a lost answer) is kept once.
      const was = nonce && this.one("SELECT id FROM mail WHERE nonce = ?", nonce); if (was) return yes({ id: was.id, again: true });
      const row = this.one("INSERT INTO mail (at, sender, rcpts, about, text, photo, nonce) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id", Date.now(), k, JSON.stringify(to), about, text, photo, nonce);
      for (const x of [k, ...to]) this.sql.exec("INSERT OR IGNORE INTO box (k, id) VALUES (?, ?)", x, row.id);
      return yes({ id: row.id, wade: to.includes("wade") });
    }
    return no("Bad request.");
  }
}
