// The web runner: opens every screen under every combination of the grid, records a capture, runs the checkers, returns findings.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { assertBrowserAllowed } from './browser-guard.ts';
import type { Browser } from 'playwright';
import type { Capture, Checker, CheckerContext, Conditions, Finding, FindingsFile, RawFinding } from './types.ts';
import { DEFAULT_GRID, DEFAULT_THRESHOLDS, FINDINGS_SCHEMA, HEIGHT_FOR_WIDTH, TOOL_NAME, TOOL_VERSION } from './constants.ts';
import type { Thresholds } from './constants.ts';
import { capturePage, openContext } from './capture.ts';
import { pickCheckers } from './checkers/index.ts';
import { condKey, hash, anchorFromSelector } from './compare.ts';
import { effectiveSeverity, capSeverity } from './severity.ts';
import { installRepeat } from './repeat.ts';
import { IN_SENTENCE } from './inline-target.ts';
import type { Repeat } from './repeat.ts';
import { LARGEST_TEXT_PX, DEFAULT_TEXT_PX, BROWSER_FLAG } from './constants.ts';

// What a run records for one finding of a checker. No browser: `loc` is what the page said about the finding's element (its anchor, and its
// box when the checker gave none); `seen` counts the findings with the same key so far, so that each gets its own id.
// Severity: the checker's own word, capped for a rule that is never an error ("warningOnly"), is kept as `checkerSeverity`; `severity` is
// what a plain run acts on.
export function toFinding(r: RawFinding, at: { client: Finding['client']; screen: string; state: string; conditions: Conditions }, ch: { id: string; version: string; licence: string }, loc: { anchor?: string; box?: number[] } | null | undefined, seen: Record<string, number>): Finding {
  const { rule, kind, element, severity, ...rest } = r;
  let el: Finding['element'] = null;
  if (element) {
    const box = element.box && element.box.every((v) => Number.isFinite(v)) ? element.box : loc?.box && loc.box[2] > 0 ? (loc.box as any) : undefined;   // a checker gave a broken box: keep the finding, drop the box
    el = { selector: element.selector, anchor: loc?.anchor || anchorFromSelector(element.selector), ...(box ? { box } : {}), ...(element.text ? { text: element.text } : {}) };
  }
  const base = [at.screen, at.state, condKey(at.conditions), ch.id, rule, el ? el.anchor : ''].join('|'); seen[base] = (seen[base] || 0) + 1;
  return { id: hash([base, String(seen[base])]), client: at.client, status: 'not-compared', screen: at.screen, state: at.state, conditions: at.conditions, element: el,
    rule: { id: rule, checker: ch.id, checkerVersion: ch.version, licence: ch.licence, kind }, severity: effectiveSeverity(ch.id, rule, capSeverity(ch.id, rule, severity)), checkerSeverity: capSeverity(ch.id, rule, severity), ...rest, screenshot: null };
}

export type Target = { id: string; url: string; state?: string; marks?: string[]; conditions?: Conditions[] };
export type Grid = { widths: number[]; text: ('default' | 'largest')[]; themes: ('light' | 'dark')[] };
export type RunOptions = {
  outDir: string;
  grid?: Partial<Grid>;
  checkers?: string[];
  thresholds?: Partial<Thresholds>;
  saveCaptures?: boolean;
  shots?: boolean;            // cropped screenshot for the first few error findings of each capture
  concurrency?: number;
  selected?: string[];        // the screens that should have been checked (for coverage); default: the targets given
  quiet?: boolean;
  largestTextPx?: number;     // what "largest" text means, in px of browser default font size (default 24; 32 is 200%)
  extraCheckers?: Checker[];  // plug-ins given as objects, added after the named ones
  loadingTimeoutMs?: number;   // how long to wait for a loading indicator to go away before calling the screen "never drew"
  setup?: (page: import('playwright').Page, target: Target) => Promise<void>;   // steps after the address loads and before the capture
  repeat?: Repeat;            // repeatable rendering: fixed clock, seeded randomness, outside requests refused (src/repeat.ts)
  storageState?: string;      // a Playwright storage state file to open every page with
};
export type Timing = { screen: string; conditions: Conditions; loadMs: number; captureMs: number; checkerMs: Record<string, number>; totalMs: number; got: Capture['got'] };

