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
  assert.equal(wrong.byClient.web.sideEffects, 6); assert.equal(wrong.expectations.find((x) => x.id === 'token')!.result, 'expectation-error', 'no element shows that value before the change'); assert.equal(wrong.pass, false);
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
  assert.equal(run([{ id: 'e', element: { selectorContains: '' }, change: 'colour' }]).expectations.find((r) => r.id === 'e')!.result, 'expectation-error');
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

test('an expectation that names nothing before the change is an expectation error, not "not applied"; check lists what each line names', async () => {
  const { check } = await import('../src/check.ts');
  const rows = (n: number) => Array.from({ length: n }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, depth: 2, sel: `main > div[data-testid="list"] > span:nth-of-type(${k + 1})` }));
  const list = el('div', [0, 300, 390, 900], { sel: 'main > div[data-testid="list"]' });
  const base = [...top, btn('Save', [0, 100, 200, 40]), list, ...rows(30)];
  const head = [...top, notice, btn('Save', [0, 100, 120, 40]), list, ...rows(30)];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never;
  const run = (changes: ExpectFile['changes'], strict = false) => verify({ schema: 'expect/0.1', summary: 'Save is narrower.', changes }, file([], 'h') as never, pairings, null, { strict });
  const save = { id: 'save', element: { role: 'button', name: 'Save' }, change: 'size' as const };
  // A matcher that is wrong: the fault is in the expect file.
  const wrong = run([save, { id: 'ghost', element: { testId: 'no-such-thing' }, change: 'size' }]);
  const ghost = wrong.expectations.find((r) => r.id === 'ghost')!;
  assert.equal(ghost.result, 'expectation-error'); assert.equal(ghost.matchedBefore, 0);
  assert.deepEqual([wrong.byClient.web.expectationErrors, wrong.byClient.web.notApplied], [1, 0]); assert.equal(wrong.pass, false);
  // A matcher that is right, on an element that did not change: the change was not applied.
  const still = run([save, { id: 'row', element: { text: 'Row 3' }, change: 'colour' }]);
  const row = still.expectations.find((r) => r.id === 'row')!;
  assert.equal(row.result, 'not-applied'); assert.equal(row.matchedBefore, 1); assert.deepEqual([still.byClient.web.expectationErrors, still.byClient.web.notApplied], [0, 1]);
  // Screens that were not captured: an expectation error too.
  assert.equal(run([{ ...save, screens: ['elsewhere'] }]).expectations[0].result, 'expectation-error');
  // An appears line names nothing before the change by design; when nothing like it appears it is "not applied".
  assert.equal(run([save, { id: 'new', element: { text: 'No such notice' }, change: 'appears' }]).expectations[1].result, 'not-applied');
  // A line that names more than a third of a screen is flagged; it fails only with --strict.
  const wide = [save, { id: 'notice', element: { text: 'Notice' }, change: 'appears' as const }, { id: 'all-rows', pattern: { within: { testId: 'list' } }, change: 'size' as const }];
  const broad = run(wide);
  const alone = broad.tooBroad.filter((b) => !b.lines); assert.equal(alone.length, 1); assert.equal(alone[0].id, 'all-rows'); assert.equal(alone[0].matched, 31); assert.ok(alone[0].share > 0.33);
  assert.equal(run([save, wide[1]]).tooBroad.length, 0); assert.equal(run([save, wide[1]]).pass, true);
  assert.equal(run([save, wide[1]], true).pass, true, 'strict, nothing broad, no side effect');
  assert.equal(run([...wide.slice(0, 2), { id: 'all-rows', pattern: { within: { testId: 'list' } }, change: 'size' as const }], true).byClient.web.pass, false, 'strict fails a too-broad line');
  // check: the same resolution on the before capture alone.
  const c = check({ schema: 'expect/0.1', summary: 's', changes: [save, { id: 'ghost', element: { role: 'button', name: 'Sav' }, change: 'size' }, wide[2], wide[1], { id: 'v', pattern: { to: 'rgb(1, 2, 3)' }, change: 'colour' }, { id: 'black', pattern: { from: 'rgb(0, 0, 0)' }, change: 'colour' }] }, [cap(base)] as never, null);
  assert.deepEqual(c.lines.map((l) => l.status), ['ok', 'expectation-error', 'too-broad', 'resolved-after', 'resolved-after', 'too-broad']);
  assert.equal(c.pass, false); assert.equal(c.lines[0].screens[0].matched, 1); assert.ok(c.lines[0].screens[0].examples[0].includes('Save'));
  // The hint says what each part of the wrong matcher finds alone: the role finds the button, the name finds nothing.
  assert.deepEqual(c.lines[1].hints!.map((h) => [h.field, h.matched]), [['role', 1], ['name', 0]]); assert.ok(c.lines[1].hints![0].examples[0].includes('Save'));
  const there = check({ schema: 'expect/0.1', summary: 's', changes: [{ id: 'h', element: { text: 'Checkout' }, change: 'appears' }] }, [cap(base)] as never, null);
  assert.equal(there.lines[0].status, 'already-there'); assert.equal(there.pass, true);
});

