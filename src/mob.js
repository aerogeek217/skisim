// Getting under people's skin: arguments, stolen skis, snowball fights, and the angry mob that comes of it.
import * as THREE from 'three';
import { clamp } from './mountain.js';
import { Chaser, outOfWalls } from './chaser.js';
import { poseSki, poseBoard, poseStand } from './crew.js';
import { outfit } from './people.js';
import { core } from './trees.js';
import { Geo, Inst, K } from './kit.js';
import { U } from './shaders.js';
import { view } from './view.js';
import * as SAY from './lines.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), G = 9.81, R = Math.random, TAU = 6.283185, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = a => a[R() * a.length | 0];
const FED = 6, MOST = 12, CARRY = 8;   // how fed up people get before they form a mob, how big it gets, and how much you can carry
const ballGeo = () => { const g = new Geo(); g.surf((u, v) => { const a = u * TAU, b = v * Math.PI, x = Math.sin(b) * Math.cos(a), y = Math.cos(b), z = Math.sin(b) * Math.sin(a), k = .075 * (1 + .09 * Math.sin(x * 7 + z * 5) * Math.sin(y * 6 + x * 3)); return [x * k, y * k, z * k]; }, 14, 9, '#f6f9fc', K.snow, { wrap: 1, uw: 1, vh: 1 }); return g; };
// arms, for people with something to say. F: where they're facing. k: how much of it, 0 to 1
function arms(s, how, t, k, F) {
  const X = V(-F.z, 0, F.x), at = (x, y, z) => s.pel.clone().addScaledVector(X, x).addScaledVector(UP, y).addScaledVector(F, z), put = (i, q, e, p) => { s.hand[i].lerp(q, k); if (k > .3) { s.elbow[i].set(...e); if (p) s.pole[i].copy(p); } };
  if (how === 'point') { put(1, at(.17, .50 + Math.sin(t * 11) * .035, .66), [1, -.6, .1], F.clone().addScaledVector(UP, -.05)); put(0, at(-.25, .08, .02), [-1.2, 0, .3], V(-.2, -1, 0)); }
  else if (how === 'wide') for (const i of [0, 1]) { const e = i ? 1 : -1; put(i, at(e * .60, .40 + Math.sin(t * 6) * .04, .22), [e, -.7, .2], X.clone().multiplyScalar(e).addScaledVector(UP, -.4)); }
  else if (how === 'hips') for (const i of [0, 1]) { const e = i ? 1 : -1; put(i, at(e * .24, .07, .03), [e * 1.3, 0, .4], V(0, -1, 0).addScaledVector(X, e * .5)); }
  else if (how === 'fist') { put(1, at(.30 + Math.sin(t * 15) * .035, .76 + Math.sin(t * 15) * .05, .22), [1, -.4, .3], V(0, .9, 0).addScaledVector(X, .3)); }
  else if (how === 'up') for (const i of [0, 1]) { const e = i ? 1 : -1; put(i, at(e * .34, .98 + Math.abs(Math.sin(t * 6 + i)) * .08, .06), [e, .1, .1], V(0, 1, 0).addScaledVector(X, e * .35)); }
  else if (how === 'torch') put(1, at(.36, .86 + Math.sin(t * 5) * .03, .16), [1, -.2, .2], V(0, 1, 0));
  else if (how === 'throw') { const a = clamp(t / .34, 0, 1), b = clamp((t - .34) / .14, 0, 1); put(1, at(.36 - b * .2, .30 + a * .42 - b * .12, -.06 - a * .24 + b * .95), [1, .2, .6], V(0, .2, 0).addScaledVector(F, -1)); }
  else if (how === 'shove') { const a = Math.sin(clamp(t / .4, 0, 1) * Math.PI); for (const i of [0, 1]) put(i, at((i ? 1 : -1) * .17, .42, .2 + a * .5), [i ? 1 : -1, -.3, .2], V(0, -.4, 0).addScaledVector(F, .8)); }
}
class Member extends Chaser {
  constructor(g, id, look, o) { super(g, id, look); Object.assign(this, { mob: 1, st: 'argue', foot: 0, bare: 0, board: 0, goofy: 0, nudge: 0, how: '', hT: 0, hD: 0, ready: 1 + R() * 3, wait: 0, at: 0, q: 0, side: (R() - .5) * 2, pace: .45 + R() * .42, from: null, torch: 0 }, o); }
  arm(how, d = 1.6) { this.how = how; this.hT = 0; this.hD = d; }
  face(dt) { const p = this.g.pl.p, e = wrap(Math.atan2(p.x - this.x, -(p.z - this.z)) - this.yaw); this.yaw += clamp(e, -5 * dt, 5 * dt); this.v *= Math.exp(-dt * 5); if (this.v < .15) this.v = 0; this.lean *= Math.exp(-dt * 6); this.ph += dt * this.v * 2.6; this.x += Math.sin(this.yaw) * this.v * dt; this.z -= Math.cos(this.yaw) * this.v * dt; outOfWalls(this.g, this, .4); this.y = this.g.m.height(this.x, this.z); this.up = 0; }
  // on foot, in ski boots
  run(dt, tx, tz, top, stop = .6) {
    if (this.hit) return this.step(dt, tx, tz, 0); const g = this.g, dx = tx - this.x, dz = tz - this.z, D = Math.hypot(dx, dz), e = wrap(Math.atan2(dx, -dz) - this.yaw); this.t += dt; if (D > stop) this.yaw += clamp(e, -5 * dt, 5 * dt); const want = D < stop ? 0 : Math.min(top, .6 + (D - stop) * 1.6) * clamp(1.5 - Math.abs(e), .1, 1); this.v = Math.max(0, this.v + clamp(want - this.v, -9 * dt, 5 * dt)); this.x += Math.sin(this.yaw) * this.v * dt; this.z -= Math.cos(this.yaw) * this.v * dt; outOfWalls(g, this, .4); g.w.forest.around(this.x, this.z, 2.2, (x, z, h, k) => { const a = this.x - x, b = this.z - z, d = Math.hypot(a, b), r = .25 + core(k, h); if (d < r && d > 1e-4) { this.x = x + a / d * r; this.z = z + b / d * r; } }); this.y = g.m.height(this.x, this.z); this.ph += dt * this.v * 2.6; this.lean = 0; return D;
  }
  go(dt, tx, tz, top, stop) { return this.foot ? this.run(dt, tx, tz, Math.min(top, 5.4), stop) : this.step(dt, tx, tz, top, stop); }
  see() { if (!this.hit) this.g.chaos.see(this.id, this.x, this.y, this.z, this.yaw, this.v, this.foot ? 'liftie' : 'agent', this.look, this.board, this.goofy, 0, this); }
  draw(c) {
    if (this.hit) return; const g = this.g, D = this.D = Math.hypot(this.x - c.x, this.z - c.z); if (D > 260 || g.people.gone(this.x, this.z) || !g.crew.shows(this.x, this.y, this.z)) return; const row = g.people.row(this.id, () => this.look, 1); if (!row) return; const s = this.pose, F = V(Math.sin(this.yaw), 0, -Math.cos(this.yaw)), p = V(this.x, this.y, this.z), P = g.pl.p, look = V(P.x - this.x, 0, P.z - this.z), idle = clamp(1 - this.v, 0, 1); if (look.lengthSq() < .01) look.copy(F); look.normalize(); if (look.dot(F) < -.2) look.lerp(F, .7).normalize(); look.y = -.03; const gnd = D < 45 ? (x, z) => g.m.height(x, z) : null, breath = this.t * 1.7 + this.id;
    if (this.foot) poseStand(s, { p, f: F, look, walk: Math.min(1.5, this.v / 1.4), phase: this.ph, breath, crouch: clamp(this.v / 12, 0, .3), gnd: (x, z) => g.m.height(x, z) });
    else { const sk = this.up > -.05 && this.v > .4 ? 1 : 0; this.sk = (this.sk || 0) + (sk - (this.sk || 0)) * .08; g.m.normal(this.x, this.z, this.n, 1.2); (this.board ? poseBoard : poseSki)(s, { p, f: F, n: this.n, lean: this.lean, edge: this.lean * 1.15, crouch: .08 + (1 - idle) * .14 + Math.abs(this.lean) * .3 + clamp(this.v / 30, 0, .3), twist: 0, wedge: 0, tuck: 0, air: 0, plant: [0, 0], skate: this.board ? 0 : this.sk, phase: this.ph, look, breath, gnd, sink: 0, sw: false, idle, grab: 0, pitch: 0, flow: 1 - idle, unstrap: this.board ? idle : 0, sway: 0, goofy: this.goofy, poles: !this.bare }); }
    const k = this.how ? clamp(this.hT * 8, 0, 1) * clamp((this.hD - this.hT) * 5, 0, 1) : 0; if (k > 0) arms(s, this.how, this.hT, k, F); else if (this.torch) arms(s, 'torch', this.t, 1, F); g.crew.draw(row, s, D);
    if (this.torch) { const q = s.hand[1]; g.glows.add(V(q.x, q.y + .38, q.z), .8 + R() * .3, [3.4, 1.35, .3]); if (R() < .3) g.glows.add(V(q.x + (R() - .5) * .1, q.y + .55 + R() * .2, q.z), .35, [3, .9, .15]); }
    if (D < 130 && this.v > .5 && !this.foot) for (const e of this.board ? [0] : [-1, 1]) g.tracks.pen('c' + this.id + (e > 0 ? 'b' : ''), this.x + Math.cos(this.yaw) * e * .13, this.z + Math.sin(this.yaw) * e * .13, .05, .03, .02, .6);
  }
}
export class Mob {
  constructor(g) { this.g = g; this.t = 0; this.k = 0; this.L = []; this.loot = []; this.inst = new Inst(g.w, ballGeo(), 40, { shadow: false }); this.B = Array.from({ length: 40 }, () => ({ on: 0, p: V(), v: V(), q: new THREE.Quaternion() })); this.near = this.aim = this.arg = null; this.my = { how: '', t: 0, d: 0 }; this.q = V(); this.zero(); }
  zero() { this.mad = 0; this.on = 0; this.cool = 0; this.grab = 0; this.held = 0; this.quiet = 0; this.add = 0; this.shout = 0; this.trip = 0; this.no = 0; this.big = 0; this.long = 0; this.close = 1e3; this.count(); }
  clear() { for (const m of [...this.L]) this.free(m, 1); if (this.held) this.g.pl.hold = false; this.arg = null; this.loot.length = 0; for (const b of this.B) b.on = 0; this.near = this.aim = null; this.zero(); this.g.emit('hush'); }
  count() { const n = this.on ? this.L.filter(m => m.st === 'mob').length : 0; if (n !== this.n) { this.n = n; this.g.emit('mob', n); } }
  say(m, t, loud) { const g = this.g, pl = g.pl; g.emit('bubble', t, m ? { id: m.id, at: v => v.set(m.hit?.d ? m.hit.d.c.x : m.x, (m.hit?.d ? m.hit.d.c.y - .9 : m.y) + 2.12, m.hit?.d ? m.hit.d.c.z : m.z) } : { id: 0, me: 1, at: v => v.set(pl.pose.pel.x, pl.pose.pel.y + 1.16, pl.pose.pel.z) }); if (m && loud !== 0) g.chaos.voice(m, loud || 'h', { at: { x: m.x, y: m.y + 1.5, z: m.z }, g: .8 }); }
  // ---- borrowing someone from the crowd, and giving them back ----
  take(t, st) { const C = this.g.chaos; if (t.ref?.mob) { if (st) { t.ref.st = st; t.ref.at = 0; } return t.ref; } if (C.out.has(t.id)) return null; const m = new Member(this.g, 72000 + this.k++ % 900, t.look, { st, board: t.board ? 1 : 0, goofy: t.goofy, foot: t.kind === 'liftie' ? 1 : 0, kind: t.kind, from: { id: t.id, x: t.x, z: t.z, yaw: t.yaw, ref: t.ref }, ...C.who(t.id) }); m.start(t.x, t.z, t.yaw, Math.hypot(t.vx || 0, t.vz || 0)); C.out.set(t.id, m); if (t.ref) { t.ref.hit = m; t.ref.v = 0; for (const e of ['', -1, 1]) this.g.tracks.lift('n' + t.id + e); } this.L.push(m); return m; }
  free(m, now) { const C = this.g.chaos, f = m.from, i = this.L.indexOf(m); if (i >= 0) this.L.splice(i, 1); this.g.tracks.lift('c' + m.id); this.g.tracks.lift('c' + m.id + 'b'); if (m.hit) m.hit.ref = null; if (this.arg?.m === m) this.arg = null; if (!f) return; C.out.delete(f.id); if (f.ref) { f.ref.hit = null; if (!now) C.rejoin(f.ref, m); } }
  // people stop and stare
  stare(x, z, r, d) { const C = this.g.chaos; for (let i = 0; i < C.nT; i++) { const t = C.T[i], q = Math.hypot(t.x - x, t.z - z); if (q > r || C.out.has(t.id) || t.ref?.mob) continue; const M = C.mood.get(t.id); if (M && M.k !== 'look') continue; C.mood.set(t.id, { k: 'look', x, z, end: C.t + d }); if (t.ref?.line && !t.ref.lead && !t.ref.patrol && q < 14 && Math.hypot(t.vx, t.vz) < 7) t.ref.rest = Math.max(t.ref.rest || 0, d * .8); } }
  get free_() { const g = this.g, pl = g.pl; return g.crazy && !g.watch && !g.rp && !g.opening && !g.photo && !g.fx && !g.rides.on && !g.ball.on && !g.drive.on && !g.crash.on && !g.heat.held && !this.held && !(pl.fallT > 0); }
  // ---- what you can do right now ----
  // the friendly way out
  main() { if (!this.free_) return null; if (this.arg) return this.arg.turn ? { k: 'sorry', t: 'Say sorry', key: 'use' } : null; if (this.g.pl.speed > 3 || this.t < this.no || this.close > 9) return null; if (this.loot.length) return { k: 'sorry', t: this.loot.length > 1 ? 'Give it all back' : this.loot[0].k === 'board' ? 'Give it back' : 'Give them back' }; return this.on ? { k: 'sorry', t: 'Say sorry' } : null; }
  // and the other way
  options() {
    if (!this.free_) return []; if (this.arg) return this.arg.turn ? [{ k: 'argue', t: 'Keep arguing', key: 'argue' }] : []; const L = [], n = this.near, sp = this.g.pl.speed; if (this.canArgue()) L.push({ k: 'argue', t: 'Start an argument', key: 'argue' }); else if (this.aim && (sp < 3 || this.on)) L.push({ k: 'argue', t: 'Throw a snowball', key: 'argue' }); const w = this.what(n); if (w) L.push({ k: 'swipe', t: w === 'poles' ? 'Grab their poles' : `Steal their ${w}`, key: 'swipe' }); return L;
  }
  name(n) { const k = n.loose ? '' : n.ref?.patrol || n.from?.ref?.patrol || n.kind === 'patrol' ? 'Ski patrol' : n.kind === 'liftie' ? 'Lift operator' : n.board ? 'Snowboarder' : 'Skier'; return k || 'Fallen skier'; }
  canArgue() { const n = this.near; return n && !this.on && this.g.pl.speed < 3.5 && Math.hypot(n.vx, n.vz) < 7 && !n.ref?.mob && !n.loose; }
  what(n) { if (!n || this.loot.length >= CARRY) return null; if (n.loose) return 'skis'; const m = n.ref?.mob ? n.ref : null; if (n.kind === 'liftie' || m?.foot) return null; if (this.g.pl.speed < 3.5 && Math.hypot(n.vx, n.vz) < 7) return n.board ? 'board' : 'skis'; return n.board || m?.bare ? null : 'poles'; }
  // who's in reach, and who's in range
  scan() {
    const g = this.g, C = g.chaos, pl = g.pl, p = pl.p, sp = Math.hypot(pl.v.x, pl.v.z), f = this.q; this.near = this.aim = null; if (!g.crazy) return; if (sp > 2) f.set(pl.v.x / sp, 0, pl.v.z / sp); else { g.w.cam.getWorldDirection(f); f.y = 0; f.normalize(); } let b = null, bd = 3.2, a = null, as = 60;
    for (let i = 0; i < C.nT; i++) { const t = C.T[i]; if (t.kid || C.out.has(t.id)) continue; const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (d > 28 || Math.abs(t.y - p.y) > 9) continue; if (d < bd && Math.abs(t.y - p.y) < 2 && !(t.kind === 'patrol' && !t.ref?.line)) { bd = d; b = t; } const c = (dx * f.x + dz * f.z) / (d || 1); if (d > 3 && c > .86) { const s = d + (1 - c) * 160; if (s < as) { as = s; a = t; } } }
    if (b) this.near = { ...b }; if (a) this.aim = { ...a }; if (!b) for (const q of C.on) { if (q.st === 'fly' || q.st === 'ball' || q.robbed) continue; const k = q.k.find(e => e.on && e.kind === 'ski' && Math.hypot(e.p.x - p.x, e.p.z - p.z) < 2.6); if (k) { this.near = { loose: q, id: q.id, x: k.p.x, y: k.p.y, z: k.p.z, vx: 0, vz: 0, look: q.look }; break; } }
  }
  // somebody who's stopped nearby, to say hello to
  pal() { const p = this.g.pl.p, C = this.g.people.agents; let b = null, bd = 9; for (const a of C) { if (a.hit || a.v > .5 || a.x === undefined) continue; const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2; if (d < bd) { bd = d; b = a; } } return b && { kind: 'agent', x: b.x, z: b.z }; }
  me(how, d) { this.my.how = how; this.my.t = 0; this.my.d = d; }
  // your own arms, added on top of however you're standing
  pose(s) { const q = this.my; if (!q.how || q.t > q.d || this.g.pl.fallT > 0) return; const m = this.arg?.m, y = this.g.pl.yaw, F = m ? V(m.x - this.g.pl.p.x, 0, m.z - this.g.pl.p.z).normalize() : this.throwDir || V(Math.sin(y), 0, -Math.cos(y)); arms(s, q.how, q.t, clamp(q.t * 9, 0, 1) * clamp((q.d - q.t) * 5, 0, 1), F); }
  // ---- arguments ----
  argue() {
    if (!this.free_) return; if (this.arg) { if (this.arg.turn) this.line(); return; } if (!this.canArgue()) return this.lob(); const n = this.near, me = this.g.pl.gear === 'board', A = SAY.ARGUE, S = n.kind === 'liftie' ? A.liftie : n.ref?.patrol ? A.patrol : n.kind === 'line' ? A.line : !!n.board !== me && R() < .5 ? n.board ? A.board : A.skis : A.any; const m = this.take(n, 'argue'); if (!m) return; let k; do k = pick(S); while (k === this.last && S.length > 1); this.last = k; this.arg = { m, S: k, i: 0, t: 0, turn: 0 }; this.g.note('Started an argument'); this.line();
  }
  line() { const a = this.arg; a.turn = 0; a.t = 0; a.said = 1; this.say(null, a.S[a.i][0]); this.me(['point', 'wide', 'hips', 'point'][a.i % 4], 1.7); this.stare(a.m.x, a.m.z, 20, 5); }
  spat(dt) {
    const a = this.arg, m = a.m, g = this.g, pl = g.pl, D = Math.hypot(m.x - pl.p.x, m.z - pl.p.z), s = g.input.s; a.t += dt; if (m.hit || !this.free_ || a.i > 0 && D > 7 || D > 9) { this.arg = null; if (m.hit) { m.st = 'leave'; return; } if (a.i > 1 || a.said && D > 7) { this.say(m, pick(SAY.BYE)); m.arm('fist', 2.4); this.mad += a.i * .4; if (a.i > 1) { m.st = 'duel'; m.shots = 1; m.at = 0; return; } } m.st = 'leave'; m.at = -1.5; return; }
    if (!(Math.abs(s.go) > .2 || Math.abs(s.steer) > .3 || pl.air)) { pl.v.set(0, 0, 0); const e = wrap(Math.atan2(m.x - pl.p.x, -(m.z - pl.p.z)) - pl.yaw); if (Math.abs(e) > .5) pl.yaw += clamp(e, -2.4 * dt, 2.4 * dt); }
    if (a.said && a.t > 1.5 + a.S[a.i][0].length * .022) { a.said = 0; a.t = 0; this.say(m, a.S[a.i][1], a.i % 2 ? 'o' : 'h'); m.arm(['wide', 'hips', 'point', 'fist'][a.i % 4], 2.2); a.i++; if (a.i >= a.S.length) a.blow = 1; else a.turn = 1; return; }
    if (a.blow && a.t > 1.6) this.blow(); else if (a.turn && a.t > 10) { this.say(m, pick(SAY.QUIET)); this.arg = null; m.st = 'leave'; m.at = -2; }
  }
  // somebody's had enough
  blow() {
    const a = this.arg, m = a.m, g = this.g, pl = g.pl, k = m.kind, dx = pl.p.x - m.x, dz = pl.p.z - m.z, D = Math.hypot(dx, dz) || 1; this.arg = null; m.at = 0; if (k === 'liftie' || m.from?.ref?.patrol) { m.arm('point', 2.5); m.st = 'leave'; m.at = -3; g.heat.add(19, 'hit', k === 'liftie' ? 0 : 1); return; }
    this.mad += k === 'line' ? 7 : 3.6; this.quiet = 0; if (R() < .55 && D < 3.2) { m.arm('shove', .6); pl.fall(5, dx / D * 3.4, 1.4, dz / D * 3.4); for (const [e, d] of pl.ev) g.plEvent(e, d); pl.ev.length = 0; g.audio.sfx('th', { g: .8 }); const C = g.chaos; for (let i = 0, n = 0; i < C.nT && n < 3; i++) { const t = C.T[i]; if (Math.hypot(t.x - m.x, t.z - m.z) < 20 && !C.out.has(t.id)) { n++; const w = C.who(t.id), P = { x: t.x, y: t.y + 1.5, z: t.z }; C.wait.push([C.t + .5 + R() * .6, () => C.voice(w, 'l', { at: P, g: .7 })]); } } m.st = 'leave'; m.at = -3; } else { m.st = 'duel'; m.shots = 2; m.ready = .1; }
  }
  // say sorry, or hand everything back
  sorry() {
    const g = this.g, a = this.arg; this.me('wide', 1.6); if (a) { this.say(null, pick(SAY.SORRY)); const m = a.m; this.arg = null; this.mad = Math.max(0, this.mad - 3); m.st = 'leave'; m.at = -2.4; this.later(1.3, () => this.say(m, pick(SAY.FINE), 0)); return; }
    const gave = this.loot.length, near = this.L.filter(m => !m.hit).sort((p, q) => p.q - q.q)[0]; this.say(null, gave ? 'Here. You can have it back.' : pick(SAY.SORRY)); if (gave) { this.back(); g.audio.sfx('cl', { g: .5 }); } if (gave || R() < .55) { this.later(1.2, () => near && this.say(near, gave ? pick(SAY.PEACE) : pick(SAY.FINE), 0)); this.calm(); } else { this.no = this.t + 9; this.later(1, () => near && this.say(near, pick(SAY.TOOLATE))); }
  }
  later(s, f) { const C = this.g.chaos; C.wait.push([C.t + s, f]); }
  // ---- stealing ----
  swipe() {
    if (!this.free_ || this.arg) return; const n = this.near, w = this.what(n), g = this.g, pl = g.pl; if (!w) { if (n && this.loot.length >= CARRY) g.emit('say', 'You can’t carry any more.'); return; } const it = { k: w, look: n.look, id: this.k++ % 1000, s: 0 }; this.me('shove', .5); g.audio.sfx('cl', { g: .6, r: 1.1 }); g.input.rumble(.4, 90);
    if (n.loose) { const b = n.loose; for (const k of b.k) if (k.kind === 'ski') k.on = 0; b.robbed = 1; it.owner = b; } else {
      const m = this.take(n, 'angry'); if (!m) return; it.owner = m; m.at = 0; if (w === 'poles') { m.bare = 1; m.arm('fist', 2.5); m.wait = .5; } else { m.foot = 1; m.wait = .3; const dx = m.x - pl.p.x, dz = m.z - pl.p.z, d = Math.hypot(dx, dz) || 1; g.chaos.knock({ id: m.id, x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: 0, vz: 0, kind: 'liftie', look: m.look, board: 0, goofy: 0, ref: m }, dx / d * 1.6, 1.9, dz / d * 1.6, 0, 1); } this.later(.7, () => this.L.includes(m) && this.say(m, pick(SAY.ROBBED[w]))); if (n.ref?.patrol) g.heat.add(12, 'hit', 1); }
    this.loot.push(it); const N = this.loot.length; g.note(w === 'board' ? 'Stole a snowboard' : `Stole someone’s ${w}`); if (N === 3 || N === 5 || N === CARRY) g.emit('say', N === 3 ? 'You’re starting to look like a ski shop.' : N === 5 ? 'You could open a rental counter.' : 'That’s all you can carry.'); this.mad += 2.3; this.quiet = 0; g.heat.add(4, 'steal', 'gear'); this.stare(pl.p.x, pl.p.z, 26, 3);
  }
  // somebody who was on the ground when you took their skis gets up without them
  robbed(b, ref) { const m = this.take({ id: b.id, x: b.x, y: b.y, z: b.z, yaw: b.yaw, vx: 0, vz: 0, kind: 'liftie', look: b.look, board: 0, goofy: 0, ref: ref?.mob ? null : ref }, 'angry'); if (!m) return; m.kind = b.kind; for (const i of this.loot) if (i.owner === b) i.owner = m; if (!this.loot.some(i => i.owner === m)) { m.foot = 0; m.st = 'leave'; return; } m.at = 0; this.say(m, pick(SAY.ROBBED.skis)); }
  // everything you've taken goes back to whoever it belongs to
  back(m) { for (let i = this.loot.length - 1; i >= 0; i--) { const o = this.loot[i]; if (m && o.owner !== m) continue; if (o.owner?.mob) { o.owner.foot = o.owner.kind === 'liftie' ? 1 : 0; o.owner.bare = 0; } else if (o.owner) o.owner.robbed = 0; this.loot.splice(i, 1); } }
  // strapped to your back, fanned out like a peacock
  carry(dt) {
    const g = this.g, L = this.loot, s = g.pl.pose, crew = g.crew; if (!L.length || g.rp || g.ball.on) return; const e = s.chM.elements, T = V(e[4], e[5], e[6]), b0 = V(e[8], e[9], e[10]), o = s.pel.clone().addScaledVector(T, .30).addScaledVector(b0, .19), X = V(e[0], e[1], e[2]), Y = T.multiplyScalar(.5).addScaledVector(UP, s.pel.y > g.pl.p.y - 1 && g.pl.fallT > 0 ? 0 : .5).normalize(), B = V().crossVectors(X, Y).normalize(); crew.layer = view.shade(o.x, o.y, o.z, 2); crew.fine = g.w.cam.position.distanceTo(o) < 14;
    L.forEach((it, i) => { it.s = Math.min(1, it.s + dt * 3.4); const row = g.people.row(73000 + it.id, () => it.look, 1), a = (i - (L.length - 1) / 2) * Math.min(.36, 1.9 / L.length), D = Y.clone().multiplyScalar(Math.cos(a)).addScaledVector(X, Math.sin(a)), h = o.clone().addScaledVector(B, i * .022).addScaledVector(D, .10 + (1 - it.s) * -.9), M = (d, u) => new THREE.Matrix4().makeBasis(V().crossVectors(d, u), u, d.clone().negate()); if (it.k === 'poles') for (const k of [-1, 1]) { const S = V().crossVectors(D, B); crew.put(crew.pole, h.clone().addScaledVector(D, .56).addScaledVector(S, k * .045), new THREE.Matrix4().makeBasis(S, D, V().crossVectors(S, D)), 0, 0, row); } else if (it.k === 'board') crew.put(crew.boards, h, M(D, B), 0, 0, row); else for (const k of [-1, 1]) crew.put(crew.skis, h.clone().addScaledVector(B, k * .028), M(D, B.clone().multiplyScalar(k)), 0, 0, row); });
  }
  // ---- snowballs ----
  toss(x, y, z, tx, ty, tz, who, sp) { const b = this.B.find(q => !q.on); if (!b) return; const dx = tx - x, dz = tz - z, T = clamp(Math.hypot(dx, dz) / sp, .12, 2.2); b.on = 1; b.t = 0; b.who = who; b.s = 1 + R() * .5; b.p.set(x, y, z); b.v.set(dx / T, (ty - y) / T + G * T / 2, dz / T); b.big = 0; b.perch = null; this.g.audio.sfx('sn', { at: b.p, g: .25, r: 1.7 }); return b; }
  lob() {
    if (this.t < (this.next || 0)) return; this.next = this.t + .42; const g = this.g, pl = g.pl, a = this.aim, H = pl.pose.pel, y = pl.speed > 2 ? Math.atan2(pl.v.x, -pl.v.z) : (g.w.cam.getWorldDirection(this.q), Math.atan2(this.q.x, -this.q.z)); let x = pl.p.x + Math.sin(y) * 17, z = pl.p.z - Math.cos(y) * 17, h = g.m.height(x, z) + .3; if (a) { const T = Math.hypot(a.x - pl.p.x, a.z - pl.p.z) / 16; x = a.x + a.vx * T; z = a.z + a.vz * T; h = g.m.height(x, z) + 1.25; } const d = this.throwDir = V(x - pl.p.x, 0, z - pl.p.z).normalize(); this.my.how = 'throw'; this.my.t = .24; this.my.d = .8; this.toss(H.x + d.x * .3, H.y + .68, H.z + d.z * .3, x, h, z, 0, 16);
  }
  pelt(m, wild) { const pl = this.g.pl, c = pl.fallT > 0 && !pl.upT ? pl.doll.c : pl.pose.pel, T = Math.hypot(c.x - m.x, c.z - m.z) / 15, e = wild * (.25 + T * .75); m.arm('throw', .75); m.lob = { x: c.x, z: c.z, e, T }; }
  let_(m) { const pl = this.g.pl, c = pl.fallT > 0 && !pl.upT ? pl.doll.c : pl.pose.pel, { e, T } = m.lob; m.lob = null; const F = V(Math.sin(m.yaw), 0, -Math.cos(m.yaw)); this.toss(m.x + F.x * .3, m.y + 1.6, m.z + F.z * .3, c.x + pl.v.x * T + (R() - .5) * e * 3, c.y + .3 + (R() - .4) * e, c.z + pl.v.z * T + (R() - .5) * e * 3, m.id, 15); }
  balls(dt, pl) {
    const g = this.g, C = g.chaos; this.inst.begin(); for (const b of this.B) { if (!b.on) continue; if (dt > 0) { b.t += dt; const n = Math.max(1, Math.ceil(dt / .02)); for (let k = 0; k < n && b.on; k++) { const e = dt / n; b.v.y -= G * e; b.p.addScaledVector(b.v, e); const p = b.p; if (b.who) { const c = g.ball.on ? g.ball.p : pl.fallT > 0 && !pl.upT ? pl.doll.c : pl.pose.pel, r = g.ball.on ? g.ball.r + .1 : g.drive.on ? 1 : .46; if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 < r * r && p.y > c.y - .9 * (r > .5 ? 2 : 1) && p.y < c.y + (r > .5 ? r + .6 : .98)) { this.splat(b, 1); break; } } else for (let i = 0; i < C.nT; i++) { const t = C.T[i]; if (t.kid || C.out.has(t.id) || (t.x - p.x) ** 2 + (t.z - p.z) ** 2 > (b.big ? .45 : .2) || p.y < t.y || p.y > t.y + 1.95) continue; this.splat(b); this.struck(t, b); break; } if (b.on && p.y < g.m.height(p.x, p.z)) this.splat(b); } if (b.t > 4) b.on = 0; } if (b.on && !g.rp) this.inst.add(b.p, b.q, b.s); } this.inst.end();
  }
  splat(b, me) { const g = this.g, pl = g.pl; b.on = 0; g.chaos.puff({ x: b.p.x, y: b.p.y + .3, z: b.p.z }, { x: b.v.x * .3, y: 0, z: b.v.z * .3 }, me ? 12 : 8); g.audio.sfx('sn', { at: b.p, g: me ? .8 : .5, r: 1.3 }); if (me) g.drive.on?.hurt?.(); if (me && !g.ball.on) { g.audio.sfx('th', { g: .3, r: 1.6 }); g.cams.kick(.09); g.input.rumble(.3, 70); if (!pl.air && !pl.fallT) pl.v.multiplyScalar(.97); g.emit('splat', g.cams.eff === 'goggles'); } }
  // you hit someone with a snowball
  struck(t, b) {
    if (b.perch) return b.perch.struck(t, b);
    const g = this.g, C = g.chaos, r = R(), l = Math.hypot(b.v.x, b.v.z) || 1, w = C.who(t.id); C.voice(w, r < .5 ? 'o' : 'h', { at: { x: t.x, y: t.y + 1.5, z: t.z }, g: .9 }); this.mad += this.on ? .2 : .9; this.quiet = 0; this.stare(t.x, t.z, 14, 2.5); if (t.kind === 'patrol' || t.ref?.patrol) { g.heat.add(5, 'hit', 1); return; } if (r < (this.on ? .3 : .2)) { C.knock(t, b.v.x / l * 2.4, 1.6, b.v.z / l * 2.4, 0, 0, 1); return; } if (t.ref?.mob) { t.ref.v *= .5; return; }
    if (t.kind === 'liftie' || this.L.length > MOST + 2) return; const m = this.take(t, 'duel'); if (!m) return; m.at = 0; m.ready = .7; m.shots = r < .75 ? 1 + (R() * 3 | 0) : 0; this.say(m, pick(m.shots ? SAY.HITBACK : SAY.OUCH), 0); m.arm('wide', .8);
  }
  // ---- the mob ----
  knock(t, hit, chain) { if (!hit && !chain || t.kid || !this.g.crazy) return; this.mad = Math.min(16, this.mad + (this.on ? .25 : chain ? .25 : .55)); this.quiet = 0; }
  riot() {
    const g = this.g, p = g.pl.p, C = g.chaos; this.on = 1; this.cool = this.grab = 0; this.big = 0; this.long = 0; this.mad = Math.max(this.mad, FED + 1); let first = this.L.find(m => !m.hit && m.st !== 'leave') || this.L.find(m => !m.hit); for (const m of this.L) if (['duel', 'angry', 'leave'].includes(m.st) && m.kind !== 'liftie' && !m.from?.ref?.patrol) { m.st = 'mob'; m.wait = .4 + R(); } this.join(5); first ||= this.L[0]; if (first) { this.say(first, pick(SAY.RIOT), 's'); first.arm('point', 2.2); } else g.emit('talk', pick(SAY.RIOT)); for (let i = 0; i < 4; i++) this.later(.3 + i * .3 + R() * .3, () => { const m = pick(this.L.length ? this.L : [null]); if (m) C.voice(m, R() < .5 ? 's' : 'h', { at: { x: m.x, y: m.y + 1.5, z: m.z }, g: .9, far: 40 }); }); g.input.rumble(.6, 300); this.add = 1.2;
  }
  get want() { return clamp(Math.round(5 + (this.mad - FED - 1) * .8), 5, MOST); }
  // first whoever's standing around, then more from out of sight
  join(n) {
    const g = this.g, C = g.chaos, p = g.pl.p, L = []; for (let i = 0; i < C.nT; i++) { const t = C.T[i]; if (t.kid || C.out.has(t.id) || t.ref?.mob || t.ref?.patrol || t.ref?.coach || t.ref?.lead || t.kind === 'patrol' || t.kind === 'liftie') continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < 55) L.push([d, { ...t }]); } L.sort((a, b) => a[0] - b[0]); let k = 0; for (const [, t] of L) { if (k >= n) break; const m = this.take(t, 'mob'); if (!m) continue; k++; m.wait = .5 + R() * 1.4; m.arm(R() < .5 ? 'fist' : 'up', m.wait + .6); m.torch = U.uNight.value > .3 && R() < .5 ? 1 : 0; } return k;
  }
  more() { const g = this.g, p = g.pl.p, i = 60000 + (R() * 9000 | 0), m = new Member(g, 72000 + this.k++ % 900, outfit(i), { st: 'mob', board: R() < .3 ? 1 : 0, ...g.chaos.who(i) }), [x, z] = g.heat.spot(R() * TAU); m.start(x, z, Math.atan2(p.x - x, -(p.z - z)), 8); m.torch = U.uNight.value > .3 && R() < .5 ? 1 : 0; this.L.push(m); }
  // it's over, one way or the other
  calm(how) { this.on = 0; this.mad = 0; this.grab = this.cool = 0; this.held = 0; for (const m of this.L) { if (m.st === 'cheer') continue; m.st = 'leave'; m.at = -1 - R() * 2; m.torch = 0; m.lob = null; } if (how === 'lost' || how === 'lift') this.g.emit('say', this.loot.length ? `You got away with ${this.haul()}.` : how === 'lift' ? 'They can’t follow you up here.' : 'You lost the mob.'); this.count(); }
  haul() { const n = k => this.loot.filter(i => i.k === k).length, s = n('skis'), b = n('board'), p = n('poles'), L = []; if (s) L.push(s > 1 ? `${s} pairs of skis` : 'a pair of skis'); if (b) L.push(b > 1 ? `${b} snowboards` : 'a snowboard'); if (p) L.push(p > 1 ? `${p} sets of poles` : 'a set of poles'); return L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0]; }
  // one person, one frame
  live(m, dt, pl, i, n) {
    const g = this.g, p = pl.p, dx = p.x - m.x, dz = p.z - m.z, D = m.q = Math.hypot(dx, dz), sp = pl.speed, down = pl.fallT > 0 && !pl.upT && !g.ball.on, lead = () => { const l = Math.min(.9, D / 22) + (sp > 6 ? .3 : 0); return [p.x + pl.v.x * l, p.z + pl.v.z * l]; }; m.at += dt; m.hT += dt; m.ready -= dt; if (m.lob && m.hT > .36) this.let_(m); if (m.hit) { m.lob = null; m.step(dt, 0, 0, 0); return; } if (m.wait > 0) { m.wait -= dt; m.face(dt); return; } if (this.held && m.st === 'mob') return this.ring(m, dt, pl, i, n);
    if (m.st === 'argue') { m.t += dt; m.face(dt); if (this.arg?.m !== m) { m.st = 'leave'; m.at = 0; } }
    else if (m.st === 'duel') { m.t += dt; m.face(dt); if (m.ready < 0 && !m.lob) { if (m.shots > 0 && D < 34) { m.shots--; m.ready = 1.1 + R() * .5; this.pelt(m, .5); } else { m.st = 'leave'; m.at = -1; } } }
    else if (m.st === 'angry') { // it's personal
      if (this.on) { m.st = 'mob'; return; } if (!this.loot.some(o => o.owner === m)) { m.st = 'leave'; m.at = -1; return; } this.close = Math.min(this.close, D); const [x, z] = lead(); m.go(dt, x, z, Math.min(20, Math.max(10, sp * .6 + 6)), 1); if (m.ready < 0 && D > 4) { m.ready = 5 + R() * 4; if (D < 40) this.say(m, pick(SAY.CALLS)); m.arm('fist', 2); } if (D < 1.9 && sp < 5 && !g.drive.on && !g.rides.on && !g.crash.on && !g.ball.on) { this.back(m); m.arm('hips', 2.5); g.audio.sfx('cl', { g: .6 }); g.input.rumble(.3, 90); this.say(m, pick(SAY.GOTBACK)); m.st = 'leave'; m.at = -2.5; } else if (D > 85 || m.at > 45 || g.rides.on && m.at > 6) { if (D < 120) this.say(m, pick(SAY.GIVEUP)); m.arm('fist', 3); m.st = 'leave'; m.at = -3; } }
    else if (m.st === 'cheer') { m.t += dt; m.face(dt); if (m.at > 4) { m.st = 'leave'; m.at = 0; } }
    else if (m.st === 'mob') {
      const wait = g.crash.on || g.heat.held, worn = clamp((this.long - 24) * .34, 0, 9), base = 12 + Math.min(4, this.mad * .25) - worn * .5, top = Math.max(5, Math.min(27, D > 24 ? Math.max(base, sp + 5) : Math.max(base, sp * m.pace + 6.5)) - worn); if (D < 120) { this.near_ = Math.min(this.near_, D); this.close = Math.min(this.close, D); } let x, z; if (wait || down) { const a = i / n * TAU, r = wait ? 3.6 : 1.7; x = p.x + Math.sin(a) * r; z = p.z - Math.cos(a) * r; } else { [x, z] = lead(); const o = m.side * Math.min(4.5, D * .3); x += -dz / (D || 1) * o; z += dx / (D || 1) * o; } if ((wait || down) && Math.hypot(x - m.x, z - m.z) < 1) { m.t += dt; m.face(dt); if (wait && !m.how) m.arm('up', 2); } else m.go(dt, x, z, top, .5);
      if (D > 150 && !view.sees(m.x, m.y + 1, m.z, 3)) { m.st = 'leave'; m.at = 50; return; } if (m.ready < 0 && !m.lob) { m.ready = 2.2 + R() * 3.6; if (D > 3 && D < 27 && !wait) this.pelt(m, .8); else if (D < 45 && R() < .5) m.arm(R() < .5 ? 'fist' : 'point', 1.6); }
      // a flying tackle
      if (D < 1.9 && sp > 3.2 && !pl.air && !down && !wait && !g.ball.on && !g.drive.on && !g.rides.on && !pl.fallT && this.t > this.trip && R() < dt * (sp > 7 ? 1.2 : .7)) { this.trip = this.t + 5; pl.fall(6, dx / (D || 1) * 3, 1.8, dz / (D || 1) * 3); g.audio.sfx('om', { g: .9 }); g.cams.kick(.5); g.chaos.knock({ id: m.id, x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: pl.v.x * .7, vz: pl.v.z * .7, kind: m.foot ? 'liftie' : 'agent', look: m.look, board: m.board, goofy: m.goofy, ref: m }, dx * .8, 1.8, dz * .8, 0, 1); }
    } else this.leave(m, dt, D);
  }
  // back to what they were doing
  leave(m, dt, D) {
    m.t += dt; if (m.at < 0) { m.face(dt); return; } const g = this.g, f = m.from, see = view.sees(m.x, m.y + 1, m.z, 2); if (!f || m.foot && m.kind !== 'liftie') { if (!see || D > 160 || m.at > 90) return this.free(m); const a = g.crash.fall(m.x, m.z) + m.side * .5; m.foot ? m.face(dt) : m.step(dt, m.x + Math.sin(a) * 30, m.z - Math.cos(a) * 30, 9); if (m.foot && !m.how && m.at < 1) m.arm('hips', 60); return; }
    if (f.ref) return this.free(m); const d = Math.hypot(f.x - m.x, f.z - m.z); if (!see || m.at > 40) return this.free(m); if (d > 14) { const a = g.crash.fall(m.x, m.z); m.step(dt, m.x + Math.sin(a) * 30, m.z - Math.cos(a) * 30, 9); return; } if (d > .5) { m.foot || d < 6 ? m.run(dt, f.x, f.z, 1.5, .3) : m.step(dt, f.x, f.z, 4, .4); return; } const e = wrap(f.yaw - m.yaw); m.yaw += clamp(e, -3 * dt, 3 * dt); m.v = 0; if (Math.abs(e) < .06) this.free(m);
  }
  // they've got you: everyone gathers round, leaving a gap on the downhill side
  ring(m, dt, pl, i, n) { const g = this.g, a = this.dn + Math.PI + ((i + .5) / n - .5) * 4.5, r = 2 + (n > 7 && i & 1 ? .8 : 0), x = pl.p.x + Math.sin(a) * r, z = pl.p.z - Math.cos(a) * r, d = Math.hypot(x - m.x, z - m.z); if (d > .7) m.go(dt, x, z, 12, .3); else { m.t += dt; m.face(dt); } if (m.q < 6 && m.ready < 0 && !m.lob && this.held < 3.1) { m.ready = .7 + R() * .6; this.pelt(m, .25); } }
  pile() { const g = this.g, pl = g.pl; this.held = .01; this.rung = 0; this.dn = g.crash.fall(pl.p.x, pl.p.z); if (pl.fallT <= 0) { pl.fall(3); for (const [e, d] of pl.ev) g.plEvent(e, d); pl.ev.length = 0; } pl.hold = true; for (const m of this.L) if (m.st === 'mob') m.ready = Math.min(m.ready, .5 + R()); const m = this.L.filter(m => !m.hit).sort((a, b) => a.q - b.q)[0]; if (m) this.say(m, pick(SAY.RING)); }
  got(dt, pl) {
    const g = this.g; this.held += dt; pl.hold = true; if (this.held > 1.5 && !this.rung) { this.rung = 1; const L = this.L.filter(m => !m.hit && m.st === 'mob').sort((a, b) => a.q - b.q); if (this.loot.length) { this.lootN = this.loot.length; this.back(); g.audio.sfx('cl', { g: .8 }); if (L[1]) this.say(L[1], pick(SAY.GOTBACK)); } else { this.lootN = 0; if (L[1]) this.say(L[1], pick(SAY.RING)); } } if (this.held < 3.7 || this.held < 6.5 && this.L.filter(m => !m.hit && m.st === 'mob' && m.q < 5).length < Math.min(5, this.n)) return;
    // and down you go
    const f = this.dn, m = this.L.filter(m => !m.hit).sort((a, b) => a.q - b.q)[0]; this.held = 0; pl.hold = false; g.ball.start(); if (g.ball.on) { const b = g.ball; b.r = .95; b.v.x = Math.sin(f) * 7; b.v.z = -Math.cos(f) * 7; b.vy = 2; } if (m) this.say(m, pick(SAY.ROLL), 'l'); for (const q of this.L) if (q.st === 'mob') { q.st = 'cheer'; q.at = -R(); q.lob = null; q.arm('up', 4.5); this.later(R() * 1.4, () => g.chaos.voice(q, R() < .7 ? 'l' : 'h', { at: { x: q.x, y: q.y + 1.5, z: q.z }, g: .8 })); } g.note('Got rolled down the hill by an angry mob'); if (this.lootN) this.later(3, () => g.emit('say', 'They took their gear back.')); this.calm();
  }
  update(dt, cam) {
    const g = this.g, pl = g.pl; this.t += dt; if (dt > 0) {
      this.my.t += dt; this.quiet += dt; if (!g.crazy) { if (this.L.length || this.loot.length || this.mad) this.clear(); } else {
        if (this.held && (!pl.fallT || g.crash.on || g.fx || g.heat.held)) { this.held = 0; if (!g.crash.on) pl.hold = false; } if (this.quiet > 8 && !this.on) this.mad = Math.max(0, this.mad - dt * .1); if (!this.on && this.mad >= FED && !this.arg && !g.watch && !g.rides.on && !g.crash.on && !g.fx && !g.heat.held && !g.ball.on) this.riot(); if (this.arg) this.spat(dt); this.near_ = this.close = 1e3; const N = this.L.filter(m => m.st === 'mob'); let i = 0; for (const m of [...this.L]) this.live(m, dt, pl, m.st === 'mob' ? i++ : 0, N.length || 1);
        for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) { const m = N[a], o = N[b]; if (m.hit || o.hit) continue; const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz); if (d < .95 && d > .001) { const k = (.95 - d) / d * .5 * Math.min(1, dt * 9); m.x -= dx * k; m.z -= dz * k; o.x += dx * k; o.z += dz * k; } }
        if (this.held) this.got(dt, pl); else if (this.on) {
          this.long += dt; const n = this.L.filter(m => m.st === 'mob').length; this.big = Math.max(this.big, n); if ((this.add -= dt) < 0 && n < this.want && this.cool < 1.5 && this.long < 28) { this.add = .9 + R(); if (!this.join(1)) this.more(); } if ((this.shout -= dt) < 0) { this.shout = 2.4 + R() * 3; const m = pick(this.L.filter(m => m.st === 'mob' && !m.hit && m.q < 45)); if (m) this.say(m, pick(this.long > 29 ? SAY.WORN : SAY.CHASE)); }
          const down = pl.fallT > 0 && !pl.upT, stuck = pl.speed < 3.2 || down || pl.speed < 5 && this.near_ < 1.7; if (!g.crash.on && !g.rides.on && !g.ball.on && !g.fx && !pl.upT && this.near_ < 2.6 && stuck) this.grab += dt * (g.drive.on?.shaken?.(dt) || 1) * [0, .45, .85, 1.3][Math.min(3, this.L.filter(m => m.st === 'mob' && !m.hit && m.q < 3.6).length)]; else this.grab = Math.max(0, this.grab - dt * .7); if (this.grab > 1.3) { this.grab = 0; if (g.drive.on?.fall) g.drive.on.fall(); else if (g.drive.on) { g.drive.on.v.set(0, 0, 0); g.drive.hop(); } else this.pile(); }
          this.cool = g.rides.riding ? this.cool + dt * 1.2 : this.near_ > 55 ? this.cool + dt : g.crash.on ? this.cool : 0; if (g.heat.held || g.crash.gone) this.calm(); else if (this.cool > 6) { g.note(`Got away from an angry mob of ${this.big}`); this.calm(g.rides.riding ? 'lift' : 'lost'); }
        } } this.count();
    }
    for (const m of this.L) { m.see(); m.draw(cam.position); } this.balls(dt, pl); this.scan(); this.carry(dt);
  }
}
