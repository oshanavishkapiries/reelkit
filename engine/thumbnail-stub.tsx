import React from 'react';
import {AbsoluteFill} from 'remotion';
import {H} from '@rk/theme';
import {Bg} from '@rk/lib';
import {THUMB, ThumbIcons, ThumbImage, ThumbLogo, ThumbScrim, ThumbTitle, thumbBox} from '@rk/thumbnail';

// Thumbnail for this video: one still frame, rendered automatically after the video at the video's size
// (same aspect ratio) and in its style. This file replaces the automatic DefaultThumbnail.
//
// Rules: it is a poster, not a scene. Big, few elements, readable at about 160 px wide. Use only the
// semantic colours C.* and the style's fonts. Keep content inside thumbBox() (feeds crop covers: a 9:16 cover
// shows as 3:4 in a profile grid). Use W and H, never fixed 1080x1920, so it works for any aspect ratio.
// Pieces: ThumbTitle, ThumbImage, ThumbIcons, ThumbLogo, ThumbScrim (readable text on textured backgrounds), plus anything from @rk/lib, @rk/motion, @rk/archive.
// THUMB holds the script.json "thumbnail" settings (title, accent, subtitle, kicker, image, icons).
// Nothing here animates: it is one frame. To reuse time-based pieces (useT, cue), set "thumbnail": {"at": <seconds>}.
export const Thumbnail: React.FC = () => {
  const b = thumbBox();
  return (
    <AbsoluteFill>
      <Bg />
      <ThumbScrim />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: b.m * 0.05, width: b.boxW, height: b.boxH}}>
          {THUMB.image && <ThumbImage w={b.boxW * 0.86} h={b.boxH * 0.4} />}
          <ThumbTitle h={b.boxH * (THUMB.image ? 0.42 : 0.6)} />
          {THUMB.icons.length > 0 && <ThumbIcons />}
        </div>
      </AbsoluteFill>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: (H - b.boxH) / 2 + b.pad * 0.2, display: 'flex', justifyContent: 'center'}}>
        <ThumbLogo />
      </div>
    </AbsoluteFill>
  );
};
