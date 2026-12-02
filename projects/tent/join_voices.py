"""Join the two takes into the dialogue track.

Luca is Jack; Tobias is Mike, and Tobias's take is also the voice outside (mix.py treats those lines). Both takes read
the WHOLE guide aloud: speaker names ("Jack", "Mike", "Voice"), every stage direction ("the flashlight dies", "cut to
black", "never camp alone"...). So each line is found in its take by speech recognition (the run of recognised words
that best matches the line), and cut in the silence just before its first word and just after its last one; nothing
in between is touched, nothing outside it is kept. Each line is laid where it starts in Luca's take (both takes share
the pacing) and Tobias is level-matched to Luca. The
captions come from each line's recognised words (spread over the script's words), tagged with the speaker.

Usage: python projects/tent/join_voices.py  ->  voice.wav + timings.json
"""
import difflib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from align import load_audio, recognize  # noqa: E402
from ffmpeg_path import ffmpeg  # noqa: E402

SR = 44100
SPEAKER = {0: "jack", 1: "mike", 2: "jack", 3: "mike", 4: "jack", 5: "mike", 6: "jack", 7: "voice", 8: "mike", 9: "voice",
           10: "jack", 11: "voice", 12: "jack", 13: "voice", 14: "voice", 15: "mike", 16: "jack", 17: "jack"}
TAKE = {"jack": "luca", "mike": "tobias", "voice": "tobias"}
SCRIPT = [s.strip() for s in (HERE / "script.txt").read_text(encoding="utf-8").split("\n\n") if s.strip()]
letters = lambda s: re.sub(r"[^a-z]", "", s.lower())  # noqa: E731


def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def frames_db(x, hop):
    n = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)


def find_lines(take):
    """For each line: the (first, last) recognised word in this take that matches it best."""
    words = recognize(load_audio(str(HERE / f"voice_{take}.mp3")))
    found, lo = [], 0
    for text in SCRIPT:
        target = letters(text)
        best = (-1.0, 0, 0)
        for i in range(lo, min(len(words), lo + 60)):
            s = ""
            for j in range(i, min(len(words), i + 30)):
                s += letters(words[j][0])
                r = difflib.SequenceMatcher(None, target, s).ratio()
                if r > best[0] + 1e-9 or (abs(r - best[0]) < 1e-9 and j - i < best[2] - best[1]):
                    best = (r, i, j)
        r, i, j = best
        assert r > 0.8, (take, text, r, " ".join(w for w, _ in words[i:j + 1]))
        found.append((i, j))
        lo = j + 1
    return words, found


def cut_points(x, words, i, j):
    """Start and end (s) of the line: from the silence before word i to the silence after word j."""
    hop = int(0.01 * SR)
    e = frames_db(x, hop)
    floor = np.percentile(e, 10)
    quiet = e < max(floor + 12, -50)
    t0 = words[i][1]
    t_next = words[j + 1][1] if j + 1 < len(words) else len(x) / SR
    t_prev = words[i - 1][1] + 0.15 if i > 0 else 0.0
    # start: back from the first word to 60 ms of quiet
    k = int(t0 * 100)
    while k > int(t_prev * 100) and not quiet[max(0, k - 6):k].all():
        k -= 1
    if k <= int(t_prev * 100):
        # no pause between the label and the line: cut at the quietest 10 ms just before the first word
        lo_, hi_ = int((t0 - 0.25) * 100), int(t0 * 100)
        k = lo_ + int(np.argmin(e[lo_:hi_]))
        start = k / 100
    else:
        start = max(t_prev, k / 100 - 0.03)
    # end: forward from the last word to 120 ms of quiet (never into the next recognised word)
    k = int(words[j][1] * 100) + 5
    while k < int(t_next * 100) - 3 and not quiet[k:k + 12].all():
        k += 1
    end = min(t_next - 0.04, k / 100 + 0.06)
    return start, end


