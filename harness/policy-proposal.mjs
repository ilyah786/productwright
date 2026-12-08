// Per rule of the tool, over its runs in a run folder: how often the checker itself calls a finding
// on a fixed page an error, and how many cases the rule caught, for the right reason, by such an error.
// Writes <run>/policy-proposal.json and .md. It proposes; it does not write the tool's policy file.
//
//   node policy-proposal.mjs --run DIR --judgement FILE [--ids tool,tool+grid]
//
// "Proposed to fail a run alone": no native error on any fixed page in these runs, and at least one
// case caught for the right reason by a native error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, need } from './lib/common.mjs';
import { readChecker, hasError } from './lib/results.mjs';

export function policyProposal(runDir, candidates, judgement, ids) {
  const verdict = new Map(judgement.judgements.map((j) => [j.id, j.rightReason]));
  const rules = {};
  const rule = (r) => (rules[r] ||= { fixedNativeErrors: 0, fixedPagesWithNativeError: new Set(), fixedFindings: 0, caughtByNativeError: new Set(), caught: new Set() });
  for (const id of ids) {
    for (const [caseId, r] of readChecker(runDir, id)) {
      if (!r.fixed || hasError(r.fixed)) continue;
      for (const f of r.fixed.findings) { const k = rule(f.rule); k.fixedFindings++; if (f.nativeSeverity === 'error') { k.fixedNativeErrors++; k.fixedPagesWithNativeError.add(caseId); } }
    }
    const native = new Map();
    for (const [caseId, r] of readChecker(runDir, id)) if (r.bug) for (const f of r.bug.findings) native.set(`${caseId}\u0000${f.rule}\u0000${f.target}`, f.nativeSeverity);
    for (const c of candidates.checkers[id].candidates) {
      if (verdict.get(c.id) !== true) { if (typeof verdict.get(c.id) !== 'boolean') throw new Error(`not judged: ${c.id}`); continue; }
      const k = rule(c.rule); k.caught.add(c.case);
      if (native.get(`${c.case}\u0000${c.rule}\u0000${c.target}`) === 'error') k.caughtByNativeError.add(c.case);
    }
  }
  return Object.fromEntries(Object.entries(rules).sort().map(([r, k]) => [r, {
    fixedFindings: k.fixedFindings, fixedNativeErrors: k.fixedNativeErrors, fixedPagesWithNativeError: [...k.fixedPagesWithNativeError].sort(),
    casesCaught: [...k.caught].sort(), casesCaughtByNativeError: [...k.caughtByNativeError].sort(),
    proposedFailsAlone: k.fixedNativeErrors === 0 && k.caughtByNativeError.size > 0 }]));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2), { run: 1, judgement: 1, ids: 1 });
  const runDir = path.resolve(need(opts, 'run'));
  const p = policyProposal(runDir, JSON.parse(fs.readFileSync(path.join(runDir, 'candidates.json'), 'utf8')), JSON.parse(fs.readFileSync(path.resolve(need(opts, 'judgement')), 'utf8')), (opts.ids || 'tool,tool+grid').split(','));
  fs.writeFileSync(path.join(runDir, 'policy-proposal.json'), JSON.stringify(p, null, 1) + '\n');
  const lines = ['# Rule policy: what these runs would propose', '', '| Rule | Findings on fixed pages | of which native errors | Fixed pages with a native error | Cases caught | of which by a native error | Proposed to fail a run alone |', '|---|---|---|---|---|---|---|'];
  for (const [r, k] of Object.entries(p)) lines.push(`| ${r} | ${k.fixedFindings} | ${k.fixedNativeErrors} | ${k.fixedPagesWithNativeError.length} | ${k.casesCaught.length} | ${k.casesCaughtByNativeError.length} | ${k.proposedFailsAlone ? 'yes' : 'no'} |`);
  fs.writeFileSync(path.join(runDir, 'policy-proposal.md'), lines.join('\n') + '\n');
  console.log(`policy-proposal: ${Object.keys(p).length} rules, ${Object.values(p).filter((k) => k.proposedFailsAlone).length} proposed to fail a run alone`);
}
