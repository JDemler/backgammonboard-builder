// three.js viewer for the backgammon board model (see model.js for the coordinate conventions).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pinPolys, tailPolys, position, wallProfile } from './model.js';

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const AX_UVW = [0, 1, 2]; // polygon in (u, v), extruded along w
const AX_WVU = [2, 1, 0]; // polygon in (w, v), extruded along u
const AX_XZY = [0, 2, 1]; // polygon in (x, z) (plan view), extruded along y
const BIG = 1e6;

// ------------------------------------------------------------ 2D polygon helpers

function signedArea(P) {
  let a = 0;
  for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

function clipHalf(P, axis, val, keepGreater) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const A = P[i], B = P[(i + 1) % P.length];
    const ina = keepGreater ? A[axis] >= val : A[axis] <= val;
    const inb = keepGreater ? B[axis] >= val : B[axis] <= val;
    if (ina) out.push(A);
    if (ina !== inb) {
      const f = (val - A[axis]) / (B[axis] - A[axis]);
      out.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]);
    }
  }
  return out;
}

function clipBox(P, x0, x1, y0, y1) {
  let q = P;
  q = clipHalf(q, 0, x0, true); q = clipHalf(q, 0, x1, false);
  q = clipHalf(q, 1, y0, true); q = clipHalf(q, 1, y1, false);
  return q;
}

function cleanPoly(P) {
  const out = [];
  for (const p of P) {
    const l = out[out.length - 1];
    if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1e-6) out.push(p);
  }
  while (out.length > 1 && Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) <= 1e-6) out.pop();
  return out;
}

const isOddPermutation = (a) => {
  let inv = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) inv++;
  return inv % 2 === 1;
};

// ------------------------------------------------------------ prism geometry builder

/** Collects extruded polygons (prisms) as flat-shaded triangles in a local frame. */
class PrismBuilder {
  constructor() { this.v = []; }

  /** Extrude polygon `poly` (optionally with `holes`) in the (a, b) plane from c0 to c1. */
  prism(poly, c0, c1, axes, holes = []) {
    if (!poly || c1 - c0 < 1e-6) return this;
    let P = cleanPoly(poly);
    if (P.length < 3) return this;
    const A = signedArea(P);
    if (Math.abs(A) < 1e-6) return this;
    if (A < 0) P = P.slice().reverse();                       // outer ring counter-clockwise
    const Hs = holes.map(cleanPoly).filter((h) => h.length >= 3 && Math.abs(signedArea(h)) > 1e-6)
      .map((h) => (signedArea(h) > 0 ? h.slice().reverse() : h)); // holes clockwise
    const all = P.concat(...Hs);
    const odd = isOddPermutation(axes);
    const at = (a, b, c) => { const o = [0, 0, 0]; o[axes[0]] = a; o[axes[1]] = b; o[axes[2]] = c; return o; };
    const tri = (p, q, r) => (odd ? this.v.push(p, r, q) : this.v.push(p, q, r));
    const v2 = (ring) => ring.map(([a, b]) => new THREE.Vector2(a, b));
    const faces = THREE.ShapeUtils.triangulateShape(v2(P), Hs.map(v2));
    for (let [i, j, l] of faces) {
      if (signedArea([all[i], all[j], all[l]]) < 0) [j, l] = [l, j];
      const a = all[i], b = all[j], c = all[l];
      tri(at(a[0], a[1], c1), at(b[0], b[1], c1), at(c[0], c[1], c1));
      tri(at(a[0], a[1], c0), at(c[0], c[1], c0), at(b[0], b[1], c0));
    }
    // Side walls: with CCW outer / CW holes, "right of the edge" is always outside the solid.
    for (const ring of [P, ...Hs]) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        tri(at(a[0], a[1], c0), at(b[0], b[1], c0), at(b[0], b[1], c1));
        tri(at(a[0], a[1], c0), at(b[0], b[1], c1), at(a[0], a[1], c1));
      }
    }
    return this;
  }

  box(x0, x1, y0, y1, z0, z1) {
    return this.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, AX_UVW);
  }

  /** A convex planar polygon (3D points), wound so that its normal points along `n`. */
  face(pts, n) {
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[0], b = pts[i], c = pts[i + 1];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (N[0] * n[0] + N[1] * n[1] + N[2] * n[2] >= 0) this.v.push(a, b, c); else this.v.push(a, c, b);
    }
    return this;
  }

  /**
   * Build a BufferGeometry. UVs are box-projected in the local frame with the wood grain running
   * along local axis `grain`; end-grain faces get a darker vertex colour.
   */
  geometry({ matrix = null, grain = 0, uvOff = [0, 0], endTint = 0.6, endScale = 1 / 60 } = {}) {
    const T = this.v, n = T.length;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    const nm = new THREE.Matrix3();
    if (matrix) nm.getNormalMatrix(matrix);
    const p = new THREE.Vector3(), nv = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      const A = T[i], B = T[i + 1], C = T[i + 2];
      const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const ab = N.map(Math.abs);
      const d = ab[0] >= ab[1] && ab[0] >= ab[2] ? 0 : ab[1] >= ab[2] ? 1 : 2;
      let ia, ib, c, su, sv;
      if (d === grain) { [ia, ib] = [0, 1, 2].filter((q) => q !== d); c = endTint; su = endScale; sv = endScale; }
      else { ia = grain; ib = 3 - d - grain; c = 1; su = 1 / 250; sv = 1 / 60; }
      nv.set(N[0], N[1], N[2]).normalize();
      if (matrix) nv.applyMatrix3(nm).normalize();
      for (let j = 0; j < 3; j++) {
        const P = T[i + j], o = i + j;
        p.set(P[0], P[1], P[2]);
        if (matrix) p.applyMatrix4(matrix);
        pos[o * 3] = p.x; pos[o * 3 + 1] = p.y; pos[o * 3 + 2] = p.z;
        nor[o * 3] = nv.x; nor[o * 3 + 1] = nv.y; nor[o * 3 + 2] = nv.z;
        uv[o * 2] = P[ia] * su + uvOff[0]; uv[o * 2 + 1] = P[ib] * sv + uvOff[1];
        col[o * 3] = c; col[o * 3 + 1] = c * 0.96; col[o * 3 + 2] = c * 0.92;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    return geo;
  }
}

