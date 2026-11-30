"""Nang Tani soundtrack: the joined voice, the owner's sound guide (guide.md), and the effects.

Owner's guide: 0-8 s wind through banana leaves; 8-20 s a low Thai-inspired drone; 20-35 s footsteps and distant
insects; 35-50 s a heartbeat slowly getting faster; the music stops when the grandmother speaks; after the cut,
three seconds of silence, then the final whisper.
The voice is used exactly as joined (join_voices.py); nothing in it is processed.

Usage: python projects/nangtani/mix.py   ->  public/nangtani/soundtrack.wav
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
sys.path.insert(0, str(ROOT / "projects" / "phipop"))
import sfx  # noqa: E402
import thaimusic as tm  # noqa: E402
from ffmpeg_path import ffmpeg  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, rng, t_axis  # noqa: E402

T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def word(li, p, nth=0):
    hits = [w for w in WORDS if w["line"] == li and w["text"].lower().strip('"“”.,!?…—').startswith(p)]
    return hits[nth]["start"]


def env(points, n):
    ts, vs = zip(*points)
    return np.interp(np.arange(n) / SR, ts, vs)


# --- timing, matching src/videos/nangtani/cues.ts ----------------------------------------
CUT = LE(30) + 0.12  # hard cut to black after "She's not behind you anymore."
WHISPER = L(31)
END = CUT + 3.0  # three seconds of silent black after the cut (the owner took the whisper out)
GRAN_SPEAKS = L(15)  # the music stops here (her remembered warning)

with tempfile.TemporaryDirectory() as d:
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.wav"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    voice, _ = sf.read(f"{d}/v.wav", dtype="float32")
N = int(END * SR)
dur = N / SR
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N].astype(np.float64)
voice = voice / np.max(np.abs(voice)) * db(-3)

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.45 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds ---------------------------------------------------------------------------
def wind(d):
    """Wind through the grove: a slow gusting band of noise."""
    t = t_axis(d)
    base = bandpass(rng.standard_normal(len(t)), 180, 1400)
    gust = np.clip(0.5 + 0.5 * np.sin(2 * np.pi * 0.11 * t) + 0.3 * np.sin(2 * np.pi * 0.27 * t + 1), 0.15, 1.2)
    return norm(base * gust)


def leaves(d, density=1.0):
    """Big banana leaves rustling and flapping: dry, papery bursts."""
    out = np.zeros(int(d * SR))
    n = int(d * 7 * density)
    for _ in range(n):
        tt = t_axis(0.12 + rng.random() * 0.25)
        burst = bandpass(rng.standard_normal(len(tt)), 1200, 7000) * np.sin(np.pi * np.arange(len(tt)) / len(tt)) ** 2
        burst *= (rng.random(len(tt)) > 0.35)
        place(out, burst * (0.3 + 0.7 * rng.random()), rng.random() * (d - 0.4))
    return norm(lowpass(out, 6500))


def crickets(d):
    t = t_axis(d)
    out = np.zeros(len(t))
    for f, rate, ph in [(4200, 15.0, 0.0), (4700, 12.0, 1.3), (3900, 17.5, 2.2), (5200, 9.0, 0.7)]:
        pulse = (np.sin(2 * np.pi * rate * t + ph) > 0.55).astype(float)
        group = (np.sin(2 * np.pi * 0.4 * t + ph * 2) > -0.3).astype(float)
        out += np.sin(2 * np.pi * f * t) * lowpass(pulse * group, 300)
    return norm(out)


def frogs(d):
    """Distant frogs from the paddies: low croaks in loose groups."""
    out = np.zeros(int(d * SR))
    at = 0.3
    while at < d - 0.5:
        tt = t_axis(0.09)
        croak = np.sin(2 * np.pi * (230 + 40 * rng.random()) * tt) * (np.sin(2 * np.pi * 38 * tt) > 0) * np.sin(np.pi * tt / 0.09)
        place(out, croak * (0.4 + 0.6 * rng.random()), at)
        at += 0.18 + rng.random() * (1.6 if rng.random() > 0.7 else 0.35)
    return norm(lowpass(out, 1500))


def step_dirt():
    tt = t_axis(0.16)
    crunch = bandpass(rng.standard_normal(len(tt)), 300, 3500) * np.exp(-tt * 30)
    thud = np.sin(2 * np.pi * 80 * tt) * np.exp(-tt * 40)
    return norm(crunch * 0.8 + thud * 0.6)


def steps(times):
    out = np.zeros(N)
    for i, at in enumerate(times):
        place(out, step_dirt() * (0.8 + 0.2 * rng.random()), at)
    return out


def step_wood():
    tt = t_axis(0.25)
    knock = lowpass(rng.standard_normal(len(tt)), 900) * np.exp(-tt * 25) + np.sin(2 * np.pi * 120 * tt) * np.exp(-tt * 18) * 0.8
    return norm(knock)


def heartbeat(times):
    out = np.zeros(N)
    for at in times:
        for dt, g in [(0, 1.0), (0.24, 0.65)]:
            place(out, lowpass(sfx.knock(1), 140) * g, at + dt)
    return out


def panting(start, end, rate=2.6):
    out = np.zeros(N)
    at = start
    while at < end:
        tt = t_axis(0.22)
        b = bandpass(rng.standard_normal(len(tt)), 500, 2800) * np.sin(np.pi * tt / 0.22) ** 2
        place(out, b * 0.6, at)
        at += 1 / rate
    return out


def shimmer(d=2.5):
    """A soft, glassy shimmer as she appears."""
    t = t_axis(d)
    x = sum(np.sin(2 * np.pi * f * t + i) * a for i, (f, a) in enumerate([(1320, 1.0), (1760, 0.6), (2217, 0.4), (2637, 0.3)]))
    trem = 0.6 + 0.4 * np.sin(2 * np.pi * 5.5 * t)
    return fade(norm(x * trem * np.sin(np.pi * t / d) ** 2), 0.2, 0.4)


def creak(d=1.0):
    return lowpass(sfx.creak(d), 2600)


# --- beds ---------------------------------------------------------------------------------
beds = np.zeros(N)
amb_end = CUT
grove = env([(0, 0), (0.4, 1), (L(17) - 0.3, 1), (L(17), 0.75), (amb_end - 0.02, 0.75), (amb_end, 0), (dur, 0)], N)
beds += wind(dur) * grove * env([(0, 1.0), (8, 1.0), (10, 0.55), (dur, 0.55)], N) * db(-21)
beds += leaves(dur, 1.0) * grove * env([(0, 1.0), (8, 1.0), (10, 0.5), (L(28) - 0.2, 0.5), (L(28), 1.2), (CUT, 1.2), (dur, 1.2)], N) * db(-27)
insects = env([(0, 0), (6, 0), (20, 0.4), (21, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)], N)
beds += crickets(dur) * insects * db(-33)
beds += frogs(dur) * insects * db(-36)
beds += lowpass(sfx.brown(dur), 110) * env([(0, 0), (1, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)], N) * db(-27)

# music: a low khaen drone from 8 s, a sparse ranat line, ching and klong; it stops dead when grandmother speaks
music = np.zeros(N)
a, b = 8.0, GRAN_SPEAKS
drone = tm.khaen([tm.deg(0, 82.5), tm.deg(1, 82.5), tm.deg(4, 82.5)], b - a + 0.5, breath=5.0)
place(music, drone * np.interp(np.arange(len(drone)) / SR, [0, 2.5, b - a - 0.05, b - a, b - a + 0.5], [0, 1, 1, 0, 0]), a, -2)
tm.melody(music, 9.0, 20.0, [5, None, 4, None, 2, None, None, 1, None, 0, None, None], 0.95, tm.ranat, 165, 0.6, detune_double=True)
tm.melody(music, 21.0, 34.0, [7, None, None, 5, None, 4, None, None, 2, None, None, None], 1.05, tm.khim, 330, 0.35)
for tt in (8.0, 13.6, 19.2, 24.8, 30.4):
    place(music, tm.ching(True), tt, -6)
place(music, tm.klong(), 11.04 - 0.05, -2)  # "She's called Nang Tani."
place(music, tm.ching(True), 11.04 - 0.03, -2)
tm.melody(music, 35.0, b - 0.5, [5, None, None, 4, None, None, 2, None, None, 1, None, None, 0, None, None, -1, None, None], 0.8, tm.ranat, 110, 0.5)
music[int(b * SR):] = 0
beds += norm(music) * db(-22)
beds *= duck

# --- effects ---------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, sfx.hit(3.4, 55, 28), 0.05, -8)  # the opening
place(fx, shimmer(2.8), word(5, "appears") - 0.5, -24)
# his footsteps on the path while he walks home, stopping when he sees her
walk_a, walk_b = L(6) - 0.12, word(6, "saw") + 0.25
fx += steps(list(np.arange(walk_a + 0.2, walk_b, 0.71))) * db(-22)
fx += steps([L(11) + 0.15, L(11) + 0.7]) * db(-22)  # one hesitant step closer
# heartbeat, slowly faster: 35 s .. until grandmother speaks
beats, at = [], 35.0
while at < GRAN_SPEAKS - 0.3:
    beats.append(at)
    at += 1.05 - 0.45 * (at - 35.0) / (GRAN_SPEAKS - 35.0)
fx += heartbeat(beats) * env([(0, 0), (35, 0.5), (GRAN_SPEAKS - 1, 1.0), (GRAN_SPEAKS, 0), (dur, 0)], N) * db(-15)
place(fx, sfx.hit(2.6, 64, 34), word(13, "feet") - 0.06, -11)  # her feet weren't touching the ground
# he runs: fast footsteps and panting, up the wooden steps at home
run_a = L(16) - 0.12
fx += steps(list(np.arange(run_a + 0.3, L(17) + 2.0, 0.27))) * db(-18)
fx += panting(run_a + 0.4, L(18) + 0.5) * db(-24)
home = L(17) - 0.12
for k in range(4):
    place(fx, step_wood(), home + 2.25 + k * 0.25, -20)
place(fx, creak(0.9), home + 2.9, -24)  # the porch boards
place(fx, sfx.hit(2.8, 60, 30), L(24) - 0.08, -12)  # "Is she standing behind you?"
place(fx, sfx.riser(CUT - L(27)), L(27), -22)  # into the leaves overhead
place(fx, leaves(1.6, 3.0) * 1.0, L(28) - 0.1, -18)  # the leaves above the porch stir
# dead silence at the cut; the whisper alone after three seconds
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.03 * SR) : c0] = np.linspace(1, 0, int(0.03 * SR))
beds *= quiet
fx *= quiet
voice *= quiet  # "Look up." is not used

# --- master ------------------------------------------------------------------------------------
delay = int(0.012 * SR)
right_beds = np.concatenate([np.zeros(delay), beds[:-delay]])
stereo = np.stack([voice + beds + fx, voice + right_beds + fx], axis=1)
active = np.abs(voice) > db(-40)
stereo *= db(-14) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1)
stereo = np.tanh(stereo / ceiling) * ceiling

out = ROOT / "public" / "nangtani" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  music stops {GRAN_SPEAKS:.2f}s  cut {CUT:.2f}s  peak {20 * np.log10(np.max(np.abs(stereo))):.1f} dBFS")
