"""The soundtrack for "Phi Hua Khat": Declan Sage (narrator), Maria Moody (Niran's mother, whispering on the phone), Adam
(the headless man, through the bedroom door), an Isan village road at night, and Niran's house.

Owner's direction: the road -- a slow motorcycle ride, fog, the flickering streetlight, the silhouette revealed by a
sudden headlight flash; then a quick cut to the empty road and a few seconds of silence; inside the house, the phone, the
locked door, the dark hallway and three heavy knocks; the photograph shown slowly, a zoom into the corner, a sudden bass
hit, cut to black. Music: the Thai-style score of the series (khaen, ranat, ching, klong in 7-tone tuning).

Usage: python projects/huakhat/mix.py   ->  public/huakhat/soundtrack.wav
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
sys.path.insert(0, str(ROOT / "projects" / "phipop"))
import sfx  # noqa: E402
import thaimusic as tm  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, t_axis  # noqa: E402

rng = np.random.default_rng(41)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9]", "", w["text"].lower()).startswith(p)][0]["start"]


# --- timing, matching src/videos/huakhat/cues.ts -------------------------------------------------------------
SHOT = lambda i: L(i) - 0.15  # noqa: E731
FLASH = W(3, "light") - 0.15
NAME = SHOT(6)
NIRAN = SHOT(7)
DIED = W(10, "died") - 0.1
STREET = SHOT(11)
KICK = SHOT(17)
STEPS, LOOKUP = SHOT(19), SHOT(21)
GONE = L(25) - 0.12
PUSH = SHOT(26)
GATE, DOOR, WINDOW, BEDROOM = SHOT(27), SHOT(28), SHOT(29), SHOT(30)
RING = L(31) - 0.1
CALL = SHOT(33)
K1 = LE(37) + 0.45
KNOCKS = [K1, K1 + 1.0, K1 + 2.0]
SEEP = SHOT(40)
MSG = W(42, "message") - 0.2
PHOTO = SHOT(43)
HIT = W(50, "niran")
CUT = LE(50) + 0.35
END = CUT + 2.4
SILENT = (LE(25) + 0.2, PUSH + 0.6)  # the few seconds of silence after it vanishes (owner)

N = int(END * SR)
dur = N / SR


def stem(name):
    x, sr = sf.read(HERE / f"voice_{name}.wav", dtype="float64")
    assert sr == SR
    return np.pad(x, (0, max(0, N - len(x))))[:N]


narr, mom, ghost = stem("narrator"), stem("mother"), stem("ghost")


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
    g = np.clip(db(target) / rms(loud), db(-10), db(10))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    x[a:b] = seg * (1 + (g - 1) * r)


for i, l in enumerate(LINES):
    {"narrator": lambda: level(narr, i, -19), "mother": lambda: level(mom, i, -21), "ghost": lambda: level(ghost, i, -20)}[l["voice"]]()

# his mother on the phone: a narrow line, whispering
p = bandpass(mom, 320, 3400, order=3)
p = np.tanh(p / (np.max(np.abs(p)) + 1e-9) * 1.4) * np.max(np.abs(p))
mom = p * rms(mom) / rms(p)
# it, through the bedroom door: muffled by the wood, wet and close to it, a little of the hallway behind
g = lowpass(ghost, 3000) * 0.9 + 0.35 * bandpass(ghost, 1200, 2600)
g = g + reverb(g, 0.5, 2400, seed=7) * 0.12
ghost = g * rms(ghost) / rms(g)

voice = narr + mom + ghost
venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.45 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds -------------------------------------------------------------------------------------------------------
def engine(d, rpm=1.0):
    """A small two-stroke: a putter of firing pulses through a little muffler."""
    t = t_axis(d)
    f = 34 * rpm * (1 + 0.04 * np.sin(2 * np.pi * 0.7 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    pulses = np.maximum(0, np.sin(ph)) ** 6
    x = lowpass(pulses + 0.3 * sawtooth(ph * 2) * 0.2, 900) + 0.15 * bandpass(rng.standard_normal(len(t)), 1500, 4000) * pulses
    return norm(x)


def sputter():
    """The engine coughing out: a few uneven pulses, then nothing."""
    out = np.zeros(int(1.4 * SR))
    at = 0.0
    for k in range(6):
        tt = t_axis(0.09)
        place(out, lowpass(rng.standard_normal(len(tt)), 700) * np.exp(-tt * 30), at, -3 * k)
        at += 0.1 + k * 0.06
    return norm(out)


def kickstart():
    """The kick starter: a clack, the engine turning over and not catching."""
    out = np.zeros(int(0.9 * SR))
    tt = t_axis(0.05)
    place(out, bandpass(rng.standard_normal(len(tt)), 800, 4000) * np.exp(-tt * 80), 0.0)
    t = t_axis(0.6)
    churn = lowpass(np.maximum(0, np.sin(2 * np.pi * np.cumsum(14 + 10 * np.exp(-t * 3)) / SR)) ** 4, 600) * np.exp(-t * 2.5)
    place(out, churn, 0.08, -4)
    return norm(out)


def crickets(d, seed=5):
    r = np.random.default_rng(seed)
    t = t_axis(d)
    out = np.zeros(len(t))
    for k in range(5):
        f = 4200 + r.random() * 1800
        chirp = (np.sin(2 * np.pi * (2.5 + r.random()) * t + r.uniform(0, 6)) > 0.2) * (np.sin(2 * np.pi * 30 * t) > 0)
        out += np.sin(2 * np.pi * f * t) * chirp * (0.5 + 0.5 * r.random())
    return norm(lowpass(out, 7000))


def frogs(d, seed=6):
    r = np.random.default_rng(seed)
    out = np.zeros(int(d * SR))
    at = 0.3
    while at < d - 0.5:
        n = int(0.12 * SR)
        tt = np.arange(n) / SR
        f = 260 + r.random() * 160
        croak = sawtooth(2 * np.pi * f * tt) * np.sin(np.pi * tt / tt[-1]) * (0.5 + 0.5 * np.sin(2 * np.pi * 40 * tt))
        for k in range(2 + int(r.random() * 3)):
            place(out, lowpass(croak, 1500), at + k * 0.18, -6)
        at += 0.8 + r.random() * 2.2
    return norm(out)


def gecko():
    """The tukkae gecko's call: a rising croak, then its name over and over, slower each time."""
    out = np.zeros(int(4.5 * SR))
    tt = t_axis(0.5)
    place(out, lowpass(sawtooth(2 * np.pi * (120 + 200 * tt) * tt) * np.exp(-tt * 2), 1200), 0.0, -8)
    at = 0.8
    for k in range(5):
        t2 = t_axis(0.32)
        call = (sawtooth(2 * np.pi * 420 * t2) * np.exp(-((t2 - 0.08) * 22) ** 2) + sawtooth(2 * np.pi * 300 * t2) * np.exp(-((t2 - 0.22) * 22) ** 2))
        place(out, bandpass(call, 250, 2500), at, -2 - k)
        at += 0.55 + k * 0.08
    return norm(out)


