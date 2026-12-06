"""The Pret soundtrack: Declan Sage's take (prep.py: 1.2 s lead-in, otherwise untouched) and the night around it.

Owner's direction: deep, mysterious narration (the hook whispered: the take isn't, so it is made hushed and close here);
dark ambient horror music; wind, distant screams, temple bells; a cut to black and the question on screen.
The Pret's cry is a thin, high, wavering shriek (Thai tellings say they wail and whistle in the night).

Usage: python projects/pret/mix.py   ->  public/pret/soundtrack.wav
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

rng = np.random.default_rng(15)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z]", "", w["text"].lower()).startswith(p)][0]["start"]


# --- timing, matching src/videos/pret/cues.ts -----------------------------------------------------
GHOST = W(0, "ghost")
TOWER = W(0, "tower")
MOUTH0 = W(0, "mouth")
TITLE = L(1)
SINS = [W(3, "greedy") - 0.25, W(3, "cruel") - 0.25, W(3, "those") - 0.2]
REVEAL = L(4) - 0.15
NEEDLE = W(4, "needle") - 0.3
TEMPLE = L(6) - 0.15
TORMENT = W(6, "torment") - 0.6
MOON = L(7) - 0.15
GATES = W(7, "gates")
PROCESSION = W(7, "and") - 0.2
BEGGING = W(7, "begging") - 0.3
MERIT = L(8) - 0.15
NIGHT = L(9) - 0.15
SCREAM = LE(9) + 0.05
APPROACH = L(10) - 0.15
LUNGE = W(11, "rest") - 0.25
CUT = LE(11) + 0.42
END = CUT + 4.4
FOREST_WALK = [(GHOST - 0.25, TOWER - 0.2), (TOWER - 0.2, MOUTH0 - 0.12), (TITLE - 0.15, SINS[0])]

voice, sr = sf.read(HERE / "voice.wav", dtype="float64")
assert sr == SR
N = int(END * SR)
dur = N / SR
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]
voice = voice / np.max(np.abs(voice)) * db(-3)


def env(points, n=N):
    ts, vs = zip(*points)
    return np.interp(np.arange(n) / SR, ts, vs)


def rms(x):
    return np.sqrt(np.mean(x ** 2)) + 1e-9


def line_range(i, pre=0.08, post=0.3):
    return [int(max(0, L(i) - pre) * SR), int((LE(i) + post) * SR)]


def reverb(x, secs=1.0, bright=3000, seed=3):
    r = np.random.default_rng(seed)
    t = t_axis(secs)
    ir = lowpass(r.standard_normal(len(t)), bright) * np.exp(-t * 6.9 / secs)
    ir[0] = 0
    return fftconvolve(x, ir / rms(ir) * 0.02)[: len(x)]


# level every line (the take is even, this only evens out the odd loud or soft one); the hook a little hushed
for i in range(len(LINES)):
    a, b = line_range(i)
    seg = voice[a:b]
    loud = seg[np.abs(seg) > db(-38)]
    if len(loud) < 100:
        continue
    g = np.clip(db(-19 - (2.5 if i == 0 else 0)) / rms(loud), db(-6), db(6))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    voice[a:b] = seg * (1 + (g - 1) * r)
# the hook: close and breathy (a touch of air, less body), as if whispered right at your ear
a, b = line_range(0, 0.05, 0.4)
seg = voice[a:b]
hushed = highpass(seg, 140) + 0.35 * highpass(seg, 3500)
hushed *= rms(seg) / rms(hushed)
f = int(0.05 * SR)
r = np.ones(b - a)
r[:f] = np.linspace(0, 1, f)
r[-f:] = np.linspace(1, 0, f)
voice[a:b] = seg * (1 - r) + hushed * r

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.5 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds ---------------------------------------------------------------------------------------------------
def wind(d):
    """Night wind in the canopy: slow gusts, leaves hissing, a low moan in the trunks."""
    t = t_axis(d)
    gust = 0.35 + 0.65 * lowpass(rng.standard_normal(len(t)), 0.15) ** 2 * 40
    gust = np.clip(gust / np.percentile(gust, 95), 0, 1.2)
    leaves = bandpass(rng.standard_normal(len(t)), 900, 5000) * gust
    moan = bandpass(rng.standard_normal(len(t)), 120, 420) * (0.4 + 0.6 * gust)
    return norm(norm(leaves) * 0.55 + norm(moan) * 0.5)


def insects(d):
    """Night insects far off: a dense, pulsing shimmer (filtered noise, never a pure tone)."""
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 4200, 6200) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t) ** 2)
    return norm(x * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t)))


def dark_pad(d, base=55):
    """The score: low detuned saws through a slow filter, a minor second rubbing against it, breathing in and out."""
    t = t_axis(d)
    x = np.zeros(len(t))
    for f, a in [(base, 1), (base * 1.006, 0.8), (base * 1.5, 0.35), (base * 2 * 1.059, 0.18), (base * 0.5, 0.7)]:
        x += a * sawtooth(2 * np.pi * f * t + rng.uniform(0, 6))
    # a slow filter sweep: blend a darker and a brighter copy (no per-block filtering, so no clicks)
    u = 0.5 + 0.5 * np.sin(2 * np.pi * 0.03 * t)
    y = lowpass(x, 220) * (1 - u) + lowpass(x, 400) * u
    return norm(y)


def choir(d, seed=4):
    """A distant moaning choir: noise through vowel formants, sliding slowly ('ooh' to 'aah')."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    src = sum(sawtooth(2 * np.pi * f * t + r.uniform(0, 6)) for f in (110, 110.6, 164.8, 220.3))
    src = src + 0.3 * r.standard_normal(len(t))
    u = 0.5 + 0.5 * np.sin(2 * np.pi * 0.05 * t)
    a = bandpass(src, 300, 800) * (1 - u) + bandpass(src, 650, 1300) * u
    b = bandpass(src, 2200, 3000) * 0.3
    return norm(lowpass(a + b, 3000))


