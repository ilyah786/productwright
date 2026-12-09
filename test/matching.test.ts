// A finding that reports a part of an element (the overlapping strip of a row, not the row) cannot be placed by its box. It is placed on the
// smallest element of its own run that has its anchor and holds its box, and compared with the same element of the other run, which is found
// by the captures and not by its name. So a row that was renamed keeps its old findings, and gets no excuse for a new one.
// Made-up runs written to a temporary folder. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cli = path.join(import.meta.dirname, '..', 'src', 'cli.ts');
const cond = { width: 390, height: 844, text: 'default', theme: 'light' };
const got = { innerWidth: 390, innerHeight: 844, clientWidth: 390, scrollWidth: 390, scrollHeight: 900 };
const el = (tag: string, box: number[], o: Record<string, unknown> = {}) => ({ sel: `main > ${tag}:nth-of-type(${box[1]})`, tag, depth: 1, box, style: { color: 'rgb(0, 0, 0)', fontSize: '14px' }, ...o });
// A list of rows; each is a button whose accessible name starts with what the avatar shows.
const page = (avatar: (k: number) => string, n = 10) => [el('div', [0, 0, 390, 900], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: 'Chats' }),
  ...Array.from({ length: n }, (_, k) => el('button', [16, 60 + k * 60, 358, 56], { role: 'button', interactive: true, name: `${avatar(k)} Person ${k} said something`, sel: `main > button:nth-of-type(${k + 1})` }))];
// As the page writes it: no role in front for a native button (the capture writes "[button] ...").
const anchor = (avatar: string, k: number) => `"${`${avatar} Person ${k} said something`.slice(0, 40)}"`;
const strip = (rule: string, anchorText: string, box: number[], severity = 'error') => ({ id: rule + anchorText + box.join(), client: 'web', status: 'not-compared', screen: 'chats', state: 'default', conditions: cond, element: { selector: 'x', anchor: anchorText, box },
  rule: { id: rule, checker: 'c', checkerVersion: '1', licence: 'MIT', kind: 'fit' }, severity, checkerSeverity: severity, message: 'm', screenshot: null });
let at = 0;
function writeRun(root: string, name: string, elements: unknown[], findings: unknown[]): string {
  const dir = path.join(root, name); fs.mkdirSync(path.join(dir, 'captures', 'chats'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'captures', 'chats', 'c.json'), JSON.stringify({ schema: 'capture/0.2', client: 'web', screen: { id: 'chats', state: 'default' }, conditions: cond, got, elements }));
  const started = new Date(Date.UTC(2026, 0, 2, 0, at++)).toISOString();
  fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify({ schema: 'findings/0.3', tool: { name: 't', version: '0' }, run: { startedAt: started, finishedAt: started, checkers: [{ id: 'c', version: '1', licence: 'MIT' }], thresholds: {}, repeat: {}, unseededWorkers: [], largestTextPx: 0, comparedWith: null },
    coverage: { selected: ['chats'], checked: ['chats'], gaps: [], ratio: 1 }, verdict: { pass: true, findings: findings.length, errors: 0, warnings: 0, newErrors: null, worsened: null, gaps: 0, byClient: {} }, findings }));
  return path.join(dir, 'findings.json');
}
let n = 0;
function cmp(root: string, base: string, head: string, extra: string[] = []) {
  const dir = path.join(root, `out${n++}`); const r = spawnSync(process.execPath, [cli, 'compare', '--base', base, '--head', head, '--out', dir, ...extra], { encoding: 'utf8' });
  const f = JSON.parse(fs.readFileSync(path.join(dir, 'findings.json'), 'utf8'));
  return { code: r.status, out: r.stdout + r.stderr, f, status: f.findings.map((x: { status: string; matched?: string }) => `${x.status}${x.matched ? '/' + x.matched : ''}`) };
}
const before = (k: number) => `user_${k}`, after = (k: number) => `U${k}`;

