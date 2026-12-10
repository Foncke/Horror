"""The soundtrack for "The Person Who Never Left": Adam (narrator), Brad (the landlord, on the phone), Darkness (the man's
whisper, from the old phone's recording), and the flat.

Owner's direction: a quiet metallic clicking over the hook (a slow zoom on the locked door); subtle background whispers
through the suspense (0:10-0:48); the footage distorted, freezing when he looks into the camera; from the twist on the
music is silenced; three slow knocks on the closed bedroom door, and the last one rings on for a second after the screen
goes black. The voices are only levelled (and the landlord put on a phone line, the whisper on the old phone's mic).

Usage: python projects/neverleft/mix.py   ->  public/neverleft/soundtrack.wav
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

rng = np.random.default_rng(23)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9]", "", w["text"].lower()).startswith(p)][0]["start"]


# --- timing, matching src/videos/neverleft/cues.ts ---------------------------------------------------------
LOCK = W(0, "locked") + 0.15
INSIDE = L(3) + 0.55
SHOT = lambda i: L(i) - 0.15  # noqa: E731  (a shot that starts on line i)
CALL, SILENCE, OFFICE = SHOT(11), SHOT(12), SHOT(13)
LEAVE, SHELF, MOTEL, FOOT = SHOT(20), SHOT(21), SHOT(22), SHOT(23)
DOOR_OPEN = W(23, "door") - 0.35
OUT = W(24, "walked") - 0.45
APPROACH = W(26, "walked") - 0.1
ARRIVE = LE(26) + 0.1
FREEZE = L(27) + 0.5
POLICE = SHOT(29)
OVER, HOME, LIGHT = SHOT(35), SHOT(36), SHOT(37)
BEDDOOR = SHOT(42)
K1 = LE(43) + 1.15
KNOCKS = [K1, K1 + 1.4, K1 + 2.8]
CUT = K1 + 2.8
END = CUT + 1.9
GLITCH = [DOOR_OPEN + 1.1, L(25) - 0.1 + 0.9, APPROACH + 1.0, APPROACH + 2.0, FREEZE, L(28) + 0.15, L(28) + 1.2, LE(28) + 0.1]

N = int(END * SR)
dur = N / SR


def stem(name):
    x, sr = sf.read(HERE / f"voice_{name}.wav", dtype="float64")
    assert sr == SR
    return np.pad(x, (0, max(0, N - len(x))))[:N]


narr, land, man = stem("narrator"), stem("landlord"), stem("man")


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
    if l["voice"] == "narrator":
        level(narr, i, -19)
    elif l["voice"] == "landlord":
        level(land, i, -20)
    else:
        level(man, i, -21)

# the landlord on the phone: a narrow line, a little grit
ph = bandpass(land, 320, 3400, order=3)
ph = np.tanh(ph / (np.max(np.abs(ph)) + 1e-9) * 1.8) * np.max(np.abs(ph))
land = ph * rms(land) / rms(ph)
# the whisper off the old phone's microphone: hushed, close, a touch of the room it was said in
w = highpass(man, 180) + 0.35 * highpass(man, 3500)
w = lowpass(w, 9000)
w = w + reverb(w, 0.5, 5000, seed=9) * 0.12
man = w * rms(man) / rms(w)

voice = narr + land + man
venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.45 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds -----------------------------------------------------------------------------------------------------
def tick(d=0.04, f=3200, decay=180):
    """A small metallic tick: a short ring of steel."""
    t = t_axis(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) for m, a in [(1, 1), (1.47, 0.6), (2.3, 0.35)]) * np.exp(-t * decay)
    x += highpass(rng.standard_normal(len(t)), 3000) * np.exp(-t * 600) * 0.4
    return fade(norm(x), 0.0005, 0.01)


def bolt(d=0.35):
    """A deadbolt thrown: the turn's scrape, then the solid clack of the bolt."""
    t = t_axis(d)
    scrape = bandpass(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-((t - 0.06) * 30) ** 2) * 0.5
    clack = np.zeros(len(t))
    k = int(0.12 * SR)
    tt = t[: len(t) - k]
    clack[k:] = (np.sin(2 * np.pi * 1450 * tt) * 0.5 + np.sin(2 * np.pi * 2900 * tt) * 0.3) * np.exp(-tt * 70) + bandpass(rng.standard_normal(len(tt)), 600, 4000) * np.exp(-tt * 120)
    body = np.zeros(len(t))
    body[k:] = np.sin(2 * np.pi * 140 * tt) * np.exp(-tt * 30) * 0.6
    return fade(norm(scrape + clack + body), 0.001, 0.05)