test('check and verify agree on what a line names (review 7)', async () => {
  const { check } = await import('../src/check.ts');
  const rows = (n: number, s: unknown) => Array.from({ length: n }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, style: s, sel: `main > span:nth-of-type(${k + 1})` }));
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  const base = [...top, el('span', [0, 100, 200, 20], { text: 'Total', sel: 'main > span.t' }), ...rows(30, grey)];
  const head = [...top, el('span', [0, 100, 200, 20], { text: 'Totals', sel: 'main > span.t' }), ...rows(30, dark)];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never;
  const f = (changes: ExpectFile['changes'], accept?: ExpectFile['accept']): ExpectFile => ({ schema: 'expect/0.1', summary: 's', changes, ...(accept ? { accept } : {}) });
  const both2 = (x: ExpectFile) => ({ v: verify(x, file([], 'h') as never, pairings, null, {}), c: check(x, [cap(base)] as never, null) });
  // Named by the text it has only AFTER the change: nothing before, so an expectation error in both, although it matches afterwards.
  const after = both2(f([{ id: 't', element: { text: 'Totals' }, change: 'text' }]));
  assert.equal(after.c.lines[0].status, 'expectation-error'); assert.equal(after.v.expectations[0].result, 'expectation-error'); assert.equal(after.v.pass, false);
  // Named by the text before, with the new text stated: as asked.
  const before = both2(f([{ id: 't', element: { text: 'Total' }, change: 'text', text: 'Totals' }, { id: 'rows', pattern: { from: 'rgb(200, 200, 200)', to: 'rgb(90, 90, 90)' }, change: 'colour' }]));
  assert.equal(before.c.lines[0].status, 'ok'); assert.equal(before.v.expectations[0].result, 'as-asked');
  // A line both refuse: values for a kind that has none.
  const refused = both2(f([{ id: 's', pattern: { within: { tag: 'div' }, to: '120' }, change: 'size' }]));
  assert.equal(refused.c.lines[0].status, 'expectation-error'); assert.equal(refused.v.expectations[0].result, 'not-checked');
  // A screen it lists that was not captured, or a width: an expectation error in both, even when another listed screen matches.
  for (const extra of [{ screens: ['pay', 'no-such-screen'] }, { widths: [390, 1440] }]) {
    const r = both2(f([{ id: 't', element: { text: 'Total' }, change: 'text', ...extra }]));
    assert.equal(r.c.lines[0].status, 'expectation-error'); assert.equal(r.v.expectations[0].result, 'expectation-error'); assert.ok(r.v.expectations[0].why.includes('not captured'));
  }
  // Breadth is measured for every kind of line: a pattern with only `to` (on what it took), and an accept line.
  const to = verify(f([{ id: 'to', pattern: { to: 'rgb(90, 90, 90)' }, change: 'colour' }]), file([], 'h') as never, pairings, null, { strict: true });
  assert.equal(to.tooBroad.length, 1); assert.equal(to.tooBroad[0].matched, 30); assert.equal(to.byClient.web.pass, false, 'strict fails a too-broad line');
  assert.equal(verify(f([{ id: 'to', pattern: { to: 'rgb(90, 90, 90)' }, change: 'colour' }]), file([], 'h') as never, pairings, null, {}).tooBroad.length, 1);
  const acc = [{ rule: 'c/overlap', element: { tag: 'span' }, screens: ['pay'], reason: 'r' }];
  const wideAccept = both2(f([{ id: 't', element: { text: 'Total' }, change: 'text', text: 'Totals' }], acc));
  assert.ok(wideAccept.v.tooBroad.some((b) => b.id.startsWith('accept 1'))); assert.equal(wideAccept.c.lines[1].status, 'too-broad');
  // check keeps to the screens and widths a line names.
  const two = check(f([{ id: 't', element: { text: 'Total' }, change: 'text', screens: ['pay'], widths: [390] }]), [cap(base), { ...cap(base), screen: { id: 'home', state: 'default' } }, { ...cap(base), conditions: { ...cond, width: 1440 } }] as never, null);
  assert.equal(two.lines[0].screens.length, 1); assert.equal(two.lines[0].matched, 1);
});

