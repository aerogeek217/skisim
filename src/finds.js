// The "Wanted" posters: everything you can get up to when anything goes, and a way to get straight to each one.
import * as THREE from 'three';
import { core } from './trees.js';
import { kin } from './legends.js';
const TAU = 6.283185, R = Math.random, nv = new THREE.Vector3();
// is there room to stand here?
export const clear = (g, x, z, r = 3) => { let ok = true; g.w.forest.around(x, z, r, (X, Z, h, k) => { if (Math.hypot(X - x, Z - z) < r + core(k, h)) ok = false; }); for (const s of g.posts) if (ok && Math.abs(s.x - x) < r + 2 && Math.abs(s.z - z) < r + 2) ok = false; return ok; };
// look for a good place, starting close by. fit(x, z, height, slope) gives a score, or nothing if it won't do
export function spot(g, fit, room = 3, near = 700) {
  const m = g.m, p = g.pl.p, n = m.N; let best = null, bs = -1e9; for (let i = 0; i < 1400; i++) { const wide = i > 500, a = R() * TAU, r = 60 + R() * near, x = wide ? n.x + R() * n.w * n.r : p.x + Math.sin(a) * r, z = wide ? n.z + R() * n.h * n.r : p.z - Math.cos(a) * r; if (m.edge(n, x, z) < 220 || i > 500 && best) { if (best) break; continue; } const h = m.coarse(x, z), N = m.normal(x, z, nv, 8), sl = Math.hypot(N.x, N.z) / N.y, s = fit(x, z, h, sl); if (s === null || s < bs || !clear(g, x, z, room)) continue; bs = s; best = { x, z }; } return best; }
