"""Join the four takes into one dialogue track (the owner asked for it a bit faster and a bit shorter).

Every take read the whole script (script.txt). Corvin Lark narrates; Dahlia is the woman; Dave is the manager on the
phone; Spuds Oxley is the old man (the voice from the storage room, and the last whisper). Lines that mix narration
and a quote are cut between the words (in the quiet between them).

Shorter: three narration lines are left out (DROP), the silence at the edges of every piece is trimmed, and the pieces
are joined with short gaps (longer only where a beat needs room: the knocks, the reveals).
Faster: the joined track is sped up by SPEED with FFmpeg's atempo (the pitch is unchanged).

Usage: python projects/gasstation/join_voices.py  ->  voice.wav + timings.json
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "tools"))
from ffmpeg_path import ffmpeg  # noqa: E402

SR = 44100
SPEED = 1.10
GAP = 0.26  # between lines
GAP_SWITCH = 0.3  # where the voice changes
GAP_SPLIT = 0.12  # inside a line, between the narration and the quote
EDGE = 0.07  # air kept before and after each piece
DROP = {8, 14, 24}  # "I checked the cameras." / "I said yes. He went silent." / "I turned back."
# a longer pause after these lines (seconds, before speeding up)
BEAT = {7: 0.9, 11: 0.8, 15: 0.6, 16: 1.6, 19: 0.6, 23: 0.8, 28: 0.7}
TAKES = {"narrator": "corvin", "woman": "dahlia", "manager": "dave", "oldman": "spuds"}
# per line: list of (voice, first word, end word or None)
N = "narrator"
SEGMENTS = {
    2: [(N, 0, 2), ("woman", 2, None)],
    4: [(N, 0, 4), ("woman", 4, None)],
    6: [("woman", 0, None)],
    13: [("manager", 0, None)],
    15: [("manager", 0, None)],
    17: [(N, 0, 3), ("oldman", 3, None)],
    20: [(N, 0, 3), ("manager", 3, None)],
    30: [("oldman", 0, None)],
}


def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def quietest(x, lo, hi, win=0.02):
    i0, i1, w = max(0, int(lo * SR)), int(hi * SR), int(win * SR)
    i1 = min(len(x), max(i1, i0 + w + 1))
    e = np.convolve(x[i0:i1] ** 2, np.ones(w) / w, "valid")
    return (i0 + int(np.argmin(e)) + w // 2) / SR


def line_cuts(x, lines):
    c = [0.0]
    for i in range(1, len(lines)):
        lo = min(lines[i - 1]["end"], lines[i]["start"]) - 0.15
        hi = max(lines[i - 1]["end"], lines[i]["start"]) + 0.15
        c.append(quietest(x, lo, hi))
    c.append(len(x) / SR)
    return c


def trim(x, a, b):
    """Narrow [a, b] to the sound inside it, keeping EDGE seconds of air either side."""
    seg = x[int(a * SR):int(b * SR)]
    env = np.convolve(np.abs(seg), np.ones(441) / 441, "same")
    loud = np.where(env > 0.012 * np.max(np.abs(x)))[0]
    if len(loud) == 0:
        return a, b
    return a + max(0, loud[0] / SR - EDGE), a + min(len(seg) / SR, loud[-1] / SR + EDGE)


def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


A = {k: load(HERE / f"voice_{v}.mp3") for k, v in TAKES.items()}
T = {k: json.loads((HERE / f"timings_{v}.json").read_text(encoding="utf-8")) for k, v in TAKES.items()}
C = {k: line_cuts(A[k], T[k]["lines"]) for k in A}
gain = {k: rms(A["narrator"]) / rms(A[k]) for k in A}
words_of = lambda who, li: [w for w in T[who]["words"] if w["line"] == li]  # noqa: E731

pieces = []  # (voice, a, b, line, w0, w1)
for i in range(len(T["narrator"]["lines"])):
    if i in DROP:
        continue
    segs = SEGMENTS.get(i, [(N, 0, None)])
    for k, (who, w0, w1) in enumerate(segs):
        ws = words_of(who, i)
        a = C[who][i] if w0 == 0 else quietest(A[who], ws[w0 - 1]["end"] - 0.02, ws[w0]["start"] + 0.02)
        b = C[who][i + 1] if w1 is None else quietest(A[who], ws[w1 - 1]["end"] - 0.02, ws[w1]["start"] + 0.02)
        a, b = trim(A[who], a, b)
        pieces.append((who, a, b, i, w0, w1))

fade = int(0.008 * SR)
out = np.zeros(0, dtype=np.float32)
starts = []
prev = None
for who, a, b, line, w0, w1 in pieces:
    if prev is not None:
        pv, pline = prev
        gap = GAP_SPLIT if line == pline else max(GAP_SWITCH if who != pv else GAP, BEAT.get(pline, 0))
        out = np.concatenate([out, np.zeros(int(gap * SR), np.float32)])
    x = (A[who][int(a * SR):int(b * SR)] * gain[who]).astype(np.float32)
    x[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
    x[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    starts.append(len(out) / SR)
    out = np.concatenate([out, x])
    prev = (who, line)
out = np.concatenate([out, np.zeros(int(0.3 * SR), np.float32)])

# speed up (pitch unchanged); every time scales by 1 / SPEED
with tempfile.TemporaryDirectory() as d:
    sf.write(f"{d}/in.wav", out, SR, subtype="FLOAT")
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", f"{d}/in.wav", "-filter:a", f"atempo={SPEED}", "-ar", str(SR), f"{d}/out.wav"], check=True)
    fast, _ = sf.read(f"{d}/out.wav", dtype="float32")

words, lines = [], []
for (who, a, b, line, w0, w1), s in zip(pieces, starts):
    shift = s - a
    for w in words_of(who, line)[w0:w1]:
        words.append(dict(w, start=round((w["start"] + shift) / SPEED, 3), end=round((w["end"] + shift) / SPEED, 3), voice=who))
kept = sorted({p[3] for p in pieces})
for n, i in enumerate(kept):
    lw = [w for w in words if w["line"] == i]
    for w in lw:
        w["line"] = n  # renumber so the kept lines run 0..n
    lines.append({"text": T["narrator"]["lines"][i]["text"], "start": lw[0]["start"], "end": lw[-1]["end"], "voice": lw[-1]["voice"], "script_line": i})
fast = fast / np.max(np.abs(fast)) * 10 ** (-1 / 20)
sf.write(HERE / "voice.wav", fast, SR, subtype="PCM_24")
(HERE / "timings.json").write_text(json.dumps({"duration": round(len(fast) / SR, 3), "speed": SPEED, "lines": lines, "words": words}, indent=1), encoding="utf-8")
print(f"voice.wav {len(fast) / SR:.2f}s (before speed-up {len(out) / SR:.2f}s), {len(lines)} lines")
