// SPDX-License-Identifier: AGPL-3.0-or-later
// Sona Finance: pictures, drawn with a small "pen" that the Linux app (Cairo) and
// the web app (canvas) both provide: rect, circle, ring, line, poly, text.
// Copyright (C) 2026 Carol and Josh (jhdrummer3). All drawings are original.
// Pictures are only for sighted players: everything in them is also spoken.
"use strict";
var INK = [0.13, 0.18, 0.2], WHITE = [1, 1, 1], BLACK = [0.05, 0.05, 0.05];
var MINT = [0.86, 0.96, 0.9], GREEN = [0.2, 0.65, 0.4], PINK = [1, 0.7, 0.78], RED = [0.85, 0.25, 0.25], GOLD = [1, 0.8, 0.2], BLUE = [0.3, 0.5, 0.9];
function penny(p, x, y, s, happy) {
  p.circle(x, y, 44 * s, PINK); p.circle(x + 40 * s, y - 4 * s, 16 * s, PINK);
  p.circle(x + 44 * s, y - 4 * s, 11 * s, [1, 0.55, 0.65]); p.circle(x + 41 * s, y - 6 * s, 2.5 * s, INK); p.circle(x + 48 * s, y - 6 * s, 2.5 * s, INK);
  p.poly([[x + 10 * s, y - 38 * s], [x + 24 * s, y - 58 * s], [x + 28 * s, y - 34 * s]], PINK); p.poly([[x - 12 * s, y - 40 * s], [x - 4 * s, y - 60 * s], [x + 6 * s, y - 40 * s]], PINK);
  p.circle(x + 18 * s, y - 16 * s, 5 * s, INK); p.circle(x + 19 * s, y - 17 * s, 1.6 * s, WHITE);
  for (let i = -3; i <= 3; i++) p.circle(x + 26 * s + i * 2.5 * s, y + 12 * s + (happy >= 40 ? 1 : -1) * (1 - (i * i) / 9) * 4 * s, 1.5 * s, INK);
  p.rect(x - 14 * s, y - 46 * s, 22 * s, 5 * s, INK);
  for (const dx of [-28, -8, 14, 30]) p.rect(x + dx * s - 5 * s, y + 36 * s, 10 * s, 16 * s, [1, 0.6, 0.7]);
  p.line(x - 44 * s, y - 2 * s, x - 56 * s, y - 12 * s, [1, 0.6, 0.7], 3 * s);
}
function meter(p, x, y, w, label, value, max, col, ink, text) {
  p.text(label, x, y - 6, 15, ink, "left");
  p.rect(x, y, w, 16, [0.85, 0.88, 0.86]);
  p.rect(x, y, w * Math.max(0, Math.min(1, max ? value / max : 0)), 16, col);
  p.text(text, x + w, y - 6, 15, ink, "right");
}
function finDraw(g, p, w, h, contrast) {
  const ink = contrast ? WHITE : INK, L = LIVES[g.life];
  p.rect(0, 0, w, h, contrast ? BLACK : MINT);
  const s = Math.min(w / 700, h / 300);
  penny(p, 80 * s + 20, h * 0.55, s * 1.1, g.happy);
  // A calendar page for the month.
  const cx = w - 90 * s - 10, cy = 20;
  p.rect(cx - 60 * s, cy, 120 * s, 100 * s, contrast ? [0.2, 0.2, 0.2] : WHITE); p.rect(cx - 60 * s, cy, 120 * s, 26 * s, RED);
  p.text(g.month ? MONTHS[g.month - 1] : "Start", cx, cy + 19 * s, 15 * s, WHITE, "center");
  p.text(g.month ? String(g.month) : "0", cx, cy + 75 * s, 38 * s, ink, "center"); p.text("Year " + g.year, cx, cy + 95 * s, 12 * s, ink, "center");
  // Meters for the money.
  const mx = 190 * s + 20, mw = Math.max(120, cx - 70 * s - mx - 20);
  let y = 40;
  const fill = (v, m) => Math.max(0, Math.min(m, v));
  meter(p, mx, y, mw, "Checking", fill(g.checking, L.gross * 1.5), L.gross * 1.5, g.checking < 0 ? RED : GREEN, ink, money(g.checking)); y += 46;
  meter(p, mx, y, mw, "Savings goal", fill(g.savings, L.goal.cost), L.goal.cost, GOLD, ink, money(g.savings) + " of " + money(L.goal.cost)); y += 46;
  if (L.card) { meter(p, mx, y, mw, "Card owed", fill(g.card, L.card.limit), L.card.limit, g.card > L.card.limit * 0.3 ? RED : BLUE, ink, money(g.card)); y += 46; }
  meter(p, mx, y, mw, "Happiness", g.happy, 100, g.happy < 35 ? RED : [0.95, 0.55, 0.75], ink, g.happy + " of 100"); y += 46;
  if (L.card) p.text("Credit score: " + g.credit, mx, y + 4, 16, ink, "left");
  // Coins at the bottom, more when there is more saved.
  const coins = Math.min(12, Math.floor(g.savings / Math.max(1, L.goal.cost / 12)));
  for (let i = 0; i < coins; i++) { p.circle(cx - 50 * s + (i % 6) * 20 * s, h - 40 * s - Math.floor(i / 6) * 14 * s, 9 * s, GOLD); p.ring(cx - 50 * s + (i % 6) * 20 * s, h - 40 * s - Math.floor(i / 6) * 14 * s, 9 * s, [0.8, 0.6, 0.1], 1.5); }
}
