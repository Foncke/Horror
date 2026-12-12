"""The soundtrack for "The Last House on the Street": James (narrator, and the last line whispered in his own voice),
Adam (his brother on the phone), and the house at the end of the street in the rain.

Owner's direction: distant wind over the opening (a slow zoom towards the figure outside); quiet footsteps as the
footprints appear one by one; the mirror almost dark; a black screen, a full second of silence (more here), then the
final whisper in the narrator's own voice, and no jump scare after it. Voices are only levelled; the brother is on a
phone line (his scream breaks up through the speaker); the last line is made a close whisper.

Usage: python projects/lasthouse/mix.py   ->  public/lasthouse/soundtrack.wav
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import fftconvolve, sawtooth, stft, istft

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import sfx  # noqa: E402
from sfx import SR, bandpass, db, fade, highpass, lowpass, norm, place, t_axis  # noqa: E402

rng = np.random.default_rng(31)
T = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
LINES, WORDS = T["lines"], T["words"]
L = lambda i: LINES[i]["start"]  # noqa: E731
LE = lambda i: LINES[i]["end"]  # noqa: E731


def W(li, p):
    return [w for w in WORDS if w["line"] == li and re.sub(r"[^a-z0-9]", "", w["text"].lower()).startswith(p)][0]["start"]


# --- timing, matching src/videos/lasthouse/cues.ts ----------------------------------------------------------
SHOT = lambda i: L(i) - 0.15  # noqa: E731
OPEN = W(5, "opened") - 0.2
LIFT = L(6) + 0.2
SHUT = L(14) + 0.1
BUZZ = L(15) + 0.25
TEXT1 = L(17) - 0.2
AGAIN, GONE, PRINTS, ALONE = SHOT(18), SHOT(19), SHOT(20), SHOT(22)
CALL, SELFIE = SHOT(23), SHOT(24)
SNAP = L(25) + 0.05
SENT = L(25) + 0.4
CALLBACK, DONT = SHOT(26), SHOT(27)
TURN, DOORLOOK = L(34), L(36)
SCREAM, ENDED, RUN, FINAL = SHOT(37), SHOT(39), SHOT(40), SHOT(41)
TEXT2 = L(44) - 0.25
BEDOPEN = W(45, "open") - 0.3
BLACK = LE(47) + 0.3
WHISPER = L(48)
END = LE(48) + 2.6
OUTDOOR = [(0, SHOT(1)), (SHOT(2), SHOT(5)), (SHOT(8), SHOT(10)), (SHOT(11), SHOT(14)), (GONE, PRINTS)]


N = int(END * SR)
dur = N / SR


def stem(name):
    x, sr = sf.read(HERE / f"voice_{name}.wav", dtype="float64")
    assert sr == SR
    return np.pad(x, (0, max(0, N - len(x))))[:N]


narr, bro, whis = stem("narrator"), stem("brother"), stem("whisper")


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
    g = np.clip(db(target) / rms(loud), db(-10), db(8))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    x[a:b] = seg * (1 + (g - 1) * r)


for i, l in enumerate(LINES):
    if l["voice"] == "narrator":
        level(narr, i, -19)
    elif l["voice"] == "brother":
        level(bro, i, -20 if i != 38 else -17)
    else:
        level(whis, i, -21)


def phone_line(x, grit):
    p = bandpass(x, 330, 3300, order=3)
    pk = np.max(np.abs(p)) + 1e-9
    p = np.tanh(p / pk * grit) * pk
    return p * rms(x) / rms(p)


# the brother on the phone: a narrow line; the scream breaks up through the little speaker
a38, b38 = int((L(38) - 0.1) * SR), int((LE(38) + 0.4) * SR)
calm = phone_line(bro, 1.6)
calm[a38:b38] = phone_line(bro[a38:b38], 6.0)
bro = calm


def whisperize(x):
    """Keep the words' spectrum, throw away the pitch: random phase turns a voice into breath."""
    f, tt, Z = stft(x, SR, nperseg=1024)
    ph = np.exp(1j * rng.uniform(0, 2 * np.pi, Z.shape))
    _, y = istft(np.abs(Z) * ph, SR, nperseg=1024)
    return y[: len(x)]


# the last line: his own voice, whispered right at the ear (dry, close)
aw, bw = int((WHISPER - 0.15) * SR), int((LE(48) + 0.5) * SR)
seg = whis[aw:bw]
w = 0.65 * whisperize(seg) + 0.45 * highpass(seg, 200)
w = highpass(w, 160) + 0.3 * highpass(w, 3500)
w = w * rms(seg) / rms(w)
whis = np.zeros(N)
whis[aw:bw] = w * np.concatenate([np.linspace(0, 1, int(0.02 * SR)), np.ones(len(w) - int(0.04 * SR)), np.linspace(1, 0, int(0.02 * SR))])

voice = narr + bro + whis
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


