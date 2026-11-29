"""Still Upstairs soundtrack: the joined voice + the owner's sound design, timed from timings.json.

Owner's cues: camera shutter then phone vibration (hook); quiet eerie drone (police, message); slow breathing getting
louder (closet); deep bass hit when the grandmother appears; music fading into silence (dead / final message);
an old telephone ringing and a distorted elderly whisper (the call).
Only her last line ("Why did you bury me...") is processed, as the owner asked (a phone-line, distorted whisper);
the rest of the voice is used as is.

Usage: python projects/grandma/mix.py  ->  public/grandma/soundtrack.wav
"""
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
import sfx  # noqa: E402
from ffmpeg_path import ffmpeg  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, rng, t_axis  # noqa: E402

T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
clean = lambda s: re.sub(r"[^a-z0-9']", "", s.lower())


def W(li, p, nth=0, end=False):
    hits = [w for w in WORDS if w["line"] == li and clean(w["text"]).startswith(p)]
    return hits[nth]["end" if end else "start"]


L = lambda i: LINES[i]["start"]
LE = lambda i: LINES[i]["end"]
final = LE(29)
total = final + 1.8

with tempfile.TemporaryDirectory() as d:
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.wav"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    voice, _ = sf.read(f"{d}/v.wav", dtype="float32")
N = max(int(total * SR), len(voice))
voice = np.pad(voice / np.max(np.abs(voice)) * db(-3), (0, N - len(voice))).astype(np.float64)
dur = N / SR

# her last line comes down the phone: band-limited, a little saturated, with a short ghostly echo
a, b = int((L(29) - 0.08) * SR), int(min(dur, final + 0.6) * SR)
seg = voice[a:b].copy()
tel = bandpass(seg, 320, 3300)
tel = np.tanh(tel / (np.max(np.abs(tel)) + 1e-9) * 2.2)
tel = norm(tel, np.max(np.abs(seg)))
echo = np.zeros_like(tel)
for dly, g in [(0.09, 0.35), (0.2, 0.18)]:
    k = int(dly * SR)
    echo[k:] += tel[:-k] * g
proc = 0.35 * seg + 0.65 * tel + echo
ramp = np.clip(np.minimum(np.arange(len(seg)), np.arange(len(seg))[::-1]) / (0.03 * SR), 0, 1)
voice[a:b] = seg * (1 - ramp) + proc * ramp


def env(points):
    ts, vs = zip(*points)
    return np.interp(np.arange(N) / SR, ts, vs)


venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.35 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)

bedL, bedR, fxL, fxR = (np.zeros(N) for _ in range(4))


def fx(sound, at, gain, pan=0.0):
    gl = np.sqrt((1 - pan) / 2) * np.sqrt(2)
    gr = np.sqrt((1 + pan) / 2) * np.sqrt(2)
    place(fxL, sound * gl, at, gain)
    place(fxR, sound * gr, at, gain)


def shutter():
    """A phone camera shutter: two quick mechanical clicks."""
    t = t_axis(0.18)
    c = highpass(rng.standard_normal(len(t)), 2200) * (np.exp(-t * 300) + 0.8 * np.exp(-np.maximum(t - 0.075, 0) * 260) * (t > 0.075))
    return fade(norm(c + 0.3 * np.sin(2 * np.pi * 900 * t) * np.exp(-t * 90)), 0.0005, 0.02)


def vibrate(d=0.42):
    t = t_axis(d)
    x = np.sign(np.sin(2 * np.pi * 150 * t)) * 0.5 + np.sin(2 * np.pi * 150 * t)
    return fade(norm(lowpass(x, 900)), 0.01, 0.03)


def pop():
    t = t_axis(0.12)
    return fade(norm(np.sin(2 * np.pi * (900 + 600 * np.exp(-t * 40)) * t) * np.exp(-t * 30)), 0.002, 0.02)


def old_ring(d=1.6):
    """An old telephone bell: two close tones hammered at 20 Hz."""
    t = t_axis(d)
    bell = np.sin(2 * np.pi * 440 * t) + 0.8 * np.sin(2 * np.pi * 480 * t) + 0.3 * np.sin(2 * np.pi * 1320 * t)
    hammer = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 20 * t))
    return fade(norm(bandpass(bell * hammer, 300, 4000)), 0.01, 0.08)


