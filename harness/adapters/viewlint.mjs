// ViewLint: its Node API. The view handed to it opens a fresh page (through the harness) each time
// ViewLint asks for one. options.config is "recommended" or "all", the two rule sets its rules
// package ships.
import { importFrom, clip } from '../lib/common.mjs';

export async function create(env, options) {
  const { ViewLint } = await importFrom(env.tools, 'viewlint');
  const plugin = (await importFrom(env.tools, '@viewlint/rules')).default;
  const config = plugin.configs[options.config];
  if (!config) throw new Error(`no such rule set: ${options.config}`);
  return {
    async run(job) {
      const view = { setup: async () => { const { page, context } = await job.open(); return { page, reset: async () => {}, close: async () => { await context.close(); } }; } };
      const linter = new ViewLint({ baseConfig: [{ plugins: { rules: plugin }, rules: config.rules }] });
      const results = await linter.lintTargets([{ view }]);
      job.raw = results.map(({ target, ...r }) => r);
      const findings = results.flatMap((r) => r.messages.map((m) => ({ rule: m.ruleId, severity: m.severity, message: clip(m.message), target: m.location?.element?.selector || '' })));
      return { findings };
    },
  };
}
