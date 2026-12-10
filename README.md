# Hangman · Galgenmännchen

A Hangman game for the browser in **English and German**, with 1,055 puzzles: words, idioms, common phrases, everyday sentences, landmarks, books and movies. It installs as an app on phones, tablets and desktops (PWA) and works offline.

**▶ Play: https://badrri-narayanan.github.io/hangman-game/**

![Hangman icon](icons/icon-192.png)

## Features

- **Two languages.** Switch between 🇬🇧 English and 🇩🇪 Deutsch. The whole interface is translated, and German puzzles add Ä, Ö, Ü and ß to the on-screen keyboard. The language is picked from your browser on first visit.
- **1,055 puzzles in 15 categories:** Animals, Countries, Food & Drink, Science & Space, Technology, Sports, Music, Nature, Jobs, Landmarks, Idioms, Common Phrases, Everyday Sentences, Books and Movies (567 English, 488 German). The category is always shown, and every puzzle has a clue.
- **Hints:** 💡 *Clue* (free on Easy, otherwise it costs 20% of the round's score) and 🔍 *Buy a letter* (costs a life).
- **Difficulty:** Easy (8 lives), Normal (6) or Hard (4), with score multipliers.
- **Alphabet panel:** used letters turn green or red and can't be picked again.
- **Daily challenge:** one shared puzzle per day and language, one attempt.
- **Stats and 17 achievements**, saved in the browser: win rate, streaks, best score, fastest win, wins per category.
- **Animations and sound:** the figure's face reacts to each guess. Win and the rope snaps, the figure jumps for joy and confetti falls. Lose and you get the sad trombone. All sounds are synthesised, so there are no audio files.
- **Plays anywhere:** a wide layout for desktops and a tall layout with large keys for phones. Rotating mid-game keeps your progress.
- **Accessible:** game events are announced to screen readers, full keyboard play, and reduced motion is respected.

### Keys

| Key | Action |
| --- | --- |
| `A`–`Z` (plus `Ä Ö Ü ß` in German) | Guess a letter |
| `1` | Show the clue |
| `2` | Buy a letter |
| `Enter` | Next puzzle |
| `0` | Mute / unmute |
| `Esc` | Close a dialog |

## Install it as an app

- **Android / Chrome / Edge:** press **📲 Install** in the top bar, or use the browser menu's *Install app*.
- **iPhone / iPad (Safari):** tap **Share → Add to Home Screen**.

Once installed, it starts full screen and works without a connection.

## Run it locally

No build step and no dependencies. Serve the folder over HTTP:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` straight from disk also works, but browsers only enable the offline service worker over `http://localhost` or `https://`.

## Tests

The game rules, both word banks and the translations are checked by a dependency-free Node script:

```bash
node tests/rules.test.js
```

Among other things, it fails if:
- a clue gives away a word of its answer
- an answer uses a character outside its language's alphabet
- two answers are the same
- an answer doesn't fit on the board
- the English and German translations don't have the same keys

## Project structure

```
index.html              page markup (all text is filled in from js/i18n.js)
manifest.webmanifest    PWA metadata
sw.js                   service worker: offline cache
css/styles.css
js/i18n.js              languages, alphabets and every UI string (EN + DE)
js/words/en.js          English puzzle bank
js/words/de.js          German puzzle bank
js/round.js             game rules and scoring (no Phaser, no DOM)
js/scene.js             Phaser board: drawing, layouts, animations
js/main.js              controller: input, stats, daily, language, PWA
js/audio.js             Web Audio sound effects
js/storage.js           saves stats and settings in localStorage
js/achievements.js      achievement rules
vendor/phaser.min.js    Phaser 4.2.1 (MIT), kept in the repo so offline play works
icons/                  app icons (icon.svg is the source)
tests/rules.test.js
```

## Adding puzzles

Each bank is a list of categories with `[answer, clue]` entries:

```js
["BREAK A LEG", "Good luck, theatre style"],
```

- Write answers in **uppercase**. Spaces and `' , - ? ! .` are allowed and are shown from the start; only letters have to be guessed. In German, keep `ß` as `ß`, not `SS`.
- Keep the clue short, and don't use any word of the answer in it.
- Category `id`s must be the same in both languages, because stats and achievements are tracked per id.
- Run `node tests/rules.test.js` afterwards.

## Adding a language

1. Add the language, its alphabet and vowels to `LANGUAGES` in `js/i18n.js`, and a full copy of the strings under `STRINGS` (the test checks no key is missing).
2. Create `js/words/<code>.js` with the same category ids.
3. Add the new file to `index.html` and to the `ASSETS` list in `sw.js`.

## Deploying

The site is static: GitHub Pages serves the `main` branch as is.

**For every release, bump the version in two places:** `VERSION` in `sw.js`, and the `?v=` suffix on the scripts and stylesheet in `index.html`. The test fails if they don't match. Versioned URLs stop a browser from mixing old and new files: GitHub Pages lets browsers cache each file for 10 minutes. A new version also makes installed copies download a fresh offline cache.

## Credits

Built with [Phaser](https://phaser.io) (MIT licence, see `vendor/phaser.LICENSE.md`).
