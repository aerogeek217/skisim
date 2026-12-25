// Snowmobiles, snowcats and ski patrol's sled, and what happens once you've helped yourself to one.
import * as THREE from 'three';
import { clamp, sstep } from './mountain.js';
import { newPose, poseRide, poseSit } from './crew.js';
import { wall } from './doll.js';
import { core } from './trees.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), G = 9.81, R = Math.random, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const SPEC = {
  sled: { n: 'snowmobile', top: 28, acc: 11, brake: 13, turn: 2.35, grip: 5.4, r: .95, wide: .42, view: 2.1, rise: .55, seat: [0, .86, .32], roll: .9, soft: 1.1, crash: 7 },
  cat: { n: 'snowcat', top: 11, acc: 5, brake: 9, turn: 1, grip: 14, r: 2.3, wide: 1.75, view: 7.5, rise: 2.4, seat: [-.42, 1.62, -1.25], roll: 2.6, soft: 2.2, crash: 99 },
  tob: { n: 'rescue sled', top: 34, acc: 0, brake: 6, turn: 1.5, grip: 2.4, r: .62, wide: .2, view: .9, rise: .1, seat: [0, .44, .35], roll: .22, soft: .8, crash: 6 },
};
// how heavy they are, and circles that cover the shape from above: [along the length, radius]
const MASS = { sled: 1, cat: 16, tob: .25 }, HULL = { sled: [[-.6, .72], [.6, .72]], cat: [[-1.6, 2.5], [1.8, 2.5]], tob: [[0, .55]] };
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
    const { S, g, p, v } = this, m = g.m, fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx; let vf = v.x * fx + v.z * fz, vr = v.x * rx + v.z * rz, out = null; const sp = Math.abs(vf);
    if (!this.air) {
      const n = m.normal(p.x, p.z, nm, S.soft), ax = G * n.x * n.y, az = G * n.z * n.y, gf = ax * fx + az * fz, gr = ax * rx + az * rz, go = S.acc ? i.go : 0; let a = gf + go * S.acc * clamp(1.12 - vf / S.top, 0, 1.1); const slide = i.brake > .3 && sp > 7 && Math.abs(i.steer) > .3; if (i.brake > .05) a -= vf > .4 ? i.brake * S.brake * (slide ? .45 : 1) : S.acc ? i.brake * 4 * (1 + clamp(vf, -4.5, 0) / 4.5) : 0; const mu = S.acc ? (go > .1 ? .5 : driven ? 2.1 : 2.9) + (1 - g.m.mask('groom', p.x, p.z)) : .35; vf += a * dt; vf -= Math.sign(vf) * Math.min(Math.abs(vf), mu * dt); vf -= vf * Math.abs(vf) * .0026 * dt; if (S.acc && !go && i.brake < .1 && Math.abs(vf) < .5 && Math.abs(gf) < 5) { vf = 0; vr *= .8; }
      if (sp > S.top) vf -= (sp - S.top) * Math.sign(vf) * dt; const grip = S.grip * (slide ? .22 : go > .6 && Math.abs(i.steer) > .7 && sp > 9 ? .55 : 1); vr += gr * dt * (this.k === 'cat' ? .1 : .6); vr *= Math.exp(-grip * dt); const w = i.steer * S.turn * sstep(.1, 4.5, sp) * Math.sign(vf || 1) / (1 + Math.max(0, sp - 9) * .05) * (slide ? 1.5 : 1); this.yaw += w * dt; v.set(fx * vf + rx * vr, 0, fz * vf + rz * vr); this.slip = Math.abs(vr); this.lean = damp(this.lean, clamp(w * vf * .012, -.22, .22), 6, dt); this.rev = damp(this.rev, S.acc ? .28 + go * .5 + sp / S.top * .35 : 0, 5, dt);
    } else { this.vy -= G * dt; this.yaw += i.steer * .8 * dt; this.airT += dt; this.rev = damp(this.rev, S.acc ? .35 + i.go * .65 : 0, 7, dt); }
    p.x += v.x * dt; p.z += v.z * dt; const e = m.edge(m.N, p.x, p.z); if (e < 40) { p.x -= v.x * dt; p.z -= v.z * dt; v.multiplyScalar(-.3); }
    out = this.bang(dt); const h = m.height(p.x, p.z);
    if (!this.air) { const dh = (h - p.y) / dt; this.fv = Math.max(dh, (this.fv ?? dh) - G * dt); this.lift = this.fv > dh + 1e-4 ? this.lift + (this.fv - dh) * dt : 0; if (this.lift > (this.k === 'cat' ? .5 : .13) && sp > 5) { this.air = true; this.airT = 0; this.vy = Math.min(9, this.fv); p.y = h + .1; this.lift = 0; } else p.y = h; }
    else { p.y += this.vy * dt; if (p.y <= h) { const n = m.normal(p.x, p.z, nm, S.soft), gv = -(n.x * v.x + n.z * v.z) / n.y, vn = (gv - this.vy) * n.y; p.y = h; this.air = false; this.fv = undefined; this.lift = 0; if (vn > 1.5) out = { ...(out || { q: 0, nx: 0, nz: 0 }), vn }; } }
    const want = this.air ? UP : m.normal(p.x, p.z, nm, S.soft); this.up.lerp(want, 1 - Math.exp(-dt * (this.air ? .8 : this.k === 'cat' ? 4 : 9))).normalize(); this.face(); return out;
  }
  // trees, posts and buildings
  bang() {
    const { S, g, p, v } = this; let out = null; const hit = (nx, nz, T) => { const vn = -(v.x * nx + v.z * nz); if (vn > 0) { v.x += nx * vn * 1.2; v.z += nz * vn * 1.2; if (!out || vn > out.q) out = { q: vn, nx, nz, T }; } };
    g.w.forest.around(p.x, p.z, S.r + 2, (x, z, h, k, c, i) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-3, r = core(k, h) * .85 + S.r * .72; if (d >= r) return; const T = { x, z, h, c, i }; if (h < (this.k === 'cat' ? 5.5 : 3)) { if (this.speed > 2) g.knocks.trunk({ ...T, q: 3 }, 3, v.x, v.z, p.y, 0); v.multiplyScalar(.985); return; } p.x = x + dx / d * r; p.z = z + dz / d * r; hit(dx / d, dz / d, T); });
    const C = g.cells.get(Math.floor(p.x / 64) + ',' + Math.floor(p.z / 64)); if (C) for (const s of C) { if (s.r) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1e-3, r = s.r + S.r * .72; if (d < r) { p.x = s.x + dx / d * r; p.z = s.z + dz / d * r; hit(dx / d, dz / d); } } else { const w = wall(s, p.x, p.z, S.r); if (w) { const nx = w[2] - p.x, nz = w[3] - p.z, d = Math.hypot(nx, nz) || 1; p.x = w[2]; p.z = w[3]; hit(nx / d, nz / d); } } }
    g.drive?.meet(this, (q, nx, nz) => { if (!out || q > out.q) out = { q, nx, nz }; }); return out;
  }
  // tracks, flying snow and noise
  mess(dt, cam, id) {
    const g = this.g, { p, v, k } = this, D = Math.hypot(p.x - cam.x, p.z - cam.z), sp = this.speed; if (D > 260) return; const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw); if (this.air) { g.tracks.lift('v' + id); return; } if (sp > .4) { if (k === 'cat') { this.trod += sp * dt; if (this.trod > 2.2) { this.trod = 0; g.tracks.wipe(p.x - fx * 3, p.z - fz * 3, 3); } } else g.tracks.pen('v' + id, p.x - fx * .6, p.z - fz * .6, k === 'sled' ? .3 : .26, .06, .04, .8); }
    if (k !== 'cat' && sp > 4) { const n = dt * (sp * 2.2 + (this.slip || 0) * 16) * (g.w.q.parts || 1); for (let i = 0; i < 9 && R() < n - i; i++) { const pf = R() < .34 ? 1 : 0; g.spray.emit(p.x - fx * 1.3 + (R() - .5) * .5, p.y + .12, p.z - fz * 1.3 + (R() - .5) * .5, v.x * .45 - fx * 3 * R() + (R() - .5) * 2, 1 + R() * 2.6, v.z * .45 - fz * 3 * R() + (R() - .5) * 2, pf ? .16 + R() * .26 : .012 + R() * .025, .6 + R() * .8, pf, p.y); } }
  }
}
const RED = [.45, .02, .015], TINT = [[.03, .12, .2], [.45, .02, .015], [.05, .2, .08], [.42, .16, .02], [.12, .12, .13]];
export class Drive {
  constructor(g) {
    this.g = g; this.list = g.pl.parked = []; this.on = null; this.n = 0; const lifts = g.lifts.list.filter(l => l.S && !/tram/.test(l.k.key)); let i = 0;
    // beside the lift, out of the way of everyone skiing past
    const park = (k, x0, z0, d, R0) => { const W = []; for (const r of g.people.routes) for (let n = 1; n < r.pts.length; n++) { const [ax, az] = r.pts[n - 1], [bx, bz] = r.pts[n], L = Math.hypot(bx - ax, bz - az) || 1, t = clamp(((x0 - ax) * (bx - ax) + (z0 - az) * (bz - az)) / L / L, 0, 1); if (Math.hypot(ax + (bx - ax) * t - x0, az + (bz - az) * t - z0) < 45) W.push([ax, az, (bx - ax) / L, (bz - az) / L, L]); } const clear = (x, z) => { let m = 9; for (const [ax, az, ux, uz, L] of W) { const t = clamp((x - ax) * ux + (z - az) * uz, 0, L); m = Math.min(m, Math.hypot(ax + ux * t - x, az + uz * t - z)); if (m < 2) break; } return m; };
      let best = null, bs = -1e9; for (const back of [4, 9, -3, 14, 20]) for (const side of [R0, -R0, R0 + 4, -R0 - 4, R0 + 9, -R0 - 9]) { const x = x0 - d[0] * back - d[1] * side, z = z0 - d[1] * back + d[0] * side, c = Math.min(clear(x, z) - SPEC[k].r, 5), s = c * 3 - Math.abs(back - 4) * .12 - Math.abs(side) * .08; if (s <= bs || !this.room(x, z, k === 'cat' ? 3.6 : 2.2)) continue; bs = s; best = [x, z, side]; } if (!best) return null; const [x, z, side] = best; const v = new Vehicle(g, k, x, z, Math.atan2(d[0], -d[1]) + (R() - .5) * .8 + (side > 0 ? .3 : -.3), k === 'cat' ? [1, 1, 1] : TINT[i++ % TINT.length]); v.id = this.n++; v.home = [x, z, v.yaw]; this.list.push(v); return v; };
    lifts.forEach((l, j) => { park('sled', l.load0.x, l.load0.z, l.u0, 10); const t = l.at(l.len); park('sled', t[0] + l.u1[0] * 14, t[1] + l.u1[1] * 14, l.u1, 9); if (j % 3 === 0) park('cat', l.load0.x, l.load0.z, l.u0, 17); if (j % 4 === 1) park('cat', t[0] + l.u1[0] * 18, t[1] + l.u1[1] * 18, l.u1, 15); });
  }
  room(x, z, r) { const g = this.g; let ok = 1; g.w.forest.around(x, z, r + 1.5, () => { ok = 0; }); if (!ok || this.list.some(o => Math.hypot(o.p.x - x, o.p.z - z) < 6)) return 0; const n = g.m.normal(x, z, nm, 2); if (n.y < .93) return 0; const C = g.cells.get(Math.floor(x / 64) + ',' + Math.floor(z / 64)); if (C) for (const s of C) if (s.r ? Math.hypot(s.x - x, s.z - z) < s.r + r : wall(s, x, z, r)) return 0; return 1; }
  // two of them running into each other
  meet(v, rec) {
    const g = this.g, touch = (k, x, y, z, yaw, vx, vz, o, big) => { if (Math.abs(x - v.p.x) > 9 || Math.abs(z - v.p.z) > 9 || Math.abs(y - v.p.y) > (k === 'cat' ? 2.6 : 1.3)) return; let b = null; for (const [a, h] of HULL[v.k]) { const c = shell(k, x, z, yaw, v.p.x - Math.sin(v.yaw) * a, v.p.z + Math.cos(v.yaw) * a, h); if (c && (!b || c[2] > b[2])) b = c; } if (!b) return; const [nx, nz, d] = b, M = big ? 1e4 : MASS[k], m = MASS[v.k], s = M / (M + m), vn = -((v.v.x - vx) * nx + (v.v.z - vz) * nz); v.p.x += nx * d * s; v.p.z += nz * d * s; if (vn > 0) { v.v.x += nx * vn * 1.3 * s; v.v.z += nz * vn * 1.3 * s; if (vn * s > .5) rec(vn * s, nx, nz); } if (o) o(Math.max(0, vn), nx, nz, d * (1 - s), 1 - s); };
    const shove = o => (vn, nx, nz, d, s) => { o.p.x -= nx * d; o.p.z -= nz * d; o.v.x -= nx * vn * 1.3 * s; o.v.z -= nz * vn * 1.3 * s; if (vn > .4 && s > .02) { if (vn > 2) o.yaw += (R() - .5) * vn * .05 * s; if (o !== this.on && !o.rider) { o.loose = 1; o.t = 0; } } };
    for (const o of this.list) if (o !== v) touch(o.k, o.p.x, o.p.y, o.p.z, o.yaw, o.v.x, o.v.z, shove(o));
    for (const a of g.heat?.riders || []) if (a.on && a.veh && a.veh !== v) { const o = a.veh, S = shove(o); let hard = null; touch('sled', o.p.x, o.p.y, o.p.z, o.yaw, o.v.x, o.v.z, (vn, nx, nz, d, s) => { o.rider = 1; S(vn, nx, nz, d, s); o.rider = 0; if (vn * s > 6.5 && v === this.on) hard = { q: vn * s, nx: -nx, nz: -nz }; }); if (hard) a.crash(hard); }
    for (const a of g.mach.cats) if (a.on) touch('cat', a.x, a.y, a.z, a.yaw, 0, 0, null, 1);
    for (const a of g.mach.sleds) if (!(a.gone > 0) && a.x !== undefined) { let hard = 0; touch('sled', a.x, a.y ?? v.p.y, a.z, a.yaw, Math.sin(a.yaw) * a.v, -Math.cos(a.yaw) * a.v, vn => { hard = vn; }, 1); if (hard > 4 && g.crazy) { const o = this.free(a); o.v.set(v.v.x * .5, 0, v.v.z * .5); o.loose = 1; if (v === this.on) g.heat?.add(8, 'hit'); } }
  }
  // the driver of a passing snowmobile lands in the snow
  off(id, x, z, yaw, sp, look) { const g = this.g, pl = g.pl, y = g.m.height(x, z), rx = Math.cos(yaw), rz = Math.sin(yaw), s = (pl.p.x - x) * rx + (pl.p.z - z) * rz > 0 ? -1 : 1; g.chaos.knock({ id, x, y: y + .5, z, yaw, vx: Math.sin(yaw) * sp, vz: -Math.cos(yaw) * sp, kind: 'patrol', look, board: 0 }, rx * s * 3.6, 2.8, rz * s * 3.6, 3); }
  free(a) { const v = new Vehicle(this.g, 'sled', a.x, a.z, a.yaw, a.c); v.id = this.n++; this.list.push(v); a.gone = 70; this.off(a.id, a.x, a.z, a.yaw, a.v, { jacket: a.c[0] > .3 ? '#b3201c' : '#2f6a58', accent: '#17191d', pants: '#17191d', helmet: '#1d1f23', gear: '#333', lens: .3, cross: a.c[0] > .3 }); return v; }
  // ---- help yourself ----
  near(p) {
    const g = this.g; if (!g.crazy || this.on || g.pl.air) return null; let b = null, bd = 1e9; const see = (o, k, x, z, reach, t) => { const d = Math.hypot(x - p.x, z - p.z); if (d < reach && d < bd) { bd = d; b = { k: 'steal', o, v: k, t, n: { sled: 'Snowmobile', cat: 'Snowcat', tob: 'Rescue sled' }[k] }; } }; for (const o of this.list) see({ veh: o }, o.k, o.p.x, o.p.z, o.S.r + 2.8, 'Take it for a ride'); for (const a of g.mach.sleds) if (!(a.gone > 0) && a.x !== undefined) see({ sled: a }, 'sled', a.x, a.z, 3.6, 'Steal it'); for (const a of g.people.sleds || []) if (a.tx !== undefined) see({ tob: a }, 'tob', a.tx, a.tz, 3.2, 'Steal it'); for (const c of g.heat?.riders || []) if (c.on && !c.hit && c.veh) see({ rider: c }, 'sled', c.veh.p.x, c.veh.p.z, 3.4, 'Steal it'); return b;
  }
  take(c) {
    const g = this.g, o = c.o, pl = g.pl; let v = o.veh;
    if (o.sled) v = this.free(o.sled);
    else if (o.tob) { const a = o.tob; v = new Vehicle(g, 'tob', a.tx, a.tz, a.tyaw ?? pl.yaw); v.id = this.n++; this.list.push(v); a.gone_ = 120; a.tx = undefined; a.rest = Math.max(a.rest || 0, 4); }
    else if (o.rider) { const r = o.rider; v = r.veh; v.id = this.n++; this.list.push(v); r.lose(); r.wait = 12; this.off(r.id, v.p.x, v.p.z, v.yaw, v.speed, r.look); }
    this.mount(v); this.trim(); g.audio.sfx('cl', { g: .5 }); g.audio.sfx('th', { g: .4, r: .8 }); const owned = o.veh && v.used; g.note(`Borrowed a ${v.S.n}`); if (!owned) g.heat?.add(o.veh ? (v.k === 'cat' ? 12 : 7) : 16, 'steal', v.k); v.used = 1;
  }
  trim() { const p = this.g.pl.p; for (;;) { let j = -1, d = 0, n = 0; this.list.forEach((o, i) => { if (o === this.on || o.home) return; n++; const e = Math.hypot(o.p.x - p.x, o.p.z - p.z); if (e > d) { d = e; j = i; } }); if (n <= 8) return; this.list.splice(j, 1); } }
  mount(v) { const pl = this.g.pl; pl.grind = null; this.on = v; pl.fallT = pl.upT = 0; pl.mount = (dt, i) => this.ride(dt, i); pl.view = v.S.view; pl.rise_ = v.S.rise; pl.wide = v.S.wide; pl.sit = v.k; v.v.x += pl.v.x * .2; v.v.z += pl.v.z * .2; this.t = 0; for (const k of ['sL', 'sR', 'b']) this.g.tracks.lift(k); }
  release() { const pl = this.g.pl, v = this.on; this.on = null; pl.mount = null; pl.view = pl.rise_ = pl.wide = 0; pl.sit = ''; if (v) v.loose = 1; return v; }
  // step off if it's slow, bail out if it isn't
  hop() {
    const g = this.g, pl = g.pl, v = this.release(); if (!v) return; const rx = Math.cos(v.yaw), rz = Math.sin(v.yaw), s = R() < .5 ? -1 : 1, sp = v.speed; if (sp < 4.5 && !v.air) { v.v.set(0, 0, 0); let q = null; for (const e of [s, -s]) for (const d of [v.S.r + .8, v.S.r + 1.6]) { const c = { x: v.p.x + rx * e * d, z: v.p.z + rz * e * d }, f = g.free({ ...c }); if (Math.hypot(f.x - c.x, f.z - c.z) < .5) { q = f; break; } if (!q) q = f; } pl.place(q.x, q.z, v.yaw); g.audio.sfx('sn', { g: .4 }); return; }
    pl.v.set(v.v.x, v.air ? v.vy : 0, v.v.z); pl.p.y += .8; pl.fall(5, rx * s * 3.2, 2.6, rz * s * 3.2); g.audio.sfx('om', { g: .8 });
  }
  ride(dt, i) {
    const g = this.g, pl = g.pl, v = this.on; if (!v) { pl.mount = null; return; } this.t += dt; const o = v.step(dt, i), S = v.S; pl.ev.length = 0; pl.p.copy(v.p); pl.v.set(v.v.x, v.air ? v.vy : 0, v.v.z); pl.yaw = v.yaw; pl.speed = v.speed; pl.air = v.air; pl.airT = v.airT || 0; pl.n.copy(v.up); pl.surf(); pl.breath += dt; pl.slip = 0; pl.spray = 0; pl.lean = v.lean; pl.shake *= Math.exp(-dt * 3.4); pl.pitch = 0; this.pose(i, dt);
    if (!o) return; const land = o.vn || 0; if (land > 2.5) { g.cams.kick(Math.min(.5, land * .04)); g.audio.sfx('sn', { g: clamp(land * .09, .2, .9) }); g.audio.sfx('th', { g: clamp(land * .07, .1, .8), r: .8 }); g.input.rumble(clamp(land * .06, 0, 1), 140); if (v.airT > 1.1) { g.note(`Jumped a ${S.n}`); } }
    if (o.q > .8) { g.cams.kick(clamp(o.q * .05, .05, .6)); g.audio.sfx('th', { g: clamp(o.q * .1, .15, 1), r: .7 }); if (o.q > 2.5) g.audio.sfx('cl', { g: clamp(o.q * .06, .1, .7), r: .6 }); if (o.T && o.q > 2) g.knocks.trunk({ ...o.T, q: o.q }, o.q, -o.nx * o.q, -o.nz * o.q, v.p.y, 1); }
    const q = Math.max(o.q, land > 14.5 && v.k !== 'cat' ? land * .7 : 0); if (q > S.crash) { this.release(); v.v.multiplyScalar(.25); pl.p.y += .7; pl.smash(q, o.nx, o.nz, v.k === 'sled' ? 'sled' : v.k === 'tob' ? 'tob' : 'cat', null); }
  }
  pose(i, dt) {
    const pl = this.g.pl, v = this.on, S = v.S, s = pl.pose, up = V(0, 1, 0).applyQuaternion(v.q), F = V(0, 0, -1).applyQuaternion(v.q), X = V(1, 0, 0).applyQuaternion(v.q), lk = F.clone().addScaledVector(X, i.steer * .3); lk.y -= .05; pl.look.lerp(lk, 1 - Math.exp(-dt * 6)); const look = pl.look.clone(); if (i.lookYaw) look.applyAxisAngle(UP, -i.lookYaw); const hop = v.air ? .08 : 0, p = V(S.seat[0], S.seat[1] + hop, S.seat[2]).applyQuaternion(v.q).add(v.p).addScaledVector(X, pl.lean * .5);
    if (v.k === 'sled') { poseRide(s, { p, f: F, up, gear: 'none', swing: 0, look, bar: false }); grips(s, v.q, v.p); } else { poseSit(s, { p, f: F, up, gear: 'none', swing: 0, look, bar: v.k === 'tob' }); s.poles = false; for (let k = 0; k < 2; k++) { const sd = k ? 1 : -1; if (v.k === 'tob') { s.ft[k].p.copy(p).addScaledVector(F, .86).addScaledVector(X, sd * .13).addScaledVector(up, -.16); s.hand[k].copy(p).addScaledVector(X, sd * .30).addScaledVector(F, .06).addScaledVector(up, v.air ? .62 : -.02); } else s.hand[k].copy(p).addScaledVector(F, .46).addScaledVector(X, sd * .17).addScaledVector(up, .34); } }
    if (this.g.crash.cast > 0 && v.k === 'tob') pl.plaster(s, {}); }
  // ---- every frame ----
  update(dt, cam) {
    const g = this.g, pl = g.pl, c = cam.position, M = g.mach; if (this.on && !pl.mount) this.release(); if (this.on && !g.crazy) { this.on.v.set(0, 0, 0); this.on.air = false; this.hop(); } M.loud = 0; M.loudCat = 0;
    for (const v of this.list) {
      const D = Math.hypot(v.p.x - c.x, v.p.z - c.z), on = v === this.on; if (!on && v.loose && dt > 0) { const n = Math.max(1, Math.ceil(dt / .017)); v.t = (v.t || 0) + dt; for (let k = 0; k < n; k++) { const o = v.step(dt / n, { steer: 0, go: 0, brake: v.t > 9 ? .6 : 0 }, 0); if (o && o.q > 3 && D < 90) { g.audio.sfx('th', { at: v.p, g: 1, r: .7 }); g.audio.sfx('cl', { at: v.p, g: .8, r: .6 }); if (o.T) g.knocks.trunk({ ...o.T, q: o.q }, o.q, -o.nx * o.q, -o.nz * o.q, v.p.y, 0); } } if (v.speed > 3 && g.crazy && D < 90) this.crowd(dt, v, 1); if (v.speed < .1 && !v.air && v.t > .5) { v.loose = 0; v.t = 0; v.v.set(0, 0, 0); } if (D > 400) v.loose = 0; }
      if (dt > 0 && (on || v.loose)) v.mess(dt, c, v.id); if (D < (v.k === 'cat' ? 1600 : 650) && !(on && g.rp)) M.more.push({ k: v.k, p: v.p, q: v.q, c: v.k === 'sled' ? v.c : null }); const loud = v.S.acc && (on || v.loose) ? v.rev * clamp(1.15 - D / 120, 0, 1) : 0; if (v.k === 'cat') M.loudCat = Math.max(M.loudCat, loud); else M.loud = Math.max(M.loud, loud);
      if (on && dt > 0 && v.speed > 2) this.crowd(dt, v); if (g.sun() < .05 && D < 900 && (on || v.loose)) { if (v.k === 'sled') { const h = V(0, .56, -1.2).applyQuaternion(v.q).add(v.p); g.glows.add(h, .7, [1.8, 1.7, 1.4]); M.beam = { p: V(0, 1, -9).applyQuaternion(v.q).add(v.p), r: 20, c: [3.2, 3, 2.5], D: 0 }; } else if (v.k === 'cat') { for (const s of [-1, 1]) g.glows.add(V(s * .5, 2.93, -1.8).applyQuaternion(v.q).add(v.p), .55, [1.5, 1.36, 1.1]); M.beam = { p: V(0, 3, -9).applyQuaternion(v.q).add(v.p), r: 34, c: [5, 4.6, 3.8], D: 0 }; } }
      // skiing into a parked one
      if (!on && !this.on && dt > 0 && !g.rides.on && !pl.fallT && Math.abs(v.p.y - pl.p.y) < (v.k === 'cat' ? 2.2 : 1.1)) { const b = Math.hypot(v.p.x - pl.p.x, v.p.z - pl.p.z) < 6 && shell(v.k, v.p.x, v.p.z, v.yaw, pl.p.x, pl.p.z, .3); if (b) { const [nx, nz, d] = b, vn = -((pl.v.x - v.v.x) * nx + (pl.v.z - v.v.z) * nz); pl.p.x += nx * d; pl.p.z += nz * d; if (vn > 0) { pl.v.x += nx * vn * 1.1; pl.v.z += nz * vn * 1.1; if (g.crazy && vn > 5.4) { g.smash(vn, nx, nz, 'parked'); } else if (vn > 1) g.plEvent('bump', vn); } } }
    }
  }
  // mowing people down with it
  crowd(dt, v, quiet) { const G = this.ghost ||= { jolt(h) { this.v.multiplyScalar(1 - Math.min(.05, .004 * h)); } }; G.p = v.p; G.v = v.v; G.yaw = v.yaw; G.speed = v.speed; G.wide = v.S.wide; G.quiet = quiet; this.g.chaos.plow(dt, G); }
  reset() { if (this.on) this.release(); for (const v of this.list) v.loose = 0; }
}
