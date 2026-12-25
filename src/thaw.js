// What the sun does to the snow. It softens slopes that face it, everything it has melted freezes hard again once it moves on,
// and none of it matters much in the middle of winter. The same sums are done here, for how the snow skis, and in the ground's shader, for how it looks.
import * as THREE from 'three';
import { U } from './shaders.js';
import { sunPosition } from './sky.js';
import { R } from './resort.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// average air half way up the mountain, in Celsius, January to December
const AIR = { breckenridge: [-9, -8, -3, 3, 8, 12, 14, 13, 9, 3, -4, -8.5], 'granite-peak': [-10, -7, -1, 6, 13, 18, 20, 19, 14, 7, 0, -7], 'jackson-hole': [-8, -6, -2, 3, 8, 12, 16, 15, 10, 4, -3, -8], zermatt: [-8, -8, -4.5, 0, 5, 9, 11, 11, 7, 3, -3, -7] }[R.id];
const MIDY = { breckenridge: 3350, 'granite-peak': 3000, 'jackson-hole': 2900, zermatt: 3000 }[R.id] || 3200, LAPSE = .0062, SUN = 9, V = new THREE.Vector3();
export const TH = { uThA: { value: new THREE.Vector4(-20, LAPSE, MIDY, 1) }, uThB: { value: new THREE.Vector4(-20, 0, 0, 0) }, uThN: { value: new THREE.Vector3() }, uThP: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uFlatL: { value: 0 } };
// GLSL: x is how soft it is right now, y how hard it froze
export const THAW = /* glsl */`uniform vec4 uThA,uThB;uniform vec3 uThN,uThP[3];uniform float uFlatL;
vec2 thaw(vec3 n,float y,float shade,float fresh){float h=(uThA.z-y)*uThA.y,k=1.-shade;float w=uThA.x+h+max(dot(n,uThN),0.)*k,p=uThB.x+h+max(max(dot(n,uThP[0]),dot(n,uThP[1])),max(dot(n,uThP[2]),0.))*k;
 return vec2(smoothstep(0.,9.,w),smoothstep(1.,5.5,p)*(1.-smoothstep(-1.5,1.2,w))*(1.-fresh*.8));}`;
const LENS_HELP = [0, 0, .7, .55, .6, .2];   // smoke, blue, gold, copper, rose, green
export class Thaw {
  constructor(g) { this.g = g; this.t = 0; this.said = {}; this.o = { soft: 0, ice: 0 }; this.k = 9; this.flat = 0; }
  // the sun and the air, now and at their best today
  set() {
    const g = this.g, i = g.m.info, W = g.W, d = +g.w.date, l = new Date(d + R.tz * 36e5), m = l.getUTCMonth(), q = (l.getUTCDate() - 15) / 30, a = AIR[m] + (AIR[(m + (q > 0 ? 1 : 11)) % 12] - AIR[m]) * Math.abs(q), hr = l.getUTCHours() + l.getUTCMinutes() / 60, e = SUN * (1 - .8 * W.flat) * (1 - .3 * W.cover) * (1 - .4 * Math.min(1, W.fog * 900));
    const swing = h => Math.cos((h - 14.7) / 24 * Math.PI * 2) * 4.2 * (1 - .55 * W.flat), put = (v, t) => { v.copy(sunPosition(new Date(t), i.lat, i.lon)); v.multiplyScalar(e * ss(0, .14, v.y)); }; this.air = a + swing(hr); /* under a clear sky, snow in the shade gets colder than the air */ TH.uThA.value.x = this.air - 4.2 * (1 - .8 * W.flat) * (1 - .4 * W.cover) * (1 - .55 * ss(0, .5, sunPosition(g.w.date, i.lat, i.lon).y)); TH.uThB.value.x = a + 2 * (1 - .55 * W.flat); put(TH.uThN.value, d - 40 * 6e4); const D = d - hr * 36e5; [10.2, 12.6, 14.8].forEach((h, k) => put(TH.uThP.value[k], D + h * 36e5));
    this.drip = ss(-1, 8, TH.uThA.value.x + TH.uThN.value.length() * .6);
  }
  at(x, z, y, n, fresh, o = {}) {
    const a = TH.uThA.value, h = (a.z - y) * a.y, dn = this.g.m.mask('dens', x, z), k = 1 - .62 * dn * ss(.05, .5, dn), dot = v => Math.max(0, n.x * v.x + n.y * v.y + n.z * v.z), w = a.x + h + dot(TH.uThN.value) * k, P = TH.uThP.value, p = TH.uThB.value.x + h + Math.max(dot(P[0]), dot(P[1]), dot(P[2])) * k;
    o.soft = ss(0, 9, w); o.ice = ss(1, 5.5, p) * (1 - ss(-1.5, 1.2, w)) * (1 - fresh * .8); return o;
  }
  // under your feet. Looked up a few times a second, which is plenty
  here(pl) { if (++this.k > 7) { this.k = 0; const p = pl.p; this.g.m.normal(p.x, p.z, V, 5); this.at(p.x, p.z, p.y, V, pl.weather.fresh, this.o); } return this.o; }
  // half way down a run, for its sign
  run(r) { const p = r.pts[r.pts.length >> 1], m = this.g.m; m.normal(p[0], p[1], V, 12); return this.at(p[0], p[1], m.coarse(p[0], p[1]), V, this.g.W.fresh); }
  update(dt) {
    const g = this.g, W = g.W, pl = g.pl; if ((this.t -= dt) <= 0) { this.t = .5; this.set(); }
    const day = ss(-.02, .08, g.sun()), help = LENS_HELP[clamp(Math.floor(g.set.look.lens * 6), 0, 5)] || 0; this.dim = ss(.3, .85, W.flat) * day; TH.uFlatL.value += (this.dim * (1 - help) - TH.uFlatL.value) * (1 - Math.exp(-dt * 1.5));
    if (!g.set.hints || g.rides.on || pl.air || pl.speed < 4 || g.watch || g.rp || g.drive.on) return; const s = pl.feel, say = (k, t) => { if (this.said[k] || (this.quiet || 0) > g.time) return; this.said[k] = 1; this.quiet = g.time + 25; g.emit('say', t); };
    if (s.frz > .5 && s.road < .2) say('ice', 'This melted yesterday and froze again overnight, so it’s slick. Take it easy.'); else if (s.slush > .55 && s.road < .2) say('slush', `The sun’s turned this to slush, and it’ll grab your ${pl.gear === 'board' ? 'board' : 'skis'}.`); else if (this.dim > .7 && !help && s.dens < .1) say('flat', 'The light’s flat, so bumps are hard to see. Stay near the trees, or put on gold goggles.');
  }
}
