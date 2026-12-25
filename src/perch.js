// Climb a tree, sit on a branch, and throw snowballs at whoever skis past. They won't know where it came from. Not at first.
import * as THREE from 'three';
import { clamp, sstep } from './mountain.js';
import { Vehicle, SPEC, MASS, HULL, V, UP, G, R, damp } from './vehicle.js';
import { poseSit, poseStand } from './crew.js';
import { Geo, Inst, K } from './kit.js';
import { core, reach } from './trees.js';
import * as SAY from './lines.js';
const TAU = 6.283185, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = a => a[R() * a.length | 0], FAR = 48, OUT = 3.2, LONG = OUT + .6, UPT = 1.5;   // OUT: how far from the trunk you sit
Object.assign(SPEC, { perch: { n: 'tree', top: 0, acc: 0, brake: 0, turn: 1.9, grip: 1, r: .5, wide: 0, view: 0, rise: 0, soft: 1.5, crash: 99 } }); MASS.perch = 60; HULL.perch = [[0, .2]];
// the branch you sit on: it points along -z and you sit .6 m from the end
const limbGeo = () => {
  const g = new Geo(), at = t => [.05 * Math.sin(t * 9), -.02 - .30 * (1 - t) ** 2 + .05 * Math.sin(t * 6), .6 - LONG * (1 - t)]; const P = Array.from({ length: 12 }, (_, i) => { const [x, y, z] = at(i / 11); return [x, y, -z]; });
  for (let i = 0; i < 11; i++) g.rod(P[i], P[i + 1], .105 - i * .0055, .0995 - i * .0055, '#5a4230', K.timber, 9, i === 10); for (const [i, s, l] of [[4, 1, .7], [6, -1, .6], [8, 1, .45], [10, -1, .4]]) { const q = [P[i][0] + s * l * .8, P[i][1] + .16, P[i][2] - l * .6]; g.rod(P[i], q, .024, .010, '#5a4230', K.timber, 6); for (let k = 0; k < 7; k++) { const u = .35 + k * .1, c = [P[i][0] + (q[0] - P[i][0]) * u, P[i][1] + (q[1] - P[i][1]) * u, P[i][2] + (q[2] - P[i][2]) * u]; for (const e of [-1, 1]) g.rod(c, [c[0] + e * .10 - s * .02, c[1] - .02, c[2] - .10], .010, .003, '#3d5a3a', K.cloth, 4); } }
  // snow along the top, brushed off where you're sitting
  g.surf((u, v) => { const t = u * .82, i = Math.min(10, t * 11 | 0), f = t * 11 - i, a = (v - .5) * 2.5, r = .115 - t * .06 + .045 * Math.cos(a * 1.1) * (1 + .4 * Math.sin(t * 31)) * Math.min(1, (1 - u) * 9), x = P[i][0] + (P[i + 1][0] - P[i][0]) * f, y = P[i][1] + (P[i + 1][1] - P[i][1]) * f, z = P[i][2] + (P[i + 1][2] - P[i][2]) * f; return [x + Math.sin(a) * r, y + Math.cos(a) * r, z]; }, 30, 7, '#e8edf2', K.snow); return g;
};
const ringGeo = () => { const g = new Geo(); for (const [r, w] of [[.62, .035], [.80, .02]]) g.tube(Array.from({ length: 32 }, (_, i) => [Math.cos(i / 32 * TAU) * r, .06, Math.sin(i / 32 * TAU) * r]), w, '#f0701a', K.gloss, 5, { closed: 1 }); return g; };
export class Perch extends Vehicle {
  constructor(T, o) {
    super(T.g, 'perch', o.x, o.z, o.yaw); this.T = T; T.g.pl.perch = this; this.o = o; this.kit = 1; this.t = 0; this.foot = V(o.fx, T.g.m.height(o.fx, o.fz), o.fz); this.seat = V(o.x, o.y, o.z); this.p.copy(this.foot); this.up.set(0, 1, 0); this.cd = 0; this.full = 1; this.sus = 0; this.limit = 6 + R() * 4; this.seen = 0; this.hits = 0; this.n = 0; this.aim = null; this.yaw0 = o.yaw; this.lq = new THREE.Quaternion().setFromAxisAngle(UP, -o.yaw); this.wob = 0; this.flow = 1; this.tp = 0;
  }
  get up_() { return sstep(0, UPT, this.t); }
  get label() { return 'Up a tree'; }
  took() { const g = this.g; g.note('Climbed a tree'); g.audio.sfx('ru', { g: .7 }); g.audio.sfx('sc', { g: .4, d: .4 }); }
  mess() {} auto() { return { steer: 0, go: 0, brake: 1 }; } back() {} rec() { return null; }
  step(dt, i, driven = 1) {
    this.v.set(0, 0, 0); this.air = false; this.vy = 0; this.loose = 0; this.t += dt; const u = this.up_; this.p.lerpVectors(this.foot, this.seat, u); this.p.y = this.foot.y + (this.seat.y - this.foot.y) * sstep(0, .92, this.t / UPT); if (driven) { this.tw = damp(this.tw || 0, i.steer * this.S.turn, 9, dt); this.yaw += this.tw * dt; const e = wrap(this.yaw - this.yaw0); if (Math.abs(e) > 1.75) this.yaw = this.yaw0 + Math.sign(e) * 1.75; } this.q.setFromAxisAngle(UP, -this.yaw); this.up.set(0, 1, 0); this.lean = 0; this.cd -= dt; this.wob *= Math.exp(-dt * 2.2); this.full = Math.min(1, this.full + dt / 9); if (this.t < UPT && (this.tp -= dt) < 0) { this.tp = .22; this.g.audio.sfx('sc', { g: .25, r: 1.2 + R() * .4 }); } this.seek(); this.crowd(dt); return null;
  }
  // people keep coming past, or there'd be nobody to throw at
  crowd(dt) {
    if ((this.flow -= dt) > 0) return; this.flow = 2.2; const g = this.g, P = g.people, C = g.chaos, r = this.o.route; if (!r || g.set.crowd === 'none') return; let n = 0; for (let i = 0; i < (C.nT || C.nP); i++) { const t = C.T[i]; if (Math.hypot(t.x - this.p.x, t.z - this.p.z) < 80) n++; } for (let k = this.first ? 1 : 5; k > 0 && n < 11; k--, n++) { const d = r.d - (this.first ? 75 + R() * 50 : 35 + R() * 90); if (d > 5) P.add(r.r, d); } this.first = 1;
  }
  // whoever's closest to where you're looking
  seek() {
    const g = this.g, C = g.chaos, p = this.p, y = this.yaw + (g.cams.oy || 0), fx = Math.sin(y), fz = -Math.cos(y); let b = null, bs = 1e9; if (this.t > UPT) for (let i = 0; i < (C.nT || C.nP); i++) { const t = C.T[i], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1, c = (dx * fx + dz * fz) / d; if (d > FAR || d < 1.5 || c < .72 || C.out.has(t.id)) continue; const s = d * .8 + (1 - c) * 120 - (this.aim === t.id ? 4 : 0) + (t.kid ? 15 : 0); if (s < bs) { bs = s; b = t; } } this.aim = b ? b.id : null; this.at = b;
  }
  fire() {
    if (this.t < UPT || this.cd > 0) return; this.cd = .34; const g = this.g, t = this.aim !== null && this.at, y = this.yaw + (g.cams.oy || 0), sp = 25, h = V(this.seat.x + Math.sin(y) * .35 + Math.cos(y) * .2, this.seat.y + .75, this.seat.z - Math.cos(y) * .35 + Math.sin(y) * .2); let x = h.x + Math.sin(y) * 24, z = h.z - Math.cos(y) * 24, Y = g.m.height(x, z) + .4; if (t) { let T = .4; for (let n = 0; n < 4; n++) T = Math.hypot(t.x + t.vx * T - h.x, t.z + t.vz * T - h.z) / sp; const e = .10 + T * .22; x = t.x + t.vx * T + (R() - .5) * e * 2; z = t.z + t.vz * T + (R() - .5) * e * 2; Y = g.m.height(x, z) + 1.25; }
    const M = g.mob; M.my.how = 'throw'; M.my.t = .2; M.my.d = .7; M.throwDir = V(x - h.x, 0, z - h.z).normalize(); const b = M.toss(h.x, h.y, h.z, x, Y, z, 0, sp); if (b) { b.s = 1.9; b.big = 1; b.perch = this; } this.sus += .12;
  }
  // one of yours hit somebody
  struck(t, b) {
    const g = this.g, C = g.chaos, w = C.who(t.id), at = { x: t.x, y: t.y + 1.5, z: t.z }; this.n++; this.sus += 1; if (this.n === 1) g.note('Threw a snowball from up a tree'); else if (this.n === 10) g.note('Hit ten people from up a tree'); const cop = t.kind === 'patrol' || t.ref?.patrol; if (cop) this.sus += 2;
    if (R() < .5 && !t.kid) { const by = C.by; C.by = { sly: 1 }; C.knock(t, b.v.x * .12, 1.9, b.v.z * .12, 0, 0, 1); C.by = by; } else { C.voice(w, R() < .6 ? 'o' : 'h', { at, g: .9, far: 26 }); const a = R() * TAU; C.mood.set(t.id, { k: 'look', x: t.x + Math.sin(a) * 9, z: t.z + Math.cos(a) * 9, end: C.t + 3 }); if (t.ref?.line && !t.ref.lead && !t.ref.patrol) t.ref.rest = Math.max(t.ref.rest || 0, 2.4); if (R() < .7) g.mob.say({ id: t.id, x: t.x, y: t.y, z: t.z }, pick(SAY.UPTREE), 0); }
    if (this.sus > this.limit && !this.seen) this.spotted(t);
  }
  // somebody looked up
  spotted(t) {
    const g = this.g, C = g.chaos, M = g.mob; this.seen = 1; let b = null, bd = 60; for (let i = 0; i < (C.nT || C.nP); i++) { const q = C.T[i], d = Math.hypot(q.x - this.p.x, q.z - this.p.z); if (d < bd && !C.out.has(q.id) && !q.kid && q !== t) { bd = d; b = q; } } if (b) M.say({ id: b.id, x: b.x, y: b.y, z: b.z }, pick(SAY.SPOTTED), 's'); else g.emit('talk', pick(SAY.SPOTTED)); M.stare(this.p.x, this.p.z, 60, 4); g.heat.add(6, 'steal', 'tree'); C.wait.push([C.t + 1.6, () => { if (g.drive.on === this && !M.on) M.riot(); }]);
  }
  // they throw back
  hurt() { this.hits++; this.wob = 1; if (this.hits === 1) this.g.emit('say', 'They’re throwing back! A few more like that and you’ll fall off.'); if (this.hits >= 6) this.fall(); }
  // and if they get to the tree, they shake it
  shaken(dt) { const g = this.g; this.wob = Math.min(1.2, this.wob + dt * 3.4); if ((this.sh = (this.sh || 0) - dt) < 0) { this.sh = .55; g.audio.sfx('ru', { g: .7 }); g.cams.kick(.12); if (!this.shk) { this.shk = 1; g.emit('say', 'They’re shaking the tree! Knock them over or climb down.'); } } return .3; }
  fall() { const g = this.g, pl = g.pl, y = this.yaw0; g.drive.release(); this.T.off(this); pl.p.copy(this.seat); pl.fell = 'limb'; pl.fall(5, Math.sin(y) * 2.4, 1.2, -Math.cos(y) * 2.4); g.audio.sfx('bc', { g: .9 }); g.audio.sfx('om', { g: .9 }); g.note('Got knocked out of a tree'); }
  // a whole tree's worth of snow, straight down
  dump() {
    if (this.t < UPT) return; const g = this.g, C = g.chaos, o = this.o; if (this.full < 1) { g.emit('say', 'There’s hardly any snow left on it. Give it a few seconds.'); return; } this.full = 0; this.wob = .8; const { x, z } = o.T, h0 = g.m.height(x, z), r = Math.max(2.6, reach(o.T.k, o.T.h) + .4), n = Math.round(420 * Math.max(.5, g.w.q.parts)); for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * r, f = R() < .6 ? 1 : 0; g.spray.emit(x + Math.sin(a) * q, h0 + 1.5 + R() * (o.T.h * .55), z + Math.cos(a) * q, Math.sin(a) * .7, -1 - R() * 3, Math.cos(a) * .7, f ? .22 + R() * .4 : .012 + R() * .03, 1.2 + R() * 1.2, f, h0); } for (let i = 0; i < 16; i++) { const a = R() * TAU, q = Math.sqrt(R()) * r; g.knocks.chunk(x + Math.sin(a) * q, h0 + 3 + R() * 4, z + Math.cos(a) * q, Math.sin(a) * .6, -1, Math.cos(a) * .6, .12 + R() * .2); } g.audio.sfx('sn', { g: 1, r: .7 }); g.audio.sfx('ru', { g: .9 }); g.audio.sfx('th', { g: .7, r: .6, d: .45 }); g.cams.kick(.25);
    C.wait.push([C.t + .5, () => { let k = 0; for (let i = 0; i < (C.nT || C.nP); i++) { const t = C.T[i], d = Math.hypot(t.x - x, t.z - z); if (d > r + .6 || C.out.has(t.id) || t.kid) continue; const by = C.by; C.by = { sly: 1 }; C.knock(t, (t.x - x) / (d || 1) * 1.6, .4, (t.z - z) / (d || 1) * 1.6, 0, 0, 1); C.by = by; k++; } if (k) { this.sus += k * 1.5; g.note(k > 1 ? `Buried ${k} people under a tree’s worth of snow` : 'Buried somebody under a tree’s worth of snow'); } }]);
  }
  pose(pl, i, dt) {
    const s = pl.pose, u = this.up_, y = this.yaw, f = V(Math.sin(y), 0, -Math.cos(y)), X = V(-f.z, 0, f.x), look = f.clone(); if (this.aim !== null && this.at) look.set(this.at.x - this.p.x, this.at.y + 1 - this.p.y - .8, this.at.z - this.p.z).normalize(); else look.y = -.25; if (i.lookYaw) look.applyAxisAngle(UP, -i.lookYaw); pl.look.lerp(look, 1 - Math.exp(-dt * 6));
    if (u < 1) { // hand over hand
      const b = V(this.o.T.x - this.p.x, 0, this.o.T.z - this.p.z).normalize(), Q = V(-b.z, 0, b.x), k = this.t * 9; poseStand(s, { p: this.p, f: b, look: b.clone().setY(.5), walk: .7, phase: k, breath: pl.breath, crouch: .3, gnd: () => this.p.y }); s.poles = false; s.fix = 1; for (let n = 0; n < 2; n++) { const e = n ? 1 : -1; s.hand[n].copy(s.pel).addScaledVector(Q, e * .18).addScaledVector(b, .34).addScaledVector(UP, .62 + .26 * Math.sin(k + n * 3.14)); s.elbow[n].set(e, -.3, 0); } return; }
    const w = Math.sin(this.t * 13) * this.wob * .10, p = V(this.seat.x + X.x * w, this.seat.y + .10 + Math.abs(w) * .4, this.seat.z + X.z * w), tilt = UP.clone().addScaledVector(X, w * 2.2).normalize(); poseSit(s, { p, f, up: tilt, gear: pl.gear, swing: this.t * 1.7, look: pl.look, bar: false, goofy: pl.goofy }); s.poles = false; for (let n = 0; n < 2; n++) { const e = n ? 1 : -1; s.hand[n].copy(p).addScaledVector(X, e * (.27 + this.wob * .3)).addScaledVector(f, .10).addScaledVector(UP, .05 + this.wob * .45); s.elbow[n].set(e, .1, .3); }
  }
  show(dt, on) { const g = this.g; if (!on) return; this.T.I.limb.add(V(this.seat.x, this.seat.y - .06, this.seat.z), this.lq, 1); if (this.aim !== null && this.at && g.cams.eff !== 'film') { const t = this.at, y = g.m.height(t.x, t.z), n = g.m.normal(t.x, t.z, this.nv ||= V(), 1.2); this.rq ||= new THREE.Quaternion(); this.T.I.ring.add(V(t.x, y, t.z), this.rq.setFromUnitVectors(UP, n), 1 + .06 * Math.sin(this.t * 7)); } }
  signs() { return this.t < UPT ? [] : [{ k: 'throw', t: 'Throw a snowball', key: 'jump' }, { k: 'dump', t: 'Shake the snow off', key: 'argue' }, { k: 'off', t: 'Climb down', key: 'use' }]; }
  tap(c) { if (c.k === 'throw') this.fire(); else if (c.k === 'dump') this.dump(); }
  key(h) { if (h === 'jump') { this.fire(); return true; } if (h === 'argue') { this.dump(); return true; } if (h === 'use' && this.t < UPT) return true; return false; }
  // over your shoulder, looking down at the trail
  cam(cams, a, pitch) { const p = this.p, u = this.up_, fx = Math.sin(a), fz = -Math.cos(a), d = 2.0 * cams.dist; const at = V(p.x - fx * d * Math.cos(pitch) - fz * .62, p.y + 1.25 + d * Math.sin(pitch), p.z - fz * d * Math.cos(pitch) + fx * .62); if (u < 1) { const o = V(this.foot.x - (this.o.T.x - this.foot.x) * 1.2, this.foot.y + 2.2, this.foot.z - (this.o.T.z - this.foot.z) * 1.2); at.lerp(o, 1 - u); } return [at, V(p.x + fx * 9, p.y + .3 - Math.tan(pitch) * 9, p.z + fz * 9)]; }
}
export class Trees {
  constructor(g) { this.g = g; this.I = { limb: new Inst(g.w, limbGeo(), 2), ring: new Inst(g.w, ringGeo(), 2, { shadow: false }) }; this.nT = -9; this.b = null; }
  begin() { for (const k in this.I) this.I[k].begin(); } end() { for (const k in this.I) this.I[k].end(); }
  // is there one here you could climb? T: { x, z, h, k }
  find(p, far = 2.6) { let b = null, bd = far; this.g.w.forest.around(p.x, p.z, 6, (x, z, h, k) => { if (h < 7) return; const d = Math.hypot(x - p.x, z - p.z) - core(k, h); if (d < bd) { bd = d; b = { x, z, h, k }; } }); return b; }
  near() { const g = this.g; if (g.time - this.nT > .25 || g.time < this.nT) { this.nT = g.time; this.b = this.find(g.pl.p); } return this.b && ['Tree', { k: 'climb', t: 'Climb it', tree: this.b }]; }
  // which side to sit on: the side with the open snow and the people
  side(T) {
    const g = this.g, m = g.m, y = m.height(T.x, T.z), hy = clamp(T.h * .40, 3.4, 5.8), r = OUT; let route = null, rd = 34; for (const q of g.people.routes) { let L = 0; for (let i = 0; i < q.pts.length; i++) { const [x, z] = q.pts[i]; if (i) L += Math.hypot(x - q.pts[i - 1][0], z - q.pts[i - 1][1]); const d = Math.hypot(x - T.x, z - T.z); if (d < rd) { rd = d; route = { r: q, d: L, x, z }; } } } const near = []; g.w.forest.around(T.x, T.z, 9, (x, z, h) => { if (h > 2.5 && Math.hypot(x - T.x, z - T.z) > .4) near.push([x, z, h]); }); let best = null, bs = -1e9;
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, fx = Math.sin(a), fz = -Math.cos(a); let s = 0; for (const d of [6, 10, 15, 21, 28]) s += (m.mask('groom', T.x + fx * d, T.z + fz * d) * .5 - m.mask('dens', T.x + fx * d, T.z + fz * d) * 2.4); if (route) s += ((route.x - T.x) * fx + (route.z - T.z) * fz) / (rd || 1) * 2.2; const X = T.x + fx * r, Z = T.z + fz * r; for (const [x, z, h] of near) { const d = Math.hypot(x - X, z - Z); if (d < 1.9) s -= (1.9 - d) * 3; for (const q of [2.5, 4.5, 7]) if (Math.hypot(x - T.x - fx * (r + q), z - T.z - fz * (r + q)) < 1.4 && h > 4) s -= .9; } if (s > bs) { bs = s; best = a; } }
    return { x: T.x + Math.sin(best) * r, z: T.z - Math.cos(best) * r, y: y + hy, yaw: best, r, T, route };
  }
  climb(T) {
    const g = this.g, D = g.drive, p = g.pl.p, o = this.side(T); let dx = p.x - T.x, dz = p.z - T.z, l = Math.hypot(dx, dz) || 1, r = core(T.k, T.h) + .3; o.fx = T.x + dx / l * r; o.fz = T.z + dz / l * r; const v = new Perch(this, o); v.id = D.n++; D.list.push(v); D.mount(v); v.took(); v.used = 1; g.cams.cut(); if (!this.told) { this.told = 1; g.emit('say', 'Sit tight and pick a target. It’ll take them a while to work out where it’s coming from.'); }
  }
  off(v) { const L = this.g.drive.list, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); }
  // you climbed down
  update() { for (const v of [...this.g.drive.list]) if (v.k === 'perch' && v !== this.g.drive.on) this.off(v); this.end(); }
  // a good one: tall, right by a busy trail, with room to stand next to it
  best() {
    const g = this.g, m = g.m, p = g.pl.p; let b = null, bs = -1e9; for (const r of g.people.routes) for (let i = 5; i < r.pts.length - 5; i += 3) { const [x, z] = r.pts[i], D = Math.hypot(x - p.x, z - p.z); if (D < 25) continue; const T = g.traps.tree(x, z); if (!T) continue; const d = Math.hypot(T[0] - x, T[1] - z), s = -Math.abs(d - 7) * .12 - Math.min(D, 2600) * .0006 + m.mask('groom', x, z) * .4 + Math.min(4, g.traps.ways(x, z).length) * .3 + R() * .3; if (s > bs) { bs = s; b = [T[0], T[1], x, z]; } } if (!b) return null; const T = this.find({ x: b[0], z: b[1] }, 1.5); if (!T) return null; const a = Math.atan2(b[2] - T.x, -(b[3] - T.z)), r = core(T.k, T.h) + 1.0; return { T, x: T.x + Math.sin(a) * r, z: T.z - Math.cos(a) * r, yaw: a };
  }
}
