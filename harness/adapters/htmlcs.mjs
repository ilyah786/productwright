// HTML_CodeSniffer: its built script injected into the open page, standard WCAG2AA.
// Errors and warnings are findings; notices are left out.
import path from 'node:path';
import { packageInfo, clip, SELECTOR_FN } from '../lib/common.mjs';

export async function create(env) {
  const file = path.join(packageInfo(env.tools, 'html_codesniffer').root, 'build', 'HTMLCS.js');
  return {
    async run(job) {
      const { page } = await job.open();
      await page.addScriptTag({ path: file });
      const msgs = await page.evaluate(`new Promise((resolve, reject) => {
        const sel = ${SELECTOR_FN};
        window.HTMLCS.process('WCAG2AA', document, () => resolve(window.HTMLCS.getMessages().map((m) => ({ type: m.type, code: m.code, msg: m.msg, target: sel(m.element) }))), reject);
      })`);
      const word = { 1: 'error', 2: 'warning' };
      return { findings: msgs.filter((m) => word[m.type]).map((m) => ({ rule: m.code, severity: word[m.type], message: clip(m.msg), target: m.target })) };
    },
  };
}
