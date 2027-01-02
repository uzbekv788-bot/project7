import * as THREE from "three";
import { NPL, NSPOT, U } from "./glsl.js";
import { depthCards, depthOnly, halos, pending, sky, tex } from "./materials.js";
import { Post } from "./post.js";
import { SUN_U, THEMES } from "./themes.js";

/** Picture quality. scale: share of screen pixels, probe: reflection map size, shadow: sun shadow map size. */
export const QUALITY = {
  low: { scale: 0.7, probe: 64, shadow: 1024, far: 2048, bloom: true, blur: false, fxaa: true, ssr: false, lod: 0.5, faces: 1, particles: 0.5 },
  medium: { scale: 0.85, probe: 96, shadow: 1536, far: 2048, bloom: true, blur: true, fxaa: true, ssr: true, lod: 0.8, faces: 1, particles: 0.8 },
  high: { scale: 1, probe: 160, shadow: 2048, far: 4096, bloom: true, blur: true, fxaa: true, ssr: true, lod: 1, faces: 1, particles: 1 },
  ultra: { scale: 1.3, probe: 256, shadow: 3072, far: 4096, bloom: true, blur: true, fxaa: true, ssr: true, lod: 1.6, faces: 2, particles: 1.3 },
};

export class Engine {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: "high-performance" }));
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    this.post = new Post(r);
    this.cars = new THREE.Scene();
    this.glass = new THREE.Scene();
    this.fx = new THREE.Scene();
    this.under = new THREE.Scene();
    for (const s of [this.cars, this.glass, this.fx, this.under]) s.matrixWorldAutoUpdate = true;
    this.skyScene = new THREE.Scene();
    this.lights = [];
    this.look = { uExp: 1, bloom: 0.15, blur: 1, uVig: 0.3, uSat: 1, uCon: 0.2, uFade: 0, uHit: 0, uCA: 0.006, uLift: new THREE.Vector3(), uGain: new THREE.Vector3(1, 1, 1), uFlash: new THREE.Vector3() };
    this.dyn = 1;
    this.depthMat = depthOnly();
    // Stands in wherever there is no sun map yet.
    this.blank = this.#shadowMap(4);
    r.setRenderTarget(this.blank);
    r.clear(true, true, false);
    r.setRenderTarget(null);
    this.setQuality("high");
  }

  setQuality(name) {
    this.qName = name;
    const q = (this.q = QUALITY[name]);
    Object.assign(this.post.opts, { bloom: q.bloom, blur: q.blur, fxaa: q.fxaa, ssr: q.ssr });
    this.probe?.renderTarget.dispose();
    const rt = new THREE.WebGLCubeRenderTarget(q.probe, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.probe = new THREE.CubeCamera(0.4, 900, rt);
    this.probe.coordinateSystem = this.r.coordinateSystem;
    this.probe.updateCoordinateSystem();
    U.uEnvMip.value = Math.log2(q.probe) - 1.4;
    this.face = 0;
    this.near?.dispose();
    this.near = this.#shadowMap(q.shadow);
    U.uShN.value = this.blank.depthTexture; // Until the first pass has filled it.
    if (this.world) this.#bakeSun();
    if (this.world) this.probeAll(this.probeAt ?? new THREE.Vector3(0, 2, 0));
  }

  #shadowMap(size) {
    const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
    const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare;
    d.minFilter = d.magFilter = THREE.LinearFilter;
    t.depthTexture = d;
    return t;
  }

  /** Show a world in its mood. */
  setWorld(world, themeName) {
    this.world = world;
    const T = (this.theme = THEMES[themeName]);
    const map = tex(`assets/sky/${themeName}.jpg`, { repeat: true, mip: false });
    map.wrapT = THREE.ClampToEdgeWrapping;
    this.skyScene.clear();
    const dir = [0, 1, 0];
    let turn = T.sky[1];
    if (T.sun) {
      const el = (T.sun.height * Math.PI) / 180;
      const a = T.sun.turn;
      U.uSunDir.value.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
      U.uSunColor.value.setRGB(...T.sun.color);
      turn = SUN_U[themeName][0] - (a / (2 * Math.PI) + 0.5);
    } else {
      U.uSunColor.value.setRGB(0, 0, 0);
      const f = T.sunFake ?? [0, 1];
      U.uSunDir.value.set(Math.sin(f[0]), f[1], Math.cos(f[0])).normalize();
    }
    const m = sky(map, { dir });
    m.uniforms.uSky.value.set(T.sky[0], turn, T.sky[2], T.sky[3]);
    m.uniforms.uTintA.value.set(...T.skyTint);
    m.uniforms.uTintB.value.set(...T.horizon);
    m.uniforms.uStars.value = T.stars;
    this.skyMat = m;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), m);
    ball.frustumCulled = false;
    this.skyScene.add(ball);

    if (this.halo) this.fx.remove(this.halo);
    this.halo = T.halo && world.lamps?.length ? halos(world.lamps, { size: T.halo[0], gain: T.halo[1] }) : null;
    if (this.halo) this.fx.add(this.halo);

    U.uFog.value.set(...T.fog, T.density);
    U.uFogSun.value.set(...T.fogSun);
    U.uFogY.value.set(...T.fogY);
    U.uWet.value = T.wet;
    U.uRain.value = T.rain;
    U.uGridGain.value = T.grid;
    U.uGrid.value = world.gridTex;
    U.uOcc.value = world.occTex;
    U.uGridBox.value.copy(world.grid.box);
    Object.assign(this.look, { uExp: T.look.uExp, bloom: T.look.bloom, uSat: T.look.uSat, uCon: T.look.uCon, uVig: T.look.uVig });
    this.look.uLift.set(...T.look.uLift);
    this.look.uGain.set(...T.look.uGain);
  }

  /** Once textures have arrived: measure sky light, bake the far shadow, fill the reflection maps. */
  async prepare(at) {
    await Promise.all(pending);
    const T = this.theme;
    this.#skyLight(this.skyMat.uniforms.tC.value.image, T);
    const size = 128;
    this.skyCube?.renderTarget.dispose();
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.skyCube = new THREE.CubeCamera(0.1, 100, rt);
    this.skyCube.coordinateSystem = this.r.coordinateSystem;
    this.skyCube.updateCoordinateSystem();
    this.skyCube.updateMatrixWorld(true);
    for (let f = 0; f < 6; f++) {
      this.r.setRenderTarget(rt, f);
      this.r.clear();
      this.r.render(this.skyScene, this.skyCube.children[f]);
    }
    U.uSkyCube.value = rt.texture;
    this.#bakeSun();
    this.probeAll(at);
  }

  /** Project the sky onto nine harmonics: soft light from every side for the price of a few multiplications. */
  #skyLight(img, T) {
    const [w, h] = [64, 36];
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    const sh = Array.from({ length: 9 }, () => [0, 0, 0]);
    const turn = this.skyMat.uniforms.uSky.value.y;
    const add = (d, col, sr) => {
      const B = [0.282095, 0.488603 * d[1], 0.488603 * d[2], 0.488603 * d[0], 1.092548 * d[0] * d[1], 1.092548 * d[1] * d[2], 0.315392 * (3 * d[2] * d[2] - 1), 1.092548 * d[0] * d[2], 0.546274 * (d[0] * d[0] - d[1] * d[1])];
      for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) sh[i][k] += col[k] * B[i] * sr;
    };
    const rows = 64;
    for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
      const th = ((y + 0.5) / rows) * Math.PI;
      const ph = ((x + 0.5) / w - 0.5 - turn) * 2 * Math.PI;
      const d = [Math.sin(ph) * Math.sin(th), Math.cos(th), Math.cos(ph) * Math.sin(th)];
      const sr = ((2 * Math.PI) / w) * (Math.PI / rows) * Math.sin(th);
      let col;
      if (d[1] > 0) {
        const v = Math.min(h - 1, Math.floor((th / Math.PI / (1126 / 2048)) * h));
        const o = (v * w + x) * 4;
        col = [0, 1, 2].map((k) => {
          const q = Math.pow(px[o + k] / 255, 2.2);
          return Math.min(q / Math.max(1 - q, 0.02), 12);
        });
        const l = col[0] * 0.3 + col[1] * 0.5 + col[2] * 0.2;
        col = col.map((q, k) => (l + (q - l) * T.sky[2]) * T.sky[0] * T.skyTint[k] + T.horizon[k] * Math.exp(-d[1] * 6) + T.amb[k]);
      } else col = T.ground.map((q, k) => q + T.amb[k] * 0.5);
      add(d, col, sr);
    }
    // Cosine lobe over pi, folded into the basis constants used by the shader
    const A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25];
    const K = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274];
    sh.forEach((v, i) => U.uSH.value[i].set(...v.map((q) => Math.max(-50, q * A[i] * K[i]))));
  }

  /** Depth of the whole place as the sun sees it, drawn once. */
  #bakeSun() {
    const on = !!this.theme?.sun;
    U.uShOn.value = on ? 1 : 0;
    U.uShN.value = U.uShF.value = this.blank.depthTexture;
    if (!on) return;
    this.far?.dispose();
    this.far = this.#shadowMap(this.q.far);
    const g = this.world.grid;
    const [w, h] = [(g.w * g.res) / 2, (g.h * g.res) / 2];
    const R = Math.hypot(w, h) * 0.93;
    const c = new THREE.Vector3(g.x0 + w, 20, g.z0 + h);
    const cam = new THREE.OrthographicCamera(-R, R, R, -R, 1, 2600);
    cam.position.copy(c).addScaledVector(U.uSunDir.value, 1300);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    this.#depthPass(this.far, cam, [this.world.scene, this.world.roadScene]);
    U.uShF.value = this.far.depthTexture;
    U.uShFM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }

  #depthPass(target, cam, scenes) {
    const r = this.r;
    r.setRenderTarget(target);
    r.clear(true, true, false);
    this.cardMat ??= depthCards();
    for (const s of scenes) {
      const undo = [];
      s.traverseVisible((m) => {
        if (!m.isMesh) return;
        undo.push([m, m.material, m.visible]);
        if (m.material.uniforms?.uSz || m.userData.noShadow) m.visible = false;
        m.material = m.material.uniforms?.tC?.value?.image?.src?.includes("plants") ? this.cardMat : this.depthMat;
      });
      r.render(s, cam);
      for (const [m, mat, v] of undo) {
        m.material = mat;
        m.visible = v;
      }
    }
  }

  #sunNear(cam) {
    if (!this.theme.sun) return;
    const R = 46;
    const f = new THREE.Vector3();
    cam.getWorldDirection(f);
    f.y = 0;
    f.normalize();
    const c = cam.position.clone().addScaledVector(f, R * 0.82);
    const o = (this.orthoN ??= new THREE.OrthographicCamera(-R, R, R, -R, 1, 420));
    o.position.copy(c).addScaledVector(U.uSunDir.value, 210);
    o.lookAt(c);
    o.updateMatrixWorld(true);
    // Move in whole texels so that edges do not crawl
    const t = (2 * R) / this.q.shadow;
    const v = c.clone().applyMatrix4(o.matrixWorldInverse);
    const dx = v.x - Math.round(v.x / t) * t;
    const q = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 0);
    const p = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 1);
    const wx = o.position.dot(q);
    const wy = o.position.dot(p);
    o.position.addScaledVector(q, Math.round(wx / t) * t - wx + dx * 0).addScaledVector(p, Math.round(wy / t) * t - wy);
    o.updateMatrixWorld(true);
    U.uShN.value = this.blank.depthTexture;
    this.#depthPass(this.near, o, [this.world.scene, this.cars]);
    U.uShN.value = this.near.depthTexture;
    U.uShNM.value.multiplyMatrices(o.projectionMatrix, o.matrixWorldInverse);
  }

  #probeFace(f) {
    const cam = this.probe.children[f];
    const r = this.r;
    U.uEnv.value = U.uSkyCube.value;
    const ssr = this.world.roadMat.uniforms.uSsr;
    const keep = ssr.value;
    ssr.value = 0;
    r.setRenderTarget(this.probe.renderTarget, f);
    r.clear();
    r.render(this.skyScene, cam);
    r.render(this.world.scene, cam);
    r.render(this.world.roadScene, cam);
    ssr.value = keep;
    U.uEnv.value = this.probe.renderTarget.texture;
  }

  probeAll(at) {
    this.probeAt = at.clone();
    this.probe.position.copy(at);
    this.probe.updateMatrixWorld(true);
    for (let f = 0; f < 6; f++) this.#probeFace(f);
  }

  /** Brightest dynamic lights this frame: { x, y, z, r, color: [r, g, b] }. */
  setLights(list, spots) {
    for (let i = 0; i < NPL; i++) {
      const l = list[i];
      if (l) {
        U.uPL.value[i].set(l.x, l.y, l.z, l.r);
        U.uPC.value[i].set(...l.color);
      } else U.uPL.value[i].set(0, -9999, 0, 1);
    }
    for (let i = 0; i < NSPOT; i++) {
      const s = spots[i];
      if (s) {
        U.uSpP.value[i].set(s.x, s.y, s.z, s.power * this.theme.head);
        U.uSpD.value[i].set(s.dx, s.dy, s.dz);
      } else U.uSpP.value[i].w = 0;
    }
  }

  /** Draw views: [{ camera, focus, rect: [x, y, w, h] in 0..1, look }]. */
  render(views, dt) {
    const r = this.r;
    r.info.reset();
    U.uTime.value = (U.uTime.value + dt) % 3600;
    const el = r.domElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(el.clientWidth * dpr);
    const H = Math.round(el.clientHeight * dpr);
    if (el.width !== W || el.height !== H) r.setSize(W, H, false);
    const k = this.q.scale * this.dyn * (dpr > 1.3 ? 0.8 : 1);
    views.forEach((v, n) => {
      const [x, y, w, h] = v.rect ?? [0, 0, 1, 1];
      const rect = [Math.round(x * W), Math.round(y * H), Math.round(w * W), Math.round(h * H)];
      this.post.resize(Math.max(64, Math.round(rect[2] * k)), Math.max(64, Math.round(rect[3] * k)));
      const cam = v.camera;
      cam.aspect = rect[2] / rect[3];
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      if (this.world && v.focus && n === 0) {
        this.probe.position.copy(v.focus);
        this.probe.updateMatrixWorld(true);
        for (let q = 0; q < this.q.faces; q++) this.#probeFace((this.face = (this.face + 1) % 6));
      }
      this.#sunNear(cam);
      const t = this.post.hdr;
      r.setRenderTarget(t);
      r.clear(true, true, false);
      r.render(this.skyScene, cam);
      r.render(this.cars, cam);
      r.render(this.world.scene, cam);
      const rd = this.world.roadMat.uniforms;
      if (this.q.ssr && this.theme.wet > 0.05) {
        this.post.snapshot(cam);
        rd.uScene.value = this.post.copy.texture;
        rd.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        rd.uSsr.value = 1;
      } else rd.uSsr.value = 0;
      r.setRenderTarget(t);
      r.render(this.world.roadScene, cam);
      r.render(this.under, cam);
      r.render(this.glass, cam);
      r.render(this.fx, cam);
      r.setRenderTarget(null);
      if (n === 0) {
        r.setViewport(0, 0, W, H);
      }
      r.setViewport(...rect);
      r.setScissor(...rect);
      r.setScissorTest(views.length > 1);
      this.post.finish(cam, { ...this.look, ...v.look }, rect, dt);
      r.setScissorTest(false);
    });
  }
}
