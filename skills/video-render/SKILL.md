---
name: video-render
description: Render the final reelkit video file (MP4/WebM/MOV), plus its thumbnail, to a folder the user chooses. Use when the user asks for the reelkit video-render step (/reelkit:video-render in Claude Code), says the video is done or approved, or asks to export or download the video.
argument-hint: "<slug> [output folder]"
---

# reelkit: video-render

Produces the final video file and, automatically, its thumbnail. This is the only skill that renders a video.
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

- **Where to render**, only when Lambda is set up: run `python3 tools/lambda/lambda_render.py status` (exit 0 and `READY` = set up). If it is ready, ask: **local** (free, on this machine, minutes) or **AWS Lambda** (fast, about a minute for a few minutes of video, billed by AWS per use, usually cents or free-tier). If it isn't set up, render locally and don't ask; mention Lambda only if the user asks for a faster render.

Also confirm in one line that the user has approved the scenes in Studio. A render takes minutes, so don't start one on unapproved scenes.

## 2. Thumbnail (the agent designs it, before rendering)

Every render also makes a thumbnail: one image with the video's exact size (same aspect ratio, so 1080×1920 for a Reel, 1920×1080 for YouTube) and the video's style (background, fonts, colours). `render.py` renders it automatically next to the video as `<name>-thumbnail.png`. Without any work from you it uses an automatic layout (the video title, fitted large). **Do better: design it.**

1. Look at what the automatic one gives: `python3 skills/video-render/scripts/thumbnail.py <slug> --preview` writes `projects/<slug>/build/thumbnail/preview.png`. Open it as an image.
2. Set the content in `script.json` `"thumbnail"` (all optional):
   - `title`: a short, punchy line (3-7 words; the video title is the default)
   - `accent`: words shown as highlighted chips
   - `kicker`: a small label above
   - `subtitle`: a line under the title
   - `image`: a photo or screenshot in `assets/`
   - `icons`: tech logo names (`tools/icons/icons.py`)
   - `logo`: `false` to hide the brand logo
   - `at`: video seconds, for reusing time-based scene pieces
3. For a custom design, run `python3 skills/video-render/scripts/thumbnail.py <slug> --scaffold`. It creates `projects/<slug>/thumbnail/Thumbnail.tsx`, which replaces the automatic one. Build it from the pieces in `engine/src/thumbnail.tsx` (`ThumbTitle`, `ThumbImage`, `ThumbIcons`, `ThumbLogo`, `ThumbScrim`) and anything in the tool library, following `styles/<id>/guidelines.md`. The Thumbnail is also in Studio's composition list.
   - It is a poster, not a scene: big, few elements, readable at 160 px wide, one clear focal point.
   - Use only `C.*` colours, `W`/`H` instead of fixed sizes, and keep content inside `thumbBox()`, because feeds crop covers (a 9:16 cover shows as 3:4 in a profile grid).
   - Images you can't find: ask the user, like for scenes.
4. Review loop, as for scenes: `--preview`, look at the PNG, fix overlaps, clipping, small text and imbalance, and look again (up to 4 rounds). Check every aspect ratio the video has.
5. Show the user the preview and ask whether to keep it or change it. The final image is rendered at full size by step 3.

## 3. Render

It takes minutes, so run it as a background process if your agent supports that, or ask the user to run it in a terminal:

```
python3 skills/video-render/scripts/render.py <slug> --out "<folder>" [--name <file>] [--quality high] [--codec h264] [--thumbnail-format png|jpg] [--no-thumbnail]
```

- It refuses to render without a voice-over. `--allow-draft` renders a silent draft-timing video.
- It also refuses when a scene file is missing.
- Speed is about 1–1.5 s per frame on a laptop CPU: roughly 10–15 min for 30 s of video, and more for heavy effects.
- `--concurrency N` uses more browser tabs on machines with many cores.
- To make it faster, cut costly effects in scenes (big blurs, drop-shadows, the grain filter) or shorten the video.
- The thumbnail renders first (seconds), so a broken thumbnail shows up before the long video render. If it fails, the video render still continues (fix it, then run `thumbnail.py <slug> --out "<folder>"`). `--thumbnail-format jpg` gives a smaller file; YouTube thumbnails must be under 2 MB, and `render.py` warns when they aren't.
- Report the progress lines (`Rendered x/y`) when the user asks.

**On AWS Lambda** (only if the user chose it in step 1): add `--on lambda` to the same command.
- The scenes are uploaded as a temporary site to the S3 bucket, rendered by many Lambda functions in parallel, and the finished file is **downloaded to the output folder** like a local render.
- Then the script **deletes the render and the site from S3** automatically, also when the render fails. Renders carry a 1-day expiry as a safety net. `--keep-s3` keeps them (only for debugging).
- `--concurrency N` here means parallel functions. Without it the script stays under the account limit (new AWS accounts: 10).
- The thumbnail still renders locally (seconds).
- The script prints `LAMBDA cost $… (n functions, …s on AWS), S3 cleaned (… MB deleted)`: tell the user the cost.
- If a render was interrupted (Ctrl+C, network), run `python3 tools/lambda/lambda_render.py cleanup` to delete what is left in S3. If Lambda fails, the local render still works: drop `--on lambda`.

## 4. Deliver

The script ends with `VIDEO <path> (<MB>, <seconds>)` and `THUMBNAIL <path> (<MB>, <width>x<height>)`. Tell the user both paths, the video's size and duration and the thumbnail's dimensions. A duration warning means something is cut; investigate before calling it done.

The working copy stays in `projects/<slug>/build/out/`, which is gitignored like all project files.
