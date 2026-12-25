/* Synthesised room tone and mechanical cues. Silent until switched on. */
export function createSound() {
  let ctx, master, on = false;
  const noise = (sec) => {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  const start = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const src = ctx.createBufferSource(); src.buffer = noise(4); src.loop = true;       // fans
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520;
    const g = ctx.createGain(); g.gain.value = 0.09; src.connect(lp).connect(g).connect(master); src.start();
    [[118, 0.012], [236.8, 0.006], [59.4, 0.02]].forEach(([f, v]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = f; og.gain.value = v; o.connect(og).connect(master); o.start();
    });
  };
  const burst = (freq, q, dur, vol, delay = 0, to = freq) => {
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(dur + 0.05); f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
  };
  const beep = (f, dur, vol) => {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(0.0001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  };
  const cues = {
    unlock: () => { burst(2400, 4, 0.03, 0.5); burst(700, 3, 0.09, 0.6, 0.12); },
    door: () => burst(260, 2, 1.5, 0.12, 0, 520),
    slide: () => { burst(900, 1, 0.8, 0.13, 0, 1500); burst(500, 3, 0.07, 0.6, 0.86); },
    lid: () => burst(420, 3, 0.09, 0.4, 0.82),
    key: () => burst(1900 + Math.random() * 900, 2, 0.028, 0.22),
    beep: () => beep(1320, 0.07, 0.035)
  };
  return {
    toggle() {
      if (!ctx) start();
      on = !on; ctx.resume();
      master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.12);
      return on;
    },
    play(name) { if (on) cues[name]?.(); }
  };
}
