// SPDX-License-Identifier: AGPL-3.0-or-later
// Sona Finance: a game that teaches how to manage money. Copyright (C) 2026 Carol and Josh (jhdrummer3).
// Live one month at a time: get paid, pay bills, buy what you need, choose your
// wants, save, and learn from a report at the end of each month.
// Shared by the Linux app (GJS) and the phone, Windows and web app (www/app.js).
// The game is a set of screens: finScreen(g) gives {id, title, lines, buttons},
// and finAct(g, buttonId) does the action and gives {say, sounds}.
// Every screen is spoken and every choice is a button, so blind and sighted
// players play the same game. Nothing is timed.
"use strict";
var VERSION = "1.0.0";
var PEOPLE = {
  penny: { name: "Penny", pitch: 45, rate: 1.05 },
  boss: { name: "Your boss", pitch: -15, rate: 1 },
  caller: { name: "A stranger on the phone", pitch: -30, rate: 1.15 }
};

// ---- The four lives you can play --------------------------------------------------------
// bills: monthly bills with a due day. needs: each month you must buy one option
// of each. wants: things you may buy for fun. All amounts are whole dollars.
var LIVES = {
  kid: { name: "Kid with an allowance", ages: "ages 6 to 12", payName: "your allowance", payFrom: "Mom and Dad", gross: 80, tax: 0, card: null, bank: "piggy bank", rate: 5,
    bills: [], goal: { name: "a new bike", cost: 150 },
    needs: [{ id: "lunch", name: "school lunch money", options: [["Lunch from home", 10, 0], ["School lunch", 20, 1], ["Snack bar every day", 35, 3]] },
      { id: "supplies", name: "school supplies", options: [["Pencils and paper", 5, 0], ["New notebook set", 10, 1], ["Fancy glitter pens", 18, 2]] }],
    wants: [["a toy race car", 15, 8], ["a bag of candy", 3, 3], ["a new video game", 40, 15], ["a comic book", 5, 4], ["a movie with friends", 10, 7], ["a sticker pack", 4, 3], ["a stuffed animal", 12, 6], ["a kite", 8, 5]] },
  teen: { name: "Teen with a part-time job", ages: "ages 13 to 17", payName: "your paycheck from the smoothie shop", payFrom: "the smoothie shop", gross: 900, tax: 8, card: { limit: 500, apr: 24 }, bank: "savings account", rate: 4,
    bills: [["Phone plan", 35, 10]], goal: { name: "a laptop for school", cost: 600 },
    needs: [{ id: "food", name: "lunch and snacks", options: [["Pack lunches", 60, 0], ["Mix of packed and bought", 110, 1], ["Eat out every day", 220, 3]] },
      { id: "ride", name: "getting around", options: [["Bus pass", 30, 0], ["Gas for the family car", 50, 1], ["Rideshare everywhere", 140, 3]] },
      { id: "care", name: "toiletries", options: [["Store brand", 15, 0], ["Name brand", 25, 1], ["Fancy salon products", 60, 2]] }],
    wants: [["concert tickets", 60, 12], ["new sneakers", 90, 14], ["a video game", 60, 12], ["eating out with friends", 25, 8], ["wireless headphones", 120, 16], ["a movie night", 15, 6], ["a music streaming subscription", 11, 5, true], ["a hoodie", 40, 8]] },
  college: { name: "College student", ages: "ages 18 to 22", payName: "your paycheck from the campus library job, plus your aid", payFrom: "the campus library", gross: 1700, tax: 10, card: { limit: 1500, apr: 24 }, bank: "savings account", rate: 4,
    bills: [["Rent, your share", 550, 1], ["Phone plan", 45, 12], ["Internet, your share", 30, 18], ["Renters insurance", 15, 20]], goal: { name: "an emergency fund", cost: 1000 },
    needs: [{ id: "food", name: "groceries", options: [["Basic groceries, cook at home", 180, 0], ["Balanced groceries", 260, 1], ["Takeout most nights", 520, 3]] },
      { id: "ride", name: "getting around", options: [["Student bus pass", 25, 0], ["Bike tune-up and lock", 40, 0], ["Rideshare everywhere", 200, 3]] },
      { id: "care", name: "toiletries and laundry", options: [["Basics", 30, 0], ["Name brand", 45, 1], ["Laundry service", 90, 2]] },
      { id: "books", name: "school books", options: [["Library and used books", 20, 0], ["Rent the books", 60, 0], ["Buy new books", 180, 1]] }],
    wants: [["a spring break trip", 300, 20], ["eating out with friends", 30, 8], ["a new phone", 700, 20], ["concert tickets", 70, 12], ["a gaming subscription", 15, 5, true], ["new clothes", 60, 9], ["a video streaming subscription", 16, 6, true], ["a coffee every day", 75, 8]] },
  adult: { name: "Adult with a full-time job", ages: "ages 23 and up", payName: "your paycheck", payFrom: "your job", gross: 4200, tax: 20, card: { limit: 3000, apr: 24 }, bank: "savings account", rate: 4,
    bills: [["Rent", 1250, 1], ["Electric", 90, 8], ["Water", 45, 12], ["Internet", 60, 15], ["Phone plan", 55, 18], ["Car insurance", 110, 20], ["Student loan", 220, 25]], goal: { name: "an emergency fund of 3 months of bills", cost: 5500 },
    needs: [{ id: "food", name: "groceries", options: [["Basic groceries", 300, 0], ["Balanced groceries", 420, 1], ["Fancy groceries and takeout", 800, 3]] },
      { id: "ride", name: "gas and car care", options: [["Gas only, drive less", 120, 0], ["Gas and an oil change", 170, 0], ["Car wash club and premium gas", 260, 2]] },
      { id: "care", name: "household and toiletries", options: [["Basics", 60, 0], ["Name brand", 90, 1], ["Fancy everything", 180, 2]] }],
    wants: [["a weekend trip", 600, 20], ["a new TV", 500, 15], ["dinner out", 60, 8], ["concert tickets", 120, 12], ["a gym membership", 40, 8, true], ["new clothes", 100, 9], ["a new phone", 900, 18], ["a video streaming subscription", 16, 6, true]] }
};
var LIFE_IDS = ["kid", "teen", "college", "adult"];

