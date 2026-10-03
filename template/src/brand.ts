// Engine theme. Values come from the brand (brands/<name>/brand.json) and the
// voice timing, via files that `rk sync` writes into ./gen. Do not edit ./gen by hand.
import {BRAND, HAND, UI} from './gen/brand';
import {SCENE_STARTS as STARTS, TOTAL as TOTAL_S, LOGO_AT as LOGO_S} from './gen/timing';

export {HAND, UI};
export const FONT = UI; // technical/UI layer: DB labels, chips, queries, phone screens
export const MONO = UI;
export const HS = BRAND.fonts.hand.scale; // handwritten fonts run small, so scale them up
export const RF = BRAND.fonts.ui.scale; // UI font relative to the handwritten scale
export const FS = 1.3; // global "readable on a phone" scale for UI text

export const C = {
  bg: BRAND.colors.bg,
  red: BRAND.colors.accent, // legacy name: the accent
  hi: BRAND.colors.accent,
  white: BRAND.colors.white,
  grey: BRAND.colors.grey,
  muted: BRAND.colors.muted,
  dim: BRAND.colors.dim,
};

// Vertical short-form video: TikTok, Reels, Shorts, LinkedIn all use 9:16 at 1080x1920.
export const W = 1080;
export const H = 1920;
export const FPS = 30;

// Platform UI safe area: top bar, bottom caption + buttons, right-side action rail.
export const SAFE = {top: 250, bottom: 420, left: 64, right: 140};
export const SA = {x: SAFE.left, y: SAFE.top, w: W - SAFE.left - SAFE.right, h: H - SAFE.top - SAFE.bottom};
export const CX = SA.x + SA.w / 2; // horizontal centre of the safe area (502)

export const TOTAL = TOTAL_S;
export const SCENE_STARTS = STARTS;
export const LOGO_AT = LOGO_S; // from here on only the centered logo
export const STYLE = BRAND.style;