def vibrate():
    out = np.zeros(int(1.4 * SR))
    for at in (0.0, 0.7):
        t = t_axis(0.45)
        x = (np.sin(2 * np.pi * 180 * t) * 0.6 + sawtooth(2 * np.pi * 180 * t) * 0.3) * (0.5 + 0.5 * np.sin(2 * np.pi * 30 * t))
        place(out, fade(norm(lowpass(x, 1200)), 0.01, 0.03), at)
    return norm(out)


def msg_tone():
    t = t_axis(0.5)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * 9) for f, a in [(1175, 1), (2350, 0.2)])
    y = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * 9) for f, a in [(1568, 1), (3136, 0.2)])
    out = np.zeros(int(0.8 * SR))
    place(out, norm(x), 0.0)
    place(out, norm(y), 0.13)
    return norm(out)


def shutter():
    t = t_axis(0.12)
    a = bandpass(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 80)
    out = np.zeros(int(0.25 * SR))
    place(out, norm(a), 0.0)
    place(out, norm(a) * 0.7, 0.07)
    return norm(out)


def whoosh(d=0.4):
    t = t_axis(d)
    return fade(norm(bandpass(rng.standard_normal(len(t)), 800, 6000) * np.sin(np.pi * t / d) ** 2), 0.01, 0.05)


def ringtone(d):
    t = t_axis(d)
    on = ((t % 1.6) < 0.9).astype(float)
    notes = np.where((t % 0.3) < 0.15, 988, 784)
    x = np.sin(2 * np.pi * np.cumsum(notes) / SR) * on
    return norm(lowpass(x, 5000))


def call_ended():
    out = np.zeros(int(0.9 * SR))
    for k in range(3):
        place(out, beep(620, 0.12) * 0.6, k * 0.22)
    return norm(out)


def squelch_step():
    t = t_axis(0.18)
    x = lowpass(rng.standard_normal(len(t)), 700) * np.exp(-t * 30) + bandpass(rng.standard_normal(len(t)), 1500, 5000) * np.exp(-((t - 0.04) * 60) ** 2) * 0.5
    return fade(norm(x), 0.002, 0.04)


def wind(d, seed=8):
    r = np.random.default_rng(seed)
    t = t_axis(d)
    g = 0.5 + 0.5 * np.abs(lowpass(r.standard_normal(len(t)), 0.3)) * 60
    x = bandpass(r.standard_normal(len(t)), 150, 900) * np.clip(g, 0.2, 1.5)
    return norm(x)


def drips(d):
    out = np.zeros(int(d * SR))
    at = 0.2
    while at < d - 0.2:
        t = t_axis(0.06)
        f = 1600 + rng.random() * 1400
        place(out, np.sin(2 * np.pi * f * t * (1 + t * 4)) * np.exp(-t * 70), at, -6 - rng.random() * 8)
        at += 0.25 + rng.random() * 0.8
    return norm(out)


def heartbeat(start, end, bpm0=70, bpm1=105):
    out = np.zeros(N)
    at = start
    while at < end:
        u = (at - start) / max(1e-6, end - start)
        for k, g in [(0.0, 1.0), (0.24, 0.7)]:
            t = t_axis(0.25)
            place(out, np.sin(2 * np.pi * 52 * t) * np.exp(-t * 18) * g, at + k)
        at += 60 / (bpm0 + (bpm1 - bpm0) * u)
    return lowpass(out, 160)


# --- beds ----------------------------------------------------------------------------------------------------------
beds = np.zeros((N, 2))


def add_bed(x, gain_db, curve=None):
    x = np.asarray(x)[:N]
    if x.ndim == 1:
        x = np.stack([x, np.concatenate([np.zeros(int(0.011 * SR)), x[:-int(0.011 * SR)]])], 1)
    c = curve if curve is not None else np.ones(N)
    beds[:len(x)] += x * (c[:len(x)] * db(gain_db))[:, None]


pts = [(0, 1)]
for a_, b_ in OUTDOOR:
    pts += [(a_ - 0.02, 0), (a_, 1), (b_ - 0.02, 1), (b_, 0)]