test('a finding on a part of a row that was renamed is the finding that was already there', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  // Row 8 is half under a fixed bar: the checker reports the strip that is covered, 44 x 24.
  const base = writeRun(root, 'b', page(before), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24])]);
  const same = cmp(root, base, writeRun(root, 'h', page(after), [strip('covered', anchor(after(8), 8), [16, 572, 44, 24])]));
  assert.equal(same.code, 0, same.out); assert.deepEqual(same.status, ['present/element']); assert.equal(same.f.verdict.newErrors, 0);
  // The row moved down by 8 px with its strip: still the same finding.
  const moved = page(after); (moved[10] as { box: number[] }).box = [16, 548, 358, 56];
  assert.deepEqual(cmp(root, base, writeRun(root, 'h2', moved, [strip('covered', anchor(after(8), 8), [16, 580, 44, 24])])).status, ['present/element']);
});

test('a renamed row gets no excuse: another size, a second finding, another rule, another row and a finding that was not there are all new', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const base = writeRun(root, 'b', page(before), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24])]);
  const one = (name: string, findings: unknown[]) => cmp(root, base, writeRun(root, name, page(after), findings));
  // More of the row is covered than before.
  const bigger = one('h1', [strip('covered', anchor(after(8), 8), [16, 560, 44, 36])]); assert.deepEqual(bigger.status, ['new']); assert.equal(bigger.code, 1);
  // Two strips where there was one: one is new.
  assert.deepEqual(one('h2', [strip('covered', anchor(after(8), 8), [16, 572, 44, 24]), strip('covered', anchor(after(8), 8), [300, 572, 44, 24])]).status.sort(), ['new', 'present/element']);
  // The same strip reported twice where it was reported once: one base finding explains one head finding.
  assert.deepEqual(one('h2b', [strip('covered', anchor(after(8), 8), [16, 572, 44, 24]), strip('covered', anchor(after(8), 8), [16, 572, 44, 24])]).status, ['present/element', 'new']);
  assert.deepEqual(one('h3', [strip('clipped', anchor(after(8), 8), [16, 572, 44, 24])]).status, ['new']);
  assert.deepEqual(one('h4', [strip('covered', anchor(after(7), 7), [16, 512, 44, 24])]).status, ['new']);
  // Nothing in the base: new, whatever the name.
  const clean = writeRun(root, 'b0', page(before), []);
  assert.deepEqual(cmp(root, clean, writeRun(root, 'h5', page(after), [strip('covered', anchor(after(8), 8), [16, 572, 44, 24])])).status, ['new']);
  // A warning that became an error is new.
  const warn = writeRun(root, 'bw', page(before), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24], 'warning')]);
  assert.deepEqual(cmp(root, warn, writeRun(root, 'h6', page(after), [strip('covered', anchor(after(8), 8), [16, 572, 44, 24])])).status, ['new']);
  // A finding with the box of the whole row is not explained by a strip, nor the other way round.
  assert.deepEqual(one('h7', [strip('covered', anchor(after(8), 8), [16, 540, 358, 56])]).status, ['new']);
});

test('a finding that cannot be placed at all is still compared by its anchor, as before', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const f = () => [strip('covered', '#nowhere', [16, 572, 44, 24])];
  assert.deepEqual(cmp(root, writeRun(root, 'b', page(before), f()), writeRun(root, 'h', page(after), f())).status, ['present/anchor']);
});

test('the wrap rule is a warning everywhere (the author, 4 December): a new one does not fail a comparison, and it is counted as a new warning', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const wrap = (k: number) => { const s = strip('textFlow:broken-multiline-button', anchor(after(k), k), [16, 60 + k * 60, 358, 56]); (s.rule as { checker: string }).checker = 'playwright-layout-inspector'; return s; };
  const run2 = (name: string, els: unknown[], findings: unknown[]) => { const p = writeRun(root, name, els, findings); const j = JSON.parse(fs.readFileSync(p, 'utf8')); j.run.checkers = [{ id: 'playwright-layout-inspector', version: '1', licence: 'MIT' }]; fs.writeFileSync(p, JSON.stringify(j)); return p; };
  const r = cmp(root, run2('b', page(before), []), run2('h', page(after), [wrap(1), wrap(3)]));
  assert.equal(r.code, 0, r.out); assert.equal(r.f.verdict.newErrors, 0); assert.equal(r.f.verdict.newWarnings, 2); assert.deepEqual(r.f.findings.map((x: { checkerSeverity: string }) => x.checkerSeverity), ['warning', 'warning']);
});

