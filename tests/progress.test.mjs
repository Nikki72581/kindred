// Run: node tests/progress.test.mjs
// Stars, banked extras, streaks, and reading saves back (including the old ones).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(fs.readFileSync(new URL('../words.js', import.meta.url), 'utf8'));
(0, eval)(fs.readFileSync(new URL('../shared.js', import.meta.url), 'utf8'));
const K = require('../core.js'), R = require('../rewards.js'), S = require('../saves.js');
const Kit = globalThis.CalmKit;

const memory = (start = {}) => {
  const m = new Map(Object.entries(start).map(([k, v]) => ['kindred.' + k, JSON.stringify(v)]));
  return S.createStore({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
};

test('stars', () => {
  const at = (moves, misses = 0, usedSlot = false) => R.starsFor({ par: 20, moves, misses, usedSlot });
  assert.equal(at(22), 3);
  assert.equal(at(22, 1), 3);
  assert.equal(at(22, 2), 2);
  assert.equal(at(22, 0, true), 2);
  assert.equal(at(23), 2);
  assert.equal(R.starsFor({ par: 20, moves: 20, misses: 0, usedSlot: false, hinted: true }), 2); // a hint rules out a perfect
  assert.equal(at(31), 1);
});

test('a perfect level banks a peek, up to two, and every third in a row an undo', () => {
  let b = R.parse(null), r;
  const play = (stars, left = b) => { r = R.finish(b, stars, left); b = r.next; return r; };
  play(3); assert.deepEqual(b, { peeks: 1, undos: 0, streak: 1, best: 1 });
  play(3); assert.deepEqual(b, { peeks: 2, undos: 0, streak: 2, best: 2 });
  play(3); assert.deepEqual(b, { peeks: 2, undos: 1, streak: 3, best: 3 });
  assert.ok(r.earnedUndo && !r.earnedPeek);
  assert.match(R.message(r), /3 in a row.*full.*extra undo/);
  // Losing the streak keeps what is unspent; what was used is gone.
  play(2, { peeks: 1, undos: 1 }); assert.deepEqual(b, { peeks: 1, undos: 1, streak: 0, best: 3 });
  assert.equal(R.message(r), 'You keep your extra peek and extra undo.');
  // Ending below the usual number means every extra was spent.
  play(1, { peeks: -2, undos: -5 }); assert.deepEqual(b, { peeks: 0, undos: 0, streak: 0, best: 3 });
});

test('an odd bank reads as empty, and tiers follow the streak', () => {
  assert.deepEqual(R.parse({ peeks: 99, undos: -1, streak: 'x', best: 2 }), { peeks: 2, undos: 0, streak: 0, best: 2 });
  assert.deepEqual([R.tier(false, 9), R.tier(true, 2), R.tier(true, 3), R.tier(true, 0)], ['calm', 'perfect', 'streak', 'perfect']);
});

test('old saves move over: the daily becomes a completed date, once', () => {
  const s = memory({ level: 9, stars: { 1: 3, 2: 2 }, dailyDone: { day: '2026-12-13', stars: 2 }, theme: 'dark' });
  S.migrate(s, Kit.validDate); S.migrate(s, Kit.validDate);
  assert.deepEqual(s.get('daily.v1.completed'), ['2026-12-13']);
  assert.deepEqual(s.get('daily.v1.stars'), { '2026-12-13': 2 });
  assert.equal(s.get('dailyDone', null), null);
  assert.equal(S.level(s, ''), 9);
  assert.equal(S.totalStars(s.get('stars')), 5);
  assert.equal(s.get('guideSeen'), true);
  assert.equal(s.get('theme'), 'dark');
  assert.equal(Kit.dailyStats(s.get('daily.v1.completed'), '2026-12-14').current, 1);
});

test('a new player gets the guide, and broken storage is harmless', () => {
  const s = memory(); S.migrate(s, Kit.validDate);
  assert.equal(s.get('guideSeen', null), null);
  assert.equal(S.level(memory({ level: 'x' }), ''), 1);
  assert.equal(S.createStore(null).get('level', 1), 1);
  S.migrate(memory({ dailyDone: { day: 'nope' } }), Kit.validDate);
});

test('a save is only used if it fits the deal, at every point of a level', () => {
  const L = K.buildLevel(globalThis.KINDRED_WORDS, K.levelSpec(27), 27), s = K.clone(L.state);
  for (const m of K.solve(L, s).moves) {
    assert.ok(S.validBoard(L, JSON.parse(JSON.stringify(s))));
    K.draw(s); assert.ok(S.validBoard(L, s));
    K.applyMove(L, s, m.src.t === 'col' ? m.src : { t: 'pool' }, m.ids, m.dest);
  }
  const twice = K.clone(L.state); twice.waste.push(twice.stock[0]);
  const lost = K.clone(L.state); lost.stock.pop();
  for (const broken of [null, {}, twice, lost, { ...K.clone(L.state), down: [9, 9, 9, 9, 9] }]) assert.ok(!S.validBoard(L, broken));
  const extra = K.clone(L.state); extra.slots.push({ cat: -1, words: [] });
  assert.ok(S.validBoard(L, extra), 'an opened extra slot is fine');
});

test('starting over keeps the count of levels cleared', () => {
  const s = memory({ level: 12 });            // a save from before `best` was kept
  assert.equal(S.cleared(s, ''), 11);
  S.keepBest(s, '', 11); s.set('level', 1);   // New game
  assert.equal(S.cleared(s, ''), 11);
  S.keepBest(s, '', 1); s.set('level', 2);    // clearing level 1 again doesn't lower it
  assert.equal(S.cleared(s, ''), 11);
  s.set('best', 'odd');
  assert.equal(S.cleared(s, ''), 1);
});
