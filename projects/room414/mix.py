"""Room 414 (remake) soundtrack: the original voiceover, untouched except two quoted lines ("Room service." comes
through the door, "Don't let him know you're awake." is a close whisper), the street, the lobby, the corridor and the
room, a dark drone that cuts dead when the hall is empty, and the A-or-B card on black with one quiet knock.
The first version's mix is kept as mix_v1.py.

Usage: python projects/room414/mix.py   ->  public/room414/soundtrack.wav
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import fftconvolve, istft, sawtooth, stft

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import sfx  # noqa: E402
from ffmpeg_path import ffmpeg  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, t_axis  # noqa: E402

rng = np.random.default_rng(414)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p, n=0):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9']", "", w["text"].lower()).startswith(p)][n]["start"]


# --- timing, matching src/videos/room414/cues.ts --------------------------------------------------------------
S = lambda i: L(i) - 0.12  # noqa: E731
CLOCK = W(0, "3") - 0.3
CLERK, HALL, ROOM, KNOCKSHOT = S(1), S(2), S(3), S(6)
SLIDE = W(1, "slides") - 0.25
KNOCKS1 = [W(6, "knock", i) for i in range(3)]
SERVICE = L(7)
LEAN, PEEP, SMILE = S(9), W(9, "a") - 0.1, W(9, "smiling") - 0.12
MOVES = W(10, "again") + 0.1
KNOCKS2 = [W(10, "knock", i) for i in (1, 2, 3)]
OPENS = W(11, "opens") - 0.35
NEXT1, NEXT2 = W(12, "next") - 0.25, W(12, "next", 1) - 0.25
DOORS = [OPENS, NEXT1, NEXT2, NEXT2 + 0.6, NEXT2 + 1.1]
EMPTY = L(13)
BEHIND = W(14, "behind") - 0.1
WHISPER = L(15)
DARK, TWO, BACK = W(17, "dark") - 0.2, W(17, "two") - 0.1, W(17, "he") - 0.08
CHOICE = S(18)
BLACK = LE(21) + 0.35
END = BLACK + 3.4
N = int(END * SR)
dur = N / SR


def load_voice():
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.mp3"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
        v, _ = sf.read(f"{d}/v.wav", dtype="float64")
    return np.pad(v, (0, max(0, N - len(v))))[:N]


def env(points, n=N):
    ts, vs = zip(*points)
    return np.interp(np.arange(n) / SR, ts, vs)


def rms(x):
    return np.sqrt(np.mean(x ** 2)) + 1e-9


def reverb(x, secs=1.0, bright=3000, seed=3):
    r = np.random.default_rng(seed)
    t = t_axis(secs)
    ir = lowpass(r.standard_normal(len(t)), bright) * np.exp(-t * 6.9 / secs)
    ir[0] = 0
    return fftconvolve(x, ir / rms(ir) * 0.02)[: len(x)]


def whisperize(x):
    """Keep the words' spectrum, throw away the pitch: random phase turns a voice into breath."""
    f, tt, Z = stft(x, SR, nperseg=1024)
    ph = np.exp(1j * rng.uniform(0, 2 * np.pi, Z.shape))
    _, y = istft(np.abs(Z) * ph, SR, nperseg=1024)
    return np.pad(y, (0, max(0, len(x) - len(y))))[: len(x)]


def seg_replace(x, a, b, fn):
    """Replace x[a:b] by fn(x[a:b]), cross-faded over 20 ms at both ends (the rest of the take is untouched)."""
    i, j = int(a * SR), int(b * SR)
    s = x[i:j]
    y = fn(s)
    y = y * rms(s) / rms(y)
    f = int(0.02 * SR)
    r = np.ones(j - i)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    x[i:j] = s * (1 - r) + y * r


voice = load_voice()
voice = voice / np.max(np.abs(voice)) * db(-3)
# "Room service." -- from the other side of the door: the wood takes the top off, a little of the corridor behind it
seg_replace(voice, L(7) - 0.06, LE(7) + 0.25, lambda s: lowpass(s, 1700) * 0.9 + 0.3 * bandpass(s, 1700, 3000) + 0.12 * reverb(lowpass(s, 1700), 0.6, 1800, 9))
# "Don't let him know you're awake." -- a breath at your ear, from the bathroom
seg_replace(voice, L(15) - 0.08, LE(15) + 0.3, lambda s: highpass(0.6 * whisperize(s) + 0.5 * highpass(s, 220), 160))
venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.5 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds -------------------------------------------------------------------------------------------------------
def tick():
    t = t_axis(0.04)
    return norm(bandpass(rng.standard_normal(len(t)), 2000, 6000) * np.exp(-t * 180) + 0.4 * np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 120))


