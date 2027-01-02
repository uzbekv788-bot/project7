import * as THREE from "three";
import { shader, KEEP_ALPHA } from "./glsl.js";
import { carGlass, carPaint, carUniforms, pending } from "./materials.js";

const models = new Map();

/** Read a car made by tools/cars/build.py: a base64 string holding a header and raw arrays. */
export function loadCar(id) {
  if (models.has(id)) return models.get(id);
  const p = fetch(`assets/cars/${id}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`car ${id}: ${r.status}`);
      return r.json();
    })
    .then((text) => {
      const raw = atob(text);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const buf = bytes.buffer;
      const n = new DataView(buf).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
      const base = 4 + n;
      const geo = {};
      for (const [name, e] of Object.entries(head.parts)) {
        const g = new THREE.BufferGeometry();
        const q = new Int16Array(buf, base + e.p, e.verts * 3);
        const pos = new Float32Array(q.length);
        for (let i = 0; i < q.length; i++) pos[i] = q[i] * e.scale;
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(buf, base + e.n, e.verts * 3), 3, true));
        g.setAttribute("mm", new THREE.BufferAttribute(new Uint8Array(buf, base + e.m, e.verts * 2), 2, false));
        g.setIndex(new THREE.BufferAttribute(e.big ? new Uint32Array(buf, base + e.i, e.tris * 3) : new Uint16Array(buf, base + e.i, e.tris * 3), 1));
        g.computeBoundingSphere();
        geo[name] = g;
      }
      // Height of the number plate, for its digits
      const [q, mm] = [geo.body.attributes.position, geo.body.attributes.mm];
      let [lo, hi] = [9, -9];
      for (let i = 0; i < q.count; i++) if (mm.getX(i) === 16) [lo, hi] = [Math.min(lo, q.getY(i)), Math.max(hi, q.getY(i))];
      return { ...head, geo, plate: (lo + hi) / 2 };
    });
  models.set(id, p);
  pending.push(p.then(() => {}));
  return p;
}

const blob = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobMat = (size) => shader({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...KEEP_ALPHA,
  vertex: `varying vec2 vQ; varying vec3 vP; uniform vec2 uSize; void main(){ vQ = position.xz*(uSize+1.3); vec4 p = modelMatrix*vec4(vQ.x,.02,vQ.y,1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`,
  uniforms: { uSize: { value: size }, uA: { value: 1 } },
  fragment: `varying vec2 vQ; varying vec3 vP; uniform vec2 uSize; uniform float uA;
    void main(){ vec2 q = abs(vQ)-uSize*.5+.32; float d = length(max(q,0.))+min(max(q.x,q.y),0.)-.32; gl_FragColor = vec4(0.,0.,0., uA*.92*smoothstep(.34,-.42,d)); }`,
});

/** The visible car: body in three levels of detail, glass, spinning wheels and a contact shadow. */
export class CarView {
  constructor(model, { paint, paint2 = "#e8e8ea", metal = 0.35, livery = 0, rim = 0 } = {}) {
    this.model = model;
    this.u = carUniforms();
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.glass = new THREE.Group();
    this.glass.matrixAutoUpdate = false;
    const mat = carPaint(this.u);
    const gl = carGlass(this.u);
    this.mat = mat;
    this.lods = ["body", "body1", "body2"].map((k) => this.#mesh(model.geo[k], mat, this.group));
    this.glassLods = ["glass", "glass1", "glass2"].map((k) => this.#mesh(model.geo[k], gl, this.glass));
    this.glassLods.forEach((m) => (m.renderOrder = 2));
    this.wheels = [];
    for (const k of ["wf", "wr"]) {
      const inst = (g) => {
        const m = new THREE.InstancedMesh(g, mat, 2);
        m.frustumCulled = false;
        this.group.add(m);
        return m;
      };
      this.wheels.push({ hi: inst(model.geo[k]), lo: inst(model.geo[k + "_lo"]), cal: inst(model.geo[k + "s"]) });
    }
    this.shadow = new THREE.Mesh(blob, blobMat(new THREE.Vector2(model.box[2] * 2, model.box[1] - model.box[0])));
    this.shadow.matrixAutoUpdate = false;
    this.shadow.renderOrder = -5;
    this.u.uPlate.value.set(model.plate, Math.floor(Math.random() * 900));
    this.setLook({ paint, paint2, metal, livery, rim });
    this.setLod(0);
  }

  #mesh(g, mat, parent) {
    const m = new THREE.Mesh(g, mat);
    m.matrixAutoUpdate = false;
    parent.add(m);
    return m;
  }

  setLook({ paint, paint2, metal, livery, rim }) {
    if (paint) this.u.uPaint.value.set(paint);
    if (paint2) this.u.uPaint2.value.set(paint2);
    const l = this.u.uLook.value;
    if (metal != null) l.x = metal;
    if (livery != null) l.z = livery;
    if (rim != null) l.w = rim;
  }

  setLod(i) {
    this.lod = i;
    this.lods.forEach((m, k) => (m.visible = k === i));
    this.glassLods.forEach((m, k) => (m.visible = k === i));
    for (const w of this.wheels) {
      w.hi.visible = w.cal.visible = i === 0;
      w.lo.visible = i > 0;
    }
  }

  /** Pose from simulation state. */
  pose({ x, y, z, yaw, up, roll = 0, pitch = 0, heave = 0, steer = 0, wheel = 0, tumble = 0 }) {
    const f = T1.set(Math.sin(yaw), 0, Math.cos(yaw));
    const u = T2.set(up.x, up.y, up.z).normalize();
    f.addScaledVector(u, -f.dot(u)).normalize();
    const l = T3.crossVectors(u, f);
    const G = M0.makeBasis(l, u, f).setPosition(x, y, z);
    // The body leans on its springs; the wheels stay on the ground.
    E.set(pitch + tumble * 0.7, 0, roll + tumble, "XYZ");
    this.group.matrix.copy(G);
    this.glass.matrix.copy(G);
    M1.makeRotationFromEuler(E).setPosition(0, heave + Math.abs(Math.sin(tumble)) * 0.8, 0);
    for (const m of this.lods) m.matrix.copy(M1);
    for (const m of this.glassLods) m.matrix.copy(M1);
    this.model.hubs.forEach((h, i) => {
      const w = this.wheels[i];
      for (const s of [0, 1]) {
        const a = (i === 0 ? steer : 0) + (s ? Math.PI : 0);
        M2.makeRotationY(a).setPosition(s ? -h[0] : h[0], h[1], h[2]);
        if (tumble) M2.premultiply(M1);
        w.cal.setMatrixAt(s, M2);
        M2.multiply(M3.makeRotationX(s ? -wheel : wheel));
        w.hi.setMatrixAt(s, M2);
        w.lo.setMatrixAt(s, M2);
      }
      for (const k of ["hi", "lo", "cal"]) w[k].instanceMatrix.needsUpdate = true;
    });
    this.group.matrixWorldNeedsUpdate = this.glass.matrixWorldNeedsUpdate = true;
  }

  poseShadow(ground, x, z, yaw, up, lift) {
    const f = T1.set(Math.sin(yaw), 0, Math.cos(yaw));
    const u = T2.set(up.x, up.y, up.z).normalize();
    f.addScaledVector(u, -f.dot(u)).normalize();
    this.shadow.matrix.makeBasis(T3.crossVectors(u, f), u, f).setPosition(x, ground + 0.015, z);
    this.shadow.matrixWorldNeedsUpdate = true;
    this.shadow.material.uniforms.uA.value = Math.max(0, 1 - lift * 0.5);
  }

  dispose() {
    this.mat.dispose();
    this.shadow.material.dispose();
    for (const w of this.wheels) for (const k of ["hi", "lo", "cal"]) w[k].dispose();
  }
}

const T1 = new THREE.Vector3();
const T2 = new THREE.Vector3();
const T3 = new THREE.Vector3();
const M0 = new THREE.Matrix4();
const M1 = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const M3 = new THREE.Matrix4();
const E = new THREE.Euler();
