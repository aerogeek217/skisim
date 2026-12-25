// The mountain itself: one grid patch drawn many times at different sizes, shaded as winter snow.
import { R } from './resort.js';
import * as THREE from 'three';
import { TH, THAW } from './thaw.js';
import { U, HEIGHT, NOISE, ATMO, SHADOW, mat, blit, quadMat } from './shaders.js';
import { DET_M, MOGUL_H, ROLL_H, SOFT_H, CHOP_H } from './mountain.js';

const MASKS = /* glsl */`uniform highp sampler2DArray tDet,tMN,tMC;
#define DM ${DET_M.toFixed(1)}
vec4 mask1(vec2 p){vec2 u=(p-uNB.xy)/(vec2(textureSize(tHN,0))*uNB.z);return texture(tMN,vec3(u,0.))*step(0.,min(min(u.x,u.y),min(1.-u.x,1.-u.y)));}
float chopAt(vec2 p){vec2 u=(p-uNB.xy)/(vec2(textureSize(tHN,0))*uNB.z);return texture(tMN,vec3(u,1.)).b*step(0.,min(min(u.x,u.y),min(1.-u.x,1.-u.y)));}`;
export const TRACK = /* glsl */`uniform highp sampler2DArray tTk; uniform vec4 uTk0,uTk1;uniform float uTkL;
float tk(float t,vec4 b,vec2 p){vec2 u=(p-b.xy)*b.z+.5;vec2 a=min(u,1.-u);float e=smoothstep(0.,.04,min(a.x,a.y));vec2 v=texture(tTk,vec3(u,t)).rg;return (v.r-v.g)*e;}`;
const SNOW = /* glsl */`
// Sparkle: each tiny cell of snow holds one crystal facing its own way. Cell size follows pixel size, so it never crawls.
float glint(vec2 p,vec3 H,vec3 n,float px,float dens){float s=0.;float l=log2(max(px*3.2,.004));float l0=floor(l),f=l-l0;
 for(int k=0;k<2;k++){float c=exp2(l0+float(k));vec2 q=p/c;vec2 i=floor(q);vec3 h=h32(i+float(int(l0)+k)*17.3);vec2 d=fract(q)-.5-(h.xy-.5)*.6;float r=exp(-dot(d,d)*16.);
  vec3 h2=h32(i*1.37+91.7);float a=h2.x*6.2832,t=h2.y*h2.y*1.15;vec3 fn=normalize(n+vec3(cos(a),0.,sin(a))*t);float m=pow(max(dot(fn,H),0.),1400.);s+=r*m*step(1.-dens,h2.z)*(k==0?1.-f:f);}
 return s;}
`;
export class Terrain {
  constructor(renderer, scene, mt, quality) {
    this.r = renderer; this.m = mt; const T = mt.makeTextures(); this.tex = T;
    const N = mt.N, M = mt.M, F = mt.F; U.tHN.value = T.hN; U.tHM.value = T.hM; U.tHF.value = T.hF; U.tDet.value = T.det; U.tMN.value = T.mn; U.tMC.value = T.mc;
    U.uNB.value.set(N.x, N.z, N.r, 0); U.uMB.value.set(M.x, M.z, M.r, 0); U.uFB.value.set(F.x, F.z, F.r, 0);
    U.uNB2.value.set(N.x, N.z, N.w * N.r, N.h * N.r); U.uMB2.value.set(M.x, M.z, M.w * M.r, M.h * M.r); U.uFB2.value.set(F.x, F.z, F.w * F.r, F.h * F.r);
    // slopes from heights
    const slope = (G, tex, G2, tex2) => { const t = new THREE.WebGLRenderTarget(G.w, G.h, { type: THREE.HalfFloatType, format: tex2 ? THREE.RGBAFormat : THREE.RGFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8 }); blit(renderer, quadMat(`uniform highp sampler2D t,t2;uniform vec2 r;out vec4 o;
      #define H(a,b) texelFetch(t,clamp(p+ivec2(a,b),ivec2(0),s),0).r
      vec2 sl(highp sampler2D t,float r){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(t,0)-1;float gx=(H(1,-1)+2.*H(1,0)+H(1,1)-H(-1,-1)-2.*H(-1,0)-H(-1,1))/(8.*r),gz=(H(-1,1)+2.*H(0,1)+H(1,1)-H(-1,-1)-2.*H(0,-1)-H(1,-1))/(8.*r);return vec2(gx,gz);}
      void main(){o=vec4(sl(t,r.x),${tex2 ? 'sl(t2,r.y)' : '0.,1.'});}`, { t: { value: tex }, t2: { value: tex2 || null }, r: { value: new THREE.Vector2(G.r, G2 ? G2.r : 1) } }), t); return t.texture; };
    this.sN = slope(N, T.hN); this.sC = slope(M, T.hM, F, T.hF);
    // long shadows, marched across the real heights toward the sun
    const st = (w, h, f) => new THREE.WebGLRenderTarget(w, h, { format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.ts = [st(N.w / 2, N.h / 2), st(768, 768)]; U.tTSN.value = this.ts[0].texture; U.tTSC.value = this.ts[1].texture; // the second holds the middle distance in red and the far mountains in green
    this.shMat = quadMat(HEIGHT + `in vec2 vUv;out vec4 o;uniform vec4 uBox,uBox2;uniform vec2 uT0;uniform float uCan;uniform vec3 uD;uniform highp sampler2DArray tMN;
     float can(vec2 p){vec2 u=(p-uNB.xy)/(vec2(textureSize(tHN,0))*uNB.z);if(min(min(u.x,u.y),min(1.-u.x,1.-u.y))<0.)return 0.;return texture(tMN,vec3(u,1.)).r;}
     vec2 march(vec2 p,float t0){float h=groundH(p,0.)+.8;float a=1.,b=1.;if(uD.y<-.06)return vec2(0.);float t=t0*(1.+fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)*.08);
      for(int i=0;i<78;i++){vec2 q=p+uD.xz*t;float y=h+uD.y*t+t*t*7.8e-8;if(y>4420.)break;float g=groundH(q,0.);float w=1./(t*.011+.9);a=min(a,(y-g)*w+.5);if(uCan>.5){float c=can(q);b=min(b,(y-g-c*13.*smoothstep(.12,.6,c))*w*.8+.5);}if(a<=0.)break;t*=1.105;}
      a=clamp(a,0.,1.);return vec2(a,min(a,clamp(b,0.,1.)));}
     void main(){vec2 a=march(uBox.xy+vUv*uBox.zw,uT0.x);if(uCan<.5)a.y=march(uBox2.xy+vUv*uBox2.zw,uT0.y).x;o=vec4(a,0.,1.);}`, { tHN: U.tHN, tHM: U.tHM, tHF: U.tHF, uNB: U.uNB, uMB: U.uMB, uFB: U.uFB, tMN: U.tMN, uBox: { value: new THREE.Vector4() }, uBox2: { value: new THREE.Vector4() }, uT0: { value: new THREE.Vector2(6, 160) }, uCan: { value: 1 }, uD: U.uLDir });
    this.boxes = [U.uNB2, U.uMB2, U.uFB2]; this.shq = [];
    // geometry
    const n = this.n = quality.grid, pos = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i, 0, j);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.max = 900; this.ia = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.ia.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iN', this.ia);
    this.K = quality.lod; this.leaf = 24; this.levels = 12;
    this.tk = { tTk: { value: null }, uTk0: { value: new THREE.Vector4(0, 0, 1e-6, 0) }, uTk1: { value: new THREE.Vector4(0, 0, 1e-6, 0) }, uTkL: { value: 1 } };
    const VS = (depth) => HEIGHT + MASKS + `
     in vec4 iN;uniform vec3 uCam;uniform float uK,uN,uAGL;${depth ? '' : 'out vec3 vP;out float vD;'}
     void main(){vec2 w=iN.xy+position.xz/uN*iN.z;float q=iN.z/uN;float d=length(vec3(w.x-uCam.x,uAGL,w.y-uCam.z));float R=iN.z*uK;float mo=clamp((d-R*.62)/(R*.33),0.,1.);
      w-=fract(position.xz*.5)*2.*q*mo;d=length(w-uCam.xz);
      float fine=q<3.5?1.-smoothstep(160.,300.,d):0.;float h=groundH(w,fine);
      if(d<420.&&edgeD(tHN,uNB,w)>0.){vec4 a=mask1(w);float ch=chopAt(w);vec4 e=texture(tDet,vec3(w/DM,0.));float f=1.-smoothstep(260.,420.,d);h+=f*(e.g*${ROLL_H}*(1.-a.r*.93)*(1.+${SOFT_H}*(1.-a.r)*(1.-ch)*(1.-a.g))+e.r*${MOGUL_H}*a.g);}
      vec3 P=vec3(w.x,h,w.y);${depth ? 'gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);' : 'vP=P;vD=d;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-uCam),1.);'}}`;
    const un = Object.assign({ uK: { value: this.K }, uN: { value: n }, tSN: { value: this.sN }, tSC: { value: this.sC }, tSd: { value: T.sd }, tRoad: { value: T.road }, uTreeFar: { value: 3500 }, uBare: { value: R.id === 'granite-peak' ? 1 : 0 } }, TH, this.tk);
    this.mat = mat({ uniforms: un, vs: VS(false), fs: `precision highp sampler2DShadow;` + NOISE + ATMO + HEIGHT + SHADOW + MASKS + TRACK + SNOW + THAW + `
     in vec3 vP;in float vD;out vec4 o;uniform sampler2D tSN,tSC,tSd,tRoad;float inside(vec4 b,vec2 p){vec2 a=min(p-b.xy,b.xy+b.zw-p);return min(a.x,a.y);}uniform float uTreeSnow,uFresh,uTreeFar,uGust,uBare;uniform vec3 uWind;
     vec2 dGrad(vec2 p,float s,vec4 m){vec2 u=p/s;float e=1./512.;vec4 a=texture(tDet,vec3(u+vec2(e,0),0.)),b=texture(tDet,vec3(u-vec2(e,0),0.)),c=texture(tDet,vec3(u+vec2(0,e),0.)),d=texture(tDet,vec3(u-vec2(0,e),0.));return vec2(dot(a-b,m),dot(c-d,m))/(2.*s*e);}
     // old ski tracks and clumps. k picks one of twelve directions, whichever is closest to straight down the hill
     vec3 olds(vec2 p,float k,vec2 X,vec2 Y,vec3 m){float a=k*.5236,c=cos(a),s=sin(a),e=1./512.;mat2 R=mat2(c,s,-s,c);vec2 u=R*p/DM+k*vec2(.37,.61);X=R*X/DM;Y=R*Y/DM;
      #define OL(q) dot(textureGrad(tDet,vec3(u+q,1.),X,Y).rgb,m)
      vec2 g=vec2(OL(vec2(e,0.))-OL(vec2(-e,0.)),OL(vec2(0.,e))-OL(vec2(0.,-e)))/(2.*DM*e);return vec3(g*R,OL(vec2(0.)));}
     void main(){vec3 P=vP;vec2 p=P.xz;vec3 Vv=uCam-P;float D=length(Vv);vec3 V=Vv/D;float px=D*.0012;
      vec2 uv=(p-uNB2.xy)/uNB2.zw;float nw=smoothstep(0.,160.,inside(uNB2,p));vec2 um=(p-uMB2.xy)/uMB2.zw,uf=(p-uFB2.xy)/uFB2.zw;float mw=smoothstep(0.,900.,inside(uMB2,p));
      vec2 s=vec2(0);vec4 m1=vec4(0),m2=vec4(0);float road=0.,tree=0.,sky=1.,rock=0.,chop=0.,cav=0.;vec2 wob=vec2(vn(p*.21),vn(p*.21+31.))-.5;
      if(nw<1.){vec2 a=texture(tSC,um).rg,b=texture(tSC,uf).ba;s=mix(b,a,mw);vec3 c=texture(tMC,vec3(um+wob*.0009,0.)).rgb,d=texture(tMC,vec3(uf+wob*.0006,1.)).rgb;c=mix(d,c,mw);tree=c.r;sky=c.g;rock=c.b;}
      if(nw>0.){vec2 a=texture(tSN,uv).rg;s=mix(s,a,nw);m1=texture(tMN,vec3(uv+wob*vec2(5.)/uNB2.zw,0.))*nw;m2=texture(tMN,vec3(uv,1.));road=texture(tRoad,uv).r*nw;tree=mix(tree,m2.r,nw);sky=mix(sky,m2.g,nw);chop=m2.b*nw;rock=mix(rock,m1.b,nw);m1.r=texture(tMN,vec3(uv,0.)).r*nw;}
      float groom=smoothstep(.25,.75,m1.r+(vn(p*.35)-.5)*.35),mog=m1.g,wind=m1.a;if(nw<1.)wind=mix(smoothstep(3450.,3650.,P.y),wind,nw);
      // in flat light the shape of the ground goes missing, except close to trees, which give your eyes something to hold on to
      float fl=0.;if(uFlatL>.01){fl=uFlatL*(nw>0.?1.-smoothstep(.02,.16,texture(tMN,vec3(uv,1.),4.5).r):1.-smoothstep(.05,.3,tree));if(nw>0.)s=mix(s,textureLod(tSN,uv,5.).rg,fl*.72*nw);}
      vec2 s0=s;vec2 th=thaw(normalize(vec3(-s0.x,1.,-s0.y)),P.y,.62*tree*smoothstep(.05,.5,tree),uFresh);th*=1.-road;float nf=1.-smoothstep(120.,420.,D);
      float mf=1.-smoothstep(900.,2200.,D),soft=(1.-groom)*(1.-chop)*(1.-mog)*nw;
      if(nf>0.||(mog>.02&&mf>0.)){s+=dGrad(p,DM,vec4(${MOGUL_H}*mog*mf,${ROLL_H}*(1.-groom*.93)*(1.+${SOFT_H}*soft)*nw*nf,.09*wind*(1.-groom)*nf,0.));if(mog>.02)cav=mog*mf*smoothstep(.12,-.42,texture(tDet,vec3(p/DM,0.)).r);}
      if(chop>.03){float cf=1.-smoothstep(260.,620.,D);if(cf>0.){vec2 dn=-textureLod(tSN,uv,5.).rg;float k=atan(dn.x,dn.y)/.5236,k0=floor(k),w=smoothstep(.3,.7,k-k0);vec2 X=dFdx(p),Y=dFdy(p);vec3 m=vec3(${CHOP_H}*chop,.17*smoothstep(.03,.18,chop)*(1.-smoothstep(.4,.7,chop)),.27*smoothstep(.25,.6,chop))*(1.-groom)*(1.-uFresh*.45);m.yz*=1.-mog*.6;
       vec3 q=vec3(0.);if(w<.999)q+=olds(p,k0,X,Y,m)*(1.-w);if(w>.001)q+=olds(p,k0+1.,X,Y,m)*w;s+=q.xy*cf;cav=max(cav,cf*clamp(-q.z*5.5,0.,.8));}}
      // mid-distance texture so wide slopes never look flat
      float mfl=(1.-smoothstep(900.,5200.,D))*(1.-groom);s+=mfl*dGrad(p+wob*3.,310.,vec4(0.,1.9,3.2*wind,0.))*(.5+.5*wind);
      float cl=1.-smoothstep(7.,34.,D);if(cl>0.){s+=cl*dGrad(p,9.1,vec4(0.,.011*(1.-groom*.6),.012*wind*(1.-groom),.0042*(1.-.5*groom)));}
      float trk=0.,trd=0.;{float e0=.03,w0=1.-smoothstep(10.,24.,D);vec2 pt=p;if(D<14.)pt+=(vec2(vn(p*37.),vn(p*37.+19.))-.5)*.030*(1.-smoothstep(5.,14.,D));/* ragged at the very edge, finer than the map can hold */vec2 a=vec2(tk(0.,uTk0,pt+vec2(e0,0.))-tk(0.,uTk0,pt-vec2(e0,0.)),tk(0.,uTk0,pt+vec2(0.,e0))-tk(0.,uTk0,pt-vec2(0.,e0)))/(2.*e0);
       float e1=.4;vec2 b=vec2(tk(uTkL,uTk1,p+vec2(e1,0.))-tk(uTkL,uTk1,p-vec2(e1,0.)),tk(uTkL,uTk1,p+vec2(0.,e1))-tk(uTkL,uTk1,p-vec2(0.,e1)))/(2.*e1);trd=tk(0.,uTk0,p);float t1=tk(uTkL,uTk1,p);s+=a*w0*.9+b*(1.-w0)*1.3;trk=mix(t1,trd,w0);
       // broken snow has a rough, sugary face
       if(D<16.){float br=smoothstep(.002,.020,abs(trd))*(1.-smoothstep(7.,16.,D));if(br>0.){float q=.012;vec2 u=p*52.,r=p*21.+5.;float n0=vn(u)*.35+vn(r);s+=vec2(vn(u+vec2(q*52.,0.))*.35+vn(r+vec2(q*21.,0.))-n0,vn(u+vec2(0.,q*52.))*.35+vn(r+vec2(0.,q*21.))-n0)/q*.0062*br;}}}
      // corduroy
      float cord=0.,lane=0.;if(groom>.02&&nw>0.){float sd=texture(tSd,uv).r;vec2 g=vec2(dFdx(sd),dFdy(sd));float fw=length(g);vec2 gw=vec2(textureOffset(tSd,uv,ivec2(1,0)).r-textureOffset(tSd,uv,ivec2(-1,0)).r,textureOffset(tSd,uv,ivec2(0,1)).r-textureOffset(tSd,uv,ivec2(0,-1)).r)/12.;float ok=smoothstep(.35,.12,abs(length(gw)-1.));vec2 gd=gw/max(length(gw),.2);
       float pit=.058;float aa=1.-smoothstep(.22,.55,fw/pit);float ph=sd/pit*6.2832;float keep=1.-smoothstep(.004,.03,abs(trk));cord=groom*ok*keep*(1.-uFresh*.75)*(1.-th.x*.8);s+=gd*cos(ph)*.42*aa*cord;
       // overlapping passes of the groomer, each one brushed the other way, so a groomed run shows up as stripes from the lift
       float ps=sd/5.6;float ed=abs(fract(ps)-.5)*2.;float ridge=smoothstep(.965,1.,ed);s+=gd*sign(fract(ps)-.5)*ridge*.12*cord*(1.-smoothstep(60.,240.,D));lane=(1.-smoothstep(.25,.6,fw/5.6))*groom*ok*(1.-uFresh*.8)*(smoothstep(.02,.06,abs(fract(ps*.5)-.5))*sign(fract(ps*.5)-.5));}
      vec3 n=normalize(vec3(-s.x,1.,-s.y)),n0=normalize(vec3(-s0.x,1.,-s0.y));if(fl>0.){n=normalize(mix(n,n0,fl*.88));cav*=1.-fl*.85;}if(dot(n,V)<.02)n=normalize(n+V*(.02-dot(n,V)));
      // rock breaking through
      float rn=fbm2(p*.33+P.y*.21)*.6+fbm2(p*1.7+P.y)*.4;float steep=1.-n0.y;float rk=smoothstep(.42,.62,rock*1.05+(rn-.5)*.95-uFresh*.12);rk*=1.-groom;if(D<240.){rk*=1.-smoothstep(.01,.05,abs(trk));}
      vec3 rcol=mix(vec3(.105,.088,.078),vec3(.2,.17,.15),fbm2(vec2(P.x+P.z,P.y*2.3)*.4));rcol*=.7+.6*vn(vec2(P.x-P.z,P.y*5.)*.9);
      vec3 rnv=normalize(n0+vec3(fbm2(p*1.1+P.y)-.47,0.,fbm2(p*1.1+P.y+50.)-.47)*2.4*(1.-smoothstep(400.,3000.,D)*.6));
      float sl=sunlit(P,n0);vec3 E=mainLight(P.y)*sl;vec3 L=uLDir;float nl=dot(n,L),nb=dot(n0,L);nl=mix(nl,nb+(nl-nb)*1.55,.8*(1.-groom));/* bright snow hides its own shape, so bumps and tracks get a little extra */
      // forest floor shade; further off, the forest canopy itself
      float dn=tree*smoothstep(.05,.5,tree);float ao=mix(1.,.62,dn*(1.-smoothstep(400.,1600.,D)*.3));
      vec3 alb=vec3(.905,.925,.945);alb*=mix(1.,.985+.03*vn(p*.9),cl);alb*=1.+lane*.028;alb=mix(alb,alb*vec3(.90,.94,.985),max(wind*(1.-groom)*.35,th.y*.42));alb*=mix(vec3(1.),vec3(.925,.935,.945)-.05*vn(p*1.7)*cl,th.x*.8);
      // snow: light spreads under the surface, blue light furthest
      vec3 wr=vec3(.05,.085,.14);vec3 df=clamp((vec3(nl)+wr)/(1.+wr),0.,1.);df=mix(df,df*df*(3.-2.*df),.12);
      vec3 am=ambient(n,sky)*(1.-cav*.42);nl-=cav*.10;float conc=clamp(1.-sky,0.,1.);am+=E*.16*conc;am+=lamps(P,n);
      vec3 c=alb/PI*(E*df+am*ao);
      vec3 H=normalize(L+V);float nh=max(dot(n,H),0.),vh=max(dot(V,H),0.),nv=max(dot(n,V),.001);float F=.02+.98*pow(1.-vh,5.);float ice=clamp(wind*(1.-groom)*.8*(1.-uFresh*.6)+groom*.25,0.,1.);ice=max(ice*(1.-th.x*.7),th.y*(.55+.45*vn(p*.23)));ice=max(ice,th.x*.34);
      float rgh=mix(.62,.34,ice);float a2=rgh*rgh*rgh*rgh;float dd=nh*nh*(a2-1.)+1.;float spec=a2/(PI*dd*dd)*F/(4.*max(nv*.6+.4,.1));c+=E*max(nl,0.)*spec*(.5+ice*1.1);
      c+=skyLum(reflect(-V,n)*vec3(1.,0.,1.)+vec3(0.,max(.06,abs(reflect(-V,n).y)),0.))*(.02+.55*pow(1.-nv,5.))*(.18+.32*ice);
      if(sl>.02){float g=glint(p,H,n,px,mix(.35,.75,uFresh)*(1.-ice*.4));c+=E*g*9.*(1.-th.x*.92)*(1.-smoothstep(60.,220.,D))*smoothstep(0.,.2,nl)*(1.-dn*.6);}
      if(road>.01){float r=smoothstep(.3,.7,road+(vn(p*.8)-.5)*.3)*(1.-uFresh*.45);vec3 rc=mix(vec3(.30,.29,.285),vec3(.62,.63,.65),vn(p*.35)*.7+.2);c=mix(c,rc/PI*(E*max(n0.y*0.+dot(n0,L),0.)+am),r);}
      if(rk>.001){vec3 rc=rcol/PI*(E*max(dot(rnv,L),0.)+ambient(rnv,sky)+lamps(P,rnv));float dust=smoothstep(.55,.85,rnv.y+(rn-.5)*.5)*(.55+.4*uFresh);c=mix(c,mix(rc,c,dust),rk);}
      float far=smoothstep(uTreeFar*.55,uTreeFar,D);float mid_=1.-nw;float cf=max(far,mid_);if(cf>.01&&tree>.02){
       float tn=vn(p*.11)*.45+vn(p*.052+7.)*.35+vn(p*.021)*.2;float cov=smoothstep(.12,.52,tree+(tn-.5)*.55);float gz=clamp(cov/max(dot(n0,V)*1.6+.25,.3),0.,1.);
       vec3 nn=normalize(n0+vec3(vn(p*.13+3.)-.5,.25,vn(p*.13+19.)-.5)*1.5);float tnl=max(dot(nn,L)*.7+.3*max(L.y,0.),0.);float sn=clamp(uTreeSnow*.85+(vn(p*.3)-.5)*.3,0.,1.)*smoothstep(-.1,.7,nn.y);
       vec3 ta=mix(mix(vec3(.022,.036,.030),vec3(.125,.108,.100),uBare*smoothstep(.25,.5,vn(p*.012)*.6+vn(p*.09)*.4)),vec3(.50,.53,.57),sn*(.55-.25*uBare));vec3 tc=ta/PI*(E*tnl*1.05+am*.62);c=mix(c,tc,gz*cf*.97);}
      if(wind>.03&&uGust>.12&&D<900.){vec2 q=vec2(p.x*.05-uTime*.62*(.6+uGust),p.y*.16-uTime*.1);float w=fbm2(q)*.62+fbm2(q*vec2(2.6,2.1)+9.)*.38;float a=smoothstep(.46,.82,w)*wind*smoothstep(.12,.7,uGust)*.55*(1.-smoothstep(300.,900.,D));c=mix(c,.9/PI*(E*.8+am),a);}
      o=vec4(aerial(c,P),1.);}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.depthMat = mat({ uniforms: un, vs: VS(true), fs: `out vec4 o;void main(){o=vec4(1.);}`, side: THREE.DoubleSide });
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.box = new THREE.Box3(); this.buildBounds();
  }
  // height ranges for quick culling
  buildBounds() {
    const m = this.m, n = 128, R = 98304, a = this.lo = [], b = this.hi = []; let lo = new Float32Array(n * n), hi = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let l = 1e9, h = -1e9; for (let q = 0; q <= 4; q++) for (let p = 0; p <= 4; p++) { const y = m.coarse(-49152 + (i + p / 4) * R / n, -49152 + (j + q / 4) * R / n); if (y < l) l = y; if (y > h) h = y; } lo[j * n + i] = l - 90; hi[j * n + i] = h + 90; }
    a[7] = lo; b[7] = hi; for (let l = 6; l >= 0; l--) { const k = 1 << l, L = new Float32Array(k * k), Hh = new Float32Array(k * k); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const o = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (j * 2 + y) * k * 2 + i * 2 + x); L[j * k + i] = Math.min(...o.map(q => a[l + 1][q])); Hh[j * k + i] = Math.max(...o.map(q => b[l + 1][q])); } a[l] = L; b[l] = Hh; }
  }
  select(cam, camPos, agl, frustumMatrix) {
    this.fr.setFromProjectionMatrix(frustumMatrix || this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let c = 0; const A = this.ia.array, B = this.box, K = this.K, leaf = this.leaf; const m = this.m;
    const walk = (x, z, s, l, i, j) => {
      let lo, hi; if (l <= 7) { const k = 1 << l; lo = this.lo[l][j * k + i]; hi = this.hi[l][j * k + i]; } else { const h = m.coarse(x + s / 2, z + s / 2); lo = h - s * .9 - 4; hi = h + s * .9 + 4; }
      B.min.set(x, lo, z); B.max.set(x + s, hi, z + s); if (!this.fr.intersectsBox(B)) return;
      const dx = Math.max(x - camPos.x, 0, camPos.x - x - s), dz = Math.max(z - camPos.z, 0, camPos.z - z - s), d = Math.hypot(dx, dz, agl);
      if (s > leaf && d < s * .5 * K) { const h = s / 2; walk(x, z, h, l + 1, i * 2, j * 2); walk(x + h, z, h, l + 1, i * 2 + 1, j * 2); walk(x, z + h, h, l + 1, i * 2, j * 2 + 1); walk(x + h, z + h, h, l + 1, i * 2 + 1, j * 2 + 1); return; }
      if (c < this.max) { A[c * 4] = x; A[c * 4 + 1] = z; A[c * 4 + 2] = s; A[c * 4 + 3] = l; c++; }
    };
    walk(-49152, -49152, 98304, 0, 0, 0); this.geo.instanceCount = c; this.ia.needsUpdate = true; this.count = c; return c;
  }
  // redraw the long shadows a strip at a time as the sun moves
  sunMoved(all) { if (all) { for (let k = 0; k < 2; k++) this.shadeStrip(k, 0, 1); this.shq = []; } else if (!this.shq.length) { for (let i = 0; i < 8; i++) this.shq.push([0, i, 8]); for (let i = 0; i < 4; i++) this.shq.push([1, i, 4]); } }
  tick() { if (this.shq.length) this.shadeStrip(...this.shq.shift()); }
  shadeStrip(k, i, n) { const t = this.ts[k], u = this.shMat.uniforms; u.uBox.value.copy(this.boxes[k].value); u.uBox2.value.copy(this.boxes[2].value); u.uT0.value.x = k ? 30 : 6; u.uCan.value = k ? 0 : 1; t.scissorTest = n > 1; const h = t.height / n; t.scissor.set(0, Math.floor(i * h), t.width, Math.ceil(h)); blit(this.r, this.shMat, t); }
}