def breath_loop(start, end, rate=0.32):
    """Slow breathing from the closet, getting louder."""
    out = np.zeros(N)
    k = start
    i = 0
    while k < end:
        d = 1 / rate
        t = t_axis(d * 0.9)
        inhale = t < d * 0.4
        x = bandpass(rng.standard_normal(len(t)), 300 if inhale.any() else 200, 2600)
        shape = np.where(inhale, np.sin(np.pi * t / (d * 0.8)) ** 2, np.clip(np.sin(np.pi * (t - d * 0.4) / (d * 1.0)), 0, None) ** 1.5 * 0.8)
        place(out, fade(norm(x * shape), 0.05, 0.1) * (0.35 + 0.65 * (k - start) / max(1e-6, end - start)), k)
        k += d
        i += 1
    return out


def siren(d=2.2):
    t = t_axis(d)
    f = 700 + 350 * np.sin(2 * np.pi * 0.9 * t)
    return fade(norm(np.sin(2 * np.pi * np.cumsum(f) / SR)), 0.3, 0.6)


def wind(d):
    x = lowpass(rng.standard_normal(int(d * SR)), 600) * (0.6 + 0.4 * lowpass(rng.standard_normal(int(d * SR)), 0.5) * 30)
    return norm(x)


# --- beds: eerie drone that fades to silence; wind at the funeral; room tone ------------------
drone = sfx.drone(dur, base=44)
drone_env = env([
    (0, 0.0), (1.0, 0.25), (L(3), 0.45), (L(7), 0.6), (L(9), 0.75), (L(13), 0.9), (L(14), 0.8), (L(19), 0.95),
    (W(20, "grandmother"), 1.0), (L(21), 0.75), (L(25) - 0.3, 0.0), (dur, 0.0),
])
bedL += drone * drone_env * db(-21)
bedR += np.roll(drone, int(0.013 * SR)) * drone_env * db(-21)
w = wind(dur)
w_env = env([(0, 0.6), (L(2) + 1.5, 0.6), (L(3) - 0.1, 0.0), (L(21) - 0.2, 0.0), (L(21), 0.5), (L(22) - 0.2, 0.5), (L(22), 0.0), (dur, 0)])
bedL += w * w_env * db(-30)
bedR += np.roll(w, int(0.3 * SR)) * w_env * db(-30)
room = sfx.room_tone(dur) * env([(0, 0), (L(3), 0), (L(3) + 0.2, 1), (final + 0.04, 1), (final + 0.05, 0), (dur, 0)])
bedL += room * db(-36)
bedR += np.roll(room, int(0.011 * SR)) * db(-36)
beds = np.stack([bedL, bedR], axis=1) * duck[:, None]

# --- effects ------------------------------------------------------------------------------
fx(shutter(), 0.35, -12)  # the photo being taken
for k in range(2):
    fx(vibrate(), W(0, "received") + k * 0.55, -15, 0.25)  # and arriving
fx(sfx.hit(2.0, 70, 40), L(1) - 0.05, -14)  # a picture of me asleep
fx(sfx.far(siren(2.4), 0.6), L(3) + 0.6, -20, -0.3)
fx(pop(), L(8) - 0.12, -20)  # "You should check the closet."
fx(sfx.creak(1.6), W(12, "slightly") - 0.3, -16, 0.3)
breath = breath_loop(L(13) - 1.6, L(14) - 0.1)
fx(breath, 0, -16, 0.35)
fx(sfx.footsteps([0, 0.17, 0.34, 0.51, 0.68, 0.85, 1.02], 1.4), L(14) + 0.05, -12)
for k in range(2):
    fx(vibrate(), W(15, "buzzed") + k * 0.55, -14, 0.2)
fx(pop(), L(16) - 0.1, -20)
fx(sfx.riser(W(20, "grandmother") - L(19)), L(19), -20)
fx(sfx.hit(3.4, 55, 26), W(20, "grandmother") - 0.03, -4)  # deep bass hit: she is in the window
fx(pop(), L(23) - 0.12, -22)
fx(pop(), L(24) - 0.12, -22)
for k in range(2):  # the old telephone rings, twice, until he answers
    fx(old_ring(1.4), L(25) + 0.15 + k * 2.0, -15, 0.15)
fx(sfx.hit(3.0, 50, 26), final + 0.05, -6)  # cut to black: one hit rings out

fxs = np.stack([fxL, fxR], axis=1)

# --- master -------------------------------------------------------------------------------
stereo = voice[:, None] + beds + fxs
active = np.abs(voice) > db(-40)
stereo *= db(-14) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1)
stereo = np.tanh(stereo / ceiling) * ceiling

out = ROOT / "public" / "grandma" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  peak {20 * np.log10(np.max(np.abs(stereo))):.1f} dBFS")
