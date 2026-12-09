// The severity policy: which rules may fail a run alone, and which are never an error ("warningOnly").
// What a run records for a checker's finding, what a comparison does with a saved run, and what rewriting the policy from scores keeps.
// No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { capSeverity, effectiveSeverity, RULE_POLICY } from '../src/severity.ts';
import { compareFiles } from '../src/compare.ts';
import type { FindingsFile, Finding } from '../src/types.ts';

const P = 'playwright-layout-inspector', W = 'textFlow:broken-multiline-button';
const cond = { width: 390, height: 844, text: 'default', theme: 'light' } as const;

test('the cap: the wrap rule of its checker is a warning; nothing else is touched', () => {
  assert.equal(capSeverity(P, W, 'error'), 'warning');
  assert.equal(capSeverity(P, W, 'warning'), 'warning'); assert.equal(capSeverity(P, W, 'info'), 'info');
  // Another rule of that checker, that rule id from another checker, and near misses stay errors.
  for (const [c, r] of [[P, 'textFlow:other'], [P, 'contrast'], [P, 'textFlow'], [P, W + '2'], ['axe-core', W], ['other', W], [P + '2', W], ['', W], [P, '']]) assert.equal(capSeverity(c, r, 'error'), 'error', `${c}/${r}`);
  // The list is the policy's: without one nothing is capped; with another one, that one.
  assert.equal(capSeverity(P, W, 'error', { failsAlone: [], basis: '' }), 'error');
  assert.equal(capSeverity('c', 'r', 'error', { failsAlone: [], basis: '', warningOnly: ['c/r'] }), 'warning');
  assert.equal(capSeverity(P, W, 'error', { failsAlone: [], basis: '', warningOnly: ['c/r'] }), 'error');
  assert.deepEqual(RULE_POLICY.warningOnly, [`${P}/${W}`]);
});

// Finding 6 of the review of the share count and finding matching.
test('what a run records for a finding: the wrap rule is a warning, another rule of that checker and that rule id from another checker stay errors', async () => {
  const runner = await import('../src/runner.ts') as unknown as { toFinding?: (...a: unknown[]) => Finding };
  assert.equal(typeof runner.toFinding, 'function', 'src/runner.ts exports no function that builds a finding without a browser');
  const raw = (rule: string, severity: string) => ({ rule, kind: 'fit', severity, message: 'm', element: { selector: 'main > button.pay', box: [16, 60, 358, 56] } });
  const rec = (checker: string, rule: string, severity = 'error') => { const f = runner.toFinding!(raw(rule, severity), { client: 'web', screen: 'chats', state: 'default', conditions: cond }, { id: checker, version: '1', licence: 'MIT' }, undefined, {}); return `${f.severity}/${f.checkerSeverity}`; };
  assert.equal(rec(P, W), 'warning/warning');
  // Another rule of that checker: the checker's word stays "error". Whether it fails a plain run is the other list's matter.
  assert.equal(rec(P, 'textFlow:other'), 'warning/error'); assert.equal(rec(P, 'contrast'), 'error/error');
  // That rule id from another checker.
  assert.equal(rec('other-checker', W), 'warning/error'); assert.equal(rec(P + '2', W), 'warning/error');
  assert.equal(rec(P, W, 'warning'), 'warning/warning'); assert.equal(rec(P, W, 'info'), 'info/info'); assert.equal(rec(P, 'contrast', 'warning'), 'warning/warning');
  // The rest of the record.
  const seen = {}; const one = runner.toFinding!(raw(W, 'error'), { client: 'web', screen: 'chats', state: 'default', conditions: cond }, { id: P, version: '1', licence: 'MIT' }, { anchor: '"Pay"', box: [1, 2, 3, 4] }, seen);
  const two = runner.toFinding!(raw(W, 'error'), { client: 'web', screen: 'chats', state: 'default', conditions: cond }, { id: P, version: '1', licence: 'MIT' }, { anchor: '"Pay"', box: [1, 2, 3, 4] }, seen);
  assert.deepEqual(one.rule, { id: W, checker: P, checkerVersion: '1', licence: 'MIT', kind: 'fit' }); assert.deepEqual(one.element, { selector: 'main > button.pay', anchor: '"Pay"', box: [16, 60, 358, 56] });
  assert.equal(one.status, 'not-compared'); assert.equal(one.screen, 'chats'); assert.notEqual(one.id, two.id);
});

