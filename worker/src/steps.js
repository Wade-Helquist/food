// Total steps each day from Wade's Google Health (Wade, Dec 28), read through the Google Health API (health.googleapis.com, v4).
// Wade signs in with Google once, from the app. Google's sign-in and the steps are kept here, in the saver's own storage, never in the repo and never sent to a page (only the steps are).
// Needs two secrets in Cloudflare: GOOGLE_HEALTH_ID and GOOGLE_HEALTH_SECRET. Without them the pages show no steps and no button.
import { DurableObject } from "cloudflare:workers";
import { denverNow, denverStamp, addDays } from "./log.js";

const SCOPE = "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly"; // Look only.
const FRESH = 10 * 60000, WAIT = 10 * 60000; // Google is asked at most every 10 minutes; a started sign-in is good for 10.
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

export class Steps extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.kv = ctx.storage; this.busy = null; this.access = null;
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS steps (day TEXT PRIMARY KEY, n INTEGER NOT NULL)");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS walks (k TEXT PRIMARY KEY, n INTEGER NOT NULL, asked INTEGER NOT NULL)"); }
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
    if (await this.kv.get("refresh") && Date.now() - (await this.kv.get("asked") || 0) > FRESH) { this.busy = this.busy || this.refresh(id, secret).catch(() => {}).finally(() => { this.busy = null; }); await this.busy; }
    return { state: await this.kv.get("refresh") ? "ok" : "connect", days: this.days(), walks: await this.walks(id, secret, walks).catch(() => ({})) }; }
  // Steps walked between the start and end of each exercise (Wade, Dec 28). One is asked again, at most every 10 minutes, until a day after it ended, since a watch or phone can send late.
  async walks(id, secret, list) { const out = {}, now = Date.now(), spans = (Array.isArray(list) ? list.slice(0, 60) : []).map(walkSpan).filter(s => s && s.start < now); let asks = 0, token;
    for (const s of spans) { const had = this.ctx.storage.sql.exec("SELECT n, asked FROM walks WHERE k = ?", s.key).toArray()[0]; if (had) out[s.key] = had.n;
      if ((had && (had.asked > s.end + 86400000 || now - had.asked < FRESH)) || asks >= 10) continue; asks++;
      token = token || await this.token(id, secret); if (!token) break;
      const r = await this.ask(token, "rollUp", { range: { startTime: new Date(s.start).toISOString(), endTime: new Date(s.end).toISOString() }, windowSize: (s.end - s.start) / 1000 + "s" }); if (!r.ok) break;
      const n = Math.round(((await r.json()).rollupDataPoints || []).reduce((sum, p) => sum + (Number(p && p.steps && p.steps.countSum) || 0), 0)); out[s.key] = n;
      this.ctx.storage.sql.exec("INSERT INTO walks (k, n, asked) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET n = excluded.n, asked = excluded.asked", s.key, n, now); }
    return out; }
  async ask(token, how, body) { const r = await fetch("https://health.googleapis.com/v4/users/me/dataTypes/steps/dataPoints:" + how, { method: "POST", headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) { if (r.status === 401) this.access = null; await this.note(how, r.status, await r.clone().json().catch(() => null)); } return r; }
  // What Google last answered, for the saver's own page: the kind of question, the code and Google's one-word reasons. Never a step count, a name or a key.
  async note(how, code, data) { const e = data && data.error, words = e && typeof e === "object" ? [e.status, ...(Array.isArray(e.details) ? e.details : []).map(d => d && d.reason)] : [e];
    await this.kv.put("said", { at: denverStamp(), how, code, why: [...new Set(words.filter(w => typeof w === "string" && /^[A-Za-z_]{1,60}$/.test(w)))].join(" ") }); }
  async health() { const s = await this.kv.get("said"); return (await this.kv.get("refresh") ? "connected" : "not connected") + (s ? `, last answer ${s.at}: ${s.how} ${s.code}${s.why ? " " + s.why : ""}` : ", not asked yet"); }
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
    const got = readRollup(await r.json()), some = Object.values(got).filter(n => n > 0).length;
    await this.note("steps", r.status, { error: some ? "some_days_have_steps" : Object.keys(got).length ? "only_zeros" : "no_days_at_all" });
    for (const [day, n] of Object.entries(got)) this.ctx.storage.sql.exec("INSERT INTO steps (day, n) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET n = excluded.n", day, Math.round(n));
    await this.kv.put("full", true); }
}
