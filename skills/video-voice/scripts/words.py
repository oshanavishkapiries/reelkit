"""faster-whisper word timestamps for the voice-over (CPU, int8).

Runs inside the reelkit venv; voice.py calls it.
  python words.py <vo.wav> <out.json> <models_dir> [model]
Audio is loaded with soundfile and resampled to 16 kHz with numpy, so no ffmpeg/PyAV is needed.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel

wav, out, models = sys.argv[1], sys.argv[2], sys.argv[3]
name = sys.argv[4] if len(sys.argv) > 4 else "small.en"
m = WhisperModel(name, device="cpu", compute_type="int8", download_root=os.path.join(models, "whisper"))
a, sr = sf.read(wav, dtype="float32")
if a.ndim > 1:
    a = a.mean(1)
n = int(len(a) * 16000 / sr)
a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype("float32")
segs, info = m.transcribe(a, word_timestamps=True, vad_filter=False, language="en")
words, sents = [], []
for s in segs:
    sents.append({"text": s.text.strip(), "start": round(s.start, 2), "end": round(s.end, 2)})
    for w in s.words:
        words.append({"word": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)})
    print(f"  {s.end:6.1f}s  {s.text.strip()[:70]}", flush=True)
json.dump({"duration": round(info.duration, 2), "sentences": sents, "words": words}, open(out, "w"), indent=1)
print("WORDS", len(words), flush=True)
