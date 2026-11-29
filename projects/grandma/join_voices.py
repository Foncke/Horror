"""Join the two takes into one dialogue track: Jack (Deep Dark Horror Narrator) narrates, Grandma Oxley speaks her lines.

Both takes read the whole script, so each take is cut in the silence halfway between lines and the pieces are
put back in script order. Every line keeps its own delivery and pauses (no trimming inside a line, no speed change);
Grandma's lines are only matched in level to Jack's.

Usage: python projects/grandma/join_voices.py  ->  projects/grandma/voice.wav + timings.json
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
SWITCH_PAUSE = 0.3  # seconds of silence added where one voice hands over to the other
SISTER_LINES = {23, 24, 29}
# the owner changed line 2 to "Taken last night." and re-recorded Jack; only that line is taken from the new take
FIX_LINES = {2}  # grandma: "I'm sorry, sweetheart." / "You shouldn't have left me ..." / "Why did you bury me ..."


def load(name):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / name), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


takes = {
    "brother": (load("voice_narrator.mp3"), json.loads((HERE / "timings_narrator.json").read_text(encoding="utf-8"))["lines"]),
    "sister": (load("voice_grandma.mp3"), json.loads((HERE / "timings_grandma.json").read_text(encoding="utf-8"))["lines"]),
    "fix": (load("fix/jack_fix.mp3"), json.loads((HERE / "fix/timings_fix.json").read_text(encoding="utf-8"))["lines"]),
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
fix, fix_lines = takes["fix"]
gain = speech_rms(bro) / speech_rms(sis)
fix_gain = speech_rms(bro) / speech_rms(fix)
cut_b, cut_s, cut_f = cuts(bro, bro_lines), cuts(sis, sis_lines), cuts(fix, fix_lines)

pieces = []  # (who, audio, cut time in its take)
for i in range(len(bro_lines)):
    if i in SISTER_LINES:
        a, b = cut_s[i], cut_s[i + 1]
        pieces.append(("sister", sis[int(a * SR):int(b * SR)] * gain, int(a * SR) / SR))
    elif i in FIX_LINES:
        a, b = cut_f[i], cut_f[i + 1]
        pieces.append(("fix", fix[int(a * SR):int(b * SR)] * fix_gain, int(a * SR) / SR))
    else:
        a, b = cut_b[i], cut_b[i + 1]
        pieces.append(("brother", bro[int(a * SR):int(b * SR)], int(a * SR) / SR))

# join with a 10 ms crossfade only where the voice changes (the cuts are in silence anyway)
fade = int(0.01 * SR)
out = pieces[0][1].copy()
starts = [0.0]  # where each piece begins in the joined track (seconds)
for (who_prev, _, _), (who, x, _) in zip(pieces, pieces[1:]):
    if who != who_prev and len(out) > fade and len(x) > fade:
        # a short breath of silence whenever the voice changes (Jack's take has almost no pause before "Suddenly")
        if "sister" in (who, who_prev):
            out = np.concatenate([out, np.zeros(int(SWITCH_PAUSE * SR), dtype=out.dtype)])
        starts.append((len(out) - fade) / SR)
        r = np.linspace(0, 1, fade, dtype=np.float32)
        out[-fade:] = out[-fade:] * (1 - r) + x[:fade] * r
        out = np.concatenate([out, x[fade:]])
    else:
        starts.append(len(out) / SR)
        out = np.concatenate([out, x])

# word timings by construction: each line's words keep their timing from the take they came from
t_b = json.loads((HERE / "timings_narrator.json").read_text(encoding="utf-8"))
t_s = json.loads((HERE / "timings_grandma.json").read_text(encoding="utf-8"))
t_f = json.loads((HERE / "fix/timings_fix.json").read_text(encoding="utf-8"))
words, lines = [], []
for i, (who, _, cut) in enumerate(pieces):
    src = t_s if who == "sister" else t_f if who == "fix" else t_b
    shift = starts[i] - cut
    ws = [dict(w, start=round(w["start"] + shift, 3), end=round(w["end"] + shift, 3)) for w in src["words"] if w["line"] == i]
    words += ws
    lines.append({"text": src["lines"][i]["text"], "start": ws[0]["start"], "end": ws[-1]["end"], "voice": "grandma" if who == "sister" else "narrator"})
(HERE / "timings.json").write_text(json.dumps({"duration": round(len(out) / SR, 3), "lines": lines, "words": words}, indent=1), encoding="utf-8")

# the whole track down to a -1 dB peak, so the louder sister lines never clip
out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")
print(f"voice.wav  {len(out) / SR:.2f}s  grandma gain {20 * np.log10(gain):+.1f} dB")
