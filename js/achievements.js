/*
 * Achievement definitions. `test` receives the context of a finished round:
 * { won, round, difficulty, stats, categoryCount }.
 */
(function (global) {
  "use strict";

  const winsIn = (ctx, id) => ctx.stats.categoryWins[id] || 0;

  global.ACHIEVEMENTS = [
    { id: "first_win", icon: "🎉", name: "Off the Hook", desc: "Win your first game.", test: (c) => c.won },
    { id: "flawless", icon: "💎", name: "Flawless", desc: "Win without a single wrong guess.", test: (c) => c.won && c.round.wrong === 0 },
    { id: "close_shave", icon: "😅", name: "Close Shave", desc: "Win with just one life left.", test: (c) => c.won && c.round.livesLeft === 1 },
    { id: "comeback", icon: "🔄", name: "Comeback Kid", desc: "Win after 3 wrong guesses in a row.", test: (c) => c.won && c.round.maxWrongStreak >= 3 },
    { id: "purist", icon: "🧠", name: "No Peeking", desc: "Win on Hard without a clue or a bought letter.", test: (c) => c.won && c.difficulty === "hard" && !c.round.clueBought && c.round.lettersBought === 0 },
    { id: "speedy", icon: "⚡", name: "Speed Demon", desc: "Win in under 20 seconds.", test: (c) => c.won && c.round.elapsedMs < 20000 },
    { id: "no_vowels", icon: "🚫", name: "Vowel Strike", desc: "Win without guessing a single vowel.", test: (c) => c.won && !c.round.guessedAnyVowel },
    { id: "streak3", icon: "🔥", name: "Hat Trick", desc: "Win 3 games in a row.", test: (c) => c.stats.currentStreak >= 3 },
    { id: "streak10", icon: "🌋", name: "Unstoppable", desc: "Win 10 games in a row.", test: (c) => c.stats.currentStreak >= 10 },
    { id: "high_roller", icon: "💰", name: "High Roller", desc: "Score 250+ points in one round.", test: (c) => c.score >= 250 },
    { id: "bookworm", icon: "📚", name: "Bookworm", desc: "Solve 5 book titles.", test: (c) => winsIn(c, "books") >= 5 },
    { id: "film_buff", icon: "🍿", name: "Film Buff", desc: "Solve 5 movie titles.", test: (c) => winsIn(c, "movies") >= 5 },
    { id: "idiom_savant", icon: "🗯️", name: "Idiom Savant", desc: "Solve 5 idioms.", test: (c) => winsIn(c, "idioms") >= 5 },
    { id: "globetrotter", icon: "🧭", name: "Globetrotter", desc: "Win at least once in every category.", test: (c) => Object.keys(c.stats.categoryWins).length >= c.categoryCount },
    { id: "daily", icon: "📅", name: "Daily Grind", desc: "Solve a daily challenge.", test: (c) => c.won && c.round.daily },
    { id: "centurion", icon: "🏛️", name: "Centurion", desc: "Play 100 games.", test: (c) => c.stats.played >= 100 }
  ];
})(window);
