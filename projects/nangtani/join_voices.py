"""Join the takes into one dialogue track.

Jack (Deep Dark Horror Narrator) narrates. Grandma Oxley speaks the grandmother's lines: her remembered warning (15),
"You saw her, didn't you?" (20), "Then why…" (the first two words of 23; Jack says "she whispered…"),
"Is she standing behind you?" (24), "Oh no…" (29) and "She's not behind you anymore." (30).
Lauren whispers "Look up." (31), after three seconds of silence (the owner's guide).
Every take read the whole script. Each piece is cut at the quietest spot in the silence around it, and the pieces
are put back in script order. Nothing inside a line is trimmed or sped up; the other voices are only level-matched to Jack.

If Lauren's take (voice_lauren.mp3) is missing, Grandma Oxley's "Look up." stands in so the cut can be built and timed.

Usage: python projects/nangtani/join_voices.py  ->  projects/nangtani/voice.wav + timings.json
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
SWITCH_PAUSE = 0.3  # silence added where one voice hands over to another
SPLIT_PAUSE = 0.12  # inside line 23, between her "Then why…" and his "she whispered…"
SILENCE_BEFORE_WHISPER = 3.0  # owner's guide: three seconds of silence, then the final whisper
GRANDMA = {15, 20, 24, 29, 30}
SPLIT = 23  # grandma says the first SPLIT_WORDS words, Jack the rest
SPLIT_WORDS = 2
WHISPER = 31


def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def quietest(x, lo, hi, win=0.02):
    i0, i1, w = int(lo * SR), int(hi * SR), int(win * SR)
    i0 = max(0, i0)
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


def speech_rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


T = {
    "narrator": json.loads((HERE / "timings_narrator.json").read_text(encoding="utf-8")),
    "grandma": json.loads((HERE / "timings_grandma.json").read_text(encoding="utf-8")),
}
A = {"narrator": load(HERE / "voice_narrator.mp3"), "grandma": load(HERE / "voice_grandma.mp3")}
lauren = HERE / "voice_lauren.mp3"
if lauren.exists():
    A["lauren"] = load(lauren)
    T["lauren"] = json.loads((HERE / "timings_lauren.json").read_text(encoding="utf-8"))
whisper_voice = "lauren" if "lauren" in A else "grandma"

C = {k: line_cuts(A[k], T[k]["lines"]) for k in A}
gain = {k: speech_rms(A["narrator"]) / speech_rms(A[k]) for k in A}
gain["narrator"] = 1.0


def words_of(who, line):
    return [w for w in T[who]["words"] if w["line"] == line]


def lauren_span():
    """Lauren's take may be just the words "Look up." (one line) or the whole script."""
    lines = T["lauren"]["lines"]
    i = WHISPER if len(lines) > WHISPER else len(lines) - 1
    return i, C["lauren"][i], C["lauren"][i + 1]


# pieces: (voice, start in take, end in take, line, first word index, last word index (exclusive) or None)
pieces = []
n = len(T["narrator"]["lines"])
for i in range(n):
    if i in GRANDMA:
        pieces.append(("grandma", C["grandma"][i], C["grandma"][i + 1], i, 0, None))
    elif i == SPLIT:
        g, j = words_of("grandma", i), words_of("narrator", i)
        g_end = quietest(A["grandma"], g[SPLIT_WORDS - 1]["end"] - 0.02, g[SPLIT_WORDS]["start"] + 0.02)
        j_start = quietest(A["narrator"], j[SPLIT_WORDS - 1]["end"] - 0.02, j[SPLIT_WORDS]["start"] + 0.02)
        pieces.append(("grandma", C["grandma"][i], g_end, i, 0, SPLIT_WORDS))
        pieces.append(("narrator", j_start, C["narrator"][i + 1], i, SPLIT_WORDS, None))
    elif i == WHISPER:
        if whisper_voice == "lauren":
            li, a, b = lauren_span()
            pieces.append(("lauren", a, b, i, 0, None))
        else:
            pieces.append(("grandma", C["grandma"][i], C["grandma"][i + 1], i, 0, None))
    else:
        pieces.append(("narrator", C["narrator"][i], C["narrator"][i + 1], i, 0, None))

fade = int(0.01 * SR)
out = np.zeros(0, dtype=np.float32)
starts = []
prev = None
for who, a, b, line, w0, w1 in pieces:
    x = A[who][int(a * SR):int(b * SR)] * gain[who]
    if line == WHISPER:
        out = np.concatenate([out, np.zeros(int(SILENCE_BEFORE_WHISPER * SR), dtype=np.float32)])
    elif prev is not None and who != prev:
        out = np.concatenate([out, np.zeros(int((SPLIT_PAUSE if line == SPLIT else SWITCH_PAUSE) * SR), dtype=np.float32)])
    x = x.astype(np.float32).copy()
    if len(x) > 2 * fade:
        x[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
        x[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    starts.append(len(out) / SR)
    out = np.concatenate([out, x])
    prev = who

# word timings by construction: each piece's words keep their timing from the take they came from
words, lines = [], []
for (who, a, b, line, w0, w1), s in zip(pieces, starts):
    if who == "lauren":
        li, _, _ = lauren_span()
        src = [dict(w, line=WHISPER) for w in T["lauren"]["words"] if w["line"] == li]
    else:
        src = words_of(who, line)[w0:w1]
    shift = s - a
    words += [dict(w, start=round(w["start"] + shift, 3), end=round(w["end"] + shift, 3), voice=who) for w in src]
for i in range(n):
    lw = [w for w in words if w["line"] == i]
    lines.append({"text": T["narrator"]["lines"][i]["text"], "start": lw[0]["start"], "end": lw[-1]["end"], "voice": lw[0]["voice"]})
(HERE / "timings.json").write_text(json.dumps({"duration": round(len(out) / SR, 3), "whisper": whisper_voice, "lines": lines, "words": words}, indent=1), encoding="utf-8")

out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")
print(f"voice.wav {len(out) / SR:.2f}s  grandma {20 * np.log10(gain['grandma']):+.1f} dB  whisper by {whisper_voice}")
