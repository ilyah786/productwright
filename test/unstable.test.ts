// Content that differs with no change (the second design, 4 December 2026): the tool leaves nothing out by itself. Whatever differs between two runs of one commit
// is a gap that fails. Only the own text and accessible name of an element named volatile in the screen map are left out.
// Made-up runs written to a temporary folder. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cli = path.join(import.meta.dirname, '..', 'src', 'cli.ts');
const cond = { width: 390, height: 844, text: 'default', theme: 'light' };
const got = { innerWidth: 390, innerHeight: 844, clientWidth: 390, scrollWidth: 390, scrollHeight: 1600 };
type El = Record<string, unknown> & { box: number[] };
const el = (tag: string, box: number[], o: Record<string, unknown> = {}): El => ({ sel: `main > ${tag}:nth-of-type(${box[1]})`, tag, depth: 1, box, style: { color: 'rgb(0, 0, 0)', fontSize: '14px' }, ...o });
const top = (title = 'Orders') => [el('div', [0, 0, 390, 1600], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: title })];
const rows = (when: (k: number) => string, n = 30) => Array.from({ length: n }, (_, k) => [el('span', [0, 60 + k * 30, 200, 20], { text: `Order ${k}`, sel: `main > span.name:nth-of-type(${k})` }), el('span', [220, 60 + k * 30, 150, 20], { text: when(k), sel: `main > span.when:nth-of-type(${k})` })]).flat();
const button = (box = [0, 1000, 120, 40], o: Record<string, unknown> = {}) => el('button', box, { text: 'Pay', role: 'button', interactive: true, sel: 'main > button#pay', ...o });
const finding = (rule: string, anchor: string, box: number[], severity = 'error') => ({ id: rule + anchor, client: 'web', status: 'not-compared', screen: 'orders', state: 'default', conditions: cond, element: { selector: 'q', anchor, box }, rule: { id: rule, checker: 'c', checkerVersion: '1', licence: 'MIT', kind: 'other' }, severity, checkerSeverity: severity, message: rule, screenshot: null });
let at = 0;
function writeRun(root: string, name: string, elements: readonly unknown[], findings: unknown[] = [], o: { startedAt?: string; thresholds?: unknown; noFindings?: boolean } = {}): string {
  const dir = path.join(root, name); fs.mkdirSync(path.join(dir, 'captures', 'orders'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'captures', 'orders', 'c.json'), JSON.stringify({ schema: 'capture/0.2', client: 'web', screen: { id: 'orders', state: 'default' }, conditions: cond, got, elements }));
  const started = o.startedAt || new Date(Date.UTC(2026, 0, 1, 0, at++)).toISOString();
  if (!o.noFindings) fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify({ schema: 'findings/0.3', tool: { name: 't', version: '0' }, run: { startedAt: started, finishedAt: started, checkers: [{ id: 'c', version: '1', licence: 'MIT' }], thresholds: o.thresholds || {}, repeat: {}, unseededWorkers: [], largestTextPx: 24, comparedWith: null }, coverage: { selected: ['orders'], checked: ['orders'], gaps: [], ratio: 1 }, verdict: { pass: true, findings: findings.length, errors: 0, warnings: 0, newErrors: null, worsened: null, gaps: 0, byClient: {} }, findings }));
  return path.join(dir, 'findings.json');
}
const json = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const run = (args: string[]) => { const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
let n = 0;
// compare base b1 with head h1, given second runs b2 and h2 (null: not given).
function cmp(root: string, b1: string, h1: string, b2: string | null, h2: string | null, extra: string[] = []) {
  const dir = path.join(root, `out${n++}`); const r = run(['compare', '--base', b1, '--head', h1, ...(b2 ? ['--base-repeat', b2] : []), ...(h2 ? ['--head-repeat', h2] : []), '--out', dir, ...extra]);
  const has = (f: string) => fs.existsSync(path.join(dir, f));
  return { ...r, dir, f: has('findings.json') ? json(path.join(dir, 'findings.json')) : null, u: has('unstable.json') ? json(path.join(dir, 'unstable.json')) : null, totals: has('diff.json') ? json(path.join(dir, 'diff.json')).totals.web : null };
}
const gaps = (r: { f: { coverage: { gaps: { reason: string }[] } } }) => r.f.coverage.gaps.map((g) => g.reason);
const ago = (m: number) => (k: number) => (k < 4 ? `${m + k} minutes ago` : '2 March');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'unstable-'));


const mapOf = (root: string, volatile: unknown, extra: Record<string, unknown> = {}) => { const p = path.join(root, `screens${n++}.json`); fs.writeFileSync(p, JSON.stringify({ screens: [{ id: 'orders' }], volatile, ...extra })); return p; };
const AGO = [{ textMatches: '^\\d+ (minutes|hours) ago$', reason: 'relative time written by the server' }];

