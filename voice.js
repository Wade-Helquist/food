"use strict";
// Talk to add (Wade, Dec 31): hold the Add button, or tap "Talk to add" on its screen, and everything there can be done by talking. A tap on Add still opens the old screen.
// The phone listens (SpeechRecognition) and reads aloud (speechSynthesis); what was heard goes to Claude through the saver (worker/src/voice.js), which answers what to say next and the entry so far.
// What is read back before saving is made here from the entry itself, and only a yes to exactly that entry saves it. Everything said is also written on the screen, and can be tapped or typed instead.
// Loaded after the app's own script and uses its functions; without this file the app works as before.
if (!PANE) (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, TTS = window.speechSynthesis;
  const EMPTY = () => ({kind: "none", date: null, time: null, items: [], pounds: null, which: null, label: null, minutes: null});
  // These can be undone on the Exercise screen, or only look something up, so they are done as soon as they are asked for.
  const NOW = ["exercise_start", "exercise_stop", "exercise_label", "exercise_picture", "exercise_find"];
  const YES = /^(yes|yep|yeah|yup|sure|ok|okay|correct|right|perfect|save|save it|yes save it|yes please|yes it is|that's right|yes that's right|that is right|looks good|sounds good|go ahead)$/, NO = /^(no|nope|no thanks|no thank you|nothing|nothing else|that's all|that's it|that is all|i'm done|im done|all done|done|goodbye|bye)$/;
  const TAKE = /\b(take|ready|now|go|yes|ok|okay|click|snap|shoot|cheese|picture|photo)\b/, NOTYET = /\b(no|not|don't|wait|stop|cancel|never|without|close)\b/;
  const plainWords = t => t.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
  let V = null; // the talk going on, or null

  // ---------- speaking and listening ----------
  const alive = (v, run) => V === v && v.run === run;
  // Stops whatever is being said or heard. Anything still to come from it is then ignored, since the run has moved on.
  function quiet(v) { v.run++; v.timers.forEach(clearTimeout); v.timers = []; v.finish = null;
    const r = v.rec; v.rec = null; if (r) { r.onstart = r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch (e) {} }
    if (TTS && (TTS.speaking || TTS.pending)) TTS.cancel(); }
  const later = (v, ms, fn) => { const run = v.run, t = setTimeout(() => { if (alive(v, run)) fn(); }, ms); v.timers.push(t); return t; };
  const voiceOf = () => { const all = TTS.getVoices().filter(x => /^en[-_]US/i.test(x.lang)); return all.find(x => x.default) || all.find(x => x.localService) || all[0] || null; };
  const MODES = {talk: ["Talking…", "Tap to answer now"], hear: ["Listening…", "Tap when you have finished"], think: ["One moment…", ""], tap: ["Tap to talk", ""], type: ["Type your answer below", ""], start: ["Tap to start", ""]};
  function mode(v, m) { v.mode = m; v.mic.className = "vmic " + m; v.mic.disabled = m === "think"; v.mic.hidden = m === "type"; v.state.textContent = MODES[m][0]; v.hint.textContent = MODES[m][1]; v.mic.setAttribute("aria-label", MODES[m][0] + (MODES[m][1] ? " " + MODES[m][1] : "")); }
  // Says it aloud, then goes on. Phones only let a page speak after a touch: when the first words never start, the big button asks for one tap and they are said again.
  function speak(v, text, next) { quiet(v); v.says.textContent = text; v.ask = text; mode(v, "talk"); const run = v.run; let over = false;
    const fin = () => { if (over || !alive(v, run)) return; over = true; next(); };
    if (!TTS || v.mute) { later(v, 600, fin); return; }
    const u = v.u = new SpeechSynthesisUtterance(text), vo = voiceOf(); u.lang = "en-US"; if (vo) u.voice = vo; u.rate = .95; let began = false;
    const stuck = () => { if (over || !alive(v, run)) return; if (v.spoke || v.asked1) { v.mute = !v.spoke; fin(); return; } over = true; v.asked1 = true; quiet(v); mode(v, "start"); v.again = () => speak(v, text, next); };
    u.onstart = () => { began = v.spoke = true; }; u.onend = fin; u.onerror = () => began ? fin() : stuck();
    TTS.speak(u); later(v, 3000, () => { if (!began) stuck(); }); later(v, 5000 + text.length * 110, fin); }
  // Listens for one answer. A new recognizer each time, and never while speaking: on iPhones one that was open while the phone talked hears nothing afterwards.
  function listen(v) { quiet(v); if (!SR || v.deaf) { mode(v, "type"); return; } const r = v.rec = new SR(); let text = "", over = false, wait = 0;
    r.lang = "en-US"; r.continuous = false; r.interimResults = true; v.you.textContent = "";
    const end = bad => { if (over || V !== v || v.rec !== r) return; over = true; quiet(v); if (text.trim()) heard(v, text.trim()); else if (bad) { v.deaf = true; speak(v, bad, () => mode(v, "type")); } else nothing(v); };
    const until = ms => { clearTimeout(wait); wait = later(v, ms, () => end()); };
    v.finish = () => end();
    r.onstart = () => { mode(v, "hear"); until(12000); };
    // Some Android phones repeat the earlier words in each new result, so those replace what was there instead of adding to it.
    r.onresult = e => { let t = ""; for (const x of e.results) { const s = x[0].transcript.trim(); t = !t || s.toLowerCase().startsWith(t.toLowerCase()) ? s : t + " " + s; } text = t; v.you.textContent = t; until(e.results[e.results.length - 1].isFinal ? 500 : 2500); };
    r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") end("I can't hear you, because the microphone is turned off for this app. You can type your answer, or allow the microphone in the phone's settings."); else end(); };
    r.onend = () => end();
    mode(v, "hear"); v.state.textContent = "Getting ready to listen…";
    // Not started after a while: the phone may be showing its microphone question, or want a tap. One that starts late still works.
    later(v, 5000, () => { if (v.state.textContent.startsWith("Getting")) mode(v, "tap"); });
    try { r.start(); } catch (e) { quiet(v); mode(v, "tap"); } }
  function nothing(v) { v.silent++; if (v.silent === 1) speak(v, "I didn't hear anything. " + v.prompt, () => listen(v)); else speak(v, "I'll wait here. Tap the big button when you want to talk, or type your answer.", () => mode(v, "tap")); }
  // A question, and then its answer. The prompt is what is asked again after a silence.
  const ask = (v, text, prompt) => { v.prompt = prompt || text; v.turns.push({me: false, text}); speak(v, text, () => listen(v)); };

  // ---------- the entry, in words ----------
  const say1 = n => String(Math.round(n * 100) / 100), today = () => todayIso();
  const dayWord = iso => !iso || iso === today() ? "today" : iso === isoAdd(today(), -1) ? "yesterday" : new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", {weekday: "long", month: "long", day: "numeric", timeZone: "UTC"});
  const exTime = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return [h ? h + (h === 1 ? " hour" : " hours") : "", r ? r + (r === 1 ? " minute" : " minutes") : ""].filter(Boolean).join(" and ") || "less than a minute"; };
  const itemText = x => x.name + (x.quantity ? ", " + say1(x.quantity) + (x.unit === "oz" ? " ounces" : "") : "");
  // The food lines (Wade, Jan 1: "also in ai add", "Same type of one at a time on ai add"): what Claude or the name says, or what was saved for the same food before. Two or more are checked one at a time before the entry is read back.
  const foodsIn = x => x.foods && (x.foods.length || x.none) ? x.foods : foodColors.savedFor(x.name) || foodColors.of(x.name).foods;
  const lineWord = f => f.k === "later" ? f.name + ", color later" : f.name + ", " + f.k, lineKey = (x, f) => [x.name, f.name, f.k].join("|").toLowerCase();
  const allLines = d => d.kind === "food" ? d.items.flatMap(x => foodsIn(x).map(f => ({x, f}))) : [], toCheck = v => { const all = allLines(v.draft); return all.length > 1 ? all.filter(({x, f}) => !v.okd.has(lineKey(x, f))) : []; };
  const colorLine = d => { const fs = allLines(d); return fs.length === 1 ? ["Color: " + lineWord(fs[0].f)] : fs.length ? [fs.length + " foods with their colors"] : []; };
  const hadWeight = d => { const day = logOf(view).find(x => x.date === (d.date || today())); return day && day.weight ? num(day.weight[d.which]) : null; };
  function lines(v) { const d = v.draft, when = dayWord(d.date) + (d.time ? " at " + unclock(d.time) : "");
    if (d.kind === "food") return [...d.items.map(itemText), ...(v.pic ? ["With the picture"] : []), ...colorLine(d), d.time || d.date ? when[0].toUpperCase() + when.slice(1) : "Just now"];
    if (d.kind === "weight") { const was = hadWeight(d); return [d.pounds.toFixed(1) + " pounds", (d.which === "night" ? "Night" : "Morning") + " weight, " + dayWord(d.date), ...(was != null ? ["Instead of " + was.toFixed(1)] : [])]; }
    if (d.kind === "exercise_log") return [d.label || "Exercise", exTime(d.minutes), when[0].toUpperCase() + when.slice(1) + " to " + unclock(exEnd(unclock(d.time), d.minutes * 60))];
    if (d.kind === "exercise_throw_away") return ["Throw away the exercise that is running, without saving it"];
    if (d.kind === "sign_out") return ["Sign out of this phone. You will need the password to get back in"];
    return []; }
  // What still can't be saved, in words to say, or "" when it is ready. The saver checks it again.
  function missing(v) { const d = v.draft, t = timerOf(view), late = d.time && (d.date || today()) === today() && d.time > clock(nowT());
    if (d.date && (d.date > today() || d.date < "2026-10-01")) return "I can't save that day. Which day was it?";
    if (d.kind === "none") return "What would you like to add?";
    if (d.kind === "food") { if (!d.items.length) return "What did you have?"; if (d.items.some(x => x.unit === "oz" && !x.quantity)) return "About how many ounces was it?"; if (d.items.some(x => x.quantity >= 1000)) return "That amount sounds too big. How much was it?";
      return late ? "That time hasn't come yet today. What time was it?" : d.date && d.date !== today() && !d.time ? "What time was it?" : ""; }
    if (d.kind === "weight") { if (!d.pounds || d.pounds < 80 || d.pounds > 600) return "What does the scale say, in pounds?"; if (!d.which) return "Is that your morning weight or your night weight?";
      // An earlier day's weight is never replaced by mistake, the same as on the Add screen.
      return d.date && d.date !== today() && hadWeight(d) != null ? "That day already has " + hadWeight(d).toFixed(1) + " pounds. You can change it with Edit in the Journal. What else would you like to add?" : ""; }
    if (d.kind === "exercise_log") { if (!d.time) return "What time did you start?"; if (!d.minutes || d.minutes > 1440) return "How long was it?"; const end = dayMs(d.date || today(), d.time) + d.minutes * 60000;
      return late || end > dayMs(today(), clock(nowT())) + 60000 ? "That would end later than now. What time did you start, and how long was it?" : ""; }
    if (d.kind === "exercise_start") return t ? "An exercise is already running. Say stop when you are done. What else would you like to add?" : late ? "That time hasn't come yet. What time did you start?" : "";
    if (d.kind === "exercise_stop" || d.kind === "exercise_throw_away") return t ? "" : "No exercise is running right now. What would you like to add?";
    if (d.kind === "exercise_label" || d.kind === "exercise_picture") return !t && !exMine(view) ? "There is no exercise running. What would you like to add?" : d.kind === "exercise_label" && !d.label ? "What kind of exercise is it?" : "";
    if (d.kind === "exercise_find") return view === "wade" && me === "wade" && !t ? "" : "I can't look that up here. What time did you start, and how long was it?";
    return ""; }
  // Foods in another order are still the same entry.
  const keyOf = v => JSON.stringify([{...v.draft, items: v.draft.items.map(x => ({...x, foods: (x.foods || []).map(f => f.k + f.name).sort()}))}, v.pic && (v.pic.site || v.pic.url)]);
  function paint(v) { const ls1 = missing(v) ? v.draft.kind === "food" ? v.draft.items.map(itemText) : v.draft.kind === "weight" && v.draft.pounds ? [v.draft.pounds + " pounds"] : [] : lines(v), ready = v.stage === "confirm";
    v.card.replaceChildren(); v.lines.replaceChildren(); v.card.hidden = !ls1.length && !v.pic; if (v.pic) { const im = el("img"); im.src = v.pic.url; im.alt = "The picture"; v.card.append(im); } const box = el("div"); ls1.forEach((t, i) => box.append(el("p", i ? "" : "vmain", t))); v.card.append(box);
    // The same lines as on the Add screen, to change by touch as well.
    if (v.draft.kind === "food" && (ready || v.stage === "line")) v.draft.items.forEach(x => { if (!foodsIn(x).length && x.unit === "oz") return; const fl = foodLines(() => x.name, foodsIn(x), y => { x.foods = fl.save().foods; x.none = !x.foods.length; if (y && y.name) v.okd.add(lineKey(x, {name: y.name, k: y.k || "later"})); v.asked = keyOf(v); quiet(v); mode(v, SR && !v.deaf ? "tap" : "type"); }); if (v.draft.items.length > 1) fl.box.prepend(el("p", "vmain", x.name)); v.lines.append(fl.box); });
    if (v.stage === "line") { const t = toCheck(v)[0], n = t ? allLines(v.draft).findIndex(o => o.x === t.x && o.f.name === t.f.name) : -1, now = v.lines.querySelectorAll(".cline")[n]; if (now) { now.classList.add("now"); setTimeout(() => now.scrollIntoView({block: "nearest"})); } }
    v.save.hidden = !ready && v.stage !== "line"; v.save.textContent = v.stage === "line" ? "Yes, that's right" : v.draft.kind === "sign_out" ? "Yes, sign out" : v.draft.kind === "exercise_throw_away" ? "Yes, throw away" : "Yes, save it"; }

  // ---------- the talk ----------
  function facts() { const log = logOf(view).slice().reverse(), t = timerOf(view), m = !t && exMine(view), last = k => { const d = log.find(x => x.weight && num(x.weight[k]) != null); return d ? {date: d.date, pounds: num(d.weight[k])} : null; };
    return {diary_of: NAMES[view], talking_with: sender(), recent_days: log.slice(0, 3).map(d => ({date: d.date, food: (d.entries || []).filter(e => !e.note).map(e => e.t + ": " + (e.items || []).join("; ")).slice(0, 20), exercise: exOf(d).map(({ex}) => ex.t + ": " + ex.name + ", " + lasted(ex.sec))})),
      foods_in_diary: [...new Set(log.flatMap(d => (d.entries || []).filter(e => !e.note).flatMap(e => (e.items || []).map(String))))].slice(0, 80).map(x => x.slice(0, 80)), pictures: [...new Set(sitePics().map(p => p.name).filter(Boolean))].slice(0, 100).map(x => x.slice(0, 80)),
      last_morning_weight: last("morning"), last_night_weight: last("night"), exercise_running: t && !t.end ? {since: startedAt(t).t, label: ls.get("foodExLabel-" + view) || null} : null, exercise_just_stopped: m ? {name: m.ex.name, started: m.ex.t} : null, can_find_walk: view === "wade" && me === "wade", picture_in_draft: !!V.pic}; }
  // Something was said, or typed.
  function heard(v, text) { v.silent = 0; v.you.textContent = text; const p = plainWords(text);
    if (v.cam) { if (TAKE.test(p) && !NOTYET.test(p)) { snap(v); return; } closeCam(v); if (/^(no|cancel|stop|close|never mind)$/.test(p)) { v.turns.push({me: true, text}); ask(v, "Okay, no picture. " + (missing(v) || "Shall I save it without one?")); v.stage = missing(v) ? "" : "confirm"; v.asked = v.stage ? keyOf(v) : ""; paint(v); return; } }
    if (v.stage === "confirm" && YES.test(p)) { v.turns.push({me: true, text}); commit(v); return; }
    if (v.stage === "line" && checked(v, p)) { v.turns.push({me: true, text}); confirm(v); return; }
    if (v.stage === "more" && NO.test(p)) { bye(v, "Okay. Goodbye."); return; }
    think(v, text); }
  // The answer about one food line, when it is a plain one: right, all right, color later, take it out, or another color. Anything else goes to Claude. True when it was understood.
  function checked(v, p) { const todo = toCheck(v), now = todo[0]; if (!now) return YES.test(p); const {x, f} = now, set = fs => { x.foods = fs; x.none = !fs.length; };
    if (/^((yes|yep|yeah|okay|ok) )?(all good|all right|all of (them|it)|(they're|they are) all (good|right|correct)|all correct|yes to all|everything( is)? (good|right|correct))$/.test(p)) { todo.forEach(o => v.okd.add(lineKey(o.x, o.f))); return true; }
    if (YES.test(p)) { v.okd.add(lineKey(x, f)); return true; }
    if (/^(no )?(add |do |pick )?(the |its )?(colou?r )?later$|^skip( it| that| this)?$/.test(p)) { const g = {name: f.name, k: "later"}; set(foodsIn(x).map(y => y === f || y.name === f.name ? g : y)); v.okd.add(lineKey(x, g)); return true; }
    if (/^(no )?(remove|delete|take out|take|leave out) (it|that|this|that one|this one)( out| off| away)?$|^(remove|delete)$/.test(p)) { set(foodsIn(x).filter(y => y.name !== f.name)); return true; }
    const c = new RegExp("^(no )?((it's|its|it is|it was|make it|that's) )?(" + foodColors.KEYS.join("|") + ")$").exec(p); if (c) { const g = {name: f.name, k: c[4]}; set(foodsIn(x).map(y => y.name === f.name ? g : y)); v.okd.add(lineKey(x, g)); return true; }
    return false; }
  async function think(v, text) { quiet(v); mode(v, "think"); const run = v.run; v.turns.push({me: true, text});
    later(v, 5000, () => { if (TTS && !v.mute) TTS.speak(v.u = new SpeechSynthesisUtterance("One moment.")); });
    let a; try { a = await askSaver({kind: "voice", text, turns: v.turns.slice(0, -1).slice(-20), draft: v.draft, facts: {...facts(), ...(v.stage === "line" && toCheck(v).length ? {checking_food_line: toCheck(v)[0].f.name} : {})}}); }
    catch (e) { if (!alive(v, run)) return; v.turns.pop(); v.fails++; const why = e instanceof TypeError ? "I can't reach the diary. Check your internet connection." : e.message; speak(v, v.fails > 1 || /key|credit/i.test(why) ? why + " You can still add it with the buttons: close this, then tap Add." : why + " Please say that again.", () => v.fails > 1 || /key|credit/i.test(why) ? mode(v, "tap") : listen(v)); return; }
    if (!alive(v, run)) return; v.fails = 0;
    // A processed food put in by hand stays, though Claude never lists one.
    a.draft.items.forEach(x => { const was = v.draft.items.find(y => y.name === x.name); if (was && was.foods) x.foods = (x.foods || []).concat(was.foods.filter(f => foodColors.made(f.name) && !(x.foods || []).some(y => y.name === f.name))); if (was && was.none && !(x.foods || []).length) x.none = true; });
    if (v.stage === "line" && a.status === "save") { const t = toCheck(v)[0]; if (t) v.okd.add(lineKey(t.x, t.f)); } // agreed, in other words
    v.draft = a.draft; answer(v, a); }
  function answer(v, a) { const d = v.draft;
    if (a.picture === "remove") v.pic = null;
    if (a.picture === "reuse") { const p = sitePics().find(x => plainWords(x.name) === plainWords(a.reuse || "")); if (p) { v.pic = {site: p.id, url: srcOf(p.id), name: p.name}; if (d.kind === "none") d.kind = "food"; if (d.kind === "food" && !d.items.length) d.items = [{name: splitItem(p.name).name, quantity: null, unit: "count", foods: foodColors.savedFor(p.name) || []}]; } else { v.stage = ""; paint(v); ask(v, "I couldn't find that picture in the diary. Which food is it?"); return; } }
    if (a.status === "done") { bye(v, a.say || "Okay. Goodbye."); return; }
    if (a.picture === "camera" || a.picture === "phone") { if (d.kind === "none") d.kind = "food"; v.stage = ""; paint(v); if (a.picture === "camera") openCam(v); else pickPhoto(v); return; }
    if (d.kind === "exercise_picture" && !missing(v)) { v.stage = ""; paint(v); openCam(v); return; }
    if (a.status === "ask") { v.stage = ""; paint(v); ask(v, a.say || missing(v) || "What would you like to add?"); return; }
    const gap = missing(v); if (gap) { v.stage = ""; paint(v); ask(v, gap); return; }
    if (NOW.includes(d.kind) || (a.status === "save" && v.stage === "confirm" && v.asked === keyOf(v))) { commit(v); return; }
    confirm(v, a.status === "confirm" && !/sav/i.test(a.say) ? a.say : ""); }
  // Reads back the entry itself, then waits for a yes.
  function confirm(v, lead) { const d = v.draft, todo = toCheck(v); v.extra();
    if (todo.length) { const all = allLines(d).length, first = todo.length === all && v.stage !== "line"; v.stage = "line"; v.asked = ""; paint(v); v.extra("Add color later", () => { if (v.mode !== "think") { quiet(v); heard(v, "add color later"); } });
      const q = (lineWord(todo[0].f) + ". Is that right?").replace(/^./, c => c.toUpperCase()); ask(v, (first ? "I have " + all + " foods. I'll check them one at a time, or say, all good. " : "") + q, q); return; }
    v.stage = "confirm"; v.asked = keyOf(v); paint(v); const what = lines(v).join(". ") + ". ", own = d.kind === "sign_out" || d.kind === "exercise_throw_away", q = own ? "Are you sure?" : d.kind === "food" && !v.pic ? "Shall I save it? You can also say, take a picture." : "Shall I save it?";
    ask(v, (lead && lead.length < 40 && !lead.includes("?") ? lead + " " : "") + what + q, own ? q : "Say yes to save it, or tell me what to change."); }
  // Saves with the same calls as the buttons.
  async function commit(v) { const d = v.draft, who = view; quiet(v); mode(v, "think"); v.says.textContent = "Saving…"; v.save.hidden = true; const run = v.run, err = {}; let ok = false; const yes = () => { ok = true; }, when = {...(d.date || d.time ? {date: d.date || today()} : {}), ...(d.time ? {time: d.time} : {})}, next = (text, more) => { v.draft = EMPTY(); v.okd.clear(); v.pic = null; v.stage = "more"; v.asked = ""; paint(v); ask(v, text + " " + (more || "Would you like to add anything else?"), more || "Would you like to add anything else?"); };
    if (d.kind === "sign_out") { stop(v); signOut(); closeSheet(); draw(); toast("Signed out."); return; }
    if (d.kind === "exercise_throw_away") { exPicsDrop(who); ls.del("foodExLabel-" + who); delete exSent[who]; delete exWait[who]; exErr[who] = ""; exClear(who); draw(true); next("It's thrown away."); return; }
    if (d.kind === "exercise_start") { let start = Date.now(); if (d.time) start -= Math.max(0, dayMs(today(), clock(nowT())) - dayMs(d.date || today(), d.time)); if (d.label) ls.set("foodExLabel-" + who, d.label); delete exLast[who]; timerSet(who, {start}); draw(true); exSync(who);
      next("Your exercise has started" + (d.time ? " at " + unclock(d.time) : "") + ". You can close the app. When you finish, hold Add and say stop."); return; }
    if (d.kind === "exercise_find") { let j; try { j = await askSaver({kind: "steps-find"}); } catch (e) {} if (!alive(v, run)) return; const w = j && j.walk, now = Math.floor(Date.now() / 60000) * 60000;
      if (!w) { v.draft = {...EMPTY(), kind: "exercise_log", label: d.label}; v.stage = ""; paint(v); ask(v, "I couldn't find a walk in your steps from the last 6 hours. What time did you start, and how long was it?"); return; }
      const z = now - w.end <= 15 * 60000 ? now : w.end, a = startedAt({start: w.start}); v.draft = {...EMPTY(), kind: "exercise_log", label: d.label || "Walk", date: a.date === today() ? null : a.date, time: clock(a.t), minutes: Math.max(1, Math.round((z - w.start) / 60000))}; confirm(v, "I found a walk."); return; }
    try {
      if (d.kind === "exercise_stop") { const t = timerOf(who); if (d.label) ls.set("foodExLabel-" + who, d.label); const named = !!ls.get("foodExLabel-" + who); if (!t.end) timerSet(who, {start: t.start, end: Date.now()}); await exSave(who); if (!alive(v, run)) return; const m = exMine(who);
        if (!m) throw new Error(exErr[who] || "It isn't saved yet."); next("Stopped and saved. That was " + exTime(m.ex.sec / 60) + ".", named ? "" : "What kind of exercise was it?"); return; }
      if (d.kind === "exercise_label" && timerOf(who)) { ls.set("foodExLabel-" + who, d.label); draw(true); next("I'll call it " + d.label + "."); return; }
      if (d.kind === "exercise_label") await exChange({name: d.label}, {auto: true}, err, yes);
      else if (d.kind === "weight") await save({kind: "weight", who, weight: String(d.pounds), which: d.which, ...(d.date ? {date: d.date} : {})}, {auto: true}, err, null, yes);
      else if (d.kind === "exercise_log") await save({kind: "exercise", who, name: d.label || "Exercise", sec: Math.round(d.minutes * 60), steps: "", date: d.date || today(), time: d.time}, {auto: true}, err, null, yes);
      else { let p = null; if (v.pic) try { p = v.pic.site ? {site: v.pic.site} : {new: await v.pic.jpg}; } catch (e) { v.pic = null; throw new Error("I couldn't read that picture."); } if (!alive(v, run)) return;
        const url = [v.pic && v.pic.file ? v.pic.url : null], amount = x => x.quantity ? say1(x.quantity) : "";
        // One food goes as on the Add screen. Several with one picture go as a meal that shares it.
        await save({kind: "food", who, ...(p && d.items.length > 1 ? {text: d.items.map(x => x.name + (x.quantity ? ", " + amount(x) + (x.unit === "oz" ? " oz" : "") : "")).join("\n"), pics: [p]} : {rows: d.items.map(x => ({text: x.name, qty: amount(x), unit: x.unit === "oz" ? "oz" : "", note: "", pic: p}))}), foods: d.items.map(x => ({name: x.name, foods: foodsIn(x)})).filter(x => x.foods.length), ...when}, {auto: true}, err, url, yes); }
      if (!ok) throw new Error(String(err.textContent || "It isn't saved.").replace(/^⚠️ ?/, ""));
    } catch (e) { if (!alive(v, run)) return; v.stage = "confirm"; v.asked = keyOf(v); paint(v); ask(v, e.message + " Shall I try again?"); return; }
    if (alive(v, run)) next("It's saved."); }
  const bye = (v, text) => { v.stage = ""; speak(v, text, () => { stop(v); closeSheet(); }); };

  // ---------- pictures ----------
  // The camera opens inside the talk, so a picture can be taken by saying so. When the phone won't allow that, one button opens its own camera.
  async function openCam(v) { quiet(v); mode(v, "think"); const run = v.run; let s = null; try { s = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: "environment"}, width: {ideal: 1600}, height: {ideal: 1200}}}); } catch (e) {}
    if (!alive(v, run)) { if (s) s.getTracks().forEach(t => t.stop()); return; }
    if (!s) { onPic = p => gotPic(v, p); v.extra("Open the camera", () => { quiet(v); mode(v, "tap"); $("cam").click(); }); speak(v, "Tap the button that says, open the camera.", () => mode(v, "tap")); return; }
    const vid = el("video"); vid.playsInline = vid.muted = vid.autoplay = true; vid.srcObject = s; vid.setAttribute("aria-label", "What the camera sees"); v.cam = {s, vid}; v.view.replaceChildren(vid); v.view.hidden = false; v.card.hidden = true; vid.play().catch(() => {});
    v.extra("Take the picture", () => snap(v)); ask(v, v.draft.kind === "exercise_picture" ? "The camera is on. Say, take it, when you're ready." : "Point the phone at the food. Say, take it, when you're ready.", "Say, take it, when you're ready."); }
  function closeCam(v) { if (v.cam) v.cam.s.getTracks().forEach(t => t.stop()); v.cam = null; v.view.replaceChildren(); v.view.hidden = true; v.extra(); paint(v); }
  async function snap(v) { if (!v.cam) return; quiet(v); const run = v.run, {vid} = v.cam, c = document.createElement("canvas"); c.width = vid.videoWidth; c.height = vid.videoHeight; if (!c.width) { ask(v, "The camera isn't ready yet. Say, take it, again in a moment."); return; }
    mode(v, "think"); c.getContext("2d").drawImage(vid, 0, 0); const f = await new Promise(r => c.toBlob(r, "image/jpeg", .92)); if (!alive(v, run)) return; closeCam(v); gotPic(v, {file: f, url: URL.createObjectURL(f), taken: Promise.resolve(null), cam: true}); }
  // A phone never lets a page look through its pictures by itself: the person has to pick one.
  function pickPhoto(v) { onPic = p => gotPic(v, p); v.extra("Open my pictures", () => { quiet(v); mode(v, "tap"); $("gal").click(); }); speak(v, "Tap the button that says, open my pictures. Then tap the one you want.", () => mode(v, "tap")); }
  async function gotPic(v, p) { if (V !== v) return; v.extra();
    // The exercise's own picture screen takes it from here: it adds the time and the address and saves by itself.
    if (v.draft.kind === "exercise_picture") { const saved = !timerOf(view); stop(v); exPic(saved); onPic(p); return; }
    quiet(v); mode(v, "think"); const run = v.run, d = v.draft; d.kind = "food"; p.jpg = shrink(p.file); p.jpg.catch(() => {}); v.pic = p; v.stage = ""; v.says.textContent = "Looking at the picture…"; paint(v);
    const w = await p.taken; if (!alive(v, run)) return; if (w && !d.date && !d.time) { d.date = w.date === today() ? null : w.date; d.time = w.time; }
    const dish = d.items.length === 1 && d.items[0].unit !== "oz" && !foodsIn(d.items[0]).length ? d.items[0] : null; // named, but not what is in it: only the colors come from the picture
    if (!d.items.length || dish) { let j; try { j = await askSaver({kind: "food-name", pic: await p.jpg, used: [...new Set(sitePics().map(x => splitItem(x.name).name).filter(Boolean))].slice(0, 60)}); } catch (e) {}
      if (!alive(v, run)) return; if (dish) { if (j) dish.foods = j.foods || []; } else if (!j) { paint(v); ask(v, "I have the picture, but I can't tell what it is. What did you have?"); return; } else d.items = [{name: j.name, quantity: j.qty || null, unit: "count", foods: j.foods || []}]; }
    const gap = missing(v); if (gap) { paint(v); ask(v, gap); } else confirm(v, "Got it."); }

  // ---------- the screen ----------
  function stop(v) { if (V !== v) return; quiet(v); if (v.cam) v.cam.s.getTracks().forEach(t => t.stop()); v.cam = null; if (v.lock) v.lock.release().catch(() => {}); V = null; }
  // talkNow: false while the finger is still down, since the phone only lets a page speak once it is lifted.
  function open(talkNow) { if (gated() || tim() || !ls.get("foodAddPass") || !canSave()) { recordMenu(); return null; } if (V) stop(V); at = null;
    const v = V = {run: 0, timers: [], turns: [], draft: EMPTY(), pic: null, stage: "", asked: "", silent: 0, fails: 0, prompt: "", okd: new Set()};
    openSheet("Talk to add for " + NAMES[view], s => { const box = el("div", "voice"), foot = el("form", "vtype"), inp = el("input"), send = el("button", "vsend", "Send");
      v.says = el("p", "vsays"); v.you = el("p", "vyou"); v.card = el("div", "vcard"); v.view = el("div", "vview"); v.lines = el("div", "vlines"); v.save = el("button", "vyes", "Yes, save it"); v.more = el("button", "vextra"); v.mic = el("button", "vmic"); v.state = el("p", "vstate"); v.hint = el("p", "vhint"); v.mic.append(ic("mic")); v.save.type = v.mic.type = v.more.type = "button"; v.card.hidden = v.view.hidden = v.save.hidden = v.more.hidden = true;
      v.extra = (text, fn) => { v.more.hidden = !text; v.more.textContent = text || ""; v.more.onclick = fn || null; };
      v.save.onclick = () => { if (v.mode === "think") return; if (v.stage === "confirm") commit(v); else if (v.stage === "line") { quiet(v); heard(v, "yes"); } };
      v.mic.onclick = () => { if (v.mode === "start") { const f = v.again; v.again = null; f(); } else if (v.mode === "hear" && v.finish && v.you.textContent) v.finish(); else if (v.mode !== "think") { v.silent = 0; listen(v); } };
      // Typing works the same as talking. The phone's own voice then answers, and it goes on listening when it can.
      Object.entries({type: "text", maxlength: "300", placeholder: "Or type here", "aria-label": "Type instead of talking", autocomplete: "off", enterkeyhint: "send"}).forEach(([k, x]) => inp.setAttribute(k, x)); inp.onfocus = () => { if (v.mode !== "think") { quiet(v); mode(v, SR && !v.deaf ? "tap" : "type"); } };
      foot.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t || v.mode === "think") return; inp.value = ""; inp.blur(); quiet(v); heard(v, t); }; send.type = "submit"; foot.append(inp, send);
      const mid = el("div", "vmid"); mid.append(v.says, v.view, v.card, v.lines, v.you); box.append(mid, v.save, v.more, v.mic, v.state, v.hint, foot); s.append(box); }, true);
    sheet.querySelector(".cancel").textContent = "Close";
    mode(v, "start"); if (navigator.wakeLock) navigator.wakeLock.request("screen").then(l => { if (V === v) v.lock = l; else l.release(); }, () => {});
    const t = timerOf(view), hi = "Hi " + sender() + ". " + (t && !t.end ? "Your exercise is still going. Say stop to finish it, or tell me what to add." : "What would you like to add? You can say food, a drink, your weight, or exercise.");
    v.says.textContent = hi; v.again = () => { v.prompt = "You can say food, a drink, your weight, or exercise."; speak(v, hi, () => listen(v)); }; if (talkNow) { const f = v.again; v.again = null; f(); } return v; }
  sheet.addEventListener("close", () => { if (V && !sheet.open) stop(V); });
  // Another screen took its place, or the app went to the back: nothing keeps talking or listening.
  document.addEventListener("visibilitychange", () => { if (document.hidden && V && V.mode !== "think") { const v = V; if (v.cam) closeCam(v); quiet(v); mode(v, SR && !v.deaf ? "tap" : "type"); } });

  // ---------- hold Add ----------
  const rec = $("rec"); let hold = 0, from = null, held = null, long = false, skip = 0;
  const lift = () => { clearTimeout(hold); hold = 0; rec.classList.remove("held"); if (long) { long = false; skip = Date.now(); } if (held) { const v = held; held = null; if (V === v && v.mode === "start" && v.again) { const f = v.again; v.again = null; f(); } } };
  rec.addEventListener("pointerdown", e => { if (e.button) return; from = [e.clientX, e.clientY]; clearTimeout(hold); rec.classList.add("held"); hold = setTimeout(() => { hold = 0; try { navigator.vibrate && navigator.vibrate(40); } catch (x) {} long = true; held = open(false); }, 550); });
  // A shaky finger may move a little.
  window.addEventListener("pointermove", e => { if (hold && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 30) { clearTimeout(hold); hold = 0; rec.classList.remove("held"); } });
  // Touch end is the one that lets an iPhone speak; the other covers a mouse and a pen.
  window.addEventListener("touchend", lift); window.addEventListener("pointerup", e => { if (e.pointerType !== "touch" || !("ontouchend" in window)) lift(); }); ["pointercancel", "touchcancel"].forEach(n => window.addEventListener(n, () => { clearTimeout(hold); hold = 0; held = null; long = false; rec.classList.remove("held"); }));
  rec.addEventListener("contextmenu", e => e.preventDefault());
  // The click that some phones still send after a hold is not a tap on Add, nor on what has just opened under the finger.
  document.addEventListener("click", e => { if (skip && Date.now() - skip < 400 && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } skip = 0; }, true);
  window.foodTalk = () => open(true);
})();
