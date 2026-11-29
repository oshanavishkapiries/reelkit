// node snapshot.mjs <out_dir> <seconds...>     env: RK_PROJECT, COMP=Reel|ReelSafe, SCALE=0.5,
//                                              RK_BROWSER=<chrome path>, RK_CHROME_MODE
// Single frames as PNG for checking layout while building scenes. Not a video render.
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'fs';
import path from 'path';
import {createRequire} from 'module';

const require = createRequire(import.meta.url);
const {webpackOverride, publicDir} = require('./webpack-override.cjs');

const [out, ...rest] = process.argv.slice(2);
const times = rest.map(Number);
fs.mkdirSync(out, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), webpackOverride, publicDir: publicDir()});
const browser = process.env.RK_BROWSER ? {browserExecutable: process.env.RK_BROWSER, chromeMode: process.env.RK_CHROME_MODE || 'chrome-for-testing'} : {};
const composition = await selectComposition({serveUrl, id: process.env.COMP || 'Reel', ...browser});
for (const s of times) {
  const frame = Math.min(Math.round(s * composition.fps), composition.durationInFrames - 1);
  const file = path.join(out, `${s.toFixed(1)}.png`);
  await renderStill({composition, serveUrl, output: file, frame, scale: Number(process.env.SCALE || 0.5), ...browser});
  console.log('SNAPSHOT', file);
}
