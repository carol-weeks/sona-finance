// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests the phone, Windows and web app on a hidden display: electron tests/web_smoke.js
// (FIN_URL: test the page from a web address). Speech is a list; sound is muted.
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
app.commandLine.appendSwitch("mute-audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "fin-")));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 420, height: 860, show: false });
  const errors = [];
  win.webContents.on("console-message", (e, level, message) => { const m = e.message || message, l = e.level !== undefined ? e.level : level; if (l === "error" || l === 3 || l === "warning" || l === 2) errors.push(m); });
  let out;
  try {
    if (process.env.FIN_URL) await win.loadURL(process.env.FIN_URL); else await win.loadFile(path.join(__dirname, "..", "www", "index.html"));
    out = await win.webContents.executeJavaScript(`(async () => {
      const tick = ms => new Promise(r => setTimeout(r, ms));
      const btns = () => [...document.querySelectorAll("#main button")];
      const go = t => { const b = btns().find(b => b.textContent === t) || btns().find(b => b.textContent.startsWith(t)) || btns().find(b => b.textContent.includes(t)); if (!b) throw new Error("no button " + t + " on " + document.title); b.click(); };
      const ok = (c, m) => { if (!c) throw new Error(m); };
      const said = []; window.speechSynthesis.speak = u => said.push(u.text); window.speechSynthesis.cancel = () => {};
      const press = k => { document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })); };
      const saved = () => JSON.parse(localStorage.getItem("sonafinance"));
      const idOf = re => { const i = curScreen.buttons.findIndex(b => re.test(b.id)); return i; };
      go("New player"); const ins = document.querySelectorAll("#main input"); ins[0].value = "Sam"; ins[1].value = ins[2].value = "pw1"; go("Make my player"); await tick(300);
      ok(document.title.startsWith("Sam's Sona Finance"), "signed in: " + document.title);
      go("Start a life"); press("4"); ok(game() && game().life === "adult", "adult life with the 4 key");
      press("1"); ok(curScreen.id === "payday", "payday: " + curScreen.id); ok(said.some(t => /net pay/.test(t)), "payday spoken");
      press("1");
      if (curScreen.id === "surprise") { const i = idOf(/sur:(ignore|keep|cheap|checking)/); numbered[i].click(); }
      ok(curScreen.id === "hub", "hub: " + curScreen.id);
      // Pay every bill from checking with number keys.
      numbered[idOf(/^bills$/)].click();
      for (let k = 0; k < 10; k++) { const i = idOf(/^pay:/); if (i < 0) break; press(String(i + 1)); press(String(idOf(/^bp:checking/) + 1)); }
      ok(idOf(/^pay:/) < 0, "all bills paid"); numbered[idOf(/^hub$/)] ? numbered[idOf(/^hub$/)].click() : go("Back");
      numbered[idOf(/^needs$/)].click();
      for (let k = 0; k < 5; k++) { const i = idOf(/^need:/); if (i < 0) break; numbered[i].click(); numbered[0].click(); numbered[idOf(/^np:checking/)].click(); }
      ok(idOf(/^need:/) < 0, "needs bought"); go("Back");
      numbered[idOf(/^save$/)].click(); numbered[idOf(/^dep:/)].click(); ok(game().savings > 0, "saved"); go("Back");
      numbered[idOf(/^end$/)].click();
      ok(curScreen.id === "report", "report: " + curScreen.id); ok(game().late === 0, "nothing late");
      ok(saved().users.Sam.game.month === 1 && saved().users.Sam.game.savings > 0, "game saved");
      ok(document.querySelector("#money").width > 0, "money picture drawn");
      press("Escape"); ok(document.title.startsWith("Sam's"), "escape home");
      go("Continue my life"); ok(curScreen.id === "report", "continued where I left off");
      press("Escape"); go("Money School"); press("2");
      for (let k = 0; k < 10; k++) { const it = quiz.items[quiz.i]; press(it[1] ? "1" : "2"); }
      ok(document.title.startsWith("All done") && document.body.textContent.includes("10 out of 10"), "need or want game");
      go("Money School"); press("1"); press("3"); ok(said.some(t => /Gross pay is/.test(t)), "lesson read"); go("Back"); go("Back");
      go("Sign in and save progress"); ok(document.body.textContent.includes("signed in as Sam"), "account"); go("Save now"); go("Back");
      go("Settings"); const sp = document.querySelector("#s_pictures"); sp.checked = false; sp.dispatchEvent(new Event("change")); go("Back");
      ok(saved().users.Sam.settings.pictures === false, "setting saved");
      go("Help"); ok(document.body.textContent.includes("EACH MONTH"), "help"); go("Back");
      go("Sign out"); go("Sam"); document.querySelector("#main input").value = "nope"; go("Sign in"); await tick(200); ok(document.title.startsWith("Password"), "wrong password refused");
      return "OK: a month lived with number keys, saved and continued, Money School done, " + said.length + " messages spoken";
    })()`);
  } catch (e) { out = "FAIL " + e.message; }
  console.log(out);
  if (errors.length) console.log("Console problems:\n" + errors.join("\n"));
  app.exit(out.startsWith("OK") && !errors.length ? 0 : 1);
});
