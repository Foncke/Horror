"""The fifth person: Lauren's take (prep.py: 1 s lead-in, otherwise untouched) and the sound of the photographs.

Owner's direction: a flash photograph at the start; camera shutter sounds as we zoom into the woman's face; the final
photograph held two seconds, then cut to black. Everything else: a quiet, dark bed under the voice.

Usage: python projects/photo/mix.py   ->  public/photo/soundtrack.wav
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

rng = np.random.default_rng(16)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9]", "", w["text"].lower()).startswith(p)][0]["start"]


# --- timing, matching src/videos/photo/cues.ts -----------------------------------------------------
FLASH = W(0, "together") - 0.05
FIVE = W(1, "five")
ZOOMED = W(5, "zoomed")
DRESS, HIDDEN, SHOULDER = L(6), L(7), W(8, "shoulder")
DELETED = W(10, "deleted")
NIGHT = L(11) - 0.15
RECEIVED = W(11, "received")
MSG1 = L(12) - 0.15
CLOSER, VISIBLE, SMILING = W(14, "closer"), W(15, "visible"), W(16, "smiling")
CALL = L(17) - 0.15
CALL_END = L(19) - 0.15
ARRIVED = W(19, "arrived")
P3 = L(20) - 0.1
DROPPED = W(21, "dropped")
NOTIF = W(24, "notification")
P4 = L(25) - 0.15
RAN = L(28)
T316 = W(31, "3")
CLOCK = L(32) - 0.15
MORNING = L(33) - 0.15
FINAL = L(34) - 0.15
FOUR = L(35)
PLACE = W(38, "place")
CUT = LE(38) + 2.0
END = CUT + 3.8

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


def reverb(x, secs=1.0, bright=3000, seed=3):
    r = np.random.default_rng(seed)
    t = t_axis(secs)
    ir = lowpass(r.standard_normal(len(t)), bright) * np.exp(-t * 6.9 / secs)
    ir[0] = 0
    return fftconvolve(x, ir / rms(ir) * 0.02)[: len(x)]


# level every line (the take is even; this only evens out the odd loud or soft one)
for i in range(len(LINES)):
    a, b = int(max(0, L(i) - 0.08) * SR), int((LE(i) + 0.3) * SR)
    seg = voice[a:b]
    loud = seg[np.abs(seg) > db(-38)]
    if len(loud) < 100:
        continue
    g = np.clip(db(-19) / rms(loud), db(-6), db(6))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    voice[a:b] = seg * (1 + (g - 1) * r)

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.5 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds ---------------------------------------------------------------------------------------------------
def shutter():
    """A phone's camera shutter: two quick mechanical clicks."""
    out = np.zeros(int(0.2 * SR))
    for at, f in [(0.0, 3500), (0.06, 2600)]:
        t = t_axis(0.04)
        place(out, bandpass(rng.standard_normal(len(t)), f * 0.6, f * 1.4) * np.exp(-t * 160), at)
    return norm(out)


def timer_tick():
    t = t_axis(0.05)
    return fade(norm(bandpass(rng.standard_normal(len(t)), 2500, 6000) * np.exp(-t * 90)), 0.001, 0.02)


def chime():
    """The message tone: two soft bell notes (inharmonic partials, quick decay -- not a beep)."""
    out = np.zeros(int(0.9 * SR))
    for at, f0 in [(0.0, 1320), (0.13, 1760)]:
        t = t_axis(0.7)
        x = sum(a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 7), (2.76, 0.3, 12), (5.4, 0.1, 20)])
        place(out, x, at)
    return fade(norm(out), 0.002, 0.2)


def vibrate(d=0.42):
    t = t_axis(d)
    x = np.sign(np.sin(2 * np.pi * 150 * t)) * 0.5 + np.sin(2 * np.pi * 150 * t)
    return fade(norm(lowpass(x, 900)), 0.01, 0.03)


def buzz_pair():
    out = np.zeros(int(1.0 * SR))
    place(out, vibrate(0.38), 0.0)
    place(out, vibrate(0.38), 0.52)
    return out


def swoosh(d=0.45):
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 800, 6000) * np.sin(np.pi * t / d) ** 2
    return fade(norm(x), 0.01, 0.05)


def ringback(d):
    t = t_axis(d)
    x = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * ((t % 1.6) < 1.0)
    return fade(norm(bandpass(np.tanh(x * 1.5), 340, 3400)), 0.02, 0.05)


def click():
    t = t_axis(0.03)
    return norm(bandpass(rng.standard_normal(len(t)), 800, 4000) * np.exp(-t * 200))


