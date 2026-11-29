---
name: video-render
description: Render the final reelkit video file (MP4/WebM/MOV) to a folder the user chooses. Use when the user asks for the reelkit video-render step (/reelkit:video-render in Claude Code), says the video is done or approved, or asks to export or download the video.
argument-hint: "<slug> [output folder]"
---

# reelkit: video-render

Produces the final video file. This is the only skill that renders a video.
The reelkit root is two folders up from this skill's directory. Run scripts from there.

## 1. Ask before rendering

Ask the user for anything not already given (question tool if your agent has one, otherwise in chat):
- **Output folder** for the video. Suggest `~/Videos/reelkit` or the current folder. This is required.
- **File name.** Default `<slug>.mp4`.
- **Quality:**
  - `high`, the default (CRF 16, for upload)
  - `medium` (smaller)
  - `draft` (quick check)
- **Codec:**
  - `h264` MP4, the default and what every platform accepts
  - `h265`
  - `vp9` (WebM)
  - `prores` (MOV, for further editing)

Also confirm in one line that the user has approved the scenes in Studio. A render takes minutes, so don't start one on unapproved scenes.

## 2. Render

It takes minutes, so run it as a background process if your agent supports that, or ask the user to run it in a terminal:

```
python3 skills/video-render/scripts/render.py <slug> --out "<folder>" [--name <file>] [--quality high] [--codec h264]
```

- It refuses to render without a voice-over. `--allow-draft` renders a silent draft-timing video.
- It also refuses when a scene file is missing.
- Speed is about 1–1.5 s per frame on a laptop CPU: roughly 10–15 min for 30 s of video, and more for heavy effects.
- `--concurrency N` uses more browser tabs on machines with many cores.
- To make it faster, cut costly effects in scenes (big blurs, drop-shadows, the grain filter) or shorten the video.
- Report the progress lines (`Rendered x/y`) when the user asks.

## 3. Deliver

The script ends with `VIDEO <path> (<MB>, <seconds>)`. Tell the user the path, the size and the duration. A duration warning means something is cut; investigate before calling it done.

The working copy stays in `projects/<slug>/build/out/`, which is gitignored like all project files.
