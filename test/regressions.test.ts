// Regressions that must fail compare and verify, and the nearby cases that must still pass.
// Made-up captures run through the same functions the commands use. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diffCaptures, captureKey } from '../src/diff.ts';
import { compareFiles } from '../src/compare.ts';
import { verify, refusal, goesTheWay } from '../src/verify.ts';
import type { ExpectFile } from '../src/verify.ts';

const cond = { width: 390, height: 844, text: 'default', theme: 'light' };
const got = { innerWidth: 390, innerHeight: 844, clientWidth: 390, scrollWidth: 390, scrollHeight: 1600 };
const cap = (elements: unknown[], client = 'web') => ({ schema: 'capture/0.2', client, screen: { id: 'pay', state: 'default' }, conditions: cond, got, elements });
const el = (tag: string, box: number[], o: Record<string, unknown> = {}) => ({ sel: `main > ${tag}:nth-of-type(${box[1]})`, tag, depth: 1, box, style: { color: 'rgb(0, 0, 0)', fontSize: '14px' }, ...o });
const file = (findings: unknown[], at: string) => ({ schema: 'findings/0.3', tool: { name: 't', version: '0' }, run: { startedAt: at, checkers: [{ id: 'c', version: '1' }], thresholds: {}, repeat: {}, largestTextPx: 24 }, coverage: { selected: ['pay'], checked: ['pay'], gaps: [] }, verdict: {}, findings });
const finding = (rule: string, kind: string, box: number[]) => ({ id: rule + box.join(), client: 'web', status: 'not-compared', screen: 'pay', state: 'default', conditions: cond, element: { selector: 'q', anchor: rule, box }, rule: { id: rule, checker: 'c', kind }, severity: 'error', checkerSeverity: 'error', message: rule });
// Every case has the same asked change: a notice line appears under the heading.
const expect: ExpectFile = { schema: 'expect/0.2', summary: 'A notice appears under the heading.', changes: [{ id: 'notice', element: { text: 'Notice' }, change: 'appears' }] };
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
  // The same two buttons in the other order: each is paired with itself and measured, not read as gone and appeared. Neither is a control that went,
  // and the one outside the common run says that its place in the page order changed.
  const swapped = both([...top, btn('Back', [0, 130, 200, 40]), btn('Save', [0, 180, 200, 40])], [...top, notice, btn('Save', [0, 150, 200, 40]), btn('Back', [0, 200, 200, 40])]);
  assert.equal(swapped.out.verdict.goneControls, 0); assert.deepEqual([swapped.p.diff.counts.gone, swapped.p.diff.counts.appeared], [0, 1], 'only the notice appeared');
  const places = swapped.p.diff.elements.filter((e) => e.tag === 'button');
  assert.deepEqual(places.map((e) => e.anchor).sort(), ['[button] "Back"', '[button] "Save"']); assert.ok(places.every((e) => e.baseBox && e.verdict !== 'worsened'));
  assert.ok(places.some((e) => e.changes.some((c) => c.measure === 'box' && c.what === 'place in the page order' && c.direction === 'neutral')));
  assert.equal(swapped.out.verdict.worsened, 0); assert.equal(swapped.web.sideEffectErrors, 0);
  // Asked to go: as asked.
  const p = diffCaptures(cap([...top, btn('Save', [0, 130, 200, 40])]) as never, cap([...top]) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]);
  const v = verify({ schema: 'expect/0.2', summary: 'Save is removed.', changes: [{ id: 'no-save', element: { name: 'Save' }, change: 'goes' }] }, file([], 'h') as never, pairings as never, null, {});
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
  const v = verify({ schema: 'expect/0.2', summary: 'Zero amounts are darker.', changes: [zero] }, file([], 'h') as never, pairings as never, null, {});
  assert.deepEqual([v.byClient.web.asAsked, v.byClient.web.consequences, v.byClient.web.sideEffects], [1, 0, 1]);
  const named = verify({ schema: 'expect/0.2', summary: 'Zero amounts and their icons are darker.', changes: [zero, { id: 'icon', element: { tag: 'svg' }, change: 'colour', direction: 'darker' }] }, file([], 'h') as never, pairings as never, null, {});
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
  const changes: ExpectFile['changes'] = [...expect.changes, { id: 'list-shorter', element: { text: 'Rows' }, change: 'size', direction: 'smaller' }];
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
  const bare = verify({ schema: 'expect/0.2', summary: 'x', changes: [{ id: 'h', element: { text: 'Checkout' }, change: 'text', from: 'Checkout', text: 'Pay', screens: ['elsewhere'] }] }, replaced.out, new Map([[captureKey('pay', 'default', cond as never, 'web'), replaced.p]]) as never, null, {});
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
  const v = verify({ schema: 'expect/0.2', summary: 'The card says the order is paid.', changes: [{ id: 'paid', element: { textContains: 'Order 12' }, change: 'text', from: 'Order 12', text: 'Order 12, paid' }] }, file([], 'h') as never, pairings as never, null, {});
  assert.equal(v.expectations[0].result, 'as-asked', 'the text change itself is as asked');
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
  const run = (changes: ExpectFile['changes']) => verify({ schema: 'expect/0.2', summary: 'A notice appears.', changes: [...expect.changes, ...changes] }, file([], 'h') as never, pairings, null, {});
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
  const region = run([{ id: 'bar', pattern: { within: { testId: 'toolbar' } }, change: 'size', direction: 'smaller' }]);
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

test('verify: an expectation that does not say "worse" never makes a worsened element or a removed control as asked (found by a review of side-effect grouping and pattern expectations)', () => {
  const pale = { color: 'rgb(230, 230, 230)', fontSize: '14px' };
  const base = [...top, btn('Pay', [0, 100, 200, 40], { contrast: 7 }), btn('Help', [0, 160, 200, 40]), el('span', [0, 220, 200, 20], { text: 'Total' }), el('svg', [0, 260, 16, 16])];
  const head = [...top, notice, btn('Pay', [0, 100, 200, 40], { contrast: 1.2, style: pale }), el('span', [0, 220, 200, 20], { text: 'Total' }), el('svg', [0, 260, 16, 16], { style: pale })];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const key = captureKey('pay', 'default', cond as never, 'web'); const pairings = new Map([[key, p]]) as never;
  assert.equal(p.diff.elements.find((e) => e.anchor.includes('Pay'))!.verdict, 'worsened');
  const run = (changes: ExpectFile['changes'], strict = false) => verify({ schema: 'expect/0.2', summary: 'A notice appears.', changes: [...expect.changes, ...changes] }, file([], 'h') as never, pairings, null, { strict });
  const plain = run([]); assert.equal(plain.pass, false); assert.equal(plain.byClient.web.sideEffectErrors, 2, 'Pay got worse and Help went');
  // Errors come first in the grouped list, are marked, and are never merged with a side effect that made nothing worse.
  assert.deepEqual(plain.sideEffectGroups.map((g) => g.error), [true, true, false]);
  assert.equal(plain.sideEffectGroups.reduce((n, g) => n + g.count, 0), plain.byClient.web.sideEffects);
  // One page-wide pattern, an element expectation and a values-only pattern, each with a direction the change really takes (the ratio is smaller,
  // the colour is lighter) and none saying "worse": every line is read, and the worsened button still fails.
  for (const x of [{ id: 'all', pattern: { within: { selectorContains: 'main' } }, change: 'contrast' as const, direction: 'smaller' as const }, { id: 'pay', element: { text: 'Pay' }, change: 'contrast' as const, direction: 'smaller' as const }, { id: 'v', pattern: { to: 'rgb(230, 230, 230)' }, change: 'colour' as const, direction: 'lighter' as const }]) {
    const v = run([x]); assert.notEqual(v.expectations.find((r) => r.id === x.id)!.result, 'not-checked', `${x.id}: the line is read, not refused`); assert.equal(v.pass, false, x.id); assert.ok(v.byClient.web.sideEffectErrors >= 2, x.id);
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
  const named = run([{ id: 'help', element: { text: 'Help' }, change: 'goes' }, { id: 'pay', element: { text: 'Pay' }, change: 'contrast', direction: 'worse' }, { id: 'icon', element: { tag: 'svg' }, change: 'colour', direction: 'lighter' }]);
  assert.equal(named.pass, true); assert.equal(named.byClient.web.sideEffects, 0);
  // `to` is read: another value names nothing. An empty matcher string matches nothing. Element and pattern together is a gap.
  assert.equal(run([{ id: 'v', pattern: { from: 'rgb(0, 0, 0)', to: 'rgb(1, 1, 1)' }, change: 'colour' }]).expectations.find((r) => r.id === 'v')!.result, 'not-applied');
  assert.equal(run([{ id: 'e', element: { selectorContains: '' }, change: 'colour', direction: 'lighter' }]).expectations.find((r) => r.id === 'e')!.result, 'expectation-error');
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
  const v = verify({ schema: 'expect/0.2', summary: 'A notice appears on home.', changes: [{ id: 'notice', element: { text: 'Notice' }, change: 'appears', screens: ['home'] }] }, clean as never, pairings, null, {});
  assert.equal(v.expectations[0].result, 'as-asked'); assert.equal(v.byClient.web.notApplied, 0);
  assert.equal(v.byClient.web.pass, false, 'every expectation is met and the client still fails'); assert.equal(v.pass, false);
  assert.equal(v.gaps.filter((g) => g.reason.startsWith('screen replaced')).length, 1);
  const on = verify({ schema: 'expect/0.2', summary: 'x', changes: [{ id: 'k', element: { text: 'Kept 0' }, change: 'colour', direction: 'darker', screens: ['pay'] }] }, clean as never, pairings, null, {});
  assert.ok(on.expectations[0].why.includes('replaced'));
});

test('an expectation that names nothing before the change is an expectation error, not "not applied"; check lists what each line names', async () => {
  const { check } = await import('../src/check.ts');
  const rows = (n: number) => Array.from({ length: n }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, depth: 2, sel: `main > div[data-testid="list"] > span:nth-of-type(${k + 1})` }));
  const list = el('div', [0, 300, 390, 900], { sel: 'main > div[data-testid="list"]' });
  const base = [...top, btn('Save', [0, 100, 200, 40]), list, ...rows(30)];
  const head = [...top, notice, btn('Save', [0, 100, 120, 40]), list, ...rows(30)];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never;
  const run = (changes: ExpectFile['changes'], strict = false) => verify({ schema: 'expect/0.2', summary: 'Save is narrower.', changes }, file([], 'h') as never, pairings, null, { strict });
  const save = { id: 'save', element: { role: 'button', name: 'Save' }, change: 'size' as const, direction: 'smaller' as const };
  // A matcher that is wrong: the fault is in the expect file.
  const wrong = run([save, { id: 'ghost', element: { testId: 'no-such-thing' }, change: 'size', direction: 'smaller' }]);
  const ghost = wrong.expectations.find((r) => r.id === 'ghost')!;
  assert.equal(ghost.result, 'expectation-error'); assert.equal(ghost.matchedBefore, 0);
  assert.deepEqual([wrong.byClient.web.expectationErrors, wrong.byClient.web.notApplied], [1, 0]); assert.equal(wrong.pass, false);
  // A matcher that is right, on an element that did not change: the change was not applied.
  const still = run([save, { id: 'row', element: { text: 'Row 3' }, change: 'colour', direction: 'darker' }]);
  const row = still.expectations.find((r) => r.id === 'row')!;
  assert.equal(row.result, 'not-applied'); assert.equal(row.matchedBefore, 1); assert.deepEqual([still.byClient.web.expectationErrors, still.byClient.web.notApplied], [0, 1]);
  // Screens that were not captured: an expectation error too.
  assert.equal(run([{ ...save, screens: ['elsewhere'] }]).expectations[0].result, 'expectation-error');
  // An appears line names nothing before the change by design; when nothing like it appears it is "not applied".
  assert.equal(run([save, { id: 'new', element: { text: 'No such notice' }, change: 'appears' }]).expectations[1].result, 'not-applied');
  // A line that names more than a third of a screen is flagged; it fails only with --strict.
  const wide = [save, { id: 'notice', element: { text: 'Notice' }, change: 'appears' as const }, { id: 'all-rows', pattern: { within: { testId: 'list' } }, change: 'size' as const, direction: 'smaller' as const }];
  const broad = run(wide);
  const alone = broad.tooBroad.filter((b) => !b.lines); assert.equal(alone.length, 1); assert.equal(alone[0].id, 'all-rows'); assert.equal(alone[0].matched, 31); assert.ok(alone[0].share > 0.33);
  assert.equal(run([save, wide[1]]).tooBroad.length, 0); assert.equal(run([save, wide[1]]).pass, true);
  assert.equal(run([save, wide[1]], true).pass, true, 'strict, nothing broad, no side effect');
  assert.equal(run([...wide.slice(0, 2), { id: 'all-rows', pattern: { within: { testId: 'list' } }, change: 'size' as const, direction: 'smaller' as const }], true).byClient.web.pass, false, 'strict fails a too-broad line');
  // check: the same resolution on the before capture alone.
  const c = check({ schema: 'expect/0.2', summary: 's', changes: [save, { id: 'ghost', element: { role: 'button', name: 'Sav' }, change: 'size', direction: 'smaller' }, wide[2], wide[1], { id: 'v', pattern: { to: 'rgb(1, 2, 3)' }, change: 'colour', direction: 'darker' }, { id: 'black', pattern: { from: 'rgb(0, 0, 0)' }, change: 'colour', direction: 'lighter' }] }, [cap(base)] as never, null);
  assert.deepEqual(c.lines.map((l) => l.status), ['ok', 'expectation-error', 'too-broad', 'resolved-after', 'resolved-after', 'too-broad']);
  assert.equal(c.pass, false); assert.equal(c.lines[0].screens[0].matched, 1); assert.ok(c.lines[0].screens[0].examples[0].includes('Save'));
  // The hint says what each part of the wrong matcher finds alone: the role finds the button, the name finds nothing.
  assert.deepEqual(c.lines[1].hints!.map((h) => [h.field, h.matched]), [['role', 1], ['name', 0]]); assert.ok(c.lines[1].hints![0].examples[0].includes('Save'));
  const there = check({ schema: 'expect/0.2', summary: 's', changes: [{ id: 'h', element: { text: 'Checkout' }, change: 'appears' }] }, [cap(base)] as never, null);
  assert.equal(there.lines[0].status, 'already-there'); assert.equal(there.pass, true);
});

