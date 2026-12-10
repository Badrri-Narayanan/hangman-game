/*
 * Pure game rules for one puzzle: no Phaser, no DOM. Unit-testable in Node.
 */
(function (global) {
  "use strict";

  const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const LATIN_VOWELS = ["A", "E", "I", "O", "U"];

  class Round {
    /**
     * `answer` must already be uppercase (ß stays ß). Characters outside
     * `alphabet` (spaces, punctuation) are shown from the start.
     */
    constructor({ answer, hint, category, maxWrong, daily = false, language = "en", alphabet = LATIN, vowels = LATIN_VOWELS, now = Date.now }) {
      this.answer = answer;
      this.hint = hint;
      this.category = category;
      this.maxWrong = maxWrong;
      this.daily = daily;
      this.language = language;
      this.alphabet = new Set(alphabet);
      this.vowels = new Set(vowels);
      this.now = now;

      this.letters = new Set([...this.answer].filter((ch) => this.isLetter(ch)));
      this.guessed = new Set();
      this.revealed = new Set();
      this.wrong = 0;
      this.wrongStreak = 0;
      this.maxWrongStreak = 0;
      this.lettersBought = 0;
      this.clueVisible = false;
      this.clueBought = false;
      this.forfeited = false;
      this.startedAt = now();
      this.endedAt = null;
    }

    isLetter(ch) {
      return this.alphabet.has(ch);
    }

    isKnown(ch) {
      return this.guessed.has(ch) || this.revealed.has(ch);
    }

    /** Lives spent: wrong guesses plus letters bought. Drives the drawing. */
    get used() {
      return this.wrong + this.lettersBought;
    }

    get livesLeft() {
      return this.maxWrong - this.used;
    }

    get won() {
      return !this.forfeited && [...this.letters].every((ch) => this.isKnown(ch));
    }

    get lost() {
      return this.forfeited || this.used >= this.maxWrong;
    }

    get over() {
      return this.won || this.lost;
    }

    get elapsedMs() {
      return (this.endedAt ?? this.now()) - this.startedAt;
    }

    get guessedAnyVowel() {
      return [...this.guessed].some((ch) => this.vowels.has(ch));
    }

    get hasProgress() {
      return this.guessed.size > 0 || this.lettersBought > 0 || this.clueBought;
    }

    positionsOf(letter) {
      const out = [];
      [...this.answer].forEach((ch, i) => {
        if (ch === letter) out.push(i);
      });
      return out;
    }

    hiddenLetters() {
      return [...this.letters].filter((ch) => !this.isKnown(ch));
    }

    guess(letter) {
      if (this.over) return { type: "over" };
      if (!this.isLetter(letter)) return { type: "invalid" };
      if (this.isKnown(letter)) return { type: "repeat", letter };

      this.guessed.add(letter);
      let type;
      if (this.letters.has(letter)) {
        type = "correct";
        this.wrongStreak = 0;
      } else {
        type = "wrong";
        this.wrong += 1;
        this.wrongStreak += 1;
        this.maxWrongStreak = Math.max(this.maxWrongStreak, this.wrongStreak);
      }
      this.stampEndIfOver();
      return { type, letter, positions: this.positionsOf(letter) };
    }

    showClue({ free = false } = {}) {
      if (this.clueVisible) return false;
      this.clueVisible = true;
      if (!free) this.clueBought = true;
      return true;
    }

    /** A bought letter costs one life; never sells the last life or the last hidden letter. */
    canBuyLetter() {
      return !this.over && this.livesLeft > 1 && this.hiddenLetters().length > 1;
    }

    buyLetter(random = Math.random) {
      if (!this.canBuyLetter()) return null;
      const hidden = this.hiddenLetters();
      const letter = hidden[Math.floor(random() * hidden.length)];
      this.revealed.add(letter);
      this.lettersBought += 1;
      return { letter, positions: this.positionsOf(letter) };
    }

    forfeit() {
      if (this.over) return;
      this.forfeited = true;
      this.stampEndIfOver();
    }

    stampEndIfOver() {
      if (this.over && this.endedAt === null) this.endedAt = this.now();
    }

    /** Screen-reader friendly view of the board, e.g. "C _ T". */
    maskedAnswer() {
      return [...this.answer]
        .map((ch) => (this.isLetter(ch) ? (this.isKnown(ch) ? ch : "_") : ch === " " ? "/" : ch))
        .join(" ");
    }
  }

  /**
   * Score for a won round. Letters you guessed yourself and lives you kept
   * are worth points; difficulty and streak multiply; a bought clue costs 20%.
   * Returns the pieces too, so the caller can show the breakdown in any language.
   */
  function scoreRound(round, { multiplier, streak }) {
    const guessedLetters = [...round.letters].filter((ch) => round.guessed.has(ch)).length;
    const streakPct = Math.min(streak, 10) * 10;
    const breakdown = { guessedLetters, livesLeft: round.livesLeft, multiplier, streakPct, clueBought: round.clueBought };
    if (!round.won) return { total: 0, breakdown };
    const base = guessedLetters * 10 + round.livesLeft * 15;
    const clueFactor = round.clueBought ? 0.8 : 1;
    const total = Math.round(base * multiplier * (1 + streakPct / 100) * clueFactor);
    return { total, breakdown };
  }

  const api = { Round, scoreRound };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.assign(global, api);
})(typeof window !== "undefined" ? window : globalThis);
