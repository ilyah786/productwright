// Content that differs with no change at all (the author's second design, 4 December 2026, after five independent reviews of the first one).
//   1. The tool leaves nothing out by itself. Whatever differs between two runs of the same commit is a gap, and a gap fails the run:
//      a text, a name, an element in one run only, a place, a size, a colour, a style, a role, the page's own sizes, a finding that
//      only one of the two runs reports. For a text that differs, the output suggests a volatile name.
//   2. Only an element that a person named volatile in the screen map ("volatile": matchers, each with a reason) has anything left out:
//      its own text and its own accessible name, in every comparison. Nothing else about it, and nothing about any other element.
//      An element is volatile only when a name matches it before AND after.
//   3. A suggestion is never applied. It is copied by hand into the screen map with a reason.
//   4. The share of a screen's elements with a text or a volatile name that is named volatile is printed when a name matched on both sides: one line, for the largest share (and in each flag). A named element counts
//      whether it has a text or not, and whatever it was paired with. Named elements and all elements are counted on each side, and the
//      smaller number of each is used; the share is rounded to three places. Texts added to the smaller side can lower it (docs/compare-verify.md 6b). Over VOLATILE_SHARE after rounding it is flagged as too broad; that fails only with --strict. Provisional.
// The tool cannot know which commit a run was made from; that a second run is of the same commit is for whoever makes the runs to see to.
import path from 'node:path';
import fs from 'node:fs';
import type { Capture, CaptureElement, Client, FindingsFile } from './types.ts';
import type { Change, Pairing } from './diff.ts';
import { anchorOf, diffCaptures } from './diff.ts';
import { condKey, compareFiles } from './compare.ts';
import { loadCaptures } from './rundiff.ts';
import { matches } from './verify.ts';
import type { Matcher } from './verify.ts';
import { VOLATILE_SHARE } from './constants.ts';

// A volatile element, named by hand in the screen map. textMatches: a regular expression on the element's own text (its name when it has no text).
export type VolatileName = Matcher & { textMatches?: string; reason: string };
export type LeftOut = { client: Client; screen: string; at: string; anchor: string; selector: string; why: 'named volatile in the screen map'; example: string };
export type Suggestion = { volatile: { textMatches: string; reason: string }; seen: 'between two runs of one commit' | 'between base and head, in the digits only'; elements: number; screens: string[]; example: string };
export type UnstableFile = { schema: 'unstable/0.3'; leftOut: LeftOut[]; byCapture: { client: Client; screen: string; at: string; volatile: number; of: number; share: number; tooBroad: boolean }[]; tooBroad: { screen: string; reason: string }[]; gaps: { screen: string; reason: string }[]; suggested: Suggestion[] };
type Th = { touchTargetPx?: number; clippedLinePx?: number };

export const STABILITY_HELP = `--base-repeat <run> --head-repeat <run>: a second run of the same commit. Anything that differs between the two
                                                             runs of one commit is a gap that fails the run; for a text the output suggests a volatile name.
                                                             --screens <screens.json>: its "volatile" entries name elements whose own text and accessible name
                                                             are never compared. Nothing else is ever left out. A screen is flagged as too broad
                                                             (fails with --strict) when the share of volatile names among its elements with a text or a
                                                             volatile name is over 0.5; docs/compare-verify.md, section 6b, says how the share is counted`;

