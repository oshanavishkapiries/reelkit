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
