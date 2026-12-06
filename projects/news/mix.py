"""The News Tomorrow soundtrack: the joined voice (join_voices.py), the dark studio at 2:47 AM, the phone.

Owner's direction: 0-15 s a phone notification in a dark room with subtle static; from 15 s the music gradually lower;
the end: cut to black, no music, one slow breath, then the whisper. Voices: every line levelled; Chris (the best friend)
through the phone's speaker; the last whisper close and dry in the dark. Nothing else is changed in the voices.

Usage: python projects/news/mix.py   ->  public/news/soundtrack.wav
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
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


def word(li, p):
    return [w for w in WORDS if w["line"] == li and w["text"].lower().strip('"“”.,!?…—:').startswith(p)][0]["start"]


# --- timing, matching src/videos/news/cues.ts -----------------------------------------------------------
NOTIF = 0.9
OPEN = word(5, "opened")
DIAL = L(18) - 0.1
ANSWER = L(18) + 1.6
TURN = L(26) - 0.05
NOTHING = L(27)
UPDATED = word(28, "article")
PHOTO2 = L(31)
BEHIND = word(33, "taken")
BUZZ = L(34) - 0.35
BREAKING = L(35) + 0.2
CUT = LE(37) + 0.35
END = LE(38) + 2.6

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


def rms(x):
    return np.sqrt(np.mean(x ** 2)) + 1e-9


def line_range(i, pre=0.08, post=0.3):
    return [int((L(i) - pre) * SR), int((LE(i) + post) * SR)]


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


def reverb(x, secs=1.0, bright=3000, seed=3):
    r = np.random.default_rng(seed)
    t = t_axis(secs)
    ir = lowpass(r.standard_normal(len(t)), bright) * np.exp(-t * 6.9 / secs)
    ir[0] = 0
    return fftconvolve(x, ir / rms(ir) * 0.02)[: len(x)]


# level every line; the friend on the speaker and the last whisper sit a little under
FRIEND, WHISPER = {22, 25}, {38}
for i in range(len(LINES)):
    a, b = line_range(i)
    seg = voice[a:b]
    loud = seg[np.abs(seg) > db(-38)]
    if len(loud) < 100:
        continue
    g = np.clip(db(-19 - (2 if i in FRIEND else 3 if i in WHISPER else 0)) / rms(loud), db(-8), db(9))
    f = int(0.02 * SR)
    r = np.ones(b - a)
    r[:f] = np.linspace(0, 1, f)
    r[-f:] = np.linspace(1, 0, f)
    voice[a:b] = seg * (1 + (g - 1) * r)


def speakerphone(seg):
    """His friend through the phone's speaker: a telephone band, a small hard speaker, a touch of the room."""
    s = bandpass(seg, 340, 3600)
    s = np.tanh(s * 1.8) / 1.8
    s = s + reverb(s, 0.35, 3000, seed=8) * 0.12
    return s * rms(seg) / rms(s)


def close_whisper(seg):
    """The last line, right behind him in the dark: dry and close, a breath of room."""
    s = highpass(seg, 110)
    s = s + reverb(s, 0.5, 4500) * 0.08
    return s * rms(seg) / rms(s)


voice = treat(voice, [line_range(i, 0.1, 0.4) for i in FRIEND], speakerphone)
voice = treat(voice, [line_range(38, 0.1, 0.5)], close_whisper)

