// axe-core (MPL-2.0), wrapped. Runs on the live page.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pkgInfo } from '../pkg.ts';
import type { Checker, RawFinding, RuleKind } from '../types.ts';

const require = createRequire(import.meta.url);
const SOURCE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const VERSION = pkgInfo('axe-core').version;
const NAME_RULES = /^(button-name|link-name|image-alt|input-button-name|input-image-alt|label|select-name|aria-.*|area-alt|frame-title|svg-img-alt|role-img-alt|summary-name|nested-interactive)$/;
const kindOf = (id: string): RuleKind => (id.startsWith('color-contrast') ? 'contrast' : id === 'target-size' ? 'target' : NAME_RULES.test(id) ? 'name' : 'other');

export const axe: Checker = {
  id: 'axe-core', version: VERSION, licence: 'MPL-2.0',
  async inspect(page) {
    await page.evaluate(SOURCE + '\n;window.__axe = window.axe;');
    const out: any[] = await page.evaluate(`(async () => {
      const r = await window.__axe.run(document, { resultTypes: ['violations'] });
      const rows = [];
      for (const v of r.violations) for (const n of v.nodes) {
        const sel = Array.isArray(n.target) ? n.target.flat().join(' ') : String(n.target);
        let box; try { const el = document.querySelector(n.target[n.target.length - 1]); if (el) { const q = el.getBoundingClientRect(); box = [q.left + scrollX, q.top + scrollY, q.width, q.height].map((x) => Math.round(x * 10) / 10); } } catch (e) {}
        const d = (n.any || []).concat(n.all || []).find((c) => c.data && (c.data.contrastRatio || c.data.minSize));
        rows.push({ id: v.id, impact: n.impact || v.impact, sel, box, msg: (n.failureSummary || v.help || '').replace(/\\s+/g, ' ').slice(0, 300), data: d ? d.data : null });
      }
      return rows;
    })()`);
    return out.map((x): RawFinding => {
      const f: RawFinding = { rule: x.id, kind: kindOf(x.id), severity: x.impact === 'critical' || x.impact === 'serious' ? 'error' : x.impact === 'moderate' ? 'warning' : 'info',
        message: x.msg, element: { selector: x.sel, ...(x.box ? { box: x.box } : {}) } };
      if (x.data?.contrastRatio) { f.measured = { value: x.data.contrastRatio, unit: 'contrast ratio' }; f.threshold = { value: String(x.data.expectedContrastRatio || '4.5:1'), unit: 'contrast ratio', source: 'checker-default' }; }
      if (x.data?.minSize) { f.measured = { value: `${x.data.width}x${x.data.height}`, unit: 'px' }; f.threshold = { value: x.data.minSize, unit: 'px', source: 'checker-default' }; }
      return f;
    });
  },
};
