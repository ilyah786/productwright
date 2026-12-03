// Regressions that must fail compare and verify, and the nearby cases that must still pass.
// Made-up captures run through the same functions the commands use. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diffCaptures, captureKey } from '../src/diff.ts';
import { compareFiles } from '../src/compare.ts';
import { verify } from '../src/verify.ts';
import type { ExpectFile } from '../src/verify.ts';

const cond = { width: 390, height: 844, text: 'default', theme: 'light' };
const got = { innerWidth: 390, innerHeight: 844, clientWidth: 390, scrollWidth: 390, scrollHeight: 1600 };
const cap = (elements: unknown[], client = 'web') => ({ schema: 'capture/0.2', client, screen: { id: 'pay', state: 'default' }, conditions: cond, got, elements });
const el = (tag: string, box: number[], o: Record<string, unknown> = {}) => ({ sel: `main > ${tag}:nth-of-type(${box[1]})`, tag, depth: 1, box, style: { color: 'rgb(0, 0, 0)', fontSize: '14px' }, ...o });
const file = (findings: unknown[], at: string) => ({ schema: 'findings/0.3', tool: { name: 't', version: '0' }, run: { startedAt: at, checkers: [{ id: 'c', version: '1' }], thresholds: {}, repeat: {}, largestTextPx: 24 }, coverage: { selected: ['pay'], checked: ['pay'], gaps: [] }, verdict: {}, findings });
const finding = (rule: string, kind: string, box: number[]) => ({ id: rule + box.join(), client: 'web', status: 'not-compared', screen: 'pay', state: 'default', conditions: cond, element: { selector: 'q', anchor: rule, box }, rule: { id: rule, checker: 'c', kind }, severity: 'error', checkerSeverity: 'error', message: rule });
// Every case has the same asked change: a notice line appears under the heading.
const expect: ExpectFile = { schema: 'expect/0.1', summary: 'A notice appears under the heading.', changes: [{ id: 'notice', element: { text: 'Notice' }, change: 'appears' }] };
const top = [el('div', [0, 0, 390, 1600], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: 'Checkout' })];
const notice = el('p', [0, 40, 390, 20], { text: 'Notice' });
const btn = (text: string, box: number[], o: Record<string, unknown> = {}) => el('button', box, { text, interactive: true, role: 'button', ...o });

function both(base: unknown[], head: unknown[], baseFindings: unknown[] = [], headFindings: unknown[] = []) {
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
  const out = compareFiles(file(headFindings, 'h') as never, file(baseFindings, 'b') as never, pairings as never);
  const v = verify(expect, out, pairings as never, null, {});
  return { p, out, v, web: v.byClient.web };
}

