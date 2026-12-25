// Owns everything you can see. main.js decides what happens; this draws it.
import * as THREE from 'three';
import { U } from './shaders.js';
import { Sky, sunPosition, moonPosition, transCPU, SOLAR } from './sky.js';
import { Terrain } from './terrain.js';
import { Forest } from './forest.js';
import { Shadows, Post } from './render.js';
import { view } from './view.js';

export const QUALITY = {
  // sharp: how many million dots to draw at most, however big the screen is
  low: { sharp: 1.1, detail: .45, grid: 32, lod: 1.9, treeNear: 24, treeHero: 7, treeFar: 3200, treeThin: 60, treeDensity: .03, shadow: 1024, msaa: 0, scale: .75, parts: .5 },
  medium: { sharp: 2.1, detail: .85, grid: 40, lod: 2.3, treeNear: 38, treeHero: 12, treeFar: 4600, treeThin: 110, treeDensity: .042, shadow: 1536, msaa: 4, scale: 1, parts: 1 },
  high: { sharp: 3.7, detail: 1, grid: 48, lod: 2.7, treeNear: 52, treeHero: 17, treeFar: 6500, treeThin: 170, treeDensity: .052, shadow: 2048, msaa: 4, scale: 1.25, parts: 1.4 },
  ultra: { sharp: 8.3, detail: 1.6, grid: 64, lod: 3.2, treeNear: 80, treeHero: 26, treeFar: 9000, treeThin: 320, treeDensity: .06, shadow: 3072, msaa: 4, scale: 2, parts: 2 },
};
export class World {
  constructor(renderer, mt, qName, step = async () => {}) { this.r = renderer; this.m = mt; this.qName = qName; this.q = QUALITY[qName]; this.step = step; }
  async init() {
    const r = this.r, q = this.q; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.shadowScene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .25, 90000);
    this.sky = new Sky(r, this.scene); await this.step('sky'); this.terrain = new Terrain(r, this.scene, this.m, q); await this.step('ground'); this.forest = new Forest(r, this.scene, this.shadowScene, this.m, q); await this.step('trees');
    this.shadows = new Shadows(r, this.shadowScene, q.shadow); this.shadows.thrift = q.detail < .6; this.post = new Post(r, q); this.weather = { cover: .22, cirrus: .45, flat: 0, fog: 0, sea: 0, snow: 0, wind: .35, treeSnow: .6, fresh: .45, haze: 1 }; this.exp = 1; this.cloudT = 40; this.lastSun = new THREE.Vector3(); this.mv = new THREE.Vector3();
    this.setTime(new Date(Date.UTC(2027, 0, 28, 14, 30)));
  }
  setTime(date) { this.date = date; const i = this.m.info; U.uSunDir.value.copy(sunPosition(date, i.lat, i.lon)); U.uMoonDir.value.copy(moonPosition(date, i.lat, i.lon)); this.lights(); }
  lights() {
    const s = U.uSunDir.value, mo = U.uMoonDir.value, W = this.weather; const night = THREE.MathUtils.smoothstep(-s.y, .07, .24); U.uNight.value = night;
    // a kinder moon: when the real one is down, borrow one so nights are never pitch black
    if (night > 0 && mo.y < .25) { mo.set(.45, .62, .5).normalize(); }
    const me = .06 * THREE.MathUtils.smoothstep(night, 0, 1); U.uMoonE.value.set(me * .82, me * .9, me * 1.05); U.uSunE.value.set(SOLAR, SOLAR * .97, SOLAR * .94);
    const useMoon = s.y < -.085; U.uLDir.value.copy(useMoon ? mo : s); if (useMoon) U.uLE.value.copy(U.uMoonE.value); else U.uLE.value.copy(U.uSunE.value);
    U.uSunVis.value = 1 - W.flat * .985; U.uFlat.value = W.flat; U.uCover.value = W.cover; U.uFogD.value = W.fog; U.uSea.value = W.sea; U.uTreeSnow.value = W.treeSnow * (1 - (this.drip || 0) * .75); U.uFresh.value = W.fresh; U.uGust.value = W.wind; U.uHaze.value = 9e-6 * W.haze;
    const tw = THREE.MathUtils.smoothstep(-s.y, -.02, .07); this.post && this.post.u.uTint.value.set(.955 - .36 * tw, 1, 1.07 - .02 * tw);
  }
  resize(w, h, dpr) { this.vw = w; this.vh = h; this.dpr = dpr; const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.post.resize(W, H, this.q.msaa); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  // refresh every slow-moving thing at once (after a jump in place or time)
  settle() { this.fresh_ = 1; this.sky.update(this.cam.position.y, true); this.terrain.sunMoved(true); this.sky.clouds(this.weather.cover, this.weather.cirrus, this.cloudT, 24, true); this.sky.clouds(this.weather.cover, this.weather.cirrus, this.cloudT, 24, true); this.lastSun.copy(U.uLDir.value); this.exp = this.targetExp(); }
  targetExp() { const l = Math.max(this.sky.lum, 1e-4) * .29; return 1.22 / l * Math.min(1, Math.pow(l / .5, .3)) * (this.expBias || 1); }
  // before anything is placed for the next picture
  look() { this.cam.updateMatrixWorld(); view.update(this.cam, this.fresh_ > 0 || this.allShadows || this.fresh_ === undefined); }
  // Hand every model, picture and shader to the graphics card while the loading screen is up, so nothing has to stop and wait for one later.
  async warm() {
    const r = this.r, undo = [], sets = [[this.scene, this.cam, this.post.main], [this.shadowScene, this.shadows.cams[0], this.shadows.rts[0]]]; for (const [sc] of sets) sc.traverse(o => { const g = o.geometry, many = g?.isInstancedBufferGeometry; undo.push([o, o.visible, o.frustumCulled, o.onBeforeRender, many ? g.instanceCount : 0]); o.visible = true; o.frustumCulled = false; if (many) { g.instanceCount = 1; if (o.userData.cut) o.onBeforeRender = () => { }; } });
    for (const [sc, cam, t] of sets) { r.setRenderTarget(t); await Promise.race([r.compileAsync(sc, cam), new Promise(q => setTimeout(q, 20000))]); r.setRenderTarget(t); r.render(sc, cam); } r.setRenderTarget(null);
    for (const [o, v, f, b, n] of undo.reverse()) { o.visible = v; o.frustumCulled = f; o.onBeforeRender = b; if (o.geometry?.isInstancedBufferGeometry) o.geometry.instanceCount = n; } this.fresh_ = 2;
  }
  frame(dt, time, focus) {
    const r = this.r, cam = this.cam, p = cam.position; cam.updateMatrixWorld(); U.uCam.value.copy(p); U.uTime.value = time; this.lights();
    const gh = this.m.coarse(p.x, p.z), agl = Math.max(1.2, p.y - gh); U.uAGL.value = agl; const near = Math.min(1.2, Math.max(this.nearMin || .22, agl * .06)); if (Math.abs(near - cam.near) > .02) { cam.near = near; cam.updateProjectionMatrix(); } this.post.u.uNF.value.set(cam.near, cam.far);
    this.sky.update(p.y); if (this.lastSun.angleTo(U.uLDir.value) > .0035) { this.terrain.sunMoved(false); this.lastSun.copy(U.uLDir.value); } this.terrain.tick(); this.cloudT += dt * .8; if (!this.noClouds) this.sky.clouds(this.weather.cover, this.weather.cirrus, this.cloudT);
    this.forest.update(cam, time);
    this.shadows.update(cam, focus, (i, c, pm) => { this.forest.farDepth.uniforms.uMaxD.value = [60, 180, 620][i]; this.beforeShadow && this.beforeShadow(i, c, pm); }, this.allShadows || this.fresh_ > 0); this.fresh_ = Math.max(0, (this.fresh_ ?? 1) - 1);
    this.terrain.select(cam, p, agl); this.beforeMain && this.beforeMain();
    const te = this.targetExp(); this.exp += (te - this.exp) * (1 - Math.exp(-dt * 1.6)); this.post.u.uExp.value = this.exp;
    r.setRenderTarget(this.post.main); r.setClearColor(0, 1); r.clear(); r.render(this.scene, cam); this.post.finish(this.outTarget); }
}
