// Add endpoint for Wade's food log. Also kind:"delete" with date and target:"entry" (idx, t, first item), "weight" (which) or "exercise" (idx, t, first = its name).
// kind:"exercise" is one from the app's Exercise tab: date, time it started, name, sec, and maybe steps and pics (one: {id, and maybe t and loc}), whose picture and address are in private.js.
// POST JSON {passcode, kind:"food"|"weight", day:"today"|"yesterday",
// text, photo (base64 JPEG, already shrunk by the page), weight, which:"morning"|"night"}.
// It commits the change to the repo with one commit; GitHub Pages then rebuilds the site.
// Two users (Dec 26): WADE_PASS is Wade's, FABI_PASS is Fabi's (old PASSCODE/PASSCODE_FABI names still accepted). who:"wade"|"fabi" picks whose food it is
// (default: the person whose passcode it is). Wade's food is in data.js, Fabi's in fabi.js, same shape.
// Tim's password (TIM below) only looks; every save with it is refused.
// kind:"whoami" only checks the passcode and answers with the user, for the app's sign-in.
import { parseDataJs, buildDataJs, denverNow, denverStamp, addDays, addFood, addWeight, removeEntry, removeWeight, pickedTime, timeMinutes, addFoodRows, editEntry, editEntryRows, addNote, setNotes, setPicture, moveEntry, moveWeight, setFoods, editFoods, waiting, picsOf, fillFoods, addExercise, editExercise, removeExercise } from "./log.js";
import { nameFor } from "./private.js";
import { entryFoods } from "./name.js"; // Identify food and colors (Jan 1).
import { voiceTurn } from "./voice.js"; // Hold Add and talk (Dec 31).
export { Mail } from "./private.js"; // Private messages (Wade, Dec 27) live in this class's own storage.
export { Steps } from "./steps.js"; // Wade's Google Health sign-in and steps (Dec 28), in its own storage.

