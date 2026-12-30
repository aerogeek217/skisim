(async()=>{ LIB
 return await (async()=>{
const out=[], pl=g.pl, RC=g.race; g.set.mode='ski'; g.set.real={ski:0,crazy:0}; g.set.crowd='few'; g.apply(); g.setTime(new Date(Date.UTC(2027,0,20,19,0)));
let pi=null; const rd=g.input.read ? 'read' : null; const st0=g.input.state?.bind(g.input); window.drv=null;
const o0=pl.step.bind(pl); pl.step=(dt,i)=>{ if(pi&&pl.fallT<=0&&!g.rides.on){ const q=pi.drive(pl,dt); i={...i,steer:q.steer,brake:q.brake,go:q.go,any:1}; } o0(dt,i); };
out.push('runs with timing '+RC.W.length+' of '+g.people.ways.length);
// a stranger, from the board
RC.dare(); run(80); out.push('st '+RC.st+' '+JSON.stringify(g.errand)); const Q=RC.R; let log=[], pre=[pl.p.x,pl.p.z]; const go=(sp,wd)=>{ pi=new Pilot(new NLine([[pl.p.x,pl.p.z],...RC.R.line.p.slice(1)]),{speed:sp,width:wd}); };
let n=0; while(RC.st==='set'&&n++<600) g.frame(1/60); out.push('go after '+(n/60).toFixed(1)+' moved '+Math.hypot(pl.p.x-pre[0],pl.p.z-pre[1]).toFixed(1)); go(15,5); n=0; let mx=0,fv=0; const pal=()=>g.palette().map(q=>(q.n||'')+':'+q.L.map(c=>c.t+'/'+c.key).join(',')).join(' ; '); while(RC.st==='go'&&n++<60*150) { g.frame(1/60); mx=Math.max(mx,pl.speed); fv=Math.max(fv,RC.foe.v); if(n%600===0) log.push(`${(n/60)}s me ${Q.me.d|0} foe ${Q.foe.d|0} v ${pl.speed.toFixed(1)}/${RC.foe.v.toFixed(1)} "${g.errand?.l}"`); }
out.push(`run ${Q.n} len ${Q.len|0}`,...log,`end ${RC.st} ${JSON.stringify(g.errand)} max ${mx.toFixed(1)}/${fv.toFixed(1)} pal ${pal()}`); run(240); out.push('4 s later '+RC.st+' foe v '+RC.foe.v.toFixed(1)+' pal '+pal());
// again
pi=null; g.use(); run(200); out.push('again '+RC.st+' '+JSON.stringify(g.errand)+' d '+RC.R?.me.d.toFixed(1)+' len '+RC.R?.len.toFixed(0)); RC.end(); run(700); out.push('after quitting '+JSON.stringify(RC.st)+' foe on '+RC.foe.on);
return out.join("\n"); })(); })()
