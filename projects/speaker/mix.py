"""The smart-speaker soundtrack: Norbert (narrator and the double) and Zira (the speaker), and the flat at 3 AM.

Owner's tip: the speaker's voice stays completely normal and emotionless (only made to sound like it comes out of a
small speaker in the room). The double's hallway whisper is hushed and far down the hall; the last line is the speaker
and the double together, close. Narration otherwise untouched (only levelled).

Usage: python projects/speaker/mix.py   ->  public/speaker/soundtrack.wav
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import fftconvolve, sawtooth

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import sfx  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, t_axis  # noqa: E402

rng = np.random.default_rng(17)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9]", "", w["text"].lower()).startswith(p)][0]["start"]


# --- timing, matching src/videos/speaker/cues.ts -----------------------------------------------------
WAKE = W(0, "talking") - 0.25
NIGHT2 = L(12)
GRAB = W(18, "grabbed")
UNPLUG = W(18, "unplugged")
DARK = W(19, "disappeared")
DROP = W(22, "dropped")
HALL = L(23) - 0.15
WHISPER = L(25)
OUTSIDE = L(26) - 0.15
CALL = L(27) - 0.15
APP = L(28) - 0.15
FOOT = L(29) - 0.15
LATER = L(30) - 0.15
ENTERED = W(31, "entered")
CONNECT = L(36) - 0.15
NOTIF = L(38) - 0.2
LIVE = L(39) - 0.15
TURN = L(40)
CUT = LE(40) + 0.7
END = CUT + 3.8
SPEAKER_LINES = [i for i, l in enumerate(LINES) if l["voice"] in ("speaker", "both")]
MORNING = (L(7) - 0.15, L(12) - 0.15)

narr, sr = sf.read(HERE / "voice_narrator.wav", dtype="float64")
spk, _ = sf.read(HERE / "voice_speaker.wav", dtype="float64")
assert sr == SR
N = int(END * SR)
dur = N / SR
narr = np.pad(narr, (0, max(0, N - len(narr))))[:N]
spk = np.pad(spk, (0, max(0, N - len(spk))))[:N]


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


def level(x, i, target):
    a, b = int(max(0, L(i) - 0.08) * SR), int((LE(i) + 0.3) * SR)
    seg = x[a:b]
    loud = seg[np.abs(seg) > db(-38)]
    if len(loud) < 100:
        return
    g = np.clip(db(target) / rms(loud), db(-8), db(8))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    x[a:b] = seg * (1 + (g - 1) * r)


for i, l in enumerate(LINES):
    if l["voice"] in ("narrator", "double", "both"):
        level(narr, i, -19 - (1 if l["voice"] == "double" else 0) - (3 if i == 40 else 0))
    if l["voice"] in ("speaker", "both"):
        level(spk, i, -20)

# the speaker: a small smart speaker on the nightstand -- a little boxy, a touch of the bedroom, otherwise untouched
box = bandpass(spk, 140, 10000, order=2)
box = box + 0.15 * bandpass(spk, 900, 2500, order=2)
box = box * rms(spk) / rms(box)
spk = box + reverb(box, 0.4, 6000, seed=5) * 0.1

# the double: the hallway whisper hushed and far down the hall; the last line close at the ear
def hushed(seg, far):
    s = highpass(seg, 160) + 0.4 * highpass(seg, 3500)
    if far:
        s = lowpass(s, 6500)
        s = s * 0.9 + reverb(s, 0.9, 4000, seed=9) * 0.3
    else:
        s = s + reverb(s, 0.35, 5000, seed=11) * 0.08
    return s * rms(seg) / rms(s)


for i, far in ((25, True), (40, False)):
    a, b = int((L(i) - 0.1) * SR), int((LE(i) + 0.6) * SR)
    narr[a:b] = hushed(narr[a:b], far)

voice = narr + spk
venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.5 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds ---------------------------------------------------------------------------------------------------
def tone(freqs, d=0.5, decay=8.0):
    """A soft device tone: bell-like partials with a quick decay (not a raw beep)."""
    t = t_axis(d)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * decay * (1 + k * 0.4)) for k, (f, a) in enumerate(freqs))
    return fade(norm(lowpass(x, 6000)), 0.004, 0.1)


def wake_tone():
    out = np.zeros(int(0.6 * SR))
    place(out, tone([(660, 1), (1320, 0.25)], 0.4, 9), 0.0)
    place(out, tone([(880, 1), (1760, 0.2)], 0.45, 9), 0.12)
    return out


def off_tone():
    out = np.zeros(int(0.7 * SR))
    place(out, tone([(880, 1), (1760, 0.2)], 0.4, 10), 0.0)
    place(out, tone([(523, 1), (1046, 0.2)], 0.5, 8), 0.15)
    return out


def chime_bt():
    out = np.zeros(int(0.8 * SR))
    for k, f in enumerate([784, 988, 1175]):
        place(out, tone([(f, 1), (f * 2.01, 0.2)], 0.4, 10), k * 0.09)
    return out


def notif_tone():
    out = np.zeros(int(0.8 * SR))
    place(out, tone([(1046, 1), (2093, 0.2)], 0.5, 9), 0.0)
    place(out, tone([(1318, 1)], 0.5, 9), 0.14)
    return out


def click(d=0.03, lo=800, hi=4000):
    t = t_axis(d)
    return norm(bandpass(rng.standard_normal(len(t)), lo, hi) * np.exp(-t * 200))


def rustle(d=0.8):
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 500, 5000) * (0.4 + 0.6 * np.abs(lowpass(rng.standard_normal(len(t)), 12)) * 6).clip(0, 1)
    return fade(norm(x * np.sin(np.pi * t / d)), 0.02, 0.1)


def thud(f=90, d=0.35):
    t = t_axis(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 22) + bandpass(rng.standard_normal(len(t)), 300, 2500) * np.exp(-t * 50) * 0.5
    return fade(norm(x), 0.001, 0.05)


def steps(start, n, gap, out, gain=-24):
    for k in range(n):
        t = t_axis(0.12)
        s = lowpass(rng.standard_normal(len(t)), 500) * np.exp(-t * 40) + np.sin(2 * np.pi * 85 * t) * np.exp(-t * 30) * 0.6
        place(out, norm(s), start + k * gap, gain - 2 * (k % 2))


def pad(d, base=49):
    t = t_axis(d)
    x = np.zeros(len(t))
    for f, a in [(base, 1), (base * 1.005, 0.8), (base * 1.19, 0.45), (base * 1.5, 0.35), (base * 2.38, 0.1)]:
        x += a * sawtooth(2 * np.pi * f * t + rng.uniform(0, 6))
    u = 0.5 + 0.5 * np.sin(2 * np.pi * 0.035 * t)
    return norm(lowpass(x, 230) * (1 - u) + lowpass(x, 420) * u)


def city(d):
    t = t_axis(d)
    x = lowpass(rng.standard_normal(len(t)), 150) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t) ** 2)
    return norm(x)


def fridge(d):
    t = t_axis(d)
    return norm(sum(a * np.sin(2 * np.pi * f * t) for f, a in [(50, 0.5), (100, 1.0), (150, 0.25)]) * (1 + 0.05 * np.sin(2 * np.pi * 0.3 * t)))


def static_hiss(d):
    return norm(highpass(rng.standard_normal(int(d * SR)), 2500))


def ffwd(d=0.9):
    """The footage skipping ahead: a fast warbling squeal of tape."""
    t = t_axis(d)
    f = 600 + 1800 * (t / d) + 200 * np.sin(2 * np.pi * 23 * t)
    x = sawtooth(2 * np.pi * np.cumsum(f) / SR) * 0.4 + rng.standard_normal(len(t)) * 0.3
    return fade(norm(bandpass(x, 400, 6000)), 0.01, 0.1)


def morning_birds(d):
    out = np.zeros(int(d * SR))
    at = 0.3
    while at < d - 0.5:
        n = int(0.06 * SR)
        tt = np.arange(n) / SR
        f = 3000 + 1500 * rng.random()
        x = bandpass(rng.standard_normal(n), f, f * 1.25) * np.sin(np.pi * tt / tt[-1])
        for k in range(2 + int(rng.random() * 3)):
            place(out, x, at + k * 0.09, -6)
        at += 0.6 + rng.random() * 1.4
    return norm(lowpass(out, 6000))


def heartbeat(start, end, bpm0=64, bpm1=100):
    out = np.zeros(N)
    at = start
    while at < end:
        u = (at - start) / max(1e-6, end - start)
        for k, g in [(0.0, 1.0), (0.24, 0.7)]:
            t = t_axis(0.25)
            place(out, np.sin(2 * np.pi * 52 * t) * np.exp(-t * 18) * g, at + k)
        at += 60 / (bpm0 + (bpm1 - bpm0) * u)
    return lowpass(out, 160)


# --- beds -----------------------------------------------------------------------------------------------------------
beds = np.zeros(N)
inside = env([(0, 0), (0.5, 1), (OUTSIDE - 0.05, 1), (OUTSIDE, 0), (FOOT, 0), (FOOT + 0.01, 0), (dur, 0)])
beds += sfx.room_tone(dur) * inside * db(-42)
beds += fridge(dur) * inside * db(-52)
beds += city(dur) * env([(0, 0), (0.5, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)]) * db(-44)
outside = env([(0, 0), (OUTSIDE - 0.05, 0), (OUTSIDE, 1), (FOOT - 0.05, 1), (FOOT, 0), (CONNECT - 0.05, 0), (CONNECT, 1), (LIVE - 0.05, 1), (LIVE, 0), (dur, 0)])
beds += sfx.rain(dur) * 0 + highpass(lowpass(rng.standard_normal(N), 900), 80) * outside * db(-40)  # night wind in the street
beds += morning_birds(dur) * env([(0, 0), (MORNING[0] + 7.9, 0), (MORNING[0] + 8.0, 1), (MORNING[1] - 0.05, 1), (MORNING[1], 0), (dur, 0)]) * db(-40)
footage = env([(0, 0), (FOOT - 0.02, 0), (FOOT, 1), (CONNECT - 0.02, 1), (CONNECT, 0), (LIVE, 0), (LIVE + 0.02, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)])
beds += static_hiss(dur) * footage * db(-46)
score = env([(0, 0.5), (WAKE, 0.8), (L(4), 0.6), (MORNING[0], 0.3), (MORNING[1], 0.6), (NIGHT2, 0.8), (GRAB, 1.0), (DARK, 1.1), (HALL, 1.0), (WHISPER, 1.2), (OUTSIDE, 0.7), (FOOT, 0.8), (ENTERED, 1.1), (CONNECT, 1.0), (TURN, 1.3), (CUT - 0.02, 1.3), (CUT, 0), (dur, 0)])
beds += pad(dur) * score * db(-29)
beds += sfx.drone(dur, base=36) * score * db(-28)
beds += heartbeat(L(14), DROP + 0.5) * env([(0, 0), (L(14), 0), (L(15), 0.8), (DARK, 1.0), (DROP + 0.4, 1.0), (DROP + 0.5, 0), (dur, 0)]) * db(-28)
beds *= duck

# --- effects ----------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
# the speaker wakes before each of its lines (the soft "listening" tone a real one makes)
place(fx, wake_tone(), WAKE, -24)
for i in SPEAKER_LINES:
    if i in (3, 21, 38, 40):
        continue
    place(fx, wake_tone(), L(i) - 0.55, -26)
place(fx, rustle(1.0), L(4) - 0.4, -28)  # he sits up
steps(L(5) + 0.1, 8, 0.4, fx, -26)  # down the hallway
place(fx, sfx.creak(1.2), L(6) - 0.1, -32)
place(fx, rustle(0.7), L(15) - 0.05, -22)  # he sits bolt upright
place(fx, rustle(0.5), GRAB - 0.1, -24)
place(fx, click(0.04, 600, 3000), UNPLUG + 0.2, -16)  # the plug pulled from the wall
place(fx, off_tone(), DARK - 0.05, -22)  # the ring goes out
place(fx, sfx.hit(2.2, 60, 30), L(21) - 0.1, -16)  # ...but the voice continued
place(fx, thud(110, 0.4), DROP + 0.38, -12)
place(fx, thud(140, 0.25), DROP + 0.62, -22)
place(fx, sfx.riser(WHISPER - HALL), HALL, -26)
place(fx, sfx.hit(3.0, 56, 28), LE(25) + 0.05, -12)  # "...we're here."
steps(OUTSIDE, 6, 0.22, fx, -20)  # he runs out
place(fx, sfx.creak(0.8), OUTSIDE + 0.2, -28)
place(fx, click(), CALL + 0.1, -30)
place(fx, click(0.02, 2000, 6000), APP + 0.9, -28)  # tap
place(fx, ffwd(0.9), LATER, -24)  # +5:00
place(fx, sfx.hit(2.6, 60, 30), ENTERED, -12)  # someone else entered
place(fx, chime_bt(), CONNECT + 0.3, -22)
place(fx, notif_tone(), NOTIF, -22)
place(fx, sfx.riser(TURN - LIVE + 0.3), LIVE, -22)
place(fx, sfx.hit(3.4, 50, 26), TURN + 0.25, -6)  # it turns to the camera: the loudest
place(fx, sfx.hit(3.0, 46, 26), CUT + 0.5, -16)  # the end card

# cut to black: nothing, then one boom as the line appears
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
beds *= quiet
voice *= quiet
fxq = fx.copy()
fxq[:c0] *= 1
fxq[c0:int((CUT + 0.49) * SR)] = 0

# --- master -------------------------------------------------------------------------------------------------------------
delay = int(0.012 * SR)
right_beds = np.concatenate([np.zeros(delay), beds[:-delay]])
stereo = np.stack([voice + beds + fxq, voice + right_beds + fxq], axis=1)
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

s0, s1 = int((CUT + 0.05) * SR), int((CUT + 0.48) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the cut to black is not silent"
out = ROOT / "public" / "speaker" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  cut {CUT:.2f}s  speaker lines {SPEAKER_LINES}")
