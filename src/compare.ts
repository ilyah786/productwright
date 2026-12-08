// Compare: which findings of a run are new against a base run, and which were already there.
// Two findings are "the same" when screen, state, conditions, checker, rule and element anchor agree.
// The anchor names the element by what it is (its id, test id, or text), never by its path in the page,
// so the same content inside a new wrapper still matches.
import crypto from 'node:crypto';
import type { Box, Conditions, Finding, FindingsFile } from './types.ts';
import { markByElements, revealed, elementIndex } from './diff.ts';
import type { Pairing } from './diff.ts';
import { capSeverity } from './severity.ts';
import { REPLACED_MATCH_RATE, REPLACED_PAIRED_RATE } from './constants.ts';

export const condKey = (c: Conditions) => `${c.width}x${c.height}-${c.text}-${c.theme}`;
export const hash = (parts: string[]) => crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 12);
// Fallback anchor when the element could not be found in the page: the last step of the selector, without its position.
export const anchorFromSelector = (sel: string) => (sel.split(/\s*>\s*|\s+/).pop() || sel).replace(/:nth-(child|of-type)\(\d+\)/g, '').trim();
export const matchKey = (f: Finding, screen: string = f.screen) => [screen, f.state, condKey(f.conditions), f.rule.checker, f.rule.id, f.element ? f.element.anchor : ''].join('|');

const RANK = { info: 0, warning: 1, error: 2 };
const centre = (b: Box) => [b[0] + b[2] / 2, b[1] + b[3] / 2];
const dist = (a?: Box, b?: Box) => { if (!a || !b) return 1e9; const p = centre(a), q = centre(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };

// A base finding does not explain a head finding that is much worse on the same element: contrast 4.1:1 in the base and 1.1:1 in the head is a new fault.
// "Much worse" needs a measured value and a threshold on both: the head is at least half as far again from the threshold, by more than 5% of the threshold.
const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN);
export function muchWorse(h: Finding, b: Finding): boolean {
  const mh = num(h.measured?.value), mb = num(b.measured?.value), th = num(h.threshold?.value), tb = num(b.threshold?.value);
  if (![mh, mb, th, tb].every(Number.isFinite) || th !== tb) return false;
  const gh = Math.abs(mh - th), gb = Math.abs(mb - tb);
  return gh > gb * 1.5 && gh - gb > Math.abs(th) * 0.05;
}

// Sets `status` on every head finding. `baseScreen` maps a head screen id to the id it has in the base run (default: the same id).
// When the base has N findings with a key and the head has more, the head findings nearest to a base finding's place are "present" and the rest are "new".
export function markStatus(head: Finding[], base: Finding[], baseScreen: (id: string) => string = (id) => id, notCompared: Set<string> = new Set()): { fresh: number; present: number } {
  const pool: Record<string, Finding[]> = {};
  for (const b of base) (pool[matchKey(b)] ||= []).push(b);
  const groups: Record<string, Finding[]> = {};
  for (const h of head) (groups[matchKey(h, baseScreen(h.screen))] ||= []).push(h);
  let fresh = 0, present = 0;
  for (const [key, hs] of Object.entries(groups)) {
    const bs = [...(pool[key] || [])];
    const pairs: [number, Finding, number][] = [];
    // A base finding can only explain a head finding of the same or a lower severity: a warning that became an error is new.
    for (const h of hs) bs.forEach((b, i) => { if (RANK[b.severity] >= RANK[h.severity] && RANK[b.checkerSeverity] >= RANK[h.checkerSeverity] && !muchWorse(h, b)) pairs.push([dist(h.element?.box, b.element?.box), h, i]); });
    pairs.sort((x, y) => x[0] - y[0]);
    const usedB = new Set<number>(); const matched = new Set<Finding>();
    for (const [, h, i] of pairs) { if (matched.has(h) || usedB.has(i)) continue; matched.add(h); usedB.add(i); }
    for (const h of hs) {
      if (notCompared.has(h.screen)) { h.status = 'new'; fresh++; continue; }       // no base for this screen: nothing can be shown to be old
      if (matched.has(h)) { h.status = 'present'; present++; } else { h.status = 'new'; fresh++; }
    }
  }
  return { fresh, present };
}

