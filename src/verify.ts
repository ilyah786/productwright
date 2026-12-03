// Verify: sort every difference between a base run and a head run against what the author said the change should do.
//   as asked      the difference is one an expectation names
//   consequence   it follows from an asked difference, and only two kinds do: an element that only moved (same size, text, colours and
//                 visibility) inside, around, next to or after an element whose layout was asked to change; and an element that appeared
//                 or went inside an element asked to appear, go or change its text
//   side effect   everything else: a change in size, colour, text, name, role or visibility on an element no expectation names.
//                 It is a side-effect error when the element got worse, or when it is a control that went.
//   Every new error finding of a checker also counts against the run. It is counted on its own (`newErrors`), not sorted.
//   A new error on an element the change was meant to affect (one sorted as asked or consequence, or one inside a named element) fails like any other, and says so.
//   The expect file can accept such an error with an explicit `accept` line; an accepted error is listed (`acceptedErrors`), never dropped.
//   not applied   an expectation that no difference answers
//   A capture whose screen was replaced (see diff.ts) is not sorted at all: it is a gap.
// No model takes part. The rules below are geometry and inheritance only, and they are deliberately narrow:
// an element that got worse is never a consequence.
import type { CaptureElement, Client, FindingsFile } from './types.ts';
import type { Change, ElementDiff, Measure, Pairing } from './diff.ts';
import { TOOL_NAME, TOOL_VERSION, VERIFY_SCHEMA } from './constants.ts';
import { condKey, replacedReason } from './compare.ts';
import { stableId, parentsOf, isInside, elementIndex, captureKey } from './diff.ts';

// How an expectation or a workspace names an element on one client. Every field given must agree.
export type Matcher = { testId?: string; id?: string; role?: string; name?: string; nameContains?: string; text?: string; textContains?: string; tag?: string; selectorContains?: string };
export type Workspace = {
  schema: string;
  repositories: { name: string; path: string; client: Client; screens?: string; baseUrl?: string }[];   // each repository is one client of the product
  elements?: Record<string, Partial<Record<Client, Matcher>>>;                                           // a product element, and how to find it on each client
};
export type ChangeKind = 'box' | 'place' | 'size' | 'colour' | 'contrast' | 'text' | 'name' | 'role' | 'visibility' | 'appears' | 'goes';
// A pattern names many elements at once: every element inside a region, and/or every element whose asked measure goes from one value to another.
//   { "change": "colour", "pattern": { "from": "rgb(152, 161, 174)", "to": "rgb(77, 87, 104)" } }     one colour token, wherever it is read
//   { "change": "size", "pattern": { "within": { "testId": "toolbar" } } }                             everything in the toolbar may change size
export type Pattern = { within?: string | Matcher; from?: string | number; to?: string | number };
export type Expectation = {
  id?: string;
  element?: string | Matcher;      // a product element named in the workspace, or a matcher (web). Either this or `pattern`.
  pattern?: Pattern;
  change: ChangeKind;
  direction?: 'better' | 'worse';  // for a measure that has one (contrast, visibility, box)
  text?: string;                   // change "text": the text it should have afterwards
  atLeast?: number;                // change "contrast": the ratio it should reach
  clients?: Client[];              // default: every client in the workspace (web without one)
  screens?: string[];              // when given, the change must show on each of these screens; when left out, on at least one screen
  widths?: number[];               // when given, at each of these widths; when left out, at one width or more
  themes?: ('light' | 'dark')[];
};
// One new checker error the author accepts. It applies only to an error on an element the change was meant to affect.
// A line names its screens, and takes at most `count` errors (default 1) on each capture: a broad matcher cannot sweep up every error on a page.
export type Accept = { rule: string; element: string | Matcher; reason: string; screens: string[]; widths?: number[]; count?: number };   // rule: "<checker>/<rule id>"
export type ExpectFile = { schema: string; summary: string; changes: Expectation[]; accept?: Accept[] };