test('a control that went fails both commands; a control that changed places does not', () => {
  const gone = both([...top, btn('Save', [0, 130, 200, 40])], [...top, notice]);
  assert.equal(gone.out.verdict.goneControls, 1); assert.equal(gone.out.verdict.pass, false);
  assert.equal(gone.web.sideEffectErrors, 1); assert.equal(gone.v.pass, false);
  // The same two buttons in the other order: read as gone and appeared, and not a control that went.
  const swapped = both([...top, btn('Back', [0, 130, 200, 40]), btn('Save', [0, 180, 200, 40])], [...top, notice, btn('Save', [0, 150, 200, 40]), btn('Back', [0, 200, 200, 40])]);
  assert.equal(swapped.out.verdict.goneControls, 0);
  // Asked to go: as asked.
  const p = diffCaptures(cap([...top, btn('Save', [0, 130, 200, 40])]) as never, cap([...top]) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
  const v = verify({ schema: 'expect/0.1', summary: 'Save is removed.', changes: [{ id: 'no-save', element: { name: 'Save' }, change: 'goes' }] }, file([], 'h') as never, pairings as never, null, {});
  assert.equal(v.pass, true); assert.equal(v.byClient.web.asAsked, 1);
});

test('a button that loses its label got worse', () => {
  const r = both([...top, btn('Save', [0, 130, 200, 40])], [...top, notice, el('button', [0, 150, 200, 40], { interactive: true, role: 'button' })]);
  const e = r.p.diff.elements.find((x) => x.tag === 'button')!;
  assert.equal(e.verdict, 'worsened'); assert.ok(e.changes.some((c) => c.measure === 'name' && c.direction === 'worse'));
  assert.equal(r.out.verdict.pass, false); assert.equal(r.v.pass, false);
});

test('covered changes hands only point for point and under the same element', () => {
  const row = (text: string, y: number, seen?: unknown) => el('span', [0, y, 200, 20], { text, ...(seen ? { seen } : {}) });
  // The row under the fixed bar is now the next row: the same bar, the same number of points. Not worse.
  const same = both([...top, row('Row 1', 100, { cut: 0, out: 0, covered: 2, by: 'body > header.bar' }), row('Row 2', 130)],
    [...top, notice, row('Row 1', 120), row('Row 2', 150, { cut: 0, out: 0, covered: 2, by: 'body > header.bar' })]);
  assert.equal(same.out.verdict.worsened, 0);
  // One point freed on a help text does not pay for a button covered at all five points by something else.
  const other = both([...top, row('Help', 100, { cut: 0, out: 0, covered: 1, by: 'main > i.badge' }), btn('Pay now', [0, 130, 200, 40])],
    [...top, notice, row('Help', 120), btn('Pay now', [0, 150, 200, 40], { seen: { cut: 0, out: 0, covered: 5, by: 'body > div.cookie-bar' } })],
    [], [finding('occlusion', 'layout', [0, 150, 200, 40])]);
  assert.equal(other.out.verdict.worsened, 1); assert.equal(other.out.findings[0].status, 'new'); assert.equal(other.v.pass, false);
  // The same number of points, under another element: worse.
  const swap = both([...top, row('Row 1', 100, { cut: 0, out: 0, covered: 2, by: 'body > header.bar' }), row('Row 2', 130)],
    [...top, notice, row('Row 1', 120), row('Row 2', 150, { cut: 0, out: 0, covered: 2, by: 'body > div.cookie-bar' })]);
  assert.equal(swap.out.verdict.worsened, 1);
  // The same bar, and more points than were freed: worse.
  const more = both([...top, row('Row 1', 100, { cut: 0, out: 0, covered: 1, by: 'body > header.bar' }), row('Row 2', 130)],
    [...top, notice, row('Row 1', 120), row('Row 2', 150, { cut: 0, out: 0, covered: 5, by: 'body > header.bar' })]);
  assert.equal(more.out.verdict.worsened, 1);
});

test('a new error on a moved element is excused only when the element crossed the edge of the window', () => {
  // Fully in view before and after: what the checker newly says is new.
  const inView = both([...top, el('span', [0, 100, 200, 20], { text: 'Total' }), btn('Pay now', [0, 130, 200, 40])],
    [...top, notice, el('span', [0, 120, 200, 20], { text: 'Total' }), btn('Pay now', [0, 150, 200, 40])], [], [finding('element-overlap', 'layout', [0, 150, 200, 40])]);
  assert.equal(inView.p.diff.elements.find((x) => x.tag === 'button')!.verdict, 'moved');
  assert.equal(inView.out.findings[0].status, 'new'); assert.equal(inView.out.verdict.pass, false); assert.equal(inView.v.pass, false);
  // Below the fold before, half in the window after: excused.
  const crossed = both([...top, el('span', [0, 820, 200, 20], { text: 'Total' }), btn('Pay now', [0, 850, 200, 40])],
    [...top, notice, el('span', [0, 790, 200, 20], { text: 'Total' }), btn('Pay now', [0, 820, 200, 40])], [], [finding('occlusion', 'layout', [0, 820, 200, 40])]);
  assert.equal(crossed.out.findings[0].status, 'present'); assert.equal(crossed.out.findings[0].matched, 'moved');
});

test('an element pushed past the left edge of the page got worse', () => {
  const r = both([...top, el('span', [10, 100, 200, 20], { text: 'Balance' }), el('span', [10, 130, 200, 20], { text: '1,200.00' })],
    [...top, notice, el('span', [-190, 100, 200, 20], { text: 'Balance' }), el('span', [-190, 130, 200, 20], { text: '1,200.00' })]);
  assert.equal(r.out.verdict.worsened, 2); assert.equal(r.web.sideEffectErrors, 2);
});

test('a finding on a box shared by a wrapper and its text is placed on the text', () => {
  const pair = (c: number) => [el('div', [0, 100, 30, 16], { sel: 'main > div.cell' }), el('span', [0, 100, 30, 16], { sel: 'main > div.cell > span', depth: 2, text: '0.00', contrast: c })];
  const r = both([...top, ...pair(4.28)], [...top, ...pair(1.19)], [finding('contrast', 'contrast', [0, 100, 30, 16])], [finding('contrast', 'contrast', [0, 100, 30, 16])]);
  assert.equal(r.out.findings[0].status, 'new');   // the base has the same finding, and the measured contrast got worse
  const still = both([...top, ...pair(1.19)], [...top, ...pair(1.19)], [finding('contrast', 'contrast', [0, 100, 30, 16])], [finding('contrast', 'contrast', [0, 100, 30, 16])]);
  assert.equal(still.out.findings[0].status, 'present');
});

test('verify: only an element that moved is a consequence; a fade, a shrunk button and a colour change nobody named are side effects', () => {
  const fade = both([...top, btn('Save', [0, 130, 200, 40])], [...top, notice, btn('Save', [0, 150, 200, 40], { style: { color: 'rgb(0, 0, 0)', fontSize: '14px', opacity: '0.45' } })]);
  assert.equal(fade.web.consequences, 0); assert.equal(fade.web.sideEffects, 1);
  // The reviewer's case: after an asked layout change a later button shrinks from 200 px to 60 px. Its size changed and nobody named it.
  const shrunk = both([...top, el('span', [0, 70, 200, 20], { text: 'Items' }), el('span', [0, 100, 200, 20], { text: 'Total' }), btn('Save', [0, 130, 200, 40])], [...top, notice, el('span', [0, 90, 200, 20], { text: 'Items' }), el('span', [0, 120, 200, 20], { text: 'Total' }), btn('Save', [0, 150, 60, 40])]);
  const d = shrunk.v.differences.find((x) => x.anchor.includes('Save'))!;
  assert.equal(d.sort, 'side-effect'); assert.equal(d.error, false); assert.ok(d.changes[0].startsWith('box (place and size)'));
  assert.equal(shrunk.web.consequences, 2, 'the two lines that only moved are the consequences');
  assert.equal(shrunk.v.pass, true, 'a side effect that made nothing worse does not fail by default');
  assert.equal(verify(expect, shrunk.out, new Map([[captureKey('pay', 'default', cond as never, 'web'), shrunk.p]]) as never, null, { strict: true }).pass, false, 'with --strict it fails');
  // The same colour change on an icon next to an asked text is no longer a consequence either: the expectation has to name it.
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' }, red = { color: 'rgb(200, 0, 0)', fontSize: '14px' };
  const base = [...top, el('span', [0, 100, 60, 20], { text: '0.00', style: grey, contrast: 1.6 }), el('svg', [70, 100, 16, 16], { style: grey }), el('svg', [90, 100, 16, 16], { style: red })];
  const head = [...top, el('span', [0, 100, 60, 20], { text: '0.00', style: dark, contrast: 6.9 }), el('svg', [70, 100, 16, 16], { style: dark }), el('svg', [90, 100, 16, 16], { style: red })];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
  const zero = { id: 'zero', element: { text: '0.00' }, change: 'contrast' as const, direction: 'better' as const };
  const v = verify({ schema: 'expect/0.1', summary: 'Zero amounts are darker.', changes: [zero] }, file([], 'h') as never, pairings as never, null, {});
  assert.deepEqual([v.byClient.web.asAsked, v.byClient.web.consequences, v.byClient.web.sideEffects], [1, 0, 1]);
  const named = verify({ schema: 'expect/0.1', summary: 'Zero amounts and their icons are darker.', changes: [zero, { id: 'icon', element: { tag: 'svg' }, change: 'colour' }] }, file([], 'h') as never, pairings as never, null, {});
  assert.deepEqual([named.byClient.web.asAsked, named.byClient.web.sideEffects], [2, 0]);
});

test('verify: a new error fails; on an element the change was meant to affect it says so, and only an accept line lets it through, reported', () => {
  const alone = both([...top, btn('Save', [0, 130, 200, 40])], [...top, notice, btn('Save', [0, 130, 200, 40])], [], [finding('thing', 'layout', [0, 130, 200, 40])]);
  assert.equal(alone.web.sideEffectErrors, 0); assert.equal(alone.web.newErrors, 1); assert.equal(alone.v.pass, false);
  assert.equal(alone.v.newErrors[0].affects, undefined, 'the button was not meant to change');
  // The asked change makes a list shorter; a checker now calls the list a scroll trap.
  const base = [...top, el('ul', [0, 40, 390, 400], { text: 'Rows' })], head = [...top, notice, el('ul', [0, 60, 390, 380], { text: 'Rows' })];
  const run = (x: ExpectFile) => { const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
    const out = compareFiles(file([finding('scroll-trap', 'layout', [0, 60, 390, 380])], 'h') as never, file([], 'b') as never, pairings as never); return verify(x, out, pairings as never, null, {}); };
  const changes: ExpectFile['changes'] = [...expect.changes, { id: 'list-shorter', element: { text: 'Rows' }, change: 'size' }];
  const plain = run({ ...expect, changes });
  assert.equal(plain.pass, false, 'it fails by default'); assert.equal(plain.byClient.web.newErrors, 1);
  assert.equal(plain.newErrors[0].affects, 'list-shorter'); assert.match(plain.newErrors[0].why!, /meant to affect/);
  const accepted = run({ ...expect, changes, accept: [{ rule: 'c/scroll-trap', element: { text: 'Rows' }, screens: ['pay'], reason: 'The list is meant to scroll inside the page now.' }] });
  assert.equal(accepted.pass, true); assert.equal(accepted.byClient.web.newErrors, 0); assert.equal(accepted.byClient.web.acceptedErrors, 1);
  assert.equal(accepted.acceptedErrors.length, 1, 'an accepted error is reported, not hidden'); assert.equal(accepted.acceptedErrors[0].reason, 'The list is meant to scroll inside the page now.');
  // An accept line does not reach an error on an element the change was not meant to affect, and a line that accepts nothing is a gap.
  const notMeant = run({ ...expect, accept: [{ rule: 'c/scroll-trap', element: { text: 'Rows' }, screens: ['pay'], reason: 'The list is meant to scroll inside the page now.' }] });
  assert.equal(notMeant.byClient.web.newErrors, 1); assert.equal(notMeant.acceptedErrors.length, 0); assert.ok(notMeant.gaps.some((g) => /accepted no new error/.test(g.reason)));
  const otherRule = run({ ...expect, changes, accept: [{ rule: 'c/overlap', element: { text: 'Rows' }, screens: ['pay'], reason: 'The list is meant to scroll inside the page now.' }] });
  assert.equal(otherRule.pass, false); assert.equal(otherRule.byClient.web.newErrors, 1);
  // The element and the screen of the line both count, and a line takes one error on a capture unless it says more.
  const line = { rule: 'c/scroll-trap', reason: 'The list is meant to scroll inside the page now.' };
  assert.equal(run({ ...expect, changes, accept: [{ ...line, element: { text: 'Other' }, screens: ['pay'] }] }).byClient.web.newErrors, 1, 'another element');
  assert.equal(run({ ...expect, changes, accept: [{ ...line, element: { text: 'Rows' }, screens: ['orders'] }] }).byClient.web.newErrors, 1, 'another screen');
  assert.equal(run({ ...expect, changes, accept: [{ ...line, element: { text: 'Rows' }, screens: ['pay'], widths: [1440] }] }).byClient.web.newErrors, 1, 'another width');
  // Two errors on rows inside the named list, one broad line: one is accepted, the other fails and says why.
  const two = (count?: number) => { const b2 = [...top, el('ul', [0, 40, 390, 400], { text: 'Rows' }), el('li', [0, 40, 390, 40], { text: 'A', depth: 2 }), el('li', [0, 80, 390, 40], { text: 'B', depth: 2 })];
    const h2 = [...top, notice, el('ul', [0, 60, 390, 380], { text: 'Rows' }), el('li', [0, 60, 390, 40], { text: 'A', depth: 2 }), el('li', [0, 100, 390, 40], { text: 'B', depth: 2 })];
    const p = diffCaptures(cap(b2) as never, cap(h2) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
    const out = compareFiles(file([finding('scroll-trap', 'layout', [0, 60, 390, 40]), finding('scroll-trap', 'layout', [0, 100, 390, 40])], 'h') as never, file([], 'b') as never, pairings as never);
    return verify({ ...expect, changes, accept: [{ ...line, element: { tag: 'li' }, screens: ['pay'], ...(count ? { count } : {}) }] }, out, pairings as never, null, {}); };
  const one = two(); assert.equal(one.acceptedErrors.length, 1); assert.equal(one.byClient.web.newErrors, 1); assert.match(one.newErrors[0].why!, /already accepted/);
  assert.equal(one.newErrors[0].affects, 'list-shorter', 'a row inside the named list is meant'); assert.equal(two(2).byClient.web.newErrors, 0);
});

test('a screen that was replaced is a gap, and none of its errors is listed; ordinary changes of content are still compared', () => {
  const rows = (word: string, n: number, tag = 'span', from = 0) => Array.from({ length: n }, (_, k) => el(tag, [0, 100 + 30 * (k + from), 200, 20], { text: `${word} ${k}`, sel: `main > ${tag}:nth-of-type(${k + from + 1})` }));
  const old = [...top, ...rows('Kept', 3), ...rows('Old', 17, 'span', 3)];
  // Another page: three texts kept, the rest other elements with other texts, and many more of them.
  const other = [...top, ...rows('Kept', 3), ...rows('New', 40, 'td', 3)];
  const errs = [finding('overlap', 'layout', [0, 100 + 30 * 19, 200, 20])];
  const replaced = both(old, other, [], errs);
  assert.equal(replaced.p.diff.replaced, true); assert.equal(replaced.p.diff.elements.length, 0); assert.ok(replaced.p.diff.matchRate < 0.5 && replaced.p.diff.pairedRate < 0.7);
  assert.equal(replaced.out.verdict.newErrors, 0); assert.equal(replaced.out.verdict.worsened, 0); assert.equal(replaced.out.findings[0].status, 'not-compared');
  assert.equal(replaced.out.verdict.pass, false, 'a gap never passes'); assert.ok(replaced.out.coverage.gaps.some((g) => g.reason.startsWith('screen replaced, comparison not meaningful')));
  assert.equal(replaced.out.verdict.byClient.web.pass, false, 'and the client it is on does not pass either');
  assert.equal(replaced.v.pass, false); assert.equal(replaced.v.differences.length, 0); assert.equal(replaced.v.newErrors.length, 0);
  assert.equal(replaced.v.gaps.filter((g) => g.reason.startsWith('screen replaced')).length, 1);
  assert.equal(replaced.v.expectations[0].result, 'not-applied', 'an expectation cannot be shown on a screen that was not compared');
  // With an expectation that could not have been applied left out, the client still fails on the replaced screen alone.
  const bare = verify({ schema: 'expect/0.1', summary: 'x', changes: [{ id: 'h', element: { text: 'Checkout' }, change: 'text', screens: ['elsewhere'] }] }, replaced.out, new Map([[captureKey('pay', 'default', cond as never, 'web'), replaced.p]]) as never, null, {});
  assert.equal(bare.byClient.web.pass, false);
  // Ordinary changes are compared: rows added below, the same rows in another order, a list reloaded with other rows, new amounts beside kept labels.
  const not = (b: unknown[], h: unknown[], why: string) => assert.equal(both(b, h).p.diff.replaced, undefined, why);
  not(old, [...old, ...rows('More', 25, 'span', 20)], 'content was only added');
  not([...top, ...rows('Row', 20)], [...top, ...rows('Row', 20).reverse().map((e, k) => ({ ...e, box: [0, 100 + 30 * k, 200, 20] }))], 'the same rows, re-sorted');
  not([...top, ...rows('Old', 20)], [...top, ...rows('New', 20)], 'the same list with other rows');
  not([...top, ...rows('Label', 10), ...rows('1,200.0', 12, 'span', 10)], [...top, ...rows('Label', 10), ...rows('980.5', 12, 'span', 10)], 'labels kept, amounts changed');
  const kept = both([...top, ...rows('Old', 20)], [...top, ...rows('New', 20)], [], errs);
  assert.equal(kept.out.verdict.newErrors, 1, 'and its new error counts');
  // A small capture is always compared.
  assert.equal(both([...top, ...rows('Old', 3)], [...top, ...rows('New', 3, 'td')]).p.diff.replaced, undefined);
});

test('verify: a moved element that also fades is a side effect, and a control that went inside a text change still fails', () => {
  const line = (text: string, y: number, o: Record<string, unknown> = {}) => el('span', [0, y, 200, 20], { text, ...o });
  const faded = both([...top, line('Items', 70), line('Total', 100)], [...top, notice, line('Items', 90), line('Total', 120, { style: { color: 'rgb(0, 0, 0)', fontSize: '14px', opacity: '0.45' } })]);
  assert.equal(faded.p.diff.elements.find((x) => x.anchor.includes('Total'))!.verdict, 'moved');
  assert.equal(faded.v.differences.find((x) => x.anchor.includes('Total'))!.sort, 'side-effect'); assert.equal(faded.web.consequences, 1);
  const card = (kids: unknown[], text: string) => [el('div', [0, 100, 390, 200], { sel: 'main > div.card', text }), ...kids];
  const p = diffCaptures(cap([...top, ...card([btn('Delete order', [0, 140, 200, 40], { depth: 2, sel: 'main > div.card > button' })], 'Order 12')]) as never, cap([...top, ...card([], 'Order 12, paid')]) as never);
  const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
  const v = verify({ schema: 'expect/0.1', summary: 'The card says the order is paid.', changes: [{ id: 'paid', element: { textContains: 'Order 12' }, change: 'text' }] }, file([], 'h') as never, pairings as never, null, {});
  assert.equal(v.byClient.web.sideEffectErrors, 1); assert.equal(v.pass, false);
});

test('captures of two clients are never paired', () => {
  assert.notEqual(captureKey('pay', 'default', cond as never, 'web'), captureKey('pay', 'default', cond as never, 'ios'));
});

test('verify: side effects are grouped by what changed and ordered by size; a pattern names many elements at once', () => {
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  const bar = (w: number) => [el('div', [0, 60, 390, 40], { sel: 'main > div[data-testid="toolbar"]' }), btn('Sort', [0, 60, w, 40], { depth: 2, sel: 'main > div[data-testid="toolbar"] > button:nth-of-type(1)' }), btn('Filter', [200, 60, w, 40], { depth: 2, sel: 'main > div[data-testid="toolbar"] > button:nth-of-type(2)' })];
  const icons = (s: unknown) => [0, 1, 2].map((k) => el('svg', [20 * k, 200, 16, 16], { style: s, sel: `main > svg:nth-of-type(${k + 1})` }));
  const base = [...top, ...bar(180), ...icons(grey), btn('Save', [0, 300, 200, 40])];
  const head = [...top, notice, ...bar(120), ...icons(dark), btn('Save', [0, 300, 60, 40])];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never;
  const run = (changes: ExpectFile['changes']) => verify({ schema: 'expect/0.1', summary: 'A notice appears.', changes: [...expect.changes, ...changes] }, file([], 'h') as never, pairings, null, {});
  const plain = run([]);
  // Six side effects in three lines: the Save button (140 px), the two toolbar buttons (60 px, one line of 2), the three icons (one line of 3).
  assert.equal(plain.byClient.web.sideEffects, 6);
  assert.deepEqual(plain.sideEffectGroups.map((g) => g.count), [1, 3, 2]);
  assert.ok(plain.sideEffectGroups[0].what.includes('size -140,+0 px') && plain.sideEffectGroups[0].examples[0].anchor.includes('Save'));
  assert.ok(plain.sideEffectGroups[1].what.includes('rgb(200, 200, 200) -> rgb(90, 90, 90)'));
  assert.deepEqual(plain.sideEffectGroups.map((g) => g.size), [...plain.sideEffectGroups.map((g) => g.size)].sort((a, b) => b - a), 'largest change first');
  assert.equal(plain.sideEffectGroups.reduce((n, g) => n + g.count, 0), plain.byClient.web.sideEffects, 'every side effect is in one group');
  // A pattern on a property and its values names the three icons, wherever they are.
  const token = run([{ id: 'token', pattern: { from: 'rgb(200, 200, 200)', to: 'rgb(90, 90, 90)' }, change: 'colour' }]);
  assert.equal(token.byClient.web.sideEffects, 3); assert.equal(token.expectations.find((x) => x.id === 'token')!.result, 'as-asked');
  // Other values: nothing is named, and the expectation was not applied.
  const wrong = run([{ id: 'token', pattern: { from: 'rgb(1, 2, 3)', to: 'rgb(90, 90, 90)' }, change: 'colour' }]);
  assert.equal(wrong.byClient.web.sideEffects, 6); assert.equal(wrong.expectations.find((x) => x.id === 'token')!.result, 'not-applied'); assert.equal(wrong.pass, false);
  // A pattern on a region names everything inside the toolbar, and nothing outside it.
  const region = run([{ id: 'bar', pattern: { within: { testId: 'toolbar' } }, change: 'size' }]);
  assert.equal(region.byClient.web.sideEffects, 4); assert.ok(region.sideEffectGroups.every((g) => !g.examples.some((x) => x.anchor.includes('Sort') || x.anchor.includes('Filter'))));
  assert.ok(region.sideEffectGroups.some((g) => g.examples[0].anchor.includes('Save')), 'the button outside the region is still listed');
});

test('a replaced screen still reports the errors of rules that may fail a run alone, and says its limits are provisional', () => {
  const rows = (word: string, n: number, tag = 'span', from = 0) => Array.from({ length: n }, (_, k) => el(tag, [0, 100 + 30 * (k + from), 200, 20], { text: `${word} ${k}`, sel: `main > ${tag}:nth-of-type(${k + from + 1})` }));
  const warn = { ...finding('hint', 'layout', [0, 130, 200, 20]), severity: 'warning' };
  const r = both([...top, ...rows('Kept', 3), ...rows('Old', 17, 'span', 3)], [...top, ...rows('Kept', 3), ...rows('New', 40, 'td', 3)], [], [finding('contrast', 'contrast', [0, 670, 200, 20]), warn]);
  assert.equal(r.p.diff.replaced, true);
  assert.equal(r.out.verdict.newErrors, 0); assert.equal(r.out.verdict.replacedErrors, 1, 'the error is counted apart; the warning is not');
  assert.equal(r.v.newErrors.length, 0); assert.equal(r.v.replacedErrors.length, 1); assert.equal(r.v.replacedErrors[0].rule, 'c/contrast');
  assert.ok(r.out.coverage.gaps.find((g) => g.reason.startsWith('screen replaced'))!.reason.includes('provisional'));
  // A screen that was compared has none.
  const kept = both([...top, ...rows('Old', 20)], [...top, ...rows('New', 20)], [], [finding('contrast', 'contrast', [0, 670, 200, 20])]);
  assert.equal(kept.out.verdict.replacedErrors ?? 0, 0); assert.equal(kept.v.replacedErrors.length, 0);
});

test('verify: an expectation that does not say "worse" never makes a worsened element or a removed control as asked (review 6)', () => {
  const pale = { color: 'rgb(230, 230, 230)', fontSize: '14px' };
  const base = [...top, btn('Pay', [0, 100, 200, 40], { contrast: 7 }), btn('Help', [0, 160, 200, 40]), el('span', [0, 220, 200, 20], { text: 'Total' }), el('svg', [0, 260, 16, 16])];
  const head = [...top, notice, btn('Pay', [0, 100, 200, 40], { contrast: 1.2, style: pale }), el('span', [0, 220, 200, 20], { text: 'Total' }), el('svg', [0, 260, 16, 16], { style: pale })];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const key = captureKey('pay', 'default', cond as never, 'web'); const pairings = new Map([[key, p]]) as never;
  assert.equal(p.diff.elements.find((e) => e.anchor.includes('Pay'))!.verdict, 'worsened');
  const run = (changes: ExpectFile['changes'], strict = false) => verify({ schema: 'expect/0.1', summary: 'A notice appears.', changes: [...expect.changes, ...changes] }, file([], 'h') as never, pairings, null, { strict });
  const plain = run([]); assert.equal(plain.pass, false); assert.equal(plain.byClient.web.sideEffectErrors, 2, 'Pay got worse and Help went');
  // Errors come first in the grouped list, are marked, and are never merged with a side effect that made nothing worse.
  assert.deepEqual(plain.sideEffectGroups.map((g) => g.error), [true, true, false]);
  assert.equal(plain.sideEffectGroups.reduce((n, g) => n + g.count, 0), plain.byClient.web.sideEffects);
  // One page-wide pattern, an element expectation with no direction, and a values-only pattern: the worsened button still fails.
  for (const x of [{ id: 'all', pattern: { within: { selectorContains: 'main' } }, change: 'contrast' as const }, { id: 'pay', element: { text: 'Pay' }, change: 'contrast' as const }, { id: 'v', pattern: { to: 'rgb(230, 230, 230)' }, change: 'colour' as const }]) {
    const v = run([x]); assert.equal(v.pass, false, x.id); assert.ok(v.byClient.web.sideEffectErrors >= 2, x.id);
    assert.ok(v.differences.some((d) => d.anchor.includes('Pay') && d.error), `${x.id}: the button is listed as worse`);
  }
  // Saying "worse" is the only way to ask for it.
  const said = run([{ id: 'pay', element: { text: 'Pay' }, change: 'contrast', direction: 'worse' }]);
  assert.ok(!said.differences.some((d) => d.anchor.includes('Pay') && d.error)); assert.equal(said.byClient.web.sideEffectErrors, 1, 'Help still went');
  // A pattern does not make every control that went "asked to go"; values are not read for appears and goes, and such a line is a gap.
  const goes = run([{ id: 'g', pattern: { within: { tag: 'div' } }, change: 'goes' }]);   // the page root, which did not go
  assert.ok(goes.differences.some((d) => d.anchor.includes('Help') && d.error)); assert.equal(goes.pass, false);
  const valued = run([{ id: 'g', pattern: { from: 'x' }, change: 'goes' }]);
  assert.equal(valued.expectations.find((r) => r.id === 'g')!.result, 'not-checked'); assert.ok(valued.gaps.some((g) => g.reason.includes('from and to are read for')));
  assert.ok(valued.differences.some((d) => d.anchor.includes('Help') && d.error));
  // Only the named control may go.
  const named = run([{ id: 'help', element: { text: 'Help' }, change: 'goes' }, { id: 'pay', element: { text: 'Pay' }, change: 'contrast', direction: 'worse' }, { id: 'icon', element: { tag: 'svg' }, change: 'colour' }]);
  assert.equal(named.pass, true); assert.equal(named.byClient.web.sideEffects, 0);
  // `to` is read: another value names nothing. An empty matcher string matches nothing. Element and pattern together is a gap.
  assert.equal(run([{ id: 'v', pattern: { from: 'rgb(0, 0, 0)', to: 'rgb(1, 1, 1)' }, change: 'colour' }]).expectations.find((r) => r.id === 'v')!.result, 'not-applied');
  assert.equal(run([{ id: 'e', element: { selectorContains: '' }, change: 'colour' }]).expectations.find((r) => r.id === 'e')!.result, 'not-applied');
  assert.equal(run([{ id: 'b', element: { text: 'Pay' }, pattern: { within: { text: 'Pay' } }, change: 'colour' }]).expectations.find((r) => r.id === 'b')!.result, 'not-checked');
  // Text changes are grouped by their values, not as "the text changed".
  const t = diffCaptures(cap([...top, el('span', [0, 100, 200, 20], { text: 'Mon 3', sel: 'main > span:nth-of-type(1)' }), el('span', [0, 130, 200, 20], { text: 'Pay 10', sel: 'main > span:nth-of-type(2)' })]) as never, cap([...top, notice, el('span', [0, 100, 200, 20], { text: 'Tue 4', sel: 'main > span:nth-of-type(1)' }), el('span', [0, 130, 200, 20], { text: 'Pay 1000', sel: 'main > span:nth-of-type(2)' })]) as never);
  const tv = verify(expect, file([], 'h') as never, new Map([[key, t]]) as never, null, {});
  assert.equal(tv.sideEffectGroups.length, 2); assert.ok(tv.sideEffectGroups.some((g) => g.what.includes('"Pay 10" -> "Pay 1000"')));
});

test('verify: a replaced screen alone fails the client, with its own gap, whatever the expectations say', () => {
  const rows = (word: string, n: number, tag = 'span', from = 0) => Array.from({ length: n }, (_, k) => el(tag, [0, 100 + 30 * (k + from), 200, 20], { text: `${word} ${k}`, sel: `main > ${tag}:nth-of-type(${k + from + 1})` }));
  const p = diffCaptures(cap([...top, ...rows('Kept', 3), ...rows('Old', 17, 'span', 3)]) as never, cap([...top, ...rows('Kept', 3), ...rows('New', 40, 'td', 3)]) as never);
  const other = diffCaptures({ ...cap([...top]), screen: { id: 'home', state: 'default' } } as never, { ...cap([...top, notice]), screen: { id: 'home', state: 'default' } } as never);
  const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p], [captureKey('home', 'default', cond as never, 'web'), other]]) as never;
  const clean = { ...file([], 'h'), coverage: { selected: ['pay', 'home'], checked: ['pay', 'home'], gaps: [] } };
  const v = verify({ schema: 'expect/0.1', summary: 'A notice appears on home.', changes: [{ id: 'notice', element: { text: 'Notice' }, change: 'appears', screens: ['home'] }] }, clean as never, pairings, null, {});
  assert.equal(v.expectations[0].result, 'as-asked'); assert.equal(v.byClient.web.notApplied, 0);
  assert.equal(v.byClient.web.pass, false, 'every expectation is met and the client still fails'); assert.equal(v.pass, false);
  assert.equal(v.gaps.filter((g) => g.reason.startsWith('screen replaced')).length, 1);
  const on = verify({ schema: 'expect/0.1', summary: 'x', changes: [{ id: 'k', element: { text: 'Kept 0' }, change: 'colour', screens: ['pay'] }] }, clean as never, pairings, null, {});
  assert.ok(on.expectations[0].why.includes('replaced'));
});
