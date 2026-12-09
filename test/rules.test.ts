// Every plugged-in rule this tool relies on is run on a small broken page and on its fixed pair:
// the rule must fire on the broken page and stay silent on the fixed one. Run with the network closed: scripts/sandboxed.sh npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { run, sameScreen } from '../src/runner.ts';
import { serveDir } from '../src/serve.ts';
import { validate } from '../src/validate.ts';
import { compareFiles, muchWorse } from '../src/compare.ts';
import { RULE_POLICY } from '../src/severity.ts';
import type { Checker, Finding, FindingsFile } from '../src/types.ts';
import { assertBrowserAllowed } from '../src/browser-guard.ts';
assertBrowserAllowed();   // these tests start a browser: on a machine with a browser queue they refuse to start outside it

const pages = path.resolve(import.meta.dirname, 'fixtures/pages');
// page folder -> the rules that must fire on bug.html and not on fixed.html, as "checker/rule"
const EXPECT: Record<string, string[]> = {
  'wide-row': ['playwright-layout-inspector/overflow', 'renderlint/viewport-overflow'],
  'low-contrast': ['axe-core/color-contrast', 'renderlint/contrast'],
  'clipped-title': ['record-rules/clipped-line'],
  'late-banner': ['record-rules/layout-shift'],
  'never-settles': ['record-rules/not-settled'],
  'script-error': ['record-rules/page-error'],
  'console-error': ['record-rules/console-error'],
  'small-target': ['playwright-layout-inspector/touchTarget'],
  'long-label': ['renderlint/text-clipped'],
};

