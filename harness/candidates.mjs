// From the result files of a run, writes
//   <run>/candidates.json          per checker and case: the candidate catches, and the fixed-page findings
//   <run>/candidates.md            the review sheet
//   <run>/judgement-template.json  every candidate with "rightReason": null
//
//   node candidates.mjs --run DIR --testset DIR [--checkers a,b]
//
// A candidate is a finding on bug.html with no finding of the same rule and the same target on
// fixed.html. It is not yet a catch: a reviewer decides for each one whether it is there for the
// right reason. A case where either page errored, or has no result file, gives no candidates and is
// listed under `errored`: an errored page is never read as a page without findings.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, need, loadCases } from './lib/common.mjs';
import { listCheckers, readChecker, hasError, keyOf } from './lib/results.mjs';
import { CHECKERS, TOOL_CONFIGS } from './checkers.mjs';

export function buildCandidates(runDir, cases, only, registry = [...CHECKERS, ...TOOL_CONFIGS]) {
  const checkers = (only || listCheckers(runDir));
  const out = { cases: cases.map((c) => ({ id: c.id, group: c.group, fault: c.faultLine?.fault ?? null })), checkers: {} };
  for (const checker of checkers) {
    const results = readChecker(runDir, checker);
    const entry = registry.find((x) => x.id === checker);
    const k = { version: null, errorLevel: entry ? entry.errorLevel : [], pages: 0, pagesErrored: 0, errored: [], candidates: [], fixedFindings: { total: 0, bySeverity: {}, pagesWithFindings: 0, pagesWithErrorLevel: 0, byCase: {} }, casesCompared: 0 };
    for (const c of cases) {
      const r = results.get(c.id) || {};
      let ok = true;
      for (const side of ['bug', 'fixed']) {
        const x = r[side];
        if (!x) { k.errored.push({ case: c.id, page: side, error: 'no result file' }); ok = false; continue; }
        k.pages++; k.version = k.version || x.version || null;
        if (hasError(x)) { k.pagesErrored++; k.errored.push({ case: c.id, page: side, error: x.error }); ok = false; }
      }
      if (r.fixed && !hasError(r.fixed)) {
        const sev = {};
        for (const f of r.fixed.findings) { sev[f.severity] = (sev[f.severity] || 0) + 1; k.fixedFindings.bySeverity[f.severity] = (k.fixedFindings.bySeverity[f.severity] || 0) + 1; k.fixedFindings.total++; }
        if (r.fixed.findings.length) { k.fixedFindings.pagesWithFindings++; k.fixedFindings.byCase[c.id] = sev; }
        if (r.fixed.findings.some((f) => k.errorLevel.includes(f.severity))) k.fixedFindings.pagesWithErrorLevel++;
      }
      if (!ok) continue;
      k.casesCompared++;
      const onFixed = new Set(r.fixed.findings.map(keyOf));
      const seen = new Set();
      for (const f of r.bug.findings) {
        if (onFixed.has(keyOf(f)) || seen.has(keyOf(f))) continue;
        seen.add(keyOf(f));
        const n = String(k.candidates.filter((x) => x.case === c.id).length + 1).padStart(2, '0');
        k.candidates.push({ id: `${checker}/${c.id}/${n}`, case: c.id, group: c.group, rule: f.rule, severity: f.severity, message: f.message, target: f.target });
      }
    }
    out.checkers[checker] = k;
  }
  return out;
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');

export function reviewSheet(data) {
  const lines = ['# Candidate catches: review sheet', '',
    'A candidate is a finding on bug.html with no finding of the same rule and target on fixed.html. It is not yet a catch.',
    'For each candidate, the reviewer sets `rightReason` in the judgement file: true when the finding describes the fault in the fault line, false when it is on the page for another reason.', ''];
  const fault = new Map(data.cases.map((c) => [c.id, c]));
  for (const [checker, k] of Object.entries(data.checkers)) {
    const sev = Object.entries(k.fixedFindings.bySeverity).sort().map(([s, n]) => `${s || '(none)'} ${n}`).join(', ') || 'none';
    lines.push(`## ${checker} ${k.version || ''}`, '',
      `Pages with a result file: ${k.pages}. Pages errored: ${k.pagesErrored}. Cases compared: ${k.casesCompared}. Candidates: ${k.candidates.length}, in ${new Set(k.candidates.map((c) => c.case)).size} cases.`,
      `Findings on fixed pages: ${k.fixedFindings.total} (${sev}), on ${k.fixedFindings.pagesWithFindings} pages.`, '');
    if (k.errored.length) { lines.push('Not measured:', ''); for (const e of k.errored) lines.push(`- ${e.case} ${e.page}: ${cell(e.error).slice(0, 200)}`); lines.push(''); }
    let last = null;
    for (const c of k.candidates) {
      if (c.case !== last) { last = c.case; lines.push(`### ${checker} / ${c.case} (${c.group})`, '', `Fault: ${fault.get(c.case)?.fault ?? '(no fault line)'}`, '', '| candidate | rule | severity | message | target |', '|---|---|---|---|---|'); }
      lines.push(`| ${c.id} | ${cell(c.rule)} | ${cell(c.severity)} | ${cell(c.message)} | ${cell(c.target)} |`);
      const next = k.candidates[k.candidates.indexOf(c) + 1];
      if (!next || next.case !== c.case) lines.push('');
    }
  }
  return lines.join('\n') + '\n';
}

export function judgementTemplate(data) {
  return { note: 'Set rightReason to true or false for every candidate. tables.mjs refuses to run while any is null.',
    judgements: Object.values(data.checkers).flatMap((k) => k.candidates.map((c) => ({ id: c.id, rightReason: null, note: '' }))) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2), { run: 1, testset: 1, checkers: 1 });
  const runDir = path.resolve(need(opts, 'run'));
  const cases = loadCases(path.resolve(need(opts, 'testset')));
  const data = buildCandidates(runDir, cases, opts.checkers ? opts.checkers.split(',') : null);
  fs.writeFileSync(path.join(runDir, 'candidates.json'), JSON.stringify(data, null, 1) + '\n');
  fs.writeFileSync(path.join(runDir, 'candidates.md'), reviewSheet(data));
  fs.writeFileSync(path.join(runDir, 'judgement-template.json'), JSON.stringify(judgementTemplate(data), null, 1) + '\n');
  for (const [id, k] of Object.entries(data.checkers)) console.log(`${id}: pages ${k.pages}, errored ${k.pagesErrored}, candidates ${k.candidates.length} in ${new Set(k.candidates.map((c) => c.case)).size} cases, fixed-page findings ${k.fixedFindings.total}`);
}
