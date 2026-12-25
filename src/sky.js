// Sky: physically based scattering, clouds, sun, moon and stars.
import * as THREE from 'three';
import { U, ATMO, NOISE, blit, quadMat, mat } from './shaders.js';
const RG = 6360, RT = 6460, SOLAR = 10;
const MEDIUM = /* glsl */`
#define PI 3.14159265
const float RG=6360.,RT=6460.;
const vec3 bR=vec3(5.802,13.558,33.1)*1e-3; const float bM=3.996e-3,bMe=4.44e-3; const vec3 bO=vec3(.650,1.881,.085)*1e-3;
void med(float h,out vec3 sR,out float sM,out vec3 ext){float r=exp(-h/8.),m=exp(-h/1.2);float o=max(0.,1.-abs(h-25.)/15.);sR=bR*r;sM=bM*m;ext=sR+bMe*m+bO*o;}
float hitS(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R,q=b*b-c;if(q<0.)return -1.;q=sqrt(q);float t0=-b-q,t1=-b+q;return t0>0.?t0:t1>0.?t1:-1.;}
vec2 transUV(float r,float mu){float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG));float d=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT)));float a=RT-r,b=rho+H;return vec2((d-a)/(b-a),rho/H);}
`;
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, o));

// the same transmittance, on the CPU, for exposure and light colour
export function transCPU(alt, mu) {
  const r = RG + alt / 1000, dip = -Math.sqrt(Math.max(0, 1 - (RG / r) ** 2)); if (mu < dip - .004) return [0, 0, 0]; const m = Math.max(mu, dip + .0005);
  const L = -r * m + Math.sqrt(Math.max(0, r * r * (m * m - 1) + RT * RT)), n = 40; let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * L, h = Math.sqrt(r * r + t * t + 2 * r * t * m) - RG, R = Math.exp(-h / 8), M = Math.exp(-h / 1.2) * 4.44e-3, o = Math.max(0, 1 - Math.abs(h - 25) / 15); a += 5.802e-3 * R + M + .65e-3 * o; b += 13.558e-3 * R + M + 1.881e-3 * o; c += 33.1e-3 * R + M + .085e-3 * o; }
  const d = L / n, f = Math.min(1, Math.max(0, (mu - dip + .006) / .01)); return [Math.exp(-a * d) * f, Math.exp(-b * d) * f, Math.exp(-c * d) * f];
}
export function sunPosition(date, lat, lon) {   // date: JS Date (UTC inside). returns direction, x east, y up, z south
  const rad = Math.PI / 180, d = date.getTime() / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * rad, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, e = (23.439 - 3.6e-7 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)); return altaz(ra, dec, d, lat, lon);
}
function altaz(ra, dec, d, lat, lon) {
  const rad = Math.PI / 180, gmst = (280.46061837 + 360.98564736629 * d) * rad, H = gmst + lon * rad - ra, p = lat * rad;
  const sa = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H); const x = -Math.cos(dec) * Math.sin(H), n = Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(H);
  return new THREE.Vector3(x, sa, -n).normalize();
}
export function moonPosition(date, lat, lon) {
  const rad = Math.PI / 180, d = date.getTime() / 864e5 - 10957.5; const L = (218.316 + 13.176396 * d) * rad, M = (134.963 + 13.064993 * d) * rad, F = (93.272 + 13.22935 * d) * rad;
  const l = L + 6.289 * rad * Math.sin(M), b = 5.128 * rad * Math.sin(F), e = 23.439 * rad; const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  return altaz(ra, dec, d, lat, lon);
}
function noise3D() {   // tileable cloud noise, 48^3: R shape, G erosion
  const N = 48, a = new Uint8Array(N * N * N * 2); let s = 99; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const worley = (g) => { const p = new Float32Array(g * g * g * 3); for (let i = 0; i < p.length; i++) p[i] = rnd(); return (x, y, z) => { x *= g; y *= g; z *= g; const i = x | 0, j = y | 0, k = z | 0; let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const I = (i + e + g) % g, J = (j + b + g) % g, K = (k + c + g) % g, o = (K * g * g + J * g + I) * 3, dx = i + e + p[o] - x, dy = j + b + p[o + 1] - y, dz = k + c + p[o + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const w = [4, 8, 14].map(worley), v = [8, 16].map(worley);
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 2) { const X = (x + .5) / N, Y = (y + .5) / N, Z = (z + .5) / N; a[o] = 255 * Math.min(1, (w[0](X, Y, Z) * .6 + w[1](X, Y, Z) * .28 + w[2](X, Y, Z) * .12) * 1.25); a[o + 1] = 255 * (v[0](X, Y, Z) * .6 + v[1](X, Y, Z) * .4); }
  const t = new THREE.Data3DTexture(a, N, N, N); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.trans = rt(256, 64); this.ms = rt(32, 32); this.view = rt(256, 160, { wrapS: THREE.RepeatWrapping }); this.sh = rt(9, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    blit(renderer, quadMat(MEDIUM + `in vec2 vUv;out vec4 o;void main(){float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG);float a=RT-r,b=rho+H,d=a+vUv.x*(b-a);float mu=d==0.?1.:(H*H-rho*rho-d*d)/(2.*r*d);mu=clamp(mu,-1.,1.);vec3 O=vec3(0,r,0),D=vec3(sqrt(1.-mu*mu),mu,0);vec3 tau=vec3(0);const int N=48;for(int i=0;i<N;i++){float t=(float(i)+.5)/float(N)*d;vec3 sR,e;float sM;med(length(O+D*t)-RG,sR,sM,e);tau+=e*d/float(N);}o=vec4(exp(-tau),1.);}`), this.trans);
    blit(renderer, quadMat(MEDIUM + `in vec2 vUv;out vec4 o;uniform sampler2D tT;void main(){float mus=vUv.x*2.-1.,r=RG+.01+vUv.y*(RT-RG-.02);vec3 O=vec3(0,r,0),S=vec3(sqrt(1.-mus*mus),mus,0);vec3 L=vec3(0),F=vec3(0);const int A=8;for(int i=0;i<A;i++)for(int j=0;j<A;j++){float th=PI*2.*(float(i)+.5)/float(A),c=1.-2.*(float(j)+.5)/float(A),s=sqrt(1.-c*c);vec3 D=vec3(cos(th)*s,c,sin(th)*s);float tg=hitS(O,D,RG),tt=hitS(O,D,RT);float T=tg>0.?tg:tt;vec3 thr=vec3(1);const int N=20;float dt=T/float(N);for(int k=0;k<N;k++){vec3 P=O+D*(float(k)+.5)*dt;float h=length(P);vec3 sR,e;float sM;med(h-RG,sR,sM,e);vec3 st=exp(-e*dt);vec3 sc=sR+sM;vec3 up=P/h;float m=dot(up,S);vec3 tS=hitS(P,S,RG)>0.?vec3(0):texture(tT,transUV(h,m)).rgb;L+=thr*(sc*tS/(4.*PI)-sc*tS/(4.*PI)*st)/max(e,vec3(1e-7));F+=thr*(sc-sc*st)/max(e,vec3(1e-7));thr*=st;}if(tg>0.){vec3 P=O+D*tg,up=normalize(P);float m=dot(up,S);L+=thr*max(m,0.)*texture(tT,transUV(RG+.01,m)).rgb*.45/PI;}}L/=float(A*A);F/=float(A*A);o=vec4(L/(1.-F),1.);}`, { tT: { value: this.trans.texture } }), this.ms);
    this.viewMat = quadMat(MEDIUM + `in vec2 vUv;out vec4 o;uniform sampler2D tT,tMS;uniform float uAlt;uniform vec3 uS,uSE,uM,uME;
     vec3 march(vec3 D){float r=RG+uAlt;vec3 O=vec3(0,r,0);float tg=hitS(O,D,RG),T=tg>0.?tg:hitS(O,D,RT);vec3 L=vec3(0),thr=vec3(1);const int N=32;float cs=dot(D,uS),cm=dot(D,uM);float pr=3./(16.*PI),g=.78;
      vec2 ph=vec2(pr*(1.+cs*cs),pr*(1.+cm*cm));float k0=3./(8.*PI)*(1.-g*g)/(2.+g*g);vec2 pm=k0*vec2((1.+cs*cs)/pow(1.+g*g-2.*g*cs,1.5),(1.+cm*cm)/pow(1.+g*g-2.*g*cm,1.5));float tp=0.;
      for(int i=0;i<N;i++){float t1=pow((float(i)+1.)/float(N),1.8)*T;float dt=t1-tp;vec3 P=O+D*(tp+dt*.4);tp=t1;float h=length(P);vec3 up=P/h;vec3 sR,e;float sM;med(h-RG,sR,sM,e);vec3 st=exp(-e*dt);float a=dot(up,uS),b=dot(up,uM);
       vec3 tS=texture(tT,transUV(h,a)).rgb*smoothstep(-.004,.004,a+sqrt(max(0.,1.-RG*RG/(h*h))));vec3 tM=b>-.05?texture(tT,transUV(h,b)).rgb:vec3(0);
       vec3 m1=texture(tMS,vec2(a*.5+.5,(h-RG)/(RT-RG))).rgb,m2=texture(tMS,vec2(b*.5+.5,(h-RG)/(RT-RG))).rgb;
       vec3 S=uSE*(tS*(sR*ph.x+sM*pm.x)+m1*(sR+sM))+uME*(tM*(sR*ph.y+sM*pm.y)+m2*(sR+sM));L+=thr*(S-S*st)/max(e,vec3(1e-7));thr*=st;}
      if(tg>0.){float a=uS.y;L+=thr*max(a,0.)*texture(tT,transUV(RG+.01,a)).rgb*uSE*.5/PI;}return L;}
     void main(){float az=vUv.x*2.*PI;float s=vUv.y*2.-1.;float el=sign(s)*s*s*PI*.5;vec3 D=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));o=vec4(march(D)+vec3(.00035,.0005,.0009),1.);}`,
      { tT: { value: this.trans.texture }, tMS: { value: this.ms.texture }, uAlt: { value: 3.5 }, uS: U.uSunDir, uSE: U.uSunE, uM: U.uMoonDir, uME: U.uMoonE });
    this.shMat = quadMat(`#define PI 3.14159265
     in vec2 vUv;out vec4 o;uniform sampler2D tS;uniform float uFlat;uniform vec3 uGrey;void main(){int b=int(gl_FragCoord.x);vec3 s=vec3(0);const int A=24,B=10;for(int i=0;i<A;i++)for(int j=0;j<B;j++){float az=(float(i)+.5)/float(A)*2.*PI,y=(float(j)+.5)/float(B),c=sqrt(1.-y*y);vec3 d=vec3(sin(az)*c,y,-cos(az)*c);float el=asin(y);vec3 L=texture(tS,vec2(az/(2.*PI),.5+.5*sqrt(el/(PI*.5)))).rgb;L=mix(L,uGrey,uFlat);
      float f=b==0?.282095:b==1?.488603*d.y:b==2?.488603*d.z:b==3?.488603*d.x:b==4?1.092548*d.x*d.y:b==5?1.092548*d.y*d.z:b==6?.315392*(3.*d.z*d.z-1.):b==7?1.092548*d.x*d.z:.546274*(d.x*d.x-d.y*d.y);s+=L*f;}o=vec4(s*2.*PI/float(A*B),1.);}`, { tS: { value: this.view.texture }, uFlat: U.uFlat, uGrey: { value: new THREE.Vector3() } });
    U.tTrans.value = this.trans.texture; U.tSky.value = this.view.texture; this.buf = new Float32Array(36);
    // clouds, ray-marched into a slowly refreshed panorama
    const CW = 1536, CH = 384; this.cw = CW; this.ch = CH; this.cl = [rt(CW, CH, { wrapS: THREE.RepeatWrapping }), rt(CW, CH, { wrapS: THREE.RepeatWrapping })]; this.ci = 0; this.slice = 0; this.noise = noise3D();
    this.cloudMat = quadMat(NOISE + `#define PI 3.14159265
     precision highp sampler3D;in vec2 vUv;out vec4 o;uniform sampler3D tN;uniform vec3 uL;uniform float uCov,uT,uType,uCir;const float B=2.4,TP=4.3;
     float dens(vec3 p,float lod){float h=(p.y-B)/(TP-B);if(h<0.||h>1.)return 0.;vec3 q=vec3(p.x+uT*.012,p.y,p.z+uT*.004);float cov=fbm2(q.xz*.055+3.)*1.05-.02;cov=smoothstep(.72-uCov*.62,1.02-uCov*.42,cov);
      float s=texture(tN,q*vec3(.085,.16,.085)).r;float prof=smoothstep(0.,.12,h)*(1.-smoothstep(.35+.5*cov,1.,h));float d=s*prof-(1.-cov);if(d<=0.)return 0.;if(lod<.5){float e=texture(tN,q*.42).g;d-=e*.22*(1.-d);}return max(d,0.)*2.4;}
     void main(){float az=vUv.x*2.*PI,el=vUv.y*vUv.y*PI*.5+.004;vec3 D=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));float R=6360.;float b=R*D.y;float t0=-b+sqrt(b*b+2.*R*B+B*B),t1=-b+sqrt(b*b+2.*R*TP+TP*TP);float len=min(t1-t0,26.);
      float T=1.,sL=0.,aL=0.;const int N=36;float dt=len/float(N);float j=h12(gl_FragCoord.xy);float mu=dot(D,uL);
      if(uCov>.01&&t0<130.)for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=D*t;p.y=length(vec3(D.x*t,R+D.y*t,D.z*t))-R;float d=dens(p,0.);if(d>.002){float od=0.;for(int k=1;k<=5;k++){float s=float(k*k)*.055;od+=dens(p+uL*s,1.)*float(2*k-1)*.055;}
       float a=exp(-od*9.)*.75+exp(-od*2.2)*.25;float pw=1.-exp(-d*7.);float s=exp(-d*dt*7.);float h=(p.y-B)/(TP-B);sL+=T*(1.-s)*a*mix(1.,pw,.5);aL+=T*(1.-s)*(.45+.55*h);T*=s;if(T<.01)break;}}
      float fade=smoothstep(130.,60.,t0);
      // high thin cirrus
      float tc=(9.-0.)/max(D.y,.03);vec2 c=D.xz*min(tc,120.);float w=fbm2(c*.05+2.);vec2 cq=vec2(c.x*.055+w*1.6+uT*.004,c.y*.32+w*2.2);float ci=smoothstep(.5,.95,fbm2(cq)*.75+fbm2(c*.03+7.)*.55)*uCir*smoothstep(.02,.18,D.y);
      o=vec4(sL*fade,aL*fade,1.-(1.-T)*fade,ci);}`, { tN: { value: this.noise }, uL: U.uLDir, uCov: { value: .3 }, uT: { value: 0 }, uType: { value: 0 }, uCir: { value: .5 } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat({ side: THREE.BackSide, depthWrite: false, uniforms: { uStar: { value: 1 }, uPhase: { value: .9 }, uCir: this.cloudMat.uniforms.uCir }, vs: `out vec3 vD;uniform vec3 uCam;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fs: NOISE + ATMO + `in vec3 vD;out vec4 o;uniform sampler2D tCloud,tCloudB;uniform float uCloudMix,uCir;
     float stars(vec3 d){vec3 a=abs(d);vec2 q=a.x>a.y&&a.x>a.z?d.yz/a.x:a.y>a.z?d.xz/a.y:d.xy/a.z;float s=0.;for(int k=0;k<2;k++){float n=k==0?90.:210.;vec2 p=q*n,i=floor(p),f=fract(p);vec3 h=h32(i+float(k)*31.+floor(d.xy*0.)+(a.x>a.y&&a.x>a.z?3.:a.y>a.z?17.:41.));float b=pow(h.z,k==0?18.:9.)*(k==0?1.6:.35);float r=length(f-.2-.6*h.xy);s+=b*exp(-r*r*(k==0?90.:60.));}return s;}
     void main(){vec3 d=normalize(vD);vec3 c=skyLum(vec3(d.x,max(d.y,-.02),d.z));
      vec3 st=vec3(0);if(uNight>.01&&d.y>0.){float mw=exp(-pow(dot(d,normalize(vec3(.55,.42,.72)))*2.6,2.))*(.35+.65*fbm2(d.xz*5.+d.y*3.));st=(vec3(.85,.9,1.)*stars(d)*.05+vec3(.8,.85,1.)*mw*.0016)*uNight*smoothstep(0.,.12,d.y);}
      float ms=dot(d,uSunDir);vec3 tr=transTo(uCam.y,d);c+=tr*uSunE*(smoothstep(.99997,.999985,ms)*140.+pow(max(ms,0.),1800.)*.55+pow(max(ms,0.),260.)*.06);
      float mm=dot(d,uMoonDir);if(mm>.9995&&uMoonDir.y>-.05){vec3 mx=normalize(cross(uMoonDir,vec3(0,1,0))),my=cross(mx,uMoonDir);vec2 q=vec2(dot(d,mx),dot(d,my))/.0062;float r=dot(q,q);if(r<1.2){vec3 n=vec3(q,sqrt(max(0.,1.-r)));float ph=smoothstep(-.1,.35,dot(n,normalize(vec3(-.35,.2,.9))));float al=.55+.45*smoothstep(.3,.62,fbm2(q*2.2+4.));st*=smoothstep(.95,1.1,r);c+=tr*vec3(1.,.97,.9)*al*ph*smoothstep(1.02,.96,r)*(.16+1.2*(1.-uNight)*.25);}}
      c+=tr*pow(max(mm,0.),900.)*vec3(.7,.8,1.)*.006*uNight;
      c+=st*tr;
      if(d.y>-.01){float az=atan(d.x,-d.z)/(2.*PI),v=sqrt(max(0.,asin(clamp(d.y,0.,1.))-.004)/(PI*.5));vec4 k=mix(texture(tCloudB,vec2(az,v)),texture(tCloud,vec2(az,v)),uCloudMix);float mu=dot(d,uLDir);
       float hg=.55+.9*pow(max(mu,0.),5.)+2.2*pow(max(mu,0.),60.);vec3 L=mainLight(6800.);vec3 am=skyIrr(vec3(0,1,0))*.23+uGround*.05;
       vec3 cc=L*k.x*.21*hg+am*k.y*1.1;float D=clamp(1.-exp(-.022*2.6/max(d.y,.012)*1.),0.,1.);vec3 hz=skyLum(normalize(vec3(d.x,max(d.y,.02),d.z)));cc=mix(cc,hz*(1.-k.z),D);
       float ci=k.w*.42;vec3 cic=L*(.10+.35*pow(max(mu,0.),8.)+.5*pow(max(mu,0.),70.))+am*.35;c=mix(c,cic,ci);c=c*k.z+cc;}
      if(uFlat>0.)c=mix(c,fogLight(d)*(1.-.12*max(d.y,0.)),uFlat);
      if(uFogD>1e-7)c=mix(c,fogLight(d),1.-exp(-uFogD*6000./max(d.y*4.,.25)));
      o=vec4(c,1.);}` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 50; scene.add(this.dome); this.key = '';
  }
  // sun/moon directions are already in U. Recompute what depends on them.
  update(alt, force) {
    if (this.asking && !force) return false; const s = U.uSunDir.value, k = [s.x, s.y, s.z, U.uMoonDir.value.y, U.uFlat.value, U.uFogD.value * 100].map(v => v.toFixed(3)).join() + (alt / 60 | 0);
    if (k === this.key && !force) return false; this.key = k; const r = this.r;
    this.viewMat.uniforms.uAlt.value = Math.max(.1, alt / 1000); blit(r, this.viewMat, this.view);
    const T = transCPU(alt, U.uLDir.value.y), E = U.uLE.value; const g = (T[0] * E.x + T[1] * E.y + T[2] * E.z) / 3 * .05 + .0004; this.shMat.uniforms.uGrey.value.set(g * .93 + .02 * T[0] * E.x * .1, g * .98, g * 1.08);
    blit(r, this.shMat, this.sh); const ask = this.ask = (this.ask || 0) + 1, sun = { T, E: E.clone(), y: U.uLDir.value.y };
    if (force || !this.lum) { this.asking = false; r.readRenderTargetPixels(this.sh, 0, 0, 9, 1, this.buf); this.lit(sun); } else { this.asking = true; r.readRenderTargetPixelsAsync(this.sh, 0, 0, 9, 1, this.buf2 ||= this.buf.slice()).then(() => { if (ask !== this.ask) return; this.asking = false; this.buf.set(this.buf2); this.lit(sun); }, () => { if (ask === this.ask) this.asking = false; }); } return true;
  }
  lit({ T, E, y }) {
    const c = [.886227, 1.023328, 1.023328, 1.023328, .858086, .858086, .247708, .858086, .429043], sh = U.uSH.value; for (let i = 0; i < 9; i++) sh[i].set(this.buf[i * 4], this.buf[i * 4 + 1], this.buf[i * 4 + 2]).multiplyScalar(c[i]);
    // light bounced up from the snow
    const up = sh[0].clone().add(sh[1]); up.x -= sh[8].x; up.y -= sh[8].y; up.z -= sh[8].z; up.x -= sh[6].x; up.y -= sh[6].y; up.z -= sh[6].z; this.skyUp = up; const nl = Math.max(.12, y) * U.uSunVis.value * .7; this.direct = T.map((t, i) => t * [E.x, E.y, E.z][i]);
    U.uGround.value.set((this.direct[0] * nl + up.x) * .72, (this.direct[1] * nl + up.y) * .75, (this.direct[2] * nl + up.z) * .8);
    this.lum = (.3 * (this.direct[0] * Math.max(.18, y + .25) * U.uSunVis.value + up.x) + .6 * (this.direct[1] * Math.max(.18, y + .25) * U.uSunVis.value + up.y) + .1 * (this.direct[2] * .3 + up.z));
  }
  clouds(cov, cir, t, slices = 24, all = false) {
    const m = this.cloudMat, r = this.r; m.uniforms.uCov.value = cov; m.uniforms.uCir.value = cir; m.uniforms.uT.value = t;
    const tgt = this.cl[this.ci]; const n = all ? slices : 1; tgt.scissorTest = true;
    for (let i = 0; i < n; i++) { const w = this.cw / slices; tgt.scissor.set(Math.floor(this.slice * w), 0, Math.ceil(w), this.ch); tgt.viewport.set(0, 0, this.cw, this.ch); blit(r, m, tgt); if (++this.slice >= slices) { this.slice = 0; U.tCloudB.value = this.cl[1 - this.ci].texture; U.tCloud.value = tgt.texture; this.mix = all ? 1 : 0; this.ci = 1 - this.ci; break; } }
    this.mix = Math.min(1, (this.mix ?? 1) + 1 / slices); U.uCloudMix.value = this.mix;
  }
}
export { SOLAR };
