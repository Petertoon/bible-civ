// mapgen.js - makes a player's river valley map (Phase 1: Genesis)
// The map is made once from a random seed and saved, so it never changes on its own.
//
// Layout (from the game plan):
//   North: forest and timber    South: open farmland
//   East:  the river            West: hills and stone
//
// Terrain codes (one letter per tile):
//   W water  B riverbank  F fertile soil  G grassland  H hills  S stony ground
// Feature codes (one letter per tile):
//   . none   T tree   O olive tree   U bush   R rock

const SIZE = 40;

function rng(seed) {
  // mulberry32: small, fast, repeatable random numbers from a seed
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth random "noise" so hills and forests come in natural patches.
function noiseField(rand, w, h, cell) {
  const gw = Math.ceil(w / cell) + 2;
  const gh = Math.ceil(h / cell) + 2;
  const grid = [];
  for (let i = 0; i < gw * gh; i++) grid.push(rand());
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / cell, gy = y / cell;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const tx = smooth(gx - x0), ty = smooth(gy - y0);
    const v = (ix, iy) => grid[iy * gw + ix];
    const a = v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx;
    const b = v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx;
    return a * (1 - ty) + b * ty;
  };
}

function generate(seed) {
  const rand = rng(seed);
  const w = SIZE, h = SIZE;
  const n1 = noiseField(rand, w, h, 7);
  const n2 = noiseField(rand, w, h, 4);

  // River: winds from north to south through the eastern third.
  const riverX = [];
  let x = Math.floor(w * 0.66 + (rand() - 0.5) * 4);
  for (let y = 0; y < h; y++) {
    x += Math.round((rand() - 0.5) * 2.2);
    x = Math.max(Math.floor(w * 0.55), Math.min(Math.floor(w * 0.8), x));
    riverX.push(x);
  }

  const terrain = new Array(w * h);
  const height = new Array(w * h).fill(0);
  const feature = new Array(w * h).fill('.');

  for (let yy = 0; yy < h; yy++) {
    const rx = riverX[yy];
    const width = 2 + (yy % 11 < 5 ? 1 : 0); // river 2–3 tiles wide
    for (let xx = 0; xx < w; xx++) {
      const i = yy * w + xx;
      const dRiver = xx < rx ? rx - xx : xx - (rx + width - 1);
      const west = 1 - xx / (w * 0.3);          // > 0 in the western 30%
      const hill = n1(xx, yy) + west * 0.55;

      if (xx >= rx && xx < rx + width) {
        terrain[i] = 'W';
      } else if (dRiver === 1) {
        terrain[i] = 'B';
      } else if (hill > 0.95) {
        terrain[i] = n2(xx, yy) > 0.55 ? 'S' : 'H';
        height[i] = hill > 1.2 ? 2 : 1;
      } else if (dRiver <= 4 || (yy > h * 0.55 && n2(xx, yy) > 0.45 && dRiver <= 9)) {
        terrain[i] = 'F';
      } else {
        terrain[i] = 'G';
      }
    }
  }

  // Features: trees thick in the north, olives scattered, rocks in the hills.
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const i = yy * w + xx;
      const t = terrain[i];
      const north = 1 - yy / (h * 0.35);       // > 0 in the northern 35%
      const r = rand();
      if (t === 'W' || t === 'B') {
        if (t === 'B' && r < 0.12) feature[i] = 'U';
        continue;
      }
      if (t === 'H' || t === 'S') {
        if (r < (t === 'S' ? 0.35 : 0.12)) feature[i] = 'R';
        else if (r < 0.22) feature[i] = 'U';
        continue;
      }
      const forest = n2(xx, yy) * 0.6 + north * 0.6;
      if (forest > 0.62 && r < 0.75) feature[i] = 'T';
      else if (t === 'G' && r < 0.05) feature[i] = 'O';
      else if (t === 'G' && r < 0.1) feature[i] = 'U';
      else if (r < 0.015) feature[i] = 'R';
    }
  }

  // Keep a clear, buildable spot near the middle-west of the river for the first family.
  const sy = Math.floor(h / 2);
  const sx = riverX[sy] - 6;
  for (let yy = sy - 2; yy <= sy + 2; yy++) {
    for (let xx = sx - 2; xx <= sx + 2; xx++) {
      const i = yy * w + xx;
      if (terrain[i] === 'W' || terrain[i] === 'B') continue;
      terrain[i] = Math.abs(xx - sx) + Math.abs(yy - sy) <= 2 ? 'G' : terrain[i];
      height[i] = 0;
      feature[i] = '.';
    }
  }

  return {
    mapVersion: 1,
    seed,
    w, h,
    terrain: terrain.join(''),
    height: height.join(''),
    features: feature.join(''),
    start: { x: sx, y: sy },
  };
}

module.exports = { generate };
