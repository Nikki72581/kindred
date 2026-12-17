// Run: node tests/library.test.mjs
// Checks the bigger library (deal 4): its words and pictures, that groups that could be
// confused never share a level, how soon groups come back, and that every deal can be won.
// Deals 1 to 3 are checked in levels.test.mjs.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
for (const f of ['words', 'library', 'pictures', 'picture-art']) eval(fs.readFileSync(new URL(`../${f}.js`, import.meta.url), 'utf8'));
const K = require('../core.js');
const { KINDRED_WORDS: old, KINDRED_LIBRARY: bank, KINDRED_PICTURE_LIBRARY: groups, KINDRED_PICTURE_ART: art, KINDRED_BREAKS: breaks, KINDRED_CLASH: clash, KINDRED_SPELLING: spelling } = globalThis;
const lib = globalThis;
let fail = 0;
const bad = (...a) => { fail++; console.log('FAIL', ...a); };

// ---------- Words and pictures ----------
const seen = new Map(), names = new Set([...bank, ...groups].map((c) => c.name));
if (names.size !== bank.length + groups.length) bad('two groups have the same name');
for (const c of bank) {
  if (c.words.length < 8) bad('too few words:', c.name);
  for (const w of c.words) {
    if (seen.has(w)) bad('duplicate word', w, 'in', c.name, 'and', seen.get(w));
    seen.set(w, c.name);
    if (w.length > 11) bad('too long:', w);
    if (w !== w.toUpperCase()) bad('not in capitals:', w);
  }
}
old.forEach((c, i) => { if (bank[i].name !== c.name || c.words.some((w) => !bank[i].words.includes(w))) bad('the first groups should match words.js:', c.name); });
for (const w of new Set([...seen.keys(), ...bank.flatMap((c) => c.name.split(' '))])) if (!w.includes(' ') && w.length >= 7 && !breaks[w]) bad('no line break for', w);
for (const [w, p] of Object.entries(breaks)) if (p.length !== 2 || p.join('') !== w || p.some((x) => x.length > 7 || x.length < 2)) bad('odd line break', w, p);
for (const [a, list] of Object.entries(clash)) for (const b of [a, ...list]) if (!bank.some((c) => c.name === b)) bad('clash with a group that does not exist:', b);
for (const w of Object.keys(spelling)) if (!seen.has(w) && !names.has(w)) bad('spelling for a word that is not there:', w);
for (const list of [lib.KINDRED_FIRST, lib.KINDRED_LATER]) for (const n of list) if (!bank.some((c) => c.name === n)) bad('no such group:', n);
const drawn = groups.flatMap((g) => Object.keys(g.pictures));
if (new Set(drawn).size !== drawn.length) bad('a picture is in two groups');
for (const id of drawn) if (!art[id]) bad('no drawing for', id);
for (const id of Object.keys(art)) if (!drawn.includes(id)) bad('a drawing nobody uses:', id);
for (const g of groups) {
  if (Object.keys(g.pictures).length < 6) bad('too few pictures:', g.name);
  for (const a of g.avoid) if (!names.has(a)) bad(g.name, 'avoids a group that does not exist:', a);
  for (const t of Object.values(g.pictures)) for (const w of [t, t.replace(/S$/, '')]) if (seen.has(w) && !g.avoid.includes(seen.get(w))) bad(t, 'is in', g.name, 'and', seen.get(w), '(add it to avoid)');
}

// ---------- Deals ----------
const apart = (a, b) => {
  const pa = groups.find((g) => g.name === a), pb = groups.find((g) => g.name === b);
  return !(pa && pa.avoid.includes(b)) && !(pb && pb.avoid.includes(a)) && !(!pa && !pb && K.clashes(lib, a, b));
};
let signature = '', deals = 0, short = 0;
function deal(spec, seed, what, picks, plan) {
  if (picks.length !== spec.cats || new Set(picks).size !== picks.length) bad('odd groups for', what, picks);
  const before = K.buildLevel(bank, spec, seed, undefined, picks), L = K.addPictures(K.buildLevel(bank, spec, seed, undefined, picks), groups, plan, seed);
  const cats = L.cats.map((c) => c.name);
  cats.forEach((a, i) => cats.slice(i + 1).forEach((b) => { if (!apart(a, b)) bad(what, a, 'is beside', b); }));
  if (L.cats.filter((c) => c.pictures).length !== plan.count) short++;
  if (JSON.stringify(L.state) !== JSON.stringify(before.state) || L.par !== before.par) bad(what, 'pictures moved a card');
  if (new Set(L.cards.map((c) => c.text)).size !== L.cards.length) bad(what, 'has the same card twice');
  const res = K.solve(L, L.state);
  if (!res.ok || res.moves.length !== L.par) bad(what, 'has no solution');
  deals++;
  return L;
}
const last = new Map(), lastPic = new Map(), gaps = [];
for (let n = 1; n <= 400; n++) {
  const picks = K.libraryLevel(bank, lib, n);
  for (const p of picks) {
    if (last.has(p)) { gaps.push(n - last.get(p)); if (n - last.get(p) < 10) bad(bank[p].name, 'comes back too soon: levels', last.get(p), 'and', n); }
    last.set(p, n);
    if (n <= 20 && lib.KINDRED_LATER.includes(bank[p].name)) bad(bank[p].name, 'is too tricky for level', n);
    if (n <= 3 && !lib.KINDRED_FIRST.includes(bank[p].name)) bad(bank[p].name, 'is not for the first levels');
  }
  if (n > 300) continue;
  const L = deal(K.levelSpec(n), n, `level ${n}`, picks, K.picturePlan('level', n));
  for (const c of L.cats.filter((x) => x.pictures)) { if (n - (lastPic.get(c.name) ?? -99) < 5) bad(c.name, 'pictures come back too soon:', lastPic.get(c.name), n); lastPic.set(c.name, n); }
  signature += JSON.stringify([L.cats.map((c) => [c.name, c.words, c.pictures, c.tone, c.mystery]), L.state, L.par]);
}
if (last.size !== bank.length) bad('some groups are never dealt');
if (lastPic.size !== groups.length) bad('some picture groups are never dealt');
// People are part-way through these, so a level number must always be the same deal.
if (K.hashString(signature) !== 2832016180) bad('levels are no longer the same deals', K.hashString(signature));
for (let d = 0; d < 730; d++) {
  const day = new Date(Date.UTC(2026, 11, 1) + d * 864e5).toISOString().slice(0, 10), seed = K.dailySeed(day), spec = K.dailySpec();
  deal(spec, seed, `daily ${day}`, K.libraryPicks(bank, lib, spec.cats, seed), K.picturePlan('daily', day));
}
for (const tier of K.TIERS) for (let n = 1; n <= 100; n++) {
  const seed = K.practiceSeed(tier, n), spec = K.practiceSpec(tier);
  deal(spec, seed, `${tier} ${n}`, K.libraryPicks(bank, lib, spec.cats, seed), K.picturePlan('practice', n, tier));
}
if (short > deals * 0.02) bad(short, 'deals have fewer picture groups than planned');
console.log(`${bank.length} groups, ${seen.size} words, ${groups.length} picture groups, ${drawn.length} pictures. ${deals} deals checked; a word group comes back after ${(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1)} levels on average, ${Math.min(...gaps)} at the soonest. ${short} deals short of a picture group.`);
process.exit(fail ? 1 : 0);
