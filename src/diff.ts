// Diff: compare two captures of the same screen on what was measured, element by element.
// No checker takes part. The measures are: box, colour, contrast, text, accessible name, role and visibility.
// Each element that differs gets one verdict:
//   changed   a measured value differs and nothing got worse
//   moved     only its place differs, and its neighbours were displaced by the same amount
//   worsened  a measured value got worse (see `direction` below for what "worse" means for each measure)
//   appeared  it is in the head capture only
//   gone      it is in the base capture only
// When too few elements are the same in both captures the screen was replaced: no verdict is listed, and the caller reports a gap.
// Elements with no difference are left out.
import type { Box, Capture, CaptureElement, Client, Conditions, Finding } from './types.ts';
import { DIFF_SCHEMA, TOOL_NAME, TOOL_VERSION, DEFAULT_THRESHOLDS, REPLACED_MATCH_RATE, REPLACED_PAIRED_RATE, REPLACED_MIN_ELEMENTS } from './constants.ts';
import { condKey, muchWorse } from './compare.ts';

export type Measure = 'box' | 'colour' | 'contrast' | 'text' | 'name' | 'role' | 'visibility';
export type Change = { measure: Measure; what: string; base: string | number | null; head: string | number | null; direction: 'better' | 'worse' | 'neutral'; note?: string };
export type ElementVerdict = 'changed' | 'moved' | 'worsened' | 'appeared' | 'gone';
export type ElementDiff = {
  verdict: ElementVerdict;
  anchor: string;              // what the element is: its id or test id, else its role and name or text, else its tag
  selector: string;            // in the head capture (in the base capture for "gone")
  tag: string;
  box: Box;                    // in the head capture (in the base capture for "gone")
  baseBox?: Box;
  group?: string;              // the group of elements it was displaced with
  control?: boolean;           // "gone" only: an interactive element with a name or text went, and no element like it appeared elsewhere
  changes: Change[];
};
export type MovedGroup = { id: string; dx: number; dy: number; elements: number };
export type CaptureDiff = {
  client: Client; screen: string; state: string; conditions: Conditions;
  compared: number;            // elements found in both captures
  same: number;                // texts and names (of elements that have one) found in both captures, in any order, each counted once
  of: number;                  // elements with text or a name, in the capture that has fewer of them
  matchRate: number;           // same / of
  pairedRate: number;          // compared / elements of the capture that has more
  replaced?: boolean;          // both rates are under their limits: the screen was replaced, and `elements` is left empty
  counts: Record<ElementVerdict, number>;
  groups: MovedGroup[];
  elements: ElementDiff[];
};
export type DiffFile = {
  schema: string; tool: { name: string; version: string };
  base: { startedAt: string }; head: { startedAt: string };
  totals: Record<string, Record<ElementVerdict, number>>;   // per client
  notCompared: { screen: string; reason: string }[];
  captures: CaptureDiff[];
};
// What compare needs besides the public result: which head element is which base element.
export type Pairing = { at: { head: number; base: number }[]; verdictOfHead: (ElementVerdict | undefined)[]; diff: CaptureDiff; base: Capture; head: Capture; baseOf: Int32Array; headOf: Int32Array; groupOfHead: (string | undefined)[]; groupOfBase: (string | undefined)[]; worseContrast: Set<number>; crossedView: Set<number>; textLeftOut?: Set<number> };   // textLeftOut: head elements whose text was not compared (unstable.ts)

const GENERATED = /[:]|\d{3,}/;
// The part of a selector that names the element itself and can be expected to survive a rebuild: a hand-written id or a test id.
export function stableId(sel: string): string {
  const last = sel.split(' > ').pop() || '';
  if (last.startsWith('[data-testid=')) return last;
  return last.startsWith('#') && !GENERATED.test(last) ? last : '';
}
const keyOf = (e: CaptureElement) => `${e.tag}|${e.role || ''}|${e.name || ''}|${e.text || ''}|${stableId(e.sel)}`;
const hasContent = (e: CaptureElement) => !!(e.text || e.name || stableId(e.sel));
export function anchorOf(e: CaptureElement): string {
  const id = stableId(e.sel); if (id) return id;
  const label = (e.name || e.text || '').slice(0, 40);
  return label ? `${e.role ? `[${e.role}] ` : ''}"${label}"` : e.tag + (e.role ? `[${e.role}]` : '');
}

