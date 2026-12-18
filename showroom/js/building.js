// Procedural buildings. Two families: 'terrace' (flat roofs, deep balconies,
// timber screens, planted edges) and 'chalet' (stone base, timber, pitched roof).
// Returns the merged model plus the position of every home on the facade.
import { THREE } from './engine.js';
import { Builder, rng, matte, solid, glass } from './builder.js';

const GREENS = ['#6f8f45', '#5f7f3c', '#7d9a4e', '#56743a', '#88a35a'];

export function buildingMaterials(cfg) {
  const lit = new THREE.MeshStandardMaterial({ color: '#6b5134', emissive: '#ffb765', emissiveIntensity: 0.85, roughness: 0.4, vertexColors: true });
  // unlit windows: no reflections to compute, so the sky is painted in as a top-to-bottom fade
  const dark = new THREE.MeshStandardMaterial({ color: '#566f7d', roughness: 0.3, metalness: 0, vertexColors: true });
  const rail = glass('#d8ecec', 0.22);
  return {
    slab: matte(cfg.body || '#ebe4d6'),
    wall: matte(cfg.body || '#ebe4d6'),
    core: matte('#3a2d22'),
    wood: solid(cfg.wood || '#a9713d', { roughness: 0.7 }),
    bronze: solid('#2a221b', { roughness: 0.5, metalness: 0.3 }),
    glassLit: lit,
    glassDark: dark,
    rail,
    planter: matte('#d9d1c2'),
    leaf: matte('#ffffff'),
    stone: matte('#b9ad9a'),
    stoneWall: matte('#a59a89'),
    timber: solid(cfg.wood || '#74492a', { roughness: 0.78 }),
    timberDark: solid('#3f2a1a', { roughness: 0.75 }),
    roof: matte(cfg.snow ? '#f3f6fa' : '#3b3a3c'),
    plinth: solid('#1b130c', { roughness: 0.45 }),
  };
}

