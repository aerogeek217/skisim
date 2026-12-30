g.opening = false; g.menu = null; const run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); g.frame(1 / 60); } };
const L = g.lifts.list.find(l => /Colorado|Comet|Bridger|Gifth/.test(l.n)), d0 = L.u0, A0 = L.at(0);
const go = (x, z) => { g.pl.place(x, z, 0); g.moved(); g.cams.cut(); run(40); };
// aim: put the skier R metres from someone of this kind and send them at that person
const aim = (kind, R = 14, side = 1) => { const near = g.chaos.T.slice(0, g.chaos.nTl || g.chaos.T.length).filter(t => t.kind === kind); if (!near.length) return null; const c = near[near.length / 2 | 0]; const a = Math.atan2(d0[0], -d0[1]) + (side ? 1.57 : 0), x = c.x - Math.sin(a) * R, z = c.z + Math.cos(a) * R; g.pl.place(x, z, a); return { a, c, id: c.id }; };
const charge = (o, sp, n, f) => { for (let k = 0; k < n; k++) { if (!g.pl.fallT && k * sp / 60 < (o.stop || 16)) { g.pl.v.set(Math.sin(o.a) * sp, g.pl.v.y, -Math.cos(o.a) * sp); g.pl.yaw = o.a; } g.frame(1 / 60); f && f(k); } };
