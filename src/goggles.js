// Goggles that fog up when you stop hot, and catch snow in a storm, in deep powder or when you fall on your face. One wipe of a glove clears them.
import * as THREE from 'three';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export class Goggles {
  constructor(g) { this.g = g; this.fog = this.snow = this.heat = this.wt = 0; this.u = g.w.post.u; this.u.uGog.value.set(0, 0, 0, 3); }
  get dirty() { return this.g.cams.eff === 'goggles' && !this.wt && this.fog + this.snow > .42; }
  // a face full of snow
  hit(k) { this.snow = Math.min(1, this.snow + k); this.fog = Math.min(1, this.fog + k * .3); this.u.uGog.value.w = Math.random() * 50; }
  wipe() { if (this.wt) return; this.wt = .001; const A = this.g.audio; A.hit?.({ n: 'pink', f: 700, f2: 1500, q: .7, d: .42, a: .08, g: .26 }); A.hit?.({ n: 'white', f: 2600, f2: 1700, q: 2, d: .3, g: .05, at: .12 }); }
  update(dt) {
    const g = this.g, pl = g.pl, r = g.rides, W = g.W, v = r.on ? 3 : pl.speed, inside = r.on?.L.k.key === 'cabin' || !!pl.sit && pl.sit !== 'perch'; const on = g.cams.eff === 'goggles' && !g.photo && !g.opening && !g.mirror && !g.watch && !g.rp && !g.crash.x, U = this.u.uGog.value;
    if (dt) {
      // skating and hard skiing warm you up. Stop, and the steam has nowhere to go
      const work = pl.fallT ? .5 : r.on ? 0 : pl.skate * 1.2 + clamp((v - 5) / 14, 0, .8) + Math.min(.3, Math.abs(pl.turnA || 0) * .03); this.heat += (clamp(work, 0, 1) - this.heat) * (1 - Math.exp(-dt / (work > this.heat ? 14 : 38)));
      const still = clamp(1 - v / 3, 0, 1); this.fog += dt * (still * (.004 + this.heat * .075) * (1 + W.snow * .6) - clamp((v - 3) / 9, 0, 1.4) * .11 - (r.on ? .012 : 0));
      const deep = !r.on && !pl.air && pl.feel ? pl.feel.powder * clamp((pl.spray - .55) * 1.4, 0, 1) * clamp(v / 9, 0, 1) : 0; if (!inside) this.snow += dt * (W.snow * (.010 + Math.min(v, 22) * .0016) + deep * .05); this.snow -= dt * (.009 + g.thaw.drip * .03 + (inside ? .05 : 0));
      if (pl.fallT > 0 && !this.fell) { this.fell = 1; if (!r.on) this.hit(.34 + Math.min(.4, pl.speed * .03)); } else if (!pl.fallT) this.fell = 0;
      this.fog = clamp(this.fog, 0, 1); this.snow = clamp(this.snow, 0, 1);
    }
    if (this.wt) { this.wt += (g.paused ? 0 : dt || 0) / .78; if (this.wt >= 1) { this.wt = 0; this.fog *= .06; this.snow *= .05; this.heat *= .5; } }
    if (on && !g.said_ && this.dirty && g.set.hints) { g.said_ = 1; g.emit('say', this.fog > this.snow ? 'Your goggles are fogging up. Keep moving, or give them a wipe.' : 'You’ve got snow all over your goggles. Give them a wipe.'); }
    if (on) { U.x = this.fog; U.y = this.snow; U.z = this.wt; } else { U.x = U.y = U.z = 0; }
    this.u.uGlv.value.set(g.set.look.jacket);
  }
}
