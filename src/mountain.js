// Loads a mountain package and answers questions about the ground.
// World axes: x east, y up (real elevation in metres), z south. At Breckenridge the middle (0, 0) is the Peak 8 base.
import { R } from './resort.js';
import * as THREE from 'three';

async function inflate(u8) {
  const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// Shared repeating detail (64 m tile), in two layers. First: R moguls, G soft rolls, B wind ripples, A fine grain. Second: R clumps in skied-out snow, G a few ski tracks, B a lot of them (these run along the tile, which gets turned to face downhill).
// Some mapped buildings are really lift stations. The game builds its own, so these are left out.
export const isLift = b => !!b.lift || !!b.n && /SuperChair|Alpine Coaster/.test(b.n) && b.k !== 'transportation';
export const inside = (q, x, z) => { let k = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) k = !k; return k; };
export const DET_N = 512, DET_M = 64;
export const MOGUL_H = 0.86, ROLL_H = 0.16, SOFT_H = 1.15, CHOP_H = 0.2;
function makeDetail() {
  const N = DET_N, out = new Float32Array(N * N * 8), M = N * N * 4;
  let seed = 1234567; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const lattice = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd() * 2 - 1; return a; };
  const smp = (a, n, x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const i = x | 0, j = y | 0; let fx = x - i, fy = y - j; fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); const i1 = (i + 1) % n, j1 = (j + 1) % n; return (a[j * n + i] * (1 - fx) + a[j * n + i1] * fx) * (1 - fy) + (a[j1 * n + i] * (1 - fx) + a[j1 * n + i1] * fx) * fy; };
  const smp2 = (a, n, ny, x, y) => { x = ((x % n) + n) % n; y = ((y % ny) + ny) % ny; const i = x | 0, j = y | 0; let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const i1 = (i + 1) % n, j1 = (j + 1) % ny; return (a[j * n + i] * (1 - fx) + a[j * n + i1] * fx) * (1 - fy) + (a[j1 * n + i] * (1 - fx) + a[j1 * n + i1] * fx) * fy; };
  const L = [4, 7, 13, 26, 52, 104, 210].map(n => [lattice(n), n]);
  const fb = (u, v, k0, k1, g = .5) => { let s = 0, a = 1; for (let k = k0; k <= k1; k++) { s += a * smp(L[k][0], L[k][1], u * L[k][1], v * L[k][1]); a *= g; } return s; };
  // mogul centres: a jittered, staggered lattice that wraps
  const G = 16, cs = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) cs.push([(i + (j & 1) * .5 + (rnd() - .5) * .8) / G, (j + (rnd() - .5) * .8) / G, .74 + rnd() * .52]);
  const at = (i, j) => cs[((j + G) % G) * G + ((i + G) % G)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + .5) / N, v = (y + .5) / N, o = (y * N + x) * 4;
    const mu = u + .013 * fb(u, v, 1, 3), mv = v + .013 * fb(v, u, 1, 3), ci = Math.floor(mu * G), cj = Math.floor(mv * G); let f1 = 9, f2 = 9, w = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const c = at(ci + a, cj + b); let dx = mu - c[0], dy = mv - c[1]; dx -= Math.round(dx); dy -= Math.round(dy);
      const d = Math.hypot(dx, dy) * G / c[2]; if (d < f1) { f2 = f1; f1 = d; w = c[2]; } else if (d < f2) f2 = d;
    }
    // a round top, and a trough worn in wherever two of them meet
    out[o] = (clamp(1 - f1 * f1 * 1.55, -.2, 1) * .62 + sstep(0, .5, f2 - f1) * .38) * (.35 + w * .62) * (1 + .3 * fb(u, v, 0, 1)) - .5;
    out[o + 1] = fb(u, v, 0, 3, .52);
    // wind ripples: crests roughly north-south, sharper on the lee side
    const wu = u + .012 * fb(u, v, 1, 3), wv = v; let r = 0;
    { const q = smp2(L[4][0], 52, 13, wu * 52, wv * 13) * .6 + smp2(L[5][0], 104, 26, wu * 104, wv * 26) * .4; r = 1 - Math.abs(q) * 2.0; r = r * .7 + fb(u, v, 2, 4) * .3; }
    out[o + 2] = r;
    out[o + 3] = fb(u, v, 4, 6, .7);
    out[M + o] = clamp(fb(u, v, 4, 5, .8) * 1.5 + .1, -.35, 1) * .8 + fb(u, v, 2, 3) * .35;
  }
  // knock the sharp edges off the moguls
  { const t = new Float32Array(N * N); for (let k = 0; k < 2; k++) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (const [a, b, q] of [[0, 0, .3], [1, 0, .125], [-1, 0, .125], [0, 1, .125], [0, -1, .125], [2, 0, .05], [-2, 0, .05], [0, 2, .05], [0, -2, .05]]) s += q * out[(((y + b + N) % N) * N + (x + a + N) % N) * 4]; t[y * N + x] = s; } for (let i = 0; i < N * N; i++) out[i * 4] = t[i]; } }
  // old tracks: linked turns down the fall line, each one pressed into the snow with a little ridge either side
  const lay = (ch, n) => { for (let q = 0; q < n; q++) { const x0 = rnd(), turns = 2 + (rnd() * 4 | 0), A = (.7 + rnd() * 2.6) / DET_M, ph = rnd() * 6.283, w2 = 1 + (rnd() * 2 | 0), B = rnd() * 1.4 / DET_M, hw = (.2 + rnd() * .2) / DET_M, dp = .55 + rnd() * .45; for (let y = 0; y < N; y++) { const v = (y + .5) / N * 6.2832, c = x0 + A * Math.sin(v * turns + ph) + B * Math.sin(v * w2 + ph * 2), k = Math.cos(v * turns + ph), W = hw * (1 + .7 * k * k), R = Math.ceil(W * 2.4 * N) + 1, x1 = Math.floor(c * N); for (let i = -R; i <= R; i++) { const x = ((x1 + i) % N + N) % N, d = Math.abs((x1 + i + .5) / N - c) / W, o = M + (y * N + x) * 4 + ch; const g = d < 1 ? -(1 - sstep(.35, 1, d)) * dp : 0, b = Math.exp(-(((d - 1.35) * 2.6) ** 2)) * .42 * dp; out[o] = g < 0 ? Math.min(out[o], g) : out[o] < -.05 ? out[o] : Math.max(out[o], b); } } } };
  lay(1, 7); lay(2, 44);
  return out;
}

