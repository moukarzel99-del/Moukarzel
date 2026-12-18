// Ties the scenes to the page: routing, transitions between views, and the
// text and buttons around the 3D stage.
import { brand, projects, floorNames } from '../content.js';
import * as E from './engine.js';
import { createHall } from './hall.js';
import { createExterior } from './exterior.js';
import { createApartment } from './apartment.js';
import { planA } from './plan-a.js';

const plans = { A: planA };
const $ = id => document.getElementById(id);
const body = document.body;

for (const p of projects) {
  const n = p.building.floors * p.building.perFloor;
  p.homes = Array.from({ length: n }, (_, i) => ({
    no: i + 1,
    floor: Math.floor(i / p.building.perFloor),
    status: p.status?.[i + 1] || 'available',
  }));
  p.free = p.homes.filter(h => h.status === 'available').length;
}

// ---- routes: plain hash names, e.g. #orchard, #orchard-homes, #orchard-2, #orchard-2-salon

function parse(hash) {
  const [pid, a, b] = (hash || '').replace(/^#/, '').split('-');
  const project = projects.find(p => p.id === pid);
  if (!project) return { view: 'hall' };
  if (!a) return { view: 'project', project };
  if (a === 'homes') return { view: 'chooser', project };
  const home = project.homes[Number(a) - 1];
  if (!home) return { view: 'chooser', project };
  if (b && plans[project.plan].views[b]) return { view: 'tour', project, home, room: b };
  return { view: 'plan', project, home };
}
const href = {
  hall: () => '#gallery',
  project: p => `#${p.id}`,
  chooser: p => `#${p.id}-homes`,
  plan: (p, h) => `#${p.id}-${h.no}`,
  tour: (p, h, room) => `#${p.id}-${h.no}-${room}`,
};
function go(hash) {
  if (location.hash === hash) route(); else location.hash = hash;
}

let hall, ext, state = { view: 'boot' }, running = false, queued = false;
const apartments = new Map();
const trail = [];   // rooms visited in the current walkthrough, for the Back button

function apartment(planId) {
  let a = apartments.get(planId);
  if (!a) {
    a = createApartment(plans[planId], {
      onEnter: room => go(href.tour(state.project, state.home, room)),
      onStep: room => go(href.tour(state.project, state.home, room)),
      onLook: marker,
    });
    apartments.set(planId, a);
  }
  return a;
}

// ---- text around the stage -------------------------------------------------------

const noun = p => p.unit.toLowerCase();
const homeName = (p, h) => `${p.unit} ${h.no}`;
const statusWord = s => s[0].toUpperCase() + s.slice(1);
const specLine = plan => `${plan.beds} bedrooms · ${plan.interior} m² · ${plan.terrace} m² terrace`;

function fill(s) {
  const p = s.project, up = $('up-link');
  if (s.view === 'hall') { up.textContent = ''; }
  if (s.view === 'project') {
    up.textContent = '← Gallery'; up.href = href.hall();
    $('p-place').textContent = p.place;
    $('p-name').textContent = p.name;
    $('p-meta').textContent = `${p.homes.length} ${p.units} · ${p.free} available · ${p.completion}`;
    $('p-line').textContent = p.line;
    $('p-step').href = href.chooser(p);
    angles(p);
  }
  if (s.view === 'chooser') {
    up.textContent = '← Exterior'; up.href = href.project(p);
    $('c-title').textContent = `Choose your ${noun(p)}`;
    $('unit-card').hidden = true;
  }
  if (s.view === 'plan') {
    const plan = plans[p.plan];
    up.textContent = `← All ${p.units}`; up.href = href.chooser(p);
    $('a-floor').textContent = `${p.name} · ${floorNames[s.home.floor]}`;
    $('a-name').textContent = homeName(p, s.home);
    $('a-specs').innerHTML = [
      ['Bedrooms', plan.beds], ['Bathrooms', plan.baths], ['Interior', `${plan.interior} m²`], ['Terrace', `${plan.terrace} m²`], ['Garden', `${plan.garden} m²`], ['Status', statusWord(s.home.status)],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('a-enter').href = href.tour(p, s.home, plan.start);
  }
  if (s.view === 'tour') {
    const plan = plans[p.plan], v = plan.views[s.room];
    up.textContent = 'Leave'; up.href = href.plan(p, s.home);
    $('t-project').textContent = p.name;
    $('t-home').textContent = homeName(p, s.home);
    $('t-room').textContent = v.name;
    $('t-note').textContent = v.note;
    $('t-specs').textContent = specLine(plan);
    $('t-links').innerHTML = '';
    for (const l of v.links) {
      const li = document.createElement('li'), btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = `${plan.views[l.to].name}<span aria-hidden="true">→</span>`;
      btn.addEventListener('click', () => go(href.tour(p, s.home, l.to)));
      li.append(btn); $('t-links').append(li);
    }
    const i = plan.order.indexOf(s.room), next = plan.order[(i + 1) % plan.order.length];
    $('tour-next-label').innerHTML = `<span class="wide-only">To</span> ${plan.views[next].name}`;
    $('tour-next').onclick = () => go(href.tour(p, s.home, next));
    const prev = trail.length > 1 ? trail[trail.length - 2] : null;
    $('tour-back-label').innerHTML = prev ? `Back <span class="wide-only">to ${plan.views[prev].name}</span>` : 'Leave';
    $('tour-back').onclick = () => {
      if (!prev) return go(href.plan(p, s.home));
      trail.splice(-2, 2);
      go(href.tour(p, s.home, prev));
    };
    for (const d of $('mm-dots').children) d.setAttribute('aria-current', String(d.dataset.view === s.room));
    $('t-hint').textContent = E.coarse ? 'Drag the view to look around. Tap a name to walk there.' : 'Drag the view to look around. The arrow keys step through the rooms.';
  }
  document.title = s.view === 'hall' ? `${brand.name} residence showroom` : `${s.view === 'project' || s.view === 'chooser' ? p.name : homeName(p, s.home) + ', ' + p.name} · ${brand.name}`;
}

// thumbnails of the building from four sides; each moves the camera
const angleCache = new Map();
function angles(p) {
  const box = $('p-angles');
  box.innerHTML = '';
  const names = [['hero', 'Corner view'], ['front', 'Front'], ['right', 'East corner'], ['above', 'From above']];
  let shots = angleCache.get(p.id);
  if (!shots) {
    shots = names.map(([n]) => ext.still(p, n, 228, 156));
    angleCache.set(p.id, shots);
  }
  names.forEach(([n, label], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.append(shots[i]);
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(i === 0));
    b.addEventListener('click', () => {
      for (const o of box.children) o.setAttribute('aria-pressed', String(o === b));
      ext.moveTo(n, 1.5);
    });
    box.append(b);
  });
}

function minimap(a) {
  const plan = a.plan, bd = plan.bounds, W = bd.x1 - bd.x0, D = bd.z1 - bd.z0;
  const pic = a.minimap.canvas;
  pic.id = 'mm-img';
  pic.setAttribute('role', 'img');
  pic.setAttribute('aria-label', 'Floor plan of this home, north at the top');
  if ($('mm-img') !== pic) $('mm-img').replaceWith(pic);
  $('minimap').style.aspectRatio = String(a.minimap.aspect);
  $('mm-scale').querySelector('i').style.width = `${(5 / W) * $('minimap').clientWidth || 60}px`;
  const dots = $('mm-dots');
  dots.innerHTML = '';
  for (const [id, v] of Object.entries(plan.views)) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.view = id;
    b.style.left = `${((v.pos[0] - bd.x0) / W) * 100}%`;
    b.style.top = `${((v.pos[1] - bd.z0) / D) * 100}%`;
    b.setAttribute('aria-label', `Go to ${v.name}`);
    b.addEventListener('click', () => go(href.tour(state.project, state.home, id)));
    dots.append(b);
  }
}
function marker(t) {
  const a = E.getActive();
  if (!a?.plan) return;
  const bd = a.plan.bounds, you = $('mm-you');
  you.style.left = `${((t.x - bd.x0) / (bd.x1 - bd.x0)) * 100}%`;
  you.style.top = `${((t.z - bd.z0) / (bd.z1 - bd.z0)) * 100}%`;
  you.firstElementChild.style.transform = `rotate(${t.yaw}rad)`;
}