test('check and verify agree on what a line names (found by a review of the corrections to pattern expectations and the check command)', async () => {
  const { check } = await import('../src/check.ts');
  const rows = (n: number, s: unknown) => Array.from({ length: n }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, style: s, sel: `main > span:nth-of-type(${k + 1})` }));
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  const base = [...top, el('span', [0, 100, 200, 20], { text: 'Total', sel: 'main > span.t' }), ...rows(30, grey)];
  const head = [...top, el('span', [0, 100, 200, 20], { text: 'Totals', sel: 'main > span.t' }), ...rows(30, dark)];
  const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never;
  const f = (changes: ExpectFile['changes'], accept?: ExpectFile['accept']): ExpectFile => ({ schema: 'expect/0.2', summary: 's', changes, ...(accept ? { accept } : {}) });
  const both2 = (x: ExpectFile) => ({ v: verify(x, file([], 'h') as never, pairings, null, {}), c: check(x, [cap(base)] as never, null) });
  // Named by the text it has only AFTER the change: nothing before, so an expectation error in both, although it matches afterwards.
  const after = both2(f([{ id: 't', element: { text: 'Totals' }, change: 'text', from: 'Total', text: 'Totals' }]));
  assert.equal(after.c.lines[0].status, 'expectation-error'); assert.equal(after.v.expectations[0].result, 'expectation-error'); assert.equal(after.v.pass, false);
  // Named by the text before, with the new text stated: as asked.
  const before = both2(f([{ id: 't', element: { text: 'Total' }, change: 'text', from: 'Total', text: 'Totals' }, { id: 'rows', pattern: { from: 'rgb(200, 200, 200)', to: 'rgb(90, 90, 90)' }, change: 'colour' }]));
  assert.equal(before.c.lines[0].status, 'ok'); assert.equal(before.v.expectations[0].result, 'as-asked');
  // A line both refuse: values for a kind that has none.
  const refused = both2(f([{ id: 's', pattern: { within: { tag: 'div' }, to: '120' }, change: 'size' }]));
  assert.equal(refused.c.lines[0].status, 'expectation-error'); assert.equal(refused.v.expectations[0].result, 'not-checked');
  // A screen it lists that was not captured, or a width: an expectation error in both, even when another listed screen matches.
  for (const extra of [{ screens: ['pay', 'no-such-screen'] }, { widths: [390, 1440] }]) {
    const r = both2(f([{ id: 't', element: { text: 'Total' }, change: 'text', from: 'Total', text: 'Totals', ...extra }]));
    assert.equal(r.c.lines[0].status, 'expectation-error'); assert.equal(r.v.expectations[0].result, 'expectation-error'); assert.ok(r.v.expectations[0].why.includes('not captured'));
  }
  // Breadth is measured for every kind of line: a pattern with only `to` (on what it took), and an accept line.
  const to = verify(f([{ id: 'to', pattern: { to: 'rgb(90, 90, 90)' }, change: 'colour', direction: 'darker' }]), file([], 'h') as never, pairings, null, { strict: true });
  assert.equal(to.tooBroad.length, 1); assert.equal(to.tooBroad[0].matched, 30); assert.equal(to.byClient.web.pass, false, 'strict fails a too-broad line');
  assert.equal(verify(f([{ id: 'to', pattern: { to: 'rgb(90, 90, 90)' }, change: 'colour', direction: 'darker' }]), file([], 'h') as never, pairings, null, {}).tooBroad.length, 1);
  const acc = [{ rule: 'c/overlap', element: { tag: 'span' }, screens: ['pay'], reason: 'r' }];
  const wideAccept = both2(f([{ id: 't', element: { text: 'Total' }, change: 'text', from: 'Total', text: 'Totals' }], acc));
  assert.ok(wideAccept.v.tooBroad.some((b) => b.id.startsWith('accept 1'))); assert.equal(wideAccept.c.lines[1].status, 'too-broad');
  // check keeps to the screens and widths a line names.
  const two = check(f([{ id: 't', element: { text: 'Total' }, change: 'text', from: 'Total', text: 'Totals', screens: ['pay'], widths: [390] }]), [cap(base), { ...cap(base), screen: { id: 'home', state: 'default' } }, { ...cap(base), conditions: { ...cond, width: 1440 } }] as never, null);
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
  const run = (changes: ExpectFile['changes']) => verify({ schema: 'expect/0.2', summary: 's', changes: [...expect.changes, ...changes] }, file([], 'h') as never, pairings, null, {});
  const row = (v: ReturnType<typeof run>) => v.differences.find((d) => d.selector.includes('button'))!;
  // A line whose direction is not "worse" (the ratio did get smaller, so the line is answered) excuses neither: side effect, error, and the reason names both changes.
  const none = run([{ id: 'c', element: { role: 'button' }, change: 'contrast', direction: 'smaller' }]);
  assert.equal(none.expectations.find((r) => r.id === 'c')!.result, 'as-asked'); assert.equal(row(none).expectation, 'c');
  assert.deepEqual([row(none).sort, row(none).error], ['side-effect', true]); assert.ok(row(none).why.includes('contrast') && row(none).why.includes('name')); assert.equal(none.pass, false);
  // "worse" for the contrast answers the contrast only: the lost label is still a stray worse change, and still an error.
  const one = run([{ id: 'c', element: { role: 'button' }, change: 'contrast', direction: 'worse' }]);
  assert.deepEqual([row(one).sort, row(one).error], ['side-effect', true]); assert.ok(row(one).why.includes('name (') && !row(one).why.includes('contrast (')); assert.equal(one.byClient.web.sideEffectErrors, 1); assert.equal(one.pass, false);
  // "worse" on a line of another kind (size) answers nothing here.
  const other = run([{ id: 's', element: { role: 'button' }, change: 'size', direction: 'worse' }]);
  assert.equal(other.byClient.web.sideEffectErrors, 1);
  // An asked element with an unasked change that is not for the worse: a side effect, and not an error.
  const b2 = [...top, btn('Go', [0, 100, 200, 40], { contrast: 7 })], h2 = [...top, notice, btn('Go', [0, 100, 120, 40], { contrast: 7, style: { color: 'rgb(10, 10, 10)', fontSize: '14px' } })];
  const p2 = diffCaptures(cap(b2) as never, cap(h2) as never);
  const v2 = verify({ schema: 'expect/0.2', summary: 's', changes: [...expect.changes, { id: 'go', element: { name: 'Go' }, change: 'size', direction: 'smaller' }] }, file([], 'h') as never, new Map([[captureKey('pay', 'default', cond as never, 'web'), p2]]) as never, null, {});
  const go = v2.differences.find((d) => d.anchor.includes('Go'))!; assert.deepEqual([go.sort, go.error], ['side-effect', false]); assert.equal(v2.pass, true);
  // Both said: no error. (The text went with the name, and no line asks for a text change, so the row is still a side effect.)
  const two = run([{ id: 'c', element: { role: 'button' }, change: 'contrast', direction: 'worse' }, { id: 'n', element: { role: 'button' }, change: 'name', direction: 'worse' }]);
  assert.equal(row(two).error, false); assert.equal(two.byClient.web.sideEffectErrors, 0); assert.equal(two.pass, true);
});

