/* Music studio page (studio.html): pick a bhajan, see its music, make new accompaniment, record and change your voice, mix and save.
   Uses site/studio/music.js (theory + notation), synth.js (instruments) and voice.js (recording and voice effects). */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") };
  const fold = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const M = window.SPMusic, E = new SPSynth.Engine(), V = window.SPVoice;
  let T = null, CAT = null, PICK = null, REC = null, ctx = null, recorder = null, tuner = null, TAKES = [], nTake = 0, playingAll = [];
  const au = $("orig");
  const INST = [["tanpura", "Tanpura", "તાનપુરો"], ["harmonium", "Harmonium", "હાર્મોનિયમ"], ["flute", "Bansuri", "વાંસળી"], ["tabla", "Tabla", "તબલા"], ["dholak", "Dholak", "ઢોલક"], ["manjira", "Manjira", "મંજીરા"], ["kartal", "Kartal", "કરતાલ"]];
  const actx = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); return ctx };
  const saved = (() => { try { return JSON.parse(localStorage.getItem("studio-v1") || "{}") } catch (e) { return {} } })();
  const save = () => { try { localStorage.setItem("studio-v1", JSON.stringify({ pc: +$("sa").value, oct: +$("oct").value, fine: +$("fine").value, raag: $("raag").value, taal: $("taal").value, bpm: +$("bpm").value, mel: $("mel").value, loop: $("loop").checked, parts: E.parts })) } catch (e) { } };

  /* ---------- settings -> engine ---------- */
  function apply() {
    const pc = +$("sa").value, oct = +$("oct").value, fine = +$("fine").value;
    E.sa = 130.81 * Math.pow(2, (pc + 12 * oct) / 12) * Math.pow(2, fine / 1200);
    E.bpm = +$("bpm").value; $("bpmV").textContent = E.bpm; $("fineV").textContent = (fine > 0 ? "+" : "") + fine + " cents";
    E.taal = T.taalById[$("taal").value]; const r = T.raagById[$("raag").value]; E.noPa = r ? !r.pcs.includes(7) : false;
    E.melody = M.parseTokens($("mel").value); E.loopMelody = $("loop").checked;
    $("melView").innerHTML = M.seq(E.melody) || `<span class="hint">No melody: the harmonium and bansuri stay quiet.</span>`;
    $("taalView").innerHTML = `<h3>Taal ${esc(E.taal.n)} <small class="hint">${E.taal.matras} matras · ${E.taal.vibhag.join("+")}</small></h3>` + M.taalGrid(E.taal);
    $("mInfo").textContent = `Sa = ${M.WEST[((pc % 12) + 12) % 12]} (${E.sa.toFixed(1)} Hz) · ${E.bpm} beats/min · one cycle = ${(E.taal.matras * 60 / E.bpm).toFixed(1)} s`;
    sheet(); save();
  }
  function fill(kind) {
    const r = T.raagById[$("raag").value];
    if (kind === "aroh") $("mel").value = r ? (r.aroh + " - " + r.avroh + " -").replace(/,/g, "") : "S R G m P D N S' - S' N D P m G R S -";
    if (kind === "pakad") $("mel").value = r && r.pakad ? r.pakad.replace(/,/g, " -") + " -" : (r ? r.aroh : "");
    if (kind === "drone") $("mel").value = "S - - - P - - - S' - - - P - - -";
    if (kind === "clear") $("mel").value = "";
    if (kind === "bhajan") { if (REC && REC.mel && REC.mel.length) $("mel").value = M.tokenText(M.melTokens(REC.mel, REC.bpm)); else { alert("Pick an analysed bhajan in step 1 first."); return } }
    apply();
  }

  /* ---------- 1. the bhajan ---------- */
  function search() {
    const q = fold($("q").value.trim()); if (!q || !CAT) { $("hits").innerHTML = ""; return }
    const out = [];
    for (const a of CAT.albums) { a.t.forEach((t, i) => { if (out.length < 30 && (fold(t[0]).includes(q) || fold(a.n).includes(q))) out.push([a, i]) }); if (out.length >= 30) break }
    $("hits").innerHTML = out.map(([a, i]) => `<li><button data-a="${a.id}" data-i="${i}"><b>${esc(a.t[i][0])}</b><small>${esc(a.n)}${a.t[i][1] ? " · " + mmss(a.t[i][1]) : ""}</small></button></li>`).join("") || `<li class="hint">Nothing found.</li>`;
  }
  async function pick(aid, i) {
    const a = CAT.albums.find(x => String(x.id) === String(aid)); if (!a || !a.t[i]) return;
    PICK = { a, i }; const t = a.t[i]; $("hits").innerHTML = ""; $("q").value = "";
    $("pick").classList.remove("hidden"); $("pT").textContent = t[0]; $("pA").textContent = a.n + (a.ar.length ? " · " + a.ar.map(x => CAT.artists[x]).filter(Boolean).join(", ") : "");
    $("pCv").style.backgroundImage = a.img ? `url('${a.img}')` : ""; au.src = CAT.base + t[2]; au.load();
    $("toDet").href = `audio.html#a${a.id}/${i}`;
    history.replaceState(null, "", `#a${a.id}/${i}`);
    REC = await M.rec(a.id, t[2]);
    const box = $("sum");
    if (REC && !REC.err) {
      const rg = T.raagById[(REC.raags[0] || [])[0]], tl = T.taalById[REC.taal.id];
      box.innerHTML = `<div class="mx"><div class="mx-chips"><span class="mx-chip">Sa <b>${esc(REC.sa.west)}</b> · ${esc(REC.sa.key)}</span><span class="mx-chip">Raag (closest) <b>${esc(rg ? rg.n : "?")}</b></span><span class="mx-chip">Thaat <b>${esc((T.thaats[REC.thaat] || {}).n || "")}</b></span><span class="mx-chip">Taal <b>${esc(tl ? tl.n : "?")}</b> (guess)</span><span class="mx-chip">${REC.bpm} beats/min</span><span class="mx-chip">Heard: <b>${REC.inst.map(([k]) => esc((T.instById[k] || {}).n || k)).join(", ") || "—"}</b></span></div><div class="mx-seq">${M.seq(M.melTokens(REC.mel, REC.bpm).slice(0, 24))}</div></div>`;
      $("useIt").disabled = false;
    } else { box.innerHTML = `<p class="hint">This bhajan has not been analysed yet (a few hundred are added every day). You can still sing along with it, and set the music by ear below; use the tuner to find its Sa.</p>`; $("useIt").disabled = true }
    $("detBox").innerHTML = M.details(REC, { title: t[0] + " · " + a.n }); M.bindScript($("detBox"), () => pick(aid, i));
    document.dispatchEvent(new CustomEvent("studio:pick"));
  }
  function useBhajan(quiet) {
    if (!REC || REC.err) return;
    $("sa").value = REC.sa.pc; const hz = REC.sa.hz || 0;
    $("oct").value = hz ? (hz < 120 ? -1 : hz < 240 ? 0 : 1) : 0;
    $("fine").value = REC.sa.cents || 0;
    const rid = (REC.raags[0] || [])[0]; if (rid) $("raag").value = rid;
    $("taal").value = REC.taal.id; $("bpm").value = Math.max(40, Math.min(240, REC.bpm));
    if (REC.mel && REC.mel.length) $("mel").value = M.tokenText(M.melTokens(REC.mel, REC.bpm));
    const has = new Set(REC.inst.map(x => x[0]));
    INST.forEach(([k]) => { E.parts[k].on = k === "tanpura" || has.has(k) || (k === "harmonium" && !has.has("keyboard")) || (k === "tabla" && !has.has("dholak")) });
    drawInsts(); apply(); if (!quiet) $("s2").scrollIntoView({ behavior: "smooth" });
  }

  /* ---------- 2. instruments ---------- */
  function drawInsts() {
    $("insts").innerHTML = INST.map(([k, n, gu]) => `<div class="inst${E.parts[k].on ? " on" : ""}"><label><input type="checkbox" data-on="${k}"${E.parts[k].on ? " checked" : ""}> <b>${n}</b> <small>${gu}</small></label><input type="range" min="0" max="1.2" step="0.05" value="${E.parts[k].vol}" data-vol="${k}" aria-label="${n} volume"></div>`).join("");
  }
  $("insts").addEventListener("change", e => { const k = e.target.dataset.on; if (k) { E.parts[k].on = e.target.checked; e.target.closest(".inst").classList.toggle("on", e.target.checked); save(); sheet() } });
  $("insts").addEventListener("input", e => { const k = e.target.dataset.vol; if (k) { E.setVol(k, +e.target.value); save() } });
  E.onBeat = (b, m) => { const tv = $("taalView"); tv.querySelectorAll("td.on").forEach(x => x.classList.remove("on")); const c = tv.querySelector(`td[data-m="${m}"]`); if (c) c.classList.add("on"); const mv = $("melView").querySelectorAll(".tk"); mv.forEach(x => x.classList.remove("on")); if (mv.length && E.melody.length) { const k = E.loopMelody ? b % E.melody.length : b; if (mv[k]) mv[k].classList.add("on") } };

  function playMusic() { apply(); const c = actx(); return E.start(c, c.destination) }
  function stopMusic() { E.stop(); document.querySelectorAll("#taalView td.on,#melView .tk.on").forEach(x => x.classList.remove("on")) }

  /* ---------- 3. voice ---------- */
  const mode = () => (document.querySelector("input[name=mode]:checked") || {}).value || "music";
  async function record() {
    const c = actx(); stopAll();
    try { await V.mic() } catch (e) { $("recInfo").textContent = "The microphone was not allowed. Allow it in the browser's address bar and try again."; return }
    recorder = new V.Recorder(c);
    const m = mode(); const cyc = E.taal ? E.taal.matras * 60 / E.bpm : 4;
    const take = { id: ++nTake, name: "Take " + nTake, mode: m, offset: 0, fix: 0, vol: 1, preset: "natural", shift: 0, tune: 0, reverb: 0.15, echo: 0, raw: null, out: null };
    $("recB").disabled = true; $("recS").disabled = false;
    if (m === "orig") {
      if (!PICK) { $("recInfo").textContent = "Pick a bhajan in step 1 first."; $("recB").disabled = false; $("recS").disabled = true; return }
      take.origAt = au.currentTime || 0; take.offset = 0;
      au.playbackRate = 1; await au.play().catch(() => { });
      const t0 = await recorder.start(); take.offset = 0; take.recAt = t0;
    } else if (m === "music") {
      const t0 = playMusic(); const startRec = t0 + ($("count").checked ? cyc : 0);
      $("recInfo").textContent = $("count").checked ? "Count-in… start singing on the sam (X)." : "Recording…";
      await new Promise(r => setTimeout(r, Math.max(0, (startRec - c.currentTime) * 1000 - 40)));
      const tr = await recorder.start(); take.offset = tr - t0; take.beat0 = 0;
    } else { await recorder.start() }
    $("recInfo").textContent = "● Recording… press ■ Stop when done.";
    recorder.take = take;
  }
  async function stopRec() {
    if (!recorder) return; const take = recorder.take; const b = recorder.stop(); recorder = null;
    $("recB").disabled = false; $("recS").disabled = true; stopMusic(); au.pause();
    if (!b || b.duration < 0.5) { $("recInfo").textContent = "That take was too short."; return }
    take.raw = b; $("recInfo").textContent = `${take.name} saved (${b.duration.toFixed(1)} s).`;
    TAKES.push(take); await render(take); drawTakes();
  }
  async function render(take) {
    const r = T.raagById[$("raag").value], P = V.PRESETS[take.preset] || {};
    const pcs = r ? r.pcs : [0, 2, 4, 5, 7, 9, 11];
    take.out = await V.process(take.raw, { shift: (P.shift || 0) + take.shift, tune: take.tune ? { saHz: E.sa, pcs, amount: take.tune } : null, reverb: Math.max(take.reverb, P.reverb || 0), echo: take.echo, warm: P.warm || 0, bright: P.bright || 0, chorus: P.chorus || 0, gain: take.vol });
  }
  function drawTakes() {
    if (!TAKES.length) { $("takes").innerHTML = `<p class="hint">No takes yet.</p>`; return }
    $("takes").innerHTML = TAKES.map(t => `<div class="take" data-t="${t.id}">
<div class="row"><b>${esc(t.name)}</b><small class="hint">${t.raw.duration.toFixed(1)} s · sung ${t.mode === "orig" ? "with the original" : t.mode === "music" ? "with the new music" : "alone"}</small>
<button class="btn" data-act="play">▶ Play</button><button class="btn" data-act="dl">⬇ WAV</button><button class="btn" data-act="del">✕ Delete</button></div>
<div class="grid2">
<label class="fld">Voice change<select data-k="preset">${Object.entries(V.PRESETS).map(([k, p]) => `<option value="${k}"${t.preset === k ? " selected" : ""}>${p.n}</option>`).join("")}</select></label>
<label class="fld">Pitch <span>${t.shift > 0 ? "+" : ""}${t.shift} semitones</span><input type="range" data-k="shift" min="-12" max="12" step="1" value="${t.shift}"></label>
<label class="fld">Tune to the raag's swars <span>${Math.round(t.tune * 100)}%</span><input type="range" data-k="tune" min="0" max="1" step="0.1" value="${t.tune}"></label>
<label class="fld">Hall (reverb) <span>${Math.round(t.reverb * 100)}%</span><input type="range" data-k="reverb" min="0" max="1" step="0.05" value="${t.reverb}"></label>
<label class="fld">Echo <span>${Math.round(t.echo * 100)}%</span><input type="range" data-k="echo" min="0" max="1" step="0.05" value="${t.echo}"></label>
<label class="fld">Volume <span>${Math.round(t.vol * 100)}%</span><input type="range" data-k="vol" min="0" max="1.5" step="0.05" value="${t.vol}"></label>
<label class="fld">Timing fix <span>${t.fix} ms</span><input type="range" data-k="fix" min="-400" max="400" step="10" value="${t.fix}"></label>
</div></div>`).join("");
  }
  $("takes").addEventListener("change", async e => {
    const el = e.target, k = el.dataset.k; if (!k) return; const t = TAKES.find(x => x.id === +el.closest(".take").dataset.t);
    t[k] = k === "preset" ? el.value : +el.value; const lab = el.parentElement.querySelector("span"); if (lab && k !== "preset") lab.textContent = k === "shift" ? `${t.shift > 0 ? "+" : ""}${t.shift} semitones` : k === "fix" ? `${t.fix} ms` : `${Math.round(t[k] * 100)}%`;
    if (k !== "fix") { el.closest(".take").style.opacity = .6; await render(t); el.closest(".take").style.opacity = 1 }
  });
  $("takes").addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return; const t = TAKES.find(x => x.id === +b.closest(".take").dataset.t);
    if (b.dataset.act === "play") { stopAll(); const c = actx(); const s = c.createBufferSource(); s.buffer = t.out; s.connect(c.destination); s.start(); playingAll.push(s) }
    if (b.dataset.act === "dl") download(V.wav(t.out), `${slug()}-${t.name.replace(/\s+/g, "-").toLowerCase()}.wav`);
    if (b.dataset.act === "del") { TAKES = TAKES.filter(x => x !== t); drawTakes() }
  });
  function tune(hz) {
    if (!hz) { $("tSw").textContent = "–"; $("tHz").textContent = "Sing a note"; $("tNd").style.left = "50%"; return }
    const semi = 12 * Math.log2(hz / E.sa), r = Math.round(semi), cents = Math.round((semi - r) * 100), code = M.CODES[((r % 12) + 12) % 12], oct = Math.floor(r / 12);
    $("tSw").innerHTML = M.swar(code, oct); $("tHz").textContent = `${hz.toFixed(1)} Hz · ${cents > 0 ? "+" : ""}${cents} cents from ${M.FULL[code]}`;
    $("tNd").style.left = (50 + cents) + "%"; $("tNd").className = Math.abs(cents) < 12 ? "ok" : "";
  }
  async function toggleTuner() {
    if (tuner) { tuner.stop(); tuner = null; $("tOn").textContent = "🎤 Start tuner"; tune(0); return }
    try { apply(); tuner = new V.Tuner(actx(), tune); await tuner.start(); $("tOn").textContent = "■ Stop tuner" } catch (e) { tuner = null; $("tHz").textContent = "The microphone was not allowed." }
  }

  /* ---------- 4. mix ---------- */
  function stopAll() { stopMusic(); playingAll.forEach(s => { try { s.stop() } catch (e) { } }); playingAll = []; if (!recorder) au.pause() }
  async function playAll() {
    stopAll(); apply(); const c = actx(); const t0 = c.currentTime + 0.2;
    const withOrig = $("mxOrig").checked && PICK, withMusic = $("mxMusic").checked, withTakes = $("mxTakes").checked;
    if (withMusic) E.start(c, c.destination, t0 - 0.06);
    if (withTakes) TAKES.forEach(t => { const s = c.createBufferSource(); s.buffer = t.out; s.connect(c.destination); const at = t0 + (t.mode === "music" ? t.offset : 0) + t.fix / 1000; s.start(Math.max(c.currentTime, at), Math.max(0, c.currentTime - at)); playingAll.push(s) });
    if (withOrig) { const ot = TAKES.find(t => t.mode === "orig"); au.currentTime = ot ? ot.origAt : 0; setTimeout(() => au.play().catch(() => { }), (t0 - c.currentTime) * 1000) }
  }
  async function exportMix(onlyMusic) {
    apply(); $("expInfo").textContent = "Mixing…";
    const takes = onlyMusic || !$("mxTakes").checked ? [] : TAKES;
    const spb = 60 / E.bpm; let secs = takes.reduce((m, t) => Math.max(m, (t.mode === "music" ? t.offset : 0) + t.fix / 1000 + t.out.duration), 0);
    if (!secs) secs = E.taal.matras * spb * 8;
    const beats = Math.ceil(secs / spb);
    const music = (onlyMusic || $("mxMusic").checked) ? await E.render(beats) : null;
    const sr = 44100, oc = new OfflineAudioContext(2, Math.ceil((secs + 2) * sr), sr);
    if (music) { const s = oc.createBufferSource(); s.buffer = music; s.connect(oc.destination); s.start(0) }
    takes.forEach(t => { const s = oc.createBufferSource(); s.buffer = t.out; s.connect(oc.destination); const at = 0.02 + (t.mode === "music" ? t.offset : 0) + t.fix / 1000; s.start(Math.max(0, at), Math.max(0, -at)) });
    const out = await oc.startRendering();
    let mx = 0; for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) mx = Math.max(mx, Math.abs(d[i])) }
    if (mx > 0.98) for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= 0.98 / mx }
    download(V.wav(out), `${slug()}-${onlyMusic ? "music" : "mix"}.wav`); $("expInfo").textContent = `Saved ${mmss(out.duration)} of audio.`;
  }
  const slug = () => (PICK ? PICK.a.t[PICK.i][0] : "bhajan").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bhajan";
  function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000) }

  /* ---------- notation sheet ---------- */
  function sheet() {
    if (!T || !E.taal) return;
    const r = T.raagById[$("raag").value], tl = E.taal, pc = ((+$("sa").value) % 12 + 12) % 12, mel = E.melody;
    let rows = "";
    if (mel.length) {
      for (let s = 0; s < mel.length; s += tl.matras) {
        const cells = []; for (let k = 0; k < tl.matras; k++) { const tk = mel[s + k]; cells.push(tk ? M.seq([tk]) : "") }
        rows += M.taalGrid(tl, cells);
      }
    }
    const on = INST.filter(([k]) => E.parts[k].on).map(([k]) => k);
    const mcells = []; let m = 0; tl.vibhag.forEach((v, vi) => { for (let k = 0; k < v; k++, m++) mcells.push(k === 0 ? (tl.marks[vi] === "0" ? "ṭ" : "ṭhaṅ") : "·") });
    $("sheet").innerHTML = `<div class="mx-grid"><div class="mx-box"><dl><dt>Sa</dt><dd><b>${M.WEST[pc]}</b> (${E.sa.toFixed(1)} Hz) · harmonium ${esc(T.keys[pc])}</dd><dt>Raag</dt><dd>${esc(r ? r.n : "—")}</dd><dt>Taal</dt><dd>${esc(tl.n)} · ${tl.matras} matras (${tl.vibhag.join("+")})</dd><dt>Laya</dt><dd>${E.bpm} beats/min</dd><dt>Instruments</dt><dd>${on.map(k => INST.find(x => x[0] === k)[1]).join(", ") || "—"}</dd></dl></div>${r ? M.raagCard(r) : ""}</div>
<h4>Vocal, harmonium and bansuri: melody in the taal</h4>${rows || `<p class="hint">Write a melody in step 2 to see it set in the taal here.</p>`}
<h4>Tabla / dholak: theka</h4>${M.taalGrid(tl)}<p class="mx-note">X = sam, 0 = khali, numbers = tali. Each cell is one matra.</p>
<h4>Manjira</h4>${M.taalGrid(tl, mcells)}<p class="mx-note">ṭhaṅ = open ring (sam and tali), ṭ = damped stroke (khali)${tl.matras <= 8 ? ", · = light stroke" : ""}.</p>
<h4>Kartal</h4><p class="mx-seq">${Array.from({ length: tl.matras }, (_, i) => i === 0 ? "<b>X</b>" : "ṭa").join(" · ")}${tl.matras <= 8 ? " (with an off-beat stroke between)" : ""}</p>
<h4>Tanpura tuning</h4><p class="mx-seq">${E.noPa ? M.swar("m", -1) : M.swar("P", -1)} ${M.swar("S", 0)} ${M.swar("S", 0)} ${M.swar("S", -1)}</p>
<h4>Harmonium keys for these swars</h4><p class="mx-seq">${(r ? r.pcs : [0, 2, 4, 5, 7, 9, 11]).map(p => `${M.swar(M.CODES[p], 0)}<small style="font-size:11px">=${M.WEST[(pc + p) % 12]}</small>`).join(" ")}</p>
<h4>Sources</h4><ul class="mx-src">${T.sources.map(s => `<li><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a></li>`).join("")}</ul>`;
  }

  /* ---------- wire up ---------- */
  Promise.all([M.load(), fetch("data/audio/bhaktisound.json").then(r => r.json())]).then(([th, cat]) => {
    T = th; CAT = cat; M.addCss();
    $("sa").innerHTML = T.keys.map((k, i) => `<option value="${i}">${esc(k)}</option>`).join("");
    $("raag").innerHTML = Object.entries(T.thaats).map(([tk, t]) => `<optgroup label="${esc(t.n)} thaat">${T.raags.filter(r => r.thaat === tk).map(r => `<option value="${r.id}">${esc(r.n)}</option>`).join("")}</optgroup>`).join("");
    $("taal").innerHTML = T.taals.map(t => `<option value="${t.id}">${esc(t.n)} (${t.matras})</option>`).join("");
    $("oRate").innerHTML = [0.75, 0.9, 1, 1.1, 1.25].map(r => `<option value="${r}"${r === 1 ? " selected" : ""}>${r}×</option>`).join("");
    $("sa").value = saved.pc != null ? saved.pc : 1; $("oct").value = saved.oct != null ? saved.oct : 0; $("fine").value = saved.fine || 0;
    $("raag").value = saved.raag || "yaman"; $("taal").value = saved.taal || "keherwa"; $("bpm").value = saved.bpm || 96;
    $("mel").value = saved.mel != null ? saved.mel : ""; $("loop").checked = saved.loop !== false;
    if (saved.parts) Object.keys(E.parts).forEach(k => { if (saved.parts[k]) Object.assign(E.parts[k], saved.parts[k]) });
    if (!$("mel").value) fill("aroh");
    drawInsts(); apply();
    const m = location.hash.match(/^#a([^/]+)\/(\d+)/); if (m) pick(m[1], +m[2]);
  });
  ["sa", "oct", "fine", "raag", "taal", "bpm", "loop"].forEach(id => $(id).addEventListener("input", () => { const was = E.playing; apply(); if (was && (id === "bpm" || id === "taal" || id === "sa" || id === "oct")) playMusic() }));
  let mt = null; $("mel").addEventListener("input", () => { clearTimeout(mt); mt = setTimeout(apply, 250) });
  document.querySelectorAll("[data-fill]").forEach(b => b.onclick = () => fill(b.dataset.fill));
  $("q").addEventListener("input", search);
  $("hits").addEventListener("click", e => { const b = e.target.closest("button[data-a]"); if (b) pick(b.dataset.a, +b.dataset.i) });
  $("noB").onclick = () => { PICK = null; REC = null; $("pick").classList.add("hidden"); au.pause(); $("detBox").innerHTML = ""; history.replaceState(null, "", location.pathname); document.dispatchEvent(new CustomEvent("studio:pick")); $("s2").scrollIntoView({ behavior: "smooth" }) };
  $("useIt").onclick = () => useBhajan();
  $("oPP").onclick = () => au.paused ? au.play() : au.pause();
  au.onplay = () => $("oPP").textContent = "⏸"; au.onpause = () => $("oPP").textContent = "▶";
  au.ontimeupdate = () => { $("oCur").textContent = mmss(au.currentTime); if (au.duration) { $("oDur").textContent = mmss(au.duration); $("oSeek").value = au.currentTime / au.duration * 1000 } };
  $("oSeek").oninput = e => { if (au.duration) au.currentTime = e.target.value / 1000 * au.duration };
  $("oRate").onchange = e => { au.playbackRate = +e.target.value; au.preservesPitch = true };
  $("oVol").oninput = e => au.volume = +e.target.value;
  $("mPlay").onclick = playMusic; $("mStop").onclick = stopMusic;
  $("recB").onclick = record; $("recS").onclick = stopRec; $("tOn").onclick = toggleTuner;
  $("pAll").onclick = playAll; $("sAll").onclick = stopAll;
  $("exp").onclick = () => exportMix(false); $("expM").onclick = () => exportMix(true);
  $("print").onclick = () => { document.body.classList.add("print-sheet"); window.print(); setTimeout(() => document.body.classList.remove("print-sheet"), 500) };
  $("toDet").addEventListener("click", e => { if (REC) { e.preventDefault(); $("det").scrollIntoView({ behavior: "smooth" }) } });
  /* a take made elsewhere (the karaoke section) joins "Your takes", so it gets the same voice changes and goes in the mix */
  async function addTake(t) {
    const take = Object.assign({ id: ++nTake, name: "Take " + nTake, mode: "solo", offset: 0, fix: 0, vol: 1, preset: "natural", shift: 0, tune: 0, reverb: 0.15, echo: 0 }, t, { id: nTake });
    TAKES.push(take); await render(take); drawTakes(); return take;
  }
  window.SPStudio = {
    E, get takes() { return TAKES }, apply, pick, exportMix, playAll, stopAll, stopMusic, addTake, actx, au, download, slug,
    useBhajan: () => useBhajan(true), get T() { return T }, get picked() { return PICK }, get rec() { return REC }
  };
})();
