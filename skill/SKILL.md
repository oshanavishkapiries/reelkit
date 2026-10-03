---
name: make-reel
description: Create a short-form (TikTok/Reels/Shorts) explainer video with AI voice-over and Remotion motion graphics, rendered on Google Colab, using the reelkit toolkit. Use when the user wants a new reel/short video, wants to change or re-render an existing one, or asks about the video pipeline.
argument-hint: "topic or project slug"
---

# make-reel

The toolkit lives at `/home/ubuntu/video/reelkit`. **Read `PLAYBOOK.md` there first.** It covers:
- the layout
- every command
- the script.json format
- the scene-writing rules
- the Colab gotchas

Finished example: `projects/primary-replica` (script.json and scenes/S1–S8.tsx). Reuse its patterns and components.

## Hard rules

- Heavy work (TTS, Whisper, npm, Remotion) runs on **Google Colab via `rk`**, never on this VPS.
- The user's style:
  - minimal and clean, on a matte black background
  - brand red only as an accent
  - no subtitles; handwritten key phrases only
  - handwritten font for explanations, Roboto for technical/UI text
  - large elements that read well on a phone
  - the video ends on the centred logo only
  - length at most 3:00
  - also check the `feedback_reel-style` memory if it exists
- **Show review stills, then wait for the user's explicit approval before the full render**, which takes about 2 h.
- Keep the user updated on status and on the decisions you make (the user writes in casual Sinhala mixed with English; reply the same way).

## Flow

1. **Agree the topic, then write `script.json`.** Use `rk new <slug>` first.
   - Hook, problem, idea, one concrete example, benefits, caveats, recap.
   - About 430–470 words fills 3:00 at af_heart speed 1.0.
2. **Generate voice and timings.** Run `rk voice <slug>`, then `rk words <slug>`. Read `voice/word_timings.txt`.
3. **Write the scenes.** Write `scenes/S<n>.tsx`, one per script scene, timed with `cue('spoken words')`. Add key phrases to `script.json`.
4. **Review stills.**
   - Run `rk stills <slug> <6–8 times across all scenes>`, open `build/review/sheet*.jpg`, fix, and repeat.
   - Send the stills with SendUserFile and wait for approval.
5. **Render.**
   - Run `rk render <slug>` with `run_in_background`.
   - When it finishes, check the duration and send `build/out/<slug>.mp4`.
6. **Clean up.** When the user is done, run `rk down`. Optionally commit the project to git.

Long `rk` commands (voice, words, stills, render) should run in the background. They poll Colab and print progress. Re-running a command attaches to a job that is still running; it never starts a duplicate.