export function conditionsOf(grid: Partial<Grid> = {}): Conditions[] {
  const g = { widths: grid.widths || DEFAULT_GRID.widths, text: grid.text || [...DEFAULT_GRID.text], themes: grid.themes || [...DEFAULT_GRID.themes] };
  const out: Conditions[] = [];
  for (const width of g.widths) for (const text of g.text) for (const theme of g.themes)
    out.push({ width, height: HEIGHT_FOR_WIDTH[width] || Math.round(width * 0.7), text, theme });
  return out;
}
export { condKey };
// Runs in the page. For each finding's element: the element the selector means (the one nearest the checker's box when several match), its box, and its anchor.
// Anchor = a unique id, else a test id, else the element's accessible label or leading text, else its tag. No path, no classes, no position.
const LOCATE = `(items) => {
  const inSentence = ${IN_SENTENCE};
  const sx = window.scrollX, sy = window.scrollY;
  const clean = (s) => String(s || '').replace(/\\s+/g, ' ').trim().slice(0, 40);
  const anchorOf = (el) => {
    if (el === document.documentElement) return 'html';
    if (el === document.body) return 'body';
    if (el.id && !/[:]|\\d{3,}/.test(el.id)) { try { if (document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + el.id; } catch (e) {} }
    const tid = el.getAttribute('data-testid'); if (tid) return '[data-testid="' + tid + '"]';
    const role = el.getAttribute('role');
    const label = clean(el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title') || el.getAttribute('placeholder') || el.getAttribute('name') || el.innerText || el.textContent);
    if (label) return (role ? '[' + role + '] ' : '') + '"' + label + '"';
    return el.tagName.toLowerCase() + (role ? '[' + role + ']' : '');
  };
  return items.map((it) => {
    if (!it || !it.selector) return null;
    let els = []; try { els = [...document.querySelectorAll(it.selector)]; } catch (e) { return null; }
    if (!els.length) return null;
    let el = els[0];
    if (it.box && els.length > 1) { let best = 1e12; for (const c of els.slice(0, 200)) { const r = c.getBoundingClientRect(); const d = Math.abs(r.left + sx - it.box[0]) + Math.abs(r.top + sy - it.box[1]) + Math.abs(r.width - it.box[2]) + Math.abs(r.height - it.box[3]); if (d < best) { best = d; el = c; } } }
    const r = el.getBoundingClientRect();
    return { anchor: anchorOf(el), box: [r.left + sx, r.top + sy, r.width, r.height].map((v) => Math.round(v * 10) / 10), inSentence: inSentence(el) };
  });
}`;
const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '_');

// Did the page end on the screen that was asked for? The same address does; so does an address the app moved under a prefix
// (/payees to /settings/payees) or extended (/reports to /reports/<id>). Anything else (/summary to /budget, any page to /login) does not.
const pathOf = (u: string) => { try { const x = new URL(u); return (x.pathname.replace(/\/+$/, '') || '/') + (x.hash.startsWith('#/') ? x.hash.replace(/\/+$/, '') : ''); } catch { return u; } };
export function sameScreen(asked: string, landed: string): boolean {
  let a: URL, l: URL; try { a = new URL(asked); l = new URL(landed); } catch { return asked === landed; }
  if (a.origin !== l.origin) return false;
  const p = pathOf(asked), q = pathOf(landed);
  return p === q || (p !== '/' && (q.endsWith(p) || q.startsWith(p + '/')));
}