test('a text that differs between two runs of one commit is a gap that fails, on either side; nothing is left out and a name is suggested', () => {
  const root = tmp();
  const b1 = writeRun(root, 'b1', [...top(), ...rows(ago(5))]), b2 = writeRun(root, 'b2', [...top(), ...rows(ago(6))]);
  const h1 = writeRun(root, 'h1', [...top('All orders'), ...rows(ago(9))]), h2 = writeRun(root, 'h2', [...top('All orders'), ...rows(ago(9))]);
  const r = cmp(root, b1, h1, b2, h2);
  assert.equal(r.code, 1, r.out); assert.ok(gaps(r).some((g) => /unstable: at 390x844-default-light, 4 difference\(s\) between the two runs of the base commit \(4 of them a text\)/.test(g)), gaps(r).join('|'));
  assert.equal(r.u.leftOut.length, 0); assert.equal(r.totals.changed, 5, 'the four texts and the title are all still compared');
  assert.deepEqual([...new Set(r.u.suggested.map((s: { volatile: { textMatches: string } }) => s.volatile.textMatches))], ['^\\d+ minutes ago$']); assert.match(r.out, /suggested volatile name/);
  // The head pair alone.
  const hd = cmp(root, b1, h1, null, writeRun(root, 'h3', [...top('All orders'), ...rows(ago(10))])); assert.equal(hd.code, 1, hd.out); assert.ok(gaps(hd).some((g) => /between the two runs of the head commit/.test(g)));
  // Two runs that agree: no gap, and the comparison is as without them.
  const same = cmp(root, b1, h1, writeRun(root, 'b3', [...top(), ...rows(ago(5))]), h2); assert.deepEqual(gaps(same), []); assert.match(same.out, /unstable: nothing differs between the two runs/);
});

// Found by a review of the unstable-content write-up and its corrections.
test('texts that share no words, a head run that shows an error text, a new row: none is excused', () => {
  const root = tmp(); const cell = (t: string) => [...top(), el('span', [220, 60, 150, 20], { text: t, sel: 'main > span.state' })];
  const paid = cmp(root, writeRun(root, 'b1', cell('Paid')), writeRun(root, 'h1', cell('Payment failed')), writeRun(root, 'b2', cell('Payment failed')), writeRun(root, 'h2', cell('Payment failed')));
  assert.equal(paid.code, 1, paid.out); assert.equal(paid.totals.changed, 1);
  const err = cmp(root, writeRun(root, 'c1', cell('5 minutes ago')), writeRun(root, 'c3', cell('9 minutes ago')), writeRun(root, 'c2', cell('5 minutes ago')), writeRun(root, 'c4', cell('Internal Server Error')));
  assert.equal(err.code, 1, err.out); assert.ok(gaps(err).some((g) => /head commit/.test(g)));
  const row = (ts: string[]) => [...top(), ...ts.map((t, i) => el('span', [220, 60 + i * 30, 150, 20], { text: t, sel: `main > span.when:nth-of-type(${i})` }))];
  const grew = cmp(root, writeRun(root, 'g1', row(['1 minutes ago'])), writeRun(root, 'g3', row(['1 minutes ago', 'Internal Server Error'])), writeRun(root, 'g2', row(['1 minutes ago'])), writeRun(root, 'g4', row(['1 minutes ago', '7 minutes ago'])));
  assert.equal(grew.code, 1, grew.out);
});

test('anything else that differs between two runs of one commit is a gap: a size, an element in one run only, a name, a style, the page', () => {
  const root = tmp(); const els = (b: El) => [...top(), ...rows(() => '2 March'), b]; const base = writeRun(root, 'b1', els(button())), head = writeRun(root, 'h1', els(button()));
  for (const [name, second, re] of [
    ['size', els(button([0, 1000, 60, 40])), /unstable: .*head commit/], ['name', els(button(undefined, { name: 'Pay now' })), /accessible name/],
    ['style', els(button(undefined, { style: { color: 'rgb(0, 0, 0)', fontSize: '22px' } })), /a style, its role or whether it is a control differs/],
    ['one run only', [...top(), ...rows(() => '2 March')], /in one of the two runs only/]] as const) {
    const r = cmp(root, base, head, null, writeRun(root, `s-${name}`, second as unknown[])); assert.equal(r.code, 1, `${name}: ${r.out}`); assert.ok(gaps(r).some((g) => re.test(g)), `${name}: ${gaps(r).join('|')}`); assert.equal(r.u.leftOut.length, 0); }
  const tall = path.join(root, 'b4'); writeRun(root, 'b4', els(button())); const cf = path.join(tall, 'captures', 'orders', 'c.json'); const c = json(cf); c.got.scrollHeight = 2400; fs.writeFileSync(cf, JSON.stringify(c));
  const pg = cmp(root, base, head, tall, null); assert.equal(pg.code, 1, pg.out); assert.ok(gaps(pg).some((g) => /the page itself differs/.test(g)));
});

