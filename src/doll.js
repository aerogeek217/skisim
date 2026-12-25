// A tumbling body: thirteen points held together by sticks. It rolls, slides, folds over things and knocks into other bodies.
import * as THREE from 'three';
import { frame } from './crew.js';
import { core } from './trees.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), G = 9.81;
// hips, shoulders, head, elbows, hands, knees, feet: left, then right
export const HL = 0, HR = 1, SL = 2, SR = 3, HD = 4, EL = 5, ER = 6, WL = 7, WR = 8, KL = 9, KR = 10, FL = 11, FR = 12, NP = 13;
export const REST = [[-.10, .92, 0], [.10, .92, 0], [-.19, 1.42, 0], [.19, 1.42, 0], [0, 1.66, 0], [-.33, 1.19, 0], [.33, 1.19, 0], [-.44, .96, 0], [.44, .96, 0], [-.12, .5, -.02], [.12, .5, -.02], [-.14, .06, 0], [.14, .06, 0]];
const RAD = [.13, .13, .13, .13, .13, .06, .06, .06, .06, .08, .08, .09, .09], INV = [.6, .6, .6, .6, .9, 1.3, 1.3, 1.6, 1.6, 1, 1, 1.1, 1.1];
const len = (a, b) => Math.hypot(REST[a][0] - REST[b][0], REST[a][1] - REST[b][1], REST[a][2] - REST[b][2]);
// kind 0: always this far apart. kind 1: at least this far apart. kind 2: at most.
const L = [[HL, HR], [SL, SR], [HL, SL], [HR, SR], [HL, SR], [HR, SL], [HD, SL], [HD, SR], [SL, EL], [SR, ER], [EL, WL], [ER, WR], [HL, KL], [HR, KR], [KL, FL], [KR, FR]].map(([a, b]) => [a, b, len(a, b), 0]);
L.push([HD, HL, .62, 1], [HD, HR, .62, 1], [KL, KR, .16, 1], [FL, FR, .16, 1], [FL, HL, .40, 1], [FR, HR, .40, 1], [WL, HR, .22, 1], [WR, HL, .22, 1], [WL, SL, .22, 1], [WR, SR, .22, 1], [KL, SL, .34, 1], [KR, SR, .34, 1], [KL, SR, .30, 1], [KR, SL, .30, 1], [FL, FR, 1.15, 2], [KL, KR, .80, 2]);
const a0 = V(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), mid = V(), top = V();
export class Doll {
  constructor() { this.p = new Float64Array(NP * 3); this.o = new Float64Array(NP * 3); /* where each point is drawn, and where it was one step ago */ this.q = new Float64Array(NP * 3); this.p0 = new Float64Array(NP * 3); this.ca = V(); this.cb = V(); this.acc = 0; this.slow = 0; this.sc = 1; this.tie = 0; /* what's broken: knees, feet and arms, left then right */ this.bk = new Uint8Array(6); this.c = V(); this.v = V(); this.n = V(0, 1, 0); this.reset(); }
  reset() { this.slow = 0; this.acc = 0; this.t = 0; this.rest = 0; this.hitV = 0; this.solid = 0; this.touch = 0; this.speed = 0; this.gx = this.gz = this.gy = 0; this.air = 0; this.sink = .05; }
  // stand someone up at (x, y, z) facing yaw, leaning over by `lean`, already moving with velocity v
  start(x, y, z, yaw, lean, crouch, vx, vy, vz, sc = 1) {
    this.reset(); this.sc = sc; const fx = Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx, cl = Math.cos(lean), sl = Math.sin(lean), P = this.p, O = this.o, dt = 1 / 90;
    for (let i = 0; i < NP; i++) { let [X, Y, Z] = REST[i]; const k = Y > .8 ? 1 : Y > .3 ? .55 : 0; Y -= crouch * .42 * k; if (i === KL || i === KR) Z -= crouch * .26; if (i > 4 && i < 9) { Z -= .22; Y += .1; } const x1 = X * cl + Y * sl, y1 = Y * cl - X * sl, j = i * 3; P[j] = x + (x1 * rx - Z * fx) * sc; P[j + 1] = y + y1 * sc; P[j + 2] = z + (x1 * rz - Z * fz) * sc; O[j] = P[j] - vx * dt; O[j + 1] = P[j + 1] - vy * dt; O[j + 2] = P[j + 2] - vz * dt; } this.dt0 = dt; this.where();
  }
  // from someone's pose right now, so nothing jumps
  fromPose(s, vx, vy, vz) {
    const P = this.p, O = this.o, dt = 1 / 90, set = (i, q) => { P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; }, at = (m, b, x, y, z) => a0.set(x, y, z).applyMatrix4(m).add(b); set(HL, at(s.pelM, s.pel, -.1, -.04, 0)); set(HR, at(s.pelM, s.pel, .1, -.04, 0)); const ch = a1.set(0, .32, 0).applyMatrix4(s.pelM).lerp(a2.set(0, .32, 0).applyMatrix4(s.chM), .5).add(s.pel).clone(); set(SL, at(s.chM, ch, -.19, .15, 0)); set(SR, at(s.chM, ch, .19, .15, 0)); set(HD, at(s.hdM, at(s.chM, ch, 0, .24, 0).clone(), 0, .15, 0));
    for (const k of [0, 1]) { set(WL + k, s.hand[k]); set(FL + k, a3.copy(s.ft[k].p).add(a2.set(0, .08, 0))); a3.fromArray(P, (HL + k) * 3).add(s.ft[k].p).multiplyScalar(.5).addScaledVector(s.knee[k], .2); set(KL + k, a3); a3.fromArray(P, (SL + k) * 3).add(s.hand[k]).multiplyScalar(.5).add(a2.set(0, -.12, 0)); set(EL + k, a3); }
    for (let i = 0; i < NP; i++) { O[i * 3] = P[i * 3] - vx * dt; O[i * 3 + 1] = P[i * 3 + 1] - vy * dt; O[i * 3 + 2] = P[i * 3 + 2] - vz * dt; } this.dt0 = dt; this.reset(); this.where();
  }
  // a shove at some height, so hitting legs flips someone over and hitting shoulders knocks them flat
  shove(vx, vy, vz, at, spread = .9) { const O = this.o, P = this.p, dt = this.dt0; let lo = 1e9; for (let i = 0; i < NP; i++) lo = Math.min(lo, P[i * 3 + 1]); for (let i = 0; i < NP; i++) { const q = (P[i * 3 + 1] - lo) / this.sc - at, k = 1 / (1 + q * q * 3 / spread); O[i * 3] -= vx * dt * k; O[i * 3 + 1] -= vy * dt; O[i * 3 + 2] -= vz * dt * k; } }
  spin(wx, wy, wz) { const O = this.o, P = this.p, c = this.c, dt = this.dt0; for (let i = 0; i < NP; i++) { const x = P[i * 3] - c.x, y = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z; O[i * 3] -= (wy * z - wz * y) * dt; O[i * 3 + 1] -= (wz * x - wx * z) * dt; O[i * 3 + 2] -= (wx * y - wy * x) * dt; } }
  where() { const P = this.p, O = this.o; let x = 0, y = 0, z = 0, X = 0, Y = 0, Z = 0; for (let i = 0; i < 4; i++) { x += P[i * 3]; y += P[i * 3 + 1]; z += P[i * 3 + 2]; X += O[i * 3]; Y += O[i * 3 + 1]; Z += O[i * 3 + 2]; } this.c.set(x / 4, y / 4, z / 4); this.v.set((x - X) / 4 / this.dt0, (y - Y) / 4 / this.dt0, (z - Z) / 4 / this.dt0); this.speed = this.v.length(); this.q.set(P); }
  // part of the way from the last step to this one, so slow motion stays smooth
  view(k) { const { p, p0, q } = this; for (let i = 0; i < q.length; i++) q[i] = p0[i] + (p[i] - p0[i]) * k; this.c.lerpVectors(this.ca, this.cb, k); }
  // one frame. h(x, z): snow height, n: which way the snow faces here, stiff: 0..1, how much they're trying to hold themselves together, solid(i, x, y, z): pushes a point out of anything solid
  step(dt, h, n, stiff, solids, fine) {
    if (dt <= 0) return; // in slow motion, still take proper steps, just less often: tiny ones would fling everybody across the valley
    if (dt < .006) { const H = .0084; this.acc += dt; if (this.slow && this.acc < H) { this.view(this.acc / H); return; } if (this.slow) { this.acc = Math.min(this.acc - H, H * .9); this.c.copy(this.cb); } else this.acc = 0; this.slow = 1; this.ca.copy(this.c); this.p0.set(this.p); this.move(H, h, n, stiff, solids, fine); this.cb.copy(this.c); this.view(this.acc / H); return; }
    if (this.slow) { this.slow = 0; this.c.copy(this.cb); } this.move(dt, h, n, stiff, solids, fine);
  }
  move(dt, h, n, stiff, solids, fine) {
    const N = dt > .02 ? 3 : 2, q = Math.min(dt, .05) / N, P = this.p, O = this.o, s = this.sc, r = q / this.dt0; this.n.copy(n); this.t += dt; this.hitV *= Math.exp(-dt * 6); let ground = 0; const c0 = this.c.x, c2 = this.c.z, g0 = h(c0, c2), sx = -n.x / n.y, sz = -n.z / n.y; this.gy = g0;
    // snow slows you down more the longer you slide, so nobody slides forever
    const mu = .34 + Math.min(1.1, Math.max(0, this.t - 1.6) * .2) + stiff * .4;
    for (let k = 0; k < N; k++) {
      const f = k ? 1 : r, dr = Math.exp(-q * .12);
      for (let j = 0; j < NP * 3; j += 3) { const vx = (P[j] - O[j]) * f * dr, vy = (P[j + 1] - O[j + 1]) * f * dr - G * q * q, vz = (P[j + 2] - O[j + 2]) * f * dr; O[j] = P[j]; O[j + 1] = P[j + 1]; O[j + 2] = P[j + 2]; P[j] += vx; P[j + 1] += vy; P[j + 2] += vz; }
      this.dt0 = q;
      for (let it = 0; it < 4; it++) for (let e = 0; e < L.length; e++) { const c = L[e], a = c[0] * 3, b = c[1] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, w = c[2] * s; if (c[3] === 1 ? d >= w : c[3] === 2 ? d <= w : false) continue; const ia = INV[c[0]], ib = INV[c[1]], m = (d - w) / d / (ia + ib) * (c[3] ? .5 : 1); P[a] += x * m * ia; P[a + 1] += y * m * ia; P[a + 2] += z * m * ia; P[b] -= x * m * ib; P[b + 1] -= y * m * ib; P[b + 2] -= z * m * ib; }
      if (this.tie) { const a = FL * 3, b = FR * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, m = (d - .52 * s) / d * .5; P[a] += x * m; P[a + 1] += y * m; P[a + 2] += z * m; P[b] -= x * m; P[b + 1] -= y * m; P[b + 2] -= z * m; }
      // knees bend forwards: keep them on the front side of the line from hip to foot
      { const ux = P[HR * 3] - P[HL * 3], uy = P[HR * 3 + 1] - P[HL * 3 + 1], uz = P[HR * 3 + 2] - P[HL * 3 + 2], tx = P[SL * 3] + P[SR * 3] - P[HL * 3] - P[HR * 3], ty = P[SL * 3 + 1] + P[SR * 3 + 1] - P[HL * 3 + 1] - P[HR * 3 + 1], tz = P[SL * 3 + 2] + P[SR * 3 + 2] - P[HL * 3 + 2] - P[HR * 3 + 2]; let fx = ty * uz - tz * uy, fy = tz * ux - tx * uz, fz = tx * uy - ty * ux; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; for (let g = 0; g < 2; g++) { const a = (HL + g) * 3, b = (KL + g) * 3, e = (FL + g) * 3, d = (P[b] - (P[a] + P[e]) * .5) * fx + (P[b + 1] - (P[a + 1] + P[e + 1]) * .5) * fy + (P[b + 2] - (P[a + 2] + P[e + 2]) * .5) * fz, w = .03 * s; if (this.bk[g]) { if (d > -w * 3) { const m = (d + w * 3) * .3; P[b] -= fx * m; P[b + 1] -= fy * m; P[b + 2] -= fz * m; P[e] += fx * m * .6; P[e + 1] += fy * m * .6; P[e + 2] += fz * m * .6; } } else if (d < w) { const m = (w - d) * .35; P[b] += fx * m; P[b + 1] += fy * m; P[b + 2] += fz * m; P[e] -= fx * m * .6; P[e + 1] -= fy * m * .6; P[e + 2] -= fz * m * .6; } } }
      for (let i = 0, j = 0; i < NP; i++, j += 3) {
        const g = fine ? h(P[j], P[j + 2]) : g0 + sx * (P[j] - c0) + sz * (P[j + 2] - c2), pen = g + RAD[i] * s - this.sink - P[j + 1];
        if (pen > 0) { ground++; const vx = P[j] - O[j], vy = P[j + 1] - O[j + 1], vz = P[j + 2] - O[j + 2], vn = vx * n.x + vy * n.y + vz * n.z; const iv = -vn / q; if (iv > this.hitV && i < 5) { this.hitV = iv; this.touch = iv; } P[j] += n.x * pen * n.y; P[j + 1] += n.y * pen * n.y; P[j + 2] += n.z * pen * n.y; let tx = vx - vn * n.x, ty = vy - vn * n.y, tz = vz - vn * n.z; const vt = Math.sqrt(tx * tx + ty * ty + tz * tz), lose = Math.min(1, (mu * G * n.y * q * q * 2.2 + Math.max(0, -vn) * .10) / (vt || 1e-9)); O[j] = P[j] - tx * (1 - lose) - n.x * Math.max(0, -vn) * .16; O[j + 1] = P[j + 1] - ty * (1 - lose) - n.y * Math.max(0, -vn) * .16; O[j + 2] = P[j + 2] - tz * (1 - lose) - n.z * Math.max(0, -vn) * .16; }
      }
      if (solids) for (let i = 0; i < NP; i++) if (i < 5 || i > 8) solids(this, i, RAD[i] * s, q);
    }
    this.where(); this.air = ground ? 0 : this.air + dt; this.rest = this.speed < .45 && ground ? this.rest + dt : 0;
  }
  // push point i out of an upright post; returns how hard it hit
  post(i, x, z, r, q) { const P = this.p, O = this.o, j = i * 3, dx = P[j] - x, dz = P[j + 2] - z, d = Math.hypot(dx, dz); if (d >= r || d < 1e-5) return 0; const nx = dx / d, nz = dz / d, vx = P[j] - O[j], vz = P[j + 2] - O[j + 2], vn = vx * nx + vz * nz; P[j] = x + nx * r; P[j + 2] = z + nz * r; if (vn < 0) { O[j] = P[j] - (vx - vn * nx * 1.25) * .9; O[j + 2] = P[j + 2] - (vz - vn * nz * 1.25) * .9; return -vn / q; } O[j] = P[j] - vx; O[j + 2] = P[j + 2] - vz; return 0; }
  // turn the points into a pose that can be drawn
  // near the ground a ski can't point into it: tip it until both ends are clear, and turn the boot with it
  flat(f, up, p) { const n = this.n, hp = Math.max(0, (p.x - this.c.x) * n.x + (p.y - this.gy) * n.y + (p.z - this.c.z) * n.z), m = Math.min(1, (hp + .04) / .8), d = f.dot(n); if (Math.abs(d) <= m) return; const w = V().copy(f).addScaledVector(n, -d); if (w.lengthSq() < .02) w.crossVectors(up, n); if (w.lengthSq() < .02) return; w.normalize().multiplyScalar(Math.sqrt(1 - m * m)).addScaledVector(n, Math.sign(d) * m); f.copy(w).normalize(); up.addScaledVector(f, -up.dot(f)); if (up.lengthSq() < .02) up.copy(n).addScaledVector(f, -n.dot(f)); up.normalize(); }
  pose(s, flail = 0) {
    const P = this.q, g = (i, o) => o.fromArray(P, i * 3); g(HL, a0); g(HR, a1); const r = a2.subVectors(a1, a0); mid.addVectors(a0, a1).multiplyScalar(.5); g(SL, a3); g(SR, a4); top.addVectors(a3, a4).multiplyScalar(.5); const u = V().subVectors(top, mid).normalize(), f = V().crossVectors(u, r).normalize(); if (f.lengthSq() < .5) f.set(0, 0, -1); s.poles = false; frame(f, u, s.pelM); s.pel.copy(mid).addScaledVector(u, .04 * this.sc);
    const r2 = a4.sub(a3), f2 = V().crossVectors(u, r2).normalize(); if (f2.lengthSq() < .5) f2.copy(f); frame(f2, u, s.chM); g(HD, a0).sub(top); const hu = V().copy(a0).normalize(); const hf = V().copy(f2).addScaledVector(hu, -f2.dot(hu)); if (hf.lengthSq() < .01) hf.copy(f2); hf.normalize(); frame(hf, hu, s.hdM);
    for (let k = 0; k < 2; k++) { g(FL + k, a0); g(KL + k, a1); const shin = a3.subVectors(a1, a0).normalize(), ff = V().copy(f).addScaledVector(shin, -f.dot(shin)); if (ff.lengthSq() < .02) ff.copy(f2); ff.normalize(); if (this.bk[2 + k]) ff.applyAxisAngle(shin, k ? 2.2 : -2.2); this.flat(ff, shin, a0); frame(ff, shin, s.ft[k].m); s.ft[k].p.copy(a0).addScaledVector(shin, -.07 * this.sc); s.ski[k].m.copy(s.ft[k].m); s.ski[k].p.copy(s.ft[k].p).addScaledVector(shin, -.04); s.ski[k].bend = 0; g(HL + k, a4); const kp = V().copy(a1).multiplyScalar(2).sub(a0).sub(a4); s.knee[k].copy(kp.lengthSq() > 1e-4 ? kp.normalize() : f); g(WL + k, s.hand[k]); g(EL + k, a0); g(SL + k, a1); const e = a0.multiplyScalar(2).sub(a1).sub(s.hand[k]); if (e.lengthSq() < 1e-4) e.set(k ? 1 : -1, -.3, .2); else { const M = s.chM.elements; e.set(e.x * M[0] + e.y * M[1] + e.z * M[2], e.x * M[4] + e.y * M[5] + e.z * M[6], e.x * M[8] + e.y * M[9] + e.z * M[10]).normalize(); } s.elbow[k].copy(e); if (this.bk[4 + k]) s.elbow[k].multiplyScalar(-1); s.pole[k].set(0, -1, 0); if (flail) { s.hand[k].addScaledVector(u, Math.sin(this.t * 13 + k * 2.4) * .1 * flail).addScaledVector(r2, Math.cos(this.t * 11 + k * 3) * .12 * flail); } }
    if (this.tie) { g(FL, a0); g(FR, a1); const d = V().subVectors(a0, a1).normalize(), up = V().subVectors(mid, a0.add(a1).multiplyScalar(.5)); up.addScaledVector(d, -up.dot(d)); if (up.lengthSq() < .01) up.copy(u); up.normalize(); s.gear = 'board'; frame(d, up, s.board.m); s.board.p.copy(a0).addScaledVector(up, -.10 * this.sc); s.board.bend = s.board.twist = 0; const toe = V().crossVectors(d, up).normalize(); if (toe.dot(f) < 0) toe.negate(); for (let k = 0; k < 2; k++) { frame(toe, up, s.ft[k].m); g(FL + k, a1); s.ft[k].p.copy(a1).addScaledVector(up, -.07 * this.sc); } }
    return s;
  }
}
// ---- blending from one pose to another ----
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), mixM = (m, a, b, k) => { q0.setFromRotationMatrix(a); q1.setFromRotationMatrix(b); m.makeRotationFromQuaternion(q0.slerp(q1, k)); };
export function mix(o, a, b, k) {
  o.pel.lerpVectors(a.pel, b.pel, k); mixM(o.pelM, a.pelM, b.pelM, k); mixM(o.chM, a.chM, b.chM, k); mixM(o.hdM, a.hdM, b.hdM, k); o.gear = b.gear; o.poles = b.poles;
  for (let i = 0; i < 2; i++) { o.ft[i].p.lerpVectors(a.ft[i].p, b.ft[i].p, k); mixM(o.ft[i].m, a.ft[i].m, b.ft[i].m, k); o.hand[i].lerpVectors(a.hand[i], b.hand[i], k); o.elbow[i].lerpVectors(a.elbow[i], b.elbow[i], k); o.knee[i].lerpVectors(a.knee[i], b.knee[i], k); o.pole[i].lerpVectors(a.pole[i], b.pole[i], k); o.ski[i].p.lerpVectors(a.ski[i].p, b.ski[i].p, k); mixM(o.ski[i].m, a.ski[i].m, b.ski[i].m, k); o.ski[i].bend = b.ski[i].bend * k; }
  o.board.p.lerpVectors(a.board.p, b.board.p, k); mixM(o.board.m, a.board.m, b.board.m, k); o.board.bend = b.board.bend * k; o.board.twist = b.board.twist * k; return o;
}
export function copyPose(o, a) { mix(o, a, a, 0); o.gear = a.gear; o.poles = a.poles; for (let i = 0; i < 2; i++) o.ski[i].bend = a.ski[i].bend; o.board.bend = a.board.bend; o.board.twist = a.board.twist; return o; }
// ---- a loose ski, pole or board: two ends and a stick between them ----
export class Loose {
  constructor() { this.on = 0; this.a = V(); this.b = V(); this.oa = V(); this.ob = V(); this.up = V(0, 1, 0); this.m = new THREE.Matrix4(); this.p = V(); }
  start(kind, row, p, dir, up, L, v, w) { this.on = 1; this.kind = kind; this.row = row; this.L = L; this.t = 0; this.still = 0; this.dt0 = 1 / 60; this.a.copy(p).addScaledVector(dir, L / 2); this.b.copy(p).addScaledVector(dir, -L / 2); this.up.copy(up); this.roll = (Math.random() - .5) * 14; this.oa.copy(this.a).addScaledVector(v, -this.dt0).addScaledVector(w, -this.dt0); this.ob.copy(this.b).addScaledVector(v, -this.dt0).addScaledVector(w, this.dt0); return this; }
  step(dt, h, n) {
    if (this.still > .6 || dt <= 0) return 0; this.t += dt; const q = Math.min(dt, .05), f = q / this.dt0; this.dt0 = q; let hit = 0, on = 0; for (const [p, o] of [[this.a, this.oa], [this.b, this.ob]]) { const x = (p.x - o.x) * f, y = (p.y - o.y) * f - G * q * q, z = (p.z - o.z) * f; o.copy(p); p.x += x; p.y += y; p.z += z; }
    a0.subVectors(this.b, this.a); const d = a0.length() || 1e-6; a0.multiplyScalar((d - this.L) / d / 2); this.a.add(a0); this.b.sub(a0);
    a1.subVectors(this.a, this.b).normalize(); for (const [p, o] of [[this.a, this.oa], [this.b, this.ob]]) { const g = h(p.x, p.z) + .03; if (p.y < g) { on++; a0.subVectors(p, o); const vn = a0.dot(n); hit = Math.max(hit, -vn / q); p.y = g; a0.addScaledVector(n, -vn); const vt = a0.length(), al = Math.abs(a0.dot(a1)) / (vt || 1), mu = (this.kind === 'pole' ? .5 : .75 - .5 * al) + Math.min(1.2, Math.max(0, this.t - 2) * .4), k = Math.max(0, 1 - mu * G * q * q * 1.6 / (vt || 1e-9)); o.copy(p).addScaledVector(a0, -k).addScaledVector(n, -Math.max(0, -vn) * .3); } }
    this.p.addVectors(this.a, this.b).multiplyScalar(.5); const sp = a0.subVectors(this.a, this.oa).length() / q; this.still = on && sp < .15 ? this.still + dt : 0; this.up.addScaledVector(a1, -this.up.dot(a1)); if (on) this.up.lerp(a2.copy(this.up.dot(n) < 0 && this.kind !== 'board' ? UP : n), Math.min(1, dt * 7)); else this.up.applyAxisAngle(a1, this.roll * dt); this.up.addScaledVector(a1, -this.up.dot(a1)); if (this.up.lengthSq() < 1e-4) this.up.copy(n); this.up.normalize(); this.speed = sp; return hit;
  }
  matrix() { a1.subVectors(this.a, this.b).normalize(); return frame(a1, this.up, this.m); }
}
// ---- what's solid close to a body: trunks, posts and walls ----
export class Near {
  constructor(forest, cells, height) { this.f = forest; this.cells = cells; this.h = height; this.L = []; this.x = this.z = 1e9; this.hit = null; this.touch = this.touch.bind(this); this.add = (x, z, h, k, c, i) => this.L.push({ x, z, r: k === 6 ? .3 : core(k, h) * .7, top: k === 6 ? h * .5 : 9, c, i, k, h }); }
  gather(x, z) { if ((x - this.x) ** 2 + (z - this.z) ** 2 < 4) return; this.x = x; this.z = z; this.L.length = 0; this.f.around(x, z, 6, this.add); const C = this.cells.get(Math.floor(x / 64) + ',' + Math.floor(z / 64)); this.W = null; if (C) for (const s of C) { if (s.r) { if (Math.abs(s.x - x) < 6 && Math.abs(s.z - z) < 6) this.L.push({ x: s.x, z: s.z, r: s.r, top: 9 }); } else if (Math.abs(s.x - x) < s.R + 5 && Math.abs(s.z - z) < s.R + 5) (this.W ||= []).push(s); } }
  touch(d, i, r, q) {
    const P = d.p, j = i * 3; for (const s of this.L) { if (P[j + 1] - d.gy > s.top) continue; const v = d.post(i, s.x, s.z, s.r + r, q); if (v > 1.5 && this.hit) this.hit(s, v, d); }
    if (this.W && i < 5) for (const s of this.W) { const w = wall(s, P[j], P[j + 2], r); if (!w) continue; const vx = P[j] - d.o[j], vz = P[j + 2] - d.o[j + 2], vn = vx * w[0] + vz * w[1]; P[j] = w[2]; P[j + 2] = w[3]; const b = vn < 0 ? vn * 1.2 : 0; d.o[j] = P[j] - (vx - b * w[0]); d.o[j + 2] = P[j + 2] - (vz - b * w[1]); if (vn < -1.5 * q && this.hit) this.hit(null, -vn / q, d); }
  }
}
// a solid shape from its corners
export const outline = pts => { let x = 0, z = 0; for (const p of pts) { x += p[0] / pts.length; z += p[1] / pts.length; } return { x, z, R: Math.max(...pts.map(p => Math.max(Math.abs(p[0] - x), Math.abs(p[1] - z)))) + 2, pts }; };
// pushed out through the nearest side of a building: which way, and to where
export function wall(s, x, z, r) { if (Math.abs(x - s.x) > s.R || Math.abs(z - s.z) > s.R) return null; const q = s.pts; let inside = false, best = 1e9, bx = 0, bz = 0; for (let a = 0, b = q.length - 1; a < q.length; b = a++) { const x1 = q[a][0], z1 = q[a][1], x2 = q[b][0], z2 = q[b][1]; if ((z1 > z) !== (z2 > z) && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1) inside = !inside; const ex = x2 - x1, ez = z2 - z1, t = Math.max(0, Math.min(1, ((x - x1) * ex + (z - z1) * ez) / (ex * ex + ez * ez + 1e-9))), cx = x1 + ex * t, cz = z1 + ez * t, d = Math.hypot(x - cx, z - cz); if (d < best) { best = d; bx = cx; bz = cz; } } if (!inside && best >= r) return null; let nx = x - bx, nz = z - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (inside) { nx = -nx; nz = -nz; } return [nx, nz, bx + nx * r, bz + nz * r]; }
