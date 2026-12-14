/* Kindred: a calm word solitaire.
 *
 * Tap a word (or a run of words of one kind), then tap where it goes: its
 * category pile, an empty column, or a word of the same kind. Tap a word
 * twice to send it straight to its pile. Open a pile by putting a category
 * card on an empty slot; a full pile is gathered and frees its slot.
 *
 * The rules, levels and solver live in core.js; the word bank in words.js.
 * This file draws the board (plain DOM, no canvas), handles taps, sound,
 * the menu and saving. Plain JavaScript, no build step, like Pour and Sandfall.
 */
(() => {
  'use strict';
  const K = window.KindredCore;
  const BANK = window.KINDRED_WORDS;

  // ---------- Tuning ----------
  const UNDOS = 5;            // undos per level
  const PEEKS = 2;            // peeks per level
  const EXTRA_SLOTS = 1;      // extra category slots per level
  const PEEK_MS = 2600;       // how long a peek shows the hidden cards
  const HINT_MS = 3400;       // how long a hint stays lit
  const HINT_REST_MS = 2500;  // before you can ask again
  const SEAL_MS = 950;        // a gathered pile's farewell
  const SOLVER_LIMIT = 25000; // states the hint may look at

  const $ = (id) => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
    remove(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } },
  };
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const prettyDay = (key) => new Date(key + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
  const titleCase = (w) => w.toLowerCase().replace(/(^|[\s-])\S/g, (m) => m.toUpperCase());

  // ---------- State ----------
  const state = {
    mode: 'level',        // 'level' | 'daily'
    level: 1,
    day: '',
    L: null,              // the deal: cats, cards, need, par
    s: null,              // the board (see core.js)
    baseSlots: 3,
    history: [],
    undoLeft: UNDOS, peekLeft: PEEKS, slotLeft: EXTRA_SLOTS,
    moves: 0, misses: 0, undosUsed: 0,
    sel: null,            // { src, ids }
    complete: false,
    paused: true,
    peeking: false,
    sealing: {},          // slot index -> { cat, until }
    revealSlot: -1,       // slot whose mystery name just showed
    hint: null,           // { ids, slot, col, stock }
    hintRest: 0,
  };
  const card = (id) => state.L.cards[id];
  const saveKey = () => (state.mode === 'daily' ? 'kindred.daily' : 'kindred.save');

  function startGame(mode, resume) {
    state.mode = mode;
    $('done').hidden = true;
    let spec, seed;
    if (mode === 'daily') {
      state.day = today();
      spec = K.dailySpec();
      seed = K.hashString('daily:' + state.day);
    } else {
      state.level = store.get('kindred.level', 1);
      spec = K.levelSpec(state.level);
      seed = state.level;
    }
    state.L = K.buildLevel(BANK, spec, seed);
    state.baseSlots = spec.slots;
    const saved = resume ? store.get(saveKey(), null) : null;
    const fits = saved && (mode === 'daily' ? saved.day === state.day : saved.level === state.level);
    if (fits) {
      state.s = saved.s;
      state.history = saved.history || [];
      ({ undoLeft: state.undoLeft, peekLeft: state.peekLeft, slotLeft: state.slotLeft, moves: state.moves, misses: state.misses, undosUsed: state.undosUsed } = saved);
    } else {
      state.s = K.clone(state.L.state);
      state.history = [];
      state.undoLeft = UNDOS; state.peekLeft = PEEKS; state.slotLeft = EXTRA_SLOTS;
      state.moves = 0; state.misses = 0; state.undosUsed = 0;
      store.remove(saveKey());
    }
    state.sel = null; state.complete = false; state.peeking = false;
    state.sealing = {}; state.revealSlot = -1; state.hint = null;
    render();
    setHint(defaultHint());
  }

  function saveNow() {
    if (state.complete || !state.s) return;
    store.set(saveKey(), {
      level: state.level, day: state.day, s: state.s, history: state.history.slice(-30),
      undoLeft: state.undoLeft, peekLeft: state.peekLeft, slotLeft: state.slotLeft,
      moves: state.moves, misses: state.misses, undosUsed: state.undosUsed,
    });
  }

  // ---------- Moves ----------
  function snapshot() {
    state.history.push({ s: K.clone(state.s), moves: state.moves });
    if (state.history.length > 60) state.history.shift();
  }

  function onStock() {
    const s = state.s;
    if (!s.stock.length && !s.waste.length) return;
    state.sel = null;
    snapshot();
    const before = capture();
    const what = K.draw(s);
    sfx(what === 'recycle' ? 'recycle' : 'draw');
    render(before);
    afterMove();
  }

  function selectFrom(src) {
    const ids = K.sourceIds(state.L, state.s, src);
    if (!ids.length) { clearSel(); return; }
    state.sel = { src, ids };
    sfx('tap');
    render();
    setHint(ids.length > 1 ? `${ids.length} WORDS OF ONE KIND · TAP WHERE THEY GO` : 'NOW TAP WHERE IT BELONGS');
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

  function onCol(i, tappedId) {
    const sel = state.sel;
    if (sel) {
      if (sameSrc(sel.src, { t: 'col', i })) return autoSend();
      if (!K.placeError(state.L, state.s, sel.ids, { t: 'col', i })) return doMove(sel.src, sel.ids, { t: 'col', i });
    }
    const col = state.s.cols[i];
    if (!col.length) {
      if (sel) { shake(sel.ids.map(cardEl)); setHint("ONLY A WORD OF THE SAME KIND GOES THERE", true); }
      return;
    }
    if (tappedId != null && col.indexOf(tappedId) < state.s.down[i]) return; // face-down
    const run = K.topRun(state.L, state.s, i);
    if (sel && tappedId != null && !run.includes(tappedId)) {
      shake(sel.ids.map(cardEl));
      setHint('A WORD ONLY STACKS ON ITS OWN KIND', true);
      state.sel = null; render();
      return;
    }
    selectFrom({ t: 'col', i });
  }

  function onSlot(i) {
    const sel = state.sel;
    if (!sel) {
      const slot = state.s.slots[i];
      setHint(slot && slot.cat === -1 ? 'PUT A CATEGORY CARD HERE TO OPEN A PILE' : 'PICK A WORD FIRST · THEN TAP ITS PILE', false);
      return;
    }
    const err = K.placeError(state.L, state.s, sel.ids, { t: 'slot', i });
    if (!err) return doMove(sel.src, sel.ids, { t: 'slot', i });
    const slotEl = document.querySelector(`.slot[data-slot="${i}"]`);
    shake([slotEl, ...sel.ids.map(cardEl)]);
    if (err === 'wrong-kind') {
      state.misses++;
      sfx('wrong');
      setHint(sel.ids.length > 1 ? "THOSE AREN'T THIS KIND" : "NOT THIS KIND · TRY ANOTHER PILE", true);
      saveNow();
    } else if (err === 'needs-category') setHint('AN EMPTY SLOT NEEDS A CATEGORY CARD', true);
    else setHint('THIS PILE IS ALREADY OPEN', true);
    state.sel = null;
    render();
  }

  // Tap a picked card again: send it home if its pile is open.
  function autoSend() {
    const { src, ids } = state.sel;
    const c = card(ids[0]);
    const slots = state.s.slots;
    let dest = -1;
    if (c.kind === 'cat') dest = slots.findIndex((x) => x.cat === -1);
    else dest = slots.findIndex((x) => x.cat === c.cat);
    if (dest >= 0) return doMove(src, ids, { t: 'slot', i: dest });
    shake(ids.map(cardEl));
    if (c.kind === 'cat') setHint(state.slotLeft ? 'NO EMPTY SLOT · GATHER A PILE OR ADD A SLOT' : 'NO EMPTY SLOT · GATHER A PILE FIRST', true);
    else { state.misses++; sfx('wrong'); setHint("ITS PILE ISN'T OPEN YET", true); }
    state.sel = null;
    render();
  }

  function doMove(src, ids, dest) {
    const L = state.L, s = state.s;
    snapshot();
    const before = capture();
    // Cards headed to a pile leave the board: fly a copy of each there.
    const ghosts = dest.t === 'slot'
      ? ids.map((id) => { const el = cardEl(id); return el ? { node: el.cloneNode(true), rect: el.getBoundingClientRect() } : null; }).filter(Boolean)
      : [];
    const slotBefore = dest.t === 'slot' ? s.slots[dest.i].cat : -1;
    const res = K.applyMove(L, s, src, ids, dest);
    state.moves++;
    state.sel = null;
    state.revealSlot = -1;
    if (res.gathered >= 0) {
      state.sealing[dest.i] = { cat: res.gathered, until: performance.now() + SEAL_MS };
      setTimeout(() => { if (state.sealing[dest.i] && performance.now() >= state.sealing[dest.i].until) { delete state.sealing[dest.i]; render(); } }, SEAL_MS + 30);
      sfx(K.isWon(s) ? 'win' : 'seal');
      setHint(`${L.cats[res.gathered].mystery ? 'THE MYSTERY · ' : ''}${L.cats[res.gathered].name} · GATHERED`);
    } else if (dest.t === 'slot') {
      const slot = s.slots[dest.i];
      const cat = L.cats[slot.cat];
      if (slotBefore === -1) {
        sfx('open');
        setHint(cat.mystery ? 'A MYSTERY PILE · ITS NAME SHOWS AT THREE WORDS' : `${cat.name} IS OPEN`);
      } else if (cat.mystery && slot.words.length >= K.MYSTERY_AT && slot.words.length - ids.length < K.MYSTERY_AT) {
        state.revealSlot = dest.i;
        sfx('reveal');
        setHint(`THE MYSTERY IS ${cat.name}`);
      } else { sfx('place', ids.length); setHint(defaultHint()); }
    } else { sfx('place', ids.length); setHint(defaultHint()); }
    if (res.flipped >= 0) setTimeout(() => sfx('flip'), 120);
    render(before);
    flyGhosts(ghosts, dest.i);
    afterMove();
  }

  function afterMove() {
    saveNow();
    updateHud();
    if (K.isWon(state.s)) {
      state.complete = true;
      store.remove(saveKey());
      setTimeout(showDone, SEAL_MS + 250);
      return;
    }
    if (!K.usefulMoves(state.L, state.s).length) {
      const noSlot = state.s.slots.every((x) => x.cat !== -1);
      setHint(noSlot && state.slotLeft ? 'NO MOVES LEFT · TRY UNDO OR ADD A SLOT' : 'NO MOVES LEFT · TRY UNDO OR RESTART', true);
    }
  }

  function undo() {
    if (state.complete || !state.history.length || state.undoLeft <= 0) {
      if (!state.undoLeft) setHint('NO UNDOS LEFT', true);
      return;
    }
    const before = capture();
    const h = state.history.pop();
    const added = state.s.slots.length - state.baseSlots;
    state.s = h.s;
    while (state.s.slots.length < state.baseSlots + added) state.s.slots.push({ cat: -1, words: [] }); // extra slots stay
    state.moves = h.moves;
    state.undoLeft--; state.undosUsed++;
    state.sel = null; state.sealing = {}; state.revealSlot = -1;
    sfx('undo');
    render(before);
    setHint(defaultHint());
    saveNow(); updateHud();
  }

  function peek() {
    if (state.complete || state.peeking || state.peekLeft <= 0) return;
    state.peekLeft--;
    state.peeking = true;
    sfx('peek');
    const next = state.s.stock.slice().reverse().map((id) => (card(id).kind === 'cat' && card(id).cat >= 0 && state.L.cats[card(id).cat].mystery ? '? ? ?' : card(id).text));
    $('peekLine').textContent = next.length ? 'NEXT IN DECK · ' + next.join(' · ') : 'THE DECK IS EMPTY';
    $('peekLine').hidden = false;
    render(); updateHud();
    setTimeout(() => { state.peeking = false; $('peekLine').hidden = true; render(); }, PEEK_MS);
    saveNow();
  }

  function addSlot() {
    if (state.complete || state.slotLeft <= 0) return;
    state.slotLeft--;
    state.s.slots.push({ cat: -1, words: [] });
    sfx('open');
    render(); updateHud();
    setHint('ONE MORE SLOT FOR THIS LEVEL');
    saveNow();
  }

  // ---------- Hints ----------
  function showHint() {
    if (state.complete || performance.now() < state.hintRest) return;
    state.hintRest = performance.now() + HINT_REST_MS;
    $('hintBtn').classList.add('cooling');
    setTimeout(() => $('hintBtn').classList.remove('cooling'), HINT_REST_MS);
    const res = K.solve(state.L, state.s, SOLVER_LIMIT);
    let m = res.ok ? res.moves[0] : null;
    if (!res.ok && res.proved) {
      setHint(state.slotLeft ? 'NO WAY THROUGH FROM HERE · TRY UNDO OR A NEW SLOT' : 'NO WAY THROUGH FROM HERE · TRY UNDO OR RESTART', true);
      return;
    }
    if (!m) {
      const all = K.usefulMoves(state.L, state.s);
      m = all.find((x) => x.safe) || all[0];
    }
    if (!m) { setHint('NO MOVES LEFT · TRY UNDO OR RESTART', true); return; }
    sfx('hint');
    if (m.pool) {
      state.hint = { stock: true, ids: [] };
      setHint('TURN THE DECK · WHAT YOU NEED IS IN THERE');
    } else {
      state.hint = { ids: m.ids, slot: m.dest.t === 'slot' ? m.dest.i : -1, col: m.dest.t === 'col' ? m.dest.i : -1 };
      const c = card(m.ids[0]);
      setHint(m.dest.t === 'col' ? 'MOVE THESE TO UNCOVER A CARD' : c.kind === 'cat' ? 'OPEN A PILE WITH THIS CATEGORY' : 'THIS ONE BELONGS HERE');
    }
    state.sel = null;
    render();
    const h = state.hint;
    setTimeout(() => { if (state.hint === h) { state.hint = null; render(); } }, HINT_MS);
  }

  // ---------- HUD ----------
  const hintEl = $('hint');
  let hintTimer = 0;
  function setHint(text, flash) {
    hintEl.textContent = text;
    hintEl.classList.toggle('flash', !!flash);
    clearTimeout(hintTimer);
    if (flash) hintTimer = setTimeout(() => hintEl.classList.remove('flash'), 1600);
  }
  function defaultHint() {
    const s = state.s;
    if (!s) return '';
    if (state.mode === 'level' && state.level === 1 && s.placed === 0) return 'START BY PUTTING A CATEGORY CARD ON A SLOT';
    return 'TAP A WORD · THEN TAP WHERE IT BELONGS';
  }
  function updateHud() {
    const s = state.s, L = state.L;
    $('sub').textContent = state.mode === 'daily' ? `DAILY DECK · ${prettyDay(state.day)}` : `LEVEL ${state.level}`;
    const pct = Math.round((s.placed / L.cards.length) * 100);
    $('barFill').style.width = pct + '%';
    $('pct').textContent = pct + '%';
    const left = s.done.filter((d) => !d).length;
    $('infoTop').textContent = left ? `${left} OF ${L.cats.length} KINDS TO GATHER` : 'ALL GATHERED';
    const mystery = L.cats.some((c, i) => c.mystery && !s.done[i]);
    $('infoLine').textContent = settings.showMoves ? `${state.moves} moves · par ${L.par}` : mystery ? 'One is a mystery' : 'Take your time';
    $('undoCount').textContent = state.undoLeft;
    $('peekCount').textContent = state.peekLeft;
    $('slotCount').textContent = state.slotLeft;
    $('undoBtn').disabled = !state.undoLeft || !state.history.length;
    $('peekBtn').disabled = !state.peekLeft;
    $('slotBtn').disabled = !state.slotLeft;
  }

  // ---------- Layout ----------
  const stage = $('stage');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let dims = null;
  // Cards keep real playing-card proportions (about 1.32 tall to 1 wide) on a
  // grid at least five cards wide, so a level with fewer columns doesn't get
  // stretched cards. If the board is too tall, every card shrinks together.
  const ASPECT = 1.32;
  function layout() {
    const s = state.s;
    if (!s) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    const nc = s.cols.length, ns = s.slots.length;
    const units = Math.max(5, nc, ns);
    const g = W < 400 ? 6 : 8;
    const gap = H < 600 ? 12 : 16;
    let cw = Math.min(104, (W - g * (units - 1)) / units);
    // Tallest column: face-down cards, then face-up ones, plus room to grow by two.
    let maxD = 0, maxU = 0;
    s.cols.forEach((c, i) => { maxD = Math.max(maxD, s.down[i]); maxU = Math.max(maxU, c.length - s.down[i]); });
    const D = 0.2, U = 0.24;
    const fitCh = (H - 2 * gap) / (2 + 1 + D * maxD + U * (Math.max(1, maxU) - 1 + 2));
    let ch = Math.min(cw * ASPECT, fitCh);
    ch = Math.max(ch, 70);
    cw = ch / ASPECT;
    const dOff = Math.max(9, ch * D), uOff = Math.max(22, ch * U);
    dims = { cw, ch, dOff, uOff };
    const st = stage.style;
    st.setProperty('--gap', gap + 'px');
    st.setProperty('--cg', g + 'px');
    st.setProperty('--cw', cw + 'px');
    st.setProperty('--ch', ch + 'px');
    st.setProperty('--uOff', uOff + 'px');
    st.setProperty('--dOff', dOff + 'px');
    st.setProperty('--bfs', clamp(cw / 9, 7.5, 10.5) + 'px');
    st.setProperty('--bls', (cw < 76 ? 0.06 : 0.12) + 'em');
  }
  // Big enough to read, small enough that the longest word on the card fits
  // on one line (multi-word names can wrap at their spaces).
  function fontFor(text) {
    const base = clamp(dims.cw / 5, 11, 18);
    const longest = Math.max(...text.split(' ').map((w) => w.length));
    const fits = (dims.cw - 10) / (longest * 0.8);
    return Math.max(8.5, Math.min(base, fits));
  }


  // ---------- Drawing ----------
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function catLabel(ci) {
    const c = state.L.cats[ci];
    return c.mystery ? '? ? ?' : c.name;
  }
  function cardHtml(id, opts) {
    const c = card(id);
    const sel = state.sel && state.sel.ids.includes(id);
    const hinted = state.hint && state.hint.ids.includes(id);
    const cls = ['kcard', c.kind];
    if (opts.top) cls.push('is-top');
    if (sel) cls.push('sel');
    if (hinted) cls.push('hinted');
    const style = [`top:${opts.y || 0}px`];
    if (opts.style) style.push(opts.style);
    if (opts.down) {
      if (!state.peeking) return `<div class="kcard down" data-id="${id}" style="${style.join(';')}" aria-label="Face-down card"></div>`;
      cls.push('down', 'peeking');
    }
    if (c.kind === 'cat') {
      const cat = state.L.cats[c.cat];
      if (cat.mystery) cls.push('mystery');
      style.push(`--c:${cat.color.bg}`, `--ci:${cat.color.ink}`);
      const label = catLabel(c.cat);
      return `<button class="${cls.join(' ')}" data-id="${id}" style="${style.join(';')}" aria-label="Category card: ${esc(cat.mystery ? 'mystery' : label)}${sel ? ', picked up' : ''}"><span class="band">${esc(label)}</span><span class="kind">CATEGORY</span></button>`;
    }
    style.push(`--fs:${fontFor(c.text).toFixed(1)}px`);
    return `<button class="${cls.join(' ')}" data-id="${id}" style="${style.join(';')}" aria-label="${esc(c.text)}${sel ? ', picked up' : ''}"><span class="w">${esc(c.text)}</span></button>`;
  }

  function render(before) {
    const s = state.s, L = state.L;
    layout();
    // Deck
    const stock = $('stock');
    stock.classList.toggle('empty', !s.stock.length);
    stock.classList.toggle('thin', s.stock.length > 0 && s.stock.length < 3);
    stock.classList.toggle('hinted', !!(state.hint && state.hint.stock));
    $('stockCount').textContent = s.stock.length;
    $('stockCount').hidden = !s.stock.length;
    stock.querySelector('.back-art').innerHTML = s.stock.length
      ? '<svg viewBox="0 0 40 24" width="40" height="24"><path d="M0 18 C 8 10 14 10 20 15 C 26 20 32 18 40 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="29" cy="6" r="4" fill="#eba65d"/></svg>'
      : s.waste.length ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>' : '';
    stock.setAttribute('aria-label', s.stock.length ? `Deck, ${s.stock.length} cards. Turn one over.` : s.waste.length ? 'Turn the deck back over' : 'Deck is empty');

    // Waste: the top card, with the one under it peeking out
    const w = s.waste;
    let wh = '';
    if (w.length > 1) wh += cardHtml(w[w.length - 2], { style: 'width:var(--cw);right:auto;filter:brightness(0.97)' });
    if (w.length) wh += cardHtml(w[w.length - 1], { top: true, style: `width:var(--cw);right:auto;left:${w.length > 1 ? 16 : 0}px` });
    $('waste').innerHTML = wh;

    // Slots
    const now = performance.now();
    $('slots').innerHTML = s.slots.map((slot, i) => {
      const seal = state.sealing[i];
      if (seal && now < seal.until) {
        const cat = L.cats[seal.cat];
        return `<button class="slot sealed" data-slot="${i}" style="--c:${cat.color.bg};--ci:${cat.color.ink}" aria-label="${esc(cat.name)} gathered"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><p>${esc(cat.name)}</p></button>`;
      }
      const canTake = state.sel && !K.placeError(L, s, state.sel.ids, { t: 'slot', i }) && card(state.sel.ids[0]).kind === 'cat';
      const hinted = state.hint && state.hint.slot === i;
      if (slot.cat === -1) {
        return `<button class="slot empty${canTake ? ' target' : ''}${hinted ? ' hinted' : ''}" data-slot="${i}" aria-label="Empty slot. Put a category card here."><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M12 9v6M9 12h6"/></svg><p>CATEGORY</p></button>`;
      }
      const cat = L.cats[slot.cat];
      const hidden = cat.mystery && slot.words.length < K.MYSTERY_AT;
      const n = slot.words.length, need = L.need[slot.cat];
      const last = n ? card(slot.words[n - 1]).text : '';
      const cls = ['slot'];
      if (hidden) cls.push('mystery');
      if (hinted) cls.push('hinted');
      if (state.revealSlot === i) cls.push('reveal');
      const depth = Math.min(3, n);
      return `<button class="${cls.join(' ')}" data-slot="${i}" style="--c:${cat.color.bg};--ci:${cat.color.ink};--depth:${depth}" aria-label="${esc(hidden ? 'Mystery pile' : cat.name)}, ${n} of ${need}${last ? ', last word ' + esc(last) : ''}"><span class="n">${n}/${need}</span><span class="band">${esc(hidden ? '? ? ?' : cat.name)}</span><span class="last" style="--fs:${fontFor(last || 'x').toFixed(1)}px">${esc(last)}</span></button>`;
    }).join('');

    // Columns
    $('cols').innerHTML = s.cols.map((col, i) => {
      let y = 0, h = '';
      col.forEach((id, k) => {
        if (k > 0) y += k - 1 < s.down[i] ? dims.dOff : dims.uOff;
        h += cardHtml(id, { y, down: k < s.down[i], top: k === col.length - 1 });
      });
      const target = !col.length && state.sel && !(state.sel.src.t === 'col' && state.sel.src.i === i);
      const hinted = state.hint && state.hint.col === i;
      return `<div class="col${target ? ' target' : ''}${hinted ? ' hinted' : ''}" data-col="${i}">${col.length ? '' : '<div class="col-empty"></div>'}${h}</div>`;
    }).join('');

    updateHud();
    if (before) animateFrom(before);
  }

  const cardEl = (id) => stage.querySelector(`[data-id="${id}"]`);
  // Where every card is now, so the next render can slide them from there.
  function capture() {
    const m = new Map();
    stage.querySelectorAll('[data-id]').forEach((el) => m.set(el.dataset.id, el.getBoundingClientRect()));
    m.set('stock', $('stock').getBoundingClientRect());
    return m;
  }
  function animateFrom(before) {
    const ease = 'cubic-bezier(0.3, 0.7, 0.2, 1)';
    stage.querySelectorAll('[data-id]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const was = before.get(el.dataset.id);
      if (was) {
        const dx = was.left - r.left, dy = was.top - r.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          el.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 40 }, { transform: 'none', zIndex: 40 }], { duration: 300, easing: ease });
        }
      } else if (el.closest('#waste')) {
        const st = before.get('stock');
        el.animate([{ transform: `translate(${st.left - r.left}px, ${st.top - r.top}px) rotateY(90deg)` }, { transform: 'none' }], { duration: 320, easing: ease });
      } else {
        el.animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: ease });
      }
    });
  }
  function flyGhosts(ghosts, slotIndex) {
    const target = document.querySelector(`.slot[data-slot="${slotIndex}"]`);
    if (!target) return;
    const t = target.getBoundingClientRect();
    ghosts.forEach((g, k) => {
      const n = g.node;
      n.classList.remove('sel', 'hinted');
      n.classList.add('flyer');
      Object.assign(n.style, { left: g.rect.left + 'px', top: g.rect.top + 'px', width: g.rect.width + 'px', height: g.rect.height + 'px', right: 'auto' });
      // Card variables live on the stage; copy them so the copy looks the same.
      for (const v of ['--ch', '--uOff', '--bfs']) n.style.setProperty(v, stage.style.getPropertyValue(v));
      document.body.appendChild(n);
      const dx = t.left + t.width / 2 - (g.rect.left + g.rect.width / 2);
      const dy = t.top + t.height * 0.55 - (g.rect.top + g.rect.height / 2);
      const a = n.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.55)`, opacity: 0.0 },
      ], { duration: 380 + k * 60, easing: 'cubic-bezier(0.4, 0.1, 0.2, 1)', fill: 'forwards' });
      a.onfinish = () => n.remove();
    });
  }
  function shake(els) {
    els.filter(Boolean).forEach((el) => {
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 400);
    });
  }

  // ---------- Input ----------
  stage.addEventListener('click', (e) => {
    if (state.paused || state.complete || !state.s) return;
    initAudio();
    const t = e.target;
    let el;
    if (t.closest('#stock')) onStock();
    else if (t.closest('#waste .kcard.is-top')) onWaste();
    else if ((el = t.closest('.slot'))) onSlot(+el.dataset.slot);
    else if ((el = t.closest('.col'))) { const c = t.closest('[data-id]'); onCol(+el.dataset.col, c ? +c.dataset.id : null); }
    else clearSel();
  });

  // ---------- Result ----------
  const TITLES = ['Every word is home.', 'All kin, gathered.', 'A tidy table.', 'Nothing left astray.', 'Well sorted.'];
  const STAR = '<svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.7 6.1 6.6.6-5 4.4 1.5 6.5L12 16.7 6.2 20.1l1.5-6.5-5-4.4 6.6-.6z"/></svg>';
  function starsFor() {
    const par = state.L.par;
    if (state.moves <= par + 2 && state.misses <= 1 && state.slotLeft === EXTRA_SLOTS) return 3;
    if (state.moves <= Math.ceil(par * 1.35) + 3 && state.misses <= 4) return 2;
    return 1;
  }
  function showDone() {
    const L = state.L;
    const stars = starsFor();
    const n = state.mode === 'daily' ? 0 : state.level;
    $('doneEyebrow').textContent = state.mode === 'daily' ? `DAILY DECK · ${prettyDay(state.day)} · GATHERED` : `LEVEL ${n} · GATHERED`;
    $('doneTitle').textContent = TITLES[(state.level + state.moves) % TITLES.length];
    const myst = L.cats.find((c) => c.mystery);
    $('doneText').innerHTML = myst ? `The mystery was <i>${esc(titleCase(myst.name))}</i>.` : `${L.cats.length} kinds, ${L.cards.length} cards.`;
    $('gathered').innerHTML = L.cats.map((c) => `<div style="--c:${c.color.bg};--ci:${c.color.ink}"><b>${esc(c.name)}</b><p>${c.words.map((w) => esc(titleCase(w))).join(' · ')}</p></div>`).join('');
    $('stars').innerHTML = [0, 1, 2].map((i) => STAR.replace('<svg', `<svg class="${i < stars ? '' : 'off'}"`)).join('');
    $('stars').setAttribute('aria-label', `${stars} of 3 stars`);
    const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 'S'}`;
    $('doneStats').textContent = [plural(state.moves, 'MOVE'), plural(state.misses, 'MISS').replace('MISSS', 'MISSES'), plural(state.undosUsed, 'UNDO')].join(' · ');
    $('nextBtn').textContent = state.mode === 'daily' ? 'BACK TO LEVELS' : 'NEXT LEVEL';
    if (state.mode === 'daily') store.set('kindred.dailyDone', { day: state.day, stars });
    else {
      store.set('kindred.level', state.level + 1);
      const best = store.get('kindred.stars', {});
      best[state.level] = Math.max(best[state.level] || 0, stars);
      store.set('kindred.stars', best);
    }
    $('done').hidden = false;
  }

  // ---------- Sound ----------
  // Made in the browser, no files: paper is filtered noise (a soft brush
  // for a slide, a crisp tick for a flip), piles chime in a pentatonic scale,
  // all through a small room reverb.
  const audio = { ctx: null, muted: store.get('kindred.muted', false), out: null, verb: null, noise: null };
  const soundBtn = $('soundBtn');
  soundBtn.classList.toggle('muted', audio.muted);
  function initAudio() {
    if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const sr = ac.sampleRate;
      const nb = ac.createBuffer(1, sr, sr);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      audio.noise = nb;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 3;
      const master = ac.createGain(); master.gain.value = 0.85;
      master.connect(comp).connect(ac.destination);
      const len = Math.round(sr * 1.6);
      const ir = ac.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const c = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      const conv = ac.createConvolver(); conv.buffer = ir;
      const wet = ac.createGain(); wet.gain.value = 0.3;
      conv.connect(wet).connect(master);
      audio.ctx = ac; audio.out = master; audio.verb = conv;
    } catch { /* no sound */ }
  }
  function paper(t0, dur, f1, f2, gain, q = 0.9) {
    const ac = audio.ctx;
    const src = ac.createBufferSource(); src.buffer = audio.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f1, t0); bp.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.012, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(audio.out);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
  }
  function tone(freq, t0, dur, gain, type = 'sine', verb = 0.6) {
    const ac = audio.ctx;
    const o = ac.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audio.out);
    if (verb) { const v = ac.createGain(); v.gain.value = verb; g.connect(v).connect(audio.verb); }
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  function sfx(name, n = 1) {
    if (audio.muted || !audio.ctx) return;
    const t = audio.ctx.currentTime + 0.01;
    switch (name) {
      case 'tap': paper(t, 0.045, 3200, 2600, 0.18, 1.2); break;
      case 'draw': paper(t, 0.14, 1400, 5200, 0.28, 0.7); paper(t + 0.1, 0.04, 2800, 2400, 0.16, 1.4); break;
      case 'recycle': for (let i = 0; i < 4; i++) paper(t + i * 0.05, 0.09, 1200, 3800, 0.16, 0.7); break;
      case 'flip': paper(t, 0.06, 2400, 4200, 0.16, 1); break;
      case 'place':
        for (let i = 0; i < Math.min(n, 4); i++) paper(t + i * 0.045, 0.1, 1300, 650, 0.3, 0.8);
        tone(170, t + 0.02, 0.09, 0.12, 'triangle', 0);
        break;
      case 'open': paper(t, 0.12, 1000, 600, 0.3, 0.8); tone(392, t + 0.03, 0.6, 0.07); tone(587.33, t + 0.09, 0.7, 0.05); break;
      case 'wrong': tone(196, t, 0.22, 0.09, 'triangle', 0.3); tone(174.6, t + 0.1, 0.3, 0.08, 'triangle', 0.3); break;
      case 'undo': paper(t, 0.14, 4200, 1200, 0.2, 0.7); break;
      case 'peek': tone(1318.5, t, 0.8, 0.035); tone(1760, t + 0.06, 0.9, 0.025); break;
      case 'hint': tone(880, t, 0.5, 0.05); tone(1174.66, t + 0.08, 0.6, 0.04); break;
      case 'reveal': [659.25, 880, 1318.5].forEach((f, i) => tone(f, t + i * 0.07, 1.1, 0.05)); break;
      case 'seal':
        paper(t, 0.12, 1000, 600, 0.3, 0.8);
        [0, 2, 4, 5].forEach((k, i) => { tone(PENTA[k], t + 0.05 + i * 0.075, 1.3, 0.06); tone(PENTA[k] * 2, t + 0.05 + i * 0.075, 0.5, 0.012); });
        break;
      case 'win':
        [0, 2, 4, 5, 7].forEach((k, i) => { tone(PENTA[k], t + i * 0.09, 1.8, 0.06); tone(PENTA[k] / 2, t + i * 0.09, 1.4, 0.03, 'triangle'); });
        break;
    }
  }
  function setMuted(m) {
    audio.muted = m;
    store.set('kindred.muted', m);
    soundBtn.classList.toggle('muted', m);
    refreshSettings();
  }
  soundBtn.addEventListener('click', () => { initAudio(); setMuted(!audio.muted); });

  // ---------- Appearance ----------
  const themeBtn = $('themeBtn');
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let themePref = store.get('kindred.theme', 'auto');
  let isDark = false;
  function applyTheme() {
    isDark = themePref === 'dark' || (themePref === 'auto' && !!darkQuery && darkQuery.matches);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    themeBtn.classList.toggle('is-dark', isDark);
    themeBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#23201c' : '#f8f1e7');
  }
  function setThemePref(p) { themePref = p; store.set('kindred.theme', p); applyTheme(); refreshSettings(); }
  themeBtn.addEventListener('click', () => setThemePref(isDark ? 'light' : 'dark'));
  if (darkQuery) {
    const onChange = () => { if (themePref === 'auto') applyTheme(); };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onChange);
    else if (darkQuery.addListener) darkQuery.addListener(onChange);
  }
  applyTheme();
  const settings = { showMoves: store.get('kindred.showMoves', false) };

  // ---------- Menu ----------
  const menuEl = $('menu');
  const panes = { main: $('menuMain'), how: $('menuHow'), settings: $('menuSettings'), games: $('menuGames'), confirm: $('menuConfirm') };
  let menuMode = 'title';
  let confirmAction = null;
  const inProgress = () => state.moves > 0 || (state.s && state.s.waste.length > 0);

  function showPane(name) { for (const [k, el] of Object.entries(panes)) el.hidden = k !== name; }
  function openMenu(mode) {
    if (!menuEl.hidden) return;
    menuMode = mode;
    state.paused = true;
    saveNow();
    refreshMain();
    showPane('main');
    menuEl.hidden = false;
  }
  function closeMenu() {
    menuEl.hidden = true;
    state.paused = false;
    initAudio();
    render();
  }
  function refreshMain() {
    const level = store.get('kindred.level', 1);
    const daily = state.mode === 'daily';
    const pausedHere = menuMode === 'pause';
    const doneToday = (store.get('kindred.dailyDone', null) || {}).day === today();
    if (pausedHere) {
      $('mContinueLabel').textContent = 'RESUME';
      $('mContinueSub').textContent = daily ? `Daily deck · ${prettyDay(state.day)}` : `Level ${state.level}`;
      $('mDailyLabel').textContent = daily ? 'LEVELS' : 'DAILY DECK';
      $('mDailySub').textContent = daily ? `Back to level ${level}` : doneToday ? 'Gathered today · play again' : 'Same deal for everyone today';
    } else {
      $('mContinueLabel').textContent = level > 1 || store.get('kindred.save', null) ? 'CONTINUE' : 'PLAY';
      $('mContinueSub').textContent = `Level ${level}`;
      $('mDailyLabel').textContent = 'DAILY DECK';
      $('mDailySub').textContent = doneToday ? 'Gathered today · play again' : 'Same deal for everyone today';
    }
    $('mRestart').hidden = !(pausedHere && inProgress());
    $('mRestart').textContent = daily ? 'RESTART DECK' : 'RESTART LEVEL';
    $('mNew').hidden = level <= 1;
    $('menuTag').textContent = pausedHere ? 'PAUSED' : 'A CALM WORD SOLITAIRE';
  }
  function askConfirm(title, text, yesLabel, action) {
    $('confirmTitle').textContent = title;
    $('confirmText').textContent = text;
    $('confirmYes').textContent = yesLabel;
    confirmAction = action;
    showPane('confirm');
  }
  function refreshSettings() {
    const mark = (id, v) => $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    mark('segSound', audio.muted ? 'off' : 'on');
    mark('segTheme', themePref);
    mark('segMoves', settings.showMoves ? 'on' : 'off');
  }

  $('pauseBtn').addEventListener('click', () => openMenu('pause'));
  $('mContinue').addEventListener('click', () => {
    if (menuMode === 'title' && state.mode !== 'level') startGame('level', true);
    closeMenu();
  });
  $('mDaily').addEventListener('click', () => {
    saveNow();
    startGame(menuMode === 'pause' && state.mode === 'daily' ? 'level' : 'daily', true);
    closeMenu();
  });
  $('mRestart').addEventListener('click', () => askConfirm(
    state.mode === 'daily' ? "Restart today's deck?" : `Restart level ${state.level}?`,
    'Your moves on this deal will be cleared.', 'RESTART', () => {
      store.remove(saveKey());
      startGame(state.mode, false);
      closeMenu();
    }));
  $('mNew').addEventListener('click', () => askConfirm('Start over from level 1?', 'Your level progress will be reset. The daily deck is not affected.', 'START OVER', () => {
    store.remove('kindred.save');
    store.set('kindred.level', 1);
    startGame('level', false);
    closeMenu();
  }));
  $('mHow').addEventListener('click', () => showPane('how'));
  $('mSettings').addEventListener('click', () => { refreshSettings(); showPane('settings'); });
  $('mGames').addEventListener('click', () => showPane('games'));
  $('confirmYes').addEventListener('click', () => { const f = confirmAction; confirmAction = null; if (f) f(); });
  menuEl.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { refreshMain(); showPane('main'); }));
  $('segSound').addEventListener('click', (e) => { const v = e.target.dataset.v; if (v) { initAudio(); setMuted(v === 'off'); } });
  $('segTheme').addEventListener('click', (e) => { const v = e.target.dataset.v; if (v) setThemePref(v); });
  $('segMoves').addEventListener('click', (e) => {
    const v = e.target.dataset.v; if (!v) return;
    settings.showMoves = v === 'on'; store.set('kindred.showMoves', settings.showMoves); refreshSettings(); updateHud();
  });

  $('hintBtn').addEventListener('click', () => { initAudio(); if (!state.paused) showHint(); });
  $('undoBtn').addEventListener('click', () => { initAudio(); if (!state.paused) undo(); });
  $('peekBtn').addEventListener('click', () => { initAudio(); if (!state.paused) peek(); });
  $('slotBtn').addEventListener('click', () => { initAudio(); if (!state.paused) addSlot(); });
  $('nextBtn').addEventListener('click', () => {
    initAudio();
    $('done').hidden = true;
    startGame('level', true);
    state.paused = false;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('done').hidden) return; if (menuEl.hidden) openMenu('pause'); else closeMenu(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (!state.paused) undo(); }
  });

  // ---------- Boot ----------
  new ResizeObserver(() => { if (state.s) render(); }).observe(stage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => state.s && render());
  startGame('level', true);
  openMenu('title');

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    saveNow();
    if (!state.complete) openMenu('pause');
  });
  window.addEventListener('pagehide', saveNow);

  // For testing from the console.
  window.kindred = { state, startGame, undo, peek, addSlot, showHint, openMenu, closeMenu, render, core: K };
})();
