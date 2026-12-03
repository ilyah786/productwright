// Playwright Layout Inspector (@spelech/playwright-layout-inspector, MIT), wrapped. Runs on the live page.
import { pkgInfo } from '../pkg.ts';
import type { Checker, RawFinding, RuleKind, Box } from '../types.ts';

const VERSION = pkgInfo('@spelech/playwright-layout-inspector').version;
const FIT = ['overflow', 'containerOverflow', 'flexBlowout', 'collision', 'occlusion', 'stickyOcclusion', 'viewportFit', 'scrollTrap', 'textFlow'];
const kindOf = (group: string): RuleKind => (FIT.includes(group) ? 'fit' : group === 'contrast' ? 'contrast' : group === 'touchTarget' ? 'target' : group === 'accessibleName' ? 'name' : 'other');
const boxOf = (b: any): Box | undefined => (b && Number.isFinite(b.x) && Number.isFinite(b.width) ? [b.x, b.y, b.width, b.height].map((v: number) => Math.round(v * 10) / 10) as Box : undefined);
const sevOf = (s: string) => (s === 'critical' || s === 'serious' ? 'error' : s === 'info' ? 'info' : 'warning') as RawFinding['severity'];

export const layoutInspector: Checker = {
  id: 'playwright-layout-inspector', version: VERSION, licence: 'MIT',
  async inspect(page, _capture, ctx) {
    const { LayoutInspector } = await import('@spelech/playwright-layout-inspector');
    const scroll = await page.evaluate('[scrollX, scrollY]') as [number, number];
    const r: any = await new LayoutInspector(page).audit({ includeScreenshot: false, minTouchTargetSize: ctx.thresholds.touchTargetPx } as any);
    const out: RawFinding[] = [];
    if (!r || typeof r !== 'object' || !Object.values(r).some((v) => Array.isArray(v))) throw new Error('Playwright Layout Inspector returned a result this adapter does not understand');
    for (const [key, list] of Object.entries(r || {})) {
      if (!Array.isArray(list) || !list.length || typeof list[0] !== 'object') continue;
      const group = key.replace(/Issues$/, '');
      for (const it of list as any[]) {
        const b = boxOf(it.boundingBox || it.boundingBoxA || it.overlapRect);
        const f: RawFinding = { rule: group + (it.anomalyType ? ':' + it.anomalyType : ''), kind: kindOf(group), severity: sevOf(it.severity || 'warning'),
          message: String(it.culpritDescription || it.details || it.suggestion || it.suggestedFix || group).slice(0, 300),
          element: { selector: it.selector || it.selectorA || it.occludedSelector || '', ...(b ? { box: [b[0] + scroll[0], b[1] + scroll[1], b[2], b[3]] as Box } : {}) } };
        if (group === 'contrast' && it.contrastRatio) { f.measured = { value: it.contrastRatio, unit: 'contrast ratio' }; f.threshold = { value: it.requiredRatio, unit: 'contrast ratio', source: 'checker-default' }; f.message = `Contrast ${it.contrastRatio}:1, needs ${it.requiredRatio}:1`; }
        if (group === 'touchTarget' && it.width) { f.measured = { value: `${Math.round(it.width)}x${Math.round(it.height)}`, unit: 'px' }; f.threshold = { value: ctx.thresholds.touchTargetPx, unit: 'px', source: ctx.thresholdSource.touchTargetPx }; f.message = `Touch target ${Math.round(it.width)}x${Math.round(it.height)} px, needs ${ctx.thresholds.touchTargetPx}`; }
        out.push(f);
      }
    }
    const vf = r?.viewportFit;
    if (vf && vf.contentBleeds) out.push({ rule: 'viewportFit', kind: 'fit', severity: 'error', element: null, message: `Page content is wider than the viewport: ${vf.pageScrollWidth} px in ${vf.windowWidth} px`,
      measured: { value: vf.pageScrollWidth, unit: 'px' }, threshold: { value: vf.windowWidth, unit: 'px', source: 'checker-default' } });
    return out;
  },
};
