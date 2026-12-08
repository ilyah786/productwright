// axe-core: its script injected into the open page, default rules. options.targetSize switches on
// the target-size rule as well. Violations are findings; "incomplete" results are listed apart.
import path from 'node:path';
import { packageInfo, clip } from '../lib/common.mjs';

export async function create(env, options) {
  const file = path.join(packageInfo(env.tools, 'axe-core').root, 'axe.min.js');
  const flat = (list, sev) => list.flatMap((r) => r.nodes.map((n) => ({ rule: r.id, severity: n.impact || r.impact || sev, message: clip(`${r.help}. ${n.failureSummary || ''}`), target: n.target.flat().join(' ') })));
  return {
    async run(job) {
      const { page } = await job.open();
      await page.addScriptTag({ path: file });
      const res = await page.evaluate((o) => window.axe.run(document, o), options.targetSize ? { rules: { 'target-size': { enabled: true } } } : {});
      return { findings: flat(res.violations, ''), incomplete: flat(res.incomplete, 'incomplete') };
    },
  };
}