test('too broad: the share and the smallest screen are pinned, strict alone decides the failure, and lines are also measured together', async () => {
  const { check } = await import('../src/check.ts');
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  // 100 elements: the root, the heading, and 98 rows in four groups marked by a class: a 20, b 20, c 31, d 27.
  const group = (k: number) => (k < 20 ? 'a' : k < 40 ? 'b' : k < 71 ? 'c' : 'd');
  const rows = (changed: string) => Array.from({ length: 98 }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, style: changed.includes(group(k)) ? dark : grey, sel: `main > span.g${group(k)}:nth-of-type(${k + 1})` }));
  const base = [...top, ...rows('')]; assert.equal(base.length, 100);
  const key = captureKey('pay', 'default', cond as never, 'web');
  const f = (changes: ExpectFile['changes'], accept?: ExpectFile['accept']): ExpectFile => ({ schema: 'expect/0.2', summary: 's', changes, ...(accept ? { accept } : {}) });
  const line = (g: string) => ({ id: g, element: { selectorContains: `span.g${g}` }, change: 'colour' as const, direction: 'darker' as const });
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
  const sv = verify(f([{ id: 'all', element: { tag: 'span' }, change: 'colour', direction: 'darker' }]), file([], 'h') as never, new Map([[key, diffCaptures(cap(small) as never, cap([...top, ...rows('a').slice(0, 3)]) as never)]]) as never, null, {});
  assert.equal(sv.byClient.web.asAsked, 3); assert.equal(sv.tooBroad.length, 0);
  assert.equal(check(f([{ id: 'all', element: { tag: 'span' }, change: 'colour', direction: 'darker' }]), [cap(small)] as never, null).lines[0].status, 'ok');
  // An appears line is measured on the capture after the change, where its elements are.
  const news = Array.from({ length: 30 }, (_, k) => el('p', [200, 300 + 30 * k, 100, 20], { text: `New ${k}`, sel: `main > p.n:nth-of-type(${k + 1})` }));
  const ap = verify(f([{ id: 'new', element: { textContains: 'New ' }, change: 'appears' }]), file([], 'h') as never, new Map([[key, diffCaptures(cap(base.slice(0, 40)) as never, cap([...base.slice(0, 40), ...news]) as never)]]) as never, null, {});
  assert.equal(ap.expectations[0].result, 'as-asked'); assert.deepEqual(ap.tooBroad.map((b) => [b.id, b.matched, b.of]), [['new', 30, 70]]);
  // A pattern with only `to` that nothing took is "not applied": the capture before the change could not have resolved it.
  assert.equal(v('a', f([line('a'), { id: 'to', pattern: { to: 'rgb(1, 2, 3)' }, change: 'colour', direction: 'darker' }])).expectations[1].result, 'not-applied');
});

test('what a line names: a region asked to go is one element; a contrast value is read to 0.05; groups keep errors apart and count alpha', async () => {
  const { check } = await import('../src/check.ts');
  const list = el('div', [0, 300, 390, 900], { sel: 'main > div[data-testid="list"]' });
  const rows = Array.from({ length: 30 }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: `Row ${k}`, depth: 2, contrast: k === 0 ? 7.02 : 3, sel: `main > div[data-testid="list"] > span:nth-of-type(${k + 1})` }));
  const base = [...top, list, ...rows];
  const c = check({ schema: 'expect/0.2', summary: 's', changes: [{ id: 'g', pattern: { within: { testId: 'list' } }, change: 'goes' }, { id: 's', pattern: { within: { testId: 'list' } }, change: 'size', direction: 'smaller' }, { id: 'seven', pattern: { from: 7 }, change: 'contrast', direction: 'better' }] }, [cap(base)] as never, null);
  assert.deepEqual(c.lines.map((l) => l.matched), [1, 31, 1]);
  // Two elements with the same change in place: one now reaches past the right edge (worse), one does not. Two groups, never one.
  const wide = { ...got, scrollWidth: 600 };
  const b = [...top, el('span', [100, 100, 200, 20], { text: 'Far' }), el('span', [0, 140, 100, 20], { text: 'Near' }), el('i', [0, 200, 20, 20], { style: { color: 'rgba(0, 0, 0, 0.2)', fontSize: '14px' } })];
  const h = [...top, el('span', [300, 100, 200, 20], { text: 'Far' }), el('span', [200, 140, 100, 20], { text: 'Near' }), el('i', [0, 200, 20, 20], { style: { color: 'rgba(0, 0, 0, 1)', fontSize: '14px' } })];
  const p = diffCaptures(cap(b) as never, { ...cap(h), got: wide } as never);
  const v = verify({ schema: 'expect/0.2', summary: 's', changes: [{ id: 'h', element: { text: 'Checkout' }, change: 'colour', direction: 'darker' }] }, file([], 'h') as never, new Map([[captureKey('pay', 'default', cond as never, 'web'), p]]) as never, null, {});
  const moved = v.sideEffectGroups.filter((g) => g.what.includes('moved +200'));
  assert.deepEqual(moved.map((g) => [g.error, g.count]), [[true, 1], [false, 1]]);
  // A colour that only changed its alpha is sized by the alpha.
  assert.equal(v.sideEffectGroups.find((g) => g.what.includes('rgba(0, 0, 0, 0.2)'))!.size, 204);
});

// Found by a review of the combined share and the simplified "worse" rule.
test('lines are told apart by position, named by what is there before the change, and summed against both captures', async () => {
  const { check } = await import('../src/check.ts'); const { tooBroad } = await import('../src/verify.ts');
  // The limits themselves.
  assert.deepEqual([tooBroad(30, 100), tooBroad(31, 100), tooBroad(19, 19), tooBroad(20, 20), tooBroad(6, 20), tooBroad(7, 20)], [false, true, false, true, false, true]);
  const grey = { color: 'rgb(200, 200, 200)', fontSize: '14px' }, dark = { color: 'rgb(90, 90, 90)', fontSize: '14px' };
  const group = (k: number) => (k < 20 ? 'a' : k < 40 ? 'b' : k < 71 ? 'c' : 'd');
  const rows = (changed: string, text = (k: number) => `Row ${k}`) => Array.from({ length: 98 }, (_, k) => el('span', [0, 300 + 30 * k, 200, 20], { text: text(k), style: changed.includes(group(k)) ? dark : grey, sel: `main > span.g${group(k)}:nth-of-type(${k + 1})` }));
  const base = [...top, ...rows('')]; const key = captureKey('pay', 'default', cond as never, 'web');
  const f = (changes: ExpectFile['changes'], accept?: ExpectFile['accept']): ExpectFile => ({ schema: 'expect/0.2', summary: 's', changes, ...(accept ? { accept } : {}) });
  const line = (g: string, id = g) => ({ id, element: { selectorContains: `span.g${g}` }, change: 'colour' as const, direction: 'darker' as const });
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
  const borrowed = v(head2, f([line('a', 'x'), { id: 'x', element: { text: 'Totals' }, change: 'text', from: 'Total', text: 'Totals' }]), false, base2);
  assert.deepEqual(borrowed.expectations.map((r) => [r.result, r.matchedBefore]), [['as-asked', 20], ['expectation-error', 0]]);
  // A line takes only what it names before the change. One element says "Paid" before; forty-one do after, and all forty-one grew wider with
  // their new text (the direction the line states): the line is answered by one.
  const paid = v([...top, ...rows('', (k) => (k < 41 ? `Paid ${k}!` : `Row ${k}`)).map((e, k) => (k < 41 ? { ...e, box: [0, 300 + 30 * k, 220, 20] } : e))], f([{ id: 'p', element: { textContains: 'Paid' }, change: 'size', direction: 'larger' }]), false, [...top, ...rows('', (k) => (k === 0 ? 'Paid 0' : `Row ${k}`))]);
  assert.deepEqual([paid.byClient.web.asAsked, paid.byClient.web.sideEffects], [1, 40]); assert.equal(paid.expectations[0].matchedBefore, 1);
  // The sum is measured against the capture before the change even when the capture after it is much larger.
  const extra = Array.from({ length: 50 }, (_, k) => el('p', [200, 300 + 30 * k, 100, 20], { text: `New ${k}`, sel: `main > p.n:nth-of-type(${k + 1})` }));
  assert.deepEqual(v([...top, ...rows('ab'), ...extra], f([line('a'), line('b')])).tooBroad.map((b) => [b.id, b.matched, b.of]), [['all lines together', 40, 100]]);
  // What appeared counts in the sum, against the capture after the change: 20 named before and 30 that appeared are 50 of 130.
  const ap = v([...top, ...rows('a'), ...extra.slice(0, 30)], f([line('a'), { id: 'new', element: { textContains: 'New ' }, change: 'appears' }]));
  assert.deepEqual(ap.tooBroad.map((b) => [b.id, b.matched, b.of]), [['all lines together', 50, 130]]);
  // Two patterns with only `to` are summed on what they took.
  const mid = { color: 'rgb(120, 120, 120)', fontSize: '14px' };
  const twoTo = v([...top, ...rows('a').map((e, k) => (k >= 20 && k < 40 ? { ...e, style: mid } : e))], f([{ id: 't1', pattern: { to: 'rgb(90, 90, 90)' }, change: 'colour', direction: 'darker' }, { id: 't2', pattern: { to: 'rgb(120, 120, 120)' }, change: 'colour', direction: 'darker' }]));
  assert.deepEqual(twoTo.tooBroad.map((b) => [b.id, b.matched]), [['all lines together', 40]]);
  // Two accept lines are two lines.
  const acc = (g: string) => ({ rule: 'c/overlap', element: { selectorContains: `span.g${g}` }, screens: ['pay'], reason: 'r' });
  assert.ok(v([...top, ...rows('')], f([{ id: 'h', element: { text: 'Checkout' }, change: 'colour', direction: 'darker' }], [acc('a'), acc('b')])).tooBroad.some((b) => b.id === 'all lines together' && b.matched === 41 && b.lines!.length === 3));
  // A direction is read: "better" is not answered by a change that is neither, and a line that is answered (the colour did get lighter) never excuses a change for the worse on a tied measure.
  const b3 = [...top, btn('Pay', [0, 100, 200, 40], { contrast: 7 }), btn('Go', [0, 160, 200, 40], { contrast: 7 })];
  const h3 = [...top, notice, btn('Pay', [0, 100, 200, 40], { contrast: 1.2, style: { color: 'rgb(230, 230, 230)', fontSize: '14px' } }), btn('Go', [0, 160, 200, 40], { contrast: 6, style: { color: 'rgb(20, 20, 20)', fontSize: '14px' } })];
  const dir = verify({ schema: 'expect/0.2', summary: 's', changes: [...expect.changes, { id: 'go', element: { name: 'Go' }, change: 'contrast', direction: 'better' }, { id: 'pay', element: { name: 'Pay' }, change: 'colour', direction: 'lighter' }] }, file([], 'h') as never, pair(h3, b3), null, {});
  assert.equal(dir.expectations.find((r) => r.id === 'go')!.result, 'not-applied'); assert.equal(dir.expectations.find((r) => r.id === 'pay')!.result, 'as-asked');
  assert.ok(dir.differences.some((d) => d.anchor.includes('Pay') && d.error)); assert.equal(dir.byClient.web.sideEffectErrors, 1);
  // A screen a line lists, on which it names nothing, is an expectation error in both commands, although the line names something elsewhere.
  const home = { ...cap([...top, ...rows('').slice(0, 30)]), screen: { id: 'home', state: 'default' } };
  const two = new Map([[key, diffCaptures(cap(base2) as never, cap(head2) as never)], [captureKey('home', 'default', cond as never, 'web'), diffCaptures(home as never, home as never)]]) as never;
  const listed = f([{ id: 't', element: { text: 'Total' }, change: 'text', from: 'Total', text: 'Totals', screens: ['pay', 'home'] }]);
  const lv = verify(listed, { ...(file([], 'h') as object), coverage: { ...(file([], 'h') as { coverage: object }).coverage } } as never, two, null, {});
  assert.equal(lv.expectations[0].result, 'expectation-error'); assert.ok(lv.expectations[0].why.includes('home'));
  assert.equal(check(listed, [cap(base2), home] as never, null).lines[0].status, 'expectation-error');
  assert.equal(check(f([{ id: 't', element: { text: 'Total' }, change: 'text', from: 'Total', text: 'Totals', screens: ['pay'] }]), [cap(base2), home] as never, null).lines[0].status, 'ok');
});

