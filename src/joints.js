// How a body holds itself together: legs that work from the boots up, elbows that never lock, wrists that follow what they're holding, and a little give in everything.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const TWIST = .38;
export const THIGH = .4210, SHIN = .4023, HIP = [.095, -.04, -.005], ANKLE = V(0, .1, .065);
export const ankle = (f, o = V()) => o.copy(ANKLE).applyMatrix4(f.m).add(f.p);
// how far behind the ankles the hips sit, h above them, when the shins lean forward by a
export const sitBack = (h, a) => SHIN * Math.sin(a) - Math.sqrt(Math.max(.0004, THIGH * THIGH - (h - SHIN * Math.cos(a)) ** 2));
// how far to fold at the waist so your weight stays over the middle of your feet
export function balance(h, a) { const b = sitBack(h, a), T = SHIN * Math.sin(a) - b, x = b - .065; return Math.asin(clamp((-.678 * x - .2 * (x + .433 * T) - .012) / .224, -.05, .97)); }
const KP = [V(), V()], KA = [V(), V()], KD = [V(), V()], KF = [V(), V()], A = V(), H = V(), u = V(), f = V(), r = V(), K = V(), d = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
// Boots only let your shins lean forward so far, and hardly sideways at all. Slide the hips back or down until both legs fit, then point each knee where its boot sends it.
// lo, hi: least and most forward lean. side: how far the boots give sideways. back: which way is backwards for the body
export function stance(s, up, fwd, lo, hi, side, w = [1, 1]) {
  const hip = k => H.set((k ? 1 : -1) * HIP[0], HIP[1], HIP[2]).applyMatrix4(s.pelM).add(s.pel), boot = k => { const e = s.ft[k].m.elements; u.set(e[4], e[5], e[6]); f.set(-e[8], -e[9], -e[10]); r.set(e[0], e[1], e[2]); ankle(s.ft[k], A); d.subVectors(H, A); if (side) { const t = clamp(Math.atan2(d.dot(r), d.dot(u)), -side, side); u.applyAxisAngle(f, -t); r.applyAxisAngle(f, -t); } };
  for (let it = 0; it < 4; it++) {
    let low = 0, mv = 0, W = 0; for (let k = 0; k < 2; k++) { hip(k); boot(k); const l = d.length(), mx = (THIGH + SHIN) * .972; if (l > mx) low = Math.max(low, l - mx); const hu = d.dot(u), hf = d.dot(f), hs = d.dot(r), c = (l * l + SHIN * SHIN - THIGH * THIGH) / (2 * SHIN), p = Math.hypot(hu, hf), a = Math.atan2(hf, hu) + Math.acos(clamp(c / p, -1, 1)), b = clamp(a, lo, hi); if (Math.abs(a - b) > .004) { const g = THIGH * THIGH - hs * hs - (hu - SHIN * Math.cos(b)) ** 2; mv += (SHIN * Math.sin(b) - Math.sqrt(Math.max(.0004, g)) - hf) * w[k]; W += w[k]; } }
    if (low) s.pel.addScaledVector(up, -low * 1.02); if (W) s.pel.addScaledVector(fwd, clamp(mv / W, -.12, .12) * .85); if (!low && !W) break;
  }
  for (let k = 0; k < 2; k++) { hip(k); boot(k); const l = d.length(), hu = d.dot(u), hf = d.dot(f), c = (l * l + SHIN * SHIN - THIGH * THIGH) / (2 * SHIN), a = Math.min(hi + .12, Math.atan2(hf, hu) + Math.acos(clamp(c / Math.hypot(hu, hf), -1, 1))); K.copy(A).addScaledVector(u, SHIN * Math.cos(a)).addScaledVector(f, SHIN * Math.sin(a)); d.normalize(); KP[k].copy(K); KA[k].copy(A); KD[k].copy(d); KF[k].copy(f); }
  // knees don't pass through each other
  { const e = s.pelM.elements; r.set(e[0], e[1], e[2]); const gap = d.subVectors(KP[1], KP[0]).dot(r); if (gap < .17) for (let k = 0; k < 2; k++) KP[k].addScaledVector(r, (k ? 1 : -1) * (.17 - gap) / 2); }
  for (let k = 0; k < 2; k++) { K.subVectors(KP[k], KA[k]); K.addScaledVector(KD[k], -K.dot(KD[k])); r.copy(KF[k]).addScaledVector(KD[k], -KF[k].dot(KD[k])).normalize(); if (K.lengthSq() < 1e-5) K.copy(r); K.normalize(); /* shins don't twist inside a boot */ const c = K.dot(r), a = Math.acos(clamp(c, -1, 1)); if (a > TWIST) { K.addScaledVector(r, -c); if (K.lengthSq() < 1e-6) K.copy(r); else K.normalize().multiplyScalar(Math.sin(TWIST)).addScaledVector(r, Math.cos(TWIST)); } s.knee[k].copy(K).normalize(); }
}
// near full stretch, ease off instead of locking straight
export const soft = (l, max, k) => { const a = max * k; return l <= a ? l : max - (max - a) * Math.exp(-(l - a) / (max - a)); };
// no further round than a real neck or back would go
export function within(m, base, lim) { q0.setFromRotationMatrix(base); q1.setFromRotationMatrix(m); const a = q0.angleTo(q1); if (a <= lim) return m; return m.makeRotationFromQuaternion(q0.slerp(q1, lim / a)); }
// ---- give ----
// Hips, shoulders, head and hands don't snap from one position to the next. Each has some weight, so it follows a moment behind and settles.
const spring = (x, v, t, w, z, dt) => { const a = 1 / (1 + 2 * z * w * dt + w * w * dt * dt); v.set((v.x + dt * w * w * (t.x - x.x)) * a, (v.y + dt * w * w * (t.y - x.y)) * a, (v.z + dt * w * w * (t.z - x.z)) * a); x.addScaledVector(v, dt); };
const e0 = V(), e1 = V(), twist = (q, v, t, w, z, dt) => { q2.copy(q).invert().premultiply(t); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); const n = Math.hypot(q2.x, q2.y, q2.z), k = n < 1e-6 ? 2 : 2 * Math.atan2(n, q2.w) / n; e0.set(q2.x * k, q2.y * k, q2.z * k); const a = 1 / (1 + 2 * z * w * dt + w * w * dt * dt); v.set((v.x + dt * w * w * e0.x) * a, (v.y + dt * w * w * e0.y) * a, (v.z + dt * w * w * e0.z) * a); const l = v.length() * dt; if (l > 1e-7) { q2.setFromAxisAngle(e1.copy(v).normalize(), l); q.premultiply(q2).normalize(); } };
const I = new THREE.Quaternion(), dq = new THREE.Quaternion(), Q = () => new THREE.Quaternion(), c = V(), T = V(), yq = Q(), yi = Q(), tq = Q(), cM = new THREE.Matrix4(), cI = new THREE.Matrix4();
class One { constructor() { this.on = 0; this.t = -9; this.c = V(); this.v = V(); this.a = V(); this.y = 0; this.hold = 0; this.p = V(); this.pv = V(); this.pq = Q(); this.pw = V(); this.cq = Q(); this.cw = V(); this.hq = Q(); this.hw = V(); this.h = [V(), V()]; this.hv = [V(), V()]; this.e = [V(), V()]; this.ev = [V(), V()]; this.k = [V(), V()]; this.kv = [V(), V()]; this.d = [V(), V()]; this.dv = [V(), V()]; this.f = [Q(), Q(), Q()]; this.fo = [Q(), Q(), Q()]; } }
export class Give {
  constructor(blank) { this.L = []; this.on = 1; this.w = blank; this.now = 0; this.dt = 0; }
  tick(dt) { this.dt = Math.min(dt || 0, .1); this.now += dt || 0; }
  forget(row) { if (this.L[row]) this.L[row].on = 0; }
  // s: where they're trying to be. Hands back where they really are. s.raw: a tumbling body, which already moves by itself. s.fix: hands holding on to something that won't move
  ease(row, s) {
    const o = this.L[row] ||= new One(), dt = this.dt, w = this.w; c.addVectors(s.ft[0].p, s.ft[1].p).multiplyScalar(.5); const a = s.ft[0].m.elements, b = s.ft[1].m.elements, fx = -a[8] - b[8], fz = -a[10] - b[10], y = Math.hypot(fx, fz) > .5 ? Math.atan2(fx, -fz) : o.y; if (s.raw || !o.on || this.now - o.t > .3 || c.distanceTo(o.c) > 1.2 + 45 * dt) { const was = o.on && !s.raw ? 0 : 1; o.on = 1; this.set(o, s, y); o.v.set(0, 0, 0); o.a.set(0, 0, 0); o.vy = 0; o.c.copy(c); o.t = this.now; if (was || s.raw) return s; return s; }
    o.t = this.now; o.y = y; yq.setFromAxisAngle(UP, -y); yi.copy(yq).invert(); if (dt > 0) { // what every bump and landing does to anything that isn't held down
      const vy = clamp((c.y - o.c.y) / dt, -30, 30); o.a.y += (clamp((vy - o.vy) / dt, -45, 45) - o.a.y) * (1 - Math.exp(-dt * 14)); o.vy = vy; o.c.copy(c); o.hold = clamp(o.hold + (s.fix ? 6 : -4) * dt, 0, 1); }
    const bob = clamp(-o.a.y * .0032, -.09, .09); w.gear = s.gear; w.poles = s.poles; w.grasp = s.grasp;
    // feet turn with the snow, but when what's under them changes all at once (leaving the ground, touching down) they take a moment to follow
    for (let k = 0; k < 2; k++) { w.ski[k].p.copy(s.ski[k].p); w.ski[k].bend = s.ski[k].bend; w.ft[k].p.copy(s.ft[k].p); } w.board.p.copy(s.board.p); w.board.bend = s.board.bend; w.board.twist = s.board.twist;
    if (s.gear === 'board') { this.settle(o, 2, s.board.m, dt); w.board.m.makeRotationFromQuaternion(dq).multiply(s.board.m); for (let k = 0; k < 2; k++) { w.ft[k].m.makeRotationFromQuaternion(dq).multiply(s.ft[k].m); w.ft[k].p.sub(s.board.p).applyQuaternion(dq).add(s.board.p); } } else for (let k = 0; k < 2; k++) { this.settle(o, k, s.ft[k].m, dt); w.ft[k].m.makeRotationFromQuaternion(dq).multiply(s.ft[k].m); if (s.gear === 'ski') { w.ski[k].m.makeRotationFromQuaternion(dq).multiply(s.ski[k].m); w.ft[k].p.sub(s.ski[k].p).applyQuaternion(dq).add(s.ski[k].p); } }
    T.subVectors(s.pel, c).applyQuaternion(yi); if (dt) spring(o.p, o.pv, T, 30, .95, dt); w.pel.copy(o.p).applyQuaternion(yq).add(c); tq.setFromRotationMatrix(s.pelM).premultiply(yi); if (dt) twist(o.pq, o.pw, tq, 24, .95, dt); w.pelM.makeRotationFromQuaternion(tq.copy(o.pq).premultiply(yq));
    tq.setFromRotationMatrix(s.chM).premultiply(yi); if (dt) twist(o.cq, o.cw, tq, 17, .85, dt); w.chM.makeRotationFromQuaternion(tq.copy(o.cq).premultiply(yq)); tq.setFromRotationMatrix(s.hdM).premultiply(yi); if (dt) twist(o.hq, o.hw, tq, 15, .9, dt); w.hdM.makeRotationFromQuaternion(tq.copy(o.hq).premultiply(yq));
    cI.copy(s.chM).transpose(); for (let k = 0; k < 2; k++) {
      T.set(0, .32, 0).applyMatrix4(s.chM).add(s.pel); T.subVectors(s.hand[k], T).applyMatrix4(cI); T.y += bob * (1 - o.hold); if (dt) spring(o.h[k], o.hv[k], T, 16, .68, dt); w.hand[k].copy(o.h[k]).applyMatrix4(w.chM).add(w.pel).add(T.set(0, .32, 0).applyMatrix4(w.chM)); if (o.hold) w.hand[k].lerp(s.hand[k], ss(0, 1, o.hold));
      T.copy(s.elbow[k]).normalize(); if (dt) spring(o.e[k], o.ev[k], T, 14, .9, dt); w.elbow[k].copy(o.e[k]); if (w.elbow[k].lengthSq() < .05) w.elbow[k].copy(T); T.copy(s.knee[k]).applyQuaternion(yi); if (dt) spring(o.k[k], o.kv[k], T, 26, 1, dt); w.knee[k].copy(o.k[k]).applyQuaternion(yq);
      T.copy(s.pole[k]); if (T.lengthSq() > 1e-6) T.normalize(); T.applyQuaternion(yi); if (dt) spring(o.d[k], o.dv[k], T, 14, .55, dt); w.pole[k].copy(o.d[k]).applyQuaternion(yq); if (w.pole[k].lengthSq() < .04) w.pole[k].copy(s.pole[k]);
    }
    // hips never drift so far that a boot would have to leave its ski
    if (w.gear !== 'none' || !s.fix) for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { H.set((k ? 1 : -1) * HIP[0], HIP[1], HIP[2]).applyMatrix4(w.pelM).add(w.pel); ankle(w.ft[k], A); d.subVectors(A, H); const l = d.length(), m = (THIGH + SHIN) * .992; if (l > m) w.pel.addScaledVector(d, (l - m) / l); }
    return w;
  }
  // leaves in dq how far to turn this foot back towards where it was
  settle(o, k, m, dt) { const f = o.f[k], q = o.fo[k]; tq.setFromRotationMatrix(m).premultiply(yi); if (dt) { const a = f.angleTo(tq); if (a > .015 + 5 * dt) q.multiply(f).multiply(q1.copy(tq).invert()); q.slerp(I, 1 - Math.exp(-dt * 11)); f.copy(tq); } dq.copy(yq).multiply(q).multiply(yi); }
  set(o, s, y) { o.y = y; yq.setFromAxisAngle(UP, -y); yi.copy(yq).invert(); o.p.subVectors(s.pel, c).applyQuaternion(yi); o.pq.setFromRotationMatrix(s.pelM).premultiply(yi); o.cq.setFromRotationMatrix(s.chM).premultiply(yi); o.hq.setFromRotationMatrix(s.hdM).premultiply(yi); cI.copy(s.chM).transpose(); o.hold = s.fix ? 1 : 0; for (let k = 0; k < 3; k++) { o.f[k].setFromRotationMatrix(k < 2 ? s.ft[k].m : s.board.m).premultiply(yi); o.fo[k].identity(); } for (const v of [o.pv, o.pw, o.cw, o.hw, ...o.hv, ...o.ev, ...o.kv, ...o.dv]) v.set(0, 0, 0); for (let k = 0; k < 2; k++) { T.set(0, .32, 0).applyMatrix4(s.chM).add(s.pel); o.h[k].subVectors(s.hand[k], T).applyMatrix4(cI); o.e[k].copy(s.elbow[k]).normalize(); o.k[k].copy(s.knee[k]).applyQuaternion(yi); o.d[k].copy(s.pole[k]); if (o.d[k].lengthSq() > 1e-6) o.d[k].normalize(); o.d[k].applyQuaternion(yi); } }
}
