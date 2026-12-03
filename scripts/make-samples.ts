// Writes samples/capture.sample.json and samples/findings.sample.json from a real run on two of the tool's own fixture pages.
//   scripts/sandboxed.sh node scripts/make-samples.ts
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { run } from '../src/runner.ts';
import { serveDir } from '../src/serve.ts';
import { validate } from '../src/validate.ts';

const root = path.resolve(import.meta.dirname, '..'); const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-sample-'));
const server = await serveDir(path.join(root, 'test/fixtures/pages'));
try {
  const targets = ['clipped-title', 'low-contrast'].map((n) => ({ id: n, url: `${server.origin}/${n}/bug.html` }));
  const { file } = await run(targets, { outDir: out, grid: { widths: [320], text: ['largest'], themes: ['light'] }, saveCaptures: true, quiet: true, selected: ['clipped-title', 'low-contrast', 'orders.id'] });
  const capDir = path.join(out, 'captures', 'clipped-title'); const capture = JSON.parse(fs.readFileSync(path.join(capDir, fs.readdirSync(capDir)[0]), 'utf8'));
  // the address holds a port that changes on every run
  const stable = (s: string) => s.replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:8080');
  const problems = [...validate(capture), ...validate(file)]; if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  fs.mkdirSync(path.join(root, 'samples'), { recursive: true });
  fs.writeFileSync(path.join(root, 'samples/capture.sample.json'), stable(JSON.stringify(capture, null, 1)) + '\n');
  fs.writeFileSync(path.join(root, 'samples/findings.sample.json'), stable(JSON.stringify(file, null, 1)) + '\n');
  console.log(`samples written: ${capture.elements.length} elements; ${file.findings.length} findings, ${file.coverage.gaps.length} gap (one screen is selected with no address on purpose)`);
} finally { await server.close(); fs.rmSync(out, { recursive: true, force: true }); }
