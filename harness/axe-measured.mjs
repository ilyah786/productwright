// Step B. From the axe-core result files of a run, writes
//   <run>/axe-measured.json         per case: the rule ids axe-core reports on bug.html and on fixed.html
//                                   (violations; "incomplete" listed apart)
//   <run>/axe-predictions-wrong.md  one line per case whose case.json prediction (expect.axeRules: the
//                                   rule ids expected on the bug page) differs from what was measured
//
//   node axe-measured.mjs --run DIR --testset DIR [--checker axe-core]
//
// case.json is read, never changed. A case with no expect.axeRules field has no prediction and is
// listed as such. A case whose bug page errored, or has no result file, is listed as not measured.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, need, loadCases } from './lib/common.mjs';
import { readChecker, hasError } from './lib/results.mjs';

const opts = parseArgs(process.argv.slice(2), { run: 1, testset: 1, checker: 1 });
const runDir = path.resolve(need(opts, 'run'));
const checker = opts.checker || 'axe-core';
const cases = loadCases(path.resolve(need(opts, 'testset')));
const results = readChecker(runDir, checker);

const ids = (list) => [...new Set((list || []).map((f) => f.rule))].sort();
const side = (r) => (!r ? { measured: false, reason: 'no result file' } : hasError(r) ? { measured: false, reason: r.error } : { measured: true, violations: ids(r.findings), incomplete: ids(r.incomplete) });

const out = { checker, version: null, cases: {} };
const wrong = [], noPrediction = [], notMeasured = [];
let compared = 0, agree = 0, onlyShared = 0;
for (const c of cases) {
  const r = results.get(c.id) || {};
  out.version = out.version || r.bug?.version || r.fixed?.version || null;
  const bug = side(r.bug), fixed = side(r.fixed);
  const predicted = Array.isArray(c.expect?.axeRules) ? [...c.expect.axeRules].sort() : null;
  out.cases[c.id] = { group: c.group, bug, fixed, predictedOnBug: predicted };
  if (predicted === null) { noPrediction.push(c.id); continue; }
  if (!bug.measured) { notMeasured.push(`${c.id}: bug page not measured (${bug.reason})`); continue; }
  compared++;
  const missing = predicted.filter((x) => !bug.violations.includes(x));
  const extra = bug.violations.filter((x) => !predicted.includes(x));
  if (!missing.length && !extra.length) { agree++; continue; }
  const fixedToo = fixed.measured ? extra.filter((x) => fixed.violations.includes(x)) : [];
  if (!missing.length && fixed.measured && fixedToo.length === extra.length) onlyShared++;
  wrong.push(`- ${c.id} (${c.group}): predicted [${predicted.join(', ')}]; measured on bug.html [${bug.violations.join(', ')}]` +
    (missing.length ? `; predicted, not reported: ${missing.join(', ')}` : '') +
    (extra.length ? `; reported, not predicted: ${extra.join(', ')}` : '') +
    (fixedToo.length ? `; of those, also on fixed.html: ${fixedToo.join(', ')}` : '') +
    (fixed.measured ? '' : `; fixed.html not measured`));
}
out.summary = { cases: cases.length, withPrediction: cases.length - noPrediction.length, compared, agree, differ: wrong.length, differOnlyByRulesAlsoOnFixed: onlyShared, notMeasured: notMeasured.length };

fs.writeFileSync(path.join(runDir, 'axe-measured.json'), JSON.stringify(out, null, 1) + '\n');
const md = [
  `# axe-core predictions that differ from the measurement`, '',
  `Checker: ${checker} ${out.version || ''}. Prediction: \`expect.axeRules\` in each case.json (rule ids expected on bug.html).`,
  `Measured: the rule ids of the violations axe-core reported on bug.html. "incomplete" results are not counted.`, '',
  `Cases: ${cases.length}. With a prediction: ${out.summary.withPrediction}. Compared: ${compared}. Same: ${agree}. Different: ${wrong.length}. Not measured: ${notMeasured.length}.`, '',
  `Of the ${wrong.length} different, ${onlyShared} differ only by rules that axe-core also reports on fixed.html (nothing predicted is missing).`, '',
  ...(wrong.length ? wrong : ['No case differs.']),
  ...(notMeasured.length ? ['', '## Not measured', '', ...notMeasured.map((l) => `- ${l}`)] : []),
  ...(noPrediction.length ? ['', '## No prediction field', '', ...noPrediction.map((l) => `- ${l}`)] : []), '',
].join('\n');
fs.writeFileSync(path.join(runDir, 'axe-predictions-wrong.md'), md);
console.log(`axe-measured: ${cases.length} cases, ${compared} compared, ${agree} same, ${wrong.length} different (${onlyShared} only by rules also on fixed.html), ${notMeasured.length} not measured, ${noPrediction.length} without a prediction`);
