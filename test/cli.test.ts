import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { validateFile } from '../src/validate.ts';

const root = path.resolve(import.meta.dirname, '..');
const cli = (...a: string[]) => spawnSync(process.execPath, [path.join(root, 'bin/cli.mjs'), ...a], { encoding: 'utf8', cwd: root });

test('the sample files match the schemas', () => {
  assert.deepEqual(validateFile(path.join(root, 'samples/capture.sample.json')), []);
  assert.deepEqual(validateFile(path.join(root, 'samples/findings.sample.json')), []);
  assert.equal(cli('validate', 'samples/capture.sample.json', 'samples/findings.sample.json').status, 0);
});
test('diff exits 1 when the change selects no screen, 0 only with --allow-empty', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-cli-')); const out = path.join(dir, 'screens.json');
  assert.equal(cli('map', '--root', 'test/fixtures/app', '--out', out).status, 0);
  const r = cli('diff', '--screens', out, '--base-url', 'http://127.0.0.1:9', '--files', 'README.md', '--out', dir);
  assert.equal(r.status, 1); assert.match(r.stdout, /FAIL\s+nothing was checked/);
  assert.equal(cli('diff', '--screens', out, '--base-url', 'http://127.0.0.1:9', '--files', 'README.md', '--out', dir, '--allow-empty').status, 0);
});
test('a findings file with a missing field is refused', () => {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sr-cli-')), 'bad.json');
  const doc = JSON.parse(fs.readFileSync(path.join(root, 'samples/findings.sample.json'), 'utf8')); delete doc.coverage; fs.writeFileSync(tmp, JSON.stringify(doc));
  assert.ok(validateFile(tmp).length > 0); assert.equal(cli('validate', tmp).status, 1);
});
test('map and select work from the command line; usage errors exit 2', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-cli-')); const out = path.join(dir, 'screens.json');
  assert.equal(cli('map', '--root', 'test/fixtures/app', '--out', out).status, 0);
  const sel = cli('select', '--screens', out, '--files', 'src/parts/money.ts'); assert.equal(sel.status, 0);
  assert.deepEqual(JSON.parse(sel.stdout).screens.sort(), ['orders', 'orders.id']);
  assert.equal(cli('run').status, 2); assert.equal(cli('nonsense').status, 2);
});
