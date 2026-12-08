// Siteimprove Alfa: the open page's document is copied into Alfa's own model and audited with every
// rule of its default set. "failed" and "cantTell" outcomes are findings.
import { importFrom, clip } from '../lib/common.mjs';

export async function create(env) {
  const { Playwright } = await importFrom(env.tools, '@siteimprove/alfa-playwright');
  const { Audit } = await importFrom(env.tools, '@siteimprove/alfa-act');
  const rules = (await importFrom(env.tools, '@siteimprove/alfa-rules')).default;
  const where = (t) => {
    if (t === undefined || t === null) return '';
    try { if (typeof t.path === 'function') return t.path(); } catch { /* fall through */ }
    try { if (typeof t[Symbol.iterator] === 'function') return [...t].map(where).join(' | '); } catch { /* fall through */ }
    try { return clip(JSON.stringify(t.toJSON ? t.toJSON() : t), 200); } catch { return clip(String(t), 200); }
  };
  return {
    async run(job) {
      const { page } = await job.open();
      const handle = await page.evaluateHandle(() => window.document);
      const alfaPage = await Playwright.toPage(handle);
      const outcomes = await Audit.of(alfaPage, rules).evaluate();
      const findings = [];
      for (const o of outcomes) {
        const j = o.toJSON();
        if (j.outcome !== 'failed' && j.outcome !== 'cantTell') continue;
        const id = String(j.rule?.uri || '').split('/').pop();
        let message = '';
        if (j.outcome === 'failed') {
          const bad = Object.values(j.expectations || []).map((e) => (Array.isArray(e) ? e[1] : e)).filter((e) => e && e.type === 'err').map((e) => e.error?.message).filter(Boolean);
          message = bad.join(' ');
        }
        findings.push({ rule: id, severity: j.outcome, message: clip(message), target: where(o.target) });
      }
      return { findings };
    },
  };
}
