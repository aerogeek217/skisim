// Finding a way down. Every spot on the mountain knows the easiest way to a given place.
import { clamp, sstep, isLift, inside } from './mountain.js';
import { core } from './trees.js';
const R = 12, STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), meet = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
export class Nav {
  constructor(mt) {
    this.m = mt; const N = mt.N, w = this.w = Math.floor(N.w * N.r / R), h = this.h = Math.floor(N.h * N.r / R); this.x0 = N.x; this.z0 = N.z; const n = w * h; this.H = new Float32Array(n); this.K = [0, 1, 2, 3].map(() => new Float32Array(n)); this.cache = new Map();
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { const x = N.x + (i + .5) * R, z = N.z + (j + .5) * R; this.H[o] = mt.lerp(N, x, z); }
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) {
      const x = N.x + (i + .5) * R, z = N.z + (j + .5) * R, s = mt.surface(x, z); let d = s.dens; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) d = Math.max(d, mt.mask('dens', x + a, z + b) * .8); let gr = s.groom; const i1 = Math.min(i + 1, w - 1), j1 = Math.min(j + 1, h - 1), i0 = Math.max(0, i - 1), j0 = Math.max(0, j - 1); const sl = Math.hypot(this.H[j * w + i1] - this.H[j * w + i0], this.H[j1 * w + i] - this.H[j0 * w + i]) / (2 * R);
      const edge = i < 6 || j < 6 || i > w - 7 || j > h - 7 ? 60 : 0; for (let k = 0; k < 4; k++) { const st = [.30, .42, .62, .9][k], tol = [5, 3.2, 1.1, .5][k]; this.K[k][o] = 1 + edge + d * d * [26, 22, 15, 9][k] + (1 - gr) * tol * .7 + s.mogul * tol * 1.3 + s.rock * 14 + s.road * 3.5 + Math.max(0, sl - st) * [60, 34, 14, 5][k]; }
    }
    this.walls();
  }
  // Buildings are solid. Each wall is kept a little outside the real one, and every step between cells that would cross one is ruled out.
  walls() {
    const { w, h } = this, by = this.by = new Map(); this.shut = new Uint16Array(w * h); this.inn = new Uint8Array(w * h);
    for (const b of this.m.info.bld) { if (b.k === 'roof' || b.pts.length < 3 || isLift(b)) continue; let cx = 0, cz = 0; for (const [x, z] of b.pts) { cx += x / b.pts.length; cz += z / b.pts.length; } const q = b.pts.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz) || 1, k = 1 + 2 / l; return [cx + (x - cx) * k, cz + (z - cz) * k]; }), X = q.map(p => p[0]), Z = q.map(p => p[1]), B = { q, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) };
      for (let j = Math.floor((B.z0 - this.z0) / R) - 1; j <= Math.floor((B.z1 - this.z0) / R) + 1; j++) for (let i = Math.floor((B.x0 - this.x0) / R) - 1; i <= Math.floor((B.x1 - this.x0) / R) + 1; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue; const c = j * w + i; by.has(c) ? by.get(c).push(B) : by.set(c, [B]); if (inside(q, this.x0 + (i + .5) * R, this.z0 + (j + .5) * R)) this.inn[c] = 1; } }
    for (const c of by.keys()) { if (this.inn[c]) { for (const K of this.K) K[c] += 60; continue; } const i = c % w, j = (c / w) | 0, a = this.mid(i, j); for (let k = 0; k < 16; k++) { const u = i + STEPS[k][0], v = j + STEPS[k][1]; if (u < 0 || v < 0 || u >= w || v >= h || this.inn[v * w + u]) continue; if (!this.free(a, this.mid(u, v))) this.shut[c] |= 1 << k; } }
  }
  mid(i, j) { return [this.x0 + (i + .5) * R, this.z0 + (j + .5) * R]; }
  // can you go straight from a to b without meeting a wall? (for short hops)
  free(a, b) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / R)); let last = null; for (let k = 0; k <= n; k++) { const l = this.by.get(this.cell(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); if (!l || l === last) continue; last = l; for (const B of l) { if (Math.max(a[0], b[0]) < B.x0 || Math.min(a[0], b[0]) > B.x1 || Math.max(a[1], b[1]) < B.z0 || Math.min(a[1], b[1]) > B.z1) continue; const q = B.q; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (meet(a, b, q[j], q[i])) return false; } } return true; }
  cell(x, z) { const i = Math.floor((x - this.x0) / R), j = Math.floor((z - this.z0) / R); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  // cost-to-go to a point for a given ability (0 green .. 3 expert)
  field(tx, tz, lvl) { const g = this.fieldG(tx, tz, lvl); let r; do r = g.next(); while (!r.done); return r.value; }
  *fieldG(tx, tz, lvl) {
    let ops = 0; const key = [tx | 0, tz | 0, lvl].join(); let f = this.cache.get(key); if (f) return f; const { w, h, H } = this, K = this.K[lvl], n = w * h; const D = new Float32Array(n).fill(1e9), done = new Uint8Array(n); const c0 = this.cell(tx, tz); D[c0] = 0;
    // small binary heap
    let hp = [c0], hd = [0]; const push = (c, d) => { let i = hp.length; hp.push(c); hd.push(d); while (i) { const p = (i - 1) >> 1; if (hd[p] <= d) break; hp[i] = hp[p]; hd[i] = hd[p]; i = p; } hp[i] = c; hd[i] = d; }; const pop = () => { const r = hp[0], c = hp.pop(), d = hd.pop(); const m = hp.length; if (m) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= m) break; if (k + 1 < m && hd[k + 1] < hd[k]) k++; if (hd[k] >= d) break; hp[i] = hp[k]; hd[i] = hd[k]; i = k; } hp[i] = c; hd[i] = d; } return r; };
    const nb = STEPS.map(([a, b], k) => [a, b, Math.hypot(a, b) * R, 1 << k]);
    while (hp.length) { if ((++ops & 2047) === 0) yield; const c = pop(); if (done[c]) continue; done[c] = 1; const ci = c % w, cj = (c / w) | 0, no = this.shut[c]; for (const [a, b, l, bit] of nb) { if (no & bit) continue; const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= w || j >= h) continue; const o = j * w + i; if (done[o]) continue; const dh = H[o] - H[c], g = dh / l; const e = D[c] + l * (K[o] + K[c]) * .5 * (g > .035 ? 1 : g > 0 ? 1.4 : 1.8) + (dh < 0 ? -dh * 34 : 0); if (e < D[o]) { D[o] = e; push(o, e); } } }
    if (this.cache.size > 14) this.cache.delete(this.cache.keys().next().value); this.cache.set(key, D); return D;
  }
  // a smooth line from here to there
  path(x, z, tx, tz, lvl = 1, max = 900) {
    const D = this.field(tx, tz, lvl), { w, h } = this; let c = this.cell(x, z); if (c < 0 || D[c] >= 1e9) return null; const pts = [[x, z]]; let i = c % w, j = (c / w) | 0; if (this.by.has(c)) pts.push(this.mid(i, j)); const cost = D[c];
    for (let k = 0; k < max && D[c] > 0; k++) { let b = c, bd = D[c], bi = i, bj = j; for (let q = 0; q < 16; q++) { if (this.shut[c] >> q & 1) continue; const p = i + STEPS[q][0], r = j + STEPS[q][1]; if (p < 0 || r < 0 || p >= w || r >= h) continue; const o = r * w + p; if (D[o] < bd) { bd = D[o]; b = o; bi = p; bj = r; } } if (b === c) break; c = b; i = bi; j = bj; pts.push([this.x0 + (i + .5) * R, this.z0 + (j + .5) * R]); }
    pts.push([tx, tz]); for (let s = 0; s < 6; s++) for (let k = 1; k < pts.length - 1; k++) { const a = pts[k - 1], b = pts[k + 1], q = [(a[0] + pts[k][0] * 2 + b[0]) / 4, (a[1] + pts[k][1] * 2 + b[1]) / 4]; if (this.by.has(this.cell(...pts[k])) && !(this.free(a, q) && this.free(q, b))) continue; pts[k] = q; } pts.cost = cost; return pts;
  }
}
// follows a line with easy, rounded turns
export class Line {
  constructor(pts) { this.p = pts; const s = this.s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.len = s[s.length - 1]; this.k = 0; }
  at(d) { const s = this.s, p = this.p; d = clamp(d, 0, this.len); let k = this.k; if (s[k] > d) k = 0; while (k < s.length - 2 && s[k + 1] < d) k++; this.k = k; const t = (d - s[k]) / Math.max(1e-6, s[k + 1] - s[k]); return [p[k][0] + (p[k + 1][0] - p[k][0]) * t, p[k][1] + (p[k + 1][1] - p[k][1]) * t]; }
  dir(d) { const a = this.at(d - 6), b = this.at(d + 6), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  nearest(x, z, from = 0, span = 90) { let best = 1e9, bd = from; const s = this.s, p = this.p; for (let i = 0; i < p.length - 1; i++) { if (s[i + 1] < from - 20 || s[i] > from + span) continue; const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], L = dx * dx + dz * dz || 1, t = clamp(((x - p[i][0]) * dx + (z - p[i][1]) * dz) / L, 0, 1), d = Math.hypot(x - p[i][0] - dx * t, z - p[i][1] - dz * t); if (d < best) { best = d; bd = s[i] + Math.sqrt(L) * t; } } return [bd, best]; }
}
export class Pilot {
  constructor(line, o = {}) { this.l = line; this.d = 0; this.ph = 0; this.o = Object.assign({ width: 7, period: 46, speed: 11 }, o); }
  // look down a fan of directions and take the clearest one that still goes roughly the right way
  dodge(pl, e, sp, off, round) {
    const look = clamp(5 + sp * 1.7, 8, 30), p = pl.p, T = this.near ||= []; T.length = 0; pl.forest?.around(p.x + Math.sin(pl.yaw) * look * .5, p.z - Math.cos(pl.yaw) * look * .5, look * .75, (x, z, h, k) => T.push(x - p.x, z - p.z, core(k, h))); const W = [], nT = T.length; for (const o of pl.solids || []) { if (o.r) { if (Math.abs(o.x - p.x) < look && Math.abs(o.z - p.z) < look) T.push(o.x - p.x, o.z - p.z, o.r); } else if (Math.abs(o.x - p.x) < look + o.R && Math.abs(o.z - p.z) < look + o.R) { W.push(o.pts); /* and keep clear of the corners */ for (const q of o.pts) if (Math.abs(q[0] - p.x) < look && Math.abs(q[1] - p.z) < look) T.push(q[0] - p.x, q[1] - p.z, .4); } } for (const o of pl.parked || []) if (Math.abs(o.p.x - p.x) < look && Math.abs(o.p.z - p.z) < look) for (const [a, h] of o.hull) T.push(o.p.x - Math.sin(o.yaw) * a - p.x, o.p.z + Math.cos(o.yaw) * a - p.z, h); if (!T.length && !W.length) return { e, room: 99, thick: 0 };
    let best = e, low = 1e9, room = 99; for (let i = -10; i <= 10; i++) { const o = i ? i * (round ? .31 : .1) : clamp(e, -1, 1), s = Math.sin(pl.yaw + o), c = -Math.cos(pl.yaw + o); let cost = round ? Math.abs(Math.atan2(Math.sin(o - e), Math.cos(o - e))) * .8 : Math.abs(o - e) * (1.1 + clamp(off - 5, 0, 12) * .25) + Math.abs(o) * .25, r = 99; for (let j = 0; j < T.length; j += 3) { const a = T[j] * s + T[j + 1] * c; if (a < -.3 || a > look) continue; const gap = Math.abs(T[j + 1] * s - T[j] * c) - T[j + 2] - .35; if (gap < .3) r = Math.min(r, a); if (gap < 1.1) cost += (1.1 - Math.max(gap, 0)) * 7 * (1.05 - a / look); } for (const q of W) for (let u = 0, v = q.length - 1; u < q.length; v = u++) { const x1 = q[v][0] - p.x, z1 = q[v][1] - p.z, ex = q[u][0] - q[v][0], ez = q[u][1] - q[v][1], k = s * ez - c * ex; if (Math.abs(k) < 1e-6) continue; const a = (x1 * ez - z1 * ex) / k, t = (x1 * c - z1 * s) / k; if (a > 0 && a < look && t > -.02 && t < 1.02) { r = Math.min(r, a); cost += 9 * (1.05 - a / look); } } if (round && r < 5) cost += (5 - r) * 6; if (cost < low) { low = cost; best = o; room = r; } } return { e: best, room, thick: Math.min(1, nT / 3 / (look * look * .03)) };
  }
  drive(pl, dt) {
    const l = this.l, [d, off] = l.nearest(pl.p.x, pl.p.z, this.d); this.d = d; const sp = Math.max(pl.speed, 1), P = this.o.period * clamp(sp / 9, .55, 1.3); this.ph += pl.speed * dt / P * 6.283; const dn = l.at(d + 14), dens = pl.m.mask('dens', dn[0], dn[1]), gr = pl.m.mask('groom', dn[0], dn[1]); const open = clamp(1 - dens * 3, 0, 1) * sstep(2.5, 6, sp); const w = this.o.width * open * (.45 + .55 * gr) * clamp(1 - (off - 4) / 10, 0, 1); const look = 5 + sp * 1.05, t = l.at(d + look), dr = l.dir(d + look), a = Math.sin(this.ph) * w; const tx = t[0] - dr[1] * a, tz = t[1] + dr[0] * a;
    let e = Math.atan2(tx - pl.p.x, -(tz - pl.p.z)) - pl.yaw; while (e > Math.PI) e -= 6.2832; while (e < -Math.PI) e += 6.2832; /* wedged against a building or a tree: look all the way round for a way out, and take it for a bit */ if (dt > 0) { this.st = pl.speed < 1.1 && !(pl.fallT > 0) ? (this.st || 0) + dt : Math.max(0, (this.st || 0) - dt); if (this.st > 1.8) { this.st = 0; this.out = 2.6; this.oy = pl.yaw + this.dodge(pl, e, 1, 0, 1).e; } } if (this.out > 0) { this.out -= dt; const q = Math.atan2(Math.sin(this.oy - pl.yaw), Math.cos(this.oy - pl.yaw)); return { steer: clamp(q * 2.2, -1, 1), brake: 0, go: Math.abs(q) < 1 ? 1 : 0, jump: false, any: 1, done: 0, off, lost: off > 26 }; }
    const c = this.dodge(pl, e, sp, off); e = c.e; const rem = l.len - d, tgt = Math.min(this.o.speed, 2 + rem * .22, 3.5 + c.room * .45) * (1 - .4 * c.thick) * (off > 10 ? .6 : 1) * (1 - .35 * dens); const over = pl.speed - tgt; const slope = (pl.m.coarse(pl.p.x, pl.p.z) - pl.m.coarse(tx, tz)) / look; return { steer: clamp(e * 1.9, -1, 1), brake: over > .5 ? clamp((over - .5) / 4, 0, .75) : 0, go: pl.speed < 1.4 || pl.speed < Math.min(tgt, 4.6) && slope < .1 ? 1 : pl.speed < tgt - 4 && slope < .14 ? .6 : 0, jump: false, any: 1, done: rem < 9, off, lost: off > 26 };
  }
}

