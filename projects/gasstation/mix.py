"""The night shift soundtrack: the joined voice (join_voices.py), the store at 3 AM, and the owner's editing tips.

Owner's tips: CCTV static when she disappears; three loud knocks; the final whisper almost inaudible; cut to black
right after the last sentence (then the question on a silent black screen).
Voice treatment (only where the story puts it): the manager's lines sound through the phone (a telephone band),
the man's voice from the storage room is muffled by the door, and the old man's last whisper is kept very quiet.
Everything else is exactly as joined.

Usage: python projects/gasstation/mix.py   ->  public/gasstation/soundtrack.wav
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import sfx  # noqa: E402
from ffmpeg_path import ffmpeg  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, rng, t_axis  # noqa: E402

T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def word(li, p, nth=0):
    hits = [w for w in WORDS if w["line"] == li and w["text"].lower().strip('"“”.,!?…—:').startswith(p)]
    return hits[nth]["start"]


def env(points, n):
    ts, vs = zip(*points)
    return np.interp(np.arange(n) / SR, ts, vs)


# --- timing, matching src/videos/gasstation/cues.ts -------------------------------------------
CUT = LE(27) + 0.06
END = LE(27) + 3.6
GONE = word(7, "gone")
RANG = word(11, "rang")
KNOCKS = [LE(14) + 0.12, LE(14) + 0.55, LE(14) + 0.98]

with tempfile.TemporaryDirectory() as d:
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.wav"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    voice, _ = sf.read(f"{d}/v.wav", dtype="float32")
N = int(END * SR)
dur = N / SR
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N].astype(np.float64)
voice = voice / np.max(np.abs(voice)) * db(-3)


def span(who):
    """Sample ranges where a given voice speaks (contiguous words, with a little air)."""
    out = []
    for w in WORDS:
        if w["voice"] != who:
            continue
        a, b = int((w["start"] - 0.08) * SR), int((w["end"] + 0.18) * SR)
        if out and a <= out[-1][1] + int(0.25 * SR):
            out[-1][1] = b
        else:
            out.append([a, b])
    return out


def treat(x, ranges, fn, xfade=0.03):
    y = x.copy()
    f = int(xfade * SR)
    for a, b in ranges:
        a, b = max(0, a), min(len(x), b)
        seg = fn(x[a:b])
        r = np.ones(b - a)
        r[:f] = np.linspace(0, 1, f)
        r[-f:] = np.linspace(1, 0, f)
        y[a:b] = x[a:b] * (1 - r) + seg * r
    return y


def phone(seg):
    """The manager on the phone: a telephone band, a touch of grit."""
    s = bandpass(seg, 320, 3400)
    s = np.tanh(s * 2.2) / 2.2
    return s * (np.sqrt(np.mean(seg ** 2)) / (np.sqrt(np.mean(s ** 2)) + 1e-9))


def through_door(seg):
    s = lowpass(seg, 1100)
    return s * (np.sqrt(np.mean(seg ** 2)) / (np.sqrt(np.mean(s ** 2)) + 1e-9)) * db(-3)


manager = span("manager")
old = span("oldman")
storage = [r for r in old if r[0] < int(L(16) * SR)]
final = [r for r in old if r[0] >= int(L(16) * SR)]
voice = treat(voice, manager, phone)
voice = treat(voice, storage, through_door)
voice = treat(voice, final, lambda s: s * db(-15))  # almost inaudible (owner's tip)

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.4 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds ------------------------------------------------------------------------------------
def hum(d):
    """Fluorescent tubes and the drink coolers: 60 Hz buzz and its harmonics, a compressor drone."""
    t = t_axis(d)
    x = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(60, 0.5), (120, 1.0), (180, 0.35), (240, 0.2)])
    x *= 1 + 0.05 * np.sin(2 * np.pi * 0.3 * t)
    comp = lowpass(rng.standard_normal(len(t)), 90) * 6
    return norm(x * 0.6 + comp * 0.4)


def rain(d, inside):
    r = sfx.rain(d) if hasattr(sfx, "rain") else bandpass(rng.standard_normal(int(d * SR)), 400, 8000)
    return norm(lowpass(r, 1400) if inside else r)


def chime():
    """The door chime: two soft electronic tones."""
    out = np.zeros(int(1.6 * SR))
    for at, f in [(0.0, 1046.5), (0.35, 784.0)]:
        t = t_axis(1.1)
        place(out, (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 4), at)
    return norm(out)


def door_slide(d=0.9):
    t = t_axis(d)
    whir = np.sin(2 * np.pi * (140 + 30 * t) * t) * 0.4 + bandpass(rng.standard_normal(len(t)), 200, 1800) * 0.6
    return fade(norm(whir * np.sin(np.pi * t / d)), 0.02, 0.1)


def drips(start, end, rate=2.2):
    out = np.zeros(N)
    at = start
    while at < end:
        tt = t_axis(0.12)
        f = 1300 + 600 * rng.random()
        place(out, np.sin(2 * np.pi * np.cumsum(f + 900 * np.exp(-tt * 50)) / SR) * np.exp(-tt * 40) * 0.5, at)
        at += (0.4 + rng.random() * 0.6) / rate * 2
    return out


def static(d=0.5):
    t = t_axis(d)
    x = rng.standard_normal(len(t)) * (0.6 + 0.4 * (np.sin(2 * np.pi * 37 * t) > 0))
    return fade(norm(highpass(x, 600)), 0.005, 0.05)


def buzz(d):
    """A phone vibrating on the counter: bursts of a low rattle."""
    t = t_axis(d)
    gate = (np.sin(2 * np.pi * 0.9 * t) > -0.2).astype(float)
    x = np.sin(2 * np.pi * 150 * t) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 30 * t)))
    return norm(lowpass(x * lowpass(gate, 20), 900))


def heavy_knock():
    k = sfx.knock(0)
    return norm(k + lowpass(k, 200) * 1.2)


def screech(d=1.6):
    t = t_axis(d)
    f = 520 * (1 + 0.5 * t / d) * (1 + 0.03 * np.sin(2 * np.pi * 7 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.6 * np.sin(2 * np.pi * np.cumsum(f * 1.06) / SR)
    return fade(norm(bandpass(x, 300, 5000) * np.minimum(1, t / 0.15)), 0.01, 0.3)


# --- beds ----------------------------------------------------------------------------------------
beds = np.zeros(N)
inside = env([(0, 0), (0.4, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)], N)
beds += hum(dur) * inside * db(-34)
# rain: muffled inside, open and louder on the outside cameras
outside = env([(0, 0.0), (L(8) - 0.15, 0.0), (L(8) - 0.05, 1.0), (L(11) - 0.15, 1.0), (L(11) - 0.05, 0.0), (L(24) - 0.15, 0.0), (L(24) - 0.05, 0.5), (L(26) - 0.15, 0.5), (L(26) - 0.05, 0.0), (dur, 0.0)], N)
beds += rain(dur, True) * inside * (1 - outside) * db(-28)
beds += rain(dur, False) * inside * outside * db(-22)
pad = sfx.drone(dur, base=46)
beds += pad * env([(0, 0), (1, 0.5), (L(7), 0.6), (L(8), 0.75), (L(10), 0.95), (L(11), 0.6), (L(13), 0.8), (L(14), 1.0), (L(16), 1.0), (L(18), 1.1), (L(19), 0.7), (L(22), 0.95), (L(25), 0.6), (L(27) - 0.2, 0.25), (CUT - 0.02, 0.25), (CUT, 0), (dur, 0)], N) * db(-22)
beds *= duck

# --- effects ---------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, door_slide(0.9), 0.75, -24)
place(fx, chime(), 0.85, -22)
fx += drips(L(1), L(7) + 0.6) * db(-30)
place(fx, sfx.hit(2.6, 58, 30), 0.05, -12)
place(fx, static(0.5), GONE - 0.12, -12)  # CCTV static when she disappears
place(fx, sfx.hit(2.4, 64, 34), word(10, "black") - 0.05, -12)
place(fx, buzz(L(12) - (RANG - 0.4)), RANG - 0.4, -20)  # the phone buzzing on the counter until he answers
for k in KNOCKS:
    place(fx, heavy_knock(), k, -5)  # three loud knocks
place(fx, sfx.hit(2.6, 60, 30), word(16, "woman") - 0.1, -10)  # she is right behind him
place(fx, screech(1.8), word(17, "stretched") - 0.05, -18)
place(fx, sfx.hit(2.8, 56, 28), L(21) - 0.05, -10)  # the old man on the monitor
place(fx, sfx.riser(L(25) - L(22)), L(22), -24)
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
beds *= quiet
fx *= quiet
voice *= quiet

# --- master -----------------------------------------------------------------------------------------
delay = int(0.012 * SR)
right_beds = np.concatenate([np.zeros(delay), beds[:-delay]])
stereo = np.stack([voice + beds + fx, voice + right_beds + fx], axis=1)
active = np.abs(voice) > db(-40)
stereo *= db(-14) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1)
stereo = np.tanh(stereo / ceiling) * ceiling

out = ROOT / "public" / "gasstation" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  knocks {KNOCKS[0]:.2f}s  cut {CUT:.2f}s  peak {20 * np.log10(np.max(np.abs(stereo))):.1f} dBFS")