test('a comparison caps both saved runs, the base too, and both severities', () => {
  const finding = (rule: string, checker: string): Finding => ({ id: rule + checker, client: 'web', status: 'not-compared', screen: 'chats', state: 'default', conditions: cond, element: { selector: 'x', anchor: '"Pay"', box: [16, 60, 358, 56] },
    rule: { id: rule, checker, checkerVersion: '1', licence: 'MIT', kind: 'fit' }, severity: 'error', checkerSeverity: 'error', message: 'm', screenshot: null } as Finding);
  const file = (minute: number, findings: Finding[]) => ({ schema: 'findings/0.3', tool: { name: 't', version: '0' }, run: { startedAt: new Date(Date.UTC(2026, 0, 3, 0, minute)).toISOString(), finishedAt: '', checkers: [{ id: P, version: '1', licence: 'MIT' }], thresholds: {}, repeat: {}, unseededWorkers: [], largestTextPx: 0, comparedWith: null },
    coverage: { selected: ['chats'], checked: ['chats'], gaps: [], ratio: 1 }, verdict: { pass: true, findings: findings.length, errors: 0, warnings: 0, newErrors: null, worsened: null, gaps: 0, byClient: {} }, findings }) as unknown as FindingsFile;
  const base = file(0, [finding(W, P), finding('contrast', P)]), head = file(1, [finding(W, P), finding('contrast', P), finding(W, 'other')]);
  const out = compareFiles(head, base);
  const sev = (f: FindingsFile) => f.findings.map((x) => `${x.severity}/${x.checkerSeverity}`);
  assert.deepEqual(sev(out), ['warning/warning', 'error/error', 'error/error']); assert.deepEqual(sev(base), ['warning/warning', 'error/error']);
  assert.deepEqual(out.findings.map((x) => x.status), ['present', 'present', 'new']); assert.equal(out.verdict.newErrors, 1); assert.equal(out.verdict.errors, 2); assert.equal(out.verdict.warnings, 1);
});

// Finding 5 of the review of the share count and finding matching.
test('rewriting the policy from scores keeps the author\'s list of rules that are never an error, and its note', async () => {
  const sev = await import('../src/severity.ts') as unknown as { mergePolicy?: (computed: unknown, existing: unknown) => Record<string, unknown> };
  assert.equal(typeof sev.mergePolicy, 'function', 'src/severity.ts exports no function that merges a computed policy with the one on file');
  const computed = { failsAlone: ['a/x', 'b/y'], basis: 'from the new scores' };
  const existing = { status: 'provisional', note: 'old note', failsAlone: ['old/z'], basis: 'old basis', warningOnly: ['c/r'], warningOnlyNote: 'set by the author' };
  const merged = sev.mergePolicy!(computed, existing);
  assert.deepEqual(merged, { status: 'provisional', note: 'old note', failsAlone: ['a/x', 'b/y'], basis: 'from the new scores', warningOnly: ['c/r'], warningOnlyNote: 'set by the author' });
  assert.equal(capSeverity('c', 'r', 'error', merged as never), 'warning'); assert.equal(effectiveSeverity('a', 'x', 'error', merged as never), 'error'); assert.equal(effectiveSeverity('old', 'z', 'error', merged as never), 'warning');
  // Nothing is invented when the file has no such list, or is not there; and the two arguments are not changed.
  assert.deepEqual(sev.mergePolicy!(computed, { failsAlone: [], basis: '' }), computed); assert.deepEqual(sev.mergePolicy!(computed, null), computed);
  assert.deepEqual(sev.mergePolicy!(computed, { failsAlone: [], basis: '', warningOnly: ['c/r'] }), { ...computed, warningOnly: ['c/r'] });
  assert.deepEqual(computed, { failsAlone: ['a/x', 'b/y'], basis: 'from the new scores' }); assert.deepEqual(existing.warningOnly, ['c/r']);
  // The policy on file, written again from scores, still caps the wrap rule.
  const onFile = JSON.parse(fs.readFileSync(new URL('../src/rule-policy.json', import.meta.url), 'utf8'));
  const again = sev.mergePolicy!({ failsAlone: [], basis: 'b' }, onFile);
  assert.equal(again.status, onFile.status); assert.equal(again.note, onFile.note);
  // From a review of part-finding matching and the share: a list that is not a list of texts is refused, not written back as something else.
  for (const bad of ['c/r', { 'c/r': true }, [1], ['c/r', null], 7]) assert.throws(() => sev.mergePolicy!(computed, { failsAlone: [], basis: '', warningOnly: bad }), /warningOnly.*list of texts/, JSON.stringify(bad));
  assert.deepEqual(sev.mergePolicy!(computed, { failsAlone: [], basis: '', warningOnly: [] }), { ...computed, warningOnly: [] });
  assert.deepEqual(again.warningOnly, [`${P}/${W}`]); assert.equal(again.warningOnlyNote, onFile.warningOnlyNote); assert.equal(capSeverity(P, W, 'error', again as never), 'warning');
});
