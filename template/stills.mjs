// node stills.mjs <seconds...>   (env: COMP=Reel|ReelSafe, SCALE=0.5)
// Renders review stills to stills/<sec>.png without a full render.
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'fs';

const times = process.argv.slice(2).map(Number);
fs.rmSync('stills', {recursive: true, force: true});
fs.mkdirSync('stills', {recursive: true});
const serveUrl = await bundle({entryPoint: 'src/index.ts'});
const composition = await selectComposition({serveUrl, id: process.env.COMP || 'Reel'});
for (const s of times) {
  const frame = Math.min(Math.round(s * composition.fps), composition.durationInFrames - 1);
  await renderStill({composition, serveUrl, output: `stills/${s.toFixed(1)}.png`, frame, scale: Number(process.env.SCALE || 0.5), chromiumOptions: {gl: 'angle'}});
  console.log('still', s);
}
console.log('STILLS_DONE');
