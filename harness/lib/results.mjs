// Reading a run folder: <run>/<checker>/<case>-<bug|fixed>.json
import fs from 'node:fs';
import path from 'node:path';

export function listCheckers(runDir) {
  return fs.readdirSync(runDir, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.readdirSync(path.join(runDir, d.name)).some((f) => /-(bug|fixed)\.json$/.test(f))).map((d) => d.name).sort();
}

// Every result file of one checker: Map of case id -> { bug, fixed }. A side with no file is undefined.
export function readChecker(runDir, checker) {
  const out = new Map();
  for (const f of fs.readdirSync(path.join(runDir, checker)).sort()) {
    const m = /^(.*)-(bug|fixed)\.json$/.exec(f);
    if (!m) continue;
    const r = JSON.parse(fs.readFileSync(path.join(runDir, checker, f), 'utf8'));
    if (!Array.isArray(r.findings)) throw new Error(`${checker}/${f}: no findings list`);
    if (!out.has(m[1])) out.set(m[1], {});
    out.get(m[1])[m[2]] = r;
  }
  return out;
}

export const hasError = (r) => typeof r.error === 'string' && r.error !== '';
export const keyOf = (f) => `${f.rule}\u0000${f.target}`;
