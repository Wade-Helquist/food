// Pure helpers that change the food log (data.js) for one Add post. No network here.
import "../../sleep.js";
import "../../colors.js";
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Split data.js into the text before the array, the array, and the text after it.
// name is the list to read: FOOD_LOG in data.js (Wade), FOOD_LOG_FABI in fabi.js (Fabi).
export function parseDataJs(text, name = "FOOD_LOG") {
  const start = text.indexOf("window." + name + " = ");
  if (start < 0) throw new Error(name + " not found");
  const open = text.indexOf("[", start);
  const close = text.indexOf("\n];", open);
  if (open < 0 || close < 0) throw new Error("FOOD_LOG array not found");
  const log = JSON.parse(text.slice(open, close + 2));
  return { before: text.slice(0, open), log, after: text.slice(close + 2) };
}
// An empty list is written as "[\n]" so the closing "\n];" that parseDataJs looks for is still there.
export function buildDataJs(parts) { return parts.before + (parts.log.length ? JSON.stringify(parts.log, null, 1) : "[\n]") + parts.after; }

// Denver date (YYYY-MM-DD) and time ("7:05 PM") for a moment.
export function denverNow(date = new Date()) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit", hour12: true });
  const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}` };
}
// "2026-12-28 08:31" in Denver, kept with a weight.
export function denverStamp(date = new Date()) {
  const { date: d, time } = denverNow(date), m = /^(\d+):(\d+) ([AP])M$/.exec(time);
  return `${d} ${String(Number(m[1]) % 12 + (m[3] === "P" ? 12 : 0)).padStart(2, "0")}:${m[2]}`;
}
export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * 86400000).toISOString().slice(0, 10);
}

// The day doc for iso, made if missing and kept in date order (undated pages stay last).
export function dayDoc(log, iso) {
  if (!ISO.test(iso)) throw new Error("bad date");
  let d = log.find(x => x.date === iso);
  if (d) return d;
  d = { date: iso, entries: [], photos: [], source: "Chat" };
  const at = log.findIndex(x => !ISO.test(x.date || "") || x.date > iso);
  if (at < 0) log.push(d); else log.splice(at, 0, d);
  return d;
}

// "18:05" from a time picker -> "6:05 PM". Anything else -> null.
export function pickedTime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "")); if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]); if (h > 23 || mi > 59) return null;
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}
// Minutes after midnight for "6:05 PM" or "~11:15 AM" (times before 4 AM count as late night, after the day's others).
export function timeMinutes(t) {
  const m = /(\d{1,2}):(\d{2})\s*([AP]M)/i.exec(String(t || "")); if (!m) return null;
  let h = Number(m[1]) % 12; if (m[3].toUpperCase() === "PM") h += 12;
  const v = h * 60 + Number(m[2]); return v < 240 ? v + 1440 : v;
}
// Food: each line of what he typed is one item; the photo (if any) sits beside the whole entry.
// A picked time puts the entry in time order; "now" adds it at the end.
// foods: the plants in each item with their colors (Wade, Jan 1), see colors.js. What isn't known yet is worked out after the save (name.js); until then the entry has wait.
const mark = entry => { if (globalThis.foodColors.todo(entry).length) entry.wait = true; else delete entry.wait; };
const keepFoods = (entry, foods) => { const f = globalThis.foodColors.forEntry(foods); if (f) entry.foods = f; mark(entry); };
const put = (entry, list) => { const mine = new Set(list.map(x => x.name.toLowerCase())); entry.foods = (Array.isArray(entry.foods) ? entry.foods : []).filter(x => x && !mine.has(String(x.name).toLowerCase())).concat(list); };
// The colors of some of an entry's foods, put in by hand: theirs are replaced, the others stay.
export const setFoods = (entry, foods) => { const f = globalThis.foodColors.forEntry(foods); if (!f) return; put(entry, f); if (entry.wait) mark(entry); };
// After Edit: a new name keeps the colors put in by hand; otherwise it is looked at again, and so is a food with a new picture (fresh: its place, or null for the whole entry). An older entry that never had colors stays as it is. was: the items before, now: after, "" for one taken out.
export function editFoods(entry, was, now, fresh) { const C = globalThis.foodColors, had = Array.isArray(entry.foods) ? entry.foods : []; let again = !!entry.wait; const out = [];
  was.forEach((w, i) => { const f = had.find(x => x && C.same(x.name, w)), t = String(now[i] || "").trim(); if (!t) return; const looked = fresh !== undefined && (fresh == null || fresh === i);
    if (f && (f.hand || (C.same(t, w) && !looked))) { if (!out.some(x => C.same(x.name, t))) out.push({ ...f, name: C.nameOf(t) }); } else if (f || looked) again = true; });
  if (out.length) entry.foods = out; else delete entry.foods; if (again) mark(entry); }
// The pictures of an entry: [{id, i}], i the food's place, or null for the whole entry.
export const picsOf = (d, e) => (d.entries.find(x => !x.note && String(x.t) === String(e.t)) === e && Array.isArray(d.photos) ? d.photos.filter(p => p && typeof p === "object" && String(p.t) === String(e.t)) : []).concat(Array.isArray(e.photos) ? e.photos : []).filter(p => p && /^[0-9a-f]{32}$/.test(p.id)).map(p => ({ id: p.id, i: Number.isInteger(p.i) ? p.i : null }));
// The entry waiting for its colors.
export const waiting = (log, iso, t, first) => { const d = log.find(x => x.date === iso), e = d && (d.entries || []).find(x => x.wait && String(x.t) === String(t) && String((x.items || [])[0]) === String(first)); return e ? { d, e } : null; };
// What Claude found: [{i, item, name, qty, foods}]. An item changed in the meantime is left for the next look. A picture saved without a name gets one.
export function fillFoods(entry, found) { const C = globalThis.foodColors, open = C.todo(entry);
  found.forEach(a => { if (!open.includes(a.i) || String(entry.items[a.i]) !== a.item) return; if (a.item === "Photo" && a.name) entry.items[a.i] = a.name + (a.qty ? ", " + a.qty : ""); put(entry, [{ name: C.nameOf(entry.items[a.i]), foods: a.foods }]); });
  mark(entry); }
export function addFood(log, iso, time, text, photoIds, ordered = false, foods = null) {
  const ids = (Array.isArray(photoIds) ? photoIds : photoIds ? [photoIds] : []).filter(Boolean);
  const items = String(text || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0, 20).map(s => s.slice(0, 300));
  if (!items.length && !ids.length) throw new Error("Nothing to add");
  if (!items.length) items.push("Photo");
  const d = dayDoc(log, iso);
  if (!Array.isArray(d.entries)) d.entries = [];
  const entry = { t: time, items }; keepFoods(entry, foods); const mine = timeMinutes(time);
  const at = ordered && mine != null ? d.entries.findIndex(e => { const v = timeMinutes(e.t); return v != null && v > mine; }) : -1;
  if (at < 0) d.entries.push(entry); else d.entries.splice(at, 0, entry);
  if (ids.length) { if (!Array.isArray(d.photos)) d.photos = []; ids.forEach(id => d.photos.push({ id, t: time })); }
  return d;
}

// Weight: morning or night, in lb, at the top of that day. stamp is when it was logged (Wade, Dec 28), see sleep.js.
// A weight typed again later, to correct it, keeps the time it was first logged at when the new time can't be the weigh-in's.
export function addWeight(log, iso, which, lb, stamp) {
  const v = Math.round(Number(lb) * 10) / 10;
  if (!(v >= 80 && v <= 600)) throw new Error("Weight looks wrong");
  if (which !== "morning" && which !== "night") throw new Error("Pick morning or night");
  const d = dayDoc(log, iso);
  if (!d.weight || typeof d.weight !== "object") d.weight = {};
  const key = which + "At", had = globalThis.foodSleep.at(d, which) != null, old = d.weight[key];
  d.weight[which] = v;
  if (stamp) { d.weight[key] = stamp; if (had && globalThis.foodSleep.at(d, which) == null) d.weight[key] = old; }
  return d;
}

// Delete one entry (checked against its time and first item, so a stale page can't remove the wrong one).
// Its photos go too when no other entry that day has the same time. Photo files stay in the repo.
export function removeEntry(log, iso, idx, t, first) {
  const d = log.find(x => x.date === iso); if (!d) throw new Error("Day not found.");
  const e = Array.isArray(d.entries) ? d.entries[idx] : null;
  if (!e || String(e.t) !== String(t) || String((e.items || [])[0]) !== String(first)) throw new Error("That entry changed. Refresh the page and try again.");
  // Another food at the same time: this one's named photos go with it instead of passing to the other food.
  const led = !e.note && d.entries.find(x => !x.note && String(x.t) === String(t)) === e;
  d.entries.splice(idx, 1);
  if (led && Array.isArray(d.photos)) d.photos = d.photos.filter(p => !(p && typeof p === "object" && String(p.t) === String(t) && Number.isInteger(p.i) && p.name && String((e.items || [])[p.i] || "").startsWith(p.name)));
  if (!d.entries.some(x => String(x.t) === String(t)) && Array.isArray(d.photos)) d.photos = d.photos.filter(p => !(p && typeof p === "object" && String(p.t) === String(t)));
  return d;
}
// Delete the morning or night weight of a day.
export function removeWeight(log, iso, which) {
  if (which !== "morning" && which !== "night") throw new Error("Pick morning or night.");
  const d = log.find(x => x.date === iso);
  if (!d || !d.weight || d.weight[which] == null) throw new Error("No " + which + " weight that day.");
  delete d.weight[which]; delete d.weight[which + "At"];
  if (!Object.keys(d.weight).some(k => k === "morning" || k === "night")) delete d.weight;
  return d;
}

// Wade, Dec 17: "Last entry only". The entry must be the newest one in the log (last entry of the newest day that has entries),
// and the weight the newest weigh-in (night before morning on the newest day with a weight).
export function isLastEntry(log, iso, idx) {
  const days = log.filter(d => ISO.test(d.date || "") && Array.isArray(d.entries) && d.entries.length).sort((a, b) => b.date.localeCompare(a.date));
  return !!days.length && days[0].date === iso && Number(idx) === days[0].entries.length - 1;
}
export function isLastWeight(log, iso, which) {
  const days = log.filter(d => ISO.test(d.date || "") && d.weight && typeof d.weight === "object" && (d.weight.morning != null || d.weight.night != null)).sort((a, b) => b.date.localeCompare(a.date));
  if (!days.length || days[0].date !== iso) return false;
  return which === (days[0].weight.night != null ? "night" : "morning");
}

// A note on one food (Wade, Dec 24: "Add in a notes section on each food"): entry.notes lines up with entry.items, "" where none.
const cleanNote = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, 300);
// Food as item rows (Wade, Dec 17): each row is one item ("name" or "name, qty") with its own photo beside it.
// rows: [{ item: "Boiled eggs, 2", photoId?: "...", name?: "Boiled eggs" }]. The photo keeps the row's name for reuse later.
export function addFoodRows(log, iso, time, rows, ordered = false, foods = null) {
  const clean = (rows || []).map(r => ({ item: String(r.item || "").trim().slice(0, 300), photoId: r.photoId || null, name: String(r.name || "").trim().slice(0, 120), liq: r.liq === true, note: cleanNote(r.note) }))
    .filter(r => r.item || r.photoId).slice(0, 20);
  if (!clean.length) throw new Error("Nothing to add");
  clean.forEach(r => { if (!r.item) r.item = "Photo"; });
  const d = dayDoc(log, iso);
  if (!Array.isArray(d.entries)) d.entries = [];
  const entry = { t: time, items: clean.map(r => r.item) }, mine = timeMinutes(time);
  // Liquids (Wade, Dec 18): which lines are drinks measured in oz, so the page shows their oz in the badge.
  const liq = clean.map((r, i) => r.liq ? i : -1).filter(i => i >= 0); if (liq.length) entry.liq = liq;
  if (clean.some(r => r.note)) entry.notes = clean.map(r => r.note);
  keepFoods(entry, foods);
  const at = ordered && mine != null ? d.entries.findIndex(e => { const v = timeMinutes(e.t); return v != null && v > mine; }) : -1;
  if (at < 0) d.entries.push(entry); else d.entries.splice(at, 0, entry);
  // The day's photos go to the first entry with their time, so when another entry already has this time the new one keeps its own (as moveEntry does).
  const shared = d.entries.some(x => x !== entry && !x.note && String(x.t) === String(time));
  clean.forEach((r, i) => { if (!r.photoId) return; const p = { id: r.photoId, i }; if (r.name) p.name = r.name;
    if (shared) (entry.photos = entry.photos || []).push(p); else { if (!Array.isArray(d.photos)) d.photos = []; d.photos.push({ id: p.id, t: time, ...p }); } });
  return d;
}
// Change an entry's words and time (Wade, Dec 17: "Include a way to edit text"). Checks it is the same entry the page showed.
// An emptied line is dropped; a photo that went with a dropped line then goes with the whole meal.
export function editEntry(log, iso, idx, t, first, items, newTime) {
  const d = log.find(x => x.date === iso); if (!d) throw new Error("Day not found.");
  const e = Array.isArray(d.entries) ? d.entries[idx] : null;
  if (!e || String(e.t) !== String(t) || String((e.items || [])[0]) !== String(first)) throw new Error("That entry changed. Refresh the page and try again.");
  if (!Array.isArray(items) || items.length !== (e.items || []).length) throw new Error("That entry changed. Refresh the page and try again.");
  const keep = [], map = {};
  items.forEach((x, i) => { const s = String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, 300); if (s) { map[i] = keep.length; keep.push(s); } });
  if (!keep.length) throw new Error("Nothing left. Use Delete to remove it.");
  const oldT = String(e.t), shared = d.entries.some((x, k) => k !== idx && String(x.t) === oldT);
  const mine = Array.isArray(d.photos) ? d.photos.filter(p => p && typeof p === "object" && String(p.t) === oldT) : [];
  mine.concat(Array.isArray(e.photos) ? e.photos : []).forEach(p => { if (p && Number.isInteger(p.i)) { if (map[p.i] == null) delete p.i; else p.i = map[p.i]; } });
  e.items = keep;
  if (newTime && newTime !== oldT) {
    e.t = newTime; if (!shared) mine.forEach(p => { p.t = newTime; });
    const m = timeMinutes(newTime); if (m != null) { d.entries.splice(idx, 1);
      const at = d.entries.findIndex(x => { const v = timeMinutes(x.t); return v != null && v > m; });
      if (at < 0) d.entries.push(e); else d.entries.splice(at, 0, e); }
  }
  return d;
}

// Put a picture on one food of an entry, or change the one there (Wade, Dec 26: Edit asks for the picture first).
// old is the id of the picture to replace, or null to add one beside item i. No id with an old one takes that picture off the entry (its file stays). The same check as editEntry, so it runs before the words change.
export function setPicture(log, iso, idx, t, first, id, i, old, name) {
  const stale = "That entry changed. Refresh the page and try again.";
  const d = log.find(x => x.date === iso); if (!d) throw new Error("Day not found.");
  const e = Array.isArray(d.entries) ? d.entries[idx] : null;
  if (!e || String(e.t) !== String(t) || String((e.items || [])[0]) !== String(first)) throw new Error(stale);
  if (id ? !/^[0-9a-f]{32}$/.test(id) : !old) throw new Error("Pick a picture.");
  const at = Number.isInteger(i) && i >= 0 && i < (e.items || []).length ? i : null, label = String(name || "").trim().slice(0, 120);
  const make = own => { const p = { id }; if (!own) p.t = e.t; if (at != null) p.i = at; if (label) p.name = label; return p; };
  if (old) {
    const spot = (list, own) => { const k = Array.isArray(list) ? list.findIndex(p => p && typeof p === "object" && p.id === old && (own || String(p.t) === String(e.t)) && (Number.isInteger(p.i) ? p.i : null) === at) : -1;
      if (k >= 0) { if (id) list[k] = make(own); else list.splice(k, 1); } return k >= 0; };
    if (!spot(e.photos, true) && !spot(d.photos, false)) throw new Error(stale);
    if (Array.isArray(e.photos) && !e.photos.length) delete e.photos;
    return d;
  }
  if (at == null) throw new Error(stale);
  // Another entry at the same minute would claim a picture kept by time, so it stays on this entry instead.
  const own = d.entries.some((x, k) => k !== idx && String(x.t) === String(e.t)), box = own ? e : d;
  if (!Array.isArray(box.photos)) box.photos = [];
  box.photos.push(make(own));
  return d;
}

// Edit an entry with item rows, the same rows as Add (Wade, Dec 22: "Make edit identical to the add"). Checks it is the same entry the page showed.
// The rows replace the entry's items and their photos; a whole-meal photo (no item) stays. A new time moves the entry.
export function editEntryRows(log, iso, idx, t, first, rows, newTime) {
  const d = log.find(x => x.date === iso); if (!d) throw new Error("Day not found.");
  const e = Array.isArray(d.entries) ? d.entries[idx] : null;
  if (!e || String(e.t) !== String(t) || String((e.items || [])[0]) !== String(first)) throw new Error("That entry changed. Refresh the page and try again.");
  const clean = (rows || []).map(r => ({ item: String(r.item || "").replace(/\s+/g, " ").trim().slice(0, 300), photoId: r.photoId || null, name: String(r.name || "").trim().slice(0, 120), liq: r.liq === true, note: cleanNote(r.note) }))
    .filter(r => r.item || r.photoId).slice(0, 20);
  if (!clean.length) throw new Error("Nothing left. Use Delete to remove it.");
  clean.forEach(r => { if (!r.item) r.item = "Photo"; });
  const oldT = String(e.t), shared = d.entries.some((x, k) => k !== idx && String(x.t) === oldT), nt = newTime || oldT;
  if (!Array.isArray(d.photos)) d.photos = [];
  // Alone at its time: its item photos are replaced by the rows' photos, and its whole-meal photos move with it.
  if (!shared) { d.photos = d.photos.filter(p => !(p && typeof p === "object" && String(p.t) === oldT && Number.isInteger(p.i)));
    d.photos.forEach(p => { if (p && typeof p === "object" && String(p.t) === oldT) p.t = nt; }); }
  e.items = clean.map(r => r.item); if (Array.isArray(e.links)) { e.links = e.links.filter(l => l && Number.isInteger(l.i) && l.i < e.items.length); if (!e.links.length) delete e.links; }
  const liq = clean.map((r, i) => r.liq ? i : -1).filter(i => i >= 0); if (liq.length) e.liq = liq; else delete e.liq;
  if (clean.some(r => r.note)) e.notes = clean.map(r => r.note); else delete e.notes;
  const have = new Set(d.photos.filter(p => p && typeof p === "object" && String(p.t) === nt).map(p => p.id + ":" + p.i));
  clean.forEach((r, i) => { if (!r.photoId || have.has(r.photoId + ":" + i)) return; const p = { id: r.photoId, t: nt, i }; if (r.name) p.name = r.name; d.photos.push(p); });
  if (!d.photos.length) delete d.photos;
  if (nt !== oldT) { e.t = nt; const m = timeMinutes(nt); if (m != null) { d.entries.splice(idx, 1);
    const at = d.entries.findIndex(x => { const v = timeMinutes(x.t); return v != null && v > m; });
    if (at < 0) d.entries.push(e); else d.entries.splice(at, 0, e); } }
  return d;
}

// A note by itself at a time, no food (Wade, Dec 24: "add just a note only"). Shown on the day in time order.
export function addNote(log, iso, time, text, ordered = false) {
  const s = String(text == null ? "" : text).replace(/\s+/g, " ").trim().slice(0, 300); if (!s) throw new Error("Write the note.");
  const d = dayDoc(log, iso); if (!Array.isArray(d.entries)) d.entries = [];
  const entry = { t: time, items: [s], note: true }, mine = timeMinutes(time);
  const at = ordered && mine != null ? d.entries.findIndex(e => { const v = timeMinutes(e.t); return v != null && v > mine; }) : -1;
  if (at < 0) d.entries.push(entry); else d.entries.splice(at, 0, entry);
  return d;
}

// Notes on the foods of one entry, set from the notes pop-up after Add or Edit (Wade, Dec 25: "Add note as separate pop-up after add / Or edit").
export function setNotes(log, iso, idx, t, first, notes) {
  const d = log.find(x => x.date === iso); if (!d) throw new Error("Day not found.");
  const e = Array.isArray(d.entries) ? d.entries[idx] : null;
  if (!e || String(e.t) !== String(t) || String((e.items || [])[0]) !== String(first)) throw new Error("That entry changed. Refresh the page and try again.");
  const n = (e.items || []).map((_, i) => cleanNote(Array.isArray(notes) ? notes[i] : ""));
  if (n.some(Boolean)) e.notes = n; else delete e.notes;
  return d;
}

// Move an entry to another day, another time, or both (Wade, Dec 26: "way to edit date time on food drink"). Same check as editEntry.
// Its pictures go along: the ones kept by time that the page shows with it (the first food entry at that time) and its own.
// If another entry already has the new time that day, the pictures stay on this entry itself, so they can't show up on the other one.
export function moveEntry(log, iso, idx, t, first, toIso, newTime) {
  const d = log.find(x => x.date === iso); if (!d) throw new Error("Day not found.");
  const e = Array.isArray(d.entries) ? d.entries[idx] : null;
  if (!e || String(e.t) !== String(t) || String((e.items || [])[0]) !== String(first)) throw new Error("That entry changed. Refresh the page and try again.");
  const oldT = String(e.t), nt = newTime || e.t;
  if (toIso === iso && String(nt) === oldT) return d;
  const timed = p => p && typeof p === "object" && String(p.t) === oldT, leads = !e.note && d.entries.find(x => !x.note && String(x.t) === oldT) === e;
  const mine = leads && Array.isArray(d.photos) ? d.photos.filter(timed) : [];
  if (mine.length) d.photos = d.photos.filter(p => !mine.includes(p));
  d.entries.splice(idx, 1);
  const to = dayDoc(log, toIso); if (!Array.isArray(to.entries)) to.entries = [];
  e.t = nt;
  const same = to.entries.map(x => String(x.t) === String(nt)).lastIndexOf(true), m = timeMinutes(nt);
  const at = same >= 0 ? same + 1 : m == null ? -1 : to.entries.findIndex(x => { const v = timeMinutes(x.t); return v != null && v > m; });
  if (at < 0) to.entries.push(e); else to.entries.splice(at, 0, e);
  if (mine.length) {
    if (to.entries.some(x => x !== e && !x.note && String(x.t) === String(nt))) e.photos = mine.map(({ t: _, ...p }) => p).concat(Array.isArray(e.photos) ? e.photos : []);
    else { if (!Array.isArray(to.photos)) to.photos = []; mine.forEach(p => { p.t = nt; to.photos.push(p); }); }
  }
  return to;
}
// Exercise (Wade, Dec 28): what the app's timer recorded, kept beside the food as day.exercise: [{ t: "6:05 PM", name: "Walk", sec: 1500 }], t is when it started.
// It may also have steps and pics, at most one: [{ id, t (when it was taken, if known), loc: true (it has an address) }]. The picture and the address are in private.js, not in the repo.
// It is not in entries, which are only food and notes.
function exerciseRow(time, name, sec, steps) {
  const n = String(name == null ? "" : name).replace(/\s+/g, " ").trim().slice(0, 60), s = Math.round(Number(sec));
  if (!n) throw new Error("Type what exercise it was.");
  if (!(s >= 1 && s <= 86400)) throw new Error("The time has to be more than 0 minutes and at most 24 hours.");
  const st = Math.round(Number(steps || 0)); if (!(st >= 0 && st <= 200000)) throw new Error("The steps look wrong.");
  return { t: time, name: n, sec: s, ...(st ? { steps: st } : {}) };
}
function putExercise(log, iso, row) {
  const d = dayDoc(log, iso); if (!Array.isArray(d.exercise)) d.exercise = [];
  const m = timeMinutes(row.t), at = d.exercise.findIndex(x => timeMinutes(x.t) > m);
  if (at < 0) d.exercise.push(row); else d.exercise.splice(at, 0, row);
  return d;
}
// The same one sent again, because the answer got lost on the way, is not added twice.
export function addExercise(log, iso, time, name, sec, steps, pics = []) {
  const row = { ...exerciseRow(time, name, sec, steps), ...(pics.length ? { pics } : {}) }, d = log.find(x => x.date === iso);
  if (d && (d.exercise || []).some(x => x.t === row.t && x.name === row.name && x.sec === row.sec)) return d;
  return putExercise(log, iso, row);
}
export function removeExercise(log, iso, idx, t, first) {
  const d = log.find(x => x.date === iso), x = d && Array.isArray(d.exercise) ? d.exercise[idx] : null;
  if (!x || String(x.t) !== String(t) || String(x.name) !== String(first)) throw new Error("That entry changed. Refresh the page and try again.");
  d.exercise.splice(idx, 1); if (!d.exercise.length) delete d.exercise;
  return d;
}
// pics: a picture added after it was saved. One that is already there stays.
export function editExercise(log, iso, idx, t, first, name, sec, steps, toIso, newTime, pics = []) {
  const old = ((log.find(x => x.date === iso) || {}).exercise || [])[idx] || {}, row = { ...exerciseRow(newTime || t, name, sec, steps), ...(old.pics ? { pics: old.pics } : pics.length ? { pics } : {}) };
  removeExercise(log, iso, idx, t, first);
  return putExercise(log, toIso, row);
}
// Move a weight to another day, or between morning and night, with the pounds on the screen. A weight already there is never replaced.
export function moveWeight(log, iso, which, toIso, toWhich, lb) {
  if (toIso === iso && toWhich === which) return addWeight(log, iso, which, lb);
  if (toWhich !== "morning" && toWhich !== "night") throw new Error("Pick morning or night.");
  const there = log.find(x => x.date === toIso), v = there && there.weight && there.weight[toWhich];
  if (v != null) { const day = new Date(toIso + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    throw new Error(`${day} already has a ${toWhich} weight, ${v} lb. Change or delete that one first.`); }
  const stamp = log.find(x => x.date === iso)?.weight?.[which + "At"];
  removeWeight(log, iso, which);
  return addWeight(log, toIso, toWhich, lb, stamp);
}
