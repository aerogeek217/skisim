// Finding a way down. Every spot on the mountain knows the easiest way to a given place.
import { clamp, sstep } from './mountain.js';
const R = 12;
export class Nav {
  constructor(mt) {
    this.m = mt; const N = mt.N, w = this.w = Math.floor(N.w * N.r / R), h = this.h = Math.floor(N.h * N.r / R); this.x0 = N.x; this.z0 = N.z; const n = w * h; this.H = new Float32Array(n); this.K = [0, 1, 2, 3].map(() => new Float32Array(n)); this.cache = new Map();
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { const x = N.x + (i + .5) * R, z = N.z + (j + .5) * R; this.H[o] = mt.lerp(N, x, z); }
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) {
      const x = N.x + (i + .5) * R, z = N.z + (j + .5) * R, s = mt.surface(x, z); let d = s.dens; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) d = Math.max(d, mt.mask('dens', x + a, z + b) * .8); let gr = s.groom; const i1 = Math.min(i + 1, w - 1), j1 = Math.min(j + 1, h - 1), i0 = Math.max(0, i - 1), j0 = Math.max(0, j - 1); const sl = Math.hypot(this.H[j * w + i1] - this.H[j * w + i0], this.H[j1 * w + i] - this.H[j0 * w + i]) / (2 * R);
      const edge = i < 6 || j < 6 || i > w - 7 || j > h - 7 ? 60 : 0; for (let k = 0; k < 4; k++) { const st = [.30, .42, .62, .9][k], tol = [5, 3.2, 1.1, .5][k]; this.K[k][o] = 1 + edge + d * d * [26, 22, 15, 9][k] + (1 - gr) * tol * .7 + s.mogul * tol * 1.3 + s.rock * 14 + s.road * 3.5 + Math.max(0, sl - st) * [60, 34, 14, 5][k]; }
    }
    for (const b of mt.info.bld) { const [x, z] = b.pts[0]; const c = this.cell(x, z); if (c >= 0) for (const K of this.K) K[c] += 18; }
  }
  cell(x, z) { const i = Math.floor((x - this.x0) / R), j = Math.floor((z - this.z0) / R); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  // cost-to-go to a point for a given ability (0 green .. 3 expert)
  field(tx, tz, lvl) { const g = this.fieldG(tx, tz, lvl); let r; do r = g.next(); while (!r.done); return r.value; }
  *fieldG(tx, tz, lvl) {
    let ops = 0; const key = [tx | 0, tz | 0, lvl].join(); let f = this.cache.get(key); if (f) return f; const { w, h, H } = this, K = this.K[lvl], n = w * h; const D = new Float32Array(n).fill(1e9), done = new Uint8Array(n); const c0 = this.cell(tx, tz); D[c0] = 0;
    // small binary heap
    let hp = [c0], hd = [0]; const push = (c, d) => { let i = hp.length; hp.push(c); hd.push(d); while (i) { const p = (i - 1) >> 1; if (hd[p] <= d) break; hp[i] = hp[p]; hd[i] = hd[p]; i = p; } hp[i] = c; hd[i] = d; }; const pop = () => { const r = hp[0], c = hp.pop(), d = hd.pop(); const m = hp.length; if (m) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= m) break; if (k + 1 < m && hd[k + 1] < hd[k]) k++; if (hd[k] >= d) break; hp[i] = hp[k]; hd[i] = hd[k]; i = k; } hp[i] = c; hd[i] = d; } return r; };
    const nb = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]) nb.push([a, b, Math.hypot(a, b) * R]);
    while (hp.length) { if ((++ops & 2047) === 0) yield; const c = pop(); if (done[c]) continue; done[c] = 1; const ci = c % w, cj = (c / w) | 0; for (const [a, b, l] of nb) { const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= w || j >= h) continue; const o = j * w + i; if (done[o]) continue; const dh = H[o] - H[c], g = dh / l; const e = D[c] + l * (K[o] + K[c]) * .5 * (g > .035 ? 1 : g > 0 ? 1.4 : 1.8) + (dh < 0 ? -dh * 34 : 0); if (e < D[o]) { D[o] = e; push(o, e); } } }
    if (this.cache.size > 14) this.cache.delete(this.cache.keys().next().value); this.cache.set(key, D); return D;
  }
  // a smooth line from here to there
  path(x, z, tx, tz, lvl = 1, max = 900) {
    const D = this.field(tx, tz, lvl), { w, h } = this; let c = this.cell(x, z); if (c < 0 || D[c] >= 1e9) return null; const pts = [[x, z]]; let i = c % w, j = (c / w) | 0; const cost = D[c];
    for (let k = 0; k < max && D[c] > 0; k++) { let b = c, bd = D[c], bi = i, bj = j; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { if (!u && !v || (Math.abs(u) === 2 && Math.abs(v) !== 1) || (Math.abs(v) === 2 && Math.abs(u) !== 1)) continue; const p = i + u, q = j + v; if (p < 0 || q < 0 || p >= w || q >= h) continue; const o = q * w + p; if (D[o] < bd) { bd = D[o]; b = o; bi = p; bj = q; } } if (b === c) break; c = b; i = bi; j = bj; pts.push([this.x0 + (i + .5) * R, this.z0 + (j + .5) * R]); }
    pts.push([tx, tz]); for (let s = 0; s < 6; s++) for (let k = 1; k < pts.length - 1; k++) { pts[k] = [(pts[k - 1][0] + pts[k][0] * 2 + pts[k + 1][0]) / 4, (pts[k - 1][1] + pts[k][1] * 2 + pts[k + 1][1]) / 4]; } pts.cost = cost; return pts;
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
  drive(pl, dt) {
    const l = this.l, [d, off] = l.nearest(pl.p.x, pl.p.z, this.d); this.d = d; const sp = Math.max(pl.speed, 1), P = this.o.period * clamp(sp / 9, .55, 1.3); this.ph += pl.speed * dt / P * 6.283; const dn = l.at(d + 14), dens = pl.m.mask('dens', dn[0], dn[1]), gr = pl.m.mask('groom', dn[0], dn[1]); const open = clamp(1 - dens * 3, 0, 1) * sstep(2.5, 6, sp); const w = this.o.width * open * (.45 + .55 * gr) * clamp(1 - (off - 4) / 10, 0, 1); const look = 5 + sp * 1.05, t = l.at(d + look), dr = l.dir(d + look), a = Math.sin(this.ph) * w; const tx = t[0] - dr[1] * a, tz = t[1] + dr[0] * a;
    let e = Math.atan2(tx - pl.p.x, -(tz - pl.p.z)) - pl.yaw; while (e > Math.PI) e -= 6.2832; while (e < -Math.PI) e += 6.2832; const rem = l.len - d, hs = [5, 25].reduce((q, k) => { const u = l.at(d + k), g = l.at(d + k + 14); return Math.min(q, 1); }, 1); const tgt = Math.min(this.o.speed, 2 + rem * .22) * (off > 10 ? .6 : 1) * (1 - .35 * dens); const over = pl.speed - tgt; const slope = (pl.m.coarse(pl.p.x, pl.p.z) - pl.m.coarse(tx, tz)) / look; return { steer: clamp(e * 1.9, -1, 1), brake: over > .5 ? clamp((over - .5) / 4, 0, .75) : 0, go: pl.speed < Math.min(tgt, 4.6) && slope < .1 ? 1 : pl.speed < tgt - 4 && slope < .14 ? .6 : 0, jump: false, any: 1, done: rem < 9, off, lost: off > 26 };
  }
}