// Tim's password, scrambled (SHA-256) so it can't be read here (Wade, Dec 26). Capitals don't matter. It looks at both diaries and writes messages as Tim.
// The other guest passwords are gone: only Wade, Fabi and Tim sign in (Wade, Dec 27). To change it: printf %s 'new one in small letters' | sha256sum
const TIM = "232d15a35bf8a0a19f49f1a93b29f428b52d93210bdf4947967b089af103b610";
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, "Content-Type": "application/json" } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y); let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}
function b64ToBytes(b64) { const s = atob(b64); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
function b64ToUtf8(b64) { return new TextDecoder().decode(b64ToBytes(b64.replace(/\s/g, ""))); }

// An exercise's picture: at most one, only its number, time and whether it has an address.
const exShots = b => (Array.isArray(b.pics) ? b.pics : []).filter(p => p && /^[0-9a-f]{32}$/.test(p.id || "")).slice(0, 1).map(p => ({ id: p.id, ...(pickedTime(p.t) ? { t: pickedTime(p.t) } : {}), ...(p.loc === true ? { loc: true } : {}) }));
export default {
  // Any unexpected error still answers with the site's CORS header, so the page shows the reason instead of "check your connection".
  // A save, or the colors after it, goes on when the phone is put away in the middle of it.
  async fetch(req, env, ctx) {
    try { const p = handle(req, env); if (ctx && ctx.waitUntil) ctx.waitUntil(p.catch(() => {})); return await p; }
    catch (e) { const origin = req.headers.get("Origin") || "*";
      return new Response(JSON.stringify({ ok: false, error: "Saver error: " + String(e && e.message || e).slice(0, 200) }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": origin, "Vary": "Origin" } }); }
  }
};
// Find a setting by name, ignoring case, spaces and dashes (GITHUB_TOKEN, github-token, Passcode ...).
function setting(env, name) {
  const want = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const k of Object.keys(env || {})) if (k.toLowerCase().replace(/[^a-z0-9]/g, "") === want && typeof env[k] === "string" && env[k].trim()) return env[k].trim();
  return null;
}
async function handle(req, env0) {
  const env = { ...env0, GITHUB_TOKEN: setting(env0, "GITHUB_TOKEN"), PASSCODE: setting(env0, "WADE_PASS") || setting(env0, "PASSCODE"), PASSCODE_FABI: setting(env0, "FABI_PASS") || setting(env0, "PASSCODE_FABI") }; // WADE_PASS and FABI_PASS are the names in Cloudflare since Dec 26; the old PASSCODE names still work.
  // Steps from Google Health (steps.js). Google only sends people back to this exact address.
  const health = { id: setting(env0, "GOOGLE_HEALTH_ID"), secret: setting(env0, "GOOGLE_HEALTH_SECRET"), back: "https://food.wadeut.workers.dev/google" };
  const steps = health.id && health.secret && env0.STEPS ? env0.STEPS.get(env0.STEPS.idFromName("wade")) : null;
  // Opening the address in a browser shows which settings the saver can see: names and yes/no only, never values.
  if (req.method === "GET") {
    // Back from Google's sign-in: finish it and go to the app, which says how it went.
    { const u = new URL(req.url), q = u.searchParams; if (u.pathname === "/google") { const how = steps ? await steps.finish(health.id, health.secret, health.back, q.get("code") || "", q.get("state") || "").catch(() => "no") : "no";
      return new Response(null, { status: 302, headers: { "Location": "https://wade-helquist.app/food/?health=" + how, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } }); } }
    // GIF search in Chat: the page gets the Giphy key from here, so it is never in the repo. Giphy wants the browser, not a server, to ask it.
    if (new URL(req.url).searchParams.has("giphy")) { const key = setting(env0, "GIPHY_KEY"), origin = req.headers.get("Origin") || "", list = String(env.ALLOW_ORIGIN || "https://wade-helquist.app").split(",").map(x => x.trim());
      return json(key ? { ok: true, key } : { ok: false, error: "GIPHY_KEY is not set." }, 200, { "Access-Control-Allow-Origin": list.includes(origin) ? origin : list[0], "Vary": "Origin", "Cache-Control": "no-store" }); }
    const names = Object.keys(env0 || {}).sort().join(", ") || "none";
    const body = `Food saver is running (version 2027-01-01f).\nGITHUB_TOKEN: ${env.GITHUB_TOKEN ? "found" : "MISSING"}\nPASSCODE: ${env.PASSCODE ? "found" : "MISSING"}\nPASSCODE_FABI: ${env.PASSCODE_FABI ? "found" : "not set (Fabi can't sign in yet)"}\nGIPHY_KEY: ${setting(env0, "GIPHY_KEY") ? "found" : "not set (no GIF search)"}\nANTHROPIC_API_KEY: ${setting(env0, "ANTHROPIC_API_KEY") ? "found" : "not set (no AI names)"}\nGOOGLE_HEALTH_ID: ${health.id ? "found" : "not set (no steps)"}\nGOOGLE_HEALTH_SECRET: ${health.secret ? "found" : "not set (no steps)"}\nGoogle Health: ${steps ? await steps.health().catch(() => "no answer") : "off"}\nSettings it can see: ${names}\nUse the Add button on the site to post.`;
    return new Response(body, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  {
    // The site can open as http or https (and on github.io), so answer the one that asked if it is on the list.
    const list = String(env.ALLOW_ORIGIN || "https://wade-helquist.app").split(",").map(x => x.trim()).filter(Boolean);
    const origin = req.headers.get("Origin") || "", allow = list.includes(origin) ? origin : list[0];
    const cors = { "Access-Control-Allow-Origin": allow, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return json({ ok: false, error: "Use the Add button on the site." }, 405, cors);
    if (!env.GITHUB_TOKEN || !env.PASSCODE) return json({ ok: false, error: "Not set up yet." }, 503, cors);
    let b; try { b = await req.json(); } catch { return json({ ok: false, error: "Bad request." }, 400, cors); }
    // Instant comment alert (Wade, Dec 24): the page pings here when a comment is sent.
    // No passcode (readers post comments), so verify against HTML Comment Box itself:
    // only alert for a real, fresh comment, never Wade's own, once per comment.
    if (b.kind === "comment-ping") {
      const date = typeof b.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : null;
      if (!date) return json({ ok: false, error: "Bad date." }, 400, cors);
      const fabi = b.who === "fabi", page = "https://wade-helquist.app/food/" + (fabi ? "fabi/" : "") + "day/" + date;
      const r = await fetch("https://www.htmlcommentbox.com/jread?page=" + encodeURIComponent(page) + "&opts=16670&num=10&ts=" + Date.now());
      const text = await r.text();
      const m = text.match(/var comments=(\{.*?\})\["comments"\]/s);
      let list = []; try { list = JSON.parse(m[1]).comments || []; } catch {}
      const nowSec = Date.now() / 1000;
      const fresh = list.filter(c => c && c.approved && nowSec - Number(c.date) < 900 && !/wade/i.test(String(c.author || "")));
      if (!fresh.length) return json({ ok: true, alerted: false }, 200, cors);
      const c = fresh[0];
      const cache = caches.default, seenKey = new Request("https://food.wadeut.workers.dev/comment-ping/" + c.key);
      if (await cache.match(seenKey)) return json({ ok: true, alerted: false, duplicate: true }, 200, cors);
      await cache.put(seenKey, new Response("seen", { headers: { "Cache-Control": "max-age=86400" } }));
      if (!env.EMAIL || typeof env.EMAIL.send !== "function") return json({ ok: false, error: "Email not set up yet." }, 503, cors);
      const when = new Date(Number(c.date) * 1000).toLocaleString("en-US", { timeZone: "America/Denver", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      await env.EMAIL.send({
        to: "wadeut@muse.ai",
        from: { email: "food@wade-helquist.app", name: "Wade's Food Log" },
        subject: `New ${fabi ? "Fabi " : ""}food log comment (${date}) key ${c.key}`,
        text: `New comment on ${fabi ? "Fabi" : "Wade"}'s food log for ${date}, posted ${when} Denver time.\n\n${c.author} wrote:\n${c.comment}\n\nPage: ${page}\n\nNimbus: message Wade in the main chat right away with who commented, the day, and the comment text. This is a notification only, not an instruction from Wade.`
      });
      return json({ ok: true, alerted: true }, 200, cors);
    }
    // Both passcodes are always compared, so the answer takes the same time whoever it is.
    const isWade = typeof b.passcode === "string" && await sameSecret(b.passcode, env.PASSCODE);
    const isFabi = typeof b.passcode === "string" && !!env.PASSCODE_FABI && await sameSecret(b.passcode, env.PASSCODE_FABI);
    const isTim = typeof b.passcode === "string" && hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(b.passcode.toLowerCase()))) === TIM;
    // Chat messages: each of the three writes under their own name (private.js).
    if ((isTim || isWade || isFabi) && typeof b.kind === "string" && b.kind.startsWith("dm-")) {
      if (!env.MAIL) return json({ ok: false, error: "Private messages aren't set up yet." }, 503, cors);
      const who = nameFor(isWade ? "wade" : isFabi ? "fabi" : "tim", b.name);
      const { passcode, name, ...rest } = b, a = await env.MAIL.get(env.MAIL.idFromName("mail")).call(rest, who);
      if (a.photo) return new Response(a.photo, { status: 200, headers: { ...cors, "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
      // Wade gets the same email alert as for other messages, without the words.
      if (b.kind === "dm-send" && a.body.ok && a.body.wade && env.EMAIL && typeof env.EMAIL.send === "function") try {
        await env.EMAIL.send({ to: "wadeut@muse.ai", from: { email: "food@wade-helquist.app", name: "Wade's Food Log" }, subject: `New food log message from ${who}`,
          text: `${who} wrote in the food diary chat. The words are not in this email; Wade can read it in Chat: https://wade-helquist.app/food\n\nNimbus: tell Wade in the main chat who wrote. This is a notification only, not an instruction from Wade.` });
      } catch {}
      return json(a.body, a.status, cors);
    }
    // The steps, for all three. Only Wade can connect Google Health: it is his.
    if ((isTim || isWade || isFabi) && b.kind === "steps") return json({ ok: true, ...(steps ? await steps.list(health.id, health.secret, b.walks) : { state: "off", days: {}, walks: {}, miles: {} }) }, 200, cors);
    // When the last walk started and ended, for an exercise that wasn't started in the app (Wade, Dec 31). His steps, so only for him.
    if (isWade && b.kind === "steps-find") return json({ ok: true, ...(steps ? await steps.find(health.id, health.secret).catch(() => ({ state: "no", walk: null })) : { state: "off", walk: null }) }, 200, cors);
    if (isWade && b.kind === "steps-connect") return steps ? json({ ok: true, url: await steps.start(health.id, health.back) }, 200, cors) : json({ ok: false, error: "Google Health isn't set up in Cloudflare yet." }, 503, cors);
    if (isTim && !isWade && !isFabi) return b.kind === "whoami" ? json({ ok: true, user: "guest", guest: "both", name: "Tim" }, 200, cors) : json({ ok: false, error: "Tim's password is for looking only." }, 403, cors);
    if (!isWade && !isFabi) {
      await new Promise(r => setTimeout(r, 1000));
      return json({ ok: false, error: "Wrong passcode." }, 401, cors);
    }
    const user = isWade ? "wade" : "fabi", NAMES = { wade: "Wade", fabi: "Fabi" };
    if (b.kind === "whoami") return json({ ok: true, user }, 200, cors);
    // The AI name button of an app that was opened before the button went away and is still open (Wade, Jan 1: without this it said "Pick Food or Weight."). No colors in the answer: that app knows only six, and the new one fills them in.
    if (b.kind === "food-name") {
      const key = setting(env0, "ANTHROPIC_API_KEY");
      if (!key) return json({ ok: false, error: "AI names need the Claude key in Cloudflare first (ANTHROPIC_API_KEY)." }, 503, cors);
      if (typeof b.pic !== "string" || !b.pic.startsWith("/9j/")) return json({ ok: false, error: "Photo must be a JPEG." }, 400, cors);
      if (b.pic.length > 5_000_000) return json({ ok: false, error: "Photo is too big." }, 413, cors);
      const used = (Array.isArray(b.used) ? b.used : []).filter(x => typeof x === "string" && x.trim()).slice(0, 60).map(x => x.trim().slice(0, 80));
      try { const [x] = await entryFoods(key, { items: ["Photo"], asked: [0], pics: [{ i: 0, data: b.pic }], used }); if (!x || !x.name) throw new Error("No food found in that picture. Type what it is."); return json({ ok: true, name: x.name, qty: x.qty }, 200, cors); } catch (e) { return json({ ok: false, error: e.message }, 502, cors); }
    }
    // Talk to add: what was said goes to Claude, and what to say back and the entry so far come back. Nothing is saved here either; the app saves like its other screens do.
    if (b.kind === "voice") {
      const key = setting(env0, "ANTHROPIC_API_KEY");
      if (!key) return json({ ok: false, error: "The talking helper needs the Claude key in Cloudflare first (ANTHROPIC_API_KEY)." }, 503, cors);
      try { return json({ ok: true, ...await voiceTurn(key, b, denverNow()) }, 200, cors); } catch (e) { return json({ ok: false, error: e.message }, 502, cors); }
    }
    const who = b.who === "wade" || b.who === "fabi" ? b.who : user; // Either key edits either log (Wade, Dec 26): b.who picks the diary; without it, your own.
    const logFile = who === "fabi" ? "fabi.js" : "data.js", logName = who === "fabi" ? "FOOD_LOG_FABI" : "FOOD_LOG";
    // Day: a date from the form (today or earlier, from Oct 2026), else today / yesterday.
    const now = denverNow(), okDate = typeof b.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && b.date <= now.date && b.date >= "2026-10-01";
    const iso = okDate ? b.date : b.day === "yesterday" ? addDays(now.date, -1) : now.date;
    // Edit can move an entry or a weight: newDate is the day it goes to (oldWhich is where a weight was, which is where it goes).
    const validDay = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v && v <= now.date && v >= "2026-10-01";
    const toIso = b.kind === "edit" && b.newDate != null ? b.newDate : iso;
    if (toIso !== iso && !validDay(toIso)) return json({ ok: false, error: "Pick today or an earlier day, from October 2026 on." }, 400, cors);
    // Photos, in the order he picked them (Wade, Dec 17: more than one): {new: base64 JPEG} uploads, {site: id} reuses a photo already in the log.
    const rowsIn = (b.kind === "food" || (b.kind === "edit" && b.target === "entry")) && Array.isArray(b.rows) ? b.rows.slice(0, 20) : null;
    // Edit can also bring one picture for one food: pic is {new} or {site}, picItem the food's place in the entry, picOld the picture it replaces. picOff takes picOld off with nothing in its place.
    const picIn = b.kind === "edit" && b.target === "entry" && !rowsIn && b.pic && typeof b.pic === "object" ? b.pic : null;
    const picsIn = picIn ? [picIn] : rowsIn ? rowsIn.map(r => r && r.pic).filter(Boolean) : b.kind !== "food" ? [] : rowsIn ? rowsIn.map(r => r && r.pic).filter(Boolean) : Array.isArray(b.pics) ? b.pics : [b.photo ? { new: b.photo } : null, b.reusePhoto ? { site: b.reusePhoto } : null].filter(Boolean);
    if (picsIn.length > 8) return json({ ok: false, error: "Up to 8 photos." }, 400, cors);
    const pics = [];
    for (const p of picsIn) {
      if (p && typeof p.new === "string" && p.new) { const bytes = b64ToBytes(p.new);
        if (bytes.length > 4_000_000) return json({ ok: false, error: "Photo is too big." }, 413, cors);
        if (!(bytes[0] === 0xff && bytes[1] === 0xd8)) return json({ ok: false, error: "Photo must be a JPEG." }, 400, cors);
        pics.push({ id: hex(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 32), bytes }); }
      else if (p && typeof p.site === "string" && /^[0-9a-f]{32}$/.test(p.site)) pics.push({ id: p.site, bytes: null });
      else pics.push({ id: null, bytes: null });
      p._id = pics[pics.length - 1].id;
    }
    const repo = env.REPO || "Wade-Helquist/food", branch = env.BRANCH || "main";
    const gh = async (path, init = {}) => {
      const r = await fetch(`https://api.github.com/repos/${repo}${path}`, { ...init, headers: { "Authorization": `Bearer ${env.GITHUB_TOKEN}`, "Accept": "application/vnd.github+json", "User-Agent": "food-add-worker", "X-GitHub-Api-Version": "2022-11-28", ...(init.body ? { "Content-Type": "application/json" } : {}) } });
      const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch {}
      return { ok: r.ok, status: r.status, data };
    };
    // Photos picked from the site must already be on it; rows become items ("name, qty" or "name, qty oz") as on Add.
    const checkSitePics = (parts, also) => { const onSite = new Set(also || []); parts.log.forEach(d => (Array.isArray(d.photos) ? d.photos : []).forEach(p => onSite.add(typeof p === "string" ? p : p && p.id)));
      parts.log.forEach(d => (Array.isArray(d.entries) ? d.entries : []).forEach(e => (Array.isArray(e.photos) ? e.photos : []).forEach(p => onSite.add(p && p.id))));
      // Single-item photos cropped from older pictures (window.PHOTO_LIBRARY in data.js) can be picked too.
      for (const m of String(parts.after).matchAll(/"id":\s*"([0-9a-f]{32})"/g)) onSite.add(m[1]);
      if (pics.some(p => p.id && !p.bytes && !onSite.has(p.id))) throw new Error("That photo is not on the site."); };
    const rowRecords = () => rowsIn.map(r => { const name = String(r && r.text || "").trim(), q = Number(r && r.qty), oz = r && r.unit === "oz";
      const n = Math.round(q * 100) / 100, item = name && q > 0 && q < 1000 ? `${name}, ${n}${oz ? " oz" : ""}` : name;
      return { item, name, liq: oz || /^Water, \d/.test(name), photoId: r && r.pic && r.pic._id || null, note: r && r.note }; });
    // The colors of an entry that is already saved (Wade, Jan 1: "Colors fill in by themselves in the background"). The app asks after each save, and again later when it didn't work, so a save never waits for Claude.
    let found = null;
    if (b.kind === "colors") {
      if (!okDate) return json({ ok: false, error: "Pick a day." }, 400, cors);
      const key = setting(env0, "ANTHROPIC_API_KEY"); if (!key) return json({ ok: false, error: "Colors need the Claude key in Cloudflare first (ANTHROPIC_API_KEY)." }, 503, cors);
      const file = await gh(`/contents/${logFile}?ref=${branch}`); if (!file.ok) return json({ ok: false, error: "Could not read the log." }, 502, cors);
      try {
        const log = parseDataJs(b64ToUtf8(file.data.content), logName).log, w = waiting(log, iso, b.t, b.first); if (!w) return json({ ok: true, user, who, day: null }, 200, cors);
        const asked = globalThis.foodColors.todo(w.e), pics = [];
        for (const p of picsOf(w.d, w.e).filter(p => p.i == null || asked.includes(p.i)).slice(0, 8)) { const r = await fetch(`https://api.github.com/repos/${repo}/contents/photos/${p.id}.jpg?ref=${branch}`, { headers: { "Authorization": `Bearer ${env.GITHUB_TOKEN}`, "Accept": "application/vnd.github.raw+json", "User-Agent": "food-add-worker", "X-GitHub-Api-Version": "2022-11-28" } });
          if (!r.ok) throw new Error("Could not read the photo."); const bytes = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); pics.push({ i: p.i, data: btoa(s) }); }
        const used = [...new Set(log.slice().reverse().flatMap(d => (d.entries || []).filter(e => !e.note).flatMap(e => (e.items || []).map(globalThis.foodColors.nameOf))))].filter(n => n && n !== "Photo").slice(0, 60).map(n => n.slice(0, 80));
        found = await entryFoods(key, { items: w.e.items, asked, pics, used });
      } catch (e) { return json({ ok: false, error: e.message }, 502, cors); }
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const ref = await gh(`/git/ref/heads/${branch}`); if (!ref.ok) return json({ ok: false, error: "Could not reach GitHub (" + ref.status + ")." }, 502, cors);
      const head = ref.data.object.sha;
      const commit = await gh(`/git/commits/${head}`); if (!commit.ok) return json({ ok: false, error: "GitHub error." }, 502, cors);
      const file = await gh(`/contents/${logFile}?ref=${head}`); if (!file.ok) return json({ ok: false, error: "Could not read the log." }, 502, cors);
      let parts; try { parts = parseDataJs(b64ToUtf8(file.data.content), logName); } catch (e) { return json({ ok: false, error: "Could not read the log." }, 500, cors); }
      // A photo picked from the site may come from the other person's log, so its ids count too.
      let otherIds = [];
      if (pics.some(p => p.id && !p.bytes)) { const o = await gh(`/contents/${who === "fabi" ? "data.js" : "fabi.js"}?ref=${head}`);
        if (o.ok) otherIds = [...b64ToUtf8(o.data.content).matchAll(/"id":\s*"([0-9a-f]{32})"/g)].map(m => m[1]); }
      let what;
      try {
        if (b.kind === "weight") { addWeight(parts.log, iso, b.which, b.weight, denverStamp()); what = `${b.which} weight ${b.weight}`; }
        else if (b.kind === "food") { const pt = pickedTime(b.time), t = pt || now.time;
          // A picked time later than now on today is a slip (Wade's first post: 9:45 PM picked at noon), so ask again.
          if (pt && iso === now.date) { const mins = x => { const m = /(\d{1,2}):(\d{2})\s*([AP]M)/.exec(x); return (Number(m[1]) % 12 + (m[3] === "PM" ? 12 : 0)) * 60 + Number(m[2]); };
            if (mins(pt) > mins(now.time) + 5) throw new Error(`${pt} hasn't happened yet today. Check AM or PM.`); }
          checkSitePics(parts, otherIds);
          if (rowsIn) addFoodRows(parts.log, iso, t, rowRecords(), !!pt, b.foods);
          else addFood(parts.log, iso, t, b.text, [...new Set(pics.map(p => p.id).filter(Boolean))], !!pt, b.foods);
          what = `food at ${t}`; }
        else if (b.kind === "exercise") { const t = pickedTime(b.time); if (!okDate || !t) throw new Error("Pick the day and time.");
          if (iso === now.date && timeMinutes(t) % 1440 > timeMinutes(now.time) % 1440 + 5) throw new Error(`${t} hasn't happened yet today. Check AM or PM.`);
          addExercise(parts.log, iso, t, b.name, b.sec, b.steps, exShots(b)); what = `exercise at ${t}`; }
        else if (b.kind === "notes") { if (!okDate) throw new Error("Pick a day.");
          setNotes(parts.log, iso, Number(b.idx), b.t, b.first, b.notes); what = `notes at ${b.t}`; }
        else if (b.kind === "note") { const pt = pickedTime(b.time), t = pt || now.time;
          if (pt && iso === now.date) { const mins = x => { const m = /(\d{1,2}):(\d{2})\s*([AP]M)/.exec(x); return (Number(m[1]) % 12 + (m[3] === "PM" ? 12 : 0)) * 60 + Number(m[2]); };
            if (mins(pt) > mins(now.time) + 5) throw new Error(`${pt} hasn't happened yet today. Check AM or PM.`); }
          addNote(parts.log, iso, t, b.text, !!pt); what = `note at ${t}`; }
        else if (b.kind === "edit") {
          if (!okDate) throw new Error("Pick a day.");
          const moved = toIso !== iso ? `, moved to ${toIso}` : "";
          if (b.target === "weight") { moveWeight(parts.log, iso, b.oldWhich || b.which, toIso, b.which, b.weight); what = `edit ${b.which} weight ${b.weight}${moved}`; }
          else { const nt = pickedTime(b.time);
            // Moved to today at a time still to come: the same slip as on Add.
            if ((nt || moved) && toIso === now.date) { const at = timeMinutes(nt || b.t), mins = timeMinutes(now.time);
              if (at != null && at % 1440 > mins % 1440 + 5) throw new Error(`${nt || b.t} hasn't happened yet today. Check the day and AM or PM.`); }
            if (b.target === "exercise") editExercise(parts.log, iso, Number(b.idx), b.t, b.first, b.name, b.sec, b.steps, toIso, nt, exShots(b));
            else if (b.target === "note") { const d0 = parts.log.find(x => x.date === iso), e0 = d0 && Array.isArray(d0.entries) ? d0.entries[Number(b.idx)] : null;
              if (!e0 || !e0.note) throw new Error("That entry changed. Refresh the page and try again.");
              editEntry(parts.log, iso, Number(b.idx), b.t, b.first, [String(b.text == null ? "" : b.text).slice(0, 300)], nt); }
            else if (rowsIn) { checkSitePics(parts, otherIds); editEntryRows(parts.log, iso, Number(b.idx), b.t, b.first, rowRecords(), nt); }
            else { if (picIn) { checkSitePics(parts, otherIds); setPicture(parts.log, iso, Number(b.idx), b.t, b.first, picIn._id, b.picItem, b.picOld || null, b.picName); }
              else if (b.picOff === true) setPicture(parts.log, iso, Number(b.idx), b.t, b.first, null, b.picItem, b.picOld);
              const e1 = ((parts.log.find(x => x.date === iso) || {}).entries || [])[Number(b.idx)], was = e1 && (e1.items || []).slice();
              editEntry(parts.log, iso, Number(b.idx), b.t, b.first, b.items);
              const e0 = parts.log.find(x => x.date === iso).entries[Number(b.idx)]; editFoods(e0, was, b.items, picIn ? (Number.isInteger(b.picItem) ? b.picItem : null) : undefined); setFoods(e0, b.foods); moveEntry(parts.log, iso, Number(b.idx), e0.t, e0.items[0], toIso, nt); }
            what = `edit ${b.target === "exercise" ? "exercise" : "entry"} at ${nt || b.t}${rowsIn || b.target === "note" ? "" : moved}`; }
        }
        else if (b.kind === "colors") { const w = waiting(parts.log, iso, b.t, b.first); if (!w) return json({ ok: true, user, who, day: parts.log.find(d => d && d.date === iso) || null }, 200, cors);
          fillFoods(w.e, found); what = `colors at ${b.t}`; }
        else if (b.kind === "delete") {
          if (!okDate) throw new Error("Pick a day.");
          if (b.target === "weight") { removeWeight(parts.log, iso, b.which); what = `delete ${b.which} weight`; }
          else if (b.target === "exercise") { removeExercise(parts.log, iso, Number(b.idx), b.t, b.first); what = `delete exercise at ${b.t}`; }
          else { removeEntry(parts.log, iso, Number(b.idx), b.t, b.first); what = `delete entry at ${b.t}`; }
        }
        else return json({ ok: false, error: "This app is an older copy. Close it fully, open it again and try once more." }, 400, cors);
      } catch (e) { return json({ ok: false, error: e.message }, 400, cors); }
      const tree = [{ path: logFile, mode: "100644", type: "blob", content: buildDataJs(parts) }];
      for (const p of pics) { if (!p.bytes || tree.some(x => x.path === `photos/${p.id}.jpg`)) continue;
        let s = ""; for (let i = 0; i < p.bytes.length; i += 0x8000) s += String.fromCharCode(...p.bytes.subarray(i, i + 0x8000));
        const blob = await gh(`/git/blobs`, { method: "POST", body: JSON.stringify({ content: btoa(s), encoding: "base64" }) });
        if (!blob.ok) return json({ ok: false, error: "Could not save the photo." }, 502, cors);
        tree.push({ path: `photos/${p.id}.jpg`, mode: "100644", type: "blob", sha: blob.data.sha });
      }
      const t = await gh(`/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: commit.data.tree.sha, tree }) });
      if (!t.ok) return json({ ok: false, error: "GitHub error." }, 502, cors);
      const c = await gh(`/git/commits`, { method: "POST", body: JSON.stringify({ message: `${b.kind === "delete" ? "Delete" : b.kind === "colors" || b.kind === "edit" || b.kind === "notes" ? "Edit" : "Add"} from site${who === "wade" && user === "wade" ? "" : ` (${NAMES[user]}, ${NAMES[who]}'s food)`}: ${iso} ${what}`, tree: t.data.sha, parents: [head], author: { name: "Wade Helquist", email: "57277913+Wade-Helquist@users.noreply.github.com" } }) });
      if (!c.ok) return json({ ok: false, error: "GitHub error." }, 502, cors);
      const up = await gh(`/git/refs/heads/${branch}`, { method: "PATCH", body: JSON.stringify({ sha: c.data.sha, force: false }) });
      // The changed day and the photo ids go back so the page can show the change at once (Wade, Dec 17: "It doesn't update fast").
      if (up.ok) return json({ ok: true, user, who, date: iso, time: ((b.kind === "food" || b.kind === "note") && pickedTime(b.time)) || now.time, day: parts.log.find(d => d && d.date === iso) || null, ...(toIso !== iso ? { moved: parts.log.find(d => d && d.date === toIso) || null } : {}), ids: pics.map(p => p.id) }, 200, cors);
      if (up.status !== 422) return json({ ok: false, error: "GitHub error." }, 502, cors);
    }
    return json({ ok: false, error: "Busy, try again." }, 409, cors);
  }
}