// ---- moving between views ----------------------------------------------------------

const setView = v => { body.dataset.view = v; };

function enter(s) {
  setView(s.view);
  E.measure();   // the stage is narrower during the walkthrough
  if (s.view === 'hall') { E.setActive(hall); hall.release(); hall.arrive(); return; }
  if (s.view === 'project' || s.view === 'chooser') {
    ext.show(s.project, s.project.homes);
    ext.setMode(s.view === 'chooser' ? 'chooser' : 'hero');
    E.setActive(ext);
    ext.snap(s.view === 'chooser' ? 'chooser' : 'hero');
    return;
  }
  const a = apartment(s.project.plan);
  a.prepare();
  minimap(a);
  // the model is framed in the space left free by the header and by the text under it
  a.pads.top = $('up-link').getBoundingClientRect().bottom + 14;
  a.pads.bottom = innerHeight - $('plan-copy').getBoundingClientRect().top + 16;
  if (s.view === 'plan') { a.rig('doll'); E.setActive(a); a.dollSnap(); }
  else { a.rig('tour'); E.setActive(a); a.tourSnap(s.room); }
}

async function transition(from, to) {
  closeSheets();
  const same = from.project && from.project === to.project;
  const sameHome = same && from.home && from.home === to.home;
  if (to.view === 'tour') { if (!sameHome || from.view !== 'tour') trail.length = 0; if (trail[trail.length - 1] !== to.room) trail.push(to.room); }

  // room to room
  if (from.view === 'tour' && to.view === 'tour' && sameHome) {
    fill(to);
    await apartment(to.project.plan).step(to.room);
    return;
  }
  // into a frame on the gallery wall
  if (from.view === 'hall' && to.view === 'project') {
    setView('moving');
    await hall.flyInto(to.project.id);
    fill(to);
    const fade = E.dissolve(() => { enter(to); ext.snap('poster'); hall.release(); }, 0.9);
    await Promise.all([fade, ext.moveTo('hero', 2.0, E.ease.out)]);
    return;
  }
  // back out of the picture
  if (from.view === 'project' && to.view === 'hall') {
    fill(to);
    const fade = E.dissolve(() => { enter(to); }, 0.8);
    await Promise.all([fade, hall.flyOut(from.project.id)]);
    return;
  }
  // building in its setting <-> the model on its own
  if (same && ((from.view === 'project' && to.view === 'chooser') || (from.view === 'chooser' && to.view === 'project'))) {
    fill(to);
    const fade = E.dissolve(() => { setView(to.view); ext.setMode(to.view === 'chooser' ? 'chooser' : 'hero'); }, 0.8);
    await Promise.all([fade, ext.moveTo(to.view === 'chooser' ? 'chooser' : 'hero', 1.5)]);
    return;
  }
  // a home picked on the building: its plan settles into view
  if (to.view === 'plan' && from.view !== 'tour') {
    const a = apartment(to.project.plan);
    fill(to);
    const fade = E.dissolve(() => enter(to), 0.8);
    await Promise.all([fade, a.dollIntro()]);
    return;
  }
  // from the plan down to eye level
  if (from.view === 'plan' && to.view === 'tour' && sameHome) {
    const a = apartment(to.project.plan);
    setView('moving');
    await a.dive(to.room);
    fill(to);
    const fade = E.dissolve(() => enter(to), 0.7);
    await Promise.all([fade, a.tourArrive(to.room)]);
    return;
  }
  // back up to the plan
  if (from.view === 'tour' && to.view === 'plan') {
    const a = apartment(to.project.plan);
    fill(to);
    const fade = E.dissolve(() => enter(to), 0.7);
    await Promise.all([fade, a.dollIntro(1.3)]);
    return;
  }
  fill(to);
  await E.dissolve(() => enter(to), 0.7);
}

