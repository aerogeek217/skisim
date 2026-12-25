// Rails and boxes in the terrain parks. Each one starts with a little snow ramp, so you can just ride up and slide.
import * as THREE from 'three';
import { Geo, K, addStatic } from './kit.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v, a, b) => v < a ? a : v > b ? b : v;
const WL = 3.6;   // how long the ramp is
// n: what it's called. len, hw: half as wide as the part you stand on, h(t): height above the slope from start to end
const KIND = {
  box: { n: 'box', len: 8, hw: .26, h: () => .40, c: ['#1f5fa8', '#f2f4f6'] },
  flat: { n: 'rail', len: 9, hw: .06, h: () => .48, c: ['#e0662a'] },
  rainbow: { n: 'rainbow rail', len: 8.5, hw: .07, h: t => .40 + .95 * Math.sin(t * Math.PI), c: ['#e8b33a'] },
  wide: { n: 'wide box', len: 7, hw: .55, h: () => .36, c: ['#b3241c', '#f2f4f6'] },
  kink: { n: 'kinked rail', len: 11.5, hw: .06, h: t => .48 + (t < .34 ? t * 1.6 : t < .67 ? .544 - (t - .34) * 1.65 : (t - .67) * .6), c: ['#2f8a5a'] },
  long: { n: 'long box', len: 14, hw: .20, h: () => .42, c: ['#26282c', '#e8b33a'] },
  arch: { n: 'rainbow box', len: 9, hw: .28, h: t => .36 + .75 * Math.sin(t * Math.PI), c: ['#6a3d9a', '#f2f4f6'] },
  twin: { n: 'double rail', len: 10, hw: .16, h: () => .46, c: ['#c8c9cc'] },
};
const ORDER = ['box', 'flat', 'rainbow', 'wide', 'kink', 'twin', 'long', 'arch'];
export class Park {
  constructor(w, mt, forest) {
    this.m = mt; this.list = []; const g = new Geo(); let n = 0;
    for (const pk of mt.info.parks || []) {
      const P = pk.pts, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = cum[cum.length - 1], at = d => { let i = 1; while (i < P.length - 1 && cum[i] < d) i++; const a = P[i - 1], b = P[i], l = cum[i] - cum[i - 1] || 1, t = (d - cum[i - 1]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const spots = [[14, -4.6], [16, 4.6]]; for (let d = 55; d < len; d += 95) for (const o of [38, 64]) spots.push([d + o, -7.2], [d + o + 2, 7.2]);
      for (const [d, side] of spots) { if (d + 22 > len) continue; const k = ORDER[n % ORDER.length], q = KIND[k], [x0, z0, ux, uz] = at(d), x = x0 - uz * side, z = z0 + ux * side; if (this.clear(x, z, ux, uz, q.len + WL, forest)) { this.make(g, k, q, x, z, ux, uz, pk.n); n++; } }
    }
    if (this.list.length) addStatic(w, g);
  }
  clear(x, z, ux, uz, L, forest) { const m = this.m; let ok = true; for (let s = -6; s < L + 14; s += 3) { const a = x + ux * s, b = z + uz * s; forest.around(a, b, 3, () => { ok = false; }); } if (!ok) return false; const g0 = m.height(x, z), g1 = m.height(x + ux * L, z + uz * L); return g0 - g1 > .25 && g0 - g1 < L * .55 && !this.list.some(r => Math.hypot(r.x - x, r.z - z) < 7); }
  make(g, k, q, x, z, ux, uz, park) {
    const m = this.m, L = q.len + WL, H = (s, l = 0) => m.height(x + ux * s - uz * l, z + uz * s + ux * l), n = Math.ceil(q.len / .5), a = H(WL), b = H(L); let up = 0; const ys = []; for (let i = 0; i <= n; i++) { const t = i / n, y = a + (b - a) * t + q.h(t); ys.push(y); up = Math.max(up, H(WL + q.len * t) + .24 - y); } for (let i = 0; i <= n; i++) ys[i] += up;
    const r = { k, n: q.n, park, box: q.hw > .1 && k !== 'twin', x, z, ux, uz, hw: q.hw, len: L, wl: WL, y0: H(0), ys, st: q.len / n, cx: x + ux * L / 2, cz: z + uz * L / 2, yaw: Math.atan2(ux, -uz) }; this.list.push(r); const pt = (s, l, y) => [x + ux * s - uz * l, y, z + uz * s + ux * l], top = i => ys[i], S = i => WL + i * r.st, C = q.c;
    // the snow ramp
    const hw = Math.max(.75, q.hw + .45), o = hw + 1, ease = t => t * t * (3 - 2 * t); g.surf((u, v) => { const e = u > .92, s = e ? WL - .02 + (u - .92) * 1.6 : -.6 + (WL + .58) * u / .92, t = cl(s / WL, 0, 1), l = (1 - v * 2) * o, lo = H(s, l) - .07, k = ease(cl((o - Math.abs(l)) / 1.05, 0, 1)) * (e ? 1 - ease((u - .92) / .08) : 1); return pt(s, l, lo + Math.max(0, r.y0 + (ys[0] - .05 - r.y0) * (t * .72 + t * t * .28) - lo) * k); }, 26, 18, '#ffffff', K.snow);
    // the part you slide on
    const rail = (l, dy, rad, c, kd) => g.tube(ys.map((y, i) => pt(S(i), l, y + dy)), rad, c, kd, 10), post = (i, l, rad = .035) => { const s = S(i), p = pt(s, l, 0); g.rod([p[0], H(s, l) - .3, p[2]], [p[0], top(i) - .05, p[2]], rad, rad, '#3a3d42', K.steel, 8); };
    if (r.box) {
      const w2 = q.hw; for (let i = 0; i < n; i++) { const s0 = S(i), s1 = S(i + 1), y0 = top(i), y1 = top(i + 1), st = (i >> 1) & 1; g.quad(pt(s0, -w2, y0), pt(s1, -w2, y1), pt(s1, w2, y1), pt(s0, w2, y0), st && C[1] ? C[1] : C[0], K.gloss); for (const e of [-1, 1]) { const A = pt(s0, e * (w2 - .02), y0), B = pt(s1, e * (w2 - .02), y1), D = pt(s1, e * (w2 - .02), H(s1, e * w2) - .25), E = pt(s0, e * (w2 - .02), H(s0, e * w2) - .25); e < 0 ? g.quad(E, D, B, A, C[0], K.boards) : g.quad(A, B, D, E, C[0], K.boards); } } for (const e of [-1, 1]) rail(e * w2, -.012, .028, '#b9bcc0', K.alu); for (const [i, f] of [[0, 1], [n, 0]]) { const s = S(i), y = top(i), G = H(s) - .25, q4 = [pt(s, -w2, y), pt(s, -w2, G), pt(s, w2, G), pt(s, w2, y)]; f ? g.quad(...q4, C[0], K.boards) : g.quad(...q4.reverse(), C[0], K.boards); }
    } else if (k === 'twin') { for (const e of [-1, 1]) rail(e * .15, -.045, .045, C[0], K.alu); for (let i = 1; i < n; i += 4) { for (const e of [-1, 1]) post(i, e * .15); g.rod(pt(S(i), -.15, top(i) - .07), pt(S(i), .15, top(i) - .07), .02, .02, '#3a3d42', K.steel, 6); } }
    else { rail(0, -.055, .055, C[0], K.gloss); const lo = ys.map((y, i) => pt(S(i), 0, Math.max(H(S(i)) + .02, y - .34))); g.tube(lo, .026, C[0], K.gloss, 6); for (let i = 1; i < n; i += 3) { post(i, 0); const s = S(i), h = H(s); g.rod(pt(s, -.42, h + .02), pt(s, .42, h + .02), .03, .03, '#3a3d42', K.steel, 6); } }
  }
}
// how high it is s metres along, and how steep
export const railY = (r, s) => { if (s < r.wl) { const t = Math.max(0, s / r.wl); return r.y0 + (r.ys[0] - r.y0) * (t * .72 + t * t * .28); } const q = (s - r.wl) / r.st, i = Math.min(r.ys.length - 2, q | 0); return r.ys[i] + (r.ys[i + 1] - r.ys[i]) * Math.min(1, q - i); };
export const railUp = (r, s) => { const a = Math.max(0, s - .3), b = Math.min(r.len, s + .3); return (railY(r, b) - railY(r, a)) / (b - a); };