def trim_fragments(seg, a):
    """Drop a short, quiet sound cut off from the line by a pause at either end (the tail of a spoken label)."""
    hop = int(0.01 * SR)
    e = frames_db(seg, hop)
    loud = e > e.max() - 30
    idx = np.where(loud)[0]
    if not len(idx):
        return seg, a
    # islands of sound separated by >= 60 ms of quiet
    islands, st = [], idx[0]
    for p_, q_ in zip(idx[:-1], idx[1:]):
        if q_ - p_ > 6:
            islands.append((st, p_))
            st = q_
    islands.append((st, idx[-1]))
    weak = lambda isl: (isl[1] - isl[0] < 25) and e[isl[0]:isl[1] + 1].max() < e.max() - 15  # noqa: E731
    while len(islands) > 1 and weak(islands[0]):
        islands.pop(0)
    while len(islands) > 1 and weak(islands[-1]):
        islands.pop()
    s0 = max(0, islands[0][0] - 4) * hop
    s1 = min(len(seg), (islands[-1][1] + 10) * hop)
    if s0 or s1 < len(seg):
        print(f"   trimmed {s0 / SR:.2f}s from the head, {(len(seg) - s1) / SR:.2f}s from the tail")
    return seg[s0:s1], a + s0 / SR


A = {k: load(HERE / f"voice_{k}.mp3") for k in ("luca", "tobias")}
W, F = {}, {}
for k in A:
    W[k], F[k] = find_lines(k)
cuts = {k: [cut_points(A[k], W[k], i, j) for i, j in F[k]] for k in A}


def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


gain = {"luca": 1.0, "tobias": rms(A["luca"]) / rms(A["tobias"])}
n = len(SCRIPT)
out = np.zeros(int((cuts["luca"][-1][1] + 1.0) * SR), np.float32)
fade = int(0.015 * SR)
words_out, lines_out = [], []
for i in range(n):
    take = TAKE[SPEAKER[i]]
    a, b = cuts[take][i]
    seg = A[take][int(a * SR):int(b * SR)] * gain[take]
    seg, a = trim_fragments(seg, a)
    seg[:fade] *= np.linspace(0, 1, fade)
    seg[-fade:] *= np.linspace(1, 0, fade)
    at = cuts["luca"][i][0] + (a - cuts[take][i][0])  # where the line starts in Luca's take (plus any trimmed head)
    s0 = int(at * SR)
    if s0 + len(seg) > len(out):
        out = np.pad(out, (0, s0 + len(seg) - len(out)))
    out[s0:s0 + len(seg)] += seg
    # caption times: the script's words spread over the recognised words' times (by letter position), shifted to here
    wi, wj = F[take][i]
    asr = W[take][wi:wj + 1]
    shift = at - a
    cum = np.cumsum([0] + [len(letters(w)) for w, _ in asr])[:-1].astype(float)
    tms = np.array([t for _, t in asr]) + shift
    tms[0] = max(tms[0], at)
    sw = SCRIPT[i].split()
    so = np.cumsum([0] + [len(letters(w)) for w in sw])[:-1] * (cum[-1] + len(letters(asr[-1][0]))) / max(1, len(letters(SCRIPT[i])))
    starts = np.interp(so, cum, tms)
    seg_end = at + len(seg) / SR - 0.05
    ws = [{"text": w, "start": round(float(st), 3), "end": round(float(starts[k + 1] if k + 1 < len(sw) else seg_end), 3), "line": i, "voice": SPEAKER[i]} for k, (w, st) in enumerate(zip(sw, starts))]
    words_out += ws
    lines_out.append({"text": SCRIPT[i], "start": ws[0]["start"], "end": ws[-1]["end"], "voice": SPEAKER[i]})
    print(f"{i:2d} {SPEAKER[i]:5s} {take:6s} {a:6.2f}-{b:6.2f} -> {at:6.2f}  [{' '.join(w for w, _ in W[take][wi:wj + 1])}]")
out = np.pad(out, (0, int(3.0 * SR)))
out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")

(HERE / "timings.json").write_text(json.dumps({"duration": round(len(out) / SR, 3), "lines": lines_out, "words": words_out}, indent=1), encoding="utf-8")
print(f"voice.wav {len(out) / SR:.2f}s  tobias {20 * np.log10(gain['tobias']):+.1f} dB")