def pen(d):
    """A pen scratching in the ledger: short strokes of filtered noise."""
    out = np.zeros(int(d * SR))
    at = 0.1
    while at < d - 0.3:
        n = int((0.08 + rng.random() * 0.25) * SR)
        tt = np.arange(n) / SR
        stroke = bandpass(rng.standard_normal(n), 2500, 7000) * np.sin(np.pi * tt / tt[-1]) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * tt))
        place(out, stroke, at, -rng.random() * 6)
        at += n / SR + 0.05 + rng.random() * 0.25
    return norm(out)


def ding():
    t = t_axis(2.2)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in ((1318, 1, 1.6), (2637, 0.3, 3), (3950, 0.12, 5), (1046, 0.5, 1.4)))
    return norm(x)


def door_shut():
    t = t_axis(0.6)
    thud = np.sin(2 * np.pi * 70 * t * (1 - 0.3 * t)) * np.exp(-t * 18) + lowpass(rng.standard_normal(len(t)), 600) * np.exp(-t * 30)
    latch = np.zeros(len(t))
    k = int(0.05 * SR)
    tt = t[: len(t) - k]
    latch[k:] = bandpass(rng.standard_normal(len(tt)), 1500, 6000) * np.exp(-tt * 90)
    return norm(thud + 0.5 * latch)


def lock_click():
    t = t_axis(0.12)
    return norm(bandpass(rng.standard_normal(len(t)), 1200, 6000) * np.exp(-t * 80) + 0.5 * np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 90))


def heartbeat(d, bpm, start_gain=0.4, end_gain=1.0):
    out = np.zeros(int(d * SR))
    period = 60 / bpm
    k = 0
    while k * period < d - 0.4:
        g = start_gain + (end_gain - start_gain) * (k * period / d)
        for off, a in ((0, 1.0), (0.18, 0.7)):
            t = t_axis(0.18)
            beat = np.sin(2 * np.pi * 52 * t * (1 - 0.4 * t)) * np.exp(-t * 26)
            place(out, beat * a * g, k * period + off)
        k += 1
    return norm(lowpass(out, 180))


def shuffle(times, d):
    """Slippers on carpet: soft, brushed, a little dragged."""
    out = np.zeros(int(d * SR))
    for at in times:
        n = int(0.32 * SR)
        tt = np.arange(n) / SR
        x = bandpass(rng.standard_normal(n), 300, 2500) * np.sin(np.pi * tt / tt[-1]) ** 2 + 0.6 * lowpass(rng.standard_normal(n), 300) * np.exp(-tt * 20)
        place(out, x, at, -rng.random() * 5)
    return out


