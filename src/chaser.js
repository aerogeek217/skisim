// Someone on skis who goes where they're told: ski patrol on their way to help you, or to have a word.
import * as THREE from 'three';
import { clamp } from './mountain.js';
import { newPose, poseSki } from './crew.js';
import { wall } from './doll.js';
import { core } from './trees.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const PATROL = { jacket: '#b3201c', accent: '#17191d', pants: '#17191d', helmet: '#e9e6df', gear: '#c8452c', lens: .55, cross: 1 };
// a way round trees, posts and buildings: which way to lean, from -1 to 1
export function dodge(g, x, z, yaw, look, wide) {
  const fx = Math.sin(yaw), fz = -Math.cos(yaw); let push = 0; const see = (tx, tz, r) => { const dx = tx - x, dz = tz - z, a = dx * fx + dz * fz; if (a < -.5 || a > look) return; const lat = -dx * fz + dz * fx, w = wide + r - Math.abs(lat); if (w > 0) push -= Math.sign(lat || 1) * w * (1.15 - a / look) / wide; };
  g.w.forest.around(x + fx * look * .5, z + fz * look * .5, look * .6, (tx, tz, h, k) => see(tx, tz, core(k, h))); const C = g.cells.get(Math.floor((x + fx * look * .4) / 64) + ',' + Math.floor((z + fz * look * .4) / 64)); if (C) for (const s of C) if (s.r) see(s.x, s.z, s.r); else if (Math.abs(s.x - x) < s.R + look && Math.abs(s.z - z) < s.R + look) see(s.x, s.z, s.R * .8); return clamp(push, -1.6, 1.6);
}
export function outOfWalls(g, o, r) { const C = g.cells.get(Math.floor(o.x / 64) + ',' + Math.floor(o.z / 64)); let hit = 0; if (C) for (const s of C) { if (s.r) { const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz), R = s.r + r; if (d < R && d > 1e-4) { o.x = s.x + dx / d * R; o.z = s.z + dz / d * R; hit = 1; } } else { const w = wall(s, o.x, o.z, r); if (w) { o.x = w[2]; o.z = w[3]; hit = 1; } } } return hit; }
export class Chaser {
  constructor(g, id, look = PATROL) { Object.assign(this, { g, id, look, x: 0, z: 0, y: 0, yaw: 0, v: 0, lean: 0, ph: 0, hit: null, brace: 0, hop: 0, rest: 0, crouch: 0, t: 0, on: 0, air: 0, D: 0, id0: id }); this.pose = newPose(); this.n = V(0, 1, 0); }
  start(x, z, yaw, v = 0) { this.x = x; this.z = z; this.y = this.g.m.height(x, z); this.yaw = yaw; this.v = v; this.lean = 0; this.hit = null; this.on = 1; this.t = 0; this.crouch = 0; this.g.tracks.lift('c' + this.id); this.g.tracks.lift('c' + this.id + 'b'); return this; }
  // ski towards a place. top: how fast, stop: how close is close enough. Returns how far there is to go.
  step(dt, tx, tz, top, stop = 0) {
    this.t += dt; const g = this.g; if (this.hit) { const b = this.hit; this.x = b.x; this.z = b.z; this.y = b.y; this.yaw = b.yaw; this.v = 0; return 1e3; } if (this.brace > 0) this.brace -= dt; this.hop *= Math.exp(-dt * 3); const dx = tx - this.x, dz = tz - this.z, D = Math.hypot(dx, dz), want = Math.atan2(dx, -dz), av = this.v > 1.5 && D > 6 ? dodge(g, this.x, this.z, this.yaw, Math.min(20, 4 + this.v), 1.5) : 0, e = wrap(want - this.yaw), w = clamp(e * 2.6 * (Math.abs(av) > .2 ? .4 : 1) + av * 2.4, -2.9, 2.9) * (D < stop ? 0 : 1);
    this.yaw += w * dt; const lim = D < stop ? 0 : Math.min(top, 1.5 + (D - stop) * 1.3 + 1) * (Math.abs(e) > 1.4 && D < 14 ? .45 : 1); this.v += clamp(lim - this.v, -13 * dt, 7.5 * dt); this.v = Math.max(0, this.v); const nx = this.x + Math.sin(this.yaw) * this.v * dt, nz = this.z - Math.cos(this.yaw) * this.v * dt; this.x = nx; this.z = nz; if (outOfWalls(g, this, .5)) this.v *= Math.exp(-dt * 6);
    g.w.forest.around(this.x, this.z, 2.2, (x, z, h, k) => { const a = this.x - x, b = this.z - z, d = Math.hypot(a, b), r = .25 + core(k, h); if (d < r && d > 1e-4) { this.x = x + a / d * r; this.z = z + b / d * r; } }); this.y = g.m.height(this.x, this.z); this.lean += (clamp(w * this.v / 16, -.75, .75) - this.lean) * Math.min(1, dt * 6); this.ph += dt * (2.5 + this.v * .25); this.up = (g.m.coarse(this.x + Math.sin(this.yaw) * 4, this.z - Math.cos(this.yaw) * 4) - g.m.coarse(this.x, this.z)) / 4; return D;
  }
  // let the crowd code know they're here, so you can knock them over like anyone else
  see() { if (!this.hit) this.g.chaos.see(this.id, this.x, this.y, this.z, this.yaw, this.v, 'patrol', this.look, 0, 0, 0, this); }
  draw(c) {
    if (this.hit) return; const g = this.g, D = this.D = Math.hypot(this.x - c.x, this.z - c.z); if (D > 420 || !g.crew.shows(this.x, this.y, this.z)) return; const row = g.people.row(this.id, () => this.look); if (!row) return; const F = V(Math.sin(this.yaw), 0, -Math.cos(this.yaw)), pl = g.pl.p, idle = clamp(1 - this.v, 0, 1), look = V(pl.x - this.x, 0, pl.z - this.z); if (look.lengthSq() < .01) look.copy(F); look.normalize(); if (look.dot(F) < .1) look.lerp(F, .6).normalize(); look.y = -.06; const sk = this.up > -.05 && this.v > .4 ? 1 : 0; this.sk = (this.sk || 0) + (sk - (this.sk || 0)) * .08; g.m.normal(this.x, this.z, this.n, 1.2);
    poseSki(this.pose, { p: V(this.x, this.y, this.z), f: F, n: this.n, lean: this.lean, edge: this.lean * 1.15, crouch: Math.max(this.crouch, .2 + Math.abs(this.lean) * .3 + clamp(this.v / 30, 0, .3)), twist: 0, wedge: 0, tuck: 0, air: 0, plant: [0, 0], skate: this.sk, phase: this.ph, look, breath: this.t * 1.6 + this.id, gnd: D < 45 ? (x, z) => g.m.height(x, z) : null, sink: 0, sw: false, idle, grab: 0, pitch: 0, flow: 0, unstrap: 0, sway: 0, poles: !this.brawl }); if (this.arm) this.arm(this.pose); g.crew.draw(row, this.pose, D);
    if (D < 130 && this.v > .5) for (const s of [-1, 1]) g.tracks.pen('c' + this.id + (s > 0 ? 'b' : ''), this.x + Math.cos(this.yaw) * s * .13, this.z + Math.sin(this.yaw) * s * .13, .05, .03, .02, .6);
  }
}
