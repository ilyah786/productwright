// renderlint (@yitec/renderlint, MIT), wrapped. Runs on the live page, at the page's own width only:
// its width sweep and long-text stress are turned off because the runner's grid already covers widths and text sizes.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { pkgInfo } from '../pkg.ts';
import type { Checker, RawFinding, RuleKind, Box } from '../types.ts';

const PKG = pkgInfo('@yitec/renderlint');
const VERSION = PKG.version;
const FIT = 'text-overflow text-overlap viewport-overflow element-overlap content-overflow button-text-wrap text-crowding text-clipped crushed-text obscured-content accidental-scrollbar popup-obscured unreachable-content sticky-overlap word-break'.split(' ');
const kindOf = (rule: string): RuleKind => (FIT.includes(rule) ? 'fit' : rule === 'contrast' ? 'contrast' : rule === 'tap-target' ? 'target' : rule === 'layout-shift' ? 'shift'
  : ['console-error', 'blank-page', 'empty-page', 'invisible-content'].includes(rule) ? 'blank' : 'other');
let n = 0;

export const renderlint: Checker = {
  id: 'renderlint', version: VERSION, licence: 'MIT',
  async inspect(page, capture, ctx) {
    const { renderlint: run } = await import('@yitec/renderlint/playwright');
    // The package does not export its severity function, so it is loaded by file path. If that fails the checker fails (a coverage gap): it must not quietly turn every error into a warning.
    const { effectiveSeverity } = await import(pathToFileURL(path.join(PKG.dir, 'src/runner.js')).href); const { liveConfig } = await import(pathToFileURL(path.join(PKG.dir, 'src/live.js')).href);
    const cfg = liveConfig({ minTapTarget: ctx.thresholds.touchTargetPx }); const sevOf = (i: any): string => effectiveSeverity(i, cfg);
    if (typeof effectiveSeverity !== 'function') throw new Error('renderlint: severity function not found in this version of the package');
    const c = ctx.conditions;
    const issues: any[] = await run(page, undefined, { role: `sr-${process.pid}-${++n}`, viewports: [`${c.width}x${c.height}`], colorSchemes: [c.theme], screenshots: false,
      sweep: false, stress: false, outputDir: path.join(ctx.tmpDir, 'renderlint'), minTapTarget: ctx.thresholds.touchTargetPx });
    return issues.filter((i) => sevOf(i) !== 'off').filter((i) => !i.viewport || i.viewport === c.width || String(i.viewport).startsWith(c.width + 'x')).map((i): RawFinding => {
      const r = i.rect; const box = r && Number.isFinite(r.x ?? r.left) ? [r.x ?? r.left, r.y ?? r.top, r.width ?? r.w ?? (r.right - r.left), r.height ?? r.h ?? (r.bottom - r.top)].map((v: number) => Math.round(v * 10) / 10) as Box : undefined;
      return { rule: i.rule, kind: kindOf(i.rule), severity: sevOf(i) === 'error' ? 'error' : sevOf(i) === 'info' ? 'info' : 'warning', message: String(i.message || i.rule).slice(0, 300),
        element: i.selector ? { selector: i.selector, ...(box ? { box } : {}) } : null };
    });
  },
};
