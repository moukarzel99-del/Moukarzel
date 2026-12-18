// One apartment, built from a plan. The same model is shown two ways:
//   'doll' — a cut-away seen from above (walls cut at 2.1 m, no ceilings)
//   'tour' — standing inside it, moving between fixed viewpoints
import { THREE, view, capture, tween, ease, lerp, clamp, toScreen, labelsEl, stageEl, refreshShadows, invalidate, SHADOW_SIZE, wait, reduceMotion } from './engine.js';
import { Builder, rng, matte, solid, lamp, glass, planks, tiles, grain, skyDome } from './builder.js';

const DEG = Math.PI / 180;
// a squarer or taller view needs a wider lens to take in a room
const tourFov = aspect => (aspect < 0.95 ? 76 : aspect < 1.35 ? 70 : 63);
const CHEVRON = '<svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><path d="M2 10 12 2l10 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function materials() {
  return {
    wall: matte('#ebe2d3'), wallExt: matte('#e2d8c6'), ceiling: matte('#f4eee4', { emissive: '#4a443b' }),
    oak: solid('#ffffff', { map: planks('#c8a074', { metres: 1.9, boards: 9 }), roughness: 0.62 }),
    stoneFloor: solid('#ffffff', { map: tiles('#dbd4c8', { metres: 1.8 }), roughness: 0.5 }),
    deck: solid('#ffffff', { map: planks('#ab845c', { metres: 1.5, boards: 10, gap: 1.7, vary: 0.07, seed: 8 }), roughness: 0.82 }),
    grass: matte('#ffffff', { map: grain('#7b9a4b', { metres: 3, amount: 0.12 }) }),
    fabric: matte('#d9cdb9'), fabric2: matte('#e7ddcc'), linen: matte('#f0eadf'), white: matte('#f5f2ec'),
    accent: matte('#ffffff'), rug: matte('#e9e0d0'),
    woodMid: solid('#a67646', { roughness: 0.6 }), woodDark: solid('#6c4c30', { roughness: 0.55 }), woodLight: solid('#c9a376', { roughness: 0.7 }),
    stone: solid('#e5ded2', { roughness: 0.35 }), dark: solid('#2c241d', { roughness: 0.5, metalness: 0.2 }), black: solid('#14110e', { roughness: 0.3 }),
    leaf: matte('#ffffff'), pot: matte('#d3cab9'), concrete: matte('#cfc7b9'), trunk: matte('#6b523b'),
    glass: glass(), lampOn: lamp('#ffe9c2'),
    mirror: solid('#c9d3d2', { metalness: 0.85, roughness: 0.18 }), water: solid('#bfd5d8', { roughness: 0.1 }),
    slab: matte('#e7e0d2'), glassDark: solid('#27353d', { roughness: 0.15, metalness: 0.5 }),
    ground: matte('#7f9a55'), hill: matte('#7f9a78'),
  };
}

