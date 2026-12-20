/* Checks for the Music studio's pure functions: sargam parsing, melody-to-matra conversion and the voice pitch shifter.
   Run: node tools/studio/test_studio.js */
"use strict";
const assert = require("assert"), path = require("path"), fs = require("fs");
global.window = {}; global.document = { currentScript: null };
const root = path.join(__dirname, "..", "..");
require(path.join(root, "site/studio/music.js")); require(path.join(root, "site/studio/voice.js"));
const M = window.SPMusic, V = window.SPVoice;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++ };

// sargam parsing
const t = M.parseTokens(".N S R G | m P - SR S'");
ok(t.length === 9, "9 matras");
ok(t[0].subs[0].c === "N" && t[0].subs[0].o === -1, "mandra Ni");
ok(t[7].subs.length === 2, "two swars share a matra");
ok(t[8].subs[0].o === 1, "taar Sa");
ok(t[6].subs[0].hold, "hold");
ok(M.tokenText(t) === ".N S R G m P - SR S'", "round trip");
// melody (seconds) -> matras at 120 bpm (0.5 s a matra)
const mt = M.melTokens([["S", 0, 0.5, 10], ["R", 0, 1.0, 10.5], ["G", 0, 0.5, 12]], 120);
ok(M.tokenText(mt) === "S R - - G", "melTokens: " + M.tokenText(mt));
// theory file is consistent
const T = JSON.parse(fs.readFileSync(path.join(root, "data/audio/theory.json"), "utf8"));
T.taals.forEach(x => ok(x.theka.length === x.matras && x.vibhag.reduce((a, b) => a + b) === x.matras, x.n));
T.raags.forEach(r => ok(r.pcs.includes(0) && T.thaats[r.thaat], r.n));
// pitch shifter keeps timing and moves pitch by the asked semitones
const sr = 44100, x = new Float32Array(sr * 1.5);
for (let i = 0; i < x.length; i++) { const p = 2 * Math.PI * 150 * i / sr; x[i] = 0.3 * Math.sin(p) + 0.15 * Math.sin(2 * p) + 0.08 * Math.sin(3 * p) }
for (const sh of [-5, 3, 7]) {
  const y = V.shiftPitch(x, sr, sh); const f = V.yin(y.slice(sr * 0.5, sr * 0.5 + 4096), sr), want = 150 * 2 ** (sh / 12);
  ok(y.length === x.length && Math.abs(1200 * Math.log2(f / want)) < 15, `shift ${sh}: ${f.toFixed(1)} Hz, want ${want.toFixed(1)}`);
}
// tune-to-raag pulls 150 Hz (between Sa 138.6 and Re 155.6) onto Re
const tuned = V.shiftPitch(x, sr, 0, { saHz: 138.6, pcs: [0, 2, 4, 5, 7, 9, 11], amount: 1 });
const ft = V.yin(tuned.slice(sr * 0.5, sr * 0.5 + 4096), sr);
ok(Math.abs(1200 * Math.log2(ft / (138.6 * 2 ** (2 / 12)))) < 15, "tuned to Re: " + ft.toFixed(1));
console.log(`ok ${n} checks`);
