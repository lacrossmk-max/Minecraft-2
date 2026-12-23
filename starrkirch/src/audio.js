// Klang: Wind, Voegel, Schritte, Motor - alles synthetisch erzeugt
export class Audio {
  constructor() { this.off = false; }
  wake() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), m = this.m = c.createGain(); m.gain.value = this.off ? 0 : .7; m.connect(c.destination);
      const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .03; d[i] = b * 6; }
      const s = c.createBufferSource(); s.buffer = n; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; this.wind = c.createGain(); this.wind.gain.value = .05; s.connect(f).connect(this.wind).connect(m); s.start();
      this.e1 = c.createOscillator(); this.e2 = c.createOscillator(); this.e1.type = 'sawtooth'; this.e2.type = 'square'; const ef = this.ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 300; this.eg = c.createGain(); this.eg.gain.value = 0; this.e1.connect(ef); this.e2.connect(ef); ef.connect(this.eg).connect(m); this.e1.start(); this.e2.start();
    } catch { this.c = null; }
  }
  mute(v) { this.off = v; if (this.m) this.m.gain.value = v ? 0 : .7; }
  burst(freq, q, g, dur) { const c = this.c; if (!c) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(a).connect(this.m); s.start(t, Math.random()); s.stop(t + dur); }
  foot(run) { this.burst(380 + Math.random() * 260, .8, run ? .5 : .28, .11); }
  kick() { this.burst(160, 1.2, 1.2, .14); }
  engine(v, on, thr = 0) { if (!this.c) return; const g = v < 1 ? 0 : v % 9 / 9, f = on ? 34 + g * 48 + Math.min(20, v) + Math.abs(thr) * 9 : 30, t = this.c.currentTime; this.e1.frequency.setTargetAtTime(f, t, .08); this.e2.frequency.setTargetAtTime(f * .5, t, .08); this.ef.frequency.setTargetAtTime(220 + v * 14 + Math.abs(thr) * 260, t, .1); this.eg.gain.setTargetAtTime(on ? .05 + Math.abs(thr) * .05 : 0, t, .12); }
  ambient(day, dt) {
    if (!this.c) return; this.wt = (this.wt || 0) + dt; this.wind.gain.setTargetAtTime(.05 + .035 * Math.sin(this.wt * .37) + .02 * Math.sin(this.wt * 1.1), this.c.currentTime, .5);
    this.bt = (this.bt ?? 2) - dt; if (this.bt > 0) return; this.bt = day > .5 ? .8 + Math.random() * 4 : 1.2; const c = this.c, t0 = c.currentTime, n = day > .5 ? 2 + (Math.random() * 5 | 0) : 3, base = day > .5 ? 2600 + Math.random() * 2200 : 4300, pan = c.createStereoPanner(); pan.pan.value = Math.random() * 2 - 1; pan.connect(this.m);
    for (let i = 0; i < n; i++) { const o = c.createOscillator(), g = c.createGain(), t = t0 + i * (day > .5 ? .13 : .05); o.frequency.setValueAtTime(base * (1 + Math.random() * .25), t); if (day > .5) o.frequency.exponentialRampToValueAtTime(base * (.8 + Math.random() * .5), t + .09); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(day > .5 ? .018 : .006, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + (day > .5 ? .11 : .035)); o.connect(g).connect(pan); o.start(t); o.stop(t + .13); }
  }
}
