// The outdoor scene: one building in its setting. It serves three purposes:
// the posters in the hall, the project hero, and the "choose your home" view.
import { THREE, view, capture, tween, ease, lerp, clamp, toScreen, labelsEl, stageEl, refreshShadows, invalidate, SHADOW_SIZE } from './engine.js';
import { Builder, rng, matte, skyDome, grain } from './builder.js';
import { buildBuilding } from './building.js';

const SETTINGS = {
  garden: { sky: ['#4f86d2', '#9fc3ea', '#f6dfbc', '#cdbf9c'], fog: '#e9d9bd', ground: '#74904a', sun: '#ffdcb0', sunAz: -52, sunEl: 34, trees: 'broadleaf', hills: '#6f8a63' },
  coast: { sky: ['#3f8fe0', '#9fd0f2', '#fdeccf', '#bcd3d8'], fog: '#f0e6d2', ground: '#d6c6a3', sun: '#ffe3bd', sunAz: -40, sunEl: 40, trees: 'cypress', hills: '#8aa3a8', water: true },
  snow: { sky: ['#6f9bd6', '#b9d2ee', '#f2f1ee', '#e6ebf1'], fog: '#e9eef3', ground: '#eef2f6', sun: '#ffe9d0', sunAz: -58, sunEl: 24, trees: 'pine', hills: '#cdd8e4', peaks: true, snow: true },
  alpine: { sky: ['#3f87e2', '#98c4f0', '#e6eef0', '#b9cfa8'], fog: '#dfe9ea', ground: '#86a04e', sun: '#fff0d6', sunAz: -46, sunEl: 38, trees: 'pine', hills: '#7f9a7a', peaks: true },
};
const DEG = Math.PI / 180;

function buildSetting(kind, size, seed) {
  const s = SETTINGS[kind] || SETTINGS.garden;
  const group = new THREE.Group();
  const r = rng(seed * 13 + 5);
  group.add(skyDome(...s.sky));

  const mats = {
    ground: new THREE.MeshLambertMaterial({ color: '#ffffff', map: grain(s.ground, { metres: 9, amount: s.snow ? 0.03 : 0.09, seed }) }),
    leaf: matte('#ffffff'), trunk: matte('#5b4634'), hill: matte(s.hills), peak: matte('#dfe6ee'),
    water: new THREE.MeshLambertMaterial({ color: '#8fbfd2', vertexColors: true }),
    path: matte('#d8cfbf'),
  };
  mats.hill.userData.noShadow = mats.peak.userData.noShadow = true;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(700, 48), mats.ground);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  // world-space texture coordinates so the ground texture keeps its scale
  const uv = ground.geometry.attributes.uv, pos = ground.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i), pos.getY(i));
  group.add(ground);

  const b = new Builder();
  const { W, D } = size;
  b.box('path', 3.2, 0.04, 34, 0, 0, D / 2 + 19);
  if (s.water) b.box('water', 1400, 0.05, 500, 0, -0.01, D / 2 + 290);

  const greens = s.snow ? ['#5d7a66', '#6c8a76', '#52705c'] : s.trees === 'pine' ? ['#3f6a3d', '#4b7745', '#345c36'] : s.trees === 'cypress' ? ['#4c6e3f', '#557a45'] : ['#6c8f3f', '#7d9d4a', '#5c8038', '#8aa957'];
  const tree = (x, z, h) => {
    const tint = greens[Math.floor(r() * greens.length)];
    if (s.trees === 'pine') {
      b.cyl('trunk', h * 0.035, h * 0.3, x, 0, z);
      for (let k = 0; k < 4; k++) b.cone('leaf', h * (0.26 - k * 0.045), h * 0.36, x, h * (0.16 + k * 0.19), z, { tint: s.snow && k > 1 ? '#dfe8e4' : tint });
    } else if (s.trees === 'cypress') {
      b.cyl('trunk', h * 0.025, h * 0.2, x, 0, z);
      b.blob('leaf', h * 0.13, x, h * 0.58, z, { sy: 3.6, tint });
    } else {
      b.cyl('trunk', h * 0.035, h * 0.55, x, 0, z);
      for (let k = 0; k < 5; k++) b.blob('leaf', h * (0.2 + r() * 0.1), x + (r() - 0.5) * h * 0.34, h * (0.58 + r() * 0.26), z + (r() - 0.5) * h * 0.34, { tint: greens[Math.floor(r() * greens.length)] });
    }
  };
  // trees beside and behind the building, never in front of it
  let placed = 0, guard = 0;
  while (placed < 26 && guard++ < 400) {
    const x = (r() - 0.5) * (W + 90), z = -D / 2 - 6 - r() * 46 + (r() < 0.3 ? 40 : 0);
    const beside = Math.abs(x) > W / 2 + 4.5;
    if (z > -D / 2 - 4 && !beside) continue;
    if (z > D / 2 + 2 && Math.abs(x) < W / 2 + 9) continue;
    tree(x, z, 7 + r() * 7);
    placed++;
  }
  tree(-W / 2 - 10, D / 2 + 1.5, 9.5);
  tree(W / 2 + 7.5, D / 2 + 2.5, 8);
  // low hills and, in the mountains, snow peaks on the horizon
  for (let i = 0; i < 9; i++) {
    const a = (-150 + i * 37 + r() * 20) * DEG, d = 330 + r() * 160;
    b.sphere('hill', 110 + r() * 90, Math.sin(a) * d, -8, -Math.cos(a) * d * 0.9 - 60, { sy: 0.3 + r() * 0.22 });
  }
  if (s.peaks) for (let i = 0; i < 7; i++) {
    const a = (-75 + i * 25 + r() * 10) * DEG, d = 520 + r() * 120;
    b.cone('peak', 120 + r() * 80, 150 + r() * 110, Math.sin(a) * d, -10, -Math.cos(a) * d);
  }
  group.add(b.build(mats).groups.lower);

  const sun = new THREE.DirectionalLight(s.sun, 3.3);
  const dir = new THREE.Vector3(Math.sin(s.sunAz * DEG) * Math.cos(s.sunEl * DEG), Math.sin(s.sunEl * DEG), Math.cos(s.sunAz * DEG) * Math.cos(s.sunEl * DEG));
  sun.position.copy(dir).multiplyScalar(160).add(new THREE.Vector3(0, size.H / 2, 0));
  sun.target.position.set(0, size.H / 2, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  const R = Math.max(W, size.H, D) * 0.8 + 22;
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 20, far: 380 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  const hemi = new THREE.HemisphereLight(s.sky[1], s.snow ? '#c9d3df' : '#7d6a4f', 1.35);
  group.add(sun, sun.target, hemi);
  return { group, fog: new THREE.Fog(s.fog, 110, 760), setting: s };
}

