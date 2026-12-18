// Furniture and planting, built from simple blocks in the spirit of an
// architect's model. Every piece is placed by its centre on the floor (x, z)
// and turned by `rot` degrees; at rot 0 its front faces south (+z).

const GREENS = ['#6f8f45', '#5f7f3c', '#7d9a4e', '#58763a', '#89a45b'];
const pickGreen = i => GREENS[Math.abs(Math.round(i * 7)) % GREENS.length];

export function sofa(b, x, z, rot, w = 2.4, d = 0.95, o = {}) {
  const L = b.at(x, z, rot), f = o.fabric || 'fabric';
  L.box('dark', w - 0.14, 0.12, d - 0.14, 0, 0, 0);
  L.box(f, w, 0.26, d, 0, 0.12, 0);
  L.box(f, w, 0.5, 0.24, 0, 0.38, -d / 2 + 0.12);
  L.box(f, 0.2, 0.3, d, -w / 2 + 0.1, 0.38, 0);
  L.box(f, 0.2, 0.3, d, w / 2 - 0.1, 0.38, 0);
  const n = Math.max(1, Math.round((w - 0.4) / 0.8)), cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + 0.2 + cw * (i + 0.5);
    L.box('fabric2', cw - 0.04, 0.13, d - 0.36, cx, 0.38, 0.1);
    L.box('fabric2', cw - 0.08, 0.34, 0.14, cx, 0.5, -d / 2 + 0.3, { rx: -10 });
  }
  if (!o.plain) {
    L.box('accent', 0.42, 0.3, 0.12, -w / 2 + 0.5, 0.52, -d / 2 + 0.46, { rx: -16, tint: '#b98a5a' });
    L.box('accent', 0.4, 0.28, 0.12, w / 2 - 0.5, 0.52, -d / 2 + 0.46, { rx: -16, tint: '#8f9a78' });
  }
}

export function armchair(b, x, z, rot, o = {}) {
  sofa(b, x, z, rot, 0.86, 0.84, { plain: true, ...o });
}

export function coffeeTable(b, x, z, rot, w = 1.3, d = 0.8) {
  const L = b.at(x, z, rot);
  L.box('dark', w * 0.62, 0.3, d * 0.56, 0, 0, 0);
  L.box('woodMid', w, 0.05, d, 0, 0.3, 0);
  L.box('white', 0.3, 0.035, 0.22, -w * 0.22, 0.35, 0.05, { rot: 12 });
  L.box('accent', 0.26, 0.03, 0.2, -w * 0.22, 0.385, 0.05, { rot: -8, tint: '#a8805a' });
  L.cyl('pot', 0.07, 0.2, w * 0.25, 0.35, -0.08);
  L.blob('leaf', 0.13, w * 0.25, 0.62, -0.08, { tint: GREENS[2] });
}

export function rug(b, x, z, rot, w, d, tint) {
  b.at(x, z, rot).box('rug', w, 0.018, d, 0, 0.002, 0, tint ? { tint } : {});
}

export function chair(b, x, z, rot, o = {}) {
  const L = b.at(x, z, rot), f = o.fabric || 'fabric';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(o.legs || 'dark', 0.035, 0.42, 0.035, sx * 0.2, 0, sz * 0.2);
  L.box(f, 0.48, 0.08, 0.48, 0, 0.42, 0);
  L.box(f, 0.48, 0.44, 0.07, 0, 0.5, -0.22, { rx: -6 });
}

// A table running north-south with chairs down both long sides.
export function diningSet(b, x, z, rot, w = 1.05, d = 2.4, perSide = 3, o = {}) {
  const L = b.at(x, z, rot);
  L.box(o.top || 'woodMid', w, 0.06, d, 0, 0.72, 0);
  L.box(o.legs || 'dark', w * 0.55, 0.72, 0.1, 0, 0, d / 2 - 0.4);
  L.box(o.legs || 'dark', w * 0.55, 0.72, 0.1, 0, 0, -d / 2 + 0.4);
  const stepZ = (d - 0.5) / perSide;
  for (let i = 0; i < perSide; i++) {
    const cz = -d / 2 + 0.25 + stepZ * (i + 0.5);
    chair(L, -(w / 2 + 0.3), cz, 90, o);
    chair(L, w / 2 + 0.3, cz, 270, o);
  }
  if (!o.bare) {
    L.cyl('pot', 0.1, 0.24, 0, 0.78, 0);
    L.blob('leaf', 0.2, 0, 1.12, 0, { tint: GREENS[0], sy: 1.1 });
  }
}

