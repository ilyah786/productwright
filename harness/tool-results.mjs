// Turns one run of the tool on the test set into result files of the shape the checkers get, so that
// candidates.mjs and tables.mjs can read them.
//
//   node tool-results.mjs --tool-run DIR --run DIR --id tool --testset DIR
//
// --tool-run is the --out folder of `run --testset ... `: it holds findings.json and timings.json.
// One result file is written per case and page: <run>/<id>/<case>-<bug|fixed>.json.
// - severity is the severity the run acts on (after the tool's rule policy); nativeSeverity is the
//   run's checkerSeverity field.
// - target is the element's anchor, or "(page)". When the run opened a page under more than one
//   condition (the grid), the condition is part of the target, so a finding on bug.html is only
//   matched by the same finding on fixed.html under the same condition.
// - A page with no line in timings.json and no gap: no result file is written for it, and
//   candidates.mjs lists the case as not measured.
// - A gap (coverage.gaps in findings.json) is a capture the tool itself says it could not check. A
//   gap whose reason holds the name of a condition the case was opened under takes that condition out
//   of BOTH pages of the case, and is listed under `gaps`; a page with no condition left, or with a gap
//   that holds no such name, gets an `error`, so the case is not measured.
// - Result files already in <run>/<id> are removed before the new ones are written.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, need, loadCases } from './lib/common.mjs';

const condKey = (c) => `${c.width}x${c.height}-${c.text}-${c.theme}`;

export function toolResults(toolRunDir, cases, id) {
  const file = JSON.parse(fs.readFileSync(path.join(toolRunDir, 'findings.json'), 'utf8'));
  const timings = JSON.parse(fs.readFileSync(path.join(toolRunDir, 'timings.json'), 'utf8'));
  const conds = new Map();
  for (const t of timings) { if (!conds.has(t.screen)) conds.set(t.screen, new Set()); conds.get(t.screen).add(condKey(t.conditions)); }
  const many = [...conds.values()].some((s) => s.size > 1);
  // The condition a gap is about: the longest condition name, among those the case's two pages were opened under, that its reason holds.
  const known = (screen) => { const id = screen.slice(0, screen.lastIndexOf('/')); return [...new Set(['bug', 'fixed'].flatMap((sd) => [...(conds.get(`${id}/${sd}`) || [])]))].sort((a, b) => b.length - a.length); };
  const gapsOf = (screen) => (file.coverage?.gaps || []).filter((g) => g.screen === screen).map((g) => ({ at: known(screen).find((k) => g.reason.includes(`at ${k}`)) ?? null, reason: g.reason }));
  const out = [];
  for (const c of cases) {
    const caseGaps = ['bug', 'fixed'].flatMap((side) => gapsOf(`${c.id}/${side}`).map((g) => ({ page: side, ...g })));
    const dropped = new Set(caseGaps.filter((g) => g.at).map((g) => g.at));
    for (const side of ['bug', 'fixed']) {
    const screen = `${c.id}/${side}`;
    if (!conds.has(screen) && !gapsOf(screen).length) continue;
    const kept = [...(conds.get(screen) || [])].filter((k) => !dropped.has(k)).sort();
    const whole = gapsOf(screen).find((g) => !g.at);
    const error = whole ? `gap: ${whole.reason}` : !kept.length ? `gap at every condition: ${caseGaps[0]?.reason ?? 'not opened'}` : '';
    const findings = error ? [] : file.findings.filter((f) => f.screen === screen && kept.includes(condKey(f.conditions))).map((f) => ({
      rule: `${f.rule.checker}/${f.rule.id}`, severity: f.severity, nativeSeverity: f.checkerSeverity, kind: f.rule.kind,
      message: f.message, target: (f.element ? f.element.anchor : '(page)') + (many ? ` @ ${condKey(f.conditions)}` : ''),
      selector: f.element ? f.element.selector : null,
    }));
    out.push({ checker: id, version: file.tool?.version ?? null, case: c.id, page: side, kind: 'tool', conditions: kept, findings, ...(caseGaps.length ? { gaps: caseGaps } : {}), ...(error ? { error } : {}) });
    }
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2), { 'tool-run': 1, run: 1, id: 1, testset: 1 });
  const runDir = path.resolve(need(opts, 'run')); const id = need(opts, 'id');
  const results = toolResults(path.resolve(need(opts, 'tool-run')), loadCases(path.resolve(need(opts, 'testset'))), id);
  fs.mkdirSync(path.join(runDir, id), { recursive: true });
  for (const f of fs.readdirSync(path.join(runDir, id))) if (/-(bug|fixed)\.json$/.test(f)) fs.rmSync(path.join(runDir, id, f));
  for (const r of results) fs.writeFileSync(path.join(runDir, id, `${r.case}-${r.page}.json`), JSON.stringify(r, null, 1) + '\n');
  console.log(`${id}: ${results.length} result files, ${results.reduce((n, r) => n + r.findings.length, 0)} findings`);
}
