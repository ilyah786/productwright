// rlint: its checkPage function on the open page, default configuration. rlint expects a Puppeteer
// page; the stand-in below passes the four calls it makes to the Playwright page.
import { importFrom, clip } from '../lib/common.mjs';

export async function create(env) {
  const { checkPage } = await importFrom(env.tools, 'rlint');
  return {
    async run(job) {
      const { page } = await job.open();
      const standIn = { url: () => page.url(), viewport: () => page.viewportSize(), evaluate: (fn, arg) => page.evaluate(fn, arg), $$: (s) => page.$$(s) };
      const res = await checkPage(standIn);
      job.raw = res;
      if (!Array.isArray(res.issues)) throw new Error('rlint returned no issues list');
      const findings = res.issues.map((i) => ({ rule: i.check, severity: i.severity, message: clip(i.message), target: i.element?.selector || '' }));
      return { findings };
    },
  };
}
