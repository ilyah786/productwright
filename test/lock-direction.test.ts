// The lock on an expect file, and direction. Made-up runs written to a temporary folder. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cli = path.join(import.meta.dirname, '..', 'src', 'cli.ts');
const cond = { width: 390, height: 844, text: 'default', theme: 'light' };
const got = { innerWidth: 390, innerHeight: 844, clientWidth: 390, scrollWidth: 390, scrollHeight: 1600 };
const el = (tag: string, box: number[], o: Record<string, unknown> = {}) => ({ sel: `main > ${tag}:nth-of-type(${box[1]})`, tag, depth: 1, box, style: { color: 'rgb(0, 0, 0)', fontSize: '14px' }, ...o });
const top = [el('div', [0, 0, 390, 1600], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: 'Orders' })];
const rows = (when: (k: number) => string, n = 30) => Array.from({ length: n }, (_, k) => [el('span', [0, 60 + k * 30, 200, 20], { text: `Order ${k}`, sel: `main > span.name:nth-of-type(${k})` }), el('span', [220, 60 + k * 30, 150, 20], { text: when(k), sel: `main > span.when:nth-of-type(${k})` })]).flat();
const finding = (rule: string, anchor: string, box: number[], severity = 'error', value?: number) => ({ id: rule + anchor, client: 'web', status: 'not-compared', screen: 'orders', state: 'default', conditions: cond, element: { selector: 'q', anchor, box }, rule: { id: rule, checker: 'c', checkerVersion: '1', licence: 'MIT', kind: 'other' }, severity, checkerSeverity: severity, message: rule, screenshot: null, ...(value === undefined ? {} : { measured: { value, unit: '' }, threshold: { value: 0.1, unit: '', source: 'checker-default' } }) });
let at = 0;
function writeRun(root: string, name: string, elements: unknown[], findings: unknown[] = [], startedAt?: string): string {
  const dir = path.join(root, name); fs.mkdirSync(path.join(dir, 'captures', 'orders'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'captures', 'orders', 'c.json'), JSON.stringify({ schema: 'capture/0.2', client: 'web', screen: { id: 'orders', state: 'default' }, conditions: cond, got, elements }));
  const started = startedAt || new Date(Date.UTC(2026, 0, 1, 0, at++)).toISOString();
  fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify({ schema: 'findings/0.3', tool: { name: 't', version: '0' }, run: { startedAt: started, finishedAt: started, checkers: [{ id: 'c', version: '1', licence: 'MIT' }], thresholds: {}, repeat: {}, unseededWorkers: [], largestTextPx: 24, comparedWith: null }, coverage: { selected: ['orders'], checked: ['orders'], gaps: [], ratio: 1 }, verdict: { pass: true, findings: findings.length, errors: 0, warnings: 0, newErrors: null, worsened: null, gaps: 0, byClient: {} }, findings }));
  return path.join(dir, 'findings.json');
}
const run = (args: string[]) => { const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
const json = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));

test('lock: verify --blind passes only when the expect file was locked before the head run started, and is unchanged but for an accept line added after review', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
  const base = writeRun(root, 'base', [...top, ...rows(() => '2 March')], [], '2026-01-01T00:00:00.000Z');
  const headEls = [el('div', [0, 0, 390, 1600], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: 'All orders' }), ...rows(() => '2 March')];
  const early = writeRun(root, 'early', headEls, [], '2026-01-01T00:05:00.000Z');          // made before the lock
  const expect = path.join(root, 'expect.json'); const body = { schema: 'expect/0.2', summary: 'The heading names all orders.', changes: [{ id: 'h', element: { tag: 'h1' }, change: 'text', from: 'Orders', to: 'All orders' }] };
  fs.writeFileSync(expect, JSON.stringify(body));
  const v = (head: string, name: string, extra: string[] = ['--blind']) => run(['verify', '--expect', expect, '--base', base, '--head', head, '--out', path.join(root, name), ...extra]);
  // No lock: not blind.
  const none = v(early, 'none'); assert.equal(none.code, 1); assert.match(none.out, /NOT BLIND: no lock file/);
  assert.equal(v(early, 'plain', []).code, 0, 'without --blind the same run passes');
  assert.equal(run(['lock', '--expect', expect, '--before', base]).code, 0);
  assert.equal(run(['lock', '--expect', expect, '--before', base]).code, 1, 'a locked file is not locked again');
  // The head run that existed before the lock is refused; one that starts after it is taken.
  const old = v(early, 'old'); assert.equal(old.code, 1); assert.match(old.out, /not after the lock/);
  const late = writeRun(root, 'late', headEls, [finding('thing', '"All orders"', [0, 0, 390, 40])], new Date(Date.now() + 60000).toISOString());
  const clean = writeRun(root, 'clean', headEls, [], new Date(Date.now() + 60000).toISOString());
  const ok = v(clean, 'ok'); assert.equal(ok.code, 0, ok.out); assert.match(ok.out, /blind: the expect file was locked/); assert.equal(json(path.join(root, 'ok', 'verify.json')).blind.ok, true);
  // Another base run than the locked one.
  const other = writeRun(root, 'other', [...top, ...rows(() => '2 March')], [], '2026-01-01T00:01:00.000Z');
  assert.match(run(['verify', '--expect', expect, '--base', other, '--head', clean, '--out', path.join(root, 'ob'), '--blind']).out, /locked against another base run/);
  // An accept line marked afterReview may be added; the run is then passed with an accepted error, and still blind.
  assert.equal(v(late, 'err').code, 1);
  fs.chmodSync(expect, 0o644); fs.writeFileSync(expect, JSON.stringify({ ...body, accept: [{ rule: 'c/thing', element: { tag: 'h1' }, screens: ['orders'], reason: 'Read by a person after the first comparison.', afterReview: true }] }));
  const acc = v(late, 'acc'); assert.equal(acc.code, 0, acc.out); assert.match(acc.out, /PASSED WITH AN ACCEPTED ERROR \(not a clean pass\)/); assert.match(acc.out, /ACCEPTED AFTER REVIEW/);
  const af = json(path.join(root, 'acc', 'verify.json')); assert.equal(af.result, 'passed-with-accepted-error'); assert.equal(af.blind.ok, true);
  // Any other edit breaks the lock: an ordinary accept line, or a changed expectation.
  fs.writeFileSync(expect, JSON.stringify({ ...body, accept: [{ rule: 'c/thing', element: { tag: 'h1' }, screens: ['orders'], reason: 'Added later without the mark.' }] }));
  assert.match(v(late, 'edit1').out, /changed after it was locked/);
  fs.writeFileSync(expect, JSON.stringify({ ...body, changes: [{ ...body.changes[0], to: 'All orders ' }] }));
  const e2 = v(clean, 'edit2'); assert.equal(e2.code, 1); assert.match(e2.out, /changed after it was locked/);
});

