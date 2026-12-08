// Runs checkers on every case's bug.html and fixed.html and writes one normalised file per
// checker and page:  <out>/<run id>/<checker>/<case>-<bug|fixed>.json
//
//   node run-checkers.mjs --testset DIR --tools DIR --out DIR --run-id ID
//        [--checkers a,b] [--cases ID,ID] [--playwright-from DIR] [--chromium FILE] [--chrome FILE]
//        [--python FILE] [--port N] [--timeout MS] [--force] [--raw]
//
// --testset          the test set folder (read only)
// --tools            the folder the checkers were installed into (checkers/install.sh)
// --playwright-from  a folder whose node_modules holds Playwright (default: --tools)
// --chromium         a headless Chromium binary for the pages the harness opens (default: Playwright's own)
// --chrome           a full Chromium binary for checkers that start a browser themselves (default: Playwright's own)
// --python           the Python of the virtual environment install.sh made (default: <tools>/python/venv/bin/python)
// Every option can also be given as HARNESS_<NAME>. A result file that exists is kept unless --force.
// This script opens no network connection except to its own page server on 127.0.0.1; run it with the
// network closed.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { CHECKERS, checkerById } from './checkers.mjs';
import { parseArgs, need, loadCases, startServer, packageInfo, requireFrom, resultPath, writeResult, withTimeout, clip } from './lib/common.mjs';

const opts = parseArgs(process.argv.slice(2), { testset: 1, tools: 1, out: 1, 'run-id': 1, checkers: 1, cases: 1, 'playwright-from': 1, chromium: 1, chrome: 1, python: 1, port: 1, timeout: 1, force: 'flag', raw: 'flag' });
const testset = path.resolve(need(opts, 'testset'));
const tools = path.resolve(need(opts, 'tools'));
const runDir = path.resolve(need(opts, 'out'), need(opts, 'run-id'));
const list = (opts.checkers ? opts.checkers.split(',').map((s) => s.trim()).filter(Boolean) : CHECKERS.map((c) => c.id)).map(checkerById);
const cases = loadCases(testset, opts.cases ? opts.cases.split(',').map((s) => s.trim()) : null);
const defaultTimeout = Number(opts.timeout || 120000);

const { chromium } = requireFrom(path.resolve(opts['playwright-from'] || tools), 'playwright');
const chromiumPath = opts.chromium ? path.resolve(opts.chromium) : undefined;
const chromePath = opts.chrome ? path.resolve(opts.chrome) : chromium.executablePath();
const python = path.resolve(opts.python || path.join(tools, 'python', 'venv', 'bin', 'python'));

fs.mkdirSync(runDir, { recursive: true });
const workDir = path.join(runDir, 'work');
fs.mkdirSync(workDir, { recursive: true });
process.chdir(workDir);   // checkers that write relative files write them here

function versionOf(entry) {
  if (entry.python) {
    const src = JSON.parse(fs.readFileSync(path.join(tools, 'python', 'sources.json'), 'utf8'))[entry.python];
    return `commit ${src.commit}`;
  }
  return entry.packages.map((p, i) => (i === 0 ? '' : p + ' ') + packageInfo(tools, p).version).join(', ');
}

const server = await startServer(testset, opts.port || 0);
let browser = null;
async function sharedBrowser() {
  if (!browser || !browser.isConnected()) browser = await chromium.launch({ executablePath: chromiumPath });
  return browser;
}
async function runProbe(page, c) {
  try { const r = await withTimeout(page.evaluate(`(${c.probe})()`), 8000, 'probe'); return { present: r?.present ?? null }; }
  catch (e) { return { error: clip(e.message, 200) }; }
}

// A checker that throws outside its own call must not end the run: the page it was on times out and is recorded as errored.
process.on('uncaughtException', (e) => console.log(`uncaught: ${clip(e.stack || e.message, 300)}`));
process.on('unhandledRejection', (e) => console.log(`unhandled rejection: ${clip(e?.stack || e?.message || e, 300)}`));

