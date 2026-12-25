// What people shout, on scraps of paper over their heads, and the snow that ends up on your goggles.
import * as THREE from 'three';
import { el, note } from './kit.js';
import { HAND } from '../paint.js';
const P = new THREE.Vector3(), MOST = 5, Z = 23, FONT = HAND.replace('$', Z); let pen;
const long = t => { pen ||= document.createElement('canvas').getContext('2d'); pen.font = FONT; return pen.measureText(t).width; };
// just wide enough for one line, or for two or three of about the same length
const room = t => { const w = long(t), n = Math.ceil(w / 250); if (n < 2) return Math.max(92, w + 50); const W = t.split(' '); for (let k = w / n; ; k += 6) { let l = '', c = 1; for (const q of W) { const s = l ? l + ' ' + q : q; if (long(s) > k && l) { c++; l = q; } else l = s; } if (c <= n) return k + 50; } };
// a snowball that's just burst: a lump of packed snow in the middle, thinning out into grains and streaks
const splat = seed => {
  const S = 300, c = document.createElement('canvas'), H = (x, y) => { let h = Math.imul(x + seed * 57, 374761393) ^ Math.imul(y + seed * 91, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, N = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (H(i, j) * (1 - u) + H(i + 1, j) * u) * (1 - v) + (H(i, j + 1) * (1 - u) + H(i + 1, j + 1) * u) * v; }, M = (x, y) => N(x, y) * .5 + N(x * 2.1, y * 2.1) * .3 + N(x * 4.3, y * 4.3) * .2, up = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
  c.width = c.height = S; const x = c.getContext('2d'), I = x.createImageData(S, S), D = I.data; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const X = i / S * 2 - 1, Y = j / S * 2 - 1, r = Math.hypot(X, Y), a = Math.atan2(Y, X), ray = Math.pow(N(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9) * .6 + N(Math.cos(a) * 13 + 40, Math.sin(a) * 13 + 40) * .4, 2.2), n = M(i * .055, j * .055), fine = N(i * .42, j * .42), h = .30 + ray * .75 + (n - .5) * .34 - r, body = up(-.03, .10, h), dust = up(.62 + r * .30 - ray * .12, .80 + r * .22, fine * .7 + n * .4) * up(1, .72, r) * .85, A = Math.max(body * (.80 + .2 * fine), dust), L = (M(i * .055 + .16, j * .055 + .16) - n) * 3.2 + (N(i * .42 + .5, j * .42 + .5) - fine) * .22, k = Math.max(0, Math.min(1, .86 + L)), o = (j * S + i) * 4; D[o] = 196 + 59 * k; D[o + 1] = 210 + 45 * k; D[o + 2] = 232 + 23 * k; D[o + 3] = A * 255; } x.putImageData(I, 0, 0); return `url(${c.toDataURL()})`;
};
export class Talk {
  constructor(g) { this.g = g; this.L = []; this.el = el('div', 'talk', { 'aria-hidden': 'true' }); this.snow = el('div', 'splats'); this.el.append(this.snow); this.S = []; this.P = [1, 2, 3].map(splat); }
  add(t, w) {
    this.L = this.L.filter(b => b.w.id !== w.id || (b.e.remove(), false)); while (this.L.length >= MOST) this.L.shift().e.remove();
    const e = el('div', 'bub' + (w.me ? ' me' : '')); e.append(note(t, room(t), { size: Z, bg: w.me ? '#fbf6e6' : '#f1e7cf' })); this.el.append(e); this.L.push({ e, w, t: 0, d: 1.5 + t.length * .055 });
  }
  clear() { for (const b of this.L) b.e.remove(); this.L.length = 0; }
  // a snowball in the face
  splat(goggles) { if (this.S.length > 5) this.S.shift().e.remove(); const e = el('i'), s = goggles ? 48 + Math.random() * 26 : 20 + Math.random() * 12; e.style.cssText = `left:${15 + Math.random() * 70}%;top:${10 + Math.random() * 55}%;width:${s}vh;height:${s}vh;--r:${Math.random() * 360 | 0}deg`; e.style.backgroundImage = this.P[Math.random() * 3 | 0]; this.snow.append(e); this.S.push({ e, t: 0, d: goggles ? 3.2 : 1.5 }); }
  frame(dt) {
    const g = this.g, cam = g.w.cam, W = innerWidth, H = innerHeight, off = g.rp || g.photo || g.crash.x; this.el.classList.toggle('hide', !!off); const used = [];
    for (let i = this.S.length - 1; i >= 0; i--) { const s = this.S[i]; s.t += dt; if (s.t > s.d) { s.e.remove(); this.S.splice(i, 1); } else s.e.style.opacity = Math.min(1, (s.d - s.t) / (s.d * .6)).toFixed(2); }
    for (let i = this.L.length - 1; i >= 0; i--) {
      const b = this.L[i]; b.t += dt; if (b.t > b.d) { b.e.remove(); this.L.splice(i, 1); continue; } b.w.at(P); const D = P.distanceTo(cam.position); P.project(cam); const on = P.z < 1 && Math.abs(P.x) < 1.1 && P.y > -1.1 && P.y < 1.4 && D < 60; b.e.style.visibility = on ? '' : 'hidden'; if (!on) continue;
      b.wd ||= b.e.offsetWidth; b.ht ||= b.e.offsetHeight; const s = Math.max(.62, Math.min(1, 9 / D + .3)), w = b.wd * s, h = b.ht * s; let x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, (P.x * .5 + .5) * W)), y = Math.max(h + 8, Math.min(H * .84, (.5 - P.y * .5) * H)); for (let k = 0; k < 4; k++) { const o = used.find(o => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - o.h / 2 - (y - h / 2)) < (o.h + h) / 2); if (!o) break; y = o.y - o.h - 4; } if (y < h + 4) y = h + 4; used.push({ x, y, w, h });
      const pop = Math.min(1, b.t * 7), end = Math.min(1, (b.d - b.t) * 5); b.e.style.opacity = end.toFixed(2); b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(s * (.6 + .4 * pop + Math.sin(pop * 3.14) * .12)).toFixed(3)})`;
    }
  }
}