// Where to put you when you pick a run: at the top, on the snow, with a clear way ahead. posts: signs and lift towers to keep out of the way of.
export function runStart(m, forest, r, posts = []) {
  const p = r.pts, fall = (x, z) => Math.atan2(m.coarse(x - 6, z) - m.coarse(x + 6, z), -(m.coarse(x, z - 6) - m.coarse(x, z + 6))), T = []; let best = null, low = 1e9;
  // how bad it is to stand at x,z looking along yaw; trees right in front matter most
  const gather = (x, z, R) => { T.length = 0; forest.around(x, z, R, (a, b) => T.push(a, b)); for (const o of posts) if (Math.abs(o.x - x) < R && Math.abs(o.z - z) < R) T.push(o.x, o.z); }, look = (x, z, yaw, cost) => { const s = Math.sin(yaw), c = -Math.cos(yaw); for (let i = 0; i < T.length; i += 2) { const dx = T[i] - x, dz = T[i + 1] - z, d = Math.hypot(dx, dz), a = dx * s + dz * c, w = Math.abs(dz * s - dx * c); if (d < 4) cost += (4 - d) * 12; if (a > 0 && a < 32 && w < 3.6) cost += (3.8 - w) * 9 * (1.15 - a / 32); if (a < 0 && a > -7 && w < 2.5) cost += 8; } if (cost < low) { low = cost; best = [x, z, yaw]; } };
  if (r.a) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = -1e9, bot = 1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); const h = m.coarse(x, z); top = Math.max(top, h); bot = Math.min(bot, h); }
    const g = Math.max(6, Math.sqrt((x1 - x0) * (z1 - z0) / 1600)); for (let z = z0 + g / 2; z < z1; z += g) for (let x = x0 + g / 2; x < x1; x += g) { if (!inside(p, x, z)) continue; const down = (top - m.coarse(x, z)) / Math.max(20, top - bot); if (down > .6) continue; const y = fall(x, z), sl = m.coarse(x, z) - m.coarse(x + Math.sin(y) * 10, z - Math.cos(y) * 10), base = down * 90 + 50 * m.mask('dens', x, z) + 60 * m.mask('rock', x, z) + 30 * m.mask('rock', x + Math.sin(y) * 14, z - Math.cos(y) * 14) + (sl < 1 ? 25 : 0); if (base > low) continue; gather(x, z, 33); for (const o of [0, -.3, .3, -.6, .6]) look(x, z, y + o, base + Math.abs(o) * 12); }
    if (best) return best;
  }
  const L = new Line(m.coarse(...p[p.length - 1]) > m.coarse(...p[0]) + 1 ? [...p].reverse() : p); let d = 0; while (d < Math.min(90, L.len * .3) && m.coarse(...L.at(d + 14)) > m.coarse(...L.at(d)) - .4) d += 5;
  for (let k = 0; k <= Math.min(40, L.len * .2); k += 5) for (const s of [0, -3, 3, -6, 6]) { const a = L.at(d + k), v = L.dir(d + k + 6), x = a[0] - v[1] * s, z = a[1] + v[0] * s, y = Math.atan2(v[0], -v[1]), base = k * .3 + Math.abs(s) * .8 + 50 * m.mask('dens', x, z) + 60 * m.mask('rock', x, z); if (base > low) continue; gather(x, z, 33); for (const o of [0, -.15, .15, -.3, .3, -.45, .45]) look(x, z, y + o, base + Math.abs(o) * 10 + (m.coarse(x + Math.sin(y + o) * 14, z - Math.cos(y + o) * 14) > m.coarse(x, z) ? 12 : 0)); }
  return best;
}
