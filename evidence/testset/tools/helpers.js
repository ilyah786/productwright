// Page-side helpers for the probes. tools/build.mjs copies into each probe only the helpers it uses,
// so every probe in a case.json is one self-contained function. Each helper starts with "function" or
// "async function" at the start of a line; build.mjs splits the file there.

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function box(el) {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
}

// Any CSS colour to [r, g, b, a] (0-255, alpha 0-1), through a 1x1 canvas.
function rgba(s) {
  if (!rgba.ctx) { const c = document.createElement('canvas'); c.width = 1; c.height = 1; rgba.ctx = c.getContext('2d', { willReadFrequently: true }); }
  const c = rgba.ctx; c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = s; c.fillRect(0, 0, 1, 1);
  const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
}

function over(top, bot) {
  const a = top[3] + bot[3] * (1 - top[3]); if (!a) return [0, 0, 0, 0];
  return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat(a);
}

function lum(c) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}

function ratio(a, b) {
  const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100;
}

// The colour behind an element: its own background and its ancestors' backgrounds, including the
// ::before / ::after layers of its ancestors, composited over white.
function backdrop(el) {
  const layers = [];
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    if (n !== el) for (const p of ['::after', '::before']) { const ps = getComputedStyle(n, p); if (ps.content !== 'none' && ps.content !== 'normal') layers.push(rgba(ps.backgroundColor)); }
    layers.push(rgba(getComputedStyle(n).backgroundColor));
  }
  let c = [255, 255, 255, 1];
  for (let i = layers.length - 1; i >= 0; i--) c = over(layers[i], c);
  return c;
}

function contrastOf(el, colour) {
  const bg = backdrop(el); const fg = over(rgba(colour || getComputedStyle(el).color), bg);
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  return { ratio: ratio(fg, bg), fg: hex(fg), bg: hex(bg) };
}

function textRects(el) {
  const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) { if (!t.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(t); for (const x of r.getClientRects()) if (x.width > 0 && x.height > 0) out.push(x); }
  return out;
}

function lineCount(el) {
  return new Set(textRects(el).map((r) => Math.round(r.top))).size;
}

// Words of an element's text whose letters sit on more than one line.
function midWordBreaks(el) {
  const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) {
    const re = /\S+/g; let m;
    while ((m = re.exec(t.data))) {
      const tops = new Set();
      for (let i = m.index; i < m.index + m[0].length; i++) { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const x = r.getClientRects()[0]; if (x && x.width > 0) tops.add(Math.round(x.top)); }
      if (tops.size > 1) out.push(m[0]);
    }
  }
  return out;
}

// Sum of the layout-shift entries the page has recorded, after waiting.
async function layoutShift(waitMs) {
  await sleep(waitMs);
  return new Promise((res) => {
    let total = 0, count = 0;
    const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { total += e.value; count++; } });
    po.observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => { po.disconnect(); res({ total: Math.round(total * 1000) / 1000, count }); }, 150);
  });
}

// What the page asks for and changes during a window: timers, animation frames, DOM mutations.
async function activity(ms) {
  const w = window, st = w.setTimeout, si = w.setInterval, raf = w.requestAnimationFrame;
  let timers = 0, frames = 0, mutations = 0;
  w.setTimeout = function () { timers++; return st.apply(w, arguments); };
  w.setInterval = function () { timers++; return si.apply(w, arguments); };
  w.requestAnimationFrame = function () { frames++; return raf.apply(w, arguments); };
  const mo = new MutationObserver((l) => { mutations += l.length; });
  mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  await new Promise((r) => st.call(w, r, ms));
  mo.disconnect(); w.setTimeout = st; w.setInterval = si; w.requestAnimationFrame = raf;
  return { timers, frames, mutations };
}