// put you uphill of something, facing it
const face = (g, q, d) => { const N = g.m.normal(q.x, q.z, nv, 10), l = Math.hypot(N.x, N.z); let a = l > .02 ? Math.atan2(N.x, -N.z) : R() * TAU, out = null; for (let i = 0; i < 24 && !out; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .25, x = q.x - Math.sin(b) * d, z = q.z + Math.cos(b) * d; if (clear(g, x, z, 1.6)) out = [x, z, b - .3]; } return out || [q.x - Math.sin(a) * d, q.z + Math.cos(a) * d, a - .3]; };   // turned a little, so you're not standing in front of it
const beast = (g, k) => { const m = g.m, high = k === 'abom', q = spot(g, (x, z, h, s) => { const d = m.mask('dens', x, z), gr = m.mask('groom', x, z); if (gr > .2 || s > .42) return null; return high ? d < .03 ? h * .01 - s * 6 : null : d > .06 && d < .45 ? 1 - Math.abs(d - .16) * 3 - s * 2 : null; }, 3); if (!q) return; const [x, z, yaw] = face(g, q, 17); g.go(x, z, yaw, 'There it is. Go slowly and it’ll let you get right up to it.', () => { const L = g.wild.leg; L.list = L.list.filter(a => a.home || Math.hypot(a.x - x, a.z - z) > 90); const a = L.mk(k, q.x, q.z, { awake: 1, yaw: yaw + .5 }); a.up = 1; a.st = 'watch'; a.tm = 14; a.calmed = 9; a.hi = 1; L.next = Math.max(L.next, 60); }); };
const parked = (g, k, d) => { const p = g.pl.p, L = g.drive.list.filter(v => v.k === k && v.home && v.st !== 'fly' && !v.gone).sort((a, b) => Math.hypot(a.p.x - p.x, a.p.z - p.z) - Math.hypot(b.p.x - p.x, b.p.z - p.z)), v = L[0]; if (!v) return; const [x, z, yaw] = face(g, v.p, d); g.go(x, z, yaw, null); };
// k, name, the line under the picture, which picture, how to get there
export function finds(g) {
  const same = k => kin(k) === k, L = []; const add = (k, t, line, pic, go) => L.push({ k, t, line, pic, go }); const wild = k => g.wild.leg.ok(kin(k));
  if (wild('yeti')) add('yeti', 'The yeti', 'It hates being ridden, but only for the first few seconds.', 0, () => beast(g, 'yeti'));
  if (wild('abom') && same('abom')) add('abom', 'The abominable snowman', 'It walks right through trees and never notices.', 1, () => beast(g, 'abom'));
  if (kin('grizzly') === 'hodag') { if (wild('grizzly')) add('hodag', 'The Hodag', 'Mind the spikes when you climb on.', 3, () => beast(g, 'hodag')); } else if (wild('grizzly') && same('grizzly')) add('grizzly', 'The grizzly bear', 'It’s supposed to be asleep until April.', 2, () => beast(g, 'grizzly'));
  if (g.drive.list.some(v => v.k === 'eagle' && v.home)) add('eagle', 'The golden eagle', 'It’s wanted for what it did to the lift line.', 4, () => parked(g, 'eagle', 8));
  const has = k => g.drive.list.some(v => v.k === k && v.born); if (has('copter')) add('copter', 'The patrol helicopter', 'Somebody always leaves the keys in it.', 6, () => parked(g, 'copter', 11)); if (has('cart')) add('cart', 'The hot dog cart', 'It’s got plenty of mustard and hardly any brakes.', 7, () => parked(g, 'cart', 7)); if (has('horse')) add('horse', 'The sleigh', 'It comes with a horse and a big sack of presents.', 8, () => parked(g, 'horse', 9)); if (has('chair')) add('chair', 'The loose chair', 'Somebody forgot to tighten a bolt.', 9, () => parked(g, 'chair', 7));
  if (g.fun) { if (g.fun.hill ??= !!g.fun.brink()) add('slide', 'An avalanche', 'All it takes is a steep slope and a good yodel.', 10, () => { const q = g.fun.brink(); if (q) g.go(q[0], q[1], q[2], null, () => { const w = q[3]; if (w && g.set.crowd !== 'none') for (let i = 0; i < 9; i++) { const a = g.people.add(w[0], Math.max(0, Math.min(w[0].L - 5, w[1] - 14 + R() * 28 - (i > 5 ? 60 + i * 14 : 0)))); if (i < 6 && !a.coach) a.rest = 30 + R() * 25; } }); }); if (g.fun.guns.length) add('blower', 'The snow gun', 'Point it at somebody and you get a snowman.', 11, () => { const p = g.pl.p, L = g.fun.guns.filter(v => v.line).sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p)), v = L[0] || g.fun.guns[0], s = Math.sin(v.yaw), c = Math.cos(v.yaw), at = [2.6, 3.4, 4.4].map(d => [v.p.x - s * d, v.p.z + c * d]).find(q => clear(g, ...q, .8)); if (at) g.go(...at, v.yaw, null); else parked(g, 'blower', 5); }); add('signs', 'The trail signs', 'Swap the marks and see who believes them.', 12, () => { const p = g.pl.p, j = g.js.filter(j => j.b?.length && Math.hypot(j.x - p.x, j.z - p.z) > 20 && g.people.routes.some(r => r.pts.some(q => Math.hypot(q[0] - j.x, q[1] - j.z) < 16))).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!j) return; const s = Math.sin(j.yaw), c = Math.cos(j.yaw); for (const d of [3, 3.8, 4.4]) if (clear(g, j.x + s * d, j.z + c * d, .9) || d === 4.4) return g.go(j.x + s * d, j.z + c * d, -j.yaw, null); }); }
  if (g.traps) add('bag', 'A bag of traps', 'There are five kinds in here, and none of them are nice.', 5, () => { const b = g.traps.best(); if (b) g.go(b[0], b[1], b[2], 'Set one, then go hide in the trees.', () => { g.traps.pickT = 25; }); });
  if (g.trees && (g.trees.any ??= !!g.trees.best())) add('tree', 'The climbing tree', 'It’s a great place to throw snowballs from.', 18, () => { const b = g.trees.best(); if (b) g.go(b.x, b.z, b.yaw, null); });
  if (g.liftfun && g.liftfun.tower()) add('cable', 'The lift cable', 'It’s the only thing holding everybody up.', 19, () => { const q = g.liftfun.tower(1); if (q) g.go(...q, 'Stand next to the tower, then cut the cable.'); });
  return L;
}


// what's pinned to the "Things to do" board. pic -1 means no photograph yet
export function things(g) {
  const L = [
    { k: 'patrol', t: 'Ski patrol', line: 'Answer three calls and bring people down on the rescue sled.', pic: 13, go: () => g.jobs.start('patrol') },
    { k: 'groom', t: 'Night groomer', line: 'Take the snowcat out after dark and smooth out one run.', pic: 14, go: () => g.jobs.start('groom') },
    { k: 'school', t: 'Ski school', line: 'Lead five kids down. They’ll copy everything you do.', pic: 15, go: () => g.jobs.start('school') },
    { k: 'rival', t: 'Race a stranger', line: 'Be the first one through the finish arch.', pic: 16, go: () => g.race.dare() },
    { k: 'ghost', t: 'Race yourself', line: 'Ski against a ghost of your best run.', pic: 17, go: () => g.race.self() }];
  if (g.crazy) L.push({ k: 'wanted', t: 'Wanted', line: 'Go and find the things you really shouldn’t touch.', pic: 0, open: 'wanted' }); return L;
}
