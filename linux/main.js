// SPDX-License-Identifier: AGPL-3.0-or-later
// Sona Finance for Linux: GTK 3, run with GJS. Copyright (C) 2026 Carol and Josh (jhdrummer3).
// A game that teaches how to manage money, for blind and sighted players. The
// rules, sounds and pictures are shared with the phone, Windows and web app (in ../www).
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
imports.gi.versions.Atk = "1.0";
const { Gtk, Gdk, GLib, Gio, Atk } = imports.gi;
const Cairo = imports.cairo;
const System = imports.system;
let Gst = null;
try { imports.gi.versions.Gst = "1.0"; Gst = imports.gi.Gst; Gst.init(null); } catch (e) { Gst = null; }

const APP_ID = "org.sona.Finance";
const NAME = "Sona Finance";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.getenv("SONA_FINANCE_WWW") || GLib.build_filenamev([HERE, "..", "www"]);
const SILENT = !!GLib.getenv("SONA_FINANCE_SILENT");   // tests: no speech, no sound
function readText(path) { const [, bytes] = GLib.file_get_contents(path); return new TextDecoder().decode(bytes); }
const NS = (0, eval)(["finance.js", "sounds.js", "draw.js"].map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") +
  "\n;({ VERSION, PEOPLE, LIVES, LIFE_IDS, LESSONS, HELP_TEXT, newGame, finScreen, finAct, finDraw, finSummary, newSchool, schoolAnswer, schoolStars, makeRng, SK })");

// ---- Settings and players ---------------------------------------------------------------
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), "sona-finance"]);
const PROFILES = GLib.build_filenamev([CONFIG_DIR, "profiles.json"]);
const DEFAULTS = { speech: true, speakMenus: null, voices: true, rate: 165, sounds: true, effectsVolume: 90, music: true, musicVolume: 30,
  pictures: true, large: false, contrast: false };
function loadStore() { try { const st = JSON.parse(readText(PROFILES)); st.users = st.users || {}; return st; } catch (e) { return { last: null, users: {} }; } }
function saveStore(st) { try { GLib.mkdir_with_parents(CONFIG_DIR, 0o700); GLib.file_set_contents(PROFILES, JSON.stringify(st, null, 1)); GLib.chmod(PROFILES, 0o600); } catch (e) { /* not saved */ } }
function hashPin(pin, salt) { return GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, salt + ":" + pin, -1); }
function screenReaderRunning() { try { const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca"); return parseInt(new TextDecoder().decode(out), 10) > 0; } catch (e) { return false; } }
function fillSettings(s) {
  s = s || {};
  for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k];
  for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k];
  // Instructions are always spoken (unless the voice is off). Reading each button
  // as you move is on, unless a screen reader already does that.
  if (s.speakMenus === null) s.speakMenus = !screenReaderRunning();
  return s;
}

