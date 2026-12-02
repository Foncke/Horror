"""The tent soundtrack: the joined dialogue (join_voices.py), the forest, and the owner's notes.

Owner's notes: start with peaceful camping sounds, then a low creepy drone; the loudest sound when Mike's eyes are
revealed; 2 seconds of complete silence before the final whisper. Voices are kept as delivered; only the story's
treatments are applied: the voice outside comes through the tent wall (muffled, a little forest air; the first two
lines from further off, the rest right against the fabric), and Jack's last plea plays back from his phone.

Usage: python projects/tent/mix.py   ->  public/tent/soundtrack.wav
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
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

# --- timing, matching src/videos/tent/cues.ts ---------------------------------------------------
NARR = T["narration"]
N_ = lambda k: NARR[k]["start"]  # noqa: E731
NE_ = lambda k: NARR[k]["end"]  # noqa: E731


def nword(k, p):
    return [w for w in WORDS if w["line"] == 100 + k and w["text"].lower().strip('"“”.,!?…—:').startswith(p)][0]


WATCH = NE_(2) + 0.5
NIGHT = NE_(2) + 2.4
TAPS = [NE_(3) + 0.5, NE_(3) + 1.1, NE_(3) + 1.7]  # three real knocks ("...I heard three knocks.")
REC = LE(1) + 0.3
SHADOW = L(3) + 0.1
TURN = nword(7, "slowly")["start"]
GRAB = nword(8, "grabbed")["start"]
PRESS = L(5) - 0.6
FLASH = nword(9, "turned")["start"]
REVEAL = NE_(9) + 0.15
OUT = nword(11, "out")["end"] + 0.05
SCREAM = OUT + 0.3
MORNING = N_(12) - 0.4
SILENCE = NE_(13) + 0.1
LAST = 8  # the last whisper
CUT = LE(LAST) + 0.12
END = LE(LAST) + 3.6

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


def line_range(i, pre=0.1, post=0.35):
    ln = LINES[i] if i < 100 else NARR[i - 100]
    return [int((ln["start"] - pre) * SR), int((ln["end"] + post) * SR)]


def rms(x):
    return np.sqrt(np.mean(x ** 2)) + 1e-9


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


def reverb(x, secs=1.2, bright=3000, seed=3):
    r = np.random.default_rng(seed)
    t = t_axis(secs)
    ir = lowpass(r.standard_normal(len(t)), bright) * np.exp(-t * 6.9 / secs)
    ir[0] = 0
    return fftconvolve(x, ir / rms(ir) * 0.02)[: len(x)]


def through_wall(far):
    """The voice outside: the fabric takes the top off; from further off, more of the forest's air."""
    def fn(seg):
        s = lowpass(highpass(seg, 120), 4600 if far else 5600, order=2)
        wet = reverb(s, 0.8 if far else 0.45, 3200)
        s = s * 0.95 + wet * (0.16 if far else 0.08)
        return s * rms(seg) / rms(s) * db(0.5)
    return fn


def phone(seg):
    """Jack's recording playing back on the phone's speaker."""
    s = bandpass(seg, 380, 3600)
    s = np.tanh(s * 2.0) / 2.0
    return s * rms(seg) / rms(s) * db(-2)


# even the lines out: the takes swing ~10 dB from line to line, which buried the whispers under the beds.
# Each line is brought to one level (whispers 2.5 dB under); timing and delivery are untouched.
WHISPER = {1, 8}  # Jack's whisper to Mike, and the last whisper (the voice outside must be heard)
for i in list(range(len(LINES))) + [100 + k for k in range(len(NARR))]:
    a, b = line_range(i, 0.08, 0.3)
    seg = voice[a:b]
    loud = seg[np.abs(seg) > db(-38)]
    if len(loud) < 100:
        continue
    g = np.clip(db(-20 - (2.5 if i in WHISPER else 0) + (1.0 if i >= 100 else 0)) / rms(loud), db(-8), db(9))  # the narrator a touch forward
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    voice[a:b] = seg * (1 + (g - 1) * r)

