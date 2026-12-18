// Renderer, frame loop, tweens and pointer input shared by every scene.
import * as THREE from '../vendor/three.module.min.js';
export { THREE };

export const coarse = matchMedia('(pointer: coarse)').matches;
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const stageEl = document.getElementById('stage');
export const canvas = document.getElementById('gl');
export const labelsEl = document.getElementById('labels');

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // scenes are static: shadows are redrawn only on demand

export const SHADOW_SIZE = coarse ? 1024 : 2048;
const DPR_CAP = coarse ? 1.75 : 2;

export const view = { w: 1, h: 1, aspect: 1 };

let active = null;
let dirty = true;
let last = performance.now();
const tweens = new Set();

export function invalidate() { dirty = true; }
export function refreshShadows() { renderer.shadowMap.needsUpdate = true; dirty = true; }
export function getActive() { return active; }

export function setActive(stage) {
  if (active === stage) return;
  active?.deactivate?.();
  labelsEl.replaceChildren();
  stageEl.style.cursor = '';
  active = stage;
  stage.activate?.();
  stage.resize?.(view);
  refreshShadows();
}

// Re-reads the size of the stage. Runs by itself when the stage changes size; call it
// directly after a layout change when the new size is needed in the same frame.
export function measure() {
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  if (!w || !h) return;
  view.w = w; view.h = h; view.aspect = w / h;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.setSize(w, h, false);
  active?.resize?.(view);
  dirty = true;
}
new ResizeObserver(measure).observe(stageEl);
measure();

// Renders one frame at a fixed size and returns it as a 2D canvas (posters, thumbnails, the plan).
export function capture(scene, camera, w, h) {
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  out.getContext('2d').drawImage(canvas, 0, 0, w, h);
  renderer.setPixelRatio(ratio);
  renderer.setSize(view.w, view.h, false);
  refreshShadows();
  return out;
}

// Freeze the current frame on an overlay, run `swap` (which changes scene or
// layout), then let the frozen frame fade away: a true cross-dissolve.
const ghost = document.getElementById('ghost');
const gctx = ghost.getContext('2d');
export function dissolve(swap, seconds = 0.7) {
  if (active) {
    renderer.render(active.scene, active.camera);
    ghost.width = canvas.width; ghost.height = canvas.height;
    gctx.drawImage(canvas, 0, 0);
    ghost.style.transition = 'none';
    ghost.style.opacity = '1';
    ghost.style.visibility = 'visible';
  }
  swap();
  dirty = true;
  return new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      ghost.style.transition = `opacity ${seconds}s ease`;
      ghost.style.opacity = '0';
      setTimeout(() => { ghost.style.visibility = 'hidden'; resolve(); }, seconds * 1000 + 40);
    }));
  });
}

// ---- tweens -------------------------------------------------------------

export const ease = {
  linear: t => t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  inOutSoft: t => t * t * (3 - 2 * t),
};

export function tween(seconds, onUpdate, easing = ease.inOut) {
  if (reduceMotion) seconds = Math.min(seconds, 0.02);
  return new Promise(resolve => {
    const tw = { t: 0, seconds, onUpdate, easing, resolve };
    tweens.add(tw);
    onUpdate(easing(0));
  });
}
export const wait = seconds => new Promise(r => setTimeout(r, seconds * 1000));
export const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const tw of tweens) {
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.seconds);
    tw.onUpdate(tw.easing(k));
    if (k >= 1) { tweens.delete(tw); tw.resolve(); }
    dirty = true;
  }
  if (!active) return;
  const moving = active.update?.(dt, now / 1000);
  if (moving || dirty) {
    dirty = false;
    renderer.render(active.scene, active.camera);
    active.afterRender?.();
  }
}
requestAnimationFrame(frame);

// ---- projection ----------------------------------------------------------

const _v = new THREE.Vector3();
// World position → pixel position inside the stage. `front` is false behind the camera.
export function toScreen(x, y, z, camera) {
  _v.set(x, y, z).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * view.w, y: (-_v.y * 0.5 + 0.5) * view.h, front: _v.z < 1 && _v.z > -1 };
}

// ---- pointer --------------------------------------------------------------

const pointers = new Map();
let pinchStart = 0;
let downAt = null;

function info(e) {
  const r = stageEl.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  return { x, y, nx: (x / r.width) * 2 - 1, ny: -((y / r.height) * 2 - 1), dx: e.movementX || 0, dy: e.movementY || 0, touch: e.pointerType === 'touch' };
}

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture?.(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
    downAt = null;
    return;
  }
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  active?.onDown?.(info(e));
});

canvas.addEventListener('pointermove', e => {
  const prev = pointers.get(e.pointerId);
  const i = info(e);
  if (prev) {
    i.dx = e.clientX - prev.x; i.dy = e.clientY - prev.y;
    prev.x = e.clientX; prev.y = e.clientY;
  }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchStart > 0 && d > 0) { active?.onPinch?.(d / pinchStart); pinchStart = d; }
    return;
  }
  i.dragging = pointers.size === 1;
  active?.onMove?.(i);
  dirty = true;
});

function release(e) {
  const had = pointers.delete(e.pointerId);
  if (!had) return;
  const i = info(e);
  active?.onUp?.(i);
  if (downAt && e.type === 'pointerup') {
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    if (moved < 7 && performance.now() - downAt.t < 600) active?.onTap?.(i);
  }
  if (pointers.size === 0) downAt = null;
  dirty = true;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', e => { if (!pointers.has(e.pointerId)) active?.onLeave?.(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); active?.onWheel?.(e.deltaY); dirty = true; }, { passive: false });