// Marks a whole head file against a base file and recomputes its verdict.
// "Error" here is what the checker said (`checkerSeverity`): a rule that may not fail a plain run still fails a comparison when its finding is new, unless the rule is listed as warning-only.
// Reasons why two runs cannot be compared. Any of them is a coverage gap on the head run: a comparison that proves nothing must not pass.
export function comparable(head: FindingsFile, base: FindingsFile): string[] {
  const why: string[] = []; const ids = (f: FindingsFile) => f.run.checkers.map((c) => `${c.id}@${c.version}`).sort().join(', ');
  if (head.run.startedAt === base.run.startedAt && head.findings.length === base.findings.length) why.push('base and head are the same run');
  if (head.tool.version !== base.tool.version || head.schema !== base.schema) why.push(`base and head were made by different versions of the tool (${base.tool.version} ${base.schema}, ${head.tool.version} ${head.schema})`);
  if (ids(head) !== ids(base)) why.push(`base and head ran different checkers (${ids(base)} / ${ids(head)})`);
  if (JSON.stringify(head.run.thresholds) !== JSON.stringify(base.run.thresholds) || head.run.largestTextPx !== base.run.largestTextPx) why.push('base and head used different thresholds or text sizes');
  if (JSON.stringify(head.run.repeat) !== JSON.stringify(base.run.repeat)) why.push('base and head used different clock, seed or network settings');
  if (!head.coverage.selected.length) why.push('the head run selected no screen');
  return why;
}
export const replacedReason = (p: Pairing) => `screen replaced, comparison not meaningful: at ${condKey(p.diff.conditions)} only ${p.diff.same} of ${p.diff.of} texts and names are found in both runs (${Math.round(p.diff.matchRate * 100)}%, limit ${Math.round(REPLACED_MATCH_RATE * 100)}%) and ${Math.round(p.diff.pairedRate * 100)}% of the elements could be paired (limit ${Math.round(REPLACED_PAIRED_RATE * 100)}%). Its ${p.diff.counts.worsened} worsened, ${p.diff.counts.appeared} appeared and ${p.diff.counts.gone} gone elements and its findings are not listed as errors. The limits are provisional: they rest on one replaced page. Errors on this screen from rules that may fail a run alone are still reported, as a plain run would report them, without a comparison.`;
// With `pairings` (from the two runs' captures, see diff.ts) a head finding is placed on its element and compared with the same element in the base.
// A capture pair that is missing is compared the old way, by anchor, and that is a coverage gap: the comparison there rests on checker findings only.
export function compareFiles(head: FindingsFile, base: FindingsFile, pairings?: Map<string, Pairing>): FindingsFile {
  for (const f of [...head.findings, ...base.findings]) { f.checkerSeverity = capSeverity(f.rule.checker, f.rule.id, f.checkerSeverity); f.severity = capSeverity(f.rule.checker, f.rule.id, f.severity); }
  for (const reason of comparable(head, base)) head.coverage.gaps.push({ screen: '(comparison)', reason: `cannot compare: ${reason}` });
  const baseDone = new Set(base.coverage.checked);
  const missing = new Set(head.coverage.selected.filter((s) => !baseDone.has(s)));
  for (const s of missing) if (!head.coverage.gaps.some((g) => g.screen === s && g.reason.startsWith('no base'))) head.coverage.gaps.push({ screen: s, reason: 'no base to compare with: the screen was not checked in the base run, so all its findings count as new' });
  let worsened: number | null = null; const worsenedBy: Record<string, number> = {}; let goneControls: number | null = null; const goneBy: Record<string, number> = {}; const replacedBy: Record<string, boolean> = {}; const replacedKeys = new Set<string>();
  if (pairings) {
    worsened = 0; goneControls = 0; const hBy: Record<string, Finding[]> = {}, bBy: Record<string, Finding[]> = {}; const k = (f: Finding) => `${f.client || 'web'}|${f.screen}|${f.state}|${condKey(f.conditions)}`;
    for (const f of head.findings) (hBy[k(f)] ||= []).push(f); for (const f of base.findings) (bBy[k(f)] ||= []).push(f);
    let restH: Finding[] = [], restB: Finding[] = []; const unpaired = new Set<string>();
    for (const [key, hs] of Object.entries(hBy)) {
      const p = pairings.get(key);
      if (!p) { restH = restH.concat(hs); restB = restB.concat(bBy[key] || []); if (!missing.has(hs[0].screen)) unpaired.add(hs[0].screen); continue; }
      const r = markByElements(p, hs, bBy[key] || []); restH = restH.concat(r.restHead); restB = restB.concat(r.restBase);
    }
    for (const p of pairings.values()) if (p.diff.replaced) { head.coverage.gaps.push({ screen: p.diff.screen, reason: replacedReason(p) }); replacedBy[p.diff.client] = true; replacedKeys.add(`${p.diff.client}|${p.diff.screen}|${p.diff.state}|${condKey(p.diff.conditions)}`); }
    for (const p of pairings.values()) { if (p.diff.replaced) continue; worsened += p.diff.counts.worsened; worsenedBy[p.diff.client] = (worsenedBy[p.diff.client] || 0) + p.diff.counts.worsened; const gc = p.diff.elements.filter((e) => e.control).length; goneControls += gc; goneBy[p.diff.client] = (goneBy[p.diff.client] || 0) + gc; }
    for (const s of unpaired) head.coverage.gaps.push({ screen: s, reason: 'no captures to compare for this screen in one of the two runs: its findings were compared by anchor only' });
    markStatus(restH, restB, undefined, missing);
    for (const f of restH) if (f.status === 'present') f.matched = 'anchor';
    for (const f of head.findings) if (missing.has(f.screen)) { f.status = 'new'; delete f.matched; }
  } else { markStatus(head.findings, base.findings, undefined, missing); for (const f of head.findings) if (f.status === 'present') f.matched = 'anchor'; }
  // Existing fault revealed: reported apart, and it does not fail the run.
  if (pairings) for (const f of head.findings) { if (f.status !== 'new' || !f.element) continue; const p = pairings.get(`${f.client || 'web'}|${f.screen}|${f.state}|${condKey(f.conditions)}`); if (p && !p.diff.replaced && revealed(p, elementIndex(f, p.head.elements))) f.status = 'revealed'; }
  const errors = head.findings.filter((f) => f.severity === 'error').length;
  const newWarnings = head.findings.filter((f) => f.checkerSeverity === 'warning' && f.status === 'new').length, revealedFaults = head.findings.filter((f) => f.status === 'revealed').length;
  const newErrors = head.findings.filter((f) => f.checkerSeverity === 'error' && f.status === 'new').length;
  // On a replaced screen nothing is compared, but an error from a rule that may fail a run alone (severity error after the policy) still fails it.
  const replacedErrors = head.findings.filter((f) => f.status === 'not-compared' && f.severity === 'error' && replacedKeys.has(`${f.client || 'web'}|${f.screen}|${f.state}|${condKey(f.conditions)}`)).length;
  head.run.comparedWith = { startedAt: base.run.startedAt, screens: base.coverage.checked.length, findings: base.findings.length };
  const byClient: FindingsFile['verdict']['byClient'] = {};
  for (const c of new Set([...head.findings.map((f) => f.client || 'web'), ...Object.keys(worsenedBy), ...Object.keys(replacedBy)])) {
    const mine = head.findings.filter((f) => (f.client || 'web') === c); const ne = mine.filter((f) => f.checkerSeverity === 'error' && f.status === 'new').length; const w = pairings ? worsenedBy[c] || 0 : null;
    byClient[c] = { pass: ne === 0 && !w && !goneBy[c] && !replacedBy[c], errors: mine.filter((f) => f.severity === 'error').length, newErrors: ne, worsened: w };
  }
  head.verdict = { pass: newErrors === 0 && !worsened && !goneControls && head.coverage.gaps.length === 0, findings: head.findings.length, errors, warnings: head.findings.filter((f) => f.severity === 'warning').length, newErrors, newWarnings, revealedFaults, worsened, ...(goneControls === null ? {} : { goneControls }), ...(replacedErrors ? { replacedErrors } : {}), gaps: head.coverage.gaps.length, byClient };
  return head;
}
