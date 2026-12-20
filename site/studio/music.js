/* Music details for a bhajan: Sa, raag, thaat, swars, taal, laya, instruments heard and notation for each.
   Shared by audio.html (the Music details panel) and studio.html (the Music studio).
   Reads data/audio/theory.json (raags, taals, instruments; built by tools/studio/theory.py) and
   data/audio/music/a<album>.json (what tools/studio/analyze.py heard in each track).
   API: window.SPMusic = {load, album, rec, swar, seq, melTokens, parseTokens, taalGrid, raagCard, details, script, setScript}
   Swar codes: S r R g G m M P d D n N (lower case = komal, M = tivra Ma), "." before = mandra, "'" after = taar, "-" = hold. */
(function () {
  "use strict";
  const BASE = (function () { const s = document.currentScript && document.currentScript.src || ""; return s ? s.replace(/site\/studio\/music\.js.*$/, "") : "" })();
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CODES = ["S", "r", "R", "g", "G", "m", "M", "P", "d", "D", "n", "N"];
  const NAMES = {
    en: { S: "S", R: "R", G: "G", m: "M", P: "P", D: "D", N: "N" },
    gu: { S: "સા", R: "રે", G: "ગ", m: "મ", P: "પ", D: "ધ", N: "ની" },
    hi: { S: "सा", R: "रे", G: "ग", m: "म", P: "प", D: "ध", N: "नि" }
  };
  const FULL = { S: "Sa", r: "komal Re", R: "Re", g: "komal Ga", G: "Ga", m: "Ma", M: "tivra Ma", P: "Pa", d: "komal Dha", D: "Dha", n: "komal Ni", N: "Ni" };
  const WEST = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  let T = null, tp = null; const albums = {};
  let SCRIPT = (function () { try { return localStorage.getItem("mx-script") || "gu" } catch (e) { return "gu" } })();

  const css = `
.mx{font-size:15px;line-height:1.5}
.mx h3{font-family:var(--f-read,Georgia,serif);font-size:19px;margin:18px 0 6px;line-height:1.25}
.mx h4{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3,#86918d);margin:14px 0 6px;font-weight:600}
.mx .mx-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}
.mx .mx-chip{border:1px solid var(--line,#d8dcd1);border-radius:999px;padding:3px 11px;font-size:13.5px;background:var(--surface,#fff)}
.mx .mx-chip b{font-weight:650}
.mx .mx-note{color:var(--ink-2,#55625f);font-size:13.5px;margin:4px 0}
.mx .mx-warn{background:var(--saffron-soft,#f8e2cb);border-radius:10px;padding:8px 12px;font-size:13.5px;margin:8px 0}
.mx .mx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
.mx .mx-box{border:1px solid var(--line,#d8dcd1);border-radius:12px;padding:10px 12px;background:var(--surface,#fff)}
.mx .mx-box dl{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;margin:0;font-size:14px}.mx .mx-box dt{color:var(--ink-3,#86918d)}.mx .mx-box dd{margin:0}
.mx .mx-bars{display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;height:96px;margin:6px 0 2px}
.mx .mx-bars i{display:block;background:var(--saffron,#b9560c);border-radius:4px 4px 0 0;min-height:2px;opacity:.85}
.mx .mx-bars i.out{background:var(--ink-3,#86918d);opacity:.35}
.mx .mx-blab{display:grid;grid-template-columns:repeat(12,1fr);gap:4px;text-align:center;font-size:13px}
.mx .mx-conf{display:inline-block;width:70px;height:7px;border-radius:4px;background:var(--sunk,#e9ebe3);vertical-align:middle;margin-left:6px;overflow:hidden}
.mx .mx-conf i{display:block;height:100%;background:var(--peacock,#0e5a61)}
.mx .sw{display:inline-block;position:relative;padding:0 .08em;font-weight:600;line-height:1.6}
.mx .sw.k,.mxs .sw.k{text-decoration:underline;text-underline-offset:3px}
.mx .sw.t::before,.mxs .sw.t::before{content:"";position:absolute;left:50%;top:-.05em;height:.38em;border-left:1.5px solid currentColor}
.mx .sw.lo::after,.mxs .sw.lo::after{content:"•";position:absolute;left:50%;bottom:-.72em;translate:-50% 0;font-size:.6em}
.mx .sw.hi::after,.mxs .sw.hi::after{content:"•";position:absolute;left:50%;top:-.78em;translate:-50% 0;font-size:.6em}
.mxs .sw{display:inline-block;position:relative;padding:0 .08em;font-weight:600}
.mx .mx-seq{font-size:17px;line-height:2.3;word-spacing:.25em}
.mx .mx-seq .hold{color:var(--ink-3,#86918d)}
.mx table.mx-taal{border-collapse:collapse;width:100%;font-size:14px;table-layout:fixed;margin-top:4px}
.mx .mx-taal td{border:1px solid var(--line,#d8dcd1);padding:5px 2px;text-align:center;vertical-align:top}
.mx .mx-taal td.vs{border-left:2.5px solid var(--ink-2,#55625f)}
.mx .mx-taal .mk{display:block;font-size:12px;color:var(--saffron-strong,#9a4507);font-weight:700}
.mx .mx-taal .n{display:block;font-size:11px;color:var(--ink-3,#86918d)}
.mx .mx-taal td.on{background:var(--saffron-soft,#f8e2cb)}
.mx .mx-wrap{overflow-x:auto}
.mx .mx-inst{display:grid;grid-template-columns:minmax(120px,170px) 1fr;gap:6px 12px;align-items:start;border-top:1px solid var(--line,#d8dcd1);padding:8px 0}
.mx .mx-inst b{display:block}.mx .mx-inst small{color:var(--ink-3,#86918d)}
.mx .mx-src{font-size:13px;color:var(--ink-2,#55625f)}.mx .mx-src li{margin:2px 0}
.mx .mx-scr{display:inline-flex;border:1px solid var(--line,#d8dcd1);border-radius:999px;overflow:hidden;vertical-align:middle}
.mx .mx-scr button{border:0;background:none;padding:3px 10px;font-size:13px;cursor:pointer}.mx .mx-scr button[aria-pressed=true]{background:var(--ink,#15211f);color:var(--paper,#fff)}
`;
  function addCss() { if (document.getElementById("mx-css")) return; const s = document.createElement("style"); s.id = "mx-css"; s.textContent = css; document.head.appendChild(s) }

  function load() {
    if (T) return Promise.resolve(T);
    if (!tp) tp = fetch(BASE + "data/audio/theory.json").then(r => r.json()).then(d => { T = d; d.raagById = {}; d.raags.forEach(r => d.raagById[r.id] = r); d.taalById = {}; d.taals.forEach(t => d.taalById[t.id] = t); d.instById = {}; d.instruments.forEach(i => d.instById[i.id] = i); return d });
    return tp;
  }
  function album(id) {
    if (!albums[id]) albums[id] = fetch(BASE + "data/audio/music/a" + encodeURIComponent(id) + ".json").then(r => r.ok ? r.json() : { t: {} }).catch(() => ({ t: {} }));
    return albums[id];
  }
  let idxP = null;
  function index() { if (!idxP) idxP = fetch(BASE + "data/audio/music/index.json").then(r => r.ok ? r.json() : null).catch(() => null); return idxP }
  function rec(aid, file) { return album(aid).then(a => (a.t || {})[file] || null) }

  /* one swar as HTML: komal underlined, tivra Ma with a stroke, mandra dot below, taar dot above (Bhatkhande style) */
  function swar(code, oct, scr) {
    scr = scr || SCRIPT; const base = code.toUpperCase() === "M" ? "m" : code.toUpperCase();
    const nm = (NAMES[scr] || NAMES.en)[base === "m" ? "m" : base] || code;
    const cls = ["sw"]; if ("rgdn".includes(code)) cls.push("k"); if (code === "M") cls.push("t"); if (oct < 0) cls.push("lo"); if (oct > 0) cls.push("hi");
    return `<span class="${cls.join(" ")}" title="${FULL[code] || code}${oct < 0 ? " (mandra)" : oct > 0 ? " (taar)" : ""}">${esc(nm)}</span>`;
  }
  /* "S R G m P" style text -> tokens [{subs:[{c,o}|{hold}]}] */
  function parseTokens(text) {
    const out = [];
    String(text || "").replace(/[|,]/g, " ").split(/\s+/).filter(Boolean).forEach(tok => {
      const subs = []; const re = /(\.?)([SrRgGmMPdDnN])('?)|(-)/g; let m;
      while ((m = re.exec(tok))) { if (m[4]) subs.push({ hold: true }); else subs.push({ c: m[2], o: m[1] ? -1 : m[3] ? 1 : 0 }) }
      if (subs.length) out.push({ subs });
    });
    return out;
  }
  function tokenText(tokens) { return tokens.map(t => t.subs.map(s => s.hold ? "-" : (s.o < 0 ? "." : "") + s.c + (s.o > 0 ? "'" : "")).join("")).join(" ") }
  function seq(text, scr) {
    const toks = typeof text === "string" ? parseTokens(text) : text;
    return toks.map(t => `<span class="tk">${t.subs.map(s => s.hold ? `<span class="hold">–</span>` : swar(s.c, s.o, scr)).join("")}</span>`).join(" ");
  }
  /* the analysed melody (seconds) -> one token per matra at the track's tempo */
  function melTokens(mel, bpm) {
    if (!mel || !mel.length) return [];
    const beat = 60 / (bpm || 100), toks = [];
    let t = mel[0][3];
    mel.forEach(n => {
      const gap = Math.round((n[3] - t) / beat * 2) / 2;
      for (let g = 0; g < Math.floor(gap); g++) toks.push({ subs: [{ hold: true }] });
      const len = Math.max(0.5, Math.round(n[2] / beat * 2) / 2);
      if (len < 1 && toks.length && toks[toks.length - 1].half) { toks[toks.length - 1].subs.push({ c: n[0], o: n[1] }); delete toks[toks.length - 1].half }
      else { const tk = { subs: [{ c: n[0], o: n[1] }] }; if (len < 1) tk.half = true; toks.push(tk); for (let k = 1; k < Math.round(len); k++) toks.push({ subs: [{ hold: true }] }) }
      t = n[3] + n[2];
    });
    return toks.map(t => ({ subs: t.subs }));
  }
  /* taal grid: matras, vibhag lines, sam/tali/khali marks and theka bols (or any per-matra cells) */
  function taalGrid(taal, cells, on) {
    let html = `<div class="mx-wrap"><table class="mx-taal"><tr>`, m = 0;
    taal.vibhag.forEach((v, vi) => { for (let k = 0; k < v; k++, m++) html += `<td class="${k === 0 && vi > 0 ? "vs" : ""}${on === m ? " on" : ""}" data-m="${m}"><span class="mk">${k === 0 ? esc(taal.marks[vi]) : "&nbsp;"}</span>${cells ? cells[m] : esc(taal.theka[m])}<span class="n">${m + 1}</span></td>` });
    return html + `</tr></table></div>`;
  }
  function raagCard(r, scr) {
    if (!r) return "";
    const th = T.thaats[r.thaat];
    return `<div class="mx-box"><b style="font-size:17px">Raag ${esc(r.n)}</b>
<dl style="margin-top:6px"><dt>Thaat</dt><dd>${esc(th ? th.n : r.thaat)} <span class="mx-note">(${seq(th ? th.swars : "", scr)})</span></dd>
<dt>Aroh</dt><dd class="mx-seq" style="font-size:15px;line-height:2">${seq(r.aroh, scr)}</dd>
<dt>Avroh</dt><dd class="mx-seq" style="font-size:15px;line-height:2">${seq(r.avroh, scr)}</dd>
<dt>Vadi</dt><dd>${r.vadi ? swar(r.vadi, 0, scr) + " " + FULL[r.vadi] : "Differs by tradition"}</dd>
<dt>Samvadi</dt><dd>${r.samvadi ? swar(r.samvadi, 0, scr) + " " + FULL[r.samvadi] : "Differs by tradition"}</dd>
${r.pakad ? `<dt>Pakad</dt><dd class="mx-seq" style="font-size:15px;line-height:2">${seq(r.pakad, scr)}</dd>` : ""}
<dt>Jati</dt><dd>${esc(r.jati)}</dd><dt>Time</dt><dd>${esc(r.time)}</dd><dt>Mood</dt><dd>${esc(r.mood)}</dd></dl>
${r.note ? `<p class="mx-note">${esc(r.note)}</p>` : ""}<p class="mx-note"><a href="${esc(r.wiki)}" target="_blank" rel="noopener">Read about Raag ${esc(r.n)} ↗</a></p></div>`;
  }
  function conf(x) { return `<span class="mx-conf" title="${Math.round(x * 100)}%"><i style="width:${Math.round(Math.max(0.04, Math.min(1, x)) * 100)}%"></i></span>` }
  function level(p) { return p >= 0.25 ? "clearly heard" : p >= 0.08 ? "heard" : "faint" }

  /* notation for one instrument, from what was heard */
  function instNotation(id, ctx) {
    const { r, taal, melT, scr, sa } = ctx;
    const saName = sa ? `${sa.west}${sa.hz ? " (" + sa.hz + " Hz)" : ""}` : "";
    switch (id) {
      case "voice": case "chorus": case "flute": case "sitar": case "santoor": case "violin":
        return melT.length ? `<div class="mx-seq">${seq(melT.slice(0, 32), scr)}</div><small>Sargam of the sung line, one group per matra (rough automatic transcription, see below).</small>` : `<small>Plays the melody; see the raag's aroh and avroh.</small>`;
      case "harmonium": case "keyboard":
        return `<div>Scale: <b>${sa ? esc(T.keys[sa.pc]) : "—"}</b>. Sa = ${esc(saName)}. Press these keys for the swars of this bhajan:</div><div class="mx-seq">${(r && r.swars || []).map(c => `${swar(c, 0, scr)}<small style="font-size:11px;color:var(--ink-3)">=${WEST[(sa.pc + CODES.indexOf(c)) % 12]}</small>`).join(" ")}</div>${melT.length ? `<div class="mx-seq">${seq(melT.slice(0, 24), scr)}</div>` : ""}`;
      case "tabla": case "dholak": case "pakhawaj": case "drumkit":
        return taal ? `${taalGrid(taal)}<small>${esc(taal.n)} theka, ${taal.matras} matras. X = sam (first beat, strongest), 0 = khali (wave), numbers = tali (clap).</small>` : "";
      case "manjira": case "kartal": case "bell":
        if (!taal) return "";
        const cells = []; let m = 0; taal.vibhag.forEach((v, vi) => { for (let k = 0; k < v; k++, m++) cells.push(k === 0 ? (taal.marks[vi] === "0" ? "<b>ṭ</b><br><small>damped</small>" : "<b>ṭhaṅ</b><br><small>open</small>") : (id === "kartal" ? "ṭa" : "·")) });
        return `${taalGrid(taal, cells)}<small>${id === "kartal" ? "A stroke on every matra; the open ring on each tali." : "Open ring on the sam and each tali, damped on khali."}</small>`;
      case "tanpura":
        const noPa = r && r.swars && !r.swars.includes("P");
        return `<div class="mx-seq">${noPa ? swar("m", -1, scr) : swar("P", -1, scr)} ${swar("S", 0, scr)} ${swar("S", 0, scr)} ${swar("S", -1, scr)}</div><small>Four strings, plucked in turn without stopping. Sa = ${esc(saName)}.</small>`;
      default: return "";
    }
  }

  /* the whole Music details panel for one track */
  function details(rec, ctx) {
    addCss();
    ctx = ctx || {}; const scr = SCRIPT;
    const studio = ctx.studioHref ? `<a class="btn pri" href="${esc(ctx.studioHref)}">🎛 Open in the Music studio</a>` : "";
    const scrBtns = `<span class="mx-scr" role="group" aria-label="Notation script">${[["gu", "ગુજરાતી"], ["hi", "हिंदी"], ["en", "S R G"]].map(([k, l]) => `<button type="button" data-scr="${k}" aria-pressed="${k === scr}">${l}</button>`).join("")}</span>`;
    const theoryOnly = !rec || rec.err;
    let html = `<div class="mx">`;
    html += `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between"><div><div class="eyebrow">Music details</div><h3 style="margin-top:2px">${esc(ctx.title || "")}</h3></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${scrBtns}${studio}</div></div>`;
    if (theoryOnly) {
      html += `<p class="mx-warn">This bhajan has not been listened to yet. A few hundred tracks are analysed every day, so its Sa, raag, taal and instruments will appear here soon. ${ctx.progress || ""} Meanwhile the Music studio can play any raag and taal for you to sing with.</p>`;
      return html + sourcesHTML() + `</div>`;
    }
    const r = rec, sa = r.sa || {};
    const raags = (r.raags || []).map(([id, p]) => [T.raagById[id], p]).filter(x => x[0]);
    const top = raags[0] && raags[0][0];
    const taal = T.taalById[(r.taal || {}).id] || T.taalById.keherwa;
    const melT = melTokens(r.mel, r.bpm);
    const ictx = { r, taal, melT, scr, sa };
    html += `<p class="mx-warn">Everything below was worked out automatically by listening to the recording (see “How this was found”). Treat it as a good first guess that a musician should confirm.</p>`;
    html += `<div class="mx-chips"><span class="mx-chip">Sa (key) <b>${esc(sa.west || "?")}</b> · ${esc(sa.key || "")}${sa.hz ? " · " + sa.hz + " Hz" : ""}</span>
<span class="mx-chip">Closest raag <b>${esc(top ? top.n : "—")}</b>${raags[0] ? conf(raags[0][1]) : ""}</span>
<span class="mx-chip">Thaat <b>${esc((T.thaats[r.thaat] || {}).n || "—")}</b></span>
<span class="mx-chip">Taal <b>${esc(taal.n)}</b> (${taal.matras} matras, guess${r.taal && r.taal.conf != null ? " " + Math.round(r.taal.conf * 100) + "%" : ""})</span>
<span class="mx-chip">Laya <b>${esc(r.laya || "")}</b> · ${r.bpm || "?"} beats/min</span>
<span class="mx-chip">Length <b>${Math.floor((r.d || 0) / 60)}:${String(Math.round((r.d || 0) % 60)).padStart(2, "0")}</b></span></div>`;
    // Sur
    html += `<h4>Sur · સૂર</h4><div class="mx-grid"><div class="mx-box"><dl>
<dt>Sa</dt><dd><b>${esc(sa.west || "?")}</b>${sa.hz ? ` = ${sa.hz} Hz` : ""}${sa.cents ? ` (${sa.cents > 0 ? "+" : ""}${sa.cents} cents from A440 tuning)` : ""}</dd>
<dt>Harmonium</dt><dd>${esc(sa.key || "—")} — start the scale on this key</dd>
${sa.voiceHz ? `<dt>Voice centre</dt><dd>${sa.voiceHz} Hz</dd>` : ""}
<dt>Swars used</dt><dd class="mx-seq" style="font-size:16px;line-height:2">${(r.swars || []).map(c => swar(c, 0, scr)).join(" ")}</dd></dl></div>
<div class="mx-box"><div class="mx-note" style="margin:0">How much each swar sounds (whole recording)</div><div class="mx-bars">${(r.prof || []).map((v, i) => `<i class="${(r.swars || []).includes(CODES[i]) ? "" : "out"}" style="height:${Math.round(v / Math.max(...r.prof) * 100)}%" title="${FULL[CODES[i]]}: ${Math.round(v * 100)}%"></i>`).join("")}</div><div class="mx-blab">${CODES.map(c => swar(c, 0, scr)).join("")}</div></div></div>`;
    // Raag
    html += `<h4>Raag · રાગ</h4><p class="mx-note">Matched by the swars used. Bhajans are often sung in a light, mixed form of a raag, so the closest matches are listed with how well each fits.</p>`;
    html += `<div class="mx-chips">${raags.map(([rg, p]) => `<span class="mx-chip"><b>${esc(rg.n)}</b>${conf(p)}</span>`).join("")}</div>`;
    html += `<div class="mx-grid">${raags.slice(0, 2).map(([rg]) => raagCard(rg, scr)).join("")}</div>`;
    // Taal
    html += `<h4>Taal and laya · તાલ અને લય</h4><div class="mx-box"><dl><dt>Taal</dt><dd><b>${esc(taal.n)}</b>, ${taal.matras} matras in ${taal.vibhag.length} vibhags (${taal.vibhag.join("+")})${taal.note ? ". " + esc(taal.note) : ""}</dd><dt>Laya</dt><dd>${esc(r.laya)} · about ${r.bpm} beats a minute</dd></dl>${taalGrid(taal)}<p class="mx-note">The taal is guessed from whether the beats group in threes (Dadra family) or fours (Keherwa family). Listen for the sam and check.</p></div>`;
    // Instruments
    const heard = (r.inst || []).filter(([id]) => T.instById[id]);
    html += `<h4>Instruments heard · વાદ્યો</h4>`;
    if (!heard.length) html += `<p class="mx-note">No single instrument stood out clearly. Notation for the usual bhajan set is shown.</p>`;
    const list = heard.length ? heard : [["voice", 0], ["harmonium", 0], ["tabla", 0], ["manjira", 0]];
    if (!list.some(x => x[0] === "tanpura")) list.push(["tanpura", 0]);
    list.forEach(([id, p]) => {
      const ins = T.instById[id];
      html += `<div class="mx-inst"><div><b>${esc(ins.n)}</b><small>${esc(ins.gu)} · ${esc(ins.family)}</small><br><small>${p ? level(p) + conf(Math.min(1, p * 2.5)) : (id === "tanpura" ? "drone for practice" : "usual in bhajans")}</small></div><div><div class="mx-note" style="margin-top:0">${esc(ins.role)} <i>Notation: ${esc(ins.notation)}.</i></div>${instNotation(id, ictx)}</div></div>`;
    });
    // Melody
    html += `<h4>Melody (sargam) · સ્વરલિપિ</h4>`;
    html += melT.length ? `<div class="mx-box"><div class="mx-seq">${seq(melT, scr)}</div><p class="mx-note">A rough automatic transcription of about ${Math.round((r.mel[r.mel.length - 1][3] + r.mel[r.mel.length - 1][2]) - r.mel[0][3])} seconds from ${Math.floor(r.melT0 / 60)}:${String(Math.round(r.melT0 % 60)).padStart(2, "0")} into the recording: the strongest melodic line, rounded to the nearest swar. Each group is one matra; – holds the note; a dot below = lower octave, above = upper octave, underline = komal, stroke = tivra.</p></div>` : `<p class="mx-note">No clear melodic line could be followed in the sampled passage.</p>`;
    // How
    html += `<h4>How this was found</h4><ul class="mx-src"><li>Sa: the most-sounded swar together with its Pa (or Ma), from the spectral peaks of the whole recording, tuned to the singer's own pitch.</li><li>Raag and thaat: the swars used, compared with the aroh and avroh of ${T.raags.length} raags.</li><li>Tempo and taal: beat tracking of the whole recording, then whether beats group in 3s or 4s.</li><li>Instruments and voices: the Audio Spectrogram Transformer (MIT), trained on Google's AudioSet, run on five 10-second slices. AudioSet has no harmonium class: harmonium is heard as accordion or reed organ.</li><li>The recording itself stays on the BhaktiSound server; only these numbers are kept.</li></ul>`;
    if (r.tags && r.tags.length) html += `<p class="mx-note">Raw sound labels: ${r.tags.map(([l, p]) => `${esc(l)} ${Math.round(p * 100)}%`).join(" · ")}</p>`;
    return html + sourcesHTML() + `</div>`;
  }
  function sourcesHTML() {
    if (!T) return "";
    return `<h4>Sources</h4><ul class="mx-src">${T.sources.map(s => `<li><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a></li>`).join("")}<li><a href="https://www.swaminarayan.faith/bhaktisound/" target="_blank" rel="noopener">BhaktiSound, Shree Swaminarayan Mandir Bhuj</a> — the recordings</li></ul>`;
  }
  function bindScript(root, rerender) {
    root.querySelectorAll("[data-scr]").forEach(b => b.onclick = () => { setScript(b.dataset.scr); rerender() });
  }
  function setScript(s) { SCRIPT = s; try { localStorage.setItem("mx-script", s) } catch (e) { } }

  window.SPMusic = { load, album, index, rec, swar, seq, parseTokens, tokenText, melTokens, taalGrid, raagCard, details, bindScript, addCss, setScript, get script() { return SCRIPT }, CODES, WEST, FULL, get T() { return T } };
})();