def neon(d):
    t = t_axis(d)
    gate = np.repeat((rng.random(int(d * 12) + 1) > 0.28).astype(float), SR // 12)[: len(t)]
    gate = np.pad(gate, (0, len(t) - len(gate)))
    return norm((sawtooth(2 * np.pi * 120 * t) * 0.5 + bandpass(rng.standard_normal(len(t)), 3000, 8000) * 0.2) * (0.3 + 0.7 * gate))


# --- beds -----------------------------------------------------------------------------------------------------------
beds = np.zeros((N, 2))


def add_bed(x, gain_db, curve=None):
    x = np.asarray(x)[:N]
    if x.ndim == 1:
        x = np.stack([x, np.concatenate([np.zeros(int(0.011 * SR)), x[:-int(0.011 * SR)]])], 1)
    c = curve if curve is not None else np.ones(N)
    beds[: len(x)] += x * (c[: len(x)] * db(gain_db))[:, None]


street = env([(0, 0), (0.3, 1), (CLOCK - 0.03, 1), (CLOCK, 0), (dur, 0)])
lobby = env([(0, 0), (CLOCK - 0.03, 0), (CLOCK, 1), (HALL - 0.03, 1), (HALL, 0), (dur, 0)])
inside = env([(0, 0), (HALL - 0.03, 0), (HALL, 1), (BLACK - 0.02, 1), (BLACK, 0), (dur, 0)])
add_bed(sfx.rain(dur), -24, street)
add_bed(lowpass(sfx.brown(dur), 120), -30, street)  # the city at night
add_bed(neon(dur), -40, street)
add_bed(sfx.rain(dur), -46, lobby + inside * 0.6)  # rain on the windows somewhere
add_bed(sfx.room_tone(dur), -40, lobby + inside)
add_bed(pen(HALL - CLERK), -36, env([(0, 0), (CLERK, 0), (CLERK + 0.1, 1), (SLIDE - 0.2, 1), (SLIDE, 0), (dur, 0)]))
# the score: a low drone that grows from the knocks, peaks as they follow him, and is cut dead when the hall is empty;
# it creeps back under the shadows and the choice, and stops at the black
swell = env([(0, 0), (HALL, 0.2), (KNOCKS1[0], 0.45), (PEEP, 0.6), (SMILE, 0.85), (OPENS, 0.9), (EMPTY - 0.05, 1.0), (EMPTY, 0), (DARK - 0.6, 0), (DARK, 0.6), (BACK, 1.0), (CHOICE, 0.55), (BLACK - 0.02, 0.6), (BLACK, 0), (dur, 0)])
add_bed(sfx.drone(dur, 49.0), -20, swell * duck)
add_bed(sfx.drone(dur, 73.5), -30, swell * duck)
hb = np.zeros(N)
place(hb, heartbeat(BLACK - WHISPER, 70, 0.45, 1.0), WHISPER - 0.3)
add_bed(hb, -18, env([(0, 0), (WHISPER - 0.3, 0), (WHISPER + 1, 1), (BLACK - 0.02, 1), (BLACK, 0), (dur, 0)]))

# --- effects ------------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, sfx.hit(3.0, 58, 28), 0.35, -14)  # the title
for k in range(int(CLOCK), int(HALL) + 1):  # the lobby clock ticks
    if CLOCK < k < HALL:
        place(fx, tick(), k, -26)
place(fx, sfx.key_slide(), SLIDE, -14)
place(fx, ding(), HALL + 0.05, -24)  # the lift opens on the fourth floor
place(fx, lowpass(sfx.footsteps([0.55 * k for k in range(9)], 6), 600), HALL + 0.4, -30)
place(fx, door_shut(), ROOM + 0.05, -20)
place(fx, lock_click(), ROOM + 0.4, -24)
for k, at in enumerate(KNOCKS1):  # three knocks on your door, right there
    place(fx, sfx.knock(k % 2), at - 0.02, -4)
place(fx, sfx.creak(0.5) * 0.5, LEAN + 0.4, -30)  # the peephole cover
place(fx, sfx.riser(SMILE - PEEP + 0.2), PEEP, -28)
place(fx, sfx.hit(2.6, 64, 30), SMILE, -12)  # the smile
place(fx, lowpass(sfx.footsteps([MOVES + 0.4 * k for k in range(5)], 3), 500), 0, -30)
for k, at in enumerate(KNOCKS2):  # his knocks across the hall, through your door
    place(fx, sfx.far(sfx.knock(k % 2), 0.6), at - 0.02, -12)
for k, at in enumerate(DOORS):  # doors opening down the hall
    place(fx, sfx.far(sfx.creak(1.3), 0.5), at, -18 - k * 1.5)
steps = sorted([OPENS + 1.3 + 0.62 * k + rng.random() * 0.2 for k in range(14)] + [NEXT1 + 1.4 + 0.6 * k for k in range(10)] + [NEXT2 + 1.4 + 0.58 * k for k in range(8)])
place(fx, lowpass(shuffle([s for s in steps if s < EMPTY - 0.2], dur), 1400), 0, -24)
# empty: nothing but the room
place(fx, sfx.hit(2.2, 52, 26), BEHIND - 0.05, -16)
place(fx, sfx.creak(1.8), WHISPER + 0.6, -32)  # the bathroom door shifts, a hair
place(fx, lowpass(sfx.footsteps([DARK - 0.9, DARK - 0.35], 1.2), 500), 0, -22)  # he comes back: two steps, then still
place(fx, sfx.hit(3.4, 50, 24), BACK, -6)  # his face in the peephole
place(fx, sfx.riser(BLACK - CHOICE), CHOICE, -30)
# the black: the A-or-B card, and one quiet knock
place(fx, sfx.far(sfx.knock(1), 0.3), BLACK + 1.1, -14)

# --- master ---------------------------------------------------------------------------------------------------------------
stereo = beds + (voice + fx)[:, None]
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
out = ROOT / "public" / "room414" / "soundtrack.wav"
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB")
