// Private messages (Wade, Dec 27): each goes to Wade & Fabi, only Wade or only Fabi, and is seen only by its writer and whoever was picked. They are kept here, in
// the saver's own storage (a Durable Object with SQLite), never in the public comment threads (HTML Comment Box, still used for Everyone) and never in the repo.
// People are told apart by their name, and a name is held by a 4-digit PIN its owner picks once. The right PIN gives the device a long random token,
// so it is not asked again there. Every request also brings the site password, so changing a password shuts out whoever used it.
import { DurableObject } from "cloudflare:workers";
import "../../names.js";

const KNOWN = ["Wade", "Fabi", "Tim"], TRIES = 5, LOCK = 15 * 60e3, DAY = 86400e3;
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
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
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS people (k TEXT PRIMARY KEY, name TEXT NOT NULL, scope TEXT NOT NULL, salt TEXT, pin TEXT, since INTEGER NOT NULL DEFAULT 0, fails INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, k TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, sender TEXT NOT NULL, rcpts TEXT NOT NULL, about TEXT NOT NULL, text TEXT NOT NULL, photo BLOB, nonce TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS box (k TEXT NOT NULL, id INTEGER NOT NULL, PRIMARY KEY (k, id)) WITHOUT ROWID;`); }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] || null; }
  person(k) { return this.one("SELECT * FROM people WHERE k = ?", k); }
  // Who this person can write to. Guests (never to Tim, Wade says) and Tim: Wade and Fabi, or the one whose diary they see. Wade and Fabi: each other, Tim, and whoever shares a
  // message with them already, so they can answer. box: whose copy a message is in, its writer's and each reader's.
  people(k, scope, open) {
    const met = open ? this.sql.exec("SELECT DISTINCT o.k FROM box m JOIN box o ON o.id = m.id WHERE m.k = ?", k).toArray().map(r => r.k) : [], team = k === "wade" || k === "fabi";
    const always = team ? KNOWN : scope === "wade" ? ["Wade"] : scope === "fabi" ? ["Fabi"] : ["Wade", "Fabi"], more = met.map(x => this.nameOf(x)).filter(n => team || n === "Wade" || n === "Fabi").sort();
    return [...KNOWN.filter(n => always.includes(n) || more.includes(n)), ...more.filter(n => !KNOWN.includes(n))].filter(n => key(n) !== k);
  }
  nameOf(k) { return KNOWN.find(n => key(n) === k) || (this.person(k) || {}).name || k; }
  // For Wade's "Clear a PIN": everyone else who has one.
  pins(boss, k) { return boss && k === "wade" ? { pins: this.sql.exec("SELECT name FROM people WHERE pin IS NOT NULL AND k <> 'wade' ORDER BY k").toArray().map(p => p.name) } : {}; }
  async call(b, name, scope, boss) {
    const k = key(name), p = this.person(k), hash = typeof b.token === "string" && b.token.length === 64 ? await sha(b.token) : "";
    const open = !!(hash && p && p.pin && this.one("SELECT 1 AS x FROM tokens WHERE hash = ? AND k = ?", hash, k)), pin = p && p.pin ? "set" : "new";
    if (b.kind === "dm-hello") return yes({ me: name, pin, open, people: this.people(k, scope, open),
      waiting: !open && pin === "new" && !!this.one("SELECT 1 AS x FROM box JOIN mail USING (id) WHERE k = ? AND at >= ? LIMIT 1", k, p ? p.since : 0) });
    if (b.kind === "dm-pin") return this.pin(b, k, name, scope);
    if (!open) return no("Type your PIN first.", 403, { pin });
    if (b.kind === "dm-list") { const after = Number.isSafeInteger(b.after) ? b.after : 0;
      const list = this.sql.exec("SELECT id, at, sender, rcpts, about, text, photo IS NOT NULL AS pic FROM box JOIN mail USING (id) WHERE k = ? AND id > ? AND at >= ? ORDER BY id DESC LIMIT 1000", k, after, p.since).toArray().reverse();
      return yes({ me: name, list: list.map(m => ({ id: m.id, at: m.at, from: this.nameOf(m.sender), to: JSON.parse(m.rcpts).map(x => this.nameOf(x)), about: m.about, text: m.text, pic: !!m.pic })), people: this.people(k, scope, true), ...this.pins(boss, k) }); }
    if (b.kind === "dm-photo") { const m = this.one("SELECT photo FROM box JOIN mail USING (id) WHERE k = ? AND id = ? AND at >= ? AND photo IS NOT NULL", k, Number(b.id) || 0, p.since);
      return m ? { status: 200, photo: m.photo } : no("That photo isn't here.", 404); }
    if (b.kind === "dm-send") {
      const can = this.people(k, scope, true), to = [...new Set((Array.isArray(b.to) ? b.to : []).slice(0, 5).map(x => key(String(x))))], text = String(b.text || "").trim(), nonce = /^[\w-]{16,64}$/.test(b.nonce || "") ? k + ":" + b.nonce : null;
      // One person, or Wade or Fabi and one more.
      if (!to.length || to.length > 2 || (to.length > 1 && !to.some(x => x === "wade" || x === "fabi")) || !to.every(x => can.some(n => key(n) === x))) return no("Pick who it is for again.");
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
    // A forgotten PIN: Wade clears it and the person picks a new one. Messages from before stay out of reach, so clearing a PIN is not a way to read them.
    if (b.kind === "dm-reset") { if (!boss || name !== "Wade") return no("Only Wade can clear a PIN.", 403);
      const who = this.person(key(String(b.who || ""))); if (!who || !who.pin || who.k === k) return no("That name has no PIN.");
      this.sql.exec("UPDATE people SET pin = NULL, salt = NULL, fails = 0, locked = 0, since = ? WHERE k = ?", Date.now(), who.k); this.sql.exec("DELETE FROM tokens WHERE k = ?", who.k);
      return yes(this.pins(boss, k)); }
    return no("Bad request.");
  }
  async pin(b, k, name, scope) {
    const pin = String(b.pin || ""); if (!/^\d{4}$/.test(pin)) return no("The PIN is 4 numbers.");
    // Everything is worked out before the first look at the table, so two tries at once can't both slip past the count of wrong ones.
    const token = random(32), hash = await sha(token), before = this.person(k), salt = before && before.salt || random(16), mixed = await sha(salt + ":" + pin);
    const p = this.person(k), now = Date.now();
    if (p && p.pin) {
      if (p.locked > now) return no(`Too many wrong tries. Try again in ${Math.ceil((p.locked - now) / 60e3)} minutes.`, 429, { pin: "set" });
      if (p.salt !== salt || p.pin !== mixed) { const fails = p.fails + 1;
        this.sql.exec("UPDATE people SET fails = ?, locked = ? WHERE k = ?", fails, fails % TRIES ? 0 : now + Math.min(DAY, LOCK * 2 ** (fails / TRIES - 1)), k);
        return no("That is not the PIN for " + name + ".", 403, { pin: "set" }); }
      this.sql.exec("UPDATE people SET fails = 0, locked = 0, scope = ? WHERE k = ?", scope, k);
    } else {
      // The page says whether it is asking for a new PIN, so a PIN typed for a name that was just cleared doesn't quietly become the new one.
      if (b.first !== true) return no("Pick a new PIN for " + name + ".", 409, { pin: "new" });
      this.sql.exec("INSERT INTO people (k, name, scope, salt, pin) VALUES (?, ?, ?, ?, ?) ON CONFLICT (k) DO UPDATE SET name = excluded.name, scope = excluded.scope, salt = excluded.salt, pin = excluded.pin", k, name, scope, salt, mixed);
    }
    this.sql.exec("INSERT INTO tokens (hash, k) VALUES (?, ?)", hash, k);
    return yes({ me: name, token, people: this.people(k, scope, true) });
  }
}
