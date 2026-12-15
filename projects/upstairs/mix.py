"""The soundtrack for "There Is No Upstairs": Nathaniel narrates (and whispers Daniel's "...Mum?"), Olivia is Mum -- the
thing behind the bedroom door (15, 21, 29: through the wood) and his real mother on the phone (26, 32, 35, 36: a phone
line). Footsteps on a ceiling with nothing above it, the TV until he turns it off, a real silence, a creak, three slow
knocks, the call, the handle. Owner's direction: CUT TO BLACK. No music. Just one quiet knock.

Usage: python projects/upstairs/mix.py   ->  public/upstairs/soundtrack.wav
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import fftconvolve, istft, sawtooth, stft

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import sfx  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, t_axis  # noqa: E402

rng = np.random.default_rng(21)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p, n=0):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9']", "", w["text"].lower()).startswith(p)][n]["start"]


# --- timing, matching src/videos/upstairs/cues.ts ---------------------------------------------------------------
STEP = 0.85
STEPS = [s for s in (W(4, "footsteps") + 0.35 + k * STEP for k in range(40)) if s < L(10) + 0.4]
TV_OFF = W(10, "television") + 0.1
CREAK = L(12) + 0.15
KNOCKS = [LE(13) + 0.55 + k * 1.05 for k in range(3)]
RING = L(22) - 1.1
ANSWER = W(24, "answered") - 0.05
KNOCKS2 = [L(26) + 0.6, L(26) + 2.1, LE(26) + 0.6]
SHADOW = L(29) + 0.2
HANDLE = L(33) + 0.2
REVEAL = L(36) + 0.15
BLACK = LE(36) + 0.06
KNOCK = LE(36) + 1.5
END = LE(36) + 3.4
THING = {15, 21, 29}
PHONE = {26, 32, 35, 36}
N = int(END * SR)
dur = N / SR


def stem(name):
    x, sr = sf.read(HERE / f"voice_{name}.wav", dtype="float64")
    assert sr == SR
    return np.pad(x, (0, max(0, N - len(x))))[:N]


narr, mum = stem("narrator"), stem("mum")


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
    f, tt, Z = stft(x, SR, nperseg=1024)
    ph = np.exp(1j * rng.uniform(0, 2 * np.pi, Z.shape))
    _, y = istft(np.abs(Z) * ph, SR, nperseg=1024)
    return np.pad(y, (0, max(0, len(x) - len(y))))[: len(x)]


def seg(x, i, fn, pad=0.3):
    """Replace one line by fn(line), level-matched, cross-faded 20 ms each end."""
    a, b = int(max(0, L(i) - 0.1) * SR), int((LE(i) + pad) * SR)
    s = x[a:b]
    y = fn(s)
    y = y * rms(s) / rms(y)
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    x[a:b] = s * (1 - r) + y * r


def level(x, i, target):
    a, b = int(max(0, L(i) - 0.08) * SR), int((LE(i) + 0.3) * SR)
    s = x[a:b]
    loud = s[np.abs(s) > db(-38)]
    if len(loud) < 100:
        return
    g = np.clip(db(target) / rms(loud), db(-10), db(10))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    x[a:b] = s * (1 + (g - 1) * r)


for i, l in enumerate(LINES):
    level(narr if l["voice"] == "narrator" else mum, i, -19 if l["voice"] == "narrator" else -20)
# Daniel's "...Mum?": a breath, not a voice
seg(narr, 19, lambda s: highpass(0.55 * whisperize(s) + 0.5 * highpass(s, 250), 180))
# the thing behind the bedroom door: her voice through the wood -- muffled, close to the door, a hint of the room behind
for i in THING:
    seg(mum, i, lambda s: lowpass(s, 3000) * 0.9 + 0.3 * bandpass(s, 3000, 4500) + 0.06 * reverb(lowpass(s, 2400), 0.35, 2000, 11), pad=0.15)
# his mother on the phone: a narrow line, a little grit
for i in PHONE:
    seg(mum, i, lambda s: np.tanh(bandpass(s, 320, 3400, order=3) * 3) * 0.6)
voice = narr + mum
venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.5 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds -------------------------------------------------------------------------------------------------------
def step_above():
    """A heavy footstep on the boards above the ceiling: a low thud, the joists answering, grit trickling."""
    t = t_axis(1.2)
    thud = np.sin(2 * np.pi * 48 * t * (1 - 0.3 * t)) * np.exp(-t * 14) + lowpass(rng.standard_normal(len(t)), 260) * np.exp(-t * 20) * 0.8
    creak_ = np.zeros(len(t))
    k = int(0.06 * SR)
    c = sfx.creak(0.6)
    creak_[k:k + len(c)] += c[: len(t) - k] * 0.25
    grit = bandpass(rng.standard_normal(len(t)), 2500, 7000) * np.exp(-((t - 0.35) * 4) ** 2) * 0.12
    return norm(lowpass(thud, 400) + lowpass(creak_, 2500) + grit)


def tv_audio(d):
    """A film on the TV in the next room: murmured dialogue, a low score, all through a small speaker."""
    t = t_axis(d)
    out = np.zeros(len(t))
    at = 0.2
    while at < d - 1.0:
        n = int((0.6 + rng.random() * 1.6) * SR)
        tt = np.arange(n) / SR
        f0 = 110 + rng.random() * 90
        v = sawtooth(2 * np.pi * f0 * tt * (1 + 0.05 * np.sin(2 * np.pi * 3 * tt))) * (0.5 + 0.5 * np.sin(2 * np.pi * (3 + rng.random() * 2) * tt) ** 2)
        place(out, bandpass(v, 300, 2600) * np.sin(np.pi * tt / tt[-1]), at, -rng.random() * 6)
        at += n / SR + 0.3 + rng.random() * 0.8
    pad = sum(np.sin(2 * np.pi * f * t) for f in (98, 147, 196)) * 0.15 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t))
    return norm(bandpass(out + pad, 250, 4200))


def tv_off():
    t = t_axis(0.25)
    return norm(bandpass(rng.standard_normal(len(t)), 3000, 9000) * np.exp(-t * 60) + np.sin(2 * np.pi * 15600 * t) * np.exp(-t * 20) * 0.3)


def big_creak():
    a = lowpass(sfx.creak(2.2), 3200)
    b = lowpass(sfx.creak(1.6), 1500)
    a[int(0.3 * SR):int(0.3 * SR) + len(b)] += 0.4 * b[: len(a) - int(0.3 * SR)]
    return norm(a)


def door_knock(k, gain=1.0):
    x = sfx.knock(k % 2)
    x = np.concatenate([x, np.zeros(int(0.6 * SR))])
    return norm(lowpass(x, 3000) + reverb(x, 0.6, 2200, seed=30 + k) * 0.35) * gain


def ringtone(d):
    t = t_axis(d)
    pat = ((t % 2.6) < 0.45) | (((t % 2.6) > 0.6) & ((t % 2.6) < 1.05))
    x = (np.sin(2 * np.pi * 880 * t) + 0.6 * np.sin(2 * np.pi * 1320 * t)) * pat
    buzz = sawtooth(2 * np.pi * 170 * t) * 0.3 * ((t % 1.3) < 0.6)
    return norm(lowpass(x * 0.7 + bandpass(buzz, 120, 900), 5000))


def handle_turn():
    t = t_axis(2.4)
    squeak = np.sin(2 * np.pi * np.cumsum(900 + 300 * np.sin(np.pi * t / 2.4)) / SR) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3 * t))) * np.sin(np.pi * t / 2.4)
    spring = bandpass(rng.standard_normal(len(t)), 1500, 5000) * 0.2 * np.sin(np.pi * t / 2.4)
    return norm(bandpass(squeak, 600, 4000) * 0.5 + spring)


def heartbeat(d, bpm0, bpm1):
    out = np.zeros(int(d * SR))
    at = 0.0
    while at < d - 0.4:
        bpm = bpm0 + (bpm1 - bpm0) * at / d
        for off, a in ((0, 1.0), (0.17, 0.7)):
            t = t_axis(0.18)
            place(out, np.sin(2 * np.pi * 50 * t * (1 - 0.4 * t)) * np.exp(-t * 26) * a, at + off)
        at += 60 / bpm
    return norm(lowpass(out, 170))


def crickets(d):
    t = t_axis(d)
    out = np.zeros(len(t))
    for k in range(4):
        f = 4300 + rng.random() * 1500
        chirp = (np.sin(2 * np.pi * (2.6 + rng.random()) * t + rng.uniform(0, 6)) > 0.3) * (np.sin(2 * np.pi * 28 * t) > 0)
        out += np.sin(2 * np.pi * f * t) * chirp
    return norm(lowpass(out, 7000))


def tick():
    t = t_axis(0.03)
    return norm(bandpass(rng.standard_normal(len(t)), 2500, 6500) * np.exp(-t * 200))


# --- beds ------------------------------------------------------------------------------------------------------------
beds = np.zeros((N, 2))


def add_bed(x, gain_db, curve=None):
    x = np.asarray(x)[:N]
    if x.ndim == 1:
        x = np.stack([x, np.concatenate([np.zeros(int(0.011 * SR)), x[:-int(0.011 * SR)]])], 1)
    c = curve if curve is not None else np.ones(N)
    beds[: len(x)] += x * (c[: len(x)] * db(gain_db))[:, None]


live = env([(0, 1), (BLACK - 0.02, 1), (BLACK, 0), (dur, 0)])
# the silence after "Silence.": the room tone sinks to almost nothing until the creak
hush = env([(0, 1), (L(11) - 0.1, 1), (L(11) + 0.3, 0.25), (CREAK - 0.05, 0.25), (CREAK, 1), (dur, 1)])
add_bed(sfx.room_tone(dur), -44, live * hush)
add_bed(crickets(dur), -50, live * hush)
add_bed(tv_audio(dur), -30, env([(0, 0), (0.6, 0.5), (L(2), 1), (TV_OFF - 0.02, 1), (TV_OFF, 0), (dur, 0)]) * duck)
# the score: a low drone that creeps up from the footsteps; under the call it thins; gone before the last line
drone = sfx.drone(dur, 41.0) + 0.5 * sfx.drone(dur, 61.5)
swell = env([(0, 0.3), (STEPS[0], 0.5), (TV_OFF, 0.65), (L(11), 0.1), (CREAK, 0.7), (KNOCKS[2] + 1, 0.85), (RING, 0.5), (L(26), 0.7), (L(33), 0.95), (L(35) - 0.2, 0.95), (L(35) + 0.3, 0.25), (BLACK - 0.02, 0.25), (BLACK, 0), (dur, 0)])
add_bed(drone, -21, swell * duck)
hb = np.zeros(N)
place(hb, heartbeat(BLACK - CREAK, 64, 108), CREAK)
add_bed(hb, -20, env([(0, 0), (CREAK, 0), (CREAK + 4, 1), (BLACK - 0.02, 1), (BLACK, 0), (dur, 0)]))

# --- effects -----------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, sfx.hit(3.0, 56, 26), 0.4, -14)  # the title
for k, s in enumerate(STEPS):
    place(fx, step_above(), s, -9 - (k % 3) * 1.2)
place(fx, tv_off(), TV_OFF, -20)
for k in range(int(L(11)), int(CREAK)):  # a clock somewhere in the silence
    place(fx, tick(), k + 0.5, -40)
place(fx, big_creak(), CREAK, -10)
for k, at in enumerate(KNOCKS):  # three slow knocks, from inside his bedroom
    place(fx, door_knock(k), at, -5)
place(fx, sfx.hit(2.4, 52, 26), L(16) - 0.1, -20)  # it sounded exactly like his mother
place(fx, sfx.hit(2.8, 46, 24), W(17, "dead") - 0.05, -14)
rt = ringtone(ANSWER - RING)
place(fx, rt * duck[int(RING * SR):int(RING * SR) + len(rt)], RING, -21)
for k, at in enumerate(KNOCKS2):  # the knocking goes on under her warning
    place(fx, door_knock(k + 1), at, -15)
place(fx, sfx.creak(1.4) * 0.6, SHADOW + 0.2, -30)  # something shifts its weight behind the door
place(fx, sfx.riser(L(32) - L(31) + 0.5), L(31), -28)
place(fx, sfx.hit(2.6, 50, 25), L(32) + 0.1, -16)  # "I'm outside your house"
place(fx, handle_turn(), HANDLE, -17)
place(fx, sfx.riser(BLACK - L(35)), L(35), -24)
# the black: nothing, then one quiet knock
place(fx, sfx.far(sfx.knock(1), 0.35), KNOCK, -16)

# --- the cut to black -------------------------------------------------------------------------------------------------
c0 = int(BLACK * SR)
cut = np.ones(N)
cut[c0:] = 0
cut[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
k0 = int(KNOCK * SR)
fx[:k0] *= cut[:k0]
voice *= cut

# --- master ----------------------------------------------------------------------------------------------------------------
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
# digital silence between the cut and the knock (owner: "no music, just one quiet knock")
assert np.max(np.abs(stereo[c0 + int(0.05 * SR):k0])) == 0, "something between the cut and the knock"
out = ROOT / "public" / "upstairs" / "soundtrack.wav"
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  steps {len(STEPS)}")