function buildWall(b, w, H, CUT) {
  const [x1, z1, x2, z2, t, ops = []] = w;
  const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
  const alongX = Math.abs(dx) > Math.abs(dz), ux = dx / L, uz = dz / L;
  const base = t > 0.2 ? 'wallExt' : 'wall';
  const piece = (a, c, y0, y1, m = base, thick = t) => {
    if (c - a < 0.001 || y1 - y0 < 0.001) return;
    const mid = (a + c) / 2, len = c - a, cx = x1 + ux * mid, cz = z1 + uz * mid;
    const sx = alongX ? len : thick, sz = alongX ? thick : len;
    const shade = m === base ? { grad: [0.9, 1] } : {};
    if (y0 < CUT && y1 > CUT) {
      b.box(m, sx, CUT - y0, sz, cx, y0, cz, shade);
      b.box(m, sx, y1 - CUT, sz, cx, CUT, cz, { group: 'upper' });
    } else b.box(m, sx, y1 - y0, sz, cx, y0, cz, y0 >= CUT ? { group: 'upper' } : shade);
  };
  let at = -t / 2;
  for (const [a, c, kind] of [...ops].sort((p, q) => p[0] - q[0])) {
    piece(at, a, 0, H);
    if (kind === 'door' || kind === 'entry') {
      piece(a, c, 2.15, H);
      if (kind === 'entry') { piece(a + 0.02, c - 0.02, 0, 2.15, 'woodMid', 0.06); piece(a + 0.12, a + 0.16, 0.95, 1.15, 'dark', 0.16); }
    } else if (kind === 'open') {
      piece(a, c, 2.5, H);
    } else if (kind === 'window') {
      piece(a, c, 0, 0.85);
      piece(a, c, 2.4, H);
      piece(a - 0.03, c + 0.03, 0.83, 0.87, 'stone', t + 0.08);
      piece(a + 0.02, c - 0.02, 0.87, 2.4, 'glass', 0.03);
      piece(a, a + 0.05, 0.87, 2.4, 'dark', 0.09);
      piece(c - 0.05, c, 0.87, 2.4, 'dark', 0.09);
      piece((a + c) / 2 - 0.025, (a + c) / 2 + 0.025, 0.87, 2.4, 'dark', 0.07);
    } else if (kind === 'glass') {
      piece(a, c, 2.55, H);
      piece(a, c, 0.04, 2.55, 'glass', 0.03);
      piece(a, c, 0, 0.04, 'dark', 0.1);
      const n = Math.max(1, Math.ceil((c - a) / 1.5));
      for (let i = 0; i <= n; i++) { const m = a + (c - a) * i / n; piece(m - 0.03, m + 0.03, 0.04, 2.55, 'dark', 0.09); }
    }
    at = c;
  }
  piece(at, L + t / 2, 0, H);
}