venv = np.convolve(np.abs(voice), np.ones(SR // 20) / (SR // 20), "same")
duck = 1 - 0.45 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)


# --- sounds -------------------------------------------------------------------------------------------------
def vibrate(d=0.42):
    """The phone buzzing in his hand: a low motor rattle."""
    t = t_axis(d)
    x = np.sign(np.sin(2 * np.pi * 150 * t)) * 0.5 + np.sin(2 * np.pi * 150 * t)
    return fade(norm(lowpass(x, 900)), 0.01, 0.03)


def buzz_pair():
    out = np.zeros(int(1.0 * SR))
    place(out, vibrate(0.38), 0.0)
    place(out, vibrate(0.38), 0.52)
    return out


def tap():
    t = t_axis(0.05)
    return fade(norm(bandpass(rng.standard_normal(len(t)), 1500, 5000) * np.exp(-t * 120)), 0.001, 0.02)


def ringback(d):
    """The call ringing out, heard from the phone's speaker: 440 + 480 Hz, two seconds on."""
    t = t_axis(d)
    x = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * (t % 4 < 2)
    return fade(norm(bandpass(np.tanh(x * 1.5), 340, 3400)), 0.02, 0.05)


def click():
    t = t_axis(0.03)
    return norm(bandpass(rng.standard_normal(len(t)), 800, 4000) * np.exp(-t * 200))


def static(d):
    """The subtle static of the opening: soft crackle and hiss."""
    r = np.random.default_rng(12)
    t = t_axis(d)
    hiss = highpass(r.standard_normal(len(t)), 3000) * 0.3
    crackle = np.zeros(len(t))
    for _ in range(int(d * 40)):
        k = r.integers(0, len(t) - 200)
        crackle[k:k + 200] += r.standard_normal(200) * np.exp(-np.arange(200) / 30) * r.random()
    return norm(hiss + highpass(crackle, 1500))


def traffic(d):
    """The city outside the window: a far, low rumble that swells and fades."""
    r = np.random.default_rng(4)
    t = t_axis(d)
    x = lowpass(r.standard_normal(len(t)), 160) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.05 * t) ** 2)
    return norm(x)


def fridge(d):
    t = t_axis(d)
    return norm(sum(a * np.sin(2 * np.pi * f * t) for f, a in [(50, 0.5), (100, 1.0), (150, 0.25), (200, 0.1)]) * (1 + 0.05 * np.sin(2 * np.pi * 0.3 * t)))


def pad(d):
    """A slow, dark pad: soft filtered saws on a minor chord, breathing in and out."""
    t = t_axis(d)
    out = np.zeros(len(t))
    for f, ph in [(55.0, 0), (110.0, 1), (130.8, 2), (164.8, 3), (196.0, 4)]:
        saw = 2 * ((f * t + ph * 0.13) % 1) - 1
        out += saw * (0.6 + 0.4 * np.sin(2 * np.pi * (0.04 + ph * 0.01) * t + ph))
    return norm(lowpass(out, 520))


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


def rustle(d=0.7):
    """Bedclothes and a hoodie as he twists round."""
    t = t_axis(d)
    x = bandpass(rng.standard_normal(len(t)), 500, 5000) * (0.4 + 0.6 * np.abs(lowpass(rng.standard_normal(len(t)), 12)) * 6).clip(0, 1)
    return fade(norm(x * np.sin(np.pi * t / d)), 0.02, 0.1)


def human_breath(d_in, d_out, seed=5):
    """One slow human breath close to the ear: air in through the nose, a pause, a long tired exhale."""
    r = np.random.default_rng(seed)
    n_in, n_gap, n_out = int(d_in * SR), int(0.1 * SR), int(d_out * SR)
    t = np.arange(n_in) / SR
    inhale = (bandpass(r.standard_normal(n_in), 900, 3600) * 0.7 + bandpass(r.standard_normal(n_in), 3600, 7000) * 0.2) * np.sin(np.pi * 0.5 * t / d_in) ** 1.4 * (1 - np.exp(-(d_in - t) * 30))
    t = np.arange(n_out) / SR
    exhale = (bandpass(r.standard_normal(n_out), 250, 1500) * 0.8 + bandpass(r.standard_normal(n_out), 1500, 3500) * 0.25) * (1 - np.exp(-t * 20)) * np.exp(-t / (d_out * 0.5))
    return fade(norm(np.concatenate([norm(inhale) * 0.8, np.zeros(n_gap), norm(exhale)])), 0.02, 0.2)


def sting(d=1.6):
    """A thin, dissonant scrape for the breaking news."""
    t = t_axis(d)
    x = sum(np.sin(2 * np.pi * np.cumsum(np.full(len(t), f)) / SR) * a for f, a in [(1180, 1), (1251, 0.8), (1770, 0.3)])
    return fade(norm(bandpass(x, 600, 6000) * np.minimum(1, t / 0.05) * np.exp(-t * 1.6)), 0.005, 0.3)