/** One wall in its own (u, v, w) frame: body + dovetails, with the bottom joint (grooves / step) cut out. */
function buildWall(D, wall) {
  const { t, h } = D, zone = D.joint.zone;
  const bands = D.joint.wall.map(([v0, v1, wm]) => [v0, v1, Math.max(0.05, Math.min(t, wm))]);
  const len = wall.len;
  const B = new PrismBuilder();
  // Pieces reaching into the joint zone are split into height bands; each band keeps only w ∈ [0, wMax].
  const bandsUV = (poly, w0, w1) => { // poly in (u, v), extruded along w
    for (const [v0, v1, wm] of bands) B.prism(clipBox(poly, -BIG, BIG, v0, v1), w0, Math.min(w1, wm), AX_UVW);
    B.prism(clipBox(poly, -BIG, BIG, zone, BIG), w0, w1, AX_UVW);
  };
  const bandsWV = (poly, u0, u1) => { // poly in (w, v), extruded along u
    for (const [v0, v1, wm] of bands) B.prism(clipBox(poly, -BIG, wm, v0, v1), u0, u1, AX_WVU);
    B.prism(clipBox(poly, -BIG, BIG, zone, BIG), u0, u1, AX_WVU);
  };

  // Single closed solids wherever possible (no internal faces → clean section caps).
  const minV = (poly) => Math.min(...poly.map((q) => q[1]));
  B.prism(wallProfile(D, [[t, h], [0, h]]), t, len - t, AX_WVU);
  for (const end of [0, 1]) {
    if (wall.joint === 'tail') {
      const uEnd = end ? len : 0, uBase = end ? len - t : t;
      const polys = D.dt.valid ? tailPolys(D, uEnd, uBase) : [[[uEnd, 0], [uBase, 0], [uBase, h], [uEnd, h]]];
      for (const poly of polys) {
        if (minV(poly) >= zone - 1e-9) B.prism(poly, 0, t, AX_UVW);
        else bandsUV(poly, 0, t);
      }
    } else {
      const u0 = end ? len - t : 0;
      pinPolys(D).forEach((poly, i) => {
        const top = Math.min(poly[2][1], poly[3][1]);
        if (i === 0 && top > zone + 1e-6) { // bottom half-pin with the joint notch
          B.prism(wallProfile(D, [poly[2], poly[3]]), u0, u0 + t, AX_WVU);
        } else if (minV(poly) >= zone - 1e-9) B.prism(poly, u0, u0 + t, AX_WVU);
        else bandsWV(poly, u0, u0 + t);
      });
    }
  }
  return B;
}

