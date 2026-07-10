import * as THREE from 'three';
import { createAtlas, blockIcon } from './textures.js';
import { World, B, WATER_LEVEL } from './world.js';
import { Player } from './player.js';
import { AudioEngine } from './audio.js';

// --- Inline SVG icons (no emoji) ---
const ICON_PEAK = '<svg width="13" height="13" viewBox="0 0 24 24"><path d="M3 20 L10 6 L14 13 L17 8 L21 20 Z" fill="#bcd0f7"/></svg>';
const ICON_SUN = '<svg width="13" height="13" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#ffd166"/><g stroke="#ffd166" stroke-width="2" stroke-linecap="round"><line x1="12" y1="1.5" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22.5"/><line x1="1.5" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22.5" y2="12"/><line x1="4.9" y1="4.9" x2="7" y2="7"/><line x1="17" y1="17" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="17" y2="7"/><line x1="7" y1="17" x2="4.9" y2="19.1"/></g></svg>';
const ICON_MOON = '<svg width="13" height="13" viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 A7 7 0 0 0 20 14.5Z" fill="#cdd6f4"/></svg>';
const ICON_RISE = '<svg width="13" height="13" viewBox="0 0 24 24"><circle cx="12" cy="13" r="4.5" fill="#ffb26b"/><line x1="3" y1="20" x2="21" y2="20" stroke="#ffb26b" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_NOTE = '<svg width="12" height="12" viewBox="0 0 24 24"><path d="M9 18V5l10-2v13" stroke="#9fb0d8" fill="none" stroke-width="2"/><circle cx="7" cy="18" r="2.6" fill="#9fb0d8"/><circle cx="17" cy="16" r="2.6" fill="#9fb0d8"/></svg>';

const REGIONS = {
  himal: '\u0938\u0917\u0930\u092e\u093e\u0925\u093e \u0939\u093f\u092e\u093e\u0932 \u00b7 Sagarmatha Highlands',
  mustang: '\u092e\u0941\u0938\u094d\u0924\u093e\u0919 \u092e\u0930\u0941\u092d\u0942\u092e\u093f \u00b7 Mustang Badlands',
  chitwan: '\u091a\u093f\u0924\u0935\u0928 \u091c\u0902\u0917\u0932 \u00b7 Chitwan Jungle',
  tal: '\u092b\u0947\u0935\u093e \u0924\u093e\u0932 \u00b7 Phewa Lakeside',
  pahad: '\u092a\u094b\u0916\u0930\u093e \u0909\u092a\u0924\u094d\u092f\u0915\u093e \u00b7 Pokhara Valley'
};
const BLOCK_NAMES = {
  [B.GRASS]: '\u0918\u093e\u0938 \u00b7 Grass', [B.DIRT]: '\u092e\u093e\u091f\u094b \u00b7 Dirt', [B.STONE]: '\u0922\u0941\u0919\u094d\u0917\u093e \u00b7 Stone',
  [B.SAND]: '\u092c\u093e\u0932\u0941\u0935\u093e \u00b7 Sand', [B.LOG]: '\u0915\u093e\u0920 \u00b7 Log',
  [B.PLANKS]: '\u092b\u0932\u094d\u092f\u093e\u0915 \u00b7 Planks', [B.BRICK]: '\u0907\u0901\u091f\u093e \u00b7 Brick',
  [B.SNOW]: '\u0939\u093f\u0909\u0901 \u00b7 Snow', [B.RHODO]: '\u0917\u0941\u0930\u093e\u0901\u0938 \u00b7 Rhododendron',
  [B.FLOWER]: '\u0932\u093e\u0932\u0940\u0917\u0941\u0930\u093e\u0901\u0938 \u00b7 Laligurans',
  [B.BAMBOO]: '\u092c\u093e\u0901\u0938 \u00b7 Bamboo', [B.CLAY]: '\u092e\u093e\u091f\u094b \u00b7 Clay',
  [B.GRAVEL]: '\u0917\u093f\u091f\u094d\u091f\u0940 \u00b7 Gravel', [B.ICE]: '\u0939\u093f\u092e \u00b7 Ice'
};
const TOASTS = [
  '\u091f\u093e\u0922\u093e\u0915\u094b \u0917\u093e\u0909\u0901\u092c\u093e\u091f \u092e\u0903\u092e\u0903\u0915\u094b \u092c\u093e\u0938\u094d\u0928\u093e \u0906\u092f\u094b\u2026 the smell of momo drifts from a village',
  '\u091a\u093f\u092f\u093e \u0916\u093e\u0928\u0947 \u092c\u0947\u0932\u093e \u092d\u092f\u094b! time for a warm cup of chiya',
  'Prayer flags flutter somewhere in the mountain wind',
  '\u0915\u0924\u0948 \u092e\u093e\u0926\u0932 \u092c\u091c\u093f\u0930\u0939\u0947\u0915\u094b \u091b\u2026 a madal drum echoes across the hills',
  'Dal bhat power, 24 hour!',
  '\u0939\u093f\u092e\u093e\u0932\u092e\u093e \u0939\u093f\u0909\u0901 \u091a\u092e\u094d\u0915\u093f\u0930\u0939\u0947\u091b\u2026 snow glitters on the high Himal',
  'A yak caravan crosses a distant ridge',
  '\u0938\u093e\u0930\u0902\u0917\u0940\u0915\u094b \u0927\u0941\u0928 \u0939\u093e\u0935\u093e\u092e\u093e\u2026 a sarangi tune floats on the breeze',
  'Somewhere, sel roti is frying golden and sweet',
  '\u0932\u093e\u0932\u0940\u0917\u0941\u0930\u093e\u0901\u0938 \u092b\u0941\u0932\u0947\u0915\u094b \u091b\u2026 the laligurans are in bloom',
  'Terraced fields glow green after the rain',
  'A familiar folk melody drifts from the village square'
];

