// Shader code shared by everything on the mountain, so snow, trees, people and lifts all sit in the same light.
import * as THREE from 'three';
export const U = {   // one set of uniforms, shared by reference
  uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uAGL: { value: 2 },
  uLDir: { value: new THREE.Vector3(0, 1, 0) }, uLE: { value: new THREE.Vector3(10, 10, 10) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunVis: { value: 1 },
  uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uMoonE: { value: new THREE.Vector3() }, uSunE: { value: new THREE.Vector3(10, 10, 10) },
  uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uGround: { value: new THREE.Vector3() },
  tTrans: { value: null }, tSky: { value: null }, tCloud: { value: null }, tCloudB: { value: null }, uCloudMix: { value: 1 },
  uBetaR: { value: new THREE.Vector3(3.6e-6, 8.4e-6, 20.6e-6) }, uHaze: { value: 9e-6 }, uHazeH: { value: 420 },
  uFogD: { value: 0 }, uSea: { value: 0 }, uSeaH: { value: 3080 }, uCover: { value: .25 }, uFlat: { value: 0 },
  tTSN: { value: null }, tTSM: { value: null }, tTSF: { value: null },
  tHN: { value: null }, tHM: { value: null }, tHF: { value: null }, uNB: { value: new THREE.Vector4() }, uMB: { value: new THREE.Vector4() }, uFB: { value: new THREE.Vector4() },
  tDet: { value: null }, tM1: { value: null }, tM2: { value: null }, tMM: { value: null }, tMF: { value: null },
  tCS0: { value: null }, tCS1: { value: null }, tCS2: { value: null }, uCSM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] }, uCSR: { value: new THREE.Vector3(20, 100, 400) }, uCSOn: { value: 1 },
  uLmp: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -1e4, 0, 1)) }, uLmpC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uHead: { value: new THREE.Vector4() }, uHeadD: { value: new THREE.Vector3(0, 0, -1) },
  uWind: { value: new THREE.Vector3(1, 0, 0.2) }, uGust: { value: .4 }, uTreeSnow: { value: .55 }, uFresh: { value: .5 }, uNight: { value: 0 },
};
export const HEIGHT = /* glsl */`
uniform highp sampler2D tHN,tHM,tHF; uniform vec4 uNB,uMB,uFB;
float hbi(highp sampler2D t, vec4 b, vec2 p){ ivec2 s=textureSize(t,0); vec2 u=clamp((p-b.xy)/b.z-.5,vec2(0.),vec2(s)-1.001); ivec2 i=ivec2(u); vec2 f=u-vec2(i);
 return mix(mix(texelFetch(t,i,0).r,texelFetch(t,i+ivec2(1,0),0).r,f.x),mix(texelFetch(t,i+ivec2(0,1),0).r,texelFetch(t,i+ivec2(1,1),0).r,f.x),f.y); }
float hsp(highp sampler2D t, vec4 b, vec2 p){ ivec2 s=textureSize(t,0); vec2 u=clamp((p-b.xy)/b.z-.5,vec2(1.),vec2(s)-3.001); ivec2 i=ivec2(u); vec2 f=u-vec2(i);
 vec2 g=1.-f; vec2 a=g*g*g/6.,d=f*f*f/6.,c1=(4.-6.*f*f+3.*f*f*f)/6.,c2=1.-a-d-c1; float h=0.;
 for(int j=0;j<4;j++){ float wy=j==0?a.y:j==1?c1.y:j==2?c2.y:d.y; ivec2 q=i+ivec2(-1,j-1); h+=wy*(a.x*texelFetch(t,q,0).r+c1.x*texelFetch(t,q+ivec2(1,0),0).r+c2.x*texelFetch(t,q+ivec2(2,0),0).r+d.x*texelFetch(t,q+ivec2(3,0),0).r); } return h; }
float edgeD(highp sampler2D t, vec4 b, vec2 p){ vec2 e=b.xy+vec2(textureSize(t,0))*b.z; vec2 a=min(p-b.xy,e-p); return min(a.x,a.y); }
float groundH(vec2 p, float fine){ float n=smoothstep(0.,160.,edgeD(tHN,uNB,p)); float hn=0.; if(n>0.) { hn=hbi(tHN,uNB,p); if(fine>0.) hn=mix(hn,hsp(tHN,uNB,p),fine); } if(n>=1.) return hn;
 float m=smoothstep(0.,900.,edgeD(tHM,uMB,p)); float h=m>0.?hbi(tHM,uMB,p):0.; if(m<1.) h=mix(hbi(tHF,uFB,p),h,m); return mix(h,hn,n); }
`;
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h32(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;
export const ATMO = /* glsl */`
#define PI 3.14159265
uniform vec3 uCam; uniform float uTime; uniform vec3 uLDir,uLE,uSunDir,uSunE,uMoonDir,uMoonE,uGround; uniform float uSunVis; uniform vec3 uSH[9];
uniform sampler2D tTrans,tSky; uniform vec3 uBetaR; uniform float uHaze,uHazeH,uFogD,uSea,uSeaH,uCover,uFlat,uNight;
const float RG=6360.,RT=6460.;
vec2 transUV(float r,float mu){float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG));float d=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT)));float a=RT-r,b=rho+H;return vec2((d-a)/(b-a),rho/H);}
vec3 transTo(float alt,vec3 dir){float r=RG+max(alt,1.)*.001;float mu=dir.y;float dip=-sqrt(max(0.,1.-(RG/r)*(RG/r)));return texture(tTrans,transUV(r,max(mu,dip+.0005))).rgb*smoothstep(dip-.006,dip+.004,mu);}
vec3 mainLight(float alt){return transTo(alt,uLDir)*uLE;}
vec3 skyLum(vec3 d){float az=atan(d.x,-d.z)/(2.*PI);float el=asin(clamp(d.y,-1.,1.));float v=.5+.5*sign(el)*sqrt(abs(el)/(PI*.5));return texture(tSky,vec2(az,clamp(v,.004,.996))).rgb;}
vec3 skyIrr(vec3 n){return max(vec3(0.),uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y));}
// light arriving from every side at a surface: sky above, bright snow below
vec3 ambient(vec3 n,float vis){vec3 s=skyIrr(n)*mix(.35,1.,vis);vec3 g=uGround*(.5-.5*n.y);return s*(.5+.5*n.y*.6+.2)+g*mix(.5,1.,vis);}
// lamps at stations, on groomers and on your helmet
uniform vec4 uLmp[8]; uniform vec3 uLmpC[8]; uniform vec4 uHead; uniform vec3 uHeadD;
vec3 lamps(vec3 P,vec3 n){if(uNight<.02)return vec3(0.);vec3 s=vec3(0.);for(int i=0;i<8;i++){vec3 d=uLmp[i].xyz-P;float q=dot(d,d),r=uLmp[i].w*uLmp[i].w;if(q<r){float a=1.-q/r;s+=uLmpC[i]*a*a*(max(dot(n,d)/sqrt(q+.01),0.)*.85+.15)/(q+6.);}}
 if(uHead.w>.001){vec3 d=uHead.xyz-P;float q=dot(d,d);vec3 l=d/sqrt(q+.001);float c=dot(-l,uHeadD);s+=vec3(1.,.95,.86)*uHead.w*(smoothstep(.72,.97,c)+.35*smoothstep(.3,.9,c))*(max(dot(n,l),0.)*.8+.2)/(q*.35+9.)*exp(-sqrt(q)*.012);}
 return s*uNight;}
float seaN(vec2 p){p*=.00115;vec2 w=vec2(uTime*.004,0.);float a=vn(p+w)*.55+vn(p*2.3-w*1.3+9.)*.27+vn(p*5.1+w*2.+3.)*.13+vn(p*11.3+1.)*.06;return a;}
vec3 fogLight(vec3 v){float c=dot(v,uLDir);float ph=.62+.5*pow(max(c,0.),6.);return (mainLight(uCam.y)*ph*uSunVis*.16+skyIrr(vec3(0,1,0))*.3)*.95;}
vec3 aerial(vec3 c,vec3 P){vec3 d=P-uCam;float L=length(d);vec3 v=d/max(L,1e-4);
 float a0=exp(-(uCam.y-2900.)/uHazeH),a1=exp(-(P.y-2900.)/uHazeH);float dh=P.y-uCam.y;float mh=abs(dh)<2.?a0:uHazeH*(a0-a1)/dh;
 vec3 T=exp(-(uBetaR*L+(uHaze*.12+uHaze*mh)*L));
 vec3 In=skyLum(normalize(vec3(v.x,max(v.y,.025),v.z)));
 c=c*T+In*(1.-T);
 if(uSea>.001){float D=.011*uSea;float amp=150.;float hs=uSeaH;
  float top=max(uCam.y,P.y),bot=min(uCam.y,P.y);
  if(bot<hs+amp*.6){vec2 e=P.xz;float hh=hs;
   if(uCam.y>hs&&P.y<hs+amp){float t=clamp((uCam.y-hs)/max(uCam.y-P.y,1.),0.,1.);e=mix(uCam.xz,P.xz,t);float n=seaN(e);hh=hs+(n-.5)*amp;t=clamp((uCam.y-hh)/max(uCam.y-P.y,1.),0.,1.);e=mix(uCam.xz,P.xz,t);hh=hs+(seaN(e)-.5)*amp;}
   float fr=clamp((hh-bot)/max(top-bot,1.),0.,1.);float tau=D*L*fr;float a=1.-exp(-tau);
   if(a>.002){float s0=seaN(e);vec2 q=vec2(90.,0.);vec2 g=vec2(seaN(e+q.xy)-s0,seaN(e+q.yx)-s0)*amp/90.;vec3 n=normalize(vec3(-g.x*1.5,1.,-g.y*1.5));
    float nl=clamp(dot(n,uLDir)*.75+.25,0.,1.);vec3 lit=(mainLight(hs)*nl*uSunVis*.9+skyIrr(n)*(.75+.5*s0))*.29;
    vec3 sT=exp(-uBetaR*L*.9);lit=lit*sT+In*(1.-sT);c=mix(c,lit,a);}}}
 if(uFogD>1e-7){float a=1.-exp(-uFogD*L);c=mix(c,fogLight(v),a);}
 return c;}
`;
export const SHADOW = /* glsl */`
uniform sampler2D tTSN,tTSM,tTSF; uniform vec4 uNB2,uMB2,uFB2; uniform highp sampler2DShadow tCS0,tCS1,tCS2; uniform mat4 uCSM[3]; uniform vec3 uCSR; uniform float uCSOn;
float inb(vec2 u){vec2 a=min(u,1.-u);return min(a.x,a.y);}
// long shadows of ridges and forest. x: ground only, y: with the forest's shade
vec2 landShadow(vec2 p){vec2 u=(p-uNB2.xy)/uNB2.zw;float n=smoothstep(.0,.02,inb(u));vec2 s=vec2(1.);if(n<1.){vec2 m=(p-uMB2.xy)/uMB2.zw;float k=smoothstep(0.,.03,inb(m));float a=k>0.?texture(tTSM,m).r:0.;if(k<1.)a=mix(texture(tTSF,(p-uFB2.xy)/uFB2.zw).r,a,k);s=vec2(a);}if(n>0.)s=mix(s,texture(tTSN,u).rg,n);return s;}
float pcf(highp sampler2DShadow t,vec3 q,float r){float s=0.;float a=h12(gl_FragCoord.xy)*6.283;vec2 o=vec2(cos(a),sin(a))*r;s+=texture(t,vec3(q.xy+o,q.z));s+=texture(t,vec3(q.xy-o,q.z));o=vec2(-o.y,o.x)*.6;s+=texture(t,vec3(q.xy+o,q.z));s+=texture(t,vec3(q.xy-o,q.z));return s*.25;}
float csm(vec3 P,vec3 n,out float cover){cover=0.;if(uCSOn<.5)return 1.;float d=distance(P,uCam);
 float w0=1.-smoothstep(.8,1.,d/uCSR.x),w1=1.-smoothstep(.85,1.,d/uCSR.y),w2=1.-smoothstep(.8,1.,d/uCSR.z);float s=1.;
 if(w2>0.){vec3 q=(uCSM[2]*vec4(P+n*.55,1.)).xyz;if(inb(q.xy)>.002){s=mix(1.,pcf(tCS2,q,1./1500.),1.);cover=w2;}}
 if(w1>0.){vec3 q=(uCSM[1]*vec4(P+n*.14,1.)).xyz;if(inb(q.xy)>.002){float a=pcf(tCS1,q,1./1500.);s=mix(s,a,w1);cover=max(cover,w1);}}
 if(w0>0.){vec3 q=(uCSM[0]*vec4(P+n*.03,1.)).xyz;if(inb(q.xy)>.002){float a=pcf(tCS0,q,1./1300.);s=mix(s,a,w0);}}
 return mix(1.,s,cover);}
float cloudShade(vec2 p){if(uCover<.02)return 1.;vec2 q=p*.00022+uTime*vec2(.0021,.0006);float n=vn(q)*.6+vn(q*2.3+4.)*.28+vn(q*5.2+2.)*.12;float a=smoothstep(.72-uCover*.55,.98-uCover*.55,n);return 1.-a*.82*(1.-uFlat);}
float sunlit(vec3 P,vec3 n){vec2 L=landShadow(P.xz);float cv;float c=csm(P,n,cv);return mix(min(L.x,L.y),L.x*c,cv)*cloudShade(P.xz)*uSunVis;}
`;
export const QUAD_VS = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
U.uNB2 = { value: new THREE.Vector4() }; U.uMB2 = { value: new THREE.Vector4() }; U.uFB2 = { value: new THREE.Vector4() };

export function mat(o) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: o.vs, fragmentShader: o.fs, uniforms: Object.assign({}, U, o.uniforms || {}), side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, depthTest: o.depthTest ?? true, defines: o.defines || {} });
  if (o.blending) m.blending = o.blending; if (o.a2c) m.alphaToCoverage = true; return m;
}
const quadGeo = new THREE.PlaneGeometry(2, 2), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadScene = new THREE.Scene(), quadMesh = new THREE.Mesh(quadGeo); quadMesh.frustumCulled = false; quadScene.add(quadMesh);
export function blit(r, material, target) { quadMesh.material = material; r.setRenderTarget(target || null); r.render(quadScene, quadCam); }
export function quadMat(fs, uniforms = {}, extra = {}) { return new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: QUAD_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }, extra)); }

export const LIT = /* glsl */`
vec3 lit(vec3 P,vec3 n,vec3 alb,float ao,float sh,float gloss,float spec){vec3 V=normalize(uCam-P),L=uLDir,E=mainLight(P.y)*sh;float nl=max(dot(n,L),0.),nv=max(dot(n,V),0.);vec3 H=normalize(L+V);float nh=max(dot(n,H),0.),f=.04+.96*pow(1.-max(dot(V,H),0.),5.);float a=gloss*gloss;a*=a;float d=nh*nh*(a-1.)+1.;float s=a/(PI*d*d)*f/(4.*max(nv*.7+.3,.1));
 vec3 am=ambient(n,1.)+lamps(P,n);float fr=pow(1.-nv,5.);vec3 R=reflect(-V,n);float rw=.08+gloss*.9;vec3 env=mix(uGround*.3,skyLum(normalize(vec3(R.x,max(R.y,.04+gloss*.35),R.z))),smoothstep(-rw,rw,R.y));return alb/PI*(E*(nl*.92+.08*smoothstep(-.3,.3,dot(n,L)))+am*ao)+E*nl*s*spec*2.+env*(.04+.96*fr)*spec*ao*(1.-gloss*.7);}
`;
