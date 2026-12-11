// Engine theme. Every value comes from the project's style (styles/<id>/theme.json), its
// platform format and its voice timing, through files that sync.py writes into
// <project>/build/gen. Do not edit those by hand: re-run sync.
import {DISPLAY, STYLE, UI} from '@gen/style';
import {BPM as BPM_, FORMAT, SOUND, HAS_AUDIO as AUDIO, LOGO, LOGO_AT as LOGO_S, SCENE_STARTS as STARTS, TOTAL as TOTAL_S} from '@gen/timing';

export {DISPLAY, UI, STYLE};
export const FONT = UI; // technical/UI layer: labels, chips, queries, phone screens, charts
export const MONO = UI;
export const HAND = DISPLAY; // legacy name: the explanatory/display font
export const HS = STYLE.fonts.display.scale; // per-font size correction (handwriting runs small)
export const RF = STYLE.fonts.ui.scale;
export const FS = 1.3; // global "readable on a phone" scale for UI text

// Semantic colors. Use these names in scenes, never raw hex, so a scene works in every style.
export const C = {
  bg: STYLE.colors.bg,
  text: STYLE.colors.text, // main content
  sub: STYLE.colors.sub, // secondary content
  muted: STYLE.colors.muted, // captions, units, quiet lines
  dim: STYLE.colors.dim, // disabled, far background
  accent: STYLE.colors.accent, // the one highlight color: words, thin lines, small chips
  onAccent: STYLE.colors.onAccent, // text/icons drawn on an accent fill
  surface: STYLE.colors.surface, // card / chip fill
  line: STYLE.colors.line, // borders, connectors
  // legacy aliases
  hi: STYLE.colors.accent,
  red: STYLE.colors.accent,
  white: STYLE.colors.text,
  grey: STYLE.colors.sub,
};

export const W: number = FORMAT.width;
export const H: number = FORMAT.height;
export const FPS: number = FORMAT.fps;
export const PORTRAIT = H > W;

// Platform UI safe area (top bar, captions + buttons, right action rail). Keep content inside.
export const SAFE = FORMAT.safe;
export const SA = {x: SAFE.left, y: SAFE.top, w: W - SAFE.left - SAFE.right, h: H - SAFE.top - SAFE.bottom};
export const CX = SA.x + SA.w / 2; // horizontal centre of the safe area (502 on 9:16)
export const CY = SA.y + SA.h / 2;

export const TOTAL: number = TOTAL_S;
export const SCENE_STARTS: number[] = STARTS;
export const LOGO_AT: number = LOGO_S; // from here on only the centered logo (if any)
export const HAS_AUDIO: boolean = AUDIO;
export const HAS_LOGO: boolean = LOGO;

export {SOUND}; // background music + sound-effect settings from script.json "audio"

// Music tempo (script.json "tempo": {"bpm"}) for videos without narration: time animations on beats.
export const BPM: number = BPM_ || 120;
export const BEAT = 60 / BPM; // seconds per beat
export const beat = (n: number, from = 0) => from + n * BEAT; // time of beat n after `from`
