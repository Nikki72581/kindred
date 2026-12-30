// Words on cards must stay big enough to read, and inside the card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// The real lettering is measured in the browser; here every letter is 0.47 em, a little wider than average.
globalThis.document = { createElement: () => ({ getContext: () => ({ font: '', measureText: (t) => ({ width: t.length * 47 }) }) }) };
globalThis.window = globalThis;
require('../words.js'); require('../library.js');
const F = require('../layout.js');
const words = [...new Set(globalThis.KINDRED_LIBRARY.flatMap((c) => c.words))].map(F.sentence);
const PHONES = [[56, 14], [62.4, 15.6], [66.8, 16.7], [74, 18.5]]; // card width and lettering, from 320 to 430 px

test('a long word on an uncovered card is never smaller than on a covered one', () => {
  for (const [cw, label] of PHONES) for (const w of words) {
    const open = F.fitWord(w, cw - 12, label, F.OPEN_LINE), covered = F.fitWord(w, cw - 12, label);
    assert.ok(open.size >= covered.size - 1e-9, `${w} at ${cw}`);
    assert.ok(open.lines.length <= 2, w);
  }
});

test("a pile's last word fits above its count", () => {
  for (const [cw, label] of PHONES) for (const w of words) for (const large of [1, 1.12]) {
    const room = cw * 1.35 * 0.27, fit = F.fitLine(w, cw - 12, label * large, room);
    assert.ok(fit.lines.length * fit.size * 1.04 <= room * 1.05, `${w} at ${cw}`);
    assert.ok(!fit.lines[0].endsWith('-'), `${w} is broken on a pile`);
  }
});