// ---- Direction, page order, accept after review, existing fault revealed, new warnings (after an independent review of the second-app write-up and the line fixes) ----
const KEY = captureKey('pay', 'default', cond as never, 'web');
const pairOf = (base: unknown[], head: unknown[]) => new Map([[KEY, diffCaptures(cap(base) as never, cap(head) as never)]]);

test('direction: a line is as asked only when the change goes the way it says, and not when the same two captures are read the other way', () => {
  // One element, named by a test id so that it is found whatever its text, colour or place.
  const x = (o: Record<string, unknown> = {}, box = [40, 100, 200, 40]) => [...top, el('span', box, { sel: 'main > [data-testid="x"]', text: 'Total', contrast: 12, ...o })];
  const ask = (base: unknown[], head: unknown[], line: Record<string, unknown>) => verify({ schema: 'expect/0.2', summary: 's', changes: [{ id: 'x', element: { testId: 'x' }, ...line } as never] }, file([], 'h') as never, pairOf(base, head) as never, null, {}).expectations[0].result;
  const style = (color: string, opacity?: string) => ({ style: { color, fontSize: '14px', ...(opacity ? { opacity } : {}) } });
  const wide = x({}, [40, 100, 240, 40]), high = x({}, [40, 70, 200, 40]), leftward = x({}, [10, 100, 200, 40]);
  const grey = x(style('rgb(90, 90, 90)')), pale = x(style('rgb(200, 200, 200)')), bare = x({ text: undefined }), low = x({ contrast: 3 }), good = x({ contrast: 7 }), faint = x(style('rgb(0, 0, 0)', '0.2'));
  const cases: [string, unknown[], unknown[], Record<string, unknown>][] = [
    ['larger', x(), wide, { change: 'size', direction: 'larger' }], ['smaller', wide, x(), { change: 'size', direction: 'smaller' }],
    ['box larger', x(), wide, { change: 'box', direction: 'larger' }], ['box smaller', wide, x(), { change: 'box', direction: 'smaller' }],
    ['up', x(), high, { change: 'place', direction: 'up' }], ['down', high, x(), { change: 'place', direction: 'down' }],
    ['left', x(), leftward, { change: 'place', direction: 'left' }], ['right', leftward, x(), { change: 'place', direction: 'right' }],
    ['box up', x(), high, { change: 'box', direction: 'up' }], ['box right', leftward, x(), { change: 'box', direction: 'right' }],
    ['lighter', grey, pale, { change: 'colour', direction: 'lighter' }], ['darker', pale, grey, { change: 'colour', direction: 'darker' }],
    ['added', bare, x(), { change: 'text', direction: 'added' }], ['removed', x(), bare, { change: 'text', direction: 'removed' }],
    ['better', low, good, { change: 'contrast', direction: 'better' }], ['worse', good, low, { change: 'contrast', direction: 'worse' }],
    ['contrast larger', low, good, { change: 'contrast', direction: 'larger' }], ['contrast smaller', good, low, { change: 'contrast', direction: 'smaller' }],
    ['visibility worse', x(), faint, { change: 'visibility', direction: 'worse' }],
    ['colour from and to', grey, pale, { change: 'colour', from: 'rgb(90, 90, 90)', to: 'rgb(200, 200, 200)' }],
    ['text from and to', x(), x({ text: 'Totals' }), { change: 'text', from: 'Total', to: 'Totals' }],
    ['text from and text', x(), x({ text: 'Totals' }), { change: 'text', from: 'Total', text: 'Totals' }],
    ['contrast from and to', low, good, { change: 'contrast', from: 3, to: 7 }],
  ];
  for (const [name, base, head, line] of cases) {
    assert.equal(refusal({ element: { testId: 'x' }, ...line } as never), null, `${name}: the line can be read`);
    assert.equal(ask(base, head, line), 'as-asked', name);
    assert.ok(['not-applied', 'expectation-error'].includes(ask(head, base, line)), `${name}, read the other way: ${ask(head, base, line)}`);
  }
  // goesTheWay itself, on the neutral change of page order: no direction answers it.
  assert.equal(goesTheWay('up', { measure: 'box', what: 'place in the page order', base: 2, head: 3, direction: 'neutral' }), false);
});

test('direction: a line that does not say which way, or says a way its kind cannot go, is refused by check and by verify', async () => {
  const { check } = await import('../src/check.ts');
  const grey = { color: 'rgb(90, 90, 90)', fontSize: '14px' }, pale = { color: 'rgb(200, 200, 200)', fontSize: '14px' };
  // Everything about the button changes, so every kind of line would be answered if it were read.
  const base = [...top, btn('Save', [40, 100, 200, 40], { contrast: 3, style: grey })], head = [...top, el('button', [10, 70, 240, 40], { name: 'Store', text: 'Store', interactive: true, role: 'link', contrast: 7, style: { ...pale, opacity: '0.9' } })];
  const pairings = pairOf(base, head) as never;
  const both2 = (line: Record<string, unknown>) => { const xf = { schema: 'expect/0.2', summary: 's', changes: [{ id: 'x', element: { tag: 'button' }, ...line } as never] }; return { v: verify(xf, file([], 'h') as never, pairings, null, {}), c: check(xf, [cap(base)] as never, null) }; };
  const refused = (line: Record<string, unknown>, why: RegExp, name: string) => { const r = both2(line);
    assert.equal(r.c.lines[0].status, 'expectation-error', `check: ${name}`); assert.match(r.c.lines[0].why, why, `check: ${name}`); assert.equal(r.c.pass, false, `check: ${name}`);
    assert.equal(r.v.expectations[0].result, 'not-checked', `verify: ${name}`); assert.match(r.v.expectations[0].why, why, `verify: ${name}`);
    assert.ok(r.v.gaps.some((g) => why.test(g.reason)), `verify: ${name} is a gap`); assert.equal(r.v.byClient.web.asAsked, 0, `verify: ${name}`); assert.equal(r.v.pass, false, `verify: ${name}`); assert.equal(r.v.result, 'fail'); };
  for (const change of ['box', 'place', 'size', 'colour', 'contrast', 'text', 'name', 'role', 'visibility']) refused({ change }, /does not say which way/, `${change} with no direction`);
  // One value is not a direction: from alone, to alone, and the text afterwards alone.
  refused({ change: 'colour', from: 'rgb(90, 90, 90)' }, /does not say which way/, 'from alone'); refused({ change: 'colour', to: 'rgb(200, 200, 200)' }, /does not say which way/, 'to alone');
  refused({ change: 'text', text: 'Store' }, /does not say which way/, 'text alone');
  // A direction its kind cannot take.
  for (const [change, direction] of [['colour', 'larger'], ['colour', 'better'], ['text', 'better'], ['place', 'larger'], ['size', 'up'], ['contrast', 'lighter'], ['visibility', 'smaller'], ['role', 'darker']])
    refused({ change, direction }, new RegExp(`a ${change} change cannot go "${direction}"`), `${change} ${direction}`);
  refused({ change: 'goes', direction: 'removed' }, /says its direction by itself/, 'goes with a direction');
  // The same lines with a direction that fits are read (and here answered).
  for (const line of [{ change: 'size', direction: 'larger' }, { change: 'place', direction: 'up' }, { change: 'colour', direction: 'lighter' }, { change: 'contrast', direction: 'better' }, { change: 'text', from: 'Save', text: 'Store' }, { change: 'role', from: 'button', to: 'link' }]) {
    const r = both2(line); assert.equal(r.c.lines[0].status, 'ok', JSON.stringify(line)); assert.equal(r.v.expectations[0].result, 'as-asked', JSON.stringify(line)); }
});

