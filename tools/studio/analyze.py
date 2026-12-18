#!/usr/bin/env python3
"""Listen to BhaktiSound tracks and write what can be heard: Sa (tonic), the swars used, the
closest raags, tempo, laya, a taal guess, the instruments and voices heard, and a sargam
transcription of a sung passage.

Every result is an automatic estimate. The page says so and shows the confidence.

Output: data/audio/music/a<album id>.json  ->  {"v":1, "t": {"<track file>": {...}}}
         data/audio/music/index.json        ->  {"v":1, "done": {"<album id>": n_tracks_done}, "built": "..."}

Usage:
  python3 tools/studio/analyze.py --albums 338            # these albums
  python3 tools/studio/analyze.py --limit 200              # next 200 tracks not yet analysed (for the daily job)
  python3 tools/studio/analyze.py --file x.mp3 --print     # one local file, print JSON

Needs: ffmpeg, numpy, librosa, onnxruntime,
huggingface_hub (no torch). Model: onnx-community/ast-finetuned-audioset-10-10-0.4593-ONNX (int8), the
MIT Audio Spectrogram Transformer trained on Google's AudioSet.
The recordings are read from the mandir's server and never stored: only these numbers are kept.
"""
import argparse, datetime, json, os, subprocess, sys, tempfile, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, "data", "audio")
OUT = os.path.join(DATA, "music")
SR = 16000
CODES = ["S", "r", "R", "g", "G", "m", "M", "P", "d", "D", "n", "N"]
WEST = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
MODEL_REPO = "onnx-community/ast-finetuned-audioset-10-10-0.4593-ONNX"
VERSION = 1

_ast = None


def ast_model():
    global _ast
    if _ast is None:
        import onnxruntime as ort
        from huggingface_hub import hf_hub_download
        so = ort.SessionOptions(); so.intra_op_num_threads = 1; so.inter_op_num_threads = 1
        sess = ort.InferenceSession(hf_hub_download(MODEL_REPO, "onnx/model_quantized.onnx"), so, providers=["CPUExecutionProvider"])
        cfg = json.load(open(hf_hub_download(MODEL_REPO, "config.json")))
        fe = json.load(open(hf_hub_download(MODEL_REPO, "preprocessor_config.json")))
        _ast = (sess, fe, {int(k): v for k, v in cfg["id2label"].items()})
    return _ast


_mel = None