def buzz(d):
    t = t_axis(d)
    return norm(sawtooth(2 * np.pi * 100 * t) * 0.4 + bandpass(rng.standard_normal(len(t)), 3000, 8000) * 0.2)


def drip():
    t = t_axis(0.06)
    f = 1500 + rng.random() * 1200
    return np.sin(2 * np.pi * f * t * (1 + t * 5)) * np.exp(-t * 80)


def wet_step():
    t = t_axis(0.2)
    x = lowpass(rng.standard_normal(len(t)), 500) * np.exp(-t * 28) + bandpass(rng.standard_normal(len(t)), 1500, 5000) * np.exp(-((t - 0.05) * 50) ** 2) * 0.6
    return fade(norm(x), 0.002, 0.05)


def metal_slide(d=0.9):
    t = t_axis(d)
    rattle = bandpass(rng.standard_normal(len(t)), 900, 5000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 9 * t)))
    clank = np.zeros(len(t))
    k = int((d - 0.12) * SR)
    tt = t[: len(t) - k]
    clank[k:] = (np.sin(2 * np.pi * 620 * tt) + 0.6 * np.sin(2 * np.pi * 1490 * tt)) * np.exp(-tt * 20)
    return fade(norm(rattle * 0.6 + clank), 0.02, 0.05)


def click(f=2200, d=0.05):
    t = t_axis(d)
    return norm(np.sin(2 * np.pi * f * t) * np.exp(-t * 120) + bandpass(rng.standard_normal(len(t)), 1000, 5000) * np.exp(-t * 200))


def bolt():
    t = t_axis(0.3)
    scrape = bandpass(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-((t - 0.08) * 20) ** 2) * 0.5
    clack = np.zeros(len(t))
    k = int(0.16 * SR)
    tt = t[: len(t) - k]
    clack[k:] = np.sin(2 * np.pi * 900 * tt) * np.exp(-tt * 60) + bandpass(rng.standard_normal(len(tt)), 500, 3000) * np.exp(-tt * 90)
    return norm(scrape + clack)


def shutter_close():
    t = t_axis(0.4)
    return norm(lowpass(rng.standard_normal(len(t)), 900) * np.exp(-t * 25) + np.sin(2 * np.pi * 140 * t) * np.exp(-t * 30))