def bell(f0=640.0, d=5.0, strike=1.0):
    """A temple bell: inharmonic partials with long, beating decays and a metallic strike."""
    t = t_axis(d)
    x = np.zeros(len(t))
    for ratio, a, tau in [(0.5, 0.5, 2.6), (1.0, 1.0, 2.0), (1.19, 0.6, 1.6), (1.56, 0.45, 1.2), (2.0, 0.35, 0.9), (2.51, 0.25, 0.6), (3.18, 0.15, 0.4)]:
        f = f0 * ratio
        x += a * np.sin(2 * np.pi * f * t) * (1 + 0.15 * np.sin(2 * np.pi * 1.3 * ratio * t)) * np.exp(-t / tau)
    hitn = bandpass(rng.standard_normal(len(t)), 2000, 8000) * np.exp(-t * 60) * 0.4 * strike
    return fade(norm(x + hitn), 0.001, 0.4)


def wind_bells(start, end, rate=1.4):
    """The little bells under the eaves, stirred by the wind."""
    out = np.zeros(N)
    at = start
    while at < end:
        place(out, bell(2400 + rng.random() * 900, 1.6, 0.4), at, -6 - rng.random() * 8)
        at += rng.exponential(1 / rate)
    return out


def gong(d=7.0):
    """The big temple gong, struck once: a low hum blooming then fading."""
    t = t_axis(d)
    x = sum(a * np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.4 * t)) * np.exp(-t / tau) for f, a, tau in [(92, 1, 3.5), (138, 0.6, 2.8), (186, 0.5, 2.2), (247, 0.3, 1.6), (311, 0.2, 1.2)])
    bloom = 1 - np.exp(-t * 6)
    return fade(norm(x * bloom + bandpass(rng.standard_normal(len(t)), 300, 2000) * np.exp(-t * 20) * 0.3), 0.002, 0.6)