// ---- Speech and sound ---------------------------------------------------------------------
class Speaker {
  constructor() { this.pipe = null; this.proc = null; if (SILENT) return; try { this.proc = Gio.Subprocess.new(["python3", GLib.build_filenamev([HERE, "speak_helper.py"])], Gio.SubprocessFlags.STDIN_PIPE); this.pipe = this.proc.get_stdin_pipe(); } catch (e) { this.proc = null; } }
  send(line) { if (!this.pipe) return; try { this.pipe.write_all(new TextEncoder().encode(line + "\n"), null); } catch (e) { this.pipe = null; } }
  say(text, urgent, rate, pitch) { this.send("SAY " + Math.round(rate || 165) + " " + (urgent ? 1 : 0) + " " + Math.round(pitch || 0) + " " + String(text).replace(/\s+/g, " ")); }
  stop() { this.send("STOP"); }
  close() { this.stop(); if (this.proc) this.proc.force_exit(); }
}
class Audio {
  constructor(settings) {
    this.settings = settings; this.playing = new Set(); this.musicBin = null; this.song = null; this.wait = 0;
    this.dir = GLib.build_filenamev([GLib.get_user_cache_dir(), "sona-finance", "sounds-" + NS.VERSION]);
    this.ok = Gst !== null && Gst.ElementFactory.find("playbin") !== null;
    this.pan = this.ok && Gst.ElementFactory.find("audiopanorama") !== null;
    if (this.ok) { if (SILENT) this.ok = false; try { this.maker = Gio.Subprocess.new(["gjs", GLib.build_filenamev([HERE, "makesounds.js"]), this.dir, WWW], Gio.SubprocessFlags.NONE); } catch (e) { this.maker = null; } }
  }
  path(name) { return GLib.build_filenamev([this.dir, name + ".wav"]); }
  has(name) { return GLib.file_test(this.path(name), GLib.FileTest.EXISTS); }
  bin(name, pan, vol) {
    const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return null;
    pb.set_property("uri", GLib.filename_to_uri(this.path(name), null)); pb.set_property("volume", Math.max(0, Math.min(1.5, vol)));
    if (this.pan && pan) { const p = Gst.ElementFactory.make("audiopanorama", null); p.set_property("panorama", Math.max(-1, Math.min(1, pan))); pb.set_property("audio-filter", p); }
    return pb;
  }
  play(name, pan, vol) {
    if (!this.ok || !this.settings.sounds || this.playing.size > 20 || !this.has(name)) return;
    const pb = this.bin(name, pan || 0, (vol === undefined ? 1 : vol) * this.settings.effectsVolume / 100); if (!pb) return;
    const bus = pb.get_bus(); bus.add_signal_watch();
    bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) { pb.set_state(Gst.State.NULL); bus.remove_signal_watch(); this.playing.delete(pb); } });
    this.playing.add(pb); pb.set_state(Gst.State.PLAYING);
  }
  music(name) {
    if (!this.ok) return;
    if (this.song === name && this.musicBin) return;
    this.stopMusic(); this.song = name;
    if (!name || !this.settings.music) return;
    if (!this.has("music_" + name)) { if (!this.wait) this.wait = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 700, () => { this.wait = 0; const s = this.song; this.song = null; if (s) this.music(s); return false; }); return; }
    const pb = this.bin("music_" + name, 0, this.settings.musicVolume / 100); if (!pb) return;
    const bus = pb.get_bus(); bus.add_signal_watch();
    bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS) pb.seek_simple(Gst.Format.TIME, Gst.SeekFlags.FLUSH, 0); });
    this.musicBin = pb; this.musicBus = bus; pb.set_state(Gst.State.PLAYING);
  }
  musicVolume() { if (this.musicBin) this.musicBin.set_property("volume", this.settings.musicVolume / 100); }
  stopMusic() { if (this.musicBin) { this.musicBin.set_state(Gst.State.NULL); this.musicBus.remove_signal_watch(); this.musicBin = null; } }
  refreshMusic() { const s = this.song; this.stopMusic(); this.song = null; if (s) this.music(s); }
  stopAll() { for (const pb of this.playing) pb.set_state(Gst.State.NULL); this.playing.clear(); this.stopMusic(); if (this.maker) this.maker.force_exit(); }
}
function cairoPen(cr) {
  const set = c => cr.setSourceRGB(c[0], c[1], c[2]);
  return {
    rect(x, y, w, h, c) { set(c); cr.rectangle(x, y, w, h); cr.fill(); },
    circle(x, y, r, c) { set(c); cr.newSubPath(); cr.arc(x, y, Math.max(0.5, r), 0, 2 * Math.PI); cr.fill(); },
    ring(x, y, r, c, w) { set(c); cr.setLineWidth(w || 2); cr.newSubPath(); cr.arc(x, y, Math.max(0.5, r), 0, 2 * Math.PI); cr.stroke(); },
    line(x1, y1, x2, y2, c, w) { set(c); cr.setLineWidth(w || 2); cr.setLineCap(Cairo.LineCap.ROUND); cr.moveTo(x1, y1); cr.lineTo(x2, y2); cr.stroke(); },
    poly(pts, c) { set(c); cr.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) cr.lineTo(p[0], p[1]); cr.closePath(); cr.fill(); },
    text(s, x, y, size, c, align) { set(c); cr.selectFontFace("Sans", Cairo.FontSlant.NORMAL, Cairo.FontWeight.BOLD); cr.setFontSize(Math.max(8, size)); const ext = cr.textExtents(s); cr.moveTo(align === "center" ? x - ext.width / 2 : align === "right" ? x - ext.width : x, y); cr.showText(s); }
  };
}