// A bare wrapper (no text, name or stable id) is keyed by the first element inside it that says something, so that a wrapper
// stays with its content when a sibling is added before it.
function keysOf(els: CaptureElement[]): string[] {
  return els.map((e, i) => {
    if (hasContent(e)) return keyOf(e);
    for (let k = i + 1; k < els.length && (els[k].depth ?? 0) > (e.depth ?? 0); k++) if (hasContent(els[k])) return `${e.tag}|${e.role || ''}>${keyOf(els[k])}`;
    return keyOf(e);
  });
}

// Which element of the head capture is which element of the base capture.
// Elements are taken in document order. The longest common run of elements with the same tag, role, name, text and stable id is paired first
// (an element that says something counts for more than a bare wrapper). Then, between two paired elements, what is left over on both sides
// is paired in order when the tags agree: that is an element whose text or name changed.
// An element that changed places in the document order is paired afterwards by the same key (step 2 below).
export function matchElements(base: CaptureElement[], head: CaptureElement[]): { baseOf: Int32Array; headOf: Int32Array; reordered: Set<number> } {
  const n = base.length, m = head.length; const kb = keysOf(base), kh = keysOf(head);
  const wb = base.map((e) => (hasContent(e) ? 4 : 1));
  const dp = new Int32Array((n + 1) * (m + 1)); const W = m + 1;
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    const skip = Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
    dp[i * W + j] = kb[i] === kh[j] ? Math.max(skip, dp[(i + 1) * W + j + 1] + wb[i]) : skip;
  }
  const baseOf = new Int32Array(m).fill(-1), headOf = new Int32Array(n).fill(-1);
  const pair = (i: number, j: number) => { baseOf[j] = i; headOf[i] = j; };
  // 1. The common run, in order.
  const gaps: [number, number, number, number][] = [];   // base[gi..ei) and head[gj..ej) left over between two paired elements
  let i = 0, j = 0, gi = 0, gj = 0;
  while (i < n && j < m) {
    if (kb[i] === kh[j] && dp[i * W + j] === dp[(i + 1) * W + j + 1] + wb[i]) { gaps.push([gi, i, gj, j]); pair(i, j); i++; j++; gi = i; gj = j; }
    // On a tie the side that is behind catches up, so that equal texts in neighbouring rows are not paired across rows.
    else if (dp[(i + 1) * W + j] > dp[i * W + j + 1] || (dp[(i + 1) * W + j] === dp[i * W + j + 1] && i <= j)) i++; else j++;
  }
  gaps.push([gi, n, gj, m]);
  // 2. An element that changed its place in the document order: left over on both sides with the same tag, role, name, text and stable id.
  // It is the same element, so it is paired and measured like any other (an independent review of the fixes to how expect lines are measured found that, read as gone and appeared, a broken button was never measured).
  // Only elements that say something are paired this way; several with one key are paired in order.
  // Controls first, before step 3; other elements after it. The same text in the next row of a table (a time that moved on by a minute) is
  // more often another cell than a cell that moved, so for plain text the place between the same neighbours wins; for a control the key wins.
  const reordered = new Set<number>();
  const byKey = (only: (e: CaptureElement) => boolean) => {
    const left = new Map<string, number[]>();
    for (let a = 0; a < n; a++) if (headOf[a] < 0 && hasContent(base[a]) && only(base[a])) (left.get(kb[a]) || left.set(kb[a], []).get(kb[a])!).push(a);
    for (let b = 0; b < m; b++) { if (baseOf[b] >= 0 || !hasContent(head[b]) || !only(head[b])) continue; const q = left.get(kh[b]); if (q && q.length) { pair(q.shift()!, b); reordered.add(b); } }
  };
  byKey((e) => !!e.interactive);
  // 3. Between two paired elements of the common run, what is still left over on both sides is paired in order when the tags agree.
  for (const [g0, ei, h0, ej] of gaps) {
    let a = g0, b = h0;
    while (a < ei && b < ej) {
      if (headOf[a] >= 0) { a++; continue; } if (baseOf[b] >= 0) { b++; continue; }
      if (base[a].tag === head[b].tag && (hasContent(base[a]) === hasContent(head[b]) || (!!base[a].interactive && !!head[b].interactive))) { pair(a, b); a++; b++; }
      else if (ei - a > ej - b) a++; else b++;
    }
  }
  byKey(() => true);
  return { baseOf, headOf, reordered };
}