// "Pay now" then "Cancel"; afterwards the two have changed places and "Pay now" is broken: tiny, off the page, unreadable, faint and covered.
const pageOrder = (payFirst: boolean) => {
  const ok = (text: string, y: number) => btn(text, [0, y, 200, 40], { contrast: 12 });
  const brokenPay = (y: number) => btn('Pay now', [-300, y, 4, 4], { contrast: 1.1, style: { color: 'rgb(0, 0, 0)', fontSize: '14px', opacity: '0.05' }, seen: { cut: 0, out: 0, covered: 5, by: 'x' } });
  return payFirst ? { base: [...top, ok('Pay now', 130), ok('Cancel', 180)], head: [...top, ok('Cancel', 130), brokenPay(180)] }
    : { base: [...top, ok('Cancel', 130), ok('Pay now', 180)], head: [...top, brokenPay(130), ok('Cancel', 180)] };
};

test('page order: a button that changed places and broke is measured, and fails compare and verify whatever the expectation says', () => {
  // Which of the two the common run keeps depends on their order: with "Pay now" first, "Cancel" is kept and the broken button is the one paired afterwards; with "Cancel" first it is the other way round.
  for (const payFirst of [true, false]) {
    const { base, head } = pageOrder(payFirst); const name = payFirst ? 'broken button paired after the common run' : 'broken button kept by the common run';
    const p = diffCaptures(cap(base) as never, cap(head) as never); const pairings = new Map([[KEY, p]]) as never;
    assert.deepEqual([p.diff.counts.gone, p.diff.counts.appeared], [0, 0], `${name}: nothing is read as gone or appeared`);
    const pay = p.diff.elements.find((e) => e.anchor.includes('Pay now'))!, cancel = p.diff.elements.find((e) => e.anchor.includes('Cancel'))!;
    assert.equal(pay.verdict, 'worsened', name); assert.deepEqual(pay.baseBox, [0, payFirst ? 130 : 180, 200, 40], `${name}: paired with the button it was`);
    assert.deepEqual(pay.changes.filter((c) => c.direction === 'worse').map((c) => c.measure).sort(), ['box', 'contrast', 'visibility', 'visibility'], name);
    assert.notEqual(cancel.verdict, 'worsened', name);
    // The button outside the common run carries the change of page order.
    assert.ok((payFirst ? pay : cancel).changes.some((c) => c.what === 'place in the page order' && c.direction === 'neutral'), name);
    const out = () => compareFiles(file([], 'h') as never, file([], 'b') as never, pairings);
    const cmp = out(); assert.ok(cmp.verdict.worsened! >= 1, name); assert.equal(cmp.verdict.goneControls, 0, name); assert.equal(cmp.verdict.pass, false, name); assert.equal(cmp.verdict.byClient!.web.pass, false, name);
    const run = (changes: ExpectFile['changes']) => verify({ schema: 'expect/0.2', summary: 'The two buttons change places.', changes }, out(), pairings, null, {});
    const broke = (v: ReturnType<typeof run>, why: string) => { assert.equal(v.pass, false, `${name}: ${why}`); assert.equal(v.result, 'fail', `${name}: ${why}`); assert.ok(v.byClient.web.sideEffectErrors >= 1, `${name}: ${why}`);
      assert.ok(v.differences.some((d) => d.anchor.includes('Pay now') && d.error && d.verdict === 'worsened'), `${name}: ${why}: the broken button is listed as an error`); };
    // Asked to go and to appear again: nothing went and nothing appeared, so neither line is met, and the broken button is still an error.
    const goes = { id: 'old', element: { name: 'Pay now' }, change: 'goes' as const }, appears = { id: 'new', element: { name: 'Pay now' }, change: 'appears' as const };
    const cancelUp = { id: 'cancel', element: { name: 'Cancel' }, change: 'place' as const, direction: (payFirst ? 'up' : 'down') as 'up' | 'down' };
    const ga = run([goes, appears]); broke(ga, 'goes and appears');
    for (const r of ga.expectations) assert.ok(['not-applied', 'expectation-error'].includes(r.result), `${name}: ${r.id} is ${r.result}`);
    assert.equal(ga.byClient.web.asAsked, 0, name);
    // A place line on the other button is met, and excuses nothing on the broken one.
    const pl = run([cancelUp]); broke(pl, 'a place line on Cancel'); assert.equal(pl.expectations[0].result, 'as-asked', name);
    const all = run([goes, appears, cancelUp]); broke(all, 'all three lines');
    assert.deepEqual(all.expectations.map((r) => r.result === 'as-asked'), [false, false, true], name);
    // Even a place line on the broken button itself does not make it as asked: it does not say "worse".
    const own = run([{ id: 'pay', element: { name: 'Pay now' }, change: 'place', direction: 'left' }, cancelUp]); broke(own, 'a place line on the broken button');
  }
});

test('page order: two buttons that merely changed places do not fail compare', () => {
  const ok = (text: string, y: number) => btn(text, [0, y, 200, 40], { contrast: 12 });
  const p = diffCaptures(cap([...top, ok('Pay now', 130), ok('Cancel', 180)]) as never, cap([...top, ok('Cancel', 130), ok('Pay now', 180)]) as never); const pairings = new Map([[KEY, p]]) as never;
  const out = compareFiles(file([], 'h') as never, file([], 'b') as never, pairings);
  assert.deepEqual(p.diff.counts, { changed: 2, moved: 0, worsened: 0, appeared: 0, gone: 0 });
  assert.equal(out.verdict.pass, true); assert.equal(out.verdict.worsened, 0); assert.equal(out.verdict.goneControls, 0);
  // The change of page order is neutral, and no direction answers it: a place line is met by the change of place beside it, never by the order alone.
  const order = p.diff.elements.flatMap((e) => e.changes).filter((c) => c.what === 'place in the page order');
  assert.ok(order.length >= 1); assert.ok(order.every((c) => c.measure === 'box' && c.direction === 'neutral'));
  const v = verify({ schema: 'expect/0.2', summary: 'The two buttons change places.', changes: [{ id: 'cancel', element: { name: 'Cancel' }, change: 'place', direction: 'up' }, { id: 'pay', element: { name: 'Pay now' }, change: 'place', direction: 'down' }] }, out, pairings, null, { strict: true });
  assert.deepEqual(v.expectations.map((r) => r.result), ['as-asked', 'as-asked']); assert.equal(v.pass, true); assert.equal(v.result, 'pass');
});

// Of two elements that swap, the common run keeps one and the other is the one paired out of order: that one carries the change. Both are paired and measured.
test('page order: of two buttons that changed places, the one paired out of order carries "place in the page order"; both are measured', () => {
  const ok = (text: string, y: number) => btn(text, [0, y, 200, 40], { contrast: 12 });
  const p = diffCaptures(cap([...top, ok('Pay now', 130), ok('Cancel', 180)]) as never, cap([...top, ok('Cancel', 130), ok('Pay now', 180)]) as never);
  const carries = (name: string) => p.diff.elements.find((e) => e.anchor.includes(name))!.changes.some((c) => c.measure === 'box' && c.what === 'place in the page order' && c.direction === 'neutral');
  assert.equal([carries('Pay now'), carries('Cancel')].filter(Boolean).length, 1);
  assert.equal(p.diff.counts.gone + p.diff.counts.appeared, 0); assert.equal(p.diff.elements.filter((e) => e.changes.some((c) => c.what === 'place')).length, 2);
});