// The two changes that are left out on a named element: its own text and its own accessible name.
const own = (c: Change) => (c.measure === 'text' && c.what === 'text') || c.measure === 'name';
// A text that is there in both runs and differs: what a suggestion is made for.
const texty = (c: Change) => c.measure === 'text' && c.what === 'text' && typeof c.base === 'string' && typeof c.head === 'string' && !!c.base.trim() && !!c.head.trim();
// What the comparison between two commits does not measure, and two runs of one commit must still agree on.
const rawOf = (e: CaptureElement) => JSON.stringify([e.tag, e.role || '', !!e.interactive, e.depth ?? -1, Object.entries(e.style || {}).sort(), e.marks || []]);
const FIELDS = ['testId', 'id', 'role', 'name', 'nameContains', 'text', 'textContains', 'tag', 'selectorContains', 'textMatches', 'reason'];
const shape = (s: string) => s.replace(/\d+/g, '#');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const patternOf = (text: string) => '^' + esc(shape(text)).replace(/#/g, '\\d+') + '$';
export const NEEDS_REASON = /^(FILL IN|NEEDS APPROVAL)/i;

// Checks a list of volatile names. Throws on a name that says nothing, has a field the tool does not know, or has no reason of its own.
export function checkVolatile(v: unknown, where: string, file: string): VolatileName[] {
  if (v === undefined) return []; if (!Array.isArray(v)) throw new Error(`${file}: "volatile" ${where} must be a list`);
  for (const n of v) { const { reason, textMatches, ...m } = n || {};
    if (typeof reason !== 'string' || !reason.trim() || NEEDS_REASON.test(reason.trim())) throw new Error(`${file}: a volatile name ${where} has no "reason" (write why this text differs with no change)`);
    const odd = Object.keys(n || {}).filter((k) => !FIELDS.includes(k)); if (odd.length) throw new Error(`${file}: a volatile name ${where} has a field the tool does not know: ${odd.join(', ')} (known: ${FIELDS.join(', ')})`);
    if (textMatches === undefined && !Object.keys(m).length) throw new Error(`${file}: a volatile name ${where} names nothing (give textMatches, text, role, name, testId, ...)`);
    if (Object.values(n).some((x) => typeof x !== 'string' || !x.trim())) throw new Error(`${file}: a volatile name ${where} has an empty or non-text field`);
    if (textMatches !== undefined) { try { new RegExp(textMatches); } catch { throw new Error(`${file}: a volatile name ${where} has a textMatches that is not a regular expression: ${textMatches}`); } } }
  return v as VolatileName[];
}
// Reads the volatile names of a screen map: those of the whole map and those of each screen. An entry under "volatileDraft" is never read here:
// it takes nothing out of a comparison.
export function readVolatile(mapFile: string): (screen: string) => VolatileName[] {
  const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
  const all = checkVolatile(map.volatile, 'of the map', mapFile); const per = new Map<string, VolatileName[]>();
  for (const s of map.screens || []) per.set(s.id, checkVolatile(s.volatile, `of screen ${s.id}`, mapFile));
  return (screen) => [...all, ...(per.get(screen) || [])];
}
export function isVolatile(e: CaptureElement, names: VolatileName[]): boolean {
  return names.some((n) => { const { reason: _r, textMatches, ...m } = n;
    if (Object.keys(m).length && !matches(e, m as Matcher)) return false;
    return textMatches === undefined || new RegExp(textMatches).test(e.text || e.name || ''); });
}

// One pair of runs of one commit, at one capture: everything that differs, but the own text and name of a named element.
type Within = { count: number; examples: string[]; texts: { i: number; ex: string }[] };
function within(a: Capture, b: Capture, th: Th, vol: VolatileName[]): { w: Within; pairing: Pairing } {
  const q = diffCaptures(a, b, th); const w: Within = { count: 0, examples: [], texts: [] };
  const note = (s: string) => { w.count++; if (w.examples.length < 3) w.examples.push(s.slice(0, 140)); };
  if (q.diff.replaced) note('the two runs show different screens');
  const pg = (c: Capture) => JSON.stringify([c.got?.clientWidth, c.got?.scrollWidth, c.got?.scrollHeight, c.elements.length]); if (pg(a) !== pg(b)) note(`the page itself differs (width, scroll size or number of elements): ${pg(a)} / ${pg(b)}`);
  a.elements.forEach((e, i) => { const j = q.headOf[i]; if (j >= 0 && rawOf(e) !== rawOf(b.elements[j])) note(`${anchorOf(e)}: a style, its role or whether it is a control differs`); });
  q.diff.elements.forEach((e, k) => { const at = q.at[k];
    if (at.base < 0 || at.head < 0) { note(`${e.anchor} is in one of the two runs only`); return; }
    const v = isVolatile(a.elements[at.base], vol) && isVolatile(b.elements[at.head], vol);
    for (const c of e.changes) { if (v && own(c)) continue; note(`${e.anchor}: ${c.what} ${c.base} / ${c.head}`); if (texty(c)) w.texts.push({ i: at.base, ex: `${c.base} / ${c.head}` }); } });
  return { w, pairing: q };
}
const sameSettings = (a: FindingsFile, b: FindingsFile) => a.run.checkers.map((c) => `${c.id}@${c.version}`).sort().join() === b.run.checkers.map((c) => `${c.id}@${c.version}`).sort().join() && JSON.stringify(a.run.thresholds) === JSON.stringify(b.run.thresholds) && JSON.stringify(a.run.repeat) === JSON.stringify(b.run.repeat) && a.run.largestTextPx === b.run.largestTextPx && a.tool.version === b.tool.version && a.schema === b.schema;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
// The findings one run of a commit reports and the other does not, compared the way two commits are compared (on the paired elements).
function findingsOnlyIn(a: FindingsFile, b: FindingsFile, pairings: Map<string, Pairing>): string[] {
  const x = compareFiles(clone(a), clone(b), pairings);
  return x.findings.filter((f) => (f.status === 'new' || f.status === 'revealed') && f.checkerSeverity !== 'info').map((f) => `${f.rule.checker}/${f.rule.id} on ${f.element ? f.element.anchor : '(page)'} (${f.screen} ${condKey(f.conditions)})`);
}

// Changes the pairings in place (the own text and name of named elements are removed from the comparison) and returns what was left out,
// the gaps, the too-broad flags and the suggestions. Call it before the findings are compared. Every gap must fail the run.
export function stability(pairings: Map<string, Pairing>, o: { baseRepeat: string | null; headRepeat: string | null; base: FindingsFile; head: FindingsFile; thresholds?: Th; volatile?: (screen: string) => VolatileName[] }): UnstableFile {
  const th = o.thresholds || {}; const volatile = o.volatile || (() => []);
  const file: UnstableFile = { schema: 'unstable/0.3', leftOut: [], byCapture: [], tooBroad: [], gaps: [], suggested: [] };
  const gap = (screen: string, reason: string) => file.gaps.push({ screen, reason });
  const readRun = (dir: string | null): FindingsFile | null => { if (!dir) return null; const p = path.join(dir, 'findings.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
  const side = (dir: string | null, mine: FindingsFile, other: FindingsFile, which: 'base' | 'head') => {
    if (!dir) return null; const r = readRun(dir);
    if (!r) { gap('(comparison)', `the second run given for the ${which} commit has no findings.json: it was not used`); return null; }
    const why = r.run.startedAt === other.run.startedAt ? `is the ${which === 'base' ? 'head' : 'base'} run itself` : r.run.startedAt === mine.run.startedAt ? `is the ${which} run itself, not a second run` : !sameSettings(r, mine) ? 'was made by another version of the tool, or used other checkers, thresholds or clock, seed and network settings' : '';
    if (why) { gap('(comparison)', `the second run given for the ${which} commit ${why}: it was not used, and unstable content was not looked for`); return null; }
    const caps = loadCaptures(dir); if (!caps || !caps.size) { gap('(comparison)', `the second run of the ${which} commit has no saved captures, so unstable content could not be found`); return null; }
    return { r, caps }; };
  const B = side(o.baseRepeat, o.base, o.head, 'base'), H = side(o.headRepeat, o.head, o.base, 'head');
  const fwd = { base: new Map<string, Pairing>(), head: new Map<string, Pairing>() }, back = { base: new Map<string, Pairing>(), head: new Map<string, Pairing>() };
  // A suggestion is made only for a text with a word in it: a pattern of digits alone ("^\\d+$") would match every number on the screen.
  const sug = new Map<string, Suggestion>(); const suggest = (text: string, seen: Suggestion['seen'], screen: string, example: string) => { if (!/[^\W\d_]{2,}/u.test(text)) return; const k = `${seen}|${shape(text)}`;
    const s = sug.get(k) || sug.set(k, { volatile: { textMatches: patternOf(text), reason: 'FILL IN: why this text differs with no change (a clock, a counter, a random id)' }, seen, elements: 0, screens: [], example: example.slice(0, 120) }).get(k)!; s.elements++; if (!s.screens.includes(screen)) s.screens.push(screen); };

  for (const [key, p] of pairings) {
    if (p.diff.replaced) continue;
    const at = condKey(p.diff.conditions), screen = p.diff.screen, vol = volatile(screen);
    // 1. Two runs of one commit: whatever differs is a gap.
    for (const [S, which] of [[B, 'base'], [H, 'head']] as const) { if (!S) continue; const rep = S.caps.get(key), mine = which === 'base' ? p.base : p.head;
      if (!rep) { gap(screen, `no capture at ${at} in the second run of the ${which} commit: unstable content was not looked for there`); continue; }
      const x = within(mine, rep, th, vol); fwd[which].set(key, x.pairing); back[which].set(key, diffCaptures(rep, mine, th));
      for (const t of x.w.texts) suggest(mine.elements[t.i].text || '', 'between two runs of one commit', screen, t.ex);
      if (x.w.count) gap(screen, `unstable: at ${at}, ${x.w.count} difference(s) between the two runs of the ${which} commit (${x.w.texts.length} of them a text). Nothing is left out for them, so the comparison cannot be trusted there. e.g. ${x.w.examples.join('; ')}.${x.w.texts.length ? ' If a text is a clock or a counter, name it volatile in the screen map: a suggestion is in unstable.json.' : ''}`); }
    // 2. Named elements: their own text and name are not compared.
    const left = new Set<number>(); const listed = new Set<string>();
    p.head.elements.forEach((e, j) => { const i = p.baseOf[j]; if (i < 0 || !isVolatile(e, vol) || !isVolatile(p.base.elements[i], vol)) return; left.add(j);
      if (!listed.has(e.sel)) { listed.add(e.sel); file.leftOut.push({ client: p.diff.client, screen, at, anchor: anchorOf(e), selector: e.sel, why: 'named volatile in the screen map', example: (e.text || e.name || '').slice(0, 160) }); } });
    p.textLeftOut = left;
    const keep = p.diff.elements.map((e, k) => { const a = p.at[k]; if (a.base < 0 || a.head < 0) return true;   // an element that appeared or went is never left out
      if (!left.has(a.head)) { for (const c of e.changes) if (texty(c) && /\d/.test(String(c.base)) && shape(String(c.base)) === shape(String(c.head))) suggest(String(c.base), 'between base and head, in the digits only', screen, `${c.base} / ${c.head}`); return true; }
      e.changes = e.changes.filter((c) => !own(c));
      if (e.changes.length) return true;
      p.verdictOfHead[a.head] = undefined; return false; });
    p.diff.elements = p.diff.elements.filter((_, k) => keep[k]); p.at = p.at.filter((_, k) => keep[k]);
    const counts = { changed: 0, moved: 0, worsened: 0, appeared: 0, gone: 0 }; for (const e of p.diff.elements) counts[e.verdict]++; p.diff.counts = counts;
    // 4. The share of the screen's elements with a text or a volatile name that is named volatile.
    // Each side is counted on its own, and which element was paired with which plays no part: a plain text added by a change can take the
    // pair of a named element, and a count over the pairs then loses that name (a review of the sentences about the share).
    // A named element counts whether it has a text or not (a review of the volatile-name design). Both numbers are the smaller of the two
    // sides' (a review of the share count and finding matching: over the larger side, 60 plain texts added by a change hid a name that
    // covered the rest). So a plain text added to the side that has more of them changes neither number.
    const count = (c: Capture) => { let named = 0, of = 0; for (const e of c.elements) { const v = isVolatile(e, vol); if (v) named++; if (v || (e.text || '').trim()) of++; } return { named, of }; };
    const cb = count(p.base), ch = count(p.head), named = Math.min(cb.named, ch.named), of = Math.min(cb.of, ch.of);
    if (!named) continue;
    const share = Math.round((named / of) * 1000) / 1000, tooBroad = share > VOLATILE_SHARE;
    file.byCapture.push({ client: p.diff.client, screen, at, volatile: named, of, share, tooBroad });
    if (tooBroad) file.tooBroad.push({ screen, reason: `too broad: at ${at}, ${named} of the ${of} elements with a text or a volatile name (${Math.round(share * 100)}%) are named volatile, more than ${Math.round(VOLATILE_SHARE * 100)}%. Too little of the screen's text was compared; narrow the volatile names` });
  }
  // Findings that one run of a commit reports and the other does not. Nothing is set aside for them.
  for (const [S, mine, which] of [[B, o.base, 'base'], [H, o.head, 'head']] as const) { if (!S) continue;
    const only = [...findingsOnlyIn(S.r, mine, fwd[which]), ...findingsOnlyIn(mine, S.r, back[which])];
    if (only.length) gap('(comparison)', `unstable findings: the two runs of the ${which} commit do not report the same findings; ${only.length} are in one of them only. No finding was set aside, and a new finding of this comparison may be one of them. e.g. ${only.slice(0, 3).join('; ').slice(0, 300)}`); }
  file.suggested = [...sug.values()].sort((x, y) => y.elements - x.elements);
  return file;
}

export function printUnstable(u: UnstableFile, repeats: boolean, strict = false) {
  if (repeats) console.log(u.gaps.some((g) => g.reason.startsWith('unstable')) ? '  unstable: two runs of one commit differ; nothing was left out for it (see the gaps)' : '  unstable: nothing differs between the two runs of a commit that were given');
  if (u.byCapture.length) { const top = [...u.byCapture].sort((a, b) => b.share - a.share)[0];
    console.log(`  volatile, not compared: the own text and accessible name of ${u.leftOut.length} element(s) named volatile in the screen map; largest share of one screen's elements with a text or a volatile name: ${Math.round(top.share * 1000) / 10}% (${top.screen} ${top.at})`); }
  for (const t of u.tooBroad.slice(0, 4)) console.log(`  ${strict ? 'gap' : 'flag'}: ${t.screen}: ${t.reason}${strict ? '' : ' (fails with --strict)'}`);
  for (const s of u.suggested.slice(0, 5)) console.log(`  suggested volatile name (${s.elements} element(s) ${s.seen}, e.g. ${s.example}): ${JSON.stringify(s.volatile.textMatches)}`);
  if (u.suggested.length) console.log(`  a suggestion is right only for a clock or a counter: a number the change really changed looks the same. To use one, copy it from unstable.json into "volatile" in the screen map, write its reason, and pass --screens`);
}

// What the command line does with the flags --base-repeat, --head-repeat, --screens and --strict. Returns null when there is nothing to report.
export function applyStability(flags: Record<string, string | true>, pairings: Map<string, Pairing>, base: FindingsFile, head: FindingsFile, outDir: string | null): { file: UnstableFile; summary: { leftOut: number; volatile: number; captures: number; suggested: number } } | null {
  const runDir = (v: string | true | undefined): string | null => { if (v === true) throw new Error('--base-repeat and --head-repeat need a run folder or its findings.json'); if (typeof v !== 'string') return null; if (!fs.existsSync(v)) throw new Error(`the second run ${v} is not there`); return fs.statSync(v).isDirectory() ? path.resolve(v) : path.dirname(path.resolve(v)); };
  const baseRepeat = runDir(flags['base-repeat']), headRepeat = runDir(flags['head-repeat']);
  if (flags['findings-only'] && (baseRepeat || headRepeat)) throw new Error('--findings-only compares no captures, so a second run of a commit cannot be used with it');
  const volatile = typeof flags.screens === 'string' ? readVolatile(flags.screens) : undefined;
  const file = stability(pairings, { baseRepeat, headRepeat, base, head, thresholds: head.run.thresholds, volatile });
  for (const g of file.gaps) head.coverage.gaps.push(g);
  if (flags.strict) for (const g of file.tooBroad) head.coverage.gaps.push(g);
  const repeats = !!(baseRepeat || headRepeat);
  if (!repeats && !file.byCapture.length && !file.suggested.length) return null;
  if (outDir) fs.writeFileSync(path.join(outDir, 'unstable.json'), JSON.stringify(file, null, 1));
  return { file, summary: { leftOut: 0, volatile: file.leftOut.length, captures: file.byCapture.length, suggested: file.suggested.length } };
}
export const usesRepeats = (flags: Record<string, string | true>) => !!(flags['base-repeat'] || flags['head-repeat']);
