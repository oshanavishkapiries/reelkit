---
name: video-voice
description: Generate the AI voice-over (local Kokoro TTS) and word-level timings (local faster-whisper) for a reelkit video project. Use when the user asks for the reelkit video-voice step (/reelkit:video-voice in Claude Code), approves a script, changes the script text, or wants a different voice or speed.
argument-hint: "<slug> [--voice <name>]"
---

# reelkit: video-voice

Records `projects/<slug>/voice/`:
- `vo.wav`
- `voice_timing.json` (scene start times)
- `words.json`
- `word_timings.txt` (every spoken word with its start and end; read this when writing scenes)

Everything runs on the local CPU and takes about 30–60 s per minute of speech.
The reelkit root is two folders up from this skill's directory. Run scripts from there.

Skip this step when script.json has `"narration": false` (a music-and-effects video).

## Run

```
python3 skills/video-voice/scripts/voice.py <slug>                    # TTS + word timings + sync
python3 skills/video-voice/scripts/voice.py <slug> --voice am_michael # try another voice for this take
python3 skills/video-voice/scripts/voice.py <slug> --words-only       # redo only the timings
python3 skills/video-voice/scripts/voice.py --list-voices
```

If it says the voice tools are not installed, run the **setup** skill first.

## Cloud voice (OpenRouter, optional and paid)

Kokoro is the default and free. If the user wants another voice (ElevenLabs, Gemini, MiniMax, …) and `.env` has an OpenRouter key:
1. Pick a model and voice: `python3 tools/openrouter/openrouter.py models speech [--search words]`, then `show <model>` for its voices. Play safe: one short `speech` item (`add <slug> speech --text "..." --voice <v> --as sample.mp3`) lets the user hear a voice before paying for the whole script.
2. `python3 tools/openrouter/openrouter.py add <slug> voiceover --model <id> --voice <voice> [--speed 1.0] [--instructions "calm documentary narrator"]`
3. `openrouter.py estimate <slug>`: show the user the cost (priced per character of the script) and the credit left, and ask. After their yes: `openrouter.py approve <slug>`.
4. `python3 skills/video-voice/scripts/voice.py <slug> --engine openrouter` (or set `"engine": "openrouter"` in script.json `voice`). It records each scene through OpenRouter into the same `voice/vo.wav` and `voice_timing.json` Kokoro writes, then makes word timings locally with Whisper as usual.

Changing the script text after approval invalidates it: a new take is a new estimate and a new yes. To redo only the timings, use `--words-only` (free).

## After recording

1. Report the length against the target and the platform cap. If it's far off, offer to:
   - trim or extend the script (the **video-script** skill), or
   - change `voice.speed` in `script.json` (0.9–1.15 still sounds natural) and re-record.
2. Check the key phrases. `voice.py` ends with a sync, which fails if a key's words were not heard. Whisper spells some words its own way, for example a brand name like "BeetleCode" can come out as "Beatle Code".
   - Look the phrase up in `voice/word_timings.txt`.
   - Set `"say"` to exactly what Whisper wrote.
3. Let the user listen: `projects/<slug>/voice/vo.wav`. If Studio is running, the new audio is already loaded.

## Rules

- TTS is not perfectly repeatable, so scene timings belong to this take. Scenes that use `cue('phrase')` follow a new take automatically. Hard-coded seconds don't.
- Any change to the script text needs a new voice-over. Until it's re-recorded, reelkit falls back to draft timing and says so.
- `voice/` lives in the gitignored project folder, like the rest of `projects/`.

Next step: the **video-scenes** skill.
