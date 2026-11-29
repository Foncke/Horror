"""Join the two takes into one dialogue track: Declan Sage (the brother) narrates, Lola speaks the sister's lines.

Both takes read the whole script, so each take is cut in the silence halfway between lines and the pieces are
put back in script order. Every line keeps its own delivery and pauses (no trimming inside a line, no speed change);
Lola's lines are only matched in level to Declan's.

Usage: python projects/sister/join_voices.py  ->  projects/sister/voice.wav (then run tools/align.py on it)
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
SISTER_LINES = {2, 5, 15, 24, 31, 35}  # "There's someone under my bed." ... "Because Mom told me ..."


def load(name):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / name), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


takes = {
    "brother": (load("voice_brother.mp3"), json.loads((HERE / "timings_brother.json").read_text(encoding="utf-8"))["lines"]),
    "sister": (load("voice_sister.mp3"), json.loads((HERE / "timings_sister.json").read_text(encoding="utf-8"))["lines"]),
}


def quietest(x, lo, hi, win=0.02):
    """Time of the quietest 20 ms window between lo and hi (seconds)."""
    i0, i1, w = int(lo * SR), int(hi * SR), int(win * SR)
    e = np.convolve(x[i0:i1] ** 2, np.ones(w) / w, "valid")
    return (i0 + int(np.argmin(e)) + w // 2) / SR


def cuts(x, lines):
    """Cut points in the quietest spot of the silence between lines, plus the start and the end of the take."""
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


bro, bro_lines = takes["brother"]
sis, sis_lines = takes["sister"]
gain = speech_rms(bro) / speech_rms(sis)
cut_b, cut_s = cuts(bro, bro_lines), cuts(sis, sis_lines)

pieces = []  # (who, audio, cut time in its take)
for i in range(len(bro_lines)):
    if i in SISTER_LINES:
        a, b = cut_s[i], cut_s[i + 1]
        pieces.append(("sister", sis[int(a * SR):int(b * SR)] * gain, int(a * SR) / SR))
    else:
        a, b = cut_b[i], cut_b[i + 1]
        pieces.append(("brother", bro[int(a * SR):int(b * SR)], int(a * SR) / SR))

# join with a 10 ms crossfade only where the voice changes (the cuts are in silence anyway)
fade = int(0.01 * SR)
out = pieces[0][1].copy()
starts = [0.0]  # where each piece begins in the joined track (seconds)
for (who_prev, _, _), (who, x, _) in zip(pieces, pieces[1:]):
    if who != who_prev and len(out) > fade and len(x) > fade:
        starts.append((len(out) - fade) / SR)
        r = np.linspace(0, 1, fade, dtype=np.float32)
        out[-fade:] = out[-fade:] * (1 - r) + x[:fade] * r
        out = np.concatenate([out, x[fade:]])
    else:
        starts.append(len(out) / SR)
        out = np.concatenate([out, x])

# word timings by construction: each line's words keep their timing from the take they came from
t_b = json.loads((HERE / "timings_brother.json").read_text(encoding="utf-8"))
t_s = json.loads((HERE / "timings_sister.json").read_text(encoding="utf-8"))
words, lines = [], []
for i, (who, _, cut) in enumerate(pieces):
    src = t_s if who == "sister" else t_b
    shift = starts[i] - cut
    ws = [dict(w, start=round(w["start"] + shift, 3), end=round(w["end"] + shift, 3)) for w in src["words"] if w["line"] == i]
    words += ws
    lines.append({"text": src["lines"][i]["text"], "start": ws[0]["start"], "end": ws[-1]["end"], "voice": who})
(HERE / "timings.json").write_text(json.dumps({"duration": round(len(out) / SR, 3), "lines": lines, "words": words}, indent=1), encoding="utf-8")

# the whole track down to a -1 dB peak, so the louder sister lines never clip
out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")
print(f"voice.wav  {len(out) / SR:.2f}s  sister gain {20 * np.log10(gain):+.1f} dB")