// ---- Found by a review of page order, direction, unstable content and the lock ----
const pay = (box = [0, 1000, 200, 40], o: Record<string, unknown> = {}) => el('button', box, { text: 'Pay now', interactive: true, role: 'button', contrast: 12, sel: 'main > button.pay', ...o });
const page = (...more: unknown[]) => [...top, ...rows(() => '2 March', 10), ...more];
const totals = (dir: string) => json(path.join(dir, 'diff.json')).totals.web;

test('lock: the lock covers the workspace file, the summary, and refuses a file that already has a line added after review', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-ws-'));
  const base = writeRun(root, 'base', [...top, ...rows(() => '2 March')], [], '2026-01-01T00:00:00.000Z');
  const headEls = [el('div', [0, 0, 390, 1600], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: 'All orders' }), ...rows(() => '2 March')];
  const ws = path.join(root, 'workspace.json'); const wsBody = (m: unknown) => JSON.stringify({ schema: 'workspace/0.1', repositories: [{ name: 'web', path: '.', client: 'web' }], elements: { title: { web: m } } });
  fs.writeFileSync(ws, wsBody({ tag: 'h1' }));
  const write = (name: string, body: unknown) => { const f = path.join(root, name); fs.writeFileSync(f, JSON.stringify(body)); return f; };
  const line = { id: 'h', change: 'text', from: 'Orders', to: 'All orders' };
  const named = write('named.json', { schema: 'expect/0.2', summary: 'The heading names all orders.', changes: [{ ...line, element: 'title' }] });
  const matcherBody = { schema: 'expect/0.2', summary: 'The heading names all orders.', changes: [{ ...line, element: { tag: 'h1' } }] }; const matcher = write('matcher.json', matcherBody);
  // Locked with the workspace; the head run starts after the lock.
  assert.equal(run(['lock', '--expect', named, '--before', base, '--workspace', ws]).code, 0); assert.equal(json(named + '.lock.json').workspace, true);
  assert.equal(run(['lock', '--expect', matcher, '--before', base]).code, 0); assert.equal(json(matcher + '.lock.json').workspace, false);
  const head = writeRun(root, 'head', headEls, [], new Date(Date.now() + 60000).toISOString());
  let n = 0; const v = (expect: string, extra: string[]) => { const out = path.join(root, `v${n++}`); const r = run(['verify', '--expect', expect, '--base', base, '--head', head, '--out', out, '--blind', ...extra]); return { ...r, f: json(path.join(out, 'verify.json')) }; };
  const ok = v(named, ['--workspace', ws]); assert.equal(ok.code, 0, ok.out); assert.equal(ok.f.blind.ok, true); assert.equal(ok.f.expectations[0].result, 'as-asked'); assert.match(ok.out, /blind: the expect file was locked/);
  // A matcher of the workspace edited after the lock. It still names the heading, so only the lock can fail the run; the expect file is untouched.
  fs.writeFileSync(ws, wsBody({ tag: 'h1', text: 'Orders' }));
  const edited = v(named, ['--workspace', ws]); assert.equal(edited.code, 1, edited.out); assert.match(edited.out, /NOT BLIND: the expect file or the workspace file was changed after it was locked/);
  assert.equal(edited.f.blind.ok, false); assert.equal(edited.f.expectations[0].result, 'as-asked'); assert.equal(edited.f.byClient.web.pass, true, 'nothing but the lock fails it'); assert.equal(edited.f.pass, false);
  // The review's case: a matcher that was wrong at lock time and is corrected afterwards would count as another file too. Put back as it was: blind again.
  fs.writeFileSync(ws, wsBody({ tag: 'h1' })); assert.equal(v(named, ['--workspace', ws]).code, 0);
  // Locked with a workspace and verified without one, and the reverse.
  const without = v(named, []); assert.equal(without.code, 1); assert.match(without.out, /NOT BLIND: the file was locked with a workspace file and verified without one, or the other way round/); assert.equal(without.f.blind.ok, false);
  assert.equal(v(matcher, []).code, 0, 'locked without a workspace, verified without one');
  const withWs = v(matcher, ['--workspace', ws]); assert.equal(withWs.code, 1, withWs.out); assert.match(withWs.out, /locked with a workspace file and verified without one, or the other way round/);
  assert.equal(withWs.f.blind.ok, false); assert.equal(withWs.f.expectations[0].result, 'as-asked'); assert.equal(withWs.f.pass, false);
  // The summary is under the lock as well.
  fs.writeFileSync(matcher, JSON.stringify({ ...matcherBody, summary: 'The heading names all orders, and anything else that turns up.' }));
  const sum = v(matcher, []); assert.equal(sum.code, 1); assert.match(sum.out, /changed after it was locked/); assert.equal(sum.f.blind.ok, false);
  // A file that already has a line marked afterReview is not locked.
  const late = write('late.json', { ...matcherBody, accept: [{ rule: 'c/thing', element: { tag: 'h1' }, screens: ['orders'], reason: 'Written before any comparison.', afterReview: true }] });
  const refused = run(['lock', '--expect', late, '--before', base]); assert.equal(refused.code, 1); assert.match(refused.out, /already has an accept line marked afterReview/); assert.equal(fs.existsSync(late + '.lock.json'), false);
});

