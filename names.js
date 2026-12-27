// The three people who sign in (Wade, Dec 27: "keep only the three logins"), and whose messages show in which chat. Shared by app.html, index.html and the saver.
globalThis.foodName = {
  // Only Wade adds a name here. Everyone can be written to by the other two.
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
  // Whether a message is in the chat of this diary (Wade, Dec 27). Wade's chat has all that Wade sent or got, Fabi's all that Fabi did, and it is the same for whichever
  // of the two opens it. Tim's has only what is between him and that person. Messages to Everyone are in every one.
  shows: (me, diary, from, to) => { const all = [from, ...to], owner = diary === "fabi" ? "Fabi" : "Wade"; return !to.length || (all.includes(owner) && (me !== "Tim" || all.includes("Tim"))); },
  // The heading over a chat, or "" over your own.
  title: (me, diary) => { const owner = diary === "fabi" ? "Fabi" : "Wade"; return me === "Tim" ? "You and " + owner : me === owner ? "" : owner + "’s chat"; },
  // Only for pages still open from before Dec 27, which ask for a name and use these.
  max: 24, wrong: () => "", timToWade: () => false
};
