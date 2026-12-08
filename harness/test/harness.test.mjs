// No browser: candidates and tables on two made-up result folders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCandidates, judgementTemplate, reviewSheet } from '../candidates.mjs';
import { buildTables, tablesMarkdown } from '../tables.mjs';
import { writeResult } from '../lib/common.mjs';

const cases = [
  { id: 'AAA-001', group: 'width', faultLine: { fault: 'A row is wider than its box' } },
  { id: 'AAA-002', group: 'a11y', faultLine: { fault: 'A label has low contrast' } },
  { id: 'AAA-003', group: 'shift', faultLine: { fault: 'A late block pushes the list down' } },
];
const finding = (rule, target, severity = 'error') => ({ rule, severity, message: `${rule} at ${target}`, target });

function makeRun(pages) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-test-'));
  for (const [checker, byPage] of Object.entries(pages)) {
    for (const [name, r] of Object.entries(byPage)) {
      const [id, side] = [name.slice(0, name.lastIndexOf('-')), name.slice(name.lastIndexOf('-') + 1)];
      writeResult(dir, { checker, version: '0.0.0', case: id, page: side, viewport: { width: 390, height: 844 }, theme: 'light', findings: r.findings || [], ...(r.error ? { error: r.error } : {}) });
    }
  }
  return dir;
}

// Folder one: one checker, three cases, no errors.
const clean = () => makeRun({ made: {
  'AAA-001-bug': { findings: [finding('overflow', '.row'), finding('contrast', '.note', 'warning')] },
  'AAA-001-fixed': { findings: [finding('contrast', '.note', 'warning')] },
  'AAA-002-bug': { findings: [finding('contrast', '.label'), finding('contrast', '.label')] },
  'AAA-002-fixed': { findings: [] },
  'AAA-003-bug': { findings: [finding('overflow', '.list')] },
  'AAA-003-fixed': { findings: [finding('overflow', '.list')] },
} });

// Folder two: the same shape, with one page that errored and one page with no file.
const broken = () => makeRun({ made: {
  'AAA-001-bug': { findings: [finding('overflow', '.row')] },
  'AAA-001-fixed': { error: 'made took over 120 s' },
  'AAA-002-bug': { findings: [finding('contrast', '.label')] },
  'AAA-002-fixed': { findings: [] },
  'AAA-003-bug': { findings: [finding('overflow', '.list')] },
} });

test('a finding on both pages is not a candidate', () => {
  const data = buildCandidates(clean(), cases, ['made']);
  const c = data.checkers.made.candidates;
  assert.deepEqual(c.map((x) => [x.case, x.rule, x.target]), [['AAA-001', 'overflow', '.row'], ['AAA-002', 'contrast', '.label']]);
  assert.ok(!c.some((x) => x.case === 'AAA-003'), 'same rule and target on bug and fixed');
  assert.ok(!c.some((x) => x.case === 'AAA-001' && x.rule === 'contrast'), 'the warning that is on both pages');
});

test('fixed-page findings are counted by severity, and error-level pages by the checker\'s own words', () => {
  const data = buildCandidates(clean(), cases, ['made']);
  const f = data.checkers.made.fixedFindings;
  assert.deepEqual(f.bySeverity, { warning: 1, error: 1 });
  assert.equal(f.total, 2);
  assert.equal(f.pagesWithFindings, 2);
  assert.equal(f.pagesWithErrorLevel, 0, 'an unlisted checker has no error-level words');
  const named = buildCandidates(clean(), cases, ['made'], [{ id: 'made', errorLevel: ['error'] }]);
  assert.equal(named.checkers.made.fixedFindings.pagesWithErrorLevel, 1, 'AAA-003 fixed has an error; AAA-001 fixed has only a warning');
});