const near = (a: number, b: number, tol = 0.5) => Math.abs(a - b) <= tol;
const boxStr = (b: Box) => b.join(',');
const px = (v?: string) => (v ? parseFloat(v) : NaN);
// Text of 24 px and more needs 3:1; smaller text needs 4.5:1 (WCAG 2.2, 1.4.3; bold text of 18.66 px also counts as large, and the capture does not record weight).
const contrastTarget = (e: CaptureElement) => (px(e.style.fontSize) >= 24 ? 3 : 4.5);
// How far the element's own text lines stick out of the box that clips them, in px.
function clippedPx(e: CaptureElement): number {
  if (!e.clip || !e.lines) return 0; let worst = 0; const [cx, cy, cw, ch] = e.clip;
  for (const [x, y, w, h] of e.lines) worst = Math.max(worst, cx - x, x + w - (cx + cw), cy - y, y + h - (cy + ch));
  return Math.round(worst * 10) / 10;
}
const NAMED_ROLES = new Set(['button', 'link', 'textbox', 'checkbox', 'radio', 'switch', 'combobox', 'tab', 'menuitem', 'image', 'img', 'searchbox', 'slider', 'spinbutton', 'listbox']);

// The differences between one element in the base capture and the same element in the head capture.
function changesOf(b: CaptureElement, h: CaptureElement, basePage: Capture['got'], headPage: Capture['got'], touchPx: number, clipPx: number): Change[] {
  const out: Change[] = []; const add = (measure: Measure, what: string, base: Change['base'], head: Change['head'], direction: Change['direction'] = 'neutral', note?: string) => out.push({ measure, what, base, head, direction, ...(note ? { note } : {}) });
  // box
  const moved = !near(b.box[0], h.box[0]) || !near(b.box[1], h.box[1]), sized = !near(b.box[2], h.box[2]) || !near(b.box[3], h.box[3]);
  if (moved || sized) {
    let dir: Change['direction'] = 'neutral', note = '';
    const outB = b.box[0] + b.box[2] > basePage.clientWidth + 1 && basePage.scrollWidth > basePage.clientWidth + 1, outH = h.box[0] + h.box[2] > headPage.clientWidth + 1 && headPage.scrollWidth > headPage.clientWidth + 1;
    if (outH && !outB) { dir = 'worse'; note = 'now reaches past the right edge of the page, which scrolls sideways'; }
    else if (outB && !outH) { dir = 'better'; note = 'no longer reaches past the right edge of the page'; }
    // Past the left or the top edge of the page nothing can be scrolled into view.
    const offB = b.box[0] < -1 || b.box[1] < -1, offH = h.box[0] < -1 || h.box[1] < -1;
    if (offH && !offB && h.box[2] > 0 && h.box[3] > 0) { dir = 'worse'; note = 'now starts before the left or the top edge of the page, where nothing can be scrolled into view'; }
    const sb = Math.min(b.box[2], b.box[3]), sh = Math.min(h.box[2], h.box[3]);
    // A control that shrank under the target size got worse, also when it stopped being a control at the same time.
    if (b.interactive && !h.interactive && sb >= touchPx && sh < touchPx) { dir = 'worse'; note = `the target is now under ${touchPx} px, and it is no longer a control`; }
    if (h.interactive && b.interactive) {
      // A link inside a sentence is not held to the target size (src/inline-target.ts).
      if (sb >= touchPx && sh < touchPx && !h.inSentence) { dir = 'worse'; note = `the target is now under ${touchPx} px`; }
      else if (sb < touchPx && sh >= touchPx && dir !== 'worse') { dir = 'better'; note = `the target is no longer under ${touchPx} px`; }
    }
    add('box', moved && sized ? 'place and size' : moved ? 'place' : 'size', boxStr(b.box), boxStr(h.box), dir, note);
  }
  // text
  if ((b.text || '') !== (h.text || '')) add('text', 'text', b.text || null, h.text || null);
  const lb = (b.lines || []).length, lh = (h.lines || []).length;
  if (lb !== lh && (b.text || '') === (h.text || '')) add('text', 'lines', lb, lh, 'neutral', lh > lb ? 'the text wraps onto more lines' : 'the text wraps onto fewer lines');
  const cb = clippedPx(b), ch = clippedPx(h);
  if (!near(cb, ch, 1) && (cb > clipPx || ch > clipPx)) add('visibility', 'text cut by its box', Math.max(0, cb), Math.max(0, ch), ch > cb ? 'worse' : 'better', `px of a text line outside the box that clips it`);
  // name and role
  const nb = b.name || '', nh = h.name || '';
  const needs = (e: CaptureElement) => !!e.interactive || NAMED_ROLES.has(e.role || '');
  const empty = (e: CaptureElement) => !(e.name || e.text);
  if (nb !== nh || (empty(h) !== empty(b) && (needs(h) || needs(b)))) {
    add('name', 'accessible name', b.name || b.text || null, h.name || h.text || null, needs(h) && empty(h) && !empty(b) ? 'worse' : needs(b) && empty(b) && !empty(h) ? 'better' : 'neutral');
  }
  if ((b.role || '') !== (h.role || '')) add('role', 'role', b.role || null, h.role || null);
  // colour and contrast
  if (b.style.color !== h.style.color) add('colour', 'text', b.style.color || null, h.style.color || null);
  if ((b.style.backgroundColor || '') !== (h.style.backgroundColor || '')) add('colour', 'background', b.style.backgroundColor || null, h.style.backgroundColor || null);
  else if ((b.bg || '') !== (h.bg || '')) add('colour', 'background behind the text', b.bg || null, h.bg || null);
  if (b.contrast !== undefined && h.contrast !== undefined && !near(b.contrast, h.contrast, 0.05)) {
    const t = contrastTarget(h);
    add('contrast', 'text against its background', b.contrast, h.contrast, h.contrast < b.contrast && h.contrast < t ? 'worse' : h.contrast > b.contrast && b.contrast < t ? 'better' : 'neutral', `target ${t}:1`);
  }
  // visibility
  const ob = Number(b.style.opacity ?? 1), oh = Number(h.style.opacity ?? 1);
  if (ob !== oh) add('visibility', 'opacity', ob, oh, oh < ob && oh < 0.4 ? 'worse' : 'neutral');
  const sb2 = b.seen || { cut: 0, out: 0, covered: 0 }, sh2 = h.seen || { cut: 0, out: 0, covered: 0 };
  if (sb2.cut !== sh2.cut) add('visibility', 'points cut off by a box that hides overflow', sb2.cut, sh2.cut, sh2.cut > sb2.cut ? 'worse' : 'better', 'of five sample points');
  if ((sb2.out || 0) !== (sh2.out || 0)) add('visibility', 'points scrolled out of view', sb2.out || 0, sh2.out || 0, 'neutral', 'of five sample points; reachable by scrolling');
  if (sb2.covered !== sh2.covered) add('visibility', 'points covered by another element', sb2.covered, sh2.covered, sh2.covered > sb2.covered ? 'worse' : 'better', sh2.by ? `of five sample points; on top: ${sh2.by.split(' > ').slice(-2).join(' > ')}` : 'of five sample points');
  return out;
}

