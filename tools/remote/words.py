# Runs on Colab. faster-whisper word timestamps for the voice-over.
# usage: python3 words.py <vo.wav> <out.json> [model]
# CPU int8 on purpose: Colab's CUDA image lacks libcublas.so.12 for ctranslate2, and
# small.en on CPU takes ~1-2 min for a 3 min voice-over. Audio is loaded with soundfile
# because faster-whisper's PyAV decoder breaks on Colab's av version.
import json, sys

import numpy as np, soundfile as sf
from faster_whisper import WhisperModel

wav, out = sys.argv[1], sys.argv[2]
m = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else "small.en", device="cpu", compute_type="int8")
a, sr = sf.read(wav, dtype="float32")
if a.ndim > 1:
    a = a.mean(1)
n = int(len(a) * 16000 / sr)
a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype("float32")
segs, info = m.transcribe(a, word_timestamps=True, vad_filter=False)
words, sents = [], []
for s in segs:
    sents.append({"text": s.text.strip(), "start": round(s.start, 2), "end": round(s.end, 2)})
    for w in s.words:
        words.append({"word": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)})
json.dump({"duration": round(info.duration, 2), "sentences": sents, "words": words}, open(out, "w"), indent=1)
print("WORDS", len(words))
