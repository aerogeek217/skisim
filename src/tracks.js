// Every groove anyone leaves in the snow, kept for the whole session and redrawn around you.
import * as THREE from 'three';
const BATCH = 3000, MOST = 15000, CELL = 64, cell = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
export class Tracks {
  constructor(renderer, terrain, cap = 140000) {
    this.r = renderer; this.cap = cap; this.n = this.head = 0; this.A = new Float32Array(cap * 4); this.B = new Float32Array(cap * 4); this.cells = new Map(); this.fresh = [];
    // Marks are handed to the graphics card in small batches. There are a few, taken in turn, so it never has to wait for one that's still in use.
    const pos = new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3), idx = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1); this.pool = []; this.turn = 0; for (let i = 0; i < 8; i++) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pos); g.setIndex(idx); const at = ['iA', 'iB'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; this.pool.push({ g, at }); }
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uBox: { value: new THREE.Vector4() }, uMin: { value: .02 }, uFill: { value: 0 } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `in vec4 iA,iB;uniform vec4 uBox;uniform float uMin;out float vU;flat out vec2 vD;void main(){vec2 a=iA.xy,b=iA.zw,d=b-a;float l=length(d);if(l<1e-5){gl_Position=vec4(3.);return;}d/=l;vec2 n=vec2(-d.y,d.x);float w=mix(iB.x,iB.y,position.x);float W=max(w*1.9,uMin);vec2 p=mix(a-d*.03,b+d*.03,position.x)+n*position.y*W;vU=position.y*W/max(w,1e-4);vD=vec2(iB.z*min(1.,w*1.9/W*1.2),iB.w);gl_Position=vec4((p-uBox.xy)*uBox.z*2.,0.,1.);}`,
      fragmentShader: `in float vU;flat in vec2 vD;uniform float uFill;out vec4 o;void main(){float u=abs(vU);float g=u<1.?-(1.-smoothstep(.55,1.,u)*.999)*vD.x:0.;float b=exp(-pow((u-1.28)*4.2,2.))*vD.y;o=vec4(g*(1.-uFill),-b*(1.-uFill),0.,1.);}` });
    this.mesh = new THREE.Mesh(this.pool[0].g, this.mat); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const N = terrain.trackN || 2048, t = this.rt = new THREE.WebGLArrayRenderTarget(N, N, 3, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });   // one texture, three maps: fine marks close by, coarse ones further out, and the next coarse one being drawn
    this.near = { i: 0, s: 46, c: new THREE.Vector2(1e9, 0), k: 5, u: terrain.tk.uTk0 }; this.wide = { i: 1, s: 640, c: new THREE.Vector2(1e9, 0), k: 60, u: terrain.tk.uTk1 }; this.layer = terrain.tk.uTkL; this.job = null; terrain.tk.tTk.value = t.texture; this.pens = new Map();
  }
  // drag a pen along the snow. key: which ski; w: half width; d: depth; b: berm
  pen(key, x, z, w, d, b, step = .5) { let q = this.pens.get(key); if (!q) { this.pens.set(key, { x, z, w, d, b, live: true }); return; } const l = Math.hypot(x - q.x, z - q.z); if (l < step) return; if (l > 9) { q.x = x; q.z = z; q.w = w; q.d = d; q.b = b; return; } this.add(q.x, q.z, x, z, q.w, w, (q.d + d) / 2, (q.b + b) / 2); q.x = x; q.z = z; q.w = w; q.d = d; q.b = b; }
  lift(key) { this.pens.delete(key); }
  add(x0, z0, x1, z1, w0, w1, d, b) {
    if (d <= .001) return; const i = this.head, a = this.A, c = this.B, o = i * 4; if (this.n === this.cap) { const k = cell(a[o], a[o + 1]), q = this.cells.get(k); if (q && ++q.h > 512 && q.h * 2 > q.l.length) { q.l.splice(0, q.h); q.h = 0; } if (q && q.h >= q.l.length) this.cells.delete(k); } else this.n++;   // the oldest mark makes way
    a[o] = x0; a[o + 1] = z0; a[o + 2] = x1; a[o + 3] = z1; c[o] = w0; c[o + 1] = w1; c[o + 2] = d; c[o + 3] = b; this.head = (i + 1) % this.cap; const k = cell(x0, z0); let q = this.cells.get(k); if (!q) this.cells.set(k, q = { l: [], h: 0 }); q.l.push(i); this.fresh.push(i);
  }
  // draw marks list[from..to) into a map, keeping to those that reach it
  draw(m, list, from, to, X = m.c.x, Z = m.c.y, h = m.s / 2 + 12) {
    const u = this.mat.uniforms, A = this.A, B = this.B; u.uBox.value.set(m.c.x, m.c.y, 1 / m.s, 0); u.uMin.value = m.s / 2048; this.r.setRenderTarget(this.rt, m.i); let p = null, k = 0;
    const send = () => { if (!k) return; for (const a of p.at) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 4); a.needsUpdate = true; } p.g.instanceCount = k; this.mesh.geometry = p.g; this.r.render(this.scene, this.cam); p = null; k = 0; };
    for (let j = from; j < to; j++) { const o = list[j] * 4; if (Math.abs(A[o] - X) > h || Math.abs(A[o + 1] - Z) > h || B[o + 2] === 0) continue; if (!p) p = this.pool[this.turn = (this.turn + 1) % this.pool.length]; const a = p.at[0].array, b = p.at[1].array, e = k * 4; for (let q = 0; q < 4; q++) { a[e + q] = A[o + q]; b[e + q] = B[o + q]; } if (++k === BATCH) send(); } send();
  }
  lists(m, h = m.s / 2 + 12) { const out = []; for (let j = Math.floor((m.c.y - h) / CELL); j <= Math.floor((m.c.y + h) / CELL); j++) for (let i = Math.floor((m.c.x - h) / CELL); i <= Math.floor((m.c.x + h) / CELL); i++) { const q = this.cells.get(i * 65536 + j); if (q) out.push(q); } return out; }
  at(m, x, z) { const q = m.s / 2048 * 8; m.c.set(Math.round(x / q) * q, Math.round(z / q) * q); this.r.setRenderTarget(this.rt, m.i); this.r.setClearColor(0, 0); this.r.clear(); }
  // A groomer has been over this patch. Forget the marks in it, then clear just that patch of each map and put back whatever crosses its edge.
  wipe(x, z, R) {
    const m0 = { c: { x, y: z } }, L = this.lists(m0, R + 10), A = this.A, B = this.B; let hit = 0; for (const q of L) for (let j = q.h; j < q.l.length; j++) { const o = q.l[j] * 4; if (B[o + 2] === 0) continue; const X = (A[o] + A[o + 2]) / 2 - x, Z = (A[o + 1] + A[o + 3]) / 2 - z; if (X * X + Z * Z < R * R * 1.4) { B[o + 2] = B[o + 3] = 0; hit++; } } if (!hit) return;
    const r = this.r, t = this.rt, ac = r.autoClear, N = t.width; r.autoClear = false; t.scissorTest = true; for (const m of [this.near, this.wide, this.job?.m]) { if (!m || m.c.x > 1e8) continue; const e = R * 1.3, px = v => Math.max(0, Math.min(N, Math.round((v / m.s + .5) * N))), x0 = px(x - e - m.c.x), x1 = px(x + e - m.c.x), y0 = px(z - e - m.c.y), y1 = px(z + e - m.c.y); if (x1 <= x0 || y1 <= y0) continue; t.scissor.set(x0, y0, x1 - x0, y1 - y0); r.setRenderTarget(t, m.i); r.setClearColor(0, 0); r.clear(); for (const q of L) this.draw(m, q.l, q.h, q.l.length, x, z, e + 10); }
    t.scissorTest = false; r.setRenderTarget(null); r.autoClear = ac;
  }
  update(x, z) {
    const r = this.r, ac = r.autoClear, f = this.fresh, N = this.near, W = this.wide, away = m => Math.hypot(x - m.c.x, z - m.c.y); r.autoClear = false;
    if (away(N) > N.k) { this.at(N, x, z); N.u.value.set(N.c.x, N.c.y, 1 / N.s, 0); const L = this.lists(N); let n = 0; for (const q of L) n += q.l.length - q.h; const keep = Math.min(1, MOST / Math.max(1, n)); for (const q of L) this.draw(N, q.l, Math.max(q.h, q.l.length - Math.ceil((q.l.length - q.h) * keep)), q.l.length); } else if (f.length) this.draw(N, f, 0, f.length);
    // the wide map: start the next one early and draw a little of it each frame, then swap over once it's done
    const gone = away(W) > 200; if (!this.job && away(W) > W.k || gone && !(this.job && away(this.job.m) < 100)) { const m = { i: 3 - W.i, s: W.s, c: new THREE.Vector2() }; this.at(m, x, z); this.job = { m, L: this.lists(m).map(q => q.l.slice(q.h)), k: 0, j: 0 }; }
    if (f.length) { this.draw(W, f, 0, f.length); if (this.job) this.draw(this.job.m, f, 0, f.length); } f.length = 0;
    if (this.job) { const J = this.job; let left = gone ? 1e9 : BATCH; while (left > 0 && J.k < J.L.length) { const l = J.L[J.k], to = Math.min(l.length, J.j + left); this.draw(J.m, l, J.j, to); left -= Math.max(1, to - J.j); if (to === l.length) { J.k++; J.j = 0; } else J.j = to; } if (J.k >= J.L.length) { W.i = J.m.i; W.c.copy(J.m.c); W.u.value.set(W.c.x, W.c.y, 1 / W.s, 0); this.layer.value = W.i; this.job = null; } }
    r.setRenderTarget(null); r.autoClear = ac;
  }
}