const round = (v: number) => Math.round(v * 2) / 2;

// Compares two captures of the same screen under the same conditions.
export function diffCaptures(base: Capture, head: Capture, opts: { touchTargetPx?: number; clippedLinePx?: number } = {}): Pairing {
  const { baseOf, headOf, reordered } = matchElements(base.elements, head.elements);
  const touch = opts.touchTargetPx ?? DEFAULT_THRESHOLDS.touchTargetPx, clip = opts.clippedLinePx ?? DEFAULT_THRESHOLDS.clippedLinePx;
  const H = head.elements, B = base.elements;
  const changes: (Change[] | null)[] = H.map((h, j) => (baseOf[j] >= 0 ? changesOf(B[baseOf[j]], h, base.got, head.got, touch, clip) : null));
  // An element that changed its place in the document order says so, whatever else changed on it: the reading and tab order changed.
  for (const j of reordered) changes[j]!.push({ measure: 'box', what: 'place in the page order', base: baseOf[j], head: j, direction: 'neutral', note: 'element number in document order; it comes before or after other elements than it did' });
  // Moved with its neighbours: the same size, another place, and the paired element before or after it in the document was displaced by the same amount.
  const vec: (string | null)[] = H.map((h, j) => {
    if (baseOf[j] < 0) return null; const b = B[baseOf[j]];
    if (!near(b.box[2], h.box[2]) || !near(b.box[3], h.box[3])) return null;
    const dx = round(h.box[0] - b.box[0]), dy = round(h.box[1] - b.box[1]); return dx || dy ? `${dx},${dy}` : null;
  });
  const paired = H.map((_, j) => j).filter((j) => baseOf[j] >= 0);
  const groupIds = new Map<string, string>(); const groupOfHead: (string | undefined)[] = H.map(() => undefined);
  paired.forEach((j, k) => {
    const v = vec[j]; if (!v) return;
    const prev = k > 0 ? vec[paired[k - 1]] : null, next = k + 1 < paired.length ? vec[paired[k + 1]] : null;
    if (prev !== v && next !== v) return;
    if (!groupIds.has(v)) groupIds.set(v, `g${groupIds.size + 1}`);
    groupOfHead[j] = groupIds.get(v);
  });
  // An element that appeared or went, next to elements that moved together, belongs to their group (a list that moved shows one row more or less).
  const groupOfBase: (string | undefined)[] = B.map((_, i) => (headOf[i] >= 0 ? groupOfHead[headOf[i]] : undefined));
  let last: string | undefined; H.forEach((_, j) => { if (baseOf[j] >= 0) last = groupOfHead[j]; else groupOfHead[j] = last; });
  last = undefined; B.forEach((_, i) => { if (headOf[i] >= 0) last = groupOfBase[i]; else groupOfBase[i] = last; });
  // Inside a group that moved together, "covered" can change hands: the row under a fixed bar is now another row. That is not worse.
  // As many newly covered elements are excused as elements of the same group stopped being covered (or went while covered).
  // The budget is counted in sample points and kept per covering element: points freed under the fixed bar pay for points newly under that bar, and for nothing else.
  const budget: Record<string, number> = {}; const top = (e: CaptureElement) => e.seen?.by || '';
  H.forEach((h, j) => { const g = groupOfHead[j]; if (!g || baseOf[j] < 0) return; const b = B[baseOf[j]]; const freed = (b.seen?.covered || 0) - (h.seen?.covered || 0); if (freed > 0 && top(b)) budget[`${g}|${top(b)}`] = (budget[`${g}|${top(b)}`] || 0) + freed; });
  B.forEach((b, i) => { const g = groupOfBase[i]; if (g && headOf[i] < 0 && b.seen?.covered && top(b)) budget[`${g}|${top(b)}`] = (budget[`${g}|${top(b)}`] || 0) + b.seen.covered; });
  H.forEach((h, j) => {
    const g = groupOfHead[j]; if (!g || !changes[j] || !vec[j]) return; const k = `${g}|${top(h)}`;
    for (const c of changes[j]!) if (c.what.startsWith('points covered') && c.direction === 'worse') { const need = Number(c.head) - Number(c.base); if (top(h) && (budget[k] || 0) >= need) { budget[k] -= need; c.direction = 'neutral'; c.note = `${c.note}; as many points of the group that moved with it stopped being covered by the same element`; } }
  });
  // Did the part of the element inside the window change (it crossed the fold), or the number of its points scrolled out of a box?
  const inWindow = (e: CaptureElement, g: Capture['got']) => Math.max(0, Math.min(e.box[1] + e.box[3], g.innerHeight) - Math.max(e.box[1], 0));
  const crossedView = new Set<number>();
  H.forEach((h, j) => { if (baseOf[j] < 0) return; const b = B[baseOf[j]]; if (!near(inWindow(b, base.got), inWindow(h, head.got), 1) || (b.seen?.out || 0) !== (h.seen?.out || 0)) crossedView.add(j); });
  const elements: ElementDiff[] = []; const worseContrast = new Set<number>(); const verdictOfHead: (ElementVerdict | undefined)[] = H.map(() => undefined); const at: Pairing['at'] = [];
  const counts: Record<ElementVerdict, number> = { changed: 0, moved: 0, worsened: 0, appeared: 0, gone: 0 };
  H.forEach((h, j) => {
    if (baseOf[j] < 0) { at.push({ head: j, base: -1 }); elements.push({ verdict: 'appeared', anchor: anchorOf(h), selector: h.sel, tag: h.tag, box: h.box, ...(groupOfHead[j] ? { group: groupOfHead[j] } : {}), changes: [] }); counts.appeared++; return; }
    const cs = changes[j]!; if (!cs.length) return;
    if (cs.some((c) => c.measure === 'contrast' && c.direction === 'worse')) worseContrast.add(j);
    const onlyPlace = cs.every((c) => (c.measure === 'box' && c.what === 'place') || (c.measure === 'visibility' && c.direction === 'neutral'));
    const verdict: ElementVerdict = cs.some((c) => c.direction === 'worse') ? 'worsened' : onlyPlace && groupOfHead[j] && vec[j] ? 'moved' : 'changed';
    verdictOfHead[j] = verdict; at.push({ head: j, base: baseOf[j] });
    elements.push({ verdict, anchor: anchorOf(h), selector: h.sel, tag: h.tag, box: h.box, baseBox: B[baseOf[j]].box, ...(groupOfHead[j] && vec[j] ? { group: groupOfHead[j] } : {}), changes: cs }); counts[verdict]++;
  });
  // A control that went: an interactive element with a name or text, when no element like it appeared (that would be one that changed places).
  const appearedKeys = new Set(H.filter((_, j) => baseOf[j] < 0).map(keyOf));
  B.forEach((b, i) => { if (headOf[i] < 0) { const control = !!b.interactive && !!(b.name || b.text) && !appearedKeys.has(keyOf(b)); at.push({ head: -1, base: i }); elements.push({ verdict: 'gone', anchor: anchorOf(b), selector: b.sel, tag: b.tag, box: b.box, ...(groupOfBase[i] ? { group: groupOfBase[i] } : {}), ...(control ? { control } : {}), changes: [] }); counts.gone++; } });
  const groups: MovedGroup[] = [...groupIds].map(([v, id]) => ({ id, dx: Number(v.split(',')[0]), dy: Number(v.split(',')[1]), elements: elements.filter((e) => e.group === id && e.verdict === 'moved').length }));
  const says = (e: CaptureElement) => !!(e.text || e.name);
  const word = (e: CaptureElement) => `${e.text || ''}|${e.name || ''}`; const pool = new Map<string, number>();
  for (const b of B) if (says(b)) pool.set(word(b), (pool.get(word(b)) || 0) + 1);
  let same = 0; for (const h of H) if (says(h) && (pool.get(word(h)) || 0) > 0) { pool.set(word(h), pool.get(word(h))! - 1); same++; }
  const of = Math.min(B.filter(says).length, H.filter(says).length); const matchRate = of ? Math.round((same / of) * 1000) / 1000 : 1;
  const pairedRate = Math.max(B.length, H.length) ? Math.round((paired.length / Math.max(B.length, H.length)) * 1000) / 1000 : 1;
  const replaced = of >= REPLACED_MIN_ELEMENTS && matchRate < REPLACED_MATCH_RATE && pairedRate < REPLACED_PAIRED_RATE;
  const diff: CaptureDiff = { client: head.client || 'web', screen: head.screen.id, state: head.screen.state, conditions: head.conditions, compared: paired.length, same, of, matchRate, pairedRate, ...(replaced ? { replaced } : {}), counts, groups: replaced ? [] : groups, elements: replaced ? [] : elements };
  return { at, verdictOfHead, diff, base, head, baseOf, headOf, groupOfHead, groupOfBase, worseContrast, crossedView };
}

