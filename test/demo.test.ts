// The demo in demo/checkout does what its README says: the change as first made fails on the button it cut off, and the corrected one passes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { run } from '../src/runner.ts';
import { assertBrowserAllowed } from '../src/browser-guard.ts';
assertBrowserAllowed();   // this test starts a browser: on a machine with a browser queue it refuses to start outside it

const demo = path.resolve(import.meta.dirname, '..', 'demo', 'checkout'), cli = path.resolve(import.meta.dirname, '..', 'src', 'cli.ts');

test('the checkout demo: the first change fails on the cut-off button, the corrected change passes', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-demo-')); const plain: Record<string, boolean> = {};
  await Promise.all(['before', 'after', 'fixed'].map(async (v) => {
    const outDir = path.join(root, v); const { file } = await run([{ id: 'checkout', url: pathToFileURL(path.join(demo, `${v}.html`)).href }], { outDir, grid: { widths: [390], text: ['default'], themes: ['light'] }, quiet: true, saveCaptures: true });
    fs.writeFileSync(path.join(outDir, 'findings.json'), JSON.stringify(file)); plain[v] = file.verdict.pass; }));
  assert.deepEqual(plain, { before: true, after: false, fixed: true });
  const verify = (head: string) => { const out = path.join(root, `verify-${head}`);
    const r = spawnSync(process.execPath, [cli, 'verify', '--expect', path.join(demo, 'expect.json'), '--base', path.join(root, 'before', 'findings.json'), '--head', path.join(root, head, 'findings.json'), '--out', out], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, v: JSON.parse(fs.readFileSync(path.join(out, 'verify.json'), 'utf8')) }; };
  const worse = (r: ReturnType<typeof verify>) => r.v.differences.filter((d: { sort: string; error?: boolean }) => d.sort === 'side-effect' && d.error).map((d: { anchor: string }) => d.anchor);

  const after = verify('after'); assert.equal(after.code, 1, after.out); assert.match(after.out, /^FAIL/);
  assert.deepEqual(after.v.expectations.map((e: { result: string }) => e.result), ['as-asked', 'as-asked', 'as-asked'], 'what was asked for is there');
  assert.deepEqual(worse(after), ['[button] "Pay now"'], after.out);

  const fixed = verify('fixed'); assert.equal(fixed.code, 0, fixed.out); assert.match(fixed.out, /^PASS/);
  assert.deepEqual(worse(fixed), []); assert.match(fixed.out, /side effects in/, 'the card that grew is still listed');
});
