/* Sound, made in the browser with no files: paper is filtered noise (a soft
 * brush for a slide, a crisp tick for a flip), piles chime in a pentatonic
 * scale, all through a small room reverb.
 *
 * wake() must run inside a tap, because browsers only start sound then.
 */
(() => {
  'use strict';
  const audio = { ctx: null, muted: false, out: null, verb: null, noise: null };
  function wake() {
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
      case 'deal': for (let i = 0; i < n; i++) paper(t + i * 0.034, 0.05, 1500, 3600, 0.07, 0.8); break;
      case 'win':
        [0, 2, 4, 5, 7].forEach((k, i) => { tone(PENTA[k], t + i * 0.09, 1.8, 0.06); tone(PENTA[k] / 2, t + i * 0.09, 1.4, 0.03, 'triangle'); });
        break;
      case 'sparkle': // over the win chime, for three stars
        [1567.98, 2093, 2637].forEach((f, i) => tone(f, t + 0.5 + i * 0.09, 1.2, 0.016));
        break;
    }
  }

  window.KindredSound = { wake, sfx, get muted() { return audio.muted; }, set muted(m) { audio.muted = m; } };
})();
