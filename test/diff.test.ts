// Compare on measured values (src/diff.ts) and verify against a stated intent (src/verify.ts), on one small page in several versions.
// Run with the network closed: scripts/sandboxed.sh npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { run } from '../src/runner.ts';
import { serveDir } from '../src/serve.ts';
import { validate } from '../src/validate.ts';
import { compareFiles } from '../src/compare.ts';
import { pairRuns } from '../src/rundiff.ts';
import { diffFile, matchElements } from '../src/diff.ts';
import { verify } from '../src/verify.ts';
import type { ExpectFile, Workspace } from '../src/verify.ts';
import type { FindingsFile } from '../src/types.ts';
import { assertBrowserAllowed } from '../src/browser-guard.ts';
assertBrowserAllowed();   // these tests start a browser: on a machine with a browser queue they refuse to start outside it

const pages = path.resolve(import.meta.dirname, 'fixtures/pages');
const grid = { widths: [390], text: ['default' as const], themes: ['light' as const] };

// Runs every version once, then hands out comparisons of any two.
async function versions(names: string[]) {
  const server = await serveDir(pages); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-diff-')); const files: Record<string, FindingsFile> = {};
  for (const v of names) files[v] = (await run([{ id: 'payees', url: `${server.origin}/diff/index.html?v=${v}` }], { outDir: path.join(root, v || 'plain'), grid, quiet: true, saveCaptures: true })).file;
  await server.close();
  const compare = (base: string, head: string) => {
    const pr = pairRuns(path.join(root, base || 'plain'), path.join(root, head || 'plain'))!; const file = compareFiles(structuredClone(files[head]), files[base], pr.pairings);
    const p = [...pr.pairings.values()][0];
    return { file, pr, p, d: p.diff, of: (anchor: string) => p.diff.elements.filter((e) => e.anchor === anchor) };
  };
  return { compare, files, done: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('compare on measured values: moved, changed, worsened, appeared, gone', async () => {
  const t = await versions(['', 'tall', 'cover', 'faint', 'text,gone']);
  try {
    const same = t.compare('', '');
    assert.deepEqual(same.d.counts, { changed: 0, moved: 0, worsened: 0, appeared: 0, gone: 0 }, 'the same page twice: no element differs');
    assert.deepEqual(validate(diffFile([same.p], { startedAt: 'a' }, { startedAt: 'b' }, [])), [], 'the diff file matches its schema');

    // A line is added under the header: the list starts 48 px lower, every row is displaced by the same amount, and the row under the fixed notice is now another row.
    const tall = t.compare('', 'tall');
    assert.equal(tall.of('#hint').length, 1); assert.equal(tall.of('#hint')[0].verdict, 'appeared');
    assert.ok(tall.d.counts.moved >= 20, `rows and their cells moved together (${tall.d.counts.moved})`);
    assert.deepEqual(tall.d.groups.map((g) => [g.dx, g.dy]), [[0, 48]], 'one group, displaced 48 px down (the line and the gap above it)');
    assert.equal(tall.d.counts.worsened, 0, 'a row that slid under the notice or past the scroll edge did not get worse: ' + JSON.stringify(tall.d.elements.filter((e) => e.verdict === 'worsened').map((e) => [e.anchor, e.changes])));
    assert.equal(tall.file.verdict.newErrors, 0, 'no checker finding is new: ' + tall.file.findings.filter((f) => f.status === 'new' && f.checkerSeverity === 'error').map((f) => `${f.rule.id} ${f.element?.anchor}`).join(', '));
    assert.equal(tall.file.verdict.pass, true);
    // A finding the base run did not have, on a row that only moved with its neighbours: excused when more or less of the row is now in view
    // (a checker that looks at what is in view says of it what it said of the row that was there before), and new when the row stayed fully in view.
    const movedAt = (crossed: boolean) => tall.p.verdictOfHead.findIndex((v, j) => v === 'moved' && tall.p.crossedView.has(j) === crossed);
    const model = t.files['tall'].findings.find((f) => f.rule.kind !== 'contrast' && f.element)!;
    for (const [crossed, want] of [[true, ['present', 'moved']], [false, ['new', undefined]]] as const) {
      const j = movedAt(crossed); if (crossed && j < 0) continue;   // this page may have none; test/regressions.test.ts always has one
      assert.ok(j >= 0, 'the page has a moved row that stayed in view');
      const el = tall.p.head.elements[j]; const headPlus = structuredClone(t.files['tall']);
      headPlus.findings.push({ ...structuredClone(model), id: 'made-up-0001', checkerSeverity: 'error', element: { selector: el.sel, anchor: 'made up', box: el.box } });
      const made = compareFiles(headPlus, t.files[''], tall.pr.pairings).findings.find((f) => f.id === 'made-up-0001')!;
      assert.deepEqual([made.status, made.matched], want);
    }

    // The button slides over the search box.
    const cover = t.compare('', 'cover');
    const search = cover.d.elements.find((e) => e.selector.endsWith('#search'))!;
    assert.equal(search.verdict, 'worsened'); assert.ok(search.changes.some((c) => c.what.startsWith('points covered') && c.direction === 'worse'));
    assert.equal(cover.file.verdict.pass, false, 'a worsened element fails the comparison'); assert.ok(cover.file.verdict.worsened! >= 1);
    assert.equal(t.compare('cover', '').d.elements.find((e) => e.selector.endsWith('#search'))!.verdict, 'changed', 'read the other way it is a change for the better, not worsened');

    // The amounts turn faint.
    const faint = t.compare('', 'faint');
    const amounts = faint.d.elements.filter((e) => e.changes.some((c) => c.measure === 'contrast'));
    assert.equal(amounts.length, 16); assert.ok(amounts.every((e) => e.verdict === 'worsened'));
    assert.ok(faint.file.verdict.newErrors! > 0, 'and the contrast checkers report new errors on them');
    assert.equal(t.compare('faint', '').file.verdict.pass, true, 'read the other way: nothing worse, nothing new');

    // The title text changes and one row is removed.
    const tg = t.compare('', 'text,gone');
    const title = tg.d.elements.find((e) => e.selector.endsWith('#title'))!;
    assert.equal(title.verdict, 'changed'); assert.ok(title.changes.some((c) => c.measure === 'text' && c.base === 'Payees' && c.head === 'People'));
    assert.deepEqual(tg.d.elements.filter((e) => e.verdict === 'gone').map((e) => e.anchor).sort(), ['"3.00"', '"Payee 3"', 'div'], 'the removed row and its two cells are gone, and no other row');
    assert.equal(tg.d.counts.appeared, 0); assert.ok(tg.d.groups.some((g) => g.dy === -40), 'the rows after it moved up together');
  } finally { t.done(); }
});

test('matching survives a new wrapper and a changed text', () => {
  const el = (tag: string, text?: string, sel = tag) => ({ sel, tag, box: [0, 0, 10, 10] as [number, number, number, number], style: {}, ...(text ? { text } : {}) });
  const base = [el('div'), el('h1', 'Title'), el('p', 'One'), el('p', 'Two'), el('button', 'Save')];
  const head = [el('div'), el('section'), el('h1', 'Title'), el('p', 'One'), el('p', 'Deux'), el('button', 'Save')];
  const { baseOf } = matchElements(base as any, head as any);
  assert.deepEqual([...baseOf], [0, -1, 1, 2, 3, 4], 'the wrapper is new; the paragraph whose text changed is still the same paragraph');
  // A button in its own wrapper is added between two others: each bare wrapper stays with the button inside it.
  const d = (depth: number, tag: string, text?: string) => ({ ...el(tag, text), depth });
  const bar = [d(0, 'div'), d(1, 'div'), d(2, 'button', 'Theme'), d(1, 'div'), d(2, 'button', 'Server')];
  const bar2 = [d(0, 'div'), d(1, 'div'), d(2, 'button', 'Theme'), d(1, 'div'), d(2, 'button', 'News'), d(1, 'div'), d(2, 'button', 'Server')];
  assert.deepEqual([...matchElements(bar as any, bar2 as any).baseOf], [0, 1, 2, -1, -1, 3, 4], 'the new wrapper and its button appeared; the last wrapper is still the last wrapper');
});

test('verify sorts differences: as asked, consequence, side effect, not applied; one verdict per client', async () => {
  const t = await versions(['', 'tall', 'tall,colour', 'tall,faint']);
  try {
    const hint: ExpectFile = { schema: 'expect/0.2', summary: 'Add a hint line under the header.', changes: [{ id: 'hint', element: { id: 'hint' }, change: 'appears' }] };
    assert.deepEqual(validate(hint), []);
    const go = (head: string, x: ExpectFile, ws: Workspace | null = null, strict = false) => { const c = t.compare('', head); return verify(x, c.file, c.pr.pairings, ws, { strict }); };

    const ok = go('tall', hint);
    assert.deepEqual(validate(ok), [], 'the verify file matches its schema');
    assert.equal(ok.pass, true, JSON.stringify(ok.differences.filter((d) => d.sort === 'side-effect').slice(0, 3)));
    assert.equal(ok.byClient.web.asAsked, 1);
    assert.ok(ok.byClient.web.consequences >= 20, 'the displaced rows are consequences of the asked change');
    // Only "moved" is a free consequence. The two boxes that grew around the new line changed size, and no expectation names them: side effects.
    const grew = ok.differences.filter((d) => d.sort === 'side-effect');
    assert.equal(grew.length, 2); assert.ok(grew.every((d) => d.verdict === 'changed' && d.changes.every((c) => /^box \((place and )?size\)/.test(c)) && !d.error), JSON.stringify(grew));
    assert.equal(ok.byClient.web.sideEffects, 2); assert.equal(go('tall', hint, null, true).pass, false, 'with --strict an unnamed change of size fails');
    assert.ok(ok.differences.every((d) => d.sort !== 'consequence' || d.verdict === 'appeared'), 'no element that changed is listed as a consequence');

    const colour = go('tall,colour', hint);
    assert.equal(colour.byClient.web.sideEffects, 3, 'the button changed colour and nobody asked'); assert.deepEqual(colour.differences.filter((d) => d.sort === 'side-effect' && d.changes.some((c) => c.startsWith('colour'))).map((d) => d.anchor), ['#add']);
    assert.equal(colour.pass, true, 'a side effect that made nothing worse does not fail by default');
    assert.equal(go('tall,colour', hint, null, true).pass, false, 'with --strict it does');

    const faint = go('tall,faint', hint);
    assert.equal(faint.pass, false); assert.equal(faint.byClient.web.sideEffectErrors, 16, 'sixteen amounts got worse and nobody asked');
    assert.ok(faint.byClient.web.newErrors > 0);
    // The same run with no checker finding left as new still fails, on the elements that got worse.
    const quiet = t.compare('', 'tall,faint'); for (const f of quiet.file.findings) f.status = 'present';
    const worseOnly = verify(hint, quiet.file, quiet.pr.pairings, null, {});
    assert.equal(worseOnly.byClient.web.newErrors, 0); assert.equal(worseOnly.byClient.web.sideEffectErrors, 16); assert.equal(worseOnly.pass, false, 'a side effect that made something worse fails by itself');

    const notApplied = go('tall', { schema: 'expect/0.2', summary: 'Rename the page.', changes: [{ id: 'rename', element: { id: 'title' }, change: 'text', from: 'Payees', text: 'People' }] });
    assert.equal(notApplied.pass, false); assert.equal(notApplied.expectations[0].result, 'not-applied');
    assert.ok(notApplied.byClient.web.sideEffects > 0, 'and what did change was not asked for');

    // Two clients in the workspace, one captured: the other is reported as not checked, and the run fails.
    const ws: Workspace = { schema: 'workspace/0.1', repositories: [{ name: 'site', path: '.', client: 'web' }, { name: 'app', path: '../app', client: 'ios' }], elements: { hint: { web: { id: 'hint' }, ios: { id: 'hintLabel' } } } };
    assert.deepEqual(validate(ws), []);
    const two = go('tall', { schema: 'expect/0.2', summary: 'Add a hint line under the header.', changes: [{ id: 'hint', element: 'hint', change: 'appears' }] }, ws);
    assert.equal(two.byClient.web.pass, true); assert.equal(two.byClient.ios.checked, false); assert.equal(two.byClient.ios.pass, false);
    assert.equal(two.pass, false, 'a client that was not checked is not a pass');
    assert.equal(two.expectations.find((r) => r.client === 'ios')!.result, 'not-checked');
    const webOnly = go('tall', { schema: 'expect/0.2', summary: 'Add a hint line under the header.', changes: [{ id: 'hint', element: 'hint', change: 'appears', clients: ['web'] }] }, ws);
    assert.equal(webOnly.byClient.web.pass, true); assert.equal(webOnly.pass, false, 'the workspace has an ios client with no capture: still not a pass for the product');
  } finally { t.done(); }
});
