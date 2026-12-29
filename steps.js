// Steps each day, from Wade's Google Health (Wade, Dec 28). Shared by app.html and index.html.
// The saver reads them from Google (worker/src/steps.js) and only gives them to somebody signed in; they are not in the diary files or the repo.
// The last answer is kept on the device, so the steps show at once on the next visit.
globalThis.foodSteps = {
  KEEP: "foodSteps", days: {}, walks: {}, miles: {}, state: "",
  read() { try { const k = JSON.parse(localStorage.getItem(foodSteps.KEEP) || "{}"); if (k && k.days && typeof k.days === "object") foodSteps.days = k.days; if (k && k.walks && typeof k.walks === "object") foodSteps.walks = k.walks; if (k && k.miles && typeof k.miles === "object") foodSteps.miles = k.miles; } catch (e) {} },
  forget() { foodSteps.days = {}; foodSteps.walks = {}; foodSteps.miles = {}; foodSteps.state = ""; try { localStorage.removeItem(foodSteps.KEEP); } catch (e) {} },
  // "8,432", or null for a day with none. Only Wade's diary has steps.
  text: (who, date) => { const n = who === "wade" ? foodSteps.days[date] : 0; return n > 0 ? Number(n).toLocaleString("en-US") : null; },
  // The same for one exercise, counted between its start and end times (Wade, Dec 28). Steps typed by hand win, in either diary.
  walk: (who, date, ex) => { const n = ex.steps > 0 ? ex.steps : who === "wade" ? foodSteps.walks[date + " " + ex.t + " " + ex.sec] : 0; return n > 0 ? Number(n).toLocaleString("en-US") : null; },
  // Miles of one exercise as a number, Google's own distance between its start and end (Wade, Dec 29). Only for exercises: a whole day's miles would mostly be guessed from steps around the house.
  far: (who, date, ex) => who === "wade" ? Number(foodSteps.miles[date + " " + ex.t + " " + ex.sec]) || 0 : 0,
  mi: n => n >= 0.05 ? n.toFixed(1) + " mi" : null,
  // "2,204 steps, 1.1 mi", or only one of the two, or null.
  exText: (who, date, ex) => { const n = foodSteps.walk(who, date, ex); return [n && n + "\u00a0steps", (foodSteps.mi(foodSteps.far(who, date, ex)) || "").replace(" ", "\u00a0")].filter(Boolean).join(", ") || null; },
  // Exercise in miles, and the steps left over after the exercise ones, which are household steps (Wade, Dec 29: "excersise miles and leftover household steps"). dates: one day or a week; exOn(date): that day's exercises. home and mi are ready to show, or null.
  split(who, dates, exOn) { let home = 0, mi = 0; if (who !== "wade") return {home: null, mi: null};
    for (const date of dates) { let left = foodSteps.days[date] || 0; for (const x of exOn(date)) { left -= x.steps > 0 ? x.steps : Number(foodSteps.walks[date + " " + x.t + " " + x.sec]) || 0; mi += foodSteps.far(who, date, x); } home += Math.max(0, left); }
    return {home: home > 0 ? home.toLocaleString("en-US") + " household steps" : null, mi: foodSteps.mi(mi)}; },
  // Weeks are Monday to Sunday, like the rounds, which start on a Monday. The seven days of the week a day is in.
  week(date) { const t = Date.parse(date + "T00:00:00Z"), mon = t - (new Date(t).getUTCDay() + 6) % 7 * 86400000; return Array.from({length: 7}, (_, i) => new Date(mon + i * 86400000).toISOString().slice(0, 10)); },
  // Asks the saver, with the exercises to look up: [{date, t, sec}]. True when something changed, so the page draws again. state: "ok", "connect" (Wade has to sign in with Google) or "off" (not set up in Cloudflare).
  async load(url, passcode, walks) { if (!passcode) return false;
    try { const r = await fetch(url, {method: "POST", headers: {"Content-Type": "text/plain;charset=UTF-8"}, body: JSON.stringify({passcode, kind: "steps", walks: walks || []})}), j = await r.json();
      if (!r.ok || !j.ok || !j.days) return false;
      const changed = j.state !== foodSteps.state || JSON.stringify([j.days, j.walks || {}, j.miles || {}]) !== JSON.stringify([foodSteps.days, foodSteps.walks, foodSteps.miles]); foodSteps.days = j.days; foodSteps.walks = j.walks || {}; foodSteps.miles = j.miles || {}; foodSteps.state = j.state;
      try { localStorage.setItem(foodSteps.KEEP, JSON.stringify({days: j.days, walks: j.walks || {}, miles: j.miles || {}})); } catch (e) {}
      return changed; } catch (e) { return false; } }
};
foodSteps.read();