def thud():
    """The phone landing on the rug."""
    t = t_axis(0.3)
    x = np.sin(2 * np.pi * 110 * t) * np.exp(-t * 30) + bandpass(rng.standard_normal(len(t)), 400, 3000) * np.exp(-t * 60) * 0.5
    return fade(norm(x), 0.001, 0.05)


def rustle(d=0.8):
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 500, 5000) * (0.4 + 0.6 * np.abs(lowpass(rng.standard_normal(len(t)), 12)) * 6).clip(0, 1)
    return fade(norm(x * np.sin(np.pi * t / d)), 0.02, 0.1)


def steps(start, n, gap, out, gain=-20):
    for k in range(n):
        t = t_axis(0.12)
        s = lowpass(rng.standard_normal(len(t)), 400) * np.exp(-t * 40) + np.sin(2 * np.pi * 90 * t) * np.exp(-t * 30)
        place(out, norm(s), start + k * gap, gain - 2 * (k % 2))


def crickets(d):
    """Evening insects in the long grass (filtered noise in chirping bursts, never a pure tone)."""
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 4000, 5600) * (np.sin(2 * np.pi * 22 * t) > 0.3) * (np.sin(2 * np.pi * 0.7 * t) > -0.2)
    return norm(x)


def wind(d):
    t = t_axis(d)
    gust = np.clip(0.4 + 0.6 * lowpass(rng.standard_normal(len(t)), 0.2) * 30, 0, 1.2)
    return norm(bandpass(rng.standard_normal(len(t)), 200, 1500) * gust)


def creak(d=1.4):
    return sfx.creak(d)


def pad(d, base=55):
    """A soft dark pad: detuned saws on a minor chord through a slow filter blend."""
    t = t_axis(d)
    x = np.zeros(len(t))
    for f, a in [(base, 1), (base * 1.005, 0.8), (base * 1.19, 0.45), (base * 1.5, 0.35), (base * 2.38, 0.12)]:
        x += a * sawtooth(2 * np.pi * f * t + rng.uniform(0, 6))
    u = 0.5 + 0.5 * np.sin(2 * np.pi * 0.04 * t)
    return norm(lowpass(x, 240) * (1 - u) + lowpass(x, 420) * u)


def music_box(start, notes, out, gain=-30):
    """A few slow, out-of-tune music-box notes (bell partials, long decay)."""
    at = start
    for f0, gap in notes:
        t = t_axis(2.0)
        x = sum(a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 1.6), (3.0, 0.25, 4), (5.2, 0.08, 7)])
        place(out, fade(norm(x), 0.002, 0.3), at, gain)
        at += gap


def heartbeat(start, end, bpm0=62, bpm1=100):
    out = np.zeros(N)
    at = start
    while at < end:
        u = (at - start) / max(1e-6, end - start)
        for k, g in [(0.0, 1.0), (0.24, 0.7)]:
            t = t_axis(0.25)
            place(out, np.sin(2 * np.pi * 52 * t) * np.exp(-t * 18) * g, at + k)
        at += 60 / (bpm0 + (bpm1 - bpm0) * u)
    return lowpass(out, 160)


def morning_birds(d):
    """Far-off morning birds: short chirps from band-passed noise bursts (not sine whistles)."""
    out = np.zeros(int(d * SR))
    at = 0.3
    while at < d - 0.5:
        n = int(0.06 * SR)
        t = np.arange(n) / SR
        f = 3000 + 1500 * rng.random()
        x = bandpass(rng.standard_normal(n), f, f * 1.25) * np.sin(np.pi * t / t[-1])
        for k in range(2 + int(rng.random() * 3)):
            place(out, x, at + k * 0.09, -6)
        at += 0.6 + rng.random() * 1.4
    return norm(lowpass(out, 6000))


# --- beds ----------------------------------------------------------------------------------------------------------
beds = np.zeros(N)
outside = env([(0, 0), (0.4, 1), (NIGHT - 0.05, 1), (NIGHT, 0), (MORNING, 0), (dur, 0)])
beds += crickets(dur) * outside * db(-42)
beds += wind(dur) * outside * db(-38)
room = env([(0, 0), (NIGHT, 0), (NIGHT + 0.5, 1), (MORNING - 0.05, 1), (MORNING, 0), (dur, 0)])
beds += sfx.room_tone(dur) * room * db(-42)
score = env([(0, 0.4), (FLASH, 0.7), (FIVE, 1.0), (DELETED, 0.7), (NIGHT, 0.6), (CLOSER, 0.9), (SMILING, 1.1), (CALL, 0.8), (P3, 1.1), (DROPPED, 0.9), (P4, 1.1), (CLOCK, 1.0), (MORNING, 0.5), (FINAL, 0.8), (PLACE, 1.2), (CUT - 0.02, 1.2), (CUT, 0), (dur, 0)])
beds += pad(dur, 55) * score * db(-28)
beds += sfx.drone(dur, base=38) * score * db(-28)
beds += heartbeat(P3, RAN + 0.4) * env([(0, 0), (P3, 0), (P3 + 1, 0.8), (RAN, 1), (RAN + 0.4, 0), (dur, 0)]) * db(-27)
beds += morning_birds(dur) * env([(0, 0), (MORNING, 0), (MORNING + 0.4, 1), (FINAL, 0.6), (PLACE, 0), (dur, 0)]) * db(-40)
beds *= duck

