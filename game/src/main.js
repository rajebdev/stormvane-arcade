// STORMVANE entry module: mounts the arcade engine onto #arcade-canvas.

import { StormvaneEngine } from './engine.js';

function bootStormvane() {
  const canvas = document.getElementById('arcade-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('STORMVANE: missing #arcade-canvas element');
  }
  const engine = new StormvaneEngine(canvas);
  engine.startLoop();
  // Expose handle on window for playtesting & debugging
  globalThis.__STORMVANE__ = engine;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootStormvane, { once: true });
} else {
  bootStormvane();
}
