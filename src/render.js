// Shadows near the viewer, the main picture, and the final film-like finish.
import * as THREE from 'three';
import { U, blit, quadMat } from './shaders.js';
import { view } from './view.js';
export class Shadows {
  constructor(renderer, scene, size) {
    this.r = renderer; this.scene = scene; this.size = size; this.cams = []; this.rts = []; this.frame = 0;
    for (let i = 0; i < 3; i++) { const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const rt = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rts.push(rt); { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2); c.layer = i; this.cams.push(c); } U['tCS' + i].value = d; renderer.setRenderTarget(rt); renderer.clear(); } renderer.setRenderTarget(null); // so they exist even if the first picture is drawn in the dark
    this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.ranges = [16, 85, 420]; U.uCSR.value.set(...this.ranges);
  }
  update(cam, focus, hooks, all) {
    const L = U.uLDir.value; U.uCSOn.value = L.y > -.03 ? 1 : 0; if (!U.uCSOn.value) return; this.frame++;
    const f = new THREE.Vector3(); cam.getWorldDirection(f);
    for (let i = 0; i < 3; i++) {
      if (!all && (i === 2 && this.frame % 3 || i === 1 && (this.thrift ? this.frame % 3 !== 1 : this.frame % 3 === 0))) continue; const R = this.ranges[i], c = this.cams[i], S = R * (i ? .82 : 1); const ctr = i === 0 && focus ? focus.clone() : cam.position.clone().addScaledVector(f, R * .55); if (i === 0 && focus) U.uCSR.value.x = Math.max(R, cam.position.distanceTo(focus) + 9);
      const dir = L.clone(); if (dir.y < .035) dir.y = .035; dir.normalize(); const up = Math.abs(dir.y) > .98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const back = [160, 420, 900][i];
      c.left = c.bottom = -S; c.right = c.top = S; c.near = 0; c.far = back + S * 2.4 + 60; c.position.copy(ctr).addScaledVector(dir, back); c.up.copy(up); c.lookAt(ctr); c.updateMatrixWorld(); c.updateProjectionMatrix();
      // lock to texels so edges don't shimmer
      const t = new THREE.Vector3(ctr.x, ctr.y, ctr.z).set(0, 0, 0).applyMatrix4(c.matrixWorldInverse), tx = 2 * S / this.size; c.left += -((t.x % tx)) * -1; const ox = t.x % tx, oy = t.y % tx; c.left = -S + ox; c.right = S + ox; c.bottom = -S + oy; c.top = S + oy; c.updateProjectionMatrix();
      view.layer(i, ctr, dir, S * 1.42); const pm = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uCSM.value[i].copy(this.bias).multiply(pm); hooks(i, c, pm); this.r.setRenderTarget(this.rts[i]); this.r.clear(); this.r.render(this.scene, c);
    }
  }
}
export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.u = { t: { value: null }, tD: { value: null }, tB: { value: null }, uExp: { value: 1 }, uRes: { value: new THREE.Vector2() }, uTime: U.uTime, uVig: { value: .22 }, uSat: { value: 1.22 }, uBloom: { value: .055 }, uFade: { value: 0 }, uDof: { value: new THREE.Vector4(0, 50, 0, 0) }, uNF: { value: new THREE.Vector2(.3, 80000) }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLens: { value: new THREE.Vector4(0, 0, 0, 0) }, uCon: { value: 1.3 }, /* fog and snow on your goggles, how far a wipe has got, and a number that shuffles the clumps */ uGog: { value: new THREE.Vector4() }, uGlv: { value: new THREE.Color('#333') } };
    this.down = quadMat(`in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 p;uniform float first;void main(){vec3 s=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=texture(t,vUv+vec2(x,y)*p).rgb;c=min(c,vec3(400.));float k=(x==0?2.:1.)*(y==0?2.:1.);if(first>.5)k/=1.+max(c.r,max(c.g,c.b))*.6;s+=c*k;w+=k;}o=vec4(s/w,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = quadMat(`in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 p;void main(){vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(t,vUv+vec2(x,y)*p).rgb*(x==0?2.:1.)*(y==0?2.:1.);o=vec4(s/16.*.62,1.);}`, { t: { value: null }, p: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.dof = quadMat(`in vec2 vUv;out vec4 o;uniform sampler2D t;uniform highp sampler2D tD;uniform vec4 uDof;uniform vec2 uNF,uRes;
     float lin(vec2 u){float z=texture(tD,u).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}float coc(float d){return clamp(abs(1.-uDof.y/d)*uDof.x,0.,26.);}
     void main(){float d0=lin(vUv),c0=coc(d0);vec3 s=texture(t,vUv).rgb;float w=1.;for(int i=1;i<56;i++){float a=float(i)*2.39996,r=sqrt(float(i)/56.)*26.;vec2 u=vUv+vec2(cos(a),sin(a))*r/uRes;float d=lin(u),c=coc(d);if(d>d0)c=min(c,c0*2.);float k=smoothstep(r-1.5,r+1.5,c);vec3 q=min(texture(t,u).rgb,vec3(40.));s+=mix(s/w,q,k);w+=1.;}o=vec4(s/w,1.);}`, { t: { value: null }, tD: this.u.tD, uDof: this.u.uDof, uNF: this.u.uNF, uRes: this.u.uRes });
    this.fin = quadMat(`in vec2 vUv;out vec4 o;uniform sampler2D t,tB;uniform float uExp,uTime,uVig,uSat,uBloom,uFade,uCon;uniform vec2 uRes;uniform vec3 uTint,uGlv;uniform vec4 uLens,uGog;
     vec3 agxC(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
     vec3 agx(vec3 c){const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
      c=M*max(c,vec3(1e-9));c=clamp((log2(c)+12.47393)/(4.026069+12.47393),0.,1.);c=agxC(c);float l=dot(c,vec3(.2126,.7152,.0722));c=pow(c,vec3(uCon));c=l*0.+c;float l2=dot(c,vec3(.2126,.7152,.0722));c=l2+uSat*1.16*(c-l2);c=I*c;return clamp(c,0.,1.);}
     float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453);}
     float hq(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
     float nq(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hq(i),hq(i+vec2(1,0)),f.x),mix(hq(i+vec2(0,1)),hq(i+vec2(1,1)),f.x),f.y);}
     // wet clumps stuck to the lens. x how much is there, y how lit
     vec2 clump(vec2 p,float amt,float seed){p+=(vec2(nq(p*1.3+seed),nq(p*1.3+seed+13.))-.5)*.42+(vec2(nq(p*4.7+3.),nq(p*4.7+17.))-.5)*.17;vec2 i=floor(p),o=vec2(0.);float gr=(nq(p*11.)-.5)*.30+(nq(p*27.)-.5)*.16;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=i+vec2(x,y);float a=hq(k+seed),z=hq(k*1.7+seed+9.);if(a>amt)continue;vec2 d=p-k-vec2(.5)-(vec2(hq(k+31.),hq(k+57.))-.5)*.62;float an=hq(k+71.)*3.14,r=(.15+.40*z*z)*(.4+.6*smoothstep(0.,.35,amt-a));d=mat2(cos(an),sin(an),-sin(an),cos(an))*d;d.y*=1.+hq(k+83.)*.9;float m=smoothstep(r,r*.6,length(d)+gr*r*1.5);if(m>o.x)o=vec2(m,.55+.45*clamp(.62+d.y/r*.4+gr*1.4,0.,1.));}return o;}
     void main(){vec3 c=texture(t,vUv).rgb;vec3 b=texture(tB,vUv).rgb;vec2 gs=vec2(0.,1.);float gl=0.;
      if(uGog.x+uGog.y+uGog.z>.004){vec2 g=vec2((vUv.x-.5)*uRes.x/uRes.y,vUv.y-.5);float n=nq(g*3.1+uGog.w)*.62+nq(g*8.7+uGog.w)*.38,wx=mix(-.32,1.32,uGog.z),dirt=1.;
       if(uGog.z>0.){float e=vUv.x+(vUv.y-.5)*.2+(n-.5)*.10;dirt=mix(.10+.26*nq(vec2(g.x*2.2,(vUv.y+vUv.x*.12)*46.)),1.,smoothstep(wx-.05,wx+.03,e));
        /* the back of a glove, much too close to see properly */ vec2 h=vec2((vUv.x-wx-.12)*uRes.x/uRes.y+(vUv.y-.5)*.34,vUv.y-.36);vec2 bx=abs(h)-vec2(.13,.30);float hd=length(max(bx,0.))+min(max(bx.x,bx.y),0.)-.25+(nq(vec2(h.y*5.5,3.))-.5)*.09;gl=smoothstep(.10,-.13,hd);}
       float r=length(g*vec2(.62,1.05));float f=clamp(uGog.x*1.3*smoothstep(-.12,.80,r*1.15+(n-.5)*.6+uGog.x*.62-.16),0.,.95)*dirt;c=mix(c,b*1.02,f);
       float am=uGog.y*(.30+.55*smoothstep(.10,.62,r));gs=clump(g*5.2,am*.86,uGog.w);vec2 g2=clump(g*12.+4.,am*.55,uGog.w+7.);if(g2.x>gs.x)gs=g2;gs.x*=dirt;}
      c=mix(c,b,uBloom);vec2 q=vUv-.5;c*=1.-dot(q,q)*uVig*2.;c*=uExp*uTint;c=agx(c);
      // AgX returns display-encoded values
      if(gs.x>.004||gl>.004){float l=clamp(dot(agx(b*uExp*uTint),vec3(.3,.5,.2))*1.25+.10,.12,1.);c=mix(c,mix(vec3(.50,.60,.76),vec3(.97,.985,1.),gs.y)*l,gs.x*.93);c=mix(c,mix(vec3(.05,.055,.065),uGlv*.42,smoothstep(.34,-.02,vUv.y+vUv.x*.1-.05))*l*(.75+.5*nq(vUv*7.)),gl*.98);}
      c=mix(c,vec3(.93,.95,.97)*1.,uFade);c+=(hs(gl_FragCoord.xy)-.5)/255.*1.5;o=vec4(c,1.);}`, this.u);
  }
  resize(w, h, s) {
    for (const t of this.all || []) t.dispose(); const o = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const d = new THREE.DepthTexture(w, h, THREE.FloatType); this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, samples: s, depthTexture: d, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.u.tD.value = d; this.u.uRes.value.set(w, h); this.dofRT = null; this.w = w; this.h = h;
    this.ch = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.ch.push(o(a, b)); } this.all = [this.main, ...this.ch];
  }
  finish(target) {
    const r = this.r; let src = this.main.texture; const ac = r.autoClear; r.autoClear = false;
    if (this.u.uDof.value.x > .01) { if (!this.dofRT) { this.dofRT = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: false }); this.all.push(this.dofRT); } this.dof.uniforms.t.value = src; blit(r, this.dof, this.dofRT); src = this.dofRT.texture; }
    let p = src, w = this.w, h = this.h; this.ch.forEach((t, i) => { this.down.uniforms.t.value = p; this.down.uniforms.p.value.set(1 / w, 1 / h); this.down.uniforms.first.value = i ? 0 : 1; blit(r, this.down, t); p = t.texture; w = t.width; h = t.height; });
    for (let i = this.ch.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.ch[i].texture; this.up.uniforms.p.value.set(1 / this.ch[i].width, 1 / this.ch[i].height); blit(r, this.up, this.ch[i - 1]); }
    this.u.t.value = src; this.u.tB.value = this.ch[0].texture; blit(r, this.fin, target || null); r.autoClear = ac;
  }
}