voice = treat(voice, [line_range(2)], through_wall(True))
voice = treat(voice, [line_range(3), line_range(5)], through_wall(False))
voice = treat(voice, [line_range(7, 0.1, 0.25)], phone)

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.45 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- the forest ----------------------------------------------------------------------------------
def crickets(d, seed=5):
    """Crickets far off in the grass: narrow bands of noise chirping in pulse trains, each insect out of step."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    out = np.zeros(len(t))
    for k in range(9):
        f = 3900 + r.random() * 1500
        rate = 1.1 + r.random() * 1.4
        ph = r.random()
        chirp = np.clip((np.sin(2 * np.pi * (rate * t + ph)) - 0.5) * 3, 0, 1)
        pulses = 0.5 + 0.5 * np.sin(2 * np.pi * (28 + r.random() * 12) * t + k)
        band = bandpass(r.standard_normal(len(t)), f * 0.97, f * 1.03, order=2)
        out += band * lowpass(chirp * pulses, 120) * (0.3 + r.random() * 0.7) * (0.4 if k > 5 else 1)
    return norm(lowpass(out, 6500) + reverb(out, 0.8, 5000) * 0.6)


def birds(start, end, rate, seed):
    """Song birds at dusk (and a few at dawn): short chirps and trills from different directions."""
    r = np.random.default_rng(seed)
    out = np.zeros(N)
    at = start
    while at < end:
        kind = r.integers(3)
        f0 = 2400 + r.random() * 2200
        notes = r.integers(2, 6)
        g = -6 - r.random() * 12
        for k in range(notes):
            dd = 0.05 + r.random() * 0.07
            t = t_axis(dd)
            sweep = f0 * (1 + (0.35 if kind == 0 else -0.25 if kind == 1 else 0.15 * np.sin(2 * np.pi * 30 * t)) * t / dd)
            ch = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.sin(np.pi * t / dd) ** 2
            place(out, ch, at + k * (dd + 0.03 + r.random() * 0.05), g)
        at += (0.8 + r.random() * 2.2) / rate
    return out


def crickets(d, seed=5):
    """A field of crickets: 4–5 kHz chirps in pulse trains, several insects out of step."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    out = np.zeros(len(t))
    for k in range(6):
        f = 4200 + r.random() * 900
        rate = 1.6 + r.random() * 1.2
        ph = r.random()
        burst = (np.sin(2 * np.pi * (rate * t + ph)) > 0.55).astype(float)
        pulses = (np.sin(2 * np.pi * 34 * t + k) > 0).astype(float)
        out += np.sin(2 * np.pi * f * t) * lowpass(burst * pulses, 400) * (0.4 + r.random() * 0.6)
    return norm(out)


def fire(d, seed=9):
    """A campfire: a low roar and pops and crackles."""
    r = np.random.default_rng(seed)
    n = int(d * SR)
    roar = lowpass(r.standard_normal(n), 260) * (1 + 0.3 * np.sin(2 * np.pi * 0.4 * t_axis(d)))
    clicks = np.zeros(n)
    for at in np.cumsum(r.exponential(0.09, int(d / 0.09 * 1.2))):
        i = int(at * SR)
        if i >= n - 200:
            break
        m = min(int(SR * (0.002 + r.random() * 0.01)), n - i)
        clicks[i:i + m] += r.standard_normal(m) * np.exp(-np.arange(m) / (m / 4)) * (0.2 + r.random() ** 3 * 2)
    return norm(norm(roar) * 0.6 + norm(highpass(clicks, 900)) * 0.9)


def wind(d, seed=11):
    r = np.random.default_rng(seed)
    t = t_axis(d)
    x = bandpass(r.standard_normal(len(t)), 150, 1200)
    gust = 0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t) * np.sin(2 * np.pi * 0.023 * t + 1)
    return norm(x * (0.4 + 0.6 * gust))


def owl():
    t = t_axis(1.6)
    out = np.zeros(len(t))
    for at, dd in [(0.0, 0.35), (0.55, 0.22), (0.85, 0.5)]:
        tt = t_axis(dd)
        h = np.sin(2 * np.pi * np.cumsum(390 - 30 * tt / dd) / SR) * np.sin(np.pi * tt / dd) ** 1.5
        place(out, h, at)
    return norm(lowpass(out, 1200))


def tap():
    """A knuckle on taut nylon: a soft, papery thump."""
    t = t_axis(0.3)
    body = np.sin(2 * np.pi * 110 * t) * np.exp(-t * 28)
    skin = bandpass(rng.standard_normal(len(t)), 300, 2600) * np.exp(-t * 60)
    return norm(body * 0.8 + skin * 0.7)


def fabric_strain(d):
    """The tent wall pushed in: nylon stretching and creaking under a hand."""
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 600, 4000) * (0.5 + 0.5 * np.sin(2 * np.pi * 3.1 * t) ** 2)
    cr = sfx.creak(d) if d > 0.3 else 0
    return fade(norm(x * 0.6 + norm(cr) * 0.5 if d > 0.3 else x), 0.2, 0.3)


def click():
    t = t_axis(0.05)
    return norm(bandpass(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 300))