/**
 * Bottom panel as one closed solid: a stack of horizontal bands, each inset from the box's outer
 * faces by its own amount (the edge profile of the joint), joined by horizontal rings.
 */
function buildPanel(D) {
  const { tb, W, L } = D, bands = D.joint.panel;
  const B = new PrismBuilder();
  const Q = (d) => [d, W - d, d, L - d]; // [x0, x1, z0, z1]
  const rect = (q, y) => [[q[0], y, q[2]], [q[1], y, q[2]], [q[1], y, q[3]], [q[0], y, q[3]]];
  const sides = (q, y0, y1) => {
    const [x0, x1, z0, z1] = q;
    B.face([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0]);
    B.face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
    B.face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]);
    B.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
  };
  const ring = (qa, qb, y, ny) => {
    const A = rect(qa, y), C = rect(qb, y);
    for (let i = 0; i < 4; i++) B.face([A[i], A[(i + 1) % 4], C[(i + 1) % 4], C[i]], [0, ny, 0]);
  };
  B.face(rect(Q(bands[0][2]), 0), [0, -1, 0]);
  B.face(rect(Q(bands.at(-1)[2]), tb), [0, 1, 0]);
  bands.forEach(([y0, y1, d], i) => {
    sides(Q(d), y0, y1);
    const next = bands[i + 1];
    // narrower band above → this band's top shows (groove floor); wider → its underside (groove ceiling)
    if (next && Math.abs(next[2] - d) > 1e-9) ring(Q(d), Q(next[2]), y1, next[2] > d ? 1 : -1);
  });
  return B;
}

/** Point cut-outs of one tray in plan view (x, z), kept clear of the felt edge and of each other. */
function pointTriangles(D, which) {
  const { t, L } = D, hb = D.pointBase / 2, mid = L / 2;
  return D.points.filter((q) => q.tray === which).map((pt) => {
    const near = pt.row === 'near';
    const zb = near ? Math.min(pt.zBase, L - t - 0.5) : Math.max(pt.zBase, t + 0.5);
    const zt = near ? Math.max(pt.zTip, mid + 0.3) : Math.min(pt.zTip, mid - 0.3);
    return { fill: pt.fill, tri: [[pt.xc - hb, zb], [pt.xc + hb, zb], [pt.xc, zt]] };
  });
}

// ------------------------------------------------------------ procedural textures

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise with integer periods px, py. */
function makeNoise(seed, px, py) {
  const rnd = mulberry32(seed);
  const g = Array.from({ length: px * py }, rnd);
  const at = (i, j) => g[(((j % py) + py) % py) * px + (((i % px) + px) % px)];
  const sm = (x) => x * x * (3 - 2 * x);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

function woodTexture() {
  const w = 1024, h = 256;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
  const n1 = makeNoise(3, 4, 4), n2 = makeNoise(11, 64, 8), n3 = makeNoise(5, 256, 64);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x / w, ny = y / h;
      const warp = n1(nx * 4, ny * 4) * 1.2 + n2(nx * 64, ny * 8) * 0.15;
      const ring = Math.sin((ny * 22 + warp) * Math.PI * 2);
      const fine = Math.sin((ny * 90 + warp * 3) * Math.PI * 2);
      const v = 0.84 + 0.055 * ring + 0.02 * fine + 0.05 * (n3(nx * 256, ny * 64) - 0.5);
      const o = (y * w + x) * 4;
      img.data[o] = 255 * Math.min(1, v * 1.02);
      img.data[o + 1] = 255 * Math.min(1, v);
      img.data[o + 2] = 255 * Math.min(1, v * 0.97);
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function feltTexture() {
  const s = 256;
  const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  const rnd = mulberry32(9), n = makeNoise(21, 32, 32);
  for (let i = 0; i < s * s; i++) {
    const x = i % s, y = Math.floor(i / s);
    const v = 0.9 + 0.06 * (n(x / 8, y / 8) - 0.5) + 0.08 * (rnd() - 0.5);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255 * v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ------------------------------------------------------------ dice & doubling cube

const PIPS = {
  1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
};
// BoxGeometry face order: +x, -x, +y, -y, +z, -z
const DIE_FACES = [3, 4, 1, 6, 2, 5];
const CUBE_FACES = [2, 4, 64, 32, 8, 16];

function faceTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  draw(c.getContext('2d'));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const dieFace = (n, bg, pip) => faceTexture((g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.fillStyle = pip;
  for (const [x, y] of PIPS[n]) { g.beginPath(); g.arc(x * 128, y * 128, 11, 0, Math.PI * 2); g.fill(); }
});
const cubeFace = (n) => faceTexture((g) => {
  g.fillStyle = '#f3eee2'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1d1a17';
  g.font = 'bold 56px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 68);
});

/** Rotation that brings face `value` to the top (+y), plus a little yaw so it looks placed by hand. */
function faceUp(faces, value, yawDeg) {
  const i = faces.indexOf(value);
  const e = [[0, 0, Math.PI / 2], [0, 0, -Math.PI / 2], [0, 0, 0], [Math.PI, 0, 0], [-Math.PI / 2, 0, 0], [Math.PI / 2, 0, 0]][i] ?? [0, 0, 0];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...e));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yawDeg)).multiply(q);
}

