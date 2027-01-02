// Keeps a page that stays open up to date (Wade, Dec 30: his new lowest weight went away again). Shared by app.html and index.html.
// The diaries are read when a page opens. Phones keep the app open for days, and a save only stays on screen by itself for 20 minutes,
// so after that the old copy came back. Now both diaries are read again when the page is looked at again, and every 5 minutes while it is open.
globalThis.foodFresh = {
  // The app's own page, when a newer one is out (Wade, Jan 1: an app left open kept a button the saver no longer knew). Looks when the app comes back to the front, and loads again only when idle() says nothing is open or half typed; at most once in 10 minutes, as GitHub can hand out the old page that long. The address bar shows the folder on a phone, so app.html is named here.
  renew: idle => {
    const mine = [...document.scripts].filter(s => !s.src).map(s => s.textContent).sort((a, b) => b.length - a.length)[0]; let last = 0;
    const look = async () => { if (document.hidden || Date.now() - last < 60000 || Date.now() - Number(sessionStorage.getItem("foodRenew")) < 600000) return; last = Date.now();
      try { const r = await fetch("app.html", {cache: "no-cache"}), html = r.ok ? await r.text() : ""; if (!/<\/html>\s*$/.test(html) || html.includes(mine) || document.hidden || !idle()) return; sessionStorage.setItem("foodRenew", Date.now()); location.replace("app.html" + location.search); } catch (e) {} };
    document.addEventListener("visibilitychange", look); window.addEventListener("pageshow", e => { if (e.persisted) look(); });
  },
  // changed() is called only when a diary, or the day, is different from what was last shown.
  watch: changed => {
    const FILES = ["data.js", "fabi.js"], day = () => new Date().toLocaleDateString("en-CA", {timeZone: "America/Denver"}), now = () => JSON.stringify([day(), window.FOOD_LOG, window.FOOD_LOG_FABI]);
    let was = now(), last = Date.now(), busy = false;
    // One that can't be reached leaves the copy already here.
    const read = f => new Promise(done => { const s = document.createElement("script"); s.src = f + "?v=" + Date.now(); s.onload = s.onerror = () => { s.remove(); done(); }; document.head.append(s); });
    const again = async () => { if (busy || document.hidden) return; busy = true; last = Date.now();
      try { await Promise.all(FILES.map(read)); const is = now(); if (is !== was) { was = is; changed(); } } finally { busy = false; } };
    const back = () => { if (Date.now() - last > 30000) again(); };
    document.addEventListener("visibilitychange", back); window.addEventListener("pageshow", back); window.addEventListener("online", back);
    setInterval(again, 5 * 60000); }
};