export type Sort = 'as-asked' | 'consequence' | 'side-effect';
// Side effects that share a property and the same before and after values (for a box: the same change in place and size), as one line.
export type SideEffectGroup = { client: Client; what: string; count: number; size: number; error: boolean; screens: string[]; examples: { screen: string; at: string; anchor: string }[] };
export type SortedDifference = { client: Client; screen: string; at: string; anchor: string; selector: string; verdict: ElementDiff['verdict']; sort: Sort; error: boolean; why: string; expectation?: string; changes: string[] };
export type ExpectationResult = { id: string; client: Client; result: 'as-asked' | 'not-applied' | 'not-checked'; why: string; shownAt: string[]; missingAt: string[] };
export type ClientVerdict = { pass: boolean; checked: boolean; asAsked: number; consequences: number; sideEffects: number; sideEffectErrors: number; notApplied: number; newErrors: number; acceptedErrors: number };
export type VerifyFile = {
  schema: string; tool: { name: string; version: string }; summary: string;
  pass: boolean; strict: boolean; gaps: { screen: string; reason: string }[];
  byClient: Record<string, ClientVerdict>;
  expectations: ExpectationResult[];
  differences: SortedDifference[];   // moved elements that are consequences are counted, not listed
  sideEffectGroups: SideEffectGroup[];   // every side effect, grouped; ordered by errors first, then by the size of the change
  replacedErrors: NewError[];            // errors on replaced screens from rules that may fail a run alone: not compared, and they fail the run
  newErrors: NewError[];
  acceptedErrors: (NewError & { reason: string })[];   // new errors the expect file accepts: reported, and they do not fail the run
};
// `affects`: the expectation whose element (or consequence) the error is on. `why` says what that means for the run.
export type NewError = { client: Client; screen: string; at: string; rule: string; anchor: string; message: string; affects?: string; why?: string };

export function matches(e: CaptureElement, m: Matcher): boolean {
  if (Object.values(m).some((v) => v === '')) return false;   // an empty string would match every element
  if (m.testId !== undefined && !e.sel.endsWith(`[data-testid="${m.testId}"]`)) return false;
  if (m.id !== undefined && stableId(e.sel) !== `#${m.id}` && !e.sel.endsWith(`#${m.id}`)) return false;
  if (m.role !== undefined && e.role !== m.role) return false;
  if (m.tag !== undefined && e.tag !== m.tag) return false;
  const name = e.name || e.text || '';
  if (m.name !== undefined && name !== m.name) return false;
  if (m.nameContains !== undefined && !name.includes(m.nameContains)) return false;
  if (m.text !== undefined && (e.text || '') !== m.text) return false;
  if (m.textContains !== undefined && !(e.text || '').includes(m.textContains)) return false;
  if (m.selectorContains !== undefined && !e.sel.includes(m.selectorContains)) return false;
  return Object.keys(m).length > 0;
}

// Measures that change together on one element: asking for one explains the others.
const TIED: Record<string, Measure[]> = {
  box: ['box', 'text'], place: ['box'], size: ['box', 'text'], text: ['text', 'box', 'name'], colour: ['colour', 'contrast'], contrast: ['contrast', 'colour'],
  name: ['name'], role: ['role', 'name'], visibility: ['visibility', 'box'], appears: [], goes: [],
};
const VALUED: ChangeKind[] = ['colour', 'contrast', 'text', 'name', 'role'];   // kinds whose change has one value before and one after
const LAYOUT: ChangeKind[] = ['box', 'place', 'size', 'text', 'visibility', 'appears', 'goes'];
const answers = (x: Expectation, c: Change): boolean => {
  if (x.direction && c.direction !== x.direction) return false;
  switch (x.change) {
    case 'box': return c.measure === 'box';
    case 'place': return c.measure === 'box' && c.what.includes('place');
    case 'size': return c.measure === 'box' && c.what.includes('size');
    case 'text': return c.measure === 'text' && c.what === 'text' && (x.text === undefined || c.head === x.text);
    case 'contrast': return c.measure === 'contrast' && (x.atLeast === undefined || Number(c.head) >= x.atLeast);
    case 'colour': case 'name': case 'role': case 'visibility': return c.measure === x.change;
    default: return false;
  }
};
const describe = (c: Change) => `${c.measure} (${c.what}): ${c.base} -> ${c.head}${c.direction === 'neutral' ? '' : `, ${c.direction}`}`;

