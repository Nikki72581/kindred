// Run: node tests/levels.test.mjs
// Checks the word bank, that Challenge levels are still the same deals as ever,
// and that 200 levels, two years of daily decks and every practice tier can be won.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(fs.readFileSync(new URL('../words.js', import.meta.url), 'utf8'));
eval(fs.readFileSync(new URL('../pictures.js', import.meta.url), 'utf8'));
eval(fs.readFileSync(new URL('../picture-art.js', import.meta.url), 'utf8'));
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
// ---------- Picture groups ----------
const groups = globalThis.KINDRED_PICTURES, art = globalThis.KINDRED_PICTURE_ART;
const drawn = groups.flatMap((g) => Object.keys(g.pictures));
if (new Set(drawn).size !== drawn.length) bad('a picture is in two groups');
for (const id of drawn) if (!art[id]) bad('no drawing for', id);
for (const id of Object.keys(art)) if (!drawn.includes(id)) bad('a drawing nobody uses:', id);
for (const g of groups) {
  if (Object.keys(g.pictures).length < 6) bad('too few pictures:', g.name);
  if (bank.some((c) => c.name === g.name)) bad('a word category has the same name:', g.name);
  for (const a of g.avoid) if (!bank.some((c) => c.name === a)) bad(g.name, 'avoids a category that does not exist:', a);
  // A picture whose name is also a word must not be dealt beside that word.
  for (const t of Object.values(g.pictures)) if (seen.has(t) && !g.avoid.includes(seen.get(t))) bad(t, 'is in', g.name, 'and', seen.get(t), '(add it to avoid)');
}
let signature3 = '', pictured = 0;
const lastGroup = new Map();
function picture(spec, seed, what, picks, plan) {
  const before = K.buildLevel(bank, spec, seed, undefined, picks), L = K.addPictures(K.buildLevel(bank, spec, seed, undefined, picks), groups, plan, seed);
  const pics = L.cats.filter((c) => c.pictures);
  if (pics.length !== plan.count) bad(what, 'has', pics.length, 'picture groups, not', plan.count);
  if (new Set(L.cats.map((c) => c.name)).size !== L.cats.length) bad(what, 'has a group twice');
  for (const p of pics) if (L.cats.some((c) => !c.pictures && groups.find((g) => g.name === p.name).avoid.includes(c.name))) bad(what, p.name, 'is beside a word category it looks like');
  if (JSON.stringify(L.state) !== JSON.stringify(before.state) || L.par !== before.par) bad(what, 'moved a card');
  for (const c of L.cards) {
    const cat = L.cats[c.cat];
    if (c.kind === 'cat' ? c.text !== cat.name || c.picture : !!c.picture !== !!cat.pictures || !cat.words.includes(c.text)) bad(what, 'mixes words and pictures', c);
    if (c.picture && groups.find((g) => g.name === cat.name).pictures[c.picture] !== c.text) bad(what, 'wrong name for a picture', c);
  }
  if (new Set(L.cards.map((c) => c.text)).size !== L.cards.length) bad(what, 'has the same card twice');
  winnable(L, what);
  pictured += pics.length;
  return pics;
}
for (let n = 1; n <= 200; n++) {
  const pics = picture(K.levelSpec(n), n, `level ${n} with pictures`, K.levelPicks(bank.length, n), K.picturePlan('level', n));
  if (n < 3 && pics.length) bad('pictures too early');
  for (const p of pics) { if (n - (lastGroup.get(p.name) ?? -9) < 5) bad(p.name, 'comes back too soon: levels', lastGroup.get(p.name), 'and', n); lastGroup.set(p.name, n); }
  signature3 += JSON.stringify(pics.map((p) => [p.name, p.pictures]));
}
if (lastGroup.size !== groups.length) bad('some picture groups are never dealt');
// Same promise as above, for the pictures.
if (K.hashString(signature3) !== 3602892671) bad('picture groups are no longer the same', K.hashString(signature3));
for (let d = 0; d < 365; d++) {
  const day = new Date(Date.UTC(2026, 11, 1) + d * 864e5).toISOString().slice(0, 10);
  picture(K.dailySpec(), K.dailySeed(day), `daily ${day} with pictures`, null, K.picturePlan('daily', day));
}
for (const tier of K.TIERS) for (let n = 1; n <= 60; n++) picture(K.practiceSpec(tier), K.practiceSeed(tier, n), `${tier} ${n} with pictures`, null, K.picturePlan('practice', n, tier));
// ---------- Resting a category card on its own kind ----------
{
  // Cards: 0 = category A, 1 and 2 its words; 3 = category B, 4 and 5 its words.
  const L = { cats: [{ mystery: false }, { mystery: false }], need: [2, 2], cards: [0, 1].flatMap((cat) => [0, 1, 2].map((k) => ({ id: cat * 3 + k, cat, kind: k ? 'word' : 'cat' }))) };
  const s = { cols: [[4, 0], [1], [3]], down: [1, 0, 0], stock: [2, 5], waste: [], slots: [{ cat: -1, words: [] }], done: [false, false], placed: 0 };
  const to = (i) => ({ t: 'col', i });
  if (K.placeError(L, s, [0], to(1))) bad('a category card should rest on its own kind');
  if (K.placeError(L, s, [3], to(1)) !== 'wrong-kind') bad('a category card rested on another kind');
  if (K.placeError(L, s, [0], to(2)) !== 'on-category') bad('a category card rested on a category card');
  L.cats[0].mystery = true;
  if (K.placeError(L, s, [0], to(1)) !== 'mystery') bad('a mystery card gave itself away');
  L.cats[0].mystery = false;
  const rests = (on) => K.usefulMoves(L, s, on).some((m) => m.ids[0] === 0 && m.dest.t === 'col');
  if (rests(false) || !rests(true)) bad('resting should only be offered when asked for');
  const r = K.applyMove(L, s, to(0), [0], to(1));
  if (r.flipped !== 0 || s.down[0] !== 0) bad('resting a card should turn over the one beneath');
  if (K.placeError(L, s, [2], to(1)) !== 'on-category') bad('a word went on top of a resting category card');
  if (K.sourceIds(L, s, to(1)).join() !== '0') bad('a resting category card should move alone');
  K.applyMove(L, s, to(1), [0], { t: 'slot', i: 0 });
  if (K.sourceIds(L, s, to(1)).join() !== '1' || K.placeError(L, s, [1], { t: 'slot', i: 0 })) bad('the word under it should be playable again');
}
console.log(`${groups.length} picture groups, ${drawn.length} pictures, dealt ${pictured} times.`);
console.log(`${bank.length} categories, ${seen.size} words. ${400 + 730 + 750} deals checked in ${Date.now() - t0} ms (slowest ${worst} ms).`);
process.exit(fail ? 1 : 0);
