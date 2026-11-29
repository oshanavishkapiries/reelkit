// Shared by remotion.config.ts (Studio / CLI render) and snapshot.mjs (@remotion/renderer).
// Scenes live in projects/<slug>/scenes, outside the engine: alias them in and resolve
// packages from the engine's node_modules.
const path = require('path');

// Not __dirname: Remotion bundles remotion.config.ts (and this file with it) into a temp
// folder. The reelkit scripts always start Remotion from the engine folder.
const engine = path.resolve(process.env.RK_ENGINE || process.cwd());

function project() {
  const p = process.env.RK_PROJECT;
  if (!p) throw new Error('RK_PROJECT is not set. Start Remotion through the reelkit scripts (dev.py, snapshot.py, render.py).');
  return path.resolve(p);
}

function webpackOverride(c) {
  const p = project();
  return {
    ...c,
    resolve: {
      ...c.resolve,
      alias: {
        ...(c.resolve && c.resolve.alias),
        '@rk': path.join(engine, 'src'),
        '@gen': path.join(p, 'build', 'gen'),
        '@project': p,
      },
      modules: [path.join(engine, 'node_modules'), 'node_modules'],
    },
  };
}

module.exports = {webpackOverride, project, publicDir: () => path.join(project(), 'build', 'public')};