export function verify(expect: ExpectFile, head: FindingsFile, pairings: Map<string, Pairing>, workspace: Workspace | null, opts: { strict?: boolean } = {}): VerifyFile {
  const clients: Client[] = workspace ? [...new Set(workspace.repositories.map((r) => r.client))] : ['web'];
  const captured = new Set<Client>([...pairings.values()].map((p) => p.diff.client));
  const gaps: VerifyFile['gaps'] = [...head.coverage.gaps];
  const differences: SortedDifference[] = []; const results: ExpectationResult[] = [];
  const by: Record<string, ClientVerdict> = {};
  for (const c of new Set([...clients, ...captured])) by[c] = { pass: true, checked: captured.has(c), asAsked: 0, consequences: 0, sideEffects: 0, sideEffectErrors: 0, notApplied: 0, newErrors: 0, acceptedErrors: 0 };
  // null: a pattern with no region, which looks at every element.
  const matcherFor = (x: Expectation, client: Client): Matcher | string | null => {
    const el = x.element ?? x.pattern?.within; const values = x.pattern && (x.pattern.from !== undefined || x.pattern.to !== undefined);
    if (x.element !== undefined && x.pattern) return 'the expectation gives both an element and a pattern; give one';
    if (values && !VALUED.includes(x.change)) return `from and to are read for ${VALUED.join(', ')} only, not for ${x.change}`;
    if (el === undefined) return x.pattern && (x.pattern.from !== undefined || x.pattern.to !== undefined) ? null : 'the expectation names no element and no pattern';
    if (typeof el !== 'string') return client === 'web' ? el : `expectation gives a web matcher only; name a workspace element to cover ${client}`;
    const m = workspace?.elements?.[el]?.[client];
    return m || `the workspace does not say how to find "${el}" on ${client}`;
  };
  // Contrast is compared as a number, to 0.05; every other value as written.
  const sameValue = (c: Change, got: unknown, want: unknown) => (c.measure === 'contrast' ? Math.abs(Number(got) - Number(want)) < 0.05 : String(got) === String(want));
  const fromTo = (x: Expectation, c: Change) => !x.pattern || ((x.pattern.from === undefined || sameValue(c, c.base, x.pattern.from)) && (x.pattern.to === undefined || sameValue(c, c.head, x.pattern.to)));
  // per capture: which differing elements an expectation asked for
  const asked = new Map<Pairing, Map<number, { x: Expectation; id: string }[]>>();   // key: index in diff.elements
  const onReplaced = new Set<string>(); const shown: Record<string, Set<string>> = {}, looked: Record<string, Set<string>> = {}, found: Record<string, Set<string>> = {};
  expect.changes.forEach((x, n) => {
    const id = x.id || `change ${n + 1}`;
    for (const client of x.clients || clients) {
      const k = `${id}|${client}`; shown[k] = new Set(); looked[k] = new Set(); found[k] = new Set();
      const m = matcherFor(x, client);
      if (!captured.has(client)) { results.push({ id, client, result: 'not-checked', why: `no capture of the ${client} client in these runs`, shownAt: [], missingAt: [] }); continue; }
      if (typeof m === 'string') { results.push({ id, client, result: 'not-checked', why: m, shownAt: [], missingAt: [] }); continue; }
      for (const p of pairings.values()) {
        const d = p.diff; if (d.client !== client) continue;
        if (x.screens && !x.screens.includes(d.screen)) continue;
        if (d.replaced) { onReplaced.add(k); continue; }
        if (x.widths && !x.widths.includes(d.conditions.width)) continue;
        if (x.themes && !x.themes.includes(d.conditions.theme)) continue;
        const where = `${d.screen} ${condKey(d.conditions)}`; looked[k].add(where);
        // An element expectation names the matching elements. A pattern names them and everything inside them, or every element when it has no region.
        // For appears and goes a pattern names the region element itself, like an element expectation: what is inside it follows by the consequence rule.
        const reach = (els: CaptureElement[]) => { if (m === null) return els.map((_, j) => j); const hit = els.map((e) => matches(e, m)); if (!x.pattern || x.change === 'appears' || x.change === 'goes') return hit.map((h, j) => (h ? j : -1)).filter((j) => j >= 0);
          const up = parentsOf(els); return els.map((_, j) => { for (let k = j; k >= 0; k = up[k]) if (hit[k]) return j; return -1; }).filter((j) => j >= 0); };
        const inHeadList = reach(p.head.elements), inBaseList = reach(p.base.elements); const inHead = new Set(inHeadList), inBase = new Set(inBaseList);
        if (inHead.size || inBase.size) found[k].add(where);
        d.elements.forEach((e, idx) => {
          const at = p.at[idx];
          const hit = x.change === 'appears' ? e.verdict === 'appeared' && inHead.has(at.head)
            : x.change === 'goes' ? e.verdict === 'gone' && inBase.has(at.base)
            : at.head >= 0 && inHead.has(at.head) && e.changes.some((c) => answers(x, c) && fromTo(x, c));
          if (!hit) return;
          shown[k].add(where);
          const mine = asked.get(p) || new Map(); asked.set(p, mine); (mine.get(idx) || mine.set(idx, []).get(idx)!).push({ x, id });
        });
      }
      // Each dimension the expectation names is strict: the change must show on every screen, width or theme it lists.
      // A dimension it leaves out needs one: one screen, one width, one theme.
      const cells = [...looked[k]].map((w) => { const cut = w.lastIndexOf(' '); const m = /^(\d+)x\d+-\w+-(\w+)$/.exec(w.slice(cut + 1)); return { w, screen: w.slice(0, cut), width: m ? Number(m[1]) : 0, theme: m ? m[2] : '', shown: shown[k].has(w) }; });
      const screens = x.screens || [...new Set(cells.map((c) => c.screen))];
      const okScreen = (sc: string) => {
        const mine = cells.filter((c) => c.screen === sc); const widths: (number | null)[] = x.widths || [null], themes: (string | null)[] = x.themes || [null];
        return mine.length > 0 && widths.every((wd) => themes.every((th) => mine.some((c) => c.shown && (wd === null || c.width === wd) && (th === null || c.theme === th))));
      };
      const bad = screens.filter((sc) => !okScreen(sc));
      const ok = screens.length > 0 && (x.screens ? bad.length === 0 : bad.length < screens.length);
      const missing = ok ? [] : cells.filter((c) => bad.includes(c.screen) && !c.shown).map((c) => c.w);
      const why = ok ? `the ${x.change} change shows on ${shown[k].size} of ${looked[k].size} capture(s) looked at`
        : !looked[k].size ? (onReplaced.has(k) ? 'the screen it names was replaced and was not compared' : 'no capture matches the screens, widths or themes it names')
        : !found[k].size ? 'the element was not found on any capture looked at'
        : shown[k].size ? `the change does not show everywhere it was asked for: missing on ${bad.slice(0, 4).join(', ')}${bad.length > 4 ? ', ...' : ''}${x.widths || x.themes ? ' at one of the widths or themes named' : ''}`
        : `the element was found, and its ${x.change} did not change${x.direction ? ` for the ${x.direction}` : ''}`;
      results.push({ id, client, result: ok ? 'as-asked' : 'not-applied', why, shownAt: [...shown[k]].sort(), missingAt: missing.sort() });
    }
  });

  // per capture: the head elements the change was meant to affect (sorted as asked or as a consequence), and by which expectation
  const replacedClients = new Set<string>(); const sides: { p: Pairing; e: ElementDiff; error: boolean }[] = [];
  const affected = new Map<Pairing, Map<number, string>>(); const askedHead = new Map<Pairing, Map<number, string>>();
  for (const p of pairings.values()) {
    if (p.diff.replaced) { replacedClients.add(p.diff.client); const reason = replacedReason(p); if (!gaps.some((g) => g.screen === p.diff.screen && g.reason === reason)) gaps.push({ screen: p.diff.screen, reason }); continue; }
    const meant = new Map<number, string>(); affected.set(p, meant);
    const d = p.diff; const mine = asked.get(p) || new Map<number, { x: Expectation; id: string }[]>(); const v = by[d.client]; const at = condKey(d.conditions);
    // the asked elements of this capture, for the consequence rules
    const askedEls = [...mine.entries()].map(([idx, xs]) => ({ idx, order: p.at[idx].head, base: p.at[idx].base, kinds: xs.map((q) => q.x.change), ids: xs.map((q) => q.id) }));
    const hp = parentsOf(p.head.elements), bp = parentsOf(p.base.elements);
    askedHead.set(p, new Map(askedEls.filter((a) => a.order >= 0).map((a) => [a.order, a.ids[0]])));
    // Is the element at `w` inside the asked element `q`? Judged in the head capture when both are there, else in the base capture.
    type At = { head: number; base: number };
    const inside = (w: At, q: At) => (w.head >= 0 && q.head >= 0 ? isInside(hp, w.head, q.head) : w.base >= 0 && q.base >= 0 ? isInside(bp, w.base, q.base) : false);
    const nextTo = (w: At, q: At) => { const g = q.head >= 0 && hp[q.head] >= 0 ? hp[hp[q.head]] : -1; return g >= 0 && w.head >= 0 && isInside(hp, w.head, g); };   // under the parent of the asked element's parent
    const where = (q: { order: number; base: number }): At => ({ head: q.order, base: q.base });
    const layoutAsked = askedEls.filter((a) => a.kinds.some((kk) => LAYOUT.includes(kk)));
    d.elements.forEach((e, idx) => {
      const worse = e.verdict === 'worsened'; const xs = mine.get(idx);
      const push = (sort: Sort, why: string, error: boolean, expectation?: string) => {
        if (expectation && p.at[idx].head >= 0) meant.set(p.at[idx].head, expectation);
        if (sort === 'as-asked') v.asAsked++; else if (sort === 'consequence') v.consequences++; else { v.sideEffects++; if (error) v.sideEffectErrors++; sides.push({ p, e, error }); }
        if (sort === 'consequence' && e.verdict === 'moved') return;   // counted, not listed: a moved list is hundreds of rows
        differences.push({ client: d.client, screen: d.screen, at, anchor: e.anchor, selector: e.selector, verdict: e.verdict, sort, error, why, ...(expectation ? { expectation } : {}), changes: e.changes.map(describe) });
      };
      if (xs) {
        // An asked element: the asked measure and the measures tied to it are as asked. Anything else on it that got worse is a side-effect error.
        const tied = new Set<Measure>(xs.flatMap((q) => TIED[q.x.change]));
        // A change for the worse is answered only by an expectation that says "worse". An expectation with no direction, or a pattern over a
        // whole region, does not make a worsened element "as asked" (review 6: one page-wide pattern passed a full regression).
        const saysWorse = xs.some((q) => q.x.direction === 'worse');
        const stray = e.changes.filter((c) => c.direction === 'worse' && !xs.some((q) => q.x.direction === 'worse' && answers(q.x, c)));
        if (worse && !saysWorse && !stray.length) return push('side-effect', `asked for (${xs.map((q) => q.id).join(', ')}), and the element got worse; no expectation says "worse"`, true, xs[0].id);
        if (stray.length) return push('side-effect', `asked for (${xs.map((q) => q.id).join(', ')}), and it also got worse: ${stray.map(describe).join('; ')}`, true, xs[0].id);
        const untied = e.changes.filter((c) => !xs.some((q) => answers(q.x, c)) && !tied.has(c.measure));
        if (untied.length) return push('side-effect', `asked for (${xs.map((q) => q.id).join(', ')}), and something not asked also changed on it: ${untied.map(describe).join('; ')}`, worse && !saysWorse, xs[0].id);
        return push('as-asked', `answers ${xs.map((q) => q.id).join(', ')}`, false, xs[0].id);
      }
      if (worse) return push('side-effect', `got worse and no expectation names it: ${e.changes.filter((c) => c.direction === 'worse').map(describe).join('; ')}`, true);
      const order = p.at[idx].head;
      if (e.verdict === 'appeared' || e.verdict === 'gone') {
        // Inside an element asked to appear or to go, everything appears or goes with it. Inside an element asked to change its text,
        // only elements that are not controls do: a button that went there is still a control that went.
        const el = p.at[idx].head >= 0 ? p.head.elements[p.at[idx].head] : p.base.elements[p.at[idx].base];
        const a = askedEls.find((q) => inside(p.at[idx], where(q)) && q.kinds.some((kk) => (e.verdict === 'appeared' && kk === 'appears') || (e.verdict === 'gone' && kk === 'goes') || (kk === 'text' && !el.interactive && !e.control)));
        if (a) return push('consequence', `inside an element that was asked to change (${a.ids[0]})`, false, a.ids[0]);
        // A control that went and that nobody asked to remove fails the run.
        return e.control ? push('side-effect', 'a control went and no expectation asks for it', true) : push('side-effect', `${e.verdict} and no expectation names it`, false);
      }
      // Only an element that moved is a free consequence: the same size, text, colours, name and visibility, displaced with its neighbours.
      // A change in size, colour, text or visibility on an element no expectation names is a side effect, wherever it is.
      // "Moved" in the diff still allows a neutral change of visibility (a fade that stays over 0.4, points newly covered that changed hands).
      // For a free consequence that is too much: only its place may differ, and how much of it is scrolled out of view.
      const onlyPlace = e.changes.every((c) => (c.measure === 'box' && c.what === 'place') || (c.measure === 'visibility' && c.what === 'points scrolled out of view'));
      if (e.verdict === 'moved' && !onlyPlace) return push('side-effect', `it moved, and something else about it changed that no expectation names: ${e.changes.filter((c) => c.measure !== 'box').map(describe).join('; ').slice(0, 300)}`, false);
      if (e.verdict === 'moved' && layoutAsked.length) {
        const a = layoutAsked.find((q) => inside(p.at[idx], where(q))) || layoutAsked.find((q) => inside(where(q), p.at[idx]));
        if (a) return push('consequence', `moved, ${inside(p.at[idx], where(a)) ? 'inside' : 'around'} an element whose layout was asked to change (${a.ids[0]})`, false, a.ids[0]);
        const s = layoutAsked.find((q) => nextTo(p.at[idx], where(q)));
        if (s) return push('consequence', `moved, next to an element whose layout was asked to change (${s.ids[0]})`, false, s.ids[0]);
        const b = layoutAsked.find((q) => q.order >= 0 && order > q.order);
        if (b) return push('consequence', `displaced after an element whose layout was asked to change (${b.ids[0]})`, false, b.ids[0]);
      }
      if (e.verdict !== 'moved') return push('side-effect', `no expectation names it, and only an element that moved is a consequence: ${e.changes.map(describe).join('; ').slice(0, 300)}`, false);
      push('side-effect', 'differs and no expectation explains it', false);
    });
  }
  // Group the side effects: one line for all elements that changed in the same way.
  const nums = (v: unknown) => String(v).split(',').map(Number);
  const rgb = (v: unknown) => { const n = (String(v).match(/[\d.]+/g) || []).map(Number); return n.length >= 3 ? [n[0], n[1], n[2], (n[3] ?? 1) * 255] : []; };
  const sign = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n * 10) / 10}`;
  const signature = (c: Change): { what: string; size: number } => {
    if (c.measure === 'box') { const b = nums(c.base), h = nums(c.head); const d = h.map((x, k) => x - b[k]); const parts = [d[0] || d[1] ? `moved ${sign(d[0])},${sign(d[1])} px` : '', d[2] || d[3] ? `size ${sign(d[2])},${sign(d[3])} px` : ''].filter(Boolean);
      return { what: `box: ${parts.join(', ') || 'under 0.1 px'}`, size: Math.max(...d.map(Math.abs)) }; }
    const what = `${c.measure} (${c.what}): ${c.base} -> ${c.head}`;
    if (c.measure === 'colour') { const a = rgb(c.base), b = rgb(c.head); return { what, size: a.length === 4 && b.length === 4 ? Math.max(...a.map((x, k) => Math.abs(x - b[k]))) : 255 }; }
    if (c.measure === 'contrast') return { what, size: Math.abs(Number(c.head) - Number(c.base)) * 20 };
    if (c.measure === 'visibility') return { what, size: c.what === 'opacity' ? Math.abs(Number(c.head) - Number(c.base)) * 255 : Math.abs(Number(c.head) - Number(c.base)) * 50 };
    const cut = (v: unknown) => { const t = String(v); return t.length > 40 ? t.slice(0, 39) + '…' : t; };
    return { what: `${c.measure} (${c.what}): "${cut(c.base)}" -> "${cut(c.head)}"`, size: 300 };   // text, name, role: content changed
  };
  const groupsBy = new Map<string, SideEffectGroup>();
  for (const { p, e, error } of sides) {
    const sigs = e.changes.length ? e.changes.map(signature) : [{ what: `${e.verdict}: <${e.tag}>`, size: Math.sqrt(Math.max(0, e.box[2] * e.box[3])) }];
    const what = sigs.map((x) => x.what).join('; '); const k = `${p.diff.client}|${error}|${what}`;
    const g = groupsBy.get(k) || groupsBy.set(k, { client: p.diff.client, what, count: 0, size: 0, error, screens: [], examples: [] }).get(k)!;
    g.count++; g.size = Math.max(g.size, Math.round(Math.max(...sigs.map((x) => x.size)) * 10) / 10); if (!g.screens.includes(p.diff.screen)) g.screens.push(p.diff.screen);
    if (g.examples.length < 3) g.examples.push({ screen: p.diff.screen, at: condKey(p.diff.conditions), anchor: e.anchor });
  }
  const sideEffectGroups = [...groupsBy.values()].sort((a, b) => Number(b.error) - Number(a.error) || b.size - a.size || b.count - a.count);
  const replacedKeys = new Set([...pairings.values()].filter((p) => p.diff.replaced).map((p) => captureKey(p.diff.screen, p.diff.state, p.diff.conditions, p.diff.client)));
  const replacedErrors: NewError[] = head.findings.filter((f) => f.status === 'not-compared' && f.severity === 'error' && replacedKeys.has(captureKey(f.screen, f.state, f.conditions, f.client || 'web')))
    .map((f) => ({ client: f.client || 'web', screen: f.screen, at: condKey(f.conditions), rule: `${f.rule.checker}/${f.rule.id}`, anchor: f.element ? f.element.anchor : '(page)', message: f.message.slice(0, 200), why: 'on a replaced screen: reported as a plain run reports it, not compared with the base' }));
  const newErrors: NewError[] = []; const acceptedErrors: VerifyFile['acceptedErrors'] = []; const usedAccept = new Set<Accept>(); const taken = new Map<string, number>();
  // An element inside an element an expectation names was also meant to be affected.
  const parentsCache = new Map<Pairing, Int32Array>();
  const insideAsked = (p: Pairing, j: number): string | undefined => { const up = parentsCache.get(p) || parentsCache.set(p, parentsOf(p.head.elements)).get(p)!; const named = askedHead.get(p); for (let k = up[j]; k >= 0 && named; k = up[k]) if (named.has(k)) return named.get(k); return undefined; };
  const byKey = new Map<string, Pairing>(); for (const p of pairings.values()) byKey.set(captureKey(p.diff.screen, p.diff.state, p.diff.conditions, p.diff.client), p);
  for (const f of head.findings) if (f.status === 'new' && f.checkerSeverity === 'error') {
    const c = f.client || 'web'; const v = (by[c] ||= { pass: true, checked: true, asAsked: 0, consequences: 0, sideEffects: 0, sideEffectErrors: 0, notApplied: 0, newErrors: 0, acceptedErrors: 0 });
    const rule = `${f.rule.checker}/${f.rule.id}`;
    const row: NewError = { client: c, screen: f.screen, at: condKey(f.conditions), rule, anchor: f.element ? f.element.anchor : '(page)', message: f.message.slice(0, 200) };
    // Is the error on an element the change was meant to affect?
    const p = byKey.get(captureKey(f.screen, f.state, f.conditions, c)); const j = p ? elementIndex(f, p.head.elements) : -1; const id = p && j >= 0 ? affected.get(p)?.get(j) ?? insideAsked(p, j) : undefined;
    if (id !== undefined) {
      const el = p!.head.elements[j];
      let full = false;
      const ok = (expect.accept || []).find((a, n) => { if (a.rule !== rule || !a.screens.includes(f.screen) || (a.widths && !a.widths.includes(f.conditions.width))) return false; const m = typeof a.element === 'string' ? workspace?.elements?.[a.element]?.[c] : c === 'web' ? a.element : undefined; if (!m || !matches(el, m)) return false; const k = `${n}|${f.screen}|${condKey(f.conditions)}`; if ((taken.get(k) || 0) >= (a.count ?? 1)) { full = true; return false; } taken.set(k, (taken.get(k) || 0) + 1); return true; });
      if (ok) { usedAccept.add(ok); v.acceptedErrors++; acceptedErrors.push({ ...row, affects: id, reason: ok.reason }); continue; }
      row.affects = id; row.why = `on an element the change was meant to affect (${id}). ${full ? 'An accept line matches it, and that line has already accepted as many errors on this capture as its count allows' : 'It fails the run unless the expect file accepts it with an "accept" line that names this rule, this screen and this element'}`;
    }
    v.newErrors++; newErrors.push(row);
  }
  // An accept line that accepted nothing is stale: it could accept a later error nobody looked at.
  (expect.accept || []).forEach((a, n) => { if (!usedAccept.has(a)) gaps.push({ screen: '(expectation)', reason: `accept line ${n + 1} (${a.rule}) accepted no new error: an accept line applies only to a new error of that rule on an element the change was meant to affect. Remove it or correct it` }); });
  for (const r of results) {
    if (r.result === 'not-applied') by[r.client].notApplied++;
    if (r.result === 'not-checked') gaps.push({ screen: '(expectation)', reason: `${r.id} was not checked on ${r.client}: ${r.why}` });
  }
  for (const [c, v] of Object.entries(by)) v.pass = v.checked && !replacedClients.has(c) && v.notApplied === 0 && v.sideEffectErrors === 0 && v.newErrors === 0 && (!opts.strict || v.sideEffects === 0) && !results.some((r) => r.client === c && r.result === 'not-checked');
  if (!expect.changes.length) gaps.push({ screen: '(expectation)', reason: 'the expect file states no change, so nothing can be as asked' });
  const pass = gaps.length === 0 && Object.values(by).every((v) => v.pass);
  return { schema: VERIFY_SCHEMA, tool: { name: TOOL_NAME, version: TOOL_VERSION }, summary: expect.summary, pass, strict: !!opts.strict, gaps, byClient: by, expectations: results, differences, sideEffectGroups, replacedErrors, newErrors, acceptedErrors };
}