// From a review of the share count and finding matching. A list of 14 rows, `dy` px lower. Each row carries its sample points; none is cut or covered.
const list = (avatar: (k: number) => string, dy = 0) => page(avatar, 14).map((e, k) => (k < 2 ? e : { ...e, box: [16, e.box[1] + dy, 358, 56], seen: { cut: 0, out: 0, covered: 0 } }));

// The blocker of that review.
test('a new finding on a part of a row that only moved is new; only a finding on the whole row has the "moved" excuse', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const base = writeRun(root, 'b', list(before), []);
  // The list is 30 px higher. The last row was 4 px inside the window and is now 34 px inside: it moved and crossed the edge.
  const part = cmp(root, base, writeRun(root, 'h', list(before, -30), [strip('covered', anchor(before(13), 13), [150, 830, 60, 14])]));
  assert.deepEqual(part.status, ['new'], part.out); assert.equal(part.code, 1); assert.equal(part.f.verdict.newErrors, 1);
  const renamed = cmp(root, base, writeRun(root, 'h2', list(after, -30), [strip('covered', anchor(after(13), 13), [150, 830, 60, 14])]));
  assert.deepEqual(renamed.status, ['new']); assert.equal(renamed.code, 1);
  // The standing design: a finding on the whole row that moved and crossed the edge is excused.
  const whole = cmp(root, base, writeRun(root, 'h3', list(before, -30), [strip('covered', anchor(before(13), 13), [16, 810, 358, 56])]));
  assert.deepEqual(whole.status, ['present/moved']); assert.equal(whole.code, 0, whole.out);
  // verify counts the part-finding as a new error and fails.
  const expect = path.join(root, 'expect.json'); fs.writeFileSync(expect, JSON.stringify({ schema: 'expect/0.2', summary: 'The list moves up.', changes: [{ id: 'l', element: { role: 'button', nameContains: 'Person' }, change: 'place' }] }));
  const out = path.join(root, 'v'); const r = spawnSync(process.execPath, [cli, 'verify', '--expect', expect, '--base', base, '--head', path.join(root, 'h', 'findings.json'), '--out', out], { encoding: 'utf8' });
  const v = JSON.parse(fs.readFileSync(path.join(out, 'verify.json'), 'utf8'));
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.equal(v.newErrors.length, 1); assert.equal(v.pass, false);
});

