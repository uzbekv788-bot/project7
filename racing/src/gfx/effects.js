import * as THREE from "three";
import { ICONS } from "../data/icons.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { clamp, lerp } from "../sim/math.js";
import { ADD_ALPHA, KEEP_ALPHA, PREMULT, U, shader } from "./glsl.js";

const quadGeo = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const rgb = (h, k = 1) => {
  const c = new THREE.Color(h);
  return [c.r * k, c.g * k, c.b * k];
};
const ITEM_RGB = Object.fromEntries(ITEM_IDS.map((k) => [k, rgb(ITEMS[k].color)]));

/** Camera-facing sprites in one draw call. kind: 0 puff, 1 spark (stretched along its speed), 2 glow, 3 flame. */
class Sprites {
  constructor(max, additive) {
    this.max = max;
    this.p = [];
    const g = (this.g = quadGeo());
    const attr = (n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    g.setAttribute("a0", (this.a0 = attr(4)));
    g.setAttribute("a1", (this.a1 = attr(4)));
    g.setAttribute("a2", (this.a2 = attr(4)));
    this.mesh = new THREE.Mesh(
      g,
      shader({
        transparent: true, depthWrite: false, ...(additive ? ADD_ALPHA : PREMULT),
        vertex: /* glsl */ `
        attribute vec4 a0, a1, a2; varying vec2 vQ; varying vec4 vC; varying float vK, vS; varying vec3 vP;
        void main(){ vec4 v = viewMatrix*vec4(a0.xyz,1.); float s = a0.w, close = smoothstep(1.2,4.5,-v.z); vec2 q = position.xy; vK = a2.w; vS = a2.x; vQ = q; vC = a1; if (a2.w < .5) vC.a *= close; vP = a0.xyz;
          if (vK > .5 && vK < 1.5) { vec3 d = (viewMatrix*vec4(a2.xyz,0.)).xyz; float l = length(d.xy)+1e-4; vec2 u = d.xy/l; v.xy += u*q.x*(s+l*.022)+vec2(-u.y,u.x)*q.y*s*.5; vS = 0.; }
          else { float a = vK < .5 || vK > 2.5 ? a2.x : 0.; v.xy += mat2(cos(a),sin(a),-sin(a),cos(a))*q*s; }
          gl_Position = projectionMatrix*v; }`,
        fragment: /* glsl */ `
        varying vec2 vQ; varying vec4 vC; varying float vK, vS; varying vec3 vP;
        void main(){ float r = length(vQ); if (r > 1.) discard; float a;
          if (vK < .5) { float n = fbm(vQ*1.7+vS*7.); a = smoothstep(1.,.15,r+(n-.5)*.9)*vC.a; vec3 c = vC.rgb*(irradiance(vec3(0,1,0))+gridLight(vP)*.6+uSunColor*.35);
            for (int i=0;i<4;i++){ vec3 d = uPL[i].xyz-vP; float q = dot(d,d), R = uPL[i].w; if (q < R*R) { float w = 1.-q/(R*R); c += vC.rgb*uPC[i]*w*w/(q*.25+1.)*.4; } }
            gl_FragColor = vec4(fogged(c,vP)*a, a); return; }
          if (vK < 1.5) a = (1.-r)*(1.-r)*3.; else if (vK < 2.5) a = pow(1.-r,3.)+2.*exp(-r*r*70.); else { float n = fbm(vQ*2.2+vec2(vS*5.,-uTime*3.)); a = smoothstep(1.,.0,r+(n-.45)*1.1); a *= a*2.; }
          gl_FragColor = vec4(vC.rgb*a*vC.a, 0.); }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  add(o) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push(o);
  }

  /** extra: sprites that exist for this frame only. */
  update(dt, extra = []) {
    const keep = [];
    let n = 0;
    const put = (x, y, z, s, c, a, v0, v1, v2, k) => {
      if (n >= this.max) return;
      this.a0.array.set([x, y, z, s], n * 4);
      this.a1.array.set([c[0], c[1], c[2], a], n * 4);
      this.a2.array.set([v0, v1, v2, k], n * 4);
      n++;
    };
    for (const q of this.p) {
      q.t += dt;
      if (q.t >= q.life) continue;
      keep.push(q);
      const u = q.t / q.life;
      q.vy += (q.g ?? 0) * dt;
      const dr = Math.exp(-(q.drag ?? 0) * dt);
      q.vx *= dr;
      q.vy *= dr;
      q.vz *= dr;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.floor != null && q.y < q.floor) {
        q.y = q.floor;
        q.vy *= -0.35;
        q.vx *= 0.7;
        q.vz *= 0.7;
      }
      const a = q.a * (q.fadeIn ? Math.min(1, u * 8) : 1) * (1 - u) ** (q.fade ?? 1);
      if (q.k === 1) put(q.x, q.y, q.z, q.s, q.c, a, q.vx, q.vy, q.vz, 1);
      else put(q.x, q.y, q.z, lerp(q.s, q.s1 ?? q.s, u ** 0.6), q.c, a, q.r + q.rv * q.t, 0, 0, q.k);
    }
    this.p = keep;
    for (const e of extra) put(e.x, e.y, e.z, e.s, e.c, e.a ?? 1, e.vx ?? 0, e.vy ?? 0, e.vz ?? 0, e.k ?? 2);
    this.g.instanceCount = n;
    for (const a of [this.a0, this.a1, this.a2]) a.needsUpdate = true;
    this.mesh.visible = n > 0;
  }
}

/** Tyre marks: a ring of short quads laid on the road. */
class Skids {
  constructor(max = 1400) {
    this.max = max;
    this.i = 0;
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute("position", (this.p = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute("m", (this.m = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage)));
    const idx = [];
    for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...KEEP_ALPHA,
      vertex: `attribute vec3 m; varying vec3 vM; void main(){ vM = m; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragment: `varying vec3 vM; void main(){ float a = vM.y*smoothstep(14.,6.,uTime-vM.z)*smoothstep(0.,.25,vM.x)*smoothstep(1.,.75,vM.x); gl_FragColor = vec4(vec3(.006), a); }`,
    }));
    this.mesh.frustumCulled = false;
    this.last = new Map();
  }
  /** One wheel contact. Breaks the line when strength is 0. */
  mark(key, x, y, z, lx, lz, w, strength) {
    const prev = this.last.get(key);
    if (strength <= 0.02) {
      this.last.delete(key);
      return;
    }
    const cur = { x, y: y + 0.012, z, lx, lz, a: strength };
    if (!prev) {
      this.last.set(key, cur);
      return;
    }
    const d = Math.hypot(x - prev.x, z - prev.z);
    if (d < 0.35) return;
    this.last.set(key, cur);
    if (d > 6) return;
    const k = (this.i = (this.i + 1) % this.max) * 12;
    const t = U.uTime.value;
    const h = w / 2;
    this.p.array.set([prev.x + prev.lx * h, prev.y, prev.z + prev.lz * h, prev.x - prev.lx * h, prev.y, prev.z - prev.lz * h, x - lx * h, cur.y, z - lz * h, x + lx * h, cur.y, z + lz * h], k);
    this.m.array.set([0, prev.a, t, 1, prev.a, t, 1, strength, t, 0, strength, t], k);
    this.dirty = true;
  }
  update() {
    if (!this.dirty) return;
    this.p.needsUpdate = this.m.needsUpdate = true;
    this.dirty = false;
  }
}

/** All moving light and matter: pickups, shots, blasts, smoke, rain. Fed by the race state and its events. */
export class Effects {
  constructor(engine, race, { density = 1 } = {}) {
    this.e = engine;
    this.race = race;
    this.k = density;
    this.solid = new Sprites(1100, false);
    this.light = new Sprites(1500, true);
    this.skids = new Skids();
    this.waves = [];
    this.flashes = [];
    this.all = new THREE.Group();
    this.all.add(this.solid.mesh, this.light.mesh);
    this.solid.mesh.renderOrder = 5;
    this.light.mesh.renderOrder = 6;
    this.#icons();
    this.#pickups();
    this.#shields();
    this.#walls();
    this.#discs();
    if (engine.theme.rain) this.#rain();
    engine.fx.add(this.all);
    engine.under.add(this.skids.mesh, this.discs);
    this.T = {};
  }

  /** Build every shader before the start, so that the first shield or barrier does not stutter. */
  warm(cam) {
    const hid = [...this.shields, ...this.wallMeshes, this.discs, this.solid.mesh, this.light.mesh, this.pick].filter((m) => !m.visible);
    hid.forEach((m) => (m.visible = true));
    this.e.r.setRenderTarget(this.e.post.hdr ?? null);
    this.e.r.compile(this.e.fx, cam);
    this.e.r.compile(this.e.under, cam);
    hid.forEach((m) => (m.visible = false));
  }

  dispose() {
    this.e.fx.remove(this.all);
    this.e.under.remove(this.skids.mesh, this.discs);
    this.all.traverse((m) => m.geometry?.dispose());
  }

  #icons() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    ITEM_IDS.forEach((k, i) => {
      g.save();
      g.translate((i % 4) * 128 + 14, Math.floor(i / 4) * 128 + 14);
      g.scale(100 / 64, 100 / 64);
      g.fillStyle = "#fff";
      g.fill(new Path2D(ICONS[k]), "evenodd");
      g.restore();
    });
    this.iconTex = new THREE.CanvasTexture(c);
    this.iconTex.anisotropy = 4;
  }

  #pickups() {
    const n = this.race.items.pickups.length;
    const g = quadGeo();
    this.pA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.pB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("a0", this.pA);
    g.setAttribute("a1", this.pB);
    this.pick = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, ...PREMULT, uniforms: { tI: { value: this.iconTex } },
      vertex: `attribute vec4 a0, a1; varying vec2 vQ; varying vec4 vC; varying vec3 vP; varying float vT;
        void main(){ vQ = position.xy; vC = a1; vT = a0.w; vec3 p = a0.xyz; p.y += .12*sin(uTime*2.4+a0.x); vP = p; vec4 v = viewMatrix*vec4(p,1.); v.xy += position.xy*1.18; gl_Position = projectionMatrix*v; }`.replace("attribute", "uniform float uTime; attribute"),
      fragment: /* glsl */ `
      varying vec2 vQ; varying vec4 vC; varying vec3 vP; varying float vT; uniform sampler2D tI;
      float hx(vec2 p, float r){ p = abs(p); return max(p.x*.866+p.y*.5, p.y)-r; }
      void main(){ float a = uTime*.9+vP.z; vec2 q = vQ, w = mat2(cos(a),sin(a),-sin(a),cos(a))*q; float d = hx(q.yx,.62), px = fwidth(d);
        float body = 1.-smoothstep(-px,px,d), rim = exp(-abs(d)*26.)+.55*(1.-smoothstep(0.,.035,abs(d+.045)));
        float arc = smoothstep(.022,.0,abs(length(q)-.86))*step(.35,abs(fract(atan(w.y,w.x)/2.094)-.5)*2.);
        vec2 iu = q/.92*.5+.5; float ic = 0.; if (iu.x>0.&&iu.x<1.&&iu.y>0.&&iu.y<1.) { vec2 c = vec2(mod(vT,4.),floor(vT/4.)); ic = texture(tI, vec2((c.x+iu.x)/4., 1.-(c.y+1.-iu.y)/2.)).a; }
        float scan = .85+.15*sin(q.y*38.-uTime*7.); vec3 c = vC.rgb;
        vec3 o = body*c*.16*scan+c*(rim*1.9+arc*2.)+(c*.35+.75)*ic*body*2.3+c*exp(-max(d,0.)*5.5)*.22*(1.-body);
        float al = body*.62; gl_FragColor = vec4(fogged(o,vP)*vC.a, al*vC.a); }`,
    }));
    this.pick.frustumCulled = false;
    this.pick.renderOrder = 3;
    this.all.add(this.pick);
    this.pPos = this.race.items.pickups.map((p) => this.race.track.point(p.s, p.d, 1.05, {}));
    this.pShow = new Float32Array(n).fill(1);
  }

  #shields() {
    const g = new THREE.SphereGeometry(1, 28, 18);
    this.shields = this.race.cars.map(() => {
      const u = { uA: { value: 0 }, uC: { value: new THREE.Vector3(0.1, 0.45, 1) }, uHitT: { value: 9 } };
      const m = new THREE.Mesh(g, shader({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD_ALPHA, uniforms: u,
        vertex: `varying vec3 vP, vN, vO; void main(){ vO = position; vec4 p = modelMatrix*vec4(position,1.); vP = p.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*p; }`,
        fragment: `varying vec3 vP, vN, vO; uniform float uA, uHitT; uniform vec3 uC;
          float hexa(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x),2.)*.5; p = abs(fract(p)-.5); return abs(max(p.x*1.5+p.y,p.y*2.)-1.); }
          void main(){ vec3 V = normalize(cameraPosition-vP); float f = pow(1.-abs(dot(normalize(vN),V)),2.2); vec2 q = vec2(atan(vO.x,vO.z)*2.6, vO.y*4.); float h = smoothstep(.10,.0,hexa(q*1.4));
            float sw = exp(-pow(fract(vO.y*.5-uTime*.6)*3.,2.))*.5; vec3 c = uC*(f*1.7+h*(.10+f*.8+sw*.35)+.02); c += (uC+.4)*exp(-uHitT*6.)*2.; gl_FragColor = vec4(c*uA*smoothstep(-.75,-.2,vO.y), 0.); }`,
      }));
      m.visible = false;
      m.renderOrder = 4;
      this.all.add(m);
      return m;
    });
  }

  #walls() {
    this.wallMeshes = Array.from({ length: 6 }, () => {
      const g = new THREE.PlaneGeometry(1, 1, 24, 1);
      const u = { uGap: { value: new THREE.Vector4(0, 3, 20, 0) }, uA: { value: 1 } };
      const m = new THREE.Mesh(g, shader({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD_ALPHA, uniforms: u,
        vertex: `varying vec2 vQ; varying vec3 vP; uniform vec4 uGap; void main(){ vQ = vec2(position.x*uGap.z, position.y+.5); vec4 p = modelMatrix*vec4(position.x*uGap.z, (position.y+.5)*5.2, 0., 1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`,
        fragment: `varying vec2 vQ; varying vec3 vP; uniform vec4 uGap; uniform float uA;
          void main(){ float d = abs(vQ.x-uGap.x)-uGap.y; if (d < 0.) { float e = smoothstep(.35,0.,-d); gl_FragColor = vec4(vec3(.2,1.,.45)*e*2.2*uA*(1.-vQ.y*.6),0.); return; }
            float bars = pow(.5+.5*sin(vQ.x*5.2),9.), run = fract(vQ.y*1.6-uTime*1.1+h12(vec2(floor(vQ.x*.83),1.))); float n = vn(vec2(vQ.x*2.,vQ.y*5.-uTime*4.));
            vec3 c = vec3(.05,.85,.80)*(bars*(.5+1.6*run)+.16+n*.22)+vec3(.5,1.,1.)*exp(-d*7.)*1.6; c *= smoothstep(1.,.55,vQ.y)*.95+.05; c += vec3(.3,1.,.95)*exp(-vQ.y*26.)*1.6; gl_FragColor = vec4(c*uA,0.); }`,
      }));
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.all.add(m);
      return m;
    });
  }

  /** Flat glowing shapes on the road: traps, blast rings, light under pickups. */
  #discs() {
    const g = quadGeo();
    const max = 160;
    const at = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.dA = at();
    this.dB = at();
    this.dN = at();
    g.setAttribute("a0", this.dA);
    g.setAttribute("a1", this.dB);
    g.setAttribute("a2", this.dN);
    this.discs = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...ADD_ALPHA,
      vertex: `attribute vec4 a0, a1, a2; varying vec2 vQ; varying vec4 vC; varying vec3 vP; varying float vK;
        void main(){ vec3 n = normalize(a2.xyz), u = normalize(cross(n, vec3(0,0,1))), v = cross(u,n); vQ = position.xy; vC = a1; vK = a2.w; vP = a0.xyz+(u*position.x+v*position.y)*a0.w+n*.03; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragment: `varying vec2 vQ; varying vec4 vC; varying vec3 vP; varying float vK;
        void main(){ float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y,vQ.x), o;
          if (vK < .5) o = pow(1.-r,2.)*.8;
          else if (vK < 1.5) { float sp = abs(fract(a/6.2832*3.+r*1.3-uTime*1.4)-.5)*2.; o = smoothstep(.45,.05,sp)*smoothstep(1.,.8,r)*1.4+smoothstep(.06,.0,abs(r-.92))*1.6+exp(-r*r*30.)*2.+step(.86,vn(vec2(a*5.+uTime*9.,r*7.)))*1.2; }
          else o = exp(-pow((r-.90)*13.,2.))*2.2+smoothstep(.2,.9,r)*.25*(1.-smoothstep(.9,1.,r));
          gl_FragColor = vec4(vC.rgb*o*vC.a, 0.); }`,
    }));
    this.discs.frustumCulled = false;
    this.dMax = max;
  }

  #rain() {
    const n = Math.round(1500 * this.k);
    const g = quadGeo();
    const a = new Float32Array(n * 4);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute("a0", new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = n;
    this.rain = new THREE.Mesh(g, shader({
      transparent: true, depthWrite: false, ...ADD_ALPHA, uniforms: { uVel: { value: new THREE.Vector3() }, uOcc2: { value: 1 } },
      vertex: `attribute vec4 a0; uniform vec3 uVel; uniform float uTime; varying vec2 vQ; varying vec3 vP; varying float vF;
        void main(){ vec3 box = vec3(34.,16.,34.); vec3 fall = vec3(1.2,-17.-5.*a0.w,.6); vec3 p = a0.xyz*box+fall*uTime; p = mod(p-cameraPosition+box*.5, box)+cameraPosition-box*.5;
          vec3 d = (fall-uVel)*.020; vec3 c = cross(normalize(d), normalize(p-cameraPosition)); vQ = position.xy; vP = p; vF = length(p-cameraPosition); vec3 w = p+d*position.y+c*position.x*.0045*max(1.,vF*.16); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragment: `varying vec2 vQ; varying vec3 vP; varying float vF; void main(){ vec3 g = gridLight(vP); if (gAmb < .5) discard; vec3 c = (g*.32+irradiance(vec3(0,1,0))*.35)*(1.-abs(vQ.x))*(1.-vQ.y*vQ.y); gl_FragColor = vec4(c*smoothstep(1.2,3.,vF)*.55, 0.); }`,
    }));
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 9;
    this.all.add(this.rain);
  }

  puff(x, y, z, o = {}) {
    this.solid.add({ x, y, z, vx: 0, vy: 0.6, vz: 0, s: 0.4, s1: 2.2, c: [0.6, 0.6, 0.62], a: 0.35, life: 1.1, t: 0, r: Math.random() * 6, rv: (Math.random() - 0.5) * 1.5, k: 0, drag: 1.2, ...o });
  }
  spark(x, y, z, o = {}) {
    this.light.add({ x, y, z, vx: 0, vy: 2, vz: 0, s: 0.035, c: [1, 0.55, 0.18], a: 3.4, life: 0.5, t: 0, r: 0, rv: 0, k: 1, g: -13, drag: 0.6, ...o });
  }
  glow(x, y, z, o = {}) {
    this.light.add({ x, y, z, vx: 0, vy: 0, vz: 0, s: 1, c: [1, 0.6, 0.3], a: 1, life: 0.3, t: 0, r: Math.random() * 6, rv: 0, k: 2, ...o });
  }
  flash(x, y, z, color, r, life) {
    this.flashes.push({ x, y, z, color, r, life, t: 0 });
  }

  burst(x, y, z, color, n, speed, { up = 3, size = 0.045, life = 0.7, floor = y - 1 } = {}) {
    for (let i = 0; i < n * this.k; i++) {
      const a = Math.random() * 6.283;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.spark(x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * up * 2, c: color, life: life * (0.4 + Math.random() * 0.8), s: size, floor });
    }
  }

  blast(x, y, z, color, size = 1, carry = [0, 0]) {
    this.flash(x, y + 1, z, color.map((c) => c * (this.e.theme.sun ? 11 : 26) * size), 16 + 10 * size, 0.35);
    this.glow(x, y + 0.8, z, { s: 3.4 * size, s1: 6 * size, c: color, a: 2.4, life: 0.22 });
    for (let i = 0; i < 13 * size * this.k; i++) {
      const a = Math.random() * 6.283;
      const v = (2 + Math.random() * 5) * size;
      this.light.add({ x, y: y + 0.6, z, vx: Math.cos(a) * v + carry[0] * 0.6, vz: Math.sin(a) * v + carry[1] * 0.6, vy: 1 + Math.random() * 4 * size, s: 0.5 * size, s1: 1.9 * size, c: [1, 0.42, 0.10], a: 1.5, life: 0.35 + Math.random() * 0.3, t: 0, r: Math.random() * 6, rv: 2, k: 3, drag: 2.5 });
    }
    for (let i = 0; i < 9 * size * this.k; i++) {
      const a = Math.random() * 6.283;
      this.puff(x, y + 0.7, z, { vx: Math.cos(a) * 3 * size + carry[0] * 0.4, vz: Math.sin(a) * 3 * size + carry[1] * 0.4, vy: 1.5 + Math.random() * 2.5, s: 0.8 * size, s1: 3.6 * size, c: [0.10, 0.095, 0.09], a: 0.55, life: 1.2 + Math.random() * 0.8 });
    }
    this.burst(x, y + 0.6, z, color, 26 * size, 13 * size, { up: 5 });
  }

  /** React to what happened in the race. */
  event(ev) {
    const { track } = this.race;
    const c = ev.car;
    const P = () => track.point(ev.s, ev.d, 0.8, {});
    switch (ev.type) {
      case "pickup": {
        const p = P();
        const col = ITEM_RGB[ev.item];
        this.burst(p.x, p.y, p.z, col, 16, 7, { up: 3, life: 0.45 });
        this.glow(p.x, p.y, p.z, { s: 1.4, s1: 3, c: col, a: 1.4, life: 0.25 });
        break;
      }
      case "boom": {
        const p = P();
        if (ev.kind === "kometa") this.blast(p.x, p.y - 0.5, p.z, ITEM_RGB.kometa, 1.15, [c.vx, c.vz]);
        else {
          this.burst(p.x, p.y, p.z, ITEM_RGB.zalp, 18, 9);
          this.glow(p.x, p.y, p.z, { s: 1.2, s1: 2.6, c: ITEM_RGB.zalp, a: 2, life: 0.18 });
          this.flash(p.x, p.y, p.z, [14, 10, 3], 9, 0.15);
        }
        break;
      }
      case "spark": {
        const p = P();
        this.burst(p.x, p.y, p.z, ITEM_RGB[ev.color] ?? [1, 0.7, 0.3], 16, 9);
        this.flash(p.x, p.y, p.z, [9, 6, 3], 9, 0.15);
        break;
      }
      case "wreck":
        this.blast(c.x, c.y, c.z, [1, 0.45, 0.12], 1.9, [c.vx, c.vz]);
        break;
      case "wave": {
        const col = ITEM_RGB.volna;
        this.waves.push({ car: c, R: ev.radius * 1.15, t: 0 });
        this.flash(c.x, c.y + 1, c.z, col.map((v) => v * 24), 22, 0.4);
        this.glow(c.x, c.y + 1, c.z, { s: 2, s1: 9, c: col, a: 1.5, life: 0.3 });
        this.burst(c.x, c.y + 0.6, c.z, col, 46, 22, { up: 2.5, life: 0.5 });
        break;
      }
      case "trap": {
        const p = P();
        this.blast(p.x, p.y - 0.6, p.z, ITEM_RGB.kapkan, 0.8, [c.vx, c.vz]);
        break;
      }
      case "wallhit": {
        const p = P();
        this.burst(p.x, p.y + 0.4, p.z, ITEM_RGB.stena, 46, 15, { up: 5 });
        this.flash(p.x, p.y + 1, p.z, ITEM_RGB.stena.map((v) => v * 20), 16, 0.3);
        break;
      }
      case "blocked":
        this.shields[this.race.cars.indexOf(c)].material.uniforms.uHitT.value = 0;
        this.flash(c.x, c.y + 1, c.z, [3, 10, 20], 13, 0.25);
        break;
      case "crash": {
        const [x, z] = ev.at ?? [c.x + c.loc.lx * 1.0 * (c.scrapeSide ?? 1), c.z + c.loc.lz * (c.scrapeSide ?? 1)];
        this.burst(x, c.y + 0.5, z, [1, 0.62, 0.25], Math.min(ev.force * 2.2, 34), 3 + ev.force * 0.5, { up: 2, life: 0.5, size: 0.03 });
        for (const s of this.light.p.slice(-20)) if (s.k === 1) {
          s.vx += c.vx * 0.6;
          s.vz += c.vz * 0.6;
        }
        break;
      }
      case "respawn":
        this.glow(c.x, c.y + 0.8, c.z, { s: 4, s1: 1, c: [0.3, 0.7, 1], a: 1.2, life: 0.5 });
        break;
      case "launch":
      case "fire":
        if (ev.item === "forsazh" || ev.type === "launch") this.glow(c.x - Math.sin(c.yaw) * 2.3, c.y + 0.5, c.z - Math.cos(c.yaw) * 2.3, { s: 1, s1: 3, c: [0.4, 1, 0.6], a: 2, life: 0.25 });
        if (ev.item === "remont") this.burst(c.x, c.y + 0.5, c.z, [0.6, 0.9, 1], 30, 4, { up: 3 });
        break;
    }
  }

  update(dt, cam, views) {
    const { race } = this;
    const { track, items } = race;
    const T = this.T;
    const extra = [];
    const lights = [];
    const spots = [];
    const near = (x, z) => Math.hypot(x - cam.position.x, z - cam.position.z);
    let dn = 0;
    const disc = (x, y, z, r, c, a, n, k) => {
      if (dn >= this.dMax) return;
      this.dA.array.set([x, y, z, r], dn * 4);
      this.dB.array.set([c[0], c[1], c[2], a], dn * 4);
      this.dN.array.set([n.ux, n.uy, n.uz, k], dn * 4);
      dn++;
    };

    // Pickups
    items.pickups.forEach((p, i) => {
      const q = this.pPos[i];
      const on = p.off <= 0 ? 1 : 0;
      this.pShow[i] = lerp(this.pShow[i], on, 1 - Math.exp(-dt * (on ? 6 : 30)));
      const c = ITEM_RGB[p.type];
      const a = this.pShow[i];
      this.pA.array.set([q.x, q.y + (1 - a) * 1.5, q.z, ITEM_IDS.indexOf(p.type)], i * 4);
      this.pB.array.set([c[0], c[1], c[2], a], i * 4);
      if (a > 0.1 && near(q.x, q.z) < 120) disc(q.x, q.y - 1.05, q.z, 2.1, c, a * 0.9, UP, 0);
    });
    this.pick.geometry.instanceCount = items.pickups.length;
    this.pA.needsUpdate = this.pB.needsUpdate = true;

    // Shots
    for (const s of items.shots) {
      const p = track.point(s.s, s.d, s.h, T);
      const f = track.at(s.s, FR);
      const col = ITEM_RGB[s.kind];
      const d = near(p.x, p.z);
      if (s.kind === "kometa") {
        extra.push({ x: p.x, y: p.y, z: p.z, s: 1.9, c: col, a: 2.2 }, { x: p.x, y: p.y, z: p.z, s: 0.62, c: [1, 0.9, 0.75], a: 3.2 });
        for (let i = 0; i < 2; i++) {
          const b = Math.random() * s.v * dt;
          this.light.add({ x: p.x - f.tx * b * s.dir, y: p.y + (Math.random() - 0.5) * 0.3, z: p.z - f.tz * b * s.dir, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, s: 0.55, s1: 0.1, c: col, a: 1.6, life: 0.4, t: 0, r: 0, rv: 0, k: 2 });
        }
        lights.push({ x: p.x, y: p.y + 0.3, z: p.z, r: 17, color: col.map((v) => v * 13), d });
      } else {
        extra.push({ x: p.x, y: p.y, z: p.z, s: 0.16, c: [1, 0.85, 0.4], a: 7, vx: f.tx * s.v * s.dir, vy: 0, vz: f.tz * s.v * s.dir, k: 1 }, { x: p.x, y: p.y, z: p.z, s: 0.9, c: col, a: 1.6 });
        lights.push({ x: p.x, y: p.y, z: p.z, r: 11, color: col.map((v) => v * 6), d });
      }
    }
    for (const t of items.traps) {
      const f = track.at(t.s, FR);
      const p = track.point(t.s, t.d, 0, T);
      const armed = t.arm <= 0;
      disc(p.x, p.y, p.z, t.r, ITEM_RGB.kapkan, (armed ? 1.3 : 0.4) * Math.min(1, t.life), f, 1);
      if (armed) extra.push({ x: p.x, y: p.y + 0.35, z: p.z, s: 1.3, c: ITEM_RGB.kapkan, a: 0.6 + 0.25 * Math.sin(U.uTime.value * 11) });
      const d = near(p.x, p.z);
      if (d < 50) lights.push({ x: p.x, y: p.y + 0.7, z: p.z, r: 8, color: ITEM_RGB.kapkan.map((v) => v * 4), d: d + 15 });
    }
    this.wallMeshes.forEach((m, i) => {
      const w = items.walls[i];
      m.visible = !!w;
      if (!w) return;
      const f = track.at(w.s, FR);
      const u = m.material.uniforms;
      const mid = (f.wl - f.wr) / 2;
      u.uGap.value.set(w.gap - mid, w.width / 2, f.wl + f.wr, 0);
      u.uA.value = clamp(w.t * 2, 0, 1) * clamp(w.life, 0, 1) * 1.15;
      const p = track.point(w.s, mid, 0, T);
      m.matrixAutoUpdate = false;
      m.matrix.makeBasis(V1.set(f.lx, f.ly, f.lz), V2.set(f.ux, f.uy, f.uz), V3.set(f.tx, f.ty, f.tz)).setPosition(p.x, p.y, p.z);
      const d = near(p.x, p.z);
      if (d < 120) for (const s of [-1, 1]) {
        const q = track.point(w.s, mid + s * 5, 1.4, {});
        lights.push({ x: q.x, y: q.y, z: q.z, r: 18, color: ITEM_RGB.stena.map((v) => v * 6), d: d + 5 });
      }
    });
    for (const w of this.waves) {
      w.t += dt;
      const u = w.t / 0.45;
      const f = w.car.loc;
      if (u < 1) disc(w.car.x, w.car.ground, w.car.z, w.R * (1 - (1 - u) ** 2.4), ITEM_RGB.volna, 1.6 * (1 - u), f, 2);
    }
    this.waves = this.waves.filter((w) => w.t < 0.45);

    // Cars
    const night = this.e.theme.head > 0.5;
    race.cars.forEach((c, i) => {
      const sh = this.shields[i];
      const u = sh.material.uniforms;
      u.uHitT.value += dt;
      const on = c.shield > 0 || u.uHitT.value < 0.6 || c.ghost > 0;
      sh.visible = on && !c.out;
      if (sh.visible) {
        sh.position.set(c.x, c.y + 0.75, c.z);
        sh.rotation.y = c.yaw;
        sh.scale.set(1.75, 1.45, 2.95);
        u.uA.value = c.shield > 0 ? clamp(c.shield * 3, 0, 1) * (c.shield < 1.5 ? 0.6 + 0.4 * Math.sin(U.uTime.value * 22) : 1) : u.uHitT.value < 0.6 ? 1 - u.uHitT.value / 0.6 : 0.35;
        u.uC.value.set(...(c.ghost > 0 && c.shield <= 0 ? [0.25, 0.3, 0.35] : c.mirror ? [0.35, 0.55, 1] : [0.1, 0.45, 1]));
      }
      if (c.out) return;
      const d = near(c.x, c.z);
      const view = c.view;
      if (!view || d > 220) return;
      const f = [Math.sin(c.yaw), Math.cos(c.yaw)];
      const l = [f[1], -f[0]];
      const at = (x, y, z) => [c.x + l[0] * x + f[0] * z + c.up.x * y, c.y + c.up.y * y + f[1] * 0, c.z + l[1] * x + f[1] * z + c.up.z * y];
      const box = view.model.box;
      const brake = c.input.brake > 0.1 && c.vF > 1 && c.wreck <= 0;
      if (night && c.wreck <= 0) {
        // Lamps seen from the front or the back
        const dx = (cam.position.x - c.x) / (d || 1);
        const dz = (cam.position.z - c.z) / (d || 1);
        const facing = dx * f[0] + dz * f[1];
        for (const s of [1, -1]) {
          if (facing > 0.1) {
            const p = at(s * box[2] * 0.66, 0.62, box[1] - 0.2);
            extra.push({ x: p[0], y: p[1], z: p[2], s: 0.9 + Math.min(d, 60) * 0.018, c: [0.8, 0.9, 1], a: (c.player ? 0.35 : 0.95) * facing });
          } else if (facing < -0.1) {
            const p = at(s * box[2] * 0.68, 0.72, box[0] + 0.03);
            extra.push({ x: p[0], y: p[1], z: p[2], s: brake ? 1.1 : 0.72, c: [1, 0.05, 0.025], a: (brake ? 0.85 : 0.4) * -facing });
          }
        }
        if (c.player || d < 60) spots.push({ x: c.x + f[0] * (box[1] + 0.12) + c.up.x * 0.6, y: c.y + 0.68, z: c.z + f[1] * (box[1] + 0.12), dx: f[0], dy: c.loc.ty * Math.cos(c.yaw - c.loc.heading) - 0.045, dz: f[1], power: c.player ? 11 : 7, d: c.player ? -1 : d });
        if (d < 45) lights.push({ x: c.x - f[0] * 2.9, y: c.y + 0.7, z: c.z - f[1] * 2.9, r: 7, color: brake ? [2.1, 0.05, 0.02] : [0.9, 0.02, 0.01], d: d + 22 });
      } else if (brake && d < 60) for (const s of [1, -1]) {
        const p = at(s * box[2] * 0.68, 0.72, box[0] + 0.03);
        extra.push({ x: p[0], y: p[1], z: p[2], s: 0.6, c: [1, 0.05, 0.025], a: 0.5 });
      }
      // Boost flames
      if (c.boosting && c.wreck <= 0) {
        const big = c.boostT > 0;
        const col = big ? [0.25, 1, 0.5] : [0.25, 0.6, 1];
        for (const s of [1, -1]) {
          const p = at(s * 0.5, 0.42, box[0] - 0.15);
          for (let k = 0; k < 4; k++) extra.push({ x: p[0] - f[0] * k * 0.28, y: p[1], z: p[2] - f[1] * k * 0.28, s: (0.34 - k * 0.06) * (0.8 + Math.random() * 0.5) * (big ? 1.3 : 1), c: k ? col : [0.9, 1, 1], a: 2.6 - k * 0.45 });
        }
        if (d < 60) lights.push({ x: c.x - f[0] * 3, y: c.y + 0.6, z: c.z - f[1] * 3, r: 10, color: col.map((v) => v * 6), d: d + 4 });
      }
      // Air pulled along in a slipstream
      if (c.player && c.draft > 0.25 && Math.random() < c.draft * dt * 50) {
        const p = at((Math.random() - 0.5) * 3.4, 0.5 + Math.random() * 1.3, 2 + Math.random() * 6);
        this.light.add({ x: p[0], y: p[1], z: p[2], vx: c.vx * 0.25, vy: 0, vz: c.vz * 0.25, s: 0.022, c: [0.75, 0.88, 1], a: 0.5 * c.draft, life: 0.22, t: 0, r: 0, rv: 0, k: 1 });
      }
      // Tyres: marks, smoke, spray, dust
      const wet = this.e.theme.wet;
      const speed = c.speed;
      const slide = c.grounded ? clamp((Math.abs(c.slip) - 0.10) * 3.2, 0, 1) * clamp(speed / 12, 0, 1) : 0;
      const spin = c.grounded ? Math.max(0, c.wheelSlip - 1) : 0;
      const lock = c.grounded && c.input.brake > 0.7 && speed > 14 ? 0.35 : 0;
      const mk = Math.max(slide, spin * 0.6, lock);
      if (d < 130) {
        view.model.hubs.forEach((h, w) => {
          for (const s of [1, -1]) {
            const p = at(s * h[0], 0, h[2]);
            const dLat = c.d + s * h[0] * Math.cos(c.yaw - c.loc.heading);
            const gy = c.grounded ? c.loc.py + c.loc.ly * dLat + (p[1] - c.y) * 0 + ((p[0] - c.x) * c.loc.tx + (p[2] - c.z) * c.loc.tz) * c.loc.ty : 0;
            if (i < 99 && (c.player || d < 60)) this.skids.mark(`${i}${w}${s}`, p[0], gy, p[2], l[0], l[1], view.model.width[w] * 0.85, c.grounded ? mk * (wet > 0.5 ? 0.35 : 0.75) * (w ? 1 : 0.6) : 0);
            if (!c.grounded) continue;
            const rate = dt * 60 * this.k * (d < 40 ? 1 : 0.5);
            if (w === 1 && mk > 0.15 && wet < 0.6 && Math.random() < mk * 0.55 * rate) this.puff(p[0], gy + 0.25, p[2], { vx: c.vx * 0.25 + (Math.random() - 0.5) * 2, vz: c.vz * 0.25 + (Math.random() - 0.5) * 2, vy: 0.7, s: 0.45, s1: 2.6, a: 0.30 * mk, c: [0.62, 0.62, 0.64], life: 1.0 + Math.random() * 0.7 });
            if (wet > 0.6 && speed > 16 && Math.random() < (speed / 90) * 0.55 * rate) this.puff(p[0], gy + 0.15, p[2], { vx: c.vx * 0.55 + (Math.random() - 0.5) * 3, vz: c.vz * 0.55 + (Math.random() - 0.5) * 3, vy: 1.0 + speed * 0.018, s: 0.2, s1: 1.5, a: 0.055 + 0.08 * slide, c: [0.5, 0.55, 0.6], life: 0.5, g: -2.4 });
            if ((c.offroad || this.e.theme.sun) && speed > 14 && Math.random() < (c.offroad ? 0.7 : 0.05) * rate) this.puff(p[0], gy + 0.2, p[2], { vx: c.vx * 0.3 + (Math.random() - 0.5) * 2, vz: c.vz * 0.3 + (Math.random() - 0.5) * 2, vy: 1, s: 0.5, s1: 3.2, a: c.offroad ? 0.4 : 0.12, c: race.track.def.theme === "canyon" ? [0.55, 0.37, 0.24] : [0.42, 0.38, 0.32], life: 1.3 });
          }
        });
      }
      if (c.scrape > 0.3 && speed > 8 && d < 90) {
        const s = c.scrapeSide ?? 1;
        for (let k = 0; k < 2; k++) {
          const p = at(0, 0.35 + Math.random() * 0.4, (Math.random() - 0.5) * 4);
          this.spark(p[0] + c.loc.lx * s * 1.05, p[1], p[2] + c.loc.lz * s * 1.05, { vx: c.vx * 0.55 - c.loc.lx * s * Math.random() * 4, vz: c.vz * 0.55 - c.loc.lz * s * Math.random() * 4, vy: 1 + Math.random() * 3, s: 0.025, life: 0.35 });
        }
      }
      // A beaten engine smokes, a dying one burns
      const hp = c.hull / c.maxHull;
      if (hp < 0.45 && d < 110 && Math.random() < (0.5 - hp) * 1.3 * dt * 60 * this.k) {
        const p = at((Math.random() - 0.5) * 0.8, 0.95, box[1] - 1);
        this.puff(p[0], p[1], p[2], { vx: c.vx * 0.72, vz: c.vz * 0.72, vy: 1.6, s: 0.3, s1: 2.0, a: 0.42, c: hp < 0.2 ? [0.05, 0.05, 0.05] : [0.3, 0.3, 0.31], life: 1.1 });
        if (hp < 0.22) this.light.add({ x: p[0], y: p[1], z: p[2], vx: c.vx * 0.85, vy: 1.5, vz: c.vz * 0.85, s: 0.4, s1: 0.15, c: [1, 0.4, 0.08], a: 1.4, life: 0.25, t: 0, r: Math.random() * 6, rv: 1, k: 3 });
      }
      if (c.stun > 0.2 && Math.random() < 0.5 * dt * 60) {
        const p = at((Math.random() - 0.5) * 2, 0.3 + Math.random(), (Math.random() - 0.5) * 4);
        this.spark(p[0], p[1], p[2], { vx: c.vx + (Math.random() - 0.5) * 8, vz: c.vz + (Math.random() - 0.5) * 8, vy: 2, c: [0.9, 0.35, 1], life: 0.2, g: 0 });
      }
    });

    for (const f of this.flashes) {
      f.t += dt;
      const u = 1 - f.t / f.life;
      if (u > 0) lights.push({ x: f.x, y: f.y, z: f.z, r: f.r, color: f.color.map((c) => c * u * u), d: near(f.x, f.z) - 30 });
    }
    this.flashes = this.flashes.filter((f) => f.t < f.life);

    this.discs.geometry.instanceCount = dn;
    this.discs.visible = dn > 0;
    for (const a of [this.dA, this.dB, this.dN]) a.needsUpdate = true;
    this.solid.update(dt);
    this.light.update(dt, extra);
    this.skids.update();
    if (this.rain) this.rain.material.uniforms.uVel.value.set(...(views?.vel ?? [0, 0, 0]));
    lights.sort((a, b) => a.d - b.d);
    spots.sort((a, b) => a.d - b.d);
    this.e.setLights(lights, spots);
  }
}

const UP = { ux: 0, uy: 1, uz: 0 };
const FR = {};
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