// --- Renderer / scene ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b9e8);
scene.fog = new THREE.Fog(0x87b9e8, 35, 110);

const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 500);

const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a3b2a, 0.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d0, 1.2);
sun.position.set(60, 100, 40);
scene.add(sun);

// --- Materials & world ---
const atlas = createAtlas();
const opaqueMat = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
const waterMat = new THREE.MeshLambertMaterial({
  map: atlas, vertexColors: true, transparent: true, opacity: 0.72,
  side: THREE.DoubleSide, depthWrite: false
});
const floraMat = new THREE.MeshLambertMaterial({
  map: atlas, vertexColors: true, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide
});
const world = new World(scene, opaqueMat, waterMat, floraMat, 4);

// --- Player ---
const SPAWN_X = 8.5, SPAWN_Z = 18.5;
const spawnH = Math.max(world.heightAt(Math.floor(SPAWN_X), Math.floor(SPAWN_Z)), WATER_LEVEL) + 2;
const player = new Player(world, new THREE.Vector3(SPAWN_X, spawnH, SPAWN_Z));
world.prime(player.pos.x, player.pos.z);

// --- Sky: stars, sun, moon, clouds ---
const skyGroup = new THREE.Group();
scene.add(skyGroup);

const starPts = [];
for (let i = 0; i < 400; i++) {
  const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.48;
  const r = 340;
  starPts.push(Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r + 20, Math.sin(th) * Math.cos(ph) * r);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xffffff, size: 1.6, sizeAttenuation: false,
  transparent: true, opacity: 0, fog: false, depthWrite: false
});
skyGroup.add(new THREE.Points(starGeo, starMat));

function discTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.55, outer);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: discTexture('#fff9e0', '#ffc24d'), transparent: true, fog: false, depthWrite: false
}));
sunSprite.scale.set(52, 52, 1);
skyGroup.add(sunSprite);
const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: discTexture('#f2f5ff', '#a9b6d8'), transparent: true, fog: false, depthWrite: false
}));
moonSprite.scale.set(34, 34, 1);
skyGroup.add(moonSprite);

const cloudMat = new THREE.MeshBasicMaterial({
  color: 0xffffff, transparent: true, opacity: 0.5, fog: false,
  depthWrite: false, side: THREE.DoubleSide
});
const clouds = [];
for (let i = 0; i < 26; i++) {
  const w = 18 + Math.random() * 30;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.55), cloudMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set((Math.random() - 0.5) * 500, 82 + Math.random() * 8, (Math.random() - 0.5) * 500);
  m.userData.s = 1.2 + Math.random() * 1.6;
  skyGroup.add(m);
  clouds.push(m);
}

// --- Block highlight ---
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.6 })
);
highlight.visible = false;
scene.add(highlight);

// --- Audio ---
const audio = new AudioEngine();

