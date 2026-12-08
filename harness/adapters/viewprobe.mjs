// ViewProbe: its ProbeEngine on the address, one viewport (the case's). It is given the harness's
// browser, so it starts none of its own; it loads the page itself, and the theme is not set.
import { importFrom, clip } from '../lib/common.mjs';

export async function create(env) {
  const { ProbeEngine } = await importFrom(env.tools, 'viewprobe');
  return {
    async run(job) {
      const engine = new ProbeEngine();
      engine.browser = await env.sharedBrowser();
      const c = job.c;
      const res = await engine.probe({ url: job.url, viewports: [{ name: 'case', width: c.viewport.width, height: c.viewport.height }], microCrops: false });
      job.raw = res;
      return { findings: res.violations.map((v) => ({ rule: v.type, severity: v.severity, message: clip(v.message), target: v.selector || '' })) };
    },
  };
}