// ---- Surprises: one may happen at the start of a month --------------------------------------
// cost > 0: a bill you must pay; cost < 0: money you get. cheap: a cheaper choice.
var SURPRISES = {
  kid: [{ text: "Your bike chain broke.", cost: 12, cheap: ["Fix it with Grandpa", 3] }, { text: "Grandma sent you birthday money!", cost: -25 }, { text: "It's your friend's birthday party.", cost: 10, cheap: ["Make a homemade card", 0] },
    { text: "You found a coin on the sidewalk and turned it in. The owner gave you a reward!", cost: -5 }, { text: "Someone online says you won a free game, but you must pay $10 first.", cost: 10, scam: true }],
  teen: [{ text: "Your phone screen cracked.", cost: 90, cheap: ["A cheap screen protector repair kit", 25] }, { text: "Your boss gave you a bonus for working hard!", cost: -60 }, { text: "It's your friend's birthday.", cost: 25, cheap: ["Make a homemade gift", 5] },
    { text: "A school field trip costs money.", cost: 30 }, { text: "A caller says you won a prize, but you must pay a $50 fee first.", cost: 50, scam: true }, { text: "You sold old clothes online!", cost: -35 }],
  college: [{ text: "Your laptop needs a repair.", cost: 150, cheap: ["Campus tech help, free with a wait", 0] }, { text: "You got a $200 scholarship!", cost: -200 }, { text: "A doctor visit for a bad cold.", cost: 40 },
    { text: "Your bike got a flat tire.", cost: 20 }, { text: "An email says your student aid is frozen unless you send $100 by gift card.", cost: 100, scam: true }, { text: "A friend's wedding gift.", cost: 50, cheap: ["A thoughtful card and a small gift", 15] }],
  adult: [{ text: "Your car needs a repair.", cost: 450, cheap: ["A cheaper used part from a trusted shop", 250] }, { text: "You got a tax refund!", cost: -600 }, { text: "A doctor visit and medicine.", cost: 80 },
    { text: "The washing machine broke.", cost: 400, cheap: ["Use the laundromat for now", 40] }, { text: "A caller says the IRS will arrest you unless you pay $500 in gift cards right now.", cost: 500, scam: true },
    { text: "Your boss gave you a bonus!", cost: -300 }, { text: "A friend's wedding.", cost: 150, cheap: ["A smaller gift from the registry", 60] }]
};