test('a named element: its own text and its own accessible name are left out, in every pair of runs; everything else on it is compared', () => {
  const root = tmp(); const map = mapOf(root, AGO);
  const b1 = writeRun(root, 'b1', [...top(), ...rows(ago(5))]), b2 = writeRun(root, 'b2', [...top(), ...rows(ago(6))]);
  const h1 = writeRun(root, 'h1', [...top('All orders'), ...rows(ago(9))]), h2 = writeRun(root, 'h2', [...top('All orders'), ...rows(ago(10))]);
  const plain = cmp(root, b1, h1, null, null, ['--screens', map]);
  assert.equal(plain.code, 0, plain.out); assert.equal(plain.totals.changed, 1); assert.equal(plain.u.leftOut.length, 4); assert.match(plain.out, /volatile, not compared: the own text and accessible name of 4 element\(s\)/);
  const four = cmp(root, b1, h1, b2, h2, ['--screens', map]); assert.equal(four.code, 0, four.out); assert.deepEqual(gaps(four), []); assert.equal(four.totals.changed, 1);
  // Named for one screen works the same. A draft name does nothing.
  const per = path.join(root, 'per.json'); fs.writeFileSync(per, JSON.stringify({ screens: [{ id: 'orders', volatile: AGO }] })); assert.equal(cmp(root, b1, h1, b2, h2, ['--screens', per]).code, 0);
  const draft = cmp(root, b1, h1, b2, h2, ['--screens', mapOf(root, undefined, { volatileDraft: AGO })]); assert.equal(draft.code, 1, draft.out); assert.equal(draft.u.leftOut.length, 0);
  // The cell around a relative time carries it as its name: named by the same pattern, its name is left out too.
  const cells = (t: string, cellName = t) => [...top(), el('td', [200, 1000, 200, 30], { name: cellName, role: 'cell', sel: 'main > td.when' }), el('span', [220, 1005, 150, 20], { text: t, name: t, sel: 'main > td.when > span' })];
  const c = cmp(root, writeRun(root, 'c1', cells('2 hours ago')), writeRun(root, 'c3', cells('3 hours ago')), writeRun(root, 'c2', cells('3 hours ago')), writeRun(root, 'c4', cells('4 hours ago')), ['--screens', map]);
  assert.equal(c.code, 0, c.out); assert.equal(c.totals.changed, 0); assert.equal(c.u.leftOut.length, 2);
  // A named element that shrinks under the target size is still worsened; one that goes is still gone; a size that differs between two runs is still a gap.
  const pay = mapOf(root, [{ role: 'button', name: 'Pay', reason: 'test' }]), payEls = (b: El) => [...top(), ...rows(() => '2 March'), b];
  const p1 = writeRun(root, 'p1', payEls(button())), small = writeRun(root, 'p2', payEls(button([0, 1000, 10, 10])));
  const sm = cmp(root, p1, small, null, null, ['--screens', pay]); assert.equal(sm.code, 1, sm.out); assert.equal(sm.totals.worsened, 1);
  const gone = cmp(root, p1, writeRun(root, 'p3', [...top(), ...rows(() => '2 March')]), null, null, ['--screens', pay]); assert.equal(gone.code, 1, gone.out);
  const jit = cmp(root, p1, writeRun(root, 'p4', payEls(button())), writeRun(root, 'p5', payEls(button([0, 1000, 90, 40]))), null, ['--screens', pay]); assert.equal(jit.code, 1, jit.out);
});

test('nothing is left out on an element nobody named (found by a review of the unstable-content write-up and its corrections): a name that repeats a volatile text elsewhere, a container named only by selector', () => {
  const root = tmp();
  // An unrelated icon button renamed with the same two values as a volatile text.
  const page = (t: string, icon: string) => [...top(), el('span', [220, 60, 150, 20], { text: t, sel: 'main > span.when' }), el('button', [0, 1000, 44, 44], { name: icon, role: 'button', interactive: true, sel: 'main > button.icon' })];
  const bySel = mapOf(root, [{ selectorContains: 'span.when', reason: 'relative time' }]);
  const r = cmp(root, writeRun(root, 'b1', page('2 hours ago', '2 hours ago')), writeRun(root, 'h1', page('3 hours ago', '3 hours ago')), null, null, ['--screens', bySel]);
  assert.equal(r.totals.changed, 1, r.out); assert.deepEqual(json(path.join(r.dir, 'diff.json')).captures[0].elements[0].changes.map((c: { measure: string }) => c.measure), ['name']);
  // The same with second runs and no map: the text is a gap, the button's name is listed.
  const two = cmp(root, writeRun(root, 'b2', page('2 hours ago', '2 hours ago')), writeRun(root, 'h2', page('3 hours ago', '3 hours ago')), writeRun(root, 'b3', page('3 hours ago', '2 hours ago')), null);
  assert.equal(two.code, 1, two.out); assert.equal(two.totals.changed, 2);
  // A covered cell named by the time inside it, uncovered after the change with a new error on it. Only the span is named: the error is new, not "revealed".
  const covered = { cut: 0, out: 0, covered: 5, by: 'body > div.sheet' };
  const cells = (t: string, seen?: unknown) => [...top(), el('td', [200, 1000, 200, 30], { name: t, role: 'cell', sel: 'main > td.when', ...(seen ? { seen } : {}) }), el('span', [220, 1005, 150, 20], { text: t, sel: 'main > td.when > span', ...(seen ? { seen } : {}) })];
  const err = finding('low-contrast', '[cell] "3 hours ago"', [200, 1000, 200, 30]);
  const span = mapOf(root, [{ selectorContains: 'td.when > span', reason: 'relative time' }]);
  const cv = cmp(root, writeRun(root, 'v1', cells('2 hours ago', covered)), writeRun(root, 'v2', cells('3 hours ago'), [err]), null, null, ['--screens', span]);
  assert.equal(cv.code, 1, cv.out); assert.deepEqual([cv.f.verdict.newErrors, cv.f.verdict.revealedFaults || 0], [1, 0]);
  // With the cell named too, it is still never "revealed".
  const both = cmp(root, writeRun(root, 'v3', cells('2 hours ago', covered)), writeRun(root, 'v4', cells('3 hours ago'), [err]), null, null, ['--screens', mapOf(root, [{ textMatches: '^\\d+ hours ago$', reason: 'relative time' }])]);
  assert.equal(both.code, 1, both.out); assert.deepEqual([both.f.verdict.newErrors, both.f.verdict.revealedFaults || 0], [1, 0]);
});

