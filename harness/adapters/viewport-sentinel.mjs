// Viewport Sentinel: its detector functions on the open page, at its standard thresholds. Its
// command line is not used (it runs a fixed device list on three browsers). The mobile-menu
// detector runs where the case's device is a phone or a tablet, as its own runner does.
// Entries it marks "pass", or not applicable, are not findings.
import fs from 'node:fs';
import path from 'node:path';
import { packageInfo, requireFrom, clip } from '../lib/common.mjs';

export async function create(env) {
  const root = packageInfo(env.tools, 'viewport-sentinel').root;
  const load = (f) => requireFrom(env.tools, path.join(root, 'src', 'detectors', f));
  const { detectOverflow } = load('overflow.js'); const { detectEdgeLeak } = load('edge-leak.js');
  const { detectShadowClipping } = load('shadow-clipping.js'); const { detectMobileMenu } = load('mobile-menu.js');
  const outDir = path.join(env.workDir, env.id); fs.mkdirSync(path.join(outDir, 'screenshots'), { recursive: true });
  return {
    async run(job) {
      const { page } = await job.open();
      const config = { siteUrl: job.url, strict: false, debug: false, headed: false, outDir, screenshotsDir: path.join(outDir, 'screenshots'), mode: 'standard', thresholds: { overflowTolerance: 1, visualStripContrast: 60, menuGapMax: 6, shadowSuspectPx: 8 } };
      const issues = [];
      issues.push(...await detectOverflow(page, config));
      issues.push(...await detectEdgeLeak(page, config));
      issues.push(...await detectShadowClipping(page, config));
      const device = job.c.faultLine?.device || '';
      if (/phone|tablet/.test(device)) issues.push(...await detectMobileMenu(page, config, device));
      job.raw = issues;
      const findings = issues.filter((i) => i.severity !== 'pass' && !i.notApplicable).map((i) => ({ rule: i.type, severity: i.severity, message: clip(`${i.title}. ${i.detail || ''}`), target: i.selector || i.element?.selector || (typeof i.element === 'string' ? i.element : '') }));
      return { findings };
    },
  };
}