function buildModel(plan) {
  const b = new Builder(), H = plan.wallH, CUT = plan.cutH, r = rng(41);
  for (const room of plan.rooms) {
    const [x0, z0, x1, z1] = room.rect, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const drop = room.floor === 'grass' ? 0.04 : room.floor === 'deck' ? 0.02 : 0;
    b.box(room.floor, w, 0.22 - drop, d, cx, -0.22, cz);
    if (!room.outdoor) b.box('ceiling', w, 0.2, d, cx, H, cz, { group: 'upper' });
  }
  for (const w of plan.walls) buildWall(b, w, H, CUT);
  plan.furnish(b);

  // a lowered ceiling panel in the living room with a line of light around it
  const [lx0, lz0, lx1, lz1] = plan.rooms[0].rect, pw = lx1 - lx0 - 1.3, pd = lz1 - lz0 - 1.3, pcx = (lx0 + lx1) / 2, pcz = (lz0 + lz1) / 2;
  b.box('ceiling', pw, 0.1, pd, pcx, H - 0.1, pcz, { group: 'upper' });
  b.box('lampOn', pw + 0.06, 0.02, 0.03, pcx, H - 0.05, pcz - pd / 2 - 0.02, { group: 'upper' });
  b.box('lampOn', pw + 0.06, 0.02, 0.03, pcx, H - 0.05, pcz + pd / 2 + 0.02, { group: 'upper' });
  b.box('lampOn', 0.03, 0.02, pd + 0.06, pcx - pw / 2 - 0.02, H - 0.05, pcz, { group: 'upper' });
  b.box('lampOn', 0.03, 0.02, pd + 0.06, pcx + pw / 2 + 0.02, H - 0.05, pcz, { group: 'upper' });

  // the floors above, so the garden view looks back at a building rather than a pavilion
  let y = H + 0.2;
  for (let k = 0; k < 2; k++) {
    b.box('slab', 18.9, 0.3, 13.0, 6.85, y, 6.2, { group: 'upper' });
    b.box('wallExt', 16, 3.0, 12.4, 8, y + 0.3, 6.2, { group: 'upper' });
    b.box('glassDark', 0.06, 2.3, 8.4, -0.04, y + 0.5, 4.5, { group: 'upper' });
    for (let z = 0.25; z < 3.0; z += 0.19) b.box('woodMid', 0.12, 3.0, 0.07, -2.3, y + 0.3, z, { group: 'upper' });
    b.box('concrete', 0.5, 0.55, 3.6, -2.3, y + 0.3, 5.0, { group: 'upper' });
    for (let z = 3.5; z < 6.7; z += 0.5) b.blob('leaf', 0.3, -2.3, y + 1.05, z, { group: 'upper', tint: ['#6f8f45', '#5f7f3c', '#7d9a4e'][Math.floor(r() * 3)] });
    y += 3.3;
  }
  b.box('slab', 18.9, 0.3, 13.0, 6.85, y, 6.2, { group: 'upper' });

  // what lies around and below: only shown in the walkthrough
  const bd = plan.bounds, cx = (bd.x0 + bd.x1) / 2, cz = (bd.z0 + bd.z1) / 2;
  b.box('wallExt', bd.x1 - bd.x0 - 1.2, 3.2, bd.z1 - bd.z0 - 1.2, cx, -3.42, cz, { group: 'context' });
  b.cyl('ground', 520, 0.1, cx, -3.52, cz, { group: 'context' });
  let placed = 0, guard = 0;
  while (placed < 30 && guard++ < 400) {
    const a = r() * Math.PI * 2, d = 22 + r() * 46, tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d * 0.9;
    if (tx > bd.x0 - 5 && tx < bd.x1 + 5 && tz > bd.z0 - 5 && tz < bd.z1 + 5) continue;
    const h = 8.5 + r() * 5.5;
    b.cyl('trunk', h * 0.03, h * 0.5, tx, -3.42, tz, { group: 'context' });
    for (let i = 0; i < 4; i++) b.blob('leaf', h * (0.2 + r() * 0.08), tx + (r() - 0.5) * h * 0.3, -3.42 + h * (0.55 + r() * 0.25), tz + (r() - 0.5) * h * 0.3, { group: 'context', tint: ['#6c8f3f', '#7d9d4a', '#5c8038', '#8aa957'][Math.floor(r() * 4)] });
    placed++;
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63 + r() * 0.3, d = 330 + r() * 120;
    b.sphere('hill', 100 + r() * 80, cx + Math.cos(a) * d, -14, cz + Math.sin(a) * d, { sy: 0.28 + r() * 0.2, group: 'context' });
  }
  const mats = materials();
  mats.hill.userData.noShadow = true;
  return b.build(mats);
}

