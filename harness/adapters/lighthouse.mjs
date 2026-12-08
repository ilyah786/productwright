// Lighthouse: run on the address through its Node API, on a Chromium the harness starts with a
// debugging port on 127.0.0.1. Categories: accessibility, best-practices, performance. The screen is
// emulated at the case's viewport (mobile form factor for phones, desktop otherwise); the theme is
// not set. A finding is an audit of those categories that Lighthouse rates "fail" (score under 0.5)
// or "average" (under 0.9); one finding per listed element where the audit lists elements.
// Cumulative layout shift above zero that Lighthouse still rates "pass" is kept as a finding with
// severity "pass", so that a measured shift under its limit stays visible.
import { importFrom, freePort, clip, withTimeout } from '../lib/common.mjs';

// Two audits judge how the page was served and how the browser was started, which here are the
// harness's own server and launch flags, not the page: bf-cache (its reasons on a test page were
// "disabled by flags" and the server's cache-control: no-store) and document-latency-insight
// (redirects, server response time, text compression). Lighthouse is told to skip both.
const SKIPPED = ['bf-cache', 'document-latency-insight'];

export async function create(env) {
  const lighthouse = (await importFrom(env.tools, 'lighthouse')).default;
  let browser = null, port = 0;
  const start = async () => {
    port = await freePort();
    browser = await env.playwright.chromium.launch({ executablePath: env.chrome, args: [`--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'] });
  };
  const stop = async () => { const b = browser; browser = null; if (b) await withTimeout(b.close(), 10000, 'closing the browser').catch(() => {}); };
  return {
    async run(job) {
      if (!browser || !browser.isConnected()) await start();
      const c = job.c; const mobile = /phone/.test(c.faultLine?.device || '');
      const res = await lighthouse(job.url, {
        port, hostname: '127.0.0.1', output: 'json', logLevel: 'silent',
        onlyCategories: ['accessibility', 'best-practices', 'performance'],
        skipAudits: SKIPPED,
        formFactor: mobile ? 'mobile' : 'desktop',
        screenEmulation: { mobile, width: c.viewport.width, height: c.viewport.height, deviceScaleFactor: 1, disabled: false },
      });
      const lhr = res.lhr;
      if (lhr.runtimeError) throw new Error(`Lighthouse runtime error ${lhr.runtimeError.code}: ${lhr.runtimeError.message}`);
      const ids = new Set(Object.values(lhr.categories).flatMap((cat) => cat.auditRefs.map((r) => r.id)));
      const findings = [];
      for (const id of [...ids].sort()) {
        const a = lhr.audits[id];
        if (!a || a.score === null || a.score === undefined) continue;
        let severity = a.score < 0.5 ? 'fail' : a.score < 0.9 ? 'average' : null;
        if (!severity && id === 'cumulative-layout-shift' && a.numericValue > 0) severity = 'pass';
        if (!severity) continue;
        const base = clip(`${a.title}${a.displayValue ? ' (' + a.displayValue + ')' : ''}`);
        const list = (x) => (Array.isArray(x) ? x : []);
        const all = list(a.details?.items).flatMap((i) => [i, ...list(i?.subItems?.items)]).filter((i) => i && typeof i === 'object');
        const items = all.filter((i) => i.node && i.node.selector);
        const said = all.map((i) => i.description || i.url || '').filter((x) => typeof x === 'string' && x).slice(0, 3).join(' / ');
        if (!items.length) findings.push({ rule: id, severity, message: clip(said ? `${base}: ${said}` : base), target: '' });
        const seen = new Set();
        for (const i of items) { if (seen.has(i.node.selector)) continue; seen.add(i.node.selector); findings.push({ rule: id, severity, message: clip(`${base}. ${i.node.explanation || i.description || ''}`), target: i.node.selector }); }
      }
      job.raw = Object.fromEntries([...new Set(findings.map((f) => f.rule))].map((id) => [id, lhr.audits[id]]));
      return { findings, themeApplied: false, browser: lhr.environment?.hostUserAgent || '', runWarnings: lhr.runWarnings || [], measures: { cumulativeLayoutShift: lhr.audits['cumulative-layout-shift']?.numericValue ?? null } };
    },
    reset: stop,
    close: stop,
  };
}
