// The three people who sign in (Wade, Dec 27: "keep only the three logins"), and whose messages show in which chat. Shared by app.html, index.html and the saver.
globalThis.foodName = {
  // Only Wade adds a name here. A message goes to the other two.
  list: ["Wade", "Fabi", "Tim"],
  to: me => foodName.list.filter(n => n !== me),
  // Who is signed in on this device; get reads its storage. The password says it. A phone that used Wade's password with Fabi's name, from when a name was typed, stays Fabi.
  me: get => !get("foodAddPass") ? "Tim" : get("foodAddUser") === "fabi" || get("foodName") === "Fabi" ? "Fabi" : "Wade",
  // Messages are signed the same way here whatever was typed: "Timothy ..." is Tim, "wade alex ..." is Wade. Anyone else keeps the name they typed.
  clean: v => { const n = String(v || "").replace(/\s+/g, " ").trim(), k = /^(wade|tim|timothy|fabi|fabiana|fabiola)(?![\p{L}\p{N}'’])/iu.exec(n); return k ? {w: "Wade", t: "Tim", f: "Fabi"}[k[1][0].toLowerCase()] : n; },
  // A public message is signed "Tim to Everyone"; older ones "Tim to Wade", or only "Tim" for the owner of the diary it is in.
  // Wade's old ones, signed only "Wade" in Wade's own diary, were all to Tim (Wade, Dec 27). to: empty means Everyone.
  parts: (diary, author) => { const m = /^(.+?) to (.+)$/i.exec(String(author || "").trim()), from = foodName.clean(m ? m[1] : author) || "Visitor", owner = diary === "fabi" ? "Fabi" : "Wade";
    const to = m ? m[2].split(" & ").map(foodName.clean) : from !== owner ? [owner] : from === "Wade" ? ["Tim"] : []; return {from, to: to.some(n => /^everyone$/i.test(n)) ? [] : to}; },
  // Old public messages sent without a full name, by their number in HTML Comment Box, and who wrote them (Wade, Dec 26 and 27).
  signed: {"17360638": "Tim", "17361126": "Tim", "17362598": "Wade"},
  // One chat for all three (Wade, Dec 28: "no direct message complication"), whichever diary is open. Only the direct messages from before stay between
  // the people they were for: Tim never sees those between Wade and Fabi, or from others with no login.
  shows: (me, diary, from, to) => !to.length || me !== "Tim" || [from, ...to].includes("Tim"),
  // Only for pages still open from before.
  title: () => "", max: 24, wrong: () => "", timToWade: () => false
};
