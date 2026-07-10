import * as THREE from 'three';
import { B } from './world.js';

const G = 26, JUMP = 8.4, W = 0.3, H = 1.8, EYE = 1.62;

export class Player {
  constructor(world, spawn) {
    this.world = world;
    this.pos = spawn.clone();
    this.spawn = spawn.clone();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
  }

  eye() { return new THREE.Vector3(this.pos.x, this.pos.y + EYE, this.pos.z); }

  collides() {
    const p = this.pos;
    const x0 = Math.floor(p.x - W), x1 = Math.floor(p.x + W);
    const y0 = Math.floor(p.y), y1 = Math.floor(p.y + H - 0.01);
    const z0 = Math.floor(p.z - W), z1 = Math.floor(p.z + W);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++)
      if (this.world.isSolid(x, y, z)) return true;
    return false;
  }

  inWater() {
    return this.world.getBlock(
      Math.floor(this.pos.x), Math.floor(this.pos.y + 0.5), Math.floor(this.pos.z)) === B.WATER;
  }

  update(dt, keys) {
    const water = this.inWater();
    const base = keys.sneak ? 2.0 : keys.sprint ? 6.8 : 4.4;
    const speed = base * (water ? 0.55 : 1);
    const f = (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0);
    const s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let dx = 0, dz = 0;
    if (f || s) {
      const len = Math.hypot(f, s);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      dx = (fx * f + rx * s) / len * speed;
      dz = (fz * f + rz * s) / len * speed;
    }
    this.vel.x = dx; this.vel.z = dz;

    if (water) {
      this.vel.y += (keys.jump ? 16 : -10) * dt;
      this.vel.y = THREE.MathUtils.clamp(this.vel.y, -3, 3);
    } else {
      this.vel.y -= G * dt;
      if (keys.jump && this.onGround) { this.vel.y = JUMP; this.onGround = false; }
    }

    // X axis
    this.pos.x += this.vel.x * dt;
    if (this.collides()) {
      if (this.vel.x > 0) this.pos.x = Math.floor(this.pos.x + W) - W - 0.001;
      else this.pos.x = Math.floor(this.pos.x - W) + 1 + W + 0.001;
      this.vel.x = 0;
    }
    // Z axis
    this.pos.z += this.vel.z * dt;
    if (this.collides()) {
      if (this.vel.z > 0) this.pos.z = Math.floor(this.pos.z + W) - W - 0.001;
      else this.pos.z = Math.floor(this.pos.z - W) + 1 + W + 0.001;
      this.vel.z = 0;
    }
    // Y axis
    this.onGround = false;
    this.pos.y += this.vel.y * dt;
    if (this.collides()) {
      if (this.vel.y < 0) { this.pos.y = Math.floor(this.pos.y) + 1; this.onGround = true; }
      else this.pos.y = Math.floor(this.pos.y + H) - H - 0.001;
      this.vel.y = 0;
    }

    if (this.pos.y < -8) { this.pos.copy(this.spawn); this.vel.set(0, 0, 0); }
  }
}
