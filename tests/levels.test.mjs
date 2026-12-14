// Run: node tests/levels.test.mjs
// Checks the word bank and that the first 120 levels and a year of daily
// decks all deal a winnable game.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(fs.readFileSync(new URL('../words.js', import.meta.url), 'utf8'));
const K = require('../core.js');
const bank = globalThis.KINDRED_WORDS;
let fail = 0;
const seen = new Map();
for (const c of bank) {
  if (c.words.length < 6) { console.log('too few words:', c.name); fail++; }
  for (const w of c.words) {
    if (seen.has(w)) { console.log('duplicate word', w, 'in', c.name, 'and', seen.get(w)); fail++; }
    seen.set(w, c.name);
    if (w.length > 11) { console.log('too long:', w); fail++; }
  }
}
const t0 = Date.now();
let maxAttempt = 0, worst = 0;
for (let lv = 1; lv <= 120; lv++) {
  const a = Date.now();
  const L = K.buildLevel(bank, K.levelSpec(lv), lv);
  maxAttempt = Math.max(maxAttempt, L.attempt);
  worst = Math.max(worst, Date.now() - a);
}
for (let d = 0; d < 365; d++) {
  const key = new Date(Date.UTC(2027, 0, 1) + d * 864e5).toISOString().slice(0, 10);
  K.buildLevel(bank, K.dailySpec(), K.hashString(key));
}
console.log(`${bank.length} categories, ${seen.size} words. Levels ok in ${Date.now() - t0} ms (slowest ${worst} ms, most redeals ${maxAttempt}).`);
process.exit(fail ? 1 : 0);