def shriek(d=2.2, f0=1300.0, seed=1):
    """The Pret's cry: a thin, high, wavering shriek -- a whistle through a mouth too small, breath tearing round it."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    glide = f0 * (1 + 0.35 * np.sin(np.pi * t / d) - 0.15 * (t / d) ** 2)
    wob = 1 + 0.03 * np.sin(2 * np.pi * (5.5 + r.random()) * t) + 0.015 * lowpass(r.standard_normal(len(t)), 30) * 20
    ph = 2 * np.pi * np.cumsum(glide * wob) / SR
    tone = np.sin(ph) + 0.35 * np.sin(2 * ph + 0.4) + 0.15 * np.sin(3.01 * ph)
    breath = bandpass(r.standard_normal(len(t)), 1800, 7000) * 0.5
    rasp = sawtooth(ph * 0.5) * 0.12
    e = np.minimum(1, t / 0.12) * np.exp(-np.maximum(0, t - d * 0.55) * 3.5)
    return fade(norm((tone + breath + rasp) * e), 0.01, 0.2)


def distant(x, amount=0.8, seed=6):
    """Far off through the trees: dark, quiet, a long forest echo."""
    y = lowpass(x, 3200)
    y = np.concatenate([y, np.zeros(int(2.5 * SR))])
    return norm(y * 0.6 + reverb(y, 2.5, 2500, seed) * amount * 3)


def footfall(seed=0):
    """A huge bare foot coming down on soft earth: a low thud, leaf litter crushed."""
    r = np.random.default_rng(seed)
    t = t_axis(1.2)
    thud = np.sin(2 * np.pi * (38 + 30 * np.exp(-t * 12)) * t) * np.exp(-t * 6)
    crush = bandpass(r.standard_normal(len(t)), 300, 2500) * np.exp(-t * 14) * 0.4
    return fade(norm(thud + crush), 0.002, 0.2)


def creak_gate(d=2.4):
    """The gates of hell: a vast, grinding creak of stone and iron."""
    t = t_axis(d)
    pitch = 55 + 25 * np.sin(np.pi * t / d) + 6 * lowpass(rng.standard_normal(len(t)), 5) * 30
    ph = 2 * np.pi * np.cumsum(pitch) / SR
    x = bandpass(sawtooth(ph), 80, 900) + 0.4 * bandpass(rng.standard_normal(len(t)), 100, 600)
    return fade(norm(x * np.sin(np.pi * t / d) ** 0.5), 0.1, 0.4)


def glitch(d=0.12, seed=0):
    r = np.random.default_rng(seed)
    t = t_axis(d)
    x = r.standard_normal(len(t)) * (np.sin(2 * np.pi * 60 * t) > 0) + sawtooth(2 * np.pi * 180 * t) * 0.5
    return fade(norm(bandpass(x, 200, 6000)), 0.002, 0.02)


def heartbeat(start, end, bpm0=58, bpm1=90):
    out = np.zeros(N)
    at = start
    while at < end:
        u = (at - start) / max(1e-6, end - start)
        for k, g in [(0.0, 1.0), (0.24, 0.7)]:
            t = t_axis(0.25)
            place(out, np.sin(2 * np.pi * 50 * t) * np.exp(-t * 18) * g, at + k)
        at += 60 / (bpm0 + (bpm1 - bpm0) * u)
    return lowpass(out, 150)


# --- beds -------------------------------------------------------------------------------------------------------
beds = np.zeros(N)
forest = env([(0, 0), (0.8, 1), (SINS[0] - 0.05, 1), (SINS[0], 0.15), (REVEAL, 1), (TEMPLE, 0.6), (MOON, 0.6), (GATES - 0.35, 0.2), (BEGGING, 0.6), (NIGHT, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)])
beds += wind(dur) * forest * db(-30)
beds += insects(dur) * env([(0, 0), (1, 1), (SINS[0], 0), (REVEAL, 0.6), (GATES - 0.35, 0), (MERIT, 0.6), (NIGHT, 1), (APPROACH + 2, 0.2), (dur, 0)]) * db(-44)
score = env([(0, 0.3), (GHOST - 0.3, 0.6), (TOWER, 0.9), (TITLE, 1.0), (SINS[0], 1.0), (REVEAL, 0.8), (NEEDLE, 1.0), (TEMPLE, 0.7), (MOON, 0.8), (GATES, 1.1), (BEGGING, 0.9), (MERIT, 0.6), (NIGHT, 0.5), (SCREAM, 0.3), (APPROACH, 0.8), (LUNGE, 1.2), (CUT - 0.02, 1.2), (CUT, 0), (dur, 0)])
beds += dark_pad(dur, 55) * score * db(-25)
beds += sfx.drone(dur, base=36) * score * db(-27)
beds += choir(dur) * env([(0, 0), (REVEAL, 0), (REVEAL + 1.5, 0.5), (TEMPLE, 0.3), (GATES, 0.9), (BEGGING + 1, 0.9), (MERIT, 0.2), (NIGHT, 0), (APPROACH, 0.4), (LUNGE, 0.9), (CUT - 0.02, 0.9), (CUT, 0), (dur, 0)]) * db(-33)
beds += heartbeat(APPROACH, LUNGE + 0.3) * env([(0, 0), (APPROACH, 0), (APPROACH + 1.5, 0.8), (LUNGE, 1.0), (CUT - 0.02, 1.0), (CUT, 0), (dur, 0)]) * db(-26)
beds += wind_bells(TEMPLE, MOON) * db(-30)
beds += wind_bells(BEGGING, NIGHT, 0.9) * db(-32)
# the hell sequence: a rumble beneath, red and heavy
rumble = lowpass(rng.standard_normal(N), 70)
beds += norm(rumble) * env([(0, 0), (GATES - 0.4, 0), (GATES + 0.5, 1), (BEGGING - 0.1, 1), (BEGGING + 0.4, 0), (dur, 0)]) * db(-20)
beds *= duck

# --- effects -----------------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, distant(shriek(2.6, 1250, 2), 0.9), GHOST - 0.05, -27)  # far off as it rises behind the trees
place(fx, sfx.hit(3.0, 60, 30), TOWER - 0.2, -13)
# its footfalls while it walks (one every ~1.3 s at its slow stride)
for a, b in FOREST_WALK:
    at = a + 0.3
    k = 0
    while at < b:
        place(fx, footfall(k), at, -15 - (3 if a < TOWER else 0))
        at += np.pi / 2.4
        k += 1
place(fx, sfx.hit(2.2, 70, 34), MOUTH0 - 0.12, -12)  # the tiny mouth
place(fx, gong(8.0), TITLE - 0.1, -12)  # PRET
for k, a in enumerate(SINS):
    place(fx, glitch(0.1, k), a, -22)
    place(fx, sfx.hit(1.6, 80, 40), a, -16)
place(fx, sfx.hit(3.4, 58, 28), REVEAL, -10)
place(fx, glitch(0.12, 7), REVEAL, -22)
place(fx, sfx.riser(NEEDLE - (REVEAL + 3)), REVEAL + 3, -24)
place(fx, glitch(0.12, 8), NEEDLE, -20)
place(fx, sfx.hit(2.4, 66, 30), NEEDLE, -12)
# hunger: wet tearing of the banana stem, a straining wheeze through the tiny mouth
t = t_axis(0.9)
place(fx, fade(norm(bandpass(rng.standard_normal(len(t)), 300, 3000) * (np.sin(2 * np.pi * 9 * t) > 0) * np.exp(-t * 2)), 0.01, 0.1), L(5) + 1.3, -18)
place(fx, distant(shriek(1.4, 1700, 5), 0.3), W(5, "but") + 0.2, -28)
place(fx, bell(310, 7.0), TEMPLE + 0.1, -16)  # the temple bell
place(fx, glitch(0.12, 9), TORMENT, -22)
place(fx, distant(shriek(1.8, 1500, 7), 0.5), TORMENT + 0.1, -24)
place(fx, sfx.riser(GATES - 0.35 - MOON), MOON, -26)
place(fx, creak_gate(2.6), GATES - 0.2, -12)
place(fx, sfx.hit(3.6, 50, 26), GATES - 0.35, -8)
place(fx, glitch(0.14, 11), GATES - 0.35, -20)
for k in range(6):  # the procession: many slow footfalls, far and near
    place(fx, footfall(20 + k), PROCESSION + 0.2 + k * 0.33, -18 - (k % 3) * 3)
place(fx, distant(shriek(2.0, 1100, 9), 0.7), BEGGING + 0.3, -26)
place(fx, bell(420, 6.0, 0.6), MERIT + 0.2, -22)
place(fx, bell(420, 6.0, 0.6), W(8, "dedicate") + 0.1, -26)
# "...in the middle of the night." -- the scream, high and far off through the forest
place(fx, distant(shriek(2.4, 1400, 12), 0.8), SCREAM, -16)
place(fx, glitch(0.12, 13), SCREAM + 0.1, -26)
place(fx, sfx.riser(LUNGE - APPROACH), APPROACH, -20)
# the end: its head comes down at us, the shriek right in our ear, a hit -- then nothing
place(fx, shriek(1.2, 1500, 21), LUNGE + 0.1, -9)
place(fx, sfx.hit(3.0, 64, 28), LUNGE + 0.35, -4)
place(fx, glitch(0.1, 14), LUNGE, -18)

# hard cut to black: silence, then one deep boom as the question appears
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
beds *= quiet
fx *= quiet
voice *= quiet
place(fx, sfx.hit(3.5, 46, 26), CUT + 0.5, -14)

# --- master ----------------------------------------------------------------------------------------------------------
delay = int(0.014 * SR)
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

s0, s1 = int((CUT + 0.05) * SR), int((CUT + 0.48) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the cut to black is not silent"
out = ROOT / "public" / "pret" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  cut {CUT:.2f}s  scream {SCREAM:.2f}s")
