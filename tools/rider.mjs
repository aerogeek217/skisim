// Sculpts the rider: a clothed figure described with smooth volumes, turned into two skinned meshes (close and far).
// Rest pose: standing, arms a little out. x right, y up, -z forward. Feet at y = 0.
import fs from 'fs';
const L = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const J = { pelvis: [0, .96, .01], spine: [0, 1.08, .015], chest: [0, 1.28, .01], head: [0, 1.53, 0], uaL: [-.185, 1.43, .01], faL: [-.325, 1.19, .01], haL: [-.445, .965, -.01], uaR: [.185, 1.43, .01], faR: [.325, 1.19, .01], haR: [.445, .965, -.01], thL: [-.095, .92, .005], shL: [-.125, .5, -.02], ftL: [-.14, .1, .02], thR: [.095, .92, .005], shR: [.125, .5, -.02], ftR: [.14, .1, .02] };
export const BONES = ['pelvis', 'spine', 'chest', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const cap = (p, a, b, r0, r1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = cl((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return [Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - L(r0, r1, t), t]; };
const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]); return g < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; };
const box = (p, c, h, r) => { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const hash = (x, y, z) => { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let f = x - i, g = y - j, h = z - k; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h); let s = 0; for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) s += hash(i + a, j + b, k + c) * (a ? f : 1 - f) * (b ? g : 1 - g) * (c ? h : 1 - h); return s * 2 - 1; };
// cloth creases: sharp valleys, soft ridges
const crease = (x, y, z) => { const n = 1 - Math.abs(noise(x, y, z)) * 1.6; return -Math.pow(cl(n), 5); };
const TORSO = [[.80, .204, .152, .012], [.86, .203, .150, .012], [.94, .196, .145, .012], [1.03, .180, .134, .012], [1.10, .172, .129, .012], [1.20, .180, .132, .010], [1.30, .191, .133, .010], [1.37, .190, .124, .014], [1.415, .176, .108, .018], [1.455, .138, .096, .018], [1.50, .101, .092, .012], [1.60, .096, .090, .006]];
const prof = y => { let i = 0; while (i < TORSO.length - 2 && TORSO[i + 1][0] < y) i++; const g = k => TORSO[Math.max(0, Math.min(TORSO.length - 1, k))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), t = cl((y - b[0]) / (c[0] - b[0])); return [1, 2, 3].map(k => b[k] + .5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))); };
const torso = q => { const [w, d, z] = prof(q[1]), n = 2.35, k = Math.pow(Math.pow(q[0] / w, n) + Math.pow(Math.abs(q[2] - z) / d, n), 1 / n); return (k - 1) * Math.min(w, d) * .96; };
const SH = [.176, 1.383, .012], EL = [.325, 1.19, .01], WR = [.437, .982, -.008];
const smx = (a, b, k) => -smin(-a, -b, k);
// material groups: 1 trousers 2 jacket 3 glove 4 boot 5 helmet 6 lens 7 goggle frame 8 neck warmer 9 buckles
function parts(p) {
  const s = p[0] < 0 ? -1 : 1, q = [Math.abs(p[0]), p[1], p[2]], o = []; const [x, y, z] = q;
  { // trousers: loose, creased behind the knee, stacked over the boot
    const hip = [.095, .9, .008], kn = [.125, .5, -.020], an = [.14, .13, .016]; let [d, t] = cap(q, hip, kn, .104, .080); let [e, u] = cap(q, kn, an, .080, .094); e -= .010 * cl((u - .75) / .25); d = smin(d, e, .05); d = smin(d, ell(q, [0, .93, .008], [.165, .13, .118]), .07);
    const kb = cl(1 - Math.abs(y - .5) / .13), st = cl((.34 - y) / .12); d += crease(p[0] * 7 + 3, p[1] * 15 + p[2] * 7 * s, p[2] * 7) * -.0065 * (.6 + kb + st * .7) + crease(p[0] * 13, p[1] * 27 - p[2] * 12, p[2] * 13 + 5) * -.003 * (.4 + kb + st); d += .005 * Math.sin(y * 72 + z * 16 + x * 9) * st * cl((y - .13) / .05); d += noise(p[0] * 6, p[1] * 9, p[2] * 6) * .006;
    d -= .002 * cl(1 - Math.abs(z + .105) / .05) * cl(1 - Math.abs(y - .47) / .11); d = smx(d, .125 - .02 * cl((z + .02) / .1) - y, .006); o.push([d, 1]); }
  { // jacket
    let d = torso(q); d = smx(d, .835 + .012 * cl((-z - .02) / .1) - y, .010); d = smx(d, y - 1.52, .02);
    let [a, at] = cap(q, SH, EL, .068, .061); let [b, bt] = cap(q, EL, WR, .061, .050); b += .004 * cl((bt - .80) / .06) * cl((.93 - bt) / .05) - .004 * cl((bt - .93) / .04); let arm = smin(a, b, .035);
    const eb = cl(1 - Math.hypot(x - EL[0], y - EL[1], z - EL[2]) / .12), al = (x - EL[0]) * .47 - (y - EL[1]) * .87; arm += eb * .0045 * Math.sin(al * 150 + z * 22) * cl(.4 - (z - .01) * 9); arm += crease(p[0] * 10 + 7, p[1] * 13, p[2] * 9) * -.005 + .003 * Math.sin(al * 120 + z * 35) * cl((bt - .45) / .2) * cl((.82 - bt) / .1); d = smin(d, arm, .042 + .05 * cl((y - 1.36) / .06));
    // creases run from the arm pits and gather above the hem
    const pit = cl(1 - Math.hypot(x - .165, y - 1.27) / .16); d += crease(p[0] * 6 + 1, p[1] * 11 + p[0] * 9 * s, p[2] * 6) * -.0070 * (.55 + pit) + crease(p[0] * 13, p[1] * 21 - p[0] * 8 * s, p[2] * 12 + 9) * -.0032 * (.6 + pit) + noise(p[0] * 5, p[1] * 7, p[2] * 5) * .0075; d += .003 * cl(1 - Math.abs(y - 1.075) / .03); d -= .003 * cl(1 - Math.abs(y - .853) / .016);
    // zip flap down the front
    if (z < 0) d -= .0032 * cl((.024 - x) / .004) * cl((1.47 - y) / .02);
    // stand-up collar, open in the middle
    { const r = Math.hypot(x, (z - .004) * 1.02), top = 1.562 - .014 * cl((-z - .02) / .07), wall = Math.max(Math.abs(r - .0895 - .004 * cl((y - 1.5) / .06)) - .0085, y - top, 1.45 - y); d = smin(d, wall, .016); if (y > 1.515) d = smx(d, .0815 - r, .004); }
    // hood, folded down the back: a soft roll round the neck and the pouch hanging from it
    { const an = Math.atan2(x, z - .012), fr = cl(1 - an / 2.25), yR = 1.466 + .038 * fr, rr = .118 + .012 * fr, tr = .012 + .029 * Math.pow(fr, .55), rol = Math.hypot(Math.hypot(x, z - .012) - rr, (y - yR) * .85) - tr; let po = ell(q, [0, 1.405, .150], [.112, .105, .040]); po = smin(po, ell(q, [0, 1.325, .146], [.052, .05, .026]), .05); po += .007 * Math.exp(-Math.pow(x / .010, 2)) * cl((1.47 - y) / .03) + crease(p[0] * 12, p[1] * 16, 3) * -.004; if (fr > 0) d = smin(d, smin(rol + noise(p[0] * 24, p[1] * 18, p[2] * 24) * .004, po, .014), .010); }
    o.push([d, 2]); }
  { // glove: a closed hand with fingers, thumb over the top and a long cuff
    let d = ell(q, [.463, .928, -.022], [.043, .056, .050]); d = smin(d, box(q, [.462, .918, -.022], [.034, .040, .046], .022), .02); const fz = (z + .0655) / .0225, gr = Math.pow(Math.abs(Math.cos(Math.PI * fz)), 10); d += .0060 * gr * cl((.945 - y) / .02) * cl((z + .075) / .01); d = smin(d, cap(q, [.432, .950, -.050], [.450, .905, -.076], .0205, .0175)[0], .010); const [c, ct] = cap(q, [.432, 1.005, -.007], [.452, .958, -.014], .047, .040); d = smin(d, c - .004 * cl((.25 - ct) / .08), .016); d += .003 * cl(1 - Math.abs(ct - .72) / .12) * (y > .95 ? 1 : 0); d += noise(p[0] * 60, p[1] * 60, p[2] * 60) * .0012; o.push([d, 3]); }
  { // ski boot: hard shell, hinged cuff, tongue and soles
    let d = box(q, [.142, .058, -.048], [.049, .044, .150], .030); d = smin(d, ell(q, [.142, .085, .055], [.050, .075, .060]), .02); d = smin(d, box(q, [.142, .108, -.035], [.041, .045, .078], .032), .035); const [c] = cap(q, [.1405, .13, .032], [.137, .30, .004], .061, .066); d = smin(d, c, .010); d = smin(d, cap(q, [.141, .13, -.055], [.138, .30, -.060], .026, .022)[0], .012); d += .0035 * cl(1 - Math.abs(y - .150 - (z - .03) * .25) / .006); d -= .003 * cl(1 - Math.abs(y - .032) / .006); d = smin(d, box(q, [.142, .019, -.198], [.033, .013, .026], .006), .006); d = smin(d, box(q, [.142, .019, .112], [.033, .013, .022], .006), .006); d = smx(d, .006 - y, .003); o.push([d, 4]); }
  { // buckles and power strap
    let d = 1e9; for (const [by, bz, r] of [[.075, -.115, .052], [.112, -.050, .052], [.192, .008, .068], [.236, .002, .069]]) { const cx = by > .15 ? .1385 : .142, a = [cx, by, bz], tilt = by > .15 ? 0 : .5; const Y = y - by + (z - bz) * tilt; d = Math.min(d, box([x, Y, z], [cx + (by > .15 ? r - .002 : .0475), 0, bz - .008], [.0065, .0085, .026], .003)); if (by < .15) d = Math.min(d, box([x, Y, z], [cx + .01, by < .1 ? .029 : .046, bz], [.040, .0035, .0065], .002)); else d = Math.min(d, Math.max(Math.abs(Math.hypot(x - cx, z - bz - .018) - r + .0005) - .0035, Math.abs(Y) - .006, z - bz - .02)); } o.push([d, 9]); }
  return o;
}
// each garment is its own closed piece, so the hem and cuffs are clean edges and can slide over what is under them. last: point spacing
const GARM = [[1, p => Math.max(parts(p)[0][0], p[1] - 1.0), [[-.3, .08, -.2], [.3, 1.03, .24]], .0125], [2, p => parts(p)[1][0], [[-.54, .8, -.22], [.54, 1.6, .24]], .0108], [3, p => parts(p)[2][0], [[-.53, .84, -.11], [.53, 1.07, .06]], .0072], [4, p => Math.max(parts(p)[3][0], p[1] - .30), [[-.24, -.02, -.25], [.24, .33, .16]], .0092], [9, p => parts(p)[4][0], [[-.24, .04, -.2], [.24, .27, .11]], .0062]];
// ---- the head: every piece is its own smooth volume, so edges stay crisp ----
const smax = (a, b, k) => -smin(-a, -b, k), sst = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const shellE = (q, g = 0) => { const c = [0, 1.692, .012], back = q[2] > .012 ? .148 : .134; return ell(q, c, [.112 + g, .121 + g, back + g]); };
const brow = (x, z) => { const t = sst(-.088, -.02, z); return 1.706 + (1.618 - 1.706) * t + .012 * sst(.03, .12, z) - .004 * x / .1; };
const VENT = [[.03, -.045, .036, .012], [.03, .04, .034, .09], [.066, -.02, .07, .035]];
const vent = (x, z) => { let m = 1; for (const [x0, z0, x1, z1] of VENT) { const dx = x1 - x0, dz = z1 - z0, t = cl(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)); m = Math.min(m, Math.hypot(x - x0 - dx * t, z - z0 - dz * t)); } return m; };
const oval = (x, y, w, h, n = 3) => (Math.pow(Math.pow(Math.abs(x) / w, n) + Math.pow(Math.abs(y) / h, n), 1 / n) - 1) * Math.min(w, h);
const lensY = 1.656, nose = (x, y) => .034 * Math.exp(-Math.pow(x / .021, 2)) * cl((1.65 - y) / .03);
export const HEAD = [
  [5, .0068, q => { const [x, y, z] = q; let d = shellE(q); const e = brow(x, z), lip = Math.abs(y - e - .006); d -= .0042 * Math.exp(-Math.pow(lip / .0085, 2)) * sst(.02, -.06, z); d -= .0022 * sst(.004, -.004, Math.abs(x) - .0) * 0; if (y > 1.74) d += .0035 * sst(.0125, .0045, vent(x, z)); d += .0016 * Math.exp(-Math.pow((x - .086) / .003, 2)) * sst(1.70, 1.73, y); return smax(d, e - y, .007); }],
  [7, .0086, q => { let d = ell(q, [.090, 1.622, .006], [.0195, .052, .044]); return smin(d, ell(q, [.080, 1.625, .055], [.022, .036, .045]), .03); }],
  [7, .0052, q => { const [x, y, z] = q, Y = y - lensY; const o = oval(x, Y, .101, .0545, 3) + nose(x, y) * .9; const body = ell(q, [0, lensY, -.018], [.114, .092, .1215]); let d = smax(smax(body, o, .006), z + .052, .006); const hole = Math.max(oval(x, Y, .0885, .0425, 3) + nose(x, y), -(body + .0075)); return smax(d, -hole, .003); }],
  [6, .0058, q => { const [x, y, z] = q, Y = y - lensY; const sf = ell(q, [0, lensY, -.018], [.1115, .09, .119]); return smax(Math.max(sf, -(sf + .012)), Math.max(oval(x, Y, .0915, .0455, 3) + nose(x, y), z + .055), .002); }],
  [7, .0068, q => { const [x, y, z] = q; const s = shellE(q, .0042); return smax(smax(s, -(s + .014), .001), Math.max(Math.abs(y - (lensY + .012 + .05 * (z + .06))) - .0185, -z - .066), .002); }],
  [8, .0085, q => { let d = ell(q, [0, 1.625, -.014], [.082, .098, .096]); d = smin(d, ell(q, [0, 1.622, -.1], [.02, .03, .022]), .035); d = smin(d, cap(q, [0, 1.49, .006], [0, 1.6, -.002], .079, .072)[0], .045); d += noise(q[0] * 30, q[1] * 62, q[2] * 30) * .0022 * cl((1.62 - q[1]) / .05); return Math.max(d, q[1] - 1.71); }],
];
const HF = HEAD.map(h => p => h[2]([Math.abs(p[0]), p[1], p[2]]));
const headF = p => { let m = 1e9; for (const f of HF) m = Math.min(m, f(p)); return m; };
const bodyField = p => { let m = 1e9, g = 0; for (const [d, k] of parts(p)) if (d < m) { m = d; g = k; } return [m, g]; };
const all = p => p[1] > 1.4 ? Math.min(bodyField(p)[0], headF(p)) : bodyField(p)[0];
// sleeves join the body smoothly, the hem hangs from the hips, and neighbouring points never pull apart
function smoothWeights(P, M, W, I) {
  const n = P.length, B = BONES.length, w = new Float32Array(n * B), ix = b => BONES.indexOf(b), S = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); }; W.forEach((r, i) => r.forEach(([b, v]) => w[i * B + b] += v));
  P.forEach((p, i) => { if (M[i] !== 2) return; const L0 = p[0] < 0, sd = L0 ? 'L' : 'R', q = [Math.abs(p[0]), p[1], p[2]], sh = SH, el = EL, wr = WR, o = i * B; const [d0] = cap(q, sh, el, .068, .061), [d1] = cap(q, el, wr, .061, .050), dA = Math.min(d0, d1); let dT = torso([q[0], Math.max(.84, Math.min(1.5, q[1])), q[2]]) + Math.max(0, .84 - q[1]); const al = ((q[0] - sh[0]) * (el[0] - sh[0]) + (q[1] - sh[1]) * (el[1] - sh[1])) / .2735, a = S(-.045, .05, dT - dA) * S(-.03, .13, al), e = ((q[0] - el[0]) * (wr[0] - el[0]) + (q[1] - el[1]) * (wr[1] - el[1])) / .236, f = S(-.055, .055, e);
    for (let b = 0; b < B; b++) w[o + b] = 0; const c = S(1.10, 1.30, p[1]), v = S(.90, 1.08, p[1]) * (1 - c), t = 1 - a, leg = .30 * S(.96, .84, p[1]) * S(.03, -.12, p[2]) * t; w[o + ix('chest')] = c * t; w[o + ix('spine')] = v * t; w[o + ix('pelvis')] = Math.max(0, 1 - c - v) * t - leg; const lr = S(-.07, .07, p[0]); w[o + ix('thR')] = leg * lr; w[o + ix('thL')] = leg * (1 - lr); w[o + ix('ua' + sd)] = a * (1 - f); w[o + ix('fa' + sd)] = a * f; });
  const nb = Array.from({ length: n }, () => new Set()); for (let i = 0; i < I.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const x = I[i + a], y = I[i + b]; if (M[x] === M[y]) { nb[x].add(y); nb[y].add(x); } }
  let cur = w; for (let k = 0; k < (n > 4500 ? 9 : 3); k++) { const nx = new Float32Array(cur); for (let i = 0; i < n; i++) { if (M[i] > 2 && M[i] !== 8) continue; const z = nb[i]; if (!z.size) continue; for (let b = 0; b < B; b++) { let s = 0; for (const j of z) s += cur[j * B + b]; nx[i * B + b] = cur[i * B + b] * .4 + s / z.size * .6; } } cur = nx; }
  for (let i = 0; i < n; i++) { let c = []; for (let b = 0; b < B; b++) c.push([b, cur[i * B + b]]); c.sort((a, b) => b[1] - a[1]); const cut = c[3][1]; c = c.slice(0, 3).map(([b, v]) => [b, Math.max(0, v - cut)]); const t = c.reduce((a, b) => a + b[1], 0) || 1; W[i] = c.map(([b, v]) => [b, v / t]); }
}
function mesh(h, F1, grp, box) {
  const field = F1 ? p => [F1(p), grp] : bodyField;
  const lo = box ? box[0] : F1 ? [-.16, 1.42, -.19] : [-.56, -.01, -.27], hi = box ? box[1] : F1 ? [.16, 1.85, .21] : [.56, 1.84, .24], n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 1), id = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[id(i, j, k)] = field([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h])[0];
  const V = new Int32Array(F.length).fill(-1), P = [], I = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { let s = [0, 0, 0], c = 0; const v = []; for (let q = 0; q < 8; q++) v.push(F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let any = 0; for (const x of v) any += x < 0; if (!any || any === 8) continue; for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let x = 0; x < 3; x++) s[x] += L(a >> x & 1, b >> x & 1, t); c++; } V[id(i, j, k)] = P.length; P.push([lo[0] + (i + s[0] / c) * h, lo[1] + (j + s[1] / c) * h, lo[2] + (k + s[2] / c) * h]); }
  const quad = (a, b, c, d, f) => { if (Math.min(a, b, c, d) < 0) return; f ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const f = F[id(i, j, k)] < 0; if (f !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !f); if (f !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !f); if (f !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !f); }
  // details at each point: direction, which garment, shade in the folds, bone weights
  const N = [], M = [], A = [], W = []; const e = F1 && !box ? .0015 : .004;
  const seg = { pelvis: ['pelvis', 'spine'], spine: ['spine', 'chest'], chest: ['chest', 'head'], head: ['head', [0, 1.78, 0]], uaL: ['uaL', 'faL'], faL: ['faL', 'haL'], haL: ['haL', [-.47, .88, -.02]], uaR: ['uaR', 'faR'], faR: ['faR', 'haR'], haR: ['haR', [.47, .88, -.02]], thL: ['thL', 'shL'], shL: ['shL', 'ftL'], ftL: ['ftL', [-.142, .04, -.12]], thR: ['thR', 'shR'], shR: ['shR', 'ftR'], ftR: ['ftR', [.142, .04, -.12]] };
  for (const p of P) {
    const g = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += e; v[a] -= e; return field(u)[0] - field(v)[0]; }), l = Math.hypot(...g) || 1, nn = g.map(x => x / l); N.push(nn); const m = field(p)[1]; M.push(m);
    let ao = 0; for (const d of [.015, .04, .08]) ao += cl(all(p.map((x, i) => x + nn[i] * d)) / d); A.push(cl(ao / 3)); const left = p[0] < 0;
    let c = []; BONES.forEach((b, i) => { if (/L$/.test(b) && !left) return; if (/R$/.test(b) && left) return; const arm = /^(ua|fa|ha)/.test(b), leg = /^(th|sh|ft)/.test(b); if (m === 5 || m === 6 || m === 7) { if (b !== 'head') return; } if (m === 8 && !(b === 'head' || b === 'chest')) return; if ((m === 4 || m === 9) && !(b === 'ftL' || b === 'ftR' || (p[1] > .15 && /^sh/.test(b)))) return; if (m === 3 && !/^ha/.test(b)) return; if (m === 1 && arm) return; if (m === 2 && (/^(sh|ft)/.test(b))) return; if (m === 2 && leg) return; const [s, t] = seg[b], a0 = J[s], b0 = typeof t === 'string' ? J[t] : t; let d = Math.max(.0, cap(p, a0, b0, 0, 0)[0]); if (b === 'pelvis') d *= .8; if (b === 'chest') d *= .72;  c.push([i, 1 / Math.pow(d + .006, 5)]); });
    c.sort((a, b) => b[1] - a[1]); c = c.slice(0, 3); const t = c.reduce((a, b) => a + b[1], 0); while (c.length < 3) c.push([0, 0]); W.push(c.map(([i, w]) => [i, w / t]));
  }
  if (!F1 || box) smoothWeights(P, M, W, I);
  return { P, N, M, A, W, I };
}
function pack(m) { // positions 16 bit, everything else 8 bit
  const n = m.P.length, b = Buffer.alloc(8 + n * 18 + m.I.length * (n > 65535 ? 4 : 2)); b.writeUInt32LE(n, 0); b.writeUInt32LE(m.I.length, 4); let o = 8;
  for (const p of m.P) for (const v of p) { b.writeInt16LE(Math.round(v * 16000), o); o += 2; }
  for (const p of m.N) { for (const v of p) { b.writeInt8(Math.round(v * 127), o++); } b.writeInt8(0, o++); }
  m.M.forEach((g, i) => { b[o++] = g; b[o++] = Math.round(m.A[i] * 255); });
  for (const w of m.W) { for (const [i] of w) b[o++] = i; } for (const w of m.W) { let s = 255; w.forEach(([, v], k) => { const q = k === 2 ? s : Math.min(s, Math.round(v * 255)); b[o++] = q; s -= q; }); }
  if (o & 1) o++; for (const i of m.I) { b.writeUInt16LE(i, o); o += 2; } return b.subarray(0, o);
}
if (process.argv[1].endsWith('rider.mjs')) { for (const [n, h, k] of [['rider', .0125, 1], ['ridermid', .022, 1.9], ['riderfar', .043, 3.6]]) { const m = { P: [], N: [], M: [], A: [], W: [], I: [] }; for (const q of [...GARM.filter(([g]) => k === 1 || g !== 9).map(([g, f, b, hh]) => mesh(k === 1 ? hh : g > 2 ? h * .8 : h, f, g, b)), ...HEAD.map(([g, hh], i) => mesh(hh * k, HF[i], g))]) { const o = m.P.length; for (const c of ['P', 'N', 'M', 'A', 'W']) m[c].push(...q[c]); for (const i of q.I) m.I.push(i + o); } const b = pack(m); fs.writeFileSync(`src/${n}.bin`, b); console.log(n, m.P.length, 'points', m.I.length / 3, 'triangles', b.length >> 10, 'KB'); } }