// --- UI elements ---
const overlay = document.getElementById('overlay');
const hud = document.getElementById('hud');
const regionEl = document.getElementById('region');
const clockEl = document.getElementById('clock');
const coordsEl = document.getElementById('coords');
const toastEl = document.getElementById('toast');
const itemEl = document.getElementById('itemname');
const musicEl = document.getElementById('music');
const hotbarEl = document.getElementById('hotbar');
const watertint = document.getElementById('watertint');

function setMusicLabel(on) {
  musicEl.innerHTML = ICON_NOTE + ' music: ' + (on ? 'on' : 'off') + ' (M)';
}
setMusicLabel(true);

const HOTBAR = [B.GRASS, B.DIRT, B.STONE, B.SAND, B.LOG, B.PLANKS, B.BRICK, B.SNOW, B.FLOWER];
let slot = 0;
const slotEls = HOTBAR.map((id, i) => {
  const el = document.createElement('div');
  el.className = 'slot' + (i === 0 ? ' sel' : '');
  el.style.backgroundImage = `url(${blockIcon(id)})`;
  el.innerHTML = `<span>${i + 1}</span>`;
  hotbarEl.appendChild(el);
  return el;
});

let itemTimer = null;
function selectSlot(i) {
  slotEls[slot].classList.remove('sel');
  slot = i;
  slotEls[slot].classList.add('sel');
  itemEl.textContent = BLOCK_NAMES[HOTBAR[slot]];
  itemEl.classList.add('show');
  clearTimeout(itemTimer);
  itemTimer = setTimeout(() => itemEl.classList.remove('show'), 1400);
}

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 5200);
}
setInterval(() => {
  if (document.pointerLockElement === canvas)
    toast(TOASTS[Math.floor(Math.random() * TOASTS.length)]);
}, 52000);

// --- Input ---
const keys = {};
const KEYMAP = {
  KeyW: 'fwd', KeyS: 'back', KeyA: 'left', KeyD: 'right',
  Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint',
  ControlLeft: 'sneak', KeyC: 'sneak'
};
document.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code.startsWith('Digit')) {
    const n = parseInt(e.code.slice(5), 10);
    if (n >= 1 && n <= 9) selectSlot(n - 1);
  }
  if (e.code === 'KeyM') setMusicLabel(audio.toggleMusic());
});
document.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });

document.addEventListener('wheel', (e) => {
  if (document.pointerLockElement !== canvas) return;
  selectSlot((slot + (e.deltaY > 0 ? 1 : -1) + 9) % 9);
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0022, -1.55, 1.55);
});

overlay.addEventListener('click', () => {
  audio.init();
  canvas.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  overlay.style.display = locked ? 'none' : 'flex';
  hud.style.display = locked ? 'block' : 'none';
  if (!locked) { for (const k in keys) keys[k] = false; stopHold(); }
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// --- Raycasting & interaction ---
function raycast() {
  const origin = camera.position;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let prev = null, lx = null, ly = null, lz = null;
  for (let t = 0; t < 6; t += 0.02) {
    const px = origin.x + dir.x * t, py = origin.y + dir.y * t, pz = origin.z + dir.z * t;
    const bx = Math.floor(px), by = Math.floor(py), bz = Math.floor(pz);
    if (bx === lx && by === ly && bz === lz) continue;
    lx = bx; ly = by; lz = bz;
    const id = world.getBlock(bx, by, bz);
    if (id !== B.AIR && id !== B.WATER) return { hit: [bx, by, bz], prev, id };
    prev = [bx, by, bz];
  }
  return null;
}

function intersectsPlayer(bx, by, bz) {
  const p = player.pos;
  return bx + 1 > p.x - 0.3 && bx < p.x + 0.3 &&
         by + 1 > p.y && by < p.y + 1.8 &&
         bz + 1 > p.z - 0.3 && bz < p.z + 0.3;
}

function doAction(button) {
  const r = raycast();
  if (!r) return;
  if (button === 0) {
    if (r.hit[1] > 0) {
      world.setBlock(r.hit[0], r.hit[1], r.hit[2], B.AIR);
      audio.sfx('break');
    }
  } else if (button === 2 && r.prev) {
    const [bx, by, bz] = r.prev;
    const cur = world.getBlock(bx, by, bz);
    const placing = HOTBAR[slot];
    if ((cur === B.AIR || cur === B.WATER) &&
        (placing === B.FLOWER || !intersectsPlayer(bx, by, bz))) {
      world.setBlock(bx, by, bz, placing);
      audio.sfx(cur === B.WATER ? 'splash' : 'place');
    }
  }
}

let holdInterval = null;
function stopHold() {
  if (holdInterval) { clearInterval(holdInterval); holdInterval = null; }
}
document.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== canvas) return;
  doAction(e.button);
  stopHold();
  holdInterval = setInterval(() => doAction(e.button), 230);
});
document.addEventListener('mouseup', stopHold);

