// Capture: record what a screen looks like, separately from judging it.
// One capture = one screen, in one state, under one set of conditions (width, text size, theme).
import type { Page, BrowserContext, Browser } from 'playwright';
import type { Capture, Conditions } from './types.ts';
import { IN_SENTENCE } from './inline-target.ts';
import { CAPTURE_SCHEMA, TOOL_NAME, TOOL_VERSION, DEFAULT_TEXT_PX, LARGEST_TEXT_PX } from './constants.ts';

export type CaptureOptions = {
  maxElements?: number;      // default 1500
  settleMs?: number;         // quiet time after load, default 400
  idleTimeoutMs?: number;    // how long to wait for the network to go idle, default 3000
  largestTextPx?: number;    // the browser default font size that "largest" means (default LARGEST_TEXT_PX)
  loadingTimeoutMs?: number; // how long to wait for a loading indicator to go away, default 8000
  afterLoad?: (page: Page) => Promise<void>;   // steps to take after the address loads and before the capture (sign in, open a file); a failure here is a coverage gap
  markSelectors?: string[];  // elements matching any of these are recorded as regions of interest (used by test sets to say where the fault is)
};

// Runs before any page script: collects layout shifts and counts DOM changes.
const INIT = `(() => {
  const s = (window.__sr = { ls: [], mut: [] });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        s.ls.push({ value: e.value, time: e.startTime, nodes: (e.sources || []).map((x) => x.node).filter(Boolean) });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (err) {}
  const start = () => { try { new MutationObserver((l) => { s.mut.push([performance.now(), l.length]); if (s.mut.length > 5000) s.mut.splice(0, 2500); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (err) {} };
  if (document.documentElement) start(); else document.addEventListener('readystatechange', start, { once: true });
})();`;