export class Mountain {
  static async load(u8) {
    const m = new Mountain(), dv = new DataView(u8.buffer, u8.byteOffset);
    const hl = dv.getUint32(4, true);
    const H = m.info = JSON.parse(new TextDecoder().decode(await inflate(u8.subarray(8, 8 + hl))));
    const base = 8 + hl, g = m.g = {};
    await Promise.all(Object.entries(H.grids).map(async ([k, d]) => {
      const raw = await inflate(u8.subarray(base + d.off, base + d.off + d.len)); const { w, h } = d, n = w * h;
      if (d.kind === 'u8') { for (let y = 0; y < h; y++) { let p = 0; for (let x = 0, o = y * w; x < w; x++, o++) raw[o] = p = (p + raw[o]) & 255; } g[k] = { w, h, a: raw }; return; }
      const f = new Float32Array(n), q = new Int32Array(n), lo = d.lo + (k === 'near' || k === 'mid' || k === 'far' ? R.up : 0), st = d.step;
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        let z = (raw[o] << 8) | raw[o + n]; z = (z >>> 1) ^ -(z & 1);
        const a = x ? q[o - 1] : 0, b = y ? q[o - w] : 0, c = x && y ? q[o - w - 1] : 0;
        q[o] = (z + (x && y ? a + b - c : x ? a : y ? b : 0)) & 65535; f[o] = lo + q[o] * st;
      }
      g[k] = { w, h, a: f };
    }));
    const nb = H.near.box, mb = H.mid.box, F = H.far;
    m.N = { x: nb[0], z: -nb[3], r: H.near.res, w: g.near.w, h: g.near.h, a: g.near.a };
    m.M = { x: mb[0], z: -mb[3], r: H.mid.res, w: g.mid.w, h: g.mid.h, a: g.mid.a };
    m.F = { x: -F.half, z: -F.half, r: F.res, w: g.far.w, h: g.far.h, a: g.far.a };
    m.det = makeDetail();
    // vectors: decimetres east/north -> metres x/z
    const P = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i] / 10, -p[i + 1] / 10]); return o; };
    for (const k of ['lifts', 'runs', 'parks', 'roads', 'bld']) for (const o of H[k]) o.pts = P(o.p);
    for (const l of H.lifts) for (const [p, q] of [[l.pts[0], l.pts[1]], [l.pts[l.pts.length - 1], l.pts[l.pts.length - 2]]]) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; for (const b of H.bld) if (b.pts.length > 2) for (const k of [-2, 0, 3, 6]) if (inside(b.pts, p[0] + (q[0] - p[0]) / d * k, p[1] + (q[1] - p[1]) / d * k)) b.lift = 1; }
    const FIX = { 'y chute': 'Y Chute', 'lake chutes': 'Lake Chutes', 'South col.': 'South Col', 'Power line': 'Power Line', Siidewinder: 'Sidewinder', 'Frosty-the-Snowman': 'Frosty the Snowman' }; for (const k of ['runs', 'lifts']) for (const o of H[k]) if (o.n) o.n = FIX[o.n] || o.n.replace(/^BR (Adult|Kids) Carpet/, 'Beaver Run $1 Carpet').replace('kids Carpet', 'Kids Carpet');
    for (const p of H.peaks) { p.x = p.p[0]; p.z = -p.p[1]; }
    m.stampPads(); m.makeParks(); m.makeRollers();
    return m;
  }
  // smooth, ridable ground around stations
  stampPads() {
    const { N } = this; this.pads = [];
    for (const l of this.info.lifts) for (const end of [0, l.pts.length - 1]) {
      const big = l.t === 'chair_lift' || l.t === 'gondola' || l.t === 't-bar' || l.t === 'cable_car'; if (!big) continue;
      const p = l.pts[end], q = l.pts[end ? end - 1 : 1]; const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
      const ux = dx / L, uz = dz / L, R = 34, h0 = this.lerp(N, p[0], p[1]);
      const i0 = Math.floor((p[0] - R - N.x) / N.r), i1 = Math.ceil((p[0] + R - N.x) / N.r), j0 = Math.floor((p[1] - R - N.z) / N.r), j1 = Math.ceil((p[1] + R - N.z) / N.r);
      // fit a gentle plane, then blend toward it near the station
      let sx = 0, sz = 0, sh = 0, n = 0, xx = 0, zz = 0, xz = 0, xh = 0, zh = 0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = N.x + (i + .5) * N.r - p[0], Z = N.z + (j + .5) * N.r - p[1]; if (X * X + Z * Z > R * R || i < 0 || j < 0 || i >= N.w || j >= N.h) continue; const h = N.a[j * N.w + i]; n++; sh += h; xx += X * X; zz += Z * Z; xh += X * h; zh += Z * h; }
      let gx = xh / xx, gz = zh / zz; const gl = Math.hypot(gx, gz), lim = end ? .17 : .1; if (gl > lim) { gx *= lim / gl; gz *= lim / gl; } let hm = sh / n; if (end) { gx = ux * .085; gz = uz * .085; hm = Math.max(hm, h0) + .7; }
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= N.w || j >= N.h) continue; const X = N.x + (i + .5) * N.r - p[0], Z = N.z + (j + .5) * N.r - p[1], d = Math.hypot(X, Z); const w = 1 - sstep(13, R, d); if (w <= 0) continue; const o = j * N.w + i; N.a[o] += (hm + gx * X + gz * Z - N.a[o]) * w; }
      this.pads.push({ lift: l, end: end ? 1 : 0, x: p[0], z: p[1], h: hm });
    }
  }
  // two small terrain parks: tabletop jumps along the mapped park lines
  makeParks() {
    const { N } = this, W = Math.ceil(28 / N.r); this.jumps = [];
    for (const pk of this.info.parks) {
      const pts = pk.pts; let acc = 0, next = 55;
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
        while (acc + L > next) {
          const t = next - acc, cx = a[0] + ux * t, cz = a[1] + uz * t, H = 1.7 + (this.jumps.length % 3) * .45, up = H * 5.4, T = 7 + H * 1.5, Z1 = T + 15;
          for (let j = -W; j <= W; j++) for (let i = -W; i <= W; i++) {
            const gi = Math.floor((cx - N.x) / N.r) + i, gj = Math.floor((cz - N.z) / N.r) + j; if (gi < 0 || gj < 0 || gi >= N.w || gj >= N.h) continue;
            const X = N.x + (gi + .5) * N.r - cx, Z = N.z + (gj + .5) * N.r - cz, s = X * ux + Z * uz, l = Math.abs(-X * uz + Z * ux);
            const prof = s < -up ? 0 : s < .6 ? Math.pow((s + up) / (up + .6), 2.2) : s < T ? .78 : s < Z1 ? .78 * (1 - sstep(T, Z1, s)) : 0; // a curved ramp, a flat top, and a long landing
            N.a[gj * N.w + gi] += H * prof * (1 - sstep(4.5, 8.5, l));
          }
          const at = s => this.lerp(N, cx + ux * s, cz + uz * s), A = up + 5, B = Z1 + 4; this.jumps.push({ x: cx, z: cz, ux, uz, h: H, up, end: Z1, lip: 2.2 * H / (up + .6) - (at(-A) - at(B)) / (A + B) }); next += 95;
        }
        acc += L;
      }
    }
  }
  // Rollers on the groomed runs. The survey data is too smooth to show them, but they're half the fun: ride over one slowly and it's a gentle rise, carry some speed and you'll fly.
  makeRollers() {
    const { N } = this, keep = [], near = (x, z, R) => keep.some(k => Math.hypot(k.x - x, k.z - z) < k.r + R), rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; this.rollers = [];
    for (const l of this.info.lifts) for (const e of [0, l.pts.length - 1]) keep.push({ x: l.pts[e][0], z: l.pts[e][1], r: 75 }); for (const j of this.jumps) keep.push({ x: j.x + j.ux * 8, z: j.z + j.uz * 8, r: 60 }); for (const b of this.info.bld) if (b.k !== 'roof' && this.edge(N, ...b.pts[0]) > 0) keep.push({ x: b.pts[0][0], z: b.pts[0][1], r: 30 });
    const open = (x, z) => this.mask('groom', x, z) > .62 && this.mask('mogul', x, z) < .2 && this.mask('road', x, z) < .2 && this.mask('dens', x, z) < .06; let id = 0;
    for (const r of this.info.runs) { if (r.a || r.pts.length < 2) continue; id++; let len = 0; const S = [0]; for (let i = 1; i < r.pts.length; i++) S.push(len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); if (len < 260) continue; const at = d => { let i = 1; while (i < S.length - 1 && S[i] < d) i++; const a = r.pts[i - 1], b = r.pts[i], L = S[i] - S[i - 1] || 1, t = (d - S[i - 1]) / L; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
      for (let d = 110 + rnd(id) * 60, k = 0; d < len - 90; d += 22, k++) { const [x, z, ux, uz] = at(d), g = (this.lerp(N, x - ux * 15, z - uz * 15) - this.lerp(N, x + ux * 15, z + uz * 15)) / 30; if (g < .1 || g > .42 || !open(x, z) || !open(x - uz * 7, z + ux * 7) || !open(x + uz * 7, z - ux * 7) || near(x, z, 0)) continue;
        const A = [.9, 1.1, 1.3, 1.35][Math.min(3, r.d)] * (.85 + rnd(id * 31 + k) * .35), Q = 8.5 + rnd(id * 17 + k) * 3.5, W = 9 + rnd(id * 13 + k) * 6, n = rnd(id * 7 + k) < .35 ? 2 : 1; for (let q = 0; q < n; q++) { const [cx, cz, vx, vz] = at(Math.min(len - 40, d + q * (Q * 2 + 7))); this.rollers.push({ x: cx, z: cz, h: A }); const R = Math.ceil((Math.max(Q, W + 7) + 3) / N.r), i0 = Math.floor((cx - N.x) / N.r), j0 = Math.floor((cz - N.z) / N.r); for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) { if (i < 0 || j < 0 || i >= N.w || j >= N.h) continue; const X = N.x + (i + .5) * N.r - cx, Z = N.z + (j + .5) * N.r - cz, s = (X * vx + Z * vz) / Q, l = Math.abs(-X * vz + Z * vx); if (Math.abs(s) >= 1) continue; N.a[j * N.w + i] += A * (.5 + .5 * Math.cos(Math.PI * s)) * (1 - sstep(W, W + 7, l)); } }
        keep.push({ x, z, r: 75 + rnd(id * 3 + k) * 80 }); d += 60; } }
  }
  lerp(G, x, z) {
    let u = (x - G.x) / G.r - .5, v = (z - G.z) / G.r - .5; u = clamp(u, 0, G.w - 1.001); v = clamp(v, 0, G.h - 1.001);
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * G.w + i, a = G.a;
    return (a[o] * (1 - fu) + a[o + 1] * fu) * (1 - fv) + (a[o + G.w] * (1 - fu) + a[o + G.w + 1] * fu) * fv;
  }
  spline(G, x, z) {
    let u = (x - G.x) / G.r - .5, v = (z - G.z) / G.r - .5; u = clamp(u, 1, G.w - 3.001); v = clamp(v, 1, G.h - 3.001);
    const i = u | 0, j = v | 0, f = u - i, g = v - j, a = G.a, W = G.w;
    const w0 = (1 - f) ** 3 / 6, w1 = (4 - 6 * f * f + 3 * f * f * f) / 6, w3 = f * f * f / 6, w2 = 1 - w0 - w1 - w3;
    const q0 = (1 - g) ** 3 / 6, q1 = (4 - 6 * g * g + 3 * g * g * g) / 6, q3 = g * g * g / 6, q2 = 1 - q0 - q1 - q3;
    let o = (j - 1) * W + i - 1; const r = k => a[k] * w0 + a[k + 1] * w1 + a[k + 2] * w2 + a[k + 3] * w3;
    return r(o) * q0 + r(o + W) * q1 + r(o + 2 * W) * q2 + r(o + 3 * W) * q3;
  }
  edge(G, x, z) { return Math.min(x - G.x, z - G.z, G.x + G.w * G.r - x, G.z + G.h * G.r - z); }
  // ground without small bumps
  baseHeight(x, z) {
    const n = sstep(0, 160, this.edge(this.N, x, z)); if (n >= 1) return this.spline(this.N, x, z);
    const m = sstep(0, 900, this.edge(this.M, x, z)); let h = m > 0 ? this.lerp(this.M, x, z) : 0;
    if (m < 1) h = h * m + this.lerp(this.F, x, z) * (1 - m);
    return n > 0 ? h * (1 - n) + this.spline(this.N, x, z) * n : h;
  }
  coarse(x, z) { return this.edge(this.N, x, z) > 6 ? this.lerp(this.N, x, z) : this.edge(this.M, x, z) > 30 ? this.lerp(this.M, x, z) : this.lerp(this.F, x, z); }
  detail(ch, x, z) {
    let u = x / DET_M * DET_N - .5, v = z / DET_M * DET_N - .5; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, M = DET_N - 1, a = this.det;
    if (ch > 3) ch += DET_N * DET_N * 4 - 4; const t = (p, q) => a[(((q & M) * DET_N) + (p & M)) * 4 + ch];
    return (t(i, j) * (1 - f) + t(i + 1, j) * f) * (1 - g) + (t(i, j + 1) * (1 - f) + t(i + 1, j + 1) * f) * g;
  }
  mask(k, x, z) {
    const G = this.g[k], N = this.N, r = N.w * N.r / G.w; const u = (x - N.x) / r - .5, v = (z - N.z) / r - .5;
    if (u < 0 || v < 0 || u >= G.w - 1 || v >= G.h - 1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * G.w + i, a = G.a;
    return ((a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + G.w] * (1 - f) + a[o + G.w + 1] * f) * g) / (G.a instanceof Float32Array ? 1 : 255);
  }
  bumps(x, z) {
    const gr = this.mask('groom', x, z), mg = this.mask('mogul', x, z), rd = this.mask('road', x, z), ch = this.mask('chop', x, z);
    let h = this.detail(1, x, z) * ROLL_H * (1 - gr * .93) * (1 + SOFT_H * (1 - gr) * (1 - ch) * (1 - mg)) * (1 - rd); if (mg > .01) h += this.detail(0, x, z) * MOGUL_H * mg; if (ch > .02) h += this.detail(4, x, z) * CHOP_H * ch; return h;
  }
  height(x, z) { return this.baseHeight(x, z) + (this.edge(this.N, x, z) > 0 ? this.bumps(x, z) : 0); }
  normal(x, z, out, e = .35) {
    const a = this.height(x - e, z), b = this.height(x + e, z), c = this.height(x, z - e), d = this.height(x, z + e);
    const nx = (a - b), nz = (c - d), ny = 2 * e, l = 1 / Math.hypot(nx, ny, nz); return out.set(nx * l, ny * l, nz * l);
  }
  surface(x, z) { return { groom: this.mask('groom', x, z), mogul: this.mask('mogul', x, z), rock: this.mask('rock', x, z), wind: this.mask('wind', x, z), chop: this.mask('chop', x, z), dens: this.mask('dens', x, z), road: this.mask('road', x, z) }; }

  // ---- textures for the graphics card ----
  makeTextures() {
    const f32 = (G) => { const t = new THREE.DataTexture(G.a, G.w, G.h, THREE.RedFormat, THREE.FloatType); t.internalFormat = 'R32F'; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
    const rgba = (w, h, chans, mip = true) => { const a = new Uint8Array(w * h * 4); chans.forEach((c, k) => { if (!c) return; const s = c.a, sw = c.w; if (sw === w) for (let i = 0; i < w * h; i++) a[i * 4 + k] = s[i]; else { const r = sw / w; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[(y * w + x) * 4 + k] = s[((y * r) | 0) * sw + ((x * r) | 0)]; } }); const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = mip; t.anisotropy = 8; t.needsUpdate = true; return t; };
    const g = this.g, T = this.tex = {};
    T.hN = f32(this.N); T.hM = f32(this.M); T.hF = f32(this.F);
    // Graphics cards only promise 16 textures per shader, and the snow needs a lot of them, so maps that are the same size share one texture as layers.
    const pair = (p, q) => { const a = p.image, b = q.image, d = new Uint8Array(a.data.length * 2); d.set(a.data); d.set(b.data, a.data.length); const t = new THREE.DataArrayTexture(d, a.width, a.height, 2); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = p.minFilter; t.magFilter = p.magFilter; t.generateMipmaps = p.generateMipmaps; t.anisotropy = p.anisotropy; t.needsUpdate = true; return t; };
    T.mn = pair(rgba(g.groom.w, g.groom.h, [g.groom, g.mogul, g.rock, g.wind]), rgba(g.dens.w, g.dens.h, [g.dens, g.sky, g.chop, null]));   // near: surface, then forest and how skied-out the snow is
    const rd = new THREE.DataTexture(g.road.a, g.road.w, g.road.h, THREE.RedFormat, THREE.UnsignedByteType); rd.minFilter = THREE.LinearMipmapLinearFilter; rd.magFilter = THREE.LinearFilter; rd.generateMipmaps = true; rd.needsUpdate = true; T.road = rd;
    T.mc = pair(rgba(g.mtree.w, g.mtree.h, [g.mtree, g.msky, g.mrock]), rgba(g.ftree.w, g.ftree.h, [g.ftree, g.fsky, g.frock]));   // middle distance, then far
    const sd = new THREE.DataTexture(toHalf(g.sd.a), g.sd.w, g.sd.h, THREE.RedFormat, THREE.HalfFloatType); sd.internalFormat = 'R16F'; sd.minFilter = sd.magFilter = THREE.LinearFilter; sd.needsUpdate = true; T.sd = sd;
    const d = new THREE.DataArrayTexture(toHalf(this.det), DET_N, DET_N, 2); d.format = THREE.RGBAFormat; d.type = THREE.HalfFloatType; d.wrapS = d.wrapT = THREE.RepeatWrapping; d.minFilter = THREE.LinearMipmapLinearFilter; d.magFilter = THREE.LinearFilter; d.generateMipmaps = true; d.anisotropy = 8; d.needsUpdate = true; T.det = d;
    return T;
  }
}
export function toHalf(f) { const o = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = THREE.DataUtils.toHalfFloat(f[i]); return o; }
export { clamp, sstep };

// "a" or "an", whichever the word needs
export const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
