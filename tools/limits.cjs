// node tools/limits.cjs [outdir]   Opens the finished game while holding it to the smallest limits a WebGL 2 graphics card may have.
// The software renderer used for testing is far more generous than real hardware (32 textures per shader instead of 16), so without this a shader can pass here and fail for players.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const LIMIT = { textures: 16, varyings: 15, attributes: 16 };
const enforce = LIMIT => {
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram, attach = P.attachShader, src = P.shaderSource, S = new WeakMap(), A = new WeakMap(), bad = window.OVER = [], seen = window.COUNTS = [];
  P.shaderSource = function (s, t) { S.set(s, t); return src.call(this, s, t); }; P.attachShader = function (p, s) { (A.get(p) || A.set(p, []).get(p)).push(s); return attach.call(this, p, s); };
  const samplers = (gl, p) => { const T = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D]), n = []; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); if (T.has(u.type)) for (let k = 0; k < u.size; k++) n.push(u.name); } return n; };
  P.linkProgram = function (p) {
    const gl = this, sh = A.get(p) || [], f = sh.find(s => gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER), v = sh.find(s => s !== f); if (!f || !v) return link.call(gl, p);
    // count what each half uses on its own, by linking it to a stand-in for the other half
    const F = S.get(f), I = [...F.matchAll(/^\s*((?:flat\s+)?)in\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);|;\s*((?:flat\s+)?)in\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);/gm)].map(m => [m[1] ?? m[4], m[2] || m[5], m[3] || m[6]]).filter(m => m[1] !== 'void');
    const names = I.flatMap(([q, t, n]) => n.split(',').map(x => [q, t, x.trim()])), vs = gl.createShader(gl.VERTEX_SHADER); src.call(gl, vs, '#version 300 es\n' + names.map(([q, t, n]) => `${q}out highp ${t} ${n};`).join('\n').replace(/highp (flat )/g, '$1highp ') + '\nvoid main(){' + names.map(([, t, n]) => `${n}=${t}(0);`).join('') + 'gl_Position=vec4(0.);}'); gl.compileShader(vs);
    const q = gl.createProgram(); attach.call(gl, q, vs); attach.call(gl, q, f); link.call(gl, q); const ok = gl.getProgramParameter(q, gl.LINK_STATUS); link.call(gl, p); const both = gl.getProgramParameter(p, gl.LINK_STATUS) ? samplers(gl, p) : [], fr = ok ? samplers(gl, q) : both, at = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES), va = names.length;
    const c = { textures: fr.length, exact: ok, attributes: at, varyings: va, names: fr.join(' ') }; seen.push(c); gl.deleteProgram(q); if (c.textures > LIMIT.textures || at > LIMIT.attributes || va > LIMIT.varyings) { bad.push(c); const x = gl.createShader(gl.FRAGMENT_SHADER); src.call(gl, x, '#version 300 es\nprecision highp float;in vec3 noSuchThing;out vec4 o;void main(){o=noSuchThing.xyzz;}'); gl.compileShader(x); gl.detachShader(p, f); attach.call(gl, p, x); link.call(gl, p); }
  };
};
(async () => {
  const out = process.argv[2], file = process.env.PAGE || 'dist/skisim.html'; const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] }); let fail = 0;
  await Promise.all((process.env.Q || 'low,high').split(',').map(async Q => {
    const p = await b.newPage({ viewport: out ? { width: 960, height: 540 } : { width: 320, height: 180 } }); let errs = 0; p.on('console', m => { if (m.type() === 'error' && errs++ < 2) console.log(Q, m.text().slice(0, 200).replace(/\s+/g, ' ')); }); p.on('pageerror', e => { fail = 1; console.log(Q, 'PAGE ERROR', e.message); }); await p.addInitScript(enforce, LIMIT);
    await p.goto('file://' + path.resolve(file) + '?quality=' + Q + '#' + (process.env.RES || 'breckenridge')); await p.waitForFunction(() => window.ready || window.failed, null, { timeout: +(process.env.TMO || 90000) });
    if (out) { fs.mkdirSync(out, { recursive: true }); await p.evaluate(() => { const w = breck.w; breck.frame(1 / 60); w.keep = w.frame; w.frame = () => {}; }); await p.screenshot({ path: `${out}/${Q}.jpg`, type: 'jpeg', quality: 85 }); await p.evaluate(() => { breck.w.frame = breck.w.keep; }); }
    // some shaders are only built the first time they're needed, so go and need them
    await p.evaluate(() => { const g = breck, L = n => g.lifts.list.find(l => l.l.n.startsWith(n)) || g.lifts.list.find(l => l.l.t === 'chair_lift') || g.lifts.list[0]; g.r.setSize(320, 180, false); g.w.resize(320, 180, 1); const see = (f, n = 2) => { f(); for (let i = 0; i < n; i++) g.frame(1 / 30); }; g.opening = false;
      see(() => g.goLift(L('Colorado')), 12); see(() => g.setWeather('storm', true)); see(() => { g.setWeather('sea', true); g.set.legends = 'many'; g.apply(); for (const k of ['yeti', 'abom', 'grizzly', 'stag', 'snowman']) g.wild.leg.mk(k, g.pl.p.x + 6, g.pl.p.z + 6, { awake: 1 }); }); see(() => { const d = new Date(+g.w.date); d.setUTCHours(4); g.setTime(d); }); see(() => { g.startPhoto(); g.photo.open = 1; }); });
    const r = await p.evaluate(() => { const g = breck; g.frame(1 / 60); return { over: OVER, n: COUNTS.length, top: [...COUNTS].sort((a, b) => b.textures - a.textures).slice(0, 4), rough: COUNTS.filter(c => !c.exact).length }; });
    if (r.over.length) fail = 1; console.log(`${Q}: ${r.n} shaders, ${r.over.length} over the limit, ${r.rough} counted roughly`); for (const c of r.over.length ? r.over : r.top) console.log('  ', c.textures, 'textures,', c.attributes, 'attributes,', c.varyings, 'varyings:', c.names); }));
  await b.close(); console.log(fail ? 'FAILED' : 'all fine'); process.exit(fail);
})();
