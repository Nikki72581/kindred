/* How big the cards are, and how words fit on them.
 *
 * Cards are as large as the screen allows, and stay the same size for the
 * whole level. Long words break onto a second line (see KINDRED_BREAKS in
 * words.js) before they would get smaller than MIN_LABEL.
 */
(function (root) {
  'use strict';
  const MIN_LABEL = 12;  // smallest lettering on a card, wherever the card allows
  // The words have a face of their own: narrow, open and easy to read when small.
  const FONT = '"Cabin Condensed", "Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Measuring ----------
  const widths = new Map();
  let pen = null;
  // Width of a text in the bold card lettering, as a multiple of the font size.
  function em(text) {
    if (!widths.has(text)) {
      pen = pen || document.createElement('canvas').getContext('2d');
      pen.font = `700 100px ${FONT}`;
      widths.set(text, pen.measureText(text).width / 100);
    }
    return widths.get(text);
  }
  const forgetWidths = () => widths.clear(); // once the real font has loaded

  // The word bank is in capitals; cards are easier to read in ordinary writing.
  const sentence = (text) => text.toLowerCase().replace(/[a-z]/, (m) => m.toUpperCase());
  const broken = (word) => { const b = root.KINDRED_BREAKS[word.toUpperCase()]; return b ? [word.slice(0, b[0].length) + '-', word.slice(b[0].length)] : null; };

  // One word on a card: { lines, size, space }. `space` is the letter spacing in em.
  function fitWord(text, width, max) {
    const tight = width / (em(text) + 0.01 * text.length);
    if (tight >= MIN_LABEL + 1) return { lines: [text], size: Math.min(max, tight), space: 0.01 };
    const parts = text.includes(' ') ? text.split(' ') : broken(text);
    if (parts) {
      const size = width / Math.max(...parts.map((p) => em(p) + 0.01 * p.length));
      if (size > tight) return { lines: parts, size: Math.min(max, MIN_LABEL + 3, size), space: 0.01 };
    }
    return { lines: [text], size: Math.min(max, tight), space: 0.01 };
  }

  // A category name in a box: the largest size whose wrapped lines fit.
  function fitName(text, width, height, max) {
    const space = 0.01;
    const wrap = (size, split) => {
      const fits = (t) => size * (em(t) + space * t.length) <= width;
      const words = text.split(' ').flatMap((w) => (split && !fits(w) && broken(w)) || [w]);
      const lines = [];
      for (const w of words) {
        const joined = lines.length ? `${lines[lines.length - 1]} ${w}` : w;
        if (lines.length && !lines[lines.length - 1].endsWith('-') && fits(joined)) lines[lines.length - 1] = joined;
        else lines.push(w);
      }
      return lines.every(fits) && lines.length * size * 1.08 <= height ? { lines, size, space } : null;
    };
    for (let s = max; s >= MIN_LABEL; s -= 0.5) { const r = wrap(s, false); if (r) return r; }
    for (let s = max; s >= 9; s -= 0.5) { const r = wrap(s, true); if (r) return r; }
    return { lines: text.split(' '), size: 9, space: 0 };
  }

  // ---------- Card sizes ----------
  // w, h: the table. cols, slots: how many. down: most face-down cards in a
  // column at the start. large: the Large text setting.
  function boardSize(table) {
    return table.h < 360 && table.w > table.h * 1.9 ? wideSize(table) : tallSize(table);
  }
  const labelFor = (cw, large) => clamp((cw / 4.3) * (large ? 1.1 : 1), MIN_LABEL + 1, large ? 26 : 23);

  // A phone held sideways: the deck and slots stand to the left of the columns,
  // so every part has the full height to itself and the cards stay readable.
  function wideSize({ w, h, cols, slots, down, large }) {
    const g = 7, gap = 10, apart = 26, inner = h - 8; // a little room for a picked-up card
    let best = null;
    for (let cw = 110; !best; cw -= 1) {
      const last = cw <= 34;
      for (let room = 1; room >= 0 && !best; room -= 0.1) {
        const ch = cw * (1.25 + 0.2 * room), fs = labelFor(cw, large), sh = clamp(ch * 0.8, 46, 120);
        const dOff = clamp(ch * (0.08 + 0.05 * room), 6, 20), uOff = Math.max(fs + 5, ch * 0.2);
        const gridW = cw * cols + g * (cols - 1), sideW = Math.min(w - gridW - apart, Math.max(cw * 2 + g + 130, slots * cw * 1.1 + g * (slots - 1)));
        const tall = Math.max(ch + gap + sh, ch + dOff * down + uOff * 1.6);
        // room beside the deck for "0 OF 6 GATHERED", and slots wide enough for a name
        const broad = sideW >= cw * 2 + g + 96 && (sideW - g * (slots - 1)) / slots >= 46;
        if ((tall <= inner && broad) || last) best = { wide: true, cw, ch, g, room, label: fs, gap, sh, dOff, uOff, cg: g, sg: g, gridW, sideW };
      }
    }
    best.sw = Math.min((best.sideW - g * (slots - 1)) / slots, best.cw * 1.75);
    best.colH = inner;
    return best;
  }

  function tallSize({ w, h, cols, slots, down, large }) {
    const g = w < 330 ? 5 : w < 400 ? 7 : 9;
    const widest = Math.min(128, (w - g * (cols - 1)) / cols);
    const label = (cw) => labelFor(cw, large);
    // `room` runs from 0 (snug) to 1.6 (airy): taller cards, wider overlaps and gaps.
    const at = (cw, room) => {
      const fs = label(cw), ch = cw * (1.3 + 0.2 * room);
      const d = { cw, ch, g, room, label: fs, gap: 9 + 11 * room, sh: clamp(ch * (0.78 + 0.12 * room), 58, 128), dOff: clamp(ch * (0.1 + 0.05 * room), 7, 22), uOff: Math.max(fs + 8, ch * (0.2 + 0.05 * room)) };
      d.need = d.ch + d.gap + d.sh + d.gap + d.ch + d.dOff * down + d.uOff * 2.4;
      return d;
    };
    let best = null;
    for (let cw = widest; !best; cw -= 1) {
      // Take the largest card that still leaves some air, on small screens any that fits.
      const least = cw > 74 ? 0.3 : 0;
      for (let room = 1.6; room >= least - 1e-9; room -= 0.1) { const d = at(cw, room); if (d.need <= h) { best = d; break; } }
      if (!best && cw < 44) best = at(44, 0);
    }
    // Narrow decks of columns spread out a little; trays share the same total width.
    best.cg = cols < 5 ? Math.min(g + 8, (w - best.cw * cols) / (cols - 1)) : g;
    best.gridW = best.cw * cols + best.cg * (cols - 1);
    best.sg = g;
    best.sw = Math.min((best.gridW - g * (slots - 1)) / slots, best.cw * 1.75);
    best.colH = h - best.ch - best.sh - best.gap * 2;
    return best;
  }

  // How far each covered card shows. `want` are the heights we'd like, `least` the
  // smallest that still work, and the first `down` cards are face-down. A column too
  // tall for the table is squeezed, the face-down cards first.
  function squeeze(want, least, down, room) {
    const out = want.slice();
    let over = want.reduce((x, y) => x + y, 0) - room;
    for (const part of [out.map((_, i) => i).filter((i) => i < down), out.map((_, i) => i).filter((i) => i >= down)]) {
      const slack = part.reduce((n, i) => n + Math.max(0, out[i] - least[i]), 0);
      if (over <= 0 || !slack) continue;
      const share = Math.min(1, over / slack);
      for (const i of part) out[i] -= Math.max(0, out[i] - least[i]) * share;
      over -= slack * share;
    }
    return out;
  }

  const api = { MIN_LABEL, FONT, clamp, em, forgetWidths, sentence, fitWord, fitName, boardSize, squeeze };
  root.KindredLayout = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