test('the "worse" rule: only a line that says "worse" for that very change answers it, and a stray worse change is an error', () => {
  const pale = { color: 'rgb(230, 230, 230)', fontSize: '14px' };
  // Pay loses contrast AND its label: two changes for the worse on one element.
  const base = [...top, btn('Pay', [0, 100, 200, 40], { contrast: 7 })];
  const head = [...top, notice, el('button', [0, 100, 200, 40], { interactive: true, role: 'button', contrast: 1.2, style: pale })];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never;
  const pay = p.diff.elements.find((e) => e.tag === 'button')!;
  assert.deepEqual(pay.changes.filter((c) => c.direction === 'worse').map((c) => c.measure).sort(), ['contrast', 'name']);
  const run = (changes: ExpectFile['changes']) => verify({ schema: 'expect/0.1', summary: 's', changes: [...expect.changes, ...changes] }, file([], 'h') as never, pairings, null, {});
  const row = (v: ReturnType<typeof run>) => v.differences.find((d) => d.selector.includes('button'))!;
  // A line with no direction answers neither: side effect, error, and the reason names both changes.
  const none = run([{ id: 'c', element: { role: 'button' }, change: 'contrast' }]);
  assert.deepEqual([row(none).sort, row(none).error], ['side-effect', true]); assert.ok(row(none).why.includes('contrast') && row(none).why.includes('name')); assert.equal(none.pass, false);
  // "worse" for the contrast answers the contrast only: the lost label is still a stray worse change, and still an error.
  const one = run([{ id: 'c', element: { role: 'button' }, change: 'contrast', direction: 'worse' }]);
  assert.deepEqual([row(one).sort, row(one).error], ['side-effect', true]); assert.ok(row(one).why.includes('name (') && !row(one).why.includes('contrast (')); assert.equal(one.byClient.web.sideEffectErrors, 1); assert.equal(one.pass, false);
  // "worse" on a line of another kind (size) answers nothing here.
  const other = run([{ id: 's', element: { role: 'button' }, change: 'size', direction: 'worse' }]);
  assert.equal(other.byClient.web.sideEffectErrors, 1);
  // Both said: no error. (The text went with the name, and no line asks for a text change, so the row is still a side effect.)
  const two = run([{ id: 'c', element: { role: 'button' }, change: 'contrast', direction: 'worse' }, { id: 'n', element: { role: 'button' }, change: 'name', direction: 'worse' }]);
  assert.equal(row(two).error, false); assert.equal(two.byClient.web.sideEffectErrors, 0); assert.equal(two.pass, true);
  // An asked element with an unasked change that is not for the worse: a side effect, and not an error.
  const b2 = [...top, btn('Go', [0, 100, 200, 40], { contrast: 7 })], h2 = [...top, notice, btn('Go', [0, 100, 120, 40], { contrast: 7, style: { color: 'rgb(10, 10, 10)', fontSize: '14px' } })];
  const p2 = diffCaptures(cap(b2) as never, cap(h2) as never);
  const v2 = verify({ schema: 'expect/0.1', summary: 's', changes: [...expect.changes, { id: 'go', element: { name: 'Go' }, change: 'size' }] }, file([], 'h') as never, new Map([[captureKey('pay', 'default', cond as never, 'web'), p2]]) as never, null, {});
  const go = v2.differences.find((d) => d.anchor.includes('Go'))!; assert.deepEqual([go.sort, go.error], ['side-effect', false]); assert.equal(v2.pass, true);
});

