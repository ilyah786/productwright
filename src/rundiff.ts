// Pairs the saved captures of two runs and compares each pair (see diff.ts).
import fs from 'node:fs';
import path from 'node:path';
import type { Capture } from './types.ts';
import { captureKey, diffCaptures } from './diff.ts';
import type { Pairing } from './diff.ts';

export function loadCaptures(runDir: string): Map<string, Capture> | null {
  const root = path.join(runDir, 'captures'); if (!fs.existsSync(root)) return null;
  const out = new Map<string, Capture>();
  for (const s of fs.readdirSync(root)) { const d = path.join(root, s); if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) { const c: Capture = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); out.set(captureKey(c.screen.id, c.screen.state, c.conditions, c.client), c); } }
  return out;
}
// null when one of the two runs saved no captures.
export function pairRuns(baseDir: string, headDir: string, thresholds: { touchTargetPx?: number; clippedLinePx?: number } = {}): { pairings: Map<string, Pairing>; notCompared: { screen: string; reason: string }[] } | null {
  const B = loadCaptures(baseDir), H = loadCaptures(headDir); if (!B || !H || !H.size) return null;
  const pairings = new Map<string, Pairing>(); const notCompared: { screen: string; reason: string }[] = [];
  for (const [k, h] of H) {
    const b = B.get(k);
    if (!b) { notCompared.push({ screen: h.screen.id, reason: `no capture in the base run at ${k.split('|').slice(2).join(' ')}` }); continue; }
    if (b.schema !== h.schema) { notCompared.push({ screen: h.screen.id, reason: `the two captures have different formats (${b.schema}, ${h.schema})` }); continue; }
    pairings.set(k, diffCaptures(b, h, thresholds));
  }
  return { pairings, notCompared };
}
