"""Join the voices for the smart-speaker video (17th): Norbert's take and the Windows voice Zira (the speaker).

Norbert reads the whole script and is the narrator and the double (line 25 whispered from the hallway, and line 40
together with the speaker). The owner couldn't make a speaker voice, so the speaker's lines are Microsoft Zira
(System.Speech, rate -1), generated line by line into speaker_lines/. Norbert's take is cut line by line by speech
recognition (cut in the silence round each line's words) and laid with his own pauses plus story-sized beats.
Writes two stems on one timeline -- voice_narrator.wav (Norbert) and voice_speaker.wav (Zira) -- and timings.json.

Usage: python projects/speaker/join_voices.py
"""
import difflib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from align import load_audio, recognize  # noqa: E402
from ffmpeg_path import ffmpeg  # noqa: E402

SR = 48000
SCRIPT = [s.strip() for s in (HERE / "script.txt").read_text(encoding="utf-8").split(chr(10) * 2) if s.strip()]
ZIRA = {3: "l03", 14: "l14", 17: "l17", 21: "l21", 38: "l38", 40: "l40"}
DOUBLE = {25, 40}  # Norbert's own voice as the double (40 is both: the speaker and the double together)
letters = lambda s: re.sub(r"[^a-z]", "", s.lower().replace("3 am", "three am"))  # noqa: E731

def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def frames_db(x, hop):
    n = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)


def find_lines(path, texts):
    """For each text (in reading order): the (first, last) recognised word in this take that matches it best."""
    words = recognize(load_audio(str(path)))
    found, lo = [], 0
    for text in texts:
        target = letters(text)
        best = (-1.0, 0, 0)
        for i in range(lo, len(words)):
            s = ""
            for j in range(i, min(len(words), i + 30)):
                s += letters(words[j][0])
                r = difflib.SequenceMatcher(None, target, s).ratio()
                if r > best[0] + 1e-9 or (abs(r - best[0]) < 1e-9 and j - i < best[2] - best[1]):
                    best = (r, i, j)
        r, i, j = best
        assert r > 0.8, (str(path), text, r, " ".join(w for w, _ in words[i:j + 1]))
        found.append((i, j))
        lo = j + 1
    return words, found


def cut_points(x, words, i, j):
    """Start and end (s) of the line: from the silence before word i to the silence after word j."""
    hop = int(0.01 * SR)
    e = frames_db(x, hop)
    floor = np.percentile(e, 10)
    quiet = e < max(floor + 12, -50)
    t0 = words[i][1]
    t_next = words[j + 1][1] if j + 1 < len(words) else len(x) / SR
    t_prev = words[i - 1][1] + 0.15 if i > 0 else 0.0
    # start: back from the first word to 60 ms of quiet
    k = int(t0 * 100)
    while k > int(t_prev * 100) and not quiet[max(0, k - 6):k].all():
        k -= 1
    if k <= int(t_prev * 100):
        # no pause between the label and the line: cut at the quietest 10 ms just before the first word
        lo_, hi_ = max(0, int((t0 - 0.25) * 100)), max(1, int(t0 * 100))
        k = lo_ + int(np.argmin(e[lo_:hi_]))
        start = k / 100
    else:
        start = max(t_prev, k / 100 - 0.03)
    # end: forward from the last word to 120 ms of quiet (never into the next recognised word)
    k = int(words[j][1] * 100) + 5
    while k < int(t_next * 100) - 3 and not quiet[k:k + 12].all():
        k += 1
    end = min(t_next - 0.04, k / 100 + 0.06)
    return start, end


def trim_fragments(seg, a):
    """Drop a short, quiet sound cut off from the line by a pause at either end (the tail of a spoken label)."""
    hop = int(0.01 * SR)
    e = frames_db(seg, hop)
    loud = e > e.max() - 30
    idx = np.where(loud)[0]
    if not len(idx):
        return seg, a
    # islands of sound separated by >= 60 ms of quiet
    islands, st = [], idx[0]
    for p_, q_ in zip(idx[:-1], idx[1:]):
        if q_ - p_ > 6:
            islands.append((st, p_))
            st = q_
    islands.append((st, idx[-1]))
    weak = lambda isl: (isl[1] - isl[0] < 25) and e[isl[0]:isl[1] + 1].max() < e.max() - 15  # noqa: E731
    while len(islands) > 1 and weak(islands[0]):
        islands.pop(0)
    while len(islands) > 1 and weak(islands[-1]):
        islands.pop()
    s0 = max(0, islands[0][0] - 4) * hop
    s1 = min(len(seg), (islands[-1][1] + 10) * hop)
    if s0 or s1 < len(seg):
        print(f"   trimmed {s0 / SR:.2f}s from the head, {(len(seg) - s1) / SR:.2f}s from the tail")
    return seg[s0:s1], a + s0 / SR





def trim_silence(x, thresh_db=-45):
    e = np.abs(x)
    idx = np.where(e > 10 ** (thresh_db / 20))[0]
    a, b = max(0, idx[0] - int(0.03 * SR)), min(len(x), idx[-1] + int(0.08 * SR))
    return x[a:b]


