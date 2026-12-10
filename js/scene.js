/*
 * Phaser scene: draws and animates the board. It holds no game rules; the
 * controller (main.js) tells it what happened and it reacts. Clicks on the
 * on-screen keyboard and the Next button are emitted on `game.events`.
 */
(function (global) {
  "use strict";

  const W = 960;
  const H = 600;
  const RIGHT_X = 655;
  const WORD_AREA = { width: 560, centerY: 150, maxLines: 3 };
  const TILE_SIZES = [46, 42, 38, 34, 30, 27, 24];
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const BODY_PARTS = 6;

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

  /** Splits an answer into lines of whole words and picks the largest tile size that fits. */
  function layoutAnswer(answer) {
    const words = answer.split(" ");
    for (const size of TILE_SIZES) {
      const step = size + Math.round(size * 0.18);
      const maxChars = Math.floor((WORD_AREA.width + step - size) / step);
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
      if (lines.length <= WORD_AREA.maxLines) return { size, step, lines };
    }
    const size = TILE_SIZES[TILE_SIZES.length - 1];
    return { size, step: size + 4, lines: [answer] };
  }

  class HangmanScene extends Phaser.Scene {
    constructor() {
      super("HangmanScene");
    }

    create() {
      this.cameras.main.setBackgroundColor("#1e293b");
      this.createBackdrop();
      this.createGallows();
      this.createFigure();
      this.createHeader();
      this.createClueAndLives();
      this.createResultPanel();
      this.createKeyboard();
      this.wordContainer = null;
      this.tiles = [];
      this.game.events.emit("hangman:ready", this);
    }

    createBackdrop() {
      const moon = this.add.graphics();
      moon.fillStyle(0xfef9c3, 0.9).fillCircle(60, 52, 20);
      moon.fillStyle(0x1e293b, 1).fillCircle(70, 46, 17);

      for (let i = 0; i < 14; i++) {
        const star = this.add.circle(Phaser.Math.Between(20, 360), Phaser.Math.Between(15, 200), 1.5, 0xffffff, 0.6);
        this.tweens.add({
          targets: star,
          alpha: 0.1,
          duration: Phaser.Math.Between(900, 2200),
          yoyo: true,
          repeat: -1,
          delay: Phaser.Math.Between(0, 1500)
        });
      }

      [[90, 0.07, 26000], [150, 0.05, 34000]].forEach(([y, alpha, duration]) => {
        const cloud = this.add.graphics();
        cloud.fillStyle(0xffffff, alpha);
        cloud.fillCircle(0, 0, 18).fillCircle(20, -8, 22).fillCircle(42, 0, 16).fillRect(0, -2, 42, 18);
        cloud.setPosition(-80, y);
        this.tweens.add({ targets: cloud, x: { from: -80, to: 400 }, duration, repeat: -1 });
      });

      const ground = this.add.graphics();
      ground.fillStyle(COLOR.grass, 1).fillRoundedRect(30, 362, 320, 22, 11);
    }

    createGallows() {
      const g = this.add.graphics();
      g.fillStyle(COLOR.wood, 1);
      g.fillRect(70, 350, 170, 14);
      g.fillRect(124, 52, 14, 300);
      g.fillRect(124, 46, 172, 14);
      g.lineStyle(10, COLOR.woodLight, 1);
      g.lineBetween(131, 110, 185, 56);
    }

    createFigure() {
      // The rig hangs from the beam so swinging pivots there.
      this.rig = this.add.container(282, 60);
      this.rope = this.add.graphics();
      this.figure = this.add.container(0, 0);
      this.rig.add([this.rope, this.figure]);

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
      this.headerGfx = this.add.graphics();
      this.categoryText = this.add.text(0, 38, "", { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#e0f2fe" }).setOrigin(0.5);
      this.modeText = this.add.text(0, 38, "", { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#fef3c7" }).setOrigin(0.5);
    }

    createClueAndLives() {
      this.clueText = this.add
        .text(RIGHT_X, 272, "", { fontFamily: FONT, fontSize: "18px", color: "#7dd3fc", align: "center", wordWrap: { width: 540 } })
        .setOrigin(0.5);
      this.livesContainer = this.add.container(RIGHT_X, 312);
      this.hearts = [];
    }

    createResultPanel() {
      this.resultTitle = this.add
        .text(0, 0, "", { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: "#f8fafc" })
        .setOrigin(0.5);
      this.resultSub = this.add
        .text(0, 36, "", { fontFamily: FONT, fontSize: "15px", color: "#cbd5e1", align: "center", wordWrap: { width: 540 } })
        .setOrigin(0.5);

      const btnBg = this.add.graphics();
      const drawBtn = (color) => btnBg.clear().fillStyle(color, 1).fillRoundedRect(-95, -21, 190, 42, 21);
      drawBtn(0x0284c7);
      const btnText = this.add
        .text(0, 0, "Next puzzle  ⏎", { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#ffffff" })
        .setOrigin(0.5);
      this.nextButton = this.add.container(0, 78, [btnBg, btnText]).setSize(190, 42);
      this.nextButton.on("pointerover", () => drawBtn(0x0369a1));
      this.nextButton.on("pointerout", () => drawBtn(0x0284c7));
      this.nextButton.on("pointerdown", () => this.game.events.emit("hangman:next"));
      this.resetNextButton = () => drawBtn(0x0284c7);

      this.resultPanel = this.add.container(RIGHT_X, 306, [this.resultTitle, this.resultSub, this.nextButton]);
      this.resultPanel.setVisible(false);
    }

    createKeyboard() {
      const cols = 13;
      const keyW = 56;
      const keyH = 52;
      const gap = 8;
      const totalW = cols * keyW + (cols - 1) * gap;
      const startX = W / 2 - totalW / 2 + keyW / 2;
      const rowY = [470, 532];

      const panel = this.add.graphics();
      panel.fillStyle(0x0f172a, 0.55).fillRoundedRect(W / 2 - totalW / 2 - 18, 432, totalW + 36, 136, 18);

      this.keys = new Map();
      ALPHABET.forEach((letter, i) => {
        const x = startX + (i % cols) * (keyW + gap);
        const y = rowY[Math.floor(i / cols)];
        const bg = this.add.graphics();
        const slash = this.add.graphics();
        const label = this.add
          .text(0, 0, letter, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#f8fafc" })
          .setOrigin(0.5);
        const key = this.add.container(x, y, [bg, label, slash]).setSize(keyW, keyH);
        const entry = { key, bg, label, slash, w: keyW, h: keyH, state: "idle" };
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

      this.drawHeader(`${round.category.icon}  ${round.category.name}`, modeLabel);
      this.resetFigure();
      this.buildWord(round);
      this.buildHearts(round.maxWrong);
      this.refreshClue(round, false);
      this.resultPanel.setVisible(false);
      this.livesContainer.setVisible(true);
      this.resetKeyboard();
    }

    drawHeader(category, mode) {
      this.categoryText.setText(category);
      this.modeText.setText(mode);
      const padX = 18;
      const catW = this.categoryText.width + padX * 2;
      const modeW = this.modeText.width + padX * 2;
      const gap = 10;
      const left = RIGHT_X - (catW + gap + modeW) / 2;
      this.categoryText.setX(left + catW / 2);
      this.modeText.setX(left + catW + gap + modeW / 2);

      const g = this.headerGfx.clear();
      g.fillStyle(0x0369a1, 1).fillRoundedRect(left, 22, catW, 32, 16);
      g.fillStyle(0x78350f, 1).fillRoundedRect(left + catW + gap, 22, modeW, 32, 16);

      [this.categoryText, this.modeText].forEach((t) => {
        t.setScale(0.6);
        this.tweens.add({ targets: t, scale: 1, duration: 400, ease: "Back.easeOut" });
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

      const { size, step, lines } = layoutAnswer(round.answer);
      const lineH = Math.round(size * 1.35);
      const top = WORD_AREA.centerY - ((lines.length - 1) * lineH) / 2;

      lines.forEach((lineText, row) => {
        const lineW = lineText.length * step - (step - size);
        let x = RIGHT_X - lineW / 2 + size / 2;
        const y = top + row * lineH;
        for (const ch of lineText) {
          if (ch !== " ") {
            const letter = global.isLetter(ch);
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
        this.clueText.setColor("#64748b").setFontStyle("normal").setText("Clue hidden. Press 💡 Clue or key 1 (costs 20% of the score)");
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
      if (count >= 3) this.floatText(`${count}× COMBO!`, "#fbbf24");
      else if (count === 2) this.floatText("Double!", "#4ade80");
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
      this.floatText(`Bought "${letter}"  −1 ♥`, "#fbbf24");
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
      this.floatText(`Already tried "${letter}"`, "#94a3b8");
    }

    markKey(letter, state) {
      const entry = this.keys.get(letter);
      if (!entry) return;
      entry.state = state;
      entry.key.disableInteractive();
      this.tweens.killTweensOf(entry.key);
      entry.key.setScale(1);
      this.tweens.add({ targets: entry.key, scale: { from: 0.8, to: 1 }, duration: 260, ease: "Back.easeOut" });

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
    revealLetter(letter, kind) {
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
    syncFigure(round) {
      const target = Math.min(BODY_PARTS, Math.round((round.used * BODY_PARTS) / round.maxWrong));
      for (let i = this.visibleParts; i < target; i++) {
        const part = this.parts[i];
        const delay = (i - this.visibleParts) * 140;
        part.setVisible(true).setAlpha(0).setY(-14);
        this.tweens.add({ targets: part, alpha: 1, y: 0, duration: 420, delay, ease: "Bounce.easeOut" });
        this.time.delayedCall(delay, () => global.Sfx.play("plop"));
        if (i === 0) this.face.setVisible(true);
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
      const t = this.add
        .text(RIGHT_X, 238, message, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color, stroke: "#0f172a", strokeThickness: 5 })
        .setOrigin(0.5)
        .setScale(0.5);
      this.tweens.add({ targets: t, scale: 1, duration: 200, ease: "Back.easeOut" });
      this.tweens.add({
        targets: t,
        y: 200,
        alpha: 0,
        delay: 600,
        duration: 700,
        onComplete: () => {
          t.destroy();
          if (this.activeFloat === t) this.activeFloat = null;
        }
      });
      this.activeFloat = t;
    }

    endRound(round, { won, title, subtitle }) {
      this.ended = true;
      this.lockKeyboard();
      if (!round.clueVisible) {
        round.showClue({ free: true });
        this.refreshClue(round, true);
      }
      this.livesContainer.setVisible(false);
      this.resetNextButton();
      this.resultTitle.setText(title).setColor(won ? "#4ade80" : "#f87171");
      this.resultSub.setText(subtitle);
      this.resultPanel.setVisible(true).setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: this.resultPanel, scale: 1, alpha: 1, duration: 450, delay: 350, ease: "Back.easeOut" });
      this.time.delayedCall(800, () => {
        if (this.ended) this.nextButton.setInteractive({ useHandCursor: true });
      });
      this.nextButton.disableInteractive();

      if (won) this.celebrate();
      else this.mourn(round);
    }

    lockKeyboard() {
      this.keys.forEach((entry) => {
        entry.key.disableInteractive();
        if (entry.state === "idle") {
          this.paintKey(entry, COLOR.keyIdle);
          entry.key.setScale(1);
          this.tweens.add({ targets: entry.key, alpha: 0.35, duration: 300 });
        }
      });
    }

    celebrate() {
      this.tweens.killTweensOf([this.rig, this.figure]);
      this.rig.setAngle(0);

      // The rescued figure appears in full, arms raised.
      this.parts.forEach((part, i) => {
        if (i === 2 || i === 3) {
          part.setVisible(false);
          return;
        }
        if (!part.visible) {
          part.setVisible(true).setAlpha(0).setY(0);
          this.tweens.add({ targets: part, alpha: 1, duration: 250 });
        }
      });
      this.armsUp.setVisible(true);
      this.face.setVisible(true);
      this.drawFace("ecstatic");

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

    mourn(round) {
      this.tweens.killTweensOf([this.rig, this.figure]);
      this.syncFigure({ used: round.maxWrong, maxWrong: round.maxWrong });
      this.drawFace("dead");
      this.face.setVisible(true);

      round.hiddenLetters().forEach((letter) => this.revealLetter(letter, "missed"));
      this.tiles.forEach((tile) => {
        if (!tile.underline) return;
        this.tweens.add({ targets: tile.text, x: tile.text.x + 3, duration: 50, yoyo: true, repeat: 3, delay: 500 });
      });

      this.rig.setAngle(0);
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
      for (let i = 0; i < 110; i++) {
        const piece = this.add.rectangle(
          Phaser.Math.Between(0, W),
          Phaser.Math.Between(-120, -10),
          Phaser.Math.Between(6, 11),
          Phaser.Math.Between(10, 16),
          Phaser.Utils.Array.GetRandom(CONFETTI)
        );
        piece.setAngle(Phaser.Math.Between(0, 360));
        this.tweens.add({
          targets: piece,
          y: H + 30,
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
  global.HANGMAN_SIZE = { width: W, height: H };
  global.layoutAnswer = layoutAnswer;
})(window);
