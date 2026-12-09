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
import { TOOL_NAME, TOOL_VERSION, VERIFY_SCHEMA, TOO_BROAD_SHARE, TOO_BROAD_MIN_ELEMENTS } from './constants.ts';
import { condKey, replacedReason } from './compare.ts';
import { stableId, parentsOf, isInside, elementIndex, captureKey } from './diff.ts';

// How an expectation or a workspace names an element on one client. Every field given must agree.
export type Matcher = { testId?: string; id?: string; role?: string; name?: string; nameContains?: string; text?: string; textContains?: string; tag?: string; selectorContains?: string };
export type Workspace = {
  schema: string;
  repositories: { name: string; path: string; client: Client; screens?: string; baseUrl?: string }[];   // each repository is one client of the product
  elements?: Record<string, Partial<Record<Client, Matcher>>>;                                           // a product element, and how to find it on each client
};
export type Direction = 'better' | 'worse' | 'larger' | 'smaller' | 'up' | 'down' | 'left' | 'right' | 'lighter' | 'darker' | 'added' | 'removed';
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
  // Which way the change goes. An expectation must say it: with a direction, or with the value before and the value after (`from` and `to`).
  //   better, worse        contrast, visibility, box (as the comparison judges it)
  //   larger, smaller      size, box (the area of the element); contrast (the ratio)
  //   up, down, left, right   place, box
  //   lighter, darker      colour
  //   added, removed       text, name, role (from nothing, or to nothing)
  // appears and goes say it by themselves.
  direction?: Direction;
  from?: string | number;          // element lines, for colour, contrast, text, name, role: the value before
  to?: string | number;            // and the value after
  text?: string;                   // change "text": the text it should have afterwards
  atLeast?: number;                // change "contrast": the ratio it should reach
  clients?: Client[];              // default: every client in the workspace (web without one)
  screens?: string[];              // when given, the change must show on each of these screens; when left out, on at least one screen
  widths?: number[];               // when given, at each of these widths; when left out, at one width or more
  themes?: ('light' | 'dark')[];
};
// One new checker error the author accepts. It applies only to an error on an element the change was meant to affect.
// A line names its screens, and takes at most `count` errors (default 1) on each capture: a broad matcher cannot sweep up every error on a page.
// `afterReview`: the line was added after the first comparison, by a person who read the error. Only such a line may accept an error on an element
// the expectation does not name. Its errors are marked, and a run that needs one is never a clean pass.
export type Accept = { rule: string; element: string | Matcher; reason: string; screens: string[]; widths?: number[]; count?: number; afterReview?: boolean };   // rule: "<checker>/<rule id>"
export type ExpectFile = { schema: string; summary: string; changes: Expectation[]; accept?: Accept[] };

