"""The mirror soundtrack: the joined voice (join_voices.py) and the night 14 floors up.

Owner's guide: make the ending terrifying -- the reflection, then complete darkness, then a quiet whisper: "Which one is
your mother?". Voice: every line levelled (the narration a touch forward); "LET ME IN." is her faint whisper from the
glass; the last whisper is close and quiet in the dark. Nothing else is changed in the voices.

Usage: python projects/mirror/mix.py   ->  public/mirror/soundtrack.wav
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import fftconvolve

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


def word(li, p):
    return [w for w in WORDS if w["line"] == li and w["text"].lower().strip('"“”.,!?…—:').startswith(p)][0]["start"]


# --- timing, matching src/videos/mirror/cues.ts -----------------------------------------------------
APPEAR = word(0, "woman") - 0.2
SHUTTER = LE(5) - 0.1
CLOCK = word(7, "3") + 0.05
CLOSER = L(9)
MOUTH = word(10, "opened")
FOG = word(11, "then") - 0.2
WRITE = L(12) - 1.1
WRITTEN = LE(12) + 0.6
RAN = L(13)
MOM_IN = L(14) + 0.2
TURN = L(19) + 0.1
TWINS = word(21, "two")
SMILE = word(22, "smiling") - 0.3
CUT = LE(22) + 1.6
END = LE(23) + 2.6

with tempfile.TemporaryDirectory() as d:
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.wav"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    voice, _ = sf.read(f"{d}/v.wav", dtype="float32")
N = int(END * SR)
dur = N / SR
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N].astype(np.float64)
voice = voice / np.max(np.abs(voice)) * db(-3)


def env(points, n=N):
    ts, vs = zip(*points)
    return np.interp(np.arange(n) / SR, ts, vs)


def rms(x):
    return np.sqrt(np.mean(x ** 2)) + 1e-9


def line_range(i, pre=0.08, post=0.3):
    return [int((L(i) - pre) * SR), int((LE(i) + post) * SR)]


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


def reverb(x, secs=1.0, bright=3000, seed=3):
    r = np.random.default_rng(seed)
    t = t_axis(secs)
    ir = lowpass(r.standard_normal(len(t)), bright) * np.exp(-t * 6.9 / secs)
    ir[0] = 0
    return fftconvolve(x, ir / rms(ir) * 0.02)[: len(x)]


# level every line (the takes vary); the whispers sit a little under, the narration a touch forward
WHISPER = {12, 23}
for i in range(len(LINES)):
    a, b = line_range(i)
    seg = voice[a:b]
    loud = seg[np.abs(seg) > db(-38)]
    if len(loud) < 100:
        continue
    g = np.clip(db(-19 - (3 if i in WHISPER else 0)) / rms(loud), db(-8), db(9))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    voice[a:b] = seg * (1 + (g - 1) * r)


def from_the_glass(seg):
    """Her whisper through the pane: a thin, cold band, a short glassy ring."""
    s = bandpass(seg, 260, 6500, order=2)
    wet = reverb(s, 0.9, 5000)
    s = s * 0.9 + wet * 0.25
    return s * rms(seg) / rms(s)


def close_whisper(seg):
    """The last whisper, close to the ear in the dark: dry, a breath of room."""
    s = highpass(seg, 90)
    s = s + reverb(s, 0.6, 4000) * 0.1
    return s * rms(seg) / rms(s)


voice = treat(voice, [line_range(12, 0.1, 0.4)], from_the_glass)
voice = treat(voice, [line_range(23, 0.1, 0.5)], close_whisper)

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.45 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds -------------------------------------------------------------------------------------------
def traffic(d):
    """The city 14 floors down: a low rumble that swells and fades, tyres on wet road far off."""
    r = np.random.default_rng(4)
    t = t_axis(d)
    x = lowpass(r.standard_normal(len(t)), 180) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t) ** 2)
    hiss = bandpass(r.standard_normal(len(t)), 600, 2500) * (0.3 + 0.7 * np.clip(np.sin(2 * np.pi * 0.03 * t + 1), 0, 1) ** 3)
    return norm(norm(x) + norm(hiss) * 0.25)


def wind_on_glass(d):
    r = np.random.default_rng(6)
    t = t_axis(d)
    x = bandpass(r.standard_normal(len(t)), 300, 1600)
    whistle = np.sin(2 * np.pi * np.cumsum(820 + 60 * np.sin(2 * np.pi * 0.11 * t)) / SR) * (np.sin(2 * np.pi * 0.07 * t) > 0.6)
    gust = 0.4 + 0.6 * np.sin(2 * np.pi * 0.06 * t) ** 2
    return norm(x * gust + lowpass(whistle, 2000) * 0.08)


def siren(d=6.0):
    t = t_axis(d)
    f = 700 + 250 * np.sin(2 * np.pi * 0.35 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d)
    return norm(lowpass(x + reverb(x, 2.0, 1500) * 0.8, 1800))


def hum(d):
    t = t_axis(d)
    return norm(sum(a * np.sin(2 * np.pi * f * t) for f, a in [(50, 0.6), (100, 1.0), (150, 0.3)]) * (1 + 0.04 * np.sin(2 * np.pi * 0.2 * t)))


def beep():
    t = t_axis(0.12)
    return norm(np.sin(2 * np.pi * 2000 * t) * np.exp(-t * 30))


def shutter():
    """A phone's camera shutter: two quick mechanical clicks."""
    out = np.zeros(int(0.2 * SR))
    for at, f in [(0.0, 3500), (0.06, 2600)]:
        t = t_axis(0.04)
        place(out, bandpass(rng.standard_normal(len(t)), f * 0.6, f * 1.4) * np.exp(-t * 160), at)
    return norm(out)


