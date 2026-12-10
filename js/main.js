/*
 * Controller: wires the rules (round.js), the board (scene.js), the page
 * controls, translations, stats, achievements, sound and the PWA together.
 */
(function () {
  "use strict";

  const DIFFICULTIES = {
    easy: { lives: 8, multiplier: 1, freeClue: true },
    normal: { lives: 6, multiplier: 1.5, freeClue: false },
    hard: { lives: 4, multiplier: 2, freeClue: false }
  };

  const { t } = I18n;
  const $ = (id) => document.getElementById(id);
  const els = {
    language: $("language-select"),
    category: $("category-select"),
    difficulty: $("difficulty-select"),
    clue: $("btn-clue"),
    buy: $("btn-buy"),
    next: $("btn-next"),
    daily: $("btn-daily"),
    install: $("btn-install"),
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
    helpBody: $("help-body"),
    resetStats: $("btn-reset-stats")
  };

  const save = SaveData.load();
  if (!I18n.LANGUAGES[save.settings.language]) save.settings.language = I18n.detectLanguage();
  I18n.setLanguage(save.settings.language);

  const picker = createPicker(HANGMAN_WORDS);
  const state = {
    scene: null,
    round: null,
    difficulty: "normal",
    modeLabel: "",
    lastEnd: null,
    sessionScore: 0,
    timer: null,
    layout: pickLayout(),
    installPrompt: null
  };

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const categoriesFor = (lang) => HANGMAN_WORDS[lang];
  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const dailyKey = () => `${todayKey()}:${I18n.language}`;

  function createPicker(banks) {
    const pools = {};
    Object.entries(banks).forEach(([lang, categories]) => {
      pools[lang] = categories.flatMap((cat) =>
        cat.entries.map(([answer, hint]) => ({ answer, hint, category: { id: cat.id, name: cat.name, icon: cat.icon } }))
      );
    });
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
    const pool = (lang, categoryId) => (categoryId === "mixed" ? pools[lang] : pools[lang].filter((e) => e.category.id === categoryId));

    // Seeded PRNG so everyone gets the same daily puzzle.
    const mulberry32 = (seed) => () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
    const hash = (str) => [...str].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

    return {
      total: (lang) => pools[lang].length,
      /** Shuffle-bag: every puzzle in the pool appears once before any repeats. */
      next(lang, categoryId) {
        const key = `${lang}:${categoryId}`;
        let bag = bags.get(key);
        if (!bag || bag.length === 0) {
          bag = shuffle(pool(lang, categoryId));
          const last = bag.length - 1;
          if (bag.length > 1 && bag[last].answer === lastAnswer) [bag[0], bag[last]] = [bag[last], bag[0]];
          bags.set(key, bag);
        }
        const entry = bag.pop();
        lastAnswer = entry.answer;
        return entry;
      },
      daily(lang, dateKey) {
        const rng = mulberry32(hash(`${dateKey}:${lang}`));
        return pools[lang][Math.floor(rng() * pools[lang].length)];
      }
    };
  }

  function startRound({ daily = false } = {}) {
    const lang = I18n.language;
    const difficulty = daily ? "normal" : save.settings.difficulty;
    const diff = DIFFICULTIES[difficulty];
    const entry = daily ? picker.daily(lang, todayKey()) : picker.next(lang, save.settings.category);

    const round = new Round({
      answer: entry.answer,
      hint: entry.hint,
      category: entry.category,
      maxWrong: diff.lives,
      daily,
      language: lang,
      alphabet: I18n.info.alphabet,
      vowels: I18n.info.vowels
    });
    if (diff.freeClue) round.showClue({ free: true });

    state.round = round;
    state.difficulty = difficulty;
    state.modeLabel = daily ? t("mode.daily") : t(`diffLabel.${difficulty}`);
    state.lastEnd = null;
    state.scene.setRound(round, { modeLabel: state.modeLabel });

    startTimer();
    updateControls();
    announce(t("announce.new", { cat: entry.category.name, n: [...round.answer].filter((ch) => round.isLetter(ch)).length, lives: round.maxWrong }));
  }

  function handleGuess(letter) {
    const round = state.round;
    if (!round || round.over) return;
    Sfx.unlock();

    const result = round.guess(letter);
    if (result.type === "repeat") {
      Sfx.play("repeat");
      state.scene.rejectKey(letter);
      announce(t("announce.repeat", { l: letter }));
      return;
    }
    if (result.type === "correct") {
      Sfx.play("correct");
      state.scene.onCorrect(letter, round);
      announce(t("announce.correct", { l: letter, board: round.maskedAnswer() }));
    } else if (result.type === "wrong") {
      Sfx.play("wrong");
      vibrate(60);
      state.scene.onWrong(letter, round);
      if (!round.over) state.scene.floatText(pick(t("quips.wrong")), "#f87171");
      announce(t("announce.wrong", { l: letter, lives: round.livesLeft }));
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
    announce(t("announce.clue", { hint: round.hint }));
  }

  function buyLetter() {
    const round = state.round;
    if (!round || round.over) return;
    Sfx.unlock();
    if (!round.canBuyLetter()) {
      Sfx.play("repeat");
      toast(round.livesLeft <= 1 ? t("toast.lastLife") : t("toast.oneLeft"));
      return;
    }
    const { letter } = round.buyLetter();
    Sfx.play("coin");
    state.scene.onLetterBought(letter, round);
    updateControls();
    announce(t("announce.bought", { l: letter, lives: round.livesLeft, board: round.maskedAnswer() }));
  }

  /** Leaving a puzzle you've started counts as a loss, so skipping can't protect a streak. */
  function leaveCurrentRound() {
    const round = state.round;
    if (round && !round.over && round.hasProgress) {
      round.forfeit();
      finishRound({ silent: true });
      toast(t("toast.skipped"));
    }
  }

  function nextRound() {
    leaveCurrentRound();
    startRound();
  }

  function startDaily() {
    const record = save.daily[dailyKey()];
    if (record) {
      toast(record.won ? t("toast.dailyDoneWon", { score: record.score }) : t("toast.dailyDoneLost"));
      return;
    }
    leaveCurrentRound();
    startRound({ daily: true });
    toast(t("toast.dailyStart"));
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
      s.languageWins[round.language] = (s.languageWins[round.language] || 0) + 1;
      s.fastestMs = s.fastestMs === null ? round.elapsedMs : Math.min(s.fastestMs, round.elapsedMs);
    } else {
      s.losses += 1;
      s.currentStreak = 0;
    }

    const { total: score, breakdown } = scoreRound(round, {
      multiplier: DIFFICULTIES[state.difficulty].multiplier,
      streak: Math.max(0, s.currentStreak - 1)
    });
    state.sessionScore += score;
    s.totalScore += score;
    s.bestScore = Math.max(s.bestScore, score);

    if (round.daily) save.daily[dailyKey()] = { won, score, answer: round.answer };

    const unlocked = checkAchievements({ won, round, score });
    SaveData.save(save);
    updateHud();
    updateControls();

    if (silent) return;

    state.lastEnd = won
      ? { won, title: t("result.win", { score }), subtitle: `${pick(t("quips.win"))}  ·  ${formatSeconds(round.elapsedMs)}\n${describeScore(breakdown)}` }
      : { won, title: t("result.lose"), subtitle: t("result.loseSub", { quip: pick(t("quips.lose")) }) };
    Sfx.play(won ? "win" : "lose");
    if (!won) vibrate([80, 60, 160]);
    state.scene.endRound(round, state.lastEnd);
    announce(won ? t("announce.won", { answer: round.answer, score }) : t("announce.lost", { answer: round.answer }));

    unlocked.forEach((a, i) =>
      setTimeout(() => {
        Sfx.play("achievement");
        toast(t("toast.achievement", { icon: a.icon, name: t(`ach.${a.id}`)[0] }), "achievement");
      }, 1200 + i * 900)
    );
  }

  function describeScore({ guessedLetters, livesLeft, multiplier, streakPct, clueBought }) {
    const parts = [t("score.letters", { n: guessedLetters }), t("score.lives", { n: livesLeft }), t("score.diff", { m: multiplier })];
    if (streakPct > 0) parts.push(t("score.streak", { p: streakPct }));
    if (clueBought) parts.push(t("score.clue"));
    return parts.join("  ·  ");
  }

  function formatSeconds(ms) {
    const value = new Intl.NumberFormat(I18n.info.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000);
    return `${value} s`;
  }

  function checkAchievements({ won, round, score }) {
    const ctx = { won, round, score, difficulty: state.difficulty, stats: save.stats, categoryCount: categoriesFor(round.language).length };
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
    const total = Math.floor((state.round ? state.round.elapsedMs : 0) / 1000);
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
    els.next.innerHTML = active && round.hasProgress ? t("btn.skip") : t("btn.next");
    els.daily.classList.toggle("done", Boolean(save.daily[dailyKey()]));
  }

  function renderSoundButton() {
    const muted = save.settings.muted;
    els.sound.textContent = muted ? "🔇" : "🔊";
    els.sound.setAttribute("aria-label", muted ? t("aria.unmute") : t("aria.mute"));
    els.sound.setAttribute("aria-pressed", String(muted));
  }

  function toggleMute() {
    save.settings.muted = !save.settings.muted;
    Sfx.setMuted(save.settings.muted);
    SaveData.save(save);
    renderSoundButton();
    if (!save.settings.muted) Sfx.play("click");
  }

  function vibrate(pattern) {
    if (!save.settings.muted) navigator.vibrate?.(pattern);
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

  function applyTranslations() {
    const lang = I18n.language;
    document.documentElement.lang = lang;
    document.title = t("app.title");
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", t(el.dataset.i18nAria));
      el.setAttribute("title", t(el.dataset.i18nAria));
    });
    els.helpBody.innerHTML = t("help.body");

    els.category.innerHTML =
      `<option value="mixed">${t("cat.mixed")} (${picker.total(lang)})</option>` +
      categoriesFor(lang).map((c) => `<option value="${c.id}">${c.icon} ${c.name} (${c.entries.length})</option>`).join("");
    els.category.value = save.settings.category;
    if (els.category.value !== save.settings.category) {
      save.settings.category = "mixed";
      els.category.value = "mixed";
    }
    els.difficulty.value = save.settings.difficulty;
    els.language.value = lang;
    renderSoundButton();
    updateControls();
  }

  function changeLanguage(lang) {
    save.settings.language = lang;
    SaveData.save(save);
    I18n.setLanguage(lang);
    applyTranslations();
    nextRound();
  }

  function renderStats() {
    const s = save.stats;
    const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
    const fastest = s.fastestMs === null ? "–" : formatSeconds(s.fastestMs);
    const tiles = [
      [t("stats.played"), s.played],
      [t("stats.winPct"), winRate],
      [t("stats.streak"), s.currentStreak],
      [t("stats.bestStreak"), s.bestStreak],
      [t("stats.bestRound"), s.bestScore],
      [t("stats.total"), s.totalScore],
      [t("stats.fastest"), fastest],
      [t("stats.achievements"), `${Object.keys(save.achievements).length}/${ACHIEVEMENTS.length}`]
    ];

    const maxWrong = DIFFICULTIES.easy.lives;
    const distMax = Math.max(1, ...Object.values(s.distribution));
    const bars = Array.from({ length: maxWrong }, (_, wrong) => {
      const n = s.distribution[wrong] || 0;
      return `<div class="bar-row"><span>${wrong}</span><div class="bar" style="--w:${Math.max(6, (n / distMax) * 100)}%">${n}</div></div>`;
    }).join("");

    const cats = categoriesFor(I18n.language)
      .map((c) => `<li><span>${c.icon} ${c.name}</span><b>${s.categoryWins[c.id] || 0}</b></li>`)
      .join("");

    const badges = ACHIEVEMENTS.map((a) => {
      const got = Boolean(save.achievements[a.id]);
      const [name, desc] = t(`ach.${a.id}`);
      return `<li class="badge ${got ? "unlocked" : ""}" title="${desc}"><span class="badge-icon">${got ? a.icon : "🔒"}</span><span><b>${name}</b><small>${desc}</small></span></li>`;
    }).join("");

    els.statsBody.innerHTML = `
      <div class="stat-grid">${tiles.map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join("")}</div>
      <h3>${t("stats.dist")}</h3>
      <div class="bars">${bars}</div>
      <h3>${t("stats.cats")}</h3>
      <ul class="cat-list">${cats}</ul>
      <h3>${t("stats.badges")}</h3>
      <ul class="badges">${badges}</ul>`;
  }

  /* Layout: a tall board for phones held upright, a wide one otherwise */

  function pickLayout() {
    return window.innerHeight > window.innerWidth * 1.1 ? "portrait" : "landscape";
  }

  function applyLayout(game) {
    const next = pickLayout();
    if (next !== state.layout) {
      state.layout = next;
      document.body.dataset.layout = next;
      const { w, h } = HANGMAN_LAYOUTS[next];
      game.registry.set("layout", next);
      game.scale.setGameSize(w, h);
      state.scene?.scene.restart();
    }
    // The container's size comes from CSS, which may only settle after this
    // resize event, so re-measure on the next frame.
    requestAnimationFrame(() => game.scale.refresh());
  }

  function initPwa() {
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      state.installPrompt = event;
      els.install.hidden = false;
    });
    window.addEventListener("appinstalled", () => {
      state.installPrompt = null;
      els.install.hidden = true;
    });
    els.install.addEventListener("click", async () => {
      if (!state.installPrompt) return;
      state.installPrompt.prompt();
      await state.installPrompt.userChoice;
      state.installPrompt = null;
      els.install.hidden = true;
    });

    if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      toast(hadController ? t("toast.updated") : t("toast.offlineReady"));
    });
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Offline support is optional; the game works without it.
    });
  }

  function initControls() {
    els.language.innerHTML = Object.entries(I18n.LANGUAGES)
      .map(([code, info]) => `<option value="${code}">${info.flag} ${info.name}</option>`)
      .join("");

    els.language.addEventListener("change", () => {
      els.language.blur();
      changeLanguage(els.language.value);
    });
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
      if (!confirm(t("stats.resetConfirm"))) return;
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
    applyTranslations();
    updateHud();
  }

  /** Maps a physical key to a letter of the current alphabet, keeping ß as ß. */
  function letterFromKey(key) {
    if (key.length !== 1) return null;
    const letter = I18n.upper(key);
    return I18n.info.alphabet.includes(letter) ? letter : null;
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const tag = event.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

    const letter = letterFromKey(event.key);
    if (letter) {
      event.preventDefault();
      handleGuess(letter);
    } else if (event.key === "Enter") {
      if (tag === "BUTTON") return;
      event.preventDefault();
      if (state.round?.over) nextRound();
    } else if (event.key === "1") {
      useClue();
    } else if (event.key === "2") {
      buyLetter();
    } else if (event.key === "0") {
      toggleMute();
    }
  }

  document.body.dataset.layout = state.layout;
  const { w, h } = HANGMAN_LAYOUTS[state.layout];
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    width: w,
    height: h,
    parent: "game-container",
    backgroundColor: "#1e293b",
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [HangmanScene]
  });
  game.registry.set("layout", state.layout);

  initControls();
  initPwa();

  game.events.on("hangman:ready", (scene) => {
    state.scene = scene;
    if (state.round) scene.restoreRound(state.round, { modeLabel: state.modeLabel, end: state.lastEnd });
    else startRound();
  });
  game.events.on("hangman:key", handleGuess);
  game.events.on("hangman:next", nextRound);

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => applyLayout(game), 200);
  });

  // Exposed for debugging in the browser console.
  window.hangman = { state, save, game };
})();