def ringtone(d):
    t = t_axis(d)
    notes = np.array([tm.deg(k, 440) for k in [4, 2, 4, 5, 4, 2, 1, 2]])
    idx = (t / 0.18).astype(int) % len(notes)
    on = ((t % 1.8) < 1.44).astype(float)
    x = np.sin(2 * np.pi * np.cumsum(notes[idx]) / SR) * on
    return norm(lowpass(x + 0.3 * np.sign(x) * 0.2, 5000))


def msg_tone():
    t = t_axis(0.5)
    out = np.zeros(int(0.8 * SR))
    place(out, norm(np.sin(2 * np.pi * 1175 * t) * np.exp(-t * 9)), 0.0)
    place(out, norm(np.sin(2 * np.pi * 1568 * t) * np.exp(-t * 9)), 0.13)
    return norm(out)


def heavy_knock(k):
    x = sfx.knock(k % 2)
    x = np.concatenate([x * 1.0, np.zeros(int(0.9 * SR))])
    tail = reverb(x, 0.8, 2200, seed=20 + k) * 0.5
    rattle = np.zeros(len(x))
    tt = t_axis(0.12)
    place(rattle, norm(bandpass(rng.standard_normal(len(tt)), 2000, 6000) * np.exp(-tt * 50)), 0.01, -14)
    return norm(lowpass(x, 2500) + tail + rattle)


def trickle(d):
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 1500, 6000) * (0.4 + 0.6 * np.abs(lowpass(rng.standard_normal(len(t)), 6)) * 8).clip(0, 1)
    return norm(x)


# --- beds ----------------------------------------------------------------------------------------------------------
beds = np.zeros((N, 2))


def add_bed(x, gain_db, curve=None):
    x = np.asarray(x)[:N]
    if x.ndim == 1:
        x = np.stack([x, np.concatenate([np.zeros(int(0.011 * SR)), x[:-int(0.011 * SR)]])], 1)
    c = curve if curve is not None else np.ones(N)
    beds[:len(x)] += x * (c[:len(x)] * db(gain_db))[:, None]


silence = env([(0, 1), (SILENT[0] - 0.03, 1), (SILENT[0], 0), (SILENT[1] - 0.6, 0), (SILENT[1] + 0.6, 1), (dur, 1)])
road = env([(0, 0), (0.4, 1), (GATE - 0.03, 1), (GATE, 0), (dur, 0)]) * silence
house = env([(0, 0), (GATE - 0.03, 0), (GATE, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)])
add_bed(crickets(dur), -40, road + house * 0.4)
add_bed(frogs(dur), -36, road)
add_bed(sfx.room_tone(dur), -44, house)
add_bed(lowpass(rng.standard_normal(N), 300), -46, road)  # wind across the fields
lamp = env([(0, 0), (0.2, 0.3), (STREET, 1.0), (GONE, 1.0), (GONE + 0.03, 0), (dur, 0)]) * silence
add_bed(buzz(dur), -50, lamp)
# the engine: your ride (hook), his ride, coughing out
eng = np.zeros(N)
place(eng, engine(NAME - 0.2, 1.0), 0.2, 0)
place(eng, engine(DIED - NIRAN + 0.2, 1.1), NIRAN, 0)
eng *= env([(0, 0), (0.6, 1), (NAME - 0.6, 1), (NAME - 0.2, 0), (NIRAN, 0), (NIRAN + 0.3, 1), (DIED, 1), (DIED + 0.05, 0), (dur, 0)])
add_bed(eng, -30)

# the score: khaen drone and a slow ranat on the road; silence after it vanishes; a sparse khim in the house; the
# drone sinks under the photograph; dead stop at the cut
music = np.zeros(N)
drone = tm.khaen([tm.deg(0, 82.5), tm.deg(1, 82.5), tm.deg(4, 82.5)], GONE + 1.0, breath=5.0)
place(music, drone, 0.4, -2)
tm.melody(music, 2.0, NAME - 0.4, [5, None, 4, None, 2, None, None, 1, None, 0, None, None], 0.95, tm.ranat, 165, 0.55, detune_double=True)
place(music, tm.klong(), NAME + 0.05, -1)
place(music, tm.ching(True), NAME + 0.07, -2)
tm.melody(music, NIRAN + 1.0, STREET - 0.5, [7, None, None, 5, None, 4, None, None, 2, None, None, None], 1.05, tm.khim, 330, 0.35)
tm.melody(music, STREET + 1.0, GONE - 0.5, [5, None, None, 4, None, None, 2, None, None, 1, None, None, 0, None, None, -1, None, None], 0.8, tm.ranat, 110, 0.5)
for tt in np.arange(STREET + 1.0, GONE - 1.0, 0.8 * 9):
    place(music, tm.ching(True), tt, -6)
