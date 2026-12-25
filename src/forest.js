// The forest: about a million trees placed from aerial photos. Close trees are real geometry, distant ones are lit pictures of the same trees.
import * as THREE from 'three';
import { U, HEIGHT, NOISE, ATMO, SHADOW, mat, blit } from './shaders.js';
import { sstep, clamp } from './mountain.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// needle and twig pictures, painted once
function sprayTexture() {
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(5); g.clearRect(0, 0, W, H);
  // left half: conifer bough (root at bottom, tip at top). right half: bare aspen twigs
  const bough = (x0, w, y0, y1) => { g.lineCap = 'round'; const L = y0 - y1;
    for (let k = 0; k < 3; k++) for (let i = 0; i < 74; i++) { const t = i / 74, y = y0 - t * L, side = i & 1 ? 1 : -1, len = w * .5 * Math.pow(1 - t, .62) * (.72 + r() * .36) * (1 - .55 * Math.exp(-t * 9)); const an = .62 + r() * .35;
      const ex = x0 + side * len * Math.sin(an + .35), ey = y - len * Math.cos(an) * .8; const n = 18;
      for (let q = 0; q < n; q++) { const u = q / n, px = x0 + (ex - x0) * u, py = y + (ey - y) * u, s = 7 + r() * 8; const v = 90 + r() * 120 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2.1; g.beginPath(); g.moveTo(px, py); const a = -Math.PI / 2 + side * (.3 + r() * 1.1) + (r() - .5) * .9; g.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s); g.stroke(); } }
    g.strokeStyle = 'rgb(70,70,70)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1 + 10); g.stroke(); };
  bough(128, 236, 506, 8);
  const twig = (x, y, a, l, w, d) => { const n = 6; g.strokeStyle = `rgb(150,150,150)`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { a += (r() - .5) * .34; x += Math.cos(a) * l / n; y += Math.sin(a) * l / n; g.lineTo(x, y); if (d > 0 && r() < .85) { g.stroke(); twig(x, y, a + (r() < .5 ? -1 : 1) * (.45 + r() * .4), l * .55, w * .6, d - 1); g.strokeStyle = `rgb(150,150,150)`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
  g.save(); g.beginPath(); g.rect(258, 0, 252, 512); g.clip(); twig(384, 508, -Math.PI / 2, 330, 6, 3); twig(384, 440, -Math.PI / 2 - .5, 220, 4, 3); twig(384, 430, -Math.PI / 2 + .5, 230, 4, 3); g.restore();
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
}
// close-up needles: every twig and needle drawn. red = brightness, green = bare stem, blue = how near the tip
function needleTexture() {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), r = rng(77), bins = new Map(); g.lineCap = 'round';
  const line = (k, x0, y0, x1, y1) => { let b = bins.get(k); if (!b) bins.set(k, b = new Path2D()); b.moveTo(x0, y0); b.lineTo(x1, y1); };
  const flush = (w) => { for (const k of [...bins.keys()].sort((a, b) => a - b)) { const v = (k & 15) * 15 + 25, b = (k >> 4) * 60 + 10; g.strokeStyle = `rgb(${v},0,${b})`; g.lineWidth = w; g.stroke(bins.get(k)); } bins.clear(); };
  const twig = (x, y, a, l, sub, dark) => { const n = Math.max(2, Math.round(l / 3.1)), bend = (r() - .5) * .5; for (let i = 0; i <= n; i++) { const t = i / n, an = a + bend * t, L = (10 + 6 * r()) * (t > .9 ? .8 : 1) * (.7 + .3 * Math.min(1, t * 5)); const tip = Math.min(3, t * 3.4 | 0); for (const s of [-1, 1]) { const q = an + s * (.75 - .35 * t + (r() - .5) * .5); line(Math.max(0, Math.min(15, (4 + r() * 7 + t * 3 - dark) | 0)) + tip * 16, x, y, x + Math.cos(q) * L, y + Math.sin(q) * L); } if (sub && i > 2 && i % 11 === 5 && t < .82) { const s = (i >> 3) & 1 ? 1 : -1; twig(x, y, an + s * (.62 + r() * .25), l * (.34 - .20 * t) * (.7 + r() * .6), 0, dark); } x += Math.cos(an) * l / n; y += Math.sin(an) * l / n; } };
  const stem = (x0, y0, x1, y1, w) => { g.strokeStyle = 'rgb(110,255,60)'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const N = 13; for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const t = (i + (s > 0 ? .5 : 0) + r() * .35) / N, y = 1000 - t * 925, L = 520 * Math.pow(1 - t, .66) * (.62 + r() * .48) * (1 - .6 * Math.exp(-t * 6)), a = -Math.PI / 2 + s * (.98 - .36 * t + (r() - .5) * .22); if (L > 18) { stem(512, y, 512 + Math.cos(a) * L * .6, y + Math.sin(a) * L * .6, 3.6 - 2 * t); twig(512 + Math.cos(a) * 14, y + Math.sin(a) * 14, a, L, 1, r() < .3 ? 3 : 0); } } flush(2.1); stem(512, 1016, 512, 90, 6); twig(512, 700, -Math.PI / 2, 670, 0, 0); flush(2.1);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
}
// one tree. aB: x = colour group (0 bough, 1 trunk, 2 aspen bark, 3 twig, 4 dead wood), y = shade inside the crown, z = sway, w = snow catch
function growTree(kind, seed, fine = 0) {
  const lod = 0, r2 = rng(seed + 900), r = rng(seed), P = [], N = [], T = [], B = [], I = []; let H = 1, rad = .16;
  const v = (p, n, u, w, g, ao, sw, sn) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push(u, w); B.push(g, ao, sw, sn); return P.length / 3 - 1; };
  const trunk = (h, r0, g, lean = 0) => { const S = fine ? 12 : 6, K = fine ? 10 : 4; for (let j = 0; j <= K; j++) for (let i = 0; i <= S; i++) { const t = j / K, a = i / S * 6.2832, R = r0 * (1 - t * .93) * (j ? 1 : 1.35); const n = V3(Math.cos(a), .05, Math.sin(a)); v(V3(n.x * R + lean * t * t, t * h, n.z * R), n, i / S, t, g, .75, t * t * .5, 0); } const o = P.length / 3 - (K + 1) * (S + 1); for (let j = 0; j < K; j++) for (let i = 0; i < S; i++) { const a = o + j * (S + 1) + i; I.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2); } };
  // a drooping bough: a shallow roof shape so it reads from every side and holds snow on top
  const bough = (y, az, len, w, up, droop, g, ao, snow) => { const seg = lod ? 1 : 2, dx = Math.cos(az), dz = Math.sin(az), sx = -dz, sz = dx; const o = P.length / 3; const jj = (r() - .5) * .3; if (fine && g === 0) return fineBough(y, az, len, w, up, droop, ao, snow, jj); for (let i = 0; i <= seg; i++) { const t = i / seg, e = len * t, h = y + e * up - droop * len * t * t; const wd = w * (i === 0 ? .55 : 1) * (i === seg ? .75 : 1); for (let k = -1; k <= 1; k++) { const p = V3(dx * e + sx * wd * k, h - Math.abs(k) * wd * (.42 + jj), dz * e + sz * wd * k); const n = V3(dx * .55 + sx * k * .55, .75 + (1 - t) * .1, dz * .55 + sz * k * .55).normalize(); v(p, n, .25 + .235 * k, .015 + t * .97, g, ao * (.45 + .55 * t), .25 + y * .5 + t * .35, snow * (.55 + .45 * (1 - Math.abs(k) * .5))); } } for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) { const a = o + i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } };
  const fineBough = (y, az, len, w, up, droop, ao, snow, jj) => {
    const big = len > .05 ? 1 : 0, sm = Math.max(.004, w), grid = (nu, nv, f, g, a, sw, sn) => { const Q = []; for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) Q.push(f(i / nu, k / nv * 2 - 1)); const o = P.length / 3; for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const at = (a2, b2) => Q[Math.max(0, Math.min(nu, a2)) * (nv + 1) + Math.max(0, Math.min(nv, b2))], du = at(i + 1, k).clone().sub(at(i - 1, k)), dv = at(i, k + 1).clone().sub(at(i, k - 1)), n = dv.cross(du).normalize(); if (n.y < 0) n.negate(); const p = Q[i * (nv + 1) + k], t = i / nu, q = k / nv; v(p, n, q, .985 - 0 * t - t * .97, g, a(t, q * 2 - 1), .25 + y * .5 + t * .35, sn); } for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const b = o + i * (nv + 1) + k; I.push(b, b + 1, b + nv + 1, b + 1, b + nv + 2, b + nv + 1); } };
    const surf = (a, L, W, dn, roll) => { const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, ph = r2() * 9; return (t, k) => { const e = L * t, ak = Math.abs(k), dr = W * (.12 * ak + (.34 + jj) * ak * ak) * (.6 + .4 * t) + .10 * W * Math.sin(k * 5 + t * 7 + ph) * ak; return V3(dx * e + sx * W * k * 1.08, y + e * up - droop * L * t * t - dr - dn + roll * W * k, dz * e + sz * W * k * 1.08); }; };
    const S0 = surf(az, len, sm, 0, 0); grid(big ? 5 : 2, big ? 6 : 2, S0, 0, (t, k) => ao * (.5 + .5 * t) * (.85 + .15 * Math.abs(k)), 0, snow);
    if (big) { const s = r2() < .5 ? -1 : 1; grid(3, 4, surf(az + s * (.3 + r2() * .3), len * (.62 + r2() * .22), sm * .72, sm * .22, s * .25), 0, (t) => ao * (.28 + .5 * t), 0, snow * .5); }
    // the snow it is carrying: separate lumps that thin out toward the needles
    if (snow > .44) { const f1 = 3 + r2() * 4, p1 = r2() * 6.3, p2 = r2() * 6.3, th = Math.min(.34 * sm, .0115) * (.55 + .6 * snow); const prof = t => Math.pow(Math.max(0, 1 - t), .55) * (1 - .55 * Math.exp(-t * 7)); const F = (t0, k) => { const t = .06 + t0 * .90, w1 = prof(t) * (.72 + .22 * Math.sin(t * 17 + p1) * Math.sign(k || 1) + .12 * Math.sin(t * 31 + p2)), q = S0(t, k * w1 * .92), lump = .62 + .42 * Math.sin(t * f1 * 4 + p2 + k * 1.9) * Math.cos(k * 2.6 + t * 9 + p1), edge = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(k), 2.6)), .5) * Math.min(1, t0 * 7) * Math.min(1, (1 - t0) * 6); q.y += th * (edge * lump * 1.25 - .16); return q; }; grid(big ? 9 : 4, big ? 7 : 4, F, 6, (t, k) => ao * .35 + .65, 0, 1); }
  };
  // a dark inner body, so you never see straight through a healthy tree
  const core = (o, k) => { const S = 9, K = 7, o0 = P.length / 3; for (let j = 0; j <= K; j++) for (let i = 0; i <= S; i++) { const t = j / K, a = i / S * 6.2832 + j * .3, R = o.w * o.prof(t) * k * (j && j < K ? .55 + .9 * r() : .9); const n = V3(Math.cos(a), .35, Math.sin(a)).normalize(); v(V3(Math.cos(a) * R, o.base + (.97 - o.base) * t - .01, Math.sin(a) * R), n, i / S, t, 5, .25 + .4 * t, t * .5, 0); } for (let j = 0; j < K; j++) for (let i = 0; i < S; i++) { const a = o0 + j * (S + 1) + i; I.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2); } };
  const conifer = (o) => { trunk(.97, o.tr, 1, 0); rad = o.w * 1.1; core(o, o.core ?? .5); let az = r() * 6; for (let j = 0; j < o.n; j++) { const t = Math.pow((j + r() * .9) / o.n, .86), y = o.base + (.985 - o.base) * t; az += 2.39996 + (r() - .5) * .7; const c = o.clump ? .62 + .5 * Math.sin(t * 21 + az * .5) * o.clump : 1; const l = Math.max(.014, o.prof(t) * o.w * (j % 3 ? .8 + r() * .36 : .42 + r() * .3) * c); bough(y, az, l, l * (.42 + r() * .16) + .009, o.up + t * .8 + (r() - .5) * .12, o.droop * (1 - t * .75), 0, .3 + .7 * Math.pow(t, .5), .45 + r() * .75); } for (let i = 0; i < 3; i++) bough(.955, i * 2.1, .02, .008, 1.6, 0, 0, 1, .6); };
  if (kind === 'fir') conifer({ tr: .011, w: .135 + r() * .035, base: .03, n: 235, core: .17, up: -.02, droop: .55, prof: t => Math.pow(1 - t, .8) * (1 - .3 * Math.exp(-t * 14)) + .012 });
  else if (kind === 'spruce') conifer({ tr: .013, w: .185 + r() * .035, base: .035, n: 260, core: .17, clump: .25, up: .02, droop: .58, prof: t => Math.pow(1 - t, .74) * (1 - .3 * Math.exp(-t * 12)) + .012 });
  else if (kind === 'young') conifer({ tr: .015, w: .28, base: .01, n: 140, core: .2, up: .1, droop: .45, prof: t => Math.pow(1 - t, .9) + .014 });
  else if (kind === 'pine') conifer({ tr: .0095, w: .125, base: .32 + r() * .1, n: 150, core: .12, clump: .6, up: .25, droop: .42, prof: t => Math.pow(Math.sin(Math.min(1, t * .9 + .12) * Math.PI * .97), .75) * .95 + .03 });
  else if (kind === 'krum') { rad = .5; for (let s = 0; s < 4; s++) { const ox = (r() - .3) * .5, oz = (r() - .5) * .5, h = .6 + r() * .4; for (let j = 0; j < 8; j++) { const t = j / 7; for (let i = 0; i < 4; i++) { const az = r() * 6.283, l = .34 * (1 - t * .75) * (.7 + r() * .5) * (Math.cos(az) > 0 ? 1.35 : .6); const b0 = P.length / 3; bough(.06 + t * h * .85, az, l, l * .5, .15, .4, 0, .5 + .5 * t, 1.3); for (let q = b0; q < P.length / 3; q++) { P[q * 3] += ox; P[q * 3 + 2] += oz; } } } } }
  else if (kind === 'snag') { trunk(.96, .014, 4, .02); rad = .08; for (let i = 0; i < 26; i++) { const t = .2 + r() * .75; bough(t, r() * 6.283, .05 + .09 * (1 - t), .012, .1, .6, 4, .9, .6); } }
  else if (kind === 'aspen') { trunk(.9, .0115, 2, (r() - .5) * .06); rad = .16; for (let i = 0; i < 20; i++) { const t = .4 + .55 * (i / 20), az = i * 2.4 + r(), l = .24 * (1.05 - t) + .05, dx = Math.cos(az), dz = Math.sin(az); for (let q = 0; q < 2; q++) { const a2 = q * 1.57, sx = -dz * Math.cos(a2), sy = Math.sin(a2), sz = dx * Math.cos(a2), w = l * .42, up = 1.15; const n = V3(dx * .5, .7, dz * .5).normalize(); const o = P.length / 3; for (const [e, k] of [[0, -1], [0, 1], [1, -1], [1, 1]]) v(V3(dx * l * e + sx * w * k, t + l * up * e + sy * w * k, dz * l * e + sz * w * k), n, .75 + .24 * k, .01 + e * .98, 3, .95, .4 + e * .5, .22); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); g.userData.rad = Math.max(rad * 1.25, .1); return g;
}
export const KINDS = [['fir', 11], ['fir', 27], ['spruce', 5], ['spruce', 58], ['young', 7], ['pine', 9], ['krum', 3], ['aspen', 21], ['snag', 13], ['fir', 91]];
const CELL_W = 128, CELL_H = 256, ELS = [0, .42, .85, 1.3];

// how trees are coloured and lit, shared by near and far versions
const LEAF = /* glsl */`uniform float uTreeSnow;
vec3 treeLight(vec3 P,vec3 n,vec3 alb,float ao,float sh,float thin){vec3 V=normalize(uCam-P);vec3 E=mainLight(P.y)*sh;float nl=dot(n,uLDir);float w=mix(.12,.45,thin);float d=clamp((nl+w)/(1.+w),0.,1.);float back=pow(max(dot(-V,uLDir),0.),4.)*thin*.55;return alb/PI*(E*(d+back)*mix(.45,1.,ao)+(ambient(n,1.)+lamps(P,n))*ao*.95);}
vec3 treeAlb(float g,float lum,float tint,float snow){vec3 c=g>4.5?vec3(.02,.034,.024)*(.5+tint):g<.5?mix(vec3(.020,.040,.028),vec3(.052,.078,.045),lum)*(.8+.5*tint):g<1.5?vec3(.085,.062,.048)*(.6+lum*.6):g<2.5?vec3(.55,.54,.47)*(.75+.3*lum):g<3.5?vec3(.21,.175,.15):vec3(.24,.21,.19);return mix(c,vec3(.86,.89,.92),snow);}
`;
export class Forest {
  constructor(renderer, scene, shadowScene, mt, q) {
    this.r = renderer; this.m = mt; this.scene = scene; this.q = q; const tex = this.tex = sprayTexture(); this.texH = needleTexture();
    this.geos = KINDS.map(([k, s]) => growTree(k, s)); this.rad = this.geos.map(g => g.userData.rad);
    this.bake(); this.plant();
    // ---- distant trees ----
    const uni = { tA: { value: this.atlas[0].texture }, tN: { value: this.atlas[1].texture }, uNear: { value: q.treeNear }, uFar: { value: q.treeFar }, uRad: { value: this.rad }, uThin: { value: q.treeThin } };
    this.uni = uni; const NK = KINDS.length;
    const BVS = (depth) => HEIGHT + `in vec2 corner;in vec4 iA;in vec2 iP;uniform vec3 uCam,uLDir;uniform float uNear,uFar,uThin,uRad[${NK}],uTime,uGust;uniform vec4 uCh;${depth ? 'uniform float uMaxD;' : ''}
      out vec2 vU;out vec2 vU2;flat out vec4 vI;out float vF;${depth ? '' : 'out vec3 vP;flat out vec3 vR;flat out vec3 vUp;flat out float vD;flat out float vEm;'}
      void main(){vec2 p=uCh.xy+iP*uCh.z;float rnd=iA.z;float d=distance(p,uCam.xz);
       float keep=d<uNear*2.?1.:clamp(uThin*uFar/(d*d*.0011+uFar*.12)*.42,.035,1.);float grow=1.;
       if(iA.w>keep||d>uFar*1.0||d<uNear*.82${depth ? '||d>uMaxD' : ''}){gl_Position=vec4(2.,2.,2.,1.);vF=0.;return;}
       float edge=1.-smoothstep(keep*.8,keep,iA.w);grow=min(1./sqrt(max(keep,.05)),2.1);grow=mix(1.,grow,.55);
       float h=iA.x*255.*.13;float g=groundH(p,0.)-.25;int k=int(iA.y*255.+.5);float w=h*uRad[k]*grow;h*=mix(1.,grow,.25)*mix(.55,1.,edge);
       vec3 c=vec3(p.x,g,p.y);
       ${depth ? 'vec3 V=normalize(uLDir+vec3(0.,.001,0.));' : 'vec3 V=normalize(uCam-(c+vec3(0.,h*.5,0.)));'}
       float el=asin(clamp(V.y,-1.,1.));float e=el<=0.?0.:el<.42?el/.42:el<.85?1.+(el-.42)/.43:min(2.+(el-.85)/.45,3.);float e0=floor(e+rnd*.999*step(.02,fract(e)));e0=min(e0,3.);float ea=e0<.5?0.:e0<1.5?.42:e0<2.5?.85:1.3;
       vec3 R=normalize(cross(vec3(0,1,0),V));vec3 F=normalize(vec3(V.x,0.,V.z)+1e-5);vec3 B=e0<.5?vec3(0,1,0):normalize(cos(ea)*vec3(0,1,0)-sin(ea)*F*1.);
       float sw=sin(uTime*(1.1+rnd)+rnd*40.+p.x*.05)*uGust*.012*h*max(corner.y,0.);
       float hh=.5*(cos(ea)+2.*uRad[k]*sin(ea))*1.04+.01;   // half height of the picture
       vec3 mid_=c+vec3(0.,h*.5,0.);vec3 W=mid_+R*(corner.x*2.-1.)*w*1.06+B*(corner.y*2.-1.)*h*hh*mix(1.,1.,0.)+R*sw;
       vF=smoothstep(uNear*.86,uNear,d);if(fract(rnd*7.13)<.5&&false)vF=1.;
       float fx=rnd*17.;float mir=fract(fx)<.5?1.:-1.;vec2 q=vec2(corner.x*mir+(mir<0.?1.:0.),corner.y);vU=(vec2(float(k),e0)+vec2(.02)+q*.96)/vec2(${NK}.,4.);vI=vec4(iA.x,rnd,float(k),mir);vU2=corner;
       ${depth ? 'gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);' : 'vP=W;vR=R;vUp=B;vD=d;vEm=ea;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(W-uCam),1.);'}}`;
    this.farMat = mat({ uniforms: uni, a2c: q.msaa, vs: BVS(false), fs: `precision highp sampler2DShadow;` + NOISE + ATMO + SHADOW + LEAF + `in vec2 vU,vU2;flat in vec4 vI;in float vF;in vec3 vP;flat in vec3 vR,vUp;flat in float vD,vEm;out vec4 o;uniform sampler2D tA,tN;
      void main(){vec4 a=texture(tA,vU);float al=a.a;al*=1.+max(0.,min(3.,log2(vD/70.)))*.32;if(vF<1.&&h12(gl_FragCoord.xy*.71+vI.y*9.)>vF)discard;if(al<.34)discard;vec4 nn=texture(tN,vU);a.rgb/=max(a.a,.05);nn.xyz=nn.xyz/max(nn.a,.05)*2.-1.;
       vec3 V=normalize(cross(vR,vUp));if(vEm<.01)V=normalize(cross(vR,vec3(0,1,0)));vec3 n=normalize(vR*nn.x*vI.w+vUp*nn.y+V*nn.z);
       float g=vI.z>6.5&&vI.z<7.5?(a.r>.5?2.:3.):vI.z>7.5&&vI.z<8.5?4.:(a.g<.02?1.:0.);float sn=smoothstep(1.0-uTreeSnow*1.2,1.26-uTreeSnow*1.05,a.g*1.35+(fract(vI.y*13.)-.5)*.3+n.y*.12);
       vec3 alb=treeAlb(g,a.r,vI.y,sn);float hgt=vU2.y;float sh=sunlit(vP,vec3(0,1,0));float ao=a.b*mix(.55,1.,smoothstep(0.,.7,hgt));
       vec3 c=treeLight(vP,n,alb,ao,sh,.6-.3*sn);o=vec4(aerial(c,vP),1.);${q.msaa ? 'o.a=clamp((al-.34)/max(fwidth(al),.001)+.5,0.,1.);' : ''}}` });
    this.farDepth = mat({ uniforms: Object.assign({ uMaxD: { value: 600 } }, uni), vs: BVS(true), fs: `in vec2 vU,vU2;flat in vec4 vI;in float vF;uniform sampler2D tA;out vec4 o;void main(){if(texture(tA,vU).a<.4)discard;o=vec4(1.);}` });
    this.group = new THREE.Group(); scene.add(this.group); this.sgroup = new THREE.Group(); shadowScene.add(this.sgroup);
    const base = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
    for (const c of this.chunks) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', this.cornerA ||= new THREE.BufferAttribute(base, 2)); g.setIndex(this.cornerI ||= new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); g.setAttribute('position', this.posA ||= new THREE.BufferAttribute(new Float32Array(12), 3));
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(c.xz, 2, true)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(c.a, 4, true)); g.instanceCount = c.n;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x + c.s / 2, c.y, c.z + c.s / 2), c.s * .72 + c.dy); const uc = new THREE.Vector4(c.x, c.z, c.s, 0);
      const mk = (m) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.userData.uc = uc; o.onBeforeRender = (r, s, cam, geo, mt2) => { mt2.uniforms.uCh.value = uc; mt2.uniformsNeedUpdate = true; }; return o; };
      c.mesh = mk(this.farMat); this.group.add(c.mesh); c.sm = mk(this.farDepth); this.sgroup.add(c.sm);
    }
    this.farMat.uniforms.uCh = { value: new THREE.Vector4() }; this.farDepth.uniforms.uCh = { value: new THREE.Vector4() };
    // ---- close trees ----
    const NVS = (depth, hero) => `uniform float uHero,uTreeSnow;in vec4 aB;in vec4 iT;in vec4 iR;uniform vec3 uCam;uniform float uTime,uGust,uNear;out vec2 vU;out vec4 vB;out vec3 vN;out vec3 vP;out float vF;flat out vec2 vRn;
      void main(){float h=iR.x,a=iR.y;mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));vec3 p=position*h;${hero ? 'if(aB.x>5.5)p.y-=(1.-smoothstep(.15,.75,uTreeSnow))*.014*h;' : ''}p.xz=m*p.xz;vec3 n=normal;n.xz=m*n.xz;float ph=uTime*(1.2+iR.z)+iR.z*30.+iT.x*.07;float sw=(sin(ph)+.5*sin(ph*2.3+position.y*3.))*uGust*.018*h*aB.z;p.x+=sw;p.z+=sw*.4;p.y+=sin(ph*2.9+position.x*40.)*uGust*.02*aB.z;
       if(iT.w>0.){float am=fract(iT.w),id=floor(iT.w),sd=mod(id,2.)*2.-1.,an=floor(id*.5)*.09817477;vec2 dr=vec2(cos(an),sin(an)),rd=p.xz/(length(p.xz)+.05);float lo=smoothstep(4.6,1.3,p.y),w=lo*smoothstep(-.45,.7,dot(rd,vec2(-dr.y,dr.x)*sd))+.16*(1.-lo);p.xz+=dr*am*(aB.z*w*1.25+.03*h*pow(max(position.y,0.),1.7));p.y-=am*aB.z*(w*.4-.05*sin(uTime*26.+position.x*70.+position.y*40.));}
       vec3 W=iT.xyz+p;vU=uv;vB=aB;vN=n;vP=W;vRn=vec2(iR.z,fract(iR.w)*2.);vF=1.-smoothstep(uNear*.9,uNear,distance(iT.xz,uCam.xz));gl_Position=${depth ? 'projectionMatrix*viewMatrix*vec4(W,1.)' : 'projectionMatrix*vec4(mat3(viewMatrix)*(W-uCam),1.)'};${depth ? '' : hero ? 'vF=1.-smoothstep(uHero*.82,uHero,distance(iT.xz,uCam.xz));if(vF<=0.)gl_Position=vec4(3.,3.,3.,1.);' : 'if(iR.w>=1.){vF=-smoothstep(uHero*.82,uHero,distance(iT.xz,uCam.xz));if(vF>=0.)gl_Position=vec4(3.,3.,3.,1.);}'}}`;
    const heroR = { value: q.treeHero || 0 }; this.heroR = heroR; const nu = { tS: { value: tex }, tH: { value: this.texH }, uNear: uni.uNear, uHero: heroR };
    this.nearMat = mat({ side: THREE.DoubleSide, uniforms: nu, a2c: q.msaa, vs: NVS(false), fs: `precision highp sampler2DShadow;` + NOISE + ATMO + SHADOW + LEAF + `in vec2 vU;in vec4 vB;in vec3 vN,vP;in float vF;flat in vec2 vRn;out vec4 o;uniform sampler2D tS,tH;
      void main(){float uTS=uTreeSnow*(1.-vRn.y);float al=1.,lum=.5;bool card=vB.x<.5||(vB.x>2.5&&vB.x<4.5);if(vB.x<.5){vec4 t=texture(tH,vec2((vU.x-.015)/.47,vU.y));al=t.a*(1.+min(distance(vP,uCam),40.)*.028);lum=clamp(t.r/max(t.a,.05)*1.25,0.,1.);}else if(card){vec4 t=texture(tS,vU);al=t.a;lum=t.r;}if(al<.3)discard;if(vF>=0.){if(vF<1.&&h12(gl_FragCoord.xy*.71)>vF)discard;}else if(1.-h12(gl_FragCoord.xy*.71)>-vF)discard;float cd=distance(vP,uCam);if(cd<3.&&h12(gl_FragCoord.xy*.37)>smoothstep(.7,3.,cd))discard;vec3 n=normalize(vN);
       float sn=0.;if(vB.w>0.){float k=fbm2(vP.xz*2.1+vP.y*2.6);sn=smoothstep(1.04-uTS*1.12,1.16-uTS*1.0,vB.w*.55+(k-.45)*1.5+n.y*.12+(lum-.5)*.2);}else if(!card){sn=smoothstep(.62,.8,fbm2(vP.xz*4.+vP.y*1.3)+uTS*.2-.15)*step(.3,-dot(n.xz,normalize(vec2(1.,.2))));}
       if(vB.x>1.5&&vB.x<2.5){float b=vn(vec2(atan(n.x,n.z)*3.,vP.y*5.));lum=b>.76?.0:.8;if(b>.76)sn*=.3;}
       n=normalize(n+(vec3(vn(vP.xz*21.+vP.y*9.),vn(vP.zy*23.),vn(vP.xy*19.))-.5)*(.5+sn*.4));
       vec3 alb=vB.x>1.5&&vB.x<2.5&&lum<.1?vec3(.05):treeAlb(vB.x,lum,vRn.x,sn);float sh=sunlit(vP,vec3(0,.6,0)+uLDir*.8);vec3 c=treeLight(vP,n,alb,vB.y,sh,card?.65-.35*sn:.1);o=vec4(aerial(c,vP),${q.msaa ? 'clamp((al-.3)/max(fwidth(al),.001)+.5,0.,1.)' : '1.'});}` });
    this.heroMat = mat({ side: THREE.DoubleSide, uniforms: nu, a2c: q.msaa, vs: NVS(false, true), fs: `precision highp sampler2DShadow;` + NOISE + ATMO + SHADOW + LEAF + `in vec2 vU;in vec4 vB;in vec3 vN,vP;in float vF;flat in vec2 vRn;out vec4 o;uniform sampler2D tH;
      void main(){float uTS=uTreeSnow*(1.-vRn.y);float cd=distance(vP,uCam);if(vF<1.&&h12(gl_FragCoord.xy*.71)>vF)discard;if(cd<2.2&&h12(gl_FragCoord.xy*.37)>smoothstep(.6,2.2,cd))discard;vec3 n=normalize(vN),V=normalize(uCam-vP);int g=int(vB.x+.5);float al=1.,sn=0.,thin=.1,ao=vB.y;vec3 a;
       if(g==0){vec4 t=texture(tH,vU);al=t.a;if(al<.32)discard;vec3 q=t.rgb/max(t.a,.05);float up=gl_FrontFacing==(dot(cross(dFdx(vP),dFdy(vP)),V)>0.)?1.:1.;float under=step(dot(n,V),0.);if(under>.5)n=normalize(n*vec3(1.,.15,1.)+V*.6);
        vec3 deep=vec3(.012,.026,.017),mid=vec3(.040,.072,.040),tip=vec3(.085,.125,.070);a=mix(deep,mid,smoothstep(.1,.55,q.r));a=mix(a,tip,smoothstep(.5,1.,q.r)*(.4+.6*q.b));a*=.75+.5*vRn.x;a=mix(a,vec3(.075,.052,.036),step(.5,q.g)*.9);
        float k=fbm2(vP.xz*2.3+vP.y*2.6),fk=vn(vU*vec2(330.,390.)+vRn.x*40.);sn=(1.-under)*smoothstep(.86-uTS*.95,1.26-uTS*.95,vB.w*.40+(k-.42)*1.5+(fk-.5)*.30+(q.r-.4)*.75);a=mix(a,vec3(.86,.89,.92),sn*.93);thin=.55-.2*sn;ao*=mix(.55,1.,q.r)*(1.-.45*under);n=normalize(n+(vec3(q.r,fk,q.b)-.5)*.7);}
       else if(g==6){if(uTS<.12||dot(n,V)<-.02)discard;{float t=(.985-vU.y)/.97,e=min(min(vU.x,1.-vU.x)*3.4,min(t,1.-t)*5.);if(e<.55+(fbm2(vP.xz*5.5+vP.y*3.)-.5)*1.7)discard;}a=vec3(.88,.905,.935);thin=.5;vec3 w=vec3(vn(vP.xz*9.+vP.y*3.),vn(vP.zy*11.),vn(vP.xy*10.))-.5;n=normalize(n+w*.42+(vec3(vn(vP.xz*46.),vn(vP.zy*51.),vn(vP.xy*48.))-.5)*.18);ao=mix(ao,1.,.5)*smoothstep(-.7,.35,n.y);if(dot(n,V)<0.)n=normalize(n-V*dot(n,V)*1.2);}
       else if(g==1){float an=atan(vN.x,vN.z);vec2 u=vec2(an*4.6+sin(vP.y*1.7)*.25,vP.y*2.1);float f=vn(u*vec2(1.,1.6))*.6+vn(u*vec2(2.6,5.))*.4,pl=smoothstep(.30,.55,f);a=mix(vec3(.030,.021,.016),mix(vec3(.13,.095,.072),vec3(.20,.165,.135),vn(u*3.1)),pl);float dx=vn(u*vec2(1.,1.6)+vec2(.25,0.))-vn(u*vec2(1.,1.6)-vec2(.25,0.));vec3 tg=normalize(vec3(n.z,0.,-n.x));n=normalize(n-tg*dx*.9);sn=smoothstep(.60,.72,fbm2(vP.xz*3.+vP.y*1.6)+uTS*.18-.12+f*.10)*step(.2,-dot(vN.xz,normalize(vec2(1.,.2))));a=mix(a,vec3(.87,.9,.93),sn);ao=mix(.6,1.,pl)*.85;}
       else a=treeAlb(vB.x,.4,vRn.x,0.);
       float sh=sunlit(vP,vec3(0,.6,0)+uLDir*.8);vec3 c=treeLight(vP,n,a,ao,sh,thin);o=vec4(aerial(c,vP),${q.msaa ? 'g==0?clamp((al-.32)/max(fwidth(al),.001)+.5,0.,1.):1.' : '1.'});}` });
    this.nearDepth = mat({ side: THREE.DoubleSide, uniforms: nu, vs: NVS(true), fs: `in vec2 vU;in vec4 vB;uniform sampler2D tS;out vec4 o;void main(){if((vB.x<.5||(vB.x>2.5&&vB.x<4.5))&&texture(tS,vU).a<.35)discard;o=vec4(1.);}` });
    this.near = this.geos.map((g0) => { const g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const cap = 420; const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', a); g.setAttribute('iR', b); g.instanceCount = 0; const m = new THREE.Mesh(g, this.nearMat); m.frustumCulled = false; scene.add(m); const s = new THREE.Mesh(g, this.nearDepth); s.frustumCulled = false; shadowScene.add(s); return { g, a, b, cap, m, s }; });
    this.hero = this.geos.map((_, k) => { const [kind, seed] = KINDS[k]; if (!heroR.value || kind === 'aspen' || kind === 'snag') return null; const g0 = growTree(kind, seed, 1), g = new THREE.InstancedBufferGeometry(); for (const q in g0.attributes) g.setAttribute(q, g0.attributes[q]); g.setIndex(g0.index); const cap = 24, a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', a); g.setAttribute('iR', b); g.instanceCount = 0; const m = new THREE.Mesh(g, this.heroMat); m.frustumCulled = false; scene.add(m); return { g, a, b, cap, m, n: 0 }; });
    this.last = V3(1e9, 0, 0); this.moving = 0;
  }
  bake() {   // pictures of each tree from four heights: colour group, snow catch, shade; and its surface direction
    const NK = KINDS.length, W = NK * CELL_W, H = 4 * CELL_H; const mk = () => new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, samples: 4, anisotropy: 4 }); this.atlas = [mk(), mk()];
    const r = this.r, sc = new THREE.Scene(); const vs = `in vec4 aB;out vec2 vU;out vec4 vB;out vec3 vN,vNw;void main(){vU=uv;vB=aB;vNw=normal;vN=mat3(viewMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
    const fs = (k) => NOISE + `in vec2 vU;in vec4 vB;in vec3 vN,vNw;out vec4 o;uniform sampler2D tS;uniform float uAsp;void main(){float al=1.,l=.5;if(vB.x<.5||(vB.x>2.5&&vB.x<4.5)){vec4 t=texture(tS,vU);al=t.a;l=t.r;}if(al<.3)discard;${k ? 'vec3 n=normalize(vN);if(n.z<0.&&vB.x>.5)n=-n;o=vec4(n*.5+.5,1.);' : 'float g=vB.x>4.5?.04:vB.x>1.5&&vB.x<2.5?.8:l*.9;float s=vB.w*(.25+vn(gl_FragCoord.xy*.22+vU*3.)*1.05)*.74*smoothstep(-.1,.45,vNw.y);o=vec4(g,vB.x<.5||vB.x>2.5?max(s,.03):0.,vB.y,1.);'}}`;
    const mats = [0, 1].map(k => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs(k), uniforms: { tS: { value: this.tex }, uAsp: { value: 1 } }, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(this.geos[0], mats[0]); mesh.frustumCulled = false; sc.add(mesh); const ac = r.autoClear; r.autoClear = false; r.setClearColor(0, 0);
    for (let p = 0; p < 2; p++) { r.setRenderTarget(this.atlas[p]); r.clear(); mesh.material = mats[p]; this.geos.forEach((g, k) => { mesh.geometry = g; const R = this.rad[k] * 1.06; ELS.forEach((el, e) => { const hh = (.5 * (Math.cos(el) + 2 * this.rad[k] * Math.sin(el)) * 1.04 + .01); const cam = new THREE.OrthographicCamera(-R / .96, R / .96, hh / .96, -hh / .96, .01, 20); const d = V3(0, Math.sin(el), Math.cos(el)).multiplyScalar(5); cam.position.copy(d).add(V3(0, .5, 0)); cam.lookAt(0, .5, 0); cam.updateMatrixWorld(); const t = this.atlas[p]; t.viewport.set(k * CELL_W, e * CELL_H, CELL_W, CELL_H); r.setRenderTarget(t); r.render(sc, cam); }); }); }
    for (const t of this.atlas) t.viewport.set(0, 0, W, H); r.setRenderTarget(null); r.autoClear = ac;
  }
  plant() {   // read the density map and set out every tree
    const m = this.m, D = m.g.dens, N = m.N, CS = 256, cw = Math.ceil(N.w * N.r / CS), ch = Math.ceil(N.h * N.r / CS), px = 6; this.chunks = []; this.cs = CS; this.cw = cw; this.grid = []; let total = 0; const r = rng(4242); const treeRow = this.q.treeDensity;
    for (let cj = 0; cj < ch; cj++) for (let ci = 0; ci < cw; ci++) {
      const X = N.x + ci * CS, Z = N.z + cj * CS, T = []; const i0 = Math.floor(ci * CS / px), i1 = Math.min(D.w, Math.ceil((ci + 1) * CS / px)), j0 = Math.floor(cj * CS / px), j1 = Math.min(D.h, Math.ceil((cj + 1) * CS / px));
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const d = D.a[j * D.w + i] / 255; if (d < .06) continue; let n = d * treeRow * 36; n = Math.floor(n + r()); for (let k = 0; k < n; k++) { const u = i * px + r() * px - ci * CS, v = j * px + r() * px - cj * CS; if (u < 0 || v < 0 || u >= CS || v >= CS) continue; T.push(u / CS, v / CS, d); } }
      const n = T.length / 3; if (!n) { this.grid.push(null); continue; } total += n;
      const xz = new Uint16Array(n * 2), a = new Uint8Array(n * 4); let lo = 1e9, hi = -1e9;
      for (let k = 0; k < n; k++) {
        const x = X + T[k * 3] * CS, z = Z + T[k * 3 + 1] * CS, d = T[k * 3 + 2], y = m.lerp(N, x, z); if (y < lo) lo = y; if (y > hi) hi = y;
        const alt = clamp((y - 3000) / 500, 0, 1), line = sstep(3360, 3610, y + (r() - .5) * 90); let kind, h; const q = r(), stand = m.detail(1, x * .11, z * .11);
        if (line > .72 && q < line) { kind = 6; h = 1.1 + r() * 2.2; }
        else if (stand > .42 && y < 3130 && q < .85) { kind = 7; h = 8 + r() * 7; }
        else if (y < 3180 + stand * 120 && q < .72) { kind = q < .62 ? 5 : 4; h = kind === 5 ? 11 + r() * 8 : 3 + r() * 5; }
        else { const s = r(); kind = s < .24 ? 0 : s < .44 ? 1 : s < .6 ? 9 : s < .74 ? 2 : s < .84 ? 3 : s < .97 ? 4 : 8; h = kind === 4 ? 2.5 + r() * 5 : 9 + Math.pow(r(), .8) * 13; h *= 1 - line * .62; }
        h *= .72 + .28 * d; h = Math.max(.9, h);
        xz[k * 2] = T[k * 3] * 65535; xz[k * 2 + 1] = T[k * 3 + 1] * 65535; a[k * 4] = clamp(h / .13, 1, 255); a[k * 4 + 1] = kind; a[k * 4 + 2] = r() * 255; a[k * 4 + 3] = (k + .5) / n * 255;
      }
      const c = { x: X, z: Z, s: CS, n, xz, a, y: (lo + hi) / 2, dy: (hi - lo) / 2 + 12 }; this.grid.push(c); this.chunks.push(c);
    }
    this.total = total;
  }
  // trees within R of a point: calls fn(x, z, height, kind, chunk, index)
  around(x, z, R, fn) { const N = this.m.N, CS = this.cs; for (let j = Math.floor((z - R - N.z) / CS); j <= Math.floor((z + R - N.z) / CS); j++) for (let i = Math.floor((x - R - N.x) / CS); i <= Math.floor((x + R - N.x) / CS); i++) { if (i < 0 || j < 0 || i >= this.cw) continue; const c = this.grid[j * this.cw + i]; if (!c) continue; const ax = (x - c.x) / CS * 65535, az = (z - c.z) / CS * 65535, r = R / CS * 65535, p = c.xz; for (let k = 0; k < c.n; k++) { const dx = p[k * 2] - ax; if (dx > r || dx < -r) continue; const dz = p[k * 2 + 1] - az; if (dx * dx + dz * dz > r * r) continue; fn(c.x + p[k * 2] / 65535 * CS, c.z + p[k * 2 + 1] / 65535 * CS, c.a[k * 4] * .13, c.a[k * 4 + 1], c, k); } } }
  // branches pushed aside: which way (a), which side of you the tree is on, how far, and how much snow comes off. Returns how much snow was still there.
  whip(c, i, a, side, amp, t, shed) { const M = c.hit ||= new Map(); let o = M.get(i); if (!o) { M.set(i, o = { t: 0, a: 0, s: 1, k: 0, off: 0 }); } const had = 1 - o.off; if (t - o.t < .3 && amp < o.k) return had; o.t = t; o.a = a; o.s = side; o.k = Math.min(.97, amp); o.off = Math.min(1, o.off + shed); if (!o.on) { o.on = 1; this.moving++; } return had; }
  snowOn() { return Math.max(0, Math.min(1, (U.uTreeSnow.value - .1) / .6)); }
  update(cam, time, force) {
    const p = cam.position; if (!force && this.last.distanceToSquared(p) < 9 && !this.moving) return; this.last.copy(p); const cnt = this.near.map(() => 0), R = this.uni.uNear.value, hr = this.heroR.value + 3.1; for (const h of this.hero) if (h) h.n = 0;
    this.around(p.x, p.z, R, (x, z, h, k, c, i) => { const s = this.near[k], n = cnt[k]; if (n >= s.cap) return; let sh = 0, off = 0; const w = c.hit && c.hit.get(i); if (w) { off = w.off * .49; if (w.on) { const t = time - w.t, q = w.k * Math.exp(-t * 2.1) * Math.cos(t * 9.5) * Math.min(1, t * 14 + .25); if (t > 2.4 || t < 0) { w.on = 0; this.moving = Math.max(0, this.moving - 1); } else { const g = q < 0; let an = Math.round((g ? w.a + Math.PI : w.a) / .09817477) % 64; if (an < 0) an += 64; sh = an * 2 + ((w.s > 0) !== g ? 1 : 0) + Math.min(.985, Math.abs(q)); } } } const o = n * 4, A = s.a.array, B = s.b.array; A[o] = x; A[o + 1] = this.m.coarse(x, z) - .25; A[o + 2] = z; A[o + 3] = sh; B[o] = h; B[o + 1] = c.a[i * 4 + 2] / 255 * 6.283; B[o + 2] = c.a[i * 4 + 2] / 255; B[o + 3] = off; cnt[k]++; const e = this.hero[k]; if (e && e.n < e.cap && Math.hypot(x - p.x, z - p.z) < hr) { const q = e.n++ * 4; for (let j = 0; j < 4; j++) { e.a.array[q + j] = A[o + j]; e.b.array[q + j] = B[o + j]; } B[o + 3] = 1 + off; } }); for (const h of this.hero) if (h) { h.g.instanceCount = h.n; h.a.needsUpdate = h.b.needsUpdate = true; h.m.visible = h.n > 0; }
    this.near.forEach((s, k) => { s.g.instanceCount = cnt[k]; s.a.needsUpdate = s.b.needsUpdate = true; s.m.visible = s.s.visible = cnt[k] > 0; }); this.nearCount = cnt.reduce((a, b) => a + b, 0);
    
  }
}
