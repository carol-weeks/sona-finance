// SPDX-License-Identifier: AGPL-3.0-or-later
// Sona Finance for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The rules, sounds and pictures are the same files the Linux app uses.
"use strict";
const NAME = "Sona Finance";
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const KEY = "sonafinance";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { if (!user) return; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { say("Could not save. The storage for this app may be full.", true); } }
const DEFAULTS = { speech: true, voices: true, rate: 1, sounds: true, effectsVolume: 90, music: true, musicVolume: 30, pictures: true, big: false, contrast: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; return s; }
let user = null, signedIn = false, S = fillSettings({}), guestGame = null, guestSchool = null;
const prof = () => user ? P.users[user] : null;
// The saved game and Money School progress of the player (or the guest).
function game() { const p = prof(); return p ? p.game || null : guestGame; }
function setGame(g) { const p = prof(); if (p) p.game = g; else guestGame = g; persist(); }
function school() { const p = prof(); if (p) return (p.school = p.school || { lessons: [], best: {} }); return (guestSchool = guestSchool || { lessons: [], best: {} }); }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}

// ---- Speech: the device's voice speaks every instruction (unless turned off).
let lastText = "", lastWho = null, alt = false;
function say(text, urgent, who) {
  if (!text) return;
  lastText = text; lastWho = who; alt = !alt;
  $("status").textContent = text + (alt ? "" : " ");
  if (!S.speech) return;
  const p = who && S.voices ? PEOPLE[who] : null;
  const rate = S.rate * (p ? p.rate : 1), pitch = Math.max(0.4, Math.min(2, 1 + (p ? p.pitch : 0) / 110));
  if (native && native.speakAs) native.speakAs(text, rate, pitch, "", !!urgent);
  else if (native && native.speak) native.speak(text, rate, !!urgent);
  else if (window.speechSynthesis) { if (urgent) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = rate; u.pitch = pitch; u.lang = "en-US"; speechSynthesis.speak(u); }
}
function hush() { if (native && native.stop) native.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---- Sound: effects made when first needed; tunes made in the background (a Web Worker).
let ac = null; const buffers = {}; let musicSrc = null, musicGain = null, song = null; const pending = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SK.SOUND_RATE }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function toBuffer(b) { const a = audio(); if (!a) return null; const buf = a.createBuffer(2, b.l.length, SK.SOUND_RATE); buf.copyToChannel(b.l, 0); buf.copyToChannel(b.r, 1); return buf; }
let worker = null;
try {
  const src = "var SKIT=(" + SonaSoundKit.toString() + ")();onmessage=function(e){var b=SKIT.makeMusic(e.data);postMessage({name:e.data,l:b.l,r:b.r},[b.l.buffer,b.r.buffer]);};";
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  worker.onmessage = e => { buffers["m:" + e.data.name] = toBuffer(e.data); delete pending[e.data.name]; if (song === e.data.name) { song = null; music(e.data.name); } };
} catch (e) { worker = null; }
function play(name, pan, vol) {
  if (!S.sounds) return; const a = audio(); if (!a) return;
  if (!buffers[name]) buffers[name] = toBuffer(SK.makeSound(name));
  if (!buffers[name]) return;
  const src = a.createBufferSource(); src.buffer = buffers[name];
  const g = a.createGain(); g.gain.value = (vol === undefined ? 1 : vol) * S.effectsVolume / 100;
  let node = src.connect(g);
  if (pan && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node = node.connect(p); }
  node.connect(a.destination); src.start();
}
function stopMusic() { if (musicSrc) { try { musicSrc.stop(); } catch (e) { /* already stopped */ } musicSrc = null; } }
function music(name) {
  if (song === name && musicSrc) return;
  stopMusic(); song = name;
  if (!name || !S.music) return;
  const a = audio(); if (!a) return;
  const b = buffers["m:" + name];
  if (!b) { if (worker) { if (!pending[name]) { pending[name] = 1; worker.postMessage(name); } } else setTimeout(() => { if (song === name) { buffers["m:" + name] = toBuffer(SK.makeMusic(name)); song = null; music(name); } }, 400); return; }
  musicSrc = a.createBufferSource(); musicSrc.buffer = b; musicSrc.loop = true;
  musicGain = a.createGain(); musicGain.gain.value = S.musicVolume / 100;
  musicSrc.connect(musicGain).connect(a.destination); musicSrc.start();
}
function refreshMusic() { const s = song; stopMusic(); song = null; music(s); }
function canvasPen(c) {
  const col = a => "rgb(" + a.map(v => Math.round(v * 255)).join(",") + ")";
  return {
    rect(x, y, w, h, a) { c.fillStyle = col(a); c.fillRect(x, y, w, h); },
    circle(x, y, r, a) { c.fillStyle = col(a); c.beginPath(); c.arc(x, y, Math.max(0.5, r), 0, 2 * Math.PI); c.fill(); },
    ring(x, y, r, a, w) { c.strokeStyle = col(a); c.lineWidth = w || 2; c.beginPath(); c.arc(x, y, Math.max(0.5, r), 0, 2 * Math.PI); c.stroke(); },
    line(x1, y1, x2, y2, a, w) { c.strokeStyle = col(a); c.lineWidth = w || 2; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); },
    poly(pts, a) { c.fillStyle = col(a); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); },
    text(s, x, y, size, a, align) { c.fillStyle = col(a); c.font = "bold " + Math.max(8, size) + "px sans-serif"; c.textAlign = align === "center" ? "center" : align === "right" ? "right" : "left"; c.fillText(s, x, y); }
  };
}
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); document.body.classList.toggle("nopic", !S.pictures); }