// For each element, the index of its nearest captured ancestor (-1: none). Elements are in document order and carry their depth.
// Captures made before depth was recorded fall back to the selector path.
// Existing fault revealed: the element at head index `j` was hidden or covered before the change (some of its sample points were cut off or
// covered) and is fully visible after it, and nothing else that is measured on it changed: the same box, text, name, role, colours, contrast
// and opacity. A finding that is new on such an element was there before the change and could not be seen. The comparison lists every change
// on a paired element, so "nothing else changed" is read from that list.
export function revealed(p: Pairing, j: number): boolean {
  const i = j >= 0 ? p.baseOf[j] : -1; if (i < 0) return false;
  if (p.textLeftOut?.has(j)) return false;   // its text was not compared, so "nothing else changed" cannot be said of it (found by a review of the cut-back unstable-content rule)
  const b = p.base.elements[i].seen, h = p.head.elements[j].seen;
  // "Hidden or covered before": more than half of the five sample points.
  if (!b || (b.covered || 0) + (b.cut || 0) < 3 || (h && ((h.covered || 0) > 0 || (h.cut || 0) > 0))) return false;
  const k = p.at.findIndex((a) => a.head === j); if (k < 0) return false;
  return p.diff.elements[k].changes.every((c) => c.measure === 'visibility' && (c.what.startsWith('points covered') || c.what.startsWith('points cut')));
}
export function parentsOf(els: CaptureElement[]): Int32Array {
  const out = new Int32Array(els.length).fill(-1); const stack: number[] = [];
  if (els.some((e) => e.depth === undefined)) { const at = new Map(els.map((e, k) => [e.sel, k])); els.forEach((e, k) => { const parts = e.sel.split(' > '); for (let n = parts.length - 1; n > 0; n--) { const p = at.get(parts.slice(0, n).join(' > ')); if (p !== undefined) { out[k] = p; break; } } }); return out; }
  els.forEach((e, k) => { while (stack.length && els[stack[stack.length - 1]].depth! >= e.depth!) stack.pop(); if (stack.length) out[k] = stack[stack.length - 1]; stack.push(k); });
  return out;
}
export const isInside = (parents: Int32Array, inner: number, outer: number) => { for (let k = parents[inner]; k >= 0; k = parents[k]) if (k === outer) return true; return false; };

