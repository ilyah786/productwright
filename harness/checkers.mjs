// The checker list: one entry per configuration that is run. `errorLevel` names the severity words
// (as that checker words them) that tables.mjs counts as error-level on a fixed page.
// kind "page": the harness opens the page (viewport and theme set) and hands it to the checker.
// kind "url": the checker opens the address itself.
export const CHECKERS = [
  { id: 'axe-core', adapter: 'axe', packages: ['axe-core'], kind: 'page', options: {}, errorLevel: ['critical', 'serious', 'moderate', 'minor'] },
  { id: 'axe-core+target-size', adapter: 'axe', packages: ['axe-core'], kind: 'page', options: { targetSize: true }, errorLevel: ['critical', 'serious', 'moderate', 'minor'] },
  { id: 'lighthouse', adapter: 'lighthouse', packages: ['lighthouse'], kind: 'url', options: {}, errorLevel: ['fail'], timeoutMs: 360000 },
  { id: 'viewlint', adapter: 'viewlint', packages: ['viewlint', '@viewlint/rules'], kind: 'page', options: { config: 'recommended' }, errorLevel: ['error'] },
  { id: 'viewlint+all', adapter: 'viewlint', packages: ['viewlint', '@viewlint/rules'], kind: 'page', options: { config: 'all' }, errorLevel: ['error'] },
  { id: 'rlint', adapter: 'rlint', packages: ['rlint'], kind: 'page', options: {}, errorLevel: ['error'] },
  { id: 'renderlint', adapter: 'renderlint', packages: ['@yitec/renderlint'], kind: 'page', options: {}, errorLevel: ['error'] },
  { id: 'renderlint+44', adapter: 'renderlint', packages: ['@yitec/renderlint'], kind: 'page', options: { minTapTarget: 44 }, errorLevel: ['error'] },
  { id: 'renderlint-cli', adapter: 'renderlint-cli', packages: ['@yitec/renderlint'], kind: 'url', options: {}, errorLevel: ['error'], timeoutMs: 240000 },
  { id: 'html_codesniffer', adapter: 'htmlcs', packages: ['html_codesniffer'], kind: 'page', options: {}, errorLevel: ['error'] },
  { id: 'ibm-equal-access', adapter: 'ibm', packages: ['accessibility-checker-engine'], kind: 'page', options: {}, errorLevel: ['violation'] },
  { id: 'alfa', adapter: 'alfa', packages: ['@siteimprove/alfa-rules', '@siteimprove/alfa-act', '@siteimprove/alfa-playwright'], kind: 'page', options: {}, errorLevel: ['failed'] },
  { id: 'qualweb', adapter: 'qualweb', packages: ['@qualweb/core', '@qualweb/act-rules', '@qualweb/wcag-techniques', '@qualweb/best-practices'], kind: 'url', options: {}, errorLevel: ['failed'], timeoutMs: 240000 },
  { id: 'viewport-sentinel', adapter: 'viewport-sentinel', packages: ['viewport-sentinel'], kind: 'page', options: {}, errorLevel: ['blocker', 'high'] },
  { id: 'playwright-layout-inspector', adapter: 'pli', packages: ['@spelech/playwright-layout-inspector'], kind: 'page', options: {}, errorLevel: ['critical', 'serious'] },
  { id: 'playwright-layout-inspector+44', adapter: 'pli', packages: ['@spelech/playwright-layout-inspector'], kind: 'page', options: { minTouchTargetSize: 44 }, errorLevel: ['critical', 'serious'] },
  { id: 'layout-inspector', adapter: 'layout-inspector', packages: [], python: 'layout-inspector', kind: 'url', options: {}, errorLevel: ['error'], timeoutMs: 240000 },
  { id: 'viewprobe', adapter: 'viewprobe', packages: ['viewprobe'], kind: 'url', options: {}, errorLevel: ['error'] },
  { id: 'responsive-audit', adapter: 'responsive-audit', packages: [], python: 'responsive-audit', kind: 'url', options: {}, errorLevel: ['fail'], timeoutMs: 240000 },
];

// The tool's own two runs (score-tool.sh writes their result files). They are not run by run-checkers.mjs.
export const TOOL_CONFIGS = [
  { id: 'tool', kind: 'tool', errorLevel: ['error'] },
  { id: 'tool+grid', kind: 'tool', errorLevel: ['error'] },
];

export function checkerById(id) {
  const c = CHECKERS.find((x) => x.id === id);
  if (!c) throw new Error(`unknown checker: ${id}`);
  return c;
}
