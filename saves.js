/* Where progress is kept, and reading it back safely.
 *
 * Everything lives in localStorage under "kindred." as JSON.
 *
 *   level, best, save, stars, rewards    Challenge (level, save and stars are the original keys)
 *   zen.v1.level / .best / .save         Zen
 *   practice.v1.<tier>.level / .best / .save / .stars / .rewards
 *     (best: the furthest level cleared, kept when you start over)
 *   daily                                the daily deck in progress (original key)
 *   daily.v1.completed                   list of finished dates (UTC), for streaks
 *   daily.v1.stars                       best stars by date
 *   mode, practice.difficulty, guideSeen, look, theme, bands, text, muted, haptics, effects, showMoves
 *
 * No DOM in here, so the tests run it in Node.
 */
(function (root) {
  'use strict';

  function createStore(storage) {
    const key = (k) => 'kindred.' + k;
    return {
      get(k, d) { try { const v = storage.getItem(key(k)); return v === null ? d : JSON.parse(v); } catch { return d; } },
      set(k, v) { try { storage.setItem(key(k), JSON.stringify(v)); } catch { /* private mode or full */ } },
      remove(k) { try { storage.removeItem(key(k)); } catch { /* private mode */ } },
    };
  }

  // Bring over saves from before there were modes. Safe to run at every launch.
  function migrate(store, validDate) {
    const old = store.get('dailyDone', null);
    if (old && validDate(old.day)) {
      const done = store.get('daily.v1.completed', []);
      if (Array.isArray(done) && !done.includes(old.day)) store.set('daily.v1.completed', [...done, old.day].sort());
      const stars = object(store.get('daily.v1.stars', {}));
      if (old.stars > (stars[old.day] || 0)) store.set('daily.v1.stars', { ...stars, [old.day]: old.stars });
    }
    store.remove('dailyDone');
    // Someone who has played before doesn't need the introduction.
    if (store.get('guideSeen', null) === null && (level(store, '') > 1 || (store.get('save', null) || {}).moves > 0 || (old && old.day))) store.set('guideSeen', true);
  }

  const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  function level(store, run) {
    const n = store.get(run + 'level', 1);
    return Number.isSafeInteger(n) && n > 0 ? n : 1;
  }
  // The furthest level cleared in a run. It outlives starting over from level 1.
  function cleared(store, run) {
    const best = store.get(run + 'best', 0);
    return Math.max(Number.isSafeInteger(best) && best > 0 ? best : 0, level(store, run) - 1);
  }
  const keepBest = (store, run, n) => store.set(run + 'best', Math.max(cleared(store, run), n));
  const totalStars = (v) => Object.values(object(v)).reduce((sum, n) => sum + (n >= 1 && n <= 3 ? Math.floor(n) : 0), 0);

  // Does this board fit this deal? Every card is either on the board once or already home.
  function validBoard(L, s) {
    const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
    const ids = (a) => Array.isArray(a) && a.every((i) => whole(i, 0, L.cards.length - 1));
    if (!s || !Array.isArray(s.cols) || !s.cols.every(ids) || s.cols.length !== L.state.cols.length) return false;
    if (!ids(s.stock) || !ids(s.waste)) return false;
    if (!Array.isArray(s.down) || s.down.length !== s.cols.length || !s.down.every((d, i) => whole(d, 0, Math.max(0, s.cols[i].length - 1)))) return false;
    if (!Array.isArray(s.done) || s.done.length !== L.cats.length) return false;
    if (!Array.isArray(s.slots) || s.slots.length < L.state.slots.length) return false;
    if (!s.slots.every((x) => x && whole(x.cat, -1, L.cats.length - 1) && ids(x.words) && x.words.every((i) => L.cards[i].cat === x.cat && L.cards[i].kind === 'word'))) return false;
    const onBoard = [...s.cols.flat(), ...s.stock, ...s.waste];
    if (new Set(onBoard).size !== onBoard.length || s.placed !== L.cards.length - onBoard.length) return false;
    // What's home must be the finished categories plus what sits in the open piles.
    const home = s.done.reduce((n, d, i) => n + (d ? L.need[i] + 1 : 0), 0) + s.slots.reduce((n, x) => n + (x.cat === -1 ? 0 : 1 + x.words.length), 0);
    return home === s.placed;
  }

  const api = { createStore, migrate, level, cleared, keepBest, object, totalStars, validBoard };
  root.KindredSaves = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
