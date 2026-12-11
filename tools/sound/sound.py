#!/usr/bin/env python3
"""Make the video's sound: sound effects and background music. Fully local, no downloads, no licences.

  python3 sound.py sfx [--list]                      build the sound-effect library (.reelkit/sfx/*.wav)
  python3 sound.py music <slug> --mood calm|upbeat|tech|cinematic [--bpm N] [--bars N] [--key A]
                                                     write projects/<slug>/assets/music.wav (a seamless loop)

Effects are synthesised with numpy, so they are original and free to use. The music is simple
generated background (pads, bass, plucks, soft drums); for a richer track put your own file at
projects/<slug>/assets/music.mp3 (or .wav/.m4a/.ogg) and it is used instead.
"""
import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))
import rk  # noqa: E402

try:
    import numpy as np
    import soundfile as sf
except ImportError:  # system python without numpy/soundfile: re-run in the reelkit venv (setup installs both there)
    _py = rk.venv_python()
    if not _py.exists() or Path(sys.prefix).resolve() == (rk.STATE / "venv").resolve():
        rk.die("numpy and soundfile are missing. Run the setup skill (python3 skills/setup/scripts/setup.py).")
    os.execv(str(_py), [str(_py), str(Path(__file__).resolve()), *sys.argv[1:]])

SR = 44100
RNG = np.random.default_rng(7)


# ---------------------------------------------------------------- building blocks
def t_(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, attack=0.002, decay=0.1):
    """fast attack, exponential decay"""
    x = np.arange(n) / SR
    a = np.minimum(1, x / max(attack, 1e-4))
    return a * np.exp(-x / max(decay, 1e-4))


def sine(freq, sec, decay=0.1, attack=0.002):
    t = t_(sec)
    f = freq if np.ndim(freq) else np.full_like(t, freq)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), attack, decay)


def noise(sec):
    return RNG.uniform(-1, 1, int(SR * sec))


def lowpass(x, cutoff):
    """one-pole low pass; cutoff in Hz, scalar or per-sample array"""
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = 1 - np.exp(-2 * np.pi * c / SR)
    y = np.empty_like(x)
    s = 0.0
    for i in range(len(x)):
        s += a[i] * (x[i] - s)
        y[i] = s
    return y


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def place(buf, x, at):
    i = int(at * SR)
    n = max(0, min(len(x), len(buf) - i))
    if n:
        buf[i:i + n] += x[:n]
    return buf


def mix(*xs):
    """sum signals of different lengths"""
    out = np.zeros(max(len(x) for x in xs))
    for x in xs:
        out[:len(x)] += x
    return out


