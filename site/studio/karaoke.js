/* Karaoke for the Music studio (studio.html, section #kk).
   Sing a bhajan or kirtan with the words on screen, line by line, over one of three backings:
     music  - new accompaniment from step 2 (tanpura, harmonium, tabla ...) in the bhajan's Sa, taal and tempo,
              with or without the guide melody;
     file   - a music file from this device, with the singer turned down (centre-channel removal);
     orig   - the original BhaktiSound recording (it can only be played next to the voice: no CORS, so it is
              never processed or saved).
   The words come from the person (typed or pasted), from Ashtako ane Kirtano on this site, or from an .lrc file.
   Lines move every N taal cycles, by the times the person tapped, or evenly over the song.
   A live sur line shows the sung pitch against the swars, with an "in sur" score.
   Record: the voice is kept with the backing's time, then played, changed (voice presets, hall), saved as WAV
   (voice + backing, except the original recording), or sent to "Your takes" in step 3.
   Needs site/studio/music.js, synth.js, voice.js and studio.js (window.SPStudio).  window.SPKaraoke */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const S = window.SPStudio, M = window.SPMusic, V = window.SPVoice;
  if (!S || !$("kk")) return;
  const E = S.E, au = S.au;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const mmss = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(1).padStart(4, "0") };
  const STORE = "karaoke-v1";
  const db = (() => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") } catch (e) { return {} } })();

  let FILE = null;            // {name, buf, kbuf, mono, dur}
  let run = null;             // {kind: "play"|"rec"|"tap", src, t0, from, node}
  let recorder = null, tuner = null, monitor = null, raf = 0, tapIdx = -1, nK = 0;
  const TAKES = [];
  let score = { n: 0, ok: 0 }, trail = [];   // trail: [{t, semi}] sung pitch, last few seconds

  const src = () => (document.querySelector("input[name=kksrc]:checked") || {}).value || "music";
  const cyc = () => E.taal ? E.taal.matras * 60 / E.bpm : 4;
  const key = () => { const p = S.picked; return p ? `a${p.a.id}/${p.a.t[p.i][2]}` : FILE ? "f:" + FILE.name : "free" };

  /* ---------------- words ---------------- */
  // one entry per line of the box; "[0:12.5] words" carries a time (LRC); an empty line is an instrumental gap
  function parse(text) {
    const lines = [], taps = [];
    String(text || "").replace(/\r/g, "").split("\n").forEach(raw => {
      const m = raw.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)$/);
      if (m) { lines.push(m[3]); taps.push(+m[1] * 60 + +m[2]) } else { lines.push(raw.trim()); taps.push(null) }
    });
    while (lines.length && !lines[lines.length - 1]) { lines.pop(); taps.pop() }
    return { lines, taps };
  }
  let W = { lines: [], taps: [] };
  function readWords() {
    const p = parse($("kkWords").value); W.lines = p.lines;
    if (p.taps.some(x => x != null)) { W.taps = p.taps; $("kkTiming").value = "taps"; $("kkWords").value = p.lines.join("\n") }
    W.taps.length = W.lines.length; drawLines(); save();
  }
  function save() {
    db[key()] = { w: W.lines.join("\n"), taps: W.taps, timing: $("kkTiming").value, per: +$("kkPer").value };
    try { localStorage.setItem(STORE, JSON.stringify(db)) } catch (e) { }
    $("kkSaved").textContent = W.lines.length ? `Saved on this device for ${S.picked ? "this bhajan" : FILE ? "this file" : "free singing"}.` : "";
  }
  function load() {
    const d = db[key()] || {};
    $("kkWords").value = d.w || ""; W = { lines: parse(d.w || "").lines, taps: d.taps || [] }; W.taps.length = W.lines.length;
    if (d.timing) $("kkTiming").value = d.timing; if (d.per) $("kkPer").value = d.per;
    const p = S.picked; $("kkFor").textContent = p ? p.a.t[p.i][0] : FILE ? FILE.name : "no bhajan picked";
    drawLines(); idle();
  }

  // start time of every line, in seconds of the backing (0 = when the backing starts)
  function times() {
    const n = W.lines.length, lead = $("kkCount").checked ? cyc() : 0, mode = $("kkTiming").value;
    if (!n) return [];
    if (mode === "taps") {
      const t = W.taps.slice(0, n), known = t.map((x, i) => x != null ? i : -1).filter(i => i >= 0);
      if (known.length) {
        const step = known.length > 1 ? (t[known[known.length - 1]] - t[known[0]]) / (known[known.length - 1] - known[0]) : cyc() * 2;
        for (let i = 0; i < n; i++) if (t[i] == null) { let j = known.reduce((b, k) => Math.abs(k - i) < Math.abs(b - i) ? k : b, known[0]); t[i] = t[j] + (i - j) * step }
        return t;
      }
    }
    if (mode === "even") {
      const d = src() === "file" && FILE ? FILE.dur : src() === "orig" && au.duration ? au.duration : n * cyc() * 2 + lead;
      return W.lines.map((_, i) => lead + i * (d - lead) / n);
    }
    const per = +$("kkPer").value * cyc();
    return W.lines.map((_, i) => lead + i * per);
  }
  function lineAt(pos, T) { let k = -1; for (let i = 0; i < T.length; i++) if (pos >= T[i]) k = i; return k }

  /* ---------------- backing position ---------------- */
  function pos() {
    if (!run) return 0;
    const c = S.actx();
    if (run.src === "music") return E.t0 != null ? c.currentTime - E.t0 : 0;
    if (run.src === "file") return c.currentTime - run.t0 + run.from;
    return au.currentTime || 0;
  }

  /* ---------------- stage ---------------- */
  let lastLine = -2, lastBeat = -1;
  function drawLines(k, p) {
    const L = W.lines, show = i => i >= 0 && i < L.length ? (L[i] ? esc(L[i]) : "♪ ♪ ♪") : "";
    if (!L.length) { $("kkPrev").innerHTML = ""; $("kkCur").innerHTML = `<span class="kk-empty">Write or find the words below, then press ▶ Sing along.</span>`; $("kkNext").innerHTML = ""; $("kkNext2").innerHTML = ""; return }
    if (k == null) k = -1;
    if (k !== lastLine) {
      $("kkPrev").innerHTML = show(k - 1);
      $("kkCur").innerHTML = k >= 0 ? show(k) : `<span class="kk-empty">${show(0)}</span>`;
      $("kkNext").innerHTML = k >= 0 ? show(k + 1) : show(1); $("kkNext2").innerHTML = k >= 0 ? show(k + 2) : show(2);
      $("kkCur").classList.toggle("go", k >= 0); lastLine = k;
      $("kkList").querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i === k));
    }
    $("kkCur").style.setProperty("--p", Math.round((p || 0) * 1000) / 10 + "%");
  }
  function idle() { lastLine = -2; drawLines(-1, 0); $("kkCount1").textContent = ""; drawList(); drawGuide(-1); paint(0) }
  function drawList() {
    const T = times();
    $("kkList").innerHTML = W.lines.map((l, i) => `<li data-i="${i}"><span class="t">${T[i] != null ? mmss(T[i]) : ""}</span><span>${l ? esc(l) : "♪"}</span></li>`).join("");
  }
  function drawGuide(b) {
    const mel = E.melody || [];
    if (src() !== "music" || !mel.length || !$("kkGuide").checked) { $("kkSar").innerHTML = ""; return }
    if (b === lastBeat) return; lastBeat = b;
    const k = b < 0 ? 0 : E.loopMelody ? b % mel.length : b, from = Math.max(0, k - 2);
    const slice = mel.slice(from, from + 10);
    $("kkSar").innerHTML = slice.length ? M.seq(slice) : "";
    const tks = $("kkSar").querySelectorAll(".tk"); if (b >= 0 && tks[k - from]) tks[k - from].classList.add("on");
  }

  // target swar (semitones from Sa) at a backing time, from the melody: null when there is none
  let melKey = null, melVals = [];
  function melTable() {
    const mel = E.melody || []; if (melKey === mel) return melVals; melKey = mel; let last = null;
    melVals = mel.map(t => t.subs.map(x => { if (!x.hold) last = M.CODES.indexOf(x.c) + 12 * x.o; return last }));
    return melVals;
  }
  function target(p) {
    const mel = E.melody || []; if (src() !== "music" || !mel.length || !$("kkGuide").checked || p < 0) return null;
    const vals = melTable(), b = p * E.bpm / 60, bi = Math.floor(b), k = E.loopMelody ? bi % mel.length : bi;
    if (k >= mel.length) return null; const v = vals[k];
    return v[Math.min(v.length - 1, Math.floor((b - bi) * v.length))];
  }
  const raagPcs = () => { const r = S.T && S.T.raagById[$("raag").value]; return r ? r.pcs : [0, 2, 4, 5, 7, 9, 11] };

  // the sur lane: swar lines, the melody to sing (bars) and the sung pitch (line), 3 s back and 3 s ahead
  function paint(p) {
    const cv = $("kkLane"), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const lo = -7, hi = 19, y = s => h - 6 - (s - lo) / (hi - lo) * (h - 12), x = t => w * 0.35 + (t - p) * (w * 0.65 / 3.2);
    const cs = getComputedStyle(cv), ink = cs.getPropertyValue("--kk-ink") || "#fff", hiC = cs.getPropertyValue("--kk-hi") || "#ffb347";
    const pcs = new Set(raagPcs());
    g.font = "11px system-ui,sans-serif"; g.textBaseline = "middle";
    for (let s = lo; s <= hi; s++) {
      const pc = ((s % 12) + 12) % 12; if (!pcs.has(pc)) continue;
      g.globalAlpha = pc === 0 ? .45 : .16; g.fillStyle = ink; g.fillRect(0, Math.round(y(s)), w, pc === 0 ? 1.5 : 1);
      if (pc === 0 || pc === 7) { g.globalAlpha = .75; g.fillText((s < 0 ? "." : "") + M.CODES[pc] + (s >= 12 ? "'" : ""), 4, y(s) - 6) }
    }
    g.globalAlpha = .5; g.fillStyle = hiC; g.fillRect(Math.round(w * 0.35), 0, 2, h);
    if (src() === "music" && (E.melody || []).length && $("kkGuide").checked) {
      g.globalAlpha = .55; g.fillStyle = hiC; const step = 0.05;
      for (let t = Math.max(0, p - 3.2); t < p + 3.2; t += step) { const s = target(t); if (s != null) g.fillRect(x(t), y(s) - 3, w * 0.65 / 3.2 * step + 0.5, 6) }
    }
    g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 3; g.lineJoin = "round"; g.beginPath(); let on = false, lt = null;
    trail.forEach(q => { if (q.t < p - 3.3) return; if (q.semi == null || (lt != null && q.t - lt > .2)) { on = false } if (q.semi == null) { lt = q.t; return } const X = x(q.t), Y = y(q.semi); on ? g.lineTo(X, Y) : g.moveTo(X, Y); on = true; lt = q.t });
    g.stroke();
  }
  function onPitch(hz) {
    const p = run ? pos() : (performance.now() / 1000);
    if (!hz) { trail.push({ t: p, semi: null }); trimTrail(p); return }
    let semi = 12 * Math.log2(hz / E.sa); const tg = target(p);
    if (tg != null) { while (semi - tg > 6) semi -= 12; while (tg - semi > 6) semi += 12 } else { while (semi < -7) semi += 12; while (semi > 19) semi -= 12 }
    trail.push({ t: p, semi }); trimTrail(p);
    let ok;
    if (tg != null) ok = Math.abs(semi - tg) < 0.5;
    else { const d = raagPcs().reduce((m, pc) => Math.min(m, Math.abs(((semi - pc) % 12 + 18) % 12 - 6)), 9); ok = d < 0.35 }
    if (run && (run.kind === "rec" || run.kind === "play")) { score.n++; if (ok) score.ok++ }
    const sw = Math.round(semi), pc = ((sw % 12) + 12) % 12;
    $("kkSung").innerHTML = M.swar(M.CODES[pc], Math.floor(sw / 12)) + (ok ? ` <small class="ok">in sur</small>` : "");
    $("kkScore").textContent = score.n > 10 ? Math.round(score.ok / score.n * 100) + "%" : "–";
  }
  function trimTrail(p) { while (trail.length && (trail[0].t < p - 4 || trail[0].t > p + 1)) trail.shift() }

  function loop() {
    raf = 0; if (!run) return;
    const p = pos(), T = times(), k = lineAt(p, T);
    let frac = 0; if (k >= 0) { const end = T[k + 1] != null ? T[k + 1] : T[k] + (T.length > 1 ? (T[T.length - 1] - T[0]) / (T.length - 1) : cyc() * 2); frac = Math.min(1, (p - T[k]) / Math.max(.2, end - T[k])) }
    if (run.kind === "tap") { drawLines(tapIdx - 1, 1); $("kkCount1").textContent = tapIdx < W.lines.length ? "Tap at the start of the next line" : "All lines timed" }
    else {
      drawLines(k, frac);
      const left = T.length ? T[0] - p : 0;
      $("kkCount1").textContent = left > 0 && left < 12 ? (src() === "music" ? Math.ceil(left * E.bpm / 60) : Math.ceil(left)) + "…" : "";
    }
    if (src() === "music") drawGuide(Math.floor(p * E.bpm / 60));
    paint(p);
    $("kkTime").textContent = mmss(p);
    if (run.src === "file" && FILE && p > FILE.dur + .3) { stop(); return }
    if (run.src === "music" && run.kind !== "tap" && T.length && $("kkAuto").checked && p > T[T.length - 1] + Math.max(cyc() * +$("kkPer").value, 4) && $("kkTiming").value !== "even") { stop(); return }
    raf = requestAnimationFrame(loop);
  }

  /* ---------------- backing ---------------- */
  async function startBacking(kind) {
    const c = S.actx(), s = src(); S.stopAll(); stopBacking(); await c.resume();
    run = { kind, src: s, t0: 0, from: 0 };
    if (s === "music") { S.apply(); const g = setGuide(); run.t0 = E.start(c, c.destination); run.restore = g }
    else if (s === "file") {
      if (!FILE) { msg("Choose a music file first."); run = null; return false }
      const n = c.createBufferSource(); n.buffer = FILE.kbuf || FILE.buf; const gn = c.createGain(); gn.gain.value = +$("kkBvol").value;
      n.connect(gn).connect(c.destination); run.t0 = c.currentTime + .08; run.from = 0; n.start(run.t0, 0); run.node = n; run.gain = gn;
      n.onended = () => { if (run && run.node === n) stop() };
    } else {
      if (!S.picked) { msg("Pick a bhajan in step 1 first."); run = null; return false }
      au.currentTime = 0; au.volume = +$("kkBvol").value; try { await au.play() } catch (e) { msg("The recording could not start. Check your connection and try again."); run = null; return false }
      au.onended = () => { if (run && run.src === "orig") stop() };
    }
    score = { n: 0, ok: 0 }; trail = []; lastLine = -2; lastBeat = -1;
    $("kkStage").classList.add("live"); $("kkStop").disabled = false;
    if (!raf) raf = requestAnimationFrame(loop);
    return true;
  }
  // with "guide melody" off, the harmonium and bansuri stay quiet while the karaoke plays
  function setGuide() { return $("kkGuide").checked ? null : guideOff() }
  function guideOff() {
    const keep = { h: E.parts.harmonium.on, f: E.parts.flute.on }; E.parts.harmonium.on = false; E.parts.flute.on = false; return keep;
  }
  function restoreGuide(g) { if (g) { E.parts.harmonium.on = g.h; E.parts.flute.on = g.f } }
  function stopBacking() {
    if (!run) return;
    if (run.src === "music") { S.stopMusic(); restoreGuide(run.restore) }
    if (run.node) { try { run.node.onended = null; run.node.stop() } catch (e) { } }
    if (run.src === "orig") { au.onended = null; au.pause() }
  }

  /* ---------------- sing along / record / time the words ---------------- */
  async function sing() { if (!W.lines.length) readWords(); if (await startBacking("play")) { msg("Singing along. Press ■ Stop when done."); micOn(true) } }
  async function rec() {
    if (!W.lines.length) readWords();
    try { await V.mic() } catch (e) { msg("The microphone was not allowed. Allow it in the browser's address bar and try again."); return }
    const c = S.actx(); recorder = new V.Recorder(c);
    if (!(await startBacking("rec"))) { recorder = null; return }
    const rt = await recorder.start();
    run.recPos = run.src === "music" ? rt - run.t0 : run.src === "file" ? rt - run.t0 + run.from : au.currentTime;
    $("kkRec").disabled = true; $("kkStage").classList.add("rec"); micOn(true);
    msg(run.src === "orig" ? "● Recording your voice. Wear headphones: only your voice is saved." : "● Recording. Wear headphones so the music doesn't go into the microphone.");
  }
  async function tap() {
    if (!W.lines.length) readWords();
    if (!W.lines.length) { msg("Write the words first, one line per row."); return }
    if (!(await startBacking("tap"))) return;
    W.taps = new Array(W.lines.length).fill(null); tapIdx = 0; $("kkTiming").value = "taps";
    $("kkTap").textContent = "⏎ Next line (Space)"; $("kkTap").classList.add("pri");
    msg("Listen, and tap ⏎ Next line (or press Space) as each line starts.");
  }
  function mark() {
    if (!run || run.kind !== "tap" || tapIdx < 0) return;
    if (tapIdx < W.lines.length) { W.taps[tapIdx++] = Math.round(pos() * 100) / 100; save(); drawList() }
    if (tapIdx >= W.lines.length) { msg("Every line has its time. Press ▶ Sing along to try it."); setTimeout(stop, 1500) }
  }
  async function stop() {
    if (!run) return; const r = run;
    stopBacking(); run = null; cancelAnimationFrame(raf); raf = 0;
    $("kkStage").classList.remove("live", "rec"); $("kkStop").disabled = true; $("kkRec").disabled = false;
    $("kkTap").textContent = "⏱ Time the words"; $("kkTap").classList.remove("pri"); tapIdx = -1;
    micOn(false); idle();
    if (r.kind === "tap") { drawList(); return }
    if (r.kind === "play") { msg(score.n > 10 ? `In sur ${Math.round(score.ok / score.n * 100)}% of the time.` : ""); return }
    const b = recorder && recorder.stop(); recorder = null;
    if (!b || b.duration < .5) { msg("That recording was too short."); return }
    const t = { id: ++nK, name: "Karaoke " + nK, src: r.src, at: r.recPos || 0, raw: b, fix: 0, vvol: 1, bvol: +$("kkBvol").value, preset: "natural", reverb: .2,
      score: score.n > 10 ? Math.round(score.ok / score.n * 100) : null, guide: $("kkGuide").checked, file: r.src === "file" ? FILE : null, origAt: r.src === "orig" ? r.recPos : 0, out: null };
    TAKES.unshift(t); msg(`${t.name} saved (${b.duration.toFixed(1)} s). Listen to it below.`);
    await renderVoice(t); drawTakes();
  }
  function msg(s) { $("kkMsg").textContent = s || "" }

  /* hear your own voice in the headphones, with a little hall, and feed the sur line */
  async function micOn(on) {
    if (!on) { if (tuner) { tuner.stop(); tuner = null } if (monitor) { try { monitor.src.disconnect(); monitor.g.disconnect() } catch (e) { } monitor = null } $("kkSung").textContent = "–"; return }
    try {
      const c = S.actx();
      if (!tuner) { tuner = new V.Tuner(c, onPitch); await tuner.start() }
      if ($("kkHear").checked && !monitor) {
        const st = await V.mic(), s = c.createMediaStreamSource(st), g = c.createGain(); g.gain.value = .9;
        const cv = c.createConvolver(), len = Math.floor(c.sampleRate * 1.6), ir = c.createBuffer(2, len, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) }
        cv.buffer = ir; const wet = c.createGain(); wet.gain.value = .25;
        s.connect(g).connect(c.destination); s.connect(cv).connect(wet).connect(c.destination); monitor = { src: s, g };
      }
    } catch (e) { $("kkSung").textContent = "Microphone off" }
  }

  /* ---------------- takes ---------------- */
  async function renderVoice(t) {
    const P = V.PRESETS[t.preset] || {};
    t.out = await V.process(t.raw, { shift: P.shift || 0, reverb: Math.max(t.reverb, P.reverb || 0), warm: P.warm || 0, bright: P.bright || 0, chorus: P.chorus || 0, gain: 1 });
  }
  function drawTakes() {
    const box = $("kkTakes");
    if (!TAKES.length) { box.innerHTML = `<p class="hint">Your karaoke recordings appear here. Nothing leaves this device unless you save or share the file.</p>`; return }
    box.innerHTML = TAKES.map(t => `<div class="take" data-k="${t.id}">
<div class="row"><b>${esc(t.name)}</b><small class="hint">${t.raw.duration.toFixed(1)} s · with ${t.src === "music" ? "the new music" : t.src === "file" ? esc(t.file ? t.file.name : "your file") : "the original recording"}${t.score != null ? ` · in sur ${t.score}%` : ""}</small></div>
<div class="row"><button class="btn pri" data-a="play">▶ Listen</button><button class="btn" data-a="stop">■</button><button class="btn" data-a="wav">⬇ Save as WAV</button><button class="btn" data-a="voice">⬇ Voice only</button><button class="btn" data-a="takes" title="More voice changes (pitch, tune to raag, echo) in step 3">➜ Step 3 voice tools</button><button class="btn" data-a="del">✕</button></div>
<div class="grid2">
<label class="fld">Voice<select data-f="preset">${Object.entries(V.PRESETS).map(([k, p]) => `<option value="${k}"${t.preset === k ? " selected" : ""}>${esc(p.n)}</option>`).join("")}</select></label>
<label class="fld">Hall <span>${Math.round(t.reverb * 100)}%</span><input type="range" data-f="reverb" min="0" max="1" step="0.05" value="${t.reverb}"></label>
<label class="fld">My voice <span>${Math.round(t.vvol * 100)}%</span><input type="range" data-f="vvol" min="0" max="1.6" step="0.05" value="${t.vvol}"></label>
${t.src === "orig" ? "" : `<label class="fld">Music <span>${Math.round(t.bvol * 100)}%</span><input type="range" data-f="bvol" min="0" max="1.4" step="0.05" value="${t.bvol}"></label>`}
<label class="fld">Timing fix <span>${t.fix} ms</span><input type="range" data-f="fix" min="-400" max="400" step="10" value="${t.fix}"></label>
</div>${t.src === "orig" ? `<p class="hint">The original recording plays with your voice here, but the saved file has only your voice: BhaktiSound's server does not let other sites copy its sound.</p>` : ""}</div>`).join("");
  }
  let playing = [], lisGuide = null;
  function stopTakes() { playing.forEach(n => { try { n.onended = null; n.stop() } catch (e) { } }); playing = []; S.stopMusic(); restoreGuide(lisGuide); lisGuide = null; au.pause() }
  async function listen(t) {
    await stop(); S.stopAll(); stopTakes(); const c = S.actx(); await c.resume(); const t0 = c.currentTime + .25;
    const v = c.createBufferSource(); v.buffer = t.out; const vg = c.createGain(); vg.gain.value = t.vvol; v.connect(vg).connect(c.destination);
    if (t.src === "music") { S.apply(); lisGuide = t.guide ? null : guideOff(); const m0 = E.start(c, c.destination, t0 - .06); if (E.master) E.master.gain.value = .9 * t.bvol; v.start(Math.max(c.currentTime, m0 + t.at + t.fix / 1000)) }
    else if (t.src === "file") { const n = c.createBufferSource(); n.buffer = t.file.kbuf || t.file.buf; const g = c.createGain(); g.gain.value = t.bvol; n.connect(g).connect(c.destination); n.start(t0, Math.max(0, t.at + t.fix / 1000)); v.start(t0 + Math.max(0, -(t.at + t.fix / 1000))); playing.push(n) }
    else { au.currentTime = t.origAt; au.volume = .9; au.play().catch(() => { }); v.start(c.currentTime + Math.max(0, t.fix / 1000)) }
    playing.push(v); v.onended = () => { if (t.src === "music") { S.stopMusic(); restoreGuide(lisGuide); lisGuide = null } };
  }
  // voice + backing in one stereo file (the original BhaktiSound recording is never put in it)
  async function mixdown(t, voiceOnly) {
    msg("Mixing…"); const sr = 44100, at = t.at + t.fix / 1000;
    let back = null;
    if (!voiceOnly && t.src === "music") { S.apply(); const g = t.guide ? null : guideOff(); try { back = await E.render(Math.ceil((Math.max(0, at) + t.out.duration) * E.bpm / 60) + 1) } finally { restoreGuide(g) } }
    if (!voiceOnly && t.src === "file") back = t.file.kbuf || t.file.buf;
    const len = t.src === "file" && back ? Math.min(t.out.duration, back.duration - Math.max(0, at)) + .5 : t.out.duration + (t.src === "music" ? Math.abs(at) : 0);
    const oc = new OfflineAudioContext(2, Math.ceil(Math.max(1, len) * sr), sr);
    const v = oc.createBufferSource(); v.buffer = t.out; const vg = oc.createGain(); vg.gain.value = t.vvol; v.connect(vg).connect(oc.destination);
    if (back) { const b = oc.createBufferSource(); b.buffer = back; const bg = oc.createGain(); bg.gain.value = t.bvol; b.connect(bg).connect(oc.destination); if (t.src === "file") { b.start(0, Math.max(0, at)); v.start(Math.max(0, -at)) } else { b.start(Math.max(0, -at)); v.start(Math.max(0, at)) } }
    else v.start(0);
    const out = await oc.startRendering(); let mx = 0;
    for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) mx = Math.max(mx, Math.abs(d[i])) }
    if (mx > .98) for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= .98 / mx }
    S.download(V.wav(out), `${S.slug()}-karaoke-${t.id}${voiceOnly || t.src === "orig" ? "-voice" : ""}.wav`); msg(`Saved ${mmss(out.duration)} as WAV.`);
    return out;
  }
  $("kkTakes").addEventListener("click", async e => {
    const b = e.target.closest("[data-a]"); if (!b) return; const t = TAKES.find(x => x.id === +b.closest(".take").dataset.k); if (!t) return;
    const a = b.dataset.a;
    if (a === "play") listen(t); if (a === "stop") stopTakes();
    if (a === "wav") mixdown(t, false); if (a === "voice") mixdown(t, true);
    if (a === "del") { TAKES.splice(TAKES.indexOf(t), 1); drawTakes() }
    if (a === "takes") {
      const mode = t.src === "music" ? "music" : t.src === "orig" ? "orig" : "solo";
      await S.addTake({ name: t.name, mode, raw: t.raw, offset: t.src === "music" ? t.at : 0, origAt: t.origAt, fix: t.fix, preset: t.preset, reverb: t.reverb, vol: t.vvol });
      msg(`${t.name} is now in step 3, Your takes.`); $("takes").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
  $("kkTakes").addEventListener("change", async e => {
    const el = e.target, f = el.dataset.f; if (!f) return; const box = el.closest(".take"), t = TAKES.find(x => x.id === +box.dataset.k);
    t[f] = f === "preset" ? el.value : +el.value; const lab = el.parentElement.querySelector("span");
    if (lab) lab.textContent = f === "fix" ? `${t.fix} ms` : `${Math.round(t[f] * 100)}%`;
    if (f === "preset" || f === "reverb") { box.style.opacity = .6; await renderVoice(t); box.style.opacity = 1 }
  });

  /* ---------------- a music file from this device ---------------- */
  async function openFile(f) {
    if (!f) return;
    if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i.test(f.name)) { msg("That is not a sound file."); return }
    if (f.size > 80 * 1024 * 1024) { msg("That file is over 80 MB. Choose a shorter one."); return }
    msg("Opening the file…");
    try {
      const buf = await S.actx().decodeAudioData(await f.arrayBuffer());
      FILE = { name: f.name.replace(/\.[^.]+$/, ""), buf, kbuf: null, dur: buf.duration };
      FILE.mono = buf.numberOfChannels < 2 || sideRatio(buf) < 0.02;
      reduce(); $("kkFileInfo").textContent = `${FILE.name} · ${mmss(buf.duration)}${FILE.mono ? " · mono: the singer can't be turned down in this file" : ""}`;
      document.querySelector("input[name=kksrc][value=file]").checked = true; srcChanged(); load(); msg("");
    } catch (e) { msg("This browser could not read that file. Try an MP3 or WAV.") }
  }
  function sideRatio(b) {
    const L = b.getChannelData(0), R = b.getChannelData(1); let m = 0, s = 0;
    for (let i = 0; i < L.length; i += 7) { const a = (L[i] + R[i]) / 2, d = (L[i] - R[i]) / 2; m += a * a; s += d * d }
    return m ? s / m : 0;
  }
  // centre-channel removal: the singer is usually panned to the middle. Keep the sides and the bass of the middle.
  function reduce() {
    if (!FILE) return; const amt = +$("kkRed").value; $("kkRedV").textContent = Math.round(amt * 100) + "%";
    if (FILE.mono || !amt) { FILE.kbuf = null; return }
    const b = FILE.buf, c = S.actx(), out = c.createBuffer(2, b.length, b.sampleRate);
    const L = b.getChannelData(0), R = b.getChannelData(1), oL = out.getChannelData(0), oR = out.getChannelData(1);
    const a = 1 - Math.exp(-2 * Math.PI * 160 / b.sampleRate); let lp = 0;
    for (let i = 0; i < L.length; i++) {
      const mid = (L[i] + R[i]) / 2, side = (L[i] - R[i]) / 2; lp += a * (mid - lp);
      oL[i] = L[i] * (1 - amt) + (side + lp) * amt * 1.4; oR[i] = R[i] * (1 - amt) + (-side + lp) * amt * 1.4;
    }
    FILE.kbuf = out;
  }

  /* ---------------- words from Ashtako ane Kirtano (this site's library) ---------------- */
  let BOOK = null, ROMAN = null;
  const BOOK_URL = "data/porto/books/ashtako-ane-kirtano.json", PDF = "vachanamrut-concordance/books/ashtako-ane-kirtano.pdf";
  async function findWords() {
    const q = $("kkFind").value.trim(); if (q.length < 2) { $("kkHits").innerHTML = ""; return }
    $("kkHits").innerHTML = `<li class="hint">Searching…</li>`;
    try {
      if (!BOOK) BOOK = (await (await fetch(BOOK_URL)).json()).pages;
      let words = q.split(/\s+/);
      if (/[a-z]/i.test(q)) { if (!ROMAN) ROMAN = await (await fetch("data/porto/roman.json")).json(); words = words.map(w => ROMAN[w.toLowerCase()] || w) }
      // the text was taken from a two-column PDF: verses run on, so search the page as one string and cut verses at their numbers
      const hits = [];
      BOOK.forEach((pg, pi) => {
        if (pi < 8) return;   // the first pages are the contents list
        const flat = pg.replace(/\s+/g, " "); let at = flat.indexOf(words[0]);
        while (at >= 0 && hits.length < 25) {
          const end = at + 700, win = flat.slice(Math.max(0, at - 200), end);
          if (words.every(w => win.includes(w)) && !(/\([૦-૯]+\).*\([૦-૯]+\)/.test(win.slice(0, 260)))) hits.push({ pi, text: flat.slice(at, end) });
          at = flat.indexOf(words[0], at + 200);
        }
      });
      const verse = h => /૦[૦-૯ટ]|રે લોલ|॥[૦-૯]/.test(h.text.slice(0, 300)) ? 0 : 1;   // kirtan verses first, then prose
      hits.sort((x, y) => verse(x) - verse(y));
      $("kkHits").innerHTML = hits.length ? hits.map((h, i) => `<li><button data-h="${i}"><b>${esc(h.text.slice(0, 70))}…</b><small>page ${h.pi + 1}</small></button></li>`).join("")
        : `<li class="hint">Not found in Ashtako ane Kirtano. ${/[a-z]/i.test(q) ? "Try Gujarati letters." : "Try fewer words."}</li>`;
      $("kkHits").onclick = e => {
        const b = e.target.closest("button[data-h]"); if (!b) return; const h = hits[+b.dataset.h];
        const out = h.text.split(/(?<=[.।॥૦-૯]\s*[૦-૯]+\s*॥?)\s+|(?<=રે લોલ\.?[૦-૯]*)\s+|(?<=૦ટેક)\s+|\s+(?=પદ\s*–)/).map(x => x.replace(/^[.,\s]+|\s+$/g, "")).filter(x => x && !/^[૦-૯]+$/.test(x)).slice(0, 16);
        for (let k = 0; k < out.length; k++) if (out[k].length > 80) { const m = out[k].slice(30, 80).search(/[,;] /); if (m >= 0) out.splice(k, 1, out[k].slice(0, 31 + m), out[k].slice(32 + m).trim()) }
        out.length = Math.min(out.length, 16);
        const nx = out.findIndex((x, k) => k > 1 && /^પદ\s*–/.test(x)); if (nx > 0) out.length = nx;   // stop at the next pad
        $("kkWords").value = ($("kkWords").value.trim() ? $("kkWords").value.trim() + "\n\n" : "") + out.join("\n");
        $("kkSrc").innerHTML = `Words from <a href="${PDF}#page=${h.pi + 1}" target="_blank" rel="noopener">Ashtako ane Kirtano, page ${h.pi + 1}</a> (Rameshchandra L. Pandya, Shri Swaminarayan Satsang Seva Mandal, Nadiad). The book's text was read from a two-column PDF, so check the lines against the book and fix them here.`;
        $("kkHits").innerHTML = ""; readWords();
      };
    } catch (e) { $("kkHits").innerHTML = `<li class="hint">The book could not be loaded.</li>` }
  }

  /* ---------------- .lrc in and out ---------------- */
  function saveLrc() {
    if (!W.lines.length) { msg("There are no words to save."); return }
    const T = times(), p = S.picked, t = s => `[${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}]`;
    const head = p ? `[ti:${p.a.t[p.i][0]}]\n[al:${p.a.n}]\n` : FILE ? `[ti:${FILE.name}]\n` : "";
    S.download(new Blob([head + W.lines.map((l, i) => t(Math.max(0, T[i])) + l).join("\n") + "\n"], { type: "text/plain" }), `${S.slug()}.lrc`);
  }
  async function openLrc(f) {
    if (!f) return; if (f.size > 200000) { msg("That words file is too big."); return }
    const txt = (await f.text()).split("\n").filter(l => !/^\s*\[(ti|ar|al|by|offset|length|re|ve):/i.test(l)).join("\n");
    $("kkWords").value = txt; readWords();
  }

  /* ---------------- wiring ---------------- */
  function srcChanged() {
    const s = src(); $("kk").dataset.src = s;
    $("kkGuideRow").hidden = s !== "music"; $("kkFileRow").hidden = s !== "file"; $("kkOrigNote").hidden = s !== "orig";
    $("kkPerRow").hidden = $("kkTiming").value !== "cycles";
    if (s === "orig" && S.rec && !S.rec.err && !$("kk").dataset.matched) { S.useBhajan(); $("kk").dataset.matched = "1" }
    idle();
  }
  document.querySelectorAll("input[name=kksrc]").forEach(r => r.addEventListener("change", () => { stop(); srcChanged(); load() }));
  $("kkTiming").addEventListener("change", () => { $("kkPerRow").hidden = $("kkTiming").value !== "cycles"; save(); drawList() });
  $("kkPer").addEventListener("change", () => { save(); drawList() });
  $("kkCount").addEventListener("change", drawList);
  $("kkGuide").addEventListener("change", () => { lastBeat = -1; drawGuide(-1); paint(run ? pos() : 0) });
  let wt = null; $("kkWords").addEventListener("input", () => { clearTimeout(wt); wt = setTimeout(readWords, 300) });
  $("kkSing").onclick = sing; $("kkRec").onclick = rec; $("kkStop").onclick = stop;
  $("kkTap").onclick = () => run && run.kind === "tap" ? mark() : tap();
  $("kkClear").onclick = () => { W.taps = new Array(W.lines.length).fill(null); $("kkTiming").value = "cycles"; $("kkPerRow").hidden = false; save(); drawList(); msg("Tapped times cleared.") };
  $("kkFile").onchange = e => openFile(e.target.files[0]);
  $("kkRed").oninput = () => { $("kkRedV").textContent = Math.round(+$("kkRed").value * 100) + "%" };
  $("kkRed").onchange = () => { reduce(); if (run && run.src === "file") { stop(); sing() } };
  $("kkBvol").oninput = () => { const v = +$("kkBvol").value; if (run && run.gain) run.gain.gain.value = v; if (run && run.src === "orig") au.volume = Math.min(1, v); if (run && run.src === "music" && E.master) E.master.gain.value = .9 * v };
  let ft = null; $("kkFind").addEventListener("input", () => { clearTimeout(ft); ft = setTimeout(findWords, 350) });
  $("kkLrcOut").onclick = saveLrc; $("kkLrcIn").onchange = e => openLrc(e.target.files[0]);
  $("kkFull").onclick = () => { const st = $("kkStage"); if (document.fullscreenElement) document.exitFullscreen(); else if (st.requestFullscreen) st.requestFullscreen().catch(() => { }) };
  $("kkUse").onclick = () => { if (S.rec && !S.rec.err) { S.useBhajan(); msg("The music now uses this bhajan's Sa, raag, taal and tempo.") } else msg("Pick an analysed bhajan in step 1 first, or set the music in step 2.") };
  $("kkList").addEventListener("click", e => {
    const li = e.target.closest("li[data-i]"); if (!li || !run || run.kind === "tap") return; const T = times(), t = T[+li.dataset.i];
    if (run.src === "orig") au.currentTime = Math.max(0, t - .5);
    else if (run.src === "file") { const c = S.actx(); run.node.onended = null; try { run.node.stop() } catch (x) { } const n = c.createBufferSource(); n.buffer = FILE.kbuf || FILE.buf; n.connect(run.gain); run.t0 = c.currentTime + .05; run.from = Math.max(0, t - .5); n.start(run.t0, run.from); run.node = n; n.onended = () => { if (run && run.node === n) stop() } }
  });
  document.addEventListener("keydown", e => {
    if (!run || run.kind !== "tap" || e.target.matches("input,textarea,select")) return;
    if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); mark() }
  });
  document.addEventListener("studio:pick", () => { if (run) stop(); delete $("kk").dataset.matched; load(); if (src() === "orig") srcChanged() });
  window.addEventListener("resize", () => paint(run ? pos() : 0));
  $("kkTakes").innerHTML = ""; drawTakes();
  const boot = () => { if (S.T) { srcChanged(); load(); if (/\/kk$|^#kk$/.test(location.hash)) setTimeout(() => $("kk").scrollIntoView({ behavior: "smooth" }), 600) } else setTimeout(boot, 150) }; boot();
  window.SPKaraoke = { get takes() { return TAKES }, get words() { return W }, times, sing, rec, stop, tap, mark, openFile, get file() { return FILE }, mixdown, listen, findWords, pos, get run() { return run } };
})();