test('too broad: the share and the smallest screen are pinned, strict alone decides the failure, and lines are also measured together', async () => {
  const { check } = await import('../src/check.ts');
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  // 100 elements: the root, the heading, and 98 rows in four groups marked by a class: a 20, b 20, c 31, d 27.
  const group = (k: number) => (k < 20 ? 'a' : k < 40 ? 'b' : k < 71 ? 'c' : 'd');
  const rows = (changed: string) => Array.from({ length: 98 }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, style: changed.includes(group(k)) ? dark : grey, sel: `main > span.g${group(k)}:nth-of-type(${k + 1})` }));
  const base = [...top, ...rows('')]; assert.equal(base.length, 100);
  const key = captureKey('pay', 'default', cond as never, 'web');
  const f = (changes: ExpectFile['changes'], accept?: ExpectFile['accept']): ExpectFile => ({ schema: 'expect/0.1', summary: 's', changes, ...(accept ? { accept } : {}) });
  const line = (g: string) => ({ id: g, element: { selectorContains: `span.g${g}` }, change: 'colour' as const });
  const v = (changed: string, x: ExpectFile, strict = false) => verify(x, file([], 'h') as never, new Map([[key, diffCaptures(cap(base) as never, cap([...top, ...rows(changed)]) as never)]]) as never, null, { strict });
  // 20 of 100 is under the share: no flag, and --strict passes.
  const a = v('a', f([line('a')]), true); assert.equal(a.tooBroad.length, 0); assert.equal(a.pass, true); assert.equal(a.byClient.web.asAsked, 20);
  // 31 of 100 is over it. One line: one entry, and nothing "together". A flag without --strict, the only failure with it.
  const c = v('c', f([line('c')])), cs = v('c', f([line('c')]), true);
  assert.deepEqual(c.tooBroad.map((b) => [b.id, b.matched, b.of, b.share]), [['c', 31, 100, 0.31]]);
  assert.deepEqual([c.byClient.web.sideEffects, c.byClient.web.notApplied, c.byClient.web.expectationErrors, c.gaps.length], [0, 0, 0, 0]);
  assert.equal(c.pass, true, 'too broad is only a flag'); assert.equal(cs.pass, false, '--strict fails on it'); assert.equal(cs.byClient.web.sideEffects, 0);
  // Two lines of 20: each under the share, 40 of 100 together.
  const ab = v('ab', f([line('a'), line('b')])), abs = v('ab', f([line('a'), line('b')]), true);
  assert.deepEqual(ab.tooBroad.map((b) => [b.id, b.matched, b.of, b.share, b.lines]), [['all lines together', 40, 100, 0.4, ['a', 'b']]]);
  assert.equal(ab.pass, true); assert.equal(abs.pass, false, '--strict fails on lines that are too broad together');
  // An accept line counts in the sum; an element named by two lines counts once.
  const acc = (g: string) => [{ rule: 'c/overlap', element: { selectorContains: `span.g${g}` }, screens: ['pay'], reason: 'r' }];
  assert.deepEqual(v('a', f([line('a')], acc('b'))).tooBroad.map((b) => [b.id, b.matched]), [['all lines together', 40]]);
  assert.equal(v('a', f([line('a')], acc('a'))).tooBroad.length, 0);
  // check gives the same on the capture before the change.
  const ck = (x: ExpectFile) => check(x, [cap(base)] as never, null);
  assert.deepEqual(ck(f([line('a'), line('b')])).combined.map((b) => [b.matched, b.of, b.lines]), [[40, 100, ['a', 'b']]]);
  assert.equal(ck(f([line('a')])).combined.length, 0); assert.equal(ck(f([line('a')])).lines[0].status, 'ok');
  const one = ck(f([line('c')])); assert.equal(one.lines[0].status, 'too-broad'); assert.equal(one.combined.length, 0);
  assert.deepEqual(ck(f([line('a')], acc('b'))).combined.map((b) => b.matched), [40]);
  // An accept line that names nothing before the change is not an error in check: its element may come with the change.
  const late = ck(f([line('a')], [{ rule: 'c/overlap', element: { text: 'Not there yet' }, screens: ['pay'], reason: 'r' }]));
  assert.equal(late.lines[1].status, 'resolved-after'); assert.equal(late.pass, true);
  // A screen under 20 elements is never measured.
  const small = [...top, ...rows('').slice(0, 3)];
  const sv = verify(f([{ id: 'all', element: { tag: 'span' }, change: 'colour' }]), file([], 'h') as never, new Map([[key, diffCaptures(cap(small) as never, cap([...top, ...rows('a').slice(0, 3)]) as never)]]) as never, null, {});
  assert.equal(sv.byClient.web.asAsked, 3); assert.equal(sv.tooBroad.length, 0);
  assert.equal(check(f([{ id: 'all', element: { tag: 'span' }, change: 'colour' }]), [cap(small)] as never, null).lines[0].status, 'ok');
  // An appears line is measured on the capture after the change, where its elements are.
  const news = Array.from({ length: 30 }, (_, k) => el('p', [200, 300 + 30 * k, 100, 20], { text: `New ${k}`, sel: `main > p.n:nth-of-type(${k + 1})` }));
  const ap = verify(f([{ id: 'new', element: { textContains: 'New ' }, change: 'appears' }]), file([], 'h') as never, new Map([[key, diffCaptures(cap(base.slice(0, 40)) as never, cap([...base.slice(0, 40), ...news]) as never)]]) as never, null, {});
  assert.equal(ap.expectations[0].result, 'as-asked'); assert.deepEqual(ap.tooBroad.map((b) => [b.id, b.matched, b.of]), [['new', 30, 70]]);
  // A pattern with only `to` that nothing took is "not applied": the capture before the change could not have resolved it.
  assert.equal(v('a', f([line('a'), { id: 'to', pattern: { to: 'rgb(1, 2, 3)' }, change: 'colour' }])).expectations[1].result, 'not-applied');
});

