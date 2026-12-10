/*
 * Achievement rules. Names and descriptions live in i18n.js under "ach.<id>".
 * `test` receives the context of a finished round:
 * { won, round, score, difficulty, stats, categoryCount }.
 */
(function (global) {
  "use strict";

  const winsIn = (ctx, id) => ctx.stats.categoryWins[id] || 0;

  global.ACHIEVEMENTS = [
    { id: "first_win", icon: "🎉", test: (c) => c.won },
    { id: "flawless", icon: "💎", test: (c) => c.won && c.round.wrong === 0 },
    { id: "close_shave", icon: "😅", test: (c) => c.won && c.round.livesLeft === 1 },
    { id: "comeback", icon: "🔄", test: (c) => c.won && c.round.maxWrongStreak >= 3 },
    { id: "purist", icon: "🧠", test: (c) => c.won && c.difficulty === "hard" && !c.round.clueBought && c.round.lettersBought === 0 },
    { id: "speedy", icon: "⚡", test: (c) => c.won && c.round.elapsedMs < 20000 },
    { id: "no_vowels", icon: "🚫", test: (c) => c.won && !c.round.guessedAnyVowel },
    { id: "streak3", icon: "🔥", test: (c) => c.stats.currentStreak >= 3 },
    { id: "streak10", icon: "🌋", test: (c) => c.stats.currentStreak >= 10 },
    { id: "high_roller", icon: "💰", test: (c) => c.score >= 250 },
    { id: "bookworm", icon: "📚", test: (c) => winsIn(c, "books") >= 5 },
    { id: "film_buff", icon: "🍿", test: (c) => winsIn(c, "movies") >= 5 },
    { id: "idiom_savant", icon: "🗯️", test: (c) => winsIn(c, "idioms") >= 5 },
    { id: "globetrotter", icon: "🧭", test: (c) => Object.keys(c.stats.categoryWins).length >= c.categoryCount },
    { id: "polyglot", icon: "🌐", test: (c) => (c.stats.languageWins.en || 0) > 0 && (c.stats.languageWins.de || 0) > 0 },
    { id: "daily", icon: "📅", test: (c) => c.won && c.round.daily },
    { id: "centurion", icon: "🏛️", test: (c) => c.stats.played >= 100 }
  ];
})(window);
