// responsive-audit (Python): its script's own audit and verdicts functions on the address, one size
// (the case's viewport), no screenshots; the theme is not set. Every item it lists is a finding.
// Severity "fail" where its own gate fails the page for that kind of item, "advisory" otherwise.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clip } from '../lib/common.mjs';
import { runProcess } from '../lib/process.mjs';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'py', 'responsive_audit_run.py');
// The words its gate uses for each kind of item it lists.
const GATE = { overflow: 'overflow +', offenders: 'overflow +', viewportExpanded: 'layout widened', clipped: 'clipped', zoomRisk: 'input<16px', distorted: 'distorted img', longLines: 'chars/line', upscaledImages: 'image upscaled', small: 'target<24px' };

export async function create(env) {
  const src = path.join(env.tools, 'python', 'responsive-audit', 'scripts', 'responsive_audit.py');
  return {
    async run(job) {
      const c = job.c;
      const out = path.join(env.workDir, env.id);
      const p = await runProcess(env.python, ['-I', script, src, job.url, String(c.viewport.width), String(c.viewport.height), out], { cwd: env.workDir, env: { ...process.env, HARNESS_PY_CHROMIUM: env.chromium || env.chrome }, timeoutMs: 200000 });
      job.raw = p.stdout + '\n--- stderr ---\n' + p.stderr;
      const line = p.stdout.split('\n').filter((l) => l.startsWith('{"harness"')).pop();
      if (!line) throw new Error(`no result (exit ${p.code}): ${clip(p.stderr || p.stdout, 500)}`);
      const res = JSON.parse(line);
      if (res.error) throw new Error(res.error);
      const row = res.row; const fails = res.fails || [];
      if (row.error) throw new Error(`responsive-audit: ${row.error}`);
      const failed = (key) => fails.some((f) => GATE[key] && f.includes(GATE[key]));
      const findings = [];
      const target = (i) => (typeof i === 'string' ? i : i.sel || i.selector || i.el || i.tag || '');
      for (const [key, v] of Object.entries(row)) {
        if (Array.isArray(v)) {
          for (const i of v) {
            if (i === null || typeof i !== 'object') continue;
            const severity = key === 'small' ? (i.severe && failed('small') ? 'fail' : 'advisory') : failed(key) ? 'fail' : 'advisory';
            findings.push({ rule: key, severity, message: clip(JSON.stringify(i), 300), target: target(i) });
          }
        } else if ((key === 'overflow' || key === 'viewportExpanded') && typeof v === 'number' && v > 1) findings.push({ rule: key, severity: failed(key) ? 'fail' : 'advisory', message: `${key} ${v}px`, target: '' });
      }
      if (fails.includes('viewport meta')) findings.push({ rule: 'viewportMeta', severity: 'fail', message: `viewport meta: ${clip(JSON.stringify(row.viewportMeta), 200)}`, target: '' });
      return { findings, themeApplied: false, gate: fails };
    },
  };
}