export async function run(targets: Target[], opts: RunOptions): Promise<{ file: FindingsFile; timings: Timing[] }> {
  const startedAt = new Date().toISOString();
  const checkers: Checker[] = [...pickCheckers(opts.checkers), ...(opts.extraCheckers || [])];
  const thresholds: Thresholds = { ...DEFAULT_THRESHOLDS, ...(opts.thresholds || {}) };
  const thresholdSource = Object.fromEntries(Object.keys(DEFAULT_THRESHOLDS).map((k) => [k, opts.thresholds && k in opts.thresholds ? 'config' : 'checker-default'])) as CheckerContext['thresholdSource'];
  fs.mkdirSync(opts.outDir, { recursive: true });
  const tmpDir = path.join(opts.outDir, 'tmp'); fs.mkdirSync(tmpDir, { recursive: true });
  const findings: Finding[] = []; const timings: Timing[] = []; const gaps: FindingsFile['coverage']['gaps'] = [];
  const unseeded: FindingsFile['run']['unseededWorkers'] = [];
  const okCells: Record<string, number> = {}; const wantCells: Record<string, number> = {};
  const jobs: { t: Target; c: Conditions }[] = [];
  for (const t of targets) { const cs = t.conditions || conditionsOf(opts.grid); wantCells[t.id] = (wantCells[t.id] || 0) + cs.length; for (const c of cs) jobs.push({ t, c }); }

  assertBrowserAllowed();
  const browser: Browser = await chromium.launch({ headless: true, args: [BROWSER_FLAG] });
  try {
    let next = 0;
    const worker = async () => {
      for (;;) {
        const job = jobs[next++]; if (!job) return;
        const { t, c } = job; const t0 = Date.now();
        const context = await openContext(browser, c, opts.storageState);
        const repeated = opts.repeat ? await installRepeat(context, opts.repeat, targets.map((x) => x.url)) : null;
        try {
          const { page, capture } = await capturePage(context, t, c, { markSelectors: t.marks, largestTextPx: opts.largestTextPx, loadingTimeoutMs: opts.loadingTimeoutMs, afterLoad: opts.setup ? async (page) => { await opts.setup!(page, t); await page.mouse.move(0, 0); } : undefined });
          if (opts.saveCaptures) { const dir = path.join(opts.outDir, 'captures', safe(t.id)); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `${safe(capture.screen.state)}-${condKey(c)}.json`), JSON.stringify(capture)); }
          const ctx: CheckerContext = { conditions: c, thresholds, thresholdSource, tmpDir };
          const checkerMs: Record<string, number> = {}; let threw = false;
          // A screen that still shows a loading indicator and almost no text never drew: what was measured is the spinner, not the screen.
          // The address the page ended on must be the one asked for. An app that quietly sends an unknown or forbidden address to its home screen or its sign-in page would otherwise have that other screen "checked" under this screen's name.
          if (!sameScreen(t.url, capture.screen.landedUrl)) { threw = true; gaps.push({ screen: t.id, reason: `the app showed a different address at ${condKey(c)}: asked for ${pathOf(t.url)}, landed on ${pathOf(capture.screen.landedUrl)}` }); }
          // A worker that started before the clock and the seed reached it may have drawn its own random values: the capture is not repeatable.
          if (repeated) await Promise.all(repeated.asking);
          if (repeated) for (const url of repeated.lateWorkers) unseeded.push({ screen: t.id, at: condKey(c), url });
          if (repeated && repeated.lateWorkers.length) { threw = true; gaps.push({ screen: t.id, reason: `not repeatable at ${condKey(c)}: ${repeated.lateWorkers.length} worker(s) started without the fixed clock and seed (first: ${repeated.lateWorkers[0].slice(0, 80)}; all are listed under run.unseededWorkers)` }); }
          if (capture.stability.loading.length) { threw = true; gaps.push({ screen: t.id, reason: `the screen never finished drawing at ${condKey(c)}: still loading after the wait (${capture.stability.loading.join('; ').slice(0, 160)})` }); }
          const raws: { ch: Checker; r: RawFinding }[] = [];
          for (const ch of checkers) {
            const s = Date.now(); let raw: RawFinding[] = [];
            try { if (ch.judge) raw = raw.concat(ch.judge(capture, ctx)); if (ch.inspect) raw = raw.concat(await ch.inspect(page, capture, ctx)); }
            catch (e: any) { threw = true; raw = []; gaps.push({ screen: t.id, reason: `checker ${ch.id} failed at ${condKey(c)}: ${String(e?.message || e).slice(0, 160)}` }); }
            checkerMs[ch.id] = Date.now() - s;
            for (const r of raw) raws.push({ ch, r });
          }
          // Ask the page, once, where each named element is and what it is: its box (when the checker gave none) and its anchor (what the finding id is built from).
          let located: ({ anchor: string; box: number[]; inSentence?: boolean } | null)[] = [];
          try { located = await page.evaluate(`(${LOCATE})(${JSON.stringify(raws.map(({ r }) => (r.element ? { selector: r.element.selector, box: r.element.box || null } : null)))})`) as any; }
          catch (e: any) { threw = true; gaps.push({ screen: t.id, reason: `could not locate the findings' elements at ${condKey(c)}, so their ids are not stable: ${String(e?.message || e).split('\n')[0].slice(0, 120)}` }); }
          // What the browser gave must be what was asked for; if not, the capture is of some other condition and does not count.
          const wantPx = c.text === 'largest' ? opts.largestTextPx || LARGEST_TEXT_PX : DEFAULT_TEXT_PX; const g = capture.got; const off: string[] = [];
          if (g.innerWidth !== c.width) off.push(`width ${g.innerWidth} instead of ${c.width}`);
          if (g.defaultFontSizePx !== wantPx) off.push(`default text size ${g.defaultFontSizePx} px instead of ${wantPx}`);
          if (g.colorScheme !== c.theme) off.push(`${g.colorScheme} theme instead of ${c.theme}`);
          if (off.length) { threw = true; gaps.push({ screen: t.id, reason: `the browser did not give the conditions asked for at ${condKey(c)}: ${off.join('; ')}` }); }
          const mine: Finding[] = []; const seen: Record<string, number> = {};
          raws.forEach(({ ch, r }, i) => {
            // A touch-target finding on a link inside a sentence is not kept: WCAG 2.2 SC 2.5.8 excepts it (src/inline-target.ts).
            if (r.kind === 'target' && located[i]?.inSentence) return;
            mine.push(toFinding(r, { client: capture.client, screen: t.id, state: capture.screen.state, conditions: c }, ch, located[i], seen));
          });
          if (opts.shots) {
            let n = 0;
            for (const f of mine) {
              if (n >= 3 || f.severity !== 'error' || !f.element?.box) continue;
              const [x, y, w, h] = f.element.box; if (w < 1 || h < 1) continue;
              const pad = 24; const dir = path.join(opts.outDir, 'shots'); fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, `${f.id}.png`);
              try { await page.screenshot({ path: file, fullPage: true, clip: { x: Math.max(0, x - pad), y: Math.max(0, y - pad), width: Math.min(w + 2 * pad, 1600), height: Math.min(h + 2 * pad, 1200) } }); f.screenshot = path.relative(opts.outDir, file); n++; } catch {}
            }
          }
          findings.push(...mine);
          if (!threw) okCells[t.id] = (okCells[t.id] || 0) + 1;   // a capture where a checker failed is not a checked capture
          timings.push({ screen: t.id, conditions: c, loadMs: capture.timing.loadMs, captureMs: capture.timing.captureMs, checkerMs, totalMs: Date.now() - t0, got: capture.got });
        } catch (e: any) {
          gaps.push({ screen: t.id, reason: `could not capture at ${condKey(c)}: ${String(e?.message || e).split('\n')[0].slice(0, 200)}` });
        } finally { await context.close().catch(() => {}); }
        if (!opts.quiet && next % 50 === 0) process.stderr.write(`  ${next} of ${jobs.length} captures\n`);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(opts.concurrency || 4, jobs.length)) }, worker));
  } finally { await browser.close().catch(() => {}); }

  const selected = opts.selected || [...new Set(targets.map((t) => t.id))];
  const checked = selected.filter((id) => wantCells[id] && okCells[id] === wantCells[id]);
  for (const id of selected) if (!wantCells[id]) gaps.push({ screen: id, reason: 'selected, but no URL to open it' });
  if (!selected.length) gaps.push({ screen: '(none)', reason: 'no screen was selected, so nothing was checked' });
  const errors = findings.filter((f) => f.severity === 'error').length;
  const file: FindingsFile = {
    schema: FINDINGS_SCHEMA, tool: { name: TOOL_NAME, version: TOOL_VERSION },
    run: { startedAt, finishedAt: new Date().toISOString(), checkers: checkers.map((c) => ({ id: c.id, version: c.version, licence: c.licence })), thresholds, repeat: opts.repeat || {}, unseededWorkers: unseeded, largestTextPx: opts.largestTextPx || LARGEST_TEXT_PX, comparedWith: null },
    coverage: { selected, checked, gaps, ratio: selected.length ? Math.round((checked.length / selected.length) * 1000) / 1000 : 0 },
    verdict: { pass: errors === 0 && gaps.length === 0, findings: findings.length, errors, warnings: findings.filter((f) => f.severity === 'warning').length, newErrors: null, worsened: null, gaps: gaps.length,
      byClient: Object.fromEntries([...new Set(findings.map((f) => f.client))].map((c) => [c, { pass: !findings.some((f) => f.client === c && f.severity === 'error'), errors: findings.filter((f) => f.client === c && f.severity === 'error').length, newErrors: null, worsened: null }])) },
    findings,
  };
  return { file, timings };
}
