// What happens when you ski into people: they go flying, knock each other over, lose their skis, shout, and pick themselves up again.
import * as THREE from 'three';
import { view } from './view.js';
import { clamp, sstep } from './mountain.js';
import { newPose, poseSki, poseBoard, poseStand } from './crew.js';
import { Doll, Loose, Near, mix, copyPose, HD, FL, NP } from './doll.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = Math.random, TAU = 6.283185, near = a => Math.atan2(Math.sin(a), Math.cos(a));
const H = (i, k = 0) => { let h = Math.imul(i + 1, 374761393) + Math.imul(k + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const SHOUT = ['Hey! Watch where you’re going!', 'Whoa! Slow down!', 'My skis! Has anyone seen my skis?', 'I’m okay! I’m okay.', 'I just got these skis.', 'Did anyone get that on video?', 'Who taught you to ski?', 'I had the right of way!', 'That was amazing. Do it again!', 'My hot chocolate!', 'Where’s my other pole?', 'You could’ve just said hello!', 'I’m telling ski patrol!', 'I think I swallowed some snow.'], SHOUTB = ['Hey! Watch where you’re going!', 'Whoa! Slow down!', 'I’m okay! I’m okay.', 'Did anyone get that on video?', 'That was amazing. Do it again!', 'I had the right of way!', 'Dude! Not cool!', 'My hot chocolate!', 'I’m telling ski patrol!', 'I think I swallowed some snow.'];
const MAX = 22;
export class Chaos {
  constructor(g) {
    this.g = g; this.m = g.m; this.t = 0; this.T = []; this.nT = this.nP = 0; this.out = new Map(); this.mood = new Map(); this.on = []; this.wait = []; const h = this.h = (x, z) => this.m.height(x, z); this.pool = Array.from({ length: MAX }, () => { const n = new Near(g.w.forest, g.cells, h), b = { d: new Doll(), n, P0: newPose(), k: [], N: V(0, 1, 0) }; n.hit = (s, v) => this.thump(b, s, v); return b; }); this.gear = Array.from({ length: 76 }, () => new Loose()); this.s = newPose(); this.s1 = newPose(); this.q = V(); this.tally = 0; this.last = -99; this.said = -99; this.total = 0; this.vox = 0;
  }
  // ---- everyone who could be hit, listed afresh every frame ----
  // T holds everyone nearby. It's refilled every frame, and nP is how many there were last time
  see(id, x, y, z, yaw, v, kind, look, board, goofy, kid, ref) { const t = this.T[this.nT] ||= {}; this.nT++; t.id = id; t.x = x; t.y = y; t.z = z; t.yaw = yaw; t.vx = Math.sin(yaw) * v; t.vz = -Math.cos(yaw) * v; t.kind = kind; t.look = look; t.board = board; t.goofy = goofy; t.kid = kid; t.ref = ref; }
  voice(b, n, o = {}) { return this.g.audio.sfx(n + (b.f ? 'f' : 'm'), { r: b.r, far: 16, ...o }); }
  who(id) { return { f: H(id, 50) < .5, r: .9 + H(id, 51) * .22 }; }
  clear() { for (const b of [...this.on]) this.finish(b); this.mood.clear(); this.nT = 0; this.wait.length = 0; }
  update(dt, cam, pl) {
    const g = this.g, c = cam.position; this.c = c; if (dt > 0) {
      this.t += dt; const play = g.crazy && !g.rides.on && !g.opening; if (play) this.notice(pl); if (play && !g.watch && !pl.fallT && !pl.mount) this.plow(dt, pl); this.spread(pl); for (let i = this.wait.length - 1; i >= 0; i--) if (this.wait[i][0] < this.t) this.wait.splice(i, 1)[0][1](); for (const [k, m] of this.mood) if (m.end < this.t) this.mood.delete(k);
      if (this.tally && this.t - this.last > 5) { const n = this.tally; this.tally = 0; if (n >= 3) g.note(`Knocked over ${n} people`); if (n >= 6) g.emit('say', n > 19 ? `${n} people! That’s the whole mountain.` : n > 11 ? `${n} people in one go. Wow.` : `You knocked over ${n} people.`); }
    }
    for (let i = this.on.length - 1; i >= 0; i--) { const b = this.on[i]; if (dt > 0) this.live(b, dt, pl); if (b.on && !g.people.gone(b.x, b.z)) this.draw(b); } this.nP = this.nT; this.nT = 0;
  }
  // somebody's heading straight at me!
  notice(pl) {
    const p = pl.p, v = pl.v, sp = pl.speed; for (let i = 0; i < this.nT; i++) {
      const t = this.T[i], dx = t.x - p.x, dz = t.z - p.z, q = dx * dx + dz * dz; if (q > 900 || this.out.has(t.id)) continue; const vx = v.x - t.vx, vz = v.z - t.vz, w = vx * vx + vz * vz; let M = this.mood.get(t.id); if (M?.k === 'look') M = undefined;
      if (M && M.k === 'dive' && !M.done && this.t > M.at) { M.done = 1; if (q < 100) this.knock(t, M.sx * 3.4, 2.3, M.sz * 3.4, 0, 1); continue; }
      if (w < 20 || sp < 4.5) continue; const at = (dx * vx + dz * vz) / w; if (at < -.25 || at > 1.8) continue; const mx = dx - vx * at, mz = dz - vz * at, miss = Math.hypot(mx, mz);
      if (at < 0) { if (miss < 1.9 && sp > 7 && !(M?.near) && Math.abs(p.y - t.y) < 3) { this.mood.set(t.id, M = { ...M, k: M?.k || 'gasp', x: p.x, z: p.z, end: this.t + 2, near: 1 }); if (this.t > this.vox) { this.vox = this.t + 1.1; const b = this.who(t.id); this.voice(b, R() < .7 ? 'h' : 'o', { at: { x: t.x, y: t.y + 1.5, z: t.z }, g: .7, d: .15 }); } } continue; }
      if (miss > 1.7 + (pl.wide || 0) || M) continue; const r = this.g.watch ? .7 : H(t.id, (this.t / 4 | 0) + 60), sd = Math.sign(-dz * vx + dx * vz) || 1, l = Math.sqrt(w), M2 = { k: 'none', x: p.x, z: p.z, end: this.t + at + 1.6, sx: -vz / l * -sd, sz: vx / l * -sd, pl: 1 }; { const a = mx * M2.sx + mz * M2.sz; if (a < 0) { M2.sx *= -1; M2.sz *= -1; } }
      if (t.kid) { M2.k = 'hop'; M2.end = this.t + 2.2; if (t.ref) t.ref.hop = (M2.sx * Math.cos(t.yaw) + M2.sz * Math.sin(t.yaw) > 0 ? 1 : -1) * 1.1; if (this.t > (this.kidT || 0)) { this.kidT = this.t + .5; this.g.audio.sfx('of', { at: { x: t.x, y: t.y + 1, z: t.z }, r: 1.34, g: .5 }); } }
      else if (r < .36) M2.k = 'none'; else if (r < .66) { M2.k = 'freeze'; if (t.ref) t.ref.brace = at + .5; if (this.t > this.vox - .5) { this.vox = this.t + .7; this.voice(this.who(t.id), 's', { at: { x: t.x, y: t.y + 1.5, z: t.z }, g: .8 }); } }
      else if (r < .84 && t.kind === 'agent') { M2.k = 'dodge'; t.ref.hop = (M2.sx * Math.cos(t.yaw) + M2.sz * Math.sin(t.yaw) > 0 ? 1 : -1) * .9; } else { M2.k = 'dive'; M2.at = this.t + Math.max(0, at - .42); if (R() < .6) this.voice(this.who(t.id), 's', { at: { x: t.x, y: t.y + 1.5, z: t.z }, g: .7, d: Math.max(0, at - .5) }); }
      this.mood.set(t.id, M2);
    }
  }
  // arms go up, heads turn
  eyes(id) { const m = this.mood.get(id); return m && m.k !== 'none' ? m : null; }
  react(m, s, t) { if (m.k === 'look') return; const k = clamp((m.end - t) * 3, 0, 1) * clamp((t - (m.t0 ??= t)) * 6, 0, 1); if (m.k === 'dodge' || k <= 0) return; const hi = m.k === 'freeze' || m.k === 'dive' ? 1 : .55; for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, q = this.q.set(sd * .27, .45 + .22 * hi + Math.sin(t * 17 + i * 2) * .025, -.2).applyMatrix4(s.chM).add(s.pel); q.y += .22; s.hand[i].lerp(q, k * (m.k === 'gasp' ? .8 : 1)); s.elbow[i].set(sd, -.5, .1); s.pole[i].set(sd * .5, .35, .6); } }
  // ---- you, hitting people ----
  plow(dt, pl) {
    const p = pl.p, v = pl.v, wd = pl.wide || 0; for (let i = 0; i < this.nT; i++) {
      const t = this.T[i]; if (this.out.has(t.id)) continue; const dx = t.x - p.x, dz = t.z - p.z; if (dx * dx + dz * dz > (3 + wd) ** 2) continue; const vx = v.x - t.vx, vz = v.z - t.vz, w = vx * vx + vz * vz, at = w > .01 ? clamp((dx * vx + dz * vz) / w, 0, dt) : 0, ex = dx - vx * at, ez = dz - vz * at, d = Math.hypot(ex, ez) || .01, Rr = t.kid ? .55 : .84; if (d > Rr + wd) continue; const dy = p.y - t.y; if (dy > (t.kid ? 1 : 1.5)) { if (!this.mood.get(t.id)?.over) { this.mood.set(t.id, { k: 'gasp', x: p.x, z: p.z, end: this.t + 1.8, over: 1 }); this.voice(this.who(t.id), 'h', { at: { x: t.x, y: t.y + 1.5, z: t.z }, g: .8 }); } continue; } if (dy < -1.7) continue;
      const nx = ex / d, nz = ez / d, sp = Math.sqrt(w), cl = Math.max(0, vx * nx + vz * nz), hit = sp * .35 + cl * .65;
      if (t.kid || hit < (t.ref?.mob ? 6 : 2.5)) { // a gentle bump: you both step aside
        const o = (Rr + wd - d) * .6; p.x -= nx * o; p.z -= nz * o; if (cl > 0) { v.x -= nx * cl * .8; v.z -= nz * cl * .8; } if (t.ref) t.ref.nudge += Math.sign(nx * Math.cos(t.yaw) + nz * Math.sin(t.yaw)) * o; if (cl > .8 && this.t > (this.soft || 0)) { this.soft = this.t + 2; this.voice(this.who(t.id), 'o', { at: { x: t.x, y: t.y + 1.4, z: t.z }, g: .4, r: t.kid ? 1.35 : undefined }); } continue;
      }
      const k = hit / sp, lift = Math.min(5.4, .7 + hit * .24) * (.8 + R() * .5), f = .78 + R() * .22; this.knock(t, t.vx * .3 + v.x * f * k + nx * hit * .24, lift, t.vz * .3 + v.z * f * k + nz * hit * .24, hit);
      // you feel it too, but you keep going
      pl.jolt(hit, nx * Math.cos(pl.yaw) + nz * Math.sin(pl.yaw)); if (!pl.quiet) { this.g.cams.kick(.22 + hit * .028); this.g.input.rumble?.(Math.min(1, .3 + hit * .05), 160); }
    }
    // anyone already on the ground gets shoved along
    if (pl.speed > 3) for (const b of this.on) { if (b.st === 'up' || b.st === 'go' || b.st === 'ball' || this.t - b.kick < .7) continue; const c = b.st === 'lie' || b.st === 'fly' ? b.d.c : b; const dx = c.x - p.x, dz = c.z - p.z, dy = c.y - p.y, d = Math.hypot(dx, dz); if (d > .8 + wd || dy > 1.3 || dy < -1.2) continue; b.kick = this.t; if (b.st !== 'fly' && b.st !== 'lie') { const t = { id: b.id, x: b.x, y: b.y, z: b.z, yaw: b.yaw }; this.relaunch(b, t); } b.d.shove(v.x * .55 + dx * 2, 1.2 + pl.speed * .12, v.z * .55 + dz * 2, .5); b.st = 'fly'; b.t = 1; b.d.t = .5; b.d.rest = 0; this.voice(b, 'o', { at: b.d.c, g: .9 }); this.g.audio.sfx('th', { at: b.d.c, g: .7 }); pl.jolt(pl.speed * .5, 0); if (!pl.quiet) this.g.cams.kick(.15); this.puff(b.d.c, b.d.v, 14); }
  }
  relaunch(b, t) { b.d.tie = b.board ? 1 : 0; b.d.start(t.x, t.y, t.z, t.yaw, 0, .1, 0, 0, 0); }
  // send one person flying. hit: how hard (0 if they jumped out of the way or were bowled over by someone else)
  knock(t, vx, vy, vz, hit, dive, chain) {
    if (this.out.has(t.id)) return; let b = this.pool.pop(); if (!b) { // everyone's already down: the one who's been down longest gets back to skiing
      let o = null; for (const q of this.on) if (q.st !== 'fly' && (!o || q.t > o.t)) o = q; if (!o) return; this.finish(o); b = this.pool.pop(); if (!b) return; }
    const d = b.d, id = t.id; Object.assign(b, { on: 1, st: 'fly', t: 0, id, look: t.look, board: t.board, goofy: t.goofy, kind: t.kind, ref: t.ref, hx: t.x, hz: t.z, hy: t.yaw, x: t.x, y: t.y, z: t.z, yaw: t.yaw, kick: this.t, dive, noise: 0, foot: 0, said: 0, ph: R() * 6, end: 0, robbed: 0, ...this.who(id) }); b.k.length = 0; b.n.x = 1e9; b.n.cells = this.g.cells; d.tie = b.board ? 1 : 0; d.start(t.x, t.y, t.z, t.yaw, 0, .15, t.vx, 0, t.vz); d.shove(vx, vy, vz, hit ? .25 + R() * .55 : chain ? 1.1 : .9, hit ? .8 : 2.5); const sp = Math.hypot(vx, vz), sx = vz / (sp || 1), sz = -vx / (sp || 1), w = (R() - .32) * (1.5 + sp * .42); d.where(); d.spin(sx * w, (R() - .5) * (2 + sp * .5), sz * w); this.out.set(id, b); this.on.push(b); if (t.ref) { t.ref.hit = b; t.ref.v = 0; for (const e of ['', -1, 1]) this.g.tracks.lift('n' + id + e); }
    const strong = hit || sp; b.lost = 0; b.nopole = t.board ? 0 : 1; if (!t.board && !(b.kind === 'liftie')) { const off = dive ? R() < .2 : R() < .2 + strong * .075; b.lost = off ? 1 : 0; const row = 0, F = V(Math.sin(t.yaw), 0, -Math.cos(t.yaw)), RT = V(-F.z, 0, F.x); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; if (off) this.throw(b, 'ski', this.q.set(t.x + RT.x * s * .15, t.y + .12, t.z + RT.z * s * .15), F, UP, 1.62, vx * (.5 + R() * .7) + RT.x * s * (1 + R() * 2.5), vy * (.6 + R() * .7) + 1 + R() * 1.6, vz * (.5 + R() * .7) + RT.z * s * (1 + R() * 2.5), 3 + strong * .3); this.throw(b, 'pole', this.q.set(t.x + RT.x * s * .4, t.y + .7, t.z + RT.z * s * .4), V(RT.x * s * .3, .9, RT.z * s * .3).normalize(), F, 1.12, vx * (.4 + R() * .9) + RT.x * s * (1 + R() * 3), vy * .8 + 1.5 + R() * 2.4, vz * (.4 + R() * .9) + RT.z * s * (1 + R() * 3), 5 + strong * .5); } if (off) this.g.audio.sfx('cl', { at: d.c, g: .5, d: .05 }); }
    const A = this.g.audio, at = { x: t.x, y: t.y + 1.3, z: t.z }; if (!dive) { this.total++; this.tally++; this.last = this.t; this.puff(at, d.v, 16 + Math.min(40, strong * 3), 1); A.sfx('th', { at, g: clamp(.35 + strong * .06, .4, 1.1), r: .9 + R() * .3 }); A.hit?.({ n: 'brown', type: 'lowpass', f: 380, f2: 110, d: .22, g: clamp(strong * .07, .1, .8) }); }
    // a cry as they go, now and then a long one
    if (!dive) { const q = R(); if (q < .72) this.voice(b, strong > 4 || R() < .4 ? 's' : 'o', { at, g: 1, d: R() * .09 }); else this.voice(b, 'o', { at, g: 1 }); }
    if (!dive) { this.alarm(at, id); this.g.heat.knock(t, hit, chain); this.g.mob.knock(t, hit, chain); }
    return b;
  }
  throw(b, kind, p, dir, up, L, vx, vy, vz, w) { const k = this.gear.find(q => !q.on); if (!k) return; k.start(kind, 0, p, dir, up, L, V(vx, vy, vz), V((R() - .5) * w * .5, (R() - .5) * w * .5, (R() - .5) * w * .5)); k.b0 = b; b.k.push(k); }
  // people nearby stare, gasp and scream
  alarm(at, id) { let n = 0; for (let i = 0; i < this.nT; i++) { const t = this.T[i], q = (t.x - at.x) ** 2 + (t.z - at.z) ** 2; if (q > 700 || t.id === id || this.out.has(t.id)) continue; const m = this.mood.get(t.id); if (m && m.pl) continue; const fresh = !m; this.mood.set(t.id, { k: 'gasp', x: at.x, z: at.z, end: this.t + 1.5 + R() * 2.5, t0: m?.t0 }); if (t.ref && !t.ref.lead && !t.ref.patrol && R() < .4) t.ref.rest = Math.max(t.ref.rest || 0, 2 + R() * 4); if (fresh && n < 2 && R() < .4) { n++; const w = this.who(t.id), P = { x: t.x, y: t.y + 1.5, z: t.z }; this.wait.push([this.t + .12 + R() * .7, () => this.voice(w, R() < .6 ? 's' : 'h', { at: P, g: .6 })]); } } }
  // ---- bodies knocking into other people ----
  spread(pl) {
    const L = this.on, p = this.q; for (let i = 0; i < L.length; i++) {
      const b = L[i]; if (b.st !== 'fly') continue; const d = b.d, P = d.p, O = d.o, dt = d.dt0; if (this.g.crazy && !this.g.watch) for (const j of [HD, 0, FL]) { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2], vx = (x - O[j * 3]) / dt, vy = (y - O[j * 3 + 1]) / dt, vz = (z - O[j * 3 + 2]) / dt, s = Math.hypot(vx, vy, vz); if (s < 1.5) continue; for (let e = 0; e < this.nT; e++) { const t = this.T[e], dx = t.x - x, dz = t.z - z, q = dx * dx + dz * dz; if (q > .3 || t.kid || t.id === b.id || this.out.has(t.id) || y < t.y - .1 || y > t.y + 1.9) continue; const l = Math.sqrt(q) || .1, f = .6; this.knock(t, vx * f + dx / l * .9, Math.min(3.2, .5 + s * .13), vz * f + dz / l * .9, 0, 0, 1); d.shove(-vx * .22, 0, -vz * .22, .9, 9); } }
      for (let e = i + 1; e < L.length; e++) { const c = L[e]; if (c.st !== 'fly' && c.st !== 'lie') continue; const o = c.d, dx = o.c.x - d.c.x, dy = o.c.y - d.c.y, dz = o.c.z - d.c.z, q = dx * dx + dy * dy + dz * dz; if (q > .3 || q < 1e-6) continue; const l = Math.sqrt(q), m = (.55 - l) * .16 / l; for (let k = 0; k < 5; k++) { P[k * 3] -= dx * m; P[k * 3 + 1] -= dy * m; P[k * 3 + 2] -= dz * m; o.p[k * 3] += dx * m; o.p[k * 3 + 1] += dy * m; o.p[k * 3 + 2] += dz * m; } if (c.st === 'lie' && d.speed > 3) { c.st = 'fly'; c.d.rest = 0; } }
    }
  }
  thump(b, s, v) { if (b.st !== 'fly' || this.t - b.noise < .3) return; b.noise = this.t; const c = b.d.c; this.g.audio.sfx('th', { at: c, g: clamp(v * .12, .2, 1) }); if (v > 3) this.voice(b, 'o', { at: c, g: .8 }); if (s && s.c) this.g.treeHit(s, v, b.d.v.x, b.d.v.z, c.y); }
  puff(c, v, n, big) { n = Math.min(n, 200); const S = this.g.spray, gy = this.h(c.x, c.z); for (let i = 0; i < n; i++) { const a = R() * TAU, k = .6 + R() * 2.4, pf = R() < .34 ? 1 : 0; S.emit(c.x + Math.cos(a) * .3, Math.max(gy + .05, c.y - .6 + R() * .6), c.z + Math.sin(a) * .3, v.x * .4 + Math.cos(a) * k, .7 + R() * 2.4, v.z * .4 + Math.sin(a) * k, pf ? .12 + R() * .2 : .01 + R() * .022, .6 + R() * .9, pf, gy); } }
  // ---- one person who's been knocked over ----
  live(b, dt, pl) {
    b.t += dt; if (b.st === 'ball') { b.D = Math.hypot(b.x - this.c.x, b.z - this.c.z); return; } const g = this.g, d = b.d, c = this.c, far = Math.hypot((b.st === 'fly' ? d.c.x : b.x) - c.x, (b.st === 'fly' ? d.c.z : b.z) - c.z); b.D = far; for (const k of b.k) if (k.on) { const h = k.step(dt, this.h, b.N); if (h > 2.2 && far < 30 && this.t > (b.clk || 0)) { b.clk = this.t + .22; g.audio.sfx('cl', { at: k.p, g: clamp(h * .05, .08, .4), r: k.kind === 'pole' ? 1.4 : 1 }); } }
    if (far > 105 || (b.t > 3 && far > 30 && !view.sees(b.x, b.y + .8, b.z, 2))) return this.finish(b);
    if (b.st === 'fly' || b.st === 'lie') {
      if (b.st === 'fly' || d.rest < 1) { this.m.normal(d.c.x, d.c.z, b.N, 1.2); b.n.gather(d.c.x, d.c.z); d.step(dt, this.h, b.N, 0, b.n.L.length || b.n.W ? b.n.touch : null, far < 16); if (d.touch > 1.4 && this.t > (b.tch || 0)) { b.tch = this.t + .16; const q = d.touch; this.puff(d.c, d.v, Math.min(26, q * 5) * (far < 40 ? 1 : .4)); if (far < 60) { g.audio.sfx('sn', { at: d.c, g: clamp(q * .1, .1, .8), i: R() * 2 | 0, r: .85 + R() * .4 }); if (q > 3.5 && R() < .6) this.voice(b, 'o', { at: d.c, g: .75 }); } } d.touch = 0; if (!d.air && d.speed > 1.6) { g.tracks.pen('d' + b.id, d.c.x, d.c.z, .2, .05, .03, 1.2); if (R() < dt * 50) g.spray.emit(d.c.x + (R() - .5) * .5, d.gy + .1, d.c.z + (R() - .5) * .5, d.v.x * .6, .8 + R(), d.v.z * .6, (b.pf = R() < .3 ? 1 : 0) ? .13 : .012, .6 + R() * .5, b.pf, d.gy); } else g.tracks.lift('d' + b.id); }
      b.x = d.c.x; b.z = d.c.z; b.y = this.h(b.x, b.z);
      if (b.st === 'fly' && (d.rest > .35 || b.t > 9)) { b.st = 'lie'; b.t = 0; b.dur = b.dive ? .25 + R() * .4 : .5 + R() * 1.5; if (!b.dive && far < 40 && R() < .3) this.voice(b, 'o', { at: d.c, g: .5, r: b.r * .85 }); }
      else if (b.st === 'lie' && b.t > b.dur) { d.pose(b.P0); b.st = 'up'; b.t = 0; b.foot = b.lost || b.kind === 'liftie'; const dx = pl.p.x - b.x, dz = pl.p.z - b.z, D = Math.hypot(dx, dz), e = b.P0.chM.elements; b.yaw = D < 45 && D > 1 ? Math.atan2(dx, -dz) : Math.atan2(-e[8], e[10]); b.mood = R(); }
    } else if (b.st === 'up' && b.t > 1.25) { b.st = 'stand'; b.t = 0; b.dur = b.dive ? .8 : 1.6 + R() * 2.2; if (!b.dive && far < 45) { if (b.mood < .3) this.voice(b, 'l', { at: this.at(b), g: .8, far: 9 }); else if (b.mood < .8) this.voice(b, 'h', { at: this.at(b), g: .8 }); if (this.t - this.said > 7 && far < 32) { this.said = this.t; const S = b.board ? SHOUTB : SHOUT; let k; do k = R() * S.length | 0; while (S[k] === this.lastS); this.lastS = S[k]; g.emit('talk', S[k]); } } }
    else if (b.st === 'stand' && b.robbed) return this.finish(b); else if (b.st === 'stand' && b.t > b.dur) { b.t = 0; const k = b.k.filter(q => q.on); if (b.foot && b.kind !== 'liftie' && k.length) { let n = null, nd = 1e9; for (const q of k) { const e = Math.hypot(q.p.x - b.x, q.p.z - b.z) + (q.kind === 'pole' ? 6 : 0); if (e < nd) { nd = e; n = q; } } b.to = n.p; b.st = nd < 16 ? 'walk' : 'gear'; if (b.st === 'gear') this.startGear(b); } else if (k.length) { this.startGear(b); } else this.home(b); }
    else if (b.st === 'walk') { if (this.stroll(b, b.to.x, b.to.z, dt, .55) || b.t > 14) this.startGear(b); }
    else if (b.st === 'gear' && b.t > .8) { for (const k of b.k) k.on = 0; b.k.length = 0; b.lost = b.foot = 0; this.home(b); }
    else if (b.st === 'home') { if (this.stroll(b, b.hx, b.hz, dt, .3) || b.t > 20) this.finish(b); }
    else if (b.st === 'stay' && (far > 60 || b.t > 40)) this.finish(b);
  }
  at(b) { return { x: b.x, y: b.y + 1.5, z: b.z }; }
  startGear(b) { this.stance(b, b.P0, 1); b.st = 'gear'; b.t = 0; }
  home(b) { b.t = 0; if (b.kind === 'agent') return this.finish(b); b.st = b.kind === 'line' ? 'stay' : 'home'; }
  stroll(b, x, z, dt, stop) { const dx = x - b.x, dz = z - b.z, D = Math.hypot(dx, dz); if (D < stop) return true; const w = Math.atan2(dx, -dz), e = near(w - b.yaw); b.yaw += clamp(e, -3.4 * dt, 3.4 * dt); const v = 1.35 * clamp(1.4 - Math.abs(e), .1, 1); b.x += dx / D * v * dt; b.z += dz / D * v * dt; b.y = this.h(b.x, b.z); b.ph += dt * 5.6 * (v / 1.35); return false; }
  // back on their feet: walking, waving, shaking a fist, or on their skis again
  stance(b, s, still) {
    const F = V(Math.sin(b.yaw), 0, -Math.cos(b.yaw)), p = V(b.x, b.y, b.z), pl = this.g.pl, tp = V(pl.p.x - b.x, 0, pl.p.z - b.z), look = tp.length() < 45 ? tp.normalize() : F.clone(); look.y = .02; const up = b.st === 'up' ? sstep(0, 1.25, b.t) : 1, cr = (1 - up) * .95;
    if (b.foot || b.kind === 'liftie') { const w = b.st === 'walk' || b.st === 'home' ? 1 : 0; poseStand(s, { p, f: F, look: w ? F : look, walk: w, phase: b.ph, breath: this.t * 1.6 + b.id, crouch: cr * 1.1, gnd: this.h }); } else { const m = { p, f: F, n: this.m.normal(b.x, b.z, V(), 1.2), lean: 0, edge: 0, crouch: .06 + cr * .9, twist: 0, wedge: 0, tuck: 0, air: 0, plant: [0, 0], skate: b.st === 'home' ? .6 : 0, phase: b.ph, look, breath: this.t * 1.8 + b.id, gnd: this.h, sink: 0, sw: false, idle: b.st === 'home' ? .4 : 1, grab: 0, pitch: 0, flow: 0, unstrap: 0, sway: 0, goofy: b.goofy, poles: !b.k.length }; (b.board ? poseBoard : poseSki)(s, m); }
    if (b.st === 'stand' && !still && !b.dive) { const R0 = V(-F.z, 0, F.x), k = sstep(0, .3, b.t) * sstep(b.dur, b.dur - .3, b.t), t = this.t; if (b.mood < .3) { for (let i = 0; i < 2; i++) { const q = s.pel.clone().addScaledVector(R0, (i ? 1 : -1) * .36).addScaledVector(UP, 1.02 + Math.abs(Math.sin(t * 7)) * .07); s.hand[i].lerp(q, k); s.elbow[i].set(i ? 1 : -1, .1, .1); } } else if (b.mood < .8) { const q = s.pel.clone().addScaledVector(R0, .3 + Math.sin(t * 15) * .035).addScaledVector(F, .22 + Math.cos(t * 15) * .05).addScaledVector(UP, .74 + Math.sin(t * 15) * .05); s.hand[1].lerp(q, k); s.elbow[1].set(1, -.4, .3); s.hand[0].lerp(s.pel.clone().addScaledVector(R0, -.24).addScaledVector(UP, .1).addScaledVector(F, .03), k); s.elbow[0].set(-1.2, 0, .4); } else for (let i = 0; i < 2; i++) { const q = s.pel.clone().addScaledVector(R0, (i ? 1 : -1) * .16).addScaledVector(F, .2).addScaledVector(UP, -.12 + Math.sin(t * 13 + i * 3) * .16); s.hand[i].lerp(q, k); } }
    return s;
  }
  draw(b) {
    const P = this.g.people, crew = this.g.crew, st = b.st, gone = st === 'fly' || st === 'lie' || st === 'ball'; if (!crew.shows(b.x, gone ? b.d.c.y - .8 : b.y, b.z)) return; const row = P.row(b.id, () => b.look, 1); if (!row) return; let s = this.s; if (gone) { b.d.pose(s, st === 'fly' ? clamp(b.d.air * 4, 0, 1) : .35); if (!b.board) { s.gear = b.lost || b.kind === 'liftie' ? 'none' : 'ski'; s.poles = false; } } else if (st === 'up') { const k = sstep(.05, 1, b.t / 1.25); this.stance(b, this.s1); copyPose(s, b.P0); const g0 = this.s1.gear; mix(s, b.P0, this.s1, k); s.gear = g0; s.poles = this.s1.poles && k > .9; s.pel.y += Math.sin(k * Math.PI) * .05; }
    else if (st === 'gear') { const k = sstep(0, .8, b.t), f = b.foot; b.foot = 0; const kk = b.k; b.k = []; this.stance(b, this.s1); b.k = kk; b.foot = f; mix(s, b.P0, this.s1, k); if (!f) for (let i = 0; i < 2; i++) { s.ski[i].p.copy(this.s1.ski[i].p); s.ski[i].m.copy(this.s1.ski[i].m); } let n = 0; for (const q of kk) if (q.kind === 'ski' && n < 2) { const T = this.s1.ski[n]; s.ski[n].p.lerpVectors(q.p, T.p, k); s.ski[n].p.y += Math.sin(k * Math.PI) * .25; q0.setFromRotationMatrix(q.matrix()); q1.setFromRotationMatrix(T.m); s.ski[n].m.makeRotationFromQuaternion(q0.slerp(q1, k)); n++; } s.gear = 'ski'; s.poles = k > .55; }
    else this.stance(b, s);
    crew.draw(row, s, b.D); if (st !== 'gear') this.drawGear(b, row, crew); else if (b.t < .44) for (const q of b.k) if (q.kind === 'pole') this.one(q, row, crew, b.D);
  }
  drawGear(b, row, crew) { for (const k of b.k) this.one(k, row, crew, b.D); }
  one(k, row, crew, D) { if (!k.on) return; crew.layer = view.shade(k.p.x, k.p.y, k.p.z, 1); crew.fine = D < 14; if (k.kind === 'pole') { const y = this.q.subVectors(k.a, k.b).normalize(), x = V().crossVectors(y, Math.abs(y.z) < .9 ? V(0, 0, 1) : V(1, 0, 0)).normalize(); crew.put(crew.pole, k.a, new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)), 0, 0, row); } else crew.put(crew.skis, k.p, k.matrix(), 0, 0, row); }
  // back on the run they were skiing, from wherever they are now
  rejoin(a, b) { if (a.gone || !a.line) return; const l = a.line, [d] = l.nearest(b.x, b.z, Math.max(0, a.d - 60), 160), p = l.at(d), t = l.dir(d); a.d = d; a.x = b.x; a.z = b.z; a.nudge = -(b.x - p[0]) * t[1] + (b.z - p[1]) * t[0] - (Math.sin(d / a.per * TAU + (a.lead ? 0 : a.ph)) * a.w + a.off) * (a.room ?? 1); a.v = 0; a.lean = 0; a.rest = .3 + R(); a.yaw = b.yaw; a.turn = 1.4; }
  // carry on as before
  finish(b) {
    b.on = 0; for (const k of b.k) k.on = 0; b.k.length = 0; this.out.delete(b.id); const i = this.on.indexOf(b); if (i >= 0) this.on.splice(i, 1); this.pool.push(b); this.g.tracks.lift('d' + b.id); const a = b.ref; b.ref = null; if (a) { a.hit = null; this.rejoin(a, b); } if (b.robbed) this.g.mob.robbed(b, a);
  }
}
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
