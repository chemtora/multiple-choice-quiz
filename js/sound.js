// 効果音。音声ファイルは使わず、その場で合成する。
(function () {
  'use strict';

  let ctx = null, master = null, muted = false, noiseBuffer = null;

  // スマホでは、画面に触れた瞬間にしか音を出し始められない
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  ['pointerdown', 'pointerup', 'keydown'].forEach(e => window.addEventListener(e, unlock, true));

  function envelope(at, dur, vol) {
    const g = ctx.createGain(), t = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(master);
    return { g, t };
  }

  function tone(freq, at, dur, { type = 'square', vol = 0.18, to = 0 } = {}) {
    const { g, t } = envelope(at, dur, vol), o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(at, dur, { vol = 0.4, from = 2000, to = 200 } = {}) {
    const { g, t } = envelope(at, dur, vol), s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuffer; s.loop = true;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(f); f.connect(g); s.start(t); s.stop(t + dur + 0.02);
  }

  const N = { C4: 262, E4: 330, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, C6: 1047, E6: 1319, G6: 1568 };
  const SOUNDS = {
    select() { tone(N.E5, 0, 0.07); tone(N.A5, 0.06, 0.1); },
    bump() { tone(130, 0, 0.09, { to: 80, vol: 0.2 }); },
    sign() { [N.G4, N.C5, N.E5].forEach((f, i) => tone(f, i * 0.05, 0.12, { type: 'triangle', vol: 0.35 })); },
    gate() { noise(0, 0.3, { from: 900, to: 150, vol: 0.35 }); tone(90, 0, 0.3, { to: 50, type: 'triangle', vol: 0.4 }); },
    decide() { tone(N.C5, 0, 0.08); tone(N.G5, 0.08, 0.16); },
    correct() {
      [[N.G5, 0], [N.C6, 0.1], [N.E6, 0.2], [N.G6, 0.3]].forEach(([f, t]) => { tone(f, t, 0.28); tone(f / 2, t, 0.22, { type: 'triangle', vol: 0.25 }); });
      tone(N.C6 * 2, 0.42, 0.5, { type: 'sine', vol: 0.14 });
    },
    fall() { tone(900, 0, 0.75, { to: 90, type: 'triangle', vol: 0.4 }); noise(0.75, 0.25, { from: 500, to: 80, vol: 0.6 }); },
    boulder() { for (let i = 0; i < 6; i++) noise(i * 0.12, 0.13, { from: 320, to: 90, vol: 0.7 }); noise(0.72, 0.3, { from: 900, to: 80, vol: 0.7 }); },
    explode() { tone(700, 0, 0.3, { to: 1500, vol: 0.06 }); noise(0.35, 0.8, { from: 3500, to: 60, vol: 0.8 }); tone(110, 0.35, 0.5, { to: 30, type: 'triangle', vol: 0.6 }); },
    damage() { tone(320, 0, 0.12, { type: 'sawtooth', to: 120 }); tone(240, 0.12, 0.22, { type: 'sawtooth', to: 60 }); },
    gameover() { [N.C5, N.B4, N.A4, N.G4, N.E4, N.C4].forEach((f, i) => tone(f, i * 0.2, 0.3, { type: 'triangle', vol: 0.4 })); },
    clear() {
      const tune = [[N.G4, 0], [N.B4, 0.16], [N.D5, 0.32], [N.G5, 0.48], [N.E5, 0.8], [N.F5, 0.96], [N.D5, 1.12], [N.E5, 1.28], [N.G5, 1.6]];
      tune.forEach(([f, t], i) => {
        const d = i === 8 ? 1.2 : 0.26;
        tone(f * 2, t, d); tone(f * 1.5, t, d, { vol: 0.1 }); tone(f / 2, t, d, { type: 'triangle', vol: 0.35 });
      });
    },
  };

  window.Sound = {
    play(name) { if (ctx && ctx.state === 'running' && !muted) SOUNDS[name](); },
    get muted() { return muted; },
    set muted(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.5; },
  };
})();
