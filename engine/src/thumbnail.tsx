import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {C, DISPLAY, FONT, H, HAS_LOGO, HS, RF, STYLE, W} from './theme';
import {Bg, Kicker, TechIcon} from './lib';
import {DeskLight} from './desk-bg';
import {PaperPatch} from './desk';
import {THUMB} from '@gen/thumbnail';

export {THUMB}; // script.json "thumbnail" settings: title, accent, kicker, subtitle, image, icons, logo, at

// Thumbnail kit. The thumbnail is one still frame at the video's own size (same aspect ratio) and in the
// video's style (background, fonts, colours). render.py makes it automatically after the video.
//
// Two ways to get one:
//  1. Do nothing: `DefaultThumbnail` is drawn from script.json "thumbnail" (title, accent, subtitle, image, icons).
//  2. Design it: `python3 skills/video-render/scripts/thumbnail.py <slug> --scaffold` copies a starter to
//     projects/<slug>/thumbnail/Thumbnail.tsx. Edit it with the pieces below; it replaces the default.

const titleCfg = (STYLE.title ?? {}) as {uppercase?: boolean; weight?: number};

// Where content may sit. Covers get cropped by feeds (a 9:16 cover shows as 3:4 in a profile grid, 1:1 in a
// thumbnail strip), so on tall frames content stays inside the centred 3:4 area.
export const thumbBox = () => {
  const m = Math.min(W, H);
  const pad = m * 0.075;
  const boxW = W - 2 * pad;
  const boxH = Math.min(H - 2 * pad, H > W ? (W * 4) / 3 : H);
  return {m, pad, boxW, boxH, cx: W / 2, cy: H / 2, landscape: W > H * 1.2};
};

// Greedy word wrap on estimated text widths.
const wrapWords = (words: string[], width: (w: string) => number, gap: number, max: number): string[][] => {
  const lines: string[][] = [];
  let cur: string[] = [];
  let w = 0;
  for (const word of words) {
    const ww = width(word);
    if (cur.length && w + gap + ww > max) {
      lines.push(cur);
      cur = [];
      w = 0;
    }
    w += (cur.length ? gap : 0) + ww;
    cur.push(word);
  }
  if (cur.length) lines.push(cur);
  return lines;
};

// Largest font size whose wrapped title fits the box. The wrap is then narrowed to the tightest width that
// keeps the same number of lines, so lines come out balanced instead of one long line and a stub.
export const fitTitle = (text: string, boxW: number, boxH: number, maxLines: number, maxSize: number) => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const per = titleCfg.uppercase ? 0.7 : 0.58; // average glyph width in em (bold display font), a little on the safe side
  for (let size = maxSize; size >= 24; size -= 2) {
    const width = (w: string) => w.length * per * size + size * 0.1;
    const gap = size * 0.28;
    const widest = Math.max(...words.map(width));
    if (widest > boxW) continue;
    let lines = wrapWords(words, width, gap, boxW);
    if (lines.length > maxLines || lines.length * size * 1.08 > boxH) continue;
    let lo = widest, hi = boxW;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (wrapWords(words, width, gap, mid).length === lines.length) hi = mid;
      else lo = mid;
    }
    lines = wrapWords(words, width, gap, hi);
    return {size, lines};
  }
  return {size: 24, lines: wrapWords(words, (w) => w.length * per * 24, 7, boxW)};
};

