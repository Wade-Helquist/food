// Total steps each day from Wade's Google Health (Wade, Dec 28), read through the Google Health API (health.googleapis.com, v4).
// Wade signs in with Google once, from the app. Google's sign-in and the steps are kept here, in the saver's own storage, never in the repo and never sent to a page (only the steps are).
// Needs two secrets in Cloudflare: GOOGLE_HEALTH_ID and GOOGLE_HEALTH_SECRET. Without them the pages show no steps and no button.
import { DurableObject } from "cloudflare:workers";
import { denverNow, denverStamp, addDays } from "./log.js";

const SCOPE = "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly"; // Look only.
const FRESH = 10 * 60000, SOON = 55000, DAY = 86400000, WAIT = 10 * 60000; // Google is asked at most every 10 minutes; a started sign-in is good for 10.
const civil = iso => { const [year, month, day] = iso.split("-").map(Number); return { date: { year, month, day } }; };
const form = o => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });

// The body for one read: from the first day up to, not including, the last. Google allows at most 90 days.
export const rollupBody = (from, end) => ({ range: { start: civil(from), end: civil(end) }, windowSizeDays: 1 });
// Google's answer as {"2026-12-28": steps}.
export function readRollup(data) { const out = {};
  for (const p of data && Array.isArray(data.rollupDataPoints) ? data.rollupDataPoints : []) { const d = p && p.civilStartTime && p.civilStartTime.date, n = Number(p && p.steps && p.steps.countSum);
    if (d && d.year && d.month && d.day && Number.isFinite(n) && n >= 0) out[`${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`] = n; }
  return out; }

// An exercise, {date, t: "5:35 PM", sec}, as a key and its start and end. The timer keeps the start to the minute, so the end is rounded up a minute more and the last steps count.
export function walkSpan(w) { const m = /^(\d{1,2}):(\d\d) ([AP])M$/.exec(String(w && w.t || "")), sec = Math.round(Number(w && w.sec));
  if (!m || !/^\d{4}-\d\d-\d\d$/.test(String(w.date)) || !(sec >= 1 && sec <= 86400)) return null;
  const want = `${w.date} ${String(m[1] % 12 + (m[3] === "P" ? 12 : 0)).padStart(2, "0")}:${m[2]}`, utc = Date.parse(want.replace(" ", "T") + "Z"); if (!Number.isFinite(utc)) return null;
  // Denver is 6 or 7 hours behind, summer and winter.
  const start = [7, 6].map(h => utc + h * 3600000).find(x => denverStamp(new Date(x)) === want); if (start == null) return null;
  return { key: `${w.date} ${w.t} ${sec}`, start, end: start + (Math.ceil(sec / 60) + 1) * 60000 }; }

// Google's daily and by-time totals can be far below what its own app shows (Wade, Dec 29: 788 instead of about 6,000), so the single records are read too.
// They come as {src, kind, start, end, n}. src is one counter (a phone, a watch, an app); kind is only its sort, for the saver's page.
export function readPoints(data) { const out = [];
  for (const p of data && Array.isArray(data.dataPoints) ? data.dataPoints : []) { const s = p && p.steps, i = s && s.interval || {}, d = p && p.dataSource || {}, v = d.device || {}, a = d.application || {}, start = Date.parse(i.startTime), end = Date.parse(i.endTime), n = Number(s && s.count);
    if (Number.isFinite(start) && end >= start && n > 0) out.push({ src: [d.platform, v.formFactor, v.displayName, a.packageName].join("|"), kind: [d.platform, v.formFactor].map(x => String(x || "").replace(/[^A-Z_]/g, "")).filter(Boolean).join("_") || "UNKNOWN", start, end, n }); }
  return out; }