# --- beds ------------------------------------------------------------------------------------------------------
beds = np.zeros(N)
room = env([(0, 0), (0.6, 1), (NOTHING - 0.2, 1), (NOTHING, 0.55), (UPDATED, 1), (CUT - 0.02, 1), (CUT, 0), (dur, 0)])
beds += traffic(dur) * room * db(-40)
beds += fridge(dur) * room * db(-50)
beds += sfx.room_tone(dur) * room * db(-44)
beds += static(dur) * env([(0, 0), (0.3, 1), (12.5, 1), (15.0, 0), (dur, 0)]) * db(-38)
# the music: present in the opening, then gradually lower from 15 s (owner), gone by the friend's question
music = env([(0, 0.5), (NOTIF, 0.8), (6.0, 1.0), (15.0, 1.0), (28.0, 0.62), (40.0, 0.3), (L(22) - 0.3, 0.0), (dur, 0)])
beds += pad(dur) * music * db(-27)
beds += sfx.drone(dur, base=41) * music * db(-25)
# low dread under the turn and the photograph (no melody), gone at the cut
dread = env([(0, 0), (L(21), 0), (L(23), 0.6), (TURN, 0.8), (NOTHING + 0.1, 0.3), (UPDATED, 0.6), (BEHIND - 0.02, 1.0), (BEHIND + 0.6, 0.7), (L(37), 0.9), (CUT - 0.02, 0.9), (CUT, 0), (dur, 0)])
beds += sfx.drone(dur, base=30) * dread * db(-24)
beds += heartbeat(L(21), NOTHING) * env([(0, 0), (L(21), 0), (L(22), 0.7), (TURN, 1.0), (NOTHING - 0.05, 1.0), (NOTHING, 0), (dur, 0)]) * db(-28)
beds *= duck

# --- effects ----------------------------------------------------------------------------------------------------
fx = np.zeros(N)
place(fx, buzz_pair(), NOTIF, -17)  # the notification
place(fx, tap(), OPEN - 0.05, -24)  # he opens it
place(fx, tap(), DIAL - 0.2, -26)  # he calls
place(fx, ringback(ANSWER - DIAL - 0.1), DIAL, -34)
place(fx, click(), ANSWER, -28)
place(fx, human_breath(0.9, 1.3, seed=21), LE(25) + 0.45, -31)  # someone breathing next to him
place(fx, rustle(0.8), TURN, -25)
place(fx, rustle(0.6), L(28), -28)
place(fx, tap(), UPDATED - 0.1, -26)  # the page refreshes
place(fx, sfx.riser(BEHIND - PHOTO2), PHOTO2, -22)
place(fx, sfx.hit(3.4, 66, 28), BEHIND, -3)  # "Taken from behind me.": the loudest
place(fx, buzz_pair(), BUZZ, -15)  # the phone buzzes again
place(fx, sfx.hit(2.0, 54, 30), BREAKING, -12)
place(fx, sting(1.6), BREAKING, -20)

# cut to black: no music, nothing but one slow breath and the whisper
quiet = np.ones(N)
c0 = int(CUT * SR)
quiet[c0:] = 0
quiet[c0 - int(0.03 * SR):c0] = np.linspace(1, 0, int(0.03 * SR))
beds *= quiet
fx *= quiet
BREATH = CUT + 0.2
breath = human_breath(0.85, 1.05, seed=33)
BREATH_END = BREATH + len(breath) / SR
assert BREATH_END < L(38) - 0.15, (BREATH_END, L(38))
place(fx, breath, BREATH, -24)
vgate = env([(0, 1), (CUT - 0.03, 1), (CUT, 0), (L(38) - 0.15, 0), (L(38) - 0.12, 1), (dur, 1)])
voice *= vgate

# --- master -----------------------------------------------------------------------------------------------------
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

s0, s1 = int((CUT + 0.05) * SR), int((BREATH - 0.01) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the black before the breath is not silent"
s0, s1 = int((BREATH_END + 0.02) * SR), int((L(38) - 0.15) * SR)
assert np.max(np.abs(stereo[s0:s1])) == 0, "the black between the breath and the whisper is not silent"
out = ROOT / "public" / "news" / "soundtrack.wav"
out.parent.mkdir(parents=True, exist_ok=True)
sf.write(out, stereo.astype(np.float32), SR, subtype="PCM_16")
print(f"wrote {out.relative_to(ROOT)}  {dur:.2f}s  limiter {20 * np.log10(gain.min()):.1f} dB  cut {CUT:.2f}s  breath {BREATH:.2f}-{BREATH_END:.2f}s  whisper {L(38):.2f}s  behind {BEHIND:.2f}s")