// ---- Small helpers --------------------------------------------------------------------
function makeRng(seed) { let a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
function shuffle(rng, list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function money(n) { const neg = n < 0; n = Math.abs(Math.round(n)); return (neg ? "minus " : "") + "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function life(g) { return LIVES[g.life]; }
function rngOf(g) { if (!g._rng) g._rng = makeRng((g.seed + g.month * 7919 + g.year * 104729 + g.steps * 31) >>> 0); return g._rng; }

// ---- A new game ----------------------------------------------------------------------
function newGame(lifeId, seed) {
  const L = LIVES[lifeId];
  const g = { v: 1, life: lifeId, seed: seed >>> 0, year: 1, month: 0, steps: 0, checking: L.gross < 200 ? 20 : Math.round(L.gross * 0.3), savings: 0, card: 0,
    credit: L.card ? 650 : 0, happy: 60, bills: L.bills.map(b => ({ name: b[0], amount: b[1], due: b[2], paid: false, auto: false })),
    subs: [], screen: "start", note: "", history: [], late: 0, lateThisYear: 0, savedThisYear: 0, incomeThisYear: 0, happySum: 0, goalMet: false, school: { lessons: [], quizBest: 0, sortBest: 0 } };
  return g;
}
function startMonth(g) {
  const L = life(g), rng = rngOf(g);
  g.month++; if (g.month > 12) { g.month = 1; g.year++; g.lateThisYear = 0; g.savedThisYear = 0; g.incomeThisYear = 0; g.happySum = 0; }
  g._rng = null;
  const net = Math.round(L.gross * (1 - L.tax / 100));
  g.checking += net; g.incomeThisYear += net;
  g.log = { gross: L.gross, net: net, tax: L.gross - net, bills: 0, needs: 0, wants: 0, saved: 0, fees: 0, interest: 0, bought: [], wantFun: 0, fancy: 0 };
  for (const b of g.bills) b.paid = false;
  // Subscriptions you bought become monthly bills.
  g.needsBought = {};
  g.offers = shuffle(rngOf(g), L.wants.filter(w => !(w[3] && g.subs.indexOf(w[0]) >= 0))).slice(0, 3).map(w => ({ name: w[0], cost: w[1], fun: w[2], sub: !!w[3], done: false }));
  // The credit card statement: pay at least the minimum.
  g.cardStart = g.card; g.cardMin = g.card > 0 ? Math.min(g.card, Math.max(25, Math.round(g.card * 0.03))) : 0; g.cardPaid = 0;
  g.surprise = rng() < 0.55 ? pick(rng, SURPRISES[g.life]) : null; g.surpriseDone = !g.surprise;
  g.overdrawn = false;
  g.screen = "payday";
  return net;
}
// Spend money from checking, savings or the credit card. Returns a problem, or "".
function spend(g, amount, from) {
  const L = life(g);
  if (from === "card") {
    if (!L.card) return "You don't have a credit card.";
    if (g.card + amount > L.card.limit) return "That would go over your card limit of " + money(L.card.limit) + ".";
    g.card += amount; return "";
  }
  if (from === "savings") { if (g.savings < amount) return "Your " + L.bank + " has only " + money(g.savings) + "."; g.savings -= amount; return ""; }
  if (g.checking < amount) return "Your checking has only " + money(g.checking) + ". Try savings" + (L.card ? " or the credit card" : "") + ", or choose something cheaper.";
  g.checking -= amount; return "";
}
function payChoices(g, prefix, amount) {
  const L = life(g), out = [];
  out.push({ id: prefix + ":checking", label: "Pay " + money(amount) + " from checking", about: "You have " + money(g.checking) + " in checking." });
  if (g.savings >= amount) out.push({ id: prefix + ":savings", label: "Pay from your " + L.bank, about: "You have " + money(g.savings) + " saved." });
  if (L.card) out.push({ id: prefix + ":card", label: "Put it on the credit card", about: "You will owe it later, with " + L.card.apr + " percent interest if you don't pay it all." });
  return out;
}
function unpaidBills(g) { return g.bills.filter(b => !b.paid && !b.auto); }
function needsLeft(g) { return life(g).needs.filter(n => !g.needsBought[n.id]); }
function cardMinLeft(g) { return Math.max(0, g.cardMin - g.cardPaid); }

// ---- Screens ------------------------------------------------------------------------------
function finScreen(g) {
  const L = life(g);
  const B = (id, label, about) => ({ id: id, label: label, about: about || "" });
  if (g.screen === "start") return { id: "start", title: "Welcome to your new life", who: "penny", music: "title", lines: [
    "Hi, I'm Penny the piggy bank! I'll help you learn to manage money.", "You are a " + L.name.toLowerCase() + ". Each month you get " + L.payName + ".",
    "Pay your bills, buy what you need, choose your wants, and save for " + L.goal.name + ". Let's start the first month!"], buttons: [B("begin", "Start month 1")] };
  if (g.screen === "payday") return { id: "payday", title: "Payday! " + MONTHS[g.month - 1] + ", year " + g.year, who: "penny", music: "month", sound: "payday", lines: [
    L.tax ? "You earned " + money(g.log.gross) + ". That's your gross pay." : "You got " + money(g.log.gross) + " from " + L.payFrom + ".",
    L.tax ? "Taxes took " + money(g.log.tax) + ", so your net pay, the money you keep, is " + money(g.log.net) + "." : "",
    "It went into your checking. You now have " + money(g.checking) + " in checking."].filter(Boolean), buttons: [B("hub", "Go to this month's money")] };
  if (g.screen === "surprise") {
    const s = g.surprise, lines = [s.text];
    let buttons;
    if (s.cost < 0) { lines.push("You get " + money(-s.cost) + "!"); buttons = [B("sur:keep", "Put it in checking"), B("sur:save", "Put it in your " + L.bank)]; }
    else if (s.scam) { lines.push("It costs " + money(s.cost) + ". What do you do?"); buttons = [B("sur:ignore", "Hang up or ignore it, and tell a trusted grown-up or friend"), B("sur:pay", "Pay " + money(s.cost))]; }
    else { lines.push("It costs " + money(s.cost) + "."); buttons = payChoices(g, "sur", s.cost); if (s.cheap) buttons.unshift(B("sur:cheap", s.cheap[0] + ": " + money(s.cheap[1]))); }
    return { id: "surprise", title: "A surprise!", who: "penny", lines: lines, buttons: buttons };
  }
  if (g.screen === "hub") {
    const ub = unpaidBills(g), nl = needsLeft(g), wl = g.offers.filter(o => !o.done);
    const lines = [MONTHS[g.month - 1] + ", year " + g.year + ". Checking: " + money(g.checking) + ". " + cap(L.bank) + ": " + money(g.savings) + "." + (L.card ? " Credit card owed: " + money(g.card) + "." : "")];
    const buttons = [];
    if (g.bills.length || g.subs.length || cardMinLeft(g)) buttons.push(B("bills", "Pay bills: " + (ub.length + (cardMinLeft(g) ? 1 : 0)) + " left", ub.length ? "Next due: " + ub[0].name + " on day " + ub[0].due : "All paid"));
    buttons.push(B("needs", "Buy necessities: " + nl.length + " left", nl.map(n => n.name).join(", ") || "All bought"));
    buttons.push(B("wants", "Wants this month: " + wl.length + " offers", wl.map(o => o.name).join(", ") || "None left"));
    buttons.push(B("save", "Savings and goal: " + money(g.savings) + " of " + money(L.goal.cost), "Save for " + L.goal.name));
    if (L.card) buttons.push(B("cardscr", "Credit card: " + money(g.card) + " owed", "Limit " + money(L.card.limit) + ", " + L.card.apr + " percent interest"));
    buttons.push(B("budget", "My budget plan", "How this month's money is split"), B("end", "End the month"));
    return { id: "hub", title: MONTHS[g.month - 1] + " money", who: "penny", music: "month", lines: lines, buttons: buttons };
  }
  if (g.screen === "bills") {
    const lines = [], buttons = [];
    const all = g.bills.slice().sort((a, b) => a.due - b.due);
    for (const b of all) {
      if (b.auto) lines.push(b.name + ", " + money(b.amount) + ": autopay is on. It is paid at the end of the month.");
      else if (b.paid) lines.push(b.name + ", " + money(b.amount) + ": paid.");
      else { buttons.push(B("pay:" + g.bills.indexOf(b), "Pay " + b.name + ": " + money(b.amount) + ", due day " + b.due)); }
    }
    if (cardMinLeft(g)) buttons.push(B("cardmin", "Pay the credit card minimum: " + money(cardMinLeft(g)), "You owe " + money(g.card) + " in all."));
    const noAuto = g.bills.filter(b => !b.auto && b.amount > 0);
    if (noAuto.length) buttons.push(B("autopay", "Turn on autopay for a bill", "Autopay pays it for you every month, so it's never late."));
    if (!lines.length && !buttons.length) lines.push("You have no bills this month.");
    if (!buttons.filter(b => /^pay:|cardmin/.test(b.id)).length) lines.push("All your bills are paid. Great job!");
    buttons.push(B("hub", "Back"));
    return { id: "bills", title: "Bills", who: "penny", lines: lines, buttons: buttons };
  }
  if (g.screen === "billpay") { const b = g.bills[g.sel]; return { id: "billpay", title: "Pay the " + b.name.toLowerCase() + " bill", who: "penny", lines: [b.name + " is " + money(b.amount) + ", due day " + b.due + "."], buttons: payChoices(g, "bp", b.amount).concat([B("bills", "Back")]) }; }
  if (g.screen === "autopay") return { id: "autopay", title: "Autopay", who: "penny", lines: ["Choose a bill to put on autopay. Keep enough money in checking to cover it!"],
    buttons: g.bills.map((b, i) => b.auto ? null : B("auto:" + i, b.name + ": " + money(b.amount))).filter(Boolean).concat([B("bills", "Back")]) };
  if (g.screen === "needs") {
    const lines = [], buttons = [];
    for (const n of L.needs) {
      if (g.needsBought[n.id]) { lines.push(cap(n.name) + ": done, " + g.needsBought[n.id] + "."); continue; }
      buttons.push(B("need:" + n.id, "Buy " + n.name, n.options.map(o => o[0] + " " + money(o[1])).join(", ")));
    }
    if (!buttons.length) lines.push("You have everything you need this month.");
    lines.unshift("Necessities are things you need, like food. Choose wisely: a cheaper choice leaves more money for savings and fun.");
    buttons.push(B("hub", "Back"));
    return { id: "needs", title: "Necessities", who: "penny", lines: lines, buttons: buttons };
  }
  if (g.screen === "needpick") {
    const n = L.needs.find(x => x.id === g.sel);
    return { id: "needpick", title: cap(n.name), who: "penny", lines: ["Pick one. Fancier choices cost more, and the extra part is really a want."],
      buttons: n.options.map((o, i) => B("opt:" + i, o[0] + ": " + money(o[1]), o[2] === 0 ? "Thrifty" : o[2] >= 3 ? "Very fancy: mostly a want" : "In between")).concat([B("needs", "Back")]) };
  }
  if (g.screen === "needpay") { const n = L.needs.find(x => x.id === g.sel), o = n.options[g.opt]; return { id: "needpay", title: o[0], who: "penny", lines: [o[0] + " costs " + money(o[1]) + "."], buttons: payChoices(g, "np", o[1]).concat([B("needs", "Back")]) }; }
  if (g.screen === "wants") {
    const lines = ["Wants are things that are fun but you don't need. It's fine to enjoy some! Just pay your bills and needs first, and save too."], buttons = [];
    for (const o of g.offers) {
      if (o.done) { lines.push(cap(o.name) + ": " + o.done + "."); continue; }
      buttons.push(B("want:" + g.offers.indexOf(o), cap(o.name) + ": " + money(o.cost) + (o.sub ? " every month" : ""), o.sub ? "A subscription: it becomes a monthly bill." : ""));
    }
    if (!buttons.length) lines.push("No more offers this month.");
    buttons.push(B("hub", "Back"));
    return { id: "wants", title: "Wants", who: "penny", lines: lines, buttons: buttons };
  }
  if (g.screen === "wantpick") {
    const o = g.offers[g.sel];
    return { id: "wantpick", title: cap(o.name), who: "penny", lines: [cap(o.name) + " costs " + money(o.cost) + (o.sub ? " every month, until you cancel it" : "") + ".", "You have " + money(g.checking) + " in checking."],
      buttons: payChoices(g, "wp", o.cost).concat([B("skip", "Skip it this month"), B("wants", "Back")]) };
  }
  if (g.screen === "save") {
    const extra = g.checking;
    const goalLeft = Math.max(0, L.goal.cost - g.savings);
    const lines = ["Your " + L.bank + " has " + money(g.savings) + ". It earns " + L.rate + " percent a year.", "Goal: " + L.goal.name + ", " + money(L.goal.cost) + ". " + (goalLeft ? money(goalLeft) + " to go." : "You reached your goal!"),
      "Checking has " + money(extra) + ". Keep enough for your bills and needs!"];
    const buttons = [];
    const steps = L.gross < 200 ? [5, 10, 20] : L.gross < 1000 ? [25, 50, 100] : L.gross < 2000 ? [50, 100, 250] : [100, 250, 500];
    for (const s of steps) if (extra >= s) buttons.push(B("dep:" + s, "Save " + money(s)));
    if (g.savings > 0) buttons.push(B("wd", "Take " + money(Math.min(g.savings, steps[1])) + " out of savings", "Only for things you really need."));
    if (g.subs.length) buttons.push(B("subs", "Cancel a subscription", g.subs.join(", ")));
    buttons.push(B("hub", "Back"));
    return { id: "save", title: "Savings", who: "penny", lines: lines, buttons: buttons };
  }
  if (g.screen === "subs") return { id: "subs", title: "Subscriptions", who: "penny", lines: ["Canceling a subscription you don't use saves money every month."], buttons: g.subs.map((s, i) => B("cancel:" + i, "Cancel " + s)).concat([B("save", "Back")]) };
  if (g.screen === "cardscr") {
    const C = L.card;
    const lines = ["You owe " + money(g.card) + " on your credit card. Your limit is " + money(C.limit) + ".", "If you pay it all each month, there's no interest. If not, you pay " + C.apr + " percent a year on what you owe.",
      g.cardMin ? "This month's minimum payment: " + money(g.cardMin) + ". Paid so far: " + money(g.cardPaid) + "." : "Nothing is due this month."];
    const buttons = [];
    if (g.card > 0 && g.checking > 0) { buttons.push(B("cpay:all", "Pay it all: " + money(Math.min(g.card, g.checking)))); if (cardMinLeft(g)) buttons.push(B("cpay:min", "Pay the minimum: " + money(cardMinLeft(g)))); }
    buttons.push(B("hub", "Back"));
    return { id: "cardscr", title: "Credit card", who: "penny", lines: lines, buttons: buttons };
  }
  if (g.screen === "budget") {
    const net = g.log.net, needsNow = g.log.bills + g.log.needs, b = Math.round(net * 0.5), w = Math.round(net * 0.3), s = Math.round(net * 0.2);
    return { id: "budget", title: "My budget plan", who: "penny", lines: [
      "A simple plan is 50, 30, 20: half for needs and bills, 30 percent for wants, and 20 percent for savings.",
      "Your net pay this month is " + money(net) + ". So the plan is: needs and bills " + money(b) + ", wants " + money(w) + ", savings " + money(s) + ".",
      "So far this month: needs and bills " + money(needsNow) + ", wants " + money(g.log.wants) + ", saved " + money(g.log.saved) + "."], buttons: [B("hub", "Back")] };
  }
  if (g.screen === "confirmend") {
    const ub = unpaidBills(g), nl = needsLeft(g), lines = [];
    if (ub.length) lines.push("These bills aren't paid: " + ub.map(b => b.name).join(", ") + ". They will be late, with a fee.");
    if (cardMinLeft(g)) lines.push("The credit card minimum isn't paid. That's a late fee too.");
    if (nl.length) lines.push("You didn't buy: " + nl.map(n => n.name).join(", ") + ". You'll go without.");
    return { id: "confirmend", title: "End the month?", who: "penny", lines: lines, buttons: [B("hub", "Go back and finish"), B("endnow", "End the month anyway")] };
  }
  if (g.screen === "report") return { id: "report", title: MONTHS[g.reportMonth - 1] + " report", who: "penny", music: "report", lines: g.report,
    buttons: [g.month === 12 ? B("yearend", "See the year in review") : B("next", "Start " + MONTHS[g.month % 12])] };
  if (g.screen === "yearend") return { id: "yearend", title: "Year " + g.year + " in review", who: "penny", music: "celebrate", sound: "fanfare", lines: g.yearReport, buttons: [B("next", "Start year " + (g.year + 1))] };
  return { id: "x", title: "", lines: [], buttons: [B("hub", "Back")] };
}

// ---- Actions ------------------------------------------------------------------------------
function finAct(g, id) {
  const L = life(g), out = { say: "", sounds: [] };
  g.steps++;
  const go = s => { g.screen = s; };
  const [k, arg] = id.split(":");
  if (id === "begin" || id === "next") {
    if (g.screen === "yearend" || id === "begin" || g.screen === "report") { startMonth(g); out.sounds.push("payday"); }
    return out;
  }
  if (id === "hub") { if (g.screen === "payday" && !g.surpriseDone) { go("surprise"); out.sounds.push("paper"); } else go("hub"); return out; }
  if (["bills", "needs", "wants", "save", "cardscr", "budget", "subs", "autopay"].indexOf(id) >= 0) { go(id); out.sounds.push("click"); return out; }
  if (k === "sur") {
    const s = g.surprise;
    if (arg === "keep") { g.checking -= s.cost; out.say = "Added " + money(-s.cost) + " to checking."; out.sounds.push("register"); }
    else if (arg === "save") { g.savings -= s.cost; g.log.saved -= s.cost; g.savedThisYear -= s.cost; out.say = "Saved " + money(-s.cost) + ". Smart!"; out.sounds.push("chime"); }
    else if (arg === "ignore") { out.say = "Good thinking! That was a scam. Real companies and the government never ask you to pay a fee to get a prize, or to pay with gift cards. Never send money to strangers."; out.sounds.push("right"); g.happy += 2; }
    else if (arg === "pay") { g.checking -= s.cost; g.log.fees += s.cost; out.say = "Oh no, that was a scam, and the money is gone. Real prizes never cost a fee. Next time, hang up and tell someone you trust."; out.sounds.push("alarm"); g.happy -= 5; }
    else {
      const amount = arg === "cheap" ? s.cheap[1] : s.cost, from = arg === "cheap" ? "checking" : arg;
      const err = spend(g, amount, from);
      if (err) { out.say = err; out.sounds.push("wrong"); return out; }
      g.log.needs += amount; out.say = "Paid " + money(amount) + (arg === "card" ? " with the card" : arg === "savings" ? " from savings. That's what savings are for!" : "") + "."; out.sounds.push(arg === "card" ? "swipe" : "register");
    }
    g.surpriseDone = true; go("hub"); return out;
  }
  if (k === "pay") { g.sel = parseInt(arg, 10); go("billpay"); out.sounds.push("paper"); return out; }
  if (k === "bp") {
    const b = g.bills[g.sel], err = spend(g, b.amount, arg);
    if (err) { out.say = err; out.sounds.push("wrong"); return out; }
    b.paid = true; g.log.bills += b.amount; out.say = b.name + " is paid, on time!"; out.sounds.push(arg === "card" ? "swipe" : "stamp"); go("bills"); return out;
  }
  if (k === "auto") { const b = g.bills[parseInt(arg, 10)]; b.auto = true; out.say = "Autopay is on for " + b.name + ". It will be paid every month from checking."; out.sounds.push("chime"); go("bills"); return out; }
  if (id === "cardmin" || (k === "cpay")) {
    const amount = id === "cardmin" || arg === "min" ? cardMinLeft(g) : Math.min(g.card, g.checking);
    if (amount <= 0) { go("cardscr"); return out; }
    if (g.checking < amount) { out.say = "Your checking has only " + money(g.checking) + "."; out.sounds.push("wrong"); return out; }
    g.checking -= amount; g.card -= amount; g.cardPaid += amount; g.log.bills += amount;
    out.say = "Paid " + money(amount) + " on the card. You owe " + money(g.card) + " now." + (g.card === 0 ? " Paid in full: no interest!" : ""); out.sounds.push("stamp");
    go(id === "cardmin" ? "bills" : "cardscr"); return out;
  }
  if (k === "need") { g.sel = arg; go("needpick"); out.sounds.push("click"); return out; }
  if (k === "opt") { g.opt = parseInt(arg, 10); go("needpay"); out.sounds.push("click"); return out; }
  if (k === "np") {
    const n = L.needs.find(x => x.id === g.sel), o = n.options[g.opt], err = spend(g, o[1], arg);
    if (err) { out.say = err; out.sounds.push("wrong"); return out; }
    g.needsBought[n.id] = o[0].toLowerCase(); g.log.needs += o[1]; g.log.fancy += o[2];
    out.say = "Bought " + o[0].toLowerCase() + "." + (o[2] === 0 ? " Thrifty choice!" : o[2] >= 3 ? " That's a fancy choice: part of it is really a want." : ""); out.sounds.push(arg === "card" ? "swipe" : "register");
    go("needs"); return out;
  }
  if (k === "want") { g.sel = parseInt(arg, 10); go("wantpick"); out.sounds.push("click"); return out; }
  if (k === "wp") {
    const o = g.offers[g.sel], err = spend(g, o.cost, arg);
    if (err) { out.say = err; out.sounds.push("wrong"); return out; }
    o.done = "bought"; g.log.wants += o.cost; g.log.wantFun += o.fun; g.log.bought.push(o.name);
    if (o.sub) { g.subs.push(o.name); g.bills.push({ name: cap(o.name), amount: o.cost, due: 28, paid: true, auto: true, sub: true }); }
    out.say = "You bought " + o.name + ". Enjoy it!" + (o.sub ? " It's now a monthly bill on autopay." : ""); out.sounds.push(arg === "card" ? "swipe" : "register");
    go("wants"); return out;
  }
  if (id === "skip") { g.offers[g.sel].done = "skipped"; out.say = "Skipped. That money can go to savings."; out.sounds.push("click"); go("wants"); return out; }
  if (k === "dep") { const n = parseInt(arg, 10); if (g.checking < n) { out.say = "Not enough in checking."; out.sounds.push("wrong"); return out; } g.checking -= n; g.savings += n; g.log.saved += n; g.savedThisYear += n; out.say = "Saved " + money(n) + "! Your " + L.bank + " has " + money(g.savings) + "."; out.sounds.push("chime"); return out; }
  if (id === "wd") { const n = Math.min(g.savings, L.gross < 200 ? 10 : L.gross < 1000 ? 50 : L.gross < 2000 ? 100 : 250); g.savings -= n; g.checking += n; g.log.saved -= n; g.savedThisYear -= n; out.say = "Moved " + money(n) + " to checking."; out.sounds.push("click"); return out; }
  if (k === "cancel") { const name = g.subs[parseInt(arg, 10)]; g.subs.splice(parseInt(arg, 10), 1); g.bills = g.bills.filter(b => !(b.sub && b.name.toLowerCase() === name.toLowerCase())); out.say = "Canceled " + name + ". That saves money every month."; out.sounds.push("stamp"); go("save"); return out; }
  if (id === "end") { if (unpaidBills(g).length || needsLeft(g).length || cardMinLeft(g)) { go("confirmend"); out.sounds.push("alarm"); return out; } }
  if (id === "end" || id === "endnow") { endMonth(g); out.sounds.push(g.lastLate ? "alarm" : "chime"); return out; }
  if (id === "yearend") { go("yearend"); out.sounds.push("fanfare"); return out; }
  return out;
}

// ---- The end of the month: autopay, fees, interest, happiness, credit score ------------------------
function endMonth(g) {
  const L = life(g), lines = [], log = g.log;
  let late = 0;
  for (const b of g.bills) {
    if (b.paid) continue;
    if (b.auto) {
      if (g.checking < b.amount) { g.checking -= 30; log.fees += 30; lines.push("Autopay for " + b.name + " made your checking go below zero: a $30 overdraft fee. Keep enough in checking for autopay."); }
      g.checking -= b.amount; log.bills += b.amount; b.paid = true; continue;
    }
    late++; g.checking -= b.amount; log.bills += b.amount; const fee = L.tax ? 35 : 0; g.checking -= fee; log.fees += fee;
    lines.push(b.name + " was late. It was paid from checking" + (fee ? ", plus a " + money(fee) + " late fee" : "") + ". Late bills hurt your credit score.");
  }
  if (cardMinLeft(g) > 0) { late++; g.card += 30; log.fees += 30; lines.push("The credit card minimum wasn't paid: a $30 late fee was added to the card."); }
  const nl = needsLeft(g);
  for (const n of nl) lines.push("You went without " + n.name + ". That was hard. Needs come first!");
  // Interest on what is still owed on the card, and on savings.
  if (L.card && g.card > 0) { const i = Math.round(g.card * L.card.apr / 100 / 12); g.card += i; log.interest -= i; lines.push("The card charged " + money(i) + " in interest because you owe " + money(g.card - i) + ". Paying in full avoids interest."); }
  if (g.savings > 0) { const i = Math.max(1, Math.round(g.savings * L.rate / 100 / 12)); g.savings += i; log.interest += i; lines.push("Your " + L.bank + " earned " + money(i) + " in interest. Saving pays you!"); }
  if (g.checking < 0) { lines.push("Your checking is below zero, at " + money(g.checking) + ". Spend less next month, or move money from savings."); }
  // Happiness: needs, wants, stress.
  const before = g.happy;
  g.happy += log.wantFun - 8 - nl.length * 12 - late * 6 + Math.min(6, log.fancy * 2) + (g.savings >= L.goal.cost ? 3 : 0) + (g.checking < 0 ? -8 : 0);
  g.happy = Math.max(0, Math.min(100, g.happy));
  g.happySum += g.happy;
  if (L.card) {
    const use = g.card / L.card.limit;
    g.credit += late ? -30 * late : 6; if (use > 0.3) g.credit -= 8;
    g.credit = Math.max(300, Math.min(850, g.credit));
  }
  g.late += late; g.lateThisYear += late; g.lastLate = late;
  if (!g.goalMet && g.savings >= L.goal.cost) { g.goalMet = true; lines.push("You reached your savings goal: " + L.goal.name + "! Amazing!"); }
  const spentNeeds = log.bills + log.needs;
  const head = ["You got " + money(log.net) + ". Needs and bills: " + money(spentNeeds) + ". Wants: " + money(log.wants) + ". Saved: " + money(log.saved) + "." + (log.fees ? " Fees: " + money(log.fees) + "." : ""),
    "Checking: " + money(g.checking) + ". " + cap(L.bank) + ": " + money(g.savings) + "." + (L.card ? " Card owed: " + money(g.card) + ". Credit score: " + g.credit + "." : ""),
    "Happiness: " + g.happy + " out of 100" + (g.happy > before ? ", up" : g.happy < before ? ", down" : "") + "."];
  lines.unshift.apply(lines, head);
  lines.push("Penny's tip: " + tip(g, late, nl.length));
  g.history.push({ year: g.year, month: g.month, net: log.net, bills: log.bills, needs: log.needs, wants: log.wants, saved: log.saved, fees: log.fees, happy: g.happy, checking: g.checking, savings: g.savings, card: g.card });
  if (g.history.length > 36) g.history.shift();
  g.report = lines; g.reportMonth = g.month; g.screen = "report";
  if (g.month === 12) yearReport(g);
}
function tip(g, late, missed) {
  const L = life(g), log = g.log;
  if (missed) return "Buy your necessities first, then think about wants.";
  if (late) return "Pay bills before their due day, or turn on autopay so they are never late.";
  if (g.card > 0 && L.card) return "Try to pay the whole credit card balance each month. Interest makes things cost more.";
  if (log.saved < log.net * 0.1) return "Try to save at least 10 to 20 percent of your pay, even a little each month.";
  if (log.wants === 0) return "Saving is great, and it's okay to enjoy a small want too. Balance makes a budget last.";
  if (g.subs.length >= 2) return "Check your subscriptions. Small monthly costs add up over a year.";
  return pick(rngOf(g), ["Great month! You paid bills, bought needs, saved, and had some fun.", "Keep it up! A budget is a plan that tells your money where to go.", "Nice work. An emergency fund keeps surprises from becoming problems."]);
}
function yearReport(g) {
  const L = life(g), avgHappy = Math.round(g.happySum / 12);
  const savedOk = g.savedThisYear >= g.incomeThisYear * 0.1, noLate = g.lateThisYear === 0, happyOk = avgHappy >= 45;
  g.stars = (savedOk ? 1 : 0) + (noLate ? 1 : 0) + (happyOk ? 1 : 0);
  g.yearReport = ["You earned " + money(g.incomeThisYear) + " this year, and saved " + money(g.savedThisYear) + ".",
    noLate ? "Every bill was on time. Excellent!" : g.lateThisYear + " late payments this year. Try autopay next year.",
    "Your average happiness was " + avgHappy + " out of 100.", L.card ? "Your credit score is " + g.credit + "." : "",
    "Your " + L.bank + " has " + money(g.savings) + " toward " + L.goal.name + " (" + money(L.goal.cost) + ").",
    g.stars + " star" + (g.stars === 1 ? "" : "s") + " for the year! " + (g.stars === 3 ? "You're a money master!" : "Keep practicing, and you'll get there.")].filter(Boolean);
}
function finSummary(g) { const L = life(g); return L.name + ", " + MONTHS[Math.max(0, g.month - 1)] + " of year " + g.year + ". Checking " + money(g.checking) + ", " + L.bank + " " + money(g.savings) + (L.card ? ", card owed " + money(g.card) : "") + ", happiness " + g.happy + "."; }

// ---- Money School: lessons, Need or Want, and a quiz ------------------------------------------
var LESSONS = [
  ["Needs and wants", "A need is something you must have to live and be safe: food, a home, clothes, getting to school or work, and medicine. A want is something nice to have, like toys, games, eating out or a new phone. Pay for needs first."],
  ["Making a budget", "A budget is a plan for your money. Write down what you get, then decide how much goes to needs, wants and savings before you spend. A simple plan is 50, 30, 20: half for needs, 30 percent for wants, and 20 percent for savings."],
  ["Gross pay and net pay", "Gross pay is what you earn before taxes. Net pay is what you keep after taxes and other deductions. Make your budget from your net pay, because that's the money you really have."],
  ["Paying bills on time", "Bills have a due date. Paying late can cost a late fee and lower your credit score. Autopay pays a bill for you every month. Just keep enough money in checking to cover it."],
  ["Checking and savings", "A checking account is for spending and paying bills. A savings account is for money you want to keep. Savings accounts pay you interest, a little extra money, just for saving."],
  ["An emergency fund", "An emergency fund is savings for surprises, like a car repair or a doctor visit. Many experts suggest saving 3 to 6 months of bills. Start small: even a little each month adds up."],
  ["Credit cards and interest", "A credit card lets you borrow money to buy now and pay later. If you pay the whole balance every month, it costs nothing extra. If you don't, you pay interest, often more than 20 percent a year, so things cost much more."],
  ["Your credit score", "A credit score shows how well you pay back money you borrow. Paying on time and using only a small part of your card limit help your score. A good score makes it easier to rent a home or get a loan."],
  ["Subscriptions add up", "A subscription, like streaming, costs money every month. 15 dollars a month is 180 dollars a year! Check your subscriptions and cancel ones you don't use."],
  ["Spotting scams", "A scam is a trick to take your money. Warning signs: a prize you must pay for, someone rushing you, or a request to pay with gift cards. Never send money to strangers. Hang up and tell someone you trust."],
  ["Saving for a goal", "Pick a goal, like a bike or a laptop. Find out how much it costs, and how much you can save each month. Divide to see how many months it will take. Then watch your savings grow!"],
  ["Comparing prices", "Before you buy, compare prices. Store brands, buying used, and waiting for a sale can save a lot. Ask yourself: do I need this, or do I want it? Can I wait a week?"]
];
var NEED_OR_WANT = [["groceries", true], ["a video game", false], ["rent for your home", true], ["concert tickets", false], ["medicine from the doctor", true], ["a winter coat when you have none", true],
  ["a third pair of sneakers", false], ["the electric bill", true], ["candy", false], ["a bus pass to get to work", true], ["a new phone when yours works fine", false], ["soap and toothpaste", true],
  ["eating out every night", false], ["water for your home", true], ["a streaming subscription", false], ["school supplies", true], ["a fancy coffee every day", false], ["car insurance if you drive", true], ["a vacation", false], ["a doctor visit when you're sick", true]];
var MONEY_QUIZ = [
  ["What is a budget?", "a plan for your money", "a kind of bank", "a bill you pay every month"],
  ["What should you pay for first?", "needs, like food and rent", "wants, like games", "whatever is on sale"],
  ["What is net pay?", "the money you keep after taxes", "the money before taxes", "money from a fishing net"],
  ["What happens if you pay a bill late?", "you may pay a late fee", "it gets cheaper", "nothing ever"],
  ["What does autopay do?", "pays a bill for you every month", "gives you free money", "cancels your bills"],
  ["Why have an emergency fund?", "to pay for surprises", "to buy more games", "to pay higher interest"],
  ["If you pay your whole credit card balance each month, how much interest do you pay?", "none", "a lot", "half of what you bought"],
  ["Which is a sign of a scam?", "they want payment in gift cards", "a store receipt", "your paycheck"],
  ["Which helps your credit score?", "paying on time", "missing payments", "maxing out your card"],
  ["What is the 50, 30, 20 plan?", "50 percent needs, 30 wants, 20 savings", "50 percent wants, 30 needs, 20 fun", "spend 50 dollars a day"],
  ["A subscription costs 10 dollars a month. How much is that in a year?", "120 dollars", "10 dollars", "1,000 dollars"],
  ["You want a 60 dollar game and save 15 dollars a week. How many weeks?", "4 weeks", "2 weeks", "10 weeks"],
  ["What does a savings account pay you?", "interest", "late fees", "taxes"],
  ["Which is usually cheaper?", "the store brand", "the fancy brand", "the same thing delivered"],
  ["What is gross pay?", "pay before taxes", "pay after taxes", "money you spent"]
];
function newSchool(kind, seed) {
  const rng = makeRng(seed);
  if (kind === "sort") return { kind: kind, items: shuffle(rng, NEED_OR_WANT).slice(0, 10), i: 0, right: 0 };
  return { kind: "quiz", items: shuffle(rng, MONEY_QUIZ).slice(0, 10).map(q => { const opts = shuffle(rng, q.slice(1)); return { ask: q[0], opts: opts, answer: opts.indexOf(q[1]) }; }), i: 0, right: 0 };
}
// Answer: for "sort", true means "need"; for "quiz", the option number.
function schoolAnswer(sc, a) {
  const it = sc.items[sc.i]; let ok, say;
  if (sc.kind === "sort") { ok = a === it[1]; say = ok ? "Right! " + cap(it[0]) + " is a " + (it[1] ? "need." : "want.") : "Not quite. " + cap(it[0]) + " is a " + (it[1] ? "need." : "want."); }
  else { ok = a === it.answer; say = ok ? "Right!" : "Not quite. The answer is: " + it.opts[it.answer] + "."; }
  if (ok) sc.right++;
  sc.i++;
  return { ok: ok, say: say, done: sc.i >= sc.items.length };
}
function schoolStars(sc) { return sc.right >= 9 ? 3 : sc.right >= 7 ? 2 : sc.right >= 4 ? 1 : 0; }

var HELP_TEXT = `HOW TO PLAY SONA FINANCE

Sona Finance teaches you how to manage money. Choose a life: a kid with an
allowance, a teen with a part-time job, a college student, or an adult. Then
live one month at a time. Every screen talks, and nothing is timed. Penny the
piggy bank helps you.

EACH MONTH
Payday: see your pay before and after taxes.
Surprises: sometimes something happens, like a repair, a gift, or a scam.
Pay bills: pay each bill before its due day, or turn on autopay.
Buy necessities: food, getting around and more. Thrifty choices leave more
for savings and fun.
Wants: fun things. Buy some, skip some, or save up.
Savings and goal: save money, earn interest, and reach your goal.
Credit card: pay it all to avoid interest, or at least the minimum.
My budget plan: see the 50, 30, 20 plan for your pay.
End the month: get a report and a tip from Penny.

MONEY SCHOOL
Lessons read aloud, a Need or Want game, and a Money Quiz.

KEYS
Tab and the arrow keys move. Enter or Space chooses. 1 to 9 choose a button.
R repeats the screen. Escape goes back. F1 help, F2 voice, F3 sound effects,
F4 music.

SIGN IN AND SAVING
Make a player to save your game and lessons. It saves after every choice.

Sona Finance is free software under the GNU Affero General Public License,
version 3 or later. Copyright (C) 2026 Carol and Josh (jhdrummer3).
All characters, pictures and music are original. This is a game for
learning, not financial advice.`;