test('an errored page is not "no findings"', () => {
  const data = buildCandidates(broken(), cases, ['made']);
  const k = data.checkers.made;
  assert.equal(k.pagesErrored, 1);
  assert.deepEqual(k.errored.map((e) => `${e.case} ${e.page}`), ['AAA-001 fixed', 'AAA-003 fixed']);
  assert.equal(k.errored[1].error, 'no result file');
  assert.equal(k.casesCompared, 1);
  assert.deepEqual(k.candidates.map((x) => x.case), ['AAA-002'], 'no candidate from a case whose fixed page was not measured');
  assert.equal(k.fixedFindings.pagesWithFindings, 0);
  assert.match(reviewSheet(data), /AAA-001 fixed: made took over 120 s/);
});

test('writeResult keeps the error on the file', () => {
  const dir = broken();
  const r = JSON.parse(fs.readFileSync(path.join(dir, 'made', 'AAA-001-fixed.json'), 'utf8'));
  assert.equal(r.error, 'made took over 120 s');
  assert.deepEqual(r.findings, []);
});

test('tables refuses nulls, missing and unknown judgements', () => {
  const data = buildCandidates(clean(), cases, ['made']);
  const template = judgementTemplate(data);
  assert.equal(template.judgements.length, 2);
  assert.ok(template.judgements.every((j) => j.rightReason === null));
  assert.throws(() => buildTables(data, template), /not judged/);
  const half = { judgements: [{ ...template.judgements[0], rightReason: true }, template.judgements[1]] };
  assert.throws(() => buildTables(data, half), /1 candidate\(s\) not judged/);
  assert.throws(() => buildTables(data, { judgements: [{ ...template.judgements[0], rightReason: true }] }), /not judged/);
  const full = { judgements: template.judgements.map((j) => ({ ...j, rightReason: true })) };
  assert.throws(() => buildTables(data, { judgements: [...full.judgements, { id: 'made/ZZZ-999/01', rightReason: true }] }), /match no candidate/);
  assert.throws(() => buildTables(data, { judgements: full.judgements.map((j) => ({ ...j, rightReason: 'yes' })) }), /true or false/);
});

test('tables counts a case as caught only on a right-reason candidate', () => {
  const data = buildCandidates(clean(), cases, ['made'], [{ id: 'made', errorLevel: ['error'] }]);
  const template = judgementTemplate(data);
  const judged = { judgements: template.judgements.map((j) => ({ ...j, rightReason: j.id === 'made/AAA-001/01' })) };
  const t = buildTables(data, judged);
  assert.deepEqual(t.checkers.made.catchesByGroup, { width: 1, shift: 0, a11y: 0, blank: 0 });
  assert.equal(t.checkers.made.catches, 1);
  assert.equal(t.checkers.made.fixedPagesWithErrorLevel, 1);
  assert.equal(t.cases, 3);
  assert.deepEqual(t.groupSizes, { width: 1, shift: 1, a11y: 1, blank: 0 });
  assert.match(tablesMarkdown(t), /\| made \| 0\.0\.0 \| 1 \| 0 \| 0 \| 0 \| 1 \|/);
});

