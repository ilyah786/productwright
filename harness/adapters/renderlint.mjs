// renderlint, on the open page: its Playwright function, at the case's viewport and colour scheme
// only (its sweep over other widths is off; its other defaults stay). options.minTapTarget changes
// its tap-target size. Each call gets its own label, because it skips a state it has seen.
import path from 'node:path';
import { importFrom, clip } from '../lib/common.mjs';

export async function create(env, options) {
  const { renderlint } = await importFrom(env.tools, '@yitec/renderlint/playwright');
  let n = 0;
  return {
    async run(job) {
      const { page } = await job.open();
      const c = job.c;
      const issues = await renderlint(page, `${c.id}-${job.side}`, {
        viewports: [`${c.viewport.width}x${c.viewport.height}`], colorSchemes: [c.theme === 'dark' ? 'dark' : 'light'], sweep: false,
        screenshots: false, outputDir: path.join(env.workDir, env.id), role: `${env.id}-${c.id}-${job.side}-${++n}-${Date.now()}`,
        ...(options.minTapTarget ? { minTapTarget: options.minTapTarget } : {}),
      });
      job.raw = issues;
      return { findings: issues.map((i) => ({ rule: i.rule, severity: i.severity || 'error', message: clip(i.message), target: i.selector || '' })) };
    },
  };
}
