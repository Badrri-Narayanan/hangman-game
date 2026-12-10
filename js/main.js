/*
 * Controller: wires the rules (round.js), the board (scene.js), the page
 * controls, stats, achievements and sound together.
 */
(function () {
  "use strict";

  const DIFFICULTIES = {
    easy: { label: "Easy", lives: 8, multiplier: 1, freeClue: true },
    normal: { label: "Normal", lives: 6, multiplier: 1.5, freeClue: false },
    hard: { label: "Hard", lives: 4, multiplier: 2, freeClue: false }
  };

  const WIN_QUIPS = [
    "Rope? What rope?",
    "Free as a bird!",
    "Your vocabulary is showing.",
    "Dictionary, who?",
    "That was smooth.",
    "Not today, gallows!",
    "Big brain energy."
  ];
  const LOSE_QUIPS = [
    "Well, that escalated.",
    "He was hanging in there...",
    "Tough crowd.",
    "So close, yet so noose.",
    "Even the moon winced.",
    "Next one's yours."
  ];
  const WRONG_QUIPS = ["Ouch!", "Nope!", "Yikes!", "Eep!", "Gulp.", "Oof!", "Not that one!"];

  const $ = (id) => document.getElementById(id);
  const els = {
    category: $("category-select"),
    difficulty: $("difficulty-select"),
    clue: $("btn-clue"),
    buy: $("btn-buy"),
    next: $("btn-next"),
    daily: $("btn-daily"),
    stats: $("btn-stats"),
    sound: $("btn-sound"),
    help: $("btn-help"),
    score: $("hud-score"),
    streak: $("hud-streak"),
    best: $("hud-best"),
    time: $("hud-time"),
    status: $("sr-status"),
    toasts: $("toasts"),
    statsDialog: $("stats-dialog"),
    statsBody: $("stats-body"),
    helpDialog: $("help-dialog"),
    resetStats: $("btn-reset-stats")
  };

  const save = SaveData.load();
  const picker = createPicker(HANGMAN_CATEGORIES);
  const state = { scene: null, round: null, difficulty: "normal", sessionScore: 0, timer: null };

  function createPicker(categories) {
    const all = categories.flatMap((cat) =>
      cat.entries.map(([answer, hint]) => ({ answer, hint, category: { id: cat.id, name: cat.name, icon: cat.icon } }))
    );
    const bags = new Map();
    let lastAnswer = null;

    const shuffle = (list) => {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const pool = (categoryId) => (categoryId === "mixed" ? all : all.filter((e) => e.category.id === categoryId));

    // Seeded PRNG so everyone gets the same daily puzzle.
    const mulberry32 = (seed) => () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const hash = (str) => [...str].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

    return {
      total: all.length,
      /** Shuffle-bag: every puzzle in the pool appears once before any repeats. */
      next(categoryId) {
        let bag = bags.get(categoryId);
        if (!bag || bag.length === 0) {
          bag = shuffle(pool(categoryId));
          const last = bag.length - 1;
          if (bag.length > 1 && bag[last].answer === lastAnswer) [bag[0], bag[last]] = [bag[last], bag[0]];
          bags.set(categoryId, bag);
        }
        const entry = bag.pop();
        lastAnswer = entry.answer;
        return entry;
      },
      daily(dateKey) {
        const rng = mulberry32(hash(dateKey));
        return all[Math.floor(rng() * all.length)];
      }
    };
  }

  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  function startRound({ daily = false } = {}) {
    const difficulty = daily ? "normal" : save.settings.difficulty;
    const diff = DIFFICULTIES[difficulty];
    const entry = daily ? picker.daily(todayKey()) : picker.next(save.settings.category);

    const round = new Round({ answer: entry.answer, hint: entry.hint, category: entry.category, maxWrong: diff.lives, daily });
    if (diff.freeClue) round.showClue({ free: true });

    state.round = round;
    state.difficulty = difficulty;
    state.scene.setRound(round, { modeLabel: daily ? "📅 Daily" : diff.label });

    startTimer();
    updateControls();
    announce(`New puzzle. Category ${entry.category.name}. ${countLetters(round)} letters to find. ${round.maxWrong} lives.`);
  }

  function countLetters(round) {
    return [...round.answer].filter(isLetter).length;
  }

  function handleGuess(letter) {
    const round = state.round;
    if (!round || round.over) return;
    Sfx.unlock();

    const result = round.guess(letter);
    if (result.type === "repeat") {
      Sfx.play("repeat");
      state.scene.rejectKey(letter);
      announce(`${letter} was already tried.`);
      return;
    }
    if (result.type === "correct") {
      Sfx.play("correct");
      state.scene.onCorrect(letter, round);
      announce(`${letter} is in it. ${round.maskedAnswer()}`);
    } else if (result.type === "wrong") {
      Sfx.play("wrong");
      state.scene.onWrong(letter, round);
      if (!round.over) state.scene.floatText(pick(WRONG_QUIPS), "#f87171");
      announce(`No ${letter}. ${round.livesLeft} lives left.`);
    }

    updateControls();
    if (round.over) finishRound();
  }

  function useClue() {
    const round = state.round;
    if (!round || round.over || round.clueVisible) return;
    Sfx.unlock();
    round.showClue();
    Sfx.play("hint");
    state.scene.onClueShown(round);
    updateControls();
    announce(`Clue: ${round.hint}`);
  }

  function buyLetter() {
    const round = state.round;
    if (!round || round.over) return;
    Sfx.unlock();
    if (!round.canBuyLetter()) {
      Sfx.play("repeat");
      toast(round.livesLeft <= 1 ? "Can't buy a letter with your last life!" : "Only one letter left. You've got this!");
      return;
    }
    const { letter } = round.buyLetter();
    Sfx.play("coin");
    state.scene.onLetterBought(letter, round);
    updateControls();
    announce(`Bought ${letter}. ${round.livesLeft} lives left. ${round.maskedAnswer()}`);
  }

  /** Leaving a puzzle you've started counts as a loss, so skipping can't protect a streak. */
  function leaveCurrentRound() {
    const round = state.round;
    if (round && !round.over && round.hasProgress) {
      round.forfeit();
      finishRound({ silent: true });
      toast("Puzzle skipped. It counts as a loss.");
    }
  }

  function nextRound() {
    leaveCurrentRound();
    startRound();
  }

  function startDaily() {
    const record = save.daily[todayKey()];
    if (record) {
      toast(record.won ? `You already solved today's puzzle (+${record.score}). Come back tomorrow!` : "You've played today's puzzle. A new one arrives tomorrow!");
      return;
    }
    leaveCurrentRound();
    startRound({ daily: true });
    toast("📅 Daily challenge: everyone gets the same puzzle today.");
  }

  function finishRound({ silent = false } = {}) {
    const round = state.round;
    stopTimer();
    const won = round.won;
    const s = save.stats;

    s.played += 1;
    if (won) {
      s.wins += 1;
      s.currentStreak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.currentStreak);
      s.distribution[round.wrong] = (s.distribution[round.wrong] || 0) + 1;
      s.categoryWins[round.category.id] = (s.categoryWins[round.category.id] || 0) + 1;
      s.fastestMs = s.fastestMs === null ? round.elapsedMs : Math.min(s.fastestMs, round.elapsedMs);
    } else {
      s.losses += 1;
      s.currentStreak = 0;
    }

    const { total: score, parts } = scoreRound(round, {
      multiplier: DIFFICULTIES[state.difficulty].multiplier,
      streak: Math.max(0, s.currentStreak - 1)
    });
    state.sessionScore += score;
    s.totalScore += score;
    s.bestScore = Math.max(s.bestScore, score);

    if (round.daily) save.daily[todayKey()] = { won, score, answer: round.answer };

    const unlocked = checkAchievements({ won, round, score });
    SaveData.save(save);
    updateHud();
    updateControls();

    if (silent) return;

    const seconds = (round.elapsedMs / 1000).toFixed(1);
    if (won) {
      Sfx.play("win");
      state.scene.endRound(round, {
        won,
        title: `You solved it!  +${score}`,
        subtitle: `${pick(WIN_QUIPS)}  ·  ${seconds}s\n${parts.join("  ·  ")}`
      });
      announce(`Solved! ${round.answer}. You scored ${score} points.`);
    } else {
      Sfx.play("lose");
      state.scene.endRound(round, {
        won,
        title: "Out of lives!",
        subtitle: `${pick(LOSE_QUIPS)}  The answer is shown in red.`
      });
      announce(`Out of lives. The answer was ${round.answer}.`);
    }
    unlocked.forEach((a, i) => setTimeout(() => {
      Sfx.play("achievement");
      toast(`${a.icon} Achievement unlocked: <strong>${a.name}</strong>`, "achievement");
    }, 1200 + i * 900));
  }

  function checkAchievements({ won, round, score }) {
    const ctx = { won, round, score, difficulty: state.difficulty, stats: save.stats, categoryCount: HANGMAN_CATEGORIES.length };
    const fresh = [];
    for (const a of ACHIEVEMENTS) {
      if (save.achievements[a.id]) continue;
      if (a.test(ctx)) {
        save.achievements[a.id] = Date.now();
        fresh.push(a);
      }
    }
    return fresh;
  }

  function startTimer() {
    stopTimer();
    renderTime();
    state.timer = setInterval(renderTime, 250);
  }

  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
    renderTime();
  }

  function renderTime() {
    const ms = state.round ? state.round.elapsedMs : 0;
    const total = Math.floor(ms / 1000);
    els.time.textContent = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }

  function updateHud() {
    const s = save.stats;
    els.score.textContent = state.sessionScore;
    els.streak.textContent = s.currentStreak >= 3 ? `${s.currentStreak} 🔥` : s.currentStreak;
    els.best.textContent = s.bestStreak;
    els.streak.parentElement.classList.toggle("on-fire", s.currentStreak >= 3);
  }

  function updateControls() {
    const round = state.round;
    const active = round && !round.over;
    els.clue.disabled = !active || round.clueVisible;
    els.buy.disabled = !active || !round.canBuyLetter();
    els.next.innerHTML = active && round.hasProgress ? "⏭ Skip <kbd>Enter</kbd>" : "🔄 Next word <kbd>Enter</kbd>";
    els.daily.classList.toggle("done", Boolean(save.daily[todayKey()]));
  }

  function renderSoundButton() {
    const muted = save.settings.muted;
    els.sound.textContent = muted ? "🔇" : "🔊";
    els.sound.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    els.sound.setAttribute("aria-pressed", String(muted));
  }

  function toggleMute() {
    save.settings.muted = !save.settings.muted;
    Sfx.setMuted(save.settings.muted);
    SaveData.save(save);
    renderSoundButton();
    if (!save.settings.muted) Sfx.play("click");
  }

  function announce(text) {
    els.status.textContent = text;
  }

  function toast(html, kind = "") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.innerHTML = html;
    els.toasts.appendChild(el);
    setTimeout(() => el.classList.add("leaving"), 3200);
    setTimeout(() => el.remove(), 3700);
  }

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function renderStats() {
    const s = save.stats;
    const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
    const fastest = s.fastestMs === null ? "–" : `${(s.fastestMs / 1000).toFixed(1)}s`;
    const tiles = [
      ["Played", s.played],
      ["Win %", winRate],
      ["Streak", s.currentStreak],
      ["Best streak", s.bestStreak],
      ["Best round", s.bestScore],
      ["Total score", s.totalScore],
      ["Fastest win", fastest],
      ["Achievements", `${Object.keys(save.achievements).length}/${ACHIEVEMENTS.length}`]
    ];

    const maxWrong = DIFFICULTIES.easy.lives;
    const distMax = Math.max(1, ...Object.values(s.distribution));
    const bars = Array.from({ length: maxWrong }, (_, wrong) => {
      const n = s.distribution[wrong] || 0;
      return `<div class="bar-row"><span>${wrong}</span><div class="bar" style="--w:${Math.max(6, (n / distMax) * 100)}%">${n}</div></div>`;
    }).join("");

    const cats = HANGMAN_CATEGORIES.map((c) => `<li><span>${c.icon} ${c.name}</span><b>${s.categoryWins[c.id] || 0}</b></li>`).join("");

    const badges = ACHIEVEMENTS.map((a) => {
      const got = Boolean(save.achievements[a.id]);
      return `<li class="badge ${got ? "unlocked" : ""}" title="${a.desc}"><span class="badge-icon">${got ? a.icon : "🔒"}</span><span><b>${a.name}</b><small>${a.desc}</small></span></li>`;
    }).join("");

    els.statsBody.innerHTML = `
      <div class="stat-grid">${tiles.map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join("")}</div>
      <h3>Wrong guesses in wins</h3>
      <div class="bars">${bars}</div>
      <h3>Wins by category</h3>
      <ul class="cat-list">${cats}</ul>
      <h3>Achievements</h3>
      <ul class="badges">${badges}</ul>`;
  }

  function initControls() {
    els.category.innerHTML =
      `<option value="mixed">🎲 Mixed (${picker.total})</option>` +
      HANGMAN_CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${c.name} (${c.entries.length})</option>`).join("");
    els.category.value = save.settings.category;
    els.difficulty.value = save.settings.difficulty;

    els.category.addEventListener("change", () => {
      save.settings.category = els.category.value;
      SaveData.save(save);
      els.category.blur();
      nextRound();
    });
    els.difficulty.addEventListener("change", () => {
      save.settings.difficulty = els.difficulty.value;
      SaveData.save(save);
      els.difficulty.blur();
      nextRound();
    });

    els.clue.addEventListener("click", useClue);
    els.buy.addEventListener("click", buyLetter);
    els.next.addEventListener("click", () => {
      Sfx.unlock();
      Sfx.play("click");
      nextRound();
    });
    els.daily.addEventListener("click", startDaily);
    els.sound.addEventListener("click", toggleMute);
    els.stats.addEventListener("click", () => {
      renderStats();
      els.statsDialog.showModal();
    });
    els.help.addEventListener("click", () => els.helpDialog.showModal());
    els.resetStats.addEventListener("click", () => {
      if (!confirm("Reset all stats, achievements and daily results?")) return;
      SaveData.reset(save);
      state.sessionScore = 0;
      renderStats();
      updateHud();
      updateControls();
    });
    // After a mouse click, drop focus so Enter means "next puzzle" rather than
    // clicking the same button again. Keyboard users keep normal focus.
    document.querySelectorAll(".topbar button, .toolbar button").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (e.detail > 0) btn.blur();
      });
    });
    document.querySelectorAll("dialog").forEach((dialog) => {
      dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
      });
    });

    window.addEventListener("keydown", onKeyDown);
    Sfx.setMuted(save.settings.muted);
    renderSoundButton();
    updateHud();
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const tag = event.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

    const key = event.key;
    if (/^[a-z]$/i.test(key)) {
      event.preventDefault();
      handleGuess(key.toUpperCase());
    } else if (key === "Enter") {
      if (tag === "BUTTON") return;
      event.preventDefault();
      if (state.round?.over) nextRound();
    } else if (key === "1") {
      useClue();
    } else if (key === "2") {
      buyLetter();
    } else if (key === "0") {
      toggleMute();
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    width: HANGMAN_SIZE.width,
    height: HANGMAN_SIZE.height,
    parent: "game-container",
    backgroundColor: "#1e293b",
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [HangmanScene]
  });

  initControls();
  game.events.once("hangman:ready", (scene) => {
    state.scene = scene;
    startRound();
  });
  game.events.on("hangman:key", handleGuess);
  game.events.on("hangman:next", nextRound);

  // Exposed for debugging in the browser console.
  window.hangman = { state, save, game };
})();
