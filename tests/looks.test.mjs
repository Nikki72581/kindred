// Run: node tests/looks.test.mjs
// Checks that every theme is readable, light and dark: words on cards, names
// on bands, and category colors that don't look alike.
import { createRequire } from 'module';
const T = createRequire(import.meta.url)('../looks.js');
let fail = 0, low = 99, near = 99;
const bad = (...a) => { fail++; console.log('FAIL', ...a); };

// OKLab distance x 100. About 2 is just noticeable; 9 is clearly another color.
function lab(h) {
  const [r, g, b] = T.rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const apart = (a, b) => { const x = lab(a), y = lab(b); return 100 * Math.hypot(...x.map((v, i) => v - y[i])); };

const ids = ['classic', 'garden', 'candy', 'cabin', 'winter', 'zen', 'neon'];
if (T.LOOKS.map((l) => l.id).join() !== ids.join()) bad('theme ids must match Untangle');
for (const look of T.LOOKS) for (const dark of [false, true]) {
  const skin = dark ? look.dark : look.light, name = `${look.id} ${dark ? 'dark' : 'light'}`;
  const read = (a, b, what) => { const c = T.contrast(a, b); low = Math.min(low, c); if (c < 4.5) bad(name, what, c.toFixed(2)); };
  for (const face of skin.face) read(skin.ink, face, 'words on a card');
  const m = T.mysteryBand(look, dark);
  read(m.ink, m.bg, 'mystery band');
  for (const hc of [false, true]) {
    const bands = [0, 1, 2, 3, 4, 5, 6, 7].map((t) => T.band(look, dark, hc, t));
    bands.forEach((b, i) => {
      read(b.ink, b.bg, `band ${i}${hc ? ' high contrast' : ''}`);
      for (let j = 0; j < i; j++) {
        const d = apart(b.line, bands[j].line);
        near = Math.min(near, d);
        if (d < 9) bad(name, `bands ${j} and ${i} look alike`, d.toFixed(1), bands[j].line, b.line);
      }
    });
  }
}
console.log(`Themes: lowest contrast ${low.toFixed(2)}:1, closest two bands ${near.toFixed(1)} apart.`);
process.exit(fail ? 1 : 0);
