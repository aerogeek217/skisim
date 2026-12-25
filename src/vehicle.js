// Anything you can ride: how it moves, what it runs into, and the mess it leaves.
import * as THREE from 'three';
import { clamp, sstep } from './mountain.js';
import { wall } from './doll.js';
import { core } from './trees.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), G = 9.81, R = Math.random, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const SPEC = {
  sled: { n: 'snowmobile', top: 28, acc: 11, brake: 13, turn: 2.35, grip: 5.4, r: .95, wide: .42, view: 2.1, rise: .55, seat: [0, .86, .32], roll: .9, soft: 1.1, crash: 7, eng: 1 },
  cat: { n: 'snowcat', top: 11, acc: 5, brake: 9, turn: 1, grip: 14, r: 2.3, wide: 1.75, view: 7.5, rise: 2.4, seat: [-.42, 1.62, -1.25], roll: 2.6, soft: 2.2, crash: 99, hug: .5, mow: 5.5, eng: 1 },
  tob: { n: 'rescue sled', top: 34, acc: 0, brake: 6, turn: 1.5, grip: 2.4, r: .62, wide: .2, view: .9, rise: .1, seat: [0, .44, .35], roll: .22, soft: .8, crash: 6 },
};
// how heavy they are, and circles that cover the shape from above: [along the length, radius]
export const MASS = { sled: 1, cat: 16, tob: .25 }, HULL = { sled: [[-.6, .72], [.6, .72]], cat: [[-1.6, 2.5], [1.8, 2.5]], tob: [[0, .55]] };
export const shell = (k, x, z, yaw, px, pz, r) => { let b = null, m = 0; for (const [a, h] of HULL[k]) { const cx = x - Math.sin(yaw) * a, cz = z + Math.cos(yaw) * a, dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz) || 1e-3, o = h + r - d; if (o > m) { m = o; b = [dx / d, dz / d, o]; } } return b; };
// both hands on the handlebars
export const grips = (s, q, p) => { for (let k = 0; k < 2; k++) s.hand[k].set(k ? .32 : -.32, 1.075, -.175).applyQuaternion(q).add(p); };
const nm = V(), xa = V(), za = V(), mt4 = new THREE.Matrix4(), qr = new THREE.Quaternion(), fw = V();
export class Vehicle {
  constructor(g, k, x, z, yaw, c = [1, 1, 1]) { this.g = g; this.k = k; this.S = SPEC[k]; this.hull = HULL[k]; this.p = V(x, g.m.height(x, z), z); this.v = V(); this.yaw = yaw; this.up = g.m.normal(x, z, V(), 1.6).clone(); this.c = c; this.q = new THREE.Quaternion(); this.lean = 0; this.air = false; this.vy = 0; this.lift = 0; this.rev = 0; this.trod = 0; this.face(); }
  face() { const f = fw.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw)), n = this.up; f.addScaledVector(n, -f.dot(n)).normalize(); za.copy(f).negate(); xa.crossVectors(n, za).normalize(); this.q.setFromRotationMatrix(mt4.makeBasis(xa, n, za)); if (this.lean) this.q.multiply(qr.setFromAxisAngle(V(0, 0, 1), -this.lean)); }
  get speed() { return Math.hypot(this.v.x, this.v.z); }
  // i: { steer, go, brake }. Returns what it ran into, if anything: { q: how hard, nx, nz, T, vn: how hard it landed }
  step(dt, i, driven = 1) {
    const { S, g, p, v } = this, m = g.m, sp = this.speed; let out = null; if (!this.air) this.push(dt, i, driven);
    else { this.vy -= G * dt; this.yaw += i.steer * .8 * dt; this.airT += dt; this.rev = damp(this.rev, S.acc ? .35 + i.go * .65 : 0, 7, dt); }
    p.x += v.x * dt; p.z += v.z * dt; const e = m.edge(m.N, p.x, p.z); if (e < 40) { p.x -= v.x * dt; p.z -= v.z * dt; v.multiplyScalar(-.3); }
    out = this.bang(dt); const h = m.height(p.x, p.z);
    if (!this.air) { const dh = (h - p.y) / dt; this.fv = Math.max(dh, (this.fv ?? dh) - G * dt); this.lift = this.fv > dh + 1e-4 ? this.lift + (this.fv - dh) * dt : 0; if (this.lift > (S.hug || .13) && sp > 5) { this.air = true; this.airT = 0; this.vy = Math.min(9, this.fv); p.y = h + .1; this.lift = 0; } else p.y = h; }
    else { p.y += this.vy * dt; if (p.y <= h) { const n = m.normal(p.x, p.z, nm, S.soft), gv = -(n.x * v.x + n.z * v.z) / n.y, vn = (gv - this.vy) * n.y; p.y = h; this.air = false; this.fv = undefined; this.lift = 0; if (vn > 1.5) out = { ...(out || { q: 0, nx: 0, nz: 0 }), vn }; } }
    const want = this.air ? UP : m.normal(p.x, p.z, nm, S.soft); this.up.lerp(want, 1 - Math.exp(-dt * (this.air ? .8 : this.k === 'cat' ? 4 : 9))).normalize(); this.face(); return out;
  }
  // what it does on the ground
  push(dt, i, driven) {
    if (this.swept > 0) { /* moving snow has it, and brakes and steering do nothing */ this.swept -= dt; this.slip = this.speed; this.rev = damp(this.rev, this.S.acc ? .28 + i.go * .7 : 0, 5, dt); return; }
    const { S, g, p, v } = this, m = g.m, fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx; let vf = v.x * fx + v.z * fz, vr = v.x * rx + v.z * rz; const sp = Math.abs(vf);
    const n = m.normal(p.x, p.z, nm, S.soft), ax = G * n.x * n.y, az = G * n.z * n.y, gf = ax * fx + az * fz, gr = ax * rx + az * rz, go = S.acc ? i.go : 0; let a = gf + go * S.acc * clamp(1.12 - vf / S.top, 0, 1.1); const slide = i.brake > .3 && sp > 7 && Math.abs(i.steer) > .3; if (i.brake > .05) a -= vf > .4 ? i.brake * S.brake * (slide ? .45 : 1) : S.acc ? i.brake * 4 * (1 + clamp(vf, -4.5, 0) / 4.5) : 0; const mu = S.acc ? (go > .1 ? .5 : driven ? 2.1 : 2.9) + (1 - g.m.mask('groom', p.x, p.z)) : .35; vf += a * dt; vf -= Math.sign(vf) * Math.min(Math.abs(vf), mu * dt); vf -= vf * Math.abs(vf) * .0026 * dt; if (S.acc && !go && i.brake < .1 && Math.abs(vf) < .5 && Math.abs(gf) < 5) { vf = 0; vr *= .8; }
    if (sp > S.top) vf -= (sp - S.top) * Math.sign(vf) * dt; const grip = S.grip * (slide ? .22 : go > .6 && Math.abs(i.steer) > .7 && sp > 9 ? .55 : 1); vr += gr * dt * (this.k === 'cat' ? .1 : .6); vr *= Math.exp(-grip * dt); const w = i.steer * S.turn * sstep(.1, 4.5, sp) * Math.sign(vf || 1) / (1 + Math.max(0, sp - 9) * .05) * (slide ? 1.5 : 1); this.yaw += w * dt; v.set(fx * vf + rx * vr, 0, fz * vf + rz * vr); this.slip = Math.abs(vr); this.lean = damp(this.lean, clamp(w * vf * .012, -.22, .22), 6, dt); this.rev = damp(this.rev, S.acc ? .28 + go * .5 + sp / S.top * .35 : 0, 5, dt);
  }
  // trees, posts and buildings
  bang() {
    const { S, g, p, v } = this; let out = null; const hit = (nx, nz, T) => { const vn = -(v.x * nx + v.z * nz); if (vn > 0) { v.x += nx * vn * 1.2; v.z += nz * vn * 1.2; if (!out || vn > out.q) out = { q: vn, nx, nz, T }; } };
    g.w.forest.around(p.x, p.z, S.r + 2, (x, z, h, k, c, i) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-3, r = core(k, h) * .85 + S.r * .72; if (d >= r) return; const T = { x, z, h, c, i }; if (h < (S.mow || 3)) { if (this.speed > 2) g.knocks.trunk({ ...T, q: 3 }, 3, v.x, v.z, p.y, 0); v.multiplyScalar(.985); return; } p.x = x + dx / d * r; p.z = z + dz / d * r; hit(dx / d, dz / d, T); });
    const C = g.cells.get(Math.floor(p.x / 64) + ',' + Math.floor(p.z / 64)); if (C) for (const s of C) { if (s.r) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1e-3, r = s.r + S.r * .72; if (d < r) { p.x = s.x + dx / d * r; p.z = s.z + dz / d * r; hit(dx / d, dz / d); } } else { const w = wall(s, p.x, p.z, S.r); if (w) { const nx = w[2] - p.x, nz = w[3] - p.z, d = Math.hypot(nx, nz) || 1; p.x = w[2]; p.z = w[3]; hit(nx / d, nz / d); } } }
    g.drive?.meet(this, (q, nx, nz) => { if (!out || q > out.q) out = { q, nx, nz }; }); return out;
  }
  // tracks, flying snow and noise
  mess(dt, cam, id) {
    const g = this.g, { p, v, k } = this, D = Math.hypot(p.x - cam.x, p.z - cam.z), sp = this.speed; if (D > 260) return; const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw); if (this.air) { g.tracks.lift('v' + id); return; } if (sp > .4) { if (k === 'cat') { this.trod += sp * dt; if (this.trod > 2.2) { this.trod = 0; g.tracks.wipe(p.x - fx * 3, p.z - fz * 3, 3); } } else g.tracks.pen('v' + id, p.x - fx * .6, p.z - fz * .6, k === 'sled' ? .3 : .26, .06, .04, .8); }
    if (k !== 'cat' && sp > 4) { const n = dt * (sp * 2.2 + (this.slip || 0) * 16) * (g.w.q.parts || 1); for (let i = 0; i < 9 && R() < n - i; i++) { const pf = R() < .34 ? 1 : 0; g.spray.emit(p.x - fx * 1.3 + (R() - .5) * .5, p.y + .12, p.z - fz * 1.3 + (R() - .5) * .5, v.x * .45 - fx * 3 * R() + (R() - .5) * 2, 1 + R() * 2.6, v.z * .45 - fz * 3 * R() + (R() - .5) * 2, pf ? .16 + R() * .26 : .012 + R() * .025, .6 + R() * .8, pf, p.y); } }
  }
}
