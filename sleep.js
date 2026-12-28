// When each weight was logged, and the hours slept from it (Wade, Dec 28). Shared by app.html, index.html and the saver.
// Kept next to the weight as morningAt and nightAt, "2026-12-28 08:31", Denver time.
globalThis.foodSleep = {
  // The time a weight was logged, or null when it was typed in later: a morning weight counts from 3 AM to 2 PM that day, a night weight from 2 PM to 5 AM the next morning.
  at: (day, which) => { const s = day && day.weight && day.weight[which + "At"], m = /^(\d{4}-\d\d-\d\d) (\d\d):(\d\d)$/.exec(String(s || "")); if (!m || day.weight[which] == null) return null;
    const min = Math.round((Date.parse(m[1]) - Date.parse(day.date)) / 60000) + m[2] * 60 + +m[3]; return (which === "morning" ? min >= 180 && min < 840 : min >= 840 && min < 1740) ? min : null; },
  // "8:31 AM"
  clock: min => { const h = Math.floor(min / 60) % 24; return (h % 12 || 12) + ":" + String(min % 60).padStart(2, "0") + (h < 12 ? " AM" : " PM"); },
  // Minutes after midnight of the day an entry is on; before 4 AM is the end of a late night. Times that aren't exact ("~3:00 PM") are left out.
  ate: day => (day.entries || []).filter(e => e && !e.note).map(e => { const m = /^(\d{1,2}):(\d\d) ([AP])M$/.exec(String(e.t || "")); if (!m) return null; const v = (m[1] % 12 + (m[3] === "P" ? 12 : 0)) * 60 + +m[2]; return v < 240 ? v + 1440 : v; }).filter(v => v != null),
  // Minutes slept before this day: from the night weight of the day before to this morning's weight. Food logged after that night weight, or before this morning's, means awake.
  slept: (log, day) => { const up = foodSleep.at(day, "morning"); if (up == null) return null;
    const before = new Date(Date.parse(day.date) - 86400000).toISOString().slice(0, 10), eve = log.find(d => d && d.date === before), down = foodSleep.at(eve, "night"); if (down == null) return null;
    const min = Math.min(up, ...foodSleep.ate(day)) + 1440 - Math.max(down, ...foodSleep.ate(eve)); return min >= 60 ? min : null; },
  // "7 hrs 2 min"
  text: min => { const h = Math.floor(min / 60), m = min % 60; return h + (h === 1 ? " hr" : " hrs") + (m ? " " + m + " min" : ""); }
};
