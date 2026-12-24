// How skiing and snowboarding move. Real forces (gravity, edge grip, drag), tuned to feel good.
import * as THREE from 'three';
import { clamp, sstep } from './mountain.js';
import { newPose, poseSki, poseBoard, poseFall } from './crew.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), G = 9.81;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };

export class Player {
  constructor(mt, forest) {
    this.m = mt; this.forest = forest; this.p = V(); this.v = V(); this.yaw = 0; this.gear = 'ski'; this.goofy = false; this.easy = true; this.n = V(0, 1, 0); this.pose = newPose(); this.solids = [];
    Object.assign(this, { edge: 0, lean: 0, crouch: .1, twist: 0, wedge: 0, tuck: 0, airT: 0, air: false, airA: 0, sw: false, plant: [0, 0], skate: 0, phase: 0, breath: 0, idle: 1, sink: 0, spin: 0, spun: 0, grab: 0, pitch: 0, sway: 0, fallT: 0, flow: 0, absorb: 0, slip: 0, spray: 0, speed: 0, pre: 0, stuck: 0, hurt: 0, unstrap: 0, bodyH: 0, bodyV: 0, load: 1, still: 0 });
    this.look = V(0, 0, -1); this.ev = []; this.feel = { groom: 1, wind: 0, mogul: 0, rock: 0, dens: 0, road: 0, powder: 0 }; this.weather = { fresh: .4 }; this.on = null;
    this.fg = (x, z) => this.m.height(x, z);
  }
  // the smoothed ground the body follows; legs soak up the rest
  soft(x, z) { const h = this.m.baseHeight(x, z), mg = this.feel.mogul; return h + (mg > .02 ? this.m.detail(0, x, z) * .62 * mg * .45 : 0) + this.m.detail(1, x, z) * .16 * (1 - this.feel.groom) * .6; }
  place(x, z, yaw, h) { this.p.set(x, 0, z); this.surf(); this.p.y = h ?? this.soft(x, z); this.v.set(0, 0, 0); this.yaw = yaw; this.moving = 0; this.air = false; this.airT = 0; this.fallT = 0; this.hr = this.fr = undefined; this.calm = 0; this.hop = 0; this.spin = 0; this.sw = false; this.idle = 1; this.lean = this.edge = 0; this.bodyH = 0; this.bodyV = 0; this.fv = undefined; this.lift = 0; this.groundN(); }
  surf() { const s = this.m.surface(this.p.x, this.p.z); s.powder = clamp((1 - s.groom) * (1 - s.wind * .75) * (1 - s.road) * (.35 + this.weather.fresh * .9), 0, 1); this.feel = s; }
  groundN() { const e = 1.1, x = this.p.x, z = this.p.z; const a = this.soft(x - e, z), b = this.soft(x + e, z), c = this.soft(x, z - e), d = this.soft(x, z + e); this.n.set(a - b, 2 * e, c - d).normalize(); return this.n; }
  fwd() { return V(Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  event(k, d) { this.ev.push([k, d]); }
  fall(power) { if (this.fallT > 0) return; this.fallT = .001; this.fallDur = 1.7 + Math.min(1.2, power * .08); this.fallAx = V().crossVectors(UP, this.v.lengthSq() > .1 ? this.v.clone().normalize() : this.fwd()).normalize(); this.event('fall', power); }
  // input: { steer -1..1, brake 0..1, go 0..1 (tuck / skate), jump bool, grab bool }
  step(dt, i) {
    if (this.ghost > 0) this.ghost -= dt; this.pin = Math.max(0, (this.pin || 0) - dt * .2);
    const board = this.gear === 'board', easy = this.easy, p = this.p, v = this.v; this.ev.length = 0; this.surf(); const s = this.feel; this.breath += dt * (1.3 + this.speed * .12);
    if (this.fallT > 0) { // a soft tumble, then up again
      this.fallT += dt; const g = this.groundN(), vn = v.dot(g); const h = this.soft(p.x, p.z); if (p.y > h + .05) v.y -= G * dt; else { p.y = h; if (vn < 0) v.addScaledVector(g, -vn); const sp = v.length(), sl = V(0, -G, 0).addScaledVector(g, G * g.y); v.addScaledVector(sl, dt * .55); const q = v.length(); if (q > 0) v.multiplyScalar(Math.max(0, 1 - dt * (5.2 + 1.6 * q * .1) / Math.max(q, .5))); } p.addScaledVector(v, dt); p.y = Math.max(p.y, this.soft(p.x, p.z)); this.speed = v.length(); this.spray = this.fallT < .9 ? 1 : 0; this.slip = this.speed; if (this.fallT > this.fallDur && (this.easy || i.any || this.fallT > this.fallDur + 9)) { this.fallT = 0; v.multiplyScalar(.2); this.idle = 1; this.crouch = .8; this.sw = false; this.event('up'); } this.pushOut(dt, true); this.updatePose(dt, i); return; }
    // ---- in the air ----
    if (this.air) {
      this.airT += dt; v.y -= G * dt; const k = .0022 * v.length(); v.multiplyScalar(1 - k * dt); this.spin = damp(this.spin, i.steer * (this.hop && !i.jump ? .5 : i.jump || Math.abs(i.steer) > .3 ? 5.2 : 0) * (this.airT > .12 ? 1 : .3), 3.2, dt); this.yaw += this.spin * dt; this.spun += this.spin * dt; this.grab = damp(this.grab, i.grab ? (i.steer < -.1 ? -1 : 1) : 0, 7, dt); p.addScaledVector(v, dt); const g = this.soft(p.x, p.z); this.pitch = damp(this.pitch, clamp(v.y / Math.max(4, Math.hypot(v.x, v.z)), -.6, .5) * .6, 4, dt);
      if (p.y <= g) { p.y = g; this.groundN(); const vn = -v.dot(this.n); v.addScaledVector(this.n, vn); this.air = false; this.calm = .35 + Math.min(.5, this.airT * .5); this.hop = 0; this.fv = undefined; this.event('land', vn); this.bodyV = -Math.min(5, vn * .8); const dir = Math.atan2(v.x, -v.z), sp = v.length(); let off = wrap(this.yaw - dir); if (sp > 2) { if (Math.abs(off) > 1.75) { this.sw = !this.sw; this.yaw = wrap(this.yaw + Math.PI); off = wrap(this.yaw - dir); } const lim = easy ? 1.5 : 1.05; if (Math.abs(off) > lim && vn > 2.2 && !easy) this.fall(vn); else if (easy) this.yaw = dir + clamp(off, -.35, .35); } if (vn > (easy ? 15 : 9.5)) this.fall(vn); this.spun = 0; this.spin *= .1; this.grab = 0; }
      this.airA = damp(this.airA, 1, 8, dt); this.lean = damp(this.lean, i.steer * .15, 4, dt); this.edge = this.lean; this.crouch = damp(this.crouch, this.grab ? .75 : .32, 6, dt); this.speed = v.length(); this.spray = 0; this.slip = 0; this.sink = damp(this.sink, 0, 8, dt); this.wedge = damp(this.wedge, 0, 6, dt); this.tuck = damp(this.tuck, 0, 5, dt); this.pushOut(dt); this.updatePose(dt, i); return;
    }
    // ---- on the snow ----
    const n = this.groundN(), f0 = this.fwd(), f = f0.addScaledVector(n, -f0.dot(n)).normalize(), r = V().crossVectors(f, n); let vf = v.dot(f), vr = v.dot(r); let sp = Math.hypot(vf, vr);
    // grip by snow and by gear
    const pw = s.powder; const ice = s.wind * (1 - this.weather.fresh * .6); let grip = (board ? 9.5 : 11.5) * (1 - ice * .42) * (1 - pw * .28) * (1 - s.mogul * .15); if (easy) grip *= 1.18; const latMax = (board ? 7.2 : 8.4) * (1 - ice * .28) * (1 - pw * .22) * (easy ? .92 : 1);
    // edge: skis roll quickly, a board takes its time, especially in deep snow
    const roll = board ? 4.4 - pw * 1.4 : 7.2 - pw * 1.6; const st = clamp(i.steer, -1, 1); this.edgeIn = damp(this.edgeIn || 0, st, roll, dt);
    const pivot = board ? 1.75 : 2.15; let w = Math.sign(this.edgeIn) * Math.min(pivot * Math.abs(this.edgeIn) * sstep(-.2, 1.2, sp) + (sp < .8 ? .9 * Math.abs(this.edgeIn) : 0), latMax / Math.max(sp, 2.4) * Math.abs(this.edgeIn) * 1.12);
    // braking: a snowplow when slow on skis, otherwise skis or board thrown across the slope
    // a light brake scrubs speed and still steers; a full one is a proper stop
    const br = clamp(i.brake, 0, 1); let sk = 0; const full = br > .8 && sp > (board ? 2.2 : easy ? 8 : 6.5), plow = !full; this.wedge = damp(this.wedge, board ? 0 : br * (plow ? 1 : 0) * sstep(15, 7, sp), 6, dt);
    if (full || (this.side && br > .5 && sp > 1)) { this.side ||= (Math.abs(this.edgeIn) > .1 ? Math.sign(this.edgeIn) : Math.random() < .5 ? -1 : 1); const dir = Math.atan2(v.x, -v.z), want = dir + this.side * (board ? 1.42 : 1.25) * br; const d = wrap(want - this.yaw); w += clamp(d * 5, -4.4, 4.4); sk = 1; } else { if (this.side && sp < 1.2) this.side = 0; if (br <= .5) { if (this.side && sp > 1.5) { const dir = Math.atan2(v.x, -v.z), d = wrap(dir - this.yaw); w += clamp(d * 3.2, -3, 3); if (Math.abs(d) < .25) this.side = 0; } } }
    this.yaw = wrap(this.yaw + w * dt);
    // forces along the slope
    const gt = V(0, -G, 0).addScaledVector(n, G * n.y); const gf = gt.dot(f), gr = gt.dot(r); let mu = (board ? .05 : .04) + pw * .035 + s.mogul * .02 + s.road * .25 + s.rock * .35 - ice * .012; const nrm = G * n.y;
    let ax = gf - Math.sign(vf) * Math.min(Math.abs(vf) / dt, mu * nrm); const cd = .0031 - this.tuck * .0015; ax -= vf * Math.abs(vf) * (cd + pw * (board ? .0022 : .0034)); if (pw > .1) ax -= vf * pw * .055;
    if (br > .05 && !sk) ax -= br * Math.sign(vf) * Math.min(Math.abs(vf) / dt, 4.2 + Math.max(0, gf) * .8); if (easy) { const vmax = 13.5 + this.tuck * 7; if (sp > vmax) ax -= (sp - vmax) * .9; }
    // edges resist sliding sideways
    const hold = (sk ? (board ? 5.6 : 6.2) * br + Math.abs(gr) * .55 : grip); let ar = gr; const need = -vr / dt - gr; const lim = sp < .6 && !i.go ? Math.max(hold, Math.abs(gr) + 1) : hold; ar += clamp(need, -lim, lim); if (!sk) { /* turning keeps most of the speed */ const turned = Math.abs(clamp(need, -lim, lim)) * dt; vf += Math.sign(vf || 1) * Math.min(turned * Math.min(1, Math.abs(vr) / Math.max(sp, 1)) * .72, .4); }
    this.slip = Math.abs(vr) * (sk ? 1 : .8) + (sk ? 0 : br) * Math.abs(vf) * .3; vf += ax * dt; vr += ar * dt;
    // getting across the flat
    this.go = i.go; let wantSk = 0; const flat = gf < 1.1; if (i.go > .1 && sp < (board ? 3.1 : 4.6) && vf > -.5 && this.wedge < .3) { if (board) { this.unstrap = damp(this.unstrap, sp < 2.6 && gf < .9 ? 1 : this.unstrap, 5, dt); this.phase += dt * 4.4; vf += Math.max(0, Math.sin(this.phase)) * 4.4 * dt * i.go + (Math.max(0, -gf) * .97 + mu * nrm * .8) * dt; wantSk = 1; } else { this.phase += dt * 5; const push = .5 + .5 * Math.sin(this.phase * 2); vf += push * 4.4 * dt * i.go + (Math.max(0, -gf) * .97 + mu * nrm * .5) * dt; wantSk = 1; } }
    if (board && (i.go < .1 || sp > 3.4)) this.unstrap = damp(this.unstrap, 0, 3, dt); this.skate = damp(this.skate, wantSk, 5, dt); if (br > .5 && sp < .4) { vf = 0; if (Math.abs(gr) < 6) vr = 0; }
    if (sp < .25 && !i.go && br < .1 && Math.abs(gf) < mu * nrm * 1.6) { vf *= .8; }
    if (sp < .9 && !this.moving && i.go < .1 && Math.abs(st) < .1 && !(i.jump)) { vf *= Math.exp(-dt * 14); vr *= Math.exp(-dt * 14); if (sp < .12) vf = vr = 0; } if (i.go > .1 || Math.abs(st) > .3) this.moving = 1; else if (sp < .5 && br > .3) this.moving = 0;
    v.set(0, 0, 0).addScaledVector(f, vf).addScaledVector(r, vr); const vyT = v.y;
    p.x += v.x * dt; p.z += v.z * dt; const h1 = this.soft(p.x, p.z);
    // leave the ground only when it truly drops away
    // park jumps: leave the lip at the angle of the ramp
    let lip = 0; if (sp > 4) for (const q of this.m.jumps) { const X = p.x - q.x, Z = p.z - q.z; if (Math.abs(X) > 9 || Math.abs(Z) > 9) continue; const a = X * q.ux + Z * q.uz, va = v.x * q.ux + v.z * q.uz; if (a < -1.4 || a - va * dt >= -1.4 || va < 4 || Math.abs(Z * q.ux - X * q.uz) > 5.4) continue; v.y = va * q.lip * (easy ? .92 : 1) + this.pre * 1.6; this.pre = 0; this.air = true; this.hop = 0; this.airT = 0; this.lift = 0; this.spun = 0; p.y = h1 + .02; this.event('air'); lip = 1; break; }
    // (the snow can push you up but can't pull you down, so keep track of where you'd fly if it let go)
    if (!lip) { this.vyS = (h1 - p.y) / dt; this.fv = Math.max(this.vyS, (this.fv ?? this.vyS) - G * dt); this.lift = this.fv > this.vyS + 1e-4 ? (this.lift || 0) + (this.fv - this.vyS) * dt : 0; if (this.lift > (easy ? .20 : .13) && sp > 4.5) { this.air = true; this.airT = 0; p.y = h1 + Math.min(.14, this.lift); v.y = this.fv; this.lift = 0; this.spun = 0; this.event('air'); } else { p.y = h1; v.y = vyT; } }
    // bumps and rollers: watch the snow itself, not the smoothed line your body takes, and let go when it drops away faster than you would
    this.calm = Math.max(0, (this.calm || 0) - dt); if (!this.air && sp > 5) { const ux = v.x / sp, uz = v.z / sp, hr = (this.m.height(p.x + ux * .8, p.z + uz * .8) + this.m.height(p.x, p.z) + this.m.height(p.x - ux * .8, p.z - uz * .8)) / 3; if (this.hr !== undefined) { const vr2 = clamp((hr - this.hr) / dt, -30, 30); this.fr = Math.max(vr2, (this.fr ?? vr2) - G * (easy ? .38 : .5) * dt); this.gap = this.fr > vr2 + 1e-4 ? (this.gap || 0) + (this.fr - vr2) * dt : 0; if (this.gap > .07 && sp > 6.5 && br < .45 && !this.calm) { const kick = clamp(1 + (this.fr - vr2) * .5 + (sp - 6.5) * .11, 1.2, easy ? 3.7 : 4.6); this.air = true; this.hop = 1; this.airT = 0; this.spun = 0; this.lift = 0; p.y = h1 + .05; v.y = this.vyS + kick; this.event('air'); } } this.hr = hr; } else this.hr = this.fr = undefined; if (this.air) { this.hr = this.fr = undefined; this.gap = 0; }
    if (i.jump) { this.pre = Math.min(1, this.pre + dt * 2.6); } else if (this.pre > 0) { if (!this.air) { const pop = (board ? 2.3 : 2.5) + this.pre * 1.5; v.y = Math.max(v.y, this.vyS * .8) + pop; this.air = true; this.hop = 0; this.airT = 0; this.spun = 0; p.y += .06; this.event('pop', pop); } this.pre = 0; }
    // posture follows the forces
    const lat = clamp(w * vf, -12, 12), side = sk ? -Math.sign(vr) * clamp(Math.abs(hold) * .07, 0, .5) : 0; const tl = sk ? side : Math.atan2(lat, G) * 1.0 + Math.sign(this.edgeIn) * Math.min(.12, sp * .02) * Math.abs(this.edgeIn); this.lean = damp(this.lean, clamp(tl, -1.02, 1.02), board ? 6.5 : 9, dt); const cross = Math.asin(clamp(V().crossVectors(f, UP).normalize().dot(n), -1, 1)); this.edge = damp(this.edge, clamp(this.lean * 1.16 + (sp < 4 ? -cross * (1 - sp / 4) * (Math.abs(gr) > 1 ? 1 : 0) : 0) + (sk ? side * .7 : 0), -1.15, 1.15), 12, dt);
    this.load = clamp(Math.hypot(1, lat / G), 1, 1.7); this.tuck = damp(this.tuck, i.go > .5 && sp > 5.5 && !br ? 1 : 0, 4, dt); this.flow = damp(this.flow, sstep(.5, 3, sp), 4, dt); this.idle = damp(this.idle, sp < .7 && !i.go ? 1 : 0, 3.5, dt);
    const bump = this.m.height(p.x, p.z) - h1; this.bodyV += (-this.bodyH * 70 - this.bodyV * 11) * dt; this.bodyH += this.bodyV * dt; const cr = .1 + this.tuck * .72 + this.pre * .5 + (this.load - 1) * .35 + s.mogul * .22 * this.flow + clamp(bump * .9, -.2, .3) + this.wedge * .16 + clamp(-this.bodyH * 1.8, -.15, .8) + (sk ? .2 : 0); this.crouch = damp(this.crouch, clamp(cr, 0, 1), 14, dt);
    // hips move across just ahead of each new turn, with a light pole touch
    const turn = Math.sign(Math.round(this.edgeIn * 2)); if (turn && turn !== this.lastTurn) { this.lastTurn = turn; if (!board && sp > 3 && sp < 19) { this.plantT = [turn > 0 ? 0 : 1, 0]; this.plantT = turn < 0 ? [1, 0] : [0, 1]; this.plantA = .0001; } } if (this.plantA) { this.plantA += dt; const k = Math.sin(Math.min(1, this.plantA / .42) * Math.PI); this.plant = [this.plantT[0] * k, this.plantT[1] * k]; if (this.plantA > .42) { this.plantA = 0; this.plant = [0, 0]; } }
    const fall = Math.atan2(gt.x, -gt.z), df = wrap(fall - this.yaw); this.twist = damp(this.twist, clamp(df, -1, 1) * .5 * this.flow * (1 - this.tuck) * (board ? .4 : 1), 5, dt); this.airA = damp(this.airA, 0, 9, dt); this.pitch = 0; this.grab = 0;
    this.sink = damp(this.sink, pw * (.05 + .16 * this.weather.fresh) * (1 - .45 * sstep(4, 15, sp)) * (board ? .8 : 1), 5, dt); this.speed = v.length(); this.spray = clamp((this.slip * .16 + Math.abs(lat) * .035 * sstep(4, 12, sp)) * (.6 + pw), 0, 1.6) + pw * sstep(3, 14, sp) * .55;
    if (s.rock > .55 && sp > 2) this.event('scrape'); this.pushOut(dt); this.updatePose(dt, i);
    if (easy && sp > 2.5) this.guard(dt);
  }
  // trees, towers and buildings: glance off, never a hard stop
  pushOut(dt, quiet) {
    const p = this.p, v = this.v, hit = (x, z, r, big) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > r || d < 1e-4 || this.ghost > 0) return; if (this.speed < 1.6 && !quiet) { this.pin = (this.pin || 0) + dt; if (this.pin > .8) { this.ghost = 1.6; this.pin = 0; return; } } const nx = dx / d, nz = dz / d; p.x = x + nx * r; p.z = z + nz * r; const vn = v.x * nx + v.z * nz; if (vn < 0) { const sp = v.length(); v.x -= nx * vn * 1.15; v.z -= nz * vn * 1.15; v.multiplyScalar(.82); if (!quiet) { if (-vn > .7) this.event('bump', -vn); if (sp > 1) { const d2 = Math.atan2(v.x, -v.z); this.yaw += wrap(d2 - this.yaw) * .5; } if (-vn > (this.easy ? 13 : 7.5)) this.fall(-vn); } } };
    const h = this.m.height(p.x, p.z); if (this.feel.dens > .02 || true) this.forest.around(p.x, p.z, 1.5, (x, z, ht, k, c, i) => { const tr = k === 6 ? .5 : .2 + ht * .012; const d = Math.hypot(p.x - x, p.z - z); if (d < ht * (k === 6 ? .5 : .11) + .5 && this.speed > 1.5 && !quiet) this.event('brush', { x, z, h: ht, c, i, k }); if (p.y - h < (k === 6 ? .8 : 5)) hit(x, z, tr + .25); });
    for (const s of this.solids) { if (s.r) { if (Math.abs(p.x - s.x) < 9 && Math.abs(p.z - s.z) < 9) hit(s.x, s.z, s.r + .3, 1); } else if (Math.abs(p.x - s.x) < s.R && Math.abs(p.z - s.z) < s.R) { // building outline
      const q = s.pts; let inside = false, best = 1e9, bx = 0, bz = 0; for (let a = 0, b = q.length - 1; a < q.length; b = a++) { const [x1, z1] = q[a], [x2, z2] = q[b]; if ((z1 > p.z) !== (z2 > p.z) && p.x < (x2 - x1) * (p.z - z1) / (z2 - z1) + x1) inside = !inside; const ex = x2 - x1, ez = z2 - z1, t = clamp(((p.x - x1) * ex + (p.z - z1) * ez) / (ex * ex + ez * ez + 1e-9), 0, 1), cx = x1 + ex * t, cz = z1 + ez * t, d = Math.hypot(p.x - cx, p.z - cz); if (d < best) { best = d; bx = cx; bz = cz; } } if (inside || best < .5) { let nx = p.x - bx, nz = p.z - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (inside) { nx = -nx; nz = -nz; } p.x = bx + nx * .5; p.z = bz + nz * .5; const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn * 1.1; v.z -= nz * vn * 1.1; v.multiplyScalar(.7); if (!quiet && -vn > .7) this.event('bump', -vn); } } } }
    const e = this.m.edge(this.m.N, p.x, p.z); if (e < 60) { const N = this.m.N, cx = N.x + N.w * N.r / 2, cz = N.z + N.h * N.r / 2, l = Math.hypot(cx - p.x, cz - p.z); v.x += (cx - p.x) / l * dt * 14; v.z += (cz - p.z) / l * dt * 14; }
  }
  // gentle nudges away from trees for people who are here for the view
  guard(dt) { const f = this.fwd(), sp = this.speed, look = Math.min(24, 4 + sp * 1.3); let push = 0; this.forest.around(this.p.x + f.x * look * .55, this.p.z + f.z * look * .55, look * .6, (x, z) => { const dx = x - this.p.x, dz = z - this.p.z, a = dx * f.x + dz * f.z, b = -dx * f.z * 1 + dz * f.x; if (a < 0 || a > look) return; const lat = dx * -f.z + dz * f.x; const w = 1.5 - Math.abs(lat); if (w > 0) push += -Math.sign(lat || 1) * w * (1 - a / look); }); this.yaw += clamp(push, -1.2, 1.2) * dt * .9; }
  updatePose(dt, i) {
    const s = this.pose, sp = this.speed; const vl = V(this.v.x, 0, this.v.z); const want = sp > 1.2 ? vl.normalize() : this.fwd(); if (Math.abs(i.steer) > .05 && !this.air) want.applyAxisAngle(UP, -i.steer * .35); want.y = this.air ? -.25 : -.12 - this.n.y * .0; this.look.lerp(want, 1 - Math.exp(-dt * 6)); if (i.lookYaw) { /* free look */ }
    const L = this.look.clone(); if (i.lookYaw || i.lookPitch) { L.applyAxisAngle(UP, -(i.lookYaw || 0)); L.y += i.lookPitch || 0; }
    const gear = this.gear; if (this.fallT > 0) { const t = this.fallT / this.fallDur, k = Math.min(1, t * 1.35); const e = 1 - (1 - k) * (1 - k); poseFall(s, { p: this.p, f: this.fwd(), n: this.n, axis: this.fallAx, spin: -Math.PI * 2 * e * (1), t: this.fallT, limp: 1 - k, gear }); return s; }
    const m = { p: this.p, f: this.fwd(), n: this.air ? V(0, 1, 0).lerp(this.n, .5).normalize() : this.n, lean: this.lean, edge: this.edge, crouch: this.crouch, twist: this.twist, wedge: this.wedge, tuck: this.tuck, air: this.airA > .5 && this.air ? this.airA : this.air ? this.airA : 0, plant: this.plant, skate: this.skate, phase: this.air ? this.airT * 6 : this.phase, look: L, lookFixed: !!(i.lookYaw), breath: this.breath, gnd: this.air ? null : this.fg, sink: this.sink, sw: this.sw, idle: this.idle, grab: this.grab, pitch: this.pitch, goofy: this.goofy, flow: this.flow, unstrap: this.unstrap, sway: 0 };
    gear === 'board' ? poseBoard(s, m) : poseSki(s, m); return s;
  }
}
export { damp, wrap };
