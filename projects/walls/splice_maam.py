"""Replace the word "Sir…" (line 17) with Lauren's re-recorded "Ma'am…" (fix/lauren_fix.mp3).

The cut points are the quietest spots just before and after the word, so nothing else in the take is touched.
Writes voice.wav and updates timings.json (the words after the swap shift by the length difference).

Usage: python projects/walls/splice_maam.py   (run once, from the original voice.mp3 and the aligned timings)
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


def load(p):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(p), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def quietest(x, lo, hi, win=0.02):
    i0, i1, w = int(lo * SR), int(hi * SR), int(win * SR)
    e = np.convolve(x[i0:i1] ** 2, np.ones(w) / w, "valid")
    return (i0 + int(np.argmin(e)) + w // 2) / SR


voice = load(HERE / "voice.mp3")
fix = load(HERE / "fix" / "lauren_fix.mp3")
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
words = T["words"]
i_sir = next(i for i, w in enumerate(words) if w["line"] == 17 and w["text"].lower().strip('"“').startswith("sir"))
sir, nxt, prev = words[i_sir], words[i_sir + 1], words[i_sir - 1]

# cut in the silence around "Sir…"
a = quietest(voice, prev["end"], sir["start"] + 0.03)
b = quietest(voice, sir["end"] - 0.02, nxt["start"] - 0.02)

# trim the new word to its sound, with a few ms of air on each side
env = np.convolve(np.abs(fix), np.ones(441) / 441, "same")
on = np.where(env > 0.02 * env.max())[0]
s0, s1 = max(0, on[0] - int(0.03 * SR)), min(len(fix), on[-1] + int(0.05 * SR))
word = fix[s0:s1].copy()

# level-match to the word it replaces
rms = lambda v: np.sqrt(np.mean(v[np.abs(v) > 0.02 * np.abs(v).max()] ** 2))
word *= rms(voice[int(a * SR):int(b * SR)]) / rms(word)

# keep the original pause lengths around the word
lead = sir["start"] - a
tail = b - sir["end"]
new_word = np.concatenate([np.zeros(int(max(0, lead - 0.03) * SR), np.float32), word, np.zeros(int(max(0, tail - 0.05) * SR), np.float32)])
fade = int(0.008 * SR)
new_word[:fade] *= np.linspace(0, 1, fade)
new_word[-fade:] *= np.linspace(1, 0, fade)
out = np.concatenate([voice[: int(a * SR)], new_word, voice[int(b * SR):]])
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")

# timings: the new word, and everything after it shifted
shift = len(new_word) / SR - (b - a)
word_len = (s1 - s0) / SR
for j, w in enumerate(words):
    if j == i_sir:
        w["text"] = '"Ma\'am…'
        w["start"] = round(a + max(0, lead - 0.03) + 0.03, 3)
        w["end"] = round(w["start"] + word_len - 0.08, 3)
    elif j > i_sir:
        w["start"] = round(w["start"] + shift, 3)
        w["end"] = round(w["end"] + shift, 3)
for li, line in enumerate(T["lines"]):
    lw = [w for w in words if w["line"] == li]
    line["start"], line["end"] = lw[0]["start"], lw[-1]["end"]
T["lines"][17]["text"] = T["lines"][17]["text"].replace("Sir", "Ma'am")
T["duration"] = round(len(out) / SR, 3)
(HERE / "timings.json").write_text(json.dumps(T, indent=1), encoding="utf-8")
print(f"swapped Sir ({b - a:.2f}s) for Ma'am ({len(new_word) / SR:.2f}s), shift {shift:+.3f}s; cut levels "
      f"{20 * np.log10(np.abs(voice[int(a * SR) - 400:int(a * SR) + 400]).max() + 1e-9):.1f} / "
      f"{20 * np.log10(np.abs(voice[int(b * SR) - 400:int(b * SR) + 400]).max() + 1e-9):.1f} dB")