// ------------------------------------------------------------ viewer

export class Viewer {
  constructor(el, { onViewChange } = {}) {
    this.el = el;
    this.onViewChange = onViewChange;
    this.view = { open: 180, explode: 0, section: false, sectionPos: 0.5, checkers: true, off: { white: 0, black: 0 } };
    this.explodables = [];
    this.gameGroups = [];

    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0xe9e5de);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(35, 1, 10, 20000);
    this.camera.position.set(200, 900, 900);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.5;
    this.controls.addEventListener('start', () => { this.camAnim = null; });

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-500, 1200, 700);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -700, right: 700, top: 700, bottom: -700, near: 100, far: 3500 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.4;
    scene.add(sun);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ color: 0xe2dcd2, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), BIG);
    const clip = [this.clipPlane];
    const wood = woodTexture(), feltTex = feltTexture();
    this.mats = {
      wood: new THREE.MeshStandardMaterial({ map: wood, vertexColors: true, roughness: 0.5, clippingPlanes: clip }),
      panel: new THREE.MeshStandardMaterial({ map: wood, vertexColors: true, roughness: 0.65, clippingPlanes: clip }),
      felt: new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1, clippingPlanes: clip }),
      pointA: new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1, clippingPlanes: clip }),
      pointB: new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1, clippingPlanes: clip }),
      brass: new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.9, roughness: 0.3, clippingPlanes: clip }),
      white: new THREE.MeshStandardMaterial({ color: 0xf1e9d6, roughness: 0.35, clippingPlanes: clip }),
      black: new THREE.MeshStandardMaterial({ color: 0x2b201b, roughness: 0.35, clippingPlanes: clip }),
    };
    // Section caps: every solid also renders its back faces in a flat, darker colour. Looking into a
    // clipped solid you see those back faces, which reads as a filled cut surface. The negative
    // polygon offset lets a cap win against a touching part's face lying in the same plane.
    this.caps = {};
    for (const key of ['wood', 'strip', 'panel', 'felt', 'pointA', 'pointB', 'brass', 'white', 'black']) {
      this.caps[key] = new THREE.MeshBasicMaterial({
        side: THREE.BackSide, clippingPlanes: clip, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
      });
    }

    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    this._last = performance.now();
    renderer.setAnimationLoop((now) => this._tick(now));
  }

  resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setModel(D) {
    this.D = D;
    const { p } = D;
    this.mats.wood.color.set(p.woodColor);
    this.mats.panel.color.set(p.woodColor);
    this.mats.felt.color.set(p.feltColor);
    this.mats.pointA.color.set(p.pointColorA);
    this.mats.pointB.color.set(p.pointColorB);
    // Same wood everywhere, so the section caps use different shades to tell walls, strips and bottom apart.
    const shade = { strip: 0.38, panel: 0.3 };
    for (const [key, cap] of Object.entries(this.caps)) {
      cap.color.copy(this.mats[key === 'strip' ? 'wood' : key].color).multiplyScalar(shade[key] ?? 0.5);
    }

    if (this.board) {
      this.scene.remove(this.board);
      this.board.traverse((o) => o.geometry?.dispose());
    }
    this.explodables = [];
    this.gameGroups = [];
    this.storedGroup = null;
    this.checkerGeo = this._checkerGeometry(p.checkerDia, p.checkerT);

    const board = new THREE.Group();
    board.position.z = -D.L / 2;
    const pivot = new THREE.Group();          // the hinge axis: outer top edge of both hinge walls
    pivot.position.set(0, D.H, 0);
    const mirror = new THREE.Group();          // tray B = mirror image of tray A
    mirror.scale.x = -1;
    mirror.position.y = -D.H;
    mirror.add(this._tray(D, 'B'));
    pivot.add(mirror);
    board.add(this._tray(D, 'A'), pivot);
    this.board = board;
    this.pivot = pivot;
    this.scene.add(board);
    this._fillGame();
    this.applyView();
    if (!this._framed) { this.preset('open', false); this._framed = true; }
  }

  /** A mesh plus its back-face section cap. */
  _solid(geo, key, capKey = key) {
    const m = new THREE.Mesh(geo, this.mats[key]);
    const cap = new THREE.Mesh(geo, this.caps[capKey]);
    cap.userData.cap = true;
    m.add(cap);
    return m;
  }

  _tray(D, which) {
    const { p, t, tb, L, H } = D;
    const g = new THREE.Group();
    const add = (obj, dir) => {
      obj.traverse((o) => { if (o.isMesh && !o.userData.cap) { o.castShadow = true; o.receiveShadow = true; } });
      obj.userData.base = obj.position.clone();
      obj.userData.dir = V3(dir);
      g.add(obj);
      this.explodables.push(obj);
      return obj;
    };
    const seed = which === 'A' ? 0 : 0.41;

    D.walls.forEach((w, i) => {
      const m = new THREE.Matrix4().makeBasis(V3(w.u), new THREE.Vector3(0, 1, 0), V3(w.w)).setPosition(...w.origin);
      const geo = buildWall(D, w).geometry({ matrix: m, grain: 0, uvOff: [seed + i * 0.23, i * 0.31] });
      add(this._solid(geo, 'wood'), w.explode);
    });

    add(this._solid(buildPanel(D).geometry({ grain: 2, uvOff: [seed, 0.5] }), 'panel'), [0, -1, 0]);

    if (p.barStrip > 0) {
      const geo = new PrismBuilder().box(t, t + p.barStrip, tb, H, t, L - t).geometry({ grain: 2, uvOff: [seed + 0.1, 0.2] });
      add(this._solid(geo, 'wood', 'strip'), [0.6, 0.9, 0]);
    }
    if (D.hasTray) {
      const geo = new PrismBuilder().box(D.x.div0, D.x.div1, tb, H, t, L - t).geometry({ grain: 2, uvOff: [seed + 0.6, 0.7] });
      add(this._solid(geo, 'wood', 'strip'), [0, 0.9, 0]);
    }

    // Ground felt with the points cut out; the bottom shows through or a felt inlay fills the hole.
    const feltGeo = (b) => b.geometry({ grain: 1, endTint: 1, endScale: 1 / 40 });
    const tris = pointTriangles(D, which);
    const field = [[D.x.field0, t], [D.x.field1, t], [D.x.field1, L - t], [D.x.field0, L - t]];
    add(this._solid(feltGeo(new PrismBuilder().prism(field, tb, tb + p.feltT, AX_XZY, tris.map((q) => q.tri))), 'felt'), [0, 1.6, 0]);
    for (const key of ['A', 'B']) {
      const mine = tris.filter((q) => q.fill === key);
      if (!mine.length) continue;
      const b = new PrismBuilder();
      for (const q of mine) b.prism(q.tri, tb, tb + p.feltT, AX_XZY);
      add(this._solid(feltGeo(b), `point${key}`), [0, 1.6, 0]);
    }
    if (D.hasTray) {
      const m = this._solid(new THREE.BoxGeometry(D.x.tray1 - D.x.div1, p.feltT, L - 2 * t), 'felt');
      m.position.set((D.x.div1 + D.x.tray1) / 2, tb + p.feltT / 2, L / 2);
      add(m, [0, 1.6, 0]);
    }

    if (D.hasTray) {
      const tr = D.tray, yF = D.y.felt;
      tr.crosses.forEach(([z0, z1], i) => {
        const geo = new PrismBuilder().box(tr.x0, tr.x1, yF, H, z0, z1).geometry({ grain: 0, uvOff: [seed + i * 0.17, 0.3] });
        add(this._solid(geo, 'wood', 'strip'), [0, 1.9, 0]);
      });
      if (tr.ribs.length) {
        const b = new PrismBuilder();
        for (const [z0, z1] of tr.ribs) b.box(tr.x0, tr.x1, yF, yF + tr.ribH, z0, z1);
        add(this._solid(b.geometry({ grain: 0, uvOff: [seed, 0.9] }), 'wood', 'strip'), [0, 1.9, 0]);
      }
    }

    for (const z of D.hinge.z) {
      const cyl = this._solid(new THREE.CylinderGeometry(p.hingeDia / 2, p.hingeDia / 2, p.hingeDepth, 32), 'brass');
      cyl.position.set(p.hingeOffset, H - p.hingeDepth / 2 + 0.03, z);
      add(cyl, [0, 2.4, 0]);
    }

    const game = new THREE.Group(); // filled by _fillGame (depends on the bear-off view setting)
    game.userData.tray = which;
    this.gameGroups.push(add(game, [0, 2.2, 0]));

    if (which === 'A') {
      const stored = new THREE.Group();
      for (const s of D.stacks) {
        s.colors.forEach((col, i) => {
          const m = this._solid(this.checkerGeo, col);
          m.position.set(s.x, D.y.felt + 0.1 + i * (p.checkerT + 0.05), s.z);
          stored.add(m);
        });
      }
      this.storedGroup = add(stored, [0, 2.2, 0]);
    }
    return g;
  }

  /** (Re)place checkers, cube and dice for the current bear-off setting. */
  _fillGame() {
    const D = this.D;
    if (!D) return;
    const P = position(D, this.view.off);
    const T = D.p.checkerT;
    for (const g of this.gameGroups) {
      g.clear();
      const which = g.userData.tray;
      for (const c of P.checkers.filter((q) => q.tray === which)) {
        const m = this._solid(this.checkerGeo, c.color);
        if (c.pose === 'edge') {
          // stand on edge, top leaning towards -z (lean −1) or +z (lean +1)
          const th = c.lean < 0 ? Math.PI / 2 - c.angle : -(Math.PI / 2 - c.angle);
          m.rotation.x = th;
          m.position.set(c.x, c.cy, c.cz).addScaledVector(new THREE.Vector3(0, Math.cos(th), Math.sin(th)), -T / 2);
        } else m.position.set(c.x, c.y, c.z);
        g.add(m);
      }
      P.props.filter((q) => q.tray === which).forEach((pr, i) => g.add(this._prop(pr, i)));
      g.traverse((o) => { if (o.isMesh && !o.userData.cap) { o.castShadow = true; o.receiveShadow = true; } });
    }
  }

  _prop(pr, i) {
    const cube = pr.type === 'cube';
    const size = cube ? this.D.p.cubeSize : this.D.p.diceSize;
    this._propGeo ??= {};
    const key = `${pr.type}:${size}`;
    this._propGeo[key] ??= new RoundedBoxGeometry(size, size, size, 3, size * 0.12);
    this._propMats ??= {};
    const mk = cube ? 'cube' : pr.color;
    this._propMats[mk] ??= (cube ? CUBE_FACES.map(cubeFace) : DIE_FACES.map((n) => (pr.color === 'white' ? dieFace(n, '#f6f1e6', '#1b1714') : dieFace(n, '#231a16', '#f2ead8'))))
      .map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.35, clippingPlanes: [this.clipPlane] }));
    const m = new THREE.Mesh(this._propGeo[key], this._propMats[mk]);
    const cap = new THREE.Mesh(this._propGeo[key], this.caps.white);
    cap.userData.cap = true;
    m.add(cap);
    m.position.set(pr.x, pr.y, pr.z);
    m.quaternion.copy(faceUp(cube ? CUBE_FACES : DIE_FACES, pr.value, ((i * 37) % 30) - 15));
    return m;
  }

  _checkerGeometry(dia, T) {
    const R = dia / 2, b = Math.min(1.2, T * 0.15);
    const prof = [
      [0, 0], [R - b, 0], [R - b * 0.3, b * 0.3], [R, b], [R, T - b], [R - b * 0.3, T - b * 0.3], [R - b, T],
      [R * 0.78, T], [R * 0.76, T - 0.6], [R * 0.7, T - 0.6], [R * 0.68, T], [0, T],
    ];
    return new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 56);
  }

  setView(patch) {
    Object.assign(this.view, patch);
    if ('open' in patch) this.anim = null;
    if ('off' in patch) this._fillGame();
    this.applyView();
  }

  /** Animate the lid to fully open or fully closed (whichever is further away). */
  toggleLid() {
    this.anim = this.view.open > 90 ? 0 : 180;
  }

  applyView() {
    const D = this.D, v = this.view;
    if (!D) return;
    this.pivot.rotation.z = -THREE.MathUtils.degToRad(180 - v.open);
    this.board.position.y = v.explode * 55;
    for (const o of this.explodables) o.position.copy(o.userData.base).addScaledVector(o.userData.dir, v.explode * 50);
    const fullyOpen = v.open >= 179.5, closed = v.open <= 0.5;
    for (const gg of this.gameGroups) gg.visible = v.checkers && fullyOpen;
    if (this.storedGroup) this.storedGroup.visible = v.checkers && closed;
    this.clipPlane.constant = v.section ? -D.L / 2 + v.sectionPos * D.L : BIG;
  }

  preset(name, animate = true) {
    const D = this.D;
    if (!D) return;
    const { W, L, H } = D;
    const S = Math.max(2 * W, L);
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    const fit = (radius) => radius / Math.sin(Math.min(vfov, hfov) / 2);
    const from = (tgt, dir, dist) => tgt.clone().add(new THREE.Vector3(...dir).normalize().multiplyScalar(dist));
    let pos, tgt;
    switch (name) {
      case 'top': {
        tgt = new THREE.Vector3(0, 0, 0);
        const d = 1.06 * Math.max((L / 2) / Math.tan(vfov / 2), W / Math.tan(hfov / 2)) + H;
        pos = new THREE.Vector3(0, d, 0.01);
        break;
      }
      case 'closed':
        tgt = new THREE.Vector3(W / 2, H, 0);
        pos = from(tgt, [0.65, 0.5, 0.75], fit(0.5 * Math.hypot(W, L, 2 * H)) * 0.95);
        break;
      case 'corner': tgt = new THREE.Vector3(W - 18, H * 0.5, L / 2 - 18); pos = new THREE.Vector3(W + 95, H + 75, L / 2 + 135); break;
      case 'tray': {
        const xc = D.tray.xc;
        tgt = new THREE.Vector3(xc - 30, H * 0.5, 10);
        pos = new THREE.Vector3(xc + 330, H + 400, 430);
        break;
      }
      case 'section': {
        const zc = -L / 2 + this.view.sectionPos * L;
        if (this.view.open < 90) { // closed: hinge side of the closed box
          tgt = new THREE.Vector3(W * 0.1, H, zc);
          pos = new THREE.Vector3(W * 0.1 + 10, H + 55, zc + 190);
        } else { // open: both hinge walls, bar strips and the bottom joints
          tgt = new THREE.Vector3(0, H * 0.45, zc);
          pos = new THREE.Vector3(25, H * 0.45 + 45, zc + 125);
        }
        break;
      }
      default:
        tgt = new THREE.Vector3(0, H * 0.3, L * 0.04);
        pos = from(tgt, [0.18, 0.85, 0.75], fit(0.5 * Math.hypot(2 * W, L)) * 0.92);
    }
    if (!animate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(tgt);
      this.controls.update();
      return;
    }
    this.camAnim = { start: performance.now(), p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: tgt };
  }

  _tick(now) {
    const dt = Math.min(0.25, (now - this._last) / 1000);
    this._last = now;
    if (this.anim != null) {
      const step = 140 * dt, d = this.anim - this.view.open;
      if (Math.abs(d) <= step) { this.view.open = this.anim; this.anim = null; }
      else this.view.open += Math.sign(d) * step;
      this.applyView();
      this.onViewChange?.(this.view);
    }
    if (this.camAnim) {
      const a = this.camAnim;
      const f = Math.min(1, (now - a.start) / 650);
      const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      this.camera.position.lerpVectors(a.p0, a.p1, e);
      this.controls.target.lerpVectors(a.t0, a.t1, e);
      if (f >= 1) this.camAnim = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
