import * as THREE from 'three';

export const TILE = 16, TILES = 19;

// Tiles: 0 grass top, 1 grass side, 2 dirt, 3 stone, 4 sand, 5 water,
//        6 log side, 7 log top, 8 leaves, 9 snow, 10 brick, 11 planks,
//        12 laligurans flower (alpha), 13 rhododendron leaves,
//        14 bamboo (alpha), 15 clay, 16 gravel, 17 ice
// Per block id: [top, side, bottom]
export const BLOCK_TILES = {
  1: [0, 1, 2],    // grass
  2: [2, 2, 2],    // dirt
  3: [3, 3, 3],    // stone
  4: [4, 4, 4],    // sand
  5: [5, 5, 5],    // water
  6: [7, 6, 7],    // log
  7: [8, 8, 8],    // leaves
  8: [9, 9, 9],    // snow
  9: [10, 10, 10], // brick
  10: [11, 11, 11],// planks
  11: [12, 12, 12],// laligurans flower (cross plant)
  12: [13, 13, 13],// rhododendron leaves
  13: [14, 14, 14],// bamboo (cross plant)
  14: [15, 15, 15],// clay
  15: [16, 16, 16],// gravel
  16: [17, 17, 17], // ice
  17: [18, 18, 18]  // prayer flag (cross plant, colorful)
};

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let atlasCanvas = null;

