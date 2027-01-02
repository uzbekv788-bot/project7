import * as THREE from "three";
import { ADD_ALPHA, KEEP_ALPHA, PREMULT, shader } from "./glsl.js";

const loader = new THREE.TextureLoader();
const cache = new Map();
export const pending = [];

/** Load a texture once. Colour maps are converted to linear light by the GPU. */
export function tex(url, { srgb = false, repeat = true, mip = true } = {}) {
  if (cache.has(url)) return cache.get(url);
  let done;
  pending.push(new Promise((r) => (done = r)));
  const t = loader.load(url, done, undefined, () => {
    console.error("texture failed: " + url);
    done();
  });
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (!mip) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  cache.set(url, t);
  return t;
}
const pair = (name) => ({ tC: { value: tex(`assets/tex/${name}_c.jpg`, { srgb: true }) }, tN: { value: tex(`assets/tex/${name}_n.jpg`) } });

const WORLD_VERT = /* glsl */ `
attribute vec4 tint; attribute vec4 aux;
varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA;
void main(){
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix*instanceMatrix;
  #endif
  vec4 p = M*vec4(position,1.); vP = p.xyz; vN = normalize(mat3(M)*normal); vUv = uv; vT = tint; vA = aux;
  gl_Position = projectionMatrix*viewMatrix*p;
}`;

const TBN = /* glsl */ `
vec3 bump(vec3 N, vec3 P, vec2 uv, vec3 n){
  vec3 dx = dFdx(P), dy = dFdy(P); vec2 a = dFdx(uv), b = dFdy(uv);
  vec3 q = cross(dy,N), r = cross(N,dx);
  vec3 T = q*a.x+r*b.x, B = q*a.y+r*b.y;
  float k = inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
  return normalize(T*k*n.x+B*k*n.y+N*n.z);
}
vec3 unpack(vec4 t, float s){ vec2 n = (t.xy*2.-1.)*s; return vec3(n, sqrt(max(1.-dot(n,n),.05))); }
`;

/** Textured surface. tint.rgb multiplies colour; tint.a > 0 makes it glow. */
export function surface(name, { scale = 0.5, rough = 1, metal = 0, bump = 1, gray = 0, lift = 1, double = false } = {}) {
  return shader({
    vertex: WORLD_VERT,
    uniforms: { ...pair(name), uS: { value: new THREE.Vector4(scale, rough, metal, bump) }, uGray: { value: new THREE.Vector2(gray, lift) } },
    side: double ? THREE.DoubleSide : THREE.FrontSide,
    fragment: TBN + /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA;
    uniform sampler2D tC, tN; uniform vec4 uS; uniform vec2 uGray;
    void main(){
      vec2 uv = vUv*uS.x; vec3 V = normalize(cameraPosition-vP), N = normalize(vN); if (!gl_FrontFacing) N = -N;
      vec4 t = texture(tN, uv); vec3 c = texture(tC, uv).rgb;
      c = mix(c, vec3(dot(c,vec3(.3,.5,.2)))*uGray.y, uGray.x);
      c *= mix(.82, 1.12, vn(vP.xz*.11+vP.y*.13))*vT.rgb;
      N = bump(N, vP, uv, unpack(t, uS.w));
      float w = uWet*sat(vN.y*.8+.35), rough = sat(t.b*uS.y); rough = mix(rough, rough*.35, w); c *= 1.-.35*w;
      vec3 f0 = mix(vec3(.04), c, uS.z), o;
      if (vT.a > 0.) o = vT.rgb*vT.a;
      else { o = lit(vP, N, V, c*(1.-uS.z), f0, rough, 1.); o += envSpec(uSkyCube, reflect(-V,N), N, V, f0, rough)*.8; }
      gl_FragColor = vec4(fogged(o, vP), 1.);
    }`,
  });
}

/** Buildings: windows, rooms behind them and their lights are drawn by the shader. aux = seed, floor height, window width, style. */
export function facade({ litShare = 0.35, glow = 1.0, ...o } = {}) {
  return shader({
    vertex: WORLD_VERT,
    uniforms: { ...pair(o.wall ?? "plaster"), uLit: { value: new THREE.Vector2(litShare, glow) } },
    fragment: TBN + /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA;
    uniform sampler2D tC, tN; uniform vec2 uLit;
    void main(){
      vec3 V = normalize(cameraPosition-vP), N = normalize(vN), o;
      vec4 t = texture(tN, vUv*.25); vec3 wall = texture(tC, vUv*.25).rgb*vT.rgb*mix(.7,1.1,vn(vUv*.13));
      if (N.y > .5) { o = lit(vP, N, V, wall*.5, vec3(.03), .8, 1.); gl_FragColor = vec4(fogged(o,vP),1.); return; }
      vec2 sz = floor(vec2(vA.z, vA.y)*50.+.5)/50., g = vUv/sz, id = floor(g), f = fract(g); float st = vA.w, seed = floor(vA.x+.5);
      vec2 px = fwidth(g); float far = smoothstep(.22,.75,max(px.x,px.y));
      vec2 m = st < .5 ? vec2(.035,.06) : st < 1.5 ? vec2(.20,.20) : st < 2.5 ? vec2(.0,.24) : vec2(.10,.10);
      vec2 e = smoothstep(m-px, m+px, f)*smoothstep(m-px, m+px, 1.-f); float win = e.x*e.y;
      if (vUv.y < sz.y*.98) win *= 0.;
      float cover = (1.-2.*m.x)*(1.-2.*m.y);
      vec3 h = h32(id+seed*71.); float fl = h12(vec2(id.y, seed*13.));
      float share = uLit.x*(st < .5 ? (fl > .55 ? 1.9 : .35) : 1.);
      float on = step(h.x, share);
      vec3 warm = mix(vec3(1.,.66,.34), vec3(.78,.88,1.), step(.62, h.y)); if (h.z > .96) warm = vec3(.5,.7,1.)*.8;
      // Room interior seen through the window
      vec3 T = normalize(cross(vec3(0,1,0),N)), r = vec3(dot(-V,T), -V.y, dot(V,N)); r.z = max(r.z,.02);
      vec3 room = vec3(sz, 4.5), p = vec3(f*sz, 0.), rr = vec3(abs(r.x)<1e-3?1e-3:r.x, abs(r.y)<1e-3?1e-3:r.y, r.z), q = (step(0.,rr)*room-p)/rr;
      float k = min(min(q.x,q.y),q.z); vec3 hit = p+rr*k;
      float shade = exp(-length((hit-vec3(room.x*.5,room.y*.95,2.))*vec3(.35,.5,.4)));
      float back = q.z <= min(q.x,q.y) ? 1. : 0.; vec3 wc = mix(vec3(.75), h.zxy*.6+.35, .5);
      vec3 rc = warm*wc*(.25+2.2*shade);
      if (back > .5 && h.z > .5) rc *= smoothstep(room.y*.38,room.y*.44,hit.y) > .5 || fract(hit.x*.42+h.y*3.) > .62 ? 1. : .42;
      if (q.y < min(q.x,q.z)) rc = rr.y > 0. ? warm*(.45+1.7*smoothstep(.16,.10,abs(fract(hit.x*.45)-.5))) : rc*.55;
      float blind = step(1.-f.y, h.z*.55*step(.45,h.y)); rc = mix(rc, warm*vec3(.55,.5,.42), blind);
      vec3 inside = on*rc*(.35+.65*h.y);
      vec3 avg = vec3(.95,.78,.55)*share*.55*(.5+.5*fl);
      vec3 em = mix(inside, avg, far)*mix(win, cover, far)*uLit.y*mix(.55,1.,st < .5 ? .6 : 1.);
      vec3 Ng = normalize(N+(h-.5)*.012); float rough = mix(mix(.75,t.b,.5), .06, mix(win,cover,far));
      vec3 glass = mix(vec3(.012,.016,.020), vT.rgb*.03, .5), alb = mix(wall, glass, mix(win,cover,far));
      vec3 f0 = vec3(mix(.04, st < .5 ? .11 : .07, win));
      o = lit(vP, N, V, alb, f0, max(rough,.12), 1.);
      o += envSpec(uSkyCube, reflect(-V,Ng), Ng, V, f0, rough);
      gl_FragColor = vec4(fogged(o+em, vP), 1.);
    }`,
  });
}

