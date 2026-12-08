// QualWeb: its own browser (Puppeteer, pointed at the Chromium given to the harness) on the address,
// with its three modules: ACT rules, WCAG techniques, best practices. The viewport is the case's;
// the theme is not set. Results with verdict "failed" or "warning" are findings. Each page is
// evaluated in a process of its own (qualweb-child.mjs).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clip } from '../lib/common.mjs';
import { runProcess } from '../lib/process.mjs';

const child = path.join(path.dirname(fileURLToPath(import.meta.url)), 'qualweb-child.mjs');

export async function create(env) {
  return {
    async run(job) {
      const c = job.c; const mobile = /phone/.test(c.faultLine?.device || '');
      const p = await runProcess(process.execPath, [child, env.tools, env.chrome, 'true', job.url, String(c.viewport.width), String(c.viewport.height), mobile ? '1' : '0'], { cwd: env.workDir, env: process.env, timeoutMs: 150000 });
      const line = p.stdout.split('\n').filter((l) => l.startsWith('{"harness"')).pop();
      if (!line) throw new Error(`no result (exit ${p.code}): ${clip(p.stderr || p.stdout, 500)}`);
      const res = JSON.parse(line);
      if (res.error) throw new Error(res.error);
      return { findings: res.findings.map((f) => ({ ...f, message: clip(f.message) })), themeApplied: false, browser: res.viewport?.userAgent || '', modules: res.modules };
    },
  };
}