// ---- The window --------------------------------------------------------------------------------
class Win {
  constructor(app) {
    this.store = loadStore(); this.user = null; this.signedIn = false;
    this.settings = fillSettings({});
    this.speaker = new Speaker(); this.audio = new Audio(this.settings);
    this.rng = NS.makeRng ? NS.makeRng(Date.now() & 0xffffffff) : null;
    this.win = new Gtk.ApplicationWindow({ application: app, title: NAME, default_width: 1000, default_height: 760 });
    this.css = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    const outer = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
    this.stack = new Gtk.Stack({ vexpand: true });
    this.status = new Gtk.Label({ label: "", wrap: true, xalign: 0, margin: 8, selectable: true });
    this.status.get_style_context().add_class("status");
    outer.pack_start(this.stack, true, true, 0); outer.pack_start(this.status, false, false, 0);
    this.win.add(outer);
    this.held = new Set();
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev));
    this.win.connect("key-release-event", (_w, ev) => this.onKeyUp(ev));
    this.win.connect("set-focus", (_w, widget) => this.onFocus(widget));
    this.win.connect("delete-event", () => { this.quit(); return false; });
    this.applyStyle();
    this.signInPage(true);
    this.win.show_all();
  }
  say(text, urgent, who) {
    if (!text) return;
    this.lastText = text; this.lastWho = who; this.status.set_text(text);
    if (!this.settings.speech) return;
    const p = who && this.settings.voices ? NS.PEOPLE[who] : null;
    this.speaker.say(text, urgent, this.settings.rate * (p ? p.rate : 1), p ? p.pitch : 0);
  }
  name(widget, name, desc) {
    const acc = widget.get_accessible();
    if (acc) { if (name) Atk.Object.prototype.set_name.call(acc, name); if (desc) Atk.Object.prototype.set_description.call(acc, desc); }
    if (desc) widget.set_tooltip_text(desc);
    return widget;
  }
  button(label, fn, desc, spoken) {
    const b = Gtk.Button.new_with_mnemonic(label);
    b.connect("clicked", () => { this.audio.play("click", 0, 0.5); fn(); });
    this.name(b, spoken || label.replace(/_/g, ""), desc);
    return b;
  }
  label(text, cls) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0 }); if (cls) l.get_style_context().add_class(cls); return l; }
  page(id, title, widgets, focus) {
    this.numbered = null;
    const old = this.stack.get_child_by_name(id); if (old) this.stack.remove(old);
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin: 18 });
    box.pack_start(this.label(title, "title"), false, false, 0);
    for (const w of widgets) box.pack_start(w, false, false, 0);
    const scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER }); scroll.add(box);
    this.stack.add_named(scroll, id); scroll.show_all(); this.stack.set_visible_child_name(id);
    this.pageId = id; this.win.set_title(title + " - " + NAME);
    if (focus) { this.quiet = true; focus.grab_focus(); this.quiet = false; }
  }
  onFocus(widget) {
    if (!widget || this.quiet || !this.settings.speech || !this.settings.speakMenus) return;
    const acc = widget.get_accessible(); let text = acc ? Atk.Object.prototype.get_name.call(acc) || "" : "";
    if (widget instanceof Gtk.CheckButton) text += widget.get_active() ? ", on" : ", off";
    if (widget instanceof Gtk.Scale) text += ", " + Math.round(widget.get_value());
    const desc = acc ? Atk.Object.prototype.get_description.call(acc) : ""; if (desc) text += ". " + desc;
    if (text) { this.audio.play("click", 0, 0.3); this.speaker.say(text, true, this.settings.rate); }
  }
  applyStyle() {
    const size = this.settings.large ? 24 : 17;
    const colors = this.settings.contrast
      ? "window, scrolledwindow, viewport, box, label { background: #000; color: #fff; } button { background: #000; color: #ff0; border: 3px solid #ff0; } button:focus { background: #ff0; color: #000; } button label { background: transparent; color: inherit; }"
      : "window, viewport { background: #fff4e6; } button { background: #fffaf2; border: 2px solid #a0522d; border-radius: 14px; } button:focus { background: #ffd8a8; outline: 4px solid #1c71d8; } .status { background: #f3e3d0; }";
    this.css.load_from_data(`* { font-size: ${size}px; } .title { font-size: ${size + 10}px; font-weight: bold; } button { padding: 10px; } .big { font-size: ${size + 4}px; font-weight: bold; } ${colors}`);
  }
  persist() { if (this.user) saveStore(this.store); }
  profile() { return this.user ? this.store.users[this.user] : null; }
  // The saved game and Money School progress of the player (or the guest).
  game() { const p = this.profile(); return p ? p.game || null : this.guestGame || null; }
  setGame(g) { const p = this.profile(); if (p) p.game = g; else this.guestGame = g; this.persist(); }
  school() { const p = this.profile(); const o = p ? (p.school = p.school || { lessons: [], best: {} }) : (this.guestSchool = this.guestSchool || { lessons: [], best: {} }); return o; }
  entry(labelText, secret) {
    const box = new Gtk.Box({ spacing: 8 }), e = new Gtk.Entry({ visibility: !secret }), l = Gtk.Label.new_with_mnemonic(labelText);
    l.set_mnemonic_widget(e); this.name(e, labelText.replace(/_/g, "").replace(/:$/, ""));
    box.pack_start(l, false, false, 0); box.pack_start(e, true, true, 0); return [box, e];
  }
  // ---- sign in
  signInPage(first) {
    this.signedIn = false; this.audio.music("title");
    const names = Object.keys(this.store.users).sort((a, b) => (b === this.store.last) - (a === this.store.last) || a.localeCompare(b));
    const people = names.map(n => this.button(n.replace(/_/g, "__"), () => this.signIn(n), (this.store.users[n].salt ? "Has a password. " : "") + (this.store.users[n].game ? NS.finSummary(this.store.users[n].game) : "New player"), "Play as " + n));
    const fresh = this.button("_New player", () => this.newProfilePage(), "Make a player to save your game");
    this.page("signin", "Who is playing today?", [this.label(names.length ? "Choose your name. Your game, lessons and settings are saved for you." : "Make a new player to save your game, or play as a guest."),
      ...people, fresh, this.button("Play as a _guest", () => this.useProfile(null), "Nothing is saved"), this.button("_Help", () => this.helpPage(() => this.signInPage())), this.button("_Quit", () => this.quit())], people[0] || fresh);
    this.audio.play("door");
    this.say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new player, or play as a guest. Use Tab or the arrow keys to move, and Enter to choose. Press F1 for help.", false, "penny");
  }
  signIn(name) {
    const u = this.store.users[name]; if (!u.salt) { this.useProfile(name); return; }
    const [box, e] = this.entry("_Password:", true);
    const ok = this.button("_Sign in", () => { if (hashPin(e.get_text(), u.salt) === u.hash) this.useProfile(name); else { this.audio.play("wrong"); this.say("That password is not right. Try again.", true); e.set_text(""); e.grab_focus(); } });
    e.connect("activate", () => ok.clicked());
    this.page("password", "Password for " + name, [box, ok, this.button("_Back", () => this.signInPage())], e);
    this.say("Type the password for " + name + ", then press Enter.", true, "penny");
  }
  newProfilePage(keepGuest) {
    const [nb, name] = this.entry("_Name:", false), [pb, pin] = this.entry("_Password (you can leave it empty):", true), [pb2, pin2] = this.entry("_Type the password again:", true);
    const make = this.button("_Make my player", () => {
      const n = name.get_text().trim(); let err = "";
      if (!n) err = "Type your name first."; else if (n.length > 30) err = "Use a shorter name, 30 letters or fewer.";
      else if (Object.keys(this.store.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a player called " + n + ".";
      else if (pin.get_text() !== pin2.get_text()) err = "The two passwords are not the same.";
      if (err) { this.audio.play("wrong"); this.say(err, true); return; }
      const salt = pin.get_text() ? GLib.uuid_string_random() : "";
      this.store.users[n] = { salt: salt, hash: salt ? hashPin(pin.get_text(), salt) : "", settings: fillSettings({}), game: keepGuest && !this.user ? this.guestGame || null : null, school: keepGuest && !this.user ? this.guestSchool || null : null };
      this.useProfile(n, true);
    });
    this.page("newprofile", "New player", [nb, pb, pb2, make, this.button("_Back", () => this.signInPage())], name);
    this.say("Let's make your player. Type your name. A password is only needed if you want one. Then press Make my player.", true, "penny");
  }
  useProfile(name, fresh) {
    this.user = name; this.signedIn = true;
    if (name) { const u = this.store.users[name]; u.settings = fillSettings(u.settings); this.settings = u.settings; this.store.last = name; saveStore(this.store); }
    else { this.settings = fillSettings({}); this.guestGame = null; this.guestSchool = null; }
    this.audio.settings = this.settings; this.audio.refreshMusic(); this.applyStyle();
    this.homePage(name ? (fresh ? "Welcome, " + name + "! Your player is ready." : "Welcome back, " + name + "!") : "Hi there, guest! Your game won't be saved.");
  }
  // ---- home
  homePage(greet) {
    this.audio.music("title");
    const g = this.game(), items = [];
    if (g) items.push(this.label(NS.finSummary(g), "big"));
    const cont = g ? this.button("_Continue my life: " + NS.LIVES[g.life].name, () => this.playPage(true)) : null;
    const fresh = this.button(g ? "Start a _new life" : "_Start a life", () => this.lifePage());
    if (cont) items.push(cont);
    items.push(fresh, this.button("Money _School: lessons and games", () => this.schoolPage()), this.button("Sign _in and save progress", () => this.accountPage()),
      this.button("Se_ttings", () => this.settingsPage()), this.button("_Help", () => this.helpPage(() => this.homePage())), this.button(this.user ? "Sign _out" : "Sign in", () => this.signInPage()), this.button("_Quit", () => this.quit()));
    this.page("home", (this.user ? this.user + "'s " : "") + "Sona Finance", items, cont || fresh);
    this.say((greet ? greet + " " : "") + "This is Sona Finance, where you learn to manage money. " + (g ? "Choose Continue to go on with your life, or " : "Choose ") + "Start a life, or visit Money School.", true, "penny");
  }
  lifePage() {
    const items = NS.LIFE_IDS.map((id, i) => { const L = NS.LIVES[id]; return this.button("_" + (i + 1) + " " + L.name + ", " + L.ages, () => { this.setGame(NS.newGame(id, Date.now() & 0x7fffffff)); this.lastScreen = null; this.playPage(); }, "Income " + L.gross + " dollars a month" + (L.card ? ", with a credit card" : "") + ". Goal: " + L.goal.name); });
    items.push(this.button("_Back", () => this.homePage()));
    this.numbered = null; this.page("life", "Choose a life", [this.label("Pick the life you want to practice. You can start a different one any time." + (this.game() ? " Starting a new life replaces your current one." : ""))].concat(items), items[0]);
    this.numbered = items.slice(0, 4);
    this.say("Choose a life: a kid with an allowance, a teen with a part-time job, a college student, or an adult with a full-time job.", true, "penny");
  }
  // ---- the game: every screen comes from finance.js
  playPage(resume, feedback) {
    const g = this.game(); if (!g) { this.lifePage(); return; }
    const sc = NS.finScreen(g);
    if (sc.music) this.audio.music(sc.music);
    const da = new Gtk.DrawingArea({ height_request: 240, hexpand: true });
    da.connect("draw", (_w, cr) => { if (this.settings.pictures) NS.finDraw(g, cairoPen(cr), da.get_allocated_width(), da.get_allocated_height(), this.settings.contrast); cr.$dispose(); return false; });
    const lines = sc.lines.map(l => { const lab = this.label(l); lab.set_selectable(true); return lab; });
    const btns = sc.buttons.map((b, i) => this.button((i < 9 ? "_" + (i + 1) + " " : "") + b.label.replace(/_/g, "__"), () => this.choose(b.id), b.about, (i < 9 ? (i + 1) + ", " : "") + b.label));
    const row = new Gtk.Box({ spacing: 8 });
    row.pack_start(this.button("_Repeat", () => this.speakScreen(sc, ""), "Key R"), false, false, 0);
    row.pack_start(this.button("_Home", () => this.homePage(), "Key Escape. Your game is saved."), false, false, 0);
    this.page("play", sc.title, [da].concat(lines, btns, [row]), btns[0]); this.numbered = btns;
    if (!this.settings.pictures) da.hide();
    this.screen = sc;
    // A new screen is read in full; the same screen again only says what changed.
    this.speakScreen(sc, feedback || "", sc.id === this.lastScreen && !resume && !!feedback);
    this.lastScreen = sc.id;
  }
  speakScreen(sc, feedback, short) {
    const body = short ? "" : sc.title + ". " + sc.lines.join(" ");
    this.say(((feedback ? feedback + " " : "") + body).trim() || sc.title, true, sc.who || "penny");
  }
  choose(id) {
    const g = this.game(); if (!g) return;
    const r = NS.finAct(g, id);
    for (const s of r.sounds) this.audio.play(s);
    this.setGame(g);
    this.playPage(false, r.say);
  }
  // ---- Money School
  schoolPage() {
    this.audio.music("school");
    const sch = this.school();
    const items = [this.button("_1 Lessons: " + sch.lessons.length + " of " + NS.LESSONS.length + " read", () => this.lessonsPage()),
      this.button("_2 Need or Want game" + (sch.best.sort ? ", best " + sch.best.sort + " of 10" : ""), () => this.startSchool("sort")),
      this.button("_3 Money Quiz" + (sch.best.quiz ? ", best " + sch.best.quiz + " of 10" : ""), () => this.startSchool("quiz")), this.button("_Back", () => this.homePage())];
    this.page("school", "Money School", [this.label("Learn about money, then test what you know.")].concat(items), items[0]); this.numbered = items.slice(0, 3);
    this.say("Money School. Read the lessons, play Need or Want, or take the Money Quiz.", true, "penny");
  }
  lessonsPage() {
    const sch = this.school();
    const items = NS.LESSONS.map((l, i) => this.button((i < 9 ? "_" + (i + 1) + " " : "") + l[0] + (sch.lessons.indexOf(i) >= 0 ? ", read" : ""), () => {
      if (sch.lessons.indexOf(i) < 0) { sch.lessons.push(i); this.persist(); }
      this.status.set_text(l[0] + ". " + l[1]); this.audio.play("page"); this.say(l[0] + ". " + l[1], true, "penny");
    }, l[1].split(". ")[0] + "."));
    items.push(this.button("_Back", () => this.schoolPage()));
    this.page("lessons", "Lessons", [this.label("Choose a lesson to hear it. Its words also appear at the bottom.")].concat(items), items[0]); this.numbered = items.slice(0, 9);
    this.say("Lessons. Choose one to hear it.", true, "penny");
  }
  startSchool(kind) { this.quiz = NS.newSchool(kind, Date.now() & 0x7fffffff); this.quizPage(""); }
  quizPage(feedback) {
    const q = this.quiz, it = q.items[q.i];
    let ask, opts;
    if (q.kind === "sort") { ask = "Is " + it[0] + " a need or a want?"; opts = [["_1 Need", true], ["_2 Want", false]]; }
    else { ask = it.ask; opts = it.opts.map((o, i) => ["_" + (i + 1) + " " + o, i]); }
    const btns = opts.map(o => this.button(o[0], () => this.answer(o[1])));
    this.page("quiz", (q.kind === "sort" ? "Need or Want" : "Money Quiz") + ": " + (q.i + 1) + " of " + q.items.length, [this.label(ask, "big")].concat(btns, [this.button("_Back", () => this.schoolPage())]), btns[0]); this.numbered = btns;
    this.say((feedback ? feedback + " " : "") + "Question " + (q.i + 1) + ". " + ask + " " + opts.map(o => o[0].replace("_", "") + ".").join(" "), true, "penny");
  }
  answer(a) {
    const q = this.quiz, r = NS.schoolAnswer(q, a);
    this.audio.play(r.ok ? "right" : "wrong");
    if (!r.done) { this.quizPage(r.say); return; }
    const st = NS.schoolStars(q), sch = this.school(); sch.best[q.kind] = Math.max(sch.best[q.kind] || 0, q.right); this.persist();
    this.audio.play(st >= 2 ? "fanfare" : "chime"); this.audio.music("celebrate");
    const again = this.button("_Play again", () => this.startSchool(q.kind));
    const text = r.say + " You got " + q.right + " out of " + q.items.length + ". " + (st ? st + " star" + (st === 1 ? "" : "s") + "!" : "Keep practicing!");
    this.page("quizdone", "All done!", [this.label(text, "big"), again, this.button("_Money School", () => this.schoolPage()), this.button("_Home", () => this.homePage())], again);
    this.say(text, true, "penny");
  }
  accountPage() {
    const g = this.game(), items = [];
    let text;
    if (this.user) {
      text = "You are signed in as " + this.user + ". Your game saves by itself after every choice." + (g ? " " + NS.finSummary(g) : "");
      items.push(this.label(text), this.button("_Save now", () => { saveStore(this.store); this.audio.play("coins"); this.say("Saved! Your game is safe.", true, "penny"); }),
        this.button("_Change my password", () => this.passwordPage()), this.button("S_witch player", () => this.signInPage()), this.button("Make a _new player", () => this.newProfilePage()));
    } else {
      text = "You are playing as a guest, so your game is not saved yet. Make a player to keep it.";
      items.push(this.label(text), this.button("_Make a player and keep my game", () => this.newProfilePage(true)), this.button("Sign _in", () => this.signInPage()));
    }
    items.push(this.button("_Back", () => this.homePage()));
    this.page("account", "Sign in and save progress", items, items[1]);
    this.say("Sign in and save progress. " + text, true, "penny");
  }
  passwordPage() {
    const u = this.store.users[this.user];
    const [ob, old] = this.entry("_Old password:", true), [pb, pin] = this.entry("_New password (empty for none):", true), [pb2, pin2] = this.entry("_Type the new password again:", true);
    const ok = this.button("_Change password", () => {
      if (u.salt && hashPin(old.get_text(), u.salt) !== u.hash) { this.audio.play("wrong"); this.say("The old password is not right.", true); return; }
      if (pin.get_text() !== pin2.get_text()) { this.audio.play("wrong"); this.say("The two new passwords are not the same.", true); return; }
      u.salt = pin.get_text() ? GLib.uuid_string_random() : ""; u.hash = u.salt ? hashPin(pin.get_text(), u.salt) : "";
      saveStore(this.store); this.say(u.salt ? "Your new password is saved." : "Your password is removed.", true, "penny"); this.accountPage();
    });
    this.page("password2", "Change my password", (u.salt ? [ob] : []).concat([pb, pb2, ok, this.button("_Back", () => this.accountPage())]), u.salt ? old : pin);
    this.say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true, "penny");
  }
  settingsPage() {
    const st = this.settings;
    const check = (label, key, after) => { const c = Gtk.CheckButton.new_with_mnemonic(label); c.set_active(!!st[key]); this.name(c, label.replace(/_/g, "")); c.connect("toggled", () => { st[key] = c.get_active(); this.persist(); if (after) after(); this.audio.play("click"); }); return c; };
    const scale = (label, key, lo, hi, after) => { const box = new Gtk.Box({ spacing: 8 }), sc = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, lo, hi, 5); sc.set_value(st[key]); sc.set_hexpand(true);
      const l = Gtk.Label.new_with_mnemonic(label); l.set_mnemonic_widget(sc); this.name(sc, label.replace(/_/g, "").replace(/:$/, ""));
      sc.connect("value-changed", () => { st[key] = Math.round(sc.get_value()); this.persist(); if (after) after(); }); box.pack_start(l, false, false, 0); box.pack_start(sc, true, true, 0); return box; };
    const first = check("_Voice (every screen is read aloud)", "speech");
    this.page("settings", "Settings", [first, check("Read _buttons aloud as I move", "speakMenus"), check("_Character voices", "voices"), scale("Voice _speed:", "rate", 90, 300),
      check("Sound _effects", "sounds"), scale("Effects _volume:", "effectsVolume", 0, 100), check("_Music", "music", () => this.audio.refreshMusic()), scale("M_usic volume:", "musicVolume", 0, 100, () => this.audio.musicVolume()),
      check("Show _pictures", "pictures"), check("_Large text", "large", () => this.applyStyle()), check("_High contrast", "contrast", () => this.applyStyle()),
      this.label(this.user ? "Settings are saved for " + this.user + "." : "You are a guest: settings are not saved."), this.button("_Back", () => this.homePage())], first);
    this.say("Settings. Voice, sounds, music, pictures and text size. Press Escape when you are done.", true, "penny");
  }
  helpPage(back) {
    this.helpBack = back;
    const b = this.button("_Back", back), l = this.label(NS.HELP_TEXT); l.set_selectable(true);
    this.page("help", "Help", [l, b], b);
    this.say("Help. Use the arrow keys to read it. Press Escape to go back. " + NS.HELP_TEXT.split("\n\n").slice(1, 3).join(" "), true, "penny");
  }
  // ---- keys
  keyName(ev) { return Gdk.keyval_name(ev.get_keyval()[1]) || ""; }
  onKey(ev) {
    const name = this.keyName(ev), st = this.settings;
    if (name === "F1") { if (this.pageId !== "help") this.helpPage(this.signedIn ? () => this.homePage() : () => this.signInPage()); return true; }
    if (name === "F2") { st.speech = !st.speech; this.persist(); if (!st.speech) this.speaker.stop(); this.speaker.say(st.speech ? "Voice on." : "Voice off.", true, st.rate); return true; }
    if (name === "F3") { st.sounds = !st.sounds; this.persist(); this.say(st.sounds ? "Sound effects on." : "Sound effects off.", true); return true; }
    if (name === "F4") { st.music = !st.music; this.persist(); this.audio.refreshMusic(); this.say(st.music ? "Music on." : "Music off.", true); return true; }
    if (name === "Escape") {
      this.speaker.stop(); const id = this.pageId;
      if (id === "help") this.helpBack();
      else if (id === "lessons" || id === "quiz" || id === "quizdone") this.schoolPage();
      else if (id === "password" || id === "newprofile") this.signInPage();
      else if (id === "password2") this.accountPage();
      else if (id !== "signin" && id !== "home") this.homePage();
      return true;
    }
    if (this.win.get_focus() instanceof Gtk.Entry) return false;
    if (ev.get_state()[1] & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.MOD1_MASK)) return false;
    // 1 to 9 press the numbered buttons of the game, life and Money School screens.
    if (/^[1-9]$/.test(name) && this.numbered && this.numbered[+name - 1]) { this.numbered[+name - 1].clicked(); return true; }
    if ((name === "r" || name === "R") && this.pageId === "play" && this.screen) { this.speakScreen(this.screen, ""); return true; }
    if ((name === "r" || name === "R") && this.lastText) { this.say(this.lastText, true, this.lastWho); return true; }
    return false;
  }
  onKeyUp() { return false; }
  quit() { this.audio.stopAll(); this.speaker.close(); this.persist(); this.win.destroy(); }
}

// A check for tests: open every page on a hidden screen, play a little, then quit.
function selfTest(w) {
  w.useProfile(null);
  w.lifePage(); w.setGame(NS.newGame("adult", 5)); w.playPage();
  for (let i = 0; i < 60; i++) { const sc = NS.finScreen(w.game()); w.choose(sc.buttons[i % sc.buttons.length].id); }
  w.homePage(); w.schoolPage(); w.lessonsPage(); w.startSchool("sort"); for (let i = 0; i < 10; i++) w.answer(true); w.startSchool("quiz"); w.answer(0);
  w.accountPage(); w.settingsPage(); w.helpPage(() => {}); w.signInPage(); w.newProfilePage();
  print("SELFTEST OK month " + w.guestGame.month + ", " + NS.LESSONS.length + " lessons");
  w.quit();
}
const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.FLAGS_NONE });
let main = null;
app.connect("activate", () => {
  if (main) { main.win.present(); return; }
  main = new Win(app);
  if (GLib.getenv("SONA_FINANCE_SELFTEST")) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { selfTest(main); return false; });
});
app.run([System.programInvocationName].concat(ARGV));
