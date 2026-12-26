// Races: strangers who fancy their chances, and a see-through copy of your best run.
import * as THREE from 'three';
import { clamp, sstep } from './mountain.js';
import { Line } from './nav.js';
import { Chaser } from './chaser.js';
import { newPose, poseSki, poseBoard, wave } from './crew.js';
import { Geo, Inst } from './kit.js';
import { R as HERE } from './resort.js';
import { outfit } from './people.js';
import * as SAY from './lines.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = Math.random, pick = a => a[R() * a.length | 0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// every named run has a timing line a little way below its start and another near its end
const START = 60, END = 22, HZ = 3, KEY = 'skisim-ghosts-' + HERE.id, KEEP = 45;
const NAMES = ['Riley', 'Quinn', 'Sasha', 'Robin', 'Kai', 'Jules', 'Marley', 'Frankie', 'Casey', 'Lou', 'Remy', 'Scout', 'Ari', 'Blake', 'Dana', 'Toni'];
export const clock = t => { const s = Math.round(t * 10) / 10, m = Math.floor(s / 60), q = s - m * 60; return m ? `${m}:${q < 9.95 ? '0' : ''}${q.toFixed(1)}` : `${q.toFixed(1)} seconds`; };
const by = d => d < .35 ? 'by a whisker' : d < 1.05 ? 'by one second' : d < 9.5 ? `by ${d.toFixed(1)} seconds` : `by ${Math.round(d)} seconds`;
export const feet = m => { const f = m * 3.28084; return f < 95 ? Math.max(5, Math.round(f / 5) * 5) : Math.round(f / 50) * 50; };
// part of a run, as a line of its own
export const cut = (l, a, b) => { const P = [l.at(a)]; for (let i = 0; i < l.p.length; i++) if (l.s[i] > a + 2 && l.s[i] < b - 2) P.push(l.p[i]); P.push(l.at(b)); return new Line(P); };
const W = 4.6, H = 4.3, arch = () => { const g = new Geo(), sq = .46; for (const s of [-1, 1]) { g.rod([s * W, -2.5, 0], [s * W, H + .5, 0], .27, .25, '#c23a28', 14, 14); g.rod([s * W, .9, 0], [s * W, 1.5, 0], .285, .283, '#f4efe2', 14, 14); g.rod([s * W, 2.7, 0], [s * W, 3.3, 0], .275, .272, '#f4efe2', 14, 14); g.rod([s * W, H + .5, 0], [s * W, H + .62, 0], .25, .06, '#c23a28', 14, 14, true); }
  g.rod([-W, H + .28, 0], [W, H + .28, 0], .24, .24, '#c23a28', 14, 14); const n = Math.round(W * 2 / sq), c = (W * 2 - .5) / n; for (const f of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const x0 = -W + .25 + i * c, x1 = x0 + c, y1 = H + .02 - j * sq, y0 = y1 - sq, z = f * .02, a = f > 0 ? [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] : [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]]; g.quad(...a, (i + j) & 1 ? '#f6f2e6' : '#17191d', 14); }
  for (const s of [-1, 1]) { g.rod([s * (W + 1.7), -.6, 0], [s * (W + 1.7), 3.1, 0], .022, .014, '#d8d4c8', 2, 6); for (const f of [1, -1]) { const a = [s * (W + 1.7), 1.3, 0], b = [s * (W + 2.35), 1.5, .06], c = [s * (W + 2.2), 2.9, .06], d = [s * (W + 1.7), 3.1, 0]; f * s > 0 ? g.quad(a, b, c, d, '#e0a52a', 14) : g.quad(b, a, d, c, '#e0a52a', 14); } } return g; };
