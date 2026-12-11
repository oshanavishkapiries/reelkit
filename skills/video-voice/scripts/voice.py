#!/usr/bin/env python3
"""Record the voice-over and its word timings, locally on CPU.

  python3 voice.py <slug> [--voice af_heart] [--words-only] [--list-voices]

1. Kokoro TTS -> voice/vo.wav + voice/voice_timing.json   (one chunk per script scene)
2. faster-whisper -> voice/words.json + voice/word_timings.txt
3. sync, so a running Studio picks the new timing up

TTS is not perfectly repeatable: scenes are timed to this take. Re-running replaces it.
"""
import argparse
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402

HERE = Path(__file__).resolve().parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug", nargs="?")
    ap.add_argument("--voice", help="override script.json voice.name for this take")
    ap.add_argument("--words-only", action="store_true", help="re-run only the word timings")
    ap.add_argument("--list-voices", action="store_true")
    ap.add_argument("--engine", choices=("kokoro", "openrouter"),
                    help="TTS engine for this take (default: script.json voice.engine, else kokoro). "
                         "openrouter needs an approved voiceover item: tools/openrouter/openrouter.py")
    a = ap.parse_args()
    v = rk.config().get("voice")
    py = Path(v["python"]) if v else rk.venv_python()
    if not py.exists():
        rk.die("voice tools are not installed. Run the setup skill (skills/setup).")
    models = Path(v["models"]) if v else rk.STATE / "models"
    if a.list_voices:
        code = ("from kokoro_onnx import Kokoro; k = Kokoro(r'%s', r'%s'); print(' '.join(sorted(k.get_voices())))"
                % (models / "kokoro-v1.0.onnx", models / "voices-v1.0.bin"))
        sys.exit(subprocess.run([str(py), "-c", code]).returncode)
    if not a.slug:
        ap.error("slug is required")
    d, s = rk.project(a.slug)
    if not rk.narrated(s):
        rk.die("narration is off in script.json (\"narration\": false): this video has no voice-over. Remove that line to add one.")
    vd = d / "voice"
    vd.mkdir(exist_ok=True)

    engine = a.engine or s.get("voice", {}).get("engine", "kokoro")
    if not a.words_only and engine == "openrouter":
        # cloud voice: openrouter.py refuses unless the user approved a plan with a voiceover item
        rk.say("TTS: OpenRouter (approved voiceover item in projects/<slug>/openrouter/plan.json)")
        r = subprocess.run([sys.executable, str(rk.ROOT / "tools" / "openrouter" / "openrouter.py"), "run", a.slug, "--kind", "voiceover"])
        if r.returncode:
            rk.die("OpenRouter voice-over not made (see above). Plan it with: openrouter.py add <slug> voiceover --model <id> "
                   "--voice <v>, then estimate, ask the user, approve, and re-run this. Already made? Use --words-only.")
    elif not a.words_only:
        rk.say(f"TTS: {len(s['scenes'])} scenes, voice {a.voice or s.get('voice', {}).get('name', 'af_heart')}")
        cmd = [str(py), str(HERE / "tts.py"), str(d / "script.json"), str(vd), str(models)] + ([a.voice] if a.voice else [])
        if subprocess.run(cmd).returncode:
            rk.die("TTS failed (see output above)")
    if not (vd / "vo.wav").exists():
        rk.die("no voice/vo.wav yet; run without --words-only")

    rk.say("word timings (faster-whisper)")
    if subprocess.run([str(py), str(HERE / "words.py"), str(vd / "vo.wav"), str(vd / "words.json"), str(models),
                       (v or {}).get("whisper", "small.en")]).returncode:
        rk.die("word timing failed (see output above)")
    timing = rk.read_json(vd / "voice_timing.json")
    data = rk.read_json(vd / "words.json")
    starts = [x["start"] for x in timing["scenes"]]
    for x in data["words"]:
        x["scene"] = rk.scene_of(x["start"], starts)
    rk.write_json(vd / "words.json", data)
    rk.write_word_doc(d, timing, data["words"])

    f = rk.fmt(s)
    rk.say(f"voice-over {timing['total']:.1f}s (speech {timing['speech_end']:.1f}s), {len(data['words'])} words -> voice/word_timings.txt")
    if timing["speech_end"] > f["max_seconds"]:
        rk.say(f"WARNING: speech is longer than the {f['platform']} cap of {f['max_seconds']}s; shorten the script")
    elif f.get("target_seconds") and abs(timing["total"] - f["target_seconds"]) > max(8, f["target_seconds"] * 0.15):
        rk.say(f"note: target was {f['target_seconds']}s; adjust the script or voice.speed if that matters")
    rk.sync(a.slug)


if __name__ == "__main__":
    main()
