// Moving from the old address must never lose progress.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = { module: { exports: {} }, TextEncoder, TextDecoder, btoa, atob, Uint8Array };
vm.runInNewContext(fs.readFileSync(new URL('../move-home.js', import.meta.url), 'utf8'), ctx);
const { collect, slim, pack, unpack, merge, fingerprint, hasProgress } = ctx.module.exports;
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m); // the script runs in its own context

const storage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; }, key: (i) => [...m.keys()][i],
    getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k),
    all: () => Object.fromEntries(m),
  };
};
const trip = (from, to = {}) => { const s = storage(to); merge(s, unpack(pack(slim(collect(storage(from)))))); return s.all(); };
const save = (level, moves = 3) => JSON.stringify({ level, moves, note: 'é ✓' });
const bank = (peeks, undos, streak, best) => JSON.stringify({ peeks, undos, streak, best });

test('a new visitor gets everything exactly as it was', () => {
  const old = { 'kindred.level': '23', 'kindred.save': save(23), 'kindred.rewards': bank(2, 1, 4, 6), 'kindred.best': '22', 'kindred.stars': '{"1":3,"2":1}', 'kindred.theme': '"dark"',
    'kindred.zen.v1.level': '7', 'kindred.zen.v1.save': save(7), 'kindred.practice.v1.hard.level': '4', 'kindred.practice.v1.hard.rewards': bank(1, 0, 1, 1),
    'kindred.daily': '{"day":"2026-12-15","moves":2}', 'kindred.daily.v1.completed': '["2026-12-14"]', 'kindred.daily.v1.stars': '{"2026-12-14":2}', 'kindred.guideSeen': 'true' };
  same(trip({ ...old, 'moreGames.seen': '1', 'kindred.move.last': 'x' }), old);
});
test('further progress wins, with its own save and extras, and each mode on its own', () => {
  const ahead = { 'kindred.level': '9', 'kindred.save': save(9), 'kindred.rewards': bank(1, 0, 1, 3) };
  const behind = { 'kindred.level': '5', 'kindred.save': save(5), 'kindred.rewards': bank(2, 1, 2, 2) };
  same(trip(behind, ahead), ahead);
  same(trip(ahead, behind), ahead);
  same(trip({ 'kindred.level': '3', 'kindred.zen.v1.level': '8' }, { 'kindred.level': '6', 'kindred.zen.v1.level': '2' }), { 'kindred.level': '6', 'kindred.zen.v1.level': '8' });
});
test('a level started only at the old address is kept when both are on that level', () => {
  same(trip({ 'kindred.level': '1', 'kindred.save': save(1) }, { 'kindred.level': '1' }), { 'kindred.level': '1', 'kindred.save': save(1) });
  assert.equal(trip({ 'kindred.level': '4', 'kindred.save': save(4, 9) }, { 'kindred.level': '4', 'kindred.save': save(4, 2) })['kindred.save'], save(4, 2));
});
test('records keep the better of the two: levels cleared, stars and perfect runs', () => {
  const r = trip({ 'kindred.level': '9', 'kindred.rewards': bank(0, 0, 0, 2), 'kindred.best': '8', 'kindred.stars': '{"1":1,"2":3}' },
    { 'kindred.level': '4', 'kindred.rewards': bank(2, 1, 5, 5), 'kindred.best': '15', 'kindred.stars': '{"1":2,"3":1}' });
  same([r['kindred.level'], r['kindred.best'], JSON.parse(r['kindred.rewards']), JSON.parse(r['kindred.stars'])], ['9', '15', { peeks: 0, undos: 0, streak: 0, best: 5 }, { 1: 2, 2: 3, 3: 1 }]);
});
test('dailies: finished days are combined, and the newer deck in progress is kept', () => {
  const day = (d, moves) => JSON.stringify({ day: d, moves });
  const r = (a, b) => trip({ 'kindred.daily': a }, { 'kindred.daily': b })['kindred.daily'];
  assert.equal(r(day('2026-12-15', 4), day('2026-12-14', 9)), day('2026-12-15', 4));
  assert.equal(r(day('2026-12-14', 4), day('2026-12-15', 1)), day('2026-12-15', 1));
  same(trip({ 'kindred.daily.v1.completed': '["2026-12-13","2026-12-14"]', 'kindred.theme': '"dark"' }, { 'kindred.daily.v1.completed': '["2026-12-14","2026-12-15"]', 'kindred.theme': '"light"' }),
    { 'kindred.daily.v1.completed': '["2026-12-13","2026-12-14","2026-12-15"]', 'kindred.theme': '"light"' });
});
test('very long undo histories are shortened, and nothing else', () => {
  const big = { 'kindred.zen.v1.save': JSON.stringify({ level: 40, moves: 120, history: Array(120).fill({ s: 'x'.repeat(700), moves: 1 }) }) };
  const s = JSON.parse(slim(big)['kindred.zen.v1.save']);
  same([s.history.length, s.moves, s.level], [20, 120, 40]);
});

test('damaged or foreign links are ignored', () => {
  for (const bad of ['', '%%%', 'abc', btoa('{"v":2}')]) assert.equal(unpack(bad), null);
  same(unpack(btoa(JSON.stringify({ v: 1, data: { 'evil.key': 'x', 'kindred.level': 5 } }))), {});
  same(trip({ 'kindred.level': 'banana' }, { 'kindred.level': '3' }), { 'kindred.level': '3' });
});
test('only real progress changes the fingerprint and the message', () => {
  assert.equal(fingerprint({ 'kindred.level': '3', 'kindred.save': 'a' }), fingerprint({ 'kindred.level': '3', 'kindred.save': 'b', 'kindred.zen.v1.level': '1' }));
  assert.notEqual(fingerprint({ 'kindred.level': '3' }), fingerprint({ 'kindred.level': '4' }));
  assert.equal(hasProgress({ 'kindred.level': '1', 'kindred.theme': '"dark"' }), false);
  assert.equal(hasProgress({ 'kindred.daily': '{"moves":1}' }), true);
});
