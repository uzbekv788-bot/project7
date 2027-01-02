/** Shared GLSL: lighting, fog, noise. Every material in the game includes these. */
import * as THREE from "three";

export const NPL = 10; // dynamic point lights
export const NSPOT = 4; // headlight cones

const v3 = () => new THREE.Vector3();
/** Uniform objects shared by reference between all materials. */
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color(0, 0, 0) },
  uSH: { value: Array.from({ length: 9 }, v3) },
  uSkyCube: { value: null },
  uEnv: { value: null },
  uEnvMip: { value: 6 },
  uGrid: { value: null },
  uGridBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  uGridGain: { value: 1 },
  uOcc: { value: null },
  uFog: { value: new THREE.Vector4(0, 0, 0, 0.001) },
  uFogSun: { value: new THREE.Vector4(0, 0, 0, 8) },
  uFogY: { value: new THREE.Vector2(0, 0.02) },
  uShN: { value: null },
  uShNM: { value: new THREE.Matrix4() },
  uShF: { value: null },
  uShFM: { value: new THREE.Matrix4() },
  uShOn: { value: 0 },
  uPL: { value: Array.from({ length: NPL }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uPC: { value: Array.from({ length: NPL }, v3) },
  uSpP: { value: Array.from({ length: NSPOT }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uSpD: { value: Array.from({ length: NSPOT }, () => new THREE.Vector3(0, 0, 1)) },
  uWet: { value: 0 },
  uRain: { value: 0 },
};

export const NOISE = /* glsl */ `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 h32(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return .5*vn(p) + .25*vn(p*2.03+17.) + .125*vn(p*4.1+5.) + .0625*vn(p*8.3+9.); }
`;

export const LIGHT = /* glsl */ `
#define PI 3.14159265
#define sat(x) clamp(x, 0., 1.)
uniform float uTime, uEnvMip, uGridGain, uShOn, uWet, uRain;
uniform vec3 uSunDir, uSunColor, uSH[9];
uniform samplerCube uSkyCube, uEnv;
uniform sampler2D uGrid, uOcc;
float gAmb = 1.;
uniform vec4 uGridBox, uFog, uFogSun;
uniform vec2 uFogY;
uniform highp sampler2DShadow uShN, uShF;
uniform mat4 uShNM, uShFM;
uniform vec4 uPL[${NPL}]; uniform vec3 uPC[${NPL}];
uniform vec4 uSpP[${NSPOT}]; uniform vec3 uSpD[${NSPOT}];

vec3 irradiance(vec3 n){
  return max(vec3(0), uSH[0] + uSH[1]*n.y + uSH[2]*n.z + uSH[3]*n.x + uSH[4]*(n.x*n.y) + uSH[5]*(n.y*n.z) + uSH[6]*(3.*n.z*n.z-1.) + uSH[7]*(n.x*n.z) + uSH[8]*(n.x*n.x-n.y*n.y));
}
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-6); }
float vis(float nv, float nl, float a){ float k = (a+1.)*(a+1.)/8.; return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k)); }
vec3 fres(vec3 f0, float c){ float q = 1.-c, w = q*q; return f0 + (1.-f0)*w*w*q; }
vec2 envAB(float r, float nv){ vec4 c = r*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04); float a = min(c.x*c.x, exp2(-9.28*nv))*c.x+c.y; return vec2(-1.04,1.04)*a+c.zw; }

float shadowTap(highp sampler2DShadow m, vec3 p){ return texture(m, p); }
float sunShadow(vec3 P, vec3 N){
  if (uShOn < .5) return 1.;
  vec3 Q = P + N*.06;
  vec4 a = uShNM*vec4(Q,1.);
  vec3 p = a.xyz*.5+.5;
  float f = 1.;
  vec3 pf = (uShFM*vec4(P + N*.5,1.)).xyz*.5+.5;
  if (all(greaterThan(pf, vec3(0))) && all(lessThan(pf, vec3(1)))) {
    vec2 o = .7/vec2(textureSize(uShF,0));
    f = (texture(uShF, pf+vec3(o.x,o.y,-.0012))+texture(uShF, pf+vec3(-o.x,o.y,-.0012))+texture(uShF, pf+vec3(o.x,-o.y,-.0012))+texture(uShF, pf+vec3(-o.x,-o.y,-.0012)))*.25;
  }
  vec2 e = abs(p.xy*2.-1.);
  float edge = max(e.x, e.y);
  if (edge < 1. && p.z < 1.) {
    vec2 o = .9/vec2(textureSize(uShN,0));
    float n = 0.;
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) n += texture(uShN, p+vec3(vec2(x,y)*o,-.0006));
    n /= 9.;
    f = mix(min(n,1.), f, smoothstep(.85,1.,edge));
  }
  return f;
}
vec3 gridLight(vec3 P){
  vec2 q = (P.xz-uGridBox.xy)*uGridBox.zw; vec4 g = texture(uGrid, q);
  float h = P.y-g.a; gAmb = mix(texture(uOcc, q).r, 1., smoothstep(7.5,9.5,h));
  return g.rgb*uGridGain*exp(-max(h,0.)*.10)*smoothstep(-5.,-1.,h);
}
void brdf(vec3 L, vec3 C, vec3 N, vec3 V, vec3 diff, vec3 f0, float a, inout vec3 c){
  float nl = dot(N,L); if (nl<=0.) return;
  vec3 H = normalize(L+V); float nv = abs(dot(N,V))+1e-4;
  c += C*nl*(diff + fres(f0, sat(dot(V,H)))*min(ggx(sat(dot(N,H)),a)*vis(nv,nl,a), 40.)*PI);
}
/** Direct and diffuse light. diff already has metalness taken out. */
vec3 lit(vec3 P, vec3 N, vec3 V, vec3 diff, vec3 f0, float rough, float ao){
  float a = max(rough*rough, .004);
  vec3 g = gridLight(P);
  vec3 c = diff*irradiance(N)*ao*gAmb;
  c += diff*g*mix(.30,1.,sat(N.y*.6+.4))*ao;
  brdf(normalize(vec3(.12,1.,.08)), g*.35, N, V, vec3(0), f0, max(a,.05), c);
  if (uSunColor.r+uSunColor.g+uSunColor.b > 0. && dot(N,uSunDir) > 0.) brdf(uSunDir, uSunColor*sunShadow(P,N), N, V, diff, f0, max(a,.01), c);
  for (int i=0;i<${NPL};i++){
    vec3 d = uPL[i].xyz-P; float r2 = dot(d,d), R = uPL[i].w;
    if (r2 > R*R) continue;
    float w = 1.-r2/(R*R);
    brdf(d/sqrt(r2+.01), uPC[i]*w*w/(r2*.25+1.), N, V, diff, f0, max(a,.03), c);
  }
  for (int i=0;i<${NSPOT};i++){
    if (uSpP[i].w <= 0.) continue;
    vec3 d = P-uSpP[i].xyz; float r = length(d); d /= r;
    float k = dot(d,uSpD[i]);
    if (k < .80 || r > 110.) continue;
    // Low beam: bright centre, sharp cut above the horizon.
    float beam = smoothstep(.84,.985,k)*(.35+.65*smoothstep(.965,.998,k))*(1.-smoothstep(-.005,.030,d.y-uSpD[i].y*.35-.012));
    beam *= uSpP[i].w*smoothstep(110.,40.,r)*smoothstep(.6,4.,r)/(1.+r*r*.0035);
    brdf(-d, vec3(1.,.95,.86)*beam, N, V, diff, f0, max(a,.03), c);
  }
  return c;
}
vec3 envSpec(samplerCube t, vec3 R, vec3 N, vec3 V, vec3 f0, float rough){
  vec2 ab = envAB(rough, sat(dot(N,V)));
  return textureLod(t, R, sqrt(rough)*uEnvMip).rgb*(f0*ab.x+ab.y)*gAmb;
}
vec3 fogged(vec3 c, vec3 P){
  vec3 d = P-cameraPosition; float r = length(d); vec3 v = d/r;
  float h0 = max(cameraPosition.y-uFogY.x,0.), k = uFogY.y;
  float t = abs(v.y*k) < 1e-5 ? r : (1.-exp(-r*v.y*k))/(v.y*k);
  float f = 1.-exp(-uFog.w*exp(-h0*k)*t);
  float s = pow(sat(dot(v,uSunDir)*.5+.5), uFogSun.w);
  return mix(c, uFog.rgb+uFogSun.rgb*s, sat(f));
}
`;

export const VERT = /* glsl */ `
varying vec3 vP; varying vec3 vN;
`;

/** Make a material wired to the shared uniforms. */
export function shader({ vertex, fragment, uniforms = {}, ...rest }) {
  return new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: NOISE + LIGHT + fragment, uniforms: { ...U, ...uniforms }, ...rest });
}

/** Keeps the alpha channel, which marks moving objects for motion blur. */
export const KEEP_ALPHA = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const ADD_ALPHA = { ...KEEP_ALPHA, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
export const PREMULT = { ...KEEP_ALPHA, blendSrc: THREE.OneFactor };