test('accept after review: only a line marked afterReview accepts a new error on an element no expectation names, and the run is then never a clean pass', () => {
  const base = [...top, btn('Save', [0, 130, 200, 40])], head = [...top, notice, btn('Save', [0, 130, 200, 40])];
  const run = (accept?: ExpectFile['accept'], findings: unknown[] = [finding('thing', 'layout', [0, 130, 200, 40])]) => { const pairings = pairOf(base, head) as never;
    return verify({ ...expect, ...(accept ? { accept } : {}) }, compareFiles(file(findings, 'h') as never, file([], 'b') as never, pairings), pairings, null, {}); };
  const line = { rule: 'c/thing', element: { name: 'Save' }, screens: ['pay'], reason: 'Read by a person: the overlap is the design.' };
  // No accept line: the new error fails.
  const none = run(); assert.equal(none.pass, false); assert.equal(none.result, 'fail'); assert.equal(none.byClient.web.newErrors, 1); assert.equal(none.newErrors[0].affects, undefined, 'the button is not named');
  // An ordinary accept line that matches the rule, the screen and the element does not accept it, and is reported as a line that accepted nothing.
  const plain = run([line]); assert.equal(plain.pass, false); assert.equal(plain.result, 'fail'); assert.deepEqual([plain.byClient.web.newErrors, plain.byClient.web.acceptedErrors, plain.acceptedErrors.length], [1, 0, 0]);
  assert.ok(plain.gaps.some((g) => g.screen === '(expectation)' && /accept line 1 \(c\/thing\) accepted no new error/.test(g.reason)));
  // The same line, marked as added after review: accepted, listed, marked, and the result says so.
  const reviewed = run([{ ...line, afterReview: true }]);
  assert.equal(reviewed.pass, true); assert.equal(reviewed.result, 'passed-with-accepted-error'); assert.equal(reviewed.gaps.length, 0);
  assert.deepEqual([reviewed.byClient.web.newErrors, reviewed.byClient.web.acceptedErrors, reviewed.newErrors.length, reviewed.acceptedErrors.length], [0, 1, 0, 1]);
  const row = reviewed.acceptedErrors[0];
  assert.equal(row.afterReview, true); assert.equal(row.note, 'accepted after review, not named in the expectation'); assert.equal(row.reason, line.reason); assert.equal(row.rule, 'c/thing');
  // It still has to match: another rule, another element or another screen accepts nothing, and one line takes one error on a capture.
  for (const other of [{ rule: 'c/other' }, { element: { name: 'Send' } }, { screens: ['orders'] }, { widths: [1440] }]) { const r = run([{ ...line, afterReview: true, ...other }]);
    assert.equal(r.pass, false, JSON.stringify(other)); assert.equal(r.byClient.web.newErrors, 1, JSON.stringify(other)); assert.ok(r.gaps.some((g) => /accepted no new error/.test(g.reason)), JSON.stringify(other)); }
  const twice = run([{ ...line, afterReview: true }], [finding('thing', 'layout', [0, 130, 200, 40]), { ...finding('thing', 'layout', [0, 130, 200, 40]), id: 'second' }]);
  assert.deepEqual([twice.byClient.web.acceptedErrors, twice.byClient.web.newErrors], [1, 1]); assert.equal(twice.result, 'fail');
  // With no accepted error and nothing wrong, the result is a clean pass.
  const clean = run(undefined, []); assert.equal(clean.pass, true); assert.equal(clean.result, 'pass'); assert.equal(clean.acceptedErrors.length, 0);
  // On an element the expectation names, an ordinary line accepts and carries no mark; a line added after review is marked, without "not named". Neither is a clean pass.
  const named = (accept: ExpectFile['accept']) => { const pairings = pairOf(base, [...top, notice, btn('Save', [0, 130, 120, 40])]) as never;
    return verify({ ...expect, changes: [...expect.changes, { id: 'save', element: { name: 'Save' }, change: 'size', direction: 'smaller' }], accept }, compareFiles(file([finding('thing', 'layout', [0, 130, 120, 40])], 'h') as never, file([], 'b') as never, pairings), pairings, null, {}); };
  const ordinary = named([line]); assert.equal(ordinary.result, 'passed-with-accepted-error'); assert.equal(ordinary.pass, true);
  assert.deepEqual([ordinary.acceptedErrors[0].affects, ordinary.acceptedErrors[0].afterReview, ordinary.acceptedErrors[0].note], ['save', undefined, undefined]);
  const marked = named([{ ...line, afterReview: true }]); assert.equal(marked.result, 'passed-with-accepted-error');
  assert.deepEqual([marked.acceptedErrors[0].affects, marked.acceptedErrors[0].afterReview, marked.acceptedErrors[0].note], ['save', true, 'accepted after review']);
});

test('existing fault revealed: a new error on an element that was covered and is now fully visible, with nothing else changed on it, is not a new error', () => {
  const under = { cut: 0, out: 0, covered: 5, by: 'body > div.sheet' };
  const pay = (o: Record<string, unknown> = {}, box = [0, 130, 200, 40]) => btn('Pay now', box, { contrast: 12, ...o });
  const run = (headPay: unknown, box = [0, 130, 200, 40], basePay: unknown = pay({ seen: under })) => both([...top, basePay], [...top, notice, headPay], [], [finding('small-target', 'layout', box)]);
  // Covered at all five points before, uncovered after, the same box, colour and contrast: the fault was there and could not be seen.
  for (const [name, r] of [['uncovered', run(pay())], ['uncovered, with its points recorded', run(pay({ seen: { cut: 0, out: 0, covered: 0 } }))], ['no longer cut off', run(pay(), undefined, pay({ seen: { cut: 3, out: 0, covered: 0 } }))]] as const) {
    assert.equal(r.out.findings[0].status, 'revealed', name);
    assert.deepEqual([r.out.verdict.newErrors, r.out.verdict.revealedFaults, r.out.verdict.worsened], [0, 1, 0], name); assert.equal(r.out.verdict.pass, true, name); assert.equal(r.out.verdict.byClient!.web.newErrors, 0, name);
    assert.equal(r.v.newErrors.length, 0, name); assert.equal(r.v.revealedFaults.length, 1, name); assert.deepEqual([r.web.newErrors, r.web.revealedFaults], [0, 1], name);
    assert.deepEqual([r.v.revealedFaults[0].rule, r.v.revealedFaults[0].screen, r.v.revealedFaults[0].alsoAt], ['c/small-target', 'pay', []], name); assert.match(r.v.revealedFaults[0].why!, /existing fault revealed/, name);
    assert.equal(r.v.pass, true, name); assert.equal(r.v.result, 'pass', name);
  }
  // The same rule on the same element at another width, where it was already reported, is listed with it.
  const shown = run(pay()); const also = { ...finding('small-target', 'layout', [0, 130, 200, 40]), status: 'present', conditions: { ...cond, width: 1440 } };
  assert.deepEqual(verify(expect, { ...shown.out, findings: [...shown.out.findings, also] } as never, new Map([[KEY, shown.p]]) as never, null, {}).revealedFaults[0].alsoAt, ['1440x844-default-light']);
  // Anything else that changed on the button, and the error is new: its contrast, its box, its colour, its opacity.
  const fresh = (name: string, r: ReturnType<typeof run>) => { assert.equal(r.out.findings[0].status, 'new', name); assert.deepEqual([r.out.verdict.newErrors, r.out.verdict.revealedFaults], [1, 0], name); assert.equal(r.out.verdict.pass, false, name);
    assert.equal(r.v.revealedFaults.length, 0, name); assert.deepEqual([r.web.newErrors, r.web.revealedFaults], [1, 0], name); assert.equal(r.v.pass, false, name); };
  fresh('contrast also changed', run(pay({ contrast: 9 })));
  fresh('box also changed', run(pay({}, [0, 130, 180, 40]), [0, 130, 180, 40]));
  fresh('place also changed', run(pay({}, [0, 150, 200, 40]), [0, 150, 200, 40]));
  fresh('colour also changed', run(pay({ style: { color: 'rgb(40, 40, 40)', fontSize: '14px' } })));
  fresh('opacity also changed', run(pay({ style: { color: 'rgb(0, 0, 0)', fontSize: '14px', opacity: '0.8' } })));
  // Still partly covered, or partly cut off, after the change: not revealed.
  fresh('still partly covered', run(pay({ seen: { cut: 0, out: 0, covered: 2, by: 'body > div.sheet' } })));
  fresh('now partly cut off', run(pay({ seen: { cut: 1, out: 0, covered: 0 } })));
  // Fully visible before and after: nothing was revealed.
  fresh('never covered', run(pay(), undefined, pay()));
  // An element that appeared has no "before".
  fresh('appeared', both([...top], [...top, notice, pay()], [], [finding('small-target', 'layout', [0, 130, 200, 40])]));
});

test('new warnings: a new finding the checker calls a warning is listed apart, counted per client, and does not fail', () => {
  const warn = (rule: string, box: number[]) => ({ ...finding(rule, 'layout', box), severity: 'warning', checkerSeverity: 'warning' });
  const base = [...top, btn('Save', [0, 130, 200, 40]), el('span', [0, 200, 200, 20], { text: 'Total' })], head = [...top, notice, btn('Save', [0, 130, 200, 40]), el('span', [0, 200, 200, 20], { text: 'Total' })];
  const r = both(base, head, [warn('old-hint', [0, 200, 200, 20])], [warn('hint', [0, 130, 200, 40]), warn('old-hint', [0, 200, 200, 20])]);
  assert.deepEqual(r.out.findings.map((f) => f.status), ['new', 'present']);
  assert.deepEqual([r.out.verdict.newWarnings, r.out.verdict.newErrors, r.out.verdict.warnings], [1, 0, 2]); assert.equal(r.out.verdict.pass, true);
  assert.deepEqual(r.v.newWarnings.map((w) => [w.client, w.screen, w.rule, w.anchor]), [['web', 'pay', 'c/hint', 'hint']], 'the warning that was already there is not listed');
  assert.equal(r.web.newWarnings, 1); assert.equal(r.web.newErrors, 0); assert.equal(r.v.newErrors.length, 0);
  assert.equal(r.web.pass, true); assert.equal(r.v.pass, true); assert.equal(r.v.result, 'pass');
  // The same finding called an error by its checker is a new error, and no warning.
  const err = both(base, head, [], [finding('hint', 'layout', [0, 130, 200, 40])]);
  assert.deepEqual([err.v.newWarnings.length, err.web.newWarnings, err.web.newErrors], [0, 0, 1]); assert.equal(err.v.pass, false);
});

// ---- Found by a review of page order, direction, unstable content and the lock ----
const faintStyle = { color: 'rgb(0, 0, 0)', fontSize: '14px', opacity: '0.05' };
const allFive = { cut: 0, out: 0, covered: 5, by: 'body > div.sheet' };
const runWith = (base: unknown[], head: unknown[], x: ExpectFile, opts: { strict?: boolean } = {}) => { const pairings = pairOf(base, head); const out = compareFiles(file([], 'h') as never, file([], 'b') as never, pairings as never);
  const v = verify(x, out, pairings as never, null, opts); return { p: pairings.get(KEY)!, out, v, web: v.byClient.web }; };

// A review of the first corrections took the "appeared broken" rule out: it failed healthy additions. What is left is a stated limit (docs/compare-verify.md, 6a).
test('limit, pinned: an element that appeared is "appeared" whatever its state; only a checker finding on it fails the run', () => {
  const appear = (e: unknown, findings: unknown[] = []) => { const pairings = pairOf([...top], [...top, e]); const out = compareFiles(file(findings as never, 'h') as never, file([], 'b') as never, pairings as never); return { d: pairings.get(KEY)!.diff, out }; };
  const brokenPay = btn('Pay', [0, 160, 4, 4], { contrast: 1.1, style: faintStyle, seen: allFive });
  for (const [name, e] of [['a healthy text', el('p', [0, 60, 200, 20], { text: 'Hint' })], ['a healthy control', btn('Pay', [0, 60, 200, 40], { contrast: 12 })], ['a faint, covered, 4 px control', brokenPay]] as const) {
    const r = appear(e); assert.equal(r.d.elements.length, 1, name); assert.equal(r.d.elements[0].verdict, 'appeared', name); assert.deepEqual(r.d.elements[0].changes, [], name);
    assert.equal(r.out.verdict.worsened, 0, name); assert.equal(r.out.verdict.pass, true, name); }
  // A checker's error on the new control is a new error and fails.
  const withError = appear(brokenPay, [finding('target', '[button] "Pay"', [0, 160, 4, 4])]);
  assert.equal(withError.out.verdict.newErrors, 1); assert.equal(withError.out.verdict.pass, false);
});