// Finding 2 of the review of the share count and finding matching; it stands after a review of part-finding matching.
test('a limit that stands: an old part-finding that can be placed on one side only is new; a part-finding is never compared by anchor', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const inRow = [16, 572, 44, 24], sticksOut = [12, 572, 44, 24];   // 4 px out of its row: no element holds it
  // Before the change the strip sticks out of the row; after, it does not. The same finding, the same name: counted as new (a false fail).
  const a = cmp(root, writeRun(root, 'b1', page(before), [strip('covered', anchor(before(8), 8), sticksOut)]), writeRun(root, 'h1', page(before), [strip('covered', anchor(before(8), 8), inRow)]));
  assert.deepEqual(a.status, ['new'], a.out); assert.equal(a.code, 1);
  // The other way round.
  const b = cmp(root, writeRun(root, 'b2', page(before), [strip('covered', anchor(before(8), 8), inRow)]), writeRun(root, 'h2', page(before), [strip('covered', anchor(before(8), 8), sticksOut)]));
  assert.deepEqual(b.status, ['new'], b.out); assert.equal(b.code, 1);
  // One base finding explains one head finding: matched on its element, it is not there again for the anchor.
  const two = cmp(root, writeRun(root, 'b3', page(before), [strip('covered', anchor(before(8), 8), inRow)]), writeRun(root, 'h3', page(before), [strip('covered', anchor(before(8), 8), inRow), strip('covered', anchor(before(8), 8), sticksOut)]));
  assert.deepEqual(two.status, ['present/element', 'new'], two.out); assert.equal(two.code, 1);
  // No partner on the element and none by anchor (the row was renamed): new.
  const c = cmp(root, writeRun(root, 'b4', page(before), [strip('covered', anchor(before(8), 8), sticksOut)]), writeRun(root, 'h4', page(after), [strip('covered', anchor(after(8), 8), inRow)]));
  assert.deepEqual(c.status, ['new']); assert.equal(c.code, 1);
  // No "changed hands in a group" excuse: the list moved up by one row, the strip left row 7 and is on row 8, both renamed.
  const g = cmp(root, writeRun(root, 'b5', list(before), [strip('covered', anchor(before(7), 7), [16, 480, 44, 24])]), writeRun(root, 'h5', list(after, -60), [strip('covered', anchor(after(8), 8), [16, 480, 44, 24])]));
  assert.deepEqual(g.status, ['new'], g.out);
  // The same with findings on the whole row is the standing "changed hands" excuse.
  const gw = cmp(root, writeRun(root, 'b6', list(before), [strip('covered', anchor(before(7), 7), [16, 480, 358, 56])]), writeRun(root, 'h6', list(before, -60), [strip('covered', anchor(before(8), 8), [16, 480, 358, 56])]));
  assert.deepEqual(gw.status, ['present/group'], gw.out);
  // A part-finding that left a row does not pay for a new finding on a whole row of the group either.
  const mixed = cmp(root, writeRun(root, 'b7', list(before), [strip('covered', anchor(before(7), 7), [16, 480, 44, 24])]), writeRun(root, 'h7', list(before, -60), [strip('covered', anchor(before(8), 8), [16, 480, 358, 56])]));
  assert.deepEqual(mixed.status, ['new'], mixed.out);
  // Nor does a finding that left a whole row pay for a new part-finding on another row of the group.
  const mixed2 = cmp(root, writeRun(root, 'b8', list(before), [strip('covered', anchor(before(7), 7), [16, 480, 358, 56])]), writeRun(root, 'h8', list(before, -60), [strip('covered', anchor(before(8), 8), [16, 480, 44, 24])]));
  assert.deepEqual(mixed2.status, ['new'], mixed2.out);
  // A contrast finding on a part of an element whose measured contrast got worse is new; the anchor does not bring the old one back.
  const tinted = (contrast: number) => page(before).map((e, k) => (k === 10 ? { ...e, contrast } : e));
  const low = () => { const s = strip('contrast', anchor(before(8), 8), [16, 572, 44, 24]); (s.rule as { kind: string }).kind = 'contrast'; return s; };
  assert.deepEqual(cmp(root, writeRun(root, 'b9', tinted(4), [low()]), writeRun(root, 'h9', tinted(2), [low()])).status, ['new']);
  assert.deepEqual(cmp(root, writeRun(root, 'b10', tinted(4), [low()]), writeRun(root, 'h10', tinted(4), [low()])).status, ['present/element']);
  // Also when the old one could not be placed (it stuck out of the row), with the contrast worse or not.
  const lowOut = () => { const f = low(); (f.element as { box: number[] }).box = [...sticksOut]; return f; };
  assert.deepEqual(cmp(root, writeRun(root, 'b11', tinted(4), [lowOut()]), writeRun(root, 'h11', tinted(2), [low()])).status, ['new']);
  assert.deepEqual(cmp(root, writeRun(root, 'b12', tinted(4), [lowOut()]), writeRun(root, 'h12', tinted(4), [low()])).status, ['new']);
  // From a review of part-finding matching, item 4: an old contrast part-finding does not explain a contrast finding that cannot be placed, whether the contrast got worse or not.
  const lowNoBox = () => { const f = low() as { element: { box?: number[] } }; delete f.element.box; return f; };
  assert.deepEqual(cmp(root, writeRun(root, 'b13', tinted(4), [low()]), writeRun(root, 'h13', tinted(2), [lowNoBox()])).status, ['new']);
  assert.deepEqual(cmp(root, writeRun(root, 'b14', tinted(4), [low()]), writeRun(root, 'h14', tinted(4), [lowNoBox()])).status, ['new']);
});

