"""Join the voices for "Phi Hua Khat" (20th video, the headless ghost of Thailand).

Every take reads the whole script (the short ones also read the labels "mother" and "the headless man", never used).
Declan Sage narrates; Maria Moody is Niran's mother on the phone (34); Adam is the headless man behind the door (40).
Each line is found by speech recognition and cut in the silence round its words, then laid with Declan's own pauses
plus story-sized beats: a few seconds of silence after "it was gone" (owner's direction), room for three knocks after
"three knocks came from his bedroom door". The captions say "Phi Hua Khat" / "Thailand" / "Niran"; the recogniser hears
the voice's own pronunciation, so `letters` maps those words before matching.

Usage: python projects/huakhat/join_voices.py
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

SR = 48000
SCRIPT = [s.strip() for s in (HERE / "script.txt").read_text(encoding="utf-8").split(chr(10) * 2) if s.strip()]
MOTHER = {34}
GHOST = {40}
WHO = lambda i: "mother" if i in MOTHER else ("ghost" if i in GHOST else "narrator")  # noqa: E731
TAKE = {"narrator": "voice_declan.mp3", "mother": "voice_maria.mp3", "ghost": "voice_adam.mp3"}
SAYS = [("phi hua khat", "piho kat"), ("thailand", "tyland"), ("thai", "tie"), ("niran", "niron")]


def letters(s):
    s = s.lower()
    for a_, b_ in SAYS:
        s = s.replace(a_, b_)
    return re.sub(r"[^a-z]", "", s)


def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def frames_db(x, hop):
    n = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)


def find_lines(path, texts):
    """For each text (in reading order): the (first, last) recognised word in this take that matches it best."""
    words = recognize(load_audio(str(path)))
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
        assert r > 0.72, (str(path), text, r, " ".join(w for w, _ in words[i:j + 1]))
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






def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


def place_words(text, at, seg_len, asr, i, who):
    """Word times for the captions from the recognised words (shifted to where the piece was laid)."""
    cum = np.cumsum([0] + [len(letters(w)) for w, _ in asr])[:-1].astype(float)
    tms = np.array([t for _, t in asr])
    tms = tms - tms[0] + at
    sw = text.split()
    so = np.cumsum([0] + [len(letters(w)) for w in sw])[:-1] * (cum[-1] + len(letters(asr[-1][0]))) / max(1, len(letters(text)))
    starts = np.interp(so, cum, tms)
    end = at + seg_len - 0.05
    return [{"text": w, "start": round(float(st), 3), "end": round(float(starts[k + 1] if k + 1 < len(sw) else end), 3), "line": i, "voice": who} for k, (w, st) in enumerate(zip(sw, starts))]


FIRST = 1.3
# the pause before a line (s) where the story needs room; elsewhere Adam's own pause (0.3..1.0 s)
BEAT = {2: 0.9, 4: 0.7, 5: 0.8, 6: 1.0, 7: 1.2, 10: 0.8, 11: 0.9, 12: 0.8, 14: 0.8, 15: 0.9, 16: 0.5, 17: 1.0, 18: 0.6,
        19: 0.9, 21: 0.9, 22: 0.6, 23: 0.9, 24: 0.6, 25: 0.9, 26: 3.2, 27: 0.7, 30: 0.8, 31: 1.0, 33: 0.6, 34: 0.7, 35: 1.0,
        37: 1.0, 38: 3.6, 39: 0.8, 40: 0.7, 41: 1.1, 42: 0.8, 43: 0.8, 45: 0.9, 46: 0.7, 47: 0.6, 48: 1.0, 49: 0.6, 50: 0.7}

# the narrator's take has every line; the two short takes only their own (plus a spoken label, never used)
IDX = {who: (list(range(len(SCRIPT))) if who == "narrator" else [i for i in range(len(SCRIPT)) if WHO(i) == who]) for who in TAKE}
audio, found = {}, {}
for who, f in TAKE.items():
    audio[who] = load(HERE / f)
    words_, spans = find_lines(HERE / f, [SCRIPT[i] for i in IDX[who]])
    found[who] = (words_, dict(zip(IDX[who], spans)))
cuts = {who: {i: cut_points(audio[who], found[who][0], *found[who][1][i]) for i in IDX[who]} for who in TAKE}
nat = {i: float(np.clip(cuts["narrator"][i][0] - cuts["narrator"][i - 1][1], 0.3, 1.0)) for i in range(1, len(SCRIPT))}
gain = {who: rms(audio["narrator"]) / rms(np.concatenate([audio[who][int(cuts[who][i][0] * SR):int(cuts[who][i][1] * SR)] for i in IDX[who]])) for who in TAKE}

stems = {who: np.zeros(int(160 * SR), np.float32) for who in TAKE}
fade = int(0.015 * SR)
words_out, lines_out = [], []
prev_end = 0.0
for i, text in enumerate(SCRIPT):
    who = WHO(i)
    gap = FIRST if i == 0 else BEAT.get(i, nat.get(i, 0.6))
    at = prev_end + gap
    a0, b = cuts[who][i]
    x = audio[who]
    seg = x[int(a0 * SR):int(b * SR)].copy() * gain[who]
    seg, a = trim_fragments(seg, a0)
    seg[:fade] *= np.linspace(0, 1, fade)
    seg[-fade:] *= np.linspace(1, 0, fade)
    s0 = int(at * SR)
    stems[who][s0:s0 + len(seg)] += seg
    W, F = found[who]
    wi, wj = F[i]
    ws = place_words(text, at + (W[wi][1] - a), len(seg) / SR - (W[wi][1] - a), W[wi:wj + 1], i, who)
    words_out += ws
    lines_out.append({"text": text, "start": ws[0]["start"], "end": ws[-1]["end"], "voice": who})
    prev_end = at + len(seg) / SR
    print(f"{i:2d} {who:8s} {at:6.2f}-{prev_end:6.2f}  {text[:60]}")

n = int((prev_end + 3.0) * SR)
peak = max(np.max(np.abs(s[:n])) for s in stems.values())
for who, s in stems.items():
    sf.write(HERE / f"voice_{who}.wav", s[:n] / peak * 0.89, SR, subtype="PCM_24")
(HERE / "timings.json").write_text(json.dumps({"duration": round(n / SR, 3), "lines": lines_out, "words": words_out}, indent=1), encoding="utf-8")
print(f"stems {n / SR:.2f}s  gains " + " ".join(f"{w} {20 * np.log10(g):+.1f} dB" for w, g in gain.items()))
