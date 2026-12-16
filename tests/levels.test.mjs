// Run: node tests/levels.test.mjs
// Checks the word bank, that Challenge levels are still the same deals as ever,
// and that 200 levels, two years of daily decks and every practice tier can be won.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(fs.readFileSync(new URL('../words.js', import.meta.url), 'utf8'));
const K = require('../core.js');
const bank = globalThis.KINDRED_WORDS, breaks = globalThis.KINDRED_BREAKS;
let fail = 0;
const bad = (...a) => { fail++; console.log('FAIL', ...a); };

// ---------- Word bank ----------
const seen = new Map();
for (const c of bank) {
  if (c.words.length < 6) bad('too few words:', c.name);
  for (const w of c.words) {
    if (seen.has(w)) bad('duplicate word', w, 'in', c.name, 'and', seen.get(w));
    seen.set(w, c.name);
    if (w.length > 11) bad('too long:', w);
  }
}
const long = new Set([...seen.keys(), ...bank.flatMap((c) => c.name.split(' '))].filter((w) => !w.includes(' ') && w.length >= 7));
for (const w of long) if (!breaks[w]) bad('no line break for', w, '(add it to KINDRED_BREAKS)');
for (const [w, parts] of Object.entries(breaks)) {
  if (!long.has(w)) bad('line break for a word that is not in the bank:', w);
  if (parts.length !== 2 || parts.join('') !== w || parts.some((p) => p.length > 7 || p.length < 2)) bad('odd line break', w, parts);
}

// ---------- Deals ----------
const t0 = Date.now();
let worst = 0, signature = '';
// Plays the solver's answer by the rules, the way a player would turn the deck.
function winnable(L, what) {
  const res = K.solve(L, L.state), s = K.clone(L.state);
  if (!res.ok || res.moves.length !== L.par) return bad(what, 'has no solution');
  for (const m of res.moves) {
    if (m.pool) {
      for (let i = 0; s.waste[s.waste.length - 1] !== m.ids[0] && i < 200; i++) K.draw(s);
      m.src = { t: 'waste' };
    }
    if (K.sourceIds(L, s, m.src).join() !== m.ids.join() || K.placeError(L, s, m.ids, m.dest)) return bad(what, 'solution breaks the rules');
    K.applyMove(L, s, m.src, m.ids, m.dest);
  }
  if (!K.isWon(s)) bad(what, 'solution does not finish');
}
function deal(spec, seed, what, picks) {
  const a = Date.now();
  const L = K.buildLevel(bank, spec, seed, undefined, picks);
  worst = Math.max(worst, Date.now() - a);
  if (L.cats.filter((c) => c.mystery).length !== Number(spec.mystery)) bad(what, 'wrong number of mysteries');
  if (new Set(L.cats.map((c) => c.tone)).size !== L.cats.length) bad(what, 'two categories share a color');
  winnable(L, what);
  return L;
}
for (let n = 1; n <= 200; n++) {
  const L = deal(K.levelSpec(n), n, `level ${n}`);
  signature += JSON.stringify([L.cats.map((c) => [c.name, c.words, K.PALETTE[c.tone].bg, c.mystery]), L.state, L.par]);
}
// Fingerprint of levels 1 to 200 from the first release. People are part-way
// through these, so a level number must always be the same deal.
// These are the first way of choosing categories (deal 1). Saves begun with it still need it.
if (K.hashString(signature) !== 1894723194) bad('levels begun before deal 2 are no longer the same deals');
let signature2 = '';
const lastSeen = new Map();
for (let n = 1; n <= 400; n++) {
  const picks = K.levelPicks(bank.length, n);
  if (picks.length !== K.levelSpec(n).cats || new Set(picks).size !== picks.length) bad('odd categories for level', n, picks);
  for (const p of picks) {
    if (n - (lastSeen.get(p) ?? -9) < 5) bad(bank[p].name, 'comes back too soon: levels', lastSeen.get(p), 'and', n);
    lastSeen.set(p, n);
  }
  if (n > 200) continue;
  const L = deal(K.levelSpec(n), n, `level ${n}`, picks);
  signature2 += JSON.stringify([L.cats.map((c) => [c.name, c.words, K.PALETTE[c.tone].bg, c.mystery]), L.state, L.par]);
}
if (lastSeen.size !== bank.length) bad('some categories are never dealt');
if (K.hashString(signature2) !== 3302103525) bad('levels are no longer the same deals', K.hashString(signature2));
for (let d = 0; d < 730; d++) {
  const day = new Date(Date.UTC(2026, 11, 1) + d * 864e5).toISOString().slice(0, 10);
  deal(K.dailySpec(), K.dailySeed(day), `daily ${day}`);
}
for (const tier of K.TIERS) for (let n = 1; n <= 150; n++) deal(K.practiceSpec(tier), K.practiceSeed(tier, n), `${tier} ${n}`);
console.log(`${bank.length} categories, ${seen.size} words. ${400 + 730 + 750} deals checked in ${Date.now() - t0} ms (slowest ${worst} ms).`);
process.exit(fail ? 1 : 0);
