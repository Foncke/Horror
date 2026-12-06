"""Put 1.2 s of silence before the take (the forest and the shadow come first) and shift the word timings to match.
The voice itself is untouched (no trimming, no speed change).

Usage: python projects/pret/prep.py  ->  voice.wav + timings.json
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "tools"))
from ffmpeg_path import ffmpeg  # noqa: E402

LEAD = 1.2
SR = 48000
with tempfile.TemporaryDirectory() as d:
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(HERE / "voice.mp3"), "-ac", "1", "-ar", str(SR), f"{d}/v.wav"], check=True)
    x, _ = sf.read(f"{d}/v.wav", dtype="float32")
x = np.concatenate([np.zeros(int(LEAD * SR), np.float32), x])
sf.write(HERE / "voice.wav", x, SR, subtype="PCM_24")
T = json.loads((HERE / "timings_take.json").read_text(encoding="utf-8"))
for w in T["words"] + T["lines"]:
    w["start"] = round(w["start"] + LEAD, 3)
    w["end"] = round(w["end"] + LEAD, 3)
T["duration"] = round(len(x) / SR, 3)
(HERE / "timings.json").write_text(json.dumps(T, indent=1), encoding="utf-8")
print(f"voice.wav {len(x) / SR:.2f}s (lead {LEAD}s)")
