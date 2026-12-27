// Private messages (Wade, Dec 27): each goes to one person, and is seen only by the two of them (a few early ones went to two people). They are kept here, in
// the saver's own storage (a Durable Object with SQLite), never in the public comment threads (HTML Comment Box, still used for Everyone) and never in the repo.
// People are told apart by their password and name, with nothing more to type (Wade, Dec 27: "no extra password"). Wade's, Fabi's and Tim's names need their
// own password. A guest's name goes with the guest password it first wrote with; guests who share a password are told apart only by the name they type.
import { DurableObject } from "cloudflare:workers";
import "../../names.js";

const KNOWN = ["Wade", "Fabi", "Tim"];
const key = n => n.normalize("NFC").toLowerCase();
const no = (error, status = 400, more = {}) => ({ status, body: { ok: false, error, ...more } });
const yes = more => ({ status: 200, body: { ok: true, ...more } });

// Which name this password may write as, or what is wrong. pass: "wade", "fabi", "tim", or a guest password's "both", "wade-guest", "fabi-guest".
// Wade's password opens both diaries and may be on Fabi's phone too, so it may be used for Fabi's name; nobody else gets a name that isn't theirs.
export function nameFor(pass, typed) {
  const n = globalThis.foodName.clean(typed), bad = globalThis.foodName.wrong(n, pass !== "wade" && pass !== "fabi");
  if (bad) return { error: bad };
  if ((n === "Wade" || /wade/i.test(n)) && pass !== "wade") return { error: "Sign in with Wade's password to use that name." };
  if (n === "Tim" && pass !== "tim") return { error: "Sign in with Tim's password to use Tim's private messages." };
  if (pass === "tim" && n !== "Tim") return { error: "Tim's password is only for Tim. Sign in with your own." };
  return { name: n };
}

export class Mail extends DurableObject {
  // people keeps the columns it was made with; salt, pin, fails and locked are from the few minutes there was a PIN and are no longer read.
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS people (k TEXT PRIMARY KEY, name TEXT NOT NULL, scope TEXT NOT NULL, salt TEXT, pin TEXT, since INTEGER NOT NULL DEFAULT 0, fails INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, sender TEXT NOT NULL, rcpts TEXT NOT NULL, about TEXT NOT NULL, text TEXT NOT NULL, photo BLOB, nonce TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS box (k TEXT NOT NULL, id INTEGER NOT NULL, PRIMARY KEY (k, id)) WITHOUT ROWID;`);
    // edited: when its writer last changed it (Dec 27, added after the first messages were saved).
    if (!this.one("SELECT 1 AS x FROM pragma_table_info('mail') WHERE name = 'edited'")) this.sql.exec("ALTER TABLE mail ADD COLUMN edited INTEGER"); }
  // Takes a message away for good, with its photo, for everyone it was sent to.
  drop(id) { this.ctx.storage.transactionSync(() => { this.sql.exec("DELETE FROM box WHERE id = ?", id); this.sql.exec("DELETE FROM mail WHERE id = ?", id); }); }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] || null; }
  person(k) { return this.one("SELECT * FROM people WHERE k = ?", k); }
  // Who this person can write to: the rule is in names.js, shared with the pages. Guests are never added on their own (Wade, Dec 27).
  people(k, scope) { return globalThis.foodName.to(k, scope); }
  nameOf(k) { return KNOWN.find(n => key(n) === k) || (this.person(k) || {}).name || k; }
  async call(b, name, scope) {
    const k = key(name), p = this.person(k), since = p ? p.since : 0, known = KNOWN.includes(name);
    if (p && !known && p.scope !== scope && this.one("SELECT 1 AS x FROM box WHERE k = ? LIMIT 1", k)) return no("Someone with another password already uses the name " + name + ". Change your name to use private messages.", 400, { name: true });
    // A page opened before the PIN went away may still ask for one: it is let straight in, whatever is typed.
    if (b.kind === "dm-hello") return yes({ me: name, pin: "set", open: true, waiting: false, people: this.people(k, scope) });
    if (b.kind === "dm-pin") return yes({ me: name, token: "none", people: this.people(k, scope) });
    if (b.kind === "dm-list") { const after = Number.isSafeInteger(b.after) ? b.after : 0;
      const list = this.sql.exec("SELECT id, at, sender, rcpts, about, text, edited, photo IS NOT NULL AS pic FROM box JOIN mail USING (id) WHERE k = ? AND id > ? AND at >= ? ORDER BY id DESC LIMIT 1000", k, after, since).toArray().reverse();
      return yes({ me: name, list: list.map(m => ({ id: m.id, at: m.at, from: this.nameOf(m.sender), to: JSON.parse(m.rcpts).map(x => this.nameOf(x)), about: m.about, text: m.text, pic: !!m.pic, edited: m.edited || 0 })), people: this.people(k, scope),
        // For a page already open: which older messages are still here, so it drops one that was undone, and the ones changed since it last asked (rev).
        ...(after ? { kept: this.sql.exec("SELECT id FROM box WHERE k = ? AND id <= ?", k, after).toArray().map(r => r.id), edits: this.sql.exec("SELECT id, text, edited FROM box JOIN mail USING (id) WHERE k = ? AND id <= ? AND edited > ?", k, after, Number.isSafeInteger(b.rev) ? b.rev : 0).toArray() } : {}) }); }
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
    if (b.kind === "dm-photo") { const m = this.one("SELECT photo FROM box JOIN mail USING (id) WHERE k = ? AND id = ? AND at >= ? AND photo IS NOT NULL", k, Number(b.id) || 0, since);
      return m ? { status: 200, photo: m.photo } : no("That photo isn't here.", 404); }
    if (b.kind === "dm-send") {
      const can = this.people(k, scope), to = [...new Set((Array.isArray(b.to) ? b.to : []).slice(0, 5).map(x => key(String(x))))], text = String(b.text || "").trim(), nonce = /^[\w-]{16,64}$/.test(b.nonce || "") ? k + ":" + b.nonce : null;
      if (to.length !== 1 || !can.some(n => key(n) === to[0])) return no("Pick who it is for again.");
      const about = /^(wade|fabi)\d{4}-\d{2}-\d{2}$/.test(b.about || "") ? b.about : ""; // The diary and day it is about.
      if (text.length > 3200) return no("That message is too long.");
      let photo = null;
      if (b.photo) { let s = ""; try { s = atob(String(b.photo)); } catch {} photo = Uint8Array.from(s, c => c.charCodeAt(0));
        if (!(photo[0] === 0xff && photo[1] === 0xd8)) return no("Photo must be a JPEG."); if (photo.length > 1_800_000) return no("Photo is too big.", 413); }
      if (!text && !photo) return no("Write a message.");
      // The same message sent twice (a retry after a lost answer) is kept once.
      const was = nonce && this.one("SELECT id FROM mail WHERE nonce = ?", nonce); if (was) return yes({ id: was.id, again: true });
      this.sql.exec("INSERT INTO people (k, name, scope) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET name = excluded.name, scope = excluded.scope", k, name, scope);
      const row = this.one("INSERT INTO mail (at, sender, rcpts, about, text, photo, nonce) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id", Date.now(), k, JSON.stringify(to), about, text, photo, nonce);
      for (const x of [k, ...to]) this.sql.exec("INSERT OR IGNORE INTO box (k, id) VALUES (?, ?)", x, row.id);
      return yes({ id: row.id, wade: to.includes("wade") });
    }
    return no("Bad request.");
  }
}