export function buildBuilding(cfg) {
  const b = new Builder();
  const r = rng(cfg.seed || 1);
  const F = cfg.floors, U = cfg.perFloor, B = cfg.bays, bw = cfg.bayW, D = cfg.depth;
  const uw = B * bw, W = U * uw;
  const units = [];
  let H;

  if (cfg.style === 'chalet') {
    const fh = 3.1, base = 0.45, bal = 1.5, zf = D / 2;
    b.box('stone', W + 3.2, base, D + bal + 3.4, 0, 0, bal / 2);
    for (let f = 0; f < F; f++) {
      const y0 = base + f * fh;
      if (f === 0) b.box('stoneWall', W, fh, D, 0, y0, 0, { grad: [0.86, 1] });
      else b.box('timber', W, fh, D, 0, y0, 0, { tint: f % 2 ? '#ffffff' : '#e9e2da' });
      // horizontal board shadow lines on the timber floors
      if (f > 0) for (let k = 1; k < 9; k++) b.box('timberDark', W + 0.02, 0.025, D + 0.02, 0, y0 + k * (fh / 9), 0);
      for (let u = 0; u < U; u++) {
        const ux = -W / 2 + u * uw;
        for (let k = 0; k < B; k++) {
          const bx = ux + (k + 0.5) * bw;
          const isLit = r() < 0.62;
          b.box('timberDark', bw - 0.8, fh - 0.75, 0.1, bx, y0 + 0.18, zf);
          b.box(isLit ? 'glassLit' : 'glassDark', bw - 1.0, fh - 0.95, 0.08, bx, y0 + 0.28, zf + 0.05, { tint: isLit ? ['#ffffff', '#ffe6c4', '#ffd09a'][Math.floor(r() * 3)] : '#ffffff', grad: isLit ? [1, 0.82] : [0.3, 1] });
          b.box('timberDark', 0.07, fh - 0.95, 0.1, bx, y0 + 0.28, zf + 0.06);
        }
        units.push({ floor: f, index: u, x0: ux, x1: ux + uw, y0, y1: y0 + fh, z: zf + (f ? bal : 0.3) });
      }
      if (f > 0) {
        b.box('timberDark', W + 0.7, 0.18, bal, 0, y0 - 0.18, zf + bal / 2);
        b.box('timberDark', W + 0.7, 0.09, 0.11, 0, y0 + 0.98, zf + bal - 0.06);
        for (let x = -W / 2 - 0.3; x <= W / 2 + 0.3; x += 0.24) b.box('timber', 0.07, 0.98, 0.05, x, y0, zf + bal - 0.06);
        // window boxes of green along the rail
        for (let u = 0; u < U; u++) if (r() < 0.7 && !cfg.snow) {
          const cx = -W / 2 + (u + 0.25 + r() * 0.5) * uw;
          for (let k = 0; k < 4; k++) b.blob('leaf', 0.2 + r() * 0.1, cx + (k - 1.5) * 0.3, y0 + 1.08, zf + bal - 0.02, { tint: GREENS[Math.floor(r() * GREENS.length)] });
        }
      }
    }
    for (let u = 0; u <= U; u++) b.box('timberDark', 0.24, F * fh - fh * 0, 0.24, -W / 2 + u * uw, base, zf + bal - 0.14);
    const yTop = base + F * fh;
    const G = Math.max(1, Math.round(W / 15)), gw = W / G, pitch = 24 * Math.PI / 180, over = 0.95;
    const rise = (gw / 2) * Math.tan(pitch);
    const roofDepth = D + bal + 1.5, roofZ = (bal + 0.3) / 2;
    for (let i = 0; i < G; i++) {
      const gx = -W / 2 + (i + 0.5) * gw;
      b.gable('timber', gw, rise, D, gx, yTop, 0, { tint: '#f0e6da' });
      b.box('glassLit', gw * 0.2, rise * 0.42, 0.08, gx, yTop + 0.25, zf + 0.03, { tint: '#ffe0b0' });
      for (const s of [-1, 1]) {
        const ov = (s < 0 && i === 0) || (s > 0 && i === G - 1) ? over : 0.12;
        const run = gw / 2 + ov, len = run / Math.cos(pitch);
        const mx = gx + s * run / 2, my = yTop + rise - (run / 2) * Math.tan(pitch);
        b.boxc('timberDark', len, 0.16, roofDepth, mx, my + 0.02, roofZ, { rz: -s * 24 });
        b.boxc('roof', len + 0.1, cfg.snow ? 0.34 : 0.1, roofDepth + 0.14, mx, my + (cfg.snow ? 0.26 : 0.15), roofZ, { rz: -s * 24 });
      }
      b.box('stoneWall', 0.95, rise + 1.6, 0.95, gx + gw * 0.24, yTop, -D * 0.18);
      b.box(cfg.snow ? 'roof' : 'stone', 1.15, 0.16, 1.15, gx + gw * 0.24, yTop + rise + 1.6, -D * 0.18);
    }
    H = yTop + rise + 0.6;
    return finish(b, cfg, units, { W, H, D, front: D / 2 + bal, uw, fh });
  }

  // ---- terrace
  const fh = 3.3, base = 0.5, bal = 1.9, zf = D / 2, edge = zf + bal;
  b.box('stone', W + 4, base, D + bal + 4.5, 0, 0, bal / 2 + 0.4);
  for (let f = 0; f < F; f++) {
    const y0 = base + f * fh, clear = fh - 0.3;
    b.box('core', W - 0.3, clear, D - 0.3, 0, y0, 0);
    b.box('slab', W + 0.9, 0.3, D + bal + 0.5, 0, y0 + clear, bal / 2);
    for (const s of [-1, 1]) {
      b.box('wall', 0.36, clear, D + 0.1, s * (W / 2 - 0.02), y0, 0, { grad: [0.9, 1] });
      b.box('wood', 0.1, clear, D * 0.42, s * (W / 2 + 0.19), y0, D * 0.12, { tint: '#c4b6a6' });
    }
    for (let u = 0; u <= U; u++) b.box('wall', 0.3, clear, bal + 0.1, -W / 2 + u * uw + (u === 0 ? 0.15 : u === U ? -0.15 : 0), y0, zf + bal / 2);
    for (let u = 0; u < U; u++) {
      const ux = -W / 2 + u * uw;
      for (let k = 0; k < B; k++) {
        const bx = ux + (k + 0.5) * bw;
        const isLit = r() < 0.45;
        b.box(isLit ? 'glassLit' : 'glassDark', bw - 0.2, clear - 0.35, 0.08, bx, y0 + 0.08, zf + 0.02, { tint: isLit ? ['#ffffff', '#ffe2bb', '#ffcf96'][Math.floor(r() * 3)] : '#ffffff', grad: isLit ? [1, 0.82] : [0.3, 1] });
        if (k > 0) b.box('bronze', 0.1, clear, 0.2, ux + k * bw, y0, zf + 0.04);
        b.box('bronze', 0.05, clear - 0.35, 0.1, bx, y0 + 0.08, zf + 0.05);
      }
      // the timber screen: one stretch of vertical slats per home, placed differently on each floor
      const span = bw * (0.7 + r() * 0.75), start = ux + 0.35 + r() * (uw - span - 0.7);
      for (let x = start; x < start + span; x += 0.17) b.box('wood', 0.07, clear, 0.15, x, y0, edge - 0.85, { tint: ['#ffffff', '#efe2d3', '#e2d1bd'][Math.floor(r() * 3)] });
      // planter with shrubs along the balcony edge, and a glass rail where there is none
      const pw = uw - 0.9;
      b.box('planter', pw, 0.62, 0.55, ux + uw / 2, y0, edge - 0.3);
      for (let x = ux + 0.75; x < ux + uw - 0.6; x += 0.42 + r() * 0.2) {
        const rad = 0.24 + r() * 0.2;
        b.blob('leaf', rad, x, y0 + 0.66 + rad * 0.4, edge - 0.3 + (r() - 0.5) * 0.12, { tint: GREENS[Math.floor(r() * GREENS.length)], sy: 0.85 });
        if (r() < 0.22) b.blob('leaf', 0.2, x, y0 + 0.28, edge + 0.03, { tint: GREENS[Math.floor(r() * GREENS.length)], sy: 1.9, sz: 0.5 });
      }
      units.push({ floor: f, index: u, x0: ux, x1: ux + uw, y0, y1: y0 + fh, z: edge });
    }
  }
  const yTop = base + F * fh;
  // roof: a recessed pavilion, a pergola and a planted edge
  const pvW = W * 0.5, pvX = (r() - 0.5) * W * 0.25;
  b.box('core', pvW, 2.7, D * 0.55, pvX, yTop, -D * 0.12);
  b.box('glassDark', pvW - 0.4, 2.3, 0.08, pvX, yTop + 0.1, -D * 0.12 + D * 0.275 + 0.02, { grad: [0.3, 1] });
  b.box('slab', pvW + 2.4, 0.24, D * 0.55 + 2.6, pvX, yTop + 2.7, 0.3);
  for (let x = pvX - pvW / 2 - 0.9; x <= pvX + pvW / 2 + 0.9; x += pvW / 5) b.box('wood', 0.14, 2.7, 0.14, x, yTop, D * 0.2 + 1.3);
  for (let x = -W / 2 + 0.6; x < W / 2 - 0.4; x += 0.5 + r() * 0.3) {
    const rad = 0.26 + r() * 0.24;
    b.blob('leaf', rad, x, yTop + 0.3 + rad * 0.5, edge - 0.5, { tint: GREENS[Math.floor(r() * GREENS.length)] });
  }
  b.box('planter', W + 0.2, 0.36, 0.6, 0, yTop, edge - 0.5);
  // ground level hedge and entrance canopy
  b.box('leaf', W - 2.4, 0.95, 0.75, 0, base, edge + 0.9, { tint: GREENS[1] });
  H = yTop + 3.0;
  return finish(b, cfg, units, { W, H, D, front: edge, uw, fh });
}

function finish(b, cfg, units, size) {
  // A dark base, shown only when the model stands alone in the chooser.
  const p = new Builder();
  p.box('plinth', size.W + 9, 0.5, size.D + 11, 0, -0.5, 0.8);
  const mats = buildingMaterials(cfg);
  const { groups } = b.build(mats);
  const plinth = p.build(mats).groups.lower;
  const group = new THREE.Group();
  group.add(groups.lower, plinth);
  units.forEach((u, i) => { u.no = i + 1; });
  return { group, plinth, units, ...size };
}
