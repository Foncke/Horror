"""Join the two takes into the voice track (the 14th video: "The News Tomorrow").

Norbert narrates; Chris is the best friend on the phone ("Are you alone right now?", "Then who's breathing next to
you?") and the last whisper "You weren't supposed to read that." (the owner's casting, 2026-12-06). Both takes read
the whole script (Chris's also says the direction "cut to black, no music, one slow breath", which is never used).
Each line is found in its take by speech recognition and cut in the silence round its words; the lines are laid one
after another with Norbert's own pause between lines, and more room where the story needs it.

Usage: python projects/news/join_voices.py  ->  voice.wav + timings.json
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
SCRIPT = [s.strip() for s in (HERE / "script.txt").read_text(encoding="utf-8").split(chr(10) * 2) if s.strip()]
CHRIS = {22: "friend", 25: "friend", 38: "whisper"}
WHO = lambda i: CHRIS.get(i, "narrator")  # noqa: E731
TAKE = {"narrator": "norbert", "friend": "chris", "whisper": "chris"}
letters = lambda s: re.sub(r"[^a-z]", "", s.lower())  # noqa: E731

def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def frames_db(x, hop):
    n = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)


def find_lines(take, texts):
    """For each text (in reading order): the (first, last) recognised word in this take that matches it best."""
    words = recognize(load_audio(str(HERE / f"voice_{take}.mp3")))
    found, lo = [], 0
    for text in texts:
        target = letters(text)
        best = (-1.0, 0, 0)
        for i in range(lo, len(words)):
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
        lo_, hi_ = max(0, int((t0 - 0.25) * 100)), max(1, int(t0 * 100))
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



FIRST = 1.3   # the notification lands first, then he speaks
# the pause before a line (s), where the story needs room; elsewhere Norbert's own pause (0.35..1.1 s)
BEAT = {
    3: 0.6,    # dated tomorrow
    10: 0.8,   # nervous laughter
    18: 0.9,   # he calls
    22: 0.7,   # the friend's question
    25: 0.7,   # the friend's whisper
    26: 1.3,   # silence, then he turns round
    27: 1.1,   # nothing
    32: 0.7,   # the photograph
    34: 1.3,   # the phone buzzes again
    38: 3.0,   # cut to black, one slow breath, then the whisper
}
A = {k: load(HERE / f"voice_{k}.mp3") for k in ("norbert", "chris")}
W, F, cuts = {}, {}, {}
for k in A:
    items = [i for i in range(len(SCRIPT)) if TAKE[WHO(i)] == k]
    W[k], found = find_lines(k, [SCRIPT[i] for i in items])
    for i, f in zip(items, found):
        F[i] = f
        cuts[i] = cut_points(A[k], W[k], *f)
# Norbert's own pauses between his consecutive lines (where both are his)
nat = {}
for i in range(1, len(SCRIPT)):
    if TAKE[WHO(i)] == "norbert" and TAKE[WHO(i - 1)] == "norbert":
        nat[i] = float(np.clip(cuts[i][0] - cuts[i - 1][1], 0.35, 1.1))


def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


gain = {"norbert": 1.0, "chris": rms(A["norbert"]) / rms(A["chris"])}
out = np.zeros(int(150 * SR), np.float32)
fade = int(0.015 * SR)
words_out, lines_out = [], []
prev_end = 0.0
for i, text in enumerate(SCRIPT):
    who = WHO(i)
    take = TAKE[who]
    a0, b = cuts[i]
    seg = A[take][int(a0 * SR):int(b * SR)] * gain[take]
    seg, a = trim_fragments(seg, a0)
    seg[:fade] *= np.linspace(0, 1, fade)
    seg[-fade:] *= np.linspace(1, 0, fade)
    gap = FIRST if i == 0 else BEAT.get(i, nat.get(i, 0.6))
    at = prev_end + gap + (a - a0)
    s0 = int(at * SR)
    out[s0:s0 + len(seg)] += seg
    prev_end = at + len(seg) / SR
    wi, wj = F[i]
    asr = W[take][wi:wj + 1]
    cum = np.cumsum([0] + [len(letters(w)) for w, _ in asr])[:-1].astype(float)
    tms = np.array([t for _, t in asr]) + (at - a)
    tms[0] = max(tms[0], at)
    sw = text.split()
    so = np.cumsum([0] + [len(letters(w)) for w in sw])[:-1] * (cum[-1] + len(letters(asr[-1][0]))) / max(1, len(letters(text)))
    starts = np.interp(so, cum, tms)
    seg_end = at + len(seg) / SR - 0.05
    ws = [{"text": w, "start": round(float(st), 3), "end": round(float(starts[k + 1] if k + 1 < len(sw) else seg_end), 3), "line": i, "voice": who} for k, (w, st) in enumerate(zip(sw, starts))]
    words_out += ws
    lines_out.append({"text": text, "start": ws[0]["start"], "end": ws[-1]["end"], "voice": who})
    print(f"{i:2d} {who:8s} {a:6.2f}-{b:6.2f} -> {at:6.2f}-{prev_end:6.2f}  [{' '.join(w for w, _ in asr)}]")
out = out[: int((prev_end + 3.0) * SR)]
out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")
(HERE / "timings.json").write_text(json.dumps({"duration": round(len(out) / SR, 3), "lines": lines_out, "words": words_out}, indent=1), encoding="utf-8")
print(f"voice.wav {len(out) / SR:.2f}s  chris {20 * np.log10(gain['chris']):+.1f} dB")