test('limit, pinned: a text or control that moved in the page order and broke, with a new one in its old place, is read as a text change plus "appeared"', () => {
  const root = el('div', [0, 0, 390, 1600], { sel: 'main', depth: 0 }); const h1 = (t: string) => el('h1', [0, 0, 390, 40], { text: t }); const free = el('p', [0, 150, 390, 20], { text: 'Delivery free' });
  const title = { id: 'title', element: { tag: 'h1' }, change: 'text' as const, from: 'Checkout', to: 'Check out' };
  const x = (changes: ExpectFile['changes']): ExpectFile => ({ schema: 'expect/0.2', summary: 'The heading is two words.', changes });
  const line = (t: string, y: number, o: Record<string, unknown> = {}) => el('p', [0, y, 390, 20], { text: t, ...o });
  const s1 = runWith([root, h1('Checkout'), line('Total £40', 100), free], [root, h1('Check out'), line('Includes tax', 100), free, line('Total £40', 180, { style: faintStyle, seen: allFive })], x([title]));
  // The line in the old place is paired with the old line (a text change); the moved line appeared. Without a checker finding nothing fails.
  assert.equal(s1.p.diff.elements.find((e) => e.anchor === '"Total £40"')!.verdict, 'appeared'); assert.equal(s1.out.verdict.worsened, 0);
  // Without the new line in the old place the moved line is matched and measured: worsened, and both commands fail.
  const s2 = runWith([root, h1('Checkout'), line('Total £40', 100), free], [root, h1('Check out'), free, line('Total £40', 180, { style: faintStyle, seen: allFive })], x([title]));
  assert.equal(s2.p.diff.elements.find((e) => e.anchor === '"Total £40"')!.verdict, 'worsened'); assert.equal(s2.out.verdict.pass, false); assert.equal(s2.v.pass, false); assert.equal(s2.web.sideEffectErrors, 1);
  // Limit, pinned: the same with a control that was also renamed. A renamed control is a new control; nothing ties it to the old one.
  const base = [root, h1('Checkout'), btn('Pay now', [0, 100, 200, 40], { contrast: 12 }), free];
  const head = [root, h1('Check out'), btn('Apply code', [0, 100, 200, 40], { contrast: 12 }), free, btn('Pay', [0, 160, 4, 4], { contrast: 1.1, style: faintStyle, seen: allFive })];
  const r = runWith(base, head, x([title]));
  assert.equal(r.p.diff.elements.find((e) => e.anchor === '[button] "Pay"')!.verdict, 'appeared'); assert.equal(r.out.verdict.worsened, 0);
});

test('a control that shrinks under the touch target and stops being a control at the same time got worse', () => {
  const was = btn('Save', [0, 130, 200, 40]); const now = (box: number[], o: Record<string, unknown> = {}) => el('button', box, { text: 'Save', role: 'button', ...o });
  for (const [name, box] of [['in place', [0, 130, 4, 4]], ['and moved', [0, 150, 4, 4]]] as const) {
    const r = both([...top, was], [...top, notice, now([...box])]);
    const e = r.p.diff.elements.find((x) => x.tag === 'button')!;
    assert.equal(e.verdict, 'worsened', name); assert.deepEqual(e.baseBox, [0, 130, 200, 40], name);
    assert.ok(e.changes.some((c) => c.measure === 'box' && c.direction === 'worse' && /no longer a control/.test(c.note || '')), name);
    assert.equal(r.out.verdict.worsened, 1, name); assert.equal(r.out.verdict.pass, false, name); assert.equal(r.web.sideEffectErrors, 1, name); assert.equal(r.v.pass, false, name);
  }
  // It stays a control and shrinks: worse, as before. It was never a control, or it stays over the target: not worse.
  assert.equal(both([...top, was], [...top, notice, btn('Save', [0, 130, 4, 4])]).out.verdict.worsened, 1);
  assert.equal(both([...top, now([0, 130, 200, 40])], [...top, notice, now([0, 130, 4, 4])]).out.verdict.worsened, 0, 'never a control');
  assert.equal(both([...top, was], [...top, notice, now([0, 130, 100, 30])]).out.verdict.worsened, 0, 'no longer a control, and still over the target size');
});

test('"revealed" needs three of the five sample points covered or cut before; and it is said of new findings only', () => {
  const pay = (seen?: unknown) => btn('Pay now', [0, 130, 200, 40], { contrast: 12, ...(seen ? { seen } : {}) });
  const run = (seen: unknown, baseFindings: unknown[] = []) => both([...top, pay(seen)], [...top, notice, pay()], baseFindings, [finding('small-target', 'layout', [0, 130, 200, 40])]);
  const hid = (covered: number, cut = 0) => ({ cut, out: 0, covered, by: 'body > div.sheet' });
  for (const [name, seen] of [['one point covered', hid(1)], ['two points covered', hid(2)], ['one covered and one cut', hid(1, 1)], ['two cut', hid(0, 2)]] as const) {
    const r = run(seen); assert.equal(r.out.findings[0].status, 'new', name); assert.deepEqual([r.out.verdict.newErrors, r.out.verdict.revealedFaults], [1, 0], name);
    assert.equal(r.out.verdict.pass, false, name); assert.equal(r.v.revealedFaults.length, 0, name); assert.equal(r.web.newErrors, 1, name); assert.equal(r.v.pass, false, name);
  }
  for (const [name, seen] of [['three points covered', hid(3)], ['two covered and one cut', hid(2, 1)], ['one covered and two cut', hid(1, 2)]] as const) {
    const r = run(seen); assert.equal(r.out.findings[0].status, 'revealed', name); assert.deepEqual([r.out.verdict.newErrors, r.out.verdict.revealedFaults], [0, 1], name); assert.equal(r.v.pass, true, name);
  }
  // A finding the base run already has on that element is present, not revealed: the checker could see it.
  const known = run(hid(5), [finding('small-target', 'layout', [0, 130, 200, 40])]);
  assert.equal(known.out.findings[0].status, 'present'); assert.equal(known.out.verdict.revealedFaults, 0); assert.equal(known.v.revealedFaults.length, 0);
});

test('lighter and darker are not met when either colour is partly see-through; "added" needs nothing before', () => {
  const c = (base: string | null, head: string | null, measure: 'colour' | 'text' = 'colour') => ({ measure, what: 'background', base, head, direction: 'neutral' as const });
  assert.equal(goesTheWay('lighter', c('rgba(0, 0, 0, 0)', 'rgb(10, 10, 10)')), false, 'from transparent');
  assert.equal(goesTheWay('darker', c('rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)')), false, 'to transparent');
  assert.equal(goesTheWay('darker', c('rgb(255, 255, 255)', 'rgba(0, 0, 0, 0.5)')), false, 'to half see-through');
  assert.equal(goesTheWay('lighter', c('rgba(0, 0, 0, 0.99)', 'rgb(200, 200, 200)')), false, 'alpha just under 1');
  assert.equal(goesTheWay('darker', c('rgba(0, 0, 0, 0)', 'rgb(10, 10, 10)')), false, 'and the other way is not met either');
  // Opaque values, written either way, are still read.
  assert.equal(goesTheWay('lighter', c('rgb(0, 0, 0)', 'rgb(10, 10, 10)')), true); assert.equal(goesTheWay('lighter', c('rgba(0, 0, 0, 1)', 'rgb(10, 10, 10)')), true);
  assert.equal(goesTheWay('darker', c('rgb(255, 255, 255)', 'rgba(0, 0, 0, 1)')), true);
  // Through verify: the line is not as asked, and the change it does not answer is a side effect.
  const box = (bg: string) => [...top, el('div', [0, 100, 200, 40], { sel: 'main > [data-testid="x"]', text: 'Card', style: { color: 'rgb(0, 0, 0)', fontSize: '14px', backgroundColor: bg } })];
  const ask = (b: string, h: string, direction: 'lighter' | 'darker') => runWith(box(b), box(h), { schema: 'expect/0.2', summary: 's', changes: [{ id: 'x', element: { testId: 'x' }, change: 'colour', direction }] });
  const clear = ask('rgba(0, 0, 0, 0)', 'rgb(10, 10, 10)', 'lighter'); assert.equal(clear.v.expectations[0].result, 'not-applied'); assert.deepEqual([clear.web.asAsked, clear.web.sideEffects], [0, 1]); assert.equal(clear.v.pass, false);
  assert.equal(ask('rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)', 'darker').v.expectations[0].result, 'not-applied');
  assert.equal(ask('rgb(0, 0, 0)', 'rgb(10, 10, 10)', 'lighter').v.expectations[0].result, 'as-asked');
  // "added": a text that only changed was not added (mutation survivor M30).
  assert.equal(goesTheWay('added', c('Total', 'Totals', 'text')), false); assert.equal(goesTheWay('added', c(null, 'Totals', 'text')), true); assert.equal(goesTheWay('removed', c('Total', 'Totals', 'text')), false);
});

