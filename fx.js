/* Decoration: motes that drift behind the cards, a puff when a pile is
 * gathered, and the celebration when a level is cleared. All of it uses the
 * theme's own shapes (see art.js).
 *
 * - calm: every clear. A small bloom of pieces and one ring of light.
 * - perfect: three stars. A fuller bloom and a few twinkling glints.
 * - streak: three perfect levels in a row. A second wave and ring.
 *
 * Reduce Motion turns everything here off. With Ambient effects off, only the
 * ring of light plays.
 */
(() => {
  'use strict';
  const TIERS = { calm: { pieces: 42, waves: 1, glints: 0, rings: 1 }, perfect: { pieces: 72, waves: 1, glints: 14, rings: 1 }, streak: { pieces: 64, waves: 2, glints: 24, rings: 2 } };
  const MOTES = 7;
  const WINS_ONLY = ['confetti', 'sprinkle']; // they pull the eye, so they don't drift by while people read
  const RISING = ['zen', 'neon']; // their lights float up; everything else settles down
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  window.createKindredFx = (backCanvas, frontCanvas) => {
    const back = backCanvas.getContext('2d'), front = frontCanvas.getContext('2d');
    let look = null, dark = false, motes = [], pieces = [], rings = [], glints = [];
    let W = 0, H = 0, frame = 0, last = 0, skip = false;
    const on = { motes: false, particles: true, motion: true };

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = backCanvas.clientWidth; H = backCanvas.clientHeight;
      for (const c of [backCanvas, frontCanvas]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    const up = () => RISING.includes(look.id);
    const mote = (anywhere) => ({
      x: rand(0, W), y: anywhere ? rand(0, H) : up() ? H + 12 : -12, kind: pick(look.pieces.filter((k) => !WINS_ONLY.includes(k))), color: pick(look.petals),
      size: rand(3.5, 7), v: rand(6, 14) * (up() ? -1 : 1), turn: rand(0, 6.3), spin: rand(-0.5, 0.5), phase: rand(0, 6.3), a: rand(0.14, 0.32),
    });

    // ---------- The loop runs only while there is something to draw ----------
    function wake() { if (!frame && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } }
    function tick(now) {
      frame = 0;
      const busy = pieces.length || rings.length || glints.length;
      // Drifting motes alone need only half the frames.
      if (!busy && (skip = !skip)) { if (on.motes) frame = requestAnimationFrame(tick); return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      back.clearRect(0, 0, W, H);
      if (on.motes) motes = motes.map((m) => {
        m.y += m.v * dt; m.x += Math.sin(m.phase + now / 1600) * 7 * dt; m.turn += m.spin * dt;
        put(back, m, m.a);
        return m.y < -14 || m.y > H + 14 ? mote(false) : m;
      });
      front.clearRect(0, 0, W, H);
      if (busy) drawBusy(dt);
      if (on.motes || pieces.length || rings.length || glints.length) frame = requestAnimationFrame(tick);
      else { back.clearRect(0, 0, W, H); front.clearRect(0, 0, W, H); }
    }
    function put(g, p, a, scale = 1) {
      g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.turn);
      if (p.flip !== undefined) g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.flip)));
      window.KindredArt.piece(g, p.kind, p.color, p.size * scale, look.id);
      g.restore();
    }
    function drawBusy(dt) {
      rings = rings.filter((r) => {
        r.t += dt;
        const k = (r.t - r.delay) / 1.7;
        if (k < 0) return true;
        if (k >= 1) return false;
        const e = 1 - (1 - k) ** 3;
        front.globalAlpha = 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.4)) * (1 - k) + 0.12 * (1 - k);
        front.strokeStyle = r.color;
        front.lineWidth = 7 - 5 * k;
        front.beginPath(); front.ellipse(r.x, r.y, 40 + e * r.reach, (40 + e * r.reach) * 0.8, 0, 0, 6.3); front.stroke();
        front.globalAlpha = 1;
        return true;
      });
      pieces = pieces.filter((p) => {
        if ((p.delay -= dt) > 0) return true;
        p.age += dt;
        if (p.age >= p.life) return false;
        p.vx *= Math.exp(-dt * 1.7); p.vy = p.vy * Math.exp(-dt * 1.7) + p.pull * dt;
        p.x += (p.vx + Math.sin(p.phase + p.age * 2.4) * 22) * dt; p.y += p.vy * dt;
        p.turn += p.spin * dt; p.flip += p.roll * dt;
        put(front, p, Math.min(1, (1 - p.age / p.life) * 3), Math.min(1, p.age / 0.18));
        return true;
      });
      glints = glints.filter((s) => {
        if ((s.delay -= dt) > 0) return true;
        s.age += dt;
        if (s.age >= s.life) return false;
        put(front, s, 1, Math.sin(Math.PI * s.age / s.life) ** 2 + 0.01);
        return true;
      });
    }
    function throwPiece(x, y, power, delay, color) {
      const kind = pick(look.pieces), a = rand(-Math.PI * 0.95, -Math.PI * 0.05), v = rand(0.45, 1) * power;
      pieces.push({
        x, y, kind, color: color || pick(look.petals), size: rand(6, 11) * (kind === 'sprinkle' || kind === 'confetti' ? 0.85 : 1),
        vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, pull: up() ? -14 : 150, delay, age: 0, life: rand(2, 3.3),
        turn: rand(0, 6.3), spin: rand(-2.5, 2.5), phase: rand(0, 6.3), flip: 0, roll: kind === 'mote' || kind === 'star' || kind === 'sweet' ? 0 : rand(-3, 3),
      });
    }

    return {
      resize() { resize(); if (look) motes = Array.from({ length: MOTES }, () => mote(true)); },
      setLook(l, isDark) { const fresh = look !== l; look = l; dark = isDark; if (fresh) window.KindredArt.fetchPieces(l); if (fresh) motes = Array.from({ length: MOTES }, () => mote(true)); },
      set({ motes: m, particles, motion }) {
        Object.assign(on, { motes: m && motion, particles, motion });
        if (!motion) { pieces = []; rings = []; glints = []; }
        wake();
      },
      // A pile was gathered: a few pieces lift off it.
      puff(x, y, color) {
        if (!on.motion || !on.particles) return;
        for (let i = 0; i < 12; i++) throwPiece(x + rand(-24, 24), y + rand(-16, 16), 210, 0, i % 3 ? null : color);
        wake();
      },
      celebrate(tier, x, y, color) {
        if (!on.motion) return;
        const t = TIERS[tier];
        for (let r = 0; r < t.rings; r++) rings.push({ x, y, t: 0, delay: r * 0.5, reach: Math.max(W, H) * 0.55, color });
        if (on.particles) {
          for (let w = 0; w < t.waves; w++) for (let i = 0; i < t.pieces; i++) throwPiece(x + rand(-0.36, 0.36) * W, y + rand(-70, 90), rand(260, 560), w * 0.55 + rand(0, 0.4));
          for (let i = 0; i < t.glints; i++) glints.push({ x: rand(0.06, 0.94) * W, y: rand(0.08, 0.85) * H, kind: 'glint', color: dark ? '#f3cf77' : '#e0a63a', size: rand(7, 13), turn: 0, delay: rand(0.2, 1.9), age: 0, life: rand(0.7, 1.2) });
        }
        wake();
      },
      clear() { pieces = []; rings = []; glints = []; },
      wake,
      get busy() { return pieces.length + rings.length + glints.length; },
    };
  };
})();