// ---- Found by a review of the first corrections to those rules ----
test('direction over captures: a line is not met when the named element changed the other way on more captures than the asked way', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'votes-'));
  // Three widths. The filter box is 300 wide before; after, 200 at two widths and 340 at the third.
  const many = (name: string, widthOf: (w: number) => number) => { const file = writeRun(root, name, []); const dir = path.dirname(file); fs.rmSync(path.join(dir, 'captures', 'orders', 'c.json'));
    for (const w of [520, 600, 700]) fs.writeFileSync(path.join(dir, 'captures', 'orders', `c${w}.json`), JSON.stringify({ schema: 'capture/0.2', client: 'web', screen: { id: 'orders', state: 'default' }, conditions: { ...cond, width: w }, got: { ...got, innerWidth: w, clientWidth: w, scrollWidth: w },
      elements: [...top, el('input', [0, 60, widthOf(w), 40], { name: 'Filter', role: 'textbox', interactive: true, sel: 'main > input' })] }));
    return file; };
  const before = many('before', () => 300), after = many('after', (w) => (w === 700 ? 340 : 200));
  const expect = path.join(root, 'expect.json'); fs.writeFileSync(expect, JSON.stringify({ schema: 'expect/0.2', summary: 'The filter box shrinks.', changes: [{ id: 'filter', element: { role: 'textbox', name: 'Filter' }, change: 'size', direction: 'smaller' }] }));
  const v = (name: string, base: string, head: string) => { const r = run(['verify', '--expect', expect, '--base', base, '--head', head, '--out', path.join(root, name)]); return { ...r, e: json(path.join(root, name, 'verify.json')).expectations[0] }; };
  const fwd = v('fwd', before, after); assert.equal(fwd.e.result, 'as-asked', fwd.out); assert.match(fwd.e.why, /shows on 2 of 3 capture\(s\) looked at; the opposite change shows on 1/);
  const rev = v('rev', after, before); assert.equal(rev.e.result, 'not-applied', rev.out); assert.match(rev.e.why, /for the smaller on 1 capture\(s\) and the other way on 2/); assert.equal(rev.code, 1);
});

// ---- Found by a review of the rewritten unstable rule and direction over captures ----
test('the opposite of a contrast line with atLeast is still seen', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'atleast-'));
  const text = (c: number) => el('span', [0, 1100, 200, 20], { text: 'Terms apply', contrast: c, sel: 'main > span.terms' });
  const b = writeRun(root, 'b', page(text(3))), h = writeRun(root, 'h', page(text(5)));
  const expect = path.join(root, 'expect.json'); fs.writeFileSync(expect, JSON.stringify({ schema: 'expect/0.2', summary: 'Terms are easier to read.', changes: [{ id: 't', element: { text: 'Terms apply' }, change: 'contrast', direction: 'better', atLeast: 4.5 }] }));
  const v = (name: string, base: string, head: string) => { run(['verify', '--expect', expect, '--base', base, '--head', head, '--out', path.join(root, name)]); return json(path.join(root, name, 'verify.json')).expectations[0]; };
  assert.equal(v('fwd', b, h).result, 'as-asked'); const rev = v('rev', h, b); assert.equal(rev.result, 'not-applied'); assert.match(rev.why, /the other way on 1/);
});