// The title: fitted to the box, balanced lines, `accent` words as inverse chips (accent colour, light text).
// Every prop is optional, so a custom thumbnail can use it with its own text and box.
export const ThumbTitle: React.FC<{
  text?: string; accent?: string[]; w?: number; h?: number; lines?: number; maxSize?: number; align?: 'center' | 'left'; color?: string;
}> = ({text = THUMB.title, accent = THUMB.accent, w, h, lines = 4, maxSize, align = 'center', color = C.text}) => {
  const b = thumbBox();
  const {size, lines: ls} = fitTitle(text, w ?? b.boxW, h ?? b.boxH, lines, maxSize ?? b.m * 0.17);
  const hot = new Set(accent.map((x) => x.toLowerCase().replace(/[^a-z0-9']/g, '')));
  const fs = size * HS;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: align === 'left' ? 'flex-start' : 'center', gap: size * 0.06,
      font: `${titleCfg.weight ?? 800} ${fs}px ${DISPLAY}`, lineHeight: 1.04, color, textTransform: titleCfg.uppercase ? 'uppercase' : undefined, letterSpacing: -fs * 0.015}}>
      {ls.map((line, i) => (
        <div key={i} style={{display: 'flex', gap: size * 0.28, whiteSpace: 'nowrap'}}>
          {line.map((word, j) => {
            const on = hot.has(word.toLowerCase().replace(/[^a-z0-9']/g, ''));
            return on ? (
              <span key={j} style={{background: C.accent, color: C.onAccent, borderRadius: size * 0.16, padding: `0 ${size * 0.17}px`, margin: `0 -${size * 0.05}px`}}>{word}</span>
            ) : (
              <span key={j}>{word}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// A photo or screenshot from the project's assets/ as a rounded card with the style's shadow
// (black and white when the style says "photo": {"mono": true}).
export const ThumbImage: React.FC<{src?: string; w: number; h: number; fit?: 'cover' | 'contain'; radius?: number}> = ({src = THUMB.image ?? '', w, h, fit = 'cover', radius}) => {
  const photo = (STYLE.photo ?? {}) as {mono?: boolean; contrast?: number};
  return (
    <div style={{width: w, height: h, borderRadius: radius ?? Math.min(w, h) * 0.05, overflow: 'hidden', background: C.surface, boxShadow: STYLE.card?.shadowBig ?? STYLE.card?.shadow, flex: 'none'}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: fit, filter: photo.mono ? `grayscale(1) contrast(${photo.contrast ?? 1.05})` : undefined}} />
    </div>
  );
};

// A row of real technology logos (Simple Icons names, see tools/icons/icons.py).
export const ThumbIcons: React.FC<{names?: string[]; size?: number}> = ({names = THUMB.icons, size}) => {
  const s = size ?? thumbBox().m * 0.13;
  return (
    <div style={{display: 'flex', gap: s * 0.5, alignItems: 'center', justifyContent: 'center'}}>
      {names.map((n) => <TechIcon key={n} name={n} size={s} />)}
    </div>
  );
};

// Soft feathered patch of the page colour behind the content, so text stays readable on textured backgrounds
// (the archive letter). On the desk background: the lamp, and a torn parchment sheet behind the content.
// Does nothing on flat backgrounds.
export const ThumbScrim: React.FC = () => {
  if ((STYLE.bg as any)?.kind === 'desk') {
    const b = thumbBox();
    return (
      <>
        <DeskLight />
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
          <PaperPatch w={Math.min(W * 0.92, b.boxW * 1.02)} h={Math.min(H * 0.94, b.boxH * (HAS_LOGO && THUMB.logo ? 1.06 : 0.9))} rotate={-1.2} />
        </AbsoluteFill>
      </>
    );
  }
  const textured = ['archive'].includes((STYLE.bg as any)?.kind);
  if (!textured) return null;
  return <AbsoluteFill style={{background: `radial-gradient(ellipse 62% 48% at 50% 50%, ${C.bg} 38%, ${C.bg}cc 62%, transparent 100%)`}} />;
};

// The brand's logo (the same one the video ends on), when the project has one.
export const ThumbLogo: React.FC<{w?: number}> = ({w}) => (HAS_LOGO && THUMB.logo ? <Img src={staticFile('logo.svg')} style={{width: w ?? thumbBox().m * 0.3}} /> : null);

// The automatic thumbnail: kicker, picture, title, subtitle, logos, brand. Wide frames put the picture beside the title.
export const DefaultThumbnail: React.FC = () => {
  const b = thumbBox();
  const img = THUMB.image;
  const side = b.landscape && !!img;
  const textW = side ? b.boxW * 0.54 : b.boxW;
  const imgW = side ? b.boxW * 0.4 : b.boxW * 0.86;
  const imgH = side ? b.boxH * 0.86 : b.boxH * 0.4;
  const text = (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: side ? 'flex-start' : 'center', gap: b.m * 0.035, width: textW}}>
      {THUMB.kicker && <Kicker text={THUMB.kicker} />}
      <ThumbTitle w={textW} h={b.boxH * (img && !side ? 0.42 : 0.6)} lines={side ? 5 : 4} align={side ? 'left' : 'center'} maxSize={b.m * (img ? 0.13 : 0.17)} />
      {THUMB.subtitle && (
        <div style={{font: `600 ${b.m * 0.043 * RF}px ${FONT}`, color: C.sub, textAlign: side ? 'left' : 'center', maxWidth: textW, lineHeight: 1.25}}>{THUMB.subtitle}</div>
      )}
      {THUMB.icons.length > 0 && <ThumbIcons size={b.m * (img ? 0.1 : 0.13)} />}
    </div>
  );
  return (
    <AbsoluteFill>
      <Bg />
      <ThumbScrim />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
        <div style={{display: 'flex', flexDirection: side ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: b.m * 0.05, width: b.boxW, height: b.boxH}}>
          {side ? (
            <>
              {text}
              <ThumbImage w={imgW} h={imgH} />
            </>
          ) : (
            <>
              {img && <ThumbImage w={imgW} h={imgH} />}
              {text}
            </>
          )}
        </div>
      </AbsoluteFill>
      {HAS_LOGO && THUMB.logo && (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: (H - b.boxH) / 2 + b.pad * 0.2, display: 'flex', justifyContent: 'center'}}>
          <ThumbLogo />
        </div>
      )}
    </AbsoluteFill>
  );
};
