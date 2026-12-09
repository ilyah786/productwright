// Checks every case: its probe must say present on bug.html and absent on fixed.html.
//   node tools/check.mjs [--cases ID,ID] [--concurrency N] [--no-lint] [--lint-bug] [--widths W,W]
// It serves this folder on 127.0.0.1, opens each page in Chromium (Playwright) at the case's viewport
// and theme, refuses every request to another host, and runs the probe from case.json in the page.
// It also runs a plain lint of its own on each fixed page (contrast, target size, overflow, names,
// landmarks, layout shift) and prints what it finds; the lint does not change the summary line.
// --widths W,W also lints every fixed page at each of those widths (case's own height and theme),
// after the page has had 2.6 s to settle.
// Playwright is resolved from PLAYWRIGHT_FROM (a folder whose node_modules holds it) or from here.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const only = opt('cases') ? opt('cases').split(',').map((s) => s.trim()) : null;
const concurrency = Number(opt('concurrency') || 4);
const lint = !args.includes('--no-lint');
const lintBug = args.includes('--lint-bug');
const widths = opt('widths') ? opt('widths').split(',').map(Number).filter((w) => w > 0) : [];

const require = createRequire(import.meta.url);
const from = process.env.PLAYWRIGHT_FROM ? [path.resolve(process.env.PLAYWRIGHT_FROM)] : [root];
const { chromium } = require(require.resolve('playwright', { paths: from }));

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const file = path.resolve(root, '.' + decodeURIComponent(u.pathname));
  if (req.method !== 'GET' || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const host = `127.0.0.1:${server.address().port}`;

const ids = fs.readdirSync(path.join(root, 'cases')).filter((d) => fs.existsSync(path.join(root, 'cases', d, 'case.json'))).filter((d) => !only || only.includes(d)).sort();

// The lint is built from the same helpers as the probes.
const helperSrc = fs.readFileSync(path.join(root, 'tools', 'helpers.js'), 'utf8');
const LINT = `async () => {
${helperSrc}
const issues = [];
const cs0 = (el) => getComputedStyle(el);
const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().width > 0;
for (const el of document.body.querySelectorAll('*')) {
  if (!shown(el) || ['SCRIPT', 'STYLE', 'svg'].includes(el.tagName) || el.closest('svg')) continue;
  const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  if (own) { const cs = getComputedStyle(el); const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5; const c = contrastOf(el);
    if (c.ratio < need) issues.push('contrast ' + c.ratio + ' (' + c.fg + ' on ' + c.bg + ') ' + describe(el)); }
  if (own && !['auto', 'scroll'].includes(cs0(el).overflowY) && !['auto', 'scroll'].includes(cs0(el).overflowX)) {
    const b = el.getBoundingClientRect(); let spill = 0;
    if (b.width <= 1 || b.height <= 1) continue;   // visually hidden text: meant to be outside its 1 px box
    for (const n of el.childNodes) { if (n.nodeType !== 3 || !n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n);
      for (const x of r.getClientRects()) spill = Math.max(spill, x.bottom - b.bottom, x.right - b.right, b.left - x.left, b.top - x.top); }
    if (spill > 2) issues.push('text outside its box by ' + Math.round(spill) + ' px ' + describe(el));
  }
}
const controls = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [tabindex]:not([tabindex="-1"])')].filter(shown);
for (const el of controls) {
  const r = el.getBoundingClientRect(); if (r.width < 44 || r.height < 44) issues.push('target ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + describe(el));
  if (!accName(el)) issues.push('no name ' + describe(el));
  const u = unreachable(el); if (u.length) issues.push('off-screen ' + u.join(',') + ' ' + describe(el));
}
for (const img of document.querySelectorAll('img')) if (!img.hasAttribute('alt')) issues.push('img without alt');
for (const s of document.querySelectorAll('svg')) if (s.getAttribute('aria-hidden') !== 'true' && !s.closest('[aria-hidden=true]') && !(s.getAttribute('role') === 'img' && accName(s))) issues.push('svg neither hidden nor named');
if (document.scrollingElement.scrollWidth > innerWidth + 1) issues.push('page scrolls sideways: ' + document.scrollingElement.scrollWidth + ' > ' + innerWidth);
if (document.querySelectorAll('main, [role=main]').length > 1) issues.push('more than one main');
if (!document.title.trim()) issues.push('no title');
if (!document.documentElement.lang) issues.push('no lang');
const ls = await layoutShift(0); if (ls.total > 0) issues.push('layout shift ' + ls.total);
return issues;
}`;

async function runPage(browser, c, side, width) {
  const context = await browser.newContext({ viewport: width ? { width, height: c.viewport.height } : c.viewport, colorScheme: c.theme === 'dark' ? 'dark' : 'light', deviceScaleFactor: 1 });
  const refused = [];
  // The network is closed before the first page load: only this folder's own server answers.
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.host === host || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    refused.push(u.href); return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`http://${host}/cases/${c.id}/${side}.html`, { waitUntil: 'load', timeout: 15000 });
    const loaded = Date.now();
    const result = await Promise.race([page.evaluate(`(${c.probe})()`), new Promise((_, rej) => setTimeout(() => rej(new Error('probe took over 8 s')), 8000))]);
    if (width) await new Promise((r) => setTimeout(r, Math.max(0, 2600 - (Date.now() - loaded))));
    const issues = lint && (side === 'fixed' || lintBug) ? await page.evaluate(`(${LINT})()`) : [];
    return { result, issues, refused, errors };
  } catch (e) {
    return { error: String(e.message || e).split('\n')[0], refused, errors };
  } finally { await context.close(); }
}

