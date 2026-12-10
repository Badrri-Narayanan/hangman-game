/*
 * Languages: alphabet, vowels and every UI string. A value may be a function
 * when the wording depends on a number (plurals) or needs other variables.
 */
(function (global) {
  "use strict";

  const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  const LANGUAGES = {
    en: {
      name: "English",
      flag: "🇬🇧",
      locale: "en-GB",
      alphabet: LATIN,
      vowels: ["A", "E", "I", "O", "U"]
    },
    de: {
      name: "Deutsch",
      flag: "🇩🇪",
      locale: "de-DE",
      alphabet: [...LATIN, "Ä", "Ö", "Ü", "ß"],
      vowels: ["A", "E", "I", "O", "U", "Ä", "Ö", "Ü"]
    }
  };

  const STRINGS = {
    en: {
      "app.title": "Hangman",
      "logo.a": "Hang",
      "logo.b": "man",
      "hud.score": "Score",
      "hud.streak": "Streak",
      "hud.best": "Best",
      "hud.time": "Time",
      "field.language": "Language",
      "field.category": "Category",
      "field.difficulty": "Difficulty",
      "diff.easy": "😌 Easy · 8 ♥ · free clue",
      "diff.normal": "🙂 Normal · 6 ♥",
      "diff.hard": "😈 Hard · 4 ♥",
      "diffLabel.easy": "Easy",
      "diffLabel.normal": "Normal",
      "diffLabel.hard": "Hard",
      "btn.clue": "💡 Clue <kbd>1</kbd>",
      "btn.buy": "🔍 Buy a letter <kbd>2</kbd>",
      "btn.daily": "📅 Daily",
      "btn.next": "🔄 Next word <kbd>Enter</kbd>",
      "btn.skip": "⏭ Skip <kbd>Enter</kbd>",
      "btn.install": "📲 Install",
      "btn.nextPuzzle": "Next puzzle  ⏎",
      "btn.reset": "Reset stats",
      "aria.stats": "Statistics and achievements",
      "aria.mute": "Mute sound",
      "aria.unmute": "Unmute sound",
      "aria.help": "How to play",
      "aria.close": "Close",
      "aria.board": "Hangman board. The current state is announced for screen readers.",
      "shortcuts": "Type <kbd>A</kbd>–<kbd>Z</kbd> to guess · <kbd>1</kbd> clue · <kbd>2</kbd> buy a letter (costs a life) · <kbd>Enter</kbd> next · <kbd>0</kbd> mute",
      "cat.mixed": "🎲 Mixed",
      "mode.daily": "📅 Daily",
      "clue.hidden": "Clue hidden. Press 💡 Clue or key 1 (costs 20% of the score)",
      "float.already": ({ l }) => `Already tried "${l}"`,
      "float.double": "Double!",
      "float.combo": ({ n }) => `${n}× COMBO!`,
      "float.bought": ({ l }) => `Bought "${l}"  −1 ♥`,
      "quips.wrong": ["Ouch!", "Nope!", "Yikes!", "Eep!", "Gulp.", "Oof!", "Not that one!"],
      "quips.win": ["Rope? What rope?", "Free as a bird!", "Your vocabulary is showing.", "Dictionary, who?", "That was smooth.", "Not today, gallows!", "Big brain energy."],
      "quips.lose": ["Well, that escalated.", "He was hanging in there...", "Tough crowd.", "So close, yet so noose.", "Even the moon winced.", "Next one's yours."],
      "result.win": ({ score }) => `You solved it!  +${score}`,
      "result.lose": "Out of lives!",
      "result.loseSub": ({ quip }) => `${quip}  The answer is shown in red.`,
      "score.letters": ({ n }) => `${n} ${n === 1 ? "letter" : "letters"} × 10`,
      "score.lives": ({ n }) => `${n} ${n === 1 ? "life" : "lives"} × 15`,
      "score.diff": ({ m }) => `× ${m} difficulty`,
      "score.streak": ({ p }) => `+${p}% streak`,
      "score.clue": "−20% clue",
      "toast.lastLife": "Can't buy a letter with your last life!",
      "toast.oneLeft": "Only one letter left. You've got this!",
      "toast.skipped": "Puzzle skipped. It counts as a loss.",
      "toast.dailyDoneWon": ({ score }) => `You already solved today's puzzle (+${score}). Come back tomorrow!`,
      "toast.dailyDoneLost": "You've played today's puzzle. A new one arrives tomorrow!",
      "toast.dailyStart": "📅 Daily challenge: everyone gets the same puzzle today.",
      "toast.achievement": ({ icon, name }) => `${icon} Achievement unlocked: <strong>${name}</strong>`,
      "toast.offlineReady": "📲 Ready to play offline.",
      "toast.updated": "✨ Updated to the latest version.",
      "announce.new": ({ cat, n, lives }) => `New puzzle. Category ${cat}. ${n} letters to find. ${lives} lives.`,
      "announce.correct": ({ l, board }) => `${l} is in it. ${board}`,
      "announce.wrong": ({ l, lives }) => `No ${l}. ${lives} lives left.`,
      "announce.repeat": ({ l }) => `${l} was already tried.`,
      "announce.clue": ({ hint }) => `Clue: ${hint}`,
      "announce.bought": ({ l, lives, board }) => `Bought ${l}. ${lives} lives left. ${board}`,
      "announce.won": ({ answer, score }) => `Solved! ${answer}. You scored ${score} points.`,
      "announce.lost": ({ answer }) => `Out of lives. The answer was ${answer}.`,
      "stats.title": "📊 Your stats",
      "stats.played": "Played",
      "stats.winPct": "Win %",
      "stats.streak": "Streak",
      "stats.bestStreak": "Best streak",
      "stats.bestRound": "Best round",
      "stats.total": "Total score",
      "stats.fastest": "Fastest win",
      "stats.achievements": "Achievements",
      "stats.dist": "Wrong guesses in wins",
      "stats.cats": "Wins by category",
      "stats.badges": "Achievements",
      "stats.resetConfirm": "Reset all stats, achievements and daily results?",
      "help.title": "❓ How to play",
      "help.body": `
        <p>Guess the hidden word or phrase one letter at a time, before the figure is complete. The category is always shown. Spaces and punctuation are filled in for you.</p>
        <ul>
          <li><b>💡 Clue</b>: shows a hint. Free on Easy, otherwise it costs 20% of the round's score.</li>
          <li><b>🔍 Buy a letter</b>: reveals a random letter for one life. Not available on your last life or for the last letter.</li>
          <li><b>📅 Daily</b>: one shared puzzle per day and language, played on Normal. One attempt only!</li>
          <li><b>Skipping</b> a puzzle after you've started counts as a loss.</li>
          <li><b>Language</b>: switch between English and German. German puzzles also use Ä, Ö, Ü and ß.</li>
        </ul>
        <h3>Scoring</h3>
        <p>10 points per letter you guessed plus 15 per life left, multiplied by difficulty (Easy ×1, Normal ×1.5, Hard ×2) and +10% per win in your current streak (up to +100%).</p>
        <h3>Keys</h3>
        <p><kbd>A</kbd>–<kbd>Z</kbd> guess · <kbd>1</kbd> clue · <kbd>2</kbd> buy a letter · <kbd>Enter</kbd> next puzzle · <kbd>0</kbd> mute · <kbd>Esc</kbd> close dialogs</p>
        <h3>Install as an app</h3>
        <p>Use the 📲 Install button (Chrome, Edge, Android), or on iPhone and iPad tap <b>Share → Add to Home Screen</b>. Once installed, it works offline.</p>`,
      "ach.first_win": ["Off the Hook", "Win your first game."],
      "ach.flawless": ["Flawless", "Win without a single wrong guess."],
      "ach.close_shave": ["Close Shave", "Win with just one life left."],
      "ach.comeback": ["Comeback Kid", "Win after 3 wrong guesses in a row."],
      "ach.purist": ["No Peeking", "Win on Hard without a clue or a bought letter."],
      "ach.speedy": ["Speed Demon", "Win in under 20 seconds."],
      "ach.no_vowels": ["Vowel Strike", "Win without guessing a single vowel."],
      "ach.streak3": ["Hat Trick", "Win 3 games in a row."],
      "ach.streak10": ["Unstoppable", "Win 10 games in a row."],
      "ach.high_roller": ["High Roller", "Score 250+ points in one round."],
      "ach.bookworm": ["Bookworm", "Solve 5 book titles."],
      "ach.film_buff": ["Film Buff", "Solve 5 movie titles."],
      "ach.idiom_savant": ["Idiom Savant", "Solve 5 idioms."],
      "ach.globetrotter": ["Globetrotter", "Win at least once in every category."],
      "ach.polyglot": ["Polyglot", "Win in both English and German."],
      "ach.daily": ["Daily Grind", "Solve a daily challenge."],
      "ach.centurion": ["Centurion", "Play 100 games."]
    },

    de: {
      "app.title": "Galgenmännchen",
      "logo.a": "Galgen",
      "logo.b": "männchen",
      "hud.score": "Punkte",
      "hud.streak": "Serie",
      "hud.best": "Rekord",
      "hud.time": "Zeit",
      "field.language": "Sprache",
      "field.category": "Kategorie",
      "field.difficulty": "Schwierigkeit",
      "diff.easy": "😌 Leicht · 8 ♥ · Tipp gratis",
      "diff.normal": "🙂 Normal · 6 ♥",
      "diff.hard": "😈 Schwer · 4 ♥",
      "diffLabel.easy": "Leicht",
      "diffLabel.normal": "Normal",
      "diffLabel.hard": "Schwer",
      "btn.clue": "💡 Tipp <kbd>1</kbd>",
      "btn.buy": "🔍 Buchstabe kaufen <kbd>2</kbd>",
      "btn.daily": "📅 Tagesrätsel",
      "btn.next": "🔄 Nächstes Wort <kbd>Enter</kbd>",
      "btn.skip": "⏭ Überspringen <kbd>Enter</kbd>",
      "btn.install": "📲 Installieren",
      "btn.nextPuzzle": "Nächstes Rätsel  ⏎",
      "btn.reset": "Statistik zurücksetzen",
      "aria.stats": "Statistik und Erfolge",
      "aria.mute": "Ton aus",
      "aria.unmute": "Ton an",
      "aria.help": "Spielanleitung",
      "aria.close": "Schließen",
      "aria.board": "Galgenmännchen-Spielfeld. Der aktuelle Stand wird für Screenreader angesagt.",
      "shortcuts": "Tippe <kbd>A</kbd>–<kbd>Z</kbd>, <kbd>Ä</kbd> <kbd>Ö</kbd> <kbd>Ü</kbd> <kbd>ß</kbd> · <kbd>1</kbd> Tipp · <kbd>2</kbd> Buchstabe kaufen (kostet ein Leben) · <kbd>Enter</kbd> weiter · <kbd>0</kbd> Ton aus",
      "cat.mixed": "🎲 Gemischt",
      "mode.daily": "📅 Tagesrätsel",
      "clue.hidden": "Tipp verborgen. Drücke 💡 Tipp oder Taste 1 (kostet 20 % der Punkte)",
      "float.already": ({ l }) => `„${l}“ hattest du schon`,
      "float.double": "Doppelt!",
      "float.combo": ({ n }) => `${n}× KOMBO!`,
      "float.bought": ({ l }) => `„${l}“ gekauft  −1 ♥`,
      "quips.wrong": ["Autsch!", "Nö!", "Huch!", "Oha!", "Schluck.", "Daneben!", "Der war's nicht!"],
      "quips.win": ["Strick? Welcher Strick?", "Frei wie ein Vogel!", "Wortschatz-Profi!", "Wer braucht schon einen Duden?", "Das lief wie geschmiert.", "Heute nicht, Galgen!", "Köpfchen, Köpfchen!"],
      "quips.lose": ["Na, das ging schief.", "Er hing echt in den Seilen...", "Hartes Publikum.", "Knapp daneben ist auch vorbei.", "Sogar der Mond hat weggeschaut.", "Das nächste gehört dir."],
      "result.win": ({ score }) => `Gelöst!  +${score}`,
      "result.lose": "Keine Leben mehr!",
      "result.loseSub": ({ quip }) => `${quip}  Die Lösung steht in Rot da.`,
      "score.letters": ({ n }) => `${n} ${n === 1 ? "Buchstabe" : "Buchstaben"} × 10`,
      "score.lives": ({ n }) => `${n} Leben × 15`,
      "score.diff": ({ m }) => `× ${String(m).replace(".", ",")} Schwierigkeit`,
      "score.streak": ({ p }) => `+${p} % Serie`,
      "score.clue": "−20 % Tipp",
      "toast.lastLife": "Mit dem letzten Leben kannst du keinen Buchstaben kaufen!",
      "toast.oneLeft": "Nur noch ein Buchstabe. Das schaffst du!",
      "toast.skipped": "Rätsel übersprungen. Das zählt als Niederlage.",
      "toast.dailyDoneWon": ({ score }) => `Das heutige Rätsel hast du schon gelöst (+${score}). Komm morgen wieder!`,
      "toast.dailyDoneLost": "Das heutige Rätsel hast du schon gespielt. Morgen gibt's ein neues!",
      "toast.dailyStart": "📅 Tagesrätsel: Heute bekommen alle dasselbe Rätsel.",
      "toast.achievement": ({ icon, name }) => `${icon} Erfolg freigeschaltet: <strong>${name}</strong>`,
      "toast.offlineReady": "📲 Bereit zum Offline-Spielen.",
      "toast.updated": "✨ Auf die neueste Version aktualisiert.",
      "announce.new": ({ cat, n, lives }) => `Neues Rätsel. Kategorie ${cat}. ${n} Buchstaben gesucht. ${lives} Leben.`,
      "announce.correct": ({ l, board }) => `${l} kommt vor. ${board}`,
      "announce.wrong": ({ l, lives }) => `Kein ${l}. Noch ${lives} Leben.`,
      "announce.repeat": ({ l }) => `${l} wurde schon geraten.`,
      "announce.clue": ({ hint }) => `Tipp: ${hint}`,
      "announce.bought": ({ l, lives, board }) => `${l} gekauft. Noch ${lives} Leben. ${board}`,
      "announce.won": ({ answer, score }) => `Gelöst! ${answer}. Du bekommst ${score} Punkte.`,
      "announce.lost": ({ answer }) => `Keine Leben mehr. Die Lösung war ${answer}.`,
      "stats.title": "📊 Deine Statistik",
      "stats.played": "Gespielt",
      "stats.winPct": "Siege %",
      "stats.streak": "Serie",
      "stats.bestStreak": "Beste Serie",
      "stats.bestRound": "Beste Runde",
      "stats.total": "Gesamtpunkte",
      "stats.fastest": "Schnellster Sieg",
      "stats.achievements": "Erfolge",
      "stats.dist": "Fehlversuche bei Siegen",
      "stats.cats": "Siege nach Kategorie",
      "stats.badges": "Erfolge",
      "stats.resetConfirm": "Alle Statistiken, Erfolge und Tagesrätsel zurücksetzen?",
      "help.title": "❓ So wird gespielt",
      "help.body": `
        <p>Errate das versteckte Wort oder den Satz Buchstabe für Buchstabe, bevor das Männchen komplett ist. Die Kategorie wird immer angezeigt. Leerzeichen und Satzzeichen werden automatisch ausgefüllt.</p>
        <ul>
          <li><b>💡 Tipp</b>: zeigt einen Hinweis. Auf Leicht gratis, sonst kostet er 20 % der Punkte dieser Runde.</li>
          <li><b>🔍 Buchstabe kaufen</b>: deckt einen zufälligen Buchstaben auf und kostet ein Leben. Nicht mit dem letzten Leben und nicht für den letzten Buchstaben.</li>
          <li><b>📅 Tagesrätsel</b>: ein gemeinsames Rätsel pro Tag und Sprache, auf Normal. Nur ein Versuch!</li>
          <li><b>Überspringen</b> eines angefangenen Rätsels zählt als Niederlage.</li>
          <li><b>Sprache</b>: Wechsle zwischen Englisch und Deutsch. Deutsche Rätsel enthalten auch Ä, Ö, Ü und ß.</li>
        </ul>
        <h3>Punkte</h3>
        <p>10 Punkte pro selbst geratenem Buchstaben plus 15 pro übrigem Leben, multipliziert mit der Schwierigkeit (Leicht ×1, Normal ×1,5, Schwer ×2) und +10 % pro Sieg in deiner aktuellen Serie (bis +100 %).</p>
        <h3>Tasten</h3>
        <p><kbd>A</kbd>–<kbd>Z</kbd>, <kbd>Ä</kbd> <kbd>Ö</kbd> <kbd>Ü</kbd> <kbd>ß</kbd> raten · <kbd>1</kbd> Tipp · <kbd>2</kbd> Buchstabe kaufen · <kbd>Enter</kbd> nächstes Rätsel · <kbd>0</kbd> Ton aus · <kbd>Esc</kbd> Dialog schließen</p>
        <h3>Als App installieren</h3>
        <p>Nutze den Knopf 📲 Installieren (Chrome, Edge, Android) oder tippe auf iPhone und iPad auf <b>Teilen → Zum Home-Bildschirm</b>. Installiert funktioniert das Spiel auch offline.</p>`,
      "ach.first_win": ["Vom Haken", "Gewinne dein erstes Spiel."],
      "ach.flawless": ["Makellos", "Gewinne ohne einen einzigen Fehlversuch."],
      "ach.close_shave": ["Haarscharf", "Gewinne mit nur noch einem Leben."],
      "ach.comeback": ["Comeback", "Gewinne nach 3 Fehlversuchen in Folge."],
      "ach.purist": ["Ohne Spicken", "Gewinne auf Schwer ohne Tipp und ohne gekauften Buchstaben."],
      "ach.speedy": ["Blitzschnell", "Gewinne in unter 20 Sekunden."],
      "ach.no_vowels": ["Vokalstreik", "Gewinne, ohne einen einzigen Vokal zu raten."],
      "ach.streak3": ["Hattrick", "Gewinne 3 Spiele in Folge."],
      "ach.streak10": ["Unaufhaltsam", "Gewinne 10 Spiele in Folge."],
      "ach.high_roller": ["Großverdiener", "Hol 250+ Punkte in einer Runde."],
      "ach.bookworm": ["Bücherwurm", "Löse 5 Buchtitel."],
      "ach.film_buff": ["Filmfan", "Löse 5 Filmtitel."],
      "ach.idiom_savant": ["Redensart-Profi", "Löse 5 Redewendungen."],
      "ach.globetrotter": ["Weltenbummler", "Gewinne mindestens einmal in jeder Kategorie."],
      "ach.polyglot": ["Polyglott", "Gewinne auf Englisch und auf Deutsch."],
      "ach.daily": ["Tägliche Routine", "Löse ein Tagesrätsel."],
      "ach.centurion": ["Zenturio", "Spiele 100 Spiele."]
    }
  };

  let current = "en";

  function t(key, vars = {}) {
    const value = STRINGS[current][key] ?? STRINGS.en[key];
    if (value === undefined) return key;
    return typeof value === "function" ? value(vars) : value;
  }

  /** Uppercases while keeping ß, which `toUpperCase()` would turn into "SS". */
  function upper(text) {
    return [...text].map((ch) => (ch === "ß" ? ch : ch.toUpperCase())).join("");
  }

  function detectLanguage() {
    const preferred = (global.navigator?.languages || [global.navigator?.language || "en"]).map((l) => l.slice(0, 2));
    return preferred.find((l) => LANGUAGES[l]) || "en";
  }

  const api = {
    LANGUAGES,
    STRINGS,
    t,
    upper,
    detectLanguage,
    setLanguage(lang) {
      current = LANGUAGES[lang] ? lang : "en";
    },
    get language() {
      return current;
    },
    get info() {
      return LANGUAGES[current];
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.I18n = api;
})(typeof window !== "undefined" ? window : globalThis);
