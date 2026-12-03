// The tool's own rules. They read the capture only, never the live page.
// Each exists for a kind of failure that the permissively licensed checkers tried did not report
// (see docs/design-formats.md, "Own rules").
import type { Checker, RawFinding } from '../types.ts';
import { TOOL_VERSION } from '../constants.ts';

export const recordRules: Checker = {
  id: 'record-rules', version: TOOL_VERSION, licence: 'same as this tool',
  judge(capture, ctx) {
    const out: RawFinding[] = [];
    const t = ctx.thresholds;
    // 1. A text line partly cut by a box that hides its overflow (for example the bottom of the letters in a fixed-height title).
    for (const e of capture.elements) {
      if (!e.lines || !e.clip) continue;
      if (e.style.textOverflow === 'ellipsis' && e.style.whiteSpace === 'nowrap') continue;
      const [cx, cy, cw, ch] = e.clip; let worst = 0, side = '';
      for (const [, ly, , lh] of e.lines) {
        const need = Math.max(t.clippedLinePx, 0.1 * lh);
        const bottomCut = ly + lh - (cy + ch), topCut = cy - ly;
        if (ly < cy + ch - 2 && bottomCut > need && bottomCut > worst) { worst = bottomCut; side = 'bottom'; }
        if (ly + lh > cy + 2 && topCut > need && topCut > worst) { worst = topCut; side = 'top'; }
      }
      if (worst > 0 && cw > 0) out.push({ rule: 'clipped-line', kind: 'fit', severity: 'error', element: { selector: e.sel, box: e.box, ...(e.text ? { text: e.text } : {}) },
        message: `A line of text is cut at the ${side} by ${Math.round(worst * 10) / 10} px: its box hides overflow and is too short for the line.`,
        measured: { value: Math.round(worst * 10) / 10, unit: 'px' }, threshold: { value: t.clippedLinePx, unit: 'px', source: ctx.thresholdSource.clippedLinePx } });
    }
    // 2. Layout shift while the page loads. Under the limit it is still reported, as information.
    const cls = capture.layoutShift.cls;
    if (cls > 0.001) {
      const top = [...capture.layoutShift.entries].sort((a, b) => b.value - a.value)[0];
      out.push({ rule: 'layout-shift', kind: 'shift', severity: cls > t.layoutShift ? 'error' : 'info', element: top?.sources?.[0] ? { selector: top.sources[0] } : null,
        message: cls > t.layoutShift ? `Content moves while the page loads: layout shift ${cls}, limit ${t.layoutShift}.` : `Content moves a little while the page loads: layout shift ${cls}, under the limit of ${t.layoutShift}.`,
        measured: { value: cls, unit: 'cumulative layout shift' }, threshold: { value: t.layoutShift, unit: 'cumulative layout shift', source: ctx.thresholdSource.layoutShift } });
    }
    // 3. The page never settles: it is still rebuilding itself when the wait ends.
    if (capture.stability.mutationsInLastSecond > t.settleMutations) out.push({ rule: 'not-settled', kind: 'blank', severity: 'error', element: null,
      message: `The page was still changing when the wait ended: ${capture.stability.mutationsInLastSecond} DOM changes in the last second.`,
      measured: { value: capture.stability.mutationsInLastSecond, unit: 'DOM changes per second' }, threshold: { value: t.settleMutations, unit: 'DOM changes per second', source: ctx.thresholdSource.settleMutations } });
    // 4. Script errors. An uncaught error is an error; a console error line is a warning. Failed network loads are left out: they are recorded in the capture.
    for (const m of capture.pageErrors.slice(0, 3)) out.push({ rule: 'page-error', kind: 'blank', severity: 'error', element: null, message: `Uncaught error: ${m.slice(0, 240)}` });
    for (const m of capture.console.filter((c) => c.type === 'error' && !/Failed to load resource|net::ERR_/.test(c.text)).slice(0, 3)) out.push({ rule: 'console-error', kind: 'blank', severity: 'warning', element: null, message: `Console error: ${m.text.slice(0, 240)}` });
    return out;
  },
};
