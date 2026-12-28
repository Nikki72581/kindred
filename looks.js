/* Themes: the whole look of the game in one choice.
 *
 * Each theme sets the card faces and edges, the eight category colors, the
 * table and empty slots, and which shapes drift by and celebrate. The card
 * backs and shapes themselves are drawn in art.js. The scenery behind the
 * table is in shared.css (set by data-look on <html>). The ids and names
 * match Untangle's themes. Light and dark are chosen separately.
 *
 * To restyle a theme, change its colors here and run the tests: they check
 * that every word and band is readable (4.5:1 or better) and that no two
 * category colors in a theme look alike.
 */
(function (root) {
  'use strict';

  // ---------- Color helpers ----------
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const alpha = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
  const lum = (h) => rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // Ink for a band: a deep or pale version of its own color when that reads well, else black or white.
  function inkOn(bg) {
    const tries = [mix(bg, '#000000', 0.82), mix(bg, '#ffffff', 0.94), mix(bg, '#000000', 0.92), '#000000', '#ffffff'];
    return tries.find((c) => contrast(bg, c) >= 5) || tries.sort((a, b) => contrast(bg, b) - contrast(bg, a))[0];
  }

  // ---------- Themes ----------
  // tones: eight category colors, in the order core.js deals them.
  // face: top and bottom of a card. line: its outline. edge: its paper thickness.
  // slot/slotLine: an empty slot. mat: the table. mystery: the ? ? ? band.
  const tones = (s) => s.split(' ');
  const LOOKS = [
    {
      id: 'classic', name: 'Classic Paper', description: 'Ivory cards and paper dunes', radius: 10,
      pieces: ['confetti', 'flower'], petals: tones('#df8768 #a497c0 #eba65d #c5688b #7eaea3 #f2c9a0'),
      light: {
        face: ['#fffdf8', '#fbf3e6'], line: '#dccfbb', edge: '#d6c5aa', ink: '#35322d', mark: '#c9a573',
        slot: 'rgba(122,98,64,.07)', slotLine: '#a3906f', mat: 'rgba(150,118,76,.10)', mystery: '#4a4540', shade: 'rgba(90,65,40,.22)',
        back: ['#ead9bd', '#d9c19a', '#eba65d', '#7eaea3', '#d98a5f', '#b9664a', '#fffaf1'],
        tones: tones('#7eb3a4 #eba04a #b08fd0 #cf6040 #2b5b50 #5f97cc #a53d69 #e2d27c'),
      },
      dark: {
        face: ['#3f5663', '#334854'], line: '#66808c', edge: '#0f1c24', ink: '#f3eee5', mark: '#c9a45c',
        slot: 'rgba(0,0,0,.18)', slotLine: '#85786a', mat: 'rgba(0,0,0,.20)', mystery: '#11100e', shade: 'rgba(0,0,0,.5)',
        back: ['#4a4036', '#5b4e40', '#c98a4a', '#4f7d73', '#a1603f', '#7d4433', '#6d5f4f'],
        tones: tones('#86bdae #e0964a #ac8bcc #cc6042 #35695d #5d93c6 #b04f78 #dccb78'),
      },
    },
    {
      id: 'garden', name: 'Garden', description: 'Pressed flowers on a felt table', radius: 12,
      pieces: ['petal', 'leaf', 'daisy'], petals: tones('#f2a2b4 #8fb26a #fffaf0 #c98ad6 #a9c787 #f0c24f'),
      light: {
        face: ['#fffffa', '#f5f8e9'], line: '#bccb9f', edge: '#a9bd88', ink: '#2b3623', mark: '#7ea85d',
        slot: 'rgba(84,118,52,.08)', slotLine: '#7d955f', mat: 'rgba(104,140,70,.12)', mystery: '#3b4631', shade: 'rgba(52,74,34,.24)',
        back: ['#dfebc9', '#c6d9a6', '#6f9a52', '#8fb26a', '#f2a2b4', '#f0c24f', '#fbfdf2'],
        tones: tones('#90bd5f #f0bd45 #b58cda #d4533d #31593a #7db1dc #ee95b4 #96633a'),
      },
      dark: {
        face: ['#44543d', '#374531'], line: '#6b8360', edge: '#131a11', ink: '#eaf2de', mark: '#7fa463',
        slot: 'rgba(0,0,0,.18)', slotLine: '#73896a', mat: 'rgba(0,0,0,.20)', mystery: '#0f140d', shade: 'rgba(0,0,0,.5)',
        back: ['#2f4530', '#3c5839', '#7aa05f', '#5c8a52', '#c27f92', '#c9a044', '#5b7a52'],
        tones: tones('#8bb55e #e0b046 #ab85cd #cb553f #3f7049 #74a5cf #dd87a5 #9c6c44'),
      },
    },
    {
      id: 'candy', name: 'Candy Shop', description: 'Striped wrappers and sweet colors', radius: 16,
      pieces: ['sprinkle', 'sweet'], petals: tones('#e2496f #3aa6d0 #f29a2e #7d5cc6 #2fa27a #f5a3b8'),
      light: {
        face: ['#ffffff', '#fff4f7'], line: '#f0b7c7', edge: '#e497ad', ink: '#4a2533', mark: '#ec7f9d',
        slot: 'rgba(214,84,122,.08)', slotLine: '#c77a92', mat: 'rgba(232,120,152,.12)', mystery: '#5a3550', shade: 'rgba(140,50,85,.22)',
        back: ['#fff7f9', '#f3849f', '#e2496f', '#7cc6e4', '#f5c25e', '#a990e0', '#ffffff'],
        tones: tones('#74d3b0 #ffab3d #a685e6 #de3c5c #1d7370 #6fc0ee #f79ac2 #f5e06c'),
      },
      dark: {
        face: ['#513b47', '#432f3a'], line: '#835d6f', edge: '#1b1217', ink: '#fbe9f0', mark: '#d17a95',
        slot: 'rgba(0,0,0,.18)', slotLine: '#99707f', mat: 'rgba(0,0,0,.18)', mystery: '#150d12', shade: 'rgba(0,0,0,.5)',
        back: ['#5d3f4c', '#a8566c', '#d0607e', '#4f8aa3', '#b48d45', '#7a67a8', '#d9bcc8'],
        tones: tones('#6cc7a6 #f0a13e #a084d9 #d94a67 #2a807b #66b3de #ea8fb5 #e8d368'),
      },
    },
    {
      id: 'cabin', name: 'Woodland Cabin', description: 'Patchwork quilts by the fire', radius: 8,
      pieces: ['maple', 'leaf'], petals: tones('#b23a22 #f2b63c #dd5f26 #c98a4b #9c2f22 #e2a33f'),
      light: {
        face: ['#fdf6e9', '#f5e8d1'], line: '#c9a77d', edge: '#a87f55', ink: '#3a291c', mark: '#b4562f',
        slot: 'rgba(96,58,26,.12)', slotLine: '#94704a', mat: 'rgba(112,70,34,.14)', mystery: '#43301f', shade: 'rgba(76,44,18,.30)',
        back: ['#f3e3c8', '#a8452b', '#dd9f3c', '#4c6b48', '#7d3b2a', '#cf7a3f', '#fbf1de'],
        tones: tones('#94ab66 #e3a236 #b187b5 #c44f2a #2f4f3a #5c92b8 #8a2c38 #dccb9a'),
      },
      dark: {
        face: ['#4f3e33', '#413229'], line: '#80634d', edge: '#17100b', ink: '#f6eadb', mark: '#cf7a4e',
        slot: 'rgba(0,0,0,.22)', slotLine: '#8f7459', mat: 'rgba(0,0,0,.22)', mystery: '#120c08', shade: 'rgba(0,0,0,.55)',
        back: ['#6b5540', '#8c3d28', '#b07f33', '#46603f', '#5d2d20', '#a15f33', '#7d654c'],
        tones: tones('#93a96a #d99b38 #b187b3 #c9573a #44694c #5d93ba #a14048 #d8c793'),
      },
    },
    {
      id: 'winter', name: 'Winter Frost', description: 'Snowflakes on frosted cards', radius: 12,
      pieces: ['snow', 'mote'], petals: tones('#ffffff #a9cfe0 #cfe6f1 #8db8cc #e6e3f7 #ffffff'),
      light: {
        face: ['#ffffff', '#eaf4f9'], line: '#aecbd8', edge: '#93b7c7', ink: '#22333f', mark: '#6ba3bf',
        slot: 'rgba(72,124,150,.08)', slotLine: '#6f95a7', mat: 'rgba(110,160,186,.14)', mystery: '#334655', shade: 'rgba(40,84,108,.24)',
        back: ['#d7ebf4', '#a7cfe2', '#5f9dbc', '#ffffff', '#b9b6e2', '#84b7cf', '#f6fbfd'],
        tones: tones('#7fd0c8 #f2c873 #ada6ea #c33f69 #1f5263 #65a3e0 #6a4f9e #c9d8e2'),
      },
      dark: {
        face: ['#394c59', '#2e3e49'], line: '#5f7c8c', edge: '#10171c', ink: '#eaf4fa', mark: '#8fc0d8',
        slot: 'rgba(0,0,0,.20)', slotLine: '#75909e', mat: 'rgba(0,0,0,.20)', mystery: '#0c1216', shade: 'rgba(0,0,0,.5)',
        back: ['#2d4857', '#3d6175', '#8fc3da', '#d8eef7', '#7672ab', '#5c8aa1', '#547184'],
        tones: tones('#76c4bd #e8bd6a #ac9fe0 #cc4c75 #2f6b80 #5597d6 #7a5fb0 #c3d2dc'),
      },
    },
    {
      id: 'zen', name: 'Zen Stone', description: 'Raked sand and a brushed circle', radius: 6,
      pieces: ['lotus', 'mote'], petals: tones('#f3c6cf #d2b77e #9cb8a6 #e7a9b8 #f7dcd2 #b9a888'),
      light: {
        face: ['#fffdf7', '#f6f1e5'], line: '#cdc3ad', edge: '#b8ac92', ink: '#2f2e2a', mark: '#8a7a5a',
        slot: 'rgba(98,86,60,.07)', slotLine: '#94886d', mat: 'rgba(140,124,90,.10)', mystery: '#3d3b36', shade: 'rgba(70,60,40,.22)',
        back: ['#ece3cf', '#cbbd9e', '#3a3833', '#8b877b', '#6f9488', '#b4562b', '#f8f3e7'],
        tones: tones('#93bba4 #dca45c #b49fc9 #b5573c #39584c #6697bd #8e4560 #d6cb9c'),
      },
      dark: {
        face: ['#47443d', '#3a3731'], line: '#6b6657', edge: '#151412', ink: '#f2ede1', mark: '#a89878',
        slot: 'rgba(0,0,0,.18)', slotLine: '#85806f', mat: 'rgba(0,0,0,.18)', mystery: '#11110f', shade: 'rgba(0,0,0,.5)',
        back: ['#47443c', '#6a6455', '#e6dcc4', '#24231f', '#6f9488', '#c07a52', '#5d584c'],
        tones: tones('#92b9a2 #d39f5b #b09ac4 #bd6146 #486d5f #6393ba #a05672 #cfc496'),
      },
    },
    {
      // Lit signs on dark glass, in light mode too. The bands are dark and their lettering glows.
      id: 'neon', name: 'Neon', description: 'Dark glass with glowing letters', radius: 12, glow: true,
      pieces: ['star', 'mote'], petals: tones('#ff3d9a #1fc8e3 #a855f7 #f5b70f #2fd36b #ff7a2f'),
      light: {
        face: ['#241d45', '#1a1536'], line: '#8f7bff', edge: '#0f0b22', ink: '#f6f3ff', mark: '#ff5fc1',
        slot: 'rgba(80,60,170,.10)', slotLine: '#7a62c9', mat: 'rgba(84,60,180,.12)', mystery: '#0c0919', shade: 'rgba(50,25,120,.34)',
        back: ['#1d163d', '#2c2160', '#ff4fb4', '#2fd6f5', '#a98bff', '#ffd257', '#120d28'],
        tones: tones('#2ff0c0 #ffa51f #b58cff #ff5a3c #5be35a #3fa9ff #ff5fc8 #f6f36a'),
      },
      dark: {
        face: ['#17122f', '#100c22'], line: '#7b66f0', edge: '#05040c', ink: '#f6f3ff', mark: '#ff5fc1',
        slot: 'rgba(120,90,255,.07)', slotLine: '#8d78e0', mat: 'rgba(120,90,255,.07)', mystery: '#05040b', shade: 'rgba(0,0,0,.6)',
        back: ['#140f2c', '#231a4e', '#ff4fb4', '#2fd6f5', '#a98bff', '#ffd257', '#0c0919'],
        tones: tones('#2ff0c0 #ffa51f #b58cff #ff5a3c #5be35a #3fa9ff #ff5fc8 #f6f36a'),
      },
    },
  ];
  const lookById = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0];

  // High contrast bands: the Okabe-Ito colors, told apart with every common
  // kind of color blindness. The fifth is near-black, or white in dark mode.
  const CONTRAST = { light: tones('#009e73 #e69f00 #cc79a7 #d55e00 #1a1a1a #56b4e9 #0072b2 #f0e442'), dark: tones('#009e73 #e69f00 #cc79a7 #d55e00 #ffffff #56b4e9 #0072b2 #f0e442') };

  // What one category color looks like: band fill, its lettering, its outline.
  // glow is a shadow for neon's lettering and edges.
  function band(look, dark, highContrast, tone) {
    const skin = dark ? look.dark : look.light;
    const c = highContrast ? CONTRAST[dark || look.glow ? 'dark' : 'light'][tone] : skin.tones[tone];
    if (look.glow && !highContrast) return { bg: mix(c, '#0b0818', 0.84), ink: mix(c, '#ffffff', 0.35), line: c, glow: c };
    return { bg: c, ink: inkOn(c), line: c, glow: '' };
  }
  function mysteryBand(look, dark) {
    const bg = (dark ? look.dark : look.light).mystery;
    return { bg, ink: '#fff6e6', line: look.glow ? '#d9ccff' : dark ? '#9b9184' : bg, glow: look.glow ? '#b9a8ff' : '' };
  }

  const api = { LOOKS, lookById, band, mysteryBand, rgb, mix, alpha, contrast, CONTRAST };
  root.KindredLooks = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
