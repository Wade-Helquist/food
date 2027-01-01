// Shared by app.html, index.html and the saver (worker/src/name.js and log.js), which uses KEYS and clean.
// The colors of the fruit, vegetables and other plants eaten (Wade, Jan 1: Tim said to eat more colorful meals, "I want to track that").
// Only whole foods count: fruits, vegetables, whole grains, legumes "and things like that" (nuts, seeds, mushrooms, fresh herbs), "nothing processed" (Wade, Jan 1). In a mixed dish, its whole-food ingredients count.
// Worked out from the food's name each time the diary is drawn, so older days have them too.
// An entry can also have its foods saved ("foods": [{name, foods: [{name, k}]}], from Get AI name, Talk to add, or corrected by hand on Add). Those win while the
// food keeps that name, so editing the name still corrects it, and Add offers them again for the same name, without asking Claude twice.
// The groups, and the aim of one of each a day, are from the VA's "Eat a Rainbow of Color" and the Institute for Functional Medicine's phytonutrient guide, with brown split from white (Wade, Jan 1: "Make brown official color?").
// These are the food's own colors, not a grade: apps like Noom color a food by its calories for its weight, which the diary doesn't have.
globalThis.foodColors = (() => {
  const LIST = [
    {k: "red", name: "Red", eg: "tomatoes, strawberries, red peppers"},
    {k: "orange", name: "Orange", eg: "carrots, oranges, sweet potato"},
    {k: "yellow", name: "Yellow", eg: "bananas, corn, pineapple"},
    {k: "green", name: "Green", eg: "broccoli, spinach, avocado"},
    {k: "purple", name: "Purple", eg: "blueberries, grapes, red cabbage"},
    {k: "brown", name: "Brown", eg: "brown rice, oats, lentils, nuts"},
    {k: "white", name: "White", eg: "onions, mushrooms, cauliflower, potatoes"}];
  const KEYS = LIST.map(c => c.k);
  // Bonus (Wade, Jan 1: "bonus for one off foods like blueberries, black rice"): deeply colored foods, rich in anthocyanins, worth a star on top of their color.
  const BONUS = /\b(blueberr|blackberr|boysenberr|mulberr|raspberr|cranberr|elderberr|cherr)(y|ies)\b|\bblack ?currants?\b|\ba[cç]a[ií]\b|\bpomegranates?\b|\b(black|forbidden|purple) rice\b|\bblack beans?\b|\b(red|purple) cabbage\b|\bpurple (sweet potato(es)?|potato(es)?|carrots?|cauliflower|corn|yams?)\b|\bube\b/i;
  const bonus = name => BONUS.test(name);
  // Made from plants, but processed (Wade, Jan 1). Taken out of a name before the rest of it is read, and out of a list from Claude.
  const MADE = /\brefried beans?\b|\b(pork (and|&) |baked )beans\b|\b(bean|veggie) burgers?\b|\btof[uo]\b|\bhummus\b|\bpickle[sd]?( \w+)?\b|\b(black |green )?olives\b|\bcoleslaw\b|\bmarinara\b|\bsalsa( verde)?\b|\bgreen salsa\b|\b[\w-]+ (sauce|paste|puree)\b|\bapplesauce\b|\bpotato salad\b|\b(\w+ )?nut butter\b|\b(almond|cashew) butter\b|\bpesto\b|\bnaan\b|\b(white|fried|mexican|spanish) rice\b|\btortillas?\b(?! (stew|soup))|\b(pasta|noodles|crackers)\b/gi;
  const PIZZA = /\bpizza\b|\bdigiorno\b/i; // whatever is on it
  const made = name => name.search(MADE) >= 0 || name.search(NOT) >= 0 || SKIP.test(name) || PIZZA.test(name);
  // Parts of a name that are only a flavor, a sweet, a drink, or a plant that is mostly fried or ground: not counted.
  const SKIP = /\b(juice|cider|soda|coke|cola|coca-cola|lemonade|propel|gatorade|powerade|monster|rockstar|water|tea|coffee|latte|mocha|milk|beer|wine|drink|eggnog|ice cream|yogurt|jam|jelly|spread|syrup|candy|candies|gummy|m&m'?s|reese'?s|cookies?|cakes?|cupcakes?|muffins?|donuts?|doughnuts?|pies?|pudding|gelatin|dessert|chocolate|bread|hash browns?|fries|chips|pakoras?|cereal|ketchup)\b/i;
  const NOT = /\bhash browns?\s*\([^)]*\)|\b(peanut )?m&m'?s|\bhoney bunches of oats\b|\bmango cream\b|\b(corn (tortillas?|flakes?|tostadas?|quesadillas?|chips|dogs?|starch)|onion rings?|orange chicken|(peanut|almond) (butter|sauce)|nut butter|(chicken|tuna|egg|pasta|macaroni|ham|crab|shrimp) salad)\b/gi;
  // First match wins, and what it matched is used up, so "red onion" is not an onion too.
  const FOODS = [
    ["purple", "red onion", /\b(red|purple) onions?\b/], ["purple", "red cabbage", /\b(red|purple) cabbage\b/], ["purple", "purple potato", /\bpurple (sweet )?potato(es)?\b/], ["purple", "black beans", /\bblack beans?\b/], ["purple", "black rice", /\b(black|forbidden|purple) rice\b/], ["purple", "purple carrots", /\bpurple carrots?\b/], ["purple", "purple cauliflower", /\bpurple cauliflower\b/], ["purple", "acai", /\ba[cç]a[ií](?![a-z])/],
    ["red", "red pepper", /\bred (bell )?peppers?\b/], ["orange", "orange pepper", /\borange (bell )?peppers?\b/], ["yellow", "yellow pepper", /\byellow (bell )?peppers?\b/], ["green", "green pepper", /\bgreen (bell )?peppers?\b|\bbell peppers?\b|\bpeppers\b|\bjalape(n|ñ)os?\b|\bpoblanos?\b/],
    ["yellow", "yellow apple", /\b(yellow|golden( delicious)?) apples?\b/], ["green", "green apple", /\bgreen apples?\b|\bgranny smith( apples?)?\b/], ["red", "apple", /\b(red )?apples?\b/],
    ["green", "green grapes", /\b(green|white) grapes?\b/], ["red", "red grapes", /\bred grapes?\b/], ["purple", "grapes", /\bgrapes?\b/],
    ["green", "tomatillo", /\btomatillos?\b/], ["green", "green onion", /\b(green|spring) onions?\b|\bscallions?\b|\bleeks?\b/], ["green", "green beans", /\bgreen beans?\b/],
    ["red", "red beans", /\b(red|kidney) beans?\b/], ["orange", "sweet potato", /\bsweet potato(es)?\b|\byams?\b/], ["yellow", "golden kiwi", /\b(golden?|yellow) kiwis?\b/],
    ["yellow", "yellow squash", /\b(yellow|summer) squash\b/], ["brown", "seeds", /\b(chia|flax|hemp|sesame|sunflower|pumpkin)( ?seeds?)\b|\bchia\b|\bpepitas?\b/], ["orange", "squash", /\bpumpkins?\b|\bsquash\b/],
    ["red", "tomato", /\btomato(es)?\b|\bpico de gallo\b/], ["red", "strawberries", /\bstrawberr(y|ies)\b/], ["red", "raspberries", /\braspberr(y|ies)\b/], ["red", "cherries", /\bcherr(y|ies)\b/], ["red", "cranberries", /\b(cranberr|lingonberr)(y|ies)\b/],
    ["red", "pomegranate", /\bpomegranates?\b/], ["red", "watermelon", /\bwatermelon\b/], ["red", "radish", /\bradish(es)?\b/], ["red", "beets", /\bbeets?\b/], ["red", "grapefruit", /\bgrapefruits?\b/],
    ["orange", "orange", /\bmandarins?( oranges?)?\b|\bclementines?\b|\btangerines?\b|\boranges?\b/], ["orange", "carrots", /\bcarrots?\b/], ["orange", "mango", /\bmango(s|es)?\b/], ["orange", "papaya", /\bpapayas?\b/], ["orange", "cantaloupe", /\bcantaloupe\b/],
    ["orange", "persimmon", /\bpersimmons?\b/], ["orange", "peach", /\bpeach(es)?\b|\bnectarines?\b|\bapricots?\b/],
    ["yellow", "banana", /\bbananas?\b|\bplantains?\b/], ["yellow", "pineapple", /\bpineapple\b/], ["yellow", "corn", /\bcorn\b|\belotes?\b/],
    ["green", "avocado", /\bav[oa]cados?\b|\bguacamole\b/], ["green", "broccoli", /\bbroccoli(ni)?\b/], ["green", "spinach", /\bspinach\b/], ["green", "watercress", /\bwater ?cress\b/], ["green", "greens", /\bkale\b|\bchard\b|\bcollards?\b|\barugula\b|\bleafy greens\b/], ["green", "lettuce", /\blettuce\b/],
    ["white", "potato", /\bpotato(es)?\b/], ["green", "cabbage", /\bcabbage\b|\bbok choy\b|\bbrussels? sprouts?\b/], ["green", "zucchini", /\bzucchinis?\b/], ["green", "cucumber", /\bcucumbers?\b/], ["green", "celery", /\bcelery\b/],
    ["green", "asparagus", /\basparagus\b/], ["green", "peas", /\bpeas\b|\bedamame\b/], ["green", "chayote", /\bchayotes?\b/], ["green", "cactus", /\bnopal(es)?\b|\bcactus\b/], ["green", "okra", /\bokra\b/], ["green", "artichoke", /\bartichokes?\b/],
    ["green", "kiwi", /\bkiwis?\b/], ["green", "pear", /\bpears?\b/], ["green", "honeydew", /\bhoneydew\b/], ["green", "salad", /(?<!\bfruit )\bsalad\b/],
    ["purple", "blueberries", /\bblueberr(y|ies)\b/], ["purple", "blackberries", /\bblackberr(y|ies)\b/], ["purple", "eggplant", /\beggplants?\b/], ["purple", "plum", /\bplums?\b|\bprunes?\b/], ["purple", "raisins", /\braisins?\b/], ["purple", "figs", /\bfigs?\b/],
    ["white", "onion", /\bonions?\b/], ["white", "mushrooms", /\bmushrooms?\b/], ["white", "cauliflower", /\bcauliflower\b/], ["white", "jicama", /\bjicama\b/], ["white", "turnip", /\bturnips?\b|\bparsnips?\b/], ["white", "coconut", /\bcoconut\b/], ["brown", "dates", /\bdates\b/],
    ["white", "white beans", /\b(white|navy|cannellini|great northern|lima|butter) beans?\b/], ["brown", "beans", /\bbeans?\b|\bchickpeas?\b|\blentils?\b/], ["brown", "nuts", /\b(pea|wal|hazel)?nuts?\b|\balmonds?\b|\bcashews?\b|\bpecans?\b|\bpistachios?\b/], ["green", "herbs", /\b(cilantro|parsley|basil)\b/], ["brown", "oatmeal", /\boat(meal|s)\b/], ["brown", "whole grains", /\bquinoa\b|\b(brown|wild) rice\b|\bbarley\b|\bfarro\b|\bbulgur\b|\bmillet\b|\bbuckwheat\b/]
  ].map(([k, name, re]) => ({k, name, re: new RegExp(re.source, "i")}));
  // Says there are plants in it, not which.
  const VAGUE = /\b(vegetables?|veggies?|fruits?|berries|soup|stew|caldo|curry)\b/i;
  // A meal of the Meals tab counts what is in its base, such as "Base: corn, chicken, cornflakes, salsa and avocado."
  const baseOf = t => { const m = (Array.isArray(globalThis.FOOD_MEALS) ? globalThis.FOOD_MEALS : []).find(m => m && m.name && t.toLowerCase().startsWith(m.name.toLowerCase())), b = m && (m.info || []).find(x => /^Base:/i.test(x)); return b ? {base: b.replace(/^Base:/i, ""), rest: t.slice(m.name.length)} : null; };
  // One food's name: {foods: [{k, name}], vague}. Each plant counts once, however many were eaten.
  function of(text) { const t = String(text), b = baseOf(t), out = []; if (PIZZA.test(t)) return {foods: [], vague: false};
    (b ? b.base + ", " + b.rest : t).replace(NOT, " ").replace(MADE, " ").split(/[,;:()+&]|\band\b|\bwith\b|\/?\bw\//i).forEach(part => { let s = part; if (SKIP.test(s)) return;
      FOODS.forEach(f => { if (f.re.test(s)) { s = s.replace(f.re, " "); if (!out.some(o => o.name === f.name)) out.push({k: f.k, name: f.name}); } }); });
    return {foods: out, vague: !out.length && VAGUE.test(t)}; }
  // Brown was part of white at first, so a white nut or oat is brown.
  // Foods from Claude or the app, made safe to save: [{name, k}], at most 12, each name once, whole foods only. Null when it isn't a list; an empty list means looked at, none counted.
  function clean(list) { if (!Array.isArray(list)) return null; const seen = new Set(), out = [];
    list.forEach(f => { const name = String(f && f.name || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40); if (!name || made(name) || !KEYS.includes(f.k) || seen.has(name) || out.length >= 12) return; seen.add(name); out.push({name, k: f.k === "white" && of(name).foods.some(x => x.k === "brown") ? "brown" : f.k}); }); return out; }
  // What an entry keeps: [{name, foods}], name being the item without its amount. Null when there is nothing to keep.
  const nameOf = t => String(t == null ? "" : t).replace(/,\s*~?\d+(\.\d+)?(\s*oz\b.*)?$/i, "").replace(/\s+/g, " ").trim().slice(0, 200);
  const forEntry = list => { const out = (Array.isArray(list) ? list : []).slice(0, 20).map(x => ({name: nameOf(x && x.name), foods: clean(x && x.foods)})).filter(x => x.name && x.foods); return out.length ? out : null; };
  const same = (a, b) => nameOf(a).toLowerCase() === nameOf(b).toLowerCase(), among = (list, t) => { const x = (Array.isArray(list) ? list : []).find(x => x && same(x.name, t)); return x ? clean(x.foods) : null; };
  // The last saved foods for each name, in all the diaries given.
  let saved = {};
  function learn(...logs) { saved = {}; logs.forEach(log => (Array.isArray(log) ? log : []).forEach(d => (d && Array.isArray(d.entries) ? d.entries : []).forEach(e => (e && Array.isArray(e.foods) ? e.foods : []).forEach(x => { const f = x && clean(x.foods); if (f) saved[nameOf(x.name).toLowerCase()] = f; })))); }
  const savedFor = name => saved[nameOf(name).toLowerCase()] || null;
  // Number i of an entry's foods: {foods, vague}, or null for a drink. A name that says nothing by itself takes what was saved for it another day.
  function item(e, i) { const t = String(e.items[i]); if (Array.isArray(e.liq) && e.liq.includes(i) && !/smoothie/i.test(t)) return null;
    const own = among(e.foods, t); if (own) return {foods: own, vague: false}; const r = of(t), was = r.foods.length ? null : savedFor(t); return was ? {foods: was, vague: false} : r; }
  // Days of the diary together: n is how many of the colors, by[k] the foods of that color as [{name, item, date}], vague the names that don't say, bonus the standout foods.
  function sum(days) { const pairs = []; days.forEach(d => (d && Array.isArray(d.entries) ? d.entries : []).forEach(e => pairs.push([d, e]))); return add(pairs); }
  function add(pairs, only) { const by = Object.fromEntries(KEYS.map(k => [k, []])), vague = [], stars = []; let any = false;
    pairs.forEach(([d, e]) => { if (!e || e.note || e.feel) return; (Array.isArray(e.items) ? e.items : []).forEach((it, i) => { if (only && !only.includes(i)) return; any = true; const r = item(e, i); if (!r) return;
      r.foods.forEach(f => { by[f.k].push({name: f.name, item: String(it), date: d.date}); if (bonus(f.name)) stars.push(f.name); }); if (r.vague) vague.push({item: String(it), date: d.date}); }); });
    return {n: LIST.filter(c => by[c.k].length).length, by, vague, any, bonus: stars}; }
  return {LIST, KEYS, of, sum, add, learn, savedFor, savedIn: (e, t) => among(e && e.foods, t), same, forEntry, clean, bonus};
})();