def heartbeat(start, end, bpm0=62, bpm1=96):
    out = np.zeros(N)
    at = start
    while at < end:
        u = (at - start) / max(1e-6, end - start)
        for k, g in [(0.0, 1.0), (0.24, 0.7)]:
            t = t_axis(0.25)
            place(out, np.sin(2 * np.pi * 52 * t) * np.exp(-t * 18) * g, at + k)
        at += 60 / (bpm0 + (bpm1 - bpm0) * u)
    return lowpass(out, 160)


def squeak(d):
    """A fingertip dragged on wet glass: a thin, wavering squeal."""
    t = t_axis(d)
    f = 1500 + 500 * np.sin(2 * np.pi * (3 + 4 * rng.random()) * t) + 300 * rng.random()
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 37 * t) ** 2)
    return fade(norm(bandpass(x, 900, 4000) + bandpass(rng.standard_normal(len(t)), 2000, 6000) * 0.15), 0.02, 0.04)


def glass_creak(d=1.2):
    t = t_axis(d)
    f = 180 + 60 * t / d
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (np.sin(2 * np.pi * 23 * t) > 0.2)
    return fade(norm(bandpass(x, 120, 1500)), 0.05, 0.2)


def running(start, n=7, gap=0.28):
    out = np.zeros(N)
    for k in range(n):
        t = t_axis(0.12)
        thud = lowpass(rng.standard_normal(len(t)), 300) * np.exp(-t * 40) + np.sin(2 * np.pi * 80 * t) * np.exp(-t * 30)
        place(out, norm(thud), start + k * gap, -2 * (k % 2))
    return out


def sting(d=1.4):
    """A thin rising screech on the smile."""
    t = t_axis(d)
    f = 900 * (1 + 0.8 * t / d)
    x = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) * a for m, a in [(1, 1), (1.07, 0.7), (1.5, 0.3)])
    return fade(norm(bandpass(x, 500, 6000) * np.minimum(1, t / 0.08)), 0.01, 0.3)


