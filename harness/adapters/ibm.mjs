// IBM Equal Access: accessibility-checker-engine's script injected into the open page,
// policy IBM_Accessibility. Every result that is not a pass is a finding; the severity is the
// engine's own level word.
import path from 'node:path';
import { packageInfo, clip } from '../lib/common.mjs';

const LEVEL = { 'VIOLATION/FAIL': 'violation', 'VIOLATION/POTENTIAL': 'potentialviolation', 'RECOMMENDATION/FAIL': 'recommendation', 'RECOMMENDATION/POTENTIAL': 'potentialrecommendation' };

export async function create(env) {
  const file = path.join(packageInfo(env.tools, 'accessibility-checker-engine').root, 'ace.js');
  return {
    async run(job) {
      const { page } = await job.open();
      await page.addScriptTag({ path: file });
      const rows = await page.evaluate(async () => {
        const report = await new window.ace.Checker().check(document, ['IBM_Accessibility']);
        return report.results.map((r) => ({ rule: r.ruleId, value: r.value, message: r.message, target: r.path && r.path.dom }));
      });
      const findings = [];
      for (const r of rows) {
        if (!Array.isArray(r.value) || r.value[1] === 'PASS') continue;
        const severity = r.value[1] === 'MANUAL' ? 'manual' : LEVEL[r.value.join('/')] || r.value.join('/').toLowerCase();
        findings.push({ rule: r.rule, severity, message: clip(r.message), target: r.target || '' });
      }
      return { findings };
    },
  };
}