def whisper_bed(d, seed=5):
    """Background whispers: breathy formant-shaped noise in short phrases, nothing you can make out."""
    r = np.random.default_rng(seed)
    out = np.zeros((int(d * SR), 2))
    at = 0.2
    while at < d - 1.5:
        n = int((0.5 + r.random() * 1.1) * SR)
        tt = np.arange(n) / SR
        base = r.standard_normal(n)
        syl = 0.5 + 0.5 * np.sin(2 * np.pi * (4 + r.random() * 3) * tt + r.uniform(0, 6))
        f1, f2 = 500 + r.random() * 500, 1600 + r.random() * 1200
        x = bandpass(base, f1 * 0.8, f1 * 1.25) * 0.6 + bandpass(base, f2 * 0.85, f2 * 1.2) + 0.5 * bandpass(base, 4000, 8000)
        x = x * syl * np.clip(np.sin(np.pi * tt / tt[-1]), 0, 1) ** 1.5
        pan = r.random()
        a = int(at * SR)
        out[a:a + n, 0] += x * (1 - pan * 0.8)
        out[a:a + n, 1] += x * (0.2 + pan * 0.8)
        at += 0.9 + r.random() * 2.0
    return out / (np.max(np.abs(out)) + 1e-9)


def pad(d, base=46):
    t = t_axis(d)
    x = np.zeros(len(t))
    for f, a in [(base, 1), (base * 1.004, 0.8), (base * 1.2, 0.4), (base * 1.5, 0.3), (base * 2.4, 0.08)]:
        x += a * sawtooth(2 * np.pi * f * t + rng.uniform(0, 6))
    u = 0.5 + 0.5 * np.sin(2 * np.pi * 0.03 * t)
    return norm(lowpass(x, 210) * (1 - u) + lowpass(x, 400) * u)


def dissonance(d):
    """A thin, high, slowly beating string-like tone that creeps in under the tension."""
    t = t_axis(d)
    x = sum(np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.2 * t)) for f in (622, 659.3, 698.5)) / 3
    return norm(lowpass(x, 2000))


def city(d):
    t = t_axis(d)
    return norm(lowpass(rng.standard_normal(len(t)), 150) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t) ** 2))


def hum(d, f=60, bright=0.3):
    t = t_axis(d)
    return norm(sum(a * np.sin(2 * np.pi * f * k * t) for k, a in [(1, 0.6), (2, 1.0), (3, bright), (4, bright * 0.5)]))


def static_hiss(d):
    return norm(highpass(rng.standard_normal(int(d * SR)), 2200))


