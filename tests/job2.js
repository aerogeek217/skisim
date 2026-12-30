(async()=>{ LIB
 return await (async()=>{ const MODE='crazy'; const out=[], pl=g.pl, J=g.jobs, said=[]; g.on('say',t=>said.push(t)); g.on('talk',t=>said.push('('+t+')')); g.on('bubble',(t,w)=>said.push('"'+t+'"')); const S=()=>said.splice(0).join(' | '), pal=()=>g.palette().map(q=>(q.n||'')+':'+q.L.map(c=>c.t+'/'+c.key).join(',')).join(' ; ');
g.set.mode=MODE; g.set.real={ski:0,crazy:0}; g.set.crowd='few'; g.apply(); g.setTime(new Date(Date.UTC(2027,0,20,19,0))); g.raid.next=1e9;
let pi=null; const o0=pl.step.bind(pl); pl.step=(dt,i)=>{ if(pi&&pl.fallT<=0&&!g.rides.on&&!g.drive.on){ const q=pi.drive(pl,dt); i={...i,steer:q.steer,brake:Math.max(q.brake,window.slow||0),go:window.slow?0:q.go,any:1}; } else if(pi||window.slow) i={...i,brake:1}; o0(dt,i); };
const ride=(line,sp,wd)=>{ pi=new Pilot(new NLine([[pl.p.x,pl.p.z],...line.p.filter((q,i)=>line.s[i]>(J.j?.me||0)+12)]),{speed:sp,width:wd}); }; const until=(f,s)=>{ let n=0; while(!f()&&n++<60*s) g.frame(1/60); return (n/60).toFixed(1)+'s'; };

const sort=Array.prototype.sort; J.start('patrol'); if(J.j) { J.j.calls=['hurt','fast','lost']; } run(90); J.j.calls=['hurt','fast','lost']; J.j.busy=0; J.j.next(); run(100); let j=J.j;
const see=()=>out.push(`#${j.i+1} ${j.C?.k} ${j.C?.st} on ${j.n} me ${j.me|0}/${j.len|0} v ${pl.speed.toFixed(1)} "${g.errand?.t}: ${g.errand?.l}" p ${g.errand?.p?.toFixed(2)} [${pal()}] crash ${g.crash.on?1:0} rate ${g.crash.rate().toFixed(2)} ${S()}`);
for (let n=0;n<3&&J.j===j;n++) { const C=j.C; see(); if (C.k!=='fast') { ride(j.line,11,3); until(()=>Math.hypot(C.a.x-pl.p.x,C.a.z-pl.p.z)<26,60); pi=new Pilot(new NLine([[pl.p.x,pl.p.z],[C.a.x,C.a.z]]),{speed:5,width:0}); until(()=>Math.hypot(C.a.x-pl.p.x,C.a.z-pl.p.z)<4,20); window.slow=1; until(()=>pl.speed<1,8); run(20); see(); g.act('use'); run(80); window.slow=0; see(); ride(j.line,C.k==='hurt'?11:8,3); const t=until(()=>j.me>j.len-22,150); see(); pi.o.speed=4; until(()=>j.me>j.len-10,20); window.slow=1; until(()=>j.msg,20); window.slow=0; see(); }
 else { ride(j.line,19,2); const t=until(()=>{ return j.msg||pal().includes('Tell them'); },90); out.push('caught in '+t+' gap '+C.gap?.toFixed(0)); see(); g.act('use'); run(150); see(); }
 const i=j.i; pi=null; window.slow=1; until(()=>j.i!==i||J.j!==j,12); window.slow=0; run(100); }
out.push('end '+JSON.stringify(g.errand)+' '+pal()+' '+S()); return out.join('\n'); })(); })()
