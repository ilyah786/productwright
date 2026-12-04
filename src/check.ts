// check: resolve an expect file against the capture taken BEFORE the change. For every line it lists the screens and the elements the line names.
// A line that names nothing is an expectation error: the fault is in the expect file, and it is found before the change is run.
// A line that names more than a set share of a screen is flagged as too broad. Nothing is compared here; one run is enough.
import type { Capture, CaptureElement, Client } from './types.ts';
import type { Expectation, ExpectFile, Matcher, Workspace } from './verify.ts';
import { matches, resolveLine, tooBroad, refusal } from './verify.ts';
import { anchorOf } from './diff.ts';
import { condKey } from './compare.ts';
import { TOOL_NAME, TOOL_VERSION, TOO_BROAD_SHARE } from './constants.ts';

export type CheckLine = {
  id: string; kind: 'change' | 'accept'; client: Client; change?: string;
  status: 'ok' | 'expectation-error' | 'too-broad' | 'resolved-after' | 'already-there';
  why: string; matched: number;
  screens: { screen: string; at: string; matched: number; of: number; share: number; tooBroad: boolean; examples: string[] }[];
  hints?: { field: string; value: string; matched: number; examples: string[] }[];   // for a line that names nothing: what each part of its matcher finds alone
};
// `combined`: captures on which the lines of the file, taken together, name more than the share (two lines or more).
export type CheckFile = { schema: 'check/0.1'; tool: { name: string; version: string }; summary: string; tooBroadShare: number; pass: boolean; lines: CheckLine[]; combined: { client: Client; screen: string; at: string; matched: number; of: number; share: number; lines: string[] }[] };

const show = (e: CaptureElement) => `${anchorOf(e)}${e.sel ? `  <${e.sel.slice(-70)}>` : ''}`;