def crackle(d=0.12):
    """A digital tear: a burst of buzzing, gated noise."""
    t = t_axis(d)
    gate = np.repeat(rng.random(int(d * 400) + 1) > 0.4, SR // 400 + 1)[: len(t)]
    x = (sawtooth(2 * np.pi * 180 * t) * 0.5 + bandpass(rng.standard_normal(len(t)), 1500, 9000)) * gate
    return fade(norm(x), 0.001, 0.01)


def thud(f=90, d=0.35):
    t = t_axis(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 22) + bandpass(rng.standard_normal(len(t)), 300, 2500) * np.exp(-t * 50) * 0.5
    return fade(norm(x), 0.001, 0.05)


def steps(start, n, gap, out, gain=-26, soft=False):
    for k in range(n):
        t = t_axis(0.14)
        s = lowpass(rng.standard_normal(len(t)), 300 if soft else 600) * np.exp(-t * 40) + np.sin(2 * np.pi * 80 * t) * np.exp(-t * 30) * 0.6
        place(out, norm(s), start + k * gap, gain - 2 * (k % 2))


def ring(d=4.0):
    """The ringback tone of a call going through (two rings)."""
    t = t_axis(d)
    on = ((t % 3.0) < 1.0).astype(float)
    x = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * on
    return norm(bandpass(x, 300, 3400))


def radio(d=1.2, seed=1):
    """Police radio: a squelch, a burst of garbled talk, a squelch."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    talk = bandpass(r.standard_normal(len(t)), 500, 2800) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.5 * t)) * (np.abs(lowpass(r.standard_normal(len(t)), 8)) * 8).clip(0, 1)
    sq = np.zeros(len(t))
    for at in (0.0, d - 0.12):
        a = int(at * SR)
        n = int(0.1 * SR)
        sq[a:a + n] += highpass(r.standard_normal(n), 2000) * np.exp(-np.arange(n) / SR * 30)
    return fade(norm(np.tanh((talk + sq) * 2)), 0.005, 0.02)


def breath(d=1.6, seed=4):
    """Slow breath right at the microphone: a hiss in, a longer rasp out."""
    r = np.random.default_rng(seed)
    t = t_axis(d)
    x = bandpass(r.standard_normal(len(t)), 300, 5000)
    e = np.interp(t, [0, d * 0.35, d * 0.45, d * 0.9, d], [0, 0.6, 0.2, 1.0, 0])
    return norm(x * e)


def shutter_tap():
    t = t_axis(0.08)
    return norm(bandpass(rng.standard_normal(len(t)), 800, 5000) * np.exp(-t * 90) + np.sin(2 * np.pi * 220 * t) * np.exp(-t * 60))


def beep(f=1200, d=0.12):
    t = t_axis(d)
    return fade(norm(np.sin(2 * np.pi * f * t)), 0.005, 0.03)


def door_close():
    out = np.zeros(int(0.8 * SR))
    place(out, thud(70, 0.5), 0.0)
    place(out, tick(0.05, 1800, 120), 0.04, -6)
    return norm(out)


def keys():
    t = t_axis(0.6)
    j = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (np.abs(np.sin(2 * np.pi * (6 + k) * t)) ** 6) for k, f in enumerate((3100, 4270, 5300, 6400)))
    return fade(norm(j * np.exp(-t * 3)), 0.01, 0.1)


def knock_close(k):
    """A knuckle on the bedroom door from the other side: a dull knock and the frame answering, in the hallway's air."""
    x = sfx.knock(k % 2)
    x = np.concatenate([x, np.zeros(int(1.2 * SR))])
    tail = reverb(x, 0.9, 2500, seed=31 + k) * 0.55
    rattle = np.zeros(len(x))
    tt = t_axis(0.1)
    place(rattle, norm(bandpass(rng.standard_normal(len(tt)), 2000, 6000) * np.exp(-tt * 60)), 0.01, -16)
    return norm(x + tail + rattle)


# --- beds ----------------------------------------------------------------------------------------------------------
beds = np.zeros((N, 2))


def add_bed(x, gain_db, curve=None):
    x = np.asarray(x)[:N]
    if x.ndim == 1:
        x = np.stack([x, np.concatenate([np.zeros(int(0.011 * SR)), x[:-int(0.011 * SR)]])], 1)
    c = curve if curve is not None else np.ones(N)
    beds[:len(x)] += x * (c[:len(x)] * db(gain_db))[:, None]


flat = env([(0, 1), (OFFICE - 0.02, 1), (OFFICE, 0), (SHOT(15) - 0.02, 0), (SHOT(15), 1), (SHOT(17) - 0.02, 1), (SHOT(17), 0), (SHOT(19) - 0.02, 0), (SHOT(19), 1), (MOTEL - 0.02, 1), (MOTEL, 0), (FOOT - 0.02, 0), (FOOT, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)])
office = env([(0, 0), (OFFICE - 0.02, 0), (OFFICE, 1), (SHOT(15) - 0.02, 1), (SHOT(15), 0), (SHOT(17) - 0.02, 0), (SHOT(17), 1), (SHOT(19) - 0.02, 1), (SHOT(19), 0), (dur, 0)])
motel = env([(0, 0), (MOTEL - 0.02, 0), (MOTEL, 1), (FOOT - 0.02, 1), (FOOT, 0), (dur, 0)])
footage = env([(0, 0), (FOOT - 0.02, 0), (FOOT, 1), (POLICE - 0.02, 1), (POLICE, 0), (dur, 0)])
add_bed(sfx.room_tone(dur), -44, flat * (1 - footage))
add_bed(city(dur), -46, flat + motel * 0.6)
add_bed(sfx.room_tone(dur), -42, office)
add_bed(hum(dur, 60, 0.2), -54, office)  # the desk lamp's old transformer
add_bed(hum(dur, 120, 0.6), -48, motel)  # the neon sign outside
add_bed(lowpass(rng.standard_normal(N), 260), -44, motel)  # the motel's air conditioner
add_bed(static_hiss(dur), -40, footage)  # the old phone's microphone hiss
add_bed(sfx.room_tone(dur), -40, footage)
# the clock in the office
clock = np.zeros(N)
for k in range(int(dur)):
    place(clock, tick(0.03, 2400, 300), float(k), 0)
add_bed(lowpass(clock, 4000), -40, office)
# the bathroom light's buzz, in the bathroom
bath = env([(0, 0), (SHOT(9), 0), (SHOT(9) + 0.02, 1), (CALL - 0.02, 1), (CALL, 0), (LIGHT, 0), (LIGHT + 0.02, 0.5), (SHOT(38), 1), (BEDDOOR - 0.02, 1), (BEDDOOR, 0), (dur, 0)])
add_bed(hum(dur, 120, 0.9), -50, bath)

# the score: a low pad and drone; the dissonance creeps up through the reveal; then silence from the twist on
score = env([(0, 0.0), (0.6, 0.6), (L(2), 0.8), (L(3), 1.0), (L(7), 0.8), (L(10), 1.0), (OFFICE, 0.8), (L(18), 1.0), (LEAVE, 0.8), (FOOT, 0.9), (OUT, 1.15), (ARRIVE, 1.3), (POLICE - 0.03, 1.3), (POLICE, 0), (dur, 0)])
add_bed(pad(dur), -30, score * duck)
add_bed(sfx.drone(dur, base=34), -29, score * duck)
add_bed(dissonance(dur), -44, env([(0, 0), (L(9), 0), (L(10), 0.6), (CALL, 0.2), (L(18), 0.5), (L(20), 0.2), (DOOR_OPEN, 0.3), (ARRIVE, 1.0), (POLICE - 0.03, 1.0), (POLICE, 0), (dur, 0)]))
# the whispers in the background (0:10 to 0:48, then again under the footage)
wb = whisper_bed(dur)
add_bed(wb, -40, env([(0, 0), (L(2), 0), (L(4), 0.8), (L(10), 1.0), (CALL, 0.6), (OFFICE, 0.0), (SHOT(15), 0.6), (SHOT(17), 0.0), (SHOT(19), 0.9), (LEAVE, 0.3), (SHELF, 0), (DOOR_OPEN, 0), (OUT, 0.7), (ARRIVE, 1.0), (FREEZE, 0), (dur, 0)]) * duck)

# --- effects ---------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
# the hook: a quiet metallic clicking while we close in on the door, then the bolt goes home
at = 0.6
while at < LOCK - 0.6:
    place(fx, tick(0.04, 2600 + rng.random() * 900), at, -38 + rng.random() * 4)
    at += 0.55 + rng.random() * 0.5
place(fx, bolt(), LOCK - 0.12, -15)
place(fx, bolt(), INSIDE - 0.12, -12)  # ...and at night, from the inside
place(fx, sfx.hit(2.4, 58, 30), INSIDE + 0.05, -18)
steps(SHOT(5) + 0.1, 3, 0.5, fx, -30)
place(fx, tick(0.05, 2000, 120), L(5) + 0.4, -30)  # he works the knob
place(fx, sfx.hit(2.4, 60, 30), L(10) - 0.1, -17)  # the mirror
place(fx, ring(4.0), CALL + 0.05, -32)
place(fx, tick(0.03, 1800, 300), CALL + 1.1, -30)  # he picks up
add_line = env([(0, 0), (SILENCE, 0), (SILENCE + 0.05, 1), (OFFICE - 0.05, 1), (OFFICE, 0), (dur, 0)])
fx += static_hiss(dur) * add_line * db(-46)  # the open line, nobody speaking
place(fx, sfx.hit(3.0, 52, 28), L(19) - 0.05, -17)  # "...never found him."
steps(LEAVE + 0.9, 4, 0.5, fx, -26)
place(fx, keys(), LEAVE + 0.2, -30)
place(fx, sfx.creak(1.0), LEAVE + 0.3, -32)
place(fx, door_close(), SHELF + 3.0, -24)  # (off screen) he leaves
place(fx, shutter_tap(), SHELF + 0.6, -28)  # the phone set down on the shelf
place(fx, beep(1300, 0.1), SHELF + 1.05, -30)  # recording
# the footage: the door opening far off, his bare feet, his breath at the lens, the tears, the freeze
place(fx, sfx.far(sfx.creak(2.4), 0.6), DOOR_OPEN, -22)
steps(OUT + 0.1, 3, 0.55, fx, -32, soft=True)
steps(APPROACH, int((ARRIVE - APPROACH) / 0.48), 0.48, fx, -28, soft=True)
place(fx, breath(1.6), ARRIVE - 0.2, -30)
for g in GLITCH:
    place(fx, crackle(0.07 + rng.random() * 0.05), g, -24)
place(fx, sfx.riser(FREEZE - DOOR_OPEN), DOOR_OPEN, -28)
place(fx, sfx.hit(3.4, 50, 26), FREEZE, -9)  # he looks into the lens: the loudest
# the twist: no music. The police, their radio, their footsteps; nothing
steps(POLICE + 0.1, 6, 0.32, fx, -24)
place(fx, radio(1.3, 1), POLICE + 0.6, -32)
place(fx, radio(0.9, 2), SHOT(31) + 0.2, -34)
place(fx, sfx.creak(0.8), SHOT(31) - 0.1, -32)  # the closet doors
place(fx, radio(1.1, 3), SHOT(33) + 0.1, -36)
place(fx, keys(), HOME + 0.1, -28)
place(fx, bolt(), HOME + 0.4, -22)
place(fx, sfx.creak(1.1), HOME + 0.5, -30)
steps(HOME + 0.9, 3, 0.5, fx, -28)
place(fx, sfx.hit(2.6, 56, 28), L(39) - 0.1, -18)  # the new message
place(fx, sfx.hit(3.2, 48, 26), L(41) - 0.05, -13)  # "I never did."
for k, at in enumerate(KNOCKS):
    place(fx, knock_close(k), at, -7)

# --- cut to black on the third knock: only that knock rings on, then nothing -------------------------------------
c0 = int(CUT * SR)
cut = np.ones(N)
cut[c0:] = 0
cut[c0 - int(0.02 * SR):c0] = np.linspace(1, 0, int(0.02 * SR))
beds *= cut[:, None]
voice *= cut
tail = np.zeros(N)
k3 = knock_close(2) * db(-7)
tail[c0:c0 + len(k3)] = k3[: N - c0]
fx[c0:] = 0
fx += tail * env([(0, 1), (CUT + 0.9, 1), (CUT + 1.2, 0), (dur, 0)])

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

s0 = int((CUT + 1.25) * SR)
assert np.max(np.abs(stereo[s0:])) == 0, "the end is not silent"
pm, pe = int((POLICE + 0.05) * SR), int(BEDDOOR * SR)
out = ROOT / "public" / "neverleft" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  cut {CUT:.2f}s  knocks {[round(k, 2) for k in KNOCKS]}")
