// Skis, snowboards and poles, modelled in metres. x across, y up, -z toward the tip.
// surface numbers: 10 ski top, 16 board top, 11 steel edge, 12 base, 13 binding plastic, 14 pole shaft, 15 grip rubber, 17 bare metal, 18 binding accent, 19 strap webbing
import * as THREE from 'three';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
class Soup {
  constructor() { this.t = []; this.M = p => p; }
  tri(a, b, c, g, sm = .75) { this.t.push([a, b, c].map(this.M), g, sm); }
  quad(a, b, c, d, g, sm) { this.tri(a, b, c, g, sm); this.tri(a, c, d, g, sm); }
  // skin a row of rings, each the same number of points, anticlockwise seen from the end the rings travel to
  loft(R, g, o = {}) { const n = R[0].length; for (let i = 1; i < R.length; i++) for (let k = 0; k < (o.open ? n - 1 : n); k++) { const q = (k + 1) % n; this.quad(R[i - 1][k], R[i - 1][q], R[i][q], R[i][k], typeof g === 'function' ? g(k) : g, o.sm); } if (!o.open && !o.bare) for (const [r, f] of [[R[0], 1], [R[R.length - 1], 0]]) for (let k = 1; k < n - 1; k++) f ? this.tri(r[0], r[k + 1], r[k], g, o.sm) : this.tri(r[0], r[k], r[k + 1], g, o.sm); return this; }
  // a body along z made of rounded boxes: [z, half width, bottom, top, corner radius]
  body(S, g) { return this.loft(S.map(([z, w, y0, y1, r = .006]) => { const o = []; for (const [sx, sy, a0] of [[1, 0, -90], [1, 1, 0], [-1, 1, 90], [-1, 0, 180]]) for (let k = 0; k < 3; k++) { const a = (a0 + k * 45) * Math.PI / 180, q = sy ? r : r * .3; o.push([sx * (w - r) + Math.cos(a) * r, (sy ? y1 - q : y0 + q) + Math.sin(a) * q, z]); } return o; }), g); }
  tube(pts, r, g, S = 6) { return this.loft(pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let d = sub(b, a), l = Math.hypot(...d); d = d.map(v => v / l); let x = cross(Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], d); l = Math.hypot(...x); x = x.map(v => v / l); const y = cross(d, x), R = Array.isArray(r) ? r[i] : r; return Array.from({ length: S }, (_, k) => { const t = k / S * 6.28318; return p.map((v, j) => v + (x[j] * Math.cos(t) + y[j] * Math.sin(t)) * R); }); }), g); }
  // a curved strap of webbing with thickness: list of points, sideways direction, half width
  strap(pts, sd, w, th, g) { return this.loft(pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = sub(b, a), n = cross(d, sd), l = Math.hypot(...n), W = Array.isArray(w) ? w[i] : w; return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, t]) => p.map((v, j) => v + sd[j] * s * W + n[j] / l * t * th)); }), g); }
  geo(uv) { // corners closer than the smoothing angle share a normal
    const N = [], by = new Map(), T = this.t; for (let i = 0; i < T.length; i += 3) { const [a, b, c] = T[i], n = cross(sub(b, a), sub(c, a)); N.push(n); for (const p of T[i]) { const k = p.map(v => Math.round(v * 2e4)).join(); (by.get(k) || by.set(k, []).get(k)).push(i / 3); } }
    const P = [], O = [], UV = [], G = [], I = [], seen = new Map(); for (let i = 0; i < T.length; i += 3) { const n = N[i / 3], l = Math.hypot(...n); if (l < 1e-12) continue; for (const p of T[i]) { const k = p.map(v => Math.round(v * 2e4)).join(), s = [0, 0, 0]; for (const j of by.get(k)) { const m = N[j], q = Math.hypot(...m); if (q > 1e-12 && T[j * 3 + 1] === T[i + 1] && (m[0] * n[0] + m[1] * n[1] + m[2] * n[2]) / (q * l) > T[i + 2]) for (let a = 0; a < 3; a++) s[a] += m[a]; } const q = Math.hypot(...s) || 1, u = s.map(v => v / q), id = k + '|' + u.map(v => Math.round(v * 50)).join() + T[i + 1]; let x = seen.get(id); if (x === undefined) { x = P.length / 3; seen.set(id, x); P.push(...p); O.push(...u); UV.push(...(uv ? uv(p) : [p[0], p[2]])); G.push(T[i + 1]); } I.push(x); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(O, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aG', new THREE.Float32BufferAttribute(G, 1)); g.setIndex(I); return g;
  }
}
// the deck: base, steel edge, sidewall and a gently domed top
function deck(s, n, sec, top) { const R = []; for (let i = 0; i <= n; i++) { const u = i / n, [z, w, y, th] = sec(u + (.5 - .5 * Math.cos(Math.PI * u) - u) * .92), W = Math.max(w, .0012), e = .0022; R.push([[-W, y, z], [W, y, z], [W, y + e, z], [W * .985, y + e, z], [W * .93, y + th * .82, z], [W * .5, y + th, z], [-W * .5, y + th, z], [-W * .93, y + th * .82, z], [-W * .985, y + e, z], [-W, y + e, z]].reverse()); } const m = [11, 11, 13, top, top, top, 13, 11, 11, 12]; s.loft(R, k => m[k], { bare: true, sm: .55 }); }
export function skiGeo(lo) {
  const s = new Soup(), L = 1.76; deck(s, lo ? 18 : 44, t => { const z = (.5 - t) * L - .06, ta = cl(t / .05), tb = cl((1 - t) / .075), round = Math.pow(1 - (1 - tb) ** 2.3, .5) * Math.pow(1 - (1 - ta) ** 3, .5), w = (.0445 + .0215 * Math.pow(Math.abs(t - .47) / .5, 1.8)) * round, y = .115 * Math.pow(cl((t - .83) / .17), 2) + .032 * Math.pow(cl((.09 - t) / .09), 2); return [z, w, y, .005 + .011 * Math.pow(1 - Math.min(1, Math.abs(t - .5) * 2), .7)]; }, 10);
  // plate, toe piece with wings, heel piece with its lever, and the brake
  s.body([[-.285, .024, .010, .024], [-.275, .030, .010, .030], [-.150, .030, .010, .030], [-.140, .026, .010, .024]], 13); s.body([[.095, .024, .010, .024], [.105, .029, .010, .031], [.285, .029, .010, .031], [.300, .022, .010, .022]], 13);
  s.body([[-.292, .010, .030, .046, .005], [-.280, .019, .028, .062, .009], [-.248, .024, .028, .078, .011], [-.222, .030, .028, .082, .011], [-.200, .031, .040, .080, .010], [-.196, .029, .044, .076, .009]], 18);
  if (lo) return s.body([[.186, .024, .03, .07, .009], [.215, .029, .03, .098, .012], [.262, .025, .03, .08, .012], [.285, .014, .03, .04, .008]], 18).geo();
  for (const x of [-1, 1]) { s.M = p => [p[0] * x, p[1], p[2]]; const a = [[.026, .044, -.212], [.034, .044, -.196], [.037, .046, -.176], [.036, .046, -.160]].map(([X, y, z]) => [[X, y, z], [X + .006, y, z], [X + .006, y + .024, z], [X, y + .026, z]]); s.loft(x > 0 ? a.map(r => r.slice().reverse()) : a.map(r => r.slice()), 13); s.tube([[.030, .034, .13], [.046, .032, .15], [.052, .026, .20], [.053, .020, .27], [.054, .006, .315]], .0028, 17, 5); s.tube([[.054, .010, .30], [.0545, .001, .335]], [.0055, .0045], 13, 5); }
  s.M = p => p; s.body([[-.235, .012, .080, .086, .003], [-.215, .013, .080, .087, .003]], 17);
  s.body([[.178, .021, .056, .076, .006], [.188, .027, .040, .088, .010], [.208, .031, .030, .102, .013], [.236, .030, .030, .100, .013], [.262, .026, .030, .080, .012], [.288, .017, .030, .050, .009], [.296, .008, .030, .038, .004]], 18);
  s.strap([[0, .100, .205], [0, .112, .225], [0, .112, .252], [0, .100, .285], [0, .096, .300]], [1, 0, 0], [.014, .017, .017, .014, .012], .0032, 13); s.body([[.232, .010, .100, .105, .002], [.250, .010, .100, .105, .002]], 17);
  return s.geo();
}
export function boardGeo(lo) {
  const s = new Soup(), L = 1.57; deck(s, lo ? 20 : 48, t => { const z = (.5 - t) * L, e = Math.abs(t - .5) * 2, q = cl((1 - e) / .21); return [z, (.124 + .022 * Math.pow(Math.min(e, .82) / .82, 2)) * Math.pow(1 - (1 - q) ** 2.2, .5), .09 * Math.pow(cl((e - .75) / .25), 2), .0115]; }, 16);
  for (const f of [-1, 1]) { const an = -f * .24, c = Math.cos(an), sn = Math.sin(an); // in binding space: x along the foot (toes +x), z across it
    s.M = ([x, y, z]) => [x * c + z * sn, y, -x * sn + z * c + f * .26]; const B = (x0, x1, w, y0, y1, r, g) => { const m = s.M; s.M = ([a, b, d]) => m([d, b, -a]); s.body([[x0, w * .94, y0, y1 - .003, r], [x0 + .008, w, y0, y1, r], [x1 - .008, w, y0, y1, r], [x1, w * .94, y0, y1 - .003, r]], g); s.M = m; };
    B(-.145, .135, .054, .010, .026, .008, 13); B(-.06, .12, .036, .024, .032, .006, 15); if (lo) { B(-.13, -.10, .055, .02, .23, .01, 18); B(.05, .09, .062, .09, .115, .01, 13); B(-.05, .01, .066, .12, .16, .012, 13); continue; }
    // heel cup, high back with a cut-out, and the lean adjuster
    const cup = (y0, y1, r, wz, x0, a0, g, th, tilt) => { const n = 12, R = []; for (let k = 0; k <= n; k++) { const a = -a0 + 2 * a0 * k / n, X = -Math.cos(a), Z = Math.sin(a) * wz; const at = (y, d) => { const u = (y - .02) / .24; return [x0 + (X * (r + d)) - u * tilt * -1, y, Z * (1 - .16 * u * u) * (1 + d * 10)]; }; const yt = y0 + (y1 - y0) * (g === 18 ? 1 - .42 * Math.pow(Math.abs(k / n - .5) * 2, 3) : 1); R.push([at(y0, 0), at(y0, th), at(yt, th), at(yt, 0)]); } s.loft(R, g, { sm: .6 }); };
    cup(.012, .085, .070, .066, -.093, 1.75, 13, .009, .0); cup(.060, .205, .064, .064, -.098, 1.25, 18, .006, .020); s.body([[-.02, .004, .15, .2, .002], [.02, .004, .15, .2, .002]].map(q => q), 13);
    // straps with a padded middle, ladders and ratchets
    const over = (x0, dx, h, w, g) => { const n = 14, p = [], W = []; for (let k = 0; k <= n; k++) { const a = Math.PI * k / n; p.push([x0 + dx * Math.sin(a), .026 + Math.pow(Math.sin(a), .72) * h, -Math.cos(a) * (.0635 + .004 * Math.sin(a * 2) ** 2)]); W.push(w * (.45 + .55 * cl(Math.sin(a) * 1.9 - .55))); } s.strap(p, [Math.cos(.28), -.0, 0], W, .0055, g); const r = p[11]; s.tube([[r[0] - .016, r[1] + .006, r[2] + .006], [r[0] + .016, r[1] + .006, r[2] + .006]], .0085, 17, 6); s.strap([p[11], p[12], p[13]].map(q => [q[0], q[1] + .008, q[2] + .010]), [1, 0, 0], [.010, .012, .008], .003, 17); };
    over(.090, .010, .120, .024, 19); over(-.030, .050, .176, .034, 19);
  }
  s.M = p => p; return s.geo();
}
export function poleGeo(lo) {
  const s = new Soup(), S = lo ? 5 : 10; const lathe = (q, g, n = S, sq = 1) => s.loft(q.map(([y, r]) => Array.from({ length: n }, (_, k) => { const a = -k / n * 6.28318; return [Math.cos(a) * r, y, Math.sin(a) * r * sq]; })).reverse(), g, { sm: .5 });
  lathe([[.062, .004], [.060, .014], [.052, .0185], [.040, .0185], [.030, .015]], 13, S, 1.25); const G = [[.030, .0150]]; for (let k = 0; k < (lo ? 1 : 4); k++) G.push([.020 - k * .026, .0165], [.008 - k * .026, .0142]); G.push([-.080, .0155], [-.096, .0125], [-.100, .0095]); lathe(G, 15, S, 1.2);
  lathe([[-.099, .0085], [-.30, .0085], [-.62, .0078], [-1.02, .0062], [-1.075, .0058]], 14); lathe([[-1.075, .0065], [-1.09, .006], [-1.112, .002]], 17); lathe([[-1.000, .009], [-1.012, .0125], [-1.018, .036], [-1.021, .046], [-1.026, .046], [-1.024, .034], [-1.030, .011], [-1.040, .009]], 13, lo ? 7 : 16);
  if (!lo) { const p = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2; p.push([Math.sin(a) * .021, .046 - .078 * (.5 - .5 * Math.cos(a)), .022 + .020 * (.5 - .5 * Math.cos(a)) + .004 * Math.sin(a * 2)]); } s.strap(p, [0, 0, 1], .0085, .0014, 19); }
  return s.geo(p => [Math.atan2(p[2], p[0]) * .01, p[1]]);
}
