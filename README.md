# reelkit

BeetleCode's pipeline for short-form explainer reels. It turns a script into an AI voice-over, then word timings, then Remotion motion graphics, then a 9:16 MP4. Heavy work runs on Google Colab.

```bash
./rk new my-topic --title "My topic"     # scaffold
# edit projects/my-topic/script.json
./rk voice my-topic && ./rk words my-topic
# write projects/my-topic/scenes/S1.tsx ... (see voice/word_timings.txt)
./rk stills my-topic 3 12 25 40           # review stills
./rk render my-topic                      # full render, ~1.2 s per frame
./rk down                                 # delete the Colab VM
```

Setup (Colab CLI, authentication, configuration, troubleshooting): **[USER_GUIDE.md](USER_GUIDE.md)**.
Full workflow, conventions and gotchas: **[PLAYBOOK.md](PLAYBOOK.md)**.
For Claude Code: the `make-reel` skill (`skill/SKILL.md`, linked into `~/.claude/skills/make-reel`).

Requirements on this machine:
- Python 3
- the `colab` CLI, logged in

Nothing else is needed. Node, Remotion, Kokoro and Whisper are all installed on Colab automatically.