def fbank(w, cfg):
    """Kaldi-compatible log-mel filterbank, as the AST feature extractor computes it with torchaudio
    (25 ms Hanning window, 10 ms shift, pre-emphasis 0.97, 128 mel bins 20 Hz to 8 kHz), padded to 1024 frames."""
    global _mel
    nb, fl, sh, nfft = cfg["num_mel_bins"], 400, 160, 512
    if _mel is None:
        mel = lambda f: 1127.0 * np.log(1 + f / 700.0)
        lo, hi = mel(20.0), mel(SR / 2)
        pts = lo + (hi - lo) * np.arange(nb + 2) / (nb + 1)
        fm = mel(np.arange(nfft // 2) * SR / nfft)
        bank = np.zeros((nb, nfft // 2 + 1))
        for b in range(nb):
            l, c, r = pts[b], pts[b + 1], pts[b + 2]
            bank[b, :nfft // 2] = np.maximum(0, np.minimum((fm - l) / (c - l), (r - fm) / (r - c)))
        _mel = bank
    n = 1 + (len(w) - fl) // sh
    idx = np.arange(fl)[None] + sh * np.arange(n)[:, None]
    fr = w[idx].astype(np.float64)
    fr = fr - fr.mean(axis=1, keepdims=True)
    fr = np.concatenate([fr[:, :1] * (1 - 0.97), fr[:, 1:] - 0.97 * fr[:, :-1]], axis=1)
    fr = fr * (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(fl) / (fl - 1)))
    spec = np.abs(np.fft.rfft(fr, nfft)) ** 2
    fb = np.log(np.maximum(spec @ _mel.T, np.finfo(np.float32).eps))
    L = cfg.get("max_length", 1024)
    fb = fb[:L] if len(fb) >= L else np.vstack([fb, np.zeros((L - len(fb), nb))])
    return (fb - cfg["mean"]) / (cfg["std"] * 2)


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def fetch(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (bhajan music-notes builder)"})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, "wb") as f:
        while True:
            b = r.read(1 << 16)
            if not b:
                break
            f.write(b)


def window(y, centre, secs):
    n = int(secs * SR); c = int(centre * len(y)); a = max(0, min(len(y) - n, c - n // 2))
    return y[a:a + n], a / SR


def instruments(y, theory):
    sess, fe, labels = ast_model()
    probs = []
    for c in (0.1, 0.3, 0.5, 0.7, 0.9):
        w, _ = window(y, c, 10.24)
        if len(w) < SR * 2:
            continue
        x = fbank(w, fe)[None].astype(np.float32)
        logits = sess.run(None, {sess.get_inputs()[0].name: x})[0][0]
        probs.append(1 / (1 + np.exp(-logits)))
    if not probs:
        return [], [], {}
    p = np.max(np.stack(probs), axis=0) * 0.5 + np.mean(np.stack(probs), axis=0) * 0.5
    name2i = {v: k for k, v in labels.items()}
    heard = {}
    for ins in theory["instruments"]:
        best = 0.0
        for lab in ins["as"]:
            if lab in name2i:
                best = max(best, float(p[name2i[lab]]))
        if best >= 0.02:
            heard[ins["id"]] = round(best, 3)
    top = [[labels[i], round(float(p[i]), 3)] for i in np.argsort(-p)[:15] if p[i] >= 0.01]
    voice = {k: round(float(p[name2i[l]]), 2) for k, l in (("male", "Male singing"), ("female", "Female singing"),
                                                         ("child", "Child singing"), ("choir", "Choir"), ("speech", "Speech"))}
    return sorted(heard.items(), key=lambda kv: -kv[1]), top, voice


def pitch_track(y):
    import librosa
    out = []
    for c in (0.3, 0.5, 0.7):
        w, t0 = window(y, c, 20)
        f0, vflag, vprob = librosa.pyin(w, fmin=120, fmax=700, sr=SR, frame_length=1024, hop_length=256)
        out.append((t0, f0, vflag))
    return out


def melody_line(w):
    """Predominant melody of a passage: harmonic-sum salience on a 1/3-semitone CQT, strongest peak
    between G2 and F5 in each 32 ms frame; quiet frames count as silence. Returns MIDI per frame."""
    import librosa
    hop = 512
    fmin = librosa.note_to_hz("C2")
    C = np.abs(librosa.cqt(w, sr=SR, hop_length=hop, fmin=fmin, n_bins=36 * 6, bins_per_octave=36))
    sal = np.zeros_like(C)
    for h, wt in ((1, 1.0), (2, 0.8), (3, 0.64), (4, 0.51), (5, 0.41)):
        off = int(round(36 * np.log2(h)))
        sal[:C.shape[0] - off] += wt * C[off:]
    lo = int(round(36 * np.log2(librosa.note_to_hz("G2") / fmin))); hi = int(round(36 * np.log2(librosa.note_to_hz("F5") / fmin)))
    band = sal[lo:hi]
    arg = band.argmax(0) + lo
    peak = band.max(0)
    rms = librosa.feature.rms(y=w, frame_length=2048, hop_length=hop)[0][:len(peak)]
    ok = (peak > np.percentile(peak, 35)) & (rms[:len(peak)] > np.percentile(rms, 25))
    midi = librosa.hz_to_midi(fmin) + arg / 3.0
    return np.where(ok, midi, np.nan), hop / SR


def raag_scores(rel, theory):
    res = []
    for r in theory["raags"]:
        inn = np.zeros(12, bool); inn[r["pcs"]] = True
        # template match (cosine with the raag's swar set) plus overlap with the clearly-sounded swars
        cos = rel[inn].sum() / (np.linalg.norm(rel) * np.sqrt(inn.sum()) + 1e-9)
        used = rel >= 0.06
        jac = (used & inn).sum() / max(1, (used | inn).sum())
        s = 0.5 * cos + 0.5 * jac
        res.append((s, r["id"]))
    res.sort(reverse=True)
    return res


def rank(rel, sc, theory):
    rec = {}
    top5 = sc[:5]
    wts = np.exp((np.array([x[0] for x in top5]) - top5[0][0]) * 40)
    wts = wts / wts.sum()
    rec["raags"] = [[rid, round(float(w), 2)] for (s_, rid), w in zip(top5[:3], wts[:3])]
    th = []
    for k, t in theory["thaats"].items():
        inn = np.zeros(12, bool); inn[t["pcs"]] = True
        used = rel >= 0.06
        th.append((0.5 * rel[inn].sum() / (np.linalg.norm(rel) * np.sqrt(inn.sum()) + 1e-9) + 0.5 * (used & inn).sum() / max(1, (used | inn).sum()), k))
    rec["thaat"] = max(th)[1]
    return rec


def analyse(y, theory):
    import librosa
    dur = len(y) / SR
    rec = {"v": VERSION, "d": round(dur, 1)}
    # --- rhythm
    oenv = librosa.onset.onset_strength(y=y, sr=SR, hop_length=512)
    tempo, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=SR, hop_length=512)
    bpm = float(np.atleast_1d(tempo)[0])
    rec["bpm"] = round(bpm)
    rec["laya"] = "Vilambit (slow)" if bpm < 75 else "Madhya (medium)" if bpm <= 125 else "Drut (fast)"
    meter, conf = "keherwa", 0.0
    if len(beats) > 16:
        P = float(np.median(np.diff(beats)))
        ac = librosa.autocorrelate(oenv - oenv.mean())
        ac = ac / (ac[0] + 1e-9)
        val = lambda k: float(np.max(ac[max(0, int(k * P) - 2):int(k * P) + 3])) if int(k * P) + 3 < len(ac) else 0.0
        three, four = val(3) + val(6), val(4) + val(8)
        meter = "dadra" if three > four * 1.08 else "keherwa"
        conf = round(min(1.0, abs(three - four) / (max(three, four) + 1e-9) * 3), 2)
    rec["taal"] = {"id": meter, "conf": conf}
    # --- pitch
    # pitch-class profile of the whole track: spectral peaks of a 1/3-semitone CQT, folded to 12 swars
    C = np.abs(librosa.cqt(y, sr=SR, hop_length=2048, fmin=librosa.note_to_hz("C2"), n_bins=180, bins_per_octave=36))
    pk = (C > np.roll(C, 1, 0)) & (C > np.roll(C, -1, 0))
    E = np.where(pk, C, 0) ** 2
    E = E / (E.sum(0, keepdims=True) + 1e-9)
    p36 = E.mean(1).reshape(5, 36).sum(0)
    cprof = np.array([p36[(3 * k - 1) % 36] + p36[3 * k] + p36[(3 * k + 1) % 36] for k in range(12)])
    cprof = cprof / (cprof.sum() + 1e-9)
    tracks = pitch_track(y)
    allf = np.concatenate([f[v] for _, f, v in tracks]) if tracks else np.array([])
    allf = allf[np.isfinite(allf)]
    vprof = np.zeros(12)
    if len(allf) > 50:
        midi = librosa.hz_to_midi(allf)
        for m in np.round(midi).astype(int) % 12:
            vprof[m] += 1
        vprof /= vprof.sum()
    prof = 0.85 * cprof + 0.15 * (vprof if vprof.sum() else cprof)
    prof = prof / prof.sum()
    best = None
    for t in range(12):
        rel = np.roll(prof, -t)
        sc = raag_scores(rel, theory)
        total = rel[0] + 0.5 * max(rel[7], 0.7 * rel[5]) + 0.5 * sc[0][0]
        if best is None or total > best[0]:
            best = (total, t, sc, rel)
    _, tonic, sc, rel = best
    rec["prof"] = [round(float(x), 3) for x in rel]
    rec["swars"] = [CODES[i] for i in range(12) if rel[i] >= 0.06]
    srt = np.sort(prof)[::-1]
    rec["saConf"] = round(float(min(1.0, (rel[0] + rel[7]) / (srt[0] + srt[1] + 1e-9))), 2)
    top = sc[:3]
    span = (top[0][0] - sc[min(len(sc) - 1, 8)][0]) or 1e-9
    rec.update(rank(rel, sc, theory))

    # Sa frequency: octave just below the voice's median, fine tuning from the voice's own pitches
    sa = {"pc": tonic, "west": WEST[tonic], "key": theory["keys"][tonic]}
    if len(allf) > 50:
        med = float(np.median(allf))
        lo = 120.0 if med < 300 else 174.6         # Sa sits in the lower half of the singer's range
        base = librosa.midi_to_hz(tonic + 12 * np.ceil((librosa.hz_to_midi(lo) - tonic) / 12))
        semis = librosa.hz_to_midi(allf) - tonic
        near = semis - np.round(semis)
        near = near[(np.round(semis) % 12 == 0)]
        dev = float(np.median(near)) * 100 if len(near) > 20 else 0.0
        sa["hz"] = round(float(base) * 2 ** (dev / 1200), 1)
        sa["cents"] = round(dev)
        sa["voiceHz"] = round(med)
    rec["sa"] = sa
    # --- sargam of the middle sung passage
    w, t0 = window(y, 0.5, 24)
    notes = []
    if len(w) > SR * 4:
        sa_midi = float(librosa.hz_to_midi(sa.get("hz", float(librosa.midi_to_hz(48 + tonic)))))
        mid, hop = melody_line(w)
        q = np.round(mid - sa_midi)
        i = 0
        while i < len(q):
            if np.isnan(q[i]):
                i += 1; continue
            j = i
            while j + 1 < len(q) and (q[j + 1] == q[i] or (j + 2 < len(q) and q[j + 2] == q[i] and q[j + 1] != q[j + 1] + 0)):
                j += 1
            d = (j - i + 1) * hop
            if d >= 0.1:
                v = int(q[i]); octv = int(np.floor(v / 12))
                notes.append([CODES[v % 12], octv, round(d, 2), round(t0 + i * hop, 2)])
            i = j + 1
        merged = []
        for n in notes:
            if merged and merged[-1][0] == n[0] and merged[-1][1] == n[1] and n[3] - (merged[-1][3] + merged[-1][2]) < 0.15:
                merged[-1][2] = round(n[3] + n[2] - merged[-1][3], 2)
            else:
                merged.append(n)
        notes = merged[:120]
    rec["mel"] = notes
    rec["melT0"] = round(float(t0), 2)
    # --- instruments and voices
    heard, top, voice = instruments(y, theory)
    rec["inst"] = heard
    rec["tags"] = top
    rec["voice"] = voice
    return rec


def do_track(job):
    aid, fname, url, theory = job
    t = time.time()
    with tempfile.TemporaryDirectory() as td:
        p = os.path.join(td, "a.mp3")
        try:
            fetch(url, p)
            y = decode(p)
        except Exception as e:  # unreachable or broken file: remember and move on
            return aid, fname, {"v": VERSION, "err": str(e)[:120]}, time.time() - t
    if len(y) < SR * 5:
        return aid, fname, {"v": VERSION, "err": "too short"}, time.time() - t
    return aid, fname, analyse(y, theory), time.time() - t


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def save(path, d):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--albums", default="")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 0))
    ap.add_argument("--minutes", type=float, default=0, help="stop starting new tracks after this many minutes")
    ap.add_argument("--file")
    ap.add_argument("--print", action="store_true")
    ap.add_argument("--rescore", action="store_true", help="redo raag and thaat from the stored swar profiles (no download)")
    a = ap.parse_args()
    theory = load(os.path.join(DATA, "theory.json"), None)
    if a.rescore:
        n = 0
        for fn in sorted(os.listdir(OUT)):
            if not (fn.startswith("a") and fn.endswith(".json")):
                continue
            d = load(os.path.join(OUT, fn), None)
            for r in d["t"].values():
                if "prof" in r:
                    rel = np.array(r["prof"]); r.update(rank(rel, raag_scores(rel, theory), theory)); n += 1
            save(os.path.join(OUT, fn), d)
        print("rescored", n)
        return
    if a.file:
        print(json.dumps(analyse(decode(a.file), theory), ensure_ascii=False))
        return
    os.makedirs(OUT, exist_ok=True)
    cat = load(os.path.join(DATA, "bhaktisound.json"), None)
    want = {x.strip() for x in a.albums.split(",") if x.strip()}
    jobs = []
    files = {}
    for al in cat["albums"]:
        if want and str(al["id"]) not in want:
            continue
        fp = os.path.join(OUT, f"a{al['id']}.json")
        have = load(fp, {"v": VERSION, "t": {}})["t"]
        for tr in al["t"]:
            if tr[2] in have and have[tr[2]].get("v") == VERSION:
                continue
            jobs.append((al["id"], tr[2], cat["base"] + tr[2], theory))
    if a.limit:
        jobs = jobs[:a.limit]
    print(f"{len(jobs)} tracks to analyse with {a.workers} workers", flush=True)
    start = time.time(); done = 0; pending = {}
    idx_path = os.path.join(OUT, "index.json")

    def flush():
        idx = load(idx_path, {"v": VERSION, "done": {}})
        for aid, recs in pending.items():
            fp = os.path.join(OUT, f"a{aid}.json")
            d = load(fp, {"v": VERSION, "t": {}})
            d["t"].update(recs)
            save(fp, d)
            idx["done"][str(aid)] = sum(1 for r in d["t"].values() if "err" not in r)
        idx["built"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
        idx["tracks"] = sum(idx["done"].values())
        save(idx_path, idx)
        pending.clear()

    if a.workers <= 1:  # in-process, one at a time: clearer errors (used by the pull-request check)
        for j in jobs:
            aid, fname, rec, secs = do_track(j)
            pending.setdefault(aid, {})[fname] = rec; done += 1
            print(f"[{done}/{len(jobs)}] a{aid} {fname[:18]} {secs:.0f}s {rec.get('err') or (rec['sa']['west'], rec['raags'][0][0], rec['bpm'])}", flush=True)
            if a.minutes and time.time() - start > a.minutes * 60:
                break
        flush(); print(f"done {done} in {time.time() - start:.0f}s"); return
    import multiprocessing
    # spawn, not fork: forked workers crash on GitHub's runners once numba/onnxruntime threads exist
    with ProcessPoolExecutor(a.workers, mp_context=multiprocessing.get_context("spawn")) as ex:
        it = iter(jobs); futs = set()
        def submit():
            if a.minutes and time.time() - start > a.minutes * 60:
                return False
            j = next(it, None)
            if j is None:
                return False
            futs.add(ex.submit(do_track, j)); return True
        for _ in range(a.workers * 2):
            if not submit():
                break
        while futs:
            f = next(as_completed(futs)); futs.discard(f)
            aid, fname, rec, secs = f.result()
            pending.setdefault(aid, {})[fname] = rec
            done += 1
            print(f"[{done}/{len(jobs)}] a{aid} {fname[:18]} {secs:.0f}s {rec.get('err') or (rec['sa']['west'], rec['raags'][0][0], rec['bpm'], [k for k, _ in rec['inst']][:4])}", flush=True)
            if done % 10 == 0:
                flush()
            submit()
    flush()
    print(f"done {done} in {time.time() - start:.0f}s")


if __name__ == "__main__":
    main()