export function createExterior({ onUnitPick, onUnitHover }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 2400);
  const dark = new THREE.Color('#0b0907');
  const cache = new Map();
  let cur = null, mode = 'hero';
  const cam = { az: -30, el: -3, dist: 60, ty: 6, fov: 34 };
  const sway = { x: 0, y: 0, tx: 0, ty: 0, drag: 0 };
  let tags = [], hoverNo = 0, clock = 0, poseName = 'hero', flying = 0;

  // highlight box for the home under the pointer
  const hiGeo = new THREE.BoxGeometry(1, 1, 1);
  const hi = new THREE.Mesh(hiGeo, new THREE.MeshBasicMaterial({ color: '#ffc98a', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  hi.add(new THREE.LineSegments(new THREE.EdgesGeometry(hiGeo), new THREE.LineBasicMaterial({ color: '#ffe6bd', toneMapped: false })));
  hi.visible = false; hi.renderOrder = 5;
  scene.add(hi);

  // studio lighting for the chooser, where the model stands alone on a dark ground
  const studio = new THREE.Group();
  const key = new THREE.DirectionalLight('#ffe2bf', 3.0);
  key.position.set(-60, 70, 90);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  Object.assign(key.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 20, far: 300 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.06;
  const fill = new THREE.DirectionalLight('#c9d6ff', 0.55);
  fill.position.set(70, 20, 60);
  studio.add(key, key.target, fill, new THREE.HemisphereLight('#fff1dc', '#3a2a1c', 0.95));
  studio.visible = false;
  scene.add(studio);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), box = new THREE.Box3(), hitPoint = new THREE.Vector3();

  function entry(project) {
    let e = cache.get(project.id);
    if (!e) {
      const cfg = { ...project.building, snow: project.setting === 'snow' };
      const built = buildBuilding(cfg);
      const env = buildSetting(project.setting, built, cfg.seed || 1);
      e = { project, ...built, env };
      e.group.visible = false; e.env.group.visible = false;
      scene.add(e.group, e.env.group);
      cache.set(project.id, e);
    }
    return e;
  }

  function fit(w, h, fov, aspect, margin) {
    const t = Math.tan(fov * DEG / 2);
    return Math.max((h * margin / 2) / t, (w * margin / 2) / (t * aspect));
  }
  function pose(name, aspect = view.aspect) {
    const { W, H, D } = cur;
    const span = az => W * Math.cos(az * DEG) + (D + 3) * Math.abs(Math.sin(az * DEG));
    // the corner nearest the camera is much closer than the centre: measure the fit from there
    const reach = az => (W * Math.abs(Math.sin(az * DEG)) + (D + 4) * Math.cos(az * DEG)) / 2;
    const narrow = aspect < 0.85;
    // `lift` raises the building on screen, as a fraction of the view height, to clear the text below it
    const at = (az, el, fov, ty, w, h, margin, lift = 0) => {
      const dist = fit(w, h, fov, aspect, margin) + reach(az);
      return { az, el, fov, dist, ty: ty - lift * 2 * dist * Math.tan(fov * DEG / 2) };
    };
    switch (name) {
      case 'poster': return at(-31, -3.5, 30, H * 0.5, span(-31), H, 1.0);
      case 'front': return at(0, -1, 34, H * 0.5, W, H, narrow ? 1.0 : 1.3, narrow ? 0.12 : 0);
      case 'right': return at(36, -2.5, 34, H * 0.5, span(36), H, narrow ? 0.9 : 1.22, narrow ? 0.12 : 0);
      case 'above': return at(-44, 26, 34, H * 0.4, span(-44), H * 1.4, narrow ? 0.9 : 1.12, narrow ? 0.1 : 0);
      case 'chooser': return at(0, 1.5, 22, H * 0.5, W + 2, H + 3, narrow ? 1.04 : 1.36, narrow ? 0.05 : 0.03);
      default: return at(narrow ? -38 : -31, -3.5, 34, H * (narrow ? 0.5 : 0.44), span(narrow ? -38 : -31), H, narrow ? 0.92 : 1.3, narrow ? 0.13 : 0);
    }
  }
  function place(extraAz = 0, extraEl = 0) {
    const az = (cam.az + extraAz) * DEG, el = (cam.el + extraEl) * DEG;
    if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    const y = Math.max(1.2, cam.ty + cam.dist * Math.sin(el));
    camera.position.set(cam.dist * Math.cos(el) * Math.sin(az), y, cam.dist * Math.cos(el) * Math.cos(az));
    camera.lookAt(0, cam.ty, 0);
  }
  function moveTo(target, seconds, easing = ease.inOut) {
    const from = { ...cam };
    return tween(seconds, k => { for (const key in target) cam[key] = lerp(from[key], target[key], k); }, easing);
  }

  function setMode(m) {
    mode = m;
    const chooser = m === 'chooser';
    cur.env.group.visible = !chooser;
    studio.visible = chooser;
    cur.plinth.visible = chooser;
    scene.background = chooser ? dark : null;
    scene.fog = chooser ? null : cur.env.fog;
    hi.visible = false; hoverNo = 0;
    labelsEl.replaceChildren();
    tags = [];
    if (chooser) {
      for (const u of cur.units) {
        const el = document.createElement('button');
        el.className = 'unit-tag is-off';   // hidden until the first frame places it
        el.type = 'button';
        el.dataset.status = u.status;
        el.textContent = u.no;
        el.setAttribute('aria-label', `${cur.project.unit} ${u.no}, ${u.status}`);
        el.addEventListener('click', () => onUnitPick?.(u));
        el.addEventListener('pointerenter', () => setHover(u));
        el.addEventListener('focus', () => setHover(u));
        labelsEl.append(el);
        tags.push({ el, u });
      }
    }
    refreshShadows();
  }
  function setHover(u) {
    const no = u ? u.no : 0;
    if (no === hoverNo) return;
    hoverNo = no;
    hi.visible = !!u;
    if (u) {
      hi.scale.set(u.x1 - u.x0 - 0.12, u.y1 - u.y0 - 0.1, 2.6);
      hi.position.set((u.x0 + u.x1) / 2, (u.y0 + u.y1) / 2 - 0.15, u.z - 1.0);
    }
    for (const t of tags) t.el.classList.toggle('is-hover', t.u.no === no);
    stageEl.style.cursor = u ? 'pointer' : '';
    onUnitHover?.(u || null);
    invalidate();
  }
  function unitAt(i) {
    ndc.set(i.nx, i.ny);
    ray.setFromCamera(ndc, camera);
    let best = null, bestD = Infinity;
    for (const u of cur.units) {
      box.min.set(u.x0, u.y0, u.z - 2.4); box.max.set(u.x1, u.y1, u.z + 0.2);
      const p = ray.ray.intersectBox(box, hitPoint);
      if (p) { const d = p.distanceTo(ray.ray.origin); if (d < bestD) { bestD = d; best = u; } }
    }
    return best;
  }

  const stage = {
    scene, camera,
    get mode() { return mode; },
    get current() { return cur; },
    // Make one project the visible one. `statusOf` fills in availability per home.
    show(project, units) {
      const e = entry(project);
      if (cur && cur !== e) { cur.group.visible = false; cur.env.group.visible = false; }
      cur = e;
      cur.group.visible = true;
      if (units) cur.units.forEach((u, i) => { u.status = units[i]?.status || 'available'; });
      setMode(mode);
      return e;
    },
    setMode,
    pose,
    snap(name) { poseName = name; Object.assign(cam, pose(name)); place(); invalidate(); },
    moveTo(name, seconds, easing) {
      poseName = name; flying++;
      return moveTo(pose(name), seconds, easing).then(() => { flying--; });
    },
    // Still image of a project, used for the frames in the hall and the angle thumbnails.
    still(project, name, w, h) {
      const keepMode = mode, keep = { ...cam }, prev = cur;
      mode = 'hero';
      stage.show(project);
      camera.aspect = w / h;
      Object.assign(cam, pose(name, w / h));
      place();
      camera.updateProjectionMatrix();
      const out = capture(scene, camera, w, h);
      camera.aspect = view.aspect; camera.updateProjectionMatrix();
      Object.assign(cam, keep);
      mode = keepMode;
      if (prev && prev !== cur) stage.show(prev.project); else setMode(keepMode);
      return out;
    },
    activate() { if (cur) setMode(mode); },
    resize(v) {
      camera.aspect = v.aspect; camera.updateProjectionMatrix();
      // a new window shape needs a new camera distance to keep the building in frame
      if (cur && !flying) Object.assign(cam, pose(poseName));
    },
    update(dt) {
      clock += dt;
      sway.x += (sway.tx - sway.x) * (1 - Math.exp(-dt * 3));
      sway.y += (sway.ty - sway.y) * (1 - Math.exp(-dt * 3));
      if (mode === 'hero') {
        place(Math.sin(clock * 0.22) * 2.2 + sway.x * 2.5, sway.y * 1.2);
        return true;
      }
      place(sway.drag + sway.x * 5, sway.y * 2);
      return Math.abs(sway.tx - sway.x) > 0.002 || Math.abs(sway.ty - sway.y) > 0.002;
    },
    afterRender() {
      if (mode !== 'chooser') return;
      for (const t of tags) {
        const u = t.u;
        const s = toScreen((u.x0 + u.x1) / 2, (u.y0 + u.y1) / 2 - 0.1, u.z, camera);
        t.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`;
        t.el.classList.remove('is-off');
      }
    },
    onMove(i) {
      if (i.dragging && mode === 'chooser') sway.drag = clamp(sway.drag - i.dx * 0.12, -32, 32);
      if (!i.touch) { sway.tx = i.nx; sway.ty = i.ny; }
      if (mode === 'chooser' && !i.touch && !i.dragging) setHover(unitAt(i));
    },
    onLeave() { sway.tx = 0; sway.ty = 0; if (mode === 'chooser') setHover(null); },
    onTap(i) {
      if (mode !== 'chooser') return;
      const u = unitAt(i);
      if (u) onUnitPick?.(u);
    },
    setHover,
    deactivate() { hi.visible = false; },
  };
  return stage;
}
