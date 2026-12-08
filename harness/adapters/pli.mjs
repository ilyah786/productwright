// Playwright Layout Inspector: LayoutInspector.audit() on the open page, default options
// (options.minTouchTargetSize changes its touch-target size). Every entry of every "...Issues"
// list in its result is a finding; the rule is the list's name.
import { importFrom, clip } from '../lib/common.mjs';

export async function create(env, options) {
  const mod = await importFrom(env.tools, '@spelech/playwright-layout-inspector');
  const LayoutInspector = mod.LayoutInspector || mod.default?.LayoutInspector;
  return {
    async run(job) {
      const { page } = await job.open();
      const audit = await new LayoutInspector(page).audit(options.minTouchTargetSize ? { minTouchTargetSize: options.minTouchTargetSize } : {});
      const { screenshot, screenshotBase64, ...rest } = audit;
      job.raw = rest;
      const findings = [];
      const kind = (i) => i.anomalyType || i.issueType || i.type || i.kind || '';
      const text = (i) => i.message || i.details || i.description || i.issue || i.reason || JSON.stringify(Object.fromEntries(Object.entries(i).filter(([k, v]) => !/selector|styles|suggest|boundingBox|rect/i.test(k) && typeof v !== 'object')));
      const where = (i) => i.selector || i.elementSelector || [i.selectorA, i.selectorB].filter(Boolean).join(' | ') || i.containerSelector || i.childSelector || i.parentSelector || '';
      const add = (rule, i) => findings.push(typeof i === 'string' ? { rule, severity: '', message: clip(i), target: '' } : { rule, severity: i.severity || '', message: clip(`${kind(i) ? kind(i) + ': ' : ''}${text(i)}`), target: where(i) });
      const walk = (obj, prefix) => {
        for (const [k, v] of Object.entries(obj || {})) {
          if (Array.isArray(v) && /issues$/i.test(k)) for (const i of v) { if (i && (typeof i === 'object' || typeof i === 'string')) add(prefix + k, i); }
          else if (v && typeof v === 'object' && !Array.isArray(v) && prefix === '') walk(v, k + '.');
        }
      };
      walk(rest, '');
      return { findings };
    },
  };
}
