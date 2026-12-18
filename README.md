# Sona Finance

A game that teaches how to manage money, for blind and sighted players. Live
one month at a time: get paid, pay your bills, buy what you need, choose your
wants, save for a goal, and learn from a report at the end of each month. Penny
the piggy bank helps you along the way.

Every screen is read aloud, every choice is a button, and nothing is timed. You
can turn the voice off in Settings.

## Choose a life

- Kid with an allowance (ages 6 to 12): lunch money, school supplies, fun
  wants, and saving for a bike in a piggy bank.
- Teen with a part-time job (ages 13 to 17): a paycheck with taxes, a phone
  bill, a first credit card, and saving for a laptop.
- College student (ages 18 to 22): rent, groceries, books, a credit card, and an
  emergency fund.
- Adult with a full-time job (ages 23 and up): rent, utilities, insurance, a
  student loan, a credit card, and 3 months of bills saved.

## Each month

- Payday: gross pay, taxes and net pay explained.
- Surprises: repairs, gifts, bonuses, a tax refund, and scams to spot.
- Pay bills before their due day, or turn on autopay.
- Buy necessities: thrifty, balanced or fancy choices (the fancy part is really
  a want).
- Wants: buy, skip, or save up. Subscriptions become monthly bills.
- Savings earn interest; a credit card charges interest unless paid in full.
- My budget plan: the 50, 30, 20 plan for your pay.
- The month report: where the money went, fees, interest, happiness, your credit
  score, and a tip from Penny. A year in review gives up to 3 stars.

## Money School

12 short lessons read aloud (needs and wants, budgets, gross and net pay, paying
on time, checking and savings, emergency funds, credit cards and interest,
credit scores, subscriptions, scams, saving for a goal, comparing prices), a
Need or Want game, and a Money Quiz.

## Keys

Tab and the arrow keys move; Enter or Space chooses; 1 to 9 choose a numbered
button; R repeats the screen; Escape goes back. F1 help, F2 voice, F3 sound
effects, F4 music.

## Sign in and saving

Make a player with your name and an optional password, or play as a guest. The
home screen has "Sign in and save progress": save now, change your password,
switch players, or keep a guest's game by making a player. The game saves after
every choice.

## Play it

- Install on any Linux:

      curl -fsSL https://raw.githubusercontent.com/sona-groop/sona-finance/main/scripts/build-linux.sh | bash

  With Nix (Sona, NixOS) it builds with Nix and adds it to your Nix profile.
  Elsewhere it needs GJS with GTK 3 and GStreamer.
- Linux from source: `nix-build`, then `result/bin/sona-finance`.
- Android: `cd mobile/android && nix-shell sdk.nix --run ./build.sh`.
- Windows: `nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh`.
- Any web browser, iPhone and iPad too: https://sona-groop.github.io/sona-finance/
  (also https://carol-weeks.github.io/sona-finance/).

The rules, sounds and pictures are shared by every version in `www/`. Every
sound and tune is made by the game as 24-bit, 48,000 Hz stereo sound.

## Tests

- `node tests/test_finance.js`: a careful player earns 3 stars in all four
  lives over two years; a random player never breaks the game.
- `electron tests/web_smoke.js`: lives a month in the web app with number keys,
  checks saving, and plays Money School.
- `SONA_FINANCE_SELFTEST=1 SONA_FINANCE_SILENT=1 result/bin/sona-finance` opens
  every page of the Linux app on a hidden screen.

## About

Sona Finance is a game for learning, not financial advice. All characters,
pictures and music are original.

## License

Sona Finance is free software under the GNU Affero General Public License,
version 3 or later. See LICENSE.
Copyright (C) 2026 Carol and Josh (jhdrummer3).
