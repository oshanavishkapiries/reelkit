---
name: video-script
description: Plan and write the voice-over script for a new reelkit video by interviewing the user (goal, target platform, aspect ratio, duration, audience, tone, key points). Use when the user asks for the reelkit video-script step (/reelkit:video-script in Claude Code), wants to start a new video or reel, or wants to rewrite an existing video's script.
argument-hint: "[topic]"
---

# reelkit: video-script

Turns an idea into `projects/<slug>/brief.json` (the answers) and `script.json` (what gets spoken).
The reelkit root is two folders up from this skill's directory. Run scripts from there.

## 1. Interview the user

Ask with your agent's question tool if it has one (AskUserQuestion in Claude Code), otherwise in chat. Ask in three or four rounds, not one long form. Skip anything the user already said.

**Round 1: format**
- **Target platform:** Instagram Reels, TikTok, YouTube Shorts, YouTube (landscape), LinkedIn, or square feed. The ids are in `engine/platforms.json`.
- **Duration:** offer 30 s, 60 s, 90 s or custom. Keep it within the platform cap (Reels and Shorts 180 s).
- **Safe area:** ask this for every video, even though it has a default. Platforms cover part of the frame with their own UI (top bar, caption and buttons at the bottom, action rail on the right). Ask: "Keep all elements inside the platform's safe area (recommended for Reels, TikTok and Shorts), or use the full frame?" Pass the answer as `--safe-area on|off`. Off means a thin 40 px edge margin only, so use it for videos that are not for a platform feed (own website, presentation, a background-style video) or when the user wants edge-to-edge visuals.
- **Aspect ratio:** only ask if they want something other than the platform default (9:16 for short-form, 16:9 YouTube, 4:5 LinkedIn).

**Round 2: content**
- **Topic,** and what the viewer should understand or do afterwards (the expectation or goal).
- **Audience:** beginners, practitioners or executives. This sets the jargon level.
- **Tone:** calm explainer, energetic, or story-driven.
- **Must-say points,** facts or examples. Also ask for a call to action (follow, link, product), if any.

**Round 3: branding** (ask for every video, even if the user says nothing about it)
- **Add branding to this video?** Yes or no. If no, skip the rest of this round and don't set `--brand`.
- If yes, ask for the details:
  - **Which brand:** one of the folders in `brands/` (`ls brands/`), or a new one.
  - **New brand:** name, website or handle (for example `@name` or `name.com`), and a logo file (SVG preferred; ask the user for the path). Create `brands/<name>/brand.json` (`name`, `url`, `logo`) and copy the logo to `brands/<name>/logo.svg`. Keep any extra files (PNG logo, notes) in the same folder.
  - **Where it appears:** the outro logo is built in (`brand` + `outro`). A "follow" or website line has to be spoken, so add it to the call to action in the script.
  - **Any other brand material** (colours, product screenshots, photos): ask the user to put them in `projects/<slug>/assets/`. The video-scenes skill uses them.

**Round 4: sound and voice** (offer defaults)
- **Background music:** mood `calm`, `upbeat`, `tech` or `cinematic`, none, or the user's own track (ask for the file). Recommend one that fits the tone. Sound effects (clicks, whooshes, pops) are on by default; ask only if they want them off.
- **Voice:** `af_heart` (US female, default), `am_michael` (US male), `bf_emma` (UK female) or `bm_george` (UK male). Run `python3 skills/video-voice/scripts/voice.py --list-voices` for all of them.
- **Speed:** 1.0 by default. 1.1 suits energetic, 0.95 calm.

The visual style is chosen later in the **video-scenes** skill. If the user already names one, pass `--style`.

## 2. Create the project

```
python3 skills/video-script/scripts/new_project.py "<title>" --platform <id> --duration <sec> \
  [--aspect 9:16] [--safe-area on|off] [--voice af_heart] [--speed 1.0] [--style <id>] [--brand <name>] \
  --brief-json '{"goal": "...", "audience": "...", "tone": "...", "points": ["..."], "cta": "..."}'
```

It prints the slug and the word budget: about 2.6 spoken words per second at speed 1.0.

## 3. Write the script

Replace the placeholder `scenes` in `projects/<slug>/script.json`. One scene is one beat of the video. Each scene becomes one TTS chunk and one `scenes/S<n>.tsx` file.

```jsonc
"scenes": [
  {"text": "Your app is slow because every request hits the database.",
   "keys": ["hits the database",                          // shown when exactly these words are spoken
            {"show": "1 ms", "say": "in a millisecond"},  // different on-screen text
            {"show": "promoted", "at": 12.4}]}            // fixed time in seconds
]
```

Writing rules:
- **Hook first.** Scene 1 is one or two short sentences under about 5 s that state the pain or the surprise.
- **Scene sizes.** 4–10 scenes. Each is 1–3 sentences and 8–40 words about one idea.
- **Write for the ear.** Short sentences, no lists or symbols, spell out numbers the way they are said ("a thousand", not "1,000"). Avoid abbreviations that TTS mispronounces.
- **Keys.** 1–2 per scene, 1–4 words each, the phrases that should pop on screen. There are no subtitles, only keys. `show` or `say` must be words that are actually spoken in that scene.
- **Technologies.** When the video names tools or products (Redis, Docker, React, …), say each one by its common name. The video-scenes skill shows their logos automatically from the local icon pack (`python3 tools/icons/icons.py <name>` tells you whether one exists).
- **Ending.** End with the takeaway, then the call to action if there is one.

Optional fields:
- `"brand": "<name>"` plus `"outro": {"seconds": 3}` ends the video on `brands/<name>/logo.svg`. Use `"outro": {"at": {"say": "phrase"}}` to start the logo on a spoken phrase.
- `projects/<slug>/assets/logo.svg` also works as the logo.

**No narration (music and sound effects only).** If the user wants no voice-over, set `"narration": false` and give every scene its length: `"seconds": 4` or, timed to the music, `"bars": 2` with `"tempo": {"bpm": 120, "beats_per_bar": 4}`. The scene `text` then describes what is on screen (it is not spoken), keys are not used, and there is no video-voice step. Generate the music at the same tempo and length (`sound.py music <slug> --bpm 120 --bars <total bars>`). In scenes, time everything with `beat(n, sceneStart)` from `@rk/theme` instead of `cue()`.

## 4. Check and approve

`python3 skills/video-script/scripts/check_script.py <slug>` reports words and seconds per scene, the estimated total against the target and the platform cap, and broken keys. Fix every `FIX:` line.

Then show the user the script as a numbered list of scenes with their keys, plus the estimated length, and ask for approval or changes. Iterate until they approve.

Next step: the **video-voice** skill. The user can also start the **video-scenes** skill right away on draft timing.