// A simplified accessible name: aria-labelledby, aria-label, then visible or visually hidden text and alt text.
function accName(el) {
  const ids = el.getAttribute('aria-labelledby');
  if (ids) { const s = ids.split(/\s+/).map((id) => { const n = document.getElementById(id); return n ? n.textContent : ''; }).join(' ').trim(); if (s) return s; }
  const al = el.getAttribute('aria-label'); if (al && al.trim()) return al.trim();
  const walk = (n) => {
    let s = '';
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { s += c.data; continue; }
      if (c.nodeType !== 1 || c.hidden || c.getAttribute('aria-hidden') === 'true') continue;
      const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (c.tagName === 'IMG') s += c.getAttribute('alt') || '';
      else if (c.getAttribute('aria-label')) s += ' ' + c.getAttribute('aria-label') + ' ';
      else s += ' ' + walk(c) + ' ';
    }
    return s;
  };
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
    const l = el.labels && el.labels[0]; if (l) return walk(l).replace(/\s+/g, ' ').trim();
    return (el.getAttribute('placeholder') || el.getAttribute('title') || '').trim();
  }
  return walk(el).replace(/\s+/g, ' ').trim() || (el.getAttribute('title') || '').trim();
}

function isFixed(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return n;
  return null;
}

// Whether some scrolling box (or the page itself) can bring an element into view along an axis.
function scroller(el, axis) {
  const fixedRoot = isFixed(el);
  for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const cs = getComputedStyle(n); const o = axis === 'x' ? cs.overflowX : cs.overflowY;
    const can = axis === 'x' ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1;
    if (can && (o === 'auto' || o === 'scroll')) return n;
    if (n === fixedRoot) return null;
  }
  if (fixedRoot) return null;
  const se = document.scrollingElement; const blocked = (s) => s === 'hidden' || s === 'clip';
  const h = getComputedStyle(document.documentElement), b = getComputedStyle(document.body);
  const o = axis === 'x' ? [h.overflowX, b.overflowX] : [h.overflowY, b.overflowY];
  const can = axis === 'x' ? se.scrollWidth > innerWidth + 1 : se.scrollHeight > innerHeight + 1;
  return can && !blocked(o[0]) && !blocked(o[1]) ? se : null;
}

function offscreen(el) {
  const r = el.getBoundingClientRect(); const out = [];
  if (r.right > innerWidth + 1) out.push('right'); if (r.left < -1) out.push('left');
  if (r.bottom > innerHeight + 1) out.push('bottom'); if (r.top < -1) out.push('top');
  return out;
}

// An off-screen side that no scrolling can bring into view.
function unreachable(el) {
  return offscreen(el).filter((side) => !scroller(el, side === 'left' || side === 'right' ? 'x' : 'y'));
}

// What is on top at the centre of an element, when it is not the element itself or inside it.
function coveredBy(el) {
  const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return t && t !== el && !el.contains(t) ? t : null;
}

function overlapArea(a, b) {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? Math.round(w * h) : 0;
}

function describe(el) {
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');
}

function contentBox(el) {
  // The box inside padding and border, where text and children go.
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el), n = (p) => parseFloat(cs[p]) || 0;
  const left = r.left + n('borderLeftWidth') + n('paddingLeft'), right = r.right - n('borderRightWidth') - n('paddingRight');
  const top = r.top + n('borderTopWidth') + n('paddingTop'), bottom = r.bottom - n('borderBottomWidth') - n('paddingBottom');
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}

function textWidth(el, s) {
  // Width of the string s in el's font, as the browser would draw it on one line.
  const cs = getComputedStyle(el), ctx = document.createElement('canvas').getContext('2d');
  ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  return ctx.measureText(s).width + (parseFloat(cs.letterSpacing) || 0) * s.length;
}

function widestWord(el) {
  return Math.max(0, ...el.textContent.trim().split(/\s+/).map((w) => textWidth(el, w)));
}

function pageRight() {
  // Rightmost edge of the page's content (text, and elements with no element inside them) that is not inside a box
  // that clips or scrolls it. Containers are left out: a bar or block that spans the width only follows the screen.
  let right = 0;
  const clipped = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return true; return false; };
  for (const el of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE'].includes(el.tagName) || el.closest('svg') && el.tagName !== 'svg' || !el.checkVisibility() || clipped(el)) continue;
    if (!el.children.length || el.tagName === 'svg') right = Math.max(right, el.getBoundingClientRect().right);
    for (const n of el.childNodes) { if (n.nodeType !== 3 || !n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const x of r.getClientRects()) right = Math.max(right, x.right); }
  }
  return right;
}