export type Sort = 'as-asked' | 'consequence' | 'side-effect';
// Side effects that share a property and the same before and after values (for a box: the same change in place and size), as one line.
export type SideEffectGroup = { client: Client; what: string; count: number; size: number; error: boolean; screens: string[]; examples: { screen: string; at: string; anchor: string }[] };
export type SortedDifference = { client: Client; screen: string; at: string; anchor: string; selector: string; verdict: ElementDiff['verdict']; sort: Sort; error: boolean; why: string; expectation?: string; changes: string[] };
export type ExpectationResult = { id: string; client: Client; result: 'as-asked' | 'not-applied' | 'not-checked' | 'expectation-error'; why: string; shownAt: string[]; missingAt: string[]; matchedBefore?: number };
// A line that reaches more than TOO_BROAD_SHARE of a screen's elements: it asks for whatever it reaches, so it explains little.
// `lines` is set on the combined entry: every line of the file taken together on one capture (id "all lines together").
export type TooBroad = { id: string; client: Client; screen: string; at: string; matched: number; of: number; share: number; lines?: string[] };
export const COMBINED = 'all lines together';
export type ClientVerdict = { pass: boolean; checked: boolean; newWarnings: number; revealedFaults: number; asAsked: number; consequences: number; sideEffects: number; sideEffectErrors: number; notApplied: number; expectationErrors: number; newErrors: number; acceptedErrors: number };
export type VerifyFile = {
  schema: string; tool: { name: string; version: string }; summary: string;
  pass: boolean;
  // 'pass' is a clean pass. A run that passes only because an accept line took an error is 'passed-with-accepted-error', never 'pass'.
  result: 'pass' | 'passed-with-accepted-error' | 'fail';
  strict: boolean; gaps: { screen: string; reason: string }[];
  byClient: Record<string, ClientVerdict>;
  expectations: ExpectationResult[];
  differences: SortedDifference[];   // moved elements that are consequences are counted, not listed
  tooBroad: TooBroad[];                  // lines that reach more than a set share of a screen: flagged, and a failure only with --strict
  sideEffectGroups: SideEffectGroup[];   // every side effect, grouped; ordered by errors first, then by the size of the change
  replacedErrors: NewError[];            // errors on replaced screens from rules that may fail a run alone: not compared, and they fail the run
  newErrors: NewError[];
  acceptedErrors: (NewError & { reason: string; afterReview?: boolean; note?: string })[];   // new errors the expect file accepts: reported, and they do not fail the run
  blind?: { ok: boolean; lockedAt?: string; headStartedAt?: string; why?: string };   // set by `verify --blind` (cli.ts)
  unstable?: { leftOut: number; volatile: number; captures: number; suggested: number };                 // set when a second run of a commit was given (unstable.ts)
  newWarnings: NewError[];               // new findings a checker calls a warning: printed in their own section; they do not fail the run
  revealedFaults: (NewError & { alsoAt: string[] })[];   // existing fault revealed: see diff.ts `revealed`. Reported apart; they do not fail the run
};
// `affects`: the expectation whose element (or consequence) the error is on. `why` says what that means for the run.
export type NewError = { client: Client; screen: string; at: string; rule: string; anchor: string; message: string; affects?: string; why?: string };

