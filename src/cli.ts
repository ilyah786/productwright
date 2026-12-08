// Command line. Commands: run, diff, compare, check, lock, verify, map, select, validate.
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_NAME, TOOL_VERSION } from './constants.ts';
import { run } from './runner.ts';
import type { Target, RunOptions } from './runner.ts';
import { validateFile, validate } from './validate.ts';
import { serveDir } from './serve.ts';
import { compareFiles } from './compare.ts';
import { pairRuns, loadCaptures } from './rundiff.ts';
import { diffFile } from './diff.ts';
import type { DiffFile } from './diff.ts';
import { check } from './check.ts';
import { verify } from './verify.ts';
import type { ExpectFile, Workspace, VerifyFile, NewError } from './verify.ts';
import { applyStability, printUnstable, usesRepeats, STABILITY_HELP } from './unstable.ts';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import type { Finding, FindingsFile } from './types.ts';

const HELP = `${TOOL_NAME} ${TOOL_VERSION}

  ${TOOL_NAME} run --url <url> [--id <screen id>]            check one page
  ${TOOL_NAME} run --screens <screens.json> --base-url <origin>   check every screen in a screen map (--only a,b for some)
  ${TOOL_NAME} run --testset <folder> [--side bug|fixed|both] [--cases A,B] [--case-conditions]   check a folder of bug/fixed page pairs
  ${TOOL_NAME} diff --screens <screens.json> --base-url <origin> (--base <git ref> [--head <ref>] | --files a,b)
                                                             check only the screens a change touches
  ${TOOL_NAME} compare --base <findings.json> --head <findings.json> --out <folder>
                                                             compare two runs element by element on what was measured (their saved captures):
                                                             changed, moved, worsened, appeared, gone. Fails on a worsened element or a new error finding.
                                                             --findings-only: no captures, compare the checker findings by anchor
                                                             ${STABILITY_HELP}
  ${TOOL_NAME} lock --expect <expect.json> --before <findings.json> [--workspace <file>]
                                                             lock an expect file before the run after the change is made (writes <expect>.lock.json)
  ${TOOL_NAME} check --expect <expect.json> --before <run folder> [--workspace <file>] [--out <folder>]
                                                             list what each line of an expect file names on the run before the change
  ${TOOL_NAME} verify --expect <expect.json> --base <findings.json> --head <findings.json> --out <folder> [--workspace <file>] [--strict]
                                                             sort every difference against the stated intent: as asked, consequence, side effect, not applied.
                                                             Fails on a change that was not applied, on an expectation that names nothing before the change,
                                                             on a side effect that made something worse, on a new error finding and on a client that was
                                                             not checked. --strict: any side effect fails, and any line (or all together) that is too broad.
                                                             --blind: fail unless the expect file was locked before the head run started and is unchanged.
                                                             --base-repeat, --head-repeat, --screens: as for compare
  ${TOOL_NAME} map --root <app folder> [--out screens.json]  build a screen map for a routed web app
  ${TOOL_NAME} select --screens <screens.json> (--base <ref> [--head <ref>] | --files a,b)   list the screens a change touches
  ${TOOL_NAME} validate <file.json> ...                      check capture or findings files against their schema

  Options for run and diff:
    --out <folder>          where results go (default ./out)
    --widths 320,390,768,1440   --text default,largest   --themes light,dark
    --checkers a,b          record-rules, axe-core, playwright-layout-inspector, renderlint (default: all)
    --touch-target <px>     touch target size (default 24; a stricter house value is 44)
    --layout-shift <n>      layout shift limit (default 0.1)
    --no-captures           do not write the captures (compare needs them)
    --shots                 crop a screenshot for the first error findings of each capture
    --concurrency <n>       pages open at once (default 4)
    --largest-text <px>     what "largest" text means: browser default font size in px (default 24; 32 is 200%)
    --against-url <origin>  compare mode: also check the same screens on a second running copy of the app (the base build)
                            and report only what is new on --base-url / --url. Only new errors fail the run.
    --against <findings.json>   compare mode with a base run that was saved earlier
    --repeatable            draw the same screen every run: fixed clock, seeded randomness, outside requests refused.
                            The three parts by themselves: --freeze-time <date>, --seed <n>, --block-outside
    --setup <module>        a module whose default export is async (page, target) => {...}: steps to take on each page
                            after it loads and before it is captured (sign in, open a file)
    --show-warnings         print warnings too (default: errors only; warnings are always kept in findings.json)
    --allow-empty           diff only: exit 0 when the change touches no screen (default: exit 1, nothing was checked)

  Exit code: 0 when there is no coverage gap and no error. In compare mode an error is an element that got worse by a measured value,
  or a new finding a checker calls an error. In a plain run only a rule that is clean on the fixed pages of the test set and has
  a catch there raises an error. 1 otherwise, and when diff selects no screen. 2 on a usage error.`;