/** Lit signs and screens from a canvas atlas. tint.a is brightness, aux.x a seed for flicker, aux.y scroll speed. */
export function sign(map, { double = false } = {}) {
  return shader({
    vertex: WORLD_VERT,
    side: double ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { tC: { value: map } },
    fragment: /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA; uniform sampler2D tC;
    void main(){
      vec4 c = texture(tC, vUv); if (c.a < .35) discard;
      vec3 V = normalize(cameraPosition-vP), N = normalize(vN); if (!gl_FrontFacing) N = -N;
      float f = vA.x > 0. ? 1.-.75*step(.93, vn(vec2(uTime*9., vA.x*37.))) : 1.;
      vec3 o = c.rgb*c.rgb*vT.rgb*vT.a*f;
      o += lit(vP, N, V, c.rgb*.35*vT.rgb, vec3(.04), .5, 1.)+envSpec(uSkyCube, reflect(-V,N), N, V, vec3(.04), .25)*.5;
      gl_FragColor = vec4(fogged(o, vP), 1.);
    }`,
  });
}

/** Trees and bushes on crossed cards. aux.x sways, aux.y is the card's own shade. */
export function plants() {
  const m = shader({
    side: THREE.DoubleSide,
    uniforms: { tC: { value: tex("assets/tex/plants_c.webp", { srgb: true, repeat: false }) }, tN: { value: tex("assets/tex/plants_n.jpg", { repeat: false }) } },
    vertex: /* glsl */ `
    attribute vec4 tint; attribute vec4 aux; uniform float uTime;
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA;
    void main(){ vec3 p = (modelMatrix*vec4(position,1.)).xyz;
      float s = aux.x*(sin(uTime*1.7+p.x*.21+p.z*.17)+.5*sin(uTime*3.9+p.x*.7)); p.x += s*.05; p.z += s*.035;
      vP = p; vN = normal; vUv = uv; vT = tint; vA = aux; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragment: /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA; uniform sampler2D tC, tN;
    void main(){
      vec4 c = texture(tC, vUv); vec2 sz = vec2(textureSize(tC,0)); float lod = log2(max(length(dFdx(vUv*sz)),length(dFdy(vUv*sz)))+1e-4);
      if (c.a*(1.+max(0.,lod)*.14) < .5) discard;
      vec3 V = normalize(cameraPosition-vP), G = normalize(vN), T = normalize(cross(vec3(0,1,0),G)), n = texture(tN,vUv).xyz*2.-1.;
      if (!gl_FrontFacing) { G = -G; T = -T; n.x = -n.x; }
      vec3 N = normalize(T*n.x+vec3(0,1,0)*(n.y+.35)+G*max(n.z,.15));
      vec3 a = c.rgb*c.rgb*vT.rgb*1.25+c.rgb*vT.rgb*.12; float ao = mix(.35,1.,sat(vA.y));
      vec3 o = lit(vP, N, V, a, vec3(.03), .75, ao);
      float th = sat(dot(-V,uSunDir)); o += a*uSunColor*sunShadow(vP,N)*(.06+.30*th*th*th);
      gl_FragColor = vec4(fogged(o, vP), 1.);
    }`,
  });
  return m;
}

/** Ground: flat cover, a second cover by noise, rock on slopes. aux.x forces rock, aux.y forces the second cover. */
export function terrain({ flat, second, rock, tint = [1, 1, 1], rockTint = [1, 1, 1], rockScale = 0.1, scale = 0.25, mix: mixAmount = 0.5, strata = 0 }) {
  const a = pair(flat);
  const b = pair(second);
  const c = pair(rock);
  return shader({
    vertex: WORLD_VERT,
    uniforms: { tA: a.tC, tAn: a.tN, tB: b.tC, tBn: b.tN, tR: c.tC, tRn: c.tN, uTA: { value: new THREE.Vector3(...tint) }, uTR: { value: new THREE.Vector3(...rockTint) }, uS: { value: new THREE.Vector4(scale, rockScale, mixAmount, strata) } },
    fragment: TBN + /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA;
    uniform sampler2D tA, tAn, tB, tBn, tR, tRn; uniform vec3 uTA, uTR; uniform vec4 uS;
    vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture(t,p.zy).rgb*w.x+texture(t,p.xz).rgb*w.y+texture(t,p.xy).rgb*w.z; }
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition-vP), G = N;
      vec2 uv = vP.xz*uS.x; float q = fbm(vP.xz*.035), q2 = vn(vP.xz*.5);
      vec3 ca = mix(texture(tA,uv).rgb, texture(tA,uv*.23+.3).rgb, .45)*uTA, cb = mix(texture(tB,uv*.9).rgb, texture(tB,uv*.21).rgb, .4)*uTA;
      vec4 na = texture(tAn,uv), nb = texture(tBn,uv*.9);
      float s2 = sat(smoothstep(uS.z-.12, uS.z+.12, q+.25*(q2-.5))+vA.y);
      vec3 c = mix(ca,cb,s2); vec3 n = unpack(mix(na,nb,s2), 1.); float rough = mix(na.b,nb.b,s2);
      vec3 nf = normalize(vec3(n.x,0.,-n.y)+N*max(n.z,.3));
      float rk = sat(smoothstep(.80,.62,N.y+(q2-.5)*.16)+vA.x);
      if (rk > .01) {
        vec3 w = pow(abs(G),vec3(4.)); w /= w.x+w.y+w.z; vec3 p = vP*uS.y;
        vec3 cr = mix(tri(tR,p,w), tri(tR,p*.27+.4,w), .45)*uTR;
        if (uS.w > 0.) { float b = vn(vec2(vP.y*.42+fbm(vP.xz*.02)*9., 3.)); cr *= mix(1., mix(.62,1.28,b), uS.w); }
        vec3 t1 = texture(tRn,p.zy).xyz*2.-1., t2 = texture(tRn,p.xz).xyz*2.-1., t3 = texture(tRn,p.xy).xyz*2.-1.;
        vec3 nr = normalize(G+vec3(0.,t1.y,t1.x)*w.x+vec3(t2.x,0.,-t2.y)*w.y+vec3(t3.x,t3.y,0.)*w.z);
        c = mix(c,cr,rk); nf = normalize(mix(nf,nr,rk)); rough = mix(rough,.85,rk);
      }
      c *= vT.rgb*mix(.75,1.2,q);
      float wet = uWet*sat(N.y); rough = mix(rough,rough*.5,wet); c *= 1.-.35*wet;
      vec3 o = lit(vP, nf, V, c, vec3(.035), max(rough,.3), 1.);
      gl_FragColor = vec4(fogged(o, vP), 1.);
    }`,
  });
}

/**
 * The road. uv = (distance along, distance to the left); aux = half width, racing line offset, curvature, light patch seed.
 * Wet tarmac reflects the image drawn so far by marching through its depth.
 */
export function road(name, { tint = [1, 1, 1], lines = [0.85, 0.85, 0.82], lanes = 3, curbs = 1, dust = 0, length = 1000, scale = 0.22 } = {}) {
  const d = pair("road2");
  return shader({
    vertex: WORLD_VERT,
    uniforms: {
      ...pair(name), tC2: d.tC, tN2: d.tN, uTint: { value: new THREE.Vector3(...tint) }, uLine: { value: new THREE.Vector3(...lines) }, uOpt: { value: new THREE.Vector4(lanes, curbs, dust, length) }, uScl: { value: scale },
      uScene: { value: null }, uVP: { value: new THREE.Matrix4() }, uSsr: { value: 1 }, uMir: { value: 1 },
    },
    fragment: TBN + /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA;
    uniform sampler2D tC, tN, tC2, tN2, uScene; uniform vec3 uTint, uLine; uniform vec4 uOpt; uniform float uScl, uSsr, uMir; uniform mat4 uVP;
    float bar(float x, float c, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(x-c)); }
    float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
    vec4 march(vec3 P, vec3 R, float rough){
      float t = .25, dt = .35, hitT = -1., prev = 0.; float j = ign(gl_FragCoord.xy);
      t += dt*j;
      for (int i=0;i<30;i++){
        vec4 c = uVP*vec4(P+R*t,1.); if (c.w <= .1) break; vec2 uv = c.xy/c.w*.5+.5;
        if (uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break;
        float z = textureLod(uScene, uv, 0.).a, d = c.w-z;
        if (d > 0. && d < dt*1.6+.6+c.w*.02) { hitT = t; break; }
        prev = t; t += dt; dt *= 1.19;
      }
      if (hitT < 0.) return vec4(0);
      float a = prev, b = hitT; vec2 uv;
      for (int i=0;i<5;i++){ float m = (a+b)*.5; vec4 c = uVP*vec4(P+R*m,1.); uv = c.xy/c.w*.5+.5; if (c.w > textureLod(uScene,uv,0.).a) b = m; else a = m; }
      float lod = clamp(log2(1.+rough*b*26./max(1.,length(P-cameraPosition)*.22)), 0., 5.);
      vec2 e = smoothstep(vec2(0),vec2(.09,.05),uv)*smoothstep(vec2(0),vec2(.09,.16),1.-uv);
      vec3 s = textureLod(uScene, uv, lod).rgb*.5+textureLod(uScene, uv+vec2(0.,.008*rough*8.), lod+.7).rgb*.5;
      return vec4(s, e.x*e.y*smoothstep(120.,70.,b));
    }
    void main(){
      float s = vUv.x, d = vUv.y, hw = vA.x, px = fwidth(d)+1e-4; vec3 V = normalize(cameraPosition-vP), N0 = normalize(vN);
      vec2 uv = vP.xz*uScl, uw = vP.xz;
      float q = fbm(uw*.06), q1 = vn(uw*.9), q3 = vn(vec2(s*.035, d*.5+40.));
      vec3 c = mix(texture(tC,uv).rgb, texture(tC,uv*.31+.2).rgb, .4); vec4 t = mix(texture(tN,uv), texture(tN,uv*.31+.2), .3);
      float patchy = smoothstep(.74,.78,vn(vec2(floor(s*.06)*3.7, floor(d*.28)*1.9)))*.8+smoothstep(.55,.75,q)*.5;
      c = mix(c, texture(tC2,uv*.9).rgb, sat(patchy)*.5); t = mix(t, texture(tN2,uv*.9), sat(patchy)*.5);
      c *= uTint*mix(.72,1.12,q)*mix(.9,1.06,q1);
      // Rubber laid down along the racing line
      float rl = exp(-pow((d-vA.y)/2.3,2.))*mix(.6,1.,q3); float tr = exp(-pow((abs(d-vA.y)-.8)/.42,2.));
      c *= 1.-.28*rl-.16*tr*rl; float rough = t.b*mix(1.,.86,rl);
      rough = mix(max(rough,.80), rough, uWet); // dry tarmac scatters the sun
      // Paint
      float edge = bar(abs(d), hw-.45, .09, px), L = uOpt.w, paint = edge; float aw = 2.*hw/uOpt.x;
      float ld = abs(fract(d/aw+.5*mod(uOpt.x,2.)+.5)-.5)*aw; float inner = step(abs(d), hw-aw*.5);
      float per = 12., ds = fract(s/per)*per; paint = max(paint, (1.-smoothstep(.075-px,.075+px,ld))*step(ds,4.2)*inner);
      float fs = min(s, L-s), sg = s < L*.5 ? s : s-L;
      if (fs < 60.) { // start line and grid boxes
        float ck = mod(floor(sg/.9)+floor((d+20.)/.9),2.); float inL = step(abs(sg),1.8)*step(abs(d),hw-.5); paint = mix(paint, ck, inL);
        for (int i=0;i<12;i++){ float gs = -9.-float(i)*6.4+2.9, gd = (mod(float(i),2.)>.5?-1.:1.)*min(hw*.45,4.); vec2 b = abs(vec2(sg-gs+.6, d-gd)); paint = max(paint, step(abs(sg-gs),.08)*step(b.y,1.25)+step(abs(b.y-1.25),.07)*step(0.,gs-sg)*step(gs-sg,1.4)); }
      }
      float wear = smoothstep(.18,.62,vn(uw*3.1)*.6+q*.6); paint *= mix(.35,1.,wear)*(1.-.45*rl);
      c = mix(c, uLine*.72, sat(paint)*.92); rough = mix(rough,.55,sat(paint)*.6);
      // Kerbs in the bends, gutter beyond the edge line
      float cu = uOpt.y*smoothstep(.0055,.0085,abs(vA.z))*smoothstep(hw-.02-px,hw+.02,abs(d))*(1.-smoothstep(hw+1.05,hw+1.1,abs(d)));
      float cs = step(.5, fract(s/2.6)); c = mix(c, mix(vec3(.55,.045,.035),vec3(.62),cs)*mix(.6,1.,q1), cu);
      float gut = smoothstep(hw-.2,hw+1.2,abs(d)); c *= 1.-.25*gut*(1.-cu);
      c = mix(c, vec3(.36,.24,.15)*mix(.7,1.2,q1), uOpt.z*sat(gut*.9+smoothstep(.45,.75,q)*.35-rl*.5));
      vec3 N = bump(N0, vP, uv, unpack(t, mix(1.1,.9,rl)));
      // Water: film on the tarmac, puddles in the low spots
      float pud = uWet*smoothstep(.50,.66, q*.62+vn(uw*.23+7.)*.42+gut*.10-rl*.13-tr*.04), film = uWet*mix(.92,.7,rl*.5);
      c *= mix(1.,.42,max(film,pud)); rough = mix(rough, mix(.17,.25,q1), film); rough = mix(rough, .035, pud);
      vec3 Nw = N0;
      if (uRain > 0.) for (int k=0;k<2;k++){ vec2 rp = uw*(2.1+float(k)*1.3), ri = floor(rp), rf = fract(rp)-.5; vec2 o = h22(ri+float(k)*19.); float ph = fract(uTime*(1.1+o.x*.5)+o.y); vec2 rr = rf-(o-.5)*.5; float rd = length(rr), w = sin((rd-ph*.5)*55.)*exp(-abs(rd-ph*.5)*26.)*(1.-ph); Nw.xz += rr/(rd+.01)*w*.10*uRain; }
      N = normalize(mix(mix(N,N0,film*.55), normalize(Nw), pud));
      vec3 f0 = vec3(mix(mix(.016,.04,uWet),.028,pud)), R = reflect(-V, normalize(mix(N0,N,mix(.35,1.,pud)*.6))); R.y = abs(R.y);
      vec3 o = lit(vP, N, V, c, f0, max(rough,.09), 1.);
      vec3 env = textureLod(uEnv, R, sqrt(rough)*uEnvMip*.9).rgb; vec2 ab = envAB(rough, sat(dot(N,V)));
      if (uSsr > .5 && rough < .6) { vec4 h = march(vP, normalize(R), rough); env = mix(env, h.rgb, h.a); }
      o += env*(f0*ab.x+ab.y)*mix(.55,1.7,uWet)*uMir;
      gl_FragColor = vec4(fogged(o, vP), 1.);
    }`,
  });
}

export function sky(map, { dir }) {
  const m = shader({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { tC: { value: map }, uSky: { value: new THREE.Vector4(1, 0, 1, 0) }, uTintA: { value: new THREE.Vector3(1, 1, 1) }, uTintB: { value: new THREE.Vector3(0, 0, 0) }, uStars: { value: 0 }, uDisc: { value: new THREE.Vector3(...dir) } },
    vertex: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww*vec4(1,1,.99999,1); }`,
    fragment: /* glsl */ `
    varying vec3 vD; uniform sampler2D tC; uniform vec4 uSky; uniform vec3 uTintA, uTintB; uniform float uStars;
    vec3 skyColor(vec3 d){
      float u = atan(d.x,d.z)/(2.*PI)+.5+uSky.y, v = acos(clamp(d.y,-1.,1.))/PI/(1126./2048.);
      vec3 c = texture(tC, vec2(fract(u), 1.-min(v,.905))).rgb; c = pow(c,vec3(2.2)); c = c/max(1.-c,.06);
      float l = dot(c,vec3(.3,.5,.2)); c = mix(c, vec3(l)*vec3(1.05,1.,.9), smoothstep(3.,9.,l)); c = mix(vec3(l),c,uSky.z)*uSky.x*uTintA;
      c += uTintB*exp(-max(d.y,0.)*6.)*(.55+.45*vn(vec2(atan(d.x,d.z)*5.,1.)));
      return c; }
    void main(){
      vec3 d = normalize(vD), c = skyColor(d);
      if (uStars > 0. && d.y > .02) { vec3 q = d*260.; vec2 g = vec2(atan(d.x,d.z)*170.,d.y*230.); vec2 i = floor(g); float h = h12(i); vec2 o = fract(g)-.5; c += uStars*step(.985,h)*smoothstep(.22,.0,length(o))*(.4+.6*h12(i+3.))*smoothstep(.02,.3,d.y); }
      vec3 f = uFog.rgb+uFogSun.rgb*pow(sat(dot(d,uSunDir)*.5+.5),uFogSun.w);
      c = mix(c, f, exp(-max(d.y+.005,0.)*uSky.w)*step(.001,uSky.w));
      float sd = dot(d, uSunDir); if (uSunColor.r > 0.) c += uSunColor*(smoothstep(.99982,.99990,sd)*9.+pow(sat(sd),2600.)*1.1+pow(sat(sd),190.)*.09);
      gl_FragColor = vec4(min(c,vec3(80.)),1.);
    }`,
  });
  return m;
}

export function water({ color = [0.01, 0.03, 0.04], size = 1 } = {}) {
  return shader({
    vertex: WORLD_VERT,
    uniforms: { uCol: { value: new THREE.Vector3(...color) }, uSz: { value: size } },
    fragment: /* glsl */ `
    varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT, vA; uniform vec3 uCol; uniform float uSz;
    float wv(vec2 p){ float t = uTime; return vn(p*.11+t*.10)*1.6+vn(p*.31-vec2(t*.22,t*.1))*.7+vn(p*.9+vec2(t*.5,-t*.3))*.28+vn(p*2.3-vec2(t*.6,t*.9))*.11; }
    void main(){
      vec3 V = normalize(cameraPosition-vP); vec2 p = vP.xz; float r = length(cameraPosition-vP), e = .12+r*.004;
      float a = wv(p), b = wv(p+vec2(e,0)), c = wv(p+vec2(0,e)); float k = uSz*.55/(1.+r*.0035);
      vec3 N = normalize(vec3((a-b)/e*k, 1., (a-c)/e*k)); vec3 R = reflect(-V,N); R.y = abs(R.y);
      vec3 f0 = vec3(.02); float rough = mix(.06,.22,sat(r/500.));
      vec3 o = lit(vP, N, V, uCol, f0, rough, 1.)+textureLod(uSkyCube,R,rough*uEnvMip*1.5).rgb*fres(f0, sat(dot(N,V)));
      o += uCol*irradiance(vec3(0,1,0))*smoothstep(1.55,2.3,a)*2.;
      gl_FragColor = vec4(fogged(o,vP),1.);
    }`,
  });
}

/* ------------------------------------------------------------------ cars ---------------------------------- */

const CAR_VERT = /* glsl */ `
attribute vec2 mm; uniform float uDent;
varying vec3 vP, vN, vO, vON; flat out float vM; varying float vAO;
float hh(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){
  vec3 q = position;
  #ifndef USE_INSTANCING
  if (uDent > 0.) { vec3 g = q*3.1; float n = hh(g)*.6+hh(g*2.3)*.4; float ends = smoothstep(.9,2.2,abs(q.z))+.35*smoothstep(.6,.9,abs(q.x)); q -= normal*uDent*n*ends*.13; q.y -= uDent*.03*n*ends; }
  #endif
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix*instanceMatrix;
  #endif
  vec4 p = M*vec4(q,1.); vP = p.xyz; vN = normalize(mat3(M)*normal); vO = position; vON = normal; vM = mm.x; vAO = mm.y/255.;
  gl_Position = projectionMatrix*viewMatrix*p;
}`;

const CAR_FRAG = /* glsl */ `
varying vec3 vP, vN, vO, vON; flat in float vM; varying float vAO;
uniform vec3 uPaint, uPaint2; uniform vec4 uLook; uniform vec4 uLamp; uniform float uMask, uFlash, uDirt, uDent; uniform vec3 uGlow;
// uLook: metallic share, flakes, livery, unused. uLamp: head, tail, brake, indicator.
uniform vec2 uPlate;
const int DIG[10] = int[10](31599,29850,29671,31207,18925,31183,31695,18727,31727,31215);
float hexa(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x),2.)*.5; p = abs(fract(p)-.5); return abs(max(p.x*1.5+p.y,p.y*2.)-1.); }
void main(){
  int id = int(vM+.5); vec3 N = normalize(vN), V = normalize(cameraPosition-vP); if (!gl_FrontFacing) N = -N;
  vec3 c = vec3(.02), em = vec3(0); float rough = .5, metal = 0., coat = 0., ao = vAO;
  float dist = length(cameraPosition-vP);
  if (id == 0 || id == 15) {
    vec3 a = uPaint; float x = abs(vO.x);
    if (uLook.z > .5) {
      float up = step(.25, vON.y), w = fwidth(x)+1e-4, s = 0.;
      if (uLook.z < 1.5) s = smoothstep(.10-w,.10+w,x)*(1.-smoothstep(.30-w,.30+w,x))*step(.12,vON.y+.25*step(1.2,abs(vO.z)));
      else if (uLook.z < 2.5) { float k = vO.y-.42-.12*vO.z, kw = fwidth(k)+1e-4; s = (1.-smoothstep(-kw,kw,k))+(1.-smoothstep(.012-kw,.012+kw,abs(k-.045))); }
      else if (uLook.z < 3.5) { float k = vO.z*.8+vO.y*1.1, f = fract(k*1.6), kw = fwidth(k*1.6)+1e-4; s = step(-1.,-abs(vO.z+.5))*smoothstep(.72-kw,.72+kw,f)*step(.3,abs(vON.x)); }
      else s = smoothstep(.34-w,.34+w,x+.05*vO.z)*up;
      a = mix(a, uPaint2, sat(s));
    }
    if (id == 15) a = uPaint2;
    float fl = h12(floor(vO.xy*900.+vO.z*1300.)); float near = smoothstep(5.,1.5,dist);
    c = a*(1.+uLook.y*near*(fl-.5)*.35); metal = uLook.x; rough = .34; coat = 1.;
    float fn = 1.-sat(dot(N,V)); c *= mix(1., .62, fn*fn*metal);
  }
  else if (id == 2) { c = vec3(.011); rough = .13; coat = .6; }
  else if (id == 3) { c = vec3(.024); rough = .62; }
  else if (id == 4) { vec2 q = (abs(vON.y)>.6 ? vO.xz : abs(vON.x)>.6 ? vO.zy : vO.xy)*170.; float w = step(.5,fract((floor(q.x)+floor(q.y))*.25)), f = smoothstep(4.5,1.5,dist); c = vec3(mix(.020,mix(.013,.030,w),f)); rough = .3; metal = .25; coat = 1.; }
  else if (id == 5) { c = vec3(.78); rough = .12; metal = 1.; }
  else if (id == 6) { c = vec3(.5); em = vec3(.92,.96,1.)*(1.5+13.*uLamp.x); }
  else if (id == 7) { c = vec3(.35,.01,.01); em = vec3(1.,.020,.008)*(.6+6.5*uLamp.y+26.*uLamp.z); }
  else if (id == 8) { vec2 q = (abs(vON.x)>.6 ? vO.zy : abs(vON.y)>.6 ? vO.xz : vO.xy); float h = hexa(q*26.), f = smoothstep(13.,4.,dist); float m = smoothstep(.16,.30,h); c = vec3(mix(.008,mix(.030,.0015,m),f)); rough = .4; ao *= mix(.8,mix(1.,.15,m),f); }
  else if (id == 9) { c = vec3(.004); rough = .9; ao *= .6; }
  else if (id == 25) { float f = smoothstep(2.,9.,dist); c = mix(vec3(.004), uPaint*.5, f); rough = mix(.9,.4,f); ao *= mix(.6,1.,f); } // panel gaps melt into the paint far away
  else if (id == 10) { c = vec3(.018); rough = .75; }
  else if (id == 11) { c = vec3(.045,.047,.052); rough = .22; metal = .9; em = vec3(.7,.8,1.)*.05*uLamp.x; }
  else if (id == 12) { c = vec3(.3); rough = .05; coat = 1.; em = vec3(1.,.97,.90)*(.5+34.*uLamp.x*pow(sat(dot(N,V)),3.)); }
  else if (id == 13) { c = vec3(.6,.2,.01); em = vec3(1.,.35,.02)*(.25+5.*uLamp.w); }
  else if (id == 14) { c = vec3(.0085); rough = .95; }
  else if (id == 16) { // number plate: five digits on a dark ground
    vec2 q = vec2(vON.z < 0. ? vO.x : -vO.x, vO.y-uPlate.x)/vec2(.066,.066); c = vec3(.016,.018,.022); rough = .35;
    float n = floor(q.x+2.5), f = smoothstep(11.,5.,dist); vec2 g = vec2(fract(q.x+.5)*4.-.5, (q.y+.5)*5.);
    if (n >= 0. && n < 5. && g.x > 0. && g.x < 3. && g.y > 0. && g.y < 5.) { int k = int(h12(vec2(n,uPlate.y))*9.99); int bits = DIG[k]; int i = int(g.x)+3*(4-int(g.y)); c = mix(c, vec3(.58,.56,.47), float((bits>>i)&1)*f); } }
  else if (id == 17) { c = vec3(.75,.28,.005); rough = .35; coat = .5; }
  else if (id == 18) { c = vec3(.42); metal = 1.; rough = .34; }
  else if (id == 19) { c = uLook.w > .5 ? vec3(.55,.56,.58) : vec3(.050); rough = .26; metal = .9; coat = .4; }
  else if (id == 20) { c = vec3(.7); rough = .2; }
  else if (id == 22) { c = vec3(.022); rough = .85; }
  else if (id == 23) { c = vec3(.9); metal = 1.; rough = .02; }
  else if (id == 24) { c = vec3(.10,.002,.002); rough = .08; coat = 1.; em = vec3(1.,.02,.01)*(.05+.5*uLamp.y+2.*uLamp.z); }
  // Road dirt climbs up the sills; scars show on a beaten body
  float low = smoothstep(.75,.15,vO.y)*smoothstep(.35,.75,fbm(vO.zy*7.+vO.x)); float d = uDirt*low;
  if (uDent > .05) { float sc = smoothstep(.68-.25*uDent,.80,fbm(vO.zy*vec2(3.,11.)+vO.x*4.))*uDent; d = max(d, sc*.8); if (id == 0) { c = mix(c, vec3(.10), sc*.8); metal = mix(metal,.6,sc*.6); } }
  c = mix(c, vec3(.05,.042,.034), d*.7); rough = mix(rough,.8,d*.7); coat *= 1.-d*.9;
  vec3 f0 = mix(vec3(.04),c,metal), R = reflect(-V,N), o;
  float aos = sat(pow(ao,1.5)+.05);
  o = lit(vP, N, V, c*(1.-metal), f0, rough, ao);
  o += envSpec(uEnv, R, N, V, f0, rough)*aos;
  if (coat > 0.) {
    float nv = sat(dot(N,V)), F = (.075+.925*pow(1.-nv,5.))*coat; o *= .88-F*.7;
    vec3 e = textureLod(uEnv, R, .0).rgb; o += e*F*sat(aos*1.3-.1);
    vec3 k = vec3(0); if (dot(N,uSunDir) > 0. && uSunColor.r > 0.) brdf(uSunDir, uSunColor*sunShadow(vP,N), N, V, vec3(0), vec3(.04), .02, k);
    vec3 g = gridLight(vP); brdf(normalize(vec3(.2,1.,.1)), g, N, V, vec3(0), vec3(.04), .03, k); o += k*coat*ao;
  }
  o += em+uGlow*(.15+.85*pow(1.-sat(dot(N,V)),2.))+vec3(1.4)*uFlash;
  gl_FragColor = vec4(fogged(o,vP), uMask);
}`;

/** Uniforms of one car; the body, glass and wheels share them. */
export function carUniforms() {
  return {
    uPaint: { value: new THREE.Color(0.5, 0.02, 0.02) }, uPaint2: { value: new THREE.Color(0.9, 0.9, 0.9) }, uLook: { value: new THREE.Vector4(0.35, 1, 0, 0) }, uLamp: { value: new THREE.Vector4(1, 1, 0, 0) },
    uMask: { value: 1 }, uFlash: { value: 0 }, uDirt: { value: 0.3 }, uDent: { value: 0 }, uPlate: { value: new THREE.Vector2(0.5, 1) }, uGlow: { value: new THREE.Vector3() }, uFadeA: { value: 1 },
  };
}
export const carPaint = (uniforms) => shader({ vertex: CAR_VERT, fragment: CAR_FRAG, uniforms, side: THREE.DoubleSide });
export const carGlass = (uniforms) =>
  shader({
    vertex: CAR_VERT, uniforms, transparent: true, depthWrite: false, ...PREMULT,
    fragment: /* glsl */ `
    varying vec3 vP, vN, vO, vON; flat in float vM; varying float vAO; uniform float uDent; uniform vec4 uLamp;
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition-vP); bool lamp = vM > 20.5; float nv = sat(dot(N,V));
      float F = .04+.96*pow(1.-nv,5.); vec3 o = textureLod(uEnv, reflect(-V,N), .0).rgb*F; vec3 k = vec3(0);
      if (dot(N,uSunDir) > 0. && uSunColor.r > 0.) brdf(uSunDir, uSunColor*sunShadow(vP,N), N, V, vec3(0), vec3(.04), .015, k);
      brdf(normalize(vec3(.2,1.,.1)), gridLight(vP), N, V, vec3(0), vec3(.04), .03, k); o += k;
      float a = lamp ? F+.04 : mix(.80,1.,F); if (!lamp) o += vec3(.004,.005,.006)*irradiance(N);
      if (uDent > .45 && !lamp) { float cr = smoothstep(.03,.0,abs(fract(fbm(vO.zy*6.+vO.x*3.)*7.)-.5))*smoothstep(.45,1.,uDent); o += vec3(.25)*cr*irradiance(N); a = max(a,cr*.5); }
      gl_FragColor = vec4(fogged(o,vP)*1., a);
    }`,
  });

/** Writes only depth, for sun shadows. */
export const depthOnly = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `void main(){ mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix*instanceMatrix;
  #endif
  gl_Position = projectionMatrix*viewMatrix*M*vec4(position,1.); }`, fragmentShader: `void main(){ gl_FragColor = vec4(1.); }`, colorWrite: false });
