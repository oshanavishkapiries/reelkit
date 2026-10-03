# Runs on Colab. Kokoro TTS: script.json scenes -> one voice-over wav + per-scene timing.
# usage: python3 tts.py <script.json> <out_dir> [voice]
# writes <out_dir>/vo.wav and <out_dir>/voice_timing.json
import json, os, sys

import numpy as np, soundfile as sf
from kokoro import KPipeline

src, out = sys.argv[1], sys.argv[2]
cfg = json.load(open(src))
v = cfg.get("voice", {})
voice = sys.argv[3] if len(sys.argv) > 3 else v.get("name", "af_heart")
speed, gap_s, pad_s = v.get("speed", 1.0), v.get("gap", 0.6), v.get("tail_pad", 1.5)
SR = 24000
# Kokoro picks the language from the voice prefix: a=US English, b=UK English, ...
pipe = KPipeline(lang_code=v.get("lang", voice[0]))
os.makedirs(out, exist_ok=True)
gap = np.zeros(int(gap_s * SR), dtype=np.float32)
parts, meta, t = [], [], 0.0
for i, sc in enumerate(cfg["scenes"], 1):
    text = sc["text"] if isinstance(sc, dict) else sc
    a = np.concatenate([x for _, _, x in pipe(text, voice=voice, speed=speed)]).astype(np.float32)
    d = len(a) / SR
    meta.append({"scene": i, "start": round(t, 2), "duration": round(d, 2)})
    parts += [a, gap] if i < len(cfg["scenes"]) else [a, np.zeros(int(pad_s * SR), dtype=np.float32)]
    t += d + gap_s
    print(f"scene {i}: {d:.1f}s", flush=True)
full = np.concatenate(parts)
sf.write(f"{out}/vo.wav", full, SR)
total = len(full) / SR
json.dump({"voice": voice, "total": round(total, 2), "speech_end": round(t - gap_s, 2), "scenes": meta},
          open(f"{out}/voice_timing.json", "w"), indent=1)
print(f"TOTAL {total:.1f}s (speech {t - gap_s:.1f}s)", flush=True)