function parse(argv: string[]) {
  const flags: Record<string, string | true> = {}; const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) flags[k] = true; else { flags[k] = v; i++; } }
    else rest.push(a);
  }
  return { flags, rest };
}
const list = (v: string | true | undefined) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined);

// --repeatable switches on all three measures with fixed defaults; each flag can also be given by itself.
function repeatOf(flags: Record<string, string | true>): RunOptions['repeat'] {
  const all = !!flags.repeatable; const r: NonNullable<RunOptions['repeat']> = {};
  const t = typeof flags['freeze-time'] === 'string' ? Date.parse(flags['freeze-time']) : all ? Date.parse('2026-01-15T12:00:00Z') : undefined;
  if (t !== undefined) { if (Number.isNaN(t)) throw new Error('--freeze-time needs a date such as 2026-01-15T12:00:00Z'); r.time = t; }
  if (typeof flags.seed === 'string') { r.seed = Number(flags.seed); if (!Number.isInteger(r.seed)) throw new Error('--seed needs a whole number'); } else if (all) r.seed = 1;
  if (flags['block-outside'] || all) r.offline = true;
  return Object.keys(r).length ? r : undefined;
}

function runOptions(flags: Record<string, string | true>): RunOptions {
  const thresholds: any = {};
  if (typeof flags['touch-target'] === 'string') thresholds.touchTargetPx = Number(flags['touch-target']);
  if (typeof flags['layout-shift'] === 'string') thresholds.layoutShift = Number(flags['layout-shift']);
  return {
    outDir: path.resolve(typeof flags.out === 'string' ? flags.out : 'out'),
    grid: { widths: list(flags.widths)?.map(Number), text: list(flags.text) as any, themes: list(flags.themes) as any },
    checkers: list(flags.checkers), thresholds, saveCaptures: !flags['no-captures'], shots: !!flags.shots,
    concurrency: typeof flags.concurrency === 'string' ? Number(flags.concurrency) : undefined,
    quiet: !!flags.quiet,
    largestTextPx: typeof flags['largest-text'] === 'string' ? Number(flags['largest-text']) : undefined,
    repeat: repeatOf(flags),
  };
}

// Compare mode. The base findings come from a saved file, or from running the same targets against a second origin.
async function baseRun(flags: Record<string, string | true>, targets: Target[], opts: RunOptions, origin: string | null): Promise<FindingsFile | null> {
  if (typeof flags.against === 'string') return JSON.parse(fs.readFileSync(flags.against, 'utf8'));
  if (typeof flags['against-url'] !== 'string') return null;
  if (!origin) throw new Error('--against-url needs targets under one origin');
  const to = (flags['against-url'] as string).replace(/\/$/, '');
  const baseTargets = targets.map((t) => ({ ...t, url: to + t.url.slice(origin.length) }));
  const outDir = path.join(opts.outDir, 'base'); const r = await run(baseTargets, { ...opts, outDir, shots: false });
  fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, 'findings.json'), JSON.stringify(r.file, null, 1));
  return r.file;
}
async function runWithBase(flags: Record<string, string | true>, targets: Target[], opts: RunOptions, origin: string | null) {
  if (typeof flags.setup === 'string') opts.setup = (await import(pathToFileURL(path.resolve(flags.setup)).href)).default;
  const base = await baseRun(flags, targets, opts, origin);
  const result = await run(targets, opts);
  let diff: DiffFile | null = null;
  if (base) diff = compareRuns(result.file, base, opts.outDir, typeof flags.against === 'string' ? path.dirname(path.resolve(flags.against)) : path.join(opts.outDir, 'base'), !!flags['findings-only'], flags, opts.outDir);
  return { ...result, diff };
}

// Compares a head run with a base run: element by element on the saved captures, then the findings placed on those elements.
// Without captures the comparison rests on checker findings alone; that is a coverage gap unless --findings-only asked for it.
function compareRuns(head: FindingsFile, base: FindingsFile, headDir: string, baseDir: string, findingsOnly: boolean, flags: Record<string, string | true> = {}, outDir?: string): DiffFile | null {
  const pr = findingsOnly ? null : pairRuns(baseDir, headDir, head.run.thresholds);
  if (findingsOnly && (flags['base-repeat'] || flags['head-repeat'])) throw new Error('--findings-only compares no captures, so a second run of a commit cannot be used with it');
  const un = pr ? applyStability(flags, pr.pairings, base, head, outDir || null) : null;
  if (!pr && !findingsOnly) head.coverage.gaps.push({ screen: '(comparison)', reason: 'one of the two runs has no saved captures, so nothing was compared on measured values (pass --findings-only to compare checker findings by anchor)' });
  if (pr) for (const n of pr.notCompared) head.coverage.gaps.push({ screen: n.screen, reason: `not compared on measured values: ${n.reason}` });
  compareFiles(head, base, pr?.pairings);
  if (un) printUnstable(un.file, usesRepeats(flags), !!flags.strict);
  return pr ? diffFile([...pr.pairings.values()], { startedAt: base.run.startedAt }, { startedAt: head.run.startedAt }, pr.notCompared) : null;
}