async function route() {
  if (running) { queued = true; return; }
  running = true;
  try {
    do {
      queued = false;
      const next = parse(location.hash);
      await transition(state, next);
      state = next;
    } while (queued);
  } catch (err) {
    console.error(err);
  } finally {
    running = false;
  }
}

// ---- sheets ------------------------------------------------------------------------

let lastFocus = null;
function openSheet(id) {
  closeSheets();
  lastFocus = document.activeElement;
  $(id).hidden = false;
  $(id).querySelector('[data-close]').focus();
}
function closeSheets() {
  let closed = false;
  for (const s of document.querySelectorAll('.sheet')) { if (!s.hidden) closed = true; s.hidden = true; }
  if (closed) lastFocus?.focus?.();
  return closed;
}
function buildAvailability() {
  $('av-body').innerHTML = projects.map(p => {
    const plan = plans[p.plan];
    const rows = p.homes.map(h => `<tr>
      <td><a href="${href.plan(p, h)}">${homeName(p, h)}</a></td>
      <td><span>${floorNames[h.floor].replace(' floor', '')}</span></td>
      <td><span>${plan.interior} m²</span></td>
      <td><span>${plan.terrace} m²</span></td>
      <td><span class="status" data-status="${h.status}">${statusWord(h.status)}</span></td></tr>`).join('');
    return `<h3>${p.name}</h3><table><thead><tr><th scope="col">Home</th><th scope="col">Floor</th><th scope="col">Interior</th><th scope="col">Terrace</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join('');
}
function openVisit() {
  const s = state, c = brand.contact;
  const what = s.home ? `${homeName(s.project, s.home)} at ${s.project.name}` : s.project ? s.project.name : 'one of your homes';
  $('visit-context').textContent = s.home ? `${s.project.name} · ${homeName(s.project, s.home)}` : s.project ? s.project.name : brand.name;
  $('visit-wa').href = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(`Hello, I would like to arrange a visit to ${what}.`)}`;
  $('visit-phone').textContent = c.phone;
  $('visit-email').textContent = c.email;
  openSheet('visit');
}

// ---- start ---------------------------------------------------------------------------

function poster(p, shot) {
  const c = document.createElement('canvas');
  c.width = shot.width; c.height = shot.height;
  const g = c.getContext('2d'), w = c.width, h = c.height;
  g.drawImage(shot, 0, 0);
  const shade = g.createLinearGradient(0, h * 0.5, 0, h);
  shade.addColorStop(0, 'rgba(12,8,5,0)'); shade.addColorStop(1, 'rgba(12,8,5,0.88)');
  g.fillStyle = shade; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.fillStyle = '#fff6e8';
  g.font = `300 ${Math.round(w * 0.098)}px Fraunces, Georgia, serif`;
  g.fillText(p.name, w / 2, h - h * 0.118);
  g.font = `600 ${Math.round(w * 0.031)}px "Josefin Sans", "Gill Sans", sans-serif`;
  if ('letterSpacing' in g) g.letterSpacing = `${Math.round(w * 0.009)}px`;
  g.fillText(`${p.homes.length} ${p.units}`.toUpperCase(), w / 2, h - h * 0.064);
  return c;
}

async function boot() {
  $('brand-name').textContent = brand.name;
  $('brand-desc').textContent = brand.descriptor;
  $('brand-link').setAttribute('aria-label', `${brand.name}, back to the gallery`);
  $('quote').innerHTML = brand.quote.map(l => `<span>${l}</span>`).join('');
  $('hall-list').innerHTML = projects.map(p => `<li><a href="${href.project(p)}" data-id="${p.id}">${p.name}</a></li>`).join('');
  buildAvailability();

  await Promise.race([
    Promise.all([document.fonts.load('300 60px Fraunces'), document.fonts.load('600 20px "Josefin Sans"')]),
    E.wait(2.5),
  ]).catch(() => {});

  ext = createExterior({
    onUnitPick: u => go(href.plan(state.project, state.project.homes[u.no - 1])),
    onUnitHover: u => {
      const card = $('unit-card');
      card.hidden = !u;
      if (!u) return;
      const p = state.project, h = p.homes[u.no - 1];
      $('uc-floor').textContent = floorNames[h.floor];
      $('uc-name').textContent = homeName(p, h);
      $('uc-specs').textContent = specLine(plans[p.plan]);
      $('uc-status').textContent = statusWord(h.status);
      $('uc-status').dataset.status = h.status;
    },
  });
  const posters = [];
  for (const [i, p] of projects.entries()) {
    posters.push({ id: p.id, canvas: poster(p, ext.still(p, 'poster', 640, 820)) });
    $('loader-bar').style.width = `${((i + 1) / (projects.length + 1)) * 100}%`;
    await E.nextFrame();
  }
  hall = createHall(posters, {
    onPick: id => go(`#${id}`),
    onHover: id => { for (const a of $('hall-list').querySelectorAll('a')) a.classList.toggle('is-hover', a.dataset.id === id); },
    // the line of text belongs to the corridor: it gives way as the frames come close
    onProgress: p => {
      $('quote').style.opacity = String(1 - E.smooth(0.42, 0.8, p));
      $('quote').style.transform = `translateY(${(-p * 26).toFixed(1)}px)`;
      $('hall-foot').style.opacity = String(E.smooth(0.62, 0.96, p));
    },
  });
  for (const a of $('hall-list').querySelectorAll('a')) {
    a.addEventListener('pointerenter', () => hall.setHover(a.dataset.id));
    a.addEventListener('pointerleave', () => hall.setHover(null));
    a.addEventListener('focus', () => hall.setHover(a.dataset.id));
    a.addEventListener('blur', () => hall.setHover(null));
  }

  const first = parse(location.hash);
  if (first.view === 'tour') trail.push(first.room);
  fill(first);
  enter(first);
  state = first;
  $('loader-bar').style.width = '100%';
  if (first.view === 'hall') hall.intro();
  if (first.view === 'plan') apartment(first.project.plan).dollIntro();
  window.addEventListener('hashchange', route);
}

$('open-availability').addEventListener('click', () => openSheet('availability'));
$('open-visit').addEventListener('click', openVisit);
$('a-visit').addEventListener('click', openVisit);
$('t-visit').addEventListener('click', openVisit);
for (const s of document.querySelectorAll('.sheet')) {
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]') || e.target.closest('td a')) closeSheets(); });
}
// the plan is framed around the text under it, which reflows when the window changes
window.addEventListener('resize', () => {
  if (state.view !== 'plan') return;
  const a = apartment(state.project.plan);
  a.pads.top = $('up-link').getBoundingClientRect().bottom + 14;
  a.pads.bottom = innerHeight - $('plan-copy').getBoundingClientRect().top + 16;
});
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (closeSheets()) return;
    const s = state;
    if (s.view === 'tour') go(href.plan(s.project, s.home));
    else if (s.view === 'plan') go(href.chooser(s.project));
    else if (s.view === 'chooser') go(href.project(s.project));
    else if (s.view === 'project') go(href.hall());
  }
  if (state.view === 'tour' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    if (e.target.closest?.('.sheet')) return;
    e.preventDefault();
    (e.key === 'ArrowRight' ? $('tour-next') : $('tour-back')).click();
  }
});

boot().catch(err => {
  console.error(err);
  $('loader-text').textContent = 'This device could not start the 3D view.';
});