export function matches(e: CaptureElement, m: Matcher): boolean {
  if (Object.values(m).some((v) => typeof v === 'string' && v.trim() === '')) return false;   // an empty string would match every element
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
// The directions a kind of change can take. appears and goes need none.
export const DIRECTIONS: Record<ChangeKind, Direction[]> = {
  box: ['larger', 'smaller', 'up', 'down', 'left', 'right', 'better', 'worse'], size: ['larger', 'smaller', 'better', 'worse'], place: ['up', 'down', 'left', 'right', 'better', 'worse'],
  colour: ['lighter', 'darker'], contrast: ['better', 'worse', 'larger', 'smaller'], visibility: ['better', 'worse'],
  text: ['added', 'removed'], name: ['added', 'removed', 'better', 'worse'], role: ['added', 'removed'], appears: [], goes: [],
};
const fromOf = (x: Expectation) => x.pattern?.from ?? x.from;
const toOf = (x: Expectation) => x.pattern?.to ?? x.to ?? (x.change === 'text' ? x.text : undefined);
const lum = (v: unknown) => { const n = (String(v).match(/[\d.]+/g) || []).map(Number); if (n.length < 3) return NaN; const f = (u: number) => { const k = u / 255; return k <= 0.03928 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n[0]) + 0.7152 * f(n[1]) + 0.0722 * f(n[2]); };
// Does the change go the way the line says? A line with no direction says it with from and to (checked by `fromTo`).
export function goesTheWay(d: Direction | undefined, c: Change): boolean {
  if (!d) return true;
  if (d === 'better' || d === 'worse') return c.direction === d;
  const empty = (v: unknown) => v === null || v === undefined || v === '';
  if (d === 'added') return empty(c.base) && !empty(c.head);
  if (d === 'removed') return !empty(c.base) && empty(c.head);
  // A colour that is partly see-through has no lightness of its own: the line is not met unless both values are opaque.
  const alpha = (v: unknown) => { const n = (String(v).match(/[\d.]+/g) || []).map(Number); return n.length >= 4 ? n[3] : 1; };
  if ((d === 'lighter' || d === 'darker') && (alpha(c.base) < 1 || alpha(c.head) < 1)) return false;
  if (d === 'lighter' || d === 'darker') { const a = lum(c.base), b = lum(c.head); return Number.isFinite(a) && Number.isFinite(b) && (d === 'lighter' ? b > a + 0.001 : b < a - 0.001); }
  if (c.measure === 'box') {
    if (c.what === 'place in the page order') return false;
    const b = String(c.base).split(',').map(Number), h = String(c.head).split(',').map(Number); if (b.length !== 4 || h.length !== 4) return false;
    if (d === 'larger') return h[2] * h[3] > b[2] * b[3] + 0.5; if (d === 'smaller') return h[2] * h[3] < b[2] * b[3] - 0.5;
    if (d === 'up') return h[1] < b[1] - 0.5; if (d === 'down') return h[1] > b[1] + 0.5; if (d === 'left') return h[0] < b[0] - 0.5; return h[0] > b[0] + 0.5;
  }
  if (d === 'larger') return Number(c.head) > Number(c.base); if (d === 'smaller') return Number(c.head) < Number(c.base);
  return false;
}
const OPPOSITE: Partial<Record<Direction, Direction>> = { better: 'worse', worse: 'better', larger: 'smaller', smaller: 'larger', up: 'down', down: 'up', left: 'right', right: 'left', lighter: 'darker', darker: 'lighter', added: 'removed', removed: 'added' };
const answers = (x: Expectation, c: Change): boolean => {
  if (!goesTheWay(x.direction, c)) return false;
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
// The values an element shows in one capture for a kind of change that has one value (see VALUED).
export function valuesOf(e: CaptureElement, kind: ChangeKind): string[] {
  switch (kind) {
    case 'colour': return [e.style.color, e.style.backgroundColor, e.bg].filter((v): v is string => !!v);
    case 'contrast': return e.contrast === undefined ? [] : [String(e.contrast)];
    case 'text': return [e.text || '']; case 'name': return [e.name || e.text || '']; case 'role': return e.role ? [e.role] : [];
    default: return [];
  }
}
const sameAs = (kind: ChangeKind, got: unknown, want: unknown) => (kind === 'contrast' ? Math.abs(Number(got) - Number(want)) < 0.05 : String(got) === String(want));
// Which elements of ONE capture a line names, before any comparison. `m` is the matcher of the element or of the region; null for a pattern with values only.
// With `from`, only elements that show that value now. Returns null when the capture cannot say: a pattern with only `to` and no region.
export function resolveLine(x: Expectation, m: Matcher | null, els: CaptureElement[]): number[] | null {
  const from = x.pattern?.from;
  if (m === null && from === undefined) return null;
  let idx: number[];
  if (m === null) idx = els.map((_, j) => j);
  else { const hit = els.map((e) => matches(e, m));
    if (!x.pattern || x.change === 'appears' || x.change === 'goes') idx = hit.map((h, j) => (h ? j : -1)).filter((j) => j >= 0);
    else { const up = parentsOf(els); idx = els.map((_, j) => { for (let k = j; k >= 0; k = up[k]) if (hit[k]) return j; return -1; }).filter((j) => j >= 0); } }
  return from === undefined ? idx : idx.filter((j) => valuesOf(els[j], x.change).some((v) => sameAs(x.change, v, from)));
}
// A line that cannot be read at all, whatever the captures hold. `check` and `verify` both refuse it.
export function refusal(x: Expectation): string | null {
  const values = fromOf(x) !== undefined || toOf(x) !== undefined;
  if (x.element !== undefined && x.pattern) return 'the expectation gives both an element and a pattern; give one';
  if ((fromOf(x) !== undefined || (x.pattern?.to ?? x.to) !== undefined) && !VALUED.includes(x.change)) return `from and to are read for ${VALUED.join(', ')} only, not for ${x.change}`;
  if (x.element === undefined && x.pattern?.within === undefined && !values) return 'the expectation names no element and no pattern';
  if (x.change === 'appears' || x.change === 'goes') return x.direction ? `${x.change} says its direction by itself; leave "direction" out` : null;
  if (x.direction && !DIRECTIONS[x.change].includes(x.direction)) return `a ${x.change} change cannot go "${x.direction}"; say one of: ${DIRECTIONS[x.change].join(', ')}`;
  // "Met" needs the direction: without one, a line is met by the change and by its reverse alike (found by an independent review of the second-app write-up).
  if (!x.direction && !(fromOf(x) !== undefined && toOf(x) !== undefined)) return `the expectation does not say which way the ${x.change} changes: give a direction (${DIRECTIONS[x.change].join(', ')})${VALUED.includes(x.change) ? ', or the value before and after (from and to)' : ''}`;
  return null;
}
export const tooBroad = (matched: number, of: number) => of >= TOO_BROAD_MIN_ELEMENTS && matched / of > TOO_BROAD_SHARE;
const describe = (c: Change) => `${c.measure} (${c.what}): ${c.base} -> ${c.head}${c.direction === 'neutral' ? '' : `, ${c.direction}`}`;

export function verify(expect: ExpectFile, head: FindingsFile, pairings: Map<string, Pairing>, workspace: Workspace | null, opts: { strict?: boolean } = {}): VerifyFile {
  const broad: TooBroad[] = [];
  // Everything the lines of the file name on one capture, taken together: one broad line split into several is still broad.
  // Kept as elements of the capture before the change; an element named only after it (appeared, or an accept line) is counted when it has no pair before.
  // Lines are told apart by their position in the file, never by their id: two lines may carry the same id.
  const union = new Map<Pairing, { base: Set<number>; headOnly: Set<number>; lines: Map<string, string> }>();
  const name = (p: Pairing, key: string, id: string, idx: number[], side: 'base' | 'head') => { if (!idx.length) return; const u = union.get(p) || union.set(p, { base: new Set(), headOnly: new Set(), lines: new Map() }).get(p)!; u.lines.set(key, id);
    for (const j of idx) { if (side === 'base') u.base.add(j); else if (p.baseOf[j] >= 0) u.base.add(p.baseOf[j]); else u.headOnly.add(j); } };
  const clients: Client[] = workspace ? [...new Set(workspace.repositories.map((r) => r.client))] : ['web'];
  const captured = new Set<Client>([...pairings.values()].map((p) => p.diff.client));
  const gaps: VerifyFile['gaps'] = [...head.coverage.gaps];
  const differences: SortedDifference[] = []; const results: ExpectationResult[] = [];
  const by: Record<string, ClientVerdict> = {};
  for (const c of new Set([...clients, ...captured])) by[c] = { pass: true, checked: captured.has(c), newWarnings: 0, revealedFaults: 0, asAsked: 0, consequences: 0, sideEffects: 0, sideEffectErrors: 0, notApplied: 0, expectationErrors: 0, newErrors: 0, acceptedErrors: 0 };
  // null: a pattern with no region, which looks at every element.
  const matcherFor = (x: Expectation, client: Client): Matcher | string | null => {
    const el = x.element ?? x.pattern?.within; const no = refusal(x); if (no) return no;
    if (el === undefined) return null;
    if (typeof el !== 'string') return client === 'web' ? el : `expectation gives a web matcher only; name a workspace element to cover ${client}`;
    const m = workspace?.elements?.[el]?.[client];
    return m || `the workspace does not say how to find "${el}" on ${client}`;
  };
  // Contrast is compared as a number, to 0.05; every other value as written.
  const sameValue = (c: Change, got: unknown, want: unknown) => (c.measure === 'contrast' ? Math.abs(Number(got) - Number(want)) < 0.05 : String(got) === String(want));
  const fromTo = (x: Expectation, c: Change) => (fromOf(x) === undefined || sameValue(c, c.base, fromOf(x))) && ((x.pattern?.to ?? x.to) === undefined || sameValue(c, c.head, x.pattern?.to ?? x.to));
  // per capture: which differing elements an expectation asked for
  const asked = new Map<Pairing, Map<number, { x: Expectation; id: string }[]>>();   // key: index in diff.elements
  const onReplaced = new Set<string>(); const unresolved = new Set<string>(); const matched: Record<string, number> = {}; const matchedOn: Record<string, Map<string, number>> = {}; const shown: Record<string, Set<string>> = {}, looked: Record<string, Set<string>> = {}, found: Record<string, Set<string>> = {};
  expect.changes.forEach((x, n) => {
    const id = x.id || `change ${n + 1}`;
    for (const client of x.clients || clients) {
      const k = `${n}|${client}`; shown[k] = new Set(); looked[k] = new Set(); found[k] = new Set();
      // The same line with its direction turned round: where a named element changed the other way.
      const turned: Expectation | null = x.direction && OPPOSITE[x.direction] ? { ...x, direction: OPPOSITE[x.direction], atLeast: undefined, text: undefined } : null; const against = new Set<string>();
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
        // What the line names on the capture before the change. An appears line is resolved after it: before, it should name nothing.
        const before = x.change === 'appears' ? resolveLine(x, m, p.head.elements) : resolveLine(x, m, p.base.elements);
        if (before === null) unresolved.add(k); else { name(p, `c${n}`, id, before, x.change === 'appears' ? 'head' : 'base'); matched[k] = (matched[k] || 0) + before.length; (matchedOn[k] ||= new Map()).set(d.screen, (matchedOn[k].get(d.screen) || 0) + before.length); const of = (x.change === 'appears' ? p.head : p.base).elements.length;
          if (tooBroad(before.length, of)) broad.push({ id, client, screen: d.screen, at: condKey(d.conditions), matched: before.length, of, share: Math.round((before.length / of) * 1000) / 1000 }); }
        if (inHead.size || inBase.size) found[k].add(where);
        let hits = 0; const took: number[] = [];
        d.elements.forEach((e, idx) => {
          const at = p.at[idx];
          const hit = x.change === 'appears' ? e.verdict === 'appeared' && inHead.has(at.head)
            : x.change === 'goes' ? e.verdict === 'gone' && inBase.has(at.base)
            // An element is named by what it is BEFORE the change, as `check` lists it: a text that changes is named by its old text.
            // (Naming it also by what it is after the change let a line take elements that `check` never listed and that no share measured: found by a review of the combined share and the "worse" rule.)
            // A pattern with only `to` has nothing to name before the change, so it is named by what it took.
            : at.head >= 0 && (before === null ? inHead.has(at.head) : at.base >= 0 && inBase.has(at.base)) && e.changes.some((c) => answers(x, c) && fromTo(x, c));
          if (!hit && turned && x.change !== 'appears' && x.change !== 'goes' && at.head >= 0 && at.base >= 0 && inBase.has(at.base) && e.changes.some((c) => answers(turned, c))) against.add(where);
          if (!hit) return;
          hits++; shown[k].add(where); if (at.head >= 0) took.push(at.head);
          const mine = asked.get(p) || new Map(); asked.set(p, mine); (mine.get(idx) || mine.set(idx, []).get(idx)!).push({ x, id });
        });
        // A line the capture before the change could not resolve (a pattern with only `to`) is measured on what it took.
        if (before === null) name(p, `c${n}`, id, took, 'head');
        if (before === null && tooBroad(hits, p.head.elements.length)) broad.push({ id, client, screen: d.screen, at: condKey(d.conditions), matched: hits, of: p.head.elements.length, share: Math.round((hits / p.head.elements.length) * 1000) / 1000 });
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
      // A direction is met by the captures, not by one of them: where the named elements changed the other way on more captures than the asked way, the line is not met.
      const opposed = [...against].filter((w) => !shown[k].has(w)); const outvoted = opposed.length > shown[k].size;
      const ok = screens.length > 0 && (x.screens ? bad.length === 0 : bad.length < screens.length) && !outvoted;
      const missing = ok ? [] : outvoted ? opposed : cells.filter((c) => bad.includes(c.screen) && !c.shown).map((c) => c.w);
      const why = ok ? `the ${x.change} change shows on ${shown[k].size} of ${looked[k].size} capture(s) looked at${opposed.length ? `; the opposite change shows on ${opposed.length} (${opposed.slice(0, 3).join(', ')})` : ''}`
        : outvoted ? `the ${x.change} changed for the ${x.direction} on ${shown[k].size} capture(s) and the other way on ${opposed.length}: the change mostly goes against the direction asked`
        : !looked[k].size ? (onReplaced.has(k) ? 'the screen it names was replaced and was not compared' : 'no capture matches the screens, widths or themes it names')
        : !found[k].size ? 'the element was not found on any capture looked at'
        : shown[k].size ? `the change does not show everywhere it was asked for: missing on ${bad.slice(0, 4).join(', ')}${bad.length > 4 ? ', ...' : ''}${x.widths || x.themes ? ' at one of the widths or themes named' : ''}`
        : `the element was found, and its ${x.change} did not change${x.direction ? ` for the ${x.direction}` : ''}`;
      // An expectation error is a fault in the expect file, not in the change: the line names nothing that is there before the change
      // (after it, for an appears line: then nothing like it appeared and it is "not applied"), or it names screens that were not captured.
      // It is decided before "as asked": a line that names nothing before the change is wrong even when it happens to match after it.
      const resolvable = !unresolved.has(k) && x.change !== 'appears';
      const nothing = looked[k].size > 0 && resolvable && !matched[k];
      const all = [...pairings.values()].filter((q) => q.diff.client === client);
      const lost = [...(x.screens || []).filter((sc) => !all.some((q) => q.diff.screen === sc)).map((sc) => `screen ${sc}`), ...(x.widths || []).filter((wd) => !all.some((q) => q.diff.conditions.width === wd)).map((wd) => `width ${wd}`), ...(x.themes || []).filter((th) => !all.some((q) => q.diff.conditions.theme === th)).map((th) => `theme ${th}`)];
      const empty = resolvable && !nothing ? (x.screens || []).filter((sc) => cells.some((c) => c.screen === sc) && !matchedOn[k]?.get(sc)) : [];
      const noScreen = lost.length > 0 || (!looked[k].size && !onReplaced.has(k));
      const result = nothing || noScreen || empty.length ? 'expectation-error' : ok ? 'as-asked' : 'not-applied';
      const say = nothing ? `the line matches no element on the capture before the change, on any of the ${looked[k].size} capture(s) it names: the expectation is wrong, or the element is not on these screens. Run "check" on the before capture` : noScreen ? `the line names screens, widths or themes that were not captured${lost.length ? ': ' + lost.join(', ') : ''}` : empty.length ? `the line names nothing before the change on a screen it lists: ${empty.join(', ')}` : why;
      results.push({ id, client, result, why: say, shownAt: [...shown[k]].sort(), missingAt: missing.sort(), ...(unresolved.has(k) ? {} : { matchedBefore: matched[k] || 0 }) });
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
        // whole region, does not make a worsened element "as asked" (a review of side-effect grouping and pattern expectations: one page-wide pattern passed a full regression).
        // The diff calls an element worsened only when one of its changes is for the worse, so every worsened element with no "worse" line has a stray change.
        const stray = e.changes.filter((c) => c.direction === 'worse' && !xs.some((q) => q.x.direction === 'worse' && answers(q.x, c)));
        if (stray.length) return push('side-effect', `asked for (${xs.map((q) => q.id).join(', ')}), and it also got worse: ${stray.map(describe).join('; ')}`, true, xs[0].id);
        // A line about place does not ask for a change of size: a box that also changed size is answered only by a size, box or text line.
        const sizeToo = (c: Change) => c.measure === 'box' && c.what === 'place and size' && !xs.some((q) => (q.x.change === 'size' || q.x.change === 'box' || q.x.change === 'text') && (q.x.change === 'text' || answers(q.x, c)));
        const untied = e.changes.filter((c) => sizeToo(c) || (!xs.some((q) => answers(q.x, c)) && !tied.has(c.measure)));
        if (untied.length) return push('side-effect', `asked for (${xs.map((q) => q.id).join(', ')}), and something not asked also changed on it: ${untied.map(describe).join('; ')}`, false, xs[0].id);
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
    if (c.what === 'place in the page order') return { what: 'place in the page order', size: 300 };
    if (c.measure === 'box' && (c.base === null || c.head === null)) return { what: `box (${c.what}): ${c.base} -> ${c.head}`, size: 300 };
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
  const rowOf = (f: FindingsFile['findings'][number]): NewError => ({ client: f.client || 'web', screen: f.screen, at: condKey(f.conditions), rule: `${f.rule.checker}/${f.rule.id}`, anchor: f.element ? f.element.anchor : '(page)', message: f.message.slice(0, 200) });
  // New findings a checker calls a warning: listed on their own, above the side effects. They do not fail the run.
  const newWarnings: NewError[] = head.findings.filter((f) => f.status === 'new' && f.checkerSeverity === 'warning').map(rowOf);
  for (const w of newWarnings) if (by[w.client]) by[w.client].newWarnings++;
  // Existing fault revealed (marked by the comparison). The same rule on the same element under other conditions, where it was already reported, is supporting evidence only.
  const revealedFaults: VerifyFile['revealedFaults'] = head.findings.filter((f) => f.status === 'revealed').map((f) => ({ ...rowOf(f), why: 'existing fault revealed: the element was hidden or covered before the change and is visible after it, and its own measured values did not change',
    alsoAt: [...new Set(head.findings.filter((g) => g !== f && g.status === 'present' && g.screen === f.screen && g.rule.id === f.rule.id && g.rule.checker === f.rule.checker && g.element?.anchor === f.element?.anchor && condKey(g.conditions) !== condKey(f.conditions)).map((g) => condKey(g.conditions)))] }));
  for (const w of revealedFaults) if (by[w.client]) by[w.client].revealedFaults++;
  // A line added after review takes one error on a capture, whatever its count.
  const acceptMatch = (a: Accept, n: number, f: FindingsFile['findings'][number], rule: string, el: CaptureElement, c: Client): 'yes' | 'no' | 'full' => { if (a.rule !== rule || !a.screens.includes(f.screen) || (a.widths && !a.widths.includes(f.conditions.width))) return 'no'; const m = typeof a.element === 'string' ? workspace?.elements?.[a.element]?.[c] : c === 'web' ? a.element : undefined; if (!m || !matches(el, m)) return 'no'; const k = `${n}|${f.screen}|${condKey(f.conditions)}`; if ((taken.get(k) || 0) >= (a.afterReview ? 1 : a.count ?? 1)) return 'full'; taken.set(k, (taken.get(k) || 0) + 1); return 'yes'; };
  const AFTER = 'accepted after review';
  for (const f of head.findings) if (f.status === 'new' && f.checkerSeverity === 'error') {
    const c = f.client || 'web'; const v = (by[c] ||= { pass: true, checked: true, newWarnings: 0, revealedFaults: 0, asAsked: 0, consequences: 0, sideEffects: 0, sideEffectErrors: 0, notApplied: 0, expectationErrors: 0, newErrors: 0, acceptedErrors: 0 });
    const rule = `${f.rule.checker}/${f.rule.id}`;
    const row: NewError = { client: c, screen: f.screen, at: condKey(f.conditions), rule, anchor: f.element ? f.element.anchor : '(page)', message: f.message.slice(0, 200) };
    // Is the error on an element the change was meant to affect?
    const p = byKey.get(captureKey(f.screen, f.state, f.conditions, c)); const j = p ? elementIndex(f, p.head.elements) : -1; const id = p && j >= 0 ? affected.get(p)?.get(j) ?? insideAsked(p, j) : undefined;
    if (id !== undefined) {
      const el = p!.head.elements[j];
      let full = false;
      const ok = (expect.accept || []).find((a, n) => { const r = acceptMatch(a, n, f, rule, el, c); if (r === 'full') full = true; return r === 'yes'; });
      if (ok) { usedAccept.add(ok); v.acceptedErrors++; acceptedErrors.push({ ...row, affects: id, reason: ok.reason, ...(ok.afterReview ? { afterReview: true, note: AFTER } : {}) }); continue; }
      row.affects = id; row.why = `on an element the change was meant to affect (${id}). ${full ? 'An accept line matches it, and that line has already accepted as many errors on this capture as its count allows' : 'It fails the run unless the expect file accepts it with an "accept" line that names this rule, this screen and this element'}`;
    }
    else if (p && j >= 0) {
      // On an element the expectation does not name, only a line added after the first comparison may accept the error, and the output says so.
      const ok = (expect.accept || []).find((a, n) => !!a.afterReview && acceptMatch(a, n, f, rule, p.head.elements[j], c) === 'yes');
      if (ok) { usedAccept.add(ok); v.acceptedErrors++; acceptedErrors.push({ ...row, affects: '(not named)', reason: ok.reason, afterReview: true, note: `${AFTER}, not named in the expectation` }); continue; }
    }
    v.newErrors++; newErrors.push(row);
  }
  // Accept lines are measured for breadth like any other line, on the capture after the change (their errors are there).
  (expect.accept || []).forEach((a, n) => { for (const p of pairings.values()) { const d = p.diff; if (d.replaced || !a.screens.includes(d.screen) || (a.widths && !a.widths.includes(d.conditions.width))) continue;
    const m = typeof a.element === 'string' ? workspace?.elements?.[a.element]?.[d.client] : d.client === 'web' ? a.element : undefined; if (!m) continue;
    const hitAt = p.head.elements.map((e, j) => (matches(e, m) ? j : -1)).filter((j) => j >= 0); const hit = hitAt.length; name(p, `a${n}`, `accept ${n + 1} (${a.rule})`, hitAt, 'head');
    if (tooBroad(hit, p.head.elements.length)) broad.push({ id: `accept ${n + 1} (${a.rule})`, client: d.client, screen: d.screen, at: condKey(d.conditions), matched: hit, of: p.head.elements.length, share: Math.round((hit / p.head.elements.length) * 1000) / 1000 }); } });
  // Measured twice, each against its own capture, and flagged when either is over the share: as elements of the capture before the change
  // (what `check` shows), and as elements of the capture after it (which also holds what appeared).
  for (const [p, u] of union) { if (u.lines.size < 2) continue;
    const nb = u.base.size, ob = p.base.elements.length, nh = [...u.base].filter((i) => p.headOf[i] >= 0).length + u.headOnly.size, oh = p.head.elements.length;
    const [n, of] = tooBroad(nb, ob) ? [nb, ob] : [nh, oh];
    if (tooBroad(n, of)) broad.unshift({ id: COMBINED, client: p.diff.client, screen: p.diff.screen, at: condKey(p.diff.conditions), matched: n, of, share: Math.round((n / of) * 1000) / 1000, lines: [...u.lines.values()] }); }
  // Two lines with one id cannot be told apart in the report.
  const ids = [...expect.changes.map((x, n) => x.id || `change ${n + 1}`), ...(expect.accept || []).map((a, n) => `accept ${n + 1} (${a.rule})`)];
  for (const d of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) gaps.push({ screen: '(expectation)', reason: `two lines of the expect file share the id "${d}"; give each line its own id` });
  // An accept line that accepted nothing is stale: it could accept a later error nobody looked at.
  (expect.accept || []).forEach((a, n) => { if (!usedAccept.has(a)) gaps.push({ screen: '(expectation)', reason: `accept line ${n + 1} (${a.rule}) accepted no new error: an accept line applies only to a new error of that rule on an element the change was meant to affect${a.afterReview ? ' (or, as a line added after review, on the element it names)' : ''}. Remove it or correct it` }); });
  for (const r of results) {
    if (r.result === 'not-applied') by[r.client].notApplied++;
    if (r.result === 'expectation-error') by[r.client].expectationErrors++;
    if (r.result === 'not-checked') gaps.push({ screen: '(expectation)', reason: `${r.id} was not checked on ${r.client}: ${r.why}` });
  }
  for (const [c, v] of Object.entries(by)) v.pass = v.checked && !replacedClients.has(c) && v.notApplied === 0 && v.expectationErrors === 0 && (!opts.strict || !broad.some((b) => b.client === c)) && v.sideEffectErrors === 0 && v.newErrors === 0 && (!opts.strict || v.sideEffects === 0) && !results.some((r) => r.client === c && r.result === 'not-checked');
  if ((expect.accept || []).filter((a) => a.afterReview).length > 1) gaps.push({ screen: '(expectation)', reason: 'more than one accept line is marked afterReview: one line may be added after the first comparison' });
  if (!expect.changes.length) gaps.push({ screen: '(expectation)', reason: 'the expect file states no change, so nothing can be as asked' });
  const pass = gaps.length === 0 && Object.values(by).every((v) => v.pass);
  const result: VerifyFile['result'] = !pass ? 'fail' : acceptedErrors.length ? 'passed-with-accepted-error' : 'pass';
  return { schema: VERIFY_SCHEMA, tool: { name: TOOL_NAME, version: TOOL_VERSION }, summary: expect.summary, pass, result, strict: !!opts.strict, gaps, byClient: by, expectations: results, differences, tooBroad: broad, sideEffectGroups, replacedErrors, newErrors, acceptedErrors, newWarnings, revealedFaults };
}
