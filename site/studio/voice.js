/* Voice tools for the Music studio: microphone recording, a live tuner (swar and cents from Sa),
   voice change (pitch shift up or down), tune-to-raag (gentle pitch correction to the raag's swars),
   mandali chorus, mandir-hall reverb, echo and tone, and WAV export. All in the browser; nothing is uploaded.
   window.SPVoice = {mic, Recorder, yin, process, PRESETS, wav, Tuner} */
(function () {
  "use strict";
  let micP = null;
  function mic() {
    if (!micP) micP = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).catch(e => { micP = null; throw e });
    return micP;
  }

  /* records raw PCM from the mic through an AudioWorklet-free ScriptProcessor (works everywhere) */
  class Recorder {
    constructor(ctx) { this.ctx = ctx; this.chunks = []; this.node = null }
    async start() {
      const stream = await mic(); const ctx = this.ctx;
      this.src = ctx.createMediaStreamSource(stream);
      this.node = ctx.createScriptProcessor(4096, 1, 1); this.chunks = [];
      this.node.onaudioprocess = e => { if (this.on) this.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))) };
      const z = ctx.createGain(); z.gain.value = 0; this.src.connect(this.node); this.node.connect(z).connect(ctx.destination);
      this.on = true; this.t0 = ctx.currentTime; return this.t0;
    }
    stop() {
      this.on = false; try { this.src.disconnect(); this.node.disconnect() } catch (e) { }
      const n = this.chunks.reduce((s, c) => s + c.length, 0); if (!n) return null;
      const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0); let o = 0; this.chunks.forEach(c => { d.set(c, o); o += c.length });
      return b;
    }
  }

  /* YIN pitch detector: returns Hz or 0 */
  function yin(buf, sr, lo, hi) {
    lo = lo || 70; hi = hi || 1000;
    const W = Math.floor(buf.length / 2), tmin = Math.floor(sr / hi), tmax = Math.min(W - 1, Math.floor(sr / lo));
    let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]; if (Math.sqrt(rms / buf.length) < 0.01) return 0;
    const d = new Float32Array(tmax + 1);
    for (let t = 1; t <= tmax; t++) { let s = 0; for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + t]; s += x * x } d[t] = s }
    let run = 0; d[0] = 1; for (let t = 1; t <= tmax; t++) { run += d[t]; d[t] = d[t] * t / (run || 1) }
    let tau = -1; for (let t = tmin; t <= tmax; t++) { if (d[t] < 0.15) { while (t + 1 <= tmax && d[t + 1] < d[t]) t++; tau = t; break } }
    if (tau < 0) return 0;
    const a = d[tau - 1] || d[tau], b = d[tau], c = d[tau + 1] || d[tau]; const p = (a - c) / (2 * (a - 2 * b + c) || 1);
    return sr / (tau + (isFinite(p) ? p : 0));
  }

  /* TD-PSOLA pitch shifter: keeps timing and the voice's formants. Pitch marks follow the sung period
     (YIN every 10 ms); grains two periods long are re-spaced by period/ratio. With tune, each grain's
     ratio also pulls the note toward the nearest allowed swar.  shift = semitones; tune = {saHz, pcs:[0..11], amount:0..1} */
  function shiftPitch(inp, sr, shift, tune) {
    const N = inp.length, hop = Math.round(sr * 0.01), W = 2048, base = Math.pow(2, shift / 12);
    const nf = Math.ceil(N / hop), f0 = new Float32Array(nf);
    for (let k = 0; k < nf; k++) { const a = k * hop; if (a + W >= N) break; f0[k] = yin(inp.subarray(a, a + W), sr, 70, 900) }
    for (let k = 1; k + 1 < nf; k++) if (!f0[k] && f0[k - 1] && f0[k + 1]) f0[k] = (f0[k - 1] + f0[k + 1]) / 2;   // fill one-frame gaps
    const at = t => f0[Math.min(nf - 1, Math.max(0, Math.round((t - W / 2) / hop)))];
    const ratioAt = (t, f) => {
      let r = base;
      if (tune && tune.amount > 0 && f) {
        const semi = 12 * Math.log2(f * base / tune.saHz), b = Math.floor(semi / 12) * 12; let best = 1e9, tgt = semi;
        for (let o = -12; o <= 12; o += 12) tune.pcs.forEach(pc => { const c = b + o + pc; if (Math.abs(c - semi) < best) { best = Math.abs(c - semi); tgt = c } });
        r *= Math.pow(2, (tgt - semi) * tune.amount / 12);
      }
      return r;
    };
    // analysis marks: one per period at voiced places (snapped to the local peak), every 10 ms elsewhere
    const marks = []; let t = 0;
    while (t < N) {
      const f = at(t); const T = f ? sr / f : hop;
      let m = Math.round(t);
      if (f) { let best = m, bv = -1; for (let d = -Math.floor(T / 4); d <= Math.floor(T / 4); d++) { const q = m + d; if (q >= 0 && q < N && Math.abs(inp[q]) > bv) { bv = Math.abs(inp[q]); best = q } } m = best }
      marks.push([m, T, f]); t = Math.max(m, t) + T;
    }
    const out = new Float32Array(N), norm = new Float32Array(N);
    let ts = 0, mi = 0; let prevR = base;
    while (ts < N) {
      while (mi + 1 < marks.length && Math.abs(marks[mi + 1][0] - ts) <= Math.abs(marks[mi][0] - ts)) mi++;
      const [ta, T, f] = marks[mi];
      let r = f ? ratioAt(ta, f) : 1; r = prevR * 0.5 + r * 0.5; prevR = r;
      const half = Math.max(16, Math.round(f ? T : hop));
      for (let i = -half; i < half; i++) {
        const a = ta + i, o = Math.round(ts) + i; if (a < 0 || a >= N || o < 0 || o >= N) continue;
        const w = 0.5 + 0.5 * Math.cos(Math.PI * i / half);
        out[o] += inp[a] * w; norm[o] += w;
      }
      ts += f ? T / r : hop;
    }
    for (let i = 0; i < N; i++) out[i] = norm[i] > 0.15 ? out[i] / Math.max(1, norm[i]) : out[i];
    return out;
  }

  function impulse(ctx, secs, decay) {
    const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) }
    return b;
  }

  const PRESETS = {
    natural: { n: "Natural", shift: 0 },
    deeper: { n: "Deeper (−3)", shift: -3, warm: 3 },
    brighter: { n: "Brighter (+3)", shift: 3, bright: 2 },
    toFemale: { n: "Male → female (+5)", shift: 5, bright: 3, warm: -2 },
    toMale: { n: "Female → male (−5)", shift: -5, warm: 4, bright: -2 },
    child: { n: "Child (+7)", shift: 7, bright: 3, warm: -4 },
    mandali: { n: "Mandali chorus", shift: 0, chorus: 1, reverb: .35 },
    mandir: { n: "Mandir hall", shift: 0, reverb: .55 }
  };

  /* render a processed take: opts {shift, tune:{saHz,pcs,amount}, reverb 0..1, echo 0..1, warm dB, bright dB, chorus 0/1, gain} */
  async function process(buf, opts) {
    opts = opts || {}; const sr = buf.sampleRate; let x = buf.getChannelData(0);
    if (opts.shift || (opts.tune && opts.tune.amount > 0)) x = shiftPitch(x, sr, opts.shift || 0, opts.tune);
    const tail = (opts.reverb ? 3 : 0) + (opts.echo ? 2 : 0);
    const ctx = new OfflineAudioContext(2, Math.ceil(x.length + tail * sr), sr);
    const src = ctx.createBufferSource(); const b = ctx.createBuffer(1, x.length, sr); b.copyToChannel(x instanceof Float32Array ? x : new Float32Array(x), 0); src.buffer = b;
    const ls = ctx.createBiquadFilter(); ls.type = "lowshelf"; ls.frequency.value = 220; ls.gain.value = opts.warm || 0;
    const hs = ctx.createBiquadFilter(); hs.type = "highshelf"; hs.frequency.value = 3500; hs.gain.value = opts.bright || 0;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 70;
    const dry = ctx.createGain(); dry.gain.value = opts.gain || 1;
    src.connect(hp).connect(ls).connect(hs);
    hs.connect(dry).connect(ctx.destination);
    if (opts.chorus) {
      [[.017, 9, -.6], [.029, -11, .6], [.041, 6, 0]].forEach(([dl, cents, pan]) => {
        const s2 = ctx.createBufferSource(); s2.buffer = b; s2.detune.value = cents;
        const d = ctx.createDelay(.1); d.delayTime.value = dl; const g = ctx.createGain(); g.gain.value = .45; const p = ctx.createStereoPanner(); p.pan.value = pan;
        s2.connect(d).connect(g).connect(p).connect(hp); s2.start(0);
      });
    }
    if (opts.reverb) { const cv = ctx.createConvolver(); cv.buffer = impulse(ctx, 2.6, 2.2); const g = ctx.createGain(); g.gain.value = opts.reverb * .6; hs.connect(cv).connect(g).connect(ctx.destination) }
    if (opts.echo) { const d = ctx.createDelay(1); d.delayTime.value = .32; const fb = ctx.createGain(); fb.gain.value = opts.echo * .45; const g = ctx.createGain(); g.gain.value = opts.echo * .5; hs.connect(d); d.connect(fb).connect(d); d.connect(g).connect(ctx.destination) }
    src.start(0);
    return ctx.startRendering();
  }

  /* 16-bit WAV from an AudioBuffer */
  function wav(buf) {
    const nc = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, ab = new ArrayBuffer(44 + n * nc * 2), v = new DataView(ab);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) };
    w(0, "RIFF"); v.setUint32(4, 36 + n * nc * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * nc * 2, true);
    const ch = []; for (let c = 0; c < nc; c++) ch.push(buf.getChannelData(c));
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = Math.max(-1, Math.min(1, ch[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2 }
    return new Blob([ab], { type: "audio/wav" });
  }

  /* live tuner: calls cb({hz, semi, cents}) ~15 times a second */
  class Tuner {
    constructor(ctx, cb) { this.ctx = ctx; this.cb = cb }
    async start() {
      const stream = await mic(); this.src = this.ctx.createMediaStreamSource(stream);
      this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.src.connect(this.an);
      const buf = new Float32Array(2048);
      this.t = setInterval(() => { this.an.getFloatTimeDomainData(buf); this.cb(yin(buf, this.ctx.sampleRate)) }, 70);
    }
    stop() { clearInterval(this.t); try { this.src.disconnect() } catch (e) { } }
  }
  window.SPVoice = { mic, Recorder, yin, process, PRESETS, wav, Tuner, shiftPitch };
})();
