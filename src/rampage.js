// When anything goes, the creatures don't stay in the woods. Every so often one comes charging out onto the trail and goes after people.
import { clamp, an } from './mountain.js';
import { kin } from './legends.js';
import { outOfWalls } from './chaser.js';
import { core } from './trees.js';
import * as SAY from './lines.js';
const R = Math.random, near = q => Math.atan2(Math.sin(q), Math.cos(q)), pick = a => a[R() * a.length | 0], turn = (a, b) => near(Math.atan2(b.x - a.x, -(b.z - a.z)) - a.yaw);
// how fast it runs, how close it has to get, how many people it takes to calm it down, how hard it hits
const WHO = { yeti: { n: 'yeti', cry: 'yeti', top: 10.5, reach: 1.7, fed: 6, hit: 7 }, grizzly: { n: 'grizzly bear', cry: 'bear', top: 12, reach: 1.8, fed: 5, hit: 6.5 }, hodag: { n: 'Hodag', cry: 'bear', top: 12.5, reach: 1.8, fed: 6, hit: 7 }, abom: { n: 'abominable snowman', cry: 'abom', top: 7, reach: 2.9, fed: 9, hit: 9 } };
export class Rampage {
  constructor(g) { this.g = g; this.L = g.wild.leg; this.L.raid = this; this.next = 20 + R() * 14; this.a = null; this.told = {}; this.n = 0; this.t = 0; }
  clear() { if (this.a) this.calm(this.a); this.a = null; this.next = 20 + R() * 14; }
  update(dt) {
    const g = this.g, L = this.L; if (!g.crazy || g.watch || g.opening || dt <= 0) return; this.t += dt;
    if (this.a) { if (!this.a.mad || !L.list.includes(this.a)) { this.a = null; this.next = L.mode === 'many' ? 16 + R() * 16 : 38 + R() * 32; } return; }
    if ((this.next -= dt) > 0) return; this.next = 2.5; if (g.crash.on || g.heat.held || g.mob.held || g.fx || g.drive.on?.flying) return; this.a = this.start(); if (this.a) this.n++;
  }
  // a stretch of open trail ahead of you, with trees beside it for something to come out of
  start(only) {
    const g = this.g, m = g.m, L = this.L, pl = g.pl, p = pl.p, on = g.rides.riding && g.rides.on.L.S, y0 = on ? pl.yaw : pl.speed > 2 ? Math.atan2(pl.v.x, -pl.v.z) : pl.yaw, all = ['yeti', 'grizzly', 'abom'].filter(k => L.ok(kin(k))); if (!all.length) return null;
    for (let i = 0; i < 90; i++) {
      const a = y0 + (R() - .5) * (i < 45 ? .9 : 3), r = 30 + R() * 26 + clamp(pl.speed, 0, 20) * 2.6, x = p.x + Math.sin(a) * r, z = p.z - Math.cos(a) * r, h = m.coarse(x, z), open = m.mask('dens', x, z); if (open > .06 || m.edge(m.N, x, z) < 120 || Math.abs(h - p.y) > 60 && !on) continue; const flat = m.mask('groom', x, z) > .35;
      if (h > 3560 && all.includes('abom') && kin('abom') === 'abom' && (!only || only === 'abom') && R() < .75) { const o = L.mk('abom', x, z, { awake: 1, yaw: near(a + Math.PI) }); o.up = 0; this.mad(o, x, z, 'rise', 2.3); return o; }
      if (!flat && h < 3560) continue; const k = kin(only || pick(all.filter(k => k !== 'abom').length ? all.filter(k => k !== 'abom') : all)); if (k === 'abom' && !only) continue;
      for (const s of R() < .5 ? [1, -1] : [-1, 1]) for (let d = 12; d < 44; d += 4) { const X = x + Math.cos(a) * d * s, Z = z + Math.sin(a) * d * s; if (m.mask('dens', X, Z) < .12) continue; const q = { x: X, z: Z }; outOfWalls(g, q, 1); if (Math.hypot(q.x - X, q.z - Z) > .1) break; const o = L.mk(k, X, Z, { awake: 1, yaw: Math.atan2(x - X, -(z - Z)) }); this.mad(o, x, z, 'out', 9); return o; }
    } return null;
  }
  mad(a, x, z, st, t) { const w = WHO[a.k]; a.mad = { w, st, tm: t, x, z, home: [a.x, a.z], t: 0, n: 0, cd: 0, idle: 0, prey: null, me: 0, throwT: 2, end: 26 + R() * 14 }; a.hi = 1; a.calmed = 30; if (a.st === 'buried') a.st = 'walk'; }
  calm(a) { a.mad = null; a.arm = a.rear = a.wave = 0; if (a.up < 1) a.up = 1; a.st = 'leave'; a.tm = 9; a.age = 60; if (a.k === 'abom') a.st = 'watch'; const p = this.g.pl.p; a.want = Math.atan2(a.x - p.x, -(a.z - p.z)); }
  // who's it going after?
  hunt(a, M, d) {
    const g = this.g, C = g.chaos, pl = g.pl; M.prey = null; const fair = !g.rides.on && !g.drive.on && !g.crash.on && !g.ball.on && !(pl.fallT > 0) && !g.heat.held && !g.mob.held && M.me < 1; if (fair && d < 60 && R() < (M.idle > 1.5 ? 1 : .4)) { M.prey = 'me'; if (!this.told.me) { this.told.me = 1; g.emit('say', `There’s ${an(M.w.n)} after you! Point your skis downhill.`); } return; }
    let b = null, bd = 48; for (let i = 0; i < (C.nT || C.nP); i++) { const t = C.T[i]; if (t.kid || C.out.has(t.id) || t.ref?.veh || M.last === t.id) continue; const e = Math.hypot(t.x - a.x, t.z - a.z) * (1 + Math.abs(turn(a, t)) * .25); if (e < bd) { bd = e; b = t; } } if (b) M.prey = b.id;
  }
  panic(a, r) { const C = this.g.chaos; C.alarm({ x: a.x, z: a.z }, -1); let n = 0; for (let i = 0; i < (C.nT || C.nP); i++) { const t = C.T[i], d = Math.hypot(t.x - a.x, t.z - a.z); if (d > r || C.out.has(t.id)) continue; if (n++ < 5) C.wait.push([C.t + .3 + R() * .8, () => C.voice(C.who(t.id), R() < .75 ? 's' : 'h', { at: { x: t.x, y: t.y + 1.5, z: t.z }, g: .9, far: 24 })]); if (n === 2 && R() < .8) C.wait.push([C.t + .7, () => this.g.mob.say({ id: t.id, x: t.x, y: t.y, z: t.z }, pick(SAY.BEAST[a.k] || SAY.BEAST.yeti), 0)]); } }
  // one step of it. Hands back how fast it wants to go
  step(a, dt, p, pl, d, say) {
    const g = this.g, C = g.chaos, M = a.mad, w = M.w, S = (s, t) => { M.st = s; M.tm = t; }; M.t += dt; M.tm -= dt; M.cd -= dt; M.throwT -= dt; a.st = 'walk'; a.arm = M.armT > 0 ? 1 : 0; M.armT = (M.armT || 0) - dt; a.rear = 0; if (a.up > .9) { const o = { x: a.x, z: a.z }; if (outOfWalls(g, a, .8)) M.stuck = (M.stuck || 0) + dt; g.w.forest.around(a.x, a.z, 2.4, (x, z, h, k) => { const X = a.x - x, Z = a.z - z, e = Math.hypot(X, Z), r = .45 + core(k, h); if (a.k !== 'abom' && e < r && e > 1e-4) { a.x = x + X / e * r; a.z = z + Z / e * r; } }); if (g.m.edge(g.m.N, a.x, a.z) < 60) { a.x = o.x; a.z = o.z; this.calm(a); return 0; } }
    if (M.st === 'rise') { a.up = Math.min(1, a.up + dt / 2.1); if (!M.boom) { M.boom = 1; say('rumble'); this.panic(a, 40); } if (R() < dt * 45) this.L.puff(a.x + (R() - .5) * 1.6, g.m.height(a.x, a.z), a.z + (R() - .5) * 1.6, 9, 3.4, 2.4); if (M.tm < 0) S('roar', 2.4); return 0; }
    if (M.st === 'out') { const D = Math.hypot(M.x - a.x, M.z - a.z); a.want = Math.atan2(M.x - a.x, -(M.z - a.z)); if (D < 3.5 || M.tm < 0) S('roar', 2.1); if (!M.yell && D < 12) { M.yell = 1; this.panic(a, 45); if (R() < dt * 200) this.L.puff(a.x, g.m.height(a.x, a.z), a.z, 24, 2, 2.4); } return w.top * .8; }
    if (M.st === 'roar') { a.st = 'watch'; a.want = undefined; if (a.k === 'grizzly' || a.k === 'hodag') a.rear = 1; else a.arm = 1; if (!M.said) { M.said = 1; say(w.cry); if (d < 40) { g.cams.kick(.25); g.input.rumble(.5, 500); } if (!this.told[a.k]) { this.told[a.k] = 1; if (d < 70 && !g.rides.on) g.emit('say', `That’s ${a.k === 'abom' ? 'an' : a.k === 'hodag' ? 'the' : 'a'} ${w.n}. Outrun it, or get close and throw a harness on it.`); } } if (M.tm < 0) S('hunt', 0); return 0; }
    if (M.st === 'home') { a.want = Math.atan2(M.home[0] - a.x, -(M.home[1] - a.z)); if (Math.hypot(M.home[0] - a.x, M.home[1] - a.z) < 3 || M.tm < 0) this.calm(a); return w.top * .6; }
    if (M.t > M.end || M.n >= w.fed || M.idle > 9) { S('home', 12); say(w.cry); return 0; }
    if (M.cd > 0) return 1.5; let q = null; if (M.prey === 'me') { if (g.rides.on || g.drive.on || g.crash.on || pl.fallT > 0 || d > 75 || (M.chase = (M.chase || 0) + dt) > 13) { M.prey = null; if (M.chase > 13) M.me = 1; } else q = { x: p.x + pl.v.x * .35, z: p.z + pl.v.z * .35 }; } else if (M.prey !== null) { for (let i = 0; i < (C.nT || C.nP); i++) if (C.T[i].id === M.prey) { const t = C.T[i]; if (!C.out.has(t.id) && Math.hypot(t.x - a.x, t.z - a.z) < 60) q = { x: t.x + t.vx * .45, z: t.z + t.vz * .45, t }; break; } if (!q) M.prey = null; }
    if (!q) { M.idle += dt; if ((M.look = (M.look || 0) - dt) < 0) { M.look = .5; this.hunt(a, M, d); if (M.prey === null) { M.last = null; const G = g.m.normal(a.x, a.z, this.nv ||= p.clone(), 8); a.want = d > 30 && d < 160 ? Math.atan2(p.x - a.x, -(p.z - a.z)) : Math.atan2(G.x, -G.z) + (R() - .5); } } return w.top * .45; }
    M.idle = 0; a.want = Math.atan2(q.x - a.x, -(q.z - a.z)); const D = q.t ? Math.hypot(q.t.x - a.x, q.t.z - a.z) : d;
    // it's got somebody
    if (D < w.reach && Math.abs((q.t ? q.t.y : p.y) - g.m.height(a.x, a.z)) < 2.4) {
      const fx = Math.sin(a.yaw), fz = -Math.cos(a.yaw); M.cd = .8; M.armT = .55; M.prey = null; M.look = 0; g.audio.sfx('th', { at: { x: a.x, y: p.y, z: a.z }, g: 1, r: .7 });
      if (q.t) { M.n++; M.last = q.t.id; const by = C.by; C.by = { sly: 1 }; C.knock(q.t, fx * w.hit + (R() - .5) * 2, 3.4 + R() * 1.4, fz * w.hit + (R() - .5) * 2, w.hit); C.by = by; if (R() < .5) say(w.cry); }
      else { M.me++; M.chase = 0; say(w.cry); const l = Math.hypot(p.x - a.x, p.z - a.z) || 1; g.smash(8 + w.hit * .5, (p.x - a.x) / l, (p.z - a.z) / l, 'by_' + a.k); g.note(`Got flattened by ${a.k === 'abom' ? 'the' : a.k === 'hodag' ? 'the' : 'a'} ${w.n}`); }
      return 1;
    }
    // yetis throw things
    if (a.k !== 'grizzly' && a.k !== 'hodag' && M.prey === 'me' && M.throwT < 0 && D > 7 && D < 30 && Math.abs(turn(a, p)) < .7) { M.throwT = 1.8 + R() * 1.6; M.armT = .4; const T = D / 19, y = g.m.height(a.x, a.z) + 2.3, e = 1.1; g.mob.toss(a.x, y, a.z, p.x + pl.v.x * T + (R() - .5) * e, p.y + 1, p.z + pl.v.z * T + (R() - .5) * e, 'beast', 19); }
    return w.top;
  }
}