// --- Day / night cycle ---
let dayT = 0.32;
const COL_NIGHT = new THREE.Color(0x0b1026);
const COL_DAY = new THREE.Color(0x87b9e8);
const COL_DAWN = new THREE.Color(0xff9e6d);
const skyTmp = new THREE.Color();

function updateDay(dt) {
  dayT = (dayT + dt / 480) % 1;
  const ang = (dayT - 0.25) * Math.PI * 2;
  const sunH = Math.sin(ang);
  const d = THREE.MathUtils.clamp((sunH + 0.2) / 0.55, 0, 1);
  skyTmp.copy(COL_NIGHT).lerp(COL_DAY, d);
  if (Math.abs(sunH) < 0.3) skyTmp.lerp(COL_DAWN, (1 - Math.abs(sunH) / 0.3) * 0.45);
  scene.background = skyTmp;
  scene.fog.color.copy(skyTmp);
  sun.intensity = Math.max(0.08, sunH) * 1.35;
  hemi.intensity = 0.25 + d * 0.55;
  sun.position.set(Math.cos(ang) * 100, Math.sin(ang) * 100, 40);

  skyGroup.position.set(player.pos.x, 0, player.pos.z);
  starMat.opacity = THREE.MathUtils.clamp(-sunH * 1.6, 0, 1) * 0.9;
  const sd = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.35).normalize();
  sunSprite.position.copy(sd).multiplyScalar(330);
  moonSprite.position.copy(sd).multiplyScalar(-330);
  cloudMat.opacity = 0.2 + d * 0.35;
  for (const cl of clouds) {
    cl.position.x += cl.userData.s * dt;
    if (cl.position.x > 260) cl.position.x = -260;
  }
}

function timeLabel() {
  if (dayT >= 0.20 && dayT < 0.35) return ICON_RISE + ' \u092c\u093f\u0939\u093e\u0928 \u00b7 Morning';
  if (dayT >= 0.35 && dayT < 0.65) return ICON_SUN + ' \u0926\u093f\u0909\u0901\u0938\u094b \u00b7 Day';
  if (dayT >= 0.65 && dayT < 0.80) return ICON_RISE + ' \u0938\u093e\u0901\u091d \u00b7 Evening';
  return ICON_MOON + ' \u0930\u093e\u0924 \u00b7 Night';
}

// --- HUD ---
function updateHUD() {
  const p = player.pos;
  regionEl.innerHTML = ICON_PEAK + ' ' + REGIONS[world.biomeAt(Math.floor(p.x), Math.floor(p.z))];
  clockEl.innerHTML = timeLabel();
  coordsEl.textContent = `x ${Math.floor(p.x)} \u00b7 y ${Math.floor(p.y)} \u00b7 z ${Math.floor(p.z)}`;
}

function updateHighlight() {
  const r = document.pointerLockElement === canvas ? raycast() : null;
  if (r) {
    highlight.visible = true;
    highlight.position.set(r.hit[0] + 0.5, r.hit[1] + 0.5, r.hit[2] + 0.5);
  } else highlight.visible = false;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Main loop ---
const clock = new THREE.Clock();
let frame = 0, stepAcc = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const locked = document.pointerLockElement === canvas;
  if (locked) {
    player.update(dt, keys);
    const moving = keys.fwd || keys.back || keys.left || keys.right;
    if (moving && player.onGround) {
      stepAcc += dt * (keys.sprint ? 1.5 : keys.sneak ? 0.5 : 1);
      if (stepAcc > 0.42) { audio.footstep(); stepAcc = 0; }
    } else stepAcc = 0.3;
  }

  camera.quaternion.setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ'));
  camera.position.copy(player.eye());

  world.update(player.pos.x, player.pos.z);
  updateDay(dt);
  updateHighlight();

  const eyeBlock = world.getBlock(
    Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
  watertint.style.display = eyeBlock === B.WATER ? 'block' : 'none';

  if (++frame % 20 === 0) updateHUD();
  renderer.render(scene, camera);
}
updateHUD();
animate();