FIRST = 1.3
# the pause before a line (s) where the story needs room; elsewhere Norbert's own pause (0.35..1.1 s)
BEAT = {3: 0.8, 4: 1.0, 11: 0.8, 12: 1.1, 14: 0.7, 15: 0.7, 17: 0.7, 18: 0.6, 21: 0.6, 22: 0.6, 23: 0.8, 25: 1.0, 26: 1.1, 29: 0.7, 31: 0.6, 35: 0.6, 36: 0.9, 38: 0.6, 40: 1.2}

nb = load(HERE / "voice_norbert.mp3")
WN, FN = find_lines(HERE / "voice_norbert.mp3", SCRIPT)
cuts = {i: cut_points(nb, WN, *FN[i]) for i in range(len(SCRIPT))}
nat = {i: float(np.clip(cuts[i][0] - cuts[i - 1][1], 0.35, 1.1)) for i in range(1, len(SCRIPT))}

zira = {}
for i, k in ZIRA.items():
    x, sr = sf.read(HERE / "speaker_lines" / f"{k}.wav", dtype="float32")
    assert sr == SR
    zira[i] = trim_silence(x)


def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


zgain = rms(nb) / rms(np.concatenate(list(zira.values())))
narr = np.zeros(int(160 * SR), np.float32)
spk = np.zeros(int(160 * SR), np.float32)
fade = int(0.015 * SR)
words_out, lines_out = [], []
prev_end = 0.0


def place_words(text, at, seg_len, asr, i, who):
    """Word times for the captions from the recognised words (shifted to where the piece was laid)."""
    if not asr:
        sw = text.split()
        step = seg_len / max(1, len(sw))
        return [{"text": w, "start": round(at + k * step, 3), "end": round(at + (k + 1) * step, 3), "line": i, "voice": who} for k, w in enumerate(sw)]
    cum = np.cumsum([0] + [len(letters(w)) for w, _ in asr])[:-1].astype(float)
    tms = np.array([t for _, t in asr])
    tms = tms - tms[0] + at
    sw = text.split()
    so = np.cumsum([0] + [len(letters(w)) for w in sw])[:-1] * (cum[-1] + len(letters(asr[-1][0]))) / max(1, len(letters(text)))
    starts = np.interp(so, cum, tms)
    end = at + seg_len - 0.05
    return [{"text": w, "start": round(float(st), 3), "end": round(float(starts[k + 1] if k + 1 < len(sw) else end), 3), "line": i, "voice": who} for k, (w, st) in enumerate(zip(sw, starts))]


for i, text in enumerate(SCRIPT):
    gap = FIRST if i == 0 else BEAT.get(i, nat.get(i, 0.6))
    at = prev_end + gap
    end = at
    if i in ZIRA:
        seg = zira[i] * zgain
        seg[:fade] *= np.linspace(0, 1, fade)
        seg[-fade:] *= np.linspace(1, 0, fade)
        s0 = int(at * SR)
        spk[s0:s0 + len(seg)] += seg
        asr = recognize(load_audio(str(HERE / "speaker_lines" / f"{ZIRA[i]}.wav")))
        ws = place_words(text, at, len(seg) / SR, asr, i, "speaker")
        end = max(end, at + len(seg) / SR)
    if i not in ZIRA or i in DOUBLE:
        a0, b = cuts[i]
        seg = nb[int(a0 * SR):int(b * SR)].copy()
        seg, a = trim_fragments(seg, a0)
        seg[:fade] *= np.linspace(0, 1, fade)
        seg[-fade:] *= np.linspace(1, 0, fade)
        s0 = int(at * SR)
        narr[s0:s0 + len(seg)] += seg
        wi, wj = FN[i]
        if i not in ZIRA:
            ws = place_words(text, at + (WN[wi][1] - a), len(seg) / SR - (WN[wi][1] - a), WN[wi:wj + 1], i, "double" if i in DOUBLE else "narrator")
        end = max(end, at + len(seg) / SR)
    words_out += ws
    lines_out.append({"text": text, "start": ws[0]["start"], "end": ws[-1]["end"], "voice": "both" if i == 40 else ("speaker" if i in ZIRA else ("double" if i in DOUBLE else "narrator"))})
    prev_end = end
    print(f"{i:2d} {lines_out[-1]['voice']:8s} {at:6.2f}-{end:6.2f}  {text[:60]}")

n = int((prev_end + 3.0) * SR)
peak = max(np.max(np.abs(narr[:n])), np.max(np.abs(spk[:n])))
sf.write(HERE / "voice_narrator.wav", narr[:n] / peak * 0.89, SR, subtype="PCM_24")
sf.write(HERE / "voice_speaker.wav", spk[:n] / peak * 0.89, SR, subtype="PCM_24")
(HERE / "timings.json").write_text(json.dumps({"duration": round(n / SR, 3), "lines": lines_out, "words": words_out}, indent=1), encoding="utf-8")
print(f"stems {n / SR:.2f}s  zira gain {20 * np.log10(zgain):+.1f} dB")
