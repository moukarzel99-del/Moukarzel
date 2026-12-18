// The entrance hall: a dark slatted corridor ending in a wall of lit frames,
// one per project. Everything here is unlit geometry with painted-in light,
// which keeps it fast on phones.
import { THREE, view, tween, ease, lerp, clamp, stageEl } from './engine.js';
import { gradientTexture, radialTexture, rng } from './builder.js';

const X = 4.2;        // half width of the corridor
const HH = 5.4;       // height
const LEN = 46;       // length
const PW = 1.28, PH = 1.64, GAP = 0.34;   // frame size and spacing
const CY = 2.62;      // centre height of the frames

export function createHall(posters, { onPick, onHover, onProgress }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050403');
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 140);
  const basic = (o) => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
  const r = rng(77);

  // ---- slatted side walls
  const slatGeo = new THREE.BoxGeometry(0.09, HH, 0.11);
  const faceShade = [1, 1, 0.9, 0.9, 0.5, 0.86]; // +x -x +y -y +z -z
  const cols = [];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) cols.push(faceShade[f], faceShade[f], faceShade[f]);
  slatGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const slatTex = gradientTexture([[0, '#ffd69a'], [0.045, '#d2954f'], [0.26, '#7a4d29'], [0.68, '#3d2515'], [0.93, '#2a190d'], [1, '#70482a']]);
  const step = 0.2, per = Math.floor(LEN / step);
  const slats = new THREE.InstancedMesh(slatGeo, basic({ map: slatTex, vertexColors: true }), per * 2);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  let n = 0;
  for (const side of [-1, 1]) for (let i = 0; i < per; i++) {
    const z = 0.14 + i * step;
    m4.makeTranslation(side * (X - 0.05), HH / 2, z);
    slats.setMatrixAt(n, m4);
    const k = lerp(1.22, 0.58, z / LEN) * (0.9 + r() * 0.2);
    slats.setColorAt(n, col.setRGB(k, k, k));
    n++;
  }
  scene.add(slats);
  for (const side of [-1, 1]) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(LEN, HH), basic({ color: '#0d0805' }));
    back.rotation.y = -side * Math.PI / 2;
    back.position.set(side * (X + 0.02), HH / 2, LEN / 2);
    scene.add(back);
  }

  // ---- ceiling, floor and the light lines where they meet the walls
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, LEN), basic({ color: '#060403' }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, HH, LEN / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, LEN), basic({ color: '#0a0705', transparent: true, opacity: 0.84 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, LEN / 2);
  floor.renderOrder = 2;
  scene.add(ceiling, floor);

  const glowTex = gradientTexture([[0, 'rgba(255,196,120,0.75)'], [0.2, 'rgba(255,170,92,0.26)'], [1, 'rgba(255,160,80,0)']], { horizontal: true });
  const glowMat = (opacity) => basic({ map: glowTex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, LEN), basic({ color: '#fff3dc' }));
    led.position.set(side * (X - 0.16), HH - 0.03, LEN / 2);
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, LEN), basic({ color: '#f2c58a' }));
    low.position.set(side * (X - 0.16), 0.015, LEN / 2);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.6, LEN), glowMat(0.9));
    top.rotation.x = Math.PI / 2; top.scale.x = -side; top.position.set(side * (X - 1.3), HH - 0.012, LEN / 2);
    const bottom = new THREE.Mesh(new THREE.PlaneGeometry(3.2, LEN), glowMat(0.5));
    bottom.rotation.x = -Math.PI / 2; bottom.scale.x = -side; bottom.position.set(side * (X - 1.6), 0.012, LEN / 2);
    bottom.renderOrder = 3;
    scene.add(led, low, top, bottom);
  }

  // ---- the gallery wall
  const wall = new THREE.Group();
  const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 660;
  const g = wc.getContext('2d');
  const rg = g.createRadialGradient(512, 320, 40, 512, 330, 640);
  rg.addColorStop(0, '#b48c5e'); rg.addColorStop(0.55, '#8a6642'); rg.addColorStop(1, '#4a3320');
  g.fillStyle = rg; g.fillRect(0, 0, 1024, 660);
  for (let i = 0; i < 1024; i += 2) { g.fillStyle = `rgba(0,0,0,${r() * 0.07})`; g.fillRect(i, 0, 1, 660); }
  const lg = g.createLinearGradient(0, 0, 0, 660);
  lg.addColorStop(0, 'rgba(0,0,0,0.28)'); lg.addColorStop(0.18, 'rgba(0,0,0,0)'); lg.addColorStop(0.8, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = lg; g.fillRect(0, 0, 1024, 660);
  const wallTex = new THREE.CanvasTexture(wc); wallTex.colorSpace = THREE.SRGBColorSpace;
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, HH), basic({ map: wallTex }));
  wallMesh.position.set(0, HH / 2, 0);
  wall.add(wallMesh);

  const spot = radialTexture([[0, 'rgba(255,214,150,0.85)'], [0.45, 'rgba(255,190,120,0.22)'], [1, 'rgba(255,180,110,0)']]);
  const count = posters.length;
  const colsN = count <= 3 ? count : Math.ceil(count / 2);
  const rowsN = Math.ceil(count / colsN);
  const gridW = colsN * PW + (colsN - 1) * GAP, gridH = rowsN * PH + (rowsN - 1) * GAP;
  const frames = [];
  posters.forEach((p, i) => {
    const cx = -gridW / 2 + PW / 2 + (i % colsN) * (PW + GAP);
    const cy = CY + gridH / 2 - PH / 2 - Math.floor(i / colsN) * (PH + GAP);
    const group = new THREE.Group();
    group.position.set(cx, cy, 0);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(PW * 2.1, PH * 1.5), basic({ map: spot, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, PH * 0.18, 0.012);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.11, PH + 0.11, 0.07), basic({ color: '#170f09' }));
    frame.position.z = 0.05;
    const tex = new THREE.CanvasTexture(p.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const art = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), basic({ map: tex, color: '#d8d8d8' }));
    art.position.z = 0.09;
    art.userData.id = p.id;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(PW * 0.5, 0.028, 0.06), basic({ color: '#4a3524' }));
    bar.position.set(0, PH / 2 + 0.2, 0.26);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.26), basic({ color: '#2a1d13' }));
    stem.position.set(0, PH / 2 + 0.2, 0.13);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(PW * 0.46, 0.008, 0.03), basic({ color: '#ffe9c4' }));
    beam.position.set(0, PH / 2 + 0.183, 0.26);
    group.add(halo, frame, art, bar, stem, beam);
    wall.add(group);
    frames.push({ id: p.id, group, art, x: cx, y: cy, glow: 0 });
  });
  scene.add(wall);

  // A flipped copy under the translucent floor reads as a reflection.
  const mirror = wall.clone();
  mirror.scale.y = -1;
  scene.add(mirror);
  const mirrorGroups = mirror.children.filter(c => c.isGroup);

  // ---- camera
  const cam = { p: 0, target: 0, sx: 0, sy: 0, tx: 0, ty: 0, zStart: 30, zEnd: 8, fly: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const arts = frames.map(f => f.art);
  let hover = null, told = -1;

  function fit(w, h) {
    const t = Math.tan(camera.fov * Math.PI / 360);
    return Math.max((h / 2) / t, (w / 2) / (t * view.aspect));
  }
  function setHover(id) {
    if (hover === id) return;
    hover = id;
    stageEl.style.cursor = id ? 'pointer' : '';
    onHover?.(id);
  }
  function pick(i) {
    ndc.set(i.nx, i.ny);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(arts, false)[0];
    return hit ? hit.object.userData.id : null;
  }
  function place() {
    if (cam.fly) {
      camera.position.set(cam.fly.x, cam.fly.y, cam.fly.z);
      camera.lookAt(cam.fly.lx, cam.fly.ly, 0);
      return;
    }
    const p = cam.p;
    camera.position.set(cam.sx * 0.55 * (1 - p * 0.55), lerp(1.7, CY, p) + cam.sy * 0.16, lerp(cam.zStart, cam.zEnd, p));
    camera.lookAt(cam.sx * 0.12, lerp(CY - 0.25, CY, p), 0);
  }
  function restPose() {
    return { x: 0, y: CY, z: cam.zEnd, lx: 0, ly: CY };
  }
  function closePose(id) {
    const f = frames.find(q => q.id === id) || frames[0];
    const t = Math.tan(camera.fov * Math.PI / 360);
    const d = Math.min((PH / 2) / t, (PW / 2) / (t * view.aspect)) * 0.92;
    return { x: f.x, y: f.y, z: 0.09 + d, lx: f.x, ly: f.y };
  }

  const stage = {
    scene, camera,
    get progress() { return cam.p; },
    get hover() { return hover; },
    setHover,
    resize(v) {
      camera.aspect = v.aspect;
      camera.fov = v.aspect < 0.8 ? 60 : 52;
      camera.updateProjectionMatrix();
      cam.zEnd = fit(gridW + (v.aspect < 0.8 ? 0.7 : 1.6), gridH + 2.0) + 0.1;
      cam.zStart = cam.zEnd + 22;
    },
    // Walk from the far end of the corridor up to the frames.
    intro(seconds = 6) {
      cam.p = 0; cam.target = 0;
      return tween(seconds, k => { cam.target = k; cam.p = k; }, ease.inOutSoft);
    },
    arrive() { cam.p = cam.target = 1; },
    // Fly into one frame until the picture fills the screen.
    async flyInto(id, seconds = 1.25) {
      const a = { x: camera.position.x, y: camera.position.y, z: camera.position.z, lx: 0, ly: CY };
      const b = closePose(id);
      cam.fly = { ...a };
      await tween(seconds, k => { for (const key in b) cam.fly[key] = lerp(a[key], b[key], k); }, ease.in);
    },
    // Reverse: start close on a frame and pull back to the gallery.
    async flyOut(id, seconds = 1.3) {
      cam.p = cam.target = 1;
      const a = closePose(id), b = restPose();
      cam.fly = { ...a };
      await tween(seconds, k => { for (const key in b) cam.fly[key] = lerp(a[key], b[key], k); }, ease.out);
      cam.fly = null;
    },
    release() { cam.fly = null; },
    update(dt) {
      cam.p += (cam.target - cam.p) * (1 - Math.exp(-dt * 4));
      if (Math.abs(cam.p - told) > 0.002 || (cam.p !== told && Math.abs(cam.target - cam.p) < 0.002)) { told = cam.p; onProgress?.(cam.p); }
      cam.sx += (cam.tx - cam.sx) * (1 - Math.exp(-dt * 3));
      cam.sy += (cam.ty - cam.sy) * (1 - Math.exp(-dt * 3));
      frames.forEach((f, i) => {
        const want = hover === f.id ? 1 : 0;
        f.glow += (want - f.glow) * (1 - Math.exp(-dt * 8));
        const dim = hover && hover !== f.id ? 0.62 : 0.86;
        const k = lerp(dim, 1.06, f.glow);
        f.art.material.color.setRGB(k, k, k);
        const s = 1 + f.glow * 0.035;
        f.group.scale.setScalar(s);
        f.group.position.z = f.glow * 0.06;
        mirrorGroups[i]?.scale.setScalar(s);
      });
      place();
      return true;
    },
    onMove(i) {
      if (i.dragging && i.touch) cam.target = clamp(cam.target - i.dy / 420, 0, 1);
      if (!i.touch) { cam.tx = i.nx; cam.ty = i.ny; setHover(cam.fly ? null : pick(i)); }
    },
    onLeave() { cam.tx = 0; cam.ty = 0; setHover(null); },
    onWheel(dy) { cam.target = clamp(cam.target + dy * 0.0011, 0, 1); },
    onTap(i) {
      if (cam.fly) return;
      const id = pick(i);
      if (id) onPick?.(id);
    },
    deactivate() { setHover(null); },
  };
  return stage;
}