test('which element holds a part-finding: one that carries its label and holds all of its box, and of those the smallest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  // A strip that sticks 4 px out of its row, on any side, is held by no element. It has only its anchor, so after a rename it is new.
  for (const [side, box] of [['left', [12, 572, 44, 24]], ['top', [16, 536, 44, 24]], ['right', [334, 572, 44, 24]], ['bottom', [16, 576, 44, 24]]] as const) {
    const renamed = cmp(root, writeRun(root, `b-${side}`, page(before), [strip('covered', anchor(before(8), 8), [...box])]), writeRun(root, `h-${side}`, page(after), [strip('covered', anchor(after(8), 8), [...box])]));
    assert.deepEqual(renamed.status, ['new'], side);
    assert.deepEqual(cmp(root, writeRun(root, `b2-${side}`, page(before), [strip('covered', anchor(before(8), 8), [...box])]), writeRun(root, `h2-${side}`, page(before), [strip('covered', anchor(before(8), 8), [...box])])).status, ['present/anchor'], side);
  }
  // 1 px out is still held.
  assert.deepEqual(cmp(root, writeRun(root, 'b1px', page(before), [strip('covered', anchor(before(8), 8), [15, 572, 44, 24])]), writeRun(root, 'h1px', page(after), [strip('covered', anchor(after(8), 8), [15, 572, 44, 24])])).status, ['present/element']);
  // Two elements carry the label and hold the strip: row 8, and a larger panel later in the page. The finding is on the row, the smaller one:
  // the row moved by 8 px with its strip and was renamed, the panel stayed, and the finding is the one that was there.
  const withPanel = (avatar: (k: number) => string, rowY: number) => { const p = page(avatar) as { box: number[] }[]; p[10].box = [16, rowY, 358, 56]; return [...p, el('div', [0, 500, 390, 200], { name: `${avatar(8)} Person 8 said something`, sel: 'main > div.panel' })]; };
  const small = cmp(root, writeRun(root, 'bp', withPanel(before, 540), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24])]), writeRun(root, 'hp', withPanel(after, 548), [strip('covered', anchor(after(8), 8), [16, 580, 44, 24])]));
  assert.deepEqual(small.status, ['present/element'], small.out);
  // The capture keeps a name's runs of spaces and line breaks; the page writes the label with single spaces. They are the same label.
  const spaced = (avatar: (k: number) => string) => page(avatar).map((e, k) => (k < 2 ? e : { ...e, name: `${avatar(k - 2)}  Person ${k - 2}\n said` }));
  const clean = (avatar: string) => `"${avatar} Person 8 said"`;
  assert.deepEqual(cmp(root, writeRun(root, 'bs', spaced(before), [strip('covered', clean(before(8)), [16, 572, 44, 24])]), writeRun(root, 'hs', spaced(after), [strip('covered', clean(after(8)), [16, 572, 44, 24])])).status, ['present/element']);
});

