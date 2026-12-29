// When each weight was logged (Wade, Dec 28). Shared by app.html, index.html and the saver.
// Kept next to the weight as morningAt and nightAt, "2026-12-28 08:31", Denver time.
globalThis.foodSleep = {
  // The time a weight was logged, or null when it was typed in later: a morning weight counts from 3 AM to 2 PM that day, a night weight from 2 PM to 5 AM the next morning.
  at: (day, which) => { const s = day && day.weight && day.weight[which + "At"], m = /^(\d{4}-\d\d-\d\d) (\d\d):(\d\d)$/.exec(String(s || "")); if (!m || day.weight[which] == null) return null;
    const min = Math.round((Date.parse(m[1]) - Date.parse(day.date)) / 60000) + m[2] * 60 + +m[3]; return (which === "morning" ? min >= 180 && min < 840 : min >= 840 && min < 1740) ? min : null; },
  // "8:31 AM"
  clock: min => { const h = Math.floor(min / 60) % 24; return (h % 12 || 12) + ":" + String(min % 60).padStart(2, "0") + (h < 12 ? " AM" : " PM"); },
  // Hours slept were taken off (Wade, Dec 28). Pages up to 10 minutes old still ask, and get nothing to show.
  slept: () => null,
  // "7 hrs 2 min"
  text: min => { const h = Math.floor(min / 60), m = min % 60; return h + (h === 1 ? " hr" : " hrs") + (m ? " " + m + " min" : ""); }
};