test('tool-results: one file per opened page; a page that was not opened gets none; the grid puts the condition in the target', async () => {
  const { toolResults } = await import('../tool-results.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-tool-'));
  try {
    const c1 = { width: 320, height: 568, text: 'default', theme: 'light' }, c2 = { ...c1, width: 1440, height: 900 };
    const f = (screen, conditions, anchor) => ({ screen, conditions, element: anchor ? { anchor, selector: 'x' } : null, rule: { checker: 'c', id: 'r', kind: 'fit' }, severity: 'warning', checkerSeverity: 'error', message: 'm' });
    const write = (findings, timings) => { fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify({ tool: { version: '9' }, findings })); fs.writeFileSync(path.join(dir, 'timings.json'), JSON.stringify(timings)); };
    const cases = [{ id: 'A' }, { id: 'B' }];
    write([f('A/bug', c1, '"Pay"'), f('A/bug', c1, null)], [{ screen: 'A/bug', conditions: c1 }, { screen: 'A/fixed', conditions: c1 }, { screen: 'B/bug', conditions: c1 }]);
    const one = toolResults(dir, cases, 'tool');
    assert.deepEqual(one.map((r) => `${r.case}-${r.page}:${r.findings.length}`), ['A-bug:2', 'A-fixed:0', 'B-bug:0'], 'B/fixed was not opened: no result');
    assert.deepEqual(one[0].findings.map((x) => [x.rule, x.severity, x.nativeSeverity, x.target]), [['c/r', 'warning', 'error', '"Pay"'], ['c/r', 'warning', 'error', '(page)']]);
    write([f('A/bug', c1, '"Pay"'), f('A/fixed', c2, '"Pay"')], [{ screen: 'A/bug', conditions: c1 }, { screen: 'A/bug', conditions: c2 }, { screen: 'A/fixed', conditions: c1 }, { screen: 'A/fixed', conditions: c2 }]);
    const grid = toolResults(dir, cases, 'tool+grid');
    assert.deepEqual([grid[0].findings[0].target, grid[1].findings[0].target], ['"Pay" @ 320x568-default-light', '"Pay" @ 1440x900-default-light'], 'the same finding under another condition is another target');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('tables: a catch is "by an error" only through an error-level candidate; a union row counts each case once', () => {
  const dir = makeRun({
    one: { 'AAA-001-bug': { findings: [finding('overflow', '.row', 'warning')] }, 'AAA-001-fixed': { findings: [] }, 'AAA-002-bug': { findings: [finding('contrast', '.label', 'error')] }, 'AAA-002-fixed': { findings: [] }, 'AAA-003-bug': { findings: [] }, 'AAA-003-fixed': { findings: [] } },
    two: { 'AAA-001-bug': { findings: [finding('wide', '.row', 'error')] }, 'AAA-001-fixed': { findings: [] }, 'AAA-002-bug': { findings: [] }, 'AAA-002-fixed': { findings: [] }, 'AAA-003-bug': { findings: [finding('late', '.list', 'error')] }, 'AAA-003-fixed': { findings: [] } },
  });
  try {
    const registry = [{ id: 'one', errorLevel: ['error'] }, { id: 'two', errorLevel: ['error'] }];
    const data = buildCandidates(dir, cases, null, registry);
    const judged = { judgements: judgementTemplate(data).judgements.map((j) => ({ ...j, rightReason: j.id !== 'two/AAA-003/01' })) };
    const t = buildTables(data, judged, { both: ['one', 'two'] });
    assert.deepEqual([t.checkers.one.catches, t.checkers.one.caughtByError, t.checkers.two.catches, t.checkers.two.caughtByError], [2, 1, 1, 1]);
    assert.deepEqual(t.unions.both.caughtCases, ['AAA-001', 'AAA-002']);
    assert.throws(() => buildTables(data, judged, { bad: ['one', 'none'] }), /no results/);
    assert.match(tablesMarkdown(t), /\| both: any of one, two \| \| 1 \| 0 \| 1 \| 0 \| 2 \|/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('tool-results: a gap is never a page without findings: its condition leaves both pages; a page with nothing left is errored and the case is not measured', async () => {
  const { toolResults } = await import('../tool-results.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-gap-'));
  try {
    const c1 = { width: 320, height: 568, text: 'default', theme: 'light' }, c2 = { ...c1, width: 1440, height: 900 };
    const f = (screen, conditions) => ({ screen, conditions, element: { anchor: '"Pay"', selector: 'x' }, rule: { checker: 'c', id: 'r', kind: 'fit' }, severity: 'error', checkerSeverity: 'error', message: 'm' });
    const write = (findings, timings, gaps) => { fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify({ tool: { version: '9' }, coverage: { gaps }, findings })); fs.writeFileSync(path.join(dir, 'timings.json'), JSON.stringify(timings)); };
    const t = (screen, conditions) => ({ screen, conditions });
    // One condition: the checker failed on the fixed page. The timings line is there, the findings are not.
    write([f('AAA-001/bug', c1)], [t('AAA-001/bug', c1), t('AAA-001/fixed', c1)], [{ screen: 'AAA-001/fixed', reason: 'checker c failed at 320x568-default-light: boom' }]);
    const one = toolResults(dir, cases, 'tool');
    assert.deepEqual(one.map((r) => [r.page, r.findings.length, !!r.error]), [['bug', 0, true], ['fixed', 0, true]]);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-gap-run-')); fs.mkdirSync(path.join(out, 'tool'));
    for (const r of one) fs.writeFileSync(path.join(out, 'tool', `${r.case}-${r.page}.json`), JSON.stringify(r));
    const data = buildCandidates(out, cases.slice(0, 1), ['tool']);
    assert.equal(data.checkers.tool.candidates.length, 0); assert.equal(data.checkers.tool.casesCompared, 0); assert.equal(data.checkers.tool.errored.length, 2);
    fs.rmSync(out, { recursive: true, force: true });
    // The grid: the fixed page has a gap at 320 only. The bug page's finding at 320 is dropped; the one at 1440 stays.
    write([f('AAA-001/bug', c1), f('AAA-001/bug', c2)], [t('AAA-001/bug', c1), t('AAA-001/bug', c2), t('AAA-001/fixed', c2)], [{ screen: 'AAA-001/fixed', reason: 'could not capture at 320x568-default-light: closed' }]);
    const grid = toolResults(dir, cases, 'tool+grid');
    assert.deepEqual(grid.map((r) => [r.page, r.conditions, r.findings.map((x) => x.target), r.error]), [['bug', ['1440x900-default-light'], ['"Pay" @ 1440x900-default-light'], undefined], ['fixed', ['1440x900-default-light'], [], undefined]]);
    assert.equal(grid[0].gaps.length, 1);
    // A gap that names no condition takes the whole page.
    write([f('AAA-001/bug', c1)], [t('AAA-001/bug', c1), t('AAA-001/fixed', c1)], [{ screen: 'AAA-001/bug', reason: 'no address' }]);
    assert.match(toolResults(dir, cases, 'tool')[0].error, /no address/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('tool-results: a gap whose condition is not one the case was opened under takes the whole page; a width that is not a whole number is matched in full', async () => {
  const { toolResults } = await import('../tool-results.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-gap2-'));
  try {
    const c = { width: 320.5, height: 568, text: 'default', theme: 'light' };
    const f = (screen) => ({ screen, conditions: c, element: { anchor: '"Pay"', selector: 'x' }, rule: { checker: 'c', id: 'r', kind: 'fit' }, severity: 'error', checkerSeverity: 'error', message: 'm' });
    const write = (gaps) => { fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify({ tool: { version: '9' }, coverage: { gaps }, findings: [f('AAA-001/bug')] })); fs.writeFileSync(path.join(dir, 'timings.json'), JSON.stringify([{ screen: 'AAA-001/bug', conditions: c }, { screen: 'AAA-001/fixed', conditions: c }])); };
    write([{ screen: 'AAA-001/fixed', reason: 'checker c failed at 320.5x568-default-light: boom' }]);
    assert.deepEqual(toolResults(dir, cases, 'tool').map((r) => [r.page, r.findings.length, !!r.error]), [['bug', 0, true], ['fixed', 0, true]]);
    write([{ screen: 'AAA-001/fixed', reason: 'checker c failed at 999x1-default-light: boom' }]);
    const other = toolResults(dir, cases, 'tool');
    assert.deepEqual(other.map((r) => [r.page, !!r.error]), [['bug', false], ['fixed', true]], 'the fixed page is errored, so the case is not measured');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
