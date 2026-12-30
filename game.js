/* Kindred: a calm word solitaire.
 *
 * Tap a word (or a run of words of one kind), then tap where it goes: its
 * category pile, an empty column, or a word of the same kind. Tap a word
 * twice to send it straight to its pile. Open a pile by putting a category
 * card on an empty slot; a full pile is gathered and frees its slot.
 *
 * This file runs the game: modes, taps, drawing, the menu and settings.
 * The rest is split by job: core.js (rules, deals, solver), words.js,
 * rewards.js (stars and extras), saves.js, looks.js (theme colors), art.js
 * (card backs and shapes), layout.js (card sizes), fx.js (motes and
 * celebration), sound.js, and shared.js (daily streaks and haptics, the same
 * as in the sibling games). Plain JavaScript, no build step.
 */
(() => {
  'use strict';
  const K = window.KindredCore, R = window.KindredRewards, S = window.KindredSaves, T = window.KindredLooks;
  const A = window.KindredArt, F = window.KindredLayout, Kit = window.CalmKit, Sound = window.KindredSound;
  const BANK = window.KINDRED_WORDS, LIBRARY = window.KINDRED_LIBRARY;

  // ---------- Tuning ----------
  const UNDOS = 5;            // undos per level
  const PEEKS = 2;            // peeks per level
  const EXTRA_SLOTS = 1;      // extra category slots per level
  const HINT_MS = 3400;       // how long a hint stays lit
  const HINT_REST_MS = 2500;  // before you can ask again
  const SEAL_MS = 950;        // a gathered pile's farewell
  const CARD_DELAY_MS = 1500; // the celebration plays this long before the result card
  const SOLVER_LIMIT = 25000; // states the hint may look at
  const KEEP_MOVES = 300;     // how far back Zen can undo

  const MODES = ['challenge', 'zen', 'daily', 'practice'];
  const $ = (id) => document.getElementById(id);
  const buttons = (id) => [...$(id).querySelectorAll('button')];
  let storage = null;
  try { storage = window.localStorage; } catch { /* blocked: play without saving */ }
  const store = S.createStore(storage);
  S.migrate(store, Kit.validDate);

  const prettyDay = (key) => Kit.dayName(key, true);
  const titleCase = (w) => (window.KINDRED_SPELLING || {})[w] || w.toLowerCase().replace(/(^|[\s-])\S/g, (m) => m.toUpperCase());
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  const oneOf = (list, v, d) => (list.includes(v) ? v : d);

  // ---------- State ----------
  const state = {
    mode: oneOf(MODES, store.get('mode'), 'challenge'),
    tier: oneOf(K.TIERS, store.get('practice.difficulty'), 'easy'),
    level: 1,
    day: '',
    L: null,              // the deal: cats, cards, need, par
    deal: K.DEAL,         // how its categories were chosen (see core.js)
    s: null,              // the board (see core.js)
    history: [],
    undoLeft: UNDOS, peekLeft: PEEKS, slotLeft: EXTRA_SLOTS,
    moves: 0, misses: 0, undosUsed: 0,
    hinted: false, // a hint was used on this attempt, so it can't be perfect
    sel: null,            // { src, ids }
    complete: false,
    paused: true,
    peeking: false,
    fresh: true,          // not dealt onto the table yet
    sealing: {},          // slot index -> { cat, until }
    revealSlot: -1,       // slot whose mystery name just showed
    hint: null,           // { ids, slot, col, stock }
    hintRest: 0,
    guide: 0,             // step of the guided intro, 0 when off
  };
  const settings = {
    look: T.lookById(store.get('look')),
    theme: oneOf(['auto', 'light', 'dark'], store.get('theme'), 'auto'),
    contrast: store.get('bands') === 'contrast',
    showMoves: store.get('showMoves', false) === true,
    haptics: store.get('haptics', true) !== false,
    effects: store.get('effects', true) !== false,
  };
  const darkDevice = matchMedia('(prefers-color-scheme: dark)');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isDark = () => (settings.theme === 'auto' ? darkDevice.matches : settings.theme === 'dark');
  const isLarge = () => document.documentElement.dataset.text === 'large';
  const card = (id) => state.L.cards[id];
  const isZen = () => state.mode === 'zen';

  // ---------- Feedback ----------
  const feedback = new Kit.Feedback(); // haptics only; the sounds are Kindred's own
  feedback.setHaptics(settings.haptics);
  Sound.muted = store.get('muted', false) === true;
  const sfx = Sound.sfx;
  const buzz = (cue) => feedback.play(cue, reduceMotion.matches);
  const fx = window.createKindredFx($('motes'), $('fx'));

  // ---------- Modes and saving ----------
  // Each mode and practice tier keeps its own level, save, stars and extras (see saves.js).
  const runOf = (mode, tier = state.tier) => ({ challenge: '', zen: 'zen.v1.', practice: `practice.v1.${tier}.`, daily: 'daily' }[mode]);
  const run = () => runOf(state.mode);
  const saveKey = () => (state.mode === 'daily' ? 'daily' : run() + 'save');
  const hasRewards = () => state.mode === 'challenge' || state.mode === 'practice';
  const bank = () => R.parse(hasRewards() ? store.get(run() + 'rewards', null) : null);
  const begun = (v) => !!v && (v.moves > 0 || !!(v.s && (v.s.placed > 0 || v.s.waste.length)) || !!(v.history && v.history.length));
  // A peek or a wrong guess counts too, so neither is handed back by leaving before the first move.
  const inProgress = () => !state.complete && (begun(state) || state.hinted || state.slotLeft < EXTRA_SLOTS || state.misses > 0 || state.peekLeft < PEEKS + bank().peeks);
  const completedDays = () => Kit.completedDates(store.get('daily.v1.completed', []));

  function loadGame(resume) {
    clearTimeout(doneTimer);
    $('done').hidden = true;
    $('card').inert = false;
    hideGuide();
    fx.clear();
    const { mode } = state;
    let saved = resume ? store.get(saveKey(), null) : null;
    let spec, seed;
    if (mode === 'daily') {
      const today = Kit.dailyDate();
      // A deck begun just before midnight UTC can still be finished; it counts for its own day.
      state.day = saved && saved.day === Kit.dayOffset(today, -1) && begun(saved) ? saved.day : today;
      spec = K.dailySpec(); seed = K.dailySeed(state.day);
    } else {
      state.level = S.level(store, run());
      spec = mode === 'practice' ? K.practiceSpec(state.tier) : K.levelSpec(state.level);
      seed = mode === 'practice' ? K.practiceSeed(state.tier, state.level) : state.level;
    }
    // Numbered levels choose their categories with levelPicks. A level begun
    // before that keeps the cards it was dealt (deal 1), and one from before there were
    // pictures keeps its words (deal 2), until it's finished or restarted. The bigger
    // library is deal 4; deals 1 to 3 come from the first 62 groups.
    const numbered = mode === 'challenge' || mode === 'zen';
    const build = (deal) => {
      state.deal = deal;
      if (deal >= 4) state.L = K.buildLevel(LIBRARY, spec, seed, undefined, numbered ? K.libraryLevel(LIBRARY, window, state.level) : K.libraryPicks(LIBRARY, window, spec.cats, seed));
      else state.L = K.buildLevel(BANK, spec, seed, undefined, numbered && deal >= 2 ? K.levelPicks(BANK.length, state.level) : null);
      if (deal >= 3) K.addPictures(state.L, deal >= 4 ? window.KINDRED_PICTURE_LIBRARY : window.KINDRED_PICTURES, K.picturePlan(numbered ? 'level' : mode, mode === 'daily' ? state.day : state.level, state.tier), seed);
    };
    if (saved && mode !== 'daily' && saved.level !== state.level) saved = null;
    build(!saved ? K.DEAL : [2, 3, 4].includes(saved.deal) ? saved.deal : numbered ? 1 : 2);
    const fits = saved && (mode !== 'daily' || saved.day === state.day) && S.validBoard(state.L, saved.s);
    if (!fits) { saved = null; if (state.deal !== K.DEAL) build(K.DEAL); }
    const extra = bank();
    const count = (v, d) => (Number.isInteger(v) && v >= 0 ? v : d);
    state.s = saved ? saved.s : K.clone(state.L.state);
    state.history = saved && Array.isArray(saved.history) ? saved.history.filter((h) => h && S.validBoard(state.L, h.s)) : [];
    state.undoLeft = count(saved && saved.undoLeft, UNDOS + extra.undos);
    state.peekLeft = count(saved && saved.peekLeft, PEEKS + extra.peeks);
    state.slotLeft = Math.min(EXTRA_SLOTS, count(saved && saved.slotLeft, EXTRA_SLOTS));
    state.moves = count(saved && saved.moves, 0);
    state.misses = count(saved && saved.misses, 0);
    state.hinted = !!saved && saved.hinted === true;
    state.undosUsed = count(saved && saved.undosUsed, 0);
    if (state.drag) endDrag();
    Object.assign(state, { sel: null, complete: false, peeking: false, fresh: !saved, sealing: {}, revealSlot: -1, hint: null });
    $('peekLine').hidden = true;
    if (!saved) store.remove(saveKey());
    render();
    setHint(defaultHint());
  }

  function saveNow() {
    if (state.complete || !state.s || !inProgress()) return;
    store.set(saveKey(), {
      level: state.level, day: state.day, deal: state.deal, s: state.s, history: state.history.slice(isZen() ? -120 : -30),
      undoLeft: state.undoLeft, peekLeft: state.peekLeft, slotLeft: state.slotLeft,
      moves: state.moves, misses: state.misses, undosUsed: state.undosUsed, hinted: state.hinted,
    });
  }

  function switchMode(mode) {
    if (state.complete || mode === state.mode) return;
    saveNow();
    state.mode = mode;
    store.set('mode', mode);
    loadGame(true);
    refreshMain();
  }
  function setTier(tier) {
    if (state.complete || tier === state.tier) return;
    saveNow();
    state.tier = tier;
    store.set('practice.difficulty', tier);
    loadGame(true);
    refreshMain();
  }

  // ---------- Moves ----------
  function snapshot() {
    state.history.push({ s: K.clone(state.s), moves: state.moves });
    if (state.history.length > KEEP_MOVES) state.history.shift();
  }

  function onStock() {
    const s = state.s;
    if (!s.stock.length && !s.waste.length) return;
    state.sel = null;
    snapshot();
    const before = capture();
    const what = K.draw(s);
    sfx(what === 'recycle' ? 'recycle' : 'draw');
    buzz('clear');
    render(before);
    afterMove();
  }

  function selectFrom(src) {
    const ids = K.sourceIds(state.L, state.s, src);
    if (!ids.length) { clearSel(); return; }
    state.sel = { src, ids };
    sfx('tap');
    render();
    const one = card(ids[0]);
    setHint(ids.length > 1 ? `${ids.length} ${one.picture ? 'PICTURES' : 'WORDS'} OF ONE KIND · TAP WHERE THEY GO` : one.picture ? `${one.text} · TAP WHERE IT BELONGS` : 'NOW TAP WHERE IT BELONGS');
  }
  function clearSel() {
    if (!state.sel) return;
    state.sel = null;
    render();
    setHint(defaultHint());
  }
  const sameSrc = (a, b) => a.t === b.t && (a.t !== 'col' || a.i === b.i);

  function onWaste() {
    if (state.sel && sameSrc(state.sel.src, { t: 'waste' })) return autoSend();
    selectFrom({ t: 'waste' });
  }

  const COVERED = 'MOVE THE CATEGORY CARD TO A SLOT FIRST';
  // Why a column won't take these cards.
  function refuseCol(ids, err) {
    const cat = card(ids[0]).kind === 'cat';
    setHint(err === 'on-category' && !cat ? COVERED : err === 'mystery' ? 'A MYSTERY CARD NEEDS AN EMPTY SLOT OR COLUMN' : cat ? 'A CATEGORY CARD GOES ON A SLOT OR ON ITS OWN KIND' : 'A CARD ONLY STACKS ON ITS OWN KIND', true);
  }
  function onCol(i, tappedId) {
    const sel = state.sel;
    if (sel) {
      if (sameSrc(sel.src, { t: 'col', i })) return autoSend();
      const err = K.placeError(state.L, state.s, sel.ids, { t: 'col', i });
      if (!err) return doMove(sel.src, sel.ids, { t: 'col', i });
      const onto = state.s.cols[i].length ? card(state.s.cols[i].at(-1)) : null;
      if (err === 'on-category' && card(sel.ids[0]).kind === 'word' && card(sel.ids[0]).cat === onto.cat && !state.L.cats[onto.cat].mystery) {
        shake(sel.ids.map(cardEl));
        state.sel = null; render();
        setHint(COVERED, true);
        return;
      }
    }
    const col = state.s.cols[i];
    if (!col.length) return;
    if (tappedId != null && col.indexOf(tappedId) < state.s.down[i]) return; // face-down
    const top = K.topRun(state.L, state.s, i);
    if (sel && tappedId != null && !top.includes(tappedId)) {
      shake(sel.ids.map(cardEl));
      setHint('A CARD ONLY STACKS ON ITS OWN KIND', true);
      state.sel = null; render();
      return;
    }
    selectFrom({ t: 'col', i });
  }

  // A word that doesn't belong. Zen doesn't count it.
  function miss(text) {
    if (!isZen()) state.misses++;
    sfx('wrong'); buzz('blocked');
    setHint(text, true);
    saveNow();
  }

  function onSlot(i) {
    const sel = state.sel;
    if (!sel) {
      const slot = state.s.slots[i];
      setHint(slot && slot.cat === -1 ? 'PUT A CATEGORY CARD HERE TO OPEN A PILE' : 'PICK A CARD FIRST · THEN TAP ITS PILE', false);
      return;
    }
    const err = K.placeError(state.L, state.s, sel.ids, { t: 'slot', i });
    if (!err) return doMove(sel.src, sel.ids, { t: 'slot', i });
    refuse(sel.ids, err);
    const { ids } = sel;
    state.sel = null;
    render();
    shake([slotEl(i), ...ids.map(cardEl)]);
  }
  // Why a slot won't take these cards. Only a word on another kind's pile is a wrong guess.
  function refuse(ids, err) {
    if (err === 'wrong-kind') miss(ids.length > 1 ? "THOSE AREN'T THIS KIND" : 'NOT THIS KIND · TRY ANOTHER PILE');
    else setHint(err === 'needs-category' ? 'AN EMPTY SLOT NEEDS A CATEGORY CARD' : 'THIS PILE IS ALREADY OPEN', true);
  }

  // Tap a picked card again: send it home if its pile is open, or put it back down.
  // Putting one back is never a wrong guess: nothing was dropped on a pile.
  function autoSend() {
    const { src, ids } = state.sel;
    const c = card(ids[0]);
    const { slots } = state.s;
    const dest = slots.findIndex((x) => x.cat === (c.kind === 'cat' ? -1 : c.cat));
    if (dest >= 0) return doMove(src, ids, { t: 'slot', i: dest });
    if (c.kind === 'cat') setHint(state.slotLeft ? 'NO EMPTY SLOT · GATHER A PILE OR OPEN THE LOCKED ONE' : 'NO EMPTY SLOT · GATHER A PILE FIRST', true);
    else { sfx('tap'); setHint(ids.length > 1 ? "PUT BACK · THEIR PILE ISN'T OPEN YET" : "PUT BACK · ITS PILE ISN'T OPEN YET"); }
    state.sel = null;
    render();
    if (c.kind === 'cat') shake(ids.map(cardEl));
  }

  // `from`: where the cards were let go, when they were dragged.
  function doMove(src, ids, dest, from) {
    const { L, s } = state;
    snapshot();
    const before = capture(from);
    const toPile = dest.t === 'slot';
    // Cards headed to a pile leave the board: fly a copy of each there.
    const ghosts = toPile ? ids.map((id) => { const el = cardEl(id); return el && { node: el.cloneNode(true), rect: from ? from.get(id) : el.getBoundingClientRect() }; }).filter(Boolean) : [];
    const opening = toPile && s.slots[dest.i].cat === -1;
    const res = K.applyMove(L, s, src, ids, dest);
    state.moves++;
    Object.assign(state, { sel: null, revealSlot: -1, hint: null });
    if (res.gathered >= 0) {
      const until = performance.now() + SEAL_MS;
      state.sealing[dest.i] = { cat: res.gathered, until };
      setTimeout(() => { const seal = state.sealing[dest.i]; if (seal && seal.until === until) { delete state.sealing[dest.i]; renderSlots(); } }, SEAL_MS + 30);
      if (!K.isWon(s)) { sfx('seal'); buzz('complete'); }
      setHint(`${L.cats[res.gathered].mystery ? 'THE MYSTERY · ' : ''}${L.cats[res.gathered].name} · GATHERED`);
    } else if (toPile) {
      const slot = s.slots[dest.i], cat = L.cats[slot.cat], n = slot.words.length;
      buzz('clear');
      if (opening) {
        sfx('open');
        setHint(cat.mystery ? 'A MYSTERY PILE · ITS NAME SHOWS AT THREE CARDS' : `${cat.name} IS OPEN`);
      } else if (cat.mystery && n >= K.MYSTERY_AT && n - ids.length < K.MYSTERY_AT) {
        state.revealSlot = dest.i;
        sfx('reveal');
        setHint(`THE MYSTERY IS ${cat.name}`);
      } else { sfx('place', ids.length); setHint(defaultHint()); }
    } else {
      sfx('place', ids.length); buzz('clear');
      setHint(card(ids[0]).kind === 'cat' && s.cols[dest.i].length > 1 ? 'RESTING HERE · MOVE IT TO A SLOT TO OPEN ITS PILE' : defaultHint());
    }
    if (res.flipped >= 0) setTimeout(() => sfx('flip'), 120);
    render(before);
    if (toPile) flyGhosts(ghosts, dest.i, res.gathered, opening);
    advanceGuide(opening ? 'open' : toPile ? 'place' : 'move');
    afterMove();
  }

  function afterMove() {
    if (K.isWon(state.s)) { win(); return; }
    saveNow();
    updateHud();
    refreshGuide();
    if (!K.usefulMoves(state.L, state.s, true).length) {
      const noSlot = state.s.slots.every((x) => x.cat !== -1);
      setHint(noSlot && state.slotLeft ? 'NO MOVES LEFT · TRY UNDO OR ADD A SLOT' : 'NO MOVES LEFT · TRY UNDO OR RESTART', true);
    }
  }

  const canPlay = () => !state.paused && !state.complete && !!state.s && !state.drag;
  const undosLeft = () => (isZen() ? Infinity : state.undoLeft);
  const peeksLeft = () => (isZen() ? Infinity : state.peekLeft);

  function undo() {
    endPeek();
    if (!canPlay() || !state.history.length) return;
    if (undosLeft() <= 0) { setHint('NO UNDOS LEFT', true); return; }
    const before = capture();
    const h = state.history.pop();
    const open = state.s.slots.length;
    state.s = h.s;
    while (state.s.slots.length < open) state.s.slots.push({ cat: -1, words: [] }); // extra slots stay
    state.moves = h.moves;
    if (!isZen()) { state.undoLeft--; state.undosUsed++; }
    Object.assign(state, { sel: null, sealing: {}, revealSlot: -1, hint: null });
    sfx('undo'); buzz('undo');
    render(before);
    setHint(defaultHint());
    saveNow(); refreshGuide();
  }

  // Shows the hidden cards until the player is done reading: a tap anywhere, Esc or Peek again closes it.
  function peek() {
    if (state.peeking) { endPeek(); return; }
    if (!canPlay() || peeksLeft() <= 0) return;
    if (!isZen()) state.peekLeft--;
    state.peeking = true;
    state.sel = null;
    sfx('peek'); buzz('hint');
    const next = state.s.stock.slice().reverse().map((id) => (card(id).kind === 'cat' && state.L.cats[card(id).cat].mystery ? '? ? ?' : F.sentence(card(id).text)));
    $('peekLine').textContent = next.length ? 'Next in deck\u00a0· ' + next.map((t) => t.replace(/ /g, '\u00a0')).join('\u00a0· ') : 'The deck is empty';
    $('peekLine').hidden = false;
    render(capture());
    setHint('TAP ANYWHERE TO CLOSE');
    saveNow();
  }
  function endPeek() {
    if (!state.peeking) return;
    state.peeking = false;
    $('peekLine').hidden = true;
    render(capture());
    setHint(defaultHint());
  }

  function addSlot() {
    if (!canPlay() || state.slotLeft <= 0) return;
    state.slotLeft--;
    state.s.slots.push({ cat: -1, words: [] });
    sfx('open'); buzz('clear');
    render();
    setHint('ONE MORE SLOT FOR THIS LEVEL');
    saveNow();
  }

  // ---------- Hints ----------
  // While it rests the button says so. `disabled` would drop the keyboard focus.
  function restHint(on) {
    $('hintBtn').classList.toggle('cooling', on);
    $('hintBtn').setAttribute('aria-disabled', String(on));
  }
  function showHint() {
    endPeek();
    if (!canPlay() || performance.now() < state.hintRest) return;
    state.hintRest = performance.now() + HINT_REST_MS;
    restHint(true);
    setTimeout(() => restHint(false), HINT_REST_MS);
    // The usual way first; failing that, with category cards resting on their own kind.
    let res = K.solve(state.L, state.s, SOLVER_LIMIT);
    if (!res.ok) res = K.solve(state.L, state.s, SOLVER_LIMIT, true);
    let m = res.ok ? res.moves[0] : null;
    if (!res.ok && res.proved) {
      setHint(state.slotLeft ? 'NO WAY THROUGH FROM HERE · TRY UNDO OR A NEW SLOT' : 'NO WAY THROUGH FROM HERE · TRY UNDO OR RESTART', true);
      return;
    }
    if (!m) {
      const all = K.usefulMoves(state.L, state.s, true);
      m = all.find((x) => x.safe) || all[0];
    }
    if (!m) { setHint('NO MOVES LEFT · TRY UNDO OR RESTART', true); return; }
    sfx('hint'); buzz('hint');
    state.hinted = true;
    saveNow();
    if (m.pool) {
      state.hint = { stock: true, ids: [] };
      setHint('TURN THE DECK · WHAT YOU NEED IS IN THERE');
    } else {
      state.hint = { ids: m.ids, slot: m.dest.t === 'slot' ? m.dest.i : -1, col: m.dest.t === 'col' ? m.dest.i : -1 };
      setHint(m.dest.t === 'col' ? (card(m.ids[0]).kind === 'cat' && state.s.cols[m.dest.i].length ? 'REST THIS ON ITS OWN KIND FOR NOW' : 'MOVE THESE TO UNCOVER A CARD') : card(m.ids[0]).kind === 'cat' ? 'OPEN A PILE WITH THIS CATEGORY' : 'THIS ONE BELONGS HERE');
    }
    state.sel = null;
    render();
    const h = state.hint;
    setTimeout(() => { if (state.hint === h) { state.hint = null; render(); } }, HINT_MS);
  }

  // ---------- Guided intro ----------
  // Three short steps on a real deal. Each step lights up one good move.
  function startGuide() {
    if (!canPlay()) return;
    state.guide = state.s.slots.some((x) => x.cat !== -1) ? 2 : 1;
    refreshGuide();
  }
  function refreshGuide() {
    const g = state.guide;
    if (!g) return;
    const move = guideMove();
    const open = state.s.slots.find((x) => x.cat !== -1);
    const pile = open ? (state.L.cats[open.cat].mystery && open.words.length < K.MYSTERY_AT ? 'its mystery pile' : titleCase(state.L.cats[open.cat].name)) : 'its pile';
    const [title, text] = [
      ['1 · Open a pile', move.ids.length ? 'Drag the glowing card with the colored border to an empty slot.' : 'Tap the deck to turn cards over until you find one with a colored border. That opens a pile.'],
      ['2 · Bring a word home', move.ids.length ? 'This word belongs to an open pile. Drag it there. You can also tap it, then tap the pile.' : `Tap the deck and look for a word that belongs to ${pile}.`],
      ['3 · Uncover the rest', 'Moving a word turns over the card beneath it. Words of one kind can also stack in a column. Fill a pile to gather it and free its slot.'],
    ][g - 1];
    $('guideTitle').textContent = title;
    $('guideText').textContent = text;
    $('guideSkip').textContent = g === 3 ? 'Got it' : 'Skip';
    $('guide').hidden = false;
    renderGlow();
  }
  // The move the current step points at.
  function guideMove() {
    const moves = K.usefulMoves(state.L, state.s).filter((m) => m.dest.t === 'slot' && !m.pool);
    const m = state.guide === 1 ? moves.find((x) => card(x.ids[0]).kind === 'cat') : state.guide === 2 ? moves.find((x) => x.safe) : null;
    if (m) return { ids: m.ids, slot: m.dest.i, col: -1 };
    return { ids: [], slot: -1, col: -1, stock: state.guide < 3 };
  }
  function advanceGuide(did) {
    if (state.guide === 1 && did === 'open') state.guide = 2;
    else if (state.guide === 2 && did === 'place') state.guide = 3;
    else if (state.guide === 3 && did !== 'open') finishGuide();
  }
  function hideGuide() { state.guide = 0; $('guide').hidden = true; }
  function finishGuide() { hideGuide(); store.set('guideSeen', true); if (state.s) renderGlow(); }

  // ---------- Header and messages ----------
  const hintEl = $('hint');
  let hintTimer = 0;
  // Messages read as ordinary writing, not capitals.
  const SPELLED = Object.entries(window.KINDRED_SPELLING).map(([w, right]) => [new RegExp(`(^|[^a-z])${w}(?![a-z])`, 'gi'), right]);
  const sentence = (text) => SPELLED.reduce((t, [find, right]) => t.replace(find, (_, before) => before + right),
    text.toLowerCase().replace(/(^|· )([a-z])/g, (_, before, letter) => before + letter.toUpperCase()));
  function setHint(text, flash) {
    hintEl.textContent = sentence(text);
    hintEl.classList.toggle('flash', !!flash);
    clearTimeout(hintTimer);
    if (flash) hintTimer = setTimeout(() => hintEl.classList.remove('flash'), 1600);
  }
  function defaultHint() {
    if (state.mode === 'challenge' && state.level === 1 && state.s.placed === 0) return 'DRAG A CATEGORY CARD TO AN EMPTY SLOT';
    return 'DRAG OR TAP A CARD TO ITS PLACE';
  }
  function levelLabel() {
    if (state.mode === 'daily') return `DAILY DECK · ${prettyDay(state.day).toUpperCase()}`;
    if (state.mode === 'practice') return `${state.tier.toUpperCase()} · DEAL ${state.level}`;
    return `${isZen() ? 'ZEN' : 'LEVEL'} ${state.level}`;
  }
  const percent = () => Math.round((state.s.placed / state.L.cards.length) * 100);

  // A tool's badge: what's left, with banked extras shown as "2+1".
  function toolCount(id, name, left, base) {
    const extra = left === Infinity ? 0 : Math.max(0, left - base);
    const b = $(id + 'Count');
    b.textContent = left === Infinity ? '∞' : extra ? `${base}+${extra}` : left;
    b.classList.toggle('extra', extra > 0);
    $(id + 'Btn').setAttribute('aria-label', `${name} (${left === Infinity ? 'unlimited' : `${left} left${extra ? `, including ${extra} extra` : ''}`})`);
  }
  function updateHud() {
    const { s, L } = state;
    $('sub').textContent = sentence(levelLabel());
    const pct = percent();
    $('barFill').style.width = pct + '%';
    $('bar').setAttribute('aria-valuenow', pct);
    $('pct').textContent = pct + '%';
    const done = s.done.filter(Boolean).length;
    $('infoTop').textContent = done === L.cats.length ? 'All gathered' : `${done} of ${L.cats.length} gathered`;
    // One small card per category; it fills with its color once gathered.
    const order = s.done.map((d, i) => [d, i]).sort((a, b) => b[0] - a[0]);
    $('kin').innerHTML = order.map(([d, i]) => (d ? `<i class="on" style="${bandVars(i)}"></i>` : '<i></i>')).join('');
    const hiddenLeft = L.cats.filter((c, i) => c.mystery && !s.done[i]).length;
    $('infoLine').textContent = settings.showMoves ? (isZen() ? plural(state.moves, 'move') : `${plural(state.moves, 'move')} · par ${L.par}`)
      : hiddenLeft > 1 ? `${hiddenLeft} are mysteries` : hiddenLeft ? 'One is a mystery' : 'Take your time';
    toolCount('undo', 'Undo the last move', undosLeft(), UNDOS);
    toolCount('peek', 'Peek at the hidden cards', peeksLeft(), PEEKS);
    toolCount('slot', 'Open one more category slot', state.slotLeft, EXTRA_SLOTS);
    $('undoBtn').disabled = state.complete || undosLeft() <= 0 || !state.history.length;
    $('peekBtn').disabled = state.complete || (peeksLeft() <= 0 && !state.peeking);
    $('slotBtn').disabled = state.complete || !state.slotLeft;
    $('hintBtn').disabled = state.complete;
  }

  // ---------- Drawing ----------
  const stage = $('stage');
  let dims = null;
  function layout() {
    const { s, L } = state;
    dims = F.boardSize({ w: stage.clientWidth, h: stage.clientHeight, cols: s.cols.length, slots: s.slots.length + state.slotLeft, down: Math.max(...L.state.down), large: isLarge() });
    const px = { cw: dims.cw, ch: dims.ch, cg: dims.cg, sw: dims.sw, sh: dims.sh, sg: dims.sg, gap: dims.gap, air: dims.air || 0, gridW: dims.gridW };
    if (dims.wide) px.sideW = dims.sideW;
    for (const [k, v] of Object.entries(px)) stage.style.setProperty('--' + k, v.toFixed(2) + 'px');
    stage.classList.toggle('small', dims.cw < 84);
    stage.classList.toggle('tiny', dims.cw < 50);
    stage.classList.toggle('wide', !!dims.wide); // deck and slots beside the columns, not above them
  }

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const isHidden = (ci) => state.L.cats[ci].mystery && !state.s.slots.some((x) => x.cat === ci && x.words.length >= K.MYSTERY_AT) && !state.s.done[ci];
  function bandVars(ci, hidden) {
    const b = hidden ? T.mysteryBand(settings.look, isDark()) : T.band(settings.look, isDark(), settings.contrast, state.L.cats[ci].tone);
    return `--c:${b.bg};--ci:${b.ink};--cl:${b.line};--cg:${b.glow || 'transparent'}`;
  }
  const label = (fit, cls) => `<span class="${cls}" style="font-size:${fit.size.toFixed(1)}px;letter-spacing:${fit.space}em">${fit.lines.map(esc).join('<br>')}</span>`;
  // open: the card is uncovered, so there's room for a long word on two bigger lines.
  const wordFit = (text, open) => F.fitWord(F.sentence(text), dims.cw - 12, dims.label, open ? F.OPEN_LINE : leastOneLine());
  const leastOneLine = () => (isLarge() ? F.MIN_LABEL + 1 : F.ONE_LINE);
  const picture = (id, cls) => `<span class="${cls} pic"><svg viewBox="0 0 32 32" aria-hidden="true"><use href="#pic-${id}"/></svg></span>`;
  const face = (c, fit) => (c.picture ? picture(c.picture, 'w') : label(fit(), 'w'));
  // The lettering on a covered card, sized for the strip that sticks out. Only Peek shows a covered category.
  const stripFit = (c) => (c.kind === 'word' ? wordFit(c.text) : F.fitName(state.L.cats[c.cat].mystery ? '? ? ?' : F.sentence(c.text), dims.cw - 6, 42, F.MIN_LABEL + 1));

  // strip: how much of a covered card shows. y: its place in the column.
  function cardHtml(id, { down, top, y = 0, strip, style = '' }) {
    const c = card(id);
    const at = `top:${y.toFixed(1)}px;${strip ? `--strip:${strip.toFixed(1)}px;` : ''}${style}`;
    if (down && !state.peeking) return `<div class="kcard down" data-id="${id}" style="${at}" role="img" aria-label="Face-down card"></div>`;
    const picked = state.sel && state.sel.ids.includes(id);
    const cls = ['kcard', c.kind, top && 'is-top', picked && 'sel', state.drag && state.drag.ids.includes(id) && 'away', down && 'peeking'].filter(Boolean).join(' ');
    const tag = down ? 'div' : 'button', aria = picked ? ', picked up' : '';
    if (c.kind === 'cat') {
      const hidden = state.L.cats[c.cat].mystery, name = hidden ? '? ? ?' : F.sentence(c.text), n = state.L.need[c.cat];
      const fit = strip ? stripFit(c) : F.fitName(name, dims.cw - 14, dims.ch * 0.6, dims.label, F.OPEN_LINE);
      return `<${tag} class="${cls}${hidden ? ' mystery' : ''}" data-id="${id}" style="${at}${bandVars(c.cat, hidden)}" aria-label="Category card: ${esc(hidden ? 'mystery' : name)}, ${n} ${state.L.cats[c.cat].pictures && !hidden ? 'pictures' : 'words'}${aria}"><span class="corner">0/${n}</span><i class="mark"></i><span class="band">${label(fit, 'name')}</span></${tag}>`;
    }
    return `<${tag} class="${cls}" data-id="${id}" style="${at}" aria-label="${esc(F.sentence(c.text))}${c.picture ? ', picture' : ''}${aria}">${face(c, () => wordFit(c.text, top))}<i class="mark"></i></${tag}>`;
  }

  function renderDeck() {
    const { stock: deck, waste: w } = state.s;
    const el = $('stock');
    el.classList.toggle('empty', !deck.length);
    el.classList.toggle('spent', !deck.length && !w.length);
    // The deck is as thick as the cards left in it.
    const layers = Math.min(6, Math.ceil(deck.length / 3));
    el.style.setProperty('--thick', Array.from({ length: layers }, (_, i) => `0 ${(i + 1) * 1.5}px 0 ${i % 2 ? 'var(--face-line)' : 'var(--edge)'}`).concat(`0 ${layers * 1.5 + 7}px 16px var(--shade)`).join(','));
    $('stockCount').textContent = deck.length;
    $('stockCount').hidden = !deck.length;
    el.setAttribute('aria-label', deck.length ? `Deck, ${plural(deck.length, 'card')}. Turn one over.` : w.length ? 'Turn the deck back over' : 'The deck is empty');
    // The turned-over pile: its top card, with the one under it peeking out.
    $('waste').innerHTML = (w.length > 1 ? cardHtml(w[w.length - 2], { top: true, style: 'width:var(--cw);' }) : '')
      + (w.length ? cardHtml(w[w.length - 1], { top: true, style: `width:var(--cw);left:${dims.wide && w.length < 2 ? 0 : 10}px;` }) : '');
    const under = $('waste').children.length > 1 && $('waste').firstElementChild;
    if (under) { under.classList.add('under'); under.tabIndex = -1; under.setAttribute('aria-hidden', 'true'); }
  }

  function renderSlots() {
    const { s, L } = state, sel = state.sel || state.drag, now = performance.now();
    const { sw, sh } = dims;
    // The extra slot: a locked place on the table, until it's opened. Sideways phones use the Slot button.
    const locked = state.slotLeft && !dims.wide ? `<button class="slot locked" id="lockedSlot" aria-label="Open one more category slot"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.500"/></svg><b class="plus" aria-hidden="true">+</b></button>` : '';
    $('slots').innerHTML = locked + s.slots.map((slot, i) => {
      const seal = state.sealing[i];
      if (seal && now < seal.until) {
        const name = F.sentence(L.cats[seal.cat].name);
        return `<button class="slot sealed" data-slot="${i}" style="${bandVars(seal.cat)}" aria-label="${esc(name)} gathered"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>${label(F.fitName(name, sw - 12, sh * 0.6, dims.label), 'name')}</button>`;
      }
      if (slot.cat === -1) {
        const takes = sel && card(sel.ids[0]).kind === 'cat';
        return `<button class="slot empty${takes ? ' target' : ''}" data-slot="${i}" aria-label="Empty slot. Put a category card here."><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" aria-hidden="true"><rect x="5" y="3.500" width="14" height="17" rx="2"/><path d="M12 9v6M9 12h6"/></svg>${sw >= 78 ? '<p>CATEGORY</p>' : ''}</button>`;
      }
      const name = F.sentence(L.cats[slot.cat].name), hidden = isHidden(slot.cat);
      const n = slot.words.length, need = L.need[slot.cat];
      const lastCard = n ? card(slot.words[n - 1]) : null, last = n ? F.sentence(lastCard.text) : '';
      const cls = ['slot', 'open', !n && 'fresh', hidden && 'mystery', state.revealSlot === i && 'reveal', sel && card(sel.ids[0]).kind === 'word' && 'ready'].filter(Boolean).join(' ');
      const foot = `<span class="pips" aria-hidden="true">${Array.from({ length: need }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`;
      return `<button class="${cls}" data-slot="${i}" style="${bandVars(slot.cat, hidden)};--depth:${Math.min(3, n)}" aria-label="${esc(hidden ? 'Mystery pile' : name)}, ${n} of ${need}${last ? ', last word ' + esc(last) : ''}">`
        + `<span class="corner">${n}/${need}</span><i class="mark"></i><span class="band">${label(F.fitName(hidden ? '? ? ?' : name, sw - 12, sh * (n ? 0.4 : 0.6), n ? Math.min(dims.label, dims.cw * 0.22) : dims.label), 'name')}</span><span class="last">${last ? face(lastCard, () => F.fitLine(last, sw - 12, dims.label, sh * 0.27)) : ''}</span>${foot}</button>`;
    }).join('');
  }

  function renderCols() {
    const { s } = state, sel = state.sel || state.drag;
    $('cols').innerHTML = s.cols.map((col, i) => {
      const d = s.down[i];
      // How much of each covered card shows: enough for its word.
      const want = [], least = [];
      col.slice(0, -1).forEach((id, k) => {
        const c = card(id), hidden = k < d && !state.peeking;
        const fit = hidden || c.picture ? null : stripFit(c);
        const text = fit ? fit.lines.length * fit.size * 1.04 : hidden ? 0 : Math.max(20, dims.cw * 0.36);
        want.push(hidden ? dims.dOff : Math.max(k < d ? 0 : dims.uOff, text + 7));
        least.push(hidden ? 5 : text + 2);
      });
      const strips = F.squeeze(want, least, d, dims.colH - dims.ch);
      let y = 0, h = '';
      col.forEach((id, k) => {
        h += cardHtml(id, { y, down: k < d, top: k === col.length - 1, strip: strips[k] });
        y += strips[k] || 0;
      });
      const target = !col.length && sel && !(sel.src.t === 'col' && sel.src.i === i);
      return `<div class="col${target ? ' target' : ''}" data-col="${i}">${col.length ? '' : '<button class="col-empty" aria-label="Empty column"></button>'}${h}</div>`;
    }).join('');
  }

  // Light up the current hint, or the card the guide points at.
  function renderGlow() {
    const h = state.hint || (state.guide ? guideMove() : null);
    stage.querySelectorAll('.hinted').forEach((el) => el.classList.remove('hinted'));
    if (!h || state.sel && !state.hint && !state.guide) return;
    h.ids.forEach((id) => { const el = cardEl(id); if (el && !el.classList.contains('sel')) el.classList.add('hinted'); });
    if (h.slot >= 0 && slotEl(h.slot)) slotEl(h.slot).classList.add('hinted');
    if (h.col >= 0) { const c = stage.querySelector(`[data-col="${h.col}"]`); (c.querySelector('.is-top') || c.querySelector('.col-empty')).classList.add('hinted'); }
    if (h.stock) $('stock').classList.add('hinted');
  }

  function render(before) {
    if (!state.s) return;
    // Drawing replaces the cards, so put keyboard focus back where it was.
    const held = stage.contains(document.activeElement) ? document.activeElement : null;
    const spot = held && { id: held.dataset.id, slot: held.dataset.slot, col: held.closest('.col') && held.closest('.col').dataset.col, waste: !!held.closest('#waste') };
    layout();
    renderDeck();
    renderSlots();
    renderCols();
    renderGlow();
    updateHud();
    if (spot && !held.isConnected) {
      const back = (spot.id && cardEl(spot.id)) || (spot.slot && slotEl(spot.slot)) || (spot.col && stage.querySelector(`[data-col="${spot.col}"] .is-top, [data-col="${spot.col}"] .col-empty`)) || (spot.waste && $('waste').lastElementChild) || $('stock');
      back.focus({ preventScroll: true });
    }
    if (state.drag) showOver();
    if (before) animateFrom(before);
  }

  // ---------- Movement ----------
  const EASE = 'cubic-bezier(0.3, 0.7, 0.2, 1)';
  const cardEl = (id) => stage.querySelector(`[data-id="${id}"]`);
  const slotEl = (i) => stage.querySelector(`[data-slot="${i}"]`);
  const move = (el, frames, opts) => (reduceMotion.matches || !el ? null : el.animate(frames, opts));

  // Where every card is now, so the next render can slide them from there.
  function capture(from) {
    const m = new Map();
    stage.querySelectorAll('[data-id]').forEach((el) => m.set(el.dataset.id, { rect: el.getBoundingClientRect(), down: el.classList.contains('down') }));
    m.set('stock', { rect: $('stock').getBoundingClientRect(), down: true });
    if (from) from.forEach((rect, id) => m.set(String(id), { rect, down: false }));
    return m;
  }
  // Turn a card face up as it travels from dx, dy: its back shows for the first half.
  function flip(el, dx, dy, lift, opts) {
    const p = (k) => `translate(${(dx * k).toFixed(1)}px, ${(dy * k - (k === 0.5 ? lift : 0)).toFixed(1)}px) perspective(640px)`;
    const a = move(el, [
      { transform: `${p(1)} rotateY(0deg)`, zIndex: 40, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: `${p(0.5)} rotateY(88deg) scale(1.04)`, zIndex: 40, offset: 0.48 },
      { transform: `${p(0.5)} rotateY(-88deg) scale(1.04)`, zIndex: 40, offset: 0.481, easing: 'cubic-bezier(0.1, 0.5, 0.3, 1)' },
      { transform: 'translate(0px, 0px) perspective(640px) rotateY(0deg)', zIndex: 40 },
    ], { fill: 'backwards', ...opts });
    if (!a) return;
    const cover = document.createElement('i');
    cover.className = 'cover';
    el.append(cover);
    cover.animate([{ opacity: 1 }, { opacity: 1, offset: 0.48 }, { opacity: 0, offset: 0.481 }, { opacity: 0 }], { fill: 'both', ...opts });
    a.onfinish = a.oncancel = () => cover.remove();
  }
  function animateFrom(before) {
    if (reduceMotion.matches) return;
    stage.querySelectorAll('[data-id]').forEach((el) => {
      const r = el.getBoundingClientRect(), was = before.get(el.dataset.id);
      if (was) {
        const dx = was.rect.left - r.left, dy = was.rect.top - r.top;
        if (was.down && !el.classList.contains('down') && !el.classList.contains('peeking')) flip(el, dx, dy, 10, { duration: 420, delay: 90 });
        else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          const far = Math.min(1, Math.hypot(dx, dy) / 260);
          move(el, [{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 40 }, { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 12 * far}px) rotate(${(-dx * 0.012).toFixed(2)}deg)`, zIndex: 40, offset: 0.5 }, { transform: 'none', zIndex: 40 }], { duration: 300 + 80 * far, easing: EASE });
        }
      } else if (el.closest('#waste') && !el.classList.contains('under')) {
        const st = before.get('stock').rect;
        flip(el, st.left - r.left, st.top - r.top, 14, { duration: 380 });
      } else move(el, [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
    });
  }
  // Words arc over to their pile and settle on it.
  function flyGhosts(ghosts, i, gathered, opening) {
    const target = slotEl(i);
    if (!target || reduceMotion.matches) return;
    const t = target.getBoundingClientRect(), box = stage.getBoundingClientRect();
    const time = 400 + (ghosts.length - 1) * 55;
    ghosts.forEach(({ node: n, rect }, k) => {
      n.classList.remove('sel', 'hinted', 'away');
      n.classList.add('flyer', 'is-top');
      n.removeAttribute('data-id');
      n.inert = true;
      Object.assign(n.style, { left: rect.left - box.left + 'px', top: rect.top - box.top + 'px', width: rect.width + 'px', zIndex: 60 + k });
      stage.append(n);
      const dx = t.left + t.width / 2 - (rect.left + rect.width / 2);
      const dy = t.top + t.height * (opening ? 0.5 : 0.62) - (rect.top + rect.height / 2);
      const s = opening ? 0.94 : 0.62, tilt = Math.max(-7, Math.min(7, dx * 0.04));
      n.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.55 - 26}px) rotate(${tilt}deg) scale(1.05)`, opacity: 1, offset: 0.42 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 1, offset: 0.88 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0 },
      ], { duration: 400, delay: k * 55, easing: 'cubic-bezier(0.45, 0.1, 0.25, 1)', fill: 'both' }).onfinish = () => n.remove();
    });
    const landed = time * 0.8;
    if (opening || gathered >= 0) move(target, [{ opacity: opening ? 0 : 1 }, { opacity: 1 }], { duration: 120, delay: landed, fill: 'backwards' });
    move(target.querySelector('.last .w'), [{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: landed, fill: 'backwards' });
    move(target, [{ transform: 'none' }, { transform: 'scale(1.045)' }, { transform: 'none' }], { duration: 260, delay: landed, easing: 'ease-out' });
    if (gathered >= 0) {
      const at = $('card').getBoundingClientRect(), color = T.band(settings.look, isDark(), settings.contrast, state.L.cats[gathered].tone).line;
      setTimeout(() => fx.puff(t.left + t.width / 2 - at.left, t.top + t.height / 2 - at.top, color), landed);
    }
  }
  // The start of a level: cards slide out of the deck one by one and the top ones turn over.
  function dealIn() {
    if (!state.fresh) return;
    state.fresh = false;
    if (reduceMotion.matches) return;
    const st = $('stock').getBoundingClientRect();
    const rows = [];
    document.querySelectorAll('#cols .col').forEach((c, i) => c.querySelectorAll('.kcard').forEach((el, k) => rows.push([k, i, el])));
    rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, , el], n) => {
      const r = el.getBoundingClientRect(), dx = st.left - r.left, dy = st.top - r.top, opts = { duration: 430, delay: 60 + n * 34 };
      if (el.classList.contains('down')) move(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx * 0.4}px, ${dy * 0.4}px) rotate(${(-dx * 0.015).toFixed(2)}deg)`, offset: 0.5 }, { transform: 'none' }], { ...opts, easing: EASE, fill: 'backwards' });
      else flip(el, dx, dy, 8, opts);
    });
    stage.classList.add('dealing');
    setTimeout(() => stage.classList.remove('dealing'), 500 + rows.length * 34);
    sfx('deal', rows.length);
  }
  function shake(els) {
    els.filter(Boolean).forEach((el) => move(el, [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: 'ease' }));
  }

  // ---------- Input ----------
  // On iPhone the haptic tick needs the tap to land on a hidden label over the table (see shared.js),
  // so look underneath it for the card.
  function tapped(e) {
    if (!e.target.closest('label[data-haptic-tick]')) return e.target;
    return document.elementsFromPoint(e.clientX, e.clientY).find((el) => stage.contains(el) && !el.closest('label[data-haptic-tick]')) || stage;
  }

  // Dragging. A press becomes a drag once the finger has moved a little; until
  // then it is still a tap, so both ways of playing work all the time. Every
  // face-up card that could be picked up can be dragged, with the words that
  // belong to it, and follows the same rules as a tap.
  let press = null, swallowClick = false;
  const DRAG_FROM = { mouse: 5, touch: 8 }; // pixels
  function sourceAt(t) {
    if (t.closest('#waste .kcard:not(.under)')) return { t: 'waste' };
    const col = t.closest('.col'), c = t.closest('.kcard:not(.down):not(.peeking)');
    if (!col || !c) return null;
    const i = +col.dataset.col;
    return K.topRun(state.L, state.s, i).includes(+c.dataset.id) ? { t: 'col', i } : null;
  }
  stage.addEventListener('pointerdown', (e) => {
    swallowClick = false;
    if (press || state.peeking || !canPlay() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const src = sourceAt(tapped(e));
    if (src) press = { id: e.pointerId, x: e.clientX, y: e.clientY, src, mouse: e.pointerType === 'mouse' };
  });
  window.addEventListener('pointermove', (e) => {
    if (!press || press.id !== e.pointerId) return;
    if (!state.drag) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_FROM[press.mouse ? 'mouse' : 'touch']) return;
      if (!canPlay()) { press = null; return; }
      startDrag(e);
    }
    if (state.drag) moveDrag(e);
  });
  window.addEventListener('pointerup', (e) => {
    if (!press || press.id !== e.pointerId) return;
    press = null;
    if (!state.drag) return;
    moveDrag(e);
    swallowClick = true; // the browser may still call this a click
    drop();
  });
  window.addEventListener('pointercancel', (e) => { if (press && press.id === e.pointerId) cancelDrag(); });
  window.addEventListener('blur', () => cancelDrag());

  function startDrag(e) {
    const ids = K.sourceIds(state.L, state.s, press.src);
    if (!ids.length) { press = null; return; }
    Sound.wake();
    const layer = document.createElement('div');
    layer.className = 'drag-layer';
    layer.inert = true;
    const box = stage.getBoundingClientRect();
    const cards = ids.map((id) => {
      const el = cardEl(id), rect = el.getBoundingClientRect(), n = el.cloneNode(true);
      n.getAnimations().forEach((a) => a.cancel());
      n.classList.remove('sel', 'hinted');
      n.removeAttribute('data-id');
      Object.assign(n.style, { left: rect.left - box.left + 'px', top: rect.top - box.top + 'px', width: rect.width + 'px' });
      layer.append(n);
      return { id, rect };
    });
    // Tilt and grow around the point that is held.
    layer.style.transformOrigin = `${press.x - box.left}px ${press.y - box.top}px`;
    stage.append(layer);
    Object.assign(state, { sel: null, hint: null, drag: { ids, src: press.src, layer, cards, x: press.x, y: press.y, dx: 0, dy: 0, tilt: 0, last: e.clientX, over: null } });
    try { stage.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    sfx('tap');
    render();
    setHint(card(ids[0]).kind === 'cat' ? (state.L.cats[card(ids[0]).cat].mystery ? 'DROP IT ON AN EMPTY SLOT' : 'DROP IT ON A SLOT OR ON ITS OWN KIND') : ids.length > 1 ? `${ids.length} ${card(ids[0]).picture ? 'PICTURES' : 'WORDS'} OF ONE KIND` : card(ids[0]).picture ? `${card(ids[0]).text} · DROP IT WHERE IT BELONGS` : 'DROP IT WHERE IT BELONGS');
  }
  function moveDrag(e) {
    const d = state.drag;
    d.px = e.clientX; d.py = e.clientY;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y - (press && !press.mouse || d.raised ? 16 : 0); // a finger would cover the word
    if (press && !press.mouse) d.raised = true;
    if (!reduceMotion.matches) d.tilt = d.tilt * 0.8 + Math.max(-7, Math.min(7, (e.clientX - d.last) * 0.5)) * 0.2;
    d.last = e.clientX;
    d.layer.style.transform = `translate(${d.dx}px, ${d.dy}px) rotate(${d.tilt.toFixed(2)}deg) scale(1.04)`;
    const over = dropTarget(d);
    if (over && d.over && over.t === d.over.t && over.i === d.over.i || over === d.over) return;
    d.over = over;
    showOver();
  }
  // What the cards would land on: the place under the pointer, or failing that
  // the one the held card covers most. Its own column doesn't count.
  function dropTarget(d) {
    const r = d.cards[0].rect, x0 = r.left + d.dx, y0 = r.top + d.dy;
    let best = null, most = 0.22 * r.width * r.height;
    const places = [...stage.querySelectorAll('.slot[data-slot]')].map((el) => [el, { t: 'slot', i: +el.dataset.slot }])
      .concat([...stage.querySelectorAll('.col')].map((el) => [el, { t: 'col', i: +el.dataset.col }]));
    for (const [el, dest] of places) {
      if (sameSrc(d.src, dest)) continue;
      const b = el.getBoundingClientRect();
      if (d.px >= b.left && d.px <= b.right && d.py >= b.top && d.py <= b.bottom) return dest;
      const shared = Math.max(0, Math.min(b.right, x0 + r.width) - Math.max(b.left, x0)) * Math.max(0, Math.min(b.bottom, y0 + r.height) - Math.max(b.top, y0));
      if (shared > most) { most = shared; best = dest; }
    }
    return best;
  }
  function showOver() {
    stage.querySelectorAll('.over').forEach((el) => el.classList.remove('over'));
    const o = state.drag && state.drag.over;
    if (!o) return;
    const el = o.t === 'slot' ? slotEl(o.i) : stage.querySelector(`[data-col="${o.i}"] .is-top, [data-col="${o.i}"] .col-empty`);
    if (el) el.classList.add('over');
  }
  // Put the carried cards away; returns where they were.
  function endDrag() {
    const d = state.drag;
    const from = new Map(d.cards.map(({ id, rect: r }) => [id, new DOMRect(r.left + d.dx, r.top + d.dy, r.width, r.height)]));
    d.layer.remove();
    state.drag = null;
    press = null;
    return from;
  }
  function cancelDrag() {
    press = null;
    if (!state.drag) return;
    const from = endDrag();
    render(capture(from));
    setHint(defaultHint());
  }
  function drop() {
    const { src, ids, over } = state.drag;
    if (!over) { cancelDrag(); return; }
    const err = K.placeError(state.L, state.s, ids, over), from = endDrag();
    if (!err) { doMove(src, ids, over, from); return; }
    if (over.t === 'slot') refuse(ids, err);
    else refuseCol(ids, err);
    render(capture(from)); // they slide back
    if (over.t === 'slot') shake([slotEl(over.i)]);
  }

  // While peeking, a tap anywhere only closes the peek. The peek and pause buttons do that themselves.
  document.addEventListener('click', (e) => {
    if (!state.peeking || e.target.closest('#peekBtn, #pauseBtn')) return;
    e.stopPropagation();
    e.preventDefault();
    swallowClick = false;
    endPeek();
  }, true);
  stage.addEventListener('click', (e) => {
    if (swallowClick) { swallowClick = false; return; }
    if (!canPlay()) return;
    Sound.wake();
    const t = tapped(e);
    let el;
    if (t.closest('#stock')) onStock();
    else if (t.closest('#waste .kcard:not(.under)')) onWaste();
    else if (t.closest('#lockedSlot')) addSlot();
    else if ((el = t.closest('.slot'))) onSlot(+el.dataset.slot);
    else if ((el = t.closest('.col'))) { const c = t.closest('[data-id]'); onCol(+el.dataset.col, c ? +c.dataset.id : null); }
    else clearSel();
  });

  // ---------- Level cleared ----------
  const TITLES = ['Every word is home.', 'All kin, gathered.', 'A tidy table.', 'Nothing left astray.', 'Well sorted.'];
  const STAR = '<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><path d="M12 2.500l2.700 6.100 6.600.600-5 4.400 1.500 6.500L12 16.700 6.200 20.100l1.500-6.500-5-4.400 6.600-.600z"/></svg>';
  let doneTimer = 0;

  function win() {
    state.complete = true;
    hideGuide();
    if (state.mode !== 'daily') store.set('guideSeen', true);
    store.remove(saveKey());
    // Settled now, so closing the app during the celebration still lands on the next level.
    const score = { par: state.L.par, moves: state.moves, misses: state.misses, usedSlot: state.slotLeft < EXTRA_SLOTS };
    const stars = isZen() ? 0 : R.starsFor({ ...score, hinted: state.hinted });
    const helped = !isZen() && state.hinted && R.starsFor(score) === 3; // a hint is all that kept it from three stars
    let result = null, streakDays = 0;
    const keepBest = (key, at) => { const all = S.object(store.get(key, {})); store.set(key, { ...all, [at]: Math.max(all[at] || 0, stars) }); };
    if (state.mode === 'daily') {
      const days = Kit.completedDates([...completedDays(), state.day]);
      store.set('daily.v1.completed', days);
      keepBest('daily.v1.stars', state.day);
      // For the app's daily leaderboard: fewest is best, and a miss counts as a move. Not ranked with a hint.
      if (window.Cozy) window.Cozy.levelDone(0, { mode: 'daily', day: state.day, score: state.hinted ? null : state.moves + state.misses });
      streakDays = Kit.dailyStats(days).current;
    } else {
      S.keepBest(store, run(), state.level);
      store.set(run() + 'level', state.level + 1);
      if (window.Cozy) window.Cozy.levelDone(state.level, { mode: state.mode, tier: state.tier });
      if (hasRewards()) {
        keepBest(run() + 'stars', state.level);
        result = R.finish(bank(), stars, { peeks: state.peekLeft - PEEKS, undos: state.undoLeft - UNDOS });
        store.set(run() + 'rewards', result.next);
      }
    }
    const tier = R.tier(stars === 3, result ? result.next.streak : 0);
    updateHud();
    sfx('win');
    if (tier !== 'calm') sfx('sparkle');
    buzz(tier === 'calm' ? 'complete' : tier);
    const calm = reduceMotion.matches;
    setTimeout(() => {
      const c = $('card').getBoundingClientRect(), b = stage.getBoundingClientRect();
      if (state.complete) fx.celebrate(tier, c.width / 2, b.top - c.top + b.height * 0.42, getComputedStyle(document.documentElement).getPropertyValue('--celebrate').trim());
    }, calm ? 0 : 380);
    doneTimer = setTimeout(() => showDone({ stars, result, tier, streakDays, helped }), calm ? 500 : 380 + CARD_DELAY_MS);
  }

  function showDone({ stars, result, tier, streakDays, helped }) {
    const { L, mode } = state, daily = mode === 'daily';
    $('doneEyebrow').textContent = sentence(`${stars === 3 ? 'PERFECT · ' : ''}${levelLabel()}`);
    $('doneTitle').textContent = TITLES[(state.level + state.moves) % TITLES.length];
    $('doneCard').dataset.tier = tier;
    $('stars').hidden = isZen();
    $('stars').innerHTML = [0, 1, 2].map((i) => STAR.replace('<svg', `<svg class="${i < stars ? 'on' : 'off'}" style="--i:${i}"`)).join('');
    $('stars').setAttribute('aria-label', `${stars} of 3 stars`);

    const lines = [];
    const myst = L.cats.filter((c) => c.mystery).map((c) => titleCase(c.name));
    if (helped) lines.push('Solved with a little help. Without a hint, it would have been three stars.');
    if (daily) lines.push(`${streakDays > 1 ? `${streakDays} days in a row. ` : ''}The next deck arrives at ${Kit.nextDailyTime()}.`);
    else if (result) { if (!helped) lines.push(R.message(result)); }
    else lines.push('Nothing to count. On to the next one when you like.');
    if (myst.length) lines.push(`The ${myst.length > 1 ? 'mysteries were' : 'mystery was'} ${myst.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`);
    $('doneText').textContent = lines.join(' ');
    renderBadges(result);

    $('gathered').classList.toggle('many', L.cats.length > 4);
    $('gathered').innerHTML = L.cats.map((c, i) => `<div style="${bandVars(i)}"><b>${esc(F.sentence(c.name))}</b>${c.pictures ? `<p class="pics" role="img" aria-label="${esc(c.words.map(titleCase).join(', '))}">${c.pictures.map((id) => picture(id, '')).join('')}</p>` : `<p>${c.words.map((w) => esc(titleCase(w))).join(', ')}</p>`}</div>`).join('');
    $('doneStats').textContent = isZen() ? '' : [plural(state.moves, 'move', 'moves'), plural(state.misses, 'miss', 'misses'), plural(state.undosUsed, 'undo', 'undos')].join(' · ');
    $('nextBtn').textContent = daily ? 'Back to menu' : 'Next level';
    $('done').hidden = false;
    $('card').inert = true;
    $('gathered').scrollTop = 0;
    $('nextBtn').focus({ preventScroll: true });
  }
  // What was earned, and progress to the streak undo. The text says the same for screen readers.
  function renderBadges(result) {
    const row = $('doneBadges');
    row.hidden = !result || !result.perfect;
    if (row.hidden) { row.innerHTML = ''; return; }
    const { streak } = result.next, filled = result.milestone ? R.STREAK : streak % R.STREAK;
    row.innerHTML = (result.earnedPeek ? '<span class="done-chip">+1 peek</span>' : '') + (result.earnedUndo ? '<span class="done-chip chip-undo">+1 undo</span>' : '')
      + `<span class="done-pips">${[0, 1, 2].map((i) => `<i class="${i < filled ? 'on' : ''}" style="--i:${i}"></i>`).join('')}<b>${streak > 1 ? `${streak} in a row` : 'Streak'}</b></span>`;
  }
  function next() {
    Sound.wake();
    const daily = state.mode === 'daily';
    state.complete = false;
    loadGame(true);
    if (daily) { state.paused = false; openMenu(); } else if (cozyGate()) dealIn();
  }

  // ---------- Theme ----------
  function skinVars(look, dark) {
    const k = dark ? look.dark : look.light;
    return {
      '--face-a': k.face[0], '--face-b': k.face[1], '--face-line': k.line, '--edge': k.edge, '--face-ink': k.ink,
      '--slot-bg': k.slot, '--slot-line': k.slotLine, '--mat': k.mat, '--shade': k.shade, '--round': look.radius + 'px',
      '--back': A.back(look, dark), '--mark': A.mark(look, dark),
    };
  }
  function applyTheme() {
    const root = document.documentElement, dark = isDark(), { look } = settings;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.look = look.id;
    root.toggleAttribute('data-art', A.finished(look));
    root.dataset.bands = settings.contrast ? 'contrast' : 'theme';
    for (const [k, v] of Object.entries(skinVars(look, dark))) root.style.setProperty(k, v);
    const css = getComputedStyle(root);
    document.querySelector('meta[name="theme-color"]').setAttribute('content', (css.getPropertyValue('--scene-top') || css.getPropertyValue('--paper')).trim());
    $('themeBtn').classList.toggle('is-dark', dark);
    $('themeBtn').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    fx.setLook(look, dark);
    syncFx();
    refreshSettings();
    render();
    if (!menuEl.hidden && !$('menuHow').hidden) drawHow(); // light or dark changed while it was open
  }
  const syncFx = () => fx.set({ motes: settings.effects && !state.paused, particles: settings.effects, motion: !reduceMotion.matches });

  // The pictures in How to play: this theme's own cards, with signs drawn over them.
  function howHtml(kind) {
    const { look } = settings, b = T.band(look, isDark(), settings.contrast, 1), band = `--c:${b.bg};--ci:${b.ink};--cl:${b.line};--cg:${b.glow || 'transparent'}`;
    const at = (x, y) => `left:${x / 3}%;top:${y / 2.5}%`;
    const cat = (x, y) => `<i class="kcard cat" style="${at(x, y)};${band}"><span class="corner">0/4</span><i class="mark"></i><span class="band"><span class="name">Plants</span></span></i>`;
    const word = (text, x, y, cls = '') => `<i class="kcard word is-top ${cls}" style="${at(x, y)}"><span class="w">${text}</span><i class="mark"></i></i>`;
    const back = (x, y) => `<i class="kcard down" style="${at(x, y)}"></i>`;
    return kind === 'open' ? `<i class="how-slot" style="${at(166, 46)}"></i>${cat(24, 46)}`
      : kind === 'gather' ? `${cat(174, 46)}${word('Fern', 24, 46)}`
      : `${back(170, 52)}${back(174, 47)}${back(178, 42)}${word('Fern', 24, 46)}`;
  }
  function drawHow() {
    for (const el of $('menuHow').querySelectorAll('.how-cards')) {
      const kind = el.dataset.how;
      el.innerHTML = `${howHtml(kind)}<canvas width="600" height="500"></canvas>`;
      const c = HowSign.on(el.lastChild);
      if (kind === 'open') HowSign.arrow(c, 74, 196, 216, 190, -0.3);
      else if (kind === 'gather') HowSign.arrow(c, 74, 196, 224, 190, -0.3);
      else HowSign.touch(c, 226, 122);
    }
  }

  function setTheme(v) { settings.theme = v; store.set('theme', v); applyTheme(); }
  function setMuted(m) {
    Sound.muted = m;
    store.set('muted', m);
    refreshSettings();
  }

  // ---------- Settings ----------
  // Each theme's picture: this game's own cards in that theme's colors.
  function previewHtml(look) {
    const dark = isDark(), vars = Object.entries(skinVars(look, dark)).map(([k, v]) => `${k}:${v}`).join(';').replace(/"/g, '&quot;');
    const band = (t) => { const b = T.band(look, dark, settings.contrast, t); return `--c:${b.bg};--ci:${b.ink};--cl:${b.line};--cg:${b.glow || 'transparent'}`; };
    return `<span class="mini" style="${vars}"><i class="kcard down"></i><i class="kcard cat" style="${band(3)}"><span class="band"></span></i><i class="kcard cat" style="${band(1)}"><span class="band"></span></i><i class="kcard word is-top"><span class="w">FERN</span><i class="mark"></i></i></span>`;
  }
  function mark(b, on) {
    b.classList.toggle('on', on);
    b.setAttribute(b.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', String(on));
  }
  function refreshSettings() {
    const soundOff = Sound.muted;
    $('soundBtn').classList.toggle('muted', soundOff);
    $('soundBtn').setAttribute('aria-label', soundOff ? 'Turn sound on' : 'Turn sound off');
    const onOff = (v) => (v ? 'on' : 'off');
    const now = {
      segTheme: settings.theme, segText: isLarge() ? 'large' : 'standard', segBands: settings.contrast ? 'contrast' : 'theme',
      segMoves: onOff(settings.showMoves), segSound: onOff(!soundOff), segHaptics: onOff(settings.haptics && feedback.hapticsSupported), segEffects: onOff(settings.effects),
    };
    for (const [id, v] of Object.entries(now)) for (const b of buttons(id)) mark(b, b.dataset.v === v);
    for (const b of buttons('segHaptics')) b.disabled = !feedback.hapticsSupported;
    if ($('menuSettings').hidden) return; // the previews are only drawn while they can be seen
    for (const b of buttons('lookList')) {
      const on = b.dataset.id === settings.look.id;
      mark(b, on);
      b.tabIndex = on ? 0 : -1;
      b.querySelector('.look-preview').innerHTML = previewHtml(T.lookById(b.dataset.id));
    }
  }
  function setupSettings() {
    const choose = (id, fn) => buttons(id).forEach((b) => b.addEventListener('click', () => { Sound.wake(); fn(b.dataset.v); refreshSettings(); }));
    choose('segTheme', setTheme);
    choose('segText', (v) => { store.set('text', v); if (v === 'large') document.documentElement.dataset.text = 'large'; else delete document.documentElement.dataset.text; render(); });
    choose('segBands', (v) => { settings.contrast = v === 'contrast'; store.set('bands', v); applyTheme(); });
    choose('segMoves', (v) => { settings.showMoves = v === 'on'; store.set('showMoves', settings.showMoves); updateHud(); });
    choose('segSound', (v) => { setMuted(v === 'off'); sfx('hint'); });
    choose('segHaptics', (v) => { settings.haptics = v === 'on'; store.set('haptics', settings.haptics); feedback.setHaptics(settings.haptics); buzz('clear'); });
    choose('segEffects', (v) => { settings.effects = v === 'on'; store.set('effects', settings.effects); syncFx(); });
    $('hapticsNote').textContent = !feedback.hapticsSupported ? 'Haptics are not available on this device or browser.'
      : feedback.hapticsAreTicks ? 'On iPhone, haptics are one light tap as you play (iOS 18 or later). Off when Reduce Motion is active.'
      : 'Vibration is off when Reduce Motion is active.';
    for (const el of [stage, $('undoBtn'), $('peekBtn'), $('slotBtn'), $('hintBtn')]) feedback.tickOnTap(el);

    $('lookList').innerHTML = T.LOOKS.map((l) => `<button type="button" class="look-choice" role="radio" data-id="${l.id}"><span class="look-preview look-${l.id}" aria-hidden="true"></span><span class="look-label"><strong>${l.name}</strong><small>${l.description}</small></span></button>`).join('');
    const pick = (b) => { settings.look = T.lookById(b.dataset.id); store.set('look', settings.look.id); applyTheme(); };
    buttons('lookList').forEach((b, i, all) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const to = all[(i + step + all.length) % all.length];
        pick(to); to.focus();
      });
    });
    $('soundBtn').addEventListener('click', () => { Sound.wake(); setMuted(!Sound.muted); sfx('hint'); });
    $('themeBtn').addEventListener('click', () => setTheme(isDark() ? 'light' : 'dark'));
    darkDevice.addEventListener('change', () => { if (settings.theme === 'auto') applyTheme(); });
    reduceMotion.addEventListener('change', syncFx);
  }

  // ---------- Menu ----------
  const menuEl = $('menu');
  const PANES = ['menuMain', 'menuStats', 'menuHow', 'menuSettings', 'menuGames', 'menuConfirm'];
  let confirmAction = null;
  let opener = null;       // the main-menu button that opened a page, to return focus to
  let moveFocus = false;   // not at launch, so the title screen opens without a focus ring

  function showPane(id) {
    const active = document.activeElement;
    if (id !== 'menuMain' && $('menuMain').contains(active)) opener = active;
    for (const p of PANES) $(p).hidden = p !== id;
    const pane = $(id);
    pane.scrollTop = 0;
    const back = id === 'menuMain' && opener && opener.offsetParent ? opener : null;
    if (id === 'menuMain') opener = null;
    const target = back || pane.querySelector('[tabindex="-1"]') || pane.querySelector('.menu-btn.primary') || pane.querySelector('button, a');
    if (moveFocus && target) target.focus({ preventScroll: true });
  }
  function openMenu() {
    cancelDrag();
    if (!menuEl.hidden || state.complete) return;
    endPeek();
    state.paused = true;
    saveNow();
    menuEl.hidden = false;
    $('table').inert = true;
    syncFx();
    refreshMain();
    showPane('menuMain');
  }
  // Inside the Cozy Hill app (window.Cozy), a level past the free ones opens the
  // app's paywall as play is about to start: when the menu closes or the next
  // level loads. On the web, web-limit.js points
  // to the app instead.
  const cozyGate = () => { const limit = window.Cozy || window.CozyWeb; return !limit || limit.gate(state.level, state.mode, state.tier); };

  // Back from the menu, a keyboard carries on where it was on the table.
  let lastSpot = '';
  stage.addEventListener('focusin', (e) => { const { id, slot } = e.target.dataset; lastSpot = id ? `[data-id="${id}"]` : slot ? `[data-slot="${slot}"]` : ''; });
  function closeMenu() {
    if (!cozyGate()) return;
    const had = menuEl.contains(document.activeElement);
    menuEl.hidden = true;
    $('table').inert = false;
    state.paused = false;
    Sound.wake();
    render();
    syncFx();
    dealIn();
    const { mode, level } = state;
    if (!store.get('guideSeen', false) && (mode === 'challenge' || mode === 'zen') && level === 1 && !begun(state)) startGuide();
    // Once menu.js has brought the table back.
    if (had) setTimeout(() => { if (menuEl.hidden && (document.activeElement === document.body || menuEl.contains(document.activeElement))) ((lastSpot && stage.querySelector(lastSpot)) || $('stock')).focus({ preventScroll: true }); });
  }
  function refreshMain() {
    const { mode } = state, daily = mode === 'daily', today = Kit.dailyDate();
    // A daily deck nobody has touched follows the date, even if the app stayed open overnight.
    if (daily && state.day !== today && !inProgress()) loadGame(true);
    const started = inProgress(), doneToday = daily && completedDays().includes(state.day), late = daily && state.day !== today;
    $('mContinueLabel').textContent = started ? 'Continue' : doneToday ? 'Play again' : 'Play';
    const name = daily ? `${late ? 'Yesterday’s deck' : 'Today’s deck'} · ${prettyDay(state.day)}` : mode === 'practice' ? `${titleCase(state.tier)} · Deal ${state.level}` : `${isZen() ? 'Zen level' : 'Level'} ${state.level}`;
    $('mContinueSub').textContent = started ? `${name} · ${percent()}%` : doneToday ? 'Gathered today · counted once' : name;
    $('mRestart').hidden = !started;
    $('mRestart').classList.toggle('quiet', !late); // the way to today's stands out
    $('mRestart').textContent = late ? 'Go to today’s deck' : daily ? 'Restart deck' : 'Restart level';
    $('mNew').hidden = daily || state.level <= 1;
    $('practicePicker').hidden = mode !== 'practice';
    $('practiceTier').value = state.tier;
    for (const b of buttons('modePicker')) mark(b, b.dataset.mode === mode);
    $('modeDescription').textContent = {
      challenge: 'Five undos, two peeks and one extra slot. Three stars, with no hints, earns an extra peek.',
      zen: 'The same levels with no limits on undo or peek, and nothing to lose.',
      daily: `${Kit.dayName(state.day)} · One deck a day, the same for everyone. The next one arrives at ${Kit.nextDailyTime()}.`,
      practice: 'Pick a difficulty. Each keeps its own place, stars and extras.',
    }[mode];
  }
  function askConfirm(title, text, yes, action) {
    $('confirmTitle').textContent = title;
    $('confirmText').textContent = text;
    $('confirmYes').textContent = sentence(yes);
    confirmAction = action;
    showPane('menuConfirm');
  }
  function showStats() {
    const days = Kit.dailyStats(completedDays());
    const cleared = (r) => S.cleared(store, r);
    const runs = ['', ...K.TIERS.map((t) => runOf('practice', t))];
    const bests = runs.map((r) => R.parse(store.get(r + 'rewards', null)));
    const put = {
      statTotal: days.total, statCurrent: days.current, statLongest: days.longest,
      statChallenge: cleared(''), statZen: cleared(runOf('zen')), statPractice: K.TIERS.reduce((n, t) => n + cleared(runOf('practice', t)), 0),
      statStars: [...runs.map((r) => r + 'stars'), 'daily.v1.stars'].reduce((n, k) => n + S.totalStars(store.get(k, {})), 0),
      statRun: bests[0].streak, statBestRun: Math.max(...bests.map((b) => b.best)),
    };
    for (const [id, v] of Object.entries(put)) $(id).textContent = v;
    $('dailyCalendar').innerHTML = days.calendar.map((d) => `<span class="calendar-day${d.complete ? ' complete' : ''}${d.today ? ' today' : ''}" role="listitem" aria-label="${Kit.dayName(d.date)}, ${d.complete ? 'gathered' : 'not gathered'}${d.today ? ', today' : ''}">${d.date.slice(8)}</span>`).join('');
    showPane('menuStats');
  }
  function setupMenu() {
    const on = (id, fn) => $(id).addEventListener('click', fn);
    on('pauseBtn', openMenu);
    on('mContinue', closeMenu);
    buttons('modePicker').forEach((b) => b.addEventListener('click', () => switchMode(b.dataset.mode)));
    $('practiceTier').addEventListener('change', (e) => setTier(oneOf(K.TIERS, e.target.value, 'easy')));
    on('mStats', showStats);
    on('mHow', () => { showPane('menuHow'); drawHow(); });
    on('mSettings', () => { showPane('menuSettings'); refreshSettings(); });
    on('mGames', () => showPane('menuGames'));
    on('mRestart', () => {
      const restart = () => { store.remove(saveKey()); loadGame(false); closeMenu(); };
      if (state.mode === 'daily' && state.day !== Kit.dailyDate()) askConfirm('Go to today’s deck?', 'Yesterday’s deck will be put away unfinished.', 'TODAY’S DECK', restart);
      else askConfirm(state.mode === 'daily' ? 'Restart this deck?' : `Restart level ${state.level}?`, 'Your moves on this deal will be cleared.', 'RESTART', restart);
    });
    on('mNew', () => {
      const name = { challenge: 'Challenge', zen: 'Zen', practice: `${titleCase(state.tier)} Practice` }[state.mode];
      askConfirm(`Start ${name} over from level 1?`, `Only your place in ${name} is reset. Stars, streaks and the other modes stay as they are.`, 'START OVER', () => {
        store.remove(saveKey());
        S.keepBest(store, run(), state.level - 1); // My Progress keeps counting the levels cleared before
        store.set(run() + 'level', 1);
        loadGame(false);
        closeMenu();
      });
    });
    on('confirmYes', () => { const f = confirmAction; confirmAction = null; if (f) f(); });
    on('guideStart', () => { closeMenu(); startGuide(); });
    on('guideSkip', finishGuide);
    menuEl.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { refreshMain(); showPane('menuMain'); }));

    on('hintBtn', () => { Sound.wake(); showHint(); });
    on('undoBtn', () => { Sound.wake(); undo(); });
    on('peekBtn', () => { Sound.wake(); peek(); });
    on('slotBtn', () => { Sound.wake(); addSlot(); });
    on('nextBtn', next);
    document.addEventListener('keydown', (e) => {
      if (!$('done').hidden || !$('installSheet').hidden) return;
      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (menuEl.hidden) { if (state.peeking) endPeek(); else if (state.drag) cancelDrag(); else if (state.sel) clearSel(); else openMenu(); } else if ($('menuMain').hidden) { refreshMain(); showPane('menuMain'); } else closeMenu();
      } else if ((e.metaKey || e.ctrlKey) && key === 'z') { e.preventDefault(); undo(); } else if (key === 'h' && !e.metaKey && !e.ctrlKey && menuEl.hidden) showHint();
    });
  }

  // ---------- Start ----------
  setupSettings();
  setupMenu();
  loadGame(true);
  applyTheme();
  openMenu();
  moveFocus = true;
  new ResizeObserver(() => render()).observe(stage);
  new ResizeObserver(() => { fx.resize(); fx.wake(); }).observe($('motes'));
  // Measure the words again once the real font has arrived.
  // Measure again once the card lettering itself is in: a stand-in font is wider and would break words.
  if (document.fonts) document.fonts.load('600 16px "Cabin Condensed"').then(() => document.fonts.ready).then(() => { F.forgetWidths(); render(); }, () => {});
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { fx.wake(); return; }
    saveNow();
    openMenu();
  });
  window.addEventListener('pagehide', saveNow);

  // For testing from the console.
  window.kindred = { state, settings, loadGame, switchMode, undo, peek, addSlot, showHint, openMenu, closeMenu, render, fx, core: K };
})();
