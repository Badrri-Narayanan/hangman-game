/*
 * Sound effects synthesised with the Web Audio API, so there are no audio
 * files to load. The context is created on first use (after a user gesture).
 */
(function (global) {
  "use strict";

  let ctx = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone({ freq, to, type = "sine", start = 0, dur = 0.15, vol = 0.4, attack = 0.005, vibrato, filter }) {
    const c = ensureContext();
    if (!c || muted) return;
    const t0 = c.currentTime + start;

    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);

    if (vibrato) {
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = vibrato.rate;
      depth.gain.value = vibrato.depth;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.05);
    }

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    let node = osc;
    if (filter) {
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = filter;
      osc.connect(lp);
      node = lp;
    }
    node.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ start = 0, dur = 0.15, vol = 0.3, filter = 2000 }) {
    const c = ensureContext();
    if (!c || muted) return;
    const t0 = c.currentTime + start;
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const lp = c.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.value = filter;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(lp).connect(gain).connect(master);
    src.start(t0);
  }

  const SOUNDS = {
    click: () => tone({ freq: 520, type: "square", dur: 0.04, vol: 0.12 }),
    correct: () => {
      tone({ freq: 660, type: "triangle", dur: 0.12, vol: 0.4 });
      tone({ freq: 990, type: "triangle", start: 0.08, dur: 0.2, vol: 0.35 });
    },
    // A wobbly cartoon "boing" going down.
    wrong: () => tone({ freq: 340, to: 70, type: "sawtooth", dur: 0.4, vol: 0.28, filter: 900, vibrato: { rate: 18, depth: 25 } }),
    repeat: () => {
      tone({ freq: 150, type: "square", dur: 0.08, vol: 0.18, filter: 600 });
      tone({ freq: 150, type: "square", start: 0.11, dur: 0.08, vol: 0.18, filter: 600 });
    },
    plop: () => tone({ freq: 160, to: 520, type: "sine", dur: 0.1, vol: 0.35 }),
    pop: () => tone({ freq: 900, to: 1400, type: "sine", dur: 0.06, vol: 0.15 }),
    hint: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone({ freq: f, type: "sine", start: i * 0.06, dur: 0.2, vol: 0.2 })),
    coin: () => {
      tone({ freq: 988, type: "square", dur: 0.08, vol: 0.18 });
      tone({ freq: 1319, type: "square", start: 0.08, dur: 0.25, vol: 0.18 });
    },
    snap: () => {
      noise({ dur: 0.12, vol: 0.5, filter: 2500 });
      tone({ freq: 1200, to: 300, type: "triangle", dur: 0.12, vol: 0.2 });
    },
    win: () => {
      [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: "triangle", start: i * 0.11, dur: 0.16, vol: 0.35 }));
      [1047, 1319, 1568].forEach((f) => tone({ freq: f, type: "triangle", start: 0.5, dur: 0.7, vol: 0.22 }));
    },
    // The classic sad trombone: wah, wah, wah, waaaah.
    lose: () => {
      const notes = [[392, 0, 0.35], [370, 0.4, 0.35], [349, 0.8, 0.35], [330, 1.2, 1.1]];
      notes.forEach(([f, start, dur], i) =>
        tone({
          freq: f,
          to: i === 3 ? f * 0.94 : undefined,
          type: "sawtooth",
          start,
          dur,
          vol: 0.25,
          attack: 0.04,
          filter: 1100,
          vibrato: i === 3 ? { rate: 6, depth: 8 } : undefined
        })
      );
    },
    achievement: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone({ freq: f, type: "sine", start: i * 0.07, dur: 0.3, vol: 0.18 }))
  };

  global.Sfx = {
    play(name) {
      try {
        SOUNDS[name]?.();
      } catch (err) {
        // Audio is a nicety; never let it break the game.
      }
    },
    unlock: ensureContext,
    setMuted(value) {
      muted = Boolean(value);
    },
    isMuted: () => muted
  };
})(window);