// <run>/run.json: what each invocation ran, with versions. Added to, never rewritten from nothing.
const manifestFile = path.join(runDir, 'run.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { invocations: [] };
const git = spawnSync('git', ['-C', testset, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
const invocation = { started: new Date().toISOString(), testsetCommit: git.status === 0 ? git.stdout.trim() : null, cases: cases.length, node: process.version,
  playwright: requireFrom(path.resolve(opts['playwright-from'] || tools), 'playwright/package.json').version, chromium: null, checkers: [] };
manifest.invocations.push(invocation);

let done = 0, errored = 0, skipped = 0;
const started = Date.now();
try {
  for (const entry of list) {
    const version = versionOf(entry);
    const todo = [];
    for (const c of cases) for (const side of ['bug', 'fixed']) if (opts.force || !fs.existsSync(resultPath(runDir, entry.id, c.id, side))) todo.push([c, side]); else skipped++;
    if (!todo.length) { console.log(`${entry.id}: nothing to do`); continue; }
    const env = { tools, chromium: chromiumPath, chrome: chromePath, python, workDir, origin: server.origin, playwright: { chromium }, sharedBrowser, id: entry.id };
    let adapter = null, setupError = null;
    try { adapter = await (await import(`./adapters/${entry.adapter}.mjs`)).create(env, entry.options); }
    catch (e) { setupError = `set-up failed: ${clip(e.stack || e.message, 600)}`; }
    const t0 = Date.now(); let n = 0, bad = 0;
    for (const [c, side] of todo) {
      const url = `${server.origin}/cases/${c.id}/${side}.html`;
      const opened = [];
      const job = {
        c, side, url, raw: null,
        // A fresh page at the case's viewport and theme, loaded, with the case's own probe run once.
        open: async () => {
          const b = await sharedBrowser();
          const context = await b.newContext({ viewport: c.viewport, colorScheme: c.theme === 'dark' ? 'dark' : 'light', deviceScaleFactor: 1 });
          const o = { context, probe: null };
          opened.push(o);
          const page = await context.newPage();
          await page.goto(url, { waitUntil: 'load', timeout: 15000 });
          o.probe = await runProbe(page, c);
          return { page, context, probe: o.probe };
        },
      };
      const result = { checker: entry.id, version, case: c.id, page: side, viewport: c.viewport, theme: c.theme, kind: entry.kind, themeApplied: entry.kind === 'page', findings: [] };
      const t1 = Date.now();
      try {
        if (setupError) throw new Error(setupError);
        const got = await withTimeout(adapter.run(job), entry.timeoutMs || defaultTimeout, entry.id);
        if (!got || !Array.isArray(got.findings)) throw new Error('adapter returned no findings list');
        const { findings, ...extra } = got;
        Object.assign(result, extra, { findings });
      } catch (e) {
        result.findings = [];
        result.error = clip(e.stack && !/took over/.test(e.message) ? e.stack : e.message, 800);
        bad++; errored++;
        try { await adapter?.reset?.(); } catch { /* the next page reports its own error */ }
      }
      if (opened.length) result.probe = opened[0].probe;
      if (entry.kind === 'page' || entry.adapter === 'viewprobe') { try { result.browser = 'Chromium ' + (await sharedBrowser()).version(); } catch { /* not recorded */ } }
      result.ms = Date.now() - t1;
      for (const o of opened) await withTimeout(o.context.close(), 10000, 'closing the page').catch(async () => { try { await browser.close(); } catch { /* gone */ } browser = null; });
      writeResult(runDir, result);
      if (opts.raw && job.raw !== null) fs.writeFileSync(resultPath(runDir, entry.id, c.id, side).replace(/\.json$/, '.raw.txt'), typeof job.raw === 'string' ? job.raw : JSON.stringify(job.raw, null, 1));
      n++; done++;
    }
    try { await withTimeout(Promise.resolve(adapter?.close?.()), 20000, 'closing the checker'); } catch (e) { console.log(`${entry.id}: close: ${clip(e.message, 200)}`); }
    console.log(`${entry.id} ${version}: ${n} pages, ${bad} errored, ${Math.round((Date.now() - t0) / 1000)} s`);
    invocation.checkers.push({ id: entry.id, version, pages: n, errored: bad });
  }
} finally {
  try { invocation.chromium = (await sharedBrowser()).version(); } catch { /* not recorded */ }
  try { await browser?.close(); } catch { /* gone */ }
  invocation.finished = new Date().toISOString();
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1) + '\n');
  await server.close();
}
console.log(`run ${path.basename(runDir)}: ${done} pages written, ${errored} errored, ${skipped} already there, ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(0);
