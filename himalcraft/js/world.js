import * as THREE from 'three';
import { makeNoise2D, hash2 } from './noise.js';
import { BLOCK_TILES, TILES } from './textures.js';

export const CHUNK = 16, HEIGHT = 64, WATER_LEVEL = 12;

export const SPAWN = { x: 8.5, z: 18.5 };

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5,
  LOG: 6, LEAVES: 7, SNOW: 8, BRICK: 9, PLANKS: 10, FLOWER: 11, RHODO: 12,
  BAMBOO: 13, CLAY: 14, GRAVEL: 15, ICE: 16, PRAYER_FLAG: 17
};

const FACE_UV = [[0, 0], [1, 0], [0, 1], [1, 1]];
// a1/a2 are the two tangent axes (0=x, 1=y, 2=z) used for ambient occlusion.
const FACES = [
  { dir: [1, 0, 0],  verts: [[1,0,1],[1,0,0],[1,1,1],[1,1,0]], shade: 0.80, a1: 1, a2: 2 },
  { dir: [-1, 0, 0], verts: [[0,0,0],[0,0,1],[0,1,0],[0,1,1]], shade: 0.80, a1: 1, a2: 2 },
  { dir: [0, 1, 0],  verts: [[0,1,1],[1,1,1],[0,1,0],[1,1,0]], shade: 1.00, a1: 0, a2: 2 },
  { dir: [0, -1, 0], verts: [[0,0,0],[1,0,0],[0,0,1],[1,0,1]], shade: 0.50, a1: 0, a2: 2 },
  { dir: [0, 0, 1],  verts: [[0,0,1],[1,0,1],[0,1,1],[1,1,1]], shade: 0.65, a1: 0, a2: 1 },
  { dir: [0, 0, -1], verts: [[1,0,0],[0,0,0],[1,1,0],[0,1,0]], shade: 0.65, a1: 0, a2: 1 }
];

export class World {
  constructor(scene, opaqueMat, waterMat, floraMat, radius = 4) {
    this.scene = scene;
    this.opaqueMat = opaqueMat;
    this.waterMat = waterMat;
    this.floraMat = floraMat;
    this.radius = radius;
    this.chunks = new Map();
    this.hNoise = makeNoise2D(1337);
    this.dNoise = makeNoise2D(22071);
    this.mNoise = makeNoise2D(9001);
    this.tNoise = makeNoise2D(4242);
    this.lNoise = makeNoise2D(55523);
  }

  heightAt(wx, wz) {
    const n = this.hNoise(wx * 0.012, wz * 0.012, 4);
    let h = 8 + n * 18;
    const detail = this.dNoise(wx * 0.05, wz * 0.05, 2);
    h += (detail - 0.5) * 5;
    const m = this.mNoise(wx * 0.008, wz * 0.008, 5);
    if (m > 0.55) h += Math.pow((m - 0.55) / 0.45, 1.8) * 44;
    const lake = this.lNoise(wx * 0.015, wz * 0.015, 3);
    if (lake < 0.33) {
      const depth = (0.33 - lake) / 0.33;
      h -= depth * depth * 15;
    }
    let hf = Math.floor(h);
    if (hf > 14 && hf < 34) hf -= hf % 2;
    return Math.max(2, Math.min(HEIGHT - 8, hf));
  }

  tempAt(wx, wz) { return this.tNoise(wx * 0.005, wz * 0.005, 3); }

  biomeAt(wx, wz) {
    const h = this.heightAt(wx, wz);
    const t = this.tempAt(wx, wz);
    if (h >= 38) return 'himal';
    if (t > 0.58 && h <= WATER_LEVEL + 8) return 'mustang';
    if (h <= WATER_LEVEL + 1) return 'tal';
    if (t < 0.42) return 'chitwan';
    return 'pahad';
  }

  ensure(cx, cz) {
    const key = cx + ',' + cz;
    let c = this.chunks.get(key);
    if (!c) {
      c = { data: this.generate(cx, cz), mesh: null, waterMesh: null, floraMesh: null, meshed: false, dirty: false };
      this.chunks.set(key, c);
    }
    return c;
  }