// Clients are never compared with each other: the client is part of the key.
export const captureKey = (screen: string, state: string, c: Conditions, client: Client = 'web') => `${client}|${screen}|${state}|${condKey(c)}`;

// Which element of a capture a finding is about: the element whose box is the finding's box, else none. "Is": the four numbers of the two
// boxes differ by less than 2 px in all. A box that differs by 2 px or more is no element's box; the finding is then on a part (see holderIndex).
export function elementIndex(f: Finding, els: CaptureElement[]): number {
  const fb = f.element?.box; if (!fb) return -1; let best = 2.01, at = -1;
  // Several elements can share a box (a wrapper and the text inside it). The finding is about the one that says something; failing that, the deepest.
  for (let k = 0; k < els.length; k++) { const b = els[k].box; const d = Math.abs(b[0] - fb[0]) + Math.abs(b[1] - fb[1]) + Math.abs(b[2] - fb[2]) + Math.abs(b[3] - fb[3]); if (d < best - 0.01 || (d < 2.01 && d <= best + 0.01 && at >= 0 && (!!els[k].text || !els[at].text))) { best = Math.min(best, d); at = k; } }
  return at;
}
// A finding whose box is not an element's box (a checker that reports the overlapping part of an element, not the element): the smallest
// element of the same run that has the finding's anchor and holds the finding's box. The anchor is read within one run only, never across
// the two, so an element whose name changed between the commits is still the same element (it is paired by the captures, not by its name).
// A finding's anchor is written in the page and an element's by the capture; they differ in whether a role is put in front (the page reads
// the role attribute, the capture the computed role) and in spaces. What is compared is the label itself.
const labelOf = (anchor: string) => anchor.replace(/^\[[^\]]+\] (?=")/, '').replace(/\s+/g, ' ').trim();
export function holderIndex(f: Finding, els: CaptureElement[]): number {
  const fb = f.element?.box; if (!fb || !f.element?.anchor) return -1; const an = labelOf(f.element.anchor); let at = -1, area = Infinity;
  for (let k = 0; k < els.length; k++) { const b = els[k].box; if (b[0] > fb[0] + 1 || b[1] > fb[1] + 1 || b[0] + b[2] < fb[0] + fb[2] - 1 || b[1] + b[3] < fb[1] + fb[3] - 1) continue;
    const a = b[2] * b[3]; if (a < area && labelOf(anchorOf(els[k])) === an) { area = a; at = k; } }
  return at;
}
// Two findings placed that way are the same finding only when the part they report has the same size (at most 2 px in all) and lies at the same
// place in its holder: its distance from the holder's left edge and from its top edge each differ by 2 px at most (found by a review of the share count and finding matching).
const sameSize = (a: Finding, b: Finding) => { const x = a.element?.box, y = b.element?.box; return !!x && !!y && Math.abs(x[2] - y[2]) + Math.abs(x[3] - y[3]) <= 2; };
const samePlace = (a: [number, number] | undefined, b: [number, number] | undefined) => !!a && !!b && Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[1] - b[1]) <= 2;
const RANK = { info: 0, warning: 1, error: 2 };
const ruleKey = (f: Finding) => `${f.rule.checker}|${f.rule.id}`;

