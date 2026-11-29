"""Kokoro TTS (kokoro-onnx, CPU): script.json scenes -> one voice-over wav + per-scene timing.

Runs inside the reelkit venv; voice.py calls it.
  python tts.py <script.json> <out_dir> <models_dir> [voice]
Writes <out_dir>/vo.wav and <out_dir>/voice_timing.json.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

src, out, models = sys.argv[1], sys.argv[2], sys.argv[3]
cfg = json.load(open(src, encoding="utf-8"))
v = cfg.get("voice", {})
voice = sys.argv[4] if len(sys.argv) > 4 else v.get("name", "af_heart")
speed, gap_s, pad_s = v.get("speed", 1.0), v.get("gap", 0.6), v.get("tail_pad", 1.5)
# voice prefix picks the language: a = US English, b = UK English (Kokoro v1.0 naming)
lang = v.get("lang") or {"a": "en-us", "b": "en-gb"}.get(voice[0], "en-us")

k = Kokoro(os.path.join(models, "kokoro-v1.0.onnx"), os.path.join(models, "voices-v1.0.bin"))
if voice not in k.get_voices():
    sys.exit(f"unknown voice {voice!r}; available: {', '.join(sorted(k.get_voices()))}")
os.makedirs(out, exist_ok=True)
parts, meta, t, SR = [], [], 0.0, None
scenes = cfg["scenes"]
for i, sc in enumerate(scenes, 1):
    text = sc["text"] if isinstance(sc, dict) else sc
    a, sr = k.create(text, voice=voice, speed=speed, lang=lang)
    SR = SR or sr
    a = np.asarray(a, dtype=np.float32)
    d = len(a) / SR
    meta.append({"scene": i, "start": round(t, 2), "duration": round(d, 2)})
    tail = gap_s if i < len(scenes) else pad_s
    parts += [a, np.zeros(int(tail * SR), dtype=np.float32)]
    t += d + gap_s
    print(f"scene {i}: {d:.1f}s", flush=True)
full = np.concatenate(parts)
sf.write(os.path.join(out, "vo.wav"), full, SR)
total = len(full) / SR
json.dump({"voice": voice, "lang": lang, "speed": speed, "total": round(total, 2), "speech_end": round(t - gap_s, 2), "scenes": meta},
          open(os.path.join(out, "voice_timing.json"), "w"), indent=1)
print(f"TOTAL {total:.1f}s (speech {t - gap_s:.1f}s)", flush=True)