let SHOW_WARNINGS = false;
// What a lock covers: the summary, the expectations and every accept line that was there when the file was locked.
// An accept line marked afterReview is added after the first comparison and is left out, so adding one keeps the lock.
// With a workspace file, the lock covers it too: its matchers decide what a line names.
// The lock file is plain JSON with no signature: it records the order of two moments for an honest user, and does not stop one who rewrites it.
const lockedPart = (x: ExpectFile, w: Workspace | null) => crypto.createHash('sha256').update(JSON.stringify({ summary: x.summary, changes: x.changes, accept: (x.accept || []).filter((a) => !a.afterReview), workspace: w })).digest('hex');
type Lock = { schema: 'lock/0.1'; sha256: string; lockedAt: string; before: { startedAt: string }; workspace: boolean };
function finish(result: Awaited<ReturnType<typeof run>> & { diff?: DiffFile | null }, outDir: string): number {
  const problems = validate(result.file);
  if (problems.length) { console.error('internal error: findings file does not match its schema:\n  ' + problems.slice(0, 5).join('\n  ')); return 2; }
  fs.writeFileSync(path.join(outDir, 'findings.json'), JSON.stringify(result.file, null, 1));
  fs.writeFileSync(path.join(outDir, 'timings.json'), JSON.stringify(result.timings));
  if (result.diff) { const bad = validate(result.diff); if (bad.length) { console.error('internal error: diff file does not match its schema:\n  ' + bad.slice(0, 5).join('\n  ')); return 2; } fs.writeFileSync(path.join(outDir, 'diff.json'), JSON.stringify(result.diff)); }
  const f = result.file; const cmp = f.run.comparedWith !== null; const key = (x: Finding) => `${x.rule.checker}/${x.rule.id}`;
  // Errors only by default: in a plain run the findings that fail it, in compare mode the new findings a checker calls an error. Warnings stay in the file.
  const failing = f.findings.filter((x) => (cmp ? x.status === 'new' && x.checkerSeverity === 'error' : x.severity === 'error'));
  const quietOnes = f.findings.filter((x) => !failing.includes(x) && (x.severity === 'warning' || x.checkerSeverity === 'error') && (!cmp || x.status === 'new'));
  console.log(`${f.verdict.pass ? 'PASS' : 'FAIL'}  screens checked ${f.coverage.checked.length} of ${f.coverage.selected.length}  ${cmp ? `${f.verdict.worsened === null ? '' : `worsened elements ${f.verdict.worsened}  ${f.verdict.goneControls ? `controls gone ${f.verdict.goneControls}  ` : ''}`}new errors ${f.verdict.newErrors}  new warnings ${f.verdict.newWarnings ?? 0}${f.verdict.revealedFaults ? `  existing faults revealed ${f.verdict.revealedFaults}` : ''}` : `errors ${f.verdict.errors}`}  gaps ${f.verdict.gaps}  (${f.verdict.findings} findings in the file, ${f.verdict.warnings} of them warnings${SHOW_WARNINGS ? '' : '; --show-warnings prints them'})`);
  if (cmp) console.log(`  findings against the base run: ${f.findings.filter((x) => x.status === 'new').length} new, ${f.findings.filter((x) => x.status === 'present').length} already present. Only new errors fail the run.`);
  if (result.diff) {
    for (const [client, t] of Object.entries(result.diff.totals)) console.log(`  elements (${client}): ${t.worsened} worsened, ${t.changed} changed, ${t.moved} moved, ${t.appeared} appeared, ${t.gone} gone`);
    let n = 0;
    for (const c of result.diff.captures) for (const e of c.elements) { if (e.verdict !== 'worsened') continue; if (++n > 20) continue;
      console.log(`  worsened  ${c.screen} @${c.conditions.width} ${c.conditions.theme} ${e.anchor}: ${e.changes.filter((x) => x.direction === 'worse').map((x) => `${x.what} ${x.base} -> ${x.head}`).join('; ').slice(0, 140)}`); }
    if (n > 20) console.log(`  … ${n - 20} more in diff.json`);
    if (f.verdict.replacedErrors) { const xs = f.findings.filter((x) => x.status === 'not-compared' && x.severity === 'error'); console.log(`  ${f.verdict.replacedErrors} errors on replaced screens, from rules that may fail a run alone (not compared with the base):`); for (const x of xs.slice(0, 30)) console.log(`  error (replaced screen)  ${x.screen} @${x.conditions.width} ${x.conditions.theme} ${key(x)} ${x.element ? x.element.anchor : '(page)'}: ${x.message.slice(0, 110)}`); if (xs.length > 30) console.log(`  … ${xs.length - 30} more in the file`); }
    for (const c of result.diff.captures) for (const e of c.elements) if (e.control) console.log(`  control gone  ${c.screen} @${c.conditions.width} ${c.conditions.theme} ${e.anchor}`);
  }
  const table = (xs: Finding[], word: string, max: number) => {
    const byRule: Record<string, number> = {}; for (const x of xs) byRule[key(x)] = (byRule[key(x)] || 0) + 1;
    for (const [k, n] of Object.entries(byRule).sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${String(n).padStart(5)}  ${word}  ${k}`);
    for (const x of xs.slice(0, max)) console.log(`  ${cmp ? 'new ' : ''}${word}  ${x.screen} @${x.conditions.width} ${x.conditions.theme} ${key(x)} ${x.element ? x.element.anchor : '(page)'}: ${x.message.slice(0, 110)}`);
    if (xs.length > max) console.log(`  … ${xs.length - max} more in the file`);
  };
  table(failing, 'error', 30);
  if (cmp) { const rv = f.findings.filter((x) => x.status === 'revealed'); if (rv.length) console.log(`  existing faults revealed (hidden or covered before, visible now, own values unchanged; they do not fail): ${rv.length}`); for (const x of rv.slice(0, 12)) console.log(`  revealed  ${x.screen} @${x.conditions.width} ${x.conditions.theme} ${key(x)} ${x.element ? x.element.anchor : '(page)'}: ${x.message.slice(0, 100)}`);
    const nw = f.findings.filter((x) => x.status === 'new' && x.checkerSeverity === 'warning'); if (nw.length && !SHOW_WARNINGS) { const byRule: Record<string, number> = {}; for (const x of nw) byRule[key(x)] = (byRule[key(x)] || 0) + 1; console.log(`  new warnings (they do not fail): ${Object.entries(byRule).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ').slice(0, 400)}`); } }
  if (SHOW_WARNINGS) table(quietOnes, 'warning', 30);
  for (const g of f.coverage.gaps.slice(0, 10)) console.log(`  gap: ${g.screen}: ${g.reason}`);
  console.log(`  results: ${path.join(outDir, 'findings.json')}`);
  return f.verdict.pass ? 0 : 1;
}

async function main(): Promise<number> {
  const [cmd, ...argv] = process.argv.slice(2);
  const { flags, rest } = parse(argv); SHOW_WARNINGS = !!flags['show-warnings'];
  if (!cmd || cmd === 'help' || flags.help) { console.log(HELP); return cmd ? 0 : 2; }

  if (cmd === 'validate') {
    let bad = 0;
    for (const file of rest) { const p = validateFile(file); console.log(`${p.length ? 'INVALID' : 'valid  '} ${file}`); for (const m of p.slice(0, 10)) console.log('   ' + m); if (p.length) bad++; }
    return rest.length && !bad ? 0 : 1;
  }

  if (cmd === 'compare') {
    if (typeof flags.base !== 'string' || typeof flags.head !== 'string') { console.error('compare needs --base <findings.json> and --head <findings.json>'); return 2; }
    const head: FindingsFile = JSON.parse(fs.readFileSync(flags.head, 'utf8')); const base: FindingsFile = JSON.parse(fs.readFileSync(flags.base, 'utf8'));
    if (typeof flags.out !== 'string') { console.error('compare needs --out <folder> (it writes findings.json there and must not overwrite its input)'); return 2; }
    const outDir = path.resolve(flags.out); fs.mkdirSync(outDir, { recursive: true });
    if (path.resolve(flags.head) === path.join(outDir, 'findings.json') || path.resolve(flags.base) === path.join(outDir, 'findings.json')) { console.error('compare: --out would overwrite one of the two input files'); return 2; }
    const diff = compareRuns(head, base, path.dirname(path.resolve(flags.head)), path.dirname(path.resolve(flags.base)), !!flags['findings-only'], { 'base-repeat': flags['base-repeat'], 'head-repeat': flags['head-repeat'], screens: flags.screens, strict: flags.strict }, outDir);
    return finish({ file: head, timings: [], diff }, outDir);
  }

  if (cmd === 'check') {
    if (typeof flags.expect !== 'string' || typeof flags.before !== 'string') { console.error('check needs --expect <expect.json> --before <run folder or its findings.json> [--workspace <file>] [--out <folder>]'); return 2; }
    const expect: ExpectFile = JSON.parse(fs.readFileSync(flags.expect, 'utf8')); const workspace: Workspace | null = typeof flags.workspace === 'string' ? JSON.parse(fs.readFileSync(flags.workspace, 'utf8')) : null;
    const bad = validate(expect); if (bad.length) { console.error('the expect file does not match its schema:\n  ' + bad.slice(0, 8).join('\n  ')); return 2; }
    const dir = fs.statSync(flags.before).isDirectory() ? path.resolve(flags.before) : path.dirname(path.resolve(flags.before));
    const caps = loadCaptures(dir); if (!caps || !caps.size) { console.error('check needs the saved captures of the run before the change (run without --no-captures)'); return 1; }
    const c = check(expect, [...caps.values()], workspace);
    if (typeof flags.out === 'string') { fs.mkdirSync(path.resolve(flags.out), { recursive: true }); fs.writeFileSync(path.join(path.resolve(flags.out), 'check.json'), JSON.stringify(c, null, 1)); }
    console.log(`${c.pass ? 'OK   ' : 'ERROR'} ${c.summary}`);
    for (const l of c.lines) {
      console.log(`  ${l.status.padEnd(17)} ${l.id} (${l.client}${l.change ? ', ' + l.change : ''}): ${l.why}`);
      for (const sc of l.screens) { if (!sc.matched && l.status !== 'ok') continue; console.log(`      ${sc.screen} ${sc.at}: ${sc.matched} of ${sc.of} elements (${Math.round(sc.share * 100)}%)${sc.tooBroad ? '  TOO BROAD' : ''}`); for (const e of sc.examples.slice(0, SHOW_WARNINGS ? 6 : 3)) console.log(`          ${e}`); }
      for (const h of l.hints || []) { console.log(`      alone, ${h.field} = ${JSON.stringify(h.value)} matches ${h.matched}`); for (const e of h.examples) console.log(`          ${e}`); }
    }
    for (const b of c.combined) console.log(`  too broad together: ${b.lines.length} lines (${b.lines.join(', ')}) name ${b.matched} of ${b.of} elements (${Math.round(b.share * 100)}%) on ${b.screen} ${b.at}`);
    return c.pass ? 0 : 1;
  }
  if (cmd === 'lock') {
    if (typeof flags.expect !== 'string' || typeof flags.before !== 'string') { console.error('lock needs --expect <expect.json> --before <findings.json of the run before the change> [--workspace <file>]'); return 2; }
    const file = path.resolve(flags.expect), lockFile = file + '.lock.json';
    if (fs.existsSync(lockFile)) { console.error(`lock: ${lockFile} is already there; a locked expect file is not locked again`); return 1; }
    const expect: ExpectFile = JSON.parse(fs.readFileSync(file, 'utf8')); const bad = validate(expect); if (bad.length) { console.error('the expect file does not match its schema:\n  ' + bad.slice(0, 8).join('\n  ')); return 2; }
    if ((expect.accept || []).some((a) => a.afterReview)) { console.error('lock: the file already has an accept line marked afterReview; such a line is added after the first comparison'); return 1; }
    const before: FindingsFile = JSON.parse(fs.readFileSync(fs.statSync(flags.before).isDirectory() ? path.join(flags.before, 'findings.json') : flags.before, 'utf8'));
    const ws: Workspace | null = typeof flags.workspace === 'string' ? JSON.parse(fs.readFileSync(flags.workspace, 'utf8')) : null;
    const lock: Lock = { schema: 'lock/0.1', sha256: lockedPart(expect, ws), lockedAt: new Date().toISOString(), before: { startedAt: before.run.startedAt }, workspace: !!ws };
    fs.writeFileSync(lockFile, JSON.stringify(lock, null, 1)); fs.chmodSync(lockFile, 0o444);
    console.log(`locked ${file} at ${lock.lockedAt} against the run that started ${lock.before.startedAt}. "verify --blind" accepts it only with a head run that starts after this moment.`);
    return 0;
  }
  if (cmd === 'verify') {
    for (const k of ['expect', 'base', 'head', 'out']) if (typeof flags[k] !== 'string') { console.error('verify needs --expect <expect.json> --base <findings.json> --head <findings.json> --out <folder>'); return 2; }
    const read = (k: string) => JSON.parse(fs.readFileSync(flags[k] as string, 'utf8'));
    const expect: ExpectFile = read('expect'); const workspace: Workspace | null = typeof flags.workspace === 'string' ? read('workspace') : null;
    for (const [what, doc] of [['expect file', expect], ['workspace file', workspace]] as const) { if (!doc) continue; const bad = validate(doc); if (bad.length) { console.error(`the ${what} does not match its schema:\n  ` + bad.slice(0, 8).join('\n  ')); return 2; } }
    const head: FindingsFile = read('head'), base: FindingsFile = read('base');
    const outDir = path.resolve(flags.out as string); fs.mkdirSync(outDir, { recursive: true });
    const headDir = path.dirname(path.resolve(flags.head as string)), baseDir = path.dirname(path.resolve(flags.base as string));
    if (headDir === outDir || baseDir === outDir) { console.error('verify: --out would overwrite one of the two runs'); return 2; }
    // --blind: the expect file was locked before the run after the change started, and has not been changed since (but for accept lines marked afterReview).
    let blind: VerifyFile['blind'];
    if (flags.blind) {
      const lockFile = path.resolve(flags.expect as string) + '.lock.json';
      if (!fs.existsSync(lockFile)) blind = { ok: false, why: 'no lock file beside the expect file: run "lock" before the run after the change is made' };
      else { const lock: Lock = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
        const why = lock.workspace !== !!workspace ? 'the file was locked with a workspace file and verified without one, or the other way round' : lock.sha256 !== lockedPart(expect, workspace) ? 'the expect file or the workspace file was changed after it was locked (only an accept line marked afterReview may be added)'
          : lock.before.startedAt !== base.run.startedAt ? 'the file was locked against another base run than the one given'
          : !(Date.parse(head.run.startedAt) > Date.parse(lock.lockedAt)) ? `the run after the change started ${head.run.startedAt}, not after the lock (${lock.lockedAt}): the expectation was not written blind` : '';
        blind = { ok: !why, lockedAt: lock.lockedAt, headStartedAt: head.run.startedAt, ...(why ? { why } : {}) }; }
      if (!blind.ok) head.coverage.gaps.push({ screen: '(expectation)', reason: `not blind: ${blind.why}` });
    }
    const pr = pairRuns(baseDir, headDir, head.run.thresholds);
    if (!pr) { console.error('verify needs the saved captures of both runs (run without --no-captures)'); return 1; }
    const un = applyStability(flags, pr.pairings, base, head, outDir);
    for (const n of pr.notCompared) head.coverage.gaps.push({ screen: n.screen, reason: `not compared on measured values: ${n.reason}` });
    compareFiles(head, base, pr.pairings);
    const v = verify(expect, head, pr.pairings, workspace, { strict: !!flags.strict });
    if (blind) v.blind = blind;
    if (un) v.unstable = un.summary;
    const bad = validate(v); if (bad.length) { console.error('internal error: verify file does not match its schema:\n  ' + bad.slice(0, 5).join('\n  ')); return 2; }
    fs.writeFileSync(path.join(outDir, 'verify.json'), JSON.stringify(v, null, 1));
    fs.writeFileSync(path.join(outDir, 'findings.json'), JSON.stringify(head, null, 1));
    fs.writeFileSync(path.join(outDir, 'diff.json'), JSON.stringify(diffFile([...pr.pairings.values()], { startedAt: base.run.startedAt }, { startedAt: head.run.startedAt }, pr.notCompared)));
    console.log(`${v.result === 'pass' ? 'PASS' : v.result === 'fail' ? 'FAIL' : 'PASSED WITH AN ACCEPTED ERROR (not a clean pass)'}  ${v.summary}`);
    if (blind) console.log(blind.ok ? `  blind: the expect file was locked ${blind.lockedAt}, before the run after the change started (${blind.headStartedAt})` : `  NOT BLIND: ${blind.why}`);
    if (un) printUnstable(un.file, usesRepeats(flags), !!flags.strict);
    for (const [c, x] of Object.entries(v.byClient)) console.log(`  ${c}: ${x.checked ? `${x.pass ? 'pass' : 'fail'}  as asked ${x.asAsked}, consequences ${x.consequences}, side effects ${x.sideEffects} (${x.sideEffectErrors} made something worse), not applied ${x.notApplied}, expectation errors ${x.expectationErrors}, new errors ${x.newErrors}, new warnings ${x.newWarnings}${x.revealedFaults ? `, existing faults revealed ${x.revealedFaults}` : ''}${x.acceptedErrors ? `, accepted errors ${x.acceptedErrors}` : ''}` : 'not checked: no capture of this client'}`);
    for (const r of v.expectations) console.log(`  ${r.result.padEnd(11)} ${r.id} (${r.client}): ${r.why}`);
    for (const b of [...v.tooBroad.filter((t) => t.lines), ...v.tooBroad.filter((t) => !t.lines).slice(0, 8)]) console.log(`  too broad   ${b.id}${b.lines ? ` [${b.lines.join(', ')}]` : ''} (${b.client}): names ${b.matched} of ${b.of} elements (${Math.round(b.share * 100)}%) on ${b.screen} ${b.at}; it asks for whatever it reaches${v.strict ? '' : ' (fails only with --strict)'}`);
    // New warnings, in their own section above the side effects: by rule, with examples. They do not fail the run.
    if (v.newWarnings.length) { console.log(`  new warnings: ${v.newWarnings.length} (a new warning does not fail the run)`); const byRule = new Map<string, NewError[]>(); for (const w of v.newWarnings) (byRule.get(w.rule) || byRule.set(w.rule, []).get(w.rule)!).push(w);
      for (const [rule, ws] of [...byRule].sort((a, b) => b[1].length - a[1].length).slice(0, SHOW_WARNINGS ? 100 : 12)) { console.log(`      x${String(ws.length).padEnd(4)} ${rule}`); for (const w of ws.slice(0, SHOW_WARNINGS ? 10 : 2)) console.log(`            ${w.screen} ${w.at} ${w.anchor.slice(0, 40)}: ${w.message.slice(0, 100)}`); } }
    for (const e of v.revealedFaults.slice(0, 20)) console.log(`  existing fault revealed (does not fail)  ${e.screen} ${e.at} ${e.rule} ${e.anchor}: ${e.message.slice(0, 80)}${e.alsoAt.length ? `   [the same error is already reported at ${e.alsoAt.slice(0, 3).join(', ')}]` : ''}`);
    if (v.revealedFaults.length > 20) console.log(`  … ${v.revealedFaults.length - 20} more revealed faults in verify.json`);
    const bads = v.differences.filter((d) => d.sort === 'side-effect' && d.error);
    // Side effects, grouped: one line for all elements that changed in the same way, the largest change first.
    const gs = v.sideEffectGroups; if (gs.length) console.log(`  side effects in ${gs.length} group(s)${v.strict ? '' : ' (a side effect fails only when it made something worse, or with --strict)'}:`);
    for (const g of gs.slice(0, SHOW_WARNINGS ? 200 : 15)) console.log(`  ${g.error ? 'WORSE ' : ''}x${String(g.count).padEnd(4)} ${g.what.slice(0, 170)}   e.g. ${g.examples[0].screen} ${g.examples[0].at} ${g.examples[0].anchor.slice(0, 40)}`);
    if (gs.length > 15 && !SHOW_WARNINGS) console.log(`  … ${gs.length - 15} more groups in verify.json; --show-warnings prints them`);
    if (v.replacedErrors.length) console.log(`  ${v.replacedErrors.length} errors on replaced screens, from rules that may fail a run alone (not compared with the base):`);
    if (v.replacedErrors.length > 30) console.log(`  … the first 30 are printed; all ${v.replacedErrors.length} are in verify.json`);
    for (const e of v.replacedErrors.slice(0, 30)) console.log(`  error (replaced screen)  ${e.screen} ${e.at} ${e.rule} ${e.anchor}: ${e.message.slice(0, 100)}`);
    for (const d of bads.slice(0, 25)) console.log(`  side effect${d.error ? ' (worse)' : ''}  ${d.screen} ${d.at} ${d.anchor}: ${d.why.slice(0, 150)}`);
    if (bads.length > 25) console.log(`  … ${bads.length - 25} more in verify.json`);
    for (const e of v.newErrors.slice(0, 25)) { console.log(`  new error  ${e.screen} ${e.at} ${e.rule} ${e.anchor}: ${e.message.slice(0, 100)}`); if (e.why) console.log(`             ${e.why}`); }
    for (const e of v.acceptedErrors) console.log(`  accepted error (does not fail)  ${e.screen} ${e.at} ${e.rule} ${e.anchor}: ${e.note ? e.note.toUpperCase() + ': ' : `accepted by the expect file for ${e.affects}: `}${e.reason}`);
    for (const g of v.gaps.slice(0, 10)) console.log(`  gap: ${g.screen}: ${g.reason}`);
    console.log(`  results: ${path.join(outDir, 'verify.json')}`);
    return v.pass ? 0 : 1;
  }

  if (cmd === 'map' || cmd === 'select' || cmd === 'diff') {
    const s = await import('./screens.ts');
    if (cmd === 'map') {
      if (typeof flags.root !== 'string') { console.error('map needs --root <app folder>'); return 2; }
      const map = s.buildScreenMap(path.resolve(flags.root));
      const out = typeof flags.out === 'string' ? flags.out : 'screens.json';
      fs.writeFileSync(out, JSON.stringify(map, null, 1));
      console.log(`${map.screens.length} screens (${map.framework}) written to ${out}`);
      return map.screens.length ? 0 : 1;
    }
    if (typeof flags.screens !== 'string') { console.error(`${cmd} needs --screens <screens.json>`); return 2; }
    const map = JSON.parse(fs.readFileSync(flags.screens, 'utf8'));
    const files = list(flags.files) || (typeof flags.base === 'string' ? s.changedFiles(map.root, flags.base, typeof flags.head === 'string' ? flags.head : undefined) : null);
    if (!files) { console.error(`${cmd} needs --files a,b or --base <git ref>`); return 2; }
    const sel = s.selectScreens(map, files);
    if (cmd === 'select') { console.log(JSON.stringify(sel, null, 1)); return 0; }
    if (typeof flags['base-url'] !== 'string') { console.error('diff needs --base-url <origin of the running app>'); return 2; }
    const opts = runOptions(flags);
    const targets: Target[] = [];
    for (const id of sel.screens) { const sc = map.screens.find((x: any) => x.id === id); const url = s.urlFor(sc, flags['base-url'] as string); if (url) targets.push({ id, url }); }   // a selected screen with no URL becomes a gap in the runner
    console.log(`change touches ${sel.screens.length} of ${map.screens.length} screens: ${sel.reason}`);
    if (sel.ignored.length) console.log(`  ${sel.ignored.length} changed file(s) cannot change a screen and were left out: ${sel.ignored.slice(0, 5).join(', ')}${sel.ignored.length > 5 ? ', ...' : ''}`);
    if (!sel.screens.length) {
      console.log(`${flags['allow-empty'] ? 'PASS' : 'FAIL'}  nothing was checked: the change selects no screen${flags['allow-empty'] ? ' (--allow-empty)' : '. Pass --allow-empty if that is expected.'}`);
      return flags['allow-empty'] ? 0 : 1;
    }
    const result = await runWithBase(flags, targets, { ...opts, selected: sel.screens }, (flags['base-url'] as string).replace(/\/$/, ''));
    return finish(result, opts.outDir);
  }

  if (cmd === 'run') {
    const opts = runOptions(flags);
    let targets: Target[] = []; let close: (() => Promise<void>) | null = null; let selected: string[] | undefined;
    if (typeof flags.url === 'string') targets = [{ id: typeof flags.id === 'string' ? flags.id : 'page', url: flags.url }];
    else if (typeof flags.testset === 'string') {
      const srv = await serveDir(flags.testset); close = srv.close;
      const side = typeof flags.side === 'string' ? flags.side : 'both'; const only = list(flags.cases);
      const ids = fs.readdirSync(path.join(flags.testset, 'cases')).filter((d) => fs.existsSync(path.join(flags.testset as string, 'cases', d, 'case.json'))).filter((d) => !only || only.includes(d)).sort();
      for (const id of ids) {
        const c = JSON.parse(fs.readFileSync(path.join(flags.testset as string, 'cases', id, 'case.json'), 'utf8'));
        // --case-conditions: open each pair once, at the width and theme its case file names, instead of the whole grid
        const conditions = flags['case-conditions'] ? [{ width: c.viewport.width, height: c.viewport.height, text: 'default' as const, theme: (c.theme === 'dark' ? 'dark' : 'light') as 'dark' | 'light' }] : undefined;
        for (const sd of side === 'both' ? ['bug', 'fixed'] : [side]) targets.push({ id: `${id}/${sd}`, url: `${srv.origin}/cases/${id}/${sd}.html`, marks: c.expect?.selectors || ['[data-fault]'], conditions });
      }
    } else if (typeof flags.screens === 'string' && typeof flags['base-url'] === 'string') {
      const s = await import('./screens.ts'); const map = JSON.parse(fs.readFileSync(flags.screens, 'utf8'));
      const only = list(flags.only); const wanted = map.screens.filter((x: any) => !only || only.includes(x.id));
      const unknown = (only || []).filter((id) => !map.screens.some((x: any) => x.id === id)); if (unknown.length) { console.error(`--only names screens that are not in the map: ${unknown.join(', ')}`); return 2; }
      selected = wanted.map((x: any) => x.id);
      for (const sc of wanted) { const url = s.urlFor(sc, flags['base-url']); if (url) targets.push({ id: sc.id, url }); }
    } else { console.error('run needs --url, --testset, or --screens with --base-url\n\n' + HELP); return 2; }
    const origin = targets.length ? new URL(targets[0].url).origin : null;
    try { return finish(await runWithBase(flags, targets, { ...opts, selected }, origin), opts.outDir); } finally { if (close) await close(); }
  }
  console.error(`unknown command "${cmd}"\n\n${HELP}`); return 2;
}

main().then((code) => process.exit(code), (e) => { console.error(e?.stack || String(e)); process.exit(2); });