def norm(x, peak=0.8):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def fade(x, ms=8):
    n = min(len(x) // 2, int(SR * ms / 1000))
    if n:
        x[:n] *= np.linspace(0, 1, n)
        x[-n:] *= np.linspace(1, 0, n)
    return x


# ---------------------------------------------------------------- sound effects
def sfx_click():
    x = np.zeros(int(SR * 0.12))
    place(x, highpass(noise(0.01), 1500) * env(int(SR * 0.01), 0.0005, 0.002), 0)
    place(x, sine(2300, 0.06, 0.012, 0.0005) * 0.6, 0.0)
    place(x, sine(900, 0.08, 0.02, 0.0005) * 0.4, 0.004)
    return x


def sfx_tap():
    f = np.linspace(220, 110, int(SR * 0.12))
    return sine(f, 0.12, 0.035) + 0.2 * highpass(noise(0.12), 2500) * env(int(SR * 0.12), 0.0005, 0.006)


def sfx_pop():
    f = np.linspace(380, 1100, int(SR * 0.14)) ** 1.0
    return sine(f, 0.14, 0.04, 0.003)


def sfx_whoosh(sec=0.6, lo=300, hi=4500):
    n = int(SR * sec)
    p = np.linspace(0, 1, n)
    bell = np.sin(np.pi * p) ** 2
    cut = lo + (hi - lo) * bell
    return lowpass(noise(sec), cut) * bell


def sfx_swell(sec=0.8):
    """airy reverse-cymbal rise that stops dead at the end: play it so the end lands on the cut"""
    p = np.linspace(0, 1, int(SR * sec))
    x = highpass(noise(sec), 2500) * p ** 3 + lowpass(noise(sec), 1200) * p ** 4 * 0.4
    n = int(SR * 0.012)
    x[-n:] *= np.linspace(1, 0, n)
    return x


def sfx_swipe():
    return sfx_whoosh(0.28, 600, 7000)


def sfx_ding():
    x = np.zeros(int(SR * 0.9))
    for f, sec, dec, g in ((1318.5, 0.9, 0.22, 0.8), (2637, 0.7, 0.12, 0.25), (3951, 0.4, 0.06, 0.1)):
        place(x, sine(f, sec, dec) * g, 0)
    return x


def sfx_success():
    x = np.zeros(int(SR * 1.1))
    for i, f in enumerate((523.25, 659.25, 783.99, 1046.5)):
        place(x, mix(sine(f, 0.6, 0.16) * 0.7, sine(f * 2, 0.4, 0.07) * 0.2), i * 0.09)
    return x


def sfx_error():
    x = np.zeros(int(SR * 0.45))
    for i in range(2):
        t = t_(0.17)
        place(x, np.sign(np.sin(2 * np.pi * 150 * t)) * 0.35 * env(len(t), 0.003, 0.09) + sine(150, 0.17, 0.09) * 0.5, i * 0.2)
    return x


def sfx_typing():
    x = np.zeros(int(SR * 1.2))
    at = 0.0
    for _ in range(9):
        k = mix(highpass(noise(0.015), 1800) * env(int(SR * 0.015), 0.0005, 0.004), sine(RNG.uniform(1300, 1900), 0.03, 0.006, 0.0005) * 0.5)
        place(x, k * RNG.uniform(0.6, 1.0), at)
        at += RNG.uniform(0.07, 0.15)
    return x


def sfx_shutter():
    x = np.zeros(int(SR * 0.3))
    for at in (0.0, 0.07):
        place(x, mix(highpass(noise(0.04), 1000) * env(int(SR * 0.04), 0.0005, 0.01), sine(700, 0.05, 0.01, 0.0005) * 0.4), at)
    return x


def sfx_toggle():
    x = np.zeros(int(SR * 0.2))
    place(x, mix(sine(1500, 0.05, 0.01, 0.0005) * 0.7, highpass(noise(0.01), 2000) * 0.4 * env(int(SR * 0.01), 0.0005, 0.003)), 0)
    place(x, sine(2200, 0.07, 0.015, 0.0005) * 0.6, 0.07)
    return x


def sfx_notify():
    x = np.zeros(int(SR * 0.8))
    place(x, sine(1175, 0.4, 0.1) * 0.7, 0.0)
    place(x, sine(1568, 0.5, 0.14) * 0.7, 0.12)
    return x


def sfx_impact():
    f = np.linspace(110, 42, int(SR * 0.9))
    x = sine(f, 0.9, 0.28, 0.002) + 0.5 * lowpass(noise(0.9), 600) * env(int(SR * 0.9), 0.001, 0.12)
    return x


def sfx_tick():
    """crisp mechanical key tick: a cube snapping into place"""
    x = np.zeros(int(SR * 0.08))
    place(x, highpass(noise(0.006), 3000) * env(int(SR * 0.006), 0.0003, 0.0015) * 0.7, 0)
    place(x, sine(3400, 0.03, 0.004, 0.0003) * 0.35, 0.0)
    place(x, sine(1200, 0.05, 0.008, 0.0003) * 0.3, 0.002)
    return x


def sfx_blip():
    """tiny digital blip: a dot-matrix display booting"""
    x = np.zeros(int(SR * 0.5))
    for i, f in enumerate((1760, 2093, 1568, 2349, 1976)):
        t = t_(0.035)
        place(x, np.sign(np.sin(2 * np.pi * f * t)) * 0.18 * env(len(t), 0.001, 0.012), i * 0.055)
    return lowpass(x, 6000)


def sfx_whoomp():
    """low soft whoomp: a pull-back or a big lock-in"""
    sec = 0.9
    p = np.linspace(0, 1, int(SR * sec))
    bell = np.sin(np.pi * np.minimum(p * 1.6, 1)) ** 2 * np.exp(-p * 2.2)
    f = np.linspace(70, 38, len(p))
    return lowpass(noise(sec), 220 + 500 * bell) * bell * 0.9 + sine(f, sec, 0.3, 0.04) * 0.7


def sfx_paper():
    """dry paper rustle / slide: a label, sheet or photo lands on the desk"""
    sec = 0.32
    p = np.linspace(0, 1, int(SR * sec))
    grit = (RNG.uniform(0, 1, len(p)) > 0.55) * 1.0  # crackly paper fibres
    body = highpass(noise(sec), 1800) * (0.5 + 0.5 * grit) * np.sin(np.pi * np.minimum(p * 1.4, 1)) ** 1.5 * np.exp(-p * 3)
    thump = lowpass(noise(sec), 400) * env(len(p), 0.004, 0.04) * 0.6
    return body + thump


def sfx_typewriter():
    """old typewriter: a few heavy key strikes and a small bell at the end"""
    x = np.zeros(int(SR * 1.0))
    at = 0.0
    for _ in range(6):
        k = mix(highpass(noise(0.02), 900) * env(int(SR * 0.02), 0.0004, 0.006), lowpass(noise(0.05), 500) * env(int(SR * 0.05), 0.0008, 0.015) * 0.8,
                sine(RNG.uniform(500, 800), 0.04, 0.01, 0.0005) * 0.4)
        place(x, k * RNG.uniform(0.7, 1.0), at)
        at += RNG.uniform(0.08, 0.13)
    place(x, sine(2637, 0.3, 0.12) * 0.25, at + 0.04)
    return x


SFX = {
    "click": (sfx_click, "button / UI click"),
    "tap": (sfx_tap, "soft tap, something lands"),
    "pop": (sfx_pop, "bubble pop, an element appears"),
    "whoosh": (sfx_whoosh, "scene change / something flies in"),
    "swipe": (sfx_swipe, "short fast swipe, quick move"),
    "swell": (sfx_swell, "reverse swell rising into a scene change (default scene sound; ends on the cut)"),
    "ding": (sfx_ding, "single highlight bell"),
    "success": (sfx_success, "rising chime: done / works / win"),
    "error": (sfx_error, "low double buzz: fail / problem"),
    "typing": (sfx_typing, "keyboard typing burst"),
    "shutter": (sfx_shutter, "camera shutter: screenshot / photo"),
    "toggle": (sfx_toggle, "switch toggled on"),
    "notify": (sfx_notify, "two-note notification"),
    "impact": (sfx_impact, "deep hit for a big statement"),
    "tick": (sfx_tick, "crisp mechanical key tick: a block snaps into place"),
    "blip": (sfx_blip, "tiny digital blips: a dot-matrix display boots up"),
    "whoomp": (sfx_whoomp, "low soft whoomp: pull-back or lock-in"),
    "paper": (sfx_paper, "dry paper rustle: a label, sheet or photo lands on the desk"),
    "typewriter": (sfx_typewriter, "old typewriter key strikes with a small bell"),
}


def build_sfx():
    out = rk.STATE / "sfx"
    out.mkdir(parents=True, exist_ok=True)
    for name, (fn, _) in SFX.items():
        sf.write(out / f"{name}.wav", fade(norm(fn(), 0.8)).astype("float32"), SR, subtype="PCM_16")
    return out


# ---------------------------------------------------------------- music
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
MOODS = {
    #           bpm  progression (scale degrees, minor?)   drums  arp
    "calm": dict(bpm=76, prog=[0, 5, 3, 4], minor=False, drums=False, arp=0.5, pad=1.0, bass=0.5),
    "upbeat": dict(bpm=112, prog=[0, 4, 5, 3], minor=False, drums=True, arp=0.25, pad=0.5, bass=0.8),
    "tech": dict(bpm=104, prog=[0, 5, 3, 6], minor=True, drums=True, arp=0.25, pad=0.5, bass=0.9),
    "cinematic": dict(bpm=68, prog=[0, 5, 2, 6], minor=True, drums=False, arp=0.0, pad=1.4, bass=0.7),
}
MAJOR, MINOR = [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def chord(root, degree, minor):
    sc = MINOR if minor else MAJOR
    ds = [degree, degree + 2, degree + 4]
    return [root + sc[d % 7] + 12 * (d // 7) for d in ds]


def pad_note(freq, sec):
    t = t_(sec)
    x = sum(np.sin(2 * np.pi * freq * (1 + d) * t) for d in (-0.003, 0.0, 0.003))
    x += 0.4 * np.sin(2 * np.pi * freq * 2 * t)
    a = np.minimum(1, t / 0.6) * np.minimum(1, (sec - t) / 0.8)
    return x * a * 0.18


def pluck(freq, sec=0.5):
    t = t_(sec)
    return (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2 * t)) * env(len(t), 0.004, 0.14)


def kick():
    f = np.linspace(140, 48, int(SR * 0.28))
    return sine(f, 0.28, 0.1, 0.001)


def hat():
    return highpass(noise(0.06), 6000) * env(int(SR * 0.06), 0.0005, 0.012)


def make_music(mood, bpm=None, bars=16, key="A"):
    m = MOODS[mood]
    bpm = bpm or m["bpm"]
    beat = 60 / bpm
    bar = 4 * beat
    total = bar * bars
    n = int(SR * total)
    tail = int(SR * 2.5)
    buf = np.zeros(n + tail)
    root = 57 + NOTE[key.upper()]  # octave above A3
    for b in range(bars):
        deg = m["prog"][(b // 2) % len(m["prog"])] if mood in ("calm", "cinematic") else m["prog"][b % len(m["prog"])]
        ch = chord(root, deg, m["minor"])
        at = b * bar
        for nt in ch:  # sustained pad
            place(buf, pad_note(midi(nt), bar + 0.8) * m["pad"], at)
        place(buf, pad_note(midi(ch[0] - 24), bar + 0.4) * 1.3 * m["bass"], at)  # sub bass drone
        if m["bass"] and m["drums"]:  # bass pulse
            for k in range(8):
                place(buf, sine(midi(ch[0] - 24), beat * 0.5, 0.18) * 0.32 * m["bass"], at + k * beat / 2)
        if m["arp"]:  # plucked arpeggio
            step = beat * m["arp"] * 2 if m["arp"] == 0.5 else beat * 0.5
            k = 0
            while k * step < bar - 1e-6:
                nt = ch[[0, 1, 2, 1][k % 4]] + 12
                place(buf, pluck(midi(nt)) * 0.16, at + k * step)
                k += 1
        if m["drums"]:
            for k in range(4):
                place(buf, kick() * 0.55, at + k * beat) if mood != "tech" or k % 2 == 0 else None
                place(buf, hat() * 0.16, at + k * beat + beat / 2)
            place(buf, hat() * 0.1, at + beat * 3.75)
    buf[:tail] += buf[n:n + tail]  # fold the tail back to the start: seamless loop
    out = lowpass(buf[:n], 5500)
    return np.stack([out, np.roll(out, int(SR * 0.012))], 1), bpm


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sfx")
    s.add_argument("--list", action="store_true")
    m = sub.add_parser("music")
    m.add_argument("slug")
    m.add_argument("--mood", choices=list(MOODS), required=True)
    m.add_argument("--bpm", type=int)
    m.add_argument("--bars", type=int, default=16)
    m.add_argument("--key", default="A", choices=list(NOTE))
    a = ap.parse_args()

    if a.cmd == "sfx":
        if a.list:
            for k, (_, d) in SFX.items():
                print(f"  {k:9s} {d}")
            return
        out = build_sfx()
        print(f"{len(SFX)} sound effects in {out}")
        for k, (_, d) in SFX.items():
            print(f"  {k:9s} {d}")
        print("Use them in a scene: <Sfx name=\"click\" at={cue('press the button')} />. List: sound.py sfx --list")
        return

    d, _ = rk.project(a.slug)
    x, bpm = make_music(a.mood, a.bpm, a.bars, a.key)
    x = x / (np.max(np.abs(x)) or 1) * 0.7
    out = Path(d) / "assets" / "music.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(out, x.astype("float32"), SR, subtype="PCM_16")
    print(f"{out}  ({a.mood}, {bpm} bpm, {len(x) / SR:.0f} s loop)")
    print('Set the level in script.json: "audio": {"music": {"volume": 0.18}}. It loops and ducks under the voice by itself.')


if __name__ == "__main__":
    main()
