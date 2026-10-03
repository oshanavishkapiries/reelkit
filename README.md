```text
██████╗ ███████╗███████╗██╗     ██╗  ██╗██╗████████╗
██╔══██╗██╔════╝██╔════╝██║     ██║ ██╔╝██║╚══██╔══╝
██████╔╝█████╗  █████╗  ██║     █████╔╝ ██║   ██║
██╔══██╗██╔══╝  ██╔══╝  ██║     ██╔═██╗ ██║   ██║
██║  ██║███████╗███████╗███████╗██║  ██╗██║   ██║
╚═╝  ╚═╝╚══════╝╚══════╝╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝
```

<p align="center"><b>Script in. Vertical explainer video out.</b><br>
AI voice-over &middot; word-level timing &middot; Remotion motion graphics &middot; rendered on free Google Colab</p>

<p align="center">
<img alt="format" src="https://img.shields.io/badge/format-9%3A16%20%C2%B7%201080%C3%971920%20%C2%B7%2030fps-111?style=flat-square">
<img alt="remotion" src="https://img.shields.io/badge/Remotion-4.0.250-fa0913?style=flat-square">
<img alt="tts" src="https://img.shields.io/badge/TTS-Kokoro-333?style=flat-square">
<img alt="whisper" src="https://img.shields.io/badge/timing-faster--whisper-333?style=flat-square">
<img alt="runs on" src="https://img.shields.io/badge/runs%20on-Google%20Colab-f9ab00?style=flat-square">
</p>

---

## What is this?

**reelkit** is a small, scriptable pipeline that turns a written script into a finished short-form video (TikTok, Instagram Reels, YouTube Shorts, LinkedIn) of up to 3 minutes. You write the script and the scenes. The toolkit does the rest:

1. **Voice-over**: Kokoro text-to-speech reads each scene.
2. **Word timings**: faster-whisper timestamps every spoken word, so animations and key phrases land exactly when the words are said.
3. **Motion graphics**: a [Remotion](https://www.remotion.dev) (React) engine draws the scenes on a matte-black, minimal canvas. It ships with a component library of database cylinders, flow lines, phone mock-ups, chips and cards.
4. **Review stills**: render a handful of frames in about a minute and inspect them before committing to a long render.
5. **Final render**: a single `rk render` produces the MP4.

All the heavy work (TTS, Whisper, `npm install`, Chrome and Remotion rendering) runs on **Google Colab**, driven from your terminal by the official `colab` CLI. Your own machine only edits files and runs the `rk` command, so a small VPS or a laptop is enough. No GPU is required.

It was built to produce BeetleCode's knowledge-sharing reels. The first video, [`projects/primary-replica`](projects/primary-replica), explains the primary&ndash;replica database pattern in 3:00.

## Why you might want it

- **Reproducible.** The script, scenes, brand and voice take are all text files in git. The video can be rebuilt on any machine.
- **Synced to the voice.** Scenes use `cue('spoken words')` instead of hard-coded seconds, so re-recording the voice-over keeps everything in step.
- **Phone-first design.** A 9:16 frame with a built-in platform safe area, large type and a minimal style: no subtitles, only handwritten key phrases.
- **Cheap.** Free Colab is enough. A 3-minute video takes about 2 hours of unattended rendering.
- **Agent-friendly.** Every step is a CLI command with detached, resumable jobs. A `make-reel` skill is included for Claude Code.

## How it works

```text
  script.json ──► rk voice ──► vo.wav + scene timing ──► rk words ──► word timestamps
                                                                         │
  scenes/S1..Sn.tsx  (React, timed with cue("spoken words")) ◄───────────┘
        │
        ▼
   rk sync ─► assembled Remotion project ─► rk stills ─► contact sheets (review)
                                          └► rk render ─► build/out/<slug>.mp4
```

```text
 Your machine                                Google Colab VM (temporary)
 ────────────                                ───────────────────────────
 ./rk  ── colab CLI (your Google login) ──►  Kokoro TTS · faster-whisper
 projects/<slug>/…                           Node · Chrome · Remotion
        ◄── downloads (voice, stills, MP4) ─  logs & node_modules cache
```

## Quick start

```bash
# 0. one-time: install the Colab CLI and sign in (see USER_GUIDE.md)
uv tool install google-colab-cli
colab sessions                            # first run opens the Google sign-in

# 1. get the repo
git clone https://github.com/oshanavishkapiries/reelkit.git && cd reelkit

# 2. create a video
./rk new my-topic --title "My topic"      # scaffold from the template
$EDITOR projects/my-topic/script.json     # write scenes + key phrases
./rk voice my-topic                       # Kokoro voice-over   (Colab)
./rk words my-topic                       # word timestamps     (Colab)
# write projects/my-topic/scenes/S1.tsx … Sn.tsx, timed with cue("…")
./rk stills my-topic 2 9 20 35 --safe     # preview frames, safe area outlined
./rk render my-topic                      # final MP4, ~1.2 s per frame
./rk down                                 # delete the Colab VM
```

The finished video is written to `projects/my-topic/build/out/my-topic.mp4`.

## The `rk` command

| Command | What it does |
|---|---|
| `rk new <slug> [--brand B] [--title T]` | Scaffold `projects/<slug>` with a starter script and two example scenes |
| `rk voice <slug> [--voice V]` | Kokoro TTS: one chunk per scene, written to `voice/vo.wav` and `voice/voice_timing.json` |
| `rk words <slug>` | faster-whisper word timestamps: `voice/words.json` and a readable `voice/word_timings.txt` |
| `rk sync <slug>` | Local. Resolves key phrases and the outro to times, checks scene counts, and assembles `build/remotion/` |
| `rk stills <slug> <sec>... [--safe] [--pngs]` | Render review frames on Colab and download contact sheets |
| `rk render <slug> [--detach \| --download-only]` | Full render on Colab, then download and verify the MP4 |
| `rk status`, `rk jobs [--kill]`, `rk log <job>` | See sessions and jobs, stop jobs, read job logs |
| `rk down [--all]` | Stop the Colab session(s). The VM and its files are deleted |

Long commands run **detached** on Colab and are safe to re-run: if a job is already running, `rk` re-attaches to it instead of starting a duplicate.

## Anatomy of a project

```text
projects/<slug>/
├── script.json      voice settings, scene texts, key phrases, outro        (you write)
├── scenes/S1.tsx …  one React component per script scene                   (you write)
├── assets/          extra images or files, served from public/             (optional)
├── voice/           vo.wav, voice_timing.json, words.json, word_timings.txt (generated, committed)
└── build/           assembled Remotion project, review sheets, final MP4   (generated, git-ignored)
```

A trimmed `script.json`:

```jsonc
{
 "title": "Primary–Replica databases",
 "brand": "beetlecode",
 "voice": {"name": "af_heart", "speed": 1.0, "gap": 0.6, "tail_pad": 1.5},
 "max_seconds": 180,
 "outro": {"at": {"say": "At Beatle Code", "offset": -0.18}},
 "scenes": [
  {"text": "Imagine your app goes viral overnight. Thousands of users, every second.",
   "keys": ["thousands of users"]}
 ]
}
```

A scene follows the voice instead of fixed seconds:

```tsx
export const S1: React.FC = () => {
  const t = useT();
  const a = cue('thousands of users');           // when those words are spoken
  return (
    <>
      <At x={CX} y={520}><Title t={t} a={0.1} text="Your app goes viral" accent={['viral']} /></At>
      <At x={CX} y={900} s={pop(t, a)}><IconBadge icon={Smartphone} size={150} /></At>
    </>
  );
};
```

## Look and feel

- **Format:** 1080&times;1920 at 30 fps. The safe area keeps content clear of each platform's own buttons and captions.
- **Style:** matte black with fine grain, white and grey content, one brand accent colour used sparingly.
- **Type:** a handwritten font (Caveat) for titles, key phrases and explanations. A clean sans (Roboto) for technical and UI elements such as labels, chips, queries and phone screens.
- **No subtitles.** Only short handwritten key phrases appear, with a hand-drawn underline, when the important words are spoken.
- **Ending:** the video finishes on the centred brand logo only.

Colours, fonts, logo and key-phrase placement all live in [`brands/<name>/brand.json`](brands/beetlecode/brand.json). Copy the folder to create a new brand.

## Documentation

| Document | Read it for |
|---|---|
| **[USER_GUIDE.md](USER_GUIDE.md)** | Installing the Colab CLI, **Google authentication**, every configuration field, running the pipeline, troubleshooting |
| **[PLAYBOOK.md](PLAYBOOK.md)** | The complete workflow, scene-writing rules, review and approval loop, and Colab gotchas. Written so a person or an AI agent can pick the work up cold. |
| [`skill/SKILL.md`](skill/SKILL.md) | The `make-reel` skill for Claude Code |

## Repository layout

```text
reelkit/
├── rk                     CLI entry point
├── tools/
│   ├── reelkit.py         orchestrator (Colab sessions, jobs, code generation)
│   └── remote/            scripts that run on Colab: job runner, TTS, Whisper, contact sheets
├── template/              the Remotion engine shared by every project
│   ├── src/lib.tsx        components and timing helpers
│   └── example-scenes/    starter scenes copied by `rk new`
├── brands/<name>/         brand.json, logo and reference material
├── projects/<slug>/       one folder per video
└── skill/                 Claude Code skill
```

## Requirements

- Linux or macOS (the Colab CLI does not support Windows; use WSL)
- Python 3.10+ and git
- [`google-colab-cli`](https://pypi.org/project/google-colab-cli/) and a Google account (free Colab works)

Node.js, Remotion, Kokoro and faster-whisper are installed on the Colab VM automatically. Nothing else is needed locally.

## Good to know

- A 3:00 render at 30 fps (5,400 frames) takes about **1 h 50 min** on the free 2-CPU Colab VM. A T4 GPU did not make it faster in testing, because Chrome frame capture and encoding are CPU-bound. Preview with `rk stills` first.
- Colab VMs are temporary. `rk` downloads everything you need into the repo, and `rk down` deletes the VM.
- Your Colab login token (`~/.config/colab-cli/token.json`) is a secret. It is never stored in this repo.
- Whisper spells some names its own way. The first example hears "BeetleCode" as "Beatle Code". Check `voice/word_timings.txt` when matching key phrases.

## Credits

Built with [Remotion](https://www.remotion.dev), [Kokoro](https://github.com/hexgrad/kokoro) text-to-speech, [faster-whisper](https://github.com/SYSTRAN/faster-whisper), [Lucide](https://lucide.dev) icons, Google Fonts (Caveat, Roboto) and the [Colab CLI](https://pypi.org/project/google-colab-cli/).

Made at [BeetleCode](https://beetlecode.com). The BeetleCode name and logo in `brands/beetlecode/` belong to BeetleCode (PVT) LTD.
