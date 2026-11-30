"""Inside My Walls soundtrack: Lauren's voice + the owner's sound design, timed from timings.json.

Owner's guide: an immediate deep bass hit; a slow dark hallway; three loud knocks, then silence; flashlight and police
radio static; a sudden music drop; a hard cut to black and a distorted whisper ("Welcome home.").
Only the last line is processed (the distorted whisper the owner asked for); the rest of the voice is as delivered.

Usage: python projects/walls/mix.py  ->  public/walls/soundtrack.wav
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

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

# moments (same as src/videos/walls/cues.ts)
knock1 = LE(7) + 0.25
step = 0.42
her_knock = W(8, "knocked")
back_knock = W(10, "knocked")
breach = L(12) + 0.4
silent = W(15, "silent")
cut = LE(23) + 0.08
total = LE(24) + 1.4

voice_file = HERE / "voice.wav" if (HERE / "voice.wav").exists() else HERE / "voice.mp3"
with tempfile.TemporaryDirectory() as d:
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(voice_file), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    voice, _ = sf.read(f"{d}/v.wav", dtype="float32")
N = max(int(total * SR), len(voice))
voice = np.pad(voice / np.max(np.abs(voice)) * db(-3), (0, N - len(voice))).astype(np.float64)
dur = N / SR

# "Welcome home." after the cut: a distorted, close whisper with a ghostly double just behind it
a, b = int((L(24) - 0.06) * SR), int(min(dur, LE(24) + 0.8) * SR)
seg = voice[a:b].copy()
dist = np.tanh(bandpass(seg, 250, 4200) / (np.max(np.abs(seg)) + 1e-9) * 3.0)
dist = norm(dist, np.max(np.abs(seg)))
low = np.zeros_like(seg)
k = int(0.06 * SR)
low[k:] = lowpass(seg, 900)[:-k] * 0.7  # a second, deeper voice a beat behind
echo = np.zeros_like(seg)
for dl, g in [(0.13, 0.35), (0.29, 0.18)]:
    kk = int(dl * SR)
    echo[kk:] += dist[:-kk] * g
proc = 0.3 * seg + 0.6 * dist + 0.35 * low + echo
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


def wall_knock(heavy=1.0):
    """A knuckle on the other side of plaster: muffled, hollow, a little rattle."""
    t = t_axis(0.45)
    body = np.sin(2 * np.pi * 85 * t * (1 - 0.2 * t)) * np.exp(-t * 22)
    hollow = bandpass(rng.standard_normal(len(t)), 150, 900) * np.exp(-t * 45)
    rattle = bandpass(rng.standard_normal(len(t)), 2000, 5000) * np.exp(-np.maximum(t - 0.02, 0) * 60) * 0.15
    return fade(norm(lowpass(body + 0.8 * norm(hollow) * heavy + rattle, 2500)), 0.001, 0.08)


def steps_above(times):
    """Slow footsteps on the floor above: deep, muffled thuds and a creaking board."""
    out = np.zeros(int((times[-1] + 0.6) * SR))
    for i, at in enumerate(times):
        t = t_axis(0.35)
        thud = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 18) + lowpass(rng.standard_normal(len(t)), 200) * np.exp(-t * 30) * 0.6
        place(out, norm(thud), at)
        if i % 2:
            place(out, lowpass(sfx.creak(0.5), 1200) * 0.25, at + 0.05)
    return norm(out)


def whisper_name(d=1.2):
    """An unintelligible breathy whisper from somewhere close."""
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 1500, 6500)
    syll = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 3.2 * t + 0.7 * np.sin(2 * np.pi * 1.1 * t)))
    return fade(norm(x * lowpass(syll, 20) * np.sin(np.pi * t / d)), 0.05, 0.15)


def radio(d=1.6):
    """Police radio: a squelch, a burst of band-limited static, a click."""
    t = t_axis(d)
    st = bandpass(rng.standard_normal(len(t)), 500, 3000)
    gate = (lowpass(rng.standard_normal(len(t)), 8) > -0.02).astype(float)
    sq = np.sin(2 * np.pi * 1200 * t) * np.exp(-t * 30) * 0.5
    return fade(norm(st * (0.4 + 0.6 * gate) * np.exp(-t * 0.8) + sq), 0.005, 0.1)


def crowbar(n=4):
    """Crowbar into plaster: dull impacts, cracking, chunks falling."""
    out = np.zeros(int(2.6 * SR))
    for i in range(n):
        at = 0.1 + i * 0.55 + rng.random() * 0.08
        t = t_axis(0.4)
        hit = lowpass(rng.standard_normal(len(t)), 900) * np.exp(-t * 25) + np.sin(2 * np.pi * 70 * t) * np.exp(-t * 20)
        crack = highpass(rng.standard_normal(len(t)), 1500) * np.exp(-t * 60) * 0.5
        place(out, norm(hit + crack), at)
        for j in range(6):
            tt = t_axis(0.08)
            place(out, bandpass(rng.standard_normal(len(tt)), 800, 5000) * np.exp(-tt * 50) * 0.25, at + 0.15 + rng.random() * 0.35)
    return norm(out)


def sledge(final=False):
    """One sledgehammer blow into lath and plaster: a heavy thud, the crack, then bits falling (and on the
    last blow the wall caving in)."""
    d = 2.2 if final else 1.0
    out = np.zeros(int(d * SR))
    t = t_axis(0.5)
    thud = lowpass(rng.standard_normal(len(t)), 600) * np.exp(-t * 18) + np.sin(2 * np.pi * (58 - 20 * t) * t) * np.exp(-t * 14) * 1.4
    crack = highpass(rng.standard_normal(len(t)), 1800) * np.exp(-t * 45) * 0.6
    place(out, norm(thud + crack), 0.0)
    n = 22 if final else 8
    for j in range(n):
        tt = t_axis(0.09)
        at = 0.06 + rng.random() * (1.5 if final else 0.6)
        place(out, bandpass(rng.standard_normal(len(tt)), 600, 5000) * np.exp(-tt * 45) * (0.35 if final else 0.22), at)
    if final:
        tt = t_axis(1.6)
        place(out, lowpass(rng.standard_normal(len(tt)), 1400) * np.exp(-tt * 3.5) * 0.45, 0.05)
    return norm(out)


def click():
    t = t_axis(0.06)
    return fade(norm(highpass(rng.standard_normal(len(t)), 2500) * np.exp(-t * 300)), 0.0005, 0.01)


# --- beds: dark drone that drops dead when the police go silent ----------------------------------
drone = sfx.drone(dur, base=42)
drone_env = env([
    (0, 0.0), (0.05, 0.9), (2.0, 0.45), (L(3), 0.55), (L(6), 0.7), (LE(7), 0.85), (knock1 - 0.05, 0.85), (knock1, 0.0),
    (back_knock + 1.4, 0.0), (L(11), 0.5), (L(13), 0.85), (silent - 0.04, 0.95), (silent, 0.0),  # sudden music drop
    (L(18), 0.0), (L(19), 0.5), (L(22), 0.75), (cut - 0.02, 0.9), (cut, 0.0), (dur, 0.0),
])
bedL += drone * drone_env * db(-21)
bedR += np.roll(drone, int(0.013 * SR)) * drone_env * db(-21)
room = sfx.room_tone(dur) * env([(0, 1), (cut - 0.01, 1), (cut, 0), (dur, 0)])
bedL += room * db(-34)
bedR += np.roll(room, int(0.011 * SR)) * db(-34)
beds = np.stack([bedL, bedR], axis=1) * duck[:, None]

# --- effects -----------------------------------------------------------------------------------
fx(sfx.hit(3.4, 55, 26), 0.0, -4)  # immediate deep bass hit
fx(steps_above([L(3) + 0.3 + k * 0.62 for k in range(6)]), 0, -14)  # footsteps above the bedroom
fx(lowpass(sfx.creak(1.4), 3000), L(4) + 0.3, -15, -0.3)  # a cupboard door swinging open
fx(lowpass(sfx.creak(1.0), 2600), L(4) + 1.1, -18, -0.1)
fx(whisper_name(1.3), W(5, "whispering"), -20, 0.5)
# three loud knocks from inside the wall, then silence
for k in range(3):
    fx(wall_knock(1.0), knock1 + k * step, -4, -0.55)
# she knocks back (lighter, on this side)
for k in range(3):
    fx(wall_knock(0.5), her_knock + 0.05 + k * step, -12, -0.4)
# ...three seconds later, something knocks back: harder
for k in range(3):
    fx(wall_knock(1.2), back_knock + 0.05 + k * step, -3, -0.6)
fx(sfx.hit(2.4, 60, 32), back_knock + 0.05, -10)
# the police: siren far off, radio static, the wall broken open, flashlights clicking on
fx(sfx.far(sfx.riser(2.0), 0.7), L(11) - 0.2, -24)
for at in (L(11) + 0.4, L(12) + 1.2, L(13) + 0.3):
    fx(radio(1.4), at, -21, 0.4)
# three sledgehammer blows, matching the picture (STRIKES in cues.ts); the third breaks through
for k, off in enumerate((0.35, 1.0, 1.65)):
    fx(sledge(final=k == 2), max(0.0, L(12) - 0.12) + off, -6 if k == 2 else -8, -0.5)
fx(click(), L(13) - 0.1, -18)
# the photo, then the flip
fx(sfx.hit(2.6, 64, 34), L(18) - 0.12, -11)
fx(highpass(rng.standard_normal(int(0.25 * SR)), 2000) * np.exp(-t_axis(0.25) * 18), L(22) - 0.1, -26)
fx(sfx.riser(cut - L(22)), L(22), -20)
fx(sfx.hit(3.2, 50, 26), cut - 0.02, -6)  # hard cut to black

fxs = np.stack([fxL, fxR], axis=1)

# --- master ------------------------------------------------------------------------------------
stereo = voice[:, None] + beds + fxs
active = np.abs(voice) > db(-40)
stereo *= db(-14) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1)
stereo = np.tanh(stereo / ceiling) * ceiling

out = ROOT / "public" / "walls" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  peak {20 * np.log10(np.max(np.abs(stereo))):.1f} dBFS")
