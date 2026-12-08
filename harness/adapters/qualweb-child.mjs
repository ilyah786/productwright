// One QualWeb evaluation in a process of its own (its browser pool can end the process on a failure).
//   node qualweb-child.mjs <tools folder> <browser binary> <headless: true|shell> <url> <width> <height> <mobile: 0|1>
// Prints one line of JSON starting with {"harness". The browser gets --no-sandbox: its own process
// sandbox does not start inside an outer sandbox that closes the network, and no page then loads.
import { requireFrom } from '../lib/common.mjs';

const [tools, exe, headless, url, width, height, mobile] = process.argv.slice(2);
const say = (o) => { process.stdout.write(JSON.stringify({ harness: 1, ...o }) + '\n'); };
const fail = (e) => { say({ error: String(e && (e.stack || e.message) || e).slice(0, 700) }); process.exit(1); };
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

const { QualWeb } = requireFrom(tools, '@qualweb/core');
const { ACTRules } = requireFrom(tools, '@qualweb/act-rules');
const { WCAGTechniques } = requireFrom(tools, '@qualweb/wcag-techniques');
const { BestPractices } = requireFrom(tools, '@qualweb/best-practices');

const qualweb = new QualWeb({});
await qualweb.start({ maxConcurrency: 1, timeout: 60000 }, { executablePath: exe, headless: headless === 'shell' ? 'shell' : true, args: ['--no-sandbox'] });
const w = Number(width), h = Number(height), m = mobile === '1';
const reports = await qualweb.evaluate({
  url, waitUntil: 'load', log: { console: false, file: false },
  viewport: { mobile: m, landscape: w > h, touch: m, resolution: { width: w, height: h } },
  modules: [new ACTRules({}), new WCAGTechniques({}), new BestPractices({})],
});
await qualweb.stop().catch(() => {});
const report = reports[url] || Object.values(reports)[0];
if (!report || !report.modules) fail(new Error('QualWeb returned no report for the page'));
const findings = [];
for (const [mod, mm] of Object.entries(report.modules)) {
  for (const [code, a] of Object.entries(mm.assertions || {})) {
    for (const r of a.results || []) {
      if (r.verdict !== 'failed' && r.verdict !== 'warning') continue;
      findings.push({ rule: `${mod}/${a.code || code}`, severity: r.verdict, message: `${a.name || ''}: ${r.description || ''}`, target: (r.elements || []).map((e) => e.pointer || '').filter(Boolean).join(' | ') });
    }
  }
}
say({ findings, viewport: report.system?.page?.viewport || null, modules: Object.fromEntries(Object.entries(report.modules).map(([k, v]) => [k, v.metadata || null])) });
process.exit(0);
