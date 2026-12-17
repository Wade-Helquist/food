// Add endpoint for Wade's food log. Also kind:"delete" with date and target:"entry" (idx, t, first item) or "weight" (which).
// POST JSON {passcode, kind:"food"|"weight", day:"today"|"yesterday",
// text, photo (base64 JPEG, already shrunk by the page), weight, which:"morning"|"night"}.
// It commits the change to the repo with one commit; GitHub Pages then rebuilds the site.
import { parseDataJs, buildDataJs, denverNow, addDays, addFood, addWeight, removeEntry, removeWeight, pickedTime } from "./log.js";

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

export default {
  // Any unexpected error still answers with the site's CORS header, so the page shows the reason instead of "check your connection".
  async fetch(req, env) {
    try { return await handle(req, env); }
    catch (e) { const origin = req.headers.get("Origin") || "*";
      return new Response(JSON.stringify({ ok: false, error: "Saver error: " + String(e && e.message || e).slice(0, 200) }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": origin, "Vary": "Origin" } }); }
  }
};
async function handle(req, env) {
  {
    // The site can open as http or https (and on github.io), so answer the one that asked if it is on the list.
    const list = String(env.ALLOW_ORIGIN || "https://wade-helquist.app").split(",").map(x => x.trim()).filter(Boolean);
    const origin = req.headers.get("Origin") || "", allow = list.includes(origin) ? origin : list[0];
    const cors = { "Access-Control-Allow-Origin": allow, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return json({ ok: false, error: "Use the Add button on the site." }, 405, cors);
    if (!env.GITHUB_TOKEN || !env.PASSCODE) return json({ ok: false, error: "Not set up yet." }, 503, cors);
    let b; try { b = await req.json(); } catch { return json({ ok: false, error: "Bad request." }, 400, cors); }
    if (typeof b.passcode !== "string" || !(await sameSecret(b.passcode, env.PASSCODE))) {
      await new Promise(r => setTimeout(r, 1000));
      return json({ ok: false, error: "Wrong passcode." }, 401, cors);
    }
    // Day: a date from the form (today or earlier, from Oct 2026), else today / yesterday.
    const now = denverNow(), okDate = typeof b.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && b.date <= now.date && b.date >= "2026-10-01";
    const iso = okDate ? b.date : b.day === "yesterday" ? addDays(now.date, -1) : now.date;
    let photoBytes = null, photoId = null;
    if (b.kind === "food" && typeof b.photo === "string" && b.photo) {
      photoBytes = b64ToBytes(b.photo);
      if (photoBytes.length > 4_000_000) return json({ ok: false, error: "Photo is too big." }, 413, cors);
      if (!(photoBytes[0] === 0xff && photoBytes[1] === 0xd8)) return json({ ok: false, error: "Photo must be a JPEG." }, 400, cors);
      photoId = hex(await crypto.subtle.digest("SHA-256", photoBytes)).slice(0, 32);
    }
    // A photo already on the site, used again: no upload, it must already be in the log.
    const reuse = b.kind === "food" && !photoBytes && typeof b.reusePhoto === "string" && /^[0-9a-f]{32}$/.test(b.reusePhoto) ? b.reusePhoto : null;
    const repo = env.REPO || "Wade-Helquist/food", branch = env.BRANCH || "main";
    const gh = async (path, init = {}) => {
      const r = await fetch(`https://api.github.com/repos/${repo}${path}`, { ...init, headers: { "Authorization": `Bearer ${env.GITHUB_TOKEN}`, "Accept": "application/vnd.github+json", "User-Agent": "food-add-worker", "X-GitHub-Api-Version": "2022-11-28", ...(init.body ? { "Content-Type": "application/json" } : {}) } });
      const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch {}
      return { ok: r.ok, status: r.status, data };
    };
    for (let attempt = 0; attempt < 3; attempt++) {
      const ref = await gh(`/git/ref/heads/${branch}`); if (!ref.ok) return json({ ok: false, error: "Could not reach GitHub (" + ref.status + ")." }, 502, cors);
      const head = ref.data.object.sha;
      const commit = await gh(`/git/commits/${head}`); if (!commit.ok) return json({ ok: false, error: "GitHub error." }, 502, cors);
      const file = await gh(`/contents/data.js?ref=${head}`); if (!file.ok) return json({ ok: false, error: "Could not read the log." }, 502, cors);
      let parts; try { parts = parseDataJs(b64ToUtf8(file.data.content)); } catch (e) { return json({ ok: false, error: "Could not read the log." }, 500, cors); }
      let what;
      try {
        if (b.kind === "weight") { addWeight(parts.log, iso, b.which, b.weight); what = `${b.which} weight ${b.weight}`; }
        else if (b.kind === "food") { const pt = pickedTime(b.time), t = pt || now.time;
          if (reuse && !parts.log.some(d => Array.isArray(d.photos) && d.photos.some(p => (typeof p === "string" ? p : p && p.id) === reuse))) throw new Error("That photo is not on the site.");
          addFood(parts.log, iso, t, b.text, photoId || reuse, !!pt); what = `food at ${t}`; }
        else if (b.kind === "delete") {
          if (!okDate) throw new Error("Pick a day.");
          if (b.target === "weight") { removeWeight(parts.log, iso, b.which); what = `delete ${b.which} weight`; }
          else { removeEntry(parts.log, iso, Number(b.idx), b.t, b.first); what = `delete entry at ${b.t}`; }
        }
        else return json({ ok: false, error: "Pick Food or Weight." }, 400, cors);
      } catch (e) { return json({ ok: false, error: e.message }, 400, cors); }
      const tree = [{ path: "data.js", mode: "100644", type: "blob", content: buildDataJs(parts) }];
      if (photoBytes) {
        let s = ""; for (let i = 0; i < photoBytes.length; i += 0x8000) s += String.fromCharCode(...photoBytes.subarray(i, i + 0x8000));
        const blob = await gh(`/git/blobs`, { method: "POST", body: JSON.stringify({ content: btoa(s), encoding: "base64" }) });
        if (!blob.ok) return json({ ok: false, error: "Could not save the photo." }, 502, cors);
        tree.push({ path: `photos/${photoId}.jpg`, mode: "100644", type: "blob", sha: blob.data.sha });
      }
      const t = await gh(`/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: commit.data.tree.sha, tree }) });
      if (!t.ok) return json({ ok: false, error: "GitHub error." }, 502, cors);
      const c = await gh(`/git/commits`, { method: "POST", body: JSON.stringify({ message: `${b.kind === "delete" ? "Delete" : "Add"} from site: ${iso} ${what}`, tree: t.data.sha, parents: [head], author: { name: "Wade Helquist", email: "57277913+Wade-Helquist@users.noreply.github.com" } }) });
      if (!c.ok) return json({ ok: false, error: "GitHub error." }, 502, cors);
      const up = await gh(`/git/refs/heads/${branch}`, { method: "PATCH", body: JSON.stringify({ sha: c.data.sha, force: false }) });
      if (up.ok) return json({ ok: true, date: iso, time: (b.kind === "food" && pickedTime(b.time)) || now.time }, 200, cors);
      if (up.status !== 422) return json({ ok: false, error: "GitHub error." }, 502, cors);
    }
    return json({ ok: false, error: "Busy, try again." }, 409, cors);
  }
}
