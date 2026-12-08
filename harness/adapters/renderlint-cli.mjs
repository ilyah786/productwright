// renderlint, its own command line on the address: one page, no crawling, no route discovery, no
// source scan, no screenshots, the case's viewport, sweep off. For a light case --light; for a dark
// case --dark (its help: "force color schemes"). Every issue it reports is kept; `stats.schemes` in
// the result file says which colour schemes it checked on that page.
import path from 'node:path';
import { packageInfo, clip } from '../lib/common.mjs';
import { runProcess } from '../lib/process.mjs';

export async function create(env) {
  const { root, json } = packageInfo(env.tools, '@yitec/renderlint');
  const bin = path.join(root, typeof json.bin === 'string' ? json.bin : json.bin.renderlint);
  return {
    async run(job) {
      const c = job.c; const u = new URL(job.url); const dark = c.theme === 'dark';
      const out = path.join(env.workDir, env.id, `${c.id}-${job.side}`);
      const args = [bin, '--url', u.origin, '--pages', u.pathname, '--no-crawl', '--no-routes', '--no-scan', '--no-screenshots', '--no-sweep',
        '--viewports', `${c.viewport.width}x${c.viewport.height}`, dark ? '--dark' : '--light', '--fail-on', 'never', '--format', 'json', '--out', out, '-q'];
      const p = await runProcess(process.execPath, args, { cwd: env.workDir, env: { ...process.env, RENDERLINT_CHROME: env.chromium || env.chrome }, timeoutMs: 200000 });
      job.raw = p.stdout + '\n--- stderr ---\n' + p.stderr;
      const start = p.stdout.indexOf('{');
      if (start < 0) throw new Error(`renderlint exited ${p.code} without JSON: ${clip(p.stderr || p.stdout, 400)}`);
      const res = JSON.parse(p.stdout.slice(start));
      if (!res.stats || !Array.isArray(res.issues)) throw new Error('renderlint JSON has no stats or issues');
      const checked = res.stats.pages ?? res.stats.pagesChecked;
      if (checked === 0) throw new Error(`renderlint checked no page: ${clip(JSON.stringify(res.stats), 300)}`);
      return { findings: res.issues.map((i) => ({ rule: i.rule, severity: i.severity || 'error', message: clip(i.message), target: i.selector || '' })), stats: res.stats };
    },
  };
}
