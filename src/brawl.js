// Fighting back. Somebody winds up, you duck or throw snow in their face, and while they're off balance you shove them down the hill.
import * as THREE from 'three';
import { clamp } from './mountain.js';
import { arms } from './mob.js';
import * as SAY from './lines.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random, pick = a => a[R() * a.length | 0];
const NEAR = 1.3, ME = 5, WIND = .72, SWING = .2, DUCK = .62, DAZED = 1.7, CORNER = 4.2;   // how close they stand, how many knocks you can take, and how long everything takes in seconds
export class Brawl {
  constructor(g) { this.g = g; this.on = 0; this.L = []; this.me = ME; this.t = 0; this.cor = 0; this.told = 0; }
  // ---- before it starts ----
  // patrol has caught up with you. You get a few seconds to choose
  corner(dt, close, slow) { const g = this.g; if (this.on) return; if (close && slow) this.cor = Math.min(CORNER, this.cor + dt); else this.cor = Math.max(0, this.cor - dt * (close ? 2 : 6)); }
  get asked() { const g = this.g; return !this.on && this.cor > .15 && g.crazy && !g.heat.held && !g.drive.on && !g.ball.on && !(g.pl.fallT > 0) && !g.crash.on && !g.fx && !g.rides.on; }
  sign() {
    if (this.on) { const c = this.t < this.duckT, s = this.t < this.snowT; return { n: this.name, L: [{ k: 'shove', t: 'Shove', key: 'use', fn: () => this.shove() }, { k: 'snow', t: s ? 'Grabbing more snow…' : 'Snow in the face', key: 'bar', fn: () => this.snow() }, { k: 'duck', t: this.L.some(f => f.hp > 0 && f.st === 'wind') ? 'Duck!' : 'Duck', key: 'swipe', fn: () => this.duck() }] }; }
    const warn = this.g.heat.lvl < 2; /* the first time, all they want is a word */ return this.asked ? { n: 'Ski patrol', L: [{ k: 'fight', t: warn ? 'Take a swing' : 'Fight them off', key: 'use', fn: () => this.patrol() }, { k: 'giveup', t: warn ? 'Hear them out' : 'Give yourself up', key: 'bar', fn: () => { this.cor = 0; this.g.heat.bust(); } }] } : null;
  }
  get name() { const n = this.L.filter(f => f.hp > 0).length, a = this.L[0]; return a?.kind === 'patrol' ? n > 1 ? `Ski patrol, ${n} of them` : 'Ski patrol' : n > 1 ? 'Two skiers' : a?.board ? 'Snowboarder' : 'Skier'; }
  patrol() {
    const g = this.g, h = g.heat, p = g.pl.p, far = a => Math.hypot(a.x - p.x, a.z - p.z), close = L => L.filter(a => a.on && !a.hit && (a.veh !== null) && far(a) < 16).sort((a, b) => far(a) - far(b)), L = close(h.skiers).slice(0, 3); // anybody on a snowmobile gets off it first, and leaves it standing there
    for (const r of close(h.riders)) { const s = L.length < 3 && h.skiers.find(a => !a.on); if (!s) break; const { x, z } = r, v = r.veh, d = far(r) || 1; v.v.set(0, 0, 0); v.id = g.drive.n++; v.loose = 1; g.drive.list.push(v); g.drive.trim(); r.lose(); r.wait = 14; s.start(x + (p.x - x) / d * .9, z + (p.z - z) / d * .9, Math.atan2(p.x - x, -(p.z - z)), 0); s.wait = 0; L.push(s); } if (!L.length) { this.cor = 0; return; } this.begin(L.map(a => ({ a, kind: 'patrol', hp: 5, max: 5 }))); h.add(8, 'hit', 1); g.note('Got into a fight with ski patrol');
  }
  // somebody who was only out for a ski
  person(n) {
    const g = this.g, M = g.mob, C = g.chaos, m = n.mob ? n : M.take(n, 'fight'); if (!m) return; m.st = 'fight'; M.arg = null; m.at = 0; const cop = m.from?.ref?.patrol || n.kind === 'patrol', L = [{ a: m, kind: cop ? 'patrol' : 'person', hp: 6, max: 6, board: m.board }];
    if (!cop && m.kind !== 'liftie' && R() < .35) for (let i = 0, n = C.nT || C.nP || 0; i < n; i++) { const t = C.T[i]; if (t.kid || C.out.has(t.id) || t.ref?.mob || t.ref?.patrol || t.ref?.coach || t.ref?.lead || t.kind !== 'agent' || Math.hypot(t.x - m.x, t.z - m.z) > 9 || Math.hypot(t.vx, t.vz) > 4) continue; const o = M.take({ ...t }, 'fight'); if (o) L.push({ a: o, kind: 'person', hp: 4, max: 4, board: o.board }); break; }
    this.begin(L); if (cop || m.kind === 'liftie') g.heat.add(19, 'hit', cop ? 1 : 0); M.mad += .6; M.quiet = 0; M.stare(m.x, m.z, 24, 8); g.note('Picked a fight');
  }
  begin(L) {
    const g = this.g; this.on = 1; this.t = 0; this.me = ME; this.duckT = this.snowT = this.shoveT = this.lowT = 0; this.away = 0; this.cor = 0; g.heat.grab = 0; g.stopGuide?.(); g.pl.v.set(0, 0, 0); this.L = L; L.forEach((f, i) => { Object.assign(f, { st: 'come', t: 0, cd: 1.1 + i * 1.3 + R() * .4, i }); f.a.brawl = 1; }); const f = L[0]; this.say(f, pick(f.kind === 'patrol' ? SAY.BRAWL.cop : SAY.BRAWL.start)); if (!this.told) { this.told = 1; g.emit('say', 'When one of them winds up, duck. Then shove them while they’re off balance.'); } this.tell();
  }
  tell() { const a = this.L.reduce((n, f) => n + Math.max(0, f.hp), 0), b = this.L.reduce((n, f) => n + f.max, 0); this.g.emit('brawl', this.on ? { me: this.me, max: ME, a, b, n: this.L[0]?.kind === 'patrol' ? 'Ski patrol' : 'Them' } : null); }
  say(f, t, loud) { const a = f.a, g = this.g; g.emit('bubble', t, { id: a.id, at: v => a.hit?.d ? v.set(a.hit.d.c.x, a.hit.d.c.y + 1.2, a.hit.d.c.z) : v.set(a.x, a.y + 2.12, a.z) }); if (loud !== 0) g.chaos.voice(g.chaos.who(a.id), loud || 'h', { at: { x: a.x, y: a.y + 1.5, z: a.z }, g: .8 }); }
  // ---- what you do ----
  // whoever's open, then whoever's about to have a go, then whoever's closest
  who() { const p = this.g.pl.p; let b = null, bs = 1e9; for (const f of this.L) { if (f.hp <= 0) continue; const D = Math.hypot(f.a.x - p.x, f.a.z - p.z), s = D + (f.st === 'open' ? -4 : f.st === 'wind' ? -2 : 0) + (f === this.at ? -.4 : 0); if (D < 2.6 && s < bs) { bs = s; b = f; } } return b; }
  get stuck() { return !this.on || this.g.pl.fallT > 0 || this.t < this.lowT; }
  shove() {
    const g = this.g, pl = g.pl; if (this.stuck || this.t < this.shoveT) return; this.shoveT = this.t + .62; g.mob.me('shove', .5); const f = this.at = this.who(); if (!f) { g.audio.sfx('sn', { g: .25, r: 1.5 }); return; } const a = f.a, open = f.st === 'open';
    g.audio.sfx('th', { g: open ? 1 : .55, r: open ? .8 : 1.2 }); g.input.rumble(open ? .6 : .3, 110); this.hurt(f, open ? 2 : R() < .3 ? 1 : 0); if (f.hp <= 0) return; const dx = a.x - pl.p.x, dz = a.z - pl.p.z, D = Math.hypot(dx, dz) || 1; f.kx = dx / D * (open ? 3.4 : 1.5); f.kz = dz / D * (open ? 3.4 : 1.5);
    if (f.st !== 'wind') { if (!open) { f.cd = Math.min(f.cd, .35 + R() * .5); f.st = 'come'; f.t = 0; } else { f.t = Math.max(f.t, DAZED - .5); } } if (open ? R() < .7 : R() < .3) this.say(f, pick(open ? SAY.BRAWL.ow : SAY.BRAWL.block), open ? 'o' : 'h');
  }
  snow() {
    const g = this.g, pl = g.pl; if (this.stuck || this.t < this.snowT) return; this.snowT = this.t + 4.5; const f = this.at = this.who(); g.mob.throwDir = null; g.mob.my.how = 'throw'; g.mob.my.t = .24; g.mob.my.d = .7; g.audio.sfx('sn', { g: .7, r: 1.3 }); if (!f) return; const a = f.a, dx = a.x - pl.p.x, dz = a.z - pl.p.z, D = Math.hypot(dx, dz) || 1; g.chaos.puff({ x: a.x - dx / D * .2, y: a.y + 1.62, z: a.z - dz / D * .2 }, { x: dx / D * 1.5, y: .5, z: dz / D * 1.5 }, 26); f.st = 'open'; f.t = -.5; this.say(f, pick(SAY.BRAWL.snow), 'o'); this.hurt(f, 0);
  }
  duck() { if (this.stuck || this.t < this.duckT) return; this.duckT = this.t + .95; this.lowT = this.t + DUCK; this.g.audio.sfx('sn', { g: .3, r: 1.2 }); }
  get low() { return this.t < this.lowT; }
  // one of their friends has just been thrown into them
  bump(a) { const f = this.L.find(f => f.a === a); if (f && f.hp > 0 && f.st !== 'open') { f.st = 'open'; f.t = .3; if (R() < .6) this.say(f, pick(SAY.BRAWL.ow), 'o'); } }
  hurt(f, n) { f.hp -= n; if (f.hp <= 0) this.floor(f); this.tell(); }
  // down they go, downhill
  floor(f) {
    const g = this.g, p = g.pl.p, a = f.a, C = g.chaos, dx = a.x - p.x, dz = a.z - p.z, D = Math.hypot(dx, dz) || 1, h = g.crash.fall(a.x, a.z); a.brawl = 0; f.st = 'down'; this.say(f, pick(SAY.BRAWL.down), 'o'); const vx = dx / D * 3.4 + Math.sin(h) * 2, vz = dz / D * 3.4 - Math.cos(h) * 2; g.heat.mute = 1; C.knock({ id: a.id, x: a.x, y: a.y, z: a.z, yaw: a.yaw, vx: 0, vz: 0, kind: f.kind === 'patrol' ? 'patrol' : a.foot ? 'liftie' : 'agent', look: a.look, board: a.board || 0, goofy: a.goofy || 0, ref: a }, vx, 2.6, vz, 0, 0, 1); g.heat.mute = 0; if (a.mob) { a.st = 'leave'; a.at = -1; } else a.wait = 7; g.audio.sfx('th', { at: a, g: 1, r: .7 }); g.cams.kick(.15);
    if (this.L.every(q => q.hp <= 0)) this.win();
  }
  win() { const g = this.g, cop = this.L[0].kind === 'patrol', n = this.L.length; this.end(); g.mob.me('up', 1.8); g.audio.sfx('wh', { g: 0 }); if (cop) { g.heat.grab = 0; g.heat.rest = 7; g.note(n > 1 ? `Fought off ${n} ski patrollers` : 'Fought off ski patrol'); g.emit('say', 'They’re down! Get out of here before they’re back up.'); } else { g.note('Won a fight'); g.emit('say', 'You won! Everybody saw that, though.'); g.mob.mad += 1.6; } const C = g.chaos, p = g.pl.p; for (let i = 0, k = 0; i < C.nT && k < 3; i++) { const t = C.T[i]; if (Math.hypot(t.x - p.x, t.z - p.z) < 22 && !C.out.has(t.id)) { k++; const w = C.who(t.id), P = { x: t.x, y: t.y + 1.5, z: t.z }; C.wait.push([C.t + .3 + R() * .6, () => C.voice(w, R() < .5 ? 'l' : 'h', { at: P, g: .7 })]); } } }
  lose(f) { const g = this.g, p = g.pl.p, a = f.a, dx = p.x - a.x, dz = p.z - a.z, D = Math.hypot(dx, dz) || 1, cop = f.kind === 'patrol' && !a.mob, L = this.L; this.end(); g.tumble(5, dx / D * 3.2, 1.8, dz / D * 3.2); g.audio.sfx('om', { g: .9 }); this.say(f, pick(cop ? SAY.BRAWL.got : SAY.BRAWL.won), 'l'); if (cop) { g.note('Lost a fight with ski patrol'); g_bust(g); } else { g.note('Lost a fight'); for (const q of L) if (q.hp > 0 && q.a.mob) { q.a.arm('up', 2.4); q.a.st = 'leave'; q.a.at = -2.8; } } }
  end() { for (const f of this.L) { f.a.brawl = 0; if (!f.a.mob) f.a.arm = null; else if (f.a.st === 'fight') { f.a.st = 'leave'; f.a.at = -1.5; } } this.on = 0; this.cor = 0; this.at = null; if (this.g.mob.my.d > 1e5) this.g.mob.my.how = ''; this.g.emit('brawl', null); }
  clear() { if (this.on) this.end(); this.cor = 0; }
  // ---- every frame ----
  update(dt) {
    if (!this.on || dt <= 0) return; const g = this.g, pl = g.pl, p = pl.p, s = g.input.s; this.t += dt; if (!g.crazy || g.watch || g.rides.on || g.ball.on || g.drive.on || g.crash.on || g.fx || g.heat.held || g.mob.held) { this.end(); return; }
    let near = 1e3; for (const f of this.L) if (f.hp > 0) { if (f.a.hit || !f.a.on) { f.hp = 0; f.a.brawl = 0; this.tell(); if (this.L.every(q => q.hp <= 0)) { this.win(); return; } continue; } near = Math.min(near, Math.hypot(f.a.x - p.x, f.a.z - p.z)); }
    /* your fists stay up between shoves */ { const m = g.mob.my; if (!m.how || m.t > m.d - .22) { g.mob.throwDir = null; m.how = 'guard'; m.t = .15; m.d = 1e6; } }
    // you can always just leave
    this.away = near > 4.5 ? this.away + dt : 0; if (near > 9 || this.away > 2.5) { const f = this.L.find(f => f.hp > 0), cop = f.kind === 'patrol' && !f.a.mob; this.end(); if (!cop) this.say(f, pick(SAY.BRAWL.ran)); g.note('Ran away from a fight'); return; }
    if (!(pl.fallT > 0)) { const f = this.at?.hp > 0 ? this.at : this.L.filter(f => f.hp > 0).sort((a, b) => Math.hypot(a.a.x - p.x, a.a.z - p.z) - Math.hypot(b.a.x - p.x, b.a.z - p.z))[0]; if (s.go < .3 && Math.abs(s.steer) < .4 && pl.speed < 2.5) { pl.v.set(0, 0, 0); const e = wrap(Math.atan2(f.a.x - p.x, -(f.a.z - p.z)) - pl.yaw); pl.yaw += clamp(e, -5 * dt, 5 * dt); } if (this.low) pl.crouch = 1; }
    const busy = this.L.some(f => f.hp > 0 && (f.st === 'wind' || f.st === 'swing')), c = g.w.cam.position, back = Math.atan2(c.x - p.x, -(c.z - p.z)), alive = this.L.filter(f => f.hp > 0);
    alive.forEach((f, i) => this.act(f, dt, p, pl, back + Math.PI + (i - (alive.length - 1) / 2) * 1.05, busy));
  }
  act(f, dt, p, pl, ang, busy) {
    const g = this.g, a = f.a, S = (s) => { f.st = s; f.t = 0; }; f.t += dt; f.cd -= dt; const r = NEAR, tx = p.x + Math.sin(ang) * r, tz = p.z - Math.cos(ang) * r, d = Math.hypot(tx - a.x, tz - a.z), D = Math.hypot(a.x - p.x, a.z - p.z);
    if (f.kx || f.kz) { a.x += f.kx * dt; a.z += f.kz * dt; const k = Math.exp(-dt * 5); f.kx *= k; f.kz *= k; if (Math.abs(f.kx) + Math.abs(f.kz) < .1) f.kx = f.kz = 0; }
    const still = f.st !== 'come' || d < .4 || D < r + .25 && d < 1; if (!still) { a.go && a.foot ? a.run(dt, tx, tz, 4.5, .2) : a.step(dt, tx, tz, D > 6 ? 12 : 3.4, .3); if (d < 3) this.face(a, p, dt); } else { a.t += dt; a.v = 0; a.lean *= Math.exp(-dt * 6); this.face(a, p, dt); if (f.st !== 'open') { const e = Math.min(1, 2.2 * dt / (d || 1)) * (f.st === 'swing' ? 0 : 1); a.x += (tx - a.x) * e; a.z += (tz - a.z) * e; } a.y = g.m.height(a.x, a.z); }
    /* never standing on your toes */ { const x = a.x - p.x, z = a.z - p.z, q = Math.hypot(x, z), m = f.st === 'swing' ? .85 : 1.05; if (q < m) { const u = q > .05 ? x / q : Math.sin(ang), w = q > .05 ? z / q : -Math.cos(ang), k = Math.min(m - q, 3 * dt); a.x += u * k; a.z += w * k; a.y = g.m.height(a.x, a.z); } }
    let how = 'guard'; if (f.st === 'come') { if (f.cd < 0 && !busy && D < r + .7 && !(pl.fallT > 0)) { S('wind'); f.wind = WIND * (.9 + R() * .35); this.say(f, pick(f.kind === 'patrol' ? SAY.BRAWL.grab : SAY.BRAWL.swing)); } }
    else if (f.st === 'wind') { how = 'cock'; if (f.t > f.wind) S('swing'); }
    else if (f.st === 'swing') { how = 'hook'; if (f.t > SWING * .55 && !f.done) { f.done = 1; this.land(f, D, r, p, pl); if (!this.on) return; } if (f.t > SWING + .12 && f.st === 'swing') { S('come'); f.cd = 1 + R() * 1.1; } if (f.st !== 'swing') f.done = 0; }
    else if (f.st === 'open') { how = 'dizzy'; if (f.t > DAZED) { S('come'); f.cd = .5 + R() * .7; } if (f.t > -.3 && dt > 0) for (let i = 0; i < 3; i++) { const q = this.t * 5 + i * 2.1; g.glows.add(V(a.x + Math.sin(q) * .32, a.y + 2.0 + Math.sin(q * 1.7) * .05, a.z + Math.cos(q) * .32), .26, [4.4, 3.2, .7]); } }
    if (f.st !== 'swing') f.done = 0; if (a.mob) { a.how = how; a.hT = f.t + .2; a.hD = f.t + 2; } else { const F = V(p.x - a.x, 0, p.z - a.z).normalize(), T = Math.max(0, f.t); a.arm = s => arms(s, how, T, 1, F); }
  }
  face(a, p, dt) { const e = wrap(Math.atan2(p.x - a.x, -(p.z - a.z)) - a.yaw); a.yaw += clamp(e, -6 * dt, 6 * dt); }
  land(f, D, r, p, pl) {
    const g = this.g, a = f.a, dx = p.x - a.x, dz = p.z - a.z; if (pl.fallT > 0) return; if (this.low || D > r + .9 || pl.air) { /* missed, and they've put everything into it */ f.st = 'open'; f.t = 0; f.kx = dx / (D || 1) * .9; f.kz = dz / (D || 1) * .9; g.audio.hit({ n: 'white', f: 900, f2: 2600, q: 1.2, d: .22, a: .05, g: .3 }); if (R() < .5) this.say(f, pick(SAY.BRAWL.miss), 'o'); this.at = f; return; }
    this.me--; g.audio.sfx('th', { g: .9, r: .9 }); g.audio.sfx('om', { g: .6 }); g.cams.kick(.28); g.input.rumble(.7, 160); pl.v.x += dx / (D || 1) * 1.6; pl.v.z += dz / (D || 1) * 1.6; pl.crouch = .7; this.tell(); if (this.me <= 0) this.lose(f);
  }
}
const g_bust = g => { g.heat.lvl = Math.max(2, g.heat.lvl); g.heat.h = Math.max(g.heat.h, 20); g.heat.bust(); };