// Runs in the page. Plain JavaScript in a string so nothing in it depends on the build.
const COLLECT = `(opts) => {
  const max = opts.maxElements, markSels = opts.markSelectors || [];
  const esc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : s);
  const selCache = new WeakMap();
  const selOf = (el) => {
    if (selCache.has(el)) return selCache.get(el);
    let out;
    if (el === document.documentElement) out = 'html';
    else if (el === document.body) out = 'body';
    else if (el.id && document.querySelectorAll('#' + esc(el.id)).length === 1) out = '#' + esc(el.id);
    else {
      const tid = el.getAttribute && el.getAttribute('data-testid');
      if (tid && document.querySelectorAll('[data-testid="' + tid + '"]').length === 1) out = '[data-testid="' + tid + '"]';
      else {
        const p = el.parentElement; const tag = el.tagName.toLowerCase();
        if (!p) out = tag;
        else {
          const same = [...p.children].filter((c) => c.tagName === el.tagName);
          out = selOf(p) + ' > ' + tag + (same.length > 1 ? ':nth-of-type(' + (same.indexOf(el) + 1) + ')' : '');
        }
      }
    }
    selCache.set(el, out); return out;
  };
  const sx = window.scrollX, sy = window.scrollY;
  const r4 = (r) => [Math.round((r.left + sx) * 10) / 10, Math.round((r.top + sy) * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10];
  const clips = (cs) => /hidden|clip/.test(cs.overflowX + ' ' + cs.overflowY);   // scrollable boxes do not count: their content can be reached
  // A box that scrolls lets its content be reached, so it does not cut anything. Neither does a box that hides overflow when a scrolling box sits
  // between it and the element on that axis: what it hides is the far end of a list, not a piece of the element.
  const scrollsOn = (p, cs, x) => /auto|scroll/.test(x ? cs.overflowX : cs.overflowY) && (x ? p.scrollWidth > p.clientWidth + 1 : p.scrollHeight > p.clientHeight + 1);
  const clipOf = (el) => {
    let l = -Infinity, t = -Infinity, r = Infinity, b = Infinity, any = false, px = false, py = false;
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (scrollsOn(p, cs, true)) px = true; if (scrollsOn(p, cs, false)) py = true;
      if (!clips(cs)) { if (cs.position === 'fixed') break; continue; }
      const q = p.getBoundingClientRect();
      if (/hidden|clip/.test(cs.overflowX) && !px) { any = true; l = Math.max(l, q.left + p.clientLeft); r = Math.min(r, q.left + p.clientLeft + p.clientWidth); }
      if (/hidden|clip/.test(cs.overflowY) && !py) { any = true; t = Math.max(t, q.top + p.clientTop); b = Math.min(b, q.top + p.clientTop + p.clientHeight); }
      if (cs.position === 'fixed') break;
    }
    if (!any) return null;
    const f = (v, d) => (Number.isFinite(v) ? v : d);
    const L = f(l, -1e6), T = f(t, -1e6), R = f(r, 1e6), B = f(b, 1e6);
    return [Math.round((L + sx) * 10) / 10, Math.round((T + sy) * 10) / 10, Math.round((R - L) * 10) / 10, Math.round((B - T) * 10) / 10];
  };
  // Colour and contrast, measured the same way on every run: the text colour over the first opaque background behind it.
  // null when a background image or gradient is in the way, or the colour is not plain rgb.
  const parseC = (v) => { const m = /^rgba?\\(([^)]+)\\)$/.exec(v); if (!m) return null; const q = m[1].split(/[,\\s\\/]+/).filter(Boolean).map(Number); return q.length >= 3 && q.every(Number.isFinite) ? [q[0], q[1], q[2], q.length > 3 ? q[3] : 1] : null; };
  const mix = (c, u, a) => [0, 1, 2].map((i) => c[i] * a + u[i] * (1 - a));
  const rootCs = getComputedStyle(document.documentElement);
  const canvas = /dark/.test(rootCs.colorScheme) && matchMedia('(prefers-color-scheme: dark)').matches ? [18, 18, 18] : [255, 255, 255];
  const bgCache = new WeakMap();
  const bgOf = (el) => {
    if (!el) return canvas;
    if (bgCache.has(el)) return bgCache.get(el);
    const cs = getComputedStyle(el); let out;
    if (cs.backgroundImage !== 'none') out = null;
    else { const c = parseC(cs.backgroundColor); if (!c) out = null; else if (c[3] >= 1) out = [c[0], c[1], c[2]]; else { const u = bgOf(el.parentElement); out = u ? (c[3] <= 0 ? u : mix(c, u, c[3])) : null; } }
    bgCache.set(el, out); return out;
  };
  const opCache = new WeakMap();
  const opOf = (el) => { if (!el) return 1; if (opCache.has(el)) return opCache.get(el); const o = Number(getComputedStyle(el).opacity) * opOf(el.parentElement); opCache.set(el, o); return o; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  // How much of an element can be seen: five points (centre and corners). A point outside a box that hides overflow is "cut";
  // a point outside a box that scrolls is "out" (it can be reached by scrolling); a point where some unrelated element is on top is "covered".
  // Points outside the window can only be judged for "cut" and "out".
  const BIG = [-1e6, -1e6, 1e6, 1e6];
  const viewCache = new WeakMap();
  const viewOf = (el) => {   // window-coordinate boxes that el's ancestors let through: h for boxes that hide, s for boxes that scroll
    const p = el.parentElement; if (!p || p === document.documentElement) return { h: BIG, s: BIG };
    if (viewCache.has(p)) return viewCache.get(p);
    const cs = getComputedStyle(p); const up = cs.position === 'fixed' ? { h: BIG, s: BIG } : viewOf(p); const h = up.h.slice(), s = up.s.slice();
    if (p !== document.body) {
      const q = p.getBoundingClientRect(); const lo = [q.left + p.clientLeft, q.top + p.clientTop], hi = [lo[0] + p.clientWidth, lo[1] + p.clientHeight];
      [cs.overflowX, cs.overflowY].forEach((o, k) => {
        if (o === 'visible') return;
        if (scrollsOn(p, cs, k === 0)) { s[k] = Math.max(s[k], h[k], lo[k]); s[k + 2] = Math.min(s[k + 2], h[k + 2], hi[k]); h[k] = -1e6; h[k + 2] = 1e6; }
        else if (/auto|scroll/.test(o)) { s[k] = Math.max(s[k], lo[k]); s[k + 2] = Math.min(s[k + 2], hi[k]); }
        else { h[k] = Math.max(h[k], lo[k]); h[k + 2] = Math.min(h[k + 2], hi[k]); }
      });
    }
    const v = { h, s }; viewCache.set(p, v); return v;
  };
  const outside = (x, y, v) => x < v[0] - 0.5 || x > v[2] + 0.5 || y < v[1] - 0.5 || y > v[3] + 0.5;
  const seenOf = (el, rect) => {
    const d = Math.min(3, rect.width / 4, rect.height / 4), v = getComputedStyle(el).position === 'fixed' ? { h: BIG, s: BIG } : viewOf(el);
    const pts = [[rect.left + rect.width / 2, rect.top + rect.height / 2], [rect.left + d, rect.top + d], [rect.right - d, rect.top + d], [rect.left + d, rect.bottom - d], [rect.right - d, rect.bottom - d]];
    let cut = 0, out = 0, covered = 0, by = null;
    for (const [x, y] of pts) {
      if (outside(x, y, v.h)) { cut++; continue; }
      if (outside(x, y, v.s)) { out++; continue; }
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || top === el || el.contains(top) || top.contains(el)) continue;
      covered++; if (!by) by = top;
    }
    return cut || out || covered ? Object.assign({ cut, out, covered }, by ? { by: selOf(by) } : {}) : null;
  };
  const inSentence = opts.inSentence;
  const INTERACTIVE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=switch],[tabindex]:not([tabindex="-1"])';
  const elements = []; let truncated = false;
  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
  for (let el = walker.currentNode; el; el = walker.nextNode()) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'template') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (elements.length >= max) { truncated = true; break; }
    const style = { fontSize: cs.fontSize, color: cs.color };
    if (cs.position !== 'static') style.position = cs.position;
    if (cs.overflowX !== 'visible') style.overflowX = cs.overflowX;
    if (cs.overflowY !== 'visible') style.overflowY = cs.overflowY;
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') style.backgroundColor = cs.backgroundColor;
    if (cs.lineHeight !== 'normal') style.lineHeight = cs.lineHeight;
    if (cs.opacity !== '1') style.opacity = cs.opacity;
    if (cs.zIndex !== 'auto') style.zIndex = cs.zIndex;
    if (cs.whiteSpace !== 'normal') style.whiteSpace = cs.whiteSpace;
    if (cs.textOverflow !== 'clip') style.textOverflow = cs.textOverflow;
    if (cs.display !== 'block') style.display = cs.display;
    let depth = 0; for (let p = el.parentElement; p; p = p.parentElement) depth++;
    const e = { sel: selOf(el), tag, depth, box: r4(rect), style };
    // Role and accessible name as the browser computes them (needs the launch flag in runner.ts); the attributes when it does not say.
    const cr = el.computedRole; const role = cr && cr !== 'generic' && cr !== 'none' && cr !== 'presentation' ? cr : el.getAttribute('role'); if (role) e.role = role;
    let name = el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title');
    if (role && typeof el.computedName === 'string' && el.computedName) name = el.computedName;
    if (name) e.name = name.replace(/\\s+/g, ' ').trim().slice(0, 80);
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) e.scroll = [el.scrollWidth, el.scrollHeight, el.clientWidth, el.clientHeight];
    if (el.matches(INTERACTIVE)) e.interactive = true;
    if (e.interactive && inSentence(el)) e.inSentence = true;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (own.length) {
      e.text = own.map((n) => n.textContent.trim()).join(' ').replace(/\\s+/g, ' ').slice(0, 80);
      const lines = [];
      for (const n of own) {
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) { if (q.width >= 1 && q.height >= 1 && lines.length < 8) lines.push(r4(q)); }
      }
      if (lines.length) e.lines = lines;
      const fg = parseC(cs.color), bg = bgOf(el);
      if (bg) e.bg = 'rgb(' + bg.map((v) => Math.round(v)).join(', ') + ')';
      if (fg && bg) { const a = fg[3] * opOf(el), c = mix(fg, bg, Math.max(0, Math.min(1, a))), l1 = lum(c), l2 = lum(bg); e.contrast = Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; }
      const clip = clipOf(el); if (clip) e.clip = clip;
      if (clips(cs)) { const q = el.getBoundingClientRect(); const own4 = [q.left + el.clientLeft + sx, q.top + el.clientTop + sy, el.clientWidth, el.clientHeight].map((v) => Math.round(v * 10) / 10);
        if (!e.clip) e.clip = own4; else { const L = Math.max(e.clip[0], own4[0]), T = Math.max(e.clip[1], own4[1]); e.clip = [L, T, Math.min(e.clip[0] + e.clip[2], own4[0] + own4[2]) - L, Math.min(e.clip[1] + e.clip[3], own4[1] + own4[3]) - T].map((v) => Math.round(v * 10) / 10); } }
    } else if (e.interactive || e.scroll) { const clip = clipOf(el); if (clip) e.clip = clip; }
    if (e.text || e.interactive) { const seen = seenOf(el, rect); if (seen) e.seen = seen; }
    if (e.name && e.name === e.text) delete e.name;
    if (markSels.length) { const hit = markSels.filter((q) => { try { return el.matches(q); } catch (err) { return false; } }); if (hit.length) e.marks = hit; }
    elements.push(e);
  }
  const s = window.__sr || { ls: [], mut: [] };
  const now = performance.now();
  const de = document.documentElement;
  const probe = document.createElement('div'); probe.style.cssText = 'font-size:medium;position:absolute;visibility:hidden'; probe.textContent = 'x'; de.appendChild(probe);
  const defaultFont = parseFloat(getComputedStyle(probe).fontSize); probe.remove();
  return {
    got: { innerWidth: window.innerWidth, innerHeight: window.innerHeight, clientWidth: de.clientWidth, scrollWidth: de.scrollWidth, scrollHeight: de.scrollHeight, devicePixelRatio: window.devicePixelRatio,
      rootFontSizePx: parseFloat(getComputedStyle(de).fontSize), defaultFontSizePx: defaultFont, colorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' },
    layoutShift: { cls: Math.round(s.ls.reduce((a, e) => a + e.value, 0) * 10000) / 10000,
      entries: s.ls.slice(0, 50).map((e) => ({ value: Math.round(e.value * 10000) / 10000, time: Math.round(e.time), sources: e.nodes.filter((n) => n.nodeType === 1 && n.isConnected).slice(0, 5).map(selOf) })) },
    mutationsInLastSecond: s.mut.filter((m) => m[0] > now - 1000).reduce((a, m) => a + m[1], 0),
    elements, elementsTruncated: truncated,
  };
}`;

