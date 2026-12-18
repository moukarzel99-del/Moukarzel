// Geometry helpers: a mesh builder that merges many simple shapes into a few
// draw calls, plus the canvas-drawn textures the scenes use.
import { THREE } from './engine.js';

// Small seeded random generator so every visit builds the same model.
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),       // origin at the bottom centre
  boxc: new THREE.BoxGeometry(1, 1, 1),                             // origin at the centre
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16).translate(0, 0.5, 0),
  cone: new THREE.CylinderGeometry(0, 1, 1, 10).translate(0, 0.5, 0),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  blob: new THREE.IcosahedronGeometry(1, 1),
};

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _e = new THREE.Euler(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const DEG = Math.PI / 180;

export class Builder {
  constructor(parent = null, bins = null) {
    this.parent = parent;
    this.bins = bins || new Map();
  }

  // A builder whose coordinates are local to (x, z) on the floor, turned by rot degrees.
  at(x, z, rot = 0, y = 0) {
    const m = new THREE.Matrix4().makeRotationY(rot * DEG).setPosition(x, y, z);
    if (this.parent) m.premultiply(this.parent);
    return new Builder(m, this.bins);
  }

  add(geo, mat, matrix, o = {}) {
    const key = (o.group || 'lower') + '|' + mat;
    let bin = this.bins.get(key);
    if (!bin) this.bins.set(key, bin = { pos: [], nor: [], uv: [], col: [], idx: [], n: 0 });
    if (this.parent) _m.multiplyMatrices(this.parent, matrix); else _m.copy(matrix);
    _n3.getNormalMatrix(_m);
    const P = geo.attributes.position, N = geo.attributes.normal;
    let tr = 1, tg = 1, tb = 1;
    if (o.tint) { _c.set(o.tint); tr = _c.r; tg = _c.g; tb = _c.b; }
    const grad = o.grad;
    for (let i = 0; i < P.count; i++) {
      const ly = P.getY(i);
      _v.fromBufferAttribute(P, i).applyMatrix4(_m);
      _n.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize();
      bin.pos.push(_v.x, _v.y, _v.z);
      bin.nor.push(_n.x, _n.y, _n.z);
      // Texture coordinates in metres, so one material tiles consistently on every surface.
      const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
      if (ay >= ax && ay >= az) bin.uv.push(_v.x, _v.z);
      else if (ax >= az) bin.uv.push(_v.z, _v.y);
      else bin.uv.push(_v.x, _v.y);
      const k = grad ? grad[0] + (grad[1] - grad[0]) * ly : 1;
      bin.col.push(tr * k, tg * k, tb * k);
    }
    if (geo.index) { const I = geo.index; for (let i = 0; i < I.count; i++) bin.idx.push(bin.n + I.getX(i)); }
    else for (let i = 0; i < P.count; i++) bin.idx.push(bin.n + i);
    bin.n += P.count;
    return this;
  }

  _put(geo, mat, sx, sy, sz, x, y, z, o) {
    _e.set((o.rx || 0) * DEG, (o.rot || 0) * DEG, (o.rz || 0) * DEG, 'YXZ');
    _q.setFromEuler(_e);
    const M = new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    return this.add(geo, mat, M, o);
  }
  // y is the underside of the shape for box, cyl and cone; the centre for boxc, sphere and blob.
  box(mat, w, h, d, x, y, z, o = {}) { return this._put(UNIT.box, mat, w, h, d, x, y, z, o); }
  boxc(mat, w, h, d, x, y, z, o = {}) { return this._put(UNIT.boxc, mat, w, h, d, x, y, z, o); }
  cyl(mat, r, h, x, y, z, o = {}) { return this._put(UNIT.cyl, mat, r, h, r, x, y, z, o); }
  cone(mat, r, h, x, y, z, o = {}) { return this._put(UNIT.cone, mat, r, h, r, x, y, z, o); }
  sphere(mat, r, x, y, z, o = {}) { return this._put(UNIT.sphere, mat, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), x, y, z, o); }
  blob(mat, r, x, y, z, o = {}) { return this._put(UNIT.blob, mat, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), x, y, z, o); }

  // A triangular prism (a gable): base w, height h, depth d, centred on x and z, sitting on y.
  gable(mat, w, h, d, x, y, z, o = {}) {
    const a = [-w / 2, 0], b = [w / 2, 0], c = [0, h], f = d / 2, k = -d / 2;
    const tri = [
      a[0], a[1], f, b[0], b[1], f, c[0], c[1], f,          // front
      b[0], b[1], k, a[0], a[1], k, c[0], c[1], k,          // back
      a[0], a[1], k, a[0], a[1], f, c[0], c[1], f, a[0], a[1], k, c[0], c[1], f, c[0], c[1], k,   // left slope
      b[0], b[1], f, b[0], b[1], k, c[0], c[1], k, b[0], b[1], f, c[0], c[1], k, c[0], c[1], f,   // right slope
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.computeVertexNormals();
    return this.add(g, mat, new THREE.Matrix4().makeTranslation(x, y, z), o);
  }

  build(materials) {
    const groups = {}, meshes = {};
    for (const [key, bin] of this.bins) {
      const [gname, mname] = key.split('|');
      const mat = materials[mname];
      if (!mat) throw new Error('Unknown material: ' + mname);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bin.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bin.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(bin.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(bin.col, 3));
      geo.setIndex(bin.idx);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !mat.userData.noShadow;
      mesh.receiveShadow = !mat.userData.noReceive;
      (groups[gname] ||= new THREE.Group()).add(mesh);
      meshes[key] = mesh;
    }
    return { groups, meshes };
  }
}