// Sets `status` on the head findings of one capture, using which element is which.
//   present (matched: element)  the base has the same rule on the same element, and it was not much better there
//   present (matched: group)    the element moved together with others, and the same rule left another element of that group (the fault changed hands)
//   present (matched: moved)    the element only moved with its neighbours and no measured value of it got worse
//   new                         everything else that could be placed on an element
//   not-compared                every finding of a capture whose screen was replaced (see REPLACED_MATCH_RATE)
// A finding on a part of an element (placed by `holderIndex`) matches only a finding on the same part of the same element. It gets none of
// the excuses: not "group" (it neither takes nor pays for one) and not "moved". It is never compared by anchor either, on either side
// (a review of part-finding matching showed that this passed new errors): without a partner on its element a head part-finding is new, and a base part-finding explains nothing.
// Returns the head and base findings that could not be placed on any element; the caller compares those by anchor.
export function markByElements(p: Pairing, head: Finding[], base: Finding[]): { restHead: Finding[]; restBase: Finding[] } {
  const restHead: Finding[] = [], restBase: Finding[] = [];
  if (p.diff.replaced) { for (const h of head) { h.status = 'not-compared'; delete h.matched; } return { restHead, restBase }; }
  const onBase: Record<string, Finding[]> = {}; const baseEl = new Map<Finding, number>();
  // `held`: a part-finding, with where its part starts inside its holder (from the holder's left and top edge).
  const held = new Map<Finding, [number, number]>();
  const place = (f: Finding, els: CaptureElement[]) => { let k = elementIndex(f, els); if (k < 0) { k = holderIndex(f, els); if (k >= 0) held.set(f, [f.element!.box![0] - els[k].box[0], f.element!.box![1] - els[k].box[1]]); } return k; };
  for (const b of base) { const i = place(b, p.base.elements); if (i < 0) { restBase.push(b); continue; } baseEl.set(b, i); (onBase[`${i}|${ruleKey(b)}`] ||= []).push(b); }
  const used = new Set<Finding>(); const pending: { h: Finding; j: number }[] = [];
  for (const h of head) {
    const j = place(h, p.head.elements); if (j < 0) { restHead.push(h); continue; }
    const i = p.baseOf[j]; const cands = i >= 0 ? onBase[`${i}|${ruleKey(h)}`] || [] : [];
    // A contrast finding on an element whose measured contrast got worse is new even when the base had the same finding (some checkers give no measured value).
    const worse = h.rule.kind === 'contrast' && p.worseContrast.has(j);
    const b = worse ? undefined : cands.find((x) => !used.has(x) && RANK[x.severity] >= RANK[h.severity] && RANK[x.checkerSeverity] >= RANK[h.checkerSeverity] && !muchWorse(h, x) && (held.has(h) === held.has(x)) && (!held.has(h) || (sameSize(h, x) && samePlace(held.get(h), held.get(x)))));
    if (b) { used.add(b); h.status = 'present'; h.matched = 'element'; } else pending.push({ h, j });
  }
  const freed: Record<string, number> = {};
  for (const b of base) { if (used.has(b) || !baseEl.has(b)) continue;
    // A part-finding of the base that explained nothing on its element explains nothing else: it pays for no group excuse, and it is not handed to the anchor comparison.
    if (held.has(b)) continue;
    const g = p.groupOfBase[baseEl.get(b)!]; if (g && RANK[b.checkerSeverity] >= 0) freed[`${g}|${ruleKey(b)}|${b.checkerSeverity}`] = (freed[`${g}|${ruleKey(b)}|${b.checkerSeverity}`] || 0) + 1; }
  for (const { h, j } of pending) {
    const g = p.groupOfHead[j]; const k = `${g}|${ruleKey(h)}|${h.checkerSeverity}`; const part = held.has(h);
    if (g && !part && (freed[k] || 0) > 0 && !(h.rule.kind === 'contrast' && p.worseContrast.has(j))) { freed[k]--; h.status = 'present'; h.matched = 'group'; }
    // The element only moved, with its neighbours (same size, text, colours, name, no more of it cut or covered), and more or less of it is now
    // inside the window or its scrolling box. A checker that looks only at what is in view then says of it what it said of the element that was there before.
    // A moved element that stayed fully in view gets no excuse: what a checker newly says about it is new.
    // Not for a part-finding: the row only moved, but nothing says the part was there before (the blocker of a review of the share count and finding matching).
    else if (!part && p.verdictOfHead[j] === 'moved' && p.crossedView.has(j)) { h.status = 'present'; h.matched = 'moved'; }
    else { h.status = 'new'; delete h.matched; }
  }
  return { restHead, restBase };
}

export function diffFile(pairings: Pairing[], base: { startedAt: string }, head: { startedAt: string }, notCompared: DiffFile['notCompared']): DiffFile {
  const totals: DiffFile['totals'] = {};
  for (const p of pairings) { if (p.diff.replaced) continue; const t = (totals[p.diff.client] ||= { changed: 0, moved: 0, worsened: 0, appeared: 0, gone: 0 }); for (const k of Object.keys(t) as ElementVerdict[]) t[k] += p.diff.counts[k]; }
  return { schema: DIFF_SCHEMA, tool: { name: TOOL_NAME, version: TOOL_VERSION }, base, head, totals, notCompared, captures: pairings.map((p) => p.diff) };
}
