// Caught in an avalanche: the snow knocks your feet out, rolls you over and carries you along, then sets hard around you.
import { clamp, sstep } from './mountain.js';
import { V, UP, R, damp } from './vehicle.js';
import { poseStand } from './crew.js';
import { mix, copyPose } from './doll.js';
const nm = V(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const BACK = 10.5; // the moving snow behind the front edge, in meters
// The part of the slide that's moving through here, if there is one. wide: how far off to the side still counts
export function inside(S, x, z, r = .3, min = 1.1) {
  let best = null, bs = 1e9; for (const c of S.c) { if (c.done || c.v < min) continue; const dx = x - c.x, dz = z - c.z, a = dx * c.fx + dz * c.fz; if (a < -Math.min(BACK, (c.d || 0) + .3) || a > .9 + r) continue; /* nothing above where it broke is moving */ const o = dz * c.fx - dx * c.fz, l = Math.abs(o); if (l > c.w * .75 + r) continue; const q = l + Math.max(0, -a) * .1; if (q < bs) { bs = q; best = c; c.a = a; c.l = o; } } return best; }
// how fast the snow goes this far behind the front: quickest at the front, dragging at the tail
const pace = c => c.v * (1 - .45 * clamp(-c.a / BACK, 0, 1));
// Point a body's river of snow the right way. sw, up: swimming for the side, or for the surface
function pull(D, c, sw = 0, up = 0, seed = 0) { const F = D.flow ||= {}; if (!sw) sw = clamp(-c.l * 2.4, -4, 4); const v = c.v, in_ = clamp((-4 - c.a) * 1.1, -v * .35, 2 + v * .4); F.vx = c.fx * (v + in_) - c.fz * sw; F.vz = c.fz * (v + in_) + c.fx * sw; F.v = v; F.d = .42 + v * .032; F.up = up; F.k = 6; F.s = seed; return F; }
// ---- other people ----
export class Swept {
  constructor(g, S, c, t) { this.g = g; this.S = S; this.in = 1; this.lose = 0; this.y = 0; this.dur = 4 + R() * 4; this.t = t; this.c = c; }
  live(b, dt) {
    const g = this.g, m = g.m, D = b.d; if (!this.go) { this.go = 1; const t = this.t; D.tie = b.board ? 1 : 0; D.start(t.x, t.y, t.z, t.yaw, 0, .15, t.vx || 0, 0, t.vz || 0); const c = this.c; D.shove(c.fx * c.v * .7, 1.2, c.fz * c.v * .7, .15, .5); D.spin(-c.fz * -c.v * .25, (R() - .5) * 4, c.fx * -c.v * .25); g.audio.sfx('th', { at: b, g: .8, r: .9 }); g.chaos.puff({ x: t.x, y: t.y + .8, z: t.z }, D.v, 24, 1); b.nopole = 1; }
    if (this.in) {
      const c = inside(this.S, D.c.x, D.c.z, .8, .9); this.lose = c ? 0 : this.lose + dt; if (c) pull(D, c, 0, 0, b.id); else D.flow = null; m.normal(D.c.x, D.c.z, nm, 1.4); D.step(dt, g.chaos.h, nm, 0, null, false); b.x = D.c.x; b.z = D.c.z; b.y = m.height(b.x, b.z); if (b.t > .7 && !this.said) { this.said = 1; if (R() < .5) g.traps.cry(b, 'slide'); }
      if (this.lose > .5 && D.speed < 2.5 || b.t > 26) { this.in = 0; D.flow = null; this.t0 = b.t; D.pose(b.P0); this.y = D.c.y - b.y - .95; const q = b.P0.pelM.elements; b.yaw = Math.atan2(-q[8], q[10]); this.look = b.yaw; if (R() < .35) g.chaos.puff({ x: b.x, y: b.y + .4, z: b.z }, V(), 14, 1); } return;
    }
    // stuck up to the waist, waving at anybody who'll look, until they wriggle out
    const t = b.t - this.t0, h = m.height(b.x, b.z), out = sstep(this.dur, this.dur + 1.2, t); this.y = damp(this.y, -.92 * (1 - out), out ? 30 : 5, dt); b.y = h + this.y; const p = g.pl.p; b.yaw += wrap(Math.atan2(p.x - b.x, -(p.z - b.z)) - b.yaw) * Math.min(1, dt * 2); if (t > 1.2 && !this.said2) { this.said2 = 1; if (R() < .6) g.traps.cry(b, 'dug'); } if (out > 0) { b.x += Math.sin(b.yaw) * dt * .5; b.z -= Math.cos(b.yaw) * dt * .5; } if (out >= 1) { b.hold = null; b.st = 'stand'; b.t = 0; b.dur = 2 + R() * 1.6; b.mood = R(); if (b.board) b.foot = 0; }
  }
  pose(b, s) {
    if (this.in) { b.d.pose(s, .4); s.gear = b.board ? 'board' : b.kind === 'liftie' ? 'none' : 'ski'; s.poles = false; return s; }
    const F = V(Math.sin(b.yaw), 0, -Math.cos(b.yaw)), Q = V(-F.z, 0, F.x), t = this.g.chaos.t + b.id, k = sstep(0, .9, b.t - this.t0); poseStand(s, { p: V(b.x, b.y, b.z), f: F, look: F.clone().setY(.2), walk: .3, phase: t * 2, breath: t * 2, crouch: 0, gnd: () => b.y }); for (let i = 0; i < 2; i++) { const e = i ? 1 : -1, w = Math.sin(t * 6 + i * 2); s.hand[i].copy(s.pel).addScaledVector(Q, e * (.42 + .1 * w)).addScaledVector(UP, .84 + .14 * w).addScaledVector(F, .12 * w); s.elbow[i].set(e, -.1, .2); }
    if (k < 1) { const a = copyPose(this.g.chaos.s1, s); mix(s, b.P0, a, k); s.gear = 'none'; } return s;
  }
}
// ---- you ----
export class Caught {
  constructor(g) { this.g = g; this.on = 0; }
  // the snow gets to you
  take(S, c) {
    const g = this.g, pl = g.pl, D = pl.doll; if (this.on && this.S === S) return; /* it let go for a moment and then got you again */ const again = this.S === S && g.time - (this.left ?? -99) < 5; const rel = Math.hypot(c.fx * c.v - pl.v.x, c.fz * c.v - pl.v.z), fresh = !(pl.fallT > 0); S.hit = 1; pl.grind = null;
    if (pl.upT > 0) { pl.fallT = pl.upT = 0; } if (!(pl.fallT > 0)) { if (g.crazy && (c.v > 4.5 || rel > 7)) g.smash(5 + Math.min(10, Math.max(c.v, rel) * .4), c.fx, c.fz, 'slide'); else g.tumble(4, 0, 0, 0, 'swept'); }
    // feet first, then the rest of you
    { const v = pace(c), dx = c.fx * v - D.v.x, dz = c.fz * v - D.v.z; D.shove(dx * .85, .5 + Math.min(1.4, v * .08), dz * .85, .1, 1.6); }
    this.on = 1; this.st = 'in'; this.S = S; this.t = 0; this.lose = 0; this.wash = 0; if (!again) this.far = this.swam = 0; this.x0 = pl.p.x; this.z0 = pl.p.z; pl.hold = true; pl.rise = 0; if (pl.near) pl.near.x = 1e9;
    if (again) return; S.stop = S.t + 3.2; const A = g.audio, f = clamp(.4 + c.v * .06, .4, 1.4); A.hit({ n: 'brown', type: 'lowpass', f: 210, f2: 45, d: .9, g: 2.2 * f }); A.hit({ n: 'pink', f: 900, f2: 260, q: .5, d: .5, g: .9 * f }); A.sfx('th', { g: 1, r: .7 }); if (fresh) A.sfx('om', { g: .8, d: .06 }); g.cams.kick(.75); g.input.rumble(1, 700); g.gog.hit(.55); g.chaos.puff({ x: pl.p.x, y: pl.p.y + .8, z: pl.p.z }, V(c.fx * c.v, 1, c.fz * c.v), 60, 1); g.emit('say', g.input.kind === 'touch' ? 'It’s got you! Steer to swim for the side.' : 'It’s got you! Steer left or right to swim for the side.');
  }
  step(dt, st) {
    if (!this.on || dt <= 0) return; const g = this.g, pl = g.pl, D = pl.doll, S = this.S; if (!(pl.fallT > 0) || pl.upT > 0 || g.drive.on || g.rides.on) { this.end(); return; } this.t += dt;
    if (this.st === 'in') {
      const c = S.over ? null : inside(S, D.c.x, D.c.z, .9, .9); this.lose = c ? 0 : this.lose + dt; if (st.steer) this.swam += dt; pl.hold = true;
      if (c) { const v = pace(c); pull(D, c, clamp(st.steer || 0, -1, 1) * (2.8 + v * .24), clamp(st.go || 0, 0, 1), 3); this.far += v * dt; if ((this.wash -= dt) < 0) { /* over you go again */ this.wash = .28 + R() * .3; const k = clamp(v / 12, .15, 1.2); g.cams.kick(.10 + .16 * k); g.input.rumble(.35 + .3 * k, 180); g.chaos.puff(D.c, V(c.fx * v, 1 + R() * 2, c.fz * v), 10 + 14 * k, 1); g.audio.sfx('sn', { g: .3 + .5 * k, r: .6 + R() * .3 }); if (R() < .30) g.audio.sfx('om', { g: .4, r: .95 + R() * .2 }); D.spin(c.fz * (R() - .2) * v * .10, (R() - .5) * v * .16, -c.fx * (R() - .2) * v * .10); g.gog.hit(.05); } if (R() < dt * 9 * v * .1) g.knocks.chunk(D.c.x + (R() - .5) * 1.4, D.c.y + .2, D.c.z + (R() - .5) * 1.4, c.fx * v + (R() - .5) * 4, 1.5 + R() * 3, c.fz * v + (R() - .5) * 4, .06 + R() * .14); }
      else D.flow = null;
      if (this.lose > .8) { const still = S.over || !S.c.some(q => !q.done && q.v > 2 && Math.hypot(q.x - D.c.x, q.z - D.c.z) < 30); if (!still) { /* spat out of the side while it's still going */ this.xray(); this.end(); if (!g.crash.on || !g.crash.told) g.emit('say', this.swam > .4 ? 'You got out!' : 'It spat you out!'); if (g.crazy) g.note('Swam out of an avalanche'); return; } this.xray(); this.st = 'set'; this.t = 0; D.flow = null; this.bury(); }
      return;
    }
    // it stops, all at once, and there you are in it
    const deep = this.deep; if (this.st === 'set') { D.sink = damp(D.sink, deep, 6, dt); const press = st.any || Math.abs(st.steer || 0) > .3 || st.go > .3; if (this.t > .9 && press) this.dig = (this.dig || 0) + dt * 2.2; if (this.t > 1.1) this.dig = (this.dig || 0) + dt * .45; if (g.crash.on && g.crash.n > 1) { if (g.crash.st !== 'fly' && g.crash.st !== 'down') this.end(1); return; } if (press && this.t > .9 && (this.shake = (this.shake || 0) - dt) < 0) { this.shake = .32; g.chaos.puff({ x: D.c.x, y: D.c.y + .3, z: D.c.z }, V(0, 1, 0), 12, 1); g.audio.sfx('sn', { g: .5, r: 1.1 + R() * .3 }); g.cams.kick(.05); } if ((this.dig || 0) > 1) { g.chaos.puff({ x: D.c.x, y: D.c.y + .5, z: D.c.z }, V(0, 2, 0), 46, 1); g.audio.sfx('sn', { g: 1, r: .8 }); this.end(); pl.rise = 1; } }
  }
  // the pictures can wait until you've stopped
  xray() { const c = this.g.crash; if (c.on && c.gore && !c.x && c.L.length > 2 && this.g.time - c.last > 18 && !this.g.photo) c.startX(); }
  bury() {
    const g = this.g, pl = g.pl, D = pl.doll, S = this.S; /* up on the heaps, with some of them over you */ this.deep = -.16; this.dig = 0; g.cams.kick(.35); g.audio.hit({ n: 'brown', type: 'lowpass', f: 160, f2: 40, d: .7, g: 1.3 }); g.audio.sfx('sn', { g: 1, r: .55 }); g.input.rumble(.8, 200);
    // some of it comes to rest right on top of you
    const L = g.fun.L[S.k].filter(l => l.p.x && l.s < .42); let n = 0; for (const l of L.sort(() => R() - .5)) { if (n++ > 26) break; const a = R() * 6.28, d = .35 + R() * 1.1, x = D.c.x + Math.sin(a) * d, z = D.c.z - Math.cos(a) * d; l.p.set(x, g.m.height(x, z) + l.s * (.1 + .3 * R()), z); l.rest = 1; l.mine = 1; } if (!(g.crash.on && g.crash.n > 1)) g.emit('say', this.far > 60 ? `It carried you ${Math.round(this.far * 3.28 / 50) * 50} feet. Now dig yourself out!` : 'You’re stuck in the snow! Wriggle to dig yourself out.'); if (g.crazy && this.far > 25) g.note('Got carried off by an avalanche');
  }
  end(keep) { this.left = this.g.time; const pl = this.g.pl, D = pl.doll, c = this.g.crash; this.on = 0; this.st = ''; D.flow = null; D.sink = .05; if (!keep && !(c.on && c.n > 1)) pl.hold = false; }
}