export function createAtlas() {
  const c = document.createElement('canvas');
  c.width = TILE * TILES; c.height = TILE;
  const ctx = c.getContext('2d');

  const paint = (i, fn) => {
    const img = ctx.createImageData(TILE, TILE);
    const rand = rng(i * 7919 + 13);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const col = fn(x, y, rand);
      const o = (y * TILE + x) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2];
      img.data[o + 3] = col.length > 3 ? col[3] : 255;
    }
    ctx.putImageData(img, i * TILE, 0);
  };
  const v = (rand, a) => (rand() - 0.5) * a;

  paint(0, (x, y, r) => { const n = v(r, 36); return [98 + n * 0.5, 155 + n, 66 + n * 0.5]; });
  paint(1, (x, y, r) => { const n = v(r, 30);
    if (y < 4 + (x % 3 === 0 ? 1 : 0)) return [98 + n * 0.5, 150 + n, 64 + n * 0.5];
    return [128 + n, 92 + n * 0.7, 60 + n * 0.5]; });
  paint(2, (x, y, r) => { const n = v(r, 34); return [128 + n, 92 + n * 0.8, 60 + n * 0.6]; });
  paint(3, (x, y, r) => { const n = v(r, 30); const g = 125 + n; return [g, g, g + 4]; });
  paint(4, (x, y, r) => { const n = v(r, 22); return [214 + n, 196 + n, 148 + n]; });
  paint(5, (x, y, r) => { const n = v(r, 18); const w = Math.sin((x + y) * 0.9) * 8;
    return [50 + n, 110 + n + w, 190 + n + w]; });
  paint(6, (x, y, r) => { const n = v(r, 20); const s = (x % 4 === 0) ? -28 : 0;
    return [104 + n + s, 74 + n + s, 44 + n * 0.5 + s]; });
  paint(7, (x, y, r) => { const n = v(r, 14); const d = Math.hypot(x - 7.5, y - 7.5);
    const ring = (Math.floor(d) % 2 === 0) ? 14 : -10;
    return [150 + ring + n, 112 + ring + n, 70 + n]; });
  paint(8, (x, y, r) => { const n = v(r, 44); return [52 + n * 0.6, 110 + n, 40 + n * 0.5]; });
  paint(9, (x, y, r) => { const n = v(r, 14); return [238 + n, 242 + n, 250 + n * 0.5]; });
  paint(10, (x, y, r) => { const n = v(r, 18); const row = Math.floor(y / 4);
    const mortar = (y % 4 === 3) || (((x + (row % 2) * 4) % 8) === 7);
    return mortar ? [188 + n, 178 + n, 168 + n] : [168 + n, 74 + n * 0.6, 52 + n * 0.5]; });
  paint(11, (x, y, r) => { const n = v(r, 16); const line = (y % 4 === 3) ? -30 : 0;
    const grain = (x * 7 + y * 3) % 11 === 0 ? -14 : 0;
    return [186 + n + line + grain, 148 + n + line + grain, 96 + n * 0.7 + line]; });
  // Laligurans (rhododendron) flower: red blossom, yellow centre, green stem, alpha bg.
  paint(12, (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 4.5);
    if (d < 3.4) {
      const n = v(r, 30);
      return d < 1.3 ? [255, 214, 90] : [214 + n * 0.4, 58 + n * 0.3, 92 + n * 0.3];
    }
    if ((x === 7 || x === 8) && y >= 7) return [58, 124, 52];
    if (y === 10 && (x === 5 || x === 6)) return [58, 124, 52];
    if (y === 12 && (x === 9 || x === 10)) return [58, 124, 52];
    return [0, 0, 0, 0];
  });
  // Rhododendron canopy: green leaves speckled with red blooms.
  paint(13, (x, y, r) => {
    const n = v(r, 40);
    if (r() < 0.16) return [208 + n * 0.3, 64 + n * 0.3, 96 + n * 0.3];
    return [44 + n * 0.5, 98 + n, 42 + n * 0.5];
  });
  // Bamboo: green segmented stalk with nodes, alpha background.
  paint(14, (x, y, r) => {
    const cx = 7.5, cw = 2.2;
    if (Math.abs(x - cx) <= cw) {
      const n = v(r, 16);
      const node = (y % 5 === 0);
      if (node) return [120 + n, 158 + n, 70 + n * 0.5];
      return [132 + n, 178 + n, 82 + n * 0.5];
    }
    return [0, 0, 0, 0];
  });
  // Clay: pale grey-tan with subtle mottling.
  paint(15, (x, y, r) => {
    const n = v(r, 14);
    const mottle = r() < 0.15 ? -18 : 0;
    return [196 + n + mottle, 178 + n + mottle, 160 + n + mottle];
  });
  // Gravel: mixed small stones in greys and tans.
  paint(16, (x, y, r) => {
    const n = v(r, 26);
    const stone = r() < 0.4 ? [128 + n, 124 + n, 120 + n] : [170 + n, 162 + n, 150 + n];
    const dark = (x * 3 + y * 5) % 7 === 0 ? -20 : 0;
    return [stone[0] + dark, stone[1] + dark, stone[2] + dark];
  });
  // Ice: translucent pale blue-white with crystalline cracks.
  paint(17, (x, y, r) => {
    const n = v(r, 12);
    const crack = (x + y) % 6 === 0 || (x * 2 - y) % 9 === 0;
    return crack ? [210 + n, 232 + n, 248 + n] : [178 + n, 214 + n, 240 + n];
  });
  // Prayer flag: small rectangular flags strung diagonally, alpha background.
  // Five traditional colors: blue (sky), white (air), red (fire), green (water), yellow (earth).
  paint(18, (x, y, r) => {
    const flagColors = [[60, 130, 200], [240, 240, 240], [210, 60, 50], [60, 160, 70], [230, 200, 60]];
    // String runs diagonally
    const onString = Math.abs((x + y) - 15) <= 1;
    if (onString) return [200, 200, 200];
    // Flags hang below the string in segments
    const seg = Math.floor(x / 4);
    if (seg >= 0 && seg < 4 && y > 15 - x + 2 && y < 15 - x + 7) {
      const c = flagColors[seg % 5];
      const n = v(r, 14);
      return [c[0] + n, c[1] + n, c[2] + n];
    }
    return [0, 0, 0, 0];
  });

  atlasCanvas = c;
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function blockIcon(blockId, size = 48) {
  const tile = BLOCK_TILES[blockId][1];
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(atlasCanvas, tile * TILE, 0, TILE, TILE, 0, 0, size, size);
  return c.toDataURL();
}
