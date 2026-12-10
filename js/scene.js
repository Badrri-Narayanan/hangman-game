/*
 * Phaser scene: draws and animates the board. It holds no game rules; the
 * controller (main.js) tells it what happened and it reacts. Clicks on the
 * on-screen keyboard and the Next button are emitted on `game.events`.
 *
 * Two layouts share the same drawing code: a wide one for desktops and
 * landscape screens, and a tall one so phones held upright get big keys.
 */
(function (global) {
  "use strict";

  const LAYOUTS = {
    landscape: {
      w: 960,
      h: 600,
      stage: { x: 0, y: 0, scale: 1 },
      header: { x: 655, y: 38 },
      word: { x: 655, y: 150, width: 560 },
      clue: { x: 655, y: 272, wrap: 540 },
      lives: { x: 655, y: 312 },
      float: { x: 655, y: 238, rise: 38 },
      result: { x: 655, y: 306, wrap: 540 },
      keyboard: { cx: 480, top: 432, maxW: 860, keyH: 52, gap: 8, pad: 18, maxKeyW: 56, cols: (n) => Math.ceil(n / 2) }
    },
    portrait: {
      w: 600,
      h: 960,
      stage: { x: 8, y: 40, scale: 0.66 },
      header: { x: 300, y: 30 },
      word: { x: 300, y: 400, width: 560 },
      clue: { x: 422, y: 215, wrap: 320 },
      lives: { x: 422, y: 150 },
      float: { x: 422, y: 100, rise: 34 },
      result: { x: 300, y: 520, wrap: 560 },
      keyboard: { cx: 300, top: 636, maxW: 570, keyH: 66, gap: 8, pad: 14, maxKeyW: 74, cols: (n) => (n > 28 ? 8 : 7) }
    }
  };

  const TILE_SIZES = [46, 42, 38, 34, 30, 27, 24];
  const MAX_WORD_LINES = 3;
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const BODY_PARTS = 6;
  const ARM_PARTS = [2, 3];

  const COLOR = {
    wood: 0x92400e,
    woodLight: 0xb45309,
    rope: 0xd6a35c,
    limb: 0xf1f5f9,
    head: 0xfcd34d,
    ink: 0x0f172a,
    grass: 0x166534,
    keyIdle: 0x334155,
    keyHover: 0x475569,
    keyStroke: 0x64748b,
    keyCorrect: 0x15803d,
    keyWrong: 0x7f1d1d,
    keyHint: 0xb45309,
    underline: 0x64748b,
    underlineDone: 0x22c55e,
    underlineHint: 0xf59e0b,
    underlineMiss: 0xef4444
  };

  const CONFETTI = [0xf87171, 0xfbbf24, 0x34d399, 0x60a5fa, 0xa78bfa, 0xf472b6];
  const t = (key, vars) => global.I18n.t(key, vars);

  /** Splits an answer into lines of whole words and picks the largest tile size that fits. */
  function layoutAnswer(answer, width = LAYOUTS.landscape.word.width) {
    const words = answer.split(" ");
    for (const size of TILE_SIZES) {
      const step = size + Math.round(size * 0.18);
      const maxChars = Math.floor((width + step - size) / step);
      if (words.some((w) => w.length > maxChars)) continue;
      const lines = [];
      let current = "";
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length <= maxChars) current = candidate;
        else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
      if (lines.length <= MAX_WORD_LINES) return { size, step, lines };
    }
    const size = TILE_SIZES[TILE_SIZES.length - 1];
    return { size, step: size + 4, lines: [answer] };
  }

  class HangmanScene extends Phaser.Scene {
    constructor() {
      super("HangmanScene");
    }

    create() {
      this.L = LAYOUTS[this.game.registry.get("layout")] || LAYOUTS.landscape;
      this.cameras.main.setBackgroundColor("#1e293b");

      const { x, y, scale } = this.L.stage;
      this.stage = this.add.container(x, y).setScale(scale);
      this.createBackdrop();
      this.createGallows();
      this.createFigure();

      this.createHeader();
      this.createClueAndLives();
      this.createResultPanel();
      this.keyboardPanel = this.add.graphics();
      this.keys = new Map();
      this.keyboardAlphabet = "";
      this.wordContainer = null;
      this.tiles = [];
      this.activeFloat = null;
      this.game.events.emit("hangman:ready", this);
    }

    /* Static scenery, drawn inside `this.stage` so the portrait layout can shrink it. */

    createBackdrop() {
      const moon = this.add.graphics();
      moon.fillStyle(0xfef9c3, 0.9).fillCircle(60, 52, 20);
      moon.fillStyle(0x1e293b, 1).fillCircle(70, 46, 17);
      this.stage.add(moon);

      for (let i = 0; i < 14; i++) {
        const star = this.add.circle(Phaser.Math.Between(20, 360), Phaser.Math.Between(15, 200), 1.5, 0xffffff, 0.6);
        this.stage.add(star);
        this.tweens.add({
          targets: star,
          alpha: 0.1,
          duration: Phaser.Math.Between(900, 2200),
          yoyo: true,
          repeat: -1,
          delay: Phaser.Math.Between(0, 1500)
        });
      }

      [[90, 0.07, 26000], [150, 0.05, 34000]].forEach(([cy, alpha, duration]) => {
        const cloud = this.add.graphics();
        cloud.fillStyle(0xffffff, alpha);
        cloud.fillCircle(0, 0, 18).fillCircle(20, -8, 22).fillCircle(42, 0, 16).fillRect(0, -2, 42, 18);
        cloud.setPosition(-80, cy);
        this.stage.add(cloud);
        this.tweens.add({ targets: cloud, x: { from: -80, to: 400 }, duration, repeat: -1 });
      });

      const ground = this.add.graphics();
      ground.fillStyle(COLOR.grass, 1).fillRoundedRect(30, 362, 320, 22, 11);
      this.stage.add(ground);
    }

    createGallows() {
      const g = this.add.graphics();
      g.fillStyle(COLOR.wood, 1);
      g.fillRect(70, 350, 170, 14);
      g.fillRect(124, 52, 14, 300);
      g.fillRect(124, 46, 172, 14);
      g.lineStyle(10, COLOR.woodLight, 1);
      g.lineBetween(131, 110, 185, 56);
      this.stage.add(g);
    }

    createFigure() {
      // The rig hangs from the beam so swinging pivots there.
      this.rig = this.add.container(282, 60);
      this.rope = this.add.graphics();
      this.figure = this.add.container(0, 0);
      this.rig.add([this.rope, this.figure]);
      this.stage.add(this.rig);

      const limb = () => this.add.graphics().lineStyle(5, COLOR.limb, 1);
      const line = (g, x1, y1, x2, y2) => {
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.strokePath();
        return g;
      };

      const head = this.add.graphics();
      head.fillStyle(COLOR.head, 1).fillCircle(0, 72, 28);
      head.lineStyle(4, 0xf59e0b, 1).strokeCircle(0, 72, 28);

      this.parts = [
        head,
        line(limb(), 0, 100, 0, 180),
        line(limb(), 0, 118, -38, 152),
        line(limb(), 0, 118, 38, 152),
        line(limb(), 0, 180, -32, 240),
        line(limb(), 0, 180, 32, 240)
      ];
      this.armsUp = limb();
      line(this.armsUp, 0, 118, -40, 82);
      line(this.armsUp, 0, 118, 40, 82);

      this.face = this.add.graphics();
      this.figure.add([...this.parts.slice(1), this.armsUp, head, this.face]);
    }

    createHeader() {
      const { y } = this.L.header;
      this.headerGfx = this.add.graphics();
      this.categoryText = this.add.text(0, y, "", { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#e0f2fe" }).setOrigin(0.5);
      this.modeText = this.add.text(0, y, "", { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#fef3c7" }).setOrigin(0.5);
    }

    createClueAndLives() {
      const { clue, lives } = this.L;
      this.clueText = this.add
        .text(clue.x, clue.y, "", { fontFamily: FONT, fontSize: "18px", color: "#7dd3fc", align: "center", wordWrap: { width: clue.wrap } })
        .setOrigin(0.5);
      this.livesContainer = this.add.container(lives.x, lives.y);
      this.hearts = [];
    }

    createResultPanel() {
      const { result } = this.L;
      this.resultTitle = this.add
        .text(0, 0, "", { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#f8fafc" })
        .setOrigin(0.5);
      this.resultSub = this.add
        .text(0, 36, "", { fontFamily: FONT, fontSize: "15px", color: "#cbd5e1", align: "center", wordWrap: { width: result.wrap } })
        .setOrigin(0.5);

      const btnBg = this.add.graphics();
      const drawBtn = (color) => btnBg.clear().fillStyle(color, 1).fillRoundedRect(-110, -21, 220, 42, 21);
      drawBtn(0x0284c7);
      this.nextLabel = this.add
        .text(0, 0, "", { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#ffffff" })
        .setOrigin(0.5);
      this.nextButton = this.add.container(0, 78, [btnBg, this.nextLabel]).setSize(220, 42);
      this.nextButton.on("pointerover", () => drawBtn(0x0369a1));
      this.nextButton.on("pointerout", () => drawBtn(0x0284c7));
      this.nextButton.on("pointerdown", () => this.game.events.emit("hangman:next"));
      this.resetNextButton = () => drawBtn(0x0284c7);

      this.resultPanel = this.add.container(result.x, result.y, [this.resultTitle, this.resultSub, this.nextButton]);
      this.resultPanel.setVisible(false);
    }

    /** (Re)builds the on-screen keys when the alphabet changes, e.g. German adds Ä Ö Ü ß. */
    buildKeyboard(alphabet) {
      const signature = alphabet.join("");
      if (signature === this.keyboardAlphabet) return;
      this.keyboardAlphabet = signature;
      this.keys.forEach((entry) => entry.key.destroy());
      this.keys.clear();

      const k = this.L.keyboard;
      const n = alphabet.length;
      const cols = k.cols(n);
      const rows = Math.ceil(n / cols);
      const keyW = Math.min(k.maxKeyW, Math.floor((k.maxW - (cols - 1) * k.gap) / cols));
      const fullW = cols * keyW + (cols - 1) * k.gap;
      const fontSize = Math.round(Math.min(22, keyW * 0.42 + 4));

      this.keyboardPanel
        .clear()
        .fillStyle(0x0f172a, 0.55)
        .fillRoundedRect(k.cx - fullW / 2 - k.pad, k.top, fullW + k.pad * 2, rows * k.keyH + (rows - 1) * k.gap + k.pad * 2, 18);

      alphabet.forEach((letter, i) => {
        const row = Math.floor(i / cols);
        const inRow = Math.min(cols, n - row * cols);
        const rowW = inRow * keyW + (inRow - 1) * k.gap;
        const x = k.cx - rowW / 2 + keyW / 2 + (i % cols) * (keyW + k.gap);
        const y = k.top + k.pad + k.keyH / 2 + row * (k.keyH + k.gap);

        const bg = this.add.graphics();
        const slash = this.add.graphics();
        const label = this.add
          .text(0, 0, letter, { fontFamily: FONT, fontSize: `${fontSize}px`, fontStyle: "bold", color: "#f8fafc" })
          .setOrigin(0.5);
        const key = this.add.container(x, y, [bg, label, slash]).setSize(keyW, k.keyH);
        const entry = { key, bg, label, slash, w: keyW, h: k.keyH, state: "idle" };
        this.keys.set(letter, entry);

        key.on("pointerover", () => {
          if (entry.state !== "idle") return;
          this.paintKey(entry, COLOR.keyHover);
          this.tweens.add({ targets: key, scale: 1.08, duration: 90 });
        });
        key.on("pointerout", () => {
          if (entry.state !== "idle") return;
          this.paintKey(entry, COLOR.keyIdle);
          this.tweens.add({ targets: key, scale: 1, duration: 90 });
        });
        key.on("pointerdown", () => this.game.events.emit("hangman:key", letter));
      });
    }

    paintKey(entry, fill, stroke = COLOR.keyStroke) {
      const { bg, w, h } = entry;
      bg.clear();
      bg.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
      bg.lineStyle(1.5, stroke, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    }

    setRound(round, { modeLabel }) {
      this.round = round;
      this.ended = false;
      this.tweens.killTweensOf([this.rig, this.figure]);

      this.buildKeyboard([...round.alphabet]);
      this.drawHeader(`${round.category.icon}  ${round.category.name}`, modeLabel);
      this.resetFigure();
      this.buildWord(round);
      this.buildHearts(round.maxWrong);
      this.refreshClue(round, false);
      this.nextLabel.setText(t("btn.nextPuzzle"));
      this.resultPanel.setVisible(false);
      this.livesContainer.setVisible(true);
      this.resetKeyboard();
    }

    /** Redraws a round already in progress (after the layout changed), without replaying animations. */
    restoreRound(round, { modeLabel, end }) {
      this.setRound(round, { modeLabel });
      round.guessed.forEach((letter) => this.markKey(letter, round.letters.has(letter) ? "correct" : "wrong", true));
      round.revealed.forEach((letter) => {
        this.markKey(letter, "hint", true);
        this.revealLetter(letter, "hint", true);
      });
      round.guessed.forEach((letter) => this.revealLetter(letter, "guess", true));
      this.hearts.slice(0, round.used).forEach((heart) => heart.setText("♡").setColor("#475569"));
      this.syncFigure(round, true);
      if (round.over && end) this.endRound(round, end, { instant: true });
    }

    drawHeader(category, mode) {
      this.categoryText.setText(category);
      this.modeText.setText(mode);
      const padX = 18;
      const catW = this.categoryText.width + padX * 2;
      const modeW = this.modeText.width + padX * 2;
      const gap = 10;
      const left = this.L.header.x - (catW + gap + modeW) / 2;
      const top = this.L.header.y - 16;
      this.categoryText.setX(left + catW / 2);
      this.modeText.setX(left + catW + gap + modeW / 2);

      const g = this.headerGfx.clear();
      g.fillStyle(0x0369a1, 1).fillRoundedRect(left, top, catW, 32, 16);
      g.fillStyle(0x78350f, 1).fillRoundedRect(left + catW + gap, top, modeW, 32, 16);

      [this.categoryText, this.modeText].forEach((text) => {
        text.setScale(0.6);
        this.tweens.add({ targets: text, scale: 1, duration: 400, ease: "Back.easeOut" });
      });
    }

    resetFigure() {
      this.rig.setAngle(0);
      this.figure.setPosition(0, 0);
      this.parts.forEach((p) => p.setVisible(false).setAlpha(1).setY(0));
      this.armsUp.setVisible(false);
      this.face.setVisible(false);
      this.visibleParts = 0;
      this.drawRope(false);
      this.startSway();
    }

    startSway() {
      this.tweens.add({ targets: this.rig, angle: { from: -1.5, to: 1.5 }, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    drawRope(snapped) {
      const g = this.rope.clear().lineStyle(4, COLOR.rope, 1);
      if (snapped) {
        g.lineBetween(0, 0, 0, 18);
        g.lineBetween(0, 18, -4, 24);
        g.lineBetween(0, 18, 4, 25);
      } else {
        g.lineBetween(0, 0, 0, 46);
      }
    }

    buildWord(round) {
      if (this.wordContainer) this.wordContainer.destroy();
      this.wordContainer = this.add.container(0, 0);
      this.tiles = [];

      const area = this.L.word;
      const { size, step, lines } = layoutAnswer(round.answer, area.width);
      const lineH = Math.round(size * 1.35);
      const top = area.y - ((lines.length - 1) * lineH) / 2;

      lines.forEach((lineText, row) => {
        const lineW = lineText.length * step - (step - size);
        let x = area.x - lineW / 2 + size / 2;
        const y = top + row * lineH;
        for (const ch of lineText) {
          if (ch !== " ") {
            const letter = round.isLetter(ch);
            const text = this.add
              .text(x, y, ch, { fontFamily: FONT, fontSize: `${Math.round(size * 0.78)}px`, fontStyle: "bold", color: "#f8fafc" })
              .setOrigin(0.5);
            let underline = null;
            if (letter) {
              underline = this.add.rectangle(x, y + size * 0.55, size * 0.86, 4, COLOR.underline);
              text.setAlpha(0).setScale(0.2);
              this.wordContainer.add(underline);
            } else {
              text.setColor("#94a3b8");
            }
            this.wordContainer.add(text);
            this.tiles.push({ ch, text, underline, baseY: y, shown: !letter });
          }
          x += step;
        }
      });
    }

    buildHearts(count) {
      this.livesContainer.removeAll(true);
      this.hearts = [];
      const spacing = 30;
      for (let i = 0; i < count; i++) {
        const heart = this.add
          .text((i - (count - 1) / 2) * spacing, 0, "♥", { fontFamily: FONT, fontSize: "26px", color: "#f43f5e" })
          .setOrigin(0.5);
        this.hearts.push(heart);
        this.livesContainer.add(heart);
      }
    }

    refreshClue(round, animate) {
      if (round.clueVisible) {
        this.clueText.setColor("#7dd3fc").setFontStyle("bold").setText(`💡 ${round.hint}`);
        if (animate) {
          this.clueText.setAlpha(0).setScale(0.85);
          this.tweens.add({ targets: this.clueText, alpha: 1, scale: 1, duration: 450, ease: "Back.easeOut" });
        }
      } else {
        this.clueText.setColor("#64748b").setFontStyle("normal").setText(t("clue.hidden"));
      }
    }

    resetKeyboard() {
      this.keys.forEach((entry) => {
        entry.state = "idle";
        entry.key.setAlpha(1).setScale(1).setInteractive({ useHandCursor: true });
        entry.label.setColor("#f8fafc");
        entry.slash.clear();
        this.paintKey(entry, COLOR.keyIdle);
      });
    }

    onCorrect(letter, round) {
      this.markKey(letter, "correct");
      const count = this.revealLetter(letter, "guess");
      this.bounce(this.figure, -10);
      this.flashFace("ecstatic", round);
      if (count >= 3) this.floatText(t("float.combo", { n: count }), "#fbbf24");
      else if (count === 2) this.floatText(t("float.double"), "#4ade80");
    }

    onWrong(letter, round) {
      this.markKey(letter, "wrong");
      this.cameras.main.shake(180, 0.006);
      this.loseHeart(round);
      this.syncFigure(round);
    }

    onLetterBought(letter, round) {
      this.markKey(letter, "hint");
      this.revealLetter(letter, "hint");
      this.loseHeart(round);
      this.syncFigure(round);
      this.floatText(t("float.bought", { l: letter }), "#fbbf24");
    }

    onClueShown(round) {
      this.refreshClue(round, true);
    }

    rejectKey(letter) {
      const entry = this.keys.get(letter);
      if (entry) {
        this.tweens.killTweensOf(entry.key);
        entry.key.setScale(1);
        const x = entry.key.x;
        this.tweens.add({ targets: entry.key, x: { from: x - 6, to: x }, duration: 260, ease: "Elastic.easeOut" });
      }
      this.floatText(t("float.already", { l: letter }), "#94a3b8");
    }

    markKey(letter, state, instant = false) {
      const entry = this.keys.get(letter);
      if (!entry) return;
      entry.state = state;
      entry.key.disableInteractive();
      this.tweens.killTweensOf(entry.key);
      entry.key.setScale(1);
      if (!instant) this.tweens.add({ targets: entry.key, scale: { from: 0.8, to: 1 }, duration: 260, ease: "Back.easeOut" });

      if (state === "correct") {
        this.paintKey(entry, COLOR.keyCorrect, 0x22c55e);
        entry.label.setColor("#dcfce7");
      } else if (state === "wrong") {
        this.paintKey(entry, COLOR.keyWrong, 0xb91c1c);
        entry.label.setColor("#fca5a5");
        entry.slash.clear().lineStyle(3, 0xfca5a5, 0.8).lineBetween(-entry.w / 2 + 10, entry.h / 2 - 10, entry.w / 2 - 10, -entry.h / 2 + 10);
      } else if (state === "hint") {
        this.paintKey(entry, COLOR.keyHint, 0xf59e0b);
        entry.label.setColor("#fef3c7");
      }
    }

    /** Reveals every tile holding `letter`. Returns how many tiles were revealed. */
    revealLetter(letter, kind, instant = false) {
      const style = {
        guess: { color: "#f8fafc", line: COLOR.underlineDone },
        hint: { color: "#fbbf24", line: COLOR.underlineHint },
        missed: { color: "#f87171", line: COLOR.underlineMiss }
      }[kind];
      let delay = 0;
      let count = 0;
      this.tiles.forEach((tile) => {
        if (tile.ch !== letter || tile.shown) return;
        tile.shown = true;
        count += 1;
        tile.text.setColor(style.color);
        tile.underline?.setFillStyle(style.line);
        if (instant) {
          tile.text.setAlpha(1).setScale(1);
          return;
        }
        this.tweens.add({ targets: tile.text, alpha: 1, scale: 1, duration: 380, delay, ease: "Back.easeOut" });
        if (kind !== "missed") this.time.delayedCall(delay, () => global.Sfx.play("pop"));
        delay += 70;
      });
      return count;
    }

    loseHeart(round) {
      const heart = this.hearts[round.used - 1];
      if (!heart) return;
      this.tweens.add({
        targets: heart,
        scale: { from: 1.6, to: 1 },
        duration: 400,
        ease: "Back.easeOut",
        onStart: () => heart.setText("♡").setColor("#475569")
      });
    }

    /** Shows body parts in proportion to lives spent, so 4, 6 and 8 lives all end on a full figure. */
    syncFigure(round, instant = false) {
      const target = Math.min(BODY_PARTS, Math.round((round.used * BODY_PARTS) / round.maxWrong));
      for (let i = this.visibleParts; i < target; i++) {
        const part = this.parts[i];
        if (i === 0) this.face.setVisible(true);
        if (instant) {
          part.setVisible(true).setAlpha(1).setY(0);
          continue;
        }
        const delay = (i - this.visibleParts) * 140;
        part.setVisible(true).setAlpha(0).setY(-14);
        this.tweens.add({ targets: part, alpha: 1, y: 0, duration: 420, delay, ease: "Bounce.easeOut" });
        this.time.delayedCall(delay, () => global.Sfx.play("plop"));
      }
      this.visibleParts = Math.max(this.visibleParts, target);
      this.drawFace(this.moodFor(round));
    }

    moodFor(round) {
      const ratio = round.used / round.maxWrong;
      if (ratio === 0) return "happy";
      if (ratio < 0.5) return "neutral";
      return "worried";
    }

    flashFace(mood, round) {
      this.drawFace(mood);
      this.time.delayedCall(650, () => {
        if (!this.ended && this.round === round) this.drawFace(this.moodFor(round));
      });
    }

    drawFace(mood) {
      const g = this.face.clear();
      const ink = COLOR.ink;
      if (mood === "dead") {
        g.lineStyle(3, ink, 1);
        [-10, 10].forEach((x) => {
          g.lineBetween(x - 5, 63, x + 5, 73);
          g.lineBetween(x + 5, 63, x - 5, 73);
        });
        g.lineBetween(-9, 87, 9, 87);
        g.fillStyle(0xef4444, 1).fillEllipse(4, 92, 9, 11);
        return;
      }

      g.fillStyle(ink, 1);
      g.fillCircle(-10, 67, mood === "worried" ? 4.5 : 3.5);
      g.fillCircle(10, 67, mood === "worried" ? 4.5 : 3.5);
      g.lineStyle(3, ink, 1);

      if (mood === "happy") {
        g.beginPath();
        g.arc(0, 78, 11, Phaser.Math.DegToRad(20), Phaser.Math.DegToRad(160));
        g.strokePath();
      } else if (mood === "ecstatic") {
        g.beginPath();
        g.arc(0, 79, 12, 0, Math.PI);
        g.closePath();
        g.fillPath();
        g.fillStyle(0xef4444, 1).fillEllipse(0, 87, 10, 5);
      } else if (mood === "neutral") {
        g.lineBetween(-8, 86, 8, 86);
      } else {
        g.beginPath();
        g.arc(0, 95, 10, Phaser.Math.DegToRad(205), Phaser.Math.DegToRad(335));
        g.strokePath();
        g.lineBetween(-16, 57, -5, 60);
        g.lineBetween(16, 57, 5, 60);
        g.fillStyle(0x7dd3fc, 1).fillCircle(24, 66, 4).fillTriangle(20, 65, 28, 65, 24, 57);
      }
    }

    bounce(target, dy) {
      this.tweens.add({ targets: target, y: target.y + dy, duration: 120, yoyo: true, ease: "Quad.easeOut" });
    }

    floatText(message, color) {
      if (this.activeFloat) this.activeFloat.destroy();
      const { x, y, rise } = this.L.float;
      const text = this.add
        .text(x, y, message, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color, stroke: "#0f172a", strokeThickness: 5 })
        .setOrigin(0.5)
        .setScale(0.5);
      this.tweens.add({ targets: text, scale: 1, duration: 200, ease: "Back.easeOut" });
      this.tweens.add({
        targets: text,
        y: y - rise,
        alpha: 0,
        delay: 600,
        duration: 700,
        onComplete: () => {
          text.destroy();
          if (this.activeFloat === text) this.activeFloat = null;
        }
      });
      this.activeFloat = text;
    }

    endRound(round, { won, title, subtitle }, { instant = false } = {}) {
      this.ended = true;
      this.lockKeyboard(instant);
      if (!round.clueVisible) round.showClue({ free: true });
      this.refreshClue(round, !instant);
      this.livesContainer.setVisible(false);
      this.resetNextButton();
      this.resultTitle.setText(title).setColor(won ? "#4ade80" : "#f87171");
      this.resultSub.setText(subtitle);

      if (instant) {
        this.resultPanel.setVisible(true).setScale(1).setAlpha(1);
        this.nextButton.setInteractive({ useHandCursor: true });
      } else {
        this.resultPanel.setVisible(true).setScale(0.6).setAlpha(0);
        this.tweens.add({ targets: this.resultPanel, scale: 1, alpha: 1, duration: 450, delay: 350, ease: "Back.easeOut" });
        this.nextButton.disableInteractive();
        this.time.delayedCall(800, () => {
          if (this.ended) this.nextButton.setInteractive({ useHandCursor: true });
        });
      }

      if (won) this.celebrate(instant);
      else this.mourn(round, instant);
    }

    lockKeyboard(instant) {
      this.keys.forEach((entry) => {
        entry.key.disableInteractive();
        if (entry.state !== "idle") return;
        this.paintKey(entry, COLOR.keyIdle);
        entry.key.setScale(1);
        if (instant) entry.key.setAlpha(0.35);
        else this.tweens.add({ targets: entry.key, alpha: 0.35, duration: 300 });
      });
    }

    celebrate(instant) {
      this.tweens.killTweensOf([this.rig, this.figure]);
      this.rig.setAngle(0);

      // The rescued figure appears in full, arms raised.
      this.parts.forEach((part, i) => {
        if (ARM_PARTS.includes(i)) {
          part.setVisible(false);
          return;
        }
        if (!part.visible) {
          part.setVisible(true).setAlpha(instant ? 1 : 0).setY(0);
          if (!instant) this.tweens.add({ targets: part, alpha: 1, duration: 250 });
        }
      });
      this.armsUp.setVisible(true);
      this.face.setVisible(true);
      this.drawFace("ecstatic");

      if (instant) {
        this.drawRope(true);
        this.figure.setY(62);
        return;
      }

      this.time.delayedCall(250, () => {
        global.Sfx.play("snap");
        this.drawRope(true);
        this.tweens.add({
          targets: this.figure,
          y: 62,
          duration: 650,
          ease: "Bounce.easeOut",
          onComplete: () => {
            this.tweens.add({ targets: this.figure, y: 32, duration: 230, yoyo: true, repeat: 5, ease: "Quad.easeOut" });
          }
        });
      });

      this.tiles.forEach((tile, i) => {
        this.tweens.add({ targets: tile.text, y: tile.baseY - 14, duration: 180, yoyo: true, delay: 300 + i * 40, ease: "Quad.easeOut" });
      });
      this.confetti();
    }

    mourn(round, instant) {
      this.tweens.killTweensOf([this.rig, this.figure]);
      this.syncFigure({ used: round.maxWrong, maxWrong: round.maxWrong }, instant);
      this.drawFace("dead");
      this.face.setVisible(true);
      round.hiddenLetters().forEach((letter) => this.revealLetter(letter, "missed", instant));
      this.rig.setAngle(0);
      if (instant) return;

      this.tiles.forEach((tile) => {
        if (!tile.underline) return;
        this.tweens.add({ targets: tile.text, x: tile.text.x + 3, duration: 50, yoyo: true, repeat: 3, delay: 500 });
      });
      this.tweens.add({
        targets: this.rig,
        angle: { from: -12, to: 12 },
        duration: 650,
        yoyo: true,
        repeat: 2,
        ease: "Sine.easeInOut",
        onComplete: () => this.tweens.add({ targets: this.rig, angle: 0, duration: 800, ease: "Sine.easeOut" })
      });
    }

    confetti() {
      const { w, h } = this.L;
      for (let i = 0; i < 110; i++) {
        const piece = this.add.rectangle(
          Phaser.Math.Between(0, w),
          Phaser.Math.Between(-120, -10),
          Phaser.Math.Between(6, 11),
          Phaser.Math.Between(10, 16),
          Phaser.Utils.Array.GetRandom(CONFETTI)
        );
        piece.setAngle(Phaser.Math.Between(0, 360));
        this.tweens.add({
          targets: piece,
          y: h + 30,
          x: piece.x + Phaser.Math.Between(-120, 120),
          angle: piece.angle + Phaser.Math.Between(-540, 540),
          duration: Phaser.Math.Between(1600, 3000),
          delay: Phaser.Math.Between(0, 500),
          ease: "Quad.easeIn",
          onComplete: () => piece.destroy()
        });
      }
    }
  }

  global.HangmanScene = HangmanScene;
  global.HANGMAN_LAYOUTS = LAYOUTS;
  global.layoutAnswer = layoutAnswer;
})(window);