test('a place line does not excuse a change of size on the same element; a size or box line that goes the right way does', () => {
  const base = [...top, btn('Save', [0, 130, 200, 40])]; const head = [...top, btn('Save', [0, 100, 30, 30])];   // moved up and shrank, still over the target size
  const up = { id: 'up', element: { name: 'Save' }, change: 'place' as const, direction: 'up' as const };
  const run = (changes: ExpectFile['changes'], h = head, strict = false) => runWith(base, h, { schema: 'expect/0.2', summary: 'Save moves up.', changes }, { strict });
  const save = (r: ReturnType<typeof run>) => r.v.differences.find((d) => d.anchor.includes('Save'))!;
  const only = run([up]);
  assert.equal(only.p.diff.elements[0].changes[0].what, 'place and size'); assert.equal(only.p.diff.elements[0].verdict, 'changed');
  assert.deepEqual([save(only).sort, save(only).error, save(only).expectation], ['side-effect', false, 'up']); assert.match(save(only).why, /something not asked also changed on it: box \(place and size\)/);
  assert.deepEqual([only.web.asAsked, only.web.sideEffects, only.web.sideEffectErrors], [0, 1, 0]);
  assert.equal(only.v.sideEffectGroups.length, 1); assert.ok(only.v.sideEffectGroups[0].what.includes('size -170,-10 px'));
  assert.equal(run([up], head, true).v.pass, false, 'with --strict the side effect fails');
  // Two place lines are no better than one.
  assert.equal(save(run([up, { id: 'up-again', element: { name: 'Save' }, change: 'place', direction: 'up' }])).sort, 'side-effect');
  // With a size line or a box line that goes the way the size went: as asked.
  for (const extra of [{ id: 's', element: { name: 'Save' }, change: 'size' as const, direction: 'smaller' as const }, { id: 'b', element: { name: 'Save' }, change: 'box' as const, direction: 'smaller' as const }]) {
    const r = run([up, extra]); assert.equal(save(r).sort, 'as-asked', extra.id); assert.deepEqual([r.web.asAsked, r.web.sideEffects], [1, 0], extra.id); assert.equal(run([up, extra], head, true).v.pass, true, extra.id);
  }
  // A size line that goes the wrong way answers nothing, and the size change is still a side effect.
  const wrong = run([up, { id: 's', element: { name: 'Save' }, change: 'size', direction: 'larger' }]);
  assert.equal(save(wrong).sort, 'side-effect'); assert.equal(wrong.v.expectations.find((e) => e.id === 's')!.result, 'not-applied'); assert.equal(wrong.v.pass, false);
  // A change of place alone is as asked by the place line.
  const moved = run([up], [...top, btn('Save', [0, 100, 200, 40])]); assert.equal(save(moved).sort, 'as-asked'); assert.deepEqual([moved.web.asAsked, moved.web.sideEffects], [1, 0]);
});

test('a line added after review takes one error on a capture whatever its count, and a second such line is a gap', () => {
  const spans = [0, 1, 2].map((k) => el('span', [0, 200 + 30 * k, 200, 20], { text: `Row ${k}` }));
  const base = [...top, btn('Save', [0, 130, 200, 40]), ...spans], head = [...top, notice, btn('Save', [0, 130, 200, 40]), ...spans];
  const errs = [0, 1, 2].map((k) => finding('thing', 'layout', [0, 200 + 30 * k, 200, 20]));
  const run = (accept: ExpectFile['accept'], findings: unknown[]) => { const pairings = pairOf(base, head) as never; return verify({ ...expect, accept }, compareFiles(file(findings, 'h') as never, file([], 'b') as never, pairings), pairings, null, {}); };
  const line = { rule: 'c/thing', element: { tag: 'span' }, screens: ['pay'], reason: 'Read by a person.', afterReview: true };
  for (const count of [undefined, 3, 1000]) { const v = run([{ ...line, ...(count ? { count } : {}) }], errs);
    assert.deepEqual([v.byClient.web.acceptedErrors, v.byClient.web.newErrors, v.acceptedErrors.length, v.newErrors.length], [1, 2, 1, 2], `count ${count}`); assert.equal(v.pass, false, `count ${count}`); assert.equal(v.result, 'fail', `count ${count}`); }
  // One error, one line: passed with an accepted error, no gap.
  const one = run([{ ...line, count: 1000 }], errs.slice(0, 1)); assert.equal(one.result, 'passed-with-accepted-error'); assert.equal(one.gaps.length, 0);
  // Two lines marked afterReview, each of which accepts its one error: a gap, and the run fails.
  const second = { rule: 'c/other', element: { name: 'Save' }, screens: ['pay'], reason: 'Read by a person too.', afterReview: true };
  const two = run([line, second], [errs[0], finding('other', 'layout', [0, 130, 200, 40])]);
  assert.deepEqual([two.byClient.web.acceptedErrors, two.byClient.web.newErrors], [2, 0]);
  assert.ok(two.gaps.some((g) => g.screen === '(expectation)' && /more than one accept line is marked afterReview/.test(g.reason))); assert.equal(two.pass, false); assert.equal(two.result, 'fail');
  // The same two lines with only one of them marked: no such gap.
  const mixed = run([line, { ...second, afterReview: false }], [errs[0]]); assert.ok(!mixed.gaps.some((g) => /more than one accept line/.test(g.reason)));
});

test('the side-effect group of a change of page order says "place in the page order", with no NaN', () => {
  const ok = (text: string, y: number) => btn(text, [0, y, 200, 40], { contrast: 12 });
  // Only the order differs: each button keeps the place on the page the other had, so the order is the one change that the group names.
  const r = both([...top, ok('Pay now', 130), ok('Cancel', 180)], [...top, notice, ok('Cancel', 130), ok('Pay now', 180)]);
  const groups = r.v.sideEffectGroups; assert.ok(groups.length >= 1);
  assert.ok(groups.some((g) => g.what.split('; ').includes('place in the page order')), JSON.stringify(groups.map((g) => g.what)));
  for (const g of groups) { assert.ok(!/NaN|undefined/.test(g.what), g.what); assert.ok(Number.isFinite(g.size), `${g.what}: size ${g.size}`); }
  for (const d of r.v.differences) for (const c of d.changes) assert.ok(!/NaN/.test(c), c);
});

test('pairing order: a control is paired by its key before the leftovers between neighbours; plain text after them', () => {
  const mid = [el('span', [0, 180, 200, 20], { text: 'Subtotal' }), el('span', [0, 210, 200, 20], { text: 'Delivery' })];
  const A = (box: number[], o: Record<string, unknown> = {}) => btn('Pay now', box, { contrast: 12, ...o }), B = (box: number[]) => btn('Cancel', box, { contrast: 12 });
  // Two buttons change places around two lines that stay. Between the same neighbours each would be read as the other with a new label.
  const swap = diffCaptures(cap([...top, A([0, 130, 200, 40]), ...mid, B([0, 240, 200, 40])]) as never, cap([...top, B([0, 130, 200, 40]), ...mid, A([0, 240, 200, 40])]) as never);
  const of = (p: typeof swap, name: string) => p.diff.elements.find((e) => e.anchor.includes(name))!;
  assert.deepEqual([swap.diff.counts.gone, swap.diff.counts.appeared], [0, 0]);
  assert.deepEqual(of(swap, 'Pay now').baseBox, [0, 130, 200, 40]); assert.deepEqual(of(swap, 'Cancel').baseBox, [0, 240, 200, 40]);
  for (const name of ['Pay now', 'Cancel']) { assert.ok(!of(swap, name).changes.some((c) => c.measure === 'text' || c.measure === 'name'), `${name}: paired with itself, not renamed`); assert.ok(of(swap, name).changes.some((c) => c.what === 'place in the page order'), name); }
  // And the one that broke on the way is measured against itself.
  const broke = diffCaptures(cap([...top, A([0, 130, 200, 40]), ...mid, B([0, 240, 200, 40])]) as never, cap([...top, B([0, 130, 200, 40]), ...mid, A([0, 240, 4, 4], { contrast: 1.1, style: faintStyle, seen: allFive })]) as never);
  assert.equal(of(broke, 'Pay now').verdict, 'worsened'); assert.deepEqual(of(broke, 'Pay now').baseBox, [0, 130, 200, 40]); assert.notEqual(of(broke, 'Cancel').verdict, 'worsened');
  // Several controls with one key are paired in order: the first with the first.
  const edit = (y: number) => btn('Edit', [0, y, 80, 40], { contrast: 12 }); const three = [...mid, el('span', [0, 240, 200, 20], { text: 'Total' })];
  const dup = diffCaptures(cap([...top, edit(60), edit(110), ...three]) as never, cap([...top, ...three, edit(300), edit(350)]) as never);
  assert.deepEqual(dup.diff.elements.filter((e) => e.anchor.includes('Edit')).map((e) => [e.box[1], e.baseBox?.[1]]), [[300, 60], [350, 110]]);
  // Plain text: a time that moved on by a minute shows the text the row below had. It is the same cell with another text, not the cell below moved up.
  const rows = (first: number) => [0, 1, 2, 3].flatMap((k) => [el('span', [0, 100 + 30 * k, 200, 20], { text: `Order ${k}`, sel: `main > span.name:nth-of-type(${k})` }), el('span', [220, 100 + 30 * k, 150, 20], { text: k < 3 ? `${first + k} minutes ago` : '2 March', sel: `main > span.when:nth-of-type(${k})` })]);
  const time = diffCaptures(cap([...top, ...rows(5)]) as never, cap([...top, ...rows(6)]) as never);
  assert.deepEqual(time.diff.counts, { changed: 3, moved: 0, worsened: 0, appeared: 0, gone: 0 });
  for (const e of time.diff.elements) { assert.deepEqual(e.baseBox, e.box, e.anchor); assert.deepEqual(e.changes.map((c) => [c.measure, c.what]), [['text', 'text']], e.anchor); }
  assert.deepEqual(time.diff.elements.map((e) => [e.changes[0].base, e.changes[0].head]), [['5 minutes ago', '6 minutes ago'], ['6 minutes ago', '7 minutes ago'], ['7 minutes ago', '8 minutes ago']]);
  // Plain text that did change its place in the page order, with nothing of its tag left over beside it, is still paired by its key afterwards.
  const note = (y: number) => el('p', [0, y, 390, 20], { text: 'Prices include tax' });
  const text = diffCaptures(cap([...top, note(60), ...three]) as never, cap([...top, ...three, note(300)]) as never);
  assert.deepEqual([text.diff.counts.gone, text.diff.counts.appeared], [0, 0]); const moved = of(text, 'Prices include tax');
  assert.deepEqual(moved.baseBox, [0, 60, 390, 20]); assert.ok(moved.changes.some((c) => c.what === 'place in the page order' && c.direction === 'neutral'));
});