  generate(cx, cz) {
    const data = new Uint8Array(CHUNK * CHUNK * HEIGHT);
    const idx = (x, y, z) => x + z * CHUNK + y * CHUNK * CHUNK;
    const put = (x, y, z, id) => {
      if (x >= 0 && x < CHUNK && z >= 0 && z < CHUNK && y > 0 && y < HEIGHT) data[idx(x, y, z)] = id;
    };

    const heights = new Int16Array(CHUNK * CHUNK);
    const biomes = new Array(CHUNK * CHUNK);

    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const wx = cx * CHUNK + x, wz = cz * CHUNK + z;
      const h = this.heightAt(wx, wz);
      const biome = this.biomeAt(wx, wz);
      heights[x + z * CHUNK] = h;
      biomes[x + z * CHUNK] = biome;
      for (let y = 0; y <= h; y++) {
        let id;
        if (y < h - 3) id = B.STONE;
        else if (y < h) {
          id = biome === 'mustang' ? B.SAND
            : (biome === 'himal' && h > 36 ? B.STONE : B.DIRT);
        } else {
          if (h <= WATER_LEVEL + 1) id = B.SAND;
          else if (biome === 'himal' && h >= 38) id = B.SNOW;
          else if (biome === 'mustang') id = B.SAND;
          else if (biome === 'chitwan' && hash2(wx * 5 + 3, wz * 5 + 7) < 0.04) id = B.GRAVEL;
          else id = B.GRASS;
        }
        data[idx(x, y, z)] = id;
      }
      // Clay deposits near water
      if (h <= WATER_LEVEL + 2 && h > WATER_LEVEL - 1 && hash2(wx + 5, wz + 9) < 0.08)
        data[idx(x, h, z)] = B.CLAY;
      for (let y = h + 1; y <= WATER_LEVEL; y++) data[idx(x, y, z)] = B.WATER;
      // Ice on high-altitude water surfaces (frozen tarns)
      if (h === WATER_LEVEL && biome === 'himal')
        data[idx(x, h + 1, z)] = B.ICE;
    }