// Hanging lamps. They live in the 'upper' group so the cut-away model hides them.
export function pendants(b, x, z, rot, n = 3, gap = 0.8, drop = 1.72, top = 2.9) {
  const L = b.at(x, z, rot);
  for (let i = 0; i < n; i++) {
    const cz = (i - (n - 1) / 2) * gap;
    L.cyl('dark', 0.006, top - drop, 0, drop, cz, { group: 'upper' });
    L.sphere('lampOn', 0.11, 0, drop - 0.06, cz, { group: 'upper' });
    L.cyl('dark', 0.06, 0.05, 0, drop + 0.02, cz, { group: 'upper' });
  }
}

export function island(b, x, z, rot, w = 2.6, d = 1.0) {
  const L = b.at(x, z, rot);
  L.box('woodDark', w - 0.12, 0.86, d - 0.16, 0, 0, -0.04);
  L.box('stone', w, 0.05, d, 0, 0.86, 0);
  L.box('black', 0.72, 0.012, 0.44, -w * 0.2, 0.91, -0.1);
  for (let i = 0; i < 3; i++) {
    const cx = (i - 1) * 0.75;
    L.cyl('dark', 0.02, 0.66, cx, 0, d / 2 + 0.28);
    L.cyl('dark', 0.17, 0.02, cx, 0, d / 2 + 0.28);
    L.cyl('fabric', 0.19, 0.06, cx, 0.66, d / 2 + 0.28);
  }
}

export function counter(b, x, z, rot, w, d = 0.62) {
  const L = b.at(x, z, rot);
  L.box('woodDark', w, 0.86, d - 0.04, 0, 0, -0.02);
  L.box('stone', w + 0.02, 0.05, d, 0, 0.86, 0);
  L.box('dark', 0.74, 0.012, 0.42, -w * 0.18, 0.912, 0);
  L.cyl('dark', 0.015, 0.3, -w * 0.18, 0.91, -d / 2 + 0.1);
  for (let k = 1; k < Math.round(w / 0.6); k++) L.box('dark', 0.008, 0.8, 0.01, -w / 2 + k * (w / Math.round(w / 0.6)), 0.03, d / 2 - 0.035);
}

export function tallUnits(b, x, z, rot, w, d = 0.62, h = 2.1) {
  const L = b.at(x, z, rot);
  L.box('woodDark', w, h, d, 0, 0, 0);
  const n = Math.max(2, Math.round(w / 0.62));
  for (let k = 1; k < n; k++) L.box('dark', 0.008, h - 0.06, 0.012, -w / 2 + k * (w / n), 0.03, d / 2);
  L.box('black', 0.56, 0.46, 0.014, -w / 2 + (w / n) * 0.5, 1.0, d / 2);
  L.box('black', 0.56, 0.36, 0.014, -w / 2 + (w / n) * 0.5, 1.52, d / 2);
}

export function bed(b, x, z, rot, w = 1.8, l = 2.1, o = {}) {
  const L = b.at(x, z, rot);      // the head is on the local north side (-z)
  L.box('woodMid', w + 0.6, 1.2, 0.08, 0, 0, -l / 2 - 0.04);
  L.box('woodMid', w + 0.08, 0.26, l + 0.04, 0, 0, 0);
  L.box('linen', w, 0.22, l - 0.04, 0, 0.26, 0.02);
  L.box('fabric2', w + 0.03, 0.07, l * 0.6, 0, 0.47, l * 0.19, { tint: o.throwTint || '#ffffff' });
  L.box('accent', w + 0.04, 0.03, l * 0.2, 0, 0.535, l * 0.36, { tint: o.accent || '#a98a66' });
  for (const s of [-1, 1]) {
    L.box('white', w * 0.4, 0.14, 0.42, s * w * 0.24, 0.48, -l / 2 + 0.3, { rx: 12 });
    L.box('woodMid', 0.48, 0.44, 0.4, s * (w / 2 + 0.36), 0, -l / 2 + 0.22);
    L.cyl('dark', 0.03, 0.22, s * (w / 2 + 0.36), 0.44, -l / 2 + 0.22);
    L.sphere('lampOn', 0.09, s * (w / 2 + 0.36), 0.72, -l / 2 + 0.22);
  }
}

export function wardrobe(b, x, z, rot, w, d = 0.6, h = 2.1, mat = 'woodMid') {
  const L = b.at(x, z, rot);
  L.box(mat, w, h, d, 0, 0, 0);
  const n = Math.max(2, Math.round(w / 0.55));
  for (let k = 1; k < n; k++) L.box('dark', 0.008, h - 0.08, 0.012, -w / 2 + k * (w / n), 0.04, d / 2);
}

