"""Join the two takes into the dialogue track.

Luca is Jack; Tobias is Mike, and Tobias's take is also the Voice outside (mix.py treats those lines so they sound
like they come from outside the tent). Both takes read the whole script with the same pacing, so every line keeps
the time it has in Luca's take: each line is cut from its speaker's take (in the quiet around it, nothing inside a
line is trimmed or sped up) and laid at that time. Tobias's lines are level-matched to Luca.

Usage: python projects/tent/join_voices.py  ->  voice.wav + timings.json (with each line's speaker)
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
SPEAKER = {0: "jack", 1: "mike", 2: "jack", 3: "mike", 4: "jack", 5: "mike", 6: "jack", 7: "voice", 8: "mike", 9: "voice",
           10: "jack", 11: "voice", 12: "jack", 13: "voice", 14: "voice", 15: "mike", 16: "jack", 17: "jack"}
TAKE = {"jack": "luca", "mike": "tobias", "voice": "tobias"}
AIR = 0.12


def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


A = {k: load(HERE / f"voice_{k}.mp3") for k in ("luca", "tobias")}
T = {k: json.loads((HERE / f"timings_{k}.json").read_text(encoding="utf-8")) for k in A}
gain = {"luca": 1.0, "tobias": rms(A["luca"]) / rms(A["tobias"])}
base = T["luca"]["lines"]
n = len(base)
out = np.zeros(int((base[-1]["end"] + 3.0) * SR), np.float32)
words, lines = [], []
fade = int(0.01 * SR)
for i in range(n):
    who = SPEAKER[i]
    take = TAKE[who]
    ln = T[take]["lines"][i]
    a, b = ln["start"] - AIR, ln["end"] + AIR + 0.1
    # never run into the take's neighbouring lines
    if i > 0:
        a = max(a, (T[take]["lines"][i - 1]["end"] + ln["start"]) / 2)
    if i + 1 < n:
        b = min(b, (ln["end"] + T[take]["lines"][i + 1]["start"]) / 2)
    seg = A[take][int(a * SR):int(b * SR)] * gain[take]
    seg[:fade] *= np.linspace(0, 1, fade)
    seg[-fade:] *= np.linspace(1, 0, fade)
    at = base[i]["start"] - (ln["start"] - a)  # the line starts exactly when it does in Luca's take
    s0 = int(at * SR)
    out[s0:s0 + len(seg)] += seg
    shift = base[i]["start"] - ln["start"]
    ws = [dict(w, start=round(w["start"] + shift, 3), end=round(w["end"] + shift, 3), voice=who) for w in T[take]["words"] if w["line"] == i]
    words += ws
    lines.append({"text": ln["text"], "start": ws[0]["start"], "end": ws[-1]["end"], "voice": who})
out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")
(HERE / "timings.json").write_text(json.dumps({"duration": round(len(out) / SR, 3), "lines": lines, "words": words}, indent=1), encoding="utf-8")
print(f"voice.wav {len(out) / SR:.2f}s  tobias {20 * np.log10(gain['tobias']):+.1f} dB")
