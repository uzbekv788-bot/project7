import * as THREE from "three";

const QUAD = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const tex = () => ({ value: null });

/** HDR target, wet-road copy, bloom, motion blur, grading and edge smoothing. */
export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.levels = 6;
    this.opts = { bloom: true, blur: true, fxaa: true, ssr: true };
    this.prevVP = new THREE.Matrix4();
    this.invVP = new THREE.Matrix4();
    this.VP = new THREE.Matrix4();

    this.mCopy = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 uNF;
      void main(){ float z = texture(tD, vUv).r*2.-1.; float d = 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));
        gl_FragColor = vec4(min(texture(tC, vUv).rgb, vec3(24.)), d); }`, { tC: tex(), tD: tex(), uNF: { value: new THREE.Vector2(0.1, 3000) } });

    this.mDown = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uFirst;
      vec3 S(vec2 o){ return min(texture(tC, vUv+o*uPx).rgb, vec3(60.)); }
      vec3 K(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))*uFirst); }
      void main(){
        vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2));
        vec3 j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1));
        vec3 o = K((j+k+l+m)*.25)*.5 + K((a+b+d+e)*.25)*.125 + K((b+c+e+f)*.25)*.125 + K((d+e+g+h)*.25)*.125 + K((e+f+h+i)*.25)*.125;
        if (uFirst > .0) { float q = max(o.r,max(o.g,o.b)); o *= smoothstep(.25,1.1,q*1.2)*.9+.1; }
        gl_FragColor = vec4(max(o,0.),1.); }`, { tC: tex(), uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });

    this.mUp = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uMix;
      void main(){ vec3 c = vec3(0);
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) c += texture(tB, vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)))/16.;
        gl_FragColor = vec4(mix(texture(tC, vUv).rgb, c, uMix), 1.); }`, { tC: tex(), tB: tex(), uPx: { value: new THREE.Vector2() }, uMix: { value: 0.72 } });

    this.mFinal = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D tC, tD, tB; uniform mat4 uInv, uPrev; uniform vec2 uRes;
      uniform float uBlur, uBloom, uExp, uTime, uVig, uSat, uFade, uHit, uCon; uniform vec3 uLift, uGain, uFlash;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
      vec3 curve(vec3 x){ // filmic curve with soft shoulders
        x = max(x,0.); vec3 a = x*(x*2.51+.03), b = x*(x*2.43+.59)+.14; return clamp(a/b,0.,1.); }
      void main(){
        vec4 s = texture(tC, vUv); vec3 c = s.rgb;
        vec2 q = vUv-.5;
        if (uBlur > 0. && s.a > .5) {
          float z = texture(tD, vUv).r;
          vec4 w = uInv*vec4(vUv*2.-1., z*2.-1., 1.); w /= w.w;
          vec4 p = uPrev*w; vec2 v = (vUv-(p.xy/p.w*.5+.5))*uBlur;
          float l = length(v*uRes); v *= min(1., uRes.y*.045/max(l,1e-3));
          if (l > .8) {
            float j = ign(gl_FragCoord.xy)-.5, n = 1.;
            for (int i=-4;i<=4;i++) { if (i==0) continue; vec4 t = texture(tC, vUv+v*((float(i)+j)/4.5)); c += t.rgb*t.a; n += t.a; }
            c /= n;
          }
        }
        c += texture(tB, vUv).rgb*uBloom;
        c = c*uExp + uFlash;
        c *= 1.-uVig*smoothstep(.15,.85,dot(q,q)*1.9);
        c = curve(c*uGain);
        float y = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(y), c, uSat);
        c = mix(c, c*c*(3.-2.*c), uCon);
        c = c + uLift*(1.-c)*(1.-c);
        c = mix(c, vec3(dot(c,vec3(.33)))*vec3(1.1,.25,.2), uHit*smoothstep(.08,.5,dot(q,q)));
        c = pow(max(c,0.), vec3(1./2.2));
        c += (ign(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014;
        c *= 1.-uFade;
        gl_FragColor = vec4(c, dot(c, vec3(.299,.587,.114))); }`, {
      tC: tex(), tD: tex(), tB: tex(), uInv: { value: this.invVP }, uPrev: { value: this.prevVP }, uRes: { value: new THREE.Vector2() }, uBlur: { value: 0 }, uBloom: { value: 0.14 }, uExp: { value: 1 },
      uTime: { value: 0 }, uVig: { value: 0.35 }, uSat: { value: 1.06 }, uFade: { value: 0 }, uHit: { value: 0 }, uCon: { value: 0.25 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uFlash: { value: new THREE.Vector3() },
    });

    this.mFxaa = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uSharp, uCA;
      #define L(o) texture(tC, vUv+(o)*uPx).a
      void main(){
        vec4 m = texture(tC, vUv); float a=L(vec2(-1,-1)), b=L(vec2(1,-1)), c=L(vec2(-1,1)), d=L(vec2(1,1));
        float lo = min(m.a,min(min(a,b),min(c,d))), hi = max(m.a,max(max(a,b),max(c,d)));
        vec3 col = m.rgb;
        if (hi-lo > max(.03, hi*.10)) {
          vec2 v = vec2(-((a+b)-(c+d)), (a+c)-(b+d));
          float r = 1./(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03125,.0078));
          v = clamp(v*r, -8., 8.)*uPx;
          vec3 A = .5*(texture(tC, vUv-v*.1667).rgb+texture(tC, vUv+v*.1667).rgb);
          vec4 x1 = texture(tC, vUv-v*.5), x2 = texture(tC, vUv+v*.5);
          vec3 B = A*.5+.25*(x1.rgb+x2.rgb); float lb = dot(B, vec3(.299,.587,.114));
          col = lb < lo || lb > hi ? A : B;
        } else {
          vec3 n = (texture(tC, vUv+vec2(0,1)*uPx).rgb+texture(tC, vUv-vec2(0,1)*uPx).rgb+texture(tC, vUv+vec2(1,0)*uPx).rgb+texture(tC, vUv-vec2(1,0)*uPx).rgb)*.25;
          col = clamp(col+(col-n)*uSharp, 0., 1.);
        }
        vec2 q = vUv-.5, o = q*dot(q,q)*uCA; if (dot(o/uPx,o/uPx) > .2) { col.r = texture(tC, vUv-o).r; col.b = texture(tC, vUv+o).b; } // colour fringe of a wide lens
        gl_FragColor = vec4(col, 1.); }`, { uCA: { value: 0 }, tC: tex(), uPx: { value: new THREE.Vector2() }, uSharp: { value: 0.35 } });
  }

  resize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    this.dispose();
    const half = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.hdr = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: true });
    this.hdr.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.copy = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...half, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    this.down = [];
    this.up = [];
    for (let i = 0; i < this.levels; i++) {
      const [a, b] = [Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))];
      this.down.push(new THREE.WebGLRenderTarget(a, b, half));
      this.up.push(new THREE.WebGLRenderTarget(a, b, half));
    }
  }

  dispose() {
    for (const t of [this.hdr, this.copy, this.ldr, ...(this.down ?? []), ...(this.up ?? [])]) t?.dispose();
  }

  #run(m, target) {
    this.quad.material = m;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  /** Copy what is drawn so far, for reflections on the road and soft particles. */
  snapshot(camera) {
    const u = this.mCopy.uniforms;
    u.tC.value = this.hdr.texture;
    u.tD.value = this.hdr.depthTexture;
    u.uNF.value.set(camera.near, camera.far);
    this.#run(this.mCopy, this.copy);
  }

  /** Finish one view. rect = [x, y, w, h] in device pixels on the canvas. */
  finish(camera, look, rect, dt) {
    const f = this.mFinal.uniforms;
    if (this.opts.bloom) {
      let src = this.hdr;
      for (let i = 0; i < this.levels; i++) {
        const u = this.mDown.uniforms;
        u.tC.value = src.texture;
        u.uPx.value.set(1 / src.width, 1 / src.height);
        u.uFirst.value = i ? 0 : 0.6;
        this.#run(this.mDown, this.down[i]);
        src = this.down[i];
      }
      for (let i = this.levels - 2; i >= 0; i--) {
        const u = this.mUp.uniforms;
        const from = i === this.levels - 2 ? this.down[i + 1] : this.up[i + 1];
        u.tC.value = this.down[i].texture;
        u.tB.value = from.texture;
        u.uPx.value.set(1 / from.width, 1 / from.height);
        this.#run(this.mUp, this.up[i]);
      }
      f.tB.value = this.up[0].texture;
    }
    this.VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.invVP.copy(this.VP).invert();
    const last = (camera.userData.prevVP ??= this.VP.clone());
    this.prevVP.copy(last);
    f.tC.value = this.hdr.texture;
    f.tD.value = this.hdr.depthTexture;
    f.uRes.value.set(this.w, this.h);
    f.uBloom.value = this.opts.bloom ? look.bloom : 0;
    // Blur length is tied to shutter time, not to frame rate.
    f.uBlur.value = this.opts.blur ? Math.min(1.1, (0.011 * look.blur) / Math.max(dt, 0.004)) : 0;
    f.uTime.value = (f.uTime.value + dt) % 100;
    for (const k of ["uExp", "uVig", "uSat", "uFade", "uHit", "uCon"]) f[k].value = look[k];
    f.uLift.value.copy(look.uLift);
    f.uGain.value.copy(look.uGain);
    f.uFlash.value.copy(look.uFlash);
    this.#run(this.mFinal, this.opts.fxaa ? this.ldr : null);
    if (this.opts.fxaa) {
      this.mFxaa.uniforms.tC.value = this.ldr.texture;
      this.mFxaa.uniforms.uCA.value = look.uCA;
      this.mFxaa.uniforms.uPx.value.set(1 / this.w, 1 / this.h);
      this.r.setRenderTarget(null);
      this.r.setViewport(...rect);
      this.#run(this.mFxaa, null);
    }
    last.copy(this.VP);
  }
}
