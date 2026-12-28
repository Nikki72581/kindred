/* Everything drawn for a theme: the card backs, the little mark on each card
 * face, and the shapes that drift by and celebrate.
 *
 * Backs and marks are SVG, turned into background images. A back is drawn on
 * a 100 x 140 card; only its top edge shows when cards overlap, so each one
 * has something to look at up there too. Celebration shapes are drawn on a
 * canvas around 0,0, about 2 units across. Colors come from looks.js.
 */
(function (root) {
  'use strict';
  const { mix, alpha } = root.KindredLooks || require('./looks.js');
  const TAU = Math.PI * 2;
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
  const url = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

  // A leaf from 0,0 pointing right, with its midrib.
  const leaf = (x, y, turn, size, fill, rib) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><path d="M0 0C5-6 15-6 20 0C15 6 5 6 0 0Z" fill="${fill}"/><path d="M1 0H17" stroke="${rib}" stroke-width=".9" stroke-linecap="round" opacity=".55"/></g>`;

  // ---------- Card backs ----------
  const BACKS = {
    // Dunes under a low sun, the scene from the first deck.
    classic: ([a, b, sun, sage, clay, rust, pale]) => svg(
      `<rect width="100" height="140" fill="${a}"/>
       ${range(12, (i) => `<path d="M0 ${4 + i * 7}Q25 ${-1 + i * 7} 50 ${4 + i * 7}T100 ${4 + i * 7}" fill="none" stroke="${b}" stroke-width="1.6"/>`)}
       <circle cx="66" cy="50" r="21" fill="${pale}" opacity=".35"/><circle cx="66" cy="50" r="13" fill="${sun}"/>
       <path d="M0 82C22 62 42 66 60 78S88 88 100 76V140H0Z" fill="${sage}"/>
       <path d="M0 98C18 90 36 84 58 96S90 106 100 96V140H0Z" fill="${clay}"/>
       <path d="M0 118C26 104 46 108 64 116S92 122 100 114V140H0Z" fill="${rust}"/>
       <path d="M0 98C18 90 36 84 58 96S90 106 100 96M0 118C26 104 46 108 64 116S92 122 100 114" fill="none" stroke="${pale}" stroke-width="1.2" opacity=".55"/>
       <path d="M12 73l4-12 4 12zM20 71l3.500-10 3.500 10z" fill="${rust}" opacity=".75"/>`),

    // A pressed sprig, mirrored top and bottom, with one flower in the middle.
    garden: ([a, b, stem, leafy, bloom, gold, pale]) => {
      const sprig = `<path d="M50 62C49 44 51 24 50 4" fill="none" stroke="${stem}" stroke-width="1.8" stroke-linecap="round"/>
        ${leaf(50, 46, -35, 1.25, leafy, pale)}${leaf(50, 46, -145, 1.25, stem, pale)}${leaf(50, 30, -32, 1.1, stem, pale)}${leaf(50, 30, -148, 1.1, leafy, pale)}${leaf(50, 15, -24, 0.85, leafy, pale)}${leaf(50, 15, -156, 0.85, stem, pale)}
        ${leaf(5, 4, 42, 1.15, stem, pale)}${leaf(5, 4, 12, 1, leafy, pale)}${leaf(95, 4, 138, 1.15, stem, pale)}${leaf(95, 4, 168, 1, leafy, pale)}
        <circle cx="20" cy="38" r="3.200" fill="${bloom}"/><circle cx="80" cy="38" r="3.200" fill="${bloom}"/><circle cx="20" cy="38" r="1.100" fill="${gold}"/><circle cx="80" cy="38" r="1.100" fill="${gold}"/>`;
      return svg(`<rect width="100" height="140" fill="${a}"/><ellipse cx="50" cy="70" rx="43" ry="60" fill="${b}" opacity=".55"/>${sprig}<g transform="rotate(180 50 70)">${sprig}</g>
        ${range(9, (i) => `<ellipse cx="50" cy="58.500" rx="4.600" ry="9.500" fill="${i % 2 ? bloom : mix(bloom, '#ffffff', 0.35)}" transform="rotate(${i * 40} 50 70)"/>`)}
        <circle cx="50" cy="70" r="5.500" fill="${gold}"/><circle cx="48.500" cy="68.500" r="1.800" fill="${pale}" opacity=".6"/>`);
    },

    // Wax-paper stripes and a swirled sweet.
    candy: ([a, b, red, blue, gold, grape, white]) => svg(
      `<rect width="100" height="140" fill="${a}"/>
       ${range(14, (i) => `<path d="M${-60 + i * 18} 150L${40 + i * 18} -10" stroke="${[b, blue, b, gold, b, grape][i % 6]}" stroke-width="${i % 2 ? 2.6 : 8}"/>`)}
       <path d="M22 70L4 56V84ZM78 70L96 56V84Z" fill="${red}"/><path d="M20 70L6 61M20 70L6 70M20 70L6 79M80 70L94 61M80 70L94 70M80 70L94 79" stroke="${white}" stroke-width="1.6" opacity=".7"/>
       <circle cx="50" cy="70" r="31" fill="${white}"/><circle cx="50" cy="70" r="27" fill="${red}"/>
       <g fill="${white}">${range(6, (i) => `<path d="M50 70Q64 60 59 44.500A27 27 0 0 1 71 53Q69 66 50 70Z" transform="rotate(${i * 60} 50 70)"/>`)}</g>
       <circle cx="50" cy="70" r="4" fill="${red}"/><ellipse cx="40" cy="56" rx="8" ry="3.800" fill="#fff" opacity=".5" transform="rotate(-38 40 56)"/>`),

    // A patchwork of pinwheels, stitched along every seam.
    cabin: ([a, rust, gold, green, brick, amber, thread]) => {
      const pin = (x, y, c, d) => range(4, (i) => `<g transform="translate(${x} ${y}) rotate(${i * 90})"><path d="M0 0V-25H25Z" fill="${c}"/><path d="M0 0L25-25V0Z" fill="${d}"/></g>`);
      return svg(`<rect width="100" height="140" fill="${a}"/>
        ${pin(25, 20, rust, a)}${pin(75, 20, green, gold)}${pin(25, 70, gold, green)}${pin(75, 70, brick, a)}${pin(25, 120, green, a)}${pin(75, 120, amber, rust)}
        <g fill="none" stroke="${thread}" stroke-width="1" stroke-dasharray="3.200 2.600" opacity=".85"><path d="M2 0V140M48 0V140M52 0V140M98 0V140M0 -3H100M0 43H100M0 47H100M0 93H100M0 97H100"/></g>
        ${range(6, (i) => `<circle cx="${i % 2 ? 75 : 25}" cy="${20 + 50 * Math.floor(i / 2)}" r="3.200" fill="${thread}"/><circle cx="${i % 2 ? 75 : 25}" cy="${20 + 50 * Math.floor(i / 2)}" r="1.200" fill="${brick}"/>`)}`);
    },

    // One large snowflake on blue ice, with a light fall around it.
    winter: ([a, b, deep, flake, violet, mid, pale]) => {
      const star = (x, y, s, w, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${range(6, (i) => `<path transform="rotate(${i * 60})" d="M0 0V-34M0-12L7-19M0-12L-7-19M0-21L6.500-28M0-21L-6.500-28M0-29L4-34M0-29L-4-34"/>`)}<path d="M0-9L7.800-4.500V4.500L0 9L-7.800 4.500V-4.500Z"/></g>`;
      return svg(`<rect width="100" height="140" fill="url(#i)"/><path d="M0 0L34 0L0 42ZM100 140L60 140L100 92Z" fill="${pale}" opacity=".28"/><path d="M100 0L100 30L70 0ZM0 140L0 112L26 140Z" fill="${violet}" opacity=".35"/>
        <circle cx="50" cy="72" r="43" fill="${deep}" opacity=".30"/><circle cx="50" cy="72" r="43" fill="none" stroke="${flake}" stroke-width="1" opacity=".7"/>
        ${star(50, 72, 1.06, 4.6, alpha(deep, 0.55))}${star(50, 72, 1.06, 2.6, flake)}
        ${star(14, 12, 0.25, 4, flake)}${star(50, 9, 0.2, 4, flake)}${star(86, 12, 0.25, 4, flake)}${star(13, 128, 0.27, 4, flake)}${star(87, 128, 0.27, 4, flake)}
        <g fill="${flake}"><circle cx="32" cy="14" r="1.500"/><circle cx="68" cy="14" r="1.500"/><circle cx="8" cy="34" r="1.300"/><circle cx="92" cy="34" r="1.300"/><circle cx="34" cy="126" r="1.500"/><circle cx="66" cy="126" r="1.500"/></g>`,
      `<linearGradient id="i" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${mid}"/></linearGradient>`);
    },

    // Sand raked around one stone, and a single brushstroke circle.
    zen: ([a, b, ink, stone, , clay, pale]) => {
      // The brush presses hard where it lands and runs dry as it lifts.
      const brush = range(26, (i) => { const t = i / 25, r0 = -2.2 + t * 5.55, r1 = r0 + 0.26, r = 27 - t * 1.6; const p = (q) => `${(50 + Math.cos(q) * r).toFixed(2)} ${(68 + Math.sin(q) * r).toFixed(2)}`; return `<path d="M${p(r0)}A${r} ${r} 0 0 1 ${p(r1)}" stroke-width="${(7.6 - 5.4 * t ** 1.4).toFixed(2)}" />`; });
      return svg(`<rect width="100" height="140" fill="${a}"/>
        <g fill="none" stroke="${b}" stroke-width="1.500">${range(9, (i) => `<circle cx="50" cy="68" r="${36 + i * 6}"/>`)}${range(3, (i) => `<circle cx="50" cy="68" r="${8 + i * 5}" opacity=".7"/>`)}</g>
        <g fill="none" stroke="${pale}" stroke-width=".8" opacity=".8">${range(9, (i) => `<circle cx="50" cy="69" r="${36 + i * 6}"/>`)}</g>
        <g fill="none" stroke="${ink}" stroke-linecap="round">${brush}</g>
        <ellipse cx="51" cy="74" rx="9" ry="3" fill="${ink}" opacity=".22"/><ellipse cx="50" cy="70" rx="8.500" ry="5.800" fill="${stone}"/><ellipse cx="47.500" cy="68" rx="3.600" ry="1.700" fill="${pale}" opacity=".5"/>
        <rect x="80" y="116" width="9" height="11" rx="1.500" fill="${clay}"/><path d="M82.500 119h4M84.500 119v5.500M82.500 124.500h4" stroke="${pale}" stroke-width="1" fill="none"/>`);
    },

    // Neon tubes: each is drawn wide and faint, then thin and bright.
    neon: ([a, b, pink, cyan, violet, gold, deep]) => {
      const tube = (d, c, w = 1.5) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${c}" stroke-width="${w * 5.5}" opacity=".13"/><path d="${d}" stroke="${c}" stroke-width="${w * 2.8}" opacity=".32"/><path d="${d}" stroke="${mix(c, '#ffffff', 0.45)}" stroke-width="${w}"/></g>`;
      const point = (i, r) => `${(50 + Math.sin(i * Math.PI / 5) * r).toFixed(1)} ${(60 - Math.cos(i * Math.PI / 5) * r).toFixed(1)}`;
      const star = 'M' + Array.from({ length: 10 }, (_, i) => point(i, i % 2 ? 9.5 : 22)).join('L') + 'Z';
      return svg(`<rect width="100" height="140" fill="url(#n)"/>
        ${tube('M8 22V14Q8 8 14 8H86Q92 8 92 14V22', cyan, 1.4)}${tube('M22 15H78', pink, 1.2)}
        ${tube(star, pink, 1.7)}
        ${tube('M12 100H88M18 108H82', violet, 1.1)}${tube('M50 94L50 132M36 94L24 132M64 94L76 132', violet, 0.9)}
        ${tube('M8 118V126Q8 132 14 132H86Q92 132 92 126V118', cyan, 1.4)}
        <g fill="${gold}"><circle cx="20" cy="40" r="1.500"/><circle cx="80" cy="44" r="1.500"/><circle cx="24" cy="78" r="1.200"/><circle cx="77" cy="80" r="1.200"/></g>`,
      `<radialGradient id="n" cx=".5" cy=".43" r=".75"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${deep || a}"/></radialGradient>`);
    },
  };
  // Themes with finished artwork (docs/art) have a picture for a back. The drawn one stands behind it until it has loaded.
  // Each lists its pictures for the celebration's shapes; a shape with several takes turns by color.
  const FINISHED = {
    classic: { flower: ['flower-1', 'flower-2', 'flower-3'] },
    candy: { sprinkle: ['sprinkle-1', 'sprinkle-2', 'sprinkle-3'], sweet: ['sweet', 'swirl'] },
    cabin: { maple: ['leaf-1', 'leaf-2'], leaf: ['leaf-3'] },
    garden: { petal: ['daisy-2'], leaf: ['leaf'], daisy: ['daisy'] },
    neon: { star: ['star-1', 'star-2', 'star-3'] },
    winter: { snow: ['flake-1', 'flake-2', 'flake-3'] },
    zen: { lotus: ['lotus-1', 'lotus-2', 'lotus-3'] },
  };
  const finished = (look) => look.id in FINISHED;
  const back = (look, dark) => {
    const drawn = url(BACKS[look.id]((dark ? look.dark : look.light).back));
    return finished(look) ? `url("assets/${look.id}/back-${dark ? 'dark' : 'light'}.webp") center / cover, ${drawn}` : drawn;
  };

  // ---------- The little mark under a word ----------
  const MARKS = {
    classic: (c) => `<path d="M1 7C5 3 8 3 12 5.500S19 8 23 4" fill="none" stroke="${c}" stroke-width="1.700" stroke-linecap="round"/>`,
    garden: (c) => `<path d="M12 8V2M12 6C8 7 5 5.500 4 3C8 2 11 3.500 12 6ZM12 6C16 7 19 5.500 20 3C16 2 13 3.500 12 6Z" fill="${c}" stroke="${c}" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/>`,
    candy: (c) => `<circle cx="12" cy="5" r="3.600" fill="${c}"/><path d="M8.600 5L3.500 1.800V8.200ZM15.400 5L20.500 1.800V8.200Z" fill="${c}" opacity=".75"/><path d="M10.200 3.800Q11.500 2.700 13 3" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>`,
    cabin: (c) => `<path d="M2 3L4.500 7M4.500 3L2 7M7.500 3L10 7M10 3L7.500 7M14 3L16.500 7M16.500 3L14 7M19.500 3L22 7M22 3L19.500 7" stroke="${c}" stroke-width="1.100" stroke-linecap="round"/>`,
    winter: (c) => `<path d="M12 .800V9.200M8.400 2.900L15.600 7.100M15.600 2.900L8.400 7.100" stroke="${c}" stroke-width="1.200" stroke-linecap="round"/><circle cx="3.500" cy="5" r="1" fill="${c}"/><circle cx="20.500" cy="5" r="1" fill="${c}"/>`,
    zen: (c) => `<path d="M14.500 1.900A4 4 0 1 0 16 5" fill="none" stroke="${c}" stroke-width="1.500" stroke-linecap="round"/>`,
    neon: (c) => `<path d="M2 5H22" stroke="${c}" stroke-width="5" opacity=".28" stroke-linecap="round"/><path d="M2 5H22" stroke="${mix(c, '#ffffff', 0.4)}" stroke-width="1.500" stroke-linecap="round"/>`,
  };
  const mark = (look, dark) => url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 10">${MARKS[look.id]((dark ? look.dark : look.light).mark)}</svg>`);

  // ---------- Shapes for the canvas ----------
  const around = (g, n, draw) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i * TAU / n); draw(); g.restore(); } };
  const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const blade = (g, len, w) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -len * 0.3, w, -len * 0.75, 0, -len); g.bezierCurveTo(-w, -len * 0.75, -w, -len * 0.3, 0, 0); g.fill(); };
  const PIECES = {
    confetti(g, c) { g.fillStyle = c; g.fillRect(-0.8, -0.5, 1.6, 1); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-0.8, -0.5, 1.6, 0.35); },
    flower(g, c) { g.fillStyle = c; around(g, 5, () => { g.beginPath(); g.ellipse(0, -0.58, 0.38, 0.46, 0, 0, TAU); g.fill(); }); g.fillStyle = '#f7dd8f'; dot(g, 0, 0, 0.28); },
    daisy(g, c) { g.fillStyle = mix(c, '#ffffff', 0.55); around(g, 9, () => { g.beginPath(); g.ellipse(0, -0.66, 0.19, 0.42, 0, 0, TAU); g.fill(); }); g.fillStyle = '#eab23f'; dot(g, 0, 0, 0.3); },
    petal(g, c) { g.translate(0, 0.8); g.fillStyle = c; blade(g, 1.7, 0.85); g.fillStyle = 'rgba(255,255,255,.25)'; blade(g, 1.2, 0.35); },
    leaf(g, c) { g.translate(0, 1); g.fillStyle = mix(c, '#4f7a35', 0.5); blade(g, 2, 0.75); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0, -0.1); g.lineTo(0, -1.7); g.stroke(); },
    maple(g, c) {
      g.translate(0, 0.5); g.strokeStyle = mix(c, '#2a0f08', 0.35); g.lineWidth = 0.12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 0.7); g.stroke(); g.fillStyle = c;
      for (const [turn, len, w] of [[-1.75, 0.9, 0.42], [1.75, 0.9, 0.42], [-0.85, 1.25, 0.52], [0.85, 1.25, 0.52], [0, 1.55, 0.58]]) { g.save(); g.rotate(turn); blade(g, len, w); g.lineWidth = 0.06; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.8); g.stroke(); g.restore(); }
    },
    sprinkle(g, c) { g.strokeStyle = c; g.lineWidth = 0.55; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.7, 0); g.lineTo(0.7, 0); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 0.13; g.beginPath(); g.moveTo(-0.6, -0.12); g.lineTo(0.5, -0.12); g.stroke(); },
    sweet(g, c) { g.fillStyle = mix(c, '#ffffff', 0.25); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.5, 0); g.lineTo(s * 1.25, -0.55); g.lineTo(s * 1.25, 0.55); g.fill(); } g.fillStyle = c; dot(g, 0, 0, 0.7); g.strokeStyle = '#fff'; g.lineWidth = 0.16; around(g, 3, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.45, -0.2, 0.3, -0.62); g.stroke(); }); },
    snow(g, c) { g.lineCap = 'round'; for (const [w, s] of [[0.34, 'rgba(58,98,126,.35)'], [0.17, c]]) { g.strokeStyle = s; g.lineWidth = w; around(g, 6, () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -1); g.moveTo(0, -0.5); g.lineTo(0.28, -0.78); g.moveTo(0, -0.5); g.lineTo(-0.28, -0.78); g.stroke(); }); } },
    lotus(g, c) { g.translate(0, 0.5); for (const [turn, len, t] of [[-1.15, 1, 0], [1.15, 1, 0], [-0.6, 1.25, 0.2], [0.6, 1.25, 0.2], [0, 1.35, 0.45]]) { g.save(); g.rotate(turn); g.fillStyle = mix(c, '#ffffff', t); blade(g, len, 0.4); g.strokeStyle = 'rgba(150,80,95,.3)'; g.lineWidth = 0.05; g.stroke(); g.restore(); } },
    mote(g, c) { const glow = g.createRadialGradient(0, 0, 0.1, 0, 0, 1); glow.addColorStop(0, alpha(c, 0.95)); glow.addColorStop(0.35, alpha(c, 0.55)); glow.addColorStop(1, alpha(c, 0)); g.fillStyle = glow; g.fillRect(-1, -1, 2, 2); },
    star(g, c) {
      const glow = g.createRadialGradient(0, 0, 0.1, 0, 0, 1.5); glow.addColorStop(0, alpha(c, 0.6)); glow.addColorStop(1, alpha(c, 0)); g.fillStyle = glow; g.fillRect(-1.5, -1.5, 3, 3);
      g.beginPath(); for (let p = 0; p < 10; p++) { const r = p % 2 ? 0.4 : 0.9, a = p * Math.PI / 5; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath();
      g.fillStyle = mix(c, '#ffffff', 0.75); g.fill(); g.strokeStyle = c; g.lineWidth = 0.16; g.lineJoin = 'round'; g.stroke();
    },
    glint(g, c) { g.fillStyle = c; g.beginPath(); for (let p = 0; p < 8; p++) { const r = p % 2 ? 0.16 : 1, a = p * Math.PI / 4; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.fill(); },
  };
  // The celebration's shapes, where a theme has pictures of them. Fetched when the theme is chosen.
  const pictures = {};
  function fetchPieces(look) {
    for (const [kind, files] of Object.entries(FINISHED[look.id] || {})) {
      const key = `${look.id}/${kind}`;
      if (!pictures[key]) pictures[key] = files.map((f) => Object.assign(new Image(), { src: `assets/${look.id}/${f}.webp` }));
    }
  }
  // Draw one piece `size` pixels across its half-width, at the current origin.
  function piece(g, kind, color, size, lookId) {
    const all = pictures[`${lookId}/${kind}`], img = all && all[parseInt(color.slice(1), 16) % all.length];
    g.save(); g.scale(size, size);
    if (img && img.naturalWidth) g.drawImage(img, -1.25, -1.25, 2.5, 2.5); else PIECES[kind](g, color);
    g.restore();
  }

  root.KindredArt = { back, mark, piece, fetchPieces, finished };
  if (typeof module !== 'undefined') module.exports = root.KindredArt;
})(typeof window !== 'undefined' ? window : globalThis);