// ---- Building pages -----------------------------------------------------------------------
let backFn = null, pageId = "", numbered = [];
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); play("click", 0, 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
function page(id, title, kids, focus, back) {
  numbered = [];
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids) if (k) m.appendChild(k);
  document.title = title + " - " + NAME; (focus || h).focus(); window.scrollTo(0, 0);
}

// ---- Sign in ------------------------------------------------------------------------------------
function signInPage(first) {
  user = null; signedIn = false; music("title");
  const names = Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
  const people = names.map(n => btn(n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + (P.users[n].game ? finSummary(P.users[n].game) : "New player"), "Play as " + n));
  const fresh = btn("New player", () => newPlayerPage(), "Make a player to save your game");
  page("signin", "Who is playing today?", [p_(names.length ? "Choose your name. Your game, lessons and settings are saved for you." : "Make a new player to save your game, or play as a guest."),
    ...people, fresh, btn("Play as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage(() => signInPage()))], people[0] || fresh);
  say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new player, or play as a guest.", true, "penny");
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const inp = el("input", { type: "password", id: "pw", autocomplete: "current-password" });
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { play("wrong"); say("That password is not right. Try again.", true); inp.value = ""; inp.focus(); } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("password", "Password for " + n, [el("label", { for: "pw", text: "Password" }), inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage());
  say("Type the password for " + n + ", then press Sign in.", true, "penny");
}
function newPlayerPage(keepGuest) {
  const name = el("input", { type: "text", id: "nm", maxlength: "30", autocomplete: "off" }), pw = el("input", { type: "password", id: "p1" }), pw2 = el("input", { type: "password", id: "p2" });
  const make = btn("Make my player", async () => {
    const n = name.value.trim(); let err = "";
    if (!n) err = "Type your name first."; else if (Object.keys(P.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a player called " + n + "."; else if (pw.value !== pw2.value) err = "The two passwords are not the same.";
    if (err) { play("wrong"); say(err, true); return; }
    const salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : "";
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: fillSettings({}), game: keepGuest && !user ? guestGame : null, school: keepGuest && !user ? guestSchool : null };
    user = n; persist(); useProfile(n, true);
  });
  page("newplayer", "New player", [el("label", { for: "nm", text: "Your name" }), name, el("label", { for: "p1", text: "Password (you can leave it empty)" }), pw, el("label", { for: "p2", text: "Type the password again" }), pw2, make, btn("Back", () => signInPage())], name, () => signInPage());
  say("Let's make your player. Type your name. A password is only needed if you want one. Then press Make my player.", true, "penny");
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); S = u.settings; P.last = n; persist(); }
  else { S = fillSettings({}); guestGame = null; guestSchool = null; }
  applyLooks(); refreshMusic();
  homePage(n ? (fresh ? "Welcome, " + n + "! Your player is ready." : "Welcome back, " + n + "!") : "Hi there, guest! Your game won't be saved.");
}

// ---- Home ---------------------------------------------------------------------------------------
function homePage(greet) {
  music("title");
  const g = game(), kids = [];
  if (g) kids.push(p_(finSummary(g), "big"));
  const cont = g ? btn("Continue my life: " + LIVES[g.life].name, () => playPage(true)) : null;
  const fresh = btn(g ? "Start a new life" : "Start a life", lifePage);
  if (cont) kids.push(cont);
  kids.push(fresh, btn("Money School: lessons and games", schoolPage), btn("Sign in and save progress", accountPage), btn("Settings", settingsPage), btn("Help", () => helpPage(() => homePage())), btn(user ? "Sign out" : "Sign in", () => signInPage()));
  page("home", (user ? user + "'s " : "") + "Sona Finance", kids, cont || fresh, () => signInPage());
  say((greet ? greet + " " : "") + "This is Sona Finance, where you learn to manage money. " + (g ? "Choose Continue to go on with your life, or " : "Choose ") + "Start a life, or visit Money School.", true, "penny");
}
function lifePage() {
  const kids = LIFE_IDS.map((id, i) => { const L = LIVES[id]; return btn((i + 1) + ". " + L.name + ", " + L.ages, () => { setGame(newGame(id, (Date.now() ^ (Math.random() * 1e9)) >>> 0)); lastScreen = null; playPage(); }, "Income " + L.gross + " dollars a month" + (L.card ? ", with a credit card" : "") + ". Goal: " + L.goal.name); });
  page("life", "Choose a life", [p_("Pick the life you want to practice. You can start a different one any time." + (game() ? " Starting a new life replaces your current one." : ""))].concat(kids, [btn("Back", () => homePage())]), kids[0], () => homePage());
  numbered = kids;
  say("Choose a life: a kid with an allowance, a teen with a part-time job, a college student, or an adult with a full-time job.", true, "penny");
}

// ---- The game: every screen comes from finance.js -------------------------------------------------
let curScreen = null, lastScreen = null;
function playPage(resume, feedback) {
  const g = game(); if (!g) { lifePage(); return; }
  const sc = finScreen(g);
  if (sc.music) music(sc.music);
  const cv = el("canvas", { id: "money", "aria-hidden": "true" });
  const kids = [cv].concat(sc.lines.map(l => p_(l)));
  const btns = sc.buttons.map((b, i) => btn((i < 9 ? (i + 1) + ". " : "") + b.label, () => choose(b.id), b.about, (i < 9 ? (i + 1) + ", " : "") + b.label));
  kids.push.apply(kids, btns);
  kids.push(el("div", { cls: "row" }, [btn("Repeat", () => speakScreen(sc, ""), "Key R"), btn("Home", () => homePage(), "Key Escape. Your game is saved.")]));
  page("play", sc.title, kids, btns[0], () => homePage());
  numbered = btns.slice(0, 9);
  if (S.pictures) {
    const w = cv.clientWidth || 600, h = Math.round(Math.min(300, Math.max(200, w * 0.42))), r = window.devicePixelRatio || 1;
    cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + "px";
    const c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); finDraw(g, canvasPen(c), w, h, S.contrast);
  }
  curScreen = sc;
  // A new screen is read in full; the same screen again only says what changed.
  speakScreen(sc, feedback || "", sc.id === lastScreen && !resume && !!feedback);
  lastScreen = sc.id;
}
function speakScreen(sc, feedback, short) {
  const body = short ? "" : sc.title + ". " + sc.lines.join(" ");
  say(((feedback ? feedback + " " : "") + body).trim() || sc.title, true, sc.who || "penny");
}
function choose(id) {
  const g = game(); if (!g) return;
  const r = finAct(g, id);
  for (const s of r.sounds) play(s);
  setGame(g);
  playPage(false, r.say);
}

// ---- Money School -------------------------------------------------------------------------------
let quiz = null;
function schoolPage() {
  music("school");
  const sch = school();
  const kids = [btn("1. Lessons: " + sch.lessons.length + " of " + LESSONS.length + " read", lessonsPage), btn("2. Need or Want game" + (sch.best.sort ? ", best " + sch.best.sort + " of 10" : ""), () => startSchool("sort")),
    btn("3. Money Quiz" + (sch.best.quiz ? ", best " + sch.best.quiz + " of 10" : ""), () => startSchool("quiz"))];
  page("school", "Money School", [p_("Learn about money, then test what you know.")].concat(kids, [btn("Back", () => homePage())]), kids[0], () => homePage());
  numbered = kids;
  say("Money School. Read the lessons, play Need or Want, or take the Money Quiz.", true, "penny");
}
function lessonsPage() {
  const sch = school();
  const kids = LESSONS.map((l, i) => btn((i < 9 ? (i + 1) + ". " : "") + l[0] + (sch.lessons.indexOf(i) >= 0 ? ", read" : ""), () => {
    if (sch.lessons.indexOf(i) < 0) { sch.lessons.push(i); persist(); }
    play("page"); say(l[0] + ". " + l[1], true, "penny");
  }, l[1].split(". ")[0] + "."));
  page("lessons", "Lessons", [p_("Choose a lesson to hear it. Its words also appear at the bottom.")].concat(kids, [btn("Back", schoolPage)]), kids[0], schoolPage);
  numbered = kids.slice(0, 9);
  say("Lessons. Choose one to hear it.", true, "penny");
}
function startSchool(kind) { quiz = newSchool(kind, (Date.now() ^ (Math.random() * 1e9)) >>> 0); quizPage(""); }
function quizPage(feedback) {
  const q = quiz, it = q.items[q.i];
  let ask, opts;
  if (q.kind === "sort") { ask = "Is " + it[0] + " a need or a want?"; opts = [["1. Need", true], ["2. Want", false]]; }
  else { ask = it.ask; opts = it.opts.map((o, i) => [(i + 1) + ". " + o, i]); }
  const btns = opts.map(o => btn(o[0], () => answer(o[1])));
  page("quiz", (q.kind === "sort" ? "Need or Want" : "Money Quiz") + ": " + (q.i + 1) + " of " + q.items.length, [p_(ask, "big")].concat(btns, [btn("Back", schoolPage)]), btns[0], schoolPage);
  numbered = btns;
  say((feedback ? feedback + " " : "") + "Question " + (q.i + 1) + ". " + ask + " " + opts.map(o => o[0] + ".").join(" "), true, "penny");
}
function answer(a) {
  const q = quiz, r = schoolAnswer(q, a);
  play(r.ok ? "right" : "wrong");
  if (!r.done) { quizPage(r.say); return; }
  const st = schoolStars(q), sch = school(); sch.best[q.kind] = Math.max(sch.best[q.kind] || 0, q.right); persist();
  play(st >= 2 ? "fanfare" : "chime"); music("celebrate");
  const again = btn("Play again", () => startSchool(q.kind));
  const text = r.say + " You got " + q.right + " out of " + q.items.length + ". " + (st ? st + " star" + (st === 1 ? "" : "s") + "!" : "Keep practicing!");
  page("quizdone", "All done!", [p_(text, "big"), again, btn("Money School", schoolPage), btn("Home", () => homePage())], again, schoolPage);
  say(text, true, "penny");
}

// ---- Sign in and save progress, settings, help ------------------------------------------------------
function accountPage() {
  const g = game(), kids = []; let text;
  if (user) {
    text = "You are signed in as " + user + ". Your game saves by itself after every choice." + (g ? " " + finSummary(g) : "");
    kids.push(p_(text), btn("Save now", () => { persist(); play("coins"); say("Saved! Your game is safe.", true, "penny"); }), btn("Change my password", passwordPage), btn("Switch player", () => signInPage()), btn("Make a new player", () => newPlayerPage()));
  } else {
    text = "You are playing as a guest, so your game is not saved yet. Make a player to keep it.";
    kids.push(p_(text), btn("Make a player and keep my game", () => newPlayerPage(true)), btn("Sign in", () => signInPage()));
  }
  kids.push(btn("Back", () => homePage()));
  page("account", "Sign in and save progress", kids, kids[1], () => homePage());
  say("Sign in and save progress. " + text, true, "penny");
}
function passwordPage() {
  const u = P.users[user], old = el("input", { type: "password", id: "op" }), p1 = el("input", { type: "password", id: "np1" }), p2 = el("input", { type: "password", id: "np2" });
  const go = async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { play("wrong"); say("The old password is not right.", true); return; }
    if (p1.value !== p2.value) { play("wrong"); say("The two new passwords are not the same.", true); return; }
    u.salt = p1.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : ""; u.hash = u.salt ? await hashPin(p1.value, u.salt) : "";
    persist(); say(u.salt ? "Your new password is saved." : "Your password is removed.", true, "penny"); accountPage();
  };
  page("password2", "Change my password", (u.salt ? [el("label", { for: "op", text: "Old password" }), old] : []).concat([el("label", { for: "np1", text: "New password (empty for none)" }), p1, el("label", { for: "np2", text: "Type the new password again" }), p2, btn("Change password", go), btn("Back", accountPage)]), u.salt ? old : p1, accountPage);
  say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true, "penny");
}
function settingsPage() {
  const save = () => { persist(); applyLooks(); };
  const check = (label, key, after) => { const id = "s_" + key, c = el("input", { type: "checkbox", id: id }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; save(); if (after) after(); play("click"); }); return el("label", { for: id }, [c, document.createTextNode(" " + label)]); };
  const range = (label, key, lo, hi, step, after) => { const id = "s_" + key, r = el("input", { type: "range", id: id, min: String(lo), max: String(hi), step: String(step) }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); save(); if (after) after(); }); return el("label", { for: id }, [document.createTextNode(label + " "), r]); };
  const first = check("Voice (every screen is read aloud)", "speech");
  page("settings", "Settings", [first, check("Character voices", "voices"), range("Voice speed", "rate", 0.5, 2, 0.1),
    check("Sound effects", "sounds"), range("Effects volume", "effectsVolume", 0, 100, 5), check("Music", "music", refreshMusic), range("Music volume", "musicVolume", 0, 100, 5, () => { if (musicGain) musicGain.gain.value = S.musicVolume / 100; }),
    check("Show pictures", "pictures"), check("Large text", "big"), check("High contrast", "contrast"),
    p_(user ? "Settings are saved for " + user + "." : "You are a guest: settings are not saved."), btn("Back", () => homePage())], first.querySelector("input"), () => homePage());
  say("Settings. Voice, sounds, music, pictures and text size.", true, "penny");
}
function helpPage(back) {
  const b = btn("Back", back);
  page("help", "Help", HELP_TEXT.split("\n\n").map(t => el("p", { cls: "pagetext", text: t.replace(/\n(?=[a-z(])/g, " ") })).concat([b]), null, back);
  say("Help. " + HELP_TEXT.split("\n\n").slice(1, 3).join(" "), true, "penny");
}

// ---- Keys (Windows, or a keyboard on a phone or tablet) ---------------------------------------------------
document.addEventListener("keydown", e => {
  wakeUp();
  if (e.key === "Escape") { hush(); if (backFn) { e.preventDefault(); backFn(); } return; }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(signedIn ? () => homePage() : () => signInPage()); return; }
  if (e.key === "F2") { e.preventDefault(); S.speech = !S.speech; persist(); if (!S.speech) hush(); $("status").textContent = S.speech ? "Voice on." : "Voice off."; if (S.speech) say("Voice on.", true); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (e.key === "F4") { e.preventDefault(); S.music = !S.music; persist(); refreshMusic(); say(S.music ? "Music on." : "Music off.", true); return; }
  const ae = document.activeElement;
  if (ae && /INPUT|SELECT/.test(ae.tagName) && ae.type !== "checkbox" && ae.type !== "range") return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // 1 to 9 press the numbered buttons; R repeats.
  if (/^[1-9]$/.test(e.key) && numbered[+e.key - 1]) { e.preventDefault(); numbered[+e.key - 1].click(); return; }
  if (e.key === "r" || e.key === "R") { if (pageId === "play" && curScreen) speakScreen(curScreen, ""); else if (lastText) say(lastText, true, lastWho); }
});
// Phone browsers only speak after the first touch or key, so the first one repeats the welcome.
let firstTouch = true;
function wakeUp() { audio(); if (firstTouch) { firstTouch = false; if (!native && pageId === "signin" && lastText) say(lastText, true, lastWho); } }
document.addEventListener("pointerdown", wakeUp, { once: true });
// Android: the Back button, and leaving the app.
window.appBack = () => { if (backFn) { hush(); backFn(); return true; } return false; };
window.appPause = () => { persist(); stopMusic(); song = null; };

applyLooks();
signInPage(true);
