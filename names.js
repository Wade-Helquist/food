// Names people type with their password (Wade, Dec 27): the name signs their chat messages and shows in "To" for everyone. Shared by app.html, index.html and the saver.
// Tidied so it is safe to send and to read back out of a signature like "Ann to Tim"; the three known people always get their usual name.
globalThis.foodName = {
  max: 24,
  // Who can be picked in "To", before Everyone. Only Wade adds a name here, such as a guest who starts a weight loss journey; nobody is added on their own (Wade, Dec 27).
  list: ["Wade", "Fabi"],
  // The names one person can pick: the list, or only the one whose diary they see (sees: "wade", "fabi" or "both"), never themselves. Wade and Fabi can also pick Tim; guests can't.
  to: (me, sees) => [...(sees === "wade" ? ["Wade"] : sees === "fabi" ? ["Fabi"] : foodName.list), ...(/^(wade|fabi)$/i.test(me) ? ["Tim"] : [])].filter(n => n.toLowerCase() !== me.toLowerCase()),
  clean: v => { const n = String(v || "").replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, " ").replace(/\bto\b/gi, " ").replace(/\s+/g, " ").trim().slice(0, 24).trim();
    const k = /^(wade|tim|timothy|fabi|fabiana|fabiola)(?![\p{L}\p{N}'’])/iu.exec(n); return k ? {w: "Wade", t: "Tim", f: "Fabi"}[k[1][0].toLowerCase()] : n; },
  // Tim's messages to Wade from before there were direct ones show as direct (Wade, Dec 27): in Wade's public thread, signed "Tim" or "Tim to Wade".
  timToWade: (who, author) => { const [from, to = "Wade"] = String(author || "").trim().split(/\s+to\s+/i); return who === "wade" && foodName.clean(from) === "Tim" && foodName.clean(to) === "Wade"; },
  // What is wrong with a name, or "". look: signed in with a look-only password, so not Wade or Fabi, who have their own.
  // A name with Wade in it would also be skipped by the saver's comment alert.
  wrong: (n, look) => (n.match(/\p{L}/gu) || []).length < 2 || /^(guest|visitor|everyone|you)$/i.test(n) ? "Type your name." : look && (/wade/i.test(n) || n === "Fabi") ? "Wade and Fabi have their own passwords. Type your own name." : ""
};