// Finding 3 of the review of the share count and finding matching.
test('the same part at another place in its row is another finding', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const base = writeRun(root, 'b', page(before), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24])]);
  const one = (name: string, box: number[]) => cmp(root, base, writeRun(root, name, page(after), [strip('covered', anchor(after(8), 8), box)]));
  // The same size at the other end of the renamed row.
  const far = one('h1', [300, 544, 44, 24]); assert.deepEqual(far.status, ['new'], far.out); assert.equal(far.code, 1);
  // 3 px to the right, or 3 px higher: new. Up to 2 px each way: the same finding.
  assert.deepEqual(one('h2', [19, 572, 44, 24]).status, ['new']);
  assert.deepEqual(one('h3', [16, 569, 44, 24]).status, ['new']);
  assert.deepEqual(one('h4', [18, 570, 44, 24]).status, ['present/element']);
  // The place is counted from the row: a row that moved with its strip keeps its finding (also checked above), a strip that stayed while its row moved does not.
  const moved = page(after); (moved[10] as { box: number[] }).box = [16, 548, 358, 56];
  assert.deepEqual(cmp(root, base, writeRun(root, 'h5', moved, [strip('covered', anchor(after(8), 8), [16, 572, 44, 24])])).status, ['new']);
  // The size still counts: 2 px in all.
  assert.deepEqual(one('h6', [16, 572, 45, 25]).status, ['present/element']);
  assert.deepEqual(one('h7', [16, 572, 44, 21]).status, ['new']);
  assert.deepEqual(one('h7b', [16, 572, 44, 22]).status, ['present/element']);
  assert.deepEqual(one('h8', [16, 572, 47, 24]).status, ['new']);
  // On a row that was not renamed it is the same: the old finding was placed on the row, so the anchor does not bring it back for a part
  // of another size or at another place. A part-finding is never compared by anchor (found by a review of part-finding matching).
  const kept = (name: string, box: number[]) => cmp(root, base, writeRun(root, name, page(before), [strip('covered', anchor(before(8), 8), box)]));
  const other = kept('k1', [300, 544, 44, 24]); assert.deepEqual(other.status, ['new'], other.out); assert.equal(other.code, 1);
  assert.deepEqual(kept('k2', [16, 560, 44, 36]).status, ['new']); assert.deepEqual(kept('k4', [16, 572, 44, 20]).status, ['new']);
  // Nor the other way round: an old part-finding placed on the row does not explain a finding on the whole row, or one of another rule.
  assert.deepEqual(kept('k5', [16, 540, 358, 56]).status, ['new']);
  assert.deepEqual(cmp(root, writeRun(root, 'bw', page(before), [strip('covered', anchor(before(8), 8), [16, 540, 358, 56])]), writeRun(root, 'k6', page(before), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24])])).status, ['new']);
  assert.deepEqual(kept('k3', [16, 572, 44, 24]).status, ['present/element']);
});

// Findings 1 and 8 of the review of the share count and finding matching.
test('limits that stand: a renamed row the capture does not name, and --findings-only, count the old finding as new', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  // A clickable row with no role and no name of its own; its label is a text inside it. The page labels the finding by the row's text.
  const rows = (avatar: (k: number) => string) => [el('div', [0, 0, 390, 900], { sel: 'main', depth: 0 }), ...Array.from({ length: 10 }, (_, k) => [el('li', [16, 60 + k * 60, 358, 56], { interactive: true, sel: `main > li:nth-of-type(${k + 1})` }),
    el('span', [20, 64 + k * 60, 100, 20], { depth: 2, text: `${avatar(k)} Person ${k}`, sel: `main > li:nth-of-type(${k + 1}) > span` })]).flat()];
  const label = (avatar: string) => `"${avatar} Person 8"`;
  const unnamed = cmp(root, writeRun(root, 'b', rows(before), [strip('covered', label(before(8)), [16, 572, 44, 24])]), writeRun(root, 'h', rows(after), [strip('covered', label(after(8)), [16, 572, 44, 24])]));
  assert.deepEqual(unnamed.status, ['new']); assert.equal(unnamed.code, 1);
  // Not renamed, it is matched by its anchor.
  assert.deepEqual(cmp(root, writeRun(root, 'b0', rows(before), [strip('covered', label(before(8)), [16, 572, 44, 24])]), writeRun(root, 'h0', rows(before), [strip('covered', label(before(8)), [16, 572, 44, 24])])).status, ['present/anchor']);
  // --findings-only reads no captures, so a finding has only its anchor: after a rename it is new.
  const base = writeRun(root, 'b2', page(before), [strip('covered', anchor(before(8), 8), [16, 572, 44, 24])]), head = writeRun(root, 'h2', page(after), [strip('covered', anchor(after(8), 8), [16, 572, 44, 24])]);
  const only = cmp(root, base, head, ['--findings-only']); assert.deepEqual(only.status, ['new']); assert.equal(only.code, 1);
  assert.deepEqual(cmp(root, base, head).status, ['present/element']);
});

