// From candidates.json and a filled judgement file, writes <run>/tables.md and <run>/tables.json:
// per checker, catches by group (width, shift, a11y, blank) and in all, of how many cases; fixed
// pages with at least one error-level finding; pages that errored.
//
//   node tables.mjs --run DIR --judgement FILE [--union NAME=checker,checker ...]
//
// A case is caught by a checker when at least one of its candidates there has rightReason true.
// It is caught by an error when one of those candidates has an error-level severity (checkers.mjs).
// --union adds a row: the cases caught by any of the named checkers. It may be given more than once.
// It refuses to run while any rightReason is null, or when the judgement file and candidates.json
// do not list the same candidates.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, need } from './lib/common.mjs';

export const GROUPS = ['width', 'shift', 'a11y', 'blank'];

export function buildTables(data, judgement, unions = {}) {
  const list = judgement?.judgements;
  if (!Array.isArray(list)) throw new Error('the judgement file has no judgements list');
  const verdict = new Map();
  for (const j of list) {
    if (verdict.has(j.id)) throw new Error(`judged twice: ${j.id}`);
    verdict.set(j.id, j.rightReason);
  }
  const all = Object.values(data.checkers).flatMap((k) => k.candidates.map((c) => c.id));
  const unjudged = all.filter((id) => !verdict.has(id) || verdict.get(id) === null || verdict.get(id) === undefined);
  if (unjudged.length) throw new Error(`${unjudged.length} candidate(s) not judged (rightReason is null or missing), first: ${unjudged[0]}`);
  const notBoolean = all.filter((id) => typeof verdict.get(id) !== 'boolean');
  if (notBoolean.length) throw new Error(`rightReason must be true or false: ${notBoolean[0]}`);
  const unknown = [...verdict.keys()].filter((id) => !all.includes(id));
  if (unknown.length) throw new Error(`${unknown.length} judgement(s) match no candidate, first: ${unknown[0]}`);

  const totals = Object.fromEntries(GROUPS.map((g) => [g, data.cases.filter((c) => c.group === g).length]));
  const other = data.cases.filter((c) => !GROUPS.includes(c.group));
  if (other.length) throw new Error(`case with an unknown group: ${other[0].id}`);
  const out = { cases: data.cases.length, groupSizes: totals, checkers: {} };
  for (const [id, k] of Object.entries(data.checkers)) {
    const caught = new Map(); const byError = new Set();
    for (const c of k.candidates) if (verdict.get(c.id) === true) { caught.set(c.case, c.group); if (k.errorLevel.includes(c.severity)) byError.add(c.case); }
    const byGroup = Object.fromEntries(GROUPS.map((g) => [g, [...caught.values()].filter((x) => x === g).length]));
    out.checkers[id] = {
      version: k.version, catchesByGroup: byGroup, catches: caught.size, caughtByError: byError.size, caughtCases: [...caught.keys()].sort(), caughtByErrorCases: [...byError].sort(),
      candidates: k.candidates.length, candidatesRightReason: k.candidates.filter((c) => verdict.get(c.id) === true).length,
      fixedPagesWithErrorLevel: k.fixedFindings.pagesWithErrorLevel, errorLevel: k.errorLevel, pagesErrored: k.pagesErrored, pages: k.pages,
    };
  }
  out.unions = {};
  const groupOf = new Map(data.cases.map((c) => [c.id, c.group]));
  for (const [name, ids] of Object.entries(unions)) {
    const missing = ids.filter((id) => !out.checkers[id]); if (missing.length) throw new Error(`union ${name} names a checker with no results: ${missing[0]}`);
    const cs = [...new Set(ids.flatMap((id) => out.checkers[id].caughtCases))].sort();
    out.unions[name] = { checkers: ids, catchesByGroup: Object.fromEntries(GROUPS.map((g) => [g, cs.filter((c) => groupOf.get(c) === g).length])), catches: cs.length, caughtCases: cs };
  }
  return out;
}

export function tablesMarkdown(t) {
  const g = t.groupSizes;
  const lines = ['# Catches per checker', '',
    'A case counts as caught when a reviewer judged at least one of its candidates to be there for the right reason.', '',
    `| Checker | Version | ${GROUPS.map((x) => `${x} (${g[x]})`).join(' | ')} | All (${t.cases}) | of which by an error-level finding | Fixed pages with an error-level finding | Pages errored |`,
    `|---|---|${GROUPS.map(() => '---').join('|')}|---|---|---|---|`];
  for (const [id, k] of Object.entries(t.checkers)) lines.push(`| ${id} | ${k.version || ''} | ${GROUPS.map((x) => k.catchesByGroup[x]).join(' | ')} | ${k.catches} | ${k.caughtByError} | ${k.fixedPagesWithErrorLevel} | ${k.pagesErrored} of ${k.pages} |`);
  for (const [name, u] of Object.entries(t.unions || {})) lines.push(`| ${name}: any of ${u.checkers.join(', ')} | | ${GROUPS.map((x) => u.catchesByGroup[x]).join(' | ')} | ${u.catches} | | | |`);
  lines.push('', 'Error-level severities per checker, as each checker words them:', '');
  for (const [id, k] of Object.entries(t.checkers)) lines.push(`- ${id}: ${k.errorLevel.join(', ') || '(none set)'}`);
  return lines.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2); const unions = {};
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--union') { const [name, list] = String(argv[i + 1] || '').split('='); if (!name || !list) { console.error('tables: --union NAME=checker,checker'); process.exit(2); } unions[name] = list.split(','); argv.splice(i, 2); i--; }
  const opts = parseArgs(argv, { run: 1, judgement: 1 });
  const runDir = path.resolve(need(opts, 'run'));
  const data = JSON.parse(fs.readFileSync(path.join(runDir, 'candidates.json'), 'utf8'));
  const judgement = JSON.parse(fs.readFileSync(path.resolve(need(opts, 'judgement')), 'utf8'));
  let t;
  try { t = buildTables(data, judgement, unions); } catch (e) { console.error(`tables: ${e.message}`); process.exit(1); }
  fs.writeFileSync(path.join(runDir, 'tables.json'), JSON.stringify(t, null, 1) + '\n');
  fs.writeFileSync(path.join(runDir, 'tables.md'), tablesMarkdown(t));
  console.log(`tables: ${Object.keys(t.checkers).length} checkers, ${t.cases} cases`);
}
