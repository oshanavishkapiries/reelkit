// Remotion config shared by Studio (dev) and the CLI render.
// The engine is one Remotion project for every video: RK_PROJECT (absolute path to
// projects/<slug>) picks the video. Scenes are imported straight from the project folder,
// so Studio hot-reloads them while you edit. Start it through the reelkit scripts, which
// run `sync` first to write <project>/build/gen and <project>/build/public.
import {Config} from '@remotion/cli/config';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const {webpackOverride, publicDir} = require('./webpack-override.cjs');

Config.setVideoImageFormat('jpeg');
Config.setPublicDir(publicDir());
Config.overrideWebpackConfig(webpackOverride);