drone2 = tm.khaen([tm.deg(0, 73.4), tm.deg(2, 73.4), tm.deg(5, 73.4)], CUT - PUSH, breath=6.0)
place(music, drone2, PUSH + 0.8, -4)
tm.melody(music, GATE + 0.5, RING - 0.5, [4, None, None, 2, None, None, None, 1, None, None], 1.2, tm.khim, 294, 0.3)
tm.melody(music, PHOTO + 0.6, HIT - 0.6, [0, None, None, -1, None, None, None, None], 1.4, tm.ranat, 110, 0.5)
music *= env([(0, 0), (0.4, 0.8), (FLASH - 0.1, 0.9), (FLASH, 1.2), (NAME, 1.0), (GONE - 0.02, 1.0), (GONE, 0), (PUSH + 0.6, 0), (PUSH + 1.6, 0.6), (RING, 0.5), (K1 - 0.3, 0.4), (K1, 0.15), (SEEP, 0.35), (PHOTO, 0.6), (HIT - 0.3, 0.9), (CUT - 0.02, 0.9), (CUT, 0), (dur, 0)])
add_bed(music, -22, duck)

# --- effects ---------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, sfx.hit(3.2, 54, 27), FLASH, -11)  # the headlight flashes on it
place(fx, sfx.hit(2.4, 58, 30), L(4) - 0.05, -18)  # "he has no head"
place(fx, sputter(), DIED - 0.2, -16)
place(fx, sfx.hit(3.0, 52, 27), STREET + 0.9, -16)  # beneath the streetlight
for k in range(40):  # water dripping off it
    at = STREET + k * 0.42 + rng.random() * 0.2
    if at < GONE - 0.1:
        place(fx, drip(), at, -34 - rng.random() * 4)
place(fx, kickstart(), KICK + 0.25, -18)
place(fx, kickstart(), KICK + 1.15, -20)
for k in range(9):  # its slow wet footsteps, coming closer
    at = STEPS + 0.2 + k * 0.52
    if at < LOOKUP + 0.4:
        place(fx, wet_step(), at, -30 + k * 1.0)
place(fx, sfx.hit(2.6, 56, 28), SHOT(22) + 0.05, -14)  # it is closer
place(fx, sfx.hit(2.0, 60, 32), GONE, -10)  # cut: gone (then silence)
place(fx, metal_slide(), GATE + 0.2, -18)
place(fx, click(1800), GATE + 1.25, -20)  # the padlock
place(fx, bolt(), DOOR + 0.45, -16)
place(fx, shutter_close(), WINDOW + 0.75, -16)
place(fx, shutter_close(), WINDOW + 0.95, -18)
place(fx, click(2400, 0.04), BEDROOM + 0.85, -18)  # the key in the bedroom door
place(fx, gecko(), BEDROOM + 1.0, -28)
place(fx, ringtone(CALL - RING - 0.05), RING, -24)
place(fx, sfx.hit(2.8, 52, 27), L(35) - 0.05, -16)  # Niran froze
for k, at in enumerate(KNOCKS):
    place(fx, heavy_knock(k), at, -6)
place(fx, sfx.riser(L(40) - SHOT(39)), SHOT(39), -26)
place(fx, trickle(4.5) * np.concatenate([np.linspace(0, 1, SR), np.ones(int(3.5 * SR))]), SEEP + 0.2, -34)
place(fx, msg_tone(), MSG, -22)
place(fx, sfx.riser(HIT - PHOTO), PHOTO, -24)
place(fx, sfx.hit(3.6, 44, 22), HIT - 0.02, -4)  # the sudden bass hit on "Niran's"

# --- the silence after it vanishes, and the cut to black -----------------------------------------------------------
cut = np.ones(N)
c0 = int(CUT * SR)
cut[c0:] = 0
cut[c0 - int(0.03 * SR):c0] = np.linspace(1, 0, int(0.03 * SR))
beds *= cut[:, None]
fx_tail = fx.copy()
fx *= cut * silence
# the bass hit rings out into the black
h0 = int((HIT - 0.02) * SR)
hit_only = np.zeros(N)
place(hit_only, sfx.hit(3.6, 44, 22), HIT - 0.02, -4)
fx[c0:] = hit_only[c0:] * env([(0, 1), (CUT + 1.4, 1), (CUT + 1.9, 0), (dur, 0)])[c0:]
voice *= cut

# --- master --------------------------------------------------------------------------------------------------------------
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

s0, s1 = int((SILENT[0] + 0.25) * SR), int((PUSH - 0.4) * SR)
quiet = 20 * np.log10(np.sqrt(np.mean(stereo[s0:s1] ** 2)) + 1e-12)
assert quiet < -55, f"the silence after it vanishes is {quiet:.1f} dB"
e0 = int((CUT + 1.95) * SR)
assert np.max(np.abs(stereo[e0:])) == 0, "something after the end"
out = ROOT / "public" / "huakhat" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  silence {SILENT[0]:.2f}-{SILENT[1]:.2f}s ({quiet:.0f} dB)")