export class Race {
  constructor(g) {
    this.g = g; this.I = new Inst(g.w, arch(), 2); this.t = 0; this.rec = []; this.cand = []; this.acc = 0; this.R = null; this.st = ''; this.idle = 0; this.next = 50 + R() * 50; this.no = 0; this.tm = 0; this.k = 0; this.card = null; this.pose = newPose(); this.gid = 70200; this.look_ = 0; try { this.best = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { this.best = {}; }
    const a = this.foe = new Chaser(g, 70100, null); a.racer = 1; a.nudge = 0; this.W = (g.people.ways || []).filter(w => !w.bowl && w.L > START + END + 240).map(w => ({ n: w.a || 'this run', L: w.L, v: w.v, line: new Line(w.pts), key: w.a + '@' + Math.round(w.pts[0][0] / 10) + ',' + Math.round(w.pts[0][1] / 10) }));
  }
  save() { const L = Object.entries(this.best).sort((a, b) => b[1].k - a[1].k); while (L.length > KEEP) delete this.best[L.pop()[0]]; try { localStorage.setItem(KEY, JSON.stringify(this.best)); } catch { } }
  // what the red button on the board says, and what the note in the corner shows
  get on() { return this.R && this.st !== 'done' ? { quit: 'Quit the race', stop: () => { this.end(); this.g.emit('say', 'No race, then.'); } } : null; }
  get errand() {
    if (this.card) return this.card; const Q = this.R; if (!Q) return null; if (Q.self) return Q.wait ? { t: Q.n, l: `Your best time is ${clock(Q.best.t)}. The clock starts when you go through the first arch.` } : { t: Q.n, l: this.gap(Q), d: [Q.me.d / Q.len, Q.foe.d / Q.len], c: clock(Q.t) };
    if (this.st === 'set') return { t: `Racing ${Q.n1}`, l: 'First one through the arch at the bottom wins.' }; return { t: `Racing ${Q.n1}`, l: Q.foe.t ? `${Q.n1}’s at the bottom already.` : this.gap(Q), d: [Q.me.d / Q.len, Q.foe.d / Q.len], c: clock(Math.max(0, Q.t)) };
  }
  gap(Q) { const d = Q.me.d - Q.foe.d, n = Q.self ? 'Your ghost' : Q.n1; return Math.abs(d) < 2.2 ? 'Neck and neck!' : d > 0 ? `You’re ${feet(d)} feet ahead.` : `${n}’s ${feet(-d)} feet ahead.`; }
  near(x, z, off) { let b = null, bo = off; for (const w of this.W) { const p = w.line.p; let q = 0; for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i][0] - x) + Math.abs(p[i][1] - z) < 700) { q = 1; break; } if (!q) continue; const [d, o] = w.line.nearest(x, z, 0, 1e9); if (o < bo) { bo = o; b = { w, d, o }; } } return b; }
  // ---- timing every run you ski ----
  track(dt) {
    const g = this.g, pl = g.pl, p = pl.p; if (g.rides.on || g.drive.on || g.ball.on || g.watch || g.opening || g.crash.on || g.jobs?.on || this.lx !== undefined && Math.hypot(p.x - this.lx, p.z - this.lz) > 25) { this.cand.length = this.rec.length = 0; this.lx = p.x; this.lz = p.z; return; } this.lx = p.x; this.lz = p.z;
    if ((this.acc += dt) >= 1 / HZ) { this.acc %= 1 / HZ; if (this.cand.length) { this.rec.push([this.t, p.x, p.z, pl.air ? p.y - g.m.height(p.x, p.z) : 0, pl.yaw + (pl.sw ? Math.PI : 0)]); if (this.rec.length > 1900) this.cand.length = this.rec.length = 0; } else if (this.rec.length) this.rec.length = 0; }
    if ((this.lk = (this.lk || 0) - dt) < 0 && pl.speed > 1) { this.lk = .3; for (const w of this.W) { const q = w.line.p[0]; if (Math.abs(q[0] - p.x) > 110 || Math.abs(q[1] - p.z) > 110 || this.cand.some(c => c.w === w)) continue; const [d, o] = w.line.nearest(p.x, p.z, 0, 80); if (o < 32 && d < START) this.cand.push({ w, d, t0: 0, far: 0 }); } }
    for (let i = this.cand.length - 1; i >= 0; i--) { const c = this.cand[i], [d, o] = c.w.line.nearest(p.x, p.z, c.d, 70), was = c.d; c.d = Math.max(c.d, d); if (o > 55 || (c.idle = pl.speed < .5 ? (c.idle || 0) + dt : 0) > 40) { this.cand.splice(i, 1); continue; } if (!c.t0 && d >= START) c.t0 = this.t; if (c.t0 && d >= c.w.L - END && was > START) { this.cand.splice(i, 1); this.done(c); } }
  }
  done(c, T) {
    const g = this.g, t = T ?? this.t - c.t0, o = this.best[c.w.key], S = this.rec.filter(s => s[0] >= c.t0); if (S.length < 9 || t < 12) return; const mine = this.R?.self && this.R.w === c.w; if (o && o.t <= t) return; const q = [], I = Math.round; let X = 0, Z = 0; for (const [, x, z, h, y] of S) { const a = I(x * 10), b = I(z * 10); q.push(a - X, b - Z, I(clamp(h, 0, 30) * 10), I(wrap(y) * 10)); X = a; Z = b; }
    this.best[c.w.key] = { n: c.w.n, t: I(t * 10) / 10, o: I((S[0][0] - c.t0) * 100) / 100, b: g.set.gear === 'board' ? 1 : 0, k: Date.now(), p: q }; this.save(); if (mine || this.R || g.jobs?.on) return; g.emit('say', o ? `That’s your best time yet on ${c.w.n}: ${clock(t)}, or ${by(o.t - t).slice(3)} quicker.` : `You skied ${c.w.n} in ${clock(t)}. Now you’ve got a time to beat.`);
  }
  // ---- your best run, skiing beside you ----
  ghost(q) { const P = q.p, n = P.length / 4, x = [], z = [], h = [], y = []; let X = 0, Z = 0; for (let i = 0; i < n; i++) { X += P[i * 4]; Z += P[i * 4 + 1]; x.push(X / 10); z.push(Z / 10); h.push(P[i * 4 + 2] / 10); y.push(P[i * 4 + 3] / 10); } return { x, z, h, y, n, o: q.o, b: q.b, look: { ...this.g.set.look, ghost: 1 } }; }
  at(G, t, o) { const u = clamp((t - G.o) * HZ, 0, G.n - 1), i = Math.min(G.n - 2, u | 0), f = u - i, a = Math.max(0, i - 1), b = Math.min(G.n - 1, i + 2), cr = A => { const p = A[a], q = A[i], r = A[i + 1], s = A[b]; return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))); }; o.x = cr(G.x); o.z = cr(G.z); o.h = G.h[i] + (G.h[i + 1] - G.h[i]) * f; o.yaw = G.y[i] + wrap(G.y[i + 1] - G.y[i]) * f; return o; }
  self() {
    const g = this.g, p = g.pl.p, L = this.W.filter(w => this.best[w.key]).sort((a, b) => Math.hypot(a.line.p[0][0] - p.x, a.line.p[0][1] - p.z) - Math.hypot(b.line.p[0][0] - p.x, b.line.p[0][1] - p.z)); if (!L.length) { g.emit('say', 'Ski any run from top to bottom first. Then you’ll have a time to beat.'); return; } this.solo(L[0]);
  }
  solo(w) {
    this.g.jobs?.stop(1); const g = this.g, best = this.best[w.key], a = START - 30, line = cut(w.line, a, w.L - END), q = line.at(1), d = line.dir(1); this.end(); g.go(...this.spot(q[0], q[1]), Math.atan2(d[0], -d[1]), null, () => { this.R = { self: 1, w, n: w.n, line, len: line.len, s0: START - a, t: 0, wait: 1, me: { d: 0, t: 0 }, foe: { d: START - a, t: 0 }, best, G: this.ghost(best), id: ++this.gid }; this.st = 'go'; this.flags(); });
  }
  spot(x, z) { const q = this.g.free({ x, z }); return [q.x, q.z]; }
  flags() { const g = this.g; g.stopGuide(); g.guide = { line: this.R.line, d: 0, n: 'Finish', fixed: 1 }; }
  // ---- strangers ----
  // somewhere to go: the run you're on if there's enough of it left, or the top of one close by. f: how much worse one run is than another
  hill(min, f = () => 0) { const g = this.g, p = g.pl.p, N = !g.rides.on && !g.drive.on && !g.ball.on && !g.crash.on && this.near(p.x, p.z, 26); if (N && N.w.L - N.d > min && f(N.w) < 600) return { ...N, here: 1 }; const L = this.W.filter(w => w.L > min + 40 && w.L < 3600).map(w => ({ w, s: Math.hypot(w.line.p[0][0] - p.x, w.line.p[0][1] - p.z) * (.7 + R() * .6) + f(w) + (w.n === 'this run' ? 900 : 0) })).sort((a, b) => a.s - b.s), w = (L[0] || { w: this.W.reduce((a, b) => b.L > a.L ? b : a) }).w; return { w, d: Math.min(24, w.L - min - 5 > 0 ? 24 : 4) }; }
  steep(w) { return w.st ??= (() => { let b = 0; const m = this.g.m, l = w.line; for (let d = 20; d < l.len - 40; d += 40) b = Math.max(b, (m.coarse(...l.at(d)) - m.coarse(...l.at(d + 40))) / 40); return b; })(); }
  // from the board
  dare() {
    const g = this.g, p = g.pl.p; g.jobs?.stop(1); this.end(); this.meet(); const N = this.hill(470, w => w.v > 1 && g.real > 1 ? 500 : 0), beside = (q, f) => this.foe.start(...this.spot(q[0] - f[1] * 2.5 - f[0] * .3, q[1] + f[0] * 2.5 - f[1] * .3), Math.atan2(f[0], -f[1])); if (N.here) { beside([p.x, p.z], N.w.line.dir(N.d + 4)); this.line(N.w, N.d); return; }
    const q = N.w.line.at(N.d), f = N.w.line.dir(N.d); g.go(...this.spot(q[0], q[1]), Math.atan2(f[0], -f[1]), null, () => { beside(q, f); this.line(N.w, N.d, 1.4); });
  }
  meet() { const a = this.foe; a.id = 70100 + this.k++ % 90; a.look = outfit(a.id * 7 + 3); this.n1 = NAMES[(a.id * 7 + 5) % NAMES.length]; a.brace = 0; a.arm = null; Object.assign(a, this.g.chaos.who(a.id)); this.skill = .93 + R() * .17; }
  // side by side, ready to go
  line(w, d0, more = 0) { const g = this.g, l = Math.min(w.L - 14, d0 + 1150), line = cut(w.line, d0, l), pl = g.pl; this.R = { w, n: w.n, n1: this.n1, line, len: line.len, more: w.L - l, t: -3.4 - more, me: { d: 0, t: 0 }, foe: { d: 0, t: 0 }, ph: R() * 6, p0: [pl.p.x, pl.p.z], said: 0 }; this.st = 'set'; this.cn = 4; this.card = null; this.flags(); this.say(pick(SAY.READY)); }
  say(t, loud) { const a = this.foe, g = this.g; g.emit('bubble', t, { id: a.id, at: v => v.set(a.x, a.y + 2.12, a.z) }); g.chaos.voice(a, loud || 'h', { at: { x: a.x, y: a.y + 1.5, z: a.z }, g: .6 }); }
  yes() { const N = this.near(this.g.pl.p.x, this.g.pl.p.z, 40); if (!N) return this.nah(); this.line(N.w, N.d); }
  nah() { this.say(pick(SAY.CHICKEN)); this.off(); this.next = 260 + R() * 200; }
  off() { this.st = 'leave'; this.tm = 0; this.foe.arm = null; }
  end() { if (this.R) { this.R = null; if (this.g.guide?.fixed) this.g.stopGuide(); } if (this.foe.on) this.off(); else this.st = ''; this.card = null; }
  // signs that pop up beside you
  signs(idle) {
    if (this.st === 'ask' && !idle) return { n: this.n1, L: [{ k: 'race', t: 'You’re on', key: 'use', fn: () => this.yes() }, { k: 'norace', t: 'Not today', key: 'bar', fn: () => this.nah() }] };
    if (idle && this.st === 'done' && this.card && this.R) { const Q = this.R; return { n: null, L: [{ k: 'again', t: 'Race again', key: 'use', fn: () => this.again(Q) }] }; } return null;
  }
  again(Q) { const g = this.g; if (Q.self) return this.solo(Q.w); const q = Q.line.at(1), f = Q.line.dir(1), d0 = Q.w.line.nearest(q[0], q[1], 0, 1e9)[0]; this.R = null; this.card = null; g.stopGuide(); g.go(...this.spot(q[0], q[1]), Math.atan2(f[0], -f[1]), null, () => { this.foe.start(...this.spot(q[0] - f[1] * 2.6, q[1] + f[0] * 2.6), Math.atan2(f[0], -f[1])); this.line(Q.w, d0, 1.4); }); }
  // someone skis up while you're standing about
  offer(dt) {
    const g = this.g, pl = g.pl, p = pl.p; if (this.st || this.R || g.watch || g.opening || g.jobs?.on || g.people.level === 'none' || g.people.dayness() < .5) { this.idle = 0; return; } this.next -= dt; const calm = pl.speed < 1.2 && !pl.fallT && !g.rides.on && !g.drive.on && !g.ball.on && !g.crash.on && !g.menu && !(g.heat.h > 0) && !g.raid?.hot && !g.brawl?.on && !g.mob.L.length && !g.trees.up && !g.traps.pickT; this.idle = calm ? this.idle + dt : 0; if (this.idle < 4 || this.next > 0) return; this.next = 14;
    if (g.rides.near(p)) return; const N = this.near(p.x, p.z, 22); if (!N || N.w.L - N.d < 470) return; const c = g.w.cam, f = c.getWorldDirection(V()); let b = null; for (let i = 0; i < 24; i++) { const d = N.d - 34 - R() * 45; if (d < 2) { if (i > 4) break; continue; } const q = N.w.line.at(d), x = q[0] + (R() - .5) * 10, z = q[1] + (R() - .5) * 10, dx = x - c.position.x, dz = z - c.position.z, l = Math.hypot(dx, dz); if ((dx * f.x + dz * f.z) / l > .5 && !g.people.hidden(c.position, x, z)) continue; b = [x, z]; break; } if (!b) return; this.meet(); this.foe.start(...this.spot(...b), Math.atan2(p.x - b[0], -(p.z - b[1])), 7); this.st = 'come'; this.tm = 0;
  }
  // how fast they'd like to go: the hill decides, and they keep an eye on where you are
  pace(Q) { const g = this.g, a = this.foe, q = Q.line.dir(Q.foe.d + 8), s = clamp((g.m.coarse(a.x - q[0] * 7, a.z - q[1] * 7) - g.m.coarse(a.x + q[0] * 7, a.z + q[1] * 7)) / 14, 0, .8), hill = (5.4 + 32 * Math.min(s, .52)) * this.skill, avg = Q.me.v || hill, base = hill * .62 + avg * .38, late = sstep(Q.len - 190, Q.len - 90, Q.foe.d), k = clamp(1 - (Q.foe.d - Q.me.d) * .0085, .74, 1.24); return Math.max(4.5, base * (k + (clamp(k, .95, 1.06) - k) * late)); }
  step(dt) {
    const g = this.g, pl = g.pl, p = pl.p, a = this.foe, Q = this.R; if (this.card && (this.card.s -= dt) < 0) { this.card = null; if (this.st === 'done') { this.R = null; this.off(); if (!a.on) this.st = ''; } }
    const beside = (o = 2.2) => { const f = pl.fwd(); return [p.x - f.z * o + f.x * .4, p.z + f.x * o + f.z * .4]; };
    if ((this.st === 'come' || this.st === 'ask') && (g.raid?.hot || g.brawl?.on)) { if (this.st === 'ask' && g.raid?.hot) this.say(pick(SAY.RUN), 's'); this.off(); this.next = 90; }
    if (this.st === 'come') { this.tm += dt; const D = a.step(dt, ...beside(), 11, .5); if (pl.speed > 4 || this.tm > 16 || g.rides.on || g.fx) this.off(); else if (D < .9 && a.v < 1) { this.st = 'ask'; this.tm = 0; const N = this.near(p.x, p.z, 40); this.say(pick(SAY.DARE)(N?.w.n || 'the hill')); a.arm = s => wave(s, sstep(.1, .4, this.tm) * sstep(2, 1.6, this.tm), a.t, V(Math.sin(a.yaw), 0, -Math.cos(a.yaw)), V(Math.cos(a.yaw), 0, Math.sin(a.yaw))); } }
    else if (this.st === 'ask') { this.tm += dt; a.step(dt, a.x, a.z, 0, 9); const D = Math.hypot(a.x - p.x, a.z - p.z); if (D > 16 || g.rides.on || g.fx) this.nah(); else if (this.tm > 15) { this.off(); this.next = 200; } else a.yaw += clamp(wrap(Math.atan2(p.x - a.x, -(p.z - a.z)) - a.yaw), -1.4 * dt, 1.4 * dt); }
    else if (this.st === 'leave') { this.tm += dt; if (!a.on) { this.st = ''; return; } const N = this.lv ||= this.near(a.x, a.z, 90); if (N) { N.d = Math.max(N.d, N.w.line.nearest(a.x, a.z, N.d, 60)[0]); const q = N.w.line.at(N.d + 14); a.step(dt, q[0], q[1], N.d > N.w.L - 16 ? 0 : 10, 2); } else { const f = g.fallYaw(a.x, a.z); a.step(dt, a.x + Math.sin(f) * 20, a.z - Math.cos(f) * 20, 8); } const D = Math.hypot(a.x - p.x, a.z - p.z); if (D > 190 || this.tm > 6 && !g.crew.shows(a.x, a.y, a.z) || this.tm > 45) { a.on = 0; this.lv = null; this.st = ''; } }
    if (!Q || this.st === 'done') { if (this.st === 'done' && a.on && Q && !Q.self) this.cool(dt, Q); return; }
    // you've gone somewhere else
    const [d, off] = Q.line.nearest(p.x, p.z, Q.me.d, 120), was = Q.me.d; if (off < 45) Q.me.d = Math.max(Q.me.d, d); Q.far = off > 60 || g.rides.on ? (Q.far || 0) + dt * (off > 180 || g.rides.on ? 20 : 1) : 0; if (Q.far > 9) { const n = Q.n1; this.end(); g.emit('say', Q.self ? 'You left the course, so that one doesn’t count.' : `You left the course, so ${n} wins this one.`); return; } Q.me.v = (Q.me.v || 8) + (Math.min(pl.speed, 30) - (Q.me.v || 8)) * (1 - Math.exp(-dt * .35));
    if (Q.self) {
      if (Q.wait) { if (Q.me.d >= Q.s0) { Q.wait = 0; Q.t = 0; g.audio.sfx('wh', { g: .35, r: 1.2 }); } return; } Q.t += dt; const o = this.at(Q.G, Q.t, this.o ||= {}), [e] = Q.line.nearest(o.x, o.z, Q.foe.d, 90); Q.foe.d = Math.max(Q.foe.d, e); if (Q.me.d >= Q.len - .6 && was > Q.len * .5 - 40) { this.st = 'done'; const D = Q.best.t - Q.t, win = D > .05; this.result(win ? 'That’s a new best!' : D > -1.5 ? 'So close!' : 'Your ghost won', win ? `You did it in ${clock(Q.t)} and beat your best ${by(D)}.` : `You did it in ${clock(Q.t)}, and your ghost beat you ${by(-D)}.`, win); if (win) g.note(`Set a new best of ${clock(Q.t)} on ${Q.n}`); const i = this.cand.findIndex(c => c.w === Q.w && c.t0); if (i >= 0) this.done(this.cand.splice(i, 1)[0], Q.t); } return;
    }
    Q.t += dt; if (this.st === 'set') {
      a.step(dt, a.x, a.z, 0, 9); const f = Q.line.dir(6), w = wrap(Math.atan2(f[0], -f[1]) - a.yaw); a.yaw += clamp(w, -2 * dt, 2 * dt); a.crouch = sstep(-2, -.4, Q.t) * .5; const n = Math.ceil(-Q.t); if (n < this.cn && n < 4) { this.cn = n; if (n > 0) { g.emit('count', n); g.audio.sfx('cl', { g: .5, r: 1.2 }); } }
      const moved = Math.hypot(p.x - Q.p0[0], p.z - Q.p0[1]); if (Q.t < -.3 && moved > 3.6 && !g.fx) { Q.early = 1; Q.t = 0; this.say(pick(SAY.CHEAT), 's'); } if (Q.t >= 0) { this.st = 'go'; a.crouch = 0; g.emit('count', 'Go!'); g.audio.sfx('wh', { g: .5, echo: .3 }); } return;
    }
    if (!a.hit && !Q.foe.t) { const [e] = Q.line.nearest(a.x, a.z, Q.foe.d, 90); Q.foe.d = Math.max(Q.foe.d, e); const v = a.v, u = e + 7 + v * .75, q = Q.line.at(Math.min(u, Q.len)), f = Q.line.dir(u), w = (2.2 + Q.ph * .5) * sstep(20, 60, e) * sstep(0, 60, Q.len - e), l = Math.sin(e / (15 + v * 1.5) * 6.283 + Q.ph) * w + 2.3 * sstep(60, 20, e), sp = this.pace(Q); a.step(dt, q[0] - f[1] * l + (u > Q.len ? f[0] * (u - Q.len) : 0), q[1] + f[0] * l + (u > Q.len ? f[1] * (u - Q.len) : 0), Q.t < 1.2 ? 4 + Q.t * 5 : sp); a.crouch = sstep(9, 16, a.v) * .35; if (e >= Q.len - .8) { Q.foe.t = Q.t; Q.fx = f; if (!Q.me.t) g.audio.sfx('wh', { at: { x: a.x, y: a.y + 1, z: a.z }, g: .5 }); } }
    else a.step(dt, a.x, a.z, 0, 9);
    const lead = Math.sign(Q.me.d - Q.foe.d); if (Q.lead && lead && lead !== Q.lead && Math.abs(Q.me.d - Q.foe.d) > 1.5 && Q.t > 4 && Q.t - Q.said > 9 && !a.hit) { Q.said = Q.t; this.say(pick(lead > 0 ? SAY.PASSED : SAY.PASSING)); } if (Math.abs(Q.me.d - Q.foe.d) > 1.5) Q.lead = lead;
    if (Q.foe.t) this.cool(dt, Q); if (!Q.me.t && Q.me.d >= Q.len - .8) { Q.me.t = Q.t; Q.wv = 0; g.audio.sfx('wh', { g: .5, echo: .3 }); }
    if (Q.me.t) { this.st = 'done'; const win = !Q.foe.t, n = Q.n1; if (win) { this.result(Q.early ? 'You won, sort of' : 'You won!', Q.early ? `You did it in ${clock(Q.me.t)}, but you left early and ${n} noticed.` : `You did it in ${clock(Q.me.t)}, with ${n} ${feet(Math.max(2, Q.len - Q.foe.d))} feet behind you.`, 1); this.lost = 1; g.note(`Beat ${n} down ${Q.n}`); } else { const D = Q.me.t - Q.foe.t; this.result(`${n} won`, `They beat you ${by(D)}. Your time was ${clock(Q.me.t)}.`, 0); this.lost = 0; g.note(`Lost a race to ${n} on ${Q.n}`); } this.tk = 1.6; }
    else if (Q.foe.t && Q.t - Q.foe.t > 75) { const n = Q.n1; this.end(); g.emit('say', `${n} got tired of waiting and went for a hot chocolate.`); }
  }
  // past the finish, slowing down and having the last word
  cool(dt, Q) { const a = this.foe, g = this.g, p = g.pl.p; if (this.st === 'done' && !Q.foe.t) { const q = Q.line.at(Q.len), f = Q.line.dir(Q.len); a.step(dt, q[0] + f[0] * 9 - f[1] * 2, q[1] + f[1] * 9 + f[0] * 2, 12, 2.5); } else { const f = Q.fx || Q.line.dir(Q.len), q = Q.line.at(Q.len), D = a.step(dt, q[0] + f[0] * 13 - f[1] * 3, q[1] + f[1] * 13 + f[0] * 3, 11, 2.6); if (D < 3.2 && a.v < 1.5) a.yaw += clamp(wrap(Math.atan2(p.x - a.x, -(p.z - a.z)) - a.yaw), -2 * dt, 2 * dt); } if (this.st === 'done' && this.tk > 0 && Math.hypot(a.x - p.x, a.z - p.z) < 45 && !a.hit && (this.tk -= dt) <= 0) { this.say(pick(this.lost ? Q.early ? SAY.CHEATED : SAY.LOSER : SAY.WINNER), this.lost ? 'o' : 'l'); if (!this.lost) { const t0 = a.t; a.arm = s => wave(s, sstep(t0, t0 + .4, a.t) * sstep(t0 + 3, t0 + 2.4, a.t), a.t, V(Math.sin(a.yaw), 0, -Math.cos(a.yaw)), V(Math.cos(a.yaw), 0, Math.sin(a.yaw))); } } }
  result(t, l, win) { const g = this.g; this.card = { t, l, s: 13, big: 1, win }; if (g.guide?.fixed) g.stopGuide(); g.audio.tick(); }
  draw(dt, c) {
    const g = this.g, a = this.foe, Q = this.R; if (a.on) { a.see(); a.draw(c); }
    const put = (l, d) => { const p = l.at(d), f = l.dir(d), x = Math.cos(-Math.atan2(f[0], -f[1])), rx = -f[1], rz = f[0], h0 = g.m.height(p[0] + rx * W, p[1] + rz * W), h1 = g.m.height(p[0] - rx * W, p[1] - rz * W), roll = Math.atan2(h0 - h1, W * 2), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.atan2(f[0], -f[1]), clamp(roll, -.18, .18), 'YXZ')); this.I.add({ x: p[0], y: (h0 + h1) / 2, z: p[1] }, q); }; if (this.arch) put(this.arch, this.arch.len); if (Q) { put(Q.line, Q.len); if (Q.self) { put(Q.line, Q.s0); this.show(Q, dt, c); } }
  }
  // see-through, and never in anyone's way
  show(Q, dt, c) {
    const g = this.g, G = Q.G, o = this.o ||= {}; let v = 0; if (Q.wait) { const q = Q.line.at(Q.s0 - 1.2), f = Q.line.dir(Q.s0); o.x = q[0] - f[1] * 1.6; o.z = q[1] + f[0] * 1.6; o.h = 0; o.yaw = Math.atan2(f[0], -f[1]); } else { const e = this.at(G, Q.t + .15, {}); this.at(G, Q.t, o); v = Math.min(32, Math.hypot(e.x - o.x, e.z - o.z) / .15); if (v > 1.5) o.yaw = Math.atan2(e.x - o.x, -(e.z - o.z)); if (Q.t > G.n / HZ + G.o + 1) v = 0; }
    const y = g.m.height(o.x, o.z) + o.h, D = Math.hypot(o.x - c.x, o.z - c.z); if (D > 420 || !g.crew.shows(o.x, y, o.z)) return; const row = g.people.row(Q.id, () => G.look); if (!row) return; const w = dt > 0 ? wrap(o.yaw - (o.y0 ?? o.yaw)) / dt : 0; o.y0 = o.yaw; o.w = (o.w || 0) + (clamp(w, -2.5, 2.5) - (o.w || 0)) * Math.min(1, dt * 5); const lean = o.lean = (o.lean || 0) + (clamp(o.w * v / 15, -.8, .8) - (o.lean || 0)) * Math.min(1, dt * 6), F = V(Math.sin(o.yaw), 0, -Math.cos(o.yaw)), n = g.m.normal(o.x, o.z, V(), 1.2), air = o.h > .25 ? 1 : 0;
    const m = { p: V(o.x, y, o.z), f: F, n: air ? UP : n, lean, edge: lean * 1.1, crouch: .2 + Math.abs(lean) * .3 + clamp(v / 30, 0, .3), twist: 0, wedge: 0, tuck: 0, air, plant: [0, 0], skate: 0, phase: this.t * 3, look: F.clone().setY(-.08), breath: this.t * 1.6, gnd: D < 45 && !air ? (x, z) => g.m.height(x, z) : null, sink: 0, sw: false, idle: clamp(1 - v, 0, 1), grab: 0, pitch: 0, flow: 0, unstrap: 0, sway: 0, goofy: g.set.goofy }; G.b ? poseBoard(this.pose, m) : poseSki(this.pose, m); g.crew.ghost = 1; g.crew.draw(row, this.pose, D); g.crew.ghost = 0;
  }
  update(dt, c) { const g = this.g; this.I.begin(); if (!g.rp) { if (dt > 0) { this.t += dt; this.track(dt); this.offer(dt); this.step(dt); } this.draw(dt, c); } this.I.end(); }
}