export function createApartment(plan, { onEnter, onStep, onLook }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2200);
  const dark = new THREE.Color('#0b0907');
  const { groups, meshes } = buildModel(plan);
  const { lower, upper, context } = groups;
  const sky = skyDome('#4f86d2', '#a8c8ea', '#f9e3c2', '#b9b598');
  context.add(sky);
  scene.add(lower, upper, context);
  const bd = plan.bounds, CX = (bd.x0 + bd.x1) / 2, CZ = (bd.z0 + bd.z1) / 2, BW = bd.x1 - bd.x0, BD = bd.z1 - bd.z0;
  const blockers = ['lower|wall', 'lower|wallExt', 'lower|glass'].map(k => meshes[k]).filter(Boolean);

  // ---- two lighting rigs
  const mkSun = (color, power, x, y, z, R) => {
    const l = new THREE.DirectionalLight(color, power);
    l.position.set(CX + x, y, CZ + z); l.target.position.set(CX, 0, CZ);
    l.castShadow = true; l.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
    Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 5, far: 180 });
    l.shadow.camera.updateProjectionMatrix();
    l.shadow.bias = -0.0005; l.shadow.normalBias = 0.035;
    return l;
  };
  const dollRig = new THREE.Group(), tourRig = new THREE.Group();
  const dollSun = mkSun('#ffe4c2', 2.7, -22, 52, 20, 19);
  dollRig.add(dollSun, dollSun.target, new THREE.HemisphereLight('#fff4e2', '#b89b78', 1.3));
  const tourSun = mkSun('#ffd7a3', 3.4, -0.84 * 80, 0.375 * 80, 0.39 * 80, 22);
  tourRig.add(tourSun, tourSun.target, new THREE.HemisphereLight('#fff3e2', '#dcc8ad', 0.6), new THREE.AmbientLight('#ffeedd', 0.16));
  for (const [x, z, power] of plan.lights) {
    const p = new THREE.PointLight('#ffe4c4', power * 0.2, 12, 1.6);
    p.position.set(x, 1.95, z);
    tourRig.add(p);
  }
  scene.add(dollRig, tourRig);

  let mode = 'doll', busy = false, live = false, tags = [];
  const doll = { az: 0, pol: 30, zoom: 1, dist: 40, tx: CX, tz: CZ, homeAz: 0, cx: CX, cz: CZ };
  const tour = { id: plan.start, x: 0, z: 0, yaw: 0, pitch: 0, back: 0, lift: 0 };

  function rig(m) {
    mode = m;
    const t = m === 'tour';
    dollRig.visible = !t; tourRig.visible = t;
    upper.visible = t; context.visible = t;
    scene.background = t ? null : dark;
    camera.fov = t ? tourFov(view.aspect) : 30;
    camera.near = t ? 0.08 : 0.5;
    camera.updateProjectionMatrix();
    rebuildTags();
    refreshShadows();
  }

  // ---- the plan image for the side panel
  function makeMinimap() {
    const keep = mode;
    rig('doll');
    const w = 1080, h = Math.round(1080 * BD / BW);
    const ortho = new THREE.OrthographicCamera(-BW / 2, BW / 2, BD / 2, -BD / 2, 1, 120);
    ortho.position.set(CX, 60, CZ); ortho.up.set(0, 0, -1); ortho.lookAt(CX, 0, CZ);
    scene.background = new THREE.Color('#241b13');
    const shot = capture(scene, ortho, w, h);
    scene.background = dark;
    rig(keep);
    return { canvas: shot, aspect: BW / BD };
  }

  // ---- doll camera
  function dollHome() {
    const narrow = view.aspect < 0.9;
    doll.homeAz = narrow ? 90 : 0;
    const pol = 30, t = Math.tan(15 * DEG);
    const across = narrow ? BD : BW, deep = (narrow ? BW : BD) * Math.cos(pol * DEG) + plan.wallH * Math.sin(pol * DEG);
    const padTop = stage.pads.top, padBottom = stage.pads.bottom;
    const frac = clamp((view.h - padTop - padBottom) / view.h, 0.35, 1);
    const dist = Math.max((deep * 1.04 / 2) / (t * frac), (across * 1.1 / 2) / (t * view.aspect));
    const perPx = (2 * dist * t) / view.h;
    const shift = ((padBottom - padTop) / 2) * perPx / Math.cos(pol * DEG);
    return { az: doll.homeAz, pol, zoom: 1, dist, tx: CX + Math.sin(doll.homeAz * DEG) * shift, tz: CZ + Math.cos(doll.homeAz * DEG) * shift };
  }
  function placeDoll() {
    const az = doll.az * DEG, pol = doll.pol * DEG, d = doll.dist * doll.zoom;
    camera.position.set(doll.tx + d * Math.sin(pol) * Math.sin(az), d * Math.cos(pol), doll.tz + d * Math.sin(pol) * Math.cos(az));
    camera.lookAt(doll.tx, 0.6, doll.tz);
  }
  function placeTour() {
    const cy = Math.cos(tour.pitch);
    const dx = Math.sin(tour.yaw) * cy, dz = -Math.cos(tour.yaw) * cy, dy = Math.sin(tour.pitch);
    const px = tour.x - Math.sin(tour.yaw) * tour.back, pz = tour.z + Math.cos(tour.yaw) * tour.back;
    camera.position.set(px, plan.eye + tour.lift, pz);
    camera.lookAt(px + dx, plan.eye + tour.lift + dy, pz + dz);
  }
  const yawOf = v => Math.atan2(v.look[0] - v.pos[0], -(v.look[1] - v.pos[1]));
  const nearest = (from, to) => from + ((((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI);

  const ray = new THREE.Raycaster(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
  function clearPath(ax, az, bx, bz) {
    a3.set(ax, 1.25, az); b3.set(bx, 1.25, bz).sub(a3);
    const len = b3.length();
    ray.set(a3, b3.normalize()); ray.far = len;
    return ray.intersectObjects(blockers, false).length === 0;
  }

  // ---- labels drawn over the canvas
  function tag(cls, html, x, y, z, onClick, label) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tag is-off ' + cls;   // hidden until the first frame places it
    el.innerHTML = `<span class="tag-body">${html}</span>`;
    if (label) el.setAttribute('aria-label', label);
    el.addEventListener('click', onClick);
    labelsEl.append(el);
    tags.push({ el, x, y, z, pin: cls === 'pin' });
  }
  function rebuildTags() {
    tags = [];
    if (!live) return;
    labelsEl.replaceChildren();
    if (mode === 'doll') {
      tag('pin', '<span>Come in</span><i></i>', plan.door[0], 0, plan.door[1], () => onEnter?.(plan.start), 'Come in through the front door');
      for (const l of plan.labels) tag('room-tag', l.text, l.at[0], 0.4, l.at[1], () => onEnter?.(l.view), `Step into the ${l.text.toLowerCase()}`);
    } else {
      const v = plan.views[tour.id];
      for (const link of v.links) {
        const to = plan.views[link.to], p = link.at || to.pos;
        tag('hotspot', `${CHEVRON}<span>${to.name}</span>`, p[0], link.at ? 1.5 : 1.1, p[1], () => onStep?.(link.to), `Go to ${to.name}`);
      }
    }
    labelsEl.classList.toggle('is-quiet', busy);
    invalidate();
  }
  function quiet(q) { busy = q; labelsEl.classList.toggle('is-quiet', q); }

  const stage = {
    scene, camera, plan,
    get mode() { return mode; },
    get view() { return tour.id; },
    get busy() { return busy; },
    minimap: null,
    pads: { top: 84, bottom: 210 },   // room kept free for the header and the text under the model
    rig,
    prepare() { if (!stage.minimap) stage.minimap = makeMinimap(); },
    // model view: settle from a wide, tilted angle into the resting plan view
    dollSnap() { Object.assign(doll, dollHome()); placeDoll(); invalidate(); },
    async dollIntro(seconds = 1.9) {
      quiet(true);
      const home = dollHome();
      const from = { ...home, az: home.az - 46, pol: 62, zoom: 1.9 };
      Object.assign(doll, from);
      await tween(seconds, k => { for (const key of ['az', 'pol', 'zoom']) doll[key] = lerp(from[key], home[key], k); }, ease.out);
      quiet(false);
    },
    // drop from the model view towards a standing point
    async dive(id) {
      quiet(true);
      const v = plan.views[id], from = { ...doll };
      await tween(1.1, k => {
        doll.tx = lerp(from.tx, v.pos[0], k); doll.tz = lerp(from.tz, v.pos[1], k);
        doll.zoom = lerp(from.zoom, 0.14, k); doll.pol = lerp(from.pol, 14, k);
      }, ease.in);
    },
    tourSnap(id) {
      const v = plan.views[id];
      Object.assign(tour, { id, x: v.pos[0], z: v.pos[1], yaw: yawOf(v), pitch: 0, back: 0, lift: 0 });
      placeTour(); rebuildTags(); onLook?.(tour);
      invalidate();
    },
    // arrive at a standing point with a short step forward
    async tourArrive(id, seconds = 1.0) {
      stage.tourSnap(id);
      quiet(true);
      await tween(seconds, k => { tour.back = lerp(1.1, 0, k); tour.lift = lerp(0.12, 0, k); }, ease.out);
      quiet(false);
    },
    // walk to a neighbouring point; cut through a short blink when a wall is in the way
    async step(id) {
      if (busy || id === tour.id) return;
      const v = plan.views[id], from = { ...tour }, yaw = nearest(tour.yaw, yawOf(v));
      quiet(true);
      const dist = Math.hypot(v.pos[0] - tour.x, v.pos[1] - tour.z);
      if (clearPath(tour.x, tour.z, v.pos[0], v.pos[1]) && !reduceMotion) {
        await tween(clamp(dist * 0.3, 1.0, 2.1), k => {
          tour.x = lerp(from.x, v.pos[0], k); tour.z = lerp(from.z, v.pos[1], k);
          tour.yaw = lerp(from.yaw, yaw, k); tour.pitch = lerp(from.pitch, 0, k);
        }, ease.inOut);
      } else {
        stageEl.classList.add('is-blink');
        await tween(0.3, k => { tour.back = -0.5 * k; }, ease.in);
        Object.assign(tour, { x: v.pos[0], z: v.pos[1], yaw, pitch: 0, back: 0.8 });
        stageEl.classList.remove('is-blink');
        await tween(0.75, k => { tour.back = lerp(0.8, 0, k); }, ease.out);
      }
      tour.id = id; tour.yaw = yawOf(v);
      quiet(false);
      rebuildTags(); onLook?.(tour);
    },
    activate() { live = true; rig(mode); },
    deactivate() { live = false; },
    resize(v) {
      camera.aspect = v.aspect;
      if (mode === 'tour') camera.fov = tourFov(v.aspect);
      camera.updateProjectionMatrix();
      if (mode === 'doll' && !busy) Object.assign(doll, dollHome());
    },
    update() {
      if (mode === 'doll') placeDoll(); else placeTour();
      return false;
    },
    afterRender() {
      if (mode === 'tour') onLook?.(tour);
      const placed = [];
      for (const t of tags) {
        const s = toScreen(t.x, t.y, t.z, camera);
        const off = !s.front || s.x < -30 || s.x > view.w + 30 || s.y < 20 || s.y > view.h + 10;
        t.el.classList.toggle('is-off', off);
        if (off) continue;
        if (mode === 'tour') {
          // keep each label whole on screen and lift it clear of one already placed
          s.x = clamp(s.x, 84, view.w - 84);
          s.y = clamp(s.y, 150, view.h - 64);
          for (let n = 0; n < 4; n++) {
            const hit = placed.find(q => Math.abs(q.x - s.x) < 170 && Math.abs(q.y - s.y) < 56);
            if (!hit) break;
            s.y = hit.y - 60;
          }
          placed.push(s);
        } else if (t.pin) {
          placed.push({ x: s.x, y: s.y - 74 });
        } else if (placed.some(q => Math.abs(q.x - s.x) < 112 && Math.abs(q.y - s.y) < 34)) {
          // a room name gives way to the "Come in" marker
          t.el.classList.add('is-off');
          continue;
        }
        t.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
      }
    },
    onMove(i) {
      if (!i.dragging || busy) return;
      if (mode === 'doll') {
        doll.az = clamp(doll.az - i.dx * 0.25, doll.homeAz - 70, doll.homeAz + 70);
        doll.pol = clamp(doll.pol - i.dy * 0.18, 6, 62);
      } else {
        tour.yaw -= i.dx * 0.0052;
        tour.pitch = clamp(tour.pitch + i.dy * 0.004, -0.5, 0.45);
        onLook?.(tour);
      }
    },
    onWheel(dy) { if (mode === 'doll' && !busy) doll.zoom = clamp(doll.zoom * (1 + dy * 0.0011), 0.45, 1.3); },
    onPinch(k) { if (mode === 'doll' && !busy) doll.zoom = clamp(doll.zoom / k, 0.45, 1.3); },
  };
  return stage;
}