pts = sorted(pts[1:])
outdoor = env([(0, 1)] + [p for p in pts if p[0] > 0.01] + [(dur, 0)])
indoor = np.clip(1 - outdoor, 0, 1) * env([(0, 1), (BLACK - 0.02, 1), (BLACK, 0), (dur, 0)])
outdoor = outdoor * env([(0, 1), (BLACK - 0.02, 1), (BLACK, 0), (dur, 0)])
rain = sfx.rain(dur)
add_bed(rain, -30, outdoor)
add_bed(lowpass(rain, 700), -38, indoor)  # the rain on the roof and the window, from inside
add_bed(wind(dur), -36, outdoor * 1.0 + indoor * 0.35)  # distant wind (owner)
add_bed(drips(dur), -40, outdoor)
add_bed(sfx.room_tone(dur), -46, indoor)
score = env([(0, 0.0), (0.8, 0.7), (L(6) - 0.5, 0.9), (L(6), 1.2), (L(8), 0.8), (L(13), 1.0), (SHUT, 0.8), (GONE, 1.0), (ALONE, 1.1), (CALL, 0.8), (DONT, 1.1), (L(31), 1.2), (TURN, 1.1), (DOORLOOK, 1.3), (SCREAM, 1.3), (RUN, 1.1), (TEXT2, 1.3), (BEDOPEN, 1.0), (BLACK - 0.6, 0.5), (BLACK - 0.02, 0.3), (BLACK, 0), (dur, 0)])
add_bed(pad(dur, 44), -31, score * duck)
add_bed(sfx.drone(dur, base=33), -29, score * duck)
add_bed(dissonance(dur), -42, env([(0, 0), (L(5), 0), (L(6), 0.7), (L(8), 0.1), (DONT, 0.4), (L(31), 0.9), (TURN, 0.7), (DOORLOOK, 1.1), (SCREAM, 0.6), (BEDOPEN, 1.0), (BLACK - 0.02, 1.0), (BLACK, 0), (dur, 0)]))
add_bed(heartbeat(DONT, SCREAM), -27, env([(0, 0), (DONT, 0), (DONT + 0.4, 0.8), (L(31), 1.0), (SCREAM - 0.1, 1.0), (SCREAM, 0), (dur, 0)]))

# --- effects ---------------------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, sfx.hit(3.2, 54, 27), L(6) + 0.55, -12)  # "And I saw myself."
place(fx, whoosh(0.9), OPEN - 0.1, -30)  # the curtain drawn back
place(fx, whoosh(0.8), SHUT - 0.05, -30)
place(fx, vibrate(), BUZZ, -20)
place(fx, msg_tone(), TEXT1, -24)
place(fx, sfx.hit(2.4, 58, 30), TEXT1 + 0.1, -20)
# the footprints: a quiet wet step with each one as it appears (positions as in cues.ts)
ROUTE = [[-3.6, 3.8], [-2.2, 2.6], [-1.0, 1.4], [-0.82, 0.3], [-0.8, -0.5], [-0.82, -2.4], [-1.25, -2.62], [-2.1, -2.4], [-3.0, -1.6], [-3.62, -1.08]]
prints, carry = [], 0.0
for i in range(len(ROUTE) - 1):
    (ax, az), (bx, bz) = ROUTE[i], ROUTE[i + 1]
    ln = float(np.hypot(bx - ax, bz - az))
    s = carry
    while s < ln:
        prints.append(az + (bz - az) * s / ln)
        carry = s + 0.36 - ln
        s += 0.36
first_in = next(k for k, z in enumerate(prints) if z < 0.05)
n_in = len(prints) - first_in
p_a, p_b = PRINTS + 0.4, ALONE + 0.35
for k in range(n_in):
    place(fx, squelch_step(), p_a + k / n_in * (p_b - p_a), -31 - 2 * (k % 2))
place(fx, sfx.hit(3.0, 50, 26), ALONE + 0.2, -15)  # they stop at his heels
place(fx, ring(SELFIE - CALL - 0.1), CALL + 0.1, -32)
place(fx, shutter(), SNAP, -18)
place(fx, whoosh(0.35), SENT + 0.15, -28)
place(fx, ringtone(DONT - CALLBACK), CALLBACK, -28)
place(fx, sfx.hit(3.0, 52, 27), DONT + 0.12, -14)  # "Don't turn around."
place(fx, sfx.riser(L(31) - SHOT(30)), SHOT(30), -24)
place(fx, sfx.hit(3.4, 48, 25), W(31, "behind") + 0.05, -10)  # "...someone standing behind you."
place(fx, sfx.riser(DOORLOOK - TURN + 0.6), TURN, -26)
place(fx, sfx.hit(3.0, 50, 26), DOORLOOK + 0.6, -14)  # it is staring at the door
place(fx, call_ended(), ENDED + 0.05, -24)
steps(RUN + 0.1, 6, 0.24, fx, -22)
place(fx, breath(1.4), RUN + 0.2, -30)
place(fx, msg_tone(), TEXT2, -24)
place(fx, sfx.hit(3.4, 46, 25), TEXT2 + 0.2, -11)  # "...wear your face."
place(fx, sfx.creak(2.6), BEDOPEN, -22)  # the bedroom door opens behind him

# --- black: dead silence, then the whisper, then nothing (no jump scare) ------------------------------------------
c0 = int(BLACK * SR)
cut = np.ones(N)
cut[c0:] = 0
cut[c0 - int(0.03 * SR):c0] = np.linspace(1, 0, int(0.03 * SR))
beds *= cut[:, None]
fx *= cut
narr_part = (narr + bro) * cut
voice = narr_part + whis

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

s0, s1 = int((BLACK + 0.05) * SR), int((WHISPER - 0.2) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the black before the whisper is not silent"
assert (s1 - s0) / SR >= 1.0, "less than a full second of silence before the whisper"
e0 = int((LE(48) + 0.6) * SR)
assert np.max(np.abs(stereo[e0:])) == 0, "something after the whisper"
out = ROOT / "public" / "lasthouse" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  silence before whisper {(s1 - s0) / SR + 0.25:.2f}s")