def scream_and_tear(d=1.2):
    """In the dark: nylon ripping and a short, choked cry (formants sweeping up), then nothing."""
    t = t_axis(d)
    tear = bandpass(rng.standard_normal(len(t)), 900, 6000) * (np.sin(2 * np.pi * 23 * t) > -0.3) * np.exp(-t * 2.2)
    f0 = 260 + 220 * (1 - np.exp(-t * 6))
    ph = np.cumsum(f0 * (1 + 0.015 * np.sin(2 * np.pi * 5.5 * t) + 0.01 * rng.standard_normal(len(t)))) / SR
    pulse = lowpass(np.maximum(0, np.sin(2 * np.pi * ph)) ** 6, 5000)  # a glottal-like pulse train, not a square wave
    breath = rng.standard_normal(len(t)) * 0.35
    src = pulse / rms(pulse) + breath
    cry = sum(bandpass(src, f * 0.9, f * 1.1, order=2) * a for f, a in [(750, 1.0), (1150, 0.8), (2500, 0.3), (3400, 0.15)])
    cry = lowpass(cry, 2600) * np.minimum(1, t / 0.06) * np.exp(-np.maximum(0, t - 0.45) * 7)  # behind the fabric, in the dark
    thump = lowpass(rng.standard_normal(len(t)), 120) * np.exp(-t * 18)
    return fade(norm(norm(tear) * 0.6 + norm(cry) * 0.7 + norm(thump) * 0.5), 0.003, 0.02)


def radio(start, end, seed=21):
    """A police radio somewhere by the car: squelch and garbled bursts."""
    r = np.random.default_rng(seed)
    out = np.zeros(N)
    at = start
    while at < end:
        dd = 0.6 + r.random() * 1.2
        t = t_axis(dd)
        talk = bandpass(r.standard_normal(len(t)), 500, 2400) * (0.3 + 0.7 * (np.sin(2 * np.pi * (3 + r.random() * 3) * t) > 0))
        burst = np.concatenate([bandpass(r.standard_normal(int(0.06 * SR)), 1500, 5000), talk, bandpass(r.standard_normal(int(0.08 * SR)), 1500, 5000)])
        place(out, fade(norm(burst), 0.005, 0.01), at, -6)
        at += dd + 2.5 + r.random() * 3
    return out


# --- beds -----------------------------------------------------------------------------------------
beds = np.zeros(N)
dusk = env([(0, 0), (0.6, 1), (NIGHT - 0.6, 1), (NIGHT - 0.05, 0), (dur, 0)])
night = env([(0, 0), (NIGHT - 0.05, 0), (NIGHT + 0.3, 1), (OUT, 1), (OUT + 0.01, 0), (dur, 0)])
morning = env([(0, 0), (MORNING - 0.01, 0), (MORNING + 0.8, 1), (SILENCE - 0.5, 1), (SILENCE, 0), (dur, 0)])
inside = env([(0, 0), (TAPS[0] - 1.6, 0), (TAPS[0] - 1.55, 1), (N_(5) - 0.25, 1), (N_(5) - 0.2, 0.0), (N_(6) - 0.25, 0), (N_(6) - 0.2, 1), (dur, 1)])  # the 'let me in' shot is outside

# dusk: birds, crickets starting, the fire, a breeze in the pines
beds += crickets(dur) * env([(0, 0.3), (WATCH, 0.6), (NIGHT, 1.0), (TAPS[0] - 0.4, 1.0), (TAPS[0] - 0.05, 0.0), (dur, 0)]) * db(-33)  # the crickets go quiet just before the taps
beds += fire(dur) * dusk * db(-24)
beds += wind(dur) * (dusk * 0.8 + night * (1 - 0.6 * inside) + morning * 0.6) * db(-34)
# a low, creeping drone from the moment something watches them; it grows through the night
pad = sfx.drone(dur, base=41)
pad_lvl = env([(0, 0), (WATCH, 0), (WATCH + 2.5, 0.35), (NIGHT, 0.45), (TAPS[0], 0.6), (L(2), 0.8), (L(3), 0.9), (TURN, 1.0), (GRAB, 1.15), (PRESS, 1.25), (FLASH, 1.3), (REVEAL - 0.02, 1.3), (REVEAL, 0), (dur, 0)])
beds += pad * pad_lvl * db(-20)
sub = np.sin(2 * np.pi * 31 * t_axis(dur)) * (1 + 0.3 * np.sin(2 * np.pi * 0.11 * t_axis(dur)))
beds += sub * env([(0, 0), (TURN, 0), (GRAB, 0.6), (PRESS, 1.0), (REVEAL - 0.02, 1.0), (REVEAL, 0), (dur, 0)]) * db(-26)
# after the eyes: only a thin, high tone under his line until the light dies
beds += sfx.drone(dur, base=82) * env([(0, 0), (REVEAL + 1.2, 0), (L(6), 0.7), (OUT, 0.9), (OUT + 0.01, 0), (dur, 0)]) * db(-26)
# the morning: grey, a few birds, the police car's radio
beds += radio(MORNING + 1.6, SILENCE - 1.0) * morning * db(-30)
beds += sfx.drone(dur, base=38) * env([(0, 0), (MORNING, 0), (MORNING + 1.5, 0.5), (L(7), 0.8), (SILENCE - 0.3, 0.8), (SILENCE, 0), (dur, 0)]) * db(-24)
beds *= duck