test('a volatile name must match before and after; a field the tool does not know, a missing reason and a reason left as suggested are refused', () => {
  const root = tmp(); const cell = (t: string) => [...top(), el('span', [220, 60, 150, 20], { text: t, sel: 'main > span.when' })];
  for (const [a, b] of [['5 minutes ago', 'NaN minutes ago'], ['Paid in full', '0 minutes ago']]) { const r = cmp(root, writeRun(root, `a${n}`, cell(a)), writeRun(root, `b${n}`, cell(b)), null, null, ['--screens', mapOf(root, AGO)]); assert.equal(r.totals.changed, 1, `${a} -> ${b}`); assert.equal(r.u?.leftOut?.length || 0, 0); }
  const base = writeRun(root, 'x1', cell('5 minutes ago')), head = writeRun(root, 'x2', cell('6 minutes ago'));
  for (const bad of [[{ testid: 'when', reason: 'x' }], [{ selector: 'span', textMatches: 'ago', reason: 'x' }], [{ textMatches: 'ago', reason: 'FILL IN: why' }], [{ textMatches: 'ago', reason: 'NEEDS APPROVAL: suggested' }], [{ textMatches: 'ago' }], [{ reason: 'names nothing' }], [{ textMatches: '(', reason: 'x' }]]) assert.equal(cmp(root, base, head, null, null, ['--screens', mapOf(root, bad)]).code, 2, JSON.stringify(bad));
});