# --- effects ---------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
# the phone's timer counting down on its post, then the shutter and the flash
at = 0.6
while at < FLASH - 0.1:
    place(fx, timer_tick(), at, -30)
    at += 0.5 if at < FLASH - 1.2 else 0.25
place(fx, shutter(), FLASH, -14)
place(fx, sfx.hit(1.6, 70, 40), FLASH + 0.02, -22)
place(fx, creak(1.6), 3.4, -34)  # the porch boards
# counting the people: one soft tick per ring
for k in range(5):
    place(fx, timer_tick(), FIVE - 0.55 + k * 0.22, -26)
place(fx, sfx.hit(2.4, 62, 32), FIVE - 0.55 + 4 * 0.22, -18)  # ...five
# zooming in: a shutter on each step towards her (owner's direction)
for a in (ZOOMED + 0.1, DRESS, HIDDEN, SHOULDER - 0.3):
    place(fx, shutter(), a, -22)
place(fx, sfx.hit(2.0, 60, 32), HIDDEN, -20)
place(fx, swoosh(0.45), DELETED + 0.45, -22)  # deleted
place(fx, buzz_pair(), RECEIVED - 0.05, -18)
place(fx, chime(), RECEIVED, -26)
for a in (CLOSER - 0.2, VISIBLE - 0.2, SMILING - 0.3):
    place(fx, shutter(), a, -21)
place(fx, sfx.hit(3.0, 58, 28), SMILING - 0.1, -12)  # she was smiling
music_box(SMILING + 1.0, [(988, 0.9), (932, 0.9), (784, 1.2)], fx, -34)
# calling her friends: three rings out, no one picks up
call_len = (CALL_END - CALL) / 3
for k in range(3):
    place(fx, ringback(call_len * 0.6), CALL + k * call_len + 0.05, -32)
    place(fx, click(), CALL + k * call_len + call_len * 0.62, -30)
place(fx, buzz_pair(), ARRIVED - 0.1, -17)
place(fx, chime(), ARRIVED, -26)
place(fx, sfx.riser(P3 + 0.3 - ARRIVED), ARRIVED, -26)
place(fx, sfx.hit(3.0, 56, 28), P3 + 0.3, -11)  # she is in the bedroom
place(fx, thud(), DROPPED + 0.42, -14)
place(fx, rustle(1.0), L(22), -26)
place(fx, buzz_pair(), NOTIF - 0.05, -16)
place(fx, chime(), NOTIF + 0.05, -26)
place(fx, shutter(), P4 + 0.2, -20)
place(fx, sfx.hit(2.6, 60, 30), W(27, "above") - 0.05, -13)
place(fx, rustle(0.6), RAN + 0.1, -22)
steps(RAN + 0.5, 7, 0.22, fx, -19)
place(fx, sfx.knock(1), RAN + 2.1, -14)  # the door flung against the wall
place(fx, sfx.hit(2.6, 64, 30), T316 - 0.05, -12)  # 3:16 AM
place(fx, sfx.hit(3.2, 50, 26), CLOCK + 0.15, -14)  # her clock read 3:12
place(fx, buzz_pair(), MORNING + 0.45, -20)
place(fx, chime(), MORNING + 0.5, -26)
for k in range(4):
    place(fx, timer_tick(), FOUR - 0.4 + k * 0.22, -26)
place(fx, sfx.riser(PLACE - (FOUR + 1)), FOUR + 1, -24)
place(fx, sfx.hit(4.0, 52, 26), PLACE - 0.05, -6)  # ...standing in her place: the loudest
place(fx, shutter(), PLACE - 0.05, -18)

# cut to black: nothing at all, then one deep boom as the line appears
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
beds *= quiet
fx *= quiet
voice *= quiet
place(fx, sfx.hit(3.0, 46, 26), CUT + 0.5, -16)

# --- master ------------------------------------------------------------------------------------------------------------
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

s0, s1 = int((CUT + 0.05) * SR), int((CUT + 0.48) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the cut to black is not silent"
out = ROOT / "public" / "photo" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  flash {FLASH:.2f}s  cut {CUT:.2f}s")
