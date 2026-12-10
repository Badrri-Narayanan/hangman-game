/*
 * Checks the game rules, both word banks and the translations. No dependencies:
 *   node tests/rules.test.js
 */
const assert = require('assert');
const path = require('path');
const P = path.join(__dirname, '..', 'js') + path.sep;
global.window = globalThis; global.Phaser = { Scene: class {} };
const I18n = require(P + 'i18n.js'); global.I18n = I18n;
require(P + 'words/en.js'); require(P + 'words/de.js');
const { Round, scoreRound } = require(P + 'round.js');
require(P + 'scene.js');

// Word banks
const PUNCT = " ',-?!.";
for (const lang of ['en', 'de']) {
  const alphabet = new Set(I18n.LANGUAGES[lang].alphabet);
  const seen = new Set(); let n = 0; const leaks = [];
  for (const c of HANGMAN_WORDS[lang]) for (const [a, h] of c.entries) {
    n++;
    for (const ch of a) assert(alphabet.has(ch) || PUNCT.includes(ch), `${lang}: bad char "${ch}" in ${a}`);
    assert(alphabet.has(a[0]), `${lang}: must start with a letter: ${a}`);
    assert(!seen.has(a), `${lang}: duplicate ${a}`); seen.add(a);
    assert(h && h.length < 90, `${lang}: clue missing or too long: ${a}`);
    for (const w of a.split(/[ ,'\-?!.]+/).filter(w => w.length > 3)) if (I18n.upper(h).includes(w)) leaks.push(`${a} | ${h} (${w})`);
    for (const L of Object.values(HANGMAN_LAYOUTS)) {
      const lay = layoutAnswer(a, L.word.width); assert(lay.lines.length <= 3 && lay.lines.join(' ') === a, `${lang}: layout ${a}`);
    }
  }
  assert.deepStrictEqual(leaks, [], `${lang} clue leaks:\n` + leaks.join('\n'));
  console.log(lang, 'entries', n, 'categories', HANGMAN_WORDS[lang].length);
}
assert.deepStrictEqual(HANGMAN_WORDS.en.map(c => c.id), HANGMAN_WORDS.de.map(c => c.id), 'category ids must match across languages');

// Translations: same keys, achievements covered
const en = new Set(Object.keys(I18n.STRINGS.en)), de = new Set(Object.keys(I18n.STRINGS.de));
assert.deepStrictEqual([...en].filter(k => !de.has(k)), [], 'keys missing in de');
assert.deepStrictEqual([...de].filter(k => !en.has(k)), [], 'keys missing in en');
require(P + 'achievements.js');
for (const a of ACHIEVEMENTS) assert(en.has(`ach.${a.id}`), 'missing translation for ' + a.id);
for (const l of ['en', 'de']) { I18n.setLanguage(l); assert(Array.isArray(I18n.t('quips.win'))); assert(I18n.t('score.lives', { n: 1 })); }
console.log('translation keys', en.size);

// Rules: English
let r = new Round({ answer: "IT'S A CAT", hint: 'x', category: {}, maxWrong: 4 });
assert.deepStrictEqual([...r.letters].sort(), ['A', 'C', 'I', 'S', 'T']);
assert.equal(r.guess('Z').type, 'wrong'); assert.equal(r.guess('Z').type, 'repeat'); assert.equal(r.wrong, 1);
assert.equal(r.guess('Ä').type, 'invalid', 'umlauts are not letters in English');
assert.equal(r.guess('T').type, 'correct');
assert(r.canBuyLetter()); const b = r.buyLetter(() => 0); assert(b && r.revealed.has(b.letter)); assert.equal(r.livesLeft, 2);
r.guess('Q'); assert(!r.canBuyLetter(), 'no buying with the last life');
for (const ch of r.hiddenLetters()) r.guess(ch);
assert(r.won && !r.lost); assert.equal(r.guess('X').type, 'over');
const s = scoreRound(r, { multiplier: 2, streak: 2 }); assert(s.total > 0 && s.breakdown.streakPct === 20);

// Rules: German with umlauts and ß
const de0 = I18n.LANGUAGES.de;
r = new Round({ answer: 'MIT DEM FALSCHEN FUß AUFSTEHEN', hint: '', category: {}, maxWrong: 6, alphabet: de0.alphabet, vowels: de0.vowels });
assert(r.letters.has('ß') && !r.letters.has('Ä'));
assert.equal(r.guess('ß').type, 'correct'); assert.equal(r.guess('Ü').type, 'wrong');
assert.equal(I18n.upper('fuß'), 'FUß', 'upper keeps ß');
r = new Round({ answer: 'KÄSE', hint: '', category: {}, maxWrong: 6, alphabet: de0.alphabet, vowels: de0.vowels });
r.guess('K'); r.guess('S'); r.guess('Ä'); assert(r.guessedAnyVowel, 'Ä counts as a vowel in German');

// Loss, forfeit, last letter
r = new Round({ answer: 'DOG', hint: '', category: {}, maxWrong: 2 }); r.guess('X'); r.guess('Y'); assert(r.lost && scoreRound(r, { multiplier: 1, streak: 0 }).total === 0);
r = new Round({ answer: 'DOG', hint: '', category: {}, maxWrong: 6 }); r.guess('D'); r.forfeit(); assert(r.lost && !r.won);
r = new Round({ answer: 'AB', hint: '', category: {}, maxWrong: 6 }); r.guess('A'); assert(!r.canBuyLetter());
// Release versioning: every local script/stylesheet in index.html carries the service worker's VERSION.
const fs = require('fs');
const root = path.join(__dirname, '..');
const swVersion = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/const VERSION = "([^"]+)"/)[1];
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="((?:js|vendor|css)\/[^"]+)"/g)].map(m => m[1]);
assert(assets.length >= 11, 'expected the scripts and stylesheet in index.html');
for (const a of assets) assert(a.endsWith(`?v=${swVersion}`), `${a} must end with ?v=${swVersion} (sw.js VERSION)`);
const swSrc = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
for (const a of assets) assert(swSrc.includes(`"${a.split('?')[0]}"`), `${a} is missing from the sw.js precache list`);
console.log('release version', swVersion, 'on', assets.length, 'assets');

console.log('all tests passed');