// From the review of the share count and finding matching.
test('the cap is for one rule of one checker; any other rule of that checker and that rule id from another checker stay errors', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const P = 'playwright-layout-inspector', W = 'textFlow:broken-multiline-button';
  const f = (id: string, checker: string, k: number) => { const s = strip(id, anchor(after(k), k), [16, 60 + k * 60, 358, 56]); (s.rule as { checker: string }).checker = checker; return s; };
  const run2 = (name: string, findings: unknown[]) => { const p = writeRun(root, name, page(after), findings); const j = JSON.parse(fs.readFileSync(p, 'utf8')); j.run.checkers = [{ id: P, version: '1', licence: 'MIT' }]; fs.writeFileSync(p, JSON.stringify(j)); return p; };
  const base = run2('b', []);
  const sev = (r: { f: { findings: { severity: string; checkerSeverity: string }[] } }) => r.f.findings.map((x) => `${x.severity}/${x.checkerSeverity}`);
  // A saved run made before the cap still says "error" twice; the comparison records a warning twice, and counts no error.
  const wrap = cmp(root, base, run2('h1', [f(W, P, 1)])); assert.equal(wrap.code, 0, wrap.out); assert.deepEqual(sev(wrap), ['warning/warning']); assert.equal(wrap.f.verdict.errors, 0); assert.equal(wrap.f.verdict.newWarnings, 1);
  for (const [name, id, checker] of [['h2', 'textFlow:other-rule', P], ['h3', 'textFlow', P], ['h4', W + '2', P], ['h5', W, 'other-checker'], ['h6', W, P + '2']] as const) {
    const r = cmp(root, base, run2(name, [f(id, checker, 2)])); assert.equal(r.code, 1, name + r.out); assert.deepEqual(sev(r), ['error/error'], name); assert.equal(r.f.verdict.newErrors, 1, name);
  }
  assert.equal(cmp(root, base, run2('h7', [f(W, P, 1)]), ['--findings-only']).f.verdict.newErrors, 0);
});

// From a review of part-finding matching. A page whose rows are named as given; a finding with no box (it cannot be placed on any element).
const named = (name: (k: number) => string, n = 10) => [el('div', [0, 0, 390, 900], { sel: 'main', depth: 0 }), el('h1', [0, 0, 390, 40], { text: 'Chats' }),
  ...Array.from({ length: n }, (_, k) => el('button', [16, 60 + k * 60, 358, 56], { role: 'button', interactive: true, name: name(k), sel: `main > button:nth-of-type(${k + 1})` }))];
const q = (s: string) => `"${s.slice(0, 40)}"`;
const noBox = (rule: string, anchorText: string) => { const f = strip(rule, anchorText, []) as { element: { box?: number[] } }; delete f.element.box; return f; };

// The blocker of that review.
test('a part-finding is never explained by its anchor, and explains nothing by its anchor; four new errors that passed', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const row = (k: number) => `Person ${k} said something`;
  const cases: [string, unknown[], unknown[], unknown[], unknown[]][] = [
    // Every row is named "Edit". Before: a strip that sticks 4 px out of row 2. After: that one is gone, and row 9 has a new strip.
    ['A', named(() => 'Edit'), named(() => 'Edit'), [strip('covered', q('Edit'), [12, 190, 44, 24])], [strip('covered', q('Edit'), [16, 610, 44, 24])]],
    // Before: a 44 x 10 strip inside row 8. After: a 300 x 40 strip on row 8 that sticks 4 px out on the left.
    ['B', named(row), named(row), [strip('covered', q(row(8)), [16, 572, 44, 10])], [strip('covered', q(row(8)), [12, 550, 300, 40])]],
    // Before: a finding with row 8's label and no box. After: a new strip inside row 8.
    ['C', named(row), named(row), [noBox('covered', q(row(8)))], [strip('covered', q(row(8)), [16, 572, 44, 24])]],
    // Row 9 is new in the head and has a strip. The base has a finding with that label that could not be placed.
    ['D', named(row, 9), named(row, 10), [noBox('covered', q(row(9)))], [strip('covered', q(row(9)), [16, 610, 44, 24])]],
  ];
  for (const [name, be, he, bf, hf] of cases) { const r = cmp(root, writeRun(root, `b${name}`, be, bf), writeRun(root, `h${name}`, he, hf));
    assert.deepEqual(r.status, ['new'], `case ${name}: ${r.out}`); assert.equal(r.code, 1, `case ${name}`); assert.equal(r.f.verdict.newErrors, 1, `case ${name}`); }
  // One old finding without a box and two new strips: both are new. An old part, and after it a part of another size and a finding without a box: both new.
  assert.deepEqual(cmp(root, writeRun(root, 'bE', named(row), [noBox('covered', q(row(8)))]), writeRun(root, 'hE', named(row), [strip('covered', q(row(8)), [16, 572, 44, 24]), strip('covered', q(row(8)), [200, 572, 44, 24])])).status, ['new', 'new']);
  assert.deepEqual(cmp(root, writeRun(root, 'bF', named(row), [strip('covered', q(row(8)), [16, 572, 44, 24])]), writeRun(root, 'hF', named(row), [strip('covered', q(row(8)), [16, 560, 44, 36]), noBox('covered', q(row(8)))])).status, ['new', 'new']);
  // Two findings that cannot be placed are still compared by anchor, as always.
  assert.deepEqual(cmp(root, writeRun(root, 'bG', named(row), [noBox('covered', q(row(8)))]), writeRun(root, 'hG', named(row), [noBox('covered', q(row(8)))])).status, ['present/anchor']);
});