# --- effects -----------------------------------------------------------------------------------------
fx = np.zeros(N)
for k in TAPS:
    place(fx, norm(tap() + 0.6 * sfx.knock(0)[: len(tap())]), k, -7)  # three knocks on the wall above his head
place(fx, click(), REC, -26)  # he starts recording
place(fx, fabric_strain(2.8), SHADOW + 1.9, -36)  # something brushing along the outside of the tent (after his line)
place(fx, fabric_strain(3.2), PRESS - 0.1, -24)  # the hand pushing into the wall
place(fx, fabric_strain(1.0), GRAB, -30)  # Mike's hand on his sleeve
place(fx, sfx.hit(2.4, 60, 32), L(5) - 0.1, -16)  # "Jack... I'm outside."
place(fx, click(), FLASH, -18)  # the flashlight
hit = sfx.hit(3.8, 72, 26)
hit *= env([(0, 1), (N_(10) - REVEAL - 0.5, 1), (N_(10) - REVEAL - 0.05, db(-16)), (3.8, db(-22))], len(hit))  # it dies down before he speaks
place(fx, hit, REVEAL, -4)  # the eyes: the loudest sound of the film
place(fx, sfx.riser(1.0), REVEAL - 1.0, -20)
place(fx, sfx.flicker_buzz(0.75), OUT - 0.75, -24)  # the flashlight stutters...
place(fx, scream_and_tear(1.2), SCREAM, -9)  # "A scream."
place(fx, sfx.hit(2.2, 50, 30), OUT + 0.02, -12)

# complete silence from SILENCE until the last whisper, and nothing after the cut
quiet = env([(0, 1), (SILENCE - 0.45, 1), (SILENCE - 0.05, 0), (dur, 0)])
beds *= quiet
fx *= quiet
c0 = int(CUT * SR)
cutenv = np.ones(N)
cutenv[c0:] = 0
cutenv[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
voice *= cutenv
# the dialogue track too: no room tone or breath between the recording and the whisper
gate = env([(0, 1), (SILENCE - 0.03, 1), (SILENCE, 0), (L(LAST) - 0.15, 0), (L(LAST) - 0.12, 1), (dur, 1)])
voice *= gate

# --- master --------------------------------------------------------------------------------------------
delay = int(0.012 * SR)
right_beds = np.concatenate([np.zeros(delay), beds[:-delay]])
stereo = np.stack([voice + beds + fx, voice + right_beds + fx], axis=1)
active = np.abs(voice) > db(-40)
stereo *= db(-15) / np.sqrt(np.mean(stereo[active] ** 2))
ceiling = db(-1.2)
from scipy.ndimage import maximum_filter1d, minimum_filter1d  # noqa: E402

look = int(0.005 * SR)
peak = maximum_filter1d(np.abs(stereo).max(1), size=2 * look + 1)
gain = np.minimum(1.0, ceiling / (peak + 1e-12))
gain = minimum_filter1d(gain, size=2 * look + 1)
k = np.hanning(2 * look + 1)
gain = np.convolve(gain, k / k.sum(), "same")  # smooth, no clicks
stereo = stereo * gain[:, None]
stereo = np.clip(stereo, -ceiling, ceiling)
print(f"limiter: max reduction {20 * np.log10(gain.min()):.1f} dB")

# report: the silence before the whisper must be digital zero for at least 2 s
s0, s1 = int(SILENCE * SR), int((L(LAST) - 0.12) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the silence before the whisper is not silent"
peak_at = np.argmax(np.abs(stereo[:, 0])) / SR

out = ROOT / "public" / "tent" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  silence {SILENCE:.2f}-{L(LAST) - 0.12:.2f}s ({L(LAST) - 0.12 - SILENCE:.2f}s)  reveal {REVEAL:.2f}s  loudest at {peak_at:.2f}s  cut {CUT:.2f}s")
