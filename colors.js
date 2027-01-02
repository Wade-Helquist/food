// Shared by app.html, index.html and the saver (worker/src/name.js and log.js), which uses KEYS and clean.
// The colors of the fruit, vegetables and other plants eaten (Wade, Jan 1: Tim said to eat more colorful meals, "I want to track that").
// Only whole foods count: fruits, vegetables, whole grains, legumes "and things like that" (nuts, seeds, mushrooms), "nothing processed" (Wade, Jan 1). In a mixed dish every one that is a visible, real part of the meal counts, not only the biggest; herbs and garnish don't (Wade, Jan 1: "visable as a healthy part of a meal not garnish or hrrb").
// Of the drinks, "natural fruit drinks and vegetable drinks do": a smoothie or a plain juice counts its fruit or vegetable.
// Wade's final plan (Jan 1): "Snap picture. Save. Eat. That is logging. Done. Colors fill in by themselves in the background."
// An entry keeps its foods ("foods": [{name, foods: [{name, k}]}]), written by the saver in the background after it is saved (worker/src/name.js), or by the nine circles under the big picture (then "hand": true).
// Until they are there the entry has "wait": true and shows what its name says ("Banana"). Older entries without foods are not guessed: they count nothing.
// Nine colors. The groups are from the VA's "Eat a Rainbow of Color" and the Institute for Functional Medicine's phytonutrient guide, with brown, black and tan as colors of their own (Wade, Jan 1: "Make brown official color?", "Black is a color", "Include black and tan"). The aim is all nine in a week.
// These are the food's own colors, not a grade: apps like Noom color a food by its calories for its weight, which the diary doesn't have.
globalThis.foodColors = (() => {
  const LIST = [
    {k: "red", name: "Red", eg: "tomatoes, strawberries, red peppers"},
    {k: "orange", name: "Orange", eg: "carrots, oranges, sweet potato"},
    {k: "yellow", name: "Yellow", eg: "bananas, corn, pineapple"},
    {k: "green", name: "Green", eg: "broccoli, spinach, avocado"},
    {k: "purple", name: "Purple", eg: "blueberries, grapes, red cabbage"},
    {k: "black", name: "Black", eg: "black beans, black rice, black olives"},
    {k: "brown", name: "Brown", eg: "brown rice, lentils, nuts, dates"},
    {k: "tan", name: "Tan", eg: "oats, chickpeas, hummus, mushrooms"},
    {k: "white", name: "White", eg: "onions, cauliflower, potatoes"}];
  const KEYS = LIST.map(c => c.k);
  // Made from plants, but processed (Wade, Jan 1). Taken out of a name before the rest of it is read, and out of a list from Claude.
  const MADE = /\brefried beans?\b|\b(pork (and|&) |baked )beans\b|\b(bean|veggie) burgers?\b|\btof[uo]\b|\bpickle[sd]?( \w+)?\b|\b(green )?(?<!black )olives\b|\bcoleslaw\b|\bmarinara\b|\bsalsa( verde)?\b|\bgreen salsa\b|\b[\w-]+ (sauce|paste|puree)\b|\bapplesauce\b|\bpotato salad\b|\b(\w+ )?nut butter\b|\b(almond|cashew) butter\b|\bpesto\b|\bnaan\b|\b(white|fried|mexican|spanish) rice\b|\btortillas?\b(?! (stew|soup))|\b(pasta|noodles|crackers)\b/gi;
  const PIZZA = /\bpizza\b|\bdigiorno\b/i; // whatever is on it
  const made = name => { const t = press(name); return t.search(MADE) >= 0 || t.search(NOT) >= 0 || SKIP.test(t) || PIZZA.test(t); };
  // A plain juice is read as its fruit or vegetable. One with sugar, bubbles or a brand isn't natural any more.
  const JUICE = /\b(juice|cider|smoothie)s?\b/gi, SWEET = /\b(cocktail|drink|punch|soda|sparkling|hard|flavou?red|monster|rockstar|propel|kool-?aid|capri sun|sunny ?d)\b/i;
  const natural = t => t.search(JUICE) >= 0 && !SWEET.test(t), press = t => natural(t) ? t.replace(JUICE, " ") : t;
  const HERB = /\b(herbs?|spices?|seasonings?|garnish|cilantro|parsley|basil|mint|oregano|thyme|rosemary|dill|chives|sage|bay lea(f|ves))\b/i;
  // Parts of a name that are only a flavor, a sweet, a drink, or a plant that is mostly fried or ground: not counted.
  const SKIP = /\b(juice|cider|soda|coke|cola|coca-cola|lemonade|propel|gatorade|powerade|monster|rockstar|milk ?shake|shake|water(?! ?(chestnuts?|cress|spinach|apples?)\b)|tea|coffee|latte|mocha|milk|beer|wine|drink|eggnog|ice cream|yogurt|jam|jelly|spread|syrup|candy|candies|gummy|m&m'?s|reese'?s|cookies?|cakes?|cupcakes?|muffins?|donuts?|doughnuts?|pies?|pudding|gelatin|dessert|chocolate|bread|hash browns?|fries|chips|pakoras?|cereal|ketchup)\b/i;
  const NOT = /\bhash browns?\s*\([^)]*\)|\b(peanut )?m&m'?s|\bhoney bunches of oats\b|\bmango cream\b|\b(corn (tortillas?|flakes?|tostadas?|quesadillas?|chips|dogs?|starch)|onion rings?|orange chicken|(peanut|almond) (butter|sauce)|nut butter|(chicken|tuna|egg|pasta|macaroni|ham|crab|shrimp) salad)\b/gi;
  // Only for a typed name until Claude has looked at it, or without Claude: examples, not limits ("Don't have exclusive lists", Wade, Jan 1). Claude can answer any food.
  // First match wins, and what it matched is used up, so "red onion" is not an onion too.
  const FOODS = [
    ["purple", "red onion", /\b(red|purple) onions?\b/], ["purple", "red cabbage", /\b(red|purple) cabbage\b/], ["purple", "purple potato", /\bpurple (sweet )?potato(es)?\b/], ["black", "black beans", /\bblack beans?\b/], ["black", "black rice", /\b(black|forbidden|purple) rice\b/], ["black", "black lentils", /\bblack lentils?\b/], ["black", "black olives", /\bblack olives\b/], ["tan", "hummus", /\bhummus\b/], ["black", "black sesame", /\bblack sesame( seeds?)?\b/], ["purple", "purple carrots", /\bpurple carrots?\b/], ["purple", "purple cauliflower", /\bpurple cauliflower\b/], ["purple", "acai", /\ba[cç]a[ií](?![a-z])/],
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
    ["purple", "blueberries", /\bblueberr(y|ies)\b/], ["black", "blackberries", /\bblackberr(y|ies)\b/], ["purple", "eggplant", /\beggplants?\b/], ["purple", "plum", /\bplums?\b|\bprunes?\b/], ["purple", "raisins", /\braisins?\b/], ["purple", "figs", /\bfigs?\b/],
    ["white", "onion", /\bonions?\b/], ["tan", "mushrooms", /\bmushrooms?\b/], ["white", "cauliflower", /\bcauliflower\b/], ["white", "jicama", /\bjicama\b/], ["white", "turnip", /\bturnips?\b|\bparsnips?\b/], ["white", "coconut", /\bcoconut\b/], ["brown", "dates", /\bdates\b/],
    ["white", "white beans", /\b(white|navy|cannellini|great northern|lima|butter) beans?\b/], ["tan", "chickpeas", /\bchickpeas?\b|\bgarbanzos?( beans?)?\b/], ["brown", "lentils", /\blentils?\b/], ["brown", "beans", /\bbeans?\b/], ["brown", "nuts", /\b(pea|wal|hazel)?nuts?\b|\balmonds?\b|\bcashews?\b|\bpecans?\b|\bpistachios?\b/], ["tan", "oatmeal", /\boat(meal|s)\b/], ["brown", "brown rice", /\bbrown rice\b/], ["brown", "wild rice", /\bwild rice\b/], ["tan", "quinoa", /\bquinoa\b/], ["tan", "whole grains", /\bbarley\b|\bfarro\b|\bbulgur\b|\bmillet\b|\bbuckwheat\b/]
  ].map(([k, name, re]) => ({k, name, re: new RegExp(re.source, "i")}));
  // A meal of the Meals tab counts what is in its base, such as "Base: corn, chicken, cornflakes, salsa and avocado."
  const baseOf = t => { const m = (Array.isArray(globalThis.FOOD_MEALS) ? globalThis.FOOD_MEALS : []).find(m => m && m.name && t.toLowerCase().startsWith(m.name.toLowerCase())), b = m && (m.info || []).find(x => /^Base:/i.test(x)); return b ? {base: b.replace(/^Base:/i, ""), rest: t.slice(m.name.length)} : null; };
  // One food's name: {foods: [{k, name}]}. Each plant counts once, however many were eaten.
  function of(text) { const t = String(text), b = baseOf(t), out = []; if (PIZZA.test(t)) return {foods: []};
    (b ? b.base + ", " + b.rest : t).replace(/\b(sprinkle|drizzle|dash|pinch|hint|touch|garnish) of [\w-]+/gi, " ").replace(NOT, " ").replace(MADE, " ").split(/[,;:()+&]|\band\b|\bwith\b|\/?\bw\//i).forEach(part => { let s = press(part); if (SKIP.test(s)) return;
      FOODS.forEach(f => { if (f.re.test(s)) { s = s.replace(f.re, " "); if (!out.some(o => o.name === f.name)) out.push({k: f.k, name: f.name}); } }); });
    return {foods: out}; }
  // Foods to save, made safe: [{name, k}], at most 12, each name once. Null when it isn't a list; an empty list means looked at, none counted. strict, for Claude's own list, takes out processed foods, herbs and garnish; a color put in by hand always stays.
  function clean(list, strict) { if (!Array.isArray(list)) return null; const seen = new Set(), out = [];
    list.forEach(f => { const name = String(f && f.name || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40); if (!name || seen.has(name) || out.length >= 12 || !KEYS.includes(f.k) || (strict && (made(name) || HERB.test(name)))) return; seen.add(name); out.push({name, k: f.k}); }); return out; }
  // What an entry keeps: [{name, foods}], name being the item without its amount. Null when there is nothing to keep.
  const nameOf = t => String(t == null ? "" : t).replace(/,\s*~?\d+(\.\d+)?(\s*oz\b.*)?$/i, "").replace(/\s+/g, " ").trim().slice(0, 200);
  const forEntry = list => { const out = (Array.isArray(list) ? list : []).slice(0, 20).map(x => ({name: nameOf(x && x.name), foods: clean(x && x.foods), ...(x && x.hand === true ? {hand: true} : {})})).filter(x => x.name && x.foods); return out.length ? out : null; };
  const same = (a, b) => nameOf(a).toLowerCase() === nameOf(b).toLowerCase(), among = (list, t) => { const x = (Array.isArray(list) ? list : []).find(x => x && same(x.name, t)); return x ? clean(x.foods) : null; };
  // The last saved foods for each name, in all the diaries given.
  let saved = {};
  function learn(...logs) { saved = {}; logs.forEach(log => (Array.isArray(log) ? log : []).forEach(d => (d && Array.isArray(d.entries) ? d.entries : []).forEach(e => (e && Array.isArray(e.foods) ? e.foods : []).forEach(x => { const f = x && clean(x.foods); if (f && !same(x.name, "Photo")) saved[nameOf(x.name).toLowerCase()] = f; })))); }
  const savedFor = name => saved[nameOf(name).toLowerCase()] || null;
  // What a new entry starts with: the same food gets the same dots, and a meal of the Meals tab has its base.
  const known = name => savedFor(name) || (baseOf(String(name)) ? of(name).foods : null);
  // Number i of an entry's foods, or null when nothing is known: an older one, or a drink that isn't a natural fruit or vegetable one.
  const plain = (e, i) => Array.isArray(e.liq) && e.liq.includes(i) && !natural(String(e.items[i]));
  const item = (e, i) => among(e.foods, e.items[i]) || (e.wait && !plain(e, i) ? of(e.items[i]).foods : null);
  // The items the saver still has to look at.
  const todo = e => (Array.isArray(e.items) ? e.items : []).map((_, i) => i).filter(i => !plain(e, i) && !among(e.foods, e.items[i]));
  // Days of the diary together: n is how many of the colors, by[k] the foods of that color as [{name, item, date}], any whether anything is known at all.
  function sum(days) { const pairs = []; days.forEach(d => (d && Array.isArray(d.entries) ? d.entries : []).forEach(e => pairs.push([d, e]))); return add(pairs); }
  function add(pairs, only) { const by = Object.fromEntries(KEYS.map(k => [k, []])); let any = false;
    pairs.forEach(([d, e]) => { if (!e || e.note || e.feel) return; (Array.isArray(e.items) ? e.items : []).forEach((it, i) => { if (only && !only.includes(i)) return; const fs = item(e, i); if (!fs) return; any = true;
      fs.forEach(f => by[f.k].push({name: f.name, item: String(it), date: d.date})); }); });
    return {n: LIST.filter(c => by[c.k].length).length, by, any}; }
  return {LIST, KEYS, of, sum, add, learn, known, item, todo, natural, same, nameOf, forEntry, clean};
})();