// Opens a fresh browser context for one set of conditions. The caller closes it.
export async function openContext(browser: Browser, c: Conditions, storageState?: string): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: c.width, height: c.height }, colorScheme: c.theme, deviceScaleFactor: 1, ...(storageState ? { storageState } : {}) });
  await context.addInitScript(INIT);
  return context;
}

// Sets the browser's default font size, the way a user does in browser settings. Chromium only.
export async function setTextSize(page: Page, text: Conditions['text'], px: number = LARGEST_TEXT_PX): Promise<void> {
  if (text === 'default') return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.setFontSizes' as any, { fontSizes: { standard: px, fixed: Math.round(px * 13 / DEFAULT_TEXT_PX) } } as any);
}

// "The screen never drew": the page still shows a loading indicator and almost no text of its own.
// An indicator is a visible element that says it is busy (aria-busy, a progress bar with no value) or that carries an endless animation.
// A page full of text with one spinning icon is not loading; under LOADING_TEXT_CHARS characters outside navigation, header, footer and sidebar, it is.
export const LOADING_TEXT_CHARS = 80;
const LOADING = String.raw`(limit) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 && r.bottom > 0 && r.top < innerHeight * 3; };
  const found = new Map();
  const add = (el, why) => { if (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement && vis(el) && !found.has(el)) found.set(el, why); };
  document.querySelectorAll('[aria-busy="true"]').forEach((el) => add(el, 'aria-busy'));
  document.querySelectorAll('[role="progressbar"]:not([aria-valuenow]), progress:not([value])').forEach((el) => add(el, 'progress bar with no value'));
  document.querySelectorAll('animate[repeatCount="indefinite"], animateTransform[repeatCount="indefinite"]').forEach((el) => add(el.closest('svg'), 'endless animation'));
  for (const a of document.getAnimations ? document.getAnimations() : []) {
    const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
    if (t && t.iterations === Infinity && a.playState === 'running' && a.effect.target) add(a.effect.target, 'endless animation');
  }
  if (!found.size) return { indicators: [], textChars: -1 };
  const CHROME = 'nav, header, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"]';
  let chars = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n && chars < limit; n = w.nextNode()) {
    const p = n.parentElement; const s = n.nodeValue.trim(); if (!p || !s) continue;
    if (p.closest('script, style, noscript, template') || p.closest(CHROME)) continue;
    let inside = false; for (const el of found.keys()) if (el.contains(p)) { inside = true; break; }
    if (inside || !vis(p)) continue;
    chars += s.length;
  }
  const name = (el) => el.tagName.toLowerCase() + (el.getAttribute('data-testid') ? '[data-testid=' + el.getAttribute('data-testid') + ']' : el.getAttribute('aria-label') ? '[' + el.getAttribute('aria-label').slice(0, 30) + ']' : '');
  return { indicators: chars < limit ? [...found].slice(0, 5).map(([el, why]) => name(el) + ': ' + why) : [], textChars: chars };
}`;

