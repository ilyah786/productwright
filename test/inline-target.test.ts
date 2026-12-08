// A link inside a sentence is not held to the touch-target size (WCAG 2.2 success criterion 2.5.8, the inline exception).
// Two pages, opened in a browser at 320 px. page.html: eighteen small links, one of them inside a sentence. rtl.html: a right-to-left page with two more. Run with the network closed.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { run } from '../src/runner.ts';
import { serveDir } from '../src/serve.ts';
import { diffCaptures } from '../src/diff.ts';
import type { Capture } from '../src/types.ts';
import { assertBrowserAllowed } from '../src/browser-guard.ts';
assertBrowserAllowed();   // this test starts a browser: on a machine with a browser queue it refuses to start outside it

const dir = path.resolve(import.meta.dirname, 'fixtures/inline-target');
const NOT_IN_A_SENTENCE = ['#nav1', '#nav2', '#pipe1', '#pipe2', '#pipe3', '#blk', '#nest', '#sib', '#ctl', '#tab', '#opt', '#faint', '#zero', '#digits', '#rolebtn', '#marks', '#hid'];

test('a small link inside a sentence gets no touch-target finding, also on a right-to-left page that scrolls sideways; the seventeen other small links of the first page still do', async () => {
  const server = await serveDir(dir); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'inline-target-'));
  try {
    const { file } = await run([{ id: 'page', url: `${server.origin}/page.html` }], { outDir: out, grid: { widths: [320], text: ['default'], themes: ['light'] }, quiet: true, saveCaptures: true });
    assert.equal(file.coverage.gaps.length, 0);
    const targets = file.findings.filter((f) => f.rule.kind === 'target').map((f) => f.element?.anchor);
    assert.equal(targets.includes('#in'), false, 'the link inside the sentence has no touch-target finding');
    for (const id of NOT_IN_A_SENTENCE) assert.equal(targets.includes(id), true, `${id} has a touch-target finding (found: ${targets.join(', ')})`);
    // The capture marks the same link, and only that one.
    const capDir = path.join(out, 'captures', 'page'); const cap: Capture = JSON.parse(fs.readFileSync(path.join(capDir, fs.readdirSync(capDir)[0]), 'utf8'));
    const marked = cap.elements.filter((e) => e.inSentence).map((e) => e.sel);
    assert.equal(marked.length, 1); assert.match(marked[0], /#in$/);
    // A right-to-left page that scrolls sideways: the sentence in the last cell of a wide table lies left of the first screen.
    const rtl = await run([{ id: 'rtl', url: `${server.origin}/rtl.html` }], { outDir: path.join(out, 'rtl'), grid: { widths: [320], text: ['default'], themes: ['light'] }, quiet: true });
    const rtlTargets = rtl.file.findings.filter((f) => f.rule.kind === 'target').map((f) => f.element?.anchor);
    assert.equal(rtlTargets.includes('#far'), false, 'the sentence link that lies left of the first screen on a right-to-left page has no finding'); assert.equal(rtlTargets.includes('#lone'), true, `the lone link on that page has one (found: ${rtlTargets.join(', ')})`);
    const link = cap.elements.find((e) => e.inSentence)!; assert.ok(Math.min(link.box[2], link.box[3]) < 24, 'the link in the sentence is under the target size, so the missing finding is the exemption at work');
  } finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
});

test('compare: a control that shrinks under the target size got worse; a link inside a sentence that does the same did not', () => {
  const cond = { width: 320, height: 568, text: 'default', theme: 'light' }; const got = { innerWidth: 320, innerHeight: 568, clientWidth: 320, scrollWidth: 320, scrollHeight: 568 };
  const cap = (h: number, inSentence: boolean): Capture => ({ schema: 'capture/0.2', client: 'web', screen: { id: 'page', state: 'default' }, conditions: cond, got, elements: [
    { sel: 'main', tag: 'main', depth: 0, box: [0, 0, 320, 568], style: {} },
    { sel: 'main > p > a', tag: 'a', depth: 1, text: 'terms', box: [40, 40, 60, h], style: {}, interactive: true, ...(inSentence ? { inSentence: true } : {}) }] } as any);
  const worse = (base: Capture, head: Capture) => diffCaptures(base, head).diff.elements.filter((e) => e.verdict === 'worsened').length;
  assert.equal(worse(cap(26, false), cap(18, false)), 1, 'a plain control: worse');
  assert.equal(worse(cap(26, true), cap(18, true)), 0, 'a link inside a sentence: not worse');
  assert.equal(worse(cap(26, true), cap(18, false)), 1, 'a link that is no longer inside a sentence is held to the size again');
});
