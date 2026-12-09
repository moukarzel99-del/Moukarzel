// Small helpers for building DOM nodes without innerHTML, so text that a
// person typed can never be interpreted as markup.

const SVG_NS = 'http://www.w3.org/2000/svg';
const AS_PROPERTY = new Set(['value', 'checked', 'selected', 'disabled']);

function append(el, children) {
  for (const child of children) {
    if (child == null || child === false || child === true) continue;
    if (Array.isArray(child)) append(el, child);
    else el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

function setProps(el, props, isSvg) {
  if (!props) return;
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      Object.assign(el.dataset, value);
    } else if (!isSvg && AS_PROPERTY.has(key)) {
      el[key] = value;
    } else if (value === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, String(value));
    }
  }
}

/** Create an HTML element: h('p', { class: 'note' }, 'text', child) */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  setProps(el, props, false);
  append(el, children);
  return el;
}

/** Create an SVG element. */
export function s(tag, props, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  setProps(el, props, true);
  append(el, children);
  return el;
}

// 24x24 line icons. Each entry is a list of [tag, attributes].
const ICONS = {
  gauge: [
    ['path', { d: 'M5 17a8 8 0 1 1 14 0' }],
    ['path', { d: 'M12 13l3.4-4.6' }],
    ['circle', { cx: 12, cy: 13, r: 1.3, fill: 'currentColor', stroke: 'none' }],
  ],
  receipt: [
    ['path', { d: 'M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z' }],
    ['path', { d: 'M9 8h6M9 12h6' }],
  ],
  chart: [
    ['path', { d: 'M4 20h16' }],
    ['path', { d: 'M5 15l4-4 3 3 6-8' }],
  ],
  shield: [
    ['path', { d: 'M12 3l7 2.8V11c0 4.4-2.9 7.9-7 10-4.1-2.1-7-5.6-7-10V5.8z' }],
    ['path', { d: 'M9 12l2.2 2.2L15.2 10' }],
  ],
  bubble: [['path', { d: 'M4 5h16v11H10l-5 4v-4H4z' }]],
  copy: [
    ['path', { d: 'M9 9h10v11H9z' }],
    ['path', { d: 'M15 9V4H5v11h4' }],
  ],
  bookmark: [['path', { d: 'M7 4h10v16l-5-3.6L7 20z' }]],
  pencil: [['path', { d: 'M4 20l1-4.2L15.8 5 19 8.2 8.2 19z' }]],
  trash: [
    ['path', { d: 'M5 7h14M10 7V4h4v3' }],
    ['path', { d: 'M7 7l1 13h8l1-13' }],
  ],
  external: [
    ['path', { d: 'M14 5h5v5M19 5l-8 8' }],
    ['path', { d: 'M11 7H6v11h11v-5' }],
  ],
  ok: [
    ['circle', { cx: 12, cy: 12, r: 9 }],
    ['path', { d: 'M8 12.2l2.6 2.6L16 9.4' }],
  ],
  over: [
    ['path', { d: 'M12 3.5l9.5 16.5h-19z' }],
    ['path', { d: 'M12 10v4.5M12 17.2v.3' }],
  ],
  under: [
    ['circle', { cx: 12, cy: 12, r: 9 }],
    ['path', { d: 'M12 7.5v9M8.5 13l3.5 3.5 3.5-3.5' }],
  ],
  info: [
    ['circle', { cx: 12, cy: 12, r: 9 }],
    ['path', { d: 'M12 11v5.5M12 7.5v.3' }],
  ],
  mail: [
    ['path', { d: 'M4 6h16v12H4z' }],
    ['path', { d: 'M4 7l8 6 8-6' }],
  ],
};

/** A decorative icon; the text next to it carries the meaning. */
export function icon(name) {
  const parts = ICONS[name] || [];
  return s(
    'svg',
    {
      class: 'icon',
      viewBox: '0 0 24 24',
      width: 24,
      height: 24,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    parts.map(([tag, attrs]) => s(tag, attrs)),
  );
}