// From the same review.
test('part-findings, limits that stand: what is a part, and three old findings that are counted as new', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'match-'));
  const clean = writeRun(root, 'b', list(before), []);
  const onMoved = (name: string, els: unknown[], box: number[]) => cmp(root, clean, writeRun(root, name, els, [strip('covered', anchor(before(13), 13), box)])).status;
  // A finding is on the whole element when its box and the element's differ by less than 2 px in all; from 2 px on it is a part.
  // The list moved up 30 px and its last row crossed the edge of the window: the whole-row finding has the "moved" excuse, the part has not.
  assert.deepEqual(onMoved('h1', list(before, -30), [16, 810, 358, 55]), ['present/moved']);
  assert.deepEqual(onMoved('h2', list(before, -30), [16, 810, 358, 54]), ['new']);
  assert.deepEqual(onMoved('h3', list(before, -30), [16, 810, 358, 53]), ['new']);
  // A finding whose box is the box of a child of the row (an avatar the capture lists) is a finding on that child, not a part of the row.
  // The child moved with the list and crossed the edge, so the "moved" excuse reaches it. Present behaviour, pinned; a new fault there passes.
  const avatar = (dy: number) => el('img', [16, 846 + dy, 44, 44], { sel: 'main > button:nth-of-type(14) > img', depth: 2, seen: { cut: 0, out: 0, covered: 0 } });
  const child = cmp(root, writeRun(root, 'b4', [...list(before), avatar(0)], []), writeRun(root, 'h4', [...list(before, -30), avatar(-30)], [strip('covered', anchor(before(13), 13), [16, 816, 44, 44])]));
  assert.deepEqual(child.status, ['present/moved'], child.out);
  // Old findings counted as new (false fails):
  // 1. the row grew 10 px to the left; the strip is at the same place on the page, so at another place in its row.
  const grown = page(before).map((e, k) => (k === 10 ? { ...e, box: [6, 540, 368, 56] } : e));
  const old = () => [strip('covered', anchor(before(8), 8), [16, 560, 44, 24])];
  assert.deepEqual(cmp(root, writeRun(root, 'b5', page(before), old()), writeRun(root, 'h5', grown, old())).status, ['new']);
  // 2. the list moved 20 px up under a fixed bar; the covered strip stays where the bar is, so at another place in the same row.
  const bar = () => [strip('covered', anchor(before(0), 0), [16, 60, 358, 10])];
  assert.deepEqual(cmp(root, writeRun(root, 'b6', list(before), bar()), writeRun(root, 'h6', list(before, -20), bar())).status, ['new']);
  // 3. an element inside the row carries the row's label and holds the strip before; after, it moved away and the row holds the strip.
  const inner = (x: number) => el('span', [x, 570, 100, 30], { text: `${before(8)} Person 8 said something`, sel: 'main > button:nth-of-type(9) > span', depth: 2 });
  const same = () => [strip('covered', anchor(before(8), 8), [20, 575, 44, 20])];
  assert.deepEqual(cmp(root, writeRun(root, 'b7', [...page(before), inner(16)], same()), writeRun(root, 'h7', [...page(before), inner(200)], same())).status, ['new']);
});