// Steps between two moments for each counter by itself, since a phone and a watch both count the same walk and adding them would count it twice. A record partly inside counts for that part.
export function perSource(points, from, to) { const out = {};
  for (const p of points) { const len = p.end - p.start, part = len > 0 ? Math.max(0, Math.min(p.end, to) - Math.max(p.start, from)) / len : p.start >= from && p.start < to ? 1 : 0; if (part) { const o = out[p.src] = out[p.src] || { kind: p.kind, n: 0 }; o.n += p.n * part; } }
  return Object.values(out).map(o => ({ kind: o.kind, n: Math.round(o.n) })); }
// The last walk before now, from the single records (Wade, Dec 31: "look back and find when activity ramped up"): {start, end, n}, or null.
// Only the counter with the most steps is used, minute by minute. A walk is steady: 60 steps or more in minute after minute (a slow walk is about 80). Packing or housework comes in bursts (Wade, Dec 31: "or get confused by packing?"),
// so only stretches of 3 steady minutes or more count, a stop of up to 5 minutes, for a dog or a red light, joins two of them, and a walk needs one stretch of 5 and 8 steady minutes in all. Else the look goes further back, up to 6 hours.
// Walking up and down indoors without a stop looks the same as a walk; the times can be changed in the app.
export function findWalk(points, now) { const MIN = 60000, len = 360, from = Math.floor(now / MIN) * MIN - (len - 1) * MIN, bySrc = {};
  for (const p of points) { if (p.end < from || p.start > now) continue; const bins = bySrc[p.src] = bySrc[p.src] || new Array(len).fill(0), long = p.end - p.start, a = Math.max(0, Math.floor((p.start - from) / MIN)), z = Math.min(len - 1, Math.floor((p.end - from) / MIN));
    for (let i = a; i <= z; i++) { const t = from + i * MIN, part = long > 0 ? Math.max(0, Math.min(p.end, t + MIN) - Math.max(p.start, t)) / long : p.start >= t && p.start < t + MIN ? 1 : 0; bins[i] += p.n * part; } }
  const sum = l => l.reduce((x, y) => x + y, 0), bins = Object.values(bySrc).sort((x, y) => sum(y) - sum(x))[0]; if (!bins) return null;
  const runs = []; for (let i = 0; i < len; i++) { if (bins[i] < 60) continue; const a = i; while (i + 1 < len && bins[i + 1] >= 60) i++; if (i - a >= 2) runs.push([a, i]); }
  while (runs.length) { const last = runs.pop(); let first = last[0], on = last[1] - first + 1, most = on; while (runs.length && first - runs[runs.length - 1][1] <= 6) { const r = runs.pop(), l = r[1] - r[0] + 1; first = r[0]; on += l; most = Math.max(most, l); }
    if (most >= 5 && on >= 8) return { start: from + first * MIN, end: Math.min(now, from + (last[1] + 1) * MIN), n: Math.round(sum(bins.slice(first, last[1] + 1))) }; }
  return null; }
const best = (n, list) => Math.max(n || 0, ...list.map(o => o.n));
// Midnight in Denver at the start of a day. On the two days the clocks change this is still right, since they change at 2 AM.
const midnight = iso => [7, 6].map(h => Date.parse(iso + "T00:00:00Z") + h * 3600000).find(x => denverStamp(new Date(x)) === iso + " 00:00");

