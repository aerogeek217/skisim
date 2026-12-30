(async()=>{ const g=window.g, pl=g.pl, R=g.rides, out=[], T0=performance.now(); window.skipDraw=true; const poll=g.input.poll.bind(g.input); const st={go:0,steer:0,brake:0,jump:false,grab:false}; g.input.poll=d=>Object.assign(poll(d),st,{any:true}); try {
g.set.mode='ski'; g.set.seen=1; g.set.crowd='few'; g.apply(); g.openingView(); for(let i=0;i<5;i++) g.frame(1/50); g.begin();
const step=(s,f)=>{ for(let t=0;t<s;t+=1/30){ g.frame(1/30); if(f&&f(t)) return t; } return s; };
const seen={}; let n=0, bad=0; const fail=(L,w)=>{ bad++; if(out.length<30) out.push(`${L.n}: ${w}`); };
const put=(L,b,s)=>{ const q=L.load0, f=[Math.sin(q.yaw),-Math.cos(q.yaw)]; g.put(q.x-f[0]*b-f[1]*s, q.z-f[1]*b+f[0]*s, q.yaw+.4); step(.2); };
const maxW={};
for (const L of g.lifts.list.slice(19)) { if (performance.now()-T0>78e3) { out.push('ran out of time at '+L.n); break; } if (!L.S||L.half&&0) continue; n++; const key=L.k.key;
  // full: walking on, then two seconds of riding
  pl.gear=g.set.gear=n%2?'ski':'board'; g.set.lift='full'; g.apply(); put(L,4+n%5,(n%3-1)*4); g.rides.start({L,s:0}); let vm=0, lp=pl.p.clone(), blk=0, cn=0; const t1=step(16,()=>{ const v=Math.hypot(pl.p.x-lp.x,pl.p.z-lp.z)*30; lp.copy(pl.p); if(R.on?.st==='wait') vm=Math.max(vm,v); return R.on?.st==='sit'; }); maxW[key]=Math.max(maxW[key]||0,t1); if (t1>11) fail(L,'waited '+t1.toFixed(1)+' s'); if (vm>4.2) fail(L,'rushed over at '+vm.toFixed(1)+' m/s');
  step(9,()=>{ if(L.half||key==='cabin') return; const c=g.w.cam.position,d=c.distanceTo(pl.p); cn++; if(d<2.6) blk++; }); if (blk>cn*.15) fail(L,`camera squeezed in for ${blk} of ${cn} frames`);
  // choose skip on the way up
  g.change?g.change('lift','skip'):(g.set.lift='skip',g.apply()); let full=0; const t2=step(20,()=>{ if(R.fade>=1) full=1; return !R.on; }); if(R.on){ fail(L,'never got off after choosing skip: '+R.on.st+' left '+R.left().toFixed(0)); } if(!full&&L.ride>16) fail(L,'no fade'); step(1.2); if (R.fade>0.02) fail(L,'picture still faded '+R.fade.toFixed(2)); const d1=Math.hypot(pl.p.x-L.load1.x,pl.p.z-L.load1.z); if(d1>16) fail(L,'got off '+d1.toFixed(0)+' m from the top'); if(pl.fallT>0) fail(L,'fell getting off'); if(!isFinite(pl.p.x+pl.p.y+g.w.cam.position.x)) { fail(L,'lost'); break; }
  if (t2>9.5) fail(L,'skip took '+t2.toFixed(1));
  // skip set beforehand
  put(L,5,2); g.board({L,s:0}); let ft=0; const t3=step(14,t=>{ if(!ft&&R.fade>=1) ft=t; return !R.on; }); if(ft>.7||!ft) fail(L,'faded out after '+ft.toFixed(2)); if(t3>9) fail(L,'whole skip took '+t3.toFixed(1)); step(1);
}
out.unshift(`${n} lifts, ${bad} problems, longest wait ${JSON.stringify(maxW)}`); } catch(e) { out.push('CRASH '+e.stack); } return out.join('\n'); })()