# --- beds ------------------------------------------------------------------------------------------------
beds = np.zeros(N)
room = env([(0, 0), (0.8, 1), (RAN - 0.3, 1), (RAN, 0.4), (L(14), 0.9), (CUT - 0.02, 0.9), (CUT, 0), (dur, 0)])
beds += traffic(dur) * room * db(-34)
beds += wind_on_glass(dur) * room * db(-38)
beds += hum(dur) * room * db(-48)
place(beds, siren(6.5), 9.0, -40)
pad = sfx.drone(dur, base=44)
pad_lvl = env([(0, 0.15), (APPEAR, 0.45), (L(3), 0.5), (L(7), 0.4), (CLOSER, 0.7), (MOUTH, 0.85), (WRITE, 1.0), (WRITTEN, 0.6), (RAN, 0.3), (L(16), 0.6), (L(18), 0.8), (TURN, 0.9), (TWINS - 0.02, 1.2), (TWINS, 0.8), (CUT - 0.02, 1.1), (CUT, 0), (dur, 0)])
beds += pad * pad_lvl * db(-22)
beds += sfx.drone(dur, base=30) * env([(0, 0), (TURN, 0), (TWINS, 0.9), (CUT - 0.02, 1.0), (CUT, 0), (dur, 0)]) * db(-24)
beds += heartbeat(CLOSER - 0.5, WRITTEN + 0.5) * env([(0, 0), (CLOSER - 0.5, 0), (CLOSER + 0.8, 0.8), (WRITE, 1.0), (WRITTEN + 0.4, 1.0), (WRITTEN + 0.6, 0), (dur, 0)]) * db(-27)
beds *= duck

# --- effects -----------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, sfx.hit(2.6, 56, 30), APPEAR, -14)  # she is there
place(fx, shutter(), SHUTTER, -14)
place(fx, sfx.hit(2.2, 60, 32), word(6, "empty") + 0.35, -15)  # ...and she is still there
place(fx, beep(), CLOCK, -26)
place(fx, beep(), CLOCK + 0.18, -28)
place(fx, glass_creak(1.4), CLOSER + 0.4, -24)
place(fx, sfx.hit(2.4, 62, 30), MOUTH, -14)
# her finger on the glass, one squeak per stroke as the letters are drawn
strokes = 11
for k in range(strokes):
    a = WRITE + (WRITTEN - WRITE) * k / strokes
    place(fx, squeak(0.22 + 0.12 * rng.random()), a, -31)
fx += running(RAN + 0.1) * db(-20)
for k in range(4):
    place(fx, sfx.knock(k % 2), RAN + 2.2 + k * 0.32, -16)
place(fx, sfx.creak(1.2), MOM_IN - 0.2, -22)
fx += running(MOM_IN, 4, 0.3) * db(-24)
place(fx, sfx.riser(TWINS - TURN), TURN, -20)
place(fx, sfx.hit(3.6, 70, 26), TWINS, -2)  # "two mothers": the loudest
place(fx, sting(1.5), SMILE, -12)  # her smile
place(fx, sfx.hit(1.4, 48, 30), SMILE + 0.05, -10)

# complete darkness after the cut: nothing but the whisper
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
beds *= quiet
fx *= quiet
vgate = env([(0, 1), (CUT - 0.02, 1), (CUT, 0), (L(23) - 0.15, 0), (L(23) - 0.12, 1), (dur, 1)])
voice *= vgate

# --- master ------------------------------------------------------------------------------------------------
delay = int(0.012 * SR)
right_beds = np.concatenate([np.zeros(delay), beds[:-delay]])
stereo = np.stack([voice + beds + fx, voice + right_beds + fx], axis=1)
active = np.abs(voice) > db(-40)
stereo *= db(-15) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1.2)
look = int(0.005 * SR)
peak = maximum_filter1d(np.abs(stereo).max(1), size=2 * look + 1)
gain = np.minimum(1.0, ceiling / (peak + 1e-12))
gain = minimum_filter1d(gain, size=2 * look + 1)
k = np.hanning(2 * look + 1)
gain = np.convolve(gain, k / k.sum(), "same")
stereo = np.clip(stereo * gain[:, None], -ceiling, ceiling)

s0, s1 = int((CUT + 0.05) * SR), int((L(23) - 0.15) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the darkness before the whisper is not silent"
out = ROOT / "public" / "mirror" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  darkness {CUT:.2f}-{L(23) - 0.12:.2f}s  twins {TWINS:.2f}s")