export type Opened = { page: Page; capture: Capture };

// Loads the URL under the given conditions and records a capture. The page stays open so that checkers that need a live page can use it.
export async function capturePage(context: BrowserContext, screen: { id: string; url: string; state?: string }, conditions: Conditions, opts: CaptureOptions = {}): Promise<Opened> {
  const page = await context.newPage();
  const consoleLines: Capture['console'] = [], pageErrors: string[] = [], failed: Capture['failedRequests'] = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && consoleLines.length < 50) consoleLines.push({ type: m.type(), text: m.text().slice(0, 500) }); });
  page.on('pageerror', (e) => { if (pageErrors.length < 20) pageErrors.push(String(e.message || e).slice(0, 500)); });
  page.on('requestfailed', (r) => { if (failed.length < 50) failed.push({ url: r.url().slice(0, 300), reason: r.failure()?.errorText || '' }); });
  await setTextSize(page, conditions.text, opts.largestTextPx);
  const t0 = Date.now();
  const response = await page.goto(screen.url, { waitUntil: 'load', timeout: 30000 });
  // an error page is not the screen: the runner turns this into a coverage gap
  if (response && response.status() >= 400) { await page.close(); throw new Error(`the address answered HTTP ${response.status()}`); }
  if (opts.afterLoad) { try { await opts.afterLoad(page); } catch (e: any) { await page.close(); throw new Error(`the setup steps failed: ${String(e?.message || e).split('\n')[0].slice(0, 160)}`); } }
  let networkIdle = true;
  try { await page.waitForLoadState('networkidle', { timeout: opts.idleTimeoutMs ?? 3000 }); } catch { networkIdle = false; }
  await page.waitForTimeout(opts.settleMs ?? 400);
  // Wait for a loading indicator to go away; what is left after the wait is recorded, and the runner turns it into a coverage gap.
  const lookLoading = async (): Promise<string[]> => ((await page.evaluate(`(${LOADING})(${LOADING_TEXT_CHARS})`)) as any).indicators;
  let loading = await lookLoading(); const loadingUntil = Date.now() + (opts.loadingTimeoutMs ?? 8000);
  while (loading.length && Date.now() < loadingUntil) { await page.waitForTimeout(500); loading = await lookLoading(); }
  const loadMs = Date.now() - t0;
  const t1 = Date.now();
  const got: any = await page.evaluate(`((opts) => (${COLLECT})({ ...opts, inSentence: ${IN_SENTENCE} }))(${JSON.stringify({ maxElements: opts.maxElements ?? 1500, markSelectors: opts.markSelectors || [] })})`);
  let a11y = '';
  try { a11y = (await page.locator('body').ariaSnapshot({ timeout: 5000 })).slice(0, 200000); } catch { a11y = ''; }
  const capture: Capture = {
    schema: CAPTURE_SCHEMA, tool: { name: TOOL_NAME, version: TOOL_VERSION }, client: 'web',
    screen: { id: screen.id, url: screen.url, landedUrl: page.url(), state: screen.state || 'default' },
    conditions, got: got.got, takenAt: new Date().toISOString(), timing: { loadMs, captureMs: Date.now() - t1 },
    stability: { networkIdle, mutationsInLastSecond: got.mutationsInLastSecond, loading },
    console: consoleLines, pageErrors, failedRequests: failed, layoutShift: got.layoutShift,
    elements: got.elements, elementsTruncated: got.elementsTruncated, a11y,
  };
  return { page, capture };
}
