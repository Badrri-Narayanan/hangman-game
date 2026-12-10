/*
 * Persists stats, achievements, settings and daily results in localStorage.
 */
(function (global) {
  "use strict";

  const KEY = "hangman.save.v1";

  const defaults = () => ({
    stats: {
      played: 0,
      wins: 0,
      losses: 0,
      currentStreak: 0,
      bestStreak: 0,
      bestScore: 0,
      totalScore: 0,
      fastestMs: null,
      distribution: {},
      categoryWins: {},
      languageWins: {}
    },
    achievements: {},
    settings: { muted: false, difficulty: "normal", category: "mixed", language: null },
    daily: {}
  });

  function load() {
    const base = defaults();
    try {
      const raw = global.localStorage.getItem(KEY);
      if (!raw) return base;
      const saved = JSON.parse(raw);
      return {
        stats: { ...base.stats, ...saved.stats },
        achievements: { ...saved.achievements },
        settings: { ...base.settings, ...saved.settings },
        daily: { ...saved.daily }
      };
    } catch (err) {
      return base;
    }
  }

  function save(data) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(data));
    } catch (err) {
      // Private mode or full storage: the game still works, it just forgets.
    }
  }

  function reset(data) {
    const fresh = defaults();
    data.stats = fresh.stats;
    data.achievements = fresh.achievements;
    data.daily = fresh.daily;
    save(data);
  }

  global.SaveData = { load, save, reset };
})(window);