    // Trees (kept inside chunk bounds). Pahad hills grow flowering rhododendron.
    for (let z = 2; z <= 13; z++) for (let x = 2; x <= 13; x++) {
      const wx = cx * CHUNK + x, wz = cz * CHUNK + z;
      const h = heights[x + z * CHUNK];
      const biome = biomes[x + z * CHUNK];
      if (data[idx(x, h, z)] !== B.GRASS) continue;
      const chance = biome === 'chitwan' ? 0.022 : biome === 'pahad' ? 0.007 : 0;
      const r = hash2(wx, wz);
      if (r >= chance || h + 8 >= HEIGHT) continue;
      const th = 4 + (Math.floor(r * 10000) % 2);
      const leafId = (biome === 'pahad' && hash2(wx + 31, wz + 77) < 0.45) ? B.RHODO : B.LEAVES;
      for (let i = 1; i <= th; i++) put(x, h + i, z, B.LOG);
      for (let dy = th - 1; dy <= th + 1; dy++) {
        const rad = dy === th + 1 ? 1 : 2;
        for (let dx = -rad; dx <= rad; dx++) for (let dz2 = -rad; dz2 <= rad; dz2++) {
          if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz2) === 2) continue;
          const tx = x + dx, tz = z + dz2, ty = h + dy;
          if (ty < HEIGHT && data[idx(tx, ty, tz)] === B.AIR) data[idx(tx, ty, tz)] = leafId;
        }
      }
    }

    // Laligurans flowers scattered across grass in pahad and chitwan.
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const wx = cx * CHUNK + x, wz = cz * CHUNK + z;
      const h = heights[x + z * CHUNK];
      const biome = biomes[x + z * CHUNK];
      if ((biome !== 'pahad' && biome !== 'chitwan') || h + 1 >= HEIGHT) continue;
      if (data[idx(x, h, z)] !== B.GRASS || data[idx(x, h + 1, z)] !== B.AIR) continue;
      if (hash2(wx * 3 + 11, wz * 3 + 29) < 0.035) data[idx(x, h + 1, z)] = B.FLOWER;
    }

    // Bamboo groves in the Chitwan jungle — tall thin stalks in clusters.
    for (let z = 1; z < CHUNK - 1; z++) for (let x = 1; x < CHUNK - 1; x++) {
      const wx = cx * CHUNK + x, wz = cz * CHUNK + z;
      const h = heights[x + z * CHUNK];
      const biome = biomes[x + z * CHUNK];
      if (biome !== 'chitwan' || h + 6 >= HEIGHT) continue;
      if (data[idx(x, h, z)] !== B.GRASS || data[idx(x, h + 1, z)] !== B.AIR) continue;
      if (hash2(wx * 7 + 41, wz * 7 + 53) < 0.018) {
        const bh = 3 + (Math.floor(hash2(wx + 13, wz + 29) * 10000) % 3);
        for (let i = 1; i <= bh; i++) put(x, h + i, z, B.BAMBOO);
      }
    }

    // Stupa shrine at spawn (chunk 0,0).
    if (cx === 0 && cz === 0) {
      let h = this.heightAt(8, 8);
      if (h < WATER_LEVEL + 1) h = WATER_LEVEL + 1;
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
        put(8 + dx, h + 1, 8 + dz, B.BRICK);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++)
        put(8 + dx, h + 2, 8 + dz, B.BRICK);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++)
        if (Math.abs(dx) + Math.abs(dz) < 2) put(8 + dx, h + 3, 8 + dz, B.SNOW);
      put(8, h + 4, 8, B.SNOW);
      put(8, h + 5, 8, B.LOG);
      put(8, h + 6, 8, B.LOG);
      // Prayer flag poles — four cardinal compass points around the stupa
      const flagPoles = [[8, 13], [3, 8], [8, 3], [13, 8]];
      for (const [px, pz] of flagPoles) {
        const ph = this.heightAt(px, pz);
        for (let i = 1; i <= 5; i++) put(px, ph + i, pz, B.LOG);
        put(px, ph + 6, pz, B.PRAYER_FLAG);
        put(px, ph + 5, pz, B.PRAYER_FLAG);
      }
    }

    // A small Newari-style brick house with stepped pagoda roof (chunk 0,1).
    if (cx === 0 && cz === 1) {
      let h = this.heightAt(7, 22);
      if (h < WATER_LEVEL + 1) h = WATER_LEVEL + 1;
      for (let lx = 3; lx <= 10; lx++) for (let lz = 3; lz <= 10; lz++)
        put(lx, h, lz, B.STONE);
      for (let lx = 4; lx <= 9; lx++) for (let lz = 4; lz <= 9; lz++) {
        const wall = lx === 4 || lx === 9 || lz === 4 || lz === 9;
        for (let y = h + 1; y <= h + 3; y++) put(lx, y, lz, wall ? B.BRICK : B.AIR);
      }
      put(6, h + 1, 4, B.AIR); put(6, h + 2, 4, B.AIR);      // door faces the stupa
      put(4, h + 2, 6, B.AIR); put(9, h + 2, 7, B.AIR);      // windows
      for (let lx = 3; lx <= 10; lx++) for (let lz = 3; lz <= 10; lz++)
        put(lx, h + 4, lz, B.PLANKS);
      for (let lx = 5; lx <= 8; lx++) for (let lz = 5; lz <= 8; lz++)
        put(lx, h + 5, lz, B.PLANKS);
      for (let lx = 6; lx <= 7; lx++) for (let lz = 6; lz <= 7; lz++)
        put(lx, h + 6, lz, B.PLANKS);
    }

    return data;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0) return B.STONE;
    if (wy >= HEIGHT) return B.AIR;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const c = this.ensure(cx, cz);
    return c.data[(wx - cx * CHUNK) + (wz - cz * CHUNK) * CHUNK + wy * CHUNK * CHUNK];
  }

  isSolid(wx, wy, wz) {
    const b = this.getBlock(wx, wy, wz);
    return b !== B.AIR && b !== B.WATER && b !== B.FLOWER && b !== B.BAMBOO && b !== B.PRAYER_FLAG;
  }

  setBlock(wx, wy, wz, id) {
    if (wy < 1 || wy >= HEIGHT) return;
    const cx = Math.floor(wx / CHUNK), cz = Math.floor(wz / CHUNK);
    const c = this.ensure(cx, cz);
    const lx = wx - cx * CHUNK, lz = wz - cz * CHUNK;
    c.data[lx + lz * CHUNK + wy * CHUNK * CHUNK] = id;
    this.buildChunk(cx, cz);
    if (lx === 0) this.rebuildIfMeshed(cx - 1, cz);
    if (lx === CHUNK - 1) this.rebuildIfMeshed(cx + 1, cz);
    if (lz === 0) this.rebuildIfMeshed(cx, cz - 1);
    if (lz === CHUNK - 1) this.rebuildIfMeshed(cx, cz + 1);
  }

  rebuildIfMeshed(cx, cz) {
    const c = this.chunks.get(cx + ',' + cz);
    if (c && c.meshed) this.buildChunk(cx, cz);
  }

  removeMeshes(c) {
    for (const k of ['mesh', 'waterMesh', 'floraMesh']) {
      if (c[k]) { this.scene.remove(c[k]); c[k].geometry.dispose(); c[k] = null; }
    }
    c.meshed = false;
  }

  buildChunk(cx, cz) {
    const c = this.ensure(cx, cz);
    const ox = cx * CHUNK, oz = cz * CHUNK;
    const pos = [], nor = [], col = [], uv = [], ind = [];
    const wpos = [], wnor = [], wcol = [], wuv = [], wind = [];
    const fpos = [], fnor = [], fcol = [], fuv = [], find = [];

    const occl = (x, y, z) => {
      const b = this.getBlock(x, y, z);
      return b !== B.AIR && b !== B.WATER && b !== B.FLOWER && b !== B.BAMBOO && b !== B.PRAYER_FLAG;
    };

    for (let y = 0; y < HEIGHT; y++) for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const id = c.data[x + z * CHUNK + y * CHUNK * CHUNK];
      if (id === B.AIR) continue;

      if (id === B.FLOWER || id === B.BAMBOO || id === B.PRAYER_FLAG) {
        const tile = BLOCK_TILES[id][1];
        const w = id === B.BAMBOO ? 0.07 : id === B.PRAYER_FLAG ? 0.05 : 0.15;
        const quads = [
          [[w,0,w],[1-w,0,1-w],[w,1,w],[1-w,1,1-w]],
          [[1-w,0,w],[w,0,1-w],[1-w,1,w],[w,1,1-w]]
        ];
        for (const q of quads) {
          const base = fpos.length / 3;
          for (let i = 0; i < 4; i++) {
            const vv = q[i];
            fpos.push(x + vv[0], y + vv[1], z + vv[2]);
            fnor.push(0, 1, 0);
            fcol.push(1, 1, 1);
            fuv.push((tile + FACE_UV[i][0] * 0.998 + 0.001) / TILES, FACE_UV[i][1] * 0.998 + 0.001);
          }
          find.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        }
        continue;
      }

      const isWater = id === B.WATER;
      const tiles = BLOCK_TILES[id];
      for (let f = 0; f < 6; f++) {
        const face = FACES[f];
        const nx0 = ox + x + face.dir[0], ny0 = y + face.dir[1], nz0 = oz + z + face.dir[2];
        const nb = this.getBlock(nx0, ny0, nz0);
        if (isWater) { if (nb !== B.AIR && nb !== B.FLOWER && nb !== B.BAMBOO && nb !== B.PRAYER_FLAG) continue; }
        else if (nb !== B.AIR && nb !== B.WATER && nb !== B.FLOWER) continue;
        const tile = f === 2 ? tiles[0] : f === 3 ? tiles[2] : tiles[1];
        const P = isWater ? wpos : pos, N = isWater ? wnor : nor;
        const C = isWater ? wcol : col, U = isWater ? wuv : uv, I = isWater ? wind : ind;
        const base = P.length / 3;
        for (let i = 0; i < 4; i++) {
          const vv = face.verts[i];
          P.push(x + vv[0], y + vv[1], z + vv[2]);
          N.push(face.dir[0], face.dir[1], face.dir[2]);
          let light = face.shade;
          if (!isWater) {
            // Ambient occlusion from the two edge neighbours and the corner.
            const o1 = vv[face.a1] === 0 ? -1 : 1;
            const o2 = vv[face.a2] === 0 ? -1 : 1;
            const p1 = [nx0, ny0, nz0]; p1[face.a1] += o1;
            const p2 = [nx0, ny0, nz0]; p2[face.a2] += o2;
            const p3 = [nx0, ny0, nz0]; p3[face.a1] += o1; p3[face.a2] += o2;
            const s1 = occl(p1[0], p1[1], p1[2]) ? 1 : 0;
            const s2 = occl(p2[0], p2[1], p2[2]) ? 1 : 0;
            const cc = occl(p3[0], p3[1], p3[2]) ? 1 : 0;
            const ao = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
            light *= 0.62 + 0.38 * (ao / 3);
          }
          C.push(light, light, light);
          U.push((tile + FACE_UV[i][0] * 0.998 + 0.001) / TILES, FACE_UV[i][1] * 0.998 + 0.001);
        }
        I.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    }

    this.removeMeshes(c);
    c.mesh = this.makeMesh(pos, nor, col, uv, ind, this.opaqueMat, ox, oz);
    c.waterMesh = this.makeMesh(wpos, wnor, wcol, wuv, wind, this.waterMat, ox, oz);
    c.floraMesh = this.makeMesh(fpos, fnor, fcol, fuv, find, this.floraMat, ox, oz);
    c.meshed = true;
    c.dirty = false;
  }

  makeMesh(p, n, cl, u, i, mat, ox, oz) {
    if (i.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setIndex(i);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(ox, 0, oz);
    this.scene.add(mesh);
    return mesh;
  }

  prime(px, pz) {
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++)
      this.buildChunk(pcx + dx, pcz + dz);
  }

  update(px, pz) {
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    for (const [key, c] of this.chunks) {
      if (!c.mesh && !c.waterMesh && !c.floraMesh) continue;
      const [cx, cz] = key.split(',').map(Number);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > this.radius + 1) this.removeMeshes(c);
    }
    const need = [];
    for (let dx = -this.radius; dx <= this.radius; dx++)
      for (let dz = -this.radius; dz <= this.radius; dz++) {
        const cx = pcx + dx, cz = pcz + dz;
        const c = this.chunks.get(cx + ',' + cz);
        if (!c || !c.meshed || c.dirty) need.push([cx, cz, dx * dx + dz * dz]);
      }
    need.sort((a, b) => a[2] - b[2]);
    const n = Math.min(2, need.length);
    for (let i = 0; i < n; i++) this.buildChunk(need[i][0], need[i][1]);
  }
}