test('the share of a screen named volatile is printed; the screens of this test that are over half are flagged as too broad and fail only with --strict', () => {
  const root = tmp(); const b = writeRun(root, 'b1', [...top(), ...rows(ago(5))]), h = writeRun(root, 'h1', [...top(), ...rows(ago(9))]);
  const few = cmp(root, b, h, null, null, ['--screens', mapOf(root, AGO)]); assert.equal(few.code, 0); assert.match(few.out, /largest share of one screen's elements with a text or a volatile name: 6\.6% \(orders 390x844-default-light\)/); assert.doesNotMatch(few.out, /too broad/);
  const wide = mapOf(root, [{ tag: 'span', reason: 'too wide' }]);
  const flagged = cmp(root, b, h, null, null, ['--screens', wide]); assert.equal(flagged.code, 0, flagged.out); assert.match(flagged.out, /flag: orders: too broad: at 390x844-default-light, 60 of the 61 elements with a text or a volatile name \(98%\) are named volatile, more than 50%.*\(fails with --strict\)/); assert.equal(flagged.u.tooBroad.length, 1);
  const strict = cmp(root, b, h, null, null, ['--screens', wide, '--strict']); assert.equal(strict.code, 1, strict.out); assert.ok(gaps(strict).some((g) => /too broad/.test(g)));
});

test('suggestions: a text that changed between base and head in its digits only is offered; a bare number is not; a suggestion pasted as it stands is refused', () => {
  const root = tmp(); const badge = (t: string, u: string) => [...top(), el('span', [0, 60, 20, 20], { text: t, sel: 'main > span.badge' }), el('span', [220, 60, 150, 20], { text: u, sel: 'main > span.when' })];
  const base = writeRun(root, 's1', badge('5', '2 hours ago')), head = writeRun(root, 's2', badge('6', '3 hours ago'));
  const s = cmp(root, base, head, null, null); assert.equal(s.code, 0); assert.equal(s.totals.changed, 2, 'a suggestion takes nothing out');
  assert.deepEqual(s.u.suggested.map((x: { volatile: { textMatches: string }; seen: string }) => [x.volatile.textMatches, x.seen]), [['^\\d+ hours ago$', 'between base and head, in the digits only']]);
  assert.equal(cmp(root, base, head, null, null, ['--screens', mapOf(root, s.u.suggested.map((x: { volatile: unknown }) => x.volatile))]).code, 2);
  assert.equal(run(['compare', '--base', base, '--head', head, '--findings-only', '--base-repeat', base, '--out', path.join(root, 'fo')]).code, 2);
  const miss = run(['compare', '--base', base, '--head', head, '--base-repeat', path.join(root, 'nowhere'), '--out', path.join(root, 'ms')]); assert.equal(miss.code, 2); assert.match(miss.out, /is not there/);
});

test('a finding that one run of a commit reports and the other does not is a gap; no finding is set aside', () => {
  const root = tmp(); const els = [...top(), ...rows(() => '2 March'), button()];
  const err = finding('overlap', '"Pay"', [0, 1000, 120, 40]);
  const b1 = writeRun(root, 'b1', els), b2 = writeRun(root, 'b2', els, [err]);
  const h1 = writeRun(root, 'h1', els, [err]), h2 = writeRun(root, 'h2', els, [err]);
  const r = cmp(root, b1, h1, b2, h2);
  assert.equal(r.code, 1, r.out); assert.equal(r.f.verdict.newErrors, 1, 'the new error is still counted');
  assert.ok(gaps(r).some((g) => /unstable findings: the two runs of the base commit do not report the same findings; 1 are in one of them only/.test(g)), gaps(r).join(' | '));
  // A warning in one head run only: a gap as well.
  const warn = finding('cramped', '"Pay"', [0, 1000, 120, 40], 'warning');
  const w = cmp(root, b1, writeRun(root, 'h3', els, [warn]), writeRun(root, 'b3', els), writeRun(root, 'h4', els));
  assert.equal(w.code, 1, w.out); assert.ok(gaps(w).some((g) => /two runs of the head commit do not report the same findings/.test(g)));
  // Both runs of each commit agree: no gap.
  const ok = cmp(root, b2, h1, writeRun(root, 'b4', els, [err]), h2); assert.equal(ok.code, 0, ok.out); assert.deepEqual(gaps(ok), []);
});

test('a second run that is the other side of the comparison, the same run, made with other settings, or without its findings is refused with a gap', () => {
  const root = tmp(); const els = [...top(), ...rows(() => '2 March'), button()], broken = [...top(), ...rows(() => '2 March'), button([0, 1000, 10, 10])];
  const b1 = writeRun(root, 'b1', els), h1 = writeRun(root, 'h1', broken);
  const other = writeRun(root, 'other', els, [], { thresholds: { touchTargetPx: 44 } }); writeRun(root, 'bare', els, [], { noFindings: true });
  const cases: [string, string | null, string | null, RegExp][] = [
    ['the head run as the second base run', h1, null, /second run given for the base commit is the head run itself/],
    ['the base run as its own second run', b1, null, /is the base run itself, not a second run/],
    ['the base run as the second head run', null, b1, /second run given for the head commit is the base run itself/],
    ['other settings', other, null, /other checkers, thresholds or clock/],
    ['no findings.json', path.join(root, 'bare'), null, /has no findings\.json: it was not used/],
  ];
  for (const [name, b2, h2, why] of cases) { const r = cmp(root, b1, h1, b2, h2);
    assert.equal(r.code, 1, `${name}: ${r.out}`); assert.ok(gaps(r).some((g) => why.test(g)), `${name}: ${gaps(r).join(' | ')}`); assert.equal(r.totals.worsened, 1, name); assert.equal(r.u.leftOut.length, 0, name); }
  // A flag with no value is a usage error.
  const bad = run(['compare', '--base', b1, '--head', h1, '--base-repeat', '--out', path.join(root, 'bad')]); assert.equal(bad.code, 2, bad.out);
});

// ---- Found by a review of the cut-back unstable-content rule ----
test('test holes: a capture missing in a second run, a second run with no captures or other clock settings, and volatile elements that went', () => {
  const root = tmp(); const els = [...top(), ...rows(() => '2 March'), button()];
  const b1 = writeRun(root, 'b1', els), h1 = writeRun(root, 'h1', els);
  const b2 = writeRun(root, 'b2', els); fs.rmSync(path.join(root, 'b2', 'captures', 'orders', 'c.json')); fs.mkdirSync(path.join(root, 'b2', 'captures', 'other'), { recursive: true });
  fs.writeFileSync(path.join(root, 'b2', 'captures', 'other', 'c.json'), JSON.stringify({ schema: 'capture/0.2', client: 'web', screen: { id: 'other', state: 'default' }, conditions: cond, got, elements: els }));
  const noCap = cmp(root, b1, h1, path.join(root, 'b2'), null); assert.equal(noCap.code, 1, noCap.out); assert.ok(gaps(noCap).some((g) => /no capture at 390x844-default-light in the second run of the base commit/.test(g)));
  const b3 = writeRun(root, 'b3', els); fs.rmSync(path.join(root, 'b3', 'captures'), { recursive: true });
  const none = cmp(root, b1, h1, path.join(root, 'b3'), null); assert.equal(none.code, 1, none.out); assert.ok(gaps(none).some((g) => /has no saved captures/.test(g)));
  const b4 = writeRun(root, 'b4', els); const ff = path.join(root, 'b4', 'findings.json'); const f = json(ff); f.run.repeat = { seed: 7 }; fs.writeFileSync(ff, JSON.stringify(f));
  const clock = cmp(root, b1, h1, path.join(root, 'b4'), null); assert.equal(clock.code, 1, clock.out); assert.ok(gaps(clock).some((g) => /clock, seed and network settings/.test(g)));
});


// ---- The blocker of a review of the volatile-name design, and its test hole ----
test('the share counts every named element, whether it has a text before, after or neither (found by a review of the volatile-name design)', () => {
  const root = tmp(); const wide = mapOf(root, [{ role: 'button', reason: 'too wide' }]);
  const btns = (text: (k: number) => string | undefined, name?: (k: number) => string) => [...top(), ...Array.from({ length: 40 }, (_, k) => el('button', [0, 60 + k * 30, 100, 24], { role: 'button', interactive: true, sel: `main > button:nth-of-type(${k})`, ...(text(k) === undefined ? {} : { text: text(k) }), ...(name ? { name: name(k) } : {}) }))];
  const full = writeRun(root, 'full', btns((k) => `Go ${k}`));
  // 40 buttons emptied; 40 filled; 40 with a name only, renamed. Each printed 0% before.
  for (const [name, base, head] of [['emptied', full, writeRun(root, 'empty', btns(() => ''))], ['filled', writeRun(root, 'empty2', btns(() => '')), writeRun(root, 'full2', btns((k) => `Go ${k}`))],
    ['renamed', writeRun(root, 'n1', btns(() => undefined, (k) => `Open ${k}`)), writeRun(root, 'n2', btns(() => undefined, (k) => `Close ${k}`))]] as const) {
    const r = cmp(root, base, head, null, null, ['--screens', wide]); assert.equal(r.code, 0, name + r.out);
    assert.match(r.out, /flag: orders: too broad: at 390x844-default-light, 40 of the 41 elements with a text or a volatile name \(98%\)/, name + r.out); assert.equal(r.u.byCapture[0].share, 0.976, name);
    const st = cmp(root, base, head, null, null, ['--screens', wide, '--strict']); assert.equal(st.code, 1, name + st.out); assert.ok(gaps(st).some((g) => /too broad/.test(g)), name);
  }
});

test('verify with a screen map, a second run and --strict (a review of the volatile-name design: no test ran verify with the rule)', () => {
  const root = tmp(); const map = mapOf(root, AGO), wide = mapOf(root, [{ tag: 'span', reason: 'too wide' }]);
  const page = (when: (k: number) => string, b: El = button()) => [...top(), ...rows(when), b];
  const b1 = writeRun(root, 'b1', page(ago(5))), b2 = writeRun(root, 'b2', page(ago(6)));
  const h1 = writeRun(root, 'h1', page(ago(9), button([0, 1000, 100, 40]))), h2 = writeRun(root, 'h2', page(ago(10), button([0, 1000, 100, 40])));
  const expect = path.join(root, 'expect.json'); fs.writeFileSync(expect, JSON.stringify({ schema: 'expect/0.2', summary: 'The pay button is narrower.', changes: [{ id: 'pay', element: { role: 'button', name: 'Pay' }, change: 'size', direction: 'smaller' }] }));
  let k = 0; const v = (base: string, head: string, extra: string[]) => { const out = path.join(root, `v${k++}`); const r = run(['verify', '--expect', expect, '--base', base, '--head', head, '--out', out, ...extra]);
    const f = fs.existsSync(path.join(out, 'verify.json')) ? json(path.join(out, 'verify.json')) : null; return { ...r, f, u: fs.existsSync(path.join(out, 'unstable.json')) ? json(path.join(out, 'unstable.json')) : null }; };
  const side = (r: { f: { differences: { sort: string }[] } }) => r.f.differences.filter((d) => d.sort === 'side-effect').length;
  // No map: the four relative times are side effects. With the map they are not compared, and the line is met either way.
  const none = v(b1, h1, []); assert.equal(none.f.expectations[0].result, 'as-asked', none.out); assert.equal(side(none), 4);
  const named = v(b1, h1, ['--screens', map]); assert.equal(named.code, 0, named.out); assert.equal(named.f.pass, true); assert.equal(side(named), 0); assert.equal(named.f.unstable.volatile, 4); assert.match(named.out, /volatile, not compared/);
  // A second run of each commit. With the map the runs agree. Without it the times are a gap, and verify fails.
  const four = v(b1, h1, ['--screens', map, '--base-repeat', b2, '--head-repeat', h2]); assert.equal(four.code, 0, four.out); assert.deepEqual(four.f.gaps, []);
  const bare = v(b1, h1, ['--base-repeat', b2, '--head-repeat', h2]); assert.equal(bare.code, 1, bare.out); assert.equal(bare.f.pass, false); assert.ok(bare.f.gaps.some((g: { reason: string }) => /^unstable: .*between the two runs of the base commit/.test(g.reason)));
  assert.ok(bare.f.gaps.some((g: { reason: string }) => /of the head commit/.test(g.reason))); assert.equal(bare.f.expectations[0].result, 'as-asked'); assert.ok(bare.u.suggested.some((x: { seen: string }) => x.seen === 'between two runs of one commit'));
  // The map does not excuse anything else: a second run whose button has another width is a gap.
  const jit = v(b1, h1, ['--screens', map, '--base-repeat', writeRun(root, 'b3', page(ago(6), button([0, 1000, 118, 40])))]); assert.equal(jit.code, 1, jit.out); assert.ok(jit.f.gaps.some((g: { reason: string }) => /^unstable/.test(g.reason)));
  // A name that is too wide: flagged, and a failure only with --strict.
  const flagged = v(b1, h1, ['--screens', wide]); assert.equal(flagged.code, 0, flagged.out); assert.match(flagged.out, /flag: orders: too broad/);
  const strict = v(b1, h1, ['--screens', wide, '--strict']); assert.equal(strict.code, 1, strict.out); assert.equal(strict.f.pass, false); assert.ok(strict.f.gaps.some((g: { reason: string }) => /too broad/.test(g.reason)));
  // A new error on a named element still fails verify.
  const bad = writeRun(root, 'h3', page(ago(9), button([0, 1000, 100, 40])), [finding('overlap', '"7 minutes ago"', [220, 60, 150, 20])]);
  const err = v(b1, bad, ['--screens', map]); assert.equal(err.code, 1, err.out); assert.equal(err.f.pass, false);
});

// Finding 4 of the review of the share count and finding matching.
test('the share is counted over the smaller side, and in these cases plain texts that make one side the larger do not lower it', () => {
  const root = tmp(); const wide = mapOf(root, [{ role: 'button', reason: 'too wide' }]);
  const notes = (m: number) => Array.from({ length: m }, (_, k) => el('p', [120, 60 + k * 30, 200, 24], { text: `Note ${k}`, sel: `main > p:nth-of-type(${k})` }));
  const btns = (text: (k: number) => string) => Array.from({ length: 40 }, (_, k) => el('button', [0, 60 + k * 30, 100, 24], { role: 'button', interactive: true, sel: `main > button:nth-of-type(${k})`, ...(text(k) ? { text: text(k) } : {}) }));
  const pay = (k: number) => `Pay ${k}`, pya = (k: number) => `${k < 15 ? 'Pya' : 'Pay'} ${k}`;
  // 40 named buttons, 15 of them with another text, and 60 plain texts on one side only. The first two printed 39.6% and passed --strict.
  for (const [name, base, head] of [['60 texts added', [...top(), ...btns(pay)], [...top(), ...btns(pya), ...notes(60)]], ['60 texts removed', [...top(), ...btns(pay), ...notes(60)], [...top(), ...btns(pya)]],
    ['no other text', [...top(), ...btns(pay)], [...top(), ...btns(pya)]],
    // The texts come before the buttons, so a button's number differs between the two sides; the buttons have no text before.
    ['60 texts added in front, buttons filled', [...top(), ...btns(() => '')], [...top(), ...notes(60), ...btns(pya)]], ['60 texts removed in front, buttons emptied', [...top(), ...notes(60), ...btns(pay)], [...top(), ...btns(() => '')]]] as const) {
    const b = writeRun(root, `b${n++}`, base), h = writeRun(root, `h${n++}`, head);
    const r = cmp(root, b, h, null, null, ['--screens', wide]); assert.equal(r.code, 0, name + r.out);
    assert.deepEqual(r.u.byCapture.map((c: { volatile: number; of: number; share: number; tooBroad: boolean }) => [c.volatile, c.of, c.share, c.tooBroad]), [[40, 41, 0.976, true]], name);
    assert.match(r.out, /flag: orders: too broad: at 390x844-default-light, 40 of the 41 elements with a text or a volatile name \(98%\) are named volatile, more than 50%/, name + r.out);
    assert.match(r.out, /largest share of one screen's elements with a text or a volatile name: 97\.6% \(orders 390x844-default-light\)/, name + r.out);
    const st = cmp(root, b, h, null, null, ['--screens', wide, '--strict']); assert.equal(st.code, 1, name + st.out); assert.ok(gaps(st).some((g) => /too broad/.test(g)), name);
  }
  // Exactly half is not flagged: 40 named of 80 on both sides.
  const half = cmp(root, writeRun(root, 'hb', [...top(), ...btns(pay), ...notes(39)]), writeRun(root, 'hh', [...top(), ...btns(pya), ...notes(39)]), null, null, ['--screens', wide, '--strict']);
  assert.equal(half.code, 0, half.out); assert.deepEqual([half.u.byCapture[0].of, half.u.byCapture[0].share, half.u.byCapture[0].tooBroad], [80, 0.5, false]);
  // Unequal sides, 38 notes before and 45 after: the share is counted over the smaller side, 79, and the screen is flagged.
  const lop = cmp(root, writeRun(root, 'lb', [...top(), ...btns(pay), ...notes(38)]), writeRun(root, 'lh', [...top(), ...btns(pya), ...notes(45)]), null, null, ['--screens', wide, '--strict']);
  assert.equal(lop.code, 1, lop.out); assert.deepEqual([lop.u.byCapture[0].of, lop.u.byCapture[0].tooBroad], [79, true]);
});

// Finding 7 of the review of the share count and finding matching.
test('every line says what the share is counted over: elements with a text or a volatile name', () => {
  const root = tmp(); const b = writeRun(root, 'b1', [...top(), ...rows(ago(5))]), h = writeRun(root, 'h1', [...top(), ...rows(ago(9))]);
  const r = cmp(root, b, h, null, null, ['--screens', mapOf(root, [{ tag: 'span', reason: 'too wide' }])]);
  const lines = r.out.split('\n').filter((l) => /share|too broad/.test(l)); assert.equal(lines.length, 2, r.out);
  for (const l of lines) assert.match(l, /elements with a text or a volatile name/, l);
  assert.match(r.u.tooBroad[0].reason, /60 of the 61 elements with a text or a volatile name/);
  // Two captures of the screen with different shares: the line prints the largest.
  const two = (name: string, when: (k: number) => string) => { const f = writeRun(root, name, [...top(), ...rows(when)]); const wideCond = { ...cond, width: 768, height: 1024 };
    fs.writeFileSync(path.join(path.dirname(f), 'captures', 'orders', 'c2.json'), JSON.stringify({ schema: 'capture/0.2', client: 'web', screen: { id: 'orders', state: 'default' }, conditions: wideCond, got: { ...got, innerWidth: 768, clientWidth: 768, scrollWidth: 768 }, elements: [...top(), ...rows(when, 8)] })); return f; };
  const both = cmp(root, two('b2', ago(5)), two('h2', ago(9)), null, null, ['--screens', mapOf(root, AGO)]);
  assert.deepEqual(both.u.byCapture.map((c: { at: string; volatile: number; of: number; share: number }) => [c.at, c.volatile, c.of, c.share]).sort(), [['390x844-default-light', 4, 61, 0.066], ['768x1024-default-light', 4, 17, 0.235]], both.out);
  assert.match(both.out, /largest share of one screen's elements with a text or a volatile name: 23\.5% \(orders 768x1024-default-light\)/, both.out);
  const help = run(['help']).out.replace(/\s+/g, ' '); assert.match(help, /elements with a text or a volatile name/); assert.doesNotMatch(help, /Named text over half/);
});

// From a review of part-finding matching and the share.
test('a limit that stands: counted over the smaller side, a screen with few texts on one side is flagged though little of the other side is named', () => {
  const root = tmp(); const wide = mapOf(root, [{ role: 'button', reason: 'too wide' }]);
  const btns = (word: string) => Array.from({ length: 3 }, (_, k) => el('button', [0, 60 + k * 30, 100, 24], { role: 'button', interactive: true, sel: `main > button:nth-of-type(${k})`, text: `${word} ${k}` }));
  const notes = Array.from({ length: 97 }, (_, k) => el('p', [120, 60 + k * 30, 200, 24], { text: `Note ${k}`, sel: `main > p:nth-of-type(${k})` }));
  // Before: 3 named buttons and the title. After: the same and 97 new texts. 3 of 4 (75%), not 3 of 101 (3%).
  const b = writeRun(root, 'b', [...top(), ...btns('Go')]), h = writeRun(root, 'h', [...top(), ...btns('Went'), ...notes]);
  const r = cmp(root, b, h, null, null, ['--screens', wide]); assert.equal(r.code, 0, r.out);
  assert.deepEqual([r.u.byCapture[0].volatile, r.u.byCapture[0].of, r.u.byCapture[0].share, r.u.byCapture[0].tooBroad], [3, 4, 0.75, true]);
  // It fails only with --strict.
  assert.equal(cmp(root, b, h, null, null, ['--screens', wide, '--strict']).code, 1);
});

// Found by a review of the sentences about the share. A plain text with the tag of a named element, standing before it, is paired with it.
test('a plain text that takes the pair of a named element does not lower the share, so --strict cannot be dodged with it', () => {
  const root = tmp(); const map = mapOf(root, AGO);
  // 30 rows: a time, and a button that has a name and no text, so that the screen is not taken for a replaced one. The first `notes` rows have a plain text before the time.
  const page = (when: (k: number) => string, notes = 0) => [...top(), ...Array.from({ length: 30 }, (_, k) => [
    ...(k < notes ? [el('span', [0, 60 + k * 30, 200, 20], { text: 'Late', sel: `main > span.note:nth-of-type(${k})` })] : []),
    el('span', [220, 60 + k * 30, 100, 20], { text: when(k), sel: `main > span.when:nth-of-type(${k})` }),
    el('button', [340, 60 + k * 30, 30, 24], { role: 'button', interactive: true, name: `Open order ${k}`, sel: `main > button:nth-of-type(${k})` })]).flat()];
  const time = (m: number) => (k: number) => `${m + k} minutes ago`;
  const before = page(time(5));
  for (const added of [1, 15, 30]) {
    const after = page(time(105), added);
    // The texts are on the larger side, whichever run that is.
    for (const [name, base, head] of [['added', before, after], ['removed', after, before]] as const) {
      const at = `${added} texts ${name}`; const b = writeRun(root, `b${n++}`, base), h = writeRun(root, `h${n++}`, head);
      const r = cmp(root, b, h, null, null, ['--screens', map]); assert.equal(r.code, 0, `${at}: ${r.out}`);
      assert.match(r.out, /largest share of one screen's elements with a text or a volatile name: 96\.8% \(orders 390x844-default-light\)/, `${at}: ${r.out}`);
      assert.match(r.out, /flag: orders: too broad: at 390x844-default-light, 30 of the 31 elements with a text or a volatile name \(97%\)/, `${at}: ${r.out}`);
      assert.deepEqual([r.u.byCapture[0].volatile, r.u.byCapture[0].of], [30, 31], at);
      // The share counts names; what is left out still needs a name on both sides of the pair.
      assert.equal(r.u.leftOut.length, 30 - added, at);
      const strict = cmp(root, b, h, null, null, ['--screens', map, '--strict']); assert.equal(strict.code, 1, `${at}: ${strict.out}`); assert.ok(gaps(strict).some((g) => /too broad/.test(g)), at);
    }
  }
  // Names that match on one side only leave nothing out, so there is no share: the times became dates.
  const dates = page((k) => `${k + 1} March`);
  const none = cmp(root, writeRun(root, 'one', before), writeRun(root, 'other', dates), null, null, ['--screens', map, '--strict']);
  assert.equal(none.code, 0, none.out); assert.doesNotMatch(none.out, /share|too broad/);
});
