"""Join the two takes into the dialogue track.

Luca is Jack; Tobias is Mike, and Tobias's take is also the voice outside (mix.py treats those lines). Both takes read
the WHOLE guide aloud: speaker names ("Jack", "Mike", "Voice"), every stage direction ("the flashlight dies", "cut to
black", "never camp alone"...). So each line is found in its take by speech recognition (the run of recognised words
that best matches the line), and cut in the silence just before its first word and just after its last one; nothing
in between is touched, nothing outside it is kept. Lines are paced by the story (GAP), not by the takes (which left dead
air where they read directions), and Tobias is level-matched to Luca. The
captions come from each line's recognised words (spread over the script's words), tagged with the speaker.

Version 2: Luca narrates (Jack tells the story); see guide_v2.md. The first version is in v1/.

Usage: python projects/tent/join_voices.py  ->  voice.wav + timings.json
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

SR = 44100
SPEAKER = {0: "mike", 1: "jack", 2: "voice", 3: "voice", 4: "jack", 5: "voice", 6: "mike", 7: "jack", 8: "mike"}
TAKE = {"jack": "luca", "mike": "tobias", "voice": "tobias"}
SCRIPT = [s.strip() for s in (HERE / "script.txt").read_text(encoding="utf-8").split("\n\n") if s.strip()]
letters = lambda s: re.sub(r"[^a-z]", "", s.lower())  # noqa: E731


def load(path):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", str(SR), f"{d}/a.wav"], check=True)
        x, _ = sf.read(f"{d}/a.wav", dtype="float32")
    return x


def frames_db(x, hop):
    n = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)


def find_lines(take, texts):
    """For each text (in reading order): the (first, last) recognised word in this take that matches it best."""
    words = recognize(load_audio(str(HERE / f"voice_{take}.mp3")))
    found, lo = [], 0
    for text in texts:
        target = letters(text)
        best = (-1.0, 0, 0)
        for i in range(lo, min(len(words), lo + 60)):
            s = ""
            for j in range(i, min(len(words), i + 30)):
                s += letters(words[j][0])
                r = difflib.SequenceMatcher(None, target, s).ratio()
                if r > best[0] + 1e-9 or (abs(r - best[0]) < 1e-9 and j - i < best[2] - best[1]):
                    best = (r, i, j)
        r, i, j = best
        assert r > 0.8, (take, text, r, " ".join(w for w, _ in words[i:j + 1]))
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


# Version 2 (the owner's first-person script, 2026-12-03): Jack tells the story, so Luca narrates; Tobias is Mike, the
# voice outside and the last whisper. Left out: the spoken "Knock. Knock. Knock." (real knocks instead) and "Then he
# whispered" after "Mike grabbed my arm." (the owner's choice: the voice comes from outside). Narration = words line 100+k.
NARRATION = [
    "We went camping in the middle of the forest, just me and my best friend Mike.",  # 0
    "Before going to sleep, Mike told me something strange. He said:",  # 1
    "I laughed and went to sleep.",  # 2
    "But at exactly three in the morning, I heard three knocks.",  # 3
    "I whispered:",  # 4
    "Then a strange voice whispered:",  # 5
    "I froze. Nobody knew we were camping here. Then the voice said:",  # 6
    "My blood ran cold. I slowly turned toward Mike and whispered:",  # 7
    "Mike grabbed my arm.",  # 8
    "I couldn't breathe. I slowly turned my flashlight toward Mike, who was lying right next to me. He was smiling. His eyes were completely black.",  # 9
    "Then he whispered:",  # 10
    "The flashlight suddenly went out.",  # 11
    "The next morning, police found our empty tent, but they also found my phone. On the last recording you could hear me screaming:",  # 12
    "Then another voice whispered:",  # 13
]
# reading order, and the pause before each item (s): natural by default, room where the story needs it (cues.ts)
SEQ = [
    ("n", 0, 0.5),
    ("n", 1, 0.7),
    ("l", 0, 0.4),
    ("n", 2, 0.8),
    ("n", 3, 3.0),   # the watcher in the trees, then night: 3:00 AM
    ("n", 4, 2.6),   # the three knocks land in this pause
    ("l", 1, 0.35),
    ("n", 5, 1.4),   # Mike wakes
    ("l", 2, 0.45),
    ("n", 6, 0.8),
    ("l", 3, 0.45),
    ("n", 7, 1.0),   # the shape passes along the wall
    ("l", 4, 0.35),
    ("n", 8, 1.2),
    ("l", 5, 1.1),   # Mike's hand on his arm; the hand presses into the wall outside
    ("n", 9, 1.4),
    ("n", 10, 1.7),  # the eyes: the loudest hit rings out first
    ("l", 6, 0.4),
    ("n", 11, 0.7),
    ("n", 12, 2.6),  # black, the scream in the dark; THE NEXT MORNING
    ("l", 7, 0.5),
    ("n", 13, 1.0),
    ("l", 8, 2.6),   # 2+ s of complete silence before the last whisper (owner's note)
]
TEXT = lambda kind, k: NARRATION[k] if kind == "n" else SCRIPT[k]  # noqa: E731
WHO = lambda kind, k: "narrator" if kind == "n" else SPEAKER[k]  # noqa: E731
TAKE["narrator"] = "luca"

A = {k: load(HERE / f"voice_{k}.mp3") for k in ("luca", "tobias")}
W, F, cuts = {}, {}, {}
for k in A:
    items = [(kind, i) for kind, i, _ in SEQ if TAKE[WHO(kind, i)] == k]
    W[k], found = find_lines(k, [TEXT(kind, i) for kind, i in items])
    F.update({(kind, i): f for (kind, i), f in zip(items, found)})
    cuts.update({(kind, i): cut_points(A[k], W[k], *f) for (kind, i), f in zip(items, found)})


def rms(x):
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud ** 2)))


gain = {"luca": 1.0, "tobias": rms(A["luca"]) / rms(A["tobias"])}
out = np.zeros(int(150 * SR), np.float32)
fade = int(0.015 * SR)
words_out, lines, narr = [], {}, {}
prev_end = 0.0
for kind, i, gap in SEQ:
    who = WHO(kind, i)
    take = TAKE[who]
    a0, b = cuts[(kind, i)]
    seg = A[take][int(a0 * SR):int(b * SR)] * gain[take]
    seg, a = trim_fragments(seg, a0)
    seg[:fade] *= np.linspace(0, 1, fade)
    seg[-fade:] *= np.linspace(1, 0, fade)
    at = prev_end + gap + (a - a0)
    s0 = int(at * SR)
    out[s0:s0 + len(seg)] += seg
    prev_end = at + len(seg) / SR
    # caption times: the script's words spread over the recognised words' times (by letter position), shifted to here
    wi, wj = F[(kind, i)]
    asr = W[take][wi:wj + 1]
    cum = np.cumsum([0] + [len(letters(w)) for w, _ in asr])[:-1].astype(float)
    tms = np.array([t for _, t in asr]) + (at - a)
    tms[0] = max(tms[0], at)
    text = TEXT(kind, i)
    sw = text.split()
    so = np.cumsum([0] + [len(letters(w)) for w in sw])[:-1] * (cum[-1] + len(letters(asr[-1][0]))) / max(1, len(letters(text)))
    starts = np.interp(so, cum, tms)
    seg_end = at + len(seg) / SR - 0.05
    li = i if kind == "l" else 100 + i
    ws = [{"text": w, "start": round(float(st), 3), "end": round(float(starts[k + 1] if k + 1 < len(sw) else seg_end), 3), "line": li, "voice": who} for k, (w, st) in enumerate(zip(sw, starts))]
    words_out += ws
    entry = {"text": text, "start": ws[0]["start"], "end": ws[-1]["end"], "voice": who}
    (lines if kind == "l" else narr)[i] = entry
    print(f"{kind}{i:<2d} {who:8s} {a:6.2f}-{b:6.2f} -> {at:6.2f}-{prev_end:6.2f}  [{' '.join(w for w, _ in asr)}]")
out = out[: int((prev_end + 3.0) * SR)]
out *= 10 ** (-1 / 20) / np.max(np.abs(out))
sf.write(HERE / "voice.wav", out, SR, subtype="PCM_24")
T = {"duration": round(len(out) / SR, 3), "lines": [lines[i] for i in range(len(SCRIPT))], "narration": [narr[i] for i in range(len(NARRATION))], "words": sorted(words_out, key=lambda w: w["start"])}
(HERE / "timings.json").write_text(json.dumps(T, indent=1), encoding="utf-8")
print(f"voice.wav {len(out) / SR:.2f}s  tobias {20 * np.log10(gain['tobias']):+.1f} dB")