export function check(expect: ExpectFile, captures: Capture[], workspace: Workspace | null): CheckFile {
  const lines: CheckLine[] = []; const union = new Map<Capture, { els: Set<number>; lines: Map<string, string> }>(); const seenIds = new Set<string>();
  // The clients of the workspace when there is one, as verify takes them; a client with no capture is an error here, not a silence.
  const clients: Client[] = workspace ? [...new Set(workspace.repositories.map((r) => r.client))] : [...new Set(captures.map((c) => c.client))];
  const matcherOf = (el: string | Matcher | undefined, client: Client): Matcher | string | null => {
    if (el === undefined) return null;
    if (typeof el !== 'string') return client === 'web' ? el : `a web matcher only; name a workspace element to cover ${client}`;
    return workspace?.elements?.[el]?.[client] || `the workspace does not say how to find "${el}" on ${client}`;
  };
  const one = (id: string, kind: 'change' | 'accept', x: Expectation, client: Client, n: number) => {
    const m = matcherOf(x.element ?? x.pattern?.within, client);
    const line: CheckLine = { id, kind, client, ...(kind === 'change' ? { change: x.change } : {}), status: 'ok', why: '', matched: 0, screens: [] };
    lines.push(line);
    // Two lines with one id cannot be told apart in the report.
    const twice = seenIds.has(`${id}|${client}`); seenIds.add(`${id}|${client}`);
    if (twice) { line.status = 'expectation-error'; line.why = `another line of the expect file has the id "${id}"; give each line its own id`; return; }
    const no = kind === 'change' ? refusal(x) : null;
    if (no) { line.status = 'expectation-error'; line.why = no; return; }
    if (typeof m === 'string') { line.status = 'expectation-error'; line.why = m; return; }
    if (!captures.some((c) => c.client === client)) { line.status = 'expectation-error'; line.why = `no capture of the ${client} client in this run`; return; }
    const all = captures.filter((c) => c.client === client);
    const lost = [...(x.screens || []).filter((sc) => !all.some((c) => c.screen.id === sc)).map((sc) => `screen ${sc}`), ...(x.widths || []).filter((wd) => !all.some((c) => c.conditions.width === wd)).map((wd) => `width ${wd}`), ...(x.themes || []).filter((th) => !all.some((c) => c.conditions.theme === th)).map((th) => `theme ${th}`)];
    if (lost.length) { line.status = 'expectation-error'; line.why = `the line names screens, widths or themes that were not captured: ${lost.join(', ')}`; return; }
    const mine = captures.filter((c) => c.client === client && (!x.screens || x.screens.includes(c.screen.id)) && (!x.widths || x.widths.includes(c.conditions.width)) && (!x.themes || x.themes.includes(c.conditions.theme)));
    if (!mine.length) { line.status = 'expectation-error'; line.why = 'the line names screens, widths or themes that were not captured'; return; }
    let unresolved = false;
    for (const c of mine) {
      const r = resolveLine(x, m, c.elements); if (r === null) { unresolved = true; continue; }
      const share = c.elements.length ? Math.round((r.length / c.elements.length) * 1000) / 1000 : 0;
      line.matched += r.length;
      if (r.length) { const u = union.get(c) || union.set(c, { els: new Set(), lines: new Map() }).get(c)!; u.lines.set(`${kind}${n}`, id); for (const j of r) u.els.add(j); }
      line.screens.push({ screen: c.screen.id, at: condKey(c.conditions), matched: r.length, of: c.elements.length, share, tooBroad: tooBroad(r.length, c.elements.length), examples: r.slice(0, 6).map((j) => show(c.elements[j])) });
    }
    const broad = line.screens.filter((s) => s.tooBroad);
    if (unresolved) { line.status = 'resolved-after'; line.why = 'a pattern with only `to` and no region names nothing before the change; it is resolved when the two runs are compared'; return; }
    if (x.change === 'appears') {
      if (line.matched) { line.status = 'already-there'; line.why = `asked to appear, and ${line.matched} matching element(s) are already there before the change`; }
      else { line.status = 'resolved-after'; line.why = 'asked to appear: it names nothing before the change, as it should. Whether the matcher is right shows only after the change'; }
      return;
    }
    if (!line.matched) {
      line.status = kind === 'accept' ? 'resolved-after' : 'expectation-error';
      line.why = kind === 'accept' ? 'the accept line names no element before the change; it may name one after it' : `matches no element on any of the ${mine.length} capture(s) it names`;
      // What each part of the matcher finds alone, so the line can be corrected without guessing.
      if (m) line.hints = Object.entries(m).map(([field, value]) => { const ex: string[] = []; let n = 0;
        for (const c of mine) for (const e of c.elements) if (matches(e, { [field]: value } as Matcher)) { n++; const a = show(e); if (ex.length < 8 && !ex.includes(a)) ex.push(a); }
        return { field, value: String(value), matched: n, examples: ex }; });
      return;
    }
    const empty = kind === 'change' ? (x.screens || []).filter((sc) => !line.screens.some((s2) => s2.screen === sc && s2.matched)) : [];
    if (empty.length) { line.status = 'expectation-error'; line.why = `names nothing on a screen it lists: ${empty.join(', ')}`; return; }
    if (broad.length) { line.status = 'too-broad'; line.why = `names more than ${TOO_BROAD_SHARE * 100}% of the elements on ${broad.length} of ${line.screens.length} capture(s): it asks for whatever it reaches`; return; }
    line.why = `names ${line.matched} element(s) on ${line.screens.filter((s) => s.matched).length} of ${line.screens.length} capture(s)`;
  };
  expect.changes.forEach((x, n) => { for (const client of x.clients || clients) one(x.id || `change ${n + 1}`, 'change', x, client, n); });
  (expect.accept || []).forEach((a, n) => { for (const client of clients) one(`accept ${n + 1} (${a.rule})`, 'accept', { element: a.element, change: 'box', screens: a.screens, widths: a.widths } as Expectation, client, n); });
  const combined: CheckFile['combined'] = [];
  for (const [c, u] of union) if (u.lines.size >= 2 && tooBroad(u.els.size, c.elements.length)) combined.push({ client: c.client, screen: c.screen.id, at: condKey(c.conditions), matched: u.els.size, of: c.elements.length, share: Math.round((u.els.size / c.elements.length) * 1000) / 1000, lines: [...u.lines.values()] });
  return { schema: 'check/0.1', tool: { name: TOOL_NAME, version: TOOL_VERSION }, summary: expect.summary, tooBroadShare: TOO_BROAD_SHARE, pass: !lines.some((l) => l.status === 'expectation-error'), lines, combined };
}
