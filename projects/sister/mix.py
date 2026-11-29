"""Under My Bed soundtrack: the joined voice + dark ambient music with a heartbeat + effects.

Usage: python projects/sister/mix.py  ->  public/sister/soundtrack.wav
The voice (voice.wav, built by join_voices.py) is used as is; only its level is set.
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

# moments (same as src/videos/sister/cues.ts)
final = LE(48)
total = final + 2.2
flash_on = W(10, "flashlight") + 0.1
flash_out = W(25, "out", end=True) - 0.08
lights_on = L(28) - 0.13
vibrate = W(39, "vibrated")

with tempfile.TemporaryDirectory() as d:  # to the mix sample rate (resampling only)
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.wav"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    voice, _ = sf.read(f"{d}/v.wav", dtype="float32")
N = max(int(total * SR), len(voice))
voice = np.pad(voice / np.max(np.abs(voice)) * db(-3), (0, N - len(voice)))
dur = N / SR


def env(points):
    ts, vs = zip(*points)
    return np.interp(np.arange(N) / SR, ts, vs)


venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.35 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)

bedL = np.zeros(N)
bedR = np.zeros(N)
fxL = np.zeros(N)
fxR = np.zeros(N)


def fx(sound, at, gain, pan=0.0):
    gl = np.sqrt((1 - pan) / 2) * np.sqrt(2)
    gr = np.sqrt((1 + pan) / 2) * np.sqrt(2)
    place(fxL, sound * gl, at, gain)
    place(fxR, sound * gr, at, gain)


def heartbeat_track(bpm_points, gate_points):
    """Lub-dub heartbeats whose tempo follows bpm_points and loudness gate_points."""
    out = np.zeros(N)
    t0 = t_axis(0.35)
    lub = fade(norm(lowpass(np.sin(2 * np.pi * 52 * t0) * np.exp(-t0 * 16) + 0.4 * lowpass(rng.standard_normal(len(t0)), 120) * np.exp(-t0 * 30), 180)), 0.003, 0.05)
    dub = lub * 0.62
    k = 0.4
    while k < dur - 1:
        bpm = np.interp(k, *zip(*bpm_points))
        g = np.interp(k, *zip(*gate_points))
        if g > 0.01:
            place(out, lub * g, k)
            place(out, dub * g, k + 60 / bpm * 0.3)
        k += 60 / bpm
    return out


def pad(dur_s):
    """Dark ambient pad: low drone, a hollow mid tone and a thin high shimmer, all slowly breathing."""
    t = t_axis(dur_s)
    low = sfx.drone(dur_s, base=41)
    mid = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) for f in (196.0, 196.9, 233.1))
    mid = lowpass(mid, 700) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t))
    hi = sum(np.sin(2 * np.pi * f * t) for f in (1244.5, 1251.0)) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.031 * t + 1))
    air = bandpass(rng.standard_normal(len(t)), 300, 1600) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.023 * t))
    return norm(norm(low) * 1.0 + norm(mid) * 0.35 + norm(hi) * 0.06 + norm(air) * 0.12)


def vibrate_buzz(d=0.45):
    t = t_axis(d)
    x = signal.square(2 * np.pi * 150 * t) * 0.5 + np.sin(2 * np.pi * 150 * t)
    return fade(norm(lowpass(x, 900)), 0.01, 0.03)


def click(f=1800):
    t = t_axis(0.07)
    return fade(norm(highpass(rng.standard_normal(len(t)), f) * np.exp(-t * 250) + 0.4 * np.sin(2 * np.pi * 500 * t) * np.exp(-t * 120)), 0.0005, 0.01)


def pop():
    t = t_axis(0.12)
    return fade(norm(np.sin(2 * np.pi * (900 + 600 * np.exp(-t * 40)) * t) * np.exp(-t * 30)), 0.002, 0.02)


def run_steps(start, d, rate, light=False):
    times = list(np.arange(start, start + d, 1 / rate))
    out = sfx.footsteps([x - start for x in times], d + 0.4)
    return highpass(out, 400) if light else out


# --- music: dark ambient pad + heartbeat ----------------------------------------
music = pad(dur)
music_env = env([
    (0, 0.0), (1.2, 0.55), (L(5), 0.6), (L(7), 0.7), (L(11), 0.8), (L(15), 0.95), (L(20), 0.9), (L(23), 1.0),
    (flash_out - 0.02, 1.0), (flash_out + 0.03, 0.15), (L(26), 0.35), (L(28), 0.5), (L(31), 0.75), (L(36), 0.85), (L(38), 1.0),
    (L(42), 0.8), (L(44), 1.0), (L(45), 0.4), (L(48), 0.8), (final + 0.05, 0.0), (dur, 0.0),
])
bedL += music * music_env * db(-23)
bedR += np.roll(music, int(0.014 * SR)) * music_env * db(-23)

beat = heartbeat_track(
    [(0, 58), (L(5), 66), (L(10), 74), (L(15), 86), (L(23), 96), (flash_out, 100), (L(28), 80), (L(36), 92), (L(42), 104), (final, 110)],
    [(0, 0.0), (1.0, 0.7), (L(13), 0.85), (L(23), 1.0), (flash_out - 0.05, 1.0), (flash_out + 0.05, 0.0), (L(28), 0.0), (L(29), 0.6),
     (L(36), 0.9), (L(45) - 0.05, 1.0), (L(45) + 0.05, 0.0), (L(48), 0.0), (L(48) + 0.01, 0.9), (final, 1.0), (final + 0.06, 0.0), (dur, 0.0)],
)
bedL += beat * db(-13)
bedR += beat * db(-13)

roomtone = sfx.room_tone(dur) * env([(0, 0), (0.8, 1), (final + 0.05, 1), (final + 0.06, 0), (dur, 0)])
bedL += roomtone * db(-34)
bedR += np.roll(roomtone, int(0.011 * SR)) * db(-34)

beds = np.stack([bedL, bedR], axis=1) * duck[:, None]

# --- effects ----------------------------------------------------------------------
# the phone buzzing on the nightstand at 3:17
for k in np.arange(0.6, L(1) - 0.3, 1.1):
    fx(vibrate_buzz(0.5), k, -20, 0.35)
fx(sfx.hit(2.4, 60, 34), L(4) + 0.2, -16)  # "made my blood run cold"
fx(run_steps(L(6) - 0.05, 2.3, 6.5), 0, -10)  # running to her room
fx(sfx.creak(1.6), L(7) + 0.03, -15, -0.3)  # her door
fx(click(2500), flash_on - 0.02, -16, 0.2)  # flashlight on
fx(sfx.riser(W(15, "don") - L(13)), L(13), -24)
fx(sfx.hit(2.8, 62, 32), W(17, "under") - 0.02, -9)  # UNDER THE BED
fx(sfx.hit(2.2, 70, 40), W(22, "smiling") - 0.02, -12)  # she was smiling
fx(sfx.riser(flash_out - L(23)), L(23), -21)
fx(click(1500), flash_out - 0.01, -14)
fx(sfx.hit(3.0, 55, 28), flash_out, -7)  # the flashlight dies
fx(run_steps(L(26) + 0.35, 2.0, 9, light=True), 0, -14)  # small fast footsteps
fx(sfx.far(run_steps(0, 1.2, 9, light=True), 0.5), L(26) + 2.2, -18, 0.4)
fx(run_steps(L(27) - 0.05, 2.3, 6.5), 0, -11)  # chasing
fx(click(1200), lights_on - 0.01, -10, 0.3)  # light switch
fx(sfx.hit(2.4, 66, 34), W(31, "why") - 0.02, -10)  # WHY DID YOU GO INTO MY ROOM
fx(sfx.riser(L(37) - L(36)), L(36), -22)
fx(sfx.hit(3.0, 58, 30), W(38, "it") - 0.02, -8)  # it looked exactly like me
for k in range(2):
    fx(vibrate_buzz(0.35), vibrate + k * 0.5, -16, 0.2)
for at in (L(42) - 0.1, L(43) - 0.05):
    fx(pop(), at, -24)
fx(pop(), L(44) - 0.05, -20)
fx(sfx.hit(3.0, 60, 30), W(44, "brother") - 0.02, -8)  # DON'T LET YOUR BROTHER OUT
fx(sfx.creak(2.4), L(47) + 0.4, -15, -0.4)  # his own door, opening
fx(sfx.hit(3.2, 52, 26), final + 0.05, -6)  # cut to black: one last hit rings out

fxs = np.stack([fxL, fxR], axis=1)

# --- master ---------------------------------------------------------------------------
stereo = voice[:, None] + beds + fxs
active = np.abs(voice) > db(-40)
stereo *= db(-14) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1)
stereo = np.tanh(stereo / ceiling) * ceiling

out = ROOT / "public" / "sister" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  peak {20 * np.log10(np.max(np.abs(stereo))):.1f} dBFS")
