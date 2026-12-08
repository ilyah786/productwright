// layout-inspector (Python): its detect_issues and accessibility_spatial functions called on the
// address, at the case's viewport; the theme is not set. Issues at every severity it reports
// (error, warning, info) are findings.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clip } from '../lib/common.mjs';
import { runProcess } from '../lib/process.mjs';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'py', 'layout_inspector_run.py');

export async function create(env) {
  const src = path.join(env.tools, 'python', 'layout-inspector');
  return {
    async run(job) {
      const c = job.c;
      const p = await runProcess(env.python, ['-I', script, src, job.url, String(c.viewport.width), String(c.viewport.height)], { cwd: env.workDir, env: { ...process.env, LAYOUT_INSPECTOR_CHROMIUM: env.chromium || env.chrome }, timeoutMs: 200000 });
      job.raw = p.stdout + '\n--- stderr ---\n' + p.stderr;
      const line = p.stdout.split('\n').filter((l) => l.startsWith('{"harness"')).pop();
      if (!line) throw new Error(`no result (exit ${p.code}): ${clip(p.stderr || p.stdout, 500)}`);
      const res = JSON.parse(line);
      if (res.error) throw new Error(res.error);
      const findings = [];
      const target = (i) => i.selector || i.element?.selector || i.element || i.target?.selector || i.a?.selector || '';
      for (const [fn, payload] of Object.entries(res.results)) {
        if (payload.error) throw new Error(`${fn}: ${clip(JSON.stringify(payload.error), 400)}`);
        for (const i of payload.issues || []) findings.push({ rule: `${fn}/${i.type || i.kind || i.rule || 'issue'}`, severity: i.severity || '', message: clip(i.message || i.detail || i.description || JSON.stringify(i)), target: typeof target(i) === 'string' ? target(i) : JSON.stringify(target(i)) });
      }
      return { findings, themeApplied: false };
    },
  };
}