test('what a line names: a region asked to go is one element; a contrast value is read to 0.05; groups keep errors apart and count alpha', async () => {
  const { check } = await import('../src/check.ts');
  const list = el('div', [0, 300, 390, 900], { sel: 'main > div[data-testid="list"]' });
  const rows = Array.from({ length: 30 }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, depth: 2, contrast: k === 0 ? 7.02 : 3, sel: `main > div[data-testid="list"] > span:nth-of-type(${k + 1})` }));
  const base = [...top, list, ...rows];
  const c = check({ schema: 'expect/0.1', summary: 's', changes: [{ id: 'g', pattern: { within: { testId: 'list' } }, change: 'goes' }, { id: 's', pattern: { within: { testId: 'list' } }, change: 'size' }, { id: 'seven', pattern: { from: 7 }, change: 'contrast' }] }, [cap(base)] as never, null);
  assert.deepEqual(c.lines.map((l) => l.matched), [1, 31, 1]);
  // Two elements with the same change in place: one now reaches past the right edge (worse), one does not. Two groups, never one.
  const wide = { ...got, scrollWidth: 600 };
  const b = [...top, el('span', [100, 100, 200, 20], { text: 'Far' }), el('span', [0, 140, 100, 20], { text: 'Near' }), el('i', [0, 200, 20, 20], { style: { color: 'rgba(0, 0, 0, 0.2)', fontSize: '14px' } })];
  const h = [...top, el('span', [300, 100, 200, 20], { text: 'Far' }), el('span', [200, 140, 100, 20], { text: 'Near' }), el('i', [0, 200, 20, 20], { style: { color: 'rgba(0, 0, 0, 1)', fontSize: '14px' } })];
  const p = diffCaptures(cap(b) as never, { ...cap(h), got: wide } as never);
  const v = verify({ schema: 'expect/0.1', summary: 's', changes: [{ id: 'h', element: { text: 'Checkout' }, change: 'colour' }] }, file([], 'h') as never, new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never, null, {});
  const moved = v.sideEffectGroups.filter((g) => g.what.includes('moved +200'));
  assert.deepEqual(moved.map((g) => [g.error, g.count]), [[true, 1], [false, 1]]);
  // A colour that only changed its alpha is sized by the alpha.
  assert.equal(v.sideEffectGroups.find((g) => g.what.includes('rgba(0, 0, 0, 0.2)'))!.size, 204);
});

