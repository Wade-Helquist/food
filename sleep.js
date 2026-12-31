// When each weight was logged (Wade, Dec 28). Shared by app.html, index.html and the saver.
// Kept next to the weight as morningAt and nightAt, "2026-12-28 08:31", Denver time.
globalThis.foodSleep = {
  // The time a weight was logged, or null when it was typed in later: a morning weight counts from 3 AM to 2 PM that day, a night weight from 2 PM to 5 AM the next morning.
  at: (day, which) => { const s = day && day.weight && day.weight[which + "At"], m = /^(\d{4}-\d\d-\d\d) (\d\d):(\d\d)$/.exec(String(s || "")); if (!m || day.weight[which] == null) return null;
    const min = Math.round((Date.parse(m[1]) - Date.parse(day.date)) / 60000) + m[2] * 60 + +m[3]; return (which === "morning" ? min >= 180 && min < 840 : min >= 840 && min < 1740) ? min : null; },
  // "8:31 AM"
  clock: min => { const h = Math.floor(min / 60) % 24; return (h % 12 || 12) + ":" + String(min % 60).padStart(2, "0") + (h < 12 ? " AM" : " PM"); },
  // Not shown any more (Wade, Dec 30: it mixed night and morning weights). Pages up to 10 minutes old still ask for it.
  // One total for both kinds (Wade, Dec 30): from the very first weight that counts, morning or night, to the lowest of all. pre is the weight before Round 1.
  // {v, date, which, start, down}, or null without a weight. The first time a weight was reached is the one that shows.
  total: (days, pre, today) => { const pts = [], n = v => v == null || v === "" || !isFinite(Number(v)) ? null : Number(v), from = (pre && pre.date) || "", add = (date, w) => ["morning", "night"].forEach(which => { const v = n(w[which]); if (v != null && !pts.some(p => p.date === date && p.which === which)) pts.push({v, date, which}); });
    (days || []).forEach(d => { if (d && /^\d{4}-\d\d-\d\d$/.test(d.date || "") && d.date >= from && d.date <= today && d.weight && typeof d.weight === "object") add(d.date, d.weight); }); if (from) add(from, pre);
    if (!pts.length) return null; pts.sort((a, b) => a.date.localeCompare(b.date) || a.which.localeCompare(b.which)); const low = pts.reduce((a, b) => b.v < a.v ? b : a); return {...low, start: pts[0].v, down: Math.round((pts[0].v - low.v) * 10) / 10}; },
  // Hours slept were taken off (Wade, Dec 28). Pages up to 10 minutes old still ask, and get nothing to show.
  slept: () => null,
  // "7 hrs 2 min"
  text: min => { const h = Math.floor(min / 60), m = min % 60; return h + (h === 1 ? " hr" : " hrs") + (m ? " " + m + " min" : ""); }
};