// ---- materials -------------------------------------------------------------

export function matte(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, vertexColors: true, ...extra });
}
export function solid(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.8, metalness: 0, ...extra });
}
export function lamp(color) {
  const m = new THREE.MeshBasicMaterial({ color, vertexColors: true, toneMapped: false });
  m.userData.noShadow = true; m.userData.noReceive = true;
  return m;
}
export function glass(color = '#cfe2e2', opacity = 0.16) {
  const m = new THREE.MeshStandardMaterial({ color, vertexColors: true, transparent: true, opacity, roughness: 0.05, metalness: 0.1, depthWrite: false });
  m.userData.noShadow = true; m.userData.noReceive = true;
  return m;
}

// ---- canvas textures -------------------------------------------------------

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, k) {
  const [r, g, b] = hexToRgb(hex);
  const c = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
function finish(c, metres) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (metres) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / metres, 1 / metres);
  }
  t.anisotropy = 8;
  return t;
}
function speckle(g, size, r, count, light, darkA) {
  for (let i = 0; i < count; i++) {
    const a = r() * darkA;
    g.fillStyle = r() < light ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.fillRect(r() * size, r() * size, 1 + r() * 2, 1 + r() * 2);
  }
}

// Floorboards. `metres` is the real-world size of one texture tile.
export function planks(base, { boards = 8, metres = 1.6, seed = 3, size = 512, gap = 0.5, vary = 0.1 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed), bh = size / boards;
  for (let i = 0; i < boards; i++) {
    let x = -r() * size * 0.6;
    while (x < size) {
      const len = size * (0.45 + r() * 0.5);
      g.fillStyle = shade(base, 1 - vary + r() * vary * 2);
      g.fillRect(x, i * bh, len, bh);
      g.fillStyle = `rgba(0,0,0,${0.18 * gap})`;
      g.fillRect(x + len - 1, i * bh, 1.5, bh);
      x += len;
    }
    g.fillStyle = `rgba(0,0,0,${0.3 * gap})`;
    g.fillRect(0, i * bh, size, 1.2);
    for (let k = 0; k < 14; k++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.04})`;
      g.fillRect(0, i * bh + r() * bh, size, 1);
    }
  }
  return finish(c, metres);
}

export function tiles(base, { per = 2, metres = 1.6, seed = 5, size = 512 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed), s = size / per;
  for (let i = 0; i < per; i++) for (let j = 0; j < per; j++) {
    g.fillStyle = shade(base, 0.96 + r() * 0.08);
    g.fillRect(i * s, j * s, s, s);
  }
  speckle(g, size, r, 5000, 0.5, 0.05);
  g.fillStyle = 'rgba(0,0,0,0.14)';
  for (let i = 0; i < per; i++) { g.fillRect(i * s, 0, 1.5, size); g.fillRect(0, i * s, size, 1.5); }
  return finish(c, metres);
}

export function grain(base, { metres = 3, seed = 9, size = 256, amount = 0.1, count = 9000 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  speckle(g, size, r, count, 0.45, amount);
  return finish(c, metres);
}

// Vertical or horizontal gradient from [[stop, css colour], ...].
export function gradientTexture(stops, { w = 8, h = 256, horizontal = false } = {}) {
  const c = document.createElement('canvas'); c.width = horizontal ? h : w; c.height = horizontal ? w : h;
  const g = c.getContext('2d');
  const gr = horizontal ? g.createLinearGradient(0, 0, c.width, 0) : g.createLinearGradient(0, 0, 0, c.height);
  for (const [s, col] of stops) gr.addColorStop(s, col);
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function radialTexture(stops, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [s, col] of stops) gr.addColorStop(s, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Sky dome: a gradient wrapped on the inside of a large sphere.
export function skyDome(top, mid, horizon, below) {
  const tex = gradientTexture([[0, top], [0.36, mid], [0.495, horizon], [0.53, below], [1, below]], { h: 512 });
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })
  );
  mesh.renderOrder = -10;
  return mesh;
}