test('review 8: lines are told apart by position, named by what is there before the change, and summed against both captures', async () => {
  const { check } = await import('../src/check.ts'); const { tooBroad } = await import('../src/verify.ts');
  // The limits themselves.
  assert.deepEqual([tooBroad(30, 100), tooBroad(31, 100), tooBroad(19, 19), tooBroad(20, 20), tooBroad(6, 20), tooBroad(7, 20)], [false, true, false, true, false, true]);
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  const group = (k: number) => (k < 20 ? 'a' : k < 40 ? 'b' : k < 71 ? 'c' : 'd');
  const rows = (changed: string, text = (k: number) => `Row ${k}`) => Array.from({ length: 98 }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: text(k), style: changed.includes(group(k)) ? dark : grey, sel: `main > span.g${group(k)}:nth-of-type(${k + 1})` }));
  const base = [...top, ...rows('')]; const key = captureKey('pay', 'default', cond as never, 'web');
  const f = (changes: ExpectFile['changes'], accept?: ExpectFile['accept']): ExpectFile => ({ schema: 'expect/0.1', summary: 's', changes, ...(accept ? { accept } : {}) });
  const line = (g: string, id = g) => ({ id, element: { selectorContains: `span.g${g}` }, change: 'colour' as const });
  const pair = (head: unknown[], b: unknown[] = base) => new Map([[key, diffCaptures(cap(b) as never, cap(head) as never)]]) as never;
  const v = (head: unknown[], x: ExpectFile, strict = false, b: unknown[] = base) => verify(x, file([], 'h') as never, pair(head, b), null, { strict });
  // Two lines with one id are still two lines: summed, and the shared id is a gap. check refuses the second.
  const same = v([...top, ...rows('ab')], f([line('a', 'x'), line('b', 'x')]));
  assert.deepEqual(same.tooBroad.map((b) => [b.id, b.matched, b.of]), [['all lines together', 40, 100]]);
  assert.ok(same.gaps.some((g) => g.reason.includes('share the id "x"'))); assert.equal(same.pass, false);
  const sameC = check(f([line('a', 'x'), line('b', 'x')]), [cap(base)] as never, null);
  assert.deepEqual(sameC.lines.map((l) => l.status), ['ok', 'expectation-error']); assert.equal(sameC.pass, false);
  // A second line with the same id that names nothing before the change is an expectation error of its own (it used to borrow the first line's matches).
  const base2 = [...top, el('span', [0, 100, 200, 20], { text: 'Total', sel: 'main > span.t' }), ...rows('')], head2 = [...top, el('span', [0, 100, 200, 20], { text: 'Totals', sel: 'main > span.t' }), ...rows('a')];
  const borrowed = v(head2, f([line('a', 'x'), { id: 'x', element: { text: 'Totals' }, change: 'text' }]), false, base2);
  assert.deepEqual(borrowed.expectations.map((r) => [r.result, r.matchedBefore]), [['as-asked', 20], ['expectation-error', 0]]);
  // A line takes only what it names before the change. One element says "Paid" before; forty-one do after: the line is answered by one.
  const paid = v([...top, ...rows('', (k) => (k < 41 ? `Paid ${k}!` : `Row ${k}`))], f([{ id: 'p', element: { textContains: 'Paid' }, change: 'text' }]), false, [...top, ...rows('', (k) => (k === 0 ? 'Paid 0' : `Row ${k}`))]);
  assert.deepEqual([paid.byClient.web.asAsked, paid.byClient.web.sideEffects], [1, 40]); assert.equal(paid.expectations[0].matchedBefore, 1);
  // The sum is measured against the capture before the change even when the capture after it is much larger.
  const extra = Array.from({ length: 50 }, (_, k) => el('p', [200, 300 + 30 * k, 100, 20], { text: `New ${k}`, sel: `main > p.n:nth-of-type(${k + 1})` }));
  assert.deepEqual(v([...top, ...rows('ab'), ...extra], f([line('a'), line('b')])).tooBroad.map((b) => [b.id, b.matched, b.of]), [['all lines together', 40, 100]]);
  // What appeared counts in the sum, against the capture after the change: 20 named before and 30 that appeared are 50 of 130.
  const ap = v([...top, ...rows('a'), ...extra.slice(0, 30)], f([line('a'), { id: 'new', element: { textContains: 'New ' }, change: 'appears' }]));
  assert.deepEqual(ap.tooBroad.map((b) => [b.id, b.matched, b.of]), [['all lines together', 50, 130]]);
  // Two patterns with only `to` are summed on what they took.
  const mid = { color: 'rgb(120, 120, 120)', fontSize: '14px' };
  const twoTo = v([...top, ...rows('a').map((e, k) => (k >= 20 && k < 40 ? { ...e, style: mid } : e))], f([{ id: 't1', pattern: { to: 'rgb(90, 90, 90)' }, change: 'colour' }, { id: 't2', pattern: { to: 'rgb(120, 120, 120)' }, change: 'colour' }]));
  assert.deepEqual(twoTo.tooBroad.map((b) => [b.id, b.matched]), [['all lines together', 40]]);
  // Two accept lines are two lines.
  const acc = (g: string) => ({ rule: 'c/overlap', element: { selectorContains: `span.g${g}` }, screens: ['pay'], reason: 'r' });
  assert.ok(v([...top, ...rows('')], f([{ id: 'h', element: { text: 'Checkout' }, change: 'colour' }], [acc('a'), acc('b')])).tooBroad.some((b) => b.id === 'all lines together' && b.matched === 41 && b.lines!.length === 3));
  // A direction is read: "better" is not answered by a change that is neither, and never excuses a change for the worse on a tied measure.
  const b3 = [...top, btn('Pay', [0, 100, 200, 40], { contrast: 7 }), btn('Go', [0, 160, 200, 40], { contrast: 7 })];
  const h3 = [...top, notice, btn('Pay', [0, 100, 200, 40], { contrast: 1.2, style: { color: 'rgb(230, 230, 230)', fontSize: '14px' } }), btn('Go', [0, 160, 200, 40], { contrast: 6, style: { color: 'rgb(20, 20, 20)', fontSize: '14px' } })];
  const dir = verify({ schema: 'expect/0.1', summary: 's', changes: [...expect.changes, { id: 'go', element: { name: 'Go' }, change: 'contrast', direction: 'better' }, { id: 'pay', element: { name: 'Pay' }, change: 'colour', direction: 'better' }] }, file([], 'h') as never, pair(h3, b3), null, {});
  assert.equal(dir.expectations.find((r) => r.id === 'go')!.result, 'not-applied');
  assert.ok(dir.differences.some((d) => d.anchor.includes('Pay') && d.error)); assert.equal(dir.byClient.web.sideEffectErrors, 1);
  // A screen a line lists, on which it names nothing, is an expectation error in both commands, although the line names something elsewhere.
  const home = { ...cap([...top, ...rows('').slice(0, 30)]), screen: { id: 'home', state: 'default' } };
  const two = new Map([[key, diffCaptures(cap(base2) as never, cap(head2) as never)], [captureKey('home', 'default', cond as never, 'web'), diffCaptures(home as never, home as never)]]) as never;
  const listed = f([{ id: 't', element: { text: 'Total' }, change: 'text', text: 'Totals', screens: ['pay', 'home'] }]);
  const lv = verify(listed, { ...(file([], 'h') as object), coverage: { ...(file([], 'h') as { coverage: object }).coverage } } as never, two, null, {});
  assert.equal(lv.expectations[0].result, 'expectation-error'); assert.ok(lv.expectations[0].why.includes('home'));
  assert.equal(check(listed, [cap(base2), home] as never, null).lines[0].status, 'expectation-error');
  assert.equal(check(f([{ id: 't', element: { text: 'Total' }, change: 'text', text: 'Totals', screens: ['pay'] }]), [cap(base2), home] as never, null).lines[0].status, 'ok');
});