export function desk(b, x, z, rot, w = 1.6, d = 0.6) {
  const L = b.at(x, z, rot);
  L.box('woodMid', w, 0.05, d, 0, 0.72, 0);
  L.box('dark', 0.05, 0.72, d - 0.1, -w / 2 + 0.08, 0, 0);
  L.box('dark', 0.05, 0.72, d - 0.1, w / 2 - 0.08, 0, 0);
  L.cyl('dark', 0.025, 0.3, w * 0.32, 0.77, -0.1);
  L.sphere('lampOn', 0.08, w * 0.32, 1.1, -0.1);
  chair(L, 0, d / 2 + 0.3, 180);
}

export function vanity(b, x, z, rot, w = 1.4, d = 0.5) {
  const L = b.at(x, z, rot);
  L.box('woodMid', w, 0.5, d, 0, 0.32, 0);
  L.box('stone', w + 0.02, 0.04, d + 0.02, 0, 0.82, 0);
  const basins = w > 1.6 ? [-w * 0.24, w * 0.24] : [0];
  for (const cx of basins) {
    L.box('white', 0.5, 0.11, 0.34, cx, 0.86, 0.02);
    L.cyl('dark', 0.012, 0.22, cx, 0.86, -d / 2 + 0.07);
  }
  L.box('mirror', w * 0.86, 0.95, 0.025, 0, 1.12, -d / 2 + 0.02);
  L.box('lampOn', w * 0.86, 0.025, 0.03, 0, 2.08, -d / 2 + 0.03);
}

export function tub(b, x, z, rot, w = 0.82, l = 1.8) {
  const L = b.at(x, z, rot);
  L.box('white', w, 0.56, l, 0, 0, 0);
  L.box('water', w - 0.16, 0.012, l - 0.16, 0, 0.552, 0);
  L.cyl('dark', 0.014, 0.9, w / 2 + 0.12, 0, -l * 0.28);
}

export function wc(b, x, z, rot) {
  const L = b.at(x, z, rot);
  L.box('white', 0.38, 0.4, 0.54, 0, 0, 0.06);
  L.box('white', 0.4, 0.42, 0.16, 0, 0.36, -0.26);
}

export function shower(b, x, z, rot, w, d) {
  const L = b.at(x, z, rot);
  L.box('stone', w, 0.03, d, 0, 0.001, 0, { tint: '#d9d2c6' });
  L.box('glass', w * 0.62, 2.0, 0.02, -w * 0.19, 0.03, -d / 2);
  L.cyl('dark', 0.012, 2.05, w / 2 - 0.16, 0, d / 2 - 0.16);
  L.cyl('dark', 0.11, 0.015, w / 2 - 0.3, 2.03, d / 2 - 0.3);
}

export function plant(b, x, z, size = 1) {
  const L = b.at(x, z, 0);
  L.cyl('pot', 0.2 * size, 0.38 * size, 0, 0, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, rr = 0.16 * size;
    L.blob('leaf', (0.24 + (i % 3) * 0.05) * size, Math.cos(a) * rr, (0.62 + i * 0.13) * size, Math.sin(a) * rr, { tint: pickGreen(i + x), sy: 1.15 });
  }
}

// A small tree in a pot (indoors) or in the ground (potted = false).
export function tree(b, x, z, h = 2.4, potted = true, seed = 1) {
  const L = b.at(x, z, 0);
  if (potted) L.cyl('pot', 0.34, 0.5, 0, 0, 0);
  L.cyl('trunk', h * 0.022 + 0.02, h * 0.62, 0, potted ? 0.4 : 0, 0);
  const crown = h * 0.3;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.9 + seed, rr = crown * (i === 0 ? 0 : 0.62);
    L.blob('leaf', crown * (0.62 + ((i * 37 + seed * 11) % 10) / 34), Math.cos(a) * rr, h * (0.7 + ((i * 53) % 10) / 55), Math.sin(a) * rr, { tint: pickGreen(i + seed) });
  }
}

export function hedge(b, x, z, rot, len, depth = 0.6, h = 1.1, tint = GREENS[1]) {
  b.at(x, z, rot).box('leaf', len, h, depth, 0, 0, 0, { tint, grad: [0.78, 1] });
}

