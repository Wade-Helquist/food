// Pure helpers that change the food log (data.js) for one Add post. No network here.
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Split data.js into the text before the array, the array, and the text after it.
export function parseDataJs(text) {
  const start = text.indexOf("window.FOOD_LOG = ");
  if (start < 0) throw new Error("FOOD_LOG not found");
  const open = text.indexOf("[", start);
  const close = text.indexOf("\n];", open);
  if (open < 0 || close < 0) throw new Error("FOOD_LOG array not found");
  const log = JSON.parse(text.slice(open, close + 2));
  return { before: text.slice(0, open), log, after: text.slice(close + 2) };
}
export function buildDataJs(parts) { return parts.before + JSON.stringify(parts.log, null, 1) + parts.after; }

// Denver date (YYYY-MM-DD) and time ("7:05 PM") for a moment.
export function denverNow(date = new Date()) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit", hour12: true });
  const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}` };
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

// Food: each line of what he typed is one item; the photo (if any) sits beside the whole entry.
export function addFood(log, iso, time, text, photoId) {
  const items = String(text || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0, 20).map(s => s.slice(0, 300));
  if (!items.length && !photoId) throw new Error("Nothing to add");
  if (!items.length) items.push("Photo");
  const d = dayDoc(log, iso);
  if (!Array.isArray(d.entries)) d.entries = [];
  d.entries.push({ t: time, items });
  if (photoId) { if (!Array.isArray(d.photos)) d.photos = []; d.photos.push({ id: photoId, t: time }); }
  return d;
}

// Weight: morning or night, in lb, at the top of that day.
export function addWeight(log, iso, which, lb) {
  const v = Math.round(Number(lb) * 10) / 10;
  if (!(v >= 80 && v <= 600)) throw new Error("Weight looks wrong");
  if (which !== "morning" && which !== "night") throw new Error("Pick morning or night");
  const d = dayDoc(log, iso);
  if (!d.weight || typeof d.weight !== "object") d.weight = {};
  d.weight[which] = v;
  return d;
}
