// Steps each day, from Wade's Google Health (Wade, Dec 28). Shared by app.html and index.html.
// The saver reads them from Google (worker/src/steps.js) and only gives them to somebody signed in; they are not in the diary files or the repo.
// The last answer is kept on the device, so the steps show at once on the next visit.
globalThis.foodSteps = {
  KEEP: "foodSteps", days: {}, walks: {}, state: "",
  read() { try { const k = JSON.parse(localStorage.getItem(foodSteps.KEEP) || "{}"); if (k && k.days && typeof k.days === "object") foodSteps.days = k.days; if (k && k.walks && typeof k.walks === "object") foodSteps.walks = k.walks; } catch (e) {} },
  forget() { foodSteps.days = {}; foodSteps.walks = {}; foodSteps.state = ""; try { localStorage.removeItem(foodSteps.KEEP); } catch (e) {} },
  // "8,432", or null for a day with none. Only Wade's diary has steps.
  text: (who, date) => { const n = who === "wade" ? foodSteps.days[date] : 0; return n > 0 ? Number(n).toLocaleString("en-US") : null; },
  // The same for one exercise, counted between its start and end times (Wade, Dec 28). Steps typed by hand win, in either diary.
  walk: (who, date, ex) => { const n = ex.steps > 0 ? ex.steps : who === "wade" ? foodSteps.walks[date + " " + ex.t + " " + ex.sec] : 0; return n > 0 ? Number(n).toLocaleString("en-US") : null; },
  // Asks the saver, with the exercises to look up: [{date, t, sec}]. True when something changed, so the page draws again. state: "ok", "connect" (Wade has to sign in with Google) or "off" (not set up in Cloudflare).
  async load(url, passcode, walks) { if (!passcode) return false;
    try { const r = await fetch(url, {method: "POST", headers: {"Content-Type": "text/plain;charset=UTF-8"}, body: JSON.stringify({passcode, kind: "steps", walks: walks || []})}), j = await r.json();
      if (!r.ok || !j.ok || !j.days) return false;
      const changed = j.state !== foodSteps.state || JSON.stringify([j.days, j.walks || {}]) !== JSON.stringify([foodSteps.days, foodSteps.walks]); foodSteps.days = j.days; foodSteps.walks = j.walks || {}; foodSteps.state = j.state;
      try { localStorage.setItem(foodSteps.KEEP, JSON.stringify({days: j.days, walks: j.walks || {}})); } catch (e) {}
      return changed; } catch (e) { return false; } }
};
foodSteps.read();