test('each rule fires on its broken page and is silent on the fixed pair', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-rules-'));
  try {
    const targets = Object.keys(EXPECT).flatMap((name) => ['bug', 'fixed'].map((side) => ({ id: `${name}/${side}`, url: `${server.origin}/${name}/${side}.html` })));
    const { file, timings } = await run(targets, { outDir: out, grid: { widths: [320], text: ['default'], themes: ['light'] }, quiet: true });
    assert.deepEqual(validate(file), [], 'the findings file matches its schema');
    assert.equal(file.coverage.ratio, 1); assert.equal(file.coverage.gaps.length, 0);
    for (const t of timings) assert.equal(t.got.innerWidth, 320, 'each capture reports the width it actually got');
    const fired = (screen: string) => new Set(file.findings.filter((f) => f.screen === screen && f.severity !== 'info').map((f) => `${f.rule.checker}/${f.rule.id}`));
    const problems: string[] = [];
    for (const [name, rules] of Object.entries(EXPECT)) for (const r of rules) {
      if (!fired(`${name}/bug`).has(r)) problems.push(`${r} did not fire on ${name}/bug (fired: ${[...fired(`${name}/bug`)].join(', ') || 'nothing'})`);
      if (fired(`${name}/fixed`).has(r)) problems.push(`${r} fired on ${name}/fixed`);
    }
    assert.deepEqual(problems, []);
    assert.equal(file.verdict.pass, false);
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('the grid is widths x text sizes x themes, and largest text really is larger', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-grid-'));
  try {
    const { file, timings } = await run([{ id: 'low-contrast/fixed', url: `${server.origin}/low-contrast/fixed.html` }], { outDir: out, saveCaptures: true, checkers: ['record-rules'], quiet: true });
    assert.equal(timings.length, 16);
    assert.deepEqual([...new Set(timings.map((t) => t.got.innerWidth))].sort((a, b) => a - b), [320, 390, 768, 1440]);
    const dir = path.join(out, 'captures', 'low-contrast_fixed'); const caps = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    assert.equal(caps.length, 16);
    for (const c of caps) { assert.deepEqual(validate(c), []); assert.equal(c.got.rootFontSizePx, c.conditions.text === 'largest' ? 24 : 16); assert.equal(c.got.colorScheme, c.conditions.theme); }
    assert.equal(file.verdict.pass, true);
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

// ---- silent passes: each of these must fail the run, shown on the real runner ----
const one = { widths: [320], text: ['default'] as ('default')[], themes: ['light'] as ('light')[] };
test('a screen that answers 404, a selected screen with no address and a screen whose checker crashed are gaps, are not "checked", and fail the run', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-gap-'));
  try {
    const boom: Checker = { id: 'boom', version: '0', licence: 'test', judge(capture) { if (capture.screen.id === 'crash') throw new Error('checker blew up'); return []; } };
    const { file } = await run([
      { id: 'ok', url: `${server.origin}/low-contrast/fixed.html` },
      { id: 'crash', url: `${server.origin}/low-contrast/fixed.html` },
      { id: 'gone', url: `${server.origin}/no-such-page.html` },
    ], { outDir: out, grid: one, checkers: ['record-rules'], extraCheckers: [boom], selected: ['ok', 'crash', 'gone', 'no-address'], quiet: true });
    assert.deepEqual(validate(file), []);
    assert.deepEqual(file.coverage.checked, ['ok']);
    assert.equal(file.coverage.ratio, 0.25);
    const why = (id: string) => file.coverage.gaps.filter((g) => g.screen === id).map((g) => g.reason).join(' ');
    assert.match(why('crash'), /checker boom failed/); assert.match(why('gone'), /HTTP 404/); assert.match(why('no-address'), /no URL/);
    assert.equal(file.verdict.errors, 0); assert.equal(file.verdict.pass, false, 'no finding at all, and the run still fails');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('a finding keeps its id when a wrapper is added around the element; compare marks it present, and a new fault new', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-cmp-'));
  try {
    const go = async (file: string) => (await run([{ id: 'orders', url: `${server.origin}/wide-row/${file}` }], { outDir: out, grid: one, quiet: true })).file;
    const plain = await go('bug.html'), wrapped = await go('wrapped.html'), fixed = await go('fixed.html');
    const fit = (f: FindingsFile) => f.findings.filter((x) => x.rule.kind === 'fit' && x.severity !== 'info');
    assert.ok(fit(plain).length > 0);
    assert.ok(fit(plain).some((x, i) => x.element && x.element.selector !== fit(wrapped)[i]?.element?.selector), 'the selector paths differ between the two pages');
    assert.deepEqual(fit(wrapped).map((x) => x.id).sort(), fit(plain).map((x) => x.id).sort(), 'the ids do not');
    assert.ok(plain.findings.every((x) => x.status === 'not-compared'));
    const same = compareFiles(structuredClone(wrapped), plain);
    assert.equal(fit(same).filter((x) => x.status === 'new').length, 0, 'same fault inside a new wrapper: nothing is new');
    const worse = compareFiles(structuredClone(plain), fixed);
    assert.ok(fit(worse).some((x) => x.status === 'new'));
    // a base finding of lower severity does not explain a head error; a comparison of a run with itself, or with nothing selected, does not pass
    const softer = structuredClone(plain); for (const x of softer.findings) { x.severity = 'info'; x.checkerSeverity = 'info'; } softer.run.startedAt = 'earlier';
    const escalated = compareFiles(structuredClone(plain), softer);
    assert.ok(plain.findings.some((x) => x.checkerSeverity === 'error')); assert.equal(escalated.verdict.newErrors, plain.findings.filter((x) => x.checkerSeverity === 'error').length); assert.equal(escalated.verdict.pass, false);
    const self = compareFiles(structuredClone(fixed), fixed); assert.equal(self.verdict.pass, false); assert.match(self.coverage.gaps.map((g) => g.reason).join(' '), /same run/);
    const empty = (await run([], { outDir: out, grid: one, quiet: true })).file; assert.equal(empty.verdict.pass, false, 'a run that selected nothing does not pass');
    // the same finding on the same element, much worse than in the base, is new: contrast 4.08:1 before, 1.13:1 now
    const withValue = (v: number) => { const x = structuredClone(plain); x.findings = [Object.assign(structuredClone(plain.findings[0]), { severity: 'error', checkerSeverity: 'error', measured: { value: v, unit: 'contrast ratio' }, threshold: { value: '4.5:1', unit: 'contrast ratio', source: 'checker-default' } })]; return x; };
    const before = withValue(4.08); before.run.startedAt = 'earlier';
    assert.equal(compareFiles(withValue(1.13), before).verdict.newErrors, 1, 'much worse on the same element is a new error');
    assert.equal(compareFiles(withValue(4.02), before).verdict.newErrors, 0, 'about the same is still present');
    assert.equal(muchWorse(withValue(4.4).findings[0], withValue(1.13).findings[0]), false, 'better is not worse');
    const better = compareFiles(structuredClone(fixed), plain);
    assert.equal(better.verdict.newErrors, 0); assert.equal(better.verdict.pass, true, 'the fixed page against the broken base: nothing new, the run passes');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('a screen that only ever shows a spinner is a gap and is not "checked"; one that loads late, or has text beside a spinning icon, is checked', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-spin-'));
  try {
    const { file } = await run(['bug', 'fixed', 'busy-icon'].map((p) => ({ id: p, url: `${server.origin}/spinner/${p}.html` })), { outDir: out, grid: one, checkers: ['record-rules'], loadingTimeoutMs: 2500, quiet: true });
    assert.deepEqual(validate(file), []);
    assert.deepEqual(file.coverage.checked, ['fixed', 'busy-icon']);
    assert.match(file.coverage.gaps.filter((g) => g.screen === 'bug').map((g) => g.reason).join(' '), /never finished drawing/);
    assert.equal(file.coverage.gaps.length, 1); assert.equal(file.verdict.pass, false, 'a spinner is not a checked screen');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('repeatable rendering: with a fixed clock and a seed, a page and its worker draw the same values twice; without them they differ', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-rep-'));
  try {
    let last: FindingsFile | null = null;
    const texts = async (repeat?: { time?: number; seed?: number; offline?: boolean }) => {
      last = (await run([{ id: 'random', url: `${server.origin}/random/index.html` }], { outDir: out, grid: one, checkers: ['record-rules'], saveCaptures: true, repeat, quiet: true })).file;
      const cap = JSON.parse(fs.readFileSync(path.join(out, 'captures', 'random', 'default-320x568-default-light.json'), 'utf8'));
      return Object.fromEntries(cap.elements.filter((e: any) => e.tag === 'p').map((e: any) => [e.text.split(' ')[0], e.text]));
    };
    const fixed = { time: Date.parse('2026-01-15T12:00:00Z'), seed: 7 };
    const a = await texts(fixed), b = await texts(fixed), free1 = await texts(), free2 = await texts();
    assert.deepEqual(a, b, 'two runs with the same clock and seed draw the same text');
    assert.match(a.worker, /^worker 0\.\d+ 1768478400000 /, 'the worker got the clock and the seed before its own first line ran');
    assert.match(a.blob, /^blob 0\.\d+ 1768478400000$/, 'so did a worker made from a blob whose address was withdrawn at once');
    assert.match(a.nested, /^nested 0\.\d+ 1768478400000$/, 'and a worker started by a worker');
    assert.deepEqual(last!.run.unseededWorkers, [], 'no worker is reported as unseeded'); assert.equal(last!.coverage.gaps.length, 0);
    assert.match(a.date, /2026-01-15T12:00:00\.000Z 2020 true/, 'a date built from parts still works, and instanceof Date holds');
    assert.equal(a.now, 'now 1768478400000');
    for (const k of ['rand', 'uuid', 'bytes', 'now', 'worker', 'blob', 'nested']) assert.notEqual(free1[k], free2[k], `without the measures, ${k} differs between runs`);
    assert.notDeepEqual(await texts({ ...fixed, seed: 8 }), a, 'another seed gives other values');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('a screen that quietly lands on another address is a gap and is not "checked"', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-land-'));
  try {
    const { file } = await run([{ id: 'summary', url: `${server.origin}/redirect/index.html` }, { id: 'home', url: `${server.origin}/low-contrast/fixed.html` }], { outDir: out, grid: one, checkers: ['record-rules'], quiet: true });
    assert.deepEqual(file.coverage.checked, ['home']);
    assert.match(file.coverage.gaps.map((g) => g.reason).join(' '), /different address.*asked for \/redirect\/index\.html, landed on \/low-contrast\/fixed\.html/);
    assert.equal(file.verdict.pass, false);
    const o = 'http://127.0.0.1:1';
    for (const [asked, landed, same] of [['/payees', '/settings/payees', true], ['/reports', '/reports/224b52b1', true], ['/budget/', '/budget', true], ['/summary', '/budget', false], ['/accounts', '/login', false], ['/', '/budget', false], ['/rules', '/rules-old', false]] as [string, string, boolean][])
      assert.equal(sameScreen(o + asked, o + landed), same, `${asked} -> ${landed}`);
    assert.equal(sameScreen(o + '/a', 'http://127.0.0.1:2/a'), false, 'another origin is another screen');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('severity policy: a rule with errors on fixed pages never fails a plain run, keeps what the checker said, and fails a comparison when new', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-sev-'));
  try {
    const one_ = (p: string) => run([{ id: 'orders', url: `${server.origin}/wide-row/${p}.html` }], { outDir: out, grid: one, checkers: ['playwright-layout-inspector'], quiet: true });
    const bug = (await one_('bug')).file; const listed = (f: Finding) => !RULE_POLICY.failsAlone.includes(`${f.rule.checker}/${f.rule.id}`);
    const demoted = bug.findings.filter((f) => f.checkerSeverity === 'error' && listed(f));
    assert.ok(demoted.length > 0, 'the broken page has an error from a listed rule'); assert.ok(demoted.every((f) => f.severity === 'warning'));
    assert.ok(bug.findings.filter((f) => f.checkerSeverity === 'error' && !listed(f)).every((f) => f.severity === 'error'), 'a rule not on the list keeps its error');
    assert.equal(bug.verdict.pass, bug.findings.every((f) => f.severity !== 'error'));
    const fixed = (await one_('fixed')).file; fixed.run.startedAt = 'earlier';
    const cmp = compareFiles(structuredClone(bug), fixed);
    const fresh = cmp.findings.filter((f) => f.status === 'new' && f.checkerSeverity === 'error');
    assert.ok(fresh.some(listed), 'the broken page against the fixed base: a listed rule has a new error');
    assert.equal(cmp.verdict.newErrors, fresh.length); assert.equal(cmp.verdict.pass, false, 'a new error from a listed rule fails the comparison');
    const same = compareFiles(structuredClone(bug), Object.assign(structuredClone(bug), { run: { ...bug.run, startedAt: 'earlier' } }));
    assert.equal(same.verdict.newErrors, 0); assert.equal(same.verdict.pass, true, 'the same errors already in the base: nothing new, the comparison passes');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

// From a review of part-finding matching and the share.
test('a run records what the finding builder decided: the wrap rule is a warning, another rule of that checker and that rule id from another checker keep the checker\'s word', async () => {
  const server = await serveDir(pages); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-cap-'));
  const P = 'playwright-layout-inspector', W = 'textFlow:broken-multiline-button';
  // Two made-up checkers; the first carries the id of the checker whose wrap rule is capped. The real one is not loaded.
  const say = (id: string, rules: string[]): Checker => ({ id, version: '1', licence: 'MIT', judge: () => rules.map((rule) => ({ rule, kind: 'fit' as const, severity: 'error' as const, message: rule, element: null })) });
  try {
    const { file } = await run([{ id: 'ok', url: `${server.origin}/wide-row/fixed.html` }], { outDir: out, grid: one, checkers: ['record-rules'], extraCheckers: [say(P, [W, 'contrast', 'textFlow:other']), say('other-checker', [W])], quiet: true });
    const got = Object.fromEntries(file.findings.filter((f) => f.rule.checker === P || f.rule.checker === 'other-checker').map((f) => [`${f.rule.checker}/${f.rule.id}`, `${f.severity}/${f.checkerSeverity}`]));
    assert.deepEqual(got, { [`${P}/${W}`]: 'warning/warning', [`${P}/contrast`]: 'error/error', [`${P}/textFlow:other`]: 'warning/error', [`other-checker/${W}`]: 'warning/error' });
    assert.equal(file.verdict.errors, file.findings.filter((f) => f.severity === 'error').length); assert.equal(file.verdict.pass, false);
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});
