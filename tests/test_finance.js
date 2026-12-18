// SPDX-License-Identifier: AGPL-3.0-or-later
// Sona Finance tests: a careful player earns 3 stars in every life, a random
// player never breaks the game, Money School works, and sounds are 24-bit 48 kHz stereo.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const W = path.join(__dirname, "..", "www");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(["finance.js", "sounds.js", "draw.js"].map(f => fs.readFileSync(path.join(W, f), "utf8")).join("\n;\n") +
  "\n;this.A={LIVES,LIFE_IDS,LESSONS,newGame,finScreen,finAct,finDraw,finSummary,newSchool,schoolAnswer,schoolStars,makeRng,SK};", ctx);
const A = ctx.A; let fails = 0;
const bad = m => { fails++; if (fails < 30) console.log("FAIL " + m); };
const pen = { rect() {}, circle() {}, ring() {}, line() {}, poly() {}, text(s) { if (/undefined|NaN/.test(String(s))) bad("drawn " + s); } };
function check(sc, g) {
  const all = [sc.title].concat(sc.lines, sc.buttons.map(b => b.label + " " + (b.about || ""))).join(" | ");
  if (/undefined|NaN|\[object/.test(all)) bad("text in " + g.life + " " + sc.id + ": " + all.slice(0, 200));
  if (!sc.buttons.length) bad("no buttons on " + sc.id);
  if (new Set(sc.buttons.map(b => b.id)).size !== sc.buttons.length) bad("duplicate button on " + sc.id);
}
function press(g, id) { const sc = A.finScreen(g); if (!sc.buttons.some(b => b.id === id)) { bad("no button " + id + " on " + sc.id + " (" + sc.buttons.map(b => b.id).join(",") + ")"); return null; } const r = A.finAct(g, id); if (/undefined|NaN/.test(r.say)) bad("said " + r.say); return r; }
function has(g, id) { return A.finScreen(g).buttons.some(b => b.id === id); }
let months = 0;
for (const life of A.LIFE_IDS) {
  const g = A.newGame(life, 42);
  check(A.finScreen(g), g); press(g, "begin");
  for (let m = 0; m < 24; m++) {
    check(A.finScreen(g), g); press(g, "hub");
    if (A.finScreen(g).id === "surprise") { const ids = A.finScreen(g).buttons.map(b => b.id); press(g, ids.indexOf("sur:ignore") >= 0 ? "sur:ignore" : ids.indexOf("sur:save") >= 0 ? "sur:save" : ids.indexOf("sur:cheap") >= 0 ? "sur:cheap" : ids.indexOf("sur:checking") >= 0 && g.checking >= g.surprise.cost ? "sur:checking" : ids.indexOf("sur:savings") >= 0 ? "sur:savings" : "sur:card"); }
    // Bills, then the card minimum.
    if (has(g, "bills")) { press(g, "bills"); for (let k = 0; k < 20; k++) { const p = A.finScreen(g).buttons.find(b => /^pay:/.test(b.id)); if (!p) break; press(g, p.id); press(g, has(g, "bp:checking") && g.checking >= g.bills[g.sel].amount ? "bp:checking" : "bp:savings"); } if (has(g, "cardmin")) press(g, "cardmin"); press(g, "hub"); }
    // Thrifty needs.
    press(g, "needs"); for (const n of A.LIVES[life].needs) { if (!has(g, "need:" + n.id)) continue; press(g, "need:" + n.id); press(g, "opt:0"); press(g, "np:checking"); } press(g, "hub");
    // One affordable want.
    press(g, "wants"); const wb = A.finScreen(g).buttons.filter(b => /^want:/.test(b.id)).map(b => b.id);
    for (const id of wb) { const o = g.offers[+id.split(":")[1]]; press(g, id); if (!o.sub && o.cost <= g.checking * 0.25) { press(g, "wp:checking"); break; } press(g, "skip"); }
    press(g, "hub");
    // Save about 15 percent.
    press(g, "save"); for (let k = 0; k < 6; k++) { const d = A.finScreen(g).buttons.filter(b => /^dep:/.test(b.id)).pop(); if (!d || g.log.saved >= g.log.net * 0.15 || g.checking - +d.id.split(":")[1] < 0) break; press(g, d.id); } press(g, "hub");
    if (has(g, "cardscr")) { press(g, "cardscr"); if (has(g, "cpay:all")) press(g, "cpay:all"); press(g, "hub"); }
    press(g, "budget"); press(g, "hub");
    A.finDraw(g, pen, 800, 300, false);
    press(g, "end"); months++;
    if (A.finScreen(g).id !== "report") bad("no report for " + life + ": " + A.finScreen(g).id);
    check(A.finScreen(g), g);
    if (g.month === 12) { press(g, "yearend"); if (g.stars !== 3) bad(life + " careful player got " + g.stars + " stars: " + g.yearReport.join(" ")); }
    press(g, "next");
  }
  if (g.late) bad(life + " careful player was late " + g.late + " times");
  if (life === "adult") console.log("Adult after 2 careful years: " + A.finSummary(g));
}
// A random player.
for (const life of A.LIFE_IDS) for (let seed = 1; seed <= 3; seed++) {
  const g = A.newGame(life, seed), rng = A.makeRng(seed * 99);
  for (let i = 0; i < 3000; i++) { const sc = A.finScreen(g); check(sc, g); const b = sc.buttons[Math.floor(rng() * sc.buttons.length)]; const r = A.finAct(g, b.id); if (/undefined|NaN/.test(r.say)) bad("said " + r.say); if (i % 100 === 0) A.finDraw(g, pen, 600, 300, true); }
  if (g.month + (g.year - 1) * 12 < 6) bad("random player stuck in " + life + " at " + A.finScreen(g).id);
}
// Money School.
for (const kind of ["sort", "quiz"]) { const sc = A.newSchool(kind, 7); while (sc.i < sc.items.length) { const it = sc.items[sc.i]; A.schoolAnswer(sc, kind === "sort" ? it[1] : it.answer); } if (A.schoolStars(sc) !== 3) bad("school " + kind); }
let sounds = 0;
for (const n of A.SK.SOUND_NAMES) { const b = A.SK.makeSound(n); let pk = 0; for (const v of b.l) pk = Math.max(pk, Math.abs(v)); if (pk < 0.02) bad("silent " + n); sounds++; }
for (const n of A.SK.MUSIC_NAMES) A.SK.makeMusic(n);
const v = new DataView(A.SK.wavBytes(A.SK.makeSound("register")).buffer);
if (v.getUint16(22, true) !== 2 || v.getUint32(24, true) !== 48000 || v.getUint16(34, true) !== 24) bad("wav format");
console.log(months + " careful months in 4 lives, 12 random games, " + A.LESSONS.length + " lessons, " + sounds + " sounds, " + A.SK.MUSIC_NAMES.length + " tunes. " + (fails ? fails + " problems." : "All good."));
process.exit(fails ? 1 : 0);