export const depthCards = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tC: { value: tex("assets/tex/plants_c.webp", { srgb: true, repeat: false }) } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 vUv; uniform sampler2D tC; void main(){ if (texture(tC,vUv).a < .4) discard; gl_FragColor = vec4(1.); }`, colorWrite: false });
export { ADD_ALPHA, KEEP_ALPHA, PREMULT };

/** Soft glow around lamps, larger in wet air. Positions and colours are instanced. */
export function halos(list, { size = 5, gain = 0.5 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const c = new THREE.Color();
  g.setAttribute("at", new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => [l.x, l.y, l.z, l.size])), 4));
  g.setAttribute("col", new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => (c.set(l.color), [c.r, c.g, c.b]))), 3));
  g.instanceCount = list.length;
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, ...ADD_ALPHA,
    uniforms: { uH: { value: new THREE.Vector2(size, gain) } },
    vertex: `attribute vec4 at; attribute vec3 col; uniform vec2 uH; varying vec2 vQ; varying vec3 vC;
      void main(){ vec4 v = viewMatrix*vec4(at.xyz,1.); float r = -v.z; v.xyz *= 1.-min(.5,1.2/max(r,1.)); v.xy += position.xy*uH.x*at.w*(.55+min(r,120.)*.012); vQ = position.xy; vC = col*uH.y*smoothstep(2.,10.,r)*exp(-r*.0035); gl_Position = projectionMatrix*v; }`,
    fragment: `varying vec2 vQ; varying vec3 vC; void main(){ float r = length(vQ); if (r > 1.) discard; float a = pow(1.-r,4.)*.55+3.*exp(-r*r*260.); gl_FragColor = vec4(vC*a, 0.); }`,
  }));
  m.frustumCulled = false;
  return m;
}