export function planter(b, x, z, rot, len, depth = 0.5, h = 0.5, plantH = 0.55) {
  const L = b.at(x, z, rot);
  L.box('concrete', len, h, depth, 0, 0, 0);
  const n = Math.max(2, Math.round(len / 0.5));
  for (let i = 0; i < n; i++) {
    const cx = -len / 2 + (i + 0.5) * (len / n);
    L.blob('leaf', depth * 0.5 + ((i * 13) % 5) * 0.02, cx, h + plantH * 0.42, 0, { tint: pickGreen(i + x + z), sy: plantH / (depth * 0.6) * 0.62 });
  }
}

export function lounger(b, x, z, rot) {
  const L = b.at(x, z, rot);
  L.box('woodLight', 0.72, 0.24, 1.95, 0, 0.06, 0);
  L.box('white', 0.64, 0.09, 1.3, 0, 0.3, 0.3);
  L.box('white', 0.64, 0.09, 0.66, 0, 0.42, -0.62, { rx: 26 });
}

export function outdoorSofa(b, x, z, rot, w = 2.3) {
  const L = b.at(x, z, rot), d = 0.9;
  L.box('woodLight', w, 0.3, d, 0, 0.06, 0);
  L.box('woodLight', w, 0.46, 0.1, 0, 0.36, -d / 2 + 0.05);
  L.box('woodLight', 0.1, 0.3, d, -w / 2 + 0.05, 0.36, 0);
  L.box('woodLight', 0.1, 0.3, d, w / 2 - 0.05, 0.36, 0);
  L.box('white', w - 0.24, 0.14, d - 0.2, 0, 0.36, 0.04);
  L.box('white', w - 0.24, 0.36, 0.16, 0, 0.48, -d / 2 + 0.2, { rx: -10 });
}

export function art(b, x, z, rot, w = 1.2, h = 0.9, y = 1.25, tint = '#b99a74') {
  const L = b.at(x, z, rot);
  L.box('dark', w, h, 0.035, 0, y, 0);
  L.box('accent', w - 0.1, h - 0.1, 0.04, 0, y + 0.05, 0, { tint });
  L.box('accent', (w - 0.1) * 0.5, (h - 0.1) * 0.42, 0.044, -(w - 0.1) * 0.12, y + 0.05 + (h - 0.1) * 0.3, 0, { tint: '#e9dcc6' });
}

export function consoleTable(b, x, z, rot, w = 1.4, d = 0.36) {
  const L = b.at(x, z, rot);
  L.box('woodMid', w, 0.05, d, 0, 0.78, 0);
  L.box('dark', 0.04, 0.78, d - 0.06, -w / 2 + 0.1, 0, 0);
  L.box('dark', 0.04, 0.78, d - 0.06, w / 2 - 0.1, 0, 0);
  L.cyl('pot', 0.09, 0.3, -w * 0.28, 0.83, 0);
  L.blob('leaf', 0.17, -w * 0.28, 1.25, 0, { tint: GREENS[3], sy: 1.3 });
  L.cyl('dark', 0.025, 0.26, w * 0.3, 0.83, 0);
  L.sphere('lampOn', 0.1, w * 0.3, 1.16, 0);
}

export function bench(b, x, z, rot, w = 1.2, d = 0.42) {
  const L = b.at(x, z, rot);
  L.box('dark', w - 0.1, 0.3, d - 0.08, 0, 0, 0);
  L.box('fabric', w, 0.14, d, 0, 0.3, 0);
}

// A wall of vertical timber slats, split at the cut height like the walls.
export function slatWall(b, x, z, rot, w, h = 2.9, cut = 2.1) {
  const L = b.at(x, z, rot);
  L.box('woodDark', w, cut, 0.03, 0, 0, 0);
  L.box('woodDark', w, h - cut, 0.03, 0, cut, 0, { group: 'upper' });
  const n = Math.floor(w / 0.095);
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + 0.05 + i * (w - 0.1) / (n - 1);
    L.box('woodMid', 0.05, cut, 0.045, cx, 0, 0.035, { grad: [0.82, 1.05] });
    L.box('woodMid', 0.05, h - cut, 0.045, cx, cut, 0.035, { group: 'upper' });
  }
}

export function steppingStones(b, x1, z1, x2, z2, n = 3) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    b.box('stone', 0.72, 0.03, 0.5, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t, { rot: (i % 2 ? 4 : -5) });
  }
}

export function sideTable(b, x, z) {
  const L = b.at(x, z, 0);
  L.cyl('dark', 0.03, 0.5, 0, 0, 0);
  L.cyl('woodMid', 0.24, 0.035, 0, 0.5, 0);
  L.cyl('dark', 0.02, 0.26, 0, 0.535, 0);
  L.sphere('lampOn', 0.1, 0, 0.88, 0);
}
