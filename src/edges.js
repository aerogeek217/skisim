// Where the run is: slim poles down both sides in the run's color, the way European resorts do it. Going down, the ones on your right have orange tops and the ones on your left have yellow-green tops.
// And if you wander off into the woods, a small arrow points you back, once, and then leaves you alone.
import * as THREE from 'three';
import { clamp, sstep, inside } from './mountain.js';
import { Geo, Inst, K } from './kit.js';
import { Line } from './nav.js';
import { RATE } from './paint.js';
const GAP = 25, CELL = 80, V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
// a pole with a round plate near the top, facing up the hill, and a bright tip: orange on your right, yellow-green on your left
const poleGeo = right => { const g = new Geo(), c = '#ffff00', y = 1.50; g.rod([0, -.6, 0], [0, 1.76, 0], .046, .042, c, K.paint, 8); g.rod([0, 1.74, 0], [0, 2.26, 0], .058, .058, right ? '#ff6a10' : '#d6ee1c', K.gloss, 10, true); g.rod([0, y, .044], [0, y, .062], .235, .235, '#f4f1e8', K.gloss, 20, true); g.rod([0, y, .054], [0, y, .068], .19, .19, c, K.paint, 20, true); return g; };
const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
export class Edges {
  constructor(g, w) { this.g = g; this.I = [0, 1].map(r => new Inst(w, poleGeo(r), 420)); this.R = []; this.cells = new Map(); this.L = []; this.lx = 1e9; this.lz = 0; this.bent = new Map(); this.off = 0; this.on = 0; this.rest = 0; this.chk = 0; this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.ax = V(); this.build(); }
  build() {
    const g = this.g, m = g.m, R = this.R; for (const r of m.info.runs) {
      if (r.pts.length < 2) continue; if (r.a) { const X = r.pts.map(p => p[0]), Z = r.pts.map(p => p[1]); R.push({ a: 1, n: r.n, p: r.pts, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }); continue; }
      const up = m.coarse(...r.pts[0]) < m.coarse(...r.pts[r.pts.length - 1]), line = new Line(up ? [...r.pts].reverse() : r.pts); if (line.len < 70) continue; const E = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let d = 0; d <= line.len; d += GAP) { const a = line.at(d), f = line.dir(d), gr = m.mask('groom', a[0], a[1]) > .6, at = o => [a[0] - f[1] * o, a[1] + f[0] * o], ok = o => { const q = at(o); return m.mask('dens', ...q) < .17 && !(gr && m.mask('groom', ...q) < .35); };
        // the mapped line isn't always down the middle, so look for the clearing it belongs to
        let c = null; for (let o = 0; o <= 15 && c === null; o += 1.5) for (const k of [o, -o]) if (c === null && ok(k) && ok(k + 1.5) && ok(k - 1.5)) c = k; const W = [2, 2]; if (c !== null) for (const s of [0, 1]) { const e = s ? 1 : -1; let o = c; while (Math.abs(o - c) < 42 && ok(o + e * 1.5)) o += e * 1.5; W[s] = Math.abs(o - c) >= 41 && !gr ? 16 : Math.min(30, e * o + (gr ? .4 : 0)); } E.push(W); x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]); }
      R.push({ n: r.n, d: r.d, line, E, x0: x0 - 46, x1: x1 + 46, z0: z0 - 46, z1: z1 + 46 }); }
    // nobody wants a pole in the lift line, or right where people get on and off
    const busy = (x, z) => g.lifts.lanes.some(l => l.some((q, i) => { const p = l[Math.max(0, i - 1)], X = q[0] - p[0], Z = q[1] - p[1], t = clamp(((x - p[0]) * X + (z - p[1]) * Z) / (X * X + Z * Z || 1), 0, 1); return Math.hypot(p[0] + X * t - x, p[1] + Z * t - z) < 7; })) || g.lifts.list.some(L => [L.pts[0], L.pts[L.pts.length - 1]].some(q => Math.hypot(q[0] - x, q[1] - z) < 17));
    let n = 0; for (const r of R) if (!r.a) { const c = lin(RATE[r.d] || RATE[0]); for (let i = 0; i < r.E.length; i++) { const d = i * GAP, a = r.line.at(d), f = r.line.dir(d), [l, k] = r.E[i]; if (l + k < 6.5) continue; for (const s of [0, 1]) { const o = s ? k : -l, x = a[0] - f[1] * o, z = a[1] + f[0] * o; if (m.mask('road', x, z) > .3 || this.hit(x, z, r, -2) || (g.cells.get(Math.floor(x / 64) + ',' + Math.floor(z / 64)) || []).some(q => Math.hypot(q.x - x, q.z - z) < (q.r || q.R || 0) + 2.2) || g.nav.by.has(g.nav.cell(x, z)) || busy(x, z)) continue; const q = key(x, z); let L = this.cells.get(q); if (!L) this.cells.set(q, L = []); if (L.some(p => Math.hypot(p.x - x, p.z - z) < 9)) continue; L.push({ i: n++, x, z, y: m.height(x, z), s, c, a: Math.atan2(-f[0], -f[1]) }); } } } this.n = n;
  }
  // the run this spot is on, if any. w: how far past the edge still counts
  hit(x, z, not, w = 0) { for (const r of this.R) { if (r === not || x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; if (r.a) { if (!not && inside(r.p, x, z)) return r; continue; } const [d, o] = r.line.nearest(x, z, 0, 1e9), e = r.E[clamp(Math.round(d / GAP), 0, r.E.length - 1)]; if (o < Math.max(not ? 6 : 0, Math.max(e[0], e[1]) + w)) return r; } return null; }
  // the nearest bit of a run you can reach without climbing
  back(p) { let b = null, bd = 420; const m = this.g.m; for (const r of this.R) { if (r.a || x_(p, r) > bd) continue; for (let d = 0; d <= r.line.len; d += 15) { const a = r.line.at(d), D = Math.hypot(a[0] - p.x, a[1] - p.z); if (D < bd && m.coarse(a[0], a[1]) < p.y + 1.5) { bd = D; b = { r, d }; } } } return b; }
  update(dt, cam) {
    const g = this.g, S = g.set.marks, I = this.I, m = g.m; for (const i of I) i.begin(); if (S !== 'none') {
      if (Math.hypot(cam.x - this.lx, cam.z - this.lz) > 14) { this.lx = cam.x; this.lz = cam.z; const far = g.w.q?.detail > .7 ? 330 : 230, n = Math.ceil(far / CELL), L = this.L = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of this.cells.get(key(cam.x + i * CELL, cam.z + j * CELL)) || []) { const D = Math.hypot(p.x - cam.x, p.z - cam.z); if (D < far) L.push([p, D, far]); } L.sort((a, b) => a[1] - b[1]); if (L.length > 400) L.length = 400; }
      const pl = g.pl, P = pl.p, go = !g.rides.on && dt > 0 && pl.speed > 2 && !g.rp; for (const [p, D, far] of this.L) { const q = this.q.setFromAxisAngle(UP, p.a); if (go && D < 40) { const X = p.x - P.x, Z = p.z - P.z; if (X * X + Z * Z < (pl.wide ? 2.4 : .3) && P.y < p.y + 1.8 && !(this.bent.get(p.i)?.t < .3)) { this.bent.set(p.i, { t: 0, yaw: Math.atan2(pl.v.x, -pl.v.z), a: Math.min(1.35, .5 + pl.speed * .07) }); g.audio.sfx('cl', { at: { x: p.x, y: p.y + 1, z: p.z }, g: .16, r: 1.9 }); } } const b = this.bent.get(p.i); if (b) { b.t += dt; const a = b.a * Math.exp(-b.t * 1.9) * Math.cos(b.t * 9); if (b.t > 2.6) this.bent.delete(p.i); q.premultiply(this.q2.setFromAxisAngle(this.ax.set(-Math.cos(b.yaw), 0, -Math.sin(b.yaw)), a)); } I[p.s].add(p, q, (1 + .3 * sstep(20, 80, D) + .8 * sstep(80, 260, D)) * (1 - sstep(far - 30, far, D) * .9), ...p.c); if (D < 95) g.glows.add({ x: p.x, y: p.y + 2.02, z: p.z }, .10, p.s ? [1.5, .55, .08] : [.85, 1.05, .15], .35); }
    } for (const i of I) i.end(); if (dt > 0) this.nudge(dt);
  }
  nudge(dt) {
    const g = this.g, pl = g.pl, p = pl.p, S = g.set.marks; if (S !== 'all') { this.N = null; return; }
    if (g.rides.on || g.guide || g.finder || g.drive.on || g.ball.on || g.watch || g.rp || g.opening || g.fx || pl.fallT > 0 || g.crash.on) { this.N = null; this.off = this.on = 0; return; }
    if ((this.chk -= dt) < 0) { this.chk = .3; this.lost = !this.hit(p.x, p.z, null, 7) && !g.lifts.list.some(L => [L.pts[0], L.pts[L.pts.length - 1]].some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < 60)) && p.y > g.low + 8; } if (!this.lost) { this.off = this.on = this.rest = this.told = 0; this.N = null; return; }
    this.off += dt; this.rest = pl.speed < 1 ? this.rest + dt : 0; if (!this.N) { if (this.off > 4 && !this.told || this.rest > 3.5) { const b = this.back(p); this.told = 1; this.rest = -1e3; if (b) { this.N = b; this.on = 0; } } } else { this.on += dt; const L = this.N.r.line, [d] = L.nearest(p.x, p.z, 0, 1e9), a = L.at(d + 14); if (m_(g, a) > p.y + 3 && (this.re = (this.re || 0) + dt) > 1) { this.re = 0; this.N = this.back(p) || this.N; } if (this.on > 8 && pl.speed > 1) { this.N = null; } }
    if (this.off > 45) { this.told = 0; this.off = 5 - 1e-3; }
  }
  // what the arrow should say
  get arrow() { const N = this.N; if (!N) return null; const p = this.g.pl.p, L = N.r.line, [d, o] = L.nearest(p.x, p.z, 0, 1e9), a = L.at(d + Math.min(40, 8 + o * .5)); return { n: N.r.n || 'Back to the run', x: a[0], z: a[1], D: o }; }
}
const m_ = (g, a) => g.m.coarse(a[0], a[1]), x_ = (p, r) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.z0 - p.z, 0, p.z - r.z1));