export class Steps extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.kv = ctx.storage; this.busy = null; this.access = null; this.raw = null;
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS steps (day TEXT PRIMARY KEY, n INTEGER NOT NULL)");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS walks (k TEXT PRIMARY KEY, n INTEGER NOT NULL, asked INTEGER NOT NULL)");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS far (k TEXT PRIMARY KEY, mm INTEGER NOT NULL)"); }
  days() { return Object.fromEntries(this.ctx.storage.sql.exec("SELECT day, n FROM steps").toArray().map(r => [r.day, r.n])); }
  // Google's address for the sign-in. state: a one-time word, so only a sign-in started here is taken.
  async start(id, back) { const state = crypto.randomUUID(); await this.kv.put("state", { state, at: Date.now() });
    return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: id, redirect_uri: back, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state }); }
  // Google sends Wade back here with a code, which is traded for the sign-in that is kept. Answers "ok", "no" or "late".
  async finish(id, secret, back, code, state) { const was = await this.kv.get("state");
    if (!was || !state || was.state !== state || Date.now() - was.at > WAIT) return "late";
    await this.kv.delete("state"); if (!code) return "no";
    const r = await fetch("https://oauth2.googleapis.com/token", form({ client_id: id, client_secret: secret, code, grant_type: "authorization_code", redirect_uri: back })), j = await r.json().catch(() => ({}));
    if (!r.ok || !j.refresh_token || !String(j.scope || "").split(" ").includes(SCOPE)) return "no"; // Also when the box for activity was left unticked.
    await this.kv.put("refresh", j.refresh_token); await this.kv.delete("asked"); this.access = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 0) * 1000 - 60000 };
    return "ok"; }
  // The steps, asked from Google again when they are older than 10 minutes. When Google can't be reached the last ones are given.
  async list(id, secret, walks) {
    if (await this.kv.get("refresh") && Date.now() - (await this.kv.get("asked") || 0) > (this.bare(walks) ? SOON : FRESH)) { this.busy = this.busy || this.refresh(id, secret).catch(() => {}).finally(() => { this.busy = null; }); await this.busy; }
    return { state: await this.kv.get("refresh") ? "ok" : "connect", days: this.days(), ...await this.walks(id, secret, walks).catch(() => ({ walks: {}, miles: {} })) }; }
  // True when an exercise of the last day has no steps yet: the phone hasn't sent them (it does when Google Health is opened), so Google is asked again after a minute, not ten (Wade, Dec 29: "it isn't recording steps or miles for excersising").
  bare(list) { const now = Date.now(); return (Array.isArray(list) ? list.slice(0, 60) : []).map(walkSpan).some(s => s && s.start < now && now - s.end < DAY && !this.ctx.storage.sql.exec("SELECT n FROM walks WHERE k = ? AND n > 0", s.key).toArray().length); }
  // Steps walked between the start and end of each exercise (Wade, Dec 28). One is asked again, at most every 10 minutes, until a day after it ended, since a watch or phone can send late. One with no steps is asked every minute that day, and then every 10 minutes for a week.
  // Also how far, from Google's distance for the same time (Wade, Dec 29); an exercise from before that is asked once more.
  async walks(id, secret, list) { const out = {}, miles = {}, now = Date.now(), spans = (Array.isArray(list) ? list.slice(0, 60) : []).map(walkSpan).filter(s => s && s.start < now); let asks = 0, token;
    for (const s of spans) { const had = this.ctx.storage.sql.exec("SELECT n, asked FROM walks WHERE k = ?", s.key).toArray()[0]; const far = this.ctx.storage.sql.exec("SELECT mm FROM far WHERE k = ?", s.key).toArray()[0]; if (had) out[s.key] = had.n; if (far && far.mm > 0) miles[s.key] = Math.round(far.mm / 16093.44) / 100;
      if ((had && far && (had.asked > s.end + (had.n > 0 ? 1 : 7) * DAY || now - had.asked < (had.n > 0 || now - s.end > DAY ? FRESH : SOON))) || asks >= 10) continue; asks++;
      token = token || await this.token(id, secret); if (!token) break;
      const body = { range: { startTime: new Date(s.start).toISOString(), endTime: new Date(s.end).toISOString() }, windowSize: (s.end - s.start) / 1000 + "s" }, r = await this.ask(token, "rollUp", body); if (!r.ok) break;
      const sum = Math.round(((await r.json()).rollupDataPoints || []).reduce((sum, p) => sum + (Number(p && p.steps && p.steps.countSum) || 0), 0)), raw = await this.points(token), n = raw && s.start >= raw.from ? best(sum, perSource(raw.list, s.start, s.end)) : sum; out[s.key] = n;
      this.ctx.storage.sql.exec("INSERT INTO walks (k, n, asked) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET n = excluded.n, asked = excluded.asked", s.key, n, now);
      const mm = await this.distance(token, body), keep = Math.max(mm, far ? far.mm : 0); if (keep > 0) miles[s.key] = Math.round(keep / 16093.44) / 100;
      this.ctx.storage.sql.exec("INSERT INTO far (k, mm) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET mm = excluded.mm", s.key, keep); }
    return { walks: out, miles }; }
  // Millimeters between two moments, 0 without any. A refusal never stops the steps; the saver's page says which it was, never how far.
  async distance(token, body) { let mm = 0, said = "not reached";
    try { const r = await fetch("https://health.googleapis.com/v4/users/me/dataTypes/distance/dataPoints:rollUp", { method: "POST", headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
      if (r.ok) mm = Math.round((j.rollupDataPoints || []).reduce((sum, p) => sum + (Number(p && p.distance && p.distance.millimetersSum) || 0), 0)); said = r.ok ? mm > 0 ? "yes" : "none" : String(r.status); } catch (e) {}
    await this.kv.put("far", said); return mm; }
  async ask(token, how, body) { const r = await fetch("https://health.googleapis.com/v4/users/me/dataTypes/steps/dataPoints:" + how, { method: "POST", headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) { if (r.status === 401) this.access = null; await this.note(how, r.status, await r.clone().json().catch(() => null)); } return r; }
  // Every single record since yesterday's midnight, kept in memory for 10 minutes. null when Google doesn't give them; then its own totals are used.
  async points(token) { if (this.raw && Date.now() - this.raw.at < FRESH) return this.raw.list ? this.raw : null;
    const from = midnight(addDays(denverNow().date, -1)), list = []; let page = "", ok = false; this.raw = { at: Date.now(), from, list: null };
    try { for (let i = 0; i < 6; i++) { const q = new URLSearchParams({ pageSize: "10000", filter: `steps.interval.start_time >= "${new Date(from).toISOString()}"`, fields: "nextPageToken,dataPoints(dataSource(platform,device(formFactor,displayName),application/packageName),steps(count,interval(startTime,endTime)))", ...(page ? { pageToken: page } : {}) });
        const r = await fetch("https://health.googleapis.com/v4/users/me/dataTypes/steps/dataPoints?" + q, { headers: { "Authorization": "Bearer " + token } }), j = await r.json().catch(() => ({})); if (!r.ok) { this.rawSaid = "records " + r.status; break; }
        list.push(...readPoints(j)); page = j.nextPageToken || ""; if (!page) { ok = true; break; } } if (page) this.rawSaid = "too many records"; } catch (e) { this.rawSaid = "records not reached"; }
    if (ok) { this.raw.list = list; this.rawSaid = ""; } return ok ? this.raw : null; }
  // The last walk, for the app's Find my walk. The records are read again when they are older than a minute. state: "ok" (walk may be null), "connect", or "no" when Google didn't give them. newest: how far the records go, since the phone sends them late.
  async find(id, secret) { const token = await this.token(id, secret); if (!token) return { state: await this.kv.get("refresh") ? "no" : "connect", walk: null };
    if (this.raw && Date.now() - this.raw.at > SOON) this.raw = null; const raw = await this.points(token), now = Date.now(); if (!raw) return { state: "no", walk: null };
    return { state: "ok", walk: findWalk(raw.list, now), newest: raw.list.reduce((m, p) => Math.max(m, Math.min(p.end, now)), 0) }; }
  // What Google last answered, for the saver's own page: the kind of question, the code and Google's one-word reasons. Never a step count, a name or a key.
  async note(how, code, data) { const e = data && data.error, words = e && typeof e === "object" ? [e.status, ...(Array.isArray(e.details) ? e.details : []).map(d => d && d.reason)] : [e];
    await this.kv.put("said", { at: denverStamp(), how, code, why: [...new Set(words.filter(w => typeof w === "string" && /^[A-Za-z_]{1,60}$/.test(w)))].join(" ") }); }
  async health() { const s = await this.kv.get("said"); const far = await this.kv.get("far"); return (await this.kv.get("refresh") ? "connected" : "not connected") + (s ? `, last answer ${s.at}: ${s.how} ${s.code}${s.why ? " " + s.why : ""}${s.today ? "; today: " + s.today : ""}${far ? "; distance of the last exercise asked: " + far : ""}` : ", not asked yet"); }
  // A key for reading, good for an hour, or null.
  async token(id, secret) { const refresh = await this.kv.get("refresh"); if (!refresh) return null;
    if (!this.access || this.access.until < Date.now()) { const r = await fetch("https://oauth2.googleapis.com/token", form({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" })), j = await r.json().catch(() => ({}));
      // The sign-in ended (taken back, or run out): the app shows the Connect button again. Steps already here stay.
      if (!r.ok) await this.note("sign-in", r.status, j);
      if (j.error === "invalid_grant") { if (await this.kv.get("refresh") === refresh) await this.kv.delete("refresh"); return null; }
      if (!r.ok || !j.access_token) return null;
      this.access = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 0) * 1000 - 60000 }; }
    return this.access.token; }
  async refresh(id, secret) { const token = await this.token(id, secret); if (!token) { await this.kv.put("asked", Date.now()); return; }
    // The first time the last 90 days; after that the last 7, since a watch or phone can send a day late.
    const today = denverNow().date, end = addDays(today, 1), all = await this.kv.get("full"), from = addDays(end, all ? -7 : -90);
    const r = await this.ask(token, "dailyRollUp", rollupBody(from, end)); await this.kv.put("asked", Date.now()); if (!r.ok) return;
    const got = readRollup(await r.json()), got0 = { ...got }, some = Object.values(got).filter(n => n > 0).length;
    await this.note("steps", r.status, { error: some ? "some_days_have_steps" : Object.keys(got).length ? "only_zeros" : "no_days_at_all" });
    // Today and yesterday also from the single records and from Google's own counters alone; the highest one is kept. Google's page note says only which of them had it all, never a number.
    this.raw = null; const raw = await this.points(token), own = await this.ask(token, "dailyRollUp", { ...rollupBody(addDays(today, -1), end), dataSourceFamily: "users/me/dataSourceFamilies/google-sources" }).then(async x => x.ok ? readRollup(await x.json()) : null).catch(() => null);
    for (const day of [addDays(today, -1), today]) { const list = raw ? perSource(raw.list, midnight(day), midnight(addDays(day, 1))) : [], n = best(Math.max(got[day] || 0, own && own[day] || 0), list), word = x => !x ? "none" : x < n ? "part" : "all"; if (n) got[day] = n;
      if (day === today) { const last = raw && raw.list.length ? Date.now() - raw.list.reduce((m, p) => Math.max(m, p.end), 0) : null;
        await this.kv.put("said", { at: denverStamp(), how: "steps", code: r.status, why: some ? "some_days_have_steps" : Object.keys(got).length ? "only_zeros" : "no_days_at_all",
          today: [`daily total ${word(got0[day])}`, `google-sources ${own ? word(own[day]) : "refused"}`, ...(raw ? list.map(o => `${o.kind} ${word(o.n)}`) : [this.rawSaid]), ...(last == null ? [] : [`newest record ${last < 3600000 ? "under an hour" : last < 10800000 ? "1 to 3 hours" : "over 3 hours"} old`])].join(", ") }); } }
    for (const [day, n] of Object.entries(got)) this.ctx.storage.sql.exec("INSERT INTO steps (day, n) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET n = " + (day < addDays(today, -1) ? "max(n, excluded.n)" : "excluded.n"), day, Math.round(n));
    await this.kv.put("full", true); }
}
