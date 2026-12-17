/* Kindred rules, level generator and solver.
 *
 * No DOM in here, so the tests can load it in Node. game.js draws the board
 * and calls these functions.
 *
 * The board
 *   stock  - face-down deck. Tap it to turn one card onto the waste. When it
 *            runs out, tapping it turns the waste back over (no limit).
 *   waste  - face-up; only its top card can be played.
 *   slots  - category piles. An empty slot takes a category card; then it
 *            takes the words of that category. When every word of the
 *            category is in, the pile is gathered and the slot is free again.
 *   cols   - tableau columns. Face-down cards underneath, face-up on top.
 *            A run of face-up words of one category moves together. A run
 *            goes onto an empty column, or onto a word of its own category.
 *            A category card can also rest on a word of its own category. Nothing
 *            goes on top of it until it has moved to a slot (or off the column).
 *
 * State shape (plain JSON, so it saves and undoes easily):
 *   { cols: [[id]], down: [n], stock: [id], waste: [id],
 *     slots: [{ cat, words: [id] }], done: [bool], placed: n }
 */
(function (root) {
  'use strict';

  // Category colors, from Sandfall's palettes. `ink` is the text on the band.
  // A deal picks colors by their place in this list ("tone"); the theme decides
  // what each tone looks like on screen (see looks.js).
  const PALETTE = [
    { bg: '#7eaea3', ink: '#1d3a33' },
    { bg: '#eba65d', ink: '#3c2a14' },
    { bg: '#a497c0', ink: '#221b33' },
    { bg: '#d16942', ink: '#2a1208' },
    { bg: '#2f5d52', ink: '#f1e7da' },
    { bg: '#87a0b3', ink: '#1b2a36' },
    { bg: '#a6436c', ink: '#fffaf3' },
    { bg: '#c9b26a', ink: '#2e2610' },
  ];
  const MYSTERY_AT = 3; // a mystery category shows its name once this many words are in

  // ---------- Random numbers (seeded, so a level is always the same deal) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // ---------- Levels ----------
  // cats: categories in the level, words: words per category, slots: category
  // piles open at once, cols: starting cards in each column.
  function levelSpec(level) {
    let s;
    if (level <= 1) s = { cats: 3, words: 4, slots: 3, cols: [2, 3, 4] };
    else if (level <= 3) s = { cats: 4, words: 4, slots: 3, cols: [2, 3, 3, 4] };
    else if (level === 4) s = { cats: 4, words: 5, slots: 3, cols: [3, 3, 4, 4] };
    else if (level <= 7) s = { cats: 4, words: 5, slots: 2, cols: [3, 3, 4, 4] };
    else if (level <= 14) s = { cats: 5, words: 5, slots: 3, cols: [3, 4, 4, 5] };
    else if (level <= 24) s = { cats: 6, words: 5, slots: 3, cols: [4, 4, 5, 5, 6] };
    else s = { cats: 6, words: 6, slots: 3, cols: [4, 5, 5, 6, 6] };
    s.mystery = level >= 6 && level % 3 === 0;
    return s;
  }
  function dailySpec() {
    return { cats: 5, words: 5, slots: 3, cols: [3, 4, 4, 5], mystery: true };
  }

  // Practice: a fixed difficulty, as many deals as you like. Change a tier here
  // and run the tests: they check every tier can still be dealt and won.
  // mystery: how many categories hide their name.
  const TIERS = ['easy', 'medium', 'hard', 'expert', 'extreme'];
  const PRACTICE = {
    easy: { cats: 4, words: 4, slots: 3, cols: [2, 3, 3, 4], mystery: 0 },
    medium: { cats: 5, words: 5, slots: 3, cols: [3, 4, 4, 5], mystery: 0 },
    hard: { cats: 6, words: 5, slots: 3, cols: [4, 4, 5, 5, 6], mystery: 1 },
    expert: { cats: 6, words: 6, slots: 3, cols: [4, 5, 5, 6, 6], mystery: 2 },
    extreme: { cats: 7, words: 6, slots: 3, cols: [5, 5, 6, 6, 7], mystery: 3 },
  };
  const practiceSpec = (tier) => ({ ...PRACTICE[tier], cols: PRACTICE[tier].cols.slice() });

  // The seed decides the deal, so the same level or day is the same for everyone.
  const dailySeed = (day) => hashString('daily:' + day);
  const practiceSeed = (tier, n) => hashString(`practice:${tier}:${n}`);

  // Which categories a numbered level uses. They're dealt from one shuffle of
  // the whole bank after another, so a category rests before it comes back:
  // never within five levels. The ones dealt last go to the back of the next shuffle.
  // DEAL numbers this way of choosing. Saves keep it, so a level begun under
  // the first way (each level on its own) can be finished with its own cards.
  // (The seed was picked so the first levels open with plain, friendly categories.)
  // Deal 3 is deal 2 with picture groups added (see addPictures).
  // Deal 4 uses the bigger library (library.js), chosen by libraryLevel.
  const DEAL = 4;
  function levelPicks(bankSize, level) {
    let from = 0;
    for (let n = 1; n < level; n++) from += levelSpec(n).cats;
    const count = levelSpec(level).cats, half = Math.floor(bankSize / 2), picks = [];
    let order = [];
    for (let cycle = 0; cycle * bankSize < from + count; cycle++) {
      const r = rng(hashString(`deck10514:${cycle}`)), rested = order.slice(0, half), recent = order.slice(half);
      order = order.length ? shuffle(rested, r).concat(shuffle(recent, r)) : shuffle(Array.from({ length: bankSize }, (_, i) => i), r);
      for (let i = Math.max(0, from - cycle * bankSize); i < Math.min(bankSize, from + count - cycle * bankSize); i++) picks.push(order[i]);
    }
    return picks;
  }

  // ---------- Choosing from the bigger library (deal 4) ----------
  // `lib` holds KINDRED_CLASH, KINDRED_FIRST and KINDRED_LATER. Two groups clash if
  // a word in one could fairly go in the other, or if both are ___ groups.
  const clashes = (lib, a, b) => (a.startsWith('___') && b.startsWith('___')) || (lib.KINDRED_CLASH[a] || []).includes(b) || (lib.KINDRED_CLASH[b] || []).includes(a);
  // The first `count` of a line of groups that can share a level. Takes them out of the line.
  function takeFitting(bank, lib, line, count, picks = []) {
    for (let i = 0; i < line.length && picks.length < count;) {
      const c = line[i];
      if (picks.includes(c) || picks.some((p) => clashes(lib, bank[p].name, bank[c].name))) { i++; continue; }
      picks.push(c);
      line.splice(i, 1);
    }
    return picks;
  }
  // A numbered level. Like levelPicks, one shuffle of the whole library after another,
  // but a group that clashes waits for the next level. The first time round,
  // everyday groups come first and the trickiest last.
  function libraryLevel(bank, lib, level) {
    const all = bank.map((_, i) => i), half = Math.floor(bank.length / 2);
    const among = (list) => all.filter((i) => list.includes(bank[i].name));
    const first = among(lib.KINDRED_FIRST), later = among(lib.KINDRED_LATER);
    let line = [], order = [], cycle = 0;
    const more = () => {
      const r = rng(hashString(`library:${cycle++}`));
      order = order.length ? shuffle(order.slice(0, half), r).concat(shuffle(order.slice(half), r))
        : shuffle(first.slice(), r).concat(shuffle(all.filter((i) => !first.includes(i) && !later.includes(i)), r), shuffle(later.slice(), r));
      line.push(...order);
    };
    for (let n = 1; ; n++) {
      const count = levelSpec(n).cats;
      if (line.length < count) more();
      const picks = takeFitting(bank, lib, line, count);
      if (picks.length < count) { more(); takeFitting(bank, lib, line, count, picks); }
      if (n === level) return picks;
    }
  }
  // A daily or practice deal: any groups that can share a table.
  const libraryPicks = (bank, lib, count, seed) => takeFitting(bank, lib, shuffle(bank.map((_, i) => i), rng(hashString('library deal:' + seed))), count);

  // Deal a level. Returns { cats, cards, state }. Tries seeds until the
  // solver can finish the deal, so every level can be won. `chosen`: the
  // categories to use (see levelPicks); without it they come from the seed.
  function buildLevel(bank, spec, seed, solveLimit = 40000, chosen = null) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const r = rng(seed * 7919 + attempt * 104729 + 17);
      const picks = chosen || shuffle(bank.map((_, i) => i), r).slice(0, spec.cats);
      const colors = shuffle(PALETTE.slice(), r);
      const mysteries = new Set();
      while (mysteries.size < Number(spec.mystery)) mysteries.add(Math.floor(r() * spec.cats));
      const cats = picks.map((b, i) => ({
        name: bank[b].name,
        words: shuffle(bank[b].words.slice(), r).slice(0, spec.words),
        tone: PALETTE.indexOf(colors[i % colors.length]),
        mystery: mysteries.has(i),
      }));
      const cards = [];
      cats.forEach((c, ci) => {
        cards.push({ id: cards.length, cat: ci, kind: 'cat', text: c.name });
        c.words.forEach((w) => cards.push({ id: cards.length, cat: ci, kind: 'word', text: w }));
      });
      const order = shuffle(cards.map((c) => c.id), r);
      const state = { cols: [], down: [], stock: [], waste: [], slots: [], done: cats.map(() => false), placed: 0 };
      let k = 0;
      for (const n of spec.cols) {
        state.cols.push(order.slice(k, k + n));
        state.down.push(n - 1);
        k += n;
      }
      state.stock = order.slice(k);
      for (let i = 0; i < spec.slots; i++) state.slots.push({ cat: -1, words: [] });
      const level = { cats, cards, need: cats.map((c) => c.words.length) };
      // Keep only deals the solver can finish.
      const res = solve(level, state, solveLimit);
      if (res.ok) return { ...level, state, attempt, par: res.moves.length };
    }
    throw new Error('No solvable deal found');
  }

  // ---------- Picture groups ----------
  // Which deals have categories that are all pictures: every other one, from
  // level 3 on. Deals with five or more categories get two, so a picture
  // doesn't give its group away. `from` walks through the groups in turn, so
  // one rests before it comes back. Returns { count, from }.
  const picturesAt = (n, cats) => (n % 2 ? (cats >= 5 ? 2 : 1) : 0);
  function picturePlan(mode, n, tier) {
    if (mode === 'daily') { // n: the day, as YYYY-MM-DD
      const d = Math.round(Date.parse(n + 'T00:00:00Z') / 864e5), count = picturesAt(d, dailySpec().cats);
      return { count, from: ((d - 1) / 2) * count };
    }
    if (mode === 'practice') {
      const count = picturesAt(n, PRACTICE[tier].cats);
      return { count, from: ((n - 1) / 2) * count };
    }
    let from = 0;
    for (let k = 3; k < n; k++) from += picturesAt(k, levelSpec(k).cats);
    return { count: n < 3 ? 0 : picturesAt(n, levelSpec(n).cats), from };
  }
  // Swap some categories of a finished deal for picture groups. Every card
  // keeps its place and its category, so the same moves still win it and par
  // stays the same. A group never lies beside a word category it could be
  // confused with.
  function addPictures(L, groups, plan, seed) {
    if (!plan.count) return L;
    const r = rng(hashString('pictures:' + seed)), n = groups.length;
    const order = shuffle(L.cats.map((_, i) => i), r);
    const due = Array.from({ length: plan.count }, (_, k) => (plan.from + k) % n);
    const wordsWithout = (swap) => L.cats.filter((_, i) => !swap.includes(i)).map((c) => c.name);
    const suits = (g, names) => !groups[g].avoid.some((name) => names.includes(name)) && !groups.some((x) => names.includes(x.name) && x.avoid.includes(groups[g].name));
    // Take out the word categories the groups would be confused with, if that does it.
    const choices = plan.count === 1 ? order.map((i) => [i]) : order.flatMap((i, x) => order.slice(x + 1).map((j) => [i, j]));
    const swap = choices.find((c) => due.every((g) => suits(g, wordsWithout(c)))) || choices[0];
    const words = wordsWithout(swap), used = new Set(due);
    for (const [k, ci] of swap.entries()) {
      // Otherwise a group from about half way round steps in, as that one isn't due soon.
      let i = due[k];
      for (let d = Math.floor(n / 2); !suits(i, words) && d < n + Math.floor(n / 2); d++) if (!used.has((due[k] + d) % n)) i = (due[k] + d) % n;
      if (!suits(i, words)) continue; // nothing suits: the words stay
      used.add(i);
      const g = groups[i];
      words.push(g.name); // picture groups can clash with each other too
      const cat = L.cats[ci], ids = shuffle(Object.keys(g.pictures), r).slice(0, L.need[ci]);
      if (ids.length < L.need[ci]) continue;
      Object.assign(cat, { name: g.name, words: ids.map((id) => g.pictures[id]), pictures: ids });
      L.cards.filter((c) => c.cat === ci).forEach((c) => {
        if (c.kind === 'cat') { c.text = g.name; return; }
        const k = c.id - L.cards.findIndex((x) => x.cat === ci) - 1;
        c.text = cat.words[k]; c.picture = ids[k];
      });
    }
    return L;
  }

  // ---------- Rules ----------
  const clone = (s) => ({
    cols: s.cols.map((c) => c.slice()), down: s.down.slice(), stock: s.stock.slice(), waste: s.waste.slice(),
    slots: s.slots.map((x) => ({ cat: x.cat, words: x.words.slice() })), done: s.done.slice(), placed: s.placed,
  });

  // The cards that move when you pick up a column: the top card, and the
  // face-up words of the same category right under it.
  function topRun(L, s, c) {
    const col = s.cols[c];
    if (!col.length) return [];
    const top = L.cards[col[col.length - 1]];
    if (top.kind === 'cat') return [top.id];
    let i = col.length - 1;
    while (i - 1 >= s.down[c] && L.cards[col[i - 1]].kind === 'word' && L.cards[col[i - 1]].cat === top.cat) i--;
    return col.slice(i);
  }
  function sourceIds(L, s, src) {
    if (src.t === 'waste') return s.waste.length ? [s.waste[s.waste.length - 1]] : [];
    if (src.t === 'col') return topRun(L, s, src.i);
    return [];
  }

  // Can these cards go there? Returns '' if yes, or a reason.
  function placeError(L, s, ids, dest) {
    if (!ids.length) return 'nothing';
    const first = L.cards[ids[0]];
    if (dest.t === 'slot') {
      const slot = s.slots[dest.i];
      if (!slot) return 'nothing';
      if (slot.cat === -1) {
        if (first.kind !== 'cat' || ids.length !== 1) return 'needs-category';
        return '';
      }
      if (ids.some((id) => L.cards[id].kind !== 'word')) return 'occupied';
      if (ids.some((id) => L.cards[id].cat !== slot.cat)) return 'wrong-kind';
      return '';
    }
    if (dest.t === 'col') {
      const col = s.cols[dest.i];
      if (!col) return 'nothing';
      if (!col.length) return '';
      const top = L.cards[col[col.length - 1]];
      if (top.kind !== 'word') return 'on-category';
      if (first.kind === 'cat') {
        if (L.cats[first.cat].mystery) return 'mystery'; // trying it on words would give its name away
        return first.cat === top.cat ? '' : 'wrong-kind';
      }
      if (ids.some((id) => L.cards[id].kind !== 'word' || L.cards[id].cat !== top.cat)) return 'wrong-kind';
      return '';
    }
    return 'nothing';
  }

  // Move cards. Returns { gathered: catIndex | -1, flipped: colIndex | -1 }.
  function applyMove(L, s, src, ids, dest) {
    let flipped = -1, gathered = -1;
    if (src.t === 'waste') s.waste.splice(s.waste.length - ids.length, ids.length);
    else if (src.t === 'col') {
      const col = s.cols[src.i];
      col.splice(col.length - ids.length, ids.length);
      if (col.length && col.length === s.down[src.i]) { s.down[src.i]--; flipped = src.i; }
    } else if (src.t === 'pool') {
      // Solver only: take a card from anywhere in the deck.
      for (const id of ids) {
        let k = s.stock.indexOf(id);
        if (k >= 0) s.stock.splice(k, 1); else { k = s.waste.indexOf(id); s.waste.splice(k, 1); }
      }
    }
    if (dest.t === 'col') s.cols[dest.i].push(...ids);
    else {
      const slot = s.slots[dest.i];
      if (slot.cat === -1) { slot.cat = L.cards[ids[0]].cat; slot.words = []; }
      else slot.words.push(...ids);
      s.placed += ids.length;
      if (slot.words.length === L.need[slot.cat]) {
        gathered = slot.cat;
        s.done[slot.cat] = true;
        slot.cat = -1; slot.words = [];
      }
    }
    return { flipped, gathered };
  }

  function draw(s) {
    if (s.stock.length) { s.waste.push(s.stock.pop()); return 'draw'; }
    if (s.waste.length) { s.stock = s.waste.reverse(); s.waste = []; return 'recycle'; }
    return '';
  }

  const isWon = (s) => s.done.every(Boolean);

  // Every move that makes progress, for the hint, the stuck check and the solver.
  // Deck cards count as reachable from anywhere in the deck (you can always
  // draw round to them); `pool: true` marks those.
  // `rest`: also resting a category card on a word of its own category. Deals are
  // made and par is counted without it, so levels stay as they always were.
  function usefulMoves(L, s, rest = false) {
    const out = [];
    const pool = s.stock.concat(s.waste);
    const wasteTop = s.waste.length ? s.waste[s.waste.length - 1] : -1;
    for (let i = 0; i < s.slots.length; i++) {
      const slot = s.slots[i];
      if (slot.cat === -1) continue;
      for (const id of pool) {
        if (L.cards[id].kind === 'word' && L.cards[id].cat === slot.cat) {
          out.push({ src: id === wasteTop ? { t: 'waste' } : { t: 'pool' }, ids: [id], dest: { t: 'slot', i }, safe: true, pool: id !== wasteTop });
        }
      }
      for (let c = 0; c < s.cols.length; c++) {
        const run = topRun(L, s, c);
        if (run.length && !placeError(L, s, run, { t: 'slot', i })) out.push({ src: { t: 'col', i: c }, ids: run, dest: { t: 'slot', i }, safe: true });
      }
    }
    const empty = s.slots.findIndex((x) => x.cat === -1);
    if (empty >= 0) {
      for (const id of pool) {
        if (L.cards[id].kind === 'cat') out.push({ src: id === wasteTop ? { t: 'waste' } : { t: 'pool' }, ids: [id], dest: { t: 'slot', i: empty }, pool: id !== wasteTop });
      }
      for (let c = 0; c < s.cols.length; c++) {
        const run = topRun(L, s, c);
        if (run.length === 1 && L.cards[run[0]].kind === 'cat') out.push({ src: { t: 'col', i: c }, ids: run, dest: { t: 'slot', i: empty } });
      }
    }
    // Column to column: only when it uncovers a card or empties a column.
    for (let c = 0; c < s.cols.length; c++) {
      const run = topRun(L, s, c);
      if (!run.length) continue;
      const left = s.cols[c].length - run.length, isCat = L.cards[run[0]].kind === 'cat';
      if (left === 0 && s.cols.some((col, j) => j !== c && !col.length)) continue; // empty to empty: pointless
      const reveals = left > 0 && left === s.down[c];
      const empties = left === 0;
      if (!reveals && !empties) continue;
      for (let d = 0; d < s.cols.length; d++) {
        if (d === c) continue;
        if (!s.cols[d].length && empties) continue;
        if (isCat && s.cols[d].length && !rest) continue;
        if (!placeError(L, s, run, { t: 'col', i: d })) out.push({ src: { t: 'col', i: c }, ids: run, dest: { t: 'col', i: d } });
      }
    }
    // Cards you can see first, so hints point at the board before the deck.
    return out.filter((m) => !m.pool).concat(out.filter((m) => m.pool));
  }

  // ---------- Solver ----------
  // Depth-first search over the useful moves, safe ones (a word onto its own
  // pile) first. Knows the face-down cards, like any solitaire solver.
  // Returns { ok, moves, proved }: proved=true means it looked everywhere.
  // `rest`: see usefulMoves.
  function solve(L, start, limit = 40000, rest = false) {
    const seen = new Set();
    let nodes = 0;
    const key = (s) => {
      const pool = s.stock.concat(s.waste).sort((a, b) => a - b).join(',');
      const slots = s.slots.map((x) => x.cat + ':' + x.words.length).sort().join('|');
      return s.cols.map((c, i) => s.down[i] + '/' + c.join('.')).join(';') + '#' + pool + '#' + slots + '#' + s.placed;
    };
    const path = [];
    function dfs(s) {
      if (isWon(s)) return true;
      if (++nodes > limit) return false;
      const k = key(s);
      if (seen.has(k)) return false;
      seen.add(k);
      const moves = usefulMoves(L, s, rest);
      // A safe move never hurts, so take it and don't branch.
      const safe = moves.find((m) => m.safe);
      const list = safe ? [safe] : moves;
      for (const m of list) {
        const n = clone(s);
        applyMove(L, n, m.pool ? { t: 'pool' } : m.src, m.ids, m.dest);
        path.push(m);
        if (dfs(n)) return true;
        path.pop();
        if (nodes > limit) return false;
      }
      return false;
    }
    const ok = dfs(clone(start));
    return { ok, moves: ok ? path.slice() : [], proved: !ok && nodes <= limit, nodes };
  }

  const api = { PALETTE, MYSTERY_AT, TIERS, practiceSpec, dailySeed, practiceSeed, rng, shuffle, hashString, levelSpec, dailySpec, DEAL, levelPicks, libraryLevel, libraryPicks, clashes, picturePlan, addPictures, buildLevel, clone, topRun, sourceIds, placeError, applyMove, draw, isWon, usefulMoves, solve };
  root.KindredCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
