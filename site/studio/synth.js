/* Accompaniment engine for the Music studio: tanpura, harmonium, bansuri, tabla, dholak, manjira and kartal,
   all made with the Web Audio API (no samples to download), playing a taal theka and a sargam melody at any Sa and tempo.
   The same scheduler drives live playback (AudioContext) and export (OfflineAudioContext).
   window.SPSynth = {Engine, SEMI}   Swar codes as in site/studio/music.js. */
(function () {
  "use strict";
  const SEMI = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
  const ksCache = new Map();

  /* Karplus-Strong plucked string with a little jawari buzz, for the tanpura */
  function ksBuffer(ctx, f, secs) {
    const key = ctx.sampleRate + ":" + f.toFixed(2);
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate, n = Math.floor(sr * secs), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    const N = Math.max(2, Math.round(sr / f)); const line = new Float32Array(N);
    for (let i = 0; i < N; i++) line[i] = Math.random() * 2 - 1;
    let p = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const cur = line[p], nx = line[(p + 1) % N];
      let v = 0.4985 * (cur + nx) + 0.0015 * prev;
      v = v + 0.06 * Math.tanh(4 * v) - 0.06 * v;            // jawari: soft buzz
      line[p] = v; prev = cur; d[i] = cur; p = (p + 1) % N;
    }
    let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= (mx || 1);
    ksCache.set(key, b); return b;
  }
  let noiseBuf = null;
  function noise(ctx) {
    if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf = b;
  }
  function env(g, t, a, peak, dec, sus, end) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), t + a + dec);
    if (end) { g.gain.setValueAtTime(Math.max(0.0001, sus), end); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08) }
  }
  function tone(ctx, out, type, f, t, dur, peak, decay) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out); o.start(t); o.stop(t + Math.max(dur, decay) + 0.05);
    return o;
  }
  function hit(ctx, out, t, f1, f2, q, peak, decay) {
    const s = ctx.createBufferSource(); s.buffer = noise(ctx);
    const bp = ctx.createBiquadFilter(); bp.type = f2 ? "bandpass" : "lowpass"; bp.frequency.value = f1; bp.Q.value = q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    s.connect(bp).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.02);
  }

  /* ---------- drum strokes (tabla / dholak / pakhawaj) ---------- */
  function strokes(kind) {
    const dh = kind === "dholak";
    return {
      na(ctx, o, t, sa, v) { const f = dh ? sa * 2.2 : sa * 2; [[1, .9, .45], [2, .45, .3], [3, .25, .22], [4, .12, .15]].forEach(([h, a, d]) => tone(ctx, o, "sine", f * h, t, 0, a * v * .5, d)); hit(ctx, o, t, 4500, 1, 1.2, .25 * v, .02) },
      tin(ctx, o, t, sa, v) { const f = dh ? sa * 2.2 : sa * 2; [[1, 1, .8], [2, .25, .4]].forEach(([h, a, d]) => tone(ctx, o, "sine", f * h, t, 0, a * v * .45, d)) },
      tun(ctx, o, t, sa, v) { tone(ctx, o, "sine", (dh ? sa * 1.1 : sa), t, 0, .5 * v, .9) },
      te(ctx, o, t, sa, v) { hit(ctx, o, t, 3000, 1, 2, .35 * v, .05); tone(ctx, o, "sine", sa * 4, t, 0, .08 * v, .06) },
      ge(ctx, o, t, sa, v) {
        const os = ctx.createOscillator(), g = ctx.createGain(); os.type = "sine";
        const f0 = dh ? 70 : 85; os.frequency.setValueAtTime(f0 * .85, t); os.frequency.exponentialRampToValueAtTime(f0 * 1.25, t + .18); os.frequency.exponentialRampToValueAtTime(f0 * 1.15, t + .6);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9 * v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + (dh ? .5 : .75));
        os.connect(g).connect(o); os.start(t); os.stop(t + .8);
        if (dh) hit(ctx, o, t, 180, 0, .7, .5 * v, .12);
      },
      ka(ctx, o, t, sa, v) { hit(ctx, o, t, 320, 0, .8, .7 * v, .07) }
    };
  }
  const BOL = { dha: ["na", "ge"], dhin: ["tin", "ge"], dhi: ["tin", "ge"], din: ["tin", "ge"], na: ["na"], ta: ["na"], tin: ["tin"], ti: ["te"], tu: ["tun"], tun: ["tun"], ge: ["ge"], ga: ["ge"], ghe: ["ge"], ka: ["ka"], ke: ["ka"], kat: ["ka"], ki: ["ka"], ra: ["te"], te: ["te"], di: ["tin"], ne: ["na"] };
  function bolStrokes(bol) {
    if (!bol || bol === "-") return [];
    const parts = bol.match(/[A-Z][a-z]*/g) || [bol];
    return parts.map(p => BOL[p.toLowerCase()] || ["te"]);
  }

  /* ---------- melody voices ---------- */
  function harmoniumNote(ctx, out, f, t, dur, v) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = Math.min(5200, f * 9); lp.Q.value = .4;
    const end = t + Math.max(.08, dur - .03);
    env(g, t, .035, .2 * v, .12, .15 * v, end);
    [["sawtooth", 1, 0], ["sawtooth", 1, 6], ["square", .5, -3]].forEach(([type, mult, cents], i) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mult; o.detune.value = cents;
      const og = ctx.createGain(); og.gain.value = i === 2 ? .35 : .5; o.connect(og).connect(lp); o.start(t); o.stop(end + .12);
    });
    lp.connect(g).connect(out);
  }
  function fluteNote(ctx, out, f, t, dur, v) {
    const g = ctx.createGain(), end = t + Math.max(.1, dur - .02);
    env(g, t, .07, .22 * v, .1, .17 * v, end);
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.value = f * 2; const g2 = ctx.createGain(); g2.gain.value = .12;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = f * .006; lfo.connect(lg).connect(o.frequency); lg.connect(o2.frequency);
    o.connect(g); o2.connect(g2).connect(g);
    const s = ctx.createBufferSource(); s.buffer = noise(ctx); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 2; bp.Q.value = 2; const ng = ctx.createGain(); ng.gain.value = .05;
    s.connect(bp).connect(ng).connect(g);
    g.connect(out); [o, o2, lfo].forEach(x => { x.start(t); x.stop(end + .12) }); s.start(t, Math.random() * .5); s.stop(end + .12);
  }
  function manjira(ctx, out, t, open, v) {
    const g = ctx.createGain(); const dec = open ? 1.3 : .12;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16 * v, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + dec);
    [2093, 3157, 4720, 5960, 7400].forEach((f, i) => { const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * (1 + (Math.random() - .5) * .01); const og = ctx.createGain(); og.gain.value = 1 / (i + 1.5); o.connect(og).connect(g); o.start(t); o.stop(t + dec + .05) });
    hit(ctx, g, t, 8000, 1, 1, .3, .03); g.connect(out);
  }
  function kartal(ctx, out, t, strong, v) { hit(ctx, out, t, 2400, 1, 3, (strong ? .45 : .28) * v, .05); hit(ctx, out, t + .012, 6500, 1, 4, .18 * v, .12) }

  /* ---------- the engine ---------- */
  class Engine {
    constructor() {
      this.sa = 138.6; this.bpm = 96; this.taal = null; this.melody = []; this.loopMelody = true;
      this.parts = { tanpura: { on: true, vol: .5 }, harmonium: { on: true, vol: .6 }, flute: { on: false, vol: .5 }, tabla: { on: true, vol: .8 }, dholak: { on: false, vol: .8 }, manjira: { on: true, vol: .5 }, kartal: { on: false, vol: .4 } };
      this.ctx = null; this.timer = null; this.onBeat = null; this.playing = false;
    }
    freq(code, oct) { return this.sa * Math.pow(2, (SEMI[code] + 12 * (oct || 0)) / 12) }
    /* schedule beats [b0,b1) starting at audio time t0 (beat 0 = t0) into destination nodes */
    schedule(ctx, outs, t0, b0, b1) {
      const spb = 60 / this.bpm, P = this.parts, T = this.taal;
      const mlen = this.melody.length;
      for (let b = b0; b < b1; b++) {
        const t = t0 + b * spb;
        if (T) {
          const m = b % T.matras, bol = T.theka[m];
          let acc = 0, vib = 0; for (; vib < T.vibhag.length; vib++) { if (m < acc + T.vibhag[vib]) break; acc += T.vibhag[vib] }
          const first = m === acc, mark = T.marks[vib], vel = m === 0 ? 1 : first ? .85 : .7;
          ["tabla", "dholak"].forEach(k => {
            if (!P[k].on) return; const st = strokes(k), groups = bolStrokes(bol);
            groups.forEach((g, gi) => g.forEach(s => st[s](ctx, outs[k], t + gi * spb / groups.length, this.sa, vel)));
          });
          if (P.manjira.on && first) manjira(ctx, outs.manjira, t, mark !== "0", m === 0 ? 1 : .8);
          if (P.manjira.on && !first && T.matras <= 8) manjira(ctx, outs.manjira, t, false, .5);
          if (P.kartal.on) { kartal(ctx, outs.kartal, t, first, 1); if (T.matras <= 8) kartal(ctx, outs.kartal, t + spb / 2, false, .6) }
          if (this.onBeat && ctx instanceof AudioContext) { const d = (t - ctx.currentTime) * 1000; setTimeout(() => this.onBeat(b, m), Math.max(0, d)) }
        }
        if (P.tanpura.on && b % Math.max(1, Math.round(1.25 / spb)) === 0) {
          const cyc = Math.floor(b / Math.max(1, Math.round(1.25 / spb))) % 4, f = [this.sa * (this.noPa ? 2 ** (5 / 12) : 2 ** (7 / 12)) / 2, this.sa, this.sa, this.sa / 2][cyc];
          const s = ctx.createBufferSource(); s.buffer = ksBuffer(ctx, f, 5); const g = ctx.createGain(); g.gain.value = .5; s.connect(g).connect(outs.tanpura); s.start(t); s.stop(t + 5);
        }
        if (mlen && (P.harmonium.on || P.flute.on)) {
          if (!this.loopMelody && b >= mlen) continue;
          const tk = this.melody[b % mlen]; if (!tk) continue;
          const n = tk.subs.length;
          tk.subs.forEach((s, i) => {
            if (s.hold) return;
            let len = 1 / n; // extend over following holds
            for (let j = i + 1; j < n && tk.subs[j].hold; j++) len += 1 / n;
            if (i + 1 >= n || tk.subs.slice(i + 1).every(x => x.hold)) { for (let k = 1; k < 16; k++) { const nx = this.melody[(b + k) % mlen]; if (nx && nx.subs.length === 1 && nx.subs[0].hold && (this.loopMelody || b + k < mlen)) len += 1; else break } }
            const f = this.freq(s.c, s.o), st = t + i * spb / n, du = len * spb;
            if (P.harmonium.on) harmoniumNote(ctx, outs.harmonium, f, st, du, 1);
            if (P.flute.on) fluteNote(ctx, outs.flute, f * 2, st, du, 1);
          });
        }
      }
    }
    buses(ctx, dest) {
      const outs = {}; Object.keys(this.parts).forEach(k => { const g = ctx.createGain(); g.gain.value = this.parts[k].vol; g.connect(dest); outs[k] = g }); return outs;
    }
    start(ctx, dest, when) {
      this.stop(); this.ctx = ctx; this.playing = true;
      this.master = ctx.createGain(); this.master.gain.value = .9; this.master.connect(dest || ctx.destination);
      this.outs = this.buses(ctx, this.master);
      const t0 = (when || ctx.currentTime) + .06; let next = 0; this.t0 = t0;
      const tick = () => { const ahead = ctx.currentTime + .25; const spb = 60 / this.bpm; const upto = Math.floor((ahead - t0) / spb) + 1; if (upto > next) { this.schedule(ctx, this.outs, t0, next, upto); next = upto } };
      tick(); this.timer = setInterval(tick, 50);
      return t0;
    }
    setVol(k, v) { this.parts[k].vol = v; if (this.outs && this.outs[k]) this.outs[k].gain.setTargetAtTime(v, this.ctx.currentTime, .05) }
    stop() { clearInterval(this.timer); this.timer = null; this.playing = false; if (this.master) { const m = this.master, c = this.ctx; m.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => m.disconnect(), 400) } this.master = null; this.outs = null }
    /* render n beats to an AudioBuffer (stereo, 44.1 kHz) */
    async render(beats, sr) {
      sr = sr || 44100; const secs = beats * 60 / this.bpm + 2;
      const ctx = new OfflineAudioContext(2, Math.ceil(secs * sr), sr);
      const outs = this.buses(ctx, ctx.destination);
      this.schedule(ctx, outs, 0.02, 0, beats);
      return ctx.startRendering();
    }
  }
  window.SPSynth = { Engine, SEMI, ksBuffer };
})();