const browser = await chromium.launch();
const rows = []; let next = 0;
async function worker() {
  while (next < ids.length) {
    const id = ids[next++]; const c = JSON.parse(fs.readFileSync(path.join(root, 'cases', id, 'case.json'), 'utf8'));
    const bug = await runPage(browser, c, 'bug'); const fixed = await runPage(browser, c, 'fixed');
    const ok = !bug.error && !fixed.error && bug.result?.present === true && fixed.result?.present === false;
    rows.push({ id, ok, bug, fixed });
  }
}
// Lint only: each fixed page at each extra width. These runs do not change the summary line.
const jobs = widths.flatMap((w) => ids.map((id) => ({ id, w }))); const widthRows = []; let nextJob = 0;
async function widthWorker() {
  while (nextJob < jobs.length) {
    const { id, w } = jobs[nextJob++]; const c = JSON.parse(fs.readFileSync(path.join(root, 'cases', id, 'case.json'), 'utf8'));
    widthRows.push({ id, w, ...(await runPage(browser, c, 'fixed', w)) });
  }
}
try { await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker)); if (lint && jobs.length) await Promise.all(Array.from({ length: Math.max(1, concurrency) }, widthWorker)); }
finally { await browser.close(); server.close(); }

rows.sort((a, b) => a.id.localeCompare(b.id));
const show = (s) => (s.error ? `ERROR ${s.error}` : `present=${s.result?.present} ${JSON.stringify(s.result?.value ?? {}).slice(0, 160)}`);
let linted = 0;
for (const r of rows) {
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.id}`);
  console.log(`       bug:   ${show(r.bug)}`);
  console.log(`       fixed: ${show(r.fixed)}`);
  for (const s of ['bug', 'fixed']) { if (r[s].refused.length) console.log(`       ${s}: refused ${r[s].refused.length} outside request(s): ${r[s].refused[0]}`); if (r[s].errors.length) console.log(`       ${s}: page error: ${r[s].errors[0]}`); }
  if (r.fixed.issues?.length) { linted++; for (const i of r.fixed.issues.slice(0, 8)) console.log(`       lint (fixed): ${i}`); }
  if (lintBug) for (const i of (r.bug.issues || []).slice(0, 8)) console.log(`       lint (bug): ${i}`);
}
// Cases whose probe reports beyondLimitPx (positive past the limit, negative inside it): how far each page is from flipping.
const lim = rows.filter((r) => r.bug.result?.value?.beyondLimitPx !== undefined);
if (lim.length) {
  console.log('limits (px past the limit on bug.html, px inside it on fixed.html):');
  for (const r of lim) { const b = r.bug.result.value.beyondLimitPx, f = r.fixed.result?.value?.beyondLimitPx;
    console.log(`  ${r.id.padEnd(9)} bug ${String(b).padStart(5)}   fixed ${String(f == null ? '-' : -f).padStart(5)}${Math.min(b, f == null ? Infinity : -f) < 16 ? '   under 16' : ''}`); }
}
for (const w of widths) {
  const at = widthRows.filter((r) => r.w === w).sort((a, b) => a.id.localeCompare(b.id));
  const flagged = at.filter((r) => r.error || r.issues?.length);
  console.log(`lint at ${w} px: ${flagged.length} of ${at.length} fixed pages with something to look at`);
  for (const r of flagged) { if (r.error) console.log(`  ${r.id.padEnd(9)} ERROR ${r.error}`); for (const i of r.issues || []) console.log(`  ${r.id.padEnd(9)} ${i}`); }
}
const pass = rows.filter((r) => r.ok).length;
if (lint) console.log(`lint: ${linted} of ${rows.length} fixed pages with something to look at`);
console.log(`check: ${pass} of ${rows.length} cases pass (present on bug.html, absent on fixed.html)`);
process.exit(pass === rows.length && rows.length > 0 ? 0 : 1);
